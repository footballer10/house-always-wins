// Juice: particles, floating numbers, shakes and little tweens.
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const speed = +new URLSearchParams(location.search).get('speed') || 1; // only used by automated play tests
export const wait = ms => new Promise(ok => setTimeout(ok, ms / speed));
let canvas, g, bits = [], running = false, last = 0, stage;
export function setupFx(el, c) { stage = el; canvas = c; g = c.getContext('2d'); }

/** Middle of an element in stage coordinates. */
export function spot(el) {
  const a = el.getBoundingClientRect(), b = stage.getBoundingClientRect(), k = b.width / 1280;
  return { x: (a.left + a.width / 2 - b.left) / k, y: (a.top + a.height / 2 - b.top) / k, w: a.width / k, h: a.height / k };
}
export function burst(x, y, { n = 16, colors = ['#f4b93e'], speed = 420, shape = 'spark', gravity = 900, life = 0.7, size = 8, up = 0 } = {}) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = speed * (0.35 + Math.random() * 0.8);
    bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - up, c: colors[i % colors.length], shape, gravity, t: 0, life: life * (0.7 + Math.random() * 0.6), size: size * (0.6 + Math.random() * 0.8), r: Math.random() * 6, vr: (Math.random() - 0.5) * 16 });
  }
  if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); }
}
function frame(now) {
  const dt = Math.min(0.04, (now - last) / 1000); last = now;
  g.clearRect(0, 0, 1280, 720);
  bits = bits.filter(b => (b.t += dt) < b.life);
  for (const b of bits) {
    b.vy += b.gravity * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.r += b.vr * dt;
    const k = 1 - b.t / b.life;
    g.save(); g.translate(b.x, b.y); g.rotate(b.r); g.globalAlpha = Math.min(1, k * 2.5); g.fillStyle = b.c;
    if (b.shape === 'chip') {
      g.scale(1, Math.abs(Math.cos(b.r * 0.7)) * 0.8 + 0.2);
      g.beginPath(); g.arc(0, 0, b.size, 0, 7); g.fill(); g.lineWidth = b.size * 0.28; g.strokeStyle = '#1a0a18'; g.stroke();
      g.fillStyle = '#fff3d9'; g.beginPath(); g.arc(0, 0, b.size * 0.42, 0, 7); g.fill();
    } else g.fillRect(-b.size * k, -b.size * 0.3, b.size * 2 * k, b.size * 0.6);
    g.restore();
  }
  if (bits.length) requestAnimationFrame(frame); else { running = false; g.clearRect(0, 0, 1280, 720); }
}
export function floatText(x, y, text, cls = '') {
  const el = document.createElement('div');
  el.className = 'float ' + cls.split(' ').map(c => c && 'f-' + c).join(' '); el.textContent = text;
  el.style.left = x + (Math.random() - 0.5) * 34 + 'px'; el.style.top = y + 'px';
  stage.append(el);
  const big = cls.includes('big') ? 1.5 : 1;
  el.animate([
    { transform: `translate(-50%,-50%) scale(${0.4 * big})`, opacity: 0 },
    { transform: `translate(-50%,-70%) scale(${1.35 * big})`, opacity: 1, offset: 0.18 },
    { transform: `translate(-50%,-90%) scale(${big})`, opacity: 1, offset: 0.6 },
    { transform: `translate(-50%,-160%) scale(${0.9 * big})`, opacity: 0 }], { duration: 950, easing: 'ease-out' }).onfinish = () => el.remove();
}
export function shake(power = 8, ms = 260) {
  if (calm) return;
  const n = 7, f = [];
  for (let i = 0; i <= n; i++) { const k = (1 - i / n) * power; f.push({ transform: `translate(${(Math.random() - 0.5) * 2 * k}px,${(Math.random() - 0.5) * 2 * k}px)` }); }
  stage.querySelector('#scene').animate(f, { duration: ms });
}
export const pop = (el, k = 1.25, ms = 260) => el?.animate([{ transform: 'scale(1)' }, { transform: `scale(${k})`, offset: 0.35 }, { transform: 'scale(1)' }], { duration: ms, easing: 'ease-out' });
export const jolt = (el, dx = 14, ms = 240) => el?.animate([{ transform: 'none', filter: 'brightness(3) saturate(.2)' }, { transform: `translateX(${dx}px) scale(1.06,.92)`, filter: 'brightness(2)', offset: 0.25 }, { transform: `translateX(${-dx * 0.4}px)`, filter: 'none', offset: 0.6 }, { transform: 'none' }], { duration: ms });
/** Send a copy of something from one place to another. */
export async function fly(html, from, to, { ms = 420, cls = '', spin = 0, scale = 0.5 } = {}) {
  const el = document.createElement('div');
  el.className = 'flyer ' + cls; el.innerHTML = html; stage.append(el);
  const mid = { x: (from.x + to.x) / 2, y: Math.min(from.y, to.y) - 60 };
  await el.animate([
    { transform: `translate(${from.x}px,${from.y}px) translate(-50%,-50%) scale(1)` },
    { transform: `translate(${mid.x}px,${mid.y}px) translate(-50%,-50%) rotate(${spin / 2}deg) scale(1.1)`, offset: 0.45 },
    { transform: `translate(${to.x}px,${to.y}px) translate(-50%,-50%) rotate(${spin}deg) scale(${scale})` }], { duration: ms, easing: 'cubic-bezier(.5,0,.6,1)' }).finished;
  el.remove();
}
