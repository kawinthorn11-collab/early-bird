import { useEffect, useState } from 'react';
import { Icon } from './Icon';
import { FieldArt, type Drawing } from './FieldArt';
import { asset, speak, stopAll } from './audio';
import { episodeById } from './studyOutline';
import { stageTitle, type Stop } from './path';
import { progressLabel, type CourseDraft } from './courseProgress';
import { go } from './ui';

function Preview({ id }: { id: string }) {
  const [playing, play] = useState(false);
  const [unavailable, warn] = useState(false);
  useEffect(() => {
    if (!playing) return;
    let active = true;
    const cancel = () => play(false);
    addEventListener('eb-listen', cancel);
    void (async () => {
      try {
        const { fieldNotes, courseVoice } = await import('./lessonMedia');
        if (!active) return;
        let started = false;
        await speak(fieldNotes[id].line, 'will', {
          src: courseVoice(id),
          onStart: () => { started = true; },
          onUnavailable: () => { started = false; },
        });
        if (active && !started) warn(true);
      } catch {
        if (active) warn(true);
      } finally {
        if (active) play(false);
      }
    })();
    return () => { active = false; removeEventListener('eb-listen', cancel); stopAll(); };
  }, [id, playing]);
  const label = playing ? 'หยุดเสียง' : unavailable ? 'ลองฟังใหม่' : 'ฟังตัวอย่าง';
  return (
    <button
      type="button"
      className="start-sample"
      title={label}
      aria-label={label}
      aria-pressed={playing}
      onClick={() => {
        if (!playing) dispatchEvent(new Event('eb-listen'));
        warn(false);
        play(!playing);
      }}
    >
      <Icon name={playing ? 'wave' : 'headset'} size={18} />
      <span>{label}</span>
    </button>
  );
}

/** Zero-Friction Hero Ignition Card: 1 big focus CTA + 30s lazy rescue + gentle link to BU stage. */
export function TodayLesson({
  next,
  draft,
  gated,
  done,
}: {
  next: Stop;
  draft?: CourseDraft;
  gated: boolean;
  done: boolean;
}) {
  const lesson = episodeById(next.id);
  const title = lesson?.title_th ?? next.title;
  const topic = title.length > 44 ? title.split(/[:：]/)[0] : title;
  const stageAction = gated
    ? 'เข้าสู่ระบบเรียนต่อ'
    : draft
      ? `เรียนต่อ · ${progressLabel(draft)}`
      : done
        ? `ทวน ${stageTitle(next)}`
        : `${stageTitle(next)}: ${topic}`;

  return (
    <section className="today-lesson cabin-hero" aria-labelledby="today-lesson-title">
      <img className="today-scenery" src={asset('denali/morning.webp')} alt="" width="1920" height="640" />
      <img
        className="today-pair"
        src={asset('denali/listen-pals.webp')}
        width="896"
        height="598"
        alt="พีทและพั้นช์สวมหูฟัง ฝึกภาษาอังกฤษไปด้วยกัน"
      />
      <div className="today-lead">
        <span className="hero-kicker">
          <Icon name="mountain" size={15} /> โหมดโฟกัสเดนาลี · ไม่ต้องเลือกเยอะ
        </span>
        <h1 id="today-lesson-title" className={topic.length > 31 ? 'long-topic' : ''} title={title}>
          พร้อมลุยรอบสั้นวันนี้ไหม?
        </h1>
        <p className="hero-sub">
          กดปุ่มเดียวเข้าโหมดโฟกัสเต็มจอ ฟังเสียงจริง พูดโต้ตอบ แล้วป้อนขนมให้น้องเลย
        </p>
        <div className="today-controls">
          <button type="button" className="start-main" data-start-audio onClick={() => go('/shift-loop')}>
            <Icon name="play" size={18} filled />
            <span>เริ่มโฟกัส 90 วิ (3-2-1 ลุยเลย)</span>
          </button>
          <button type="button" className="start-minute start-rescue" data-start-audio onClick={() => go('/shift-loop/rescue')}>
            <span aria-hidden="true">😴</span>
            <span>ขี้เกียจมาก (ช่วยน้อง 30 วิ)</span>
          </button>
        </div>
        <div className="hero-secondary-row">
          <button type="button" className="today-link" onClick={() => go(next.to)}>
            <Icon name={gated ? 'lock' : 'trail'} size={15} />
            <span>{stageAction}</span>
            <Icon name="next" size={14} />
          </button>
          {lesson && !gated && <Preview id={next.id} />}
        </div>
      </div>
    </section>
  );
}

/** ADHD Energy-Matched 3-Pill Launcher directly below the Hero card. */
export function EnergyPicker() {
  const picks: { emoji: string; battery: string; title: string; hint: string; to: string; tone: string }[] = [
    {
      emoji: '🎧',
      battery: 'แบต 10%',
      title: 'ฟังชิลๆ',
      hint: 'วิทยุเดนาลีเดินฟังเพลินๆ',
      to: '/radio',
      tone: 'low',
    },
    {
      emoji: '⚡',
      battery: 'แบต 50%',
      title: 'ลุยด่าน 90 วิ',
      hint: 'ฟัง + พูดไมค์ + ป้อนขนม',
      to: '/shift-loop',
      tone: 'mid',
    },
    {
      emoji: '🗣️',
      battery: 'แบต 100%',
      title: 'คุยกับ AI',
      hint: 'ฝึกโต้ตอบสดกับ Mr.Pete',
      to: '/tutor',
      tone: 'high',
    },
  ];
  return (
    <nav className="energy-picker" aria-label="เลือกตามพลังวันนี้">
      {picks.map((item) => (
        <button
          type="button"
          key={item.to}
          className={`energy-pill tone-${item.tone}`}
          data-start-audio={item.to !== '/tutor' ? '' : undefined}
          onClick={() => go(item.to)}
        >
          <span className="energy-emoji" aria-hidden="true">{item.emoji}</span>
          <span className="energy-copy">
            <small>{item.battery}</small>
            <b>{item.title}</b>
            <em>{item.hint}</em>
          </span>
          <Icon name="next" size={16} />
        </button>
      ))}
    </nav>
  );
}

/** Legacy export kept for compatibility if referenced elsewhere. */
export function Shortcuts({ due, words, mini }: { due: number; words: number; mini: string }) {
  const picks: [Drawing, string, string, string][] = [
    ['coffee', 'ฝึก 90 วิ', 'เข้ากะเดนาลี', '/shift-loop'],
    ['film', 'ฟังชิลๆ', 'วิทยุเดินเล่น', '/radio'],
    ['words', due ? 'ทวนศัพท์' : 'สมุดศัพท์', due ? due + ' คำรอทวน' : words ? 'เก็บแล้ว ' + words + ' คำ' : 'อังกฤษเป็นอังกฤษ', due ? '/words/review' : '/words'],
    ['chat', 'ถาม Mr.Pete', 'คุยกับติวเตอร์ AI', '/tutor'],
  ];
  void mini;
  return (
    <nav className="today-quick" aria-label="ทางลัดฝึกภาษา">
      {picks.map(([art, title, hint, to]) => (
        <button type="button" key={art} onClick={() => go(to)}>
          <FieldArt name={art} />
          <span><b>{title}</b><small>{hint}</small></span>
          <Icon name="next" size={16} />
        </button>
      ))}
    </nav>
  );
}
