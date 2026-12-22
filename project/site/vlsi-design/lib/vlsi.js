// Shared VLSI interactive diagram & CMOS physics components for 《数字集成电路 · VLSI 设计基础》.
// Loaded right after engine.js. All globals are prefixed with VLSI_ / vlsi* to avoid clashing with engine globals.
'use strict';

const VLSI_COL = {
  pmos: '#f4a48c',   // PMOS / VDD / pull-up
  nmos: '#86c9e8',   // NMOS / GND / pull-down
  vtc:  '#f3c95c',   // VTC curve / active highlight / Vin marker
  good: '#8fd6b0',   // Noise margin / nominal levels / valid
  bad:  '#e88686',   // Undefined region / noise / violation
  purp: '#bba8ee',   // Secondary curve / process corner
  dim:  '#b5c4be',   // Axes / diagonal / guides
  chalk:'#f2efe6',   // Primary ink
};

// Static CMOS inverter DC model: solves I_Dn(vin, vout) = I_Dp(vin, vout) via bisection.
// Default parameters: VDD = 2.0 V, VTn = |VTp| = 0.4 V, lambda = 0.45 V^-1 (clear short-channel transition slope), r = kp/kn.
function vlsiIdn(vin, vout, { vtn = 0.4, lam = 0.45 } = {}) {
  const vov = vin - vtn;
  if (vov <= 0 || vout <= 0) return 0;
  const base = vout < vov ? (vov * vout - 0.5 * vout * vout) : (0.5 * vov * vov);
  return base * (1 + lam * vout);
}

function vlsiIdp(vin, vout, { vdd = 2.0, vtp = 0.4, r = 1.0, lam = 0.45 } = {}) {
  const vov = (vdd - vin) - vtp;
  const vsd = vdd - vout;
  if (vov <= 0 || vsd <= 0) return 0;
  const base = vsd < vov ? (vov * vsd - 0.5 * vsd * vsd) : (0.5 * vov * vov);
  return r * base * (1 + lam * vsd);
}

function vlsiVout(vin, opts = {}) {
  const vdd = opts.vdd ?? 2.0;
  const vtn = opts.vtn ?? 0.4;
  const vtp = opts.vtp ?? 0.4;
  if (vin <= vtn) return vdd;
  if (vin >= vdd - vtp) return 0;
  let lo = 0, hi = vdd;
  for (let i = 0; i < 28; i++) {
    const mid = 0.5 * (lo + hi);
    // As Vout increases, IDn increases and IDp decreases; so IDn < IDp means Vout is too low -> move lo up.
    if (vlsiIdn(vin, mid, opts) < vlsiIdp(vin, mid, opts)) lo = mid;
    else hi = mid;
  }
  return 0.5 * (lo + hi);
}

function vlsiRegion(vin, vout, opts = {}) {
  const vdd = opts.vdd ?? 2.0;
  const vtn = opts.vtn ?? 0.4;
  const vtp = opts.vtp ?? 0.4;
  const nMode = vin <= vtn + 1e-4 ? 'off' : (vout < vin - vtn - 1e-4 ? 'lin' : 'sat');
  const pMode = (vdd - vin) <= vtp + 1e-4 ? 'off' : ((vdd - vout) < (vdd - vin) - vtp - 1e-4 ? 'lin' : 'sat');
  let code = 'C';
  if (nMode === 'off') code = 'A';
  else if (pMode === 'off') code = 'E';
  else if (nMode === 'sat' && pMode === 'lin') code = 'B';
  else if (nMode === 'sat' && pMode === 'sat') code = 'C';
  else if (nMode === 'lin' && pMode === 'sat') code = 'D';
  const zh = { off: '截止', lin: '线性', sat: '饱和' };
  const desc = {
    A: 'A 区：NMOS 截止，PMOS 线性（输出锁定 VDD）',
    B: 'B 区：NMOS 饱和，PMOS 线性（输出缓慢下降）',
    C: 'C 区：NMOS 饱和，PMOS 饱和（高增益翻转区）',
    D: 'D 区：NMOS 线性，PMOS 饱和（输出趋近 0 V）',
    E: 'E 区：NMOS 线性，PMOS 截止（输出锁定 0 V）',
  };
  return { code, nMode, pMode, nZh: zh[nMode], pZh: zh[pMode], desc: desc[code] };
}

function vlsiVM(opts = {}) {
  const vdd = opts.vdd ?? 2.0;
  let lo = 0, hi = vdd;
  for (let i = 0; i < 28; i++) {
    const mid = 0.5 * (lo + hi);
    if (vlsiVout(mid, opts) > mid) lo = mid;
    else hi = mid;
  }
  return 0.5 * (lo + hi);
}

// Numerically find VIL and VIH (where dVout/dVin = -1 on the left and right of VM).
function vlsiSlopePoints(opts = {}) {
  const vdd = opts.vdd ?? 2.0;
  const vm = vlsiVM(opts);
  const dv = 0.002;
  const slope = u => (vlsiVout(Math.min(vdd, u + dv), opts) - vlsiVout(Math.max(0, u - dv), opts)) / (2 * dv);
  let vil = 0, vih = vdd;
  for (let u = 0.05; u < vm; u += 0.005) {
    if (slope(u) <= -1) { vil = u; break; }
  }
  for (let u = vdd - 0.05; u > vm; u -= 0.005) {
    if (slope(u) <= -1) { vih = u; break; }
  }
  return { vil, vih, vilY: vlsiVout(vil, opts), vihY: vlsiVout(vih, opts), vm };
}

function vlsiVtcPoints(opts = {}, steps = 120) {
  const vdd = opts.vdd ?? 2.0;
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const vin = (vdd * i) / steps;
    pts.push([vin, vlsiVout(vin, opts)]);
  }
  return pts;
}

// Standard CMOS inverter schematic drawn around its own origin (width ~300, height ~370, centre at (0,0)).
// Returns handle with .g and .setState(pMode, nMode, vin, vout, opts)
function vlsiInverter(parent, { x = 0, y = 0, s = 1, showValues = true, showCl = false, showCurrents = false } = {}) {
  const g = G(parent, { x, y, s });

  // VDD bar & top stem
  const vddLine = mk('path', { d: 'M-28 -148 H28 M0 -148 V-118', stroke: VLSI_COL.pmos, 'stroke-width': 3.5, 'stroke-linecap': 'round', fill: 'none' }, g);
  T(g, 'VDD', { x: 0, y: -162, size: 22, fill: VLSI_COL.pmos, weight: 700, anchor: 'middle' });

  // PMOS (upper transistor, y in [-118, -26])
  const pGlow = mk('rect', { x: -50, y: -116, width: 96, height: 88, rx: 14, fill: VLSI_COL.pmos, opacity: 0 }, g);
  const pChan = mk('path', { d: 'M0 -118 V-104 H-22 V-40 H0 V-26', stroke: VLSI_COL.pmos, 'stroke-width': 4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', fill: 'none' }, g);
  const pGate = mk('path', { d: 'M-34 -100 V-44', stroke: VLSI_COL.pmos, 'stroke-width': 4, 'stroke-linecap': 'round', fill: 'none' }, g);
  const pBub  = mk('circle', { cx: -44, cy: -72, r: 8, fill: COL.board, stroke: VLSI_COL.pmos, 'stroke-width': 3.2 }, g);
  const pLead = mk('path', { d: 'M-52 -72 H-92', stroke: VLSI_COL.chalk, 'stroke-width': 3.2, fill: 'none' }, g);
  T(g, 'PMOS', { x: 24, y: -76, size: 20, fill: VLSI_COL.pmos, weight: 700, anchor: 'start' });
  const pBadge = T(g, '', { x: 24, y: -50, size: 17, fill: VLSI_COL.pmos, weight: 600, anchor: 'start' });

  // Middle output bus (y = 0)
  mk('path', { d: 'M0 -26 V26', stroke: VLSI_COL.chalk, 'stroke-width': 3.5, fill: 'none' }, g);
  mk('path', { d: 'M0 0 H92', stroke: VLSI_COL.vtc, 'stroke-width': 3.5, 'stroke-linecap': 'round', fill: 'none' }, g);
  mk('circle', { cx: 0, cy: 0, r: 5.5, fill: VLSI_COL.vtc }, g);
  mk('circle', { cx: 92, cy: 0, r: 5, fill: COL.board, stroke: VLSI_COL.vtc, 'stroke-width': 3 }, g);

  // NMOS (lower transistor, y in [26, 118])
  const nGlow = mk('rect', { x: -50, y: 28, width: 96, height: 88, rx: 14, fill: VLSI_COL.nmos, opacity: 0 }, g);
  const nChan = mk('path', { d: 'M0 26 V40 H-22 V104 H0 V118', stroke: VLSI_COL.nmos, 'stroke-width': 4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', fill: 'none' }, g);
  const nGate = mk('path', { d: 'M-34 44 V100', stroke: VLSI_COL.nmos, 'stroke-width': 4, 'stroke-linecap': 'round', fill: 'none' }, g);
  const nLead = mk('path', { d: 'M-34 72 H-92', stroke: VLSI_COL.chalk, 'stroke-width': 3.2, fill: 'none' }, g);
  T(g, 'NMOS', { x: 24, y: 68, size: 20, fill: VLSI_COL.nmos, weight: 700, anchor: 'start' });
  const nBadge = T(g, '', { x: 24, y: 94, size: 17, fill: VLSI_COL.nmos, weight: 600, anchor: 'start' });

  // Input vertical spine & Vin port
  mk('path', { d: 'M-92 -72 V72 M-92 0 H-132', stroke: VLSI_COL.chalk, 'stroke-width': 3.2, 'stroke-linecap': 'round', fill: 'none' }, g);
  mk('circle', { cx: -92, cy: 0, r: 4.5, fill: VLSI_COL.chalk }, g);
  mk('circle', { cx: -132, cy: 0, r: 5, fill: COL.board, stroke: VLSI_COL.chalk, 'stroke-width': 3 }, g);
  T(g, 'Vin', { x: -138, y: -14, size: 22, fill: VLSI_COL.chalk, weight: 700, anchor: 'end' });
  const vinTxt = showValues ? T(g, '', { x: -138, y: 18, size: 20, fill: VLSI_COL.vtc, weight: 700, anchor: 'end' }) : null;

  // Vout label
  T(g, 'Vout', { x: 102, y: -14, size: 22, fill: VLSI_COL.vtc, weight: 700, anchor: 'start' });
  const voutTxt = showValues ? T(g, '', { x: 102, y: 18, size: 20, fill: VLSI_COL.vtc, weight: 700, anchor: 'start' }) : null;

  // GND symbol
  mk('path', { d: 'M0 118 V142 M-24 142 H24 M-15 151 H15 M-6 160 H6', stroke: VLSI_COL.nmos, 'stroke-width': 3.2, 'stroke-linecap': 'round', fill: 'none' }, g);
  T(g, 'GND', { x: 0, y: 184, size: 20, fill: VLSI_COL.nmos, weight: 700, anchor: 'middle' });

  // Optional CL capacitor branch on output
  if (showCl) {
    mk('path', { d: 'M66 0 V42 M50 42 H82 M50 54 H82 M66 54 V84 M54 84 H78 M59 91 H73', stroke: VLSI_COL.dim, 'stroke-width': 2.6, 'stroke-linecap': 'round', fill: 'none' }, g);
    T(g, 'CL', { x: 88, y: 54, size: 19, fill: VLSI_COL.dim, weight: 600, anchor: 'start' });
  }

  // Optional current arrows Ip / In
  if (showCurrents) {
    mk('path', { d: 'M-10 -128 V-112 M-15 -118 L-10 -111 L-5 -118', stroke: VLSI_COL.pmos, 'stroke-width': 2.5, fill: 'none' }, g);
    T(g, 'IDp', { x: -24, y: -115, size: 18, fill: VLSI_COL.pmos, weight: 700, anchor: 'end' });
    mk('path', { d: 'M-10 112 V128 M-15 122 L-10 129 L-5 122', stroke: VLSI_COL.nmos, 'stroke-width': 2.5, fill: 'none' }, g);
    T(g, 'IDn', { x: -24, y: 127, size: 18, fill: VLSI_COL.nmos, weight: 700, anchor: 'end' });
  }

  // Cache last applied values so Firefox never repaints unchanged attributes
  let lastKey = '';
  const zh = { off: '截止 (OFF)', lin: '线性区', sat: '饱和区' };
  function applyMode(chan, gate, glow, badge, mode, isBub) {
    const op = mode === 'off' ? '0.28' : '1';
    const dash = mode === 'off' ? '6 5' : 'none';
    const sw = mode === 'sat' ? '5.5' : (mode === 'lin' ? '4.5' : '3');
    const gop = mode === 'sat' ? '0.20' : (mode === 'lin' ? '0.09' : '0');
    chan.setAttribute('opacity', op);
    chan.setAttribute('stroke-dasharray', dash);
    chan.setAttribute('stroke-width', sw);
    gate.setAttribute('opacity', op);
    if (isBub) pBub.setAttribute('opacity', op);
    glow.setAttribute('opacity', gop);
    badge.textContent = mode ? (zh[mode] || mode) : '';
    badge.setAttribute('opacity', mode === 'off' ? '0.55' : '1');
  }

  function setState(pMode, nMode, vin, vout) {
    const vInS = vin == null ? '' : `${vin.toFixed(2)} V`;
    const vOutS = vout == null ? '' : `${vout.toFixed(2)} V`;
    const key = `${pMode}|${nMode}|${vInS}|${vOutS}`;
    if (key === lastKey) return;
    lastKey = key;
    applyMode(pChan, pGate, pGlow, pBadge, pMode, true);
    applyMode(nChan, nGate, nGlow, nBadge, nMode, false);
    if (vinTxt) vinTxt.textContent = vInS;
    if (voutTxt) voutTxt.textContent = vOutS;
  }

  return { g, setState, pLead, nLead, vddLine };
}

// Linked CMOS Inverter + VTC figure following references/lessons/figures.md contract:
// .v, .set({ vin, r }), .to(next, at, dur, ease), .live(on), .onChange(fn)
function vlsiVtcExplorer(parent, {
  invX = 280, invY = 395, invScale = 1.0,
  plotX = 690, plotY = 120, plotW = 460, plotH = 440,
  vdd = 2.0, vtn = 0.4, vtp = 0.4, lam = 0.45, r = 1.0,
  vin = 0.15, showInverter = true, showDiag = true, showBanner = true,
  bannerX = 280, bannerY = 635,
} = {}) {
  const root = G(parent);
  const v = { vin, r };
  const opts = () => ({ vdd, vtn, vtp, lam, r: v.r });

  const inv = showInverter ? vlsiInverter(root, { x: invX, y: invY, s: invScale, showValues: true }) : null;

  // VTC Plot coordinate system
  const pg = G(root);
  const px = u => plotX + (u / vdd) * plotW;
  const py = u => plotY + plotH - (u / vdd) * plotH;

  // Subtle background grid
  for (let i = 1; i <= 4; i++) {
    const val = (vdd * i) / 4;
    mk('line', { x1: px(val), y1: plotY, x2: px(val), y2: plotY + plotH, stroke: VLSI_COL.dim, 'stroke-opacity': 0.16, 'stroke-width': 1.5 }, pg);
    mk('line', { x1: plotX, y1: py(val), x2: plotX + plotW, y2: py(val), stroke: VLSI_COL.dim, 'stroke-opacity': 0.16, 'stroke-width': 1.5 }, pg);
  }
  // Region C highlight band (computed dynamically on r change)
  const cBand = mk('rect', { x: px(0.92), y: plotY, width: px(1.08) - px(0.92), height: plotH, fill: VLSI_COL.vtc, opacity: 0.08 }, pg);

  // Axes
  mk('path', { d: `M${plotX} ${plotY} V${plotY + plotH} H${plotX + plotW}`, stroke: VLSI_COL.chalk, 'stroke-width': 2.8, fill: 'none' }, pg);
  // Axis ticks and labels
  for (let i = 0; i <= 4; i++) {
    const val = (vdd * i) / 4;
    const lbl = val.toFixed(1);
    mk('line', { x1: px(val), y1: plotY + plotH, x2: px(val), y2: plotY + plotH + 8, stroke: VLSI_COL.chalk, 'stroke-width': 2 }, pg);
    T(pg, lbl, { x: px(val), y: plotY + plotH + 30, size: 19, fill: VLSI_COL.dim, anchor: 'middle' });
    if (i > 0) {
      mk('line', { x1: plotX - 8, y1: py(val), x2: plotX, y2: py(val), stroke: VLSI_COL.chalk, 'stroke-width': 2 }, pg);
      T(pg, lbl, { x: plotX - 14, y: py(val) + 7, size: 19, fill: VLSI_COL.dim, anchor: 'end' });
    }
  }
  T(pg, 'Vin (V)', { x: plotX + plotW * 0.5, y: plotY + plotH + 62, size: 22, fill: VLSI_COL.chalk, weight: 600, anchor: 'middle' });
  T(pg, 'Vout (V)', { x: plotX - 18, y: plotY - 18, size: 22, fill: VLSI_COL.chalk, weight: 600, anchor: 'end' });

  // Vout = Vin diagonal
  if (showDiag) {
    mk('line', { x1: px(0), y1: py(0), x2: px(vdd), y2: py(vdd), stroke: VLSI_COL.dim, 'stroke-width': 2, 'stroke-dasharray': '7 7', opacity: 0.65 }, pg);
    T(pg, 'Vout = Vin', { x: px(vdd) - 8, y: py(vdd) + 26, size: 18, fill: VLSI_COL.dim, anchor: 'end' });
  }

  // Main VTC path
  const curveEl = mk('path', { d: '', stroke: VLSI_COL.vtc, 'stroke-width': 4.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', fill: 'none' }, pg);

  // Dashed projection guides from operating point to axes
  const gx = mk('line', { x1: 0, y1: 0, x2: 0, y2: plotY + plotH, stroke: VLSI_COL.vtc, 'stroke-width': 2, 'stroke-dasharray': '5 5', opacity: 0.7 }, pg);
  const gy = mk('line', { x1: plotX, y1: 0, x2: 0, y2: 0, stroke: VLSI_COL.vtc, 'stroke-width': 2, 'stroke-dasharray': '5 5', opacity: 0.7 }, pg);

  // Operating point dot + larger transparent drag hit target
  const dotG = G(pg);
  const ringEl = mk('circle', { cx: 0, cy: 0, r: 17, fill: 'none', stroke: VLSI_COL.vtc, 'stroke-width': 2.5, 'stroke-dasharray': '4 4', opacity: 0 }, dotG);
  const dotEl  = mk('circle', { cx: 0, cy: 0, r: 9, fill: VLSI_COL.vtc, stroke: COL.board, 'stroke-width': 3 }, dotG);
  const hitEl  = mk('circle', { cx: 0, cy: 0, r: 28, fill: 'transparent', class: 'vtc-knob-hit' }, dotG);
  const codeBadge = T(pg, 'A', { x: 0, y: 0, size: 22, fill: VLSI_COL.vtc, weight: 700, anchor: 'start' });

  // Status banner below inverter or plot
  let bannerBg = null, bannerTxt = null;
  if (showBanner) {
    bannerBg = mk('rect', { x: bannerX - 245, y: bannerY - 28, width: 490, height: 48, rx: 12, fill: '#263833', stroke: VLSI_COL.vtc, 'stroke-width': 2, 'stroke-opacity': 0.5 }, root);
    bannerTxt = T(root, '', { x: bannerX, y: bannerY + 4, size: 21, fill: VLSI_COL.chalk, weight: 600, anchor: 'middle' });
  }

  let lastR = null;
  let lastVinKey = '';
  let isLive = false;
  const listeners = [];

  function redrawCurve() {
    if (lastR === v.r) return;
    lastR = v.r;
    const o = opts();
    const pts = vlsiVtcPoints(o, 120);
    const d = pts.map(([x0, y0], i) => `${i ? 'L' : 'M'}${px(x0).toFixed(1)} ${py(y0).toFixed(1)}`).join(' ');
    curveEl.setAttribute('d', d);
    // Compute C-region Vin bounds for subtle highlight band
    let cMin = vdd, cMax = 0;
    for (const [x0, y0] of pts) {
      if (vlsiRegion(x0, y0, o).code === 'C') {
        if (x0 < cMin) cMin = x0;
        if (x0 > cMax) cMax = x0;
      }
    }
    if (cMax > cMin) {
      cBand.setAttribute('x', px(cMin).toFixed(1));
      cBand.setAttribute('width', (px(cMax) - px(cMin)).toFixed(1));
      cBand.setAttribute('opacity', '0.11');
    } else {
      cBand.setAttribute('opacity', '0');
    }
  }

  function drawState() {
    v.r = Math.round(v.r * 100) / 100;
    redrawCurve();
    const vinClamped = Math.round(Math.max(0, Math.min(vdd, v.vin)) * 1000) / 1000;
    v.vin = vinClamped;
    const vout = vlsiVout(vinClamped, opts());
    const reg = vlsiRegion(vinClamped, vout, opts());
    const key = `${vinClamped.toFixed(3)}|${v.r.toFixed(2)}|${isLive}`;
    if (key === lastVinKey) return { vin: vinClamped, vout, reg };
    lastVinKey = key;

    const sx = px(vinClamped);
    const sy = py(vout);
    gx.setAttribute('x1', sx.toFixed(1)); gx.setAttribute('y1', sy.toFixed(1)); gx.setAttribute('x2', sx.toFixed(1));
    gy.setAttribute('y1', sy.toFixed(1)); gy.setAttribute('x2', sx.toFixed(1)); gy.setAttribute('y2', sy.toFixed(1));
    dotEl.setAttribute('cx', sx.toFixed(1)); dotEl.setAttribute('cy', sy.toFixed(1));
    ringEl.setAttribute('cx', sx.toFixed(1)); ringEl.setAttribute('cy', sy.toFixed(1));
    hitEl.setAttribute('cx', sx.toFixed(1)); hitEl.setAttribute('cy', sy.toFixed(1));
    ringEl.setAttribute('opacity', isLive ? '0.9' : '0');

    const lx = sx > plotX + plotW - 120 ? sx - 18 : sx + 18;
    const anchor = sx > plotX + plotW - 120 ? 'end' : 'start';
    const ly = sy < plotY + 42 ? sy + 28 : sy - 14;
    codeBadge.setAttribute('x', lx.toFixed(1));
    codeBadge.setAttribute('y', ly.toFixed(1));
    codeBadge.setAttribute('text-anchor', anchor);
    codeBadge.textContent = `${reg.code} (${vinClamped.toFixed(2)}V, ${vout.toFixed(2)}V)`;

    if (inv) inv.setState(reg.pMode, reg.nMode, vinClamped, vout);
    if (bannerTxt) {
      bannerTxt.textContent = reg.desc;
      bannerBg.setAttribute('stroke', reg.code === 'C' ? VLSI_COL.vtc : (reg.code === 'A' ? VLSI_COL.pmos : (reg.code === 'E' ? VLSI_COL.nmos : VLSI_COL.dim)));
    }
    return { vin: vinClamped, vout, reg };
  }

  function set(next) {
    if (next.r !== undefined) v.r = next.r;
    if (next.vin !== undefined) v.vin = Math.max(0, Math.min(vdd, next.vin));
    const st = drawState();
    listeners.forEach(fn => fn(v, st));
    return st;
  }

  function to(next, at, dur = 1.2, ease = io) {
    const startVin = v.vin;
    const startR = v.r;
    const targetVin = next.vin ?? startVin;
    const targetR = next.r ?? startR;
    return prog(q => {
      v.vin = startVin + (targetVin - startVin) * q;
      v.r = startR + (targetR - startR) * q;
      drawState();
    }, at, dur, ease);
  }

  // Pointer dragging on plot knob or plot area when live
  let dragging = false;
  function clientToVin(clientX) {
    const svg = root.ownerSVGElement;
    if (!svg) return v.vin;
    const pt = svg.createSVGPoint();
    pt.x = clientX; pt.y = 0;
    const loc = pt.matrixTransform(svg.getScreenCTM().inverse());
    return Math.max(0, Math.min(vdd, ((loc.x - plotX) / plotW) * vdd));
  }

  hitEl.addEventListener('pointerdown', e => {
    if (!isLive) return;
    e.stopPropagation();
    e.preventDefault();
    dragging = true;
    hitEl.setPointerCapture(e.pointerId);
    set({ vin: clientToVin(e.clientX) });
  });
  hitEl.addEventListener('pointermove', e => {
    if (!isLive || !dragging) return;
    e.stopPropagation();
    set({ vin: clientToVin(e.clientX) });
  });
  hitEl.addEventListener('pointerup', e => {
    if (!dragging) return;
    e.stopPropagation();
    dragging = false;
    try { hitEl.releasePointerCapture(e.pointerId); } catch {}
  });
  hitEl.addEventListener('click', e => { if (isLive) e.stopPropagation(); });

  function live(on) {
    isLive = !!on;
    hitEl.classList.toggle('live', isLive);
    if (isLive) {
      hitEl.setAttribute('tabindex', '0');
      hitEl.setAttribute('role', 'slider');
      hitEl.setAttribute('aria-label', '输入电压 Vin');
    } else {
      hitEl.removeAttribute('tabindex');
      dragging = false;
    }
    drawState();
  }

  function onChange(fn) { listeners.push(fn); }
  function state() {
    const vout = vlsiVout(v.vin, opts());
    return { vin: v.vin, vout, reg: vlsiRegion(v.vin, vout, opts()) };
  }

  drawState();
  return { root, v, set, to, live, onChange, state, px, py, inv, hitEl };
}

// Quiz question builder wrapping vlsiVtcExplorer (matches references/lessons/figures.md)
function vlsiVtcTask(fig, predicate, why, hintMsg, answerVin) {
  return (body, api) => {
    const status = document.createElement('div');
    status.style.cssText = 'margin:8px 0 4px;font-size:15px;color:#b5c4be;';
    const updateStatus = () => {
      const s = fig.state();
      status.textContent = `当前：Vin = ${s.vin.toFixed(2)} V，Vout = ${s.vout.toFixed(2)} V（${s.reg.code} 区：NMOS ${s.reg.nZh} / PMOS ${s.reg.pZh}）`;
    };
    body.appendChild(status);
    fig.live(true);
    updateStatus();
    fig.onChange(updateStatus);

    return {
      check() {
        const s = fig.state();
        const ok = !!predicate(fig.v, s);
        api.grade(ok, ok ? why : hintMsg);
      },
      reveal() {
        fig.set({ vin: answerVin });
        updateStatus();
      },
      lock() {
        fig.live(false);
      },
      key(e) {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
          e.preventDefault();
          fig.set({ vin: fig.v.vin - 0.04 });
          return true;
        }
        if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
          e.preventDefault();
          fig.set({ vin: fig.v.vin + 0.04 });
          return true;
        }
        return false;
      },
      hint: '拖动图上黄点或按 ← / → 调整 Vin，按 Enter 检查',
    };
  };
}

// Noise margin dual-column mapping diagram (Output nominal levels -> Acceptable input levels)
function vlsiNoiseMargin(parent, { x = 920, y = 170, w = 480, h = 440, vdd = 2.0, voh = 2.0, vol = 0.0, vih = 1.2, vil = 0.8 } = {}) {
  const g = G(parent);
  const xL = x + 90, xR = x + w - 90;
  const yy = val => y + h - (val / vdd) * h;

  // Column titles
  T(g, '前级输出电平', { x: xL, y: y - 24, size: 21, fill: VLSI_COL.chalk, weight: 700, anchor: 'middle' });
  T(g, '后级输入判别', { x: xR, y: y - 24, size: 21, fill: VLSI_COL.chalk, weight: 700, anchor: 'middle' });

  // Vertical bars
  mk('line', { x1: xL, y1: yy(vdd), x2: xL, y2: yy(0), stroke: VLSI_COL.dim, 'stroke-width': 5, 'stroke-linecap': 'round' }, g);
  mk('line', { x1: xR, y1: yy(vdd), x2: xR, y2: yy(0), stroke: VLSI_COL.dim, 'stroke-width': 5, 'stroke-linecap': 'round' }, g);

  // High valid & Low valid segments on right bar
  mk('line', { x1: xR, y1: yy(vdd), x2: xR, y2: yy(vih), stroke: VLSI_COL.good, 'stroke-width': 9, 'stroke-linecap': 'round' }, g);
  mk('line', { x1: xR, y1: yy(vil), x2: xR, y2: yy(0), stroke: VLSI_COL.good, 'stroke-width': 9, 'stroke-linecap': 'round' }, g);
  // Undefined segment on right bar
  mk('line', { x1: xR, y1: yy(vih), x2: xR, y2: yy(vil), stroke: VLSI_COL.bad, 'stroke-width': 9 }, g);

  // NM_H band
  const nmhG = G(g, { o: 0 });
  mk('rect', { x: xL + 4, y: yy(voh), width: xR - xL - 8, height: yy(vih) - yy(voh), fill: VLSI_COL.good, opacity: 0.24, stroke: VLSI_COL.good, 'stroke-width': 2 }, nmhG);
  T(nmhG, `NMH = ${(voh - vih).toFixed(1)} V`, { x: (xL + xR) / 2, y: (yy(voh) + yy(vih)) / 2 + 8, size: 23, fill: VLSI_COL.good, weight: 700, anchor: 'middle' });

  // Undefined band
  const undG = G(g, { o: 0 });
  mk('rect', { x: xL + 4, y: yy(vih), width: xR - xL - 8, height: yy(vil) - yy(vih), fill: VLSI_COL.bad, opacity: 0.20, stroke: VLSI_COL.bad, 'stroke-width': 2, 'stroke-dasharray': '6 5' }, undG);
  T(undG, '未定义区 (禁止进入)', { x: (xL + xR) / 2, y: (yy(vih) + yy(vil)) / 2 + 8, size: 21, fill: VLSI_COL.bad, weight: 700, anchor: 'middle' });

  // NM_L band
  const nmlG = G(g, { o: 0 });
  mk('rect', { x: xL + 4, y: yy(vil), width: xR - xL - 8, height: yy(vol) - yy(vil), fill: VLSI_COL.nmos, opacity: 0.24, stroke: VLSI_COL.nmos, 'stroke-width': 2 }, nmlG);
  T(nmlG, `NML = ${(vil - vol).toFixed(1)} V`, { x: (xL + xR) / 2, y: (yy(vil) + yy(vol)) / 2 + 8, size: 23, fill: VLSI_COL.nmos, weight: 700, anchor: 'middle' });

  // Level tick labels
  const tickL = (val, label, col) => {
    const ty = yy(val);
    mk('line', { x1: xL - 10, y1: ty, x2: xL + 10, y2: ty, stroke: col, 'stroke-width': 3 }, g);
    T(g, label, { x: xL - 16, y: ty + 7, size: 20, fill: col, weight: 700, anchor: 'end' });
  };
  const tickR = (val, label, col) => {
    const ty = yy(val);
    mk('line', { x1: xR - 10, y1: ty, x2: xR + 10, y2: ty, stroke: col, 'stroke-width': 3 }, g);
    T(g, label, { x: xR + 16, y: ty + 7, size: 20, fill: col, weight: 700, anchor: 'start' });
  };
  tickL(voh, `VOH (${voh.toFixed(1)}V)`, VLSI_COL.good);
  tickL(vol, `VOL (${vol.toFixed(1)}V)`, VLSI_COL.nmos);
  tickR(vih, `VIH (${vih.toFixed(1)}V)`, VLSI_COL.vtc);
  tickR(vil, `VIL (${vil.toFixed(1)}V)`, VLSI_COL.vtc);

  return { g, nmhG, undG, nmlG };
}

/* ==================== Batch 2: MOS Physics & Cross-Section (ch02+) ==================== */

// Body-effect threshold voltage: VT(VSB) = VT0 + gamma * (sqrt(phi2 + VSB) - sqrt(phi2))
function vlsiVt(vsb = 0, { vt0 = 0.4, gamma = 0.4, phi2 = 0.64 } = {}) {
  const safeVsb = Math.max(0, vsb);
  return vt0 + gamma * (Math.sqrt(phi2 + safeVsb) - Math.sqrt(phi2));
}

// Interactive NMOS physical cross-section following figures.md contract:
// .root, .v, .set({ vgs, vds, vsb }), .to(next, at, dur, ease), .live(on, { only }), .onChange(fn), .state(), .hitEl
function vlsiMosCrossSection(parent, {
  x = 400, y = 400, s = 1.0,
  vgs = 0.0, vds = 0.0, vsb = 0.0,
  vt0 = 0.4, gamma = 0.4, phi2 = 0.64,
  vgsMin = -1.0, vgsMax = 2.0,
  showSlider = true, showLabels = true, showBanner = true,
  bannerText = null,
} = {}) {
  const root = G(parent, { x, y, s });
  const v = { vgs, vds, vsb };
  const getVt = () => vlsiVt(v.vsb, { vt0, gamma, phi2 });

  // P-substrate body
  mk('rect', { x: -240, y: -25, width: 480, height: 145, rx: 10, fill: '#23332f', stroke: VLSI_COL.dim, 'stroke-width': 2.5 }, root);
  T(root, 'P 衬底 (P-Substrate)', { x: 0, y: 106, size: 17, fill: VLSI_COL.dim, anchor: 'middle' });

  // Dynamic depletion zone beneath gate (between source and drain, expanding with vgs & vsb)
  const depRect = mk('rect', { x: -135, y: -24, width: 270, height: 34, rx: 12, fill: '#16201d', stroke: VLSI_COL.purp, 'stroke-width': 2, 'stroke-dasharray': '6 5', opacity: 0.7 }, root);

  // Dynamic N-type inversion channel polygon (supports gradual tapering and drain pinch-off for ch03)
  const chanPoly = mk('polygon', { points: '-120,-24 120,-24 120,-10 -120,-10', fill: VLSI_COL.nmos, opacity: 0 }, root);
  // Pinch-off depletion gap highlight at drain end when VDS >= VGS - VT
  const pinchLine = mk('line', { x1: 96, y1: -16, x2: 122, y2: -16, stroke: VLSI_COL.vtc, 'stroke-width': 3, 'stroke-dasharray': '4 3', opacity: 0 }, root);

  // Charge symbol layer (rebuilt only on discrete state changes)
  const chargeG = G(root);
  const gateChargeG = G(root);

  // N+ Source & Drain diffusion wells
  mk('rect', { x: -222, y: -25, width: 104, height: 50, rx: 8, fill: '#1f4f66', stroke: VLSI_COL.nmos, 'stroke-width': 2.6 }, root);
  mk('rect', { x: 118, y: -25, width: 104, height: 50, rx: 8, fill: '#1f4f66', stroke: VLSI_COL.nmos, 'stroke-width': 2.6 }, root);
  T(root, 'N+ 源极 (S)', { x: -170, y: 6, size: 17, fill: VLSI_COL.chalk, weight: 700, anchor: 'middle' });
  T(root, 'N+ 漏极 (D)', { x: 170, y: 6, size: 17, fill: VLSI_COL.chalk, weight: 700, anchor: 'middle' });

  // SiO2 gate oxide
  mk('rect', { x: -124, y: -47, width: 248, height: 22, rx: 2, fill: '#f2efe6', 'fill-opacity': 0.22, stroke: VLSI_COL.chalk, 'stroke-width': 1.8 }, root);
  if (showLabels) T(root, 'SiO2', { x: 132, y: -30, size: 15, fill: VLSI_COL.dim, anchor: 'start' });

  // Gate electrode
  const gateRect = mk('rect', { x: -120, y: -82, width: 240, height: 35, rx: 5, fill: '#4b3b34', stroke: VLSI_COL.pmos, 'stroke-width': 2.6 }, root);
  T(root, '栅极 (Gate)', { x: 0, y: -58, size: 17, fill: VLSI_COL.pmos, weight: 700, anchor: 'middle' });

  // Terminals & leads
  mk('path', { d: 'M-170 -25 V-92 M0 -82 V-112 M170 -25 V-92 M0 120 V142', stroke: VLSI_COL.chalk, 'stroke-width': 3, 'stroke-linecap': 'round', fill: 'none' }, root);
  mk('circle', { cx: -170, cy: -92, r: 4.5, fill: COL.board, stroke: VLSI_COL.nmos, 'stroke-width': 2.6 }, root);
  mk('circle', { cx: 0, cy: -112, r: 4.5, fill: COL.board, stroke: VLSI_COL.pmos, 'stroke-width': 2.6 }, root);
  mk('circle', { cx: 170, cy: -92, r: 4.5, fill: COL.board, stroke: VLSI_COL.nmos, 'stroke-width': 2.6 }, root);
  mk('circle', { cx: 0, cy: 142, r: 4.5, fill: COL.board, stroke: VLSI_COL.dim, 'stroke-width': 2.6 }, root);

  const sLab = T(root, 'S (0 V)', { x: -170, y: -104, size: 17, fill: VLSI_COL.nmos, weight: 700, anchor: 'middle' });
  const gLab = T(root, 'VGS = 0.00 V', { x: 0, y: -124, size: 19, fill: VLSI_COL.vtc, weight: 700, anchor: 'middle' });
  const dLab = T(root, 'D (VDS)', { x: 170, y: -104, size: 17, fill: VLSI_COL.nmos, weight: 700, anchor: 'middle' });
  const bLab = T(root, 'B (VSB = 0.0 V)', { x: 0, y: 164, size: 17, fill: VLSI_COL.dim, weight: 600, anchor: 'middle' });

  // Status banner
  let bannerBg = null, bannerTxt = null;
  if (showBanner) {
    bannerBg = mk('rect', { x: -240, y: 178, width: 480, height: 42, rx: 10, fill: '#263833', stroke: VLSI_COL.vtc, 'stroke-width': 2, 'stroke-opacity': 0.55 }, root);
    bannerTxt = T(root, '', { x: 0, y: 206, size: 18, fill: VLSI_COL.chalk, weight: 600, anchor: 'middle' });
  }

  // Optional VGS interactive slider below banner
  const slX0 = -180, slX1 = 180, slY = showBanner ? 260 : 200;
  let slKnob = null, slRing = null, hitEl = null, slValTxt = null;
  const vgsToX = u => slX0 + ((u - vgsMin) / (vgsMax - vgsMin)) * (slX1 - slX0);
  if (showSlider) {
    mk('line', { x1: slX0, y1: slY, x2: slX1, y2: slY, stroke: VLSI_COL.dim, 'stroke-width': 6, 'stroke-linecap': 'round', opacity: 0.45 }, root);
    // Tick at VGS = 0 and VT0
    const xZero = vgsToX(0), xVt = vgsToX(vt0);
    mk('line', { x1: xZero, y1: slY - 9, x2: xZero, y2: slY + 9, stroke: VLSI_COL.dim, 'stroke-width': 2 }, root);
    T(root, '0V', { x: xZero, y: slY + 28, size: 14, fill: VLSI_COL.dim, anchor: 'middle' });
    mk('line', { x1: xVt, y1: slY - 9, x2: xVt, y2: slY + 9, stroke: VLSI_COL.vtc, 'stroke-width': 2 }, root);
    T(root, 'VT', { x: xVt, y: slY + 28, size: 14, fill: VLSI_COL.vtc, anchor: 'middle' });
    T(root, `${vgsMin.toFixed(1)}V`, { x: slX0 - 12, y: slY + 6, size: 15, fill: VLSI_COL.dim, anchor: 'end' });
    T(root, `${vgsMax.toFixed(1)}V`, { x: slX1 + 12, y: slY + 6, size: 15, fill: VLSI_COL.dim, anchor: 'start' });

    slRing = mk('circle', { cx: vgsToX(vgs), cy: slY, r: 17, fill: 'none', stroke: VLSI_COL.vtc, 'stroke-width': 2.5, 'stroke-dasharray': '4 4', opacity: 0 }, root);
    slKnob = mk('circle', { cx: vgsToX(vgs), cy: slY, r: 10, fill: VLSI_COL.vtc, stroke: COL.board, 'stroke-width': 3 }, root);
    hitEl = mk('circle', { cx: vgsToX(vgs), cy: slY, r: 28, fill: 'transparent', class: 'vlsi-knob-hit' }, root);
    slValTxt = T(root, '拖动调整 VGS', { x: 0, y: slY - 19, size: 14, fill: VLSI_COL.dim, anchor: 'middle', opacity: 0 });
  }

  let lastKey = '';
  let lastMode = '';
  let isLive = false;
  const listeners = [];

  function populateCharges(mode) {
    if (mode === lastMode) return;
    lastMode = mode;
    while (chargeG.firstChild) chargeG.removeChild(chargeG.firstChild);
    while (gateChargeG.firstChild) gateChargeG.removeChild(gateChargeG.firstChild);
    const xs = [-96, -64, -32, 0, 32, 64, 96];
    const gXs = [-102, -78, 78, 102]; // flank the '栅极 (Gate)' text cleanly
    if (mode === 'acc') {
      xs.forEach(cx => T(chargeG, '+', { x: cx, y: -6, size: 20, fill: VLSI_COL.pmos, weight: 700, anchor: 'middle' }));
      gXs.forEach(cx => T(gateChargeG, '−', { x: cx, y: -58, size: 17, fill: VLSI_COL.nmos, weight: 700, anchor: 'middle' }));
    } else if (mode === 'dep') {
      xs.forEach(cx => T(chargeG, '−', { x: cx, y: 8, size: 19, fill: VLSI_COL.purp, weight: 700, anchor: 'middle' }));
      gXs.forEach(cx => T(gateChargeG, '+', { x: cx, y: -58, size: 16, fill: VLSI_COL.pmos, weight: 700, anchor: 'middle' }));
    } else {
      gXs.forEach(cx => T(gateChargeG, '+', { x: cx, y: -58, size: 16, fill: VLSI_COL.pmos, weight: 700, anchor: 'middle' }));
    }
  }

  function state() {
    const vt = getVt();
    let mode = 'dep';
    let modeZh = '耗尽区';
    let mosReg = 'off';
    if (v.vgs < -0.005) { mode = 'acc'; modeZh = '积累区'; mosReg = 'off'; }
    else if (v.vgs < vt - 0.005) { mode = 'dep'; modeZh = '耗尽区'; mosReg = 'off'; }
    else {
      mode = 'inv';
      modeZh = '强反型';
      mosReg = (v.vds >= v.vgs - vt - 0.005 && v.vds > 0.005) ? 'sat' : 'lin';
    }
    return { vgs: v.vgs, vds: v.vds, vsb: v.vsb, vt, mode, modeZh, mosReg };
  }

  function drawState() {
    v.vgs = Math.round(Math.max(vgsMin, Math.min(vgsMax, v.vgs)) * 100) / 100;
    v.vds = Math.round(Math.max(0, Math.min(2.5, v.vds)) * 100) / 100;
    v.vsb = Math.round(Math.max(0, Math.min(2.0, v.vsb)) * 100) / 100;
    const st = state();
    const key = `${v.vgs.toFixed(2)}|${v.vds.toFixed(2)}|${v.vsb.toFixed(2)}|${isLive}`;
    if (key === lastKey) return st;
    lastKey = key;

    // Depletion depth expands with VGS (capped at strong inversion) and VSB
    const depBase = st.mode === 'acc' ? 10 : Math.min(48, 22 + Math.max(0, v.vgs) * 44);
    const depH = depBase + v.vsb * 34;
    depRect.setAttribute('height', depH.toFixed(1));
    depRect.setAttribute('opacity', st.mode === 'acc' ? '0.18' : '0.82');

    // Channel wedge
    if (st.mode === 'inv') {
      const vov = Math.max(0.05, v.vgs - st.vt);
      const tSrc = Math.min(24, 9 + vov * 9.5);
      const pinched = v.vds >= vov - 0.005 && v.vds > 0.01;
      const ratioD = pinched ? 0 : Math.max(0, 1 - v.vds / vov);
      const tDrn = pinched ? 0 : Math.max(3, tSrc * ratioD);
      const xPinch = pinched ? Math.max(35, 118 - Math.min(60, (v.vds - vov) * 32)) : 118;
      const pts = `-118,-24 118,-24 ${pinched ? `${xPinch.toFixed(1)},-24 ${xPinch.toFixed(1)},-22` : `118,${(-24 + tDrn).toFixed(1)}`} -118,${(-24 + tSrc).toFixed(1)}`;
      chanPoly.setAttribute('points', pts);
      chanPoly.setAttribute('opacity', '0.86');
      pinchLine.setAttribute('x1', xPinch.toFixed(1));
      pinchLine.setAttribute('x2', '118');
      pinchLine.setAttribute('opacity', pinched ? '0.95' : '0');
    } else {
      chanPoly.setAttribute('opacity', '0');
      pinchLine.setAttribute('opacity', '0');
    }

    populateCharges(st.mode);

    gLab.textContent = `VGS = ${v.vgs.toFixed(2)} V`;
    dLab.textContent = v.vds > 0.005 ? `D (${v.vds.toFixed(2)} V)` : 'D (0 V)';
    bLab.textContent = `B (VSB = ${v.vsb.toFixed(2)} V, VT = ${st.vt.toFixed(2)} V)`;
    gateRect.setAttribute('stroke', st.mode === 'inv' ? VLSI_COL.nmos : (st.mode === 'acc' ? VLSI_COL.pmos : VLSI_COL.vtc));

    if (bannerTxt) {
      let msg = bannerText;
      if (!msg) {
        if (st.mode === 'acc') msg = '积累区 (VGS < 0)：衬底表面聚集正电荷空穴';
        else if (st.mode === 'dep') msg = `耗尽区 (0 ≤ VGS < ${st.vt.toFixed(2)} V)：无自由电子沟道`;
        else if (st.mosReg === 'sat') msg = `强反型 · 饱和区：漏端夹断 (VDS ≥ VGS − VT)`;
        else msg = `强反型 · 导通沟道：源漏相连 (VT = ${st.vt.toFixed(2)} V)`;
      }
      bannerTxt.textContent = msg;
      bannerBg.setAttribute('stroke', st.mode === 'inv' ? VLSI_COL.nmos : (st.mode === 'acc' ? VLSI_COL.pmos : VLSI_COL.purp));
    }

    if (showSlider) {
      const kx = vgsToX(v.vgs);
      slKnob.setAttribute('cx', kx.toFixed(1));
      slRing.setAttribute('cx', kx.toFixed(1));
      hitEl.setAttribute('cx', kx.toFixed(1));
      slRing.setAttribute('opacity', isLive ? '0.9' : '0');
      slValTxt.setAttribute('opacity', isLive ? '0.9' : '0');
    }
    return st;
  }

  function set(next) {
    if (next.vgs !== undefined) v.vgs = next.vgs;
    if (next.vds !== undefined) v.vds = next.vds;
    if (next.vsb !== undefined) v.vsb = next.vsb;
    const st = drawState();
    listeners.forEach(fn => fn(v, st));
    return st;
  }

  function to(next, at, dur = 1.2, ease = io) {
    const sVgs = v.vgs, sVds = v.vds, sVsb = v.vsb;
    const tVgs = next.vgs ?? sVgs, tVds = next.vds ?? sVds, tVsb = next.vsb ?? sVsb;
    return prog(q => {
      v.vgs = sVgs + (tVgs - sVgs) * q;
      v.vds = sVds + (tVds - sVds) * q;
      v.vsb = sVsb + (tVsb - sVsb) * q;
      drawState();
    }, at, dur, ease);
  }

  let dragging = false;
  function clientToVgs(clientX) {
    const svg = root.ownerSVGElement;
    if (!svg) return v.vgs;
    const pt = svg.createSVGPoint();
    pt.x = clientX; pt.y = 0;
    const loc = pt.matrixTransform(root.getScreenCTM().inverse());
    return Math.max(vgsMin, Math.min(vgsMax, vgsMin + ((loc.x - slX0) / (slX1 - slX0)) * (vgsMax - vgsMin)));
  }

  if (hitEl) {
    hitEl.addEventListener('pointerdown', e => {
      if (!isLive) return;
      e.stopPropagation(); e.preventDefault();
      dragging = true;
      hitEl.setPointerCapture(e.pointerId);
      set({ vgs: clientToVgs(e.clientX) });
    });
    hitEl.addEventListener('pointermove', e => {
      if (!isLive || !dragging) return;
      e.stopPropagation();
      set({ vgs: clientToVgs(e.clientX) });
    });
    hitEl.addEventListener('pointerup', e => {
      if (!dragging) return;
      e.stopPropagation();
      dragging = false;
      try { hitEl.releasePointerCapture(e.pointerId); } catch {}
    });
    hitEl.addEventListener('click', e => { if (isLive) e.stopPropagation(); });
  }

  function live(on) {
    isLive = !!on;
    if (hitEl) {
      hitEl.classList.toggle('live', isLive);
      if (isLive) {
        hitEl.setAttribute('tabindex', '0');
        hitEl.setAttribute('role', 'slider');
        hitEl.setAttribute('aria-label', '栅源电压 VGS');
      } else {
        hitEl.removeAttribute('tabindex');
        dragging = false;
      }
    }
    drawState();
  }

  function onChange(fn) { listeners.push(fn); }

  drawState();
  return { root, v, set, to, live, onChange, state, hitEl, sLab, gLab, dLab, bLab };
}

function vlsiMosTask(fig, predicate, why, hintMsg, answerVgs) {
  return (body, api) => {
    const status = document.createElement('div');
    status.style.cssText = 'margin:8px 0 4px;font-size:15px;color:#b5c4be;';
    const updateStatus = () => {
      const s = fig.state();
      status.textContent = `当前：VGS = ${s.vgs.toFixed(2)} V（VT = ${s.vt.toFixed(2)} V → ${s.modeZh}）`;
    };
    body.appendChild(status);
    fig.live(true);
    updateStatus();
    fig.onChange(updateStatus);

    return {
      check() {
        const s = fig.state();
        const ok = !!predicate(fig.v, s);
        api.grade(ok, ok ? why : hintMsg);
      },
      reveal() {
        fig.set({ vgs: answerVgs });
        updateStatus();
      },
      lock() { fig.live(false); },
      key(e) {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
          e.preventDefault(); fig.set({ vgs: fig.v.vgs - 0.1 }); return true;
        }
        if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
          e.preventDefault(); fig.set({ vgs: fig.v.vgs + 0.1 }); return true;
        }
        return false;
      },
      hint: '拖动滑块或按 ← / → 调整 VGS，按 Enter 检查',
    };
  };
}

/* ==================== Batch 3: MOS I-V Explorer (ch03+) ==================== */

// Unified MOS drain current model (long-channel when vdsat = Infinity; short-channel when finite).
function vlsiMosId(vgs, vds, { vt = 0.4, kn = 1.0, lam = 0.0, vdsat = Infinity } = {}) {
  const vgt = vgs - vt;
  if (vgt <= 0 || vds <= 0) return 0;
  const vmin = Math.min(vgt, vds, vdsat);
  return kn * (vgt * vmin - 0.5 * vmin * vmin) * (1 + lam * vds);
}

// Linked NMOS Cross-section + ID-VDS curve explorer following figures.md contract:
// .root, .v, .set({ vgs, vds }), .to(next, at, dur, ease), .live(on), .onChange(fn), .state(), .hitEl, .cross
function vlsiMosIvExplorer(parent, {
  crossX = 335, crossY = 365, crossScale = 0.92,
  plotX = 720, plotY = 175, plotW = 470, plotH = 385,
  vt = 0.4, kn = 0.5, lam = 0.0, vdsat = Infinity,
  vgs = 1.6, vds = 0.4,
  maxVds = 2.0, maxId = 1.0,
  familyVgs = [1.0, 1.3, 1.6, 2.0],
  showCross = true, showBoundary = true, showReadout = true,
  readoutX = 955, readoutY = 678,
} = {}) {
  const root = G(parent);
  const v = { vgs, vds };
  const opts = () => ({ vt, kn, lam, vdsat });

  const cross = showCross ? vlsiMosCrossSection(root, {
    x: crossX, y: crossY, s: crossScale, vgs, vds, vsb: 0, vt0: vt, showSlider: false, showBanner: true,
  }) : null;

  const pg = G(root);
  const px = u => plotX + (u / maxVds) * plotW;
  const py = id => plotY + plotH - (id / maxId) * plotH;

  // Grid lines
  for (let i = 1; i <= 4; i++) {
    const vx = (maxVds * i) / 4, vy = (maxId * i) / 4;
    mk('line', { x1: px(vx), y1: plotY, x2: px(vx), y2: plotY + plotH, stroke: VLSI_COL.dim, 'stroke-opacity': 0.14, 'stroke-width': 1.4 }, pg);
    mk('line', { x1: plotX, y1: py(vy), x2: plotX + plotW, y2: py(vy), stroke: VLSI_COL.dim, 'stroke-opacity': 0.14, 'stroke-width': 1.4 }, pg);
  }
  // Axes
  mk('path', { d: `M${plotX} ${plotY} V${plotY + plotH} H${plotX + plotW}`, stroke: VLSI_COL.chalk, 'stroke-width': 2.6, fill: 'none' }, pg);
  for (let i = 0; i <= 4; i++) {
    const vx = (maxVds * i) / 4;
    mk('line', { x1: px(vx), y1: plotY + plotH, x2: px(vx), y2: plotY + plotH + 7, stroke: VLSI_COL.chalk, 'stroke-width': 2 }, pg);
    T(pg, vx.toFixed(1), { x: px(vx), y: plotY + plotH + 28, size: 17, fill: VLSI_COL.dim, anchor: 'middle' });
    if (i > 0) {
      const vy = (maxId * i) / 4;
      mk('line', { x1: plotX - 7, y1: py(vy), x2: plotX, y2: py(vy), stroke: VLSI_COL.chalk, 'stroke-width': 2 }, pg);
      T(pg, vy.toFixed(2), { x: plotX - 12, y: py(vy) + 6, size: 17, fill: VLSI_COL.dim, anchor: 'end' });
    }
  }
  T(pg, 'VDS (V)', { x: plotX + plotW * 0.5, y: plotY + plotH + 54, size: 19, fill: VLSI_COL.chalk, weight: 600, anchor: 'middle' });
  T(pg, 'ID (mA)', { x: plotX - 10, y: plotY - 14, size: 19, fill: VLSI_COL.nmos, weight: 700, anchor: 'start' });

  // Parabolic pinch-off boundary VDS = VGS - VT
  if (showBoundary && !Number.isFinite(vdsat)) {
    const bPts = [];
    for (let i = 0; i <= 50; i++) {
      const u = (maxVds * i) / 50;
      const ib = 0.5 * kn * u * u * (1 + lam * u);
      if (ib <= maxId * 1.02) bPts.push([u, Math.min(maxId, ib)]);
    }
    const bd = bPts.map(([u, y0], i) => `${i ? 'L' : 'M'}${px(u).toFixed(1)} ${py(y0).toFixed(1)}`).join(' ');
    mk('path', { d: bd, stroke: VLSI_COL.vtc, 'stroke-width': 2.2, 'stroke-dasharray': '7 6', fill: 'none', opacity: 0.7 }, pg);
  }

  // Family background curves
  familyVgs.forEach(vg => {
    const pts = [];
    for (let i = 0; i <= 70; i++) {
      const u = (maxVds * i) / 70;
      pts.push([u, Math.min(maxId, vlsiMosId(vg, u, opts()))]);
    }
    const d = pts.map(([u, y0], i) => `${i ? 'L' : 'M'}${px(u).toFixed(1)} ${py(y0).toFixed(1)}`).join(' ');
    mk('path', { d, stroke: VLSI_COL.dim, 'stroke-width': 2, fill: 'none', opacity: 0.35 }, pg);
  });

  // Active highlighted curve for current v.vgs
  const activeCurve = mk('path', { d: '', stroke: VLSI_COL.nmos, 'stroke-width': 4.4, 'stroke-linecap': 'round', fill: 'none' }, pg);

  // Dashed projection guides
  const gx = mk('line', { x1: 0, y1: 0, x2: 0, y2: plotY + plotH, stroke: VLSI_COL.vtc, 'stroke-width': 2, 'stroke-dasharray': '5 5', opacity: 0.75 }, pg);
  const gy = mk('line', { x1: plotX, y1: 0, x2: 0, y2: 0, stroke: VLSI_COL.vtc, 'stroke-width': 2, 'stroke-dasharray': '5 5', opacity: 0.75 }, pg);

  // Draggable operating point knob
  const ringEl = mk('circle', { cx: 0, cy: 0, r: 17, fill: 'none', stroke: VLSI_COL.vtc, 'stroke-width': 2.5, 'stroke-dasharray': '4 4', opacity: 0 }, pg);
  const dotEl = mk('circle', { cx: 0, cy: 0, r: 9, fill: VLSI_COL.vtc, stroke: COL.board, 'stroke-width': 3 }, pg);
  const hitEl = mk('circle', { cx: 0, cy: 0, r: 28, fill: 'transparent', class: 'vlsi-knob-hit' }, pg);
  const ptBadge = T(pg, '', { x: 0, y: 0, size: 17, fill: VLSI_COL.vtc, weight: 700, anchor: 'start' });

  const readoutTxt = showReadout ? T(root, '', { x: readoutX, y: readoutY, size: 20, fill: VLSI_COL.vtc, weight: 700, anchor: 'middle' }) : null;

  let lastVgs = null;
  let lastKey = '';
  let isLive = false;
  const listeners = [];

  function state() {
    const id = vlsiMosId(v.vgs, v.vds, opts());
    const vgt = v.vgs - vt;
    let reg = 'lin', regZh = '线性区';
    if (vgt <= 0.005) { reg = 'off'; regZh = '截止区'; }
    else if (v.vds >= Math.min(vgt, vdsat) - 0.005) {
      reg = 'sat';
      regZh = vdsat < vgt - 0.005 ? '速度饱和区' : '饱和区';
    }
    return { vgs: v.vgs, vds: v.vds, vgt, id, reg, regZh };
  }

  function redrawCurve() {
    const rVgs = Math.round(v.vgs * 100) / 100;
    if (lastVgs === rVgs) return;
    lastVgs = rVgs;
    const pts = [];
    for (let i = 0; i <= 80; i++) {
      const u = (maxVds * i) / 80;
      pts.push([u, Math.min(maxId, vlsiMosId(rVgs, u, opts()))]);
    }
    activeCurve.setAttribute('d', pts.map(([u, y0], i) => `${i ? 'L' : 'M'}${px(u).toFixed(1)} ${py(y0).toFixed(1)}`).join(' '));
  }

  function drawState() {
    v.vgs = Math.round(Math.max(0, Math.min(2.5, v.vgs)) * 100) / 100;
    v.vds = Math.round(Math.max(0, Math.min(maxVds, v.vds)) * 100) / 100;
    redrawCurve();
    const st = state();
    const key = `${v.vgs.toFixed(2)}|${v.vds.toFixed(2)}|${isLive}`;
    if (key === lastKey) return st;
    lastKey = key;

    const sx = px(v.vds), sy = py(Math.min(maxId, st.id));
    gx.setAttribute('x1', sx.toFixed(1)); gx.setAttribute('y1', sy.toFixed(1)); gx.setAttribute('x2', sx.toFixed(1));
    gy.setAttribute('y1', sy.toFixed(1)); gy.setAttribute('x2', sx.toFixed(1)); gy.setAttribute('y2', sy.toFixed(1));
    dotEl.setAttribute('cx', sx.toFixed(1)); dotEl.setAttribute('cy', sy.toFixed(1));
    ringEl.setAttribute('cx', sx.toFixed(1)); ringEl.setAttribute('cy', sy.toFixed(1));
    hitEl.setAttribute('cx', sx.toFixed(1)); hitEl.setAttribute('cy', sy.toFixed(1));
    ringEl.setAttribute('opacity', isLive ? '0.9' : '0');

    const col = st.reg === 'sat' ? VLSI_COL.vtc : (st.reg === 'off' ? VLSI_COL.bad : VLSI_COL.nmos);
    activeCurve.setAttribute('stroke', col);
    ptBadge.setAttribute('x', (sx > plotX + plotW - 140 ? sx - 14 : sx + 14).toFixed(1));
    ptBadge.setAttribute('y', (sy < plotY + 34 ? sy + 28 : sy - 14).toFixed(1));
    ptBadge.setAttribute('text-anchor', sx > plotX + plotW - 140 ? 'end' : 'start');
    ptBadge.textContent = `${st.regZh} (${v.vds.toFixed(2)}V)`;
    ptBadge.setAttribute('fill', col);

    if (cross) cross.set({ vgs: v.vgs, vds: v.vds, vsb: 0 });
    if (readoutTxt) {
      readoutTxt.textContent = `VGS=${v.vgs.toFixed(2)}V, VDS=${v.vds.toFixed(2)}V → ID=${st.id.toFixed(2)} mA（${st.regZh}）`;
      readoutTxt.setAttribute('fill', col);
    }
    return st;
  }

  function set(next) {
    if (next.vgs !== undefined) v.vgs = next.vgs;
    if (next.vds !== undefined) v.vds = next.vds;
    const st = drawState();
    listeners.forEach(fn => fn(v, st));
    return st;
  }

  function to(next, at, dur = 1.2, ease = io) {
    const sVgs = v.vgs, sVds = v.vds;
    const tVgs = next.vgs ?? sVgs, tVds = next.vds ?? sVds;
    return prog(q => {
      v.vgs = sVgs + (tVgs - sVgs) * q;
      v.vds = sVds + (tVds - sVds) * q;
      drawState();
    }, at, dur, ease);
  }

  let dragging = false;
  function clientToVds(clientX) {
    const svg = root.ownerSVGElement;
    if (!svg) return v.vds;
    const pt = svg.createSVGPoint();
    pt.x = clientX; pt.y = 0;
    const loc = pt.matrixTransform(svg.getScreenCTM().inverse());
    return Math.max(0, Math.min(maxVds, ((loc.x - plotX) / plotW) * maxVds));
  }

  hitEl.addEventListener('pointerdown', e => {
    if (!isLive) return;
    e.stopPropagation(); e.preventDefault();
    dragging = true;
    hitEl.setPointerCapture(e.pointerId);
    set({ vds: clientToVds(e.clientX) });
  });
  hitEl.addEventListener('pointermove', e => {
    if (!isLive || !dragging) return;
    e.stopPropagation();
    set({ vds: clientToVds(e.clientX) });
  });
  hitEl.addEventListener('pointerup', e => {
    if (!dragging) return;
    e.stopPropagation();
    dragging = false;
    try { hitEl.releasePointerCapture(e.pointerId); } catch {}
  });
  hitEl.addEventListener('click', e => { if (isLive) e.stopPropagation(); });

  function live(on) {
    isLive = !!on;
    hitEl.classList.toggle('live', isLive);
    if (isLive) {
      hitEl.setAttribute('tabindex', '0');
      hitEl.setAttribute('role', 'slider');
      hitEl.setAttribute('aria-label', '漏源电压 VDS');
    } else {
      hitEl.removeAttribute('tabindex');
      dragging = false;
    }
    drawState();
  }

  function onChange(fn) { listeners.push(fn); }

  drawState();
  return { root, v, set, to, live, onChange, state, hitEl, cross, px, py };
}

function vlsiMosIvTask(fig, predicate, why, hintMsg, answerVds) {
  return (body, api) => {
    const status = document.createElement('div');
    status.style.cssText = 'margin:8px 0 4px;font-size:15px;color:#b5c4be;';
    const updateStatus = () => {
      const s = fig.state();
      status.textContent = `当前：VGS = ${s.vgs.toFixed(2)} V，VDS = ${s.vds.toFixed(2)} V（ID = ${s.id.toFixed(2)} mA → ${s.regZh}）`;
    };
    body.appendChild(status);
    fig.live(true);
    updateStatus();
    fig.onChange(updateStatus);

    return {
      check() {
        const s = fig.state();
        const ok = !!predicate(fig.v, s);
        api.grade(ok, ok ? why : hintMsg);
      },
      reveal() {
        fig.set({ vds: answerVds });
        updateStatus();
      },
      lock() { fig.live(false); },
      key(e) {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
          e.preventDefault(); fig.set({ vds: fig.v.vds - 0.1 }); return true;
        }
        if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
          e.preventDefault(); fig.set({ vds: fig.v.vds + 0.1 }); return true;
        }
        return false;
      },
      hint: '拖动图上黄点或按 ← / → 调整 VDS，按 Enter 检查',
    };
  };
}

/* ==================== Batch 4: MOS Gate Capacitance Explorer (ch04+) ==================== */

// Compute normalized gate-to-channel capacitance fractions (CGCB, CGCS, CGCD) in units of Cox*W*L
// across cut-off (VGS < VT), linear (VT <= VGS, small VDS), and saturation (typical fixed VDS=0.8 V).
function vlsiCapFractions(vgs, { vt = 0.4, vds = 0.8 } = {}) {
  // Smooth pedagogical transitions aligned to cut-off / saturation / linear zones on VGS axis
  // (at fixed VDS > 0: VGS < VT -> cut-off; VT <= VGS < VT+VDS -> sat; VGS >= VT+VDS -> linear)
  if (vgs < vt) return { cgcb: 1.0, cgcs: 0.0, cgcd: 0.0, reg: 'off', regZh: '截止区' };
  if (vgs < vt + vds) return { cgcb: 0.0, cgcs: 2 / 3, cgcd: 0.0, reg: 'sat', regZh: '饱和区' };
  return { cgcb: 0.0, cgcs: 0.5, cgcd: 0.5, reg: 'lin', regZh: '线性区' };
}

// Interactive MOS Gate-Channel Capacitance explorer following figures.md contract:
// .root, .v, .set({ vgs }), .to(next, at, dur, ease), .live(on), .onChange(fn), .state(), .hitEl
function vlsiMosCapExplorer(parent, {
  plotX = 140, plotY = 185, plotW = 540, plotH = 370,
  barX = 760, barY = 185, barW = 430, barH = 370,
  vt = 0.4, vds = 0.8, vgsMin = 0.0, vgsMax = 2.0, vgs = 0.2,
  showReadout = true, readoutX = 670, readoutY = 676,
} = {}) {
  const root = G(parent);
  const v = { vgs };
  const px = u => plotX + ((u - vgsMin) / (vgsMax - vgsMin)) * plotW;
  const py = f => plotY + plotH - (f / 1.15) * plotH;

  // Background region bands on plot
  const offBand = mk('rect', { x: px(0), y: plotY, width: px(vt) - px(0), height: plotH, fill: VLSI_COL.purp, opacity: 0.08 }, root);
  const satBand = mk('rect', { x: px(vt), y: plotY, width: px(vt + vds) - px(vt), height: plotH, fill: VLSI_COL.vtc, opacity: 0.08 }, root);
  const linBand = mk('rect', { x: px(vt + vds), y: plotY, width: px(vgsMax) - px(vt + vds), height: plotH, fill: VLSI_COL.nmos, opacity: 0.08 }, root);
  T(root, '截止', { x: (px(0) + px(vt)) / 2, y: plotY + 26, size: 17, fill: VLSI_COL.purp, weight: 700, anchor: 'middle' });
  T(root, '饱和 (夹断)', { x: (px(vt) + px(vt + vds)) / 2, y: plotY + 26, size: 17, fill: VLSI_COL.vtc, weight: 700, anchor: 'middle' });
  T(root, '线性 (贯通)', { x: (px(vt + vds) + px(vgsMax)) / 2, y: plotY + 26, size: 17, fill: VLSI_COL.nmos, weight: 700, anchor: 'middle' });

  // Axes
  mk('path', { d: `M${plotX} ${plotY} V${plotY + plotH} H${plotX + plotW}`, stroke: VLSI_COL.chalk, 'stroke-width': 2.6, fill: 'none' }, root);
  [0, 0.4, 0.8, 1.2, 1.6, 2.0].forEach(u => {
    mk('line', { x1: px(u), y1: plotY + plotH, x2: px(u), y2: plotY + plotH + 7, stroke: VLSI_COL.chalk, 'stroke-width': 2 }, root);
    T(root, u.toFixed(1), { x: px(u), y: plotY + plotH + 28, size: 16, fill: VLSI_COL.dim, anchor: 'middle' });
  });
  [[0.5, '1/2'], [2 / 3, '2/3'], [1.0, '1.0']].forEach(([val, lbl]) => {
    mk('line', { x1: plotX - 7, y1: py(val), x2: plotX, y2: py(val), stroke: VLSI_COL.chalk, 'stroke-width': 2 }, root);
    mk('line', { x1: plotX, y1: py(val), x2: plotX + plotW, y2: py(val), stroke: VLSI_COL.dim, 'stroke-opacity': 0.16, 'stroke-dasharray': '5 5' }, root);
    T(root, lbl, { x: plotX - 12, y: py(val) + 6, size: 16, fill: VLSI_COL.dim, anchor: 'end' });
  });
  T(root, 'VGS (V)（固定 VDS = 0.8 V）', { x: plotX + plotW / 2, y: plotY + plotH + 54, size: 18, fill: VLSI_COL.chalk, weight: 600, anchor: 'middle' });
  T(root, 'C / (CoxWL)', { x: plotX - 8, y: plotY - 14, size: 18, fill: VLSI_COL.chalk, weight: 700, anchor: 'start' });

  // Step-like curves for CGCB, CGCS, CGCD
  const dCgcb = `M${px(0)} ${py(1.0)} H${px(vt)} V${py(0)} H${px(vgsMax)}`;
  const dCgcs = `M${px(0)} ${py(0)} H${px(vt)} V${py(2 / 3)} H${px(vt + vds)} V${py(0.5)} H${px(vgsMax)}`;
  const dCgcd = `M${px(0)} ${py(0)} H${px(vt + vds)} V${py(0.5)} H${px(vgsMax)}`;
  mk('path', { d: dCgcb, stroke: VLSI_COL.purp, 'stroke-width': 4, fill: 'none' }, root);
  mk('path', { d: dCgcs, stroke: VLSI_COL.nmos, 'stroke-width': 4, fill: 'none' }, root);
  mk('path', { d: dCgcd, stroke: VLSI_COL.pmos, 'stroke-width': 3.5, 'stroke-dasharray': '8 5', fill: 'none' }, root);

  // Draggable vertical cursor + knob
  const curLine = mk('line', { x1: px(vgs), y1: plotY, x2: px(vgs), y2: plotY + plotH, stroke: VLSI_COL.vtc, 'stroke-width': 3, 'stroke-dasharray': '6 4' }, root);
  const ringEl = mk('circle', { cx: px(vgs), cy: plotY + plotH, r: 17, fill: 'none', stroke: VLSI_COL.vtc, 'stroke-width': 2.5, 'stroke-dasharray': '4 4', opacity: 0 }, root);
  const knobEl = mk('circle', { cx: px(vgs), cy: plotY + plotH, r: 9.5, fill: VLSI_COL.vtc, stroke: COL.board, 'stroke-width': 3 }, root);
  const hitEl = mk('circle', { cx: px(vgs), cy: plotY + plotH, r: 28, fill: 'transparent', class: 'vlsi-knob-hit' }, root);

  // Right-side dynamic bar chart card
  mk('rect', { x: barX, y: barY, width: barW, height: barH, rx: 14, fill: '#243530', stroke: VLSI_COL.dim, 'stroke-width': 2.2, 'stroke-opacity': 0.7 }, root);
  T(root, '栅-沟道电容分布（占 CoxWL）', { x: barX + barW / 2, y: barY + 42, size: 21, fill: VLSI_COL.chalk, weight: 700, anchor: 'middle' });

  const bars = [
    { lbl: 'CGCB', sub: '栅-衬底', col: VLSI_COL.purp, cx: barX + 86 },
    { lbl: 'CGCS', sub: '栅-源', col: VLSI_COL.nmos, cx: barX + 215 },
    { lbl: 'CGCD', sub: '栅-漏', col: VLSI_COL.pmos, cx: barX + 344 },
  ];
  const barTop = barY + 86, barMaxH = 190, barBase = barTop + barMaxH;
  const barRects = [], barVals = [];
  bars.forEach(b => {
    mk('rect', { x: b.cx - 38, y: barTop, width: 76, height: barMaxH, rx: 8, fill: '#1a2723', stroke: VLSI_COL.dim, 'stroke-opacity': 0.25 }, root);
    const r = mk('rect', { x: b.cx - 38, y: barBase, width: 76, height: 0, rx: 8, fill: b.col, opacity: 0.85 }, root);
    const vtTxt = T(root, '0', { x: b.cx, y: barBase - 12, size: 19, fill: b.col, weight: 700, anchor: 'middle' });
    T(root, b.lbl, { x: b.cx, y: barBase + 32, size: 19, fill: b.col, weight: 700, anchor: 'middle' });
    T(root, b.sub, { x: b.cx, y: barBase + 56, size: 16, fill: VLSI_COL.dim, anchor: 'middle' });
    barRects.push(r); barVals.push(vtTxt);
  });

  const readoutTxt = showReadout ? T(root, '', { x: readoutX, y: readoutY, size: 20, fill: VLSI_COL.vtc, weight: 700, anchor: 'middle' }) : null;

  let lastKey = '';
  let isLive = false;
  const listeners = [];

  function state() {
    const f = vlsiCapFractions(v.vgs, { vt, vds });
    return { vgs: v.vgs, ...f, total: f.cgcb + f.cgcs + f.cgcd };
  }

  function drawState() {
    v.vgs = Math.round(Math.max(vgsMin, Math.min(vgsMax, v.vgs)) * 100) / 100;
    const st = state();
    const key = `${v.vgs.toFixed(2)}|${isLive}`;
    if (key === lastKey) return st;
    lastKey = key;

    const sx = px(v.vgs);
    curLine.setAttribute('x1', sx.toFixed(1)); curLine.setAttribute('x2', sx.toFixed(1));
    knobEl.setAttribute('cx', sx.toFixed(1));
    ringEl.setAttribute('cx', sx.toFixed(1));
    hitEl.setAttribute('cx', sx.toFixed(1));
    ringEl.setAttribute('opacity', isLive ? '0.9' : '0');

    offBand.setAttribute('opacity', st.reg === 'off' ? '0.18' : '0.06');
    satBand.setAttribute('opacity', st.reg === 'sat' ? '0.18' : '0.06');
    linBand.setAttribute('opacity', st.reg === 'lin' ? '0.18' : '0.06');

    const vals = [st.cgcb, st.cgcs, st.cgcd];
    const lbls = st.reg === 'off' ? ['1.0', '0', '0'] : (st.reg === 'sat' ? ['0', '2/3', '0'] : ['0', '1/2', '1/2']);
    vals.forEach((fv, i) => {
      const h = fv * barMaxH;
      barRects[i].setAttribute('y', (barBase - h).toFixed(1));
      barRects[i].setAttribute('height', h.toFixed(1));
      put(barVals[i], { x: bars[i].cx, y: barBase - h - 10 });
      barVals[i].textContent = lbls[i];
    });

    if (readoutTxt) {
      readoutTxt.textContent = `VGS = ${v.vgs.toFixed(2)} V（${st.regZh}）→ CGC 总计 = ${st.reg === 'sat' ? '2/3' : '1.0'} · CoxWL`;
      readoutTxt.setAttribute('fill', st.reg === 'off' ? VLSI_COL.purp : (st.reg === 'sat' ? VLSI_COL.vtc : VLSI_COL.nmos));
    }
    return st;
  }

  function set(next) {
    if (next.vgs !== undefined) v.vgs = next.vgs;
    const st = drawState();
    listeners.forEach(fn => fn(v, st));
    return st;
  }

  function to(next, at, dur = 1.2, ease = io) {
    const sVgs = v.vgs, tVgs = next.vgs ?? sVgs;
    return prog(q => { v.vgs = sVgs + (tVgs - sVgs) * q; drawState(); }, at, dur, ease);
  }

  let dragging = false;
  function clientToVgs(clientX) {
    const svg = root.ownerSVGElement;
    if (!svg) return v.vgs;
    const pt = svg.createSVGPoint();
    pt.x = clientX; pt.y = 0;
    const loc = pt.matrixTransform(svg.getScreenCTM().inverse());
    return Math.max(vgsMin, Math.min(vgsMax, vgsMin + ((loc.x - plotX) / plotW) * (vgsMax - vgsMin)));
  }

  hitEl.addEventListener('pointerdown', e => {
    if (!isLive) return;
    e.stopPropagation(); e.preventDefault();
    dragging = true;
    hitEl.setPointerCapture(e.pointerId);
    set({ vgs: clientToVgs(e.clientX) });
  });
  hitEl.addEventListener('pointermove', e => {
    if (!isLive || !dragging) return;
    e.stopPropagation();
    set({ vgs: clientToVgs(e.clientX) });
  });
  hitEl.addEventListener('pointerup', e => {
    if (!dragging) return;
    e.stopPropagation();
    dragging = false;
    try { hitEl.releasePointerCapture(e.pointerId); } catch {}
  });
  hitEl.addEventListener('click', e => { if (isLive) e.stopPropagation(); });

  function live(on) {
    isLive = !!on;
    hitEl.classList.toggle('live', isLive);
    if (isLive) {
      hitEl.setAttribute('tabindex', '0');
      hitEl.setAttribute('role', 'slider');
      hitEl.setAttribute('aria-label', '栅源电压 VGS');
    } else {
      hitEl.removeAttribute('tabindex');
      dragging = false;
    }
    drawState();
  }

  function onChange(fn) { listeners.push(fn); }

  drawState();
  return { root, v, set, to, live, onChange, state, hitEl, px, py };
}

function vlsiCapTask(fig, predicate, why, hintMsg, answerVgs) {
  return (body, api) => {
    const status = document.createElement('div');
    status.style.cssText = 'margin:8px 0 4px;font-size:15px;color:#b5c4be;';
    const updateStatus = () => {
      const s = fig.state();
      status.textContent = `当前：VGS = ${s.vgs.toFixed(2)} V（${s.regZh}，CGCB=${s.cgcb > 0 ? '1' : '0'}, CGCS=${s.reg === 'sat' ? '2/3' : (s.reg === 'lin' ? '1/2' : '0')}, CGCD=${s.cgcd > 0 ? '1/2' : '0'}）`;
    };
    body.appendChild(status);
    fig.live(true);
    updateStatus();
    fig.onChange(updateStatus);

    return {
      check() {
        const s = fig.state();
        const ok = !!predicate(fig.v, s);
        api.grade(ok, ok ? why : hintMsg);
      },
      reveal() {
        fig.set({ vgs: answerVgs });
        updateStatus();
      },
      lock() { fig.live(false); },
      key(e) {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
          e.preventDefault(); fig.set({ vgs: fig.v.vgs - 0.1 }); return true;
        }
        if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
          e.preventDefault(); fig.set({ vgs: fig.v.vgs + 0.1 }); return true;
        }
        return false;
      },
      hint: '拖动图上黄点或按 ← / → 调整 VGS，按 Enter 检查',
    };
  };
}

/* ==================== Batch 5: Inverter Chain Optimizer (ch06+) ==================== */

// Interactive inverter chain sizing explorer: F = 64, gamma = 1, N in [1..6].
// Upper zone shows scaled inverter chain symbols; lower zone shows normalized delay N*(1 + f/gamma).
function vlsiChainExplorer(parent, {
  x = 80, y = 165, w = 1440, h = 490,
  F = 64, gamma = 1.0, N = 1, minN = 1, maxN = 6,
  showReadout = true,
} = {}) {
  const root = G(parent);
  const v = { N };

  // Card backgrounds
  mk('rect', { x, y, width: w, height: 175, rx: 14, fill: '#243530', stroke: VLSI_COL.nmos, 'stroke-width': 2.2, 'stroke-opacity': 0.65 }, root);
  mk('rect', { x, y: y + 195, width: w, height: h - 195, rx: 14, fill: '#243530', stroke: VLSI_COL.vtc, 'stroke-width': 2.2, 'stroke-opacity': 0.65 }, root);
  const chainTitle = T(root, '', { x: x + 28, y: y + 36, size: 21, fill: VLSI_COL.nmos, weight: 700 });
  const chainG = G(root);

  // Lower delay vs N plot
  const plotX = x + 100, plotY = y + 235, plotW = w - 165, plotH = h - 305;
  const maxDelay = F + 10; // at N=1, F=64, gamma=1 -> D = 65
  const px = n => plotX + ((n - minN) / (maxN - minN)) * plotW;
  const py = d => plotY + plotH - (Math.min(maxDelay, d) / maxDelay) * plotH;

  const delayAt = n => {
    const f = Math.pow(F, 1 / n);
    return { n, f, d: n * (1 + f / gamma) };
  };

  // Grid & axes
  [0, 20, 40, 60].forEach(dv => {
    mk('line', { x1: plotX, y1: py(dv), x2: plotX + plotW, y2: py(dv), stroke: VLSI_COL.dim, 'stroke-opacity': 0.14, 'stroke-width': 1.4 }, root);
    T(root, String(dv), { x: plotX - 14, y: py(dv) + 6, size: 16, fill: VLSI_COL.dim, anchor: 'end' });
  });
  mk('path', { d: `M${plotX} ${plotY} V${plotY + plotH} H${plotX + plotW}`, stroke: VLSI_COL.chalk, 'stroke-width': 2.5, fill: 'none' }, root);
  T(root, '归一化延时 tp / tp0', { x: plotX - 8, y: plotY - 12, size: 17, fill: VLSI_COL.vtc, weight: 700 });
  T(root, '级数 N', { x: plotX + plotW / 2, y: plotY + plotH + 44, size: 17, fill: VLSI_COL.chalk, weight: 600, anchor: 'middle' });

  // Continuous theoretical curve
  const pts = [];
  for (let i = 0; i <= 60; i++) {
    const n = minN + ((maxN - minN) * i) / 60;
    pts.push([n, delayAt(n).d]);
  }
  mk('path', { d: pts.map(([a, b], i) => `${i ? 'L' : 'M'}${px(a).toFixed(1)} ${py(b).toFixed(1)}`).join(' '), stroke: VLSI_COL.dim, 'stroke-width': 3, fill: 'none', opacity: 0.7 }, root);

  // Integer sample points
  for (let n = minN; n <= maxN; n++) {
    const st = delayAt(n);
    mk('line', { x1: px(n), y1: plotY + plotH, x2: px(n), y2: plotY + plotH + 6, stroke: VLSI_COL.chalk, 'stroke-width': 2 }, root);
    T(root, `N=${n}`, { x: px(n), y: plotY + plotH + 26, size: 16, fill: VLSI_COL.dim, anchor: 'middle' });
    mk('circle', { cx: px(n), cy: py(st.d), r: 6, fill: VLSI_COL.dim, stroke: COL.board, 'stroke-width': 2 }, root);
  }

  // Highlighted active knob
  const guideV = mk('line', { x1: px(N), y1: plotY, x2: px(N), y2: plotY + plotH, stroke: VLSI_COL.vtc, 'stroke-width': 2, 'stroke-dasharray': '5 5', opacity: 0.75 }, root);
  const ringEl = mk('circle', { cx: px(N), cy: py(delayAt(N).d), r: 18, fill: 'none', stroke: VLSI_COL.vtc, 'stroke-width': 2.5, 'stroke-dasharray': '4 4', opacity: 0 }, root);
  const knobEl = mk('circle', { cx: px(N), cy: py(delayAt(N).d), r: 10, fill: VLSI_COL.vtc, stroke: COL.board, 'stroke-width': 3 }, root);
  const hitEl = mk('circle', { cx: px(N), cy: py(delayAt(N).d), r: 30, fill: 'transparent', class: 'vlsi-knob-hit' }, root);
  const ptLbl = T(root, '', { x: 0, y: 0, size: 17, fill: VLSI_COL.vtc, weight: 700, anchor: 'middle' });

  const readoutTxt = showReadout ? T(root, '', { x: x + w / 2, y: y + h + 34, size: 20, fill: VLSI_COL.vtc, weight: 700, anchor: 'middle' }) : null;

  let lastKey = '';
  let lastNDrawn = null;
  let isLive = false;
  const listeners = [];

  function drawChain(n) {
    if (lastNDrawn === n) return;
    lastNDrawn = n;
    while (chainG.firstChild) chainG.removeChild(chainG.firstChild);
    const f = Math.pow(F, 1 / n);
    const xStart = x + 90, xEnd = x + w - 120;
    const span = xEnd - xStart;
    const step = span / n;
    // Input wire
    mk('line', { x1: x + 44, y1: y + 100, x2: xStart, y2: y + 100, stroke: VLSI_COL.chalk, 'stroke-width': 2.8 }, chainG);
    for (let i = 0; i < n; i++) {
      const cx = xStart + i * step + step * 0.42;
      const sc = Math.min(1.38, 0.56 + 0.24 * Math.log2(Math.pow(f, i) + 1));
      const sz = Math.pow(f, i);
      const triW = 42 * sc, triH = 30 * sc;
      mk('polygon', {
        points: `${(cx - triW / 2).toFixed(1)},${(y + 100 - triH).toFixed(1)} ${(cx + triW / 2).toFixed(1)},${(y + 100).toFixed(1)} ${(cx - triW / 2).toFixed(1)},${(y + 100 + triH).toFixed(1)}`,
        fill: '#1f4f66', stroke: VLSI_COL.nmos, 'stroke-width': 2.8, 'stroke-linejoin': 'round',
      }, chainG);
      mk('circle', { cx: (cx + triW / 2 + 6).toFixed(1), cy: y + 100, r: 5.5, fill: COL.board, stroke: VLSI_COL.nmos, 'stroke-width': 2.5 }, chainG);
      const nx = i < n - 1 ? (xStart + (i + 1) * step + step * 0.42 - (42 * Math.min(1.38, 0.56 + 0.24 * Math.log2(Math.pow(f, i + 1) + 1))) / 2) : xEnd;
      mk('line', { x1: (cx + triW / 2 + 12).toFixed(1), y1: y + 100, x2: nx.toFixed(1), y2: y + 100, stroke: VLSI_COL.chalk, 'stroke-width': 2.5 }, chainG);
      T(chainG, sz < 10 ? `${sz.toFixed(sz % 1 < 0.05 ? 0 : 1)}×` : `${Math.round(sz)}×`, {
        x: cx, y: y + 158, size: 17, fill: VLSI_COL.vtc, weight: 700, anchor: 'middle',
      });
    }
    // Load capacitor CL
    mk('path', { d: `M${xEnd} ${y + 100} V${y + 114} M${xEnd - 15} ${y + 114} H${xEnd + 15} M${xEnd - 15} ${y + 124} H${xEnd + 15} M${xEnd} ${y + 124} V${y + 140} M${xEnd - 10} ${y + 140} H${xEnd + 10}`, stroke: VLSI_COL.pmos, 'stroke-width': 2.5, fill: 'none' }, chainG);
    T(chainG, `CL=${F}Cin`, { x: xEnd + 22, y: y + 126, size: 16, fill: VLSI_COL.pmos, weight: 700 });
    chainTitle.textContent = `反相器链结构：N = ${n} 级  |  等比扇出系数 f = ${F}^(1/${n}) = ${f.toFixed(2)}`;
  }

  function state() {
    const nInt = Math.max(minN, Math.min(maxN, Math.round(v.N)));
    const st = delayAt(nInt);
    return { N: nInt, f: st.f, delay: st.d };
  }

  function drawState() {
    v.N = Math.max(minN, Math.min(maxN, Math.round(v.N)));
    const st = state();
    const key = `${st.N}|${isLive}`;
    if (key === lastKey) return st;
    lastKey = key;

    drawChain(st.N);
    const sx = px(st.N), sy = py(st.delay);
    guideV.setAttribute('x1', sx.toFixed(1)); guideV.setAttribute('x2', sx.toFixed(1));
    knobEl.setAttribute('cx', sx.toFixed(1)); knobEl.setAttribute('cy', sy.toFixed(1));
    ringEl.setAttribute('cx', sx.toFixed(1)); ringEl.setAttribute('cy', sy.toFixed(1));
    hitEl.setAttribute('cx', sx.toFixed(1)); hitEl.setAttribute('cy', sy.toFixed(1));
    ringEl.setAttribute('opacity', isLive ? '0.9' : '0');

    const best = st.N === 3;
    knobEl.setAttribute('fill', best ? VLSI_COL.good : VLSI_COL.vtc);
    put(ptLbl, { x: Math.max(plotX + 85, Math.min(plotX + plotW - 85, sx)), y: Math.max(plotY + 18, sy - 18) });
    ptLbl.textContent = `${st.delay.toFixed(1)} tp0${best ? ' ★最优' : ''}`;
    ptLbl.setAttribute('fill', best ? VLSI_COL.good : VLSI_COL.vtc);

    if (readoutTxt) {
      readoutTxt.textContent = `当前：N = ${st.N} 级，每级扇出 f = ${st.f.toFixed(2)}，总延时 = ${st.delay.toFixed(1)} tp0`;
      readoutTxt.setAttribute('fill', best ? VLSI_COL.good : VLSI_COL.vtc);
    }
    return st;
  }

  function set(next) {
    if (next.N !== undefined) v.N = next.N;
    const st = drawState();
    listeners.forEach(fn => fn(v, st));
    return st;
  }

  function to(next, at, dur = 1.2, ease = io) {
    const sN = v.N, tN = next.N ?? sN;
    return prog(q => { v.N = Math.round(sN + (tN - sN) * q); drawState(); }, at, dur, ease);
  }

  let dragging = false;
  function clientToN(clientX) {
    const svg = root.ownerSVGElement;
    if (!svg) return v.N;
    const pt = svg.createSVGPoint();
    pt.x = clientX; pt.y = 0;
    const loc = pt.matrixTransform(svg.getScreenCTM().inverse());
    return Math.max(minN, Math.min(maxN, Math.round(minN + ((loc.x - plotX) / plotW) * (maxN - minN))));
  }

  hitEl.addEventListener('pointerdown', e => {
    if (!isLive) return;
    e.stopPropagation(); e.preventDefault();
    dragging = true;
    hitEl.setPointerCapture(e.pointerId);
    set({ N: clientToN(e.clientX) });
  });
  hitEl.addEventListener('pointermove', e => {
    if (!isLive || !dragging) return;
    e.stopPropagation();
    set({ N: clientToN(e.clientX) });
  });
  hitEl.addEventListener('pointerup', e => {
    if (!dragging) return;
    e.stopPropagation();
    dragging = false;
    try { hitEl.releasePointerCapture(e.pointerId); } catch {}
  });
  hitEl.addEventListener('click', e => { if (isLive) e.stopPropagation(); });

  function live(on) {
    isLive = !!on;
    hitEl.classList.toggle('live', isLive);
    if (isLive) {
      hitEl.setAttribute('tabindex', '0');
      hitEl.setAttribute('role', 'slider');
      hitEl.setAttribute('aria-label', '反相器链级数 N');
    } else {
      hitEl.removeAttribute('tabindex');
      dragging = false;
    }
    drawState();
  }

  function onChange(fn) { listeners.push(fn); }

  drawState();
  return { root, v, set, to, live, onChange, state, hitEl };
}

function vlsiChainTask(fig, predicate, why, hintMsg, answerN) {
  return (body, api) => {
    const status = document.createElement('div');
    status.style.cssText = 'margin:8px 0 4px;font-size:15px;color:#b5c4be;';
    const updateStatus = () => {
      const s = fig.state();
      status.textContent = `当前：N = ${s.N} 级，f = ${s.f.toFixed(2)}，总延时 = ${s.delay.toFixed(1)} tp0`;
    };
    body.appendChild(status);
    fig.live(true);
    updateStatus();
    fig.onChange(updateStatus);

    return {
      check() {
        const s = fig.state();
        const ok = !!predicate(fig.v, s);
        api.grade(ok, ok ? why : hintMsg);
      },
      reveal() {
        fig.set({ N: answerN });
        updateStatus();
      },
      lock() { fig.live(false); },
      key(e) {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
          e.preventDefault(); fig.set({ N: fig.v.N - 1 }); return true;
        }
        if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
          e.preventDefault(); fig.set({ N: fig.v.N + 1 }); return true;
        }
        return false;
      },
      hint: '拖动图上圆点或按 ← / → 选择级数 N，按 Enter 检查',
    };
  };
}

/* ==================== Batch 6: Static CMOS NAND2 Explorer (ch08+) ==================== */

// Interactive 2-input static CMOS NAND2 schematic (parallel PMOS PUN + series NMOS PDN)
// state idx: 0=(0,0), 1=(0,1), 2=(1,0), 3=(1,1)
function vlsiNand2Explorer(parent, {
  x = 1120, y = 390, s = 1.0, idx = 0, showBanner = true, showSelector = true,
} = {}) {
  const root = G(parent, { x, y, s });
  const states = [
    { a: 0, b: 0, out: 1, req: 'Rp / 2 (最快上拉)', pA: true, pB: true, nA: false, nB: false, pathZh: '双 PMOS 并联上拉导通' },
    { a: 0, b: 1, out: 1, req: 'Rp (单管上拉)', pA: true, pB: false, nA: false, nB: true, pathZh: '仅 PA 导通上拉至 VDD' },
    { a: 1, b: 0, out: 1, req: 'Rp (单管上拉)', pA: false, pB: true, nA: true, nB: false, pathZh: '仅 PB 导通上拉至 VDD' },
    { a: 1, b: 1, out: 0, req: '2 Rn (串联下拉)', pA: false, pB: false, nA: true, nB: true, pathZh: '双 NMOS 串联下拉至 GND' },
  ];
  const v = { idx };

  // VDD & GND rails
  mk('path', { d: 'M-145 -180 H145', stroke: VLSI_COL.pmos, 'stroke-width': 3.5, 'stroke-linecap': 'round' }, root);
  T(root, 'VDD', { x: 0, y: -194, size: 19, fill: VLSI_COL.pmos, weight: 700, anchor: 'middle' });
  mk('path', { d: 'M0 165 V186 M-24 186 H24 M-14 194 H14', stroke: VLSI_COL.nmos, 'stroke-width': 3, 'stroke-linecap': 'round' }, root);
  T(root, 'GND', { x: 0, y: 214, size: 18, fill: VLSI_COL.nmos, weight: 700, anchor: 'middle' });

  // Helper to draw a vertical transistor switch block
  const drawP = (cx, lbl) => {
    const g = G(root, { x: cx, y: -110 });
    const glow = mk('rect', { x: -34, y: -42, width: 68, height: 84, rx: 10, fill: VLSI_COL.pmos, opacity: 0 }, g);
    const chan = mk('path', { d: 'M0 -70 V-32 H-14 V32 H0 V70', stroke: VLSI_COL.pmos, 'stroke-width': 4, fill: 'none', 'stroke-linejoin': 'round' }, g);
    const bub = mk('circle', { cx: -28, cy: 0, r: 6.5, fill: COL.board, stroke: VLSI_COL.pmos, 'stroke-width': 2.6 }, g);
    mk('path', { d: 'M-20 -26 V26 M-35 0 H-52', stroke: VLSI_COL.pmos, 'stroke-width': 3, fill: 'none' }, g);
    const lTxt = T(g, lbl, { x: -56, y: 6, size: 18, fill: VLSI_COL.chalk, weight: 700, anchor: 'end' });
    return { glow, chan, bub, lTxt };
  };
  const drawN = (cy, lbl) => {
    const g = G(root, { x: 0, y: cy });
    const glow = mk('rect', { x: -34, y: -32, width: 68, height: 64, rx: 10, fill: VLSI_COL.nmos, opacity: 0 }, g);
    const chan = mk('path', { d: 'M0 -42 V-24 H-14 V24 H0 V42', stroke: VLSI_COL.nmos, 'stroke-width': 4, fill: 'none', 'stroke-linejoin': 'round' }, g);
    mk('path', { d: 'M-20 -20 V20 M-20 0 H-54', stroke: VLSI_COL.nmos, 'stroke-width': 3, fill: 'none' }, g);
    const lTxt = T(g, lbl, { x: -60, y: 6, size: 18, fill: VLSI_COL.chalk, weight: 700, anchor: 'end' });
    return { glow, chan, lTxt };
  };

  // Parallel PMOS PUN at x = -65 and x = +65, joined to y = -40 -> Vout
  const pA = drawP(-65, 'A');
  const pB = drawP(65, 'B');
  mk('path', { d: 'M-65 -40 H65 M0 -40 V38 M0 -10 H120', stroke: VLSI_COL.vtc, 'stroke-width': 3.5, fill: 'none' }, root);
  mk('circle', { cx: 0, cy: -10, r: 5.5, fill: VLSI_COL.vtc }, root);
  const outLbl = T(root, 'Out = 1', { x: 128, y: -4, size: 20, fill: VLSI_COL.vtc, weight: 700 });

  // Series NMOS PDN at y = 62 (A) and y = 128 (B) + Cint node dot at y = 95
  const nA = drawN(62, 'A');
  const nB = drawN(128, 'B');
  mk('circle', { cx: 0, cy: 95, r: 4.5, fill: VLSI_COL.purp }, root);
  T(root, 'Cint', { x: 16, y: 100, size: 15, fill: VLSI_COL.purp, weight: 600 });

  // Banner below schematic
  let bannerBg = null, bannerTxt = null;
  if (showBanner) {
    bannerBg = mk('rect', { x: -230, y: 224, width: 460, height: 42, rx: 10, fill: '#263833', stroke: VLSI_COL.vtc, 'stroke-width': 2, 'stroke-opacity': 0.6 }, root);
    bannerTxt = T(root, '', { x: 0, y: 251, size: 17, fill: VLSI_COL.chalk, weight: 600, anchor: 'middle' });
  }

  // Selector slider (0..3)
  const slX0 = -150, slX1 = 150, slY = showBanner ? 298 : 246;
  const idxToX = i => slX0 + (i / 3) * (slX1 - slX0);
  let knobEl = null, ringEl = null, hitEl = null;
  if (showSelector) {
    mk('line', { x1: slX0, y1: slY, x2: slX1, y2: slY, stroke: VLSI_COL.dim, 'stroke-width': 5, 'stroke-linecap': 'round', opacity: 0.45 }, root);
    ['00', '01', '10', '11'].forEach((lbl, i) => {
      const tx = idxToX(i);
      mk('circle', { cx: tx, cy: slY, r: 5, fill: VLSI_COL.dim }, root);
      T(root, `AB=${lbl}`, { x: tx, y: slY + 28, size: 15, fill: VLSI_COL.dim, anchor: 'middle' });
    });
    ringEl = mk('circle', { cx: idxToX(idx), cy: slY, r: 17, fill: 'none', stroke: VLSI_COL.vtc, 'stroke-width': 2.5, 'stroke-dasharray': '4 4', opacity: 0 }, root);
    knobEl = mk('circle', { cx: idxToX(idx), cy: slY, r: 10, fill: VLSI_COL.vtc, stroke: COL.board, 'stroke-width': 3 }, root);
    hitEl = mk('circle', { cx: idxToX(idx), cy: slY, r: 28, fill: 'transparent', class: 'vlsi-knob-hit' }, root);
  }

  let lastKey = '';
  let isLive = false;
  const listeners = [];

  function applySw(obj, on, col, hasBub) {
    obj.chan.setAttribute('opacity', on ? '1' : '0.28');
    obj.chan.setAttribute('stroke-dasharray', on ? 'none' : '5 5');
    obj.chan.setAttribute('stroke-width', on ? '5' : '3');
    obj.glow.setAttribute('opacity', on ? '0.20' : '0');
    if (hasBub) obj.bub.setAttribute('opacity', on ? '1' : '0.35');
    obj.lTxt.setAttribute('fill', on ? col : VLSI_COL.dim);
  }

  function state() {
    const i = Math.max(0, Math.min(3, Math.round(v.idx)));
    return { idx: i, ...states[i] };
  }

  function drawState() {
    v.idx = Math.max(0, Math.min(3, Math.round(v.idx)));
    const st = state();
    const key = `${st.idx}|${isLive}`;
    if (key === lastKey) return st;
    lastKey = key;

    applySw(pA, st.pA, VLSI_COL.pmos, true);
    applySw(pB, st.pB, VLSI_COL.pmos, true);
    applySw(nA, st.nA, VLSI_COL.nmos, false);
    applySw(nB, st.nB, VLSI_COL.nmos, false);
    pA.lTxt.textContent = `A=${st.a}`; pB.lTxt.textContent = `B=${st.b}`;
    nA.lTxt.textContent = `A=${st.a}`; nB.lTxt.textContent = `B=${st.b}`;
    outLbl.textContent = `Out = ${st.out}`;
    outLbl.setAttribute('fill', st.out ? VLSI_COL.pmos : VLSI_COL.nmos);

    if (bannerTxt) {
      bannerTxt.textContent = `AB=${st.a}${st.b} → ${st.pathZh} | Req = ${st.req}`;
      bannerBg.setAttribute('stroke', st.idx === 0 ? VLSI_COL.good : (st.idx === 3 ? VLSI_COL.nmos : VLSI_COL.pmos));
    }
    if (showSelector) {
      const kx = idxToX(st.idx);
      knobEl.setAttribute('cx', kx.toFixed(1));
      ringEl.setAttribute('cx', kx.toFixed(1));
      hitEl.setAttribute('cx', kx.toFixed(1));
      ringEl.setAttribute('opacity', isLive ? '0.9' : '0');
    }
    return st;
  }

  function set(next) {
    if (next.idx !== undefined) v.idx = next.idx;
    const st = drawState();
    listeners.forEach(fn => fn(v, st));
    return st;
  }

  function to(next, at, dur = 1.0, ease = lin) {
    const sI = v.idx, tI = next.idx ?? sI;
    return prog(q => { v.idx = Math.round(sI + (tI - sI) * q); drawState(); }, at, dur, ease);
  }

  let dragging = false;
  function clientToIdx(clientX) {
    const svg = root.ownerSVGElement;
    if (!svg) return v.idx;
    const pt = svg.createSVGPoint(); pt.x = clientX; pt.y = 0;
    const loc = pt.matrixTransform(root.getScreenCTM().inverse());
    return Math.max(0, Math.min(3, Math.round(((loc.x - slX0) / (slX1 - slX0)) * 3)));
  }
  if (hitEl) {
    hitEl.addEventListener('pointerdown', e => {
      if (!isLive) return;
      e.stopPropagation(); e.preventDefault(); dragging = true;
      hitEl.setPointerCapture(e.pointerId); set({ idx: clientToIdx(e.clientX) });
    });
    hitEl.addEventListener('pointermove', e => {
      if (!isLive || !dragging) return;
      e.stopPropagation(); set({ idx: clientToIdx(e.clientX) });
    });
    hitEl.addEventListener('pointerup', e => {
      if (!dragging) return;
      e.stopPropagation(); dragging = false;
      try { hitEl.releasePointerCapture(e.pointerId); } catch {}
    });
    hitEl.addEventListener('click', e => { if (isLive) e.stopPropagation(); });
  }

  function live(on) {
    isLive = !!on;
    if (hitEl) {
      hitEl.classList.toggle('live', isLive);
      if (isLive) { hitEl.setAttribute('tabindex', '0'); hitEl.setAttribute('role', 'slider'); hitEl.setAttribute('aria-label', 'NAND2 输入组合 AB'); }
      else { hitEl.removeAttribute('tabindex'); dragging = false; }
    }
    drawState();
  }
  function onChange(fn) { listeners.push(fn); }

  drawState();
  return { root, v, set, to, live, onChange, state, hitEl };
}

function vlsiNand2Task(fig, predicate, why, hintMsg, answerIdx) {
  return (body, api) => {
    const status = document.createElement('div');
    status.style.cssText = 'margin:8px 0 4px;font-size:15px;color:#b5c4be;';
    const updateStatus = () => {
      const s = fig.state();
      status.textContent = `当前：A = ${s.a}, B = ${s.b} → Out = ${s.out}（Req = ${s.req}）`;
    };
    body.appendChild(status);
    fig.live(true); updateStatus(); fig.onChange(updateStatus);
    return {
      check() { const s = fig.state(); const ok = !!predicate(fig.v, s); api.grade(ok, ok ? why : hintMsg); },
      reveal() { fig.set({ idx: answerIdx }); updateStatus(); },
      lock() { fig.live(false); },
      key(e) {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); fig.set({ idx: fig.v.idx - 1 }); return true; }
        if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); fig.set({ idx: fig.v.idx + 1 }); return true; }
        return false;
      },
      hint: '拖动滑块或按 ← / → 切换 AB 组合，按 Enter 检查',
    };
  };
}

/* ==================== Batch 7: Digital Timing Waveform Explorer (ch11+) ==================== */

// Default periodic clock (rising edges at t = 2, 6 ns; high on [2,4) and [6,8))
function vlsiDefaultClk(t) {
  const m = ((t % 4) + 4) % 4;
  return m >= 2 ? 1 : 0;
}
function vlsiDefaultD(t) {
  if (t < 1.2) return 0;
  if (t < 3.1) return 1;
  if (t < 5.3) return 0;
  if (t < 7.2) return 1;
  return 0;
}

// Interactive multi-channel timing waveform (CLK, D, Q_latch, Q_ff) following figures.md contract:
// .root, .v, .set({ t }), .to(next, at, dur, ease), .live(on), .onChange(fn), .state(), .hitEl
function vlsiWaveChart(parent, {
  plotX = 160, plotY = 185, plotW = 620, plotH = 385,
  tMin = 0, tMax = 10, t = 1.0,
  clkFn = vlsiDefaultClk, dFn = vlsiDefaultD,
  zones = [],
  channels = ['CLK', 'D', 'Q_latch', 'Q_ff'],
  showReadout = true, readoutX = 470, readoutY = 665,
} = {}) {
  const root = G(parent);
  const v = { t };
  const px = u => plotX + ((u - tMin) / (tMax - tMin)) * plotW;

  // Precompute sampled waveforms at 0.02 ns step for crisp edge-accurate latch & FF curves
  const dt = 0.02;
  const N = Math.round((tMax - tMin) / dt);
  const samples = [];
  let qL = dFn(tMin), qF = 0, prevClk = clkFn(tMin);
  for (let i = 0; i <= N; i++) {
    const u = tMin + i * dt;
    const c = clkFn(u) ? 1 : 0;
    const d = dFn(u) ? 1 : 0;
    if (c === 1) qL = d;
    if (prevClk === 0 && c === 1) qF = d;
    prevClk = c;
    samples.push({ t: u, clk: c, d, qL, qF });
  }
  const sampleAt = u => {
    const idx = Math.max(0, Math.min(N, Math.round((u - tMin) / dt)));
    return samples[idx];
  };

  // Shaded highlight zones (e.g. transparent window or setup/hold hazard)
  zones.forEach(z => {
    mk('rect', {
      x: px(z.t0), y: plotY, width: Math.max(2, px(z.t1) - px(z.t0)), height: plotH,
      fill: z.col || VLSI_COL.vtc, opacity: z.opacity ?? 0.13,
    }, root);
    if (z.label) {
      T(root, z.label, {
        x: (px(z.t0) + px(z.t1)) / 2, y: plotY - 10,
        size: 15, fill: z.col || VLSI_COL.vtc, weight: 700, anchor: 'middle',
      });
    }
  });

  // Outer frame + vertical time ticks
  mk('rect', { x: plotX, y: plotY, width: plotW, height: plotH, rx: 10, fill: 'none', stroke: VLSI_COL.dim, 'stroke-opacity': 0.35, 'stroke-width': 2 }, root);
  for (let u = Math.ceil(tMin); u <= Math.floor(tMax); u += 1) {
    mk('line', { x1: px(u), y1: plotY, x2: px(u), y2: plotY + plotH, stroke: VLSI_COL.dim, 'stroke-opacity': u % 2 === 0 ? 0.22 : 0.1, 'stroke-dasharray': u % 2 === 0 ? '4 4' : '2 6' }, root);
    if (u % 2 === 0) T(root, `${u}`, { x: px(u), y: plotY + plotH + 26, size: 16, fill: VLSI_COL.dim, anchor: 'middle' });
  }
  T(root, '时间 t (ns)', { x: plotX + plotW / 2, y: plotY + plotH + 54, size: 18, fill: VLSI_COL.chalk, weight: 600, anchor: 'middle' });

  // Draw waveform rows
  const rowMeta = {
    CLK: { label: 'CLK', sub: '时钟', col: VLSI_COL.vtc, key: 'clk' },
    D: { label: 'D', sub: '数据输入', col: VLSI_COL.chalk, key: 'd' },
    Q_latch: { label: 'Q_latch', sub: '高电平透明', col: VLSI_COL.good, key: 'qL' },
    Q_ff: { label: 'Q_ff', sub: '上升沿采样', col: VLSI_COL.nmos, key: 'qF' },
  };
  const rowH = plotH / channels.length;
  channels.forEach((ch, ci) => {
    const meta = rowMeta[ch];
    const top = plotY + ci * rowH;
    const yHi = top + rowH * 0.24;
    const yLo = top + rowH * 0.78;
    if (ci > 0) mk('line', { x1: plotX, y1: top, x2: plotX + plotW, y2: top, stroke: VLSI_COL.dim, 'stroke-opacity': 0.2 }, root);
    T(root, meta.label, { x: plotX - 16, y: (yHi + yLo) / 2 - 2, size: 19, fill: meta.col, weight: 700, anchor: 'end' });
    T(root, meta.sub, { x: plotX - 16, y: (yHi + yLo) / 2 + 19, size: 14, fill: VLSI_COL.dim, anchor: 'end' });

    // Build crisp orthogonal SVG path
    let dStr = '';
    let prev = samples[0][meta.key];
    dStr += `M${px(samples[0].t).toFixed(1)} ${(prev ? yHi : yLo).toFixed(1)}`;
    for (let i = 1; i < samples.length; i++) {
      const val = samples[i][meta.key];
      const sx = px(samples[i].t);
      if (val !== prev) {
        dStr += ` H${sx.toFixed(1)} V${(val ? yHi : yLo).toFixed(1)}`;
        prev = val;
      }
    }
    dStr += ` H${px(tMax).toFixed(1)}`;
    mk('path', { d: dStr, stroke: meta.col, 'stroke-width': 3.4, fill: 'none', 'stroke-linejoin': 'round' }, root);
  });

  // Draggable time cursor + glowing dots
  const curLine = mk('line', { x1: px(t), y1: plotY, x2: px(t), y2: plotY + plotH, stroke: VLSI_COL.vtc, 'stroke-width': 3, 'stroke-dasharray': '6 4' }, root);
  const ringEl = mk('circle', { cx: px(t), cy: plotY + plotH, r: 17, fill: 'none', stroke: VLSI_COL.vtc, 'stroke-width': 2.5, 'stroke-dasharray': '4 4', opacity: 0 }, root);
  const knobEl = mk('circle', { cx: px(t), cy: plotY + plotH, r: 9.5, fill: VLSI_COL.vtc, stroke: COL.board, 'stroke-width': 3 }, root);
  const hitEl = mk('circle', { cx: px(t), cy: plotY + plotH, r: 28, fill: 'transparent', class: 'vlsi-knob-hit' }, root);

  const dotEls = channels.map(ch => mk('circle', { cx: px(t), cy: plotY, r: 5.5, fill: rowMeta[ch].col, stroke: COL.board, 'stroke-width': 2 }, root));
  const readoutTxt = showReadout ? T(root, '', { x: readoutX, y: readoutY, size: 19, fill: VLSI_COL.vtc, weight: 700, anchor: 'middle' }) : null;

  let lastKey = '';
  let isLive = false;
  const listeners = [];

  function state() {
    const s = sampleAt(v.t);
    const modeZh = s.clk === 1 ? 'CLK=1（锁存器透明）' : 'CLK=0（锁存器保持）';
    return { t: v.t, clk: s.clk, d: s.d, qLatch: s.qL, qFf: s.qF, modeZh };
  }

  function drawState() {
    v.t = Math.round(Math.max(tMin, Math.min(tMax, v.t)) * 100) / 100;
    const st = state();
    const key = `${v.t.toFixed(2)}|${isLive}`;
    if (key === lastKey) return st;
    lastKey = key;

    const sx = px(v.t);
    curLine.setAttribute('x1', sx.toFixed(1)); curLine.setAttribute('x2', sx.toFixed(1));
    knobEl.setAttribute('cx', sx.toFixed(1));
    ringEl.setAttribute('cx', sx.toFixed(1));
    hitEl.setAttribute('cx', sx.toFixed(1));
    ringEl.setAttribute('opacity', isLive ? '0.9' : '0');

    channels.forEach((ch, ci) => {
      const meta = rowMeta[ch];
      const top = plotY + ci * rowH;
      const yHi = top + rowH * 0.24;
      const yLo = top + rowH * 0.78;
      const val = sampleAt(v.t)[meta.key];
      dotEls[ci].setAttribute('cx', sx.toFixed(1));
      dotEls[ci].setAttribute('cy', (val ? yHi : yLo).toFixed(1));
    });

    if (readoutTxt) {
      readoutTxt.textContent = `t=${st.t.toFixed(2)} ns | CLK=${st.clk}, D=${st.d} → Q_latch=${st.qLatch}, Q_ff=${st.qFf}`;
      readoutTxt.setAttribute('fill', st.clk === 1 ? VLSI_COL.good : VLSI_COL.nmos);
    }
    return st;
  }

  function set(next) {
    if (next.t !== undefined) v.t = next.t;
    const st = drawState();
    listeners.forEach(fn => fn(v, st));
    return st;
  }

  function to(next, at, dur = 1.2, ease = io) {
    const sT = v.t, tT = next.t ?? sT;
    return prog(q => { v.t = sT + (tT - sT) * q; drawState(); }, at, dur, ease);
  }

  let dragging = false;
  function clientToT(clientX) {
    const svg = root.ownerSVGElement;
    if (!svg) return v.t;
    const pt = svg.createSVGPoint(); pt.x = clientX; pt.y = 0;
    const loc = pt.matrixTransform(root.getScreenCTM().inverse());
    return Math.max(tMin, Math.min(tMax, tMin + ((loc.x - plotX) / plotW) * (tMax - tMin)));
  }

  hitEl.addEventListener('pointerdown', e => {
    if (!isLive) return;
    e.stopPropagation(); e.preventDefault(); dragging = true;
    hitEl.setPointerCapture(e.pointerId); set({ t: clientToT(e.clientX) });
  });
  hitEl.addEventListener('pointermove', e => {
    if (!isLive || !dragging) return;
    e.stopPropagation(); set({ t: clientToT(e.clientX) });
  });
  hitEl.addEventListener('pointerup', e => {
    if (!dragging) return;
    e.stopPropagation(); dragging = false;
    try { hitEl.releasePointerCapture(e.pointerId); } catch {}
  });
  hitEl.addEventListener('click', e => { if (isLive) e.stopPropagation(); });

  function live(on) {
    isLive = !!on;
    hitEl.classList.toggle('live', isLive);
    if (isLive) {
      hitEl.setAttribute('tabindex', '0');
      hitEl.setAttribute('role', 'slider');
      hitEl.setAttribute('aria-label', '时序光标 t (ns)');
    } else {
      hitEl.removeAttribute('tabindex'); dragging = false;
    }
    drawState();
  }
  function onChange(fn) { listeners.push(fn); }

  drawState();
  return { root, v, set, to, live, onChange, state, hitEl, px };
}

function vlsiWaveTask(fig, predicate, why, hintMsg, answerT) {
  return (body, api) => {
    const status = document.createElement('div');
    status.style.cssText = 'margin:8px 0 4px;font-size:15px;color:#b5c4be;';
    const updateStatus = () => {
      const s = fig.state();
      status.textContent = `当前：t = ${s.t.toFixed(2)} ns（CLK=${s.clk}, D=${s.d}, Q_latch=${s.qLatch}, Q_ff=${s.qFf}）`;
    };
    body.appendChild(status);
    fig.live(true); updateStatus(); fig.onChange(updateStatus);
    return {
      check() { const s = fig.state(); const ok = !!predicate(fig.v, s); api.grade(ok, ok ? why : hintMsg); },
      reveal() { fig.set({ t: answerT }); updateStatus(); },
      lock() { fig.live(false); },
      key(e) {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); fig.set({ t: fig.v.t - 0.25 }); return true; }
        if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); fig.set({ t: fig.v.t + 0.25 }); return true; }
        return false;
      },
      hint: '拖动黄点或按 ← / → 移动时间光标，按 Enter 检查',
    };
  };
}

/* ==================== Batch 8: Clock Skew Setup/Hold Explorer (ch13+) ==================== */

// Interactive Clock Skew explorer following figures.md contract:
// .root, .v, .set({ skew }), .to(next, at, dur, ease), .live(on), .onChange(fn), .state(), .hitEl
function vlsiSkewExplorer(parent, {
  x = 760, y = 175, w = 740, h = 475,
  T: clkT = 2.0, tcq = 0.30, tlogic = 1.30, tsu = 0.25,
  tcqCd = 0.12, tlogicCd = 0.28, thold = 0.20,
  skew = 0.0, skewMin = -0.60, skewMax = 0.60,
} = {}) {
  const root = G(parent, { x, y });
  const v = { skew };

  // Frame card
  mk('rect', { x: 0, y: 0, width: w, height: h, rx: 14, fill: '#243530', stroke: VLSI_COL.dim, 'stroke-width': 2.2, 'stroke-opacity': 0.7 }, root);
  T(root, '时钟偏差 Skew (δ) 对 Setup / Hold 裕量的实时影响', { x: w / 2, y: 38, size: 20, fill: VLSI_COL.vtc, weight: 700, anchor: 'middle' });

  // Dual clock waveform panel
  const wx = 98, ww = w - 134;
  const tLo = -0.8, tHi = 2.8;
  const tx = u => wx + ((u - tLo) / (tHi - tLo)) * ww;
  const clk1Y = 102, clk2Y = 172;
  mk('line', { x1: tx(0), y1: 66, x2: tx(0), y2: 206, stroke: VLSI_COL.dim, 'stroke-opacity': 0.3, 'stroke-dasharray': '4 4' }, root);
  mk('line', { x1: tx(clkT), y1: 66, x2: tx(clkT), y2: 206, stroke: VLSI_COL.dim, 'stroke-opacity': 0.3, 'stroke-dasharray': '4 4' }, root);
  T(root, 'CLK1', { x: wx - 14, y: clk1Y + 6, size: 17, fill: VLSI_COL.nmos, weight: 700, anchor: 'end' });
  T(root, 'CLK2', { x: wx - 14, y: clk2Y + 6, size: 17, fill: VLSI_COL.vtc, weight: 700, anchor: 'end' });
  mk('path', { d: `M${tx(tLo).toFixed(1)} ${clk1Y + 18} H${tx(0).toFixed(1)} V${clk1Y - 18} H${tx(1.0).toFixed(1)} V${clk1Y + 18} H${tx(clkT).toFixed(1)} V${clk1Y - 18} H${tx(tHi).toFixed(1)}`, stroke: VLSI_COL.nmos, 'stroke-width': 3.2, fill: 'none' }, root);
  const clk2Path = mk('path', { d: '', stroke: VLSI_COL.vtc, 'stroke-width': 3.2, fill: 'none' }, root);
  const skewMark = mk('line', { x1: tx(clkT), y1: clk1Y - 22, x2: tx(clkT), y2: clk2Y + 22, stroke: VLSI_COL.pmos, 'stroke-width': 2.2, 'stroke-dasharray': '4 3' }, root);
  T(root, '发射沿 (0)', { x: tx(0), y: 224, size: 14, fill: VLSI_COL.dim, anchor: 'middle' });
  T(root, '目标周期 T=2.0 ns', { x: tx(clkT), y: 224, size: 14, fill: VLSI_COL.dim, anchor: 'middle' });

  // Setup / Hold Slack horizontal meters
  const mx = 165, mw = w - 285, mMid = mx + mw / 2;
  const maxAbs = 0.8;
  const meterY1 = 266, meterY2 = 324;
  [[meterY1, 'Setup 裕量'], [meterY2, 'Hold 裕量']].forEach(([my, lbl]) => {
    T(root, lbl, { x: mx - 16, y: my + 6, size: 18, fill: VLSI_COL.chalk, weight: 700, anchor: 'end' });
    mk('rect', { x: mx, y: my - 14, width: mw, height: 28, rx: 7, fill: '#1a2723', stroke: VLSI_COL.dim, 'stroke-opacity': 0.3 }, root);
    mk('line', { x1: mMid, y1: my - 19, x2: mMid, y2: my + 19, stroke: VLSI_COL.chalk, 'stroke-width': 2, 'stroke-opacity': 0.7 }, root);
  });
  const suBar = mk('rect', { x: mMid, y: meterY1 - 12, width: 0, height: 24, rx: 5, fill: VLSI_COL.good }, root);
  const hdBar = mk('rect', { x: mMid, y: meterY2 - 12, width: 0, height: 24, rx: 5, fill: VLSI_COL.good }, root);
  const suTxt = T(root, '', { x: mx + mw + 14, y: meterY1 + 6, size: 17, fill: VLSI_COL.good, weight: 700 });
  const hdTxt = T(root, '', { x: mx + mw + 14, y: meterY2 + 6, size: 17, fill: VLSI_COL.good, weight: 700 });

  // Draggable skew slider
  const slX0 = 105, slX1 = w - 105, slY = 392;
  const skToX = s => slX0 + ((s - skewMin) / (skewMax - skewMin)) * (slX1 - slX0);
  // Safe region highlight on slider track [-0.15, +0.20]
  const safeMin = Math.max(skewMin, tcq + tlogic + tsu - clkT);
  const safeMax = Math.min(skewMax, tcqCd + tlogicCd - thold);
  mk('line', { x1: slX0, y1: slY, x2: slX1, y2: slY, stroke: VLSI_COL.dim, 'stroke-width': 7, 'stroke-linecap': 'round', 'stroke-opacity': 0.45 }, root);
  if (safeMax > safeMin) {
    mk('line', { x1: skToX(safeMin), y1: slY, x2: skToX(safeMax), y2: slY, stroke: VLSI_COL.good, 'stroke-width': 7, 'stroke-linecap': 'round' }, root);
  }
  T(root, '−0.6 ns (负偏差)', { x: slX0, y: slY + 30, size: 15, fill: VLSI_COL.dim, anchor: 'start' });
  T(root, '安全窗', { x: (skToX(safeMin) + skToX(safeMax)) / 2, y: slY - 18, size: 14, fill: VLSI_COL.good, weight: 700, anchor: 'middle' });
  T(root, '+0.6 ns (正偏差)', { x: slX1, y: slY + 30, size: 15, fill: VLSI_COL.dim, anchor: 'end' });

  const ringEl = mk('circle', { cx: skToX(skew), cy: slY, r: 19, fill: 'none', stroke: VLSI_COL.vtc, 'stroke-width': 2.5, 'stroke-dasharray': '4 4', opacity: 0 }, root);
  const knobEl = mk('circle', { cx: skToX(skew), cy: slY, r: 11, fill: VLSI_COL.vtc, stroke: COL.board, 'stroke-width': 3 }, root);
  const hitEl = mk('circle', { cx: skToX(skew), cy: slY, r: 30, fill: 'transparent', class: 'vlsi-knob-hit' }, root);

  const readoutTxt = T(root, '', { x: w / 2, y: h - 22, size: 18, fill: VLSI_COL.vtc, weight: 700, anchor: 'middle' });

  let lastKey = '';
  let isLive = false;
  const listeners = [];

  function state() {
    const setupSlack = clkT + v.skew - (tcq + tlogic + tsu);
    const holdSlack = (tcqCd + tlogicCd) - thold - v.skew;
    const setupOk = setupSlack >= -0.001;
    const holdOk = holdSlack >= -0.001;
    let modeZh = '安全工作窗口';
    if (!setupOk) modeZh = 'Setup 违例（降频可解）';
    else if (!holdOk) modeZh = 'Hold 违例（降频无效！）';
    return { skew: v.skew, setupSlack, holdSlack, setupOk, holdOk, modeZh };
  }

  function updateBar(barEl, txtEl, slack, ok) {
    const frac = Math.min(1, Math.abs(slack) / maxAbs);
    const bw = frac * (mw / 2);
    barEl.setAttribute('x', (slack >= 0 ? mMid : mMid - bw).toFixed(1));
    barEl.setAttribute('width', bw.toFixed(1));
    barEl.setAttribute('fill', ok ? VLSI_COL.good : VLSI_COL.bad);
    txtEl.textContent = `${slack >= 0 ? '+' : ''}${slack.toFixed(2)} ns`;
    txtEl.setAttribute('fill', ok ? VLSI_COL.good : VLSI_COL.bad);
  }

  function drawState() {
    v.skew = Math.round(Math.max(skewMin, Math.min(skewMax, v.skew)) * 100) / 100;
    const st = state();
    const key = `${v.skew.toFixed(2)}|${isLive}`;
    if (key === lastKey) return st;
    lastKey = key;

    const s = v.skew;
    clk2Path.setAttribute('d', `M${tx(tLo).toFixed(1)} ${clk2Y + 18} H${tx(s).toFixed(1)} V${clk2Y - 18} H${tx(1.0 + s).toFixed(1)} V${clk2Y + 18} H${tx(clkT + s).toFixed(1)} V${clk2Y - 18} H${tx(tHi).toFixed(1)}`);
    skewMark.setAttribute('x1', tx(clkT + s).toFixed(1));
    skewMark.setAttribute('x2', tx(clkT + s).toFixed(1));
    skewMark.setAttribute('stroke', st.setupOk && st.holdOk ? VLSI_COL.good : VLSI_COL.bad);

    updateBar(suBar, suTxt, st.setupSlack, st.setupOk);
    updateBar(hdBar, hdTxt, st.holdSlack, st.holdOk);

    const kx = skToX(s);
    knobEl.setAttribute('cx', kx.toFixed(1));
    ringEl.setAttribute('cx', kx.toFixed(1));
    hitEl.setAttribute('cx', kx.toFixed(1));
    ringEl.setAttribute('opacity', isLive ? '0.9' : '0');

    readoutTxt.textContent = `δ = ${s >= 0 ? '+' : ''}${s.toFixed(2)} ns → ${st.modeZh}`;
    readoutTxt.setAttribute('fill', st.setupOk && st.holdOk ? VLSI_COL.good : VLSI_COL.bad);
    return st;
  }

  function set(next) {
    if (next.skew !== undefined) v.skew = next.skew;
    const st = drawState();
    listeners.forEach(fn => fn(v, st));
    return st;
  }
  function to(next, at, dur = 1.2, ease = io) {
    const s0 = v.skew, s1 = next.skew ?? s0;
    return prog(q => { v.skew = s0 + (s1 - s0) * q; drawState(); }, at, dur, ease);
  }

  let dragging = false;
  function clientToSkew(clientX) {
    const svg = root.ownerSVGElement;
    if (!svg) return v.skew;
    const pt = svg.createSVGPoint(); pt.x = clientX; pt.y = 0;
    const loc = pt.matrixTransform(root.getScreenCTM().inverse());
    return Math.max(skewMin, Math.min(skewMax, skewMin + ((loc.x - slX0) / (slX1 - slX0)) * (skewMax - skewMin)));
  }
  hitEl.addEventListener('pointerdown', e => {
    if (!isLive) return;
    e.stopPropagation(); e.preventDefault(); dragging = true;
    hitEl.setPointerCapture(e.pointerId); set({ skew: clientToSkew(e.clientX) });
  });
  hitEl.addEventListener('pointermove', e => {
    if (!isLive || !dragging) return;
    e.stopPropagation(); set({ skew: clientToSkew(e.clientX) });
  });
  hitEl.addEventListener('pointerup', e => {
    if (!dragging) return;
    e.stopPropagation(); dragging = false;
    try { hitEl.releasePointerCapture(e.pointerId); } catch {}
  });
  hitEl.addEventListener('click', e => { if (isLive) e.stopPropagation(); });

  function live(on) {
    isLive = !!on;
    hitEl.classList.toggle('live', isLive);
    if (isLive) {
      hitEl.setAttribute('tabindex', '0');
      hitEl.setAttribute('role', 'slider');
      hitEl.setAttribute('aria-label', '时钟偏差 skew (ns)');
    } else {
      hitEl.removeAttribute('tabindex'); dragging = false;
    }
    drawState();
  }
  function onChange(fn) { listeners.push(fn); }

  drawState();
  return { root, v, set, to, live, onChange, state, hitEl };
}

function vlsiSkewTask(fig, predicate, why, hintMsg, answerSkew) {
  return (body, api) => {
    const status = document.createElement('div');
    status.style.cssText = 'margin:8px 0 4px;font-size:15px;color:#b5c4be;';
    const updateStatus = () => {
      const s = fig.state();
      status.textContent = `当前：δ = ${s.skew >= 0 ? '+' : ''}${s.skew.toFixed(2)} ns（Setup ${s.setupSlack >= 0 ? '+' : ''}${s.setupSlack.toFixed(2)}, Hold ${s.holdSlack >= 0 ? '+' : ''}${s.holdSlack.toFixed(2)}）`;
    };
    body.appendChild(status);
    fig.live(true); updateStatus(); fig.onChange(updateStatus);
    return {
      check() { const s = fig.state(); const ok = !!predicate(fig.v, s); api.grade(ok, ok ? why : hintMsg); },
      reveal() { fig.set({ skew: answerSkew }); updateStatus(); },
      lock() { fig.live(false); },
      key(e) {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); fig.set({ skew: fig.v.skew - 0.1 }); return true; }
        if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); fig.set({ skew: fig.v.skew + 0.1 }); return true; }
        return false;
      },
      hint: '拖动滑块或按 ← / → 调整时钟偏差 δ，按 Enter 检查',
    };
  };
}

/* ==================== Batch 9: 1-bit Full Adder G/P/D Explorer (ch15+) ==================== */

// Interactive 1-bit Full Adder explorer following figures.md contract:
// .root, .v, .set({ idx }), .to(next, at, dur, ease), .live(on), .onChange(fn), .state(), .hitEl
function vlsiAdderExplorer(parent, {
  x = 760, y = 175, w = 740, h = 475, idx = 0,
} = {}) {
  const root = G(parent, { x, y });
  const v = { idx };

  mk('rect', { x: 0, y: 0, width: w, height: h, rx: 14, fill: '#243530', stroke: VLSI_COL.dim, 'stroke-width': 2.2, 'stroke-opacity': 0.7 }, root);
  T(root, '1-bit 全加器与 G / P / D 进位模式探索', { x: w / 2, y: 38, size: 20, fill: VLSI_COL.vtc, weight: 700, anchor: 'middle' });

  // Input badges (A, B, Cin)
  const inBoxes = [
    { lbl: 'A', y: 92 },
    { lbl: 'B', y: 156 },
    { lbl: 'Cin', y: 220 },
  ].map(item => {
    const bg = mk('rect', { x: 56, y: item.y, width: 112, height: 48, rx: 10, fill: '#1a2723', stroke: VLSI_COL.dim, 'stroke-width': 2.2 }, root);
    const txt = T(root, `${item.lbl} = 0`, { x: 112, y: item.y + 31, size: 19, fill: VLSI_COL.chalk, weight: 700, anchor: 'middle' });
    mk('line', { x1: 168, y1: item.y + 24, x2: 245, y2: item.y + 24, stroke: VLSI_COL.dim, 'stroke-width': 2.6 }, root);
    return { bg, txt, lbl: item.lbl };
  });

  // Central FA block with active mode badge
  const faBg = mk('rect', { x: 245, y: 76, width: 250, height: 208, rx: 14, fill: '#1f3b46', stroke: VLSI_COL.nmos, 'stroke-width': 3 }, root);
  T(root, '1-bit FA', { x: 370, y: 120, size: 24, fill: VLSI_COL.chalk, weight: 700, anchor: 'middle' });
  const modePill = mk('rect', { x: 272, y: 142, width: 196, height: 50, rx: 25, fill: VLSI_COL.dim, 'fill-opacity': 0.25, stroke: VLSI_COL.dim, 'stroke-width': 2 }, root);
  const modeTxt = T(root, '', { x: 370, y: 174, size: 19, fill: VLSI_COL.chalk, weight: 700, anchor: 'middle' });
  const modeEq = T(root, '', { x: 370, y: 226, size: 16, fill: VLSI_COL.dim, anchor: 'middle' });
  const mirNote = T(root, '', { x: 370, y: 256, size: 15, fill: VLSI_COL.vtc, weight: 600, anchor: 'middle' });

  // Output badges (Sum, Cout)
  const outBoxes = [
    { lbl: 'Sum', y: 112 },
    { lbl: 'Cout', y: 200 },
  ].map(item => {
    mk('line', { x1: 495, y1: item.y + 24, x2: 562, y2: item.y + 24, stroke: VLSI_COL.dim, 'stroke-width': 2.6 }, root);
    const bg = mk('rect', { x: 562, y: item.y, width: 122, height: 48, rx: 10, fill: '#1a2723', stroke: VLSI_COL.dim, 'stroke-width': 2.2 }, root);
    const txt = T(root, `${item.lbl} = 0`, { x: 623, y: item.y + 31, size: 19, fill: VLSI_COL.chalk, weight: 700, anchor: 'middle' });
    return { bg, txt, lbl: item.lbl };
  });

  // Discrete 8-state slider for (A, B, Cin) = 000..111
  const slX0 = 78, slX1 = w - 78, slY = 368;
  const idxToX = i => slX0 + (i / 7) * (slX1 - slX0);
  mk('line', { x1: slX0, y1: slY, x2: slX1, y2: slY, stroke: VLSI_COL.dim, 'stroke-width': 7, 'stroke-linecap': 'round', 'stroke-opacity': 0.45 }, root);
  for (let i = 0; i < 8; i++) {
    const tx = idxToX(i);
    mk('circle', { cx: tx, cy: slY, r: 5, fill: VLSI_COL.dim }, root);
    T(root, i.toString(2).padStart(3, '0'), { x: tx, y: slY + 30, size: 15, fill: VLSI_COL.dim, anchor: 'middle' });
  }
  T(root, '输入组合 (A B Cin)', { x: w / 2, y: slY - 22, size: 16, fill: VLSI_COL.chalk, anchor: 'middle' });

  const ringEl = mk('circle', { cx: idxToX(idx), cy: slY, r: 19, fill: 'none', stroke: VLSI_COL.vtc, 'stroke-width': 2.5, 'stroke-dasharray': '4 4', opacity: 0 }, root);
  const knobEl = mk('circle', { cx: idxToX(idx), cy: slY, r: 11, fill: VLSI_COL.vtc, stroke: COL.board, 'stroke-width': 3 }, root);
  const hitEl = mk('circle', { cx: idxToX(idx), cy: slY, r: 30, fill: 'transparent', class: 'vlsi-knob-hit' }, root);

  const readoutTxt = T(root, '', { x: w / 2, y: h - 24, size: 18, fill: VLSI_COL.vtc, weight: 700, anchor: 'middle' });

  let lastKey = '';
  let isLive = false;
  const listeners = [];

  function state() {
    const i = Math.round(Math.max(0, Math.min(7, v.idx)));
    const a = (i >> 2) & 1;
    const b = (i >> 1) & 1;
    const cin = i & 1;
    const sum = a ^ b ^ cin;
    const cout = (a & b) | (b & cin) | (a & cin);
    let mode = 'P', modeZh = '传播 Propagate', col = VLSI_COL.nmos, eq = 'Cout = Cin';
    if (a === 1 && b === 1) { mode = 'G'; modeZh = '产生 Generate'; col = VLSI_COL.good; eq = '强制 Cout = 1'; }
    else if (a === 0 && b === 0) { mode = 'D'; modeZh = '消除 Delete'; col = VLSI_COL.bad; eq = '强制 Cout = 0'; }
    return { idx: i, a, b, cin, sum, cout, mode, modeZh, col, eq };
  }

  function drawState() {
    v.idx = Math.round(Math.max(0, Math.min(7, v.idx)));
    const st = state();
    const key = `${st.idx}|${isLive}`;
    if (key === lastKey) return st;
    lastKey = key;

    [st.a, st.b, st.cin].forEach((val, k) => {
      inBoxes[k].txt.textContent = `${inBoxes[k].lbl} = ${val}`;
      inBoxes[k].txt.setAttribute('fill', val ? VLSI_COL.vtc : VLSI_COL.dim);
      inBoxes[k].bg.setAttribute('stroke', val ? VLSI_COL.vtc : VLSI_COL.dim);
    });
    [st.sum, st.cout].forEach((val, k) => {
      outBoxes[k].txt.textContent = `${outBoxes[k].lbl} = ${val}`;
      outBoxes[k].txt.setAttribute('fill', val ? VLSI_COL.good : VLSI_COL.dim);
      outBoxes[k].bg.setAttribute('stroke', val ? VLSI_COL.good : VLSI_COL.dim);
    });
    faBg.setAttribute('stroke', st.col);
    modePill.setAttribute('stroke', st.col);
    modePill.setAttribute('fill', st.col);
    modeTxt.textContent = st.modeZh;
    modeTxt.setAttribute('fill', st.col);
    modeEq.textContent = st.eq;
    mirNote.textContent = st.mode === 'P' ? '镜像进位: 经反向透传' : `镜像进位: 无视 Cin`;

    const kx = idxToX(st.idx);
    knobEl.setAttribute('cx', kx.toFixed(1));
    ringEl.setAttribute('cx', kx.toFixed(1));
    hitEl.setAttribute('cx', kx.toFixed(1));
    ringEl.setAttribute('opacity', isLive ? '0.9' : '0');

    readoutTxt.textContent = `A=${st.a}, B=${st.b}, Cin=${st.cin} → Sum=${st.sum}, Cout=${st.cout}（${st.mode}: ${st.eq}）`;
    readoutTxt.setAttribute('fill', st.col);
    return st;
  }

  function set(next) {
    if (next.idx !== undefined) v.idx = next.idx;
    const st = drawState();
    listeners.forEach(fn => fn(v, st));
    return st;
  }
  function to(next, at, dur = 1.0, ease = lin) {
    const s0 = v.idx, s1 = next.idx ?? s0;
    return prog(q => { v.idx = Math.round(s0 + (s1 - s0) * q); drawState(); }, at, dur, ease);
  }

  let dragging = false;
  function clientToIdx(clientX) {
    const svg = root.ownerSVGElement;
    if (!svg) return v.idx;
    const pt = svg.createSVGPoint(); pt.x = clientX; pt.y = 0;
    const loc = pt.matrixTransform(root.getScreenCTM().inverse());
    return Math.max(0, Math.min(7, Math.round(((loc.x - slX0) / (slX1 - slX0)) * 7)));
  }
  hitEl.addEventListener('pointerdown', e => {
    if (!isLive) return;
    e.stopPropagation(); e.preventDefault(); dragging = true;
    hitEl.setPointerCapture(e.pointerId); set({ idx: clientToIdx(e.clientX) });
  });
  hitEl.addEventListener('pointermove', e => {
    if (!isLive || !dragging) return;
    e.stopPropagation(); set({ idx: clientToIdx(e.clientX) });
  });
  hitEl.addEventListener('pointerup', e => {
    if (!dragging) return;
    e.stopPropagation(); dragging = false;
    try { hitEl.releasePointerCapture(e.pointerId); } catch {}
  });
  hitEl.addEventListener('click', e => { if (isLive) e.stopPropagation(); });

  function live(on) {
    isLive = !!on;
    hitEl.classList.toggle('live', isLive);
    if (isLive) {
      hitEl.setAttribute('tabindex', '0');
      hitEl.setAttribute('role', 'slider');
      hitEl.setAttribute('aria-label', '全加器输入组合 A B Cin');
    } else {
      hitEl.removeAttribute('tabindex'); dragging = false;
    }
    drawState();
  }
  function onChange(fn) { listeners.push(fn); }

  drawState();
  return { root, v, set, to, live, onChange, state, hitEl };
}

function vlsiAdderTask(fig, predicate, why, hintMsg, answerIdx) {
  return (body, api) => {
    const status = document.createElement('div');
    status.style.cssText = 'margin:8px 0 4px;font-size:15px;color:#b5c4be;';
    const updateStatus = () => {
      const s = fig.state();
      status.textContent = `当前：ABCin = ${s.a}${s.b}${s.cin} → Sum=${s.sum}, Cout=${s.cout}（模式 ${s.mode}）`;
    };
    body.appendChild(status);
    fig.live(true); updateStatus(); fig.onChange(updateStatus);
    return {
      check() { const s = fig.state(); const ok = !!predicate(fig.v, s); api.grade(ok, ok ? why : hintMsg); },
      reveal() { fig.set({ idx: answerIdx }); updateStatus(); },
      lock() { fig.live(false); },
      key(e) {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); fig.set({ idx: fig.v.idx - 1 }); return true; }
        if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); fig.set({ idx: fig.v.idx + 1 }); return true; }
        return false;
      },
      hint: '拖动滑块或按 ← / → 切换 (A,B,Cin) 组合，按 Enter 检查',
    };
  };
}

/* ==================== Batch 10: 6T SRAM Cell Ratio Read-Disturb Explorer (ch20+) ==================== */

// Interactive 6T SRAM Read-1 stability explorer following figures.md contract:
// .root, .v, .set({ cr }), .to(next, at, dur, ease), .live(on), .onChange(fn), .state(), .hitEl
function vlsiSramExplorer(parent, {
  x = 760, y = 175, w = 740, h = 475,
  cr = 0.75, crMin = 0.60, crMax = 2.60,
  vdd = 1.2, vLimit = 0.40,
} = {}) {
  const root = G(parent, { x, y });
  const v = { cr };

  mk('rect', { x: 0, y: 0, width: w, height: h, rx: 14, fill: '#243530', stroke: VLSI_COL.dim, 'stroke-width': 2.2, 'stroke-opacity': 0.7 }, root);
  T(root, '6T SRAM 读 1 稳定性：单元比 CR 与内部节点 Q̄ 抬升', { x: w / 2, y: 38, size: 19, fill: VLSI_COL.vtc, weight: 700, anchor: 'middle' });

  // Simplified 6T Read-1 schematic (left: BL -> M6 -> Q=1, right: BL̄ -> M5 -> Q̄=0 -> M1 -> GND)
  mk('line', { x1: 110, y1: 72, x2: 110, y2: 248, stroke: VLSI_COL.pmos, 'stroke-width': 3.5 }, root);
  T(root, 'BL (1)', { x: 110, y: 64, size: 15, fill: VLSI_COL.pmos, weight: 700, anchor: 'middle' });
  mk('line', { x1: 630, y1: 72, x2: 630, y2: 248, stroke: VLSI_COL.nmos, 'stroke-width': 3.5 }, root);
  T(root, 'BL̄ (放电)', { x: 630, y: 64, size: 15, fill: VLSI_COL.nmos, weight: 700, anchor: 'middle' });

  // Cross-coupled inverter pair center box
  mk('rect', { x: 245, y: 84, width: 250, height: 150, rx: 12, fill: '#1a2723', stroke: VLSI_COL.dim, 'stroke-width': 2, 'stroke-opacity': 0.55 }, root);
  T(root, 'Q = 1 (高)', { x: 300, y: 128, size: 18, fill: VLSI_COL.good, weight: 700, anchor: 'middle' });
  const qbarBadge = mk('rect', { x: 392, y: 102, width: 92, height: 42, rx: 8, fill: VLSI_COL.bad, 'fill-opacity': 0.25, stroke: VLSI_COL.bad, 'stroke-width': 2 }, root);
  const qbarTxt = T(root, 'Q̄=0.51V', { x: 438, y: 129, size: 16, fill: VLSI_COL.bad, weight: 700, anchor: 'middle' });
  T(root, '交叉耦合锁存器', { x: 370, y: 214, size: 15, fill: VLSI_COL.dim, anchor: 'middle' });

  // Pass transistors M6 / M5
  mk('rect', { x: 142, y: 100, width: 72, height: 44, rx: 8, fill: '#1f3b46', stroke: VLSI_COL.nmos, 'stroke-width': 2.2 }, root);
  T(root, 'M6', { x: 178, y: 128, size: 17, fill: VLSI_COL.nmos, weight: 700, anchor: 'middle' });
  mk('rect', { x: 526, y: 100, width: 72, height: 44, rx: 8, fill: '#3d331d', stroke: VLSI_COL.vtc, 'stroke-width': 2.4 }, root);
  T(root, 'M5', { x: 562, y: 128, size: 17, fill: VLSI_COL.vtc, weight: 700, anchor: 'middle' });
  mk('path', { d: 'M110 122 H142 M214 122 H245 M495 122 H526 M598 122 H630', stroke: VLSI_COL.chalk, 'stroke-width': 2.6, fill: 'none' }, root);

  // Pull-down M1 highlight box
  const m1Box = mk('rect', { x: 392, y: 156, width: 92, height: 38, rx: 8, fill: '#1f3b46', stroke: VLSI_COL.nmos, 'stroke-width': 2.4 }, root);
  const m1Txt = T(root, 'M1 强', { x: 438, y: 181, size: 15, fill: VLSI_COL.nmos, weight: 700, anchor: 'middle' });
  // Discharge path arrow BL̄ -> M5 -> Q̄ -> M1 -> GND
  mk('path', { d: 'M614 134 H512 V175 H484', stroke: VLSI_COL.vtc, 'stroke-width': 2.6, 'stroke-dasharray': '5 4', fill: 'none' }, root);

  // V_Qbar horizontal meter against 0.40 V read-disturb threshold
  const mx = 155, mw = w - 285;
  const vMax = 0.70;
  const vx = val => mx + Math.min(1, Math.max(0, val / vMax)) * mw;
  const my = 290;
  T(root, 'Q̄ 抬升电压', { x: mx - 14, y: my + 6, size: 17, fill: VLSI_COL.chalk, weight: 700, anchor: 'end' });
  mk('rect', { x: mx, y: my - 15, width: mw, height: 30, rx: 8, fill: '#1a2723', stroke: VLSI_COL.dim, 'stroke-opacity': 0.35 }, root);
  const vBar = mk('rect', { x: mx, y: my - 13, width: 0, height: 26, rx: 6, fill: VLSI_COL.bad }, root);
  mk('line', { x1: vx(vLimit), y1: my - 24, x2: vx(vLimit), y2: my + 24, stroke: VLSI_COL.vtc, 'stroke-width': 2.6, 'stroke-dasharray': '4 3' }, root);
  T(root, '0.40 V 翻转警戒线', { x: vx(vLimit), y: my - 29, size: 14, fill: VLSI_COL.vtc, weight: 700, anchor: 'middle' });
  const vValTxt = T(root, '', { x: mx + mw + 14, y: my + 6, size: 18, fill: VLSI_COL.bad, weight: 700 });

  // Draggable CR slider
  const slX0 = 96, slX1 = w - 96, slY = 382;
  const crToX = c => slX0 + ((c - crMin) / (crMax - crMin)) * (slX1 - slX0);
  const crSafe = ((vdd / vLimit) - 1) / 1.8; // ≈ 1.11, enforce 1.2 for clear margin
  mk('line', { x1: slX0, y1: slY, x2: slX1, y2: slY, stroke: VLSI_COL.bad, 'stroke-width': 7, 'stroke-linecap': 'round', 'stroke-opacity': 0.55 }, root);
  mk('line', { x1: crToX(Math.max(crMin, crSafe)), y1: slY, x2: slX1, y2: slY, stroke: VLSI_COL.good, 'stroke-width': 7, 'stroke-linecap': 'round' }, root);
  T(root, 'CR = 0.6（弱 M1）', { x: slX0, y: slY + 30, size: 15, fill: VLSI_COL.dim, anchor: 'start' });
  T(root, '安全区 CR ≥ 1.2', { x: (crToX(1.2) + slX1) / 2, y: slY - 18, size: 14, fill: VLSI_COL.good, weight: 700, anchor: 'middle' });
  T(root, 'CR = 2.6（强 M1）', { x: slX1, y: slY + 30, size: 15, fill: VLSI_COL.dim, anchor: 'end' });

  const ringEl = mk('circle', { cx: crToX(cr), cy: slY, r: 19, fill: 'none', stroke: VLSI_COL.vtc, 'stroke-width': 2.5, 'stroke-dasharray': '4 4', opacity: 0 }, root);
  const knobEl = mk('circle', { cx: crToX(cr), cy: slY, r: 11, fill: VLSI_COL.vtc, stroke: COL.board, 'stroke-width': 3 }, root);
  const hitEl = mk('circle', { cx: crToX(cr), cy: slY, r: 30, fill: 'transparent', class: 'vlsi-knob-hit' }, root);

  const readoutTxt = T(root, '', { x: w / 2, y: h - 22, size: 18, fill: VLSI_COL.vtc, weight: 700, anchor: 'middle' });

  let lastKey = '';
  let isLive = false;
  const listeners = [];

  function state() {
    const c = Math.round(Math.max(crMin, Math.min(crMax, v.cr)) * 100) / 100;
    const vqbar = vdd / (1 + 1.8 * c);
    const safe = c >= 1.2 - 0.001;
    const modeZh = safe ? '读操作稳定（无读破坏）' : '读破坏风险！（Q̄ 抬升过高）';
    return { cr: c, vqbar, safe, modeZh };
  }

  function drawState() {
    v.cr = Math.round(Math.max(crMin, Math.min(crMax, v.cr)) * 100) / 100;
    const st = state();
    const key = `${st.cr.toFixed(2)}|${isLive}`;
    if (key === lastKey) return st;
    lastKey = key;

    const col = st.safe ? VLSI_COL.good : VLSI_COL.bad;
    qbarBadge.setAttribute('stroke', col);
    qbarBadge.setAttribute('fill', col);
    qbarTxt.textContent = `Q̄=${st.vqbar.toFixed(2)}V`;
    qbarTxt.setAttribute('fill', col);
    m1Box.setAttribute('stroke', st.safe ? VLSI_COL.good : VLSI_COL.pmos);
    m1Txt.textContent = st.safe ? `M1 ${st.cr.toFixed(1)}×` : `M1 弱 ${st.cr.toFixed(1)}×`;
    m1Txt.setAttribute('fill', st.safe ? VLSI_COL.good : VLSI_COL.pmos);

    vBar.setAttribute('width', (vx(st.vqbar) - mx).toFixed(1));
    vBar.setAttribute('fill', col);
    vValTxt.textContent = `${st.vqbar.toFixed(2)} V`;
    vValTxt.setAttribute('fill', col);

    const kx = crToX(st.cr);
    knobEl.setAttribute('cx', kx.toFixed(1));
    ringEl.setAttribute('cx', kx.toFixed(1));
    hitEl.setAttribute('cx', kx.toFixed(1));
    ringEl.setAttribute('opacity', isLive ? '0.9' : '0');

    readoutTxt.textContent = `CR = (W/L)₁/(W/L)₅ = ${st.cr.toFixed(2)} → ${st.modeZh}`;
    readoutTxt.setAttribute('fill', col);
    return st;
  }

  function set(next) {
    if (next.cr !== undefined) v.cr = next.cr;
    const st = drawState();
    listeners.forEach(fn => fn(v, st));
    return st;
  }
  function to(next, at, dur = 1.2, ease = io) {
    const s0 = v.cr, s1 = next.cr ?? s0;
    return prog(q => { v.cr = s0 + (s1 - s0) * q; drawState(); }, at, dur, ease);
  }

  let dragging = false;
  function clientToCr(clientX) {
    const svg = root.ownerSVGElement;
    if (!svg) return v.cr;
    const pt = svg.createSVGPoint(); pt.x = clientX; pt.y = 0;
    const loc = pt.matrixTransform(root.getScreenCTM().inverse());
    return Math.max(crMin, Math.min(crMax, crMin + ((loc.x - slX0) / (slX1 - slX0)) * (crMax - crMin)));
  }
  hitEl.addEventListener('pointerdown', e => {
    if (!isLive) return;
    e.stopPropagation(); e.preventDefault(); dragging = true;
    hitEl.setPointerCapture(e.pointerId); set({ cr: clientToCr(e.clientX) });
  });
  hitEl.addEventListener('pointermove', e => {
    if (!isLive || !dragging) return;
    e.stopPropagation(); set({ cr: clientToCr(e.clientX) });
  });
  hitEl.addEventListener('pointerup', e => {
    if (!dragging) return;
    e.stopPropagation(); dragging = false;
    try { hitEl.releasePointerCapture(e.pointerId); } catch {}
  });
  hitEl.addEventListener('click', e => { if (isLive) e.stopPropagation(); });

  function live(on) {
    isLive = !!on;
    hitEl.classList.toggle('live', isLive);
    if (isLive) {
      hitEl.setAttribute('tabindex', '0');
      hitEl.setAttribute('role', 'slider');
      hitEl.setAttribute('aria-label', '6T SRAM 单元比 CR');
    } else {
      hitEl.removeAttribute('tabindex'); dragging = false;
    }
    drawState();
  }
  function onChange(fn) { listeners.push(fn); }

  drawState();
  return { root, v, set, to, live, onChange, state, hitEl };
}

function vlsiSramTask(fig, predicate, why, hintMsg, answerCr) {
  return (body, api) => {
    const status = document.createElement('div');
    status.style.cssText = 'margin:8px 0 4px;font-size:15px;color:#b5c4be;';
    const updateStatus = () => {
      const s = fig.state();
      status.textContent = `当前：CR = ${s.cr.toFixed(2)}（V_Q̄ = ${s.vqbar.toFixed(2)} V → ${s.safe ? '安全' : '读破坏风险'}）`;
    };
    body.appendChild(status);
    fig.live(true); updateStatus(); fig.onChange(updateStatus);
    return {
      check() { const s = fig.state(); const ok = !!predicate(fig.v, s); api.grade(ok, ok ? why : hintMsg); },
      reveal() { fig.set({ cr: answerCr }); updateStatus(); },
      lock() { fig.live(false); },
      key(e) {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); fig.set({ cr: fig.v.cr - 0.15 }); return true; }
        if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); fig.set({ cr: fig.v.cr + 0.15 }); return true; }
        return false;
      },
      hint: '拖动滑块或按 ← / → 调整单元比 CR，按 Enter 检查',
    };
  };
}
