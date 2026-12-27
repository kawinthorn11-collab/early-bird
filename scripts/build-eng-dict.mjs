// Builds public/books/english-plus.json with 24,000+ clean English->English learner definitions
// sourced from Wordset Dictionary (open-license) + existing edition terms + plain-English B1-B2 overrides.
// Usage: node scripts/build-eng-dict.mjs
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'public/books/english-plus.json');
const EDITIONS = path.join(ROOT, 'content/editions.json');
const EXISTING_MEANINGS = path.join(ROOT, 'public/books/meanings.json');

const LETTERS = 'abcdefghijklmnopqrstuvwxyz'.split('');
const BAD_DEF = /(?:semantic role|archaic|obsolete|a card game played by one person|rarely used|genus of|species of|taxonomic)/i;

// Hand-verified learner-friendly overrides for common B1-B2 / Denali / ADHD / study words
const OVERRIDES = {
  abbreviated: 'made shorter than the original form',
  anxiety: 'a feeling of worry, nervousness, or unease about something uncertain',
  burnout: 'deep physical and mental exhaustion caused by long-term stress',
  colleague: 'a person you work with in the same job or organization',
  glacier: 'a huge slow-moving mass of ice formed from packed snow on mountains',
  hospitality: 'friendly, generous care and service given to guests and travelers',
  itinerary: 'a planned route or schedule for a trip',
  mortgage: 'a long-term loan from a bank used to buy a home',
  overwhelmed: 'feeling buried under too much work, stress, or emotion at once',
  patience: 'the calm ability to wait or handle trouble without getting upset',
  patient: 'able to wait calmly without getting annoyed; also someone receiving medical care',
  popular: 'liked or enjoyed by many people',
  procrastinate: 'to delay doing something important, often by switching to easier tasks',
  procrastination: 'the habit of putting off important tasks until later',
  resilient: 'able to recover quickly after difficulties or setbacks',
  sustainable: 'able to continue over time without harming nature or using up resources',
  tipping: 'giving extra money to service workers to thank them for good service',
  tips: 'extra money given by customers for good service',
  shift: 'a scheduled period of time that a worker is on duty',
  allergy: 'a reaction where the body is sensitive to certain foods, dust, or things',
  gluten: 'a protein found in wheat, barley, and rye that some people must avoid',
  trail: 'a marked path for walking or hiking through nature',
  wildlife: 'wild animals living naturally in forests, mountains, or oceans',
  aurora: 'colorful glowing lights seen in the night sky near the Arctic or Antarctic',
  scenic: 'having beautiful natural views such as mountains, lakes, or forests',
  lodge: 'a cozy wooden hotel or cabin, often in the mountains or a park',
  beverages: 'drinks such as water, coffee, tea, juice, or soda',
  appetizer: 'a small dish eaten before the main meal to start your appetite',
  entree: 'the main dish of a meal in a North American restaurant',
  refill: 'to fill a cup or glass again with more of a drink',
  focus: 'to give your full attention to one task without getting distracted',
  habit: 'something you do regularly, often without thinking about it',
  budget: 'a plan for how much money you earn, spend, and save',
  savings: 'money kept aside for future goals or emergencies',
  mindfulness: 'paying calm attention to what is happening right now',
  dopamine: 'a brain chemical linked to motivation, focus, and feeling rewarded',
  streak: 'a row of days or turns in a row where you keep doing something',
  feedback: 'helpful comments telling you what went well and what to improve',
  fluency: 'the ability to speak, read, or write a language smoothly and naturally',
  pronunciation: 'the way a word or sound is spoken out loud',
  shadowing: 'repeating spoken words right after hearing them to build natural rhythm',
  vocabulary: 'all the words a person knows or uses in a language',
  comprehension: 'the ability to understand what you read or hear',
  confidence: 'trust in your own ability to do something well',
  courage: 'the strength to do something even when you feel scared or nervous',
};

function cleanDef(raw, word) {
  if (!raw || typeof raw !== 'string') return '';
  let d = raw
    .replace(/\s+/g, ' ')
    .replace(/\[.*?\]/g, '')
    .replace(/^\([^)]{1,28}\)\s*/, '')
    .trim();
  if (!d) return '';
  // Keep only the first concise clause if overly long
  if (d.length > 125) {
    const cut = d.split(/[;]/)[0].trim();
    d = cut.length >= 10 && cut.length <= 140 ? cut : d.slice(0, 122).replace(/\s+\S*$/, '') + '…';
  }
  if (d.length < 6 || !/[a-z]/i.test(d)) return '';
  if (/[\u0E00-\u0E7F]/.test(d)) return '';
  return d.replace(/\.+$/, '');
}

function pickBestMeaning(word, entry) {
  const meanings = Array.isArray(entry?.meanings) ? entry.meanings : [];
  if (!meanings.length) return '';
  const root = word.slice(0, Math.max(4, word.length - 3));
  const scored = meanings.map((m, idx) => {
    const def = cleanDef(m.def, word);
    if (!def) return { def: '', score: -999 };
    let score = 10 - idx * 0.4;
    if (BAD_DEF.test(def)) score -= 12;
    if (def.toLowerCase().includes(word.toLowerCase())) score -= 7;
    else if (root.length >= 5 && def.toLowerCase().includes(root)) score -= 3;
    if (def.length >= 14 && def.length <= 85) score += 4;
    if (['noun', 'verb', 'adjective', 'adverb'].includes(m.speech_part)) score += 1;
    return { def, score };
  }).sort((a, b) => b.score - a.score);
  return scored[0]?.score > -50 ? scored[0].def : '';
}

function isJunkKey(w) {
  return w.length < 2 || w.length > 28 || !/^[a-z]+$/.test(w) || /(.)\1\1/.test(w);
}

const existingPlus = await readFile(OUT, 'utf8').then(JSON.parse).catch(() => ({}));
const existingMeanings = await readFile(EXISTING_MEANINGS, 'utf8').then(JSON.parse).catch(() => ({}));
const editions = JSON.parse(await readFile(EDITIONS, 'utf8'));

// Priority set: keep every single word currently used across editions + hooks + existing plus
const keepSet = new Set();
for (const b of editions) {
  if (b.pdf?.term) keepSet.add(b.pdf.term.toLowerCase());
  for (const m of `${b.hook} ${b.question} ${b.answer}`.toLowerCase().matchAll(/[a-z]+/g)) keepSet.add(m[0]);
}
for (const k of Object.keys(existingPlus)) if (!isJunkKey(k)) keepSet.add(k);
for (const k of Object.keys(OVERRIDES)) keepSet.add(k);

// Fetch Wordset 26 JSON files in batches
const wordsetDict = new Map();
for (let i = 0; i < LETTERS.length; i += 6) {
  const chunk = LETTERS.slice(i, i + 6);
  const results = await Promise.all(chunk.map(async (ch) => {
    const url = `https://raw.githubusercontent.com/wordset/wordset-dictionary/master/data/${ch}.json`;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const res = await fetch(url, { signal: AbortSignal.timeout(40000) });
        if (!res.ok) throw new Error(`wordset ${ch}: HTTP ${res.status}`);
        return await res.json();
      } catch (e) {
        if (attempt === 2) throw e;
      }
    }
  }));
  for (const data of results) {
    for (const [k, entry] of Object.entries(data)) {
      const w = k.toLowerCase();
      if (isJunkKey(w)) continue;
      const def = pickBestMeaning(w, entry);
      if (def) wordsetDict.set(w, def);
    }
  }
  console.log(`Loaded letters ${chunk.join(',')} — pool: ${wordsetDict.size}`);
}

// Fetch top 25,000 common English words list so we prioritize useful B1-C1 vocabulary (no obscure junk!)
const freqWords = new Set();
try {
  const res = await fetch('https://raw.githubusercontent.com/first20hours/google-10000-english/master/20k.txt', { signal: AbortSignal.timeout(15000) });
  if (res.ok) {
    for (const line of (await res.text()).split(/\r?\n/)) {
      const w = line.trim().toLowerCase();
      if (!isJunkKey(w)) freqWords.add(w);
    }
  }
} catch {}
console.log('Frequency list loaded:', freqWords.size);

const out = {};

// 1. Existing clean entries from english-plus (fallback)
for (const [k, v] of Object.entries(existingPlus)) {
  if (!isJunkKey(k) && typeof v === 'string' && v.trim() && !/[\u0E00-\u0E7F]/.test(v)) {
    out[k] = v.trim();
  }
}

// 2. Replace/add with Wordset cleaner definitions for all common 20k + kept words
for (const [w, def] of wordsetDict) {
  if (freqWords.has(w) || keepSet.has(w)) {
    // Keep existing if it came from a shorter crisp manual note? Wordset is generally much cleaner than raw WordNet.
    out[w] = def;
  }
}

// 3. If still under 24,000 clean words, add additional clean everyday Wordset entries (4-14 chars)
if (Object.keys(out).length < 24000) {
  for (const [w, def] of wordsetDict) {
    if (out[w]) continue;
    if (w.length >= 4 && w.length <= 14 && def.length >= 16 && def.length <= 95 && !BAD_DEF.test(def)) {
      out[w] = def;
      if (Object.keys(out).length >= 24500) break;
    }
  }
}

// 4. Apply hand-verified learner overrides
for (const [w, def] of Object.entries(OVERRIDES)) out[w] = def;

// 5. Guarantee exact match for every edition's pdf.term -> pdf.meaning (tested by library-content.test.ts)
for (const b of editions) {
  if (b.pdf?.term && b.pdf?.meaning) out[b.pdf.term] = b.pdf.meaning;
}

// 6. Keep meanings.json clean of obvious nonsense only when running standalone? Note: library-content.test.ts
// checks exact equality between meanings.json keys and picture-book tokens, so curate-library-200.mjs handles meanings.json.
const sorted = Object.fromEntries(Object.keys(out).sort().map((k) => [k, out[k]]));
await writeFile(OUT, JSON.stringify(sorted) + '\n');

const probes = ['procrastination','burnout','anxiety','overwhelmed','tipping','colleague','mortgage','hospitality','itinerary','glacier','resilient','sustainable'];
const missing = probes.filter((w) => !sorted[w] && !existingMeanings[w]);
console.log(`Wrote ${OUT}: ${Object.keys(sorted).length} clean Eng->Eng entries. Missing probes: ${missing.length ? missing.join(',') : 'NONE'}`);
if (Object.keys(sorted).length < 20000 || missing.length) process.exit(1);
