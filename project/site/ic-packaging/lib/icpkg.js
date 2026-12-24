// Shared interactive components for 《先进集成电路封装技术》. Loaded right after engine.js (+ mathjax.js).
// All globals are prefixed ICPKG_ / icpkg* to avoid clashing with engine globals.
// Component contract (aligned with icfab.js / solid.js): deterministic .to(state) for scripted
// animation, .live(on, cb) for pointer/keyboard interaction, .reset() restores the initial state
// exactly. No randomness anywhere: every picture is a pure function of its state.
'use strict';

// Semantic palette (course plan §6): one colour, one material meaning, whole book.
const ICPKG_COL = {
  cu: '#f4a48c',     // copper interconnect / RDL / Cu pillar / TSV fill / heat flow
  si: '#86c9e8',     // silicon die / silicon interposer / glass substrate / optical waveguide
  bump: '#f3c95c',   // solder ball / micro-bump / metallisation / signal pulse
  emc: '#8fd6b0',    // dielectric layer / EMC mould compound / underfill / correct
  bad: '#e88686',    // defect / void / warpage stress / alarm / RF field
  dim: '#b5c4be',    // axes / guides / captions
  chalk: '#f2efe6',  // primary ink
  card: '#243530',   // card background
  board: '#1d2b27',  // blackboard
  substrate: '#6d847c', // package substrate grey-green
};

function icpkgClamp(v, lo, hi) {
  const n = Number(v);
  if (!Number.isFinite(n)) return lo;
  return Math.max(lo, Math.min(hi, n));
}

// Tween duration that never runs past the beat end D.
function icpkgDur(t0, want, D) {
  return Math.max(0.35, Math.min(want, (D || 10) - t0 - 0.15));
}

function icpkgArrow(parent, x1, y1, x2, y2, { color = ICPKG_COL.bump, width = 2.6, head = 10, dash = '' } = {}) {
  const ang = Math.atan2(y2 - y1, x2 - x1);
  const hx = x2 - head * Math.cos(ang), hy = y2 - head * Math.sin(ang);
  const px = -Math.sin(ang) * head * 0.45, py = Math.cos(ang) * head * 0.45;
  const d = `M${x1} ${y1} L${x2} ${y2} M${hx + px} ${hy + py} L${x2} ${y2} L${hx - px} ${hy - py}`;
  return mk('path', { d, stroke: color, 'stroke-width': width, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', ...(dash ? { 'stroke-dasharray': dash } : {}) }, parent);
}

// Label stuck to its object; callers keep neighbouring labels >= 26 px apart vertically.
function icpkgLabel(parent, str, x, y, { size = 19, fill = ICPKG_COL.chalk, anchor = 'start', weight = 600 } = {}) {
  return T(parent, str, { x, y, size, fill, anchor, weight });
}

// Pointer x -> track fraction. The hit rect spans [trackX - pad, trackX + trackW + pad] in SVG
// units, so its client rect is (trackW + 2*pad) wide; subtract the left pad before dividing by
// trackW, then clamp to [0, 1]. (Same fix as solid.js ssKnobFrac, 2026-12-22.)
function icpkgKnobFrac(clientX, rectLeft, rectWidth, trackW, pad = 16) {
  if (!rectWidth || !trackW) return 0;
  const svgX = ((clientX - rectLeft) / rectWidth) * (trackW + 2 * pad);
  return icpkgClamp((svgX - pad) / trackW, 0, 1);
}

// Horizontal slider knob binding: deterministic .to() and live pointer/keyboard mode.
// fromClientX MUST use hitEl.getBoundingClientRect() minus the left/right pad (never a
// parentNode rect); values are clamped into [min, max] and quantized to step.
function icpkgBindKnob(hitEl, { min, max, step = 0.05, getVal, setVal, trackX, trackW, pad = 16, onUpdate }) {
  let active = false;
  let pointerId = null;
  const quant = v => {
    const q = Math.round(icpkgClamp(v, min, max) / step) * step;
    return icpkgClamp(Math.round(q * 1000) / 1000, min, max);
  };
  const fromClientX = clientX => {
    const rect = hitEl.getBoundingClientRect();
    if (!rect.width) return getVal();
    const frac = icpkgKnobFrac(clientX, rect.left, rect.width, trackW, pad);
    return quant(min + frac * (max - min));
  };
  const apply = v => { setVal(v); if (onUpdate) onUpdate(v); };
  const onDown = e => {
    if (!active) return;
    pointerId = e.pointerId;
    try { hitEl.setPointerCapture(pointerId); } catch (_) {}
    apply(fromClientX(e.clientX));
    e.preventDefault();
  };
  const onMove = e => {
    if (!active || pointerId !== e.pointerId) return;
    apply(fromClientX(e.clientX));
    e.preventDefault();
  };
  const onUp = () => { pointerId = null; };
  const onKey = e => {
    if (!active) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { apply(quant(getVal() + step)); e.preventDefault(); }
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { apply(quant(getVal() - step)); e.preventDefault(); }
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

// One labelled slider row inside an explorer card; returns { hit, draw(v), trackX, trackW }.
function icpkgSliderRow(parent, { label, y, w, lo, hi, fmt, labelW = 150, color = ICPKG_COL.bump }) {
  T(parent, label, { x: 30, y: y + 6, size: 17, fill: ICPKG_COL.dim, weight: 600 });
  const trackX = 30 + labelW, trackW = w - trackX - 150;
  mk('line', { x1: trackX, y1: y, x2: trackX + trackW, y2: y, stroke: ICPKG_COL.dim, 'stroke-opacity': 0.35, 'stroke-width': 6, 'stroke-linecap': 'round' }, parent);
  const fill = mk('line', { x1: trackX, y1: y, x2: trackX, y2: y, stroke: color, 'stroke-width': 6, 'stroke-linecap': 'round' }, parent);
  const knob = mk('circle', { cx: trackX, cy: y, r: 12, fill: color, stroke: ICPKG_COL.board, 'stroke-width': 3 }, parent);
  const val = T(parent, '', { x: trackX + trackW + 22, y: y + 6, size: 18, fill: ICPKG_COL.chalk, weight: 700 });
  const hit = mk('rect', { x: trackX - 16, y: y - 24, width: trackW + 32, height: 48, fill: 'transparent', class: 'icpkg-knob-hit' }, parent);
  hit.setAttribute('role', 'slider');
  hit.setAttribute('aria-label', label);
  return {
    hit, trackX, trackW,
    draw(v) {
      const frac = (icpkgClamp(v, lo, hi) - lo) / (hi - lo);
      const kx = trackX + frac * trackW;
      knob.setAttribute('cx', kx.toFixed(1));
      fill.setAttribute('x2', kx.toFixed(1));
      val.textContent = fmt(v);
      hit.setAttribute('aria-valuenow', String(Math.round(frac * 100)));
    },
  };
}

// ---------- pure physics (course anchors, all traceable to the L12 slides) ----------
// Signal speed in a dielectric: vₜ = c / sqrt(εᵣ)  (L12 p11). Returns vₜ / c.
function icpkgSignalSpeed(epsR) {
  return 1 / Math.sqrt(icpkgClamp(epsR, 1, 100));
}
// One-way delay in picoseconds for a run of lenUm micrometres: c = 299.792 um/ps.
function icpkgDelayPs(lenUm, epsR) {
  const len = Math.max(0, Number.isFinite(Number(lenUm)) ? Number(lenUm) : 0);
  return len * Math.sqrt(icpkgClamp(epsR, 1, 100)) / 299.792;
}
// Cu/Si CTE mismatch (L12 p20: Cu 17, Si 3 ppm/degC; delta = 14 ppm/degC).
const ICPKG_CTE_CU = 17, ICPKG_CTE_SI = 3;
function icpkgCteStrain(dT) {
  const t = Number.isFinite(Number(dT)) ? Number(dT) : 0;
  return (ICPKG_CTE_CU - ICPKG_CTE_SI) * 1e-6 * t;   // dimensionless mismatch strain
}
// Differential expansion in micrometres over a span of spanMm millimetres.
function icpkgCteMismatchUm(dT, spanMm) {
  const span = Math.max(0, Number.isFinite(Number(spanMm)) ? Number(spanMm) : 0);
  return icpkgCteStrain(dT) * span * 1000;
}

// ---------- ch09 explorer 1: dielectric constant vs signal speed ----------
// Cross-section of an interconnect running through a dielectric slab; a pulse wavefront
// advances at vₜ = c/sqrt(εᵣ). Material preset buttons are the course anchors:
// air gap ~1 and low-k 2.0-2.5 (L12 p55), glass 5.3 and silicon 11.7 (L12 p78).
const ICPKG_EPS_PRESETS = [
  ['air', '空气隙 ≈1', 1],
  ['lowk', 'low-k 2.25', 2.25],
  ['glass', '玻璃 5.3', 5.3],
  ['si', '硅 11.7', 11.7],
];
function icpkgEpsState(s, fallback) {
  const f = fallback || { eps: 2.25, phase: 0 };
  const src = (s && typeof s === 'object') ? s : {};
  return {
    eps: icpkgClamp(src.eps !== undefined ? src.eps : f.eps, 1, 12),
    phase: Number.isFinite(Number(src.phase)) && src.phase !== undefined ? Number(src.phase) : f.phase,
  };
}
function icpkgEpsExplorer(parent, { x = 110, y = 160, w = 980, h = 560, init = {} } = {}) {
  const g = G(parent, { x, y });
  mk('rect', { x: 0, y: 0, width: w, height: h, rx: 16, fill: ICPKG_COL.card, stroke: ICPKG_COL.dim, 'stroke-width': 2, 'stroke-opacity': 0.55 }, g);
  T(g, '信号在介质里跑多快：vₜ = c / √εᵣ', { x: 30, y: 44, size: 23, fill: ICPKG_COL.chalk, weight: 700 });
  T(g, '课件定值锚点（L12 p11 / p55 / p78）', { x: w - 30, y: 44, size: 16, fill: ICPKG_COL.dim, weight: 600, anchor: 'end' });

  // Dielectric slab cross-section: ground plane, dielectric, signal trace, pulse front.
  const slab = { x: 70, y: 110, w: w - 140, h: 210 };
  const slabRect = mk('rect', { x: slab.x, y: slab.y, width: slab.w, height: slab.h, rx: 10, fill: ICPKG_COL.emc, opacity: 0.22, stroke: ICPKG_COL.emc, 'stroke-width': 2 }, g);
  mk('rect', { x: slab.x, y: slab.y + slab.h - 26, width: slab.w, height: 26, fill: ICPKG_COL.cu, opacity: 0.85 }, g);
  T(g, '参考地平面', { x: slab.x + 14, y: slab.y + slab.h - 8, size: 15, fill: ICPKG_COL.board, weight: 700 });
  const traceY = slab.y + 62;
  mk('rect', { x: slab.x, y: traceY - 11, width: slab.w, height: 22, fill: ICPKG_COL.cu }, g);
  T(g, '铜互连', { x: slab.x + 14, y: traceY - 24, size: 16, fill: ICPKG_COL.cu, weight: 700 });
  const slabTxt = T(g, '', { x: slab.x + slab.w - 14, y: slab.y + 34, size: 19, fill: ICPKG_COL.emc, weight: 700, anchor: 'end' });
  // Field lines from trace to ground, density grows with eps_r (more polarisation).
  const fieldEls = [];
  for (let i = 0; i < 16; i++) {
    fieldEls.push(mk('line', {
      x1: slab.x + 40 + i * ((slab.w - 80) / 15), y1: traceY + 16,
      x2: slab.x + 40 + i * ((slab.w - 80) / 15), y2: slab.y + slab.h - 34,
      stroke: ICPKG_COL.bad, 'stroke-width': 2, 'stroke-opacity': 0.5, 'stroke-dasharray': '4 5',
    }, g));
  }
  const pulse = mk('circle', { r: 15, fill: ICPKG_COL.bump, stroke: ICPKG_COL.board, 'stroke-width': 3 }, g);
  const pulseHalo = mk('circle', { r: 26, fill: 'none', stroke: ICPKG_COL.bump, 'stroke-width': 2.5, 'stroke-opacity': 0.55 }, g);
  const front = mk('line', { y1: slab.y + 8, y2: slab.y + slab.h - 34, stroke: ICPKG_COL.bump, 'stroke-width': 2.5, 'stroke-dasharray': '6 5', 'stroke-opacity': 0.8 }, g);
  T(g, '信号脉冲波前 →', { x: slab.x + 14, y: slab.y - 14, size: 16, fill: ICPKG_COL.bump, weight: 700 });

  // Preset buttons (course anchors).
  const btns = {};
  ICPKG_EPS_PRESETS.forEach(([key, label, val], i) => {
    const bw = 196, bx = 70 + i * (bw + 18), by = slab.y + slab.h + 34;
    const bg = mk('rect', { x: bx, y: by, width: bw, height: 46, rx: 23, fill: ICPKG_COL.si, opacity: 0.14, stroke: ICPKG_COL.si, 'stroke-width': 2 }, g);
    T(g, label, { x: bx + bw / 2, y: by + 30, size: 18, fill: ICPKG_COL.si, weight: 700, anchor: 'middle' });
    const hit = mk('rect', { x: bx, y: by, width: bw, height: 46, rx: 23, fill: 'transparent', class: 'icpkg-knob-hit' }, g);
    btns[key] = { bg, hit, val };
  });

  const read1 = T(g, '', { x: 70, y: h - 118, size: 21, fill: ICPKG_COL.chalk, weight: 700 });
  const read2 = T(g, '', { x: 70, y: h - 84, size: 19, fill: ICPKG_COL.dim, weight: 600 });
  const slider = icpkgSliderRow(g, {
    label: '相对介电常数 εᵣ', y: h - 40, w, lo: 1, hi: 12, labelW: 190,
    fmt: v => v.toFixed(2),
  });

  const initial = icpkgEpsState(init, { eps: 2.25, phase: 0 });
  let state = { ...initial };
  function render(next) {
    state = icpkgEpsState({ ...state, ...(next || {}) }, state);
    const { eps, phase } = state;
    const speed = icpkgSignalSpeed(eps);
    // Pulse position: phase is in "vacuum lengths"; the front advances speed x slower.
    const frac = ((phase * speed) % 1 + 1) % 1;
    const px = slab.x + 24 + frac * (slab.w - 48);
    pulse.setAttribute('cx', px.toFixed(1)); pulse.setAttribute('cy', traceY);
    pulseHalo.setAttribute('cx', px.toFixed(1)); pulseHalo.setAttribute('cy', traceY);
    front.setAttribute('x1', px.toFixed(1)); front.setAttribute('x2', px.toFixed(1));
    slabRect.setAttribute('opacity', (0.1 + 0.035 * eps).toFixed(3));
    const shown = Math.round(3 + (eps - 1) / 11 * 13);
    fieldEls.forEach((el, i) => el.setAttribute('stroke-opacity', i < shown ? '0.55' : '0.06'));
    const near = ICPKG_EPS_PRESETS.find(([, , v]) => Math.abs(v - eps) < 0.03);
    slabTxt.textContent = near ? `介质：${near[1]}` : '介质：自定义 εᵣ（滑杆）';
    for (const k of Object.keys(btns)) {
      const on = Math.abs(btns[k].val - eps) < 0.03;
      btns[k].bg.setAttribute('opacity', on ? '0.36' : '0.12');
      btns[k].bg.setAttribute('stroke-width', on ? '3' : '1.6');
    }
    read1.textContent = `vₜ = c / √${eps.toFixed(2)} ≈ ${speed.toFixed(3)} c`;
    read2.textContent = `跑完 250 μm 约 ${icpkgDelayPs(250, eps).toFixed(2)} ps · 跑完 2000 μm 约 ${icpkgDelayPs(2000, eps).toFixed(1)} ps（由公式推导）`;
    slider.draw(eps);
    return { ...state };
  }
  render({});

  let onChange = null, liveOn = false;
  const emit = () => { if (onChange) onChange({ ...state }); };
  const ctrl = icpkgBindKnob(slider.hit, {
    min: 1, max: 12, step: 0.05,
    getVal: () => state.eps, setVal: v => render({ eps: v }),
    trackX: slider.trackX, trackW: slider.trackW, onUpdate: emit,
  });
  const btnHandlers = {};
  for (const k of Object.keys(btns)) {
    btnHandlers[k] = e => { if (!liveOn) return; render({ eps: btns[k].val }); emit(); e.preventDefault(); };
    btns[k].hit.addEventListener('pointerdown', btnHandlers[k]);
  }
  return {
    g,
    getState: () => ({ ...state }),
    getEps: () => state.eps,
    to(next) {
      if (typeof next === 'number') return render({ eps: next });
      return render(next || {});
    },
    live(on = true, cb = null) {
      liveOn = !!on; onChange = cb; ctrl.enable(liveOn);
      for (const k of Object.keys(btns)) btns[k].hit.classList.toggle('live', liveOn);
    },
    reset() { return render({ ...initial }); },
    destroy() {
      ctrl.destroy();
      for (const k of Object.keys(btns)) btns[k].hit.removeEventListener('pointerdown', btnHandlers[k]);
    },
  };
}

// ---------- ch09 explorer 2: Cu/Si CTE mismatch, pillar stress and die warpage ----------
// A thinned silicon die with copper TSV pillars on a substrate. Raising dT expands the
// copper (17 ppm/degC) far more than the silicon (3 ppm/degC, L12 p20): pillars protrude,
// stress halos grow and the die bows. Bend/protrusion drawing is exaggerated and labelled.
function icpkgWarpState(s, fallback) {
  const f = fallback || { dT: 25 };
  const src = (s && typeof s === 'object') ? s : {};
  return { dT: icpkgClamp(src.dT !== undefined ? src.dT : f.dT, 0, 200) };
}
function icpkgWarpageExplorer(parent, { x = 110, y = 160, w = 980, h = 560, init = {} } = {}) {
  const g = G(parent, { x, y });
  mk('rect', { x: 0, y: 0, width: w, height: h, rx: 16, fill: ICPKG_COL.card, stroke: ICPKG_COL.dim, 'stroke-width': 2, 'stroke-opacity': 0.55 }, g);
  T(g, '升温时铜柱与硅芯片「较劲」：CTE 失配与翘曲', { x: 30, y: 44, size: 23, fill: ICPKG_COL.chalk, weight: 700 });
  T(g, '形变放大示意', { x: w - 30, y: 44, size: 16, fill: ICPKG_COL.bad, weight: 700, anchor: 'end' });

  const die = { x: 110, y: 210, w: w - 220, h: 104 };
  const diePath = mk('path', { d: '', fill: ICPKG_COL.si, opacity: 0.4, stroke: ICPKG_COL.si, 'stroke-width': 2.5 }, g);
  const dieTxt = T(g, '减薄硅芯片（CTE 3 ppm/℃）', { x: die.x + die.w / 2, y: die.y - 18, size: 19, fill: ICPKG_COL.si, weight: 700, anchor: 'middle' });
  // Copper TSV pillars through the die; tops protrude as dT rises.
  const pillars = [], halos = [], caps = [];
  const nP = 5;
  for (let i = 0; i < nP; i++) {
    const px = die.x + 90 + i * ((die.w - 180) / (nP - 1));
    halos.push(mk('ellipse', { cx: px, cy: die.y + die.h / 2, rx: 34, ry: 62, fill: ICPKG_COL.bad, opacity: 0 }, g));
    pillars.push(mk('rect', { x: px - 13, y: die.y - 6, width: 26, height: die.h + 12, fill: ICPKG_COL.cu, stroke: ICPKG_COL.board, 'stroke-width': 1.6 }, g));
    caps.push(mk('rect', { x: px - 22, y: die.y - 18, width: 44, height: 12, rx: 4, fill: ICPKG_COL.bump }, g));
  }
  T(g, '铜 TSV（CTE 17 ppm/℃）', { x: die.x + 90, y: die.y + die.h + 24, size: 17, fill: ICPKG_COL.cu, weight: 700, anchor: 'middle' });
  const stressTxt = T(g, '', { x: die.x + die.w - 90, y: die.y + die.h + 24, size: 17, fill: ICPKG_COL.bad, weight: 700, anchor: 'middle' });
  // Substrate under the die, solder balls between.
  const subY = die.y + die.h + 64;
  mk('rect', { x: die.x - 40, y: subY, width: die.w + 80, height: 44, rx: 8, fill: ICPKG_COL.substrate, opacity: 0.75 }, g);
  T(g, '封装基板', { x: die.x + die.w / 2, y: subY + 29, size: 17, fill: ICPKG_COL.chalk, weight: 700, anchor: 'middle' });
  for (let i = 0; i < 9; i++) {
    mk('circle', { cx: die.x + 40 + i * ((die.w - 80) / 8), cy: subY - 16, r: 13, fill: ICPKG_COL.bump, opacity: 0.9 }, g);
  }
  const read1 = T(g, '', { x: 70, y: h - 118, size: 21, fill: ICPKG_COL.chalk, weight: 700 });
  const read2 = T(g, '', { x: 70, y: h - 84, size: 19, fill: ICPKG_COL.dim, weight: 600 });
  const slider = icpkgSliderRow(g, {
    label: '温升 ΔT', y: h - 40, w, lo: 0, hi: 200, labelW: 120, color: ICPKG_COL.bad,
    fmt: v => `${Math.round(v)} ℃`,
  });

  const initial = icpkgWarpState(init, { dT: 25 });
  let state = { ...initial };
  function render(next) {
    state = icpkgWarpState({ ...state, ...(next || {}) }, state);
    const { dT } = state;
    const k = dT / 200;                       // 0..1 exaggeration driver (drawing only)
    const bow = 4 + 46 * k;                   // die centre lifts: warpage
    const topY = xx => die.y - bow * Math.sin(Math.PI * (xx - die.x) / die.w);
    const botY = xx => die.y + die.h - bow * 0.82 * Math.sin(Math.PI * (xx - die.x) / die.w);
    let d = `M${die.x} ${topY(die.x).toFixed(1)}`;
    for (let i = 1; i <= 24; i++) { const xx = die.x + die.w * i / 24; d += ` L${xx.toFixed(1)} ${topY(xx).toFixed(1)}`; }
    for (let i = 24; i >= 0; i--) { const xx = die.x + die.w * i / 24; d += ` L${xx.toFixed(1)} ${botY(xx).toFixed(1)}`; }
    diePath.setAttribute('d', d + ' Z');
    put(dieTxt, { x: die.x + die.w / 2, y: die.y - bow - 26 * k - 40 }); // follows cap tops; T() moves only via put()
    const protrude = 26 * k;
    pillars.forEach((el, i) => {
      const px = die.x + 90 + i * ((die.w - 180) / (nP - 1));
      const ty = topY(px) - 6 - protrude, by = botY(px) + 8;
      el.setAttribute('y', ty.toFixed(1));
      el.setAttribute('height', Math.max(10, by - ty).toFixed(1));
      caps[i].setAttribute('y', (ty - 12).toFixed(1));
      halos[i].setAttribute('cy', ((ty + by) / 2).toFixed(1));
      halos[i].setAttribute('opacity', (0.3 * k).toFixed(3));
      halos[i].setAttribute('rx', (30 + 26 * k).toFixed(1));
    });
    stressTxt.textContent = dT < 40 ? '应力较小' : (dT < 120 ? '铜柱顶出 · 应力集中' : '翘曲显著 · 有开裂风险');
    const strain = icpkgCteStrain(dT);
    read1.textContent = `失配应变 Δα·ΔT = 14 ppm/℃ × ${Math.round(dT)} ℃ ≈ ${(strain * 1e6).toFixed(0)} ppm`;
    read2.textContent = `10 mm 跨度上铜比硅多伸长约 ${icpkgCteMismatchUm(dT, 10).toFixed(1)} μm（由课件 CTE 推导）`;
    slider.draw(dT);
    return { ...state };
  }
  render({});

  let onChange = null, liveOn = false;
  const emit = () => { if (onChange) onChange({ ...state }); };
  const ctrl = icpkgBindKnob(slider.hit, {
    min: 0, max: 200, step: 5,
    getVal: () => state.dT, setVal: v => render({ dT: v }),
    trackX: slider.trackX, trackW: slider.trackW, onUpdate: emit,
  });
  return {
    g,
    getState: () => ({ ...state }),
    getDT: () => state.dT,
    to(next) {
      if (typeof next === 'number') return render({ dT: next });
      return render(next || {});
    },
    live(on = true, cb = null) { liveOn = !!on; onChange = cb; ctrl.enable(liveOn); },
    reset() { return render({ ...initial }); },
    destroy() { ctrl.destroy(); },
  };
}

// ---------- ch09 explorer 3: CPU on top vs at the bottom, heat paths ----------
// Four-layer stack (CPU + three memory dies) on a substrate with a heatsink above.
// pos 'top': CPU touches the heatsink, heat leaves directly but power must cross the
// memory stack (L12 p24/p28). pos 'bottom': short power path, heat must cross the
// memory dies and warms them (L12 p24); edge metal cap variant noted on the card.
function icpkgThermalState(s, fallback) {
  const f = fallback || { pos: 'bottom', phase: 0 };
  const src = (s && typeof s === 'object') ? s : {};
  return {
    pos: (src.pos === 'top' || src.pos === 'bottom') ? src.pos : f.pos,
    phase: Number.isFinite(Number(src.phase)) && src.phase !== undefined ? Number(src.phase) : f.phase,
  };
}
function icpkgThermalExplorer(parent, { x = 110, y = 160, w = 980, h = 560, init = {} } = {}) {
  const g = G(parent, { x, y });
  mk('rect', { x: 0, y: 0, width: w, height: h, rx: 16, fill: ICPKG_COL.card, stroke: ICPKG_COL.dim, 'stroke-width': 2, 'stroke-opacity': 0.55 }, g);
  T(g, 'CPU 放顶层还是底层：散热与供能的拉锯', { x: 30, y: 44, size: 23, fill: ICPKG_COL.chalk, weight: 700 });

  const stack = { x: 300, w: 380, top: 150, layerH: 58, gap: 14 };
  // Heatsink fins above the stack.
  for (let i = 0; i < 9; i++) {
    mk('rect', { x: stack.x + 14 + i * 42, y: 74, width: 18, height: 52, rx: 5, fill: ICPKG_COL.dim, opacity: 0.75 }, g);
  }
  mk('rect', { x: stack.x, y: 124, width: stack.w, height: 14, fill: ICPKG_COL.dim }, g);
  T(g, '散热器', { x: stack.x + stack.w + 26, y: 108, size: 18, fill: ICPKG_COL.dim, weight: 700 });
  const layers = [];
  for (let i = 0; i < 4; i++) {
    const ly = stack.top + i * (stack.layerH + stack.gap);
    const rect = mk('rect', { x: stack.x, y: ly, width: stack.w, height: stack.layerH, rx: 8, fill: ICPKG_COL.si, opacity: 0.4, stroke: ICPKG_COL.si, 'stroke-width': 2 }, g);
    const txt = T(g, '', { x: stack.x + stack.w / 2, y: ly + 37, size: 20, fill: ICPKG_COL.chalk, weight: 700, anchor: 'middle' });
    // TSV columns through each layer.
    for (let c = 0; c < 4; c++) {
      mk('rect', { x: stack.x + 52 + c * 92, y: ly + 6, width: 12, height: stack.layerH - 12, fill: ICPKG_COL.cu, opacity: 0.85 }, g);
    }
    layers.push({ rect, txt, y: ly });
  }
  const subY = stack.top + 4 * (stack.layerH + stack.gap) + 6;
  mk('rect', { x: stack.x - 70, y: subY, width: stack.w + 140, height: 40, rx: 8, fill: ICPKG_COL.substrate, opacity: 0.75 }, g);
  T(g, '封装基板 · 供电入口', { x: stack.x + stack.w / 2, y: subY + 27, size: 17, fill: ICPKG_COL.chalk, weight: 700, anchor: 'middle' });

  // Heat particles rising from the CPU; power arrows entering from the substrate.
  const heatDots = [];
  for (let i = 0; i < 10; i++) heatDots.push(mk('circle', { r: 7, fill: ICPKG_COL.cu, opacity: 0.9 }, g));
  const powerArrow = icpkgArrow(g, stack.x - 120, subY + 20, stack.x - 120, stack.top + 40, { color: ICPKG_COL.bump, width: 4, head: 14 });
  T(g, '供能', { x: stack.x - 154, y: 330, size: 17, fill: ICPKG_COL.bump, weight: 700, anchor: 'middle' });
  const heatTxt = T(g, '热量', { x: stack.x + stack.w + 96, y: 200, size: 17, fill: ICPKG_COL.cu, weight: 700 });

  const btns = {};
  [['bottom', 'CPU 置底'], ['top', 'CPU 置顶']].forEach(([key, label], i) => {
    const bx = 70 + i * 230, by = h - 76;
    const bg = mk('rect', { x: bx, y: by, width: 212, height: 48, rx: 24, fill: ICPKG_COL.cu, opacity: 0.14, stroke: ICPKG_COL.cu, 'stroke-width': 2 }, g);
    T(g, label, { x: bx + 106, y: by + 31, size: 19, fill: ICPKG_COL.cu, weight: 700, anchor: 'middle' });
    const hit = mk('rect', { x: bx, y: by, width: 212, height: 48, rx: 24, fill: 'transparent', class: 'icpkg-knob-hit' }, g);
    btns[key] = { bg, hit };
  });
  const verdict = T(g, '', { x: 560, y: h - 44, size: 19, fill: ICPKG_COL.chalk, weight: 700 });
  const verdict2 = T(g, '', { x: 560, y: h - 14, size: 17, fill: ICPKG_COL.dim, weight: 600 });

  const initial = icpkgThermalState(init, { pos: 'bottom', phase: 0 });
  let state = { ...initial };
  function render(next) {
    state = icpkgThermalState({ ...state, ...(next || {}) }, state);
    const { pos, phase } = state;
    const cpuIdx = pos === 'top' ? 0 : 3;
    layers.forEach((layer, i) => {
      const isCpu = i === cpuIdx;
      // Memory dies warm up when they sit between the CPU and the heatsink (qualitative).
      const warmed = pos === 'bottom' && i < 3;
      layer.rect.setAttribute('fill', isCpu ? ICPKG_COL.cu : (warmed ? ICPKG_COL.bad : ICPKG_COL.si));
      layer.rect.setAttribute('opacity', isCpu ? '0.75' : (warmed ? '0.42' : '0.4'));
      layer.rect.setAttribute('stroke', isCpu ? ICPKG_COL.cu : (warmed ? ICPKG_COL.bad : ICPKG_COL.si));
      layer.txt.textContent = isCpu ? 'CPU（热源）' : (warmed ? '存储芯片（被加热）' : '存储芯片');
    });
    // Heat dots travel from the CPU top face up to the heatsink; path length differs by pos.
    const cpuTop = layers[cpuIdx].y;
    const sinkY = 138;
    heatDots.forEach((dot, i) => {
      const frac = ((phase * 0.55 + i / heatDots.length) % 1 + 1) % 1;
      const yy = cpuTop - frac * Math.max(10, cpuTop - sinkY);
      dot.setAttribute('cx', (stack.x + 70 + (i % 5) * 62).toFixed(1));
      dot.setAttribute('cy', yy.toFixed(1));
      dot.setAttribute('opacity', (0.25 + 0.7 * (1 - frac)).toFixed(2));
    });
    put(heatTxt, { x: stack.x + stack.w + 96, y: Math.max(120, cpuTop - 30) });
    // Power arrow reaches only as high as the CPU: short when bottom, crosses stack when top.
    const reachY = layers[cpuIdx].y + stack.layerH / 2;
    powerArrow.setAttribute('d',
      `M${stack.x - 120} ${subY + 20} L${stack.x - 120} ${reachY} ` +
      `M${stack.x - 126} ${reachY + 14} L${stack.x - 120} ${reachY} L${stack.x - 114} ${reachY + 14}`);
    for (const k of Object.keys(btns)) {
      btns[k].bg.setAttribute('opacity', k === pos ? '0.36' : '0.12');
      btns[k].bg.setAttribute('stroke-width', k === pos ? '3' : '1.6');
    }
    if (pos === 'top') {
      verdict.textContent = '置顶：热量直达散热器，散热最佳';
      verdict2.textContent = '代价：供能要穿过存储层，需大量 TSV（L12 p28）';
    } else {
      verdict.textContent = '置底：供能路径最短';
      verdict2.textContent = '代价：热量穿过存储芯片并加热它们（L12 p24）';
    }
    return { ...state };
  }
  render({});

  let onChange = null, liveOn = false;
  const emit = () => { if (onChange) onChange({ ...state }); };
  const btnHandlers = {};
  for (const k of Object.keys(btns)) {
    btnHandlers[k] = e => { if (!liveOn) return; render({ pos: k }); emit(); e.preventDefault(); };
    btns[k].hit.addEventListener('pointerdown', btnHandlers[k]);
  }
  return {
    g,
    getState: () => ({ ...state }),
    getPos: () => state.pos,
    to(next) { return render(next || {}); },
    live(on = true, cb = null) {
      liveOn = !!on; onChange = cb;
      for (const k of Object.keys(btns)) btns[k].hit.classList.toggle('live', liveOn);
    },
    reset() { return render({ ...initial }); },
    destroy() {
      for (const k of Object.keys(btns)) btns[k].hit.removeEventListener('pointerdown', btnHandlers[k]);
    },
  };
}

// Shared quiz task wrapper for interactive components (Papermorph quiz build(body, api) contract).
function icpkgSliderTask(fig, { getVal, step = 0.05, min = 0, max = 1, format, predicate, why, hintMsg, answerVal, hint }) {
  return (body, api) => {
    const status = document.createElement('div');
    status.style.cssText = 'margin:8px 0 4px;font-size:17px;color:#b5c4be;';
    const updateStatus = () => { status.textContent = format(getVal()); };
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
      lock() { fig.live(false); },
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

// ---------- Unit 3 explorers (ch10-ch12), added stage 2B batch 1 ----------
// Same contract as ch09 explorers: deterministic .to/.live/.reset/.destroy, no randomness,
// stage text kept inside the card (cards sit at y<=170 with h<=570, so text stays y<=785).

function icpkgCard(parent, w, h, title, note, noteColor) {
  mk('rect', { x: 0, y: 0, width: w, height: h, rx: 16, fill: ICPKG_COL.card, stroke: ICPKG_COL.dim, 'stroke-width': 2, 'stroke-opacity': 0.55 }, parent);
  T(parent, title, { x: 30, y: 44, size: 23, fill: ICPKG_COL.chalk, weight: 700 });
  if (note) T(parent, note, { x: w - 30, y: 44, size: 16, fill: noteColor || ICPKG_COL.dim, weight: 700, anchor: 'end' });
}
function icpkgBtnRow(parent, defs, { x = 70, y, bw = 230, bh = 48 } = {}) {
  const btns = {};
  defs.forEach(([key, label], i) => {
    const bx = x + i * (bw + 18);
    const bg = mk('rect', { x: bx, y, width: bw, height: bh, rx: bh / 2, fill: ICPKG_COL.si, opacity: 0.14, stroke: ICPKG_COL.si, 'stroke-width': 2 }, parent);
    T(parent, label, { x: bx + bw / 2, y: y + bh / 2 + 7, size: 18, fill: ICPKG_COL.si, weight: 700, anchor: 'middle' });
    const hit = mk('rect', { x: bx, y, width: bw, height: bh, rx: bh / 2, fill: 'transparent', class: 'icpkg-knob-hit' }, parent);
    btns[key] = { bg, hit };
  });
  return {
    btns,
    mark(activeKey) {
      for (const k of Object.keys(btns)) {
        btns[k].bg.setAttribute('opacity', k === activeKey ? '0.36' : '0.12');
        btns[k].bg.setAttribute('stroke-width', k === activeKey ? '3' : '1.6');
      }
    },
    bind(isLive, onPick) {
      const handlers = {};
      for (const k of Object.keys(btns)) {
        handlers[k] = e => { if (!isLive()) return; onPick(k); e.preventDefault(); };
        btns[k].hit.addEventListener('pointerdown', handlers[k]);
      }
      return () => { for (const k of Object.keys(btns)) btns[k].hit.removeEventListener('pointerdown', handlers[k]); };
    },
    setLive(on) { for (const k of Object.keys(btns)) btns[k].hit.classList.toggle('live', !!on); },
  };
}

// Pure anchors for ch10-ch12 (all traceable to L12 slides).
function icpkgAspectRatio(depthUm, widthUm) {           // AR = depth : width (L12 p40)
  const w = Math.max(0.1, Number.isFinite(Number(widthUm)) ? Number(widthUm) : 5);
  const d = Math.max(0, Number.isFinite(Number(depthUm)) ? Number(depthUm) : 0);
  return d / w;
}
function icpkgBoschDepthUm(cycles) {                    // drawing scale: 50 cycles -> 100 um anchor (p40)
  return icpkgClamp(cycles, 0, 50) * 2;
}
function icpkgPitchVerdict(pitchUm) {                   // C4 limit 60-80 um (L12 p62)
  const p = icpkgClamp(pitchUm, 10, 400);
  if (p >= 80) return 'c4-ok';
  if (p >= 60) return 'c4-marginal';
  return 'c4-short';
}
function icpkgRdlResistance(ar) {                       // anchors 170 ohm/mm @AR1.5, 60 @AR3 (L12 p80); interp. is schematic
  const a = icpkgClamp(ar, 0.5, 6);
  return 170 * Math.pow(1.5 / a, 1.502);
}
function icpkgCteOptimal(cte) {                         // optimum band 7-10 ppm/degC (L12 p81)
  const c = Number(cte);
  return Number.isFinite(c) && c >= 7 && c <= 10;
}
function icpkgEyeOpening(material) {                    // qualitative eye opening (schematic, L12 p78 params)
  return material === 'glass' ? 0.86 : 0.46;
}
function icpkgUnderfillCoverage(progress) {             // capillary front fraction (L12 p83-p84)
  return icpkgClamp(progress, 0, 1);
}

// ---------- ch10 explorer 1: Bosch deep-silicon etch, one TSV hole ----------
// SF6 etch / C4F8 passivation cycles (L12 p40); scalloped sidewalls grow with depth.
// Anchor: width 5 um, depth 100 um -> AR 20:1 at 50 cycles (drawing scale labelled).
function icpkgBoschState(s, fallback) {
  const f = fallback || { cycles: 8, phase: 0 };
  const src = (s && typeof s === 'object') ? s : {};
  return {
    cycles: icpkgClamp(src.cycles !== undefined ? src.cycles : f.cycles, 0, 50),
    phase: Number.isFinite(Number(src.phase)) && src.phase !== undefined ? Number(src.phase) : f.phase,
  };
}
function icpkgBoschExplorer(parent, { x = 110, y = 160, w = 980, h = 570, init = {} } = {}) {
  const g = G(parent, { x, y });
  icpkgCard(g, w, h, 'Bosch 深硅刻蚀：挖一格、护一层壁', '课件锚点 L12 p40', ICPKG_COL.dim);
  const blk = { x: 330, y: 96, w: 360, h: 316 };
  mk('rect', { x: blk.x, y: blk.y, width: blk.w, height: blk.h, rx: 10, fill: ICPKG_COL.si, opacity: 0.34, stroke: ICPKG_COL.si, 'stroke-width': 2.4 }, g);
  T(g, '硅晶圆', { x: blk.x + 18, y: blk.y + 34, size: 18, fill: ICPKG_COL.si, weight: 700 });
  T(g, '孔宽 5 μm', { x: blk.x + blk.w / 2, y: blk.y - 16, size: 17, fill: ICPKG_COL.chalk, weight: 700, anchor: 'middle' });
  const hole = mk('path', { d: '', fill: ICPKG_COL.board, stroke: ICPKG_COL.chalk, 'stroke-width': 2 }, g);
  const filmL = mk('path', { d: '', fill: 'none', stroke: ICPKG_COL.emc, 'stroke-width': 5, 'stroke-opacity': 0.85 }, g);
  const filmR = mk('path', { d: '', fill: 'none', stroke: ICPKG_COL.emc, 'stroke-width': 5, 'stroke-opacity': 0.85 }, g);
  const ions = [];
  for (let i = 0; i < 5; i++) ions.push(icpkgArrow(g, 0, 0, 0, 0, { color: ICPKG_COL.bump, width: 3, head: 10 }));
  const gasEtch = T(g, 'SF₆ 刻蚀', { x: 120, y: 180, size: 22, fill: ICPKG_COL.bad, weight: 700 });
  const gasPass = T(g, 'C₄F₈ 钝化护壁', { x: 120, y: 240, size: 22, fill: ICPKG_COL.emc, weight: 700 });
  const gasIon = T(g, '离子清孔底', { x: 120, y: 300, size: 22, fill: ICPKG_COL.bump, weight: 700 });
  T(g, '侧壁扇贝纹（scalloping）', { x: blk.x + blk.w + 34, y: 220, size: 18, fill: ICPKG_COL.dim, weight: 600 });
  T(g, '过大→电镀空洞 / 击穿', { x: blk.x + blk.w + 34, y: 256, size: 18, fill: ICPKG_COL.bad, weight: 600 });
  const read1 = T(g, '', { x: 70, y: h - 118, size: 21, fill: ICPKG_COL.chalk, weight: 700 });
  const read2 = T(g, '', { x: 70, y: h - 84, size: 19, fill: ICPKG_COL.dim, weight: 600 });
  const slider = icpkgSliderRow(g, { label: 'Bosch 循环次数', y: h - 40, w, lo: 0, hi: 50, labelW: 170, fmt: v => `${Math.round(v)} 次` });
  const initial = icpkgBoschState(init, { cycles: 8, phase: 0 });
  let state = { ...initial };
  function render(next) {
    state = icpkgBoschState({ ...state, ...(next || {}) }, state);
    const { cycles, phase } = state;
    const depthUm = icpkgBoschDepthUm(cycles);
    const depthPx = 14 + (depthUm / 100) * 282;
    const cx = blk.x + blk.w / 2, hw = 38, top = blk.y, bot = blk.y + depthPx;
    const scallop = Math.min(7, 2 + cycles / 9);
    const seg = 15;
    let d = `M${cx - hw} ${top}`;
    for (let yy = top; yy < bot - 1; yy += seg) {
      const y2 = Math.min(bot, yy + seg);
      d += ` Q${(cx - hw - scallop).toFixed(1)} ${((yy + y2) / 2).toFixed(1)} ${cx - hw} ${y2.toFixed(1)}`;
    }
    d += ` L${cx + hw} ${bot.toFixed(1)}`;
    for (let yy = bot; yy > top + 1; yy -= seg) {
      const y2 = Math.max(top, yy - seg);
      d += ` Q${(cx + hw + scallop).toFixed(1)} ${((yy + y2) / 2).toFixed(1)} ${cx + hw} ${y2.toFixed(1)}`;
    }
    hole.setAttribute('d', d + ' Z');
    const film = side => {
      let fd = `M${cx + side * (hw - 3)} ${top + 4}`;
      for (let yy = top + 4; yy < bot - 6; yy += seg) {
        const y2 = Math.min(bot - 4, yy + seg);
        fd += ` Q${(cx + side * (hw - 3 + scallop * 0.7)).toFixed(1)} ${((yy + y2) / 2).toFixed(1)} ${cx + side * (hw - 3)} ${y2.toFixed(1)}`;
      }
      return fd;
    };
    filmL.setAttribute('d', film(-1)); filmR.setAttribute('d', film(1));
    const step = Math.floor(((phase % 3) + 3) % 3);
    gasEtch.setAttribute('opacity', step === 0 ? '1' : '0.35');
    gasPass.setAttribute('opacity', step === 1 ? '1' : '0.35');
    gasIon.setAttribute('opacity', step === 2 ? '1' : '0.35');
    ions.forEach((el, i) => {
      const ix = cx - 26 + i * 13, iy = top + 26 + ((phase * 60 + i * 17) % Math.max(30, depthPx - 60));
      el.setAttribute('d', `M${ix} ${iy.toFixed(1)} L${ix} ${(iy + 26).toFixed(1)} M${ix - 5} ${(iy + 16).toFixed(1)} L${ix} ${(iy + 26).toFixed(1)} L${ix + 5} ${(iy + 16).toFixed(1)}`);
      el.setAttribute('opacity', step === 2 ? '0.95' : '0.25');
    });
    read1.textContent = `孔深约 ${depthUm.toFixed(0)} μm · 深宽比 AR = ${depthUm.toFixed(0)}∶5 ≈ ${icpkgAspectRatio(depthUm, 5).toFixed(1)}∶1`;
    read2.textContent = cycles >= 50 ? '到达课件锚点：宽 5 μm、深 100 μm、AR 20∶1（L12 p40）' : '循环越多孔越深；每循环深度为绘图比例（示意），锚点在 50 次';
    slider.draw(cycles);
    return { ...state };
  }
  render({});
  let onChange = null, liveOn = false;
  const emit = () => { if (onChange) onChange({ ...state }); };
  const ctrl = icpkgBindKnob(slider.hit, {
    min: 0, max: 50, step: 1, getVal: () => state.cycles, setVal: v => render({ cycles: v }),
    trackX: slider.trackX, trackW: slider.trackW, onUpdate: emit,
  });
  return {
    g, getState: () => ({ ...state }), getCycles: () => state.cycles,
    to(next) { return render(typeof next === 'number' ? { cycles: next } : (next || {})); },
    live(on = true, cb = null) { liveOn = !!on; onChange = cb; ctrl.enable(liveOn); },
    reset() { return render({ ...initial }); },
    destroy() { ctrl.destroy(); },
  };
}

// ---------- ch10 explorer 2: conformal vs bottom-up electroplating ----------
// Conformal plating pinches off at the top and traps a void; bottom-up fill (additive
// controlled) fills completely (L12 p46). Overburden layer on top must be polished (p47).
function icpkgPlateState(s, fallback) {
  const f = fallback || { mode: 'conformal', fill: 0.25 };
  const src = (s && typeof s === 'object') ? s : {};
  return {
    mode: (src.mode === 'conformal' || src.mode === 'bottom') ? src.mode : f.mode,
    fill: icpkgClamp(src.fill !== undefined ? src.fill : f.fill, 0, 1),
  };
}
function icpkgPlateExplorer(parent, { x = 110, y = 160, w = 980, h = 570, init = {} } = {}) {
  const g = G(parent, { x, y });
  icpkgCard(g, w, h, '电镀填充：保形长满口 vs 自下而上长满孔', 'L12 p46–p47', ICPKG_COL.dim);
  const blk = { x: 350, y: 150, w: 320, h: 262 };
  mk('rect', { x: blk.x, y: blk.y, width: blk.w, height: blk.h, rx: 10, fill: ICPKG_COL.si, opacity: 0.34, stroke: ICPKG_COL.si, 'stroke-width': 2.4 }, g);
  T(g, '硅 + 氧化 / 阻挡 / 种子三层膜', { x: blk.x + blk.w / 2, y: blk.y - 18, size: 17, fill: ICPKG_COL.dim, weight: 600, anchor: 'middle' });
  const cx = blk.x + blk.w / 2, hw = 52, top = blk.y, bot = blk.y + blk.h;
  mk('rect', { x: cx - hw, y: top, width: hw * 2, height: blk.h, fill: ICPKG_COL.board }, g);
  mk('rect', { x: cx - hw - 7, y: top, width: 7, height: blk.h, fill: ICPKG_COL.emc, opacity: 0.8 }, g);
  mk('rect', { x: cx + hw, y: top, width: 7, height: blk.h, fill: ICPKG_COL.emc, opacity: 0.8 }, g);
  const cuL = mk('rect', { fill: ICPKG_COL.cu }, g), cuR = mk('rect', { fill: ICPKG_COL.cu }, g);
  const cuBot = mk('rect', { fill: ICPKG_COL.cu }, g), over = mk('rect', { fill: ICPKG_COL.cu, opacity: 0.9 }, g);
  const voidEl = mk('ellipse', { cx, fill: ICPKG_COL.bad, opacity: 0 }, g);
  const voidTxt = T(g, '空洞 void', { x: cx + hw + 96, y: 300, size: 19, fill: ICPKG_COL.bad, weight: 700, anchor: 'middle' });
  const overTxt = T(g, '过量镀层→抛光去除', { x: cx, y: blk.y - 52, size: 17, fill: ICPKG_COL.cu, weight: 700, anchor: 'middle' });
  const btnRow = icpkgBtnRow(g, [['conformal', '保形电镀'], ['bottom', '自下而上电镀']], { x: 190, y: h - 168, bw: 280 });
  const read1 = T(g, '', { x: 70, y: h - 84, size: 20, fill: ICPKG_COL.chalk, weight: 700 });
  const slider = icpkgSliderRow(g, { label: '电镀进程', y: h - 40, w, lo: 0, hi: 1, labelW: 130, fmt: v => `${Math.round(v * 100)}%` });
  const initial = icpkgPlateState(init, { mode: 'conformal', fill: 0.25 });
  let state = { ...initial };
  function render(next) {
    state = icpkgPlateState({ ...state, ...(next || {}) }, state);
    const { mode, fill } = state;
    btnRow.mark(mode);
    if (mode === 'conformal') {
      const t = fill * (hw + 6);                       // wall growth thickness
      const neck = Math.max(0, hw - t * 1.25);         // mouth closes first
      cuL.setAttribute('x', cx - hw); cuL.setAttribute('y', top);
      cuL.setAttribute('width', Math.min(hw, t).toFixed(1)); cuL.setAttribute('height', blk.h);
      cuR.setAttribute('x', (cx + hw - Math.min(hw, t)).toFixed(1)); cuR.setAttribute('y', top);
      cuR.setAttribute('width', Math.min(hw, t).toFixed(1)); cuR.setAttribute('height', blk.h);
      cuBot.setAttribute('x', cx - hw); cuBot.setAttribute('width', hw * 2);
      cuBot.setAttribute('y', (bot - fill * 60).toFixed(1)); cuBot.setAttribute('height', (fill * 60).toFixed(1));
      const pinched = neck <= 2 && fill > 0.45;
      voidEl.setAttribute('cy', (top + blk.h * 0.52).toFixed(1));
      voidEl.setAttribute('rx', pinched ? '30' : '0'); voidEl.setAttribute('ry', pinched ? '74' : '0');
      voidEl.setAttribute('opacity', pinched ? '0.85' : '0');
      voidTxt.setAttribute('opacity', pinched ? '1' : '0.25');
      read1.textContent = pinched ? '顶部先封口（pinch-off）：内部空洞被封死，导通与可靠性都受损'
        : '所有暴露面均匀沉积：孔口长得和孔壁一样快，正在收窄…';
    } else {
      const fh = fill * blk.h;
      cuL.setAttribute('width', 0); cuR.setAttribute('width', 0);
      cuBot.setAttribute('x', cx - hw); cuBot.setAttribute('width', hw * 2);
      cuBot.setAttribute('y', (bot - fh).toFixed(1)); cuBot.setAttribute('height', fh.toFixed(1));
      voidEl.setAttribute('opacity', '0'); voidTxt.setAttribute('opacity', '0.25');
      read1.textContent = fill >= 0.98 ? '完全填充、无空洞：靠电镀液组分与电化学控制（L12 p46）'
        : '铜只从孔底向上长：孔口保持敞开，不会提前封口';
    }
    const overH = 4 + fill * 20;
    over.setAttribute('x', blk.x - 30); over.setAttribute('width', blk.w + 60);
    over.setAttribute('y', (top - overH).toFixed(1)); over.setAttribute('height', overH.toFixed(1));
    overTxt.setAttribute('opacity', fill > 0.55 ? '1' : '0.3');
    slider.draw(fill);
    return { ...state };
  }
  render({});
  let onChange = null, liveOn = false;
  const emit = () => { if (onChange) onChange({ ...state }); };
  const ctrl = icpkgBindKnob(slider.hit, {
    min: 0, max: 1, step: 0.02, getVal: () => state.fill, setVal: v => render({ fill: v }),
    trackX: slider.trackX, trackW: slider.trackW, onUpdate: emit,
  });
  const unbind = btnRow.bind(() => liveOn, k => { render({ mode: k }); emit(); });
  return {
    g, getState: () => ({ ...state }), getMode: () => state.mode, getFill: () => state.fill,
    to(next) { return render(typeof next === 'number' ? { fill: next } : (next || {})); },
    live(on = true, cb = null) { liveOn = !!on; onChange = cb; ctrl.enable(liveOn); btnRow.setLive(liveOn); },
    reset() { return render({ ...initial }); },
    destroy() { ctrl.destroy(); unbind(); },
  };
}

// ---------- ch10 explorer 3: wafer thinning and TSV backside reveal ----------
// 775 um -> 30-100 um (L12 p49); copper heads emerge from the back once thin enough.
function icpkgThinState(s, fallback) {
  const f = fallback || { thick: 775 };
  const src = (s && typeof s === 'object') ? s : {};
  return { thick: icpkgClamp(src.thick !== undefined ? src.thick : f.thick, 30, 775) };
}
function icpkgThinExplorer(parent, { x = 110, y = 160, w = 980, h = 570, init = {} } = {}) {
  const g = G(parent, { x, y });
  icpkgCard(g, w, h, '减薄背露：把铜头从晶圆背面磨出来', 'L12 p49–p53', ICPKG_COL.dim);
  T(g, '载片 carrier（托住正面电路防开裂）', { x: w / 2, y: 104, size: 17, fill: ICPKG_COL.dim, weight: 600, anchor: 'middle' });
  mk('rect', { x: 190, y: 118, width: w - 380, height: 30, rx: 7, fill: ICPKG_COL.dim, opacity: 0.55 }, g);
  const slab = mk('rect', { x: 190, y: 148, width: w - 380, rx: 8, fill: ICPKG_COL.si, opacity: 0.4, stroke: ICPKG_COL.si, 'stroke-width': 2.4 }, g);
  const pillars = [], heads = [];
  for (let i = 0; i < 5; i++) {
    const px = 300 + i * ((w - 600) / 4);
    pillars.push(mk('rect', { x: px - 13, y: 148, width: 26, fill: ICPKG_COL.cu }, g));
    heads.push(mk('rect', { x: px - 21, y: 0, width: 42, height: 14, rx: 5, fill: ICPKG_COL.bump, opacity: 0 }, g));
  }
  const backTxt = T(g, '', { x: w / 2, y: 452, size: 20, fill: ICPKG_COL.chalk, weight: 700, anchor: 'middle' });
  const read1 = T(g, '', { x: 70, y: h - 84, size: 20, fill: ICPKG_COL.chalk, weight: 700 });
  const slider = icpkgSliderRow(g, { label: '晶圆厚度', y: h - 40, w, lo: 30, hi: 775, labelW: 130, fmt: v => `${Math.round(v)} μm` });
  const initial = icpkgThinState(init, { thick: 775 });
  let state = { ...initial };
  function render(next) {
    state = icpkgThinState({ ...state, ...(next || {}) }, state);
    const { thick } = state;
    const slabH = 44 + (Math.log(thick / 30) / Math.log(775 / 30)) * 216;   // log scale drawing
    slab.setAttribute('height', slabH.toFixed(1));
    const revealed = thick <= 100;
    pillars.forEach((el, i) => {
      el.setAttribute('height', Math.min(slabH, 196).toFixed(1));
      heads[i].setAttribute('y', (148 + slabH + 4).toFixed(1));
      heads[i].setAttribute('opacity', revealed ? '1' : '0');
    });
    backTxt.textContent = revealed ? '铜头露出：可做背面钝化与凸点，层间垂直互连打通'
      : '铜柱还埋在硅里：背面看不到铜，互连未打通';
    backTxt.setAttribute('fill', revealed ? ICPKG_COL.emc : ICPKG_COL.bad);
    read1.textContent = `厚度 ${Math.round(thick)} μm` + (thick >= 700 ? '（未减薄的整片晶圆）'
      : revealed ? '（进入超薄 IC 区间 30–100 μm，L12 p49）' : '（减薄中：粗磨损伤需 CMP 修平，p50）');
    slider.draw(thick);
    return { ...state };
  }
  render({});
  let onChange = null, liveOn = false;
  const emit = () => { if (onChange) onChange({ ...state }); };
  const ctrl = icpkgBindKnob(slider.hit, {
    min: 30, max: 775, step: 5, getVal: () => state.thick, setVal: v => render({ thick: v }),
    trackX: slider.trackX, trackW: slider.trackW, onUpdate: emit,
  });
  return {
    g, getState: () => ({ ...state }), getThick: () => state.thick,
    to(next) { return render(typeof next === 'number' ? { thick: next } : (next || {})); },
    live(on = true, cb = null) { liveOn = !!on; onChange = cb; ctrl.enable(liveOn); },
    reset() { return render({ ...initial }); },
    destroy() { ctrl.destroy(); },
  };
}

// ---------- ch10 explorer 4: pistoning four states + keep-out zone (L12 p48) ----------
function icpkgPistonState(s, fallback) {
  const f = fallback || { dT: 0 };
  const src = (s && typeof s === 'object') ? s : {};
  return { dT: icpkgClamp(src.dT !== undefined ? src.dT : f.dT, 0, 200) };
}
function icpkgPistonExplorer(parent, { x = 110, y = 160, w = 980, h = 570, init = {} } = {}) {
  const g = G(parent, { x, y });
  icpkgCard(g, w, h, '热循环顶出 pistoning：铜柱把硅顶裂', '形变放大示意 · L12 p48', ICPKG_COL.bad);
  const blk = { x: 300, y: 170, w: 400, h: 190 };
  mk('rect', { x: blk.x, y: blk.y, width: blk.w, height: blk.h, rx: 10, fill: ICPKG_COL.si, opacity: 0.36, stroke: ICPKG_COL.si, 'stroke-width': 2.4 }, g);
  T(g, '硅（CTE 3 ppm/℃）', { x: blk.x + 20, y: blk.y + 36, size: 17, fill: ICPKG_COL.si, weight: 700 });
  const cx = blk.x + blk.w / 2;
  const pillar = mk('rect', { x: cx - 24, width: 48, fill: ICPKG_COL.cu, stroke: ICPKG_COL.board, 'stroke-width': 1.6 }, g);
  const capL = mk('rect', { y: blk.y - 16, width: 86, height: 16, rx: 5, fill: ICPKG_COL.bump }, g);
  const capR = mk('rect', { y: blk.y - 16, width: 86, height: 16, rx: 5, fill: ICPKG_COL.bump }, g);
  T(g, '捕获层 cap', { x: cx, y: blk.y - 30, size: 16, fill: ICPKG_COL.bump, weight: 700, anchor: 'middle' });
  const crackL = mk('path', { d: '', stroke: ICPKG_COL.bad, 'stroke-width': 3, fill: 'none', opacity: 0 }, g);
  const crackR = mk('path', { d: '', stroke: ICPKG_COL.bad, 'stroke-width': 3, fill: 'none', opacity: 0 }, g);
  // Keep-out zone: no transistors near the TSV (stress disturbs channel mobility, p48).
  mk('circle', { cx, cy: blk.y + blk.h / 2, r: 118, fill: 'none', stroke: ICPKG_COL.bad, 'stroke-width': 2.4, 'stroke-dasharray': '8 7', 'stroke-opacity': 0.8 }, g);
  T(g, '禁放区：不布置晶体管', { x: cx + 196, y: blk.y + blk.h / 2 - 8, size: 18, fill: ICPKG_COL.bad, weight: 700 });
  T(g, '应力扰动沟道迁移率', { x: cx + 196, y: blk.y + blk.h / 2 + 26, size: 17, fill: ICPKG_COL.dim, weight: 600 });
  const stateTxt = T(g, '', { x: w / 2, y: 452, size: 21, fill: ICPKG_COL.chalk, weight: 700, anchor: 'middle' });
  const slider = icpkgSliderRow(g, { label: '温升 ΔT', y: h - 40, w, lo: 0, hi: 200, labelW: 120, color: ICPKG_COL.bad, fmt: v => `${Math.round(v)} ℃` });
  const initial = icpkgPistonState(init, { dT: 0 });
  let state = { ...initial };
  function render(next) {
    state = icpkgPistonState({ ...state, ...(next || {}) }, state);
    const { dT } = state, k = dT / 200;
    const protrude = 44 * k;
    pillar.setAttribute('y', (blk.y - protrude).toFixed(1));
    pillar.setAttribute('height', (blk.h + protrude).toFixed(1));
    const capLift = Math.max(0, protrude - 10), capSplit = dT >= 160 ? 16 : 0;
    capL.setAttribute('x', (cx - 86 - capSplit).toFixed(1)); capL.setAttribute('y', (blk.y - 16 - capLift).toFixed(1));
    capR.setAttribute('x', (cx + capSplit).toFixed(1)); capR.setAttribute('y', (blk.y - 16 - capLift).toFixed(1));
    const crack = dT >= 110 ? Math.min(1, (dT - 110) / 60) : 0;
    crackL.setAttribute('d', `M${cx - 30} ${blk.y + 30} l-34 42 l22 30 l-40 44`);
    crackR.setAttribute('d', `M${cx + 30} ${blk.y + 30} l34 42 l-22 30 l40 44`);
    crackL.setAttribute('opacity', crack.toFixed(2)); crackR.setAttribute('opacity', crack.toFixed(2));
    stateTxt.textContent = dT < 40 ? '① 室温：铜柱与硅齐平'
      : dT < 110 ? '② 升温：铜膨胀约为硅五倍多，柱体被顶出（pistoning）'
      : dT < 160 ? '③ 周围硅开裂：应力超过硅的承受' : '④ 捕获层断裂：互连失效';
    slider.draw(dT);
    return { ...state };
  }
  render({});
  let onChange = null, liveOn = false;
  const emit = () => { if (onChange) onChange({ ...state }); };
  const ctrl = icpkgBindKnob(slider.hit, {
    min: 0, max: 200, step: 5, getVal: () => state.dT, setVal: v => render({ dT: v }),
    trackX: slider.trackX, trackW: slider.trackW, onUpdate: emit,
  });
  return {
    g, getState: () => ({ ...state }), getDT: () => state.dT,
    to(next) { return render(typeof next === 'number' ? { dT: next } : (next || {})); },
    live(on = true, cb = null) { liveOn = !!on; onChange = cb; ctrl.enable(liveOn); },
    reset() { return render({ ...initial }); },
    destroy() { ctrl.destroy(); },
  };
}

// ---------- ch11 explorer 1: I/O pitch vs C4 shorting limit (L12 p61-p62) ----------
function icpkgPitchState(s, fallback) {
  const f = fallback || { pitch: 120 };
  const src = (s && typeof s === 'object') ? s : {};
  return { pitch: icpkgClamp(src.pitch !== undefined ? src.pitch : f.pitch, 30, 160) };
}
function icpkgPitchExplorer(parent, { x = 110, y = 160, w = 980, h = 570, init = {} } = {}) {
  const g = G(parent, { x, y });
  icpkgCard(g, w, h, 'I/O 节距越小，C4 焊球越容易短路', '课件界限 60–80 μm · L12 p62', ICPKG_COL.dim);
  // Upper die underside and lower die top face with a row of C4 bumps between.
  mk('rect', { x: 150, y: 120, width: w - 300, height: 64, rx: 9, fill: ICPKG_COL.si, opacity: 0.42, stroke: ICPKG_COL.si, 'stroke-width': 2.2 }, g);
  T(g, '上层芯片', { x: w / 2, y: 160, size: 18, fill: ICPKG_COL.chalk, weight: 700, anchor: 'middle' });
  mk('rect', { x: 150, y: 330, width: w - 300, height: 64, rx: 9, fill: ICPKG_COL.si, opacity: 0.42, stroke: ICPKG_COL.si, 'stroke-width': 2.2 }, g);
  T(g, '下层芯片 / 基板', { x: w / 2, y: 370, size: 18, fill: ICPKG_COL.chalk, weight: 700, anchor: 'middle' });
  const balls = [], bridges = [];
  for (let i = 0; i < 7; i++) balls.push(mk('circle', { cy: 257, r: 40, fill: ICPKG_COL.bump, stroke: ICPKG_COL.board, 'stroke-width': 2 }, g));
  for (let i = 0; i < 6; i++) bridges.push(mk('rect', { y: 243, height: 28, fill: ICPKG_COL.bad, opacity: 0 }, g));
  const dimLine = mk('line', { y1: 432, y2: 432, stroke: ICPKG_COL.dim, 'stroke-width': 2.4 }, g);
  const dimTxt = T(g, '', { x: w / 2, y: 466, size: 18, fill: ICPKG_COL.chalk, weight: 700, anchor: 'middle' });
  const verdict = T(g, '', { x: w / 2, y: h - 84, size: 20, fill: ICPKG_COL.chalk, weight: 700, anchor: 'middle' });
  const slider = icpkgSliderRow(g, { label: 'I/O 节距', y: h - 40, w, lo: 30, hi: 160, labelW: 120, fmt: v => `${Math.round(v)} μm` });
  const initial = icpkgPitchState(init, { pitch: 120 });
  let state = { ...initial };
  function render(next) {
    state = icpkgPitchState({ ...state, ...(next || {}) }, state);
    const { pitch } = state;
    const spacing = pitch * 2.05, cx = w / 2, r = 40;
    const v = icpkgPitchVerdict(pitch);
    balls.forEach((el, i) => {
      const bx = cx + (i - 3) * spacing;
      el.setAttribute('cx', bx.toFixed(1));
      el.setAttribute('fill', v === 'c4-short' ? ICPKG_COL.bad : ICPKG_COL.bump);
    });
    bridges.forEach((el, i) => {
      const x1 = cx + (i - 3) * spacing + r - 6, x2 = cx + (i - 2) * spacing - r + 6;
      el.setAttribute('x', x1.toFixed(1));
      el.setAttribute('width', Math.max(0, x2 - x1).toFixed(1));
      el.setAttribute('opacity', v === 'c4-short' ? '0.9' : (v === 'c4-marginal' ? '0.35' : '0'));
    });
    dimLine.setAttribute('x1', (cx - spacing / 2).toFixed(1));
    dimLine.setAttribute('x2', (cx + spacing / 2).toFixed(1));
    put(dimTxt, { x: cx, y: 466 });
    dimTxt.textContent = `节距 ${Math.round(pitch)} μm`;
    verdict.textContent = v === 'c4-ok' ? 'C4 回流安全：焊球互不粘连（180 ℃，对准要求低）'
      : v === 'c4-marginal' ? '进入 60–80 μm 临界区：回流短路风险上升，良率下降'
      : '短路！改用热压键合（铜 300–400 ℃）或直接键合（室温）';
    verdict.setAttribute('fill', v === 'c4-ok' ? ICPKG_COL.emc : (v === 'c4-marginal' ? ICPKG_COL.bump : ICPKG_COL.bad));
    slider.draw(pitch);
    return { ...state };
  }
  render({});
  let onChange = null, liveOn = false;
  const emit = () => { if (onChange) onChange({ ...state }); };
  const ctrl = icpkgBindKnob(slider.hit, {
    min: 30, max: 160, step: 2, getVal: () => state.pitch, setVal: v => render({ pitch: v }),
    trackX: slider.trackX, trackW: slider.trackW, onUpdate: emit,
  });
  return {
    g, getState: () => ({ ...state }), getPitch: () => state.pitch,
    to(next) { return render(typeof next === 'number' ? { pitch: next } : (next || {})); },
    live(on = true, cb = null) { liveOn = !!on; onChange = cb; ctrl.enable(liveOn); },
    reset() { return render({ ...initial }); },
    destroy() { ctrl.destroy(); },
  };
}

// ---------- ch12 explorer 1: glass vs silicon, eye diagram (L12 p78, schematic) ----------
const ICPKG_GLASS_PARAMS = {
  glass: { label: '玻璃中介层', eps: 5.3, loss: 0.005, rho: '10¹² Ω·m' },
  si: { label: '硅中介层', eps: 11.7, loss: 0.015, rho: '0.1 Ω·m' },
};
function icpkgGlassState(s, fallback) {
  const f = fallback || { material: 'si', phase: 0 };
  const src = (s && typeof s === 'object') ? s : {};
  return {
    material: (src.material === 'glass' || src.material === 'si') ? src.material : f.material,
    phase: Number.isFinite(Number(src.phase)) && src.phase !== undefined ? Number(src.phase) : f.phase,
  };
}
function icpkgGlassExplorer(parent, { x = 110, y = 160, w = 980, h = 570, init = {} } = {}) {
  const g = G(parent, { x, y });
  icpkgCard(g, w, h, '材料切换看眼图：玻璃的眼睁得更开', '眼图为示意 · 参数 L12 p78', ICPKG_COL.bad);
  const eye = { x: 110, y: 110, w: 540, h: 300 };
  mk('rect', { x: eye.x, y: eye.y, width: eye.w, height: eye.h, rx: 12, fill: ICPKG_COL.board, stroke: ICPKG_COL.dim, 'stroke-width': 2, 'stroke-opacity': 0.6 }, g);
  mk('line', { x1: eye.x, y1: eye.y + eye.h / 2, x2: eye.x + eye.w, y2: eye.y + eye.h / 2, stroke: ICPKG_COL.dim, 'stroke-opacity': 0.4, 'stroke-width': 1.6 }, g);
  T(g, '接收信号眼图（电压–时间）', { x: eye.x + 16, y: eye.y + 32, size: 17, fill: ICPKG_COL.dim, weight: 600 });
  const traces = [];
  for (let i = 0; i < 7; i++) traces.push(mk('path', { d: '', fill: 'none', 'stroke-width': 2.4, 'stroke-opacity': 0.75 }, g));
  const eyeTxt = T(g, '', { x: eye.x + eye.w / 2, y: eye.y + eye.h + 40, size: 19, fill: ICPKG_COL.chalk, weight: 700, anchor: 'middle' });
  const paramTxt = [0, 1, 2].map(i => T(g, '', { x: 710, y: 190 + i * 64, size: 20, fill: ICPKG_COL.chalk, weight: 600 }));
  T(g, '课件定值（p78）', { x: 710, y: 140, size: 17, fill: ICPKG_COL.dim, weight: 700 });
  const btnRow = icpkgBtnRow(g, [['si', '硅中介层'], ['glass', '玻璃中介层']], { x: 190, y: h - 96, bw: 260 });
  const initial = icpkgGlassState(init, { material: 'si', phase: 0 });
  let state = { ...initial };
  function render(next) {
    state = icpkgGlassState({ ...state, ...(next || {}) }, state);
    const { material, phase } = state;
    const open = icpkgEyeOpening(material), p = ICPKG_GLASS_PARAMS[material];
    btnRow.mark(material);
    const midY = eye.y + eye.h / 2, amp = (eye.h / 2 - 36) * open;
    traces.forEach((el, i) => {
      const off = (i - 3) * (1 - open) * 9, jit = Math.sin(phase + i * 1.7) * (1 - open) * 14;
      let d = '';
      for (let sIdx = 0; sIdx <= 40; sIdx++) {
        const fx = sIdx / 40, xx = eye.x + 24 + fx * (eye.w - 48);
        const wave = Math.tanh(2.6 * Math.sin(fx * Math.PI * 2 + (i % 2) * Math.PI));
        const yy = midY - wave * amp + off + jit * Math.sin(fx * Math.PI);
        d += `${sIdx ? 'L' : 'M'}${xx.toFixed(1)} ${yy.toFixed(1)} `;
      }
      el.setAttribute('d', d);
      el.setAttribute('stroke', material === 'glass' ? ICPKG_COL.emc : ICPKG_COL.bad);
    });
    eyeTxt.textContent = material === 'glass' ? '眼高眼宽大：判读余量足，传得更远' : '眼被损耗压扁：抖动大，判读余量小';
    paramTxt[0].textContent = `εᵣ = ${p.eps}`;
    paramTxt[1].textContent = `电损耗 ${p.loss}`;
    paramTxt[2].textContent = `电阻率 ${p.rho}`;
    return { ...state };
  }
  render({});
  let onChange = null, liveOn = false;
  const emit = () => { if (onChange) onChange({ ...state }); };
  const unbind = btnRow.bind(() => liveOn, k => { render({ material: k }); emit(); });
  return {
    g, getState: () => ({ ...state }), getMaterial: () => state.material,
    to(next) { return render(typeof next === 'string' ? { material: next } : (next || {})); },
    live(on = true, cb = null) { liveOn = !!on; onChange = cb; btnRow.setLive(liveOn); },
    reset() { return render({ ...initial }); },
    destroy() { unbind(); },
  };
}

// ---------- ch12 explorer 2: RDL aspect ratio vs line resistance (L12 p80) ----------
function icpkgRdlState(s, fallback) {
  const f = fallback || { ar: 1.5 };
  const src = (s && typeof s === 'object') ? s : {};
  return { ar: icpkgClamp(src.ar !== undefined ? src.ar : f.ar, 1, 4) };
}
function icpkgRdlExplorer(parent, { x = 110, y = 160, w = 980, h = 570, init = {} } = {}) {
  const g = G(parent, { x, y });
  icpkgCard(g, w, h, 'RDL 线做高一点，电阻降下来', '锚点 L12 p80 · 插值示意', ICPKG_COL.bad);
  const baseY = 392;
  mk('rect', { x: 150, y: baseY, width: w - 300, height: 34, fill: ICPKG_COL.emc, opacity: 0.4 }, g);
  T(g, '介电层', { x: 170, y: baseY + 24, size: 16, fill: ICPKG_COL.board, weight: 700 });
  const trace = mk('rect', { x: w / 2 - 55, width: 110, fill: ICPKG_COL.cu, stroke: ICPKG_COL.board, 'stroke-width': 2 }, g);
  const dimTxt = T(g, '', { x: w / 2 + 92, y: 300, size: 18, fill: ICPKG_COL.cu, weight: 700 });
  T(g, '线宽固定，线高随高宽比长高', { x: w / 2, y: 150, size: 18, fill: ICPKG_COL.dim, weight: 600, anchor: 'middle' });
  const read1 = T(g, '', { x: 70, y: h - 118, size: 21, fill: ICPKG_COL.chalk, weight: 700 });
  const read2 = T(g, '', { x: 70, y: h - 84, size: 19, fill: ICPKG_COL.dim, weight: 600 });
  const slider = icpkgSliderRow(g, { label: 'RDL 高宽比', y: h - 40, w, lo: 1, hi: 4, labelW: 150, fmt: v => v.toFixed(2) });
  const initial = icpkgRdlState(init, { ar: 1.5 });
  let state = { ...initial };
  function render(next) {
    state = icpkgRdlState({ ...state, ...(next || {}) }, state);
    const { ar } = state;
    const th = 34 * ar;
    trace.setAttribute('y', (baseY - th).toFixed(1));
    trace.setAttribute('height', th.toFixed(1));
    dimTxt.textContent = `高∶宽 = ${ar.toFixed(2)}∶1`;
    put(dimTxt, { x: w / 2 + 92, y: baseY - th / 2 + 6 });
    const r = icpkgRdlResistance(ar);
    read1.textContent = `线电阻约 ${r.toFixed(0)} Ω/mm` + (ar >= 3 ? '（进入玻璃 RDL 的 <60 Ω/mm 区，p80）' : '');
    read2.textContent = '锚点：硅 BEOL 高宽比 1–2、约 170 Ω/mm；玻璃开发 3 以上、<60 Ω/mm（中间为示意插值）';
    slider.draw(ar);
    return { ...state };
  }
  render({});
  let onChange = null, liveOn = false;
  const emit = () => { if (onChange) onChange({ ...state }); };
  const ctrl = icpkgBindKnob(slider.hit, {
    min: 1, max: 4, step: 0.05, getVal: () => state.ar, setVal: v => render({ ar: v }),
    trackX: slider.trackX, trackW: slider.trackW, onUpdate: emit,
  });
  return {
    g, getState: () => ({ ...state }), getAr: () => state.ar,
    to(next) { return render(typeof next === 'number' ? { ar: next } : (next || {})); },
    live(on = true, cb = null) { liveOn = !!on; onChange = cb; ctrl.enable(liveOn); },
    reset() { return render({ ...initial }); },
    destroy() { ctrl.destroy(); },
  };
}

// ---------- ch12 explorer 3: glass CTE optimum band (L12 p81) ----------
function icpkgCteState(s, fallback) {
  const f = fallback || { cte: 3 };
  const src = (s && typeof s === 'object') ? s : {};
  return { cte: icpkgClamp(src.cte !== undefined ? src.cte : f.cte, 3, 15) };
}
function icpkgCteExplorer(parent, { x = 110, y = 160, w = 980, h = 570, init = {} } = {}) {
  const g = G(parent, { x, y });
  icpkgCard(g, w, h, '玻璃 CTE 可调：在硅与电路板之间选最优', '最优 7–10 ppm/℃ · L12 p81', ICPKG_COL.dim);
  // Stack: silicon die on glass interposer on board; bow direction follows mismatch sign.
  const diePath = mk('path', { d: '', fill: ICPKG_COL.si, opacity: 0.45, stroke: ICPKG_COL.si, 'stroke-width': 2.4 }, g);
  T(g, '硅芯片（CTE 3）', { x: w / 2, y: 168, size: 18, fill: ICPKG_COL.si, weight: 700, anchor: 'middle' });
  const glassPath = mk('path', { d: '', fill: ICPKG_COL.emc, opacity: 0.4, stroke: ICPKG_COL.emc, 'stroke-width': 2.4 }, g);
  const glassTxt = T(g, '', { x: w / 2, y: 300, size: 18, fill: ICPKG_COL.emc, weight: 700, anchor: 'middle' });
  mk('rect', { x: 170, y: 330, width: w - 340, height: 40, rx: 8, fill: ICPKG_COL.substrate, opacity: 0.8 }, g);
  T(g, '电路板（CTE 更高一侧）', { x: w / 2, y: 356, size: 17, fill: ICPKG_COL.chalk, weight: 700, anchor: 'middle' });
  // CTE scale with optimum band.
  const scale = { x: 150, y: 432, w: w - 300 };
  mk('rect', { x: scale.x, y: scale.y, width: scale.w, height: 20, rx: 10, fill: ICPKG_COL.dim, opacity: 0.3 }, g);
  const bandX = scale.x + (7 - 3) / 12 * scale.w, bandW = (10 - 7) / 12 * scale.w;
  mk('rect', { x: bandX, y: scale.y, width: bandW, height: 20, rx: 10, fill: ICPKG_COL.emc, opacity: 0.85 }, g);
  T(g, '最优 7–10', { x: bandX + bandW / 2, y: scale.y - 14, size: 16, fill: ICPKG_COL.emc, weight: 700, anchor: 'middle' });
  T(g, '硅 3', { x: scale.x, y: scale.y + 46, size: 16, fill: ICPKG_COL.si, weight: 700 });
  T(g, '15 ppm/℃', { x: scale.x + scale.w, y: scale.y + 46, size: 16, fill: ICPKG_COL.dim, weight: 700, anchor: 'end' });
  const marker = mk('circle', { cy: scale.y + 10, r: 14, fill: ICPKG_COL.bump, stroke: ICPKG_COL.board, 'stroke-width': 3 }, g);
  const read1 = T(g, '', { x: 70, y: h - 56, size: 20, fill: ICPKG_COL.chalk, weight: 700 });
  const slider = icpkgSliderRow(g, { label: '玻璃 CTE', y: h - 40, w, lo: 3, hi: 15, labelW: 130, fmt: v => `${v.toFixed(1)} ppm/℃` });
  const initial = icpkgCteState(init, { cte: 3 });
  let state = { ...initial };
  function bowPath(x0, y0, ww, hh, bow) {
    let d = `M${x0} ${y0}`;
    for (let i = 1; i <= 20; i++) { const xx = x0 + ww * i / 20; d += ` L${xx.toFixed(1)} ${(y0 - bow * Math.sin(Math.PI * i / 20)).toFixed(1)}`; }
    for (let i = 20; i >= 0; i--) { const xx = x0 + ww * i / 20; d += ` L${xx.toFixed(1)} ${(y0 + hh - bow * 0.85 * Math.sin(Math.PI * i / 20)).toFixed(1)}`; }
    return d + ' Z';
  }
  function render(next) {
    state = icpkgCteState({ ...state, ...(next || {}) }, state);
    const { cte } = state;
    const bow = (cte - 8.5) * 5.2;   // schematic: flat inside optimum band centre
    diePath.setAttribute('d', bowPath(250, 196, w - 500, 52, bow * 0.55));
    glassPath.setAttribute('d', bowPath(210, 262, w - 420, 44, bow));
    glassTxt.textContent = `玻璃中介层 CTE ${cte.toFixed(1)} ppm/℃`;
    marker.setAttribute('cx', (scale.x + (cte - 3) / 12 * scale.w).toFixed(1));
    const okBand = icpkgCteOptimal(cte);
    read1.textContent = okBand ? '落入最优区间：与硅、与电路板两边的失配都被摊薄（翘曲示意）'
      : cte < 7 ? '太靠近硅：贴芯片很合，但与电路板失配大，还需有机 BGA 过渡'
      : '太靠近电路板：贴板很合，但与硅芯片失配大';
    read1.setAttribute('fill', okBand ? ICPKG_COL.emc : ICPKG_COL.bad);
    slider.draw(cte);
    return { ...state };
  }
  render({});
  let onChange = null, liveOn = false;
  const emit = () => { if (onChange) onChange({ ...state }); };
  const ctrl = icpkgBindKnob(slider.hit, {
    min: 3, max: 15, step: 0.1, getVal: () => state.cte, setVal: v => render({ cte: v }),
    trackX: slider.trackX, trackW: slider.trackW, onUpdate: emit,
  });
  return {
    g, getState: () => ({ ...state }), getCte: () => state.cte,
    to(next) { return render(typeof next === 'number' ? { cte: next } : (next || {})); },
    live(on = true, cb = null) { liveOn = !!on; onChange = cb; ctrl.enable(liveOn); },
    reset() { return render({ ...initial }); },
    destroy() { ctrl.destroy(); },
  };
}

// ---------- ch12 explorer 4: capillary underfill front (L12 p82-p84) ----------
function icpkgUnderfillState(s, fallback) {
  const f = fallback || { progress: 0 };
  const src = (s && typeof s === 'object') ? s : {};
  return { progress: icpkgClamp(src.progress !== undefined ? src.progress : f.progress, 0, 1) };
}
function icpkgUnderfillExplorer(parent, { x = 110, y = 160, w = 980, h = 570, init = {} } = {}) {
  const g = G(parent, { x, y });
  icpkgCard(g, w, h, '毛细底填：胶从一端自己爬到另一端', '五步工艺 L12 p84', ICPKG_COL.dim);
  const gap = { x: 170, y: 250, w: w - 340, h: 92 };
  mk('rect', { x: gap.x - 30, y: 168, width: gap.w + 60, height: 82, rx: 10, fill: ICPKG_COL.si, opacity: 0.45, stroke: ICPKG_COL.si, 'stroke-width': 2.4 }, g);
  T(g, '芯片（堆叠体）', { x: w / 2, y: 216, size: 19, fill: ICPKG_COL.chalk, weight: 700, anchor: 'middle' });
  mk('rect', { x: gap.x - 30, y: gap.y + gap.h, width: gap.w + 60, height: 44, rx: 8, fill: ICPKG_COL.substrate, opacity: 0.8 }, g);
  T(g, '基板', { x: w / 2, y: gap.y + gap.h + 29, size: 17, fill: ICPKG_COL.chalk, weight: 700, anchor: 'middle' });
  const fillPath = mk('path', { d: '', fill: ICPKG_COL.emc, opacity: 0.55 }, g);
  const balls = [];
  for (let i = 0; i < 8; i++) {
    balls.push(mk('circle', { cx: gap.x + 52 + i * ((gap.w - 104) / 7), cy: gap.y + gap.h / 2, r: 27, fill: ICPKG_COL.bump, stroke: ICPKG_COL.board, 'stroke-width': 2 }, g));
  }
  // Dispensing needle at the left edge.
  mk('path', { d: `M${gap.x - 84} 150 L${gap.x - 40} ${gap.y + 18} L${gap.x - 66} ${gap.y + 30} L${gap.x - 104} 168 Z`, fill: ICPKG_COL.dim }, g);
  T(g, '点胶针头', { x: gap.x - 92, y: 132, size: 16, fill: ICPKG_COL.dim, weight: 700, anchor: 'middle' });
  const frontTxt = T(g, '毛细前锋 →', { x: gap.x, y: gap.y - 18, size: 17, fill: ICPKG_COL.emc, weight: 700, anchor: 'middle' });
  const read1 = T(g, '', { x: 70, y: h - 84, size: 20, fill: ICPKG_COL.chalk, weight: 700 });
  const slider = icpkgSliderRow(g, { label: '点胶进度', y: h - 40, w, lo: 0, hi: 1, labelW: 130, color: ICPKG_COL.emc, fmt: v => `${Math.round(v * 100)}%` });
  const initial = icpkgUnderfillState(init, { progress: 0 });
  let state = { ...initial };
  function render(next) {
    state = icpkgUnderfillState({ ...state, ...(next || {}) }, state);
    const { progress } = state;
    const frontX = gap.x + progress * gap.w;
    fillPath.setAttribute('d',
      `M${gap.x} ${gap.y} L${frontX.toFixed(1)} ${gap.y} Q${(frontX + 26).toFixed(1)} ${gap.y + gap.h / 2} ${frontX.toFixed(1)} ${gap.y + gap.h} L${gap.x} ${gap.y + gap.h} Z`);
    balls.forEach(el => {
      const covered = Number(el.getAttribute('cx')) < frontX;
      el.setAttribute('stroke', covered ? ICPKG_COL.emc : ICPKG_COL.board);
      el.setAttribute('stroke-width', covered ? '4' : '2');
    });
    put(frontTxt, { x: Math.min(w - 110, Math.max(120, frontX)), y: gap.y - 18, o: progress > 0.02 && progress < 0.98 ? 1 : 0.3 });
    read1.textContent = progress >= 0.98 ? '完全包围焊球：结构支撑、防湿、助散热三件事一起做（p82）'
      : progress <= 0.02 ? '预热→视觉校准→找分配面，然后在一端点胶（p84）'
      : `前锋已爬过 ${Math.round(progress * 100)}%：靠毛细作用与低黏度流动，不用外力推`;
    slider.draw(progress);
    return { ...state };
  }
  render({});
  let onChange = null, liveOn = false;
  const emit = () => { if (onChange) onChange({ ...state }); };
  const ctrl = icpkgBindKnob(slider.hit, {
    min: 0, max: 1, step: 0.02, getVal: () => state.progress, setVal: v => render({ progress: v }),
    trackX: slider.trackX, trackW: slider.trackW, onUpdate: emit,
  });
  return {
    g, getState: () => ({ ...state }), getProgress: () => state.progress,
    to(next) { return render(typeof next === 'number' ? { progress: next } : (next || {})); },
    live(on = true, cb = null) { liveOn = !!on; onChange = cb; ctrl.enable(liveOn); },
    reset() { return render({ ...initial }); },
    destroy() { ctrl.destroy(); },
  };
}

// ---------- Unit 1 (ch01-ch04, L10) pure anchors ----------
// Capacitance of a stacked ceramic capacitor in microfarads: C = N*epsR*eps0*A/d
// (L10 p22 formula, p79 worked answer; eps0 = 8.854e-12 F/m, A in cm^2, d in um).
function icpkgCapMicroF(epsR, areaCm2, dUm, layers) {
  const e = icpkgClamp(epsR, 1, 20000);
  const a = icpkgClamp(areaCm2, 0.001, 100) * 1e-4;
  const d = icpkgClamp(dUm, 0.1, 1000) * 1e-6;
  const n = icpkgClamp(layers, 1, 1000);
  return n * e * 8.854e-12 * a / d * 1e6;
}
// Share of a part in a total, percent (L10 p14 cost table: crystal 0.7/1.72 = 41%).
function icpkgCostPct(part, total) {
  const t = Number(total);
  if (!Number.isFinite(t) || t <= 0) return 0;
  const p = Number.isFinite(Number(part)) ? Number(part) : 0;
  return p / t * 100;
}
// EIA size code decode (L10 p26-p27): first two digits = length, last two = width,
// unit 0.001 in; 01005 is imperial (0.010 x 0.005 in) = metric 0402 (~0.4 x 0.2 mm).
function icpkgDecodeSize(code) {
  const s = String(code || '').replace(/[^0-9]/g, '');
  if (s.length !== 4 && s.length !== 5) return null;
  const div = s.length === 5 ? 1000 : 100; // 1206: hundredths; 01005: thousandths
  const lenIn = Number(s.slice(0, s.length - 2)) / div;
  const widIn = Number(s.slice(-2)) / div;
  if (!lenIn || !widIn) return null;
  return { lenIn, widIn, lenMm: lenIn * 25.4, widMm: widIn * 25.4 };
}
// Qualitative resistance drift under time/temperature stress (schematic shape only;
// mechanism L10 p20: thick-film particle contacts break, thin film stays flat).
function icpkgDriftPct(kind, stress) {
  const s = icpkgClamp(stress, 0, 1);
  return kind === 'thin' ? 0.6 * s : 8 * Math.pow(s, 1.3);
}
// Core-material route by frequency (anchors L10 p42/p46 ferrite 100 kHz-1 MHz,
// p45 air-core spiral above 100 MHz; between anchors is a qualitative transition).
function icpkgFreqRoute(freqHz) {
  const f = Number(freqHz);
  if (!Number.isFinite(f) || f <= 1e6) return 'ferrite';
  if (f >= 1e8) return 'aircore';
  return 'transition';
}
// Margin below the Curie temperature (L10 p42-p43: ferrite 300-600, Fe 770, Co 1131 degC).
function icpkgCurieMargin(tc, temp) {
  const c = Number.isFinite(Number(tc)) ? Number(tc) : 450;
  const t = Number.isFinite(Number(temp)) ? Number(temp) : 25;
  return c - t;
}
// Schematic duplexer S-curves anchored to L10 p58: passband |S| about -3 dB,
// crossover 32.07 GHz, isolation better than 50 dB. Curve shape is redrawn, not fitted.
function icpkgDuplexerDb(freqGHz) {
  const f = icpkgClamp(freqGHz, 14, 50);
  const curve = c => Math.max(-70, -2.6 - 0.55 * (f - c) * (f - c));
  return { s21: curve(26.5), s31: curve(37.64) };
}
// Qualitative interconnect-parasitic index vs regulator-to-chip distance (schematic;
// direction only, L10 p72-p74: discrete -> embedded -> IVR shortens the path).
function icpkgIvrIndex(distMm) {
  return icpkgClamp(distMm, 0, 15) / 15;
}
// Active/passive判据 items (L10 p4-p5, p11): gain + supply decides.
const ICPKG_CLASSIFY_ITEMS = [
  ['传输线（微带线）', 'passive', '无电源、无增益，属无源（p5）'],
  ['电阻器', 'passive', '耗能限流，不能放大（p6）'],
  ['MOSFET 开关', 'active', '掺杂改晶体结构，可开关、需供电（p5）'],
  ['天线', 'passive', '电信号与电磁波互换，无增益（p11）'],
  ['功率放大器', 'active', '提供功率增益，是有源器件（p56）'],
  ['双工器', 'passive', '三端口无源网络，频分收发（p57）'],
];

function icpkgShell(parent, { x, y, w, h, title, note, noteColor }) {
  const g = G(parent, { x, y });
  icpkgCard(g, w, h, title, note, noteColor);
  return g;
}
function icpkgBindRow(slider, { min, max, step, get, set, emit }) {
  return icpkgBindKnob(slider.hit, {
    min, max, step, getVal: get, setVal: set,
    trackX: slider.trackX, trackW: slider.trackW, onUpdate: emit,
  });
}

// ---------- ch01 explorer 1: thick vs thin film resistor drift (L10 p17-p20) ----------
function icpkgResistorState(s, fallback) {
  const f = fallback || { stress: 0, kind: 'thick' };
  const src = (s && typeof s === 'object') ? s : {};
  return {
    stress: icpkgClamp(src.stress !== undefined ? src.stress : f.stress, 0, 1),
    kind: src.kind === 'thin' || src.kind === 'thick' ? src.kind : f.kind,
  };
}
function icpkgResistorExplorer(parent, { x = 110, y = 160, w = 980, h = 570, init = {} } = {}) {
  const g = icpkgShell(parent, { x, y, w, h, title: '厚膜 vs 薄膜：应力下谁先漂', note: '机理 L10 p20 · 曲线定性示意', noteColor: ICPKG_COL.bad });
  // Two cross-sections: thick printed layer with particle contacts, thin sputtered film.
  T(g, '厚膜：丝网印刷+烧结，层厚达 100 μm（p17）', { x: 70, y: 104, size: 18, fill: ICPKG_COL.cu, weight: 700 });
  mk('rect', { x: 70, y: 196, width: 380, height: 30, fill: ICPKG_COL.substrate, opacity: 0.8 }, g);
  T(g, '陶瓷基板', { x: 260, y: 217, size: 15, fill: ICPKG_COL.chalk, weight: 700, anchor: 'middle' });
  const thickBody = mk('rect', { x: 70, y: 126, width: 380, height: 70, fill: ICPKG_COL.cu, opacity: 0.35, stroke: ICPKG_COL.cu, 'stroke-width': 2 }, g);
  const particles = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 9; c++) {
    particles.push(mk('circle', { cx: 96 + c * 42 + (r % 2) * 18, cy: 144 + r * 20, r: 9, fill: ICPKG_COL.bump, stroke: ICPKG_COL.board, 'stroke-width': 1.4 }, g));
  }
  const laser = G(g, { o: 0 });
  mk('path', { d: 'M392 84 L360 126 L376 126 L352 168', stroke: ICPKG_COL.bad, 'stroke-width': 3.4, fill: 'none' }, laser);
  T(laser, '激光修调刻槽（p18）', { x: 404, y: 80, size: 15, fill: ICPKG_COL.bad, weight: 700 });
  T(g, '薄膜：溅射+光刻，厚 0.1~1 μm（p19）', { x: 530, y: 104, size: 18, fill: ICPKG_COL.si, weight: 700 });
  mk('rect', { x: 530, y: 196, width: 380, height: 30, fill: ICPKG_COL.substrate, opacity: 0.8 }, g);
  T(g, '衬底', { x: 720, y: 217, size: 15, fill: ICPKG_COL.chalk, weight: 700, anchor: 'middle' });
  const thinBody = mk('rect', { x: 530, y: 186, width: 380, height: 10, fill: ICPKG_COL.si, stroke: ICPKG_COL.board, 'stroke-width': 1.2 }, g);
  mk('path', { d: 'M560 186 v-26 h90 v26 M700 186 v-26 h90 v26', stroke: ICPKG_COL.si, 'stroke-width': 3, fill: 'none' }, g);
  T(g, '光刻图形精确（非等比）', { x: 720, y: 140, size: 15, fill: ICPKG_COL.dim, weight: 600, anchor: 'middle' });
  // Drift chart: two curves, marker follows stress.
  const chart = { x: 120, y: 286, w: w - 300, h: 130 };
  mk('line', { x1: chart.x, y1: chart.y + chart.h, x2: chart.x + chart.w, y2: chart.y + chart.h, stroke: ICPKG_COL.dim, 'stroke-width': 2.4 }, g);
  mk('line', { x1: chart.x, y1: chart.y, x2: chart.x, y2: chart.y + chart.h, stroke: ICPKG_COL.dim, 'stroke-width': 2.4 }, g);
  T(g, '阻值漂移（示意）', { x: chart.x - 8, y: chart.y - 14, size: 15, fill: ICPKG_COL.dim, weight: 700 });
  T(g, '时间 / 温度应力 →', { x: chart.x + chart.w, y: chart.y + chart.h + 30, size: 15, fill: ICPKG_COL.dim, weight: 600, anchor: 'end' });
  const curvePath = kind => {
    let d = '';
    for (let i = 0; i <= 40; i++) {
      const s = i / 40;
      d += `${i ? 'L' : 'M'}${(chart.x + s * chart.w).toFixed(1)} ${(chart.y + chart.h - icpkgDriftPct(kind, s) / 9 * chart.h).toFixed(1)} `;
    }
    return d;
  };
  mk('path', { d: curvePath('thick'), stroke: ICPKG_COL.cu, 'stroke-width': 3.4, fill: 'none' }, g);
  mk('path', { d: curvePath('thin'), stroke: ICPKG_COL.si, 'stroke-width': 3.4, fill: 'none' }, g);
  T(g, '厚膜漂移', { x: chart.x + chart.w - 130, y: chart.y + 26, size: 16, fill: ICPKG_COL.cu, weight: 700 });
  T(g, '薄膜基本平直', { x: chart.x + chart.w - 130, y: chart.y + chart.h - 16, size: 16, fill: ICPKG_COL.si, weight: 700 });
  const marker = mk('line', { y1: chart.y, y2: chart.y + chart.h, stroke: ICPKG_COL.bump, 'stroke-width': 2.4, 'stroke-dasharray': '5 5' }, g);
  const read1 = T(g, '', { x: 70, y: h - 84, size: 19, fill: ICPKG_COL.chalk, weight: 700 });
  const slider = icpkgSliderRow(g, { label: '应力', y: h - 40, w, lo: 0, hi: 1, labelW: 80, color: ICPKG_COL.cu, fmt: v => `${Math.round(v * 100)}%` });
  const initial = icpkgResistorState(init, { stress: 0, kind: 'thick' });
  let state = { ...initial };
  function render(next) {
    state = icpkgResistorState({ ...state, ...(next || {}) }, state);
    const { stress } = state;
    particles.forEach((el, i) => {
      const broken = stress > 0.15 && ((i * 7) % 10) / 10 < stress * 0.75;
      el.setAttribute('fill', broken ? ICPKG_COL.bad : ICPKG_COL.bump);
      el.setAttribute('opacity', broken ? '0.45' : '1');
    });
    put(laser, { o: stress < 0.1 ? 1 : 0.25 });
    thickBody.setAttribute('stroke-width', '2');
    thinBody.setAttribute('fill', ICPKG_COL.si);
    const mx = chart.x + stress * chart.w;
    marker.setAttribute('x1', mx.toFixed(1));
    marker.setAttribute('x2', mx.toFixed(1));
    read1.textContent = stress < 0.1
      ? '厚膜靠激光修调到目标值；薄膜靠光刻一次成形（p18–p19）'
      : `应力 ${Math.round(stress * 100)}%：厚膜粒子接触被热应变扯断、阻值上漂；薄膜连续膜基本不动（p20）`;
    slider.draw(stress);
    return { ...state };
  }
  render({});
  let onChange = null, liveOn = false;
  const emit = () => { if (onChange) onChange({ ...state }); };
  const ctrl = icpkgBindRow(slider, { min: 0, max: 1, step: 0.02, get: () => state.stress, set: v => render({ stress: v }), emit });
  return {
    g, getState: () => ({ ...state }), getStress: () => state.stress,
    to(next) { return render(typeof next === 'number' ? { stress: next } : (next || {})); },
    live(on = true, cb = null) { liveOn = !!on; onChange = cb; ctrl.enable(liveOn); },
    reset() { return render({ ...initial }); },
    destroy() { ctrl.destroy(); },
  };
}

// ---------- ch01 explorer 2: active/passive classifier (L10 p4-p5) ----------
function icpkgClassifyState(s, fallback) {
  const f = fallback || { idx: 0, score: 0 };
  const src = (s && typeof s === 'object') ? s : {};
  return {
    idx: Math.round(icpkgClamp(src.idx !== undefined ? src.idx : f.idx, 0, ICPKG_CLASSIFY_ITEMS.length)),
    score: Math.round(icpkgClamp(src.score !== undefined ? src.score : f.score, 0, ICPKG_CLASSIFY_ITEMS.length)),
  };
}
function icpkgClassifyExplorer(parent, { x = 110, y = 160, w = 980, h = 570, init = {} } = {}) {
  const g = icpkgShell(parent, { x, y, w, h, title: '判据分类器：能不能提供增益？', note: '判据 L10 p4–p5', noteColor: ICPKG_COL.dim });
  T(g, '无源：不需供电、无增益', { x: 70, y: 110, size: 19, fill: ICPKG_COL.emc, weight: 700 });
  T(g, '有源：需供电、可放大/开关', { x: w - 70, y: 110, size: 19, fill: ICPKG_COL.cu, weight: 700, anchor: 'end' });
  const cardBg = mk('rect', { x: w / 2 - 260, y: 160, width: 520, height: 150, rx: 18, fill: ICPKG_COL.board, stroke: ICPKG_COL.bump, 'stroke-width': 2.6 }, g);
  const itemTxt = T(g, '', { x: w / 2, y: 232, size: 34, fill: ICPKG_COL.chalk, weight: 700, anchor: 'middle' });
  const progTxt = T(g, '', { x: w / 2, y: 282, size: 18, fill: ICPKG_COL.dim, weight: 600, anchor: 'middle' });
  const verdict = T(g, '', { x: w / 2, y: 372, size: 20, fill: ICPKG_COL.chalk, weight: 700, anchor: 'middle' });
  const chips = ICPKG_CLASSIFY_ITEMS.map((it, i) => {
    const cx = 120 + i * ((w - 240) / 5);
    const c = mk('circle', { cx, cy: 440, r: 17, fill: ICPKG_COL.dim, opacity: 0.35, stroke: ICPKG_COL.board, 'stroke-width': 2 }, g);
    T(g, String(i + 1), { x: cx, y: 447, size: 16, fill: ICPKG_COL.board, weight: 700, anchor: 'middle' });
    return c;
  });
  const btnRow = icpkgBtnRow(g, [['passive', '判给无源'], ['active', '判给有源']], { x: w / 2 - 268, y: h - 96, bw: 260 });
  const initial = icpkgClassifyState(init, { idx: 0, score: 0 });
  let state = { ...initial };
  let lastWhy = '';
  function render(next) {
    state = icpkgClassifyState({ ...state, ...(next || {}) }, state);
    const { idx, score } = state;
    const done = idx >= ICPKG_CLASSIFY_ITEMS.length;
    itemTxt.textContent = done ? `判完：${score} / ${ICPKG_CLASSIFY_ITEMS.length} 正确` : ICPKG_CLASSIFY_ITEMS[idx][0];
    progTxt.textContent = done ? '判据回收：无增益、不需供电 = 无源' : `第 ${idx + 1} / ${ICPKG_CLASSIFY_ITEMS.length} 张 · 已对 ${score} 张`;
    verdict.textContent = lastWhy;
    cardBg.setAttribute('stroke', done ? ICPKG_COL.emc : ICPKG_COL.bump);
    chips.forEach((c, i) => c.setAttribute('opacity', i < idx ? '0.95' : '0.35'));
    return { ...state };
  }
  render({});
  let onChange = null, liveOn = false;
  const emit = () => { if (onChange) onChange({ ...state }); };
  const unbind = btnRow.bind(() => liveOn, k => {
    if (state.idx >= ICPKG_CLASSIFY_ITEMS.length) return;
    const item = ICPKG_CLASSIFY_ITEMS[state.idx];
    const right = k === item[1];
    lastWhy = (right ? '✓ ' : '✗ ') + item[2];
    render({ idx: state.idx + 1, score: state.score + (right ? 1 : 0) });
    emit();
  });
  return {
    g, getState: () => ({ ...state }),
    getScore: () => state.score,
    getDone: () => state.idx >= ICPKG_CLASSIFY_ITEMS.length,
    to(next) { lastWhy = ''; return render(next || {}); },
    live(on = true, cb = null) { liveOn = !!on; onChange = cb; btnRow.setLive(liveOn); },
    reset() { lastWhy = ''; return render({ ...initial }); },
    destroy() { unbind(); },
  };
}

// ---------- ch02 explorer 1: capacitance formula lab (L10 p22-p24, p79) ----------
const ICPKG_CAP_PRESETS = [
  ['sio2', '氧化硅 εᵣ4', 4],
  ['ta2o5', '五氧化二钽 23', 23],
  ['batio3', '钛酸钡 1000', 1000],
  ['homework', '作业 εᵣ4000', 4000],
];
function icpkgCapState(s, fallback) {
  const f = fallback || { eps: 23, area: 1, dUm: 10, layers: 1 };
  const src = (s && typeof s === 'object') ? s : {};
  return {
    eps: icpkgClamp(src.eps !== undefined ? src.eps : f.eps, 1, 10000),
    area: icpkgClamp(src.area !== undefined ? src.area : f.area, 0.1, 4),
    dUm: icpkgClamp(src.dUm !== undefined ? src.dUm : f.dUm, 1, 40),
    layers: Math.round(icpkgClamp(src.layers !== undefined ? src.layers : f.layers, 1, 120)),
  };
}
function icpkgCapLabExplorer(parent, { x = 110, y = 160, w = 980, h = 570, init = {} } = {}) {
  const g = icpkgShell(parent, { x, y, w, h, title: '电容公式实验室：C = N·εᵣε₀A/d', note: '公式 L10 p22 · 作业 p79', noteColor: ICPKG_COL.dim });
  // Plate cross-section: width follows area, gap follows d, mini stack shows layers.
  const plateTop = mk('rect', { y: 120, height: 20, fill: ICPKG_COL.cu, stroke: ICPKG_COL.board, 'stroke-width': 1.6 }, g);
  const diel = mk('rect', { y: 140, fill: ICPKG_COL.emc, opacity: 0.45, stroke: ICPKG_COL.emc, 'stroke-width': 1.6 }, g);
  const plateBot = mk('rect', { height: 20, fill: ICPKG_COL.cu, stroke: ICPKG_COL.board, 'stroke-width': 1.6 }, g);
  T(g, '金属极板', { x: 84, y: 112, size: 15, fill: ICPKG_COL.cu, weight: 700 });
  const dielTxt = T(g, '', { x: 84, y: 0, size: 15, fill: ICPKG_COL.emc, weight: 700 });
  const stackG = G(g);
  T(g, '叠层并联（示意）', { x: w - 84, y: 112, size: 15, fill: ICPKG_COL.dim, weight: 700, anchor: 'end' });
  const stackBars = [];
  for (let i = 0; i < 12; i++) stackBars.push(mk('rect', { x: w - 264, y: 126 + i * 13, width: 180, height: 8, fill: i % 2 ? ICPKG_COL.emc : ICPKG_COL.cu, opacity: 0.9 }, stackG));
  const read1 = T(g, '', { x: 70, y: 330, size: 24, fill: ICPKG_COL.bump, weight: 700 });
  const read2 = T(g, '', { x: 70, y: 368, size: 17, fill: ICPKG_COL.dim, weight: 600 });
  const btnRow = icpkgBtnRow(g, ICPKG_CAP_PRESETS.map(p => [p[0], p[1]]), { x: 60, y: 392, bw: 205, bh: 44 });
  const sArea = icpkgSliderRow(g, { label: '面积 A', y: h - 108, w, lo: 0.1, hi: 4, labelW: 110, fmt: v => `${v.toFixed(1)} cm²` });
  const sD = icpkgSliderRow(g, { label: '间距 d', y: h - 74, w, lo: 1, hi: 40, labelW: 110, color: ICPKG_COL.emc, fmt: v => `${v.toFixed(0)} μm` });
  const sN = icpkgSliderRow(g, { label: '层数 N', y: h - 40, w, lo: 1, hi: 120, labelW: 110, color: ICPKG_COL.si, fmt: v => `${Math.round(v)} 层` });
  const initial = icpkgCapState(init, { eps: 23, area: 1, dUm: 10, layers: 1 });
  let state = { ...initial };
  function render(next) {
    state = icpkgCapState({ ...state, ...(next || {}) }, state);
    const { eps, area, dUm, layers } = state;
    const pw = 180 + area * 110, px = 300 - pw / 2, gap = 18 + dUm * 2.6;
    [plateTop, diel, plateBot].forEach(el => { el.setAttribute('x', px.toFixed(1)); el.setAttribute('width', pw.toFixed(1)); });
    diel.setAttribute('height', gap.toFixed(1));
    plateBot.setAttribute('y', (140 + gap).toFixed(1));
    put(dielTxt, { x: px + pw + 18, y: 140 + gap / 2 + 5 });
    dielTxt.textContent = `介质 d=${dUm.toFixed(0)} μm`;
    stackBars.forEach((el, i) => el.setAttribute('opacity', i < Math.min(12, Math.ceil(layers / 10)) ? '0.95' : '0.15'));
    const cap = icpkgCapMicroF(eps, area, dUm, layers);
    read1.textContent = `C = ${cap >= 0.01 ? cap.toFixed(4) : cap.toExponential(2)} μF`;
    read2.textContent = `εᵣ=${eps} · A=${area.toFixed(1)} cm² · d=${dUm.toFixed(0)} μm · N=${layers}（ε₀=8.854×10⁻¹² F/m，p77）`;
    const active = ICPKG_CAP_PRESETS.find(p => p[2] === eps);
    btnRow.mark(active ? active[0] : '');
    sArea.draw(area); sD.draw(dUm); sN.draw(layers);
    return { ...state };
  }
  render({});
  let onChange = null, liveOn = false;
  const emit = () => { if (onChange) onChange({ ...state }); };
  const unbind = btnRow.bind(() => liveOn, k => {
    const p = ICPKG_CAP_PRESETS.find(q => q[0] === k);
    if (!p) return;
    if (k === 'homework') render({ eps: 4000, area: 1, dUm: 10, layers: 40 });
    else render({ eps: p[2] });
    emit();
  });
  const ctrls = [
    icpkgBindRow(sArea, { min: 0.1, max: 4, step: 0.1, get: () => state.area, set: v => render({ area: v }), emit }),
    icpkgBindRow(sD, { min: 1, max: 40, step: 1, get: () => state.dUm, set: v => render({ dUm: v }), emit }),
    icpkgBindRow(sN, { min: 1, max: 120, step: 1, get: () => state.layers, set: v => render({ layers: v }), emit }),
  ];
  return {
    g, getState: () => ({ ...state }),
    getCap: () => icpkgCapMicroF(state.eps, state.area, state.dUm, state.layers),
    to(next) { return render(next || {}); },
    live(on = true, cb = null) { liveOn = !!on; onChange = cb; btnRow.setLive(liveOn); ctrls.forEach(c => c.enable(liveOn)); },
    reset() { return render({ ...initial }); },
    destroy() { unbind(); ctrls.forEach(c => c.destroy()); },
  };
}

// ---------- ch02 explorer 2: MLCC 13-step process stepper (L10 p25) ----------
const ICPKG_MLCC_STEPS = [
  '陶瓷粉', '陶瓷浆料', '流延成膜', '划片', '丝网印刷电极', '叠片', '层压',
  '切片', '排胶和烧结', '制作端电极', '端电极烧结', '测试', '出货',
];
function icpkgMlccState(s, fallback) {
  const f = fallback || { step: 0 };
  const src = (s && typeof s === 'object') ? s : {};
  return { step: Math.round(icpkgClamp(src.step !== undefined ? src.step : f.step, 0, 12)) };
}
function icpkgMlccExplorer(parent, { x = 110, y = 160, w = 980, h = 570, init = {} } = {}) {
  const g = icpkgShell(parent, { x, y, w, h, title: 'MLCC 十三步：从陶瓷粉到出货', note: '流程 L10 p25', noteColor: ICPKG_COL.dim });
  // Cross-section stack grows as steps advance; end electrodes appear at step 10.
  const stack = { x: 300, y: 150, w: 380, layerH: 15 };
  const layers = [];
  for (let i = 0; i < 9; i++) {
    layers.push(mk('rect', { x: stack.x, y: stack.y + i * stack.layerH, width: stack.w, height: stack.layerH - 3, fill: i % 2 ? ICPKG_COL.cu : ICPKG_COL.emc, opacity: 0.9 }, g));
  }
  const endL = mk('rect', { x: stack.x - 34, y: stack.y - 6, width: 34, height: 9 * stack.layerH + 6, fill: ICPKG_COL.bump, stroke: ICPKG_COL.board, 'stroke-width': 1.6 }, g);
  const endR = mk('rect', { x: stack.x + stack.w, y: stack.y - 6, width: 34, height: 9 * stack.layerH + 6, fill: ICPKG_COL.bump, stroke: ICPKG_COL.board, 'stroke-width': 1.6 }, g);
  T(g, '介质/电极交替叠层剖面', { x: stack.x + stack.w / 2, y: stack.y + 9 * stack.layerH + 36, size: 16, fill: ICPKG_COL.dim, weight: 600, anchor: 'middle' });
  const stepTxt = T(g, '', { x: w / 2, y: 380, size: 27, fill: ICPKG_COL.bump, weight: 700, anchor: 'middle' });
  const noteTxt = T(g, '', { x: w / 2, y: 422, size: 18, fill: ICPKG_COL.chalk, weight: 600, anchor: 'middle' });
  const dots = ICPKG_MLCC_STEPS.map((s, i) => {
    const cx = 90 + i * ((w - 180) / 12);
    const c = mk('circle', { cx, cy: 466, r: 13, fill: ICPKG_COL.dim, opacity: 0.35, stroke: ICPKG_COL.board, 'stroke-width': 2 }, g);
    return c;
  });
  const NOTES = ['原料粉体', '调成可流延的浆料', '陶瓷介质膜流延成型', '切成单片', '在介质膜上印电极图形', '介质与电极交替叠片', '压实成坯体', '切成单颗', '陶瓷与金属电极共烧', '两端做端电极', '端电极烧结牢固', '电性能测试分选', '包装出货'];
  const slider = icpkgSliderRow(g, { label: '工艺步', y: h - 40, w, lo: 0, hi: 12, labelW: 110, fmt: v => `第 ${Math.round(v) + 1} 步` });
  const initial = icpkgMlccState(init, { step: 0 });
  let state = { ...initial };
  function render(next) {
    state = icpkgMlccState({ ...state, ...(next || {}) }, state);
    const { step } = state;
    const shown = step < 5 ? 1 : step < 6 ? 4 : 9;
    layers.forEach((el, i) => el.setAttribute('opacity', i < shown ? '0.95' : '0.12'));
    const ends = step >= 9 ? '1' : '0.12';
    endL.setAttribute('opacity', ends); endR.setAttribute('opacity', ends);
    stepTxt.textContent = `${step + 1}. ${ICPKG_MLCC_STEPS[step]}`;
    noteTxt.textContent = NOTES[step];
    dots.forEach((c, i) => { c.setAttribute('fill', i <= step ? ICPKG_COL.emc : ICPKG_COL.dim); c.setAttribute('opacity', i <= step ? '0.95' : '0.35'); });
    slider.draw(step);
    return { ...state };
  }
  render({});
  let onChange = null, liveOn = false;
  const emit = () => { if (onChange) onChange({ ...state }); };
  const ctrl = icpkgBindRow(slider, { min: 0, max: 12, step: 1, get: () => state.step, set: v => render({ step: v }), emit });
  return {
    g, getState: () => ({ ...state }), getStep: () => state.step,
    to(next) { return render(typeof next === 'number' ? { step: next } : (next || {})); },
    live(on = true, cb = null) { liveOn = !!on; onChange = cb; ctrl.enable(liveOn); },
    reset() { return render({ ...initial }); },
    destroy() { ctrl.destroy(); },
  };
}

// ---------- ch02 explorer 3: EIA size-code decoder (L10 p26-p27) ----------
function icpkgSizeState(s, fallback) {
  const f = fallback || { code: '1206' };
  const src = (s && typeof s === 'object') ? s : {};
  return { code: src.code === '01005' || src.code === '1206' ? src.code : f.code };
}
function icpkgSizeExplorer(parent, { x = 110, y = 160, w = 980, h = 570, init = {} } = {}) {
  const g = icpkgShell(parent, { x, y, w, h, title: '尺寸编码解码器：1206 与 01005', note: '编码 L10 p26–p27', noteColor: ICPKG_COL.dim });
  T(g, '前两位 = 长度，后两位 = 宽度，单位密尔（0.001 in）', { x: 70, y: 104, size: 18, fill: ICPKG_COL.chalk, weight: 600 });
  const big = mk('rect', { fill: ICPKG_COL.cu, opacity: 0.85, stroke: ICPKG_COL.board, 'stroke-width': 2 }, g);
  const capL = mk('rect', { fill: ICPKG_COL.bump }, g);
  const capR = mk('rect', { fill: ICPKG_COL.bump }, g);
  const small = mk('rect', { fill: ICPKG_COL.si, opacity: 0.9, stroke: ICPKG_COL.board, 'stroke-width': 1.6 }, g);
  T(g, '1206 实物比例', { x: 300, y: 168, size: 16, fill: ICPKG_COL.cu, weight: 700, anchor: 'middle' });
  T(g, '01005 同比例', { x: 760, y: 168, size: 16, fill: ICPKG_COL.si, weight: 700, anchor: 'middle' });
  const read1 = T(g, '', { x: 70, y: 452, size: 23, fill: ICPKG_COL.bump, weight: 700 });
  const read2 = T(g, '', { x: 70, y: 492, size: 18, fill: ICPKG_COL.chalk, weight: 600 });
  const btnRow = icpkgBtnRow(g, [['1206', '1206'], ['01005', '01005']], { x: w / 2 - 268, y: h - 84, bw: 260, bh: 46 });
  const initial = icpkgSizeState(init, { code: '1206' });
  let state = { ...initial };
  function render(next) {
    state = icpkgSizeState({ ...state, ...(next || {}) }, state);
    const { code } = state;
    const d = icpkgDecodeSize(code);
    const scale = 150; // px per mm, both footprints share it
    const bw = icpkgDecodeSize('1206').lenMm * scale, bh = icpkgDecodeSize('1206').widMm * scale;
    big.setAttribute('x', (300 - bw / 2).toFixed(1)); big.setAttribute('y', (300 - bh / 2).toFixed(1));
    big.setAttribute('width', bw.toFixed(1)); big.setAttribute('height', bh.toFixed(1));
    big.setAttribute('opacity', code === '1206' ? '0.95' : '0.35');
    [capL, capR].forEach((el, i) => {
      el.setAttribute('x', (300 - bw / 2 + i * (bw - 56)).toFixed(1));
      el.setAttribute('y', (300 - bh / 2).toFixed(1));
      el.setAttribute('width', '56'); el.setAttribute('height', bh.toFixed(1));
      el.setAttribute('opacity', code === '1206' ? '0.95' : '0.35');
    });
    const sw = icpkgDecodeSize('01005').lenMm * scale, sh = icpkgDecodeSize('01005').widMm * scale;
    small.setAttribute('x', (760 - sw / 2).toFixed(1)); small.setAttribute('y', (300 - sh / 2).toFixed(1));
    small.setAttribute('width', Math.max(18, sw).toFixed(1)); small.setAttribute('height', Math.max(12, sh).toFixed(1));
    small.setAttribute('opacity', code === '01005' ? '1' : '0.4');
    read1.textContent = `${code} = ${d.lenIn.toFixed(3)} in × ${d.widIn.toFixed(3)} in ≈ ${d.lenMm.toFixed(2)} × ${d.widMm.toFixed(2)} mm`;
    read2.textContent = code === '01005'
      ? '01005 是英制编码，公制对应 0402（约 0.4×0.2 mm）；越小贴装成本越高（p27 校正）'
      : '12 指 0.120 in 而非 0.012 in；高度随电容变化（p26）';
    btnRow.mark(code);
    return { ...state };
  }
  render({});
  let onChange = null, liveOn = false;
  const emit = () => { if (onChange) onChange({ ...state }); };
  const unbind = btnRow.bind(() => liveOn, k => { render({ code: k }); emit(); });
  return {
    g, getState: () => ({ ...state }), getCode: () => state.code,
    to(next) { return render(typeof next === 'string' ? { code: next } : (next || {})); },
    live(on = true, cb = null) { liveOn = !!on; onChange = cb; btnRow.setLive(liveOn); },
    reset() { return render({ ...initial }); },
    destroy() { unbind(); },
  };
}

// ---------- ch03 explorer 1: inductor topology + frequency route (L10 p42-p45) ----------
function icpkgInductorState(s, fallback) {
  const f = fallback || { topo: 'spiral', logF: 5.5 };
  const src = (s && typeof s === 'object') ? s : {};
  return {
    topo: src.topo === 'toroid' || src.topo === 'spiral' ? src.topo : f.topo,
    logF: icpkgClamp(src.logF !== undefined ? src.logF : f.logF, 5, 8.3),
  };
}
function icpkgInductorExplorer(parent, { x = 110, y = 160, w = 980, h = 570, init = {} } = {}) {
  const g = icpkgShell(parent, { x, y, w, h, title: '螺旋 vs 环形：磁力线关不关得住', note: '拓扑 L10 p44 · 选型 p42/p45', noteColor: ICPKG_COL.dim });
  const spiralG = G(g);
  let spiralD = '';
  for (let i = 0; i <= 220; i++) {
    const t = i / 220, ang = t * Math.PI * 9, r = 18 + t * 118;
    spiralD += `${i ? 'L' : 'M'}${(300 + r * Math.cos(ang)).toFixed(1)} ${(262 + r * Math.sin(ang) * 0.72).toFixed(1)} `;
  }
  mk('path', { d: spiralD, stroke: ICPKG_COL.cu, 'stroke-width': 7, fill: 'none', 'stroke-linecap': 'round' }, spiralG);
  [70, 112, 154].forEach(r => mk('ellipse', { cx: 300, cy: 262, rx: r + 46, ry: r * 0.72 + 30, fill: 'none', stroke: ICPKG_COL.bad, 'stroke-width': 2.2, 'stroke-dasharray': '6 6', 'stroke-opacity': 0.75 }, spiralG));
  T(spiralG, '螺旋式：磁力线向外散', { x: 300, y: 104, size: 18, fill: ICPKG_COL.cu, weight: 700, anchor: 'middle' });
  const toroidG = G(g);
  mk('circle', { cx: 700, cy: 262, r: 118, fill: 'none', stroke: ICPKG_COL.substrate, 'stroke-width': 52, opacity: 0.85 }, toroidG);
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * Math.PI * 2;
    mk('line', {
      x1: 700 + 88 * Math.cos(a), y1: 262 + 88 * Math.sin(a),
      x2: 700 + 148 * Math.cos(a), y2: 262 + 148 * Math.sin(a),
      stroke: ICPKG_COL.cu, 'stroke-width': 7, 'stroke-linecap': 'round',
    }, toroidG);
  }
  mk('circle', { cx: 700, cy: 262, r: 118, fill: 'none', stroke: ICPKG_COL.bad, 'stroke-width': 2.4, 'stroke-dasharray': '7 6', 'stroke-opacity': 0.9 }, toroidG);
  T(toroidG, '环形式：磁力线关在环里', { x: 700, y: 104, size: 18, fill: ICPKG_COL.si, weight: 700, anchor: 'middle' });
  const read1 = T(g, '', { x: 70, y: h - 128, size: 20, fill: ICPKG_COL.bump, weight: 700 });
  const btnRow = icpkgBtnRow(g, [['spiral', '螺旋式'], ['toroid', '环形式']], { x: 70, y: h - 96, bw: 200, bh: 44 });
  const slider = icpkgSliderRow(g, { label: '频率', y: h - 40, w, lo: 5, hi: 8.3, labelW: 90, fmt: v => v < 6 ? `${Math.round(Math.pow(10, v) / 1000)} kHz` : `${(Math.pow(10, v) / 1e6).toFixed(0)} MHz` });
  const initial = icpkgInductorState(init, { topo: 'spiral', logF: 5.5 });
  let state = { ...initial };
  function render(next) {
    state = icpkgInductorState({ ...state, ...(next || {}) }, state);
    const { topo, logF } = state;
    put(spiralG, { o: topo === 'spiral' ? 1 : 0.28 });
    put(toroidG, { o: topo === 'toroid' ? 1 : 0.28 });
    const route = icpkgFreqRoute(Math.pow(10, logF));
    read1.textContent = route === 'ferrite'
      ? '100 kHz~1 MHz：软磁铁氧体磁心，高电阻率抑涡流（p42）'
      : route === 'aircore'
        ? '>100 MHz：非磁心螺旋可直接集成进封装/功率 IC（p45）'
        : '1~100 MHz 过渡带：按电感与 Q 值定性权衡（示意）';
    btnRow.mark(topo);
    slider.draw(logF);
    return { ...state };
  }
  render({});
  let onChange = null, liveOn = false;
  const emit = () => { if (onChange) onChange({ ...state }); };
  const unbind = btnRow.bind(() => liveOn, k => { render({ topo: k }); emit(); });
  const ctrl = icpkgBindRow(slider, { min: 5, max: 8.3, step: 0.05, get: () => state.logF, set: v => render({ logF: v }), emit });
  return {
    g, getState: () => ({ ...state }), getLogF: () => state.logF,
    to(next) { return render(next || {}); },
    live(on = true, cb = null) { liveOn = !!on; onChange = cb; btnRow.setLive(liveOn); ctrl.enable(liveOn); },
    reset() { return render({ ...initial }); },
    destroy() { unbind(); ctrl.destroy(); },
  };
}

// ---------- ch03 explorer 2: Curie temperature margin (L10 p42-p43) ----------
const ICPKG_CURIE_MATS = [['ferrite', '铁氧体 Tc≈450℃', 450], ['iron', '铁 Tc 770℃', 770], ['cobalt', '钴 Tc 1131℃', 1131]];
function icpkgCurieState(s, fallback) {
  const f = fallback || { mat: 'ferrite', temp: 120 };
  const src = (s && typeof s === 'object') ? s : {};
  return {
    mat: ICPKG_CURIE_MATS.some(m => m[0] === src.mat) ? src.mat : f.mat,
    temp: icpkgClamp(src.temp !== undefined ? src.temp : f.temp, 25, 1200),
  };
}
function icpkgCurieExplorer(parent, { x = 110, y = 160, w = 980, h = 570, init = {} } = {}) {
  const g = icpkgShell(parent, { x, y, w, h, title: '居里温度余量计：磁畴何时乱掉', note: 'Tc L10 p42–p43 · 铁氧体 300~600℃', noteColor: ICPKG_COL.dim });
  const arrows = [];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 8; c++) {
    const cx = 150 + c * 96, cy = 150 + r * 62;
    arrows.push({ cx, cy, el: mk('path', { d: '', stroke: ICPKG_COL.si, 'stroke-width': 4, fill: 'none', 'stroke-linecap': 'round' }, g) });
  }
  T(g, '磁畴取向（示意）', { x: 70, y: 110, size: 16, fill: ICPKG_COL.dim, weight: 700 });
  const read1 = T(g, '', { x: 70, y: h - 128, size: 20, fill: ICPKG_COL.bump, weight: 700 });
  const btnRow = icpkgBtnRow(g, ICPKG_CURIE_MATS.map(m => [m[0], m[1]]), { x: 70, y: h - 96, bw: 270, bh: 44 });
  const slider = icpkgSliderRow(g, { label: '工作温度', y: h - 40, w, lo: 25, hi: 1200, labelW: 130, color: ICPKG_COL.bad, fmt: v => `${Math.round(v)}℃` });
  const initial = icpkgCurieState(init, { mat: 'ferrite', temp: 120 });
  let state = { ...initial };
  function render(next) {
    state = icpkgCurieState({ ...state, ...(next || {}) }, state);
    const { mat, temp } = state;
    const tc = ICPKG_CURIE_MATS.find(m => m[0] === mat)[2];
    const disorder = icpkgClamp(temp / tc, 0, 1.15);
    arrows.forEach((a, i) => {
      const ang = -Math.PI / 2 + disorder * Math.sin(i * 2.399) * 2.6;
      const len = 24 * (1 - 0.45 * Math.min(1, disorder));
      const x2 = a.cx + len * Math.cos(ang), y2 = a.cy + len * Math.sin(ang);
      a.el.setAttribute('d', `M${a.cx} ${a.cy} L${x2.toFixed(1)} ${y2.toFixed(1)}`);
      a.el.setAttribute('stroke', temp >= tc ? ICPKG_COL.bad : disorder > 0.75 ? ICPKG_COL.cu : ICPKG_COL.si);
    });
    const margin = icpkgCurieMargin(tc, temp);
    read1.textContent = margin > 0
      ? `距 Tc 余量 ${Math.round(margin)}℃：自发磁化还在，磁心可用`
      : '已越过 Tc：磁化降到零，转为顺磁，电感失效（p43）';
    read1.setAttribute('fill', margin > 0 ? ICPKG_COL.emc : ICPKG_COL.bad);
    btnRow.mark(mat);
    slider.draw(temp);
    return { ...state };
  }
  render({});
  let onChange = null, liveOn = false;
  const emit = () => { if (onChange) onChange({ ...state }); };
  const unbind = btnRow.bind(() => liveOn, k => { render({ mat: k }); emit(); });
  const ctrl = icpkgBindRow(slider, { min: 25, max: 1200, step: 5, get: () => state.temp, set: v => render({ temp: v }), emit });
  return {
    g, getState: () => ({ ...state }),
    getMargin: () => icpkgCurieMargin(ICPKG_CURIE_MATS.find(m => m[0] === state.mat)[2], state.temp),
    to(next) { return render(next || {}); },
    live(on = true, cb = null) { liveOn = !!on; onChange = cb; btnRow.setLive(liveOn); ctrl.enable(liveOn); },
    reset() { return render({ ...initial }); },
    destroy() { unbind(); ctrl.destroy(); },
  };
}

// ---------- ch03 explorer 3: discrete -> IPD -> embedded morph (L10 p50-p54) ----------
function icpkgIntegrateState(s, fallback) {
  const f = fallback || { stage: 0 };
  const src = (s && typeof s === 'object') ? s : {};
  return { stage: icpkgClamp(src.stage !== undefined ? src.stage : f.stage, 0, 2) };
}
function icpkgIntegrateExplorer(parent, { x = 110, y = 160, w = 980, h = 570, init = {} } = {}) {
  const g = icpkgShell(parent, { x, y, w, h, title: '集成推进器：分立 → IPD → 埋入基板', note: '演进坐标 L10 p50 · 定性', noteColor: ICPKG_COL.dim });
  // Board slab; IC fixed at left; passives travel from board top into the slab.
  mk('rect', { x: 110, y: 330, width: w - 220, height: 92, rx: 10, fill: ICPKG_COL.substrate, opacity: 0.75 }, g);
  T(g, '电路板 / 基板', { x: w / 2, y: 404, size: 17, fill: ICPKG_COL.chalk, weight: 700, anchor: 'middle' });
  mk('rect', { x: 170, y: 252, width: 190, height: 64, rx: 8, fill: ICPKG_COL.si, opacity: 0.55, stroke: ICPKG_COL.si, 'stroke-width': 2.4 }, g);
  T(g, 'IC 芯片', { x: 265, y: 292, size: 20, fill: ICPKG_COL.chalk, weight: 700, anchor: 'middle' });
  const passives = [];
  const cols = [ICPKG_COL.cu, ICPKG_COL.emc, ICPKG_COL.bump, ICPKG_COL.cu, ICPKG_COL.emc];
  for (let i = 0; i < 5; i++) {
    const grp = G(g);
    mk('rect', { x: -34, y: -22, width: 68, height: 44, rx: 7, fill: cols[i], opacity: 0.9, stroke: ICPKG_COL.board, 'stroke-width': 1.8 }, grp);
    T(grp, ['R', 'C', 'L', 'C', 'R'][i], { x: 0, y: 8, size: 20, fill: ICPKG_COL.board, weight: 700, anchor: 'middle' });
    passives.push(grp);
  }
  const link = mk('line', { x1: 360, y1: 284, stroke: ICPKG_COL.bump, 'stroke-width': 3.4, 'stroke-dasharray': '7 5' }, g);
  const stageTxt = T(g, '', { x: w / 2, y: 140, size: 26, fill: ICPKG_COL.bump, weight: 700, anchor: 'middle' });
  const read1 = T(g, '', { x: 70, y: h - 84, size: 19, fill: ICPKG_COL.chalk, weight: 700 });
  const slider = icpkgSliderRow(g, { label: '集成度', y: h - 40, w, lo: 0, hi: 2, labelW: 110, fmt: v => ['分立贴装', 'IPD 集成', '埋入基板'][Math.round(v)] });
  const initial = icpkgIntegrateState(init, { stage: 0 });
  let state = { ...initial };
  const POS = [
    [[520, 292], [630, 292], [740, 292], [850, 292], [920, 292]],
    [[500, 300], [580, 300], [660, 300], [740, 300], [820, 300]],
    [[470, 376], [560, 376], [650, 376], [740, 376], [830, 376]],
  ];
  function render(next) {
    state = icpkgIntegrateState({ ...state, ...(next || {}) }, state);
    const { stage } = state;
    const i0 = Math.min(1, Math.floor(stage)), fr = stage - i0;
    passives.forEach((grp, i) => {
      const a = POS[i0][i], b = POS[i0 + 1][i];
      put(grp, { x: a[0] + (b[0] - a[0]) * fr, y: a[1] + (b[1] - a[1]) * fr });
    });
    const firstX = POS[i0][0][0] + (POS[i0 + 1][0][0] - POS[i0][0][0]) * fr;
    link.setAttribute('x2', (firstX - 36).toFixed(1));
    link.setAttribute('y2', stage > 1.5 ? '340' : '292');
    const names = ['分立无源：单独制造、表面贴装（p51）', 'IPD：同基板制作互连，离 IC 更近（p52）', '嵌入式：埋进层压板/积层（p54）'];
    stageTxt.textContent = names[Math.round(stage)];
    read1.textContent = `元件密度 ↑ · 互连长度 ↓（p50 坐标方向，定性）· 互连约 ${Math.round(160 - stage * 55)}（示意单位）`;
    slider.draw(stage);
    return { ...state };
  }
  render({});
  let onChange = null, liveOn = false;
  const emit = () => { if (onChange) onChange({ ...state }); };
  const ctrl = icpkgBindRow(slider, { min: 0, max: 2, step: 0.02, get: () => state.stage, set: v => render({ stage: v }), emit });
  return {
    g, getState: () => ({ ...state }), getStage: () => state.stage,
    to(next) { return render(typeof next === 'number' ? { stage: next } : (next || {})); },
    live(on = true, cb = null) { liveOn = !!on; onChange = cb; ctrl.enable(liveOn); },
    reset() { return render({ ...initial }); },
    destroy() { ctrl.destroy(); },
  };
}

// ---------- ch04 explorer 1: glass duplexer S-curve reader (L10 p57-p58) ----------
function icpkgDuplexerState(s, fallback) {
  const f = fallback || { freq: 26.5 };
  const src = (s && typeof s === 'object') ? s : {};
  return { freq: icpkgClamp(src.freq !== undefined ? src.freq : f.freq, 14, 50) };
}
function icpkgDuplexerExplorer(parent, { x = 110, y = 160, w = 980, h = 570, init = {} } = {}) {
  const g = icpkgShell(parent, { x, y, w, h, title: '双工器 S 参数读图器：两条通带', note: '锚点 L10 p58 · 曲线重绘示意', noteColor: ICPKG_COL.bad });
  const plot = { x: 110, y: 110, w: w - 220, h: 300 };
  const fx = f => plot.x + (f - 14) / 36 * plot.w;
  const fy = db => plot.y + (-db) / 70 * plot.h;
  mk('line', { x1: plot.x, y1: plot.y + plot.h, x2: plot.x + plot.w, y2: plot.y + plot.h, stroke: ICPKG_COL.dim, 'stroke-width': 2.4 }, g);
  mk('line', { x1: plot.x, y1: plot.y, x2: plot.x, y2: plot.y + plot.h, stroke: ICPKG_COL.dim, 'stroke-width': 2.4 }, g);
  [14, 20, 26.5, 32.07, 37.64, 44, 50].forEach(f => {
    T(g, f === 32.07 ? '32.07' : String(Math.round(f)), { x: fx(f), y: plot.y + plot.h + 30, size: 15, fill: f === 32.07 ? ICPKG_COL.bump : ICPKG_COL.dim, weight: 700, anchor: 'middle' });
  });
  T(g, '频率 GHz', { x: plot.x + plot.w, y: plot.y + plot.h + 58, size: 15, fill: ICPKG_COL.dim, weight: 600, anchor: 'end' });
  [0, -3, -20, -50].forEach(db => {
    mk('line', { x1: plot.x, y1: fy(db), x2: plot.x + plot.w, y2: fy(db), stroke: ICPKG_COL.dim, 'stroke-width': 1.4, 'stroke-dasharray': '4 6', 'stroke-opacity': 0.5 }, g);
    T(g, `${db} dB`, { x: plot.x - 10, y: fy(db) + 5, size: 14, fill: db === -3 ? ICPKG_COL.bump : ICPKG_COL.dim, weight: 700, anchor: 'end' });
  });
  mk('line', { x1: fx(32.07), y1: plot.y, x2: fx(32.07), y2: plot.y + plot.h, stroke: ICPKG_COL.bump, 'stroke-width': 2, 'stroke-dasharray': '6 5', 'stroke-opacity': 0.8 }, g);
  T(g, '交叉点 32.07 GHz', { x: fx(32.07), y: plot.y - 14, size: 16, fill: ICPKG_COL.bump, weight: 700, anchor: 'middle' });
  const curveD = key => {
    let d = '';
    for (let i = 0; i <= 72; i++) {
      const f = 14 + i / 72 * 36;
      d += `${i ? 'L' : 'M'}${fx(f).toFixed(1)} ${fy(icpkgDuplexerDb(f)[key]).toFixed(1)} `;
    }
    return d;
  };
  mk('path', { d: curveD('s21'), stroke: ICPKG_COL.si, 'stroke-width': 3.6, fill: 'none' }, g);
  mk('path', { d: curveD('s31'), stroke: ICPKG_COL.emc, 'stroke-width': 3.6, fill: 'none' }, g);
  T(g, '|S₂₁| 低频通带', { x: fx(26.5), y: fy(-2.6) - 18, size: 17, fill: ICPKG_COL.si, weight: 700, anchor: 'middle' });
  T(g, '|S₃₁| 高频通带', { x: fx(37.64), y: fy(-2.6) - 18, size: 17, fill: ICPKG_COL.emc, weight: 700, anchor: 'middle' });
  const marker = mk('line', { y1: plot.y, y2: plot.y + plot.h, stroke: ICPKG_COL.bump, 'stroke-width': 2.6 }, g);
  const dot21 = mk('circle', { r: 8, fill: ICPKG_COL.si, stroke: ICPKG_COL.board, 'stroke-width': 2.4 }, g);
  const dot31 = mk('circle', { r: 8, fill: ICPKG_COL.emc, stroke: ICPKG_COL.board, 'stroke-width': 2.4 }, g);
  const read1 = T(g, '', { x: 70, y: h - 84, size: 19, fill: ICPKG_COL.chalk, weight: 700 });
  const slider = icpkgSliderRow(g, { label: '频率', y: h - 40, w, lo: 14, hi: 50, labelW: 90, fmt: v => `${v.toFixed(2)} GHz` });
  const initial = icpkgDuplexerState(init, { freq: 26.5 });
  let state = { ...initial };
  function render(next) {
    state = icpkgDuplexerState({ ...state, ...(next || {}) }, state);
    const { freq } = state;
    const { s21, s31 } = icpkgDuplexerDb(freq);
    marker.setAttribute('x1', fx(freq).toFixed(1)); marker.setAttribute('x2', fx(freq).toFixed(1));
    dot21.setAttribute('cx', fx(freq).toFixed(1)); dot21.setAttribute('cy', fy(s21).toFixed(1));
    dot31.setAttribute('cx', fx(freq).toFixed(1)); dot31.setAttribute('cy', fy(s31).toFixed(1));
    read1.textContent = Math.abs(freq - 32.07) < 0.6
      ? `交叉点附近：两路在此交接（32.07 GHz，p58）`
      : `|S₂₁|=${s21.toFixed(1)} dB · |S₃₁|=${s31.toFixed(1)} dB（通带约 -3 dB = 插损 3 dB，隔离 >50 dB）`;
    slider.draw(freq);
    return { ...state };
  }
  render({});
  let onChange = null, liveOn = false;
  const emit = () => { if (onChange) onChange({ ...state }); };
  const ctrl = icpkgBindRow(slider, { min: 14, max: 50, step: 0.05, get: () => state.freq, set: v => render({ freq: v }), emit });
  return {
    g, getState: () => ({ ...state }), getFreq: () => state.freq,
    to(next) { return render(typeof next === 'number' ? { freq: next } : (next || {})); },
    live(on = true, cb = null) { liveOn = !!on; onChange = cb; ctrl.enable(liveOn); },
    reset() { return render({ ...initial }); },
    destroy() { ctrl.destroy(); },
  };
}

// ---------- ch04 explorer 2: wire bond vs copper-clip stack (L10 p66) ----------
function icpkgPowerState(s, fallback) {
  const f = fallback || { mode: 'wire', phase: 0 };
  const src = (s && typeof s === 'object') ? s : {};
  return {
    mode: src.mode === 'clip' || src.mode === 'wire' ? src.mode : f.mode,
    phase: Number.isFinite(Number(src.phase)) && src.phase !== undefined ? Number(src.phase) : f.phase,
  };
}
function icpkgPowerExplorer(parent, { x = 110, y = 160, w = 980, h = 570, init = {} } = {}) {
  const g = icpkgShell(parent, { x, y, w, h, title: '引线键合 vs 铜夹堆叠：互连短多少', note: '对比 L10 p66', noteColor: ICPKG_COL.dim });
  mk('rect', { x: 140, y: 420, width: w - 280, height: 40, rx: 8, fill: ICPKG_COL.substrate, opacity: 0.8 }, g);
  T(g, '封装基板 · 裸露焊盘', { x: w / 2, y: 447, size: 17, fill: ICPKG_COL.chalk, weight: 700, anchor: 'middle' });
  const dieB = mk('rect', { x: 330, y: 356, width: 320, height: 52, rx: 8, fill: ICPKG_COL.si, opacity: 0.55, stroke: ICPKG_COL.si, 'stroke-width': 2.4 }, g);
  T(g, '下 MOSFET', { x: 490, y: 390, size: 18, fill: ICPKG_COL.chalk, weight: 700, anchor: 'middle' });
  const dieT = mk('rect', { x: 330, y: 210, width: 320, height: 52, rx: 8, fill: ICPKG_COL.si, opacity: 0.75, stroke: ICPKG_COL.si, 'stroke-width': 2.4 }, g);
  T(g, '上 MOSFET', { x: 490, y: 244, size: 18, fill: ICPKG_COL.chalk, weight: 700, anchor: 'middle' });
  const wireG = G(g);
  [0, 1, 2].forEach(i => {
    mk('path', { d: `M${400 + i * 90} 210 Q${330 + i * 90} 110 ${210 + i * 40} 420`, stroke: ICPKG_COL.bump, 'stroke-width': 3.4, fill: 'none' }, wireG);
    mk('path', { d: `M${420 + i * 90} 356 Q${700 + i * 30} 300 ${770 + i * 20} 420`, stroke: ICPKG_COL.bump, 'stroke-width': 3.4, fill: 'none' }, wireG);
  });
  T(wireG, '长弧线键合：寄生大', { x: 220, y: 140, size: 17, fill: ICPKG_COL.bad, weight: 700, anchor: 'middle' });
  const clipG = G(g);
  mk('path', { d: 'M330 262 h320 v44 h-230 v50 h-90 Z', fill: ICPKG_COL.cu, opacity: 0.9, stroke: ICPKG_COL.board, 'stroke-width': 2 }, clipG);
  T(clipG, '铜夹：支撑+导电', { x: 490, y: 296, size: 17, fill: ICPKG_COL.board, weight: 700, anchor: 'middle' });
  mk('rect', { x: 650, y: 356, width: 90, height: 64, fill: ICPKG_COL.cu, opacity: 0.9, stroke: ICPKG_COL.board, 'stroke-width': 2 }, clipG);
  T(clipG, '接地直达焊盘', { x: 740, y: 340, size: 16, fill: ICPKG_COL.cu, weight: 700, anchor: 'middle' });
  const heat = [0, 1, 2].map(i => mk('circle', { r: 8, fill: ICPKG_COL.cu, stroke: ICPKG_COL.board, 'stroke-width': 2 }, g));
  T(g, '热量 → 板（最低热阻路径，p66）', { x: w / 2, y: 130, size: 16, fill: ICPKG_COL.cu, weight: 700, anchor: 'middle' });
  const read1 = T(g, '', { x: 70, y: h - 84, size: 19, fill: ICPKG_COL.chalk, weight: 700 });
  const btnRow = icpkgBtnRow(g, [['wire', '引线键合'], ['clip', '铜夹堆叠']], { x: w / 2 - 268, y: h - 64, bw: 260, bh: 46 });
  const initial = icpkgPowerState(init, { mode: 'wire', phase: 0 });
  let state = { ...initial };
  function render(next) {
    state = icpkgPowerState({ ...state, ...(next || {}) }, state);
    const { mode, phase } = state;
    put(wireG, { o: mode === 'wire' ? 1 : 0.1 });
    put(clipG, { o: mode === 'clip' ? 1 : 0.1 });
    heat.forEach((el, i) => {
      const cyc = ((phase + i / 3) % 1 + 1) % 1;
      el.setAttribute('cx', (420 + i * 90).toFixed(1));
      el.setAttribute('cy', (210 + cyc * 210).toFixed(1));
      el.setAttribute('opacity', String(Math.sin(cyc * Math.PI) * 0.95));
    });
    read1.textContent = mode === 'wire'
      ? '传统：长互连+引线寄生，尺寸大、电性能降（p66）'
      : '堆叠：寄生与尺寸大大减小，铜夹兼支撑与导电（p66）';
    btnRow.mark(mode);
    return { ...state };
  }
  render({});
  let onChange = null, liveOn = false;
  const emit = () => { if (onChange) onChange({ ...state }); };
  const unbind = btnRow.bind(() => liveOn, k => { render({ mode: k }); emit(); });
  return {
    g, getState: () => ({ ...state }), getMode: () => state.mode,
    to(next) { return render(typeof next === 'string' ? { mode: next } : (next || {})); },
    live(on = true, cb = null) { liveOn = !!on; onChange = cb; btnRow.setLive(liveOn); },
    reset() { return render({ ...initial }); },
    destroy() { unbind(); },
  };
}

// ---------- ch04 explorer 3: IVR interconnect distance (L10 p72-p74) ----------
function icpkgIvrState(s, fallback) {
  const f = fallback || { dist: 12 };
  const src = (s && typeof s === 'object') ? s : {};
  return { dist: icpkgClamp(src.dist !== undefined ? src.dist : f.dist, 0.5, 15) };
}
function icpkgIvrExplorer(parent, { x = 110, y = 160, w = 980, h = 570, init = {} } = {}) {
  const g = icpkgShell(parent, { x, y, w, h, title: '调节器离芯片多远：寄生就有多大', note: 'L10 p72–p74 · 仪表定性示意', noteColor: ICPKG_COL.bad });
  mk('rect', { x: 110, y: 360, width: w - 220, height: 56, rx: 10, fill: ICPKG_COL.substrate, opacity: 0.75 }, g);
  T(g, 'PCB / 封装基板', { x: w / 2, y: 396, size: 17, fill: ICPKG_COL.chalk, weight: 700, anchor: 'middle' });
  mk('rect', { x: 150, y: 262, width: 220, height: 84, rx: 10, fill: ICPKG_COL.si, opacity: 0.6, stroke: ICPKG_COL.si, 'stroke-width': 2.6 }, g);
  T(g, '微处理器', { x: 260, y: 300, size: 21, fill: ICPKG_COL.chalk, weight: 700, anchor: 'middle' });
  T(g, '多电平供电', { x: 260, y: 330, size: 16, fill: ICPKG_COL.dim, weight: 600, anchor: 'middle' });
  const reg = G(g);
  mk('rect', { x: -95, y: -42, width: 190, height: 84, rx: 10, fill: ICPKG_COL.cu, opacity: 0.9, stroke: ICPKG_COL.board, 'stroke-width': 2 }, reg);
  T(reg, '电压调节器', { x: 0, y: -4, size: 19, fill: ICPKG_COL.board, weight: 700, anchor: 'middle' });
  const regSub = T(reg, '分立式 VRM', { x: 0, y: 24, size: 15, fill: ICPKG_COL.board, weight: 700, anchor: 'middle' });
  const link = mk('line', { x1: 370, y1: 304, stroke: ICPKG_COL.bump, 'stroke-width': 4, 'stroke-dasharray': '8 6' }, g);
  const capG = G(g);
  mk('rect', { x: -30, y: -18, width: 60, height: 36, rx: 6, fill: ICPKG_COL.emc, stroke: ICPKG_COL.board, 'stroke-width': 1.8 }, capG);
  T(capG, '去耦 C', { x: 0, y: 6, size: 15, fill: ICPKG_COL.board, weight: 700, anchor: 'middle' });
  // Parasitic gauge.
  T(g, '互连寄生（定性）', { x: 110, y: 140, size: 16, fill: ICPKG_COL.dim, weight: 700 });
  mk('rect', { x: 110, y: 156, width: w - 220, height: 26, rx: 13, fill: ICPKG_COL.dim, opacity: 0.3 }, g);
  const gauge = mk('rect', { x: 110, y: 156, width: 0, height: 26, rx: 13, fill: ICPKG_COL.bad, opacity: 0.9 }, g);
  const zoneTxt = T(g, '', { x: w / 2, y: 116, size: 22, fill: ICPKG_COL.bump, weight: 700, anchor: 'middle' });
  const read1 = T(g, '', { x: 70, y: h - 84, size: 19, fill: ICPKG_COL.chalk, weight: 700 });
  const slider = icpkgSliderRow(g, { label: '距离', y: h - 40, w, lo: 0.5, hi: 15, labelW: 90, fmt: v => `${v.toFixed(1)} mm（示意）` });
  const initial = icpkgIvrState(init, { dist: 12 });
  let state = { ...initial };
  function render(next) {
    state = icpkgIvrState({ ...state, ...(next || {}) }, state);
    const { dist } = state;
    const regX = 470 + dist * 26;
    put(reg, { x: Math.min(w - 130, regX), y: 304 });
    put(capG, { x: 400 + dist * 13, y: 304 });
    link.setAttribute('x2', (Math.min(w - 130, regX) - 95).toFixed(1));
    gauge.setAttribute('width', (icpkgIvrIndex(dist) * (w - 220)).toFixed(1));
    gauge.setAttribute('fill', dist < 3 ? ICPKG_COL.emc : dist < 8 ? ICPKG_COL.bump : ICPKG_COL.bad);
    const zone = dist < 3 ? 'IVR：集成进同一封装（p73）' : dist < 8 ? '嵌入式：缩短互连路径（p74）' : '分立式：PCB 上远置（p72）';
    zoneTxt.textContent = zone;
    regSub.textContent = dist < 3 ? 'IVR · 电感约 2 nH' : dist < 8 ? '嵌入式调节' : '分立式 VRM';
    read1.textContent = dist < 3
      ? '寄生最小、响应最快、可更高频、功率元件更小（p74）'
      : dist < 8
        ? '嵌入分立电容缩短路径，寄生降、高频性能升（p74）'
        : '分立式仅适 1~10 MHz，寄生取决于去耦电容位置（p72）';
    slider.draw(dist);
    return { ...state };
  }
  render({});
  let onChange = null, liveOn = false;
  const emit = () => { if (onChange) onChange({ ...state }); };
  const ctrl = icpkgBindRow(slider, { min: 0.5, max: 15, step: 0.1, get: () => state.dist, set: v => render({ dist: v }), emit });
  return {
    g, getState: () => ({ ...state }), getDist: () => state.dist,
    to(next) { return render(typeof next === 'number' ? { dist: next } : (next || {})); },
    live(on = true, cb = null) { liveOn = !!on; onChange = cb; ctrl.enable(liveOn); },
    reset() { return render({ ...initial }); },
    destroy() { ctrl.destroy(); },
  };
}

// ---------- Unit 2 (ch05-ch08, L11 嵌入和扇出型封装) explorers ----------
// Same contract: deterministic .to/.live/.reset/.destroy, no randomness,
// dynamic T() nodes repositioned only via put(el,{x,y}).

// Pure anchors (traceable to L11 slides; schematic parts labelled in the UI).
function icpkgFanoutIo(pkgMm, pitchMm) {              // ball grid count, pitch schematic (WLP limit 6mm, p5)
  const p = icpkgClamp(pkgMm, 4, 16);
  const pitch = Number.isFinite(Number(pitchMm)) && Number(pitchMm) > 0 ? Number(pitchMm) : 0.8;
  const n = Math.max(1, Math.floor(p / pitch));
  return { perSide: n, io: n * n };
}
function icpkgCaptureVerdict(shiftUm, padUm, viaUm) { // via-on-pad capture (p67; via <10um p19, pad schematic)
  const s = icpkgClamp(shiftUm, 0, 200);
  const pad = Number.isFinite(Number(padUm)) && Number(padUm) > 0 ? Number(padUm) : 40;
  const via = Number.isFinite(Number(viaUm)) && Number(viaUm) > 0 ? Number(viaUm) : 10;
  if (s <= (pad - via) / 2) return 'captured';
  if (s <= pad / 2 + via / 2) return 'marginal';
  return 'miss';
}
const ICPKG_CURE_ANCHORS = [[120, 310], [125, 255], [130, 215], [150, 95]]; // t at 40% cure, read off p43 chart (approx)
function icpkgCureTime40(tempC) {
  const t = icpkgClamp(tempC, 120, 150);
  const A = ICPKG_CURE_ANCHORS;
  for (let i = 0; i < A.length - 1; i++) {
    if (t <= A[i + 1][0]) {
      const f = (t - A[i][0]) / (A[i + 1][0] - A[i][0]);
      return A[i][1] + f * (A[i + 1][1] - A[i][1]);
    }
  }
  return A[A.length - 1][1];
}
function icpkgCureDegree(tempC, tSec) {               // Weibull-shaped fit through the 40% anchor (schematic shape)
  const t40 = icpkgCureTime40(tempC);
  const tau = t40 / Math.pow(-Math.log(0.6), 1 / 1.6);
  const t = Math.max(0, Number.isFinite(Number(tSec)) ? Number(tSec) : 0);
  return 1 - Math.exp(-Math.pow(t / tau, 1.6));
}
function icpkgPlpCounts(sizeMm) {                     // 20mm anchors: wafer 148 / panel 660 (p84); geometry schematic else
  const s = icpkgClamp(sizeMm, 5, 60);
  let wafer = 0;
  const k = Math.ceil(150 / s) + 1;
  for (let i = -k; i < k; i++) for (let j = -k; j < k; j++) {
    const cx = (i + 0.5) * s, cy = (j + 0.5) * s;
    if (Math.hypot(Math.abs(cx) + s / 2, Math.abs(cy) + s / 2) <= 150) wafer++;
  }
  const panel = Math.floor(610 / s) * Math.floor(457 / s);
  return { wafer, panel, ratio: wafer ? panel / wafer : 0 };
}
function icpkgFillerIndex(fillerWt) {                 // qualitative gauges: filler dominates low CTE (p41)
  const f = (icpkgClamp(fillerWt, 50, 95) - 50) / 45;
  return { cte: 1 - 0.75 * f, shrink: 1 - 0.7 * f, coplanar: 0.25 + 0.7 * f, flow: 1 - 0.65 * f };
}
const ICPKG_DIELECTRICS = [                           // L11 p37 fixed table (CTE in ppm/degC = x10^-6/degC)
  { name: '高温 PI', cure: '350~390', cureLo: 350, cte: 35, elong: 45, tg: 325, tgTxt: '325', e: 3.5, tensile: 200, stress: 34, eps: 3.2, water: 1.0 },
  { name: '高温 PBO', cure: '300~350', cureLo: 300, cte: 60, elong: 100, tg: 300, tgTxt: '300', e: 2.3, tensile: 170, stress: 37, eps: 2.9, water: 0.5 },
  { name: '低温酚醛', cure: '200', cureLo: 200, cte: 50, elong: 15, tg: 219, tgTxt: '219', e: 1.8, tensile: 110, stress: 16, eps: 3.5, water: 1.3 },
  { name: '低温 PBO', cure: '220', cureLo: 220, cte: 39, elong: 55, tg: 283, tgTxt: '283', e: 2.7, tensile: 124, stress: 25, eps: 3.5, water: 1.4 },
  { name: '低温 BCB', cure: '200', cureLo: 200, cte: 65, elong: 28, tg: 300, tgTxt: '>300', e: 2.0, tensile: 98, stress: 25, eps: 3.0, water: 1.2 },
  { name: '低温 PI', cure: '220', cureLo: 220, cte: 60, elong: 62, tg: 210, tgTxt: '210', e: 3.9, tensile: 197, stress: 25, eps: 3.5, water: 1.5 },
];
const ICPKG_EMC4 = [                                  // L11 p45 fixed table
  { kind: '固体', filler: 85, maxSize: 54, visc: '—', mold: '125/10', tg: 160, flex: 23.5, cte1: 7, cte2: 26 },
  { kind: '固体', filler: 90, maxSize: 55, visc: '—', mold: '125/7', tg: 170, flex: 30, cte1: 7, cte2: 28 },
  { kind: '液体', filler: 89, maxSize: 75, visc: '600', mold: '125/10', tg: 165, flex: 22, cte1: 7, cte2: 30 },
  { kind: '液体', filler: 88, maxSize: 25, visc: '300', mold: '125/10', tg: 150, flex: 22.5, cte1: 10, cte2: 40 },
];
function icpkgDebondPick(thickUm, budgetWan) {        // qualitative pick from p50 table
  const t = icpkgClamp(thickUm, 10, 1000);
  const b = Number.isFinite(Number(budgetWan)) ? Number(budgetWan) : 200;
  if (t > 200 && b < 1) return 'mechanical';
  if (b < 10) return 'chemical';
  if (t < 100) return 'laser';
  return 'thermal';
}

// ---------- ch05 explorer: fan-out width -> I/O count (p5-p6) ----------
function icpkgFanoutState(s, fallback) {
  const f = fallback || { pkg: 5 };
  const src = (s && typeof s === 'object') ? s : {};
  return { pkg: icpkgClamp(src.pkg !== undefined ? src.pkg : f.pkg, 5, 12) };
}
function icpkgFanoutExplorer(parent, { x = 110, y = 160, w = 980, h = 570, init = {} } = {}) {
  const g = icpkgShell(parent, { x, y, w, h, title: '扇出宽度：封装外框越大，I/O 越多', note: 'WLP 上限 6mm×6mm（p5）· 节距示意', noteColor: ICPKG_COL.bad });
  const cx = w / 2 - 130, cy = 252, scale = 27;       // px per mm (drawing)
  const emc = mk('rect', { rx: 12, fill: ICPKG_COL.emc, opacity: 0.28, stroke: ICPKG_COL.emc, 'stroke-width': 2.6 }, g);
  const limit = mk('rect', { x: cx - 3 * scale, y: cy - 3 * scale, width: 6 * scale, height: 6 * scale, fill: 'none', stroke: ICPKG_COL.bad, 'stroke-width': 2.2, 'stroke-dasharray': '7 6' }, g);
  T(g, '6 mm × 6 mm', { x: cx, y: cy - 3 * scale - 12, size: 16, fill: ICPKG_COL.bad, weight: 700, anchor: 'middle' });
  const rdlLines = [];
  for (let i = 0; i < 16; i++) rdlLines.push(mk('line', { stroke: ICPKG_COL.cu, 'stroke-width': 2.6, 'stroke-opacity': 0.85 }, g));
  const balls = [];
  for (let i = 0; i < 225; i++) balls.push(mk('circle', { r: 7.5, fill: ICPKG_COL.bump, stroke: ICPKG_COL.board, 'stroke-width': 1.6 }, g));
  mk('rect', { x: cx - 2.5 * scale, y: cy - 2.5 * scale, width: 5 * scale, height: 5 * scale, rx: 8, fill: ICPKG_COL.si, opacity: 0.75, stroke: ICPKG_COL.board, 'stroke-width': 2 }, g);
  T(g, '芯片 5 mm（示意）', { x: cx, y: cy + 6, size: 17, fill: ICPKG_COL.board, weight: 700, anchor: 'middle' });
  const zoneTxt = T(g, '', { x: cx, y: 96, size: 21, fill: ICPKG_COL.bump, weight: 700, anchor: 'middle' });
  const ioTxt = T(g, '', { x: w - 250, y: 210, size: 30, fill: ICPKG_COL.chalk, weight: 700, anchor: 'middle' });
  T(g, '焊球 I/O 数（节距 0.8 mm 示意）', { x: w - 250, y: 246, size: 16, fill: ICPKG_COL.dim, weight: 600, anchor: 'middle' });
  const areaTxt = T(g, '', { x: w - 250, y: 300, size: 20, fill: ICPKG_COL.emc, weight: 700, anchor: 'middle' });
  const read1 = T(g, '', { x: 70, y: h - 84, size: 19, fill: ICPKG_COL.chalk, weight: 700 });
  const slider = icpkgSliderRow(g, { label: '封装边长', y: h - 40, w, lo: 5, hi: 12, labelW: 110, fmt: v => `${v.toFixed(1)} mm` });
  const initial = icpkgFanoutState(init, { pkg: 5 });
  let state = { ...initial };
  function render(next) {
    state = icpkgFanoutState({ ...state, ...(next || {}) }, state);
    const { pkg } = state;
    const half = pkg * scale / 2;
    emc.setAttribute('x', (cx - half).toFixed(1)); emc.setAttribute('y', (cy - half).toFixed(1));
    emc.setAttribute('width', (pkg * scale).toFixed(1)); emc.setAttribute('height', (pkg * scale).toFixed(1));
    const { perSide, io } = icpkgFanoutIo(pkg);
    const span = (perSide - 1) * 0.8 * scale;
    let bi = 0;
    for (let r = 0; r < perSide; r++) for (let c = 0; c < perSide; c++) {
      const el = balls[bi++];
      el.setAttribute('cx', (cx - span / 2 + c * 0.8 * scale).toFixed(1));
      el.setAttribute('cy', (cy - span / 2 + r * 0.8 * scale).toFixed(1));
      el.setAttribute('opacity', '1');
    }
    for (; bi < balls.length; bi++) balls[bi].setAttribute('opacity', '0');
    // RDL spokes from chip edge to the outer ring (schematic routing).
    rdlLines.forEach((el, i) => {
      const side = Math.floor(i / 4), k = (i % 4) / 3 - 0.5;
      const ex = side === 0 ? cx - half + 14 : side === 1 ? cx + half - 14 : cx + k * pkg * scale * 0.8;
      const ey = side === 2 ? cy - half + 14 : side === 3 ? cy + half - 14 : cy + k * pkg * scale * 0.8;
      const sx = side === 0 ? cx - 2.5 * scale : side === 1 ? cx + 2.5 * scale : cx + k * 5 * scale * 0.8;
      const sy = side === 2 ? cy - 2.5 * scale : side === 3 ? cy + 2.5 * scale : cy + k * 5 * scale * 0.8;
      el.setAttribute('x1', sx.toFixed(1)); el.setAttribute('y1', sy.toFixed(1));
      el.setAttribute('x2', ex.toFixed(1)); el.setAttribute('y2', ey.toFixed(1));
      el.setAttribute('stroke-opacity', pkg > 5.4 ? '0.85' : '0');
    });
    ioTxt.textContent = `I/O = ${io}`;
    areaTxt.textContent = `封装 ${pkg.toFixed(1)} × ${pkg.toFixed(1)} mm`;
    zoneTxt.textContent = pkg <= 6 ? 'WLP 区：焊球困在芯片面积内（p5）' : '扇出区：模塑区也长出焊球（p6）';
    zoneTxt.setAttribute('fill', pkg <= 6 ? ICPKG_COL.bad : ICPKG_COL.emc);
    read1.textContent = pkg <= 6
      ? '芯片尺寸封装：微型化、短互连，但 I/O 数量有限（p5）'
      : 'RDL 把 I/O 扇到模塑区，突破 WLP 的板级 I/O 限制（p6）';
    slider.draw(pkg);
    return { ...state };
  }
  render({});
  let onChange = null, liveOn = false;
  const emit = () => { if (onChange) onChange({ ...state }); };
  const ctrl = icpkgBindRow(slider, { min: 5, max: 12, step: 0.1, get: () => state.pkg, set: v => render({ pkg: v }), emit });
  return {
    g, getState: () => ({ ...state }), getPkg: () => state.pkg, getIo: () => icpkgFanoutIo(state.pkg).io,
    to(next) { return render(typeof next === 'number' ? { pkg: next } : (next || {})); },
    live(on = true, cb = null) { liveOn = !!on; onChange = cb; ctrl.enable(liveOn); },
    reset() { return render({ ...initial }); },
    destroy() { ctrl.destroy(); },
  };
}

// ---------- ch06 explorer 1: Face-down vs Face-up section (p18-p21) ----------
function icpkgFaceState(s, fallback) {
  const f = fallback || { mode: 'down', phase: 0 };
  const src = (s && typeof s === 'object') ? s : {};
  return {
    mode: src.mode === 'up' || src.mode === 'down' ? src.mode : f.mode,
    phase: Number.isFinite(Number(src.phase)) && src.phase !== undefined ? Number(src.phase) : f.phase,
  };
}
function icpkgFaceExplorer(parent, { x = 110, y = 160, w = 980, h = 570, init = {} } = {}) {
  const g = icpkgShell(parent, { x, y, w, h, title: '有源面朝下还是朝上：共面性与铜柱', note: '凸出 5~10 μm（p19）· 剖面放大示意', noteColor: ICPKG_COL.bad });
  const downG = G(g), upG = G(g);
  // Face-down: die protrudes above EMC, thick dielectric planarizes.
  mk('rect', { x: 170, y: 300, width: w - 340, height: 110, rx: 10, fill: ICPKG_COL.emc, opacity: 0.3, stroke: ICPKG_COL.emc, 'stroke-width': 2.2 }, downG);
  T(downG, '环氧模塑料 EMC', { x: 250, y: 392, size: 16, fill: ICPKG_COL.emc, weight: 700 });
  mk('rect', { x: w / 2 - 150, y: 272, width: 300, height: 128, rx: 8, fill: ICPKG_COL.si, opacity: 0.8, stroke: ICPKG_COL.board, 'stroke-width': 2 }, downG);
  T(downG, '芯片（有源面朝上做 RDL）', { x: w / 2, y: 344, size: 17, fill: ICPKG_COL.board, weight: 700, anchor: 'middle' });
  mk('line', { x1: 170, y1: 300, x2: w - 170, y2: 300, stroke: ICPKG_COL.bad, 'stroke-width': 2.4, 'stroke-dasharray': '8 6' }, downG);
  T(downG, '凸出 5~10 μm', { x: w / 2 + 210, y: 292, size: 18, fill: ICPKG_COL.bad, weight: 700 });
  mk('rect', { x: 170, y: 196, width: w - 340, height: 76, rx: 8, fill: ICPKG_COL.emc, opacity: 0.55 }, downG);
  T(downG, '第一介电层：必须足够厚来平坦化（p19）', { x: w / 2, y: 228, size: 17, fill: ICPKG_COL.board, weight: 700, anchor: 'middle' });
  mk('path', { d: `M${w / 2 - 34} 196 L${w / 2 - 12} 272 L${w / 2 + 12} 272 L${w / 2 + 34} 196 Z`, fill: ICPKG_COL.cu, opacity: 0.95 }, downG);
  T(downG, '厚层里打 <10 μm 小通孔更难、易弯曲', { x: w / 2, y: 166, size: 17, fill: ICPKG_COL.bad, weight: 700, anchor: 'middle' });
  // Face-up: ground flush, tall Cu pillars, thin dielectric.
  mk('rect', { x: 170, y: 300, width: w - 340, height: 110, rx: 10, fill: ICPKG_COL.emc, opacity: 0.3, stroke: ICPKG_COL.emc, 'stroke-width': 2.2 }, upG);
  T(upG, '环氧模塑料 EMC', { x: 250, y: 392, size: 16, fill: ICPKG_COL.emc, weight: 700 });
  mk('rect', { x: w / 2 - 150, y: 316, width: 300, height: 84, rx: 8, fill: ICPKG_COL.si, opacity: 0.8, stroke: ICPKG_COL.board, 'stroke-width': 2 }, upG);
  T(upG, '芯片（磨抛露芯）', { x: w / 2, y: 366, size: 17, fill: ICPKG_COL.board, weight: 700, anchor: 'middle' });
  [-110, -38, 38, 110].forEach(dx => mk('rect', { x: w / 2 + dx - 13, y: 238, width: 26, height: 78, fill: ICPKG_COL.cu, stroke: ICPKG_COL.board, 'stroke-width': 1.6 }, upG));
  T(upG, '高铜柱（被模塑料覆盖，p21）', { x: w / 2 + 210, y: 282, size: 17, fill: ICPKG_COL.cu, weight: 700 });
  mk('line', { x1: 170, y1: 300, x2: w - 170, y2: 300, stroke: ICPKG_COL.emc, 'stroke-width': 2.4, 'stroke-dasharray': '8 6' }, upG);
  T(upG, '磨抛面齐平：无共面台阶', { x: 250, y: 282, size: 17, fill: ICPKG_COL.emc, weight: 700 });
  mk('rect', { x: 170, y: 204, width: w - 340, height: 34, rx: 8, fill: ICPKG_COL.emc, opacity: 0.55 }, upG);
  T(upG, '介电层可更薄', { x: w / 2, y: 228, size: 16, fill: ICPKG_COL.board, weight: 700, anchor: 'middle' });
  mk('path', { d: `M${w / 2 - 16} 204 L${w / 2 - 8} 238 L${w / 2 + 8} 238 L${w / 2 + 16} 204 Z`, fill: ICPKG_COL.cu, opacity: 0.95 }, upG);
  T(upG, '薄光成像介质：通孔更小、RDL 翘曲更小（p20）', { x: w / 2, y: 166, size: 17, fill: ICPKG_COL.emc, weight: 700, anchor: 'middle' });
  const pulse = mk('circle', { r: 9, fill: ICPKG_COL.bump, stroke: ICPKG_COL.board, 'stroke-width': 2 }, g);
  const read1 = T(g, '', { x: 70, y: h - 84, size: 19, fill: ICPKG_COL.chalk, weight: 700 });
  const btnRow = icpkgBtnRow(g, [['down', 'Face-down 面朝下'], ['up', 'Face-up 面朝上']], { x: w / 2 - 288, y: h - 64, bw: 280, bh: 46 });
  const initial = icpkgFaceState(init, { mode: 'down', phase: 0 });
  let state = { ...initial };
  function render(next) {
    state = icpkgFaceState({ ...state, ...(next || {}) }, state);
    const { mode, phase } = state;
    put(downG, { o: mode === 'down' ? 1 : 0.08 });
    put(upG, { o: mode === 'up' ? 1 : 0.08 });
    const cyc = ((phase % 1) + 1) % 1;
    pulse.setAttribute('cx', String(w / 2));
    pulse.setAttribute('cy', (150 + cyc * (mode === 'down' ? 130 : 100)).toFixed(1));
    pulse.setAttribute('opacity', String(Math.sin(cyc * Math.PI) * 0.95));
    read1.textContent = mode === 'down'
      ? '省铜柱与焊料、封装更薄；代价是共面性成主问题（p18–p19）'
      : '消除共面问题；代价是高铜柱 + 磨抛公差（p20–p21）';
    btnRow.mark(mode);
    return { ...state };
  }
  render({});
  let onChange = null, liveOn = false;
  const emit = () => { if (onChange) onChange({ ...state }); };
  const unbind = btnRow.bind(() => liveOn, k => { render({ mode: k }); emit(); });
  return {
    g, getState: () => ({ ...state }), getMode: () => state.mode,
    to(next) { return render(typeof next === 'string' ? { mode: next } : (next || {})); },
    live(on = true, cb = null) { liveOn = !!on; onChange = cb; btnRow.setLive(liveOn); },
    reset() { return render({ ...initial }); },
    destroy() { unbind(); },
  };
}

// ---------- ch06 explorer 2: die shift -> via capture (p67) ----------
function icpkgCaptureState(s, fallback) {
  const f = fallback || { shift: 4 };
  const src = (s && typeof s === 'object') ? s : {};
  return { shift: icpkgClamp(src.shift !== undefined ? src.shift : f.shift, 0, 40) };
}
function icpkgCaptureExplorer(parent, { x = 110, y = 160, w = 980, h = 570, init = {} } = {}) {
  const g = icpkgShell(parent, { x, y, w, h, title: '芯片位移：通孔还能不能落进焊盘', note: 'P/V 中心（p67）· 焊盘 40 μm 示意', noteColor: ICPKG_COL.bad });
  // Left: top view, die drifting inside its nominal site.
  T(g, '俯视：芯片在重构晶圆上的位置', { x: 250, y: 104, size: 17, fill: ICPKG_COL.dim, weight: 700, anchor: 'middle' });
  mk('rect', { x: 110, y: 130, width: 280, height: 280, rx: 12, fill: ICPKG_COL.emc, opacity: 0.22, stroke: ICPKG_COL.emc, 'stroke-width': 2.2 }, g);
  mk('rect', { x: 160, y: 180, width: 180, height: 180, rx: 8, fill: 'none', stroke: ICPKG_COL.dim, 'stroke-width': 2.2, 'stroke-dasharray': '7 6' }, g);
  const die = G(g);
  mk('rect', { x: -90, y: -90, width: 180, height: 180, rx: 8, fill: ICPKG_COL.si, opacity: 0.8, stroke: ICPKG_COL.board, 'stroke-width': 2 }, die);
  T(die, '芯片', { x: 0, y: 6, size: 19, fill: ICPKG_COL.board, weight: 700, anchor: 'middle' });
  // Right: magnified pad + via.
  const pcx = w - 300, pcy = 262, sc = 3.4;           // px per um (drawing)
  T(g, '放大：焊盘与通孔', { x: pcx, y: 104, size: 17, fill: ICPKG_COL.dim, weight: 700, anchor: 'middle' });
  const pad = mk('circle', { cx: pcx, cy: pcy, r: 20 * sc, fill: ICPKG_COL.cu, opacity: 0.5, stroke: ICPKG_COL.cu, 'stroke-width': 2.6 }, g);
  const capRing = mk('circle', { cx: pcx, cy: pcy, r: 15 * sc, fill: 'none', stroke: ICPKG_COL.emc, 'stroke-width': 2.2, 'stroke-dasharray': '6 5' }, g);
  const via = mk('circle', { cy: pcy, r: 5 * sc, fill: ICPKG_COL.bump, stroke: ICPKG_COL.board, 'stroke-width': 2 }, g);
  T(g, 'P 焊盘中心', { x: pcx, y: pcy + 20 * sc + 34, size: 16, fill: ICPKG_COL.cu, weight: 700, anchor: 'middle' });
  const vTxt = T(g, 'V 通孔中心', { size: 16, fill: ICPKG_COL.bump, weight: 700, anchor: 'middle' });
  const verdictTxt = T(g, '', { x: pcx, y: 140, size: 22, fill: ICPKG_COL.emc, weight: 700, anchor: 'middle' });
  const read1 = T(g, '', { x: 70, y: h - 84, size: 19, fill: ICPKG_COL.chalk, weight: 700 });
  const slider = icpkgSliderRow(g, { label: '位移量', y: h - 40, w, lo: 0, hi: 40, labelW: 110, fmt: v => `${v.toFixed(0)} μm` });
  const initial = icpkgCaptureState(init, { shift: 4 });
  let state = { ...initial };
  function render(next) {
    state = icpkgCaptureState({ ...state, ...(next || {}) }, state);
    const { shift } = state;
    put(die, { x: 250 + shift * 1.6, y: 270 });
    via.setAttribute('cx', (pcx + shift * sc).toFixed(1));
    put(vTxt, { x: pcx + shift * sc, y: pcy - 5 * sc - 14 });
    const verdict = icpkgCaptureVerdict(shift);
    const col = verdict === 'captured' ? ICPKG_COL.emc : verdict === 'marginal' ? ICPKG_COL.bump : ICPKG_COL.bad;
    verdictTxt.textContent = verdict === 'captured' ? '✓ 捕获：通孔完整落在焊盘内'
      : verdict === 'marginal' ? '△ 临界：通孔压到焊盘边缘' : '✗ 错位：通孔逸出焊盘';
    verdictTxt.setAttribute('fill', col);
    pad.setAttribute('stroke', col);
    capRing.setAttribute('stroke-opacity', verdict === 'captured' ? '0.9' : '0.35');
    read1.textContent = verdict === 'miss'
      ? '对策：加大焊盘捕获通孔，但焊盘数受限（p51、p67）'
      : '位移来自贴片误差 + 塑封漂移（p31）；虚线圈为安全捕获区（示意）';
    slider.draw(shift);
    return { ...state };
  }
  render({});
  let onChange = null, liveOn = false;
  const emit = () => { if (onChange) onChange({ ...state }); };
  const ctrl = icpkgBindRow(slider, { min: 0, max: 40, step: 1, get: () => state.shift, set: v => render({ shift: v }), emit });
  return {
    g, getState: () => ({ ...state }), getShift: () => state.shift, getVerdict: () => icpkgCaptureVerdict(state.shift),
    to(next) { return render(typeof next === 'number' ? { shift: next } : (next || {})); },
    live(on = true, cb = null) { liveOn = !!on; onChange = cb; ctrl.enable(liveOn); },
    reset() { return render({ ...initial }); },
    destroy() { ctrl.destroy(); },
  };
}

// ---------- ch07 explorer 1: dielectric table sort + pick (p37) ----------
function icpkgDielectricState(s, fallback) {
  const f = fallback || { sort: 'cure', sel: 3 };
  const src = (s && typeof s === 'object') ? s : {};
  const sorts = ['cure', 'elong', 'tg', 'eps'];
  return {
    sort: sorts.includes(src.sort) ? src.sort : f.sort,
    sel: Math.round(icpkgClamp(src.sel !== undefined ? src.sel : f.sel, 0, 5)),
  };
}
function icpkgDielectricExplorer(parent, { x = 110, y = 160, w = 980, h = 570, init = {} } = {}) {
  const g = icpkgShell(parent, { x, y, w, h, title: '六种介电材料：排序 + 点选读全表', note: '定值表 L11 p37 · CTE 单位 ppm/℃', noteColor: ICPKG_COL.dim });
  const cols = [['材料', 70], ['固化/℃', 250], ['CTE', 400], ['延伸率%', 510], ['Tg/℃', 640], ['E/GPa', 750], ['介电常数', 850], ['吸水%', 960]];
  const colX = cols.map(c => Math.min(c[1], w - 70));
  cols.forEach(([label], i) => T(g, label, { x: colX[i], y: 96, size: 16, fill: ICPKG_COL.dim, weight: 700, anchor: i ? 'middle' : 'start' }));
  const rowBg = [], rowCells = [], rowHits = [];
  for (let r = 0; r < 6; r++) {
    rowBg.push(mk('rect', { x: 44, y: 112 + r * 52, width: w - 88, height: 46, rx: 9, fill: ICPKG_COL.si, opacity: 0.1, stroke: ICPKG_COL.si, 'stroke-width': 1.6 }, g));
    const cells = cols.map((_, i) => T(g, '', { x: colX[i], y: 112 + r * 52 + 30, size: 18, fill: ICPKG_COL.chalk, weight: 600, anchor: i ? 'middle' : 'start' }));
    rowCells.push(cells);
    rowHits.push(mk('rect', { x: 44, y: 112 + r * 52, width: w - 88, height: 46, rx: 9, fill: 'transparent', class: 'icpkg-knob-hit' }, g));
  }
  const read1 = T(g, '', { x: 70, y: h - 84, size: 18, fill: ICPKG_COL.chalk, weight: 700 });
  const btnRow = icpkgBtnRow(g, [['cure', '按固化温度'], ['elong', '按延伸率'], ['tg', '按 Tg'], ['eps', '按介电常数']], { x: w / 2 - 368, y: h - 64, bw: 176, bh: 46 });
  const initial = icpkgDielectricState(init, { sort: 'cure', sel: 3 });
  let state = { ...initial };
  const orderOf = sort => ICPKG_DIELECTRICS.map((d, i) => i).sort((a, b) => {
    const A = ICPKG_DIELECTRICS[a], B = ICPKG_DIELECTRICS[b];
    if (sort === 'cure') return A.cureLo - B.cureLo || a - b;
    if (sort === 'elong') return B.elong - A.elong || a - b;
    if (sort === 'tg') return B.tg - A.tg || a - b;
    return A.eps - B.eps || a - b;
  });
  function render(next) {
    state = icpkgDielectricState({ ...state, ...(next || {}) }, state);
    const order = orderOf(state.sort);
    order.forEach((di, r) => {
      const d = ICPKG_DIELECTRICS[di];
      const vals = [d.name, d.cure, String(d.cte), String(d.elong), d.tgTxt, d.e.toFixed(1), d.eps.toFixed(1), d.water.toFixed(1)];
      vals.forEach((v, i) => {
        rowCells[r][i].textContent = v;
        rowCells[r][i].setAttribute('fill', di === state.sel ? ICPKG_COL.bump : ICPKG_COL.chalk);
      });
      rowBg[r].setAttribute('opacity', di === state.sel ? '0.34' : '0.1');
      rowBg[r].setAttribute('stroke-width', di === state.sel ? '2.6' : '1.6');
      rowHits[r].setAttribute('data-di', String(di));
    });
    const d = ICPKG_DIELECTRICS[state.sel];
    read1.textContent = `${d.name}：抗拉 ${d.tensile} MPa · 残余应力 ${d.stress} MPa · 固化 ${d.cure} ℃（p37）`;
    btnRow.mark(state.sort);
    return { ...state };
  }
  render({});
  let onChange = null, liveOn = false;
  const emit = () => { if (onChange) onChange({ ...state }); };
  const unbindBtn = btnRow.bind(() => liveOn, k => { render({ sort: k }); emit(); });
  const rowHandlers = rowHits.map(hit => {
    const fn = e => { if (!liveOn) return; render({ sel: Number(hit.getAttribute('data-di')) }); emit(); e.preventDefault(); };
    hit.addEventListener('pointerdown', fn);
    return fn;
  });
  return {
    g, getState: () => ({ ...state }), getSel: () => state.sel, getSelName: () => ICPKG_DIELECTRICS[state.sel].name,
    to(next) { return render((next && typeof next === 'object') ? next : {}); },
    live(on = true, cb = null) {
      liveOn = !!on; onChange = cb; btnRow.setLive(liveOn);
      rowHits.forEach(hit => hit.classList.toggle('live', liveOn));
    },
    reset() { return render({ ...initial }); },
    destroy() { unbindBtn(); rowHits.forEach((hit, i) => hit.removeEventListener('pointerdown', rowHandlers[i])); },
  };
}

// ---------- ch07 explorer 2: EMC filler loading gauges (p40-p42) ----------
function icpkgFillerState(s, fallback) {
  const f = fallback || { filler: 70 };
  const src = (s && typeof s === 'object') ? s : {};
  return { filler: icpkgClamp(src.filler !== undefined ? src.filler : f.filler, 60, 92) };
}
function icpkgFillerExplorer(parent, { x = 110, y = 160, w = 980, h = 570, init = {} } = {}) {
  const g = icpkgShell(parent, { x, y, w, h, title: '填料含量：低 CTE 的主导旋钮', note: '因果链 L11 p40–p42 · 仪表定性', noteColor: ICPKG_COL.bad });
  mk('rect', { x: 90, y: 120, width: 380, height: 300, rx: 14, fill: ICPKG_COL.emc, opacity: 0.2, stroke: ICPKG_COL.emc, 'stroke-width': 2.4 }, g);
  T(g, 'EMC 剖面（示意）', { x: 280, y: 104, size: 16, fill: ICPKG_COL.dim, weight: 700, anchor: 'middle' });
  const particles = [];
  for (let i = 0; i < 140; i++) {
    const px = 112 + ((i * 137) % 336), py = 142 + ((i * 89) % 256), pr = 5 + ((i * 53) % 9);
    particles.push(mk('circle', { cx: px, cy: py, r: pr, fill: ICPKG_COL.dim, opacity: 0.85 }, g));
  }
  const fillerTxt = T(g, '', { x: 280, y: 456, size: 20, fill: ICPKG_COL.emc, weight: 700, anchor: 'middle' });
  const gauges = [['CTE（越低越好）', ICPKG_COL.cu], ['固化收缩（越低越好）', ICPKG_COL.bump], ['共面性（越高越好）', ICPKG_COL.emc], ['流动性（越高越好）', ICPKG_COL.si]]
    .map(([label, col], i) => {
      const gy = 150 + i * 74;
      T(g, label, { x: 540, y: gy - 12, size: 17, fill: col, weight: 700 });
      mk('rect', { x: 540, y: gy, width: w - 620, height: 24, rx: 12, fill: ICPKG_COL.dim, opacity: 0.3 }, g);
      const bar = mk('rect', { x: 540, y: gy, width: 0, height: 24, rx: 12, fill: col, opacity: 0.9 }, g);
      return bar;
    });
  const read1 = T(g, '', { x: 70, y: h - 84, size: 19, fill: ICPKG_COL.chalk, weight: 700 });
  const slider = icpkgSliderRow(g, { label: '填料含量', y: h - 40, w, lo: 60, hi: 92, labelW: 110, fmt: v => `${v.toFixed(0)} wt%` });
  const initial = icpkgFillerState(init, { filler: 70 });
  let state = { ...initial };
  function render(next) {
    state = icpkgFillerState({ ...state, ...(next || {}) }, state);
    const { filler } = state;
    const shown = Math.round((filler - 50) / 45 * particles.length);
    particles.forEach((el, i) => el.setAttribute('opacity', i < shown ? '0.85' : '0.06'));
    const idx = icpkgFillerIndex(filler);
    [idx.cte, idx.shrink, idx.coplanar, idx.flow].forEach((v, i) =>
      gauges[i].setAttribute('width', (v * (w - 620)).toFixed(1)));
    fillerTxt.textContent = `填料 ${filler.toFixed(0)} wt%（p45 实料 85~90 wt%）`;
    read1.textContent = filler >= 85
      ? '高填料：低 CTE、低收缩、保共面性，减芯片位移（p41）'
      : '填料不足：CTE 与收缩偏高，位移与翘曲风险上升（p41）';
    slider.draw(filler);
    return { ...state };
  }
  render({});
  let onChange = null, liveOn = false;
  const emit = () => { if (onChange) onChange({ ...state }); };
  const ctrl = icpkgBindRow(slider, { min: 60, max: 92, step: 1, get: () => state.filler, set: v => render({ filler: v }), emit });
  return {
    g, getState: () => ({ ...state }), getFiller: () => state.filler,
    to(next) { return render(typeof next === 'number' ? { filler: next } : (next || {})); },
    live(on = true, cb = null) { liveOn = !!on; onChange = cb; ctrl.enable(liveOn); },
    reset() { return render({ ...initial }); },
    destroy() { ctrl.destroy(); },
  };
}

// ---------- ch07 explorer 3: cure curve family (p43) ----------
function icpkgCureState(s, fallback) {
  const f = fallback || { temp: 125 };
  const src = (s && typeof s === 'object') ? s : {};
  return { temp: icpkgClamp(src.temp !== undefined ? src.temp : f.temp, 120, 150) };
}
function icpkgCureExplorer(parent, { x = 110, y = 160, w = 980, h = 570, init = {} } = {}) {
  const g = icpkgShell(parent, { x, y, w, h, title: '固化曲线族：温度越高，胶凝越快', note: '曲线族 L11 p43 · 时间为图读约值', noteColor: ICPKG_COL.bad });
  const ax = 130, aw = w - 260, ay = 392, ah = 292;
  const X = t => ax + t / 1200 * aw, Y = d => ay - d * ah;
  [0, 0.2, 0.4, 0.6, 0.8, 1].forEach(d => {
    mk('line', { x1: ax, y1: Y(d), x2: ax + aw, y2: Y(d), stroke: ICPKG_COL.dim, 'stroke-opacity': d === 0.4 ? 0 : 0.3, 'stroke-width': 1.6 }, g);
    T(g, d.toFixed(1), { x: ax - 14, y: Y(d) + 6, size: 15, fill: ICPKG_COL.dim, weight: 600, anchor: 'end' });
  });
  [0, 200, 400, 600, 800, 1000, 1200].forEach(t =>
    T(g, String(t), { x: X(t), y: ay + 30, size: 15, fill: ICPKG_COL.dim, weight: 600, anchor: 'middle' }));
  T(g, '时间 / s', { x: ax + aw / 2, y: ay + 58, size: 16, fill: ICPKG_COL.dim, weight: 700, anchor: 'middle' });
  T(g, '固化程度', { x: ax - 14, y: Y(1) - 16, size: 16, fill: ICPKG_COL.dim, weight: 700, anchor: 'end' });
  mk('line', { x1: ax, y1: Y(0.4), x2: ax + aw, y2: Y(0.4), stroke: ICPKG_COL.bump, 'stroke-width': 2.4, 'stroke-dasharray': '8 6' }, g);
  T(g, '模压成型需 >40% 固化度', { x: ax + aw - 6, y: Y(0.4) - 14, size: 16, fill: ICPKG_COL.bump, weight: 700, anchor: 'end' });
  const curvePath = temp => {
    let d = '';
    for (let i = 0; i <= 60; i++) {
      const t = i / 60 * 1200;
      d += `${i ? 'L' : 'M'}${X(t).toFixed(1)} ${Y(icpkgCureDegree(temp, t)).toFixed(1)} `;
    }
    return d;
  };
  [120, 125, 130, 150].forEach(temp => {
    mk('path', { d: curvePath(temp), stroke: ICPKG_COL.dim, 'stroke-width': 2, 'stroke-opacity': 0.45, fill: 'none' }, g);
    T(g, `${temp} ℃`, { x: X(icpkgCureTime40(temp) * 2.6), y: Y(0.93), size: 15, fill: ICPKG_COL.dim, weight: 700, anchor: 'middle' });
  });
  const hot = mk('path', { stroke: ICPKG_COL.cu, 'stroke-width': 4.2, fill: 'none', 'stroke-linecap': 'round' }, g);
  const marker = mk('circle', { r: 10, fill: ICPKG_COL.bump, stroke: ICPKG_COL.board, 'stroke-width': 2.4 }, g);
  const drop = mk('line', { stroke: ICPKG_COL.bump, 'stroke-width': 2.2, 'stroke-dasharray': '5 5' }, g);
  const read1 = T(g, '', { x: 70, y: h - 84, size: 19, fill: ICPKG_COL.chalk, weight: 700 });
  const slider = icpkgSliderRow(g, { label: '固化温度', y: h - 40, w, lo: 120, hi: 150, labelW: 110, fmt: v => `${v.toFixed(0)} ℃` });
  const initial = icpkgCureState(init, { temp: 125 });
  let state = { ...initial };
  function render(next) {
    state = icpkgCureState({ ...state, ...(next || {}) }, state);
    const { temp } = state;
    hot.setAttribute('d', curvePath(temp));
    const t40 = icpkgCureTime40(temp);
    marker.setAttribute('cx', X(t40).toFixed(1)); marker.setAttribute('cy', Y(0.4).toFixed(1));
    drop.setAttribute('x1', X(t40).toFixed(1)); drop.setAttribute('x2', X(t40).toFixed(1));
    drop.setAttribute('y1', Y(0.4).toFixed(1)); drop.setAttribute('y2', String(ay));
    read1.textContent = `${temp.toFixed(0)} ℃：约 ${Math.round(t40)} s 到达 40% 固化度（p43 图读约值）`;
    slider.draw(temp);
    return { ...state };
  }
  render({});
  let onChange = null, liveOn = false;
  const emit = () => { if (onChange) onChange({ ...state }); };
  const ctrl = icpkgBindRow(slider, { min: 120, max: 150, step: 1, get: () => state.temp, set: v => render({ temp: v }), emit });
  return {
    g, getState: () => ({ ...state }), getTemp: () => state.temp, getT40: () => icpkgCureTime40(state.temp),
    to(next) { return render(typeof next === 'number' ? { temp: next } : (next || {})); },
    live(on = true, cb = null) { liveOn = !!on; onChange = cb; ctrl.enable(liveOn); },
    reset() { return render({ ...initial }); },
    destroy() { ctrl.destroy(); },
  };
}

// ---------- ch08 explorer 1: three moulding sections (p52-p56) ----------
function icpkgMoldState(s, fallback) {
  const f = fallback || { mode: 'compression', phase: 0 };
  const src = (s && typeof s === 'object') ? s : {};
  const modes = ['compression', 'transfer', 'injection'];
  return {
    mode: modes.includes(src.mode) ? src.mode : f.mode,
    phase: Number.isFinite(Number(src.phase)) && src.phase !== undefined ? Number(src.phase) : f.phase,
  };
}
function icpkgMoldExplorer(parent, { x = 110, y = 160, w = 980, h = 570, init = {} } = {}) {
  const g = icpkgShell(parent, { x, y, w, h, title: '三种模塑：压模、传递、注塑', note: '对比 L11 p52–p56 · 剖面示意', noteColor: ICPKG_COL.dim });
  const groups = { compression: G(g), transfer: G(g), injection: G(g) };
  const midX = w / 2;
  // Compression: top mould descends onto resin + dies on carrier.
  const comp = groups.compression;
  mk('rect', { x: midX - 330, y: 360, width: 660, height: 44, rx: 8, fill: ICPKG_COL.substrate, opacity: 0.85 }, comp);
  T(comp, '载体 + 黏结剂', { x: midX, y: 388, size: 16, fill: ICPKG_COL.chalk, weight: 700, anchor: 'middle' });
  [-210, 0, 210].forEach(dx => {
    mk('rect', { x: midX + dx - 62, y: 306, width: 124, height: 54, rx: 7, fill: ICPKG_COL.si, opacity: 0.85, stroke: ICPKG_COL.board, 'stroke-width': 1.8 }, comp);
    T(comp, '芯片', { x: midX + dx, y: 340, size: 16, fill: ICPKG_COL.board, weight: 700, anchor: 'middle' });
  });
  const compResin = mk('rect', { x: midX - 330, y: 282, width: 660, height: 78, rx: 10, fill: ICPKG_COL.emc, opacity: 0.45 }, comp);
  T(comp, 'EMC 树脂（液/固）', { x: midX - 330, y: 268, size: 16, fill: ICPKG_COL.emc, weight: 700 });
  const compTop = G(comp);
  mk('rect', { x: midX - 360, y: 0, width: 720, height: 52, rx: 9, fill: ICPKG_COL.dim, opacity: 0.75 }, compTop);
  T(compTop, '上模具（顶部脱模膜）', { x: midX, y: 34, size: 17, fill: ICPKG_COL.board, weight: 700, anchor: 'middle' });
  // Transfer: pot + plunger pushes EMC through runner.
  const tran = groups.transfer;
  mk('rect', { x: 150, y: 300, width: 200, height: 130, rx: 10, fill: ICPKG_COL.dim, opacity: 0.5 }, tran);
  T(tran, '罐（模槽外）', { x: 250, y: 462, size: 16, fill: ICPKG_COL.dim, weight: 700, anchor: 'middle' });
  const tranResin = mk('rect', { x: 168, y: 356, width: 164, height: 62, rx: 8, fill: ICPKG_COL.emc, opacity: 0.7 }, tran);
  const plunger = G(tran);
  mk('rect', { x: 196, y: 0, width: 108, height: 120, rx: 8, fill: ICPKG_COL.cu, opacity: 0.9 }, plunger);
  T(plunger, '柱塞', { x: 250, y: 68, size: 17, fill: ICPKG_COL.board, weight: 700, anchor: 'middle' });
  mk('rect', { x: 350, y: 372, width: 190, height: 30, fill: ICPKG_COL.emc, opacity: 0.55 }, tran);
  T(tran, '流道 · 树脂流速约 3~15 mm/s（p53）', { x: 445, y: 356, size: 16, fill: ICPKG_COL.emc, weight: 700, anchor: 'middle' });
  mk('rect', { x: 540, y: 250, width: 330, height: 180, rx: 12, fill: ICPKG_COL.card, stroke: ICPKG_COL.dim, 'stroke-width': 2.4 }, tran);
  const tranFill = mk('rect', { x: 552, y: 262, width: 0, height: 156, rx: 9, fill: ICPKG_COL.emc, opacity: 0.5 }, tran);
  T(tran, '模腔（倒装/引线键合）', { x: 705, y: 462, size: 16, fill: ICPKG_COL.dim, weight: 700, anchor: 'middle' });
  // Injection: hopper + screw barrel + nozzle.
  const inj = groups.injection;
  mk('path', { d: 'M190 150 h170 l-42 92 h-86 Z', fill: ICPKG_COL.dim, opacity: 0.65 }, inj);
  T(inj, '料斗进料', { x: 275, y: 196, size: 17, fill: ICPKG_COL.board, weight: 700, anchor: 'middle' });
  mk('rect', { x: 190, y: 252, width: 470, height: 92, rx: 14, fill: ICPKG_COL.substrate, opacity: 0.8 }, inj);
  const screw = mk('path', { stroke: ICPKG_COL.cu, 'stroke-width': 7, fill: 'none', 'stroke-linecap': 'round' }, inj);
  T(inj, '加热熔化 · 螺杆推进', { x: 425, y: 386, size: 16, fill: ICPKG_COL.cu, weight: 700, anchor: 'middle' });
  mk('path', { d: 'M660 272 L740 298 L740 298', fill: 'none', stroke: ICPKG_COL.dim, 'stroke-width': 3 }, inj);
  mk('rect', { x: 740, y: 232, width: 190, height: 164, rx: 12, fill: ICPKG_COL.card, stroke: ICPKG_COL.dim, 'stroke-width': 2.4 }, inj);
  const injFill = mk('rect', { x: 752, y: 244, width: 0, height: 140, rx: 9, fill: ICPKG_COL.emc, opacity: 0.5 }, inj);
  T(inj, '模腔塑形 → 冷却脱出', { x: 835, y: 428, size: 16, fill: ICPKG_COL.dim, weight: 700, anchor: 'middle' });
  const read1 = T(g, '', { x: 70, y: h - 84, size: 19, fill: ICPKG_COL.chalk, weight: 700 });
  const btnRow = icpkgBtnRow(g, [['compression', '模压成型'], ['transfer', '传递模塑'], ['injection', '注塑成型']], { x: w / 2 - 396, y: h - 64, bw: 256, bh: 46 });
  const initial = icpkgMoldState(init, { mode: 'compression', phase: 0 });
  let state = { ...initial };
  function render(next) {
    state = icpkgMoldState({ ...state, ...(next || {}) }, state);
    const { mode, phase } = state;
    const cyc = ((phase % 1) + 1) % 1;
    for (const k of Object.keys(groups)) put(groups[k], { o: k === mode ? 1 : 0.07 });
    put(compTop, { x: 0, y: 120 + cyc * 104 });
    compResin.setAttribute('height', (78 - cyc * 26).toFixed(1));
    compResin.setAttribute('y', (282 + cyc * 26).toFixed(1));
    put(plunger, { x: 0, y: 120 + cyc * 110 });
    tranResin.setAttribute('height', (62 - cyc * 40).toFixed(1));
    tranResin.setAttribute('y', (356 + cyc * 40).toFixed(1));
    tranFill.setAttribute('width', (cyc * 306).toFixed(1));
    let d = '';
    for (let i = 0; i <= 40; i++) {
      const sx = 220 + i / 40 * 410, sy = 298 + Math.sin(i / 40 * Math.PI * 9 + phase * 6) * 26;
      d += `${i ? 'L' : 'M'}${sx.toFixed(1)} ${sy.toFixed(1)} `;
    }
    screw.setAttribute('d', d);
    injFill.setAttribute('width', (cyc * 166).toFixed(1));
    read1.textContent = mode === 'compression'
      ? 'FO-WLP 传统路线：压力小、更薄更小、浪费最少（p52、p54）'
      : mode === 'transfer'
        ? '倒装与引线键合常用：罐中熔化、柱塞传递入腔（p53）'
        : '大批量复杂精细件：精度高、无需后处理（p55–p56）';
    btnRow.mark(mode);
    return { ...state };
  }
  render({});
  let onChange = null, liveOn = false;
  const emit = () => { if (onChange) onChange({ ...state }); };
  const unbind = btnRow.bind(() => liveOn, k => { render({ mode: k }); emit(); });
  return {
    g, getState: () => ({ ...state }), getMode: () => state.mode,
    to(next) { return render(typeof next === 'string' ? { mode: next } : (next || {})); },
    live(on = true, cb = null) { liveOn = !!on; onChange = cb; btnRow.setLive(liveOn); },
    reset() { return render({ ...initial }); },
    destroy() { unbind(); },
  };
}

// ---------- ch08 explorer 2: PLP wafer vs panel counts (p84) ----------
function icpkgPlpState(s, fallback) {
  const f = fallback || { size: 20 };
  const src = (s && typeof s === 'object') ? s : {};
  return { size: icpkgClamp(src.size !== undefined ? src.size : f.size, 10, 30) };
}
function icpkgPlpExplorer(parent, { x = 110, y = 160, w = 980, h = 570, init = {} } = {}) {
  const g = icpkgShell(parent, { x, y, w, h, title: '圆晶圆 vs 矩形面板：一次能装多少颗', note: '20 mm 锚点 148 vs 660（p84）· 其余几何示意', noteColor: ICPKG_COL.bad });
  const wcx = 270, wcy = 262, wr = 168;               // 300mm wafer drawn at 1.12 px/mm
  mk('circle', { cx: wcx, cy: wcy, r: wr, fill: ICPKG_COL.si, opacity: 0.14, stroke: ICPKG_COL.si, 'stroke-width': 2.6 }, g);
  const waferCells = [];
  for (let i = 0; i < 660; i++) waferCells.push(mk('rect', { fill: ICPKG_COL.si, opacity: 0.55, stroke: ICPKG_COL.board, 'stroke-width': 0.8 }, g));
  T(g, '300 mm 晶圆', { x: wcx, y: 84, size: 17, fill: ICPKG_COL.si, weight: 700, anchor: 'middle' });
  const waferTxt = T(g, '', { x: wcx, y: 466, size: 24, fill: ICPKG_COL.chalk, weight: 700, anchor: 'middle' });
  const px0 = 540, py0 = 120, pScale = 0.62;          // 610x457 panel
  mk('rect', { x: px0, y: py0, width: 610 * pScale, height: 457 * pScale, rx: 8, fill: ICPKG_COL.emc, opacity: 0.14, stroke: ICPKG_COL.emc, 'stroke-width': 2.6 }, g);
  const panelLines = [];
  for (let i = 0; i < 130; i++) panelLines.push(mk('line', { stroke: ICPKG_COL.emc, 'stroke-opacity': 0.5, 'stroke-width': 1.2 }, g));
  T(g, '610 × 457 mm 面板（24″ × 18″）', { x: px0 + 610 * pScale / 2, y: 84, size: 17, fill: ICPKG_COL.emc, weight: 700, anchor: 'middle' });
  const panelTxt = T(g, '', { x: px0 + 610 * pScale / 2, y: 466, size: 24, fill: ICPKG_COL.chalk, weight: 700, anchor: 'middle' });
  const read1 = T(g, '', { x: 70, y: h - 84, size: 19, fill: ICPKG_COL.chalk, weight: 700 });
  const slider = icpkgSliderRow(g, { label: '封装边长', y: h - 40, w, lo: 10, hi: 30, labelW: 110, fmt: v => `${v.toFixed(0)} mm` });
  const initial = icpkgPlpState(init, { size: 20 });
  let state = { ...initial };
  function render(next) {
    state = icpkgPlpState({ ...state, ...(next || {}) }, state);
    const { size } = state;
    const counts = icpkgPlpCounts(size);
    const cell = size * (wr / 150);
    let ci = 0;
    const k = Math.ceil(150 / size) + 1;
    for (let i = -k; i < k; i++) for (let j = -k; j < k; j++) {
      const cx = (i + 0.5) * size, cy = (j + 0.5) * size;
      if (Math.hypot(Math.abs(cx) + size / 2, Math.abs(cy) + size / 2) > 150) continue;
      if (ci >= waferCells.length) break;
      const el = waferCells[ci++];
      el.setAttribute('x', (wcx + cx * (wr / 150) - cell / 2).toFixed(1));
      el.setAttribute('y', (wcy + cy * (wr / 150) - cell / 2).toFixed(1));
      el.setAttribute('width', cell.toFixed(1)); el.setAttribute('height', cell.toFixed(1));
      el.setAttribute('opacity', '0.55');
    }
    for (; ci < waferCells.length; ci++) waferCells[ci].setAttribute('opacity', '0');
    let li = 0;
    const nx = Math.floor(610 / size), ny = Math.floor(457 / size);
    for (let i = 1; i < nx && li < panelLines.length; i++, li++) {
      const el = panelLines[li], lx = px0 + i * size * pScale;
      el.setAttribute('x1', lx.toFixed(1)); el.setAttribute('x2', lx.toFixed(1));
      el.setAttribute('y1', String(py0)); el.setAttribute('y2', (py0 + ny * size * pScale).toFixed(1));
      el.setAttribute('stroke-opacity', '0.5');
    }
    for (let j = 1; j < ny && li < panelLines.length; j++, li++) {
      const el = panelLines[li], ly = py0 + j * size * pScale;
      el.setAttribute('y1', ly.toFixed(1)); el.setAttribute('y2', ly.toFixed(1));
      el.setAttribute('x1', String(px0)); el.setAttribute('x2', (px0 + nx * size * pScale).toFixed(1));
      el.setAttribute('stroke-opacity', '0.5');
    }
    for (; li < panelLines.length; li++) panelLines[li].setAttribute('stroke-opacity', '0');
    waferTxt.textContent = `晶圆 ${counts.wafer} 颗`;
    panelTxt.textContent = `面板 ${counts.panel} 颗`;
    read1.textContent = Math.round(size) === 20
      ? '20 × 20 mm：面板 660 颗，为晶圆 148 颗的 4 倍多（p84）'
      : `边长 ${size.toFixed(0)} mm（几何示意）：面板约为晶圆的 ${counts.ratio.toFixed(1)} 倍`;
    slider.draw(size);
    return { ...state };
  }
  render({});
  let onChange = null, liveOn = false;
  const emit = () => { if (onChange) onChange({ ...state }); };
  const ctrl = icpkgBindRow(slider, { min: 10, max: 30, step: 1, get: () => state.size, set: v => render({ size: v }), emit });
  return {
    g, getState: () => ({ ...state }), getSize: () => state.size, getCounts: () => icpkgPlpCounts(state.size),
    to(next) { return render(typeof next === 'number' ? { size: next } : (next || {})); },
    live(on = true, cb = null) { liveOn = !!on; onChange = cb; ctrl.enable(liveOn); },
    reset() { return render({ ...initial }); },
    destroy() { ctrl.destroy(); },
  };
}

// ---------- Unit 4 (ch13-ch16, L13) pure anchors ----------
// SAC lead-free solder compositions, mass fraction % (L13 p13 figure table).
const ICPKG_SAC = {
  sac305: { sn: 96.5, ag: 3.0, cu: 0.5 },
  sac405: { sn: 95.5, ag: 4.0, cu: 0.5 },
  sac105: { sn: 98.5, ag: 1.0, cu: 0.5 },
};
function icpkgSacComp(model) {
  return ICPKG_SAC[model] || ICPKG_SAC.sac305;
}
// Qualitative parasitic indices vs interconnect length fraction 0 (bump) .. 1 (long wire).
// Direction only: shorter interconnect -> smaller parasitic R/L/C (L13 p15, p17); shape schematic.
function icpkgParasiticIndex(len) {
  const t = icpkgClamp(len, 0, 1);
  return { r: 0.12 + 0.88 * t, l: 0.08 + 0.92 * t * t, c: 0.15 + 0.85 * Math.sqrt(t), distort: t * t };
}
// Coupling efficiency vs lateral offset (um): qualitative bell, peak at zero offset (L13 p30).
// Width is schematic teaching shape, not courseware data.
function icpkgCoupleEff(offsetUm) {
  const o = icpkgClamp(offsetUm, -12, 12);
  return Math.exp(-(o * o) / 18);
}
// Energy per bit anchors by optical-engine position (L13 p27 figure; 3-4 pJ/bit unit restored).
// pos 0 = board edge pluggable, 1 = co-packaged; steps jump at architecture boundaries.
function icpkgCpoEnergy(pos) {
  const t = icpkgClamp(pos, 0, 1);
  if (t < 0.25) return { pj: 8, label: '8 pJ/bit', arch: '板边可插拔光模块' };
  if (t < 0.5) return { pj: 6, label: '6 pJ/bit', arch: '板载光学（光引擎上 PCB）' };
  if (t < 0.78) return { pj: 3.5, label: '3–4 pJ/bit', arch: '近封装（Near-Package）' };
  return { pj: 2.8, label: '<3 pJ/bit', arch: 'CPO 光电共封装' };
}
// Pressure-sensor output sign/magnitude (arbitrary units, schematic scale).
// diff: P1-P2; gauge: P1 - atmosphere (P0 = 50); abs: P1 - vacuum (0). L13 p50.
function icpkgPressureOut(mode, p1, p2) {
  const a = icpkgClamp(p1, 0, 100), b = icpkgClamp(p2, 0, 100);
  if (mode === 'gauge') return a - 50;
  if (mode === 'abs') return a;
  return a - b;
}
// Comb-capacitor qualitative indices vs acceleration -1..1 (L13 p51): one side gains, other loses.
function icpkgCombCap(accel) {
  const a = icpkgClamp(accel, -1, 1);
  return { left: 0.5 + 0.42 * a, right: 0.5 - 0.42 * a, diff: 0.84 * a };
}
// MEMS package material pick from qualitative rules (L13 p73, p81-p84).
// herm/light/cost in 0..1 (cost = budget tightness, 1 = very cost-sensitive).
function icpkgMemsPick(herm, light, cost) {
  const h = icpkgClamp(herm, 0, 1), l = icpkgClamp(light, 0, 1), c = icpkgClamp(cost, 0, 1);
  if (l >= 0.55) return { mat: 'glass', name: '玻璃封装', why: '需要透光：玻璃气密、透明、惰性，适合光学/生物 MEMS（p81）' };
  if (h >= 0.6 && c < 0.75) return { mat: 'metal', name: '金属 TO 封装', why: '要气密又抗环境：金属抗环境、散热、电磁屏蔽、气密易装配（p82），成本最高（p73）' };
  if (c >= 0.6 && h < 0.6) return { mat: 'plastic', name: '塑料封装', why: '成本优先且气密要求不高：塑封成本最低（p73、p83），但不完全密封' };
  if (h >= 0.6) return { mat: 'metal', name: '金属 TO 封装', why: '气密要求压过成本：金属帽气密级别最高（p73），小批量也易装配（p82）' };
  return { mat: 'plastic', name: '塑料封装', why: '无强气密/透光需求：塑料后模塑成本低、量产友好（p83）' };
}
// Shock-absorber tradeoff (L13 p70): softer absorbs more shock but blunts the signal
// an inertial sensor must feel. Both indices qualitative/schematic.
function icpkgShockIndex(soft) {
  const s = icpkgClamp(soft, 0, 1);
  return { absorb: s, transmit: 1 - 0.85 * s * s, verdict: s < 0.3 ? 'hard' : s > 0.75 ? 'soft' : 'balanced' };
}

// ---------- ch13 explorer 1: interconnect length -> parasitics + waveform ----------
function icpkgRfLinkState(s, fallback) {
  const f = fallback || { len: 1, phase: 0 };
  const src = (s && typeof s === 'object') ? s : {};
  return {
    len: icpkgClamp(src.len !== undefined ? src.len : f.len, 0, 1),
    phase: Number.isFinite(Number(src.phase)) && src.phase !== undefined ? Number(src.phase) : f.phase,
  };
}
function icpkgRfLinkExplorer(parent, { x = 110, y = 160, w = 980, h = 570, init = {} } = {}) {
  const g = icpkgShell(parent, { x, y, w, h, title: '互连越短，寄生越小：引线 → 凸点', note: '定性条与波形为示意 · L13 p15/p17', noteColor: ICPKG_COL.bad });
  // Cross-section: die (left, height follows len) over substrate; wire arc fades into bumps.
  mk('rect', { x: 90, y: 330, width: 470, height: 42, rx: 8, fill: ICPKG_COL.substrate, opacity: 0.85 }, g);
  T(g, '基板', { x: 325, y: 358, size: 17, fill: ICPKG_COL.chalk, weight: 700, anchor: 'middle' });
  const die = mk('rect', { x: 170, width: 310, height: 56, rx: 8, fill: ICPKG_COL.si, opacity: 0.55, stroke: ICPKG_COL.si, 'stroke-width': 2.4 }, g);
  const dieTxt = T(g, '射频芯片', { x: 325, size: 19, fill: ICPKG_COL.chalk, weight: 700, anchor: 'middle' });
  const wire = mk('path', { d: '', fill: 'none', stroke: ICPKG_COL.cu, 'stroke-width': 4, 'stroke-linecap': 'round' }, g);
  const wireTxt = T(g, '长引线：寄生大', { x: 325, y: 120, size: 18, fill: ICPKG_COL.cu, weight: 700, anchor: 'middle' });
  const bumps = [];
  for (let i = 0; i < 5; i++) bumps.push(mk('circle', { cx: 210 + i * 58, cy: 322, r: 13, fill: ICPKG_COL.bump, stroke: ICPKG_COL.board, 'stroke-width': 2 }, g));
  const bumpTxt = T(g, '倒装凸点：距离短、电阻电感小（p15）', { x: 325, y: 120, size: 18, fill: ICPKG_COL.bump, weight: 700, anchor: 'middle' });
  // Right: parasitic bars + output waveform.
  const barDefs = [['寄生电阻 R', 'r', ICPKG_COL.cu], ['寄生电感 L', 'l', ICPKG_COL.bad], ['寄生电容 C', 'c', ICPKG_COL.si]];
  const bars = barDefs.map(([label, key, col], i) => {
    const by = 118 + i * 52;
    T(g, label, { x: 620, y: by + 6, size: 17, fill: ICPKG_COL.dim, weight: 600 });
    mk('rect', { x: 760, y: by - 13, width: w - 820, height: 20, rx: 10, fill: ICPKG_COL.dim, opacity: 0.25 }, g);
    const fill = mk('rect', { x: 760, y: by - 13, height: 20, rx: 10, fill: col, opacity: 0.9 }, g);
    return { key, fill, maxW: w - 820 };
  });
  T(g, '输出波形（示意）', { x: 620, y: 306, size: 17, fill: ICPKG_COL.dim, weight: 700 });
  const wave = mk('path', { d: '', fill: 'none', stroke: ICPKG_COL.emc, 'stroke-width': 3.6, 'stroke-linecap': 'round' }, g);
  const pulse = mk('circle', { r: 9, fill: ICPKG_COL.bump, stroke: ICPKG_COL.board, 'stroke-width': 2 }, g);
  const read1 = T(g, '', { x: 70, y: h - 84, size: 19, fill: ICPKG_COL.chalk, weight: 700 });
  const slider = icpkgSliderRow(g, { label: '互连长度', y: h - 40, w, lo: 0, hi: 1, labelW: 110, fmt: v => v > 0.66 ? '长引线' : v > 0.33 ? '中等' : '凸点短距' });
  const initial = icpkgRfLinkState(init, { len: 1, phase: 0 });
  let state = { ...initial };
  function render(next) {
    state = icpkgRfLinkState({ ...state, ...(next || {}) }, state);
    const { len, phase } = state;
    const idx = icpkgParasiticIndex(len);
    const dieY = 330 - 56 - 14 - len * 130;
    die.setAttribute('y', dieY.toFixed(1));
    put(dieTxt, { x: 325, y: dieY + 36 });
    wire.setAttribute('d', `M480 ${(dieY + 10).toFixed(1)} Q560 ${(dieY - 60).toFixed(1)} 545 330`);
    wire.setAttribute('opacity', (0.15 + 0.85 * len).toFixed(2));
    put(wireTxt, { x: 325, y: 120, o: len > 0.45 ? 1 : 0 });
    put(bumpTxt, { x: 325, y: 120, o: len <= 0.45 ? 1 : 0 });
    bumps.forEach(el => el.setAttribute('opacity', (1 - len * 0.75).toFixed(2)));
    bars.forEach(b => b.fill.setAttribute('width', Math.max(8, idx[b.key] * b.maxW).toFixed(1)));
    let d = '';
    for (let i = 0; i <= 60; i++) {
      const xx = 620 + (w - 680) * i / 60;
      const clean = Math.sin(i / 60 * Math.PI * 4);
      const yy = 356 - clean * (34 - idx.distort * 16) - idx.distort * 13 * Math.sin(i / 60 * Math.PI * 11 + 1.2);
      d += (i ? ' L' : 'M') + xx.toFixed(1) + ' ' + yy.toFixed(1);
    }
    wave.setAttribute('d', d);
    wave.setAttribute('stroke', idx.distort > 0.45 ? ICPKG_COL.bad : ICPKG_COL.emc);
    const cyc = ((phase % 1) + 1) % 1;
    pulse.setAttribute('cx', (180 + cyc * 360).toFixed(1));
    pulse.setAttribute('cy', (dieY + 70 + len * 40).toFixed(1));
    pulse.setAttribute('opacity', String(Math.sin(cyc * Math.PI) * 0.95));
    read1.textContent = len > 0.66 ? '引线长：寄生 R/L/C 大，波形失真、辐射损耗高，匹配难做'
      : len > 0.33 ? '缩短互连：寄生三条一起降，波形逐步回正（定性示意）'
      : '凸点短距：互连距离短、电阻电感小，扇出还能再压寄生（p15、p17）';
    slider.draw(len);
    return { ...state };
  }
  render({});
  let onChange = null, liveOn = false;
  const emit = () => { if (onChange) onChange({ ...state }); };
  const ctrl = icpkgBindRow(slider, { min: 0, max: 1, step: 0.02, get: () => state.len, set: v => render({ len: v }), emit });
  return {
    g, getState: () => ({ ...state }), getLen: () => state.len, getIndex: () => icpkgParasiticIndex(state.len),
    to(next) { return render(typeof next === 'number' ? { len: next } : (next || {})); },
    live(on = true, cb = null) { liveOn = !!on; onChange = cb; ctrl.enable(liveOn); },
    reset() { return render({ ...initial }); },
    destroy() { ctrl.destroy(); },
  };
}

// ---------- ch13 explorer 2: SAC solder ball cross-section + composition ----------
function icpkgSacState(s, fallback) {
  const f = fallback || { model: 'sac305' };
  const src = (s && typeof s === 'object') ? s : {};
  return { model: ICPKG_SAC[src.model] ? src.model : f.model };
}
function icpkgSacExplorer(parent, { x = 110, y = 160, w = 980, h = 570, init = {} } = {}) {
  const g = icpkgShell(parent, { x, y, w, h, title: 'SAC 无铅焊球剖面：成分随型号切换', note: '成分与 80/60 μm 为 p13 图内值', noteColor: ICPKG_COL.dim });
  // Ball cross-section: package substrate above, PCB below, Ni(P)/Cu pad stack.
  mk('rect', { x: 110, y: 96, width: 360, height: 40, rx: 8, fill: ICPKG_COL.substrate, opacity: 0.85 }, g);
  T(g, '封装基板', { x: 290, y: 122, size: 17, fill: ICPKG_COL.chalk, weight: 700, anchor: 'middle' });
  mk('circle', { cx: 290, cy: 232, r: 88, fill: ICPKG_COL.bump, opacity: 0.92, stroke: ICPKG_COL.board, 'stroke-width': 2.4 }, g);
  const ballTxt = T(g, '', { x: 290, y: 240, size: 24, fill: ICPKG_COL.board, weight: 700, anchor: 'middle' });
  mk('rect', { x: 222, y: 316, width: 136, height: 16, fill: ICPKG_COL.dim }, g);
  T(g, 'Ni(P) 层', { x: 372, y: 330, size: 16, fill: ICPKG_COL.dim, weight: 700 });
  mk('rect', { x: 222, y: 332, width: 136, height: 20, fill: ICPKG_COL.cu }, g);
  T(g, 'Cu 焊盘', { x: 372, y: 348, size: 16, fill: ICPKG_COL.cu, weight: 700 });
  mk('rect', { x: 110, y: 352, width: 360, height: 34, rx: 8, fill: ICPKG_COL.emc, opacity: 0.4, stroke: ICPKG_COL.emc, 'stroke-width': 2 }, g);
  T(g, 'PCB · 焊料掩膜（Solder mask）', { x: 290, y: 374, size: 16, fill: ICPKG_COL.chalk, weight: 700, anchor: 'middle' });
  icpkgArrow(g, 150, 150, 150, 310, { color: ICPKG_COL.dim, width: 2.4, head: 10 });
  T(g, '80 μm', { x: 118, y: 238, size: 17, fill: ICPKG_COL.dim, weight: 700, anchor: 'middle' });
  icpkgArrow(g, 222, 404, 358, 404, { color: ICPKG_COL.dim, width: 2.4, head: 10 });
  T(g, '60 μm', { x: 290, y: 432, size: 17, fill: ICPKG_COL.dim, weight: 700, anchor: 'middle' });
  // Composition bars (Ag/Cu magnified axis note: bars scaled to 5% full width, Sn labelled).
  const compDefs = [['Sn 锡', 'sn', ICPKG_COL.bump, 100], ['Ag 银', 'ag', ICPKG_COL.si, 5], ['Cu 铜', 'cu', ICPKG_COL.cu, 5]];
  const compBars = compDefs.map(([label, key, col, full], i) => {
    const by = 140 + i * 74;
    T(g, label, { x: 560, y: by + 7, size: 18, fill: ICPKG_COL.dim, weight: 700 });
    mk('rect', { x: 660, y: by - 15, width: w - 800, height: 24, rx: 12, fill: ICPKG_COL.dim, opacity: 0.22 }, g);
    const fill = mk('rect', { x: 660, y: by - 15, height: 24, rx: 12, fill: col, opacity: 0.92 }, g);
    const val = T(g, '', { x: 672 + (w - 800), y: by + 7, size: 18, fill: ICPKG_COL.chalk, weight: 700 });
    return { key, fill, val, full, maxW: w - 800 };
  });
  T(g, 'Ag / Cu 条按 0–5% 放大轴绘制，数值以标注为准', { x: 560, y: 392, size: 16, fill: ICPKG_COL.bad, weight: 600 });
  const read1 = T(g, '', { x: 70, y: h - 84, size: 19, fill: ICPKG_COL.chalk, weight: 700 });
  const btnRow = icpkgBtnRow(g, [['sac305', 'SAC305（最常用）'], ['sac405', 'SAC405'], ['sac105', 'SAC105']], { x: w / 2 - 400, y: h - 64, bw: 260, bh: 46 });
  const initial = icpkgSacState(init, { model: 'sac305' });
  let state = { ...initial };
  function render(next) {
    state = icpkgSacState({ ...state, ...(next || {}) }, state);
    const comp = icpkgSacComp(state.model);
    ballTxt.textContent = state.model.toUpperCase();
    compBars.forEach(b => {
      b.fill.setAttribute('width', Math.max(8, comp[b.key] / b.full * b.maxW).toFixed(1));
      b.val.textContent = comp[b.key].toFixed(1) + '%';
    });
    read1.textContent = `${state.model.toUpperCase()} = Sn ${comp.sn.toFixed(1)}% / Ag ${comp.ag.toFixed(1)}% / Cu ${comp.cu.toFixed(1)}%（质量分数，p13 图内表）`
      + (state.model === 'sac305' ? '，三者中最常用' : '');
    btnRow.mark(state.model);
    return { ...state };
  }
  render({});
  let onChange = null, liveOn = false;
  const emit = () => { if (onChange) onChange({ ...state }); };
  const unbind = btnRow.bind(() => liveOn, k => { render({ model: k }); emit(); });
  return {
    g, getState: () => ({ ...state }), getModel: () => state.model, getComp: () => icpkgSacComp(state.model),
    to(next) { return render(typeof next === 'string' ? { model: next } : (next || {})); },
    live(on = true, cb = null) { liveOn = !!on; onChange = cb; btnRow.setLive(liveOn); },
    reset() { return render({ ...initial }); },
    destroy() { unbind(); },
  };
}

// ---------- ch14 explorer 1: laser-fiber coupling offset -> efficiency ----------
function icpkgCoupleState(s, fallback) {
  const f = fallback || { offset: 6, phase: 0 };
  const src = (s && typeof s === 'object') ? s : {};
  return {
    offset: icpkgClamp(src.offset !== undefined ? src.offset : f.offset, -10, 10),
    phase: Number.isFinite(Number(src.phase)) && src.phase !== undefined ? Number(src.phase) : f.phase,
  };
}
function icpkgCoupleExplorer(parent, { x = 110, y = 160, w = 980, h = 570, init = {} } = {}) {
  const g = icpkgShell(parent, { x, y, w, h, title: '耦合对准：偏一点，光就漏一点', note: '效率曲线为定性示意 · L13 p30', noteColor: ICPKG_COL.bad });
  // Coaxial can cross-section: heat sink + laser left, lens, tail fiber right (offset moves).
  mk('rect', { x: 90, y: 120, width: 430, height: 250, rx: 18, fill: 'none', stroke: ICPKG_COL.dim, 'stroke-width': 3 }, g);
  T(g, '同轴管壳', { x: 120, y: 152, size: 16, fill: ICPKG_COL.dim, weight: 700 });
  mk('rect', { x: 130, y: 190, width: 90, height: 110, rx: 8, fill: ICPKG_COL.cu, opacity: 0.8 }, g);
  T(g, '热沉', { x: 175, y: 252, size: 17, fill: ICPKG_COL.board, weight: 700, anchor: 'middle' });
  mk('rect', { x: 220, y: 218, width: 56, height: 54, rx: 6, fill: ICPKG_COL.bad, opacity: 0.9 }, g);
  T(g, '激光器', { x: 248, y: 196, size: 16, fill: ICPKG_COL.bad, weight: 700, anchor: 'middle' });
  mk('path', { d: 'M360 190 Q392 245 360 300 Q328 245 360 190 Z', fill: ICPKG_COL.si, opacity: 0.55, stroke: ICPKG_COL.si, 'stroke-width': 2.2 }, g);
  T(g, '透镜', { x: 360, y: 330, size: 16, fill: ICPKG_COL.si, weight: 700, anchor: 'middle' });
  const beam = mk('path', { d: '', fill: ICPKG_COL.bump, opacity: 0.55 }, g);
  const fiber = G(g);
  mk('rect', { x: 452, y: -16, width: 190, height: 32, rx: 14, fill: ICPKG_COL.si, opacity: 0.35, stroke: ICPKG_COL.si, 'stroke-width': 2.4 }, fiber);
  mk('rect', { x: 452, y: -5, width: 190, height: 10, fill: ICPKG_COL.bump, opacity: 0.9 }, fiber);
  T(fiber, '尾纤', { x: 560, y: -28, size: 16, fill: ICPKG_COL.si, weight: 700, anchor: 'middle' });
  const leakTxt = T(g, '漏光', { x: 452, y: 150, size: 17, fill: ICPKG_COL.bad, weight: 700, anchor: 'middle' });
  // Efficiency bell curve with marker.
  const plot = { x: 620, y: 130, w: w - 700, h: 210 };
  mk('line', { x1: plot.x, y1: plot.y + plot.h, x2: plot.x + plot.w, y2: plot.y + plot.h, stroke: ICPKG_COL.dim, 'stroke-width': 2.4 }, g);
  mk('line', { x1: plot.x, y1: plot.y + plot.h, x2: plot.x, y2: plot.y, stroke: ICPKG_COL.dim, 'stroke-width': 2.4 }, g);
  let curve = '';
  for (let i = 0; i <= 50; i++) {
    const off = -10 + 20 * i / 50;
    const xx = plot.x + plot.w * i / 50, yy = plot.y + plot.h - icpkgCoupleEff(off) * (plot.h - 24);
    curve += (i ? ' L' : 'M') + xx.toFixed(1) + ' ' + yy.toFixed(1);
  }
  mk('path', { d: curve, fill: 'none', stroke: ICPKG_COL.emc, 'stroke-width': 3.6 }, g);
  T(g, '耦合效率（定性）', { x: plot.x + 8, y: plot.y + 4, size: 16, fill: ICPKG_COL.emc, weight: 700 });
  T(g, '偏移 −10', { x: plot.x, y: plot.y + plot.h + 30, size: 15, fill: ICPKG_COL.dim, anchor: 'middle' });
  T(g, '0 对准', { x: plot.x + plot.w / 2, y: plot.y + plot.h + 30, size: 15, fill: ICPKG_COL.dim, anchor: 'middle' });
  T(g, '+10 μm（示意）', { x: plot.x + plot.w, y: plot.y + plot.h + 30, size: 15, fill: ICPKG_COL.dim, anchor: 'middle' });
  const marker = mk('circle', { r: 11, fill: ICPKG_COL.bump, stroke: ICPKG_COL.board, 'stroke-width': 3 }, g);
  const effTxt = T(g, '', { x: plot.x + plot.w / 2, y: 428, size: 24, fill: ICPKG_COL.chalk, weight: 700, anchor: 'middle' });
  const read1 = T(g, '', { x: 70, y: h - 84, size: 19, fill: ICPKG_COL.chalk, weight: 700 });
  const slider = icpkgSliderRow(g, { label: '耦合偏移', y: h - 40, w, lo: -10, hi: 10, labelW: 110, fmt: v => `${v > 0 ? '+' : ''}${v.toFixed(0)} μm` });
  const initial = icpkgCoupleState(init, { offset: 6, phase: 0 });
  let state = { ...initial };
  function render(next) {
    state = icpkgCoupleState({ ...state, ...(next || {}) }, state);
    const { offset } = state;
    const eff = icpkgCoupleEff(offset);
    const fy = 245 + offset * 5.2;
    put(fiber, { x: 0, y: fy });
    beam.setAttribute('d', `M276 245 L360 208 L452 ${(fy - 8).toFixed(1)} L452 ${(fy + 8).toFixed(1)} L360 282 Z`);
    beam.setAttribute('opacity', (0.2 + 0.45 * eff).toFixed(2));
    put(leakTxt, { x: 452, y: 150, o: eff < 0.75 ? 1 : 0 });
    marker.setAttribute('cx', (plot.x + plot.w * (offset + 10) / 20).toFixed(1));
    marker.setAttribute('cy', (plot.y + plot.h - eff * (plot.h - 24)).toFixed(1));
    effTxt.textContent = `相对耦合效率 ≈ ${Math.round(eff * 100)}%（示意）`;
    effTxt.setAttribute('fill', eff > 0.85 ? ICPKG_COL.emc : eff > 0.5 ? ICPKG_COL.bump : ICPKG_COL.bad);
    read1.textContent = eff > 0.85 ? '对准了：高精度贴片 + 机器视觉把激光器与光纤对齐（p30）'
      : eff > 0.5 ? '偏了一点：光束有一部分错过纤芯，效率明显下滑'
      : '偏太多：大部分光漏在纤外——耦合对准是同轴九步里最吃精度的一步';
    slider.draw(offset);
    return { ...state };
  }
  render({});
  let onChange = null, liveOn = false;
  const emit = () => { if (onChange) onChange({ ...state }); };
  const ctrl = icpkgBindRow(slider, { min: -10, max: 10, step: 0.5, get: () => state.offset, set: v => render({ offset: v }), emit });
  return {
    g, getState: () => ({ ...state }), getOffset: () => state.offset, getEff: () => icpkgCoupleEff(state.offset),
    to(next) { return render(typeof next === 'number' ? { offset: next } : (next || {})); },
    live(on = true, cb = null) { liveOn = !!on; onChange = cb; ctrl.enable(liveOn); },
    reset() { return render({ ...initial }); },
    destroy() { ctrl.destroy(); },
  };
}

// ---------- ch14 explorer 2: optical-engine position -> energy staircase ----------
function icpkgCpoState(s, fallback) {
  const f = fallback || { pos: 0, phase: 0 };
  const src = (s && typeof s === 'object') ? s : {};
  return {
    pos: icpkgClamp(src.pos !== undefined ? src.pos : f.pos, 0, 1),
    phase: Number.isFinite(Number(src.phase)) && src.phase !== undefined ? Number(src.phase) : f.phase,
  };
}
function icpkgCpoExplorer(parent, { x = 110, y = 160, w = 980, h = 570, init = {} } = {}) {
  const g = icpkgShell(parent, { x, y, w, h, title: '光引擎搬家：从板边到封装内', note: '能耗锚点 L13 p27 图内值', noteColor: ICPKG_COL.dim });
  // Board top view: ASIC package left, optical engine slides toward/into it.
  mk('rect', { x: 80, y: 150, width: w - 160, height: 200, rx: 14, fill: ICPKG_COL.emc, opacity: 0.14, stroke: ICPKG_COL.emc, 'stroke-width': 2.2 }, g);
  T(g, 'PCB 板面（俯视）', { x: 110, y: 184, size: 16, fill: ICPKG_COL.emc, weight: 700 });
  mk('rect', { x: 130, y: 205, width: 240, height: 110, rx: 10, fill: ICPKG_COL.si, opacity: 0.5, stroke: ICPKG_COL.si, 'stroke-width': 2.6 }, g);
  T(g, '交换 ASIC', { x: 250, y: 256, size: 21, fill: ICPKG_COL.chalk, weight: 700, anchor: 'middle' });
  T(g, '封装基板/中介层', { x: 250, y: 292, size: 16, fill: ICPKG_COL.dim, anchor: 'middle' });
  const link = mk('line', { y1: 260, y2: 260, stroke: ICPKG_COL.bad, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const linkTxt = T(g, '高速电互连', { y: 232, size: 16, fill: ICPKG_COL.bad, weight: 700, anchor: 'middle' });
  const oe = G(g);
  mk('rect', { x: -85, y: -48, width: 170, height: 96, rx: 10, fill: ICPKG_COL.bump, opacity: 0.9, stroke: ICPKG_COL.board, 'stroke-width': 2.2 }, oe);
  T(oe, '光引擎 OE', { x: 0, y: -6, size: 20, fill: ICPKG_COL.board, weight: 700, anchor: 'middle' });
  T(oe, '激光器·调制器·探测器', { x: 0, y: 24, size: 14, fill: ICPKG_COL.board, weight: 600, anchor: 'middle' });
  const fiber = mk('path', { d: '', fill: 'none', stroke: ICPKG_COL.si, 'stroke-width': 5, 'stroke-linecap': 'round' }, g);
  T(g, '光纤出板 →', { x: w - 110, y: 200, size: 16, fill: ICPKG_COL.si, weight: 700, anchor: 'middle' });
  // Energy staircase bars with anchor labels.
  const steps = [[8, '8'], [6, '6'], [3.5, '3–4'], [2.8, '<3']];
  const stepBars = steps.map(([pj, label], i) => {
    const bx = 150 + i * ((w - 300) / 4), bw = (w - 300) / 4 - 36;
    const bh = pj / 8 * 64;
    const bar = mk('rect', { x: bx, y: 452 - bh, width: bw, height: bh, rx: 8, fill: ICPKG_COL.dim, opacity: 0.35 }, g);
    T(g, label, { x: bx + bw / 2, y: 446 - bh, size: 19, fill: ICPKG_COL.chalk, weight: 700, anchor: 'middle' });
    return bar;
  });
  T(g, '能耗 pJ/bit（p27 图内锚点，3–4 一处原图漏写 pJ，本课补正）', { x: w / 2, y: 478, size: 16, fill: ICPKG_COL.dim, anchor: 'middle' });
  const read1 = T(g, '', { x: 70, y: h - 56, size: 19, fill: ICPKG_COL.chalk, weight: 700 });
  const slider = icpkgSliderRow(g, { label: '光引擎位置', y: h - 40, w, lo: 0, hi: 1, labelW: 130, fmt: v => icpkgCpoEnergy(v).label });
  const initial = icpkgCpoState(init, { pos: 0, phase: 0 });
  let state = { ...initial };
  function render(next) {
    state = icpkgCpoState({ ...state, ...(next || {}) }, state);
    const { pos } = state;
    const e = icpkgCpoEnergy(pos);
    const oeX = (w - 190) - pos * (w - 190 - 455);
    put(oe, { x: oeX, y: 260 });
    link.setAttribute('x1', '370'); link.setAttribute('x2', (oeX - 85).toFixed(1));
    link.setAttribute('stroke', pos > 0.78 ? ICPKG_COL.emc : ICPKG_COL.bad);
    put(linkTxt, { x: (370 + oeX - 85) / 2, y: 232, o: oeX - 85 - 370 > 90 ? 1 : 0 });
    fiber.setAttribute('d', `M${(oeX + 85).toFixed(1)} 260 L${w - 60} 260`);
    const active = pos < 0.25 ? 0 : pos < 0.5 ? 1 : pos < 0.78 ? 2 : 3;
    stepBars.forEach((bar, i) => {
      bar.setAttribute('fill', i === active ? ICPKG_COL.emc : ICPKG_COL.dim);
      bar.setAttribute('opacity', i === active ? '0.95' : '0.3');
    });
    read1.textContent = `${e.arch}：${e.label} —— 电互连越短，功耗、延迟、失真一起降（p27）`;
    slider.draw(pos);
    return { ...state };
  }
  render({});
  let onChange = null, liveOn = false;
  const emit = () => { if (onChange) onChange({ ...state }); };
  const ctrl = icpkgBindRow(slider, { min: 0, max: 1, step: 0.02, get: () => state.pos, set: v => render({ pos: v }), emit });
  return {
    g, getState: () => ({ ...state }), getPos: () => state.pos, getEnergy: () => icpkgCpoEnergy(state.pos),
    to(next) { return render(typeof next === 'number' ? { pos: next } : (next || {})); },
    live(on = true, cb = null) { liveOn = !!on; onChange = cb; ctrl.enable(liveOn); },
    reset() { return render({ ...initial }); },
    destroy() { ctrl.destroy(); },
  };
}

// ---------- ch15 explorer 1: pressure membrane, three reference cavities ----------
function icpkgPressureState(s, fallback) {
  const f = fallback || { mode: 'diff', p1: 72, p2: 30 };
  const src = (s && typeof s === 'object') ? s : {};
  return {
    mode: ['diff', 'gauge', 'abs'].includes(src.mode) ? src.mode : f.mode,
    p1: icpkgClamp(src.p1 !== undefined ? src.p1 : f.p1, 0, 100),
    p2: icpkgClamp(src.p2 !== undefined ? src.p2 : f.p2, 0, 100),
  };
}
function icpkgPressureExplorer(parent, { x = 110, y = 160, w = 980, h = 570, init = {} } = {}) {
  const g = icpkgShell(parent, { x, y, w, h, title: '一片膜片，三种参考：压差 / 表压 / 绝对', note: '压力为任意单位示意 · L13 p50', noteColor: ICPKG_COL.bad });
  // Cavity cross-section: membrane bow follows output sign; reference side relabels by mode.
  mk('rect', { x: 120, y: 120, width: 460, height: 260, rx: 14, fill: ICPKG_COL.card, stroke: ICPKG_COL.dim, 'stroke-width': 2.4 }, g);
  const topFill = mk('rect', { x: 132, y: 132, width: 436, height: 104, fill: ICPKG_COL.si, opacity: 0.3 }, g);
  const botFill = mk('rect', { x: 132, y: 268, width: 436, height: 100, fill: ICPKG_COL.cu, opacity: 0.25 }, g);
  const membrane = mk('path', { d: '', fill: 'none', stroke: ICPKG_COL.bump, 'stroke-width': 7, 'stroke-linecap': 'round' }, g);
  const p1Txt = T(g, '', { x: 350, y: 176, size: 21, fill: ICPKG_COL.si, weight: 700, anchor: 'middle' });
  T(g, '压力入口 ↓', { x: 350, y: 108, size: 16, fill: ICPKG_COL.si, weight: 700, anchor: 'middle' });
  const refTxt = T(g, '', { x: 350, y: 330, size: 20, fill: ICPKG_COL.cu, weight: 700, anchor: 'middle' });
  T(g, '硅敏感膜片', { x: 596, y: 258, size: 16, fill: ICPKG_COL.bump, weight: 700 });
  // Output gauge right: signed bar around zero.
  T(g, '输出（符号随压差翻转）', { x: 660, y: 150, size: 17, fill: ICPKG_COL.dim, weight: 700 });
  mk('rect', { x: 660, y: 210, width: w - 730, height: 34, rx: 17, fill: ICPKG_COL.dim, opacity: 0.22 }, g);
  const zeroX = 660 + (w - 730) / 2;
  mk('line', { x1: zeroX, y1: 198, x2: zeroX, y2: 256, stroke: ICPKG_COL.chalk, 'stroke-width': 2.6 }, g);
  T(g, '0', { x: zeroX, y: 282, size: 16, fill: ICPKG_COL.dim, anchor: 'middle' });
  const outBar = mk('rect', { y: 210, height: 34, rx: 17, fill: ICPKG_COL.emc, opacity: 0.92 }, g);
  const outTxt = T(g, '', { x: 660, y: 330, size: 23, fill: ICPKG_COL.chalk, weight: 700 });
  const modeTxt = T(g, '', { x: 660, y: 372, size: 17, fill: ICPKG_COL.dim, weight: 600 });
  const read1 = T(g, '', { x: 70, y: h - 118, size: 19, fill: ICPKG_COL.chalk, weight: 700 });
  const s1 = icpkgSliderRow(g, { label: 'P₁ 测量侧', y: h - 74, w, lo: 0, hi: 100, labelW: 120, color: ICPKG_COL.si, fmt: v => v.toFixed(0) });
  const s2 = icpkgSliderRow(g, { label: 'P₂ 参考侧', y: h - 34, w, lo: 0, hi: 100, labelW: 120, color: ICPKG_COL.cu, fmt: v => v.toFixed(0) });
  const btnRow = icpkgBtnRow(g, [['diff', '压差'], ['gauge', '表压'], ['abs', '绝对']], { x: 660, y: 396, bw: 108, bh: 42 });
  const initial = icpkgPressureState(init, { mode: 'diff', p1: 72, p2: 30 });
  let state = { ...initial };
  function render(next) {
    state = icpkgPressureState({ ...state, ...(next || {}) }, state);
    const { mode, p1, p2 } = state;
    const out = icpkgPressureOut(mode, p1, p2);
    const bow = icpkgClamp(out, -100, 100) * 0.55;
    membrane.setAttribute('d', `M140 252 Q350 ${(252 + bow).toFixed(1)} 560 252`);
    topFill.setAttribute('opacity', (0.12 + p1 / 100 * 0.4).toFixed(2));
    const ref = mode === 'diff' ? p2 : mode === 'gauge' ? 50 : 0;
    botFill.setAttribute('opacity', (0.08 + ref / 100 * 0.4).toFixed(2));
    p1Txt.textContent = `测量侧 P₁ = ${p1.toFixed(0)}`;
    refTxt.textContent = mode === 'diff' ? `参考侧 P₂ = ${p2.toFixed(0)}（另一侧压力）`
      : mode === 'gauge' ? '参考 = 大气压 P₀' : '参考 = 真空腔（≈0）';
    const bw = Math.abs(out) / 100 * ((w - 730) / 2);
    outBar.setAttribute('x', (out >= 0 ? zeroX : zeroX - bw).toFixed(1));
    outBar.setAttribute('width', Math.max(4, bw).toFixed(1));
    outBar.setAttribute('fill', out >= 0 ? ICPKG_COL.emc : ICPKG_COL.bad);
    outTxt.textContent = `输出 ${out >= 0 ? '+' : ''}${out.toFixed(0)}（任意单位）`;
    modeTxt.textContent = mode === 'diff' ? '压差型：测两侧之差 P₁−P₂'
      : mode === 'gauge' ? '表压型：以大气为参考 P₁−P₀' : '绝对型：以真空腔为参考 P₁−0';
    read1.textContent = out > 2 ? '膜片向下弯：测量侧占上风，输出为正'
      : out < -2 ? '膜片向上弯：参考侧占上风，输出翻负——符号就是方向'
      : '两侧接近平衡：膜片近乎平直，输出近零';
    s1.draw(p1); s2.draw(p2);
    btnRow.mark(mode);
    return { ...state };
  }
  render({});
  let onChange = null, liveOn = false;
  const emit = () => { if (onChange) onChange({ ...state }); };
  const c1 = icpkgBindRow(s1, { min: 0, max: 100, step: 1, get: () => state.p1, set: v => render({ p1: v }), emit });
  const c2 = icpkgBindRow(s2, { min: 0, max: 100, step: 1, get: () => state.p2, set: v => render({ p2: v }), emit });
  const unbind = btnRow.bind(() => liveOn, k => { render({ mode: k }); emit(); });
  return {
    g, getState: () => ({ ...state }), getOut: () => icpkgPressureOut(state.mode, state.p1, state.p2),
    to(next) { return render(typeof next === 'number' ? { p1: next } : (next || {})); },
    live(on = true, cb = null) { liveOn = !!on; onChange = cb; c1.enable(liveOn); c2.enable(liveOn); btnRow.setLive(liveOn); },
    reset() { return render({ ...initial }); },
    destroy() { c1.destroy(); c2.destroy(); unbind(); },
  };
}

// ---------- ch15 explorer 2: comb-capacitor accelerometer ----------
function icpkgCombState(s, fallback) {
  const f = fallback || { accel: 0.6, phase: 0 };
  const src = (s && typeof s === 'object') ? s : {};
  return {
    accel: icpkgClamp(src.accel !== undefined ? src.accel : f.accel, -1, 1),
    phase: Number.isFinite(Number(src.phase)) && src.phase !== undefined ? Number(src.phase) : f.phase,
  };
}
function icpkgCombExplorer(parent, { x = 110, y = 160, w = 980, h = 570, init = {} } = {}) {
  const g = icpkgShell(parent, { x, y, w, h, title: '梳齿电容加速度计：质量块一动，电容就变', note: '电容条为定性示意 · L13 p51', noteColor: ICPKG_COL.bad });
  // Fixed comb fingers top/bottom; moving mass with fingers slides horizontally.
  const fixedTop = [], fixedBot = [];
  for (let i = 0; i < 7; i++) {
    fixedTop.push(mk('rect', { x: 150 + i * 92, y: 120, width: 22, height: 120, fill: ICPKG_COL.dim, opacity: 0.75 }, g));
    fixedBot.push(mk('rect', { x: 196 + i * 92, y: 300, width: 22, height: 120, fill: ICPKG_COL.dim, opacity: 0.75 }, g));
  }
  T(g, '固定电极梳齿', { x: 120, y: 108, size: 16, fill: ICPKG_COL.dim, weight: 700 });
  const mass = G(g);
  mk('rect', { x: -230, y: -26, width: 460, height: 52, rx: 10, fill: ICPKG_COL.si, opacity: 0.6, stroke: ICPKG_COL.si, 'stroke-width': 2.4 }, mass);
  T(mass, '惯性质量块（可动梳齿）', { x: 0, y: 7, size: 18, fill: ICPKG_COL.chalk, weight: 700, anchor: 'middle' });
  for (let i = 0; i < 6; i++) {
    mk('rect', { x: -196 + i * 92, y: -118, width: 22, height: 92, fill: ICPKG_COL.bump, opacity: 0.92 }, mass);
    mk('rect', { x: -150 + i * 92, y: 26, width: 22, height: 92, fill: ICPKG_COL.bump, opacity: 0.92 }, mass);
  }
  const arrow = mk('path', { d: '', fill: 'none', stroke: ICPKG_COL.bad, 'stroke-width': 5, 'stroke-linecap': 'round' }, g);
  const arrowTxt = T(g, '加速度', { y: 470, size: 17, fill: ICPKG_COL.bad, weight: 700, anchor: 'middle' });
  const capDefs = [['左电容', 'left', ICPKG_COL.si], ['右电容', 'right', ICPKG_COL.cu]];
  const capBars = capDefs.map(([label, key, col], i) => {
    const by = 500 + i * 0; // single row pair drawn below via x split instead
    void by;
    const bx = 120 + i * ((w - 240) / 2);
    T(g, label, { x: bx, y: 492, size: 16, fill: ICPKG_COL.dim, weight: 700 });
    mk('rect', { x: bx + 86, y: 478, width: (w - 240) / 2 - 110, height: 18, rx: 9, fill: ICPKG_COL.dim, opacity: 0.22 }, g);
    const fill = mk('rect', { x: bx + 86, y: 478, height: 18, rx: 9, fill: col, opacity: 0.92 }, g);
    return { key, fill, maxW: (w - 240) / 2 - 110 };
  });
  const read1 = T(g, '', { x: 70, y: h - 56, size: 19, fill: ICPKG_COL.chalk, weight: 700 });
  const slider = icpkgSliderRow(g, { label: '加速度', y: h - 40, w, lo: -1, hi: 1, labelW: 110, fmt: v => `${v > 0 ? '+' : ''}${v.toFixed(1)}（示意）` });
  const initial = icpkgCombState(init, { accel: 0.6, phase: 0 });
  let state = { ...initial };
  function render(next) {
    state = icpkgCombState({ ...state, ...(next || {}) }, state);
    const { accel } = state;
    const cap = icpkgCombCap(accel);
    put(mass, { x: w / 2 + accel * 44, y: 270 });
    const ax = w / 2, dir = accel >= 0 ? 1 : -1, alen = Math.abs(accel) * 150;
    arrow.setAttribute('d', alen < 8 ? '' : `M${ax} 448 L${(ax + dir * alen).toFixed(1)} 448 M${(ax + dir * (alen - 16)).toFixed(1)} 436 L${(ax + dir * alen).toFixed(1)} 448 L${(ax + dir * (alen - 16)).toFixed(1)} 460`);
    put(arrowTxt, { x: ax + dir * Math.max(40, alen / 2), y: 476, o: alen < 8 ? 0 : 1 });
    capBars.forEach(b => b.fill.setAttribute('width', Math.max(8, cap[b.key] * b.maxW).toFixed(1)));
    read1.textContent = Math.abs(accel) < 0.08 ? '静止：两侧重叠相等，差分电容为零'
      : `质量块相对位移 → 一侧间距/重叠变、另一侧反着变，差分读出加速度（p51）`;
    slider.draw(accel);
    return { ...state };
  }
  render({});
  let onChange = null, liveOn = false;
  const emit = () => { if (onChange) onChange({ ...state }); };
  const ctrl = icpkgBindRow(slider, { min: -1, max: 1, step: 0.05, get: () => state.accel, set: v => render({ accel: v }), emit });
  return {
    g, getState: () => ({ ...state }), getAccel: () => state.accel, getCap: () => icpkgCombCap(state.accel),
    to(next) { return render(typeof next === 'number' ? { accel: next } : (next || {})); },
    live(on = true, cb = null) { liveOn = !!on; onChange = cb; ctrl.enable(liveOn); },
    reset() { return render({ ...initial }); },
    destroy() { ctrl.destroy(); },
  };
}

// ---------- ch16 explorer 1: MEMS package material picker ----------
function icpkgMemsPickState(s, fallback) {
  const f = fallback || { herm: 0.4, light: 0.1, cost: 0.5 };
  const src = (s && typeof s === 'object') ? s : {};
  return {
    herm: icpkgClamp(src.herm !== undefined ? src.herm : f.herm, 0, 1),
    light: icpkgClamp(src.light !== undefined ? src.light : f.light, 0, 1),
    cost: icpkgClamp(src.cost !== undefined ? src.cost : f.cost, 0, 1),
  };
}
function icpkgMemsPickExplorer(parent, { x = 110, y = 160, w = 980, h = 570, init = {} } = {}) {
  const g = icpkgShell(parent, { x, y, w, h, title: '选型决策器：玻璃 / 金属 TO / 塑料', note: '定性规则源 L13 p73、p81–p84', noteColor: ICPKG_COL.dim });
  // Three package cross-sections; recommended one lights up.
  const mats = [
    ['glass', '玻璃封装', '气密·透明·惰性', ICPKG_COL.si],
    ['metal', '金属 TO 封装', '气密·屏蔽·散热', ICPKG_COL.cu],
    ['plastic', '塑料封装', '成本最低·不完全密封', ICPKG_COL.emc],
  ];
  const cards = mats.map(([key, name, note, col], i) => {
    const cx = 80 + i * ((w - 160) / 3), cw = (w - 160) / 3 - 24;
    const bg = mk('rect', { x: cx, y: 92, width: cw, height: 216, rx: 14, fill: col, opacity: 0.1, stroke: col, 'stroke-width': 2 }, g);
    // Mini cross-section: cap dome + die + leads.
    mk('path', { d: `M${cx + 40} 240 L${cx + 40} 176 Q${cx + cw / 2} 128 ${cx + cw - 40} 176 L${cx + cw - 40} 240`, fill: 'none', stroke: col, 'stroke-width': 5 }, g);
    mk('rect', { x: cx + cw / 2 - 52, y: 214, width: 104, height: 26, rx: 5, fill: ICPKG_COL.si, opacity: 0.65 }, g);
    T(g, 'MEMS', { x: cx + cw / 2, y: 232, size: 14, fill: ICPKG_COL.board, weight: 700, anchor: 'middle' });
    mk('line', { x1: cx + 24, y1: 256, x2: cx + cw - 24, y2: 256, stroke: ICPKG_COL.substrate, 'stroke-width': 8, 'stroke-linecap': 'round' }, g);
    if (key === 'glass') icpkgArrow(g, cx + cw / 2, 134, cx + cw / 2, 196, { color: ICPKG_COL.bump, width: 3.4, head: 11 });
    if (key === 'metal') for (let k = 0; k < 4; k++) mk('line', { x1: cx + 52 + k * ((cw - 104) / 3), y1: 256, x2: cx + 52 + k * ((cw - 104) / 3), y2: 288, stroke: ICPKG_COL.cu, 'stroke-width': 5, 'stroke-linecap': 'round' }, g);
    T(g, name, { x: cx + cw / 2, y: 330, size: 20, fill: col, weight: 700, anchor: 'middle' });
    T(g, note, { x: cx + cw / 2, y: 360, size: 15, fill: ICPKG_COL.dim, anchor: 'middle' });
    const badge = T(g, '★ 推荐', { x: cx + cw / 2, y: 118, size: 18, fill: ICPKG_COL.bump, weight: 700, anchor: 'middle' });
    return { key, bg, badge };
  });
  const read1 = T(g, '', { x: 70, y: 404, size: 19, fill: ICPKG_COL.chalk, weight: 700 });
  const sHerm = icpkgSliderRow(g, { label: '气密要求', y: h - 118, w, lo: 0, hi: 1, labelW: 120, color: ICPKG_COL.cu, fmt: v => v > 0.66 ? '高' : v > 0.33 ? '中' : '低' });
  const sLight = icpkgSliderRow(g, { label: '透光需求', y: h - 78, w, lo: 0, hi: 1, labelW: 120, color: ICPKG_COL.bump, fmt: v => v > 0.66 ? '必须透光' : v > 0.33 ? '最好透光' : '不需要' });
  const sCost = icpkgSliderRow(g, { label: '成本敏感', y: h - 38, w, lo: 0, hi: 1, labelW: 120, color: ICPKG_COL.emc, fmt: v => v > 0.66 ? '很敏感' : v > 0.33 ? '一般' : '不敏感' });
  const initial = icpkgMemsPickState(init, { herm: 0.4, light: 0.1, cost: 0.5 });
  let state = { ...initial };
  function render(next) {
    state = icpkgMemsPickState({ ...state, ...(next || {}) }, state);
    const pick = icpkgMemsPick(state.herm, state.light, state.cost);
    cards.forEach(c => {
      const on = c.key === pick.mat;
      c.bg.setAttribute('opacity', on ? '0.3' : '0.07');
      c.bg.setAttribute('stroke-width', on ? '4' : '1.6');
      put(c.badge, { o: on ? 1 : 0 });
    });
    read1.textContent = `推荐 ${pick.name}：${pick.why}`;
    sHerm.draw(state.herm); sLight.draw(state.light); sCost.draw(state.cost);
    return { ...state };
  }
  render({});
  let onChange = null, liveOn = false;
  const emit = () => { if (onChange) onChange({ ...state }); };
  const ctrls = [
    icpkgBindRow(sHerm, { min: 0, max: 1, step: 0.05, get: () => state.herm, set: v => render({ herm: v }), emit }),
    icpkgBindRow(sLight, { min: 0, max: 1, step: 0.05, get: () => state.light, set: v => render({ light: v }), emit }),
    icpkgBindRow(sCost, { min: 0, max: 1, step: 0.05, get: () => state.cost, set: v => render({ cost: v }), emit }),
  ];
  return {
    g, getState: () => ({ ...state }), getPick: () => icpkgMemsPick(state.herm, state.light, state.cost),
    to(next) { return render(next || {}); },
    live(on = true, cb = null) { liveOn = !!on; onChange = cb; ctrls.forEach(c => c.enable(liveOn)); },
    reset() { return render({ ...initial }); },
    destroy() { ctrls.forEach(c => c.destroy()); },
  };
}

// ---------- ch16 explorer 2: shock absorption vs signal transmission ----------
function icpkgShockState(s, fallback) {
  const f = fallback || { soft: 0.9, phase: 0 };
  const src = (s && typeof s === 'object') ? s : {};
  return {
    soft: icpkgClamp(src.soft !== undefined ? src.soft : f.soft, 0, 1),
    phase: Number.isFinite(Number(src.phase)) && src.phase !== undefined ? Number(src.phase) : f.phase,
  };
}
function icpkgShockExplorer(parent, { x = 110, y = 160, w = 980, h = 570, init = {} } = {}) {
  const g = icpkgShell(parent, { x, y, w, h, title: '气囊加速度计的矛盾：不能太软', note: '两条指数为定性示意 · L13 p70', noteColor: ICPKG_COL.bad });
  // Car body block -> package cushion (thickness follows soft) -> sensor die; shock wave in.
  mk('rect', { x: 110, y: 300, width: 200, height: 130, rx: 12, fill: ICPKG_COL.substrate, opacity: 0.85 }, g);
  T(g, '车身', { x: 210, y: 372, size: 20, fill: ICPKG_COL.chalk, weight: 700, anchor: 'middle' });
  const cushion = mk('rect', { y: 322, height: 86, rx: 12, fill: ICPKG_COL.emc, opacity: 0.55, stroke: ICPKG_COL.emc, 'stroke-width': 2.4 }, g);
  const cushionTxt = T(g, '塑封/缓冲层', { y: 308, size: 16, fill: ICPKG_COL.emc, weight: 700, anchor: 'middle' });
  const die = mk('rect', { y: 330, width: 170, height: 70, rx: 10, fill: ICPKG_COL.si, opacity: 0.6, stroke: ICPKG_COL.si, 'stroke-width': 2.6 }, g);
  const dieTxt = T(g, '加速度计', { y: 373, size: 19, fill: ICPKG_COL.chalk, weight: 700, anchor: 'middle' });
  const shock = mk('path', { d: '', fill: 'none', stroke: ICPKG_COL.bad, 'stroke-width': 4, 'stroke-linecap': 'round' }, g);
  T(g, '碰撞冲击 →', { x: 210, y: 272, size: 17, fill: ICPKG_COL.bad, weight: 700, anchor: 'middle' });
  const felt = mk('path', { d: '', fill: 'none', stroke: ICPKG_COL.bump, 'stroke-width': 4, 'stroke-linecap': 'round' }, g);
  const feltTxt = T(g, '传感器感受到的', { y: 272, size: 17, fill: ICPKG_COL.bump, weight: 700, anchor: 'middle' });
  const barDefs = [['吸振耗能', 'absorb', ICPKG_COL.emc], ['力信号传递', 'transmit', ICPKG_COL.bump]];
  const bars = barDefs.map(([label, key, col], i) => {
    const bx = 110 + i * ((w - 220) / 2);
    T(g, label, { x: bx, y: 492, size: 16, fill: ICPKG_COL.dim, weight: 700 });
    mk('rect', { x: bx + 116, y: 478, width: (w - 220) / 2 - 140, height: 18, rx: 9, fill: ICPKG_COL.dim, opacity: 0.22 }, g);
    const fill = mk('rect', { x: bx + 116, y: 478, height: 18, rx: 9, fill: col, opacity: 0.92 }, g);
    return { key, fill, maxW: (w - 220) / 2 - 140 };
  });
  const read1 = T(g, '', { x: 70, y: h - 56, size: 19, fill: ICPKG_COL.chalk, weight: 700 });
  const slider = icpkgSliderRow(g, { label: '缓冲软硬', y: h - 40, w, lo: 0, hi: 1, labelW: 120, fmt: v => v > 0.75 ? '很软' : v > 0.3 ? '适中' : '很硬' });
  const initial = icpkgShockState(init, { soft: 0.9, phase: 0 });
  let state = { ...initial };
  function wavePath(x0, x1, yMid, amp, phase) {
    let d = '';
    for (let i = 0; i <= 40; i++) {
      const xx = x0 + (x1 - x0) * i / 40;
      const yy = yMid - amp * Math.sin(i / 40 * Math.PI * 3 + phase) * Math.sin(i / 40 * Math.PI);
      d += (i ? ' L' : 'M') + xx.toFixed(1) + ' ' + yy.toFixed(1);
    }
    return d;
  }
  function render(next) {
    state = icpkgShockState({ ...state, ...(next || {}) }, state);
    const { soft, phase } = state;
    const idx = icpkgShockIndex(soft);
    const cw = 36 + soft * 150;
    cushion.setAttribute('x', '310'); cushion.setAttribute('width', cw.toFixed(1));
    put(cushionTxt, { x: 310 + cw / 2, y: 308 });
    const dieX = 310 + cw + 14;
    die.setAttribute('x', dieX.toFixed(1));
    put(dieTxt, { x: dieX + 85, y: 373 });
    shock.setAttribute('d', wavePath(120, 300, 150, 52, phase * 2));
    felt.setAttribute('d', wavePath(dieX, dieX + 170, 150, 52 * idx.transmit, phase * 2));
    put(feltTxt, { x: dieX + 85, y: 272 });
    bars.forEach(b => b.fill.setAttribute('width', Math.max(8, idx[b.key] * b.maxW).toFixed(1)));
    read1.textContent = idx.verdict === 'soft' ? '太软：冲击被吃掉大半，气囊该弹时传感器却「没感觉」——不能过度吸收（p70）'
      : idx.verdict === 'hard' ? '太硬：力传得真，但冲击直达芯片，器件本身先受伤'
      : '适中：塑封吸振耗能，又保留足够力传递给惯性测量（p70）';
    read1.setAttribute('fill', idx.verdict === 'balanced' ? ICPKG_COL.emc : ICPKG_COL.bad);
    slider.draw(soft);
    return { ...state };
  }
  render({});
  let onChange = null, liveOn = false;
  const emit = () => { if (onChange) onChange({ ...state }); };
  const ctrl = icpkgBindRow(slider, { min: 0, max: 1, step: 0.02, get: () => state.soft, set: v => render({ soft: v }), emit });
  return {
    g, getState: () => ({ ...state }), getSoft: () => state.soft, getIndex: () => icpkgShockIndex(state.soft),
    to(next) { return render(typeof next === 'number' ? { soft: next } : (next || {})); },
    live(on = true, cb = null) { liveOn = !!on; onChange = cb; ctrl.enable(liveOn); },
    reset() { return render({ ...initial }); },
    destroy() { ctrl.destroy(); },
  };
}
