// Shared MEMS interactive diagram & physics/process components for 《微机电系统基础 · MEMS 原理与工艺》.
// Loaded right after engine.js. All globals are prefixed with MEMS_ / mems* to avoid clashing with engine globals.
'use strict';

const MEMS_COL = {
  mech:  '#f4a48c', // Force / stress / heat / structural upper layer
  elec:  '#86c9e8', // Electric / silicon substrate / cold side
  hi:    '#f3c95c', // Active curve / key highlight / moving point
  good:  '#8fd6b0', // Safe margin / oxide / valid / passivation
  bad:   '#e88686', // Pull-in / etch / violation / warning
  purp:  '#bba8ee', // Nitride / metal / secondary curve
  dim:   '#b5c4be', // Axes / guides / muted annotations
  chalk: '#f2efe6', // Primary ink
};

// Utility: format polyline path string from [[x,y],...]
function memsPtsToD(pts, px, py) {
  return pts.map(([a, b], i) => `${i ? 'L' : 'M'}${px(a).toFixed(1)} ${py(b).toFixed(1)}`).join(' ');
}

// Reusable blackboard coordinate axes
function memsAxes(parent, x, y, w, h, {
  minX = 0, maxX = 1, minY = 0, maxY = 1,
  ticksX = 5, ticksY = 4,
  xLab = '', yLab = '',
  fmtX = v => v.toFixed(1),
  fmtY = v => v.toFixed(1),
} = {}) {
  const px = u => x + ((u - minX) / (maxX - minX)) * w;
  const py = u => y + h - ((u - minY) / (maxY - minY)) * h;
  for (let i = 1; i <= ticksX; i++) {
    const v = minX + ((maxX - minX) * i) / ticksX;
    mk('line', { x1: px(v), y1: y, x2: px(v), y2: y + h, stroke: MEMS_COL.dim, 'stroke-opacity': 0.14, 'stroke-width': 1.3 }, parent);
  }
  for (let i = 1; i <= ticksY; i++) {
    const v = minY + ((maxY - minY) * i) / ticksY;
    mk('line', { x1: x, y1: py(v), x2: x + w, y2: py(v), stroke: MEMS_COL.dim, 'stroke-opacity': 0.14, 'stroke-width': 1.3 }, parent);
  }
  mk('path', { d: `M${x} ${y} V${y + h} H${x + w}`, stroke: MEMS_COL.chalk, 'stroke-width': 2.4, fill: 'none' }, parent);
  for (let i = 0; i <= ticksX; i++) {
    const v = minX + ((maxX - minX) * i) / ticksX;
    mk('line', { x1: px(v), y1: y + h, x2: px(v), y2: y + h + 7, stroke: MEMS_COL.chalk, 'stroke-width': 2 }, parent);
    T(parent, fmtX(v), { x: px(v), y: y + h + 26, size: 16, fill: MEMS_COL.dim, anchor: 'middle' });
  }
  for (let i = 0; i <= ticksY; i++) {
    const v = minY + ((maxY - minY) * i) / ticksY;
    mk('line', { x1: x - 7, y1: py(v), x2: x, y2: py(v), stroke: MEMS_COL.chalk, 'stroke-width': 2 }, parent);
    T(parent, fmtY(v), { x: x - 12, y: py(v) + 6, size: 16, fill: MEMS_COL.dim, anchor: 'end' });
  }
  if (xLab) T(parent, xLab, { x: x + w * 0.5, y: y + h + 54, size: 19, fill: MEMS_COL.chalk, weight: 600, anchor: 'middle' });
  if (yLab) T(parent, yLab, { x: x - 10, y: y - 14, size: 18, fill: MEMS_COL.chalk, weight: 600, anchor: 'start' });
  return { px, py };
}

// Reusable cross-section film layer helper
function memsLayerRect(parent, x, y, w, h, fill, { stroke = MEMS_COL.dim, sw = 1.6, op = 0.85, rx = 0 } = {}) {
  return mk('rect', { x, y, width: w, height: h, rx, fill, 'fill-opacity': op, stroke, 'stroke-width': sw }, parent);
}

// Shared SVG stage-space pointer helper for draggable knobs
function memsClientToSvg(svgEl, clientX, clientY) {
  const pt = svgEl.createSVGPoint();
  pt.x = clientX;
  pt.y = clientY;
  const ctm = svgEl.getScreenCTM();
  if (!ctm) return { x: 0, y: 0 };
  return pt.matrixTransform(ctm.inverse());
}

// Silicon {100} plane Young's modulus E(theta) in GPa from cubic compliance constants (exact formula)
// S11 = 7.68e-12, S12 = -2.14e-12, S44 = 12.6e-12 Pa^-1 -> E[100]≈130 GPa, E[110]≈169 GPa
function memsSiE100(thetaRad) {
  const s11 = 7.68, s12 = -2.14, s44 = 12.6; // in 10^-12 Pa^-1
  const c = Math.cos(thetaRad), s = Math.sin(thetaRad);
  const invE = s11 - 2 * (s11 - s12 - 0.5 * s44) * (c * c * s * s);
  return 1000 / invE; // GPa
}

// Component 1: Si {100} Young's modulus polar plot + crystal plane orientation indicator
function memsCrystalPolar(parent, { x = 350, y = 430, rMax = 185 } = {}) {
  const g = G(parent, { x, y });
  const maxE = 200; // GPa scale
  const rOf = e => (e / maxE) * rMax;

  // Concentric reference rings
  [100, 130, 168, 200].forEach(val => {
    const r = rOf(val);
    mk('circle', {
      cx: 0, cy: 0, r,
      fill: 'none',
      stroke: val === 130 ? MEMS_COL.elec : (val === 168 ? MEMS_COL.mech : MEMS_COL.dim),
      'stroke-opacity': val === 100 || val === 200 ? 0.22 : 0.42,
      'stroke-width': val === 100 || val === 200 ? 1.4 : 1.8,
      'stroke-dasharray': val === 130 || val === 168 ? '5 5' : 'none',
    }, g);
  });
  T(g, '100', { x: rOf(100) - 4, y: 16, size: 13, fill: MEMS_COL.dim, anchor: 'end' });
  T(g, '200 GPa', { x: rOf(200) - 6, y: -12, size: 13, fill: MEMS_COL.dim, anchor: 'end' });

  // Crystal axes <100> and <110>
  mk('line', { x1: -rMax - 18, y1: 0, x2: rMax + 18, y2: 0, stroke: MEMS_COL.dim, 'stroke-opacity': 0.35, 'stroke-width': 1.5 }, g);
  mk('line', { x1: 0, y1: -rMax - 18, x2: 0, y2: rMax + 18, stroke: MEMS_COL.dim, 'stroke-opacity': 0.35, 'stroke-width': 1.5 }, g);
  const d45 = (rMax + 10) * 0.707;
  mk('line', { x1: -d45, y1: -d45, x2: d45, y2: d45, stroke: MEMS_COL.mech, 'stroke-opacity': 0.35, 'stroke-width': 1.5, 'stroke-dasharray': '4 5' }, g);
  mk('line', { x1: -d45, y1: d45, x2: d45, y2: -d45, stroke: MEMS_COL.mech, 'stroke-opacity': 0.35, 'stroke-width': 1.5, 'stroke-dasharray': '4 5' }, g);

  T(g, '[100]', { x: rMax + 24, y: 6, size: 17, fill: MEMS_COL.elec, weight: 700, anchor: 'start' });
  T(g, '[010]', { x: 0, y: -rMax - 24, size: 17, fill: MEMS_COL.elec, weight: 700, anchor: 'middle' });
  T(g, '[110] (168 GPa)', { x: d45 + 8, y: -d45 - 8, size: 16, fill: MEMS_COL.mech, weight: 700, anchor: 'start' });
  T(g, '[100] (130 GPa)', { x: rOf(130) + 12, y: 34, size: 15, fill: MEMS_COL.elec, weight: 700, anchor: 'start' });

  // Polar lobe path
  const pts = [];
  for (let i = 0; i <= 180; i++) {
    const th = (i / 180) * Math.PI * 2;
    const r = rOf(memsSiE100(th));
    pts.push(`${i ? 'L' : 'M'}${(r * Math.cos(th)).toFixed(1)} ${(r * Math.sin(th)).toFixed(1)}`);
  }
  const curve = path(g, pts.join(' ') + ' Z', {
    fill: MEMS_COL.hi, 'fill-opacity': 0.14,
    stroke: MEMS_COL.hi, 'stroke-width': 3.6, 'stroke-linejoin': 'round',
  }, { d: 0 });

  // Highlight dots at [100] and [110]
  const dot100 = mk('circle', { cx: rOf(130), cy: 0, r: 7, fill: MEMS_COL.elec, stroke: COL.board, 'stroke-width': 2 }, g);
  const dot110 = mk('circle', {
    cx: rOf(memsSiE100(Math.PI / 4)) * 0.7071,
    cy: -rOf(memsSiE100(Math.PI / 4)) * 0.7071,
    r: 7, fill: MEMS_COL.mech, stroke: COL.board, 'stroke-width': 2,
  }, g);

  return { g, curve, dot100, dot110 };
}

// Component 2: Interactive axial stress-strain & Poisson deformation bar
// Supports deterministic .setStrain(epsPercent) for beats & .live(onChange) for drag/keyboard quiz.
function memsStressStrain(parent, {
  x = 80, y = 175, w = 680, h = 470,
  E = 130, nu = 0.22, epsMax = 0.8, // eps in %, stress in MPa (E GPa * 10 * eps%)
} = {}) {
  const g = G(parent, { x, y });

  // Background panel
  mk('rect', { x: 0, y: 0, width: w, height: h, rx: 14, fill: '#243530', stroke: MEMS_COL.dim, 'stroke-opacity': 0.55, 'stroke-width': 2 }, g);

  // Deformable silicon bar centred at (bx0, by0)
  const bx0 = 70, by0 = 128, baseLen = 280, baseH = 74;
  mk('rect', { x: bx0 - 18, y: by0 - 66, width: 18, height: 132, fill: MEMS_COL.dim, 'fill-opacity': 0.5, stroke: MEMS_COL.chalk, 'stroke-width': 2 }, g);
  for (let i = 0; i < 6; i++) {
    mk('line', { x1: bx0 - 18, y1: by0 - 54 + i * 22, x2: bx0 - 30, y2: by0 - 44 + i * 22, stroke: MEMS_COL.dim, 'stroke-width': 2 }, g);
  }
  // Ghost undeformed outline
  mk('rect', { x: bx0, y: by0 - baseH * 0.5, width: baseLen, height: baseH, fill: 'none', stroke: MEMS_COL.dim, 'stroke-width': 1.6, 'stroke-dasharray': '5 5', 'stroke-opacity': 0.55 }, g);
  const bar = mk('rect', { x: bx0, y: by0 - baseH * 0.5, width: baseLen, height: baseH, rx: 4, fill: MEMS_COL.elec, 'fill-opacity': 0.42, stroke: MEMS_COL.elec, 'stroke-width': 2.6 }, g);
  const arrowLine = mk('line', { x1: bx0 + baseLen, y1: by0, x2: bx0 + baseLen + 52, y2: by0, stroke: MEMS_COL.mech, 'stroke-width': 4, 'stroke-linecap': 'round' }, g);
  const arrowHead = mk('path', { d: '', fill: MEMS_COL.mech }, g);
  const fLabel = mk('text', { transform: `translate(${bx0 + baseLen + 58} ${by0 + 7})`, 'font-size': 22, fill: MEMS_COL.mech, 'font-weight': 700 }, g);
  fLabel.textContent = 'F';

  // Readout strip
  const readEps = T(g, '', { x: 42, y: 242, size: 21, fill: MEMS_COL.hi, weight: 700 });
  const readSig = T(g, '', { x: 265, y: 242, size: 21, fill: MEMS_COL.mech, weight: 700 });
  const readLat = T(g, '', { x: 475, y: 242, size: 20, fill: MEMS_COL.good, weight: 700 });

  // Stress-strain mini plot inside bottom
  const px0 = 112, py0 = 282, pw = 515, ph = 132;
  const maxSig = E * 10 * epsMax; // MPa
  const px = e => px0 + (e / epsMax) * pw;
  const py = s => py0 + ph - (s / maxSig) * ph;
  mk('path', { d: `M${px0} ${py0} V${py0 + ph} H${px0 + pw}`, stroke: MEMS_COL.chalk, 'stroke-width': 2, fill: 'none' }, g);
  mk('line', { x1: px(0), y1: py(0), x2: px(epsMax), y2: py(maxSig), stroke: MEMS_COL.dim, 'stroke-width': 2.5, 'stroke-dasharray': '6 5' }, g);
  const activeLine = mk('line', { x1: px(0), y1: py(0), x2: px(0), y2: py(0), stroke: MEMS_COL.hi, 'stroke-width': 4, 'stroke-linecap': 'round' }, g);
  const guideV = mk('line', { x1: px(0), y1: py(0), x2: px(0), y2: py0 + ph, stroke: MEMS_COL.hi, 'stroke-width': 1.6, 'stroke-dasharray': '4 4' }, g);
  const dot = mk('circle', { cx: px(0), cy: py(0), r: 8, fill: MEMS_COL.hi, stroke: COL.board, 'stroke-width': 2.5 }, g);
  T(g, '应变 ε (%)', { x: px0 + pw, y: py0 + ph + 32, size: 16, fill: MEMS_COL.dim, anchor: 'end' });
  T(g, '应力 σ (MPa)', { x: px0 - 10, y: py0 + 12, size: 16, fill: MEMS_COL.dim, anchor: 'end' });
  T(g, `E = ${E} GPa, ν = ${nu}`, { x: px0 + 12, y: py0 + 20, size: 16, fill: MEMS_COL.chalk, weight: 600 });

  // Slider track & knob hit target at bottom
  const sx0 = px0, sx1 = px0 + pw, sy = py0 + ph + 34;
  mk('line', { x1: sx0, y1: sy - 34, x2: sx1, y2: sy - 34, stroke: MEMS_COL.dim, 'stroke-opacity': 0.25, 'stroke-width': 2 }, g);
  const hitEl = mk('circle', { cx: px(0), cy: py(0), r: 26, fill: 'transparent', class: 'mems-knob-hit' }, g);

  let curEps = 0;
  let lastKey = '';
  let liveCb = null;

  function setStrain(epsPct) {
    // Quantize consistently before caching AND drawing for deterministic replay
    const q = Math.round(Math.max(0, Math.min(epsMax, epsPct)) * 100) / 100;
    const key = q.toFixed(2);
    if (key === lastKey) return q;
    lastKey = key;
    curEps = q;

    const sig = E * 10 * q; // MPa
    const epsLat = -nu * q; // %
    // Exaggerate visual deformation clearly (up to +38% length, -18% height)
    const visualScale = 1 + q * 0.45;
    const visualH = baseH * (1 - nu * q * 0.65);
    const curLen = baseLen * visualScale;
    const bx = bx0;
    const by = by0 - visualH * 0.5;
    bar.setAttribute('x', bx.toFixed(1));
    bar.setAttribute('y', by.toFixed(1));
    bar.setAttribute('width', curLen.toFixed(1));
    bar.setAttribute('height', visualH.toFixed(1));

    const ax1 = bx0 + curLen;
    const aLen = 28 + q * 68;
    const ax2 = ax1 + aLen;
    arrowLine.setAttribute('x1', ax1.toFixed(1));
    arrowLine.setAttribute('x2', ax2.toFixed(1));
    arrowHead.setAttribute('d', `M${ax2.toFixed(1)} ${by0} L${(ax2 - 14).toFixed(1)} ${(by0 - 8).toFixed(1)} L${(ax2 - 14).toFixed(1)} ${(by0 + 8).toFixed(1)} Z`);
    fLabel.setAttribute('transform', `translate(${(ax2 + 8).toFixed(1)} ${by0 + 7})`);

    readEps.textContent = `ε = ${q.toFixed(2)}%`;
    readSig.textContent = `σ = ${sig.toFixed(0)} MPa`;
    readLat.textContent = `ε⊥ = ${epsLat.toFixed(2)}%`;

    const dx = px(q), dy = py(sig);
    activeLine.setAttribute('x2', dx.toFixed(1));
    activeLine.setAttribute('y2', dy.toFixed(1));
    guideV.setAttribute('x1', dx.toFixed(1));
    guideV.setAttribute('x2', dx.toFixed(1));
    guideV.setAttribute('y1', dy.toFixed(1));
    dot.setAttribute('cx', dx.toFixed(1));
    dot.setAttribute('cy', dy.toFixed(1));
    hitEl.setAttribute('cx', dx.toFixed(1));
    hitEl.setAttribute('cy', dy.toFixed(1));
    return q;
  }

  let dragging = false;
  function updateFromClient(cx, cy) {
    const svg = g.ownerSVGElement;
    if (!svg) return;
    const pSvg = memsClientToSvg(svg, cx, cy);
    const localX = pSvg.x - x;
    const val = ((localX - px0) / pw) * epsMax;
    const q = setStrain(val);
    if (liveCb) liveCb(q);
  }
  hitEl.addEventListener('pointerdown', e => {
    if (!liveCb) return;
    dragging = true;
    hitEl.parentNode.appendChild(hitEl);
    hitEl.setPointerCapture(e.pointerId);
    updateFromClient(e.clientX, e.clientY);
  });
  hitEl.addEventListener('pointermove', e => {
    if (!dragging || !liveCb) return;
    updateFromClient(e.clientX, e.clientY);
  });
  const endDrag = () => { dragging = false; };
  hitEl.addEventListener('pointerup', endDrag);
  hitEl.addEventListener('pointercancel', endDrag);

  function live(cb) {
    liveCb = cb;
    if (cb) hitEl.classList.add('live');
    else hitEl.classList.remove('live');
  }

  setStrain(0);
  return { g, hitEl, setStrain, live, getStrain: () => curEps, epsMax };
}

// Component 3: Interactive cantilever beam bending & stiffness explorer
// Uses E = 150 GPa, w = 10 um, t = 2 um, L = 100 um -> I = w*t^3/12 = 6.67e-24 m^4, k = 3EI/L^3 = 3.0 N/m
function memsCantileverExplorer(parent, {
  x = 75, y = 170, w = 690, h = 470,
  k = 3.0, fMax = 30, // F in uN, deflection z = F / k in um (up to 10 um)
} = {}) {
  const g = G(parent, { x, y });
  mk('rect', { x: 0, y: 0, width: w, height: h, rx: 14, fill: '#243530', stroke: MEMS_COL.dim, 'stroke-opacity': 0.55, 'stroke-width': 2 }, g);

  const ax0 = 96, ay0 = 140, beamL = 470, beamH = 26;
  // Fixed wall anchor
  mk('rect', { x: ax0 - 24, y: ay0 - 65, width: 24, height: 185, fill: MEMS_COL.dim, 'fill-opacity': 0.45, stroke: MEMS_COL.chalk, 'stroke-width': 2 }, g);
  for (let i = 0; i < 8; i++) {
    mk('line', { x1: ax0 - 24, y1: ay0 - 52 + i * 22, x2: ax0 - 38, y2: ay0 - 40 + i * 22, stroke: MEMS_COL.dim, 'stroke-width': 2 }, g);
  }
  // Undeformed ghost beam & neutral axis
  mk('rect', { x: ax0, y: ay0 - beamH * 0.5, width: beamL, height: beamH, fill: 'none', stroke: MEMS_COL.dim, 'stroke-dasharray': '6 5', 'stroke-width': 1.5, 'stroke-opacity': 0.55 }, g);
  const topPath = mk('path', { d: '', fill: MEMS_COL.mech, 'fill-opacity': 0.45, stroke: MEMS_COL.mech, 'stroke-width': 2 }, g);
  const botPath = mk('path', { d: '', fill: MEMS_COL.elec, 'fill-opacity': 0.45, stroke: MEMS_COL.elec, 'stroke-width': 2 }, g);
  const neutralPath = mk('path', { d: '', fill: 'none', stroke: MEMS_COL.hi, 'stroke-width': 2.2, 'stroke-dasharray': '7 4' }, g);

  // Tip force arrow (raw SVG text so updates never double-translate)
  const fLine = mk('line', { x1: ax0 + beamL, y1: ay0, x2: ax0 + beamL, y2: ay0 + 40, stroke: MEMS_COL.mech, 'stroke-width': 4, 'stroke-linecap': 'round' }, g);
  const fHead = mk('path', { d: '', fill: MEMS_COL.mech }, g);
  const fTxt = mk('text', { transform: `translate(${ax0 + beamL + 16} ${ay0 + 25})`, 'font-size': 20, fill: MEMS_COL.mech, 'font-weight': 700 }, g);
  fTxt.textContent = 'F';

  // Legend badges
  T(g, '上表面受拉', { x: ax0 + 18, y: ay0 - 44, size: 16, fill: MEMS_COL.mech, weight: 600 });
  T(g, '中性轴（ε = 0）', { x: ax0 + 140, y: ay0 - 44, size: 16, fill: MEMS_COL.hi, weight: 600 });
  T(g, '下表面受压', { x: ax0 + 305, y: ay0 - 44, size: 16, fill: MEMS_COL.elec, weight: 600 });

  // Readout strip (use transform translate so overlap.py reads exact baseline y)
  const rF = mk('text', { transform: 'translate(46 300)', 'font-size': 21, fill: MEMS_COL.mech, 'font-weight': 700 }, g);
  const rZ = mk('text', { transform: 'translate(255 300)', 'font-size': 21, fill: MEMS_COL.hi, 'font-weight': 700 }, g);
  const rK = mk('text', { transform: 'translate(468 300)', 'font-size': 20, fill: MEMS_COL.good, 'font-weight': 700 }, g);

  // Interactive force slider track at bottom
  const sx0 = 76, sx1 = w - 76, sy = 392;
  T(g, '拖动调节端部集中力 F（μN）', { x: sx0, y: sy - 26, size: 17, fill: MEMS_COL.dim, weight: 600 });
  mk('line', { x1: sx0, y1: sy, x2: sx1, y2: sy, stroke: MEMS_COL.dim, 'stroke-opacity': 0.35, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const fillTrack = mk('line', { x1: sx0, y1: sy, x2: sx0, y2: sy, stroke: MEMS_COL.hi, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const knob = mk('circle', { cx: sx0, cy: sy, r: 12, fill: MEMS_COL.hi, stroke: COL.board, 'stroke-width': 3 }, g);
  const hitEl = mk('circle', { cx: sx0, cy: sy, r: 28, fill: 'transparent', class: 'mems-knob-hit' }, g);
  T(g, '0 μN', { x: sx0, y: sy + 32, size: 15, fill: MEMS_COL.dim, anchor: 'middle' });
  T(g, `${fMax} μN`, { x: sx1, y: sy + 32, size: 15, fill: MEMS_COL.dim, anchor: 'middle' });
  T(g, 'L = 100 μm, w = 10 μm, t = 2 μm, E = 150 GPa', { x: w * 0.5, y: h - 18, size: 15, fill: MEMS_COL.dim, anchor: 'middle' });

  let curF = 0;
  let lastKey = '';
  let liveCb = null;

  function setForce(fUn) {
    // Quantize to 0.5 uN step consistently for cache key and geometry
    const q = Math.round(Math.max(0, Math.min(fMax, fUn)) * 2) / 2;
    const key = q.toFixed(1);
    if (key === lastKey) return q;
    lastKey = key;
    curF = q;

    const zUm = q / k; // exact Hooke deflection in um (max 10 um)
    const tipPx = (zUm / (fMax / k)) * 108; // up to 108 px visual bend
    const n = 28;
    const up = [], mid = [], lo = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      // Exact Euler-Bernoulli cantilever shape: (3u^2 - u^3) / 2
      const dy = tipPx * (3 * u * u - u * u * u) * 0.5;
      const px = ax0 + u * beamL;
      const py = ay0 + dy;
      mid.push([px, py]);
      up.push([px, py - beamH * 0.5]);
      lo.push([px, py + beamH * 0.5]);
    }
    const mkPoly = (a, b) => a.map(([px, py], i) => `${i ? 'L' : 'M'}${px.toFixed(1)} ${py.toFixed(1)}`).join(' ')
      + ' ' + b.slice().reverse().map(([px, py]) => `L${px.toFixed(1)} ${py.toFixed(1)}`).join(' ') + ' Z';
    topPath.setAttribute('d', mkPoly(up, mid));
    botPath.setAttribute('d', mkPoly(mid, lo));
    neutralPath.setAttribute('d', mid.map(([px, py], i) => `${i ? 'L' : 'M'}${px.toFixed(1)} ${py.toFixed(1)}`).join(' '));

    const tipX = ax0 + beamL;
    const tipY = ay0 + tipPx;
    const aLen = q > 0 ? (28 + (q / fMax) * 44) : 0;
    const ayTop = tipY - beamH * 0.5 - aLen - 8;
    const ayEnd = tipY - beamH * 0.5 - 6;
    if (q > 0) {
      fLine.setAttribute('opacity', '1');
      fHead.setAttribute('opacity', '1');
      fTxt.setAttribute('opacity', '1');
      fLine.setAttribute('x1', tipX.toFixed(1));
      fLine.setAttribute('x2', tipX.toFixed(1));
      fLine.setAttribute('y1', ayTop.toFixed(1));
      fLine.setAttribute('y2', ayEnd.toFixed(1));
      fHead.setAttribute('d', `M${tipX.toFixed(1)} ${(ayEnd + 2).toFixed(1)} L${(tipX - 8).toFixed(1)} ${(ayEnd - 12).toFixed(1)} L${(tipX + 8).toFixed(1)} ${(ayEnd - 12).toFixed(1)} Z`);
      fTxt.setAttribute('transform', `translate(${(tipX + 16).toFixed(1)} ${((ayTop + ayEnd) * 0.5 + 6).toFixed(1)})`);
    } else {
      fLine.setAttribute('opacity', '0');
      fHead.setAttribute('opacity', '0');
      fTxt.setAttribute('opacity', '0');
    }

    rF.textContent = `F = ${q.toFixed(1)} μN`;
    rZ.textContent = `挠度 z = ${zUm.toFixed(2)} μm`;
    rK.textContent = `k = ${k.toFixed(1)} N/m`;

    const kx = sx0 + (q / fMax) * (sx1 - sx0);
    fillTrack.setAttribute('x2', kx.toFixed(1));
    knob.setAttribute('cx', kx.toFixed(1));
    hitEl.setAttribute('cx', kx.toFixed(1));
    return q;
  }

  let dragging = false;
  function updateFromClient(cx, cy) {
    const svg = g.ownerSVGElement;
    if (!svg) return;
    const pSvg = memsClientToSvg(svg, cx, cy);
    const localX = pSvg.x - x;
    const val = ((localX - sx0) / (sx1 - sx0)) * fMax;
    const q = setForce(val);
    if (liveCb) liveCb(q);
  }
  hitEl.addEventListener('pointerdown', e => {
    if (!liveCb) return;
    dragging = true;
    hitEl.parentNode.appendChild(hitEl);
    hitEl.setPointerCapture(e.pointerId);
    updateFromClient(e.clientX, e.clientY);
  });
  hitEl.addEventListener('pointermove', e => {
    if (!dragging || !liveCb) return;
    updateFromClient(e.clientX, e.clientY);
  });
  const endDrag = () => { dragging = false; };
  hitEl.addEventListener('pointerup', endDrag);
  hitEl.addEventListener('pointercancel', endDrag);

  function live(cb) {
    liveCb = cb;
    if (cb) hitEl.classList.add('live');
    else hitEl.classList.remove('live');
  }

  setForce(0);
  return { g, hitEl, setForce, live, getForce: () => curF, fMax, k };
}

// Component 4: Interactive 2nd-order MEMS resonance Bode amplitude explorer
// |H(u)| = 1 / sqrt((1 - u^2)^2 + (u / Q)^2), u = f / f0
function memsResonanceExplorer(parent, {
  x = 75, y = 170, w = 690, h = 470,
  uMin = 0.2, uMax = 1.8, qList = [2, 5, 10], activeQ = 5,
} = {}) {
  const g = G(parent, { x, y });
  mk('rect', { x: 0, y: 0, width: w, height: h, rx: 14, fill: '#243530', stroke: MEMS_COL.dim, 'stroke-opacity': 0.55, 'stroke-width': 2 }, g);

  const px0 = 84, py0 = 62, pw = 550, ph = 248;
  const maxMag = 10.5;
  const px = u => px0 + ((u - uMin) / (uMax - uMin)) * pw;
  const py = m => py0 + ph - (Math.min(maxMag, m) / maxMag) * ph;
  const magOf = (u, Q) => 1 / Math.sqrt((1 - u * u) * (1 - u * u) + (u / Q) * (u / Q));

  // Grid & axes
  [2, 4, 6, 8, 10].forEach(val => {
    mk('line', { x1: px0, y1: py(val), x2: px0 + pw, y2: py(val), stroke: MEMS_COL.dim, 'stroke-opacity': 0.14, 'stroke-width': 1.2 }, g);
    T(g, String(val), { x: px0 - 12, y: py(val) + 5, size: 15, fill: MEMS_COL.dim, anchor: 'end' });
  });
  [0.2, 0.6, 1.0, 1.4, 1.8].forEach(val => {
    mk('line', { x1: px(val), y1: py0, x2: px(val), y2: py0 + ph, stroke: val === 1.0 ? MEMS_COL.hi : MEMS_COL.dim, 'stroke-opacity': val === 1.0 ? 0.35 : 0.14, 'stroke-dasharray': val === 1.0 ? '5 5' : 'none', 'stroke-width': 1.4 }, g);
    T(g, val.toFixed(1), { x: px(val), y: py0 + ph + 24, size: 15, fill: val === 1.0 ? MEMS_COL.hi : MEMS_COL.dim, anchor: 'middle' });
  });
  mk('path', { d: `M${px0} ${py0} V${py0 + ph} H${px0 + pw}`, stroke: MEMS_COL.chalk, 'stroke-width': 2.2, fill: 'none' }, g);
  T(g, '放大倍数 |H|', { x: px0, y: py0 - 16, size: 17, fill: MEMS_COL.chalk, weight: 600 });
  T(g, '频率比 ω / ωn', { x: px0 + pw, y: py0 + ph + 46, size: 17, fill: MEMS_COL.dim, anchor: 'end' });

  // Draw Q curves
  const colors = { 2: MEMS_COL.elec, 5: MEMS_COL.hi, 10: MEMS_COL.mech };
  qList.forEach(Q => {
    const pts = [];
    for (let i = 0; i <= 120; i++) {
      const u = uMin + ((uMax - uMin) * i) / 120;
      pts.push(`${i ? 'L' : 'M'}${px(u).toFixed(1)} ${py(magOf(u, Q)).toFixed(1)}`);
    }
    mk('path', {
      d: pts.join(' '), fill: 'none',
      stroke: colors[Q] || MEMS_COL.good,
      'stroke-width': Q === activeQ ? 4 : 2.3,
      'stroke-opacity': Q === activeQ ? 1 : 0.65,
      'stroke-dasharray': Q === activeQ ? 'none' : '6 5',
    }, g);
  });
  T(g, 'Q = 10', { x: px(1.06), y: py(9.7), size: 15, fill: MEMS_COL.mech, weight: 700 });
  T(g, 'Q = 5', { x: px(1.13), y: py(4.9), size: 15, fill: MEMS_COL.hi, weight: 700 });
  T(g, 'Q = 2', { x: px(1.26), y: py(2.0), size: 15, fill: MEMS_COL.elec, weight: 700 });

  // Active frequency probe
  const vLine = mk('line', { x1: px(0.4), y1: py0, x2: px(0.4), y2: py0 + ph, stroke: MEMS_COL.good, 'stroke-width': 2, 'stroke-dasharray': '4 4' }, g);
  const dot = mk('circle', { cx: px(0.4), cy: py(magOf(0.4, activeQ)), r: 8.5, fill: MEMS_COL.good, stroke: COL.board, 'stroke-width': 2.5 }, g);

  // Readout strip using transform translate for exact overlap.py tracking
  const rU = mk('text', { transform: 'translate(78 392)', 'font-size': 21, fill: MEMS_COL.hi, 'font-weight': 700 }, g);
  const rM = mk('text', { transform: 'translate(285 392)', 'font-size': 21, fill: MEMS_COL.good, 'font-weight': 700 }, g);
  const rTag = mk('text', { transform: 'translate(495 392)', 'font-size': 19, fill: MEMS_COL.mech, 'font-weight': 700 }, g);

  // Slider track
  const sx0 = 84, sx1 = px0 + pw, sy = 428;
  mk('line', { x1: sx0, y1: sy, x2: sx1, y2: sy, stroke: MEMS_COL.dim, 'stroke-opacity': 0.35, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const fillTr = mk('line', { x1: sx0, y1: sy, x2: sx0, y2: sy, stroke: MEMS_COL.good, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const knob = mk('circle', { cx: sx0, cy: sy, r: 12, fill: MEMS_COL.good, stroke: COL.board, 'stroke-width': 3 }, g);
  const hitEl = mk('circle', { cx: sx0, cy: sy, r: 28, fill: 'transparent', class: 'mems-knob-hit' }, g);

  let curU = 0.4;
  let lastKey = '';
  let liveCb = null;

  function setFreq(u) {
    const q = Math.round(Math.max(uMin, Math.min(uMax, u)) * 100) / 100;
    const key = q.toFixed(2);
    if (key === lastKey) return q;
    lastKey = key;
    curU = q;

    const mag = magOf(q, activeQ);
    const dx = px(q), dy = py(mag);
    vLine.setAttribute('x1', dx.toFixed(1));
    vLine.setAttribute('x2', dx.toFixed(1));
    dot.setAttribute('cx', dx.toFixed(1));
    dot.setAttribute('cy', dy.toFixed(1));
    rU.textContent = `ω/ωn = ${q.toFixed(2)}`;
    rM.textContent = `|H| = ${mag.toFixed(2)}×`;
    rTag.textContent = Math.abs(q - 1.0) <= 0.06 ? '★ 谐振区' : (q < 1.0 ? '准静态区' : '高频衰减区');
    const kx = sx0 + ((q - uMin) / (uMax - uMin)) * (sx1 - sx0);
    fillTr.setAttribute('x2', kx.toFixed(1));
    knob.setAttribute('cx', kx.toFixed(1));
    hitEl.setAttribute('cx', kx.toFixed(1));
    return q;
  }

  let dragging = false;
  function updateFromClient(cx, cy) {
    const svg = g.ownerSVGElement;
    if (!svg) return;
    const pSvg = memsClientToSvg(svg, cx, cy);
    const localX = pSvg.x - x;
    const val = uMin + ((localX - sx0) / (sx1 - sx0)) * (uMax - uMin);
    const q = setFreq(val);
    if (liveCb) liveCb(q);
  }
  hitEl.addEventListener('pointerdown', e => {
    if (!liveCb) return;
    dragging = true;
    hitEl.parentNode.appendChild(hitEl);
    hitEl.setPointerCapture(e.pointerId);
    updateFromClient(e.clientX, e.clientY);
  });
  hitEl.addEventListener('pointermove', e => { if (dragging && liveCb) updateFromClient(e.clientX, e.clientY); });
  const endDrag = () => { dragging = false; };
  hitEl.addEventListener('pointerup', endDrag);
  hitEl.addEventListener('pointercancel', endDrag);

  function live(cb) {
    liveCb = cb;
    if (cb) hitEl.classList.add('live');
    else hitEl.classList.remove('live');
  }

  setFreq(0.4);
  return { g, hitEl, setFreq, live, getFreq: () => curU, activeQ };
}

// Component 5: Physics-solved parallel-plate electrostatic actuator & Pull-in simulator
// Normalized variables: d0 = 1, u = V / Vpi (0..1.25), Fe(x)/Fpi = (4/27)*u^2 / (1-x)^2, Fk(x)/Fpi = x
// Exact Pull-in occurs at x = 1/3, u = 1.0, Fk = 1/3 (so Fe_norm = (4/27)*u^2/(1-x)^2 equals x at x=1/3, u=1!)
function memsPullInExplorer(parent, {
  x = 75, y = 170, w = 690, h = 470, uMax = 1.25,
} = {}) {
  const g = G(parent, { x, y });
  mk('rect', { x: 0, y: 0, width: w, height: h, rx: 14, fill: '#243530', stroke: MEMS_COL.dim, 'stroke-opacity': 0.55, 'stroke-width': 2 }, g);

  // Left side: physical parallel-plate cross-section (x: 42..225)
  const platX = 64, platW = 148, topRestY = 92, gapPx = 170;
  mk('rect', { x: platX - 10, y: 54, width: platW + 20, height: 14, fill: MEMS_COL.dim, 'fill-opacity': 0.45 }, g);
  const springLine = mk('path', { d: '', fill: 'none', stroke: MEMS_COL.mech, 'stroke-width': 2.6, 'stroke-linejoin': 'round' }, g);
  const topPlate = mk('rect', { x: platX, y: topRestY, width: platW, height: 22, rx: 3, fill: MEMS_COL.elec, 'fill-opacity': 0.72, stroke: MEMS_COL.chalk, 'stroke-width': 1.8 }, g);
  // Bottom fixed plate + thin dielectric stop
  mk('rect', { x: platX, y: topRestY + 22 + gapPx - 7, width: platW, height: 7, fill: MEMS_COL.good, 'fill-opacity': 0.6 }, g);
  mk('rect', { x: platX, y: topRestY + 22 + gapPx, width: platW, height: 24, rx: 3, fill: MEMS_COL.dim, 'fill-opacity': 0.65, stroke: MEMS_COL.chalk, 'stroke-width': 1.8 }, g);
  // 1/3 d0 Pull-in dashed threshold
  const piY = topRestY + 22 + gapPx / 3;
  mk('line', { x1: platX - 14, y1: piY, x2: platX + platW + 14, y2: piY, stroke: MEMS_COL.bad, 'stroke-width': 2, 'stroke-dasharray': '5 4' }, g);
  T(g, 'd₀/3', { x: platX - 16, y: piY + 5, size: 14, fill: MEMS_COL.bad, anchor: 'end', weight: 700 });
  T(g, '固定下极板', { x: platX + platW * 0.5, y: topRestY + gapPx + 66, size: 15, fill: MEMS_COL.dim, anchor: 'middle' });

  // Right side: Fe(x) vs Fk(x) equilibrium curve plot
  const px0 = 285, py0 = 64, pw = 365, ph = 228;
  const maxF = 1.05;
  const px = xn => px0 + xn * pw;
  const py = fn => py0 + ph - (Math.min(maxF, fn) / maxF) * ph;
  mk('path', { d: `M${px0} ${py0} V${py0 + ph} H${px0 + pw}`, stroke: MEMS_COL.chalk, 'stroke-width': 2.2, fill: 'none' }, g);
  // Shaded unstable region x > 1/3
  mk('rect', { x: px(1 / 3), y: py0, width: pw * (2 / 3), height: ph, fill: MEMS_COL.bad, 'fill-opacity': 0.08 }, g);
  mk('line', { x1: px(1 / 3), y1: py0, x2: px(1 / 3), y2: py0 + ph, stroke: MEMS_COL.bad, 'stroke-width': 1.8, 'stroke-dasharray': '5 4' }, g);
  // Spring restoring line Fk = x
  mk('line', { x1: px(0), y1: py(0), x2: px(1), y2: py(1), stroke: MEMS_COL.mech, 'stroke-width': 3.2 }, g);
  const feCurve = mk('path', { d: '', fill: 'none', stroke: MEMS_COL.hi, 'stroke-width': 3.4 }, g);
  const eqDot = mk('circle', { cx: px(0), cy: py(0), r: 8, fill: MEMS_COL.good, stroke: COL.board, 'stroke-width': 2.5 }, g);
  T(g, '归一化力 F', { x: px0, y: py0 - 14, size: 16, fill: MEMS_COL.chalk, weight: 600 });
  T(g, '位移 x / d₀', { x: px0 + pw, y: py0 + ph + 26, size: 15, fill: MEMS_COL.dim, anchor: 'end' });
  T(g, '1/3', { x: px(1 / 3), y: py0 + ph + 24, size: 15, fill: MEMS_COL.bad, anchor: 'middle', weight: 700 });
  T(g, 'Fk = kx', { x: px(0.76), y: py(0.84), size: 15, fill: MEMS_COL.mech, weight: 700 });
  T(g, 'Fe', { x: px(0.84), y: py(0.45), size: 15, fill: MEMS_COL.hi, weight: 700 });

  // Readout strip with transform translate (exact overlap.py compatibility)
  const rV = mk('text', { transform: 'translate(58 378)', 'font-size': 21, fill: MEMS_COL.hi, 'font-weight': 700 }, g);
  const rX = mk('text', { transform: 'translate(268 378)', 'font-size': 21, fill: MEMS_COL.elec, 'font-weight': 700 }, g);
  const rSt = mk('text', { transform: 'translate(476 378)', 'font-size': 20, fill: MEMS_COL.good, 'font-weight': 700 }, g);

  // Slider track
  const sx0 = 64, sx1 = w - 64, sy = 420;
  mk('line', { x1: sx0, y1: sy, x2: sx1, y2: sy, stroke: MEMS_COL.dim, 'stroke-opacity': 0.35, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  // Mark Vpi tick on slider
  const vpiX = sx0 + (1.0 / uMax) * (sx1 - sx0);
  mk('line', { x1: vpiX, y1: sy - 10, x2: vpiX, y2: sy + 10, stroke: MEMS_COL.bad, 'stroke-width': 2.5 }, g);
  const fillTr = mk('line', { x1: sx0, y1: sy, x2: sx0, y2: sy, stroke: MEMS_COL.hi, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const knob = mk('circle', { cx: sx0, cy: sy, r: 12, fill: MEMS_COL.hi, stroke: COL.board, 'stroke-width': 3 }, g);
  const hitEl = mk('circle', { cx: sx0, cy: sy, r: 28, fill: 'transparent', class: 'mems-knob-hit' }, g);
  T(g, '0', { x: sx0, y: sy + 28, size: 14, fill: MEMS_COL.dim, anchor: 'middle' });
  T(g, 'Vpi', { x: vpiX, y: sy + 28, size: 14, fill: MEMS_COL.bad, anchor: 'middle', weight: 700 });
  T(g, '1.25 Vpi', { x: sx1, y: sy + 28, size: 14, fill: MEMS_COL.dim, anchor: 'end' });

  function solveX(u) {
    if (u >= 1.0) return 0.96; // snapped down onto dielectric stop
    if (u <= 0) return 0;
    const c = (4 / 27) * u * u;
    let lo = 0, hi = 1 / 3;
    for (let i = 0; i < 24; i++) {
      const mid = 0.5 * (lo + hi);
      if (c / ((1 - mid) * (1 - mid)) > mid) lo = mid;
      else hi = mid;
    }
    return 0.5 * (lo + hi);
  }

  let curU = 0;
  let lastKey = '';
  let liveCb = null;

  function setVolt(uNorm) {
    const q = Math.round(Math.max(0, Math.min(uMax, uNorm)) * 100) / 100;
    const key = q.toFixed(2);
    if (key === lastKey) return q;
    lastKey = key;
    curU = q;

    const xEq = solveX(q);
    const snapped = q >= 1.0;
    const ty = topRestY + xEq * (gapPx - 7);
    topPlate.setAttribute('y', ty.toFixed(1));
    topPlate.setAttribute('fill', snapped ? MEMS_COL.bad : MEMS_COL.elec);
    // Zigzag spring path from y=68 to ty
    const sx = platX + platW * 0.5, y0 = 68, y1 = ty;
    const coils = 5, step = (y1 - y0) / coils;
    let sd = `M${sx} ${y0}`;
    for (let i = 0; i < coils; i++) {
      const ym = y0 + (i + 0.5) * step;
      sd += ` L${sx + (i % 2 ? -14 : 14)} ${ym.toFixed(1)}`;
    }
    sd += ` L${sx} ${y1.toFixed(1)}`;
    springLine.setAttribute('d', sd);

    // Fe curve
    const c = (4 / 27) * q * q;
    const pts = [];
    for (let i = 0; i <= 80; i++) {
      const xn = (i / 80) * 0.88;
      const fe = c / ((1 - xn) * (1 - xn));
      pts.push(`${i ? 'L' : 'M'}${px(xn).toFixed(1)} ${py(fe).toFixed(1)}`);
    }
    feCurve.setAttribute('d', pts.join(' '));
    eqDot.setAttribute('cx', px(snapped ? 0.88 : xEq).toFixed(1));
    eqDot.setAttribute('cy', py(snapped ? maxF * 0.95 : xEq).toFixed(1));
    eqDot.setAttribute('fill', snapped ? MEMS_COL.bad : MEMS_COL.good);

    rV.textContent = `V = ${q.toFixed(2)} Vpi`;
    rX.textContent = `x = ${(xEq * 100).toFixed(0)}% d₀`;
    rSt.textContent = snapped ? '⚠ Pull-in 吸合!' : '稳定平衡区';
    rSt.setAttribute('fill', snapped ? MEMS_COL.bad : MEMS_COL.good);

    const kx = sx0 + (q / uMax) * (sx1 - sx0);
    fillTr.setAttribute('x2', kx.toFixed(1));
    fillTr.setAttribute('stroke', snapped ? MEMS_COL.bad : MEMS_COL.hi);
    knob.setAttribute('cx', kx.toFixed(1));
    knob.setAttribute('fill', snapped ? MEMS_COL.bad : MEMS_COL.hi);
    hitEl.setAttribute('cx', kx.toFixed(1));
    return q;
  }

  let dragging = false;
  function updateFromClient(cx, cy) {
    const svg = g.ownerSVGElement;
    if (!svg) return;
    const pSvg = memsClientToSvg(svg, cx, cy);
    const localX = pSvg.x - x;
    const val = ((localX - sx0) / (sx1 - sx0)) * uMax;
    const q = setVolt(val);
    if (liveCb) liveCb(q);
  }
  hitEl.addEventListener('pointerdown', e => {
    if (!liveCb) return;
    dragging = true;
    hitEl.parentNode.appendChild(hitEl);
    hitEl.setPointerCapture(e.pointerId);
    updateFromClient(e.clientX, e.clientY);
  });
  hitEl.addEventListener('pointermove', e => { if (dragging && liveCb) updateFromClient(e.clientX, e.clientY); });
  const endDrag = () => { dragging = false; };
  hitEl.addEventListener('pointerup', endDrag);
  hitEl.addEventListener('pointercancel', endDrag);

  function live(cb) {
    liveCb = cb;
    if (cb) hitEl.classList.add('live');
    else hitEl.classList.remove('live');
  }

  setVolt(0);
  return { g, hitEl, setVolt, live, getVolt: () => curU, uMax };
}

// Component 6: Interactive lateral electrostatic comb-drive explorer
// Shows interdigitated fixed & moving fingers, linear C(x), constant Fx ~ V^2, displacement x ~ V^2
function memsCombDriveExplorer(parent, {
  x = 75, y = 170, w = 690, h = 470, vMax = 40, // V
} = {}) {
  const g = G(parent, { x, y });
  mk('rect', { x: 0, y: 0, width: w, height: h, rx: 14, fill: '#243530', stroke: MEMS_COL.dim, 'stroke-opacity': 0.55, 'stroke-width': 2 }, g);

  // Fixed comb backbone (left) + 5 fixed fingers
  const fx0 = 66, fy0 = 52;
  mk('rect', { x: fx0, y: fy0, width: 22, height: 184, rx: 3, fill: MEMS_COL.elec, 'fill-opacity': 0.65, stroke: MEMS_COL.chalk, 'stroke-width': 1.6 }, g);
  for (let i = 0; i < 5; i++) {
    mk('rect', { x: fx0 + 22, y: fy0 + 8 + i * 38, width: 175, height: 14, rx: 2, fill: MEMS_COL.elec, 'fill-opacity': 0.6, stroke: MEMS_COL.chalk, 'stroke-width': 1.2 }, g);
  }
  T(g, '固定梳指', { x: fx0 + 12, y: fy0 - 12, size: 15, fill: MEMS_COL.elec, weight: 700 });

  // Moving comb group (translates left as V increases)
  const movG = mk('g', { transform: 'translate(0 0)' }, g);
  const mxBase = 345;
  mk('rect', { x: mxBase, y: fy0 + 16, width: 22, height: 152, rx: 3, fill: MEMS_COL.hi, 'fill-opacity': 0.78, stroke: MEMS_COL.chalk, 'stroke-width': 1.6 }, movG);
  for (let i = 0; i < 4; i++) {
    mk('rect', { x: mxBase - 165, y: fy0 + 27 + i * 38, width: 165, height: 14, rx: 2, fill: MEMS_COL.hi, 'fill-opacity': 0.75, stroke: MEMS_COL.chalk, 'stroke-width': 1.2 }, movG);
  }
  mk('text', { transform: `translate(${mxBase + 30} ${fy0 + 96})`, 'font-size': 15, fill: MEMS_COL.hi, 'font-weight': 700 }, movG).textContent = '可动梳指';

  // Mini force vs displacement plot (top right) -> flat constant line!
  const px0 = 468, py0 = 76, pw = 188, ph = 132;
  mk('path', { d: `M${px0} ${py0} V${py0 + ph} H${px0 + pw}`, stroke: MEMS_COL.chalk, 'stroke-width': 2, fill: 'none' }, g);
  const fLine = mk('line', { x1: px0, y1: py0 + ph, x2: px0 + pw, y2: py0 + ph, stroke: MEMS_COL.mech, 'stroke-width': 3.5 }, g);
  const fDot = mk('circle', { cx: px0, cy: py0 + ph, r: 7, fill: MEMS_COL.hi, stroke: COL.board, 'stroke-width': 2 }, g);
  T(g, '驱动力 Fx(x)', { x: px0, y: py0 - 12, size: 15, fill: MEMS_COL.mech, weight: 700 });
  T(g, '位移 x', { x: px0 + pw, y: py0 + ph + 22, size: 14, fill: MEMS_COL.dim, anchor: 'end' });
  T(g, '恒力无吸合', { x: px0 + pw * 0.5, y: py0 + 24, size: 13, fill: MEMS_COL.good, anchor: 'middle', weight: 600 });

  // Readout strip with transform translate
  const rV = mk('text', { transform: 'translate(60 318)', 'font-size': 21, fill: MEMS_COL.hi, 'font-weight': 700 }, g);
  const rX = mk('text', { transform: 'translate(250 318)', 'font-size': 21, fill: MEMS_COL.good, 'font-weight': 700 }, g);
  const rF = mk('text', { transform: 'translate(462 318)', 'font-size': 20, fill: MEMS_COL.mech, 'font-weight': 700 }, g);

  // Slider track
  const sx0 = 64, sx1 = w - 64, sy = 390;
  T(g, '拖动调节驱动电压 V（位移 x ∝ V²）', { x: sx0, y: sy - 24, size: 16, fill: MEMS_COL.dim, weight: 600 });
  mk('line', { x1: sx0, y1: sy, x2: sx1, y2: sy, stroke: MEMS_COL.dim, 'stroke-opacity': 0.35, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const fillTr = mk('line', { x1: sx0, y1: sy, x2: sx0, y2: sy, stroke: MEMS_COL.hi, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const knob = mk('circle', { cx: sx0, cy: sy, r: 12, fill: MEMS_COL.hi, stroke: COL.board, 'stroke-width': 3 }, g);
  const hitEl = mk('circle', { cx: sx0, cy: sy, r: 28, fill: 'transparent', class: 'mems-knob-hit' }, g);
  T(g, '0 V', { x: sx0, y: sy + 28, size: 14, fill: MEMS_COL.dim, anchor: 'middle' });
  T(g, `${vMax} V`, { x: sx1, y: sy + 28, size: 14, fill: MEMS_COL.dim, anchor: 'end' });
  T(g, '示意参数：V = 40 V 时 Fx = 16 μN，位移 x = 16 μm', { x: w * 0.5, y: h - 18, size: 15, fill: MEMS_COL.dim, anchor: 'middle' });

  let curV = 0;
  let lastKey = '';
  let liveCb = null;

  function setVolt(v) {
    const q = Math.round(Math.max(0, Math.min(vMax, v)));
    const key = String(q);
    if (key === lastKey) return q;
    lastKey = key;
    curV = q;

    const frac = (q / vMax) * (q / vMax); // exact V^2 scaling
    const xUm = frac * 16; // 0..16 um
    const fxUn = frac * 16; // 0..16 uN
    const shiftPx = -frac * 78;
    movG.setAttribute('transform', `translate(${shiftPx.toFixed(1)} 0)`);

    const fy = py0 + ph - frac * (ph - 22);
    fLine.setAttribute('y1', fy.toFixed(1));
    fLine.setAttribute('y2', fy.toFixed(1));
    fDot.setAttribute('cx', (px0 + frac * (pw - 14) + 6).toFixed(1));
    fDot.setAttribute('cy', fy.toFixed(1));

    rV.textContent = `V = ${q} V`;
    rX.textContent = `位移 x = ${xUm.toFixed(1)} μm`;
    rF.textContent = `Fx = ${fxUn.toFixed(1)} μN`;

    const kx = sx0 + (q / vMax) * (sx1 - sx0);
    fillTr.setAttribute('x2', kx.toFixed(1));
    knob.setAttribute('cx', kx.toFixed(1));
    hitEl.setAttribute('cx', kx.toFixed(1));
    return q;
  }

  let dragging = false;
  function updateFromClient(cx, cy) {
    const svg = g.ownerSVGElement;
    if (!svg) return;
    const pSvg = memsClientToSvg(svg, cx, cy);
    const localX = pSvg.x - x;
    const val = ((localX - sx0) / (sx1 - sx0)) * vMax;
    const q = setVolt(val);
    if (liveCb) liveCb(q);
  }
  hitEl.addEventListener('pointerdown', e => {
    if (!liveCb) return;
    dragging = true;
    hitEl.parentNode.appendChild(hitEl);
    hitEl.setPointerCapture(e.pointerId);
    updateFromClient(e.clientX, e.clientY);
  });
  hitEl.addEventListener('pointermove', e => { if (dragging && liveCb) updateFromClient(e.clientX, e.clientY); });
  const endDrag = () => { dragging = false; };
  hitEl.addEventListener('pointerup', endDrag);
  hitEl.addEventListener('pointercancel', endDrag);

  function live(cb) {
    liveCb = cb;
    if (cb) hitEl.classList.add('live');
    else hitEl.classList.remove('live');
  }

  setVolt(0);
  return { g, hitEl, setVolt, live, getVolt: () => curV, vMax };
}

// Component 7: Interactive thermal bimorph bending explorer
// Upper layer alpha1 > lower layer alpha2 -> heating bends DOWN toward smaller TCE layer!
function memsBimorphExplorer(parent, {
  x = 75, y = 170, w = 690, h = 470, dtMax = 200, // K / °C
} = {}) {
  const g = G(parent, { x, y });
  mk('rect', { x: 0, y: 0, width: w, height: h, rx: 14, fill: '#243530', stroke: MEMS_COL.dim, 'stroke-opacity': 0.55, 'stroke-width': 2 }, g);

  const ax0 = 96, ay0 = 135, beamL = 440, h1 = 16, h2 = 16;
  // Fixed wall
  mk('rect', { x: ax0 - 24, y: ay0 - 60, width: 24, height: 185, fill: MEMS_COL.dim, 'fill-opacity': 0.45, stroke: MEMS_COL.chalk, 'stroke-width': 2 }, g);
  for (let i = 0; i < 8; i++) {
    mk('line', { x1: ax0 - 24, y1: ay0 - 48 + i * 22, x2: ax0 - 38, y2: ay0 - 36 + i * 22, stroke: MEMS_COL.dim, 'stroke-width': 2 }, g);
  }
  // Undeformed ghost outline
  mk('rect', { x: ax0, y: ay0 - h1, width: beamL, height: h1 + h2, fill: 'none', stroke: MEMS_COL.dim, 'stroke-dasharray': '6 5', 'stroke-width': 1.5, 'stroke-opacity': 0.5 }, g);
  const topLayer = mk('path', { d: '', fill: MEMS_COL.mech, 'fill-opacity': 0.72, stroke: MEMS_COL.chalk, 'stroke-width': 1.4 }, g);
  const botLayer = mk('path', { d: '', fill: MEMS_COL.elec, 'fill-opacity': 0.72, stroke: MEMS_COL.chalk, 'stroke-width': 1.4 }, g);
  const dGuide = mk('line', { x1: ax0 + beamL + 16, y1: ay0, x2: ax0 + beamL + 16, y2: ay0, stroke: MEMS_COL.hi, 'stroke-width': 2.5 }, g);
  const dTxt = mk('text', { transform: `translate(${ax0 + beamL + 26} ${ay0 + 8})`, 'font-size': 16, fill: MEMS_COL.hi, 'font-weight': 700 }, g);

  T(g, '上层：高 TCE（α₁ 大，如 Al）', { x: ax0 + 14, y: ay0 - 42, size: 15, fill: MEMS_COL.mech, weight: 700 });
  T(g, '下层：低 TCE（α₂ 小，如 Si）', { x: ax0 + 275, y: ay0 - 42, size: 15, fill: MEMS_COL.elec, weight: 700 });

  // Readout strip with transform translate
  const rT = mk('text', { transform: 'translate(58 320)', 'font-size': 21, fill: MEMS_COL.mech, 'font-weight': 700 }, g);
  const rD = mk('text', { transform: 'translate(260 320)', 'font-size': 21, fill: MEMS_COL.hi, 'font-weight': 700 }, g);
  const rDir = mk('text', { transform: 'translate(462 320)', 'font-size': 19, fill: MEMS_COL.elec, 'font-weight': 700 }, g);

  // Slider
  const sx0 = 64, sx1 = w - 64, sy = 392;
  T(g, '拖动调节温升 ΔT（升温弯向低 TCE 层）', { x: sx0, y: sy - 24, size: 16, fill: MEMS_COL.dim, weight: 600 });
  mk('line', { x1: sx0, y1: sy, x2: sx1, y2: sy, stroke: MEMS_COL.dim, 'stroke-opacity': 0.35, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const fillTr = mk('line', { x1: sx0, y1: sy, x2: sx0, y2: sy, stroke: MEMS_COL.mech, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const knob = mk('circle', { cx: sx0, cy: sy, r: 12, fill: MEMS_COL.mech, stroke: COL.board, 'stroke-width': 3 }, g);
  const hitEl = mk('circle', { cx: sx0, cy: sy, r: 28, fill: 'transparent', class: 'mems-knob-hit' }, g);
  T(g, '0°C', { x: sx0, y: sy + 28, size: 14, fill: MEMS_COL.dim, anchor: 'middle' });
  T(g, `+${dtMax}°C`, { x: sx1, y: sy + 28, size: 14, fill: MEMS_COL.dim, anchor: 'end' });
  T(g, '示意参数：ΔT = 200°C 时尖端挠度 d = 20 μm', { x: w * 0.5, y: h - 18, size: 15, fill: MEMS_COL.dim, anchor: 'middle' });

  let curT = 0;
  let lastKey = '';
  let liveCb = null;

  function setTemp(dt) {
    const q = Math.round(Math.max(0, Math.min(dtMax, dt)) / 5) * 5;
    const key = String(q);
    if (key === lastKey) return q;
    lastKey = key;
    curT = q;

    const frac = q / dtMax;
    const dUm = frac * 20; // linear small-angle curvature approx -> 0..20 um
    const thetaMax = 0.56 * frac; // visual arc angle in rad
    const n = 28;
    const up = [], mid = [], lo = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      let px, py, nx, ny;
      if (thetaMax < 0.005) {
        px = ax0 + u * beamL;
        py = ay0;
        nx = 0; ny = -1;
      } else {
        const r = beamL / thetaMax;
        const a = thetaMax * u;
        px = ax0 + r * Math.sin(a);
        py = ay0 + r * (1 - Math.cos(a));
        nx = Math.sin(a); ny = -Math.cos(a);
      }
      mid.push([px, py]);
      up.push([px + nx * h1, py + ny * h1]);
      lo.push([px - nx * h2, py - ny * h2]);
    }
    const poly = (a, b) => a.map(([px, py], i) => `${i ? 'L' : 'M'}${px.toFixed(1)} ${py.toFixed(1)}`).join(' ')
      + ' ' + b.slice().reverse().map(([px, py]) => `L${px.toFixed(1)} ${py.toFixed(1)}`).join(' ') + ' Z';
    topLayer.setAttribute('d', poly(up, mid));
    botLayer.setAttribute('d', poly(mid, lo));

    const tip = mid[mid.length - 1];
    if (q > 0) {
      dGuide.setAttribute('opacity', '1');
      dGuide.setAttribute('x1', (tip[0] + 14).toFixed(1));
      dGuide.setAttribute('x2', (tip[0] + 14).toFixed(1));
      dGuide.setAttribute('y1', ay0.toFixed(1));
      dGuide.setAttribute('y2', tip[1].toFixed(1));
      dTxt.textContent = `d=${dUm.toFixed(1)}μm`;
      dTxt.setAttribute('transform', `translate(${(tip[0] + 22).toFixed(1)} ${((ay0 + tip[1]) * 0.5 + 6).toFixed(1)})`);
      dTxt.setAttribute('opacity', '1');
    } else {
      dGuide.setAttribute('opacity', '0');
      dTxt.setAttribute('opacity', '0');
    }

    rT.textContent = `ΔT = +${q}°C`;
    rD.textContent = `挠度 d = ${dUm.toFixed(1)} μm`;
    rDir.textContent = q > 0 ? '↓ 向低 TCE 弯曲' : '初始平直';

    const kx = sx0 + frac * (sx1 - sx0);
    fillTr.setAttribute('x2', kx.toFixed(1));
    knob.setAttribute('cx', kx.toFixed(1));
    hitEl.setAttribute('cx', kx.toFixed(1));
    return q;
  }

  let dragging = false;
  function updateFromClient(cx, cy) {
    const svg = g.ownerSVGElement;
    if (!svg) return;
    const pSvg = memsClientToSvg(svg, cx, cy);
    const localX = pSvg.x - x;
    const val = ((localX - sx0) / (sx1 - sx0)) * dtMax;
    const q = setTemp(val);
    if (liveCb) liveCb(q);
  }
  hitEl.addEventListener('pointerdown', e => {
    if (!liveCb) return;
    dragging = true;
    hitEl.parentNode.appendChild(hitEl);
    hitEl.setPointerCapture(e.pointerId);
    updateFromClient(e.clientX, e.clientY);
  });
  hitEl.addEventListener('pointermove', e => { if (dragging && liveCb) updateFromClient(e.clientX, e.clientY); });
  const endDrag = () => { dragging = false; };
  hitEl.addEventListener('pointerup', endDrag);
  hitEl.addEventListener('pointercancel', endDrag);

  function live(cb) {
    liveCb = cb;
    if (cb) hitEl.classList.add('live');
    else hitEl.classList.remove('live');
  }

  setTemp(0);
  return { g, hitEl, setTemp, live, getTemp: () => curT, dtMax };
}

// Component 8: Interactive N-junction thermopile Seebeck voltage explorer
// V = N * (alpha1 - alpha2) * dT; demo: N = 10 pairs, dAlpha = 500 uV/K -> 5 mV/K -> 0..300 mV over 0..60 K
function memsThermocoupleExplorer(parent, {
  x = 75, y = 170, w = 690, h = 470, dtMax = 60, nPairs = 10, dAlpha = 500, // uV/K
} = {}) {
  const g = G(parent, { x, y });
  mk('rect', { x: 0, y: 0, width: w, height: h, rx: 14, fill: '#243530', stroke: MEMS_COL.dim, 'stroke-opacity': 0.55, 'stroke-width': 2 }, g);

  // Hot zone (left) & cold sink (right)
  const hotBox = mk('rect', { x: 56, y: 58, width: 108, height: 190, rx: 10, fill: MEMS_COL.bad, 'fill-opacity': 0.25, stroke: MEMS_COL.bad, 'stroke-width': 2 }, g);
  T(g, '热端 Thot', { x: 110, y: 88, size: 16, fill: MEMS_COL.bad, anchor: 'middle', weight: 700 });
  mk('rect', { x: 520, y: 58, width: 112, height: 190, rx: 10, fill: MEMS_COL.elec, 'fill-opacity': 0.2, stroke: MEMS_COL.elec, 'stroke-width': 2 }, g);
  T(g, '冷端 Tcold', { x: 576, y: 88, size: 16, fill: MEMS_COL.elec, anchor: 'middle', weight: 700 });

  // 4 visible zigzag thermopile pairs symbolizing N=10 series pairs
  for (let i = 0; i < 4; i++) {
    const y0 = 108 + i * 32;
    mk('line', { x1: 145, y1: y0, x2: 536, y2: y0, stroke: MEMS_COL.mech, 'stroke-width': 5, 'stroke-linecap': 'round' }, g);
    mk('line', { x1: 145, y1: y0, x2: 536, y2: y0 + 16, stroke: MEMS_COL.elec, 'stroke-width': 5, 'stroke-linecap': 'round' }, g);
    mk('circle', { cx: 145, cy: y0, r: 5.5, fill: MEMS_COL.bad, stroke: COL.board, 'stroke-width': 1.5 }, g);
    mk('circle', { cx: 536, cy: y0 + 8, r: 5.5, fill: MEMS_COL.elec, stroke: COL.board, 'stroke-width': 1.5 }, g);
  }
  T(g, 'P-poly (+)', { x: 340, y: 78, size: 15, fill: MEMS_COL.mech, anchor: 'middle', weight: 700 });
  T(g, 'N-poly (−)', { x: 340, y: 266, size: 15, fill: MEMS_COL.elec, anchor: 'middle', weight: 700 });
  T(g, 'N = 10 对串联热电堆', { x: 340, y: 50, size: 16, fill: MEMS_COL.hi, anchor: 'middle', weight: 700 });

  // Voltage meter bar
  const bx0 = 84, bw = 522, by = 292;
  mk('rect', { x: bx0, y: by, width: bw, height: 18, rx: 9, fill: '#17231f', stroke: MEMS_COL.dim, 'stroke-width': 1.6 }, g);
  const vBar = mk('rect', { x: bx0, y: by, width: 0, height: 18, rx: 9, fill: MEMS_COL.hi }, g);

  // Readout strip with transform translate
  const rT = mk('text', { transform: 'translate(84 352)', 'font-size': 21, fill: MEMS_COL.mech, 'font-weight': 700 }, g);
  const rV = mk('text', { transform: 'translate(310 352)', 'font-size': 22, fill: MEMS_COL.hi, 'font-weight': 700 }, g);

  // Slider
  const sx0 = 84, sx1 = w - 84, sy = 408;
  T(g, '拖动调节热冷端温差 ΔT（V = N · Δα · ΔT）', { x: sx0, y: sy - 22, size: 16, fill: MEMS_COL.dim, weight: 600 });
  mk('line', { x1: sx0, y1: sy, x2: sx1, y2: sy, stroke: MEMS_COL.dim, 'stroke-opacity': 0.35, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const fillTr = mk('line', { x1: sx0, y1: sy, x2: sx0, y2: sy, stroke: MEMS_COL.hi, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const knob = mk('circle', { cx: sx0, cy: sy, r: 12, fill: MEMS_COL.hi, stroke: COL.board, 'stroke-width': 3 }, g);
  const hitEl = mk('circle', { cx: sx0, cy: sy, r: 28, fill: 'transparent', class: 'mems-knob-hit' }, g);
  T(g, '0 K', { x: sx0, y: sy + 28, size: 14, fill: MEMS_COL.dim, anchor: 'middle' });
  T(g, `${dtMax} K`, { x: sx1, y: sy + 28, size: 14, fill: MEMS_COL.dim, anchor: 'end' });
  T(g, `Δα = ${dAlpha} μV/K，N = ${nPairs} 对 ⇒ 灵敏度 ${(nPairs * dAlpha / 1000).toFixed(1)} mV/K`, { x: w * 0.5, y: h - 14, size: 14, fill: MEMS_COL.dim, anchor: 'middle' });

  let curT = 0;
  let lastKey = '';
  let liveCb = null;

  function setDeltaT(dt) {
    const q = Math.round(Math.max(0, Math.min(dtMax, dt)));
    const key = String(q);
    if (key === lastKey) return q;
    lastKey = key;
    curT = q;

    const frac = q / dtMax;
    const vMv = (nPairs * dAlpha * q) / 1000; // mV (0..300)
    hotBox.setAttribute('fill-opacity', (0.14 + frac * 0.45).toFixed(2));
    vBar.setAttribute('width', (bw * frac).toFixed(1));
    rT.textContent = `ΔT = ${q} K`;
    rV.textContent = `输出 V = ${vMv.toFixed(0)} mV`;

    const kx = sx0 + frac * (sx1 - sx0);
    fillTr.setAttribute('x2', kx.toFixed(1));
    knob.setAttribute('cx', kx.toFixed(1));
    hitEl.setAttribute('cx', kx.toFixed(1));
    return q;
  }

  let dragging = false;
  function updateFromClient(cx, cy) {
    const svg = g.ownerSVGElement;
    if (!svg) return;
    const pSvg = memsClientToSvg(svg, cx, cy);
    const localX = pSvg.x - x;
    const val = ((localX - sx0) / (sx1 - sx0)) * dtMax;
    const q = setDeltaT(val);
    if (liveCb) liveCb(q);
  }
  hitEl.addEventListener('pointerdown', e => {
    if (!liveCb) return;
    dragging = true;
    hitEl.parentNode.appendChild(hitEl);
    hitEl.setPointerCapture(e.pointerId);
    updateFromClient(e.clientX, e.clientY);
  });
  hitEl.addEventListener('pointermove', e => { if (dragging && liveCb) updateFromClient(e.clientX, e.clientY); });
  const endDrag = () => { dragging = false; };
  hitEl.addEventListener('pointerup', endDrag);
  hitEl.addEventListener('pointercancel', endDrag);

  function live(cb) {
    liveCb = cb;
    if (cb) hitEl.classList.add('live');
    else hitEl.classList.remove('live');
  }

  setDeltaT(0);
  return { g, hitEl, setDeltaT, live, getDeltaT: () => curT, dtMax };
}

// Component 9: Surface micromachining sacrificial HF undercut & drying stiction simulator
// progress: 0..100% (0..75% HF lateral undercut, 75..100% drying phase: wet stiction vs safe release)
function memsReleaseStictionExplorer(parent, {
  x = 75, y = 170, w = 690, h = 470, safeMode = false,
} = {}) {
  const g = G(parent, { x, y });
  mk('rect', { x: 0, y: 0, width: w, height: h, rx: 14, fill: '#243530', stroke: MEMS_COL.dim, 'stroke-opacity': 0.55, 'stroke-width': 2 }, g);

  const sxL = 70, sxW = 550, subY = 232, subH = 54;
  // Silicon substrate + thin nitride isolation layer
  mk('rect', { x: sxL, y: subY, width: sxW, height: subH, fill: MEMS_COL.elec, 'fill-opacity': 0.35, stroke: MEMS_COL.elec, 'stroke-width': 2 }, g);
  mk('rect', { x: sxL, y: subY - 10, width: sxW, height: 10, fill: MEMS_COL.purp, 'fill-opacity': 0.65, stroke: MEMS_COL.purp, 'stroke-width': 1.2 }, g);
  T(g, 'Si 衬底 + Si₃N₄ 绝缘层', { x: sxL + sxW * 0.5, y: subY + 34, size: 16, fill: MEMS_COL.chalk, anchor: 'middle', weight: 600 });

  // Sacrificial SiO2/PSG cavity region (x: 160..530, height 56)
  const cavX = 160, cavW = 370, sacH = 56, sacTopY = subY - 10 - sacH;
  const sacCenter = mk('rect', { x: cavX, y: sacTopY, width: cavW, height: sacH, fill: MEMS_COL.good, 'fill-opacity': 0.55, stroke: MEMS_COL.good, 'stroke-width': 1.4 }, g);
  const liquidL = mk('rect', { x: cavX, y: sacTopY, width: 0, height: sacH, fill: MEMS_COL.elec, 'fill-opacity': 0.42 }, g);
  const liquidR = mk('rect', { x: cavX + cavW, y: sacTopY, width: 0, height: sacH, fill: MEMS_COL.elec, 'fill-opacity': 0.42 }, g);
  const meniscus = mk('path', { d: '', fill: MEMS_COL.elec, 'fill-opacity': 0.45, stroke: MEMS_COL.hi, 'stroke-width': 2 }, g);
  const hfTxt = mk('text', { transform: `translate(${cavX + cavW * 0.5} ${sacTopY + 34})`, 'font-size': 15, fill: MEMS_COL.chalk, 'text-anchor': 'middle', 'font-weight': 700 }, g);
  hfTxt.textContent = '牺牲层 (SiO₂ / PSG)';

  // Anchors on both sides + Poly-Si structural bridge
  const bridge = mk('path', { d: '', fill: MEMS_COL.mech, 'fill-opacity': 0.85, stroke: MEMS_COL.chalk, 'stroke-width': 1.8, 'stroke-linejoin': 'round' }, g);
  const dimpleL = mk('rect', { x: 255, y: sacTopY, width: 14, height: 10, fill: MEMS_COL.hi, opacity: 0 }, g);
  const dimpleR = mk('rect', { x: 421, y: sacTopY, width: 14, height: 10, fill: MEMS_COL.hi, opacity: 0 }, g);

  // Static top legend
  T(g, '多晶硅微桥结构层', { x: cavX + cavW * 0.5, y: 112, size: 16, fill: MEMS_COL.mech, anchor: 'middle', weight: 700 });
  T(g, 'HF →', { x: cavX - 50, y: sacTopY + 32, size: 15, fill: MEMS_COL.elec, anchor: 'end', weight: 700 });
  T(g, '← HF', { x: cavX + cavW + 50, y: sacTopY + 32, size: 15, fill: MEMS_COL.elec, anchor: 'start', weight: 700 });

  // Readout strip with transform translate (exact overlap.py tracking)
  const rPct = mk('text', { transform: 'translate(68 338)', 'font-size': 21, fill: MEMS_COL.hi, 'font-weight': 700 }, g);
  const rState = mk('text', { transform: 'translate(285 338)', 'font-size': 20, fill: MEMS_COL.good, 'font-weight': 700 }, g);

  // Slider track
  const sx0 = 70, sx1 = w - 70, sy = 402;
  T(g, '拖动调节 HF 释放与干燥进度（%）', { x: sx0, y: sy - 24, size: 16, fill: MEMS_COL.dim, weight: 600 });
  mk('line', { x1: sx0, y1: sy, x2: sx1, y2: sy, stroke: MEMS_COL.dim, 'stroke-opacity': 0.35, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const fillTr = mk('line', { x1: sx0, y1: sy, x2: sx0, y2: sy, stroke: MEMS_COL.good, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const knob = mk('circle', { cx: sx0, cy: sy, r: 12, fill: MEMS_COL.good, stroke: COL.board, 'stroke-width': 3 }, g);
  const hitEl = mk('circle', { cx: sx0, cy: sy, r: 28, fill: 'transparent', class: 'mems-knob-hit' }, g);
  T(g, '0% 初始', { x: sx0, y: sy + 28, size: 14, fill: MEMS_COL.dim, anchor: 'middle' });
  T(g, '75% 掏空', { x: sx0 + 0.75 * (sx1 - sx0), y: sy + 28, size: 14, fill: MEMS_COL.elec, anchor: 'middle' });
  T(g, '100% 干燥', { x: sx1, y: sy + 28, size: 14, fill: MEMS_COL.dim, anchor: 'end' });
  T(g, safeMode ? '安全模式：超临界 CO₂ 干燥 + Dimple 微凸点' : '对照：常规湿法晾干易受弯月面毛细力拉塌黏附', { x: w * 0.5, y: h - 14, size: 14, fill: safeMode ? MEMS_COL.good : MEMS_COL.bad, anchor: 'middle', weight: 600 });

  let curP = 0;
  let lastKey = '';
  let liveCb = null;
  let modeSafe = safeMode;

  function drawBridge(deflect) {
    const midX = cavX + cavW * 0.5;
    const tY = sacTopY - 24;
    const bY = sacTopY;
    const footY = subY - 10;
    const d = `M${cavX - 42} ${footY} V${tY} H${cavX + cavW + 42} V${footY} H${cavX + cavW} V${bY} Q${midX} ${(bY + deflect).toFixed(1)} ${cavX} ${bY} V${footY} Z`;
    bridge.setAttribute('d', d);
    const showDimple = modeSafe ? 1 : 0;
    dimpleL.setAttribute('opacity', String(showDimple));
    dimpleR.setAttribute('opacity', String(showDimple));
    dimpleL.setAttribute('y', (bY + deflect * 0.35).toFixed(1));
    dimpleR.setAttribute('y', (bY + deflect * 0.35).toFixed(1));
  }

  function setProgress(pct) {
    const q = Math.round(Math.max(0, Math.min(100, pct)) / 5) * 5;
    const key = `${q}|${modeSafe ? 1 : 0}`;
    if (key === lastKey) return q;
    lastKey = key;
    curP = q;

    if (q <= 75) {
      const ef = q / 75; // 0..1 undercut
      const remW = Math.max(0, cavW * (1 - ef));
      const sideW = (cavW - remW) * 0.5;
      sacCenter.setAttribute('x', (cavX + sideW).toFixed(1));
      sacCenter.setAttribute('width', remW.toFixed(1));
      sacCenter.setAttribute('opacity', remW > 1 ? '1' : '0');
      liquidL.setAttribute('width', sideW.toFixed(1));
      liquidR.setAttribute('x', (cavX + cavW - sideW).toFixed(1));
      liquidR.setAttribute('width', sideW.toFixed(1));
      meniscus.setAttribute('d', '');
      drawBridge(0);
      hfTxt.textContent = q === 0 ? '牺牲层 (SiO₂ / PSG)' : (q === 75 ? '完全掏空（充满刻蚀液）' : 'HF 横向钻蚀中…');
      hfTxt.setAttribute('transform', `translate(${cavX + cavW * 0.5} ${sacTopY + 34})`);
      rState.textContent = q === 75 ? '准备干燥释放' : (q === 0 ? '等待释放' : '横向钻蚀进行中');
      rState.setAttribute('fill', q === 75 ? MEMS_COL.hi : MEMS_COL.elec);
    } else {
      const df = (q - 75) / 25; // 0..1 drying
      sacCenter.setAttribute('x', String(cavX));
      sacCenter.setAttribute('width', '0');
      sacCenter.setAttribute('opacity', '0');
      liquidL.setAttribute('width', '0');
      liquidR.setAttribute('x', String(cavX + cavW));
      liquidR.setAttribute('width', '0');
      if (modeSafe) {
        meniscus.setAttribute('d', '');
        drawBridge(0);
        hfTxt.textContent = '超临界干燥：无弯月面张力，安全悬空！';
        hfTxt.setAttribute('transform', `translate(${cavX + cavW * 0.5} ${sacTopY + 34})`);
        rState.textContent = '✓ 安全悬空释放';
        rState.setAttribute('fill', MEMS_COL.good);
      } else {
        const pull = df * sacH;
        const mx0 = cavX + 80 * df;
        const mx1 = cavX + cavW - 80 * df;
        const bY = sacTopY + pull * 0.52;
        if (df < 0.95) {
          meniscus.setAttribute('d', `M${mx0.toFixed(1)} ${bY.toFixed(1)} Q${((mx0 + mx1) * 0.5).toFixed(1)} ${(bY + 14).toFixed(1)} ${mx1.toFixed(1)} ${bY.toFixed(1)} V${subY - 10} H${mx0.toFixed(1)} Z`);
        } else {
          meniscus.setAttribute('d', '');
        }
        drawBridge(pull * 1.92);
        hfTxt.textContent = df > 0.7 ? '⚠ 毛细引力拉塌 → 永久黏附！' : '液膜蒸发，弯月面产生毛细拉力…';
        hfTxt.setAttribute('transform', `translate(${cavX + cavW * 0.5} ${(df > 0.7 ? 136 : sacTopY + 34)})`);
        rState.textContent = df > 0.7 ? '⚠ 发生黏附失效' : '弯月面下拉风险';
        rState.setAttribute('fill', MEMS_COL.bad);
      }
    }

    rPct.textContent = `释放进度：${q}%`;
    const kx = sx0 + (q / 100) * (sx1 - sx0);
    fillTr.setAttribute('x2', kx.toFixed(1));
    fillTr.setAttribute('stroke', (!modeSafe && q > 75) ? MEMS_COL.bad : MEMS_COL.good);
    knob.setAttribute('cx', kx.toFixed(1));
    knob.setAttribute('fill', (!modeSafe && q > 75) ? MEMS_COL.bad : MEMS_COL.good);
    hitEl.setAttribute('cx', kx.toFixed(1));
    return q;
  }

  let dragging = false;
  function updateFromClient(cx, cy) {
    const svg = g.ownerSVGElement;
    if (!svg) return;
    const pSvg = memsClientToSvg(svg, cx, cy);
    const localX = pSvg.x - x;
    const val = ((localX - sx0) / (sx1 - sx0)) * 100;
    const q = setProgress(val);
    if (liveCb) liveCb(q);
  }
  hitEl.addEventListener('pointerdown', e => {
    if (!liveCb) return;
    dragging = true;
    hitEl.parentNode.appendChild(hitEl);
    hitEl.setPointerCapture(e.pointerId);
    updateFromClient(e.clientX, e.clientY);
  });
  hitEl.addEventListener('pointermove', e => { if (dragging && liveCb) updateFromClient(e.clientX, e.clientY); });
  const endDrag = () => { dragging = false; };
  hitEl.addEventListener('pointerup', endDrag);
  hitEl.addEventListener('pointercancel', endDrag);

  function live(cb) {
    liveCb = cb;
    if (cb) hitEl.classList.add('live');
    else hitEl.classList.remove('live');
  }
  function setSafe(v) {
    modeSafe = !!v;
    lastKey = '';
    setProgress(curP);
  }

  setProgress(0);
  return { g, hitEl, setProgress, setSafe, live, getProgress: () => curP };
}

// Component 10: Interactive LPCVD Poly-Si deposition temperature & microstructure/stress explorer
// 550..700 °C at 200 mTorr SiH4:
//   < 580 °C: amorphous Si (disordered dots)
//   580..650 °C: <110> columnar grains (compressive stress, beam bends UP slightly)
//   > 650 °C: <100> coarser texture (lower stress gradient)
function memsPolyTempExplorer(parent, {
  x = 75, y = 170, w = 690, h = 470, tMin = 550, tMax = 700,
} = {}) {
  const g = G(parent, { x, y });
  mk('rect', { x: 0, y: 0, width: w, height: h, rx: 14, fill: '#243530', stroke: MEMS_COL.dim, 'stroke-opacity': 0.55, 'stroke-width': 2 }, g);

  // Wafer substrate
  const wx = 84, ww = 522, wy = 212;
  mk('rect', { x: wx, y: wy, width: ww, height: 32, fill: MEMS_COL.elec, 'fill-opacity': 0.35, stroke: MEMS_COL.elec, 'stroke-width': 1.8 }, g);
  T(g, 'Si 衬底 / SiO₂ 牺牲层（200 mTorr SiH₄）', { x: wx + ww * 0.5, y: wy + 22, size: 15, fill: MEMS_COL.chalk, anchor: 'middle' });

  // Film layer container (height 112 px)
  const fy = wy - 112, fh = 112;
  const filmBg = mk('rect', { x: wx, y: fy, width: ww, height: fh, fill: MEMS_COL.mech, 'fill-opacity': 0.25, stroke: MEMS_COL.mech, 'stroke-width': 2 }, g);

  // Pre-build 3 microstructure groups so toggle is 100% deterministic
  const gAmorph = mk('g', { opacity: '0' }, g);
  for (let i = 0; i < 42; i++) {
    const cx = wx + 22 + ((i * 53) % (ww - 44));
    const cy = fy + 16 + ((i * 29) % (fh - 32));
    mk('circle', { cx, cy, r: 5 + (i % 3) * 2, fill: MEMS_COL.purp, 'fill-opacity': 0.55 }, gAmorph);
  }
  T(gAmorph, '无定形硅 (a-Si)：无序原子团簇', { x: wx + ww * 0.5, y: fy - 14, size: 16, fill: MEMS_COL.purp, anchor: 'middle', weight: 700 });

  const g110 = mk('g', { opacity: '0' }, g);
  for (let i = 0; i < 18; i++) {
    const gx = wx + i * (ww / 18);
    const gw = ww / 18;
    mk('polygon', {
      points: `${(gx + 2).toFixed(1)},${wy} ${(gx + gw - 2).toFixed(1)},${wy} ${(gx + gw * 0.72).toFixed(1)},${fy + 6} ${(gx + gw * 0.28).toFixed(1)},${fy + 6}`,
      fill: MEMS_COL.hi, 'fill-opacity': (0.28 + (i % 3) * 0.12).toFixed(2), stroke: MEMS_COL.hi, 'stroke-width': 1.2,
    }, g110);
  }
  T(g110, '<110> 柱状多晶硅：本征压应力显著（需退火消除）', { x: wx + ww * 0.5, y: fy - 14, size: 16, fill: MEMS_COL.hi, anchor: 'middle', weight: 700 });

  const g100 = mk('g', { opacity: '0' }, g);
  for (let i = 0; i < 10; i++) {
    const gx = wx + i * (ww / 10);
    const gw = ww / 10;
    mk('rect', {
      x: (gx + 2).toFixed(1), y: fy + 2, width: (gw - 4).toFixed(1), height: fh - 4, rx: 3,
      fill: MEMS_COL.good, 'fill-opacity': (0.28 + (i % 2) * 0.15).toFixed(2), stroke: MEMS_COL.good, 'stroke-width': 1.4,
    }, g100);
  }
  T(g100, '<100> 粗晶织构：高温结晶充分，应力显著下降', { x: wx + ww * 0.5, y: fy - 14, size: 16, fill: MEMS_COL.good, anchor: 'middle', weight: 700 });

  // Phase bar legend
  const sx0 = 76, sx1 = w - 76, sy = 398;
  const x580 = sx0 + ((580 - tMin) / (tMax - tMin)) * (sx1 - sx0);
  const x650 = sx0 + ((650 - tMin) / (tMax - tMin)) * (sx1 - sx0);
  mk('rect', { x: sx0, y: sy - 14, width: x580 - sx0, height: 8, fill: MEMS_COL.purp, 'fill-opacity': 0.5 }, g);
  mk('rect', { x: x580, y: sy - 14, width: x650 - x580, height: 8, fill: MEMS_COL.hi, 'fill-opacity': 0.55 }, g);
  mk('rect', { x: x650, y: sy - 14, width: sx1 - x650, height: 8, fill: MEMS_COL.good, 'fill-opacity': 0.55 }, g);

  // Readout strip with transform translate
  const rT = mk('text', { transform: 'translate(76 312)', 'font-size': 22, fill: MEMS_COL.hi, 'font-weight': 700 }, g);
  const rPh = mk('text', { transform: 'translate(268 312)', 'font-size': 21, fill: MEMS_COL.mech, 'font-weight': 700 }, g);
  const rSt = mk('text', { transform: 'translate(76 346)', 'font-size': 17, fill: MEMS_COL.dim, 'font-weight': 600 }, g);

  // Slider
  mk('line', { x1: sx0, y1: sy, x2: sx1, y2: sy, stroke: MEMS_COL.dim, 'stroke-opacity': 0.35, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const fillTr = mk('line', { x1: sx0, y1: sy, x2: sx0, y2: sy, stroke: MEMS_COL.hi, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const knob = mk('circle', { cx: sx0, cy: sy, r: 12, fill: MEMS_COL.hi, stroke: COL.board, 'stroke-width': 3 }, g);
  const hitEl = mk('circle', { cx: sx0, cy: sy, r: 28, fill: 'transparent', class: 'mems-knob-hit' }, g);
  T(g, '550°C', { x: sx0, y: sy + 28, size: 14, fill: MEMS_COL.dim, anchor: 'middle' });
  T(g, '580°C', { x: x580, y: sy + 28, size: 14, fill: MEMS_COL.purp, anchor: 'middle', weight: 700 });
  T(g, '650°C', { x: x650, y: sy + 28, size: 14, fill: MEMS_COL.hi, anchor: 'middle', weight: 700 });
  T(g, '700°C', { x: sx1, y: sy + 28, size: 14, fill: MEMS_COL.good, anchor: 'end' });
  T(g, '拖动调节 LPCVD 沉积温度 T（630°C 速率 ≈ 10 nm/min）', { x: w * 0.5, y: h - 14, size: 14, fill: MEMS_COL.dim, anchor: 'middle' });

  let curT = tMin;
  let lastKey = '';
  let liveCb = null;

  function setTemp(temp) {
    const q = Math.round(Math.max(tMin, Math.min(tMax, temp)) / 5) * 5;
    const key = String(q);
    if (key === lastKey) return q;
    lastKey = key;
    curT = q;

    const isAm = q < 580;
    const is110 = q >= 580 && q <= 650;
    gAmorph.setAttribute('opacity', isAm ? '1' : '0');
    g110.setAttribute('opacity', is110 ? '1' : '0');
    g100.setAttribute('opacity', (!isAm && !is110) ? '1' : '0');

    const col = isAm ? MEMS_COL.purp : (is110 ? MEMS_COL.hi : MEMS_COL.good);
    filmBg.setAttribute('stroke', col);
    filmBg.setAttribute('fill', col);
    rT.textContent = `T = ${q}°C`;
    rPh.textContent = isAm ? '相态：无定形硅 (a-Si)' : (is110 ? '相态：<110> 柱状晶' : '相态：<100> 多晶硅');
    rPh.setAttribute('fill', col);
    rSt.textContent = isAm
      ? '应力/工艺特征：低于 580°C 非晶无序，后续退火可转为细晶多晶硅'
      : (is110
        ? '应力/工艺特征：600–650°C 柱状晶生长交互作用产生本征压应力（[110] 最大）'
        : '应力/工艺特征：650–700°C 晶粒粗化呈 <100> 织构，应力梯度较低');

    const kx = sx0 + ((q - tMin) / (tMax - tMin)) * (sx1 - sx0);
    fillTr.setAttribute('x2', kx.toFixed(1));
    fillTr.setAttribute('stroke', col);
    knob.setAttribute('cx', kx.toFixed(1));
    knob.setAttribute('fill', col);
    hitEl.setAttribute('cx', kx.toFixed(1));
    return q;
  }

  let dragging = false;
  function updateFromClient(cx, cy) {
    const svg = g.ownerSVGElement;
    if (!svg) return;
    const pSvg = memsClientToSvg(svg, cx, cy);
    const localX = pSvg.x - x;
    const val = tMin + ((localX - sx0) / (sx1 - sx0)) * (tMax - tMin);
    const q = setTemp(val);
    if (liveCb) liveCb(q);
  }
  hitEl.addEventListener('pointerdown', e => {
    if (!liveCb) return;
    dragging = true;
    hitEl.parentNode.appendChild(hitEl);
    hitEl.setPointerCapture(e.pointerId);
    updateFromClient(e.clientX, e.clientY);
  });
  hitEl.addEventListener('pointermove', e => { if (dragging && liveCb) updateFromClient(e.clientX, e.clientY); });
  const endDrag = () => { dragging = false; };
  hitEl.addEventListener('pointerup', endDrag);
  hitEl.addEventListener('pointercancel', endDrag);

  function live(cb) {
    liveCb = cb;
    if (cb) hitEl.classList.add('live');
    else hitEl.classList.remove('live');
  }

  setTemp(560);
  return { g, hitEl, setTemp, live, getTemp: () => curT, tMin, tMax };
}

// Component 11: (100) silicon anisotropic wet-etch cross-section explorer (ch08).
// Ideal {111}-facet model: wafer thickness 500 um, {100} rate 2 um/min, {111} faces at 54.74 deg.
// Adjustable mask opening width w (200..1000 um) and etch time t (0..300 min):
// trapezoid ({100} floor still visible) -> V-groove self-stop (SLSP) -> through hole.
function memsWetEtchExplorer(parent, {
  x = 75, y = 170, w = 690, h = 470,
  wMin = 200, wMax = 1000, wDef = 600, tMax = 300, tDef = 0, waferT = 500, rate = 2,
} = {}) {
  const g = G(parent, { x, y });
  mk('rect', { x: 0, y: 0, width: w, height: h, rx: 14, fill: '#243530', stroke: MEMS_COL.dim, 'stroke-opacity': 0.55, 'stroke-width': 2 }, g);

  const TAN = Math.tan(54.74 * Math.PI / 180);   // ~1.4142
  const SC = 0.44;                                // px per um (same scale on both axes)
  const cx = 280, yS = 104, yB = yS + waferT * SC, wx0 = 28, wx1 = 530;

  T(g, '硅片截面 · {100} 面厚 500 μm · {100} 速率 2 μm/min', { x: 24, y: 27, size: 16, fill: MEMS_COL.dim, weight: 600 });
  T(g, '{111} 侧壁与表面夹角 54.74°（忽略 {111} 刻蚀）', { x: 24, y: 53, size: 15, fill: MEMS_COL.hi, weight: 600 });

  mk('rect', { x: wx0, y: yS, width: wx1 - wx0, height: yB - yS, fill: MEMS_COL.elec, 'fill-opacity': 0.28, stroke: MEMS_COL.elec, 'stroke-width': 2 }, g);
  T(g, 'Si 衬底', { x: wx0 + 8, y: yB - 12, size: 15, fill: MEMS_COL.elec, weight: 600 });

  const maskL = mk('rect', { x: wx0, y: yS - 12, width: 0, height: 12, fill: MEMS_COL.purp, 'fill-opacity': 0.78, stroke: MEMS_COL.purp, 'stroke-width': 1.2 }, g);
  const maskR = mk('rect', { x: cx, y: yS - 12, width: 0, height: 12, fill: MEMS_COL.purp, 'fill-opacity': 0.78, stroke: MEMS_COL.purp, 'stroke-width': 1.2 }, g);
  T(g, 'Si₃N₄ 掩膜', { x: wx0 + 8, y: yS - 18, size: 14, fill: MEMS_COL.purp, weight: 600 });

  const groove = mk('path', { d: '', fill: '#16211e' }, g);
  const sideL = mk('path', { d: '', stroke: MEMS_COL.hi, 'stroke-width': 3, fill: 'none', 'stroke-linecap': 'round' }, g);
  const sideR = mk('path', { d: '', stroke: MEMS_COL.hi, 'stroke-width': 3, fill: 'none', 'stroke-linecap': 'round' }, g);
  const bottom = mk('path', { d: '', stroke: MEMS_COL.elec, 'stroke-width': 3, fill: 'none', 'stroke-linecap': 'round' }, g);

  // Right-hand numeric readouts (fixed positions: text placed by transform only)
  const dTxt = T(g, '', { x: 540, y: 132, size: 22, fill: MEMS_COL.hi, weight: 700 });
  const bTxt = T(g, '', { x: 540, y: 164, size: 17, fill: MEMS_COL.elec, weight: 700 });
  const stTxt = T(g, '', { x: 540, y: 204, size: 17, fill: MEMS_COL.hi, weight: 700 });
  const dtTxt = T(g, '', { x: 540, y: 230, size: 14, fill: MEMS_COL.dim, weight: 600 });
  const dsTxt = T(g, '', { x: 540, y: 282, size: 16, fill: MEMS_COL.good, weight: 700 });
  const tsTxt = T(g, '', { x: 540, y: 306, size: 15, fill: MEMS_COL.dim, weight: 600 });
  const ntTxt = T(g, '', { x: 540, y: 334, size: 12.5, fill: MEMS_COL.dim, weight: 600 });

  // Two sliders, side by side
  const sT0 = 24, sT1 = 330, sW0 = 360, sW1 = 666, sy = 391;
  T(g, '刻蚀时间 t', { x: sT0, y: 374, size: 15, fill: MEMS_COL.dim, weight: 600 });
  const valT = T(g, '', { x: sT1, y: 374, size: 18, fill: MEMS_COL.hi, weight: 700, anchor: 'end' });
  T(g, '开口宽度 w', { x: sW0, y: 374, size: 15, fill: MEMS_COL.dim, weight: 600 });
  const valW = T(g, '', { x: sW1, y: 374, size: 18, fill: MEMS_COL.elec, weight: 700, anchor: 'end' });
  mk('line', { x1: sT0, y1: sy, x2: sT1, y2: sy, stroke: MEMS_COL.dim, 'stroke-opacity': 0.35, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  mk('line', { x1: sW0, y1: sy, x2: sW1, y2: sy, stroke: MEMS_COL.dim, 'stroke-opacity': 0.35, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const fillT = mk('line', { x1: sT0, y1: sy, x2: sT0, y2: sy, stroke: MEMS_COL.hi, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const fillW = mk('line', { x1: sW0, y1: sy, x2: sW0, y2: sy, stroke: MEMS_COL.elec, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const knobT = mk('circle', { cx: sT0, cy: sy, r: 11, fill: MEMS_COL.hi, stroke: COL.board, 'stroke-width': 3 }, g);
  const knobW = mk('circle', { cx: sW0, cy: sy, r: 11, fill: MEMS_COL.elec, stroke: COL.board, 'stroke-width': 3 }, g);
  T(g, '0', { x: sT0, y: 420, size: 13, fill: MEMS_COL.dim, anchor: 'start' });
  T(g, '300 min', { x: sT1, y: 420, size: 13, fill: MEMS_COL.dim, anchor: 'end' });
  T(g, '200', { x: sW0, y: 420, size: 13, fill: MEMS_COL.dim, anchor: 'start' });
  T(g, '1000 μm', { x: sW1, y: 420, size: 13, fill: MEMS_COL.dim, anchor: 'end' });
  T(g, '拖动滑块，或按 ← → 调时间 / ↑ ↓ 调开口宽度 · 忽略 {111} 刻蚀', { x: w * 0.5, y: 454, size: 14, fill: MEMS_COL.dim, anchor: 'middle' });
  const hitT = mk('circle', { cx: sT0, cy: sy, r: 24, fill: 'transparent', class: 'mems-knob-hit' }, g);
  const hitW = mk('circle', { cx: sW0, cy: sy, r: 24, fill: 'transparent', class: 'mems-knob-hit' }, g);

  let curT = tDef, curW = wDef, lastKey = '';
  let liveCb = null;
  const f1 = v => (Math.round(v * 10) / 10).toFixed(1);

  function redraw() {
    const key = curW + '|' + curT;
    if (key === lastKey) return;
    lastKey = key;

    const hw = curW / 2 * SC;
    const xl = cx - hw, xr = cx + hw;
    maskL.setAttribute('width', f1(xl - wx0));
    maskR.setAttribute('x', f1(xr));
    maskR.setAttribute('width', f1(wx1 - xr));

    const dGeo = 0.5 * curW * TAN;
    const dEtch = rate * curT;
    let d = 0, state = 'flat';
    if (dEtch > 0) {
      if (dGeo <= waferT) {
        if (dEtch >= dGeo) { d = dGeo; state = 'v'; } else { d = dEtch; state = 'trap'; }
      } else if (dEtch >= waferT) { d = waferT; state = 'through'; } else { d = dEtch; state = 'trap'; }
    }
    const b = Math.max(0, curW - 2 * d / TAN);
    const yb = yS + d * SC;
    const xbl = cx - (b / 2) * SC, xbr = cx + (b / 2) * SC;

    if (d <= 0) {
      groove.setAttribute('d', '');
      sideL.setAttribute('d', '');
      sideR.setAttribute('d', '');
      bottom.setAttribute('d', '');
    } else {
      groove.setAttribute('d', `M${f1(xl)} ${yS} L${f1(xbl)} ${f1(yb)} L${f1(xbr)} ${f1(yb)} L${f1(xr)} ${yS} Z`);
      sideL.setAttribute('d', `M${f1(xl)} ${yS} L${f1(xbl)} ${f1(yb)}`);
      sideR.setAttribute('d', `M${f1(xr)} ${yS} L${f1(xbr)} ${f1(yb)}`);
      bottom.setAttribute('d', state === 'trap' ? `M${f1(xbl)} ${f1(yb)} L${f1(xbr)} ${f1(yb)}` : '');
    }

    dTxt.textContent = `d = ${Math.round(d)} μm`;
    bTxt.textContent = `b = ${Math.round(b)} μm`;
    if (state === 'flat') {
      stTxt.textContent = '尚未开始刻蚀';
      stTxt.setAttribute('fill', MEMS_COL.dim);
      dtTxt.textContent = '{100} 表面平整';
    } else if (state === 'trap') {
      stTxt.textContent = '梯形槽（刻蚀中）';
      stTxt.setAttribute('fill', MEMS_COL.hi);
      dtTxt.textContent = '{100} 底面正在收缩';
    } else if (state === 'v') {
      stTxt.textContent = 'V 槽 · 自限制 SLSP';
      stTxt.setAttribute('fill', MEMS_COL.good);
      dtTxt.textContent = '四个 {111} 面相交';
    } else {
      stTxt.textContent = '贯穿通孔';
      stTxt.setAttribute('fill', MEMS_COL.bad);
      dtTxt.textContent = '已刻穿至硅片背面';
    }
    dsTxt.textContent = `d_s = ${Math.round(dGeo)} μm`;
    tsTxt.textContent = `t_s = ${Math.round(dGeo / rate)} min`;
    ntTxt.textContent = dGeo > waferT ? `先到背面：t = ${Math.round(waferT / rate)} min` : '先收敛成 V 槽';

    const kt = sT0 + (curT / tMax) * (sT1 - sT0);
    fillT.setAttribute('x2', f1(kt));
    knobT.setAttribute('cx', f1(kt));
    hitT.setAttribute('cx', f1(kt));
    const kw = sW0 + ((curW - wMin) / (wMax - wMin)) * (sW1 - sW0);
    fillW.setAttribute('x2', f1(kw));
    knobW.setAttribute('cx', f1(kw));
    hitW.setAttribute('cx', f1(kw));
    valT.textContent = `${curT} min`;
    valW.textContent = `${curW} μm`;
  }

  function setTime(t) {
    const q = Math.round(Math.max(0, Math.min(tMax, t)));
    curT = q;
    redraw();
    return q;
  }
  function setWidth(wv) {
    const q = Math.round(Math.max(wMin, Math.min(wMax, wv)) / 10) * 10;
    curW = q;
    redraw();
    return q;
  }

  function bindHit(hitEl, kind) {
    let dragging = false;
    function updateFromClient(clientX, clientY) {
      const svg = g.ownerSVGElement;
      if (!svg) return;
      const pSvg = memsClientToSvg(svg, clientX, clientY);
      const localX = pSvg.x - x;
      if (kind === 't') setTime(((localX - sT0) / (sT1 - sT0)) * tMax);
      else setWidth(wMin + ((localX - sW0) / (sW1 - sW0)) * (wMax - wMin));
      if (liveCb) liveCb(curT, curW);
    }
    hitEl.addEventListener('pointerdown', e => {
      if (!liveCb) return;
      dragging = true;
      hitEl.parentNode.appendChild(hitEl);
      hitEl.setPointerCapture(e.pointerId);
      updateFromClient(e.clientX, e.clientY);
    });
    hitEl.addEventListener('pointermove', e => { if (dragging && liveCb) updateFromClient(e.clientX, e.clientY); });
    const endDrag = () => { dragging = false; };
    hitEl.addEventListener('pointerup', endDrag);
    hitEl.addEventListener('pointercancel', endDrag);
  }
  bindHit(hitT, 't');
  bindHit(hitW, 'w');

  function live(cb) {
    liveCb = cb;
    if (cb) { hitT.classList.add('live'); hitW.classList.add('live'); }
    else { hitT.classList.remove('live'); hitW.classList.remove('live'); }
  }

  redraw();
  return { g, hitEl: hitT, hitW, setTime, setWidth, live, getTime: () => curT, getWidth: () => curW, tMax, wMin, wMax };
}

// Component 12: DRIE Bosch-process cycle explorer (ch09).
// Adjustable completed cycles (0..12, quantised 0.1; fractional part walks the three phases of the next cycle:
//   <0.55 SF6 etch, 0.55..0.80 C4F8 passivation, 0.80..1.0 directional ion floor-clear)
// and C4F8 passivation time p (0.5..3.0 s, quantised 0.05). Simplified teaching model:
//   depth per cycle  v0(p)/(1 + 0.11*AR),  v0(p) = 2.4 - 0.5*(p-0.5) um
//   scallop amplitude  950*exp(-0.9*(p-0.5)) nm  (longer passivation -> smoother but slower).
function memsBoschExplorer(parent, {
  x = 75, y = 170, w = 690, h = 470,
  cMax = 12, pDef = 1.2, wUm = 20,
} = {}) {
  const g = G(parent, { x, y });
  mk('rect', { x: 0, y: 0, width: w, height: h, rx: 14, fill: '#243530', stroke: MEMS_COL.dim, 'stroke-opacity': 0.55, 'stroke-width': 2 }, g);

  const SC = 7, cx = 205, yS = 112, hw = wUm / 2 * SC, wx0 = 24, wx1 = 386, yB = 330;
  T(g, 'Bosch 工艺剖面 · 开口宽 20 μm · SF₆ 刻蚀 ↔ C₄F₈ 钝化（示意模型）', { x: 24, y: 27, size: 16, fill: MEMS_COL.dim, weight: 600 });
  T(g, '扇贝纹 Scalloping · 每一循环 = ① SF₆ 刻蚀 → ② C₄F₈ 钝化 → ③ 离子清底', { x: 24, y: 51, size: 14, fill: MEMS_COL.hi, weight: 600 });

  mk('rect', { x: wx0, y: yS, width: wx1 - wx0, height: yB - yS, fill: MEMS_COL.elec, 'fill-opacity': 0.25, stroke: MEMS_COL.elec, 'stroke-width': 2 }, g);
  T(g, 'Si 衬底', { x: wx0 + 8, y: yB - 12, size: 15, fill: MEMS_COL.elec, weight: 600 });
  mk('rect', { x: wx0, y: yS - 14, width: cx - hw - wx0, height: 14, fill: MEMS_COL.purp, 'fill-opacity': 0.72, stroke: MEMS_COL.purp, 'stroke-width': 1 }, g);
  mk('rect', { x: cx + hw, y: yS - 14, width: wx1 - (cx + hw), height: 14, fill: MEMS_COL.purp, 'fill-opacity': 0.72, stroke: MEMS_COL.purp, 'stroke-width': 1 }, g);
  T(g, '掩膜（光刻胶 / SiO₂）', { x: wx0 + 6, y: yS - 19, size: 13.5, fill: MEMS_COL.purp, weight: 600 });

  const groove = mk('path', { d: '', fill: '#16211e' }, g);
  const edge = mk('path', { d: '', fill: 'none', stroke: MEMS_COL.hi, 'stroke-width': 2.4, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, g);
  const wlPoly = mk('path', { d: '', fill: 'none', stroke: MEMS_COL.good, 'stroke-width': 3.4, opacity: 0, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, g);
  const wrPoly = mk('path', { d: '', fill: 'none', stroke: MEMS_COL.good, 'stroke-width': 3.4, opacity: 0, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, g);
  const flPoly = mk('path', { d: '', fill: 'none', stroke: MEMS_COL.good, 'stroke-width': 3.4, opacity: 0, 'stroke-linecap': 'round' }, g);

  // Right-hand readouts
  const dTxt = T(g, '', { x: 408, y: 128, size: 22, fill: MEMS_COL.hi, weight: 700 });
  const arTxt = T(g, '', { x: 408, y: 158, size: 18, fill: MEMS_COL.elec, weight: 700 });
  const scTxt = T(g, '', { x: 408, y: 186, size: 18, fill: MEMS_COL.good, weight: 700 });
  const nTxt = T(g, '', { x: 408, y: 214, size: 18, fill: MEMS_COL.chalk, weight: 700 });
  const ph1 = T(g, '① SF₆ 刻蚀', { x: 408, y: 262, size: 18, fill: MEMS_COL.dim, weight: 700 });
  const ph2 = T(g, '② C₄F₈ 钝化', { x: 408, y: 290, size: 18, fill: MEMS_COL.dim, weight: 700 });
  const ph3 = T(g, '③ 离子清底', { x: 408, y: 318, size: 18, fill: MEMS_COL.dim, weight: 700 });
  T(g, '每循环：刻蚀 → 钝化 → 清底', { x: 408, y: 350, size: 13.5, fill: MEMS_COL.dim, weight: 600 });

  // Two sliders, side by side
  const sC0 = 24, sC1 = 330, sP0 = 360, sP1 = 666, sy = 391;
  T(g, '循环次数 n', { x: sC0, y: 374, size: 15, fill: MEMS_COL.dim, weight: 600 });
  const valC = T(g, '', { x: sC1, y: 374, size: 18, fill: MEMS_COL.hi, weight: 700, anchor: 'end' });
  T(g, '钝化时间 p', { x: sP0, y: 374, size: 15, fill: MEMS_COL.dim, weight: 600 });
  const valP = T(g, '', { x: sP1, y: 374, size: 18, fill: MEMS_COL.good, weight: 700, anchor: 'end' });
  mk('line', { x1: sC0, y1: sy, x2: sC1, y2: sy, stroke: MEMS_COL.dim, 'stroke-opacity': 0.35, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  mk('line', { x1: sP0, y1: sy, x2: sP1, y2: sy, stroke: MEMS_COL.dim, 'stroke-opacity': 0.35, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const fillC = mk('line', { x1: sC0, y1: sy, x2: sC0, y2: sy, stroke: MEMS_COL.hi, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const fillP = mk('line', { x1: sP0, y1: sy, x2: sP0, y2: sy, stroke: MEMS_COL.good, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const knobC = mk('circle', { cx: sC0, cy: sy, r: 11, fill: MEMS_COL.hi, stroke: COL.board, 'stroke-width': 3 }, g);
  const knobP = mk('circle', { cx: sP0, cy: sy, r: 11, fill: MEMS_COL.good, stroke: COL.board, 'stroke-width': 3 }, g);
  T(g, '0', { x: sC0, y: 420, size: 13, fill: MEMS_COL.dim, anchor: 'start' });
  T(g, '12 循环', { x: sC1, y: 420, size: 13, fill: MEMS_COL.dim, anchor: 'end' });
  T(g, '0.5 s', { x: sP0, y: 420, size: 13, fill: MEMS_COL.dim, anchor: 'start' });
  T(g, '3.0 s', { x: sP1, y: 420, size: 13, fill: MEMS_COL.dim, anchor: 'end' });
  T(g, '拖动滑块，或按 ← → 调循环次数 / ↑ ↓ 调钝化时间 · 简化教学模型', { x: w * 0.5, y: 454, size: 14, fill: MEMS_COL.dim, anchor: 'middle' });
  const hitC = mk('circle', { cx: sC0, cy: sy, r: 24, fill: 'transparent', class: 'mems-knob-hit' }, g);
  const hitP = mk('circle', { cx: sP0, cy: sy, r: 24, fill: 'transparent', class: 'mems-knob-hit' }, g);

  let curC = 0, curP = pDef, lastKey = '', liveCb = null;

  function depthsFor(p) {
    const v0 = 2.4 - 0.5 * (p - 0.5);
    const arr = [0];
    for (let i = 0; i < cMax; i++) {
      const ar = arr[i] / wUm;
      arr.push(arr[i] + v0 / (1 + 0.11 * ar));
    }
    return arr;
  }
  function scallopNm(p) { return 950 * Math.exp(-0.9 * (p - 0.5)); }

  function redraw() {
    const key = curC.toFixed(1) + '|' + curP.toFixed(2);
    if (key === lastKey) return;
    lastKey = key;

    const arr = depthsFor(curP);
    const full = Math.floor(curC + 1e-9);
    const frac = Math.max(0, curC - full);
    const etchF = frac > 0 ? Math.min(1, frac / 0.55) : 0;
    let dNow;
    if (frac > 0 && frac < 0.55) dNow = arr[full] + (arr[full + 1] - arr[full]) * etchF;
    else if (frac > 0) dNow = arr[full + 1];
    else dNow = arr[full];
    const ampPx = Math.min(14, scallopNm(curP) / 1000 * SC * 1.5);

    function wall(side) {
      const pts = [[cx + side * hw, yS]];
      for (let i = 0; i < full; i++) {
        for (let k = 1; k <= 6; k++) {
          const uu = k / 6;
          const dep = arr[i] + (arr[i + 1] - arr[i]) * uu;
          pts.push([cx + side * (hw + ampPx * Math.sin(Math.PI * uu)), yS + dep * SC]);
        }
      }
      if (frac > 0) {
        for (let k = 1; k <= 6; k++) {
          const uu = etchF * k / 6;
          if (uu <= 0) continue;
          const dep = arr[full] + (arr[full + 1] - arr[full]) * uu;
          pts.push([cx + side * (hw + ampPx * Math.sin(Math.PI * uu)), yS + dep * SC]);
        }
      }
      return pts;
    }
    const toStr = pts => pts.map(([px, py], i) => `${i ? 'L' : 'M'}${px.toFixed(1)} ${py.toFixed(1)}`).join(' ');
    const lineStr = pts => pts.map(([px, py]) => `L${px.toFixed(1)} ${py.toFixed(1)}`).join(' ');
    const R = wall(1), Lw = wall(-1);

    if (dNow <= 0.01) {
      groove.setAttribute('d', '');
      edge.setAttribute('d', '');
    } else {
      groove.setAttribute('d', toStr(R) + ' ' + lineStr(Lw.slice().reverse()) + ' Z');
      edge.setAttribute('d', toStr(R) + ' ' + lineStr(Lw.slice().reverse()));
    }

    let wallOp = 0, floorOp = 0;
    if (frac >= 0.55 && frac < 0.80) {
      const tt = (frac - 0.55) / 0.25;
      wallOp = Math.min(1, 0.2 + tt);
      floorOp = wallOp;
    } else if (frac >= 0.80) {
      wallOp = 0.95;
      floorOp = 0;
    }
    if (dNow > 0.01 && wallOp > 0) {
      wrPoly.setAttribute('d', toStr(R));
      wlPoly.setAttribute('d', toStr(Lw));
      wrPoly.setAttribute('opacity', wallOp.toFixed(2));
      wlPoly.setAttribute('opacity', wallOp.toFixed(2));
    } else {
      wrPoly.setAttribute('d', '');
      wlPoly.setAttribute('d', '');
      wrPoly.setAttribute('opacity', '0');
      wlPoly.setAttribute('opacity', '0');
    }
    if (dNow > 0.01 && floorOp > 0 && frac >= 0.55 && frac < 0.80) {
      const rl = R[R.length - 1], ll = Lw[Lw.length - 1];
      flPoly.setAttribute('d', `M${rl[0].toFixed(1)} ${rl[1].toFixed(1)} L${ll[0].toFixed(1)} ${ll[1].toFixed(1)}`);
      flPoly.setAttribute('opacity', floorOp.toFixed(2));
    } else {
      flPoly.setAttribute('d', '');
      flPoly.setAttribute('opacity', '0');
    }

    dTxt.textContent = `d = ${dNow.toFixed(1)} μm`;
    arTxt.textContent = `深宽比 AR = ${(dNow / wUm).toFixed(2)}`;
    scTxt.textContent = `扇贝纹 ≈ ${Math.round(scallopNm(curP))} nm`;
    nTxt.textContent = `循环 ${curC.toFixed(1)} / ${cMax}`;
    const act = frac > 0 && frac < 0.55 ? 0 : (frac >= 0.55 && frac < 0.80 ? 1 : (frac >= 0.80 ? 2 : -1));
    ph1.setAttribute('fill', act === 0 ? MEMS_COL.hi : MEMS_COL.dim);
    ph2.setAttribute('fill', act === 1 ? MEMS_COL.good : MEMS_COL.dim);
    ph3.setAttribute('fill', act === 2 ? MEMS_COL.elec : MEMS_COL.dim);

    const kc = sC0 + (curC / cMax) * (sC1 - sC0);
    fillC.setAttribute('x2', kc.toFixed(1));
    knobC.setAttribute('cx', kc.toFixed(1));
    hitC.setAttribute('cx', kc.toFixed(1));
    const kp = sP0 + ((curP - 0.5) / 2.5) * (sP1 - sP0);
    fillP.setAttribute('x2', kp.toFixed(1));
    knobP.setAttribute('cx', kp.toFixed(1));
    hitP.setAttribute('cx', kp.toFixed(1));
    valC.textContent = `${curC.toFixed(1)} 循环`;
    valP.textContent = `${curP.toFixed(2)} s`;
  }

  function setCycles(v) {
    const q = Math.round(Math.max(0, Math.min(cMax, v)) * 10) / 10;
    curC = q;
    redraw();
    return q;
  }
  function setPassiv(v) {
    const hh = Math.round(Math.max(0.5, Math.min(3.0, v)) * 20);
    curP = hh / 20;
    redraw();
    return curP;
  }

  function bindHit(hitEl, kind) {
    let dragging = false;
    function updateFromClient(clientX, clientY) {
      const svg = g.ownerSVGElement;
      if (!svg) return;
      const pSvg = memsClientToSvg(svg, clientX, clientY);
      const localX = pSvg.x - x;
      if (kind === 'c') setCycles(((localX - sC0) / (sC1 - sC0)) * cMax);
      else setPassiv(0.5 + ((localX - sP0) / (sP1 - sP0)) * 2.5);
      if (liveCb) liveCb(curC, curP);
    }
    hitEl.addEventListener('pointerdown', e => {
      if (!liveCb) return;
      dragging = true;
      hitEl.parentNode.appendChild(hitEl);
      hitEl.setPointerCapture(e.pointerId);
      updateFromClient(e.clientX, e.clientY);
    });
    hitEl.addEventListener('pointermove', e => { if (dragging && liveCb) updateFromClient(e.clientX, e.clientY); });
    const endDrag = () => { dragging = false; };
    hitEl.addEventListener('pointerup', endDrag);
    hitEl.addEventListener('pointercancel', endDrag);
  }
  bindHit(hitC, 'c');
  bindHit(hitP, 'p');

  function live(cb) {
    liveCb = cb;
    if (cb) { hitC.classList.add('live'); hitP.classList.add('live'); }
    else { hitC.classList.remove('live'); hitP.classList.remove('live'); }
  }

  redraw();
  return { g, hitEl: hitC, hitP, setCycles, setPassiv, live, getCycles: () => curC, getPassiv: () => curP, cMax, wUm };
}

// Component 13: reusable process cross-section stepper (ch10 SCREAM flow, ch11 lithography flow).
// steps: [{ label, note }] ; draw(g, index, area) is the chapter's cross-section renderer for one step.
// The rail of numbered nodes is clickable / draggable (pointer events only while .live(cb) is set);
// keyboard stepping is handled by the chapter's quiz. setStep(v) snaps to an integer step.
function memsProcessStack(parent, {
  x = 75, y = 170, w = 690, h = 470,
  steps = [], draw, accent = MEMS_COL.hi,
} = {}) {
  const g = G(parent, { x, y });
  mk('rect', { x: 0, y: 0, width: w, height: h, rx: 14, fill: '#243530', stroke: MEMS_COL.dim, 'stroke-opacity': 0.55, 'stroke-width': 2 }, g);
  const n = steps.length;
  const railX0 = 38, railX1 = w - 38, railY = 34;
  const xs = i => railX0 + (n > 1 ? (railX1 - railX0) * i / (n - 1) : 0);
  mk('line', { x1: railX0, y1: railY, x2: railX1, y2: railY, stroke: MEMS_COL.dim, 'stroke-opacity': 0.35, 'stroke-width': 4, 'stroke-linecap': 'round' }, g);
  const fillLine = mk('line', { x1: railX0, y1: railY, x2: railX0, y2: railY, stroke: accent, 'stroke-width': 4, 'stroke-linecap': 'round' }, g);
  const nodeC = [], nodeT = [];
  for (let i = 0; i < n; i++) {
    nodeC.push(mk('circle', { cx: xs(i), cy: railY, r: 14, fill: '#243530', stroke: MEMS_COL.dim, 'stroke-width': 1.8 }, g));
    nodeT.push(T(g, String(i + 1), { x: xs(i), y: railY + 5, size: 15, fill: MEMS_COL.dim, weight: 700, anchor: 'middle' }));
  }
  const titleT = T(g, '', { x: 24, y: 84, size: 22, fill: accent, weight: 700 });
  const noteT = T(g, '', { x: 24, y: 110, size: 15.5, fill: MEMS_COL.chalk, weight: 500 });
  const drawG = mk('g', {}, g);
  const A = { x: 24, y: 124, w: w - 48, h: h - 174 };
  T(g, '按 ← → 或拖动上方圆点 · 逐步查看工艺剖面', { x: w / 2, y: h - 14, size: 13, fill: MEMS_COL.dim, anchor: 'middle' });
  const hitEl = mk('rect', { x: 20, y: 14, width: w - 40, height: 44, fill: 'transparent', class: 'mems-knob-hit' }, g);

  let cur = -1, liveCb = null;
  function redraw() {
    fillLine.setAttribute('x2', xs(cur).toFixed(1));
    for (let i = 0; i < n; i++) {
      const done = i < cur, on = i === cur;
      nodeC[i].setAttribute('fill', on || done ? accent : '#243530');
      nodeC[i].setAttribute('stroke', on ? MEMS_COL.chalk : (done ? accent : MEMS_COL.dim));
      nodeC[i].setAttribute('stroke-width', on ? 2.6 : 1.8);
      nodeT[i].setAttribute('fill', on || done ? COL.board : MEMS_COL.dim);
    }
    titleT.textContent = `步骤 ${cur + 1} / ${n} · ${steps[cur].label}`;
    noteT.textContent = steps[cur].note;
    while (drawG.firstChild) drawG.removeChild(drawG.firstChild);
    draw(drawG, cur, A);
  }
  function setStep(v) {
    const q = Math.max(0, Math.min(n - 1, Math.round(v)));
    if (q === cur) return q;
    cur = q;
    redraw();
    return q;
  }
  let dragging = false;
  function updateFromClient(clientX, clientY) {
    const svg = g.ownerSVGElement;
    if (!svg) return;
    const pSvg = memsClientToSvg(svg, clientX, clientY);
    const localX = pSvg.x - x;
    setStep(((localX - railX0) / (railX1 - railX0)) * (n - 1));
    if (liveCb) liveCb(cur);
  }
  hitEl.addEventListener('pointerdown', e => {
    if (!liveCb) return;
    dragging = true;
    hitEl.parentNode.appendChild(hitEl);
    hitEl.setPointerCapture(e.pointerId);
    updateFromClient(e.clientX, e.clientY);
  });
  hitEl.addEventListener('pointermove', e => { if (dragging && liveCb) updateFromClient(e.clientX, e.clientY); });
  const endDrag = () => { dragging = false; };
  hitEl.addEventListener('pointerup', endDrag);
  hitEl.addEventListener('pointercancel', endDrag);
  function live(cb) {
    liveCb = cb;
    if (cb) hitEl.classList.add('live');
    else hitEl.classList.remove('live');
  }
  setStep(0);
  return { g, hitEl, setStep, live, getStep: () => cur };
}

// Component 14: thermal oxidation explorer (ch11).
// Simplified Deal-Grove for (100) Si: x^2 + A x = B t, with 1000 C typical wet/dry constants and an
// Arrhenius-like 2^((T-1000)/85) temperature factor (teaching model, tau ignored).
// Adjustable time t (0..240 min, quantised 1 min) and temperature T (900..1200 C, quantised 5 C).
// Cross-section shows 0.44 x below the original surface + 0.56 x above it; the plot shows wet (solid) and dry (dashed).
function memsThermalOxideExplorer(parent, {
  x = 75, y = 170, w = 690, h = 470,
  tMax = 240, tempMin = 900, tempMax = 1200, tDef = 30, tempDef = 1000,
} = {}) {
  const g = G(parent, { x, y });
  mk('rect', { x: 0, y: 0, width: w, height: h, rx: 14, fill: '#243530', stroke: MEMS_COL.dim, 'stroke-opacity': 0.55, 'stroke-width': 2 }, g);

  T(g, '热氧化 Deal-Grove 模型 · 湿氧（H₂O）实线，干氧（O₂）虚线 · 教学示意', { x: 24, y: 27, size: 16, fill: MEMS_COL.dim, weight: 600 });
  T(g, 'x₀² + A·x₀ = B·t → 薄层：线性（表面反应）→ 厚层：抛物线（扩散控制）', { x: 24, y: 51, size: 14, fill: MEMS_COL.hi, weight: 600 });

  const SI_OX = { wet: { B: 0.287, A: 0.563 }, dry: { B: 0.0117, A: 0.165 } }; // um^2/hr, um at 1000 C
  const XMAX = 2.4;
  function thick(T, tm, kind) {
    const f = Math.pow(2, (T - 1000) / 85);
    const Bt = SI_OX[kind].B * f * (tm / 60);
    const A = SI_OX[kind].A;
    return (-A + Math.sqrt(A * A + 4 * Bt)) / 2;
  }

  // ---- cross-section (left) ----
  const cx0 = 64, cw = 248, ySurf = 196, cBottom = 302, SC2 = 80; // px per um
  const siRect = mk('rect', { x: cx0, y: ySurf, width: cw, height: cBottom - ySurf, fill: MEMS_COL.elec, 'fill-opacity': 0.28, stroke: MEMS_COL.elec, 'stroke-width': 1.8 }, g);
  const oxRect = mk('rect', { x: cx0, y: ySurf, width: cw, height: 0, fill: MEMS_COL.good, 'fill-opacity': 0.52, stroke: MEMS_COL.good, 'stroke-width': 1.8 }, g);
  mk('line', { x1: 52, y1: ySurf, x2: 324, y2: ySurf, stroke: MEMS_COL.dim, 'stroke-width': 1.5, 'stroke-dasharray': '5 4' }, g);
  T(g, '原始 Si 表面', { x: 324, y: ySurf - 6, size: 12, fill: MEMS_COL.dim, anchor: 'end', weight: 600 });
  T(g, 'Si 衬底', { x: 72, y: 296, size: 14, fill: MEMS_COL.elec, weight: 600 });
  const oxLab = mk('text', { transform: 'translate(72 200)', 'font-size': 14, fill: MEMS_COL.chalk, 'font-weight': 700, opacity: '0' }, g);
  oxLab.textContent = 'SiO₂';

  // ---- thickness vs time plot (right) ----
  const px0 = 390, py0 = 86, pw = 274, ph = 150;
  const pxx = tm => px0 + (tm / tMax) * pw;
  const pxy = xv => py0 + ph - Math.min(XMAX, xv) / XMAX * ph;
  [0, 0.8, 1.6, 2.4].forEach(v => {
    mk('line', { x1: px0, y1: pxy(v), x2: px0 + pw, y2: pxy(v), stroke: MEMS_COL.dim, 'stroke-opacity': 0.16, 'stroke-width': 1.2 }, g);
    T(g, String(v), { x: px0 - 7, y: pxy(v) + 4, size: 12, fill: MEMS_COL.dim, anchor: 'end' });
  });
  [0, 60, 120, 180, 240].forEach(v => {
    mk('line', { x1: pxx(v), y1: py0, x2: pxx(v), y2: py0 + ph, stroke: MEMS_COL.dim, 'stroke-opacity': 0.14, 'stroke-width': 1.2 }, g);
    T(g, String(v), { x: pxx(v), y: py0 + ph + 20, size: 12, fill: MEMS_COL.dim, anchor: 'middle' });
  });
  mk('path', { d: `M${px0} ${py0} V${py0 + ph} H${px0 + pw}`, stroke: MEMS_COL.chalk, 'stroke-width': 2, fill: 'none' }, g);
  T(g, 'x_ox (μm)', { x: px0, y: py0 - 8, size: 13, fill: MEMS_COL.chalk, weight: 600 });
  T(g, 't (min)', { x: px0 + pw, y: py0 + ph + 38, size: 13, fill: MEMS_COL.dim, anchor: 'end' });
  T(g, '实线：湿氧 · 虚线：干氧', { x: px0 + 6, y: py0 + 16, size: 12.5, fill: MEMS_COL.dim });
  const dryCurve = mk('path', { d: '', fill: 'none', stroke: MEMS_COL.elec, 'stroke-width': 2, 'stroke-dasharray': '5 4' }, g);
  const wetCurve = mk('path', { d: '', fill: 'none', stroke: MEMS_COL.hi, 'stroke-width': 2.8 }, g);
  const guide = mk('line', { x1: px0, y1: py0 + ph, x2: px0, y2: py0 + ph, stroke: MEMS_COL.hi, 'stroke-width': 1.4, 'stroke-dasharray': '3 4', opacity: 0.5 }, g);
  const dryDot = mk('circle', { cx: px0, cy: py0 + ph, r: 4, fill: MEMS_COL.elec, stroke: COL.board, 'stroke-width': 1.5 }, g);
  const wetDot = mk('circle', { cx: px0, cy: py0 + ph, r: 6, fill: MEMS_COL.hi, stroke: COL.board, 'stroke-width': 2 }, g);

  // ---- readouts ----
  const rX = T(g, '', { x: 24, y: 338, size: 23, fill: MEMS_COL.hi, weight: 700 });
  const rT = T(g, '', { x: 666, y: 338, size: 16, fill: MEMS_COL.dim, anchor: 'end', weight: 600 });
  const rSi = T(g, '', { x: 24, y: 368, size: 16, fill: MEMS_COL.elec, weight: 700 });
  const rUp = T(g, '', { x: 330, y: 368, size: 16, fill: MEMS_COL.good, weight: 700 });

  // ---- sliders ----
  const sT0 = 24, sT1 = 330, sTemp0 = 360, sTemp1 = 666, sy = 406;
  T(g, '氧化时间 t', { x: sT0, y: 392, size: 15, fill: MEMS_COL.dim, weight: 600 });
  const valT = T(g, '', { x: sT1, y: 392, size: 18, fill: MEMS_COL.hi, weight: 700, anchor: 'end' });
  T(g, '温度 T', { x: sTemp0, y: 392, size: 15, fill: MEMS_COL.dim, weight: 600 });
  const valTemp = T(g, '', { x: sTemp1, y: 392, size: 18, fill: MEMS_COL.mech, weight: 700, anchor: 'end' });
  mk('line', { x1: sT0, y1: sy, x2: sT1, y2: sy, stroke: MEMS_COL.dim, 'stroke-opacity': 0.35, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  mk('line', { x1: sTemp0, y1: sy, x2: sTemp1, y2: sy, stroke: MEMS_COL.dim, 'stroke-opacity': 0.35, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const fillT = mk('line', { x1: sT0, y1: sy, x2: sT0, y2: sy, stroke: MEMS_COL.hi, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const fillTemp = mk('line', { x1: sTemp0, y1: sy, x2: sTemp0, y2: sy, stroke: MEMS_COL.mech, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const knobT = mk('circle', { cx: sT0, cy: sy, r: 11, fill: MEMS_COL.hi, stroke: COL.board, 'stroke-width': 3 }, g);
  const knobTemp = mk('circle', { cx: sTemp0, cy: sy, r: 11, fill: MEMS_COL.mech, stroke: COL.board, 'stroke-width': 3 }, g);
  T(g, '0', { x: sT0, y: 434, size: 13, fill: MEMS_COL.dim, anchor: 'start' });
  T(g, '240 min', { x: sT1, y: 434, size: 13, fill: MEMS_COL.dim, anchor: 'end' });
  T(g, '900 °C', { x: sTemp0, y: 434, size: 13, fill: MEMS_COL.dim, anchor: 'start' });
  T(g, '1200 °C', { x: sTemp1, y: 434, size: 13, fill: MEMS_COL.dim, anchor: 'end' });
  T(g, 'Deal-Grove 教学模型：(100) Si，1000°C 典型 B、A；温度按 2^((T−1000)/85) 近似，忽略 τ', { x: w * 0.5, y: 458, size: 12.5, fill: MEMS_COL.dim, anchor: 'middle' });
  const hitT = mk('circle', { cx: sT0, cy: sy, r: 24, fill: 'transparent', class: 'mems-knob-hit' }, g);
  const hitTemp = mk('circle', { cx: sTemp0, cy: sy, r: 24, fill: 'transparent', class: 'mems-knob-hit' }, g);

  let curT = tDef, curTemp = tempDef, lastKey = '', liveCb = null;
  const f1 = v => (Math.round(v * 100) / 100).toFixed(2);

  function redraw() {
    const key = curT + '|' + curTemp;
    if (key === lastKey) return;
    lastKey = key;
    const xWet = thick(curTemp, curT, 'wet');
    const xDry = thick(curTemp, curT, 'dry');

    // cross-section
    const xpx = xWet * SC2;
    const yTop = ySurf - 0.56 * xpx, yInt = ySurf + 0.44 * xpx;
    oxRect.setAttribute('y', yTop.toFixed(1));
    oxRect.setAttribute('height', (yInt - yTop).toFixed(1));
    siRect.setAttribute('y', yInt.toFixed(1));
    siRect.setAttribute('height', (cBottom - yInt).toFixed(1));
    if (xWet > 0.12) {
      oxLab.setAttribute('opacity', '1');
      oxLab.setAttribute('transform', `translate(72 ${((yTop + yInt) / 2 + 5).toFixed(1)})`);
    } else {
      oxLab.setAttribute('opacity', '0');
    }

    // curves at this temperature
    function curveStr(kind) {
      const pts = [];
      for (let i = 0; i <= 60; i++) {
        const tm = (i / 60) * tMax;
        pts.push(`${i ? 'L' : 'M'}${pxx(tm).toFixed(1)} ${pxy(thick(curTemp, tm, kind)).toFixed(1)}`);
      }
      return pts.join(' ');
    }
    wetCurve.setAttribute('d', curveStr('wet'));
    dryCurve.setAttribute('d', curveStr('dry'));
    const dx = pxx(curT);
    guide.setAttribute('x1', dx.toFixed(1));
    guide.setAttribute('x2', dx.toFixed(1));
    guide.setAttribute('y1', pxy(xWet).toFixed(1));
    wetDot.setAttribute('cx', dx.toFixed(1));
    wetDot.setAttribute('cy', pxy(xWet).toFixed(1));
    dryDot.setAttribute('cx', dx.toFixed(1));
    dryDot.setAttribute('cy', pxy(xDry).toFixed(1));

    rX.textContent = `x_ox = ${xWet.toFixed(3)} μm`;
    rT.textContent = `T = ${curTemp} °C · t = ${curT} min`;
    rSi.textContent = `Si 消耗 0.44 x_ox = ${(0.44 * xWet).toFixed(3)} μm`;
    rUp.textContent = `隆起 0.56 x_ox = ${(0.56 * xWet).toFixed(3)} μm`;

    const kt = sT0 + (curT / tMax) * (sT1 - sT0);
    fillT.setAttribute('x2', kt.toFixed(1));
    knobT.setAttribute('cx', kt.toFixed(1));
    hitT.setAttribute('cx', kt.toFixed(1));
    const kT = sTemp0 + ((curTemp - tempMin) / (tempMax - tempMin)) * (sTemp1 - sTemp0);
    fillTemp.setAttribute('x2', kT.toFixed(1));
    knobTemp.setAttribute('cx', kT.toFixed(1));
    hitTemp.setAttribute('cx', kT.toFixed(1));
    valT.textContent = `${curT} min`;
    valTemp.textContent = `${curTemp} °C`;
  }

  function setTime(tm) {
    const q = Math.round(Math.max(0, Math.min(tMax, tm)));
    curT = q;
    redraw();
    return q;
  }
  function setTemp(tv) {
    const q = Math.round(Math.max(tempMin, Math.min(tempMax, tv)) / 5) * 5;
    curTemp = q;
    redraw();
    return q;
  }

  function bindHit(hitEl, kind) {
    let dragging = false;
    function updateFromClient(clientX, clientY) {
      const svg = g.ownerSVGElement;
      if (!svg) return;
      const pSvg = memsClientToSvg(svg, clientX, clientY);
      const localX = pSvg.x - x;
      if (kind === 't') setTime(((localX - sT0) / (sT1 - sT0)) * tMax);
      else setTemp(tempMin + ((localX - sTemp0) / (sTemp1 - sTemp0)) * (tempMax - tempMin));
      if (liveCb) liveCb(curT, curTemp);
    }
    hitEl.addEventListener('pointerdown', e => {
      if (!liveCb) return;
      dragging = true;
      hitEl.parentNode.appendChild(hitEl);
      hitEl.setPointerCapture(e.pointerId);
      updateFromClient(e.clientX, e.clientY);
    });
    hitEl.addEventListener('pointermove', e => { if (dragging && liveCb) updateFromClient(e.clientX, e.clientY); });
    const endDrag = () => { dragging = false; };
    hitEl.addEventListener('pointerup', endDrag);
    hitEl.addEventListener('pointercancel', endDrag);
  }
  bindHit(hitT, 't');
  bindHit(hitTemp, 'T');

  function live(cb) {
    liveCb = cb;
    if (cb) { hitT.classList.add('live'); hitTemp.classList.add('live'); }
    else { hitT.classList.remove('live'); hitTemp.classList.remove('live'); }
  }

  redraw();
  return {
    g, hitEl: hitT, hitTemp, setTime, setTemp, live, getTime: () => curT, getTemp: () => curTemp,
    getOxide: () => thick(curTemp, curT, 'wet'), tMax, tempMin, tempMax,
  };
}

// Component 15: piezoresistive Wheatstone bridge explorer (ch14).
// Adjustable longitudinal strain s (-0.20..+0.20 %, quantised 0.01 %) and bridge config (1: quarter, 2: half, 4: full).
// Uses p-Si <110> G = 120.6, Vdd = 5.0 V. Shows diamond Wheatstone bridge on the left and linear Vout/Vdd curve on the right.
function memsPiezoResistBridge(parent, {
  x = 75, y = 170, w = 690, h = 470,
  Gval = 120.6, Vdd = 5.0, sMin = -0.20, sMax = 0.20, sDef = 0.05, modeDef = 4,
} = {}) {
  const g = G(parent, { x, y });
  mk('rect', { x: 0, y: 0, width: w, height: h, rx: 14, fill: '#243530', stroke: MEMS_COL.dim, 'stroke-opacity': 0.55, 'stroke-width': 2 }, g);

  T(g, '压阻惠斯通电桥仿真 · p-Si <110> (G = 120.6, Vdd = 5.0 V)', { x: 24, y: 27, size: 16, fill: MEMS_COL.dim, weight: 600 });
  T(g, 'ΔR/R = G·s = π·σ → 全桥四臂对称反号，输出为 1/4 桥的 4 倍且抵消温漂', { x: 24, y: 51, size: 14, fill: MEMS_COL.hi, weight: 600 });

  // ---- Wheatstone diamond schematic (left) ----
  const bx = 188, by = 186, br = 76;
  const top = [bx, by - br], bot = [bx, by + br], lft = [bx - br, by], rgt = [bx + br, by];
  mk('line', { x1: top[0], y1: top[1] - 18, x2: top[0], y2: top[1], stroke: MEMS_COL.mech, 'stroke-width': 2.2 }, g);
  mk('line', { x1: bot[0], y1: bot[1], x2: bot[0], y2: bot[1] + 18, stroke: MEMS_COL.dim, 'stroke-width': 2.2 }, g);
  mk('line', { x1: bot[0] - 14, y1: bot[1] + 18, x2: bot[0] + 14, y2: bot[1] + 18, stroke: MEMS_COL.dim, 'stroke-width': 2.2 }, g);
  T(g, 'Vdd', { x: top[0], y: top[1] - 24, size: 14, fill: MEMS_COL.mech, weight: 700, anchor: 'middle' });
  T(g, 'GND', { x: bot[0], y: bot[1] + 34, size: 13, fill: MEMS_COL.dim, weight: 600, anchor: 'middle' });

  const arms = [
    { p1: top, p2: lft, lx: bx - 78, ly: by - 48, anchor: 'end', name: 'R1' },
    { p1: lft, p2: bot, lx: bx - 78, ly: by + 56, anchor: 'end', name: 'R2' },
    { p1: top, p2: rgt, lx: bx + 78, ly: by - 48, anchor: 'start', name: 'R3' },
    { p1: rgt, p2: bot, lx: bx + 78, ly: by + 56, anchor: 'start', name: 'R4' },
  ];
  const armLines = [], armBoxes = [], armLabels = [];
  arms.forEach(a => {
    const ln = mk('line', { x1: a.p1[0], y1: a.p1[1], x2: a.p2[0], y2: a.p2[1], stroke: MEMS_COL.dim, 'stroke-width': 2.6 }, g);
    const mx = (a.p1[0] + a.p2[0]) / 2, my = (a.p1[1] + a.p2[1]) / 2;
    const ang = Math.atan2(a.p2[1] - a.p1[1], a.p2[0] - a.p1[0]) * 180 / Math.PI;
    const box = mk('rect', { x: -20, y: -9, width: 40, height: 18, rx: 4, fill: '#1d2b27', stroke: MEMS_COL.dim, 'stroke-width': 2, transform: `translate(${mx.toFixed(1)} ${my.toFixed(1)}) rotate(${ang.toFixed(1)})` }, g);
    const lb = T(g, a.name, { x: a.lx, y: a.ly, size: 14, fill: MEMS_COL.chalk, weight: 700, anchor: a.anchor });
    armLines.push(ln); armBoxes.push(box); armLabels.push(lb);
  });
  // Output ΔV bridge across center
  mk('line', { x1: lft[0], y1: lft[1], x2: bx - 24, y2: by, stroke: MEMS_COL.hi, 'stroke-width': 2, 'stroke-dasharray': '4 3' }, g);
  mk('line', { x1: bx + 24, y1: by, x2: rgt[0], y2: rgt[1], stroke: MEMS_COL.hi, 'stroke-width': 2, 'stroke-dasharray': '4 3' }, g);
  mk('circle', { cx: bx, cy: by, r: 22, fill: '#1d2b27', stroke: MEMS_COL.hi, 'stroke-width': 2 }, g);
  T(g, 'ΔV', { x: bx, y: by + 6, size: 16, fill: MEMS_COL.hi, weight: 700, anchor: 'middle' });
  [top, bot, lft, rgt].forEach(([cx, cy]) => mk('circle', { cx, cy, r: 4, fill: MEMS_COL.chalk }, g));

  // ---- Vout vs strain plot (right) ----
  const px0 = 384, py0 = 88, pw = 278, ph = 166;
  const vMax = 1.5; // V
  const pxx = s => px0 + ((s - sMin) / (sMax - sMin)) * pw;
  const pxy = v => py0 + ph * 0.5 - (Math.max(-vMax, Math.min(vMax, v)) / vMax) * (ph * 0.48);
  [-1.2, 0, 1.2].forEach(v => {
    mk('line', { x1: px0, y1: pxy(v), x2: px0 + pw, y2: pxy(v), stroke: MEMS_COL.dim, 'stroke-opacity': v === 0 ? 0.35 : 0.14, 'stroke-width': 1.2 }, g);
    T(g, v === 0 ? '0' : `${v > 0 ? '+' : ''}${v.toFixed(1)}`, { x: px0 - 7, y: pxy(v) + 4, size: 12, fill: MEMS_COL.dim, anchor: 'end' });
  });
  [-0.2, 0, 0.2].forEach(s => {
    mk('line', { x1: pxx(s), y1: py0, x2: pxx(s), y2: py0 + ph, stroke: MEMS_COL.dim, 'stroke-opacity': s === 0 ? 0.35 : 0.14, 'stroke-width': 1.2 }, g);
    T(g, `${s > 0 ? '+' : ''}${s.toFixed(1)}%`, { x: pxx(s), y: py0 + ph + 18, size: 12, fill: MEMS_COL.dim, anchor: 'middle' });
  });
  mk('rect', { x: px0, y: py0, width: pw, height: ph, fill: 'none', stroke: MEMS_COL.chalk, 'stroke-opacity': 0.55, 'stroke-width': 1.6 }, g);
  T(g, 'ΔV (V)', { x: px0, y: py0 - 8, size: 13, fill: MEMS_COL.chalk, weight: 600 });
  T(g, '纵向应变 s', { x: px0 + pw, y: py0 + ph + 36, size: 13, fill: MEMS_COL.dim, anchor: 'end' });

  const calcV = (sPct, m) => {
    const dr = Gval * (sPct / 100);
    if (m === 1) return Vdd * (dr / (4 + 2 * dr));
    if (m === 2) return Vdd * (dr / 2);
    return Vdd * dr;
  };
  function linePath(m) {
    const pts = [];
    for (let i = 0; i <= 40; i++) {
      const s = sMin + (i / 40) * (sMax - sMin);
      pts.push(`${i ? 'L' : 'M'}${pxx(s).toFixed(1)} ${pxy(calcV(s, m)).toFixed(1)}`);
    }
    return pts.join(' ');
  }
  mk('path', { d: linePath(1), fill: 'none', stroke: MEMS_COL.elec, 'stroke-width': 1.6, 'stroke-dasharray': '4 4', 'stroke-opacity': 0.65 }, g);
  mk('path', { d: linePath(2), fill: 'none', stroke: MEMS_COL.good, 'stroke-width': 1.6, 'stroke-dasharray': '6 4', 'stroke-opacity': 0.65 }, g);
  mk('path', { d: linePath(4), fill: 'none', stroke: MEMS_COL.hi, 'stroke-width': 2.2, 'stroke-opacity': 0.7 }, g);
  const activeCurve = mk('path', { d: '', fill: 'none', stroke: MEMS_COL.hi, 'stroke-width': 3.4 }, g);
  const vGuide = mk('line', { x1: px0, y1: py0, x2: px0, y2: py0 + ph, stroke: MEMS_COL.hi, 'stroke-width': 1.3, 'stroke-dasharray': '3 4', opacity: 0.55 }, g);
  const vDot = mk('circle', { cx: px0, cy: py0 + ph * 0.5, r: 6.5, fill: MEMS_COL.hi, stroke: COL.board, 'stroke-width': 2 }, g);

  // ---- readouts ----
  const rMain = T(g, '', { x: 24, y: 334, size: 22, fill: MEMS_COL.hi, weight: 700 });
  const rMode = T(g, '', { x: 666, y: 334, size: 16, fill: MEMS_COL.good, anchor: 'end', weight: 700 });
  const rSub = T(g, '', { x: 24, y: 364, size: 15.5, fill: MEMS_COL.elec, weight: 600 });

  // ---- sliders ----
  const sX0 = 24, sX1 = 350, mX0 = 400, mX1 = 666, sy = 408;
  T(g, '施加应变 s', { x: sX0, y: 394, size: 15, fill: MEMS_COL.dim, weight: 600 });
  const valS = T(g, '', { x: sX1, y: 394, size: 18, fill: MEMS_COL.hi, weight: 700, anchor: 'end' });
  T(g, '电桥接法', { x: mX0, y: 394, size: 15, fill: MEMS_COL.dim, weight: 600 });
  const valM = T(g, '', { x: mX1, y: 394, size: 18, fill: MEMS_COL.good, weight: 700, anchor: 'end' });
  mk('line', { x1: sX0, y1: sy, x2: sX1, y2: sy, stroke: MEMS_COL.dim, 'stroke-opacity': 0.35, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  mk('line', { x1: mX0, y1: sy, x2: mX1, y2: sy, stroke: MEMS_COL.dim, 'stroke-opacity': 0.35, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const fillS = mk('line', { x1: (sX0 + sX1) / 2, y1: sy, x2: (sX0 + sX1) / 2, y2: sy, stroke: MEMS_COL.hi, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const knobS = mk('circle', { cx: sX0, cy: sy, r: 11, fill: MEMS_COL.hi, stroke: COL.board, 'stroke-width': 3 }, g);
  const mStops = [1, 2, 4];
  const mPos = idx => mX0 + (idx / 2) * (mX1 - mX0);
  mStops.forEach((mv, idx) => mk('circle', { cx: mPos(idx), cy: sy, r: 6, fill: MEMS_COL.dim, 'fill-opacity': 0.6 }, g));
  const knobM = mk('circle', { cx: mX1, cy: sy, r: 11, fill: MEMS_COL.good, stroke: COL.board, 'stroke-width': 3 }, g);
  T(g, '-0.20%', { x: sX0, y: 436, size: 13, fill: MEMS_COL.dim, anchor: 'start' });
  T(g, '+0.20%', { x: sX1, y: 436, size: 13, fill: MEMS_COL.dim, anchor: 'end' });
  T(g, '1/4 桥', { x: mPos(0), y: 436, size: 13, fill: MEMS_COL.dim, anchor: 'start' });
  T(g, '半桥', { x: mPos(1), y: 436, size: 13, fill: MEMS_COL.dim, anchor: 'middle' });
  T(g, '全桥', { x: mPos(2), y: 436, size: 13, fill: MEMS_COL.dim, anchor: 'end' });
  T(g, '按 ← → 调应变 s，↑ ↓ 切换 1/4 桥 / 半桥 / 全桥', { x: w * 0.5, y: 458, size: 12.5, fill: MEMS_COL.dim, anchor: 'middle' });
  const hitS = mk('circle', { cx: sX0, cy: sy, r: 24, fill: 'transparent', class: 'mems-knob-hit' }, g);
  const hitMode = mk('rect', { x: mX0 - 16, y: sy - 22, width: (mX1 - mX0) + 32, height: 44, fill: 'transparent', class: 'mems-knob-hit' }, g);

  let curS = sDef, curM = modeDef, lastKey = '', liveCb = null;

  function redraw() {
    const key = curS.toFixed(2) + '|' + curM;
    if (key === lastKey) return;
    lastKey = key;
    const drPct = Gval * curS; // %
    const vout = calcV(curS, curM);
    const vMv = vout * 1000;
    const modeNames = { 1: '1/4 桥（单臂）', 2: '半桥（双臂反号）', 4: '全桥（四臂对称）' };
    const modeCol = curM === 1 ? MEMS_COL.elec : (curM === 2 ? MEMS_COL.good : MEMS_COL.hi);
    // Active arms sign: R1(+ΔR if active), R2(-ΔR if half/full), R3(-ΔR if full), R4(+ΔR if full)
    const signs = curM === 1 ? [1, 0, 0, 0] : (curM === 2 ? [1, -1, 0, 0] : [1, -1, -1, 1]);
    signs.forEach((sg, idx) => {
      const col = sg === 0 ? MEMS_COL.dim : (sg * curS >= 0 ? MEMS_COL.mech : MEMS_COL.elec);
      armLines[idx].setAttribute('stroke', col);
      armBoxes[idx].setAttribute('stroke', col);
      armBoxes[idx].setAttribute('fill', sg === 0 ? '#1d2b27' : col);
      armBoxes[idx].setAttribute('fill-opacity', sg === 0 ? '1' : '0.26');
      const tag = sg === 0 ? `${arms[idx].name} (定)` : `${arms[idx].name}${sg > 0 ? '+ΔR' : '−ΔR'}`;
      armLabels[idx].textContent = tag;
      armLabels[idx].setAttribute('fill', sg === 0 ? MEMS_COL.dim : col);
    });

    activeCurve.setAttribute('d', linePath(curM));
    activeCurve.setAttribute('stroke', modeCol);
    const dx = pxx(curS), dy = pxy(vout);
    vGuide.setAttribute('x1', dx.toFixed(1)); vGuide.setAttribute('x2', dx.toFixed(1));
    vDot.setAttribute('cx', dx.toFixed(1)); vDot.setAttribute('cy', dy.toFixed(1));
    vDot.setAttribute('fill', modeCol);

    rMain.textContent = `ΔV = ${vMv >= 0 ? '+' : ''}${vMv.toFixed(1)} mV`;
    rMode.textContent = modeNames[curM];
    rMode.setAttribute('fill', modeCol);
    rSub.textContent = `单臂 ΔR/R = ${drPct >= 0 ? '+' : ''}${drPct.toFixed(2)}% · 灵敏度倍率 ×${curM}`;

    const mid = (sX0 + sX1) / 2;
    const ks = sX0 + ((curS - sMin) / (sMax - sMin)) * (sX1 - sX0);
    fillS.setAttribute('x1', Math.min(mid, ks).toFixed(1));
    fillS.setAttribute('x2', Math.max(mid, ks).toFixed(1));
    knobS.setAttribute('cx', ks.toFixed(1)); hitS.setAttribute('cx', ks.toFixed(1));
    valS.textContent = `${curS >= 0 ? '+' : ''}${curS.toFixed(2)}%`;

    const mIdx = mStops.indexOf(curM);
    knobM.setAttribute('cx', mPos(mIdx).toFixed(1));
    knobM.setAttribute('fill', modeCol);
    valM.textContent = curM === 1 ? '1/4 桥' : (curM === 2 ? '半桥' : '全桥');
    valM.setAttribute('fill', modeCol);
  }

  function setStrain(s) {
    const q = Math.round(Math.max(sMin, Math.min(sMax, s)) * 100) / 100;
    curS = q;
    redraw();
    return q;
  }
  function setBridge(m) {
    const q = m <= 1 ? 1 : (m <= 2 ? 2 : 4);
    curM = q;
    redraw();
    return q;
  }

  function bindHit(el, kind) {
    let dragging = false;
    function update(clientX, clientY) {
      const svg = g.ownerSVGElement;
      if (!svg) return;
      const pSvg = memsClientToSvg(svg, clientX, clientY);
      const lx = pSvg.x - x;
      if (kind === 's') setStrain(sMin + ((lx - sX0) / (sX1 - sX0)) * (sMax - sMin));
      else {
        const idx = Math.max(0, Math.min(2, Math.round(((lx - mX0) / (mX1 - mX0)) * 2)));
        setBridge(mStops[idx]);
      }
      if (liveCb) liveCb(curS, curM);
    }
    el.addEventListener('pointerdown', e => {
      if (!liveCb) return;
      dragging = true;
      el.parentNode.appendChild(el);
      el.setPointerCapture(e.pointerId);
      update(e.clientX, e.clientY);
    });
    el.addEventListener('pointermove', e => { if (dragging && liveCb) update(e.clientX, e.clientY); });
    const end = () => { dragging = false; };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  }
  bindHit(hitS, 's');
  bindHit(hitMode, 'm');

  function live(cb) {
    liveCb = cb;
    if (cb) { hitS.classList.add('live'); hitMode.classList.add('live'); }
    else { hitS.classList.remove('live'); hitMode.classList.remove('live'); }
  }

  redraw();
  return {
    g, hitEl: hitS, hitMode, setStrain, setBridge, live,
    getStrain: () => curS, getBridge: () => curM, getVoutMv: () => calcV(curS, curM) * 1000,
  };
}

// Component 16: cantilever beam surface stress & piezoresistor placement explorer (ch15).
// Uses l=200 um, t=10 um, w=20 um, E=130 GPa, G=50. Adjustable force F (0..200 uN, quantised 5) and
// piezoresistor position x/l (0.00..1.00, quantised 0.05). sigma(x) = 6 F (l - x) / (w t^2).
function memsBeamStressExplorer(parent, {
  x = 75, y = 170, w = 690, h = 470,
  fMax = 200, fDef = 100, posDef = 0.10,
} = {}) {
  const g = G(parent, { x, y });
  mk('rect', { x: 0, y: 0, width: w, height: h, rx: 14, fill: '#243530', stroke: MEMS_COL.dim, 'stroke-opacity': 0.55, 'stroke-width': 2 }, g);

  T(g, '悬臂梁表面应力分布与压阻位置仿真 · l = 200 μm, w = 20 μm, t = 10 μm', { x: 24, y: 27, size: 15.5, fill: MEMS_COL.dim, weight: 600 });
  T(g, 'σ(x) = 6F(l−x) / (wt²) → 固定端 (x/l = 0) 应力最大，自由端 (x/l = 1) 应力为零', { x: 24, y: 51, size: 14, fill: MEMS_COL.hi, weight: 600 });

  // ---- Cantilever drawing (top) ----
  const x0 = 92, y0 = 136, bLen = 280, bH = 26;
  mk('rect', { x: x0 - 20, y: y0 - 44, width: 20, height: 112, fill: MEMS_COL.dim, 'fill-opacity': 0.48, stroke: MEMS_COL.chalk, 'stroke-width': 2 }, g);
  for (let i = 0; i < 5; i++) mk('line', { x1: x0 - 20, y1: y0 - 34 + i * 20, x2: x0 - 32, y2: y0 - 24 + i * 20, stroke: MEMS_COL.dim, 'stroke-width': 1.8 }, g);
  mk('rect', { x: x0, y: y0, width: bLen, height: bH, fill: 'none', stroke: MEMS_COL.dim, 'stroke-width': 1.3, 'stroke-dasharray': '4 4', 'stroke-opacity': 0.5 }, g);
  const beamPath = mk('path', { d: '', fill: MEMS_COL.elec, 'fill-opacity': 0.34, stroke: MEMS_COL.elec, 'stroke-width': 2.2 }, g);
  const heatStrip = mk('path', { d: '', fill: 'none', stroke: MEMS_COL.mech, 'stroke-width': 5, 'stroke-linecap': 'round' }, g);
  const prRect = mk('rect', { x: -16, y: -5, width: 32, height: 10, rx: 3, fill: MEMS_COL.hi, stroke: COL.board, 'stroke-width': 1.6, transform: `translate(${x0} ${y0})` }, g);
  const fLine = mk('line', { x1: x0 + bLen, y1: y0 - 46, x2: x0 + bLen, y2: y0 - 4, stroke: MEMS_COL.mech, 'stroke-width': 3.4, 'stroke-linecap': 'round' }, g);
  const fHead = mk('path', { d: '', fill: MEMS_COL.mech }, g);
  const fLab = mk('text', { transform: `translate(${x0 + bLen + 10} ${y0 - 22})`, 'font-size': 16, fill: MEMS_COL.mech, 'font-weight': 700 }, g);
  fLab.textContent = 'F';
  T(g, '固定端', { x: x0 - 10, y: y0 + 86, size: 13, fill: MEMS_COL.dim, anchor: 'middle' });
  T(g, '自由端', { x: x0 + bLen, y: y0 + 86, size: 13, fill: MEMS_COL.dim, anchor: 'middle' });

  // ---- Stress distribution curve (right) ----
  const px0 = 428, py0 = 86, pw = 236, ph = 152;
  const sigMaxScale = 120; // MPa (at F=200uN: 6*200e-6*200e-6 / (20e-6*100e-12) = 120 MPa)
  const pxx = u => px0 + u * pw;
  const pxy = s => py0 + ph - (Math.min(sigMaxScale, s) / sigMaxScale) * ph;
  [0, 60, 120].forEach(v => {
    mk('line', { x1: px0, y1: pxy(v), x2: px0 + pw, y2: pxy(v), stroke: MEMS_COL.dim, 'stroke-opacity': 0.16, 'stroke-width': 1.2 }, g);
    T(g, String(v), { x: px0 - 7, y: pxy(v) + 4, size: 12, fill: MEMS_COL.dim, anchor: 'end' });
  });
  [0, 0.5, 1.0].forEach(u => {
    mk('line', { x1: pxx(u), y1: py0, x2: pxx(u), y2: py0 + ph, stroke: MEMS_COL.dim, 'stroke-opacity': 0.14, 'stroke-width': 1.2 }, g);
    T(g, u.toFixed(1), { x: pxx(u), y: py0 + ph + 18, size: 12, fill: MEMS_COL.dim, anchor: 'middle' });
  });
  mk('path', { d: `M${px0} ${py0} V${py0 + ph} H${px0 + pw}`, stroke: MEMS_COL.chalk, 'stroke-width': 2, fill: 'none' }, g);
  T(g, 'σ (MPa)', { x: px0, y: py0 - 8, size: 13, fill: MEMS_COL.chalk, weight: 600 });
  T(g, '位置 x / l', { x: px0 + pw, y: py0 + ph + 36, size: 13, fill: MEMS_COL.dim, anchor: 'end' });
  const stressLine = mk('line', { x1: px0, y1: py0 + ph, x2: px0 + pw, y2: py0 + ph, stroke: MEMS_COL.mech, 'stroke-width': 3 }, g);
  const stressFill = mk('path', { d: '', fill: MEMS_COL.mech, 'fill-opacity': 0.14 }, g);
  const sGuide = mk('line', { x1: px0, y1: py0 + ph, x2: px0, y2: py0 + ph, stroke: MEMS_COL.hi, 'stroke-width': 1.4, 'stroke-dasharray': '3 4', opacity: 0.6 }, g);
  const sDot = mk('circle', { cx: px0, cy: py0 + ph, r: 6.5, fill: MEMS_COL.hi, stroke: COL.board, 'stroke-width': 2 }, g);

  // ---- readouts ----
  const rMain = T(g, '', { x: 24, y: 326, size: 22, fill: MEMS_COL.hi, weight: 700 });
  const rState = T(g, '', { x: 666, y: 326, size: 16, fill: MEMS_COL.good, anchor: 'end', weight: 700 });
  const rSub = T(g, '', { x: 24, y: 358, size: 15.5, fill: MEMS_COL.mech, weight: 600 });

  // ---- sliders ----
  const fX0 = 24, fX1 = 330, pX0 = 366, pX1 = 666, sy = 406;
  T(g, '末端力 F', { x: fX0, y: 392, size: 15, fill: MEMS_COL.dim, weight: 600 });
  const valF = T(g, '', { x: fX1, y: 392, size: 18, fill: MEMS_COL.mech, weight: 700, anchor: 'end' });
  T(g, '压阻位置 x/l', { x: pX0, y: 392, size: 15, fill: MEMS_COL.dim, weight: 600 });
  const valP = T(g, '', { x: pX1, y: 392, size: 18, fill: MEMS_COL.hi, weight: 700, anchor: 'end' });
  mk('line', { x1: fX0, y1: sy, x2: fX1, y2: sy, stroke: MEMS_COL.dim, 'stroke-opacity': 0.35, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  mk('line', { x1: pX0, y1: sy, x2: pX1, y2: sy, stroke: MEMS_COL.dim, 'stroke-opacity': 0.35, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const fillF = mk('line', { x1: fX0, y1: sy, x2: fX0, y2: sy, stroke: MEMS_COL.mech, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const fillP = mk('line', { x1: pX0, y1: sy, x2: pX0, y2: sy, stroke: MEMS_COL.hi, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const knobF = mk('circle', { cx: fX0, cy: sy, r: 11, fill: MEMS_COL.mech, stroke: COL.board, 'stroke-width': 3 }, g);
  const knobP = mk('circle', { cx: pX0, cy: sy, r: 11, fill: MEMS_COL.hi, stroke: COL.board, 'stroke-width': 3 }, g);
  T(g, '0', { x: fX0, y: 434, size: 13, fill: MEMS_COL.dim, anchor: 'start' });
  T(g, '200 μN', { x: fX1, y: 434, size: 13, fill: MEMS_COL.dim, anchor: 'end' });
  T(g, '0.00 (固定端)', { x: pX0, y: 434, size: 13, fill: MEMS_COL.dim, anchor: 'start' });
  T(g, '1.00 (自由端)', { x: pX1, y: 434, size: 13, fill: MEMS_COL.dim, anchor: 'end' });
  T(g, '按 ← → 移动压阻位置 x/l，↑ ↓ 调整载荷 F（E = 130 GPa, G = 50）', { x: w * 0.5, y: 458, size: 12.5, fill: MEMS_COL.dim, anchor: 'middle' });
  const hitPos = mk('circle', { cx: pX0, cy: sy, r: 24, fill: 'transparent', class: 'mems-knob-hit' }, g);
  const hitF = mk('circle', { cx: fX0, cy: sy, r: 24, fill: 'transparent', class: 'mems-knob-hit' }, g);

  let curF = fDef, curPos = posDef, lastKey = '', liveCb = null;
  const sigAt = (fUn, u) => 0.6 * fUn * (1 - u); // MPa: 6*(f*1e-6)*(200e-6)/(20e-6*100e-12) = 0.6*f MPa
  const dRPctAt = (fUn, u) => (50 * sigAt(fUn, u) / 130e3) * 100; // G * sigma/E in %

  function redraw() {
    const key = curF + '|' + curPos.toFixed(2);
    if (key === lastKey) return;
    lastKey = key;
    const tipDy = (curF / fMax) * 52;
    const defl = u => tipDy * 0.5 * u * u * (3 - u);
    const slope = u => (tipDy / bLen) * 1.5 * u * (2 - u);
    const topPts = [], botPts = [], hPts = [];
    for (let i = 0; i <= 24; i++) {
      const u = i / 24, xx = x0 + u * bLen, yy = y0 + defl(u);
      topPts.push(`${i ? 'L' : 'M'}${xx.toFixed(1)} ${yy.toFixed(1)}`);
      botPts.unshift(`L${xx.toFixed(1)} ${(yy + bH).toFixed(1)}`);
      if (u <= 0.65) hPts.push(`${i ? 'L' : 'M'}${xx.toFixed(1)} ${(yy + 2).toFixed(1)}`);
    }
    beamPath.setAttribute('d', topPts.join(' ') + ' ' + botPts.join(' ') + ' Z');
    heatStrip.setAttribute('d', hPts.join(' '));
    heatStrip.setAttribute('stroke-opacity', (0.18 + 0.82 * (curF / fMax)).toFixed(2));

    const prX = x0 + curPos * bLen, prY = y0 + defl(curPos);
    const prAng = Math.atan(slope(curPos)) * 180 / Math.PI;
    prRect.setAttribute('transform', `translate(${prX.toFixed(1)} ${prY.toFixed(1)}) rotate(${prAng.toFixed(1)})`);

    const tipY = y0 + tipDy;
    const arrLen = 18 + (curF / fMax) * 32;
    fLine.setAttribute('y1', (tipY - arrLen - 6).toFixed(1));
    fLine.setAttribute('y2', (tipY - 6).toFixed(1));
    fHead.setAttribute('d', curF > 0 ? `M${x0 + bLen} ${(tipY - 1).toFixed(1)} L${x0 + bLen - 6} ${(tipY - 11).toFixed(1)} L${x0 + bLen + 6} ${(tipY - 11).toFixed(1)} Z` : '');
    fLab.setAttribute('transform', `translate(${x0 + bLen + 10} ${(tipY - arrLen * 0.5).toFixed(1)})`);

    const sMaxNow = sigAt(curF, 0), sNow = sigAt(curF, curPos), drPct = dRPctAt(curF, curPos);
    stressLine.setAttribute('y1', pxy(sMaxNow).toFixed(1));
    stressLine.setAttribute('y2', pxy(0).toFixed(1));
    stressFill.setAttribute('d', `M${px0} ${pxy(sMaxNow).toFixed(1)} L${px0 + pw} ${pxy(0).toFixed(1)} L${px0} ${pxy(0).toFixed(1)} Z`);
    const dx = pxx(curPos), dy = pxy(sNow);
    sGuide.setAttribute('x1', dx.toFixed(1)); sGuide.setAttribute('x2', dx.toFixed(1));
    sGuide.setAttribute('y1', dy.toFixed(1)); sGuide.setAttribute('y2', (py0 + ph).toFixed(1));
    sDot.setAttribute('cx', dx.toFixed(1)); sDot.setAttribute('cy', dy.toFixed(1));

    rMain.textContent = `σ(x) = ${sNow.toFixed(1)} MPa · ΔR/R = ${drPct.toFixed(3)}%`;
    const isGood = curPos <= 0.25 && curF > 0;
    const isBad = curPos >= 0.75;
    rState.textContent = isGood ? '高敏区（靠近固定端）' : (isBad ? '无效区（弯矩趋近于 0）' : '中敏过渡区');
    rState.setAttribute('fill', isGood ? MEMS_COL.good : (isBad ? MEMS_COL.bad : MEMS_COL.hi));
    rSub.textContent = `最大表面应力 σ_max = ${sMaxNow.toFixed(1)} MPa（x/l = 0）· 当前利用率 ${Math.round((1 - curPos) * 100)}%`;

    const kf = fX0 + (curF / fMax) * (fX1 - fX0);
    fillF.setAttribute('x2', kf.toFixed(1)); knobF.setAttribute('cx', kf.toFixed(1)); hitF.setAttribute('cx', kf.toFixed(1));
    valF.textContent = `${curF} μN`;
    const kp = pX0 + curPos * (pX1 - pX0);
    fillP.setAttribute('x2', kp.toFixed(1)); knobP.setAttribute('cx', kp.toFixed(1)); hitPos.setAttribute('cx', kp.toFixed(1));
    valP.textContent = `x/l = ${curPos.toFixed(2)}`;
  }

  function setForce(f) {
    const q = Math.round(Math.max(0, Math.min(fMax, f)) / 5) * 5;
    curF = q;
    redraw();
    return q;
  }
  function setPos(u) {
    const q = Math.round(Math.max(0, Math.min(1, u)) * 20) / 20;
    curPos = q;
    redraw();
    return q;
  }

  function bindHit(el, kind) {
    let dragging = false;
    function update(clientX, clientY) {
      const svg = g.ownerSVGElement;
      if (!svg) return;
      const pSvg = memsClientToSvg(svg, clientX, clientY);
      const lx = pSvg.x - x;
      if (kind === 'f') setForce(((lx - fX0) / (fX1 - fX0)) * fMax);
      else setPos((lx - pX0) / (pX1 - pX0));
      if (liveCb) liveCb(curF, curPos);
    }
    el.addEventListener('pointerdown', e => {
      if (!liveCb) return;
      dragging = true;
      el.parentNode.appendChild(el);
      el.setPointerCapture(e.pointerId);
      update(e.clientX, e.clientY);
    });
    el.addEventListener('pointermove', e => { if (dragging && liveCb) update(e.clientX, e.clientY); });
    const end = () => { dragging = false; };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  }
  bindHit(hitF, 'f');
  bindHit(hitPos, 'p');

  function live(cb) {
    liveCb = cb;
    if (cb) { hitF.classList.add('live'); hitPos.classList.add('live'); }
    else { hitF.classList.remove('live'); hitPos.classList.remove('live'); }
  }

  redraw();
  return {
    g, hitEl: hitPos, hitF, setForce, setPos, live,
    getForce: () => curF, getPos: () => curPos, getDeltaRPct: () => dRPctAt(curF, curPos),
  };
}

// Component 17: piezoelectric unimorph/bimorph cantilever actuator explorer (ch16).
// Exact Example 7-1 geometry: l=500 um, w=20 um, tp=1 um (piezo), te=2 um (poly-Si), Ep=Ee=160 GPa.
// Adjustable voltage V (-20..+20 V, quantised 1 V) and |d31| (5..100 pC/N, quantised 5 pC/N).
// At V=10 V, |d31|=5 pC/N -> tip displacement delta(l) = 2.78 um.
function memsPiezoBimorphExplorer(parent, {
  x = 75, y = 170, w = 690, h = 470,
  vMin = -20, vMax = 20, dMin = 5, dMax = 100, vDef = 10, dDef = 5,
} = {}) {
  const g = G(parent, { x, y });
  mk('rect', { x: 0, y: 0, width: w, height: h, rx: 14, fill: '#243530', stroke: MEMS_COL.dim, 'stroke-opacity': 0.55, 'stroke-width': 2 }, g);

  T(g, '压电双层悬臂梁弯曲仿真 · l = 500 μm, t_p = 1 μm, t_e = 2 μm (例 7-1)', { x: 24, y: 27, size: 15.5, fill: MEMS_COL.dim, weight: 600 });
  T(g, '逆压电效应：s₁ = d₃₁·E₃ = d₃₁·(V/t_p) → 压电层伸缩受弹性层约束而产生恒曲率弯曲', { x: 24, y: 51, size: 13.5, fill: MEMS_COL.hi, weight: 600 });

  // Exact curvature factor from Example 7-1:
  // delta(l) = l^2 * (d31*1e-12) * (V/tp) * (tp+te)*ApEp*AeEe / [4(ApEp+AeEe)(EpIp+EeIe) + (tp+te)^2 ApEp AeEe]
  // Numerator coeff / Denom = (500e-6)^2 * (1/1e-6) * 3e-6 * 20.48 / (9.216e-11 + 1.8432e-10) = 5.5556e-8 m per (pC/N * V) -> 0.055556 um/(pC/N * V)
  const K_TIP = 2.7778 / 50; // um per (V * d31_pCN) -> at V=10, d31=5: 2.778 um

  // ---- Beam cross-section (left) ----
  const x0 = 92, y0 = 180, bLen = 266;
  mk('rect', { x: x0 - 18, y: y0 - 52, width: 18, height: 108, fill: MEMS_COL.dim, 'fill-opacity': 0.48, stroke: MEMS_COL.chalk, 'stroke-width': 2 }, g);
  for (let i = 0; i < 5; i++) mk('line', { x1: x0 - 18, y1: y0 - 42 + i * 20, x2: x0 - 30, y2: y0 - 32 + i * 20, stroke: MEMS_COL.dim, 'stroke-width': 1.8 }, g);
  mk('line', { x1: x0, y1: y0, x2: x0 + bLen + 14, y2: y0, stroke: MEMS_COL.dim, 'stroke-width': 1.3, 'stroke-dasharray': '5 4', 'stroke-opacity': 0.45 }, g);
  const piezoPath = mk('path', { d: '', fill: MEMS_COL.purp, 'fill-opacity': 0.52, stroke: MEMS_COL.purp, 'stroke-width': 2 }, g);
  const elasPath = mk('path', { d: '', fill: MEMS_COL.elec, 'fill-opacity': 0.36, stroke: MEMS_COL.elec, 'stroke-width': 2 }, g);
  const tipDot = mk('circle', { cx: x0 + bLen, cy: y0, r: 5.5, fill: MEMS_COL.hi, stroke: COL.board, 'stroke-width': 2 }, g);
  const tipDash = mk('line', { x1: x0 + bLen, y1: y0, x2: x0 + bLen, y2: y0, stroke: MEMS_COL.hi, 'stroke-width': 1.8, 'stroke-dasharray': '3 3' }, g);
  T(g, '上层：压电薄膜 t_p', { x: 96, y: 92, size: 13.5, fill: MEMS_COL.purp, weight: 700 });
  T(g, '下层：多晶硅弹性层 t_e', { x: 96, y: 274, size: 13.5, fill: MEMS_COL.elec, weight: 700 });
  const polLab = T(g, '', { x: 356, y: 92, size: 13.5, fill: MEMS_COL.hi, weight: 700, anchor: 'end' });

  // ---- Tip displacement vs Voltage curve (right) ----
  const px0 = 418, py0 = 88, pw = 246, ph = 160;
  const maxDispPlot = 120; // um
  const pxx = v => px0 + ((v - vMin) / (vMax - vMin)) * pw;
  const pxy = u => py0 + ph * 0.5 - (Math.max(-maxDispPlot, Math.min(maxDispPlot, u)) / maxDispPlot) * (ph * 0.48);
  [-100, 0, 100].forEach(u => {
    mk('line', { x1: px0, y1: pxy(u), x2: px0 + pw, y2: pxy(u), stroke: MEMS_COL.dim, 'stroke-opacity': u === 0 ? 0.35 : 0.14, 'stroke-width': 1.2 }, g);
    T(g, String(u), { x: px0 - 7, y: pxy(u) + 4, size: 12, fill: MEMS_COL.dim, anchor: 'end' });
  });
  [-20, 0, 20].forEach(v => {
    mk('line', { x1: pxx(v), y1: py0, x2: pxx(v), y2: py0 + ph, stroke: MEMS_COL.dim, 'stroke-opacity': v === 0 ? 0.35 : 0.14, 'stroke-width': 1.2 }, g);
    T(g, `${v}V`, { x: pxx(v), y: py0 + ph + 18, size: 12, fill: MEMS_COL.dim, anchor: 'middle' });
  });
  mk('rect', { x: px0, y: py0, width: pw, height: ph, fill: 'none', stroke: MEMS_COL.chalk, 'stroke-opacity': 0.55, 'stroke-width': 1.6 }, g);
  T(g, 'δ(l) (μm)', { x: px0, y: py0 - 8, size: 13, fill: MEMS_COL.chalk, weight: 600 });
  T(g, '驱动电压 V', { x: px0 + pw, y: py0 + ph + 36, size: 13, fill: MEMS_COL.dim, anchor: 'end' });
  const respLine = mk('line', { x1: px0, y1: py0 + ph * 0.5, x2: px0 + pw, y2: py0 + ph * 0.5, stroke: MEMS_COL.purp, 'stroke-width': 3 }, g);
  const respDot = mk('circle', { cx: px0 + pw * 0.5, cy: py0 + ph * 0.5, r: 6.5, fill: MEMS_COL.hi, stroke: COL.board, 'stroke-width': 2 }, g);

  // ---- readouts ----
  const rMain = T(g, '', { x: 24, y: 326, size: 22, fill: MEMS_COL.hi, weight: 700 });
  const rMat = T(g, '', { x: 666, y: 326, size: 16, fill: MEMS_COL.purp, anchor: 'end', weight: 700 });
  const rSub = T(g, '', { x: 24, y: 356, size: 15, fill: MEMS_COL.elec, weight: 600 });

  // ---- sliders ----
  const vX0 = 24, vX1 = 330, dX0 = 366, dX1 = 666, sy = 406;
  T(g, '驱动电压 V', { x: vX0, y: 392, size: 15, fill: MEMS_COL.dim, weight: 600 });
  const valV = T(g, '', { x: vX1, y: 392, size: 18, fill: MEMS_COL.hi, weight: 700, anchor: 'end' });
  T(g, '压电系数 |d₃₁|', { x: dX0, y: 392, size: 15, fill: MEMS_COL.dim, weight: 600 });
  const valD = T(g, '', { x: dX1, y: 392, size: 18, fill: MEMS_COL.purp, weight: 700, anchor: 'end' });
  mk('line', { x1: vX0, y1: sy, x2: vX1, y2: sy, stroke: MEMS_COL.dim, 'stroke-opacity': 0.35, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  mk('line', { x1: dX0, y1: sy, x2: dX1, y2: sy, stroke: MEMS_COL.dim, 'stroke-opacity': 0.35, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const fillV = mk('line', { x1: (vX0 + vX1) / 2, y1: sy, x2: (vX0 + vX1) / 2, y2: sy, stroke: MEMS_COL.hi, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const fillD = mk('line', { x1: dX0, y1: sy, x2: dX0, y2: sy, stroke: MEMS_COL.purp, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const knobV = mk('circle', { cx: vX0, cy: sy, r: 11, fill: MEMS_COL.hi, stroke: COL.board, 'stroke-width': 3 }, g);
  const knobD = mk('circle', { cx: dX0, cy: sy, r: 11, fill: MEMS_COL.purp, stroke: COL.board, 'stroke-width': 3 }, g);
  T(g, '-20 V', { x: vX0, y: 434, size: 13, fill: MEMS_COL.dim, anchor: 'start' });
  T(g, '+20 V', { x: vX1, y: 434, size: 13, fill: MEMS_COL.dim, anchor: 'end' });
  T(g, '5 (ZnO)', { x: dX0, y: 434, size: 13, fill: MEMS_COL.dim, anchor: 'start' });
  T(g, '100 pC/N (PZT)', { x: dX1, y: 434, size: 13, fill: MEMS_COL.dim, anchor: 'end' });
  T(g, '按 ← → 调电压 V（±2 V），↑ ↓ 调 |d₃₁|（±5 pC/N）· 反向电压可双向弯曲', { x: w * 0.5, y: 458, size: 12.5, fill: MEMS_COL.dim, anchor: 'middle' });
  const hitV = mk('circle', { cx: vX0, cy: sy, r: 24, fill: 'transparent', class: 'mems-knob-hit' }, g);
  const hitD = mk('circle', { cx: dX0, cy: sy, r: 24, fill: 'transparent', class: 'mems-knob-hit' }, g);

  let curV = vDef, curD = dDef, lastKey = '', liveCb = null;
  const tipUm = (v, d) => K_TIP * v * d;

  function redraw() {
    const key = curV + '|' + curD;
    if (key === lastKey) return;
    lastKey = key;
    const tip = tipUm(curV, curD);
    // Visual bend capped nicely so large PZT deflection stays inside box
    const visTip = Math.sign(tip) * Math.min(68, Math.log1p(Math.abs(tip) * 0.45) * 19.5);
    const pTop = [], pMid = [], pBot = [];
    for (let i = 0; i <= 24; i++) {
      const u = i / 24, xx = x0 + u * bLen, yy = y0 - visTip * u * u;
      pTop.push(`${i ? 'L' : 'M'}${xx.toFixed(1)} ${(yy - 11).toFixed(1)}`);
      pMid.push(`${i ? 'L' : 'M'}${xx.toFixed(1)} ${yy.toFixed(1)}`);
      pBot.push(`${i ? 'L' : 'M'}${xx.toFixed(1)} ${(yy + 18).toFixed(1)}`);
    }
    const rev = arr => [...arr].reverse().map(s => 'L' + s.slice(1)).join(' ');
    piezoPath.setAttribute('d', pTop.join(' ') + ' ' + rev(pMid) + ' Z');
    elasPath.setAttribute('d', pMid.join(' ') + ' ' + rev(pBot) + ' Z');
    const ty = y0 - visTip;
    tipDot.setAttribute('cy', ty.toFixed(1));
    tipDash.setAttribute('y2', ty.toFixed(1));
    polLab.textContent = curV > 0 ? 'V > 0：向上弯曲' : (curV < 0 ? 'V < 0：向下弯曲' : 'V = 0：平直');

    respLine.setAttribute('x1', pxx(vMin).toFixed(1));
    respLine.setAttribute('y1', pxy(tipUm(vMin, curD)).toFixed(1));
    respLine.setAttribute('x2', pxx(vMax).toFixed(1));
    respLine.setAttribute('y2', pxy(tipUm(vMax, curD)).toFixed(1));
    respDot.setAttribute('cx', pxx(curV).toFixed(1));
    respDot.setAttribute('cy', pxy(tip).toFixed(1));

    const s1Ppm = curD * curV * 10; // E3 = V/1e-6, d31*1e-12*V*1e6 = d31*V*1e-6 (ppm)
    rMain.textContent = `末端位移 δ(l) = ${tip >= 0 ? '+' : ''}${tip.toFixed(2)} μm`;
    rMat.textContent = curD <= 10 ? 'ZnO 量级' : (curD <= 35 ? 'PVDF 量级' : 'PZT 薄膜量级');
    rSub.textContent = `电场 E₃ = ${curV} MV/m · 诱导应变 |s₁| = ${Math.abs(s1Ppm).toFixed(0)} ppm`;

    const mid = (vX0 + vX1) / 2;
    const kv = vX0 + ((curV - vMin) / (vMax - vMin)) * (vX1 - vX0);
    fillV.setAttribute('x1', Math.min(mid, kv).toFixed(1));
    fillV.setAttribute('x2', Math.max(mid, kv).toFixed(1));
    knobV.setAttribute('cx', kv.toFixed(1)); hitV.setAttribute('cx', kv.toFixed(1));
    valV.textContent = `${curV >= 0 ? '+' : ''}${curV} V`;

    const kd = dX0 + ((curD - dMin) / (dMax - dMin)) * (dX1 - dX0);
    fillD.setAttribute('x2', kd.toFixed(1)); knobD.setAttribute('cx', kd.toFixed(1)); hitD.setAttribute('cx', kd.toFixed(1));
    valD.textContent = `${curD} pC/N`;
  }

  function setVolt(v) {
    const q = Math.round(Math.max(vMin, Math.min(vMax, v)));
    curV = q;
    redraw();
    return q;
  }
  function setD31(d) {
    const q = Math.round(Math.max(dMin, Math.min(dMax, d)) / 5) * 5;
    curD = q;
    redraw();
    return q;
  }

  function bindHit(el, kind) {
    let dragging = false;
    function update(clientX, clientY) {
      const svg = g.ownerSVGElement;
      if (!svg) return;
      const pSvg = memsClientToSvg(svg, clientX, clientY);
      const lx = pSvg.x - x;
      if (kind === 'v') setVolt(vMin + ((lx - vX0) / (vX1 - vX0)) * (vMax - vMin));
      else setD31(dMin + ((lx - dX0) / (dX1 - dX0)) * (dMax - dMin));
      if (liveCb) liveCb(curV, curD);
    }
    el.addEventListener('pointerdown', e => {
      if (!liveCb) return;
      dragging = true;
      el.parentNode.appendChild(el);
      el.setPointerCapture(e.pointerId);
      update(e.clientX, e.clientY);
    });
    el.addEventListener('pointermove', e => { if (dragging && liveCb) update(e.clientX, e.clientY); });
    const end = () => { dragging = false; };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  }
  bindHit(hitV, 'v');
  bindHit(hitD, 'd');

  function live(cb) {
    liveCb = cb;
    if (cb) { hitV.classList.add('live'); hitD.classList.add('live'); }
    else { hitV.classList.remove('live'); hitD.classList.remove('live'); }
  }

  redraw();
  return {
    g, hitEl: hitV, hitD, setVolt, setD31, live,
    getVolt: () => curV, getD31: () => curD, getTipUm: () => tipUm(curV, curD),
  };
}

// Component 18: piezoelectric material sensing comparison explorer (ch17).
// Compares 5 materials (Si, Quartz, ZnO, PVDF, PZT ceramic) under adjustable stress sigma (0..100 MPa, step 5)
// for charge density |D| = |d|*sigma (mC/m^2) and open-circuit voltage V_oc = (|d|/eps)*sigma*t (t=2 um).
function memsPiezoModeExplorer(parent, {
  x = 75, y = 170, w = 690, h = 470,
  sMax = 100, sDef = 50, matDef = 4,
} = {}) {
  const g = G(parent, { x, y });
  mk('rect', { x: 0, y: 0, width: w, height: h, rx: 14, fill: '#243530', stroke: MEMS_COL.dim, 'stroke-opacity': 0.55, 'stroke-width': 2 }, g);

  const MATS = [
    { name: 'Si 单晶硅', d: 0, K: 11.7, col: MEMS_COL.dim, tag: '中心对称 · 无压电性' },
    { name: 'Quartz 石英', d: 2.3, K: 4.52, col: MEMS_COL.elec, tag: '频率极稳 · 高 Q 晶振' },
    { name: 'ZnO 薄膜', d: 12, K: 8.2, col: MEMS_COL.good, tag: '易 MEMS 集成 · 常用 Al 电极' },
    { name: 'PVDF 聚合物', d: 33, K: 12, col: MEMS_COL.hi, tag: '柔性低 K · 高电压灵敏度 g' },
    { name: 'PZT 陶瓷', d: 220, K: 730, col: MEMS_COL.purp, tag: '最高 d 系数 · 强驱动大电荷' },
  ];
  const EPS0 = 8.854e-12;
  const calcD = (idx, sMpa) => MATS[idx].d * 1e-12 * sMpa * 1e6 * 1e3; // mC/m^2
  const calcVoc = (idx, sMpa) => {
    const m = MATS[idx];
    if (m.d === 0) return 0;
    const gCoef = (m.d * 1e-12) / (m.K * EPS0); // V m / N
    return gCoef * (sMpa * 1e6) * 2e-6; // for t = 2 um, in V
  };

  T(g, '五大压电材料传感性能对比 · 电荷密度 |D| vs 开路电压 V_oc (t = 2 μm)', { x: 24, y: 27, size: 15.5, fill: MEMS_COL.dim, weight: 600 });
  T(g, 'PZT 的 d 最大适合驱动与大电荷，PVDF 介电常数 K₃ 极低而电压系数 g = d/ε 最高！', { x: 24, y: 51, size: 13.5, fill: MEMS_COL.hi, weight: 600 });

  // Horizontal grouped bars for the 5 materials
  const lx = 152, barW = 225, rx = 436, rBarW = 220;
  T(g, '极化电荷密度 |D| (mC/m²)', { x: lx, y: 86, size: 13.5, fill: MEMS_COL.purp, weight: 700 });
  T(g, '开路电压 V_oc (V)', { x: rx, y: 86, size: 13.5, fill: MEMS_COL.hi, weight: 700 });

  const rowBg = [], dBars = [], dTxts = [], vBars = [], vTxts = [], nameTxts = [];
  MATS.forEach((m, i) => {
    const yy = 104 + i * 38;
    const bg = mk('rect', { x: 20, y: yy - 4, width: w - 40, height: 32, rx: 6, fill: m.col, 'fill-opacity': 0, stroke: m.col, 'stroke-opacity': 0, 'stroke-width': 1.4 }, g);
    const nt = T(g, m.name, { x: 30, y: yy + 17, size: 14.5, fill: m.col, weight: 700 });
    mk('rect', { x: lx, y: yy + 3, width: barW, height: 16, rx: 3, fill: '#182420' }, g);
    const db = mk('rect', { x: lx, y: yy + 3, width: 0, height: 16, rx: 3, fill: m.col, 'fill-opacity': 0.8 }, g);
    const dt = T(g, '', { x: lx + barW + 6, y: yy + 16, size: 12.5, fill: MEMS_COL.dim });
    mk('rect', { x: rx, y: yy + 3, width: rBarW, height: 16, rx: 3, fill: '#182420' }, g);
    const vb = mk('rect', { x: rx, y: yy + 3, width: 0, height: 16, rx: 3, fill: MEMS_COL.hi, 'fill-opacity': 0.82 }, g);
    const vt = T(g, '', { x: rx + rBarW + 6, y: yy + 16, size: 12.5, fill: MEMS_COL.dim });
    rowBg.push(bg); dBars.push(db); dTxts.push(dt); vBars.push(vb); vTxts.push(vt); nameTxts.push(nt);
  });

  // ---- readouts ----
  const rMain = T(g, '', { x: 24, y: 326, size: 18.5, fill: MEMS_COL.hi, weight: 700 });
  const rTag = T(g, '', { x: 666, y: 326, size: 14, fill: MEMS_COL.good, anchor: 'end', weight: 700 });
  const rSub = T(g, '', { x: 24, y: 356, size: 15, fill: MEMS_COL.elec, weight: 600 });

  // ---- sliders ----
  const mX0 = 24, mX1 = 338, sX0 = 374, sX1 = 666, sy = 406;
  T(g, '选中材料', { x: mX0, y: 392, size: 15, fill: MEMS_COL.dim, weight: 600 });
  const valM = T(g, '', { x: mX1, y: 392, size: 17, fill: MEMS_COL.hi, weight: 700, anchor: 'end' });
  T(g, '外加应力 σ', { x: sX0, y: 392, size: 15, fill: MEMS_COL.dim, weight: 600 });
  const valS = T(g, '', { x: sX1, y: 392, size: 18, fill: MEMS_COL.mech, weight: 700, anchor: 'end' });
  mk('line', { x1: mX0, y1: sy, x2: mX1, y2: sy, stroke: MEMS_COL.dim, 'stroke-opacity': 0.35, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  mk('line', { x1: sX0, y1: sy, x2: sX1, y2: sy, stroke: MEMS_COL.dim, 'stroke-opacity': 0.35, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const mPos = idx => mX0 + (idx / 4) * (mX1 - mX0);
  MATS.forEach((_, idx) => mk('circle', { cx: mPos(idx), cy: sy, r: 5.5, fill: MEMS_COL.dim, 'fill-opacity': 0.55 }, g));
  const fillS = mk('line', { x1: sX0, y1: sy, x2: sX0, y2: sy, stroke: MEMS_COL.mech, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const knobM = mk('circle', { cx: mPos(matDef), cy: sy, r: 11, fill: MEMS_COL.hi, stroke: COL.board, 'stroke-width': 3 }, g);
  const knobS = mk('circle', { cx: sX0, cy: sy, r: 11, fill: MEMS_COL.mech, stroke: COL.board, 'stroke-width': 3 }, g);
  ['Si', 'Quartz', 'ZnO', 'PVDF', 'PZT'].forEach((lb, idx) => {
    const an = idx === 0 ? 'start' : (idx === 4 ? 'end' : 'middle');
    T(g, lb, { x: mPos(idx), y: 434, size: 12.5, fill: MEMS_COL.dim, anchor: an });
  });
  T(g, '0', { x: sX0, y: 434, size: 13, fill: MEMS_COL.dim, anchor: 'start' });
  T(g, '100 MPa', { x: sX1, y: 434, size: 13, fill: MEMS_COL.dim, anchor: 'end' });
  T(g, '按 ← → 切换材料（Si → PZT），↑ ↓ 调节应力 σ（±10 MPa）', { x: w * 0.5, y: 458, size: 12.5, fill: MEMS_COL.dim, anchor: 'middle' });
  const hitMat = mk('rect', { x: mX0 - 14, y: sy - 22, width: (mX1 - mX0) + 28, height: 44, fill: 'transparent', class: 'mems-knob-hit' }, g);
  const hitS = mk('circle', { cx: sX0, cy: sy, r: 24, fill: 'transparent', class: 'mems-knob-hit' }, g);

  let curM = matDef, curS = sDef, lastKey = '', liveCb = null;

  function redraw() {
    const key = curM + '|' + curS;
    if (key === lastKey) return;
    lastKey = key;
    const maxD = 22.0; // mC/m^2 at 100 MPa for PZT
    const maxV = 65.0; // V at 100 MPa for PVDF (~62.1 V)
    MATS.forEach((m, i) => {
      const on = i === curM;
      rowBg[i].setAttribute('fill-opacity', on ? '0.16' : '0');
      rowBg[i].setAttribute('stroke-opacity', on ? '0.75' : '0');
      const dv = calcD(i, curS), vv = calcVoc(i, curS);
      dBars[i].setAttribute('width', Math.min(barW, (dv / maxD) * barW).toFixed(1));
      vBars[i].setAttribute('width', Math.min(rBarW, (vv / maxV) * rBarW).toFixed(1));
      dTxts[i].textContent = dv.toFixed(2);
      vTxts[i].textContent = vv.toFixed(1);
      dTxts[i].setAttribute('fill', on ? MEMS_COL.chalk : MEMS_COL.dim);
      vTxts[i].setAttribute('fill', on ? MEMS_COL.hi : MEMS_COL.dim);
    });
    const m = MATS[curM], dv = calcD(curM, curS), vv = calcVoc(curM, curS);
    const gMv = m.d === 0 ? 0 : (m.d * 1e-12) / (m.K * EPS0) * 1e3; // mV*m/N
    rMain.textContent = `${m.name.split(' ')[0]}：|D| = ${dv.toFixed(2)} mC/m² · V_oc = ${vv.toFixed(1)} V`;
    rTag.textContent = m.tag;
    rTag.setAttribute('fill', m.col);
    rSub.textContent = `|d| = ${m.d} pC/N · 介电常数 K₃ = ${m.K} · 电压系数 g = ${gMv.toFixed(0)} mV·m/N`;

    knobM.setAttribute('cx', mPos(curM).toFixed(1));
    knobM.setAttribute('fill', m.col);
    valM.textContent = m.name;
    valM.setAttribute('fill', m.col);

    const ks = sX0 + (curS / sMax) * (sX1 - sX0);
    fillS.setAttribute('x2', ks.toFixed(1)); knobS.setAttribute('cx', ks.toFixed(1)); hitS.setAttribute('cx', ks.toFixed(1));
    valS.textContent = `${curS} MPa`;
  }

  function setMat(idx) {
    const q = Math.max(0, Math.min(4, Math.round(idx)));
    curM = q;
    redraw();
    return q;
  }
  function setStress(s) {
    const q = Math.round(Math.max(0, Math.min(sMax, s)) / 5) * 5;
    curS = q;
    redraw();
    return q;
  }

  function bindHit(el, kind) {
    let dragging = false;
    function update(clientX, clientY) {
      const svg = g.ownerSVGElement;
      if (!svg) return;
      const pSvg = memsClientToSvg(svg, clientX, clientY);
      const lx = pSvg.x - x;
      if (kind === 'm') setMat(((lx - mX0) / (mX1 - mX0)) * 4);
      else setStress(((lx - sX0) / (sX1 - sX0)) * sMax);
      if (liveCb) liveCb(curM, curS);
    }
    el.addEventListener('pointerdown', e => {
      if (!liveCb) return;
      dragging = true;
      el.parentNode.appendChild(el);
      el.setPointerCapture(e.pointerId);
      update(e.clientX, e.clientY);
    });
    el.addEventListener('pointermove', e => { if (dragging && liveCb) update(e.clientX, e.clientY); });
    const end = () => { dragging = false; };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  }
  bindHit(hitMat, 'm');
  bindHit(hitS, 's');

  function live(cb) {
    liveCb = cb;
    if (cb) { hitMat.classList.add('live'); hitS.classList.add('live'); }
    else { hitMat.classList.remove('live'); hitS.classList.remove('live'); }
  }

  redraw();
  return {
    g, hitEl: hitMat, hitS, setMat, setStress, live,
    getMat: () => curM, getStress: () => curS,
    getD: () => calcD(curM, curS), getVoc: () => calcVoc(curM, curS),
  };
}

// Component 19: Lorentz force micro-conductor explorer (ch18).
// Example 8-2: B = 1.0 T, l = 100 um. Adjustable current I (0..50 mA, quantised 2) and angle theta (0..90 deg, quantised 5).
// F = I * l * B * sin(theta). At I = 10 mA, theta = 90 deg -> F = 1.00 uN.
function memsLorentzMagExplorer(parent, {
  x = 75, y = 170, w = 690, h = 470,
  iMax = 50, iDef = 10, angDef = 90,
} = {}) {
  const g = G(parent, { x, y });
  mk('rect', { x: 0, y: 0, width: w, height: h, rx: 14, fill: '#243530', stroke: MEMS_COL.dim, 'stroke-opacity': 0.55, 'stroke-width': 2 }, g);

  T(g, '载流微导线洛伦兹力仿真 · B = 1.0 T, l = 100 μm (例 8-2)', { x: 24, y: 27, size: 15.5, fill: MEMS_COL.dim, weight: 600 });
  T(g, 'F = I·l·B·sinθ → 导线与磁场垂直 (θ = 90°) 时受力最大，平行 (θ = 0°) 时受力为零', { x: 24, y: 51, size: 13.5, fill: MEMS_COL.hi, weight: 600 });

  // ---- Vector diagram (left) ----
  const cx = 186, cy = 186;
  for (let k = -2; k <= 2; k++) {
    const bx = cx + k * 46;
    mk('line', { x1: bx, y1: 102, x2: bx, y2: 268, stroke: MEMS_COL.elec, 'stroke-opacity': 0.35, 'stroke-width': 1.8 }, g);
    mk('path', { d: `M${bx} 96 L${bx - 5} 107 L${bx + 5} 107 Z`, fill: MEMS_COL.elec, 'fill-opacity': 0.45 }, g);
  }
  T(g, 'B = 1.0 T ↑', { x: 64, y: 96, size: 14, fill: MEMS_COL.elec, weight: 700 });
  const wireLine = mk('line', { x1: cx - 72, y1: cy, x2: cx + 72, y2: cy, stroke: MEMS_COL.hi, 'stroke-width': 7, 'stroke-linecap': 'round' }, g);
  const currHead = mk('path', { d: '', fill: COL.board }, g);
  const angArc = mk('path', { d: '', fill: 'none', stroke: MEMS_COL.good, 'stroke-width': 2 }, g);
  const angLab = T(g, '', { x: cx + 12, y: cy - 34, size: 14, fill: MEMS_COL.good, weight: 700 });
  // Out-of-plane Lorentz force vector (projected diagonally down-right with ⊙ badge)
  const fVec = mk('line', { x1: cx, y1: cy, x2: cx, y2: cy, stroke: MEMS_COL.mech, 'stroke-width': 4, 'stroke-linecap': 'round' }, g);
  const fTip = mk('path', { d: '', fill: MEMS_COL.mech }, g);
  const fBadge = mk('circle', { cx: cx, cy: cy, r: 9, fill: '#1d2b27', stroke: MEMS_COL.mech, 'stroke-width': 2.2 }, g);
  const fDot = mk('circle', { cx: cx, cy: cy, r: 3, fill: MEMS_COL.mech }, g);
  const fText = mk('text', { transform: `translate(${cx + 12} ${cy + 74})`, 'font-size': 15, fill: MEMS_COL.mech, 'font-weight': 700 }, g);
  fText.textContent = 'F (垂直向外 ⊙)';

  // ---- F(theta) curve (right) ----
  const px0 = 408, py0 = 88, pw = 256, ph = 158;
  const fScale = 5.0; // uN (at I=50 mA, theta=90 -> 5 uN)
  const pxx = a => px0 + (a / 90) * pw;
  const pxy = f => py0 + ph - (Math.min(fScale, f) / fScale) * ph;
  [0, 2.5, 5.0].forEach(v => {
    mk('line', { x1: px0, y1: pxy(v), x2: px0 + pw, y2: pxy(v), stroke: MEMS_COL.dim, 'stroke-opacity': 0.16, 'stroke-width': 1.2 }, g);
    T(g, v.toFixed(1), { x: px0 - 7, y: pxy(v) + 4, size: 12, fill: MEMS_COL.dim, anchor: 'end' });
  });
  [0, 30, 60, 90].forEach(a => {
    mk('line', { x1: pxx(a), y1: py0, x2: pxx(a), y2: py0 + ph, stroke: MEMS_COL.dim, 'stroke-opacity': 0.14, 'stroke-width': 1.2 }, g);
    T(g, `${a}°`, { x: pxx(a), y: py0 + ph + 18, size: 12, fill: MEMS_COL.dim, anchor: 'middle' });
  });
  mk('path', { d: `M${px0} ${py0} V${py0 + ph} H${px0 + pw}`, stroke: MEMS_COL.chalk, 'stroke-width': 2, fill: 'none' }, g);
  T(g, 'F (μN)', { x: px0, y: py0 - 8, size: 13, fill: MEMS_COL.chalk, weight: 600 });
  T(g, '夹角 θ', { x: px0 + pw, y: py0 + ph + 36, size: 13, fill: MEMS_COL.dim, anchor: 'end' });
  const sinCurve = mk('path', { d: '', fill: 'none', stroke: MEMS_COL.mech, 'stroke-width': 3 }, g);
  const sinDot = mk('circle', { cx: px0, cy: py0 + ph, r: 6.5, fill: MEMS_COL.hi, stroke: COL.board, 'stroke-width': 2 }, g);

  // ---- readouts ----
  const rMain = T(g, '', { x: 24, y: 326, size: 22, fill: MEMS_COL.hi, weight: 700 });
  const rNote = T(g, '', { x: 666, y: 326, size: 16, fill: MEMS_COL.good, anchor: 'end', weight: 700 });
  const rSub = T(g, '', { x: 24, y: 356, size: 15, fill: MEMS_COL.elec, weight: 600 });

  // ---- sliders ----
  const iX0 = 24, iX1 = 330, aX0 = 366, aX1 = 666, sy = 406;
  T(g, '电流 I', { x: iX0, y: 392, size: 15, fill: MEMS_COL.dim, weight: 600 });
  const valI = T(g, '', { x: iX1, y: 392, size: 18, fill: MEMS_COL.hi, weight: 700, anchor: 'end' });
  T(g, '夹角 θ (I 与 B)', { x: aX0, y: 392, size: 15, fill: MEMS_COL.dim, weight: 600 });
  const valA = T(g, '', { x: aX1, y: 392, size: 18, fill: MEMS_COL.good, weight: 700, anchor: 'end' });
  mk('line', { x1: iX0, y1: sy, x2: iX1, y2: sy, stroke: MEMS_COL.dim, 'stroke-opacity': 0.35, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  mk('line', { x1: aX0, y1: sy, x2: aX1, y2: sy, stroke: MEMS_COL.dim, 'stroke-opacity': 0.35, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const fillI = mk('line', { x1: iX0, y1: sy, x2: iX0, y2: sy, stroke: MEMS_COL.hi, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const fillA = mk('line', { x1: aX0, y1: sy, x2: aX0, y2: sy, stroke: MEMS_COL.good, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const knobI = mk('circle', { cx: iX0, cy: sy, r: 11, fill: MEMS_COL.hi, stroke: COL.board, 'stroke-width': 3 }, g);
  const knobA = mk('circle', { cx: aX0, cy: sy, r: 11, fill: MEMS_COL.good, stroke: COL.board, 'stroke-width': 3 }, g);
  T(g, '0 mA', { x: iX0, y: 434, size: 13, fill: MEMS_COL.dim, anchor: 'start' });
  T(g, '50 mA', { x: iX1, y: 434, size: 13, fill: MEMS_COL.dim, anchor: 'end' });
  T(g, '0° (平行)', { x: aX0, y: 434, size: 13, fill: MEMS_COL.dim, anchor: 'start' });
  T(g, '90° (垂直)', { x: aX1, y: 434, size: 13, fill: MEMS_COL.dim, anchor: 'end' });
  T(g, '按 ← → 调电流 I（±2 mA），↑ ↓ 调夹角 θ（±10°）· 体验例 8-2 受力标度', { x: w * 0.5, y: 458, size: 12.5, fill: MEMS_COL.dim, anchor: 'middle' });
  const hitI = mk('circle', { cx: iX0, cy: sy, r: 24, fill: 'transparent', class: 'mems-knob-hit' }, g);
  const hitAng = mk('circle', { cx: aX0, cy: sy, r: 24, fill: 'transparent', class: 'mems-knob-hit' }, g);

  let curI = iDef, curA = angDef, lastKey = '', liveCb = null;
  const forceUn = (iMa, deg) => 0.1 * iMa * Math.sin(deg * Math.PI / 180); // I(mA)*1e-3 * 100e-6 * 1T = 0.1*I uN

  function redraw() {
    const key = curI + '|' + curA;
    if (key === lastKey) return;
    lastKey = key;
    const rad = curA * Math.PI / 180;
    const half = 68;
    // B points UP (0, -1). Wire direction at angle theta clockwise from UP: (sin(rad), -cos(rad))
    const dx = Math.sin(rad) * half, dy = -Math.cos(rad) * half;
    wireLine.setAttribute('x1', (cx - dx).toFixed(1));
    wireLine.setAttribute('y1', (cy - dy).toFixed(1));
    wireLine.setAttribute('x2', (cx + dx).toFixed(1));
    wireLine.setAttribute('y2', (cy + dy).toFixed(1));
    const ux = Math.sin(rad), uy = -Math.cos(rad);
    const tipX = cx + ux * 42, tipY = cy + uy * 42;
    const px = -uy, py = ux;
    currHead.setAttribute('d', `M${(tipX + ux * 6).toFixed(1)} ${(tipY + uy * 6).toFixed(1)} L${(tipX - ux * 6 + px * 5).toFixed(1)} ${(tipY - uy * 6 + py * 5).toFixed(1)} L${(tipX - ux * 6 - px * 5).toFixed(1)} ${(tipY - uy * 6 - py * 5).toFixed(1)} Z`);
    const ar = 30;
    if (curA > 2) {
      angArc.setAttribute('d', `M${cx} ${cy - ar} A${ar} ${ar} 0 0 1 ${(cx + ar * Math.sin(rad)).toFixed(1)} ${(cy - ar * Math.cos(rad)).toFixed(1)}`);
      angLab.textContent = `θ = ${curA}°`;
    } else {
      angArc.setAttribute('d', '');
      angLab.textContent = 'θ = 0°';
    }
    const fVal = forceUn(curI, curA);
    const flen = (fVal / fScale) * 70;
    const fx2 = cx + flen * 0.72, fy2 = cy + flen * 0.69;
    fVec.setAttribute('x2', fx2.toFixed(1));
    fVec.setAttribute('y2', fy2.toFixed(1));
    fTip.setAttribute('d', flen > 6 ? `M${(fx2 + 5).toFixed(1)} ${(fy2 + 5).toFixed(1)} L${(fx2 - 7).toFixed(1)} ${(fy2 + 2).toFixed(1)} L${(fx2 + 1).toFixed(1)} ${(fy2 - 7).toFixed(1)} Z` : '');
    fBadge.setAttribute('opacity', flen > 2 ? '1' : '0.3');
    fDot.setAttribute('opacity', flen > 2 ? '1' : '0.3');
    fText.setAttribute('opacity', flen > 2 ? '1' : '0.35');

    const pts = [];
    for (let i = 0; i <= 36; i++) {
      const a = (i / 36) * 90;
      pts.push(`${i ? 'L' : 'M'}${pxx(a).toFixed(1)} ${pxy(forceUn(curI, a)).toFixed(1)}`);
    }
    sinCurve.setAttribute('d', pts.join(' '));
    sinDot.setAttribute('cx', pxx(curA).toFixed(1));
    sinDot.setAttribute('cy', pxy(fVal).toFixed(1));

    rMain.textContent = `洛伦兹力 F = ${fVal.toFixed(2)} μN`;
    rNote.textContent = curA === 90 ? '垂直最佳耦合 (sinθ = 1)' : (curA === 0 ? '平行零力 (sinθ = 0)' : `sin${curA}° = ${Math.sin(rad).toFixed(2)}`);
    rSub.textContent = `F = (${curI} mA) × (100 μm) × (1.0 T) × sin(${curA}°)`;

    const ki = iX0 + (curI / iMax) * (iX1 - iX0);
    fillI.setAttribute('x2', ki.toFixed(1)); knobI.setAttribute('cx', ki.toFixed(1)); hitI.setAttribute('cx', ki.toFixed(1));
    valI.textContent = `${curI} mA`;
    const ka = aX0 + (curA / 90) * (aX1 - aX0);
    fillA.setAttribute('x2', ka.toFixed(1)); knobA.setAttribute('cx', ka.toFixed(1)); hitAng.setAttribute('cx', ka.toFixed(1));
    valA.textContent = `${curA}°`;
  }

  function setCurrent(iMa) {
    const q = Math.round(Math.max(0, Math.min(iMax, iMa)) / 2) * 2;
    curI = q;
    redraw();
    return q;
  }
  function setAngle(deg) {
    const q = Math.round(Math.max(0, Math.min(90, deg)) / 5) * 5;
    curA = q;
    redraw();
    return q;
  }

  function bindHit(el, kind) {
    let dragging = false;
    function update(clientX, clientY) {
      const svg = g.ownerSVGElement;
      if (!svg) return;
      const pSvg = memsClientToSvg(svg, clientX, clientY);
      const lx = pSvg.x - x;
      if (kind === 'i') setCurrent(((lx - iX0) / (iX1 - iX0)) * iMax);
      else setAngle(((lx - aX0) / (aX1 - aX0)) * 90);
      if (liveCb) liveCb(curI, curA);
    }
    el.addEventListener('pointerdown', e => {
      if (!liveCb) return;
      dragging = true;
      el.parentNode.appendChild(el);
      el.setPointerCapture(e.pointerId);
      update(e.clientX, e.clientY);
    });
    el.addEventListener('pointermove', e => { if (dragging && liveCb) update(e.clientX, e.clientY); });
    const end = () => { dragging = false; };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  }
  bindHit(hitI, 'i');
  bindHit(hitAng, 'a');

  function live(cb) {
    liveCb = cb;
    if (cb) { hitI.classList.add('live'); hitAng.classList.add('live'); }
    else { hitI.classList.remove('live'); hitAng.classList.remove('live'); }
  }

  redraw();
  return {
    g, hitEl: hitI, hitAng, setCurrent, setAngle, live,
    getCurrent: () => curI, getAngle: () => curA, getForceUn: () => forceUn(curI, curA),
  };
}

// Component 20: electron tunneling vs optical grating interferometry explorer (ch19).
// Left: tunneling relative current I/I0 = exp(-beta*sqrt(phi)*dz) with beta*sqrt(phi) = 2.05 / A (phi=4 eV), dz in 0..3.0 A (step 0.1 A).
// Right: optical grating intensity I(d)/I0 = sin^2(2*pi*d/lambda) with lambda = 632 nm, d in 0..320 nm (step 10 nm).
function memsTunnelOpticExplorer(parent, {
  x = 75, y = 170, w = 690, h = 470,
  dzMax = 3.0, dOptMax = 320, dzDef = 1.0, dOptDef = 80,
} = {}) {
  const g = G(parent, { x, y });
  mk('rect', { x: 0, y: 0, width: w, height: h, rx: 14, fill: '#243530', stroke: MEMS_COL.dim, 'stroke-opacity': 0.55, 'stroke-width': 2 }, g);

  T(g, '亚埃级位移传感对比 · 电子隧道指数衰减 vs 光栅干涉正弦条纹', { x: 24, y: 27, size: 15.5, fill: MEMS_COL.dim, weight: 600 });
  T(g, '隧道：间距增 1 Å 电流骤降近 1 个量级 · 干涉：I(d) = I₀ sin²(2πd/λ) 在 λ/8 处斜率最陡', { x: 24, y: 51, size: 13.5, fill: MEMS_COL.hi, weight: 600 });

  const BETA_PHI = 2.05; // A^-1 (typical phi ~ 4 eV -> exp(-2.05) ~ 0.129 per A)
  const LAMBDA = 632; // nm (He-Ne)
  const tRatio = dz => Math.exp(-BETA_PHI * dz);
  const oInt = d => { const s = Math.sin(2 * Math.PI * d / LAMBDA); return s * s; };

  // ---- Left plot: Tunneling I/I0 vs dz ----
  const lx0 = 66, ly0 = 88, lw = 250, lh = 166;
  const lxx = z => lx0 + (z / dzMax) * lw;
  const lxy = r => ly0 + lh - r * lh;
  [0, 0.5, 1.0].forEach(v => {
    mk('line', { x1: lx0, y1: lxy(v), x2: lx0 + lw, y2: lxy(v), stroke: MEMS_COL.dim, 'stroke-opacity': 0.16, 'stroke-width': 1.2 }, g);
    T(g, v.toFixed(1), { x: lx0 - 7, y: lxy(v) + 4, size: 12, fill: MEMS_COL.dim, anchor: 'end' });
  });
  [0, 1, 2, 3].forEach(z => {
    mk('line', { x1: lxx(z), y1: ly0, x2: lxx(z), y2: ly0 + lh, stroke: MEMS_COL.dim, 'stroke-opacity': 0.14, 'stroke-width': 1.2 }, g);
    T(g, `${z}Å`, { x: lxx(z), y: ly0 + lh + 18, size: 12, fill: MEMS_COL.dim, anchor: 'middle' });
  });
  mk('path', { d: `M${lx0} ${ly0} V${ly0 + lh} H${lx0 + lw}`, stroke: MEMS_COL.chalk, 'stroke-width': 2, fill: 'none' }, g);
  T(g, '隧道 I / I₀', { x: lx0, y: ly0 - 8, size: 13, fill: MEMS_COL.mech, weight: 700 });
  T(g, '间距增量 Δz', { x: lx0 + lw, y: ly0 + lh + 36, size: 12.5, fill: MEMS_COL.dim, anchor: 'end' });
  const tPts = [];
  for (let i = 0; i <= 50; i++) {
    const z = (i / 50) * dzMax;
    tPts.push(`${i ? 'L' : 'M'}${lxx(z).toFixed(1)} ${lxy(tRatio(z)).toFixed(1)}`);
  }
  mk('path', { d: tPts.join(' '), fill: 'none', stroke: MEMS_COL.mech, 'stroke-width': 3 }, g);
  const tGuide = mk('line', { x1: lx0, y1: ly0 + lh, x2: lx0, y2: ly0 + lh, stroke: MEMS_COL.mech, 'stroke-width': 1.4, 'stroke-dasharray': '3 4', opacity: 0.6 }, g);
  const tDot = mk('circle', { cx: lx0, cy: ly0, r: 6.5, fill: MEMS_COL.hi, stroke: COL.board, 'stroke-width': 2 }, g);

  // ---- Right plot: Optical interference I/I0 vs d ----
  const rx0 = 408, ry0 = 88, rw = 256, rh = 166;
  const rxx = d => rx0 + (d / dOptMax) * rw;
  const rxy = u => ry0 + rh - u * rh;
  [0, 0.5, 1.0].forEach(v => {
    mk('line', { x1: rx0, y1: rxy(v), x2: rx0 + rw, y2: rxy(v), stroke: MEMS_COL.dim, 'stroke-opacity': 0.16, 'stroke-width': 1.2 }, g);
    T(g, v.toFixed(1), { x: rx0 - 7, y: rxy(v) + 4, size: 12, fill: MEMS_COL.dim, anchor: 'end' });
  });
  [0, 80, 160, 240, 320].forEach(d => {
    mk('line', { x1: rxx(d), y1: ry0, x2: rxx(d), y2: ry0 + rh, stroke: MEMS_COL.dim, 'stroke-opacity': 0.14, 'stroke-width': 1.2 }, g);
    T(g, `${d}`, { x: rxx(d), y: ry0 + rh + 18, size: 12, fill: MEMS_COL.dim, anchor: 'middle' });
  });
  mk('path', { d: `M${rx0} ${ry0} V${ry0 + rh} H${rx0 + rw}`, stroke: MEMS_COL.chalk, 'stroke-width': 2, fill: 'none' }, g);
  T(g, '干涉 I / I₀', { x: rx0, y: ry0 - 8, size: 13, fill: MEMS_COL.elec, weight: 700 });
  T(g, '光栅位移 d (nm)', { x: rx0 + rw, y: ry0 + rh + 36, size: 12.5, fill: MEMS_COL.dim, anchor: 'end' });
  const oPts = [];
  for (let i = 0; i <= 64; i++) {
    const d = (i / 64) * dOptMax;
    oPts.push(`${i ? 'L' : 'M'}${rxx(d).toFixed(1)} ${rxy(oInt(d)).toFixed(1)}`);
  }
  mk('path', { d: oPts.join(' '), fill: 'none', stroke: MEMS_COL.elec, 'stroke-width': 3 }, g);
  const oGuide = mk('line', { x1: rx0, y1: ry0 + rh, x2: rx0, y2: ry0 + rh, stroke: MEMS_COL.elec, 'stroke-width': 1.4, 'stroke-dasharray': '3 4', opacity: 0.6 }, g);
  const oDot = mk('circle', { cx: rx0, cy: ry0 + rh, r: 6.5, fill: MEMS_COL.hi, stroke: COL.board, 'stroke-width': 2 }, g);

  // ---- readouts ----
  const rLeft = T(g, '', { x: 24, y: 326, size: 18, fill: MEMS_COL.mech, weight: 700 });
  const rRight = T(g, '', { x: 666, y: 326, size: 18, fill: MEMS_COL.elec, anchor: 'end', weight: 700 });
  const rSub = T(g, '', { x: 24, y: 356, size: 14.5, fill: MEMS_COL.dim, weight: 600 });

  // ---- sliders ----
  const sL0 = 24, sL1 = 330, sR0 = 366, sR1 = 666, sy = 406;
  T(g, '隧道间距增量 Δz', { x: sL0, y: 392, size: 15, fill: MEMS_COL.dim, weight: 600 });
  const valZ = T(g, '', { x: sL1, y: 392, size: 18, fill: MEMS_COL.mech, weight: 700, anchor: 'end' });
  T(g, '干涉位移 d', { x: sR0, y: 392, size: 15, fill: MEMS_COL.dim, weight: 600 });
  const valD = T(g, '', { x: sR1, y: 392, size: 18, fill: MEMS_COL.elec, weight: 700, anchor: 'end' });
  mk('line', { x1: sL0, y1: sy, x2: sL1, y2: sy, stroke: MEMS_COL.dim, 'stroke-opacity': 0.35, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  mk('line', { x1: sR0, y1: sy, x2: sR1, y2: sy, stroke: MEMS_COL.dim, 'stroke-opacity': 0.35, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const fillZ = mk('line', { x1: sL0, y1: sy, x2: sL0, y2: sy, stroke: MEMS_COL.mech, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const fillD = mk('line', { x1: sR0, y1: sy, x2: sR0, y2: sy, stroke: MEMS_COL.elec, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const knobZ = mk('circle', { cx: sL0, cy: sy, r: 11, fill: MEMS_COL.mech, stroke: COL.board, 'stroke-width': 3 }, g);
  const knobD = mk('circle', { cx: sR0, cy: sy, r: 11, fill: MEMS_COL.elec, stroke: COL.board, 'stroke-width': 3 }, g);
  T(g, '0.0 Å', { x: sL0, y: 434, size: 13, fill: MEMS_COL.dim, anchor: 'start' });
  T(g, '3.0 Å (0.3 nm)', { x: sL1, y: 434, size: 13, fill: MEMS_COL.dim, anchor: 'end' });
  T(g, '0 nm', { x: sR0, y: 434, size: 13, fill: MEMS_COL.dim, anchor: 'start' });
  T(g, '320 nm (≈λ/2)', { x: sR1, y: 434, size: 13, fill: MEMS_COL.dim, anchor: 'end' });
  T(g, '按 ← → 调隧道 Δz（±0.2 Å），↑ ↓ 调干涉位移 d（±20 nm）', { x: w * 0.5, y: 458, size: 12.5, fill: MEMS_COL.dim, anchor: 'middle' });
  const hitZ = mk('circle', { cx: sL0, cy: sy, r: 24, fill: 'transparent', class: 'mems-knob-hit' }, g);
  const hitOpt = mk('circle', { cx: sR0, cy: sy, r: 24, fill: 'transparent', class: 'mems-knob-hit' }, g);

  let curZ = dzDef, curD = dOptDef, lastKey = '', liveCb = null;

  function redraw() {
    const key = curZ.toFixed(1) + '|' + curD;
    if (key === lastKey) return;
    lastKey = key;
    const tr = tRatio(curZ), oi = oInt(curD);
    const tx = lxx(curZ), ty = lxy(tr);
    tGuide.setAttribute('x1', tx.toFixed(1)); tGuide.setAttribute('x2', tx.toFixed(1));
    tGuide.setAttribute('y1', ty.toFixed(1)); tGuide.setAttribute('y2', (ly0 + lh).toFixed(1));
    tDot.setAttribute('cx', tx.toFixed(1)); tDot.setAttribute('cy', ty.toFixed(1));

    const ox = rxx(curD), oy = rxy(oi);
    oGuide.setAttribute('x1', ox.toFixed(1)); oGuide.setAttribute('x2', ox.toFixed(1));
    oGuide.setAttribute('y1', oy.toFixed(1)); oGuide.setAttribute('y2', (ry0 + rh).toFixed(1));
    oDot.setAttribute('cx', ox.toFixed(1)); oDot.setAttribute('cy', oy.toFixed(1));

    rLeft.textContent = `隧道 I/I₀ = ${(tr * 100).toFixed(1)}% (Δz=${curZ.toFixed(1)}Å)`;
    rRight.textContent = `干涉 I/I₀ = ${(oi * 100).toFixed(1)}% (d=${curD}nm)`;
    rSub.textContent = tr < 0.05
      ? '隧道电流已跌破 5%：证明亚纳米级间距必须依靠电容闭环反馈锁住！'
      : (Math.abs(curD - 160) <= 15 ? '干涉接近 λ/4 亮纹极大点（d ≈ 158 nm），一阶斜率趋于 0。' : '干涉在 λ/8（≈ 79 nm）附近斜率最陡，位移分辨率可达 0.01 Å。');

    const kz = sL0 + (curZ / dzMax) * (sL1 - sL0);
    fillZ.setAttribute('x2', kz.toFixed(1)); knobZ.setAttribute('cx', kz.toFixed(1)); hitZ.setAttribute('cx', kz.toFixed(1));
    valZ.textContent = `${curZ.toFixed(1)} Å`;

    const kd = sR0 + (curD / dOptMax) * (sR1 - sR0);
    fillD.setAttribute('x2', kd.toFixed(1)); knobD.setAttribute('cx', kd.toFixed(1)); hitOpt.setAttribute('cx', kd.toFixed(1));
    valD.textContent = `${curD} nm`;
  }

  function setDz(ang) {
    const q = Math.round(Math.max(0, Math.min(dzMax, ang)) * 10) / 10;
    curZ = q;
    redraw();
    return q;
  }
  function setOptD(nm) {
    const q = Math.round(Math.max(0, Math.min(dOptMax, nm)) / 10) * 10;
    curD = q;
    redraw();
    return q;
  }

  function bindHit(el, kind) {
    let dragging = false;
    function update(clientX, clientY) {
      const svg = g.ownerSVGElement;
      if (!svg) return;
      const pSvg = memsClientToSvg(svg, clientX, clientY);
      const lx = pSvg.x - x;
      if (kind === 'z') setDz(((lx - sL0) / (sL1 - sL0)) * dzMax);
      else setOptD(((lx - sR0) / (sR1 - sR0)) * dOptMax);
      if (liveCb) liveCb(curZ, curD);
    }
    el.addEventListener('pointerdown', e => {
      if (!liveCb) return;
      dragging = true;
      el.parentNode.appendChild(el);
      el.setPointerCapture(e.pointerId);
      update(e.clientX, e.clientY);
    });
    el.addEventListener('pointermove', e => { if (dragging && liveCb) update(e.clientX, e.clientY); });
    const end = () => { dragging = false; };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  }
  bindHit(hitZ, 'z');
  bindHit(hitOpt, 'o');

  function live(cb) {
    liveCb = cb;
    if (cb) { hitZ.classList.add('live'); hitOpt.classList.add('live'); }
    else { hitZ.classList.remove('live'); hitOpt.classList.remove('live'); }
  }

  redraw();
  return {
    g, hitEl: hitZ, hitOpt, setDz, setOptD, live,
    getDz: () => curZ, getOptD: () => curD,
    getTunnelRatio: () => tRatio(curZ), getOptIntensity: () => oInt(curD),
  };
}






