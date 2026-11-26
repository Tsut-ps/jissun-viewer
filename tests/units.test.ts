import { describe, expect, it } from 'vitest';
import { formatAreaChange, formatDiagonal, formatLength, formatScale, formatSignedLength, formatSize, gridSpacingMm } from '../src/core/units';

describe('formatLength', () => {
  it('mm は小数1桁、cm・in は2桁', () => {
    expect(formatLength(177.51, 'mm')).toBe('177.5');
    expect(formatLength(177.51, 'cm')).toBe('17.75');
    expect(formatLength(25.4, 'in')).toBe('1.00');
  });
});

describe('formatSize / formatDiagonal', () => {
  it('幅 × 高さに単位を1つだけ付ける', () => {
    expect(formatSize(177.51, 249.7, 'mm')).toBe('177.5 × 249.7 mm');
  });
  it('mm・cm のときはインチを添え、in のときは添えない', () => {
    expect(formatDiagonal(282.2, 'mm')).toBe('282.2 mm (11.11″)');
    expect(formatDiagonal(254, 'in')).toBe('10.00 in');
  });
});

describe('差の書式', () => {
  it('表示上 0 になる差は ±', () => {
    expect(formatSignedLength(0.04, 'mm')).toBe('±0.0');
    expect(formatSignedLength(-44.91, 'mm')).toBe('−44.9');
    expect(formatSignedLength(38, 'cm')).toBe('+3.80');
  });
  it('面積は四捨五入した％', () => {
    expect(formatAreaChange(41.4)).toBe('+41%');
    expect(formatAreaChange(-0.4)).toBe('±0%');
    expect(formatAreaChange(-42.2)).toBe('−42%');
  });
});

describe('スケールと方眼', () => {
  it('単位ごとのスケール表示', () => {
    expect(formatScale(3.78, 'mm')).toBe('1mm = 3.780px');
    expect(formatScale(3.78, 'cm')).toBe('1cm = 37.80px');
    expect(formatScale(3.78, 'in')).toBe('1in = 96.0px');
  });
  it('in のときは 1/4 インチと 1 インチの方眼', () => {
    expect(gridSpacingMm('cm')).toEqual({ minor: 10, major: 50 });
    expect(gridSpacingMm('in')).toEqual({ minor: 6.35, major: 25.4 });
  });
});
