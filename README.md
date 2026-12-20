# Sagredo（サグレド）— 物理の視点切り替え学習Webアプリ（全12単元・GitHub Pages版）

物理の「問題文」と「現象」に対して、**「生徒の目（日常の直感・素朴概念）」**と**「物理の先生の目（理想化・分解・統一された世界）」**の見え方の違いを、スライダー1つでシームレスに切り替えられるインタラクティブ学習Webアプリです。

ビルドツール（Webpack / Vite / npm）不要の純粋な静的サイト構成で、**GitHub Pages にそのままプッシュするだけで公開**できます。

## ディレクトリ構成

```text
/
├── index.html                      # 共通UIフレーム
├── css/
│   └── style.css                   # カスタムスタイル（スライダー・数式タグ・アニメーション）
└── js/
    ├── app.js                      # 共通エンジン（単元切替・?unit= URLパラメータ対応・Canvas制御）
    └── units/
        ├── registry.js             # 全12単元の章立て・メタデータ
        ├── u1_1_displacement.js    # 1-1. 変位と移動距離
        ├── u1_2_uniform_motion.js  # 1-2. 等速直線運動と慣性
        ├── u1_3_acceleration.js    # 1-3. 「加速度」の正体
        ├── u1_4_uatm_unify.js      # 1-4. 等加速度直線運動（横と縦の統一）
        ├── u1_5_relative_vel.js    # 1-5. 相対速度
        ├── u1_6_projectile.js      # 1-6. 落体の運動・斜方投射（3段階視点＋5つ同時比較）
        ├── u2_1_mass_weight.js     # 2-1. 質量と重さの違い
        ├── u2_2_finding_forces.js  # 2-2. 力の見つけ方
        ├── u2_3_action_reaction.js # 2-3. つり合いと作用・反作用
        ├── u2_4_inclined_plane.js  # 2-4. 斜面上の力の分解
        ├── u2_5_friction.js        # 2-5. 静止摩擦力と動摩擦力
        └── u2_6_two_bodies.js      # 2-6. 2物体の運動
```

## URLパラメータによる単元ダイレクトリンク

各単元は `?unit=単元コード` で直接開くことができます（授業プリントのQRコードやスライド埋め込みに便利です）。

- `?unit=1-1` 〜 `?unit=1-6`（第1章：運動の表し方）
- `?unit=2-1` 〜 `?unit=2-6`（第2章：力と運動の法則）

## 公開URL（GitHub Pages）

- トップページ: https://kanjimorimoto.github.io/sagredo/
- 例（1-6 落体の運動・斜方投射）: https://kanjimorimoto.github.io/sagredo/?unit=1-6

