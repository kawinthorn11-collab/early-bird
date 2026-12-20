import { fb } from './membership';

export const MAX_LOANS = 3;
export const LOAN_DAYS = 7;
export type Loan = { book: string; receipt: string; borrowed: number; due: number };
export type Request = { action: 'list' | 'clear' } | { action: 'borrow'; book: string } | { action: 'return'; book: string; receipt: string };
type Reply = { now: number; loans: Loan[]; error?: 'full' | 'reborrowed' };
const url = import.meta.env.VITE_NOTION_PROXY?.replace(/\/$/, '');

export const activeLoans = (loans: Loan[], now: number) => loans.filter(l => l.due > now);
export function remaining(due: number, now: number) {
  const left = due - now;
  if (left <= 0) return 'ครบกำหนดแล้ว';
  if (left < 3600000) return `เหลือ ${Math.ceil(left / 60000)} นาที`;
  if (left < 86400000) return `เหลือ ${Math.ceil(left / 3600000)} ชม.`;
  return `เหลือ ${Math.ceil(left / 86400000)} วัน`;
}

const thTime = new Intl.DateTimeFormat('th-TH', {
  day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
});
export const dueDate = (due: number) => thTime.format(new Date(due)) + ' น.';

export async function postLibrary(member: string, data: Request | { action: 'pdf'; book: string }, signal?: AbortSignal) {
  if (!url) throw new Error('ระบบยืมหนังสือยังไม่เปิดในเว็บนี้');
  const { a } = await fb();
  const user = a.currentUser;
  if (!user || user.uid !== member) throw new Error('โปรดเข้าสู่ระบบอีกครั้ง');
  const token = await user.getIdToken();
  if (a.currentUser?.uid !== member) throw new Error('บัญชีเปลี่ยนแล้ว');
  return fetch(url + '/library', {
    method: 'POST', signal, cache: 'no-store', credentials: 'omit',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
    body: JSON.stringify(data),
  });
}

export async function loanRequest(member: string, data: Request): Promise<Reply> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 15000);
  try {
    const r = await postLibrary(member, data, abort.signal);
    if (r.status === 401) throw new Error('โปรดเข้าสู่ระบบอีกครั้ง');
    if (r.status === 429) throw new Error('พร้อมทำรายการอีกครั้งในหนึ่งนาที');
    if (!r.ok && r.status !== 409) throw new Error('เปิดชั้นยืมไม่ได้');
    const result = await r.json() as Reply;
    if (!Number.isFinite(result.now) || !Array.isArray(result.loans)) throw new Error('อ่านรายการยืมไม่ได้');
    return result;
  } finally { clearTimeout(timer); }
}
