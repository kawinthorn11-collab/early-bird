// node scripts/make-sheets.mjs [G01 ...] — prints an A4 summary sheet per Road to B2 episode and mock test to public/sheets/<id>.pdf,
// plus public/sheets/all.pdf with every episode. Uses the ego lite browser in headless mode (the only browser this project uses).
import { readFile, readdir, writeFile, mkdir, rm } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import os from 'node:os';
import path from 'node:path';
import { ROOT } from './lib.mjs';
import { paperCss, lessonPaper, typeset } from './lesson-sheets.mjs';
import { workbook } from './study-book.mjs';

const run = promisify(execFile);
const EGO = '/Applications/ego lite.app/Contents/MacOS/ego lite';
const OUT = path.join(ROOT, 'public/sheets');
const TMP = path.join(os.tmpdir(), 'eb-sheets');
const args = process.argv.slice(2);
const option = (name) => args.find(x=>x.startsWith(name+'='))?.slice(name.length+1);
const markup = option('--html');
const codes = option('--qr');
const only = args.filter(x=>!x.startsWith('--'));

const load = async (d) => {
  const dir = path.join(ROOT, 'content/b2', d);
  return Promise.all((await readdir(dir)).filter((f) => f.endsWith('.json')).sort().map(async (f) => JSON.parse(await readFile(path.join(dir, f), 'utf8'))));
};
const eps = (await load('episodes')).sort((a, b) => a.week - b.week || a.id.localeCompare(b.id));
const mocks = await load('mocks');

const TRACK = { sound: ['ออกเสียงแบบอเมริกัน', '#7a3fd0'], slang: ['ภาษาวัยรุ่นอเมริกัน', '#e0337f'], grammar: ['แกรมมาร์', '#2747d6'], talk: ['พูดคุย', '#e0337f'], toeic: ['TOEIC', '#d07c00'], ielts: ['IELTS', '#d8372b'], vocab: ['คำศัพท์', '#00915a'] };
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const rich = (s) => esc(s).replace(/\*\*([^*]+)\*\*/g, '<b class="hl">$1</b>').replace(/~~([^~]+)~~/g, '<s>$1</s>');
const font = (fam, file, w) => `@font-face{font-family:${fam};font-weight:${w};src:url("file://${ROOT}/node_modules/@fontsource/${fam.toLowerCase()}/files/${file}") format("woff2");}`;
const FONTS = [
  ...['400', '600', '700'].flatMap((w) => [font('Sarabun', `sarabun-thai-${w}-normal.woff2`, w), font('Sarabun', `sarabun-latin-${w}-normal.woff2`, w)]),
  ...['600', '700'].flatMap((w) => [font('Prompt', `prompt-thai-${w}-normal.woff2`, w), font('Prompt', `prompt-latin-${w}-normal.woff2`, w)]),
  font('Chonburi', 'chonburi-thai-400-normal.woff2', 400), font('Chonburi', 'chonburi-latin-400-normal.woff2', 400),
].join('');

const CSS = `${FONTS}
@page { size: A4; margin: 11mm 12mm 12mm; }
* { box-sizing: border-box; }
body { margin: 0; font: 10.2pt/1.5 Sarabun, sans-serif; color: #1c1a20; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.page { break-after: page; } .page:last-child { break-after: auto; }
header { display: flex; justify-content: space-between; align-items: flex-end; gap: 10px; padding-bottom: 6px; border-bottom: 3px solid #1c1a20; margin-bottom: 8px; }
header .k { font: 700 8.5pt Prompt; letter-spacing: .04em; color: var(--c); }
header h1 { margin: 0; font: 400 19pt/1.2 Chonburi, serif; }
header .en { font: 600 10.5pt Prompt; color: #5b5663; }
header .wk { flex: none; white-space: nowrap; text-align: center; padding: 4px 10px; border: 2.5px solid #1c1a20; border-radius: 8px; background: var(--c); color: #fff; font: 700 9pt/1.2 Prompt; }
header .wk b { display: block; font: 400 18pt/1 Chonburi; }
.goal { margin: 0 0 8px; padding: 5px 10px; background: #fff1b8; border-left: 5px solid var(--c); }
.cols { columns: 2; column-gap: 7mm; }
section { break-inside: avoid; margin-bottom: 7px; }
h2 { margin: 0 0 3px; font: 700 10.5pt/1.3 Prompt; color: var(--c); border-bottom: 1.5px solid #d8cfbb; }
ul, ol { margin: 0; padding-left: 16px; } li { margin: 1px 0; }
table { width: 100%; border-collapse: collapse; } td { padding: 2px 5px; border: 1px solid #d8cfbb; vertical-align: top; }
td:first-child { width: 30%; font-weight: 600; background: #f3eee2; } td.f { font: 700 10pt Prompt; }
.ex li { list-style: none; margin-left: -16px; padding: 2px 0 2px 8px; border-left: 3px solid var(--c); margin-bottom: 3px; }
.ex .en { font-weight: 600; } .ex .th, .muted { color: #5b5663; font-size: 9pt; }
.fix .w { color: #c42a1e; text-decoration: line-through; } .fix .r { color: #0a6b42; font-weight: 600; }
.cmp { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; } .cmp div { padding: 3px 6px; border: 1.5px solid #1c1a20; border-radius: 6px; } .cmp b { font-family: Prompt; }
.hl { background: #ffe680; font-weight: 700; padding: 0 2px; }
.dlg p { margin: 0 0 2px; } .dlg b { font-family: Prompt; color: var(--c); }
.tip { padding: 5px 8px; background: #ffe680; border: 1.5px solid #1c1a20; }
.quiz { margin-top: 4px; } .quiz ol { columns: 2; column-gap: 7mm; } .quiz li { break-inside: avoid; margin-bottom: 4px; }
.quiz .o { color: #3d3945; font-size: 9.3pt; } .quiz .o span { margin-right: 9px; white-space: nowrap; }
.key { margin-top: 6px; padding-top: 4px; border-top: 1.5px dashed #a89e89; font-size: 8.6pt; color: #3d3945; }
.write { margin-top: 6px; } .write .ln { height: 7.5mm; border-bottom: 1px solid #c9c0ad; }
footer { margin-top: 6px; font-size: 7.5pt; color: #8a8494; text-align: right; }
.passage { padding: 6px 9px; border: 1.5px solid #d8cfbb; border-radius: 6px; } .passage p { margin: 0 0 4px; }
.model p { margin: 0 0 4px; }
`;

const L = 'ABCD';

function sceneHtml(s) {
  const h = s.head ? `<h2>${esc(s.head)}</h2>` : '';
  switch (s.k) {
    case 'formula': return `<section>${h}<table>${s.rows.map(([l, f]) => `<tr><td>${esc(l)}</td><td class="f">${esc(f)}</td></tr>`).join('')}</table></section>`;
    case 'points': return `<section>${h}<ul>${s.items.map((t) => `<li>${rich(t)}</li>`).join('')}</ul></section>`;
    case 'examples': return `<section class="ex">${h}<ul>${s.items.map(([en, th]) => `<li><div class="en">${rich(en)}</div><div class="th">${esc(th)}</div></li>`).join('')}</ul></section>`;
    case 'compare': return `<section>${h}<div class="cmp">${[s.a, s.b].map((c) => `<div><b>${esc(c.title)}</b><ul>${c.items.map((t) => `<li>${rich(t)}</li>`).join('')}</ul></div>`).join('')}</div></section>`;
    case 'fix': return `<section class="fix">${h}<ul>${s.items.map(([w, r, why]) => `<li><span class="w">${esc(w)}</span> → <span class="r">${rich(r)}</span> <span class="muted">${esc(why)}</span></li>`).join('')}</ul></section>`;
    case 'dialogue': return `<section class="dlg">${h}${s.turns.map(([who, en, th]) => `<p><b>${esc(s.cast[who].name)}:</b> ${esc(en)} <span class="muted">${esc(th)}</span></p>`).join('')}</section>`;
    case 'chart': return `<section>${h}<table>${s.series.map((x) => `<tr><td>${esc(x.name)}</td><td>${s.labels.map((l, i) => `${esc(l)}: ${x.data[i]}${s.unit ? ` ${esc(s.unit)}` : ''}`).join(' · ')}</td></tr>`).join('')}</table></section>`;
    case 'exam': return `<section>${h || '<h2>ตัวอย่างข้อสอบ</h2>'}<p>${rich(s.q.replace(/___/g, '______'))}<br>${s.o.map((o, i) => `${L[i]}. ${esc(o)}`).join(' &nbsp; ')}</p><p class="muted">ตอบ ${L[s.a]} · ${esc(s.why)}</p></section>`;
    case 'timeline': return `<section>${h}<ul>${s.marks.map(x=>'<li>'+esc(x.label)+'</li>').join('')}</ul></section>`;
    case 'tip': return `<section><div class="tip"><b>ลองจำ</b> &nbsp; ${rich(s.text)}</div></section>`;
    default: return '';
  }
}

const episodePage=(e)=>lessonPaper(e,eps.indexOf(e)+1,TRACK,sceneHtml,rich,esc);

/** Prompt lines: "|" rows become a table, the rest paragraphs. */
const promptHtml = (text) => {
  const lines = text.split('\n').filter(Boolean);
  const rows = lines.filter((l) => l.startsWith('|')).map((l) => l.split('|').slice(1, -1).map((c) => esc(c.trim())));
  const table = rows.length ? `<table>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</table>` : '';
  const first = lines.findIndex((l) => l.startsWith('|'));
  return first < 0 ? lines.map((l) => `<p>${rich(l)}</p>`).join('')
    : [...lines.slice(0, first).map((l) => `<p>${rich(l)}</p>`), table, ...lines.slice(first + rows.length).map((l) => `<p>${rich(l)}</p>`)].join('');
};

function mockPage(m) {
  const all = m.sections.flatMap((s) => s.qs);
  const secs = m.sections.map((s, i) => `<section><h2>ส่วนที่ ${i + 1}: ${esc(s.title)}</h2><p class="muted">${esc(s.how_th)}</p>
${s.audio ? `<p><b>บทพูด (Listening script):</b></p>${s.audio.map(([, t]) => `<p>${esc(t)}</p>`).join('')}` : ''}
${s.passage ? `<div class="passage">${s.passage.split('\n').map((p) => `<p>${rich(p)}</p>`).join('')}</div>` : ''}
${s.qs.length ? `<ol>${s.qs.map((q) => `<li>${rich(q.q.replace(/___/g, '______'))} <span class="muted">${q.o.map((o, k) => `${L[k]}. ${esc(o)}`).join(' / ')}</span><br><b>ตอบ ${L[q.a]}</b> <span class="muted">${esc(q.why)}</span></li>`).join('')}</ol>` : ''}
${s.task ? `<p><b>โจทย์:</b></p>${promptHtml(s.task.prompt)}<div class="model"><b>คำตอบตัวอย่าง</b>${s.task.model.split('\n').map((p) => `<p>${esc(p)}</p>`).join('')}</div><p><b>เช็กลิสต์:</b></p><ul>${s.task.check_th.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}</section>`).join('');
  return `<div class="page" style="--c:#1c1a20">
<header><div><div class="k">EARLY BIRD · A2→C1 · ข้อสอบจำลอง · ชีทเฉลย</div><h1>${esc(m.title_th)}</h1><div class="en">${all.length} ข้อ · เวลาแนะนำ ${m.minutes} นาที</div></div><div class="wk">สัปดาห์<b>${m.week}</b></div></header>
${secs}<footer>Early Bird · ข้อสอบจำลองแต่งขึ้นเองเพื่อฝึก ไม่ใช่ข้อสอบจริงของ ETS หรือ IELTS</footer></div>`;
}

const doc = (pages, title) => `<!doctype html><html lang="th"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${CSS}${paperCss}</style></head><body>${pages.join('')}${typeset}</body></html>`;

async function print(html, out) {
  if (markup) {
    await writeFile(path.join(markup,path.basename(out,'.pdf')+'.html'),html);
    return;
  }
  const f = path.join(TMP, `${path.basename(out, '.pdf')}.html`);
  await writeFile(f, html);
  await run(EGO, ['--headless=new', '--disable-gpu', '--no-pdf-header-footer', `--user-data-dir=${path.join(TMP, 'profile')}`, '--virtual-time-budget=4000', `--print-to-pdf=${out}`, `file://${f}`], { timeout: 90000 });
}

if (markup) await mkdir(markup, { recursive: true });
else { await mkdir(OUT, { recursive: true }); await mkdir(TMP, { recursive: true }); }
const want = (id) => !only.length || only.includes(id);
for (const e of eps) if (want(e.id)) { await print(doc([episodePage(e)], `${e.id} ${e.title_en}`), path.join(OUT, `${e.id}.pdf`)); process.stdout.write(`${e.id} `); }
for (const m of mocks) if (want(m.id)) { await print(doc([mockPage(m)], m.title_th), path.join(OUT, `${m.id}.pdf`)); process.stdout.write(`${m.id} `); }
if (!only.length || only.includes('all')) await print(doc(eps.map(episodePage), 'Early Bird A2→B2 ชีทสรุปทั้งเล่ม'), path.join(OUT, 'all.pdf'));
if (want('fieldbook') && codes) await print(workbook(eps,FONTS,TRACK,codes),path.join(OUT,'fieldbook.pdf'));
if (only.includes('fieldbook') && !codes) throw Error('Use --qr with the output of scripts/worksheet-links.py');
if (!markup) await rm(TMP, { recursive: true, force: true });
console.log('\nsheets saved to',markup || OUT);
