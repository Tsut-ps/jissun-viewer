/** ステージ：方眼・端末の形・寸法線・中央の名前と大きさ・吸着ガイド */

import { getItem, onRender, render, selectionNumber, state, view } from '../app';
import { lineStyles, stackLabelCenters, type LineStyle, type Placement, type Rect } from '../core/geometry';
import { toggleRotation } from '../core/selection';
import { formatAreaChange, formatDiagonal, formatLengthWithUnit, formatSignedLength, formatSize, gridSpacingMm } from '../core/units';
import { drawChips } from './bar';
import { drawCalibrationCard } from './calibration';
import { byId, html, replaceContent, type SafeHtml } from './dom';
import { comparedSize, currentPlacements, screenSize } from './placement';
import { drawTitleBar } from './title-bar';

const stage = byId('stage');
const shapesLayer = byId('shapes');
const labelsLayer = byId('labels');
const guidesLayer = byId('guides');

/** 中央の表示の大きさの目安（重なり判定用, px）。4行目（差やベゼル）があると高くなる */
const LABEL_BOX = { width: 270, height: 78, heightWithExtra: 96 };

/** 位置だけ動かすときに使う、描いた要素の控え */
let shapeElements = new Map<string, HTMLElement>();
let labelElements = new Map<string, { element: HTMLElement; dx: number; dy: number }>();
/** 重なり方。変わったら線種が変わるので描き直す */
let overlapSignature = '';
const signatureOf = (placements: readonly Placement[]) => placements.map((p) => (p.overlaps ? 1 : 0)).join('');

function updateGrid(): void {
  const { minor, major } = gridSpacingMm(state.unit);
  const minorPx = minor * state.pxPerMm;
  const majorPx = major * state.pxPerMm;
  stage.style.backgroundSize = `${majorPx}px ${majorPx}px, ${majorPx}px ${majorPx}px, ${minorPx}px ${minorPx}px, ${minorPx}px ${minorPx}px`;
  updateGridPosition();
}

/** 方眼の線を、全体の左下（原点）にそろえる */
function updateGridPosition(): void {
  const origin = state.origin ?? { x: 0, y: 0 };
  stage.style.backgroundPosition = `${Math.round(origin.x)}px ${Math.round(origin.y)}px`;
}

function shapeHtml(placement: Placement, style: LineStyle): SafeHtml {
  const item = getItem(placement.id);
  const ppm = state.pxPerMm;
  const unit = state.unit;
  const screenOnly = state.part === 'screen' && item.screen;
  const radius = (screenOnly ? item.screen!.cornerRadius : item.cornerRadius) * ppm;
  const box = `left:${placement.left}px;top:${placement.top}px;width:${placement.width}px;height:${placement.height}px`;

  if (style !== 'fill') {
    return html`<div class="shape" data-id="${placement.id}" style="${box}"><div class="outline ${style}" style="border-radius:${radius}px"></div></div>`;
  }

  let body: SafeHtml;
  if (screenOnly) {
    body = html`<div class="screen" style="inset:0;border-radius:${radius}px"></div>`;
  } else if (item.screen) {
    const [sw, sh] = screenSize(placement.id, item)!;
    const insetX = (placement.width - sw * ppm) / 2;
    const insetY = (placement.height - sh * ppm) / 2;
    body = html`<div class="body" style="border-radius:${radius}px"></div><div class="screen" style="left:${insetX}px;top:${insetY}px;width:${sw * ppm}px;height:${sh * ppm}px;border-radius:${item.screen.cornerRadius * ppm}px"></div>`;
  } else {
    body = html`<div class="body paper" style="border-radius:${radius}px"></div>`;
  }

  // 寸法線は、基準と、何とも重なっていないものだけ（重なると線が混み合うため）
  const showDimensions = placement.id === state.baseId || !placement.overlaps;
  const widthMm = placement.width / ppm;
  const heightMm = placement.height / ppm;
  const dimensions = showDimensions
    ? html`<div class="dim h n"><span>${formatLengthWithUnit(widthMm, unit)}</span></div><div class="dim v n"><span>${formatLengthWithUnit(heightMm, unit)}</span></div>`
    : null;

  return html`<div class="shape" data-id="${placement.id}" style="${box}">${body}${dimensions}</div>`;
}

/** 中央の表示の4行目：2つ以上なら基準との差、1つだけならベゼル */
function labelExtra(id: string): SafeHtml | null {
  const unit = state.unit;
  if (state.selected.length > 1) {
    if (id === state.baseId) return html`<span class="label-diff">基準</span>`;
    if (!state.baseId) return null;
    const [w, h] = comparedSize(id);
    const [bw, bh] = comparedSize(state.baseId);
    const areaChange = ((w * h) / (bw * bh)) * 100 - 100;
    return html`<span class="label-diff">幅 ${formatSignedLength(w - bw, unit)} · 高さ ${formatSignedLength(h - bh, unit)} · 面積 ${formatAreaChange(areaChange)}</span>`;
  }
  const item = getItem(id);
  if (state.part === 'body' && item.bezel != null) return html`<span class="label-sub">ベゼル ${formatLengthWithUnit(item.bezel, unit)}</span>`;
  return null;
}

/** 中央の表示：番号と名前 → 対角（大きく） → 寸法 →（差 または ベゼル） */
function labelHtml(placement: Placement, center: { x: number; y: number }, numbered: boolean): SafeHtml {
  const item = getItem(placement.id);
  const unit = state.unit;
  const screen = screenSize(placement.id, item);
  const [w, h] = screen ?? [placement.width / state.pxPerMm, placement.height / state.pxPerMm];
  const sizeText = screen ? `画面 ${formatSize(w, h, unit)}` : formatSize(w, h, unit);
  const dx = center.x - placement.left;
  const dy = center.y - placement.top;
  return html`<div class="label n" data-id="${placement.id}" data-dx="${dx}" data-dy="${dy}" style="left:${center.x}px;top:${center.y}px">
    <div class="label-title">${numbered ? html`<span class="num">${selectionNumber(placement.id)}</span>` : null}<span>${item.name}</span>${item.note ? html`<span class="label-sub">${item.note}</span>` : null}</div>
    <b>${formatDiagonal(Math.hypot(w, h), unit)}</b>
    <span class="label-sub">${sizeText}</span>
    ${labelExtra(placement.id)}
  </div>`;
}

/** すべて描き直す */
export function drawStage(): void {
  const placements = currentPlacements();
  const styles = lineStyles(state.selected, state.baseId, placements);
  view.placements = placements;
  view.styles = styles;
  overlapSignature = signatureOf(placements);
  updateGrid();

  const numbered = state.selected.length > 1;
  const box = { width: LABEL_BOX.width, height: numbered ? LABEL_BOX.heightWithExtra : LABEL_BOX.height };
  const centers = stackLabelCenters(
    placements.map((p) => ({ x: p.left + p.width / 2, y: p.top + p.height / 2 })),
    box.width,
    box.height,
  );
  replaceContent(shapesLayer, html`${placements.map((p) => shapeHtml(p, styles[p.id] ?? 'fill'))}`);
  replaceContent(labelsLayer, html`${placements.map((p, i) => labelHtml(p, centers[i]!, numbered))}`);

  shapeElements = new Map([...shapesLayer.children].map((el) => [(el as HTMLElement).dataset.id!, el as HTMLElement]));
  labelElements = new Map(
    [...labelsLayer.children].map((el) => {
      const element = el as HTMLElement;
      return [element.dataset.id!, { element, dx: Number(element.dataset.dx), dy: Number(element.dataset.dy) }];
    }),
  );

  if (view.calibrationOpen) drawCalibrationCard();
  drawTitleBar();
  drawChips();
}

/** ドラッグ中など、位置だけを更新する（重なり方が変わったら描き直す） */
export function updatePositions(): void {
  const placements = currentPlacements();
  if (signatureOf(placements) !== overlapSignature) {
    drawStage();
    return;
  }
  view.placements = placements;
  for (const p of placements) {
    const shape = shapeElements.get(p.id);
    if (shape) {
      shape.style.left = `${p.left}px`;
      shape.style.top = `${p.top}px`;
    }
    const label = labelElements.get(p.id);
    if (label) {
      label.element.style.left = `${p.left + label.dx}px`;
      label.element.style.top = `${p.top + label.dy}px`;
    }
  }
  updateGridPosition();
}

/* ---------- 縦横の切り替え（アニメーション） ---------- */

const ROTATE_MS = 280;
const EASING = 'cubic-bezier(0.2, 0.7, 0.2, 1)';
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

const centerOf = (rect: Rect) => ({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });

/**
 * 端末の縦横を切り替える。
 * 回す端末は、元の位置から90°回りながら新しい位置へ移る（縦→横は時計回り、横→縦は反時計回り）。
 * 中央へそろえ直して他の端末の位置が変わったときは、それも滑らかに動かす。
 * 寸法線と中央の表示は、文字が横倒しにならないよう、回り終わってから出す。
 */
export function rotateItem(id: string): void {
  const before = new Map(view.placements.map((p) => [p.id, p]));
  toggleRotation(state, id);
  render();
  if (reducedMotion.matches) return;

  for (const after of view.placements) {
    const old = before.get(after.id);
    const shape = shapeElements.get(after.id);
    if (!old || !shape) continue;
    const from = centerOf(old);
    const to = centerOf(after);
    const move = `translate(${from.x - to.x}px, ${from.y - to.y}px)`;

    if (after.id !== id) {
      if (move !== 'translate(0px, 0px)') shape.animate([{ transform: move }, { transform: 'none' }], { duration: ROTATE_MS, easing: EASING });
      continue;
    }
    const turnedClockwise = after.width > after.height;
    const startAngle = turnedClockwise ? -90 : 90;
    shape.animate([{ transform: `${move} rotate(${startAngle}deg)` }, { transform: 'none' }], { duration: ROTATE_MS, easing: EASING });
    const fadeIn = { duration: ROTATE_MS + 160, easing: 'ease-out' };
    const hiddenUntilTurned = [{ opacity: 0 }, { opacity: 0, offset: ROTATE_MS / fadeIn.duration }, { opacity: 1 }];
    for (const dim of shape.querySelectorAll('.dim')) dim.animate(hiddenUntilTurned, fadeIn);
    labelElements.get(id)?.element.animate(hiddenUntilTurned, fadeIn);
  }
}

export function setGuides(x: number | null, y: number | null): void {
  guidesLayer.innerHTML = html`${x != null ? html`<div class="guide v" style="left:${x}px"></div>` : null}${y != null ? html`<div class="guide h" style="top:${y}px"></div>` : null}`.value;
}

export function initStage(): void {
  onRender(drawStage);
}
