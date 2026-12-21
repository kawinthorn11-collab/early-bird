// Print the same short listening and reply exercises used by the site.
// One page per lesson, so the page number is also the stage number on the map.
import { readFileSync } from 'node:fs';
import { ROOT } from './lib.mjs';
import { resolve } from 'node:path';

const read=path=>JSON.parse(readFileSync(resolve(ROOT,path),'utf8'));
const notes=read('content/b2/fieldwork.json');
const replies=read('content/b2/minute.json');
const esc=t=>String(t).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const style=`
@page {size:A4;margin:12mm 13mm;}
*{box-sizing:border-box}
body{font:400 11.5pt/1.52 Sarabun,sans-serif;color:#15392f;margin:0;print-color-adjust:exact;-webkit-print-color-adjust:exact}
article{height:272mm;width:184mm;display:flex;flex-direction:column;break-after:page;position:relative}
article:last-child{break-after:auto}h1,h2,p{margin:0}
header,.rail,.pair,footer,aside,.stamp{display:flex;align-items:center}
header,.rail,.pair,footer{justify-content:space-between}
header{border-bottom:2px solid #163b31;padding-bottom:2mm;gap:6mm}
header>a{text-align:center;color:#15392f;text-decoration:none;flex:none;font:600 8pt Prompt}
header img{display:block;width:25mm;height:25mm;image-rendering:pixelated}
.rail{font:600 9.8pt Prompt;padding-bottom:2.5mm;border-bottom:.35mm solid #d5e2da}
.brand{font-weight:700;letter-spacing:.06em}.brand b{color:#be2853}
.overline{font:600 10pt/1.35 Prompt;color:#326c50}
h1{font:700 24pt/1.23 Prompt;margin:2mm 0 1mm;letter-spacing:-.035em;text-wrap:balance}
.subtitle{color:#435c51;font-size:11pt;line-height:1.4}
section{margin-top:5mm}
h2{display:flex;gap:2mm;align-items:center;font:600 12pt/1.35 Prompt;margin:0 0 1.4mm}
h2 span{display:inline-flex;align-items:center;justify-content:center;font:700 9pt Prompt;width:7mm;height:7mm;background:#165840;color:white;border-radius:50%}
.cue{color:#345348}
.exercise{padding:3mm 4mm;border-radius:3mm;background:#eef5f1;margin-top:2mm}
.exercise b,.line,.response{font-size:12.5pt;line-height:1.4}
.pair{gap:6mm;margin-top:1.5mm;align-items:baseline}
.pair span{flex:1;display:flex;gap:1mm;align-items:baseline}
.pair strong{font-family:Prompt;color:#236a4a;flex:none}
mark{padding:0 1mm;background:#ffe8a3;color:inherit;border-radius:1mm}
.line{font-weight:700;margin-bottom:1mm}
.meaning{font-size:11pt;color:#316748}
.response{font-weight:600;color:#123f32;margin-bottom:1mm}
aside{padding:2.7mm 4mm;background:#fff7de;border-left:1mm solid #e5ad41;margin:2mm 0 0;font-size:10.7pt}
.hint{font-size:10pt;color:#435e54}
.writing{flex:1;min-height:20mm;display:flex;flex-direction:column;margin-bottom:5mm}
.writing div{flex:1;border-bottom:.32mm solid #b6c8be}
.word{display:grid;grid-template-columns:31fr 69fr;gap:6mm;color:#37634e;margin-bottom:4mm}
.word b{border-bottom:.32mm solid #b6c8be;font:600 9.9pt/1.25 Prompt;padding-bottom:11mm}
.word b small{display:block;font:400 10pt/1.4 Sarabun;color:#4b6759}
.stamp{font-size:10pt;gap:3mm;color:#3c584c;margin:1mm 0 4mm}
.stamp i{display:inline-block;border:.38mm solid #52765e;width:3.6mm;height:3.6mm;border-radius:.8mm;margin:0 -1.3mm 0 0}
.key{border-top:.42mm dashed #9baea4;padding:3mm 0;font-size:10pt}
.key b{font:600 10pt Prompt}
.model{font:600 11.5pt/1.5 Sarabun}
footer{border-top:.35mm solid #d5e2da;padding-top:2.6mm;color:#50685c;font:600 9pt Prompt}
footer a{color:#176846;text-underline-offset:.7mm}
@media screen{body{background:#f0f6f4}article{margin:15px auto;box-shadow:0 0 0 12mm white,0 5px 32px #384e3d12;margin-block:18mm;background:white}}
`;

export function workbook(episodes,fonts,track,qrFile) {
  const codes=read(qrFile);
  return `<!doctype html><html lang="th"><meta charset="utf-8"><title>Early Bird · ฟังให้เข้าใจ ลองตอบเอง</title>
    <style>${fonts}${style}</style><body>${episodes.map((e,i)=>{
    const {id,week,level}=e;
    const {url,data}=codes[id];
    const note=notes[id], task=replies[id];
    if(!url.endsWith('/ep/'+id+'/minute') || !data.startsWith('data:image/png;base64,')) throw Error('Check QR for '+id);
    const {line,focus,focusAt}=note;
    if (line.slice(focusAt,focusAt+focus.length)!==focus) throw Error('Check focus for '+id);
    const sentence=esc(line.slice(0,focusAt))+'<mark>'+esc(focus)+'</mark>'+esc(line.slice(focusAt+focus.length));
    const flip=(i+Math.floor(i/3)+Math.floor(i/7))%2;
    const options=flip?[note.other,note.correct]:[note.correct,note.other];
    const day=String(i+1).padStart(3,'0');
    const title=e.scenes[0].big;
    const unit=e.title_th.split(/[:：]/)[0];
    return `<article id="${id}">
      <div class="rail"><span class="brand">EARLY BIRD <b>·</b> BU</span><span>สัปดาห์ที่ ${week} &nbsp;·&nbsp; ด่าน ${day} / ${episodes.length} &nbsp;·&nbsp; ${id}</span></div>
      <header>
        <div><p class="overline">${esc(track[e.track][0])} &nbsp; / &nbsp; ${level}</p>
        <h1 lang="en">${esc(title)}</h1><p class="subtitle">${esc(unit)}</p></div>
        <a href="${url}"><img alt="เปิดเสียง ${id}" width="95" height="95" src="${data}">แตะหรือสแกนเพื่อฟัง</a>
      </header>
      <section><h2><span>1</span>ฟังก่อนดูประโยค</h2><p class="cue">ปิดส่วนล่างไว้ · ${esc(note.cue)}</p>
        <div class="exercise" lang="en"><b>${esc(note.question)}</b>
          <div class="pair"><span><strong>A</strong>${esc(options[0])}</span><span><strong>B</strong>${esc(options[1])}</span></div>
        </div>
      </section>
      <section><h2><span>2</span>ฟังซ้ำ จับกลุ่มคำ แล้วพูดตาม</h2>
        <div class="line" lang="en">${sentence}</div>
        <p class="meaning" lang="en">${esc(note.meaning)}</p>
        <aside>${esc(note.tip)}</aside>
      </section>
      <section><h2><span>3</span>เปลี่ยนสถานการณ์ แล้วลองตอบเอง</h2>
        <div class="response" lang="en">${esc(task.prompt)}</div>
        <p class="hint">ถ้ายังนึกไม่ออก ลองขึ้นต้นด้วย &nbsp;<b lang="en">${esc(task.hint)}</b></p>
      </section>
      <div class="writing"><div></div><div></div><div></div></div>
      <div class="word"><b>คำหรือวลีที่อยากเก็บ<small lang="en">Word or phrase</small></b><b>ลองอธิบายด้วยภาษาอังกฤษง่าย ๆ<small lang="en">What does it mean in your own words?</small></b></div>
      <div class="stamp"><i></i> ฟังรู้เรื่อง &nbsp; <i></i> พูดตามได้ &nbsp; <i></i> ตอบเองโดยไม่อ่าน &nbsp; &nbsp; ทวนอีกครั้งวันที่ ________________</div>
      <div class="key"><b>เช็กหลังตอบ &nbsp;·&nbsp; ${flip?'B':'A'}</b>&nbsp; ${esc(note.correct)}
        <p class="model"><span>ตัวอย่างคำตอบ &nbsp;</span><span lang="en">${esc(task.reply)}</span></p></div>
      <footer><span>Early Bird &nbsp; / &nbsp; Pete &amp; Punch</span>
        <a href="${url.slice(0,-7)}">ไปที่บทเรียนเต็ม ${id}</a><span>${day}</span></footer>
    </article>`;
  }).join('')}</body></html>`;
}
