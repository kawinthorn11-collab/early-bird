import { useEffect, useRef, useState } from 'react';
import { asset, stopAll } from './audio';
import type { Track } from './lessonTracks';
import { Icon } from './Icon';
import { ClipPractice } from './ClipPractice';
import { cacheKey, clipDuration, clipTime, downloadLessonVideo, VIDEO_CACHE, youtubePlayer, youtubeThumb, youtubeWatch, type FieldNote } from './lessonMedia';

type Source = 'poster' | 'youtube' | 'publisher' | 'local';
export function CourseVideo({ note, track, back }: { note: FieldNote; track: Track; back: () => void }) {
  const video = note.video;
  const art = asset('camp/scenes/' + track + '.webp');
  const { file } = video;
  const [src, setSource] = useState<Source>('poster');
  const [fallback, setFallback] = useState(false);
  const [local, setLocal] = useState('');
  const [saving, busy] = useState(false);
  const [error, warn] = useState('');
  const controller = useRef<AbortController>();
  const [available, setAvailable] = useState(false);
  const [remove, confirmRemove] = useState(false);
  useEffect(() => {
    if (!file || !window.isSecureContext || !('caches' in window) || !crypto.subtle) return;
    const signal = (controller.current = new AbortController()).signal;
    void caches.open(VIDEO_CACHE).then(c=>c.match(cacheKey(video))).then(async r=>{
      const blob = await r?.blob();
      if (signal.aborted) return;
      setAvailable(true);
      if (blob?.size === file.bytes) setLocal(URL.createObjectURL(blob));
    }).catch(()=>{ /* Private browsers can disable Cache Storage. The source still works. */ });
    return () => controller.current?.abort();
  }, [file, video]);
  useEffect(()=>()=>{ if (local) URL.revokeObjectURL(local); },[local]);
  const pick = (s: Source) => { stopAll(); warn(''); setSource(s); };
  const keep = async () => {
    if (!controller.current || saving) return;
    const { signal } = controller.current;
    busy(true); warn('');
    try {
      const blob = await downloadLessonVideo(video, signal);
      if (!signal.aborted) setLocal(URL.createObjectURL(blob));
    } catch {
      if (!signal.aborted) warn('ยังเก็บคลิปไม่ได้ ลองเช็กอินเทอร์เน็ตหรือพื้นที่ว่าง แล้วกดเก็บอีกครั้ง');
    } finally { if (!signal.aborted) busy(false); }
  };
  const forget = async () => {
    try {
      const cache = await caches.open(VIDEO_CACHE);
      await cache.delete(cacheKey(video));
      if (src === 'local') setSource('poster');
      setLocal(''); confirmRemove(false);
    } catch { warn('ยังลบไฟล์จากเบราว์เซอร์ไม่ได้ ลองอีกครั้ง'); }
  };
  const primary = local ? 'local' : file ? 'publisher' : 'youtube';
  return <div className="course-video">
    <div className="cw-cue"><Icon name="headset" size={22}/><span><b>ลองฟังให้เจอ</b> {note.cue}</span></div>
    {file && (src === 'publisher' || src === 'local') ?
      <ClipPractice key={src} url={src==='local'?local:file.url} title={video.title}
        onError={()=>warn('เปิดไฟล์นี้ไม่ได้ ลองเลือก YouTube หรือลิงก์ต้นฉบับด้านล่าง')}/> :
    <div className="cw-theater">
      {src === 'poster' && <button className="cw-cover" style={{ backgroundImage: 'linear-gradient(#12333085,#0e2a2bb8),url(' + art + ')', backgroundSize: 'cover', backgroundPosition: 'center' }} onClick={()=>pick(primary)}>
        {!fallback && !local && <img src={youtubeThumb(video)}
          referrerPolicy="no-referrer" onError={()=>setFallback(true)} alt=""/>}
        <span className="cw-press"><Icon name="play" size={29} filled/></span>
        <span>{local ? 'เล่นจากเครื่อง' : file ? 'เล่นจาก VOA' : 'เปิด YouTube'} · {clipTime(clipDuration(video))}</span>
      </button>}
      {src === 'youtube' && <iframe title={video.title} src={youtubePlayer(video)}
        referrerPolicy="strict-origin-when-cross-origin" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen/>}
    </div>}
    <h3 lang="en">{video.title}</h3>
    <div className="cw-credit" lang="en">{video.channel}
      {file && <> · <a href={file.page} target="_blank" rel="noreferrer">learningenglish.voanews.com</a></>}
    </div>
    <div className="cw-actions">
      {src !== 'youtube' && (src !== 'poster' || file) && <button className="eb-tool" onClick={()=>pick('youtube')}>ดูผ่าน YouTube</button>}
      {file && src==='youtube' && !local && <button className="eb-tool" onClick={()=>pick('publisher')}><Icon name="play" size={15} />เล่นจาก VOA</button>}
      {local && src !== 'local' && src !== 'poster' && <button className="eb-tool" onClick={()=>pick('local')}>เล่นจากเครื่อง</button>}
      {file && available && !local && <button className="eb-tool" onClick={keep} disabled={saving}>
        <Icon name="save" size={16}/>{saving?'กำลังเก็บคลิป…':'เก็บในเครื่อง · '+(file.bytes/1e6).toFixed(1)+' MB'}
      </button>}
      {local && <a className="eb-tool" download={'Early-Bird-'+video.id+'.mp4'} href={local}>บันทึกไฟล์ MP4</a>}
      <a className="eb-link" href={youtubeWatch(video)} target="_blank" rel="noopener">เปิดในแอป YouTube ↗</a>
      {file && !local && <a className="eb-link" href={file.url+(file.url.includes('?')?'&':'?')+'download=1'} target="_blank" rel="noreferrer">MP4 จาก VOA ↗</a>}
    </div>
    {error && <p className="cw-warning" role="alert">{error}</p>}
    {local && <div className="cw-stored" role="status">
      <Icon name="check" size={16}/> {remove?'ลบคลิปออกจากเบราว์เซอร์นี้ไหม':'เก็บคลิป VOA ไว้ในเบราว์เซอร์นี้แล้ว'}
      {remove ? <><button className="eb-link" onClick={forget}>ลบ</button><button className="eb-link" onClick={()=>confirmRemove(false)}>ยกเลิก</button></>
        : <button className="eb-link" onClick={()=>confirmRemove(true)}>ลบคลิป</button>}
    </div>}
    <p className="cw-caption">{saving?'อยู่หน้านี้จนเก็บเสร็จ หรือไปต่อเพื่อยกเลิกการดาวน์โหลด':(src==='youtube'?video.seconds:clipDuration(video))>240?'ลองฟังช่วงสั้น ๆ แล้วหยุดเมื่อได้ใจความ':'รอบแรกฟังเอาเรื่อง รอบต่อไปค่อยดูคำที่ได้ยิน'}
      {' '}<button onClick={back} className="eb-link">ฟังตัวอย่างแทน</button></p>
  </div>;
}
