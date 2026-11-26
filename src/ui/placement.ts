/** 状態から、いまの画面での配置を出す（core/geometry の計算を状態につなぐ） */

import { getItem, state, view } from '../app';
import type { Item } from '../data/catalog';
import { centeredOrigin, computePlacements, type Placement, type PlacementInput, type VisibleArea } from '../core/geometry';

/**
 * 画面の配置。styles/responsive.css のメディアクエリと同じ条件。
 * - wide: PC。左にボタンの列、左上にタイトル、下にチップ
 * - portrait: スマホ縦。上はスケールの1段、下にボタンの段とチップの段
 * - landscape: スマホ横。上はスケールの1段、下の1段にボタンとチップ
 */
export type Layout = 'wide' | 'portrait' | 'landscape';

const PORTRAIT = matchMedia('(max-width: 640px)');
const LANDSCAPE = matchMedia('(min-width: 641px) and (max-height: 500px)');

export function layout(): Layout {
  if (PORTRAIT.matches) return 'portrait';
  if (LANDSCAPE.matches) return 'landscape';
  return 'wide';
}

/** UI に隠れる四辺の幅（px）。styles の配置と合わせる */
const UI_INSETS: Record<Layout, { left: number; right: number; top: number; bottom: number }> = {
  wide: { left: 104, right: 24, top: 72, bottom: 92 },
  portrait: { left: 16, right: 16, top: 72, bottom: 148 },
  landscape: { left: 16, right: 16, top: 64, bottom: 76 },
};

/** 端末ごとの縦横を反映した寸法（mm） */
export function oriented(id: string, width: number, height: number): [number, number] {
  return state.rotated[id] ? [height, width] : [width, height];
}

/** 比べる部分（本体／画面）の寸法（mm）。画面が無いものは全体 */
export function comparedSize(id: string): [number, number] {
  const item = getItem(id);
  const screen = state.part === 'screen' ? item.screen : undefined;
  return oriented(id, screen?.width ?? item.width, screen?.height ?? item.height);
}

/** 画面の寸法（mm）。画面が無いものは null */
export function screenSize(id: string, item: Item): [number, number] | null {
  return item.screen ? oriented(id, item.screen.width, item.screen.height) : null;
}

/** 基準を一番下に描くための順番 */
export function drawingOrder(): string[] {
  const { selected, baseId } = state;
  return baseId ? [baseId, ...selected.filter((id) => id !== baseId)] : [];
}

/** ステージのうち、ボタンの列・上のタイトル・下のバーに隠れない範囲 */
export function visibleArea(): VisibleArea {
  const width = innerWidth;
  const height = innerHeight;
  const { left, right, top, bottom } = UI_INSETS[layout()];
  return { centerX: (left + width - right) / 2, centerY: top + (height - top - bottom) / 2, left, bottom: height - bottom };
}

function placementInputs(): PlacementInput[] {
  const ppm = state.pxPerMm;
  return drawingOrder().map((id) => {
    const [width, height] = comparedSize(id);
    const position = state.positions[id] ?? { x: 0, y: 0 };
    return { id, width: width * ppm, height: height * ppm, offset: { x: position.x * ppm, y: position.y * ppm } };
  });
}

/** いまの配置。自動で中央に置く間は、原点をここで置き直す */
export function currentPlacements(): Placement[] {
  const inputs = placementInputs();
  if (state.autoCenter || !state.origin) state.origin = centeredOrigin(inputs, visibleArea());
  return computePlacements(inputs, state.origin);
}

/** 画面上の点（clientX/Y）をステージの座標に直す（シートで右へずらした分を戻す） */
export function toStagePoint(clientX: number, clientY: number) {
  return { x: clientX - view.canvasShift, y: clientY };
}
