/**
 * Unit 2-3: つり合いと作用・反作用（Equilibrium vs. Action-Reaction）
 * 生徒の目（0%）：机の上の本が静止している絵。「重力と垂直抗力が作用・反作用？」と混同しがち
 * 物理の先生の目（100%）：「本」「机」「地球」を縦に分解（爆発図）して主語・目的語を可視化！
 *   - つり合い：同じ「本」にはたらく2力（地球→本 の重力、机→本 の垂直抗力）
 *   - 作用・反作用：異なる2物体間のペア（机→本 ⇄ 本→机、地球→本 ⇄ 本→地球）
 */
(function (Sagredo) {
  'use strict';
  if (!Sagredo) return;

  var M = Sagredo.math;
  var D = Sagredo.draw;

  var T_TOTAL = 4.0; // Smoothly cycles highlight emphasis or lets user toggle manually
  var MODES = [
    { id: 'both',        label: '両方まとめて比較' },
    { id: 'equilibrium', label: 'つり合い（1物体に2力）' },
    { id: 'action',      label: '作用・反作用（2物体間のペア）' }
  ];

  var params = { mode: 'both' };
  var coreApi = null;
  var ui = { btns: [] };

  function computeState(t) {
    var ct = M.clamp(t, 0, T_TOTAL);
    var pulse = 0.5 + 0.5 * Math.sin(ct * Math.PI * 1.5);
    return { t: ct, pulse: pulse };
  }

  function render(ctx, width, height, phys, lens) {
    var isNarrow = width < 520;
    var sep = M.smoothstep(0.15, 0.88, lens); // 0 = touching everyday view -> 1 = exploded free-body view!
    var teacherAlpha = M.smoothstep(0.25, 0.85, lens);

    var cx = width * (isNarrow ? 0.44 : 0.40);

    // Vertical positions separate cleanly as lens -> 100%
    var bookW = isNarrow ? 76 : 94;
    var bookH = 22;
    var tableW = isNarrow ? 128 : 162;
    var tableTopH = 14;

    var baseTableY = height * 0.56;
    var bookY = M.lerp(baseTableY - bookH, height * 0.24, sep);
    var tableY = M.lerp(baseTableY, height * 0.53, sep);
    var earthY = M.lerp(height - 22, height - 24, sep);

    // 1. Subtle background
    ctx.fillStyle = M.mixRGB([246, 249, 253], [255, 255, 255], teacherAlpha);
    ctx.fillRect(0, 0, width, height);

    // 2. Earth arc at bottom
    ctx.save();
    ctx.fillStyle = M.mixRGB([210, 227, 206], [226, 232, 240], teacherAlpha);
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(cx, earthY + 62, isNarrow ? 150 : 210, 68, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#475569';
    ctx.font = '700 11px "Noto Sans JP", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('地球', cx, earthY + 11);
    ctx.restore();

    // 3. Table
    ctx.save();
    ctx.fillStyle = M.mixRGB([212, 180, 140], [241, 245, 249], teacherAlpha);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.6;
    D.roundRect(ctx, cx - tableW / 2, tableY, tableW, tableTopH, 3);
    ctx.fill();
    ctx.stroke();
    // Table legs (shorten gracefully when separated so Earth stays cleanly visible below)
    var legH = M.lerp(earthY - (tableY + tableTopH), 34, sep);
    ctx.fillStyle = M.mixRGB([194, 160, 120], [226, 232, 240], teacherAlpha);
    ctx.fillRect(cx - tableW / 2 + 12, tableY + tableTopH, 9, legH);
    ctx.strokeRect(cx - tableW / 2 + 12, tableY + tableTopH, 9, legH);
    ctx.fillRect(cx + tableW / 2 - 21, tableY + tableTopH, 9, legH);
    ctx.strokeRect(cx + tableW / 2 - 21, tableY + tableTopH, 9, legH);

    ctx.fillStyle = '#334155';
    ctx.font = '700 11px "Noto Sans JP", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('机', cx - tableW / 2 + 6, tableY + 10);
    ctx.restore();

    // 4. Book
    ctx.save();
    ctx.fillStyle = M.mixRGB([59, 107, 165], [239, 246, 255], teacherAlpha);
    ctx.strokeStyle = '#1D3557';
    ctx.lineWidth = 1.8;
    D.roundRect(ctx, cx - bookW / 2, bookY, bookW, bookH, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = teacherAlpha > 0.5 ? '#16243D' : '#FFFFFF';
    ctx.font = '700 11.5px "Noto Sans JP", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('本', cx, bookY + bookH / 2 + 0.5);
    ctx.restore();

    // 5. Everyday misconception bubble at 0%
    var everydayAlpha = 1 - M.smoothstep(0.08, 0.65, lens);
    if (everydayAlpha > 0.02) {
      ctx.save();
      ctx.globalAlpha = everydayAlpha;
      D.pillLabel(ctx, '本は静止している（重力と垂直抗力は作用・反作用？）', width * 0.5, 28, {
        bg: 'rgba(255, 251, 235, 0.94)',
        border: '#F59E0B',
        color: '#B45309',
        size: isNarrow ? 10 : 11.5
      });
      ctx.restore();
    }

    // 6. Teacher's Eye: Exploded Force Pairs (Equilibrium vs Action-Reaction!)
    if (teacherAlpha > 0.02) {
      ctx.save();
      ctx.globalAlpha = teacherAlpha;

      var showEq = params.mode === 'both' || params.mode === 'equilibrium';
      var showAct = params.mode === 'both' || params.mode === 'action';

      var eqAlpha = showEq ? 1 : 0.16;
      var actAlpha = showAct ? 1 : 0.16;

      var bookMidY = bookY + bookH / 2;
      var arrLen = isNarrow ? 34 : 42;

      // Highlight halo around Book when showing Equilibrium ("1つの物体にはたらく2力")
      if (showEq) {
        ctx.save();
        ctx.strokeStyle = 'rgba(29, 53, 87, ' + (0.35 + 0.25 * phys.pulse).toFixed(2) + ')';
        ctx.lineWidth = 1.8;
        ctx.setLineDash([4, 3]);
        D.roundRect(ctx, cx - bookW / 2 - 14, bookY - 12, bookW + 28, bookH + 24, 10);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // ---- Force A: Gravity on Book (地球 → 本) [Vermilion, acts on BOOK] ----
      var gx = cx - 18;
      D.arrow(ctx, gx, bookMidY, gx, bookMidY + arrLen, {
        color: '#D9483B',
        lineWidth: 2.8,
        headLen: 9,
        headWidth: 6,
        alpha: Math.max(eqAlpha, actAlpha)
      });
      ctx.save();
      ctx.globalAlpha *= Math.max(eqAlpha, actAlpha);
      ctx.fillStyle = '#C83226';
      ctx.font = '600 ' + (isNarrow ? '9.5px' : '10.5px') + ' "Noto Sans JP", sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('① 地球が本を引く(重力)', gx - 8, bookMidY + arrLen * 0.65);
      ctx.restore();

      // ---- Force B: Normal Force on Book (机 → 本) [Cobalt, acts on BOOK] ----
      var nx = cx + 18;
      D.arrow(ctx, nx, bookY + bookH, nx, bookY + bookH - arrLen, {
        color: '#2563EB',
        lineWidth: 2.8,
        headLen: 9,
        headWidth: 6,
        alpha: Math.max(eqAlpha, actAlpha)
      });
      ctx.save();
      ctx.globalAlpha *= Math.max(eqAlpha, actAlpha);
      ctx.fillStyle = '#1D4ED8';
      ctx.font = '600 ' + (isNarrow ? '9.5px' : '10.5px') + ' "Noto Sans JP", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('② 机が本を押す(垂直抗力)', nx + 8, bookY - 6);
      ctx.restore();

      // ---- Force C: Reaction of Normal Force (本 → 机) [Cobalt, acts on TABLE!] ----
      D.arrow(ctx, nx, tableY, nx, tableY + arrLen, {
        color: '#2563EB',
        lineWidth: 2.8,
        headLen: 9,
        headWidth: 6,
        alpha: actAlpha
      });
      ctx.save();
      ctx.globalAlpha *= actAlpha;
      ctx.fillStyle = '#1D4ED8';
      ctx.font = '600 ' + (isNarrow ? '9.5px' : '10.5px') + ' "Noto Sans JP", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('②’ 本が机を押す力', nx + 8, tableY + arrLen * 0.65);

      // Dashed pair link between ② (on Book) and ②’ (on Table)
      ctx.strokeStyle = 'rgba(37, 99, 235, 0.45)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(nx, bookY + bookH + 3);
      ctx.lineTo(nx, tableY - 3);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // ---- Force D: Reaction of Gravity (本 → 地球) [Vermilion, acts on EARTH!] ----
      D.arrow(ctx, gx, earthY - 2, gx, earthY - 2 - arrLen * 0.85, {
        color: '#D9483B',
        lineWidth: 2.6,
        headLen: 8.5,
        headWidth: 5.5,
        alpha: actAlpha
      });
      ctx.save();
      ctx.globalAlpha *= actAlpha;
      ctx.fillStyle = '#C83226';
      ctx.font = '600 ' + (isNarrow ? '9.5px' : '10.5px') + ' "Noto Sans JP", sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('①’ 本が地球を引く力', gx - 8, earthY - arrLen * 0.5);

      // Dashed gravity pair link between ① and ①’
      ctx.strokeStyle = 'rgba(217, 72, 59, 0.32)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.moveTo(gx, bookMidY + arrLen + 4);
      ctx.lineTo(gx, earthY - arrLen * 0.85 - 4);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Right-hand Summary Card (Desktop)
      if (!isNarrow) {
        var cardX = width - 252;
        var cardY = 44;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 1;
        D.roundRect(ctx, cardX, cardY, 234, 134, 10);
        ctx.fill();
        ctx.stroke();

        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillStyle = '#16243D';
        ctx.font = '700 11px "Noto Sans JP", sans-serif';
        ctx.fillText('見分け方：「主語」と「目的語」', cardX + 12, cardY + 10);

        ctx.fillStyle = showEq ? '#16243D' : '#94A3B8';
        ctx.font = '700 10.5px "Noto Sans JP", sans-serif';
        ctx.fillText('■ つり合い（1つの物体：本）', cardX + 12, cardY + 34);
        ctx.font = '500 10px "Noto Sans JP", sans-serif';
        ctx.fillText('① 地球→本  と  ② 机→本（目的語が同じ）', cardX + 16, cardY + 50);

        ctx.fillStyle = showAct ? '#1D4ED8' : '#94A3B8';
        ctx.font = '700 10.5px "Noto Sans JP", sans-serif';
        ctx.fillText('■ 作用・反作用（2物体のペア）', cardX + 12, cardY + 76);
        ctx.font = '500 10px "Noto Sans JP", sans-serif';
        ctx.fillText('② 机→本  ⇄  ②’ 本→机（主語と目的語が逆）', cardX + 16, cardY + 92);
        ctx.fillStyle = showAct ? '#C83226' : '#94A3B8';
        ctx.fillText('① 地球→本 ⇄ ①’ 本→地球（主語と目的語が逆）', cardX + 16, cardY + 108);
      }

      ctx.restore();
    }
  }

  function syncUI() {
    ui.btns.forEach(function (b) {
      var active = b.dataset.modeId === params.mode;
      b.className = active
        ? 'px-2.5 py-1 rounded-lg text-[11px] font-bold bg-cobalt text-white border border-cobalt cursor-pointer'
        : 'px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-50 hover:bg-slate-100 text-slate-600 border border-slate-200 cursor-pointer';
    });
  }

  var unitDef = {
    id: '2-3',
    code: '2-3',
    chapter: 2,
    order: 9,
    title: 'つり合いと作用・反作用',
    subtitle: '1物体上の2力 vs 2物体間のペア',
    status: 'available',
    paramToggleLabel: '関係を切り替える',

    problem: [
      { text: '水平な机の上に置かれた本が', role: 'plain' },
      { text: '静止している', role: 'premise', tag: '本にはたらく2力がつり合う' },
      { text: '。本にはたらく重力と', role: 'plain' },
      { text: 'つり合う力', role: 'quantity', tag: '同じ「本」にはたらく 机→本' },
      { text: '、および', role: 'plain' },
      { text: '作用・反作用の関係', role: 'quantity', tag: '主語と目的語を入れ替えたペア' },
      { text: 'にある力を区別せよ。', role: 'plain' }
    ],

    duration: T_TOTAL,
    defaultTime: 0,
    keyPoints: [],

    shouldAutoOpenParamPanel: function (lens) {
      return lens >= 0.65;
    },

    mountParamPanel: function (container, api) {
      coreApi = api;
      container.innerHTML =
        '<div class="flex items-center gap-1.5 flex-wrap" data-role="row">' +
          '<span class="text-[10.5px] font-semibold text-slate-400 mr-0.5">強調表示：</span>' +
        '</div>';
      var row = container.querySelector('[data-role="row"]');
      ui.btns = [];
      MODES.forEach(function (m) {
        var b = document.createElement('button');
        b.type = 'button';
        b.dataset.modeId = m.id;
        b.textContent = m.label;
        b.addEventListener('click', function () {
          params.mode = m.id;
          syncUI();
          api.refreshUnit({ timeMode: 'keep' });
        });
        row.appendChild(b);
        ui.btns.push(b);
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
        if (params.mode === 'equilibrium') {
          return { tone: 'teacher', text: 'つり合い：1つの物体（本）にはたらく2力 ① と ② の関係' };
        }
        if (params.mode === 'action') {
          return { tone: 'teacher2', text: '作用・反作用：必ず「異なる2物体」の間ではたらくペア（①⇄①’、②⇄②’）' };
        }
      }
      return null;
    },

    render: render
  };

  Sagredo.registerUnit(unitDef);
})(window.Sagredo);
