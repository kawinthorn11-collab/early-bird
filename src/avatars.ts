// The animal avatars a learner can pick; images are public/avatars/<id>.jpg, drawn with Google Flow for this app.
import { asset } from './audio';

export const AVATARS = [
  ['husky', 'ไซบีเรียน'], ['cat', 'แมวส้ม'], ['dog', 'โกลเด้น'], ['rabbit', 'กระต่าย'], ['fox', 'จิ้งจอก'], ['panda', 'แพนด้า'], ['koala', 'โคอาล่า'],
  ['owl', 'นกฮูก'], ['penguin', 'เพนกวิน'], ['redpanda', 'แพนด้าแดง'], ['otter', 'นาก'], ['hedgehog', 'เม่น'], ['elephant', 'ช้าง'],
  ['tiger', 'เสือ'], ['lion', 'สิงโต'], ['bear', 'หมี'], ['deer', 'กวางเรนเดียร์'], ['raccoon', 'แรคคูน'], ['sloth', 'สลอธ'], ['frog', 'กบ'], ['hamster', 'แฮมสเตอร์'],
] as const;
export type AvatarId = (typeof AVATARS)[number][0];
export const avatarSrc = (id?: string) => (id && AVATARS.some(([a]) => a === id) ? asset(`avatars/${id}.jpg`) : null);
