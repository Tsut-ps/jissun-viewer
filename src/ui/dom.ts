/** DOM まわりの小さな道具 */

/** id で要素を取る。見つからなければすぐ気づけるよう例外にする */
export function byId<T extends HTMLElement = HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`#${id} が見つかりません`);
  return element as T;
}

/* ---------- 安全な HTML 文字列 ---------- */

/** エスケープ済みの HTML。html`` の中にそのまま埋め込める */
export class SafeHtml {
  constructor(readonly value: string) {}
  toString(): string {
    return this.value;
  }
}

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function escapeHtml(value: unknown): string {
  return String(value).replace(/[&<>"']/g, (c) => ESCAPES[c] ?? c);
}

type HtmlValue = SafeHtml | string | number | boolean | null | undefined | readonly HtmlValue[];

function toHtml(value: HtmlValue): string {
  if (value == null || value === false) return '';
  if (value instanceof SafeHtml) return value.value;
  if (Array.isArray(value)) return value.map(toHtml).join('');
  return escapeHtml(value);
}

/**
 * HTML を組み立てるタグ付きテンプレート。
 * 埋め込んだ値は自動でエスケープする（SafeHtml と、その配列はそのまま）。
 * null / undefined / false は何も出さない。
 */
export function html(strings: TemplateStringsArray, ...values: HtmlValue[]): SafeHtml {
  let out = strings[0] ?? '';
  values.forEach((value, i) => {
    out += toHtml(value) + (strings[i + 1] ?? '');
  });
  return new SafeHtml(out);
}

/* ---------- 描き直してもフォーカスを失わない ---------- */

/** フォーカスを戻すための目印：id か data-key */
function focusSelector(element: Element | null, container: HTMLElement): string | null {
  if (!(element instanceof HTMLElement) || !container.contains(element)) return null;
  if (element.id) return `#${CSS.escape(element.id)}`;
  if (element.dataset.key) return `[data-key="${CSS.escape(element.dataset.key)}"]`;
  return null;
}

/** container の中身を差し替える。中にフォーカスがあれば、同じ目印の要素へ戻す */
export function replaceContent(container: HTMLElement, content: SafeHtml): void {
  const selector = focusSelector(document.activeElement, container);
  container.innerHTML = content.value;
  if (selector) container.querySelector<HTMLElement>(selector)?.focus();
}

/** 押せる要素の data-* を、クリックされた場所から探す */
export function closestData(event: Event, attribute: string): string | null {
  const target = event.target instanceof Element ? event.target.closest<HTMLElement>(`[data-${attribute}]`) : null;
  return target?.dataset[toCamel(attribute)] ?? null;
}

const toCamel = (attribute: string) => attribute.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
