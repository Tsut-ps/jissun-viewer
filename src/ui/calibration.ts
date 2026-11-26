/**
 * スケール調整：実物のカードや定規に合わせて、1mm が何 px かを決める。
 * ステージ上にカード枠と定規を出し、パネルのスライダーか枠の右端のつまみで合わせる。
 */

import { render, state, view } from '../app';
import { CARD_SIZE, MM_PER_INCH } from '../data/catalog';
import { formatScale } from '../core/units';
import { byId, html, type SafeHtml } from './dom';
import { layout } from './placement';

export const MIN_PX_PER_MM = 1.5;
export const MAX_PX_PER_MM = 12;
/** −／＋ボタン1回の変化（0.2%） */
const STEP_RATIO = 1.002;

const panel = byId('calibration');
const card = byId('calibration-card');
const chip = byId<HTMLButtonElement>('scale-chip');
const chipLabel = byId('scale-chip-label');
const valueLabel = byId('scale-value');
const slider = byId<HTMLInputElement>('scale-slider');
const monitorInch = byId<HTMLInputElement>('monitor-inch');

const clampScale = (pxPerMm: number) => Math.min(MAX_PX_PER_MM, Math.max(MIN_PX_PER_MM, pxPerMm));

export function setScale(pxPerMm: number): void {
  state.pxPerMm = clampScale(pxPerMm);
  state.calibrated = true;
  view.zoomChanged = false;
  render();
}

/** 左上のスケール表示とパネルの数値 */
export function drawScaleLabels(): void {
  const scale = formatScale(state.pxPerMm, state.unit);
  chipLabel.textContent = view.zoomChanged ? 'ズーム変更・再調整' : state.calibrated ? scale : `未調整 · ${scale}`;
  chip.classList.toggle('warn', view.zoomChanged || !state.calibrated);
  chip.setAttribute('aria-expanded', String(view.calibrationOpen));
  valueLabel.textContent = scale;
  slider.value = String(state.pxPerMm);
}

/** 定規：in は 4 インチを 1/8 刻み、mm・cm は 10cm を 1mm 刻み */
function ruler(): { length: number; marks: SafeHtml[] } {
  const ppm = state.pxPerMm;
  const inch = state.unit === 'in';
  const divisions = inch ? 32 : 100; // 目盛りの数
  const stepMm = inch ? MM_PER_INCH / 8 : 1;
  const marks: SafeHtml[] = [];
  for (let i = 0; i <= divisions; i++) {
    const x = i * stepMm * ppm;
    const height = inch ? (i % 8 === 0 ? 16 : i % 4 === 0 ? 11 : i % 2 === 0 ? 8 : 5) : i % 10 === 0 ? 16 : i % 5 === 0 ? 10 : 6;
    marks.push(html`<line x1="${x}" x2="${x}" y1="0" y2="${height}"/>`);
    const labelEvery = inch ? 8 : 10;
    if (i % labelEvery === 0) {
      const label = inch ? i / 8 : state.unit === 'mm' ? i : i / 10;
      marks.push(html`<text x="${x}" y="30" text-anchor="middle">${label}</text>`);
    }
  }
  return { length: divisions * stepMm * ppm, marks };
}

/** カードの規格寸法を、選んだ単位で（規格どおりの桁で） */
function cardSizeText(): string {
  const digits = state.unit === 'mm' ? 2 : 3;
  const per = state.unit === 'mm' ? 1 : state.unit === 'cm' ? 10 : MM_PER_INCH;
  const f = (mm: number) => (mm / per).toFixed(digits);
  return `${f(CARD_SIZE.width)} × ${f(CARD_SIZE.height)} ${state.unit}　·　定規：${state.unit}`;
}

/** ステージ上のカード枠と定規 */
export function drawCalibrationCard(): void {
  const ppm = state.pxPerMm;
  const position = state.calibrationCard ?? { x: 0, y: 0 };
  const { length, marks } = ruler();
  card.style.left = `${position.x}px`;
  card.style.top = `${position.y}px`;
  card.innerHTML = html`
    <div class="card-frame" style="width:${CARD_SIZE.width * ppm}px;height:${CARD_SIZE.height * ppm}px;border-radius:${CARD_SIZE.cornerRadius * ppm}px">
      <p>${cardSizeText()}</p>
      <div class="card-handle" title="ドラッグで大きさを合わせる"><i></i></div>
    </div>
    <svg width="${length}" height="34"><rect x="-14" y="-6" width="${length + 28}" height="44" rx="6" class="ruler-bg"/><line x1="0" x2="${length}" y1="0" y2="0" stroke="currentColor"/><g stroke="currentColor">${marks}</g></svg>`.value;
}

/** カード枠の初期位置（調整パネルと重ならない所）。styles の配置と合わせる */
const CARD_START = {
  wide: { x: 470, y: 96 },
  portrait: { x: 16, y: 80 },
  landscape: { x: 16, y: 72 },
} as const;

/** カード枠の初期位置。画面の外に出ていたら見える位置に戻す */
function placeCardInView(): void {
  const fallback = CARD_START[layout()];
  const current = state.calibrationCard ?? fallback;
  const maxX = innerWidth - 120;
  const maxY = innerHeight - 120;
  state.calibrationCard = { x: Math.min(Math.max(current.x, 0), maxX), y: Math.min(Math.max(current.y, 0), maxY) };
}

export function showCalibration(open: boolean): void {
  view.calibrationOpen = open;
  document.body.classList.toggle('calibrating', open);
  panel.hidden = !open;
  card.hidden = !open;
  if (open) {
    placeCardInView();
    drawCalibrationCard();
  }
  drawScaleLabels();
}

/** カード枠の左端（画面座標）。つまみのドラッグで使う */
export function cardFrameLeft(): number {
  return card.querySelector('.card-frame')?.getBoundingClientRect().left ?? 0;
}

export function moveCard(x: number, y: number): void {
  state.calibrationCard = { x, y };
  card.style.left = `${x}px`;
  card.style.top = `${y}px`;
}

/** つまみの位置（カード枠の左端からの距離 px）からスケールを決める */
export function scaleFromCardWidth(widthPx: number): number {
  return clampScale(widthPx / CARD_SIZE.width);
}

export function initCalibration(): void {
  chip.addEventListener('click', () => showCalibration(!view.calibrationOpen));
  byId('calibration-close').addEventListener('click', () => showCalibration(false));
  byId('calibration-done').addEventListener('click', () => {
    state.calibrated = true;
    view.zoomChanged = false;
    showCalibration(false);
    render();
  });
  slider.addEventListener('input', () => setScale(Number(slider.value)));
  byId('scale-down').addEventListener('click', () => setScale(state.pxPerMm / STEP_RATIO));
  byId('scale-up').addEventListener('click', () => setScale(state.pxPerMm * STEP_RATIO));
  // モニターの対角インチと画面の CSS 解像度から計算する（ズーム100%が前提）
  byId('monitor-calc').addEventListener('click', () => {
    const inch = Number(monitorInch.value);
    if (inch > 0) setScale(Math.hypot(screen.width, screen.height) / (inch * MM_PER_INCH));
  });
}
