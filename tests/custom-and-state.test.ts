import { describe, expect, it } from 'vitest';
import { DEFAULT_CUSTOM_FORM, createCustomItem, shapeFromForm, sizeFromForm } from '../src/core/custom';
import { addToSelection, deleteCustomItem, removeFromSelection, toggleSelection } from '../src/core/selection';
import { MAX_SELECTED, defaultState, migrateLegacy, sanitize } from '../src/core/state';
import { CATALOG } from '../src/data/catalog';

describe('sizeFromForm', () => {
  it('幅 × 高さは単位を mm に直し、縦向き（短いほうが幅）にする', () => {
    expect(sizeFromForm({ ...DEFAULT_CUSTOM_FORM, width: '15', height: '7', unit: 'cm' })).toEqual({ width: 70, height: 150 });
  });
  it('対角と好きな比から寸法を出す', () => {
    const size = sizeFromForm({ ...DEFAULT_CUSTOM_FORM, mode: 'diagonal', diagonalInch: '10', ratio: '4:3' })!;
    expect(size.width).toBeCloseTo(152.4);
    expect(size.height).toBeCloseTo(203.2);
  });
  it('足りない入力は null', () => {
    expect(sizeFromForm({ ...DEFAULT_CUSTOM_FORM, width: '', height: '7' })).toBeNull();
    expect(sizeFromForm({ ...DEFAULT_CUSTOM_FORM, mode: 'diagonal', ratio: '16:' })).toBeNull();
  });
});

describe('shapeFromForm', () => {
  const sized = { ...DEFAULT_CUSTOM_FORM, width: '70', height: '150' };
  it('ベゼルが空なら画面なし。角の丸みは入れた値', () => {
    expect(shapeFromForm({ ...sized, cornerRadius: '8' })).toEqual({ width: 70, height: 150, cornerRadius: 8 });
  });
  it('幅 × 高さは本体。画面はベゼルぶん内側、画面の角は本体の角からベゼルを引いた値', () => {
    expect(shapeFromForm({ ...sized, bezel: '5', cornerRadius: '12' })).toEqual({
      width: 70,
      height: 150,
      cornerRadius: 12,
      bezel: 5,
      screen: { width: 60, height: 140, cornerRadius: 7, source: 'custom' },
    });
  });
  it('対角は画面。本体はベゼルぶん外側', () => {
    const shape = shapeFromForm({ ...DEFAULT_CUSTOM_FORM, mode: 'diagonal', diagonalInch: '10', ratio: '4:3', bezel: '10' });
    if (typeof shape === 'string') throw new Error(shape);
    expect(shape.screen!.width).toBeCloseTo(152.4);
    expect(shape.width).toBeCloseTo(172.4);
  });
  it('ベゼルが太すぎて画面が残らなければ bezel、大きさが足りなければ size', () => {
    expect(shapeFromForm({ ...sized, bezel: '35' })).toBe('bezel');
    expect(shapeFromForm({ ...sized, bezel: '-1' })).toBe('bezel');
    expect(shapeFromForm({ ...sized, width: '' })).toBe('size');
  });
  it('角の丸みは短い辺の半分まで', () => {
    expect(shapeFromForm({ ...sized, cornerRadius: '100' })).toMatchObject({ cornerRadius: 35 });
  });
});

describe('createCustomItem', () => {
  it('名前が空なら「カスタム」、短い名前は文字単位で切る（絵文字を壊さない）', () => {
    const size = { width: 70, height: 150, cornerRadius: 0 };
    expect(createCustomItem({ ...DEFAULT_CUSTOM_FORM, name: '  ' }, size, 'a').name).toBe('カスタム');
    expect(createCustomItem({ ...DEFAULT_CUSTOM_FORM, name: '📱📱📱📱📱📱📱📱📱📱📱📱' }, size, 'b').shortName).toBe('📱'.repeat(10));
  });
});

describe('選択', () => {
  it(`最大 ${MAX_SELECTED} つまで`, () => {
    const state = defaultState();
    for (const item of CATALOG.slice(0, 6)) addToSelection(state, item.id);
    expect(state.selected).toHaveLength(MAX_SELECTED);
  });
  it('基準を外すと、次のものが基準になる。全部外すと基準は無し', () => {
    const state = defaultState();
    addToSelection(state, 'mini7');
    removeFromSelection(state, 'pro11');
    expect(state.baseId).toBe('mini7');
    toggleSelection(state, 'mini7');
    expect(state.selected).toEqual([]);
    expect(state.baseId).toBeNull();
  });
  it('選択中のカスタムを削除すると、選択からも外れる', () => {
    const state = defaultState();
    const item = createCustomItem(DEFAULT_CUSTOM_FORM, { width: 70, height: 150, cornerRadius: 0 }, 'my1');
    state.customItems.push(item);
    addToSelection(state, 'my1');
    deleteCustomItem(state, 'my1');
    expect(state.customItems).toEqual([]);
    expect(state.selected).toEqual(['pro11']);
  });
});

describe('保存データ', () => {
  it('旧形式（jissun-v5）から移行する', () => {
    const state = migrateLegacy({
      ppm: 4.2,
      cal: true,
      sel: ['pro11', 'my1'],
      base: 'my1',
      unit: 'cm',
      ox: 300,
      oy: 700,
      auto: false,
      my: [{ id: 'my1', n: '今のスマホ', k: '今のスマホ', w: 71.5, h: 149.6 }],
      flt: 'my',
      f: { m: 'dg', d: '6.1', r: '19.5:9' },
    });
    expect(state).toMatchObject({ pxPerMm: 4.2, calibrated: true, baseId: 'my1', unit: 'cm', origin: { x: 300, y: 700 }, autoCenter: false, filter: 'custom' });
    expect(state.customItems[0]).toMatchObject({ id: 'my1', name: '今のスマホ', group: 'custom', width: 71.5 });
    expect(state.customForm).toMatchObject({ mode: 'diagonal', diagonalInch: '6.1', ratio: '19.5:9' });
  });
  it('もう無い id・重複・不正な値を取り除く', () => {
    const state = sanitize({ ...defaultState(), selected: ['pro11', 'pro11', 'gone'], baseId: 'gone', unit: 'px' as never, positions: { gone: { x: 1, y: 1 } } });
    expect(state.selected).toEqual(['pro11']);
    expect(state.baseId).toBe('pro11');
    expect(state.unit).toBe('mm');
    expect(state.positions).toEqual({});
  });
});

describe('データ', () => {
  it('寸法図の値があるのは Pro 11・Air 11・Air 13 で、ベゼルは上下左右ほぼ同じ', () => {
    const fromDrawing = CATALOG.filter((item) => item.screen?.source === 'drawing').map((item) => item.id);
    expect(fromDrawing).toEqual(['pro11', 'air13', 'air11']);
    for (const id of fromDrawing) {
      const item = CATALOG.find((i) => i.id === id)!;
      expect((item.width - item.screen!.width) / 2).toBeCloseTo((item.height - item.screen!.height) / 2, 1);
    }
  });
  it('id が重複していない', () => {
    const ids = CATALOG.map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
