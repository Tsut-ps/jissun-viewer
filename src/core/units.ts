/** 単位と数値の書式 */

import { MM_PER_INCH } from '../data/catalog';

export type Unit = 'mm' | 'cm' | 'in';

export const UNITS: readonly Unit[] = ['mm', 'cm', 'in'];

export const MM_PER_UNIT: Record<Unit, number> = { mm: 1, cm: 10, in: MM_PER_INCH };

/** mm の長さを選んだ単位の数字に（mm は小数1桁、cm・in は2桁） */
export function formatLength(mm: number, unit: Unit): string {
  const digits = unit === 'mm' ? 1 : 2;
  return (mm / MM_PER_UNIT[unit]).toFixed(digits);
}

/** 単位付き。例: "177.5 mm" */
export function formatLengthWithUnit(mm: number, unit: Unit): string {
  return `${formatLength(mm, unit)} ${unit}`;
}

/** 幅 × 高さ。例: "177.5 × 249.7 mm" */
export function formatSize(width: number, height: number, unit: Unit): string {
  return `${formatLength(width, unit)} × ${formatLength(height, unit)} ${unit}`;
}

/** 対角。mm・cm のときはインチを括弧で添える。例: "282.2 mm (11.11″)" */
export function formatDiagonal(mm: number, unit: Unit): string {
  const main = formatLengthWithUnit(mm, unit);
  return unit === 'in' ? main : `${main} (${(mm / MM_PER_INCH).toFixed(2)}″)`;
}

/** 差を符号付きで。表示上 0 になるものは ±0 */
export function formatSignedLength(mm: number, unit: Unit): string {
  const text = formatLength(Math.abs(mm), unit);
  if (Number(text) === 0) return `±${text}`;
  return `${mm > 0 ? '+' : '−'}${text}`;
}

/** 面積の増減（％）。例: "+38%" */
export function formatAreaChange(percent: number): string {
  const rounded = Math.round(Math.abs(percent));
  if (rounded === 0) return '±0%';
  return `${percent > 0 ? '+' : '−'}${rounded}%`;
}

/** スケール表示。例: "1mm = 3.780px" */
export function formatScale(pxPerMm: number, unit: Unit): string {
  if (unit === 'mm') return `1mm = ${pxPerMm.toFixed(3)}px`;
  if (unit === 'cm') return `1cm = ${(pxPerMm * 10).toFixed(2)}px`;
  return `1in = ${(pxPerMm * MM_PER_INCH).toFixed(1)}px`;
}

/** 方眼の間隔（mm）：mm・cm は 1cm と 5cm、in は 1/4 インチと 1 インチ */
export function gridSpacingMm(unit: Unit): { minor: number; major: number } {
  return unit === 'in' ? { minor: MM_PER_INCH / 4, major: MM_PER_INCH } : { minor: 10, major: 50 };
}
