/**
 * Unit 1-1: 変位と移動距離（Displacement vs. Distance）
 * 生徒の目（0%）：走った足跡の合計（道のり＝歩数計の感覚）だけが見える
 * 物理の先生の目（100%）：折り返した経路（道のり L）と、スタートから現在位置への矢印（変位 Δx＝符号付きベクトル）が分離して見える
 */
(function (Sagredo) {
  'use strict';
  if (!Sagredo) return;

  var M = Sagredo.math;
  var D = Sagredo.draw;

  var SPEED = 10.0; // m/s (constant running speed for clean proportionality)
  var PRESETS = [
    { id: 'partial',  label: '途中まで戻る (+25m)',   outDist: 40, backDist: 15 },
    { id: 'origin',   label: 'スタートへ戻る (0m!)',  outDist: 40, backDist: 40 },
    { id: 'negative', label: 'スタートを越える (-10m)', outDist: 35, backDist: 45 }
  ];

  var params = {
    outDist: 40,
    backDist: 15
  };

  var derived = {};
  var coreApi = null;
  var ui = { outSlider: null, outVal: null, backSlider: null, backVal: null, presetBtns: [] };

  function recompute() {
    var outD = M.clamp(params.outDist, 10, 50);
    var backD = M.clamp(params.backDist, 0, 60);
    var tTurn = outD / SPEED;
    var tTotal = Math.max(0.5, (outD + backD) / SPEED);
    var finalX = outD - backD;

    derived = {
      outDist: outD,
      backDist: backD,
      tTurn: tTurn,
      tTotal: tTotal,
      totalDistance: outD + backD,
      finalX: finalX
    };

    unitDef.duration = tTotal;
    unitDef.keyPoints = [
      { id: 'turn', label: '折り返しで止める', time: tTurn },
      { id: 'goal', label: 'ゴールで止める', time: tTotal }
    ];
  }

  function computeState(t) {
    var ct = M.clamp(t, 0, derived.tTotal);
    var isReturning = ct > derived.tTurn;
    var x, dist, dir;
    if (!isReturning) {
      x = SPEED * ct;
      dist = x;
      dir = 1;
    } else {
      var backElapsed = ct - derived.tTurn;
      var backMoved = SPEED * backElapsed;
      x = derived.outDist - backMoved;
      dist = derived.outDist + backMoved;
      dir = -1;
    }
    return {
      t: ct,
      x: x,
      distance: dist,
      displacement: x,
      dir: dir,
      isReturning: isReturning,
      isAtTurn: Math.abs(ct - derived.tTurn) < 0.04,
      isAtGoal: Math.abs(ct - derived.tTotal) < 0.04
    };
  }

  function getViewport(width, height) {
    var isNarrow = width < 520;
    var padX = isNarrow ? 26 : 56;
    var minX = Math.min(-15, derived.finalX - 6);
    var maxX = Math.max(46, derived.outDist + 6);
    var span = maxX - minX;
    var scale = (width - padX * 2) / span;
    var originX = padX + (-minX) * scale;
    var trackY = height * 0.54;
    return {
      width: width,
      height: height,
      isNarrow: isNarrow,
      minX: minX,
      maxX: maxX,
      scale: scale,
      originX: originX,
      trackY: trackY,
      toX: function (wx) { return originX + wx * scale; }
    };
  }

  function drawRunner(ctx, x, y, dir, phase, alpha) {
    if (alpha <= 0.01) return;
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.translate(x, y);
    ctx.scale(dir, 1);

    // Subtle ground shadow
    ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
    ctx.beginPath();
    ctx.ellipse(0, 1, 10, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    var swing = Math.sin(phase * 10);
    // Legs
    ctx.strokeStyle = '#1D3557';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -13);
    ctx.lineTo(swing * 7, -1);
    ctx.moveTo(0, -13);
    ctx.lineTo(-swing * 7, -1);
    ctx.stroke();

    // Torso
    ctx.strokeStyle = '#2563EB';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(-1, -24);
    ctx.lineTo(0, -13);
    ctx.stroke();

    // Arms
    ctx.strokeStyle = '#1D3557';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-0.5, -22);
    ctx.lineTo(-swing * 6, -15);
    ctx.moveTo(-0.5, -22);
    ctx.lineTo(swing * 6, -15);
    ctx.stroke();

    // Head
    ctx.fillStyle = '#F3D2B3';
    ctx.strokeStyle = '#16243D';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0.5, -29.5, 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  function render(ctx, width, height, phys, lens) {
    var vp = getViewport(width, height);
    var everydayAlpha = 1 - M.smoothstep(0.08, 0.72, lens);
    var teacherAlpha = M.smoothstep(0.22, 0.85, lens);

    var ox = vp.toX(0);
    var curX = vp.toX(phys.x);
    var turnX = vp.toX(derived.outDist);
    var y = vp.trackY;

    // 1. Everyday athletic ground & sky
    if (everydayAlpha > 0.005) {
      ctx.save();
      ctx.globalAlpha = everydayAlpha;

      var sky = ctx.createLinearGradient(0, 0, 0, y);
      sky.addColorStop(0, '#EDF5FC');
      sky.addColorStop(1, '#FAFBFD');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, y);

      // Soft grass & terracotta athletic track
      ctx.fillStyle = '#DDE8D5';
      ctx.fillRect(0, y - 8, width, height - y + 8);
      ctx.fillStyle = '#EBD9C8';
      ctx.fillRect(0, y - 4, width, 24);
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, y - 3);
      ctx.lineTo(width, y - 3);
      ctx.moveTo(0, y + 19);
      ctx.lineTo(width, y + 19);
      ctx.stroke();

      // Start flag at x = 0
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(ox, y + 2);
      ctx.lineTo(ox, y - 30);
      ctx.stroke();
      ctx.fillStyle = '#2563EB';
      ctx.beginPath();
      ctx.moveTo(ox, y - 30);
      ctx.lineTo(ox + 14, y - 25);
      ctx.lineTo(ox, y - 20);
      ctx.closePath();
      ctx.fill();

      // Turnaround cone at x = outDist
      ctx.fillStyle = '#E08E36';
      ctx.beginPath();
      ctx.moveTo(turnX - 6, y + 4);
      ctx.lineTo(turnX, y - 10);
      ctx.lineTo(turnX + 6, y + 4);
      ctx.closePath();
      ctx.fill();

      // Footprints along path (emphasizes total distance walked!)
      ctx.fillStyle = 'rgba(180, 106, 30, 0.42)';
      var maxOutShown = phys.isReturning ? derived.outDist : phys.x;
      for (var fx = 2; fx <= maxOutShown; fx += 3.2) {
        ctx.beginPath();
        ctx.ellipse(vp.toX(fx), y + 6, 2.6, 1.3, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      if (phys.isReturning) {
        for (var rx = derived.outDist - 2; rx >= phys.x; rx -= 3.2) {
          ctx.beginPath();
          ctx.ellipse(vp.toX(rx), y + 13, 2.6, 1.3, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Everyday intuitive counter ("歩いた距離 = ...")
      D.pillLabel(
        ctx,
        '歩いた距離（道のり）：' + phys.distance.toFixed(1) + ' m',
        width * 0.5,
        y + 44,
        { bg: 'rgba(255, 251, 235, 0.94)', border: '#F59E0B', color: '#B45309', size: vp.isNarrow ? 11 : 12 }
      );

      ctx.restore();
    }

    // 2. Teacher's Eye: 1D Coordinate Axis (East = +x)
    if (teacherAlpha > 0.005) {
      ctx.save();
      ctx.globalAlpha = teacherAlpha;

      // Subtle vertical grid lines every 10 m
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1;
      for (var gx = Math.ceil(vp.minX / 10) * 10; gx <= vp.maxX; gx += 10) {
        var px = Math.round(vp.toX(gx)) + 0.5;
        ctx.beginPath();
        ctx.moveTo(px, 34);
        ctx.lineTo(px, height - 22);
        ctx.stroke();
      }

      // Origin vertical highlight line
      ctx.strokeStyle = 'rgba(29, 53, 87, 0.25)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(ox, 36);
      ctx.lineTo(ox, height - 22);
      ctx.stroke();
      ctx.setLineDash([]);

      // Main x-axis
      D.arrow(ctx, 14, y, width - 14, y, {
        color: '#334155',
        lineWidth: 1.8,
        headLen: 9,
        headWidth: 6
      });

      // Ticks & signed meter labels
      ctx.fillStyle = '#64748B';
      ctx.font = '600 10px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      var tickStep = vp.isNarrow ? 10 : 5;
      for (var tx = Math.ceil(vp.minX / tickStep) * tickStep; tx <= vp.maxX - 2; tx += tickStep) {
        var tpx = vp.toX(tx);
        ctx.strokeStyle = tx === 0 ? '#1D3557' : '#94A3B8';
        ctx.lineWidth = tx === 0 ? 1.8 : 1;
        ctx.beginPath();
        ctx.moveTo(tpx, y - 4);
        ctx.lineTo(tpx, y + 4);
        ctx.stroke();
        if (tx % 10 === 0 || !vp.isNarrow) {
          var sign = tx > 0 ? '+' : '';
          ctx.fillStyle = tx === 0 ? '#16243D' : '#64748B';
          ctx.fillText(sign + tx, tpx, y + 7);
        }
      }

      D.mathLabel(ctx, 'x', '', width - 16, y - 14, { color: '#16243D', size: 13.5, align: 'right', suffix: ' [m]（東向き正）' });
      D.mathLabel(ctx, 'O', '', ox, y + 20, { color: '#16243D', size: 11.5, align: 'center' });

      // A) Distance folded ribbon ABOVE axis (Amber — Scalar, always grows!)
      var ribbonY1 = y - 46;
      var ribbonY2 = y - 62;
      ctx.strokeStyle = '#D97706';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(ox, ribbonY1);
      if (!phys.isReturning) {
        ctx.lineTo(curX, ribbonY1);
      } else {
        ctx.lineTo(turnX, ribbonY1);
        ctx.arc(turnX, (ribbonY1 + ribbonY2) / 2, Math.abs(ribbonY1 - ribbonY2) / 2, Math.PI / 2, -Math.PI / 2, true);
        ctx.lineTo(curX, ribbonY2);
      }
      ctx.stroke();

      // Distance badge
      var distMidX = phys.isReturning ? (ox + turnX) * 0.5 : (ox + curX) * 0.5;
      D.pillLabel(
        ctx,
        '移動距離（道のり） L = ' + phys.distance.toFixed(1) + ' m',
        M.clamp(distMidX, 95, width - 95),
        ribbonY2 - 18,
        { bg: 'rgba(255, 251, 235, 0.94)', border: '#F59E0B', color: '#B45309', size: vp.isNarrow ? 10 : 11 }
      );

      // B) Displacement Vector Arrow BELOW axis (Cobalt Blue if +, Vermilion if -)
      var dispY = y + 40;
      var isNeg = phys.displacement < -0.05;
      var dispColor = isNeg ? '#D9483B' : '#2563EB';
      var dispBg = isNeg ? 'rgba(254, 242, 242, 0.95)' : 'rgba(239, 246, 255, 0.95)';
      var dispBorder = isNeg ? '#FCA5A5' : '#93C5FD';

      // Vertical projection guides down from O and x(t)
      ctx.strokeStyle = 'rgba(100, 116, 139, 0.45)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(ox, y + 4);
      ctx.lineTo(ox, dispY + 6);
      ctx.moveTo(curX, y + 4);
      ctx.lineTo(curX, dispY + 6);
      ctx.stroke();
      ctx.setLineDash([]);

      if (Math.abs(curX - ox) >= 4) {
        D.arrow(ctx, ox, dispY, curX, dispY, {
          color: dispColor,
          lineWidth: 3.2,
          headLen: 10,
          headWidth: 7
        });
      } else {
        // Zero displacement highlight dot!
        ctx.fillStyle = '#2563EB';
        ctx.beginPath();
        ctx.arc(ox, dispY, 5, 0, Math.PI * 2);
        ctx.fill();
      }

      var dispSign = phys.displacement > 0.05 ? '+' : '';
      var dispValStr = Math.abs(phys.displacement) < 0.05 ? '0.0' : dispSign + phys.displacement.toFixed(1);
      var dispLabelText = '変位 Δx = ' + dispValStr + ' m' + (Math.abs(phys.displacement) < 0.05 && phys.distance > 1 ? '（スタートと同じ位置！）' : '');
      D.pillLabel(
        ctx,
        dispLabelText,
        M.clamp((ox + curX) * 0.5, 110, width - 110),
        dispY + 23,
        { bg: dispBg, border: dispBorder, color: dispColor, size: vp.isNarrow ? 10.5 : 11.5 }
      );

      ctx.restore();
    }

    // 3. Runner morphing cleanly into a crisp point mass
    drawRunner(ctx, curX, y, phys.dir, phys.t, everydayAlpha);

    var pointAlpha = M.smoothstep(0.24, 0.82, lens);
    if (pointAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = pointAlpha;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(curX, y, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#16243D';
      ctx.beginPath();
      ctx.arc(curX, y, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function syncParamUI() {
    if (!ui.outSlider) return;
    ui.outSlider.value = String(params.outDist);
    ui.outVal.textContent = params.outDist + ' m';
    ui.backSlider.value = String(params.backDist);
    ui.backVal.textContent = params.backDist + ' m';

    ui.presetBtns.forEach(function (btn) {
      var p = PRESETS.filter(function (item) { return item.id === btn.dataset.presetId; })[0];
      var match = p && params.outDist === p.outDist && params.backDist === p.backDist;
      btn.className = match
        ? 'px-2.5 py-1 rounded-lg text-[11px] font-bold bg-cobalt text-white border border-cobalt transition-all cursor-pointer'
        : 'px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-50 hover:bg-slate-100 text-slate-600 border border-slate-200 transition-all cursor-pointer';
    });
  }

  function applyParams(outD, backD, mode) {
    var prev = derived.tTotal;
    params.outDist = M.clamp(Math.round(outD), 10, 50);
    params.backDist = M.clamp(Math.round(backD), 0, 60);
    recompute();
    syncParamUI();
    if (coreApi) coreApi.refreshUnit({ prevDuration: prev, timeMode: mode || 'preserveRatio' });
  }

  var unitDef = {
    id: '1-1',
    code: '1-1',
    chapter: 1,
    order: 1,
    title: '変位と移動距離',
    subtitle: '道のり（スカラー）と変位（ベクトル）',
    status: 'available',
    paramToggleLabel: '往復距離を変更',

    problem: [
      { text: 'グラウンドの', role: 'plain' },
      { text: '直線上を', role: 'premise', tag: '1次元 x軸で扱う' },
      { text: '、スタート地点から', role: 'plain' },
      { text: '東向きに 40 m 走って折り返し', role: 'quantity', tag: '正の向き（+40 m）' },
      { text: '、', role: 'plain' },
      { text: '西向きに 15 m 戻った', role: 'quantity', tag: '負の向き（−15 m）' },
      { text: '。', role: 'plain' }
    ],

    duration: 5.5,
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
              '<span class="text-[11px] font-semibold text-navy shrink-0 min-w-[74px]">東へ進む距離</span>' +
              '<input type="range" data-role="out" min="10" max="50" step="5" value="40" class="param-range flex-1">' +
              '<span data-role="out-val" class="font-display text-[11px] font-bold tabular-nums text-navy min-w-[38px] text-right">40 m</span>' +
            '</label>' +
            '<label class="flex items-center gap-2">' +
              '<span class="text-[11px] font-semibold text-navy shrink-0 min-w-[74px]">西へ戻る距離</span>' +
              '<input type="range" data-role="back" min="0" max="60" step="5" value="15" class="param-range flex-1">' +
              '<span data-role="back-val" class="font-display text-[11px] font-bold tabular-nums text-navy min-w-[38px] text-right">15 m</span>' +
            '</label>' +
          '</div>' +
        '</div>';

      var presetWrap = container.querySelector('[data-role="presets"]');
      ui.presetBtns = [];
      PRESETS.forEach(function (pr) {
        var b = document.createElement('button');
        b.type = 'button';
        b.dataset.presetId = pr.id;
        b.textContent = pr.label;
        b.addEventListener('click', function () {
          var playing = api.getState().isPlaying;
          applyParams(pr.outDist, pr.backDist, playing ? 'reset' : 'keypoint');
          if (!playing && api.refreshUnit) {
            // Jump to goal to immediately see final L vs Δx contrast
            api.refreshUnit({ timeMode: 'keep' });
            unitDef.keyPoints[1] && (function () {
              // Keep at goal if paused
              var ts = document.getElementById('time-slider');
              if (ts) { ts.value = '1000'; ts.dispatchEvent(new Event('input')); }
            })();
          }
        });
        presetWrap.appendChild(b);
        ui.presetBtns.push(b);
      });

      ui.outSlider = container.querySelector('[data-role="out"]');
      ui.outVal = container.querySelector('[data-role="out-val"]');
      ui.backSlider = container.querySelector('[data-role="back"]');
      ui.backVal = container.querySelector('[data-role="back-val"]');

      ui.outSlider.addEventListener('input', function () {
        applyParams(parseFloat(ui.outSlider.value), params.backDist, 'preserveRatio');
      });
      ui.backSlider.addEventListener('input', function () {
        applyParams(params.outDist, parseFloat(ui.backSlider.value), 'preserveRatio');
      });
      syncParamUI();
    },

    updateParamPanel: syncParamUI,

    legend: [
      { color: '#D97706', label: '移動距離 L（たどった道のりの合計）' },
      { color: '#2563EB', label: '変位 Δx（スタート→現在の向きと長さ）' }
    ],

    computeState: computeState,

    timeFromCanvasPoint: function (cx, cy, width) {
      return M.clamp((cx / Math.max(1, width)) * derived.tTotal, 0, derived.tTotal);
    },

    getCaption: function (phys, lens) {
      if (phys.isAtGoal) {
        if (lens < 0.35) {
          return {
            tone: 'student',
            text: '日常感覚：歩いた合計の「' + phys.distance.toFixed(0) + ' m」だけを意識しがち'
          };
        }
        if (lens > 0.65) {
          var s = phys.displacement > 0.05 ? '+' : '';
          return {
            tone: 'teacher',
            text: '物理の目',
            html: '道のり <span class="text-amberwarm">' + phys.distance.toFixed(0) + ' m</span> に対し、変位は <span class="text-cobalt">Δ<i class="math-var">x</i> = ' + s + phys.displacement.toFixed(0) + ' m</span>（途中の寄り道は関係ない）'
          };
        }
      }
      return null;
    },

    render: render
  };

  recompute();
  Sagredo.registerUnit(unitDef);
})(window.Sagredo);
