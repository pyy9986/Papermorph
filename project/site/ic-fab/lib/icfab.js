// Shared IC Fabrication interactive diagram & semiconductor process components for 《集成电路制造工艺 · 薄膜与光刻》.
// Loaded right after engine.js. All globals are prefixed with ICF_ / icf* to avoid clashing with engine globals.
'use strict';

const ICF_COL = {
  metal: '#f4a48c',   // Metal / heat / photoresist / warm accent
  beam:  '#86c9e8',   // Plasma / ion beam / electron / cold accent
  light: '#f3c95c',   // Exposure light / active film / highlight
  good:  '#8fd6b0',   // Conformal / pass / optimal window
  bad:   '#e88686',   // Void / defect / stress / violation
  purp:  '#bba8ee',   // Dielectric / oxide / optics helper
  si:    '#6d847c',   // Silicon wafer substrate
  dim:   '#b5c4be',   // Axes / guides / captions
  chalk: '#f2efe6',   // Primary ink
  card:  '#243530',   // Card background
};

// Reusable chapter helpers in library scope (can also be called directly by chapters)
function icfDur(t0, want, D) {
  return Math.max(0.35, Math.min(want, (D || 10) - t0 - 0.15));
}

function icfPtsToD(pts, px, py) {
  return pts.map(([a, b], i) => `${i ? 'L' : 'M'}${px(a).toFixed(1)} ${py(b).toFixed(1)}`).join(' ');
}

function icfDrawAxes(parent, x, y, w, h, {
  minX = 0, maxX = 1, minY = 0, maxY = 1,
  xLab = '', yLab = '', ticksX = 4, ticksY = 4,
  fmtX = v => v.toFixed(1), fmtY = v => v.toFixed(1),
  showZeroY = false,
} = {}) {
  const px = u => x + ((u - minX) / (maxX - minX)) * w;
  const py = u => y + h - ((u - minY) / (maxY - minY)) * h;
  for (let i = 1; i <= ticksX; i++) {
    const v = minX + ((maxX - minX) * i) / ticksX;
    mk('line', { x1: px(v), y1: y, x2: px(v), y2: y + h, stroke: ICF_COL.dim, 'stroke-opacity': 0.14, 'stroke-width': 1.3 }, parent);
  }
  for (let i = 1; i <= ticksY; i++) {
    const v = minY + ((maxY - minY) * i) / ticksY;
    mk('line', { x1: x, y1: py(v), x2: x + w, y2: py(v), stroke: ICF_COL.dim, 'stroke-opacity': 0.14, 'stroke-width': 1.3 }, parent);
  }
  mk('path', { d: `M${x} ${y} V${y + h} H${x + w}`, stroke: ICF_COL.chalk, 'stroke-width': 2.5, fill: 'none' }, parent);
  for (let i = 0; i <= ticksX; i++) {
    const v = minX + ((maxX - minX) * i) / ticksX;
    mk('line', { x1: px(v), y1: y + h, x2: px(v), y2: y + h + 7, stroke: ICF_COL.chalk, 'stroke-width': 2 }, parent);
    T(parent, fmtX(v), { x: px(v), y: y + h + 26, size: 17, fill: ICF_COL.dim, anchor: 'middle' });
  }
  for (let i = showZeroY ? 0 : 1; i <= ticksY; i++) {
    const v = minY + ((maxY - minY) * i) / ticksY;
    mk('line', { x1: x - 7, y1: py(v), x2: x, y2: py(v), stroke: ICF_COL.chalk, 'stroke-width': 2 }, parent);
    T(parent, fmtY(v), { x: x - 12, y: py(v) + 6, size: 17, fill: ICF_COL.dim, anchor: 'end' });
  }
  if (xLab) T(parent, xLab, { x: x + w * 0.5, y: y + h + 54, size: 20, fill: ICF_COL.chalk, weight: 600, anchor: 'middle' });
  if (yLab) T(parent, yLab, { x: x - 10, y: y - 14, size: 19, fill: ICF_COL.chalk, weight: 600, anchor: 'start' });
  return { px, py };
}

function icfArrow(parent, x1, y1, x2, y2, { color = ICF_COL.light, width = 2.6, head = 10, dash = '' } = {}) {
  const dx = x2 - x1, dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len, uy = dy / len;
  const bx = x2 - ux * head, by = y2 - uy * head;
  const px = -uy * (head * 0.48), py = ux * (head * 0.48);
  const g = G(parent);
  const attrs = { x1, y1, x2: bx, y2: by, stroke: color, 'stroke-width': width, 'stroke-linecap': 'round' };
  if (dash) attrs['stroke-dasharray'] = dash;
  mk('line', attrs, g);
  mk('polygon', {
    points: `${x2.toFixed(1)},${y2.toFixed(1)} ${(bx + px).toFixed(1)},${(by + py).toFixed(1)} ${(bx - px).toFixed(1)},${(by - py).toFixed(1)}`,
    fill: color,
  }, g);
  return g;
}

// Helper to bind a horizontal interactive slider knob that works both in deterministic .to() and live pointer/keyboard mode.
function icfBindKnob(hitEl, { min, max, step = 0.05, getVal, setVal, trackX, trackW, onUpdate }) {
  let active = false;
  let pointerId = null;
  const clamp = v => Math.max(min, Math.min(max, v));
  const quant = v => Math.round(clamp(v) / step) * step;
  const fromClientX = clientX => {
    const svg = hitEl.ownerSVGElement;
    const rect = hitEl.parentNode.getBoundingClientRect();
    if (!svg || !rect.width) return getVal();
    const k = trackW / Math.max(1, rect.width);
    const localX = (clientX - rect.left) * k + trackX;
    const frac = (localX - trackX) / trackW;
    return quant(min + frac * (max - min));
  };
  const onDown = e => {
    if (!active) return;
    pointerId = e.pointerId;
    try { hitEl.setPointerCapture(pointerId); } catch (_) {}
    const nv = fromClientX(e.clientX);
    setVal(nv);
    if (onUpdate) onUpdate(nv);
    e.preventDefault();
  };
  const onMove = e => {
    if (!active || pointerId !== e.pointerId) return;
    const nv = fromClientX(e.clientX);
    setVal(nv);
    if (onUpdate) onUpdate(nv);
    e.preventDefault();
  };
  const onUp = () => { pointerId = null; };
  const onKey = e => {
    if (!active) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      const nv = quant(getVal() + step);
      setVal(nv); if (onUpdate) onUpdate(nv); e.preventDefault();
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      const nv = quant(getVal() - step);
      setVal(nv); if (onUpdate) onUpdate(nv); e.preventDefault();
    }
  };
  hitEl.addEventListener('pointerdown', onDown);
  hitEl.addEventListener('pointermove', onMove);
  hitEl.addEventListener('pointerup', onUp);
  hitEl.addEventListener('pointercancel', onUp);
  hitEl.addEventListener('keydown', onKey);
  return {
    enable(on = true) {
      active = !!on;
      hitEl.classList.toggle('live', active);
      hitEl.setAttribute('tabindex', active ? '0' : '-1');
      if (!active) pointerId = null;
    },
    destroy() {
      hitEl.removeEventListener('pointerdown', onDown);
      hitEl.removeEventListener('pointermove', onMove);
      hitEl.removeEventListener('pointerup', onUp);
      hitEl.removeEventListener('pointercancel', onUp);
      hitEl.removeEventListener('keydown', onKey);
    },
  };
}

// ---------- ch01 component: Step Coverage & Trench Gap-Fill Explorer ----------
// Drawn in a 680x470 local box centered at (x, y) top-left.
// Supports deterministic .to(sc) for animations and .live() for interactive slider/keyboard control.
function icfStepCoverageExplorer(parent, { x = 760, y = 165, w = 720, h = 480, ar = 2.0, initSc = 0.40 } = {}) {
  const g = G(parent, { x, y });
  mk('rect', { x: 0, y: 0, width: w, height: h, rx: 14, fill: ICF_COL.card, stroke: ICF_COL.dim, 'stroke-width': 2, 'stroke-opacity': 0.55 }, g);
  T(g, '台阶覆盖与沟槽填充截面模拟', { x: 28, y: 40, size: 22, fill: ICF_COL.chalk, weight: 700 });
  const badgeBg = mk('rect', { x: w - 188, y: 16, width: 160, height: 34, rx: 17, fill: ICF_COL.bad, opacity: 0.22 }, g);
  const badgeTxt = T(g, '非共形 · 易断', { x: w - 108, y: 40, size: 17, fill: ICF_COL.bad, weight: 700, anchor: 'middle' });

  // Trench geometry in local coordinates
  const cx = w * 0.5;
  const topY = 178;
  const trW = 140;
  const trH = Math.min(182, Math.max(100, trW * ar * 0.62));
  const botY = topY + trH;
  const leftX = 76, rightX = w - 76;
  const tTop = 36;

  // Silicon substrate with trench cutout
  const siD = `M${leftX} ${topY} H${cx - trW / 2} V${botY} H${cx + trW / 2} V${topY} H${rightX} V${botY + 52} H${leftX} Z`;
  mk('path', { d: siD, fill: ICF_COL.si, 'fill-opacity': 0.58, stroke: ICF_COL.chalk, 'stroke-width': 2 }, g);
  T(g, 'Si 衬底 / 下层台阶', { x: cx, y: botY + 33, size: 17, fill: ICF_COL.chalk, anchor: 'middle', weight: 600 });

  // Dynamic thin-film layer path (outer polygon of film + inner cavity)
  const filmPath = mk('path', { d: '', fill: ICF_COL.light, 'fill-opacity': 0.42, stroke: ICF_COL.light, 'stroke-width': 2.5, 'stroke-linejoin': 'round' }, g);
  const voidPath = mk('ellipse', { cx, cy: topY + trH * 0.54, rx: 0, ry: 0, fill: ICF_COL.bad, 'fill-opacity': 0.32, stroke: ICF_COL.bad, 'stroke-width': 2, 'stroke-dasharray': '5 4', opacity: 0 }, g);
  const voidLbl = T(g, 'Keyhole 空洞', { x: cx, y: topY + trH * 0.54 + 6, size: 16, fill: ICF_COL.bad, weight: 700, anchor: 'middle', opacity: 0 });

  // Dimension callouts
  const dimG = G(g);
  mk('line', { x1: leftX + 46, y1: topY - tTop, x2: leftX + 46, y2: topY, stroke: ICF_COL.chalk, 'stroke-width': 2 }, dimG);
  mk('line', { x1: leftX + 38, y1: topY - tTop, x2: leftX + 54, y2: topY - tTop, stroke: ICF_COL.chalk, 'stroke-width': 2 }, dimG);
  T(dimG, 'Ttop', { x: leftX + 60, y: topY - tTop / 2 + 6, size: 16, fill: ICF_COL.chalk, weight: 600 });
  const sideLine = mk('line', { x1: cx - trW / 2, y1: topY + trH * 0.48, x2: cx - trW / 2 + 16, y2: topY + trH * 0.48, stroke: ICF_COL.beam, 'stroke-width': 3 }, dimG);
  const sideTxt = T(dimG, 'Tside', { x: cx - trW / 2 + 24, y: topY + trH * 0.48 + 6, size: 15, fill: ICF_COL.beam, weight: 700 });

  // Slider track at bottom of card
  const trackX = 64, trackW = w - 128, trackY = h - 54;
  mk('line', { x1: trackX, y1: trackY, x2: trackX + trackW, y2: trackY, stroke: ICF_COL.dim, 'stroke-opacity': 0.35, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const fillBar = mk('line', { x1: trackX, y1: trackY, x2: trackX, y2: trackY, stroke: ICF_COL.light, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  // Target zone highlight [0.85, 1.0]
  const z0 = trackX + ((0.85 - 0.15) / (1.0 - 0.15)) * trackW;
  mk('rect', { x: z0, y: trackY - 12, width: trackX + trackW - z0, height: 24, rx: 4, fill: ICF_COL.good, opacity: 0.18 }, g);
  const knob = mk('circle', { cx: trackX, cy: trackY, r: 13, fill: ICF_COL.light, stroke: COL.board, 'stroke-width': 3 }, g);
  const hitEl = mk('rect', { x: trackX - 18, y: trackY - 26, width: trackW + 36, height: 52, fill: 'transparent', class: 'icf-knob-hit' }, g);
  hitEl.setAttribute('role', 'slider');
  hitEl.setAttribute('aria-label', '台阶覆盖率 SC');

  const readTxt = T(g, '', { x: w * 0.5, y: h - 82, size: 19, fill: ICF_COL.chalk, weight: 600, anchor: 'middle' });
  T(g, '15%', { x: trackX, y: trackY + 30, size: 15, fill: ICF_COL.dim, anchor: 'middle' });
  T(g, '50%', { x: trackX + ((0.5 - 0.15) / 0.85) * trackW, y: trackY + 30, size: 15, fill: ICF_COL.dim, anchor: 'middle' });
  T(g, '85%', { x: z0, y: trackY + 30, size: 15, fill: ICF_COL.good, anchor: 'middle', weight: 700 });
  T(g, '100% 共形', { x: trackX + trackW, y: trackY + 30, size: 15, fill: ICF_COL.good, anchor: 'end', weight: 700 });

  let curSc = Math.round(initSc * 20) / 20;
  let lastKey = '';

  function render(scRaw) {
    const sc = Math.max(0.15, Math.min(1.0, Math.round(scRaw * 100) / 100));
    const key = sc.toFixed(2);
    if (key === lastKey) return;
    lastKey = key;
    curSc = sc;

    const tSide = tTop * sc;
    const tBot = tTop * (0.20 + 0.80 * sc);
    // Bread-loafing overhang increases when SC is low
    const bread = (1 - sc) * 32;
    const hw = trW / 2;
    const lLip = cx - hw + Math.min(hw - 12, tSide + bread);
    const rLip = cx + hw - Math.min(hw - 12, tSide + bread);
    const lWall = cx - hw + tSide;
    const rWall = cx + hw - tSide;
    const botFilm = botY - tBot;
    const lCornerY = topY - tTop * (0.4 + 0.6 * sc);

    const d = [
      `M${leftX} ${topY}`,
      `V${topY - tTop}`,
      `H${cx - hw - 10}`,
      `Q${cx - hw + bread * 0.45} ${topY - tTop - bread * 0.16} ${lLip.toFixed(1)} ${(lCornerY + 12).toFixed(1)}`,
      `Q${lWall.toFixed(1)} ${(topY + 26).toFixed(1)} ${lWall.toFixed(1)} ${botFilm.toFixed(1)}`,
      `H${rWall.toFixed(1)}`,
      `Q${rWall.toFixed(1)} ${(topY + 26).toFixed(1)} ${rLip.toFixed(1)} ${(lCornerY + 12).toFixed(1)}`,
      `Q${cx + hw - bread * 0.45} ${topY - tTop - bread * 0.16} ${cx + hw + 10} ${topY - tTop}`,
      `H${rightX}`,
      `V${topY}`,
      `H${cx + hw}`,
      `V${botY}`,
      `H${cx - hw}`,
      `V${topY}`,
      'Z',
    ].join(' ');
    filmPath.setAttribute('d', d);

    const hasVoid = sc < 0.52;
    voidPath.setAttribute('opacity', hasVoid ? '1' : '0');
    voidLbl.setAttribute('opacity', hasVoid ? '1' : '0');
    if (hasVoid) {
      const kVoid = Math.max(0.15, (0.52 - sc) / 0.37);
      voidPath.setAttribute('rx', (16 + kVoid * 24).toFixed(1));
      voidPath.setAttribute('ry', (24 + kVoid * 32).toFixed(1));
    } else {
      voidPath.setAttribute('rx', '0');
      voidPath.setAttribute('ry', '0');
    }

    sideLine.setAttribute('x2', (cx - hw + tSide).toFixed(1));
    sideTxt.setAttribute('x', (cx - hw + tSide + 8).toFixed(1));

    const kx = trackX + ((sc - 0.15) / 0.85) * trackW;
    knob.setAttribute('cx', kx.toFixed(1));
    fillBar.setAttribute('x2', kx.toFixed(1));

    const good = sc >= 0.85;
    const mid = sc >= 0.52 && sc < 0.85;
    const col = good ? ICF_COL.good : (mid ? ICF_COL.light : ICF_COL.bad);
    const label = good ? '共形优良 (ALD/LPCVD)' : (mid ? '中等覆盖 (PECVD)' : '非共形 · 易生空洞');
    badgeBg.setAttribute('fill', col);
    badgeTxt.setAttribute('fill', col);
    badgeTxt.textContent = label;
    filmPath.setAttribute('stroke', col);
    filmPath.setAttribute('fill', col);
    fillBar.setAttribute('stroke', col);
    knob.setAttribute('fill', col);
    readTxt.textContent = `当前台阶覆盖率 SC = ${Math.round(sc * 100)}%   (Tside = ${(tSide).toFixed(0)} nm, Ttop = ${tTop} nm, AR = ${ar.toFixed(1)})`;
    hitEl.setAttribute('aria-valuenow', String(Math.round(sc * 100)));
  }

  render(curSc);

  let onChange = null;
  const knobCtrl = icfBindKnob(hitEl, {
    min: 0.15, max: 1.0, step: 0.05,
    getVal: () => curSc,
    setVal: v => { render(v); },
    trackX, trackW,
    onUpdate: v => { if (onChange) onChange(v); },
  });

  return {
    g,
    hitEl,
    getSc: () => curSc,
    to(sc) { render(sc); },
    live(on = true, cb = null) {
      onChange = cb;
      knobCtrl.enable(on);
    },
    destroy() { knobCtrl.destroy(); },
  };
}

// Shared quiz task wrapper for interactive slider components (matches Papermorph quiz build(body, api) contract).
function icfSliderTask(fig, { getVal, step = 0.05, min = 0, max = 1, format, predicate, why, hintMsg, answerVal, hint }) {
  return (body, api) => {
    const status = document.createElement('div');
    status.style.cssText = 'margin:8px 0 4px;font-size:17px;color:#b5c4be;';
    const updateStatus = () => {
      status.textContent = format(getVal());
    };
    body.appendChild(status);
    fig.live(true, updateStatus);
    updateStatus();
    return {
      check() {
        const ok = !!predicate(getVal());
        api.grade(ok, ok ? why : hintMsg);
      },
      reveal() {
        fig.to(answerVal);
        updateStatus();
      },
      lock() {
        fig.live(false);
      },
      key(e) {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
          e.preventDefault();
          fig.to(Math.max(min, Math.round((getVal() - step) * 1000) / 1000));
          updateStatus();
          return true;
        }
        if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
          e.preventDefault();
          fig.to(Math.min(max, Math.round((getVal() + step) * 1000) / 1000));
          updateStatus();
          return true;
        }
        return false;
      },
      hint: hint || '拖动图上滑块或按 ← / → 调整，按 Enter 检查',
    };
  };
}

// ---------- ch02 component: CVD Arrhenius Rate-Limiting Regime Explorer ----------
// Plots log(Deposition Rate) vs 1000/T (K^-1) with interactive temperature slider T in [300, 1000] C.
function icfCvdRateExplorer(parent, { x = 745, y = 165, w = 755, h = 505, initT = 780 } = {}) {
  const g = G(parent, { x, y });
  mk('rect', { x: 0, y: 0, width: w, height: h, rx: 14, fill: ICF_COL.card, stroke: ICF_COL.dim, 'stroke-width': 2, 'stroke-opacity': 0.55 }, g);
  T(g, 'CVD 阿伦尼乌斯速率曲线与控速区', { x: 28, y: 40, size: 22, fill: ICF_COL.chalk, weight: 700 });
  const badgeBg = mk('rect', { x: w - 218, y: 16, width: 190, height: 34, rx: 17, fill: ICF_COL.metal, opacity: 0.22 }, g);
  const badgeTxt = T(g, '质量输运控速', { x: w - 123, y: 40, size: 17, fill: ICF_COL.metal, weight: 700, anchor: 'middle' });

  // Plot region: xAxis = 1000/T(K) from 0.78 (1009 C) to 1.75 (298 C)
  const px0 = 88, py0 = 78, pw = w - 135, ph = 282;
  const minInv = 0.78, maxInv = 1.75;
  const minLog = -2.2, maxLog = 0.6;
  const rateOf = tempC => {
    const tk = tempC + 273.15;
    // Normalized surface reaction rate ks (Arrhenius, Ea/R ~ 6800 K) vs gas diffusion rate kg ~ 1.8
    const ks = 1.6e3 * Math.exp(-6800 / tk);
    const kg = 1.7;
    return 1 / (1 / ks + 1 / kg);
  };
  const invOf = tempC => 1000 / (tempC + 273.15);

  const px = inv => px0 + ((inv - minInv) / (maxInv - minInv)) * pw;
  const py = lg => py0 + ph - ((lg - minLog) / (maxLog - minLog)) * ph;

  // Shaded regimes: T >= 650 C => inv <= 1.083 (mass transport); T <= 600 C => inv >= 1.145 (surface reaction)
  const xMassEnd = px(invOf(630));
  mk('rect', { x: px0, y: py0, width: xMassEnd - px0, height: ph, fill: ICF_COL.metal, opacity: 0.11 }, g);
  mk('rect', { x: xMassEnd, y: py0, width: px0 + pw - xMassEnd, height: ph, fill: ICF_COL.good, opacity: 0.11 }, g);
  mk('line', { x1: xMassEnd, y1: py0, x2: xMassEnd, y2: py0 + ph, stroke: ICF_COL.light, 'stroke-width': 2, 'stroke-dasharray': '6 5' }, g);

  T(g, '高温 · 质量输运控速', { x: (px0 + xMassEnd) * 0.5, y: py0 + 26, size: 16, fill: ICF_COL.metal, weight: 700, anchor: 'middle' });
  T(g, '低温 · 表面反应控速', { x: (xMassEnd + px0 + pw) * 0.5, y: py0 + 26, size: 16, fill: ICF_COL.good, weight: 700, anchor: 'middle' });
  T(g, 'APCVD', { x: (px0 + xMassEnd) * 0.5, y: py0 + ph - 16, size: 16, fill: ICF_COL.dim, anchor: 'middle' });
  T(g, 'LPCVD / PECVD', { x: (xMassEnd + px0 + pw) * 0.5, y: py0 + ph - 16, size: 16, fill: ICF_COL.dim, anchor: 'middle' });

  // Axes
  mk('path', { d: `M${px0} ${py0} V${py0 + ph} H${px0 + pw}`, stroke: ICF_COL.chalk, 'stroke-width': 2.4, fill: 'none' }, g);
  T(g, 'log(R)', { x: px0 - 12, y: py0 - 10, size: 17, fill: ICF_COL.chalk, weight: 600, anchor: 'start' });
  T(g, '1000 / T  (K⁻¹)  →  温度降低', { x: px0 + pw * 0.5, y: py0 + ph + 26, size: 15, fill: ICF_COL.dim, anchor: 'middle' });

  // Curve
  const pts = [];
  for (let t = 300; t <= 1000; t += 10) {
    const r = rateOf(t);
    pts.push([invOf(t), Math.max(minLog, Math.min(maxLog, Math.log10(r)))]);
  }
  mk('path', { d: icfPtsToD(pts, px, py), stroke: ICF_COL.light, 'stroke-width': 4, fill: 'none', 'stroke-linecap': 'round' }, g);

  const dropLine = mk('line', { x1: px0, y1: py0, x2: px0, y2: py0 + ph, stroke: ICF_COL.beam, 'stroke-width': 1.8, 'stroke-dasharray': '4 4' }, g);
  const dot = mk('circle', { cx: px0, cy: py0, r: 9, fill: ICF_COL.beam, stroke: COL.board, 'stroke-width': 2.5 }, g);

  // Slider track
  const trackX = 64, trackW = w - 128, trackY = h - 42;
  const minT = 300, maxT = 1000;
  mk('line', { x1: trackX, y1: trackY, x2: trackX + trackW, y2: trackY, stroke: ICF_COL.dim, 'stroke-opacity': 0.35, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const zEnd = trackX + ((600 - minT) / (maxT - minT)) * trackW;
  mk('rect', { x: trackX, y: trackY - 11, width: zEnd - trackX, height: 22, rx: 4, fill: ICF_COL.good, opacity: 0.2 }, g);
  const fillBar = mk('line', { x1: trackX, y1: trackY, x2: trackX, y2: trackY, stroke: ICF_COL.beam, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const knob = mk('circle', { cx: trackX, cy: trackY, r: 12, fill: ICF_COL.beam, stroke: COL.board, 'stroke-width': 3 }, g);
  const hitEl = mk('rect', { x: trackX - 18, y: trackY - 24, width: trackW + 36, height: 48, fill: 'transparent', class: 'icf-knob-hit' }, g);
  hitEl.setAttribute('role', 'slider');
  hitEl.setAttribute('aria-label', 'CVD 反应温度');

  const readTxt = T(g, '', { x: w * 0.5, y: h - 66, size: 17, fill: ICF_COL.chalk, weight: 600, anchor: 'middle' });
  T(g, '300℃', { x: trackX, y: trackY + 28, size: 15, fill: ICF_COL.good, anchor: 'middle' });
  T(g, '600℃', { x: zEnd, y: trackY + 28, size: 15, fill: ICF_COL.good, anchor: 'middle', weight: 700 });
  T(g, '1000℃', { x: trackX + trackW, y: trackY + 28, size: 15, fill: ICF_COL.metal, anchor: 'end' });

  let curT = Math.round(initT / 10) * 10;
  let lastKey = '';
  function render(tRaw) {
    const tC = Math.max(minT, Math.min(maxT, Math.round(tRaw / 10) * 10));
    const key = String(tC);
    if (key === lastKey) return;
    lastKey = key;
    curT = tC;
    const inv = invOf(tC);
    const lg = Math.max(minLog, Math.min(maxLog, Math.log10(rateOf(tC))));
    const dx = px(inv), dy = py(lg);
    dot.setAttribute('cx', dx.toFixed(1));
    dot.setAttribute('cy', dy.toFixed(1));
    dropLine.setAttribute('x1', dx.toFixed(1));
    dropLine.setAttribute('x2', dx.toFixed(1));
    dropLine.setAttribute('y1', dy.toFixed(1));

    const kx = trackX + ((tC - minT) / (maxT - minT)) * trackW;
    knob.setAttribute('cx', kx.toFixed(1));
    fillBar.setAttribute('x2', kx.toFixed(1));

    const isSurf = tC <= 600;
    const isMass = tC >= 660;
    const col = isSurf ? ICF_COL.good : (isMass ? ICF_COL.metal : ICF_COL.light);
    const txt = isSurf ? '表面反应控速（保形好）' : (isMass ? '质量输运控速（看流场）' : '过渡混合区');
    badgeBg.setAttribute('fill', col);
    badgeTxt.setAttribute('fill', col);
    badgeTxt.textContent = txt;
    dot.setAttribute('fill', col);
    knob.setAttribute('fill', col);
    fillBar.setAttribute('stroke', col);
    readTxt.textContent = `温度 T = ${tC}℃  (1000/T = ${inv.toFixed(2)} K⁻¹)  ·  ${txt}`;
    hitEl.setAttribute('aria-valuenow', String(tC));
  }

  render(curT);
  let onChange = null;
  const knobCtrl = icfBindKnob(hitEl, {
    min: minT, max: maxT, step: 20,
    getVal: () => curT,
    setVal: v => render(v),
    trackX, trackW,
    onUpdate: v => { if (onChange) onChange(v); },
  });

  return {
    g, hitEl,
    getT: () => curT,
    to(v) { render(v); },
    live(on = true, cb = null) { onChange = cb; knobCtrl.enable(on); },
    destroy() { knobCtrl.destroy(); },
  };
}

// ---------- ch03 component: ALD Self-Limiting Cycle & Thickness Explorer ----------
// Interactive cycle slider (0..60 cycles, GPC = 0.1 nm/cycle) + 4-step pulse visual indicator.
function icfAldCycleExplorer(parent, { x = 745, y = 165, w = 755, h = 505, initCycles = 15, gpc = 0.1 } = {}) {
  const g = G(parent, { x, y });
  mk('rect', { x: 0, y: 0, width: w, height: h, rx: 14, fill: ICF_COL.card, stroke: ICF_COL.dim, 'stroke-width': 2, 'stroke-opacity': 0.55 }, g);
  T(g, 'ALD 自限制循环与数字式膜厚控制', { x: 28, y: 40, size: 22, fill: ICF_COL.chalk, weight: 700 });
  const badgeBg = mk('rect', { x: w - 196, y: 16, width: 168, height: 34, rx: 17, fill: ICF_COL.beam, opacity: 0.22 }, g);
  const badgeTxt = T(g, '生长中…', { x: w - 112, y: 40, size: 17, fill: ICF_COL.beam, weight: 700, anchor: 'middle' });

  // Left sub-panel: stacked atomic layers on Si substrate
  const sx = 46, sw = 230, syBase = 345;
  mk('rect', { x: sx, y: syBase, width: sw, height: 42, rx: 4, fill: ICF_COL.si, 'fill-opacity': 0.7, stroke: ICF_COL.chalk, 'stroke-width': 1.8 }, g);
  T(g, 'Si 衬底 (OH 终端)', { x: sx + sw * 0.5, y: syBase + 27, size: 16, fill: ICF_COL.chalk, anchor: 'middle', weight: 600 });
  const maxLayerH = 220;
  const layerRect = mk('rect', { x: sx, y: syBase, width: sw, height: 0, rx: 3, fill: ICF_COL.good, 'fill-opacity': 0.5, stroke: ICF_COL.good, 'stroke-width': 2 }, g);
  const layerLbl = T(g, '0.0 nm', { x: sx + sw * 0.5, y: syBase - 14, size: 18, fill: ICF_COL.good, weight: 700, anchor: 'middle' });
  layerLbl.setAttribute('transform', '');

  // Subtle monolayer horizontal lines
  for (let i = 1; i <= 12; i++) {
    mk('line', { x1: sx + 8, y1: syBase - i * 18, x2: sx + sw - 8, y2: syBase - i * 18, stroke: ICF_COL.chalk, 'stroke-opacity': 0.14, 'stroke-width': 1 }, g);
  }

  // Right sub-panel: Thickness vs Cycle Count linear plot
  const px0 = 348, py0 = 96, pw = 360, ph = 248;
  const maxC = 60, maxT = maxC * gpc;
  const px = c => px0 + (c / maxC) * pw;
  const py = t => py0 + ph - (t / maxT) * ph;
  mk('path', { d: `M${px0} ${py0} V${py0 + ph} H${px0 + pw}`, stroke: ICF_COL.chalk, 'stroke-width': 2.2, fill: 'none' }, g);
  for (let i = 1; i <= 3; i++) {
    const yy = py(i * 2.0);
    mk('line', { x1: px0, y1: yy, x2: px0 + pw, y2: yy, stroke: ICF_COL.dim, 'stroke-opacity': 0.18, 'stroke-width': 1.2 }, g);
    T(g, `${(i * 2).toFixed(0)}`, { x: px0 - 10, y: yy + 6, size: 15, fill: ICF_COL.dim, anchor: 'end' });
  }
  T(g, '膜厚 (nm)', { x: px0 - 6, y: py0 - 12, size: 16, fill: ICF_COL.chalk, weight: 600 });
  T(g, '循环数 N (cycles)', { x: px0 + pw * 0.5, y: py0 + ph + 32, size: 16, fill: ICF_COL.dim, anchor: 'middle' });
  // Target threshold dashed line at 4.0 nm
  mk('line', { x1: px0, y1: py(4.0), x2: px0 + pw, y2: py(4.0), stroke: ICF_COL.good, 'stroke-width': 1.8, 'stroke-dasharray': '6 4' }, g);
  T(g, '目标 4.0 nm', { x: px0 + 10, y: py(4.0) - 8, size: 14, fill: ICF_COL.good, weight: 700 });
  // Full guide line
  mk('line', { x1: px(0), y1: py(0), x2: px(maxC), y2: py(maxT), stroke: ICF_COL.dim, 'stroke-opacity': 0.35, 'stroke-width': 2, 'stroke-dasharray': '5 5' }, g);
  const activeLine = mk('line', { x1: px(0), y1: py(0), x2: px(0), y2: py(0), stroke: ICF_COL.light, 'stroke-width': 4, 'stroke-linecap': 'round' }, g);
  const dot = mk('circle', { cx: px(0), cy: py(0), r: 8, fill: ICF_COL.light, stroke: COL.board, 'stroke-width': 2.5 }, g);
  T(g, 'GPC ≈ 0.1 nm / cycle', { x: px0 + pw - 8, y: py0 + 20, size: 15, fill: ICF_COL.light, anchor: 'end', weight: 600 });

  // Slider track
  const trackX = 64, trackW = w - 128, trackY = h - 42;
  mk('line', { x1: trackX, y1: trackY, x2: trackX + trackW, y2: trackY, stroke: ICF_COL.dim, 'stroke-opacity': 0.35, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const z0 = trackX + (40 / maxC) * trackW;
  mk('rect', { x: z0, y: trackY - 11, width: trackX + trackW - z0, height: 22, rx: 4, fill: ICF_COL.good, opacity: 0.2 }, g);
  const fillBar = mk('line', { x1: trackX, y1: trackY, x2: trackX, y2: trackY, stroke: ICF_COL.light, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const knob = mk('circle', { cx: trackX, cy: trackY, r: 12, fill: ICF_COL.light, stroke: COL.board, 'stroke-width': 3 }, g);
  const hitEl = mk('rect', { x: trackX - 18, y: trackY - 24, width: trackW + 36, height: 48, fill: 'transparent', class: 'icf-knob-hit' }, g);
  hitEl.setAttribute('role', 'slider');
  hitEl.setAttribute('aria-label', 'ALD 循环数 N');

  const readTxt = T(g, '', { x: w * 0.5, y: h - 68, size: 18, fill: ICF_COL.chalk, weight: 600, anchor: 'middle' });
  T(g, '0', { x: trackX, y: trackY + 28, size: 15, fill: ICF_COL.dim, anchor: 'middle' });
  T(g, '40 cycles (4.0 nm)', { x: z0, y: trackY + 28, size: 15, fill: ICF_COL.good, anchor: 'middle', weight: 700 });
  T(g, '60', { x: trackX + trackW, y: trackY + 28, size: 15, fill: ICF_COL.good, anchor: 'end' });

  let curC = Math.round(initCycles);
  let lastKey = '';
  function render(cRaw) {
    const c = Math.max(0, Math.min(maxC, Math.round(cRaw)));
    const key = String(c);
    if (key === lastKey) return;
    lastKey = key;
    curC = c;
    const thick = c * gpc;
    const lh = Math.round((thick / maxT) * maxLayerH);
    layerRect.setAttribute('y', String(syBase - lh));
    layerRect.setAttribute('height', String(lh));
    layerLbl.setAttribute('y', String(Math.max(84, syBase - lh - 12)));
    layerLbl.setAttribute('transform', '');
    layerLbl.textContent = `${thick.toFixed(1)} nm`;

    const dx = px(c), dy = py(thick);
    activeLine.setAttribute('x2', dx.toFixed(1));
    activeLine.setAttribute('y2', dy.toFixed(1));
    dot.setAttribute('cx', dx.toFixed(1));
    dot.setAttribute('cy', dy.toFixed(1));

    const kx = trackX + (c / maxC) * trackW;
    knob.setAttribute('cx', kx.toFixed(1));
    fillBar.setAttribute('x2', kx.toFixed(1));

    const ok = thick >= 4.0;
    const col = ok ? ICF_COL.good : ICF_COL.light;
    badgeBg.setAttribute('fill', col);
    badgeTxt.setAttribute('fill', col);
    badgeTxt.textContent = ok ? '达到目标 ≥ 4.0 nm' : '线性原子层生长中';
    layerRect.setAttribute('fill', col);
    layerRect.setAttribute('stroke', col);
    activeLine.setAttribute('stroke', col);
    dot.setAttribute('fill', col);
    knob.setAttribute('fill', col);
    fillBar.setAttribute('stroke', col);
    readTxt.textContent = `循环数 N = ${c} cycles  →  Al₂O₃ 膜厚 T = ${thick.toFixed(1)} nm`;
    hitEl.setAttribute('aria-valuenow', String(c));
  }
  render(curC);
  let onChange = null;
  const knobCtrl = icfBindKnob(hitEl, {
    min: 0, max: maxC, step: 5,
    getVal: () => curC,
    setVal: v => render(v),
    trackX, trackW,
    onUpdate: v => { if (onChange) onChange(v); },
  });
  return {
    g, hitEl,
    getCycles: () => curC,
    to(v) { render(v); },
    live(on = true, cb = null) { onChange = cb; knobCtrl.enable(on); },
    destroy() { knobCtrl.destroy(); },
  };
}

// ---------- ch04 component: Vacuum Evaporation Chamber & QCM Thickness Monitor ----------
// Interactive film thickness slider (0..100 nm) linked to QCM frequency shift deltaF = -k * thickness (Sauerbrey).
function icfEvapChamberExplorer(parent, { x = 745, y = 165, w = 755, h = 505, initNm = 15 } = {}) {
  const g = G(parent, { x, y });
  mk('rect', { x: 0, y: 0, width: w, height: h, rx: 14, fill: ICF_COL.card, stroke: ICF_COL.dim, 'stroke-width': 2, 'stroke-opacity': 0.55 }, g);
  T(g, '真空蒸发腔与石英晶振 (QCM) 监控', { x: 28, y: 40, size: 22, fill: ICF_COL.chalk, weight: 700 });
  const badgeBg = mk('rect', { x: w - 196, y: 16, width: 168, height: 34, rx: 17, fill: ICF_COL.beam, opacity: 0.22 }, g);
  const badgeTxt = T(g, '蒸镀监控中', { x: w - 112, y: 40, size: 17, fill: ICF_COL.beam, weight: 700, anchor: 'middle' });

  // Left: miniature vacuum bell jar
  const cx = 195, cyBot = 365;
  mk('path', { d: `M66 ${cyBot} V162 A129 90 0 0 1 324 ${162} V${cyBot} Z`, fill: '#17231f', stroke: ICF_COL.dim, 'stroke-width': 2.2 }, g);
  // Wafer at top
  mk('rect', { x: 108, y: 142, width: 174, height: 18, rx: 3, fill: ICF_COL.si, stroke: ICF_COL.chalk, 'stroke-width': 1.6 }, g);
  const filmBar = mk('rect', { x: 108, y: 160, width: 174, height: 2, fill: ICF_COL.light }, g);
  T(g, '冷基片 (Wafer)', { x: cx, y: 132, size: 15, fill: ICF_COL.chalk, anchor: 'middle', weight: 600 });
  // QCM sensor head
  mk('rect', { x: 268, y: 190, width: 32, height: 18, rx: 3, fill: ICF_COL.purp, stroke: ICF_COL.chalk, 'stroke-width': 1.4 }, g);
  T(g, 'QCM', { x: 284, y: 226, size: 14, fill: ICF_COL.purp, anchor: 'middle', weight: 700 });
  // Vapor rays
  icfArrow(g, cx, 316, cx, 166, { color: ICF_COL.light, width: 2.2, dash: '5 4' });
  icfArrow(g, cx, 316, 134, 166, { color: ICF_COL.light, width: 1.8, dash: '5 4' });
  icfArrow(g, cx, 316, 274, 208, { color: ICF_COL.purp, width: 1.8, dash: '5 4' });
  // Crucible source
  mk('path', { d: `M${cx - 38} 322 H${cx + 38} L${cx + 26} 352 H${cx - 26} Z`, fill: ICF_COL.metal, 'fill-opacity': 0.65, stroke: ICF_COL.metal, 'stroke-width': 2 }, g);
  T(g, '热蒸发源', { x: cx, y: 390, size: 15, fill: ICF_COL.metal, anchor: 'middle', weight: 600 });

  // Right: QCM frequency shift plot (delta f vs thickness)
  const px0 = 398, py0 = 98, pw = 310, ph = 248;
  const maxNm = 100, sens = 6.0; // -6 Hz per nm
  const px = nm => px0 + (nm / maxNm) * pw;
  const py = df => py0 + (-df / (maxNm * sens)) * ph; // 0 at top, -600 at bottom
  mk('path', { d: `M${px0} ${py0} V${py0 + ph} H${px0 + pw}`, stroke: ICF_COL.chalk, 'stroke-width': 2.2, fill: 'none' }, g);
  T(g, 'Δf (Hz)', { x: px0 - 8, y: py0 - 12, size: 16, fill: ICF_COL.chalk, weight: 600 });
  T(g, '蒸镀膜厚 (nm)', { x: px0 + pw * 0.5, y: py0 + ph + 32, size: 16, fill: ICF_COL.dim, anchor: 'middle' });
  [0, -200, -400, -600].forEach(df => {
    const yy = py(df);
    mk('line', { x1: px0, y1: yy, x2: px0 + pw, y2: yy, stroke: ICF_COL.dim, 'stroke-opacity': 0.16, 'stroke-width': 1.2 }, g);
    T(g, String(df), { x: px0 - 10, y: yy + 6, size: 14, fill: ICF_COL.dim, anchor: 'end' });
  });
  mk('line', { x1: px0, y1: py(-300), x2: px0 + pw, y2: py(-300), stroke: ICF_COL.good, 'stroke-width': 1.8, 'stroke-dasharray': '6 4' }, g);
  T(g, '目标 Δf ≤ -300 Hz', { x: px0 + pw - 6, y: py(-300) - 8, size: 14, fill: ICF_COL.good, anchor: 'end', weight: 700 });
  mk('line', { x1: px(0), y1: py(0), x2: px(maxNm), y2: py(-maxNm * sens), stroke: ICF_COL.dim, 'stroke-opacity': 0.3, 'stroke-width': 2, 'stroke-dasharray': '5 5' }, g);
  const activeLine = mk('line', { x1: px(0), y1: py(0), x2: px(0), y2: py(0), stroke: ICF_COL.light, 'stroke-width': 4, 'stroke-linecap': 'round' }, g);
  const dot = mk('circle', { cx: px(0), cy: py(0), r: 8, fill: ICF_COL.light, stroke: COL.board, 'stroke-width': 2.5 }, g);

  // Slider track
  const trackX = 64, trackW = w - 128, trackY = h - 42;
  mk('line', { x1: trackX, y1: trackY, x2: trackX + trackW, y2: trackY, stroke: ICF_COL.dim, 'stroke-opacity': 0.35, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const z0 = trackX + (50 / maxNm) * trackW;
  mk('rect', { x: z0, y: trackY - 11, width: trackX + trackW - z0, height: 22, rx: 4, fill: ICF_COL.good, opacity: 0.2 }, g);
  const fillBar = mk('line', { x1: trackX, y1: trackY, x2: trackX, y2: trackY, stroke: ICF_COL.light, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const knob = mk('circle', { cx: trackX, cy: trackY, r: 12, fill: ICF_COL.light, stroke: COL.board, 'stroke-width': 3 }, g);
  const hitEl = mk('rect', { x: trackX - 18, y: trackY - 24, width: trackW + 36, height: 48, fill: 'transparent', class: 'icf-knob-hit' }, g);
  hitEl.setAttribute('role', 'slider');
  hitEl.setAttribute('aria-label', '蒸镀膜厚 nm');

  const readTxt = T(g, '', { x: w * 0.5, y: h - 68, size: 18, fill: ICF_COL.chalk, weight: 600, anchor: 'middle' });
  T(g, '0 nm', { x: trackX, y: trackY + 28, size: 15, fill: ICF_COL.dim, anchor: 'middle' });
  T(g, '50 nm (-300 Hz)', { x: z0, y: trackY + 28, size: 15, fill: ICF_COL.good, anchor: 'middle', weight: 700 });
  T(g, '100 nm', { x: trackX + trackW, y: trackY + 28, size: 15, fill: ICF_COL.good, anchor: 'end' });

  let curNm = Math.round(initNm / 5) * 5;
  let lastKey = '';
  function render(raw) {
    const nm = Math.max(0, Math.min(maxNm, Math.round(raw / 5) * 5));
    const key = String(nm);
    if (key === lastKey) return;
    lastKey = key;
    curNm = nm;
    const df = -nm * sens;
    filmBar.setAttribute('height', String(Math.max(2, Math.round(nm * 0.22))));
    const dx = px(nm), dy = py(df);
    activeLine.setAttribute('x2', dx.toFixed(1));
    activeLine.setAttribute('y2', dy.toFixed(1));
    dot.setAttribute('cx', dx.toFixed(1));
    dot.setAttribute('cy', dy.toFixed(1));
    const kx = trackX + (nm / maxNm) * trackW;
    knob.setAttribute('cx', kx.toFixed(1));
    fillBar.setAttribute('x2', kx.toFixed(1));
    const ok = df <= -300;
    const col = ok ? ICF_COL.good : ICF_COL.light;
    badgeBg.setAttribute('fill', col);
    badgeTxt.setAttribute('fill', col);
    badgeTxt.textContent = ok ? '达标 · 自动停机' : '蒸镀沉积监控中';
    activeLine.setAttribute('stroke', col);
    dot.setAttribute('fill', col);
    knob.setAttribute('fill', col);
    fillBar.setAttribute('stroke', col);
    readTxt.textContent = `当前膜厚 T = ${nm} nm  →  晶振频偏 Δf = ${df} Hz`;
    hitEl.setAttribute('aria-valuenow', String(nm));
  }
  render(curNm);
  let onChange = null;
  const knobCtrl = icfBindKnob(hitEl, {
    min: 0, max: maxNm, step: 5,
    getVal: () => curNm,
    setVal: v => render(v),
    trackX, trackW,
    onUpdate: v => { if (onChange) onChange(v); },
  });
  return {
    g, hitEl,
    getNm: () => curNm,
    to(v) { render(v); },
    live(on = true, cb = null) { onChange = cb; knobCtrl.enable(on); },
    destroy() { knobCtrl.destroy(); },
  };
}

// ---------- ch05 component: Magnetron Sputtering & Ion Energy Regime Explorer ----------
// Interactive log10(Energy in eV) slider from 1 eV to 50000 eV (0..4.7 log scale).
function icfSputterExplorer(parent, { x = 745, y = 165, w = 755, h = 505, initLogE = 0.7 } = {}) {
  const g = G(parent, { x, y });
  mk('rect', { x: 0, y: 0, width: w, height: h, rx: 14, fill: ICF_COL.card, stroke: ICF_COL.dim, 'stroke-width': 2, 'stroke-opacity': 0.55 }, g);
  T(g, 'Ar⁺ 离子轰击能量分区与磁控溅射', { x: 28, y: 40, size: 22, fill: ICF_COL.chalk, weight: 700 });
  const badgeBg = mk('rect', { x: w - 208, y: 16, width: 180, height: 34, rx: 17, fill: ICF_COL.beam, opacity: 0.22 }, g);
  const badgeTxt = T(g, '吸附放热区', { x: w - 118, y: 40, size: 17, fill: ICF_COL.beam, weight: 700, anchor: 'middle' });

  // Energy band chart (log scale from 0 -> 1 eV to 4.5 -> ~31.6 keV)
  const px0 = 64, pw = w - 128, py0 = 88, ph = 210;
  const minL = 0, maxL = 4.5;
  const lx = lg => px0 + ((lg - minL) / (maxL - minL)) * pw;

  // 3 physical regime bands
  const xAdsEnd = lx(1.0);   // 10 eV
  const xSpuStart = lx(2.3); // ~200 eV
  const xSpuEnd = lx(3.3);   // ~2000 eV
  const xImpStart = lx(4.0); // 10 keV
  mk('rect', { x: px0, y: py0, width: xAdsEnd - px0, height: ph, rx: 6, fill: ICF_COL.beam, opacity: 0.14 }, g);
  mk('rect', { x: xAdsEnd, y: py0, width: xImpStart - xAdsEnd, height: ph, fill: ICF_COL.light, opacity: 0.08 }, g);
  mk('rect', { x: xSpuStart, y: py0, width: xSpuEnd - xSpuStart, height: ph, fill: ICF_COL.good, opacity: 0.18 }, g);
  mk('rect', { x: xImpStart, y: py0, width: px0 + pw - xImpStart, height: ph, rx: 6, fill: ICF_COL.bad, opacity: 0.16 }, g);

  T(g, '吸附放热', { x: (px0 + xAdsEnd) * 0.5, y: py0 + 26, size: 14, fill: ICF_COL.beam, anchor: 'middle', weight: 700 });
  T(g, '< 10 eV', { x: (px0 + xAdsEnd) * 0.5, y: py0 + 46, size: 13, fill: ICF_COL.beam, anchor: 'middle', weight: 600 });
  T(g, '高效溅射窗口', { x: (xSpuStart + xSpuEnd) * 0.5, y: py0 + 30, size: 16, fill: ICF_COL.good, anchor: 'middle', weight: 700 });
  T(g, '离子注入 >10keV', { x: (xImpStart + px0 + pw) * 0.5, y: py0 + 30, size: 13, fill: ICF_COL.bad, anchor: 'middle', weight: 700 });

  // Schematic sputter yield curve
  const yPts = [];
  for (let i = 0; i <= 90; i++) {
    const lg = minL + (i / 90) * (maxL - minL);
    const e = Math.pow(10, lg);
    const yieldVal = e < 25 ? 0 : Math.min(1, Math.pow((e - 25) / 1000, 0.55) * Math.exp(-Math.max(0, e - 3500) / 14000));
    const yy = py0 + ph - 20 - yieldVal * 135;
    yPts.push(`${i ? 'L' : 'M'}${lx(lg).toFixed(1)} ${yy.toFixed(1)}`);
  }
  mk('path', { d: yPts.join(' '), stroke: ICF_COL.light, 'stroke-width': 3.5, fill: 'none' }, g);
  mk('path', { d: `M${px0} ${py0 + ph} H${px0 + pw}`, stroke: ICF_COL.chalk, 'stroke-width': 2.2, fill: 'none' }, g);
  [[0, '1 eV'], [1, '10 eV'], [2, '100 eV'], [3, '1 keV'], [4, '10 keV']].forEach(([lg, lbl]) => {
    const tx = lx(lg);
    mk('line', { x1: tx, y1: py0 + ph, x2: tx, y2: py0 + ph + 7, stroke: ICF_COL.chalk, 'stroke-width': 2 }, g);
    T(g, lbl, { x: tx, y: py0 + ph + 26, size: 14, fill: ICF_COL.dim, anchor: 'middle' });
  });

  // Mini target cross section showing mechanism
  const ty = 344;
  mk('rect', { x: 180, y: ty, width: 395, height: 40, rx: 5, fill: ICF_COL.metal, 'fill-opacity': 0.55, stroke: ICF_COL.metal, 'stroke-width': 2 }, g);
  T(g, '阴极靶材 (Target)', { x: 377, y: ty + 26, size: 16, fill: ICF_COL.chalk, anchor: 'middle', weight: 600 });
  const ionMarker = mk('line', { x1: px0, y1: py0, x2: px0, y2: py0 + ph, stroke: ICF_COL.light, 'stroke-width': 2.5, 'stroke-dasharray': '5 4' }, g);
  const ionDot = mk('circle', { cx: px0, cy: py0 + ph - 20, r: 9, fill: ICF_COL.light, stroke: COL.board, 'stroke-width': 2.5 }, g);
  const mechTxt = T(g, '', { x: 377, y: ty + 66, size: 17, fill: ICF_COL.chalk, anchor: 'middle', weight: 600 });

  // Slider track
  const trackX = 64, trackW = w - 128, trackY = h - 40;
  mk('line', { x1: trackX, y1: trackY, x2: trackX + trackW, y2: trackY, stroke: ICF_COL.dim, 'stroke-opacity': 0.35, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  mk('rect', { x: xSpuStart, y: trackY - 11, width: xSpuEnd - xSpuStart, height: 22, rx: 4, fill: ICF_COL.good, opacity: 0.22 }, g);
  const fillBar = mk('line', { x1: trackX, y1: trackY, x2: trackX, y2: trackY, stroke: ICF_COL.light, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const knob = mk('circle', { cx: trackX, cy: trackY, r: 12, fill: ICF_COL.light, stroke: COL.board, 'stroke-width': 3 }, g);
  const hitEl = mk('rect', { x: trackX - 18, y: trackY - 24, width: trackW + 36, height: 48, fill: 'transparent', class: 'icf-knob-hit' }, g);
  hitEl.setAttribute('role', 'slider');
  hitEl.setAttribute('aria-label', 'Ar 离子能量 log10(eV)');

  let curL = Math.round(initLogE * 10) / 10;
  let lastKey = '';
  function render(raw) {
    const lg = Math.max(minL, Math.min(maxL, Math.round(raw * 10) / 10));
    const key = lg.toFixed(1);
    if (key === lastKey) return;
    lastKey = key;
    curL = lg;
    const e = Math.round(Math.pow(10, lg));
    const eStr = e >= 1000 ? `${(e / 1000).toFixed(1)} keV` : `${e} eV`;
    const xx = lx(lg);
    const yieldVal = e < 25 ? 0 : Math.min(1, Math.pow((e - 25) / 1000, 0.55) * Math.exp(-Math.max(0, e - 3500) / 14000));
    const yy = py0 + ph - 20 - yieldVal * 135;

    ionMarker.setAttribute('x1', xx.toFixed(1));
    ionMarker.setAttribute('x2', xx.toFixed(1));
    ionDot.setAttribute('cx', xx.toFixed(1));
    ionDot.setAttribute('cy', yy.toFixed(1));
    const kx = trackX + ((lg - minL) / (maxL - minL)) * trackW;
    knob.setAttribute('cx', kx.toFixed(1));
    fillBar.setAttribute('x2', kx.toFixed(1));

    const isAds = e < 10;
    const isGood = e >= 200 && e <= 2000;
    const isImp = e > 10000;
    const col = isGood ? ICF_COL.good : (isImp ? ICF_COL.bad : (isAds ? ICF_COL.beam : ICF_COL.light));
    const bTxt = isGood ? '高效溅射窗口 ✓' : (isImp ? '离子注入区 (>10 keV)' : (isAds ? '吸附/声子放热区' : '低/过渡溅射区'));
    const mTxt = isGood ? `E = ${eStr}：动量传递给表层原子 → 靶原子稳定溅射出射`
      : (isImp ? `E = ${eStr}：离子深入衬底改变晶格 → 进入离子注入区`
      : (isAds ? `E = ${eStr}：能量不足，离子吸附表面以声子放热`
      : `E = ${eStr}：靠近溅射阈或偏高，继续调至 200–2000 eV`));
    badgeBg.setAttribute('fill', col);
    badgeTxt.setAttribute('fill', col);
    badgeTxt.textContent = bTxt;
    ionDot.setAttribute('fill', col);
    knob.setAttribute('fill', col);
    fillBar.setAttribute('stroke', col);
    mechTxt.textContent = mTxt;
    mechTxt.setAttribute('fill', col);
    hitEl.setAttribute('aria-valuenow', key);
  }
  render(curL);
  let onChange = null;
  const knobCtrl = icfBindKnob(hitEl, {
    min: minL, max: maxL, step: 0.2,
    getVal: () => curL,
    setVal: v => render(v),
    trackX, trackW,
    onUpdate: v => { if (onChange) onChange(v); },
  });
  return {
    g, hitEl,
    getLogE: () => curL,
    getE: () => Math.round(Math.pow(10, curL)),
    to(v) { render(v); },
    live(on = true, cb = null) { onChange = cb; knobCtrl.enable(on); },
    destroy() { knobCtrl.destroy(); },
  };
}

// ---------- ch06 component: Projection Lithography NA & Rayleigh Resolution Explorer ----------
// Interactive NA slider (0.40..1.35) for ArF 193 nm, k1 = 0.35. Shows Dry (NA <= 0.95) vs Immersion (n=1.44 water).
function icfLithoModeExplorer(parent, { x = 745, y = 165, w = 755, h = 505, initNa = 0.65, lam = 193, k1 = 0.35 } = {}) {
  const g = G(parent, { x, y });
  mk('rect', { x: 0, y: 0, width: w, height: h, rx: 14, fill: ICF_COL.card, stroke: ICF_COL.dim, 'stroke-width': 2, 'stroke-opacity': 0.55 }, g);
  T(g, 'ArF (193 nm) 数值孔径 NA 与瑞利分辨率', { x: 28, y: 40, size: 21, fill: ICF_COL.chalk, weight: 700 });
  const badgeBg = mk('rect', { x: w - 196, y: 16, width: 168, height: 34, rx: 17, fill: ICF_COL.beam, opacity: 0.22 }, g);
  const badgeTxt = T(g, '干法空气 (n=1.0)', { x: w - 112, y: 40, size: 16, fill: ICF_COL.beam, weight: 700, anchor: 'middle' });

  // Left: lens + light cone + immersion fluid indicator
  const lx = 192, lyTop = 148, lyBot = 326;
  const mediumRect = mk('rect', { x: 86, y: lyTop + 26, width: 212, height: lyBot - lyTop - 26, rx: 8, fill: ICF_COL.beam, opacity: 0 }, g);
  const mediumLbl = T(g, '空气介质 n = 1.0', { x: lx, y: lyTop + 148, size: 14, fill: ICF_COL.dim, anchor: 'middle', weight: 600 });
  // Lens element
  mk('ellipse', { cx: lx, cy: lyTop, rx: 112, ry: 22, fill: ICF_COL.purp, 'fill-opacity': 0.45, stroke: ICF_COL.purp, 'stroke-width': 2.2 }, g);
  // Light cone polygon (updated dynamically with NA)
  const cone = mk('polygon', { points: `${lx - 50},${lyTop + 20} ${lx + 50},${lyTop + 20} ${lx},${lyBot}`, fill: ICF_COL.light, opacity: 0.24, stroke: ICF_COL.light, 'stroke-width': 2 }, g);
  // Wafer at bottom
  mk('rect', { x: 80, y: lyBot, width: 224, height: 22, rx: 4, fill: ICF_COL.si, stroke: ICF_COL.chalk, 'stroke-width': 1.8 }, g);
  T(g, '硅晶圆 (Wafer)', { x: lx, y: lyBot + 44, size: 15, fill: ICF_COL.chalk, anchor: 'middle', weight: 600 });

  // Right: Resolution curve R = k1 * lam / NA
  const px0 = 382, py0 = 96, pw = 330, ph = 248;
  const minNa = 0.40, maxNa = 1.35;
  const minR = 30, maxR = 190;
  const px = na => px0 + ((na - minNa) / (maxNa - minNa)) * pw;
  const py = r => py0 + ph - ((r - minR) / (maxR - minR)) * ph;

  // Immersion zone shade (NA > 0.95)
  const xImm = px(0.95);
  mk('rect', { x: xImm, y: py0, width: px0 + pw - xImm, height: ph, fill: ICF_COL.beam, opacity: 0.12 }, g);
  mk('line', { x1: xImm, y1: py0, x2: xImm, y2: py0 + ph, stroke: ICF_COL.beam, 'stroke-width': 1.6, 'stroke-dasharray': '5 4' }, g);
  T(g, '浸没区', { x: (xImm + px0 + pw) * 0.5, y: py0 + 22, size: 14, fill: ICF_COL.beam, anchor: 'middle', weight: 700 });
  mk('path', { d: `M${px0} ${py0} V${py0 + ph} H${px0 + pw}`, stroke: ICF_COL.chalk, 'stroke-width': 2.2, fill: 'none' }, g);
  [50, 100, 150].forEach(rv => {
    const yy = py(rv);
    mk('line', { x1: px0, y1: yy, x2: px0 + pw, y2: yy, stroke: ICF_COL.dim, 'stroke-opacity': 0.16, 'stroke-width': 1.2 }, g);
    T(g, String(rv), { x: px0 - 8, y: yy + 5, size: 14, fill: ICF_COL.dim, anchor: 'end' });
  });
  mk('line', { x1: px0, y1: py(60), x2: px0 + pw, y2: py(60), stroke: ICF_COL.good, 'stroke-width': 1.8, 'stroke-dasharray': '6 4' }, g);
  T(g, '目标 ≤ 60 nm', { x: px0 + 8, y: py(60) - 8, size: 14, fill: ICF_COL.good, weight: 700 });
  T(g, 'R (nm)', { x: px0 - 6, y: py0 - 12, size: 15, fill: ICF_COL.chalk, weight: 600 });
  T(g, '数值孔径 NA', { x: px0 + pw * 0.5, y: py0 + ph + 30, size: 15, fill: ICF_COL.dim, anchor: 'middle' });

  const pts = [];
  for (let i = 0; i <= 50; i++) {
    const na = minNa + (i / 50) * (maxNa - minNa);
    const rv = Math.min(maxR, Math.max(minR, (k1 * lam) / na));
    pts.push(`${i ? 'L' : 'M'}${px(na).toFixed(1)} ${py(rv).toFixed(1)}`);
  }
  mk('path', { d: pts.join(' '), stroke: ICF_COL.light, 'stroke-width': 3.6, fill: 'none' }, g);
  const dot = mk('circle', { cx: px(initNa), cy: py(100), r: 8.5, fill: ICF_COL.light, stroke: COL.board, 'stroke-width': 2.5 }, g);

  // Slider track
  const trackX = 64, trackW = w - 128, trackY = h - 42;
  mk('line', { x1: trackX, y1: trackY, x2: trackX + trackW, y2: trackY, stroke: ICF_COL.dim, 'stroke-opacity': 0.35, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const z0 = trackX + ((1.13 - minNa) / (maxNa - minNa)) * trackW;
  mk('rect', { x: z0, y: trackY - 11, width: trackX + trackW - z0, height: 22, rx: 4, fill: ICF_COL.good, opacity: 0.2 }, g);
  const fillBar = mk('line', { x1: trackX, y1: trackY, x2: trackX, y2: trackY, stroke: ICF_COL.light, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const knob = mk('circle', { cx: trackX, cy: trackY, r: 12, fill: ICF_COL.light, stroke: COL.board, 'stroke-width': 3 }, g);
  const hitEl = mk('rect', { x: trackX - 18, y: trackY - 24, width: trackW + 36, height: 48, fill: 'transparent', class: 'icf-knob-hit' }, g);
  hitEl.setAttribute('role', 'slider');
  hitEl.setAttribute('aria-label', '数值孔径 NA');

  const readTxt = T(g, '', { x: w * 0.5, y: h - 68, size: 18, fill: ICF_COL.chalk, weight: 600, anchor: 'middle' });
  T(g, '0.40', { x: trackX, y: trackY + 28, size: 15, fill: ICF_COL.dim, anchor: 'middle' });
  T(g, '0.95 干法上限', { x: trackX + ((0.95 - minNa) / (maxNa - minNa)) * trackW, y: trackY + 28, size: 14, fill: ICF_COL.beam, anchor: 'middle', weight: 600 });
  T(g, '1.35 浸没式', { x: trackX + trackW, y: trackY + 28, size: 14, fill: ICF_COL.good, anchor: 'end', weight: 700 });

  let curNa = Math.round(initNa * 20) / 20;
  let lastKey = '';
  function render(raw) {
    const na = Math.max(minNa, Math.min(maxNa, Math.round(raw * 20) / 20));
    const key = na.toFixed(2);
    if (key === lastKey) return;
    lastKey = key;
    curNa = na;
    const r = (k1 * lam) / na;
    const halfW = 32 + ((na - minNa) / (maxNa - minNa)) * 72;
    cone.setAttribute('points', `${(lx - halfW).toFixed(1)},${lyTop + 20} ${(lx + halfW).toFixed(1)},${lyTop + 20} ${lx},${lyBot}`);
    const isImm = na > 0.95;
    mediumRect.setAttribute('opacity', isImm ? '0.24' : '0');
    mediumLbl.textContent = isImm ? '去离子水 n = 1.44' : '空气介质 n = 1.0';
    mediumLbl.setAttribute('fill', isImm ? ICF_COL.beam : ICF_COL.dim);

    const dx = px(na), dy = py(Math.min(maxR, Math.max(minR, r)));
    dot.setAttribute('cx', dx.toFixed(1));
    dot.setAttribute('cy', dy.toFixed(1));
    const kx = trackX + ((na - minNa) / (maxNa - minNa)) * trackW;
    knob.setAttribute('cx', kx.toFixed(1));
    fillBar.setAttribute('x2', kx.toFixed(1));

    const ok = r <= 60;
    const col = ok ? ICF_COL.good : (isImm ? ICF_COL.beam : ICF_COL.light);
    badgeBg.setAttribute('fill', col);
    badgeTxt.setAttribute('fill', col);
    badgeTxt.textContent = ok ? '浸没高分辨 ✓' : (isImm ? '浸没式 (n=1.44)' : '干法空气 (n=1.0)');
    dot.setAttribute('fill', col);
    knob.setAttribute('fill', col);
    fillBar.setAttribute('stroke', col);
    readTxt.textContent = `NA = ${na.toFixed(2)}  (k₁ = ${k1}, λ = ${lam} nm)  →  R = ${r.toFixed(1)} nm`;
    hitEl.setAttribute('aria-valuenow', key);
  }
  render(curNa);
  let onChange = null;
  const knobCtrl = icfBindKnob(hitEl, {
    min: minNa, max: maxNa, step: 0.05,
    getVal: () => curNa,
    setVal: v => render(v),
    trackX, trackW,
    onUpdate: v => { if (onChange) onChange(v); },
  });
  return {
    g, hitEl,
    getNa: () => curNa,
    getR: () => (k1 * lam) / curNa,
    to(v) { render(v); },
    live(on = true, cb = null) { onChange = cb; knobCtrl.enable(on); },
    destroy() { knobCtrl.destroy(); },
  };
}

// ---------- ch07 component: Standing Wave & PEB Diffusion Smoothing Explorer ----------
// Plots I(z) inside resist (z in 0..800 nm) for i-line 365 nm, n2 = 1.65 (period ~110.6 nm, half-period ~55 nm).
// Interactive PEB diffusion length sigma_D slider (0..110 nm) attenuating cosine ripple by exp(-0.5*(2*pi*sigma/L)^2).
function icfStandingWaveExplorer(parent, { x = 745, y = 165, w = 755, h = 505, initSigma = 10 } = {}) {
  const g = G(parent, { x, y });
  mk('rect', { x: 0, y: 0, width: w, height: h, rx: 14, fill: ICF_COL.card, stroke: ICF_COL.dim, 'stroke-width': 2, 'stroke-opacity': 0.55 }, g);
  T(g, '光刻胶驻波效应与 PEB 扩散平滑', { x: 28, y: 40, size: 22, fill: ICF_COL.chalk, weight: 700 });
  const badgeBg = mk('rect', { x: w - 196, y: 16, width: 168, height: 34, rx: 17, fill: ICF_COL.bad, opacity: 0.22 }, g);
  const badgeTxt = T(g, '侧壁驻波明显', { x: w - 112, y: 40, size: 16, fill: ICF_COL.bad, weight: 700, anchor: 'middle' });

  // Left: resist sidewall cross-section showing scalloping
  const swX = 52, swW = 148, swY = 98, swH = 250;
  mk('rect', { x: swX - 10, y: swY + swH, width: swW + 20, height: 26, rx: 3, fill: ICF_COL.si, stroke: ICF_COL.chalk, 'stroke-width': 1.6 }, g);
  const wallPath = mk('path', { d: '', fill: ICF_COL.metal, 'fill-opacity': 0.55, stroke: ICF_COL.metal, 'stroke-width': 2.2 }, g);
  T(g, '光刻胶侧壁', { x: swX + swW * 0.5, y: swY + 132, size: 15, fill: ICF_COL.chalk, anchor: 'middle', weight: 600 });
  T(g, 'Si 衬底', { x: swX + swW * 0.5, y: swY + swH + 19, size: 14, fill: ICF_COL.chalk, anchor: 'middle', weight: 600 });

  // Right: I(z) intensity vs depth z (0..800 nm)
  const px0 = 276, py0 = 96, pw = 435, ph = 252;
  const maxZ = 800;
  const lam = 365, n2 = 1.65, period = lam / (2 * n2); // ~110.6 nm
  const alpha = 0.00045, refl = 0.36;
  const px = z => px0 + (z / maxZ) * pw;
  const py = iv => py0 + ph - Math.max(0, Math.min(2.2, iv)) / 2.2 * ph;

  mk('path', { d: `M${px0} ${py0} V${py0 + ph} H${px0 + pw}`, stroke: ICF_COL.chalk, 'stroke-width': 2.2, fill: 'none' }, g);
  T(g, '相对光强 I(z)', { x: px0 - 6, y: py0 - 12, size: 15, fill: ICF_COL.chalk, weight: 600 });
  T(g, '光刻胶深度 z (nm)', { x: px0 + pw * 0.5, y: py0 + ph + 46, size: 15, fill: ICF_COL.dim, anchor: 'middle' });
  [0, 400, 800].forEach(zv => {
    const xx = px(zv);
    mk('line', { x1: xx, y1: py0 + ph, x2: xx, y2: py0 + ph + 6, stroke: ICF_COL.chalk, 'stroke-width': 1.8 }, g);
    T(g, String(zv), { x: xx, y: py0 + ph + 24, size: 14, fill: ICF_COL.dim, anchor: 'middle' });
  });

  // Mean intensity baseline (no reflection)
  const basePts = [];
  for (let z = 0; z <= maxZ; z += 20) {
    const iv = Math.exp(-alpha * z) + refl * Math.exp(-alpha * (2 * maxZ - z));
    basePts.push(`${z ? 'L' : 'M'}${px(z).toFixed(1)} ${py(iv).toFixed(1)}`);
  }
  mk('path', { d: basePts.join(' '), stroke: ICF_COL.dim, 'stroke-width': 1.8, 'stroke-dasharray': '5 5', fill: 'none' }, g);
  const wavePath = mk('path', { d: '', stroke: ICF_COL.light, 'stroke-width': 3.2, fill: 'none' }, g);

  // Slider track: sigma_D from 0 to 110 nm
  const trackX = 64, trackW = w - 128, trackY = h - 42;
  const maxS = 110;
  mk('line', { x1: trackX, y1: trackY, x2: trackX + trackW, y2: trackY, stroke: ICF_COL.dim, 'stroke-opacity': 0.35, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const z0 = trackX + (65 / maxS) * trackW;
  mk('rect', { x: z0, y: trackY - 11, width: trackX + trackW - z0, height: 22, rx: 4, fill: ICF_COL.good, opacity: 0.2 }, g);
  const fillBar = mk('line', { x1: trackX, y1: trackY, x2: trackX, y2: trackY, stroke: ICF_COL.light, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const knob = mk('circle', { cx: trackX, cy: trackY, r: 12, fill: ICF_COL.light, stroke: COL.board, 'stroke-width': 3 }, g);
  const hitEl = mk('rect', { x: trackX - 18, y: trackY - 24, width: trackW + 36, height: 48, fill: 'transparent', class: 'icf-knob-hit' }, g);
  hitEl.setAttribute('role', 'slider');
  hitEl.setAttribute('aria-label', 'PEB 扩散特征长度 nm');

  const readTxt = T(g, '', { x: w * 0.5, y: h - 68, size: 18, fill: ICF_COL.chalk, weight: 600, anchor: 'middle' });
  T(g, '0 nm (无 PEB)', { x: trackX, y: trackY + 28, size: 14, fill: ICF_COL.dim, anchor: 'start' });
  T(g, '65 nm (i线平滑阈)', { x: z0, y: trackY + 28, size: 14, fill: ICF_COL.good, anchor: 'middle', weight: 700 });
  T(g, '110 nm', { x: trackX + trackW, y: trackY + 28, size: 14, fill: ICF_COL.good, anchor: 'end' });

  let curS = Math.round(initSigma / 5) * 5;
  let lastKey = '';
  function render(raw) {
    const s = Math.max(0, Math.min(maxS, Math.round(raw / 5) * 5));
    const key = String(s);
    if (key === lastKey) return;
    lastKey = key;
    curS = s;

    // Diffusion Gaussian MTF damping of standing-wave spatial frequency
    const damp = Math.exp(-0.5 * Math.pow((2 * Math.PI * s) / period, 2));
    const ripplePct = Math.round(damp * 100);
    const pts = [];
    for (let z = 0; z <= maxZ; z += 8) {
      const mean = Math.exp(-alpha * z) + refl * Math.exp(-alpha * (2 * maxZ - z));
      const osc = 2 * Math.sqrt(refl) * Math.exp(-alpha * maxZ) * damp * Math.cos((4 * Math.PI * n2 * (maxZ - z)) / lam);
      pts.push(`${z ? 'L' : 'M'}${px(z).toFixed(1)} ${py(mean - osc).toFixed(1)}`);
    }
    wavePath.setAttribute('d', pts.join(' '));

    // Sidewall scalloping polygon
    const wPts = [`M${swX} ${swY + swH}`, `V${swY}`];
    for (let i = 0; i <= 40; i++) {
      const z = (i / 40) * maxZ;
      const yy = swY + (i / 40) * swH;
      const scallop = 14 * damp * Math.cos((4 * Math.PI * n2 * (maxZ - z)) / lam);
      wPts.push(`L${(swX + swW - 14 + scallop).toFixed(1)} ${yy.toFixed(1)}`);
    }
    wPts.push(`L${swX} ${swY + swH}`, 'Z');
    wallPath.setAttribute('d', wPts.join(' '));

    const kx = trackX + (s / maxS) * trackW;
    knob.setAttribute('cx', kx.toFixed(1));
    fillBar.setAttribute('x2', kx.toFixed(1));
    const ok = s >= 65;
    const col = ok ? ICF_COL.good : (s >= 35 ? ICF_COL.light : ICF_COL.bad);
    badgeBg.setAttribute('fill', col);
    badgeTxt.setAttribute('fill', col);
    badgeTxt.textContent = ok ? '侧壁已平滑 ✓' : (s >= 35 ? '驻波明显减弱' : '侧壁驻波明显');
    wavePath.setAttribute('stroke', col);
    wallPath.setAttribute('stroke', col);
    wallPath.setAttribute('fill', col);
    knob.setAttribute('fill', col);
    fillBar.setAttribute('stroke', col);
    readTxt.textContent = `PEB 扩散长度 σD = ${s} nm  →  残留驻波振幅 ${ripplePct}%  (周期 λ/2n₂ ≈ 111 nm)`;
    hitEl.setAttribute('aria-valuenow', key);
  }
  render(curS);
  let onChange = null;
  const knobCtrl = icfBindKnob(hitEl, {
    min: 0, max: maxS, step: 5,
    getVal: () => curS,
    setVal: v => render(v),
    trackX, trackW,
    onUpdate: v => { if (onChange) onChange(v); },
  });
  return {
    g, hitEl,
    getSigma: () => curS,
    to(v) { render(v); },
    live(on = true, cb = null) { onChange = cb; knobCtrl.enable(on); },
    destroy() { knobCtrl.destroy(); },
  };
}

// ---------- ch08 component: 1D Equal Line/Space Grating Diffraction Spectrum Explorer ----------
// Interactive grating pitch slider p (0.35..1.50 um). Plots sinc envelope & discrete orders f_n = n/p on fx in [-4, 4] um^-1.
function icfGratingDiffractionExplorer(parent, { x = 745, y = 165, w = 755, h = 505, initPitch = 1.0 } = {}) {
  const g = G(parent, { x, y });
  mk('rect', { x: 0, y: 0, width: w, height: h, rx: 14, fill: ICF_COL.card, stroke: ICF_COL.dim, 'stroke-width': 2, 'stroke-opacity': 0.55 }, g);
  T(g, '等线宽一维光栅衍射频谱 (w = p/2)', { x: 28, y: 40, size: 22, fill: ICF_COL.chalk, weight: 700 });
  const badgeBg = mk('rect', { x: w - 196, y: 16, width: 168, height: 34, rx: 17, fill: ICF_COL.beam, opacity: 0.22 }, g);
  const badgeTxt = T(g, '低频易成像', { x: w - 112, y: 40, size: 16, fill: ICF_COL.beam, weight: 700, anchor: 'middle' });

  const px0 = 64, pw = w - 128, py0 = 104, ph = 236;
  const maxF = 4.0;
  const yZero = py0 + ph * 0.72;
  const px = fx => px0 + ((fx + maxF) / (2 * maxF)) * pw;
  const py = a => yZero - a * 260;

  // Baseline axis + center line
  mk('line', { x1: px0, y1: yZero, x2: px0 + pw, y2: yZero, stroke: ICF_COL.chalk, 'stroke-width': 2.2 }, g);
  mk('line', { x1: px(0), y1: py0, x2: px(0), y2: py0 + ph, stroke: ICF_COL.dim, 'stroke-opacity': 0.28, 'stroke-width': 1.4 }, g);
  // Reference threshold |fx| = 2.0 um^-1
  [-2, 2].forEach(fv => {
    mk('line', { x1: px(fv), y1: py0, x2: px(fv), y2: py0 + ph, stroke: ICF_COL.good, 'stroke-width': 1.6, 'stroke-dasharray': '5 5' }, g);
  });
  T(g, 'fx = ±2.0 μm⁻¹', { x: px(2) - 4, y: py0 + 18, size: 13, fill: ICF_COL.good, anchor: 'end', weight: 700 });
  [-4, -2, 0, 2, 4].forEach(fv => {
    T(g, String(fv), { x: px(fv), y: yZero + 22, size: 14, fill: ICF_COL.dim, anchor: 'middle' });
  });
  T(g, '空间频率 fx = sinθ / λ (μm⁻¹)', { x: px0 + pw * 0.5, y: py0 + ph + 34, size: 15, fill: ICF_COL.dim, anchor: 'middle' });
  T(g, '振幅 an', { x: px0 + 4, y: py0 - 12, size: 15, fill: ICF_COL.chalk, weight: 600 });

  const envPath = mk('path', { d: '', stroke: ICF_COL.purp, 'stroke-width': 2.2, 'stroke-dasharray': '6 4', fill: 'none' }, g);
  const stems = [];
  const dots = [];
  const labels = [];
  for (let n = -3; n <= 3; n++) {
    const col = n === 0 ? ICF_COL.light : (Math.abs(n) % 2 === 1 ? ICF_COL.beam : ICF_COL.dim);
    const st = mk('line', { x1: px(0), y1: yZero, x2: px(0), y2: yZero, stroke: col, 'stroke-width': n === 0 ? 4 : 3.2 }, g);
    const dt = mk('circle', { cx: px(0), cy: yZero, r: n === 0 ? 6 : 5, fill: col }, g);
    const lb = T(g, `${n}级`, { x: px(0), y: yZero - 14, size: 13, fill: col, anchor: 'middle', weight: 700 });
    stems.push(st); dots.push(dt); labels.push(lb);
  }

  // Slider track: pitch p from 0.35 to 1.50 um
  const minP = 0.35, maxP = 1.50;
  const trackX = 64, trackW = w - 128, trackY = h - 42;
  mk('line', { x1: trackX, y1: trackY, x2: trackX + trackW, y2: trackY, stroke: ICF_COL.dim, 'stroke-opacity': 0.35, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const zEnd = trackX + ((0.50 - minP) / (maxP - minP)) * trackW;
  mk('rect', { x: trackX, y: trackY - 11, width: zEnd - trackX, height: 22, rx: 4, fill: ICF_COL.good, opacity: 0.22 }, g);
  const fillBar = mk('line', { x1: trackX, y1: trackY, x2: trackX, y2: trackY, stroke: ICF_COL.light, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const knob = mk('circle', { cx: trackX, cy: trackY, r: 12, fill: ICF_COL.light, stroke: COL.board, 'stroke-width': 3 }, g);
  const hitEl = mk('rect', { x: trackX - 18, y: trackY - 24, width: trackW + 36, height: 48, fill: 'transparent', class: 'icf-knob-hit' }, g);
  hitEl.setAttribute('role', 'slider');
  hitEl.setAttribute('aria-label', '光栅周期 p (μm)');

  const readTxt = T(g, '', { x: w * 0.5, y: h - 68, size: 18, fill: ICF_COL.chalk, weight: 600, anchor: 'middle' });
  T(g, '0.35 μm', { x: trackX, y: trackY + 28, size: 14, fill: ICF_COL.good, anchor: 'middle', weight: 700 });
  T(g, '0.50 μm (f₁=2.0)', { x: zEnd + 36, y: trackY + 28, size: 14, fill: ICF_COL.good, anchor: 'start', weight: 700 });
  T(g, '1.50 μm (疏线)', { x: trackX + trackW, y: trackY + 28, size: 14, fill: ICF_COL.dim, anchor: 'end' });

  let curP = Math.round(initPitch * 20) / 20;
  let lastKey = '';
  function render(raw) {
    const p = Math.max(minP, Math.min(maxP, Math.round(raw * 20) / 20));
    const key = p.toFixed(2);
    if (key === lastKey) return;
    lastKey = key;
    curP = p;

    // Sinc envelope: 0.5 * sin(pi*fx*p/2) / (pi*fx*p/2)
    const ePts = [];
    for (let i = 0; i <= 100; i++) {
      const fx = -maxF + (i / 100) * 2 * maxF;
      const arg = Math.PI * fx * p * 0.5;
      const val = Math.abs(arg) < 1e-4 ? 0.5 : 0.5 * (Math.sin(arg) / arg);
      ePts.push(`${i ? 'L' : 'M'}${px(fx).toFixed(1)} ${py(val).toFixed(1)}`);
    }
    envPath.setAttribute('d', ePts.join(' '));

    for (let idx = 0; idx < 7; idx++) {
      const n = idx - 3;
      const fx = n / p;
      const visible = Math.abs(fx) <= maxF && Math.abs(n) % 2 === (n === 0 ? 0 : 1);
      const amp = n === 0 ? 0.5 : (Math.abs(n) % 2 === 1 ? Math.sin((n * Math.PI) / 2) / (n * Math.PI) : 0);
      const xx = px(Math.max(-maxF, Math.min(maxF, fx)));
      const yy = py(amp);
      const op = visible ? '1' : '0';
      stems[idx].setAttribute('x1', xx.toFixed(1));
      stems[idx].setAttribute('x2', xx.toFixed(1));
      stems[idx].setAttribute('y2', yy.toFixed(1));
      stems[idx].setAttribute('opacity', op);
      dots[idx].setAttribute('cx', xx.toFixed(1));
      dots[idx].setAttribute('cy', yy.toFixed(1));
      dots[idx].setAttribute('opacity', op);
      labels[idx].setAttribute('x', xx.toFixed(1));
      labels[idx].setAttribute('y', (amp >= 0 ? yy - 12 : yy + 22).toFixed(1));
      labels[idx].setAttribute('transform', '');
      labels[idx].setAttribute('opacity', op);
    }

    const kx = trackX + ((p - minP) / (maxP - minP)) * trackW;
    knob.setAttribute('cx', kx.toFixed(1));
    fillBar.setAttribute('x2', kx.toFixed(1));
    const f1 = 1 / p;
    const ok = f1 >= 2.0;
    const col = ok ? ICF_COL.good : ICF_COL.beam;
    badgeBg.setAttribute('fill', col);
    badgeTxt.setAttribute('fill', col);
    badgeTxt.textContent = ok ? '高频强衍射 f₁≥2 ✓' : '衍射级较集中';
    knob.setAttribute('fill', col);
    fillBar.setAttribute('stroke', col);
    readTxt.textContent = `光栅周期 p = ${p.toFixed(2)} μm  →  一级衍射频率 f₁ = 1/p = ${f1.toFixed(2)} μm⁻¹`;
    hitEl.setAttribute('aria-valuenow', key);
  }
  render(curP);
  let onChange = null;
  const knobCtrl = icfBindKnob(hitEl, {
    min: minP, max: maxP, step: 0.05,
    getVal: () => curP,
    setVal: v => render(v),
    trackX, trackW,
    onUpdate: v => { if (onChange) onChange(v); },
  });
  return {
    g, hitEl,
    getP: () => curP,
    getF1: () => 1 / curP,
    to(v) { render(v); },
    live(on = true, cb = null) { onChange = cb; knobCtrl.enable(on); },
    destroy() { knobCtrl.destroy(); },
  };
}

// ---------- ch09 component: Projection Lithography Pupil Cutoff & Aerial Image Explorer ----------
// Interactive max diffraction order slider Nmax (0..9) for equal L/S grating (w = p/2).
// Shows discrete orders passing pupil window on top + reconstructed coherent aerial image I(x) vs ideal mask on bottom.
function icfProjectionImagingExplorer(parent, { x = 745, y = 165, w = 755, h = 505, initN = 0 } = {}) {
  const g = G(parent, { x, y });
  mk('rect', { x: 0, y: 0, width: w, height: h, rx: 14, fill: ICF_COL.card, stroke: ICF_COL.dim, 'stroke-width': 2, 'stroke-opacity': 0.55 }, g);
  T(g, '光瞳截断级次 Nmax 与晶圆空间像 I(x)', { x: 28, y: 40, size: 21, fill: ICF_COL.chalk, weight: 700 });
  const badgeBg = mk('rect', { x: w - 196, y: 16, width: 168, height: 34, rx: 17, fill: ICF_COL.bad, opacity: 0.22 }, g);
  const badgeTxt = T(g, '仅 0 级·无图形', { x: w - 112, y: 40, size: 16, fill: ICF_COL.bad, weight: 700, anchor: 'middle' });

  // Top panel: Pupil frequency window showing orders -9..+9
  const fpX0 = 64, fpW = w - 128, fpY0 = 86, fpH = 88, fpBase = fpY0 + fpH - 14;
  const maxOrd = 9.5;
  const fxMap = n => fpX0 + ((n + maxOrd) / (2 * maxOrd)) * fpW;
  const pupilRect = mk('rect', { x: fxMap(-0.4), y: fpY0, width: fxMap(0.4) - fxMap(-0.4), height: fpH, rx: 6, fill: ICF_COL.beam, opacity: 0.16, stroke: ICF_COL.beam, 'stroke-width': 1.8, 'stroke-dasharray': '5 4' }, g);
  mk('line', { x1: fpX0, y1: fpBase, x2: fpX0 + fpW, y2: fpBase, stroke: ICF_COL.chalk, 'stroke-width': 1.8 }, g);
  T(g, '频谱面光瞳窗口', { x: fpX0 + 6, y: fpY0 + 18, size: 13, fill: ICF_COL.beam, weight: 700 });
  const ordStems = [], ordDots = [];
  const oddOrders = [-9, -7, -5, -3, -1, 0, 1, 3, 5, 7, 9];
  oddOrders.forEach(n => {
    const xx = fxMap(n);
    const amp = n === 0 ? 0.5 : Math.abs(Math.sin((n * Math.PI) / 2) / (n * Math.PI));
    const yy = fpBase - amp * 116;
    const st = mk('line', { x1: xx.toFixed(1), y1: fpBase, x2: xx.toFixed(1), y2: yy.toFixed(1), stroke: ICF_COL.dim, 'stroke-width': n === 0 ? 4 : 3 }, g);
    const dt = mk('circle', { cx: xx.toFixed(1), cy: yy.toFixed(1), r: n === 0 ? 5.5 : 4.2, fill: ICF_COL.dim }, g);
    ordStems.push({ n, el: st });
    ordDots.push({ n, el: dt });
    if (Math.abs(n) === 0 || Math.abs(n) === 1 || Math.abs(n) === 3 || Math.abs(n) === 5 || Math.abs(n) === 9) {
      T(g, String(n), { x: xx, y: fpBase + 16, size: 12, fill: ICF_COL.dim, anchor: 'middle' });
    }
  });

  // Bottom panel: Reconstructed aerial image I(x) over [-p, p]
  const px0 = 64, pw = w - 128, py0 = 212, ph = 162;
  const maxI = 1.45;
  const ixMap = u => px0 + ((u + 1.0) / 2.0) * pw; // u = x/p in [-1, 1]
  const iyMap = iv => py0 + ph - Math.max(0, Math.min(maxI, iv)) / maxI * ph;

  // Ideal mask square wave (dashed)
  const maskPts = [];
  for (let i = 0; i <= 160; i++) {
    const u = -1.0 + (i / 160) * 2.0;
    const um = ((u + 1.5) % 1.0) - 0.5;
    const val = Math.abs(um) < 0.25 ? 1.0 : 0.0;
    maskPts.push(`${i ? 'L' : 'M'}${ixMap(u).toFixed(1)} ${iyMap(val).toFixed(1)}`);
  }
  mk('path', { d: maskPts.join(' '), stroke: ICF_COL.dim, 'stroke-width': 2, 'stroke-dasharray': '6 5', fill: 'none' }, g);
  mk('path', { d: `M${px0} ${py0} V${py0 + ph} H${px0 + pw}`, stroke: ICF_COL.chalk, 'stroke-width': 2, fill: 'none' }, g);
  T(g, '光强 I(x)', { x: px0 - 6, y: py0 - 8, size: 14, fill: ICF_COL.chalk, weight: 600 });
  T(g, '晶圆位置 x / p（虚线为理想掩模）', { x: px0 + pw * 0.5, y: py0 + ph + 26, size: 14, fill: ICF_COL.dim, anchor: 'middle' });
  [0, 0.5, 1.0].forEach(iv => {
    const yy = iyMap(iv);
    mk('line', { x1: px0, y1: yy, x2: px0 + pw, y2: yy, stroke: ICF_COL.dim, 'stroke-opacity': 0.14, 'stroke-width': 1.2 }, g);
    T(g, iv.toFixed(1), { x: px0 - 8, y: yy + 5, size: 13, fill: ICF_COL.dim, anchor: 'end' });
  });
  const imgPath = mk('path', { d: '', stroke: ICF_COL.light, 'stroke-width': 3.5, fill: 'none' }, g);

  // Slider track: Nmax from 0 to 9 (integer)
  const minN = 0, maxN = 9;
  const trackX = 64, trackW = w - 128, trackY = h - 42;
  mk('line', { x1: trackX, y1: trackY, x2: trackX + trackW, y2: trackY, stroke: ICF_COL.dim, 'stroke-opacity': 0.35, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const z0 = trackX + (3 / maxN) * trackW;
  mk('rect', { x: z0, y: trackY - 11, width: trackX + trackW - z0, height: 22, rx: 4, fill: ICF_COL.good, opacity: 0.2 }, g);
  const fillBar = mk('line', { x1: trackX, y1: trackY, x2: trackX, y2: trackY, stroke: ICF_COL.light, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const knob = mk('circle', { cx: trackX, cy: trackY, r: 12, fill: ICF_COL.light, stroke: COL.board, 'stroke-width': 3 }, g);
  const hitEl = mk('rect', { x: trackX - 18, y: trackY - 24, width: trackW + 36, height: 48, fill: 'transparent', class: 'icf-knob-hit' }, g);
  hitEl.setAttribute('role', 'slider');
  hitEl.setAttribute('aria-label', '最大透过衍射级次 Nmax');

  const readTxt = T(g, '', { x: w * 0.5, y: h - 68, size: 18, fill: ICF_COL.chalk, weight: 600, anchor: 'middle' });
  T(g, '0 (直流)', { x: trackX, y: trackY + 28, size: 14, fill: ICF_COL.bad, anchor: 'start', weight: 600 });
  T(g, '3 (陡峭)', { x: z0, y: trackY + 28, size: 14, fill: ICF_COL.good, anchor: 'middle', weight: 700 });
  T(g, '9 (近方波)', { x: trackX + trackW, y: trackY + 28, size: 14, fill: ICF_COL.good, anchor: 'end', weight: 700 });

  let curN = Math.round(initN);
  let lastKey = '';
  function render(raw) {
    const nMax = Math.max(minN, Math.min(maxN, Math.round(raw)));
    const key = String(nMax);
    if (key === lastKey) return;
    lastKey = key;
    curN = nMax;

    const span = nMax + 0.45;
    pupilRect.setAttribute('x', fxMap(-span).toFixed(1));
    pupilRect.setAttribute('width', (fxMap(span) - fxMap(-span)).toFixed(1));
    ordStems.forEach(o => {
      const pass = Math.abs(o.n) <= nMax;
      const col = !pass ? ICF_COL.dim : (o.n === 0 ? ICF_COL.light : ICF_COL.beam);
      o.el.setAttribute('stroke', col);
      o.el.setAttribute('opacity', pass ? '1' : '0.28');
    });
    ordDots.forEach(o => {
      const pass = Math.abs(o.n) <= nMax;
      const col = !pass ? ICF_COL.dim : (o.n === 0 ? ICF_COL.light : ICF_COL.beam);
      o.el.setAttribute('fill', col);
      o.el.setAttribute('opacity', pass ? '1' : '0.28');
    });

    const pts = [];
    for (let i = 0; i <= 120; i++) {
      const u = -1.0 + (i / 120) * 2.0;
      let E = 0.5;
      for (let k = 1; k <= nMax; k += 2) {
        const sgn = ((k - 1) / 2) % 2 === 0 ? 1 : -1;
        E += (2 / (k * Math.PI)) * sgn * Math.cos(2 * Math.PI * k * u);
      }
      const I = E * E;
      pts.push(`${i ? 'L' : 'M'}${ixMap(u).toFixed(1)} ${iyMap(I).toFixed(1)}`);
    }
    imgPath.setAttribute('d', pts.join(' '));

    const kx = trackX + (nMax / maxN) * trackW;
    knob.setAttribute('cx', kx.toFixed(1));
    fillBar.setAttribute('x2', kx.toFixed(1));
    const col = nMax === 0 ? ICF_COL.bad : (nMax >= 3 ? ICF_COL.good : ICF_COL.light);
    const bTxt = nMax === 0 ? '仅 0 级·无图形' : (nMax >= 3 ? `多级成像 N=${nMax} ✓` : '三束成像 (0, ±1)');
    const beamCnt = 1 + 2 * Math.ceil(nMax / 2);
    const actualMaxOdd = nMax === 0 ? 0 : (nMax % 2 === 1 ? nMax : nMax - 1);
    badgeBg.setAttribute('fill', col);
    badgeTxt.setAttribute('fill', col);
    badgeTxt.textContent = bTxt;
    imgPath.setAttribute('stroke', col);
    knob.setAttribute('fill', col);
    fillBar.setAttribute('stroke', col);
    readTxt.textContent = `光瞳截断 Nmax = ${nMax}  →  透过 ${beamCnt} 束有效衍射光（最高奇数级 ±${actualMaxOdd}）`;
    hitEl.setAttribute('aria-valuenow', key);
  }
  render(curN);
  let onChange = null;
  const knobCtrl = icfBindKnob(hitEl, {
    min: minN, max: maxN, step: 1,
    getVal: () => curN,
    setVal: v => render(v),
    trackX, trackW,
    onUpdate: v => { if (onChange) onChange(v); },
  });
  return {
    g, hitEl,
    getN: () => curN,
    to(v) { render(v); },
    live(on = true, cb = null) { onChange = cb; knobCtrl.enable(on); },
    destroy() { knobCtrl.destroy(); },
  };
}

// ---------- ch10 component: Cubic Unit Cell & Diamond Si Explorer ----------
// Interactive slider 0..3: 0=SC, 1=BCC, 2=FCC, 3=Diamond (Si).
function icfCrystalMillerExplorer(parent, { x = 745, y = 165, w = 755, h = 505, initIdx = 0 } = {}) {
  const g = G(parent, { x, y });
  mk('rect', { x: 0, y: 0, width: w, height: h, rx: 14, fill: ICF_COL.card, stroke: ICF_COL.dim, 'stroke-width': 2, 'stroke-opacity': 0.55 }, g);
  T(g, '四种立方晶胞结构交互对比', { x: 28, y: 40, size: 22, fill: ICF_COL.chalk, weight: 700 });
  const badgeBg = mk('rect', { x: w - 208, y: 16, width: 180, height: 34, rx: 17, fill: ICF_COL.beam, opacity: 0.22 }, g);
  const badgeTxt = T(g, '简单立方 SC', { x: w - 118, y: 40, size: 16, fill: ICF_COL.beam, weight: 700, anchor: 'middle' });

  // Isometric cube projection helper: unit coords in [-0.5, 0.5]
  const cx = 228, cy = 228, S = 152;
  const proj = (u, v, z) => [cx + (u - z) * S * 0.78, cy - v * S + (u + z) * S * 0.34];
  const corner = [
    [-0.5, -0.5, -0.5], [0.5, -0.5, -0.5], [0.5, 0.5, -0.5], [-0.5, 0.5, -0.5],
    [-0.5, -0.5, 0.5], [0.5, -0.5, 0.5], [0.5, 0.5, 0.5], [-0.5, 0.5, 0.5],
  ];
  const edges = [
    [0, 1, 1], [0, 3, 1], [0, 4, 1],
    [1, 2, 0], [2, 3, 0], [3, 7, 0], [7, 6, 0], [6, 5, 0], [5, 4, 0], [4, 7, 0], [5, 1, 0], [6, 2, 0],
  ];
  edges.forEach(([a, b, dash]) => {
    const [x1, y1] = proj(...corner[a]);
    const [x2, y2] = proj(...corner[b]);
    mk('line', {
      x1: x1.toFixed(1), y1: y1.toFixed(1), x2: x2.toFixed(1), y2: y2.toFixed(1),
      stroke: ICF_COL.dim, 'stroke-width': dash ? 1.6 : 2.2,
      'stroke-dasharray': dash ? '5 4' : 'none', 'stroke-opacity': dash ? 0.45 : 0.85,
    }, g);
  });

  // Bonds inside Diamond (connect tetrahedral atoms to nearest corners/faces)
  const bondGroup = G(g);
  const tetPts = [
    [-0.25, -0.25, -0.25], [-0.25, 0.25, 0.25], [0.25, -0.25, 0.25], [0.25, 0.25, -0.25],
  ];
  const bondPairs = [
    [tetPts[0], [-0.5, -0.5, -0.5]], [tetPts[0], [0, 0, -0.5]], [tetPts[0], [0, -0.5, 0]], [tetPts[0], [-0.5, 0, 0]],
    [tetPts[1], [-0.5, 0.5, 0.5]], [tetPts[1], [0, 0, 0.5]], [tetPts[1], [0, 0.5, 0]], [tetPts[1], [-0.5, 0, 0]],
    [tetPts[2], [0.5, -0.5, 0.5]], [tetPts[2], [0, 0, 0.5]], [tetPts[2], [0, -0.5, 0]], [tetPts[2], [0.5, 0, 0]],
    [tetPts[3], [0.5, 0.5, -0.5]], [tetPts[3], [0, 0, -0.5]], [tetPts[3], [0, 0.5, 0]], [tetPts[3], [0.5, 0, 0]],
  ];
  bondPairs.forEach(([p1, p2]) => {
    const [x1, y1] = proj(...p1), [x2, y2] = proj(...p2);
    mk('line', { x1: x1.toFixed(1), y1: y1.toFixed(1), x2: x2.toFixed(1), y2: y2.toFixed(1), stroke: ICF_COL.good, 'stroke-width': 2.2, 'stroke-opacity': 0.72 }, bondGroup);
  });

  // Atom groups
  corner.forEach(c => {
    const [ax, ay] = proj(...c);
    mk('circle', { cx: ax.toFixed(1), cy: ay.toFixed(1), r: 10, fill: ICF_COL.beam, stroke: COL.board, 'stroke-width': 2.5 }, g);
  });
  const bccGroup = G(g);
  {
    const [ax, ay] = proj(0, 0, 0);
    mk('circle', { cx: ax.toFixed(1), cy: ay.toFixed(1), r: 12, fill: ICF_COL.light, stroke: COL.board, 'stroke-width': 2.5 }, bccGroup);
  }
  const fccGroup = G(g);
  [[0, 0, -0.5], [0, 0, 0.5], [0, -0.5, 0], [0, 0.5, 0], [-0.5, 0, 0], [0.5, 0, 0]].forEach(fc => {
    const [ax, ay] = proj(...fc);
    mk('circle', { cx: ax.toFixed(1), cy: ay.toFixed(1), r: 9.5, fill: ICF_COL.purp, stroke: COL.board, 'stroke-width': 2.5 }, fccGroup);
  });
  const diaGroup = G(g);
  tetPts.forEach(tp => {
    const [ax, ay] = proj(...tp);
    mk('circle', { cx: ax.toFixed(1), cy: ay.toFixed(1), r: 10.5, fill: ICF_COL.good, stroke: COL.board, 'stroke-width': 2.5 }, diaGroup);
  });

  // Right metrics card
  mk('rect', { x: 422, y: 84, width: 298, height: 278, rx: 12, fill: '#1b2824', stroke: ICF_COL.dim, 'stroke-opacity': 0.35 }, g);
  const nameTxt = T(g, '', { x: 448, y: 128, size: 22, fill: ICF_COL.light, weight: 700 });
  const atomsTxt = T(g, '', { x: 448, y: 184, size: 20, fill: ICF_COL.chalk, weight: 600 });
  const coordTxt = T(g, '', { x: 448, y: 230, size: 20, fill: ICF_COL.chalk, weight: 600 });
  const matTxt = T(g, '', { x: 448, y: 276, size: 19, fill: ICF_COL.beam, weight: 600 });
  const noteTxt = T(g, '', { x: 448, y: 326, size: 17, fill: ICF_COL.dim });

  // Slider track: 0..3
  const trackX = 64, trackW = w - 128, trackY = h - 42;
  mk('line', { x1: trackX, y1: trackY, x2: trackX + trackW, y2: trackY, stroke: ICF_COL.dim, 'stroke-opacity': 0.35, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const z0 = trackX + (2.75 / 3) * trackW;
  mk('rect', { x: z0, y: trackY - 11, width: trackX + trackW - z0 + 10, height: 22, rx: 4, fill: ICF_COL.good, opacity: 0.22 }, g);
  const fillBar = mk('line', { x1: trackX, y1: trackY, x2: trackX, y2: trackY, stroke: ICF_COL.light, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const knob = mk('circle', { cx: trackX, cy: trackY, r: 12, fill: ICF_COL.light, stroke: COL.board, 'stroke-width': 3 }, g);
  const hitEl = mk('rect', { x: trackX - 18, y: trackY - 24, width: trackW + 36, height: 48, fill: 'transparent', class: 'icf-knob-hit' }, g);
  hitEl.setAttribute('role', 'slider');
  hitEl.setAttribute('aria-label', '立方晶胞类型');

  const CELLS = [
    { key: 'SC', name: '简单立方 (SC)', atoms: '晶格数：8 × 1/8 = 1', coord: '配位数：6', mat: '典型：钋 (Po)', note: '顶点原子构成，堆积最疏松', col: ICF_COL.beam },
    { key: 'BCC', name: '体心立方 (BCC)', atoms: '晶格数：1 + 1 = 2', coord: '配位数：8', mat: '典型：Na、K、Fe', note: '体心多 1 个等效原子', col: ICF_COL.light },
    { key: 'FCC', name: '面心立方 (FCC)', atoms: '晶格数：1 + 3 = 4', coord: '配位数：12', mat: '典型：Al、Cu、Au', note: '六个面心各占 1/2 贡献', col: ICF_COL.purp },
    { key: 'Diamond', name: '金刚石立方 (Si)', atoms: '晶格数：4 + 4 = 8', coord: '配位数：4（共价键）', mat: '典型：Si、Ge、C', note: '两套 FCC 沿 [111] 平移 1/4', col: ICF_COL.good },
  ];
  CELLS.forEach((c, idx) => {
    const tx = trackX + (idx / 3) * trackW;
    T(g, c.key, { x: tx, y: trackY + 28, size: 15, fill: idx === 3 ? ICF_COL.good : ICF_COL.dim, anchor: idx === 0 ? 'start' : (idx === 3 ? 'end' : 'middle'), weight: idx === 3 ? 700 : 500 });
  });
  const readTxt = T(g, '', { x: w * 0.5, y: h - 68, size: 18, fill: ICF_COL.chalk, weight: 600, anchor: 'middle' });

  let curI = Math.max(0, Math.min(3, Math.round(initIdx)));
  let lastKey = '';
  function render(raw) {
    const idx = Math.max(0, Math.min(3, Math.round(raw)));
    const key = String(idx);
    if (key === lastKey) return;
    lastKey = key;
    curI = idx;
    const info = CELLS[idx];
    bccGroup.setAttribute('opacity', idx === 1 ? '1' : '0');
    fccGroup.setAttribute('opacity', (idx === 2 || idx === 3) ? '1' : '0');
    diaGroup.setAttribute('opacity', idx === 3 ? '1' : '0');
    bondGroup.setAttribute('opacity', idx === 3 ? '1' : '0');

    badgeBg.setAttribute('fill', info.col);
    badgeTxt.setAttribute('fill', info.col);
    badgeTxt.textContent = idx === 3 ? '单晶硅结构 ✓' : info.name;
    nameTxt.textContent = info.name;
    nameTxt.setAttribute('fill', info.col);
    atomsTxt.textContent = info.atoms;
    coordTxt.textContent = info.coord;
    matTxt.textContent = info.mat;
    noteTxt.textContent = info.note;

    const kx = trackX + (idx / 3) * trackW;
    knob.setAttribute('cx', kx.toFixed(1));
    knob.setAttribute('fill', info.col);
    fillBar.setAttribute('x2', kx.toFixed(1));
    fillBar.setAttribute('stroke', info.col);
    readTxt.textContent = `当前晶胞：${info.name}  |  ${info.atoms}  |  ${info.coord}`;
    hitEl.setAttribute('aria-valuenow', key);
  }
  render(curI);
  let onChange = null;
  const knobCtrl = icfBindKnob(hitEl, {
    min: 0, max: 3, step: 1,
    getVal: () => curI,
    setVal: v => render(v),
    trackX, trackW,
    onUpdate: v => { if (onChange) onChange(v); },
  });
  return {
    g, hitEl,
    getIdx: () => curI,
    to(v) { render(v); },
    live(on = true, cb = null) { onChange = cb; knobCtrl.enable(on); },
    destroy() { knobCtrl.destroy(); },
  };
}

// ---------- ch11 component: CZ Crystal Pulling Impurity Segregation (Scheil) Explorer ----------
// Interactive segregation coefficient k slider (0.05..0.95, step 0.05). Plots Cs(f)/C0 = k*(1-f)^(k-1).
function icfSegregationExplorer(parent, { x = 745, y = 165, w = 755, h = 505, initK = 0.15 } = {}) {
  const g = G(parent, { x, y });
  mk('rect', { x: 0, y: 0, width: w, height: h, rx: 14, fill: ICF_COL.card, stroke: ICF_COL.dim, 'stroke-width': 2, 'stroke-opacity': 0.55 }, g);
  T(g, 'Scheil 杂质偏析曲线：Cs / C₀ = k(1−f)ᵏ⁻¹', { x: 28, y: 40, size: 21, fill: ICF_COL.chalk, weight: 700 });
  const badgeBg = mk('rect', { x: w - 196, y: 16, width: 168, height: 34, rx: 17, fill: ICF_COL.bad, opacity: 0.22 }, g);
  const badgeTxt = T(g, '首尾偏差剧烈', { x: w - 112, y: 40, size: 16, fill: ICF_COL.bad, weight: 700, anchor: 'middle' });

  const px0 = 76, pw = w - 132, py0 = 96, ph = 264;
  const maxF = 0.90, maxC = 2.6;
  const fx = f => px0 + (f / maxF) * pw;
  const fy = c => py0 + ph - Math.min(maxC, Math.max(0, c)) / maxC * ph;

  // Grid & axes
  mk('path', { d: `M${px0} ${py0} V${py0 + ph} H${px0 + pw}`, stroke: ICF_COL.chalk, 'stroke-width': 2.2, fill: 'none' }, g);
  [0.5, 1.0, 2.0].forEach(cv => {
    const yy = fy(cv);
    mk('line', { x1: px0, y1: yy, x2: px0 + pw, y2: yy, stroke: cv === 1.0 ? ICF_COL.good : ICF_COL.dim, 'stroke-opacity': cv === 1.0 ? 0.55 : 0.16, 'stroke-width': cv === 1.0 ? 1.8 : 1.2, 'stroke-dasharray': cv === 1.0 ? '6 4' : 'none' }, g);
    T(g, cv.toFixed(1), { x: px0 - 10, y: yy + 5, size: 14, fill: cv === 1.0 ? ICF_COL.good : ICF_COL.dim, anchor: 'end' });
  });
  [0, 0.3, 0.6, 0.9].forEach(fv => {
    const xx = fx(fv);
    mk('line', { x1: xx, y1: py0 + ph, x2: xx, y2: py0 + ph + 6, stroke: ICF_COL.chalk, 'stroke-width': 1.8 }, g);
    T(g, `${Math.round(fv * 100)}%`, { x: xx, y: py0 + ph + 24, size: 14, fill: ICF_COL.dim, anchor: 'middle' });
  });
  T(g, 'Cs / C₀', { x: px0 - 8, y: py0 - 12, size: 15, fill: ICF_COL.chalk, weight: 600 });
  T(g, '已凝固比例 f（晶种端 → 尾部）', { x: px0 + pw * 0.5, y: py0 + ph + 46, size: 15, fill: ICF_COL.dim, anchor: 'middle' });
  T(g, '理想均匀 Cs = C₀', { x: px0 + 10, y: fy(1.0) - 8, size: 13, fill: ICF_COL.good, weight: 700 });

  // Reference Boron (k=0.80) faint curve
  const bPts = [];
  for (let i = 0; i <= 60; i++) {
    const f = (i / 60) * maxF;
    const c = 0.80 * Math.pow(1 - f, -0.20);
    bPts.push(`${i ? 'L' : 'M'}${fx(f).toFixed(1)} ${fy(c).toFixed(1)}`);
  }
  mk('path', { d: bPts.join(' '), stroke: ICF_COL.good, 'stroke-width': 1.8, 'stroke-dasharray': '5 5', 'stroke-opacity': 0.55, fill: 'none' }, g);
  T(g, 'B (k=0.80)', { x: fx(0.86), y: fy(1.32) - 8, size: 13, fill: ICF_COL.good, anchor: 'end', weight: 600 });

  const curvePath = mk('path', { d: '', stroke: ICF_COL.light, 'stroke-width': 3.6, fill: 'none' }, g);
  const startDot = mk('circle', { cx: fx(0), cy: fy(0.15), r: 6, fill: ICF_COL.light }, g);

  // Slider track: k in [0.05, 0.95]
  const minK = 0.05, maxK = 0.95;
  const trackX = 64, trackW = w - 128, trackY = h - 42;
  mk('line', { x1: trackX, y1: trackY, x2: trackX + trackW, y2: trackY, stroke: ICF_COL.dim, 'stroke-opacity': 0.35, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const z0 = trackX + ((0.75 - minK) / (maxK - minK)) * trackW;
  mk('rect', { x: z0, y: trackY - 11, width: trackX + trackW - z0, height: 22, rx: 4, fill: ICF_COL.good, opacity: 0.2 }, g);
  const fillBar = mk('line', { x1: trackX, y1: trackY, x2: trackX, y2: trackY, stroke: ICF_COL.light, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const knob = mk('circle', { cx: trackX, cy: trackY, r: 12, fill: ICF_COL.light, stroke: COL.board, 'stroke-width': 3 }, g);
  const hitEl = mk('rect', { x: trackX - 18, y: trackY - 24, width: trackW + 36, height: 48, fill: 'transparent', class: 'icf-knob-hit' }, g);
  hitEl.setAttribute('role', 'slider');
  hitEl.setAttribute('aria-label', '偏析系数 k');

  const readTxt = T(g, '', { x: w * 0.5, y: h - 68, size: 18, fill: ICF_COL.chalk, weight: 600, anchor: 'middle' });
  T(g, '0.05 (强偏析)', { x: trackX, y: trackY + 28, size: 14, fill: ICF_COL.bad, anchor: 'start', weight: 600 });
  T(g, '0.35 (P)', { x: trackX + ((0.35 - minK) / (maxK - minK)) * trackW, y: trackY + 28, size: 14, fill: ICF_COL.light, anchor: 'middle', weight: 600 });
  T(g, '0.80 (B)', { x: trackX + ((0.80 - minK) / (maxK - minK)) * trackW, y: trackY + 28, size: 14, fill: ICF_COL.good, anchor: 'middle', weight: 700 });

  let curK = Math.round(initK * 20) / 20;
  let lastKey = '';
  function render(raw) {
    const k = Math.max(minK, Math.min(maxK, Math.round(raw * 20) / 20));
    const key = k.toFixed(2);
    if (key === lastKey) return;
    lastKey = key;
    curK = k;

    const pts = [];
    for (let i = 0; i <= 60; i++) {
      const f = (i / 60) * maxF;
      const c = k * Math.pow(1 - f, k - 1);
      pts.push(`${i ? 'L' : 'M'}${fx(f).toFixed(1)} ${fy(c).toFixed(1)}`);
    }
    curvePath.setAttribute('d', pts.join(' '));
    startDot.setAttribute('cy', fy(k).toFixed(1));
    const ratio = Math.pow(1 - 0.80, k - 1);

    const kx = trackX + ((k - minK) / (maxK - minK)) * trackW;
    knob.setAttribute('cx', kx.toFixed(1));
    fillBar.setAttribute('x2', kx.toFixed(1));
    const ok = k >= 0.75;
    const col = ok ? ICF_COL.good : (k >= 0.30 ? ICF_COL.light : ICF_COL.bad);
    badgeBg.setAttribute('fill', col);
    badgeTxt.setAttribute('fill', col);
    badgeTxt.textContent = ok ? '轴向较均匀 ✓' : (k >= 0.30 ? '中等偏析' : '尾端急剧富集');
    curvePath.setAttribute('stroke', col);
    startDot.setAttribute('fill', col);
    knob.setAttribute('fill', col);
    fillBar.setAttribute('stroke', col);
    readTxt.textContent = `k = ${k.toFixed(2)}  →  晶种端 ${k.toFixed(2)} C₀，f=80% 处升至 ${(k * ratio).toFixed(2)} C₀（${ratio.toFixed(1)}×）`;
    hitEl.setAttribute('aria-valuenow', key);
  }
  render(curK);
  let onChange = null;
  const knobCtrl = icfBindKnob(hitEl, {
    min: minK, max: maxK, step: 0.05,
    getVal: () => curK,
    setVal: v => render(v),
    trackX, trackW,
    onUpdate: v => { if (onChange) onChange(v); },
  });
  return {
    g, hitEl,
    getK: () => curK,
    to(v) { render(v); },
    live(on = true, cb = null) { onChange = cb; knobCtrl.enable(on); },
    destroy() { knobCtrl.destroy(); },
  };
}

// ---------- ch12 component: Deal-Grove Thermal Oxidation Kinetics Explorer ----------
// Interactive oxidation time slider t (0..120 min, step 5) at 1000 C.
// Plots Dry O2 vs Wet H2O Xox(t) in nm using Xox = (A/2)*(sqrt(1 + 4*B*t/A^2) - 1).
function icfDealGroveExplorer(parent, { x = 745, y = 165, w = 755, h = 505, initT = 20 } = {}) {
  const g = G(parent, { x, y });
  mk('rect', { x: 0, y: 0, width: w, height: h, rx: 14, fill: ICF_COL.card, stroke: ICF_COL.dim, 'stroke-width': 2, 'stroke-opacity': 0.55 }, g);
  T(g, '1000 ℃ 热氧化动力学：干氧 vs 湿氧 (Deal-Grove)', { x: 28, y: 40, size: 20, fill: ICF_COL.chalk, weight: 700 });
  const badgeBg = mk('rect', { x: w - 196, y: 16, width: 168, height: 34, rx: 17, fill: ICF_COL.light, opacity: 0.22 }, g);
  const badgeTxt = T(g, '薄氧过渡区', { x: w - 112, y: 40, size: 16, fill: ICF_COL.light, weight: 700, anchor: 'middle' });

  const dgNm = (min, B, BA) => {
    const A = B / BA, th = min / 60;
    return (A / 2) * (Math.sqrt(1 + (4 * B * th) / (A * A)) - 1) * 1000;
  };
  const B_DRY = 0.0117, BA_DRY = 0.071;
  const B_WET = 0.287, BA_WET = 1.27;

  const px0 = 76, pw = w - 132, py0 = 94, ph = 248;
  const maxT = 120, maxX = 720;
  const tx = t => px0 + (t / maxT) * pw;
  const ty = nm => py0 + ph - Math.min(maxX, Math.max(0, nm)) / maxX * ph;

  mk('path', { d: `M${px0} ${py0} V${py0 + ph} H${px0 + pw}`, stroke: ICF_COL.chalk, 'stroke-width': 2.2, fill: 'none' }, g);
  [200, 500, 700].forEach(yv => {
    const yy = ty(yv);
    mk('line', { x1: px0, y1: yy, x2: px0 + pw, y2: yy, stroke: yv === 500 ? ICF_COL.good : ICF_COL.dim, 'stroke-opacity': yv === 500 ? 0.6 : 0.16, 'stroke-width': yv === 500 ? 1.8 : 1.2, 'stroke-dasharray': yv === 500 ? '6 4' : 'none' }, g);
    T(g, `${yv}`, { x: px0 - 10, y: yy + 5, size: 14, fill: yv === 500 ? ICF_COL.good : ICF_COL.dim, anchor: 'end' });
  });
  [0, 40, 80, 120].forEach(tv => {
    const xx = tx(tv);
    mk('line', { x1: xx, y1: py0 + ph, x2: xx, y2: py0 + ph + 6, stroke: ICF_COL.chalk, 'stroke-width': 1.8 }, g);
    T(g, `${tv}`, { x: xx, y: py0 + ph + 24, size: 14, fill: ICF_COL.dim, anchor: 'middle' });
  });
  T(g, 'Xox (nm)', { x: px0 - 8, y: py0 - 12, size: 15, fill: ICF_COL.chalk, weight: 600 });
  T(g, '氧化时间 t (min)', { x: px0 + pw * 0.5, y: py0 + ph + 44, size: 15, fill: ICF_COL.dim, anchor: 'middle' });
  T(g, '目标湿氧 ≥ 500 nm', { x: px0 + 10, y: ty(500) - 8, size: 13, fill: ICF_COL.good, weight: 700 });

  // Full faint guide curves
  const wFull = [], dFull = [];
  for (let i = 0; i <= 48; i++) {
    const tt = (i / 48) * maxT;
    wFull.push(`${i ? 'L' : 'M'}${tx(tt).toFixed(1)} ${ty(dgNm(tt, B_WET, BA_WET)).toFixed(1)}`);
    dFull.push(`${i ? 'L' : 'M'}${tx(tt).toFixed(1)} ${ty(dgNm(tt, B_DRY, BA_DRY)).toFixed(1)}`);
  }
  mk('path', { d: wFull.join(' '), stroke: ICF_COL.beam, 'stroke-width': 2, 'stroke-dasharray': '5 5', 'stroke-opacity': 0.45, fill: 'none' }, g);
  mk('path', { d: dFull.join(' '), stroke: ICF_COL.purp, 'stroke-width': 2, 'stroke-dasharray': '5 5', 'stroke-opacity': 0.45, fill: 'none' }, g);
  T(g, '湿氧 H₂O', { x: tx(114), y: ty(645) - 10, size: 14, fill: ICF_COL.beam, anchor: 'end', weight: 700 });
  T(g, '干氧 O₂', { x: tx(114), y: ty(92) - 10, size: 14, fill: ICF_COL.purp, anchor: 'end', weight: 700 });

  const wetPath = mk('path', { d: '', stroke: ICF_COL.beam, 'stroke-width': 3.6, fill: 'none' }, g);
  const dryPath = mk('path', { d: '', stroke: ICF_COL.purp, 'stroke-width': 3.2, fill: 'none' }, g);
  const wetDot = mk('circle', { cx: tx(0), cy: ty(0), r: 7, fill: ICF_COL.beam, stroke: COL.board, 'stroke-width': 2 }, g);
  const dryDot = mk('circle', { cx: tx(0), cy: ty(0), r: 6, fill: ICF_COL.purp, stroke: COL.board, 'stroke-width': 2 }, g);

  const trackX = 64, trackW = w - 128, trackY = h - 42;
  mk('line', { x1: trackX, y1: trackY, x2: trackX + trackW, y2: trackY, stroke: ICF_COL.dim, 'stroke-opacity': 0.35, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const z0 = trackX + (77 / maxT) * trackW;
  mk('rect', { x: z0, y: trackY - 11, width: trackX + trackW - z0, height: 22, rx: 4, fill: ICF_COL.good, opacity: 0.2 }, g);
  const fillBar = mk('line', { x1: trackX, y1: trackY, x2: trackX, y2: trackY, stroke: ICF_COL.light, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const knob = mk('circle', { cx: trackX, cy: trackY, r: 12, fill: ICF_COL.light, stroke: COL.board, 'stroke-width': 3 }, g);
  const hitEl = mk('rect', { x: trackX - 18, y: trackY - 24, width: trackW + 36, height: 48, fill: 'transparent', class: 'icf-knob-hit' }, g);
  hitEl.setAttribute('role', 'slider');
  hitEl.setAttribute('aria-label', '氧化时间 min');

  const readTxt = T(g, '', { x: w * 0.5, y: h - 68, size: 18, fill: ICF_COL.chalk, weight: 600, anchor: 'middle' });
  T(g, '0 min', { x: trackX, y: trackY + 28, size: 14, fill: ICF_COL.dim, anchor: 'start' });
  T(g, '80 min (≈514 nm)', { x: trackX + (80 / maxT) * trackW, y: trackY + 28, size: 14, fill: ICF_COL.good, anchor: 'middle', weight: 700 });
  T(g, '120 min', { x: trackX + trackW, y: trackY + 28, size: 14, fill: ICF_COL.good, anchor: 'end' });

  let curT = Math.round(initT / 5) * 5;
  let lastKey = '';
  function render(raw) {
    const t = Math.max(0, Math.min(maxT, Math.round(raw / 5) * 5));
    const key = String(t);
    if (key === lastKey) return;
    lastKey = key;
    curT = t;

    const wPts = [], dPts = [];
    const steps = Math.max(1, Math.round(t / 2.5));
    for (let i = 0; i <= steps; i++) {
      const tt = (i / steps) * t;
      wPts.push(`${i ? 'L' : 'M'}${tx(tt).toFixed(1)} ${ty(dgNm(tt, B_WET, BA_WET)).toFixed(1)}`);
      dPts.push(`${i ? 'L' : 'M'}${tx(tt).toFixed(1)} ${ty(dgNm(tt, B_DRY, BA_DRY)).toFixed(1)}`);
    }
    const wEnd = dgNm(t, B_WET, BA_WET), dEnd = dgNm(t, B_DRY, BA_DRY);
    wetPath.setAttribute('d', t === 0 ? `M${tx(0)} ${ty(0)}` : wPts.join(' '));
    dryPath.setAttribute('d', t === 0 ? `M${tx(0)} ${ty(0)}` : dPts.join(' '));
    wetDot.setAttribute('cx', tx(t).toFixed(1));
    wetDot.setAttribute('cy', ty(wEnd).toFixed(1));
    dryDot.setAttribute('cx', tx(t).toFixed(1));
    dryDot.setAttribute('cy', ty(dEnd).toFixed(1));

    const kx = trackX + (t / maxT) * trackW;
    knob.setAttribute('cx', kx.toFixed(1));
    fillBar.setAttribute('x2', kx.toFixed(1));
    const ok = wEnd >= 500;
    const col = ok ? ICF_COL.good : (t >= 35 ? ICF_COL.beam : ICF_COL.light);
    badgeBg.setAttribute('fill', col);
    badgeTxt.setAttribute('fill', col);
    badgeTxt.textContent = ok ? '扩散控制厚氧 ✓' : (t <= 15 ? '线性反应控制区' : '过渡区');
    knob.setAttribute('fill', col);
    fillBar.setAttribute('stroke', col);
    readTxt.textContent = `t = ${t} min  →  湿氧 ${Math.round(wEnd)} nm（耗硅 ${Math.round(wEnd * 0.44)} nm） |  干氧 ${Math.round(dEnd)} nm`;
    hitEl.setAttribute('aria-valuenow', key);
  }
  render(curT);
  let onChange = null;
  const knobCtrl = icfBindKnob(hitEl, {
    min: 0, max: maxT, step: 5,
    getVal: () => curT,
    setVal: v => render(v),
    trackX, trackW,
    onUpdate: v => { if (onChange) onChange(v); },
  });
  return {
    g, hitEl,
    getT: () => curT,
    getWet: () => dgNm(curT, B_WET, BA_WET),
    to(v) { render(v); },
    live(on = true, cb = null) { onChange = cb; knobCtrl.enable(on); },
    destroy() { knobCtrl.destroy(); },
  };
}

// ---------- ch13 component: MOS C-V Flatband Shift from Oxide Fixed Charge Explorer ----------
// Interactive Nf = Qf/q slider (0..3.0 x10^12 cm^-2, step 0.2), tox = 10 nm -> dVfb = -0.464 * Nf V.
function icfOxideChargeExplorer(parent, { x = 745, y = 165, w = 755, h = 505, initNf = 0.2 } = {}) {
  const g = G(parent, { x, y });
  mk('rect', { x: 0, y: 0, width: w, height: h, rx: 14, fill: ICF_COL.card, stroke: ICF_COL.dim, 'stroke-width': 2, 'stroke-opacity': 0.55 }, g);
  T(g, '氧化层正电荷引起的 C-V 曲线漂移 (tox = 10 nm)', { x: 28, y: 40, size: 20, fill: ICF_COL.chalk, weight: 700 });
  const badgeBg = mk('rect', { x: w - 196, y: 16, width: 168, height: 34, rx: 17, fill: ICF_COL.beam, opacity: 0.22 }, g);
  const badgeTxt = T(g, '轻度左移', { x: w - 112, y: 40, size: 16, fill: ICF_COL.beam, weight: 700, anchor: 'middle' });

  const px0 = 76, pw = w - 132, py0 = 94, ph = 248;
  const minV = -2.8, maxV = 1.6;
  const vx = v => px0 + ((v - minV) / (maxV - minV)) * pw;
  const cy = c => py0 + ph - Math.max(0, Math.min(1.1, c)) / 1.1 * ph;
  const cvVal = v => 0.34 + 0.66 * (0.5 * (1 - Math.tanh((v - 0.1) / 0.42)));

  mk('path', { d: `M${px0} ${py0} V${py0 + ph} H${px0 + pw}`, stroke: ICF_COL.chalk, 'stroke-width': 2.2, fill: 'none' }, g);
  [-2, -1, 0, 1].forEach(vv => {
    const xx = vx(vv);
    mk('line', { x1: xx, y1: py0 + ph, x2: xx, y2: py0 + ph + 6, stroke: ICF_COL.chalk, 'stroke-width': 1.8 }, g);
    T(g, `${vv} V`, { x: xx, y: py0 + ph + 24, size: 14, fill: ICF_COL.dim, anchor: 'middle' });
  });
  mk('line', { x1: vx(0), y1: py0, x2: vx(0), y2: py0 + ph, stroke: ICF_COL.dim, 'stroke-opacity': 0.28, 'stroke-width': 1.4, 'stroke-dasharray': '4 4' }, g);
  T(g, 'C / Cox', { x: px0 - 8, y: py0 - 12, size: 15, fill: ICF_COL.chalk, weight: 600 });
  T(g, '栅极电压 Vg (V)（左移 = 负向漂移）', { x: px0 + pw * 0.5, y: py0 + ph + 44, size: 15, fill: ICF_COL.dim, anchor: 'middle' });
  T(g, '理想 (Qf=0)', { x: vx(0.62), y: cy(0.55) - 10, size: 13, fill: ICF_COL.dim, weight: 600 });

  // Ideal curve (dashed)
  const idPts = [];
  for (let i = 0; i <= 70; i++) {
    const vv = minV + (i / 70) * (maxV - minV);
    idPts.push(`${i ? 'L' : 'M'}${vx(vv).toFixed(1)} ${cy(cvVal(vv)).toFixed(1)}`);
  }
  mk('path', { d: idPts.join(' '), stroke: ICF_COL.dim, 'stroke-width': 2.2, 'stroke-dasharray': '6 5', fill: 'none' }, g);
  const shiftPath = mk('path', { d: '', stroke: ICF_COL.light, 'stroke-width': 3.6, fill: 'none' }, g);
  const arrowLine = mk('line', { x1: vx(0.1), y1: cy(0.67), x2: vx(0.1), y2: cy(0.67), stroke: ICF_COL.metal, 'stroke-width': 3 }, g);
  const vfbDot = mk('circle', { cx: vx(0.1), cy: cy(0.67), r: 6.5, fill: ICF_COL.metal, stroke: COL.board, 'stroke-width': 2 }, g);

  const minN = 0, maxN = 3.0;
  const trackX = 64, trackW = w - 128, trackY = h - 42;
  mk('line', { x1: trackX, y1: trackY, x2: trackX + trackW, y2: trackY, stroke: ICF_COL.dim, 'stroke-opacity': 0.35, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const z0 = trackX + (2.16 / maxN) * trackW;
  mk('rect', { x: z0, y: trackY - 11, width: trackX + trackW - z0, height: 22, rx: 4, fill: ICF_COL.good, opacity: 0.2 }, g);
  const fillBar = mk('line', { x1: trackX, y1: trackY, x2: trackX, y2: trackY, stroke: ICF_COL.light, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const knob = mk('circle', { cx: trackX, cy: trackY, r: 12, fill: ICF_COL.light, stroke: COL.board, 'stroke-width': 3 }, g);
  const hitEl = mk('rect', { x: trackX - 18, y: trackY - 24, width: trackW + 36, height: 48, fill: 'transparent', class: 'icf-knob-hit' }, g);
  hitEl.setAttribute('role', 'slider');
  hitEl.setAttribute('aria-label', '氧化层固定电荷密度 10^12 cm^-2');

  const readTxt = T(g, '', { x: w * 0.5, y: h - 68, size: 18, fill: ICF_COL.chalk, weight: 600, anchor: 'middle' });
  T(g, '0 (理想)', { x: trackX, y: trackY + 28, size: 14, fill: ICF_COL.dim, anchor: 'start' });
  T(g, '2.2×10¹² (|ΔV|≥1V)', { x: z0, y: trackY + 28, size: 14, fill: ICF_COL.good, anchor: 'middle', weight: 700 });
  T(g, '3.0×10¹²', { x: trackX + trackW, y: trackY + 28, size: 14, fill: ICF_COL.good, anchor: 'end' });

  let curN = Math.round(initNf * 5) / 5;
  let lastKey = '';
  function render(raw) {
    const nf = Math.max(minN, Math.min(maxN, Math.round(raw * 5) / 5));
    const key = nf.toFixed(1);
    if (key === lastKey) return;
    lastKey = key;
    curN = nf;
    const dv = -0.464 * nf;

    const pts = [];
    for (let i = 0; i <= 70; i++) {
      const vv = minV + (i / 70) * (maxV - minV);
      pts.push(`${i ? 'L' : 'M'}${vx(vv).toFixed(1)} ${cy(cvVal(vv - dv)).toFixed(1)}`);
    }
    shiftPath.setAttribute('d', pts.join(' '));
    const xEnd = vx(Math.max(minV, 0.1 + dv));
    arrowLine.setAttribute('x2', xEnd.toFixed(1));
    vfbDot.setAttribute('cx', xEnd.toFixed(1));

    const kx = trackX + (nf / maxN) * trackW;
    knob.setAttribute('cx', kx.toFixed(1));
    fillBar.setAttribute('x2', kx.toFixed(1));
    const ok = Math.abs(dv) >= 1.0;
    const col = ok ? ICF_COL.good : (nf >= 1.0 ? ICF_COL.metal : ICF_COL.beam);
    badgeBg.setAttribute('fill', col);
    badgeTxt.setAttribute('fill', col);
    badgeTxt.textContent = ok ? '显著负移 ≥1V ✓' : (nf === 0 ? '理想界面' : '轻度左移');
    shiftPath.setAttribute('stroke', col);
    knob.setAttribute('fill', col);
    fillBar.setAttribute('stroke', col);
    readTxt.textContent = `Qf/q = ${nf.toFixed(1)}×10¹² cm⁻²  →  ΔVFB = −Qf/Cox = ${dv.toFixed(2)} V`;
    hitEl.setAttribute('aria-valuenow', key);
  }
  render(curN);
  let onChange = null;
  const knobCtrl = icfBindKnob(hitEl, {
    min: minN, max: maxN, step: 0.2,
    getVal: () => curN,
    setVal: v => render(v),
    trackX, trackW,
    onUpdate: v => { if (onChange) onChange(v); },
  });
  return {
    g, hitEl,
    getNf: () => curN,
    getDv: () => -0.464 * curN,
    to(v) { render(v); },
    live(on = true, cb = null) { onChange = cb; knobCtrl.enable(on); },
    destroy() { knobCtrl.destroy(); },
  };
}

// Deterministic erfc(z) approximation (Abramowitz & Stegun 7.1.26, |err| < 1.5e-7)
function icfErfc(z) {
  const x = Math.abs(z);
  const t = 1 / (1 + 0.3275911 * x);
  const y = (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return z >= 0 ? y : 2 - y;
}

// ---------- ch14 component: Constant-Source Diffusion (erfc) Depth Profile Explorer ----------
// Interactive diffusion length L = 2*sqrt(Dt) slider (0.10..0.80 um, step 0.05).
// N(x,t) = N0 * erfc(x / L) with N0 = 1e20 cm^-3, NB = 1e16 cm^-3 (xj ~ 2.751 * L).
function icfDiffusionProfileExplorer(parent, { x = 745, y = 165, w = 755, h = 505, initL = 0.20 } = {}) {
  const g = G(parent, { x, y });
  mk('rect', { x: 0, y: 0, width: w, height: h, rx: 14, fill: ICF_COL.card, stroke: ICF_COL.dim, 'stroke-width': 2, 'stroke-opacity': 0.55 }, g);
  T(g, '恒定源扩散分布：N(x,t) = N₀ · erfc(x / 2√Dt)', { x: 28, y: 40, size: 20, fill: ICF_COL.chalk, weight: 700 });
  const badgeBg = mk('rect', { x: w - 196, y: 16, width: 168, height: 34, rx: 17, fill: ICF_COL.beam, opacity: 0.22 }, g);
  const badgeTxt = T(g, '浅层扩散', { x: w - 112, y: 40, size: 16, fill: ICF_COL.beam, weight: 700, anchor: 'middle' });

  const px0 = 84, pw = w - 140, py0 = 94, ph = 248;
  const maxX = 2.4, minLog = 15, maxLog = 20.3;
  const fx = um => px0 + (um / maxX) * pw;
  const fy = lg => py0 + ph - Math.max(0, Math.min(maxLog - minLog, lg - minLog)) / (maxLog - minLog) * ph;

  mk('path', { d: `M${px0} ${py0} V${py0 + ph} H${px0 + pw}`, stroke: ICF_COL.chalk, 'stroke-width': 2.2, fill: 'none' }, g);
  [16, 18, 20].forEach(lv => {
    const yy = fy(lv);
    mk('line', { x1: px0, y1: yy, x2: px0 + pw, y2: yy, stroke: lv === 16 ? ICF_COL.good : ICF_COL.dim, 'stroke-opacity': lv === 16 ? 0.65 : 0.16, 'stroke-width': lv === 16 ? 1.8 : 1.2, 'stroke-dasharray': lv === 16 ? '6 4' : 'none' }, g);
    T(g, `10^${lv}`, { x: px0 - 10, y: yy + 5, size: 13, fill: lv === 16 ? ICF_COL.good : ICF_COL.dim, anchor: 'end' });
  });
  [0, 0.8, 1.6, 2.4].forEach(xv => {
    const xx = fx(xv);
    mk('line', { x1: xx, y1: py0 + ph, x2: xx, y2: py0 + ph + 6, stroke: ICF_COL.chalk, 'stroke-width': 1.8 }, g);
    T(g, xv.toFixed(1), { x: xx, y: py0 + ph + 24, size: 14, fill: ICF_COL.dim, anchor: 'middle' });
  });
  T(g, 'N(x) (cm⁻³)', { x: px0 - 8, y: py0 - 12, size: 14, fill: ICF_COL.chalk, weight: 600 });
  T(g, '结深方向 x (μm)', { x: px0 + pw * 0.5, y: py0 + ph + 44, size: 15, fill: ICF_COL.dim, anchor: 'middle' });
  T(g, '衬底背景 NB = 10¹⁶', { x: px0 + pw - 8, y: fy(16) - 8, size: 13, fill: ICF_COL.good, anchor: 'end', weight: 700 });
  T(g, '表面 N₀ 固定', { x: px0 + 10, y: fy(20) - 8, size: 13, fill: ICF_COL.light, weight: 700 });

  const curvePath = mk('path', { d: '', stroke: ICF_COL.light, 'stroke-width': 3.6, fill: 'none' }, g);
  const xjLine = mk('line', { x1: fx(0.55), y1: fy(16), x2: fx(0.55), y2: py0 + ph, stroke: ICF_COL.good, 'stroke-width': 2, 'stroke-dasharray': '4 4' }, g);
  const xjDot = mk('circle', { cx: fx(0.55), cy: fy(16), r: 6.5, fill: ICF_COL.good, stroke: COL.board, 'stroke-width': 2 }, g);

  const minL = 0.10, maxL = 0.80;
  const trackX = 64, trackW = w - 128, trackY = h - 42;
  mk('line', { x1: trackX, y1: trackY, x2: trackX + trackW, y2: trackY, stroke: ICF_COL.dim, 'stroke-opacity': 0.35, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const z0 = trackX + ((0.365 - minL) / (maxL - minL)) * trackW;
  mk('rect', { x: z0, y: trackY - 11, width: trackX + trackW - z0, height: 22, rx: 4, fill: ICF_COL.good, opacity: 0.2 }, g);
  const fillBar = mk('line', { x1: trackX, y1: trackY, x2: trackX, y2: trackY, stroke: ICF_COL.light, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const knob = mk('circle', { cx: trackX, cy: trackY, r: 12, fill: ICF_COL.light, stroke: COL.board, 'stroke-width': 3 }, g);
  const hitEl = mk('rect', { x: trackX - 18, y: trackY - 24, width: trackW + 36, height: 48, fill: 'transparent', class: 'icf-knob-hit' }, g);
  hitEl.setAttribute('role', 'slider');
  hitEl.setAttribute('aria-label', '扩散特征长度 2sqrt(Dt) (μm)');

  const readTxt = T(g, '', { x: w * 0.5, y: h - 68, size: 18, fill: ICF_COL.chalk, weight: 600, anchor: 'middle' });
  T(g, '0.10 μm', { x: trackX, y: trackY + 28, size: 14, fill: ICF_COL.dim, anchor: 'start' });
  T(g, '0.40 μm (xj≥1.0)', { x: trackX + ((0.40 - minL) / (maxL - minL)) * trackW, y: trackY + 28, size: 14, fill: ICF_COL.good, anchor: 'middle', weight: 700 });
  T(g, '0.80 μm', { x: trackX + trackW, y: trackY + 28, size: 14, fill: ICF_COL.good, anchor: 'end' });

  let curL = Math.round(initL * 20) / 20;
  let lastKey = '';
  function render(raw) {
    const L = Math.max(minL, Math.min(maxL, Math.round(raw * 20) / 20));
    const key = L.toFixed(2);
    if (key === lastKey) return;
    lastKey = key;
    curL = L;

    const pts = [];
    for (let i = 0; i <= 72; i++) {
      const um = (i / 72) * maxX;
      const val = Math.max(1e15, 1e20 * icfErfc(um / L));
      pts.push(`${i ? 'L' : 'M'}${fx(um).toFixed(1)} ${fy(Math.log10(val)).toFixed(1)}`);
    }
    curvePath.setAttribute('d', pts.join(' '));
    const xj = 2.751 * L;
    const xjClamped = Math.min(maxX, xj);
    xjLine.setAttribute('x1', fx(xjClamped).toFixed(1));
    xjLine.setAttribute('x2', fx(xjClamped).toFixed(1));
    xjDot.setAttribute('cx', fx(xjClamped).toFixed(1));
    const dose15 = 5.64 * L; // x10^15 cm^-2

    const kx = trackX + ((L - minL) / (maxL - minL)) * trackW;
    knob.setAttribute('cx', kx.toFixed(1));
    fillBar.setAttribute('x2', kx.toFixed(1));
    const ok = xj >= 1.0;
    const col = ok ? ICF_COL.good : ICF_COL.light;
    badgeBg.setAttribute('fill', col);
    badgeTxt.setAttribute('fill', col);
    badgeTxt.textContent = ok ? '结深 ≥ 1.0 μm ✓' : '浅层扩散区';
    curvePath.setAttribute('stroke', col);
    knob.setAttribute('fill', col);
    fillBar.setAttribute('stroke', col);
    readTxt.textContent = `2√Dt = ${L.toFixed(2)} μm  →  结深 xj ≈ ${xj.toFixed(2)} μm | 总剂量 Q ≈ ${dose15.toFixed(1)}×10¹⁵ cm⁻²`;
    hitEl.setAttribute('aria-valuenow', key);
  }
  render(curL);
  let onChange = null;
  const knobCtrl = icfBindKnob(hitEl, {
    min: minL, max: maxL, step: 0.05,
    getVal: () => curL,
    setVal: v => render(v),
    trackX, trackW,
    onUpdate: v => { if (onChange) onChange(v); },
  });
  return {
    g, hitEl,
    getL: () => curL,
    getXj: () => 2.751 * curL,
    to(v) { render(v); },
    live(on = true, cb = null) { onChange = cb; knobCtrl.enable(on); },
    destroy() { knobCtrl.destroy(); },
  };
}

// ---------- ch15 component: Constant-Dose Gaussian Drive-In & Thermal Budget Explorer ----------
// Interactive L = 2*sqrt(Dt) slider (0.10..0.80 um, step 0.05) with fixed Q = 5e14 cm^-2, NB = 1e16 cm^-3.
function icfThermalBudgetExplorer(parent, { x = 745, y = 165, w = 755, h = 505, initL = 0.20 } = {}) {
  const g = G(parent, { x, y });
  mk('rect', { x: 0, y: 0, width: w, height: h, rx: 14, fill: ICF_COL.card, stroke: ICF_COL.dim, 'stroke-width': 2, 'stroke-opacity': 0.55 }, g);
  T(g, '恒定剂量推进 (Q = 5×10¹⁴ cm⁻²)：热预算 2√Dt', { x: 28, y: 40, size: 20, fill: ICF_COL.chalk, weight: 700 });
  const badgeBg = mk('rect', { x: w - 196, y: 16, width: 168, height: 34, rx: 17, fill: ICF_COL.beam, opacity: 0.22 }, g);
  const badgeTxt = T(g, '浅结推进', { x: w - 112, y: 40, size: 16, fill: ICF_COL.beam, weight: 700, anchor: 'middle' });

  const px0 = 84, pw = w - 140, py0 = 94, ph = 248;
  const maxX = 2.4, minLog = 15, maxLog = 20.3;
  const fx = um => px0 + (um / maxX) * pw;
  const fy = lg => py0 + ph - Math.max(0, Math.min(maxLog - minLog, lg - minLog)) / (maxLog - minLog) * ph;

  mk('path', { d: `M${px0} ${py0} V${py0 + ph} H${px0 + pw}`, stroke: ICF_COL.chalk, 'stroke-width': 2.2, fill: 'none' }, g);
  [16, 18, 20].forEach(lv => {
    const yy = fy(lv);
    mk('line', { x1: px0, y1: yy, x2: px0 + pw, y2: yy, stroke: lv === 16 ? ICF_COL.good : ICF_COL.dim, 'stroke-opacity': lv === 16 ? 0.65 : 0.16, 'stroke-width': lv === 16 ? 1.8 : 1.2, 'stroke-dasharray': lv === 16 ? '6 4' : 'none' }, g);
    T(g, `10^${lv}`, { x: px0 - 10, y: yy + 5, size: 13, fill: lv === 16 ? ICF_COL.good : ICF_COL.dim, anchor: 'end' });
  });
  [0, 0.8, 1.6, 2.4].forEach(xv => {
    const xx = fx(xv);
    mk('line', { x1: xx, y1: py0 + ph, x2: xx, y2: py0 + ph + 6, stroke: ICF_COL.chalk, 'stroke-width': 1.8 }, g);
    T(g, xv.toFixed(1), { x: xx, y: py0 + ph + 24, size: 14, fill: ICF_COL.dim, anchor: 'middle' });
  });
  T(g, 'N(x) (cm⁻³)', { x: px0 - 8, y: py0 - 12, size: 14, fill: ICF_COL.chalk, weight: 600 });
  T(g, '结深方向 x (μm)', { x: px0 + pw * 0.5, y: py0 + ph + 44, size: 15, fill: ICF_COL.dim, anchor: 'middle' });
  T(g, 'NB = 10¹⁶', { x: px0 + pw - 8, y: fy(16) - 8, size: 13, fill: ICF_COL.good, anchor: 'end', weight: 700 });

  // Reference initial L=0.20 faint dashed curve
  const initPts = [];
  for (let i = 0; i <= 72; i++) {
    const um = (i / 72) * maxX;
    const ns0 = 5.642e18 / 0.20;
    const val = Math.max(1e15, ns0 * Math.exp(-Math.pow(um / 0.20, 2)));
    initPts.push(`${i ? 'L' : 'M'}${fx(um).toFixed(1)} ${fy(Math.log10(val)).toFixed(1)}`);
  }
  mk('path', { d: initPts.join(' '), stroke: ICF_COL.dim, 'stroke-width': 1.8, 'stroke-dasharray': '5 5', 'stroke-opacity': 0.55, fill: 'none' }, g);

  const curvePath = mk('path', { d: '', stroke: ICF_COL.beam, 'stroke-width': 3.6, fill: 'none' }, g);
  const surfDot = mk('circle', { cx: fx(0), cy: fy(19.4), r: 6.5, fill: ICF_COL.light, stroke: COL.board, 'stroke-width': 2 }, g);
  const xjLine = mk('line', { x1: fx(0.56), y1: fy(16), x2: fx(0.56), y2: py0 + ph, stroke: ICF_COL.good, 'stroke-width': 2, 'stroke-dasharray': '4 4' }, g);
  const xjDot = mk('circle', { cx: fx(0.56), cy: fy(16), r: 6.5, fill: ICF_COL.good, stroke: COL.board, 'stroke-width': 2 }, g);

  const minL = 0.10, maxL = 0.80;
  const trackX = 64, trackW = w - 128, trackY = h - 42;
  mk('line', { x1: trackX, y1: trackY, x2: trackX + trackW, y2: trackY, stroke: ICF_COL.dim, 'stroke-opacity': 0.35, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const z0 = trackX + ((0.375 - minL) / (maxL - minL)) * trackW;
  mk('rect', { x: z0, y: trackY - 11, width: trackX + trackW - z0, height: 22, rx: 4, fill: ICF_COL.good, opacity: 0.2 }, g);
  const fillBar = mk('line', { x1: trackX, y1: trackY, x2: trackX, y2: trackY, stroke: ICF_COL.beam, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const knob = mk('circle', { cx: trackX, cy: trackY, r: 12, fill: ICF_COL.beam, stroke: COL.board, 'stroke-width': 3 }, g);
  const hitEl = mk('rect', { x: trackX - 18, y: trackY - 24, width: trackW + 36, height: 48, fill: 'transparent', class: 'icf-knob-hit' }, g);
  hitEl.setAttribute('role', 'slider');
  hitEl.setAttribute('aria-label', '推进热预算特征长度 2sqrt(Dt) (μm)');

  const readTxt = T(g, '', { x: w * 0.5, y: h - 68, size: 18, fill: ICF_COL.chalk, weight: 600, anchor: 'middle' });
  T(g, '0.10 μm', { x: trackX, y: trackY + 28, size: 14, fill: ICF_COL.dim, anchor: 'start' });
  T(g, '0.40 μm (xj≥1.0)', { x: trackX + ((0.40 - minL) / (maxL - minL)) * trackW, y: trackY + 28, size: 14, fill: ICF_COL.good, anchor: 'middle', weight: 700 });
  T(g, '0.80 μm', { x: trackX + trackW, y: trackY + 28, size: 14, fill: ICF_COL.good, anchor: 'end' });

  let curL = Math.round(initL * 20) / 20;
  let lastKey = '';
  function render(raw) {
    const L = Math.max(minL, Math.min(maxL, Math.round(raw * 20) / 20));
    const key = L.toFixed(2);
    if (key === lastKey) return;
    lastKey = key;
    curL = L;

    const ns = 5.642e18 / L;
    const pts = [];
    for (let i = 0; i <= 72; i++) {
      const um = (i / 72) * maxX;
      const val = Math.max(1e15, ns * Math.exp(-Math.pow(um / L, 2)));
      pts.push(`${i ? 'L' : 'M'}${fx(um).toFixed(1)} ${fy(Math.log10(val)).toFixed(1)}`);
    }
    curvePath.setAttribute('d', pts.join(' '));
    surfDot.setAttribute('cy', fy(Math.log10(ns)).toFixed(1));
    const xj = L * Math.sqrt(Math.max(0, Math.log(ns / 1e16)));
    const xjClamped = Math.min(maxX, xj);
    xjLine.setAttribute('x1', fx(xjClamped).toFixed(1));
    xjLine.setAttribute('x2', fx(xjClamped).toFixed(1));
    xjDot.setAttribute('cx', fx(xjClamped).toFixed(1));

    const kx = trackX + ((L - minL) / (maxL - minL)) * trackW;
    knob.setAttribute('cx', kx.toFixed(1));
    fillBar.setAttribute('x2', kx.toFixed(1));
    const ok = xj >= 1.0;
    const col = ok ? ICF_COL.good : ICF_COL.beam;
    badgeBg.setAttribute('fill', col);
    badgeTxt.setAttribute('fill', col);
    badgeTxt.textContent = ok ? '推进到位 ≥1.0 μm ✓' : '浅结推进中';
    curvePath.setAttribute('stroke', col);
    knob.setAttribute('fill', col);
    fillBar.setAttribute('stroke', col);
    const nsExp = (ns / 1e19).toFixed(2);
    readTxt.textContent = `2√Dt = ${L.toFixed(2)} μm  →  表面 Ns = ${nsExp}×10¹⁹ cm⁻³  |  xj ≈ ${xj.toFixed(2)} μm`;
    hitEl.setAttribute('aria-valuenow', key);
  }
  render(curL);
  let onChange = null;
  const knobCtrl = icfBindKnob(hitEl, {
    min: minL, max: maxL, step: 0.05,
    getVal: () => curL,
    setVal: v => render(v),
    trackX, trackW,
    onUpdate: v => { if (onChange) onChange(v); },
  });
  return {
    g, hitEl,
    getL: () => curL,
    getXj: () => curL * Math.sqrt(Math.max(0, Math.log(5.642e18 / curL / 1e16))),
    to(v) { render(v); },
    live(on = true, cb = null) { onChange = cb; knobCtrl.enable(on); },
    destroy() { knobCtrl.destroy(); },
  };
}

// ---------- ch16 component: Ion Implantation Energy & Gaussian Range Profile Explorer ----------
// Interactive energy slider E (20..200 keV, step 10) for Phosphorus into Si (dose = 1e13 cm^-2, CB = 1e16 cm^-3).
function icfImplantProfileExplorer(parent, { x = 745, y = 165, w = 755, h = 505, initE = 60 } = {}) {
  const g = G(parent, { x, y });
  mk('rect', { x: 0, y: 0, width: w, height: h, rx: 14, fill: ICF_COL.card, stroke: ICF_COL.dim, 'stroke-width': 2, 'stroke-opacity': 0.55 }, g);
  T(g, '磷离子注入硅：能量 E 与高斯分布 (φ=10¹³)', { x: 28, y: 40, size: 20, fill: ICF_COL.chalk, weight: 700 });
  const badgeBg = mk('rect', { x: w - 196, y: 16, width: 168, height: 34, rx: 17, fill: ICF_COL.beam, opacity: 0.22 }, g);
  const badgeTxt = T(g, '浅层注入', { x: w - 112, y: 40, size: 16, fill: ICF_COL.beam, weight: 700, anchor: 'middle' });

  const px0 = 84, pw = w - 140, py0 = 94, ph = 248;
  const maxX = 0.60, minLog = 15, maxLog = 18.8;
  const fx = um => px0 + (um / maxX) * pw;
  const fy = lg => py0 + ph - Math.max(0, Math.min(maxLog - minLog, lg - minLog)) / (maxLog - minLog) * ph;

  mk('path', { d: `M${px0} ${py0} V${py0 + ph} H${px0 + pw}`, stroke: ICF_COL.chalk, 'stroke-width': 2.2, fill: 'none' }, g);
  [16, 17, 18].forEach(lv => {
    const yy = fy(lv);
    mk('line', { x1: px0, y1: yy, x2: px0 + pw, y2: yy, stroke: lv === 16 ? ICF_COL.good : ICF_COL.dim, 'stroke-opacity': lv === 16 ? 0.65 : 0.16, 'stroke-width': lv === 16 ? 1.8 : 1.2, 'stroke-dasharray': lv === 16 ? '6 4' : 'none' }, g);
    T(g, `10^${lv}`, { x: px0 - 10, y: yy + 5, size: 13, fill: lv === 16 ? ICF_COL.good : ICF_COL.dim, anchor: 'end' });
  });
  [0, 0.2, 0.4, 0.6].forEach(xv => {
    const xx = fx(xv);
    mk('line', { x1: xx, y1: py0 + ph, x2: xx, y2: py0 + ph + 6, stroke: ICF_COL.chalk, 'stroke-width': 1.8 }, g);
    T(g, xv.toFixed(1), { x: xx, y: py0 + ph + 24, size: 14, fill: ICF_COL.dim, anchor: 'middle' });
  });
  T(g, 'C(x) (cm⁻³)', { x: px0 - 8, y: py0 - 12, size: 14, fill: ICF_COL.chalk, weight: 600 });
  T(g, '深度 x (μm)', { x: px0 + pw * 0.5, y: py0 + ph + 44, size: 15, fill: ICF_COL.dim, anchor: 'middle' });
  T(g, 'CB = 10¹⁶', { x: px0 + pw - 8, y: fy(16) - 8, size: 13, fill: ICF_COL.good, anchor: 'end', weight: 700 });

  const curvePath = mk('path', { d: '', stroke: ICF_COL.beam, 'stroke-width': 3.6, fill: 'none' }, g);
  const rpLine = mk('line', { x1: fx(0.08), y1: fy(18.2), x2: fx(0.08), y2: py0 + ph, stroke: ICF_COL.light, 'stroke-width': 2, 'stroke-dasharray': '4 4' }, g);
  const rpDot = mk('circle', { cx: fx(0.08), cy: fy(18.2), r: 6.5, fill: ICF_COL.light, stroke: COL.board, 'stroke-width': 2 }, g);
  const xjDot = mk('circle', { cx: fx(0.16), cy: fy(16), r: 6.5, fill: ICF_COL.good, stroke: COL.board, 'stroke-width': 2 }, g);

  const minE = 20, maxE = 200;
  const trackX = 64, trackW = w - 128, trackY = h - 42;
  mk('line', { x1: trackX, y1: trackY, x2: trackX + trackW, y2: trackY, stroke: ICF_COL.dim, 'stroke-opacity': 0.35, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const z0 = trackX + ((158 - minE) / (maxE - minE)) * trackW;
  mk('rect', { x: z0, y: trackY - 11, width: trackX + trackW - z0, height: 22, rx: 4, fill: ICF_COL.good, opacity: 0.2 }, g);
  const fillBar = mk('line', { x1: trackX, y1: trackY, x2: trackX, y2: trackY, stroke: ICF_COL.beam, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const knob = mk('circle', { cx: trackX, cy: trackY, r: 12, fill: ICF_COL.beam, stroke: COL.board, 'stroke-width': 3 }, g);
  const hitEl = mk('rect', { x: trackX - 18, y: trackY - 24, width: trackW + 36, height: 48, fill: 'transparent', class: 'icf-knob-hit' }, g);
  hitEl.setAttribute('role', 'slider');
  hitEl.setAttribute('aria-label', '注入能量 E (keV)');

  const readTxt = T(g, '', { x: w * 0.5, y: h - 68, size: 18, fill: ICF_COL.chalk, weight: 600, anchor: 'middle' });
  T(g, '20 keV', { x: trackX, y: trackY + 28, size: 14, fill: ICF_COL.dim, anchor: 'start' });
  T(g, '160 keV (Rp≥0.20)', { x: trackX + ((160 - minE) / (maxE - minE)) * trackW, y: trackY + 28, size: 14, fill: ICF_COL.good, anchor: 'middle', weight: 700 });
  T(g, '200 keV', { x: trackX + trackW, y: trackY + 28, size: 14, fill: ICF_COL.good, anchor: 'end' });

  let curE = Math.round(initE / 10) * 10;
  let lastKey = '';
  function render(raw) {
    const E = Math.max(minE, Math.min(maxE, Math.round(raw / 10) * 10));
    const key = String(E);
    if (key === lastKey) return;
    lastKey = key;
    curE = E;

    const rp = 0.00127 * E;       // 200 keV -> 0.254 um
    const drp = 0.305 * rp;       // 200 keV -> 0.0775 um
    const cp = 1e13 / (Math.sqrt(2 * Math.PI) * drp * 1e-4);
    const xj = rp + drp * Math.sqrt(Math.max(0, 2 * Math.log(cp / 1e16)));

    const pts = [];
    for (let i = 0; i <= 72; i++) {
      const um = (i / 72) * maxX;
      const val = Math.max(1e15, cp * Math.exp(-Math.pow(um - rp, 2) / (2 * drp * drp)));
      pts.push(`${i ? 'L' : 'M'}${fx(um).toFixed(1)} ${fy(Math.log10(val)).toFixed(1)}`);
    }
    curvePath.setAttribute('d', pts.join(' '));
    rpLine.setAttribute('x1', fx(rp).toFixed(1));
    rpLine.setAttribute('x2', fx(rp).toFixed(1));
    rpLine.setAttribute('y1', fy(Math.log10(cp)).toFixed(1));
    rpDot.setAttribute('cx', fx(rp).toFixed(1));
    rpDot.setAttribute('cy', fy(Math.log10(cp)).toFixed(1));
    xjDot.setAttribute('cx', fx(Math.min(maxX, xj)).toFixed(1));

    const kx = trackX + ((E - minE) / (maxE - minE)) * trackW;
    knob.setAttribute('cx', kx.toFixed(1));
    fillBar.setAttribute('x2', kx.toFixed(1));
    const ok = rp >= 0.20;
    const col = ok ? ICF_COL.good : ICF_COL.beam;
    badgeBg.setAttribute('fill', col);
    badgeTxt.setAttribute('fill', col);
    badgeTxt.textContent = ok ? 'Rp ≥ 0.20 μm ✓' : '浅层注入区';
    curvePath.setAttribute('stroke', col);
    knob.setAttribute('fill', col);
    fillBar.setAttribute('stroke', col);
    readTxt.textContent = `E = ${E} keV  →  Rp = ${rp.toFixed(3)} μm, ΔRp = ${drp.toFixed(3)} μm, xj ≈ ${xj.toFixed(2)} μm`;
    hitEl.setAttribute('aria-valuenow', key);
  }
  render(curE);
  let onChange = null;
  const knobCtrl = icfBindKnob(hitEl, {
    min: minE, max: maxE, step: 10,
    getVal: () => curE,
    setVal: v => render(v),
    trackX, trackW,
    onUpdate: v => { if (onChange) onChange(v); },
  });
  return {
    g, hitEl,
    getE: () => curE,
    getRp: () => 0.00127 * curE,
    to(v) { render(v); },
    live(on = true, cb = null) { onChange = cb; knobCtrl.enable(on); },
    destroy() { knobCtrl.destroy(); },
  };
}

// ---------- ch17 component: Ion Channeling Tail & Tilt Angle Suppression Explorer ----------
// Interactive beam tilt angle slider theta (0..9 deg, step 1). Standard industrial suppression: theta >= 7 deg (+30 deg twist).
function icfChannelingExplorer(parent, { x = 745, y = 165, w = 755, h = 505, initTilt = 0 } = {}) {
  const g = G(parent, { x, y });
  mk('rect', { x: 0, y: 0, width: w, height: h, rx: 14, fill: ICF_COL.card, stroke: ICF_COL.dim, 'stroke-width': 2, 'stroke-opacity': 0.55 }, g);
  T(g, '离子束倾角 θ 与沟道效应拖尾抑制', { x: 28, y: 40, size: 22, fill: ICF_COL.chalk, weight: 700 });
  const badgeBg = mk('rect', { x: w - 196, y: 16, width: 168, height: 34, rx: 17, fill: ICF_COL.bad, opacity: 0.22 }, g);
  const badgeTxt = T(g, '沟道拖尾严重', { x: w - 112, y: 40, size: 16, fill: ICF_COL.bad, weight: 700, anchor: 'middle' });

  // Left: mini Si lattice tilt schematic
  const lcx = 138, lcy = 236;
  mk('rect', { x: 42, y: 108, width: 192, height: 228, rx: 10, fill: '#1b2824', stroke: ICF_COL.dim, 'stroke-opacity': 0.35 }, g);
  const beamLine = mk('line', { x1: lcx, y1: 112, x2: lcx, y2: 320, stroke: ICF_COL.beam, 'stroke-width': 3.5, 'stroke-dasharray': '7 4' }, g);
  const latGroup = G(g);
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 4; c++) {
      const ax = lcx - 48 + c * 32;
      const ay = 166 + r * 30;
      mk('circle', { cx: ax, cy: ay, r: 5.5, fill: ICF_COL.si, stroke: ICF_COL.chalk, 'stroke-width': 1.2 }, latGroup);
    }
  }
  const tiltLbl = T(g, '晶轴对齐 0°', { x: lcx, y: 356, size: 15, fill: ICF_COL.bad, anchor: 'middle', weight: 700 });

  // Right: log concentration vs depth profile (0..0.36 um)
  const px0 = 286, pw = 426, py0 = 94, ph = 248;
  const maxX = 0.36, minLog = 14, maxLog = 18.2;
  const fx = um => px0 + (um / maxX) * pw;
  const fy = lg => py0 + ph - Math.max(0, Math.min(maxLog - minLog, lg - minLog)) / (maxLog - minLog) * ph;

  mk('path', { d: `M${px0} ${py0} V${py0 + ph} H${px0 + pw}`, stroke: ICF_COL.chalk, 'stroke-width': 2.2, fill: 'none' }, g);
  [15, 16, 17, 18].forEach(lv => {
    const yy = fy(lv);
    mk('line', { x1: px0, y1: yy, x2: px0 + pw, y2: yy, stroke: lv === 15 ? ICF_COL.good : ICF_COL.dim, 'stroke-opacity': lv === 15 ? 0.6 : 0.16, 'stroke-width': lv === 15 ? 1.8 : 1.2, 'stroke-dasharray': lv === 15 ? '6 4' : 'none' }, g);
    T(g, `10^${lv}`, { x: px0 - 10, y: yy + 5, size: 13, fill: lv === 15 ? ICF_COL.good : ICF_COL.dim, anchor: 'end' });
  });
  [0, 0.12, 0.24, 0.36].forEach(xv => {
    const xx = fx(xv);
    mk('line', { x1: xx, y1: py0 + ph, x2: xx, y2: py0 + ph + 6, stroke: ICF_COL.chalk, 'stroke-width': 1.8 }, g);
    T(g, xv.toFixed(2), { x: xx, y: py0 + ph + 24, size: 13, fill: ICF_COL.dim, anchor: 'middle' });
  });
  T(g, 'C(x) (cm⁻³)', { x: px0 - 6, y: py0 - 12, size: 14, fill: ICF_COL.chalk, weight: 600 });
  T(g, '深度 x (μm)', { x: px0 + pw * 0.5, y: py0 + ph + 44, size: 15, fill: ICF_COL.dim, anchor: 'middle' });
  T(g, '理想无沟道 Gaussian', { x: fx(0.08), y: fy(17.9), size: 13, fill: ICF_COL.good, weight: 700 });

  const gaussAt = um => 8e17 * Math.exp(-Math.pow(um - 0.06, 2) / (2 * 0.022 * 0.022));
  const idPts = [];
  for (let i = 0; i <= 72; i++) {
    const um = (i / 72) * maxX;
    idPts.push(`${i ? 'L' : 'M'}${fx(um).toFixed(1)} ${fy(Math.log10(Math.max(1e14, gaussAt(um)))).toFixed(1)}`);
  }
  mk('path', { d: idPts.join(' '), stroke: ICF_COL.good, 'stroke-width': 2.2, 'stroke-dasharray': '5 5', fill: 'none' }, g);

  const curvePath = mk('path', { d: '', stroke: ICF_COL.bad, 'stroke-width': 3.5, fill: 'none' }, g);

  const minA = 0, maxA = 9;
  const trackX = 64, trackW = w - 128, trackY = h - 42;
  mk('line', { x1: trackX, y1: trackY, x2: trackX + trackW, y2: trackY, stroke: ICF_COL.dim, 'stroke-opacity': 0.35, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const z0 = trackX + (7 / maxA) * trackW;
  mk('rect', { x: z0, y: trackY - 11, width: trackX + trackW - z0, height: 22, rx: 4, fill: ICF_COL.good, opacity: 0.22 }, g);
  const fillBar = mk('line', { x1: trackX, y1: trackY, x2: trackX, y2: trackY, stroke: ICF_COL.bad, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const knob = mk('circle', { cx: trackX, cy: trackY, r: 12, fill: ICF_COL.bad, stroke: COL.board, 'stroke-width': 3 }, g);
  const hitEl = mk('rect', { x: trackX - 18, y: trackY - 24, width: trackW + 36, height: 48, fill: 'transparent', class: 'icf-knob-hit' }, g);
  hitEl.setAttribute('role', 'slider');
  hitEl.setAttribute('aria-label', '晶圆倾角 θ (度)');

  const readTxt = T(g, '', { x: w * 0.5, y: h - 68, size: 18, fill: ICF_COL.chalk, weight: 600, anchor: 'middle' });
  T(g, '0° (正对晶轴)', { x: trackX, y: trackY + 28, size: 14, fill: ICF_COL.bad, anchor: 'start', weight: 600 });
  T(g, '7° (标准偏轴)', { x: z0, y: trackY + 28, size: 14, fill: ICF_COL.good, anchor: 'middle', weight: 700 });
  T(g, '9°', { x: trackX + trackW, y: trackY + 28, size: 14, fill: ICF_COL.good, anchor: 'end' });

  let curA = Math.max(minA, Math.min(maxA, Math.round(initTilt)));
  let lastKey = '';
  function render(raw) {
    const ang = Math.max(minA, Math.min(maxA, Math.round(raw)));
    const key = String(ang);
    if (key === lastKey) return;
    lastKey = key;
    curA = ang;

    // Visually tilt lattice (exaggerate 2x so 7 deg reads clearly)
    latGroup.setAttribute('transform', `rotate(${(ang * 2.2).toFixed(1)} ${lcx} ${lcy})`);
    const tailScale = ang >= 7 ? 0.03 * Math.exp(-(ang - 7) * 0.6) : Math.exp(-ang * 0.42);
    const pts = [];
    let xj = 0.14;
    for (let i = 0; i <= 72; i++) {
      const um = (i / 72) * maxX;
      const tail = um > 0.06 ? 1.8e17 * tailScale * Math.exp(-(um - 0.06) / 0.10) : 0;
      const val = Math.max(1e14, gaussAt(um) + tail);
      if (um >= 0.06 && val >= 1e15) xj = um;
      pts.push(`${i ? 'L' : 'M'}${fx(um).toFixed(1)} ${fy(Math.log10(val)).toFixed(1)}`);
    }
    curvePath.setAttribute('d', pts.join(' '));

    const kx = trackX + (ang / maxA) * trackW;
    knob.setAttribute('cx', kx.toFixed(1));
    fillBar.setAttribute('x2', kx.toFixed(1));
    const ok = ang >= 7;
    const col = ok ? ICF_COL.good : (ang >= 4 ? ICF_COL.light : ICF_COL.bad);
    badgeBg.setAttribute('fill', col);
    badgeTxt.setAttribute('fill', col);
    badgeTxt.textContent = ok ? '沟道已抑制 ✓' : (ang >= 4 ? '拖尾减弱中' : '沟道拖尾严重');
    tiltLbl.textContent = ok ? `偏轴 ${ang}° (+30°扭转)` : `晶轴倾角 ${ang}°`;
    tiltLbl.setAttribute('fill', col);
    curvePath.setAttribute('stroke', col);
    beamLine.setAttribute('stroke', ok ? ICF_COL.good : ICF_COL.beam);
    knob.setAttribute('fill', col);
    fillBar.setAttribute('stroke', col);
    readTxt.textContent = `晶圆倾角 θ = ${ang}°  →  拖尾残余 ${Math.round(tailScale * 100)}%  |  表观结深 xj ≈ ${xj.toFixed(2)} μm`;
    hitEl.setAttribute('aria-valuenow', key);
  }
  render(curA);
  let onChange = null;
  const knobCtrl = icfBindKnob(hitEl, {
    min: minA, max: maxA, step: 1,
    getVal: () => curA,
    setVal: v => render(v),
    trackX, trackW,
    onUpdate: v => { if (onChange) onChange(v); },
  });
  return {
    g, hitEl,
    getTilt: () => curA,
    to(v) { render(v); },
    live(on = true, cb = null) { onChange = cb; knobCtrl.enable(on); },
    destroy() { knobCtrl.destroy(); },
  };
}
