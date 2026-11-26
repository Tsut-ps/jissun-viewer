/** 左上：単位の切り替えと「寸法の出典」（ⓘ） */

import { getItem, render, state, view } from '../app';
import { UNITS, formatLengthWithUnit, type Unit } from '../core/units';
import { byId, closestData, html, replaceContent } from './dom';

const unitSwitch = byId('unit-switch');
const infoButton = byId<HTMLButtonElement>('source-button');
const sourceNote = byId('source-note');

function drawUnitSwitch(): void {
  replaceContent(unitSwitch, html`${UNITS.map((u) => html`<button data-unit="${u}" data-key="unit-${u}" aria-pressed="${state.unit === u}">${u}</button>`)}`);
}

/** 選んでいる端末に合わせた出典の説明 */
function drawSourceNote(): void {
  const devices = state.selected.map(getItem).filter((item) => item.screen && item.screen.source !== 'custom');
  const fromDrawing = devices.filter((item) => item.screen?.source === 'drawing').map((item) => item.shortName);
  const error = formatLengthWithUnit(1, state.unit);
  sourceNote.innerHTML = html`<b>寸法の出典</b>
    <p>本体の大きさは、Apple公式の仕様値です。</p>
    <p>画面の大きさは、${fromDrawing.length ? `${fromDrawing.join('・')}がAppleの寸法図の値、それ以外は` : ''}解像度÷ppiで計算しています（誤差±${error}程度）。</p>
    <p>角の丸みは目安です。</p>`.value;
  sourceNote.hidden = !view.sourceNoteOpen;
  infoButton.setAttribute('aria-expanded', String(view.sourceNoteOpen));
}

export function drawTitleBar(): void {
  drawUnitSwitch();
  drawSourceNote();
}

export function initTitleBar(): void {
  unitSwitch.addEventListener('click', (event) => {
    const unit = closestData(event, 'unit') as Unit | null;
    if (!unit) return;
    state.unit = unit;
    // カスタムの入力が空なら、入力欄の単位も合わせる
    if (!state.customForm.width && !state.customForm.height) state.customForm.unit = unit;
    render();
  });
  infoButton.addEventListener('click', () => {
    view.sourceNoteOpen = !view.sourceNoteOpen;
    drawSourceNote();
  });
  // 出典の外側を押したら閉じる
  document.addEventListener('pointerdown', (event) => {
    if (!view.sourceNoteOpen) return;
    const target = event.target instanceof Node ? event.target : null;
    if (target && (sourceNote.contains(target) || infoButton.contains(target))) return;
    view.sourceNoteOpen = false;
    drawSourceNote();
  });
}
