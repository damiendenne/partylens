import test from 'node:test';
import assert from 'node:assert/strict';
import { roomMedia } from '../src/app/blind-test/media.mjs';

test('play with either device when the other is unavailable', async () => {
  for (const available of ['video', 'audio']) {
    const stream = await roomMedia({ mediaDevices: {
      async getUserMedia(options) {
        if (Object.keys(options).length === 1 && options[available]) return available;
        throw new DOMException('Missing device', 'NotFoundError');
      },
    } });
    assert.equal(stream, available);
  }
});

test('a permission refusal does not trigger a new permission prompt', async () => {
  const calls = [];
  const browser = {
    mediaDevices: { async getUserMedia(options) {
      calls.push(options);
      throw new DOMException('Denied', 'NotAllowedError');
    } },
    permissions: { query: async () => ({ state: 'denied' }) },
  };
  await assert.rejects(roomMedia(browser), { name: 'NotAllowedError' });
  assert.equal(calls.length, 1);
});
