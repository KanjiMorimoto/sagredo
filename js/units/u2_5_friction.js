/**
 * Unit 2-5: 静止摩擦力と動摩擦力（Static Friction vs. Kinetic Friction）
 * 生徒の目（0%）：重い木箱を引っ張る。「摩擦力はいつでも一定の μN？」と誤解しがち
 * 物理の先生の目（100%）：引く力 F を 0 → 36 N へ増やすと連動する F-f グラフ！
 *   - 静止中（0 ≤ F < μN）：静止摩擦力 f = F（45°の直線で引く力に合わせて自動で増える！）
 *   - 限界点（F = μN）：最大静止摩擦力 f0 = μN（動き出す直前のピーク！）
 *   - 運動中（F > μN）：動摩擦力 f' = μ'N へガクッと下がり、合力 F - f' > 0 で加速する！
 */
(function (Sagredo) {
  'use strict';
  if (!Sagredo) return;

  var M = Sagredo.math;
  var D = Sagredo.draw;

  var T_TOTAL = 4.0;
  var F_MAX = 36.0; // N at t = T_TOTAL
  var PRESETS = [
    { id: 'normal', label: '標準の木箱 (μ=0.5, μ\'=0.35)', mass: 4.0, mu: 0.50, muK: 0.35 },
    { id: 'heavy',  label: '重い木箱 (最大摩擦 29.4 N)',   mass: 6.0, mu: 0.50, muK: 0.35 },
    { id: 'slick',  label: 'すべりやすい床 (μ=0.25)',      mass: 4.0, mu: 0.25, muK: 0.18 }
  ];

  var params = { mass: 4.0, mu: 0.50, muK: 0.35, presetId: 'normal' };
  var derived = {};
  var coreApi = null;
  var ui = { fSlider: null, fVal: null, presetBtns: [] };

  function recompute() {
    var N = params.mass * 9.8;
    var fMaxStatic = params.mu * N;
    var fKinetic = params.muK * N;
    var tSlip = M.clamp((fMaxStatic / F_MAX) * T_TOTAL, 0.2, T_TOTAL - 0.2);

    derived = {
      N: N,
      fMaxStatic: fMaxStatic,
      fKinetic: fKinetic,
      tSlip: tSlip
    };

    unitDef.duration = T_TOTAL;
    unitDef.keyPoints = [
      { id: 'slip', label: '動き出す瞬間で止める', time: tSlip }
    ];
  }

  function computeState(t) {
    var ct = M.clamp(t, 0, T_TOTAL);
    var F = (ct / T_TOTAL) * F_MAX;
    var isMoving = F > derived.fMaxStatic + 0.05;
    var isAtSlip = Math.abs(F - derived.fMaxStatic) < 0.6;
    var f = isMoving ? derived.fKinetic : F;
    var netF = Math.max(0, F - f);

    // Visual slide displacement after slipping
    var slideDist = 0;
    if (isMoving) {
      var dt = ct - derived.tSlip;
      slideDist = Math.min(1.0, 0.45 * dt * dt);
    }

    return {
      t: ct,
      F: F,
      f: f,
      netF: netF,
      isMoving: isMoving,
      isAtSlip: isAtSlip,
      slideDist: slideDist
    };
  }

  function render(ctx, width, height, phys, lens) {
    var isNarrow = width < 560;
    var everydayAlpha = 1 - M.smoothstep(0.08, 0.72, lens);
    var teacherAlpha = M.smoothstep(0.24, 0.85, lens);

    var leftAreaW = isNarrow ? width : width * 0.52;
    var floorY = height * (isNarrow ? 0.56 : 0.68);
    var crateW = isNarrow ? 50 : 62;
    var crateH = isNarrow ? 38 : 46;
    var baseX = leftAreaW * 0.38;
    var crateX = baseX + phys.slideDist * (isNarrow ? 65 : 95);
    var crateCY = floorY - crateH / 2;

    // 1. Everyday Rough Floor & Pulling Scene
    ctx.save();
    if (everydayAlpha > 0.01) {
      ctx.globalAlpha = everydayAlpha;
      ctx.fillStyle = '#F7F9FC';
      ctx.fillRect(0, 0, width, floorY);
      ctx.fillStyle = '#EAE2D3';
      ctx.fillRect(0, floorY, width, height - floorY);
      ctx.globalAlpha = 1;
    }

    // Rough surface floor line with micro-teeth texture
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(16, floorY);
    ctx.lineTo(leftAreaW - 14, floorY);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(100, 116, 139, 0.45)';
    ctx.lineWidth = 1;
    for (var rx = 20; rx < leftAreaW - 18; rx += 9) {
      ctx.beginPath();
      ctx.moveTo(rx, floorY);
      ctx.lineTo(rx - 3, floorY + 6);
      ctx.stroke();
    }

    // Rope pulling right
    var ropeEndX = crateX + crateW / 2 + 28 + phys.F * 0.9;
    ctx.strokeStyle = '#92400E';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(crateX + crateW / 2, crateCY);
    ctx.lineTo(Math.min(leftAreaW - 16, ropeEndX), crateCY);
    ctx.stroke();

    // Crate (wood box -> crisp physics block)
    ctx.fillStyle = M.mixRGB([205, 165, 118], [241, 245, 249], teacherAlpha);
    ctx.strokeStyle = '#16243D';
    ctx.lineWidth = 1.8;
    D.roundRect(ctx, crateX - crateW / 2, floorY - crateH, crateW, crateH, 5);
    ctx.fill();
    ctx.stroke();

    // Subtle crate diagonal brace in everyday mode
    if (everydayAlpha > 0.05) {
      ctx.save();
      ctx.globalAlpha = everydayAlpha * 0.45;
      ctx.strokeStyle = '#8A633A';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(crateX - crateW / 2 + 6, floorY - crateH + 6);
      ctx.lineTo(crateX + crateW / 2 - 6, floorY - 6);
      ctx.stroke();
      ctx.restore();
    }

    // Everyday intuitive status pill
    if (everydayAlpha > 0.1) {
      ctx.save();
      ctx.globalAlpha = everydayAlpha;
      var msg = phys.isMoving
        ? 'すべり出した！（急に軽くなったように感じる！）'
        : phys.F < 0.5
          ? 'まだ引いていない（静止）'
          : '引っ張っているのにびくともしない… (F = ' + phys.F.toFixed(1) + ' N)';
      D.pillLabel(ctx, msg, leftAreaW * 0.5, floorY + 34, {
        bg: 'rgba(255, 251, 235, 0.94)',
        border: '#F59E0B',
        color: '#B45309',
        size: isNarrow ? 10 : 11
      });
      ctx.restore();
    }

    // 2. Teacher's Eye: Force Arrows (F blue, f red) + Live F-f Graph!
    if (teacherAlpha > 0.02) {
      ctx.save();
      ctx.globalAlpha = teacherAlpha;

      var fScale = isNarrow ? 2.1 : 2.6;
      var fLen = phys.F * fScale;
      var fricLen = phys.f * fScale;

      // Pulling Force F (Cobalt Blue, rightward)
      if (fLen >= 3) {
        D.arrow(ctx, crateX + crateW / 2, crateCY, crateX + crateW / 2 + fLen, crateCY, {
          color: '#2563EB',
          lineWidth: 2.8,
          headLen: 9,
          headWidth: 6
        });
        D.mathLabel(ctx, 'F', '', crateX + crateW / 2 + fLen + 5, crateCY - 12, {
          color: '#1D4ED8',
          size: 12.5,
          align: 'left',
          suffix: ' = ' + phys.F.toFixed(1) + ' N'
        });
      }

      // Friction Force f (Vermilion Red, leftward along contact surface)
      if (fricLen >= 3) {
        D.arrow(ctx, crateX, floorY - 3, crateX - fricLen, floorY - 3, {
          color: '#D9483B',
          lineWidth: 2.8,
          headLen: 9,
          headWidth: 6
        });
        var fName = phys.isMoving ? 'f\' (動摩擦)' : phys.isAtSlip ? 'f₀ = μN (最大)' : 'f = F (静止摩擦)';
        D.mathLabel(ctx, 'f', '', crateX - fricLen - 5, floorY - 16, {
          color: '#C83226',
          size: 11.5,
          align: 'right',
          suffix: ' = ' + phys.f.toFixed(1) + ' N'
        });
        D.pillLabel(ctx, fName, crateX, floorY + 28, {
          bg: phys.isMoving ? 'rgba(254, 242, 242, 0.95)' : 'rgba(239, 246, 255, 0.95)',
          border: phys.isMoving ? '#FCA5A5' : '#93C5FD',
          color: phys.isMoving ? '#C83226' : '#1D4ED8',
          size: 10.5
        });
      } else {
        D.pillLabel(ctx, 'F = 0 N → 静止摩擦力 f = 0 N', crateX, floorY + 28, {
          bg: '#F8FAFC',
          border: '#CBD5E1',
          color: '#475569',
          size: 10.5
        });
      }

      // ---- Synchronized Live F vs f Graph (Right Half on Desktop, Compact Lower on Mobile) ----
      var gLeft = isNarrow ? 50 : width * 0.57;
      var gRight = width - (isNarrow ? 20 : 26);
      var gTop = isNarrow ? floorY + 54 : 52;
      var gBot = height - (isNarrow ? 18 : 34);
      var gW = Math.max(120, gRight - gLeft);
      var gH = Math.max(54, gBot - gTop);

      var yMax = Math.max(32, derived.fMaxStatic + 6);
      var toGx = function (Fv) { return gLeft + (Fv / F_MAX) * gW; };
      var toGy = function (fv) { return gBot - (fv / yMax) * gH; };

      // Graph panel card (desktop)
      if (!isNarrow) {
        ctx.fillStyle = 'rgba(248, 250, 252, 0.92)';
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 1;
        D.roundRect(ctx, gLeft - 22, gTop - 20, gW + 38, gH + 46, 10);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#16243D';
        ctx.font = '700 11px "Noto Sans JP", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('引く力 F と 摩擦力 f のグラフ', gLeft, gTop - 10);
      }

      // Axes
      D.arrow(ctx, gLeft - 4, gBot, gRight + 8, gBot, { color: '#475569', lineWidth: 1.3, headLen: 6, headWidth: 4 });
      D.arrow(ctx, gLeft, gBot + 4, gLeft, gTop - 4, { color: '#475569', lineWidth: 1.3, headLen: 6, headWidth: 4 });
      D.mathLabel(ctx, 'F', '', gRight + 6, gBot + 11, { color: '#1D4ED8', size: 11, align: 'right' });
      D.mathLabel(ctx, 'f', '', gLeft - 7, gTop, { color: '#C83226', size: 11, align: 'right' });

      var xSlip = toGx(derived.fMaxStatic);
      var yMaxS = toGy(derived.fMaxStatic);
      var yKin = toGy(derived.fKinetic);

      // Full reference friction curve (dashed)
      ctx.strokeStyle = 'rgba(217, 72, 59, 0.30)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(gLeft, gBot);
      ctx.lineTo(xSlip, yMaxS);
      ctx.lineTo(xSlip, yKin);
      ctx.lineTo(gRight, yKin);
      ctx.stroke();
      ctx.setLineDash([]);

      // Active traced curve up to current F
      ctx.strokeStyle = '#D9483B';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(gLeft, gBot);
      if (!phys.isMoving) {
        ctx.lineTo(toGx(phys.F), toGy(phys.f));
      } else {
        ctx.lineTo(xSlip, yMaxS);
        ctx.moveTo(xSlip, yKin);
        ctx.lineTo(toGx(phys.F), yKin);
      }
      ctx.stroke();

      // Peak μN & kinetic μ'N annotations on desktop
      if (!isNarrow) {
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.5)';
        ctx.setLineDash([2, 2]);
        ctx.beginPath();
        ctx.moveTo(gLeft, yMaxS);
        ctx.lineTo(xSlip, yMaxS);
        ctx.moveTo(gLeft, yKin);
        ctx.lineTo(xSlip, yKin);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = '#C83226';
        ctx.font = '600 9.5px "Plus Jakarta Sans", "Noto Sans JP", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('最大 μN (' + derived.fMaxStatic.toFixed(1) + 'N)', xSlip, yMaxS - 9);

        ctx.fillStyle = '#475569';
        ctx.textAlign = 'right';
        ctx.fillText('動摩擦 μ\'N (' + derived.fKinetic.toFixed(1) + 'N)', gRight, yKin - 7);
      }

      // Live dot on F-f graph
      ctx.fillStyle = '#16243D';
      ctx.beginPath();
      ctx.arc(toGx(phys.F), toGy(phys.f), 4.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    ctx.restore();
  }

  function syncUI() {
    ui.presetBtns.forEach(function (b) {
      var active = b.dataset.presetId === params.presetId;
      b.className = active
        ? 'px-2.5 py-1 rounded-lg text-[11px] font-bold bg-cobalt text-white border border-cobalt cursor-pointer'
        : 'px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-50 hover:bg-slate-100 text-slate-600 border border-slate-200 cursor-pointer';
    });
  }

  var unitDef = {
    id: '2-5',
    code: '2-5',
    chapter: 2,
    order: 11,
    title: '静止摩擦力と動摩擦力',
    subtitle: 'F-fグラフと動き出す瞬間の限界',
    status: 'available',
    paramToggleLabel: '箱・床の条件',

    problem: [
      { text: 'あらい水平面上に置かれた質量 ', role: 'plain' },
      { html: '<i class="math-var">m</i> の物体を', role: 'premise', tag: '垂直抗力 N = mg' },
      { text: '、右向きに', role: 'plain' },
      { html: '引く力 <i class="math-var">F</i> を 0 から徐々に大きく', role: 'quantity', tag: '静止中は f = F、限界 μN を超えると μ\'N へ低下' },
      { text: 'していった。', role: 'plain' }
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
        '<div class="flex items-center gap-1.5 flex-wrap" data-role="presets">' +
          '<span class="text-[10.5px] font-semibold text-slate-400">条件：</span>' +
        '</div>';
      var pw = container.querySelector('[data-role="presets"]');
      ui.presetBtns = [];
      PRESETS.forEach(function (pr) {
        var b = document.createElement('button');
        b.type = 'button';
        b.dataset.presetId = pr.id;
        b.textContent = pr.label;
        b.addEventListener('click', function () {
          params.presetId = pr.id;
          params.mass = pr.mass;
          params.mu = pr.mu;
          params.muK = pr.muK;
          recompute();
          syncUI();
          api.refreshUnit({ prevDuration: T_TOTAL, timeMode: api.getState().isPlaying ? 'reset' : 'keypoint' });
        });
        pw.appendChild(b);
        ui.presetBtns.push(b);
      });
      syncUI();
    },

    updateParamPanel: syncUI,

    computeState: computeState,

    timeFromCanvasPoint: function (cx, cy, width) {
      return M.clamp((cx / Math.max(1, width)) * T_TOTAL, 0, T_TOTAL);
    },

    getCaption: function (phys, lens) {
      if (lens > 0.7) {
        if (phys.isAtSlip) {
          return {
            tone: 'teacher2',
            text: '最大静止摩擦力',
            html: '動き出す直前の限界 <span class="text-vermilion">f₀ = μN = ' + derived.fMaxStatic.toFixed(1) + ' N</span>！これを超えると一気に動摩擦力へ下がる'
          };
        }
        if (phys.isMoving) {
          return {
            tone: 'teacher',
            text: '動摩擦力',
            html: 'すべり出した後は一定の <span class="text-vermilion">動摩擦力 f\' = μ\'N = ' + derived.fKinetic.toFixed(1) + ' N</span>（F > f\' なので加速する）'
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
