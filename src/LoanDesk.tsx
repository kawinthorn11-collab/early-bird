import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useMemberKey } from './membership';
import { activeLoans, loanRequest, type Loan, type Request } from './loans';

type Shelf = { owner: string; loans: Loan[]; now: number; checked: number; view: string | null };
type Desk = {
  member: string | null; loans: Loan[]; now: number; status: 'loading' | 'visitor' | 'ready' | 'error';
  busy: boolean; message: string; returned: string; refresh: () => void;
  borrow: (book: string) => Promise<boolean>; giveBack: (loan: Loan) => Promise<boolean>;
};
const Context = createContext<Desk | null>(null);
export const useLoans = () => useContext(Context)!;

// V2 Zero-Friction Reading: public-domain & open-license books open in 1 tap with no
// 3-book checkout gate or network loading wall. Existing loan state stays synced quietly
// in the background so legacy components and Cloudflare D1 circulation remain compatible.
export function LoanDesk({ children, view }: { children: ReactNode; view: string | null }) {
  const active = view !== null;
  const route = useRef(view);
  route.current = view;
  const member = useMemberKey();
  const [shelf, setShelf] = useState<Shelf>();
  const [message, say] = useState('');
  const [notice, setNotice] = useState<{ owner: string; book: string }>();
  const [busy, setBusy] = useState(false);
  const [tick, setTick] = useState(0);
  const channel = useRef<BroadcastChannel>();
  const owner = useRef(member);
  owner.current = member;
  const sequence = useRef(0);
  const writing = useRef(false);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(undefined), 8000);
    return () => clearTimeout(timer);
  }, [notice]);

  const run = useCallback(async (data: Request) => {
    if (!member || member === 'guest' || writing.current) return true;
    const action = data.action !== 'list';
    const seq = ++sequence.current;
    if (action) { writing.current = true; setBusy(true); say(''); }
    const valid = () => owner.current === member && sequence.current === seq;
    try {
      const result = await loanRequest(member, data);
      if (!valid()) return false;
      const checked = performance.now();
      setShelf({ owner: member, now: result.now, loans: result.loans, checked, view: route.current });
      setTick(checked);
      say('');
      if (action) {
        setNotice(!result.error && data.action === 'return' ? { owner: member, book: data.book } : undefined);
        channel.current?.postMessage('changed');
      }
      return !result.error;
    } catch {
      // Never block open-access reading when the optional loan desk is unreachable.
      return false;
    } finally {
      if (action && valid()) { writing.current = false; setBusy(false); }
    }
  }, [member]);

  const refresh = useCallback(() => { void run({ action: 'list' }); }, [run]);

  useEffect(() => {
    sequence.current++;
    writing.current = false;
    setNotice(undefined); setShelf(undefined); setBusy(false); say('');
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
    return () => {
      window.clearInterval(timer);
      channel.current?.close(); channel.current = undefined;
      document.removeEventListener('visibilitychange', check);
    };
  }, [active, member, refresh]);

  const mine = member && shelf?.owner === member ? shelf : undefined;
  const now = mine ? mine.now + Math.max(0, tick - mine.checked) : Date.now();
  const loans = mine ? activeLoans(mine.loans, now) : [];

  return (
    <Context.Provider value={{
      member,
      loans,
      now,
      status: 'ready',
      busy,
      message,
      returned: notice && notice.owner === member && !loans.some(l => l.book === notice.book) ? notice.book : '',
      borrow: book => run({ action: 'borrow', book }),
      giveBack: ({ book, receipt }) => run({ action: 'return', book, receipt }),
      refresh,
    }}>
      {children}
    </Context.Provider>
  );
}
