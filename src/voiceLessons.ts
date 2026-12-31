import {rounds,shiftAudio} from './microPractice';
import {courseVoice,fieldNotes} from './lessonMedia';
import {minuteLessons} from './minutePractice';
import {episodeById} from './studyOutline';
import {soundCards} from './soundFocus';

export type VoiceLine={id:string;title:string;line:string;src:string;groups:string[];stress:string;link:string;ending:string;course?:string};
const tips:Record<string,[string,string,string,string]>={
  welcome:['Could we get | a table | for two?','TA-ble · TWO','get‿a · ปล่อยเสียงท้าย get ต่อเข้ากับ a','ปิดท้าย two ด้วยสระยาว /uː/'],
  menus:['Could I have | another menu, | please?','a-NO-ther · MEN-u','Could‿I · เชื่อม d กับสระต้น I','please จบด้วยเสียงก้อง /z/'],
  name:['Hi, | we have a reservation | for six o’clock.','re-ser-VA-tion · SIX','have‿a · เชื่อม v เข้ากับ a','six เก็บทั้ง /k/ และ /s/'],
  wait:['How long | is the wait | for a table?','LONG · WAIT · TA-ble','long‿is · เชื่อมเสียง ง เข้ากับ is','เก็บเสียง /t/ ท้าย wait โดยไม่เติมสระ'],
  view:['Is there a table | by the window?','TA-ble · WIN-dow','there‿a · ลองออกเสียงติดกัน','window ลงท้ายด้วย /oʊ/'],
  water:['Two glasses | of water, please.','TWO · GLASS-es · WA-ter','glasses‿of · เชื่อม s ที่ออกเสียง /z/ กับ of','glasses ออกสองพยางค์ พยางค์สุดท้าย /ɪz/'],
  ice:['One iced tea | and one lemonade, | please.','ICED TEA · lem-on-ADE','tea‿and · เคลื่อนจากสระยาวไปยัง and','lemonade ลงท้ายด้วย /d/'],
  onions:['Can I have | the burger | without onions?','BUR-ger · with-OUT · ON-ions','without‿onions · เชื่อมท้าย t เข้าสระต้น','onions จบด้วย /nz/'],
  recommend:['What would you | recommend | for lunch?','rec-om-MEND · LUNCH','would‿you · ในคำพูดเร็วอาจได้ยินคล้าย wouldja','lunch ปิดด้วย /tʃ/'],
  together:['Could you give us | another minute?','GIVE · a-NO-ther · MIN-ute','give‿us · ต่อ v เข้ากับ us','minute ที่แปลว่าหนึ่งนาทีลงท้าย /ɪt/'],
  check:['Can we get | the check, please?','GET · CHECK','get the · พูดสองคำต่อเนื่องโดยไม่เติมเสียงอะ','check จบสั้น ๆ ด้วย /k/'],
  napkins:['Could we get | some more napkins?','MORE · NAP-kins','some more · คงริมฝีปากปิดช่วงเสียง m','napkins ลงท้ายด้วย /nz/'],
};
function points(id:string,src:string,line:string,focus:string){
  const cards=soundCards({id,line,src});
  const beat=cards.find(c=>c.feature==='stress'),pair=cards.find(c=>c.feature==='link'),last=cards.find(c=>c.feature==='end');
  return {stress:beat?beat.target+' · '+beat.readout:focus?'ลองเน้นคำว่า '+focus:'เลือกคำที่สื่อใจความแล้วเน้นคำนี้',
    link:pair?.readout??'ฟังตำแหน่งหยุด แล้วพูดทีละกลุ่ม',
    ending:last?last.target+' · '+last.readout:'ลองเลียนจังหวะท้ายประโยค'};
}
export const lines:VoiceLine[]=[...rounds.map(r=>{
  const tip=tips[r.id];
  const guide=tip?{stress:tip[1],link:tip[2],ending:tip[3]}:points(r.id,shiftAudio(r.id,'line'),r.line,'');
  return {id:r.id,title:r.goal,line:r.line,src:shiftAudio(r.id,'line'),groups:tip?tip[0].split('|').map(s=>s.trim()):[r.line],...guide};
}),...Object.entries(fieldNotes).map(([id,note])=>({
  id,title:episodeById(id)?.title_th??id,line:note.line,src:courseVoice(id),groups:minuteLessons[id]?.chunks??[note.line],course:id,...points(id,courseVoice(id),note.line,note.focus),
}))];
