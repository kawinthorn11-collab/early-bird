import {useInstall} from './install';
import {Icon} from './Icon';
import {asset} from './audio';

export function InstallCard(){
  const {state,prompt}=useInstall();
  const device=/iPad|iPhone|iPod/.test(navigator.userAgent)||(/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1)?'ios':/android/i.test(navigator.userAgent)?'android':'pc';
  const instructions={
    ios:['iPhone และ iPad','เปิด Early Bird ใน Safari แตะแชร์ เลือก “เพิ่มไปยังหน้าจอโฮม” ถ้ามีตัวเลือก “เปิดเป็นแอปหน้าเว็บ” ให้เปิด แล้วแตะเพิ่ม'],
    android:['Android','เปิดใน Chrome แตะเมนู ⋮ แล้วเลือก “ติดตั้งแอป” หรือ “เพิ่มลงในหน้าจอหลัก” จากนั้นดูตัวเลือกที่เครื่องแสดง'],
    pc:['คอมพิวเตอร์','ใน Chrome เลือกไอคอนติดตั้งในแถบที่อยู่ หรือเปิดเมนู ⋮ ไปที่ “แคสต์ บันทึก และแชร์” แล้วเลือกติดตั้งหน้าเป็นแอป หากเมนูยังไม่แสดง คุณคั่นหน้าเว็บไว้ได้'],
  };
  return <section className="camp-paper me-install" id="install">
    <div>
      <img width={54} height={54} src={asset('icons/apple-touch-icon.png')} alt=""/>
      <div><h2>Early Bird บนหน้าจอหลัก</h2>
        <p role="status">{state==='installed'?'เปิดใช้แบบแอปแล้ว':state==='accepted'?'ยืนยันแล้ว กำลังรอเบราว์เซอร์ติดตั้ง':'เปิดเรียนครั้งถัดไปได้จากไอคอนเดียว'}</p>
      </div>
    </div>
    {state!=='installed'&&<>
      {(state==='available'||state==='prompting')&&<button className="camp-action" disabled={state==='prompting'} onClick={prompt}>
        <Icon name="download" size={18}/>{state==='prompting'?'รอการยืนยัน':'ติดตั้ง Early Bird'}
      </button>}
      <details>
        <summary>วิธีเพิ่มแอปบนอุปกรณ์ของคุณ</summary>
        {[device,...Object.keys(instructions).filter(k=>k!==device)].map(id=>{
          const [name,info]=instructions[id as keyof typeof instructions];
          return <p key={id}><b>{name}</b>{info}</p>;
        })}
      </details>
      <p>สำหรับเครื่องที่ใช้ร่วมกัน ควรออกจากบัญชีเมื่อเรียนเสร็จ การติดตั้งไม่ได้เก็บหนังสือทุกเล่มไว้ในเครื่อง</p>
    </>}
    <a className="camp-link" href="#/books/offline"><Icon name="download" size={16}/>เลือกหนังสือไว้เปิดออฟไลน์</a>
  </section>;
}
