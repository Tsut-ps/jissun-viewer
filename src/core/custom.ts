/** カスタム（手持ちのものなど）の登録 */

import { MM_PER_INCH, type Item, type Screen } from '../data/catalog';
import { MM_PER_UNIT, type Unit } from './units';

export const RATIO_PRESETS = ['4:3', '3:2', '16:10', '16:9', '19.5:9', '1:1'] as const;

/** 入力欄の内容（入力途中も保存するので文字列のまま持つ） */
export interface CustomForm {
  name: string;
  /** size = 本体の幅 × 高さ、diagonal = 画面の対角インチと比 */
  mode: 'size' | 'diagonal';
  width: string;
  height: string;
  /** 幅・高さ・ベゼル・角の丸みの単位 */
  unit: Unit;
  diagonalInch: string;
  /** "長辺:短辺" */
  ratio: string;
  /** 空なら画面なし（単色の形） */
  bezel: string;
  /** 本体の角の半径。空なら丸めない */
  cornerRadius: string;
}

export const DEFAULT_CUSTOM_FORM: CustomForm = {
  name: '',
  mode: 'size',
  width: '',
  height: '',
  unit: 'mm',
  diagonalInch: '11',
  ratio: '4:3',
  bezel: '',
  cornerRadius: '',
};

/** カスタムの形（すべて縦向きの mm） */
export interface CustomShape {
  width: number;
  height: number;
  cornerRadius: number;
  bezel?: number;
  screen?: Screen;
}

/** 入力の誤り。どの欄かを返して目立たせる */
export type CustomFormError = 'size' | 'bezel';

const SHORT_NAME_LENGTH = 10;

/** 入れた大きさ（幅 × 高さ なら本体、対角なら画面）を縦向きの mm で出す。足りないときは null */
export function sizeFromForm(form: CustomForm): { width: number; height: number } | null {
  let a: number;
  let b: number;
  if (form.mode === 'size') {
    a = Number(form.width) * MM_PER_UNIT[form.unit];
    b = Number(form.height) * MM_PER_UNIT[form.unit];
  } else {
    const [long, short] = form.ratio.split(':').map(Number);
    const diagonal = Number(form.diagonalInch) * MM_PER_INCH;
    if (!(long && short && long > 0 && short > 0)) return null;
    const scale = diagonal / Math.hypot(long, short);
    a = long * scale;
    b = short * scale;
  }
  if (!(a > 0 && b > 0)) return null;
  return { width: Math.min(a, b), height: Math.max(a, b) };
}

/** 空欄は null、それ以外は mm の数（0 以上でなければ NaN） */
function optionalLength(value: string, unit: Unit): number | null {
  if (value.trim() === '') return null;
  const mm = Number(value) * MM_PER_UNIT[unit];
  return mm >= 0 ? mm : Number.NaN;
}

/**
 * 入力から形を作る。
 * 幅 × 高さは本体の大きさ（画面は内側にベゼル幅ぶん小さく）、
 * 対角インチは画面の大きさ（本体は外側にベゼル幅ぶん大きく）。
 * ベゼルが空なら画面のない単色の形。
 */
export function shapeFromForm(form: CustomForm): CustomShape | CustomFormError {
  const entered = sizeFromForm(form);
  if (!entered) return 'size';
  const bezel = optionalLength(form.bezel, form.unit);
  if (Number.isNaN(bezel)) return 'bezel';
  const radiusInput = optionalLength(form.cornerRadius, form.unit);
  const radius = Number.isNaN(radiusInput) ? 0 : (radiusInput ?? 0);

  if (bezel == null || bezel === 0) {
    const cornerRadius = Math.min(radius, entered.width / 2);
    return { ...entered, cornerRadius };
  }

  const body = form.mode === 'size' ? entered : { width: entered.width + bezel * 2, height: entered.height + bezel * 2 };
  const screenWidth = body.width - bezel * 2;
  const screenHeight = body.height - bezel * 2;
  if (!(screenWidth > 0 && screenHeight > 0)) return 'bezel';

  const cornerRadius = Math.min(radius, body.width / 2);
  const screenRadius = Math.max(0, cornerRadius - bezel);
  return {
    ...body,
    cornerRadius,
    bezel,
    screen: { width: screenWidth, height: screenHeight, cornerRadius: screenRadius, source: 'custom' },
  };
}

export function createCustomItem(form: CustomForm, shape: CustomShape, id: string): Item {
  const name = form.name.trim() || 'カスタム';
  // 絵文字などを途中で切らないよう、文字単位で短くする
  const shortName = Array.from(name).slice(0, SHORT_NAME_LENGTH).join('');
  return { id, group: 'custom', groupLabel: 'カスタム', name, shortName, note: '', ...shape };
}
