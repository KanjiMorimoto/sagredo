/**
 * Unit 1-4: 負の加速度（Negative Acceleration on a Smooth Inclined Plane）
 * 生徒の目（0%）：「上り（減速）」「最高点（一瞬停止→加速度も0？）」「下り（加速）」が別々の3つの運動に見える
 * 物理の先生の目（100%）：斜面上向きを正(+)にとると、上り・最高点(v=0)・下りのすべてを通じて
 *   斜面下向きの一定の負の加速度 a (< 0) が1ミリも変わらずはたらき続け、v-t グラフは1本の右下がりの直線になる
 */
(function (Sagredo) {
  'use strict';
  if (!Sagredo) return;

  var M = Sagredo.math;
  var D = Sagredo.draw;

  var T_TOTAL = 4.0;
  var PRESETS = [
    { id: 'standard', label: '標準の斜面 (v₀=+8, a=-4)',   v0: 8,  a: -4 },
    { id: 'steep',    label: '急な斜面 (v₀=+10, a=-5)',    v0: 10, a: -5 },
    { id: 'gentle',   label: 'ゆるやかな斜面 (v₀=+6, a=-2)', v0: 6,  a: -2 },
    { id: 'drop',     label: '静かに離す (v₀=0, a=-4)',    v0: 0,  a: -4 }
  ];

  var params = { v0: 8, a: -4 };
  var coreApi = null;
  var ui = { v0Slider: null, v0Val: null, aSlider: null, aVal: null, presetBtns: [] };

  function getTurnTime() {
    if (params.a < 0 && params.v0 > 0) {
      var tt = -params.v0 / params.a;
      if (tt > 0.1 && tt < T_TOTAL - 0.1) return tt;
    }
    return null;
  }

  function updateKeyPoints() {
    var tt = getTurnTime();
    if (tt !== null) {
      unitDef.keyPoints = [{ id: 'vzero', label: '最高点（v = 0）で止める', time: tt }];
    } else {
      unitDef.keyPoints = [{ id: 'mid', label: 't = 2.0 s で止める', time: 2.0 }];
    }
  }

  function computeState(t) {
    var ct = M.clamp(t, 0, T_TOTAL);
    var v = params.v0 + params.a * ct;
    var s = params.v0 * ct + 0.5 * params.a * ct * ct;
    var tt = getTurnTime();
    return {
      t: ct,
      s: s,
      v: Math.abs(v) < 1e-4 ? 0 : v,
      a: params.a,
      turnTime: tt,
      isAtVZero: tt !== null && Math.abs(ct - tt) < 0.045
    };
  }

  function getSlopeGeometry(width, height) {
    var isNarrow = width < 560;
    var rampDeg = 12 + Math.abs(params.a) * 2.6; // Steeper visual ramp for larger |a| (= g sinθ)
    var targetRad = (rampDeg * Math.PI) / 180;

    var leftPad = isNarrow ? 26 : 38;
    var rightLimit = isNarrow ? width - 26 : width * 0.61;
    var rampW = Math.max(150, rightLimit - leftPad);
    var floorY = height * (isNarrow ? 0.78 : 0.80);
    var maxRampH = height * (isNarrow ? 0.34 : 0.38);
    var rampH = Math.min(maxRampH, rampW * Math.tan(targetRad));

    var x0 = leftPad;
    var y0 = floorY;
    var x1 = leftPad + rampW;
    var y1 = floorY - rampH;

    var dx = x1 - x0;
    var dy = y1 - y0; // negative (upward)
    var rampLen = Math.hypot(dx, dy);
    var tx = dx / rampLen;   // unit tangent up-slope (+)
    var ty = dy / rampLen;
    var nx = ty;             // unit outward normal (perpendicular up-left from ramp surface): (-sin, -cos)
    var ny = -tx;

    // Fit full trajectory [minS, maxS] neatly along [0.12*rampLen, 0.88*rampLen]
    var minS = 0, maxS = 0;
    for (var i = 0; i <= 40; i++) {
      var st = computeState((i / 40) * T_TOTAL);
      if (st.s < minS) minS = st.s;
      if (st.s > maxS) maxS = st.s;
    }
    var spanS = Math.max(4, maxS - minS);
    var usableStart = rampLen * 0.13;
    var usableLen = rampLen * 0.74;

    var sToAlong = function (sVal) {
      return usableStart + ((sVal - minS) / spanS) * usableLen;
    };
    var sToPoint = function (sVal, normalOffset) {
      var along = sToAlong(sVal);
      var off = normalOffset || 0;
      return {
        x: x0 + tx * along + nx * off,
        y: y0 + ty * along + ny * off
      };
    };

    return {
      isNarrow: isNarrow,
      x0: x0, y0: y0,
      x1: x1, y1: y1,
      floorY: floorY,
      rampLen: rampLen,
      tx: tx, ty: ty,
      nx: nx, ny: ny,
      rightLimit: rightLimit,
      sToPoint: sToPoint
    };
  }

  function drawRollingSphere(ctx, x, y, r, rotAngle, alpha) {
    if (alpha <= 0.01) return;
    ctx.save();
    ctx.globalAlpha *= alpha;

    // Metallic/ceramic sphere shading
    var grad = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.12, x, y, r);
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(0.35, '#93B4D8');
    grad.addColorStop(0.85, '#3B6BA5');
    grad.addColorStop(1, '#1D3557');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#1D3557';
    ctx.lineWidth = 1.3;
    ctx.stroke();

    // Subtle rolling indicator stripe so stop & reversal at apex is visually tactile
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotAngle);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-r * 0.62, 0);
    ctx.lineTo(r * 0.62, 0);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.beginPath();
    ctx.arc(r * 0.38, 0, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }

  function render(ctx, width, height, phys, lens) {
    var g = getSlopeGeometry(width, height);
    var everydayAlpha = 1 - M.smoothstep(0.08, 0.72, lens);
    var teacherAlpha = M.smoothstep(0.22, 0.85, lens);

    var ballR = g.isNarrow ? 9.5 : 11.5;
    var ballPos = g.sToPoint(phys.s, ballR);
    var surfPos = g.sToPoint(phys.s, 0);

    // 1. Everyday Backdrop & Smooth Wooden/Lab Inclined Ramp (0%)
    if (everydayAlpha > 0.005) {
      ctx.save();
      ctx.globalAlpha = everydayAlpha;

      var sky = ctx.createLinearGradient(0, 0, 0, g.floorY);
      sky.addColorStop(0, '#EFF6FC');
      sky.addColorStop(1, '#FAFBFD');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, g.floorY);

      // Floor base
      ctx.fillStyle = '#E8EDF3';
      ctx.fillRect(0, g.floorY, width, height - g.floorY);
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, g.floorY);
      ctx.lineTo(width, g.floorY);
      ctx.stroke();

      // Solid inclined ramp wedge
      var rampGrad = ctx.createLinearGradient(g.x0, g.y1, g.x1, g.y0);
      rampGrad.addColorStop(0, '#E8DFD1');
      rampGrad.addColorStop(1, '#D7C8B3');
      ctx.fillStyle = rampGrad;
      ctx.beginPath();
      ctx.moveTo(g.x0, g.y0);
      ctx.lineTo(g.x1, g.y1);
      ctx.lineTo(g.x1, g.y0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#9C8A74';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Smooth polished track highlight on top of ramp
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(g.x0 + g.tx * 6, g.y0 + g.ty * 6);
      ctx.lineTo(g.x1 - g.tx * 4, g.y1 - g.ty * 4);
      ctx.stroke();

      // Student's Eye: 3 seemingly separate states (climbing / stopped at apex / sliding down)
      var speedAbs = Math.abs(phys.v);
      var stateMsg;
      if (phys.isAtVZero || speedAbs <= 0.32) {
        stateMsg = '最高点で一瞬止まった！（止まったから加速度も 0 に見える？）';
      } else if (phys.v > 0) {
        stateMsg = '上り：減速中（速さ ' + speedAbs.toFixed(1) + ' m/s → だんだん遅くなる）';
      } else {
        stateMsg = '下り：下向きに加速中（速さ ' + speedAbs.toFixed(1) + ' m/s → 別の運動に見える）';
      }

      D.pillLabel(ctx, stateMsg, width * 0.5, Math.min(height - 22, g.floorY + 26), {
        bg: 'rgba(255, 251, 235, 0.95)',
        border: '#F59E0B',
        color: '#B45309',
        size: g.isNarrow ? 10 : 11.5
      });

      // Near-ball perception hint
      var hintPos = g.sToPoint(phys.s, ballR + 26);
      if (phys.isAtVZero || speedAbs <= 0.32) {
        D.pillLabel(ctx, '一瞬停止… 加速度も 0？', M.clamp(hintPos.x, 82, width - 82), Math.max(46, hintPos.y), {
          bg: 'rgba(254, 243, 199, 0.96)',
          border: '#D97706',
          color: '#92400E',
          size: 10.5
        });
      }

      ctx.restore();
    }

    // 2. Teacher's Eye: Tilted Coordinate Axis (+), Strobe Marks, Separated v & Constant a, Synced v-t Graph
    if (teacherAlpha > 0.005) {
      ctx.save();
      ctx.globalAlpha = teacherAlpha;

      // Clean geometric ramp outline
      ctx.fillStyle = 'rgba(241, 245, 249, 0.72)';
      ctx.beginPath();
      ctx.moveTo(g.x0, g.y0);
      ctx.lineTo(g.x1, g.y1);
      ctx.lineTo(g.x1, g.y0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Tilted positive x-axis parallel to slope (斜面上向きを正 +)
      var axOff = -14; // slightly inside ramp below surface so vectors above stay super clean
      D.arrow(
        ctx,
        g.x0 + g.tx * 8 + g.nx * axOff,
        g.y0 + g.ty * 8 + g.ny * axOff,
        g.x1 + g.tx * 8 + g.nx * axOff,
        g.y1 + g.ty * 8 + g.ny * axOff,
        { color: '#334155', lineWidth: 1.7, headLen: 8, headWidth: 5.5 }
      );
      D.pillLabel(
        ctx,
        '斜面上向きを正 (+)',
        Math.min(g.rightLimit - 48, g.x1 - g.tx * 34 + g.nx * (axOff - 16)),
        g.y1 - g.ty * 34 + g.ny * (axOff - 16),
        { bg: 'rgba(255,255,255,0.92)', border: '#CBD5E1', color: '#334155', size: 9.5, padX: 6, padY: 2.5 }
      );

      // Equal-time strobe dots along slope every 0.5 s
      for (var ts = 0; ts <= phys.t + 0.001; ts += 0.5) {
        var sp = computeState(ts);
        var pt = g.sToPoint(sp.s, 0);
        ctx.fillStyle = 'rgba(37, 99, 235, 0.38)';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Apex tick mark on slope when turnTime exists
      if (phys.turnTime !== null) {
        var peakS = computeState(phys.turnTime).s;
        var pk0 = g.sToPoint(peakS, -7);
        var pk1 = g.sToPoint(peakS, 7);
        ctx.strokeStyle = '#D9483B';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(pk0.x, pk0.y);
        ctx.lineTo(pk1.x, pk1.y);
        ctx.stroke();

        var pkLbl = g.sToPoint(peakS, -20);
        ctx.fillStyle = '#C83226';
        ctx.font = '600 9.5px "Noto Sans JP", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('最高点', pkLbl.x, pkLbl.y);
      }

      // --- Separated Vectors along Slope (NEVER overlapping!) ---
      // (A) Velocity Vector v(t) (Cobalt Blue) at normal offset dV above slope
      var dV = g.isNarrow ? 22 : 26;
      var vOrigin = g.sToPoint(phys.s, dV);
      var vScale = g.isNarrow ? 4.4 : 5.4;
      var vLen = phys.v * vScale; // signed: >0 up-slope, <0 down-slope

      // Small cobalt anchor dot for v
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(vOrigin.x, vOrigin.y, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2563EB';
      ctx.beginPath();
      ctx.arc(vOrigin.x, vOrigin.y, 2.4, 0, Math.PI * 2);
      ctx.fill();

      if (Math.abs(vLen) >= 3) {
        var vx2 = vOrigin.x + g.tx * vLen;
        var vy2 = vOrigin.y + g.ty * vLen;
        D.arrow(ctx, vOrigin.x, vOrigin.y, vx2, vy2, {
          color: '#2563EB',
          lineWidth: 2.7,
          headLen: 9,
          headWidth: 5.8
        });
        var vLblX = vx2 + g.tx * (vLen > 0 ? 10 : -10) + g.nx * 6;
        var vLblY = vy2 + g.ty * (vLen > 0 ? 10 : -10) + g.ny * 6;
        vLblX = M.clamp(vLblX, 46, g.rightLimit - 42);
        D.mathLabel(ctx, 'v', '', vLblX, vLblY, {
          color: '#1D4ED8',
          size: 12.5,
          align: 'center',
          suffix: ' = ' + (phys.v > 0 ? '+' : '') + phys.v.toFixed(1)
        });
      } else {
        D.pillLabel(
          ctx,
          'v = 0 m/s（一瞬停止）',
          M.clamp(vOrigin.x + g.nx * 4, 72, g.rightLimit - 62),
          vOrigin.y - 2,
          { bg: 'rgba(239, 246, 255, 0.96)', border: '#93C5FD', color: '#1D4ED8', size: 10.5, padX: 7, padY: 3 }
        );
      }

      // (B) Constant Negative Acceleration Vector a (< 0, Vermilion Red) at higher normal offset dA
      //     Always points down-left along slope with 100% constant length, even at v = 0!
      var dA = g.isNarrow ? 50 : 58;
      var aOrigin = g.sToPoint(phys.s, dA);
      var aLen = Math.abs(phys.a) * (g.isNarrow ? 9.2 : 11.2); // positive magnitude; direction is -tangent (down-slope)
      var ax2 = aOrigin.x - g.tx * aLen;
      var ay2 = aOrigin.y - g.ty * aLen;

      // Subtle emphasis halo when stopped at apex to highlight a ≠ 0!
      if (phys.isAtVZero) {
        ctx.save();
        ctx.strokeStyle = 'rgba(217, 72, 59, 0.28)';
        ctx.lineWidth = 10;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(aOrigin.x, aOrigin.y);
        ctx.lineTo(ax2, ay2);
        ctx.stroke();
        ctx.restore();
      }

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(aOrigin.x, aOrigin.y, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#D9483B';
      ctx.beginPath();
      ctx.arc(aOrigin.x, aOrigin.y, 2.4, 0, Math.PI * 2);
      ctx.fill();

      D.arrow(ctx, aOrigin.x, aOrigin.y, ax2, ay2, {
        color: '#D9483B',
        lineWidth: 2.9,
        headLen: 9.5,
        headWidth: 6.2
      });

      var aMidX = (aOrigin.x + ax2) * 0.5 + g.nx * 16;
      var aMidY = (aOrigin.y + ay2) * 0.5 + g.ny * 16;
      aMidX = M.clamp(aMidX, 82, g.rightLimit - 72);
      aMidY = Math.max(54, aMidY);
      D.mathLabel(ctx, 'a', '', aMidX, aMidY, {
        color: '#C83226',
        size: 12.5,
        align: 'center',
        suffix: ' = ' + phys.a.toFixed(1) + ' m/s²' + (phys.isAtVZero ? '（止まっても一定！）' : '（一定）')
      });

      // Bottom summary note in Teacher's Eye
      var phaseNote = phys.isAtVZero
        ? '最高点 (v = 0) でも、斜面下向きの負の加速度 a は消えない！'
        : phys.v > 0
          ? '正の向き (+) に進みながら負の加速度 a (< 0) → 減速中'
          : '負の向き (−) に進みながら負の加速度 a (< 0) → 下向きに加速中';
      D.pillLabel(
        ctx,
        phaseNote,
        g.isNarrow ? width * 0.5 : (g.x0 + g.x1) * 0.5,
        Math.min(height - 20, g.floorY + 26),
        { bg: 'rgba(254, 242, 242, 0.94)', border: '#FCA5A5', color: '#B91C1C', size: g.isNarrow ? 9.8 : 10.8 }
      );

      // --- Synchronized v-t Graph (Desktop Right Panel) ---
      if (!g.isNarrow) {
        var gLeft = width * 0.67;
        var gRight = width - 22;
        var gTop = 44;
        var gBot = height - 34;
        var gW = gRight - gLeft;
        var gH = gBot - gTop;

        ctx.fillStyle = 'rgba(248, 250, 252, 0.94)';
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 1;
        D.roundRect(ctx, gLeft - 14, gTop - 16, gW + 24, gH + 34, 8);
        ctx.fill();
        ctx.stroke();

        var vEnd = params.v0 + params.a * T_TOTAL;
        var vMax = Math.max(12, params.v0 + 3);
        var vMin = Math.min(-12, vEnd - 3);
        var toGt = function (tt) { return gLeft + (tt / T_TOTAL) * gW; };
        var toGv = function (vv) { return gBot - ((vv - vMin) / (vMax - vMin)) * gH; };
        var zeroY = toGv(0);

        // Axes
        D.arrow(ctx, gLeft, zeroY, gRight + 4, zeroY, { color: '#64748B', lineWidth: 1.2, headLen: 6, headWidth: 4 });
        D.arrow(ctx, gLeft, gBot + 4, gLeft, gTop - 6, { color: '#64748B', lineWidth: 1.2, headLen: 6, headWidth: 4 });
        D.mathLabel(ctx, 't', '', gRight + 2, zeroY + 11, { color: '#64748B', size: 11, align: 'right' });
        D.mathLabel(ctx, 'v', '', gLeft - 4, gTop - 6, { color: '#1D4ED8', size: 11.5, align: 'right' });

        // Positive / Negative region hints
        ctx.fillStyle = 'rgba(37, 99, 235, 0.55)';
        ctx.font = '600 9px "Noto Sans JP", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('上り (+)', gLeft + 4, gTop + 8);
        ctx.fillStyle = 'rgba(100, 116, 139, 0.72)';
        ctx.fillText('下り (−)', gLeft + 4, gBot - 4);

        // Full straight v-t line (unbroken across v = 0!)
        ctx.strokeStyle = 'rgba(37, 99, 235, 0.32)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(toGt(0), toGv(params.v0));
        ctx.lineTo(toGt(T_TOTAL), toGv(vEnd));
        ctx.stroke();
        ctx.setLineDash([]);

        // Traversed v-t line
        ctx.strokeStyle = '#2563EB';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(toGt(0), toGv(params.v0));
        ctx.lineTo(toGt(phys.t), toGv(phys.v));
        ctx.stroke();

        // Mark v = 0 crossing (Apex) explicitly
        if (phys.turnTime !== null) {
          var turnX = toGt(phys.turnTime);
          ctx.fillStyle = '#FFFFFF';
          ctx.strokeStyle = '#D9483B';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(turnX, zeroY, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#C83226';
          ctx.font = '600 9px "Noto Sans JP", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('v=0', turnX, zeroY - 9);
        }

        // Slope triangle showing constant negative slope a = Δv / Δt
        var t0 = 0.5;
        var t1 = 1.5;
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
        ctx.font = '600 9.5px "Plus Jakarta Sans", "Noto Sans JP", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('傾き=a(一定)', xB + 4, (yA + yB) * 0.5 + 2);

        // Live current point on v-t graph
        ctx.fillStyle = '#16243D';
        ctx.beginPath();
        ctx.arc(toGt(phys.t), toGv(phys.v), 4.2, 0, Math.PI * 2);
        ctx.fill();

        // Card title
        ctx.fillStyle = '#475569';
        ctx.font = '700 10.5px "Noto Sans JP", sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText('v-t グラフ（1本の右下がり直線）', gRight + 4, gTop - 6);
      }

      ctx.restore();
    }

    // 3. Rolling Sphere morphing cleanly into Point Mass on the slope
    drawRollingSphere(ctx, ballPos.x, ballPos.y, ballR, phys.s * 0.72, everydayAlpha);

    var pointAlpha = M.smoothstep(0.24, 0.82, lens);
    if (pointAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = pointAlpha;
      var px = M.lerp(ballPos.x, surfPos.x, pointAlpha);
      var py = M.lerp(ballPos.y, surfPos.y, pointAlpha);
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(px, py, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#16243D';
      ctx.beginPath();
      ctx.arc(px, py, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function syncUI() {
    if (!ui.v0Slider) return;
    ui.v0Slider.value = String(params.v0);
    ui.v0Val.textContent = (params.v0 > 0 ? '+' : '') + params.v0 + ' m/s';
    ui.aSlider.value = String(params.a);
    ui.aVal.textContent = params.a + ' m/s²';

    ui.presetBtns.forEach(function (btn) {
      var pr = PRESETS.filter(function (x) { return x.id === btn.dataset.presetId; })[0];
      var match = pr && params.v0 === pr.v0 && params.a === pr.a;
      btn.className = match
        ? 'px-2.5 py-1 rounded-lg text-[11px] font-bold bg-cobalt text-white border border-cobalt cursor-pointer'
        : 'px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-50 hover:bg-slate-100 text-slate-600 border border-slate-200 cursor-pointer';
    });
  }

  function applyParams(v0, a, mode) {
    params.v0 = M.clamp(Math.round(v0), 0, 12);
    params.a = M.clamp(Math.round(a), -6, -1);
    updateKeyPoints();
    syncUI();
    if (coreApi) coreApi.refreshUnit({ prevDuration: T_TOTAL, timeMode: mode || 'preserveRatio' });
  }

  var unitDef = {
    id: '1-4',
    code: '1-4',
    chapter: 1,
    order: 4,
    title: '負の加速度',
    subtitle: '斜面を上って下りる間も一定の加速度',
    status: 'available',
    paramToggleLabel: 'v₀・a を操作',

    problem: [
      { text: 'なめらかな斜面を', role: 'premise', tag: '摩擦ゼロ（減速は重力成分のみ）' },
      { text: '上向きに', role: 'plain' },
      { html: '初速度 <i class="math-var">v</i><span class="math-sub">0</span>', role: 'quantity', tag: 'スタート時は正の向き（+）' },
      { text: ' で進み始めた物体が、', role: 'plain' },
      { text: '最高点で一瞬止まり', role: 'quantity', tag: 'v = 0 でも a はゼロではない！' },
      { text: '、その後斜面を下り始めた。（', role: 'plain' },
      { text: '斜面上向きを正とする', role: 'premise', tag: '斜面下向きの加速度は負（a < 0）' },
      { text: '）', role: 'plain' }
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
            '<span class="text-[10.5px] font-semibold text-slate-400">斜面の条件：</span>' +
          '</div>' +
          '<div class="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-5">' +
            '<label class="flex items-center gap-2">' +
              '<span class="text-[11px] font-semibold text-cobalt shrink-0 min-w-[64px]">初速度 <i class="math-var">v</i><span class="math-sub">0</span></span>' +
              '<input type="range" data-role="v0" min="0" max="12" step="1" value="8" class="param-range flex-1">' +
              '<span data-role="v0-val" class="font-display text-[11px] font-bold tabular-nums text-navy min-w-[54px] text-right">+8 m/s</span>' +
            '</label>' +
            '<label class="flex items-center gap-2">' +
              '<span class="text-[11px] font-semibold text-vermilion shrink-0 min-w-[64px]">加速度 <i class="math-var">a</i></span>' +
              '<input type="range" data-role="a" min="-6" max="-1" step="1" value="-4" class="param-range flex-1">' +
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
            text: '最高点で一瞬止まった：速さが 0 だから加速度も 0 になったように見える？'
          };
        }
        if (lens > 0.65) {
          return {
            tone: 'teacher',
            text: '負の加速度の本質',
            html: '最高点（<i class="math-var text-cobalt">v</i> = 0）の瞬間も、斜面下向きの <span class="text-vermilion">加速度 <i class="math-var">a</i> = ' + phys.a + ' m/s²</span> は変わらずはたらき続けている'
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
