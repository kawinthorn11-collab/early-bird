import { useState, type ReactNode } from 'react';
import { audioKey } from './audio';
import { RelatedStage } from './BookControls';
import { Listen } from './Listen';
import { Coach } from './Response';
import type { Book } from './reading';

const recording = (line:string, voice='liam') => 'books/voice/' + audioKey(voice,line) + '.webm';

/** The lesson stays available even when the publisher requires its own reader. */
export function BookPractice({book, renderText}:{book:Book; renderText:(text:string)=>ReactNode}) {
  const [show, reveal] = useState(false);
  const [draft, write] = useState('');
  const answer = draft.trim();
  const english = /[A-Za-z]{2}/.test(answer) && !/[ก-๙]/.test(answer);
  const pdf = book.pdf!;
  const definition = pdf.term + '. ' + pdf.meaning;
  return <div className="pdf-notes" tabIndex={-1} id="pdf-practice">
    <span className="eb-kicker">ฝึกจากเล่มนี้ · {book.level}</span>
    <p className="ink-line" lang="en">{renderText(pdf.term)} · {pdf.meaning}</p>
    <Listen voice="liam" line={definition} src={recording(definition)} title="ฟังคำและความหมาย" />
    <p className="ink-line" lang="en">{renderText(book.hook)}</p>
    <Listen voice="liam" line={book.hook} src={recording(book.hook)} title="ฟังประโยคตัวอย่าง" />
    <details>
      <summary>ฟังคำถามแล้วลองตอบ</summary>
      <div className="eb-actions">
        <Listen line={book.question} src={recording(book.question,'will')} title="ฟังคำถาม" />
        <button className="camp-link" aria-expanded={show} onClick={()=>reveal(!show)}>{show?'ซ่อนข้อความ':'เปิดข้อความ'}</button>
      </div>
      {show && <p className="ink-line" lang="en">{renderText(book.question)}</p>}
      <label className="pdf-draft">ลองพูดหรือพิมพ์คำตอบของตัวเอง
        <textarea lang="en" rows={2} maxLength={400} placeholder="My answer…" value={draft}
          onChange={event=>write(event.target.value)}/>
        <small>{answer && !english ? 'ลองเขียนเป็นอังกฤษสั้น ๆ สักประโยค' : 'คำตอบนี้อยู่ในช่องฝึกจนกว่าจะออกจากเล่ม'}</small>
      </label>
      {english && <div className="pdf-feedback">
        <Listen line={answer} title="ฟังประโยคที่พิมพ์" />
        <Coach key={answer} bookId={book.id}
          task={['Reading practice in simple English. Use the book question, not the full book.',
            'Book: ' + book.title, 'Question: ' + book.question, 'My answer: ' + answer].join('\n')}/>
      </div>}
      <details>
        <summary>ดูตัวอย่างคำตอบ</summary>
        <p className="ink-line" lang="en">{renderText(book.answer)}</p>
        <Listen voice="liam" line={book.answer} src={recording(book.answer)} title="ฟังแล้วพูดตาม" />
      </details>
    </details>
    <RelatedStage book={book}/>
  </div>;
}
