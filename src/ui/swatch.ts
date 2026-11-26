/** 線種の見本（比較表と下のバーで使う） */

import type { LineStyle } from '../core/geometry';
import { html } from './dom';

const DASH: Record<LineStyle, string> = { fill: '', solid: '', dashed: '5 3', dotted: '0.1 3.2' };

export function swatch(style: LineStyle) {
  if (style === 'fill') {
    return html`<svg class="swatch" viewBox="0 0 26 16" aria-hidden="true"><rect x="1" y="1" width="24" height="14" rx="3" fill="currentColor"/></svg>`;
  }
  const strokeWidth = style === 'dotted' ? 2.4 : 1.8;
  return html`<svg class="swatch" viewBox="0 0 26 16" aria-hidden="true"><rect x="1.5" y="1.5" width="23" height="13" rx="3" fill="none" stroke="currentColor" stroke-width="${strokeWidth}" stroke-dasharray="${DASH[style]}" stroke-linecap="round"/></svg>`;
}
