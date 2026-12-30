import {animate} from './ink.mjs';
// One 2 × 2 plate and eight original voice lines per illustrated short.
// node scripts/cinema/encode.mjs <output-folder> [ids...]
// Compare the generated JSON timing with the corresponding entry in content/cinema.json.
// Capture exact decoded audio lengths. Align scene cuts and caption breaks on a 24 fps clock.
import {execFileSync} from 'node:child_process';
import {mkdirSync,readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const [out,...selected]=process.argv.slice(2);
if(!out)throw Error('Provide a destination');
mkdirSync(out,{recursive:true});
const raw=JSON.parse(readFileSync('content/cinema.json','utf8'));
const run=(...args)=>execFileSync('ffmpeg',['-loglevel','error','-y',...args],{maxBuffer:12e6});
const probe=(file,part)=>execFileSync('ffprobe',['-v','error','-show_entries',part,'-of','json',file],{encoding:'utf8'});
const stamp=ms=>new Date(ms).toISOString().slice(11,23);
const format=n=>(n/24).toFixed(5);
const temp=mkdtempSync(join(tmpdir(),'eb-frames-'));
try{
  for(const movie of raw){
    const {id}=movie;const lines=movie.cues.map(c=>c.line);
    if(selected.length&&!selected.includes(id))continue;
    if(!/^[a-z]+$/.test(id)||lines.length!==8)throw Error('Expected 8 lines for '+id);
    const art=join('scripts/cinema/art',id+'.png'), dest=join(out,id);
    const pcm=[],breaks=[0],cues=[];
    // 1,000 samples per frame, signed 16 bit mono.
    let frames=0;
    function pad(n){pcm.push(Buffer.alloc(2000*n));frames+=n}
    pad(7);
    for(const [i,line]of lines.entries()){
      const chunk=run('-i',join('public/cinema/lines',id+'-'+i+'.webm'),'-ac','1','-ar','24000','-f','s16le','pipe:1');
      if(chunk.length<36000||chunk.length>480000)throw Error('Check narration '+id+' '+i);
      const start=Math.round(frames*1000/24);
      const len=Math.ceil(chunk.length/2000);
      pcm.push(chunk,Buffer.alloc(len*2000-chunk.length));
      frames+=len;
      const end=Math.round(frames*1000/24);
      cues.push({line,start,end});
      pad(i===7?10:i%2?4:2);
      if(i%2){breaks.push(frames);if(i<7)pad(3)}
    }
    const sound=join(temp,'sound.pcm');
    writeFileSync(sound,Buffer.concat(pcm));
    if(!['mittens','window'].includes(id)){
      await animate(id,dest,breaks,movie.poster??0,sound);
    }else{
      const {width,height}=JSON.parse(probe(art,'stream=width,height')).streams[0];
      if(Math.abs(width/height-16/9)>.05)throw Error('Review plate aspect ratio for '+id);
      const vf=[],inputs=[];
      for(let i=0;i<4;i++){
        const file=join(temp,i+'.png');
        const x=i%2?Math.ceil(width/2)+4:4,y=i>1?Math.ceil(height/2)+4:4;
        const crop='crop='+[Math.floor(width/2)-8,Math.floor(height/2)-8,x,y].join(':');
        run('-i',art,'-vf',crop+',scale=832:468:flags=lanczos,setsar=1','-frames:v','1',file);
        if(i===(movie.poster??0))run('-i',file,'-c:v','libwebp','-quality','88','-frames:v','1',dest+'.webp');
        inputs.push('-loop','1','-framerate','24','-i',file);
        vf.push('['+i+':v]trim=end_frame='+(breaks[i+1]-breaks[i])+',setpts=PTS-STARTPTS,format=yuv420p[s'+i+']');
      }
      vf.push('[s0][s1][s2][s3]concat=n=4:v=1:a=0[v]');
      run(...inputs,'-f','s16le','-ar','24000','-ac','1','-i',sound,
        '-filter_complex',vf.join(';'),'-map','[v]','-map','4:a:0','-c:v','libx264','-preset','medium','-tune','stillimage',
        '-crf','19','-g','72','-threads','3','-pix_fmt','yuv420p','-force_key_frames',breaks.slice(0,4).map(format).join(','),
        '-c:a','aac','-ar','48000','-b:a','96k','-movflags','+faststart','-metadata','title='+movie.title,dest+'.mp4');
    }
    const seconds=+JSON.parse(probe(dest+'.mp4','format=duration')).format.duration;
    if(Math.abs(seconds-frames/24)>.05)throw Error('Timing error '+id);
    writeFileSync(dest+'.vtt','WEBVTT\n\n'+cues.map(({line,start,end})=>stamp(start)+' --> '+stamp(end)+'\n'+line+'\n').join('\n'));
    writeFileSync(join(out,id+'.json'),JSON.stringify({...movie,seconds,cues},null,2)+'\n');
    console.log(id,seconds+' seconds',frames+' frames',cues.length+' cues');
  }
}finally{rmSync(temp,{recursive:true,force:true})}
