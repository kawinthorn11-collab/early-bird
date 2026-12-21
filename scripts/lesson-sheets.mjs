// Typeset one study spread per lesson. The largest lessons get an extra reading or review page.
export const paperCss=`
@page{size:A4;margin:11mm 12mm}
.sheet{--ink:#12382f;--paper-line:#c7dad0;--muted:#52645f;font:400 10.8pt/1.44 Sarabun;color:var(--ink);height:273mm;width:186mm;display:flex;flex-direction:column;break-after:page;overflow-wrap:anywhere}
.sheet:last-child{break-after:auto}
.sheet .rail,.sheet footer{display:flex;justify-content:space-between;align-items:center;gap:4mm;font:600 9pt Prompt}
.sheet .rail{border-bottom:2pt solid var(--c);padding-bottom:1.6mm}
.sheet .rail b,.sheet a,.sheet h2,.sheet .callout{color:var(--c)}
.sheet h1{font:700 15pt/1.24 Prompt;letter-spacing:-.016em;margin:3mm 0 1mm;text-wrap:balance}
.sheet h1 .topic{font-size:13pt}
.sheet .rail span{letter-spacing:.03em}
.sheet .rail a{font-size:9pt}
.sheet a{text-underline-offset:.7mm}
.sheet .body{--sz:10.7pt;font-size:var(--sz);min-height:0}
.sheet .rubric,.sheet p{margin:0 0 .36em}
.sheet .objective{margin:.72em 0 .9em;padding:.5em .76em;border-left:1mm solid #e4af54;background:#fff6de}
.sheet .columns{columns:2;column-gap:7mm;column-rule:.3mm solid #e0e9e5}
.sheet .columns>section,.sheet .columns>li{break-inside:avoid;display:block;margin:0 0 .85em;overflow-wrap:anywhere}
.sheet h2{border:0;margin:0 0 .2em;font:600 1.04em/1.36 Prompt;break-after:avoid}
.sheet .caption{font:600 10.5pt/1.35 Sarabun;color:#4c665c}
.sheet .tip{background:#eaf5ef;border:none;padding:.6em .75em;border-radius:2mm}
.sheet .cmp{display:block}
.sheet .cmp div{padding:.28em .55em .45em;background:#f0f6f2;border:none}
.sheet .cmp div+div{margin-top:.35em;background:#fbf4e4}
.sheet .cmp b{font:600 1em Sarabun}
.sheet .ex .en,.sheet td.f,.sheet .dlg b{font:600 1em/1.4 Sarabun}
.sheet .ex .th,.sheet .muted,.sheet .dlg .muted{font-size:.94em;color:#475a54}
.sheet .hl{background:#ffedb8}
.sheet .ex li{margin-bottom:.17em;padding-block:0}
.sheet td{border-color:#cadbd4;padding:.13em .35em}
.sheet td:first-child{background:#f0f6f3}
.sheet .question{position:relative;padding-left:1.8em;margin-bottom:.84em;break-inside:avoid}
.question .num{position:absolute;left:0;top:0;font-weight:700;color:var(--c)}
.sheet .opts{display:flex;flex-wrap:wrap;gap:.07em .98em;font-size:.97em;line-height:1.35;margin-top:.22em;color:#36554b}
.opts b{color:var(--c);margin-right:.24em}
.sheet .opts span{max-width:100%}
.sheet .answer-strip{border-top:.42mm dashed #809b91;padding-top:2.5mm;margin:.62em 0 .34em;font:600 1em/1.5 Prompt;display:flex;align-items:baseline;flex-wrap:wrap;gap:0 1.7mm}
.sheet .answer-strip span{font-weight:600}
.sheet .rationale{font-size:.97em}
.sheet .rationale p{margin:0 0 .35em;break-inside:avoid}
.sheet .notepad{display:flex;flex-direction:column;justify-content:flex-end;flex:1;gap:0}
.sheet .notepad div{flex:1;max-height:11mm;border-bottom:.24mm solid #bdcec7}
.sheet .notepad span{font:600 10pt Prompt;color:var(--c)}
.sheet footer{margin-top:auto;padding-top:1.5mm;color:#476256;font:600 8.9pt/1.35 Sarabun;border-top:.4mm solid var(--paper-line)}
.sheet .notepad:not(:empty){padding:1.5mm 0 4mm}
.sheet footer .footnote{font:400 8pt Sarabun;text-align:center}
@media screen{body:has(.sheet){background:#eff5f2}.sheet{background:white;box-shadow:0 0 0 11mm white;margin:15mm auto}}
`;

export function lessonPaper(e, n, track, sceneHtml, rich, esc) {
  const letter='ABCD';
  const label=track[e.track][0];
  const tint={sound:'#6653a2',talk:'#ae3457',grammar:'#235b83',slang:'#a33256',ielts:'#87364a',toeic:'#915808',vocab:'#12614a'}[e.track];
  const url='https://kawinthorn11-collab.github.io/early-bird/#/ep/'+e.id;
  const stage=String(n).padStart(3,'0');
  const study=e.scenes.filter(s=>s.k!=='title').map(sceneHtml).join('');
  const notes=(e.notes||[]).map(note=>`<section><h2>${esc(note.h)}</h2><ul>${note.items.map(x=>'<li>'+rich(x)+'</li>').join('')}</ul></section>`).join('');
  const problems=e.quiz.map((q,i)=>`<div class="question"><b class="num">${i+1}.</b>${rich(q.q.replaceAll('___','______'))}<div class="opts">${q.o.map((o,j)=>`<span><b>${letter[j]}.</b>${esc(o)}</span>`).join('')}</div></div>`).join('');
  const key=`<div class="solution"><div class="answer-strip"><b>เฉลย</b>${e.quiz.map((q,i)=>`<span>${i+1}.${letter[q.a]}</span>`).join('')}</div>
    <div class="columns rationale">${e.quiz.map((q,i)=>`<p><b>${i+1}</b>&nbsp; ${rich(q.coach || q.why)}</p>`).join('')}</div></div>`;
  const page=(part,title,body)=>`<article class="sheet" data-id="${e.id}" data-part="${part}" style="--c:${tint}">
    <div class="rail"><span>EARLY BIRD &nbsp;·&nbsp; BU &nbsp; / &nbsp; ${e.id} &nbsp; / &nbsp; ${label} &nbsp;·&nbsp; ${e.level}</span><a href="${url}">เปิดด่าน ${stage} ออนไลน์</a></div>
    <h1>${title}</h1><div class="body">${body}</div><div class="notepad"></div>
    <footer><a href="${url}/minute">ฝึกฟัง 1 นาที</a><span class="footnote">แบบฝึกอิสระสำหรับผู้เรียน · ไม่ใช่เอกสารของมหาวิทยาลัยหรือผู้จัดสอบ</span>
      <span>สัปดาห์ที่ ${e.week} &nbsp; / &nbsp; ${e.id} &nbsp; · &nbsp; <b></b></span></footer>
    </article>`;
  const source=e.quiz.some(q=>q.refs?.length);
  return page('read',esc(e.title_th),
    `<div class="caption">${esc(e.title_en)}</div><p class="objective"><b>เป้าหมาย &nbsp;</b>${rich(e.goal_th)}</p>
    <div class="columns lesson-content">${study}${notes}</div>`)
    + page('write',`ลองใช้ด้วยตัวเอง &nbsp;·&nbsp; <span class="topic">${esc(e.scenes[0].big)}</span>`,
    `<p class="rubric">เลือกคำตอบ ${e.quiz.length} ข้อ${source?' ใช้ข้อมูลประกอบจากหน้าสรุปหรือเปิดฟังในด่าน':''} แล้วตรวจพร้อมกันตอนท้าย</p>
    <div class="columns problems">${problems}</div>${key}`);
}

// Layout only after the local Thai and Latin fonts have loaded. Measure before printing
// and keep each question together. Split long sets rather than reducing the type past 9.5pt.
function layout() {
  const all=()=>Array.from(document.querySelectorAll('.sheet'));
  const remaining=sheet=>{
    const room=sheet.getBoundingClientRect().height;
    const sum=[...sheet.children].filter(n=>!n.matches('.notepad')).reduce((height,n)=>{
      const style=getComputedStyle(n);
      return height+n.getBoundingClientRect().height+(n.matches('footer')?0:parseFloat(style.marginTop)+parseFloat(style.marginBottom));
    },0);
    return room-sum;
  };
  const scale=pages=>{
    let pending=pages;
    for (const size of [11.5,11,10.5,10,9.5]) {
      if (!pending.length)break;
      for(const page of pending)page.querySelector('.body').style.setProperty('--sz',size+'pt');
      pending=pending.filter(p=>remaining(p)<17);
    }
    return pending;
  };
  const prepare=async()=>{
    await document.fonts.ready;
    for (const sheet of all()) sheet.querySelector('.body').style.flex='none';
    const tall=scale(all());
    const modified=[];
    for (const page of tall) {
      const extra=page.cloneNode(true);
      const read=page.dataset.part==='read';
      extra.dataset.part=read?'notes':'answers';
      if(read) {
        const original=page.querySelector('.lesson-content');
        const items=Array.from(original.children);
        const limit=items.reduce((sum,x)=>sum+x.offsetHeight,0)*0.46;
        let h=0,i=0;
        while(i<items.length-1 && h+items[i].offsetHeight/2<limit)h+=items[i++].offsetHeight;
        i=Math.max(i,1);
        extra.querySelector('.caption').remove();
        extra.querySelector('.objective').remove();
        extra.querySelector('.lesson-content').replaceChildren(...items.slice(i));
      } else {
        const answer=page.querySelector('.solution');
        extra.querySelector('.body').replaceChildren(answer);
        extra.querySelector('h1').textContent='ทบทวนหลังตอบ · '+page.dataset.id;
      }
      page.after(extra);
      modified.push(page,extra);
    }
    for (const s of scale(modified)) s.querySelector('.body').style.lineHeight='1.32';
    const sheets=all();
    const space=sheets.map(remaining);
    const groups=new Map();
    for(const s of sheets) {
      if(!groups.has(s.dataset.id))groups.set(s.dataset.id,[]);
      groups.get(s.dataset.id).push(s);
    }
    sheets.forEach((p,i)=>{
      const group=groups.get(p.dataset.id);
      p.querySelector('footer b').textContent=(1+group.indexOf(p))+' / '+group.length;
      const rows=Math.min(9,Math.floor((space[i]-53)/33));
      if(rows>0){
        const pad=p.querySelector('.notepad');
        const prompt=p.matches('[data-part=read],[data-part=notes]')?'วลีที่อยากนำไปใช้และความหมายภาษาอังกฤษ':'ลองเขียนประโยคใหม่จากข้อที่อยากทวน';
        pad.innerHTML='<span>'+prompt+'</span>'+'<div></div>'.repeat(rows);
      }
      p.dataset.space=Math.floor(space[i]);
    });
    document.body.dataset.laidOut='1';
  };
  addEventListener('load',prepare,{once:true});
}
export const typeset=`<script>(${layout.toString()})();</script>`;
