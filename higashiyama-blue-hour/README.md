# 東山・雨上がりの逢魔時 (higashiyama-blue-hour)

八坂通から二年坂、三年坂、清水坂、清水寺の舞台まで歩ける Three.js r170 のシーンです。建築、植生、空、質感、音は実行時に生成します。表示時に外部サイトへの接続はありません。

## 起動と操作

GitHub Pages 上ではそのままブラウザから直接開けます。ローカルで確認する場合は、このフォルダで次を実行します（Python 3 があればパッケージのインストールは不要です）。

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

[八坂通](./?scene=1) と [清水の舞台](./?scene=8) を直接開けます。WebGL 2 対応のブラウザを使ってください。

- WASD または矢印キーで歩行、左 Shift で速歩き。画面をクリックすると照準なしの FPS マウス視点ロックに入り、`ESC` で解除できます（タッチ端末ではドラッグで視点移動）
- 1〜8 キーまたは画面下のシーン名で撮影位置へ移動
- H キーで表示を切り替え。非表示のときも右上にポインターを置くと操作パネルが現れます
- 右上で小雨、環境音、軽量描画を切り替え。軽量時は影と MSAA を止め、描画解像度を落として反射を隔フレームで更新します

| キー | 景色 | キー | 景色 |
|---|---|---|---|
| 1 | [八坂通と五重塔](previews/scene-1.jpg) | 5 | [二年坂](previews/scene-5.jpg) |
| 2 | [水たまりの反射](previews/scene-2.jpg) | 6 | [二年坂から望む五重塔](previews/scene-6.jpg) |
| 3 | [格子戸と提灯](previews/scene-3.jpg) | 7 | [三年坂](previews/scene-7.jpg) |
| 4 | [坂の上から](previews/scene-4.jpg) | 8 | [清水の舞台からの夜景](previews/scene-8.jpg) |

プレビューは実際の画面を HUD 非表示で撮影したものです。シーンの素材には使いません。

## 地理と造形

[国土地理院の標準地図・全国最新写真・標高タイル](https://maps.gsi.go.jp/development/ichiran.html)を参照。標高タイル DEM5A と欠測部分を補う DEM10B を加工し、25 m 間隔の局所平均を整数メートルで `src/elevations.js` に収録しました。[地理院地図で周辺を見る](https://maps.gsi.go.jp/#16/34.9966/135.7823/)

+X が東、+Z が南、+Y が標高です。散策の主経路は約 1.11 km。二年坂へ北側から入れるように路地をつなぎ、階段、踊り場、寺院の敷地と谷の縁を整形しています。街区、沿道の店、植生、西山の稜線、夕空は景観の特徴をもとに生成した表現です。建物の敷地境界や個々の階段の段数には近似を含みます。

- 京町家と坂道の構成は[京都市の清水寺周辺エリア資料](https://www.city.kyoto.lg.jp/tokei/cmsfiles/contents/0000339/339942/04_kiyomizudera.pdf)を参照
- 法観寺の五重塔は[京都観光Navi](https://ja.kyoto.travel/tourism/single02.php?category_id=9&tourism_id=248)を参考に高さ 46 m で造形
- 仁王門、三重塔、本堂の並びと規模は[清水寺境内案内](https://www.kiyomizudera.or.jp/map.php)を参照
- [清水寺による舞台の解説](https://www.kiyomizudera.or.jp/read/清水寺の舞台裏)をもとに 19 × 10 m の舞台と 18 本の欅の柱を配置。欄干の内側には 0.85 m の余裕を確保
- 京都タワーの高さと塔身は[公式案内](https://www.kyoto-tower.jp/img/common/pamphlet_jp.pdf)を参照

## 検証

`npm run check` で接続点、地形、道幅、標高、プリセット、法観寺への分岐と舞台の歩行制限を検査します。Node.js のみで実行できます。

起動後にブラウザの開発者コンソールで次を実行すると、描画用の三角形と建物を直接検査できます。結果の `errors` が空であることを確認します。単位はメートルです。

```js
(await import('./tests/scene-check.mjs')).inspectScene(window.kyotoScene)
```

- `samples` は道路中心と両端付近の検査点数、`peak` は地形高から歩行面高を引いた最大値です。
- `buried` は街区の箱の中にある街灯の数です。
- `houses` は道路に沿って生成した町家の数です。
- 舞台から京都タワー展望室への視線、柱数、主要な構造物と歩行範囲の重なりも検査します。

## 構成

- `src/worldPath.js` は共通の経路、歩行制限、地形補正、撮影位置を定義します。
- `src/chunks/` は町家、寺院、地形、樹木、盆地と水面反射を生成します。
- `src/atmosphere.js` と `src/textures.js` は夕空、環境光、画面効果と素材を生成します。
- `src/audio.js` は Web Audio API で足音、小雨、梵鐘、虫の声を合成します。
- `vendor/` に Three.js とライセンスを同梱しています。
