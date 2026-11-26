/**
 * ステージ上のマウス・タッチ操作。
 * - 端末をドラッグ：その1台だけ動かす（ほかの端末の辺に吸着）
 * - 空白・中ボタン・Space＋ドラッグ：全体を動かす
 * - ホイール／トラックパッド：全体を動かす
 * - 動かさずに2回押す：端末なら縦横を切り替え、空白なら中央へ
 * - スケール調整のカード枠：枠をドラッグで移動、右端のつまみで大きさ
 */

import { render, state, view } from '../app';
import { hitTest, snapToEdges } from '../core/geometry';
import { cardFrameLeft, moveCard, scaleFromCardWidth } from '../ui/calibration';
import { centerAll } from '../ui/chrome';
import { byId } from '../ui/dom';
import { toStagePoint } from '../ui/placement';
import { rotateItem, setGuides, updatePositions } from '../ui/stage';
import { isSpaceHeld } from './keyboard';

/** 吸着する距離（px） */
const SNAP_DISTANCE = 8;
/** これ未満の動きは「押しただけ」とみなす（px） */
const CLICK_TOLERANCE = 3;
/** 2回押しとみなす間隔（ms） */
const DOUBLE_TAP_MS = 380;
/** ホイールの deltaMode が「行」のときの1行の高さ（px） */
const LINE_HEIGHT_PX = 16;

const stage = byId('stage');

type Drag =
  | { kind: 'item'; id: string; startX: number; startY: number; startPosition: { x: number; y: number }; moved: boolean }
  | { kind: 'pan'; startX: number; startY: number; startOrigin: { x: number; y: number }; moved: boolean }
  | { kind: 'card'; offsetX: number; offsetY: number }
  | { kind: 'handle'; frameLeft: number };

let drag: Drag | null = null;
let lastTap: { id: string | null; time: number } | null = null;

/* ---------- 描き直しは1フレームに1回 ---------- */

let frameRequested = false;
let fullRenderRequested = false;

/** full = true なら全部描き直す。false なら位置だけ */
function requestFrame(full: boolean): void {
  fullRenderRequested ||= full;
  if (frameRequested) return;
  frameRequested = true;
  requestAnimationFrame(() => {
    frameRequested = false;
    if (fullRenderRequested) render();
    else updatePositions();
    fullRenderRequested = false;
  });
}

const distanceFromStart = (event: PointerEvent, d: { startX: number; startY: number }) => Math.hypot(event.clientX - d.startX, event.clientY - d.startY);

/* ---------- 押した ---------- */

function startDrag(event: PointerEvent): Drag {
  const target = event.target instanceof Element ? event.target : null;
  const isLeft = event.button === 0;

  if (isLeft && target?.closest('.card-handle')) return { kind: 'handle', frameLeft: cardFrameLeft() };
  if (isLeft && target?.closest('#calibration-card')) {
    const card = state.calibrationCard ?? { x: 0, y: 0 };
    return { kind: 'card', offsetX: event.clientX - card.x, offsetY: event.clientY - card.y };
  }

  const item = isLeft && !isSpaceHeld() ? hitTest(view.placements, toStagePoint(event.clientX, event.clientY)) : null;
  const start = { startX: event.clientX, startY: event.clientY, moved: false };
  if (item) return { kind: 'item', id: item.id, startPosition: { ...(state.positions[item.id] ?? { x: 0, y: 0 }) }, ...start };
  return { kind: 'pan', startOrigin: { ...(state.origin ?? { x: 0, y: 0 }) }, ...start };
}

/* ---------- 動かした ---------- */

function moveItem(event: PointerEvent, d: Extract<Drag, { kind: 'item' }>): void {
  const me = view.placements.find((p) => p.id === d.id);
  if (!me || !state.origin) return;
  const ppm = state.pxPerMm;
  const origin = state.origin;
  state.autoCenter = false;

  const snapped = snapToEdges(
    {
      left: origin.x + d.startPosition.x * ppm + (event.clientX - d.startX),
      bottom: origin.y + d.startPosition.y * ppm + (event.clientY - d.startY),
      width: me.width,
      height: me.height,
    },
    view.placements.filter((p) => p.id !== d.id),
    SNAP_DISTANCE,
  );
  state.positions[d.id] = { x: (snapped.left - origin.x) / ppm, y: (snapped.bottom - origin.y) / ppm };
  setGuides(snapped.guideX, snapped.guideY);
  requestFrame(false);
}

function onPointerMove(event: PointerEvent): void {
  if (!drag) {
    const overItem = !isSpaceHeld() && hitTest(view.placements, toStagePoint(event.clientX, event.clientY));
    stage.style.cursor = overItem ? 'move' : 'grab';
    return;
  }
  switch (drag.kind) {
    case 'handle':
      state.pxPerMm = scaleFromCardWidth(event.clientX - drag.frameLeft);
      state.calibrated = true;
      view.zoomChanged = false;
      requestFrame(true);
      break;
    case 'card':
      moveCard(event.clientX - drag.offsetX, event.clientY - drag.offsetY);
      break;
    case 'item':
      drag.moved ||= distanceFromStart(event, drag) >= CLICK_TOLERANCE;
      if (drag.moved) moveItem(event, drag);
      break;
    case 'pan':
      drag.moved ||= distanceFromStart(event, drag) >= CLICK_TOLERANCE;
      if (!drag.moved) break;
      state.origin = { x: drag.startOrigin.x + event.clientX - drag.startX, y: drag.startOrigin.y + event.clientY - drag.startY };
      state.autoCenter = false;
      requestFrame(false);
      break;
  }
}

/* ---------- 離した ---------- */

/** 動かさずに押したとき。2回目なら、端末は縦横の切り替え、空白は中央へ */
function onTap(id: string | null): void {
  const now = performance.now();
  if (lastTap && lastTap.id === id && now - lastTap.time < DOUBLE_TAP_MS) {
    lastTap = null;
    if (id) {
      rotateItem(id);
    } else {
      centerAll();
    }
    return;
  }
  lastTap = { id, time: now };
}

function endDrag(): void {
  if (!drag) return;
  const finished = drag;
  drag = null;
  stage.classList.remove('dragging');
  setGuides(null, null);

  if (finished.kind === 'item' || finished.kind === 'pan') {
    if (!finished.moved) return onTap(finished.kind === 'item' ? finished.id : null);
    // 一度でも端末を動かせたら、操作のヒントは消す
    if (finished.kind === 'item') state.hintDismissed = true;
  }
  render();
}

/* ---------- ホイール ---------- */

function onWheel(event: WheelEvent): void {
  event.preventDefault();
  // Ctrl＋ホイール（ピンチ）はページの拡大になり実寸が崩れるので、何もしない
  if (event.ctrlKey || !state.origin) return;
  const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? LINE_HEIGHT_PX : event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? innerHeight : 1;
  const dx = (event.shiftKey ? event.deltaY : event.deltaX) * unit;
  const dy = (event.shiftKey ? 0 : event.deltaY) * unit;
  state.origin = { x: state.origin.x - dx, y: state.origin.y - dy };
  state.autoCenter = false;
  requestFrame(false);
}

export function initPointer(): void {
  stage.addEventListener('pointerdown', (event) => {
    // 2本目の指や右クリックは扱わない
    if (!event.isPrimary || event.button === 2) return;
    event.preventDefault();
    drag = startDrag(event);
    try {
      stage.setPointerCapture(event.pointerId);
    } catch {
      // 取れなくてもドラッグは続けられる
    }
    stage.classList.add('dragging');
  });
  stage.addEventListener('pointermove', onPointerMove);
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);
  stage.addEventListener('lostpointercapture', endDrag);
  stage.addEventListener('dragstart', (event) => event.preventDefault());
  // 中ボタンの自動スクロールを止める
  stage.addEventListener('auxclick', (event) => {
    if (event.button === 1) event.preventDefault();
  });
  stage.addEventListener('wheel', onWheel, { passive: false });
}
