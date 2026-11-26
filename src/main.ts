/** 実寸ビューア：入口 */

import './styles/base.css';
import './styles/stage.css';
import './styles/panels.css';
import './styles/sheet.css';
import './styles/responsive.css';

import { render, saveNow, state, view } from './app';
import { initKeyboard } from './input/keyboard';
import { initPointer } from './input/pointer';
import { initBar } from './ui/bar';
import { initCalibration, showCalibration } from './ui/calibration';
import { initChrome } from './ui/chrome';
import { initSheet } from './ui/sheet';
import { initStage } from './ui/stage';
import { initTitleBar } from './ui/title-bar';

// 描画の順番：周りの UI → ステージ（左上の単位・下のバー・端の矢印も一緒に）→ シート
initChrome();
initStage();
initSheet();
initTitleBar();
initBar();
initCalibration();
initPointer();
initKeyboard();

// ブラウザのズームが変わったら、スケールがずれたことを知らせる
let devicePixelRatioAtStart = devicePixelRatio;
addEventListener('resize', () => {
  if (Math.abs(devicePixelRatio - devicePixelRatioAtStart) > 0.01) {
    devicePixelRatioAtStart = devicePixelRatio;
    view.zoomChanged = true;
  }
  render();
});
// 閉じる直前の変更も保存する
addEventListener('pagehide', saveNow);

render();
// まだ合わせていない、またはズームが変わっていたら、最初にスケール調整を開く
if (!state.calibrated || view.zoomChanged) showCalibration(true);
