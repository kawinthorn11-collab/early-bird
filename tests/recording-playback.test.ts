import assert from 'node:assert/strict';

// Give this module its own player. The rest of the suite runs in SSR without a DOM.
class Media {
  src = '';
  duration = 3;
  readyState = 4;
  playbackRate = 1;
  blocked = false;
  onloadedmetadata?: () => void;
  onplaying?: () => void;
  onended?: () => void;
  onerror?: () => void;
  onwaiting?: () => void;
  canPlayType() { return 'probably'; }
  pause() {}
  async play() {
    this.onloadedmetadata?.();
    if (this.blocked) throw new DOMException('Needs a tap', 'NotAllowedError');
  }
}
const player = new Media();
const before = ['window', 'Audio'].map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const);
const install = (key:string, value:unknown) => Object.defineProperty(globalThis, key, {value, configurable:true});
try {
  install('Audio', class { constructor() { return player; } });
  const { speak, stopAll, audioKey, classroomAudio } = await import('../src/audio?playback-test');
  install('window', {});
  const text = 'Would you like a table for two?';
  classroomAudio({[audioKey('will', text)]: 'cafe.mp3'});
  let started = 0, failed = 0;
  const observe = {
    onStart: (duration:number) => { started++; assert(duration > 0); },
    onUnavailable: () => { failed++; },
  };
  player.blocked = true;
  await speak(text, 'will', observe);
  await speak(text, 'will', {...observe, src:'cafe.webm'});
  assert.deepEqual([started, failed], [0, 2], 'metadata alone cannot unlock a turn');
  player.blocked = false;

  const resumed = speak(text, 'will', {...observe, src:'cafe.mp3', rate:0.75});
  assert.equal(player.playbackRate, 0.75);
  player.onplaying!();
  player.onwaiting!();
  player.onplaying!();
  player.onended!();
  await resumed;
  assert.deepEqual([started, failed], [1, 2], 'resuming from buffering should count once');

  const interrupted = speak(text, 'will', {...observe, src:'cafe.mp3'});
  player.onplaying!();
  player.onerror!();
  await interrupted;
  assert.deepEqual([started, failed], [2, 3], 'losing the line after it starts must allow a retry');

  const stopped = speak(text, 'will', {...observe, src:'cafe.mp3'});
  const staleEnd = player.onended!;
  stopAll();
  await stopped;
  const next = speak(text, 'will', {...observe, src:'next.mp3'});
  staleEnd();
  player.onplaying!();
  player.onended!();
  await next;
  assert.deepEqual([started, failed], [3, 3], 'stopping a line should leave the next one intact');

  const silent = speak(text, 'will', {...observe, src:'bad.mp3'});
  player.onended!();
  await silent;
  assert.deepEqual([started, failed], [3, 4], 'an empty recording must not complete a turn');
} finally {
  for (const [key, descriptor] of before) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor);
    else Reflect.deleteProperty(globalThis, key);
  }
}
console.log('Audio checks passed for blocked playback, buffering, interruptions, cancellation and empty clips');
