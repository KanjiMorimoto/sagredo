/**
 * Unit 2-6: 2物体の運動（Two-Body Coupled Motion: System View vs. Exploded Internal Force）
 * 3段階視点：
 *   0%  生徒の目：接した2つの箱A・Bを左から押す。「力 F がBにも直接伝わっている？」と誤解しやすい
 * 100%  物理の先生の目①（一体として見る）：A＋Bを1つの塊 (mA+mB) と見なし、加速度 a = F / (mA+mB) を一発で求める
 * 200%  物理の先生の目②（分離して内力を見る）：AとBを左右に分離し、隠れていた作用・反作用の内力 R（または糸の張力 T）を可視化！
 */
(function (Sagredo) {
  'use strict';
  if (!Sagredo) return;

  var M = Sagredo.math;
  var D = Sagredo.draw;

  var T_TOTAL = 3.2;
  var params = {
    mA: 4,
    mB: 2,
    F: 18,
    mode: 'push' // 'push' (押し合う内力 R) | 'string' (糸で引く張力 T)
  };

  var derived = {};
  var coreApi = null;
  var ui = { mASlider: null, mAVal: null, mBSlider: null, mBVal: null, fSlider: null, fVal: null, btnPush: null, btnString: null };

  function recompute() {
    var totalM = params.mA + params.mB;
    var a = params.F / totalM;
    // If pushing A from left -> B is front mass (R = mB * a).
    // If pulling B from right with string -> A is trailing mass (T = mA * a).
    var internalF = params.mode === 'push' ? params.mB * a : params.mA * a;
    derived = {
      totalM: totalM,
      a: a,
      internalF: internalF
    };
  }

  function computeState(t) {
    var ct = M.clamp(t, 0, T_TOTAL);
    var x = 0.5 * derived.a * ct * ct;
    var v = derived.a * ct;
    return {
      t: ct,
      x: x,
      v: v,
      a: derived.a,
      internalF: derived.internalF,
      isAtMid: Math.abs(ct - 1.6) < 0.05
    };
  }

  function render(ctx, width, height, phys, lens) {
    var isNarrow = width < 540;
    var p1 = M.clamp(lens, 0, 1);
    var p2 = M.clamp(lens - 1, 0, 1);

    var everydayAlpha = 1 - M.smoothstep(0.08, 0.72, p1);
    var systemAlpha = M.smoothstep(0.25, 0.85, p1) * (1 - M.smoothstep(0.08, 0.65, p2));
    var splitAlpha = M.smoothstep(0.20, 0.85, p2);

    var floorY = height * 0.66;
    var wA = M.lerp(36, isNarrow ? 54 : 68, (params.mA - 1) / 7);
    var hA = M.lerp(30, isNarrow ? 44 : 54, (params.mA - 1) / 7);
    var wB = M.lerp(36, isNarrow ? 54 : 68, (params.mB - 1) / 7);
    var hB = M.lerp(30, isNarrow ? 44 : 54, (params.mB - 1) / 7);

    // Map physical displacement into visible track
    var maxX = 0.5 * derived.a * T_TOTAL * T_TOTAL;
    var trackL = isNarrow ? 54 : 84;
    var trackR = width - (isNarrow ? 64 : 110);
    var travelFrac = maxX > 0.1 ? M.clamp(phys.x / maxX, 0, 1) : 0;
    // Keep centered nicely when split view is active so both exploded boxes fit generously!
    var baseCenterX = M.lerp(trackL + 46 + travelFrac * Math.max(40, trackR - trackL - 100), width * 0.48, splitAlpha * 0.72);

    // Horizontal separation gap in Stage 2 (200% Exploded Free-Body View!)
    var baseGap = params.mode === 'string' ? (isNarrow ? 26 : 38) : 0;
    var explodeGap = M.lerp(baseGap, isNarrow ? 56 : 92, splitAlpha);

    var rightEdgeA = baseCenterX - explodeGap * 0.5;
    var leftEdgeB = baseCenterX + explodeGap * 0.5;
    var cxA = rightEdgeA - wA * 0.5;
    var cyA = floorY - hA * 0.5;
    var cxB = leftEdgeB + wB * 0.5;
    var cyB = floorY - hB * 0.5;

    // 1. Floor & Backdrop
    ctx.save();
    if (everydayAlpha > 0.01) {
      ctx.globalAlpha = everydayAlpha;
      ctx.fillStyle = '#F5F8FC';
      ctx.fillRect(0, 0, width, floorY);
      ctx.fillStyle = '#E6F0F7';
      ctx.fillRect(0, floorY, width, height - floorY);
      ctx.globalAlpha = 1;
    }

    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(18, floorY);
    ctx.lineTo(width - 18, floorY);
    ctx.stroke();

    // String connecting A and B in 'string' mode
    if (params.mode === 'string') {
      ctx.strokeStyle = splitAlpha > 0.4 ? 'rgba(100, 116, 139, 0.35)' : '#334155';
      ctx.lineWidth = 2;
      if (splitAlpha > 0.4) ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(rightEdgeA, floorY - Math.min(hA, hB) * 0.5);
      ctx.lineTo(leftEdgeB, floorY - Math.min(hA, hB) * 0.5);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 2. Stage 1 (100%): Dotted System Envelope wrapping A + B as ONE mass (mA + mB)!
    if (systemAlpha > 0.02) {
      ctx.save();
      ctx.globalAlpha = systemAlpha;
      var envL = rightEdgeA - wA - 10;
      var envR = leftEdgeB + wB + 10;
      var envTop = floorY - Math.max(hA, hB) - 12;
      ctx.fillStyle = 'rgba(29, 53, 87, 0.06)';
      ctx.strokeStyle = '#1D3557';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      D.roundRect(ctx, envL, envTop, envR - envL, floorY - envTop + 4, 10);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);

      D.pillLabel(
        ctx,
        '一体として見る：総質量 mA + mB = ' + derived.totalM + ' kg → a = F / (mA+mB) = ' + derived.a.toFixed(2) + ' m/s²',
        width * 0.5,
        Math.max(46, envTop - 22),
        { bg: 'rgba(239, 246, 255, 0.96)', border: '#93C5FD', color: '#1D3557', size: isNarrow ? 9.5 : 11 }
      );
      ctx.restore();
    }

    // 3. Draw Blocks A & B
    ctx.fillStyle = M.mixRGB([194, 155, 111], [219, 234, 254], Math.max(systemAlpha, splitAlpha));
    ctx.strokeStyle = '#1D3557';
    ctx.lineWidth = 1.8;
    D.roundRect(ctx, rightEdgeA - wA, floorY - hA, wA, hA, 5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = M.mixRGB([165, 188, 210], [224, 242, 254], Math.max(systemAlpha, splitAlpha));
    ctx.strokeStyle = '#0369A1';
    ctx.lineWidth = 1.8;
    D.roundRect(ctx, leftEdgeB, floorY - hB, wB, hB, 5);
    ctx.fill();
    ctx.stroke();

    // Mass labels inside A & B
    ctx.fillStyle = '#16243D';
    ctx.font = '700 11.5px "Plus Jakarta Sans", "Noto Sans JP", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('A (' + params.mA + 'kg)', cxA, cyA);
    ctx.fillText('B (' + params.mB + 'kg)', cxB, cyB);

    // 4. External Applied Force F (always visible!)
    var fScale = isNarrow ? 2.2 : 2.8;
    var fPx = params.F * fScale;
    var midForceY = floorY - Math.min(hA, hB) * 0.5;

    if (params.mode === 'push') {
      // Pushing A from the left
      D.arrow(ctx, rightEdgeA - wA - fPx - 4, midForceY, rightEdgeA - wA - 2, midForceY, {
        color: '#2563EB',
        lineWidth: 3.0,
        headLen: 10,
        headWidth: 6.5
      });
      D.mathLabel(ctx, 'F', '', rightEdgeA - wA - fPx * 0.5, midForceY - 16, {
        color: '#1D4ED8',
        size: 13,
        align: 'center',
        suffix: ' = ' + params.F + ' N'
      });
    } else {
      // Pulling B from the right
      D.arrow(ctx, leftEdgeB + wB + 2, midForceY, leftEdgeB + wB + fPx + 4, midForceY, {
        color: '#2563EB',
        lineWidth: 3.0,
        headLen: 10,
        headWidth: 6.5
      });
      D.mathLabel(ctx, 'F', '', leftEdgeB + wB + fPx * 0.5, midForceY - 16, {
        color: '#1D4ED8',
        size: 13,
        align: 'center',
        suffix: ' = ' + params.F + ' N'
      });
    }

    // 5. Stage 2 (200%): Exploded Internal Action-Reaction Force Pair (R or T)!
    if (splitAlpha > 0.04) {
      ctx.save();
      ctx.globalAlpha = splitAlpha;

      var intPx = Math.max(16, derived.internalF * fScale);
      var intSym = params.mode === 'push' ? 'R' : 'T';
      var intName = params.mode === 'push' ? '押し合う力 R' : '糸の張力 T';

      if (params.mode === 'push') {
        // Force ON B (A pushes B rightward)
        D.arrow(ctx, leftEdgeB - intPx, midForceY, leftEdgeB - 2, midForceY, {
          color: '#D9483B',
          lineWidth: 2.8,
          headLen: 9,
          headWidth: 6
        });
        // Reaction ON A (B pushes A back leftward!)
        D.arrow(ctx, rightEdgeA + intPx, midForceY - 14, rightEdgeA + 2, midForceY - 14, {
          color: '#D9483B',
          lineWidth: 2.8,
          headLen: 9,
          headWidth: 6
        });
      } else {
        // String tension ON A (rightward)
        D.arrow(ctx, rightEdgeA + 2, midForceY, rightEdgeA + intPx, midForceY, {
          color: '#D9483B',
          lineWidth: 2.8,
          headLen: 9,
          headWidth: 6
        });
        // String tension ON B (leftward)
        D.arrow(ctx, leftEdgeB - 2, midForceY - 14, leftEdgeB - intPx, midForceY - 14, {
          color: '#D9483B',
          lineWidth: 2.8,
          headLen: 9,
          headWidth: 6
        });
      }

      D.pillLabel(
        ctx,
        '内力（作用・反作用）' + intName + ' = ' + derived.internalF.toFixed(1) + ' N',
        baseCenterX,
        floorY - Math.max(hA, hB) - 24,
        { bg: 'rgba(254, 242, 242, 0.96)', border: '#FCA5A5', color: '#C83226', size: isNarrow ? 10 : 11.5 }
      );

      // Equations of motion for A and B cleanly beneath floor!
      var eqA = params.mode === 'push'
        ? 'A の運動方程式：' + params.mA + 'a = F − ' + intSym + ' = ' + params.F + ' − ' + derived.internalF.toFixed(1)
        : 'A の運動方程式：' + params.mA + 'a = ' + intSym + ' = ' + derived.internalF.toFixed(1) + ' N';
      var eqB = params.mode === 'push'
        ? 'B の運動方程式：' + params.mB + 'a = ' + intSym + ' = ' + derived.internalF.toFixed(1) + ' N'
        : 'B の運動方程式：' + params.mB + 'a = F − ' + intSym + ' = ' + params.F + ' − ' + derived.internalF.toFixed(1);

      D.pillLabel(ctx, eqA, width * (isNarrow ? 0.5 : 0.28), floorY + (isNarrow ? 24 : 36), {
        bg: 'rgba(239, 246, 255, 0.94)',
        border: '#93C5FD',
        color: '#1D4ED8',
        size: isNarrow ? 9.5 : 10.5
      });
      D.pillLabel(ctx, eqB, width * (isNarrow ? 0.5 : 0.72), floorY + (isNarrow ? 50 : 36), {
        bg: 'rgba(254, 242, 242, 0.94)',
        border: '#FCA5A5',
        color: '#C83226',
        size: isNarrow ? 9.5 : 10.5
      });

      ctx.restore();
    }

    // Acceleration arrow shown cleanly below top caption pill in Teacher's Eye 1 & 2
    var accAlpha = M.smoothstep(0.35, 0.85, p1);
    if (accAlpha > 0.05) {
      ctx.save();
      ctx.globalAlpha = accAlpha;
      var accY = isNarrow ? 76 : 66;
      var aLen = M.clamp(derived.a * 10, 20, 60);
      D.arrow(ctx, baseCenterX - aLen * 0.5 - 30, accY, baseCenterX + aLen * 0.5 - 30, accY, {
        color: '#0F766E',
        lineWidth: 2.2,
        headLen: 8,
        headWidth: 5.2
      });
      D.mathLabel(ctx, 'a', '', baseCenterX + aLen * 0.5 - 24, accY, {
        color: '#0F766E',
        size: 12,
        align: 'left',
        suffix: ' = ' + derived.a.toFixed(2) + ' m/s²（A・B共通）'
      });
      ctx.restore();
    }

    ctx.restore();
  }

  function syncUI() {
    if (!ui.mASlider) return;
    ui.mASlider.value = String(params.mA);
    ui.mAVal.textContent = params.mA + ' kg';
    ui.mBSlider.value = String(params.mB);
    ui.mBVal.textContent = params.mB + ' kg';
    ui.fSlider.value = String(params.F);
    ui.fVal.textContent = params.F + ' N';

    ui.btnPush.className = params.mode === 'push'
      ? 'px-2.5 py-1 rounded-lg text-[11px] font-bold bg-cobalt text-white border border-cobalt cursor-pointer'
      : 'px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-50 hover:bg-slate-100 text-slate-600 border border-slate-200 cursor-pointer';
    ui.btnString.className = params.mode === 'string'
      ? 'px-2.5 py-1 rounded-lg text-[11px] font-bold bg-cobalt text-white border border-cobalt cursor-pointer'
      : 'px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-50 hover:bg-slate-100 text-slate-600 border border-slate-200 cursor-pointer';
  }

  function updateAll(mode) {
    recompute();
    syncUI();
    if (coreApi) coreApi.refreshUnit({ prevDuration: T_TOTAL, timeMode: mode || 'preserveRatio' });
  }

  var unitDef = {
    id: '2-6',
    code: '2-6',
    chapter: 2,
    order: 12,
    title: '2物体の運動',
    subtitle: '一体として見る ⇄ 分離して内力を見る',
    status: 'available',
    paramToggleLabel: 'mA・mB・F を操作',

    perspectives: [
      { id: 'student', value: 0, percentLabel: '0%', label: '生徒の目', shortLabel: '生徒の目', sublabel: '日常の見え方', badgeText: '日常の読み方', tone: 'student' },
      { id: 'system', value: 1, percentLabel: '100%', label: '物理の先生の目①', shortLabel: '先生の目①', sublabel: '一体として見る', badgeText: '物理の読み方①（全体の加速度）', tone: 'teacher1' },
      { id: 'split', value: 2, percentLabel: '200%', label: '物理の先生の目②', shortLabel: '先生の目②', sublabel: '分離して内力を見る', badgeText: '物理の読み方②（内力 R / 張力 T）', tone: 'teacher2' }
    ],

    problem: [
      { text: 'なめらかな水平面上で', role: 'premise', tag: '摩擦ゼロ' },
      { text: '接している質量 ', role: 'plain' },
      { html: '<i class="math-var">m</i><span class="math-sub">A</span> の物体Aと <i class="math-var">m</i><span class="math-sub">B</span> の物体B', role: 'quantity', tag: '一体 (mA+mB) で加速度 a を出す', tag2: '分離して内力 R を出す' },
      { text: 'を、左から一定の力 ', role: 'plain' },
      { html: '<i class="math-var">F</i> で押し続けた', role: 'quantity', tag: 'F が直接押すのは A だけ！' },
      { text: '。', role: 'plain' }
    ],

    getProblemNote: function (lens) {
      var alpha = M.smoothstep(1.3, 1.85, lens);
      if (alpha <= 0.02) return null;
      return { text: '本質：一体で全体の加速度 a を求め、分離して A・B 間の内力（作用・反作用）を解く', alpha: alpha };
    },

    duration: T_TOTAL,
    defaultTime: 0,
    keyPoints: [
      { id: 'mid', label: '加速中で止める', time: 1.6 }
    ],

    shouldAutoOpenParamPanel: function (lens) {
      return lens >= 0.8;
    },

    mountParamPanel: function (container, api) {
      coreApi = api;
      container.innerHTML =
        '<div class="flex flex-col gap-2">' +
          '<div class="flex items-center gap-1.5 flex-wrap">' +
            '<span class="text-[10.5px] font-semibold text-slate-400">つなぎ方：</span>' +
            '<button type="button" data-role="push">接して押す（内力 R）</button>' +
            '<button type="button" data-role="string">糸で引く（張力 T）</button>' +
          '</div>' +
          '<div class="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-4">' +
            '<label class="flex items-center gap-2">' +
              '<span class="text-[11px] font-semibold text-cobalt shrink-0">mA</span>' +
              '<input type="range" data-role="ma" min="1" max="8" step="1" value="4" class="param-range flex-1">' +
              '<span data-role="ma-val" class="font-display text-[11px] font-bold tabular-nums text-navy min-w-[34px] text-right">4 kg</span>' +
            '</label>' +
            '<label class="flex items-center gap-2">' +
              '<span class="text-[11px] font-semibold text-sky-700 shrink-0">mB</span>' +
              '<input type="range" data-role="mb" min="1" max="8" step="1" value="2" class="param-range flex-1">' +
              '<span data-role="mb-val" class="font-display text-[11px] font-bold tabular-nums text-navy min-w-[34px] text-right">2 kg</span>' +
            '</label>' +
            '<label class="flex items-center gap-2">' +
              '<span class="text-[11px] font-semibold text-vermilion shrink-0">力 F</span>' +
              '<input type="range" data-role="f" min="6" max="30" step="3" value="18" class="param-range flex-1">' +
              '<span data-role="f-val" class="font-display text-[11px] font-bold tabular-nums text-navy min-w-[36px] text-right">18 N</span>' +
            '</label>' +
          '</div>' +
        '</div>';

      ui.btnPush = container.querySelector('[data-role="push"]');
      ui.btnString = container.querySelector('[data-role="string"]');
      ui.mASlider = container.querySelector('[data-role="ma"]');
      ui.mAVal = container.querySelector('[data-role="ma-val"]');
      ui.mBSlider = container.querySelector('[data-role="mb"]');
      ui.mBVal = container.querySelector('[data-role="mb-val"]');
      ui.fSlider = container.querySelector('[data-role="f"]');
      ui.fVal = container.querySelector('[data-role="f-val"]');

      ui.btnPush.addEventListener('click', function () { params.mode = 'push'; updateAll('preserveRatio'); });
      ui.btnString.addEventListener('click', function () { params.mode = 'string'; updateAll('preserveRatio'); });
      ui.mASlider.addEventListener('input', function () { params.mA = parseFloat(ui.mASlider.value); updateAll('preserveRatio'); });
      ui.mBSlider.addEventListener('input', function () { params.mB = parseFloat(ui.mBSlider.value); updateAll('preserveRatio'); });
      ui.fSlider.addEventListener('input', function () { params.F = parseFloat(ui.fSlider.value); updateAll('preserveRatio'); });
      syncUI();
    },

    updateParamPanel: syncUI,

    computeState: computeState,

    timeFromCanvasPoint: function (cx, cy, width) {
      return M.clamp((cx / Math.max(1, width)) * T_TOTAL, 0, T_TOTAL);
    },

    getCaption: function (phys, lens) {
      if (lens >= 1.65) {
        return {
          tone: 'teacher2',
          text: '分離視点',
          html: params.mode === 'push'
            ? '外力 <span class="text-cobalt">F</span> が押すのはAだけ！Bを加速させるのは <span class="text-vermilion">AとBが押し合う内力 R = ' + derived.internalF.toFixed(1) + ' N</span>'
            : '外力 <span class="text-cobalt">F</span> が引くのはBだけ！Aを引くのは <span class="text-vermilion">糸の張力 T = ' + derived.internalF.toFixed(1) + ' N</span>'
        };
      }
      return null;
    },

    render: render
  };

  recompute();
  Sagredo.registerUnit(unitDef);
})(window.Sagredo);
