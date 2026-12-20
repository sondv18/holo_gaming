// SPDX-License-Identifier: GPL-3.0-or-later
// Ô chọn giờ 24h: không dùng <input type="time"> / datetime-local (trình duyệt tiếng Việt hiện "09:00 SA", "SA/CH").
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { HOUR_OPTIONS, joinHHMM, minuteOptions, splitHHMM } from './time24.ts';

describe('Ô chọn giờ 24h', () => {
  it('đủ 24 giờ 00..23, không có SA / CH', () => {
    expect(HOUR_OPTIONS).toHaveLength(24);
    expect(HOUR_OPTIONS[0]).toBe('00');
    expect(HOUR_OPTIONS[23]).toBe('23');
  });
  it('tách và ghép "HH:MM" (giữ định dạng gửi máy chủ)', () => {
    expect(splitHHMM('18:30')).toEqual({ h: 18, m: 30 });
    expect(splitHHMM('9:05')).toEqual({ h: 9, m: 5 });
    expect(splitHHMM('')).toEqual({ h: 0, m: 0 });
    expect(joinHHMM(7, 5)).toBe('07:05');
  });
  it('phút theo bước, giữ phút đang chọn lệch bước (vd. 23:59)', () => {
    expect(minuteOptions(15)).toEqual(['00', '15', '30', '45']);
    expect(minuteOptions(15, 59)).toEqual(['00', '15', '30', '45', '59']);
    expect(minuteOptions(1)).toHaveLength(60);
  });
  it('giao diện không còn ô type="time" / datetime-local', () => {
    const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
    const bad: string[] = [];
    const walk = (d: string) => {
      for (const f of fs.readdirSync(d, { withFileTypes: true })) {
        const p = path.join(d, f.name);
        if (f.isDirectory()) walk(p);
        else if (p.endsWith('.tsx') && /type=["']time["']|type=["']datetime-local["']/.test(fs.readFileSync(p, 'utf8'))) bad.push(path.relative(root, p));
      }
    };
    walk(root);
    expect(bad).toEqual([]);
  });
});
