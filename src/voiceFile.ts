/** Only fixed public recordings belong on this origin. Never send learner audio,
 * personal text, arbitrary URLs, offline drills, music or the focus track here. */
export function sharedVoice(path:string) {
  return /^(?:audio\/[a-z0-9]+\.mp3|books\/(?:[0-9]{4}|pictures\/pdf-[a-z0-9-]+)\/(?:[0-9]+|question|answer|phrase)\.webm)$/.test(path);
}
