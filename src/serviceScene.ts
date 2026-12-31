const scenes:Record<string,string>={
  'ต้อนรับ':'host',
  'รับออร์เดอร์':'order',
  'ดูแลโต๊ะ':'refill',
  'แก้ปัญหา':'resolve',
  'ทำงานเป็นทีม':'kitchen',
  'คุยสั้น ๆ':'patio',
};
export const serviceScene=(category:string)=>'camp/chapters/'+(scenes[category]??'host')+'.webp';
