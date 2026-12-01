import assert from 'node:assert/strict';
// importing parses the waltz score, which throws on any bar that is not exactly 6 eighths
const { TRACKS } = await import('../src/music');
assert.match(TRACKS.xmas.note_th, /แต่งใหม่/, 'the Christmas track says its melody is newly composed');
console.log('music tests passed');
