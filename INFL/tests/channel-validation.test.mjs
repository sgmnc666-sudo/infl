import test from 'node:test';
import assert from 'node:assert/strict';
import { allowedChannel } from '../src/lib/channel-validation.ts';

const cases = [
  ['인스타그램', 'https://www.instagram.com/example/', true],
  ['인스타그램', 'https://instagram.com/reel/abc/', true],
  ['블로그', 'https://blog.naver.com/example/123', true],
  ['블로그', 'https://m.blog.naver.com/example', true],
  ['인스타그램', 'https://blog.naver.com/example', false],
  ['블로그', 'https://instagram.com/example/', false],
  ['블로그', 'http://blog.naver.com/example', false],
  ['블로그', 'https://blog.naver.com.evil.example/example', false],
  ['인스타그램', 'https://instagram.com@evil.example/example', false],
  ['인스타그램', 'https://evil@instagram.com/example', false],
  ['인스타그램', 'https://instagram.com:444/example', false],
  ['블로그', 'https://blog.naver.com/', false],
  ['블로그', null, false],
  ['플레이스', 'https://blog.naver.com/example', false],
  ['__proto__', 'https://blog.naver.com/example', false],
];
for (const [channel, value, valid] of cases) {
  test(channel + ' / ' + value, () => assert.equal(Boolean(allowedChannel(value, channel)), valid));
}
