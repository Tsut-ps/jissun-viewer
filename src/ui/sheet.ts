/** 左から出る「比べるもの」シート：カードで選ぶ・カスタムを登録する */

import { onRender, render, scheduleSave, selectionNumber, state, view } from '../app';
import { CATALOG, GROUP_FILTERS, type FilterId, type Item } from '../data/catalog';
import { RATIO_PRESETS, createCustomItem, shapeFromForm, type CustomForm } from '../core/custom';
import { MAX_SELECTED } from '../core/state';
import { addToSelection, canAddMore, deleteCustomItem, toggleSelection } from '../core/selection';
import { UNITS, formatSize, type Unit } from '../core/units';
import { byId, closestData, html, replaceContent } from './dom';
import { currentPlacements, layout, visibleArea } from './placement';

const sheet = byId('sheet');
const meter = byId('sheet-meter');
const filters = byId('sheet-filters');
const list = byId('sheet-list');
const SHEET_WIDTH = 440;

/* ---------- カード ---------- */

/** シルエット：全部同じ縮尺なので、大きさの違いも分かる */
function silhouette(item: Item) {
  const k = 86 / 300; // 300mm を 86px に
  const w = item.width * k;
  const h = item.height * k;
  const x = (120 - w) / 2;
  const y = (92 - h) / 2;
  if (!item.screen) {
    return html`<svg viewBox="0 0 120 92"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${Math.max(item.cornerRadius, 1) * k}" fill="none" stroke="currentColor" stroke-width="1.2"/></svg>`;
  }
  const s = item.screen;
  return html`<svg viewBox="0 0 120 92"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${item.cornerRadius * k}" fill="var(--body)" stroke="var(--edge)" stroke-width="1"/><rect class="sil-screen" x="${(120 - s.width * k) / 2}" y="${(92 - s.height * k) / 2}" width="${s.width * k}" height="${s.height * k}" rx="${s.cornerRadius * k}"/></svg>`;
}

function itemCard(item: Item) {
  const selected = state.selected.includes(item.id);
  const full = !selected && !canAddMore(state);
  const badge = selected ? html`<span class="badge on">${selectionNumber(item.id)}</span>` : full ? null : html`<span class="badge off">＋</span>`;
  const deleteButton = item.group === 'custom' ? html`<button class="delete" data-delete="${item.id}" data-key="delete-${item.id}" aria-label="${item.name}を削除">✕</button>` : null;
  return html`<div class="card-wrap">
    <button class="card" data-toggle="${item.id}" data-key="card-${item.id}" aria-pressed="${selected}" ${full ? html`disabled title="${MAX_SELECTED}つ選択中。どれかを外すと追加できます"` : null}>
      ${silhouette(item)}<b>${item.name}</b><span>${item.note || html`&nbsp;`}</span><span class="n">${formatSize(item.width, item.height, state.unit)}</span>
    </button>${badge}${deleteButton}
  </div>`;
}

/** 見出しごとにまとめる */
function groupedCards(items: readonly Item[]) {
  const groups = new Map<string, Item[]>();
  for (const item of items) groups.set(item.groupLabel, [...(groups.get(item.groupLabel) ?? []), item]);
  return [...groups].map(([label, groupItems]) => html`<p class="group-label">${label}</p><div class="grid">${groupItems.map(itemCard)}</div>`);
}

/* ---------- カスタムの入力欄 ---------- */

/** 「ベゼルと角の丸み」を開いているか（描き直しても閉じないよう控える） */
let customDetailsOpen = false;

/** 折りたたみの中：ベゼル幅と角の丸み（空欄なら画面なし・角なし） */
function customDetailsHtml(form: CustomForm) {
  const unitText = html`<span class="custom-unit-text">${form.unit}</span>`;
  const hint = form.mode === 'size' ? '本体の内側に、ベゼル幅ぶん小さい画面を描きます' : '対角は画面の大きさ。その外側に、ベゼル幅ぶん本体を描きます';
  return html`<details class="custom-more" ${customDetailsOpen ? html`open` : null}>
    <summary>ベゼルと角の丸み</summary>
    <div class="row">
      <div><label for="custom-bezel">ベゼル幅（${unitText}）</label><input type="number" id="custom-bezel" step="0.1" min="0" placeholder="なし" value="${form.bezel}"></div>
      <div><label for="custom-radius">角の丸み（${unitText}）</label><input type="number" id="custom-radius" step="0.1" min="0" placeholder="なし" value="${form.cornerRadius}"></div>
    </div>
    <p class="custom-hint">${hint}</p>
  </details>`;
}

function customFormHtml(form: CustomForm) {
  const [ratioLong, ratioShort] = form.ratio.split(':');
  const fields =
    form.mode === 'size'
      ? html`<div class="row">
          <div><label for="custom-width">幅</label><input type="number" id="custom-width" step="0.1" min="0" value="${form.width}"></div>
          <div><label for="custom-height">高さ</label><input type="number" id="custom-height" step="0.1" min="0" value="${form.height}"></div>
          <div class="unit"><label for="custom-unit">単位</label><select id="custom-unit">${UNITS.map((u) => html`<option ${form.unit === u ? html`selected` : null}>${u}</option>`)}</select></div>
        </div>`
      : html`<div class="row">
          <div><label for="custom-diagonal">対角（インチ）</label><input type="number" id="custom-diagonal" step="0.1" min="0" value="${form.diagonalInch}"></div>
          <div><label for="custom-ratio-long">縦横比（好きな2つの数）</label><div class="row">
            <input type="number" id="custom-ratio-long" min="0" step="0.1" value="${ratioLong ?? ''}" aria-label="比の長辺側"><span aria-hidden="true">:</span>
            <input type="number" id="custom-ratio-short" min="0" step="0.1" value="${ratioShort ?? ''}" aria-label="比の短辺側">
          </div></div>
        </div>
        <div class="filters" role="group" aria-label="よく使う比">${RATIO_PRESETS.map((r) => html`<button data-ratio="${r}" data-key="ratio-${r}" aria-pressed="${form.ratio === r}">${r}</button>`)}</div>`;
  return html`<div class="custom-form">
    <input type="text" id="custom-name" maxlength="24" placeholder="名前（例：今のスマホ）" value="${form.name}" aria-label="名前">
    <div class="segmented" role="group" aria-label="入力方法">
      <button data-mode="size" data-key="mode-size" aria-pressed="${form.mode === 'size'}">幅 × 高さ</button>
      <button data-mode="diagonal" data-key="mode-diagonal" aria-pressed="${form.mode === 'diagonal'}">対角インチ</button>
    </div>
    ${fields}
    ${customDetailsHtml(form)}
    <button class="primary" id="custom-add" ${canAddMore(state) ? null : html`disabled`}>＋ 登録して比べる</button>
  </div>`;
}

/* ---------- シート全体 ---------- */

function drawSheet(): void {
  if (!view.sheetOpen) return;
  const count = state.selected.length;
  meter.innerHTML = html`${Array.from({ length: MAX_SELECTED }, (_, i) => html`<i class="${i < count ? 'on' : ''}"></i>`)}<span class="n">${count} / ${MAX_SELECTED}</span>`.value;
  replaceContent(filters, html`${GROUP_FILTERS.map((f) => html`<button data-filter="${f.id}" data-key="filter-${f.id}" aria-pressed="${state.filter === f.id}">${f.label}</button>`)}`);

  const showAll = state.filter === 'all';
  const catalogItems = CATALOG.filter((item) => showAll || item.group === state.filter);
  const showCustom = showAll || state.filter === 'custom';
  replaceContent(
    list,
    html`${groupedCards(catalogItems)}
      ${showCustom ? html`<p class="group-label">カスタム</p>${state.customItems.length ? html`<div class="grid custom-grid">${state.customItems.map(itemCard)}</div>` : null}${customFormHtml(state.customForm)}` : null}`,
  );
}

/**
 * シートを開いたら、左の UI はシートの幅だけ右へ、キャンバスは隠れないぶん右へ、下のバーは残りの幅に。
 * ずらし量は開いた時だけ決める（開いている間に計算し直すと、パンが押し戻されるため）。
 */
function applyCanvasShift(): void {
  let shift = 0;
  let sheetWidth = 0;
  // スマホ縦はシートが全幅なので、ずらさない
  if (view.sheetOpen && layout() !== 'portrait') {
    sheetWidth = Math.min(SHEET_WIDTH, innerWidth);
    const leftmost = Math.min(...currentPlacements().map((p) => p.left));
    shift = Math.round(Math.min(sheetWidth, Math.max(sheetWidth / 2, sheetWidth + visibleArea().left - leftmost)));
  }
  view.canvasShift = shift;
  const root = document.documentElement.style;
  root.setProperty('--canvas-shift', `${shift}px`);
  root.setProperty('--sheet-width', `${sheetWidth}px`);
  document.body.classList.toggle('sheet-open', view.sheetOpen);
}

export function setSheetOpen(open: boolean): void {
  view.sheetOpen = open;
  sheet.classList.toggle('open', open);
  applyCanvasShift();
  render();
}

/* ---------- 入力 ---------- */

function addCustomFromForm(): void {
  if (!canAddMore(state)) return;
  const shape = shapeFromForm(state.customForm);
  if (shape === 'size') {
    // 足りない欄を目立たせる
    for (const input of list.querySelectorAll<HTMLInputElement>('.custom-form > .row input[type=number]')) {
      if (!(Number(input.value) > 0)) input.classList.add('invalid');
    }
    return;
  }
  if (shape === 'bezel') {
    // ベゼルが太すぎて画面が残らない
    list.querySelector<HTMLDetailsElement>('.custom-more')?.setAttribute('open', '');
    byId('custom-bezel').classList.add('invalid');
    return;
  }
  const item = createCustomItem(state.customForm, shape, `my${Date.now().toString(36)}`);
  state.customItems.push(item);
  addToSelection(state, item.id);
  state.customForm.name = '';
  render();
}

/** 文字列のまま持つ入力欄（id → 項目） */
const TEXT_FIELDS: Record<string, 'name' | 'width' | 'height' | 'diagonalInch' | 'bezel' | 'cornerRadius'> = {
  'custom-name': 'name',
  'custom-width': 'width',
  'custom-height': 'height',
  'custom-diagonal': 'diagonalInch',
  'custom-bezel': 'bezel',
  'custom-radius': 'cornerRadius',
};

function onFormInput(event: Event): void {
  const input = event.target as HTMLInputElement | HTMLSelectElement;
  input.classList.remove('invalid');
  const form = state.customForm;
  if (input.id === 'custom-ratio-long' || input.id === 'custom-ratio-short') {
    const long = byId<HTMLInputElement>('custom-ratio-long').value;
    const short = byId<HTMLInputElement>('custom-ratio-short').value;
    form.ratio = `${long}:${short}`;
    for (const button of list.querySelectorAll<HTMLElement>('[data-ratio]')) button.setAttribute('aria-pressed', String(button.dataset.ratio === form.ratio));
  } else {
    const field = TEXT_FIELDS[input.id];
    if (field) form[field] = input.value;
    else if (input.id === 'custom-unit') {
      form.unit = input.value as Unit;
      for (const text of list.querySelectorAll('.custom-unit-text')) text.textContent = form.unit;
    }
  }
  // 入力中は描き直さない（フォーカスとカーソル位置を保つ）。保存だけ
  scheduleSave();
}

export function initSheet(): void {
  onRender(drawSheet);
  byId('add').addEventListener('click', () => setSheetOpen(!view.sheetOpen));
  byId('empty').addEventListener('click', () => setSheetOpen(true));
  byId('sheet-close').addEventListener('click', () => setSheetOpen(false));

  filters.addEventListener('click', (event) => {
    const filter = closestData(event, 'filter') as FilterId | null;
    if (filter) {
      state.filter = filter;
      render();
    }
  });

  list.addEventListener('click', (event) => {
    const deleteId = closestData(event, 'delete');
    const toggleId = closestData(event, 'toggle');
    const mode = closestData(event, 'mode') as CustomForm['mode'] | null;
    const ratio = closestData(event, 'ratio');
    if (deleteId) deleteCustomItem(state, deleteId);
    else if (toggleId) toggleSelection(state, toggleId);
    else if (mode) state.customForm.mode = mode;
    else if (ratio) state.customForm.ratio = ratio;
    else if (event.target instanceof Element && event.target.closest('#custom-add')) return addCustomFromForm();
    else return;
    render();
  });

  list.addEventListener('input', onFormInput);
  // toggle は泡立たないので、捕捉で受ける
  list.addEventListener(
    'toggle',
    (event) => {
      if (event.target instanceof HTMLDetailsElement && event.target.matches('.custom-more')) customDetailsOpen = event.target.open;
    },
    true,
  );
  customDetailsOpen = Boolean(state.customForm.bezel || state.customForm.cornerRadius);

  // 開いたまま画面の向きが変わったら、ずらし量を決め直す（スマホ縦ではずらさないため）
  let lastLayout = layout();
  addEventListener('resize', () => {
    if (layout() === lastLayout) return;
    lastLayout = layout();
    if (view.sheetOpen) applyCanvasShift();
  });
}
