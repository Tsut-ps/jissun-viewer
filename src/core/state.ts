/** 保存する状態と、その読み書き（localStorage） */

import { CATALOG, GROUP_FILTERS, MM_PER_INCH, type FilterId, type Item } from '../data/catalog';
import { DEFAULT_CUSTOM_FORM, type CustomForm } from './custom';
import type { Point } from './geometry';
import { UNITS, type Unit } from './units';

export type Part = 'body' | 'screen';

export interface AppState {
  /** 1mm あたりの CSS px（スケール調整の結果） */
  pxPerMm: number;
  calibrated: boolean;
  /** 選択中の id。並び順がそのまま番号になる */
  selected: string[];
  /** 差を計算するときの基準 */
  baseId: string | null;
  part: Part;
  unit: Unit;
  /** 各端末の左下の角の、原点からの位置（mm） */
  positions: Record<string, Point>;
  /** 縦横を入れ替えた端末 */
  rotated: Record<string, boolean>;
  /** 原点（全体の左下）の画面上の位置（px）。null なら中央に置く */
  origin: Point | null;
  /** true の間は、原点を常に中央へ置き直す */
  autoCenter: boolean;
  customItems: Item[];
  /** スケール調整用のカード枠の位置（px） */
  calibrationCard: Point | null;
  filter: FilterId;
  hintDismissed: boolean;
  customForm: CustomForm;
}

export const MAX_SELECTED = 4;
const STORAGE_KEY = 'jissun-v6';
const LEGACY_KEY = 'jissun-v5';
const CSS_PX_PER_MM = 96 / MM_PER_INCH;

export function defaultState(): AppState {
  return {
    pxPerMm: CSS_PX_PER_MM,
    calibrated: false,
    selected: ['pro11'],
    baseId: 'pro11',
    part: 'body',
    unit: 'mm',
    positions: {},
    rotated: {},
    origin: null,
    autoCenter: true,
    customItems: [],
    calibrationCard: null,
    filter: 'all',
    hintDismissed: false,
    customForm: { ...DEFAULT_CUSTOM_FORM },
  };
}

export function findItem(state: AppState, id: string): Item | undefined {
  return CATALOG.find((item) => item.id === id) ?? state.customItems.find((item) => item.id === id);
}

/** 壊れた値や、もう無い id を取り除く */
export function sanitize(state: AppState): AppState {
  state.selected = [...new Set(state.selected)].filter((id) => findItem(state, id)).slice(0, MAX_SELECTED);
  if (!state.baseId || !state.selected.includes(state.baseId)) state.baseId = state.selected[0] ?? null;
  for (const id of Object.keys(state.positions)) if (!state.selected.includes(id)) delete state.positions[id];
  for (const id of Object.keys(state.rotated)) if (!state.selected.includes(id)) delete state.rotated[id];
  if (!UNITS.includes(state.unit)) state.unit = 'mm';
  if (!GROUP_FILTERS.some((f) => f.id === state.filter)) state.filter = 'all';
  if (!(state.pxPerMm > 0)) state.pxPerMm = CSS_PX_PER_MM;
  if (!state.origin) state.autoCenter = true;
  // 後から足した入力欄も埋める
  state.customForm = { ...DEFAULT_CUSTOM_FORM, ...state.customForm };
  return state;
}

/* ---------- 旧バージョン（jissun-v5）の保存形式からの移行 ---------- */

interface LegacyState {
  ppm?: number;
  cal?: boolean;
  sel?: string[];
  base?: string | null;
  part?: Part;
  unit?: Unit;
  pos?: Record<string, Point>;
  rot?: Record<string, boolean>;
  ox?: number | null;
  oy?: number | null;
  auto?: boolean;
  my?: { id: string; n: string; k: string; w: number; h: number }[];
  cx?: number;
  cy?: number;
  flt?: string;
  hint?: boolean;
  f?: { n?: string; m?: string; w?: string; h?: string; u?: Unit; d?: string; r?: string };
}

export function migrateLegacy(legacy: LegacyState): AppState {
  const state = defaultState();
  const f = legacy.f ?? {};
  Object.assign(state, {
    pxPerMm: legacy.ppm ?? state.pxPerMm,
    calibrated: legacy.cal ?? false,
    selected: legacy.sel ?? state.selected,
    baseId: legacy.base ?? null,
    part: legacy.part ?? 'body',
    unit: legacy.unit ?? 'mm',
    positions: legacy.pos ?? {},
    rotated: legacy.rot ?? {},
    origin: legacy.ox != null && legacy.oy != null ? { x: legacy.ox, y: legacy.oy } : null,
    autoCenter: legacy.auto ?? true,
    customItems: (legacy.my ?? []).map((m) => ({ id: m.id, group: 'custom', groupLabel: 'カスタム', name: m.n, shortName: m.k, note: '', width: m.w, height: m.h, cornerRadius: 0 })),
    calibrationCard: legacy.cx != null && legacy.cx >= 0 && legacy.cy != null ? { x: legacy.cx, y: legacy.cy } : null,
    // 不正な値は sanitize() で 'all' に戻る
    filter: (legacy.flt === 'my' ? 'custom' : (legacy.flt ?? 'all')) as FilterId,
    hintDismissed: legacy.hint ?? false,
    customForm: {
      ...DEFAULT_CUSTOM_FORM,
      name: f.n ?? '',
      mode: f.m === 'dg' ? 'diagonal' : 'size',
      width: f.w ?? '',
      height: f.h ?? '',
      unit: f.u ?? 'mm',
      diagonalInch: f.d ?? '11',
      ratio: f.r ?? '4:3',
    },
  } satisfies AppState);
  return state;
}

/* ---------- 読み込み・保存 ---------- */

interface Saved {
  state: AppState;
  devicePixelRatio: number;
}

function readJson<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') as T | null;
  } catch {
    return null;
  }
}

/**
 * 保存した状態を読む。
 * 保存時とブラウザのズーム（devicePixelRatio）が違えば、スケールがずれているので知らせる。
 */
export function loadState(): { state: AppState; zoomChanged: boolean } {
  const saved = readJson<Saved>(STORAGE_KEY);
  if (saved?.state) {
    const state = sanitize({ ...defaultState(), ...saved.state });
    const zoomChanged = Math.abs(saved.devicePixelRatio - devicePixelRatio) > 0.01;
    return { state, zoomChanged };
  }
  const legacy = readJson<{ s?: LegacyState; dpr?: number }>(LEGACY_KEY);
  if (legacy?.s) {
    const zoomChanged = legacy.dpr != null && Math.abs(legacy.dpr - devicePixelRatio) > 0.01;
    return { state: sanitize(migrateLegacy(legacy.s)), zoomChanged };
  }
  return { state: defaultState(), zoomChanged: false };
}

export function saveState(state: AppState): void {
  try {
    const saved: Saved = { state, devicePixelRatio };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
  } catch {
    // プライベートモードなどで保存できなくても、そのまま使えるようにする
  }
}
