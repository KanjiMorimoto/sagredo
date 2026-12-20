/**
 * Unit 1-3: 「加速度」の正体（True Meaning of Acceleration = Δv / Δt）
 * 生徒の目（0%）：「加速度＝スピードが速くなること」と誤解し、減速や折り返し（v=0 でも a≠0）で混乱する
 * 物理の先生の目（100%）：速度矢印 v(t) の先端に毎秒「赤い変化矢印 Δv = a」が足され続ける様子＋同期 v-t グラフで正体を可視化
 */
(function (Sagredo) {
  'use strict';
  if (!Sagredo) return;

  var M = Sagredo.math;
  var D = Sagredo.draw;

  var T_TOTAL = 4.0;
  var PRESETS = [
    { id: 'brake',  label: '減速→折り返し (a < 0)', v0: 10, a: -4 },
    { id: 'accel',  label: '加速し続ける (a > 0)',   v0: 2,  a: 3 },
    { id: 'zero',   label: '等速運動 (a = 0)',       v0: 8,  a: 0 }
  ];

  var params = { v0: 10, a: -4 };
  var coreApi = null;
  var ui = { v0Slider: null, v0Val: null, aSlider: null, aVal: null, presetBtns: [] };

  function getTurnTime() {
    if (params.a !== 0 && params.v0 * params.a < 0) {
      var tt = -params.v0 / params.a;
      if (tt > 0.1 && tt < T_TOTAL - 0.1) return tt;
    }
    return null;
  }

  function updateKeyPoints() {
    var tt = getTurnTime();
    if (tt !== null) {
      unitDef.keyPoints = [{ id: 'vzero', label: '速度ゼロの瞬間で止める', time: tt }];
    } else {
      unitDef.keyPoints = [{ id: 'mid', label: 't = 2.0 s で止める', time: 2.0 }];
    }
  }

  function computeState(t) {
    var ct = M.clamp(t, 0, T_TOTAL);
    var v = params.v0 + params.a * ct;
    var x = params.v0 * ct + 0.5 * params.a * ct * ct;
    var tt = getTurnTime();
    return {
      t: ct,
      x: x,
      v: Math.abs(v) < 1e-4 ? 0 : v,
      a: params.a,
      turnTime: tt,
      isAtVZero: tt !== null && Math.abs(ct - tt) < 0.04
    };
  }

  function drawCar(ctx, cx, y, dir, alpha, isBraking) {
    if (alpha <= 0.01) return;
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.translate(cx, y);

    // Shadow
    ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
    ctx.beginPath();
    ctx.ellipse(0, 1, 22, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Car body
    ctx.fillStyle = '#3B6BA5';
    ctx.strokeStyle = '#1D3557';
    ctx.lineWidth = 1.4;
    D.roundRect(ctx, -20, -17, 40, 12, 4);
    ctx.fill();
    ctx.stroke();

    // Cabin
    ctx.fillStyle = '#DCE9F7';
    ctx.beginPath();
    ctx.moveTo(-11, -17);
    ctx.lineTo(-6, -26);
    ctx.lineTo(8, -26);
    ctx.lineTo(13, -17);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Brake tail glow hint when decelerating
    if (isBraking) {
      ctx.fillStyle = 'rgba(217, 72, 59, 0.85)';
      ctx.beginPath();
      ctx.arc(-19, -12, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Wheels
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.arc(-12, -4, 4.5, 0, Math.PI * 2);
    ctx.arc(12, -4, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#CBD5E1';
    ctx.beginPath();
    ctx.arc(-12, -4, 1.8, 0, Math.PI * 2);
    ctx.arc(12, -4, 1.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function render(ctx, width, height, phys, lens) {
    var isNarrow = width < 560;
    var everydayAlpha = 1 - M.smoothstep(0.08, 0.72, lens);
    var teacherAlpha = M.smoothstep(0.22, 0.85, lens);

    // Determine horizontal coordinate bounds across full timeline so car stays neatly inside track
    var minX = 0, maxX = 0;
    for (var s = 0; s <= 40; s++) {
      var st = computeState((s / 40) * T_TOTAL);
      if (st.x < minX) minX = st.x;
      if (st.x > maxX) maxX = st.x;
    }
    var spanX = Math.max(18, maxX - minX + 10);
    var trackLeft = isNarrow ? 26 : 44;
    var trackRight = isNarrow ? width - 26 : width * 0.62;
    var trackW = Math.max(120, trackRight - trackLeft);
    var scaleX = trackW / spanX;
    var originX = trackLeft + (5 - minX) * scaleX;
    var trackY = height * (isNarrow ? 0.56 : 0.62);
    var cx = originX + phys.x * scaleX;

    // 1. Everyday Road View (0%)
    if (everydayAlpha > 0.005) {
      ctx.save();
      ctx.globalAlpha = everydayAlpha;

      var sky = ctx.createLinearGradient(0, 0, 0, trackY);
      sky.addColorStop(0, '#EDF5FC');
      sky.addColorStop(1, '#FAFBFD');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, trackY);

      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(0, trackY - 2, width, height - trackY + 2);
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, trackY - 2);
      ctx.lineTo(width, trackY - 2);
      ctx.stroke();

      // Road center dashes
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 2;
      ctx.setLineDash([14, 12]);
      ctx.beginPath();
      ctx.moveTo(0, trackY + 14);
      ctx.lineTo(width, trackY + 14);
      ctx.stroke();
      ctx.setLineDash([]);

      // Everyday speedometer badge (shows speed without sign -> source of misconception!)
      var speedAbs = Math.abs(phys.v);
      var everydayMsg =
        phys.isAtVZero
          ? '一瞬ピタッと止まった！（加速度も 0 に見える？）'
          : '速さ：' + speedAbs.toFixed(1) + ' m/s（' + (phys.v * phys.a < -0.1 ? 'ブレーキ中' : phys.a === 0 ? '一定' : 'スピードアップ中') + '）';
      D.pillLabel(ctx, everydayMsg, width * 0.5, trackY + 42, {
        bg: 'rgba(255, 251, 235, 0.94)',
        border: '#F59E0B',
        color: '#B45309',
        size: isNarrow ? 10.5 : 11.5
      });

      ctx.restore();
    }

    // 2. Teacher's Eye: 1D Track + Velocity Change Decomposition + Live v-t Graph
    if (teacherAlpha > 0.005) {
      ctx.save();
      ctx.globalAlpha = teacherAlpha;

      // Track axis
      D.arrow(ctx, trackLeft - 8, trackY, trackRight + 10, trackY, {
        color: '#334155',
        lineWidth: 1.6,
        headLen: 8,
        headWidth: 5.5
      });
      D.mathLabel(ctx, 'x', '', trackRight + 8, trackY + 13, { color: '#334155', size: 12.5, align: 'right' });

      // Strobe dots every 0.5s
      for (var ts = 0; ts <= phys.t + 0.001; ts += 0.5) {
        var sp = computeState(ts);
        var sx = originX + sp.x * scaleX;
        ctx.fillStyle = 'rgba(37, 99, 235, 0.35)';
        ctx.beginPath();
        ctx.arc(sx, trackY, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Velocity Vector v(t) (Cobalt Blue) & 1-second Acceleration Change Δv = a (Vermilion Red)
      var vScale = isNarrow ? 4.2 : 5.4;
      var vY = trackY - 38;
      var vLen = phys.v * vScale;

      if (Math.abs(vLen) >= 3) {
        D.arrow(ctx, cx, vY, cx + vLen, vY, {
          color: '#2563EB',
          lineWidth: 2.8,
          headLen: 9.5,
          headWidth: 6
        });
        D.mathLabel(ctx, 'v', '', cx + vLen + (vLen > 0 ? 6 : -6), vY, {
          color: '#1D4ED8',
          size: 13,
          align: vLen > 0 ? 'left' : 'right',
          suffix: ' = ' + (phys.v > 0 ? '+' : '') + phys.v.toFixed(1)
        });
      } else {
        D.mathLabel(ctx, 'v', '', cx, vY - 2, {
          color: '#1D4ED8',
          size: 12.5,
          align: 'center',
          suffix: ' = 0 m/s'
        });
      }

      // Constant Acceleration Vector a = Δv/1s (Vermilion Red — NEVER vanishes at v = 0!)
      var aY = trackY - 68;
      var aLen = phys.a * (isNarrow ? 9 : 11);
      if (Math.abs(aLen) >= 3) {
        D.arrow(ctx, cx, aY, cx + aLen, aY, {
          color: '#D9483B',
          lineWidth: 2.8,
          headLen: 9.5,
          headWidth: 6.2
        });
        D.mathLabel(ctx, 'a', '', cx + aLen + (aLen > 0 ? 6 : -6), aY, {
          color: '#C83226',
          size: 13,
          align: aLen > 0 ? 'left' : 'right',
          suffix: ' = ' + (phys.a > 0 ? '+' : '') + phys.a.toFixed(1) + ' m/s²（一定）'
        });
      } else {
        D.pillLabel(ctx, 'a = 0 m/s²（速度矢印は変化しない）', cx, aY, {
          bg: 'rgba(241, 245, 249, 0.94)',
          border: '#CBD5E1',
          color: '#475569',
          size: 10.5
        });
      }

      // Synchronized mini v-t Graph (right panel on desktop)
      if (!isNarrow) {
        var gLeft = width * 0.68;
        var gRight = width - 22;
        var gTop = 44;
        var gBot = height - 34;
        var gW = gRight - gLeft;
        var gH = gBot - gTop;

        // Card frame
        ctx.fillStyle = 'rgba(248, 250, 252, 0.92)';
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 1;
        D.roundRect(ctx, gLeft - 14, gTop - 16, gW + 24, gH + 34, 8);
        ctx.fill();
        ctx.stroke();

        var vMin = -14, vMax = 16;
        var toGt = function (tt) { return gLeft + (tt / T_TOTAL) * gW; };
        var toGv = function (vv) { return gBot - ((vv - vMin) / (vMax - vMin)) * gH; };
        var zeroY = toGv(0);

        // Axes
        D.arrow(ctx, gLeft, zeroY, gRight + 4, zeroY, { color: '#64748B', lineWidth: 1.2, headLen: 6, headWidth: 4 });
        D.arrow(ctx, gLeft, gBot + 4, gLeft, gTop - 6, { color: '#64748B', lineWidth: 1.2, headLen: 6, headWidth: 4 });
        D.mathLabel(ctx, 't', '', gRight + 2, zeroY + 11, { color: '#64748B', size: 11, align: 'right' });
        D.mathLabel(ctx, 'v', '', gLeft - 4, gTop - 6, { color: '#1D4ED8', size: 11.5, align: 'right' });

        // Full v-t line
        ctx.strokeStyle = 'rgba(37, 99, 235, 0.35)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(toGt(0), toGv(params.v0));
        ctx.lineTo(toGt(T_TOTAL), toGv(params.v0 + params.a * T_TOTAL));
        ctx.stroke();
        ctx.setLineDash([]);

        // Traversed v-t line
        ctx.strokeStyle = '#2563EB';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(toGt(0), toGv(params.v0));
        ctx.lineTo(toGt(phys.t), toGv(phys.v));
        ctx.stroke();

        // Slope triangle showing 1s -> Δv = a!
        var t1 = Math.min(phys.t, 2.5);
        var t0 = Math.max(0, t1 - 1.0);
        if (t1 - t0 >= 0.45 && Math.abs(params.a) > 0.1) {
          var xA = toGt(t0), yA = toGv(params.v0 + params.a * t0);
          var xB = toGt(t1), yB = toGv(params.v0 + params.a * t1);
          ctx.strokeStyle = '#64748B';
          ctx.lineWidth = 1.1;
          ctx.setLineDash([2, 2]);
          ctx.beginPath();
          ctx.moveTo(xA, yA);
          ctx.lineTo(xB, yA);
          ctx.stroke();
          ctx.setLineDash([]);
          D.arrow(ctx, xB, yA, xB, yB, { color: '#D9483B', lineWidth: 2, headLen: 7, headWidth: 4.5 });
          ctx.fillStyle = '#C83226';
          ctx.font = '600 10px "Plus Jakarta Sans", "Noto Sans JP", sans-serif';
          ctx.textAlign = 'left';
          ctx.fillText('傾き = a', xB + 4, (yA + yB) * 0.5);
        }

        // Current point on v-t graph
        ctx.fillStyle = '#16243D';
        ctx.beginPath();
        ctx.arc(toGt(phys.t), toGv(phys.v), 4.2, 0, Math.PI * 2);
        ctx.fill();

        // Title inside graph
        ctx.fillStyle = '#475569';
        ctx.font = '700 10.5px "Noto Sans JP", sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText('v-t グラフ（傾きが加速度 a）', gRight + 4, gTop - 6);
      }

      ctx.restore();
    }

    // 3. Car morphing cleanly into point mass
    drawCar(ctx, cx, trackY, phys.v >= 0 ? 1 : -1, everydayAlpha, phys.v * phys.a < -0.1);

    var pointAlpha = M.smoothstep(0.24, 0.82, lens);
    if (pointAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = pointAlpha;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(cx, trackY, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#16243D';
      ctx.beginPath();
      ctx.arc(cx, trackY, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function syncUI() {
    if (!ui.v0Slider) return;
    ui.v0Slider.value = String(params.v0);
    ui.v0Val.textContent = (params.v0 > 0 ? '+' : '') + params.v0 + ' m/s';
    ui.aSlider.value = String(params.a);
    ui.aVal.textContent = (params.a > 0 ? '+' : '') + params.a + ' m/s²';

    ui.presetBtns.forEach(function (btn) {
      var pr = PRESETS.filter(function (x) { return x.id === btn.dataset.presetId; })[0];
      var match = pr && params.v0 === pr.v0 && params.a === pr.a;
      btn.className = match
        ? 'px-2.5 py-1 rounded-lg text-[11px] font-bold bg-cobalt text-white border border-cobalt cursor-pointer'
        : 'px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-50 hover:bg-slate-100 text-slate-600 border border-slate-200 cursor-pointer';
    });
  }

  function applyParams(v0, a, mode) {
    params.v0 = M.clamp(Math.round(v0), -10, 12);
    params.a = M.clamp(Math.round(a), -6, 6);
    updateKeyPoints();
    syncUI();
    if (coreApi) coreApi.refreshUnit({ prevDuration: T_TOTAL, timeMode: mode || 'preserveRatio' });
  }

  var unitDef = {
    id: '1-3',
    code: '1-3',
    chapter: 1,
    order: 3,
    title: '「加速度」の正体',
    subtitle: '1秒あたりの速度矢印の変化',
    status: 'available',
    paramToggleLabel: 'v₀・a を操作',

    problem: [
      { text: '右向きに', role: 'plain' },
      { html: '初速度 <i class="math-var">v</i><span class="math-sub">0</span>', role: 'quantity', tag: 'スタート時の速度矢印' },
      { text: ' で進む台車に、', role: 'plain' },
      { html: '一定の加速度 <i class="math-var">a</i>', role: 'premise', tag: '1秒ごとに足される Δv（向きも含む）' },
      { text: ' を与え続けた。', role: 'plain' }
    ],

    duration: T_TOTAL,
    defaultTime: 0,
    keyPoints: [],

    shouldAutoOpenParamPanel: function (lens) {
      return lens >= 0.7;
    },

    mountParamPanel: function (container, api) {
      coreApi = api;
      container.innerHTML =
        '<div class="flex flex-col gap-2">' +
          '<div class="flex items-center gap-1.5 flex-wrap" data-role="presets">' +
            '<span class="text-[10.5px] font-semibold text-slate-400">パターン：</span>' +
          '</div>' +
          '<div class="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-5">' +
            '<label class="flex items-center gap-2">' +
              '<span class="text-[11px] font-semibold text-cobalt shrink-0 min-w-[64px]">初速度 <i class="math-var">v</i><span class="math-sub">0</span></span>' +
              '<input type="range" data-role="v0" min="-10" max="12" step="1" value="10" class="param-range flex-1">' +
              '<span data-role="v0-val" class="font-display text-[11px] font-bold tabular-nums text-navy min-w-[54px] text-right">+10 m/s</span>' +
            '</label>' +
            '<label class="flex items-center gap-2">' +
              '<span class="text-[11px] font-semibold text-vermilion shrink-0 min-w-[64px]">加速度 <i class="math-var">a</i></span>' +
              '<input type="range" data-role="a" min="-6" max="6" step="1" value="-4" class="param-range flex-1">' +
              '<span data-role="a-val" class="font-display text-[11px] font-bold tabular-nums text-navy min-w-[62px] text-right">-4 m/s²</span>' +
            '</label>' +
          '</div>' +
        '</div>';

      var pw = container.querySelector('[data-role="presets"]');
      ui.presetBtns = [];
      PRESETS.forEach(function (pr) {
        var b = document.createElement('button');
        b.type = 'button';
        b.dataset.presetId = pr.id;
        b.textContent = pr.label;
        b.addEventListener('click', function () {
          applyParams(pr.v0, pr.a, api.getState().isPlaying ? 'reset' : 'keypoint');
        });
        pw.appendChild(b);
        ui.presetBtns.push(b);
      });

      ui.v0Slider = container.querySelector('[data-role="v0"]');
      ui.v0Val = container.querySelector('[data-role="v0-val"]');
      ui.aSlider = container.querySelector('[data-role="a"]');
      ui.aVal = container.querySelector('[data-role="a-val"]');

      ui.v0Slider.addEventListener('input', function () {
        applyParams(parseFloat(ui.v0Slider.value), params.a, 'preserveRatio');
      });
      ui.aSlider.addEventListener('input', function () {
        applyParams(params.v0, parseFloat(ui.aSlider.value), 'preserveRatio');
      });
      syncUI();
    },

    updateParamPanel: syncUI,

    computeState: computeState,

    timeFromCanvasPoint: function (cx, cy, width) {
      return M.clamp((cx / Math.max(1, width)) * T_TOTAL, 0, T_TOTAL);
    },

    getCaption: function (phys, lens) {
      if (phys.isAtVZero) {
        if (lens < 0.35) {
          return {
            tone: 'student',
            text: '一瞬止まった瞬間：速度が 0 だから加速度も 0 に見えてしまう？'
          };
        }
        if (lens > 0.65) {
          return {
            tone: 'teacher',
            text: '加速度の正体',
            html: '<i class="math-var text-cobalt">v</i> = 0 の瞬間も、速度矢印を左へ変え続ける <span class="text-vermilion">加速度 <i class="math-var">a</i> = ' + phys.a + ' m/s²</span> は生きている'
          };
        }
      }
      return null;
    },

    render: render
  };

  updateKeyPoints();
  Sagredo.registerUnit(unitDef);
})(window.Sagredo);
