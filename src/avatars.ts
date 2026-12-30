import { asset } from './audio';

export const AVATARS = [['pig', 'หมูน้อย'], ['shiba', 'ชิบะ'], ['husky', 'ฮัสกี้']] as const;
export type AvatarId = (typeof AVATARS)[number][0];
export const POSES = {
  hello: 'ทักทาย', hike: 'นักเดินทาง', listen: 'ฟังเพลง', read: 'อ่านหนังสือ', win: 'ดีใจ', hungry: 'หิวแล้ว',
  mic:'ถือไมค์',hug:'กอดหัวใจ',sleep:'ชุดนอน',parka:'เสื้อกันหนาว',
  menu: 'เลือกเมนู', server: 'พนักงานเสิร์ฟ', chef: 'เชฟน้อย',
} as const;
export type PetPose = keyof typeof POSES;

// Older accounts still own their name, food and rewards. Only the drawing changes.
export const companionId = (id?: string): AvatarId =>
  id === 'husky' ? 'husky' : ['dog', 'fox', 'shiba'].includes(id ?? '') ? 'shiba' : 'pig';
export const companionName = (id?: string) => AVATARS.find(([a]) => a === companionId(id))![1];
export const avatarSrc = (id?: string, pose: PetPose = 'hello', small = false) =>
  asset((small && import.meta.env.PROD ? 'thumbs/' : 'camp/') + companionId(id) + '-' + (Object.hasOwn(POSES, pose) ? pose : 'hello') + '.webp');
