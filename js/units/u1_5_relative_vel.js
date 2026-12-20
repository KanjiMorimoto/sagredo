/**
 * Unit 1-5: 相対速度（Relative Velocity: v_BA = v_B - v_A）
 * 生徒の目（0%）：道路脇（地面の座標系）から車Aと車Bが両方走っているのを見る（引き算の順序を迷う）
 * 物理の先生の目（100%）：カメラが車Aの運転席に乗り移り（車Aが静止し、風景が -vA で後ろへ流れる）、車Bの動き v_BA = v_B - v_A が直感的に見える！
 */
(function (Sagredo) {
  'use strict';
  if (!Sagredo) return;

  var M = Sagredo.math;
  var D = Sagredo.draw;

  var T_TOTAL = 4.0;
  var PRESETS = [
    { id: 'overtake', label: 'Bが追い抜く (+6)',   vA: 10, vB: 16 },
    { id: 'recede',   label: 'Bが後ろへ (-6)',     vA: 14, vB: 8 },
    { id: 'same',     label: '並走 (相対速度 0!)', vA: 12, vB: 12 },
    { id: 'opposite', label: 'すれ違い (-22)',     vA: 10, vB: -12 }
  ];

  var params = { vA: 10, vB: 16 };
  var coreApi = null;
  var ui = { aSlider: null, aVal: null, bSlider: null, bVal: null, presetBtns: [] };

  function computeState(t) {
    var ct = M.clamp(t, 0, T_TOTAL);
    var vRel = params.vB - params.vA;
    // Start positions chosen so both cars stay visible & cross cleanly mid-way
    var xA0 = 0;
    var xB0 = vRel > 0 ? -8 : vRel < 0 ? 18 : 6;
    return {
      t: ct,
      xA: xA0 + params.vA * ct,
      xB: xB0 + params.vB * ct,
      vA: params.vA,
      vB: params.vB,
      vRel: vRel,
      isAtMid: Math.abs(ct - 2.0) < 0.04
    };
  }

  function drawCar(ctx, x, y, color, label, facing) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(facing >= 0 ? 1 : -1, 1);

    ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
    ctx.beginPath();
    ctx.ellipse(0, 2, 23, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = color;
    ctx.strokeStyle = '#16243D';
    ctx.lineWidth = 1.4;
    D.roundRect(ctx, -22, -16, 44, 12, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
    ctx.beginPath();
    ctx.moveTo(-12, -16);
    ctx.lineTo(-6, -25);
    ctx.lineTo(9, -25);
    ctx.lineTo(14, -16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.arc(-13, -3, 4.4, 0, Math.PI * 2);
    ctx.arc(13, -3, 4.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.scale(facing >= 0 ? 1 : -1, 1);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 10.5px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, -10);

    ctx.restore();
  }

  function render(ctx, width, height, phys, lens) {
    var isNarrow = width < 520;
    var camLock = M.smoothstep(0.08, 0.92, lens); // 0 = Ground frame, 1 = Car A frame!
    var teacherAlpha = M.smoothstep(0.28, 0.88, lens);

    var scale = isNarrow ? 5.6 : 8.5;
    // Camera world X smoothly transitions from stationary ground to riding WITH Car A!
    var groundCamX = 16;
    var camWorldX = M.lerp(groundCamX, phys.xA, camLock);
    var anchorScreenX = width * (isNarrow ? 0.36 : 0.38);
    var toX = function (wx) { return anchorScreenX + (wx - camWorldX) * scale; };

    var roadTop = height * 0.46;
    var laneBY = roadTop + 26;
    var laneAY = roadTop + 66;

    // 1. Sky & Parallax Background Trees/Poles (scroll backward at -vA when locked to Car A!)
    var sky = ctx.createLinearGradient(0, 0, 0, roadTop);
    sky.addColorStop(0, M.mixRGB([235, 244, 252], [248, 250, 252], camLock));
    sky.addColorStop(1, '#FFFFFF');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, roadTop);

    // Repeating roadside distance posts every 10 m
    var postStep = 10;
    var minWorldVisible = Math.floor((camWorldX - anchorScreenX / scale) / postStep) * postStep - postStep;
    var maxWorldVisible = Math.ceil((camWorldX + (width - anchorScreenX) / scale) / postStep) * postStep + postStep;

    for (var wx = minWorldVisible; wx <= maxWorldVisible; wx += postStep) {
      var px = toX(wx);
      // Tree silhouette
      ctx.fillStyle = 'rgba(203, 219, 204, ' + M.lerp(0.85, 0.45, camLock).toFixed(2) + ')';
      ctx.beginPath();
      ctx.arc(px, roadTop - 16, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
      ctx.fillRect(px - 1.5, roadTop - 8, 3, 8);
    }

    // 2. Two-Lane Road
    ctx.fillStyle = '#E8EDF3';
    ctx.fillRect(0, roadTop, width, 92);
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, roadTop);
    ctx.lineTo(width, roadTop);
    ctx.moveTo(0, roadTop + 92);
    ctx.lineTo(width, roadTop + 92);
    ctx.stroke();

    // Moving dashed lane divider (gives visceral speed-of-ground sensation!)
    var dashOffset = -(camWorldX * scale) % 36;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.setLineDash([18, 18]);
    ctx.lineDashOffset = -dashOffset;
    ctx.beginPath();
    ctx.moveTo(0, roadTop + 46);
    ctx.lineTo(width, roadTop + 46);
    ctx.stroke();
    ctx.setLineDash([]);

    // Ground scroll arrow (-vA) when in Car A's frame
    if (teacherAlpha > 0.1 && Math.abs(phys.vA) > 0.5) {
      ctx.save();
      ctx.globalAlpha = teacherAlpha * 0.75;
      var gArrLen = -phys.vA * 3.0;
      D.arrow(ctx, width * 0.5, roadTop + 108, width * 0.5 + gArrLen, roadTop + 108, {
        color: '#64748B',
        lineWidth: 1.8,
        headLen: 7,
        headWidth: 5,
        dashed: [4, 3]
      });
      ctx.fillStyle = '#64748B';
      ctx.font = '600 10.5px "Noto Sans JP", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Aから見ると地面・景色が −vA (' + (-phys.vA) + ' m/s) で後ろへ流れる', width * 0.5, roadTop + 123);
      ctx.restore();
    }

    // 3. Draw Car B (upper lane) and Car A (lower lane)
    var xAScreen = toX(phys.xA);
    var xBScreen = toX(phys.xB);

    // Observer frame ring around Car A when locked!
    if (teacherAlpha > 0.05) {
      ctx.save();
      ctx.globalAlpha = teacherAlpha;
      ctx.strokeStyle = 'rgba(37, 99, 235, 0.45)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 3]);
      D.roundRect(ctx, xAScreen - 30, laneAY - 32, 60, 40, 8);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#1D4ED8';
      ctx.font = '700 10px "Noto Sans JP", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('観測者 A（静止）', xAScreen, laneAY + 19);
      ctx.restore();
    }

    drawCar(ctx, xBScreen, laneBY, '#D9483B', 'B', phys.vB);
    drawCar(ctx, xAScreen, laneAY, '#2563EB', 'A', phys.vA);

    // 4. Velocity Vectors on Cars (morphing smoothly from ground vA/vB to relative v_BA = vB - vA!)
    var vScale = isNarrow ? 3.2 : 4.2;
    var dispVA = M.lerp(phys.vA, 0, camLock);
    var dispVB = M.lerp(phys.vB, phys.vRel, camLock);

    if (Math.abs(dispVA) >= 0.4) {
      D.arrow(ctx, xAScreen, laneAY - 34, xAScreen + dispVA * vScale, laneAY - 34, {
        color: '#2563EB',
        lineWidth: 2.4,
        headLen: 8.5,
        headWidth: 5.5
      });
      D.mathLabel(ctx, 'v', 'A', xAScreen + dispVA * vScale + (dispVA > 0 ? 5 : -5), laneAY - 34, {
        color: '#1D4ED8',
        size: 12,
        align: dispVA > 0 ? 'left' : 'right'
      });
    }

    if (Math.abs(dispVB) >= 0.4) {
      D.arrow(ctx, xBScreen, laneBY - 34, xBScreen + dispVB * vScale, laneBY - 34, {
        color: '#D9483B',
        lineWidth: 2.6,
        headLen: 9,
        headWidth: 6
      });
      var bSub = camLock > 0.6 ? 'BA' : 'B';
      D.mathLabel(ctx, 'v', bSub, xBScreen + dispVB * vScale + (dispVB > 0 ? 5 : -5), laneBY - 34, {
        color: '#C83226',
        size: 12.5,
        align: dispVB > 0 ? 'left' : 'right',
        suffix: ' = ' + (dispVB > 0 ? '+' : '') + dispVB.toFixed(0)
      });
    } else if (camLock > 0.6) {
      D.pillLabel(ctx, 'v_BA = 0（止まって見える！）', xBScreen, laneBY - 36, {
        bg: 'rgba(254, 242, 242, 0.95)',
        border: '#FCA5A5',
        color: '#C83226',
        size: 10.5
      });
    }

    // 5. Vector Subtraction Diagram at Top (Teacher's Eye)
    if (teacherAlpha > 0.05) {
      ctx.save();
      ctx.globalAlpha = teacherAlpha;

      var diagY = 44;
      var baseX = width * 0.5;
      var s = isNarrow ? 2.6 : 3.6;

      // vB (red) -> then add (-vA) (dashed blue) -> resultant v_BA!
      var vBStart = baseX - (phys.vB * s) * 0.35;
      var vBEnd = vBStart + phys.vB * s;
      var negAEnd = vBEnd - phys.vA * s;

      // v_B
      if (Math.abs(phys.vB) > 0.3) {
        D.arrow(ctx, vBStart, diagY, vBEnd, diagY, { color: 'rgba(217, 72, 59, 0.45)', lineWidth: 2, headLen: 7, headWidth: 4.5 });
      }
      // -v_A
      if (Math.abs(phys.vA) > 0.3) {
        D.arrow(ctx, vBEnd, diagY + 12, negAEnd, diagY + 12, { color: '#2563EB', lineWidth: 2, headLen: 7, headWidth: 4.5, dashed: [3, 2] });
      }
      // Resultant v_BA
      if (Math.abs(phys.vRel) > 0.3) {
        D.arrow(ctx, vBStart, diagY + 25, negAEnd, diagY + 25, { color: '#D9483B', lineWidth: 2.8, headLen: 9, headWidth: 6 });
      }

      var relSign = phys.vRel > 0 ? '+' : '';
      D.pillLabel(
        ctx,
        '相対速度  v_BA = v_B − v_A = (' + phys.vB + ') − (' + phys.vA + ') = ' + relSign + phys.vRel + ' m/s',
        width * 0.5,
        20,
        { bg: 'rgba(255,255,255,0.94)', border: '#CBD5E1', color: '#16243D', size: isNarrow ? 10 : 11.5 }
      );

      ctx.restore();
    }
  }

  function syncUI() {
    if (!ui.aSlider) return;
    ui.aSlider.value = String(params.vA);
    ui.aVal.textContent = (params.vA > 0 ? '+' : '') + params.vA + ' m/s';
    ui.bSlider.value = String(params.vB);
    ui.bVal.textContent = (params.vB > 0 ? '+' : '') + params.vB + ' m/s';

    ui.presetBtns.forEach(function (btn) {
      var pr = PRESETS.filter(function (x) { return x.id === btn.dataset.presetId; })[0];
      var match = pr && params.vA === pr.vA && params.vB === pr.vB;
      btn.className = match
        ? 'px-2.5 py-1 rounded-lg text-[11px] font-bold bg-cobalt text-white border border-cobalt cursor-pointer'
        : 'px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-50 hover:bg-slate-100 text-slate-600 border border-slate-200 cursor-pointer';
    });
  }

  function applyParams(vA, vB, mode) {
    params.vA = M.clamp(Math.round(vA), -16, 20);
    params.vB = M.clamp(Math.round(vB), -16, 20);
    syncUI();
    if (coreApi) coreApi.refreshUnit({ prevDuration: T_TOTAL, timeMode: mode || 'preserveRatio' });
  }

  var unitDef = {
    id: '1-5',
    code: '1-5',
    chapter: 1,
    order: 5,
    title: '相対速度',
    subtitle: '観測者の座標系に乗り換える',
    status: 'available',
    paramToggleLabel: 'vA・vB を操作',

    perspectives: [
      { id: 'ground', value: 0, percentLabel: '0%', label: '生徒の目（地面視点）', shortLabel: '地面視点', sublabel: '外から両方を見る', badgeText: '地面からの見え方', tone: 'student' },
      { id: 'carA', value: 1, percentLabel: '100%', label: '物理の先生の目（A視点）', shortLabel: 'Aの運転席', sublabel: 'Aを止めて −vA を足す', badgeText: '車Aから見た相対速度', tone: 'teacher1' }
    ],

    problem: [
      { text: '東向きに速さ ', role: 'plain' },
      { html: '<i class="math-var">v</i><span class="math-sub">A</span> で走る車Aの中から', role: 'premise', tag: 'Aを基準（静止）にする ＝ 全体に −vA' },
      { text: '、', role: 'plain' },
      { html: '速さ <i class="math-var">v</i><span class="math-sub">B</span> で走る車B', role: 'quantity', tag: '相手 − 自分 ＝ vB − vA' },
      { text: ' を見たときの相対速度を求めよ。', role: 'plain' }
    ],

    duration: T_TOTAL,
    defaultTime: 0,
    keyPoints: [
      { id: 'mid', label: 'すれ違い付近で止める', time: 2.0 }
    ],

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
              '<span class="text-[11px] font-semibold text-cobalt shrink-0 min-w-[74px]">車A（自分）<i class="math-var">v</i><span class="math-sub">A</span></span>' +
              '<input type="range" data-role="va" min="-16" max="20" step="2" value="10" class="param-range flex-1">' +
              '<span data-role="va-val" class="font-display text-[11px] font-bold tabular-nums text-navy min-w-[54px] text-right">+10 m/s</span>' +
            '</label>' +
            '<label class="flex items-center gap-2">' +
              '<span class="text-[11px] font-semibold text-vermilion shrink-0 min-w-[74px]">車B（相手）<i class="math-var">v</i><span class="math-sub">B</span></span>' +
              '<input type="range" data-role="vb" min="-16" max="20" step="2" value="16" class="param-range flex-1">' +
              '<span data-role="vb-val" class="font-display text-[11px] font-bold tabular-nums text-navy min-w-[54px] text-right">+16 m/s</span>' +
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
          applyParams(pr.vA, pr.vB, api.getState().isPlaying ? 'reset' : 'keypoint');
        });
        pw.appendChild(b);
        ui.presetBtns.push(b);
      });

      ui.aSlider = container.querySelector('[data-role="va"]');
      ui.aVal = container.querySelector('[data-role="va-val"]');
      ui.bSlider = container.querySelector('[data-role="vb"]');
      ui.bVal = container.querySelector('[data-role="vb-val"]');

      ui.aSlider.addEventListener('input', function () {
        applyParams(parseFloat(ui.aSlider.value), params.vB, 'preserveRatio');
      });
      ui.bSlider.addEventListener('input', function () {
        applyParams(params.vA, parseFloat(ui.bSlider.value), 'preserveRatio');
      });
      syncUI();
    },

    updateParamPanel: syncUI,

    legend: [
      { color: '#2563EB', label: '車A（観測者・自分）' },
      { color: '#D9483B', label: '車B（相手）と相対速度 v_BA' }
    ],

    computeState: computeState,

    timeFromCanvasPoint: function (cx, cy, width) {
      return M.clamp((cx / Math.max(1, width)) * T_TOTAL, 0, T_TOTAL);
    },

    getCaption: function (phys, lens) {
      if (lens > 0.7 && phys.vRel === 0) {
        return {
          tone: 'teacher',
          text: '並走：Aと同じ速さで走るBは、Aの窓からは完全に止まって見える'
        };
      }
      return null;
    },

    render: render
  };

  Sagredo.registerUnit(unitDef);
})(window.Sagredo);
