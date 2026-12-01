/* @ds-bundle: {"format":4,"namespace":"Sagax","components":[{"name":"Button"},{"name":"Answer"},{"name":"QuestionCard"},{"name":"Chip"},{"name":"SegmentBar"},{"name":"OopsPanel"},{"name":"Medal"},{"name":"Sax"}]} */
(function () {
  var React = window.React, h = React.createElement;
  function cx() { return Array.prototype.filter.call(arguments, Boolean).join(' '); }
  var ICONS = {
    check: 'M5 12.5l4.5 4.5L19 7.5',
    x: 'M6 6l12 12M18 6L6 18',
    flame: 'M12 3c1 3 5 5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-4 2.5-6 1 1.5 1.5 2.5 1.5 4 1.5-2 2-5 1-8z'
  };
  function Icon(p) {
    return h('svg', { width: p.size || 18, height: p.size || 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: p.weight || 2.5, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true' }, h('path', { d: ICONS[p.name] }));
  }

  function Button(p) {
    var variant = p.variant || 'primary';
    var cls = cx('sx', 'sx-btn', 'sx-btn--' + variant, p.block && 'sx-btn--block', p.className);
    if (p.href) return h('a', { className: cls, href: p.href }, p.children);
    return h('button', { type: 'button', className: cls, disabled: p.disabled, onClick: p.onClick }, p.children);
  }

  function Answer(p) {
    var state = p.state || 'idle';
    var mark = state === 'correct' ? h(Icon, { name: 'check' }) : state === 'wrong' ? h('span', { style: { color: 'var(--violet-deep)' } }, h(Icon, { name: 'x' })) : null;
    return h('button', { type: 'button', className: cx('sx', 'sx-ans', state !== 'idle' && 'sx-ans--' + state), onClick: p.onClick, 'aria-pressed': state === 'selected' },
      h('span', { className: 'sx-ans__k' }, p.index || 1),
      h('span', null, p.children),
      mark && h('span', { className: 'sx-ans__mark' }, mark));
  }

  function Dots(p) {
    var out = [];
    for (var i = 0; i < 3; i++) out.push(h('i', { key: i, className: i < p.level ? 'on' : '' }));
    return h('span', { className: 'sx-dots', 'aria-label': 'Difficulté ' + p.level + ' sur 3' }, out);
  }
  function QuestionCard(p) {
    return h('div', { className: 'sx sx-card sx-q' },
      h('div', { className: 'sx-q__top' }, h('span', { className: 'sx-label' }, p.category), h(Dots, { level: p.difficulty || 1 })),
      h('p', { className: 'sx-q__text' }, p.children));
  }

  function Chip(p) {
    var tone = p.tone || 'neutral';
    return h('span', { className: cx('sx', 'sx-chip', tone !== 'neutral' && 'sx-chip--' + tone) }, p.icon === 'flame' ? h(Icon, { name: 'flame', size: 16, weight: 2 }) : null, p.children);
  }

  function SegmentBar(p) {
    var total = p.total || 10, value = Math.max(0, Math.min(total, p.value || 0)), cells = [];
    for (var i = 0; i < total; i++) cells.push(h('span', { key: i, className: i < value ? 'on' : '', style: { height: (p.height || 10) + 'px' } }));
    return h('div', { className: cx('sx', 'sx-seg', p.tone === 'or' && 'sx-seg--or'), role: 'progressbar', 'aria-valuenow': value, 'aria-valuemax': total, 'aria-label': p.label || 'Progression' }, cells);
  }

  /* ---- Sax, the fox-cube: head grows 5% per level ---- */
  function Sax(p) {
    var lvl = Math.max(1, Math.min(10, p.level || 1)), mood = p.mood || 'neutre', b = p.size || 40, pad = 8;
    var hs = b * 1.25 * (1 + 0.05 * (lvl - 1)), dxb = .5 * b, dyb = .38 * b, dxh = .5 * hs, dyh = .38 * hs, leg = .18 * b;
    var tw = Math.max(hs + dxh, b + dxb + .9 * b), th = leg + b + hs + .42 * hs + dyh;
    var W = Math.round(tw + 2 * pad), H = Math.round(th + 2 * pad), G = H - pad;
    var cxp = W / 2 - Math.max(dxh, dxb) / 2, bx = cxp - b / 2, by = G - leg - b, hx = cxp - hs / 2, hy = by - hs;
    var E = '#070a1a', O = '#ffbf1f', V = '#a174ff', B = '#3366f0', BD = '#1f45b8', k = 0, els = [];
    function f(n) { return n.toFixed(1); }
    function add(tag, attrs) { attrs.key = k++; els.push(h(tag, attrs)); }
    function cube(x, y, s, front, dx, dy) {
      var st = { stroke: '#f6f7fb', strokeWidth: 1.2 };
      add('polygon', Object.assign({ points: [f(x), f(y), f(x + dx), f(y - dy), f(x + s + dx), f(y - dy), f(x + s), f(y)].join(' '), fill: '#e4e4ea' }, st));
      add('polygon', Object.assign({ points: [f(x + s), f(y), f(x + s + dx), f(y - dy), f(x + s + dx), f(y + s - dy), f(x + s), f(y + s)].join(' '), fill: '#8e8e9a' }, st));
      add('rect', Object.assign({ x: f(x), y: f(y), width: f(s), height: f(s), fill: front }, st));
    }
    add('rect', { x: f(bx + .14 * b), y: f(G - leg), width: f(.22 * b), height: f(leg), fill: BD });
    add('rect', { x: f(bx + .64 * b), y: f(G - leg), width: f(.22 * b), height: f(leg), fill: BD });
    var ts = .4 * b;
    cube(bx + b + dxb + .25 * b, by - .05 * b, ts, '#ffffff', .5 * ts, .38 * ts);
    cube(bx + b + dxb - .12 * b, by + .3 * b, ts * 1.05, V, .5 * ts, .38 * ts);
    cube(bx, by, b, O, dxb, dyb);
    cube(hx, hy, hs, B, dxh, dyh);
    [[.08, .38, .16], [.62, .92, .84]].forEach(function (e, i) {
      if (mood === 'oups' && i === 1) { add('polygon', { points: [f(hx + e[0] * hs), f(hy), f(hx + e[1] * hs), f(hy), f(hx + 1.12 * hs), f(hy - .16 * hs)].join(' '), fill: BD }); return; }
      add('polygon', { points: [f(hx + e[0] * hs), f(hy), f(hx + e[1] * hs), f(hy), f(hx + e[2] * hs), f(hy - .42 * hs)].join(' '), fill: BD });
      add('polygon', { points: [f(hx + (e[0] + .08) * hs), f(hy), f(hx + (e[1] - .08) * hs), f(hy), f(hx + e[2] * hs), f(hy - .26 * hs)].join(' '), fill: V });
    });
    var ew = .2 * hs, eh = .24 * hs, ey = hy + .28 * hs, sw = .06 * hs;
    [hx + .18 * hs, hx + .62 * hs].forEach(function (ex, i) {
      if (mood === 'joie') { add('path', { d: 'M' + f(ex) + ' ' + f(ey + eh * .7) + ' Q' + f(ex + ew / 2) + ' ' + f(ey) + ' ' + f(ex + ew) + ' ' + f(ey + eh * .7), fill: 'none', stroke: '#fff', strokeWidth: f(sw), strokeLinecap: 'round' }); return; }
      if (mood === 'encourage' && i === 1) { add('path', { d: 'M' + f(ex) + ' ' + f(ey + eh * .55) + ' L' + f(ex + ew) + ' ' + f(ey + eh * .55), stroke: '#fff', strokeWidth: f(sw), strokeLinecap: 'round' }); return; }
      if (mood === 'oups') {
        add('circle', { cx: f(ex + ew / 2), cy: f(ey + eh / 2), r: f(ew * .68), fill: '#fff' });
        add('circle', { cx: f(ex + ew / 2 + ew * .12), cy: f(ey + eh / 2 + eh * .05), r: f(ew * .22), fill: E }); return;
      }
      add('rect', { x: f(ex), y: f(ey), width: f(ew), height: f(eh), rx: f(.03 * hs), fill: '#fff' });
      add('rect', { x: f(ex + ew * .45), y: f(mood === 'pense' ? ey + eh * .05 : ey + eh * .42), width: f(ew * .45), height: f(eh * .5), fill: E });
    });
    add('polygon', { points: [f(hx), f(hy + .62 * hs), f(hx + .5 * hs), f(hy + .5 * hs), f(hx + hs), f(hy + .62 * hs), f(hx + hs), f(hy + hs), f(hx), f(hy + hs)].join(' '), fill: '#fff' });
    add('rect', { x: f(hx + .41 * hs), y: f(hy + .6 * hs), width: f(.18 * hs), height: f(.11 * hs), rx: f(.03 * hs), fill: V, stroke: E, strokeWidth: f(.025 * hs) });
    [hx + .07 * hs, hx + .79 * hs].forEach(function (x) { add('rect', { x: f(x), y: f(hy + .68 * hs), width: f(.14 * hs), height: f(.07 * hs), rx: f(.035 * hs), fill: V, opacity: .85 }); });
    if (mood === 'joie' || mood === 'encourage') add('path', { d: 'M' + f(hx + .38 * hs) + ' ' + f(hy + .78 * hs) + ' Q' + f(hx + .5 * hs) + ' ' + f(hy + .88 * hs) + ' ' + f(hx + .62 * hs) + ' ' + f(hy + .78 * hs), fill: 'none', stroke: E, strokeWidth: f(.045 * hs), strokeLinecap: 'round' });
    if (mood === 'oups') add('ellipse', { cx: f(hx + .5 * hs), cy: f(hy + .84 * hs), rx: f(.05 * hs), ry: f(.06 * hs), fill: E });
    if (mood === 'pense') add('text', { x: f(hx + hs + dxh + 2), y: f(hy - .1 * hs), fontFamily: 'JetBrains Mono, monospace', fontWeight: 700, fontSize: f(.4 * hs), fill: B }, '?');
    if (mood === 'joie' || mood === 'encourage') [[hx - .18 * hs, hy + .1 * hs, .1], [hx + hs + dxh + .02 * hs, hy + .35 * hs, .08], [hx - .08 * hs, hy - .25 * hs, .06]].forEach(function (s) {
      var z = s[2] * hs; add('rect', { x: f(s[0]), y: f(s[1]), width: f(z), height: f(z), fill: O, stroke: E, strokeWidth: 1, transform: 'rotate(45 ' + f(s[0] + z / 2) + ' ' + f(s[1] + z / 2) + ')' });
    });
    return h('svg', { width: W, height: H, viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'Sax, niveau ' + lvl, style: { display: 'block', overflow: 'visible' } }, els);
  }

  function OopsPanel(p) {
    return h('div', { className: 'sx sx-oops' },
      h('div', { className: 'sx-oops__head' }, h(Sax, { level: p.level || 1, mood: 'oups', size: 30 }), h('p', { className: 'sx-oops__title' }, p.title || 'Oups ! Même les renards se trompent.')),
      h('div', { className: 'sx-card sx-oops__tip' },
        h('div', { className: 'sx-oops__tiphead' }, h('span', { className: 'sx-label', style: { color: 'var(--violet-deep)' } }, "L'astuce"), h(Chip, { tone: 'or' }, '+' + (p.xp == null ? 2 : p.xp) + ' XP CURIOSITÉ')),
        h('p', null, h('b', null, p.answer), ' ', p.children)),
      h(Button, { block: true, onClick: p.onContinue }, p.cta || 'Compris, on continue'));
  }

  function MedalCube(p) {
    var s = 26, dx = 13, dy = 10, x = 4, y = 16, st = p.locked ? { stroke: '#8e8e9a', strokeWidth: 1.5, strokeDasharray: '4 3' } : { stroke: '#fff', strokeWidth: 1.2 };
    return h('svg', { width: 48, height: 46, viewBox: '0 0 48 46', 'aria-hidden': 'true' },
      h('polygon', Object.assign({ points: x + ',' + y + ' ' + (x + dx) + ',' + (y - dy) + ' ' + (x + s + dx) + ',' + (y - dy) + ' ' + (x + s) + ',' + y, fill: p.locked ? 'none' : '#e4e4ea' }, st)),
      h('polygon', Object.assign({ points: (x + s) + ',' + y + ' ' + (x + s + dx) + ',' + (y - dy) + ' ' + (x + s + dx) + ',' + (y + s - dy) + ' ' + (x + s) + ',' + (y + s), fill: p.locked ? 'none' : '#8e8e9a' }, st)),
      h('rect', Object.assign({ x: x, y: y, width: s, height: s, fill: p.locked ? 'none' : '#ffbf1f' }, st)));
  }
  function Medal(p) {
    return h('div', { className: cx('sx', 'sx-card', 'sx-medal', p.locked && 'sx-medal--locked') }, h(MedalCube, { locked: p.locked }), h('div', null, h('b', null, p.title), h('span', null, p.description)));
  }

  window.Sagax = { Button: Button, Answer: Answer, QuestionCard: QuestionCard, Chip: Chip, SegmentBar: SegmentBar, OopsPanel: OopsPanel, Medal: Medal, Sax: Sax };
})();
