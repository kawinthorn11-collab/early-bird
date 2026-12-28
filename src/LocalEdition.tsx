import { useEffect, useRef, useState } from 'react';
import { checkLocalEdition } from './pdfStream';
import type { Book } from './reading';
import { Icon } from './Icon';

export function LocalEdition({ book, onOpen }: { book: Book; onOpen: (file: File) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [checking, busy] = useState(false);
  const [problem, warn] = useState('');
  const version = useRef(0);
  useEffect(() => () => { version.current++; }, [book]);
  if (!book.pdf || !globalThis.crypto?.subtle) return null;
  async function open(file?: File) {
    if (!file || !book.pdf) return;
    const id = ++version.current;
    busy(true);
    warn('');
    try {
      const matches = await checkLocalEdition(file, book.pdf);
      if (id !== version.current) return;
      if (matches) onOpen(file);
      else warn('ไฟล์ไม่ตรงกับฉบับที่ใช้ฝึก ลองใช้ PDF จากลิงก์ผู้จัดทำด้านบน');
    } catch {
      if (id === version.current) warn('เปิดไฟล์ไม่ได้ ลองเลือกไฟล์ PDF อีกครั้ง');
    } finally {
      if (id === version.current) busy(false);
    }
  }
  return <div className="local-edition">
    <input ref={input} hidden type="file" accept=".pdf,application/pdf" aria-label="ไฟล์ PDF ฉบับผู้จัดทำ"
      onChange={e => { const file = e.currentTarget.files?.[0]; e.currentTarget.value = ''; void open(file); }} />
    <button type="button" className="eb-tool" disabled={checking} onClick={() => input.current?.click()}>
      <Icon name="pdf" size={18}/>{checking ? 'กำลังตรวจฉบับ…' : 'เลือก PDF จากเครื่อง'}
    </button>
    <span role="status">{problem || 'ใช้ไฟล์ต้นฉบับเพื่อฝึกในเว็บ ไฟล์จะอยู่บนเครื่องนี้เท่านั้น'}</span>
  </div>;
}
