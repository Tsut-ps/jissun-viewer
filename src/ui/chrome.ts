/** 周りの操作UI：左のレール（見せ方）・上の操作ヒント・空の状態・UIを隠す */

import { onRender, render, state, view } from '../app';
import { comparedSize } from './placement';
import { drawAddButton } from './bar';
import { drawScaleLabels } from './calibration';
import { byId } from './dom';
import { setSheetOpen } from './sheet';

/** 「並べる」ときの間隔（mm） */
const ROW_GAP_MM = 25;

const buttons = {
  body: byId<HTMLButtonElement>('part-body'),
  screen: byId<HTMLButtonElement>('part-screen'),
  stack: byId<HTMLButtonElement>('arrange-stack'),
  row: byId<HTMLButtonElement>('arrange-row'),
  center: byId<HTMLButtonElement>('center'),
  hide: byId<HTMLButtonElement>('hide-ui'),
  fullscreen: byId<HTMLButtonElement>('fullscreen'),
  closeHint: byId<HTMLButtonElement>('hint-close'),
};
const hint = byId('hint');
const emptyState = byId('empty');

function drawChrome(): void {
  const count = state.selected.length;
  buttons.body.setAttribute('aria-pressed', String(state.part === 'body'));
  buttons.screen.setAttribute('aria-pressed', String(state.part === 'screen'));
  // 重ね直す・並べ直すは2つ以上のときだけ意味がある
  buttons.stack.disabled = buttons.row.disabled = count < 2;
  hint.hidden = count < 2 || state.hintDismissed || view.sheetOpen;
  emptyState.hidden = count > 0 || view.sheetOpen;
  drawAddButton();
  drawScaleLabels();
}

/** 全体を中央に置き直す（配置はそのまま） */
export function centerAll(): void {
  state.autoCenter = true;
  render();
}

/** 左下をそろえて重ね直す */
function stackAll(): void {
  state.positions = Object.fromEntries(state.selected.map((id) => [id, { x: 0, y: 0 }]));
  centerAll();
}

/** 選んだ順に横一列へ並べ直す */
function arrangeInRow(): void {
  let x = 0;
  state.positions = {};
  for (const id of state.selected) {
    state.positions[id] = { x, y: 0 };
    x += comparedSize(id)[0] + ROW_GAP_MM;
  }
  centerAll();
}

/** 隠す前にシートが開いていたか（表示したら開き直す） */
let sheetWasOpen = false;

/**
 * UIを隠す・表示する。
 * シートを開いたまま隠すと、キャンバスがシートの分ずれたまま残るので、閉じてから隠す。
 */
export function setUiHidden(hidden: boolean): void {
  if (hidden === view.uiHidden) return;
  view.uiHidden = hidden;
  if (hidden) {
    sheetWasOpen = view.sheetOpen;
    if (sheetWasOpen) setSheetOpen(false);
  }
  document.body.classList.toggle('ui-hidden', hidden);
  buttons.hide.title = hidden ? 'UIを表示（H）' : 'UIを隠す（H）';
  buttons.hide.setAttribute('aria-pressed', String(hidden));
  if (!hidden && sheetWasOpen) setSheetOpen(true);
}

async function toggleFullscreen(): Promise<void> {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    buttons.fullscreen.title = 'このブラウザでは全画面にできません';
  }
}

export function initChrome(): void {
  onRender(drawChrome);
  // スマホ横では、チップの段をボタンの列の右に置くので、列の幅を CSS に渡す
  const rail = byId('rail');
  new ResizeObserver(() => document.documentElement.style.setProperty('--rail-w', `${rail.offsetWidth}px`)).observe(rail);
  buttons.body.addEventListener('click', () => {
    state.part = 'body';
    render();
  });
  buttons.screen.addEventListener('click', () => {
    state.part = 'screen';
    render();
  });
  buttons.stack.addEventListener('click', stackAll);
  buttons.row.addEventListener('click', arrangeInRow);
  buttons.center.addEventListener('click', centerAll);
  buttons.hide.addEventListener('click', () => setUiHidden(!view.uiHidden));
  buttons.fullscreen.addEventListener('click', toggleFullscreen);
  buttons.closeHint.addEventListener('click', () => {
    state.hintDismissed = true;
    render();
  });
}
