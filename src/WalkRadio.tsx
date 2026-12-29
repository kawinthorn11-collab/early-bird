import { useEffect, useMemo, useRef, useState } from 'react';
import { asset, sfx, speak, stopAll, type AudioRange } from './audio';
import { learningMemory, useCoachId } from './coachMemory';
import { Companion } from './Companion';
import { Icon } from './Icon';
import { cardAudio, cardDefinition, cardRange, cardWord } from './wordAudio';
import { rounds, shiftAudio } from './microPractice';
import { exampleKey, savedWords, saveWord } from './reading';
import { campusSource } from './campusAudio';
import { followup, nextVoice, shiftCue } from './shiftSession';
import { useStore } from './store';
import { go } from './ui';
import './walk-radio.css';

type Track = {
  id: string; tag: string; cue: string; cueSrc?: string; cueRange?:AudioRange;
  word?: string; wordSrc?: string; model: string; modelSrc?: string; scene?: string;
};
const SOURCES = [['denali','ในร้าน'],['extra','คุยต่อ'],['words','คำที่เก็บ'],['mistakes','ทวนจุดพลาด']] as const;
type Source = typeof SOURCES[number][0];
type Phase = 'idle' | 'cue' | 'gap' | 'model' | 'end' | 'error';
const STATUS:Record<Phase,string> = {idle:'พร้อมฟัง',cue:'ตั้งใจฟัง',gap:'ตาคุณตอบ',model:'ฟังตัวอย่าง',end:'ฟังครบแล้ว',error:'เล่นเสียงไม่ได้'};
const initialTracks:Track[] = rounds.map(r=>({
  id:r.id, tag:r.category + ' · ' + r.level, scene:r.id,
  cue:r.line, cueSrc:shiftAudio(r.id,'line'), model:r.answer, modelSrc:shiftAudio(r.id,'answer'),
}));
const extraTracks:Track[] = rounds.map(r=>({
  id:r.id, tag:r.category + ' · ' + r.level,
  cue:followup(r).line, cueSrc:nextVoice(r.id,'line'), model:followup(r).answer, modelSrc:nextVoice(r.id,'answer'),
}));

/** Let the user answer before hearing the model. A stopped recording never advances the queue. */
export function WalkRadio({start}:{start?:string}) {
  const { p, update } = useStore();
  const uid = useCoachId();
  const [source, setSource] = useState<Source>(()=>SOURCES.find(([s])=>s===start)?.[0]??'denali');
  const [selection,setSelection]=useState<Set<string>|null>(()=>start==='words' && Array.isArray(history.state?.ebRadio)
    ? new Set(history.state.ebRadio) : null);
  const [index, select] = useState(0);
  const [recorded, setRecorded] = useState(false);
  const [phase, set] = useState<Phase>('idle');
  const [left, tick] = useState(0);
  const [rate, speed] = useState(1);
  const [gap, space] = useState(4);
  const [hidden, hide] = useState(true);
  const [repeat, loop] = useState(false);
  const [revealed, reveal] = useState(false);
  const live = useRef({ rate, gap, repeat });
  live.current = { rate, gap, repeat };
  const run = useRef<AbortController>();
  const playing = phase === 'cue' || phase === 'gap' || phase === 'model';
  const library = useMemo(() => savedWords(p).map(w=>({
    id:exampleKey(w),tag:campusSource(w.scene)?.title??'คำจากสมุดศัพท์',
    cue:w.sentence, cueSrc:cardAudio(w), cueRange:cardRange(w), word:w.word, wordSrc:cardWord(w),
    model:w.meaning, modelSrc:cardDefinition(w),
  })),[p.bookWords]);
  const words=useMemo(()=>selection ? library.filter(w=>selection.has(w.id)) : library,[library,selection]);
  const ready=useMemo(()=>words.filter(w=>w.cueSrc && w.wordSrc && w.modelSrc),[words]);
  const canFilter=ready.length>0 && ready.length<words.length;
  const fixes = useMemo(() => {
    const memory = uid ? learningMemory(uid,p) : undefined;
    return memory?.corrections ? memory.mistakes.filter(m=>!m.resolved && m.fix && m.wrong) : [];
  }, [uid,p.coachMemory?.updatedAt]);
  const tracks = useMemo<Track[]>(() => {
    if (source === 'words') return recorded && canFilter ? ready : words;
    if (source === 'mistakes') return fixes.map(m=>({
      id:m.id, tag:m.pattern, cue:'Try saying this another way. ' + m.wrong, model:m.fix,
    }));
    return source === 'extra' ? extraTracks : initialTracks;
  }, [source,words,fixes,recorded,canFilter,ready]);
  const pos = Math.min(index,Math.max(0,tracks.length-1));
  const item = tracks[pos];
  const scene = item?.scene ? rounds.find(r=>r.id===item.scene) : undefined;
  const cue = scene ? shiftCue(scene) : undefined;
  const phrase = scene && cue ? {scene:scene.id, word:cue.focus, meaning:cue.meaning, sentence:scene.line} : undefined;
  const saved = phrase ? p.bookWords?.[exampleKey(phrase)] : null;
  const stop = () => {
    run.current?.abort(); run.current = undefined;
    stopAll(); set('idle'); tick(0);
  };
  useEffect(() => {
    const cancel = () => { if (run.current) stop(); };
    addEventListener('eb-listen', cancel);
    return () => { removeEventListener('eb-listen', cancel); run.current?.abort(); stopAll(); };
  }, [uid]);
  useEffect(() => {
    // A remote removal must stop the affected queue, but leave regular audio running.
    if (source === 'mistakes' || source === 'words') {
      if (run.current) stop();
      select(0);
      reveal(false);
    }
  }, [tracks]);
  const play = async (start: number) => {
    dispatchEvent(new Event('eb-listen'));
    stopAll();
    const session = new AbortController();
    run.current = session;
    const signal = session.signal;
    const wait = (ms: number) => new Promise<void>(resolve => {
      const done = () => { clearTimeout(timer); signal.removeEventListener('abort', done); resolve(); };
      const timer = setTimeout(done, ms);
      signal.addEventListener('abort', done, {once:true});
    });
    const listen = async (text: string, src: string | undefined, model: boolean, range?:AudioRange) => {
      let ended = false;
      await speak(text, model ? 'liam' : 'will', {src, range, rate:live.current.rate,
        onEnded:() => { ended = true; }});
      if (!signal.aborted && !ended) throw Error('No audio');
    };
    try {
      let n = start;
      while (!signal.aborted && tracks.length) {
        const clip = tracks[n];
        select(n); reveal(false); set('cue');
        await listen(clip.cue, clip.cueSrc, false, clip.cueRange);
        if (signal.aborted) return;
        set('gap'); sfx('tap');
        for (let sec=live.current.gap; sec>0; sec--) {
          tick(sec); await wait(1000);
          if (signal.aborted) return;
        }
        tick(0); set('model'); reveal(true);
        if (clip.word) {
          await listen(clip.word,clip.wordSrc,true);
          if (signal.aborted) return;
        }
        await listen(clip.model, clip.modelSrc, true);
        if (signal.aborted) return;
        if (!live.current.repeat && n + 1 === tracks.length) { set('end'); return; }
        await wait(900);
        n = (n + 1) % tracks.length;
      }
    } catch {
      if (!signal.aborted) { set('error'); hide(false); reveal(true); }
    } finally { if (session === run.current) run.current = undefined; }
  };
  const jump = (delta: number) => {
    const i = (pos + delta + tracks.length) % tracks.length;
    if (playing) void play(i);
    else { stop(); select(i); reveal(false); }
  };
  return <section className="walk-room" data-phase={phase}>
    <header className="camp-row">
      <h1>วิทยุเดินเล่น</h1>
      <button type="button" className="camp-link" aria-pressed={!hidden} onClick={() => hide(!hidden)}>
        {hidden ? 'เปิดข้อความ' : 'ซ่อนข้อความ'}
      </button>
    </header>
    <div className="walk-tabs" role="group" aria-label="ชุดฝึกฟัง">
      {SOURCES.map(([id,name]) => <button key={id} aria-pressed={source===id} onClick={()=>{
        if (id===source) return;
        stop(); select(0); reveal(false); setSource(id);
      }}>{name}</button>)}
    </div>
    {source==='words' && selection && <div className="walk-selected camp-row">
      <span>จากกลุ่มที่เลือก · {words.length} คำ</span>
      <button className="camp-link" onClick={()=>{
        setSelection(null);setRecorded(false);
        history.replaceState({...history.state,ebRadio:undefined},'');
      }}>ใช้ทุกคำในสมุด</button>
    </div>}
    {source==='words' && canFilter && <label className="walk-filter">
      <input type="checkbox" checked={recorded} onChange={e=>setRecorded(e.target.checked)}/>
      ใช้เฉพาะคำที่มีเสียงบันทึกครบ ({ready.length} จาก {words.length})
    </label>}
    {item ? <div className="walk-card camp-paper">
      <div className="walk-art">
        <img src={asset('camp/denali.webp')} alt=""/>
        <Companion pose={phase==='end'?'win':phase==='gap'?'hello':'listen'} size={158}/>
        <div><span>{item.tag}</span>
          <h2 role="status">{item.word && phase==='gap'?'นึกความหมาย':item.word && phase==='model'?'ฟังเฉลย':STATUS[phase]}{phase==='gap' && <b> {left}</b>}</h2>
          <small>ตอนที่ {pos+1} จาก {tracks.length}</small>
        </div>
      </div>
      <div className="walk-deck">
        <div className="walk-buttons">
          <button aria-label="ประโยคก่อนหน้า" onClick={()=>jump(-1)}><Icon name="previous" size={26}/></button>
          <button className="walk-play" aria-label={playing ? 'หยุดเล่น' : phase==='end' ? 'เริ่มใหม่' : 'เริ่มฟัง'}
            data-start-audio onClick={() => playing ? stop() : void play(phase === 'end' ? 0 : pos)}>
            {playing ? <span aria-hidden="true">Ⅱ</span> : <Icon name="play" size={29} filled/>}
          </button>
          <button aria-label="ประโยคถัดไป" onClick={()=>jump(1)}><Icon name="next" size={26}/></button>
        </div>
        {phase==='error' && <p role="alert">กดเล่นอีกครั้งหรือเปิดอ่านประโยคได้เลย</p>}
        {hidden ? <p>{item.word?<>ฟังประโยค · นึกความหมาย {gap} วินาที · ฟังเฉลย</>:<>ฟังโจทย์ · พูดเอง {gap} วินาที · ฟังตัวอย่าง</>}</p> :
          <div className="walk-script">
            <b lang="en">{item.cue}</b>
            {revealed ? <span lang="en">{item.word && <strong>{item.word} · </strong>}{item.model}</span> :
              <button className="camp-link" onClick={() => reveal(true)}>{item.word?'ดูความหมาย':'ดูคำตอบตัวอย่าง'}</button>}
          </div>}
        <div className="walk-tools">
          <label>ความเร็ว
            <select value={rate} onChange={e=>speed(+e.target.value)}>{[0.76,0.9,1,1.15].map(r=><option key={r} value={r}>{r}×</option>)}</select>
          </label>
          <label>เวลาตอบ
            <select value={gap} onChange={e=>space(+e.target.value)}>{[3,4,6,10].map(n=><option key={n} value={n}>{n} วิ</option>)}</select>
          </label>
          <button className="camp-link" aria-pressed={repeat} onClick={()=>loop(!repeat)}><Icon name="repeat" size={17}/>{repeat ? 'เล่นวน' : 'รอบเดียว'}</button>
        </div>
        <div className="camp-row">
          {source==='words' && <button className="camp-link" onClick={()=>go('/words')}>เปิดสมุดศัพท์ <Icon name="next" size={17}/></button>}
          {phrase && <button className="camp-link" onClick={() => saved && 'word' in saved ? go('/words') : update(pp=>saveWord(pp,phrase))}>
            <Icon name={saved && 'word' in saved ? 'check' : 'save'} size={17}/>{saved && 'word' in saved ? 'เปิดสมุดศัพท์' : 'เก็บวลีนี้'}</button>}
          {(source==='denali' || source==='extra') && <button className="camp-link" onClick={()=>go('/shift-loop/'+item.id)}>
            ซ้อมฉากนี้ <Icon name="next" size={17}/></button>}
        </div>
        {(source==='mistakes'||(source==='words' && !(item.cueSrc && item.wordSrc && item.modelSrc))) &&
          <small>คำที่ไม่มีเสียงบันทึกหรือแก้ความหมายเองจะใช้เสียงอ่านของเครื่อง</small>}
      </div>
    </div> : <div className="camp-paper walk-empty">
      <Companion pose="read" size={124}/>
      <h2>{source==='words'?selection?'ไม่มีคำในกลุ่มนี้แล้ว':'ยังไม่มีคำที่เก็บไว้':'ยังไม่มีจุดที่ต้องทวน'}</h2>
      <p>{source==='words'?'เก็บคำจากคลังศัพท์ BU หรือแตะเก็บวลีในชุด “ในร้าน” แล้วกลับมาฟังได้ที่นี่':'เมื่อให้ Mr.Pete จดจำประโยคที่แก้ไว้ จะนำกลับมาฝึกได้ที่นี่'}</p>
      {source==='words' && <button className="camp-link" onClick={()=>go('/plan/words')}>เปิดคลังศัพท์ BU <Icon name="next" size={16}/></button>}
      <button className="camp-action" onClick={()=>setSource('denali')}>ฟังบทสนทนาที่ร้าน</button>
    </div>}
  </section>;
}
