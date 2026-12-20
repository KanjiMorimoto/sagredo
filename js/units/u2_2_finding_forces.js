/**
 * Unit 2-2: 力の見つけ方（Systematic Force Finding: Gravity + Contact Scan）
 * 生徒の目（0%）：接触力を見落としたり、空中のボールに「投げた力」を描き足してしまう
 * 物理の先生の目（100%）：「ステップ1：重力 mg → ステップ2：物体の輪郭をスキャンして触れているものだけ数える！」を視覚的に実演
 *
 * 収録する全4場面はいずれも物理的な力のつり合い・運動法則に矛盾のない設定：
 *   1. なめらかな斜面＋斜面上方の支柱と平行な糸で静止（重力 mg・張力 T = mg sinθ・垂直抗力 N = mg cosθ）
 *   2. 水平な床の上で静止（重力 mg・垂直抗力 N = mg）
 *   3. 天井から糸で吊るされて静止（重力 mg・張力 T = mg）
 *   4. 空中のボール（接触点 0 → 重力 mg のみ）
 */
(function (Sagredo) {
  'use strict';
  if (!Sagredo) return;

  var M = Sagredo.math;
  var D = Sagredo.draw;

  var T_TOTAL = 3.0;
  var SLOPE_DEG = 32;
  var SLOPE_RAD = (SLOPE_DEG * Math.PI) / 180;

  var SCENARIOS = [
    {
      id: 'slope-string',
      label: '斜面＋糸で支える',
      desc: 'なめらかな斜面上で、上方の支柱と平行な糸につながれて静止',
      type: 'slope-string',
      contacts: [
        { name: '糸',   force: '張力 T',     color: '#2563EB', side: 'slope-right',  label: 'T', revealAt: 0.48 },
        { name: '斜面', force: '垂直抗力 N', color: '#0F766E', side: 'slope-bottom', label: 'N', revealAt: 0.73 }
      ]
    },
    {
      id: 'floor-rest',
      label: '床の上で静止',
      desc: '水平な床の上に置かれた箱',
      type: 'floor-rest',
      contacts: [
        { name: '床', force: '垂直抗力 N', color: '#0F766E', side: 'bottom', label: 'N', revealAt: 0.73 }
      ]
    },
    {
      id: 'hanging',
      label: '糸で吊るす',
      desc: '天井から糸で吊るされたおもり',
      type: 'hanging',
      contacts: [
        { name: '糸', force: '張力 T', color: '#2563EB', side: 'top', label: 'T', revealAt: 0.23 }
      ]
    },
    {
      id: 'thrown-air',
      label: '空中のボール（接触0!）',
      desc: '手を離れて空中を飛ぶボール',
      type: 'thrown-air',
      contacts: []
    }
  ];

  var params = { scenarioId: 'slope-string' };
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
    // 0 -> 0.65s: gravity step; 0.65 -> 2.45s: full 2π clockwise perimeter scan starting from left (-π)
    //   left (-π) -> top (-π/2, p=0.25) -> right (0, p=0.50) -> bottom (+π/2, p=0.75) -> left (+π, p=1.0)
    var scanProgress = M.clamp((ct - 0.65) / 1.80, 0, 1);
    return {
      t: ct,
      scanProgress: scanProgress,
      scanAngle: -Math.PI + scanProgress * Math.PI * 2,
      isComplete: ct >= 2.35
    };
  }

  function render(ctx, width, height, phys, lens) {
    var sc = getScenario();
    var isNarrow = width < 560;
    var everydayAlpha = 1 - M.smoothstep(0.08, 0.72, lens);
    var teacherAlpha = M.smoothstep(0.24, 0.85, lens);

    var isSlope = sc.type === 'slope-string';
    var isAir = sc.type === 'thrown-air';

    var cx = width * (isNarrow ? 0.46 : 0.36);
    var cy = height * (isSlope ? 0.56 : 0.54);
    var bw = isNarrow ? 50 : 62;
    var bh = isNarrow ? 38 : 46;
    var floorY = cy + bh / 2;

    var cosT = Math.cos(SLOPE_RAD);
    var sinT = Math.sin(SLOPE_RAD);

    // 1. Scene Backdrop
    ctx.save();
    if (everydayAlpha > 0.01) {
      ctx.globalAlpha = everydayAlpha;
      var sky = ctx.createLinearGradient(0, 0, 0, height);
      sky.addColorStop(0, isAir ? '#EBF4FC' : '#F6F8FB');
      sky.addColorStop(1, '#FFFFFF');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, height);
      ctx.globalAlpha = 1;
    }

    // 1a. Smooth Inclined Plane + Upper Post + Parallel Taut String
    if (isSlope) {
      // Slope surface passes through bottom center of tilted block: (sx0, sy0)
      var sx0 = cx + (bh / 2) * sinT;
      var sy0 = cy + (bh / 2) * cosT;

      var downDist = isNarrow ? 115 : 140;
      var upDist = isNarrow ? 105 : 128;

      var botX = sx0 - cosT * downDist;
      var botY = sy0 + sinT * downDist;
      var topX = sx0 + cosT * upDist;
      var topY = sy0 - sinT * upDist;

      // Clamp triangle base cleanly inside canvas
      var baseFloorY = Math.min(height - 20, botY);
      var tBot = (baseFloorY - sy0) / sinT;
      botX = sx0 - cosT * tBot;
      botY = baseFloorY;

      // Ground horizontal line under wedge
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(20, baseFloorY);
      ctx.lineTo(Math.min(width - 20, topX + 36), baseFloorY);
      ctx.stroke();

      // Inclined wedge fill & outline
      ctx.fillStyle = M.mixRGB([236, 229, 215], [241, 245, 249], teacherAlpha);
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(botX, botY);
      ctx.lineTo(topX, topY);
      ctx.lineTo(topX, baseFloorY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Upper support post perpendicular to slope at upper end
      var postBaseX = sx0 + cosT * (upDist - 12);
      var postBaseY = sy0 - sinT * (upDist - 12);
      var postH = bh * 0.92;
      var postTopX = postBaseX - sinT * postH;
      var postTopY = postBaseY - cosT * postH;

      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(postBaseX, postBaseY);
      ctx.lineTo(postTopX, postTopY);
      ctx.stroke();
      ctx.lineCap = 'butt';

      // Taut string parallel to the slope from upper-right face of block to post
      var strStartX = cx + (bw / 2) * cosT;
      var strStartY = cy - (bw / 2) * sinT;
      var strEndX = postBaseX - sinT * (bh / 2);
      var strEndY = postBaseY - cosT * (bh / 2);

      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(strStartX, strStartY);
      ctx.lineTo(strEndX, strEndY);
      ctx.stroke();

      // Anchor knot dot on post
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.arc(strEndX, strEndY, 3.2, 0, Math.PI * 2);
      ctx.fill();

      // Small "なめらかな斜面" caption near lower wedge
      ctx.fillStyle = '#64748B';
      ctx.font = '600 10px "Noto Sans JP", sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('なめらかな斜面（摩擦なし）', topX - 8, baseFloorY - 8);
    }

    // 1b. Horizontal Floor
    if (sc.type === 'floor-rest') {
      ctx.fillStyle = M.mixRGB([236, 229, 215], [241, 245, 249], teacherAlpha);
      ctx.fillRect(24, floorY, width - 48, height - floorY - 12);
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(24, floorY);
      ctx.lineTo(width - 24, floorY);
      ctx.stroke();
    }

    // 1c. Ceiling & Vertical String
    if (sc.type === 'hanging') {
      var ceilY = 44;
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(cx - 50, ceilY);
      ctx.lineTo(cx + 50, ceilY);
      ctx.stroke();

      // Ceiling hatch ticks
      ctx.lineWidth = 1.1;
      for (var hx = cx - 44; hx <= cx + 44; hx += 11) {
        ctx.beginPath();
        ctx.moveTo(hx, ceilY);
        ctx.lineTo(hx + 6, ceilY - 7);
        ctx.stroke();
      }

      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(cx, ceilY);
      ctx.lineTo(cx, cy - bh / 2);
      ctx.stroke();
    }

    // 2. Main Object (Airborne Ball / Tilted Block on Slope / Upright Block)
    if (isAir) {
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
    } else if (isSlope) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-SLOPE_RAD);
      ctx.fillStyle = M.mixRGB([214, 184, 146], [241, 245, 249], teacherAlpha);
      ctx.strokeStyle = '#16243D';
      ctx.lineWidth = 2;
      D.roundRect(ctx, -bw / 2, -bh / 2, bw, bh, 6);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      if (everydayAlpha > 0.05) {
        ctx.save();
        ctx.globalAlpha = everydayAlpha;
        D.pillLabel(
          ctx,
          '糸で支えられて静止中：どんな力がいくつはたらいている？',
          isNarrow ? width * 0.5 : cx + 30,
          Math.min(height - 16, cy + bh + 62),
          { bg: 'rgba(255, 251, 235, 0.94)', border: '#F59E0B', color: '#B45309', size: isNarrow ? 10 : 11 }
        );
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

      // Exact force scale so equilibrium vectors match physically!
      var mgLen = isSlope ? 68 : 58;

      // Step 1: Non-contact Gravity mg (always straight down)
      var gAlpha = M.smoothstep(0.05, 0.45, phys.t);
      if (gAlpha > 0.02) {
        ctx.save();
        ctx.globalAlpha *= gAlpha;
        ctx.fillStyle = '#16243D';
        ctx.beginPath();
        ctx.arc(cx, cy, 4, 0, Math.PI * 2);
        ctx.fill();

        D.arrow(ctx, cx, cy, cx, cy + mgLen, { color: '#D9483B', lineWidth: 2.8, headLen: 10, headWidth: 6.5 });
        D.mathLabel(ctx, 'mg', '', cx - 8, cy + mgLen * 0.78, { color: '#C83226', size: 13, align: 'right', suffix: '（①重力）' });
        ctx.restore();
      }

      // Step 2: Boundary Contact Scanning Ring (tilted with block on slope!)
      var rx = isAir ? 25 : bw / 2 + 9;
      var ry = isAir ? 25 : bh / 2 + 9;
      var ringRot = isSlope ? -SLOPE_RAD : 0;

      ctx.strokeStyle = 'rgba(37, 99, 235, 0.42)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, ringRot, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Moving scanner laser beacon aligned with the ellipse (rotated by ringRot if on slope)
      if (phys.scanProgress > 0 && phys.scanProgress < 1) {
        var lx = Math.cos(phys.scanAngle) * rx;
        var ly = Math.sin(phys.scanAngle) * ry;
        var bx = isSlope ? (cx + lx * cosT + ly * sinT) : (cx + lx);
        var by = isSlope ? (cy - lx * sinT + ly * cosT) : (cy + ly);

        ctx.fillStyle = 'rgba(37, 99, 235, 0.25)';
        ctx.beginPath();
        ctx.arc(bx, by, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#2563EB';
        ctx.beginPath();
        ctx.arc(bx, by, 4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Reveal each real contact force right as the laser crosses its contact point
      sc.contacts.forEach(function (c) {
        var cAlpha = M.smoothstep(c.revealAt, c.revealAt + 0.16, phys.scanProgress);
        if (cAlpha <= 0.02) return;

        ctx.save();
        ctx.globalAlpha *= cAlpha;

        var px = cx, py = cy, ax = cx, ay = cy, lblX = cx, lblY = cy, align = 'left';

        if (c.side === 'slope-right') {
          // Contact with taut string on upper-right face: T = mg sinθ parallel up-slope
          var tLen = mgLen * sinT;
          px = cx + (bw / 2) * cosT;
          py = cy - (bw / 2) * sinT;
          ax = px + cosT * tLen;
          ay = py - sinT * tLen;
          lblX = ax + 6;
          lblY = ay - 12;
          align = 'left';
        } else if (c.side === 'slope-bottom') {
          // Contact with smooth slope on bottom face: N = mg cosθ perpendicular up-left
          var nLen = mgLen * cosT;
          px = cx + (bh / 2) * sinT;
          py = cy + (bh / 2) * cosT;
          ax = px - sinT * nLen;
          ay = py - cosT * nLen;
          lblX = ax - 8;
          lblY = ay - 4;
          align = 'right';
        } else if (c.side === 'bottom') {
          px = cx;
          py = floorY;
          ax = cx;
          ay = floorY - mgLen;
          lblX = ax + 9;
          lblY = ay + 6;
          align = 'left';
        } else if (c.side === 'top') {
          px = cx;
          py = cy - bh / 2;
          ax = cx;
          ay = py - mgLen;
          lblX = ax + 9;
          lblY = ay + 12;
          align = 'left';
        }

        // Glowing contact point node
        ctx.fillStyle = 'rgba(217, 72, 59, 0.22)';
        ctx.beginPath();
        ctx.arc(px, py, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = c.color;
        ctx.beginPath();
        ctx.arc(px, py, 4, 0, Math.PI * 2);
        ctx.fill();

        D.arrow(ctx, px, py, ax, ay, { color: c.color, lineWidth: 2.7, headLen: 9.5, headWidth: 6 });
        D.mathLabel(ctx, c.label, '', lblX, lblY, { color: c.color, size: 13, align: align, suffix: '（' + c.name + '）' });

        ctx.restore();
      });

      // Right-hand Checklist Card (Desktop)
      if (!isNarrow) {
        var cardW = 210;
        var cardX = width - cardW - 16;
        var cardY = 48;
        var cardH = 86 + Math.max(1, sc.contacts.length) * 18;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 1;
        D.roundRect(ctx, cardX, cardY, cardW, cardH, 10);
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
        ctx.fillText('② 接触点スキャン（' + sc.contacts.length + 'か所）', cardX + 12, cardY + 52);

        ctx.fillStyle = '#475569';
        ctx.font = '500 10px "Noto Sans JP", sans-serif';
        if (sc.contacts.length === 0) {
          ctx.fillText('・触れている物体なし → 重力のみ！', cardX + 14, cardY + 72);
        } else {
          sc.contacts.forEach(function (ct, i) {
            ctx.fillText('・' + ct.name + ' → ' + ct.force, cardX + 14, cardY + 72 + i * 16);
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
          html: sc.type === 'thrown-air'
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
