/**
 * Unit 2-2: 力の見つけ方（Systematic Force Finding: Gravity + Contact Scan）
 * 生徒の目（0%）：接触力を見落としたり、空中のボールに「投げた力」を描き足してしまう
 * 物理の先生の目（100%）：「ステップ1：重力 mg → ステップ2：物体の輪郭をスキャンして触れているものだけ数える！」を視覚的に実演
 */
(function (Sagredo) {
  'use strict';
  if (!Sagredo) return;

  var M = Sagredo.math;
  var D = Sagredo.draw;

  var T_TOTAL = 3.0; // Timeline sweeps a contact-scanning laser around the object's boundary!
  var SCENARIOS = [
    {
      id: 'floor-string',
      label: '床＋糸で引く',
      desc: '床の上で糸に引かれて静止',
      contacts: [
        { name: '床', force: '垂直抗力 N', color: '#0F766E', angle: -Math.PI / 2, side: 'bottom', label: 'N' },
        { name: '糸', force: '張力 T',     color: '#2563EB', angle: 0,           side: 'right',  label: 'T' },
        { name: '床（摩擦）', force: '静止摩擦力 f', color: '#7C3AED', angle: Math.PI, side: 'bottom-left', label: 'f' }
      ],
      hasFloor: true,
      hasStringRight: true,
      hasStringTop: false,
      inAir: false
    },
    {
      id: 'floor-rest',
      label: '床の上で静止',
      desc: '机の上に置かれた箱',
      contacts: [
        { name: '床', force: '垂直抗力 N', color: '#0F766E', angle: -Math.PI / 2, side: 'bottom', label: 'N' }
      ],
      hasFloor: true,
      hasStringRight: false,
      hasStringTop: false,
      inAir: false
    },
    {
      id: 'hanging',
      label: '糸で吊るす',
      desc: '天井から糸で吊るされたおもり',
      contacts: [
        { name: '糸', force: '張力 T', color: '#2563EB', angle: -Math.PI / 2, side: 'top', label: 'T' }
      ],
      hasFloor: false,
      hasStringRight: false,
      hasStringTop: true,
      inAir: false
    },
    {
      id: 'thrown-air',
      label: '空中のボール（接触0!）',
      desc: '手を離れて空中を飛ぶボール',
      contacts: [],
      hasFloor: false,
      hasStringRight: false,
      hasStringTop: false,
      inAir: true
    }
  ];

  var params = { scenarioId: 'floor-string' };
  var coreApi = null;
  var ui = { btns: [] };

  function getScenario() {
    for (var i = 0; i < SCENARIOS.length; i++) {
      if (SCENARIOS[i].id === params.scenarioId) return SCENARIOS[i];
    }
    return SCENARIOS[0];
  }

  function computeState(t) {
    var ct = M.clamp(t, 0, T_TOTAL);
    // 0 -> 0.8s: gravity phase; 0.8 -> 2.4s: perimeter contact scan (0..2π); 2.4 -> 3.0s: complete summary
    var scanProgress = M.clamp((ct - 0.7) / 1.7, 0, 1);
    return {
      t: ct,
      scanProgress: scanProgress,
      scanAngle: -Math.PI / 2 + scanProgress * Math.PI * 2,
      isComplete: ct >= 2.35
    };
  }

  function render(ctx, width, height, phys, lens) {
    var sc = getScenario();
    var isNarrow = width < 520;
    var everydayAlpha = 1 - M.smoothstep(0.08, 0.72, lens);
    var teacherAlpha = M.smoothstep(0.24, 0.85, lens);

    var cx = width * (isNarrow ? 0.48 : 0.42);
    var cy = height * 0.54;
    var bw = isNarrow ? 54 : 68;
    var bh = isNarrow ? 44 : 52;
    var floorY = cy + bh / 2;

    // 1. Scene Backdrop (Floor / Wall / Ceiling / Sky)
    ctx.save();
    if (everydayAlpha > 0.01) {
      ctx.globalAlpha = everydayAlpha;
      var sky = ctx.createLinearGradient(0, 0, 0, height);
      sky.addColorStop(0, sc.inAir ? '#EBF4FC' : '#F6F8FB');
      sky.addColorStop(1, '#FFFFFF');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, height);
      ctx.globalAlpha = 1;
    }

    // Floor
    if (sc.hasFloor) {
      ctx.fillStyle = M.mixRGB([236, 229, 215], [241, 245, 249], teacherAlpha);
      ctx.fillRect(24, floorY, width - 48, height - floorY - 12);
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(24, floorY);
      ctx.lineTo(width - 24, floorY);
      ctx.stroke();
    }

    // Ceiling & top string
    if (sc.hasStringTop) {
      var ceilY = 44;
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(cx - 50, ceilY);
      ctx.lineTo(cx + 50, ceilY);
      ctx.stroke();

      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, ceilY);
      ctx.lineTo(cx, cy - bh / 2);
      ctx.stroke();
    }

    // Right wall & horizontal string
    if (sc.hasStringRight) {
      var wallX = Math.min(width - 42, cx + bw / 2 + (isNarrow ? 70 : 105));
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(wallX, floorY - 82);
      ctx.lineTo(wallX, floorY);
      ctx.stroke();

      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx + bw / 2, cy);
      ctx.lineTo(wallX, cy);
      ctx.stroke();
    }

    // 2. Main Object (Ball in air or Block on floor/string)
    if (sc.inAir) {
      // Parabolic motion arc hint
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(cx - 80, cy + 48);
      ctx.quadraticCurveTo(cx, cy - 30, cx + 85, cy + 48);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = M.mixRGB([244, 241, 234], [226, 232, 240], teacherAlpha);
      ctx.strokeStyle = '#16243D';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Naive misconception in 0%: phantom "投げた力？" arrow!
      if (everydayAlpha > 0.05) {
        ctx.save();
        ctx.globalAlpha = everydayAlpha;
        D.arrow(ctx, cx + 18, cy - 10, cx + 70, cy - 36, { color: '#E08E36', lineWidth: 3.5, headLen: 11, headWidth: 7, alpha: 0.65 });
        ctx.fillStyle = '#B86A1E';
        ctx.font = '600 11px "Noto Sans JP", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('投げた勢いの力？（← 触れていない！）', cx + 44, cy - 46);
        ctx.restore();
      }
    } else {
      ctx.fillStyle = M.mixRGB([214, 184, 146], [241, 245, 249], teacherAlpha);
      ctx.strokeStyle = '#16243D';
      ctx.lineWidth = 2;
      D.roundRect(ctx, cx - bw / 2, cy - bh / 2, bw, bh, 6);
      ctx.fill();
      ctx.stroke();
    }

    // 3. Teacher's Eye: 2-Step Force Discovery Radar!
    if (teacherAlpha > 0.02) {
      ctx.save();
      ctx.globalAlpha = teacherAlpha;

      // Step 1: Gravity mg (always present, non-contact!)
      var gAlpha = M.smoothstep(0.05, 0.45, phys.t);
      if (gAlpha > 0.02) {
        ctx.save();
        ctx.globalAlpha *= gAlpha;
        ctx.fillStyle = '#16243D';
        ctx.beginPath();
        ctx.arc(cx, cy, 4, 0, Math.PI * 2);
        ctx.fill();

        D.arrow(ctx, cx, cy, cx, cy + 56, { color: '#D9483B', lineWidth: 2.8, headLen: 10, headWidth: 6.5 });
        D.mathLabel(ctx, 'mg', '', cx - 8, cy + 44, { color: '#C83226', size: 13, align: 'right', suffix: '（①重力）' });
        ctx.restore();
      }

      // Step 2: Boundary Contact Scanning Ring!
      var rx = sc.inAir ? 25 : bw / 2 + 8;
      var ry = sc.inAir ? 25 : bh / 2 + 8;

      ctx.strokeStyle = 'rgba(37, 99, 235, 0.40)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Moving scanner beacon around boundary during scan phase
      if (phys.scanProgress > 0 && phys.scanProgress < 1) {
        var bx = cx + Math.cos(phys.scanAngle) * rx;
        var by = cy + Math.sin(phys.scanAngle) * ry;
        ctx.fillStyle = 'rgba(37, 99, 235, 0.25)';
        ctx.beginPath();
        ctx.arc(bx, by, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#2563EB';
        ctx.beginPath();
        ctx.arc(bx, by, 4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Reveal each real contact force as the scan passes its contact point
      sc.contacts.forEach(function (c, idx) {
        var revealAt = 0.2 + idx * 0.28;
        var cAlpha = M.smoothstep(revealAt, revealAt + 0.22, phys.scanProgress);
        if (cAlpha <= 0.02) return;

        ctx.save();
        ctx.globalAlpha *= cAlpha;

        var px = cx, py = cy, ax = cx, ay = cy;
        if (c.side === 'bottom') {
          px = cx; py = floorY;
          ax = cx; ay = floorY - 56;
        } else if (c.side === 'top') {
          px = cx; py = cy - bh / 2;
          ax = cx; ay = py - 52;
        } else if (c.side === 'right') {
          px = cx + bw / 2; py = cy;
          ax = px + 54; ay = cy;
        } else if (c.side === 'bottom-left') {
          px = cx - 8; py = floorY - 1;
          ax = px - 52; ay = py;
        }

        // Glowing contact point node!
        ctx.fillStyle = 'rgba(217, 72, 59, 0.20)';
        ctx.beginPath();
        ctx.arc(px, py, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = c.color;
        ctx.beginPath();
        ctx.arc(px, py, 4, 0, Math.PI * 2);
        ctx.fill();

        D.arrow(ctx, px, py, ax, ay, { color: c.color, lineWidth: 2.7, headLen: 9.5, headWidth: 6 });

        var lblX = c.side === 'right' ? ax + 6 : c.side === 'bottom-left' ? ax - 6 : ax + 8;
        var lblY = c.side === 'bottom' ? ay + 8 : c.side === 'top' ? ay + 12 : ay - 12;
        var align = c.side === 'bottom-left' ? 'right' : 'left';
        D.mathLabel(ctx, c.label, '', lblX, lblY, { color: c.color, size: 13, align: align, suffix: '（' + c.name + '）' });

        ctx.restore();
      });

      // Right-hand Checklist Card (Desktop)
      if (!isNarrow) {
        var cardX = width - 218;
        var cardY = 48;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 1;
        D.roundRect(ctx, cardX, cardY, 200, 118, 10);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#16243D';
        ctx.font = '700 11px "Noto Sans JP", sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText('力を見つける 2ステップ', cardX + 12, cardY + 10);

        ctx.fillStyle = '#C83226';
        ctx.font = '600 10.5px "Noto Sans JP", sans-serif';
        ctx.fillText('① 非接触：重力 mg（必ずある）', cardX + 12, cardY + 32);

        ctx.fillStyle = '#1D4ED8';
        ctx.fillText('② 接触点スキャン（' + sc.contacts.length + '個）', cardX + 12, cardY + 52);

        ctx.fillStyle = '#475569';
        ctx.font = '500 10px "Noto Sans JP", sans-serif';
        if (sc.contacts.length === 0) {
          ctx.fillText('・触れている物体なし → 重力のみ！', cardX + 14, cardY + 72);
        } else {
          sc.contacts.forEach(function (ct, i) {
            ctx.fillText('・' + ct.name + ' → ' + ct.force, cardX + 14, cardY + 70 + i * 15);
          });
        }
      }

      ctx.restore();
    }

    ctx.restore();
  }

  function syncUI() {
    ui.btns.forEach(function (b) {
      var active = b.dataset.scId === params.scenarioId;
      b.className = active
        ? 'px-2.5 py-1 rounded-lg text-[11px] font-bold bg-cobalt text-white border border-cobalt cursor-pointer'
        : 'px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-50 hover:bg-slate-100 text-slate-600 border border-slate-200 cursor-pointer';
    });
  }

  var unitDef = {
    id: '2-2',
    code: '2-2',
    chapter: 2,
    order: 8,
    title: '力の見つけ方',
    subtitle: '重力＋接触点スキャンで見落とさない',
    status: 'available',
    paramToggleLabel: '場面を切り替え',

    problem: [
      { text: '静止している（または運動中の）物体に、', role: 'plain' },
      { text: '地球からの重力', role: 'premise', tag: '① 離れていても必ずはたらく' },
      { text: 'のほかに、', role: 'plain' },
      { text: '周囲の物体と接している点', role: 'quantity', tag: '② 触れているものだけ力を受ける' },
      { text: 'からはたらく力をすべて見つけよ。', role: 'plain' }
    ],

    duration: T_TOTAL,
    defaultTime: 0,
    keyPoints: [
      { id: 'done', label: 'スキャン完了で止める', time: 2.6 }
    ],

    shouldAutoOpenParamPanel: function (lens) {
      return lens >= 0.65;
    },

    mountParamPanel: function (container, api) {
      coreApi = api;
      container.innerHTML =
        '<div class="flex items-center gap-1.5 flex-wrap" data-role="row">' +
          '<span class="text-[10.5px] font-semibold text-slate-400 mr-0.5">場面を選ぶ：</span>' +
        '</div>';
      var row = container.querySelector('[data-role="row"]');
      ui.btns = [];
      SCENARIOS.forEach(function (sc) {
        var b = document.createElement('button');
        b.type = 'button';
        b.dataset.scId = sc.id;
        b.textContent = sc.label;
        b.addEventListener('click', function () {
          params.scenarioId = sc.id;
          syncUI();
          api.refreshUnit({ prevDuration: T_TOTAL, timeMode: api.getState().isPlaying ? 'reset' : 'keypoint' });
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
      var sc = getScenario();
      if (lens > 0.7 && phys.isComplete) {
        return {
          tone: 'teacher',
          text: '合言葉',
          html: sc.inAir
            ? '空中のボールは接触点 0 個！だからはたらく力は <span class="text-vermilion">重力 mg の1本だけ</span>'
            : '鉄則：<span class="text-vermilion">①重力</span> ＋ <span class="text-cobalt">②触れている物体（' + sc.contacts.length + 'か所）</span> 以外の力は絶対に存在しない'
        };
      }
      return null;
    },

    render: render
  };

  Sagredo.registerUnit(unitDef);
})(window.Sagredo);
