import assert from 'node:assert/strict';
import test from 'node:test';
import { parseNumberDe } from '../src/logic/number-input.js';

test('parseNumberDe: gültige Zahlen', () => {
  assert.deepEqual(parseNumberDe('142,5'), { kind: 'ok', value: 142.5 });
  assert.deepEqual(parseNumberDe('142.5'), { kind: 'ok', value: 142.5 });
  assert.deepEqual(parseNumberDe(' 12 '), { kind: 'ok', value: 12 });
  assert.deepEqual(parseNumberDe('0'), { kind: 'ok', value: 0 });
});

test('parseNumberDe: leer', () => {
  assert.deepEqual(parseNumberDe(''), { kind: 'empty' });
  assert.deepEqual(parseNumberDe('   '), { kind: 'empty' });
});

test('parseNumberDe: ungültig', () => {
  for (const s of ['abc', '-3', '1,2,3', '1.234,5', '1.2.3', '1,', ',5', '1e3', '1 2']) {
    assert.deepEqual(parseNumberDe(s), { kind: 'invalid' }, s);
  }
});
