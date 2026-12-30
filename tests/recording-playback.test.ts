import assert from 'node:assert/strict';

// Give this module its own player. The rest of the suite runs in SSR without a DOM.
class Media {
  src = '';
  duration = 3;
  currentTime = 0;
  paused = true;
  ontimeupdate?:()=>void;
  readyState = 4;
  playbackRate = 1;
  blocked = false;
  onloadedmetadata?: () => void;
  onplaying?: () => void;
  onended?: () => void;
  onerror?: () => void;
  onwaiting?: () => void;
  canPlayType() { return 'probably'; }
  pause() { this.paused=true; }
  async play() {
    this.paused=false;
    this.currentTime=0;
    this.onloadedmetadata?.();
    if (this.blocked) throw new DOMException('Needs a tap', 'NotAllowedError');
  }
}
const player = new Media();
const before = ['window', 'Audio', 'requestAnimationFrame', 'cancelAnimationFrame'].map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const);
const install = (key:string, value:unknown) => Object.defineProperty(globalThis, key, {value, configurable:true});
try {
  install('Audio', class { constructor() { return player; } });
  const { speak, stopAll, audioKey, classroomAudio, playBlob, unlockAudio } = await import('../src/audio?playback-test');
  install('window', {});
  let frame=()=>{};
  install('requestAnimationFrame',(next:()=>void)=>{frame=next;return 1;});
  install('cancelAnimationFrame',()=>{frame=()=>{};});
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

  player.blocked=true;
  unlockAudio();
  player.blocked=false;
  const veryFirst=speak(text,'will',{src:'first-page.webm'});
  await Promise.resolve();
  unlockAudio();
  assert.ok(player.src.endsWith('first-page.webm'),'a second tap cannot replace the pending first page');
  player.onplaying!();
  unlockAudio();
  assert.ok(player.src.endsWith('first-page.webm'),'the silent primer must never interrupt narration');
  player.onended!();
  await veryFirst;

  const control:{current?:(n:number)=>void}={};
  const resumed = speak(text, 'will', {...observe, src:'cafe.mp3', rate:0.75,rateControl:control});
  assert.equal(player.playbackRate, 0.75);
  player.onplaying!();
  const oldSpeed=control.current!;
  oldSpeed(1.15);
  oldSpeed(NaN);
  oldSpeed(-1);
  assert.equal(player.playbackRate,1.15);
  player.onwaiting!();
  player.onplaying!();
  player.onended!();
  await resumed;
  assert.equal(control.current,undefined);
  assert.deepEqual([started, failed], [1, 2], 'resuming from buffering should count once');

  const interrupted = speak(text, 'will', {...observe, src:'cafe.mp3'});
  oldSpeed(.8);
  assert.equal(player.playbackRate,1,'old controls cannot affect the next recording');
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

  const progress:(number|null)[]=[];
  let played=0,length=0;
  const excerpt={
    src:'books/9101/2.webm',range:[90,230] as const,rate:.5,
    onEnded:()=>{played++;},onStart:(n:number)=>{length=n;},
    onProgress:(seconds:number|null)=>{progress.push(seconds);},
  };
  const clipped=speak(text,'will',excerpt);
  assert.equal(player.currentTime,.9);
  player.onplaying!();
  assert(Math.abs(length-2.8)<1e-6,'duration accounts for the selected speed');
  player.currentTime=1.5; frame();
  assert.deepEqual(progress,[.9,1.5]);
  const delayed=player.ontimeupdate!;
  player.currentTime=2.31;
  delayed(); // hidden tabs can stop animation frames
  await clipped;
  assert.equal(player.paused,true);
  assert.equal(played,1);
  assert.deepEqual(progress,[.9,1.5,null]);
  const skip=speak(text,'will',excerpt);
  player.onplaying!();
  const oldFinish=player.onended!;
  stopAll();
  await skip;
  assert.equal(played,1,'cancelling a sentence cannot award a completed turn');
  const full=speak(text,'will',{src:'other.webm',onEnded:()=>{played++;}});
  player.onplaying!();
  player.currentTime=2.5;
  delayed(); oldFinish();
  assert.equal(player.paused,false);
  assert.equal(played,1);
  player.onended!();
  await full;
  assert.equal(played,2);

  // If the original page recording is missing, the fallback is a standalone sentence.
  const fallback=speak(text,'will',excerpt);
  player.onerror!();
  for(let i=0;i<6 && !player.src.endsWith('cafe.mp3');i++)await Promise.resolve();
  assert.ok(player.src.endsWith('cafe.mp3'));
  assert.equal(player.currentTime,0);
  player.onplaying!();
  player.currentTime=2.7;
  frame();
  assert(!player.paused);
  player.onended!();
  await fallback;
  assert.equal(played,3);

  // A private listen-back stopped by the next recording cannot retain its object URL.
  const monitor=playBlob(new Blob(['test'],{type:'audio/webm'}));
  const uri=player.src;
  const late=player.onended!;
  const again=speak(text,'will',excerpt);
  await monitor;
  assert.ok(uri.startsWith('blob:'));
  await assert.rejects(fetch(uri));
  player.onplaying!();
  late();
  player.currentTime=2.4; frame();
  await again;
  assert.equal(played,4);
} finally {
  for (const [key, descriptor] of before) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor);
    else Reflect.deleteProperty(globalThis, key);
  }
}
console.log('Audio checks passed for blocked playback, buffering, interruptions, cancellation and empty clips');
