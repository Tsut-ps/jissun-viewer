/** 下のバー：選んでいるもの（押すと基準・番号・線種・回転・外す）と「追加」 */

import { getItem, render, selectionNumber, state, view } from '../app';
import { MAX_SELECTED } from '../core/state';
import { removeFromSelection } from '../core/selection';
import { byId, closestData, html, replaceContent } from './dom';
import { rotateItem } from './stage';
import { swatch } from './swatch';

const chips = byId('chips');
const addButton = byId('add');
const addLabel = byId('add-label');

const ROTATE_ICON = html`<svg viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.4-5.7M20 4v4.5h-4.5"/></svg>`;

export function drawChips(): void {
  const multiple = state.selected.length > 1;
  replaceContent(
    chips,
    html`${state.selected.map((id) => {
      const item = getItem(id);
      const isBase = multiple && id === state.baseId;
      // チップの本体を押すと基準になる。基準のチップは白い塗り（ステージで基準だけ塗りなのと同じ）
      // is-active：回転・外すボタンを出すチップ。スマホでは基準（1つだけならそれ）にだけ出す
      const classes = ['chip-item', isBase ? 'is-base' : '', isBase || !multiple ? 'is-active' : ''].filter(Boolean).join(' ');
      return html`<span class="${classes}">
        <button class="chip-main" data-base="${id}" data-key="base-${id}" aria-pressed="${isBase}" title="${multiple ? (isBase ? '基準' : '押すと基準にする') : item.name}" ${multiple ? null : html`disabled`}>
          ${multiple ? swatch(view.styles[id] ?? 'fill') : null}<span class="num">${selectionNumber(id)}</span>${item.shortName}
        </button>
        <button class="rotate" data-rotate="${id}" data-key="rotate-${id}" title="縦横を切り替え" aria-label="${item.name}の縦横を切り替え">${ROTATE_ICON}</button>
        <button data-remove="${id}" data-key="remove-${id}" aria-label="${item.name}を外す">✕</button>
      </span>`;
    })}`,
  );
  // チップが横スクロールするときも、基準のチップは見えるところへ
  chips.querySelector('.is-base')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  markOverflow();
}

/** チップが入りきらず、左右に続きがあるか（その端をぼかす） */
function markOverflow(): void {
  const bar = byId('bar');
  bar.classList.toggle('more-left', chips.scrollLeft > 1);
  bar.classList.toggle('more-right', chips.scrollWidth - chips.clientWidth - chips.scrollLeft > 1);
}

/** 「追加」ボタンの文言：選んだ数に応じて */
export function drawAddButton(): void {
  const count = state.selected.length;
  const counter = html` <span class="count">${count}/${MAX_SELECTED}</span>`;
  // add-word：スマホで数を出すときは省いて「＋ 2/4」だけにする
  addLabel.innerHTML = (
    count === 0
      ? html`比べるものを選ぶ`
      : count === 1
        ? html`比べるものを追加`
        : html`<span class="add-word">${count >= MAX_SELECTED ? '入れ替え' : '追加'}</span>${counter}`
  ).value;
  addButton.title = count >= MAX_SELECTED ? '入れ替える' : '比べるものを追加';
  addButton.setAttribute('aria-expanded', String(view.sheetOpen));
}

export function initBar(): void {
  chips.addEventListener('scroll', markOverflow, { passive: true });
  chips.addEventListener('click', (event) => {
    const removeId = closestData(event, 'remove');
    if (removeId) {
      removeFromSelection(state, removeId);
      render();
      return;
    }
    const rotateId = closestData(event, 'rotate');
    if (rotateId) {
      rotateItem(rotateId);
      return;
    }
    const baseId = closestData(event, 'base');
    if (baseId) {
      state.baseId = baseId;
      render();
    }
  });
}
