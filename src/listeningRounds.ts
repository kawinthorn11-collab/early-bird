// The same sequence powers the web lesson and the standalone classroom.
export const listeningRounds = [
  { text:'1/3 · ฟังเอาเรื่อง', hidden:true, slow:false },
  { text:'2/3 · ฟังช้า ๆ ดูคำที่เน้น', hidden:false, slow:true },
  { text:'3/3 · พูดตามเสียง', hidden:false, slow:false },
] as const;

export type ListeningRound = typeof listeningRounds[number];

export function listeningGap(signal: AbortSignal, milliseconds=950) {
  if (signal.aborted) return Promise.resolve();
  return new Promise<void>(resolve => {
    const finish = () => {
      clearTimeout(timer);
      signal.removeEventListener('abort', finish);
      resolve();
    };
    const timer = setTimeout(finish, milliseconds);
    signal.addEventListener('abort', finish, { once:true });
  });
}

/** Each replay starts after the recording ends. A change of activity cancels even the quiet gaps. */
export async function listenThreeTimes(signal: AbortSignal, play: (round: ListeningRound) => Promise<void>) {
  for (const round of listeningRounds) {
    if (signal.aborted) return;
    await play(round);
    if (signal.aborted) return;
    if (round !== listeningRounds[2]) await listeningGap(signal);
  }
}
