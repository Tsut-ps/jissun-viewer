# 実寸ビューア

<img width="1770" height="1047" alt="image" src="https://github.com/user-attachments/assets/d66e9f36-34dc-4e88-829a-7d0bc2d32ce6" />

iPad・iPhone などの大きさを、モニター上に実寸で表示して比べる Web アプリ。

- カードや定規でモニターのスケールを合わせる
- 最大4つまで重ねて比べる（本体／画面、端末ごとの縦横、mm／cm／in）
- 手持ちのものは「カスタム」で登録できる（ベゼル幅と角の丸みを入れると、端末と同じく本体＋画面で描く）

> [!NOTE]
> iPad miniほしいけどスケールがわかんない……毎度メジャーもってくるのめんどくさい……そうだ、モニターに投影すればおおよそのサイズがわかるじゃん！ と適当に作ったものです。たぶん、あってます。

## 構成

Vite ＋ TypeScript（フレームワークなし）。Cloudflare Workers の静的アセットとして配信する（Worker のコードは無し）。

```
src/
  data/catalog.ts     端末・紙・カードの寸法データ
  core/               DOM に触らない計算と状態（単体テストの対象）
    units.ts          単位と数値の書式
    geometry.ts       配置・重なり・吸着・当たり判定
    custom.ts         カスタムの寸法・形の計算
    selection.ts      選択・基準・回転の操作
    state.ts          保存する状態と localStorage の読み書き（旧形式からの移行を含む）
  app.ts              共有する状態と、描き直し（render）・保存の仕組み
  ui/                 画面の各部分（ステージ・比較表・下のバー・シート・スケール調整・レール）
  input/              マウス・タッチ・ホイール・キー操作
  styles/             CSS
tests/                単体テスト（Vitest）
public/_headers       レスポンスヘッダー（セキュリティ・キャッシュ）
wrangler.jsonc        Cloudflare の設定
```

状態を変えたら `render()` を呼ぶ、という一方向の流れにしている。ドラッグ中だけは、軽い `updatePositions()` で位置だけを動かす。

## 使い方

Node.js 22 以上。

```sh
npm install
npm run dev        # 開発サーバー
npm test           # 単体テスト
npm run typecheck  # 型チェック
npm run build      # dist/ に出力
npm run preview    # ビルドして wrangler dev で本番と同じ配信を試す
```

## デプロイ

```sh
npx wrangler login   # 初回だけ
npm run deploy       # ビルドして Cloudflare にアップロード
```

`wrangler.jsonc` の `name` が Workers の名前（URL の一部）になる。

## 寸法データ

- 本体：Apple 公式の仕様値
- 画面：iPad Pro 11・Air 11・Air 13 は Apple の寸法図（Accessory Design Guidelines）の表示領域。ほかは解像度 ÷ ppi で計算（誤差 ±1mm 程度）
- 角の丸み：iOS の画面の角の値からの目安

## 保存

設定と選択はブラウザの localStorage（`jissun-v6`）に保存する。旧形式（`jissun-v5`）があれば読み込み時に移行する。
