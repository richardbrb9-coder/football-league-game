import { memo, useEffect, useRef } from 'react';
import { rng } from '../engine/rng';
import { LineUp, Player, shirt } from '../engine/squads';
import { Highlight, playback, WATCH_SECONDS } from '../engine/watch';
import { clubs } from '../store';

const W = 105, H = 68, EDGE = 5;
type Side = 'home' | 'away';
interface Dot { p: Player; no: number; bx: number; by: number; x: number; y: number }

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const gap = (a: string, b: string) => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i]));
const ink = (hex: string) => { const [r, g, b] = rgb(hex); return r * 0.3 + g * 0.59 + b * 0.11 > 150 ? '#111111' : '#ffffff'; };
/** Shirt colours, changing the away side's if the two would look alike. */
export function kits(home: string, away: string): Record<Side, string> {
  const h = clubs.get(home)!.colours[0];
  const [first, second] = clubs.get(away)!.colours;
  return { home: h, away: [first, second, '#ffe14d', '#ffffff', '#111111'].find((c) => gap(c, h) > 150)! };
}

/** A colour for the referee and each goalkeeper that nobody else is wearing. */
function others(kit: Record<Side, string>): { ref: string; home: string; away: string } {
  const worn = [kit.home, kit.away];
  const pick = (choices: string[]) => {
    const c = choices.find((x) => worn.every((w) => gap(w, x) > 130)) ?? choices[0];
    worn.push(c);
    return c;
  };
  return {
    ref: pick(['#111111', '#ff5ac8', '#e8ff3c']),
    home: pick(['#39e6a0', '#ff9f1c', '#b47cff', '#ff5ac8']),
    away: pick(['#ff9f1c', '#b47cff', '#ff5ac8', '#e8ff3c', '#39e6ff']),
  };
}

function spots(shape: string): [number, number][] {
  const wide = [0.13, 0.38, 0.62, 0.87];
  if (shape === '4-3-3') {
    return [[0.035, 0.5], ...wide.map((y): [number, number] => [y > 0.3 && y < 0.7 ? 0.17 : 0.21, y]),
      [0.42, 0.24], [0.36, 0.5], [0.42, 0.76], [0.66, 0.16], [0.66, 0.84], [0.72, 0.5]];
  }
  const mid: [number, number][] = shape.startsWith('4-4')
    ? wide.map((y): [number, number] => [0.45, y])
    : [[0.36, 0.36], [0.36, 0.64], [0.56, 0.16], [0.54, 0.5], [0.56, 0.84]];
  const front: [number, number][] = shape.endsWith('2') ? [[0.7, 0.36], [0.7, 0.64]] : [[0.72, 0.5]];
  return [[0.035, 0.5], ...wide.map((y): [number, number] => [y > 0.3 && y < 0.7 ? 0.17 : 0.21, y]), ...mid, ...front];
}

/** Everything that moves. Advances only while the match clock does. */
class Play {
  dots: Record<Side, Dot[]>;
  subs: Record<Side, Player[]>;
  lines: Record<Side, LineUp>;
  ball = { x: W / 2, y: H / 2 };
  ref = { x: W / 2 - 6, y: H / 2 + 9 };
  /** seconds since the final whistle */
  after = 0;
  carried = false;
  side: Side = 'home';
  holder: Dot;
  flight: { x: number; y: number; to: Dot | null; tx: number; ty: number; left: number; total: number } | null = null;
  wait = 0.4;
  key = '';
  step = 0;
  text = 'The teams are ready for kick-off';
  r = rng(Math.floor(Math.random() * 1e9)); // passing patterns only: never affects the result

  constructor(home: LineUp, away: LineUp, private script: Highlight[]) {
    const make = (l: LineUp, side: Side) => l.eleven.map((p, i): Dot => {
      const [a, b] = spots(l.shape)[i];
      const bx = side === 'home' ? a : 1 - a, by = side === 'home' ? b : 1 - b;
      return { p, no: shirt(l, p, i + 1), bx, by, x: (0.5 + (bx - 0.5) * 0.9) * W, y: by * H };
    });
    this.dots = { home: make(home, 'home'), away: make(away, 'away') };
    this.subs = { home: [...home.subs], away: [...away.subs] };
    this.lines = { home, away };
    this.holder = this.dots.home.at(-1)!;
  }
  ahead(side: Side) { return side === 'home' ? 1 : -1; }

  /** Finds the player on the pitch, bringing them off the bench if they are a substitute. */
  find(side: Side, h: Highlight): Dot {
    const team = this.dots[side];
    const on = team.find((d) => d.p.id === h.who);
    if (on) return on;
    const i = this.subs[side].findIndex((p) => p.id === h.who);
    if (i < 0) return team.at(-1)!;
    const later = new Set(this.script.filter((x) => x.start >= h.start).map((x) => x.who));
    const sub = this.subs[side][i];
    const off = [...team].reverse().find((d) => d.p.pos === sub.pos && !later.has(d.p.id)) ?? team.at(-1)!;
    this.subs[side].splice(i, 1);
    off.p = sub;
    off.no = shirt(this.lines[side], sub, 12 + i);
    return off;
  }
  kick(to: Dot | null, tx: number, ty: number, seconds: number) {
    this.flight = { ...this.ball, to, tx, ty, left: seconds, total: seconds };
  }
  pass(to: Dot, speed = 75) {
    this.kick(to, to.x, to.y, Math.max(0.16, Math.hypot(to.x - this.ball.x, to.y - this.ball.y) / speed));
    this.holder = to;
  }

  advance(t: number, dt: number) {
    const { now, phase } = playback(this.script, t);
    let runner: Dot | null = null;
    let spot = { x: 0, y: 0 };
    if (now) {
      const id = String(now.start);
      const f = this.ahead(now.side);
      const lane = ((now.minute * 7) % 23) - 11;
      spot = { x: W / 2 + f * (W / 2 - 14), y: H / 2 + lane };
      const shooter = this.find(now.side, now);
      if (this.key !== id) { this.key = id; this.step = 0; this.side = now.side; }
      const goalX = W / 2 + f * (W / 2);
      const other: Side = now.side === 'home' ? 'away' : 'home';
      const keeper = this.dots[other][0];
      if (phase === 'build') {
        const p = (t - now.start) / (now.reveal - now.start);
        runner = shooter;
        if (this.step === 0) {
          const team = this.dots[now.side].filter((d) => d !== shooter && d.p.pos !== 'GK' && d !== this.holder);
          const feeder = team.sort((a, b) => Math.hypot(a.x - this.ball.x, a.y - this.ball.y) - Math.hypot(b.x - this.ball.x, b.y - this.ball.y))[Math.floor(this.r() * 3)];
          this.pass(feeder);
          this.text = `${feeder.p.name} brings it forward for ${clubs.get(now.side === 'home' ? this.names[0] : this.names[1])!.short}`;
          this.step = 1;
        } else if (this.step === 1 && p > 0.4) {
          this.pass(shooter, 90);
          this.text = `It's played through to ${shooter.p.name}...`;
          this.step = 2;
        } else if (this.step === 2 && p > 0.78) {
          const seconds = Math.max(0.12, now.reveal - t);
          const y = H / 2 + (lane > 0 ? -1 : 1) * 2.4;
          if (now.kind === 'goal') this.kick(null, goalX + f * 1.6, y, seconds);
          else if (now.kind === 'miss') this.kick(null, goalX + f * 3.5, H / 2 + (lane > 0 ? -1 : 1) * 7, seconds);
          else this.kick(keeper, goalX - f * 2, y, seconds);
          this.text = `${shooter.p.name} shoots!`;
          this.step = 3;
        }
        if (this.step === 3) {
          // The keeper goes the right way for a save and the wrong way for a goal.
          const y = H / 2 + (lane > 0 ? -1 : 1) * (now.kind === 'save' ? 2.4 : -1.8);
          keeper.y += (y - keeper.y) * Math.min(1, dt * 14);
        }
      } else if (this.step < 4) {
        this.step = 4;
        this.flight = null;
        const club = clubs.get(now.side === 'home' ? this.names[0] : this.names[1])!.short;
        this.text = now.kind === 'goal' ? `GOAL! ${shooter.p.name} scores for ${club}!`
          : now.kind === 'save' ? `What a save by ${keeper.p.name}!` : `${shooter.p.name} puts it wide!`;
        if (now.kind === 'save') this.holder = keeper;
        if (now.kind === 'goal') { this.ball = { x: goalX + f * 1.6, y: H / 2 }; }
      }
    } else if (this.key) {
      // Restart: a kick-off after a goal, otherwise the goalkeeper plays it out.
      const last = this.script.find((h) => String(h.start) === this.key)!;
      this.key = '';
      this.side = last.side === 'home' ? 'away' : 'home';
      this.holder = last.kind === 'goal' ? this.dots[this.side].at(-1)! : this.dots[this.side][0];
      if (last.kind === 'goal') { this.ball = { x: W / 2, y: H / 2 }; this.holder.x = W / 2; this.holder.y = H / 2; }
      this.flight = null;
      this.wait = 0.25;
    }

    // The referee keeps up with play from a few yards away.
    const rx = this.ball.x - this.ahead(this.side) * 9, ry = this.ball.y + (this.ball.y > H / 2 ? -9 : 9);
    const rf = Math.hypot(rx - this.ref.x, ry - this.ref.y);
    if (rf > 1.5) { const m = Math.min(rf, 20 * Math.min(1, rf / 8) * dt); this.ref.x += ((rx - this.ref.x) / rf) * m; this.ref.y += ((ry - this.ref.y) / rf) * m; }
    // Step clear of nearby players, so the dot is never hidden underneath one.
    for (const d of [...this.dots.home, ...this.dots.away]) {
      const gap = Math.hypot(this.ref.x - d.x, this.ref.y - d.y) || 0.01;
      if (gap < 4.5) { const push = ((4.5 - gap) / gap) * Math.min(1, 8 * dt); this.ref.x += (this.ref.x - d.x) * push; this.ref.y += (this.ref.y - d.y) * push; }
    }

    const dead = phase === 'shown';
    if (this.flight) {
      const a = this.flight;
      a.left -= dt;
      const k = Math.min(1, 1 - a.left / a.total);
      const tx = a.to && this.step !== 3 ? a.to.x : a.tx, ty = a.to && this.step !== 3 ? a.to.y : a.ty;
      this.ball = { x: a.x + (tx - a.x) * k, y: a.y + (ty - a.y) * k };
      if (a.left <= 0) { this.flight = null; this.wait = 0.18 + this.r() * 0.4; }
    } else if (!dead && this.step !== 3) {
      const f = this.ahead(this.side);
      this.ball = { x: this.holder.x + f * 1.3, y: this.holder.y + 0.5 };
      this.wait -= dt;
      if (!now && this.wait <= 0) {
        if (this.r() < 0.16) this.side = this.side === 'home' ? 'away' : 'home'; // lost it
        const f2 = this.ahead(this.side);
        const from = this.holder;
        const options = this.dots[this.side].filter((d) => d !== from && d.p.pos !== 'GK')
          .map((d) => ({ d, s: Math.hypot(d.x - this.ball.x, d.y - this.ball.y) - f2 * (d.x - this.ball.x) * 0.35 + this.r() * 22 }))
          .sort((a, b) => a.s - b.s);
        const to = options[0].d;
        this.pass(to);
        this.text = this.dots[this.side].includes(from) ? `${from.p.name} finds ${to.p.name}` : `${to.p.name} wins it back`;
      }
    }
    if (!now) this.step = 0;

    for (const side of ['home', 'away'] as const) {
      const f = this.ahead(side);
      this.dots[side].forEach((d, i) => {
        let x = d.bx * W, y = d.by * H;
        if (i > 0) {
          const push = side === this.side ? 7 : -1;
          x += (this.ball.x - W / 2) * 0.42 + f * push;
          y += (this.ball.y - y) * 0.2;
          // Outfield players stay out of both goalmouths.
          x = Math.max(9 + (i % 3), Math.min(W - 9 - (i % 3), x));
          y += Math.sin(t * 1.7 + i * 2.1) * 2; x += Math.cos(t * 1.3 + i * 1.7) * 2;
          if (side !== this.side && !dead && Math.hypot(d.x - this.ball.x, d.y - this.ball.y) < 13) { x = this.ball.x - f * 2.5; y = this.ball.y + ((i % 3) - 1) * 2.5; }
          if (d === this.holder && !this.flight && !dead) x = d.x + f * 9;
        } else if (this.step !== 3) y = H / 2 + (this.ball.y - H / 2) * 0.12;
        else return;
        let speed = 17;
        if (d === runner) { x = spot.x; y = spot.y; speed = 55; }
        x = Math.max(1, Math.min(W - 1, x)); y = Math.max(1, Math.min(H - 1, y));
        const far = Math.hypot(x - d.x, y - d.y);
        const move = Math.min(far, speed * Math.min(1, far / 4) * dt);
        if (far > 0.01) { d.x += ((x - d.x) / far) * move; d.y += ((y - d.y) / far) * move; }
      });
    }
  }

  /** After the final whistle everyone walks to the tunnel at the bottom of the pitch; the referee brings the ball. */
  leave(dt: number) {
    this.after += dt;
    this.flight = null;
    const walk = (d: { x: number; y: number }, x: number, y: number, speed: number) => {
      const far = Math.hypot(x - d.x, y - d.y);
      if (far > 0.05) { const m = Math.min(far, speed * dt); d.x += ((x - d.x) / far) * m; d.y += ((y - d.y) / far) * m; }
      return far;
    };
    for (const side of ['home', 'away'] as const) this.dots[side].forEach((d, i) => {
      if (this.after < 0.7 + ((i * 7) % 11) * 0.12) return; // they do not all set off at once
      const gate = W / 2 + (side === 'home' ? -4 : 4);
      if (d.y < H - 3 || Math.abs(d.x - gate) > 2) walk(d, gate, H - 2, 12 + (i % 4)); else walk(d, gate, H + 14, 12);
    });
    if (this.after < 0.7) return;
    if (!this.carried) { if (walk(this.ref, this.ball.x, this.ball.y, 16) < 1) this.carried = true; return; }
    if (this.ref.y < H - 3 || Math.abs(this.ref.x - W / 2) > 1) walk(this.ref, W / 2, H - 2, 13); else walk(this.ref, W / 2, H + 14, 13);
    this.ball = { x: this.ref.x + 1.6, y: this.ref.y + 0.6 };
  }
  names: [string, string] = ['', ''];
}

function drawPitch(c: CanvasRenderingContext2D, snow: boolean) {
  for (let i = 0; i < 12; i++) {
    c.fillStyle = snow ? (i % 2 ? '#c9dccf' : '#d8e6dc') : i % 2 ? '#2c8a3d' : '#329646';
    c.fillRect((i * W) / 12 - (i ? 0 : EDGE), -EDGE, W / 12 + (i === 0 || i === 11 ? EDGE : 0.1), H + EDGE * 2);
  }
  c.strokeStyle = snow ? '#2c6b3a' : '#ffffffd0';
  c.lineWidth = 0.35;
  const box = (x: number, y: number, w: number, h: number) => c.strokeRect(x, y, w, h);
  box(0, 0, W, H);
  c.beginPath(); c.moveTo(W / 2, 0); c.lineTo(W / 2, H); c.moveTo(W / 2 + 9.15, H / 2); c.arc(W / 2, H / 2, 9.15, 0, 7); c.stroke();
  for (const f of [0, 1]) {
    const at = (w: number) => (f ? W - w : 0);
    box(at(16.5), H / 2 - 20.2, 16.5, 40.3);
    box(at(5.5), H / 2 - 9.2, 5.5, 18.3);
    c.beginPath(); c.arc(f ? W - 11 : 11, H / 2, 9.15, f ? Math.PI - 0.93 : -0.93, f ? Math.PI + 0.93 : 0.93); c.stroke();
    c.fillStyle = '#ffffff55'; c.fillRect(f ? W : -2.6, H / 2 - 3.66, 2.6, 7.32); box(f ? W : -2.6, H / 2 - 3.66, 2.6, 7.32);
  }
}

export const Pitch = memo(function Pitch({ home, away, lines, script, clock, sky, say }: {
  home: string; away: string; lines: { home: LineUp; away: LineUp }; script: Highlight[];
  clock: React.RefObject<number>; sky: string; say: (text: string) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const c = canvas.getContext('2d')!;
    const play = new Play(lines.home, lines.away, script);
    play.names = [home, away];
    // Coming back from the team sheets: put earlier substitutes back on.
    script.filter((h) => h.start < clock.current).forEach((h) => play.find(h.side, h));
    const kit = kits(home, away);
    const extra = others(kit);
    if (clock.current >= WATCH_SECONDS) play.after = 99; // already over: the pitch is empty
    const snow = sky === 'Snow';
    const still = document.createElement('canvas');
    const fit = () => {
      const px = Math.min(devicePixelRatio || 1, 2);
      canvas.width = still.width = Math.round(canvas.clientWidth * px);
      canvas.height = still.height = Math.round(canvas.clientHeight * px);
      const s = still.getContext('2d')!;
      const k = still.width / (W + EDGE * 2);
      s.setTransform(k, 0, 0, k, EDGE * k, EDGE * k);
      drawPitch(s, snow);
    };
    const watcher = new ResizeObserver(fit);
    watcher.observe(canvas);
    fit();
    const drops = /rain|Snow/.test(sky) ? Array.from({ length: sky === 'Light rain' ? 60 : 140 }, () => [Math.random(), Math.random(), 0.6 + Math.random() * 0.8]) : [];
    let last = clock.current;
    let before = performance.now();
    let said = '';
    let frame = requestAnimationFrame(function draw(now) {
      const t = clock.current;
      const dt = t - last;
      last = t;
      if (dt > 0) for (let left = Math.min(dt, 0.25); left > 0; left -= 0.02) play.advance(t, Math.min(left, 0.02));
      if (t >= WATCH_SECONDS) play.leave(Math.min(0.05, Math.max(0, (now - before) / 1000)));
      before = now;
      if (play.text !== said) say((said = play.text));

      const k = canvas.width / (W + EDGE * 2);
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.drawImage(still, 0, 0);
      c.setTransform(k, 0, 0, k, EDGE * k, EDGE * k);
      c.textAlign = 'center';
      // Dots fade as they go down the tunnel.
      const shade = (y: number) => (play.after >= 99 ? 0 : Math.max(0, Math.min(1, (H + 4.5 - y) / 3)));
      const drawRef = () => {
        c.globalAlpha = shade(play.ref.y);
        c.fillStyle = extra.ref; c.strokeStyle = ink(extra.ref); c.lineWidth = 0.4;
        c.beginPath(); c.arc(play.ref.x, play.ref.y, 1.6, 0, 7); c.fill(); c.stroke();
        c.fillStyle = ink(extra.ref); c.font = '700 1.9px "Outfit Variable", sans-serif'; c.fillText('R', play.ref.x, play.ref.y + 0.68);
      };
      for (const side of ['away', 'home'] as const) for (const [i, d] of play.dots[side].entries()) {
        const fill = i ? kit[side] : extra[side];
        c.globalAlpha = shade(d.y);
        c.fillStyle = '#0003'; c.beginPath(); c.ellipse(d.x + 0.4, d.y + 1.3, 1.9, 1.2, 0, 0, 7); c.fill();
        c.fillStyle = fill; c.strokeStyle = ink(fill) === '#ffffff' ? '#ffffff' : '#111111'; c.lineWidth = 0.3;
        c.beginPath(); c.arc(d.x, d.y, 1.85, 0, 7); c.fill(); c.stroke();
        c.fillStyle = ink(fill); c.font = '700 2.1px "Outfit Variable", sans-serif'; c.fillText(String(d.no), d.x, d.y + 0.75);
      }
      drawRef();
      c.globalAlpha = 1;
      const h = play.holder;
      c.font = '600 2.6px "Outfit Variable", sans-serif'; c.lineWidth = 0.7; c.strokeStyle = '#0a2269'; c.fillStyle = '#ffffff'; c.lineJoin = 'round';
      const ny = h.y > 8 ? h.y - 3 : h.y + 5;
      if (t < WATCH_SECONDS) { c.strokeText(h.p.name, h.x, ny); c.fillText(h.p.name, h.x, ny); }
      c.globalAlpha = shade(play.ball.y);
      c.fillStyle = '#ffffff'; c.strokeStyle = '#111111'; c.lineWidth = 0.3;
      c.beginPath(); c.arc(play.ball.x, play.ball.y, 0.95, 0, 7); c.fill(); c.stroke();
      c.globalAlpha = 1;
      if (sky === 'Foggy') { c.fillStyle = '#ffffff40'; c.fillRect(-EDGE, -EDGE, W + EDGE * 2, H + EDGE * 2); }
      if (drops.length) {
        c.strokeStyle = '#ffffff70'; c.fillStyle = '#ffffff'; c.lineWidth = 0.15; c.beginPath();
        for (const [x, y, v] of drops) {
          const py = ((y + (now / 1000) * v * (snow ? 0.12 : 1.3)) % 1) * (H + EDGE * 2) - EDGE;
          const px = x * (W + EDGE * 2) - EDGE;
          if (snow) { c.moveTo(px, py); c.arc(px, py, 0.35, 0, 7); } else { c.moveTo(px, py); c.lineTo(px - 0.3, py + 2.2); }
        }
        if (snow) c.fill(); else c.stroke();
      }
      frame = requestAnimationFrame(draw);
    });
    return () => { cancelAnimationFrame(frame); watcher.disconnect(); };
  }, [home, away, lines, script, clock, sky, say]);
  return <canvas ref={ref} role="img" aria-label="The match, seen from above" className="block w-full rounded-lg" style={{ aspectRatio: `${W + EDGE * 2} / ${H + EDGE * 2}` }} />;
});
