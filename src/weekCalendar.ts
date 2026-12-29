import type { Session } from './timetable';

// Write UTC instants so the same classes import correctly on phones abroad.
const utc = (date:Date) => date.toISOString().slice(0,19).replace(/[-:]/g,'')+'Z';
const start = (date:string,time:string) => utc(new Date(date+'T'+time+':00+07:00'));
const escapeText = (s:string) => s.replace(/\\/g,'\\\\').replace(/\r\n?|\n/g,'\\n').replace(/[,;]/g,'\\$&');
function fold(value:string) {
  const encoder = new TextEncoder();
  let line='', bytes=0;
  for (const char of value) {
    const n=encoder.encode(char).length;
    if (bytes+n>75) { line+='\r\n '; bytes=1; }
    bytes+=n;
    line+=char;
  }
  return line;
}

export function weekCalendar(sessions:Session[], name:(code:string)=>string, now=new Date()) {
  const time=utc(now);
  const rows=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Early Bird//BU weekly classes//TH','CALSCALE:GREGORIAN'];
  for (const {date,slot} of sessions) {
    const from=start(date,slot.start);
    rows.push('BEGIN:VEVENT','UID:'+slot.code+'-'+slot.section+'-'+from+'@early-bird.local',
      'DTSTAMP:'+time,'DTSTART:'+from,'DTEND:'+start(date,slot.end),
      'SUMMARY:'+escapeText(slot.code+' · '+name(slot.code)), 'LOCATION:'+escapeText(slot.room),
      'DESCRIPTION:'+escapeText('กลุ่ม '+slot.section+' · ตารางเรียนปกติ โปรดตรวจวันหยุดและการย้ายห้องกับ BU อีกครั้ง'),
      'STATUS:TENTATIVE','END:VEVENT');
  }
  return [...rows,'END:VCALENDAR',''].map(fold).join('\r\n');
}
