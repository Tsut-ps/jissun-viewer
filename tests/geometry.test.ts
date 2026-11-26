import { describe, expect, it } from 'vitest';
import { centeredOrigin, computePlacements, hitTest, lineStyles, snapToEdges, stackLabelCenters, type PlacementInput } from '../src/core/geometry';

const big: PlacementInput = { id: 'big', width: 200, height: 300, offset: { x: 0, y: 0 } };
const small: PlacementInput = { id: 'small', width: 100, height: 150, offset: { x: 0, y: 0 } };
const away: PlacementInput = { id: 'away', width: 100, height: 150, offset: { x: 500, y: 0 } };

describe('computePlacements', () => {
  it('左下の角を原点にそろえて置く', () => {
    const [b, s] = computePlacements([big, small], { x: 100, y: 800 });
    expect(b).toMatchObject({ left: 100, top: 500, width: 200, height: 300 });
    expect(s).toMatchObject({ left: 100, top: 650 });
  });
  it('重なりを判定する（離れていれば重ならない）', () => {
    const [b, s, a] = computePlacements([big, small, away], { x: 0, y: 1000 });
    expect(b!.overlaps).toBe(true);
    expect(s!.overlaps).toBe(true);
    expect(a!.overlaps).toBe(false);
  });
  it('辺が接しているだけなら重なりとみなさない', () => {
    const touching = { ...small, id: 'touching', offset: { x: 200, y: 0 } };
    const [b, t] = computePlacements([big, touching], { x: 0, y: 1000 });
    expect(b!.overlaps).toBe(false);
    expect(t!.overlaps).toBe(false);
  });
});

describe('centeredOrigin', () => {
  const area = { centerX: 500, centerY: 400, left: 100, bottom: 800 };
  it('外枠が中央に来る', () => {
    expect(centeredOrigin([big], area)).toEqual({ x: 400, y: 550 });
  });
  it('はみ出すときは左下の角が見える位置に寄せる', () => {
    const huge = { ...big, width: 2000, height: 2000 };
    expect(centeredOrigin([huge], area)).toEqual({ x: 100, y: 800 });
  });
  it('何も無ければ中央', () => {
    expect(centeredOrigin([], area)).toEqual({ x: 500, y: 400 });
  });
});

describe('lineStyles', () => {
  it('基準と重なっていないものは塗り、重なるものは選んだ順に線種', () => {
    const placements = computePlacements([big, small, away], { x: 0, y: 1000 });
    expect(lineStyles(['big', 'small', 'away'], 'big', placements)).toEqual({ big: 'fill', small: 'solid', away: 'fill' });
  });
  it('番号と線種の対応は、離れているものがあってもずれない', () => {
    const second = { ...small, id: 'second' };
    const placements = computePlacements([big, away, second], { x: 0, y: 1000 });
    expect(lineStyles(['big', 'away', 'second'], 'big', placements).second).toBe('dashed');
  });
});

describe('hitTest', () => {
  it('重なっているときは小さい（内側の）ほうを選ぶ', () => {
    const placements = computePlacements([big, small], { x: 0, y: 1000 });
    expect(hitTest(placements, { x: 50, y: 950 })?.id).toBe('small');
    expect(hitTest(placements, { x: 150, y: 750 })?.id).toBe('big');
    expect(hitTest(placements, { x: 900, y: 10 })).toBeNull();
  });
});

describe('snapToEdges', () => {
  const other = { left: 100, top: 100, width: 200, height: 300 };
  it('近い辺に合わせ、ガイド線の位置を返す', () => {
    const result = snapToEdges({ left: 305, bottom: 396, width: 50, height: 80 }, [other], 8);
    expect(result).toEqual({ left: 300, bottom: 400, guideX: 300, guideY: 400 });
  });
  it('離れていれば動かさない', () => {
    const result = snapToEdges({ left: 500, bottom: 700, width: 50, height: 80 }, [other], 8);
    expect(result).toEqual({ left: 500, bottom: 700, guideX: null, guideY: null });
  });
  it('上辺どうしも合わせる', () => {
    const result = snapToEdges({ left: 500, bottom: 183, width: 50, height: 80 }, [other], 8);
    expect(result.bottom).toBe(180);
    expect(result.guideY).toBe(100);
  });
});

describe('stackLabelCenters', () => {
  it('中心が近い表示は下へずらす', () => {
    const centers = stackLabelCenters([{ x: 100, y: 100 }, { x: 110, y: 120 }, { x: 900, y: 100 }], 260, 74);
    expect(centers).toEqual([{ x: 100, y: 100 }, { x: 110, y: 174 }, { x: 900, y: 100 }]);
  });
});
