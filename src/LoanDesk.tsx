import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useMemberKey } from './membership';
import { activeLoans, loanRequest, type Loan, type Request } from './loans';

type Shelf = { owner: string; loans: Loan[]; now: number; checked: number; view:string | null };
type Desk = {
  member: string | null; loans: Loan[]; now: number; status: 'loading' | 'visitor' | 'ready' | 'error';
  busy: boolean; message: string; returned: string; refresh: () => void;
  borrow: (book: string) => Promise<boolean>; giveBack: (loan: Loan) => Promise<boolean>;
};
const Context = createContext<Desk | null>(null);
export const useLoans = () => useContext(Context)!;

// Only the Worker can check out a book. Shared computers never reuse the
// previous account's loan list. The broadcast carries no account or book data.
export function LoanDesk({ children, view }: { children: ReactNode; view: string | null }) {
  const active = view !== null;
  const route = useRef(view);
  route.current = view;
  const member = useMemberKey();
  const [shelf, setShelf] = useState<Shelf>();
  const [message, say] = useState('');
  const [notice, setNotice] = useState<{ owner: string; book: string }>();
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(undefined), 8000);
    return () => clearTimeout(timer);
  }, [notice]);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [tick, setTick] = useState(0);
  const channel = useRef<BroadcastChannel>();
  const owner = useRef(member);
  owner.current = member;
  const sequence = useRef(0);
  const writing = useRef(false);
  const run = useCallback(async (data: Request) => {
    if (!member || member === 'guest' || writing.current) return false;
    const action = data.action !== 'list';
    const seq = ++sequence.current;
    if (action) { writing.current = true; setBusy(true); say(''); }
    const valid = () => owner.current === member && sequence.current === seq;
    try {
      const result = await loanRequest(member, data);
      if (!valid()) return false;
      const checked = performance.now();
      setShelf({ owner: member, now: result.now, loans: result.loans, checked, view:route.current });
      setTick(checked);
      setFailed(false);
      say(result.error === 'full' ? 'ยืมครบ 3 เล่มแล้ว คืนสักเล่มก่อนนะ' :
        result.error === 'reborrowed' ? 'มีการยืมเล่มนี้ใหม่แล้ว ตรวจสอบวันคืนอีกครั้ง' : '');
      if (action) {
        setNotice(!result.error && data.action === 'return' ? { owner: member, book: data.book } : undefined);
        channel.current?.postMessage('changed');
      }
      return !result.error;
    } catch (e) {
      if (valid()) {
        say(e instanceof Error && /[ก-๙]/.test(e.message) ? e.message : 'เชื่อมต่อชั้นยืมไม่ได้ เช็กอินเทอร์เน็ตแล้วลองอีกครั้ง');
        setFailed(true);
      }
      return false;
    } finally {
      if (action && valid()) { writing.current = false; setBusy(false); }
    }
  }, [member]);
  const refresh = useCallback(() => { void run({ action: 'list' }); }, [run]);
  useEffect(() => {
    sequence.current++;
    writing.current = false;
    setNotice(undefined); setShelf(undefined); setBusy(false); setFailed(false); say('');
  }, [member]);
  useEffect(() => {
    if (!active || !member || member === 'guest') return;
    const check = () => { if (!document.hidden) refresh(); };
    if ('BroadcastChannel' in window) {
      const bc = new BroadcastChannel('early-bird-library');
      bc.onmessage = check;
      channel.current = bc;
    }
    refresh();
    const timer = window.setInterval(check, 60000);
    document.addEventListener('visibilitychange', check);
    addEventListener('online', check);
    addEventListener('pageshow', check);
    return () => {
      window.clearInterval(timer);
      channel.current?.close(); channel.current = undefined;
      document.removeEventListener('visibilitychange', check);
      removeEventListener('online', check);
      removeEventListener('pageshow', check);
    };
  }, [active, view, member, refresh]);

  const mine = member && shelf?.owner === member ? shelf : undefined;
  const now = mine ? mine.now + Math.max(0, tick - mine.checked) : 0;
  const loans = mine ? activeLoans(mine.loans, now) : [];
  const due = loans[0]?.due;
  useEffect(() => {
    if (!due || !active) return;
    const timer = setTimeout(() => setTick(performance.now()), Math.min(30_000, Math.max(1, due - now)));
    return () => clearTimeout(timer);
  }, [active, now, due]);
  // A book may have been returned from a second device while browsing.
  const checked = mine && (!view?.startsWith('/read/') || mine.view === view);
  const status = member === 'guest' ? 'visitor' : failed ? 'error' : checked ? 'ready' : 'loading';
  return <Context.Provider value={{
    member, loans, now, status, busy, message, refresh,
    returned: notice && notice.owner === member && !loans.some(l=>l.book===notice.book) ? notice.book : '',
    borrow: book => run({ action: 'borrow', book }),
    giveBack: ({ book, receipt }) => run({ action: 'return', book, receipt }),
  }}>{children}</Context.Provider>;
}
