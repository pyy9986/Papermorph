// Shared interactive components for 《固体物理基础》. Loaded right after engine.js (+ mathjax.js).
// All globals are prefixed SS_ / ss* to avoid clashing with engine globals.
// Component contract (aligned with icfab.js): deterministic .to(state) for scripted animation,
// .live(on, cb) for pointer/keyboard interaction, .reset() restores the initial state exactly.
'use strict';

const SS_COL = {
  warm: '#f4a48c',    // heavy atom / heat / warm accent
  beam: '#86c9e8',    // light atom / electron / cold accent
  light: '#f3c95c',   // highlight / marker
  good: '#8fd6b0',    // acoustic branch / correct / optimal
  bad: '#e88686',     // forbidden gap / defect / warning
  purp: '#bba8ee',    // optical branch / dielectric helper
  si: '#6d847c',      // lattice substrate grey-green
  dim: '#b5c4be',     // axes / guides / captions
  chalk: '#f2efe6',   // primary ink
  card: '#243530',    // card background
  board: '#1d2b27',   // blackboard
};

function ssClamp(v, lo, hi) {
  const n = Number(v);
  if (!Number.isFinite(n)) return lo;
  return Math.max(lo, Math.min(hi, n));
}

// Tween duration that never runs past the beat end D.
function ssDur(t0, want, D) {
  return Math.max(0.35, Math.min(want, (D || 10) - t0 - 0.15));
}

function ssPtsToD(pts, px, py) {
  return pts.map(([a, b], i) => `${i ? 'L' : 'M'}${px(a).toFixed(1)} ${py(b).toFixed(1)}`).join(' ');
}

function ssArrow(parent, x1, y1, x2, y2, { color = SS_COL.light, width = 2.6, head = 10, dash = '' } = {}) {
  const ang = Math.atan2(y2 - y1, x2 - x1);
  const hx = x2 - head * Math.cos(ang), hy = y2 - head * Math.sin(ang);
  const px = -Math.sin(ang) * head * 0.45, py = Math.cos(ang) * head * 0.45;
  const d = `M${x1} ${y1} L${x2} ${y2} M${hx + px} ${hy + py} L${x2} ${y2} L${hx - px} ${hy - py}`;
  return mk('path', { d, stroke: color, 'stroke-width': width, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', ...(dash ? { 'stroke-dasharray': dash } : {}) }, parent);
}

// Pointer x -> track fraction. The hit rect spans [trackX - pad, trackX + trackW + pad] in SVG
// units, so its client rect is (trackW + 2*pad) wide; subtract the left pad before dividing by
// trackW. (Bug fixed 2026-12-22: mapping over the whole card left frac stuck at ~0.23 at the
// left end, so sliders could not be dragged to min.)
function ssKnobFrac(clientX, rectLeft, rectWidth, trackW, pad = 16) {
  if (!rectWidth || !trackW) return 0;
  const svgX = ((clientX - rectLeft) / rectWidth) * (trackW + 2 * pad);
  return ssClamp((svgX - pad) / trackW, 0, 1);
}

// Horizontal slider knob binding: works in deterministic .to() and live pointer/keyboard mode.
// Values are always clamped into [min, max] and quantized to step before setVal sees them.
// pad = horizontal padding of the hit rect beyond each track end, in SVG units.
function ssBindKnob(hitEl, { min, max, step = 0.05, getVal, setVal, trackX, trackW, pad = 16, onUpdate }) {
  let active = false;
  let pointerId = null;
  const quant = v => {
    const q = Math.round(ssClamp(v, min, max) / step) * step;
    return ssClamp(Math.round(q * 1000) / 1000, min, max);
  };
  const fromClientX = clientX => {
    const rect = hitEl.getBoundingClientRect();
    if (!rect.width) return getVal();
    const frac = ssKnobFrac(clientX, rect.left, rect.width, trackW, pad);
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

// ---------- pure physics: one-dimensional diatomic chain ----------
// Conventions (course symbol table): light mass m, heavy mass M >= m, neighbour spacing a,
// cell length 2a, spring constant beta. Normalised units beta = m = 1, so omega is in
// units of sqrt(beta/m) and qa in [0, pi/2] spans the first Brillouin zone.
//   omega_±^2 = beta (m+M)/(mM) [ 1 ± sqrt(1 - 4mM/(m+M)^2 sin^2(qa)) ]
// ratio = M/m in [1, 4]. branch: 'acoustic' (minus) or 'optical' (plus).
function ssChainOmega(qa, ratio, branch) {
  const q = ssClamp(qa, 0, Math.PI / 2);
  const r = ssClamp(ratio, 1, 4);
  const s = Math.sin(q);
  const disc = Math.max(0, 1 - (4 * r / ((1 + r) * (1 + r))) * s * s);
  const base = (1 + r) / r;
  const w2 = base * (1 + (branch === 'optical' ? 1 : -1) * Math.sqrt(disc));
  return Math.sqrt(Math.max(0, w2));
}

// Amplitude ratio A/B (light/heavy) from (2 beta - m omega^2) A = 2 beta cos(qa) B.
// Returns a finite number, or Infinity at the optical zone edge (heavy atom at rest, B = 0).
function ssChainAmpRatio(qa, ratio, branch) {
  const q = ssClamp(qa, 0, Math.PI / 2);
  const w = ssChainOmega(q, ratio, branch);
  const den = 2 - w * w;
  if (Math.abs(den) < 1e-9) return Infinity;
  return (2 * Math.cos(q)) / den;
}

// Frequency gap (optical bottom - acoustic top at the zone edge); zero when M = m.
function ssChainGap(ratio) {
  const r = ssClamp(ratio, 1, 4);
  return Math.sqrt(2) - Math.sqrt(2 / r);
}

// Clamp/validate a ssChainLab state object; unknown keys are dropped, bad values fall back.
function ssChainState(s, fallback) {
  const f = fallback || { u: 0.35, ratio: 2.5, branch: 'acoustic', phase: 0 };
  const src = (s && typeof s === 'object') ? s : {};
  return {
    u: ssClamp(src.u !== undefined ? src.u : f.u, 0, 1),           // u = qa / (pi/2)
    ratio: ssClamp(src.ratio !== undefined ? src.ratio : f.ratio, 1, 4),
    branch: (src.branch === 'optical' || src.branch === 'acoustic') ? src.branch : f.branch,
    phase: Number.isFinite(Number(src.phase)) && src.phase !== undefined ? Number(src.phase) : f.phase,
  };
}

// ---------- ch13 component: diatomic chain + two-branch dispersion, linked ----------
// Top strip: 7 cells of alternating light (blue, m) / heavy (orange, M) atoms on springs,
// displaced longitudinally by the selected mode. Bottom left: omega_-(q) / omega_+(q) with the
// frequency gap shaded and markers at the current q. Right: readouts + branch switch.
// Two sliders: u = qa/(pi/2) in [0,1] and mass ratio M/m in [1,4].
function ssChainLab(parent, { x = 340, y = 150, w = 920, h = 545, init = {} } = {}) {
  const g = G(parent, { x, y });
  mk('rect', { x: 0, y: 0, width: w, height: h, rx: 16, fill: SS_COL.card, stroke: SS_COL.dim, 'stroke-width': 2, 'stroke-opacity': 0.55 }, g);
  T(g, '一维双原子链 · 格波与色散', { x: 30, y: 42, size: 23, fill: SS_COL.chalk, weight: 700 });
  const badgeBg = mk('rect', { x: w - 196, y: 18, width: 166, height: 36, rx: 18, fill: SS_COL.good, opacity: 0.2 }, g);
  const badgeTxt = T(g, '声学支 ω₋', { x: w - 113, y: 43, size: 18, fill: SS_COL.good, weight: 700, anchor: 'middle' });

  // --- chain strip geometry ---
  const cells = 7;
  const chainY = 118;
  const x0 = 78, x1 = w - 78;
  const spacing = (x1 - x0) / (cells * 2 - 1);   // neighbour spacing a in px
  const ampPx = Math.min(26, spacing * 0.42);
  // equilibrium ticks
  for (let i = 0; i < cells * 2; i++) {
    mk('line', { x1: x0 + i * spacing, y1: chainY + 30, x2: x0 + i * spacing, y2: chainY + 40, stroke: SS_COL.dim, 'stroke-opacity': 0.5, 'stroke-width': 2 }, g);
  }
  T(g, '平衡位置', { x: x1, y: chainY + 62, size: 15, fill: SS_COL.dim, anchor: 'end' });
  const springEls = [];
  for (let i = 0; i < cells * 2 - 1; i++) {
    springEls.push(mk('path', { d: '', stroke: SS_COL.dim, 'stroke-width': 2.4, fill: 'none', 'stroke-linejoin': 'round' }, g));
  }
  const atomEls = [];
  for (let i = 0; i < cells * 2; i++) {
    const light = i % 2 === 0;
    atomEls.push(mk('circle', {
      cx: x0 + i * spacing, cy: chainY, r: light ? 13 : 18,
      fill: light ? SS_COL.beam : SS_COL.warm, 'fill-opacity': 0.9,
      stroke: SS_COL.board, 'stroke-width': 2.5,
    }, g));
  }
  T(g, 'm', { x: x0, y: chainY - 34, size: 19, fill: SS_COL.beam, weight: 700, anchor: 'middle' });
  T(g, 'M', { x: x0 + spacing, y: chainY - 40, size: 19, fill: SS_COL.warm, weight: 700, anchor: 'middle' });
  // cell bracket over the first cell
  const brY = chainY + 52;
  mk('path', { d: `M${x0} ${brY} V${brY + 8} H${x0 + 2 * spacing} V${brY}`, stroke: SS_COL.light, 'stroke-width': 2.2, fill: 'none' }, g);
  T(g, '原胞 2a', { x: x0 + spacing, y: brY + 30, size: 16, fill: SS_COL.light, weight: 600, anchor: 'middle' });

  // --- dispersion plot geometry ---
  const plot = { x: 78, y: 248, w: 400, h: 168 };
  const wMax = 1.78;
  const px = u => plot.x + u * plot.w;
  const py = om => plot.y + plot.h - (om / wMax) * plot.h;
  const gapBand = mk('rect', { x: plot.x, y: 0, width: plot.w, height: 0, fill: SS_COL.bad, opacity: 0.14 }, g);
  const gapTxt = T(g, '频率禁带', { x: plot.x + plot.w - 8, y: 0, size: 16, fill: SS_COL.bad, weight: 700, anchor: 'end' });
  mk('path', { d: `M${plot.x} ${plot.y} V${plot.y + plot.h} H${plot.x + plot.w}`, stroke: SS_COL.chalk, 'stroke-width': 2.4, fill: 'none' }, g);
  const acPath = mk('path', { d: '', stroke: SS_COL.good, 'stroke-width': 3.4, fill: 'none', 'stroke-linecap': 'round' }, g);
  const opPath = mk('path', { d: '', stroke: SS_COL.purp, 'stroke-width': 3.4, fill: 'none', 'stroke-linecap': 'round' }, g);
  const acDot = mk('circle', { r: 7, fill: SS_COL.good, stroke: SS_COL.board, 'stroke-width': 2.5 }, g);
  const opDot = mk('circle', { r: 7, fill: SS_COL.purp, stroke: SS_COL.board, 'stroke-width': 2.5 }, g);
  const qGuide = mk('line', { y1: plot.y, y2: plot.y + plot.h, stroke: SS_COL.light, 'stroke-width': 1.8, 'stroke-dasharray': '5 5', opacity: 0.75 }, g);
  T(g, 'ω', { x: plot.x - 26, y: plot.y + 8, size: 21, fill: SS_COL.chalk, weight: 700, anchor: 'middle' });
  T(g, '0', { x: plot.x, y: plot.y + plot.h + 26, size: 16, fill: SS_COL.dim, anchor: 'middle' });
  T(g, 'π/2a', { x: plot.x + plot.w, y: plot.y + plot.h + 26, size: 16, fill: SS_COL.dim, anchor: 'middle' });
  T(g, 'q', { x: plot.x + plot.w + 22, y: plot.y + plot.h + 6, size: 19, fill: SS_COL.chalk, weight: 700 });
  T(g, '声学支', { x: plot.x + 52, y: plot.y + plot.h - 34, size: 17, fill: SS_COL.good, weight: 700 });
  T(g, '光学支', { x: plot.x + 52, y: plot.y + 30, size: 17, fill: SS_COL.purp, weight: 700 });

  // --- readouts + branch switch (right of the plot) ---
  const rx = 540;
  const read1 = T(g, '', { x: rx, y: 292, size: 20, fill: SS_COL.chalk, weight: 600 });
  const read2 = T(g, '', { x: rx, y: 330, size: 20, fill: SS_COL.chalk, weight: 600 });
  const read3 = T(g, '', { x: rx, y: 368, size: 20, fill: SS_COL.chalk, weight: 600 });
  const read4 = T(g, '', { x: rx, y: 406, size: 18, fill: SS_COL.dim, weight: 600 });
  const btns = {};
  [['acoustic', '声学支', SS_COL.good], ['optical', '光学支', SS_COL.purp]].forEach(([key, label, col], i) => {
    const bx = rx + i * 168, by = 248;
    const bg = mk('rect', { x: bx, y: by - 30, width: 150, height: 44, rx: 22, fill: col, opacity: 0.16, stroke: col, 'stroke-width': 2 }, g);
    const tx = T(g, label, { x: bx + 75, y: by, size: 19, fill: col, weight: 700, anchor: 'middle' });
    const hit = mk('rect', { x: bx, y: by - 30, width: 150, height: 44, rx: 22, fill: 'transparent', class: 'ss-knob-hit' }, g);
    btns[key] = { bg, tx, hit, col };
  });

  // --- sliders ---
  function makeSlider(label, sy, lo, hi, fmt) {
    T(g, label, { x: 78, y: sy + 6, size: 17, fill: SS_COL.dim, weight: 600 });
    const trackX = 232, trackW = w - 232 - 150;
    mk('line', { x1: trackX, y1: sy, x2: trackX + trackW, y2: sy, stroke: SS_COL.dim, 'stroke-opacity': 0.35, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
    const fill = mk('line', { x1: trackX, y1: sy, x2: trackX, y2: sy, stroke: SS_COL.light, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
    const knob = mk('circle', { cx: trackX, cy: sy, r: 12, fill: SS_COL.light, stroke: SS_COL.board, 'stroke-width': 3 }, g);
    const val = T(g, '', { x: trackX + trackW + 22, y: sy + 6, size: 18, fill: SS_COL.chalk, weight: 700 });
    const hit = mk('rect', { x: trackX - 16, y: sy - 24, width: trackW + 32, height: 48, fill: 'transparent', class: 'ss-knob-hit' }, g);
    hit.setAttribute('role', 'slider');
    hit.setAttribute('aria-label', label);
    return {
      hit,
      draw(v) {
        const frac = (ssClamp(v, lo, hi) - lo) / (hi - lo);
        const kx = trackX + frac * trackW;
        knob.setAttribute('cx', kx.toFixed(1));
        fill.setAttribute('x2', kx.toFixed(1));
        val.textContent = fmt(v);
        hit.setAttribute('aria-valuenow', String(Math.round(frac * 100)));
      },
      trackX, trackW,
    };
  }
  const qSlider = makeSlider('波矢 q', h - 84, 0, 1, v => `qa = ${(v * Math.PI / 2).toFixed(2)}`);
  const rSlider = makeSlider('质量比 M/m', h - 40, 1, 4, v => v.toFixed(2));

  const initial = ssChainState(init, { u: 0.35, ratio: 2.5, branch: 'acoustic', phase: 0 });
  let state = { ...initial };
  let curveKey = '';

  function render(next) {
    state = ssChainState({ ...state, ...(next || {}) }, state);
    const { u, ratio, branch, phase } = state;
    const qa = u * Math.PI / 2;
    const omA = ssChainOmega(qa, ratio, 'acoustic');
    const omO = ssChainOmega(qa, ratio, 'optical');
    const om = branch === 'optical' ? omO : omA;
    const ratioAB = ssChainAmpRatio(qa, ratio, branch);

    // chain displacement: u_i = Re[ amp_i * exp(i (q x_i - phase)) ], normalised to max |amp| = 1
    let ampLight = ratioAB, ampHeavy = 1;
    if (!Number.isFinite(ampLight)) { ampLight = 1; ampHeavy = 0; }
    const norm = Math.max(Math.abs(ampLight), Math.abs(ampHeavy), 1e-9);
    ampLight /= norm; ampHeavy /= norm;
    const xs = [];
    for (let i = 0; i < cells * 2; i++) {
      const amp = i % 2 === 0 ? ampLight : ampHeavy;
      const disp = ampPx * amp * Math.cos(qa * i - phase);
      const cx = x0 + i * spacing + disp;
      xs.push(cx);
      atomEls[i].setAttribute('cx', cx.toFixed(1));
      if (i % 2 === 1) atomEls[i].setAttribute('r', (13 * Math.sqrt(ratio)).toFixed(1));
    }
    for (let i = 0; i < springEls.length; i++) {
      const a = xs[i], b = xs[i + 1], seg = 6, pts = [];
      for (let sIdx = 0; sIdx <= seg; sIdx++) {
        const fx = a + (b - a) * (sIdx / seg);
        const fy = chainY + (sIdx === 0 || sIdx === seg ? 0 : (sIdx % 2 ? -7 : 7));
        pts.push(`${sIdx ? 'L' : 'M'}${fx.toFixed(1)} ${fy}`);
      }
      springEls[i].setAttribute('d', pts.join(' '));
    }

    // dispersion curves only depend on ratio: redraw when it changes, never per phase frame
    const key = ratio.toFixed(3);
    if (key !== curveKey) {
      curveKey = key;
      const ptsA = [], ptsO = [];
      for (let i = 0; i <= 60; i++) {
        const uu = i / 60, q = uu * Math.PI / 2;
        ptsA.push([uu, ssChainOmega(q, ratio, 'acoustic')]);
        ptsO.push([uu, ssChainOmega(q, ratio, 'optical')]);
      }
      acPath.setAttribute('d', ssPtsToD(ptsA, px, py));
      opPath.setAttribute('d', ssPtsToD(ptsO, px, py));
      const gapLo = Math.sqrt(2 / ratio), gapHi = Math.sqrt(2);
      gapBand.setAttribute('y', py(gapHi).toFixed(1));
      gapBand.setAttribute('height', Math.max(0, py(gapLo) - py(gapHi)).toFixed(1));
      gapBand.setAttribute('opacity', ratio > 1.02 ? '0.14' : '0');
      gapTxt.setAttribute('y', (py((gapLo + gapHi) / 2) + 6).toFixed(1));
      gapTxt.setAttribute('opacity', ratio > 1.02 ? '1' : '0');
    }
    qGuide.setAttribute('x1', px(u).toFixed(1));
    qGuide.setAttribute('x2', px(u).toFixed(1));
    acDot.setAttribute('cx', px(u).toFixed(1)); acDot.setAttribute('cy', py(omA).toFixed(1));
    opDot.setAttribute('cx', px(u).toFixed(1)); opDot.setAttribute('cy', py(omO).toFixed(1));
    acDot.setAttribute('r', branch === 'acoustic' ? '9' : '6');
    opDot.setAttribute('r', branch === 'optical' ? '9' : '6');
    acPath.setAttribute('stroke-opacity', branch === 'acoustic' ? '1' : '0.45');
    opPath.setAttribute('stroke-opacity', branch === 'optical' ? '1' : '0.45');

    const col = branch === 'optical' ? SS_COL.purp : SS_COL.good;
    badgeBg.setAttribute('fill', col);
    badgeTxt.setAttribute('fill', col);
    badgeTxt.textContent = branch === 'optical' ? '光学支 ω₊' : '声学支 ω₋';
    for (const k of ['acoustic', 'optical']) {
      btns[k].bg.setAttribute('opacity', k === branch ? '0.34' : '0.1');
      btns[k].bg.setAttribute('stroke-width', k === branch ? '3' : '1.6');
    }
    const abTxt = Number.isFinite(ratioAB) ? ratioAB.toFixed(2) : '∞（B = 0）';
    read1.textContent = `ω₋ = ${omA.toFixed(3)} √(β/m)`;
    read2.textContent = `ω₊ = ${omO.toFixed(3)} √(β/m)`;
    read3.textContent = `振幅比 A/B = ${abTxt}`;
    read4.textContent = ratio > 1.02
      ? `禁带宽 Δω = ${ssChainGap(ratio).toFixed(3)} √(β/m)`
      : 'M = m：禁带闭合，两支拼回单原子曲线';
    qSlider.draw(u);
    rSlider.draw(ratio);
    return { ...state };
  }
  render({});

  let onChange = null;
  let liveOn = false;
  const emit = () => { if (onChange) onChange({ ...state }); };
  const qCtrl = ssBindKnob(qSlider.hit, {
    min: 0, max: 1, step: 0.02,
    getVal: () => state.u,
    setVal: v => render({ u: v }),
    trackX: qSlider.trackX, trackW: qSlider.trackW,
    onUpdate: emit,
  });
  const rCtrl = ssBindKnob(rSlider.hit, {
    min: 1, max: 4, step: 0.05,
    getVal: () => state.ratio,
    setVal: v => render({ ratio: v }),
    trackX: rSlider.trackX, trackW: rSlider.trackW,
    onUpdate: emit,
  });
  const btnHandlers = {};
  for (const k of ['acoustic', 'optical']) {
    btnHandlers[k] = e => {
      if (!liveOn) return;
      render({ branch: k });
      emit();
      e.preventDefault();
    };
    btns[k].hit.addEventListener('pointerdown', btnHandlers[k]);
  }

  return {
    g,
    getState: () => ({ ...state }),
    getRatio: () => state.ratio,
    to(next) { return render(next || {}); },
    live(on = true, cb = null) {
      liveOn = !!on;
      onChange = cb;
      qCtrl.enable(liveOn);
      rCtrl.enable(liveOn);
      for (const k of ['acoustic', 'optical']) btns[k].hit.classList.toggle('live', liveOn);
    },
    reset() { curveKey = ''; return render({ ...initial }); },
    destroy() {
      qCtrl.destroy(); rCtrl.destroy();
      for (const k of ['acoustic', 'optical']) btns[k].hit.removeEventListener('pointerdown', btnHandlers[k]);
    },
  };
}

// Shared quiz task wrapper for interactive components (Papermorph quiz build(body, api) contract).
function ssSliderTask(fig, { getVal, step = 0.05, min = 0, max = 1, format, predicate, why, hintMsg, answerVal, hint }) {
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

// ---------- shared slider row for Unit 1 components ----------
function ssSliderRow(g, { label, y, w, lo, hi, fmt, color = SS_COL.light }) {
  T(g, label, { x: 78, y: y + 6, size: 17, fill: SS_COL.dim, weight: 600 });
  const trackX = 248, trackW = w - 248 - 168;
  mk('line', { x1: trackX, y1: y, x2: trackX + trackW, y2: y, stroke: SS_COL.dim, 'stroke-opacity': 0.35, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const fill = mk('line', { x1: trackX, y1: y, x2: trackX, y2: y, stroke: color, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
  const knob = mk('circle', { cx: trackX, cy: y, r: 12, fill: color, stroke: SS_COL.board, 'stroke-width': 3 }, g);
  const val = T(g, '', { x: trackX + trackW + 22, y: y + 6, size: 18, fill: SS_COL.chalk, weight: 700 });
  const hit = mk('rect', { x: trackX - 16, y: y - 24, width: trackW + 32, height: 48, fill: 'transparent', class: 'ss-knob-hit' }, g);
  hit.setAttribute('role', 'slider');
  hit.setAttribute('aria-label', label);
  return {
    hit, trackX, trackW, pad: 16,
    draw(v) {
      const frac = (ssClamp(v, lo, hi) - lo) / (hi - lo);
      const kx = trackX + frac * trackW;
      knob.setAttribute('cx', kx.toFixed(1));
      fill.setAttribute('x2', kx.toFixed(1));
      val.textContent = fmt(v);
      hit.setAttribute('aria-valuenow', String(Math.round(frac * 100)));
    },
  };
}
function ssCardShell(parent, { x, y, w, h, title }) {
  const g = G(parent, { x, y });
  mk('rect', { x: 0, y: 0, width: w, height: h, rx: 16, fill: SS_COL.card, stroke: SS_COL.dim, 'stroke-width': 2, 'stroke-opacity': 0.55 }, g);
  T(g, title, { x: 30, y: 42, size: 23, fill: SS_COL.chalk, weight: 700 });
  return g;
}

// ---------- ch01 component: photoelectric effect bench ----------
// nu = frequency in units of the threshold nu_t (work function Phi = 1 unit), inten = light
// intensity 0..1 (photon flux), phase drives photon/electron motion. Kmax = max(0, nu - 1).
function ssPhotoK(nu) { return Math.max(0, ssClamp(nu, 0.4, 2) - 1); }
function ssPhotoState(s, fallback) {
  const f = fallback || { nu: 0.8, inten: 0.6, phase: 0 };
  const src = (s && typeof s === 'object') ? s : {};
  return {
    nu: ssClamp(src.nu !== undefined ? src.nu : f.nu, 0.4, 2),
    inten: ssClamp(src.inten !== undefined ? src.inten : f.inten, 0, 1),
    phase: Number.isFinite(Number(src.phase)) && src.phase !== undefined ? Number(src.phase) : f.phase,
  };
}
function ssPhotoelectric(parent, { x = 340, y = 150, w = 920, h = 545, init = {} } = {}) {
  const g = ssCardShell(parent, { x, y, w, h, title: '光电效应实验台' });
  const badgeBg = mk('rect', { x: w - 226, y: 18, width: 196, height: 36, rx: 18, fill: SS_COL.bad, opacity: 0.2 }, g);
  const badgeTxt = T(g, 'ν < νt：无光电子', { x: w - 128, y: 43, size: 17, fill: SS_COL.bad, weight: 700, anchor: 'middle' });
  // metal plate (right) and vacuum chamber
  const plateX = w - 250, plateY = 120, plateH = 270;
  mk('rect', { x: plateX, y: plateY, width: 54, height: plateH, rx: 8, fill: SS_COL.si, stroke: SS_COL.chalk, 'stroke-width': 2 }, g);
  T(g, '金属', { x: plateX + 27, y: plateY + plateH + 30, size: 17, fill: SS_COL.dim, anchor: 'middle' });
  T(g, '光源', { x: 92, y: plateY - 18, size: 17, fill: SS_COL.light, weight: 700, anchor: 'middle' });
  const photons = [], electrons = [];
  for (let i = 0; i < 10; i++) {
    photons.push(mk('path', { d: '', stroke: SS_COL.light, 'stroke-width': 3, fill: 'none', 'stroke-linecap': 'round' }, g));
    electrons.push(mk('circle', { r: 9, fill: SS_COL.beam, stroke: SS_COL.board, 'stroke-width': 2 }, g));
  }
  const read1 = T(g, '', { x: 78, y: h - 128, size: 20, fill: SS_COL.chalk, weight: 600 });
  const nuSlider = ssSliderRow(g, { label: '频率 ν/νt', y: h - 84, w, lo: 0.4, hi: 2, fmt: v => v.toFixed(2) });
  const iSlider = ssSliderRow(g, { label: '光强 I', y: h - 40, w, lo: 0, hi: 1, fmt: v => `${Math.round(v * 100)}%`, color: SS_COL.warm });
  // threshold tick on the frequency track
  const tFrac = (1 - 0.4) / 1.6;
  const tx = nuSlider.trackX + tFrac * nuSlider.trackW;
  mk('line', { x1: tx, y1: h - 100, x2: tx, y2: h - 68, stroke: SS_COL.bad, 'stroke-width': 3 }, g);
  T(g, 'νt', { x: tx, y: h - 108, size: 16, fill: SS_COL.bad, weight: 700, anchor: 'middle' });

  const initial = ssPhotoState(init);
  let state = { ...initial };
  function render(next) {
    state = ssPhotoState({ ...state, ...(next || {}) }, state);
    const { nu, inten, phase } = state;
    const kMax = ssPhotoK(nu);
    const nPhoton = Math.round(2 + inten * 8);
    const nElectron = kMax > 0 ? Math.round(1 + inten * 9) : 0;
    for (let i = 0; i < photons.length; i++) {
      const on = i < nPhoton;
      photons[i].setAttribute('opacity', on ? '0.95' : '0');
      if (!on) continue;
      const lane = plateY + 30 + (i % 5) * 52;
      const travel = ((phase * 0.14 + i * 0.23) % 1);
      const px0 = 110 + travel * (plateX - 150);
      const wig = 7 * Math.sin((px0 - 110) * 0.09 * nu);
      photons[i].setAttribute('d', `M${px0.toFixed(1)} ${(lane + wig).toFixed(1)} l34 0 M${(px0 + 34).toFixed(1)} ${(lane + wig).toFixed(1)} l-10 -7 M${(px0 + 34).toFixed(1)} ${(lane + wig).toFixed(1)} l-10 7`);
    }
    for (let i = 0; i < electrons.length; i++) {
      const on = i < nElectron;
      electrons[i].setAttribute('opacity', on ? '1' : '0');
      if (!on) continue;
      const lane = plateY + 36 + (i % 5) * 52;
      const speed = 0.05 + kMax * 0.16;
      const travel = ((phase * speed + i * 0.31) % 1);
      electrons[i].setAttribute('cx', (plateX - 16 - travel * 300).toFixed(1));
      electrons[i].setAttribute('cy', (lane - travel * 46).toFixed(1));
    }
    const col = kMax > 0 ? SS_COL.good : SS_COL.bad;
    badgeBg.setAttribute('fill', col);
    badgeTxt.setAttribute('fill', col);
    badgeTxt.textContent = kMax > 0 ? 'ν > νt：电子逸出' : 'ν < νt：无光电子';
    read1.textContent = kMax > 0
      ? `Kmax = hν − Φ = ${kMax.toFixed(2)} Φ（只随频率）· 电子数 ∝ 光强`
      : '光子能量 hν < Φ：再强的光也打不出电子';
    nuSlider.draw(nu);
    iSlider.draw(inten);
    return { ...state };
  }
  render({});
  let onChange = null;
  const emit = () => { if (onChange) onChange({ ...state }); };
  const nuCtrl = ssBindKnob(nuSlider.hit, { min: 0.4, max: 2, step: 0.02, getVal: () => state.nu, setVal: v => render({ nu: v }), trackX: nuSlider.trackX, trackW: nuSlider.trackW, pad: 16, onUpdate: emit });
  const iCtrl = ssBindKnob(iSlider.hit, { min: 0, max: 1, step: 0.05, getVal: () => state.inten, setVal: v => render({ inten: v }), trackX: iSlider.trackX, trackW: iSlider.trackW, pad: 16, onUpdate: emit });
  return {
    g, getState: () => ({ ...state }), getNu: () => state.nu,
    to(next) { return render(next || {}); },
    live(on = true, cb = null) { onChange = cb; nuCtrl.enable(!!on); iCtrl.enable(!!on); },
    reset() { return render({ ...initial }); },
    destroy() { nuCtrl.destroy(); iCtrl.destroy(); },
  };
}

// ---------- ch02 component: electron double-slit accumulation ----------
// count = electrons landed (0..600, deterministic seeded sample), detector = which-way on/off.
function ssSlitIntensity(u, detector) {
  const x = ssClamp(u, 0, 1) * 2 - 1;
  const envelope = Math.exp(-2.6 * x * x);
  return detector ? envelope : envelope * Math.pow(Math.cos(4.2 * Math.PI * x), 2);
}
function ssSlitState(s, fallback) {
  const f = fallback || { count: 0, detector: false };
  const src = (s && typeof s === 'object') ? s : {};
  return {
    count: Math.round(ssClamp(src.count !== undefined ? src.count : f.count, 0, 600)),
    detector: src.detector !== undefined ? !!src.detector : f.detector,
  };
}
function ssDoubleSlit(parent, { x = 340, y = 150, w = 920, h = 545, init = {} } = {}) {
  const g = ssCardShell(parent, { x, y, w, h, title: '电子双缝：逐个发射，条纹自现' });
  // source, barrier with two slits, screen
  mk('circle', { cx: 92, cy: 255, r: 16, fill: SS_COL.light, stroke: SS_COL.board, 'stroke-width': 2.5 }, g);
  T(g, '电子源', { x: 92, y: 300, size: 16, fill: SS_COL.dim, anchor: 'middle' });
  const bx = 300;
  mk('rect', { x: bx, y: 100, width: 16, height: 118, fill: SS_COL.si }, g);
  mk('rect', { x: bx, y: 246, width: 16, height: 42, fill: SS_COL.si }, g);
  mk('rect', { x: bx, y: 316, width: 16, height: 118, fill: SS_COL.si }, g);
  T(g, '双缝', { x: bx + 8, y: 474, size: 16, fill: SS_COL.dim, anchor: 'middle' });
  const screenX = w - 210;
  mk('rect', { x: screenX, y: 100, width: 14, height: 334, rx: 6, fill: SS_COL.card, stroke: SS_COL.chalk, 'stroke-width': 2 }, g);
  T(g, '屏', { x: screenX + 7, y: 474, size: 16, fill: SS_COL.dim, anchor: 'middle' });
  // probability curve beside the screen (rotated: intensity vs height)
  const curve = mk('path', { d: '', stroke: SS_COL.good, 'stroke-width': 3, fill: 'none' }, g);
  const detLamp = mk('circle', { cx: bx + 8, cy: 82, r: 11, fill: SS_COL.bad, opacity: 0.25, stroke: SS_COL.board, 'stroke-width': 2 }, g);
  const detTxt = T(g, '缝口探测器：关', { x: bx + 30, y: 88, size: 17, fill: SS_COL.dim, weight: 600 });
  // deterministic samples for both modes (seeded LCG + rejection on intensity)
  function samples(detector) {
    let seed = detector ? 987654321 : 123456789;
    const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
    const out = [];
    while (out.length < 600) {
      const u = rnd();
      if (rnd() < ssSlitIntensity(u, detector)) out.push(u);
    }
    return out;
  }
  const sampleSets = { off: samples(false), on: samples(true) };
  const dots = [];
  for (let i = 0; i < 600; i++) dots.push(mk('circle', { r: 3.2, fill: SS_COL.beam, opacity: 0 }, g));
  const read1 = T(g, '', { x: 78, y: h - 128, size: 20, fill: SS_COL.chalk, weight: 600 });
  const cSlider = ssSliderRow(g, { label: '已发射电子', y: h - 84, w, lo: 0, hi: 600, fmt: v => `${Math.round(v)} 个` });
  const dSlider = ssSliderRow(g, { label: '探测器 0/1', y: h - 40, w, lo: 0, hi: 1, fmt: v => (v >= 0.5 ? '开' : '关'), color: SS_COL.bad });

  const initial = ssSlitState(init);
  let state = { ...initial };
  let shownKey = '';
  function render(next) {
    state = ssSlitState({ ...state, ...(next || {}) }, state);
    const { count, detector } = state;
    const key = `${count}|${detector}`;
    if (key !== shownKey) {
      shownKey = key;
      const set = detector ? sampleSets.on : sampleSets.off;
      for (let i = 0; i < dots.length; i++) {
        if (i < count) {
          const u = set[i];
          dots[i].setAttribute('cx', (screenX - 14 - ((i * 37) % 60)).toFixed(1));
          dots[i].setAttribute('cy', (108 + u * 318).toFixed(1));
          dots[i].setAttribute('opacity', '0.85');
        } else dots[i].setAttribute('opacity', '0');
      }
      const pts = [];
      for (let i = 0; i <= 80; i++) {
        const u = i / 80;
        pts.push([screenX + 30 + ssSlitIntensity(u, detector) * 120, 108 + u * 318]);
      }
      curve.setAttribute('d', ssPtsToD(pts, a => a, b => b));
      curve.setAttribute('stroke', detector ? SS_COL.bad : SS_COL.good);
    }
    detLamp.setAttribute('opacity', detector ? '1' : '0.25');
    detTxt.textContent = detector ? '缝口探测器：开（问清路径）' : '缝口探测器：关';
    detTxt.setAttribute('fill', detector ? SS_COL.bad : SS_COL.dim);
    read1.textContent = detector
      ? '知道走了哪条缝 → 干涉项消失，只剩单缝包络'
      : (count < 60 ? '点还很少：看不出规律' : '点攒多了：明暗条纹 = |Ψ₁+Ψ₂|²');
    cSlider.draw(count);
    dSlider.draw(detector ? 1 : 0);
    return { ...state };
  }
  render({});
  let onChange = null;
  const emit = () => { if (onChange) onChange({ ...state }); };
  const cCtrl = ssBindKnob(cSlider.hit, { min: 0, max: 600, step: 10, getVal: () => state.count, setVal: v => render({ count: v }), trackX: cSlider.trackX, trackW: cSlider.trackW, pad: 16, onUpdate: emit });
  const dCtrl = ssBindKnob(dSlider.hit, { min: 0, max: 1, step: 1, getVal: () => (state.detector ? 1 : 0), setVal: v => render({ detector: v >= 0.5 }), trackX: dSlider.trackX, trackW: dSlider.trackW, pad: 16, onUpdate: emit });
  return {
    g, getState: () => ({ ...state }), getCount: () => state.count,
    to(next) { return render(next || {}); },
    live(on = true, cb = null) { onChange = cb; cCtrl.enable(!!on); dCtrl.enable(!!on); },
    reset() { shownKey = ''; return render({ ...initial }); },
    destroy() { cCtrl.destroy(); dCtrl.destroy(); },
  };
}

// ---------- ch02/ch04 component: wavefunction canvas (plane / well / oscillator) ----------
function ssHermite(n, x) {
  if (n === 0) return 1;
  if (n === 1) return 2 * x;
  let h0 = 1, h1 = 2 * x;
  for (let k = 2; k <= n; k++) { const h = 2 * x * h1 - 2 * (k - 1) * h0; h0 = h1; h1 = h; }
  return h1;
}
function ssOscPsi(n, xi) {
  const nn = Math.round(ssClamp(n, 0, 12));
  let fact = 1;
  for (let k = 2; k <= nn; k++) fact *= k;
  const norm = 1 / Math.sqrt(Math.pow(2, nn) * fact * Math.sqrt(Math.PI));
  return norm * Math.exp(-xi * xi / 2) * ssHermite(nn, xi);
}
function ssWaveState(s, fallback) {
  const f = fallback || { mode: 'plane', n: 1, k: 1.4, phase: 0 };
  const src = (s && typeof s === 'object') ? s : {};
  return {
    mode: ['plane', 'well', 'osc'].includes(src.mode) ? src.mode : f.mode,
    n: Math.round(ssClamp(src.n !== undefined ? src.n : f.n, 0, 12)),
    k: ssClamp(src.k !== undefined ? src.k : f.k, 0.5, 3),
    phase: Number.isFinite(Number(src.phase)) && src.phase !== undefined ? Number(src.phase) : f.phase,
  };
}
function ssWaveCanvas(parent, { x = 340, y = 150, w = 920, h = 545, init = {} } = {}) {
  const g = ssCardShell(parent, { x, y, w, h, title: '波函数画布' });
  const plot = { x: 92, y: 92, w: w - 184, h: 300 };
  const midY = plot.y + plot.h / 2;
  mk('line', { x1: plot.x, y1: midY, x2: plot.x + plot.w, y2: midY, stroke: SS_COL.dim, 'stroke-opacity': 0.5, 'stroke-width': 1.8 }, g);
  const potPath = mk('path', { d: '', stroke: SS_COL.warm, 'stroke-width': 3, fill: 'none', opacity: 0 }, g);
  const psiPath = mk('path', { d: '', stroke: SS_COL.beam, 'stroke-width': 3.6, fill: 'none', 'stroke-linecap': 'round' }, g);
  const probPath = mk('path', { d: '', stroke: SS_COL.good, 'stroke-width': 3, fill: 'none', opacity: 0.9 }, g);
  const levelLine = mk('line', { stroke: SS_COL.light, 'stroke-width': 2.4, 'stroke-dasharray': '7 5', opacity: 0 }, g);
  T(g, 'ψ（蓝）', { x: plot.x + 6, y: plot.y + 24, size: 17, fill: SS_COL.beam, weight: 700 });
  T(g, '|ψ|²（绿）', { x: plot.x + 110, y: plot.y + 24, size: 17, fill: SS_COL.good, weight: 700 });
  const read1 = T(g, '', { x: 78, y: h - 128, size: 20, fill: SS_COL.chalk, weight: 600 });
  const nSlider = ssSliderRow(g, { label: '量子数 n', y: h - 84, w, lo: 0, hi: 12, fmt: v => `${Math.round(v)}` });
  const kSlider = ssSliderRow(g, { label: '波矢 k', y: h - 40, w, lo: 0.5, hi: 3, fmt: v => v.toFixed(2), color: SS_COL.purp });

  const initial = ssWaveState(init);
  let state = { ...initial };
  function render(next) {
    state = ssWaveState({ ...state, ...(next || {}) }, state);
    const { mode, n, k, phase } = state;
    const ptsPsi = [], ptsProb = [];
    const N = 160;
    let read = '';
    if (mode === 'plane') {
      potPath.setAttribute('opacity', '0');
      levelLine.setAttribute('opacity', '0');
      for (let i = 0; i <= N; i++) {
        const u = i / N, px = plot.x + u * plot.w;
        const re = Math.cos(k * 6.28 * u - phase);
        ptsPsi.push([px, midY - re * 92]);
        ptsProb.push([px, midY + 108]);
      }
      read = `平面波：Re Ψ 振荡传播，|Ψ|² 处处相等（k = ${k.toFixed(2)}）`;
    } else if (mode === 'well') {
      const nn = Math.max(1, n);
      const x0 = plot.x + 70, x1 = plot.x + plot.w - 70;
      potPath.setAttribute('opacity', '1');
      potPath.setAttribute('d', `M${plot.x} ${plot.y + 26} H${x0} V${plot.y + plot.h - 8} H${x1} V${plot.y + 26} H${plot.x + plot.w}`);
      const eFrac = Math.min(1, (nn * nn) / 64);
      const eY = plot.y + plot.h - 8 - eFrac * (plot.h - 60);
      levelLine.setAttribute('opacity', '1');
      levelLine.setAttribute('x1', x0); levelLine.setAttribute('x2', x1);
      levelLine.setAttribute('y1', eY); levelLine.setAttribute('y2', eY);
      for (let i = 0; i <= N; i++) {
        const u = i / N, px = plot.x + u * plot.w;
        const inWell = px >= x0 && px <= x1;
        const uu = inWell ? (px - x0) / (x1 - x0) : 0;
        const psi = inWell ? Math.sin(nn * Math.PI * uu) * Math.cos(phase) : 0;
        const prob = inWell ? Math.pow(Math.sin(nn * Math.PI * uu), 2) : 0;
        ptsPsi.push([px, eY - psi * 74]);
        ptsProb.push([px, plot.y + plot.h - 8 - prob * 64]);
      }
      read = `无限深势阱 n = ${nn}：E ∝ n² = ${nn * nn}，节点 ${nn - 1} 个，概率峰 ${nn} 个`;
    } else {
      const nn = n;
      potPath.setAttribute('opacity', '1');
      const potPts = [];
      for (let i = 0; i <= N; i++) {
        const xi = -4.2 + (i / N) * 8.4;
        potPts.push([plot.x + (i / N) * plot.w, plot.y + plot.h - 8 - Math.min(1, (xi * xi) / 17.6) * (plot.h - 40)]);
      }
      potPath.setAttribute('d', ssPtsToD(potPts, a => a, b => b));
      const eFrac = Math.min(1, (nn + 0.5) / 12.5);
      const eY = plot.y + plot.h - 8 - eFrac * (plot.h - 40);
      levelLine.setAttribute('opacity', '1');
      levelLine.setAttribute('x1', plot.x + 30); levelLine.setAttribute('x2', plot.x + plot.w - 30);
      levelLine.setAttribute('y1', eY); levelLine.setAttribute('y2', eY);
      let maxPsi = 1e-9;
      const raw = [];
      for (let i = 0; i <= N; i++) {
        const xi = -4.2 + (i / N) * 8.4;
        const v = ssOscPsi(nn, xi);
        raw.push(v);
        maxPsi = Math.max(maxPsi, Math.abs(v));
      }
      for (let i = 0; i <= N; i++) {
        const px = plot.x + (i / N) * plot.w;
        const psi = (raw[i] / maxPsi) * Math.cos(phase);
        const prob = Math.pow(raw[i] / maxPsi, 2);
        ptsPsi.push([px, eY - psi * 66]);
        ptsProb.push([px, plot.y + plot.h - 8 - prob * 58]);
      }
      read = `谐振子 n = ${nn}：E = (n+½)ħω = ${(nn + 0.5).toFixed(1)} ħω，节点 ${nn} 个，转折点外有尾巴`;
    }
    psiPath.setAttribute('d', ssPtsToD(ptsPsi, a => a, b => b));
    probPath.setAttribute('d', ssPtsToD(ptsProb, a => a, b => b));
    read1.textContent = read;
    nSlider.draw(n);
    kSlider.draw(k);
    return { ...state };
  }
  render({});
  let onChange = null;
  const emit = () => { if (onChange) onChange({ ...state }); };
  const nCtrl = ssBindKnob(nSlider.hit, { min: 0, max: 12, step: 1, getVal: () => state.n, setVal: v => render({ n: v }), trackX: nSlider.trackX, trackW: nSlider.trackW, pad: 16, onUpdate: emit });
  const kCtrl = ssBindKnob(kSlider.hit, { min: 0.5, max: 3, step: 0.05, getVal: () => state.k, setVal: v => render({ k: v }), trackX: kSlider.trackX, trackW: kSlider.trackW, pad: 16, onUpdate: emit });
  return {
    g, getState: () => ({ ...state }), getN: () => state.n,
    to(next) { return render(next || {}); },
    live(on = true, cb = null) { onChange = cb; nCtrl.enable(!!on); kCtrl.enable(!!on); },
    reset() { return render({ ...initial }); },
    destroy() { nCtrl.destroy(); kCtrl.destroy(); },
  };
}

// ---------- ch03 component: tunnelling lab ----------
// E, U0 in eV, barrier width a in nm. Exact square-barrier transmission with
// k = 5.123*sqrt(E) nm^-1, kappa = 5.123*sqrt(U0-E) nm^-1 (electron).
function ssTunnelT(E, U0, a) {
  const e = ssClamp(E, 1, 60), u0 = ssClamp(U0, e + 0.5, 80), wdt = ssClamp(a, 0.02, 2);
  const k = 5.123 * Math.sqrt(e), kap = 5.123 * Math.sqrt(u0 - e);
  const sh = Math.sinh(kap * wdt);
  const den = 4 * k * k * kap * kap + Math.pow(k * k + kap * kap, 2) * sh * sh;
  return ssClamp((4 * k * k * kap * kap) / den, 0, 1);
}
function ssTunnelState(s, fallback) {
  const f = fallback || { a: 0.6, E: 30, phase: 0 };
  const src = (s && typeof s === 'object') ? s : {};
  return {
    a: ssClamp(src.a !== undefined ? src.a : f.a, 0.05, 1.2),
    E: ssClamp(src.E !== undefined ? src.E : f.E, 10, 38),
    phase: Number.isFinite(Number(src.phase)) && src.phase !== undefined ? Number(src.phase) : f.phase,
  };
}
function ssTunnelingLab(parent, { x = 340, y = 150, w = 920, h = 545, init = {} } = {}) {
  const g = ssCardShell(parent, { x, y, w, h, title: '势垒贯穿：三区波函数' });
  const U0 = 40;
  const plot = { x: 92, y: 96, w: w - 184, h: 296 };
  const baseY = plot.y + plot.h - 30;
  const barrier = mk('rect', { y: plot.y + 30, height: plot.h - 60, fill: SS_COL.bad, opacity: 0.16, stroke: SS_COL.bad, 'stroke-width': 2 }, g);
  const barrierTxt = T(g, '势垒 U₀ = 40 eV', { y: plot.y + 18, size: 17, fill: SS_COL.bad, weight: 700, anchor: 'middle' });
  const eLine = mk('line', { x1: plot.x, x2: plot.x + plot.w, stroke: SS_COL.light, 'stroke-width': 2.4, 'stroke-dasharray': '7 5' }, g);
  const eTxt = T(g, '', { x: plot.x + 4, size: 17, fill: SS_COL.light, weight: 700 });
  const wave = mk('path', { d: '', stroke: SS_COL.beam, 'stroke-width': 3.6, fill: 'none', 'stroke-linecap': 'round' }, g);
  T(g, 'I 区：入射+反射', { x: plot.x + 90, y: baseY + 34, size: 16, fill: SS_COL.dim, anchor: 'middle' });
  T(g, 'III 区：透射', { x: plot.x + plot.w - 90, y: baseY + 34, size: 16, fill: SS_COL.dim, anchor: 'middle' });
  const read1 = T(g, '', { x: 78, y: h - 128, size: 20, fill: SS_COL.chalk, weight: 600 });
  const aSlider = ssSliderRow(g, { label: '势垒宽度 a', y: h - 84, w, lo: 0.05, hi: 1.2, fmt: v => `${v.toFixed(2)} nm` });
  const eSlider = ssSliderRow(g, { label: '电子能量 E', y: h - 40, w, lo: 10, hi: 38, fmt: v => `${Math.round(v)} eV`, color: SS_COL.purp });

  const initial = ssTunnelState(init);
  let state = { ...initial };
  function render(next) {
    state = ssTunnelState({ ...state, ...(next || {}) }, state);
    const { a, E, phase } = state;
    const Tcoef = ssTunnelT(E, U0, a);
    const bw = 40 + a * 190;
    const bx = plot.x + plot.w / 2 - bw / 2;
    barrier.setAttribute('x', bx.toFixed(1));
    barrier.setAttribute('width', bw.toFixed(1));
    barrierTxt.setAttribute('x', (bx + bw / 2).toFixed(1));
    const eY = baseY - (E / U0) * (plot.h - 90);
    eLine.setAttribute('y1', eY.toFixed(1));
    eLine.setAttribute('y2', eY.toFixed(1));
    eTxt.setAttribute('y', (eY - 10).toFixed(1));
    eTxt.textContent = `E = ${Math.round(E)} eV`;
    const k = 5.123 * Math.sqrt(E), kap = 5.123 * Math.sqrt(U0 - E);
    const ampT = Math.sqrt(Tcoef);
    const pts = [];
    const N = 220, ampPx = 62;
    for (let i = 0; i <= N; i++) {
      const px = plot.x + (i / N) * plot.w;
      let psi;
      if (px < bx) {
        const xx = (px - bx) / 95;
        psi = Math.cos(k * xx * 0.32 - phase) + 0.45 * Math.cos(k * xx * 0.32 + phase);
        psi /= 1.45;
      } else if (px <= bx + bw) {
        const xx = (px - bx) / bw;
        psi = Math.exp(-kap * a * xx) * Math.cos(phase * 0.0) * 0.92 + ampT * Math.exp(-kap * a * (1 - xx)) * 0.4;
      } else {
        const xx = (px - bx - bw) / 95;
        psi = ampT * Math.cos(k * xx * 0.32 - phase);
      }
      pts.push([px, eY - ssClamp(psi, -1.15, 1.15) * ampPx]);
    }
    wave.setAttribute('d', ssPtsToD(pts, p => p, q => q));
    const tTxt = Tcoef >= 0.01 ? `${(Tcoef * 100).toFixed(1)}%` : Tcoef.toExponential(1);
    read1.textContent = `透射系数 T = ${tTxt}（a = ${a.toFixed(2)} nm，E = ${Math.round(E)} eV，U₀ = 40 eV）`;
    aSlider.draw(a);
    eSlider.draw(E);
    return { ...state };
  }
  render({});
  let onChange = null;
  const emit = () => { if (onChange) onChange({ ...state }); };
  const aCtrl = ssBindKnob(aSlider.hit, { min: 0.05, max: 1.2, step: 0.01, getVal: () => state.a, setVal: v => render({ a: v }), trackX: aSlider.trackX, trackW: aSlider.trackW, pad: 16, onUpdate: emit });
  const eCtrl = ssBindKnob(eSlider.hit, { min: 10, max: 38, step: 1, getVal: () => state.E, setVal: v => render({ E: v }), trackX: eSlider.trackX, trackW: eSlider.trackW, pad: 16, onUpdate: emit });
  return {
    g, getState: () => ({ ...state }), getA: () => state.a,
    to(next) { return render(next || {}); },
    live(on = true, cb = null) { onChange = cb; aCtrl.enable(!!on); eCtrl.enable(!!on); },
    reset() { return render({ ...initial }); },
    destroy() { aCtrl.destroy(); eCtrl.destroy(); },
  };
}

// ---------- ch05 component: orbital explorer + Pauli seating ----------
// orb: 0 = s, 1 = p, 2 = d (angular polar plot + radial probability).
// fill: electrons seated into 1s/2s/2p seats in Pauli order (0..8).
function ssOrbitalW(orb, theta) {
  const c = Math.cos(theta);
  if (orb === 0) return 1;
  if (orb === 1) return c * c;
  const v = 3 * c * c - 1;
  return (v * v) / 4;
}
function ssRadialP(orb, r) {
  const x = Math.max(0, r);
  if (orb === 0) return 4 * x * x * Math.exp(-2 * x);
  if (orb === 1) return (x * x * x * x * Math.exp(-x)) / 24;
  return Math.pow(x, 6) * Math.exp(-2 * x / 3) / 720;
}
function ssOrbitalState(s, fallback) {
  const f = fallback || { orb: 0, fill: 2 };
  const src = (s && typeof s === 'object') ? s : {};
  return {
    orb: Math.round(ssClamp(src.orb !== undefined ? src.orb : f.orb, 0, 2)),
    fill: Math.round(ssClamp(src.fill !== undefined ? src.fill : f.fill, 0, 8)),
  };
}
function ssOrbitalExplorer(parent, { x = 340, y = 150, w = 920, h = 545, init = {} } = {}) {
  const g = ssCardShell(parent, { x, y, w, h, title: '轨道探索器：角分布 + 径向概率 + 泡利入座' });
  const names = ['s 轨道（l=0）', 'p 轨道（l=1）', 'd 轨道（l=2）'];
  const cols = [SS_COL.beam, SS_COL.good, SS_COL.purp];
  // polar plot (left)
  const pc = { x: 240, y: 252 };
  mk('line', { x1: pc.x - 150, y1: pc.y, x2: pc.x + 150, y2: pc.y, stroke: SS_COL.dim, 'stroke-opacity': 0.45, 'stroke-width': 1.6 }, g);
  mk('line', { x1: pc.x, y1: pc.y - 150, x2: pc.x, y2: pc.y + 150, stroke: SS_COL.dim, 'stroke-opacity': 0.45, 'stroke-width': 1.6 }, g);
  const polar = mk('path', { d: '', fill: SS_COL.beam, 'fill-opacity': 0.3, stroke: SS_COL.beam, 'stroke-width': 3.4 }, g);
  mk('circle', { cx: pc.x, cy: pc.y, r: 7, fill: SS_COL.light }, g);
  T(g, '角分布 W(θ)', { x: pc.x, y: pc.y + 182, size: 17, fill: SS_COL.dim, anchor: 'middle' });
  // radial probability (right)
  const rp = { x: 520, y: 118, w: 330, h: 268 };
  mk('line', { x1: rp.x, y1: rp.y + rp.h, x2: rp.x + rp.w, y2: rp.y + rp.h, stroke: SS_COL.dim, 'stroke-opacity': 0.6, 'stroke-width': 2 }, g);
  const radial = mk('path', { d: '', stroke: SS_COL.good, 'stroke-width': 3.6, fill: 'none' }, g);
  T(g, '径向概率 r²R²', { x: rp.x + rp.w / 2, y: rp.y + rp.h + 48, size: 17, fill: SS_COL.dim, anchor: 'middle' });
  T(g, 'r/a₀ →', { x: rp.x + rp.w, y: rp.y + rp.h + 24, size: 15, fill: SS_COL.dim, anchor: 'end' });
  const orbTxt = T(g, '', { x: 78, y: h - 172, size: 21, fill: SS_COL.chalk, weight: 700 });
  // Pauli seats: 1s(2) 2s(2) 2p x3 orbitals (6) -> show 8 seats
  const seatLabels = ['1s', '2s', '2p', '2p', '2p'];
  const seatCaps = [2, 2, 2, 2, 2];
  const seats = [];
  let sx = 470;
  seatLabels.forEach((lab, i) => {
    mk('rect', { x: sx, y: h - 196, width: 64, height: 46, rx: 9, fill: SS_COL.board, stroke: SS_COL.dim, 'stroke-width': 2 }, g);
    T(g, lab, { x: sx + 32, y: h - 206, size: 15, fill: SS_COL.dim, anchor: 'middle' });
    const arrows = [];
    for (let k = 0; k < 2; k++) {
      arrows.push(T(g, k === 0 ? '↑' : '↓', { x: sx + 20 + k * 26, y: h - 162, size: 26, fill: SS_COL.light, weight: 700, anchor: 'middle', o: 0 }));
    }
    seats.push(arrows);
    sx += 76;
  });
  T(g, '泡利入座（每轨道至多 ↑↓ 两电子）', { x: 470, y: h - 232, size: 16, fill: SS_COL.dim });
  const oSlider = ssSliderRow(g, { label: '轨道 s/p/d', y: h - 84, w, lo: 0, hi: 2, fmt: v => names[Math.round(v)].slice(0, 1) });
  const fSlider = ssSliderRow(g, { label: '入座电子数', y: h - 40, w, lo: 0, hi: 8, fmt: v => `${Math.round(v)} 个`, color: SS_COL.warm });

  const initial = ssOrbitalState(init);
  let state = { ...initial };
  function render(next) {
    state = ssOrbitalState({ ...state, ...(next || {}) }, state);
    const { orb, fill } = state;
    const pts = [];
    for (let i = 0; i <= 120; i++) {
      const th = (i / 120) * Math.PI * 2;
      const r = 26 + ssOrbitalW(orb, th) * 118;
      pts.push([pc.x + r * Math.sin(th), pc.y - r * Math.cos(th)]);
    }
    polar.setAttribute('d', ssPtsToD(pts, a => a, b => b) + ' Z');
    polar.setAttribute('fill', cols[orb]);
    polar.setAttribute('stroke', cols[orb]);
    let maxP = 1e-9;
    const raw = [];
    for (let i = 0; i <= 120; i++) {
      const r = (i / 120) * 12;
      raw.push(ssRadialP(orb, r));
      maxP = Math.max(maxP, raw[i]);
    }
    const rPts = raw.map((v, i) => [rp.x + (i / 120) * rp.w, rp.y + rp.h - (v / maxP) * (rp.h - 30)]);
    radial.setAttribute('d', ssPtsToD(rPts, a => a, b => b));
    radial.setAttribute('stroke', cols[orb]);
    let left = fill;
    seats.forEach(arrows => {
      arrows.forEach(a => {
        a.setAttribute('opacity', left > 0 ? '1' : '0');
        if (left > 0) left--;
      });
    });
    orbTxt.textContent = `${names[orb]} · 已入座 ${fill} 个电子`;
    oSlider.draw(orb);
    fSlider.draw(fill);
    return { ...state };
  }
  render({});
  let onChange = null;
  const emit = () => { if (onChange) onChange({ ...state }); };
  const oCtrl = ssBindKnob(oSlider.hit, { min: 0, max: 2, step: 1, getVal: () => state.orb, setVal: v => render({ orb: v }), trackX: oSlider.trackX, trackW: oSlider.trackW, pad: 16, onUpdate: emit });
  const fCtrl = ssBindKnob(fSlider.hit, { min: 0, max: 8, step: 1, getVal: () => state.fill, setVal: v => render({ fill: v }), trackX: fSlider.trackX, trackW: fSlider.trackW, pad: 16, onUpdate: emit });
  return {
    g, getState: () => ({ ...state }), getOrb: () => state.orb,
    to(next) { return render(next || {}); },
    live(on = true, cb = null) { onChange = cb; oCtrl.enable(!!on); fCtrl.enable(!!on); },
    reset() { return render({ ...initial }); },
    destroy() { oCtrl.destroy(); fCtrl.destroy(); },
  };
}

// ---------- ch06 component: perturbation lab (mixing + Stark) ----------
// gap = level spacing (units of H' scale), field = electric field for Stark splitting.
function ssMixCoeff(hmn, gap) { return hmn / Math.max(0.05, gap); }
function ssStarkSplit(field) { return 3 * ssClamp(field, 0, 1); }
function ssPerturbState(s, fallback) {
  const f = fallback || { gap: 1.6, field: 0 };
  const src = (s && typeof s === 'object') ? s : {};
  return {
    gap: ssClamp(src.gap !== undefined ? src.gap : f.gap, 0.2, 3),
    field: ssClamp(src.field !== undefined ? src.field : f.field, 0, 1),
  };
}
function ssPerturbationLab(parent, { x = 340, y = 150, w = 920, h = 545, init = {} } = {}) {
  const g = ssCardShell(parent, { x, y, w, h, title: '微扰实验室：借态混合 + Stark 分裂' });
  const HMN = 0.3;
  // left: two levels + mixing bar
  T(g, '非简并：混合系数 |H′mn/ΔE|', { x: 78, y: 104, size: 18, fill: SS_COL.dim, weight: 600 });
  const lvlX = 120, lvlW = 300;
  const lvlTop = mk('line', { x1: lvlX, x2: lvlX + lvlW, stroke: SS_COL.beam, 'stroke-width': 5 }, g);
  const lvlBot = mk('line', { x1: lvlX, x2: lvlX + lvlW, stroke: SS_COL.good, 'stroke-width': 5 }, g);
  T(g, 'Em⁽⁰⁾', { x: lvlX + lvlW + 16, y: 0, size: 17, fill: SS_COL.beam }).setAttribute('y', '196');
  T(g, 'En⁽⁰⁾', { x: lvlX + lvlW + 16, y: 336, size: 17, fill: SS_COL.good });
  const mixBg = mk('rect', { x: 120, y: 372, width: 340, height: 34, rx: 9, fill: SS_COL.board, stroke: SS_COL.dim, 'stroke-width': 1.8 }, g);
  const mixBar = mk('rect', { x: 120, y: 372, width: 0, height: 34, rx: 9, fill: SS_COL.good, opacity: 0.85 }, g);
  const lamp = mk('circle', { cx: 492, cy: 389, r: 15, fill: SS_COL.good, stroke: SS_COL.board, 'stroke-width': 2.5 }, g);
  const lampTxt = T(g, '', { x: 120, y: 442, size: 18, fill: SS_COL.chalk, weight: 600 });
  // right: Stark splitting of hydrogen n=2
  T(g, '简并：氢 n=2 线性 Stark 分裂', { x: 560, y: 104, size: 18, fill: SS_COL.dim, weight: 600 });
  const stX = 600, stW = 260, stMid = 262;
  mk('line', { x1: stX - 60, y1: stMid, x2: stX - 10, y2: stMid, stroke: SS_COL.chalk, 'stroke-width': 5 }, g);
  T(g, 'E₂⁽⁰⁾ 四重', { x: stX - 35, y: stMid - 22, size: 16, fill: SS_COL.dim, anchor: 'middle' });
  const stLines = [SS_COL.warm, SS_COL.light, SS_COL.beam].map(col =>
    mk('line', { x1: stX + 90, x2: stX + 90 + stW - 90, stroke: col, 'stroke-width': 5 }, g));
  const stLabels = ['+3eℰa₀', '0（二重）', '−3eℰa₀'].map((s, i) =>
    T(g, s, { x: stX + stW + 18, y: 0, size: 17, fill: [SS_COL.warm, SS_COL.light, SS_COL.beam][i], weight: 600 }));
  const fan = [0, 1, 2].map(i => mk('line', { x1: stX - 10, y1: stMid, x2: stX + 90, stroke: SS_COL.dim, 'stroke-width': 2, 'stroke-dasharray': '5 5' }, g));
  const gSlider = ssSliderRow(g, { label: '能级间距 ΔE', y: h - 84, w, lo: 0.2, hi: 3, fmt: v => v.toFixed(2) });
  const eSlider = ssSliderRow(g, { label: '电场 ℰ', y: h - 40, w, lo: 0, hi: 1, fmt: v => `${Math.round(v * 100)}%`, color: SS_COL.warm });

  const initial = ssPerturbState(init);
  let state = { ...initial };
  function render(next) {
    state = ssPerturbState({ ...state, ...(next || {}) }, state);
    const { gap, field } = state;
    const mix = ssMixCoeff(HMN, gap);
    const topY = 330 - gap * 46;
    lvlTop.setAttribute('y1', topY.toFixed(1));
    lvlTop.setAttribute('y2', topY.toFixed(1));
    lvlBot.setAttribute('y1', '330');
    lvlBot.setAttribute('y2', '330');
    mixBar.setAttribute('width', String(Math.min(1, mix) * 340));
    const ok = mix < 0.25;
    const col = ok ? SS_COL.good : (mix < 0.6 ? SS_COL.light : SS_COL.bad);
    mixBar.setAttribute('fill', col);
    lamp.setAttribute('fill', col);
    lampTxt.textContent = ok
      ? `混合系数 ${mix.toFixed(2)} ≪ 1：微扰适用`
      : `混合系数 ${mix.toFixed(2)}：${mix < 0.6 ? '勉强，修正不可靠' : '发散！须用简并微扰'}`;
    lampTxt.setAttribute('fill', col);
    const split = ssStarkSplit(field) * 34;
    const ys = [stMid - split, stMid, stMid + split];
    stLines.forEach((ln, i) => { ln.setAttribute('y1', ys[i].toFixed(1)); ln.setAttribute('y2', ys[i].toFixed(1)); });
    const showStLabels = split > 28;   // at zero/small field the three levels coincide: one label would sit on the others
    stLabels.forEach((t, i) => put(t, { y: ys[i] + 6, o: showStLabels ? 1 : 0 }));
    fan.forEach((ln, i) => ln.setAttribute('y2', ys[i].toFixed(1)));
    gSlider.draw(gap);
    eSlider.draw(field);
    return { ...state };
  }
  render({});
  let onChange = null;
  const emit = () => { if (onChange) onChange({ ...state }); };
  const gCtrl = ssBindKnob(gSlider.hit, { min: 0.2, max: 3, step: 0.05, getVal: () => state.gap, setVal: v => render({ gap: v }), trackX: gSlider.trackX, trackW: gSlider.trackW, pad: 16, onUpdate: emit });
  const eCtrl = ssBindKnob(eSlider.hit, { min: 0, max: 1, step: 0.05, getVal: () => state.field, setVal: v => render({ field: v }), trackX: eSlider.trackX, trackW: eSlider.trackW, pad: 16, onUpdate: emit });
  return {
    g, getState: () => ({ ...state }), getGap: () => state.gap,
    to(next) { return render(next || {}); },
    live(on = true, cb = null) { onChange = cb; gCtrl.enable(!!on); eCtrl.enable(!!on); },
    reset() { return render({ ...initial }); },
    destroy() { gCtrl.destroy(); eCtrl.destroy(); },
  };
}

// ---------- ch07 component: counting microstates ----------
// g = (2,3,1) states, N = 4 particles. mode: 0 M-B, 1 F-D, 2 B-E.
// distIdx cycles the five Pauli-allowed distributions.
// Courseware figure (6-1 p.9) lists {022};{031};{112};{121};{130} bottom-up with g=(1,3,2);
// here levels run top-down E1..E3 with g=(2,3,1), so digits are reversed per distribution.
const SS_COUNT_DISTS = [[2, 2, 0], [1, 3, 0], [2, 1, 1], [1, 2, 1], [0, 3, 1]];
const SS_COUNT_G = [2, 3, 1];
function ssFact(n) { let f = 1; for (let k = 2; k <= n; k++) f *= k; return f; }
function ssCountW(mode, ns, gs) {
  const N = ns.reduce((a, b) => a + b, 0);
  if (mode === 0) {
    let w = ssFact(N);
    ns.forEach((n, i) => { w = w / ssFact(n) * Math.pow(gs[i], n); });
    return w;
  }
  if (mode === 1) {
    let w = 1;
    ns.forEach((n, i) => {
      if (n > gs[i]) { w = 0; return; }
      w *= ssFact(gs[i]) / (ssFact(n) * ssFact(gs[i] - n));
    });
    return w;
  }
  let w = 1;
  ns.forEach((n, i) => { w *= ssFact(gs[i] + n - 1) / (ssFact(n) * ssFact(gs[i] - 1)); });
  return w;
}
function ssCountingState(s, fallback) {
  const f = fallback || { mode: 1, dist: 3 };
  const src = (s && typeof s === 'object') ? s : {};
  return {
    mode: Math.round(ssClamp(src.mode !== undefined ? src.mode : f.mode, 0, 2)),
    dist: Math.round(ssClamp(src.dist !== undefined ? src.dist : f.dist, 0, 4)),
  };
}
function ssCountingLab(parent, { x = 340, y = 150, w = 920, h = 545, init = {} } = {}) {
  const g = ssCardShell(parent, { x, y, w, h, title: '计数台：4 个粒子，g = (2, 3, 1) 个量子态' });
  const modeNames = ['M-B 经典（可区分）', 'F-D 费米子（每态 ≤1）', 'B-E 玻色子（每态不限）'];
  const modeCols = [SS_COL.warm, SS_COL.beam, SS_COL.good];
  const ballCols = [SS_COL.bad, SS_COL.light, SS_COL.purp, SS_COL.good];
  // three energy levels with state boxes
  const levelY = [150, 252, 354];
  const boxes = [];
  SS_COUNT_G.forEach((gi, li) => {
    T(g, `E${li + 1}（g=${gi}）`, { x: 150, y: levelY[li] + 8, size: 19, fill: SS_COL.dim, weight: 600, anchor: 'middle' });
    const row = [];
    for (let sIdx = 0; sIdx < gi; sIdx++) {
      const bx = 300 + sIdx * 150;
      mk('rect', { x: bx, y: levelY[li] - 40, width: 120, height: 80, rx: 12, fill: SS_COL.board, stroke: SS_COL.dim, 'stroke-width': 2.2 }, g);
      const balls = [];
      for (let b = 0; b < 4; b++) {
        balls.push(mk('circle', { cx: bx + 32 + (b % 2) * 56, cy: levelY[li] - 18 + Math.floor(b / 2) * 38, r: 15, fill: SS_COL.beam, stroke: SS_COL.board, 'stroke-width': 2, opacity: 0 }, g));
      }
      row.push(balls);
    }
    boxes.push(row);
  });
  const read1 = T(g, '', { x: 78, y: h - 128, size: 20, fill: SS_COL.chalk, weight: 600 });
  const mSlider = ssSliderRow(g, { label: '统计类型', y: h - 84, w, lo: 0, hi: 2, fmt: v => ['M-B', 'F-D', 'B-E'][Math.round(v)] });
  const dSlider = ssSliderRow(g, { label: '分布 {n₁n₂n₃}', y: h - 40, w, lo: 0, hi: 4, fmt: v => `{${SS_COUNT_DISTS[Math.round(v)].join('')}}`, color: SS_COL.purp });

  const initial = ssCountingState(init);
  let state = { ...initial };
  function render(next) {
    state = ssCountingState({ ...state, ...(next || {}) }, state);
    const { mode, dist } = state;
    const ns = SS_COUNT_DISTS[dist];
    let ballIdx = 0;
    boxes.forEach((row, li) => {
      let remaining = ns[li];
      row.forEach(balls => {
        balls.forEach(ball => {
          const showBall = remaining > 0 && (mode === 1 ? ball === balls[0] : true);
          // F-D: at most one per box; others stack into earliest boxes
          ball.setAttribute('opacity', showBall ? '1' : '0');
          if (showBall) {
            ball.setAttribute('fill', mode === 0 ? ballCols[ballIdx % 4] : modeCols[mode]);
            remaining--;
            ballIdx++;
          }
        });
      });
    });
    const W = ssCountW(mode, ns, SS_COUNT_G);
    read1.textContent = `${modeNames[mode]} · 分布 {${ns.join(', ')}} · 微观态数 W = ${W}`;
    read1.setAttribute('fill', modeCols[mode]);
    mSlider.draw(mode);
    dSlider.draw(dist);
    return { ...state };
  }
  render({});
  let onChange = null;
  const emit = () => { if (onChange) onChange({ ...state }); };
  const mCtrl = ssBindKnob(mSlider.hit, { min: 0, max: 2, step: 1, getVal: () => state.mode, setVal: v => render({ mode: v }), trackX: mSlider.trackX, trackW: mSlider.trackW, pad: 16, onUpdate: emit });
  const dCtrl = ssBindKnob(dSlider.hit, { min: 0, max: 4, step: 1, getVal: () => state.dist, setVal: v => render({ dist: v }), trackX: dSlider.trackX, trackW: dSlider.trackW, pad: 16, onUpdate: emit });
  return {
    g, getState: () => ({ ...state }), getMode: () => state.mode,
    to(next) { return render(next || {}); },
    live(on = true, cb = null) { onChange = cb; mCtrl.enable(!!on); dCtrl.enable(!!on); },
    reset() { return render({ ...initial }); },
    destroy() { mCtrl.destroy(); dCtrl.destroy(); },
  };
}

// ---------- ch08 component: Fermi explorer ----------
// temp: kT/EF in 0..0.30 (slider 0..1 scaled), compare: show M-B/B-E tails too.
function ssDistF(kind, x) {
  const xx = ssClamp(x, -60, 60);
  if (kind === 'mb') return Math.exp(-xx);
  if (kind === 'be') return xx > 0.02 ? 1 / (Math.exp(xx) - 1) : 25;
  return 1 / (Math.exp(xx) + 1);
}
function ssFermiF(E, EF, kT) {
  if (kT <= 1e-9) return E < EF ? 1 : (E > EF ? 0 : 0.5);
  return ssDistF('fd', (E - EF) / kT);
}
function ssFermiState(s, fallback) {
  const f = fallback || { temp: 0, compare: 0 };
  const src = (s && typeof s === 'object') ? s : {};
  return {
    temp: ssClamp(src.temp !== undefined ? src.temp : f.temp, 0, 1),
    compare: Math.round(ssClamp(src.compare !== undefined ? src.compare : f.compare, 0, 1)),
  };
}
function ssFermiExplorer(parent, { x = 340, y = 150, w = 920, h = 545, init = {} } = {}) {
  const g = ssCardShell(parent, { x, y, w, h, title: '费米分布探索器：台阶如何抹平' });
  const plot = { x: 110, y: 96, w: w - 220, h: 300 };
  mk('line', { x1: plot.x, y1: plot.y + plot.h, x2: plot.x + plot.w, y2: plot.y + plot.h, stroke: SS_COL.dim, 'stroke-width': 2.2 }, g);
  mk('line', { x1: plot.x, y1: plot.y, x2: plot.x, y2: plot.y + plot.h, stroke: SS_COL.dim, 'stroke-width': 2.2 }, g);
  T(g, 'f(E)', { x: plot.x - 14, y: plot.y + 6, size: 19, fill: SS_COL.dim, weight: 700, anchor: 'end' });
  T(g, 'E →', { x: plot.x + plot.w, y: plot.y + plot.h + 32, size: 17, fill: SS_COL.dim, anchor: 'end' });
  const EF = 0.52;
  const efX = plot.x + EF * plot.w;
  mk('line', { x1: efX, y1: plot.y, x2: efX, y2: plot.y + plot.h, stroke: SS_COL.light, 'stroke-width': 2.4, 'stroke-dasharray': '7 5' }, g);
  T(g, 'EF', { x: efX, y: plot.y + plot.h + 32, size: 19, fill: SS_COL.light, weight: 700, anchor: 'middle' });
  const halfY = plot.y + plot.h - 0.5 * (plot.h - 36);
  mk('line', { x1: plot.x, y1: halfY, x2: plot.x + plot.w, y2: halfY, stroke: SS_COL.dim, 'stroke-opacity': 0.4, 'stroke-width': 1.6, 'stroke-dasharray': '4 5' }, g);
  T(g, '1/2', { x: plot.x - 14, y: halfY + 6, size: 17, fill: SS_COL.dim, anchor: 'end' });
  const mbCurve = mk('path', { d: '', stroke: SS_COL.warm, 'stroke-width': 3, fill: 'none', 'stroke-dasharray': '8 6', opacity: 0 }, g);
  const beCurve = mk('path', { d: '', stroke: SS_COL.good, 'stroke-width': 3, fill: 'none', 'stroke-dasharray': '3 5', opacity: 0 }, g);
  const fdCurve = mk('path', { d: '', stroke: SS_COL.beam, 'stroke-width': 4.2, fill: 'none', 'stroke-linecap': 'round' }, g);
  const halfDot = mk('circle', { cx: efX, cy: halfY, r: 10, fill: SS_COL.light, stroke: SS_COL.board, 'stroke-width': 2.5 }, g);
  T(g, 'f(EF)=1/2', { x: efX + 20, y: halfY - 18, size: 18, fill: SS_COL.light, weight: 700 });
  const read1 = T(g, '', { x: 78, y: h - 128, size: 20, fill: SS_COL.chalk, weight: 600 });
  const tSlider = ssSliderRow(g, { label: '温度 kT/EF', y: h - 84, w, lo: 0, hi: 1, fmt: v => (v * 0.3).toFixed(2) });
  const cSlider = ssSliderRow(g, { label: '三分布对照', y: h - 40, w, lo: 0, hi: 1, fmt: v => (v >= 0.5 ? '开' : '关'), color: SS_COL.good });

  const initial = ssFermiState(init);
  let state = { ...initial };
  function curvePts(kind, kT) {
    const pts = [];
    for (let i = 0; i <= 160; i++) {
      const u = i / 160;
      const E = u * 1.6;
      const f = kT <= 1e-9
        ? (kind === 'fd' ? (E < EF * 1.6 ? 1 : 0) : Math.min(1.15, ssDistF(kind, (E - EF * 1.6) / 0.02)))
        : Math.min(1.15, ssDistF(kind, (E - EF * 1.6) / kT));
      pts.push([plot.x + u * plot.w, plot.y + plot.h - Math.min(1.08, f) * (plot.h - 36)]);
    }
    return ssPtsToD(pts, a => a, b => b);
  }
  function render(next) {
    state = ssFermiState({ ...state, ...(next || {}) }, state);
    const { temp, compare } = state;
    const kT = temp * 0.3;
    fdCurve.setAttribute('d', curvePts('fd', kT));
    mbCurve.setAttribute('d', curvePts('mb', Math.max(kT, 0.03)));
    beCurve.setAttribute('d', curvePts('be', Math.max(kT, 0.03)));
    mbCurve.setAttribute('opacity', compare ? '0.95' : '0');
    beCurve.setAttribute('opacity', compare ? '0.95' : '0');
    read1.textContent = temp < 0.02
      ? 'T = 0：陡直台阶，EF 以下全满、以上全空'
      : `kT/EF = ${kT.toFixed(2)}：只抹平 EF 附近 ~kT 范围，f(EF) 仍为 1/2${compare ? ' · 高能尾三分布重合' : ''}`;
    tSlider.draw(temp);
    cSlider.draw(compare);
    return { ...state };
  }
  render({});
  let onChange = null;
  const emit = () => { if (onChange) onChange({ ...state }); };
  const tCtrl = ssBindKnob(tSlider.hit, { min: 0, max: 1, step: 0.02, getVal: () => state.temp, setVal: v => render({ temp: v }), trackX: tSlider.trackX, trackW: tSlider.trackW, pad: 16, onUpdate: emit });
  const cCtrl = ssBindKnob(cSlider.hit, { min: 0, max: 1, step: 1, getVal: () => state.compare, setVal: v => render({ compare: v }), trackX: cSlider.trackX, trackW: cSlider.trackW, pad: 16, onUpdate: emit });
  return {
    g, getState: () => ({ ...state }), getTemp: () => state.temp,
    to(next) { return render(next || {}); },
    live(on = true, cb = null) { onChange = cb; tCtrl.enable(!!on); cCtrl.enable(!!on); },
    reset() { return render({ ...initial }); },
    destroy() { tCtrl.destroy(); cCtrl.destroy(); },
  };
}

// ---------- ch09 component: bonding explorer ----------
function ssMorseU(r) { const x = ssClamp(r, 0.55, 2.2); const e = Math.exp(-2.2 * (x - 1)); return e * e - 2 * e; }
function ssMorseF(r) { const x = ssClamp(r, 0.55, 2.2); const e = Math.exp(-2.2 * (x - 1)); return -4.4 * (e - e * e); }
function ssBondState(s, fallback) {
  const f = fallback || { bond: 0, r: 1 };
  const src = (s && typeof s === 'object') ? s : {};
  return {
    bond: Math.round(ssClamp(src.bond !== undefined ? src.bond : f.bond, 0, 4)),
    r: ssClamp(src.r !== undefined ? src.r : f.r, 0.7, 1.7),
  };
}
function ssBondExplorer(parent, { x = 340, y = 150, w = 920, h = 545, init = {} } = {}) {
  const g = ssCardShell(parent, { x, y, w, h, title: '结合探索器：U(r) 势阱 + 五种键' });
  const names = ['离子键', '共价键', '金属键', '分子键', '氢键（补充）'];
  const props = ['熔点高 · 硬 · 不导电', '方向性+饱和性 · 硬 · 不导电', '电子海共有化 · 导电导热 · 延展', '范德瓦耳斯力 · 熔点几十 K', '定向吸引 · 水/生物大分子（补充）'];
  const cols = [SS_COL.purp, SS_COL.good, SS_COL.light, SS_COL.beam, SS_COL.warm];
  // U(r) plot left
  const plot = { x: 110, y: 110, w: 360, h: 260 };
  mk('line', { x1: plot.x, y1: plot.y + 70, x2: plot.x + plot.w, y2: plot.y + 70, stroke: SS_COL.dim, 'stroke-width': 1.8, 'stroke-dasharray': '5 5' }, g);
  const curvePts = [];
  for (let i = 0; i <= 100; i++) {
    const r = 0.62 + (i / 100) * 1.35;
    curvePts.push([plot.x + ((r - 0.62) / 1.35) * plot.w, plot.y + 70 - ssMorseU(r) * 150]);
  }
  mk('path', { d: ssPtsToD(curvePts, a => a, b => b), stroke: SS_COL.warm, 'stroke-width': 3.6, fill: 'none' }, g);
  T(g, 'U(r)', { x: plot.x + 8, y: plot.y + 30, size: 19, fill: SS_COL.warm, weight: 700 });
  T(g, 'r₀', { x: plot.x + ((1 - 0.62) / 1.35) * plot.w, y: plot.y + plot.h + 28, size: 18, fill: SS_COL.dim, anchor: 'middle' });
  const dot = mk('circle', { r: 10, fill: SS_COL.light, stroke: SS_COL.board, 'stroke-width': 2.5 }, g);
  const forceArrow = mk('line', { stroke: SS_COL.bad, 'stroke-width': 4.4, 'stroke-linecap': 'round' }, g);
  const forceTxt = T(g, '', { x: plot.x, y: plot.y + plot.h + 62, size: 18, fill: SS_COL.chalk, weight: 600 });
  // atom pair right with electron cloud mode
  const ax = 640, ay = 250;
  const cloud = mk('ellipse', { cx: ax + 90, cy: ay, rx: 150, ry: 92, fill: SS_COL.beam, 'fill-opacity': 0.16, stroke: SS_COL.beam, 'stroke-width': 2, 'stroke-dasharray': '7 6' }, g);
  const atomL = mk('circle', { cx: ax, cy: ay, r: 42, fill: SS_COL.warm, stroke: SS_COL.board, 'stroke-width': 3 }, g);
  const atomR = mk('circle', { cx: ax + 180, cy: ay, r: 42, fill: SS_COL.beam, stroke: SS_COL.board, 'stroke-width': 3 }, g);
  const labL = T(g, 'Na⁺', { x: ax, y: ay + 8, size: 21, fill: SS_COL.board, weight: 700, anchor: 'middle' });
  const labR = T(g, 'Cl⁻', { x: ax + 180, y: ay + 8, size: 21, fill: SS_COL.board, weight: 700, anchor: 'middle' });
  const seaDots = [];
  for (let i = 0; i < 14; i++) {
    seaDots.push(mk('circle', { cx: ax - 40 + (i % 7) * 42, cy: ay - 78 + Math.floor(i / 7) * 156, r: 7, fill: SS_COL.light, opacity: 0 }, g));
  }
  const bondTxt = T(g, '', { x: ax + 90, y: ay + 150, size: 20, fill: SS_COL.chalk, weight: 700, anchor: 'middle' });
  const propTxt = T(g, '', { x: ax + 90, y: ay + 186, size: 17, fill: SS_COL.dim, anchor: 'middle' });
  const labels = [['Na⁺', 'Cl⁻'], ['C', 'C'], ['Na⁺', 'Na⁺'], ['Ar', 'Ar'], ['O', 'H']];
  const bSlider = ssSliderRow(g, { label: '键类型', y: h - 84, w, lo: 0, hi: 4, fmt: v => names[Math.round(v)].slice(0, 3) });
  const rSlider = ssSliderRow(g, { label: '间距 r/r₀', y: h - 40, w, lo: 0.7, hi: 1.7, fmt: v => v.toFixed(2), color: SS_COL.warm });
  const initial = ssBondState(init);
  let state = { ...initial };
  function render(next) {
    state = ssBondState({ ...state, ...(next || {}) }, state);
    const { bond, r } = state;
    const px = plot.x + ((r - 0.62) / 1.35) * plot.w;
    const py = plot.y + 70 - ssMorseU(r) * 150;
    dot.setAttribute('cx', px.toFixed(1)); dot.setAttribute('cy', py.toFixed(1));
    const F = ssMorseF(r);
    forceArrow.setAttribute('x1', px.toFixed(1)); forceArrow.setAttribute('y1', String(py - 34));
    forceArrow.setAttribute('x2', (px + ssClamp(F, -1.6, 1.6) * 52).toFixed(1)); forceArrow.setAttribute('y2', String(py - 34));
    forceTxt.textContent = Math.abs(F) < 0.06 ? 'r = r₀：合力为零，平衡' : (F > 0 ? '排斥力：推开' : '吸引力：拉回');
    forceTxt.setAttribute('fill', Math.abs(F) < 0.06 ? SS_COL.good : SS_COL.bad);
    cloud.setAttribute('fill', cols[bond]); cloud.setAttribute('stroke', cols[bond]);
    cloud.setAttribute('fill-opacity', bond === 3 ? '0.07' : '0.17');
    labL.textContent = labels[bond][0]; labR.textContent = labels[bond][1];
    seaDots.forEach(d => d.setAttribute('opacity', bond === 2 ? '0.95' : '0'));
    bondTxt.textContent = names[bond];
    bondTxt.setAttribute('fill', cols[bond]);
    propTxt.textContent = props[bond];
    bSlider.draw(bond); rSlider.draw(r);
    return { ...state };
  }
  render({});
  let onChange = null;
  const emit = () => { if (onChange) onChange({ ...state }); };
  const bCtrl = ssBindKnob(bSlider.hit, { min: 0, max: 4, step: 1, getVal: () => state.bond, setVal: v => render({ bond: v }), trackX: bSlider.trackX, trackW: bSlider.trackW, pad: 16, onUpdate: emit });
  const rCtrl = ssBindKnob(rSlider.hit, { min: 0.7, max: 1.7, step: 0.02, getVal: () => state.r, setVal: v => render({ r: v }), trackX: rSlider.trackX, trackW: rSlider.trackW, pad: 16, onUpdate: emit });
  return {
    g, getState: () => ({ ...state }), getBond: () => state.bond,
    to(next) { return render(next || {}); },
    live(on = true, cb = null) { onChange = cb; bCtrl.enable(!!on); rCtrl.enable(!!on); },
    reset() { return render({ ...initial }); },
    destroy() { bCtrl.destroy(); rCtrl.destroy(); },
  };
}

// ---------- ch10 component: Miller index explorer ----------
function ssMillerState(s, fallback) {
  const f = fallback || { h: 1, k: 1, l: 1 };
  const src = (s && typeof s === 'object') ? s : {};
  return {
    h: Math.round(ssClamp(src.h !== undefined ? src.h : f.h, 0, 2)),
    k: Math.round(ssClamp(src.k !== undefined ? src.k : f.k, 0, 2)),
    l: Math.round(ssClamp(src.l !== undefined ? src.l : f.l, 0, 2)),
  };
}
function ssMillerIntercepts(h, k, l) {
  return [h === 0 ? Infinity : 1 / h, k === 0 ? Infinity : 1 / k, l === 0 ? Infinity : 1 / l];
}
function ssMillerExplorer(parent, { x = 340, y = 150, w = 920, h = 545, init = {} } = {}) {
  const g = ssCardShell(parent, { x, y, w, h, title: '晶面探索器：密勒指数 (hkl)' });
  const S = 230, cx = 400, cy = 330;
  const proj = (px, py, pz) => [cx + (px - py) * 0.866 * S * 0.62, cy + (px + py) * 0.5 * S * 0.62 - pz * S * 0.78];
  const corners = [];
  for (let i = 0; i < 8; i++) corners.push([i & 1, (i >> 1) & 1, (i >> 2) & 1]);
  const edges = [];
  corners.forEach((c, i) => corners.forEach((d, j) => {
    if (j > i && Math.abs(c[0] - d[0]) + Math.abs(c[1] - d[1]) + Math.abs(c[2] - d[2]) === 1) edges.push([c, d]);
  }));
  edges.forEach(([c, d]) => {
    const [x1, y1] = proj(...c), [x2, y2] = proj(...d);
    mk('line', { x1, y1, x2, y2, stroke: SS_COL.dim, 'stroke-width': 2.4, 'stroke-opacity': 0.8 }, g);
  });
  corners.forEach(c => {
    const [px, py] = proj(...c);
    mk('circle', { cx: px, cy: py, r: 11, fill: SS_COL.beam, stroke: SS_COL.board, 'stroke-width': 2.2 }, g);
  });
  const plane = mk('polygon', { points: '', fill: SS_COL.warm, 'fill-opacity': 0.42, stroke: SS_COL.warm, 'stroke-width': 3 }, g);
  T(g, 'a₁', { x: proj(1, 0, 0)[0] + 16, y: proj(1, 0, 0)[1] + 22, size: 19, fill: SS_COL.dim, weight: 700 });
  T(g, 'a₂', { x: proj(0, 1, 0)[0] - 34, y: proj(0, 1, 0)[1] + 22, size: 19, fill: SS_COL.dim, weight: 700 });
  T(g, 'a₃', { x: proj(0, 0, 1)[0] + 14, y: proj(0, 0, 1)[1] - 8, size: 19, fill: SS_COL.dim, weight: 700 });
  const read1 = T(g, '', { x: 620, y: 230, size: 25, fill: SS_COL.chalk, weight: 700 });
  const read2 = T(g, '', { x: 620, y: 282, size: 19, fill: SS_COL.dim });
  const read3 = T(g, '', { x: 620, y: 322, size: 19, fill: SS_COL.dim });
  const hSlider = ssSliderRow(g, { label: '指数 h', y: h - 128, w, lo: 0, hi: 2, fmt: v => String(Math.round(v)) });
  const kSlider = ssSliderRow(g, { label: '指数 k（非波矢）', y: h - 84, w, lo: 0, hi: 2, fmt: v => String(Math.round(v)), color: SS_COL.good });
  const lSlider = ssSliderRow(g, { label: '指数 l', y: h - 40, w, lo: 0, hi: 2, fmt: v => String(Math.round(v)), color: SS_COL.purp });
  const initial = ssMillerState(init);
  let state = { ...initial };
  function render(next) {
    state = ssMillerState({ ...state, ...(next || {}) }, state);
    let { h: hh, k: kk, l: ll } = state;
    if (hh + kk + ll === 0) { hh = 1; state = { ...state, h: 1 }; }
    // plane hh*x+kk*y+ll*z = 1 intersect cube edges
    const pts3 = [];
    edges.forEach(([c, d]) => {
      const fc = hh * c[0] + kk * c[1] + ll * c[2] - 1;
      const fd = hh * d[0] + kk * d[1] + ll * d[2] - 1;
      if (fc === 0) pts3.push(c);
      if (fc * fd < 0) {
        const t = fc / (fc - fd);
        pts3.push([c[0] + (d[0] - c[0]) * t, c[1] + (d[1] - c[1]) * t, c[2] + (d[2] - c[2]) * t]);
      }
    });
    const uniq = [];
    pts3.forEach(p => { if (!uniq.some(q => Math.abs(q[0] - p[0]) + Math.abs(q[1] - p[1]) + Math.abs(q[2] - p[2]) < 1e-6)) uniq.push(p); });
    const pts2 = uniq.map(p => proj(...p));
    if (pts2.length >= 3) {
      const gx = pts2.reduce((a, p) => a + p[0], 0) / pts2.length;
      const gy = pts2.reduce((a, p) => a + p[1], 0) / pts2.length;
      pts2.sort((a, b) => Math.atan2(a[1] - gy, a[0] - gx) - Math.atan2(b[1] - gy, b[0] - gx));
      plane.setAttribute('points', pts2.map(p => p.map(v => v.toFixed(1)).join(',')).join(' '));
      plane.setAttribute('opacity', '1');
    } else plane.setAttribute('opacity', '0');
    const inter = ssMillerIntercepts(hh, kk, ll).map(v => (v === Infinity ? '∞（平行）' : v.toFixed(2)));
    read1.textContent = `晶面 (${hh}${kk}${ll})`;
    read2.textContent = `截距：${inter.join('，')}`;
    const fam = { '100': 6, '110': 12, '111': 8, '200': 6 }[[hh, kk, ll].sort().reverse().join('')];
    read3.textContent = fam ? `等效晶面族 {${hh}${kk}${ll}} 共 ${fam} 个` : '截距倒数化互质整数即指数';
    hSlider.draw(hh); kSlider.draw(kk); lSlider.draw(ll);
    return { ...state };
  }
  render({});
  let onChange = null;
  const emit = () => { if (onChange) onChange({ ...state }); };
  const ctrls = [
    ssBindKnob(hSlider.hit, { min: 0, max: 2, step: 1, getVal: () => state.h, setVal: v => render({ h: v }), trackX: hSlider.trackX, trackW: hSlider.trackW, pad: 16, onUpdate: emit }),
    ssBindKnob(kSlider.hit, { min: 0, max: 2, step: 1, getVal: () => state.k, setVal: v => render({ k: v }), trackX: kSlider.trackX, trackW: kSlider.trackW, pad: 16, onUpdate: emit }),
    ssBindKnob(lSlider.hit, { min: 0, max: 2, step: 1, getVal: () => state.l, setVal: v => render({ l: v }), trackX: lSlider.trackX, trackW: lSlider.trackW, pad: 16, onUpdate: emit }),
  ];
  return {
    g, getState: () => ({ ...state }), getH: () => state.h,
    to(next) { return render(next || {}); },
    live(on = true, cb = null) { onChange = cb; ctrls.forEach(c => c.enable(!!on)); },
    reset() { return render({ ...initial }); },
    destroy() { ctrls.forEach(c => c.destroy()); },
  };
}

// ---------- ch11 component: Brillouin zone explorer ----------
function ssBZState(s, fallback) {
  const f = fallback || { kx: 0.3, ky: 0.2 };
  const src = (s && typeof s === 'object') ? s : {};
  return {
    kx: ssClamp(src.kx !== undefined ? src.kx : f.kx, -1.25, 1.25),
    ky: ssClamp(src.ky !== undefined ? src.ky : f.ky, -1.25, 1.25),
  };
}
function ssBZOnBoundary(kx, ky) {
  return Math.abs(Math.abs(kx) - 1) < 0.07 || Math.abs(Math.abs(ky) - 1) < 0.07;
}
function ssBZExplorer(parent, { x = 340, y = 150, w = 920, h = 545, init = {} } = {}) {
  const g = ssCardShell(parent, { x, y, w, h, title: '布里渊区探索器：k 点与布拉格反射' });
  const cx = 420, cy = 262, S = 168;
  // reciprocal lattice points
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    mk('circle', { cx: cx + i * 2 * S, cy: cy - j * 2 * S, r: 8, fill: SS_COL.dim }, g);
  }
  // perpendicular bisectors (BZ boundary)
  const zone = mk('rect', { x: cx - S, y: cy - S, width: 2 * S, height: 2 * S, fill: SS_COL.beam, 'fill-opacity': 0.13, stroke: SS_COL.beam, 'stroke-width': 3.4 }, g);
  T(g, '第一布里渊区', { x: cx, y: cy - S - 16, size: 19, fill: SS_COL.beam, weight: 700, anchor: 'middle' });
  T(g, 'Γ', { x: cx + 16, y: cy + 24, size: 20, fill: SS_COL.dim, weight: 700 });
  T(g, 'X', { x: cx + S + 14, y: cy + 7, size: 19, fill: SS_COL.dim, weight: 700 });
  T(g, 'M', { x: cx + S + 14, y: cy - S - 8, size: 19, fill: SS_COL.dim, weight: 700 });
  mk('line', { x1: cx - S - 60, y1: cy, x2: cx + S + 60, y2: cy, stroke: SS_COL.dim, 'stroke-width': 1.6, 'stroke-opacity': 0.5 }, g);
  mk('line', { x1: cx, y1: cy - S - 60, x2: cx, y2: cy + S + 60, stroke: SS_COL.dim, 'stroke-width': 1.6, 'stroke-opacity': 0.5 }, g);
  const kArrow = mk('line', { x1: cx, y1: cy, stroke: SS_COL.light, 'stroke-width': 4, 'stroke-linecap': 'round' }, g);
  const kDot = mk('circle', { r: 13, fill: SS_COL.light, stroke: SS_COL.board, 'stroke-width': 2.5 }, g);
  const flash = mk('circle', { r: 30, fill: 'none', stroke: SS_COL.bad, 'stroke-width': 4, opacity: 0 }, g);
  const read1 = T(g, '', { x: 660, y: 220, size: 22, fill: SS_COL.chalk, weight: 700 });
  const read2 = T(g, '', { x: 660, y: 272, size: 19, fill: SS_COL.dim });
  const read3 = T(g, '', { x: 660, y: 312, size: 19, fill: SS_COL.dim });
  const xSlider = ssSliderRow(g, { label: 'kx（π/a）', y: h - 84, w, lo: -1.25, hi: 1.25, fmt: v => v.toFixed(2) });
  const ySlider = ssSliderRow(g, { label: 'ky（π/a）', y: h - 40, w, lo: -1.25, hi: 1.25, fmt: v => v.toFixed(2), color: SS_COL.good });
  const initial = ssBZState(init);
  let state = { ...initial };
  function render(next) {
    state = ssBZState({ ...state, ...(next || {}) }, state);
    const { kx, ky } = state;
    const px = cx + kx * S, py = cy - ky * S;
    kDot.setAttribute('cx', px.toFixed(1)); kDot.setAttribute('cy', py.toFixed(1));
    kArrow.setAttribute('x2', px.toFixed(1)); kArrow.setAttribute('y2', py.toFixed(1));
    flash.setAttribute('cx', px.toFixed(1)); flash.setAttribute('cy', py.toFixed(1));
    const onB = ssBZOnBoundary(kx, ky);
    const outside = Math.abs(kx) > 1 || Math.abs(ky) > 1;
    flash.setAttribute('opacity', onB ? '1' : '0');
    kDot.setAttribute('fill', onB ? SS_COL.bad : SS_COL.light);
    read1.textContent = `k = (${kx.toFixed(2)}, ${ky.toFixed(2)}) π/a`;
    read2.textContent = onB ? '触到区边界：布拉格反射！' : (outside ? '已出第一布区：减 G 折回' : '在第一布区内自由传播');
    read2.setAttribute('fill', onB ? SS_COL.bad : SS_COL.dim);
    read3.textContent = onB ? '电子波强散射 → 能隙种子' : '边界方程 k·G = |G|²/2';
    xSlider.draw(kx); ySlider.draw(ky);
    return { ...state };
  }
  render({});
  let onChange = null;
  const emit = () => { if (onChange) onChange({ ...state }); };
  const ctrls = [
    ssBindKnob(xSlider.hit, { min: -1.25, max: 1.25, step: 0.05, getVal: () => state.kx, setVal: v => render({ kx: v }), trackX: xSlider.trackX, trackW: xSlider.trackW, pad: 16, onUpdate: emit }),
    ssBindKnob(ySlider.hit, { min: -1.25, max: 1.25, step: 0.05, getVal: () => state.ky, setVal: v => render({ ky: v }), trackX: ySlider.trackX, trackW: ySlider.trackW, pad: 16, onUpdate: emit }),
  ];
  return {
    g, getState: () => ({ ...state }), getKx: () => state.kx,
    to(next) { return render(next || {}); },
    live(on = true, cb = null) { onChange = cb; ctrls.forEach(c => c.enable(!!on)); },
    reset() { return render({ ...initial }); },
    destroy() { ctrls.forEach(c => c.destroy()); },
  };
}

// ---------- ch12 component: single-atom chain wave ----------
function ssChainOmega1(qa) { return 2 * Math.abs(Math.sin(ssClamp(qa, -Math.PI, Math.PI) / 2)); }
function ssChainWaveState(s, fallback) {
  const f = fallback || { qa: 0.6, phase: 0 };
  const src = (s && typeof s === 'object') ? s : {};
  return {
    qa: ssClamp(src.qa !== undefined ? src.qa : f.qa, 0, Math.PI),
    phase: Number.isFinite(src.phase) ? src.phase : f.phase,
  };
}
function ssChainWave(parent, { x = 340, y = 150, w = 920, h = 545, init = {} } = {}) {
  const g = ssCardShell(parent, { x, y, w, h, title: '单原子链格波：振动与色散同步' });
  const N = 13, chainY = 210, x0 = 110, dx = (w - 220) / (N - 1);
  const springs = [], atoms = [];
  for (let i = 0; i < N - 1; i++) springs.push(mk('line', { y1: chainY, y2: chainY, stroke: SS_COL.dim, 'stroke-width': 3.4 }, g));
  for (let i = 0; i < N; i++) atoms.push(mk('circle', { cy: chainY, r: 21, fill: SS_COL.beam, stroke: SS_COL.board, 'stroke-width': 2.6 }, g));
  T(g, '相邻相位差 = qa', { x: w / 2, y: 128, size: 18, fill: SS_COL.dim, anchor: 'middle' });
  // dispersion plot
  const plot = { x: 150, y: 300, w: w - 300, h: 118 };
  mk('line', { x1: plot.x, y1: plot.y + plot.h, x2: plot.x + plot.w, y2: plot.y + plot.h, stroke: SS_COL.dim, 'stroke-width': 2 }, g);
  mk('line', { x1: plot.x, y1: plot.y, x2: plot.x, y2: plot.y + plot.h, stroke: SS_COL.dim, 'stroke-width': 2 }, g);
  const curvePts = [];
  for (let i = 0; i <= 100; i++) {
    const qa = (i / 100) * Math.PI;
    curvePts.push([plot.x + (i / 100) * plot.w, plot.y + plot.h - (ssChainOmega1(qa) / 2) * (plot.h - 14)]);
  }
  mk('path', { d: ssPtsToD(curvePts, a => a, b => b), stroke: SS_COL.good, 'stroke-width': 3.6, fill: 'none' }, g);
  T(g, 'ω(q)=2√(β/m)|sin(qa/2)|', { x: plot.x + plot.w / 2, y: plot.y - 14, size: 18, fill: SS_COL.good, weight: 700, anchor: 'middle' });
  T(g, 'q=0', { x: plot.x, y: plot.y + plot.h + 28, size: 16, fill: SS_COL.dim, anchor: 'middle' });
  T(g, 'q=π/a 区边界', { x: plot.x + plot.w, y: plot.y + plot.h + 28, size: 16, fill: SS_COL.dim, anchor: 'middle' });
  const dot = mk('circle', { r: 10, fill: SS_COL.light, stroke: SS_COL.board, 'stroke-width': 2.4 }, g);
  const read1 = T(g, '', { x: 78, y: 82, size: 19, fill: SS_COL.chalk, weight: 600 });
  const qSlider = ssSliderRow(g, { label: '波矢 qa', y: h - 84, w, lo: 0, hi: Math.PI, fmt: v => `${(v / Math.PI).toFixed(2)}π` });
  const initial = ssChainWaveState(init);
  let state = { ...initial };
  function render(next) {
    state = ssChainWaveState({ ...state, ...(next || {}) }, state);
    const { qa, phase } = state;
    const pos = atoms.map((atom, i) => {
      const px = x0 + i * dx + Math.cos(i * qa - phase) * 26;
      atom.setAttribute('cx', px.toFixed(1));
      return px;
    });
    springs.forEach((sp, i) => { sp.setAttribute('x1', pos[i].toFixed(1)); sp.setAttribute('x2', pos[i + 1].toFixed(1)); });
    const om = ssChainOmega1(qa);
    dot.setAttribute('cx', (plot.x + (qa / Math.PI) * plot.w).toFixed(1));
    dot.setAttribute('cy', (plot.y + plot.h - (om / 2) * (plot.h - 14)).toFixed(1));
    read1.textContent = qa < 0.25 ? '长波：近同相，ω ∝ q，斜率 = 声速'
      : qa > 2.85 ? '区边界：相邻反相，ω 最大、群速度为零'
      : `qa = ${qa.toFixed(2)}，ω = ${om.toFixed(2)} √(β/m)`;
    qSlider.draw(qa);
    return { ...state };
  }
  render({});
  let onChange = null;
  const emit = () => { if (onChange) onChange({ ...state }); };
  const ctrl = ssBindKnob(qSlider.hit, { min: 0, max: Math.PI, step: 0.05, getVal: () => state.qa, setVal: v => render({ qa: v }), trackX: qSlider.trackX, trackW: qSlider.trackW, pad: 16, onUpdate: emit });
  return {
    g, getState: () => ({ ...state }), getQa: () => state.qa,
    to(next) { return render(next || {}); },
    live(on = true, cb = null) { onChange = cb; ctrl.enable(!!on); },
    reset() { return render({ ...initial }); },
    destroy() { ctrl.destroy(); },
  };
}

// ---------- ch14 component: phonon lab ----------
function ssBoseN(x) { const xx = ssClamp(x, 0.02, 40); return 1 / (Math.exp(xx) - 1); }
function ssPhononState(s, fallback) {
  const f = fallback || { temp: 0.35, mode: 0 };
  const src = (s && typeof s === 'object') ? s : {};
  return {
    temp: ssClamp(src.temp !== undefined ? src.temp : f.temp, 0, 1),
    mode: Math.round(ssClamp(src.mode !== undefined ? src.mode : f.mode, 0, 1)),
  };
}
function ssPhononLab(parent, { x = 340, y = 150, w = 920, h = 545, init = {} } = {}) {
  const g = ssCardShell(parent, { x, y, w, h, title: '声子实验室：能级阶梯 + 玻色占据 + N/U 过程' });
  // ladder left
  T(g, '模式能级 (n+½)ħω', { x: 240, y: 104, size: 18, fill: SS_COL.dim, weight: 600, anchor: 'middle' });
  const rungs = [];
  for (let n = 0; n < 6; n++) {
    const y = 392 - n * 52;
    const ln = mk('line', { x1: 130, y1: y, x2: 350, y2: y, stroke: SS_COL.dim, 'stroke-width': 4.4 }, g);
    T(g, `n=${n}`, { x: 104, y: y + 6, size: 16, fill: SS_COL.dim, anchor: 'end' });
    rungs.push(ln);
  }
  const occTxt = T(g, '', { x: 240, y: 440, size: 19, fill: SS_COL.chalk, weight: 700, anchor: 'middle' });
  // N/U vector diagram right
  T(g, '三声子过程 q₁+q₂ → q₃', { x: 680, y: 104, size: 18, fill: SS_COL.dim, weight: 600, anchor: 'middle' });
  const bx = 540, by = 140, bs = 280;
  mk('rect', { x: bx, y: by, width: bs, height: bs, fill: SS_COL.beam, 'fill-opacity': 0.1, stroke: SS_COL.beam, 'stroke-width': 2.6 }, g);
  T(g, '布里渊区', { x: bx + bs / 2, y: by + 26, size: 16, fill: SS_COL.beam, anchor: 'middle' });
  const arrows = [SS_COL.good, SS_COL.warm, SS_COL.light].map(col =>
    mk('line', { stroke: col, 'stroke-width': 4.4, 'stroke-linecap': 'round' }, g));
  const nuTxt = T(g, '', { x: 680, y: 458, size: 19, fill: SS_COL.chalk, weight: 700, anchor: 'middle' });
  const tSlider = ssSliderRow(g, { label: '温度 kBT/ħω', y: h - 84, w, lo: 0, hi: 1, fmt: v => (v * 3).toFixed(1) });
  const mSlider = ssSliderRow(g, { label: '过程 N/U', y: h - 40, w, lo: 0, hi: 1, fmt: v => (v >= 0.5 ? 'U 倒逆' : 'N 正常'), color: SS_COL.bad });
  const initial = ssPhononState(init);
  let state = { ...initial };
  function render(next) {
    state = ssPhononState({ ...state, ...(next || {}) }, state);
    const { temp, mode } = state;
    const kT = temp * 3;
    const nbar = kT < 0.03 ? 0 : ssBoseN(1 / kT);
    const lit = Math.min(5, Math.round(nbar));
    rungs.forEach((ln, n) => ln.setAttribute('stroke', n <= lit ? SS_COL.light : SS_COL.dim));
    occTxt.textContent = `平均声子数 n̄ = ${nbar.toFixed(2)}`;
    const cx = bx + bs / 2, cy = by + bs / 2;
    const q1 = [0.55, -0.3], q2 = mode ? [0.6, 0.35] : [0.25, 0.45];
    let q3 = [q1[0] + q2[0], q1[1] + q2[1]];
    const folded = Math.abs(q3[0]) > 1 || Math.abs(q3[1]) > 1;
    if (folded) q3 = [q3[0] - Math.sign(q3[0]) * 2, q3[1]];
    const drawArrow = (ln, vx, vy) => {
      ln.setAttribute('x1', cx); ln.setAttribute('y1', cy);
      ln.setAttribute('x2', (cx + vx * bs / 2).toFixed(1));
      ln.setAttribute('y2', (cy - vy * bs / 2).toFixed(1));
    };
    drawArrow(arrows[0], q1[0], q1[1]);
    drawArrow(arrows[1], q2[0], q2[1]);
    drawArrow(arrows[2], q3[0], q3[1]);
    nuTxt.textContent = mode ? 'U 过程：减 G 折回，产热阻' : 'N 过程：不折回，不产热阻';
    nuTxt.setAttribute('fill', mode ? SS_COL.bad : SS_COL.good);
    tSlider.draw(temp); mSlider.draw(mode);
    return { ...state };
  }
  render({});
  let onChange = null;
  const emit = () => { if (onChange) onChange({ ...state }); };
  const ctrls = [
    ssBindKnob(tSlider.hit, { min: 0, max: 1, step: 0.02, getVal: () => state.temp, setVal: v => render({ temp: v }), trackX: tSlider.trackX, trackW: tSlider.trackW, pad: 16, onUpdate: emit }),
    ssBindKnob(mSlider.hit, { min: 0, max: 1, step: 1, getVal: () => state.mode, setVal: v => render({ mode: v }), trackX: mSlider.trackX, trackW: mSlider.trackW, pad: 16, onUpdate: emit }),
  ];
  return {
    g, getState: () => ({ ...state }), getTemp: () => state.temp,
    to(next) { return render(next || {}); },
    live(on = true, cb = null) { onChange = cb; ctrls.forEach(c => c.enable(!!on)); },
    reset() { return render({ ...initial }); },
    destroy() { ctrls.forEach(c => c.destroy()); },
  };
}

// ---------- ch15 component: Bloch wave assembly ----------
function ssBlochState(s, fallback) {
  const f = fallback || { k: 0.6, phase: 0 };
  const src = (s && typeof s === 'object') ? s : {};
  return {
    k: ssClamp(src.k !== undefined ? src.k : f.k, 0.1, 2.4),
    phase: Number.isFinite(src.phase) ? src.phase : f.phase,
  };
}
function ssBlochWave(parent, { x = 340, y = 150, w = 920, h = 545, init = {} } = {}) {
  const g = ssCardShell(parent, { x, y, w, h, title: '布洛赫波拼装：平面波 × 周期调幅' });
  const rows = [
    ['平面波 e^{ikx}', 150, SS_COL.beam],
    ['调幅 u_k(x)（晶格周期）', 262, SS_COL.warm],
    ['布洛赫波 ψ_k 与 |ψ_k|²', 392, SS_COL.good],
  ];
  const curves = rows.map(([label, ry, col]) => {
    T(g, label, { x: 78, y: ry - 52, size: 18, fill: col, weight: 700 });
    mk('line', { x1: 110, y1: ry, x2: w - 90, y2: ry, stroke: SS_COL.dim, 'stroke-width': 1.6, 'stroke-opacity': 0.5 }, g);
    return mk('path', { d: '', stroke: col, 'stroke-width': 3.6, fill: 'none' }, g);
  });
  const dens = mk('path', { d: '', stroke: SS_COL.light, 'stroke-width': 3, fill: SS_COL.light, 'fill-opacity': 0.18 }, g);
  for (let i = 0; i < 7; i++) {
    const px = 150 + i * ((w - 300) / 6);
    mk('circle', { cx: px, cy: 470, r: 13, fill: SS_COL.warm, stroke: SS_COL.board, 'stroke-width': 2.2 }, g);
  }
  T(g, '离子实', { x: 150, y: 512, size: 16, fill: SS_COL.dim });
  const kSlider = ssSliderRow(g, { label: '波矢 k', y: h - 40, w, lo: 0.1, hi: 2.4, fmt: v => v.toFixed(2) });
  const initial = ssBlochState(init);
  let state = { ...initial };
  function render(next) {
    state = ssBlochState({ ...state, ...(next || {}) }, state);
    const { k, phase } = state;
    const x0 = 110, x1 = w - 90, cells = 6;
    const mkPts = (ry, fn, amp) => {
      const pts = [];
      for (let i = 0; i <= 220; i++) {
        const u = i / 220;
        pts.push([x0 + u * (x1 - x0), ry - fn(u) * amp]);
      }
      return ssPtsToD(pts, a => a, b => b);
    };
    const mod = u => 0.62 + 0.38 * Math.cos(u * cells * Math.PI * 2);
    curves[0].setAttribute('d', mkPts(150, u => Math.cos(u * k * 14 - phase), 40));
    curves[1].setAttribute('d', mkPts(262, u => mod(u) - 0.62, 78));
    curves[2].setAttribute('d', mkPts(392, u => Math.cos(u * k * 14 - phase) * mod(u), 52));
    const dPts = [];
    for (let i = 0; i <= 220; i++) {
      const u = i / 220;
      dPts.push([x0 + u * (x1 - x0), 392 - Math.pow(mod(u), 2) * 52]);
    }
    dens.setAttribute('d', ssPtsToD(dPts, a => a, b => b) + ` L${x1} 392 L${x0} 392 Z`);
    kSlider.draw(k);
    return { ...state };
  }
  render({});
  let onChange = null;
  const emit = () => { if (onChange) onChange({ ...state }); };
  const ctrl = ssBindKnob(kSlider.hit, { min: 0.1, max: 2.4, step: 0.05, getVal: () => state.k, setVal: v => render({ k: v }), trackX: kSlider.trackX, trackW: kSlider.trackW, pad: 16, onUpdate: emit });
  return {
    g, getState: () => ({ ...state }), getK: () => state.k,
    to(next) { return render(next || {}); },
    live(on = true, cb = null) { onChange = cb; ctrl.enable(!!on); },
    reset() { return render({ ...initial }); },
    destroy() { ctrl.destroy(); },
  };
}

// ---------- ch16 component: Fermi sea / DOS ----------
function ssDOS(dim, E) {
  const e = Math.max(0.001, E);
  if (dim === 3) return Math.sqrt(e);
  if (dim === 2) return 0.72;
  return Math.min(2.2, 0.55 / Math.sqrt(e));
}
function ssFermiSeaState(s, fallback) {
  const f = fallback || { temp: 0, dim: 3 };
  const src = (s && typeof s === 'object') ? s : {};
  return {
    temp: ssClamp(src.temp !== undefined ? src.temp : f.temp, 0, 1),
    dim: Math.round(ssClamp(src.dim !== undefined ? src.dim : f.dim, 1, 3)),
  };
}
function ssFermiSea(parent, { x = 340, y = 150, w = 920, h = 545, init = {} } = {}) {
  const g = ssCardShell(parent, { x, y, w, h, title: '自由电子气：态密度 × 费米占据' });
  const plot = { x: 120, y: 104, w: w - 260, h: 300 };
  mk('line', { x1: plot.x, y1: plot.y + plot.h, x2: plot.x + plot.w, y2: plot.y + plot.h, stroke: SS_COL.dim, 'stroke-width': 2.2 }, g);
  mk('line', { x1: plot.x, y1: plot.y, x2: plot.x, y2: plot.y + plot.h, stroke: SS_COL.dim, 'stroke-width': 2.2 }, g);
  T(g, 'E →', { x: plot.x + plot.w, y: plot.y + plot.h + 32, size: 17, fill: SS_COL.dim, anchor: 'end' });
  const EF = 0.62;
  const efX = plot.x + EF * plot.w;
  mk('line', { x1: efX, y1: plot.y, x2: efX, y2: plot.y + plot.h, stroke: SS_COL.light, 'stroke-width': 2.6, 'stroke-dasharray': '7 5' }, g);
  T(g, 'EF', { x: efX, y: plot.y + plot.h + 32, size: 19, fill: SS_COL.light, weight: 700, anchor: 'middle' });
  const fillPath = mk('path', { d: '', fill: SS_COL.beam, 'fill-opacity': 0.4, stroke: 'none' }, g);
  const dosCurve = mk('path', { d: '', stroke: SS_COL.beam, 'stroke-width': 3.8, fill: 'none' }, g);
  const read1 = T(g, '', { x: 78, y: h - 128, size: 19, fill: SS_COL.chalk, weight: 600 });
  const tSlider = ssSliderRow(g, { label: '温度', y: h - 84, w, lo: 0, hi: 1, fmt: v => `${Math.round(v * 100)}%` });
  const dSlider = ssSliderRow(g, { label: '维度', y: h - 40, w, lo: 1, hi: 3, fmt: v => `${Math.round(v)}D`, color: SS_COL.good });
  const initial = ssFermiSeaState(init);
  let state = { ...initial };
  function render(next) {
    state = ssFermiSeaState({ ...state, ...(next || {}) }, state);
    const { temp, dim } = state;
    const kT = 0.008 + temp * 0.11;
    const dosPts = [], fillPts = [];
    for (let i = 0; i <= 160; i++) {
      const u = i / 160, E = u * 1.45;
      const dos = ssDOS(dim, E);
      const f = ssFermiF(E, EF * 1.45, kT);
      dosPts.push([plot.x + u * plot.w, plot.y + plot.h - Math.min(1.25, dos) * (plot.h - 40) * 0.78]);
      fillPts.push([plot.x + u * plot.w, plot.y + plot.h - Math.min(1.25, dos * f) * (plot.h - 40) * 0.78]);
    }
    dosCurve.setAttribute('d', ssPtsToD(dosPts, a => a, b => b));
    fillPath.setAttribute('d', ssPtsToD(fillPts, a => a, b => b) + ` L${plot.x + plot.w} ${plot.y + plot.h} L${plot.x} ${plot.y + plot.h} Z`);
    const shape = dim === 3 ? 'g(E) ∝ √E' : dim === 2 ? 'g(E) = 常数（台阶）' : 'g(E) ∝ 1/√E（带边发散）';
    read1.textContent = `${dim}D：${shape}；填充 = g(E)·f(E)${temp > 0.05 ? '，EF 附近抹平' : '，T=0 填满 EF 以下'}`;
    tSlider.draw(temp); dSlider.draw(dim);
    return { ...state };
  }
  render({});
  let onChange = null;
  const emit = () => { if (onChange) onChange({ ...state }); };
  const ctrls = [
    ssBindKnob(tSlider.hit, { min: 0, max: 1, step: 0.02, getVal: () => state.temp, setVal: v => render({ temp: v }), trackX: tSlider.trackX, trackW: tSlider.trackW, pad: 16, onUpdate: emit }),
    ssBindKnob(dSlider.hit, { min: 1, max: 3, step: 1, getVal: () => state.dim, setVal: v => render({ dim: v }), trackX: dSlider.trackX, trackW: dSlider.trackW, pad: 16, onUpdate: emit }),
  ];
  return {
    g, getState: () => ({ ...state }), getTemp: () => state.temp,
    to(next) { return render(next || {}); },
    live(on = true, cb = null) { onChange = cb; ctrls.forEach(c => c.enable(!!on)); },
    reset() { return render({ ...initial }); },
    destroy() { ctrls.forEach(c => c.destroy()); },
  };
}

// ---------- ch17 component: nearly-free gap ----------
function ssNearlyFreeE(k, V, sign) {
  // two-band model near zone boundary k=1 (units pi/a), Tn=1
  const d = k - 1;
  const mid = 1 + d * d;
  const split = Math.sqrt(V * V + 4 * d * d);
  return mid + sign * split;
}
function ssNearlyState(s, fallback) {
  const f = fallback || { V: 0.25 };
  const src = (s && typeof s === 'object') ? s : {};
  return { V: ssClamp(src.V !== undefined ? src.V : f.V, 0, 0.6) };
}
function ssNearlyFree(parent, { x = 340, y = 150, w = 920, h = 545, init = {} } = {}) {
  const g = ssCardShell(parent, { x, y, w, h, title: '近自由电子：区边界能隙 2|V₁|' });
  const plot = { x: 120, y: 96, w: 520, h: 320 };
  mk('line', { x1: plot.x, y1: plot.y + plot.h, x2: plot.x + plot.w, y2: plot.y + plot.h, stroke: SS_COL.dim, 'stroke-width': 2.2 }, g);
  const zbX = plot.x + plot.w / 2;
  mk('line', { x1: zbX, y1: plot.y, x2: zbX, y2: plot.y + plot.h, stroke: SS_COL.bad, 'stroke-width': 2.4, 'stroke-dasharray': '7 5' }, g);
  T(g, '区边界 π/a', { x: zbX, y: plot.y + plot.h + 32, size: 17, fill: SS_COL.bad, weight: 700, anchor: 'middle' });
  T(g, 'E', { x: plot.x - 16, y: plot.y + 8, size: 19, fill: SS_COL.dim, weight: 700, anchor: 'end' });
  const freePts = [];
  for (let i = 0; i <= 120; i++) {
    const k = 0.35 + (i / 120) * 1.3;
    freePts.push([plot.x + ((k - 0.35) / 1.3) * plot.w, plot.y + plot.h - (k * k / 2.6) * plot.h]);
  }
  mk('path', { d: ssPtsToD(freePts, a => a, b => b), stroke: SS_COL.dim, 'stroke-width': 2.6, fill: 'none', 'stroke-dasharray': '7 6' }, g);
  const upper = mk('path', { d: '', stroke: SS_COL.warm, 'stroke-width': 4, fill: 'none' }, g);
  const lower = mk('path', { d: '', stroke: SS_COL.good, 'stroke-width': 4, fill: 'none' }, g);
  const gapArrow = mk('line', { x1: zbX + 26, x2: zbX + 26, stroke: SS_COL.bad, 'stroke-width': 4 }, g);
  const gapTxt = T(g, '', { x: zbX + 42, y: plot.y + 120, size: 19, fill: SS_COL.bad, weight: 700 });
  // standing wave densities right
  T(g, '驻波电荷密度（补充图景）', { x: 800, y: 128, size: 17, fill: SS_COL.dim, weight: 600, anchor: 'middle' });
  const densLow = mk('path', { d: '', stroke: SS_COL.good, 'stroke-width': 3.4, fill: SS_COL.good, 'fill-opacity': 0.2 }, g);
  const densUp = mk('path', { d: '', stroke: SS_COL.warm, 'stroke-width': 3.4, fill: SS_COL.warm, 'fill-opacity': 0.2 }, g);
  for (let i = 0; i < 4; i++) {
    mk('circle', { cx: 690 + i * 74, cy: 430, r: 13, fill: SS_COL.dim }, g);
  }
  T(g, '下带边：堆在离子上', { x: 800, y: 272, size: 17, fill: SS_COL.good, anchor: 'middle' });
  T(g, '上带边：堆在离子间', { x: 800, y: 392, size: 17, fill: SS_COL.warm, anchor: 'middle' });
  const vSlider = ssSliderRow(g, { label: '势起伏 |V₁|', y: h - 40, w, lo: 0, hi: 0.6, fmt: v => v.toFixed(2) });
  const initial = ssNearlyState(init);
  let state = { ...initial };
  function render(next) {
    state = ssNearlyState({ ...state, ...(next || {}) }, state);
    const { V } = state;
    const mkBand = sign => {
      const pts = [];
      for (let i = 0; i <= 120; i++) {
        const k = 0.35 + (i / 120) * 1.3;
        const E = ssNearlyFreeE(k, V, sign) * 0.62;
        pts.push([plot.x + ((k - 0.35) / 1.3) * plot.w, plot.y + plot.h - (E / 2.6) * plot.h]);
      }
      return ssPtsToD(pts, a => a, b => b);
    };
    upper.setAttribute('d', mkBand(1));
    lower.setAttribute('d', mkBand(-1));
    const yUp = plot.y + plot.h - ((1 + V) * 0.62 / 2.6) * plot.h;
    const yLo = plot.y + plot.h - ((1 - V) * 0.62 / 2.6) * plot.h;
    gapArrow.setAttribute('y1', yUp.toFixed(1));
    gapArrow.setAttribute('y2', yLo.toFixed(1));
    gapArrow.setAttribute('opacity', V > 0.02 ? '1' : '0');
    gapTxt.textContent = V > 0.02 ? `禁带 ${(2 * V).toFixed(2)}` : 'V=0 无禁带';
    const dens = (baseY, onIon) => {
      const pts = [];
      for (let i = 0; i <= 120; i++) {
        const u = i / 120;
        const v = onIon ? Math.pow(Math.cos(u * Math.PI * 3), 2) : Math.pow(Math.sin(u * Math.PI * 3), 2);
        pts.push([690 + u * 222, baseY - v * 62]);
      }
      return ssPtsToD(pts, a => a, b => b) + ` L912 ${baseY} L690 ${baseY} Z`;
    };
    densLow.setAttribute('d', dens(262, true));
    densUp.setAttribute('d', dens(382, false));
    vSlider.draw(V);
    return { ...state };
  }
  render({});
  let onChange = null;
  const emit = () => { if (onChange) onChange({ ...state }); };
  const ctrl = ssBindKnob(vSlider.hit, { min: 0, max: 0.6, step: 0.02, getVal: () => state.V, setVal: v => render({ V: v }), trackX: vSlider.trackX, trackW: vSlider.trackW, pad: 16, onUpdate: emit });
  return {
    g, getState: () => ({ ...state }), getV: () => state.V,
    to(next) { return render(next || {}); },
    live(on = true, cb = null) { onChange = cb; ctrl.enable(!!on); },
    reset() { return render({ ...initial }); },
    destroy() { ctrl.destroy(); },
  };
}

// ---------- ch18 component: tight binding ----------
function ssTightE(kx, ky, J) { return -2 * J * (Math.cos(kx) + Math.cos(ky)); }
function ssTightState(s, fallback) {
  const f = fallback || { J: 0.35 };
  const src = (s && typeof s === 'object') ? s : {};
  return { J: ssClamp(src.J !== undefined ? src.J : f.J, 0, 1) };
}
function ssTightBinding(parent, { x = 340, y = 150, w = 920, h = 545, init = {} } = {}) {
  const g = ssCardShell(parent, { x, y, w, h, title: '紧束缚：能级展宽成带 + s 带余弦面' });
  // levels broadening left
  T(g, '原子能级 → 能带', { x: 250, y: 104, size: 18, fill: SS_COL.dim, weight: 600, anchor: 'middle' });
  const levels = [];
  for (let i = 0; i < 9; i++) levels.push(mk('line', { x1: 140, x2: 360, stroke: SS_COL.beam, 'stroke-width': 3.6 }, g));
  const bandRect = mk('rect', { x: 140, width: 220, fill: SS_COL.beam, 'fill-opacity': 0.16, stroke: SS_COL.beam, 'stroke-width': 2.4 }, g);
  const widthTxt = T(g, '', { x: 250, y: 452, size: 19, fill: SS_COL.chalk, weight: 700, anchor: 'middle' });
  // contour right: E(kx,ky) heat dots
  T(g, '正方格子 s 带等高线（Γ 中心）', { x: 680, y: 104, size: 17, fill: SS_COL.dim, weight: 600, anchor: 'middle' });
  const dots = [];
  const grid = 15, gx = 540, gy = 140, gs = 280;
  for (let i = 0; i < grid; i++) for (let j = 0; j < grid; j++) {
    dots.push({ i, j, el: mk('circle', { cx: gx + (i / (grid - 1)) * gs, cy: gy + (j / (grid - 1)) * gs, r: 8.5 }, g) });
  }
  T(g, 'Γ', { x: gx + gs / 2 + 14, y: gy + gs / 2 + 22, size: 18, fill: SS_COL.chalk, weight: 700 });
  T(g, 'M', { x: gx + gs + 12, y: gy + 8, size: 18, fill: SS_COL.dim, weight: 700 });
  const jSlider = ssSliderRow(g, { label: '交叠积分 J₁', y: h - 40, w, lo: 0, hi: 1, fmt: v => v.toFixed(2) });
  const initial = ssTightState(init);
  let state = { ...initial };
  function render(next) {
    state = ssTightState({ ...state, ...(next || {}) }, state);
    const { J } = state;
    const midY = 278, half = J * 150;
    levels.forEach((ln, i) => {
      const y = midY + (i / 8 - 0.5) * 2 * half;
      ln.setAttribute('y1', y.toFixed(1)); ln.setAttribute('y2', y.toFixed(1));
      ln.setAttribute('opacity', J < 0.03 && i !== 4 ? '0.15' : '0.9');
    });
    bandRect.setAttribute('y', (midY - half).toFixed(1));
    bandRect.setAttribute('height', Math.max(2, 2 * half).toFixed(1));
    widthTxt.textContent = J < 0.03 ? 'J₁≈0：分立原子能级' : `带宽 8|J₁| = ${(8 * J).toFixed(2)}`;
    dots.forEach(({ i, j, el }) => {
      const kx = (i / (grid - 1) - 0.5) * 2 * Math.PI;
      const ky = (j / (grid - 1) - 0.5) * 2 * Math.PI;
      const E = ssTightE(kx, ky, Math.max(J, 0.001));
      const t = ssClamp((E / (4 * Math.max(J, 0.001)) + 1) / 2, 0, 1);
      el.setAttribute('fill', t < 0.5 ? SS_COL.beam : SS_COL.warm);
      el.setAttribute('fill-opacity', String(0.25 + Math.abs(t - 0.5) * 1.4));
    });
    jSlider.draw(J);
    return { ...state };
  }
  render({});
  let onChange = null;
  const emit = () => { if (onChange) onChange({ ...state }); };
  const ctrl = ssBindKnob(jSlider.hit, { min: 0, max: 1, step: 0.02, getVal: () => state.J, setVal: v => render({ J: v }), trackX: jSlider.trackX, trackW: jSlider.trackW, pad: 16, onUpdate: emit });
  return {
    g, getState: () => ({ ...state }), getJ: () => state.J,
    to(next) { return render(next || {}); },
    live(on = true, cb = null) { onChange = cb; ctrl.enable(!!on); },
    reset() { return render({ ...initial }); },
    destroy() { ctrl.destroy(); },
  };
}

// ---------- ch19 component: band filling judge ----------
const SS_FILL_CASES = [
  { name: 'Na 钠', raw: '3s 带半满', rawVerdict: '导体', fixed: '无修正需要', verdict: '导体' },
  { name: 'Mg 镁', raw: '3s 带满带', rawVerdict: '绝缘体？', fixed: '3s/3p 带交叠', verdict: '导体' },
  { name: 'Si 硅', raw: '3p 带不满', rawVerdict: '导体？', fixed: 'sp³ 杂化分价带/导带', verdict: '半导体' },
];
function ssFillState(s, fallback) {
  const f = fallback || { mat: 0, fix: 0 };
  const src = (s && typeof s === 'object') ? s : {};
  return {
    mat: Math.round(ssClamp(src.mat !== undefined ? src.mat : f.mat, 0, 2)),
    fix: Math.round(ssClamp(src.fix !== undefined ? src.fix : f.fix, 0, 1)),
  };
}
function ssFillJudge(parent, { x = 340, y = 150, w = 920, h = 545, init = {} } = {}) {
  const g = ssCardShell(parent, { x, y, w, h, title: '填充判据台：计数 + 交叠/杂化修正' });
  // two bands with water level
  const bx = 300, bw = 320;
  const lower = mk('rect', { x: bx, y: 300, width: bw, height: 110, fill: SS_COL.beam, 'fill-opacity': 0.25, stroke: SS_COL.beam, 'stroke-width': 2.6 }, g);
  const upper = mk('rect', { x: bx, y: 150, width: bw, height: 110, fill: SS_COL.warm, 'fill-opacity': 0.18, stroke: SS_COL.warm, 'stroke-width': 2.6 }, g);
  const fillLow = mk('rect', { x: bx, width: bw, fill: SS_COL.beam, 'fill-opacity': 0.75 }, g);
  const fillUp = mk('rect', { x: bx, width: bw, fill: SS_COL.warm, 'fill-opacity': 0.75 }, g);
  T(g, '下带', { x: bx - 24, y: 362, size: 19, fill: SS_COL.beam, weight: 700, anchor: 'end' });
  T(g, '上带', { x: bx - 24, y: 212, size: 19, fill: SS_COL.warm, weight: 700, anchor: 'end' });
  const gapTxt = T(g, '', { x: bx + bw / 2, y: 288, size: 18, fill: SS_COL.bad, weight: 700, anchor: 'middle' });
  const matTxt = T(g, '', { x: 760, y: 220, size: 27, fill: SS_COL.chalk, weight: 700, anchor: 'middle' });
  const rawTxt = T(g, '', { x: 760, y: 282, size: 20, fill: SS_COL.dim, anchor: 'middle' });
  const fixTxt = T(g, '', { x: 760, y: 332, size: 20, fill: SS_COL.good, anchor: 'middle' });
  const verdictTxt = T(g, '', { x: 760, y: 408, size: 30, fill: SS_COL.light, weight: 700, anchor: 'middle' });
  const mSlider = ssSliderRow(g, { label: '材料 Na/Mg/Si', y: h - 84, w, lo: 0, hi: 2, fmt: v => ['Na', 'Mg', 'Si'][Math.round(v)] });
  const fSlider = ssSliderRow(g, { label: '交叠/杂化修正', y: h - 40, w, lo: 0, hi: 1, fmt: v => (v >= 0.5 ? '开' : '关'), color: SS_COL.good });
  const initial = ssFillState(init);
  let state = { ...initial };
  function render(next) {
    state = ssFillState({ ...state, ...(next || {}) }, state);
    const { mat, fix } = state;
    const c = SS_FILL_CASES[mat];
    // fill fractions: Na half lower; Mg full lower (+overlap upper part); Si raw partial upper, fixed full lower empty upper
    let lowFrac = 0.5, upFrac = 0, overlap = false;
    if (mat === 1) { lowFrac = 1; upFrac = fix ? 0.35 : 0; overlap = !!fix; }
    if (mat === 2) { lowFrac = fix ? 1 : 0.75; upFrac = fix ? 0 : 0.33; }
    fillLow.setAttribute('y', String(300 + 110 * (1 - lowFrac)));
    fillLow.setAttribute('height', String(110 * lowFrac));
    fillUp.setAttribute('y', String(150 + 110 * (1 - upFrac)));
    fillUp.setAttribute('height', String(110 * upFrac));
    upper.setAttribute('y', overlap ? '196' : '150');
    fillUp.setAttribute('y', String((overlap ? 196 : 150) + 110 * (1 - upFrac)));
    gapTxt.textContent = overlap ? '能带交叠，无禁带' : '禁带';
    matTxt.textContent = c.name;
    rawTxt.textContent = `计数：${c.raw} → ${c.rawVerdict}`;
    fixTxt.textContent = fix ? `修正：${c.fixed}` : '修正：关（结论可能反转！）';
    verdictTxt.textContent = fix || mat === 0 ? `判定：${c.verdict}` : `误判：${c.rawVerdict}`;
    verdictTxt.setAttribute('fill', fix || mat === 0 ? SS_COL.good : SS_COL.bad);
    mSlider.draw(mat); fSlider.draw(fix);
    return { ...state };
  }
  render({});
  let onChange = null;
  const emit = () => { if (onChange) onChange({ ...state }); };
  const ctrls = [
    ssBindKnob(mSlider.hit, { min: 0, max: 2, step: 1, getVal: () => state.mat, setVal: v => render({ mat: v }), trackX: mSlider.trackX, trackW: mSlider.trackW, pad: 16, onUpdate: emit }),
    ssBindKnob(fSlider.hit, { min: 0, max: 1, step: 1, getVal: () => state.fix, setVal: v => render({ fix: v }), trackX: fSlider.trackX, trackW: fSlider.trackW, pad: 16, onUpdate: emit }),
  ];
  return {
    g, getState: () => ({ ...state }), getMat: () => state.mat,
    to(next) { return render(next || {}); },
    live(on = true, cb = null) { onChange = cb; ctrls.forEach(c => c.enable(!!on)); },
    reset() { return render({ ...initial }); },
    destroy() { ctrls.forEach(c => c.destroy()); },
  };
}

// ---------- ch20/21 component: E-k probe (velocity + effective mass) ----------
function ssBandE(k) { return 1 - Math.cos(ssClamp(k, -Math.PI, Math.PI)); }
function ssBandV(k) { return Math.sin(ssClamp(k, -Math.PI, Math.PI)); }
function ssBandCurv(k) { return Math.cos(ssClamp(k, -Math.PI, Math.PI)); }
function ssProbeState(s, fallback) {
  const f = fallback || { k: 0.5, B: 0.4 };
  const src = (s && typeof s === 'object') ? s : {};
  return {
    k: ssClamp(src.k !== undefined ? src.k : f.k, -Math.PI, Math.PI),
    B: ssClamp(src.B !== undefined ? src.B : f.B, 0, 1),
  };
}
function ssBandProbe(parent, { x = 340, y = 150, w = 920, h = 545, init = {} } = {}) {
  const g = ssCardShell(parent, { x, y, w, h, title: 'E–k 探针：斜率给速度，曲率给有效质量' });
  const plot = { x: 120, y: 96, w: 540, h: 300 };
  mk('line', { x1: plot.x, y1: plot.y + plot.h, x2: plot.x + plot.w, y2: plot.y + plot.h, stroke: SS_COL.dim, 'stroke-width': 2.2 }, g);
  T(g, 'E(k)', { x: plot.x - 14, y: plot.y + 8, size: 18, fill: SS_COL.dim, weight: 700, anchor: 'end' });
  T(g, '-π/a', { x: plot.x, y: plot.y + plot.h + 30, size: 16, fill: SS_COL.dim, anchor: 'middle' });
  T(g, '0', { x: plot.x + plot.w / 2, y: plot.y + plot.h + 30, size: 16, fill: SS_COL.dim, anchor: 'middle' });
  T(g, 'π/a', { x: plot.x + plot.w, y: plot.y + plot.h + 30, size: 16, fill: SS_COL.dim, anchor: 'middle' });
  const pts = [];
  for (let i = 0; i <= 140; i++) {
    const k = -Math.PI + (i / 140) * 2 * Math.PI;
    pts.push([plot.x + (i / 140) * plot.w, plot.y + plot.h - (ssBandE(k) / 2.15) * plot.h]);
  }
  mk('path', { d: ssPtsToD(pts, a => a, b => b), stroke: SS_COL.beam, 'stroke-width': 4.2, fill: 'none' }, g);
  const tangent = mk('line', { stroke: SS_COL.light, 'stroke-width': 3, 'stroke-dasharray': '7 5' }, g);
  const dot = mk('circle', { r: 12, fill: SS_COL.light, stroke: SS_COL.board, 'stroke-width': 2.5 }, g);
  const read1 = T(g, '', { x: 720, y: 190, size: 20, fill: SS_COL.chalk, weight: 700 });
  const read2 = T(g, '', { x: 720, y: 242, size: 20, fill: SS_COL.chalk, weight: 700 });
  const read3 = T(g, '', { x: 720, y: 294, size: 18, fill: SS_COL.dim });
  const read4 = T(g, '', { x: 720, y: 344, size: 18, fill: SS_COL.dim });
  // cyclotron orbit mini
  const orbit = mk('circle', { cx: 790, cy: 430, fill: 'none', stroke: SS_COL.good, 'stroke-width': 3 }, g);
  const eDot = mk('circle', { r: 9, fill: SS_COL.good }, g);
  T(g, '回旋轨道（B 滑杆）', { x: 760, y: 512, size: 16, fill: SS_COL.dim, anchor: 'middle' });
  const kSlider = ssSliderRow(g, { label: '波矢 k', y: h - 84, w, lo: -Math.PI, hi: Math.PI, fmt: v => `${(v / Math.PI).toFixed(2)}π` });
  const bSlider = ssSliderRow(g, { label: '磁场 B', y: h - 40, w, lo: 0, hi: 1, fmt: v => `${Math.round(v * 100)}%`, color: SS_COL.good });
  const initial = ssProbeState(init);
  let state = { ...initial };
  function render(next) {
    state = ssProbeState({ ...state, ...(next || {}) }, state);
    const { k, B } = state;
    const px = plot.x + ((k + Math.PI) / (2 * Math.PI)) * plot.w;
    const py = plot.y + plot.h - (ssBandE(k) / 2.15) * plot.h;
    dot.setAttribute('cx', px.toFixed(1)); dot.setAttribute('cy', py.toFixed(1));
    const slope = ssBandV(k) * 0.62;
    tangent.setAttribute('x1', (px - 90).toFixed(1));
    tangent.setAttribute('y1', (py + slope * 90).toFixed(1));
    tangent.setAttribute('x2', (px + 90).toFixed(1));
    tangent.setAttribute('y2', (py - slope * 90).toFixed(1));
    const curv = ssBandCurv(k);
    read1.textContent = `v ∝ dE/dk = ${ssBandV(k).toFixed(2)}`;
    read2.textContent = Math.abs(curv) < 0.08 ? 'm* → ∞（拐点）' : `m* ∝ 1/cos(ka) = ${(1 / curv).toFixed(2)}`;
    read2.setAttribute('fill', curv < -0.08 ? SS_COL.bad : SS_COL.good);
    read3.textContent = Math.abs(k) < 0.25 ? '带底：m* > 0' : Math.abs(Math.abs(k) - Math.PI) < 0.35 ? '带顶：m* < 0' : Math.abs(Math.abs(k) - Math.PI / 2) < 0.25 ? '拐点：曲率为零' : '带中：曲率渐变';
    const omegaC = B * 2.4;
    read4.textContent = `ωc = |e|B/m*（相对 ${omegaC.toFixed(2)}）`;
    const R = 58 - B * 34;
    orbit.setAttribute('r', R.toFixed(1));
    eDot.setAttribute('cx', (790 + R).toFixed(1));
    eDot.setAttribute('cy', '430');
    kSlider.draw(k); bSlider.draw(B);
    return { ...state };
  }
  render({});
  let onChange = null;
  const emit = () => { if (onChange) onChange({ ...state }); };
  const ctrls = [
    ssBindKnob(kSlider.hit, { min: -Math.PI, max: Math.PI, step: 0.05, getVal: () => state.k, setVal: v => render({ k: v }), trackX: kSlider.trackX, trackW: kSlider.trackW, pad: 16, onUpdate: emit }),
    ssBindKnob(bSlider.hit, { min: 0, max: 1, step: 0.02, getVal: () => state.B, setVal: v => render({ B: v }), trackX: bSlider.trackX, trackW: bSlider.trackW, pad: 16, onUpdate: emit }),
  ];
  return {
    g, getState: () => ({ ...state }), getK: () => state.k,
    to(next) { return render(next || {}); },
    live(on = true, cb = null) { onChange = cb; ctrls.forEach(c => c.enable(!!on)); },
    reset() { return render({ ...initial }); },
    destroy() { ctrls.forEach(c => c.destroy()); },
  };
}

// Node-only export for boundary/reset self-tests; inert in the browser.
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { ssClamp, ssKnobFrac, ssChainOmega, ssChainAmpRatio, ssChainGap, ssChainState, ssPhotoK, ssPhotoState, ssSlitIntensity, ssSlitState, ssHermite, ssOscPsi, ssWaveState, ssTunnelT, ssTunnelState, ssOrbitalW, ssRadialP, ssOrbitalState, ssMixCoeff, ssStarkSplit, ssPerturbState, ssCountW, ssCountingState, SS_COUNT_DISTS, SS_COUNT_G, ssDistF, ssFermiF, ssFermiState, ssMorseU, ssMorseF, ssBondState, ssMillerState, ssMillerIntercepts, ssBZState, ssBZOnBoundary, ssChainOmega1, ssChainWaveState, ssBoseN, ssPhononState, ssBlochState, ssDOS, ssFermiSeaState, ssNearlyFreeE, ssNearlyState, ssTightE, ssTightState, SS_FILL_CASES, ssFillState, ssBandE, ssBandV, ssBandCurv, ssProbeState };
}
