import { variants, fireworks, cracker, fountain } from './flight.js';

// Tiny 2D silhouettes, independent of the WebGL scene and its simulation clock.
function preview(canvas, { shape, alternate, color, secondary }, time) {
  const ctx = canvas.getContext('2d');
  ctx.setTransform(2, 0, 0, 2, 64, 64);
  ctx.clearRect(-32, -32, 64, 64);
  const tau = Math.PI * 2;
  const { sin, cos } = Math;
  const radius = 23 + 3 * sin(time * 2.8);
  const phase = time * .24;
  function spark(x, y, strength = 1, tint = color) {
    ctx.fillStyle = tint;
    ctx.globalAlpha = .17 * strength;
    ctx.fillRect(x - 1.8, y - 1.8, 3.6, 3.6);
    ctx.globalAlpha = strength;
    ctx.fillRect(x - .83, y - .83, 1.66, 1.66);
  }
  ctx.globalCompositeOperation = 'lighter';
  if(shape==='cracker'){
    ctx.save();
    ctx.rotate(.43);
    ctx.fillStyle='#ff4026';
    ctx.fillRect(-10,-13,20,39);
    ctx.fillStyle='#ffda78';
    for(const y of [-12,-6,16,22]) ctx.fillRect(-10,y,20,2);
    ctx.fillRect(-1,-21,2,8);
    for(let i=0;i<12;i++){
      const a=i*tau/12;
      const r=6+3*sin(time*8+i*4);
      spark(r*cos(a),-21+r*sin(a),1,secondary);
    }
    ctx.restore();
  } else if(shape==='fountain'){
    ctx.fillStyle=color;
    ctx.beginPath();
    ctx.moveTo(-11,26);ctx.lineTo(0,6);ctx.lineTo(11,26);ctx.fill();
    for(let i=0;i<45;i++){
      const t=(time+i*.37)%1;
      spark(sin(i)*t*24,7-115*t*(1-t)*(.7+.4*cos(i)),1-t*.7,i%2?color:secondary);
    }
  } else if (shape === 'willow') {
    for (let i = 0; i < (alternate ? 36 : 20); i++) {
      const a = i * 2.4;
      const second = alternate && i >= 20;
      const reach = second ? .52 : 1;
      const end = .92 + .12 * sin(time * 3 - (second ? 2 : 0) + a * .12);
      for (let j = 0; j < 20; j++) {
        const u = end * j / 19;
        spark(reach * radius * cos(a) * u, -6 + reach * u * (49 * u - 31 + 8 * sin(a)),
          .32 + .65 * u, second || j === 19 ? secondary : color);
      }
    }
  } else if (shape === 'spiral') {
    const arms = alternate ? 3 : 2;
    for (let i = 0; i < arms; i++) {
      for (let j = 1; j <= 56; j++) {
        const a = i * tau / arms + (alternate ? -1 : 1) * (j * .131 + time * 1.6);
        const r = radius * j / 56;
        spark(cos(a) * r, sin(a) * r, .7 + .28 * sin(time * 7 - j), i ? color : secondary);
      }
    }
  } else if (shape === 'ring') {
    for (let i = 0; i < (alternate ? 128 : 64); i++) {
      const a = i * tau / 64 + phase;
      const x = radius * cos(a), y = radius * .57 * sin(a);
      const tilt = i < 64 ? -.55 : .55;
      spark(x * cos(tilt) - y * sin(tilt), y * cos(tilt) + x * sin(tilt),
        .76 + .24 * cos(a * 6 + time * 4), i < 64 ? color : secondary);
    }
  } else if (shape === 'cascade') {
    const clusters = alternate ? 9 : 5;
    for (let i = 0; i < clusters; i++) {
      const a = tau * i / clusters - Math.PI / 2 + phase;
      const r = 16 + 2 * cos(time * 3 + i * .7);
      const spread = (alternate ? 5 : 8) * (.8 + .32 * sin(time * 4 - i));
      for (let j = 0; j < 24; j++) {
        const size = spread * (j % 2 ? 1 : .53);
        spark(r * cos(a) + size * sin(j * 2.4), r * sin(a) + size * cos(j * 2.4),
          .9, j % 2 ? color : secondary);
      }
      spark(r * cos(a), r * sin(a), 1, secondary);
    }
  } else {
    const comet = shape === 'comet', count = comet ? 10 : 40;
    for (let i = 0; i < count; i++) {
      const fan = comet && alternate;
      const a = fan ? i * .15 - .675 - Math.PI / 2 : tau * i / count + phase;
      const scale = !comet && (i % 3 === 0) ? (alternate ? .5 : .73) : 1;
      const reach = scale * radius * (fan ? 1.75 : 1);
      const steps = comet ? 20 : 8;
      for (let j = 0; j < steps; j++) {
        const s = j / (steps - 1);
        const r = reach * (alternate && !comet ? .85 + s * .15 : .2 + s * .8);
        spark(cos(a) * r, (fan ? 20 : 0) + sin(a) * r,
          .16 + .8 * s, s === 1 || scale === .5 ? secondary : color);
      }
    }
  }
}

export function catalog(button, onSelect) {
  const hud = document.querySelector('#hud');
  const panel = document.createElement('div');
  panel.className = 'glass';
  panel.id = 'catalog';
  panel.hidden = true;
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Rakete auswählen');
  panel.innerHTML = `<header>Rakete auswählen<button aria-label="Schließen">
    <svg viewBox="0 0 24 24"><path d="M6 6l12 12M6 18 18 6"/></svg></button></header>
    <div class="catalog-list"></div>`;
  hud.append(panel);
  const list = panel.querySelector('.catalog-list');
  const icon = '<canvas width="128" height="128" aria-hidden="true"></canvas>';
  button.innerHTML = icon + '<span></span><svg viewBox="0 0 24 24"><path d="m6 15 6-6 6 6"/></svg>';
  button.setAttribute('aria-haspopup', 'dialog');
  button.setAttribute('aria-controls', panel.id);
  button.setAttribute('aria-expanded', 'false');
  const cards = fireworks.map((variant, i) => {
    const card = document.createElement('button');
    card.dataset.type = i;
    card.style.setProperty('--tint', variant.color);
    card.innerHTML = icon + '<span><strong></strong><small></small></span>';
    card.querySelector('strong').textContent = variant.name;
    card.querySelector('small').textContent = variant.hint;
    card.onclick = () => { onSelect(i); close(); };
    return card;
  });
  const rockets=variants.map((_,i)=>i);
  const all=[cracker,fountain,...rockets];
  const canvases=cards.map(card=>card.querySelector('canvas'));
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let current = -1, animation, last = -Infinity;
  let order;
  function refresh(index,walking=false) {
    const next=walking?all:rockets;
    if(order!==next){
      if(!panel.hidden) close(false);
      order=next;
      list.replaceChildren(...order.map(i=>cards[i]));
      const title=walking?'Feuerwerk auswählen':'Rakete auswählen';
      panel.querySelector('header').firstChild.textContent=title;
      panel.setAttribute('aria-label',title);
      current=-1;
    }
    if (index === current) return;
    current = index;
    cards.forEach((card, i) => card.setAttribute('aria-pressed', String(i === index)));
    button.style.setProperty('--tint', fireworks[index].color);
    button.querySelector('span').textContent = fireworks[index].name;
    button.title = (walking?'Feuerwerk':'Rakete')+' wählen (T) · ' + fireworks[index].name;
    button.setAttribute('aria-label', button.title);
    preview(button.querySelector('canvas'), fireworks[index], .35);
  }
  function draw(now) {
    if (hud.hidden) return close(false);
    if (now - last >= 50) {
      order.forEach(i => preview(canvases[i], fireworks[i], now / 1000));
      last = now;
    }
    if (!still.matches) animation = requestAnimationFrame(draw);
  }
  function place() {
    if (panel.hidden) return;
    const dock = document.querySelector('#dock').getBoundingClientRect();
    panel.style.setProperty('--bottom', (innerHeight - dock.top + 10) + 'px');
  }
  function close(restore = true) {
    cancelAnimationFrame(animation);
    panel.hidden = true;
    button.setAttribute('aria-expanded', 'false');
    if (restore) button.focus({ preventScroll: true });
  }
  button.onclick = () => {
    if (!panel.hidden) return close();
    panel.hidden = false;
    button.setAttribute('aria-expanded', 'true');
    place();
    last = -Infinity;
    draw(performance.now());
    cards[current].focus({ preventScroll: true });
    cards[current].scrollIntoView({ block: 'nearest' });
  };
  panel.querySelector('header button').onclick = () => close();
  window.addEventListener('resize', place);
  document.addEventListener('pointerdown', e => {
    if (panel.hidden || panel.contains(e.target) || button.contains(e.target)) return;
    close(false);
    if (e.target.id === 'view') e.stopPropagation();
  }, true);
  document.addEventListener('keydown', e => {
    if (panel.hidden) return;
    if (e.key === 'Escape') { e.stopPropagation(); close(); return; }
    if (e.code === 'KeyH') { close(false); return; }
    if (!panel.contains(e.target)) return;
    if (e.key === ' ') e.stopPropagation();
    if (!e.key.startsWith('Arrow')) return;
    const columns = getComputedStyle(list).gridTemplateColumns.split(' ').length;
    const step = { ArrowRight: 1, ArrowLeft: -1, ArrowUp: -columns, ArrowDown: columns }[e.key];
    e.preventDefault();
    e.stopPropagation();
    const next = order.indexOf(cards.indexOf(e.target)) + step;
    cards[order[(next + order.length) % order.length]].focus();
  });
  refresh(0);
  return refresh;
}
