/**
 * キー操作。ボタンや入力欄にフォーカスがあるときは、そちらの操作を優先する。
 * - 矢印：全体を 1mm（Shift で 10mm）動かす
 * - Space を押しながらドラッグ：全体を動かす
 * - C：中央へ / H：UI を隠す・戻す / Esc：シートとスケール調整を閉じる
 */

import { render, state, view } from '../app';
import { showCalibration } from '../ui/calibration';
import { centerAll, setUiHidden } from '../ui/chrome';
import { setSheetOpen } from '../ui/sheet';

let spaceHeld = false;

export const isSpaceHeld = () => spaceHeld;

/** ショートカットを受け付けてよいか（フォーカスが本文やステージにあるときだけ） */
function canUseShortcut(event: KeyboardEvent): boolean {
  if (event.ctrlKey || event.metaKey || event.altKey) return false;
  const focused = document.activeElement;
  return !focused || focused === document.body || focused.id === 'stage';
}

const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

function onKeyDown(event: KeyboardEvent): void {
  // Esc はどこにフォーカスがあっても閉じる
  if (event.key === 'Escape') {
    if (view.sheetOpen) setSheetOpen(false);
    if (view.calibrationOpen) showCalibration(false);
    return;
  }
  if (!canUseShortcut(event)) return;

  const arrow = ARROWS[event.key];
  if (arrow && state.origin) {
    event.preventDefault();
    const step = (event.shiftKey ? 10 : 1) * state.pxPerMm;
    state.origin = { x: state.origin.x + arrow[0] * step, y: state.origin.y + arrow[1] * step };
    state.autoCenter = false;
    render();
    return;
  }

  switch (event.key.toLowerCase()) {
    case ' ':
      event.preventDefault();
      spaceHeld = true;
      break;
    case 'c':
      centerAll();
      break;
    case 'h':
      setUiHidden(!view.uiHidden);
      break;
  }
}

export function initKeyboard(): void {
  addEventListener('keydown', onKeyDown);
  addEventListener('keyup', (event) => {
    if (event.key === ' ') spaceHeld = false;
  });
  // ほかのウィンドウへ移ったときに Space が押されたままにならないように
  addEventListener('blur', () => {
    spaceHeld = false;
  });
}
