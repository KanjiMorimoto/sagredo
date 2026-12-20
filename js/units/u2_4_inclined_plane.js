/**
 * Unit 2-4: 斜面上の力の分解（Force Decomposition on an Inclined Plane）
 * 生徒の目（0%）：木製の斜面を箱がすべり下りる。「垂直抗力 N は mg と同じ？」と誤解しやすい
 * 物理の先生の目（100%）：斜面に沿って傾けた座標軸（x軸・y軸）が出現し、
 *   重力 mg（赤）が mg sinθ（すべり落ちる成分）と mg cosθ（斜面を押す成分）に分解され、
 *   垂直抗力 N が mg cosθ と正確につり合う（θ→90°で N→0 になる！）ことが一目でわかる！
 */
(function (Sagredo) {
  'use strict';
  if (!Sagredo) return;

  var M = Sagredo.math;
  var D = Sagredo.draw;

  var G = 9.8;
  var SLOPE_LEN = 14.0; // meters along slope
  var PRESETS = [
    { id: 'flat',   label: '水平 (0°)',    theta: 0 },
    { id: 'gentle', label: '30°（標準）',  theta: 30 },
    { id: 'mid',    label: '45°',          theta: 45 },
    { id: 'steep',  label: '60°（急斜面）', theta: 60 },
    { id: 'drop',   label: '90°（自由落下）', theta: 90 }
  ];

  var params = { thetaDeg: 30 };
  var derived = {};
  var coreApi = null;
  var ui = { thetaSlider: null, thetaVal: null, presetBtns: [] };

  function recompute() {
    var deg = M.clamp(params.thetaDeg, 0, 90);
    var rad = (deg * Math.PI) / 180;
    var a = G * Math.sin(rad);
    var tTotal = a > 0.15 ? Math.sqrt((2 * SLOPE_LEN) / a) : 3.0;
    derived = {
      deg: deg,
      rad: rad,
      sinT: Math.sin(rad),
      cosT: Math.cos(rad),
      a: a,
      tTotal: tTotal
    };
    unitDef.duration = tTotal;
    unitDef.keyPoints = [{ id: 'mid', label: '斜面の中ほどで止める', time: tTotal * 0.52 }];
  }

  function computeState(t) {
    var ct = M.clamp(t, 0, derived.tTotal);
    var s = derived.a > 0.15 ? 0.5 * derived.a * ct * ct : SLOPE_LEN * 0.25;
    var v = derived.a * ct;
    return {
      t: ct,
      s: M.clamp(s, 0, SLOPE_LEN),
      v: v,
      a: derived.a,
      isAtMid: Math.abs(ct - derived.tTotal * 0.52) < 0.04
    };
  }

  function render(ctx, width, height, phys, lens) {
    var isNarrow = width < 520;
    var everydayAlpha = 1 - M.smoothstep(0.08, 0.72, lens);
    var teacherAlpha = M.smoothstep(0.24, 0.85, lens);

    var rad = derived.rad;
    var baseY = height - (isNarrow ? 54 : 64);
    // Fit ramp cleanly across all angles 0°..90°
    var maxRampH = height - (isNarrow ? 104 : 118);
    var maxRampW = width - (isNarrow ? 90 : 250);
    var rampPx = Math.min(
      derived.sinT > 0.05 ? maxRampH / derived.sinT : maxRampW,
      derived.cosT > 0.05 ? maxRampW / derived.cosT : maxRampH,
      isNarrow ? 200 : 295
    );

    var rampRightX = width * (isNarrow ? 0.54 : 0.44) + (rampPx * derived.cosT) * 0.5;
    var rampTopX = rampRightX - rampPx * derived.cosT;
    var rampTopY = baseY - rampPx * derived.sinT;

    // Unit vectors: down-slope (ux, uy) and outward normal (nx, ny) in canvas coords (y down)
    var ux = derived.cosT;
    var uy = derived.sinT;
    var nx = derived.sinT;
    var ny = -derived.cosT;

    // 1. Everyday background & wooden ramp
    ctx.save();
    if (everydayAlpha > 0.005) {
      ctx.globalAlpha = everydayAlpha;
      var sky = ctx.createLinearGradient(0, 0, 0, baseY);
      sky.addColorStop(0, '#EDF5FC');
      sky.addColorStop(1, '#FAFBFD');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, baseY);
      ctx.fillStyle = '#EFECE2';
      ctx.fillRect(0, baseY, width, height - baseY);
      ctx.globalAlpha = 1;
    }

    // Horizontal ground line
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(20, baseY);
    ctx.lineTo(width - 20, baseY);
    ctx.stroke();

    // Ramp triangle (wood tint -> crisp technical triangle)
    if (derived.deg > 0 && derived.deg < 90) {
      ctx.fillStyle = M.mixRGB([232, 217, 194], [241, 245, 249], teacherAlpha);
      ctx.strokeStyle = M.mixRGB([161, 134, 98], [51, 65, 85], teacherAlpha);
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(rampTopX, rampTopY);
      ctx.lineTo(rampRightX, baseY);
      ctx.lineTo(rampTopX, baseY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Base angle θ arc at bottom-right corner
      var arcR = M.clamp(rampPx * 0.16, 20, 34);
      ctx.strokeStyle = '#1D4ED8';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(rampRightX, baseY, arcR, Math.PI, Math.PI + rad, false);
      ctx.stroke();
      D.mathLabel(
        ctx,
        'θ',
        '',
        rampRightX - Math.cos(rad * 0.5) * (arcR + 12),
        baseY - Math.sin(rad * 0.5) * (arcR + 10),
        { color: '#1D4ED8', size: 12.5, align: 'center' }
      );
    } else if (derived.deg === 90) {
      // Vertical wall reference at 90°
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(rampTopX, rampTopY);
      ctx.lineTo(rampTopX, baseY);
      ctx.stroke();
    }

    // 2. Block position along the ramp
    var frac = M.clamp(phys.s / SLOPE_LEN, 0.08, 0.78);
    var surfX = rampTopX + ux * (frac * rampPx);
    var surfY = rampTopY + uy * (frac * rampPx);

    var bw = isNarrow ? 34 : 42;
    var bh = isNarrow ? 24 : 28;
    var bx = surfX + nx * (bh / 2);
    var by = surfY + ny * (bh / 2);

    // 3. Teacher's Eye: Tilted Coordinate Axes centered on the block!
    if (teacherAlpha > 0.02) {
      ctx.save();
      ctx.globalAlpha = teacherAlpha * 0.72;
      var axisLen = isNarrow ? 58 : 76;
      // Parallel x-axis (down-slope)
      D.arrow(ctx, bx - ux * 36, by - uy * 36, bx + ux * axisLen, by + uy * axisLen, {
        color: '#94A3B8',
        lineWidth: 1.2,
        headLen: 6,
        headWidth: 4,
        dashed: [4, 3]
      });
      // Perpendicular y-axis (normal)
      D.arrow(ctx, bx - nx * 46, by - ny * 46, bx + nx * axisLen, by + ny * axisLen, {
        color: '#94A3B8',
        lineWidth: 1.2,
        headLen: 6,
        headWidth: 4,
        dashed: [4, 3]
      });
      ctx.restore();
    }

    // 4. Draw Block (rotated cleanly to slope angle)
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(rad);
    ctx.fillStyle = M.mixRGB([194, 155, 111], [239, 246, 255], teacherAlpha);
    ctx.strokeStyle = '#16243D';
    ctx.lineWidth = 1.8;
    D.roundRect(ctx, -bw / 2, -bh / 2, bw, bh, 4);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // 5. Teacher's Eye: Gravity mg -> Decomposed into mg sinθ (blue) & mg cosθ (slate-red) + Normal Force N (teal)!
    if (teacherAlpha > 0.02) {
      ctx.save();
      ctx.globalAlpha = teacherAlpha;

      var mgLen = isNarrow ? 58 : 74;
      var sinLen = mgLen * derived.sinT;
      var cosLen = mgLen * derived.cosT;

      // Component endpoints
      var parX = bx + ux * sinLen;
      var parY = by + uy * sinLen;
      var perpX = bx - nx * cosLen;
      var perpY = by - ny * cosLen;
      var mgEndX = bx;
      var mgEndY = by + mgLen;

      // Dotted decomposition rectangle
      if (sinLen > 4 && cosLen > 4) {
        ctx.strokeStyle = 'rgba(100, 116, 139, 0.48)';
        ctx.lineWidth = 1.1;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(parX, parY);
        ctx.lineTo(mgEndX, mgEndY);
        ctx.lineTo(perpX, perpY);
        ctx.stroke();
        ctx.setLineDash([]);

        // Similar angle θ arc between mg and mg cosθ!
        var rMini = 18;
        ctx.strokeStyle = 'rgba(217, 72, 59, 0.65)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(bx, by, rMini, Math.PI / 2, Math.PI / 2 + rad, false);
        ctx.stroke();
      }

      // A) Original Gravity mg (straight down, Vermilion)
      D.arrow(ctx, bx, by, mgEndX, mgEndY, {
        color: '#D9483B',
        lineWidth: 2.8,
        headLen: 9.5,
        headWidth: 6.2
      });
      D.mathLabel(ctx, 'mg', '', mgEndX - 8, mgEndY + 2, { color: '#C83226', size: 13, align: 'right' });

      // B) Parallel component mg sinθ (Cobalt Blue — driving acceleration!)
      if (sinLen >= 5) {
        D.arrow(ctx, bx, by, parX, parY, {
          color: '#2563EB',
          lineWidth: 2.6,
          headLen: 9,
          headWidth: 6
        });
        D.mathLabel(ctx, 'mg', '', parX + ux * 8 + 4, parY + uy * 8 - 4, {
          color: '#1D4ED8',
          size: 12,
          align: 'left',
          suffix: ' sinθ'
        });
      }

      // C) Perpendicular component mg cosθ (soft Vermilion)
      if (cosLen >= 5) {
        D.arrow(ctx, bx, by, perpX, perpY, {
          color: '#E07A5F',
          lineWidth: 2.2,
          headLen: 8,
          headWidth: 5.2
        });
        D.mathLabel(ctx, 'mg', '', perpX - nx * 8 - 6, perpY - ny * 8 + 4, {
          color: '#B45309',
          size: 11.5,
          align: 'right',
          suffix: ' cosθ'
        });
      }

      // D) Normal Force N = mg cosθ (Teal — strictly equal & opposite to mg cosθ!)
      if (cosLen >= 5) {
        var normX = bx + nx * cosLen;
        var normY = by + ny * cosLen;
        D.arrow(ctx, bx, by, normX, normY, {
          color: '#0F766E',
          lineWidth: 2.7,
          headLen: 9.5,
          headWidth: 6
        });
        D.mathLabel(ctx, 'N', '', normX + nx * 8 + 4, normY + ny * 8, {
          color: '#0F766E',
          size: 13,
          align: 'left',
          suffix: ' = mg cosθ'
        });
      }

      // Center point dot
      ctx.fillStyle = '#16243D';
      ctx.beginPath();
      ctx.arc(bx, by, 3.8, 0, Math.PI * 2);
      ctx.fill();

      // Right-hand live values card (Desktop)
      if (!isNarrow) {
        var cardX = width - 216;
        var cardY = 44;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 1;
        D.roundRect(ctx, cardX, cardY, 198, 114, 10);
        ctx.fill();
        ctx.stroke();

        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillStyle = '#16243D';
        ctx.font = '700 11px "Noto Sans JP", sans-serif';
        ctx.fillText('傾斜角 θ = ' + derived.deg + '° の分解', cardX + 12, cardY + 10);

        ctx.fillStyle = '#1D4ED8';
        ctx.font = '600 10.5px "Plus Jakarta Sans", "Noto Sans JP", sans-serif';
        ctx.fillText('斜面方向：mg sinθ (' + Math.round(derived.sinT * 100) + '% of mg)', cardX + 12, cardY + 32);
        ctx.fillText('加速度 a = g sinθ = ' + derived.a.toFixed(2) + ' m/s²', cardX + 12, cardY + 50);

        ctx.fillStyle = '#0F766E';
        ctx.fillText('垂直抗力：N = mg cosθ (' + Math.round(derived.cosT * 100) + '%)', cardX + 12, cardY + 72);

        ctx.fillStyle = '#64748B';
        ctx.font = '500 9.5px "Noto Sans JP", sans-serif';
        ctx.fillText('※ 0°で N=mg、90°で自由落下(N=0)', cardX + 12, cardY + 93);
      }

      ctx.restore();
    }

    ctx.restore();
  }

  function syncUI() {
    if (!ui.thetaSlider) return;
    ui.thetaSlider.value = String(params.thetaDeg);
    ui.thetaVal.textContent = params.thetaDeg + '°';

    ui.presetBtns.forEach(function (b) {
      var pr = PRESETS.filter(function (x) { return x.id === b.dataset.presetId; })[0];
      var active = pr && pr.theta === params.thetaDeg;
      b.className = active
        ? 'px-2.5 py-1 rounded-lg text-[11px] font-bold bg-cobalt text-white border border-cobalt cursor-pointer'
        : 'px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-50 hover:bg-slate-100 text-slate-600 border border-slate-200 cursor-pointer';
    });
  }

  function applyTheta(deg, mode) {
    var prev = derived.tTotal;
    params.thetaDeg = M.clamp(Math.round(deg), 0, 90);
    recompute();
    syncUI();
    if (coreApi) coreApi.refreshUnit({ prevDuration: prev, timeMode: mode || 'preserveRatio' });
  }

  var unitDef = {
    id: '2-4',
    code: '2-4',
    chapter: 2,
    order: 10,
    title: '斜面上の力の分解',
    subtitle: '傾けた座標軸と mg sinθ / mg cosθ',
    status: 'available',
    paramToggleLabel: '傾斜角 θ を操作',

    problem: [
      { html: '傾角 <i class="math-var">θ</i> の', role: 'quantity', tag: '座標軸を θ だけ傾ける' },
      { text: 'なめらかな斜面上に', role: 'premise', tag: '摩擦なし' },
      { text: '質量 ', role: 'plain' },
      { html: '<i class="math-var">m</i> の物体を静かに置くと', role: 'premise', tag: '初速度 0' },
      { text: '、物体は斜面に沿ってすべり下りた。', role: 'plain' }
    ],

    duration: 2.4,
    defaultTime: 0,
    keyPoints: [],

    shouldAutoOpenParamPanel: function (lens) {
      return lens >= 0.65;
    },

    mountParamPanel: function (container, api) {
      coreApi = api;
      container.innerHTML =
        '<div class="flex flex-col gap-2">' +
          '<div class="flex items-center gap-1.5 flex-wrap" data-role="presets">' +
            '<span class="text-[10.5px] font-semibold text-slate-400">角度：</span>' +
          '</div>' +
          '<label class="flex items-center gap-2.5 max-w-md">' +
            '<span class="text-[11px] font-semibold text-cobalt shrink-0 min-w-[68px]">斜面の角度 <i class="math-var">θ</i></span>' +
            '<input type="range" data-role="theta" min="0" max="90" step="1" value="30" class="param-range flex-1">' +
            '<span data-role="theta-val" class="font-display text-[11px] font-bold tabular-nums text-navy min-w-[40px] text-right">30°</span>' +
          '</label>' +
        '</div>';

      var pw = container.querySelector('[data-role="presets"]');
      ui.presetBtns = [];
      PRESETS.forEach(function (pr) {
        var b = document.createElement('button');
        b.type = 'button';
        b.dataset.presetId = pr.id;
        b.textContent = pr.label;
        b.addEventListener('click', function () {
          applyTheta(pr.theta, api.getState().isPlaying ? 'reset' : 'keypoint');
        });
        pw.appendChild(b);
        ui.presetBtns.push(b);
      });

      ui.thetaSlider = container.querySelector('[data-role="theta"]');
      ui.thetaVal = container.querySelector('[data-role="theta-val"]');
      ui.thetaSlider.addEventListener('input', function () {
        applyTheta(parseFloat(ui.thetaSlider.value), 'preserveRatio');
      });
      syncUI();
    },

    updateParamPanel: syncUI,

    computeState: computeState,

    timeFromCanvasPoint: function (cx, cy, width) {
      return M.clamp((cx / Math.max(1, width)) * derived.tTotal, 0, derived.tTotal);
    },

    getCaption: function (phys, lens) {
      if (lens > 0.7) {
        if (derived.deg === 0) {
          return { tone: 'teacher', text: 'θ = 0°（水平）：mg sin0° = 0 なので動かず、N = mg になる' };
        }
        if (derived.deg === 90) {
          return { tone: 'teacher', text: 'θ = 90°（垂直）：N = mg cos90° = 0 になり、自由落下（a = g）と一致！' };
        }
        return {
          tone: 'teacher',
          text: '斜面の分解',
          html: '重力 <span class="text-vermilion">mg</span> を分解すると、すべる力は <span class="text-cobalt">mg sinθ</span>、垂直抗力は <span class="text-teal-700">N = mg cosθ</span>'
        };
      }
      return null;
    },

    render: render
  };

  recompute();
  Sagredo.registerUnit(unitDef);
})(window.Sagredo);
