import type { ChatLine } from './coachMemory';

// Only these short study topics can be remembered automatically. A learner's
// actual chat stays on this device, unless a specific line is saved by hand.
const topics: [RegExp, string][] = [
  [/\b(?:refills?|water|iced tea|drinks?|coffee|beverages?)\b|เติมน้ำ|เครื่องดื่ม|กาแฟ/i, 'Offering drinks and refills'],
  [/\b(?:allergy|allergies|allergic|ingredients?|dairy|gluten)\b|แพ้อาหาร|ส่วนผสม/i, 'Checking ingredients and allergies'],
  [/\b(?:booths?|reservations?|tables?|seating|seats?|patio)\b|จองโต๊ะ|ที่นั่ง/i, 'Welcoming and seating guests'],
  [/\b(?:orders?|ordering|menu|recommendations?|recommend|dessert|lunch|dinner)\b|รับออร์เดอร์|แนะนำเมนู/i, 'Taking orders and recommending dishes'],
  [/\b(?:pay|the check|separate checks|bills?|tips?|tipping|receipt|credit card|cash)\b|เช็กบิล|จ่ายเงิน/i, 'Handling the bill'],
  [/\b(?:shifts?|coworkers?|colleagues?|schedules?)\b|เข้ากะ|เพื่อนร่วมงาน/i, 'Talking to coworkers on shift'],
  [/\b(?:complaints?|apologi[zs]e|overcooked|mistake in my order)\b|ร้องเรียน|ขอโทษ/i, 'Responding to a complaint'],
  [/\b(?:interview|resume|application|hiring)\b|สัมภาษณ์/i, 'Job interviews'],
  [/\b(?:directions|shuttle|airport|transportation|journey|travel)\b|ถามทาง|เดินทาง/i, 'Travel and directions'],
  [/\b(?:greetings?|small talk|introduce|hello)\b|ทักทาย|แนะนำตัว/i, 'Greetings and small talk'],
  [/\b(?:pronunciation|pronounce|syllable|word stress|sentence stress|intonation|accent|shadowing)\b|ออกเสียง|สำเนียง/i, 'Pronunciation and shadowing'],
  [/\b(?:tenses?|present perfect|simple past|past simple|past perfect|past continuous)\b|กาลเวลา|เทนส์/i, 'Choosing English verb tenses'],
  [/\b(?:grammar|articles?|prepositions?|phrasal verbs?|agree|auxiliary)\b|ไวยากรณ์|แกรมม่า/i, 'Grammar in everyday sentences'],
  [/\b(?:vocab(?:ulary)?|phrases?|synonyms?|idioms?|slang)\b|สำนวน|คำศัพท์/i, 'Vocabulary in context'],
  [/\b(?:reading|books?|novels?|paragraphs?)\b|อ่านหนังสือ|จับใจความ/i, 'Reading for meaning'],
  [/\b(?:writing|essays?|e-?mail)\b|เขียน/i, 'Writing in English'],
  [/\bTOEIC\b|โทอิค/i, 'TOEIC practice'],
  [/\bIELTS\b|ไอเอล/i, 'IELTS practice'],
  [/\b(?:study plan|study habit|focus|procrastination)\b|สมาธิ|เบื่อ|วางแผน|แผนฝึก/i, 'Short study routines'],
];

export function topicSummary(lines: ChatLine[], force = false) {
  const turns: string[] = [];
  for (let i = lines.length - 1; i > 0 && turns.length < 3; i--) {
    const reply = lines[i];
    const question = lines[i - 1];
    if (reply.skipTopic || question.skipTopic) break;
    if (reply.role !== 'assistant' || question.role !== 'user' || !reply.content.trim() || !question.content.trim()) continue;
    if (reply.topicSaved) break;
    turns.unshift(question.content);
  }
  if (!turns.length || (!force && turns.length < 3)) return '';
  const text = turns.join(' ');
  return topics.filter(([pattern]) => pattern.test(text)).slice(0,3).map(([, label]) => label).join(' · ');
}
