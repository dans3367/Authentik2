import assert from 'node:assert/strict';
import test from 'node:test';
import { parseTime, slotIndex, TIME_SLOTS } from '../client/src/utils/time-input';

test('typed times are read on a 12-hour clock', () => {
  const times = {
    '2:30 pm': '14:30', '2:30\u202fPM': '14:30', '2p': '14:00', '2:30 p.m.': '14:30', '12 am': '00:00', '12pm': '12:00',
    '10:05': '10:05', '1005': '10:05', '930': '09:30', '9': '09:00', '2': '14:00', '6:15': '18:15', '7': '07:00',
    '12': '12:00', '02:30': '02:30', '14:30': '14:30', '0:15': '00:15',
  };
  for (const [text, time] of Object.entries(times)) assert.equal(parseTime(text, true), time, text);
});

test('a 24-hour clock takes bare hours as written', () => {
  assert.equal(parseTime('2:30', false), '02:30');
  assert.equal(parseTime('14h30', false), '14:30');
});

test('text that is not a time is rejected', () => {
  for (const text of ['', 'noon', '25:00', '10:75', '13 pm', '0 am', '10:5', '12345'])
    assert.equal(parseTime(text, true), null, text);
});

test('slots cover the day in quarter hours', () => {
  assert.equal(TIME_SLOTS.length, 96);
  assert.equal(TIME_SLOTS[slotIndex('18:28')], '18:15');
  assert.equal(TIME_SLOTS[slotIndex('23:59')], '23:45');
});
