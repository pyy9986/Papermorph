// Shared Semiconductor Physics interactive components for 《半导体物理基础》.
// Loaded right after engine.js + mathjax.js. Globals prefixed SP_ / sp* to avoid engine clashes.
// Every explorer supports deterministic .to(v) (animation / seek replay) and .live(on, cb)
// (pointer + keyboard slider), following the icfab.js / vlsi.js component contract.
'use strict';

const SP_COL = {
  warm: '#f4a48c',   // holes / heat / metal / warm accent
  beam: '#86c9e8',   // electrons / field / cold accent
  light: '#f3c95c',  // highlight / photons / Fermi level
  good: '#8fd6b0',   // correct / optimal / conformal
  bad: '#e88686',    // defect / recombination / violation
  purp: '#bba8ee',   // dielectric / helper
  si: '#6d847c',     // silicon substrate
  dim: '#b5c4be',    // axes / captions
  chalk: '#f2efe6',  // primary ink
  card: '#243530',   // card background
};

function spClamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function spPts(pts, px, py) {
  return pts.map(([a, b], i) => `${i ? 'L' : 'M'}${px(a).toFixed(1)} ${py(b).toFixed(1)}`).join(' ');
}
function spSample(fn, x0, x1, n = 90) {
  const pts = [];
  for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n; pts.push([x, fn(x)]); }
  return pts;
}
// Deterministic pseudo-random in [0,1) from an integer seed (seek replay must be stable).
function spRand(seed) { const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }

function spHeader(p, kicker, title, t0 = 0.08) {
  const g = G(p, { o: 0, y: -8 });
  T(g, kicker, { x: 84, y: 64, size: 19, fill: SP_COL.dim, weight: 600 });
  T(g, title, { x: 84, y: 106, size: 35, fill: SP_COL.chalk, weight: 700 });
  tw(g, { o: 1, y: 0 }, t0, 0.42, out);
  return g;
}
function spCard(p, x, y, w, h, stroke, t0 = 0.15) {
  const g = G(p, { o: 0, y: 10 });
  mk('rect', { x, y, width: w, height: h, rx: 14, fill: SP_COL.card, stroke: stroke || SP_COL.dim, 'stroke-width': 2.2, 'stroke-opacity': 0.6 }, g);
  tw(g, { o: 1, y: 0 }, t0, 0.42, out);
  return g;
}
function spArrow(parent, x1, y1, x2, y2, { color = SP_COL.light, width = 2.6, head = 10, dash = '' } = {}) {
  const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1;
  const ux = dx / len, uy = dy / len;
  const bx = x2 - ux * head, by = y2 - uy * head;
  const px = -uy * head * 0.48, py = ux * head * 0.48;
  const g = G(parent);
  const attrs = { x1, y1, x2: bx, y2: by, stroke: color, 'stroke-width': width, 'stroke-linecap': 'round' };
  if (dash) attrs['stroke-dasharray'] = dash;
  mk('line', attrs, g);
  mk('polygon', { points: `${x2.toFixed(1)},${y2.toFixed(1)} ${(bx + px).toFixed(1)},${(by + py).toFixed(1)} ${(bx - px).toFixed(1)},${(by - py).toFixed(1)}`, fill: color }, g);
  return g;
}

// Horizontal slider knob binding: deterministic .to() plus live pointer/keyboard (icfab contract).
function spBindKnob(hitEl, { min, max, step = 0.05, getVal, setVal, trackX, trackW, onUpdate }) {
  let active = false, pointerId = null;
  const quant = v => Math.round(spClamp(v, min, max) / step) * step;
  const fromClientX = clientX => {
    const rect = hitEl.getBoundingClientRect();
    if (!rect.width) return getVal();
    const pad = 18 / (trackW + 36) * rect.width;
    const frac = spClamp((clientX - rect.left - pad) / Math.max(1, rect.width - 2 * pad), 0, 1);
    return quant(min + frac * (max - min));
  };
  const apply = v => { setVal(v); if (onUpdate) onUpdate(v); };
  const onDown = e => {
    if (!active) return;
    pointerId = e.pointerId;
    try { hitEl.setPointerCapture(pointerId); } catch (_) {}
    apply(fromClientX(e.clientX)); e.preventDefault();
  };
  const onMove = e => { if (active && pointerId === e.pointerId) { apply(fromClientX(e.clientX)); e.preventDefault(); } };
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

// Quiz task wrapper for slider explorers (Papermorph quiz build(body, api) contract).
function spSliderTask(fig, { getVal, step = 0.05, min = 0, max = 1, format, predicate, why, hintMsg, answerVal, hint }) {
  return (body, api) => {
    const status = document.createElement('div');
    status.style.cssText = 'margin:8px 0 4px;font-size:17px;color:#b5c4be;';
    const updateStatus = () => { status.textContent = format(getVal()); };
    body.appendChild(status);
    fig.live(true, updateStatus);
    updateStatus();
    return {
      check() { const ok = !!predicate(getVal()); api.grade(ok, ok ? why : hintMsg); },
      reveal() { fig.to(answerVal); updateStatus(); },
      lock() { fig.live(false); },
      key(e) {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
          e.preventDefault();
          fig.to(Math.max(min, Math.round((getVal() - step) * 1000) / 1000)); updateStatus(); return true;
        }
        if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
          e.preventDefault();
          fig.to(Math.min(max, Math.round((getVal() + step) * 1000) / 1000)); updateStatus(); return true;
        }
        return false;
      },
      hint: hint || '拖动图上滑块或按 ← / → 调整，按 Enter 检查',
    };
  };
}

// Explorer shell: card + title + optional slider + readout. draw(g, plot) builds the picture and
// returns render(v); plot = {x,y,w,h} is the drawing area above the readout/slider strip.
function spShell(parent, cfg, draw) {
  const { x = 748, y = 158, w = 768, h = 512, title = '', slider = null } = cfg;
  const g = G(parent, { x, y });
  mk('rect', { x: 0, y: 0, width: w, height: h, rx: 14, fill: SP_COL.card, stroke: SP_COL.dim, 'stroke-width': 2, 'stroke-opacity': 0.55 }, g);
  if (title) T(g, title, { x: 28, y: 28, size: 22, fill: SP_COL.chalk, weight: 700 });
  const plot = { x: 56, y: 62, w: w - 112, h: h - 196 };
  const renderInner = draw(g, plot) || (() => {});
  const readTxt = T(g, '', { x: w * 0.5, y: h - 58, size: 19, fill: SP_COL.chalk, weight: 600, anchor: 'middle' });
  let cur = slider ? slider.init : 0, lastKey = '', onChange = null, knobCtrl = null;
  let fillBar = null, knob = null;
  const trackX = 64, trackW = w - 128, trackY = h - 38;
  if (slider) {
    T(g, slider.label || '', { x: trackX, y: h - 124, size: 16, fill: SP_COL.dim, weight: 600 });
    mk('line', { x1: trackX, y1: trackY, x2: trackX + trackW, y2: trackY, stroke: SP_COL.dim, 'stroke-opacity': 0.35, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
    fillBar = mk('line', { x1: trackX, y1: trackY, x2: trackX, y2: trackY, stroke: SP_COL.light, 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
    knob = mk('circle', { cx: trackX, cy: trackY, r: 12, fill: SP_COL.light, stroke: COL.board, 'stroke-width': 3 }, g);
    const hitEl = mk('rect', { x: trackX - 18, y: trackY - 24, width: trackW + 36, height: 48, fill: 'transparent', class: 'sp-knob-hit' }, g);
    hitEl.setAttribute('role', 'slider');
    hitEl.setAttribute('aria-label', slider.label || '参数');
    const fmtEnd = v => `${Math.round(v * 100) / 100}${slider.unit || ''}`;
    T(g, fmtEnd(slider.min), { x: trackX, y: trackY + 30, size: 15, fill: SP_COL.dim, anchor: 'middle' });
    T(g, fmtEnd(slider.max), { x: trackX + trackW, y: trackY + 30, size: 15, fill: SP_COL.dim, anchor: 'middle' });
    knobCtrl = spBindKnob(hitEl, {
      min: slider.min, max: slider.max, step: slider.step || 0.05,
      getVal: () => cur, setVal: v => render(v), trackX, trackW,
      onUpdate: v => { if (onChange) onChange(v); },
    });
  }
  function render(vRaw) {
    const v = slider ? spClamp(Math.round(vRaw / (slider.step || 0.05)) * (slider.step || 0.05), slider.min, slider.max) : vRaw;
    const key = String(Math.round(v * 10000));
    if (key === lastKey) return;
    lastKey = key; cur = v;
    const readout = renderInner(v);
    if (typeof readout === 'string') readTxt.textContent = readout;
    if (slider && knob) {
      const frac = (v - slider.min) / (slider.max - slider.min);
      knob.setAttribute('cx', (trackX + frac * trackW).toFixed(1));
      fillBar.setAttribute('x2', (trackX + frac * trackW).toFixed(1));
    }
  }
  render(cur);
  return {
    g, getVal: () => cur, range: slider ? [slider.min, slider.max, slider.init] : null,
    to(v) { render(v); },
    live(on = true, cb = null) { onChange = cb; if (knobCtrl) knobCtrl.enable(on); },
    destroy() { if (knobCtrl) knobCtrl.destroy(); },
  };
}

function spAxes(g, plot, { xLab = '', yLab = '', xTicks = [], yTicks = [] } = {}) {
  const { x, y, w, h } = plot;
  for (let i = 1; i <= 4; i++) {
    mk('line', { x1: x + w * i / 4, y1: y, x2: x + w * i / 4, y2: y + h, stroke: SP_COL.dim, 'stroke-opacity': 0.13, 'stroke-width': 1.2 }, g);
    mk('line', { x1: x, y1: y + h * i / 4, x2: x + w, y2: y + h * i / 4, stroke: SP_COL.dim, 'stroke-opacity': 0.13, 'stroke-width': 1.2 }, g);
  }
  mk('path', { d: `M${x} ${y} V${y + h} H${x + w}`, stroke: SP_COL.chalk, 'stroke-width': 2.4, fill: 'none' }, g);
  xTicks.forEach(([frac, lab]) => T(g, lab, { x: x + w * frac, y: y + h + 28, size: 16, fill: SP_COL.dim, anchor: 'middle' }));
  yTicks.forEach(([frac, lab]) => T(g, lab, { x: x - 10, y: y + h - h * frac + 6, size: 16, fill: SP_COL.dim, anchor: 'end' }));
  if (xLab) T(g, xLab, { x: x + w * 0.5, y: y + h + 54, size: 18, fill: SP_COL.chalk, weight: 600, anchor: 'middle' });
  if (yLab) T(g, yLab, { x: x - 8, y: y - 12, size: 18, fill: SP_COL.chalk, weight: 600 });
}

// ---------- Curve registry: one physics picture per name, slider = the knob the narration turns ----------
const SP_CURVES = {
  sigmaScale: { xLab: 'log σ (S/cm)', yLab: '材料', x: [-18, 6], y: [0, 1],
    slider: { label: '电导率 log σ', min: -12, max: 6, step: 0.5, init: -2, unit: '' },
    series: () => [{ pts: [[-18, .5], [6, .5]], color: SP_COL.dim }],
    marker: v => [v, .5],
    readout: v => v < -8 ? '绝缘体区：载流子极少' : v > 3 ? '金属区：载流子极多且难调' : '半导体区：σ 可被掺杂/光/场大幅调控' },
  levelSplit: { xLab: '原子间距 a →', yLab: '能量 E', x: [0, 1], y: [0, 1],
    slider: { label: '原子靠近程度', min: 0, max: 1, step: 0.05, init: 0.2, unit: '' },
    series: v => [0.25, 0.55, 0.8].map((c, i) => ({ pts: spSample(x => c + (i - 1) * 0.16 * v * Math.sin(x * 9 + i), 0, 1, 40), color: [SP_COL.beam, SP_COL.light, SP_COL.warm][i] })),
    readout: v => v < 0.35 ? '间距大：分立原子能级' : '能级分裂展宽为允带，带间留下禁带' },
  ekCurve: { xLab: '波矢 k', yLab: 'E(k)', x: [-1, 1], y: [0, 1],
    slider: { label: 'k 点位置', min: -1, max: 1, step: 0.05, init: 0.3, unit: '' },
    series: () => [{ pts: spSample(k => 0.15 + 0.75 * k * k, -1, 1), color: SP_COL.beam },
                   { pts: spSample(k => 0.85 - 0.75 * k * k, -1, 1), color: SP_COL.warm }],
    marker: v => [v, 0.15 + 0.75 * v * v],
    readout: v => `群速度 ∝ 斜率 ${(1.5 * v).toFixed(2)} · 曲率决定有效质量 m*` },
  dosCurve: { xLab: '能量 E', yLab: 'g(E)', x: [0, 1], y: [0, 1],
    slider: { label: '能量位置', min: 0, max: 1, step: 0.05, init: 0.75, unit: '' },
    series: () => [{ pts: spSample(e => e < 0.35 ? Math.sqrt(Math.max(0, 0.35 - e)) * 1.4 : e > 0.65 ? Math.sqrt(e - 0.65) * 1.4 : 0, 0, 1), color: SP_COL.light }],
    marker: v => [v, v < 0.35 ? Math.sqrt(Math.max(0, 0.35 - v)) * 1.4 : v > 0.65 ? Math.sqrt(v - 0.65) * 1.4 : 0],
    readout: v => v > 0.35 && v < 0.65 ? '禁带内 g(E)=0：没有可住的状态' : '带边附近 g(E) ∝ √(E−Ec)' },
  fermiCurve: { xLab: '能量 E', yLab: 'f(E)', x: [0, 1], y: [0, 1],
    slider: { label: '温度 T', min: 0, max: 1200, step: 50, init: 300, unit: 'K' },
    series: v => { const w = 0.015 + v / 1200 * 0.16; return [
      { pts: spSample(e => 1 / (1 + Math.exp((e - 0.5) / w)), 0, 1), color: SP_COL.light },
      { pts: spSample(e => Math.min(1, Math.exp(-(e - 0.5) / Math.max(w, 0.02))), 0.5, 1), color: SP_COL.beam, dash: '6 5' }]; },
    readout: v => v < 60 ? 'T→0：f(E) 是台阶，EF 以下全满' : `T=${v} K：台阶在 EF 附近抹平，虚线为玻尔兹曼近似` },
  gfProduct: { xLab: '能量 E', yLab: 'g(E)·f(E)', x: [0, 1], y: [0, 1],
    slider: { label: '费米能级位置', min: 0.35, max: 0.85, step: 0.05, init: 0.55, unit: '' },
    series: v => [
      { pts: spSample(e => e > 0.65 ? Math.sqrt(e - 0.65) * 1.5 : 0, 0, 1), color: SP_COL.dim },
      { pts: spSample(e => e > 0.65 ? Math.sqrt(e - 0.65) * 1.5 / (1 + Math.exp((e - v) / 0.045)) : 0, 0, 1), color: SP_COL.light }],
    readout: v => `阴影面积 ∝ n0；EF 越靠近 Ec，n0 指数增大（当前相对位置 ${v.toFixed(2)}）` },
  niCurve: { xLab: '温度 T (K)', yLab: 'log ni', x: [200, 700], y: [0, 1],
    slider: { label: '温度 T', min: 200, max: 700, step: 25, init: 300, unit: 'K' },
    series: () => [['Ge', 0.67, SP_COL.warm], ['Si', 1.12, SP_COL.light], ['GaAs', 1.42, SP_COL.beam]].map(([n, eg, c]) => ({
      pts: spSample(t => spClamp(1.15 - eg * 5800 / t / 10, 0, 1), 200, 700), color: c, label: n })),
    marker: v => [v, spClamp(1.15 - 650 / v, 0, 1)],
    readout: v => `Si 在 ${v} K：ni 随 T 指数暴涨，Eg 越大越耐高温` },
  ionizationCurve: { xLab: '(EF − ED) / kBT', yLab: '电离份额', x: [-6, 6], y: [0, 1],
    slider: { label: 'EF − ED (kBT)', min: -6, max: 6, step: 0.5, init: -2, unit: '' },
    series: () => [{ pts: spSample(u => 1 / (1 + 2 * Math.exp(u)), -6, 6), color: SP_COL.good }],
    marker: v => [v, 1 / (1 + 2 * Math.exp(v))],
    readout: v => `电离份额 ≈ ${Math.round(100 / (1 + 2 * Math.exp(v)))}%（EF=ED 时电离 1/3、占据 2/3）` },
  tempTravel: { xLab: '温度 T (K)', yLab: 'log n0 / EF', x: [50, 800], y: [0, 1],
    slider: { label: '温度 T', min: 50, max: 800, step: 25, init: 300, unit: 'K' },
    series: () => [
      { pts: spSample(t => t < 150 ? 0.15 + t / 150 * 0.35 : t < 500 ? 0.52 : 0.52 + (t - 500) / 300 * 0.42, 50, 800), color: SP_COL.light, label: 'n0' },
      { pts: spSample(t => 0.92 - t / 800 * 0.5, 50, 800), color: SP_COL.beam, label: 'EF' }],
    marker: v => [v, v < 150 ? 0.15 + v / 150 * 0.35 : v < 500 ? 0.52 : 0.52 + (v - 500) / 300 * 0.42],
    readout: v => v < 150 ? '弱电离区：杂质只电离一部分' : v < 500 ? '强电离平台：n0≈ND，器件工作区' : '本征激发区：ni 追上 ND，掺杂失效' },
  degenerateCurve: { xLab: '掺杂 ND (log)', yLab: 'EF 位置', x: [14, 20], y: [0, 1],
    slider: { label: 'log ND (cm⁻³)', min: 14, max: 20, step: 0.5, init: 16, unit: '' },
    series: () => [{ pts: spSample(u => 0.25 + (u - 14) / 6 * 0.75, 14, 20), color: SP_COL.light },
                   { pts: [[14, 0.78], [20, 0.78]], color: SP_COL.beam, dash: '6 5', label: 'Ec' }],
    marker: v => [v, 0.25 + (v - 14) / 6 * 0.75],
    readout: v => v < 18 ? '非简并：玻尔兹曼近似可用' : '简并：EF 进入导带，n0p0=ni² 不再成立' },
  decayCurve: { xLab: '时间 t / τ', yLab: 'Δp / Δp(0)', x: [0, 4], y: [0, 1],
    slider: { label: '时刻 t/τ', min: 0, max: 4, step: 0.25, init: 1, unit: '' },
    series: () => [{ pts: spSample(t => Math.exp(-t), 0, 4), color: SP_COL.warm }],
    marker: v => [v, Math.exp(-v)],
    readout: v => `剩余 ${Math.round(Math.exp(-v) * 100)}%（t=τ 时剩 1/e≈37%）` },
  srhCurve: { xLab: '复合中心能级 Et', yLab: '复合率 U', x: [0, 1], y: [0, 1],
    slider: { label: 'Et 位置（0=Ev,1=Ec）', min: 0, max: 1, step: 0.05, init: 0.5, unit: '' },
    series: () => [{ pts: spSample(u => 1 / Math.cosh((u - 0.5) * 6), 0, 1), color: SP_COL.bad }],
    marker: v => { const u = v >= 0 && v <= 1 ? v : 0.5 + v / 20; return [u, 1 / Math.cosh((u - 0.5) * 6)]; },
    readout: v => { const d = v >= 0 && v <= 1 ? Math.abs(v - 0.5) : Math.abs(v) / 10; return d < 0.12 ? 'Et 近禁带中央：最有效的复合中心' : 'Et 偏向带边：俘获/发射失衡，复合变弱'; } },
  trapCurve: { xLab: '俘获系数比 cn/cp (log)', yLab: 'Δn 与 Δp 分叉', x: [-3, 3], y: [0, 1],
    slider: { label: 'log(cn/cp)', min: -3, max: 3, step: 0.5, init: 0, unit: '' },
    series: () => [{ pts: spSample(u => 0.5 + 0.38 * Math.tanh(u), -3, 3), color: SP_COL.beam, label: 'Δn' },
                   { pts: spSample(u => 0.5 - 0.38 * Math.tanh(u), -3, 3), color: SP_COL.warm, label: 'Δp' }],
    readout: v => Math.abs(v) < 0.6 ? 'cn≈cp：复合中心，Δn=Δp' : '俘获严重失衡：能级变陷阱，Δn≠Δp' },
  scatterCurve: { xLab: '温度 T (K)', yLab: '散射几率 P (log)', x: [50, 600], y: [0, 1],
    slider: { label: '温度 T', min: 50, max: 600, step: 25, init: 300, unit: 'K' },
    series: () => [
      { pts: spSample(t => spClamp(1.05 - Math.log10(t / 50) * 0.85, 0, 1), 50, 600), color: SP_COL.warm, label: '电离杂质' },
      { pts: spSample(t => spClamp(0.08 + Math.log10(t / 50) * 0.8, 0, 1), 50, 600), color: SP_COL.beam, label: '晶格振动' }],
    readout: v => v < 180 ? '低温：电离杂质散射主导' : v > 380 ? '高温：晶格振动（声子）散射主导' : '两机制交叉区：总散射最弱' },
  mobilityCurve: { xLab: '温度 T (K)', yLab: '迁移率 μ', x: [50, 600], y: [0, 1],
    slider: { label: '温度 T', min: 50, max: 600, step: 25, init: 300, unit: 'K' },
    series: () => [{ pts: spSample(t => { const a = Math.pow(t / 180, 1.5), b = Math.pow(180 / t, 1.5); return spClamp(1 / (1 / (0.25 + a) + 1 / (0.25 + b)) * 1.15, 0, 1); }, 50, 600), color: SP_COL.good }],
    readout: v => v < 180 ? '升温使杂质散射变弱，μ 上升' : '升温使声子散射变强，μ 下降（峰值在交叉处）' },
  rhoCurve: { xLab: '温度 T (K)', yLab: '电阻率 ρ (log)', x: [50, 800], y: [0, 1],
    slider: { label: '温度 T', min: 50, max: 800, step: 25, init: 300, unit: 'K' },
    series: () => [{ pts: spSample(t => t < 150 ? 0.85 - t / 150 * 0.3 : t < 500 ? 0.55 + (t - 150) / 350 * 0.18 : 0.73 - (t - 500) / 300 * 0.55, 50, 800), color: SP_COL.light }],
    readout: v => v < 150 ? '弱电离：升温电离增多，ρ 下降' : v < 500 ? '饱和区：n 不变、μ 下降，ρ 缓升' : '本征区：ni 暴涨，ρ 陡降' },
  vdCurve: { xLab: '电场 ℰ (kV/cm)', yLab: '漂移速度 vd', x: [0, 20], y: [0, 1],
    slider: { label: '电场 ℰ', min: 0, max: 20, step: 1, init: 2, unit: 'kV/cm' },
    series: () => [
      { pts: spSample(e => 0.92 * (1 - Math.exp(-e / 4)), 0, 20), color: SP_COL.beam, label: 'Si' },
      { pts: spSample(e => e < 3.2 ? e / 3.2 * 0.95 : Math.max(0.45, 0.95 - (e - 3.2) * 0.045), 0, 20), color: SP_COL.warm, label: 'GaAs' }],
    readout: v => v < 3 ? '弱场欧姆区：vd=μℰ' : v < 6 ? 'GaAs 谷间转移：负微分电导区' : '强场：速度饱和，热载流子出现' },
  diffusionCurve: { xLab: '位置 x / L', yLab: 'Δp(x)/Δp(0)', x: [0, 4], y: [0, 1],
    slider: { label: '样品厚度 W/L', min: 0.25, max: 4, step: 0.25, init: 3, unit: '' },
    series: v => [{ pts: spSample(x => x > v ? 0 : Math.sinh((v - x)) / Math.sinh(v), 0, 4), color: SP_COL.warm }],
    readout: v => v > 2 ? '厚样品：指数衰减，x=L 处降到 1/e' : '薄样品：分布近线性，少子被对面抽走' },
  einsteinCurve: { xLab: '温度 T (K)', yLab: 'D/μ = kBT/q (mV)', x: [100, 500], y: [0, 50],
    slider: { label: '温度 T', min: 100, max: 500, step: 25, init: 300, unit: 'K' },
    series: () => [{ pts: spSample(t => t * 0.08617, 100, 500), color: SP_COL.good }],
    marker: v => [v, v * 0.08617],
    readout: v => `${v} K 时 D/μ ≈ ${(v * 0.08617).toFixed(1)} mV（300 K 约 25.85 mV）` },
  continuityCurve: { xLab: '位置 x', yLab: 'Δp(x)', x: [0, 1], y: [0, 1],
    slider: { label: '光照产生率 g（相对）', min: 0, max: 2, step: 0.25, init: 1, unit: '' },
    series: v => [{ pts: spSample(x => spClamp(v * 0.42 * (1 - 0.55 * x) + 0.05, 0, 1), 0, 1), color: SP_COL.warm }],
    readout: v => `稳态分布由产生、复合 Δp/τ 与扩散流三者平衡决定（参数 ${v}）` },
  packetCurve: { xLab: '位置 x', yLab: 'Δp(x,t)', x: [-1, 1], y: [0, 1],
    slider: { label: '时间 t/τ', min: 0, max: 3, step: 0.25, init: 0.5, unit: '' },
    series: v => { const w = 0.14 + v * 0.16, c = v * 0.22; return [{ pts: spSample(x => Math.exp(-v * 0.55) * Math.exp(-((x - c) ** 2) / (2 * w * w)), -1, 1), color: SP_COL.warm }]; },
    readout: v => '高斯包边展宽（扩散）、边衰减（复合）、边漂移（电场）' },
  surfaceCurve: { xLab: '位置 x / L', yLab: 'Δp(x)', x: [0, 3], y: [0, 1],
    slider: { label: '表面复合速度 sp（log）', min: -2, max: 3, step: 0.5, init: 0, unit: '' },
    series: v => { const s = Math.pow(10, v); return [{ pts: spSample(x => 0.85 * (1 - (s / (s + 2)) * Math.exp(-x * 1.6)), 0, 3), color: SP_COL.warm }]; },
    readout: v => v > 1.5 ? 'sp→∞：表面浓度被抽空 Δp(0)≈0' : v < -1 ? 'sp→0：表面不复合，分布平坦' : '表面是少子的漏斗，近表面浓度塌陷' },
  piezoCurve: { xLab: '应力（相对）', yLab: 'ΔR/R', x: [-1, 1], y: [-1, 1],
    slider: { label: '应力', min: -1, max: 1, step: 0.1, init: 0.4, unit: '' },
    series: () => [{ pts: spSample(u => u * 0.85, -1, 1), color: SP_COL.light, label: '半导体' },
                   { pts: spSample(u => u * 0.12, -1, 1), color: SP_COL.dim, label: '金属' }],
    marker: v => [v, v * 0.85],
    readout: v => '半导体压阻灵敏度远高于金属应变计，桥路放大差分信号' },
  absorptionCurve: { xLab: '光子能量 hν / Eg', yLab: '吸收与光生载流子', x: [0, 2], y: [0, 1],
    slider: { label: 'hν/Eg', min: 0, max: 2, step: 0.1, init: 1.3, unit: '' },
    series: () => [{ pts: spSample(u => u < 1 ? 0.04 : spClamp(0.25 + (u - 1) * 0.75, 0, 1), 0, 2), color: SP_COL.light }],
    marker: v => [v, v < 1 ? 0.04 : spClamp(0.25 + (v - 1) * 0.75, 0, 1)],
    readout: v => v < 1 ? 'hν<Eg：光子穿过，不产生电子–空穴对' : 'hν≥Eg：本征吸收，成对产生非平衡载流子' },
  hallCurve: { xLab: '磁场 B（相对）', yLab: '霍尔电压 VH', x: [-1, 1], y: [-1, 1],
    slider: { label: '磁场 B', min: -1, max: 1, step: 0.1, init: 0.6, unit: '' },
    series: () => [{ pts: spSample(u => u * 0.8, -1, 1), color: SP_COL.beam, label: 'n 型' },
                   { pts: spSample(u => -u * 0.8, -1, 1), color: SP_COL.warm, label: 'p 型' }],
    readout: v => 'VH 符号判导电类型，大小测浓度（配合 ρ 得迁移率）' },
  jvCurve: { xLab: '电压 V (V)', yLab: '电流 J（对数示意）', x: [-1, 1], y: [0, 1],
    slider: { label: '偏压 V', min: -1, max: 1, step: 0.1, init: 0.5, unit: 'V' },
    series: () => [{ pts: spSample(u => u < 0 ? 0.12 + u * 0.03 : spClamp(0.12 + Math.exp((u - 0.72) * 7) * 0.55, 0, 1), -1, 1), color: SP_COL.light }],
    marker: v => { const u = v > 2 ? v / 1000 : v; return [u, u < 0 ? 0.12 + u * 0.03 : spClamp(0.12 + Math.exp((u - 0.72) * 7) * 0.55, 0, 1)]; },
    readout: v => (v > 2 ? v / 1000 : v) < 0 ? '反偏：少子抽取，电流饱和（产生电流使它缓增）' : '正偏：势垒降低，少子注入指数增长，约 60 mV 增十倍' },
  cvCurve: { xLab: '反偏电压（相对）', yLab: '势垒电容 CT', x: [0, 4], y: [0, 1],
    slider: { label: '反偏大小', min: 0, max: 4, step: 0.25, init: 1, unit: '' },
    series: () => [{ pts: spSample(u => 0.95 / Math.sqrt(1 + u * 1.6), 0, 4), color: SP_COL.beam }],
    marker: v => [v, 0.95 / Math.sqrt(1 + v * 1.6)],
    readout: v => '反偏越大耗尽越宽、CT 越小；1/CT²–V 直线测掺杂' },
  breakdownCurve: { xLab: '反偏电压（相对）', yLab: '反向电流', x: [0, 1], y: [0, 1],
    slider: { label: '反偏大小', min: 0, max: 1, step: 0.05, init: 0.5, unit: '' },
    series: () => [{ pts: spSample(u => u < 0.78 ? 0.1 + u * 0.08 : spClamp(0.16 + (u - 0.78) * 4.2, 0, 1), 0, 1), color: SP_COL.bad }],
    readout: v => v < 0.78 ? '击穿前：反向饱和/产生电流' : '击穿：雪崩倍增或齐纳隧穿，电流陡增' },
  tunnelCurve: { xLab: '正偏电压（相对）', yLab: '隧道电流', x: [0, 1], y: [0, 1],
    slider: { label: '正偏大小', min: 0, max: 1, step: 0.05, init: 0.25, unit: '' },
    series: () => [{ pts: spSample(u => spClamp(Math.exp(-((u - 0.28) ** 2) / 0.02) * 0.9 + Math.exp((u - 0.95) * 5) * 0.8, 0, 1), 0, 1), color: SP_COL.purp }],
    readout: v => v < 0.28 ? '能带对齐窗口增大，隧道电流上升' : v < 0.6 ? '窗口错开：负阻区，电压增电流减' : '扩散电流接管，曲线重新上升' },
  heteroCurve: { xLab: '带隙差 ΔEg (eV)', yLab: '注入比（log）', x: [0, 0.6], y: [0, 1],
    slider: { label: 'ΔEg', min: 0, max: 0.6, step: 0.05, init: 0.3, unit: 'eV' },
    series: () => [{ pts: spSample(u => spClamp(u / 0.6, 0, 1), 0, 0.6), color: SP_COL.good }],
    marker: v => [v, spClamp(v / 0.6, 0, 1)],
    readout: v => `ΔEg=${v.toFixed(2)} eV：注入比随带隙差指数提高` },
  schottkyCurve: { xLab: '电压 V (V)', yLab: '电流（对数示意）', x: [-1, 1], y: [0, 1],
    slider: { label: '偏压 V', min: -1, max: 1, step: 0.1, init: 0.3, unit: 'V' },
    series: () => [
      { pts: spSample(u => u < 0 ? 0.3 + u * 0.05 : spClamp(0.3 + Math.exp((u - 0.42) * 6) * 0.5, 0, 1), -1, 1), color: SP_COL.warm, label: '肖特基' },
      { pts: spSample(u => u < 0 ? 0.1 : spClamp(0.1 + Math.exp((u - 0.72) * 7) * 0.55, 0, 1), -1, 1), color: SP_COL.beam, label: 'pn 结' }],
    readout: v => '肖特基开启低、反向饱和大；多子器件无电荷存储、开关快' },
  ohmicCurve: { xLab: '掺杂浓度 (log)', yLab: '接触电阻（log）', x: [15, 20], y: [0, 1],
    slider: { label: 'log 掺杂', min: 15, max: 20, step: 0.5, init: 17, unit: '' },
    series: () => [{ pts: spSample(u => spClamp(1.05 - (u - 15) / 5 * 0.95, 0, 1), 15, 20), color: SP_COL.good }],
    marker: v => [v, spClamp(1.05 - (v - 15) / 5 * 0.95, 0, 1)],
    readout: v => v > 18.5 ? '重掺杂：势垒变薄，隧穿欧姆接触' : '掺杂不足：势垒宽，接触呈整流性' },
};

function spCurveExplorer(parent, cfg) {
  const def = SP_CURVES[cfg.curve] || SP_CURVES.fermiCurve;
  const slider = cfg.slider || def.slider;
  return spShell(parent, { ...cfg, slider }, (g, plot) => {
    spAxes(g, plot, { xLab: def.xLab, yLab: def.yLab });
    const px = u => plot.x + (u - def.x[0]) / (def.x[1] - def.x[0]) * plot.w;
    const py = u => plot.y + plot.h - (u - def.y[0]) / (def.y[1] - def.y[0]) * plot.h;
    let dyn = null, dot = null;
    const labels = [];
    return v => {
      if (dyn) dyn.remove();
      dyn = G(g);
      def.series(v).forEach((s, i) => {
        mk('path', { d: spPts(s.pts.map(([a, b]) => [a, spClamp(b, def.y[0], def.y[1])]), px, py),
          stroke: s.color, 'stroke-width': 3.6, fill: 'none', 'stroke-linecap': 'round',
          ...(s.dash ? { 'stroke-dasharray': s.dash } : {}) }, dyn);
        if (s.label) labels.push(s.label);
      });
      const labs = [...new Set(def.series(v).map(s => s.label).filter(Boolean))];
      labs.forEach((lab, i) => {
        const s = def.series(v).find(q => q.label === lab);
        mk('line', { x1: plot.x + 14, y1: plot.y + 20 + i * 28, x2: plot.x + 46, y2: plot.y + 20 + i * 28, stroke: s.color, 'stroke-width': 4 }, dyn);
        T(dyn, lab, { x: plot.x + 54, y: plot.y + 27 + i * 28, size: 17, fill: SP_COL.chalk, weight: 600 });
      });
      if (def.marker) {
        const [mx, my] = def.marker(v);
        const cmx = spClamp(mx, def.x[0], def.x[1]);
        mk('line', { x1: px(cmx), y1: plot.y, x2: px(cmx), y2: plot.y + plot.h, stroke: SP_COL.dim, 'stroke-width': 1.6, 'stroke-dasharray': '5 5' }, dyn);
        dot = mk('circle', { cx: px(cmx), cy: py(spClamp(my, def.y[0], def.y[1])), r: 9, fill: SP_COL.light, stroke: COL.board, 'stroke-width': 2.5 }, dyn);
      }
      return def.readout ? def.readout(v) : '';
    };
  });
}

// ---------- Band diagrams: Ec/Ev/EF with flat / bent / junction / contact / hetero shapes ----------
function spBandExplorer(parent, cfg) {
  const kind = cfg.kind || 'bandFlat';
  const slider = cfg.slider || { label: kind === 'bandFlat' || kind === 'bandLevels' || kind === 'bandQuasi' ? '费米能级位置' : '势垒弯曲程度',
    min: 0, max: 1, step: 0.05, init: 0.55, unit: '' };
  return spShell(parent, { ...cfg, slider }, (g, plot) => {
    const { x, y, w, h } = plot;
    T(g, 'E', { x: x - 6, y: y - 12, size: 18, fill: SP_COL.chalk, weight: 600 });
    T(g, cfg.xLab || '位置 x →', { x: x + w * 0.5, y: y + h + 52, size: 18, fill: SP_COL.chalk, weight: 600, anchor: 'middle' });
    let dyn = null;
    const shape = (u, v) => {
      // band edge offset (0..1 of plot height) at horizontal fraction u, slider value v
      if (kind === 'bandBent' || kind === 'bandJunction') return v * 0.42 / (1 + Math.exp(-(u - 0.5) * 9));
      if (kind === 'bandContact') return u < 0.34 ? 0 : v * 0.4 * Math.exp(-(u - 0.34) * 4.5);
      if (kind === 'bandHetero') return u < 0.5 ? 0 : 0.16 + v * 0.18;
      return 0;
    };
    return v => {
      if (dyn) dyn.remove();
      dyn = G(g);
      const ecY = u => y + h * 0.30 - shape(u, v) * h;
      const evY = u => y + h * 0.78 - shape(u, v) * h * (kind === 'bandHetero' ? 0.45 : 1);
      const ptsC = spSample(u => u, 0, 1, 60).map(([u]) => [x + u * w, ecY(u)]);
      const ptsV = spSample(u => u, 0, 1, 60).map(([u]) => [x + u * w, evY(u)]);
      const line = pts => pts.map(([a, b], i) => `${i ? 'L' : 'M'}${a.toFixed(1)} ${b.toFixed(1)}`).join(' ');
      mk('path', { d: line(ptsC), stroke: SP_COL.beam, 'stroke-width': 4, fill: 'none' }, dyn);
      mk('path', { d: line(ptsV), stroke: SP_COL.warm, 'stroke-width': 4, fill: 'none' }, dyn);
      T(dyn, 'Ec', { x: x + w + 8, y: ecY(1) + 6, size: 19, fill: SP_COL.beam, weight: 700 });
      T(dyn, 'Ev', { x: x + w + 8, y: evY(1) + 6, size: 19, fill: SP_COL.warm, weight: 700 });
      // Fermi level(s)
      const efFrac = (kind === 'bandFlat' || kind === 'bandLevels' || kind === 'bandQuasi') ? v : 0.52;
      const efY = y + h * (0.86 - efFrac * 0.62);
      mk('line', { x1: x, y1: efY, x2: x + w, y2: efY, stroke: SP_COL.light, 'stroke-width': 2.6, 'stroke-dasharray': '8 6' }, dyn);
      T(dyn, kind === 'bandQuasi' ? 'EFn' : 'EF', { x: x - 8, y: efY + 6, size: 18, fill: SP_COL.light, weight: 700, anchor: 'end' });
      if (kind === 'bandQuasi') {
        const fpY = y + h * 0.80;
        mk('line', { x1: x, y1: fpY, x2: x + w, y2: fpY, stroke: SP_COL.warm, 'stroke-width': 2.4, 'stroke-dasharray': '4 5' }, dyn);
        T(dyn, 'EFp', { x: x - 8, y: fpY + 6, size: 18, fill: SP_COL.warm, weight: 700, anchor: 'end' });
      }
      // impurity / trap levels
      (cfg.levels || []).forEach((lab, i) => {
        const ly = lab === 'ED' ? y + h * 0.38 : lab === 'EA' ? y + h * 0.70 : y + h * 0.54;
        for (let k = 0; k < 5; k++) {
          const lx = x + w * (0.14 + k * 0.18) + i * 26;
          mk('line', { x1: lx - 20, y1: ly, x2: lx + 20, y2: ly, stroke: SP_COL.purp, 'stroke-width': 3.4 }, dyn);
        }
        T(dyn, lab, { x: x + w + 8, y: ly + 6, size: 17, fill: SP_COL.purp, weight: 700 });
      });
      // carriers: electrons near Ec, holes near Ev (density follows EF for flat bands)
      const nE = kind === 'bandFlat' || kind === 'bandLevels' || kind === 'bandQuasi' ? Math.round(2 + efFrac * 14) : 9;
      for (let i = 0; i < nE; i++) {
        const u = 0.06 + spRand(i * 3 + 1) * 0.88;
        mk('circle', { cx: x + u * w, cy: ecY(u) - 12 - spRand(i + 40) * 22, r: 6, fill: SP_COL.beam }, dyn);
      }
      const nH = kind === 'bandFlat' || kind === 'bandLevels' || kind === 'bandQuasi' ? Math.round(16 - efFrac * 14) : 9;
      for (let i = 0; i < nH; i++) {
        const u = 0.06 + spRand(i * 5 + 2) * 0.88;
        mk('circle', { cx: x + u * w, cy: evY(u) + 12 + spRand(i + 80) * 22, r: 6, fill: 'none', stroke: SP_COL.warm, 'stroke-width': 2.6 }, dyn);
      }
      // region labels + junction/contact divider
      const labels = cfg.labels || (kind === 'bandJunction' ? ['p 区', '耗尽区', 'n 区'] : kind === 'bandContact' ? ['金属', '半导体'] : kind === 'bandHetero' ? ['窄带隙', '宽带隙'] : []);
      labels.forEach((lab, i) => {
        const u = labels.length === 3 ? [0.18, 0.5, 0.82][i] : [0.2, 0.72][i];
        T(dyn, lab, { x: x + u * w, y: y + h + 26, size: 17, fill: SP_COL.dim, weight: 600, anchor: 'middle' });
      });
      if (kind === 'bandJunction' || kind === 'bandContact' || kind === 'bandHetero') {
        const dx = x + w * (kind === 'bandContact' ? 0.34 : 0.5);
        mk('line', { x1: dx, y1: y, x2: dx, y2: y + h, stroke: SP_COL.dim, 'stroke-width': 1.6, 'stroke-dasharray': '5 5' }, dyn);
      }
      if (kind === 'bandFlat' || kind === 'bandLevels') return efFrac > 0.68 ? 'EF 靠近 Ec：n 型，电子是多子' : efFrac < 0.34 ? 'EF 靠近 Ev：p 型，空穴是多子' : 'EF 近禁带中央：接近本征';
      if (kind === 'bandQuasi') return '准费米能级分裂越大，偏离热平衡越远';
      if (kind === 'bandJunction') return '能带弯曲量 = qVD，耗尽区内建电场指向 p 区';
      if (kind === 'bandContact') return '金属侧 EF 拉平，半导体侧形成肖特基势垒';
      if (kind === 'bandHetero') return '带隙差分配到 ΔEc 与 ΔEv，形成能带阶';
      return '能带弯曲处存在电场 ℰ，载流子受力漂移';
    };
  });
}

// ---------- Particle pictures: lattice / drift / diffusion / scatter / recombine / inject / hall / crystal ----------
function spParticleExplorer(parent, cfg) {
  const mode = cfg.mode || 'drift';
  const slider = cfg.slider || { label: mode === 'hall' ? '磁场 B' : mode === 'diffusion' ? '浓度梯度' : mode === 'crystal' ? '晶面选择' : '电场 ℰ / 扰动强度',
    min: 0, max: 1, step: 0.05, init: 0.45, unit: '' };
  return spShell(parent, { ...cfg, slider }, (g, plot) => {
    const { x, y, w, h } = plot;
    mk('rect', { x, y, width: w, height: h, rx: 10, fill: SP_COL.si, 'fill-opacity': 0.16, stroke: SP_COL.dim, 'stroke-opacity': 0.4 }, g);
    let dyn = null;
    return v => {
      if (dyn) dyn.remove();
      dyn = G(g);
      // lattice atoms
      const cols = 9, rows = 5;
      for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
        const ax = x + (i + 0.5) * w / cols, ay = y + (j + 0.5) * h / rows;
        const jitter = mode === 'scatter' ? v * 9 : 2;
        mk('circle', { cx: ax + (spRand(i * 31 + j) - 0.5) * jitter, cy: ay + (spRand(i + j * 17) - 0.5) * jitter, r: 11,
          fill: SP_COL.si, 'fill-opacity': 0.75, stroke: SP_COL.chalk, 'stroke-width': 1.4 }, dyn);
        if (mode === 'lattice' && i < cols - 1) mk('line', { x1: ax + 11, y1: ay, x2: ax + w / cols - 11, y2: ay, stroke: SP_COL.dim, 'stroke-width': 2 }, dyn);
      }
      if (mode === 'crystal') {
        const planes = ['(100)', '(110)', '(111)'];
        const idx = Math.min(2, Math.floor(v * 3));
        for (let k = -2; k < 6; k++) {
          const off = k * 92;
          const d = idx === 0 ? `M${x + off + 160} ${y} V${y + h}` : idx === 1 ? `M${x + off} ${y + h} L${x + off + 190} ${y}` : `M${x + off} ${y} L${x + off + 260} ${y + h}`;
          mk('path', { d, stroke: SP_COL.light, 'stroke-width': 2.4, 'stroke-opacity': 0.75, fill: 'none' }, dyn);
        }
        return `${planes[idx]} 晶面：面内原子排布与面密度不同，MOS 选 (100)`;
      }
      // carriers
      const n = 26;
      for (let i = 0; i < n; i++) {
        let u = spRand(i * 7 + 3), vv = spRand(i * 11 + 5);
        if (mode === 'drift' || mode === 'inject') u = (u + v * 0.35 * (i % 2 ? 1 : -0.6) + 1) % 1;
        if (mode === 'diffusion') u = spClamp(u * (0.35 + v * 0.65) + (i % 3) * 0.08, 0.02, 0.98);
        if (mode === 'hall') vv = spClamp(vv + (i % 2 ? -1 : 1) * v * 0.30, 0.04, 0.96);
        const cx = x + u * w, cy = y + vv * h;
        if (i % 2) mk('circle', { cx, cy, r: 7, fill: SP_COL.beam }, dyn);
        else mk('circle', { cx, cy, r: 7, fill: 'none', stroke: SP_COL.warm, 'stroke-width': 2.8 }, dyn);
        if ((mode === 'drift' || mode === 'hall') && i % 4 === 0)
          spArrow(dyn, cx, cy, cx + (i % 2 ? -1 : 1) * (14 + v * 30), cy, { color: i % 2 ? SP_COL.beam : SP_COL.warm, width: 2.2, head: 8 });
      }
      if (mode === 'recombine') {
        for (let i = 0; i < 6; i++) {
          const cx = x + (0.15 + i * 0.14) * w, cy = y + h * (0.3 + (i % 3) * 0.2);
          mk('line', { x1: cx - 22, y1: cy, x2: cx + 22, y2: cy, stroke: SP_COL.purp, 'stroke-width': 4 }, dyn);
          T(dyn, 'Et', { x: cx + 28, y: cy + 6, size: 16, fill: SP_COL.purp, weight: 700 });
        }
        return '电子与空穴经复合中心 Et 相遇湮灭，寿命由俘获快慢决定';
      }
      const notes = {
        lattice: '共价键网络：每个 Si 与四个邻居共享电子对',
        drift: '热运动随机 + 电场定向：平均漂移速度 vd=μℰ',
        diffusion: '左侧浓度高：随机行走产生向右的净粒子流',
        scatter: '晶格振动/杂质破坏周期性，载流子被撞偏',
        inject: '注入的少子边扩散边复合，浓度指数衰减',
        hall: '洛伦兹力把电子/空穴推向相反两侧，形成 VH',
      };
      return notes[mode] || '';
    };
  });
}

// ---------- Conductivity scale + five-controls map ----------
function spMapExplorer(parent, cfg) {
  const slider = cfg.slider || { label: '电导率 log σ (S/cm)', min: -12, max: 6, step: 0.5, init: -2, unit: '' };
  return spShell(parent, { ...cfg, slider }, (g, plot) => {
    const { x, y, w, h } = plot;
    const zones = [[-12, -8, '绝缘体', SP_COL.dim], [-8, 3, '半导体', SP_COL.good], [3, 6, '金属', SP_COL.warm]];
    const px = u => x + (u + 12) / 18 * w;
    zones.forEach(([a, b, lab, c]) => {
      mk('rect', { x: px(a), y: y + h * 0.30, width: px(b) - px(a), height: h * 0.20, rx: 8, fill: c, 'fill-opacity': 0.30, stroke: c, 'stroke-width': 2 }, g);
      T(g, lab, { x: (px(a) + px(b)) / 2, y: y + h * 0.30 - 14, size: 19, fill: c, weight: 700, anchor: 'middle' });
    });
    [-10, -5, 0, 5].forEach(u => T(g, `10^${u}`, { x: px(u), y: y + h * 0.58, size: 16, fill: SP_COL.dim, anchor: 'middle' }));
    const controls = cfg.labels && cfg.labels.length ? cfg.labels : ['掺杂', '电荷注入', '电/磁场', '温度/湿度', '光照'];
    controls.forEach((lab, i) => {
      const cx = x + (i + 0.5) * w / controls.length;
      mk('rect', { x: cx - 58, y: y + h * 0.72, width: 116, height: 46, rx: 23, fill: SP_COL.card, stroke: SP_COL.light, 'stroke-width': 2 }, g);
      T(g, lab, { x: cx, y: y + h * 0.72 + 30, size: 18, fill: SP_COL.chalk, weight: 700, anchor: 'middle' });
    });
    let dyn = null;
    return v => {
      if (dyn) dyn.remove();
      dyn = G(g);
      mk('line', { x1: px(v), y1: y + h * 0.22, x2: px(v), y2: y + h * 0.56, stroke: SP_COL.light, 'stroke-width': 3 }, dyn);
      mk('circle', { cx: px(v), cy: y + h * 0.40, r: 10, fill: SP_COL.light, stroke: COL.board, 'stroke-width': 2.5 }, dyn);
      return v < -8 ? '绝缘体：σ 极低，几乎无载流子' : v > 3 ? '金属：σ 极高，但难以调控' : '半导体：σ 横跨十几个数量级且可控——这就是它的价值';
    };
  });
}

// Dispatcher used by generated chapters. cfg.kind selects the picture; cfg.slider overrides defaults.
function spExplorer(parent, cfg) {
  const kind = (cfg && cfg.kind) || 'curve';
  if (kind === 'curve') return spCurveExplorer(parent, cfg);
  if (kind === 'particles') return spParticleExplorer(parent, cfg);
  if (kind === 'map') return spMapExplorer(parent, cfg);
  if (kind.startsWith('band')) return spBandExplorer(parent, cfg);
  return spCurveExplorer(parent, { ...cfg, curve: 'fermiCurve' });
}

// ---------- Dedicated pn-junction components (hand-built physics, not generic shells) ----------
// Poisson triple: rho(x) rectangles -> E(x) signed triangle -> V(x) parabolas, x-aligned.
// Slider = log10(ND/NA); charge equality NA*xp = ND*xn sets the depletion split.
// .setStage(1|2|3) reveals rho, then E, then V for narration-paced drawing.
function spPnPoisson(parent, cfg = {}) {
  const slider = cfg.slider || { label: '掺杂比 log₁₀(ND/NA)', min: -2, max: 2, step: 0.25, init: 0, unit: '' };
  let stageGroups = [];
  const fig = spShell(parent, { ...cfg, slider }, (g, plot) => {
    const { x, y, w, h } = plot;
    const px = u => x + (u + 1) / 2 * w;              // u in [-1, 1], junction at 0
    const rows = [0, 1, 2].map(i => ({ top: y + i * h / 3 + 8, h: h / 3 - 26 }));
    const titles = ['ρ(x) 电荷密度', 'ℰ(x) 电场', 'V(x) 电势'];
    rows.forEach((r, i) => {
      T(g, titles[i], { x: x + 10, y: r.top + 22, size: 18, fill: SP_COL.chalk, weight: 700 });
      mk('line', { x1: x, y1: r.top + r.h, x2: x + w, y2: r.top + r.h, stroke: SP_COL.dim, 'stroke-width': 1.6 }, g);
    });
    T(g, 'p 区', { x: px(-0.72), y: y - 10, size: 17, fill: SP_COL.warm, weight: 700, anchor: 'middle' });
    T(g, '冶金结面', { x: px(0), y: y - 10, size: 16, fill: SP_COL.dim, anchor: 'middle' });
    T(g, 'n 区', { x: px(0.72), y: y - 10, size: 17, fill: SP_COL.beam, weight: 700, anchor: 'middle' });
    let dyn = null;
    return v => {
      if (dyn) dyn.remove();
      dyn = G(g);
      const r = Math.pow(10, v);                       // ND/NA
      const XD = 0.92, xp = XD * r / (1 + r), xn = XD / (1 + r);
      // depletion shading + junction line through all three panels
      mk('rect', { x: px(-xp), y, width: px(xn) - px(-xp), height: h, fill: SP_COL.light, 'fill-opacity': 0.07 }, dyn);
      mk('line', { x1: px(0), y1: y, x2: px(0), y2: y + h, stroke: SP_COL.dim, 'stroke-width': 1.6, 'stroke-dasharray': '5 5' }, dyn);
      stageGroups = [G(dyn), G(dyn), G(dyn)];
      // 1) rho: -qNA rectangle (p side), +qND rectangle (n side), equal areas
      const rhoP = xn / XD, rhoN = xp / XD, r0 = rows[0], base0 = r0.top + r0.h * 0.55;
      mk('line', { x1: x, y1: base0, x2: x + w, y2: base0, stroke: SP_COL.dim, 'stroke-width': 1.2, 'stroke-dasharray': '4 4' }, stageGroups[0]);
      mk('rect', { x: px(-xp), y: base0, width: px(0) - px(-xp), height: rhoP * r0.h * 0.42, fill: SP_COL.warm, 'fill-opacity': 0.55, stroke: SP_COL.warm, 'stroke-width': 2 }, stageGroups[0]);
      mk('rect', { x: px(0), y: base0 - rhoN * r0.h * 0.42, width: px(xn) - px(0), height: rhoN * r0.h * 0.42, fill: SP_COL.beam, 'fill-opacity': 0.55, stroke: SP_COL.beam, 'stroke-width': 2 }, stageGroups[0]);
      T(stageGroups[0], '−qNA', { x: px(-xp / 2), y: base0 + rhoP * r0.h * 0.42 + 20, size: 16, fill: SP_COL.warm, weight: 700, anchor: 'middle' });
      T(stageGroups[0], '+qND', { x: px(xn / 2), y: base0 - rhoN * r0.h * 0.42 - 8, size: 16, fill: SP_COL.beam, weight: 700, anchor: 'middle' });
      // 2) E: signed triangle, zero at depletion edges, peak magnitude at junction, pointing n -> p
      const r1 = rows[1], base1 = r1.top + 14, peakY = r1.top + r1.h - 6;
      mk('path', { d: `M${px(-xp)} ${base1} L${px(0)} ${peakY} L${px(xn)} ${base1}`, stroke: SP_COL.light, 'stroke-width': 3.6, fill: 'none', 'stroke-linejoin': 'round' }, stageGroups[1]);
      mk('path', { d: `M${px(-xp)} ${base1} L${px(0)} ${peakY} L${px(xn)} ${base1} Z`, fill: SP_COL.light, 'fill-opacity': 0.16 }, stageGroups[1]);
      T(stageGroups[1], 'ℰmax（结面最强）', { x: px(0) + 14, y: peakY - 8, size: 16, fill: SP_COL.light, weight: 700 });
      spArrow(stageGroups[1], px(0.30), base1 + 22, px(0.08), base1 + 22, { color: SP_COL.light, width: 2.6 });
      T(stageGroups[1], '方向 n → p', { x: px(0.36), y: base1 + 28, size: 16, fill: SP_COL.light, weight: 600 });
      // 3) V: two parabolas, total rise VD from p edge to n edge, slope = -E
      const r2 = rows[2], vBot = r2.top + r2.h - 8, vTop = r2.top + 12;
      const vNorm = u => { // smooth monotone parabolas meeting at junction with VD split by charge areas
        const split = xn / XD;
        if (u <= -xp) return 0;
        if (u >= xn) return 1;
        return u < 0 ? split * Math.pow((u + xp) / xp, 2) : 1 - (1 - split) * Math.pow((xn - u) / xn, 2);
      };
      const pts = spSample(u => u, -1, 1, 90).map(([u]) => [px(u), vBot - vNorm(u) * (vBot - vTop)]);
      mk('path', { d: pts.map(([a, b], i) => `${i ? 'L' : 'M'}${a.toFixed(1)} ${b.toFixed(1)}`).join(' '),
        stroke: SP_COL.good, 'stroke-width': 3.8, fill: 'none', 'stroke-linecap': 'round' }, stageGroups[2]);
      mk('line', { x1: px(xn) + 26, y1: vBot, x2: px(xn) + 26, y2: vTop, stroke: SP_COL.good, 'stroke-width': 2.4 }, stageGroups[2]);
      T(stageGroups[2], 'VD', { x: px(xn) + 38, y: (vBot + vTop) / 2 + 6, size: 18, fill: SP_COL.good, weight: 700 });
      T(stageGroups[2], '斜率 = −ℰ', { x: px(-0.62), y: r2.top + 24, size: 16, fill: SP_COL.dim, weight: 600 });
      const side = v > 0.3 ? 'ND>NA：耗尽主要伸进 p 侧' : v < -0.3 ? 'NA>ND：耗尽主要伸进 n 侧' : '两侧掺杂相等：耗尽对称';
      return `矩形 ρ → 三角形 ℰ → 抛物线 V · ${side}（xp:xn = ${xp.toFixed(2)}:${xn.toFixed(2)}）`;
    };
  });
  fig.setStage = n => stageGroups.forEach((grp, i) => put(grp, { o: i < n ? 1 : 0 }));
  return fig;
}

// VD explorer: VD vs symmetric doping for Ge/Si/GaAs, 60 mV per decade made visible.
function spVdExplorer(parent, cfg = {}) {
  const slider = cfg.slider || { label: '两侧掺杂 log₁₀(NA)=log₁₀(ND)', min: 14, max: 19, step: 0.5, init: 16, unit: '' };
  const mats = [['Ge', 2.4e13, SP_COL.warm], ['Si', 1.5e10, SP_COL.light], ['GaAs', 1.1e7, SP_COL.beam]];
  const vd = (logN, ni) => 0.02585 * Math.log(Math.pow(10, 2 * logN) / (ni * ni));
  return spShell(parent, { ...cfg, slider }, (g, plot) => {
    spAxes(g, plot, { xLab: '掺杂浓度 NA = ND (cm⁻³, log)', yLab: 'VD (V)',
      xTicks: [[0, '10¹⁴'], [0.4, '10¹⁶'], [0.8, '10¹⁸'], [1, '10¹⁹']], yTicks: [[0.25, '0.4'], [0.5, '0.8'], [0.75, '1.2']] });
    const px = u => plot.x + (u - 14) / 5 * plot.w;
    const py = u => plot.y + plot.h - spClamp(u, 0, 1.6) / 1.6 * plot.h;
    mats.forEach(([name, ni, c], i) => {
      const pts = spSample(u => u, 14, 19, 60).map(([u]) => [px(u), py(vd(u, ni))]);
      mk('path', { d: pts.map(([a, b], j) => `${j ? 'L' : 'M'}${a.toFixed(1)} ${b.toFixed(1)}`).join(' '),
        stroke: c, 'stroke-width': 3.6, fill: 'none' }, g);
      T(g, name, { x: plot.x + 16, y: plot.y + 26 + i * 28, size: 17, fill: c, weight: 700 });
      mk('line', { x1: plot.x + 62, y1: plot.y + 20 + i * 28, x2: plot.x + 94, y2: plot.y + 20 + i * 28, stroke: c, 'stroke-width': 4 }, g);
    });
    let dyn = null;
    return v => {
      if (dyn) dyn.remove();
      dyn = G(g);
      const ySi = vd(v, 1.5e10);
      mk('line', { x1: px(v), y1: plot.y, x2: px(v), y2: plot.y + plot.h, stroke: SP_COL.dim, 'stroke-width': 1.6, 'stroke-dasharray': '5 5' }, dyn);
      mk('circle', { cx: px(v), cy: py(ySi), r: 9, fill: SP_COL.light, stroke: COL.board, 'stroke-width': 2.5 }, dyn);
      // one-decade step annotation on the Si line
      if (v <= 18) {
        const y2 = vd(v + 1, 1.5e10);
        mk('path', { d: `M${px(v)} ${py(ySi)} H${px(v + 1)} V${py(y2)}`, stroke: SP_COL.good, 'stroke-width': 2.4, fill: 'none', 'stroke-dasharray': '4 4' }, dyn);
        T(dyn, '+1 个数量级 → VD +≈120 mV（两侧）', { x: px(v) + 12, y: py(y2) - 14, size: 16, fill: SP_COL.good, weight: 600,
          anchor: v > 17 ? 'end' : 'start' });
      }
      return `Si 两侧掺杂 10^${v} cm⁻³ 时 VD ≈ ${ySi.toFixed(2)} V · 带隙越宽（ni 越小）VD 越高`;
    };
  });
}

// Physical pn cross-section: blocks, depletion split by doping ratio, fixed charges, field arrow.
function spPnSection(parent, cfg = {}) {
  const slider = cfg.slider || { label: '掺杂比 log₁₀(NA/ND)', min: -2, max: 2, step: 0.25, init: 1, unit: '' };
  const leftLab = cfg.leftLab || 'p 区', rightLab = cfg.rightLab || 'n 区';
  return spShell(parent, { ...cfg, slider }, (g, plot) => {
    const { x, y, w, h } = plot;
    let dyn = null;
    return v => {
      if (dyn) dyn.remove();
      dyn = G(g);
      const jx = x + w * 0.5, top = y + 30, bot = y + h - 30;
      mk('rect', { x, y: top, width: w / 2, height: bot - top, fill: SP_COL.warm, 'fill-opacity': 0.16, stroke: SP_COL.warm, 'stroke-width': 2 }, dyn);
      mk('rect', { x: jx, y: top, width: w / 2, height: bot - top, fill: SP_COL.beam, 'fill-opacity': 0.16, stroke: SP_COL.beam, 'stroke-width': 2 }, dyn);
      const ratio = Math.pow(10, v);                    // NA/ND
      const XD = w * 0.46, xn = XD * ratio / (1 + ratio), xp = XD - xn;
      mk('rect', { x: jx - xp, y: top, width: XD, height: bot - top, fill: SP_COL.light, 'fill-opacity': 0.13, stroke: SP_COL.light, 'stroke-width': 2, 'stroke-dasharray': '6 5' }, dyn);
      T(dyn, leftLab, { x: x + w * 0.16, y: top + 34, size: 24, fill: SP_COL.warm, weight: 700, anchor: 'middle' });
      T(dyn, rightLab, { x: x + w * 0.84, y: top + 34, size: 24, fill: SP_COL.beam, weight: 700, anchor: 'middle' });
      T(dyn, '耗尽区 XD', { x: jx, y: bot + 26, size: 17, fill: SP_COL.light, weight: 700, anchor: 'middle' });
      const firstY = top + 92, lastY = bot - 24;
      const spanY = Math.max(24, lastY - firstY);
      const nQ = Math.max(3, Math.min(7, Math.floor(spanY / 30) + 1));
      const qSize = Math.min(24, Math.max(15, Math.floor(spanY / (nQ - 1) * 0.8)));
      for (let i = 0; i < nQ; i++) {
        const fy = firstY + i * spanY / (nQ - 1);
        T(dyn, '−', { x: jx - xp / 2, y: fy, size: qSize + 2, fill: SP_COL.warm, weight: 700, anchor: 'middle' });
        T(dyn, '+', { x: jx + xn / 2, y: fy, size: qSize, fill: SP_COL.beam, weight: 700, anchor: 'middle' });
        mk('circle', { cx: x + 40 + spRand(i * 3) * (w * 0.5 - xp - 90), cy: fy - 8, r: 7, fill: 'none', stroke: SP_COL.warm, 'stroke-width': 2.8 }, dyn);
        mk('circle', { cx: jx + xn + 40 + spRand(i * 7) * (w * 0.5 - xn - 90), cy: fy - 8, r: 7, fill: SP_COL.beam }, dyn);
      }
      spArrow(dyn, jx + xn * 0.7, top + 58, jx - xp * 0.7, top + 58, { color: SP_COL.light, width: 3.4, head: 13 });
      T(dyn, '内建电场 ℰ：n → p', { x: jx, y: top + 40, size: 18, fill: SP_COL.light, weight: 700, anchor: 'middle' });
      return v > 0.5 ? 'NA≫ND（单边结）：耗尽几乎全在 n 轻掺杂侧' : v < -0.5 ? 'ND≫NA：耗尽几乎全在 p 轻掺杂侧' : '两侧掺杂接近：耗尽近似对称';
    };
  });
}

// g(E) / f(E) / product triple with shaded integral = carrier concentration (for ch04).
function spGfTriple(parent, cfg = {}) {
  const slider = cfg.slider || { label: '费米能级位置', min: 0.3, max: 0.9, step: 0.05, init: 0.58, unit: '' };
  return spShell(parent, { ...cfg, slider }, (g, plot) => {
    const { x, y, w, h } = plot;
    const cols = [0, 1, 2].map(i => ({ x: x + i * w / 3 + 18, w: w / 3 - 44 }));
    ['g(E) 态密度', 'f(E) 占据概率', 'g·f 阴影 = n0'].forEach((t, i) =>
      T(g, t, { x: cols[i].x + cols[i].w / 2, y: y + 4, size: 17, fill: SP_COL.chalk, weight: 700, anchor: 'middle' }));
    let dyn = null;
    return v => {
      if (dyn) dyn.remove();
      dyn = G(g);
      const ec = 0.62, base = y + h - 24, top = y + 34;
      const drawCol = (i, fn, color, fill) => {
        const c = cols[i];
        mk('path', { d: `M${c.x} ${top} V${base} H${c.x + c.w}`, stroke: SP_COL.dim, 'stroke-width': 1.8, fill: 'none' }, dyn);
        const pts = spSample(e => e, 0, 1, 70).map(([e]) => [c.x + fn(e) * c.w, base - e * (base - top)]);
        const d = pts.map(([a, b], j) => `${j ? 'L' : 'M'}${a.toFixed(1)} ${b.toFixed(1)}`).join(' ');
        if (fill) mk('path', { d: `${d} L${c.x} ${top} Z`, fill: color, 'fill-opacity': 0.35 }, dyn);
        mk('path', { d, stroke: color, 'stroke-width': 3.4, fill: 'none' }, dyn);
        const ey = base - ec * (base - top);
        mk('line', { x1: c.x, y1: ey, x2: c.x + c.w, y2: ey, stroke: SP_COL.beam, 'stroke-width': 1.6, 'stroke-dasharray': '5 5' }, dyn);
        T(dyn, 'Ec', { x: c.x + c.w + 6, y: ey + 5, size: 15, fill: SP_COL.beam, weight: 700 });
        const fy = base - v * (base - top);
        mk('line', { x1: c.x, y1: fy, x2: c.x + c.w, y2: fy, stroke: SP_COL.light, 'stroke-width': 1.8, 'stroke-dasharray': '7 5' }, dyn);
      };
      const gFn = e => e > ec ? Math.sqrt(e - ec) * 1.45 : 0;
      const fFn = e => 1 / (1 + Math.exp((e - v) / 0.045));
      drawCol(0, gFn, SP_COL.beam, false);
      drawCol(1, fFn, SP_COL.light, false);
      drawCol(2, e => gFn(e) * fFn(e), SP_COL.good, true);
      return v > ec ? 'EF 进入导带附近：阴影面积大，n0 高（接近简并）' : 'EF 在禁带内：阴影是 Ec 上方的指数尾巴，面积即 n0';
    };
  });
}

// ---------- Unit 1 dedicated components ----------
// Conductivity log scale: insulator / semiconductor / conductor bands with live marker.
function spSigmaScale(parent, cfg = {}) {
  const slider = cfg.slider || { label: 'log₁₀σ', min: -18, max: 5, step: 0.5, init: -15, unit: '' };
  return spShell(parent, { ...cfg, slider }, (g, plot) => {
    const { x, y, w, h } = plot;
    const px = u => x + (u + 18) / 23 * w;
    const bands = [
      [-18, -10, SP_COL.dim, '绝缘体', '10⁻¹⁸ ~ 10⁻¹⁰'],
      [-10, 4, SP_COL.good, '半导体（可调舞台）', '10⁻¹⁰ ~ 10⁴'],
      [4, 5, SP_COL.warm, '导体', '10⁴ ~ 10⁵'],
    ];
    const by = y + h * 0.34, bh = h * 0.30;
    bands.forEach(([a, b, c, name, range]) => {
      mk('rect', { x: px(a), y: by, width: px(b) - px(a), height: bh, fill: c, 'fill-opacity': 0.30, stroke: c, 'stroke-width': 2.4 }, g);
      T(g, name, { x: (px(a) + px(b)) / 2, y: by - 18, size: 20, fill: c, weight: 700, anchor: 'middle' });
      T(g, range, { x: (px(a) + px(b)) / 2, y: by + bh + 30, size: 17, fill: SP_COL.dim, weight: 600, anchor: 'middle' });
    });
    for (let e = -18; e <= 5; e += 2) {
      mk('line', { x1: px(e), y1: by + bh, x2: px(e), y2: by + bh + 10, stroke: SP_COL.dim, 'stroke-width': 1.8 }, g);
      T(g, String(e), { x: px(e), y: by + bh + 62, size: 15, fill: SP_COL.dim, anchor: 'middle' });
    }
    T(g, 'log₁₀σ  [σ 单位 S·cm⁻¹，每格 ×10]', { x: x + w / 2, y: y + h - 4, size: 17, fill: SP_COL.chalk, weight: 600, anchor: 'middle' });
    let dyn = null;
    return v => {
      if (dyn) dyn.remove();
      dyn = G(g);
      mk('line', { x1: px(v), y1: by - 44, x2: px(v), y2: by + bh + 12, stroke: SP_COL.light, 'stroke-width': 3.4 }, dyn);
      mk('circle', { cx: px(v), cy: by + bh / 2, r: 11, fill: SP_COL.light, stroke: COL.board, 'stroke-width': 2.5 }, dyn);
      const zone = v < -10 ? '绝缘体区：几乎不导电' : v <= 4 ? '半导体区：跨度十几个数量级，可被调控' : '导体区：电导率高而难改变';
      return `σ ≈ 10^${v} S·cm⁻¹ · ${zone}`;
    };
  });
}

// E-k lab: cosine band, slider k/(pi/a), tangent slope = group velocity, curvature sign.
function spEkLab(parent, cfg = {}) {
  const slider = cfg.slider || { label: 'k/(π/a)', min: -1, max: 1, step: 0.05, init: 0, unit: '' };
  return spShell(parent, { ...cfg, slider }, (g, plot) => {
    const { x, y, w, h } = plot;
    const px = u => x + (u + 1.15) / 2.3 * w;
    const py = e => y + h - e * h;
    mk('path', { d: `M${x} ${y} V${y + h} H${x + w}`, stroke: SP_COL.dim, 'stroke-width': 2, fill: 'none' }, g);
    [-1, 0, 1].forEach(u => {
      mk('line', { x1: px(u), y1: y, x2: px(u), y2: y + h, stroke: SP_COL.dim, 'stroke-width': 1.4, 'stroke-dasharray': '5 5', 'stroke-opacity': 0.6 }, g);
      T(g, u === 0 ? '0' : u < 0 ? '−π/a' : '+π/a', { x: px(u), y: y + h + 26, size: 16, fill: SP_COL.dim, anchor: 'middle' });
    });
    T(g, 'E', { x: x + 8, y: y + 22, size: 19, fill: SP_COL.chalk, weight: 700 });
    T(g, 'k', { x: x + w - 8, y: y + h + 26, size: 17, fill: SP_COL.chalk, weight: 700, anchor: 'end' });
    const band = u => 0.52 - 0.34 * Math.cos(Math.PI * u);       // valence-like top at centre? use conduction: min at 0
    const cond = u => 0.30 + 0.34 * (1 - Math.cos(Math.PI * u)) / 2;
    void band;
    const pts = spSample(u => u, -1, 1, 90).map(([u]) => [px(u), py(cond(u))]);
    mk('path', { d: pts.map(([a, b], i) => `${i ? 'L' : 'M'}${a.toFixed(1)} ${b.toFixed(1)}`).join(' '),
      stroke: SP_COL.beam, 'stroke-width': 4.2, fill: 'none', 'stroke-linecap': 'round' }, g);
    const pts2 = spSample(u => u, -1, 1, 90).map(([u]) => [px(u), py(0.86 + 0.10 * (1 - Math.cos(Math.PI * u)) / 2)]);
    mk('path', { d: pts2.map(([a, b], i) => `${i ? 'L' : 'M'}${a.toFixed(1)} ${b.toFixed(1)}`).join(' '),
      stroke: SP_COL.dim, 'stroke-width': 2.6, fill: 'none', 'stroke-dasharray': '7 6' }, g);
    T(g, '禁带', { x: px(1) - 8, y: py(0.74), size: 17, fill: SP_COL.warm, weight: 700, anchor: 'end' });
    let dyn = null;
    return v => {
      if (dyn) dyn.remove();
      dyn = G(g);
      const slope = 0.34 * Math.PI / 2 * Math.sin(Math.PI * v);
      const e0 = cond(v);
      mk('line', { x1: px(v - 0.34), y1: py(e0 - slope * 0.34), x2: px(v + 0.34), y2: py(e0 + slope * 0.34),
        stroke: SP_COL.light, 'stroke-width': 3 }, dyn);
      mk('circle', { cx: px(v), cy: py(e0), r: 10, fill: SP_COL.light, stroke: COL.board, 'stroke-width': 2.5 }, dyn);
      const dir = Math.abs(v) < 0.06 ? '带底：斜率 0，vg = 0' : v > 0 ? '斜率为正：vg 向右' : '斜率为负：vg 向左';
      const edge = Math.abs(Math.abs(v) - 1) < 0.06 ? ' · 到达区边界 k=±π/a，禁带在此打开' : '';
      return `k/(π/a) = ${v.toFixed(2)} · ${dir}${edge}`;
    };
  });
}

// Fermi-Dirac lab: temperature slider smears the step around EF.
function spFermiLab(parent, cfg = {}) {
  const slider = cfg.slider || { label: '温度 T', min: 0, max: 900, step: 25, init: 0, unit: 'K' };
  return spShell(parent, { ...cfg, slider }, (g, plot) => {
    const { x, y, w, h } = plot;
    spAxes(g, plot, { xLab: '能量 E（EF 为原点）', yLab: 'f(E)',
      xTicks: [[0.08, 'EF−'], [0.5, 'EF'], [0.92, 'EF+']], yTicks: [[0, '0'], [0.5, '1/2'], [1, '1']] });
    const px = u => x + (u + 0.5) * w;
    const py = f => y + h - f * h;
    mk('line', { x1: px(0), y1: y, x2: px(0), y2: y + h, stroke: SP_COL.light, 'stroke-width': 1.8, 'stroke-dasharray': '6 5' }, g);
    mk('circle', { cx: px(0), cy: py(0.5), r: 8, fill: SP_COL.light, stroke: COL.board, 'stroke-width': 2.2 }, g);
    T(g, 'f(EF)=1/2', { x: px(0) + 16, y: py(0.5) - 12, size: 17, fill: SP_COL.light, weight: 700 });
    let dyn = null;
    return v => {
      if (dyn) dyn.remove();
      dyn = G(g);
      const kT = Math.max(0.004, v / 900 * 0.16);
      const pts = spSample(u => u, -0.5, 0.5, 110).map(([u]) => [px(u), py(1 / (1 + Math.exp(u / kT)))]);
      mk('path', { d: pts.map(([a, b], i) => `${i ? 'L' : 'M'}${a.toFixed(1)} ${b.toFixed(1)}`).join(' '),
        stroke: SP_COL.good, 'stroke-width': 4.2, fill: 'none', 'stroke-linecap': 'round' }, dyn);
      const shade = pts.filter(([a]) => a >= px(0));
      if (shade.length > 2) mk('path', { d: shade.map(([a, b], i) => `${i ? 'L' : 'M'}${a.toFixed(1)} ${b.toFixed(1)}`).join(' ') + ` L${x + w} ${y + h} L${px(0)} ${y + h} Z`,
        fill: SP_COL.good, 'fill-opacity': 0.18 }, dyn);
      return v < 30 ? 'T≈0：分布是陡峭台阶，EF 以下全满、以上全空'
        : `T = ${v} K：台阶在 EF 附近 ±数 kBT 内被抹平，温度越高越宽`;
    };
  });
}

// Bandgap scale: Ge / Si / GaAs markers on an Eg axis with live slider.
function spEgScale(parent, cfg = {}) {
  const slider = cfg.slider || { label: 'Eg', min: 0.4, max: 1.8, step: 0.01, init: 0.67, unit: 'eV' };
  return spShell(parent, { ...cfg, slider }, (g, plot) => {
    const { x, y, w, h } = plot;
    const px = u => x + (u - 0.4) / 1.4 * w;
    const ay = y + h * 0.52;
    mk('line', { x1: x, y1: ay, x2: x + w, y2: ay, stroke: SP_COL.dim, 'stroke-width': 3 }, g);
    [['Ge', 0.67, SP_COL.warm, '间接'], ['Si', 1.12, SP_COL.beam, '间接'], ['GaAs', 1.42, SP_COL.good, '直接']].forEach(([name, eg, c, kind]) => {
      mk('line', { x1: px(eg), y1: ay - 70, x2: px(eg), y2: ay + 70, stroke: c, 'stroke-width': 3 }, g);
      mk('circle', { cx: px(eg), cy: ay, r: 12, fill: c, stroke: COL.board, 'stroke-width': 2.5 }, g);
      T(g, name, { x: px(eg), y: ay - 92, size: 23, fill: c, weight: 700, anchor: 'middle' });
      T(g, `${eg.toFixed(2)} eV`, { x: px(eg), y: ay + 104, size: 18, fill: SP_COL.chalk, weight: 600, anchor: 'middle' });
      T(g, kind + '带隙', { x: px(eg), y: ay + 132, size: 17, fill: SP_COL.dim, anchor: 'middle' });
    });
    T(g, '禁带宽度 Eg (eV, 300 K)', { x: x + w / 2, y: y + 30, size: 19, fill: SP_COL.chalk, weight: 700, anchor: 'middle' });
    let dyn = null;
    return v => {
      if (dyn) dyn.remove();
      dyn = G(g);
      mk('path', { d: `M${px(v)} ${ay - 118} l14 24 h-28 Z`, fill: SP_COL.light }, dyn);
      mk('line', { x1: px(v), y1: ay - 94, x2: px(v), y2: ay + 84, stroke: SP_COL.light, 'stroke-width': 2.6, 'stroke-dasharray': '5 5' }, dyn);
      const near = Math.abs(v - 1.12) < 0.06 ? '正对硅的室温带隙 1.12 eV'
        : Math.abs(v - 0.67) < 0.06 ? '这是锗的带隙' : Math.abs(v - 1.42) < 0.06 ? '这是镓砷的带隙' : '在三种材料带隙之间移动';
      return `Eg = ${v.toFixed(2)} eV · ${near}`;
    };
  });
}

// ---------- Unit 2 dedicated components ----------
// ni(T) for Ge/Si/GaAs on log scale with the 5e14 device limit line.
function spNiLab(parent, cfg = {}) {
  const slider = cfg.slider || { label: '温度 T', min: 200, max: 800, step: 10, init: 300, unit: 'K' };
  const mats = [['Ge', 0.67, 2.4e13, SP_COL.warm, 370], ['Si', 1.12, 1.5e10, SP_COL.beam, 520], ['GaAs', 1.42, 1.1e7, SP_COL.good, 720]];
  const logNi = (eg, ni300, T) => Math.log10(ni300) + 1.5 * Math.log10(T / 300)
    - eg / (2 * 8.617e-5) * (1 / T - 1 / 300) / Math.LN10;
  return spShell(parent, { ...cfg, slider }, (g, plot) => {
    const { x, y, w, h } = plot;
    spAxes(g, plot, { xLab: '温度 T (K)', yLab: 'log₁₀ ni (cm⁻³)',
      xTicks: [[0, '200'], [0.33, '400'], [0.67, '600'], [1, '800']],
      yTicks: [[0.14, '10⁸'], [0.43, '10¹²'], [0.71, '10¹⁶'], [1, '10²⁰']] });
    const px = T => x + (T - 200) / 600 * w;
    const py = l => y + h - spClamp((l - 6) / 14, 0, 1) * h;
    const limY = py(Math.log10(5e14));
    mk('line', { x1: x, y1: limY, x2: x + w, y2: limY, stroke: SP_COL.bad, 'stroke-width': 2.4, 'stroke-dasharray': '8 6' }, g);
    T(g, '器件红线 ni = 5×10¹⁴', { x: x + w - 8, y: limY - 12, size: 17, fill: SP_COL.bad, weight: 700, anchor: 'end' });
    mats.forEach(([name, eg, ni300, c, tmax]) => {
      const pts = spSample(T => T, 200, 800, 90).map(([T]) => [px(T), py(logNi(eg, ni300, T))]);
      mk('path', { d: pts.map(([a, b], i) => `${i ? 'L' : 'M'}${a.toFixed(1)} ${b.toFixed(1)}`).join(' '),
        stroke: c, 'stroke-width': 3.8, fill: 'none' }, g);
      mk('circle', { cx: px(tmax), cy: limY, r: 8, fill: c, stroke: COL.board, 'stroke-width': 2.2 }, g);
      T(g, `${name} ${tmax}K`, { x: px(tmax), y: limY + 30, size: 16, fill: c, weight: 700, anchor: 'middle' });
    });
    let dyn = null;
    return v => {
      if (dyn) dyn.remove();
      dyn = G(g);
      mk('line', { x1: px(v), y1: y, x2: px(v), y2: y + h, stroke: SP_COL.light, 'stroke-width': 2.2, 'stroke-dasharray': '5 5' }, dyn);
      mats.forEach(([, eg, ni300, c]) =>
        mk('circle', { cx: px(v), cy: py(logNi(eg, ni300, v)), r: 8, fill: c, stroke: COL.board, 'stroke-width': 2.2 }, dyn));
      const si = Math.pow(10, logNi(1.12, 1.5e10, v));
      return `T = ${v} K · Si 的 ni ≈ ${si.toExponential(1)} cm⁻³${v >= 500 && v <= 540 ? ' · 正在硅的极限工作温度附近' : ''}`;
    };
  });
}

// Temperature journey: log n0(T) four zones (top) + EF(T) descent (bottom), shared T slider.
function spTempTravel(parent, cfg = {}) {
  const slider = cfg.slider || { label: '温度 T', min: 50, max: 700, step: 10, init: 80, unit: 'K' };
  const logN = T => {
    if (T < 150) return 13 + (T - 50) / 100 * 3;                    // freeze-out climb to 1e16
    if (T < 450) return 16;                                          // saturation plateau ND=1e16
    return 16 + Math.pow((T - 450) / 250, 1.6) * 2.2;               // intrinsic climb
  };
  const efPos = T => spClamp(0.86 - Math.max(0, T - 60) / 640 * 0.42, 0.44, 0.9); // 1=Ec, 0.5=Ei
  return spShell(parent, { ...cfg, slider }, (g, plot) => {
    const { x, y, w, h } = plot;
    const px = T => x + (T - 50) / 650 * w;
    const topH = h * 0.52, botY = y + topH + 34, botH = h - topH - 58;
    [['弱电离', 50, 150, SP_COL.beam], ['强电离平台', 150, 450, SP_COL.good], ['过渡→本征', 450, 700, SP_COL.warm]]
      .forEach(([name, a, b, c]) => {
        mk('rect', { x: px(a), y, width: px(b) - px(a), height: topH, fill: c, 'fill-opacity': 0.10 }, g);
        T(g, name, { x: (px(a) + px(b)) / 2, y: y + 24, size: 17, fill: c, weight: 700, anchor: 'middle' });
      });
    T(g, 'log n₀', { x: x + 6, y: y + 48, size: 17, fill: SP_COL.chalk, weight: 700 });
    const py1 = l => y + topH - spClamp((l - 12) / 7, 0, 1) * (topH - 36) - 4;
    mk('path', { d: spSample(T => T, 50, 700, 110).map(([T], i) =>
      `${i ? 'L' : 'M'}${px(T).toFixed(1)} ${py1(logN(T)).toFixed(1)}`).join(' '),
      stroke: SP_COL.good, 'stroke-width': 4, fill: 'none' }, g);
    mk('line', { x1: x, y1: py1(16), x2: x + w, y2: py1(16), stroke: SP_COL.dim, 'stroke-width': 1.6, 'stroke-dasharray': '5 5' }, g);
    T(g, 'ND', { x: x + w - 6, y: py1(16) - 10, size: 16, fill: SP_COL.dim, weight: 700, anchor: 'end' });
    T(g, 'EF 位置', { x: x + 6, y: botY + 20, size: 17, fill: SP_COL.chalk, weight: 700 });
    const py2 = f => botY + botH - f * botH;
    mk('line', { x1: x, y1: py2(1), x2: x + w, y2: py2(1), stroke: SP_COL.beam, 'stroke-width': 2.4 }, g);
    T(g, 'Ec', { x: x + w - 6, y: py2(1) - 8, size: 16, fill: SP_COL.beam, weight: 700, anchor: 'end' });
    mk('line', { x1: x, y1: py2(0.5), x2: x + w, y2: py2(0.5), stroke: SP_COL.dim, 'stroke-width': 1.8, 'stroke-dasharray': '6 5' }, g);
    T(g, 'Ei', { x: x + w - 6, y: py2(0.5) - 8, size: 16, fill: SP_COL.dim, weight: 700, anchor: 'end' });
    mk('path', { d: spSample(T => T, 50, 700, 110).map(([T], i) =>
      `${i ? 'L' : 'M'}${px(T).toFixed(1)} ${py2(efPos(T)).toFixed(1)}`).join(' '),
      stroke: SP_COL.light, 'stroke-width': 3.6, fill: 'none', 'stroke-dasharray': '9 6' }, g);
    T(g, '温度 T (K)', { x: x + w / 2, y: y + h + 4, size: 16, fill: SP_COL.dim, anchor: 'middle' });
    let dyn = null;
    return v => {
      if (dyn) dyn.remove();
      dyn = G(g);
      mk('line', { x1: px(v), y1: y, x2: px(v), y2: y + h - 14, stroke: SP_COL.light, 'stroke-width': 2.2, 'stroke-dasharray': '5 5' }, dyn);
      mk('circle', { cx: px(v), cy: py1(logN(v)), r: 9, fill: SP_COL.good, stroke: COL.board, 'stroke-width': 2.4 }, dyn);
      mk('circle', { cx: px(v), cy: py2(efPos(v)), r: 8, fill: SP_COL.light, stroke: COL.board, 'stroke-width': 2.4 }, dyn);
      const zone = v < 150 ? '弱电离区：冻析，n₀ 远小于 ND' : v < 450 ? '强电离平台：n₀≈ND，器件工作区'
        : v < 580 ? '过渡区：本征激发开始淹没掺杂' : '本征区：n₀≈p₀，EF 回到 Ei';
      return `T = ${v} K · ${zone}`;
    };
  });
}

// Exponential decay lab: remaining fraction vs t/tau with 37% lifetime marker.
function spDecayLab(parent, cfg = {}) {
  const slider = cfg.slider || { label: '时间 t/τ', min: 0, max: 4, step: 0.1, init: 0, unit: '' };
  return spShell(parent, { ...cfg, slider }, (g, plot) => {
    const { x, y, w, h } = plot;
    spAxes(g, plot, { xLab: '时间 t / τ', yLab: 'Δp(t)/Δp(0)',
      xTicks: [[0, '0'], [0.25, '1'], [0.5, '2'], [0.75, '3'], [1, '4']],
      yTicks: [[0, '0'], [0.37, '37%'], [0.5, '50%'], [1, '100%']] });
    const px = u => x + u / 4 * w;
    const py = f => y + h - f * h;
    mk('path', { d: spSample(u => u, 0, 4, 90).map(([u], i) =>
      `${i ? 'L' : 'M'}${px(u).toFixed(1)} ${py(Math.exp(-u)).toFixed(1)}`).join(' '),
      stroke: SP_COL.warm, 'stroke-width': 4.2, fill: 'none' }, g);
    mk('line', { x1: px(1), y1: y, x2: px(1), y2: y + h, stroke: SP_COL.good, 'stroke-width': 2, 'stroke-dasharray': '6 5' }, g);
    mk('circle', { cx: px(1), cy: py(Math.exp(-1)), r: 9, fill: SP_COL.good, stroke: COL.board, 'stroke-width': 2.4 }, g);
    T(g, 't=τ：剩余 37%', { x: px(1) + 16, y: py(Math.exp(-1)) - 14, size: 18, fill: SP_COL.good, weight: 700 });
    let dyn = null;
    return v => {
      if (dyn) dyn.remove();
      dyn = G(g);
      const f = Math.exp(-v);
      mk('circle', { cx: px(v), cy: py(f), r: 10, fill: SP_COL.light, stroke: COL.board, 'stroke-width': 2.5 }, dyn);
      return `t = ${v.toFixed(1)}τ · 剩余约 ${Math.round(f * 100)}%${Math.abs(v - 1) < 0.15 ? ' · 正是一个寿命' : ''}`;
    };
  });
}

// SRH peak: U vs (Et-Ei)/kBT, maximum at midgap.
function spSrhLab(parent, cfg = {}) {
  const slider = cfg.slider || { label: '(Et−Ei)/kBT', min: -10, max: 10, step: 0.5, init: -8, unit: '' };
  return spShell(parent, { ...cfg, slider }, (g, plot) => {
    const { x, y, w, h } = plot;
    spAxes(g, plot, { xLab: '(Et − Ei) / kBT（0 = 禁带中央）', yLab: '净复合率 U（归一）',
      xTicks: [[0, '−10'], [0.5, '0'], [1, '+10']], yTicks: [[0, '0'], [0.5, '0.5'], [1, '1']] });
    const px = u => x + (u + 10) / 20 * w;
    const py = f => y + h - f * h;
    const U = u => 1 / Math.cosh(u / 2.2);
    mk('path', { d: spSample(u => u, -10, 10, 110).map(([u], i) =>
      `${i ? 'L' : 'M'}${px(u).toFixed(1)} ${py(U(u)).toFixed(1)}`).join(' '),
      stroke: SP_COL.bad, 'stroke-width': 4.2, fill: 'none' }, g);
    mk('line', { x1: px(0), y1: y, x2: px(0), y2: y + h, stroke: SP_COL.good, 'stroke-width': 2, 'stroke-dasharray': '6 5' }, g);
    T(g, 'Et = Ei：峰值', { x: px(0) + 14, y: y + 28, size: 18, fill: SP_COL.good, weight: 700 });
    T(g, '近 Ev：俘获空穴易、电子难', { x: x + 10, y: y + h - 18, size: 16, fill: SP_COL.dim });
    T(g, '近 Ec：俘获电子易、空穴难', { x: x + w - 10, y: y + h - 18, size: 16, fill: SP_COL.dim, anchor: 'end' });
    let dyn = null;
    return v => {
      if (dyn) dyn.remove();
      dyn = G(g);
      mk('circle', { cx: px(v), cy: py(U(v)), r: 10, fill: SP_COL.light, stroke: COL.board, 'stroke-width': 2.5 }, dyn);
      return `(Et−Ei)/kBT = ${v} · U ≈ ${Math.round(U(v) * 100)}% 峰值${Math.abs(v) <= 1 ? ' · 深能级在禁带中央，复合最有效' : ' · 偏离中央，总有一头是短板'}`;
    };
  });
}

// Donor ionization fraction with degeneracy factor gD=2 (1/3 at EF=ED).
function spIonizationLab(parent, cfg = {}) {
  const slider = cfg.slider || { label: '(EF−ED)/kBT', min: -6, max: 6, step: 0.5, init: -4, unit: '' };
  return spShell(parent, { ...cfg, slider }, (g, plot) => {
    const { x, y, w, h } = plot;
    spAxes(g, plot, { xLab: '(EF − ED) / kBT', yLab: '电离份额 nD⁺/ND',
      xTicks: [[0, '−6'], [0.5, '0'], [1, '+6']], yTicks: [[0, '0'], [1 / 3, '1/3'], [0.5, '1/2'], [1, '1']] });
    const px = u => x + (u + 6) / 12 * w;
    const py = f => y + h - f * h;
    const frac = u => 1 / (1 + 2 * Math.exp(u));
    mk('path', { d: spSample(u => u, -6, 6, 110).map(([u], i) =>
      `${i ? 'L' : 'M'}${px(u).toFixed(1)} ${py(frac(u)).toFixed(1)}`).join(' '),
      stroke: SP_COL.good, 'stroke-width': 4.2, fill: 'none' }, g);
    mk('circle', { cx: px(0), cy: py(1 / 3), r: 9, fill: SP_COL.warm, stroke: COL.board, 'stroke-width': 2.4 }, g);
    T(g, 'EF=ED：电离 1/3（不是 1/2）', { x: px(0) + 18, y: py(1 / 3) - 16, size: 18, fill: SP_COL.warm, weight: 700 });
    let dyn = null;
    return v => {
      if (dyn) dyn.remove();
      dyn = G(g);
      mk('circle', { cx: px(v), cy: py(frac(v)), r: 10, fill: SP_COL.light, stroke: COL.board, 'stroke-width': 2.5 }, dyn);
      return `(EF−ED)/kBT = ${v} · 电离份额约 ${Math.round(frac(v) * 100)}%${Math.abs(v) <= 0.5 ? ' · 正是三分之一陷阱点' : ''}`;
    };
  });
}

// ---------- Unit 3 dedicated components ----------
// Scattering tug-of-war: impurity branch falls, lattice branch rises, total has a minimum.
function spScatterLab(parent, cfg = {}) {
  const slider = cfg.slider || { label: '温度 T', min: 50, max: 600, step: 10, init: 300, unit: 'K' };
  const pI = T => Math.pow(300 / T, 1.5);
  const pL = T => Math.pow(T / 300, 1.5);
  return spShell(parent, { ...cfg, slider }, (g, plot) => {
    const { x, y, w, h } = plot;
    spAxes(g, plot, { xLab: '温度 T (K)', yLab: '散射几率 P（相对）',
      xTicks: [[0, '50'], [0.45, '300'], [1, '600']], yTicks: [[0, '0'], [0.5, '2'], [1, '4']] });
    const px = T => x + (T - 50) / 550 * w;
    const py = v => y + h - spClamp(v / 4, 0, 1) * h;
    const curve = (f, c, width, dash) => mk('path', {
      d: spSample(T => T, 50, 600, 100).map(([T], i) => `${i ? 'L' : 'M'}${px(T).toFixed(1)} ${py(f(T)).toFixed(1)}`).join(' '),
      stroke: c, 'stroke-width': width, fill: 'none', 'stroke-dasharray': dash || 'none' }, g);
    curve(pI, SP_COL.beam, 3.6);
    curve(pL, SP_COL.warm, 3.6);
    curve(T => (pI(T) + pL(T)) / 2, SP_COL.good, 4.4);
    T(g, '电离杂质 PI ∝ T^-3/2', { x: x + 14, y: y + 30, size: 18, fill: SP_COL.beam, weight: 700 });
    T(g, '晶格（声子）PL ∝ T^3/2', { x: x + w - 14, y: y + 30, size: 18, fill: SP_COL.warm, weight: 700, anchor: 'end' });
    T(g, '总散射（极小）', { x: px(300), y: py(1) - 22, size: 18, fill: SP_COL.good, weight: 700, anchor: 'middle' });
    let dyn = null;
    return v => {
      if (dyn) dyn.remove();
      dyn = G(g);
      mk('line', { x1: px(v), y1: y, x2: px(v), y2: y + h, stroke: SP_COL.light, 'stroke-width': 2.2, 'stroke-dasharray': '5 5' }, dyn);
      mk('circle', { cx: px(v), cy: py(pI(v)), r: 8, fill: SP_COL.beam, stroke: COL.board, 'stroke-width': 2.2 }, dyn);
      mk('circle', { cx: px(v), cy: py(pL(v)), r: 8, fill: SP_COL.warm, stroke: COL.board, 'stroke-width': 2.2 }, dyn);
      const who = pI(v) > pL(v) * 1.4 ? '电离杂质散射主导（低温区）'
        : pL(v) > pI(v) * 1.4 ? '晶格声子散射主导（高温区）' : '两支相当，总散射接近极小';
      return `T = ${v} K · ${who}`;
    };
  });
}

// Mobility peak mu(T) from Matthiessen synthesis of the two branches.
function spMuLab(parent, cfg = {}) {
  const slider = cfg.slider || { label: '温度 T', min: 50, max: 600, step: 10, init: 100, unit: 'K' };
  const mu = T => 1450 * 2 / (Math.pow(300 / T, 1.5) + Math.pow(T / 300, 1.5));
  return spShell(parent, { ...cfg, slider }, (g, plot) => {
    const { x, y, w, h } = plot;
    spAxes(g, plot, { xLab: '温度 T (K)', yLab: 'μ (cm²/V·s)',
      xTicks: [[0, '50'], [0.45, '300'], [1, '600']], yTicks: [[0, '0'], [0.5, '750'], [1, '1500']] });
    const px = T => x + (T - 50) / 550 * w;
    const py = v => y + h - spClamp(v / 1500, 0, 1) * h;
    mk('path', { d: spSample(T => T, 50, 600, 110).map(([T], i) =>
      `${i ? 'L' : 'M'}${px(T).toFixed(1)} ${py(mu(T)).toFixed(1)}`).join(' '),
      stroke: SP_COL.good, 'stroke-width': 4.2, fill: 'none' }, g);
    T(g, '低温：杂质散射压低 μ', { x: x + 14, y: y + h - 54, size: 17, fill: SP_COL.beam, weight: 700 });
    T(g, '高温：声子散射压低 μ', { x: x + w - 14, y: y + h - 54, size: 17, fill: SP_COL.warm, weight: 700, anchor: 'end' });
    T(g, '峰值', { x: px(300), y: py(mu(300)) - 20, size: 18, fill: SP_COL.good, weight: 700, anchor: 'middle' });
    let dyn = null;
    return v => {
      if (dyn) dyn.remove();
      dyn = G(g);
      mk('circle', { cx: px(v), cy: py(mu(v)), r: 10, fill: SP_COL.light, stroke: COL.board, 'stroke-width': 2.5 }, dyn);
      return `T = ${v} K · μ ≈ ${Math.round(mu(v))} cm²/(V·s)`;
    };
  });
}

// Resistivity rho(T): ionisation fall, saturation rise, intrinsic fall (log scale).
function spRhoLab(parent, cfg = {}) {
  const slider = cfg.slider || { label: '温度 T', min: 50, max: 700, step: 10, init: 80, unit: 'K' };
  const logRho = T => T < 180 ? 1.6 - (T - 50) / 130 * 1.3
    : T < 480 ? 0.3 + (T - 180) / 300 * 0.55
    : 0.85 - Math.pow((T - 480) / 220, 1.5) * 2.1;
  return spShell(parent, { ...cfg, slider }, (g, plot) => {
    const { x, y, w, h } = plot;
    const px = T => x + (T - 50) / 650 * w;
    [['电离区 ↓', 50, 180, SP_COL.beam], ['饱和区 ↑', 180, 480, SP_COL.good], ['本征区 ↓', 480, 700, SP_COL.warm]]
      .forEach(([name, a, b, c]) => {
        mk('rect', { x: px(a), y, width: px(b) - px(a), height: h, fill: c, 'fill-opacity': 0.10 }, g);
        T(g, name, { x: (px(a) + px(b)) / 2, y: y + 26, size: 17, fill: c, weight: 700, anchor: 'middle' });
      });
    T(g, 'log ρ(T)', { x: x + 8, y: y + 52, size: 17, fill: SP_COL.chalk, weight: 700 });
    const py = v => y + h - spClamp((v + 1.4) / 3.2, 0, 1) * (h - 40) - 6;
    mk('path', { d: spSample(T => T, 50, 700, 120).map(([T], i) =>
      `${i ? 'L' : 'M'}${px(T).toFixed(1)} ${py(logRho(T)).toFixed(1)}`).join(' '),
      stroke: SP_COL.light, 'stroke-width': 4.2, fill: 'none' }, g);
    T(g, '温度 T (K)', { x: x + w / 2, y: y + h + 4, size: 16, fill: SP_COL.dim, anchor: 'middle' });
    let dyn = null;
    return v => {
      if (dyn) dyn.remove();
      dyn = G(g);
      mk('circle', { cx: px(v), cy: py(logRho(v)), r: 10, fill: SP_COL.light, stroke: COL.board, 'stroke-width': 2.5 }, dyn);
      const zone = v < 180 ? '低温电离区：载流子变多，ρ 下降'
        : v < 480 ? '中温饱和区：浓度不变、μ 下降，ρ 上升（器件区）'
        : '高温本征区：载流子暴涨，ρ 掉头向下';
      return `T = ${v} K · ${zone}`;
    };
  });
}

// Drift velocity vs field: Si saturation + GaAs negative differential conductance.
function spVdField(parent, cfg = {}) {
  const slider = cfg.slider || { label: '电场 ℰ', min: 0, max: 10, step: 0.5, init: 1, unit: 'kV/cm' };
  const si = E => 10 * (E / (E + 2.2)) * 1.22;
  const gaas = E => E <= 3 ? 10 * (E / 3) * 1.9 : 10 * (1.9 - 0.95 * (1 - Math.exp(-(E - 3) / 2.6)));
  return spShell(parent, { ...cfg, slider }, (g, plot) => {
    const { x, y, w, h } = plot;
    spAxes(g, plot, { xLab: '电场 ℰ (kV/cm)', yLab: '漂移速度 vd (10⁶ cm/s)',
      xTicks: [[0, '0'], [0.3, '3'], [0.6, '6'], [1, '10']], yTicks: [[0, '0'], [0.5, '10'], [1, '20']] });
    const px = E => x + E / 10 * w;
    const py = v => y + h - spClamp(v / 20, 0, 1) * h;
    const curve = (f, c) => mk('path', { d: spSample(E => E, 0, 10, 110).map(([E], i) =>
      `${i ? 'L' : 'M'}${px(E).toFixed(1)} ${py(f(E)).toFixed(1)}`).join(' '),
      stroke: c, 'stroke-width': 4.2, fill: 'none' }, g);
    curve(si, SP_COL.beam);
    curve(gaas, SP_COL.good);
    T(g, 'Si：速度饱和', { x: px(7.6), y: py(si(7.6)) - 20, size: 18, fill: SP_COL.beam, weight: 700, anchor: 'middle' });
    T(g, 'GaAs：峰后下降（负微分电导）', { x: px(5.4), y: py(gaas(5.4)) - 24, size: 18, fill: SP_COL.good, weight: 700, anchor: 'middle' });
    mk('line', { x1: px(3), y1: y, x2: px(3), y2: y + h, stroke: SP_COL.dim, 'stroke-width': 1.8, 'stroke-dasharray': '6 5' }, g);
    T(g, '阈值 ≈3', { x: px(3), y: y + h - 12, size: 16, fill: SP_COL.dim, weight: 700, anchor: 'middle' });
    let dyn = null;
    return v => {
      if (dyn) dyn.remove();
      dyn = G(g);
      mk('line', { x1: px(v), y1: y, x2: px(v), y2: y + h, stroke: SP_COL.light, 'stroke-width': 2.2, 'stroke-dasharray': '5 5' }, dyn);
      mk('circle', { cx: px(v), cy: py(si(v)), r: 8, fill: SP_COL.beam, stroke: COL.board, 'stroke-width': 2.2 }, dyn);
      mk('circle', { cx: px(v), cy: py(gaas(v)), r: 8, fill: SP_COL.good, stroke: COL.board, 'stroke-width': 2.2 }, dyn);
      const zone = v <= 3 ? '弱场近线性（GaAs 接近速度峰）' : '强场：Si 饱和，GaAs 进入负微分电导区';
      return `ℰ = ${v} kV/cm · ${zone}`;
    };
  });
}

// Finite-slab minority profile sinh[(W-x)/L]/sinh(W/L); slider is W/L.
function spDiffusionLab(parent, cfg = {}) {
  const slider = cfg.slider || { label: 'W / L', min: 0.2, max: 5, step: 0.2, init: 3, unit: '' };
  return spShell(parent, { ...cfg, slider }, (g, plot) => {
    const { x, y, w, h } = plot;
    spAxes(g, plot, { xLab: '位置 x / W（0 注入端 → 1 引出端）', yLab: 'Δn(x)/Δn(0)',
      xTicks: [[0, '0'], [0.5, '0.5'], [1, '1']], yTicks: [[0, '0'], [0.5, '0.5'], [1, '1']] });
    const px = u => x + u * w;
    const py = f => y + h - spClamp(f, 0, 1) * h;
    let dyn = null;
    return v => {
      if (dyn) dyn.remove();
      dyn = G(g);
      const ratio = cfg.fixedW ? cfg.fixedW / v : v;
      const prof = u => Math.sinh(ratio * (1 - u)) / Math.sinh(ratio);
      mk('path', { d: spSample(u => u, 0, 1, 90).map(([u], i) =>
        `${i ? 'L' : 'M'}${px(u).toFixed(1)} ${py(prof(u)).toFixed(1)}`).join(' '),
        stroke: SP_COL.warm, 'stroke-width': 4.4, fill: 'none' }, dyn);
      mk('path', { d: `M${px(0)} ${py(1)} L${px(1)} ${py(0)}`, stroke: SP_COL.dim, 'stroke-width': 2, 'stroke-dasharray': '6 5' }, dyn);
      const zone = ratio >= 3 ? '厚样品 W≫L：近指数衰减，远端影响不到近表面'
        : ratio <= 0.6 ? '薄样品 W≪L：近线性分布，途中几乎不复合（基区做薄）'
        : '中间区：双曲正弦形状，边界影响显著';
      return cfg.fixedW ? `L = ${v} μm（W=${cfg.fixedW} μm）· ${zone}` : `W/L = ${v.toFixed(1)} · ${zone}`;
    };
  });
}

// Thermal voltage lab: kBT/q vs T with Si Dn/Dp conversion readout.
function spThermalLab(parent, cfg = {}) {
  const slider = cfg.slider || { label: '温度 T', min: 100, max: 500, step: 10, init: 200, unit: 'K' };
  return spShell(parent, { ...cfg, slider }, (g, plot) => {
    const { x, y, w, h } = plot;
    spAxes(g, plot, { xLab: '温度 T (K)', yLab: 'kBT/q (mV)',
      xTicks: [[0, '100'], [0.5, '300'], [1, '500']], yTicks: [[0, '0'], [0.6, '25.85'], [1, '43']] });
    const px = T => x + (T - 100) / 400 * w;
    const py = mv => y + h - spClamp(mv / 43, 0, 1) * h;
    mk('path', { d: `M${px(100)} ${py(8.62)} L${px(500)} ${py(43.1)}`, stroke: SP_COL.good, 'stroke-width': 4.2, fill: 'none' }, g);
    mk('circle', { cx: px(300), cy: py(25.85), r: 9, fill: SP_COL.warm, stroke: COL.board, 'stroke-width': 2.4 }, g);
    T(g, '300 K：25.85 mV', { x: px(300) + 18, y: py(25.85) - 16, size: 18, fill: SP_COL.warm, weight: 700 });
    let dyn = null;
    return v => {
      if (dyn) dyn.remove();
      dyn = G(g);
      const vt = v * 0.08617;
      mk('circle', { cx: px(v), cy: py(vt), r: 10, fill: SP_COL.light, stroke: COL.board, 'stroke-width': 2.5 }, dyn);
      return `T = ${v} K · kBT/q ≈ ${vt.toFixed(2)} mV · Dn≈${(1450 * vt / 1000).toFixed(1)}、Dp≈${(500 * vt / 1000).toFixed(1)} cm²/s`;
    };
  });
}

// ---------- Unit 4 dedicated components ----------
// Uniform decay with lifetime slider in microseconds (ch15 quiz).
function spTauDecay(parent, cfg = {}) {
  const slider = cfg.slider || { label: '寿命 τ', min: 1, max: 10, step: 1, init: 2, unit: 'μs' };
  return spShell(parent, { ...cfg, slider }, (g, plot) => {
    const { x, y, w, h } = plot;
    spAxes(g, plot, { xLab: '时间 t (μs)', yLab: 'Δp(t)/Δp(0)',
      xTicks: [[0, '0'], [0.5, '10'], [1, '20']], yTicks: [[0, '0'], [0.37, '37%'], [1, '100%']] });
    const px = t => x + t / 20 * w;
    const py = f => y + h - f * h;
    let dyn = null;
    return v => {
      if (dyn) dyn.remove();
      dyn = G(g);
      mk('path', { d: spSample(t => t, 0, 20, 90).map(([t], i) =>
        `${i ? 'L' : 'M'}${px(t).toFixed(1)} ${py(Math.exp(-t / v)).toFixed(1)}`).join(' '),
        stroke: SP_COL.warm, 'stroke-width': 4.2, fill: 'none' }, dyn);
      mk('circle', { cx: px(v), cy: py(Math.exp(-1)), r: 9, fill: SP_COL.good, stroke: COL.board, 'stroke-width': 2.4 }, dyn);
      T(dyn, `t=τ=${v} μs：37%`, { x: px(v) + 16, y: py(Math.exp(-1)) - 14, size: 18, fill: SP_COL.good, weight: 700 });
      return `τ = ${v} μs · 经 ${v} μs 降到约 37%`;
    };
  });
}

// Drag-length profile: steady exp decay, effective length transitions L -> mu*E*tau.
function spDragLab(parent, cfg = {}) {
  const slider = cfg.slider || { label: '电场 ℰ', min: 0, max: 100, step: 10, init: 0, unit: 'V/cm' };
  const L = 1, drag = E => E / 25; // drag length in units of L
  const eff = E => { const d = drag(E); return 2 / (Math.sqrt(d * d + 4) - d); };
  return spShell(parent, { ...cfg, slider }, (g, plot) => {
    const { x, y, w, h } = plot;
    spAxes(g, plot, { xLab: '深度 x / L', yLab: 'Δp(x)/Δp(0)',
      xTicks: [[0, '0'], [0.33, '2'], [0.67, '4'], [1, '6']], yTicks: [[0, '0'], [0.37, '37%'], [1, '1']] });
    const px = u => x + u / 6 * w;
    const py = f => y + h - spClamp(f, 0, 1) * h;
    mk('path', { d: spSample(u => u, 0, 6, 90).map(([u], i) =>
      `${i ? 'L' : 'M'}${px(u).toFixed(1)} ${py(Math.exp(-u)).toFixed(1)}`).join(' '),
      stroke: SP_COL.dim, 'stroke-width': 2.4, 'stroke-dasharray': '7 6', fill: 'none' }, g);
    T(g, '无场：扩散长度 L', { x: px(1.15), y: py(0.32), size: 17, fill: SP_COL.dim, weight: 700 });
    let dyn = null;
    return v => {
      if (dyn) dyn.remove();
      dyn = G(g);
      const le = eff(v);
      mk('path', { d: spSample(u => u, 0, 6, 90).map(([u], i) =>
        `${i ? 'L' : 'M'}${px(u).toFixed(1)} ${py(Math.exp(-u / le)).toFixed(1)}`).join(' '),
        stroke: SP_COL.good, 'stroke-width': 4.4, fill: 'none' }, dyn);
      const zone = v === 0 ? '无场：衰减长 = 扩散长度 L'
        : drag(v) > 2 ? '强场：衰减长 ≈ 牵引长度 μℰτ，漂移主导'
        : '过渡区：根式平滑过渡，两种机制都在';
      return `ℰ = ${v} V/cm · 有效衰减长 ≈ ${le.toFixed(2)} L · ${zone}`;
    };
  });
}

// Gaussian packet: drifts, broadens and decays with time slider.
function spGaussianPacket(parent, cfg = {}) {
  const slider = cfg.slider || { label: '时间 t/τ', min: 0, max: 3, step: 0.25, init: 0, unit: '' };
  const field = cfg.field === undefined ? 1 : cfg.field;
  return spShell(parent, { ...cfg, slider }, (g, plot) => {
    const { x, y, w, h } = plot;
    spAxes(g, plot, { xLab: '位置 x（注入点为 0）', yLab: 'Δp(x,t)（归一）',
      xTicks: [[0, '−2'], [0.33, '0'], [0.67, '2'], [1, '4']], yTicks: [[0, '0'], [0.5, '0.5'], [1, '1']] });
    const px = u => x + (u + 2) / 6 * w;
    const py = f => y + h - spClamp(f, 0, 1) * h;
    mk('line', { x1: px(0), y1: y, x2: px(0), y2: y + h, stroke: SP_COL.dim, 'stroke-width': 1.8, 'stroke-dasharray': '6 5' }, g);
    T(g, '注入点', { x: px(0) - 34, y: y + 24, size: 16, fill: SP_COL.dim, weight: 700, anchor: 'end' });
    let dyn = null;
    return v => {
      if (dyn) dyn.remove();
      dyn = G(g);
      const t = Math.max(v, 0.04);
      const centre = field * v * 0.9;
      const width = Math.sqrt(0.06 + 0.55 * t);
      const peak = Math.exp(-v) / Math.sqrt(1 + 9 * t) * 1.0;
      const prof = u => peak * Math.exp(-Math.pow(u - centre, 2) / (2 * width * width));
      mk('path', { d: spSample(u => u, -2, 4, 110).map(([u], i) =>
        `${i ? 'L' : 'M'}${px(u).toFixed(1)} ${py(prof(u)).toFixed(1)}`).join(' '),
        stroke: SP_COL.warm, 'stroke-width': 4.4, fill: 'none' }, dyn);
      mk('line', { x1: px(centre), y1: py(prof(centre)), x2: px(centre), y2: y + h, stroke: SP_COL.good, 'stroke-width': 2.2, 'stroke-dasharray': '5 5' }, dyn);
      T(dyn, '包中心', { x: px(centre), y: Math.max(y + 24, py(prof(centre)) - 16), size: 17, fill: SP_COL.good, weight: 700, anchor: 'middle' });
      return `t = ${v.toFixed(2)}τ · 中心 x≈${centre.toFixed(2)} · 峰高 ${Math.round(prof(centre) * 100)}%（展宽摊薄 + 复合衰减）`;
    };
  });
}

// Surface recombination: near-surface concentration collapses as sp grows.
function spSurfaceLab(parent, cfg = {}) {
  const slider = cfg.slider || { label: 'log₁₀(sp)', min: 0, max: 6, step: 0.5, init: 1, unit: '' };
  return spShell(parent, { ...cfg, slider }, (g, plot) => {
    const { x, y, w, h } = plot;
    spAxes(g, plot, { xLab: '距表面深度 x / L', yLab: 'Δp / (gpτp)',
      xTicks: [[0, '0 表面'], [0.5, '2'], [1, '4']], yTicks: [[0, '0'], [0.5, '0.5'], [1, '1']] });
    const px = u => x + u / 4 * w;
    const py = f => y + h - spClamp(f, 0, 1) * h;
    mk('line', { x1: x, y1: py(1), x2: x + w, y2: py(1), stroke: SP_COL.dim, 'stroke-width': 2, 'stroke-dasharray': '7 6' }, g);
    T(g, '体内平衡 gpτp', { x: x + w - 8, y: py(1) - 12, size: 17, fill: SP_COL.dim, weight: 700, anchor: 'end' });
    let dyn = null;
    return v => {
      if (dyn) dyn.remove();
      dyn = G(g);
      const a = Math.pow(10, v - 3); // sp*L/D scaled
      const surf = 1 / (1 + a);
      const prof = u => 1 - (1 - surf) * Math.exp(-u);
      mk('path', { d: spSample(u => u, 0, 4, 90).map(([u], i) =>
        `${i ? 'L' : 'M'}${px(u).toFixed(1)} ${py(prof(u)).toFixed(1)}`).join(' '),
        stroke: SP_COL.bad, 'stroke-width': 4.4, fill: 'none' }, dyn);
      mk('circle', { cx: px(0), cy: py(surf), r: 9, fill: SP_COL.bad, stroke: COL.board, 'stroke-width': 2.4 }, dyn);
      const zone = a < 0.1 ? '弱表面复合（钝化好）：近表面几乎不塌陷'
        : a > 10 ? '强表面复合：表面浓度趋于零，理想漏斗'
        : '中等表面复合：近表面明显被抽低';
      return `sp = 10^${v} cm/s · 表面浓度 ≈ ${Math.round(surf * 100)}% · ${zone}`;
    };
  });
}

// Photon threshold lab: absorption opens at hnu = Eg.
function spPhotonLab(parent, cfg = {}) {
  const slider = cfg.slider || { label: '光子能量 hν', min: 0.6, max: 2, step: 0.1, init: 0.8, unit: 'eV' };
  return spShell(parent, { ...cfg, slider }, (g, plot) => {
    const { x, y, w, h } = plot;
    spAxes(g, plot, { xLab: '光子能量 hν (eV)', yLab: '吸收（相对）',
      xTicks: [[0, '0.6'], [0.37, '1.12'], [1, '2.0']], yTicks: [[0, '0'], [1, '强']] });
    const px = e => x + (e - 0.6) / 1.4 * w;
    const py = f => y + h - spClamp(f, 0, 1) * h;
    const alpha = e => e < 1.12 ? 0 : Math.min(1, Math.sqrt(e - 1.12) * 1.5);
    mk('path', { d: spSample(e => e, 0.6, 2, 90).map(([e], i) =>
      `${i ? 'L' : 'M'}${px(e).toFixed(1)} ${py(alpha(e)).toFixed(1)}`).join(' '),
      stroke: SP_COL.warm, 'stroke-width': 4.4, fill: 'none' }, g);
    mk('line', { x1: px(1.12), y1: y, x2: px(1.12), y2: y + h, stroke: SP_COL.good, 'stroke-width': 2.2, 'stroke-dasharray': '6 5' }, g);
    T(g, 'Si 带隙 Eg=1.12 eV', { x: px(1.12) + 14, y: y + 30, size: 18, fill: SP_COL.good, weight: 700 });
    let dyn = null;
    return v => {
      if (dyn) dyn.remove();
      dyn = G(g);
      mk('circle', { cx: px(v), cy: py(alpha(v)), r: 10, fill: SP_COL.light, stroke: COL.board, 'stroke-width': 2.5 }, dyn);
      return `hν = ${v.toFixed(1)} eV · ${v < 1.12 ? '低于带隙：不能本征吸收，近透明' : '达到带隙：本征吸收打开，成对产生载流子'}`;
    };
  });
}

// Hall lab: VH linear in B; sign set by cfg.type ('n' negative, 'p' positive).
function spHallLab(parent, cfg = {}) {
  const slider = cfg.slider || { label: '磁场 B', min: 0, max: 1, step: 0.1, init: 0.2, unit: 'T' };
  const sign = cfg.type === 'p' ? 1 : -1;
  return spShell(parent, { ...cfg, slider }, (g, plot) => {
    const { x, y, w, h } = plot;
    const midY = y + h / 2;
    mk('line', { x1: x, y1: midY, x2: x + w, y2: midY, stroke: SP_COL.dim, 'stroke-width': 2 }, g);
    T(g, 'VH', { x: x + 8, y: y + 26, size: 18, fill: SP_COL.chalk, weight: 700 });
    T(g, '磁场 B (T)', { x: x + w / 2, y: y + h + 4, size: 16, fill: SP_COL.dim, anchor: 'middle' });
    const px = b => x + b * w;
    const py = v => midY - v * h * 0.42;
    mk('path', { d: `M${px(0)} ${py(0)} L${px(1)} ${py(sign)}`, stroke: sign < 0 ? SP_COL.beam : SP_COL.warm, 'stroke-width': 4.4, fill: 'none' }, g);
    T(g, sign < 0 ? 'n 型：RH < 0' : 'p 型：RH > 0', { x: px(0.62), y: py(sign * 0.62) - 20, size: 19,
      fill: sign < 0 ? SP_COL.beam : SP_COL.warm, weight: 700, anchor: 'middle' });
    let dyn = null;
    return v => {
      if (dyn) dyn.remove();
      dyn = G(g);
      mk('circle', { cx: px(v), cy: py(sign * v), r: 10, fill: SP_COL.light, stroke: COL.board, 'stroke-width': 2.5 }, dyn);
      return `B = ${v.toFixed(1)} T · VH ∝ B（${sign < 0 ? 'n 型为负' : 'p 型为正'}，0.5 T 时为 0.2 T 的 2.5 倍）`;
    };
  });
}

// ---------- Unit 5 dedicated components ----------
// Shockley J-V on log scale, voltage slider in mV.
function spDiodeJV(parent, cfg = {}) {
  const slider = cfg.slider || { label: '电压 V', min: -600, max: 800, step: 20, init: 540, unit: 'mV' };
  return spShell(parent, { ...cfg, slider }, (g, plot) => {
    const { x, y, w, h } = plot;
    spAxes(g, plot, { xLab: '电压 V (mV)', yLab: 'log₁₀(J/Js)',
      xTicks: [[0, '−600'], [0.43, '0'], [0.71, '400'], [1, '800']], yTicks: [[0, '−1'], [0.5, '5'], [1, '12']] });
    const px = v => x + (v + 600) / 1400 * w;
    const py = l => y + h - (l + 1) / 13 * h;
    const logJ = v => Math.log10(Math.max(1e-3, Math.exp(v / 25.85) - 1));
    mk('path', { d: spSample(v => v, -600, 780, 110).map(([v], i) =>
      `${i ? 'L' : 'M'}${px(v).toFixed(1)} ${py(spClamp(logJ(v), -1, 12)).toFixed(1)}`).join(' '),
      stroke: SP_COL.good, 'stroke-width': 4.4, fill: 'none' }, g);
    T(g, '反偏饱和 −Js', { x: px(-420), y: py(-0.2), size: 17, fill: SP_COL.dim, weight: 700, anchor: 'middle' });
    T(g, '60 mV / 十倍', { x: px(560), y: py(10.6), size: 18, fill: SP_COL.good, weight: 700, anchor: 'middle' });
    let dyn = null;
    return v => {
      if (dyn) dyn.remove();
      dyn = G(g);
      mk('circle', { cx: px(v), cy: py(spClamp(logJ(v), -1, 12)), r: 10, fill: SP_COL.light, stroke: COL.board, 'stroke-width': 2.5 }, dyn);
      return `V = ${v} mV · J/Js ≈ ${v < 0 ? '−1（饱和）' : Math.pow(10, logJ(v)).toExponential(1)}`;
    };
  });
}

// Minority profile at depletion edge: forward lift vs reverse extraction.
function spMinorityProfile(parent, cfg = {}) {
  const slider = cfg.slider || { label: '电压 V', min: -400, max: 600, step: 50, init: 0, unit: 'mV' };
  return spShell(parent, { ...cfg, slider }, (g, plot) => {
    const { x, y, w, h } = plot;
    spAxes(g, plot, { xLab: '进入 n 区深度 x / Lp', yLab: 'pn(x)/pn0（log）',
      xTicks: [[0, '0 结边'], [0.5, '2'], [1, '4']], yTicks: [[0, '10⁻²'], [0.4, '1'], [1, '10⁸']] });
    const px = u => x + u / 4 * w;
    const py = l => y + h - (l + 2) / 10 * h;
    mk('line', { x1: x, y1: py(0), x2: x + w, y2: py(0), stroke: SP_COL.dim, 'stroke-width': 2, 'stroke-dasharray': '7 6' }, g);
    T(g, '平衡 pn0', { x: x + w - 8, y: py(0) - 12, size: 17, fill: SP_COL.dim, weight: 700, anchor: 'end' });
    let dyn = null;
    return v => {
      if (dyn) dyn.remove();
      dyn = G(g);
      const edge = v / 59.5; // log10 lift
      const prof = u => edge * Math.exp(-u) + (v < 0 ? 0 : 0);
      const logP = u => v >= 0 ? Math.log10(1 + (Math.pow(10, edge) - 1) * Math.exp(-u))
        : Math.log10(Math.max(0.01, 1 - (1 - Math.pow(10, edge)) * Math.exp(-u)));
      mk('path', { d: spSample(u => u, 0, 4, 90).map(([u], i) =>
        `${i ? 'L' : 'M'}${px(u).toFixed(1)} ${py(spClamp(logP(u), -2, 8)).toFixed(1)}`).join(' '),
        stroke: SP_COL.warm, 'stroke-width': 4.4, fill: 'none' }, dyn);
      const zone = v > 100 ? '正偏注入：边界浓度指数抬升'
        : v < -100 ? '反偏抽取：边界浓度抽空趋零' : '近平衡';
      return `V = ${v} mV · 边界 pn/pn0 ≈ ${Math.pow(10, edge).toExponential(1)} · ${zone}`;
    };
  });
}

// Barrier capacitance vs reverse bias + 1/CT^2 straight line inset data.
function spCapLab(parent, cfg = {}) {
  const slider = cfg.slider || { label: '反偏 Vr', min: 0, max: 10, step: 0.5, init: 0, unit: 'V' };
  return spShell(parent, { ...cfg, slider }, (g, plot) => {
    const { x, y, w, h } = plot;
    spAxes(g, plot, { xLab: '反偏电压 Vr (V)', yLab: 'CT / CT0',
      xTicks: [[0, '0'], [0.5, '5'], [1, '10']], yTicks: [[0, '0'], [0.5, '0.5'], [1, '1']] });
    const px = v => x + v / 10 * w;
    const py = f => y + h - spClamp(f, 0, 1) * h;
    const ct = v => 1 / Math.sqrt(1 + v / 0.8);
    mk('path', { d: spSample(v => v, 0, 10, 90).map(([v], i) =>
      `${i ? 'L' : 'M'}${px(v).toFixed(1)} ${py(ct(v)).toFixed(1)}`).join(' '),
      stroke: SP_COL.beam, 'stroke-width': 4.4, fill: 'none' }, g);
    T(g, '1/CT² 与 V 成直线：斜率测掺杂，截距给 VD', { x: x + w / 2, y: y + 30, size: 18, fill: SP_COL.good, weight: 700, anchor: 'middle' });
    let dyn = null;
    return v => {
      if (dyn) dyn.remove();
      dyn = G(g);
      mk('circle', { cx: px(v), cy: py(ct(v)), r: 10, fill: SP_COL.light, stroke: COL.board, 'stroke-width': 2.5 }, dyn);
      return `Vr = ${v} V · CT ≈ ${Math.round(ct(v) * 100)}% CT0（耗尽变宽，电容下降）`;
    };
  });
}

// Tunnel diode: band-window alignment linked to peak-valley I-V.
function spTunnelDiode(parent, cfg = {}) {
  const slider = cfg.slider || { label: '正偏 V', min: 0, max: 0.6, step: 0.05, init: 0, unit: 'V' };
  return spShell(parent, { ...cfg, slider }, (g, plot) => {
    const { x, y, w, h } = plot;
    // Left half: band window; right half: I-V
    const midX = x + w * 0.52;
    T(g, '能带窗口', { x: x + w * 0.24, y: y + 24, size: 18, fill: SP_COL.chalk, weight: 700, anchor: 'middle' });
    T(g, 'I–V 峰谷', { x: x + w * 0.76, y: y + 24, size: 18, fill: SP_COL.chalk, weight: 700, anchor: 'middle' });
    const ivX = v => midX + 30 + v / 0.6 * (w * 0.4);
    const ivY = i => y + h - i * h * 0.82;
    const cur = v => 0.85 * (v / 0.12) * Math.exp(1 - v / 0.12) * Math.exp(-v / 0.35)
      + 0.9 / (1 + Math.exp(-(v - 0.48) / 0.045));
    mk('path', { d: spSample(v => v, 0, 0.6, 110).map(([v], i) =>
      `${i ? 'L' : 'M'}${ivX(v).toFixed(1)} ${ivY(spClamp(cur(v), 0, 1)).toFixed(1)}`).join(' '),
      stroke: SP_COL.good, 'stroke-width': 4.2, fill: 'none' }, g);
    T(g, '峰', { x: ivX(0.1), y: ivY(0.92), size: 17, fill: SP_COL.good, weight: 700, anchor: 'middle' });
    T(g, '谷', { x: ivX(0.35), y: ivY(0.3), size: 17, fill: SP_COL.bad, weight: 700, anchor: 'middle' });
    let dyn = null;
    return v => {
      if (dyn) dyn.remove();
      dyn = G(g);
      // Bands: n-side left (EF in conduction), p-side right shifts down with V
      const shift = v * h * 0.55;
      const bx1 = x + 20, bx2 = x + w * 0.24, bx3 = x + w * 0.48;
      mk('path', { d: `M${bx1} ${y + h * 0.42} H${bx2}`, stroke: SP_COL.beam, 'stroke-width': 4 }, dyn);
      mk('path', { d: `M${bx1} ${y + h * 0.78} H${bx2}`, stroke: SP_COL.warm, 'stroke-width': 4 }, dyn);
      T(dyn, 'n⁺ Ec', { x: bx1 + 6, y: y + h * 0.42 - 12, size: 16, fill: SP_COL.beam, weight: 700 });
      mk('path', { d: `M${bx2} ${y + h * 0.42 + shift} H${bx3}`, stroke: SP_COL.beam, 'stroke-width': 4 }, dyn);
      mk('path', { d: `M${bx2} ${y + h * 0.78 + shift} H${bx3}`, stroke: SP_COL.warm, 'stroke-width': 4 }, dyn);
      T(dyn, 'p⁺ Ev', { x: bx3 - 6, y: y + h * 0.78 + shift + 26, size: 16, fill: SP_COL.warm, weight: 700, anchor: 'end' });
      const overlap = spClamp(1 - v / 0.35, 0, 1);
      if (overlap > 0.03) {
        mk('rect', { x: bx2 - 46, y: y + h * 0.42, width: 92, height: Math.max(4, h * 0.36 * overlap - shift * 0.2),
          fill: SP_COL.good, 'fill-opacity': 0.3, stroke: SP_COL.good, 'stroke-width': 1.8 }, dyn);
        T(dyn, '隧穿窗口', { x: bx2, y: y + h * 0.42 - 14, size: 16, fill: SP_COL.good, weight: 700, anchor: 'middle' });
      }
      mk('circle', { cx: ivX(v), cy: ivY(spClamp(cur(v), 0, 1)), r: 10, fill: SP_COL.light, stroke: COL.board, 'stroke-width': 2.5 }, dyn);
      const zone = v < 0.12 ? '窗口对齐扩大：电流升至峰值'
        : v < 0.38 ? '窗口错开：电流下降，负阻区' : '过谷值：普通扩散接管';
      return `V = ${v.toFixed(2)} V · ${zone}`;
    };
  });
}

// Injection ratio vs bandgap difference.
function spInjectionRatio(parent, cfg = {}) {
  const slider = cfg.slider || { label: '带隙差 ΔEg', min: 0, max: 0.5, step: 0.05, init: 0, unit: 'eV' };
  return spShell(parent, { ...cfg, slider }, (g, plot) => {
    const { x, y, w, h } = plot;
    spAxes(g, plot, { xLab: '带隙差 ΔEg (eV)', yLab: 'log₁₀ 注入比提升',
      xTicks: [[0, '0'], [0.6, '0.3'], [1, '0.5']], yTicks: [[0, '0'], [0.5, '4'], [1, '8']] });
    const px = d => x + d / 0.5 * w;
    const py = l => y + h - l / 8 * h;
    mk('path', { d: `M${px(0)} ${py(0)} L${px(0.5)} ${py(0.5 / 0.0595)}`,
      stroke: SP_COL.good, 'stroke-width': 4.4, fill: 'none' }, g);
    T(g, '每 +60 meV 约 ×10', { x: px(0.3), y: py(6.4), size: 18, fill: SP_COL.good, weight: 700, anchor: 'middle' });
    let dyn = null;
    return v => {
      if (dyn) dyn.remove();
      dyn = G(g);
      mk('circle', { cx: px(v), cy: py(v / 0.0595), r: 10, fill: SP_COL.light, stroke: COL.board, 'stroke-width': 2.5 }, dyn);
      return `ΔEg = ${v.toFixed(2)} eV · 注入比提升约 10^${(v / 0.0595).toFixed(1)} 倍`;
    };
  });
}

// ---------- Unit 6 dedicated components ----------
// Four metal-semiconductor combinations: slider steps through n/p x Wm>/​<Ws.
function spContactFour(parent, cfg = {}) {
  const slider = cfg.slider || { label: '组合', min: 0, max: 3, step: 1, init: 0, unit: '' };
  const combos = [
    { type: 'n 型', rel: 'Wm > Ws', bend: 1, verdict: '阻挡层 · 肖特基整流', col: SP_COL.bad },
    { type: 'n 型', rel: 'Wm < Ws', bend: -1, verdict: '反阻挡层 · 欧姆特性', col: SP_COL.good },
    { type: 'p 型', rel: 'Wm > Ws', bend: -1, verdict: '反阻挡层 · 欧姆特性', col: SP_COL.good },
    { type: 'p 型', rel: 'Wm < Ws', bend: 1, verdict: '阻挡层 · 肖特基整流', col: SP_COL.bad },
  ];
  return spShell(parent, { ...cfg, slider }, (g, plot) => {
    const { x, y, w, h } = plot;
    let dyn = null;
    return v => {
      if (dyn) dyn.remove();
      dyn = G(g);
      const c = combos[spClamp(Math.round(v), 0, 3)];
      const mx = x + w * 0.34;
      mk('rect', { x, y: y + 30, width: w * 0.3, height: h - 60, fill: SP_COL.dim, 'fill-opacity': 0.3, stroke: SP_COL.dim, 'stroke-width': 2.2 }, dyn);
      T(dyn, '金属', { x: x + w * 0.15, y: y + h / 2, size: 22, fill: SP_COL.chalk, weight: 700, anchor: 'middle' });
      const ecY = y + h * 0.34, evY = y + h * 0.72;
      const bendPx = c.bend * h * 0.2;
      mk('path', { d: `M${mx} ${ecY - bendPx} Q${mx + w * 0.2} ${ecY - bendPx * 0.4} ${x + w} ${ecY}`,
        stroke: SP_COL.beam, 'stroke-width': 4.2, fill: 'none' }, dyn);
      mk('path', { d: `M${mx} ${evY - bendPx} Q${mx + w * 0.2} ${evY - bendPx * 0.4} ${x + w} ${evY}`,
        stroke: SP_COL.warm, 'stroke-width': 4.2, fill: 'none' }, dyn);
      T(dyn, 'Ec', { x: x + w - 8, y: ecY - 12, size: 18, fill: SP_COL.beam, weight: 700, anchor: 'end' });
      T(dyn, 'Ev', { x: x + w - 8, y: evY + 30, size: 18, fill: SP_COL.warm, weight: 700, anchor: 'end' });
      T(dyn, `${c.type} · ${c.rel}`, { x: x + w / 2, y: y + 26, size: 21, fill: SP_COL.chalk, weight: 700, anchor: 'middle' });
      T(dyn, c.bend > 0 ? '表面多子耗尽，能带弯曲成势垒' : '表面多子积累，能带反弯低阻',
        { x: x + w * 0.67, y: y + h - 14, size: 18, fill: c.col, weight: 700, anchor: 'middle' });
      return `${c.type} + ${c.rel} → ${c.verdict}`;
    };
  });
}

// Schottky J-V, bias slider in volts.
function spSchottkyJV(parent, cfg = {}) {
  const slider = cfg.slider || { label: '偏压 V', min: -0.6, max: 0.6, step: 0.1, init: -0.4, unit: 'V' };
  return spShell(parent, { ...cfg, slider }, (g, plot) => {
    const { x, y, w, h } = plot;
    spAxes(g, plot, { xLab: '偏压 V (V，金属相对半导体)', yLab: 'log₁₀(J/Js)',
      xTicks: [[0, '−0.6'], [0.5, '0'], [1, '0.6']], yTicks: [[0, '−1'], [0.5, '4'], [1, '9']] });
    const px = v => x + (v + 0.6) / 1.2 * w;
    const py = l => y + h - (l + 1) / 10 * h;
    const logJ = v => Math.log10(Math.max(0.05, Math.exp(v / 0.02585) - 1));
    mk('path', { d: spSample(v => v, -0.6, 0.56, 110).map(([v], i) =>
      `${i ? 'L' : 'M'}${px(v).toFixed(1)} ${py(spClamp(logJ(v), -1, 9)).toFixed(1)}`).join(' '),
      stroke: SP_COL.good, 'stroke-width': 4.4, fill: 'none' }, g);
    T(g, '反偏饱和（Js 大、更漏）', { x: px(-0.32), y: py(0.4), size: 17, fill: SP_COL.dim, weight: 700, anchor: 'middle' });
    let dyn = null;
    return v => {
      if (dyn) dyn.remove();
      dyn = G(g);
      mk('circle', { cx: px(v), cy: py(spClamp(logJ(v), -1, 9)), r: 10, fill: SP_COL.light, stroke: COL.board, 'stroke-width': 2.5 }, dyn);
      return `V = ${v.toFixed(1)} V · ${v > 0.15 ? '正偏导通：势垒压低，电子流指数增大' : v < -0.15 ? '反偏饱和：只剩金属越垒小电流' : '近零偏'}`;
    };
  });
}

// Heavy-doping tunnel ohmic contact: barrier thins, contact resistance collapses.
function spOhmicLab(parent, cfg = {}) {
  const slider = cfg.slider || { label: 'log₁₀(ND)', min: 15, max: 20, step: 0.5, init: 16, unit: '' };
  return spShell(parent, { ...cfg, slider }, (g, plot) => {
    const { x, y, w, h } = plot;
    let dyn = null;
    return v => {
      if (dyn) dyn.remove();
      dyn = G(g);
      const thin = spClamp((v - 15) / 5, 0, 1);
      const bw = w * (0.42 - thin * 0.36);
      const mx = x + w * 0.3;
      mk('rect', { x, y: y + 30, width: w * 0.26, height: h - 90, fill: SP_COL.dim, 'fill-opacity': 0.3, stroke: SP_COL.dim, 'stroke-width': 2.2 }, dyn);
      T(dyn, '金属', { x: x + w * 0.13, y: y + h / 2, size: 21, fill: SP_COL.chalk, weight: 700, anchor: 'middle' });
      const ecY = y + h * 0.36;
      mk('path', { d: `M${mx} ${ecY - h * 0.22} Q${mx + bw} ${ecY - h * 0.2} ${mx + bw + w * 0.1} ${ecY} H${x + w}`,
        stroke: SP_COL.beam, 'stroke-width': 4.2, fill: 'none' }, dyn);
      T(dyn, 'Ec 势垒（高度不变，宽度变薄）', { x: x + w * 0.68, y: y + 30, size: 18, fill: SP_COL.beam, weight: 700, anchor: 'middle' });
      const nArrows = 1 + Math.round(thin * 5);
      for (let i = 0; i < nArrows; i++) {
        spArrow(dyn, mx - 30, ecY - 60 + i * 34, mx + bw + 60, ecY - 60 + i * 34,
          { color: SP_COL.good, width: 3.2, head: 11 });
      }
      T(dyn, thin > 0.7 ? '隧穿畅通：低阻、近线性' : thin > 0.35 ? '隧穿开始显著' : '势垒太宽：整流挡路',
        { x: x + w * 0.62, y: y + h - 16, size: 19, fill: thin > 0.7 ? SP_COL.good : SP_COL.dim, weight: 700, anchor: 'middle' });
      const rc = Math.pow(10, 3 - thin * 5);
      return `ND = 10^${v} cm⁻³ · 接触电阻相对值约 ${rc.toExponential(0)}（重掺杂塌陷）`;
    };
  });
}
