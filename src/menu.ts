import type { SymbolName } from './Icon';
import { TITLE_COUNT } from './homeShelf';

export const MORE: { to: string; mark: SymbolName; label: string; note: string }[] = [
  { to: '/mini', mark: 'coffee', label: 'ฝึก 3 นาที', note: 'ฟัง เติมคำ ตอบลูกค้า แล้วทวนข้อที่พลาด' },
  { to: '/books', mark: 'book', label: 'ห้องสมุด', note: `หนังสือภาษาอังกฤษ ${TITLE_COUNT} เล่ม · ยืมได้ 7 วัน` },
  { to: '/placement', mark: 'target', label: 'วัดระดับภาษา', note: 'หาจุดเริ่มของคุณด้วยแบบทดสอบ 40 ข้อ' },
  { to: '/words', mark: 'save', label: 'สมุดคำศัพท์', note: 'ความหมายภาษาอังกฤษและรอบทวน' },
  { to: '/shift', mark: 'speech', label: 'เข้ากะที่เดนาลี', note: 'ฟัง 3 รอบ เก็บวลี แล้วตอบลูกค้าหรือเพื่อนร่วมงาน' },
  { to: '/tutor', mark: 'headset', label: 'ถาม Mr.Pete', note: 'ติวเตอร์ AI ตอบเรื่องเรียนและปรึกษาเรื่องชีวิต' },
  { to: '/games', mark: 'game', label: 'มินิเกม', note: 'ฟังแล้วเสิร์ฟ จับคู่ เรียงประโยค ฟังแล้วพิมพ์ แข่งเวลา' },
  { to: '/toeic', mark: 'pdf', label: 'ข้อสอบจำลอง TOEIC', note: 'เต็มชุด 200 ข้อ จับเวลาเหมือนสอบจริง' },
  { to: '/friends', mark: 'group', label: 'เพื่อน', note: 'แอดเพื่อนด้วยรหัส ดูอันดับสัปดาห์นี้' },
  { to: '/pet', mark: 'paw', label: 'สัตว์เลี้ยงของฉัน', note: 'ป้อนอาหารจากบทเรียน เลเวลและรางวัล' },
  { to: '/journal', mark:'journal', label:'บันทึกการเรียน', note:'ทวนด่าน ดูเหรียญ และบันทึกลง Notion' },
  { to: '/account', mark: 'user', label: 'บัญชีและข้อมูลส่วนตัว', note: 'เข้าสู่ระบบ เชื่อม Notion และสำรองข้อมูล' },
  { to: '/path/roles/denali', mark:'cutlery', label:'กะแรกที่เดนาลี', note:'7 งานในร้าน ตั้งแต่สัมภาษณ์ รับออร์เดอร์ จนถึงปิดร้าน' },
  { to: '/path/roles', mark:'speech', label:'สวมบทสนทนา', note:'ฟังทั้งฉาก เลือกบท ฝึกโต้ตอบในร้าน ที่ทำงานและระหว่างเดินทาง' },
  { to: '/path/videos', mark: 'headset', label: 'คลิปประจำด่าน', note: 'เลือกฟังวลี ดูคลิปสอน หรือเปิดคลิปที่เก็บไว้' },
  { to: '/clips', mark: 'play', label: 'คลิปฝึกจาก YouTube', note: 'shadowing คลิปสอน เพลงคริสต์มาส' },
  { to: '/portfolio', mark: 'reward', label: 'แฟ้มผลงานยื่นทุน', note: 'วันที่เรียน คะแนน พิมพ์เป็น PDF' },
  { to: '/run', mark: 'clock', label: 'ฝึกเร็ว 2 นาที', note: 'โจทย์ไว ๆ กับพูด 1 ประโยค' },
  { to: '/speak', mark: 'speak', label: 'ฝึกพูดในคลาส', note: 'ซ้อมสำหรับคลาส EN101 · ENL111' },
  { to: '/plan', mark: 'path', label: 'แผนเรียน BU', note: 'วิชาและหน่วยกิตตลอด 4 ปี' },
  { to: '/plan/words', mark: 'headset', label: 'คลังศัพท์ BU', note: 'ฟังตัวอย่าง ค้นความหมาย และเก็บคำจากแต่ละวิชา' },
  { to: '/plan/week', mark: 'clock', label: 'ตารางเรียน BU', note: 'เวลาและห้องเรียนของรุ่น 1/1' },
  { to: '/calendar', mark: 'calendar', label: 'ปฏิทินการศึกษา', note: 'วันลงทะเบียน วันเปิดภาค' },
  { to: '/settings', mark: 'filter', label: 'ตั้งค่า', note: 'ชื่อ เสียง ธีม' },
];
