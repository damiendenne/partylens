import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchGuestbookAudio } from '../src/lib/guestbookAudio.mjs';

test('audio downloads preserve MP4, WebM and Ogg extensions', async () => {
  for (const [source, extension] of [
    ['audio/mp4,sample', 'm4a'], ['audio/webm;codecs=opus,sample', 'webm'],
    ['audio/ogg,sample', 'ogg'], ['application/octet-stream,0000ftyp', 'm4a'],
  ]) assert.equal((await fetchGuestbookAudio('data:' + source)).extension, extension);
});

test('audio downloads reject empty files and error payloads', async () => {
  for (const content of ['audio/mp4,', 'text/html,error', 'application/json,error', 'application/octet-stream,error']) {
    await assert.rejects(fetchGuestbookAudio('data:' + content));
  }
});
