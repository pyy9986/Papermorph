// Chalk sketches for unit headers on the contents page (viewBox 0 0 600 180; keep left ~200px light).
'use strict';
(() => {
  let k = 0;
  const P = (d, cls = '', extra = '') => `<path class="d ${cls}" pathLength="1" style="--k:${k++}" d="${d}" ${extra}/>`;
  const Tx = (x, y, s, size = 16, cls = '', anchor = 'start') => `<text class="t ${cls}" style="--k:${k++}" x="${x}" y="${y}" font-size="${size}" text-anchor="${anchor}">${s}</text>`;
  const C = (cx, cy, r, cls = '') => `<circle class="d ${cls}" pathLength="1" style="--k:${k++}" cx="${cx}" cy="${cy}" r="${r}"/>`;
  const reset = s => { k = 0; return s; };

  const ART_U4 = reset(
    // Unit 4 (reserved for ch08–ch11): Anisotropic 54.74° KOH V-groove + DRIE Bosch scalloped trench
    P('M232 64 H378 V142 H232 Z', 'a') +
    P('M258 64 L305 128 L352 64') +
    P('M232 64 H258 M352 64 H378', 'a') +
    Tx(305, 162, '54.74° {111}', 15, '', 'middle') +
    P('M424 60 H464 V76 C458 82, 470 88, 464 96 C458 104, 470 110, 464 118 C458 126, 470 132, 464 138 H516 C510 132, 522 126, 516 118 C510 110, 522 104, 516 96 C510 88, 522 82, 516 76 V60 H556', 'a') +
    `<circle class="t hop" r="4.5" fill="currentColor" stroke="none" style="--k:${k++};offset-path:path('M490 44 V130')"/>` +
    Tx(490, 162, 'DRIE Bosch', 15, 'a', 'middle')
  );
  const ART_U5 = reset(
    // Unit 5: Surface micromachining released polysilicon bridge + anti-stiction dimples
    P('M250 132 H548', 'a') +
    P('M276 132 V72 H522 V132') +
    P('M276 92 H522', 'a faint', 'stroke-dasharray="5 5"') +
    P('M300 92 V132 M498 92 V132') +
    P('M348 92 V104 H358 V92 M440 92 V104 H450 V92', 'a') +
    `<circle class="t hop" r="4.5" fill="currentColor" stroke="none" style="--k:${k++};offset-path:path('M320 114 H480')"/>` +
    Tx(399, 54, 'Poly-Si / 牺牲层释放', 15, '', 'middle') +
    Tx(399, 158, 'Dimple 抗黏附', 15, 'a', 'middle')
  );
  const ART_U6 = reset(
    // Unit 6: Wheatstone diamond bridge + piezoresistive cantilever, ΔR/R = G·s
    P('M260 96 L318 46 L376 96 L318 146 Z', 'a') +
    P('M270 94 L286 82 M350 110 L366 98 M308 66 L328 52 M308 126 L328 140', 'a faint') +
    Tx(318, 101, 'ΔV', 14, 'a', 'middle') +
    P('M410 64 V128 M420 92 H558', 'a') +
    P('M428 86 H474', 'a faint') +
    P('M558 108 V146 M552 138 L558 147 L564 138', 'a') +
    `<circle class="t hop" r="4.5" fill="currentColor" stroke="none" style="--k:${k++};offset-path:path('M424 92 H548')"/>` +
    Tx(318, 168, '惠斯通电桥', 14, '', 'middle') +
    Tx(500, 168, 'ΔR/R = G·s', 15, 'a', 'middle')
  );
  const ART_U7 = reset(
    // Unit 7: piezoelectric bimorph bending beam + SAW IDT fingers, D = dT + εE
    P('M230 64 V128 M230 88 H360', 'a') +
    P('M230 82 C274 80, 316 68, 356 48', 'a') +
    P('M230 94 C278 92, 322 80, 364 60', 'a faint') +
    P('M360 86 C376 76, 384 64, 388 48', 'a') +
    `<circle class="t hop" r="4.5" fill="currentColor" stroke="none" style="--k:${k++};offset-path:path('M250 84 C292 82, 330 68, 360 50')"/>` +
    Tx(296, 160, 'D = dT + εE', 15, '', 'middle') +
    P('M414 62 V126 M556 62 V126', 'a') +
    P('M414 68 H498 M414 84 H498 M414 100 H498 M414 116 H498', 'a') +
    P('M556 76 H470 M556 92 H470 M556 108 H470', 'a faint') +
    Tx(486, 160, 'SAW / IDT', 15, 'a', 'middle')
  );
  const ART_U8 = reset(
    // Unit 8: B-H hysteresis loop + current-carrying wire Lorentz force, F = I·l×B
    P('M238 92 H374 M300 138 V36', 'a faint') +
    P('M262 92 C268 58 282 48 300 48 C324 48 338 68 346 94 C352 120 334 138 306 136 C280 134 264 114 262 92', 'a') +
    Tx(376, 82, 'H', 14, 'a') +
    Tx(300, 32, 'B', 14, 'a', 'middle') +
    Tx(300, 166, 'B-H 磁滞回线', 15, '', 'middle') +
    P('M420 94 H548 M552 94 L540 88 L540 100', 'a') +
    P('M456 42 V134 M488 42 V134 M520 42 V134', 'a faint') +
    C(482, 94, 8, 'a') +
    `<circle class="t" cx="482" cy="94" r="2.6" fill="currentColor" style="--k:${k++}"/>` +
    Tx(484, 166, 'F = I·l×B', 15, 'a', 'middle')
  );
  const ART_U9 = reset(
    // Unit 9: tunnel barrier exponential decay + diffraction-grating interference
    P('M238 132 H380 M250 46 V136', 'a faint') +
    P('M286 46 H322 V108 H286', 'a') +
    P('M322 62 C342 76, 358 112, 376 126', 'a') +
    `<circle class="t hop" r="4.5" fill="currentColor" stroke="none" style="--k:${k++};offset-path:path('M322 62 C342 76, 358 112, 376 126')"/>` +
    Tx(322, 166, '隧道：Å 级指数衰减', 14, '', 'middle') +
    P('M414 100 H546', 'a faint') +
    P('M426 78 V104 M446 78 V104 M466 78 V104 M486 78 V104 M506 78 V104 M526 78 V104', 'a') +
    P('M414 58 C428 36 442 36 456 58 C470 80 484 80 498 58 C512 36 526 36 540 58 C546 68 550 72 554 76', 'a faint') +
    Tx(484, 166, 'I = I₀ sin²(2πd/λ)', 14, 'a', 'middle')
  );
  window.MEMS_ART_U4 = ART_U4;
  window.UNIT_ART = [
    reset(
      // Unit 1: Cantilever beam bending + resonance peak curve
      P('M240 44 V136 M240 58 H230 M240 80 H230 M240 102 H230 M240 124 H230', 'a') +
      P('M240 82 H356', 'a faint', 'stroke-dasharray="5 5"') +
      P('M240 82 C292 82, 326 96, 356 126') +
      P('M356 84 V120 M351 112 L356 121 L361 112', 'a') +
      Tx(300, 148, 'k = 3EI/L³', 15, '', 'middle') +
      P('M414 38 V142 H566', 'a') +
      P('M420 136 C458 134, 474 128, 488 46 C502 128, 518 134, 560 136') +
      `<circle class="t hop" r="5" fill="currentColor" stroke="none" style="--k:${k++};offset-path:path('M420 136 C458 134, 474 128, 488 46 C502 128, 518 134, 560 136')"/>` +
      Tx(490, 34, 'f₀ / Q', 15, 'a', 'middle')
    ),
    reset(
      // Unit 2: Parallel-plate electrostatic actuator + comb drive fingers
      P('M244 134 H354 M244 126 H354', 'a') +
      P('M252 68 H346') +
      P('M299 36 V68 M290 44 H308 M290 54 H308', 'a') +
      P('M264 78 V116 M299 78 V116 M334 78 V116', 'a faint', 'stroke-dasharray="4 4"') +
      Tx(299, 156, 'Pull-in d₀/3', 15, '', 'middle') +
      P('M410 46 V136 M410 60 H478 M410 92 H478 M410 124 H478') +
      P('M560 46 V136 M560 76 H460 M560 108 H460', 'a') +
      `<circle class="t hop" r="4.5" fill="currentColor" stroke="none" style="--k:${k++};offset-path:path('M460 76 H520')"/>` +
      Tx(486, 156, 'Comb Drive', 15, 'a', 'middle')
    ),
    reset(
      // Unit 3: Thermal bimorph bending arc + Seebeck thermocouple loop
      P('M244 64 V134') +
      P('M244 88 C296 86, 336 68, 368 42', 'a') +
      P('M244 98 C298 96, 338 78, 372 52') +
      Tx(310, 146, 'Δα · ΔT', 15, '', 'middle') +
      P('M428 122 L492 52 L556 122', 'a') +
      P('M428 122 H472 M512 122 H556') +
      C(492, 52, 7, 'a') +
      C(479, 122, 5) + C(505, 122, 5) +
      `<circle class="t hop" r="4.5" fill="currentColor" stroke="none" style="--k:${k++};offset-path:path('M428 122 L492 52 L556 122')"/>` +
    Tx(492, 152, 'Seebeck ΔV', 15, 'a', 'middle')
    ),
    ART_U4,
    ART_U5,
    ART_U6,
    ART_U7,
    ART_U8,
    ART_U9,
  ];
})();
