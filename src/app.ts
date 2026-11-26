/**
 * アプリ全体で共有する状態と、描き直しの仕組み。
 * - state: 保存する状態（core/state.ts）
 * - view: 保存しない、画面の一時的な状態
 * - render(): 状態を変えたら呼ぶ。登録された描画を順に実行し、少し後で保存する
 */

import type { Placement, LineStyle } from './core/geometry';
import { loadState, saveState, findItem } from './core/state';

const loaded = loadState();

export const state = loaded.state;

export const view = {
  /** 保存時とブラウザのズームが違う（スケールを合わせ直す必要がある） */
  zoomChanged: loaded.zoomChanged,
  sheetOpen: false,
  calibrationOpen: false,
  uiHidden: false,
  /** 左上の「寸法の出典」（ⓘ）を開いているか */
  sourceNoteOpen: false,
  /** シートを開いたときに、キャンバスを右へずらした量（px） */
  canvasShift: 0,
  /** 最後に描いたときの配置と線種（当たり判定・比較表で使う） */
  placements: [] as Placement[],
  styles: {} as Record<string, LineStyle>,
};

export const getItem = (id: string) => {
  const item = findItem(state, id);
  if (!item) throw new Error(`unknown item: ${id}`);
  return item;
};

/** 選んだ順の番号（1から） */
export const selectionNumber = (id: string) => state.selected.indexOf(id) + 1;

/* ---------- 描き直し ---------- */

const renderers: Array<() => void> = [];

export function onRender(renderer: () => void): void {
  renderers.push(renderer);
}

export function render(): void {
  for (const renderer of renderers) renderer();
  scheduleSave();
}

/* ---------- 保存（連続した変更はまとめて1回） ---------- */

let saveTimer: number | undefined;

export function scheduleSave(): void {
  clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => saveState(state), 300);
}

export function saveNow(): void {
  clearTimeout(saveTimer);
  saveState(state);
}
