import { useStore } from './store';
import { FREE_DAYS, useSignedIn } from './membership';
import { LESSON_STOPS } from './path';
import { scheduledQuestions } from './lessonBank';

const free = new Set(LESSON_STOPS.filter(stop=>stop.day<=FREE_DAYS).map(stop=>stop.id));

export function useCourseQueue() {
  const {p}=useStore();
  const signed=useSignedIn();
  const now=Date.now();
  const rows=scheduledQuestions(p,signed ? undefined : id=>free.has(id));
  return { due:rows.filter(r=>r.due<=now), later:rows.filter(r=>r.due>now), checking:signed===null };
}
