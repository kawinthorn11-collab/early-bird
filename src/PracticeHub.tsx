import {useStore} from './store';
import {Icon,type SymbolName} from './Icon';
import {asset} from './audio';
import {go} from './ui';
import {lifeCount,lifeChapters,panorama} from './denaliLife';
import './hubs.css';

const topics=[
  ['start','แนะนำ','target'],['listen','ฟัง','headset'],['speak','พูด','speak'],
  ['read','อ่าน','book'],['write','เขียน','edit'],['games','เกม','game'],['ai','AI','speech'],
] as const;
type Topic=typeof topics[number][0];
type Choice=[string,SymbolName,string,string];
type Feature={art:string;name:string;lead:string;to:string;cta:string;label:string;options:Choice[]};

const features:Record<Exclude<Topic,'start'>,Feature>={
  listen:{art:'cinema/platform.webp',name:'ฟังรอบแรกแบบปิดซับ',lead:'จับให้ได้ว่าเกิดอะไรขึ้น แล้วค่อยเปิดซับเช็กคำที่ได้ยิน',to:'/cinema/platform',cta:'เปิดหนังสั้น',label:'ENGLISH CINEMA',
    options:[
      ['/session/voices','wave','ฟังลูกค้าต่างสำเนียง','สลับฟังคำขอเดียวกันสามแบบ'],
      ['/skills/shift','cutlery','ลูกค้าเปลี่ยนใจ','ฟังแยกโต๊ะ ขอรายละเอียด แล้วเล่าเรื่อง'],
      ['/radio','wave','วิทยุเดนาลี','ฟังต่อเนื่องขณะเดินทาง'],
      ['/ear','headset','ฟังแล้วเลือก','ลองจับใจความใน 3 ข้อ'],
      ['/books/queue','book','ฟังเป็นเรื่อง','เรียงคิวเรื่องสั้นได้เอง'],
      ['/books/listen','search','ค้นจากประโยค','ฟังวิธีใช้คำจากหลายเล่ม'],
    ]},
  speak:{art:'camp/scenes/talk.webp',name:'ลองพูดให้ทันต้นฉบับ',lead:'ฟังจนจบหนึ่งประโยค ลองพูดตาม แล้วเทียบคำและจังหวะทีละช่วง',to:'/lab',cta:'เข้าห้องฝึกพูด',label:'SPEAKING LAB',
    options:[
      ['/shift','cutlery','ซ้อมเข้ากะ','ต้อนรับ รับออร์เดอร์ แก้ปัญหา'],
      ['/couple','heart','ผลัดกันพูดสองคน','ฝึกกับคู่ หรือทดลองคนเดียว'],
      ['/path/roles','speech','สวมบทสนทนา','เลือกเป็นคนถามหรือคนตอบ'],
      ['/interview','user','จำลองสัมภาษณ์','ฝึกตอบคำถามจริงจังขึ้น'],
      ['/speak','group','พูดในห้องเรียน','ฝึกตอบหน้าชั้นเรียน'],
      ['/life','mountain','ชีวิตที่ Denali','ตัดสินใจว่าจะพูดอะไรต่อ'],
    ]},
  read:{art:'camp/rooms/library.webp',name:'เล่มไหนเหมาะกับวันนี้',lead:'เลือกจากระดับและเรื่องที่สนใจ อ่านหนึ่งหน้าแล้วลองบอกใจความด้วยคำของตัวเอง',to:'/books/smart',cta:'เลือกเล่มที่แนะนำ',label:'SMART LIBRARY',
    options:[
      ['/memory','layers','ทวนแบบนึกเอง','ลองจำความหมายด้วยภาษาอังกฤษ'],
      ['/books/journey/illustrated','book','เริ่มจากภาพ','อ่านไปพร้อมภาพประกอบ'],
      ['/books/journey/english','path','เรียนภาษาอังกฤษ','รวมหนังสือฝึกภาษา'],
      ['/books/journey/exams','target','ฝึกอ่านเพื่อสอบ','TOEIC และ IELTS'],
    ]},
  write:{art:'camp/chapters/order.webp',name:'เขียนตอบที่ร้าน',lead:'ฟังลูกค้าหรือเพื่อนร่วมงาน เขียนตอบหนึ่งประโยค แล้วเทียบกับตัวอย่างทีละจุด',to:'/write',cta:'เริ่มเขียนตอบ',label:'REPLY PRACTICE',
    options:[
      ['/games/dictation','headset','เขียนตามเสียง','ฝึกสะกดคำและจับเสียงที่หายไป'],
      ['/games/build','layers','เรียงประโยค','ลองหาลำดับคำที่เป็นธรรมชาติ'],
      ['/skills','edit','เช็กทักษะการเขียน','เลือกเขียนที่ระดับ A2 ถึง B2'],
      ['/memory','save','แต่งประโยคจากศัพท์','นำคำที่เก็บไว้มาลองใช้'],
    ]},
  games:{art:'camp/scenes/shift.webp',name:'ลูกค้าโต๊ะนี้สั่งอะไร',lead:'ฟังเสียงลูกค้า จัดถาด แล้วตรวจรายการก่อนนำไปเสิร์ฟ',to:'/games/orders',cta:'เริ่มรับออร์เดอร์',label:'DINER CHALLENGE',
    options:[
      ['/games/match','layers','เกมจับคู่','จับคู่คำกับความหมาย'],
      ['/games/build','edit','เรียงประโยค','เลือกคำมาสร้างประโยค'],
      ['/ear','headset','เกมฝึกฟัง','ฟังแล้วเลือกสิ่งที่ได้ยิน'],
      ['/games','game','ดูเกมทั้งหมด','เปลี่ยนเกมได้ทุกครั้ง'],
    ]},
  ai:{art:'camp/pete-punch-study.webp',name:'ซ้อมคุยกับ Mr.Pete',lead:'ลองอธิบายเมนูให้ลูกค้าฟัง แล้วขอให้ช่วยแก้แค่หนึ่งจุด ใช้บัญชีสมาชิกเพื่อคุยกับ AI',to:'/tutor',cta:'เปิดห้องสนทนา',label:'MR.PETE',
    options:[
      ['/tutor/quick','speech','คุยชั่วคราว','แยกจากบทสนทนาประจำ'],
      ['/session','clock','วางแผนเรียนวันนี้','เลือกเวลากับเป้าหมายก่อนขอแผน'],
      ['/journal/os','journal','สรุปประจำสัปดาห์','ดูข้อมูลก่อนขอคำแนะนำ'],
      ['/lab','wave','ฝึกพูดด้วยตัวเอง','เทียบเสียงโดยไม่ต้องคุยกับ AI'],
    ]},
};

export default function PracticeHub({section}:{section?:string}){
  const {p}=useStore();
  const topic=topics.find(t=>t[0]===section)?.[0]??'start';
  const {next,done,active}=lifeCount(p);
  const f:Feature=topic==='start'?{
    art:panorama(next.scene),name:next.label,lead:next.goal,label:'DENALI LIFE · '+next.level+' · '+done+'/'+lifeChapters.length+' ตอน',
    to:'/life/'+next.id,cta:active?'เล่นต่อ':'เริ่มฉากนี้',
    options:[
      ['/shift-loop/rescue','wave','มีเวลา 30 วินาที','ฟังสั้น ๆ แล้วลองตอบ'],
      ['/lab','speak','ห้องฝึกพูด','ฟัง อัดเสียง แล้วเทียบจังหวะ'],
      ['/cinema','film','ดูหนังสั้น','ฟังรอบแรกแล้วค่อยเปิดซับ'],
      ['/write','edit','เขียนตอบที่ร้าน','เทียบกับประโยคตัวอย่าง'],
      ['/life','mountain','เส้นทาง Denali','ตั้งแต่สมัครงานจนจบฤดู'],
      ['/couple','heart','เรียนเป็นคู่','ผลัดกันซ้อมบทสนทนา'],
    ]}:features[topic];
  return <div className="camp-page hub-practice">
    <header className="camp-row"><h1>ฝึกภาษา</h1>
      <a className="camp-link" href="#/session"><Icon name="clock" size={18}/>เลือกเวลา<Icon name="next" size={15}/></a>
    </header>
    <nav className="hub-skills" aria-label="เลือกวิธีฝึก">
      {topics.map(([id,title,icon])=><a key={id} href={'#/practice'+(id==='start'?'':'/'+id)} aria-current={topic===id?'page':undefined}>
        <Icon name={icon} size={20}/>{title}
      </a>)}
    </nav>
    <section className="hub-feature">
      <img src={asset(f.art)} width={960} height={526} alt=""/>
      <div>
        <span className="hub-eyeline">{f.label}</span>
        <h2>{f.name}</h2>
        <p>{f.lead}</p>
        <button className="camp-action" data-start-audio onClick={()=>go(f.to)}><Icon name="play" size={17} filled/>{f.cta}</button>
      </div>
    </section>
    <div className="camp-row hub-heading"><h2>{topic==='start'?'ฝึกสั้น ๆ หรือเปลี่ยนบรรยากาศ':'ลองอีกวิธี'}</h2>
      <a className="camp-link" href="#/more">ทั้งหมด<Icon name="next" size={15}/></a>
    </div>
    <div className="hub-choices">{f.options.map(([path,icon,title,hint])=>
      <a className="hub-option" key={path} href={'#'+path} data-start-audio>
        <i><Icon name={icon}/></i>
        <span><b>{title}</b><small>{hint}</small></span>
        <Icon name="next" size={16}/>
      </a>)}</div>
    <div className="hub-links">
      <a href="#/toeic" className="camp-link"><Icon name="pdf" size={17}/>สอบจำลอง TOEIC</a>
      <a href="#/placement" className="camp-link"><Icon name="target" size={17}/>วัดระดับภาษา</a>
      <a href="#/skills" className="camp-link"><Icon name="trophy" size={17}/>เช็ก 6 ทักษะ</a>
    </div>
  </div>;
}
