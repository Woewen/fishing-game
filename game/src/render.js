// Dawn Catch — everything the player sees, drawn on one canvas: the
// dawn sky and sun, layered mountains and pine shore, animated lake
// water with fish shadows moving under it, the dock and angler, the
// bending rod and the line to bobber or fish, species-accurate fish,
// the HUD (coins, counted catch, clock, weather, quest board), the
// power and tension meters, and the title, log, shop, catch-card and
// end-of-day screens. Buttons are registered while drawing so mouse
// input can hit-test exactly what was painted.

import { STAGE, WATER_Y, SPECIES, SPOTS, GEAR, GEAR_KINDS, RARITIES, PALETTE } from './config.js';
import { clamp, lerp } from './random.js';
import { ANGLER } from './world.js';

const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

export class DawnRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.buttons = [];
    this.clouds = Array.from({ length: 7 }, (_, i) => ({
      x: (i * 197) % 1400, y: 128 + (i % 3) * 38, s: 0.55 + (i % 4) * 0.18, v: 2.5 + i,
    }));
    this.birds = Array.from({ length: 5 }, (_, i) => ({
      x: 200 + i * 230, y: 80 + (i % 3) * 34, v: 14 + i * 3, ph: i * 1.7,
    }));
    this.stars = Array.from({ length: 60 }, (_, i) => ({
      x: (i * 173) % 1280, y: (i * 61) % 210, r: 0.8 + (i % 3) * 0.5,
    }));
  }

  // ---- small helpers ------------------------------------------------------
  panel(x, y, w, h, r = 14, fill = PALETTE.panel, edge = PALETTE.panelEdge) {
    const c = this.ctx;
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fillStyle = fill;
    c.fill();
    c.strokeStyle = edge;
    c.lineWidth = 1.6;
    c.stroke();
  }

  text(str, x, y, { size = 18, color = PALETTE.paper, align = 'left', weight = 700, alpha = 1 } = {}) {
    const c = this.ctx;
    c.save();
    c.globalAlpha = alpha;
    c.font = `${weight} ${size}px ${FONT}`;
    c.textAlign = align;
    c.textBaseline = 'middle';
    c.fillStyle = color;
    c.fillText(str, x, y);
    c.restore();
  }

  button(id, x, y, w, h, label, { size = 17, fill = 'rgba(18,38,54,0.92)', color = PALETTE.paper } = {}) {
    const c = this.ctx;
    c.beginPath();
    c.roundRect(x, y, w, h, 10);
    c.fillStyle = fill;
    c.fill();
    c.strokeStyle = PALETTE.panelEdge;
    c.lineWidth = 1.4;
    c.stroke();
    this.text(label, x + w / 2, y + h / 2 + 1, { size, color, align: 'center' });
    this.buttons.push({ id, x, y, w, h });
  }

  // ---- sky, sun, shore -------------------------------------------------------
  skyColors(hour) {
    // Dawn peach -> morning blue -> afternoon -> dusk ember.
    const stops = [
      { h: 5.5, top: '#2b3a67', mid: '#8a5a7d', low: '#ffb37a', sun: '#ffd9a0' },
      { h: 8, top: '#4a7fb5', mid: '#93b8d4', low: '#f7d9ae', sun: '#fff0c0' },
      { h: 13, top: '#3d7ab8', mid: '#8fc3e8', low: '#dcefe8', sun: '#fff6d8' },
      { h: 17, top: '#46689c', mid: '#c98a7a', low: '#ffb37a', sun: '#ffcf96' },
      { h: 19.5, top: '#2e3358', mid: '#9a5570', low: '#ff9a66', sun: '#ffb37a' },
    ];
    let a = stops[0];
    let b = stops[stops.length - 1];
    for (let i = 0; i < stops.length - 1; i++) {
      if (hour >= stops[i].h && hour <= stops[i + 1].h) { a = stops[i]; b = stops[i + 1]; break; }
    }
    const t = clamp((hour - a.h) / Math.max(0.001, b.h - a.h), 0, 1);
    const mix = (ca, cb) => {
      const pa = [1, 3, 5].map((i) => parseInt(ca.slice(i, i + 2), 16));
      const pb = [1, 3, 5].map((i) => parseInt(cb.slice(i, i + 2), 16));
      return `rgb(${pa.map((v, i) => Math.round(lerp(v, pb[i], t))).join(',')})`;
    };
    return { top: mix(a.top, b.top), mid: mix(a.mid, b.mid), low: mix(a.low, b.low), sun: mix(a.sun, b.sun) };
  }

  drawSky(world) {
    const c = this.ctx;
    const colors = this.skyColors(world.hour);
    const grad = c.createLinearGradient(0, 0, 0, WATER_Y);
    grad.addColorStop(0, colors.top);
    grad.addColorStop(0.55, colors.mid);
    grad.addColorStop(1, colors.low);
    c.fillStyle = grad;
    c.fillRect(0, 0, STAGE.w, WATER_Y);

    // Fading stars at first and last light.
    const starAlpha = clamp(1 - Math.abs(world.hour - 12.5) / 5.5, 0, 0.8);
    if (starAlpha > 0.05) {
      c.fillStyle = '#ffffff';
      for (const s of this.stars) {
        c.globalAlpha = starAlpha * (0.5 + 0.5 * Math.sin(world.time * 2 + s.x));
        c.beginPath();
        c.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        c.fill();
      }
      c.globalAlpha = 1;
    }

    // The sun rides an arc from the left ridge to the right.
    const dayT = clamp((world.hour - 5.5) / 14, 0, 1);
    const sunX = lerp(180, 1120, dayT);
    const sunY = WATER_Y - 46 - Math.sin(dayT * Math.PI) * 250;
    this.sunX = sunX;
    const glow = c.createRadialGradient(sunX, sunY, 8, sunX, sunY, 190);
    glow.addColorStop(0, 'rgba(255,214,150,0.85)');
    glow.addColorStop(0.25, 'rgba(255,180,110,0.35)');
    glow.addColorStop(1, 'rgba(255,180,110,0)');
    c.fillStyle = glow;
    c.fillRect(sunX - 200, sunY - 200, 400, 400);
    c.fillStyle = colors.sun;
    c.beginPath();
    c.arc(sunX, sunY, 34, 0, Math.PI * 2);
    c.fill();

    // Clouds drifting with the weather, kept clear of the HUD band.
    c.fillStyle = 'rgba(255,240,225,0.55)';
    for (const cloud of this.clouds) {
      const x = ((cloud.x + world.time * cloud.v) % 1500) - 110;
      this.cloudPuff(x, cloud.y, cloud.s);
    }

    // Birds crossing now and then.
    c.strokeStyle = 'rgba(30,40,60,0.75)';
    c.lineWidth = 2.2;
    for (const bird of this.birds) {
      const x = ((bird.x + world.time * bird.v) % 1500) - 110;
      const flap = Math.sin(world.time * 7 + bird.ph) * 5;
      c.beginPath();
      c.moveTo(x - 11, bird.y + flap);
      c.quadraticCurveTo(x - 3, bird.y - 4, x, bird.y);
      c.quadraticCurveTo(x + 3, bird.y - 4, x + 11, bird.y + flap);
      c.stroke();
    }

    this.drawMountains(world);
  }

  cloudPuff(x, y, s) {
    const c = this.ctx;
    c.beginPath();
    c.ellipse(x, y, 58 * s, 17 * s, 0, 0, Math.PI * 2);
    c.ellipse(x - 34 * s, y + 5 * s, 38 * s, 13 * s, 0, 0, Math.PI * 2);
    c.ellipse(x + 36 * s, y + 4 * s, 42 * s, 14 * s, 0, 0, Math.PI * 2);
    c.fill();
  }

  drawMountains(world) {
    const c = this.ctx;
    // Far ridge, hazy violet.
    c.fillStyle = 'rgba(74,72,116,0.75)';
    c.beginPath();
    c.moveTo(0, WATER_Y);
    const far = [[0, 330], [150, 238], [300, 308], [470, 205], [640, 300], [820, 222], [990, 312], [1140, 244], [1280, 318]];
    for (const [x, y] of far) c.lineTo(x, y);
    c.lineTo(STAGE.w, WATER_Y);
    c.closePath();
    c.fill();
    // Snowy caps on the two tall peaks.
    c.fillStyle = 'rgba(255,244,230,0.9)';
    for (const [x, y] of [[470, 205], [820, 222]]) {
      c.beginPath();
      c.moveTo(x - 34, y + 30);
      c.lineTo(x, y);
      c.lineTo(x + 34, y + 30);
      c.lineTo(x + 12, y + 20);
      c.lineTo(x, y + 30);
      c.lineTo(x - 14, y + 19);
      c.closePath();
      c.fill();
    }
    // Near forested ridge.
    c.fillStyle = '#2c4a44';
    c.beginPath();
    c.moveTo(0, WATER_Y);
    const near = [[0, 392], [180, 336], [360, 388], [560, 330], [760, 386], [960, 338], [1280, 392]];
    for (const [x, y] of near) c.lineTo(x, y);
    c.lineTo(STAGE.w, WATER_Y);
    c.closePath();
    c.fill();
    // Pine silhouettes along the shore.
    c.fillStyle = '#1d3833';
    for (let i = 0; i < 46; i++) {
      const x = 330 + i * 21 + ((i * 37) % 11);
      const h = 30 + ((i * 53) % 30);
      const base = WATER_Y - 4 - ((i * 29) % 14);
      c.beginPath();
      c.moveTo(x, base - h);
      c.lineTo(x - h * 0.26, base);
      c.lineTo(x + h * 0.26, base);
      c.closePath();
      c.fill();
      c.fillRect(x - 2, base - 4, 4, 6);
    }
    // Mist band hugging the water, thicker in mist weather.
    const mist = world.weather.id === 'mist' ? 0.5 : 0.2;
    const mg = c.createLinearGradient(0, WATER_Y - 64, 0, WATER_Y + 8);
    mg.addColorStop(0, 'rgba(255,240,225,0)');
    mg.addColorStop(1, `rgba(255,240,225,${mist})`);
    c.fillStyle = mg;
    c.fillRect(0, WATER_Y - 64, STAGE.w, 72);
  }

  // ---- the lake ---------------------------------------------------------------
  drawWater(world) {
    const c = this.ctx;
    const [top, bottom] = world.spot.water;
    const grad = c.createLinearGradient(0, WATER_Y, 0, STAGE.h);
    grad.addColorStop(0, top);
    grad.addColorStop(0.35, bottom);
    grad.addColorStop(1, '#0a2436');
    c.fillStyle = grad;
    c.fillRect(0, WATER_Y, STAGE.w, STAGE.h - WATER_Y);

    // Sun glitter column.
    const t = world.time;
    for (let i = 0; i < 46; i++) {
      const y = WATER_Y + 8 + i * 7.4;
      const spread = 26 + i * 3.4;
      const wob = Math.sin(t * 2.4 + i * 1.7) * spread * 0.4;
      const w = 14 + ((i * 41) % 30);
      c.fillStyle = `rgba(255,205,130,${0.34 - i * 0.006})`;
      c.beginPath();
      c.roundRect(this.sunX + wob - w / 2, y, w, 3, 2);
      c.fill();
    }

    // Animated wave lines across the surface.
    c.lineWidth = 2;
    for (let row = 0; row < 7; row++) {
      const y = WATER_Y + 14 + row * 34;
      c.strokeStyle = `rgba(190,230,240,${0.20 - row * 0.02})`;
      c.beginPath();
      for (let x = 0; x <= STAGE.w; x += 32) {
        const yy = y + Math.sin(t * 1.6 + x * 0.014 + row * 1.9) * 3.2;
        if (x === 0) c.moveTo(x, yy); else c.lineTo(x, yy);
      }
      c.stroke();
    }
    // Bright surface line where sky meets lake.
    c.fillStyle = 'rgba(255,220,170,0.85)';
    c.fillRect(0, WATER_Y - 1.5, STAGE.w, 3);

    this.drawUnderwater(world);
    this.drawDressing(world);

    if (world.weather.id === 'rain') this.drawRain(world);
  }

  drawUnderwater(world) {
    const c = this.ctx;
    // Light shafts slanting down from the surface.
    c.save();
    c.globalAlpha = 0.05;
    c.fillStyle = '#ffe9bb';
    for (let i = 0; i < 6; i++) {
      const x = 480 + i * 140 + Math.sin(world.time * 0.4 + i) * 18;
      c.beginPath();
      c.moveTo(x, WATER_Y);
      c.lineTo(x + 46, WATER_Y);
      c.lineTo(x + 130, STAGE.h);
      c.lineTo(x + 30, STAGE.h);
      c.closePath();
      c.fill();
    }
    c.restore();

    // Weed beds and rocks on the lake floor.
    c.fillStyle = 'rgba(24,64,54,0.8)';
    for (let i = 0; i < 26; i++) {
      const x = 400 + i * 36 + ((i * 47) % 17);
      const h = 42 + ((i * 61) % 58);
      const sway = Math.sin(world.time * 1.1 + i * 1.3) * 7;
      c.beginPath();
      c.moveTo(x - 5, STAGE.h);
      c.quadraticCurveTo(x + sway, STAGE.h - h * 0.6, x + sway * 1.6, STAGE.h - h);
      c.quadraticCurveTo(x + 6 + sway, STAGE.h - h * 0.55, x + 6, STAGE.h);
      c.closePath();
      c.fill();
    }
    c.fillStyle = 'rgba(52,66,74,0.9)';
    for (const [x, r] of [[520, 34], [760, 46], [1010, 38], [1190, 52]]) {
      c.beginPath();
      c.ellipse(x, STAGE.h - 6, r, r * 0.42, 0, Math.PI, Math.PI * 2);
      c.fill();
    }

    // Fish shadows cruising under the surface — what you are fishing for.
    for (const s of world.shadows) {
      c.save();
      c.globalAlpha = 0.34;
      this.drawFish(s.species, s.x, s.y, 30 * s.size, s.dir > 0 ? 0 : Math.PI, {
        silhouette: 'rgba(8,30,44,0.9)', tailBeat: world.time * 6 + s.wobble,
      });
      c.restore();
    }
  }

  drawDressing(world) {
    const c = this.ctx;
    const kind = world.spot.dressing;
    if (kind === 'reeds' || kind === 'logs') {
      // Lily pads with a flower or two.
      for (const [x, r] of [[640, 30], [712, 22], [1058, 34], [1146, 24], [884, 20]]) {
        const bob = Math.sin(world.time * 1.4 + x) * 2;
        c.fillStyle = '#3f7d4e';
        c.beginPath();
        c.ellipse(x, WATER_Y + 16 + bob, r, r * 0.3, 0, 0.35, Math.PI * 2 - 0.35);
        c.lineTo(x, WATER_Y + 16 + bob);
        c.closePath();
        c.fill();
      }
      c.fillStyle = '#f2a7bb';
      for (const x of [652, 1070]) {
        const bob = Math.sin(world.time * 1.4 + x) * 2;
        for (let p = 0; p < 5; p++) {
          const a = (p / 5) * Math.PI * 2;
          c.beginPath();
          c.ellipse(x + Math.cos(a) * 6, WATER_Y + 10 + bob + Math.sin(a) * 3, 6, 4, a, 0, Math.PI * 2);
          c.fill();
        }
      }
    }
    if (kind === 'logs') {
      // Half-sunken timber the bass hide under.
      for (const [x, len, tilt] of [[700, 210, -0.05], [1010, 260, 0.04]]) {
        c.save();
        c.translate(x, WATER_Y + 12);
        c.rotate(tilt);
        c.fillStyle = '#5a4630';
        c.beginPath();
        c.roundRect(-len / 2, -11, len, 22, 10);
        c.fill();
        c.fillStyle = '#6e583c';
        c.beginPath();
        c.roundRect(-len / 2, -11, len, 8, 5);
        c.fill();
        c.strokeStyle = 'rgba(40,28,16,0.6)';
        c.lineWidth = 2;
        for (let i = -2; i <= 2; i++) {
          c.beginPath();
          c.moveTo(i * len / 5.4, -8);
          c.lineTo(i * len / 5.4 + 8, 8);
          c.stroke();
        }
        c.restore();
      }
    }
    if (kind === 'deep') {
      // A channel marker buoy bobbing over the drop-off.
      const bob = Math.sin(world.time * 1.8) * 4;
      c.fillStyle = '#c94f3d';
      c.beginPath();
      c.moveTo(958, WATER_Y - 34 + bob);
      c.lineTo(978, WATER_Y + 8 + bob);
      c.lineTo(938, WATER_Y + 8 + bob);
      c.closePath();
      c.fill();
      c.fillStyle = '#fff6e3';
      c.fillRect(947, WATER_Y - 16 + bob, 22, 7);
      c.fillStyle = '#ffd94d';
      c.beginPath();
      c.arc(958, WATER_Y - 40 + bob, 5, 0, Math.PI * 2);
      c.fill();
    }
    // Foreground reeds framing the dock.
    this.drawReeds(28, 15, world.time);
    this.drawReeds(1236, 11, world.time + 2);
  }

  drawReeds(baseX, count, t) {
    const c = this.ctx;
    for (let i = 0; i < count; i++) {
      const x = baseX + (i - count / 2) * 11 + ((i * 31) % 7);
      const h = 120 + ((i * 67) % 90);
      const sway = Math.sin(t * 1.3 + i * 0.9) * 6;
      c.strokeStyle = i % 3 ? '#2f5d43' : '#3c7350';
      c.lineWidth = 4.5;
      c.beginPath();
      c.moveTo(x, STAGE.h - 40);
      c.quadraticCurveTo(x + sway * 0.4, STAGE.h - 40 - h * 0.6, x + sway, STAGE.h - 40 - h);
      c.stroke();
      if (i % 4 === 0) { // cattail head
        c.fillStyle = '#6e4a26';
        c.beginPath();
        c.roundRect(x + sway - 4, STAGE.h - 52 - h, 8, 30, 4);
        c.fill();
      }
    }
  }

  drawRain(world) {
    const c = this.ctx;
    c.strokeStyle = 'rgba(200,225,245,0.4)';
    c.lineWidth = 1.6;
    c.beginPath();
    for (let i = 0; i < 90; i++) {
      const x = ((i * 149 + world.time * 260) % 1340) - 30;
      const y = ((i * 211 + world.time * 620) % 820) - 10;
      c.moveTo(x, y);
      c.lineTo(x - 5, y + 17);
    }
    c.stroke();
    // Rain rings stippling the surface.
    c.strokeStyle = 'rgba(210,235,250,0.35)';
    for (let i = 0; i < 14; i++) {
      const x = 420 + ((i * 173 + Math.floor(world.time * 3) * 67) % 820);
      const r = 4 + ((world.time * 22 + i * 9) % 13);
      c.beginPath();
      c.ellipse(x, WATER_Y + 12 + (i % 4) * 16, r, r * 0.3, 0, 0, Math.PI * 2);
      c.stroke();
    }
  }

  // ---- fish ------------------------------------------------------------------
  // One parametric fish painter: silhouette proportions from the species
  // shape, colours and pattern from its table row, tail beating.
  drawFish(species, x, y, size, angle = 0, { silhouette = null, tailBeat = 0, alpha = 1 } = {}) {
    const c = this.ctx;
    const shapes = {
      round: { len: 1.55, tall: 0.92 },
      sleek: { len: 2.15, tall: 0.6 },
      heavy: { len: 1.95, tall: 0.74 },
      long: { len: 2.7, tall: 0.46 },
    };
    const shape = shapes[species.shape] || shapes.sleek;
    const L = size * shape.len;
    const H = size * shape.tall;
    const body = silhouette || species.body;
    const fin = silhouette || species.fin;
    const belly = silhouette || species.belly;
    const wag = Math.sin(tailBeat) * 0.16;

    c.save();
    c.globalAlpha = alpha;
    c.translate(x, y);
    c.rotate(angle);
    if (Math.cos(angle) < 0) c.scale(1, -1);

    // Tail fin, wagging.
    c.fillStyle = fin;
    c.beginPath();
    c.moveTo(-L * 0.42, 0);
    c.quadraticCurveTo(-L * 0.62, -H * (0.52 + wag), -L * 0.66, -H * (0.62 + wag));
    c.quadraticCurveTo(-L * 0.56, 0, -L * 0.66, H * (0.62 - wag));
    c.quadraticCurveTo(-L * 0.62, H * (0.52 - wag), -L * 0.42, 0);
    c.closePath();
    c.fill();
    // Dorsal fin.
    c.beginPath();
    c.moveTo(-L * 0.18, -H * 0.42);
    c.quadraticCurveTo(L * 0.02, -H * 0.78, L * 0.22, -H * 0.4);
    c.quadraticCurveTo(0, -H * 0.3, -L * 0.18, -H * 0.42);
    c.fill();
    // Pectoral fin.
    c.beginPath();
    c.ellipse(L * 0.16, H * 0.3, L * 0.13, H * 0.17, 0.7, 0, Math.PI * 2);
    c.fill();

    // Body.
    const bodyGrad = c.createLinearGradient(0, -H / 2, 0, H / 2);
    bodyGrad.addColorStop(0, body);
    bodyGrad.addColorStop(0.62, body);
    bodyGrad.addColorStop(1, belly);
    c.fillStyle = bodyGrad;
    c.beginPath();
    c.moveTo(-L * 0.46, 0);
    c.bezierCurveTo(-L * 0.2, -H * 0.58, L * 0.22, -H * 0.56, L * 0.46, -H * 0.1);
    c.quadraticCurveTo(L * 0.52, 0, L * 0.46, H * 0.12);
    c.bezierCurveTo(L * 0.2, H * 0.56, -L * 0.2, H * 0.56, -L * 0.46, 0);
    c.closePath();
    c.fill();

    if (!silhouette) this.paintPattern(species, L, H);

    // Gill curve and eye.
    c.strokeStyle = 'rgba(20,35,46,0.45)';
    c.lineWidth = Math.max(1.4, size * 0.045);
    c.beginPath();
    c.arc(L * 0.24, 0, H * 0.4, -1.1, 1.1);
    c.stroke();
    c.fillStyle = silhouette || '#14232e';
    c.beginPath();
    c.arc(L * 0.36, -H * 0.14, Math.max(2, size * 0.075), 0, Math.PI * 2);
    c.fill();
    if (!silhouette) {
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.arc(L * 0.38, -H * 0.18, Math.max(0.9, size * 0.03), 0, Math.PI * 2);
      c.fill();
      // Mouth, where the hook sits.
      c.strokeStyle = 'rgba(20,35,46,0.6)';
      c.lineWidth = Math.max(1.4, size * 0.04);
      c.beginPath();
      c.arc(L * 0.47, H * 0.05, H * 0.13, 0.4, 2.2);
      c.stroke();
    }
    c.restore();
  }

  paintPattern(species, L, H) {
    const c = this.ctx;
    c.save();
    c.beginPath();
    c.moveTo(-L * 0.46, 0);
    c.bezierCurveTo(-L * 0.2, -H * 0.58, L * 0.22, -H * 0.56, L * 0.46, -H * 0.1);
    c.quadraticCurveTo(L * 0.52, 0, L * 0.46, H * 0.12);
    c.bezierCurveTo(L * 0.2, H * 0.56, -L * 0.2, H * 0.56, -L * 0.46, 0);
    c.closePath();
    c.clip();
    const dark = 'rgba(18,34,40,0.42)';
    switch (species.pattern) {
      case 'bars':
        c.fillStyle = dark;
        for (let i = 0; i < 6; i++) {
          const x = -L * 0.34 + i * L * 0.14;
          c.beginPath();
          c.ellipse(x, 0, L * 0.035, H * 0.52, 0.12, 0, Math.PI * 2);
          c.fill();
        }
        break;
      case 'spots':
      case 'mottle':
        c.fillStyle = species.pattern === 'spots' ? 'rgba(240,240,200,0.5)' : dark;
        for (let i = 0; i < 26; i++) {
          const x = -L * 0.4 + ((i * 37) % 80) / 100 * L * 0.85;
          const y = -H * 0.38 + ((i * 53) % 76) / 100 * H * 0.76;
          c.beginPath();
          c.arc(x, y, H * (0.045 + (i % 3) * 0.02), 0, Math.PI * 2);
          c.fill();
        }
        break;
      case 'stripe':
        c.fillStyle = dark;
        c.beginPath();
        c.ellipse(0, -H * 0.02, L * 0.48, H * 0.13, 0, 0, Math.PI * 2);
        c.fill();
        break;
      case 'rainbow': {
        const grad = c.createLinearGradient(-L / 2, 0, L / 2, 0);
        grad.addColorStop(0, 'rgba(90,160,120,0)');
        grad.addColorStop(0.5, 'rgba(232,110,140,0.75)');
        grad.addColorStop(1, 'rgba(90,160,120,0)');
        c.fillStyle = grad;
        c.fillRect(-L / 2, -H * 0.14, L, H * 0.3);
        c.fillStyle = 'rgba(30,50,50,0.5)';
        for (let i = 0; i < 30; i++) {
          const x = -L * 0.42 + ((i * 41) % 84) / 100 * L;
          const y = -H * 0.44 + ((i * 29) % 88) / 100 * H;
          c.beginPath();
          c.arc(x, y, H * 0.035, 0, Math.PI * 2);
          c.fill();
        }
        break;
      }
      case 'scales':
        c.strokeStyle = 'rgba(90,60,20,0.4)';
        c.lineWidth = 1.6;
        for (let row = 0; row < 4; row++) {
          for (let col = 0; col < 8; col++) {
            c.beginPath();
            c.arc(-L * 0.38 + col * L * 0.11 + (row % 2) * L * 0.05,
              -H * 0.3 + row * H * 0.2, H * 0.13, 0.2, Math.PI - 0.2);
            c.stroke();
          }
        }
        break;
      case 'koi':
        c.fillStyle = 'rgba(255,250,235,0.85)';
        for (const [fx, fy, fr] of [[-0.25, -0.15, 0.2], [0.05, 0.12, 0.26], [0.3, -0.2, 0.16]]) {
          c.beginPath();
          c.ellipse(fx * L, fy * H, fr * H, fr * H * 0.62, 0.5, 0, Math.PI * 2);
          c.fill();
        }
        break;
      case 'plates':
        c.fillStyle = 'rgba(230,232,220,0.55)';
        for (let i = 0; i < 7; i++) {
          const x = -L * 0.36 + i * L * 0.12;
          c.beginPath();
          c.moveTo(x, -H * 0.34);
          c.lineTo(x + L * 0.045, -H * 0.1);
          c.lineTo(x - L * 0.045, -H * 0.1);
          c.closePath();
          c.fill();
        }
        break;
      case 'glow': {
        const grad = c.createRadialGradient(0, 0, 2, 0, 0, L * 0.55);
        grad.addColorStop(0, 'rgba(190,220,255,0.85)');
        grad.addColorStop(1, 'rgba(190,220,255,0)');
        c.fillStyle = grad;
        c.fillRect(-L / 2, -H / 2, L, H);
        c.fillStyle = 'rgba(255,255,255,0.9)';
        for (let i = 0; i < 16; i++) {
          const x = -L * 0.4 + ((i * 43) % 80) / 100 * L;
          const y = -H * 0.36 + ((i * 31) % 72) / 100 * H;
          c.beginPath();
          c.arc(x, y, H * 0.04, 0, Math.PI * 2);
          c.fill();
        }
        break;
      }
      default:
        break;
    }
    c.restore();
  }

  // ---- dock, angler, rod, line -------------------------------------------------
  drawDockAndAngler(world) {
    const c = this.ctx;
    // Grassy bank the dock springs from.
    c.fillStyle = '#33513c';
    c.beginPath();
    c.moveTo(0, WATER_Y + 26);
    c.quadraticCurveTo(150, WATER_Y - 26, 330, WATER_Y + 18);
    c.lineTo(330, STAGE.h);
    c.lineTo(0, STAGE.h);
    c.closePath();
    c.fill();
    c.fillStyle = '#3f6549';
    c.beginPath();
    c.moveTo(0, WATER_Y + 14);
    c.quadraticCurveTo(150, WATER_Y - 34, 326, WATER_Y + 8);
    c.quadraticCurveTo(160, WATER_Y + 2, 0, WATER_Y + 34);
    c.closePath();
    c.fill();
    // Grass tufts, wildflowers and stepping stones down the bank.
    c.strokeStyle = '#4d7d58';
    c.lineWidth = 2.6;
    c.lineCap = 'round';
    for (let i = 0; i < 34; i++) {
      const gx = 14 + ((i * 83) % 290);
      const gy = WATER_Y + 66 + ((i * 57) % 250);
      const sway = Math.sin(world.time * 1.5 + i * 1.1) * 2.4;
      c.beginPath();
      c.moveTo(gx, gy);
      c.quadraticCurveTo(gx + sway, gy - 9, gx + sway * 1.7, gy - 15);
      c.moveTo(gx + 5, gy);
      c.quadraticCurveTo(gx + 7 + sway, gy - 7, gx + 11 + sway, gy - 12);
      c.stroke();
    }
    for (const [fx, fy, color] of [[52, 560, '#f2a7bb'], [96, 618, '#ffd94d'],
      [40, 676, '#ffffff'], [150, 700, '#f2a7bb'], [210, 640, '#ffd94d'], [262, 724, '#ffffff']]) {
      c.fillStyle = color;
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2;
        c.beginPath();
        c.arc(fx + Math.cos(a) * 4.4, fy + Math.sin(a) * 4.4, 3.4, 0, Math.PI * 2);
        c.fill();
      }
      c.fillStyle = '#e8873a';
      c.beginPath();
      c.arc(fx, fy, 2.6, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = 'rgba(120,128,124,0.85)';
    for (const [sx, sy, sr] of [[70, 752, 26], [150, 772, 32], [238, 758, 24]]) {
      c.beginPath();
      c.ellipse(sx, sy, sr, sr * 0.36, 0, 0, Math.PI * 2);
      c.fill();
    }
    // A pine and a lantern post on the bank.
    c.fillStyle = '#24402f';
    c.beginPath();
    c.moveTo(64, WATER_Y - 196);
    c.lineTo(18, WATER_Y - 40);
    c.lineTo(112, WATER_Y - 40);
    c.closePath();
    c.fill();
    c.fillStyle = '#4a3826';
    c.fillRect(58, WATER_Y - 52, 12, 44);
    c.fillRect(120, WATER_Y - 128, 7, 108);
    c.fillRect(120, WATER_Y - 128, 34, 7);
    const flicker = 0.75 + Math.sin(world.time * 9) * 0.12;
    const lampGlow = c.createRadialGradient(148, WATER_Y - 104, 2, 148, WATER_Y - 104, 52);
    lampGlow.addColorStop(0, `rgba(255,196,90,${0.75 * flicker})`);
    lampGlow.addColorStop(1, 'rgba(255,196,90,0)');
    c.fillStyle = lampGlow;
    c.fillRect(96, WATER_Y - 156, 104, 104);
    c.fillStyle = '#ffcf7a';
    c.beginPath();
    c.roundRect(140, WATER_Y - 118, 16, 24, 4);
    c.fill();
    c.strokeStyle = '#3a2c1c';
    c.lineWidth = 2;
    c.stroke();

    // Dock planks and posts.
    const dockY = ANGLER.dockY;
    c.fillStyle = '#6e5233';
    c.fillRect(120, dockY, 252, 13);
    c.fillStyle = '#84643f';
    for (let i = 0; i < 8; i++) c.fillRect(124 + i * 31, dockY, 27, 5);
    c.fillStyle = '#543e26';
    for (const x of [140, 238, 348]) c.fillRect(x, dockY + 10, 13, 74);
    // Tackle box and creel basket on the dock.
    c.fillStyle = '#a8432f';
    c.beginPath();
    c.roundRect(150, dockY - 24, 46, 24, 4);
    c.fill();
    c.fillStyle = '#c95f43';
    c.fillRect(150, dockY - 24, 46, 7);
    c.fillStyle = '#8a6a3c';
    c.beginPath();
    c.moveTo(316, dockY - 26);
    c.lineTo(352, dockY - 26);
    c.lineTo(346, dockY);
    c.lineTo(322, dockY);
    c.closePath();
    c.fill();
    c.strokeStyle = 'rgba(70,50,24,0.7)';
    c.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      c.moveTo(318 + i * 2, dockY - 18 + i * 7);
      c.lineTo(350 - i * 2, dockY - 18 + i * 7);
      c.stroke();
    }

    this.drawAngler(world);
  }

  drawAngler(world) {
    const c = this.ctx;
    const x = ANGLER.x;
    const feetY = ANGLER.dockY;
    const bob = Math.sin(world.time * 1.6) * 1.6;
    const lean = world.phase === 'reeling' ? -7 : world.phase === 'charging' ? -4 : 0;
    c.save();
    c.translate(x + lean, bob);
    // Legs in waders.
    c.fillStyle = '#3d4a42';
    c.beginPath();
    c.roundRect(-13, feetY - 62, 12, 62, 5);
    c.roundRect(3, feetY - 62, 12, 62, 5);
    c.fill();
    c.fillStyle = '#2b352f';
    c.fillRect(-16, feetY - 8, 18, 8);
    c.fillRect(2, feetY - 8, 18, 8);
    // Jacket torso, leaning into the fight.
    c.fillStyle = '#b5563c';
    c.beginPath();
    c.moveTo(-17, feetY - 56);
    c.quadraticCurveTo(-20, feetY - 108, -8, feetY - 122);
    c.lineTo(14, feetY - 122);
    c.quadraticCurveTo(22, feetY - 92, 17, feetY - 56);
    c.closePath();
    c.fill();
    c.fillStyle = '#9c4630';
    c.fillRect(-17, feetY - 66, 34, 8);
    // Head and wide-brim hat.
    c.fillStyle = '#e8b48c';
    c.beginPath();
    c.arc(4, feetY - 136, 14, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#d9a84e';
    c.beginPath();
    c.ellipse(4, feetY - 146, 27, 7, -0.06, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.roundRect(-11, feetY - 164, 30, 20, 8);
    c.fill();
    c.fillStyle = '#8a5a2e';
    c.fillRect(-11, feetY - 150, 30, 6);
    // Arms reaching to the rod handle.
    const handX = ANGLER.handX - x;
    const handY = ANGLER.handY;
    c.strokeStyle = '#b5563c';
    c.lineWidth = 11;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(10, feetY - 112);
    c.quadraticCurveTo(30, feetY - 104, handX - 6, handY + 8);
    c.stroke();
    c.beginPath();
    c.moveTo(6, feetY - 100);
    c.quadraticCurveTo(26, feetY - 88, handX - 22, handY + 22);
    c.stroke();
    c.fillStyle = '#e8b48c';
    c.beginPath();
    c.arc(handX - 6, handY + 8, 6.5, 0, Math.PI * 2);
    c.arc(handX - 22, handY + 22, 6.5, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  drawRodAndLine(world) {
    const c = this.ctx;
    const tip = world.rodTip();
    const butt = { x: ANGLER.handX - 34, y: ANGLER.handY + 30 };
    const grip = { x: ANGLER.handX - 6, y: ANGLER.handY + 8 };
    // Rod blank as a bending quadratic curve, tapering by segments.
    const ctrl = {
      x: lerp(grip.x, tip.x, 0.45),
      y: lerp(grip.y, tip.y, 0.45) - 26 - tip.bend * 10,
    };
    c.lineCap = 'round';
    for (let i = 0; i < 12; i++) {
      const t0 = i / 12;
      const t1 = (i + 1) / 12;
      const p = (t) => ({
        x: (1 - t) * (1 - t) * grip.x + 2 * (1 - t) * t * ctrl.x + t * t * tip.x,
        y: (1 - t) * (1 - t) * grip.y + 2 * (1 - t) * t * ctrl.y + t * t * tip.y,
      });
      const a = p(t0);
      const b = p(t1);
      c.strokeStyle = i < 3 ? '#7a4a2a' : '#4a3a30';
      c.lineWidth = lerp(6.5, 1.8, t0);
      c.beginPath();
      c.moveTo(a.x, a.y);
      c.lineTo(b.x, b.y);
      c.stroke();
    }
    // Handle and reel.
    c.strokeStyle = '#5a3d22';
    c.lineWidth = 9;
    c.beginPath();
    c.moveTo(butt.x, butt.y);
    c.lineTo(grip.x, grip.y);
    c.stroke();
    c.fillStyle = '#c9a84e';
    c.beginPath();
    c.arc(grip.x - 4, grip.y + 14, 10, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#8a6f30';
    c.beginPath();
    c.arc(grip.x - 4, grip.y + 14, 5, 0, Math.PI * 2);
    c.fill();
    const crank = world.phase === 'reeling' && world.reeling ? world.time * 14 : 0.8;
    c.strokeStyle = '#8a6f30';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(grip.x - 4, grip.y + 14);
    c.lineTo(grip.x - 4 + Math.cos(crank) * 13, grip.y + 14 + Math.sin(crank) * 13);
    c.stroke();

    // The line itself: slack curve while waiting, bar-taut in the fight,
    // warming to red as tension nears the snap.
    const end = world.lineEnd();
    if (end) {
      const fighting = world.phase === 'reeling';
      const tensionRatio = fighting
        ? world.hooked.tension / world.gear('line').strength : 0;
      c.strokeStyle = tensionRatio > 0.8 ? 'rgba(255,90,70,0.95)'
        : tensionRatio > 0.55 ? 'rgba(255,190,90,0.95)' : 'rgba(245,248,240,0.92)';
      c.lineWidth = fighting ? 2.4 : 1.8;
      c.beginPath();
      c.moveTo(tip.x, tip.y);
      if (fighting || world.phase === 'casting') {
        c.lineTo(end.x, end.y);
      } else {
        const sag = 60 + Math.abs(end.x - tip.x) * 0.08;
        c.quadraticCurveTo((tip.x + end.x) / 2, Math.max(tip.y, end.y) + sag, end.x, end.y);
      }
      c.stroke();
    } else if (world.phase === 'idle' || world.phase === 'charging') {
      // Lure dangling from the tip, ready to cast.
      const sway = Math.sin(world.time * 2.2) * 7;
      c.strokeStyle = 'rgba(245,248,240,0.9)';
      c.lineWidth = 1.8;
      c.beginPath();
      c.moveTo(tip.x, tip.y);
      c.lineTo(tip.x + sway, tip.y + 44);
      c.stroke();
      this.drawBobber(tip.x + sway, tip.y + 50, 0);
    }
  }

  drawBobber(x, y, dip) {
    const c = this.ctx;
    const sink = dip * 13;
    c.save();
    c.translate(x, y + sink);
    c.fillStyle = '#e8e2d4';
    c.beginPath();
    c.arc(0, 0, 9, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#d93b2e';
    c.beginPath();
    c.arc(0, 0, 9, Math.PI, Math.PI * 2);
    c.fill();
    c.fillRect(-2, -19, 4, 11);
    c.fillStyle = '#ffd94d';
    c.beginPath();
    c.arc(0, -20, 3.6, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  drawBobberAndFish(world) {
    const c = this.ctx;
    if (world.bobber && ['casting', 'waiting', 'bite'].includes(world.phase)) {
      const b = world.bobber;
      const bobY = b.state === 'floating'
        ? WATER_Y + 3 + Math.sin(world.time * 2.6) * 2.4 : b.y;
      if (b.state === 'floating') {
        c.strokeStyle = 'rgba(220,240,248,0.5)';
        c.lineWidth = 2;
        c.beginPath();
        c.ellipse(b.x, WATER_Y + 8, 20 + Math.sin(world.time * 2.6) * 3, 5, 0, 0, Math.PI * 2);
        c.stroke();
      }
      this.drawBobber(b.x, bobY, b.dip || 0);
      if (world.phase === 'bite') {
        // The strike signal: a pulsing ring and a big exclamation.
        const pulse = 1 + Math.sin(world.time * 16) * 0.16;
        c.strokeStyle = '#ffd94d';
        c.lineWidth = 4;
        c.beginPath();
        c.ellipse(b.x, WATER_Y + 8, 44 * pulse, 12 * pulse, 0, 0, Math.PI * 2);
        c.stroke();
        c.fillStyle = '#ffd94d';
        c.strokeStyle = '#14232e';
        c.lineWidth = 5;
        c.font = `900 64px ${FONT}`;
        c.textAlign = 'center';
        c.strokeText('!', b.x, WATER_Y - 62);
        c.fillText('!', b.x, WATER_Y - 62);
      }
    }

    if (world.phase === 'reeling' && world.hooked) {
      const fish = world.hooked;
      const size = 44 + Math.cbrt(fish.kg) * 30;
      // Wake and foam where it thrashes.
      c.fillStyle = 'rgba(235,248,252,0.75)';
      for (let i = 0; i < 7; i++) {
        const fx = fish.x + Math.sin(world.time * 9 + i * 2.1) * size * 0.55;
        c.beginPath();
        c.ellipse(fx, WATER_Y + 7, 13 - i, 3.6, 0, 0, Math.PI * 2);
        c.fill();
      }
      this.drawFish(fish.species, fish.x, fish.y, size,
        Math.PI + (fish.leapAngle || 0) * (fish.leap > 0 ? 1 : 0.4), {
          tailBeat: world.time * 15,
        });
    }

    // Ripples, splashes, floating coin text.
    for (const r of world.ripples) {
      c.strokeStyle = `rgba(220,240,248,${0.55 * (1 - r.age / 1.6)})`;
      c.lineWidth = 2.4;
      c.beginPath();
      c.ellipse(r.x, r.y, r.r, r.r * 0.26, 0, 0, Math.PI * 2);
      c.stroke();
    }
    c.fillStyle = 'rgba(235,248,252,0.9)';
    for (const p of world.splashes) {
      c.globalAlpha = 1 - p.age / p.life;
      c.beginPath();
      c.arc(p.x, p.y, 2.6, 0, Math.PI * 2);
      c.fill();
    }
    c.globalAlpha = 1;
    for (const f of world.floaters) {
      this.text(f.text, f.x, f.y, {
        size: 24, color: f.color, align: 'center', alpha: 1 - f.age / 1.8,
      });
    }
  }

  // ---- HUD ----------------------------------------------------------------------
  drawHud(world) {
    const c = this.ctx;
    const st = world.dayStats;
    // Top-left: the day at a glance.
    this.panel(16, 14, 316, 86);
    this.text(`${world.weather.icon} ${world.clockText}`, 34, 40, { size: 27 });
    this.text(world.weather.name, 150, 41, { size: 16, color: '#ffd9a0', weight: 600 });
    // Day progress bar, dawn to dusk.
    const dayT = clamp(world.daySeconds / 420, 0, 1);
    c.fillStyle = 'rgba(255,246,227,0.22)';
    c.beginPath();
    c.roundRect(34, 60, 280, 9, 5);
    c.fill();
    const sunGrad = c.createLinearGradient(34, 0, 314, 0);
    sunGrad.addColorStop(0, '#ffb37a');
    sunGrad.addColorStop(0.5, '#ffd94d');
    sunGrad.addColorStop(1, '#ff9a66');
    c.fillStyle = sunGrad;
    c.beginPath();
    c.roundRect(34, 60, Math.max(10, 280 * dayT), 9, 5);
    c.fill();
    this.text('☀', 34 + 280 * dayT, 82, { size: 15, align: 'center', color: '#ffd94d' });
    this.text('dusk', 314, 82, { size: 13, align: 'right', color: '#cfe0e8', weight: 600 });

    // Top-centre: the counted catch — fish, weight, coins, combo.
    this.panel(352, 14, 576, 86);
    const cells = [
      { label: 'FISH CAUGHT', value: `${st.caught}`, color: '#aee6ff' },
      { label: 'TOTAL WEIGHT', value: `${st.totalKg.toFixed(1)} kg`, color: '#b8ecc0' },
      { label: 'COINS', value: `◉ ${world.coins}`, color: '#ffc94d' },
      { label: 'COMBO', value: world.combo > 1 ? `×${world.combo}` : '—', color: '#ffb37a' },
    ];
    cells.forEach((cell, i) => {
      const cx = 352 + 72 + i * 144;
      this.text(cell.label, cx, 36, { size: 13, align: 'center', color: '#cfe0e8', weight: 700 });
      this.text(cell.value, cx, 70, { size: 32, align: 'center', color: cell.color, weight: 900 });
    });

    // Top-right buttons.
    this.button('log', 946, 14, 102, 40, '📖 Log [L]', { size: 16 });
    this.button('shop', 1058, 14, 102, 40, '🛒 Shop [B]', { size: 16 });
    this.button('help', 1170, 14, 94, 40, '? Help', { size: 16 });
    this.button('pause', 946, 62, 102, 38, world.paused ? '▶ Resume' : '❚❚ Pause', { size: 15 });
    this.button('mute', 1058, 62, 102, 38, this.muted ? '🔇 Muted' : '🔊 Sound', { size: 15 });
    this.button('newday', 1170, 62, 94, 38, '↻ Day [R]', { size: 15 });

    this.drawQuestBoard(world);
    this.drawSpotPicker(world);
    this.drawMessage(world);
    this.drawHint(world);
    if (world.phase === 'charging') this.drawPowerMeter(world);
    if (world.phase === 'reeling') this.drawTensionMeter(world);
  }

  drawQuestBoard(world) {
    const x = 946;
    const y = 112;
    this.panel(x, y, 318, 128);
    this.text('★ TODAY’S QUESTS', x + 16, y + 22, { size: 16, color: '#ffc94d' });
    world.quests.forEach((q, i) => {
      const qy = y + 50 + i * 27;
      const progress = Math.min(q.goal, world.questProgress(q));
      this.text(q.done ? '✓' : '○', x + 16, qy, {
        size: 17, color: q.done ? '#7fd08a' : '#cfe0e8',
      });
      this.text(q.text, x + 40, qy, {
        size: 15.5, weight: 600, color: q.done ? '#9fd8a8' : PALETTE.paper,
      });
      this.text(q.done ? `+${q.bonus}` : `${progress}/${q.goal}`, x + 302, qy, {
        size: 15, align: 'right', color: q.done ? '#ffc94d' : '#cfe0e8',
      });
    });
  }

  drawSpotPicker(world) {
    const x = 16;
    const y = 112;
    this.panel(x, y, 316, 74);
    this.button('spot-prev', x + 10, y + 12, 38, 50, '‹', { size: 26 });
    this.button('spot-next', x + 268, y + 12, 38, 50, '›', { size: 26 });
    this.text(world.spot.name, x + 158, y + 28, { size: 20, align: 'center', color: '#aee6ff' });
    this.text(world.spot.hint, x + 158, y + 54, {
      size: 13.5, align: 'center', color: '#cfe0e8', weight: 600,
    });
  }

  drawMessage(world) {
    if (!world.message || world.time > world.message.until) return;
    const fade = clamp((world.message.until - world.time) / 0.5, 0, 1);
    const c = this.ctx;
    c.save();
    c.globalAlpha = fade;
    this.panel(390, 116, 500, world.message.sub ? 76 : 54, 16,
      'rgba(16,34,46,0.82)', 'rgba(255,217,77,0.8)');
    this.text(world.message.text, 640, world.message.sub ? 142 : 143, {
      size: 27, align: 'center', color: '#ffd94d', weight: 900,
    });
    if (world.message.sub) {
      this.text(world.message.sub, 640, 172, {
        size: 16, align: 'center', color: PALETTE.paper, weight: 600,
      });
    }
    c.restore();
  }

  drawHint(world) {
    const hints = {
      idle: 'HOLD SPACE / mouse to charge  ·  A/D change spot  ·  L log  ·  B shop',
      charging: 'Release to cast — farther reaches deeper, rarer fish!',
      casting: '…',
      waiting: 'Watch the bobber…  (tap R to reel in empty)',
      bite: 'STRIKE! Press SPACE / click NOW!',
      reeling: 'HOLD to reel · RELEASE when it surges · keep tension in the green!',
      caught: 'Press SPACE to keep fishing',
    };
    const hint = hints[world.phase] || '';
    if (!hint) return;
    this.panel(340, 744, 600, 42, 12, 'rgba(16,34,46,0.78)');
    this.text(hint, 640, 766, { size: 17.5, align: 'center', weight: 700 });
  }

  drawPowerMeter(world) {
    const c = this.ctx;
    const x = 440;
    const y = 648;
    const w = 400;
    this.panel(x - 16, y - 44, w + 32, 104);
    this.text('CAST POWER', x + w / 2, y - 24, { size: 16, align: 'center', color: '#ffc94d' });
    const grad = c.createLinearGradient(x, 0, x + w, 0);
    grad.addColorStop(0, '#7fd08a');
    grad.addColorStop(0.55, '#ffd94d');
    grad.addColorStop(1, '#ff7a5c');
    c.fillStyle = 'rgba(255,246,227,0.18)';
    c.beginPath();
    c.roundRect(x, y, w, 26, 8);
    c.fill();
    c.fillStyle = grad;
    c.beginPath();
    c.roundRect(x, y, Math.max(12, w * world.power), 26, 8);
    c.fill();
    // Depth zones under the meter.
    this.text('shallows', x + 52, y + 44, { size: 13, align: 'center', color: '#b8ecc0', weight: 600 });
    this.text('open water', x + w / 2, y + 44, { size: 13, align: 'center', color: '#aee6ff', weight: 600 });
    this.text('DEEP — rare fish', x + w - 62, y + 44, { size: 13, align: 'center', color: '#c792ea', weight: 700 });
    // Where the bobber will land.
    const landX = lerp(560, 1195, Math.max(0.06, world.power));
    c.strokeStyle = 'rgba(255,217,77,0.9)';
    c.lineWidth = 2.4;
    c.setLineDash([6, 6]);
    c.beginPath();
    c.moveTo(landX, WATER_Y - 66);
    c.lineTo(landX, WATER_Y + 16);
    c.stroke();
    c.setLineDash([]);
    c.fillStyle = '#ffd94d';
    c.beginPath();
    c.moveTo(landX - 9, WATER_Y - 78);
    c.lineTo(landX + 9, WATER_Y - 78);
    c.lineTo(landX, WATER_Y - 64);
    c.closePath();
    c.fill();
  }

  drawTensionMeter(world) {
    const c = this.ctx;
    const fish = world.hooked;
    const rod = world.gear('rod');
    const snap = world.gear('line').strength;
    const x = 390;
    const y = 632;
    const w = 500;
    this.panel(x - 18, y - 52, w + 36, 118);
    this.text(`LINE TENSION — ${fish.species.name} · ${fish.kg.toFixed(1)} kg`,
      x + w / 2, y - 32, { size: 17, align: 'center', color: '#ffc94d' });
    // Track with slack / green / danger zones scaled to the snap limit.
    const zoneLo = 0.3 / snap;
    const zoneHi = (0.3 + rod.zone + 0.25) / snap;
    c.fillStyle = 'rgba(120,170,220,0.5)';
    c.beginPath();
    c.roundRect(x, y, w * zoneLo, 30, 8);
    c.fill();
    c.fillStyle = '#57c96b';
    c.fillRect(x + w * zoneLo, y, w * (zoneHi - zoneLo), 30);
    const danger = c.createLinearGradient(x + w * zoneHi, 0, x + w, 0);
    danger.addColorStop(0, '#ffd94d');
    danger.addColorStop(1, '#ff4a3d');
    c.fillStyle = danger;
    c.beginPath();
    c.roundRect(x + w * zoneHi, y, w * (1 - zoneHi), 30, 8);
    c.fill();
    this.text('slack', x + w * zoneLo / 2, y + 15, { size: 13, align: 'center', color: '#10222e' });
    this.text('GREEN — reel!', x + w * (zoneLo + zoneHi) / 2, y + 15, {
      size: 14.5, align: 'center', color: '#0d2a16',
    });
    this.text('SNAP!', x + w - 34, y + 15, { size: 14.5, align: 'center', color: '#3a0d08' });
    // The needle.
    const ratio = clamp(fish.tension / snap, 0, 1);
    const nx = x + w * ratio;
    c.fillStyle = '#ffffff';
    c.strokeStyle = '#14232e';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(nx - 9, y - 12);
    c.lineTo(nx + 9, y - 12);
    c.lineTo(nx, y + 4);
    c.closePath();
    c.fill();
    c.stroke();
    c.fillRect(nx - 2.4, y, 4.8, 30);
    // Distance-to-dock bar beneath.
    this.text('FISH DISTANCE', x, y + 50, { size: 12.5, color: '#cfe0e8', weight: 700 });
    c.fillStyle = 'rgba(255,246,227,0.18)';
    c.beginPath();
    c.roundRect(x + 128, y + 42, w - 128, 14, 7);
    c.fill();
    c.fillStyle = '#5fb6e8';
    c.beginPath();
    c.roundRect(x + 128, y + 42, Math.max(10, (w - 128) * clamp(fish.distance, 0, 1)), 14, 7);
    c.fill();
    this.text('🎣 dock', x + 128, y + 50, { size: 12, color: '#10222e', weight: 800 });
    if (fish.surge > 0.35) {
      this.text('⚠ IT’S SURGING — ease off!', x + w / 2, y - 74, {
        size: 19, align: 'center', color: '#ff9a7a', weight: 900,
      });
    }
  }

  // ---- screens and panels ---------------------------------------------------------
  drawTitle(world) {
    const c = this.ctx;
    const grad = c.createLinearGradient(0, 0, 0, STAGE.h);
    grad.addColorStop(0, 'rgba(10,24,40,0.28)');
    grad.addColorStop(1, 'rgba(10,24,40,0.55)');
    c.fillStyle = grad;
    c.fillRect(0, 0, STAGE.w, STAGE.h);
    this.text('DAWN CATCH', 640, 168, {
      size: 96, align: 'center', color: '#fff6e3', weight: 900,
    });
    this.text('晨 钓', 640, 238, { size: 40, align: 'center', color: '#ffd94d', weight: 900 });
    this.text('One lake, one day, fourteen species — how much is your dawn worth?',
      640, 288, { size: 21, align: 'center', color: '#ffe9c9', weight: 600 });
    this.panel(350, 322, 580, 196, 18);
    const lines = [
      '🎣  HOLD SPACE to charge, release to cast',
      '❗  Strike the instant the bobber plunges',
      '🧵  Hold to reel, ease off on surges — mind the green',
      '📖  Fill the log · 🛒 upgrade gear · ★ finish quests',
      '🌅  Dawn, dusk and rain feed best',
    ];
    lines.forEach((line, i) => {
      this.text(line, 640, 356 + i * 34, { size: 18, align: 'center', weight: 600 });
    });
    this.button('start', 520, 548, 240, 62, '▶  Start fishing', {
      size: 24, fill: 'rgba(255,180,60,0.92)', color: '#3a2408',
    });
    const r = world.records;
    if (r.daysFished > 0) {
      this.text(`Best day: ${r.bestDayCoins} coins · Biggest fish: ${r.biggestKg.toFixed(1)} kg · Species found: ${Object.keys(world.log).length}/14`,
        640, 646, { size: 16, align: 'center', color: '#cfe0e8', weight: 600 });
    }
    this.text('Keyboard + mouse · works fully offline · M mute · P pause',
      640, 756, { size: 15, align: 'center', color: 'rgba(255,246,227,0.75)', weight: 600 });
  }

  drawCatchCard(world) {
    const fish = world.lastCatch;
    if (!fish) return;
    const c = this.ctx;
    const rarity = RARITIES[fish.species.rarity];
    const pop = clamp(world.catchTimer / 0.28, 0, 1);
    const scale = 0.82 + 0.18 * pop;
    c.save();
    c.translate(640, 400);
    c.scale(scale, scale);
    c.translate(-640, -400);
    c.fillStyle = 'rgba(8,20,32,0.45)';
    c.fillRect(0, 0, STAGE.w, STAGE.h);
    this.panel(390, 168, 500, 424, 22, 'rgba(18,38,54,0.96)', rarity.color);
    this.text(fish.isNew ? '★ NEW SPECIES! ★' : 'CAUGHT!', 640, 208, {
      size: 30, align: 'center', color: rarity.color, weight: 900,
    });
    // The fish itself, big and proud, still dripping.
    const size = 92 + Math.cbrt(fish.kg) * 34;
    this.drawFish(fish.species, 640, 322, size, -0.06, { tailBeat: world.time * 7 });
    c.fillStyle = 'rgba(220,242,250,0.85)';
    for (let i = 0; i < 9; i++) {
      const dx = 560 + ((i * 53) % 170);
      const dy = 366 + ((world.time * 90 + i * 23) % 44);
      c.beginPath();
      c.arc(dx, dy, 2.6, 0, Math.PI * 2);
      c.fill();
    }
    this.text(fish.species.name, 640, 428, { size: 40, align: 'center', weight: 900 });
    this.text(`${'★'.repeat(rarity.stars)}${'☆'.repeat(5 - rarity.stars)}  ${rarity.name}`,
      640, 464, { size: 20, align: 'center', color: rarity.color, weight: 800 });
    this.text(`${fish.kg.toFixed(2)} kg · ${fish.lengthCm} cm${fish.isBest && !fish.isNew ? ' · personal best!' : ''}`,
      640, 498, { size: 21, align: 'center', color: '#cfe0e8', weight: 700 });
    this.text(`Sold at the dock for ◉ ${fish.value}${fish.combo > 1 ? `  (combo ×${fish.combo})` : ''}`,
      640, 532, { size: 21, align: 'center', color: '#ffc94d', weight: 800 });
    this.text(`Catch #${world.dayStats.caught} today · ${world.dayStats.totalKg.toFixed(1)} kg in the creel`,
      640, 564, { size: 16, align: 'center', color: '#9fc3d4', weight: 600 });
    c.restore();
  }

  drawLogPanel(world) {
    const c = this.ctx;
    c.fillStyle = 'rgba(8,20,32,0.55)';
    c.fillRect(0, 0, STAGE.w, STAGE.h);
    this.panel(190, 84, 900, 632, 20, 'rgba(16,36,52,0.97)');
    const found = SPECIES.filter((s) => world.log[s.id]?.count > 0).length;
    this.text(`📖 CATCH LOG — ${found}/14 species discovered`, 640, 126, {
      size: 29, align: 'center', color: '#ffc94d', weight: 900,
    });
    this.text('Every species you land is recorded here with its count and best weight.',
      640, 158, { size: 16, align: 'center', color: '#cfe0e8', weight: 600 });
    SPECIES.forEach((species, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = 224 + col * 442;
      const y = 188 + row * 68;
      const entry = world.log[species.id];
      const known = entry && entry.count > 0;
      const rarity = RARITIES[species.rarity];
      c.beginPath();
      c.roundRect(x, y, 424, 58, 10);
      c.fillStyle = known ? 'rgba(255,246,227,0.08)' : 'rgba(255,246,227,0.03)';
      c.fill();
      c.strokeStyle = known ? rarity.color : 'rgba(160,180,195,0.35)';
      c.lineWidth = 1.4;
      c.stroke();
      this.drawFish(species, x + 62, y + 29, 30, 0, known
        ? { tailBeat: world.time * 5 + i }
        : { silhouette: 'rgba(120,140,155,0.55)' });
      this.text(known ? species.name : '??? undiscovered', x + 128, y + 20, {
        size: 18, weight: 800, color: known ? PALETTE.paper : '#8fa8b5',
      });
      this.text(known
        ? `${'★'.repeat(rarity.stars)} ${rarity.name} · caught ×${entry.count} · best ${entry.bestKg.toFixed(2)} kg`
        : `${'★'.repeat(rarity.stars)} ${rarity.name} · ${species.hours === 'any' ? 'feeds all day' : `feeds at ${species.hours}`}`,
      x + 128, y + 43, { size: 14.5, color: known ? rarity.color : '#7d97a5', weight: 600 });
    });
    this.button('close-panel', 560, 656, 160, 44, 'Close [Esc]', { size: 17 });
  }

  drawShopPanel(world) {
    const c = this.ctx;
    c.fillStyle = 'rgba(8,20,32,0.55)';
    c.fillRect(0, 0, STAGE.w, STAGE.h);
    this.panel(240, 84, 800, 632, 20, 'rgba(16,36,52,0.97)');
    this.text('🛒 TACKLE SHOP', 640, 126, {
      size: 29, align: 'center', color: '#ffc94d', weight: 900,
    });
    this.text(`Your coins: ◉ ${world.coins} — gear stays yours day after day`,
      640, 158, { size: 16.5, align: 'center', color: '#ffe9c9', weight: 700 });
    GEAR_KINDS.forEach((kind, i) => {
      const active = world.shopKind === kind.id;
      this.button(`shop-tab-${kind.id}`, 330 + i * 216, 182, 196, 44, kind.name, {
        size: 18,
        fill: active ? 'rgba(255,180,60,0.9)' : 'rgba(255,201,77,0.14)',
        color: active ? '#3a2408' : PALETTE.paper,
      });
    });
    GEAR[world.shopKind].forEach((item, i) => {
      const y = 248 + i * 122;
      const owned = world.owned.has(item.id);
      const equipped = world.equipped[world.shopKind] === item.id;
      c.beginPath();
      c.roundRect(290, y, 700, 106, 14);
      c.fillStyle = equipped ? 'rgba(87,201,107,0.16)' : 'rgba(255,246,227,0.06)';
      c.fill();
      c.strokeStyle = equipped ? '#57c96b' : 'rgba(255,201,77,0.4)';
      c.lineWidth = 1.6;
      c.stroke();
      this.drawGearIcon(world.shopKind, i, 356, y + 53);
      this.text(item.name, 416, y + 30, { size: 23, weight: 900 });
      this.text(item.blurb, 416, y + 60, { size: 16, color: '#cfe0e8', weight: 600 });
      this.text(this.gearStats(world.shopKind, item), 416, y + 84, {
        size: 14.5, color: '#9fd8a8', weight: 700,
      });
      if (equipped) {
        this.text('✓ EQUIPPED', 892, y + 53, {
          size: 18, align: 'center', color: '#57c96b', weight: 900,
        });
      } else {
        this.button(`buy-${item.id}`, 812, y + 28, 160, 50,
          owned ? 'Equip' : `Buy ◉ ${item.price}`, {
            size: 18,
            fill: owned || world.coins >= item.price
              ? 'rgba(255,180,60,0.9)' : 'rgba(120,130,140,0.5)',
            color: '#3a2408',
          });
      }
    });
    this.button('close-panel', 560, 656, 160, 44, 'Close [Esc]', { size: 17 });
  }

  gearStats(kind, item) {
    if (kind === 'rod') return `Reel speed ×${item.reel.toFixed(2)} · green zone ${Math.round(item.zone * 100)}%`;
    if (kind === 'line') return `Snap limit ×${item.strength.toFixed(2)} tension`;
    return `Bite rate ×${item.bite.toFixed(2)} · rarity luck +${item.luck.toFixed(1)}`;
  }

  drawGearIcon(kind, tier, x, y) {
    const c = this.ctx;
    const colors = ['#b08954', '#7d8b99', '#c792ea'];
    c.save();
    c.translate(x, y);
    if (kind === 'rod') {
      c.strokeStyle = colors[tier];
      c.lineWidth = 5 - tier * 0.7;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(-26, 34);
      c.quadraticCurveTo(6, -6, 34, -38);
      c.stroke();
      c.strokeStyle = 'rgba(245,248,240,0.9)';
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(34, -38);
      c.lineTo(30, 6);
      c.stroke();
      c.fillStyle = '#d93b2e';
      c.beginPath();
      c.arc(30, 12, 6, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#c9a84e';
      c.beginPath();
      c.arc(-14, 22, 8, 0, Math.PI * 2);
      c.fill();
    } else if (kind === 'line') {
      c.strokeStyle = colors[tier];
      c.lineWidth = 3.4;
      for (let i = 0; i < 4; i++) {
        c.beginPath();
        c.ellipse(0, 0, 30 - i * 6, 34 - i * 6, 0, 0, Math.PI * 2);
        c.stroke();
      }
      c.fillStyle = '#8a6a3c';
      c.fillRect(-4, -40, 8, 80);
    } else {
      // A lure: teardrop body, spinner blade, treble hook.
      const lureColors = [['#8a6a4a', '#5d4630'], ['#d9a84e', '#a87c2e'], ['#9fe8ff', '#5fb6e8']];
      c.fillStyle = lureColors[tier][0];
      c.beginPath();
      c.ellipse(0, -4, 15, 27, 0.35, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = lureColors[tier][1];
      c.beginPath();
      c.ellipse(-16, -30, 7, 14, -0.6, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = '#d8dee2';
      c.lineWidth = 2.6;
      for (const dx of [-8, 0, 8]) {
        c.beginPath();
        c.moveTo(dx * 0.4, 20);
        c.quadraticCurveTo(dx, 34, dx + (dx < 0 ? -5 : 5), 26);
        c.stroke();
      }
      if (tier === 2) {
        const glow = c.createRadialGradient(0, -4, 2, 0, -4, 44);
        glow.addColorStop(0, 'rgba(140,230,255,0.55)');
        glow.addColorStop(1, 'rgba(140,230,255,0)');
        c.fillStyle = glow;
        c.fillRect(-46, -50, 92, 92);
      }
    }
    c.restore();
  }

  drawHelpPanel(world) {
    const c = this.ctx;
    c.fillStyle = 'rgba(8,20,32,0.55)';
    c.fillRect(0, 0, STAGE.w, STAGE.h);
    this.panel(300, 110, 680, 560, 20, 'rgba(16,36,52,0.97)');
    this.text('HOW TO FISH', 640, 152, { size: 29, align: 'center', color: '#ffc94d', weight: 900 });
    const rows = [
      ['Cast', 'Hold SPACE / mouse — the meter fills; release to throw.'],
      ['', 'Farther casts reach deeper water and rarer fish.'],
      ['Strike', 'Nibbles dip the bobber first. When it PLUNGES with a !,'],
      ['', 'press at once — fast strikes are PERFECT and stun the fish.'],
      ['Fight', 'Hold to reel. Tension climbs while you hold and while'],
      ['', 'the fish surges; release to let it fall. Red = snapped line,'],
      ['', 'slack during a surge = shaken hook. Green reels fastest.'],
      ['Spots', 'A/D or the arrows: Reed Shallows, Sunken Logs, Deep Channel.'],
      ['Day', '05:30–19:30. Dawn/dusk and rain feed best; watch the weather.'],
      ['Earn', 'Fish sell at the dock. Quests pay bonuses. Spend in the shop [B],'],
      ['', 'fill the catch log [L]. Gear and log persist between days.'],
    ];
    rows.forEach(([head, body], i) => {
      const y = 196 + i * 34;
      if (head) this.text(head, 352, y, { size: 18, color: '#aee6ff', weight: 900 });
      this.text(body, 448, y, { size: 17, weight: 600 });
    });
    this.button('close-panel', 560, 606, 160, 44, 'Close [Esc]', { size: 17 });
  }

  drawSummary(world) {
    const c = this.ctx;
    c.fillStyle = 'rgba(8,20,32,0.5)';
    c.fillRect(0, 0, STAGE.w, STAGE.h);
    const st = world.dayStats;
    this.panel(340, 96, 600, 588, 22, 'rgba(16,36,52,0.97)');
    this.text('🌅 THE DAY’S CATCH', 640, 142, {
      size: 32, align: 'center', color: '#ffc94d', weight: 900,
    });
    // Grade medallion.
    c.fillStyle = '#ffc94d';
    c.beginPath();
    c.arc(640, 232, 52, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#a87c2e';
    c.lineWidth = 4;
    c.stroke();
    this.text(world.grade || 'D', 640, 234, {
      size: 58, align: 'center', color: '#3a2408', weight: 900,
    });
    const rows = [
      ['Fish caught', `${st.caught}`],
      ['Total weight', `${st.totalKg.toFixed(1)} kg`],
      ['Biggest fish', `${st.bestKg.toFixed(2)} kg`],
      ['Coins earned', `◉ ${st.earned}`],
      ['Perfect hooks', `${st.perfects}`],
      ['Best combo', `×${world.bestCombo}`],
      ['Quests done', `${world.quests.filter((q) => q.done).length}/3`],
      ['Species in log', `${Object.keys(world.log).length}/14`],
    ];
    rows.forEach(([label, value], i) => {
      const y = 322 + i * 36;
      this.text(label, 430, y, { size: 19, color: '#cfe0e8', weight: 600 });
      this.text(value, 850, y, { size: 21, align: 'right', weight: 900 });
    });
    this.button('start', 500, 616, 280, 54, '▶  Fish another day', {
      size: 21, fill: 'rgba(255,180,60,0.92)', color: '#3a2408',
    });
  }

  // ---- frame ---------------------------------------------------------------------
  draw(world, muted) {
    this.buttons = [];
    this.muted = muted;
    this.drawSky(world);
    this.drawWater(world);
    this.drawDockAndAngler(world);
    this.drawRodAndLine(world);
    this.drawBobberAndFish(world);
    if (world.screen === 'title') {
      this.drawTitle(world);
      return;
    }
    this.drawHud(world);
    if (world.phase === 'caught') this.drawCatchCard(world);
    if (world.panel === 'log') this.drawLogPanel(world);
    if (world.panel === 'shop') this.drawShopPanel(world);
    if (world.panel === 'help') this.drawHelpPanel(world);
    if (world.screen === 'summary') this.drawSummary(world);
    if (world.paused && world.screen === 'playing') {
      const c = this.ctx;
      c.fillStyle = 'rgba(8,20,32,0.5)';
      c.fillRect(0, 0, STAGE.w, STAGE.h);
      this.text('❚❚ PAUSED', 640, 380, { size: 52, align: 'center', weight: 900 });
      this.text('Press P to keep fishing', 640, 430, {
        size: 19, align: 'center', color: '#cfe0e8', weight: 600,
      });
    }
  }
}
