/**
 * 画面上の配置の計算（DOM に触らない純粋な関数だけ）。
 * 座標はすべてステージ上の px。各端末は「左下の角」を基準に置く。
 */

export interface Point {
  x: number;
  y: number;
}

export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** 配置する前の端末：大きさと、原点から見た左下の角の位置（px） */
export interface PlacementInput {
  id: string;
  width: number;
  height: number;
  offset: Point;
}

export interface Placement extends Rect {
  id: string;
  /** ほかの端末と重なっているか */
  overlaps: boolean;
}

/** ステージのうち、UI に隠れない範囲 */
export interface VisibleArea {
  centerX: number;
  centerY: number;
  left: number;
  bottom: number;
}

export function rectsOverlap(a: Rect, b: Rect): boolean {
  // 辺が接しているだけ（1px 未満の重なり）は重なりとみなさない
  return a.left < b.left + b.width - 1 && b.left < a.left + a.width - 1 && a.top < b.top + b.height - 1 && b.top < a.top + a.height - 1;
}

/** 原点の位置から、各端末の画面上の矩形を出す */
export function computePlacements(inputs: readonly PlacementInput[], origin: Point): Placement[] {
  const placements = inputs.map((input) => ({
    id: input.id,
    left: Math.round(origin.x + input.offset.x),
    top: Math.round(origin.y + input.offset.y - input.height),
    width: input.width,
    height: input.height,
    overlaps: false,
  }));
  for (const p of placements) {
    p.overlaps = placements.some((other) => other !== p && rectsOverlap(p, other));
  }
  return placements;
}

/**
 * 全体の外枠が見える範囲の中央に来るような原点を返す。
 * 大きすぎてはみ出すときは、そろえた左下の角が見えるように寄せる。
 */
export function centeredOrigin(inputs: readonly PlacementInput[], area: VisibleArea): Point {
  if (inputs.length === 0) return { x: area.centerX, y: area.centerY };
  const left = Math.min(...inputs.map((i) => i.offset.x));
  const right = Math.max(...inputs.map((i) => i.offset.x + i.width));
  const top = Math.min(...inputs.map((i) => i.offset.y - i.height));
  const bottom = Math.max(...inputs.map((i) => i.offset.y));
  return {
    x: Math.max(area.left, area.centerX - (right - left) / 2) - left,
    y: Math.min(area.bottom, area.centerY + (bottom - top) / 2) - bottom,
  };
}

export type LineStyle = 'fill' | 'solid' | 'dashed' | 'dotted';
const OUTLINE_STYLES: readonly LineStyle[] = ['solid', 'dashed', 'dotted'];

/**
 * 表示の線種を決める。基準と、何とも重なっていないものは塗り。
 * 重なっているものは、選んだ順に実線・破線・点線（番号と線種の対応は固定）。
 */
export function lineStyles(selected: readonly string[], baseId: string | null, placements: readonly Placement[]): Record<string, LineStyle> {
  const styles: Record<string, LineStyle> = {};
  let outlineIndex = 0;
  for (const id of selected) {
    if (id === baseId) {
      styles[id] = 'fill';
      continue;
    }
    const overlaps = placements.find((p) => p.id === id)?.overlaps ?? false;
    styles[id] = overlaps ? (OUTLINE_STYLES[outlineIndex] ?? 'dotted') : 'fill';
    outlineIndex++;
  }
  return styles;
}

/** ポインタの下にある端末のうち、いちばん小さいもの（内側にあるものを優先してつかめるように） */
export function hitTest(placements: readonly Placement[], point: Point): Placement | null {
  let best: Placement | null = null;
  for (const p of placements) {
    const inside = point.x >= p.left && point.x <= p.left + p.width && point.y >= p.top && point.y <= p.top + p.height;
    if (inside && (!best || p.width * p.height < best.width * best.height)) best = p;
  }
  return best;
}

export interface SnapResult {
  left: number;
  bottom: number;
  /** 吸着したときのガイド線の位置（無ければ null） */
  guideX: number | null;
  guideY: number | null;
}

/** 動かしている端末の辺を、ほかの端末の辺に threshold px 以内なら合わせる */
export function snapToEdges(moving: { left: number; bottom: number; width: number; height: number }, others: readonly Rect[], threshold: number): SnapResult {
  let { left, bottom } = moving;
  let guideX: number | null = null;
  let guideY: number | null = null;
  let bestX = threshold;
  let bestY = threshold;
  for (const other of others) {
    for (const edge of [other.left, other.left + other.width]) {
      // 自分の左辺・右辺のどちらかを合わせる
      for (const ownOffset of [0, moving.width]) {
        const distance = Math.abs(edge - (moving.left + ownOffset));
        if (distance < bestX) {
          bestX = distance;
          left = edge - ownOffset;
          guideX = edge;
        }
      }
    }
    for (const edge of [other.top, other.top + other.height]) {
      // 自分の上辺・下辺のどちらかを合わせる
      for (const ownOffset of [-moving.height, 0]) {
        const distance = Math.abs(edge - (moving.bottom + ownOffset));
        if (distance < bestY) {
          bestY = distance;
          bottom = edge - ownOffset;
          guideY = edge;
        }
      }
    }
  }
  return { left, bottom, guideX, guideY };
}

/** 中央の表示が重ならないよう、近いものは下へずらした中心位置を返す */
export function stackLabelCenters(centers: readonly Point[], boxWidth: number, boxHeight: number): Point[] {
  const placed: Point[] = [];
  for (const center of centers) {
    let y = center.y;
    for (let tries = 0; tries < 8; tries++) {
      const hit = placed.find((p) => Math.abs(p.x - center.x) < boxWidth && Math.abs(p.y - y) < boxHeight);
      if (!hit) break;
      y = hit.y + boxHeight;
    }
    placed.push({ x: center.x, y });
  }
  return placed;
}
