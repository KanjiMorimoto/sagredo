/**
 * Sagredo（サグレド） - 共通アプリケーションエンジン (js/app.js)
 * 単元管理、URLパラメータ ?unit=1-1 対応、問題文レンズ連動、再生/シーク/Canvas操作、
 * 多段階視点スライダー、および全単元共通の数学・Canvas描画ユーティリティを提供します。
 */
(function (global) {
  'use strict';

  /* =========================================================================
   * 1. Math & Canvas Drawing Utilities (Shared across all 12 unit plugins)
   * ========================================================================= */
  var MathUtil = {
    clamp: function (v, min, max) {
      return v < min ? min : v > max ? max : v;
    },
    lerp: function (a, b, t) {
      return a + (b - a) * t;
    },
    smoothstep: function (edge0, edge1, x) {
      var t = MathUtil.clamp((x - edge0) / (edge1 - edge0), 0, 1);
      return t * t * (3 - 2 * t);
    },
    mixRGB: function (c1, c2, t) {
      var r = Math.round(MathUtil.lerp(c1[0], c2[0], t));
      var g = Math.round(MathUtil.lerp(c1[1], c2[1], t));
      var b = Math.round(MathUtil.lerp(c1[2], c2[2], t));
      return 'rgb(' + r + ',' + g + ',' + b + ')';
    }
  };

  var DrawUtil = {
    /**
     * Draw a crisp scientific vector arrow from (x1, y1) to (x2, y2).
     */
    arrow: function (ctx, x1, y1, x2, y2, opts) {
      opts = opts || {};
      var dx = x2 - x1;
      var dy = y2 - y1;
      var len = Math.hypot(dx, dy);
      if (len < 2) return;

      var color = opts.color || '#1D3557';
      var lineWidth = opts.lineWidth || 2.5;
      var headLen = Math.min(opts.headLen || 10, len * 0.45);
      var headWidth = opts.headWidth || headLen * 0.65;
      var alpha = opts.alpha !== undefined ? opts.alpha : 1;
      var dashed = opts.dashed || null;

      var ux = dx / len;
      var uy = dy / len;
      var shaftEndX = x2 - ux * (headLen * 0.72);
      var shaftEndY = y2 - uy * (headLen * 0.72);

      ctx.save();
      ctx.globalAlpha *= alpha;
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = lineWidth;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (dashed) {
        ctx.setLineDash(dashed);
      }
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(shaftEndX, shaftEndY);
      ctx.stroke();

      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(x2, y2);
      ctx.lineTo(
        x2 - ux * headLen - uy * (headWidth * 0.5),
        y2 - uy * headLen + ux * (headWidth * 0.5)
      );
      ctx.lineTo(
        x2 - ux * headLen + uy * (headWidth * 0.5),
        y2 - uy * headLen - ux * (headWidth * 0.5)
      );
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    },

    /**
     * Draw an italic math variable with optional subscript (e.g. "v", "x" -> vx)
     * with a subtle white text halo for legibility over grid lines.
     */
    mathLabel: function (ctx, base, sub, x, y, opts) {
      opts = opts || {};
      var color = opts.color || '#16243D';
      var size = opts.size || 14;
      var align = opts.align || 'left';
      var baseline = opts.baseline || 'middle';
      var alpha = opts.alpha !== undefined ? opts.alpha : 1;
      var italic = opts.italic !== false;
      var suffix = opts.suffix || '';

      ctx.save();
      ctx.globalAlpha *= alpha;
      ctx.textAlign = 'left';
      ctx.textBaseline = baseline;
      ctx.lineJoin = 'round';

      var baseFont = (italic ? 'italic 600 ' : '600 ') + size + 'px "STIX Two Text", Georgia, serif';
      var subSize = Math.round(size * 0.72);
      var subFont = '600 ' + subSize + 'px "Plus Jakarta Sans", "Noto Sans JP", sans-serif';
      var suffixFont = '600 ' + Math.round(size * 0.85) + 'px "Noto Sans JP", sans-serif';

      ctx.font = baseFont;
      var baseW = ctx.measureText(base).width;
      var subW = 0;
      if (sub) {
        ctx.font = subFont;
        subW = ctx.measureText(sub).width;
      }
      var sufW = 0;
      if (suffix) {
        ctx.font = suffixFont;
        sufW = ctx.measureText(suffix).width;
      }
      var totalW = baseW + subW + sufW;

      var startX = x;
      if (align === 'center') startX = x - totalW / 2;
      else if (align === 'right') startX = x - totalW;

      var drawPart = function (text, font, px, py) {
        ctx.font = font;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
        ctx.lineWidth = 3.5;
        ctx.strokeText(text, px, py);
        ctx.fillStyle = color;
        ctx.fillText(text, px, py);
      };

      drawPart(base, baseFont, startX, y);
      if (sub) {
        drawPart(sub, subFont, startX + baseW + 0.5, y + size * 0.28);
      }
      if (suffix) {
        drawPart(suffix, suffixFont, startX + baseW + subW + 2, y);
      }

      ctx.restore();
    },

    /**
     * Draw crisp rounded pill label on Canvas.
     */
    pillLabel: function (ctx, text, x, y, opts) {
      opts = opts || {};
      var bg = opts.bg || 'rgba(255, 255, 255, 0.92)';
      var border = opts.border || '#CBD5E1';
      var color = opts.color || '#16243D';
      var size = opts.size || 11;
      var padX = opts.padX !== undefined ? opts.padX : 8;
      var padY = opts.padY !== undefined ? opts.padY : 4;
      var align = opts.align || 'center';
      var alpha = opts.alpha !== undefined ? opts.alpha : 1;

      ctx.save();
      ctx.globalAlpha *= alpha;
      ctx.font = '600 ' + size + 'px "Noto Sans JP", "Plus Jakarta Sans", sans-serif';
      var tw = ctx.measureText(text).width;
      var w = tw + padX * 2;
      var h = size + padY * 2;

      var rx = x;
      if (align === 'center') rx = x - w / 2;
      else if (align === 'right') rx = x - w;
      var ry = y - h / 2;
      var r = Math.min(6, h / 2);

      ctx.beginPath();
      ctx.moveTo(rx + r, ry);
      ctx.lineTo(rx + w - r, ry);
      ctx.quadraticCurveTo(rx + w, ry, rx + w, ry + r);
      ctx.lineTo(rx + w, ry + h - r);
      ctx.quadraticCurveTo(rx + w, ry + h, rx + w - r, ry + h);
      ctx.lineTo(rx + r, ry + h);
      ctx.quadraticCurveTo(rx, ry + h, rx, ry + h - r);
      ctx.lineTo(rx, ry + r);
      ctx.quadraticCurveTo(rx, ry, rx + r, ry);
      ctx.closePath();

      ctx.fillStyle = bg;
      ctx.fill();
      if (border) {
        ctx.strokeStyle = border;
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      ctx.fillStyle = color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, rx + w / 2, y + 0.5);
      ctx.restore();
    },

    /**
     * Draw a rounded rectangle path helper (cross-browser safe without roundRect dependency).
     */
    roundRect: function (ctx, x, y, w, h, r) {
      var rad = Math.min(r || 6, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + rad, y);
      ctx.lineTo(x + w - rad, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
      ctx.lineTo(x + w, y + h - rad);
      ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
      ctx.lineTo(x + rad, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
      ctx.lineTo(x, y + rad);
      ctx.quadraticCurveTo(x, y, x + rad, y);
      ctx.closePath();
    }
  };

  /* =========================================================================
   * 2. Catalog, Unit Registry & Core Engine
   * ========================================================================= */
  var catalog = { chapters: [], units: [] };
  var units = [];
  var activeUnit = null;

  var state = {
    time: 0,
    endPause: 0,
    isPlaying: true,
    isSlow: false,
    lens: 0,
    lensAnim: null,
    isDraggingCanvas: false,
    hasInteractedCanvas: false,
    menuOpen: false,
    canvasWidth: 640,
    canvasHeight: 360
  };

  var DEFAULT_PERSPECTIVES = [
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
      id: 'teacher',
      value: 1,
      percentLabel: '100%',
      label: '物理の先生の目',
      shortLabel: '先生の目',
      sublabel: '理想の世界',
      badgeText: '物理の読み方（モデル化）',
      tone: 'teacher1'
    }
  ];

  var END_LOOP_HOLD_SEC = 0.55;
  var SLOW_SPEED_FACTOR = 0.35;

  var dom = {};
  var ctx = null;
  var lastFrameTs = null;
  var phraseEls = [];
  var lastLegendKey = '';
  var lastKeyPointsKey = '';
  var paramPanelOverride = null;
  var lastAutoParamOpen = false;
  var booted = false;

  function getUnitPerspectives(unit) {
    if (unit && Array.isArray(unit.perspectives) && unit.perspectives.length >= 2) {
      return unit.perspectives;
    }
    return DEFAULT_PERSPECTIVES;
  }

  function getMaxLens() {
    var stages = getUnitPerspectives(activeUnit);
    return stages[stages.length - 1].value;
  }

  function getSortedUnits() {
    return units.slice().sort(function (a, b) {
      return (a.order || 999) - (b.order || 999);
    });
  }

  function getAvailableUnits() {
    return getSortedUnits().filter(function (u) {
      return u.status === 'available';
    });
  }

  function findCatalogEntry(id) {
    for (var i = 0; i < catalog.units.length; i++) {
      var c = catalog.units[i];
      if (c.id === id) return c;
      if (c.aliases && c.aliases.indexOf(id) !== -1) return c;
    }
    return null;
  }

  function resolveUnitId(rawId) {
    if (!rawId) return null;
    var normalized = String(rawId).trim();
    for (var i = 0; i < units.length; i++) {
      if (units[i].id === normalized) return units[i].id;
      if (units[i].aliases && units[i].aliases.indexOf(normalized) !== -1) return units[i].id;
    }
    var cat = findCatalogEntry(normalized);
    if (cat) return cat.id;
    return null;
  }

  function syncUrlParam(unitId) {
    if (!window.history || !window.history.replaceState) return;
    try {
      var url = new URL(window.location.href);
      url.searchParams.set('unit', unitId);
      window.history.replaceState(null, '', url.pathname + url.search + url.hash);
    } catch (_) {
      // Ignore under restricted file:// environments
    }
  }

  function cacheDom() {
    dom.menuRoot = document.getElementById('unit-menu-root');
    dom.menuTrigger = document.getElementById('unit-menu-trigger');
    dom.menuList = document.getElementById('unit-menu-list');
    dom.menuChevron = document.getElementById('unit-menu-chevron');
    dom.currentUnitLabel = document.getElementById('current-unit-label');
    dom.btnPrevUnit = document.getElementById('btn-prev-unit');
    dom.btnNextUnit = document.getElementById('btn-next-unit');

    dom.problemSubtitle = document.getElementById('problem-unit-subtitle');
    dom.problemEssenceBadge = document.getElementById('problem-essence-badge');
    dom.problemLensBadge = document.getElementById('problem-lens-badge');
    dom.problemStatement = document.getElementById('problem-statement');

    dom.canvasStage = document.getElementById('canvas-stage');
    dom.canvas = document.getElementById('sim-canvas');
    dom.captionWrap = document.getElementById('sim-caption-wrap');
    dom.caption = document.getElementById('sim-caption');
    dom.legend = document.getElementById('sim-legend');
    dom.unitOverlayDesktop = document.getElementById('unit-overlay-topright');
    dom.unitOverlayMobile = document.getElementById('unit-overlay-mobile');
    dom.dragHint = document.getElementById('drag-hint');

    dom.btnPlayPause = document.getElementById('btn-play-pause');
    dom.iconPlay = document.getElementById('icon-play');
    dom.iconPause = document.getElementById('icon-pause');
    dom.labelPlayPause = document.getElementById('label-play-pause');
    dom.btnSlow = document.getElementById('btn-slow');
    dom.btnReset = document.getElementById('btn-reset');
    dom.keypointButtons = document.getElementById('keypoint-buttons');
    dom.btnParamToggle = document.getElementById('btn-param-toggle');
    dom.labelParamToggle = document.getElementById('label-param-toggle');
    dom.unitParamPanel = document.getElementById('unit-param-panel');
    dom.timeSlider = document.getElementById('time-slider');
    dom.timeKeypointMarkers = document.getElementById('time-keypoint-markers');
    dom.timeReadout = document.getElementById('time-readout');

    dom.lensSlider = document.getElementById('lens-slider');
    dom.lensTicks = document.getElementById('lens-ticks');
    dom.lensSnapButtons = document.getElementById('lens-snap-buttons');
    dom.lensPercent = document.getElementById('lens-percent');
    dom.lensModeText = document.getElementById('lens-mode-text');

    ctx = dom.canvas.getContext('2d');
  }

  /* -------------------------------------------------------------------------
   * Chapter-Grouped Unit Selector Menu & Prev/Next Controls
   * ------------------------------------------------------------------------- */
  function setMenuOpen(open) {
    state.menuOpen = open;
    dom.menuList.setAttribute('data-open', open ? 'true' : 'false');
    dom.menuTrigger.setAttribute('aria-expanded', open ? 'true' : 'false');
    dom.menuChevron.style.transform = open ? 'rotate(180deg)' : 'rotate(0deg)';
  }

  function updatePrevNextButtons() {
    if (!dom.btnPrevUnit || !dom.btnNextUnit) return;
    var avail = getAvailableUnits();
    var idx = -1;
    for (var i = 0; i < avail.length; i++) {
      if (activeUnit && avail[i].id === activeUnit.id) { idx = i; break; }
    }
    dom.btnPrevUnit.disabled = idx <= 0;
    dom.btnNextUnit.disabled = idx < 0 || idx >= avail.length - 1;
  }

  function renderUnitMenu() {
    var sorted = getSortedUnits();
    dom.menuList.innerHTML = '';

    var chapters = catalog.chapters.length ? catalog.chapters : [{ id: 0, title: '単元一覧' }];
    var chapterMap = {};
    chapters.forEach(function (ch) { chapterMap[ch.id] = []; });

    sorted.forEach(function (unit) {
      var chId = unit.chapter || 0;
      if (!chapterMap[chId]) chapterMap[chId] = [];
      chapterMap[chId].push(unit);
    });

    chapters.forEach(function (ch, chIndex) {
      var list = chapterMap[ch.id] || [];
      if (!list.length) return;

      var header = document.createElement('div');
      header.className =
        'px-3.5 pt-2 pb-1 text-[10.5px] font-bold tracking-wider text-slate-400 uppercase ' +
        (chIndex > 0 ? 'mt-1 border-t border-slate-100' : '');
      header.textContent = ch.title;
      dom.menuList.appendChild(header);

      list.forEach(function (unit) {
        var isAvailable = unit.status === 'available';
        var isActive = activeUnit && activeUnit.id === unit.id;
        var displayCode = unit.code || unit.id;

        var item = document.createElement('button');
        item.type = 'button';
        item.setAttribute('role', 'option');
        item.setAttribute('aria-selected', isActive ? 'true' : 'false');

        if (!isAvailable) {
          item.disabled = true;
          item.setAttribute('aria-disabled', 'true');
          item.className = 'w-full px-3.5 py-2 flex items-center justify-between gap-2 text-left opacity-55 cursor-not-allowed select-none';
        } else {
          item.className =
            'w-full px-3.5 py-2 flex items-center justify-between gap-2 text-left transition-colors ' +
            (isActive ? 'bg-slate-100/95 text-navy' : 'hover:bg-slate-50 text-navy');
          item.addEventListener('click', function () {
            selectUnit(unit.id);
            setMenuOpen(false);
          });
        }

        var left = document.createElement('div');
        left.className = 'min-w-0';

        var title = document.createElement('div');
        title.className = 'text-xs sm:text-[13px] font-semibold truncate ' + (isAvailable ? 'text-navy' : 'text-slate-500');
        title.textContent = displayCode + '. ' + unit.title;
        left.appendChild(title);

        if (unit.subtitle) {
          var sub = document.createElement('div');
          sub.className = 'text-[10.5px] text-slate-400 truncate mt-0.5';
          sub.textContent = unit.subtitle;
          left.appendChild(sub);
        }

        item.appendChild(left);

        if (!isAvailable) {
          var badge = document.createElement('span');
          badge.className = 'shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-400 border border-slate-200/80';
          badge.textContent = '準備中';
          item.appendChild(badge);
        } else if (isActive) {
          var check = document.createElement('span');
          check.className = 'shrink-0 text-navy-soft';
          check.innerHTML =
            '<svg class="w-4 h-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">' +
            '<path fill-rule="evenodd" d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z" clip-rule="evenodd" />' +
            '</svg>';
          item.appendChild(check);
        }

        dom.menuList.appendChild(item);
      });
    });

    updatePrevNextButtons();
  }

  /* -------------------------------------------------------------------------
   * Problem Statement Rendering & Zero-Collision Tag Positioning
   * ------------------------------------------------------------------------- */
  function renderProblemStatement(unit) {
    dom.problemStatement.innerHTML = '';
    phraseEls = [];

    (unit.problem || []).forEach(function (token) {
      if (token.role === 'plain' || !token.role) {
        var plain = document.createElement('span');
        if (token.html) plain.innerHTML = token.html;
        else plain.textContent = token.text || '';
        dom.problemStatement.appendChild(plain);
        return;
      }

      var wrap = document.createElement('span');
      wrap.className = 'sagredo-phrase';
      wrap.dataset.role = token.role;

      var inner = document.createElement('span');
      if (token.html) inner.innerHTML = token.html;
      else inner.textContent = token.text || '';
      wrap.appendChild(inner);

      if (token.tag || token.tagHtml) {
        var tag = document.createElement('span');
        tag.className = 'sagredo-tag sagredo-tag--' + token.role;
        var primaryHtml = token.tagHtml || token.tag;
        tag.innerHTML = primaryHtml;
        tag.dataset.tagPrimary = primaryHtml;
        if (token.tag2 || token.tag2Html) {
          tag.dataset.tagSecondary = token.tag2Html || token.tag2;
        }
        tag.dataset.tagMode = 'primary';
        wrap.appendChild(tag);
      }

      dom.problemStatement.appendChild(wrap);
      phraseEls.push(wrap);
    });

    updateProblemLensVisuals();
    requestAnimationFrame(repositionTags);
  }

  function repositionTags() {
    if (!dom.problemStatement) return;
    var containerRect = dom.problemStatement.getBoundingClientRect();
    var tags = Array.prototype.slice.call(dom.problemStatement.querySelectorAll('.sagredo-tag'));
    if (!tags.length) return;

    tags.forEach(function (tag) {
      tag.style.setProperty('--tag-shift-x', '0px');
    });

    var items = tags.map(function (tag) {
      var r = tag.getBoundingClientRect();
      return { el: tag, left: r.left, right: r.right, top: r.top, width: r.width, shift: 0 };
    });

    // 1. Clamp within problem container horizontally
    items.forEach(function (it) {
      var pad = 2;
      if (it.left < containerRect.left + pad) {
        it.shift += (containerRect.left + pad) - it.left;
      } else if (it.right > containerRect.right - pad) {
        it.shift -= it.right - (containerRect.right - pad);
      }
      it.left += it.shift;
      it.right += it.shift;
    });

    // 2. Prevent horizontal overlap between adjacent tags on the same line
    var minGap = 8;
    for (var i = 0; i < items.length - 1; i++) {
      var a = items[i];
      var b = items[i + 1];
      if (Math.abs(a.top - b.top) < 18) {
        var overlap = (a.right + minGap) - b.left;
        if (overlap > 0) {
          var half = overlap / 2;
          var maxLeftPush = Math.max(0, a.left - (containerRect.left + 2));
          var maxRightPush = Math.max(0, (containerRect.right - 2) - b.right);
          var pushA = Math.min(half, maxLeftPush);
          var pushB = Math.min(overlap - pushA, maxRightPush);
          var remaining = overlap - pushA - pushB;
          if (remaining > 0) {
            pushA = Math.min(maxLeftPush, pushA + remaining);
          }
          a.shift -= pushA;
          a.left -= pushA;
          a.right -= pushA;
          b.shift += pushB;
          b.left += pushB;
          b.right += pushB;
        }
      }
    }

    items.forEach(function (it) {
      it.el.style.setProperty('--tag-shift-x', it.shift.toFixed(1) + 'px');
    });
  }

  function updateProblemLensVisuals() {
    var p = state.lens;
    var p1 = MathUtil.clamp(p, 0, 1);
    var p2 = MathUtil.clamp(p - 1, 0, 1);
    var tagAlpha = MathUtil.smoothstep(0.32, 0.90, p1);
    var highlightAlpha = MathUtil.smoothstep(0.25, 0.95, p1);
    var tagTextChanged = false;

    phraseEls.forEach(function (el) {
      var role = el.dataset.role;
      var tag = el.querySelector('.sagredo-tag');

      if (role === 'premise') {
        var color = MathUtil.mixRGB([176, 184, 197], [22, 36, 61], MathUtil.smoothstep(0.05, 0.78, p1));
        el.style.color = color;
        el.style.backgroundColor = 'rgba(29, 53, 87, ' + (highlightAlpha * 0.085).toFixed(3) + ')';
        el.style.boxShadow = 'inset 0 -2px 0 rgba(29, 53, 87, ' + (highlightAlpha * 0.42).toFixed(3) + ')';
      } else if (role === 'quantity') {
        var baseColor = MathUtil.mixRGB([22, 36, 61], [29, 78, 216], MathUtil.smoothstep(0.25, 0.92, p1));
        if (p2 > 0.01) {
          var s2 = MathUtil.smoothstep(0.15, 0.85, p2);
          baseColor = MathUtil.mixRGB([29, 78, 216], [180, 52, 42], s2);
          el.style.backgroundColor = 'rgba(' + Math.round(MathUtil.lerp(37, 217, s2)) + ',' + Math.round(MathUtil.lerp(99, 72, s2)) + ',' + Math.round(MathUtil.lerp(235, 59, s2)) + ',0.095)';
          el.style.boxShadow = 'inset 0 -2px 0 rgba(' + Math.round(MathUtil.lerp(37, 217, s2)) + ',' + Math.round(MathUtil.lerp(99, 72, s2)) + ',' + Math.round(MathUtil.lerp(235, 59, s2)) + ',0.48)';
        } else {
          el.style.backgroundColor = 'rgba(37, 99, 235, ' + (highlightAlpha * 0.095).toFixed(3) + ')';
          el.style.boxShadow = 'inset 0 -2px 0 rgba(37, 99, 235, ' + (highlightAlpha * 0.48).toFixed(3) + ')';
        }
        el.style.color = baseColor;
      }

      if (tag) {
        if (tag.dataset.tagSecondary) {
          var wantMode = p2 >= 0.5 ? 'secondary' : 'primary';
          if (tag.dataset.tagMode !== wantMode) {
            tag.dataset.tagMode = wantMode;
            tag.innerHTML = wantMode === 'secondary' ? tag.dataset.tagSecondary : tag.dataset.tagPrimary;
            tagTextChanged = true;
          }
          var swapDip = 1 - Math.exp(-Math.pow((p2 - 0.5) / 0.16, 2)) * 0.55;
          tag.style.setProperty('--tag-alpha', (tagAlpha * swapDip).toFixed(3));
        } else {
          tag.style.setProperty('--tag-alpha', tagAlpha.toFixed(3));
        }
      }
    });

    if (tagTextChanged) {
      requestAnimationFrame(repositionTags);
    }

    var stages = getUnitPerspectives(activeUnit);
    var activeStage = findNearestStage(stages, p);
    var distToStage = Math.abs(p - activeStage.value);

    if (distToStage <= 0.25) {
      dom.problemLensBadge.textContent = activeStage.badgeText || activeStage.label;
      if (activeStage.tone === 'student') {
        dom.problemLensBadge.className =
          'text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amberwarm border border-amber-200/70 transition-colors';
      } else if (activeStage.tone === 'teacher2') {
        dom.problemLensBadge.className =
          'text-[11px] font-semibold px-2 py-0.5 rounded-full bg-red-50 text-vermilion border border-red-200/80 transition-colors';
      } else {
        dom.problemLensBadge.className =
          'text-[11px] font-semibold px-2 py-0.5 rounded-full bg-navy-soft/10 text-navy-soft border border-navy-soft/25 transition-colors';
      }
    } else {
      dom.problemLensBadge.textContent = p < 1 ? '物理の言葉へ変換中' : 'さらに本質的な視点へ移行中';
      dom.problemLensBadge.className =
        'text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200 transition-colors';
    }

    if (dom.problemEssenceBadge) {
      var note = activeUnit && typeof activeUnit.getProblemNote === 'function'
        ? activeUnit.getProblemNote(p)
        : null;
      if (note && note.text) {
        dom.problemEssenceBadge.innerHTML = note.html || note.text;
        dom.problemEssenceBadge.classList.remove('hidden');
        dom.problemEssenceBadge.style.opacity = note.alpha !== undefined ? note.alpha.toFixed(3) : '1';
      } else {
        dom.problemEssenceBadge.classList.add('hidden');
        dom.problemEssenceBadge.style.opacity = '0';
      }
    }
  }

  /* -------------------------------------------------------------------------
   * Unit Key Points, Legend & Multi-Stage Perspective Controls
   * ------------------------------------------------------------------------- */
  function findNearestStage(stages, lensVal) {
    var best = stages[0];
    var bestDist = Math.abs(lensVal - best.value);
    for (var i = 1; i < stages.length; i++) {
      var d = Math.abs(lensVal - stages[i].value);
      if (d < bestDist) {
        best = stages[i];
        bestDist = d;
      }
    }
    return best;
  }

  function renderPerspectiveControls(unit) {
    var stages = getUnitPerspectives(unit);
    var maxVal = stages[stages.length - 1].value;

    dom.lensSlider.min = '0';
    dom.lensSlider.max = String(maxVal * 100);
    dom.lensSlider.step = '0.5';

    dom.lensTicks.innerHTML = '';
    if (stages.length === 2) {
      ['0%', '50%', '100%'].forEach(function (txt) {
        var sp = document.createElement('span');
        sp.textContent = txt;
        dom.lensTicks.appendChild(sp);
      });
    } else {
      stages.forEach(function (st) {
        var sp = document.createElement('span');
        sp.textContent = st.percentLabel || (Math.round(st.value * 100) + '%');
        dom.lensTicks.appendChild(sp);
      });
    }

    dom.lensSnapButtons.innerHTML = '';
    dom.lensSnapButtons.className =
      'grid gap-1.5 sm:gap-2.5 ' + (stages.length === 2 ? 'grid-cols-2' : 'grid-cols-3');

    stages.forEach(function (st, idx) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.stageValue = String(st.value);
      btn.dataset.stageTone = st.tone || 'teacher1';
      btn.setAttribute('aria-pressed', 'false');

      var alignClass =
        stages.length === 2
          ? (idx === 0 ? 'items-start text-left' : 'items-end text-right')
          : (idx === 0 ? 'items-start text-left' : idx === stages.length - 1 ? 'items-end text-right' : 'items-center text-center');

      btn.dataset.alignClass = alignClass;

      var titleSpan = document.createElement('span');
      titleSpan.className = 'text-[11.5px] sm:text-[13px] font-bold text-navy leading-tight';
      titleSpan.innerHTML =
        '<span class="sm:hidden">' + (st.shortLabel || st.label) + '</span>' +
        '<span class="hidden sm:inline">' + st.label + '</span>';

      var subSpan = document.createElement('span');
      subSpan.className = 'text-[9.5px] sm:text-[10.5px] font-medium text-slate-500 leading-tight mt-0.5 truncate max-w-full';
      subSpan.textContent = st.sublabel || (st.percentLabel || '');

      btn.appendChild(titleSpan);
      btn.appendChild(subSpan);

      btn.addEventListener('click', function () {
        animateLensTo(st.value);
      });

      dom.lensSnapButtons.appendChild(btn);
    });
  }

  function renderKeyPointControls(unit) {
    dom.keypointButtons.innerHTML = '';
    dom.timeKeypointMarkers.innerHTML = '';

    (unit.keyPoints || []).forEach(function (kp) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.kpId = kp.id;
      btn.className =
        'kp-btn inline-flex items-center justify-center gap-1.5 h-8 px-3 rounded-lg bg-white hover:bg-red-50/70 text-vermilion border border-red-200/90 text-xs font-semibold transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-vermilion/30';
      btn.innerHTML =
        '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<circle cx="10" cy="10" r="3" fill="currentColor" stroke="none" />' +
        '<path d="M10 2.5v3M10 14.5v3M2.5 10h3M14.5 10h3" />' +
        '</svg>' +
        '<span>' + kp.label + '</span>';

      btn.addEventListener('click', function () {
        jumpToKeyPoint(kp);
      });
      dom.keypointButtons.appendChild(btn);

      var pct = MathUtil.clamp((kp.time / Math.max(0.05, unit.duration)) * 100, 0, 100);
      var tick = document.createElement('div');
      tick.className = 'absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-1.5 h-3 rounded-full bg-vermilion/55';
      tick.style.left = pct.toFixed(2) + '%';
      tick.title = kp.label;
      dom.timeKeypointMarkers.appendChild(tick);
    });
  }

  function renderLegend(unit, lensVal) {
    var items = [];
    var key = 'static';
    if (unit && typeof unit.getLegend === 'function') {
      var res = unit.getLegend(lensVal !== undefined ? lensVal : state.lens);
      if (res && Array.isArray(res.items)) {
        items = res.items;
        key = res.key || 'dyn';
      } else if (Array.isArray(res)) {
        items = res;
        key = String(items.length);
      }
    } else if (unit && Array.isArray(unit.legend)) {
      items = unit.legend;
    }

    if (key === lastLegendKey && dom.legend.childNodes.length > 0) {
      return;
    }
    lastLegendKey = key;

    dom.legend.innerHTML = '';
    if (!items.length) {
      dom.legend.style.display = 'none';
      return;
    }
    dom.legend.style.display = '';
    items.forEach(function (item) {
      var row = document.createElement('div');
      row.className = 'flex items-center gap-1.5';
      var swatch = document.createElement('span');
      swatch.className = 'inline-block w-3 h-0.5 rounded-full shrink-0';
      if (item.dashed) {
        swatch.style.borderTop = '2px dashed ' + item.color;
        swatch.style.height = '0px';
      } else {
        swatch.style.backgroundColor = item.color;
      }
      var text = document.createElement('span');
      text.innerHTML = item.html || item.label;
      row.appendChild(swatch);
      row.appendChild(text);
      dom.legend.appendChild(row);
    });
  }

  function getActiveKeyPointId() {
    if (!activeUnit || !activeUnit.keyPoints) return null;
    for (var i = 0; i < activeUnit.keyPoints.length; i++) {
      var kp = activeUnit.keyPoints[i];
      if (Math.abs(state.time - kp.time) < 0.03) {
        return kp.id;
      }
    }
    return null;
  }

  function updateKeyPointButtonStates() {
    var activeKpId = getActiveKeyPointId();
    var btns = dom.keypointButtons.querySelectorAll('.kp-btn');
    btns.forEach(function (btn) {
      var isHit = btn.dataset.kpId === activeKpId;
      if (isHit) {
        btn.className =
          'kp-btn inline-flex items-center justify-center gap-1.5 h-8 px-3 rounded-lg bg-vermilion text-white border border-vermilion text-xs font-semibold shadow-xs transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-vermilion/40';
      } else {
        btn.className =
          'kp-btn inline-flex items-center justify-center gap-1.5 h-8 px-3 rounded-lg bg-white hover:bg-red-50/70 text-vermilion border border-red-200/90 text-xs font-semibold transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-vermilion/30';
      }
    });
  }

  function jumpToKeyPoint(kp) {
    state.isPlaying = false;
    state.endPause = 0;
    state.time = kp.time;
    updatePlaybackUI();
    updateTimeUI();
    renderFrame();
  }

  /* -------------------------------------------------------------------------
   * Playback, Time & Perspective UI Sync
   * ------------------------------------------------------------------------- */
  function updatePlaybackUI() {
    if (state.isPlaying) {
      dom.iconPlay.classList.add('hidden');
      dom.iconPause.classList.remove('hidden');
      dom.labelPlayPause.textContent = '一時停止';
    } else {
      dom.iconPlay.classList.remove('hidden');
      dom.iconPause.classList.add('hidden');
      dom.labelPlayPause.textContent = '再生';
    }

    dom.btnSlow.setAttribute('aria-pressed', state.isSlow ? 'true' : 'false');
    if (state.isSlow) {
      dom.btnSlow.className =
        'inline-flex items-center justify-center gap-1 h-8 px-2.5 rounded-lg bg-navy-soft/10 text-navy-soft border border-navy-soft/35 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-navy-soft/30';
    } else {
      dom.btnSlow.className =
        'inline-flex items-center justify-center gap-1 h-8 px-2.5 rounded-lg bg-white hover:bg-slate-100 text-slate-600 border border-slate-200 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-navy-soft/30';
    }
  }

  function updateTimeUI() {
    if (!activeUnit) return;
    var dur = Math.max(0.05, activeUnit.duration || 1);
    var ratio = MathUtil.clamp(state.time / dur, 0, 1);
    dom.timeSlider.value = Math.round(ratio * 1000);
    dom.timeSlider.style.setProperty('--time-pct', (ratio * 100).toFixed(2) + '%');
    dom.timeReadout.textContent = state.time.toFixed(2);
    updateKeyPointButtonStates();
  }

  function updateLensUI() {
    var stages = getUnitPerspectives(activeUnit);
    var maxLens = getMaxLens();
    var pct = Math.round(state.lens * 100);
    var trackPct = maxLens > 0 ? (state.lens / maxLens) * 100 : 0;

    dom.lensSlider.value = (state.lens * 100).toFixed(1);
    dom.lensSlider.style.setProperty('--lens-pct', trackPct.toFixed(1) + '%');
    dom.lensPercent.textContent = pct + '%';

    var nearest = findNearestStage(stages, state.lens);
    var dist = Math.abs(state.lens - nearest.value);
    if (dist <= 0.2) {
      dom.lensModeText.textContent = nearest.label;
      if (nearest.tone === 'student') {
        dom.lensModeText.className = 'font-sans text-[11px] font-semibold text-amberwarm';
      } else if (nearest.tone === 'teacher2') {
        dom.lensModeText.className = 'font-sans text-[11px] font-semibold text-vermilion';
      } else {
        dom.lensModeText.className = 'font-sans text-[11px] font-semibold text-navy-soft';
      }
    } else {
      dom.lensModeText.textContent = '視点を切り替え中';
      dom.lensModeText.className = 'font-sans text-[11px] font-semibold text-slate-500';
    }

    var snapBtns = dom.lensSnapButtons.querySelectorAll('button');
    snapBtns.forEach(function (btn) {
      var val = parseFloat(btn.dataset.stageValue);
      var tone = btn.dataset.stageTone;
      var alignClass = btn.dataset.alignClass || 'items-center text-center';
      var isActive = Math.abs(state.lens - val) <= 0.12;
      btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');

      var activeStyle;
      if (!isActive) {
        activeStyle = 'border-slate-200 bg-slate-50/70 hover:bg-slate-100/80';
      } else if (tone === 'student') {
        activeStyle = 'border-amber-300 bg-amber-50/85 shadow-2xs';
      } else if (tone === 'teacher2') {
        activeStyle = 'border-red-300/90 bg-red-50/65 shadow-2xs';
      } else {
        activeStyle = 'border-navy-soft/45 bg-navy-soft/8 shadow-2xs';
      }

      btn.className =
        'group flex flex-col px-2 sm:px-3 py-1.5 rounded-lg border transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-navy-soft/35 ' +
        alignClass + ' ' + activeStyle;
    });

    renderLegend(activeUnit, state.lens);
    var legendAlpha = MathUtil.smoothstep(0.50, 0.92, MathUtil.clamp(state.lens, 0, 1));
    var overlayAlpha = 0;
    if (activeUnit && typeof activeUnit.getOverlayAlpha === 'function') {
      overlayAlpha = MathUtil.clamp(activeUnit.getOverlayAlpha(state.lens), 0, 1);
      legendAlpha *= (1 - MathUtil.smoothstep(0.05, 0.65, overlayAlpha));
    } else if (state.lens > 1.0 && maxLens > 1.0) {
      var midDip = 1 - Math.exp(-Math.pow((state.lens - 1.5) / 0.16, 2)) * 0.65;
      legendAlpha *= midDip;
    }
    dom.legend.style.opacity = legendAlpha.toFixed(3);

    syncParamPanelVisibility();

    if (dom.dragHint) {
      var hintAlpha = state.hasInteractedCanvas ? 0 : 1 - MathUtil.smoothstep(0.15, 0.50, state.lens);
      dom.dragHint.style.opacity = hintAlpha.toFixed(3);
    }

    updateProblemLensVisuals();
  }

  function syncParamPanelVisibility() {
    if (!dom.unitParamPanel || !dom.btnParamToggle) return;
    var hasPanel = activeUnit && typeof activeUnit.mountParamPanel === 'function';
    if (!hasPanel) {
      dom.btnParamToggle.classList.add('hidden');
      dom.unitParamPanel.classList.add('hidden');
      return;
    }

    dom.btnParamToggle.classList.remove('hidden');
    dom.labelParamToggle.textContent = activeUnit.paramToggleLabel || '条件操作';

    var wantAutoOpen = typeof activeUnit.shouldAutoOpenParamPanel === 'function'
      ? !!activeUnit.shouldAutoOpenParamPanel(state.lens)
      : false;

    if (wantAutoOpen !== lastAutoParamOpen) {
      lastAutoParamOpen = wantAutoOpen;
      paramPanelOverride = null;
    }

    var isOpen = paramPanelOverride !== null ? paramPanelOverride : wantAutoOpen;
    var wasHidden = dom.unitParamPanel.classList.contains('hidden');

    dom.btnParamToggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    if (isOpen) {
      dom.unitParamPanel.classList.remove('hidden');
      dom.btnParamToggle.className =
        'inline-flex items-center justify-center gap-1 h-8 px-2.5 rounded-lg bg-cobalt/10 text-cobalt border border-cobalt/35 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-cobalt/30';
    } else {
      dom.unitParamPanel.classList.add('hidden');
      dom.btnParamToggle.className =
        'inline-flex items-center justify-center gap-1 h-8 px-2.5 rounded-lg bg-white hover:bg-slate-100 text-slate-600 border border-slate-200 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-cobalt/30';
    }

    if (typeof activeUnit.updateParamPanel === 'function') {
      activeUnit.updateParamPanel(dom.unitParamPanel, state.lens, isOpen);
    }

    if (wasHidden !== !isOpen) {
      requestAnimationFrame(resizeCanvas);
    }
  }

  function animateLensTo(target) {
    var clamped = MathUtil.clamp(target, 0, getMaxLens());
    var dist = Math.abs(clamped - state.lens);
    state.lensAnim = {
      from: state.lens,
      to: clamped,
      startTime: performance.now(),
      duration: Math.round(MathUtil.clamp(240 + dist * 130, 240, 480))
    };
  }

  function setLensImmediate(value) {
    state.lensAnim = null;
    state.lens = MathUtil.clamp(value, 0, getMaxLens());
    updateLensUI();
    renderFrame();
  }

  /* -------------------------------------------------------------------------
   * Canvas Sizing & Main Render Loop
   * ------------------------------------------------------------------------- */
  function resizeCanvas() {
    if (!dom.canvasStage || !ctx) return;
    var rect = dom.canvasStage.getBoundingClientRect();
    var w = Math.max(240, Math.floor(rect.width));
    var h = Math.max(180, Math.floor(rect.height));
    var dpr = Math.min(window.devicePixelRatio || 1, 2.5);

    state.canvasWidth = w;
    state.canvasHeight = h;

    dom.canvas.width = Math.round(w * dpr);
    dom.canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    renderFrame();
  }

  function updateCaption(physState) {
    if (!activeUnit || typeof activeUnit.getCaption !== 'function') {
      dom.captionWrap.style.opacity = '0';
      return;
    }
    var activeKpId = getActiveKeyPointId();
    var cap = activeUnit.getCaption(physState, state.lens, activeKpId);
    if (!cap || !cap.text) {
      dom.captionWrap.style.opacity = '0';
      return;
    }

    dom.captionWrap.style.opacity = '1';
    dom.caption.innerHTML = cap.html || cap.text;
    if (cap.tone === 'teacher2') {
      dom.caption.className =
        'inline-block leading-snug text-[11px] sm:text-xs font-semibold px-2.5 py-1 rounded-lg bg-white/94 backdrop-blur-sm border border-red-200/90 text-navy shadow-xs';
    } else if (cap.tone === 'teacher') {
      dom.caption.className =
        'inline-block leading-snug text-[11px] sm:text-xs font-semibold px-2.5 py-1 rounded-lg bg-white/92 backdrop-blur-sm border border-navy-soft/25 text-navy shadow-xs';
    } else if (cap.tone === 'student') {
      dom.caption.className =
        'inline-block leading-snug text-[11px] sm:text-xs font-semibold px-2.5 py-1 rounded-lg bg-white/90 backdrop-blur-sm border border-amber-300/70 text-amberwarm shadow-xs';
    } else {
      dom.caption.className =
        'inline-block leading-snug text-[11px] sm:text-xs font-semibold px-2.5 py-1 rounded-lg bg-white/90 backdrop-blur-sm border border-slate-200 text-slate-600 shadow-xs';
    }
  }

  function updateUnitOverlay(physState) {
    if (!dom.unitOverlayDesktop || !dom.unitOverlayMobile) return;
    if (!activeUnit || typeof activeUnit.updateOverlay !== 'function') {
      dom.unitOverlayDesktop.style.opacity = '0';
      dom.unitOverlayMobile.classList.add('hidden');
      return;
    }
    var alpha = typeof activeUnit.getOverlayAlpha === 'function'
      ? MathUtil.clamp(activeUnit.getOverlayAlpha(state.lens), 0, 1)
      : 0;

    dom.unitOverlayDesktop.style.opacity = alpha.toFixed(3);
    if (alpha > 0.25) {
      dom.unitOverlayMobile.classList.remove('hidden');
      dom.unitOverlayMobile.style.opacity = alpha.toFixed(3);
    } else {
      dom.unitOverlayMobile.classList.add('hidden');
      dom.unitOverlayMobile.style.opacity = '0';
    }

    activeUnit.updateOverlay(
      { desktop: dom.unitOverlayDesktop, mobile: dom.unitOverlayMobile },
      physState,
      state.lens
    );
  }

  function renderFrame() {
    if (!activeUnit || !ctx) return;
    var w = state.canvasWidth;
    var h = state.canvasHeight;
    var physState = activeUnit.computeState(state.time);

    ctx.clearRect(0, 0, w, h);
    activeUnit.render(ctx, w, h, physState, state.lens, {
      isDragging: state.isDraggingCanvas,
      activeKeyPointId: getActiveKeyPointId(),
      isPlaying: state.isPlaying
    });

    updateCaption(physState);
    updateUnitOverlay(physState);
  }

  function tick(ts) {
    if (lastFrameTs === null) lastFrameTs = ts;
    var rawDt = Math.min((ts - lastFrameTs) / 1000, 0.05);
    lastFrameTs = ts;

    var needsRender = false;

    if (state.lensAnim) {
      var elapsed = ts - state.lensAnim.startTime;
      var u = MathUtil.clamp(elapsed / state.lensAnim.duration, 0, 1);
      var eased = 1 - Math.pow(1 - u, 3);
      state.lens = MathUtil.lerp(state.lensAnim.from, state.lensAnim.to, eased);
      if (u >= 1) {
        state.lens = state.lensAnim.to;
        state.lensAnim = null;
      }
      updateLensUI();
      needsRender = true;
    }

    if (activeUnit && state.isPlaying && !state.isDraggingCanvas) {
      var speed = state.isSlow ? SLOW_SPEED_FACTOR : 1.0;
      if (state.endPause > 0) {
        state.endPause -= rawDt;
        if (state.endPause <= 0) {
          state.endPause = 0;
          state.time = 0;
          updateTimeUI();
          needsRender = true;
        }
      } else {
        state.time += rawDt * speed;
        if (state.time >= activeUnit.duration) {
          state.time = activeUnit.duration;
          state.endPause = END_LOOP_HOLD_SEC;
        }
        updateTimeUI();
        needsRender = true;
      }
    }

    if (needsRender) {
      renderFrame();
    }

    requestAnimationFrame(tick);
  }

  /* -------------------------------------------------------------------------
   * Unit Selection, Live Parameter Refresh & Event Wiring
   * ------------------------------------------------------------------------- */
  function refreshUnit(opts) {
    if (!activeUnit) return;
    opts = opts || {};

    var prevDuration = opts.prevDuration || activeUnit.duration || 1;
    var newDuration = Math.max(0.05, activeUnit.duration || 1);

    if (opts.timeMode === 'reset') {
      state.time = 0;
      state.endPause = 0;
    } else if (opts.timeMode === 'keypoint' && activeUnit.keyPoints && activeUnit.keyPoints.length) {
      state.time = activeUnit.keyPoints[0].time;
      state.endPause = 0;
    } else if (opts.timeMode === 'preserveRatio') {
      var ratio = MathUtil.clamp(state.time / Math.max(0.05, prevDuration), 0, 1);
      state.time = MathUtil.clamp(ratio * newDuration, 0, newDuration);
    } else {
      state.time = MathUtil.clamp(state.time, 0, newDuration);
    }

    var kpKey = (activeUnit.keyPoints || [])
      .map(function (k) { return k.id + ':' + k.label + ':' + (k.time / newDuration).toFixed(3); })
      .join('|');
    if (kpKey !== lastKeyPointsKey) {
      lastKeyPointsKey = kpKey;
      renderKeyPointControls(activeUnit);
    }

    updateTimeUI();
    renderFrame();
  }

  function selectUnit(rawUnitId, opts) {
    opts = opts || {};
    var resolvedId = resolveUnitId(rawUnitId) || rawUnitId;
    var target = null;
    for (var i = 0; i < units.length; i++) {
      if (units[i].id === resolvedId && units[i].status === 'available') {
        target = units[i];
        break;
      }
    }
    if (!target) return;

    if (activeUnit && typeof activeUnit.onDeactivate === 'function') {
      activeUnit.onDeactivate();
    }

    activeUnit = target;
    lastLegendKey = '';
    lastKeyPointsKey = '';
    paramPanelOverride = null;
    lastAutoParamOpen = false;
    state.time = target.defaultTime || 0;
    state.endPause = 0;
    state.isPlaying = target.autoPlay !== false;
    state.lens = 0;
    state.lensAnim = null;

    var displayCode = target.code || target.id;
    dom.currentUnitLabel.textContent = displayCode + '. ' + target.title;
    dom.problemSubtitle.textContent = target.subtitle || '';
    document.title = displayCode + '. ' + target.title + ' | Sagredo';

    if (opts.updateUrl !== false) {
      syncUrlParam(target.id);
    }

    dom.unitOverlayDesktop.innerHTML = '';
    dom.unitOverlayMobile.innerHTML = '';
    if (typeof target.mountOverlay === 'function') {
      target.mountOverlay({ desktop: dom.unitOverlayDesktop, mobile: dom.unitOverlayMobile });
    }

    dom.unitParamPanel.innerHTML = '';
    if (typeof target.mountParamPanel === 'function') {
      target.mountParamPanel(dom.unitParamPanel, {
        refreshUnit: refreshUnit,
        getState: function () { return Sagredo.getState(); },
        setPlaying: function (playing) {
          state.isPlaying = !!playing;
          state.endPause = 0;
          updatePlaybackUI();
        }
      });
    }

    renderUnitMenu();
    renderPerspectiveControls(target);
    renderProblemStatement(target);
    renderKeyPointControls(target);
    renderLegend(target, state.lens);
    updatePlaybackUI();
    updateTimeUI();
    updateLensUI();
    requestAnimationFrame(resizeCanvas);
  }

  function scrubFromPointerEvent(e) {
    if (!activeUnit || typeof activeUnit.timeFromCanvasPoint !== 'function') return;
    var rect = dom.canvas.getBoundingClientRect();
    var cx = e.clientX - rect.left;
    var cy = e.clientY - rect.top;
    var newTime = activeUnit.timeFromCanvasPoint(cx, cy, state.canvasWidth, state.canvasHeight, state.lens);
    if (typeof newTime === 'number' && !isNaN(newTime)) {
      state.time = MathUtil.clamp(newTime, 0, activeUnit.duration);
      state.endPause = 0;
      updateTimeUI();
      renderFrame();
    }
  }

  function bindEvents() {
    dom.menuTrigger.addEventListener('click', function (e) {
      e.stopPropagation();
      setMenuOpen(!state.menuOpen);
    });

    if (dom.btnPrevUnit) {
      dom.btnPrevUnit.addEventListener('click', function () {
        var avail = getAvailableUnits();
        for (var i = 1; i < avail.length; i++) {
          if (activeUnit && avail[i].id === activeUnit.id) {
            selectUnit(avail[i - 1].id);
            break;
          }
        }
      });
    }

    if (dom.btnNextUnit) {
      dom.btnNextUnit.addEventListener('click', function () {
        var avail = getAvailableUnits();
        for (var i = 0; i < avail.length - 1; i++) {
          if (activeUnit && avail[i].id === activeUnit.id) {
            selectUnit(avail[i + 1].id);
            break;
          }
        }
      });
    }

    document.addEventListener('click', function (e) {
      if (state.menuOpen && !dom.menuRoot.contains(e.target)) {
        setMenuOpen(false);
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && state.menuOpen) {
        setMenuOpen(false);
        dom.menuTrigger.focus();
      } else if (e.key === ' ' && e.target.tagName !== 'INPUT' && e.target.tagName !== 'BUTTON') {
        e.preventDefault();
        togglePlayPause();
      }
    });

    dom.btnParamToggle.addEventListener('click', function () {
      var currentlyOpen = !dom.unitParamPanel.classList.contains('hidden');
      paramPanelOverride = !currentlyOpen;
      syncParamPanelVisibility();
    });

    function togglePlayPause() {
      if (!activeUnit) return;
      if (!state.isPlaying && state.time >= activeUnit.duration - 0.005) {
        state.time = 0;
      }
      state.isPlaying = !state.isPlaying;
      state.endPause = 0;
      updatePlaybackUI();
      renderFrame();
    }

    dom.btnPlayPause.addEventListener('click', togglePlayPause);

    dom.btnSlow.addEventListener('click', function () {
      state.isSlow = !state.isSlow;
      updatePlaybackUI();
    });

    dom.btnReset.addEventListener('click', function () {
      if (!activeUnit) return;
      state.time = activeUnit.defaultTime || 0;
      state.endPause = 0;
      state.isPlaying = true;
      updatePlaybackUI();
      updateTimeUI();
      renderFrame();
    });

    dom.timeSlider.addEventListener('input', function () {
      if (!activeUnit) return;
      state.isPlaying = false;
      state.endPause = 0;
      state.time = (parseFloat(dom.timeSlider.value) / 1000) * activeUnit.duration;
      updatePlaybackUI();
      updateTimeUI();
      renderFrame();
    });

    dom.canvas.addEventListener('pointerdown', function (e) {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      state.isDraggingCanvas = true;
      state.isPlaying = false;
      state.endPause = 0;
      dom.canvas.classList.add('is-dragging');
      if (dom.canvas.setPointerCapture) {
        try { dom.canvas.setPointerCapture(e.pointerId); } catch (_) {}
      }
      if (!state.hasInteractedCanvas) {
        state.hasInteractedCanvas = true;
        dom.dragHint.style.opacity = '0';
      }
      updatePlaybackUI();
      scrubFromPointerEvent(e);
    });

    dom.canvas.addEventListener('pointermove', function (e) {
      if (!state.isDraggingCanvas) return;
      scrubFromPointerEvent(e);
    });

    function endCanvasDrag(e) {
      if (!state.isDraggingCanvas) return;
      state.isDraggingCanvas = false;
      dom.canvas.classList.remove('is-dragging');
      if (dom.canvas.releasePointerCapture && e && e.pointerId !== undefined) {
        try { dom.canvas.releasePointerCapture(e.pointerId); } catch (_) {}
      }
      renderFrame();
    }

    dom.canvas.addEventListener('pointerup', endCanvasDrag);
    dom.canvas.addEventListener('pointercancel', endCanvasDrag);

    dom.lensSlider.addEventListener('input', function () {
      setLensImmediate(parseFloat(dom.lensSlider.value) / 100);
    });

    if (typeof ResizeObserver !== 'undefined') {
      var ro = new ResizeObserver(function () {
        resizeCanvas();
        repositionTags();
      });
      ro.observe(dom.canvasStage);
      ro.observe(dom.problemStatement);
    } else {
      window.addEventListener('resize', function () {
        resizeCanvas();
        repositionTags();
      });
    }

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () {
        repositionTags();
        renderFrame();
      });
    }
  }

  /* -------------------------------------------------------------------------
   * Public Plugin API (window.Sagredo)
   * ------------------------------------------------------------------------- */
  var Sagredo = {
    math: MathUtil,
    draw: DrawUtil,

    registerCatalog: function (cat) {
      if (!cat) return;
      catalog.chapters = Array.isArray(cat.chapters) ? cat.chapters.slice() : [];
      catalog.units = Array.isArray(cat.units) ? cat.units.slice() : [];
    },

    registerUnit: function (unitDef) {
      if (!unitDef || !unitDef.id) return;
      // Enrich with catalog metadata (chapter, order, code, aliases)
      var catEntry = findCatalogEntry(unitDef.id);
      if (catEntry) {
        unitDef.chapter = unitDef.chapter || catEntry.chapter;
        unitDef.order = unitDef.order || catEntry.order;
        unitDef.code = unitDef.code || catEntry.id;
        unitDef.aliases = unitDef.aliases || catEntry.aliases || [];
      } else {
        unitDef.code = unitDef.code || unitDef.id;
      }

      for (var i = 0; i < units.length; i++) {
        if (units[i].id === unitDef.id) {
          units[i] = unitDef;
          return;
        }
      }
      units.push(unitDef);
    },

    getUnits: function () {
      return getSortedUnits();
    },

    selectUnit: selectUnit,

    refreshUnit: refreshUnit,

    setLens: setLensImmediate,

    getState: function () {
      return {
        unitId: activeUnit ? activeUnit.id : null,
        time: state.time,
        lens: state.lens,
        isPlaying: state.isPlaying,
        isSlow: state.isSlow
      };
    },

    init: function () {
      if (booted) return;
      booted = true;
      cacheDom();
      bindEvents();
      resizeCanvas();

      // Check URL ?unit=1-1 (supports aliases like ?unit=projectile)
      var initialId = null;
      try {
        var sp = new URLSearchParams(window.location.search);
        var qUnit = sp.get('unit');
        if (qUnit) {
          initialId = resolveUnitId(qUnit);
        }
      } catch (_) {}

      var avail = getAvailableUnits();
      var chosen = null;
      if (initialId) {
        for (var i = 0; i < avail.length; i++) {
          if (avail[i].id === initialId) { chosen = avail[i]; break; }
        }
      }
      if (!chosen && avail.length) {
        chosen = avail[0];
      }

      if (chosen) {
        selectUnit(chosen.id, { updateUrl: false });
      } else {
        renderUnitMenu();
      }

      requestAnimationFrame(tick);
    }
  };

  global.Sagredo = Sagredo;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', Sagredo.init);
  } else {
    setTimeout(Sagredo.init, 0);
  }
})(window);
