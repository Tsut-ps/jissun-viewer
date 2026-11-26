/**
 * 比べられるもの（端末・紙・カード）のデータ。
 * 寸法はすべて縦向きの mm。
 */

export const MM_PER_INCH = 25.4;

/** クレジットカード（ISO/IEC 7810 ID-1）の寸法。スケール調整にも使う */
export const CARD_SIZE = { width: 85.6, height: 53.98, cornerRadius: 3.18 } as const;

export type GroupId = 'ipad' | 'iphone' | 'etc' | 'custom';

/** 画面寸法の出どころ。drawing = Apple の寸法図、computed = 解像度 ÷ ppi で計算、custom = 自分で入力 */
export type ScreenSource = 'drawing' | 'computed' | 'custom';

export interface Screen {
  width: number;
  height: number;
  cornerRadius: number;
  source: ScreenSource;
}

export interface Item {
  id: string;
  group: GroupId;
  /** シートの見出し */
  groupLabel: string;
  name: string;
  /** 下のバーに出す短い名前 */
  shortName: string;
  /** 世代や補足 */
  note: string;
  width: number;
  height: number;
  cornerRadius: number;
  /** 画面を持つもの（端末）だけ */
  screen?: Screen;
  /** 本体と画面の差の小さいほう（端末だけ） */
  bezel?: number;
}

/* 画面の角の丸み：iOS のポイント値を mm に直す（目安） */
const POINT_MM = {
  ipad: MM_PER_INCH / 132, // 264ppi @2x
  mini: MM_PER_INCH / 163, // 326ppi @2x
  iphone: (MM_PER_INCH * 3) / 460, // 460ppi @3x
};

const pxToMm = (px: number, ppi: number) => (px / ppi) * MM_PER_INCH;

interface DeviceSpec {
  id: string;
  group: GroupId;
  groupLabel: string;
  name: string;
  shortName: string;
  note?: string;
  width: number;
  height: number;
  screen: Screen;
}

/** 端末：本体の角の丸みは「画面の丸み＋ベゼル」とみなす */
function device(spec: DeviceSpec): Item {
  const { screen } = spec;
  const bezel = Math.min(spec.width - screen.width, spec.height - screen.height) / 2;
  return { note: '', ...spec, bezel, cornerRadius: screen.cornerRadius + bezel };
}

/** 解像度と ppi から画面寸法を出す */
function screenFromPixels(shortPx: number, longPx: number, ppi: number, cornerRadius: number): Screen {
  return { width: pxToMm(shortPx, ppi), height: pxToMm(longPx, ppi), cornerRadius, source: 'computed' };
}

/** Apple の寸法図にある表示領域の値 */
function screenFromDrawing(width: number, height: number, cornerRadius: number): Screen {
  return { width, height, cornerRadius, source: 'drawing' };
}

const IPAD = { group: 'ipad', groupLabel: '現行のiPad' } as const;
const OLD_IPAD = { group: 'ipad', groupLabel: '以前のiPad' } as const;
const IPHONE = { group: 'iphone', groupLabel: 'iPhone' } as const;
const PAPER = { group: 'etc', groupLabel: '身近なもの', note: '' } as const;

export const CATALOG: readonly Item[] = [
  device({ ...IPAD, id: 'pro13', name: 'iPad Pro 13インチ', shortName: 'Pro 13', note: 'M4 / M5', width: 215.5, height: 281.6, screen: screenFromPixels(2064, 2752, 264, 18 * POINT_MM.ipad) }),
  device({ ...IPAD, id: 'pro11', name: 'iPad Pro 11インチ', shortName: 'Pro 11', note: 'M4 / M5', width: 177.51, height: 249.7, screen: screenFromDrawing(160.13, 232.32, 18 * POINT_MM.ipad) }),
  device({ ...IPAD, id: 'air13', name: 'iPad Air 13インチ', shortName: 'Air 13', note: 'M2 〜 M4', width: 215.0, height: 280.66, screen: screenFromDrawing(197.61, 263.27, 18 * POINT_MM.ipad) }),
  device({ ...IPAD, id: 'air11', name: 'iPad Air 11インチ', shortName: 'Air 11', note: 'M2 〜 M4', width: 178.52, height: 247.64, screen: screenFromDrawing(158.44, 227.56, 18 * POINT_MM.ipad) }),
  device({ ...IPAD, id: 'ipad', name: 'iPad', shortName: 'iPad', note: 'A16 / 第10世代', width: 179.5, height: 248.6, screen: screenFromPixels(1640, 2360, 264, 18 * POINT_MM.ipad) }),
  device({ ...IPAD, id: 'mini7', name: 'iPad mini', shortName: 'mini A20', note: 'A20 Pro', width: 132.6, height: 195.3, screen: screenFromPixels(1512, 2316, 326, 21.5 * POINT_MM.mini) }),
  device({ ...OLD_IPAD, id: 'mini6', name: 'iPad mini', shortName: 'mini A17', note: 'A17 Pro / 第6世代', width: 134.8, height: 195.4, screen: screenFromPixels(1488, 2266, 326, 21.5 * POINT_MM.mini) }),

  device({ ...IPHONE, id: 'i18pm', name: 'iPhone 18 Pro Max', shortName: '18 Pro Max', note: '17 Pro Max も同寸', width: 78.0, height: 163.4, screen: screenFromPixels(1320, 2868, 460, 62 * POINT_MM.iphone) }),
  device({ ...IPHONE, id: 'i18p', name: 'iPhone 18 Pro', shortName: '18 Pro', note: '17 Pro も同寸', width: 71.9, height: 150.0, screen: screenFromPixels(1206, 2622, 460, 62 * POINT_MM.iphone) }),
  device({ ...IPHONE, id: 'iair', name: 'iPhone Air', shortName: 'iPhone Air', width: 74.7, height: 156.2, screen: screenFromPixels(1260, 2736, 460, 62 * POINT_MM.iphone) }),
  device({ ...IPHONE, id: 'i17', name: 'iPhone 17', shortName: 'iPhone 17', width: 71.5, height: 149.6, screen: screenFromPixels(1206, 2622, 460, 62 * POINT_MM.iphone) }),
  device({ ...IPHONE, id: 'i17e', name: 'iPhone 17e', shortName: 'iPhone 17e', width: 71.5, height: 146.7, screen: screenFromPixels(1170, 2532, 460, 47.33 * POINT_MM.iphone) }),
  // Duo は開くと横長。画面の角の丸みは公表値が無いので目安
  device({ ...IPHONE, id: 'duoO', name: 'iPhone Duo', shortName: 'Duo 開', note: '開いた状態', width: 164.6, height: 117.8, screen: screenFromPixels(2670, 1878, 430, 5) }),
  device({ ...IPHONE, id: 'duoC', name: 'iPhone Duo', shortName: 'Duo 閉', note: '閉じた状態', width: 84.1, height: 117.8, screen: screenFromPixels(1398, 2034, 460, 8) }),

  { ...PAPER, id: 'a4', name: 'A4用紙', shortName: 'A4', width: 210, height: 297, cornerRadius: 0 },
  { ...PAPER, id: 'b5', name: 'B5用紙', shortName: 'B5', width: 182, height: 257, cornerRadius: 0 },
  { ...PAPER, id: 'a5', name: 'A5用紙', shortName: 'A5', width: 148, height: 210, cornerRadius: 0 },
  { ...PAPER, id: 'card', name: 'カード', shortName: 'カード', note: 'クレカ・ICカード', width: CARD_SIZE.height, height: CARD_SIZE.width, cornerRadius: CARD_SIZE.cornerRadius },
];

export const GROUP_FILTERS = [
  { id: 'all', label: 'すべて' },
  { id: 'ipad', label: 'iPad' },
  { id: 'iphone', label: 'iPhone' },
  { id: 'etc', label: '身近なもの' },
  { id: 'custom', label: 'カスタム' },
] as const;

export type FilterId = (typeof GROUP_FILTERS)[number]['id'];
