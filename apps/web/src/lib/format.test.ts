// SPDX-License-Identifier: GPL-3.0-or-later
// BR-M: số tiền / số lượng bằng 0 không hiện dấu âm ("-0 ₫").
import { describe, expect, it } from 'vitest';
import { fmtNum, fmtVnd } from './format.ts';

const plain = (s: string) => s.replace(/\s/g, ' ');

describe('BR-M định dạng tiền không có "-0"', () => {
  it('-0 và số âm nhỏ hơn nửa đồng hiện 0 ₫', () => {
    expect(plain(fmtVnd(-0))).toBe('0 ₫');
    expect(plain(fmtVnd(-0.4))).toBe('0 ₫');
    expect(fmtVnd(-0)).not.toMatch(/^-/);
  });
  it('số âm thật vẫn giữ dấu', () => {
    expect(plain(fmtVnd(-5000))).toBe('-5.000 ₫');
  });
  it('fmtNum không hiện -0', () => {
    expect(fmtNum(-0)).toBe('0');
    expect(fmtNum(-0.0001)).toBe('0');
    expect(fmtNum(1234)).toBe('1.234');
  });
});
