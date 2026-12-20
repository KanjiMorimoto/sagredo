/**
 * Unit 1-4: 等加速度直線運動（横と縦の統一）
 * 3段階視点：
 *   0%  生徒の目：3つの公式を別々に暗記する世界
 * 100%  物理の先生の目①（v-tグラフの面積）：長方形 v0*t（青）＋ 三角形 ½at²（赤）の幾何学的和
 * 200%  物理の先生の目②（横と縦の統一）：水平の加速と鉛直の落下は「90°傾けただけの同じ式」！
 */
(function (Sagredo) {
  'use strict';
  if (!Sagredo) return;

  var M = Sagredo.math;
  var D = Sagredo.draw;

  var T_TOTAL = 3.0;
  var params = { v0: 4, a: 4 };
  var coreApi = null;
  var ui = { v0Slider: null, v0Val: null, aSlider: null, aVal: null };

  function computeState(t) {
    var ct = M.clamp(t, 0, T_TOTAL);
    var v = params.v0 + params.a * ct;
    var rectArea = params.v0 * ct;
    var triArea = 0.5 * params.a * ct * ct;
    var x = rectArea + triArea;
    return {
      t: ct,
      v: v,
      rectArea: rectArea,
      triArea: triArea,
      x: x,
      isAtMid: Math.abs(ct - 2.0) < 0.04
    };
  }

  function render(ctx, width, height, phys, lens) {
    var isNarrow = width < 560;
    var p1 = M.clamp(lens, 0, 1);
    var p2 = M.clamp(lens - 1, 0, 1);

    var everydayAlpha = 1 - M.smoothstep(0.08, 0.72, p1);
    var stage1Alpha = M.smoothstep(0.25, 0.85, p1) * (1 - M.smoothstep(0.08, 0.65, p2));
    var stage2Alpha = M.smoothstep(0.25, 0.85, p2);

    // -----------------------------------------------------------------------
    // 0%: Everyday Road & Formula Memorization Anxiety
    // -----------------------------------------------------------------------
    if (everydayAlpha > 0.005) {
      ctx.save();
      ctx.globalAlpha = everydayAlpha;

      var roadY = height * 0.65;
      var sky = ctx.createLinearGradient(0, 0, 0, roadY);
      sky.addColorStop(0, '#EDF5FC');
      sky.addColorStop(1, '#FAFBFD');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, roadY);

      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(0, roadY, width, height - roadY);

      var maxX = Math.max(20, params.v0 * T_TOTAL + 0.5 * params.a * T_TOTAL * T_TOTAL);
      var sx = 46 + (phys.x / maxX) * (width - 96);

      // Simple sleek car
      ctx.fillStyle = '#3B6BA5';
      D.roundRect(ctx, sx - 18, roadY - 16, 36, 12, 4);
      ctx.fill();
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.arc(sx - 10, roadY - 3, 4, 0, Math.PI * 2);
      ctx.arc(sx + 10, roadY - 3, 4, 0, Math.PI * 2);
      ctx.fill();

      // Floating "formula memorization" cloud
      D.pillLabel(
        ctx,
        'x = v₀t + ½at² … どうして ½ がつくの？丸暗記？',
        width * 0.5,
        height * 0.28,
        { bg: 'rgba(255, 251, 235, 0.94)', border: '#F59E0B', color: '#B45309', size: isNarrow ? 10.5 : 12 }
      );
      D.pillLabel(
        ctx,
        '進んだ距離：' + phys.x.toFixed(1) + ' m / 現在の速さ：' + phys.v.toFixed(1) + ' m/s',
        width * 0.5,
        roadY + 34,
        { bg: 'rgba(255,255,255,0.92)', border: '#CBD5E1', color: '#475569', size: 11 }
      );

      ctx.restore();
    }

    // -----------------------------------------------------------------------
    // 100%: Stage 1 — v-t Graph Geometric Area = Blue Rectangle (v0*t) + Red Triangle (½at²)
    // -----------------------------------------------------------------------
    if (stage1Alpha > 0.005) {
      ctx.save();
      ctx.globalAlpha = stage1Alpha;

      // Top Track showing Blue v0*t + Red ½at² physically laid out in space!
      var trackLeft = isNarrow ? 34 : 56;
      var trackRight = width - (isNarrow ? 26 : 56);
      var trackY = isNarrow ? 66 : 74;
      var maxDist = Math.max(18, params.v0 * T_TOTAL + 0.5 * params.a * T_TOTAL * T_TOTAL + 2);
      var pxPerM = (trackRight - trackLeft) / maxDist;

      D.arrow(ctx, trackLeft - 6, trackY, trackRight + 8, trackY, { color: '#334155', lineWidth: 1.5, headLen: 7, headWidth: 5 });
      var xRectEnd = trackLeft + phys.rectArea * pxPerM;
      var xTotalEnd = trackLeft + phys.x * pxPerM;

      // Blue bar on track: v0 * t
      if (phys.rectArea > 0.2) {
        D.arrow(ctx, trackLeft, trackY - 12, xRectEnd, trackY - 12, { color: '#2563EB', lineWidth: 3.2, headLen: 8, headWidth: 5.5 });
      }
      // Red bar on track: ½ a t²
      if (phys.triArea > 0.2) {
        D.arrow(ctx, xRectEnd, trackY - 12, xTotalEnd, trackY - 12, { color: '#D9483B', lineWidth: 3.2, headLen: 8, headWidth: 5.5 });
      }
      // Point mass
      ctx.fillStyle = '#16243D';
      ctx.beginPath();
      ctx.arc(xTotalEnd, trackY, 5.2, 0, Math.PI * 2);
      ctx.fill();

      // Bottom v-t Graph showing exact same Blue Rectangle + Red Triangle!
      var gLeft = isNarrow ? 44 : 84;
      var gRight = width - (isNarrow ? 24 : 185);
      var gTop = trackY + 34;
      var gBot = height - 28;
      var gW = Math.max(120, gRight - gLeft);
      var gH = Math.max(70, gBot - gTop);
      var vMax = Math.max(16, params.v0 + params.a * T_TOTAL + 2);

      var toGt = function (tt) { return gLeft + (tt / T_TOTAL) * gW; };
      var toGv = function (vv) { return gBot - (vv / vMax) * gH; };

      var curGt = toGt(phys.t);
      var yV0 = toGv(params.v0);
      var yCurV = toGv(phys.v);

      // Shaded Blue Rectangle = v0 * t
      if (phys.t > 0.02 && params.v0 > 0) {
        ctx.fillStyle = 'rgba(37, 99, 235, 0.16)';
        ctx.fillRect(gLeft, yV0, curGt - gLeft, gBot - yV0);
        ctx.strokeStyle = 'rgba(37, 99, 235, 0.55)';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(gLeft, yV0, curGt - gLeft, gBot - yV0);
      }

      // Shaded Red Triangle = ½ * t * (a*t) = ½ a t²
      if (phys.t > 0.02 && params.a > 0) {
        ctx.fillStyle = 'rgba(217, 72, 59, 0.18)';
        ctx.beginPath();
        ctx.moveTo(gLeft, yV0);
        ctx.lineTo(curGt, yV0);
        ctx.lineTo(curGt, yCurV);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(217, 72, 59, 0.65)';
        ctx.lineWidth = 1.3;
        ctx.stroke();
      }

      // Axes
      D.arrow(ctx, gLeft - 4, gBot, gRight + 10, gBot, { color: '#334155', lineWidth: 1.5, headLen: 7, headWidth: 5 });
      D.arrow(ctx, gLeft, gBot + 4, gLeft, gTop - 8, { color: '#334155', lineWidth: 1.5, headLen: 7, headWidth: 5 });
      D.mathLabel(ctx, 't', '', gRight + 10, gBot + 11, { color: '#334155', size: 11.5, align: 'right' });
      D.mathLabel(ctx, 'v', '', gLeft - 8, gTop - 4, { color: '#16243D', size: 12, align: 'right' });
      D.mathLabel(ctx, 'v', '0', gLeft - 7, yV0, { color: '#1D4ED8', size: 11.5, align: 'right' });

      // Full v-t line
      ctx.strokeStyle = '#1D3557';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(toGt(0), yV0);
      ctx.lineTo(toGt(T_TOTAL), toGv(params.v0 + params.a * T_TOTAL));
      ctx.stroke();

      // Area labels inside shapes
      if (curGt - gLeft > 42) {
        if (gBot - yV0 > 18) {
          ctx.fillStyle = '#1D4ED8';
          ctx.font = '700 11px "Plus Jakarta Sans", "Noto Sans JP", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('長方形 = v₀t (' + phys.rectArea.toFixed(1) + 'm)', (gLeft + curGt) * 0.5, (yV0 + gBot) * 0.5);
        }
        if (yV0 - yCurV > 22) {
          ctx.fillStyle = '#C83226';
          ctx.font = '700 11px "Plus Jakarta Sans", "Noto Sans JP", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('三角形 = ½at² (' + phys.triArea.toFixed(1) + 'm)', gLeft + (curGt - gLeft) * 0.65, yV0 - (yV0 - yCurV) * 0.34);
        }
      }

      // Desktop right summary card
      if (!isNarrow) {
        var cxCard = gRight + 92;
        D.pillLabel(ctx, '面積 ＝ 進んだ変位 x', cxCard, gTop + 16, { bg: '#F8FAFC', border: '#CBD5E1', color: '#16243D', size: 11 });
        D.pillLabel(ctx, '青：v₀t = ' + phys.rectArea.toFixed(1) + ' m', cxCard, gTop + 44, { bg: '#EFF6FF', border: '#93C5FD', color: '#1D4ED8', size: 11 });
        D.pillLabel(ctx, '赤：½at² = ' + phys.triArea.toFixed(1) + ' m', cxCard, gTop + 72, { bg: '#FEF2F2', border: '#FCA5A5', color: '#C83226', size: 11 });
        D.pillLabel(ctx, '合計 x = ' + phys.x.toFixed(1) + ' m', cxCard, gTop + 102, { bg: '#1D3557', border: '#1D3557', color: '#FFFFFF', size: 11 });
      }

      ctx.restore();
    }

    // -----------------------------------------------------------------------
    // 200%: Stage 2 — Horizontal UATM vs Vertical Fall (Rotated 90°, IDENTICAL Equation!)
    // -----------------------------------------------------------------------
    if (stage2Alpha > 0.005) {
      ctx.save();
      ctx.globalAlpha = stage2Alpha;

      var midX = width * 0.5;
      // Vertical divider between Horizontal (left) and Vertical (right)
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(Math.round(midX) + 0.5, 42);
      ctx.lineTo(Math.round(midX) + 0.5, height - 16);
      ctx.stroke();

      // Shared normalized displacement scale (0 .. maxD) so both lengths match identically!
      var maxD = Math.max(18, params.v0 * T_TOTAL + 0.5 * params.a * T_TOTAL * T_TOTAL);
      var spanPx = Math.min(midX - 48, height - 102);
      var scale = spanPx / maxD;

      var bluePx = phys.rectArea * scale;
      var redPx = phys.triArea * scale;

      // LEFT: Horizontal UATM (x = v0*t + ½at²)
      ctx.fillStyle = '#16243D';
      ctx.font = '700 ' + (isNarrow ? '11px' : '12.5px') + ' "Noto Sans JP", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('横の等加速度運動', midX * 0.5, 52);
      ctx.fillStyle = '#475569';
      ctx.font = '600 10.5px "Plus Jakarta Sans", "Noto Sans JP", sans-serif';
      ctx.fillText('x = v₀t + ½at²', midX * 0.5, 69);

      var hStartX = midX * 0.5 - spanPx * 0.5;
      var hY = height * 0.56;
      D.arrow(ctx, hStartX - 6, hY, hStartX + spanPx + 14, hY, { color: '#64748B', lineWidth: 1.4, headLen: 7, headWidth: 5 });

      if (bluePx >= 3) {
        D.arrow(ctx, hStartX, hY - 16, hStartX + bluePx, hY - 16, { color: '#2563EB', lineWidth: 3, headLen: 8, headWidth: 5.5 });
      }
      if (redPx >= 3) {
        D.arrow(ctx, hStartX + bluePx, hY - 16, hStartX + bluePx + redPx, hY - 16, { color: '#D9483B', lineWidth: 3, headLen: 8, headWidth: 5.5 });
      }
      ctx.fillStyle = '#16243D';
      ctx.beginPath();
      ctx.arc(hStartX + bluePx + redPx, hY, 5.5, 0, Math.PI * 2);
      ctx.fill();

      // RIGHT: Vertical Downward Throw / Free Fall (y = v0*t + ½gt², rotated 90°!)
      ctx.fillStyle = '#16243D';
      ctx.font = '700 ' + (isNarrow ? '11px' : '12.5px') + ' "Noto Sans JP", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('縦の落下運動（a = g）', midX + midX * 0.5, 52);
      ctx.fillStyle = '#C83226';
      ctx.font = '600 10.5px "Plus Jakarta Sans", "Noto Sans JP", sans-serif';
      ctx.fillText('y = v₀t + ½gt²（90°回転しただけ！）', midX + midX * 0.5, 69);

      var vX = midX + midX * 0.5 - 10;
      var vStartY = 86;
      D.arrow(ctx, vX, vStartY - 4, vX, vStartY + spanPx + 12, { color: '#64748B', lineWidth: 1.4, headLen: 7, headWidth: 5 });

      if (bluePx >= 3) {
        D.arrow(ctx, vX + 16, vStartY, vX + 16, vStartY + bluePx, { color: '#2563EB', lineWidth: 3, headLen: 8, headWidth: 5.5 });
        D.mathLabel(ctx, 'v', '0', vX + 24, vStartY + bluePx * 0.5, { color: '#1D4ED8', size: 11.5, suffix: ' t' });
      }
      if (redPx >= 3) {
        D.arrow(ctx, vX + 16, vStartY + bluePx, vX + 16, vStartY + bluePx + redPx, { color: '#D9483B', lineWidth: 3, headLen: 8, headWidth: 5.5 });
        ctx.fillStyle = '#C83226';
        ctx.font = '600 11px "Plus Jakarta Sans", "Noto Sans JP", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('½gt²', vX + 24, vStartY + bluePx + redPx * 0.5);
      }
      ctx.fillStyle = '#16243D';
      ctx.beginPath();
      ctx.arc(vX, vStartY + bluePx + redPx, 5.5, 0, Math.PI * 2);
      ctx.fill();

      // Center unification pill
      D.pillLabel(ctx, '90°回転 ＝ 完全に同じ仕組み', midX, height - 20, {
        bg: 'rgba(254, 242, 242, 0.96)',
        border: '#FCA5A5',
        color: '#C83226',
        size: isNarrow ? 10 : 11
      });

      ctx.restore();
    }
  }

  function syncUI() {
    if (!ui.v0Slider) return;
    ui.v0Slider.value = String(params.v0);
    ui.v0Val.textContent = params.v0 + ' m/s';
    ui.aSlider.value = String(params.a);
    ui.aVal.textContent = params.a + ' m/s²';
  }

  var unitDef = {
    id: '1-4',
    code: '1-4',
    chapter: 1,
    order: 4,
    title: '等加速度直線運動（横と縦の統一）',
    subtitle: 'v-tグラフの面積と90°回転の統一',
    status: 'available',
    paramToggleLabel: 'v₀・a を操作',

    perspectives: [
      { id: 'student', value: 0, percentLabel: '0%', label: '生徒の目', shortLabel: '生徒の目', sublabel: '公式の丸暗記', badgeText: '日常の読み方', tone: 'student' },
      { id: 'area', value: 1, percentLabel: '100%', label: '物理の先生の目①', shortLabel: '先生の目①', sublabel: 'v-tグラフの面積', badgeText: '物理の読み方①（面積＝変位）', tone: 'teacher1' },
      { id: 'unify', value: 2, percentLabel: '200%', label: '物理の先生の目②', shortLabel: '先生の目②', sublabel: '横と縦を統一', badgeText: '物理の読み方②（横も縦も同じ式）', tone: 'teacher2' }
    ],

    problem: [
      { html: '初速度 <i class="math-var">v</i><span class="math-sub">0</span>', role: 'quantity', tag: '長方形の高さ（青）' },
      { text: '、', role: 'plain' },
      { html: '一定の加速度 <i class="math-var">a</i>', role: 'premise', tag: 'グラフの傾き（赤の三角形）', tag2: '縦にすれば重力加速度 g' },
      { text: ' で等加速度直線運動をする物体が、時刻 ', role: 'plain' },
      { html: '<i class="math-var">t</i> までに進む変位', role: 'quantity', tag: '台形の面積 = v₀t + ½at²', tag2: '横も縦も全く同じ式' },
      { text: ' を求めよ。', role: 'plain' }
    ],

    getProblemNote: function (lens) {
      var alpha = M.smoothstep(1.3, 1.85, lens);
      if (alpha <= 0.02) return null;
      return { text: '本質：自由落下も鉛直投げ下ろしも、横の等加速度運動を90°傾けただけ', alpha: alpha };
    },

    duration: T_TOTAL,
    defaultTime: 0,
    keyPoints: [
      { id: 'mid', label: 't = 2.0 s で比較', time: 2.0 }
    ],

    shouldAutoOpenParamPanel: function (lens) {
      return lens >= 0.8;
    },

    mountParamPanel: function (container, api) {
      coreApi = api;
      container.innerHTML =
        '<div class="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-5">' +
          '<label class="flex items-center gap-2">' +
            '<span class="text-[11px] font-semibold text-cobalt shrink-0 min-w-[64px]">初速度 <i class="math-var">v</i><span class="math-sub">0</span></span>' +
            '<input type="range" data-role="v0" min="0" max="10" step="1" value="4" class="param-range flex-1">' +
            '<span data-role="v0-val" class="font-display text-[11px] font-bold tabular-nums text-navy min-w-[46px] text-right">4 m/s</span>' +
          '</label>' +
          '<label class="flex items-center gap-2">' +
            '<span class="text-[11px] font-semibold text-vermilion shrink-0 min-w-[64px]">加速度 <i class="math-var">a</i></span>' +
            '<input type="range" data-role="a" min="0" max="10" step="1" value="4" class="param-range flex-1">' +
            '<span data-role="a-val" class="font-display text-[11px] font-bold tabular-nums text-navy min-w-[54px] text-right">4 m/s²</span>' +
          '</label>' +
        '</div>';

      ui.v0Slider = container.querySelector('[data-role="v0"]');
      ui.v0Val = container.querySelector('[data-role="v0-val"]');
      ui.aSlider = container.querySelector('[data-role="a"]');
      ui.aVal = container.querySelector('[data-role="a-val"]');

      ui.v0Slider.addEventListener('input', function () {
        params.v0 = parseFloat(ui.v0Slider.value);
        syncUI();
        api.refreshUnit({ prevDuration: T_TOTAL, timeMode: 'preserveRatio' });
      });
      ui.aSlider.addEventListener('input', function () {
        params.a = parseFloat(ui.aSlider.value);
        syncUI();
        api.refreshUnit({ prevDuration: T_TOTAL, timeMode: 'preserveRatio' });
      });
      syncUI();
    },

    updateParamPanel: syncUI,

    legend: [
      { color: '#2563EB', html: '長方形 <i class="math-var">v</i><span class="math-sub">0</span><i class="math-var">t</i>（等速分）' },
      { color: '#D9483B', html: '三角形 ½<i class="math-var">at</i><sup>2</sup>（加速分）' }
    ],

    computeState: computeState,

    timeFromCanvasPoint: function (cx, cy, width) {
      return M.clamp((cx / Math.max(1, width)) * T_TOTAL, 0, T_TOTAL);
    },

    getCaption: function (phys, lens) {
      if (lens >= 1.65) {
        return {
          tone: 'teacher2',
          text: '横と縦の統一',
          html: '横の <span class="text-cobalt">v₀t</span>＋<span class="text-vermilion">½at²</span> と縦の落体運動は、向きを90°変えただけの同一法則'
        };
      }
      if (lens >= 0.7 && lens <= 1.3 && phys.isAtMid) {
        return {
          tone: 'teacher',
          text: '面積の分解',
          html: '公式の「½」の正体は <span class="text-vermilion">v-t グラフの三角形の面積（底辺×高さ÷2）</span>'
        };
      }
      return null;
    },

    render: render
  };

  Sagredo.registerUnit(unitDef);
})(window.Sagredo);
