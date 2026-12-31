// Existing connections keep the original categories. A new OAuth connection
// starts empty until the owner saves the specific automatic rows they want.
export const ACTIVITY_KINDS = ['บทเรียน', 'ข้อสอบจำลอง', 'คลิปฝึก', 'วัดระดับ', 'TOEIC', 'สัตว์เลี้ยง', 'อ่านหนังสือ', 'คำศัพท์', 'ฝึกใช้ภาษา', 'ทวนศัพท์', 'ผ่านหน่วย'] as const;
export type ActivityKind = (typeof ACTIVITY_KINDS)[number];

type Control={autoKinds?:readonly string[];paused?:boolean};
export function effectiveKinds(link:Control):ActivityKind[]{
  const picks=link.autoKinds;
  if(picks===undefined)return [...ACTIVITY_KINDS];
  return ACTIVITY_KINDS.filter(kind=>Array.isArray(picks)&&picks.includes(kind));
}
export const acceptsKind=(link:Control,kind?:string)=>!!kind&&effectiveKinds(link).some(k=>k===kind);
export const autoAllowed=(link:Control|null,kind?:string)=>!!link&&!link.paused&&acceptsKind(link,kind);
