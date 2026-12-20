/**
 * Unit 1-2: 等速直線運動と慣性（Uniform Linear Motion & Law of Inertia）
 * 生徒の目（0%）：手を離した後も「押した勢いの力？」が物体を前に押し続けていると感じる（アリストテレス的素朴概念）
 * 物理の先生の目（100%）：等間隔ストロボ＋水平方向の力は完全にゼロ（重力 mg と垂直抗力 N がつり合うのみ）
 */
(function (Sagredo) {
  'use strict';
  if (!Sagredo) return;

  var M = Sagredo.math;
  var D = Sagredo.draw;

  var T_PUSH = 0.85;      // 0 -> 0.85s: Hand pushes block up to v = V_CRUISE
  var T_TOTAL = 4.0;
  var V_CRUISE = 8.0;     // m/s
  var ACC_PUSH = V_CRUISE / T_PUSH;
  var FRICTION_DECEL = 3.2; // m/s^2 when friction toggle is ON

  var params = {
    hasFriction: false
  };

  var coreApi = null;
  var ui = { btnIdeal: null, btnFriction: null };

  function computeState(t) {
    var ct = M.clamp(t, 0, T_TOTAL);
    var isPushing = ct <= T_PUSH;
    var x, v, fPush, fFric;

    if (isPushing) {
      x = 0.5 * ACC_PUSH * ct * ct;
      v = ACC_PUSH * ct;
      fPush = 1.0;
      fFric = params.hasFriction ? 0.35 : 0;
    } else {
      var xPushEnd = 0.5 * ACC_PUSH * T_PUSH * T_PUSH;
      var dt = ct - T_PUSH;
      fPush = 0;
      if (!params.hasFriction) {
        x = xPushEnd + V_CRUISE * dt;
        v = V_CRUISE;
        fFric = 0;
      } else {
        var tStop = V_CRUISE / FRICTION_DECEL;
        var d = Math.min(dt, tStop);
        x = xPushEnd + V_CRUISE * d - 0.5 * FRICTION_DECEL * d * d;
        v = Math.max(0, V_CRUISE - FRICTION_DECEL * dt);
        fFric = v > 0.05 ? 0.55 : 0;
      }
    }

    return {
      t: ct,
      x: x,
      v: v,
      isPushing: isPushing,
      fPush: fPush,
      fFric: fFric,
      isAfterRelease: ct > T_PUSH + 0.05,
      isAtGlide: Math.abs(ct - 2.4) < 0.05,
      isAtRelease: Math.abs(ct - (T_PUSH + 0.1)) < 0.05
    };
  }

  function getViewport(width, height) {
    var isNarrow = width < 520;
    var leftPad = isNarrow ? 34 : 56;
    var rightPad = isNarrow ? 30 : 48;
    var maxWorldX = 32.0;
    var scale = (width - leftPad - rightPad) / maxWorldX;
    var floorY = height * 0.62;
    return {
      width: width,
      height: height,
      isNarrow: isNarrow,
      scale: scale,
      originX: leftPad,
      floorY: floorY,
      toX: function (wx) { return leftPad + wx * scale; }
    };
  }

  function drawHand(ctx, bx, by, pushAlpha) {
    if (pushAlpha <= 0.02) return;
    ctx.save();
    ctx.globalAlpha *= pushAlpha;
    var hx = bx - 28;
    var hy = by - 16;
    ctx.fillStyle = '#F3D2B3';
    ctx.strokeStyle = '#9C7352';
    ctx.lineWidth = 1.4;
    D.roundRect(ctx, hx - 20, hy - 8, 22, 16, 6);
    ctx.fill();
    ctx.stroke();
    // Fingers pushing block edge
    D.roundRect(ctx, hx - 2, hy - 7, 10, 14, 4);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function render(ctx, width, height, phys, lens) {
    var vp = getViewport(width, height);
    var everydayAlpha = 1 - M.smoothstep(0.08, 0.72, lens);
    var gridAlpha = M.smoothstep(0.20, 0.82, lens);
    var teacherAlpha = M.smoothstep(0.40, 0.90, lens);

    var bx = vp.toX(phys.x);
    var floorY = vp.floorY;
    var blockW = vp.isNarrow ? 34 : 42;
    var blockH = vp.isNarrow ? 26 : 32;
    var bcY = floorY - blockH / 2;

    // 1. Everyday background (ice/smooth tabletop vs rough wooden floor)
    if (everydayAlpha > 0.005) {
      ctx.save();
      ctx.globalAlpha = everydayAlpha;

      ctx.fillStyle = '#F6F8FB';
      ctx.fillRect(0, 0, width, floorY);

      // Floor surface
      ctx.fillStyle = params.hasFriction ? '#E9DFCF' : '#E6F1F8';
      ctx.fillRect(0, floorY, width, height - floorY);

      ctx.strokeStyle = params.hasFriction ? '#C6B49B' : '#B5D3E7';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, floorY);
      ctx.lineTo(width, floorY);
      ctx.stroke();

      // Surface texture hints
      if (params.hasFriction) {
        ctx.strokeStyle = 'rgba(148, 118, 82, 0.35)';
        ctx.lineWidth = 1;
        for (var rx = 12; rx < width; rx += 14) {
          ctx.beginPath();
          ctx.moveTo(rx, floorY + 2);
          ctx.lineTo(rx - 4, floorY + 8);
          ctx.stroke();
        }
      } else {
        // Subtle ice shine streaks
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
        ctx.lineWidth = 2;
        for (var ix = 30; ix < width - 30; ix += 85) {
          ctx.beginPath();
          ctx.moveTo(ix, floorY + 12);
          ctx.lineTo(ix + 28, floorY + 12);
          ctx.stroke();
        }
      }

      // Release line marker on floor
      var relX = vp.toX(0.5 * ACC_PUSH * T_PUSH * T_PUSH);
      ctx.strokeStyle = 'rgba(100, 116, 139, 0.4)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(relX, floorY - 58);
      ctx.lineTo(relX, floorY + 18);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#64748B';
      ctx.font = '600 10px "Noto Sans JP", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('手を離した位置', relX, floorY + 30);

      // Naive conception aura: "押した勢いの力？" lingering AFTER hand lets go!
      if (!phys.isPushing && phys.v > 0.4) {
        var naiveAlpha = everydayAlpha * M.clamp(phys.v / V_CRUISE, 0.25, 1);
        ctx.save();
        ctx.globalAlpha = naiveAlpha;
        var aLen = 48 * (phys.v / V_CRUISE);
        var grad = ctx.createLinearGradient(bx + blockW / 2, bcY, bx + blockW / 2 + aLen, bcY);
        grad.addColorStop(0, 'rgba(234, 154, 62, 0.22)');
        grad.addColorStop(1, 'rgba(217, 129, 38, 0.62)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(bx + blockW / 2 + 2, bcY - 6);
        ctx.lineTo(bx + blockW / 2 + aLen - 14, bcY - 6);
        ctx.lineTo(bx + blockW / 2 + aLen - 14, bcY - 12);
        ctx.lineTo(bx + blockW / 2 + aLen + 2, bcY);
        ctx.lineTo(bx + blockW / 2 + aLen - 14, bcY + 12);
        ctx.lineTo(bx + blockW / 2 + aLen - 14, bcY + 6);
        ctx.lineTo(bx + blockW / 2 + 2, bcY + 6);
        ctx.closePath();
        ctx.fill();

        ctx.font = '600 11px "Noto Sans JP", sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#B86A1E';
        ctx.fillText('進み続ける力？', bx + blockW / 2 + aLen + 6, bcY);
        ctx.restore();
      }

      ctx.restore();
    }

    // 2. Teacher's Eye: Coordinate Grid & Equal-Interval Strobe Positions
    if (gridAlpha > 0.005) {
      ctx.save();
      ctx.globalAlpha = gridAlpha;

      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1;
      for (var gx = 0; gx <= 32; gx += 4) {
        var gpx = Math.round(vp.toX(gx)) + 0.5;
        ctx.beginPath();
        ctx.moveTo(gpx, 34);
        ctx.lineTo(gpx, floorY);
        ctx.stroke();
      }

      // x-axis along floor
      D.arrow(ctx, vp.originX - 10, floorY, width - 16, floorY, {
        color: '#334155',
        lineWidth: 1.7,
        headLen: 8,
        headWidth: 5.5
      });

      // Release point vertical marker
      var rX = vp.toX(0.5 * ACC_PUSH * T_PUSH * T_PUSH);
      ctx.strokeStyle = 'rgba(29, 53, 87, 0.28)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(rX, 42);
      ctx.lineTo(rX, floorY + 16);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#475569';
      ctx.font = '600 10px "Noto Sans JP", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('手を離す', rX, floorY + 26);

      // Equal-time strobe silhouettes after release (Δt = 0.4s -> strictly equal spacing!)
      if (teacherAlpha > 0.05) {
        ctx.globalAlpha = teacherAlpha;
        for (var ts = T_PUSH + 0.35; ts < phys.t - 0.08; ts += 0.45) {
          var st = computeState(ts);
          var sx = vp.toX(st.x);
          ctx.fillStyle = 'rgba(37, 99, 235, 0.10)';
          ctx.strokeStyle = 'rgba(37, 99, 235, 0.35)';
          ctx.lineWidth = 1.1;
          ctx.setLineDash([2, 2]);
          D.roundRect(ctx, sx - blockW / 2, floorY - blockH, blockW, blockH, 4);
          ctx.fill();
          ctx.stroke();
          ctx.setLineDash([]);

          // Equal interval marker tick on axis
          ctx.fillStyle = '#2563EB';
          ctx.beginPath();
          ctx.arc(sx, floorY, 2.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
    }

    // 3. Hand pushing during t <= T_PUSH
    var handAlpha = phys.isPushing ? 1 : Math.max(0, 1 - (phys.t - T_PUSH) * 4.5);
    drawHand(ctx, bx - (phys.isPushing ? 0 : (phys.t - T_PUSH) * 28), floorY, handAlpha);

    // 4. Block morphing from textured wood/ice puck to crisp physics box
    ctx.save();
    var boxColor = M.mixRGB([194, 155, 111], [241, 245, 249], lens);
    var borderColor = M.mixRGB([138, 102, 66], [22, 36, 61], lens);
    ctx.fillStyle = boxColor;
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = M.lerp(1.5, 2.0, lens);
    D.roundRect(ctx, bx - blockW / 2, floorY - blockH, blockW, blockH, 5);
    ctx.fill();
    ctx.stroke();

    // Center mass dot in Teacher's Eye
    if (teacherAlpha > 0.05) {
      ctx.globalAlpha = teacherAlpha;
      ctx.fillStyle = '#16243D';
      ctx.beginPath();
      ctx.arc(bx, bcY, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 5. Teacher's Eye Force & Velocity Vectors
    if (teacherAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = teacherAlpha;

      // Balanced vertical forces: Gravity mg (down) & Normal force N (up)
      var vertLen = vp.isNarrow ? 32 : 38;
      var nTipY = bcY - vertLen;
      D.arrow(ctx, bx, bcY, bx, bcY + vertLen, { color: '#D9483B', lineWidth: 2.4, headLen: 9, headWidth: 6 });
      D.mathLabel(ctx, 'mg', '', bx - 8, bcY + vertLen * 0.72, { color: '#C83226', size: 12.5, align: 'right' });

      D.arrow(ctx, bx, bcY, bx, nTipY, { color: '#0F766E', lineWidth: 2.4, headLen: 9, headWidth: 6 });
      D.mathLabel(ctx, 'N', '', bx - 8, bcY - vertLen * 0.72, { color: '#0F766E', size: 12.5, align: 'right' });

      // Horizontal pushing force ONLY while hand is touching!
      if (phys.fPush > 0) {
        D.arrow(ctx, bx - blockW / 2 - 42, bcY, bx - blockW / 2 - 2, bcY, {
          color: '#D9483B',
          lineWidth: 2.8,
          headLen: 9,
          headWidth: 6
        });
        D.mathLabel(ctx, 'F', '', bx - blockW / 2 - 22, bcY - 14, { color: '#C83226', size: 12.5, align: 'center', suffix: '（押す力）' });
      }

      // Friction force ONLY when friction mode is ON and moving
      if (phys.fFric > 0) {
        D.arrow(ctx, bx, floorY - 3, bx - 40, floorY - 3, {
          color: '#D9483B',
          lineWidth: 2.4,
          headLen: 8.5,
          headWidth: 5.5
        });
        D.mathLabel(ctx, 'f', '', bx - 44, floorY - 14, { color: '#C83226', size: 12, align: 'right', suffix: '（動摩擦）' });
      }

      // Velocity arrow v: placed in an independent upper band with generous clearance above N's tip
      if (phys.v > 0.25) {
        var vLen = phys.v * (vp.isNarrow ? 5.0 : 5.8);
        var vClearance = vp.isNarrow ? 30 : 38;
        var vy = Math.max(vp.isNarrow ? 48 : 54, nTipY - vClearance);

        // Independent cobalt origin dot so v is visibly detached from the tip of N
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(bx, vy, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#2563EB';
        ctx.beginPath();
        ctx.arc(bx, vy, 2.7, 0, Math.PI * 2);
        ctx.fill();

        D.arrow(ctx, bx, vy, bx + vLen, vy, { color: '#2563EB', lineWidth: 2.6, headLen: 9, headWidth: 6 });

        var vSuffix = ' = ' + phys.v.toFixed(1) + ' m/s';
        var nearRightEdge = (bx + vLen + 88) > (width - 8);
        if (nearRightEdge) {
          D.mathLabel(ctx, 'v', '', bx + vLen * 0.5, vy - 14, {
            color: '#1D4ED8',
            size: 12.5,
            align: 'center',
            suffix: vSuffix
          });
        } else {
          D.mathLabel(ctx, 'v', '', bx + vLen + 7, vy, {
            color: '#1D4ED8',
            size: 13,
            align: 'left',
            suffix: vSuffix
          });
        }
      }

      // Explicit "水平方向の力 = 0" indicator after release in ideal frictionless mode!
      if (!phys.isPushing && !params.hasFriction) {
        D.pillLabel(
          ctx,
          '進行方向の力は 0 N（合力 = 0 → 等速直線運動）',
          width * 0.5,
          floorY + 54,
          { bg: 'rgba(239, 246, 255, 0.95)', border: '#93C5FD', color: '#1D4ED8', size: vp.isNarrow ? 10 : 11.5 }
        );
      } else if (!phys.isPushing && params.hasFriction) {
        D.pillLabel(
          ctx,
          phys.v > 0.1 ? '左向きの動摩擦力 f がはたらくため減速する' : '摩擦力で停止（日常の床で止まる理由）',
          width * 0.5,
          floorY + 54,
          { bg: 'rgba(254, 242, 242, 0.95)', border: '#FCA5A5', color: '#C83226', size: vp.isNarrow ? 10 : 11.5 }
        );
      }

      ctx.restore();
    }
  }

  function syncUI() {
    if (!ui.btnIdeal) return;
    ui.btnIdeal.className = !params.hasFriction
      ? 'px-3 py-1 rounded-lg text-[11px] font-bold bg-cobalt text-white border border-cobalt cursor-pointer'
      : 'px-3 py-1 rounded-lg text-[11px] font-semibold bg-slate-50 hover:bg-slate-100 text-slate-600 border border-slate-200 cursor-pointer';
    ui.btnFriction.className = params.hasFriction
      ? 'px-3 py-1 rounded-lg text-[11px] font-bold bg-vermilion text-white border border-vermilion cursor-pointer'
      : 'px-3 py-1 rounded-lg text-[11px] font-semibold bg-slate-50 hover:bg-slate-100 text-slate-600 border border-slate-200 cursor-pointer';
  }

  var unitDef = {
    id: '1-2',
    code: '1-2',
    chapter: 1,
    order: 2,
    title: '等速直線運動と慣性',
    subtitle: '力がなくても動き続ける世界',
    status: 'available',
    paramToggleLabel: '床の条件を比較',

    problem: [
      { text: '初速度を与えて', role: 'plain' },
      { text: 'なめらかな水平面上で', role: 'premise', tag: '摩擦ゼロ（減速なし）' },
      { text: '、物体から', role: 'plain' },
      { text: '手を離すと', role: 'premise', tag: '押す力 F = 0' },
      { text: '、物体は', role: 'plain' },
      { text: 'そのまま進み続けた', role: 'quantity', tag: '合力 0 → 一定の速度 v' },
      { text: '。', role: 'plain' }
    ],

    duration: T_TOTAL,
    defaultTime: 0,
    keyPoints: [
      { id: 'glide', label: '滑走中で止める', time: 2.4 }
    ],

    shouldAutoOpenParamPanel: function (lens) {
      return lens >= 0.7;
    },

    mountParamPanel: function (container, api) {
      coreApi = api;
      container.innerHTML =
        '<div class="flex items-center justify-between gap-2 flex-wrap">' +
          '<div class="flex items-center gap-1.5 flex-wrap">' +
            '<span class="text-[10.5px] font-semibold text-slate-400">床の条件：</span>' +
            '<button type="button" data-role="ideal">なめらかな床（摩擦なし・理想）</button>' +
            '<button type="button" data-role="friction">あらい床（摩擦あり・日常）</button>' +
          '</div>' +
          '<span class="text-[10.5px] text-slate-500">※日常で止まるのは「勢いが切れた」のではなく「摩擦の力」のせい</span>' +
        '</div>';

      ui.btnIdeal = container.querySelector('[data-role="ideal"]');
      ui.btnFriction = container.querySelector('[data-role="friction"]');

      ui.btnIdeal.addEventListener('click', function () {
        params.hasFriction = false;
        syncUI();
        api.refreshUnit({ timeMode: api.getState().isPlaying ? 'reset' : 'keep' });
      });
      ui.btnFriction.addEventListener('click', function () {
        params.hasFriction = true;
        syncUI();
        api.refreshUnit({ timeMode: api.getState().isPlaying ? 'reset' : 'keep' });
      });
      syncUI();
    },

    updateParamPanel: syncUI,

    legend: [
      { color: '#2563EB', label: '速度 v（進行方向の力ではない）' },
      { color: '#D9483B', label: '重力 mg・押す力・摩擦力' },
      { color: '#0F766E', label: '垂直抗力 N（mg とつり合う）' }
    ],

    computeState: computeState,

    timeFromCanvasPoint: function (cx, cy, width) {
      return M.clamp((cx / Math.max(1, width)) * T_TOTAL, 0, T_TOTAL);
    },

    getCaption: function (phys, lens) {
      if (phys.isAfterRelease && !params.hasFriction) {
        if (lens < 0.3) {
          return {
            tone: 'student',
            text: '日常感覚：動き続けているから「前向きの力」がまだ残っているように感じる'
          };
        }
        if (lens > 0.7) {
          return {
            tone: 'teacher',
            text: '慣性の法則',
            html: '手を離した瞬間から進行方向の力は <span class="text-vermilion">0 N</span>。速度 <i class="math-var text-cobalt">v</i> がそのまま保たれる'
          };
        }
      }
      return null;
    },

    render: render
  };

  Sagredo.registerUnit(unitDef);
})(window.Sagredo);
