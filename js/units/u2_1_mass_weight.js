/**
 * Unit 2-1: 質量と重さの違い（Mass vs. Weight: m [kg] vs. W = mg [N]）
 * 生徒の目（0%）：「月に行くと軽くなるから質量も1/6、宇宙なら無重力だから指1本で軽々動かせる」と誤解しがち
 * 物理の先生の目（100%）：地球・月・無重力空間の3環境を並べて、
 *   - ばねばかりの重力 W = mg（赤）は 58.8 N → 9.8 N → 0 N と変化するのに、
 *   - 横から同じ力 F = 12 N で押したときの加速度 a = F/m（青）は3環境すべて完全に同じ（動きにくさ＝質量 m = 6.0 kg は不変！）ことを同時実証！
 */
(function (Sagredo) {
  'use strict';
  if (!Sagredo) return;

  var M = Sagredo.math;
  var D = Sagredo.draw;

  var T_TOTAL = 2.6;
  var PUSH_FORCE = 12.0; // N (same horizontal push in all 3 environments!)
  var ENVS = [
    { id: 'earth', name: '地球上',   g: 9.8,  sky: '#EBF4FC', ground: '#DCE6D5', badge: 'g = 9.8 m/s²' },
    { id: 'moon',  name: '月面',     g: 1.63, sky: '#ECEFF4', ground: '#D5D8DE', badge: 'g = 1.63 m/s²' },
    { id: 'space', name: '宇宙空間', g: 0.0,  sky: '#1E293B', ground: null,      badge: 'g = 0（無重力）' }
  ];

  var params = { mass: 6 };
  var coreApi = null;
  var ui = { mSlider: null, mVal: null };

  function computeState(t) {
    var ct = M.clamp(t, 0, T_TOTAL);
    var a = PUSH_FORCE / params.mass; // IDENTICAL across Earth, Moon, Space!
    var x = 0.5 * a * ct * ct;
    var v = a * ct;
    return {
      t: ct,
      mass: params.mass,
      a: a,
      x: x,
      v: v,
      isAtMid: Math.abs(ct - 1.6) < 0.05
    };
  }

  function drawSpring(ctx, x, y1, y2, coils, color) {
    var h = y2 - y1;
    if (h < 8) return;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y1);
    var seg = h / (coils * 2 + 2);
    ctx.lineTo(x, y1 + seg);
    for (var i = 0; i < coils; i++) {
      var cy1 = y1 + seg * (2 * i + 1.5);
      var cy2 = y1 + seg * (2 * i + 2.5);
      ctx.lineTo(x - 5, cy1);
      ctx.lineTo(x + 5, cy2);
    }
    ctx.lineTo(x, y2 - seg);
    ctx.lineTo(x, y2);
    ctx.stroke();
    ctx.restore();
  }

  function render(ctx, width, height, phys, lens) {
    var isNarrow = width < 540;
    var everydayAlpha = 1 - M.smoothstep(0.08, 0.72, lens);
    var teacherAlpha = M.smoothstep(0.24, 0.85, lens);

    var colW = width / 3;
    var headerTop = isNarrow ? 50 : 42;
    var headerH = headerTop + 34;
    var splitY = headerH + (height - headerH) * 0.56; // Top half: Weight (Spring Scale), Bottom half: Mass (Horizontal Push Test!)

    // Draw 3 environment columns: Earth | Moon | Space
    for (var i = 0; i < 3; i++) {
      var env = ENVS[i];
      var x0 = i * colW;
      var cx = x0 + colW * 0.5;
      var isSpace = env.id === 'space';

      ctx.save();
      // Subtle column backdrop
      var bgTop = isSpace ? M.mixRGB([30, 41, 59], [248, 250, 252], teacherAlpha) : M.mixRGB([238, 245, 252], [255, 255, 255], teacherAlpha);
      ctx.fillStyle = bgTop;
      ctx.fillRect(x0, 0, colW, height);

      if (i > 0) {
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(Math.round(x0) + 0.5, headerTop);
        ctx.lineTo(Math.round(x0) + 0.5, height - 4);
        ctx.stroke();
      }

      // Stars in Space (everyday view)
      if (isSpace && everydayAlpha > 0.05) {
        ctx.fillStyle = 'rgba(255, 255, 255, ' + (everydayAlpha * 0.65).toFixed(2) + ')';
        for (var st = 0; st < 12; st++) {
          var sx = x0 + ((st * 37 + 13) % Math.max(20, Math.floor(colW - 14))) + 7;
          var sy = ((st * 53 + 29) % Math.max(40, Math.floor(height - 30))) + 20;
          ctx.beginPath();
          ctx.arc(sx, sy, st % 3 === 0 ? 1.4 : 0.9, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Column title
      var titleColor = isSpace && everydayAlpha > 0.5 ? '#F8FAFC' : '#16243D';
      ctx.fillStyle = titleColor;
      ctx.font = '700 ' + (isNarrow ? '11px' : '12.5px') + ' "Noto Sans JP", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(env.name, cx, headerTop + 2);

      ctx.fillStyle = isSpace && everydayAlpha > 0.5 ? '#94A3B8' : '#64748B';
      ctx.font = '500 9.5px "Plus Jakarta Sans", "Noto Sans JP", sans-serif';
      ctx.fillText(env.badge, cx, headerTop + 18);

      // ---- TOP HALF: Weight Test (Spring Scale: W = mg) ----
      var anchorY = headerH + 4;
      var weightN = phys.mass * env.g;
      var maxWeightN = 12 * 9.8;
      var stretchPx = M.lerp(10, isNarrow ? 34 : 46, M.clamp(weightN / maxWeightN, 0, 1));
      var blockSize = M.lerp(18, 28, (phys.mass - 2) / 10);
      var hangY = anchorY + stretchPx;

      // Ceiling bar
      ctx.strokeStyle = isSpace && everydayAlpha > 0.5 ? '#64748B' : '#94A3B8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - 22, anchorY);
      ctx.lineTo(cx + 22, anchorY);
      ctx.stroke();

      // Spring
      drawSpring(ctx, cx, anchorY, hangY, 5, isSpace && everydayAlpha > 0.5 ? '#94A3B8' : '#64748B');

      // Hanging block
      ctx.fillStyle = '#E2E8F0';
      ctx.strokeStyle = '#1D3557';
      ctx.lineWidth = 1.6;
      D.roundRect(ctx, cx - blockSize / 2, hangY, blockSize, blockSize, 4);
      ctx.fill();
      ctx.stroke();

      // Internal matter grid dots (representing INVARIANT mass m!)
      ctx.fillStyle = '#1D3557';
      var dotCount = Math.min(9, Math.max(2, Math.round(phys.mass / 1.5)));
      var cols = Math.ceil(Math.sqrt(dotCount));
      for (var d = 0; d < dotCount; d++) {
        var rIdx = Math.floor(d / cols);
        var cIdx = d % cols;
        var dx = cx - ((cols - 1) * 4.5) / 2 + cIdx * 4.5;
        var dy = hangY + blockSize * 0.5 - ((Math.ceil(dotCount / cols) - 1) * 4.5) / 2 + rIdx * 4.5;
        ctx.beginPath();
        ctx.arc(dx, dy, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }

      // Gravity vector W = mg (Vermilion Red — varies dramatically!)
      var mgPx = M.clamp(weightN * (isNarrow ? 0.52 : 0.72), 0, isNarrow ? 34 : 48);
      if (mgPx >= 4) {
        D.arrow(ctx, cx, hangY + blockSize * 0.5, cx, hangY + blockSize * 0.5 + mgPx, {
          color: '#D9483B',
          lineWidth: 2.6,
          headLen: 8.5,
          headWidth: 5.5
        });
      }

      // Weight readout pill
      D.pillLabel(
        ctx,
        '重さ W = ' + weightN.toFixed(1) + ' N',
        cx,
        splitY - 12,
        {
          bg: weightN < 0.1 ? 'rgba(241,245,249,0.95)' : 'rgba(254, 242, 242, 0.95)',
          border: weightN < 0.1 ? '#CBD5E1' : '#FCA5A5',
          color: weightN < 0.1 ? '#475569' : '#C83226',
          size: isNarrow ? 9.5 : 10.5
        }
      );

      // ---- BOTTOM HALF: Mass / Inertia Test (Same Horizontal Force F = 12 N!) ----
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(x0 + 8, splitY + 4);
      ctx.lineTo(x0 + colW - 8, splitY + 4);
      ctx.stroke();
      ctx.setLineDash([]);

      var pushTrackY = height - (isNarrow ? 36 : 42);
      var trackL = x0 + (isNarrow ? 16 : 26);
      var trackR = x0 + colW - (isNarrow ? 14 : 24);
      var maxPushDist = 0.5 * (PUSH_FORCE / 2) * T_TOTAL * T_TOTAL; // at m=2kg max
      var curFrac = M.clamp(phys.x / Math.max(6, maxPushDist * 0.55), 0, 1);

      // Everyday view misconception: student imagines Space box flies off much faster;
      // Teacher's Eye reveals ALL 3 boxes accelerate at the EXACT SAME rate a = F / m!
      var naiveBoost = isSpace ? 2.4 : (env.id === 'moon' ? 1.55 : 1.0);
      var shownFrac = M.clamp(curFrac * M.lerp(naiveBoost, 1.0, teacherAlpha), 0, 1);
      var boxX = trackL + shownFrac * (trackR - trackL - blockSize) + blockSize * 0.5;

      // Track line
      ctx.strokeStyle = isSpace && everydayAlpha > 0.5 ? '#475569' : '#94A3B8';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(trackL, pushTrackY);
      ctx.lineTo(trackR, pushTrackY);
      ctx.stroke();

      // Sliding box
      ctx.fillStyle = '#DBEAFE';
      ctx.strokeStyle = '#1D4ED8';
      ctx.lineWidth = 1.6;
      D.roundRect(ctx, boxX - blockSize / 2, pushTrackY - blockSize, blockSize, blockSize, 4);
      ctx.fill();
      ctx.stroke();

      // Same horizontal force arrow F = 12 N
      D.arrow(ctx, boxX - blockSize / 2 - 22, pushTrackY - blockSize * 0.5, boxX - blockSize / 2 - 2, pushTrackY - blockSize * 0.5, {
        color: '#2563EB',
        lineWidth: 2.2,
        headLen: 7,
        headWidth: 5
      });

      // Bottom badge showing invariant mass & acceleration in Teacher's Eye
      if (teacherAlpha > 0.1) {
        ctx.save();
        ctx.globalAlpha = teacherAlpha;
        D.pillLabel(
          ctx,
          isNarrow
            ? 'm=' + phys.mass + 'kg · a=' + phys.a.toFixed(1)
            : '質量 m = ' + phys.mass + ' kg（同じ）→ a = ' + phys.a.toFixed(1) + ' m/s²',
          cx,
          height - 15,
          { bg: 'rgba(239, 246, 255, 0.95)', border: '#93C5FD', color: '#1D4ED8', size: isNarrow ? 9 : 10.2 }
        );
        ctx.restore();
      } else if (everydayAlpha > 0.2) {
        ctx.save();
        ctx.globalAlpha = everydayAlpha;
        var myth = isSpace ? '無重力だから軽い？（誤解）' : env.id === 'moon' ? '1/6だから押しやすい？' : '横から F = 12 N で押す';
        D.pillLabel(ctx, myth, cx, height - 15, {
          bg: 'rgba(255, 251, 235, 0.92)',
          border: '#F59E0B',
          color: '#B45309',
          size: isNarrow ? 8.5 : 9.8
        });
        ctx.restore();
      }

      ctx.restore();
    }
  }

  function syncUI() {
    if (!ui.mSlider) return;
    ui.mSlider.value = String(params.mass);
    ui.mVal.textContent = params.mass + '.0 kg';
  }

  var unitDef = {
    id: '2-1',
    code: '2-1',
    chapter: 2,
    order: 7,
    title: '質量と重さの違い',
    subtitle: '動きにくさ（不変）と重力（場所依存）',
    status: 'available',
    paramToggleLabel: '質量 m を変更',

    problem: [
      { html: '質量 <i class="math-var">m</i> = 6.0 kg の物体', role: 'premise', tag: '物質の量・動きにくさ（宇宙でも不変）' },
      { text: 'を、', role: 'plain' },
      { text: '地球上・月面・無重力の宇宙空間', role: 'quantity', tag: '重力加速度 g が 9.8 → 1.63 → 0 と変化' },
      { text: 'へ運んだとき、質量と重さはどう変化するか。', role: 'plain' }
    ],

    duration: T_TOTAL,
    defaultTime: 0,
    keyPoints: [
      { id: 'mid', label: '同じ進み具合で止める', time: 1.6 }
    ],

    shouldAutoOpenParamPanel: function (lens) {
      return lens >= 0.7;
    },

    mountParamPanel: function (container, api) {
      coreApi = api;
      container.innerHTML =
        '<div class="flex items-center justify-between gap-3 flex-wrap">' +
          '<label class="flex items-center gap-2.5 flex-1 min-w-[200px] max-w-md">' +
            '<span class="text-[11px] font-semibold text-cobalt shrink-0">物体の質量 <i class="math-var">m</i></span>' +
            '<input type="range" data-role="mass" min="2" max="12" step="1" value="6" class="param-range flex-1">' +
            '<span data-role="mass-val" class="font-display text-[11px] font-bold tabular-nums text-navy min-w-[46px] text-right">6.0 kg</span>' +
          '</label>' +
          '<span class="text-[10.5px] font-medium text-slate-500">横から押す力 <b class="text-cobalt">F = 12 N</b>（3か所共通）</span>' +
        '</div>';

      ui.mSlider = container.querySelector('[data-role="mass"]');
      ui.mVal = container.querySelector('[data-role="mass-val"]');
      ui.mSlider.addEventListener('input', function () {
        params.mass = parseFloat(ui.mSlider.value);
        syncUI();
        api.refreshUnit({ prevDuration: T_TOTAL, timeMode: 'preserveRatio' });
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
        return {
          tone: 'teacher',
          text: '質量と重さの本質',
          html: '上段の<span class="text-vermilion">重さ W = mg</span> は宇宙で 0 N だが、下段の<span class="text-cobalt">動きにくさ（質量 m）</span>は3か所すべて同じ！'
        };
      }
      return null;
    },

    render: render
  };

  Sagredo.registerUnit(unitDef);
})(window.Sagredo);
