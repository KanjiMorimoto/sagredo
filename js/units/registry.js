/**
 * Sagredo（サグレド） - 全12単元メタデータ＆カタログ登録
 * 第1章（運動の表し方）＋ 第2章（力と運動の法則）
 */
(function (Sagredo) {
  'use strict';
  if (!Sagredo) return;

  Sagredo.registerCatalog({
    chapters: [
      { id: 1, title: '第1章：運動の表し方' },
      { id: 2, title: '第2章：力と運動の法則' }
    ],
    units: [
      { id: '1-1', chapter: 1, order: 1,  title: '変位と移動距離',             subtitle: '道のり（スカラー）と変位（ベクトル）' },
      { id: '1-2', chapter: 1, order: 2,  title: '等速直線運動と慣性',         subtitle: '力がなくても動き続ける世界' },
      { id: '1-3', chapter: 1, order: 3,  title: '等加速度直線運動（横と縦の統一）', subtitle: 'v-tグラフの面積と90°回転の統一' },
      { id: '1-4', chapter: 1, order: 4,  title: '負の加速度',                 subtitle: '斜面を上って下りる間も一定の加速度' },
      { id: '1-5', chapter: 1, order: 5,  title: '相対速度',                   subtitle: '観測者の座標系に乗り換える' },
      { id: '1-6', chapter: 1, order: 6,  title: '落体の運動・斜方投射',       subtitle: '放物運動・落体運動の完全統一', aliases: ['projectile'] },
      { id: '2-1', chapter: 2, order: 7,  title: '質量と重さの違い',           subtitle: '動きにくさ（不変）と重力（場所依存）' },
      { id: '2-2', chapter: 2, order: 8,  title: '力の見つけ方',               subtitle: '重力＋接触点スキャンで見落とさない' },
      { id: '2-3', chapter: 2, order: 9,  title: 'つり合いと作用・反作用',     subtitle: '1物体上の2力 vs 2物体間のペア' },
      { id: '2-4', chapter: 2, order: 10, title: '斜面上の力の分解',           subtitle: '傾けた座標軸と mg sinθ / mg cosθ' },
      { id: '2-5', chapter: 2, order: 11, title: '静止摩擦力と動摩擦力',       subtitle: 'F-fグラフと動き出す瞬間の限界' },
      { id: '2-6', chapter: 2, order: 12, title: '2物体の運動',                subtitle: '一体として見る ⇄ 分離して内力を見る' }
    ]
  });
})(window.Sagredo);
