import { interview,lessonById } from './content';
import type { CourseUnit } from './courses';
import type { InterviewQ, Lesson } from './types';

/** Old grammar lessons and interview questions a unit reuses, skipping ids that do not exist. */
export const lessonsOf = (u: CourseUnit): Lesson[] => (u.lessons ?? []).flatMap((id) => lessonById(id) ?? []);
export const interviewOf = (u: CourseUnit): InterviewQ[] => (u.interview ?? []).flatMap((id) => interview.questions.find((q) => q.id === id) ?? []);
