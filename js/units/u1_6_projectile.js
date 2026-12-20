(function (Sagredo) {
  'use strict';

  if (!Sagredo) return;

  var M = Sagredo.math;
  var D = Sagredo.draw;

  /* =========================================================================
   * Unit 1: 落体運動の統一（斜方投射・水平投射・鉛直投げ上げ・投げ下ろし・自由落下）
   * Unified Vector Equation:
   *   r(t) = r0 + v0 * t  +  0.5 * g * t^2
   *   x(t) = v0 * cos(theta) * t
   *   y(t) = y0 + v0 * sin(theta) * t - 0.5 * g * t^2
   * ========================================================================= */
  var G = 9.8;
  var PLATFORM_HEIGHT = 20.0;
  var COMPARE_ELEV_H = 24.0;
  var COMPARE_DURATION = 1.50;
  var COMPARE_KEY_TIME = 1.20;
  var STROBE_DT = 0.25;

  var PRESETS = [
    { id: 'oblique',    label: '斜方投射',       shortLabel: '斜方投射',     sub: 'v₀=20, +45°', v0: 20, theta: 45 },
    { id: 'horizontal', label: '水平投射',       shortLabel: '水平投射',     sub: 'v₀=15, 0°',   v0: 15, theta: 0 },
    { id: 'upward',     label: '鉛直投げ上げ',   shortLabel: '投げ上げ',     sub: 'v₀=18, +90°', v0: 18, theta: 90 },
    { id: 'downward',   label: '鉛直投げ下ろし', shortLabel: '投げ下ろし',   sub: 'v₀=8, -90°',  v0: 8,  theta: -90 },
    { id: 'freefall',   label: '自由落下',       shortLabel: '自由落下',     sub: 'v₀=0',        v0: 0,  theta: 0 }
  ];

  // Live mutable parameters (default: 斜方投射 v0 = 20, θ = 45°)
  var params = {
    v0: 20,
    thetaDeg: 45
  };

  var isCompareMode = false;
  var derived = {};
  var presetAnimId = null;
  var coreApi = null;
  var lastMotionId = '';

  // References to mounted UI elements
  var ui = {
    desktopCard: null,
    mobileCard: null,
    v0Slider: null,
    v0Value: null,
    thetaSlider: null,
    thetaValue: null,
    thetaGroup: null,
    slidersRow: null,
    motionBadge: null,
    compareBtn: null,
    presetBtns: []
  };

  function classifyMotion(v0, thetaDeg) {
    if (v0 <= 0.2) {
      return { id: 'freefall', name: '自由落下' };
    }
    if (thetaDeg >= 88) {
      return { id: 'upward', name: '鉛直投げ上げ' };
    }
    if (thetaDeg <= -88) {
      return { id: 'downward', name: '鉛直投げ下ろし' };
    }
    if (Math.abs(thetaDeg) <= 2) {
      return { id: 'horizontal', name: '水平投射' };
    }
    if (thetaDeg > 2) {
      return { id: 'oblique', name: '斜方投射' };
    }
    return { id: 'downward-oblique', name: '斜め下方投射' };
  }

  function recomputeDerived() {
    var v0 = M.clamp(params.v0, 0, 24);
    var thetaDeg = M.clamp(params.thetaDeg, -90, 90);
    var theta = (thetaDeg * Math.PI) / 180;

    var vxRaw = v0 <= 0.05 ? 0 : v0 * Math.cos(theta);
    var vyRaw = v0 <= 0.05 ? 0 : v0 * Math.sin(theta);
    var vx0 = Math.abs(vxRaw) < 1e-4 ? 0 : vxRaw;
    var vy0 = Math.abs(vyRaw) < 1e-4 ? 0 : vyRaw;

    // Auto-elevate launch platform for horizontal, downward, or free-fall motions
    var y0 = (v0 <= 0.1 || thetaDeg <= 0) ? PLATFORM_HEIGHT : 0;

    // Exact flight time from y0 + vy0*t - 0.5*g*t^2 = 0
    var disc = Math.max(0, vy0 * vy0 + 2 * G * y0);
    var tTotal = Math.max(0.12, (vy0 + Math.sqrt(disc)) / G);

    var hasApex = vy0 > 0.15;
    var tApex = hasApex ? vy0 / G : 0;
    var maxHeight = hasApex ? y0 + (vy0 * vy0) / (2 * G) : y0;
    var range = vx0 * tTotal;
    var motion = classifyMotion(v0, thetaDeg);

    derived = {
      v0: v0,
      thetaDeg: thetaDeg,
      theta: theta,
      vx0: vx0,
      vy0: vy0,
      y0: y0,
      tTotal: tTotal,
      hasApex: hasApex,
      tApex: tApex,
      maxHeight: maxHeight,
      range: range,
      isVertical1D: Math.abs(vx0) < 0.8,
      motion: motion
    };

    // Keep registered unit metadata in sync with current mode
    if (isCompareMode) {
      unitDef.duration = COMPARE_DURATION;
      unitDef.keyPoints = [{ id: 'compare-mid', label: '同じ長さで止める', time: COMPARE_KEY_TIME }];
    } else {
      unitDef.duration = tTotal;
      unitDef.keyPoints = hasApex
        ? [{ id: 'apex', label: '最高点で止める', time: tApex }]
        : [{ id: 'mid', label: '中間地点で止める', time: tTotal * 0.55 }];
    }
  }

  function computeState(t) {
    var clampedT = M.clamp(t, 0, derived.tTotal);
    var x = derived.vx0 * clampedT;
    var ghostY = derived.y0 + derived.vy0 * clampedT;
    var dropDist = 0.5 * G * clampedT * clampedT;
    var yRaw = ghostY - dropDist;
    var y = yRaw < 1e-6 ? 0 : yRaw;

    var vx = derived.vx0;
    var vyRaw = derived.vy0 - G * clampedT;
    var vy = Math.abs(vyRaw) < 1e-4 ? 0 : vyRaw;

    var kpTime = derived.hasApex ? derived.tApex : derived.tTotal * 0.55;
    return {
      t: clampedT,
      x: x,
      y: y,
      y0: derived.y0,
      ghostX: x,
      ghostY: ghostY,
      dropDist: dropDist,
      vx: vx,
      vy: vy,
      speed: Math.hypot(vx, vy),
      isAtApex: derived.hasApex && Math.abs(clampedT - derived.tApex) < 0.025,
      isAtMid: !derived.hasApex && Math.abs(clampedT - kpTime) < 0.025
    };
  }

  function getViewport(width, height, lens) {
    var p2 = M.clamp((lens || 0) - 1, 0, 1);
    var zoomOut = M.smoothstep(0.05, 0.90, p2);

    var isNarrow = width < 520;
    var leftPad = isNarrow ? 42 : 64;
    var rightPad = isNarrow ? 28 : 54;
    var topPad = isNarrow ? M.lerp(56, 44, zoomOut) : M.lerp(52, 42, zoomOut);
    var bottomPad = isNarrow ? M.lerp(46, 36, zoomOut) : M.lerp(54, 40, zoomOut);

    var availW = Math.max(120, width - leftPad - rightPad);
    var availH = Math.max(100, height - topPad - bottomPad);

    var worldW = Math.max(derived.isVertical1D ? 24 : 26, derived.range + 4.0);

    // Stage 1-2 height fits the trajectory; Stage 3 pulls back smoothly when ghost rises above parabola
    var stage1H = Math.max(11.5, derived.maxHeight + 3.0);
    var stage3H;
    if (derived.vy0 > 0.2) {
      // Rising motion: apex ghost reaches 2*H -> pull back so full blue+red triangle fits comfortably
      stage3H = Math.max(stage1H, derived.maxHeight * 2.28 + 3.0);
    } else {
      // Horizontal / downward / free fall: ghost never rises above y0
      stage3H = Math.max(stage1H, derived.y0 + 3.8);
    }
    var worldH = M.lerp(stage1H, stage3H, zoomOut);

    // Strictly isotropic scale so angles and vectors are geometrically faithful
    var scale = Math.min(availW / worldW, availH / worldH);

    // Horizontal positioning: center 2D arc, or place 1D vertical motion comfortably left-of-center on desktop
    var originX;
    if (derived.isVertical1D) {
      originX = leftPad + availW * (isNarrow ? 0.34 : 0.30);
    } else {
      var arcPxW = derived.range * scale;
      var centerBias = isNarrow ? 0.44 : M.lerp(0.45, 0.34, zoomOut);
      originX = leftPad + Math.max(0, (availW - arcPxW) * centerBias);
    }

    var contentH = M.lerp(derived.maxHeight, derived.vy0 > 0.2 ? derived.maxHeight * 2.1 : derived.y0, zoomOut) * scale;
    var extraV = Math.max(0, availH - contentH - 16);
    var originY = height - bottomPad - extraV * 0.22;

    return {
      width: width,
      height: height,
      isNarrow: isNarrow,
      leftPad: leftPad,
      rightPad: rightPad,
      topPad: topPad,
      bottomPad: bottomPad,
      worldW: worldW,
      worldH: worldH,
      zoomOut: zoomOut,
      scale: scale,
      originX: originX,
      originY: originY,
      toX: function (wx) { return originX + wx * scale; },
      toY: function (wy) { return originY - wy * scale; }
    };
  }

  /* -------------------------------------------------------------------------
   * Layer Renderers
   * ------------------------------------------------------------------------- */

  function drawEverydayBackground(ctx, vp, phys, alpha) {
    if (alpha <= 0.005) return;

    ctx.save();
    ctx.globalAlpha = alpha;

    // 1. Calm daylight sky wash
    var skyGrad = ctx.createLinearGradient(0, 0, 0, vp.originY);
    skyGrad.addColorStop(0, '#EBF4FB');
    skyGrad.addColorStop(0.65, '#F5F9FD');
    skyGrad.addColorStop(1, '#FAFBFD');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, vp.width, vp.originY);

    // 2. Minimal soft clouds
    ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
    var drawCloud = function (cx, cy, s) {
      ctx.beginPath();
      ctx.arc(cx, cy, 16 * s, 0, Math.PI * 2);
      ctx.arc(cx + 18 * s, cy - 5 * s, 20 * s, 0, Math.PI * 2);
      ctx.arc(cx + 38 * s, cy, 15 * s, 0, Math.PI * 2);
      ctx.fill();
    };
    drawCloud(vp.width * 0.22, vp.height * 0.22, vp.isNarrow ? 0.72 : 0.95);
    drawCloud(vp.width * 0.73, vp.height * 0.17, vp.isNarrow ? 0.65 : 0.85);

    // 3. Soft distant schoolyard silhouette on the horizon
    ctx.fillStyle = '#E4ECE5';
    ctx.beginPath();
    ctx.moveTo(0, vp.originY);
    ctx.quadraticCurveTo(vp.width * 0.22, vp.originY - 24, vp.width * 0.45, vp.originY - 11);
    ctx.quadraticCurveTo(vp.width * 0.72, vp.originY - 28, vp.width, vp.originY - 13);
    ctx.lineTo(vp.width, vp.originY);
    ctx.closePath();
    ctx.fill();

    // 4. Elevated everyday platform / tower when y0 > 0
    if (derived.y0 > 0.1) {
      var platTopY = vp.toY(derived.y0);
      var platRight = vp.originX + 6;
      var platLeft = Math.max(0, vp.originX - (vp.isNarrow ? 34 : 52));
      ctx.fillStyle = '#DDD9CE';
      ctx.fillRect(platLeft, platTopY, platRight - platLeft, vp.originY - platTopY);
      ctx.fillStyle = '#C8C3B6';
      ctx.fillRect(platLeft, platTopY, platRight - platLeft, 4);
      ctx.strokeStyle = '#B8B3A6';
      ctx.lineWidth = 1;
      ctx.strokeRect(platLeft + 0.5, platTopY + 0.5, platRight - platLeft - 1, vp.originY - platTopY);
    }

    // 5. Schoolyard ground
    ctx.fillStyle = '#EFECE2';
    ctx.fillRect(0, vp.originY, vp.width, vp.height - vp.originY);

    ctx.fillStyle = '#CFE0C5';
    ctx.fillRect(0, vp.originY, vp.width, 5);

    ctx.strokeStyle = '#C3CDBB';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, vp.originY + 0.5);
    ctx.lineTo(vp.width, vp.originY + 0.5);
    ctx.stroke();

    // Subtle chalk start mark on ground when launching from ground
    if (derived.y0 <= 0.1) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.fillRect(vp.originX - 8, vp.originY + 1, 16, 3);
    }

    // 6. Realistic soft ground shadow beneath the flying baseball
    var heightNorm = M.clamp(phys.y / Math.max(10, derived.maxHeight), 0, 1);
    var shadowRx = M.lerp(13, 6.5, heightNorm);
    var shadowRy = M.lerp(3.6, 2.0, heightNorm);
    var shadowOpacity = M.lerp(0.24, 0.08, heightNorm);
    ctx.fillStyle = 'rgba(30, 41, 59, ' + shadowOpacity.toFixed(3) + ')';
    ctx.beginPath();
    ctx.ellipse(vp.toX(phys.x), vp.originY + 3, shadowRx, shadowRy, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawGridAndAxes(ctx, vp, alpha) {
    if (alpha <= 0.005) return;

    ctx.save();
    ctx.globalAlpha = alpha;

    var maxWorldX = Math.ceil((vp.width - vp.originX - 14) / vp.scale);
    var minWorldX = -Math.floor((vp.originX - 10) / vp.scale);
    var maxWorldY = Math.ceil((vp.originY - 16) / vp.scale);

    var gridLeft = vp.toX(Math.min(0, minWorldX));
    var gridRight = vp.toX(Math.max(derived.range + 2, maxWorldX));
    var gridTop = vp.toY(Math.max(derived.maxHeight + 1.5, maxWorldY));

    // Minor grid (2.5 m when zoomed in, 5 m when zoomed out)
    var majorStep = vp.scale < 6.5 ? 10 : 5;
    var minorStep = majorStep / 2;

    ctx.strokeStyle = '#F1F5F9';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (var gx = Math.ceil(minWorldX / minorStep) * minorStep; gx <= maxWorldX; gx += minorStep) {
      if (Math.abs(gx % majorStep) < 1e-6) continue;
      var px = Math.round(vp.toX(gx)) + 0.5;
      ctx.moveTo(px, vp.originY);
      ctx.lineTo(px, gridTop);
    }
    for (var gy = minorStep; gy <= maxWorldY; gy += minorStep) {
      if (Math.abs(gy % majorStep) < 1e-6) continue;
      var py = Math.round(vp.toY(gy)) + 0.5;
      ctx.moveTo(gridLeft, py);
      ctx.lineTo(gridRight, py);
    }
    ctx.stroke();

    // Major grid
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (var mx = Math.ceil(minWorldX / majorStep) * majorStep; mx <= maxWorldX; mx += majorStep) {
      var mpx = Math.round(vp.toX(mx)) + 0.5;
      ctx.moveTo(mpx, vp.originY);
      ctx.lineTo(mpx, gridTop);
    }
    for (var my = majorStep; my <= maxWorldY; my += majorStep) {
      var mpy = Math.round(vp.toY(my)) + 0.5;
      ctx.moveTo(gridLeft, mpy);
      ctx.lineTo(gridRight, mpy);
    }
    ctx.stroke();

    // Axes with crisp arrowheads
    var xAxisEnd = Math.min(vp.width - 16, vp.toX(Math.max(derived.range + 3.0, 20)));
    var yAxisMaxWorld = Math.max(derived.maxHeight + 2.2, vp.worldH - 0.8);
    var yAxisTop = Math.max(18, vp.toY(yAxisMaxWorld));

    D.arrow(ctx, Math.max(14, vp.originX - 14), vp.originY, xAxisEnd, vp.originY, {
      color: '#334155',
      lineWidth: 1.6,
      headLen: 8,
      headWidth: 5.5
    });

    D.arrow(ctx, vp.originX, vp.originY + 10, vp.originX, yAxisTop, {
      color: '#334155',
      lineWidth: 1.6,
      headLen: 8,
      headWidth: 5.5
    });

    // Axis ticks and numeric labels
    ctx.fillStyle = '#64748B';
    ctx.font = '500 10px "Plus Jakarta Sans", sans-serif';
    var xTickStep = (vp.isNarrow || vp.scale < 6.8) ? 10 : 5;
    var xTickLimit = Math.floor((xAxisEnd - vp.originX - 14) / vp.scale);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (var tx = xTickStep; tx <= xTickLimit; tx += xTickStep) {
      var tpx = vp.toX(tx);
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(tpx, vp.originY - 3);
      ctx.lineTo(tpx, vp.originY + 3);
      ctx.stroke();
      ctx.fillText(String(tx), tpx, vp.originY + 6);
    }

    var yTickStep = vp.scale < 6.8 ? 10 : 5;
    var yTickLimit = Math.floor((vp.originY - yAxisTop - 12) / vp.scale);
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (var ty = yTickStep; ty <= yTickLimit; ty += yTickStep) {
      var tpy = vp.toY(ty);
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(vp.originX - 3, tpy);
      ctx.lineTo(vp.originX + 3, tpy);
      ctx.stroke();
      ctx.fillText(String(ty), vp.originX - 7, tpy);
    }

    // Origin O, x, y math labels
    D.mathLabel(ctx, 'O', '', vp.originX - 10, vp.originY + 12, {
      color: '#475569',
      size: 12,
      align: 'right'
    });
    D.mathLabel(ctx, 'x', '', xAxisEnd + 2, vp.originY + 13, {
      color: '#1E293B',
      size: 14,
      align: 'right'
    });
    D.mathLabel(ctx, 'y', '', vp.originX - 11, yAxisTop + 4, {
      color: '#1E293B',
      size: 14,
      align: 'right'
    });

    // Technical launch platform ledge when launching from elevated height y0 = h
    if (derived.y0 > 0.1) {
      var py0 = vp.toY(derived.y0);
      ctx.fillStyle = 'rgba(226, 232, 240, 0.55)';
      ctx.fillRect(vp.originX - 24, py0, 24, vp.originY - py0);

      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(vp.originX - 24, py0);
      ctx.lineTo(vp.originX + 7, py0);
      ctx.stroke();

      D.mathLabel(ctx, 'h', '', vp.originX - 28, py0, {
        color: '#475569',
        size: 12.5,
        align: 'right'
      });
    }

    // Subtle launch angle theta arc at launch point when launching at an oblique angle
    if (derived.v0 > 0.2 && Math.abs(derived.thetaDeg) > 3 && Math.abs(derived.thetaDeg) < 88) {
      var lx = vp.originX;
      var ly = vp.toY(derived.y0);
      var arcR = M.clamp(vp.scale * 2.0, 18, 30);

      ctx.strokeStyle = 'rgba(37, 99, 235, 0.35)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      if (derived.theta > 0) {
        ctx.arc(lx, ly, arcR, -derived.theta, 0, false);
      } else {
        ctx.arc(lx, ly, arcR, 0, -derived.theta, false);
      }
      ctx.stroke();

      ctx.strokeStyle = 'rgba(37, 99, 235, 0.22)';
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx + arcR + 12, ly);
      ctx.stroke();
      ctx.setLineDash([]);

      D.mathLabel(
        ctx,
        'θ',
        '',
        lx + Math.cos(derived.theta * 0.48) * (arcR + 10),
        ly - Math.sin(derived.theta * 0.48) * (arcR + 10),
        { color: '#1D4ED8', size: 12, align: 'center', alpha: 0.75 }
      );
    }

    ctx.restore();
  }

  function drawTrajectory(ctx, vp, phys, p1) {
    var teacherAlpha = M.smoothstep(0.18, 0.85, p1);
    var steps = 90;

    ctx.save();

    // Full path preview
    ctx.strokeStyle = 'rgba(100, 116, 139, ' + M.lerp(0.18, 0.42, teacherAlpha).toFixed(3) + ')';
    ctx.lineWidth = M.lerp(1.25, 1.5, teacherAlpha);
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    for (var i = 0; i <= steps; i++) {
      var ti = (i / steps) * derived.tTotal;
      var xi = derived.vx0 * ti;
      var yi = derived.y0 + derived.vy0 * ti - 0.5 * G * ti * ti;
      var px = vp.toX(xi);
      var py = vp.toY(Math.max(0, yi));
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Traversed path up to current time t
    if (phys.t > 0.01) {
      ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(29, 53, 87, ' + M.lerp(0.22, 0.58, teacherAlpha).toFixed(3) + ')';
      ctx.lineWidth = M.lerp(1.6, 2.0, teacherAlpha);
      ctx.beginPath();
      var subSteps = Math.max(8, Math.round((phys.t / derived.tTotal) * steps));
      for (var j = 0; j <= subSteps; j++) {
        var tj = (j / subSteps) * phys.t;
        var xj = derived.vx0 * tj;
        var yj = derived.y0 + derived.vy0 * tj - 0.5 * G * tj * tj;
        var sx = vp.toX(xj);
        var sy = vp.toY(Math.max(0, yj));
        if (j === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
    }

    // Subtle apex reference dot
    if (derived.hasApex && teacherAlpha > 0.05) {
      ctx.globalAlpha = teacherAlpha * 0.55;
      ctx.fillStyle = '#94A3B8';
      ctx.beginPath();
      ctx.arc(vp.toX(derived.vx0 * derived.tApex), vp.toY(derived.maxHeight), 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawOrthogonalShadows(ctx, vp, phys, alpha) {
    if (alpha <= 0.005) return;

    var bx = vp.toX(phys.x);
    var by = vp.toY(phys.y);

    ctx.save();
    ctx.globalAlpha = alpha;

    // 1. Equal-time strobe dots on x-axis and y-axis
    for (var tk = 0; tk <= phys.t + 0.001; tk += STROBE_DT) {
      if (tk > derived.tTotal) break;
      var sx = vp.toX(derived.vx0 * tk);
      var sy = vp.toY(Math.max(0, derived.y0 + derived.vy0 * tk - 0.5 * G * tk * tk));

      if (!derived.isVertical1D) {
        ctx.fillStyle = 'rgba(37, 99, 235, 0.42)';
        ctx.beginPath();
        ctx.arc(sx, vp.originY, 2.7, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = 'rgba(2, 132, 199, 0.36)';
      ctx.beginPath();
      ctx.arc(vp.originX, sy, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Dashed projection lines from point mass to axes
    ctx.strokeStyle = 'rgba(71, 85, 105, 0.55)';
    ctx.lineWidth = 1.25;
    ctx.setLineDash([4, 4]);

    if (!derived.isVertical1D) {
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx, vp.originY);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(vp.originX, by);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // 3. Active x-axis shadow marker
    if (!derived.isVertical1D) {
      ctx.fillStyle = 'rgba(37, 99, 235, 0.16)';
      ctx.beginPath();
      ctx.arc(bx, vp.originY, 9.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#1D4ED8';
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(bx, vp.originY, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // 4. Active y-axis shadow marker
    ctx.fillStyle = 'rgba(2, 132, 199, 0.16)';
    ctx.beginPath();
    ctx.arc(vp.originX, by, 9.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0284C7';
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(vp.originX, by, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 5. Shadow captions
    ctx.font = '600 ' + (vp.isNarrow ? '10px' : '11px') + ' "Noto Sans JP", sans-serif';
    ctx.textBaseline = 'middle';

    if (!derived.isVertical1D) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#1D4ED8';
      ctx.fillText(
        vp.isNarrow ? 'xの影：等速直線運動（等間隔）' : 'x軸の影：等速直線運動（ずっと等間隔）',
        vp.toX(Math.max(derived.range * 0.5, 8)),
        Math.min(vp.height - 12, vp.originY + (vp.isNarrow ? 30 : 34))
      );
    }

    ctx.textAlign = 'left';
    ctx.fillStyle = '#0284C7';
    var yShadowText = derived.hasApex ? 'yの影：鉛直投げ上げ' : 'yの影：等加速度落下';
    if (vp.isNarrow) {
      ctx.fillText(yShadowText, vp.originX + 8, Math.max(46, vp.toY(derived.maxHeight) - 26));
    } else {
      ctx.fillText(
        derived.hasApex ? 'y軸の影：鉛直投げ上げ' : 'y軸の影：等加速度運動（落下）',
        vp.originX + 10,
        Math.max(24, vp.toY(derived.maxHeight + 1.4))
      );
    }

    ctx.restore();
  }

  /**
   * Naive conception visualization ("投げた勢い？" impetus aura).
   */
  function drawImpetusAura(ctx, vp, phys, alpha) {
    if (alpha <= 0.005 || derived.v0 <= 0.2) return;

    var u = 0;
    if (derived.hasApex && phys.vy > 0.05) {
      u = M.clamp(phys.vy / Math.max(1, derived.vy0), 0, 1);
    } else if (!derived.hasApex && phys.t < derived.tTotal * 0.45) {
      // For horizontal/downward throw, show initial throw impetus fading out smoothly
      u = M.clamp(1 - phys.t / (derived.tTotal * 0.45), 0, 1) * 0.8;
    }
    var strength = Math.pow(u, 0.9);
    if (strength <= 0.02) return;

    var bx = vp.toX(phys.x);
    var by = vp.toY(phys.y);
    var angle = Math.atan2(-phys.vy, phys.vx);
    var auraLen = M.lerp(10, vp.isNarrow ? 50 : 64, strength);
    var startOffset = 15;

    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(angle);
    ctx.globalAlpha = alpha * Math.pow(u, 0.72);

    var glowGrad = ctx.createLinearGradient(startOffset - 4, 0, startOffset + auraLen + 10, 0);
    glowGrad.addColorStop(0, 'rgba(234, 154, 62, 0.34)');
    glowGrad.addColorStop(0.65, 'rgba(234, 154, 62, 0.16)');
    glowGrad.addColorStop(1, 'rgba(234, 154, 62, 0.0)');

    ctx.fillStyle = glowGrad;
    ctx.beginPath();
    ctx.moveTo(startOffset - 2, -9 * strength - 3);
    ctx.quadraticCurveTo(startOffset + auraLen * 0.55, -13 * strength - 4, startOffset + auraLen + 8, 0);
    ctx.quadraticCurveTo(startOffset + auraLen * 0.55, 13 * strength + 4, startOffset - 2, 9 * strength + 3);
    ctx.closePath();
    ctx.fill();

    var bodyGrad = ctx.createLinearGradient(startOffset, 0, startOffset + auraLen, 0);
    bodyGrad.addColorStop(0, 'rgba(217, 129, 38, 0.18)');
    bodyGrad.addColorStop(0.55, 'rgba(217, 129, 38, 0.46)');
    bodyGrad.addColorStop(1, 'rgba(217, 129, 38, 0.62)');

    var shaftHalf = 4.5 * strength + 1.5;
    var headLen = Math.min(18, auraLen * 0.42);
    var headHalf = 10.5 * strength + 3;
    var shaftEnd = startOffset + auraLen - headLen;

    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(startOffset, -shaftHalf * 0.65);
    ctx.lineTo(shaftEnd, -shaftHalf);
    ctx.lineTo(shaftEnd, -headHalf);
    ctx.lineTo(startOffset + auraLen, 0);
    ctx.lineTo(shaftEnd, headHalf);
    ctx.lineTo(shaftEnd, shaftHalf);
    ctx.lineTo(startOffset, shaftHalf * 0.65);
    ctx.closePath();
    ctx.fill();

    ctx.restore();

    var labelAlpha = alpha * M.smoothstep(0.16, 0.45, u);
    if (labelAlpha > 0.02) {
      var tipDist = startOffset + auraLen + 10;
      var lx = bx + Math.cos(angle) * tipDist;
      var ly = by + Math.sin(angle) * tipDist - 6;

      ctx.save();
      ctx.globalAlpha = labelAlpha;
      ctx.font = '600 11px "Noto Sans JP", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
      ctx.lineWidth = 3.5;
      ctx.strokeText('投げた勢い？', lx, ly);
      ctx.fillStyle = '#B86A1E';
      ctx.fillText('投げた勢い？', lx, ly);
      ctx.restore();
    }
  }

  /**
   * Teacher's Eye Stage 1: Force (gravity mg) and decomposed Velocity (vx, vy) vectors.
   */
  function drawPhysicsVectors(ctx, vp, phys, alpha) {
    if (alpha <= 0.005) return;

    var bx = vp.toX(phys.x);
    var by = vp.toY(phys.y);

    var vScale = M.clamp(vp.scale * 0.24, 2.3, 3.8);
    var vxPx = phys.vx * vScale;
    var vyPx = phys.vy * vScale;
    var mgLenPx = M.clamp(vp.bottomPad - 10, 32, 44);

    // Smooth horizontal separation during descent so downward vy and mg never overlap
    var downwardSep = phys.vy < -0.1 ? M.smoothstep(0, 3.5, -phys.vy) * 4.5 : 0;
    var mgOriginX = bx - downwardSep;
    var vyOriginX = bx + downwardSep;

    ctx.save();
    ctx.globalAlpha = alpha;

    // 1. Faint decomposition rectangle & resultant velocity hint
    if (Math.abs(vxPx) > 4 && Math.abs(vyPx) > 4) {
      var tipX = bx + vxPx;
      var tipY = by - vyPx;

      ctx.save();
      ctx.strokeStyle = 'rgba(37, 99, 235, 0.22)';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(bx + vxPx, by);
      ctx.lineTo(tipX, tipY);
      ctx.lineTo(bx, by - vyPx);
      ctx.stroke();
      ctx.restore();

      D.arrow(ctx, bx, by, tipX, tipY, {
        color: '#93C5FD',
        lineWidth: 1.6,
        headLen: 8,
        headWidth: 5,
        alpha: 0.75
      });
    }

    // 2. Constant Gravity Vector mg (Vermilion red)
    D.arrow(ctx, mgOriginX, by, mgOriginX, by + mgLenPx, {
      color: '#D9483B',
      lineWidth: 2.8,
      headLen: 10,
      headWidth: 6.5
    });
    D.mathLabel(ctx, 'mg', '', mgOriginX - 8, by + mgLenPx * 0.62, {
      color: '#C83226',
      size: 13.5,
      align: 'right'
    });

    // 3. Horizontal Velocity Component vx (Cobalt blue)
    if (Math.abs(vxPx) >= 3) {
      D.arrow(ctx, bx, by, bx + vxPx, by, {
        color: '#2563EB',
        lineWidth: 2.6,
        headLen: 9.5,
        headWidth: 6
      });
      D.mathLabel(ctx, 'v', 'x', bx + vxPx + 6, by - 2, {
        color: '#1D4ED8',
        size: 13.5,
        align: 'left'
      });
    }

    // 4. Vertical Velocity Component vy (Sky-cobalt)
    if (Math.abs(vyPx) >= 3) {
      D.arrow(ctx, vyOriginX, by, vyOriginX, by - vyPx, {
        color: '#0284C7',
        lineWidth: 2.5,
        headLen: 9,
        headWidth: 5.8
      });
      var vyLabelAlpha = M.smoothstep(3, 14, Math.abs(vyPx));
      var vyLabelY = phys.vy > 0 ? by - vyPx - 8 : by - vyPx + 2;
      D.mathLabel(ctx, 'v', 'y', vyOriginX + 8, vyLabelY, {
        color: '#0369A1',
        size: 13.5,
        align: 'left',
        alpha: vyLabelAlpha
      });
    }

    // 5. Explicit crisp "vy = 0" indicator at apex
    if (derived.hasApex && Math.abs(phys.vy) < 0.45) {
      var apexTagAlpha = M.smoothstep(0.45, 0.05, Math.abs(phys.vy));
      D.mathLabel(ctx, 'v', 'y', bx, by - 16, {
        color: '#0369A1',
        size: 12.5,
        align: 'center',
        suffix: ' = 0',
        alpha: apexTagAlpha
      });
    }

    ctx.restore();
  }

  /**
   * Teacher's Eye Stage 2 ("無重力＋落下" — Complete Unification Mode):
   * Color-linked strictly with the Unified Formula Card:
   *   - BLUE (#2563EB):  v0 * t   (Launch point -> Zero-gravity ghost)
   *   - RED  (#D9483B):  1/2 g t^2 (Zero-gravity ghost -> Actual ball)
   */
  function drawInertiaAndFreeFall(ctx, vp, phys, alpha) {
    if (alpha <= 0.005) return;

    var fadeTop = 6;
    var fadeBottom = 52;
    var topFade = function (py) {
      return M.smoothstep(fadeTop, fadeBottom, py);
    };

    var launchX = vp.originX;
    var launchY = vp.toY(derived.y0);
    var bx = vp.toX(phys.x);
    var by = vp.toY(phys.y);
    var gx = vp.toX(phys.ghostX);
    var gy = vp.toY(phys.ghostY);

    // For BOTH 1D vertical throws (up +90° and down -90°), keep the blue v0*t vector on the motion line
    // and offset ONLY the red drop arrow (1/2 g t^2) + horizontal dashed connectors to the right by 15-18px!
    var isVerticalThrow = derived.isVertical1D && derived.v0 > 0.2;
    var blueOffsetX = 0;
    var redOffsetX = isVerticalThrow ? (vp.isNarrow ? 15 : 18) : 0;

    ctx.save();
    ctx.globalAlpha = alpha;

    // 1. Zero-gravity straight dashed reference ray (Blue-tinted, only when v0 > 0)
    if (derived.v0 > 0.2) {
      var dirX = Math.cos(derived.theta);
      var dirY = Math.sin(derived.theta);

      // Compute ray end point cleanly within canvas bounds
      var maxDistWorld = Math.hypot(vp.worldW, vp.worldH) * 1.3;
      if (dirY > 0.01) {
        var distToTop = ((vp.originY - fadeTop) / vp.scale - derived.y0) / dirY;
        maxDistWorld = Math.min(maxDistWorld, Math.max(0, distToTop));
      } else if (dirY < -0.01) {
        var distToGround = derived.y0 / (-dirY);
        maxDistWorld = Math.min(maxDistWorld, Math.max(0, distToGround));
      }
      if (dirX > 0.01) {
        var distToRight = ((vp.width - 14 - vp.originX) / vp.scale) / dirX;
        maxDistWorld = Math.min(maxDistWorld, Math.max(0, distToRight));
      }

      var rayEndX = vp.toX(dirX * maxDistWorld) + blueOffsetX;
      var rayEndY = vp.toY(derived.y0 + dirY * maxDistWorld);

      var rayStroke;
      if (dirY > 0.05) {
        rayStroke = ctx.createLinearGradient(0, fadeTop, 0, fadeBottom + 18);
        rayStroke.addColorStop(0, 'rgba(37, 99, 235, 0.0)');
        rayStroke.addColorStop(0.55, 'rgba(37, 99, 235, 0.26)');
        rayStroke.addColorStop(1, 'rgba(37, 99, 235, 0.38)');
      } else {
        rayStroke = 'rgba(37, 99, 235, 0.34)';
      }

      ctx.strokeStyle = rayStroke;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(launchX + blueOffsetX, launchY);
      ctx.lineTo(rayEndX, rayEndY);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 2. Equal-time inertial strobe dots & subtle historical drop traces
    for (var tk = STROBE_DT; tk <= phys.t + 0.001; tk += STROBE_DT) {
      if (tk > derived.tTotal) break;
      var sx = vp.toX(derived.vx0 * tk);
      var sgy = vp.toY(derived.y0 + derived.vy0 * tk);
      var sby = vp.toY(Math.max(0, derived.y0 + derived.vy0 * tk - 0.5 * G * tk * tk));
      var vis = topFade(sgy);

      // Subtle vertical quadratic drop trace (for 2D motions so 1D stays ultra-clean)
      if (!derived.isVertical1D && sby - sgy > 3) {
        var traceTopY = Math.max(fadeTop, sgy);
        var traceGrad = ctx.createLinearGradient(0, fadeTop, 0, fadeBottom + 10);
        traceGrad.addColorStop(0, 'rgba(217, 72, 59, 0.0)');
        traceGrad.addColorStop(1, 'rgba(217, 72, 59, 0.20)');
        ctx.strokeStyle = sgy < fadeBottom ? traceGrad : 'rgba(217, 72, 59, 0.20)';
        ctx.lineWidth = 1;
        ctx.setLineDash([2, 3]);
        ctx.beginPath();
        ctx.moveTo(sx, traceTopY);
        ctx.lineTo(sx, sby);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Equal-spaced inertial dot on the blue straight path
      if (derived.v0 > 0.2 && vis > 0.04 && sgy <= vp.originY + 2) {
        ctx.save();
        ctx.globalAlpha *= vis;
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = 'rgba(37, 99, 235, 0.65)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(sx + blueOffsetX, sgy, 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    // 3. BOLD COBALT BLUE VECTOR: v0 * t (Launch point -> Zero-gravity ghost)
    if (derived.v0 > 0.2 && phys.t > 0.015) {
      var bx1 = launchX + blueOffsetX;
      var by1 = launchY;
      var bx2 = gx + blueOffsetX;
      var by2 = gy;
      var blueLenPx = Math.hypot(bx2 - bx1, by2 - by1);

      if (blueLenPx >= 6) {
        if (by2 < fadeBottom) {
          var clipEndX = bx2;
          var clipEndY = by2;
          if (clipEndY < fadeTop) {
            var clipFrac = (by1 - fadeTop) / Math.max(1, by1 - clipEndY);
            clipEndX = bx1 + (bx2 - bx1) * clipFrac;
            clipEndY = fadeTop;
          }
          var blueGrad = ctx.createLinearGradient(0, fadeTop, 0, fadeBottom + 14);
          blueGrad.addColorStop(0, 'rgba(37, 99, 235, 0.0)');
          blueGrad.addColorStop(1, 'rgba(37, 99, 235, 0.95)');

          ctx.save();
          ctx.strokeStyle = blueGrad;
          ctx.lineWidth = 2.7;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(bx1, by1);
          ctx.lineTo(clipEndX, clipEndY);
          ctx.stroke();
          ctx.restore();
        } else {
          var ux = (bx2 - bx1) / blueLenPx;
          var uy = (by2 - by1) / blueLenPx;
          var tipX = bx2 - ux * 6;
          var tipY = by2 - uy * 6;
          D.arrow(ctx, bx1, by1, tipX, tipY, {
            color: '#2563EB',
            lineWidth: 2.7,
            headLen: 10,
            headWidth: 6.5
          });
        }

        // Color-linked label: v₀ t (Cobalt Blue)
        if (blueLenPx >= 26) {
          var visEndY = Math.max(fadeTop + 26, by2);
          var visFrac = by1 === by2 ? 0.5 : M.clamp((visEndY - by1) / (by2 - by1), 0.15, 0.85) * 0.55;
          var bMidX = M.lerp(bx1, bx2, visFrac);
          var bMidY = M.lerp(by1, by2, visFrac);

          var lblOffX = -10;
          var lblOffY = -10;
          var lblAlign = 'right';
          if (Math.abs(derived.thetaDeg) <= 6) {
            lblOffX = 0;
            lblOffY = -13;
            lblAlign = 'center';
          } else if (isVerticalThrow) {
            lblOffX = -12;
            lblOffY = 0;
            lblAlign = 'right';
          } else if (derived.thetaDeg < -45) {
            lblOffX = -11;
            lblOffY = 0;
            lblAlign = 'right';
          }

          D.mathLabel(ctx, 'v', '0', bMidX + lblOffX, bMidY + lblOffY, {
            color: '#1D4ED8',
            size: vp.isNarrow ? 12.5 : 13.5,
            align: lblAlign,
            suffix: ' t'
          });
        }
      }
    }

    // 4. Horizontal dashed bridge from ghost to offset red drop arrow for BOTH vertical throws (up & down)
    var ghostVis = topFade(gy);
    if (isVerticalThrow && phys.t > 0.02 && ghostVis > 0.05) {
      ctx.save();
      ctx.globalAlpha *= ghostVis * 0.85;
      ctx.strokeStyle = '#D9483B';
      ctx.lineWidth = 1.35;
      ctx.setLineDash([3, 2]);
      ctx.beginPath();
      ctx.moveTo(gx + 6, gy);
      ctx.lineTo(gx + redOffsetX, gy);
      ctx.stroke();
      ctx.restore();
    }

    // 5. Active Zero-Gravity Ghost marker (emphasized stationary dashed blue circle for free fall!)
    if (ghostVis > 0.04 && gy <= vp.originY + 2) {
      var ghostDrawX = gx + blueOffsetX;
      var showFreeFallNote = derived.v0 <= 0.2;
      ctx.save();
      ctx.globalAlpha *= ghostVis;

      // Outer luminous blue halo
      ctx.fillStyle = showFreeFallNote ? 'rgba(37, 99, 235, 0.16)' : 'rgba(37, 99, 235, 0.12)';
      ctx.beginPath();
      ctx.arc(ghostDrawX, gy, showFreeFallNote ? 12.5 : 10, 0, Math.PI * 2);
      ctx.fill();

      // Dashed blue ghost circle
      ctx.fillStyle = showFreeFallNote ? 'rgba(147, 197, 253, 0.36)' : 'rgba(147, 197, 253, 0.42)';
      ctx.strokeStyle = '#2563EB';
      ctx.lineWidth = showFreeFallNote ? 2.0 : 1.6;
      ctx.setLineDash([3, 2]);
      ctx.beginPath();
      ctx.arc(ghostDrawX, gy, showFreeFallNote ? 7.2 : 5.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);

      // Ghost caption
      if ((showFreeFallNote || phys.t > 0.18) && gy > 34) {
        var ghostCapAlpha = showFreeFallNote ? 0.96 : M.smoothstep(0.18, 0.45, phys.t);
        ctx.globalAlpha *= ghostCapAlpha;
        ctx.font = '600 ' + (vp.isNarrow ? '10px' : '11px') + ' "Noto Sans JP", sans-serif';
        ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
        ctx.lineWidth = 3.5;

        if (showFreeFallNote) {
          var ffText = '無重力ならその場に静止 (v₀t = 0)';
          ctx.textAlign = 'left';
          ctx.strokeText(ffText, ghostDrawX + 14, gy - 2);
          ctx.fillStyle = '#1D4ED8';
          ctx.fillText(ffText, ghostDrawX + 14, gy - 2);
        } else if (isVerticalThrow) {
          // Place ghost label cleanly to the left of vertical axis so right side stays clear for red arrow
          ctx.textAlign = 'right';
          ctx.strokeText('無重力ゴースト', ghostDrawX - 11, gy - 1);
          ctx.fillStyle = '#1D4ED8';
          ctx.fillText('無重力ゴースト', ghostDrawX - 11, gy - 1);
        } else {
          var placeRightOfGhost = (Math.abs(derived.thetaDeg) <= 10) || (ghostDrawX < vp.originX + 95);
          if (placeRightOfGhost && ghostDrawX < vp.width - 120) {
            ctx.textAlign = 'left';
            ctx.strokeText('無重力ゴースト', ghostDrawX + 11, gy - (Math.abs(derived.thetaDeg) <= 10 ? 13 : 1));
            ctx.fillStyle = '#1D4ED8';
            ctx.fillText('無重力ゴースト', ghostDrawX + 11, gy - (Math.abs(derived.thetaDeg) <= 10 ? 13 : 1));
          } else {
            ctx.textAlign = 'right';
            ctx.strokeText('無重力ゴースト', ghostDrawX - 11, gy - 1);
            ctx.fillStyle = '#1D4ED8';
            ctx.fillText('無重力ゴースト', ghostDrawX - 11, gy - 1);
          }
        }
      }

      ctx.restore();
    }

    // 6. BOLD VERMILION RED VECTOR: ½ g t² (Zero-gravity ghost -> Actual ball)
    var dropPx = by - gy;
    if (dropPx >= 6) {
      var rx = bx + redOffsetX;
      var arrowStartY = Math.max(fadeTop, isVerticalThrow ? gy : gy + (derived.v0 <= 0.2 ? 8 : 6.5));
      var arrowEndY = isVerticalThrow ? by : by - 7;

      if (arrowEndY - arrowStartY >= 6) {
        if (gy < fadeBottom) {
          var shaftGrad = ctx.createLinearGradient(0, fadeTop, 0, fadeBottom + 12);
          shaftGrad.addColorStop(0, 'rgba(217, 72, 59, 0.0)');
          shaftGrad.addColorStop(1, 'rgba(217, 72, 59, 1.0)');

          var headLen = Math.min(10, (arrowEndY - arrowStartY) * 0.4);
          var headHalf = 3.4;

          ctx.save();
          ctx.strokeStyle = shaftGrad;
          ctx.lineWidth = 2.7;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(rx, arrowStartY);
          ctx.lineTo(rx, arrowEndY - headLen * 0.7);
          ctx.stroke();

          ctx.fillStyle = '#D9483B';
          ctx.beginPath();
          ctx.moveTo(rx, arrowEndY);
          ctx.lineTo(rx - headHalf, arrowEndY - headLen);
          ctx.lineTo(rx + headHalf, arrowEndY - headLen);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        } else {
          D.arrow(ctx, rx, arrowStartY, rx, arrowEndY, {
            color: '#D9483B',
            lineWidth: 2.7,
            headLen: 10,
            headWidth: 6.5
          });
        }
      }

      // Color-linked label: 重力による落下 (½gt²)
      var lblAlpha = M.smoothstep(16, 34, dropPx);
      if (lblAlpha > 0.02) {
        var visibleTop = Math.max(fadeTop + 26, arrowStartY);
        var midY = (visibleTop + arrowEndY) * 0.5;
        var nearFormulaCard = !vp.isNarrow && rx > vp.width - 360 && midY < 118;
        var placeLeft = !isVerticalThrow && (rx > vp.width - (vp.isNarrow ? 132 : 165) || nearFormulaCard);
        var lblX = placeLeft ? rx - 10 : rx + 10;

        ctx.save();
        ctx.globalAlpha *= lblAlpha;
        ctx.font = '600 ' + (vp.isNarrow ? '10.5px' : '11.5px') + ' "Noto Sans JP", sans-serif';
        ctx.textAlign = placeLeft ? 'right' : 'left';
        ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.94)';
        ctx.lineWidth = 4;
        var dropLabel = '重力による落下 (½gt²)';
        ctx.strokeText(dropLabel, lblX, midY);
        ctx.fillStyle = '#C83226';
        ctx.fillText(dropLabel, lblX, midY);
        ctx.restore();
      }
    }

    // 7. Horizontal dashed bridge from offset red arrow tip back to actual ball for BOTH vertical throws
    if (isVerticalThrow && phys.t > 0.02) {
      ctx.save();
      ctx.globalAlpha *= 0.85;
      ctx.strokeStyle = '#D9483B';
      ctx.lineWidth = 1.35;
      ctx.setLineDash([3, 2]);
      ctx.beginPath();
      ctx.moveTo(bx + 6, by);
      ctx.lineTo(bx + redOffsetX, by);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  /**
   * Complete Unification 5-Panel Simultaneous Comparison Renderer.
   * Renders all 5 motions side-by-side at the EXACT SAME time t and EXACT SAME vertical scale (px/m),
   * proving visually that every red drop arrow (½gt²) has identical length across all 5 motions!
   */
  function drawCompareAllFive(ctx, width, height, t) {
    var isNarrow = width < 560;
    var clampedT = M.clamp(t, 0, COMPARE_DURATION);
    var dropMeters = 0.5 * G * clampedT * clampedT;

    var count = PRESETS.length;
    var headerTop = isNarrow ? 50 : 44; // Space for top-left unified caption pill
    var colLabelH = isNarrow ? 20 : 30;
    var plotTop = headerTop + colLabelH;
    var plotBottom = height - (isNarrow ? 20 : 24);
    var plotH = Math.max(80, plotBottom - plotTop);

    // STRICTLY UNIFIED vertical scale across all 5 columns (0 m .. 29 m)
    var worldMaxY = 29.0;
    var scaleY = plotH / worldMaxY;
    var toY = function (wy) { return plotBottom - wy * scaleY; };

    var colW = width / count;
    // Horizontal scale inside 2D columns: isotropic on desktop, cleanly fitted on narrow mobile
    var maxHorizDist = 23.0; // max x reached by horizontal throw at t = 1.50s (15 * 1.5 = 22.5 m)
    var scaleX = Math.min(scaleY, Math.max(1.8, (colW - (isNarrow ? 16 : 30)) / maxHorizDist));

    ctx.save();

    // 1. Subtle alternating column backgrounds & vertical dividers
    for (var c = 0; c < count; c++) {
      var x0 = c * colW;
      ctx.fillStyle = c % 2 === 0 ? '#FFFFFF' : '#F9FBFD';
      ctx.fillRect(x0, headerTop, colW, height - headerTop);

      if (c > 0) {
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(Math.round(x0) + 0.5, headerTop + 2);
        ctx.lineTo(Math.round(x0) + 0.5, height - 4);
        ctx.stroke();
      }
    }

    // 2. Shared horizontal height guide lines across all 5 panels (visually verifies identical scaleY!)
    ctx.strokeStyle = '#EDF2F7';
    ctx.lineWidth = 1;
    for (var gy = 10; gy <= 20; gy += 10) {
      var yLine = Math.round(toY(gy)) + 0.5;
      ctx.beginPath();
      ctx.moveTo(0, yLine);
      ctx.lineTo(width, yLine);
      ctx.stroke();
    }

    // Shared ground line (y = 0) spanning continuously across all 5 panels
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(8, plotBottom + 0.5);
    ctx.lineTo(width - 8, plotBottom + 0.5);
    ctx.stroke();

    // Subtle ground elevation tick labels on far left
    if (!isNarrow) {
      ctx.fillStyle = '#94A3B8';
      ctx.font = '500 9.5px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('20m', 4, toY(20) - 6);
      ctx.fillText('10m', 4, toY(10) - 6);
      ctx.fillText('0m', 4, plotBottom - 6);
    }

    // 3. Draw each of the 5 motions inside its column
    for (var i = 0; i < count; i++) {
      var p = PRESETS[i];
      var colLeft = i * colW;
      var colCenter = colLeft + colW * 0.5;

      var rad = (p.theta * Math.PI) / 180;
      var vx = p.v0 <= 0.1 ? 0 : p.v0 * Math.cos(rad);
      var vy = p.v0 <= 0.1 ? 0 : p.v0 * Math.sin(rad);
      if (Math.abs(vx) < 1e-4) vx = 0;
      if (Math.abs(vy) < 1e-4) vy = 0;

      var isVert1D = Math.abs(vx) < 0.5;
      var isVertThrow = isVert1D && p.v0 > 0.2;
      var isFreeFall = p.v0 <= 0.2;
      var y0 = (isFreeFall || p.theta <= 0) ? COMPARE_ELEV_H : 0;

      // Launch x coordinate inside column
      var launchX = isVert1D
        ? colCenter - (isVertThrow ? (isNarrow ? 6 : 9) : 0)
        : colLeft + (isNarrow ? 10 : 18);
      var launchY = toY(y0);

      // Column header title
      ctx.fillStyle = '#16243D';
      ctx.font = '700 ' + (isNarrow ? '10px' : '12px') + ' "Noto Sans JP", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(isNarrow ? p.shortLabel : p.label, colCenter, headerTop + 4);

      if (!isNarrow) {
        ctx.fillStyle = '#64748B';
        ctx.font = '500 10px "Plus Jakarta Sans", "Noto Sans JP", sans-serif';
        ctx.fillText(p.sub, colCenter, headerTop + 19);
      }

      // Elevated launch ledge for horizontal, downward, free fall
      if (y0 > 0.1) {
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(launchX - (isNarrow ? 6 : 10), launchY);
        ctx.lineTo(launchX + (isNarrow ? 6 : 10), launchY);
        ctx.stroke();
      }

      // Faint parabolic/vertical trajectory path (0 -> COMPARE_DURATION)
      ctx.strokeStyle = 'rgba(100, 116, 139, 0.32)';
      ctx.lineWidth = 1.25;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      for (var s = 0; s <= 36; s++) {
        var ts = (s / 36) * COMPARE_DURATION;
        var sx = launchX + vx * ts * scaleX;
        var sy = toY(Math.max(0, y0 + vy * ts - 0.5 * G * ts * ts));
        if (s === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();

      // Faint blue zero-gravity inertial line (0 -> COMPARE_DURATION)
      if (!isFreeFall) {
        var endGx = launchX + vx * COMPARE_DURATION * scaleX;
        var endGy = toY(y0 + vy * COMPARE_DURATION);
        ctx.strokeStyle = 'rgba(37, 99, 235, 0.25)';
        ctx.lineWidth = 1.2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(launchX, launchY);
        ctx.lineTo(endGx, Math.max(plotTop + 2, endGy));
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Current ghost & actual ball coordinates at exact shared time clampedT
      var gx = launchX + vx * clampedT * scaleX;
      var gy = toY(y0 + vy * clampedT);
      var bx = gx;
      var by = toY(Math.max(0, y0 + vy * clampedT - dropMeters));

      // Offset ONLY red arrow to the right for vertical throws so blue + red never collide
      var redOff = isVertThrow ? (isNarrow ? 11 : 16) : 0;

      // Blue vector: v0 * t
      if (!isFreeFall && clampedT > 0.02) {
        var bDist = Math.hypot(gx - launchX, gy - launchY);
        if (bDist >= 5) {
          var bux = (gx - launchX) / bDist;
          var buy = (gy - launchY) / bDist;
          D.arrow(ctx, launchX, launchY, gx - bux * 4.5, gy - buy * 4.5, {
            color: '#2563EB',
            lineWidth: isNarrow ? 2.0 : 2.4,
            headLen: isNarrow ? 7 : 8.5,
            headWidth: isNarrow ? 4.5 : 5.5
          });
        }
      }

      // Horizontal dashed bridge for vertical throws (ghost -> offset red drop)
      if (isVertThrow && clampedT > 0.02) {
        ctx.strokeStyle = 'rgba(217, 72, 59, 0.78)';
        ctx.lineWidth = 1.1;
        ctx.setLineDash([2, 2]);
        ctx.beginPath();
        ctx.moveTo(gx + 4, gy);
        ctx.lineTo(gx + redOff, gy);
        ctx.moveTo(bx + 4, by);
        ctx.lineTo(bx + redOff, by);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Blue dashed zero-gravity ghost
      ctx.fillStyle = isFreeFall ? 'rgba(37, 99, 235, 0.16)' : 'rgba(147, 197, 253, 0.42)';
      ctx.strokeStyle = '#2563EB';
      ctx.lineWidth = isFreeFall ? 1.8 : 1.4;
      ctx.setLineDash([2.5, 2]);
      ctx.beginPath();
      ctx.arc(gx, gy, isFreeFall ? (isNarrow ? 5.2 : 6.2) : (isNarrow ? 4.2 : 5.0), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);

      if (isFreeFall && !isNarrow) {
        ctx.fillStyle = '#1D4ED8';
        ctx.font = '600 9.5px "Noto Sans JP", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText('静止 (v₀t=0)', gx, gy - 8);
      }

      // Red vertical free-fall arrow (IDENTICAL length across all 5 panels!)
      var rx = bx + redOff;
      var dropPx = by - gy;
      if (dropPx >= 4) {
        var rStartY = isVertThrow ? gy : gy + (isFreeFall ? 6.5 : 5.2);
        var rEndY = isVertThrow ? by : by - 5.5;
        if (rEndY - rStartY >= 4) {
          D.arrow(ctx, rx, rStartY, rx, rEndY, {
            color: '#D9483B',
            lineWidth: isNarrow ? 2.2 : 2.6,
            headLen: isNarrow ? 7 : 8.5,
            headWidth: isNarrow ? 4.8 : 5.8
          });

          // Crisp micro end-ticks highlighting identical red gauge length
          ctx.strokeStyle = 'rgba(217, 72, 59, 0.55)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(rx - 3.5, gy);
          ctx.lineTo(rx + 3.5, gy);
          ctx.stroke();
        }

        // Compact ½gt² label beside the red arrow on desktop
        if (!isNarrow && dropPx >= 26) {
          ctx.save();
          ctx.font = '600 10px "Plus Jakarta Sans", "Noto Sans JP", sans-serif';
          ctx.textBaseline = 'middle';
          ctx.lineJoin = 'round';
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
          ctx.lineWidth = 3;
          var putLeft = rx > colLeft + colW - 44;
          ctx.textAlign = putLeft ? 'right' : 'left';
          var rLblX = putLeft ? rx - 6 : rx + 6;
          var rLblY = (gy + by) * 0.5;
          ctx.strokeText('½gt²', rLblX, rLblY);
          ctx.fillStyle = '#C83226';
          ctx.fillText('½gt²', rLblX, rLblY);
          ctx.restore();
        }
      }

      // Actual dark-navy point mass
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(bx, by, isNarrow ? 5.2 : 6.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#16243D';
      ctx.beginPath();
      ctx.arc(bx, by, isNarrow ? 3.8 : 4.6, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  /**
   * Ball -> Point Mass morph.
   */
  function drawBallOrPointMass(ctx, vp, phys, p1) {
    var bx = vp.toX(phys.x);
    var by = vp.toY(phys.y);

    var morph = M.smoothstep(0.14, 0.84, p1);
    var radius = M.lerp(13.5, 5.5, morph);
    var baseballAlpha = 1 - M.smoothstep(0.16, 0.76, p1);
    var pointAlpha = M.smoothstep(0.24, 0.82, p1);

    ctx.save();

    if (baseballAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = baseballAlpha;

      ctx.shadowColor = 'rgba(15, 23, 42, 0.16)';
      ctx.shadowBlur = 5;
      ctx.shadowOffsetY = 2;

      var ballGrad = ctx.createRadialGradient(
        bx - radius * 0.34,
        by - radius * 0.34,
        radius * 0.12,
        bx,
        by,
        radius
      );
      ballGrad.addColorStop(0, '#FFFFFF');
      ballGrad.addColorStop(0.65, '#F3F1EA');
      ballGrad.addColorStop(1, '#CFCBC0');

      ctx.fillStyle = ballGrad;
      ctx.beginPath();
      ctx.arc(bx, by, radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = 'rgba(100, 116, 139, 0.45)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(bx, by, radius - 0.5, 0, Math.PI * 2);
      ctx.clip();

      ctx.translate(bx, by);
      ctx.rotate(phys.t * 4.2);
      ctx.strokeStyle = '#C93B32';
      ctx.lineWidth = 1.25;
      ctx.lineCap = 'round';

      ctx.beginPath();
      ctx.arc(-radius * 0.92, 0, radius * 0.98, -0.78, 0.78);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(radius * 0.92, 0, radius * 0.98, Math.PI - 0.78, Math.PI + 0.78);
      ctx.stroke();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
      ctx.beginPath();
      ctx.arc(-radius * 0.32, -radius * 0.34, radius * 0.18, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    if (pointAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = pointAlpha;

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(bx, by, radius + 2.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#16243D';
      ctx.beginPath();
      ctx.arc(bx, by, radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    ctx.restore();
  }

  /* -------------------------------------------------------------------------
   * Color-Linked Unified Equation Card (Stage 3 Overlay)
   * ------------------------------------------------------------------------- */
  function buildFormulaCardMarkup(compact) {
    return (
      '<div class="' + (compact ? 'flex flex-col gap-1' : 'rounded-xl bg-white/94 backdrop-blur-sm border border-slate-200/90 shadow-sm px-3 py-2') + '">' +
        '<div class="flex items-center justify-between gap-2">' +
          '<span data-role="motion-pill" class="text-[10.5px] font-bold px-2 py-0.5 rounded-md bg-navy-soft/10 text-navy-soft">斜方投射</span>' +
          '<span data-role="same-badge" class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-50 text-vermilion border border-red-200/80">どの運動も式は同じ！</span>' +
        '</div>' +
        '<div class="flex items-baseline flex-wrap gap-x-1 gap-y-0.5 mt-1 text-navy">' +
          '<span class="text-[11px] sm:text-xs font-semibold text-slate-500">位置</span>' +
          '<span class="math-var text-sm sm:text-[15px] font-semibold">r</span>' +
          '<span class="text-xs font-semibold text-slate-400">＝</span>' +
          '<span class="inline-flex flex-col items-center leading-tight">' +
            '<span class="text-cobalt font-bold text-sm sm:text-[15px]"><i class="math-var">v</i><span class="math-sub">0</span> <i class="math-var">t</i></span>' +
            '<span data-role="blue-sub" class="text-[9px] font-semibold text-cobalt/80">無重力で進む分</span>' +
          '</span>' +
          '<span class="text-xs font-semibold text-slate-400">＋</span>' +
          '<span class="inline-flex flex-col items-center leading-tight">' +
            '<span class="text-vermilion font-bold text-sm sm:text-[15px]">½ <i class="math-var">g t</i><sup class="text-[10px] font-sans">2</sup></span>' +
            '<span class="text-[9px] font-semibold text-vermilion/85">重力で落ちる分</span>' +
          '</span>' +
        '</div>' +
        '<div data-role="comp-eq" class="mt-1 pt-1 border-t border-slate-100 text-[10px] text-slate-500 font-medium flex flex-wrap gap-x-2.5 gap-y-0.5"></div>' +
      '</div>'
    );
  }

  function syncFormulaCard(container) {
    if (!container) return;
    var motionPill = container.querySelector('[data-role="motion-pill"]');
    var sameBadge = container.querySelector('[data-role="same-badge"]');
    var blueSub = container.querySelector('[data-role="blue-sub"]');
    var compEq = container.querySelector('[data-role="comp-eq"]');

    if (motionPill) {
      motionPill.textContent = derived.motion.name;
    }
    if (blueSub) {
      blueSub.textContent = derived.v0 <= 0.2 ? '無重力で進む分 (v₀=0)' : '無重力で進む分';
    }
    if (compEq) {
      var hPrefix = derived.y0 > 0.1 ? '<i class="math-var text-slate-600">h</i> ＋ ' : '';
      compEq.innerHTML =
        '<span><i class="math-var text-slate-700">x</i> = <span class="text-cobalt font-semibold"><i class="math-var">v</i><span class="math-sub">0</span> cos<i class="math-var">θ</i>·<i class="math-var">t</i></span></span>' +
        '<span><i class="math-var text-slate-700">y</i> = ' + hPrefix + '<span class="text-cobalt font-semibold"><i class="math-var">v</i><span class="math-sub">0</span> sin<i class="math-var">θ</i>·<i class="math-var">t</i></span> − <span class="text-vermilion font-semibold">½<i class="math-var">gt</i><sup>2</sup></span></span>';
    }

    if (sameBadge && derived.motion.id !== lastMotionId) {
      sameBadge.classList.remove('formula-pulse');
      // Force reflow so pulse restarts cleanly on motion change
      void sameBadge.offsetWidth;
      sameBadge.classList.add('formula-pulse');
    }
  }

  /* -------------------------------------------------------------------------
   * Parameter Control Panel (v0, theta + 5 Presets + Auto Motion Badge)
   * ------------------------------------------------------------------------- */
  function syncParamControlsUI() {
    if (!ui.v0Slider) return;

    ui.v0Slider.value = String(Math.round(params.v0));
    ui.v0Value.textContent = Math.round(params.v0) + ' m/s';

    var th = Math.round(params.thetaDeg);
    ui.thetaSlider.value = String(th);
    var thSign = th > 0 ? '+' : '';
    var thHint = th === 90 ? '（真上）' : th === 0 ? '（真横）' : th === -90 ? '（真下）' : '';
    ui.thetaValue.textContent = thSign + th + '°' + thHint;

    if (ui.thetaGroup) {
      ui.thetaGroup.style.opacity = params.v0 <= 0.2 ? '0.52' : '1';
    }

    if (ui.motionBadge) {
      ui.motionBadge.textContent = isCompareMode ? '5つ同時比較' : derived.motion.name;
    }

    if (ui.slidersRow) {
      ui.slidersRow.style.opacity = isCompareMode ? '0.45' : '1';
    }

    if (ui.compareBtn) {
      ui.compareBtn.setAttribute('aria-pressed', isCompareMode ? 'true' : 'false');
      if (isCompareMode) {
        ui.compareBtn.className =
          'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-vermilion text-white border border-vermilion shadow-2xs transition-all cursor-pointer';
      } else {
        ui.compareBtn.className =
          'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-red-50/80 hover:bg-red-100/80 text-vermilion border border-red-200/90 transition-all cursor-pointer';
      }
    }

    // Highlight active preset if parameters closely match (only in single-motion mode)
    ui.presetBtns.forEach(function (btn) {
      var pId = btn.dataset.presetId;
      var preset = null;
      for (var i = 0; i < PRESETS.length; i++) {
        if (PRESETS[i].id === pId) { preset = PRESETS[i]; break; }
      }
      var isMatch =
        !isCompareMode &&
        preset &&
        Math.abs(params.v0 - preset.v0) <= 0.5 &&
        (preset.v0 === 0 || Math.abs(params.thetaDeg - preset.theta) <= 1.5);

      btn.setAttribute('aria-pressed', isMatch ? 'true' : 'false');
      if (isMatch) {
        btn.className =
          'px-2.5 py-1 rounded-lg text-[11px] font-bold bg-cobalt text-white border border-cobalt shadow-2xs transition-all cursor-pointer';
      } else {
        btn.className =
          'px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-50 hover:bg-slate-100 text-slate-600 border border-slate-200 transition-all cursor-pointer';
      }
    });
  }

  function setCompareMode(enabled, opts) {
    opts = opts || {};
    var next = !!enabled;
    if (isCompareMode === next) return;

    var prevDuration = unitDef.duration;
    isCompareMode = next;
    recomputeDerived();
    syncParamControlsUI();

    if (coreApi && typeof coreApi.refreshUnit === 'function') {
      var coreState = typeof coreApi.getState === 'function' ? coreApi.getState() : { isPlaying: true };
      var timeMode = opts.timeMode || (coreState.isPlaying ? 'reset' : 'keypoint');
      coreApi.refreshUnit({
        prevDuration: prevDuration,
        timeMode: timeMode
      });
    }
  }

  function applyParams(newV0, newTheta, timeMode) {
    var prevDuration = unitDef.duration;
    if (isCompareMode) {
      isCompareMode = false;
    }
    params.v0 = M.clamp(newV0, 0, 24);
    params.thetaDeg = M.clamp(newTheta, -90, 90);
    recomputeDerived();
    syncParamControlsUI();

    if (coreApi && typeof coreApi.refreshUnit === 'function') {
      coreApi.refreshUnit({
        prevDuration: prevDuration,
        timeMode: timeMode || 'preserveRatio'
      });
    }

    lastMotionId = derived.motion.id;
  }

  function animateToPreset(preset) {
    if (presetAnimId !== null) {
      cancelAnimationFrame(presetAnimId);
      presetAnimId = null;
    }

    if (isCompareMode) {
      isCompareMode = false;
    }

    var startV0 = params.v0;
    var startTheta = params.thetaDeg;
    var startTs = performance.now();
    var durationMs = 240;

    var coreState = coreApi && typeof coreApi.getState === 'function' ? coreApi.getState() : { isPlaying: true };
    var targetTimeMode = coreState.isPlaying ? 'reset' : 'keypoint';

    function step(ts) {
      var u = M.clamp((ts - startTs) / durationMs, 0, 1);
      var eased = 1 - Math.pow(1 - u, 3);
      var curV0 = M.lerp(startV0, preset.v0, eased);
      var curTheta = M.lerp(startTheta, preset.theta, eased);

      if (u >= 1) {
        presetAnimId = null;
        applyParams(preset.v0, preset.theta, targetTimeMode);
      } else {
        applyParams(curV0, curTheta, targetTimeMode === 'keypoint' ? 'keypoint' : 'preserveRatio');
        presetAnimId = requestAnimationFrame(step);
      }
    }

    presetAnimId = requestAnimationFrame(step);
  }

  /* -------------------------------------------------------------------------
   * Unit Definition & Registration
   * ------------------------------------------------------------------------- */
  var unitDef = {
    id: '1-6',
    code: '1-6',
    chapter: 1,
    order: 6,
    aliases: ['projectile'],
    title: '落体の運動・斜方投射',
    subtitle: '放物運動・落体運動の完全統一',
    status: 'available',
    paramToggleLabel: 'v₀・θ 操作',

    perspectives: [
      {
        id: 'student',
        value: 0,
        percentLabel: '0%',
        label: '生徒の目',
        shortLabel: '生徒の目',
        sublabel: '日常の世界',
        badgeText: '日常の読み方',
        tone: 'student'
      },
      {
        id: 'decompose',
        value: 1,
        percentLabel: '100%',
        label: '物理の先生の目①',
        shortLabel: '先生の目①',
        sublabel: '縦と横に分解',
        badgeText: '物理の読み方①（成分分解）',
        tone: 'teacher1'
      },
      {
        id: 'inertia-fall',
        value: 2,
        percentLabel: '200%',
        label: '物理の先生の目②',
        shortLabel: '先生の目②',
        sublabel: '無重力＋落下',
        badgeText: '物理の読み方②（無重力＋落下）',
        tone: 'teacher2'
      }
    ],

    problem: [
      { text: '地上から、', role: 'plain' },
      { text: '空気抵抗を無視して', role: 'premise', tag: '真空・減速なし' },
      { text: '、', role: 'plain' },
      { text: '小球を', role: 'premise', tag: '大きさゼロの点（質点）' },
      {
        html: '初速度 <i class="math-var">v</i><span class="math-sub">0</span>、仰角 <i class="math-var">θ</i>',
        role: 'quantity',
        tagHtml: '横(<i class="math-var">v</i><span class="math-sub">x</span>)と縦(<i class="math-var">v</i><span class="math-sub">y</span>)に分解',
        tag2Html: '斜め等速 ＋ 真下に落下'
      },
      { text: ' で斜め上方に投げ上げた。', role: 'plain' }
    ],

    getProblemNote: function (lens) {
      var alpha = M.smoothstep(1.30, 1.85, lens);
      if (alpha <= 0.02) return null;
      return {
        text: '本質：無重力なら斜めに等速直線運動 ＋ 重力で真下に自由落下',
        alpha: alpha
      };
    },

    duration: 2.89,
    defaultTime: 0,
    keyPoints: [],

    shouldAutoOpenParamPanel: function (lens) {
      return lens >= 1.35;
    },

    getOverlayAlpha: function (lens) {
      // Hide floating top-right formula card in 5-panel compare mode so column 5 (自由落下) is 100% unobstructed
      if (isCompareMode && lens >= 1.35) return 0;
      return M.smoothstep(1.25, 1.85, lens);
    },

    mountOverlay: function (slots) {
      if (slots.desktop) {
        slots.desktop.innerHTML = buildFormulaCardMarkup(false);
        ui.desktopCard = slots.desktop;
      }
      if (slots.mobile) {
        slots.mobile.innerHTML = buildFormulaCardMarkup(true);
        ui.mobileCard = slots.mobile;
      }
      syncFormulaCard(ui.desktopCard);
      syncFormulaCard(ui.mobileCard);
      lastMotionId = derived.motion.id;
    },

    updateOverlay: function (slots, physState, lens) {
      if (lens < 1.2 || isCompareMode) return;
      syncFormulaCard(slots.desktop);
      syncFormulaCard(slots.mobile);
      lastMotionId = derived.motion.id;
    },

    mountParamPanel: function (container, api) {
      coreApi = api;
      container.innerHTML =
        '<div class="flex flex-col gap-2">' +
          '<div class="flex items-center justify-between gap-2 flex-wrap">' +
            '<div class="flex items-center gap-1.5 flex-wrap" data-role="preset-row">' +
              '<span class="text-[10.5px] font-semibold text-slate-400 mr-0.5">5つの運動：</span>' +
            '</div>' +
            '<div class="flex items-center gap-1.5 flex-wrap">' +
              '<button type="button" data-role="compare-btn" aria-pressed="false">' +
                '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
                  '<rect x="2.5" y="4" width="3" height="12" rx="0.8" />' +
                  '<rect x="8.5" y="4" width="3" height="12" rx="0.8" />' +
                  '<rect x="14.5" y="4" width="3" height="12" rx="0.8" />' +
                '</svg>' +
                '<span>5つを並べて比較</span>' +
              '</button>' +
              '<div class="flex items-center gap-1 shrink-0">' +
                '<span class="text-[10.5px] font-medium text-slate-400 hidden sm:inline">現在</span>' +
                '<span data-role="motion-badge" class="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-navy-soft text-white">斜方投射</span>' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div data-role="sliders-row" class="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-5 pt-0.5 transition-opacity">' +
            '<label class="flex items-center gap-2.5">' +
              '<span class="text-[11px] font-semibold text-cobalt shrink-0 min-w-[64px]">初速度 <i class="math-var">v</i><span class="math-sub">0</span></span>' +
              '<input type="range" data-role="v0-slider" min="0" max="24" step="1" value="20" class="param-range flex-1" aria-label="初速度 v0">' +
              '<span data-role="v0-val" class="font-display text-[11px] font-bold tabular-nums text-navy min-w-[48px] text-right">20 m/s</span>' +
            '</label>' +
            '<label data-role="theta-group" class="flex items-center gap-2.5 transition-opacity">' +
              '<span class="text-[11px] font-semibold text-cobalt shrink-0 min-w-[64px]">角度 <i class="math-var">θ</i></span>' +
              '<input type="range" data-role="theta-slider" min="-90" max="90" step="1" value="45" class="param-range flex-1" aria-label="発射角度 θ">' +
              '<span data-role="theta-val" class="font-display text-[11px] font-bold tabular-nums text-navy min-w-[74px] text-right">+45°</span>' +
            '</label>' +
          '</div>' +
        '</div>';

      var presetRow = container.querySelector('[data-role="preset-row"]');
      ui.presetBtns = [];
      PRESETS.forEach(function (preset) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.dataset.presetId = preset.id;
        btn.textContent = preset.label;
        btn.addEventListener('click', function () {
          animateToPreset(preset);
        });
        presetRow.appendChild(btn);
        ui.presetBtns.push(btn);
      });

      ui.compareBtn = container.querySelector('[data-role="compare-btn"]');
      ui.slidersRow = container.querySelector('[data-role="sliders-row"]');
      ui.v0Slider = container.querySelector('[data-role="v0-slider"]');
      ui.v0Value = container.querySelector('[data-role="v0-val"]');
      ui.thetaSlider = container.querySelector('[data-role="theta-slider"]');
      ui.thetaValue = container.querySelector('[data-role="theta-val"]');
      ui.thetaGroup = container.querySelector('[data-role="theta-group"]');
      ui.motionBadge = container.querySelector('[data-role="motion-badge"]');

      ui.compareBtn.addEventListener('click', function () {
        // Ensure we are in Teacher's Eye 2 (200%) if user clicks compare from another stage
        if (!isCompareMode && Sagredo.getState().lens < 1.7) {
          Sagredo.setLens(2);
        }
        setCompareMode(!isCompareMode);
      });

      ui.v0Slider.addEventListener('input', function () {
        if (presetAnimId !== null) {
          cancelAnimationFrame(presetAnimId);
          presetAnimId = null;
        }
        applyParams(parseFloat(ui.v0Slider.value), params.thetaDeg, 'preserveRatio');
      });

      ui.thetaSlider.addEventListener('input', function () {
        if (presetAnimId !== null) {
          cancelAnimationFrame(presetAnimId);
          presetAnimId = null;
        }
        applyParams(params.v0, parseFloat(ui.thetaSlider.value), 'preserveRatio');
      });

      syncParamControlsUI();
    },

    updateParamPanel: function (container, lens) {
      // Automatically exit 5-panel compare mode when returning to Stage 0 or Stage 1
      if (isCompareMode && lens < 1.35) {
        setCompareMode(false, { timeMode: 'preserveRatio' });
        return;
      }
      syncParamControlsUI();
    },

    getLegend: function () {
      return {
        key: 'stage1',
        items: [
          { color: '#D9483B', html: '重力 <i class="math-var">mg</i>（常に一定）' },
          { color: '#2563EB', html: '水平速度 <i class="math-var">v</i><span class="math-sub">x</span>（常に一定）' },
          { color: '#0284C7', html: '鉛直速度 <i class="math-var">v</i><span class="math-sub">y</span>（最高点で 0）' }
        ]
      };
    },

    onDeactivate: function () {
      if (presetAnimId !== null) {
        cancelAnimationFrame(presetAnimId);
        presetAnimId = null;
      }
    },

    computeState: computeState,

    getViewport: getViewport,

    timeFromCanvasPoint: function (cx, cy, width, height, lens) {
      if (isCompareMode && lens >= 1.35) {
        return M.clamp((cx / Math.max(1, width)) * COMPARE_DURATION, 0, COMPARE_DURATION);
      }

      var vp = getViewport(width, height, lens);
      if (!derived.isVertical1D && derived.vx0 > 0.8) {
        var worldX = (cx - vp.originX) / vp.scale;
        var t = M.clamp(worldX / derived.vx0, 0, derived.tTotal);
        if (derived.hasApex && Math.abs(t - derived.tApex) < 0.03) {
          t = derived.tApex;
        }
        return t;
      }

      // 1D vertical motions: map pointer height cleanly to nearest point in time
      var bestT = 0;
      var bestDist = Infinity;
      var samples = 72;
      var preferDescending = cx > vp.originX + 4;
      for (var i = 0; i <= samples; i++) {
        var candT = (i / samples) * derived.tTotal;
        var st = computeState(candT);
        var py = vp.toY(st.y);
        var d = Math.abs(cy - py);
        if (derived.hasApex) {
          var isDesc = candT > derived.tApex;
          if (isDesc !== preferDescending) d += 12;
        }
        if (d < bestDist) {
          bestDist = d;
          bestT = candT;
        }
      }
      if (derived.hasApex && Math.abs(bestT - derived.tApex) < 0.04) {
        bestT = derived.tApex;
      }
      return bestT;
    },

    getCaption: function (phys, lens, activeKeyPointId) {
      if (isCompareMode && lens >= 1.35) {
        var dropM = (0.5 * G * phys.t * phys.t).toFixed(2);
        return {
          tone: 'teacher2',
          text: 'どの運動も、無重力ゴースト（青）から同じ長さの赤い矢印（½gt²）で落ちているだけ',
          html: 'どの運動も、<span class="text-cobalt">無重力ゴースト（青）</span>から同じ長さの<span class="text-vermilion">赤い矢印（½<i class="math-var">gt</i><sup>2</sup> = ' + dropM + ' m）</span>で落ちているだけ'
        };
      }

      if (activeKeyPointId === 'apex' || phys.isAtApex) {
        if (lens < 0.3) {
          return {
            tone: 'student',
            text: '最高点：投げた勢いが消え、一瞬なにも働いていないように見える'
          };
        }
        if (lens >= 0.7 && lens <= 1.3) {
          return {
            tone: 'teacher',
            text: '最高点',
            html: derived.isVertical1D
              ? '最高点：<i class="math-var">v</i><span class="math-sub">y</span> = 0 でも、下向きの重力 <i class="math-var text-vermilion">mg</i> は働き続けている'
              : '最高点：<i class="math-var">v</i><span class="math-sub">y</span> = 0 でも、横向きの速度 <i class="math-var text-cobalt">v</i><span class="math-sub text-cobalt">x</span> と下向きの重力 <i class="math-var text-vermilion">mg</i> は残っている'
          };
        }
        if (lens >= 1.7) {
          return {
            tone: 'teacher2',
            text: '最高点',
            html: '最高点：<span class="text-cobalt"><i class="math-var">v</i><span class="math-sub">0</span> <i class="math-var">t</i></span> で進んだ先から <span class="text-vermilion">½<i class="math-var">gt</i><sup>2</sup></span> だけ真下に落ちた点が頂点'
          };
        }
        return {
          tone: 'neutral',
          text: '最高点で視点を切り替え中…'
        };
      }

      if (activeKeyPointId === 'mid' || phys.isAtMid) {
        if (lens >= 1.7) {
          return {
            tone: 'teacher2',
            text: '統一視点',
            html: derived.v0 <= 0.2
              ? '自由落下：<span class="text-cobalt">無重力ゴースト（v₀t = 0）</span>から <span class="text-vermilion">½<i class="math-var">gt</i><sup>2</sup></span> だけ真下に落ち続けている'
              : derived.motion.name + '：<span class="text-cobalt"><i class="math-var">v</i><span class="math-sub">0</span> <i class="math-var">t</i></span> と <span class="text-vermilion">½<i class="math-var">gt</i><sup>2</sup></span> の和で必ず現在位置が決まる'
          };
        }
      }

      return null;
    },

    render: function (ctx, width, height, phys, lens) {
      // 5-panel synchronized comparison view in Teacher's Eye 2
      if (isCompareMode && lens >= 1.35) {
        drawCompareAllFive(ctx, width, height, phys.t);
        return;
      }

      var p1 = M.clamp(lens, 0, 1);
      var p2 = M.clamp(lens - 1, 0, 1);
      var vp = getViewport(width, height, lens);

      var everydayAlpha = 1 - M.smoothstep(0.06, 0.72, p1);
      var gridAlpha = M.smoothstep(0.18, 0.82, p1);
      var impetusAlpha = 1 - M.smoothstep(0.14, 0.62, p1);

      var stage1Exit = 1 - M.smoothstep(0.05, 0.65, p2);
      var shadowAlpha = M.smoothstep(0.42, 0.92, p1) * stage1Exit;
      var vectorAlpha = M.smoothstep(0.42, 0.92, p1) * stage1Exit;

      var inertiaFallAlpha = M.smoothstep(0.22, 0.85, p2);

      // 1. Everyday sky, elevated platform & ground
      drawEverydayBackground(ctx, vp, phys, everydayAlpha);

      // 2. Scientific coordinate grid, axes & technical ledge
      drawGridAndAxes(ctx, vp, gridAlpha);

      // 3. Trajectory curve
      drawTrajectory(ctx, vp, phys, p1);

      // 4. Stage 1: Orthogonal shadows
      drawOrthogonalShadows(ctx, vp, phys, shadowAlpha);

      // 5. Stage 0: Naive impetus aura
      drawImpetusAura(ctx, vp, phys, impetusAlpha);

      // 6. Stage 1: Force (mg) & decomposed Velocity (vx, vy) vectors
      drawPhysicsVectors(ctx, vp, phys, vectorAlpha);

      // 7. Stage 2: Color-linked Blue v0*t + Red ½gt² Unification vectors
      drawInertiaAndFreeFall(ctx, vp, phys, inertiaFallAlpha);

      // 8. Baseball morphing seamlessly into point mass
      drawBallOrPointMass(ctx, vp, phys, p1);
    }
  };

  // Initialize derived kinematics before registering
  recomputeDerived();
  Sagredo.registerUnit(unitDef);


  Sagredo.registerUnit({
    id: 'action-reaction',
    order: 3,
    title: '作用・反作用',
    subtitle: '2物体間にはたらく力の対',
    status: 'coming_soon'
  });
})(window.Sagredo);
