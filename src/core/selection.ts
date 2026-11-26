/** 選択・基準・回転の操作（状態を書き換えるだけ。描き直しは呼び出し側） */

import { MAX_SELECTED, type AppState } from './state';

export function canAddMore(state: AppState): boolean {
  return state.selected.length < MAX_SELECTED;
}

export function addToSelection(state: AppState, id: string): boolean {
  if (!canAddMore(state) || state.selected.includes(id)) return false;
  state.selected.push(id);
  // 新しく選んだものは、左下をそろえた位置に置く
  state.positions[id] = { x: 0, y: 0 };
  state.baseId ??= id;
  if (state.selected.length === 1) state.autoCenter = true;
  return true;
}

export function removeFromSelection(state: AppState, id: string): void {
  state.selected = state.selected.filter((selectedId) => selectedId !== id);
  if (state.baseId === id) state.baseId = state.selected[0] ?? null;
  delete state.positions[id];
  delete state.rotated[id];
}

export function toggleSelection(state: AppState, id: string): void {
  if (state.selected.includes(id)) removeFromSelection(state, id);
  else addToSelection(state, id);
}

export function toggleRotation(state: AppState, id: string): void {
  state.rotated[id] = !state.rotated[id];
}

export function deleteCustomItem(state: AppState, id: string): void {
  state.customItems = state.customItems.filter((item) => item.id !== id);
  if (state.selected.includes(id)) removeFromSelection(state, id);
}
