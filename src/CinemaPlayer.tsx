import {useEffect,useRef,useState} from 'react';
import {asset,stopAll} from './audio';
import {cacheKey,VIDEO_CACHE,youtubeWatch,clipTime} from './lessonMedia';
import {loadApi,type YTPlayer} from './youtubeApi';
import type {FilmTile} from './cinemaShelf';
import {nextLoop,validSpan,resumeAt,type MediaSource,type Viewing,type Span} from './cinemaProgress';
import {Icon} from './Icon';

type Adapter={read:()=>number;jump:(v:number)=>void;start:()=>void;pause:()=>void;running:()=>boolean};
type Playback={span:Span;mode:'again'|'shadow'};
type Status='loading'|'ready'|'failed';
type Props={tile:FilmTile;source:MediaSource;start:number;initial?:Span;onSave:(time:number,span?:Span)=>void;onTurn:()=>void};
export const filmClock=(t:number)=>clipTime(Math.floor(t));

/** One media clock drives captions, study marks and the turn-taking stop.
 * The host player owns fullscreen, volume, caption settings and playback rate. */
export function useFilmPlayer({tile,source,start,initial,onSave,onTurn}:Props){
  const native=useRef<HTMLVideoElement>(null),frame=useRef<HTMLDivElement>(null);
  const adapter=useRef<Adapter>(),active=useRef<Playback>();
  const saved=useRef(onSave),turn=useRef(onTurn);
  const [status,report]=useState<Status>('loading');
  const [time,setTime]=useState(start),[duration,setDuration]=useState(tile.length);
  const [playing,playingNow]=useState(false),[mode,setMode]=useState<Playback['mode']>();
  const [span,range]=useState<Span|undefined>(initial);
  const [mark,point]=useState<number>();
  const [warning,warn]=useState('');
  const [local,cache]=useState('');
  const [heard,heardFor]=useState(0);
  const [passes,count]=useState(0);
  const [speed,setSpeed]=useState(1);
  const rate=()=>{
    const v=native.current;
    if(!v)return;
    v.playbackRate=v.playbackRate===1?.85:v.playbackRate===.85?.7:v.playbackRate===.7?1.2:1;
    setSpeed(v.playbackRate);
  };
  const heardSecs=useRef(0);
  const last=useRef(start),changed=useRef(false);
  const lastSave=useRef(0);
  const resume=useRef(start);
  const selection=useRef(span);
  saved.current=onSave;turn.current=onTurn;
  const ready=status==='ready';
  const video=tile.note?.video;
  const setSpan=(s?:Span)=>{selection.current=s;range(s)};
  const reset=()=>{active.current=undefined;setMode(undefined)};
  const flush=()=>{
    if(!changed.current)return;
    changed.current=false;lastSave.current=Date.now();saved.current(last.current,selection.current);
  };
  const pause=()=>{adapter.current?.pause();playingNow(false);flush()};
  const seek=(to:number,play=false,part?:Playback)=>{
    const player=adapter.current;
    if(!player)return;
    const position=Math.max(0,Math.min(duration,to));
    if(!part)reset();
    else{active.current=part;setMode(part.mode)}
    if(!play)player.pause();
    warn('');
    player.jump(position);last.current=position;setTime(position);
    if(play){stopAll();player.start()}
  };
  const loop=(s:Span,one=false)=>{
    if(!validSpan(s,duration+.05)||!adapter.current)return;
    point(undefined);setSpan(s);count(0);
    seek(s.a,true,{mode:one?'shadow':'again',span:s});
  };
  const clear=()=>{
    reset();setSpan(undefined);point(undefined);warn('');count(0);
    changed.current=true;flush();
  };
  const markStart=()=>{
    const at=adapter.current?.read()??time;
    if(at>duration-.35){warn('ย้อนกลับก่อนจุดจบอย่างน้อยครึ่งวินาที');return}
    reset();point(at);warn('');
  };
  const markEnd=()=>{
    const at=adapter.current?.read()??time;
    if(mark===undefined||!validSpan({a:mark,b:at},duration+.05)){warn('ตั้ง B หลัง A อย่างน้อย 0.35 วินาที');return}
    loop({a:mark,b:at});
  };

  useEffect(()=>{
    if(source!=='publisher'||!video?.file||!('caches' in window))return;
    let closed=false,url='';
    caches.match(cacheKey(video),{cacheName:VIDEO_CACHE}).then(async res=>{
      if(!res?.ok||closed||!native.current?.paused)return;
      const data=await res.blob();
      if(!closed&&data.size===video.file!.bytes&&native.current?.paused&&last.current===resume.current){
        url=URL.createObjectURL(data);cache(url);
      }
    }).catch(()=>{});
    return()=>{closed=true;if(url)URL.revokeObjectURL(url)};
  },[source,video]);

  useEffect(()=>{
    const host=frame.current,v=native.current;
    let closed=false,player:YTPlayer|undefined,raf=0,timer=0;
    let prev=-1,seeked=-1,wasPlaying=false,stalled=false;
    const tick=()=>{
      const media=adapter.current;
      if(closed||!media)return;
      const now=media.read();
      if(!Number.isFinite(now)||now<0)return;
      const run=media.running();
      if(run&&!wasPlaying){stopAll();warn('');prev=now;lastSave.current=Date.now()}
      if(run!==wasPlaying)playingNow(run);
      if(run&&prev>=0&&now>prev&&now-prev<.55&&!document.hidden){
        heardSecs.current+=now-prev;
        changed.current=true;
        const n=Math.floor(heardSecs.current*2)/2;
        if(n!==Math.floor((heardSecs.current-now+prev)*2)/2)heardFor(n);
      }
      prev=now;
      const part=active.current;
      if(part&&(run||wasPlaying)&&!v?.seeking){
        const {a,b}=part.span;
        if(stalled&&now<b-.12)stalled=false;
        if(!stalled&&now<a-.55)reset();
        else if(!stalled&&now>=b-.008){
          count(n=>n+1);
          if(nextLoop(now,part.span,part.mode==='again')==='repeat'){
            stalled=true;seeked=performance.now();
            media.jump(a);prev=a;last.current=a;setTime(a);
            if(!run)media.start();
            return;
          }
          reset();media.pause();last.current=Math.min(now,b);turn.current();flush();
        }
        if(stalled&&performance.now()-seeked>1800){stalled=false;reset();warn('ช่วงนี้สั้นเกินกว่าตัวเล่นจะวนได้ ลองขยายช่วง A–B')}
      }
      if(Math.abs(now-last.current)>.05||!run&&now!==last.current){last.current=now;setTime(now)}
      if(wasPlaying&&!run||run&&Date.now()-lastSave.current>9000)flush();
      wasPlaying=run;
    };
    const monitor=()=>{
      raf=0;tick();
      if(!closed&&adapter.current?.running())raf=requestAnimationFrame(monitor);
    };
    const wake=()=>{
      if(!closed&&!raf)raf=requestAnimationFrame(monitor);
    };
    const connect=(media:Adapter,total:number)=>{
      if(closed||adapter.current)return;
      adapter.current=media;
      const length=total>0&&Number.isFinite(total)?total:tile.length;
      setDuration(length);
      const from=resumeAt(resume.current,length);
      if(from>0&&v)media.jump(from);
      if(selection.current&&!validSpan(selection.current,length+.05))setSpan(undefined);
      last.current=from;setTime(from);warn('');report('ready');clearTimeout(timer);
      monitor();
    };
    const failed=()=>{if(!closed){report('failed');playingNow(false);flush()}};
    const readyNative=()=>{
      if(!v)return;
      const media:Adapter={
        read:()=>v.currentTime,jump:t=>{v.currentTime=t},pause:()=>v.pause(),
        running:()=>!v.paused&&!v.ended,
        start:()=>void v.play().catch(e=>{if(!closed&&e?.name!=='AbortError')warn('กดเล่นที่วิดีโออีกครั้งเพื่อเริ่มฟัง')}),
      };
      connect(media,v.duration);
    };
    const nativeSeeking=()=>{
      if(!v||!active.current)return;
      const {a,b}=active.current.span;
      if(v.currentTime<a-.08||v.currentTime>b+.11)reset();
    };
    const onRate=()=>{if(v)setSpeed(v.playbackRate)};
    if(v){
      v.addEventListener('loadedmetadata',readyNative);
      v.addEventListener('error',failed);
      v.addEventListener('timeupdate',tick);
      v.addEventListener('play',wake);
      v.addEventListener('ratechange',onRate);
      v.addEventListener('pause',wake);
      timer=window.setTimeout(()=>{if(!closed&&!adapter.current)warn('กำลังรอไฟล์ ลองเปิดใหม่หรือเลือกแหล่งอื่นด้านล่าง')},10000);
      v.addEventListener('seeking',nativeSeeking);
      if(v.readyState>=1)readyNative();
      if(v.error)failed();
    }else if(host&&video){
      timer=window.setTimeout(failed,16000);
      const mount=document.createElement('div');
      host.append(mount);
      void loadApi().then(YT=>{
        if(closed)return;
        player=new YT.Player(mount,{
          host:'https://www.youtube-nocookie.com',videoId:video.id,
          playerVars:{playsinline:1,rel:0,cc_lang_pref:'en',start:Math.floor(resume.current),origin:location.origin},
          events:{
            onReady:()=>{
              if(!player||closed)return;
              const media:Adapter={read:()=>player!.getCurrentTime(),jump:t=>player!.seekTo(t,true),
                start:()=>player!.playVideo(),pause:()=>player!.pauseVideo(),running:()=>player!.getPlayerState()===1};
              connect(media,player.getDuration()||video.seconds);
            },
            onError:failed,onStateChange:wake,
          },
        });
      }).catch(failed);
    }
    const hide=()=>{if(document.hidden){adapter.current?.pause();flush()}};
    const stop=()=>{if(adapter.current?.running())adapter.current.pause()};
    window.addEventListener('eb-listen',stop);
    document.addEventListener('visibilitychange',hide);
    window.addEventListener('pagehide',flush);
    return()=>{
      closed=true;flush();cancelAnimationFrame(raf);clearTimeout(timer);
      window.removeEventListener('eb-listen',stop);
      window.removeEventListener('pagehide',flush);
      document.removeEventListener('visibilitychange',hide);
      v?.removeEventListener('loadedmetadata',readyNative);
      v?.removeEventListener('error',failed);
      v?.removeEventListener('timeupdate',tick);
      v?.removeEventListener('play',wake);
      v?.removeEventListener('ratechange',onRate);
      v?.removeEventListener('pause',wake);
      v?.removeEventListener('seeking',nativeSeeking);
      v?.pause();player?.destroy();host?.replaceChildren();adapter.current=undefined;
    };
  },[tile,source,video,local]);

  const src=source==='story'?asset('cinema/'+tile.id+'.mp4'):local||video?.file?.url;
  const content=<div className="film-view">
    {source==='youtube'?<div className="film-youtube" ref={frame}/>:<video ref={native} aria-label={tile.title} src={src} controls
      poster={tile.story?asset('cinema/'+tile.id+'.webp'):undefined} playsInline preload="metadata" onPlay={()=>stopAll()}>
      {tile.story&&<track kind="captions" src={asset('cinema/'+tile.id+'.vtt')} srcLang="en" label="English"/>}
    </video>}
    {status==='failed'&&<p className="film-error" role="alert">เปิดวิดีโอไม่ได้ ลองโหลดใหม่{video&&<> หรือ <a href={youtubeWatch(video)} target="_blank" rel="noreferrer">เปิดที่ YouTube ↗</a></>}</p>}
    {warning&&<p className="film-error" role="status">{warning}</p>}
  </div>;
  const controls=<div className="film-loop">
    <div>
      <button type="button" className="camp-quiet" disabled={!ready} onClick={markStart}>A · {mark===undefined?'จุดเริ่ม':filmClock(mark)}</button>
      <button type="button" className="camp-quiet" disabled={!ready||mark===undefined} onClick={markEnd}>B · สิ้นสุด</button>
      {span&&<button type="button" className="camp-quiet" disabled={!ready} aria-pressed={mode==='again'}
        onClick={()=>{if(mode==='again'){reset();pause()}else loop(span)}}>
        <Icon name="repeat" size={16}/>{mode==='again'?'หยุดวน':'วนช่วงนี้'}</button>}
      {(mark!==undefined||span)&&<button className="camp-link" onClick={clear}>ล้าง</button>}
    </div>
    {span&&<small role="status">{span.a.toFixed(1)} – {span.b.toFixed(1)} วิ{mode==='again'?' · วนแล้ว '+passes+' รอบ':mode==='shadow'?' · ฟังแล้วพูดตาม':''}</small>}
  </div>;
  return {content,controls,ready,time,duration,playing,span,heard,passes,mode,local:!!local,
    pause,seek,loop,clear,reset,speed,rate,resetRound:()=>{count(0);point(undefined)},forgetSpan:()=>setSpan(undefined),start:()=>seek(resumeAt(time,duration),true),flush,
    state:():Pick<Viewing,'seconds'|'loop'>=>({seconds:last.current,loop:selection.current})};
}
