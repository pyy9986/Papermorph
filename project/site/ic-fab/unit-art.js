// Chalk sketches for unit headers on the contents page (viewBox 0 0 600 180; keep left ~200px light).
'use strict';
(() => {
  let k = 0;
  const P = (d, cls = '', extra = '') => `<path class="d ${cls}" pathLength="1" style="--k:${k++}" d="${d}" ${extra}/>`;
  const Tx = (x, y, s, size = 18, cls = '', anchor = 'start') => `<text class="t ${cls}" style="--k:${k++}" x="${x}" y="${y}" font-size="${size}" text-anchor="${anchor}">${s}</text>`;
  const C = (cx, cy, r, cls = '') => `<circle class="d ${cls}" pathLength="1" style="--k:${k++}" cx="${cx}" cy="${cy}" r="${r}"/>`;
  const reset = s => { k = 0; return s; };

  window.UNIT_ART = [
    // Unit 1: Conformal thin-film deposition on a trench + gas-phase flow arrow
    reset(
      P('M248 118 H326 V150 H386 V118 H464', 'a') +
      P('M248 104 H340 V136 H372 V104 H464') +
      P('M300 44 V86 M356 44 V108 M412 44 V86', 'a faint', 'stroke-dasharray="5 5"') +
      `<circle class="t hop" r="5" fill="currentColor" stroke="none" style="--k:${k++};offset-path:path('M356 40 V116')"/>` +
      Tx(496, 86, 'CVD', 17, '', 'middle') +
      Tx(496, 114, 'ALD', 17, 'a', 'middle')
    ),
    // Unit 2: PVD target + plasma arc + sputtering onto wafer
    reset(
      P('M260 56 H420 V74 H260 Z', 'a') +
      P('M272 134 H408 V150 H272 Z') +
      P('M286 78 C312 106, 368 106, 394 78', 'a faint', 'stroke-dasharray="5 4"') +
      P('M312 78 L296 130 M340 78 V130 M368 78 L384 130') +
      `<circle class="t hop" r="5" fill="currentColor" stroke="none" style="--k:${k++};offset-path:path('M340 78 V130')"/>` +
      Tx(496, 86, 'PVD', 17, '', 'middle') +
      Tx(496, 114, 'E-plate', 16, 'a', 'middle')
    ),
    // Unit 3: Photolithography mask + exposure beam + standing wave in resist
    reset(
      P('M248 48 H310 M340 48 H382 M412 48 H466', 'a') +
      P('M310 48 V116 M340 48 V116 M382 48 V116 M412 48 V116', 'a faint', 'stroke-dasharray="5 5"') +
      P('M248 118 H466 V148 H248 Z') +
      P('M498 46 Q518 62, 498 78 Q478 94, 498 110 Q518 126, 498 142') +
      `<circle class="t hop" r="5" fill="currentColor" stroke="none" style="--k:${k++};offset-path:path('M325 32 V116')"/>` +
      Tx(542, 92, 'PEB', 16, 'a', 'middle')
    ),
    // Unit 4: Diffraction grating orders + projection lens aperture (NA)
    reset(
      P('M248 46 V136', 'a faint', 'stroke-dasharray="6 5"') +
      P('M248 91 L372 91 M248 91 L372 48 M248 91 L372 134', 'a') +
      P('M372 34 C394 64, 394 118, 372 148 C350 118, 350 64, 372 34 Z') +
      P('M372 48 L478 91 M372 91 H478 M372 134 L478 91') +
      C(478, 91, 6) +
      `<circle class="t hop" r="5" fill="currentColor" stroke="none" style="--k:${k++};offset-path:path('M248 91 L372 48 L478 91')"/>` +
      Tx(532, 96, 'NA / λ', 17, '', 'middle')
    ),
    // Unit 5: Diamond cubic lattice cell + CZ pulled silicon ingot
    reset(
      P('M248 64 L318 64 L318 134 L248 134 Z') +
      P('M276 42 L346 42 L346 112 L276 112 Z', 'a') +
      P('M248 64 L276 42 M318 64 L346 42 M318 134 L346 112 M248 134 L276 112', 'a faint', 'stroke-dasharray="4 4"') +
      C(283, 99, 5) + C(311, 77, 5) +
      P('M418 142 C418 118, 466 118, 466 142 Z', 'a') +
      P('M442 42 V72') +
      P('M426 84 C426 70, 458 70, 458 84 L462 126 H422 Z') +
      `<circle class="t hop" r="4.5" fill="currentColor" stroke="none" style="--k:${k++};offset-path:path('M442 42 V120')"/>` +
      Tx(530, 86, 'Si', 19, '', 'middle') +
      Tx(530, 114, 'CZ / FZ', 15, 'a', 'middle')
    ),
    // Unit 6: Deal-Grove thermal oxidation linear-parabolic growth curve
    reset(
      P('M248 38 V142 H458', 'a') +
      P('M248 140 Q296 104, 344 78 T454 46') +
      P('M248 140 L342 54', 'a faint', 'stroke-dasharray="5 5"') +
      `<circle class="t hop" r="5" fill="currentColor" stroke="none" style="--k:${k++};offset-path:path('M248 140 Q296 104, 344 78 T454 46')"/>` +
      Tx(524, 84, 'SiO₂', 19, '', 'middle') +
      Tx(524, 114, 'B / A', 16, 'a', 'middle')
    ),
    // Unit 7: Fick diffusion erfc vs Gaussian concentration profiles
    reset(
      P('M248 38 V142 H458', 'a') +
      P('M248 48 C286 52, 316 116, 448 136') +
      P('M248 76 C296 80, 356 110, 450 132', 'a', 'stroke-dasharray="6 4"') +
      `<circle class="t hop" r="5" fill="currentColor" stroke="none" style="--k:${k++};offset-path:path('M248 48 C286 52, 316 116, 448 136')"/>` +
      Tx(526, 84, 'Fick', 18, '', 'middle') +
      Tx(526, 114, 'erfc / G', 15, 'a', 'middle')
    ),
    // Unit 8: Ion implantation beam + Gaussian projected range Rp profile
    reset(
      P('M242 90 H334', 'a') +
      P('M258 76 H328 M258 104 H328', 'a faint', 'stroke-dasharray="5 5"') +
      P('M342 42 V140 H472', 'a') +
      P('M346 138 C372 138, 386 48, 408 48 C430 48, 444 138, 470 138') +
      P('M408 48 V140', 'a faint', 'stroke-dasharray="4 4"') +
      `<circle class="t hop" r="5" fill="currentColor" stroke="none" style="--k:${k++};offset-path:path('M242 90 H342')"/>` +
      Tx(408, 34, 'Rp', 15, 'a', 'middle') +
      Tx(534, 86, 'Implant', 16, '', 'middle') +
      Tx(534, 114, 'ΔRp', 16, 'a', 'middle')
    ),
  ];
})();
