export type Track = 'grammar' | 'talk' | 'toeic' | 'ielts' | 'vocab' | 'sound' | 'slang';
export const TRACKS: Record<Track, { th: string; en: string }> = {
  grammar: { th: 'แกรมมาร์', en: 'Grammar' },
  talk: { th: 'พูดคุย', en: 'Conversation' },
  toeic: { th: 'TOEIC', en: 'TOEIC' },
  ielts: { th: 'IELTS', en: 'IELTS' },
  vocab: { th: 'คำศัพท์', en: 'Vocabulary' },
  sound: { th: 'ออกเสียงแบบอเมริกัน', en: 'American Pronunciation' },
  slang: { th: 'ภาษาวัยรุ่นอเมริกัน', en: 'Casual American English' },
};
