import { ALTITUDE_ZONES } from "./questions.js";
import { drawSky, drawSkyTouch, glow, seededRand, SCREENS_PER_CLIMB } from "./sky.js";
import { drawCouple } from "./couple.js";

const SUMMIT = ALTITUDE_ZONES.length - 1;
export const FLIGHT_SECONDS = 1.4;
export const BOARDING_SECONDS = 2.8;
export const DEDICATION_SECONDS = 8;

const BALLOON_SPRITE = [
  "......OOOOOOO.........OOOOOOO......",
  "....OOMMMRRRROO.....OORRRSSSDDO....",
  "...OMLLMMMMRRRRO...ORRRRRSSSDDDO...",
  "..OMLHLLMMMRRRRRO.ORRRMRRRSSSDDDO..",
  ".OMLHHLLMMMRRRRRROORRRMRRRSSSDDDDO.",
  ".OMLLLLMMMRRRMRRRRRRRRMRRRSSSDDDDO.",
  "OMLLMMMRRRRMRRRRRRRRRRRMRRRSSSDDDDO",
  "OMLMMMMRRRMRRRMRRRRMRRRRMRRRSSDDDDO",
  "OMMMMMMRRRMRRRMRRRRMRRRRMRRRSSDDDDO",
  "OMMMMMRRRRMRRRMRRRRMRRRRMRRRSSDDDDO",
  "ORMMMMRRRRMRRRMRRRRMRRRRMRRRSSDDDDO",
  "ORMMMMRRRRMRRRMRRRRMRRRRMRRRSSDDDDO",
  "ORRRRRRMRRRMRRRMRRRRMRRRRMRSSSDDDDO",
  ".ORRRRRMRRRMRRRMRRRRMRRRRMRSSSDDDO.",
  ".ORRRRRMRRRMRRRMRRRRMRRRRMRSSSDDDO.",
  "..ORRRMRRRRMRRRMRRRRMRRRRMRSSSDDO..",
  "..ORRRRMRRRMRRRMRRRRMRRRRMRSSSDDO..",
  "...ORRRMRRRRMRRMRRRRMRRRMRSSSDDO...",
  "....ORRRMRRRMRRMRRRRMRRRMRSSDDO....",
  ".....ORRRMRRRMRMRRRRMRRRMRSSDO.....",
  "......ORRRMRRMRMRRRMRRRMRSSDO......",
  ".......ORRRMRMRMRRRMRRRMRSDO.......",
  "........ORRRMRMRMRRMRRRMSDO........",
  ".........ORRRMRMRMRMRRMSDO.........",
  "..........OOOGGYYYYGGGOOO..........",
  "...........OOTTTTTTTTOO............",
  ".............OP....PO..............",
  "............OP......PO.............",
  "...........P...........P...........",
  "..........P.............P..........",
  ...Array(14).fill(".........P...............P........."),
  "........OOUUUUUUUUUUUUUUUOO........",
  "........OBBKBBKBBKBBKBBKBBO........",
  "........OBBBUBBUBBUBBUBBBBO........",
  "........OBBKBBKBBKBBKBBKBBO........",
  ".........OBBUBBUBBUBBUBBBO.........",
  "..........OBKBBKBBKBBKBBO..........",
  "..........OOKKKKKKKKKKKOO..........",
  "............OOOOOOOOOOO............"
];

const BALLOON_COLORS = {
  O: "#2b0b1d",
  D: "#861440",
  S: "#bb1c43",
  R: "#ee3051",
  M: "#ff5667",
  L: "#ff858d",
  H: "#ffe0dc",
  G: "#d99b38",
  Y: "#ffe07d",
  W: "#fff7eb",
  T: "#ff9944",
  P: "#c7a078",
  B: "#9c5d38",
  K: "#5e321f",
  U: "#c98552"
};

const HEART_MICRO = [
  ".XX.XX.",
  "XXXXXXX",
  "XXXXXXX",
  ".XXXXX.",
  "..XXX..",
  "...X..."
];

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function smooth(start, end, value) {
  const x = clamp((value - start) / (end - start), 0, 1);
  return x * x * (3 - 2 * x);
}

export class ParallaxWorld {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");

    // Rasterize the tiny pixel grid on the CPU; only the final blit is scaled.
    this.buf = document.createElement("canvas");
    this.bctx = this.buf.getContext("2d", { alpha: false, willReadFrequently: true });
    this.incoming = document.createElement("canvas").getContext("2d", { willReadFrequently: true });

    this.vw = 384;
    this.vh = 216;

    this.level = 0;
    this.boarding = 0;
    this.summitTime = null;
    this.flight = null;
    this.speed = 0;
    this.lift = 0;
    this.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    this.burnerFlare = 0;
    this.heartBurst = null;
    this.fireworkCooldown = 0;
    this.shootingStarTimer = 3.5;

    this.time = 0;
    this.lastFrame = performance.now();

    // Scene collections
    this.shootingStars = [];
    this.skyTouches = [];
    this.snowFar = [];
    this.snowNear = [];
    this.smokePuffs = [];
    this.embers = [];
    this.particles = [];
    this.village = [];
    this.trees = [];
    this.lampposts = [];
    this.peaksFar = [];
    this.peaksMid = [];

    this._initSceneData();
    this.resize();
    window.addEventListener("resize", () => this.resize());
  }

  _initSceneData() {
    const rand = seededRand(20261225);

    this.wind = Array.from({ length: 96 }, () => ({
      x: rand() - 0.5, y: rand(), depth: rand()
    }));

    // Far crisp snowfall + near soft bokeh snow motes
    for (let i = 0; i < 95; i++) {
      const d = rand();
      this.snowFar.push({
        x: rand(),
        y: rand(),
        size: d > 0.72 ? 2 : 1,
        vy: 6 + d * 15,
        vx: -3 - d * 6,
        wobble: rand() * Math.PI * 2,
        alpha: 0.4 + d * 0.55
      });
    }
    for (let i = 0; i < 22; i++) {
      this.snowNear.push({
        x: rand(),
        y: rand(),
        vy: 20 + rand() * 16,
        vx: -10 - rand() * 10,
        wobble: rand() * Math.PI * 2,
        alpha: 0.22 + rand() * 0.25
      });
    }

    // Leave a valley in the middle for the balloon.
    const farCount = 7;
    for (let i = 0; i < farCount; i++) {
      this.peaksFar.push({
        rx: (i + 0.15 + (rand() - 0.5) * 0.2) / (farCount - 0.6),
        h: i === 3 ? 32 : 50 + Math.floor(rand() * 25),
        w: 74 + Math.floor(rand() * 44)
      });
    }
    const midCount = 6;
    for (let i = 0; i < midCount; i++) {
      this.peaksMid.push({
        rx: (i + 0.1 + (rand() - 0.5) * 0.25) / (midCount - 0.5),
        h: 29 + Math.floor(rand() * 18),
        w: 64 + Math.floor(rand() * 38)
      });
    }

    // Storybook half-timbered Christmas cottages
    this.village = [
      { rx: 0.08, w: 34, h: 22, roof: "#9c2d3e", roofHi: "#c94456", chimney: true, stories: 2, phase: 0.4 },
      { rx: 0.21, w: 26, h: 17, roof: "#355070", roofHi: "#4f7299", chimney: false, stories: 1, phase: 1.7 },
      { rx: 0.34, w: 38, h: 24, roof: "#a83343", roofHi: "#d44c5e", chimney: true, stories: 2, phase: 2.9 },
      { rx: 0.66, w: 32, h: 21, roof: "#3b5978", roofHi: "#567ca3", chimney: true, stories: 2, phase: 4.1 },
      { rx: 0.79, w: 36, h: 23, roof: "#9c2d3e", roofHi: "#c94456", chimney: true, stories: 2, phase: 5.3 },
      { rx: 0.92, w: 26, h: 17, roof: "#455c78", roofHi: "#617ea3", chimney: false, stories: 1, phase: 6.2 }
    ];

    // Victorian lampposts along the village lane
    this.lampposts = [0.15, 0.28, 0.44, 0.56, 0.72, 0.86];

    // Pine forest + grand town Christmas tree at center-ish right
    for (let i = 0; i < 20; i++) {
      const rx = 0.02 + (i / 19) * 0.96 + (rand() - 0.5) * 0.025;
      if (Math.abs(rx - 0.5) < 0.055) continue;
      this.trees.push({
        rx,
        h: 16 + Math.floor(rand() * 16),
        decorated: rand() > 0.48,
        phase: rand() * Math.PI * 2,
        back: i % 2 === 0
      });
    }
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    // Draw at device resolution so every art pixel lands evenly on real ones.
    const density = clamp(window.devicePixelRatio || 1, 1, 3);
    this.canvas.width = Math.round(w * density);
    this.canvas.height = Math.round(h * density);
    this.compact = h < 500;

    // Keep a square pixel grid and enough space on either side of the balloon.
    const scale = Math.min(w / 204, h / (h < 560 ? 282 : 242));
    this.vw = Math.round(w / scale);
    this.vh = Math.round(h / scale);

    this.buf.width = this.vw;
    this.buf.height = this.vh;
    this.incoming.canvas.width = this.vw;
    this.incoming.canvas.height = this.vh;
    this.ctx.imageSmoothingEnabled = false;
    this.bctx.imageSmoothingEnabled = false;
  }

  flyTo(destination) {
    this.heartBurst = null;
    this.skyTouches.length = 0;
    return new Promise(resolve => {
      this.flight = { from: this.level, to: destination, elapsed: 0, arrive: resolve };
    });
  }

  _updateFlight(dt) {
    if (!this.flight) return;
    // Only advance on rendered frames. A stalled or background tab must not
    // consume the entire journey and resume directly at the next question.
    this.flight.elapsed += dt;
    const { from, to, elapsed, arrive } = this.flight;
    // Normalized timing keeps the launch, cruise and landing in proportion.
    const phase = elapsed / FLIGHT_SECONDS;
    const progress = smooth(0.033, 0.98, phase);
    this.level = from + (to - from) * progress;
    const descending = to < from;
    this.burnerFlare = descending ? 0 : 1 - smooth(0.717, 0.967, phase);
    if (descending || this.reducedMotion.matches) {
      // Keep the spatial progression, but remove the burst and camera bounce.
      this.speed = 0;
      this.lift = (descending ? -0.055 : 0.055) * Math.sin(progress * Math.PI);
    } else {
      this.speed = smooth(0.042, 0.233, phase) * (1 - smooth(0.742, 0.967, phase));
      const cruise = smooth(0.217, 0.317, phase) * (1 - smooth(0.683, 0.817, phase));
      this.lift = -0.17 * smooth(0, 0.062, phase) + 0.315 * smooth(0.062, 0.217, phase)
        - cruise * (0.04 + 0.025 * Math.sin(phase * 27.6))
        - 0.145 * smooth(0.8, 1, phase);
    }
    if (phase >= 1) {
      this.flight = null;
      this.lift = 0;
      arrive();
    }
  }

  _balloonY() {
    const rest = this.compact ? 0.32 : 0.38;
    const summit = smooth(SUMMIT - 1 / SCREENS_PER_CLIMB, SUMMIT, this.level);
    const bob = Math.sin(this.time * 2.1) * 2.5;
    const lift = this.lift * (this.compact ? 0.55 : 1);
    const sky = this.vh * (rest + summit * 0.14 - lift) + bob;
    if (this.boarding >= BOARDING_SECONDS) return Math.round(sky);
    const snow = this.vh * (this.vh > this.vw ? 0.84 : 0.91) - 18;
    return Math.round(snow + (sky - snow) * smooth(1.48, BOARDING_SECONDS, this.boarding));
  }

  reset(level = 0) {
    this.flight = null;
    this.skyTouches.length = 0;
    this.boarding = BOARDING_SECONDS;
    this.summitTime = null;
    this.level = level;
    this.lift = 0;
    this.speed = 0;
    this.burnerFlare = 0;
    this.heartBurst = null;
    this.particles = [];
    this.embers = [];
    this.shootingStars = [];
    this.smokePuffs = [];
    this.fireworkCooldown = 0;
  }

  touchSky(x, y, onName) {
    const lantern = this.level <= 2 && !this.reducedMotion.matches;
    if (this.skyTouches.length >= 12) this.skyTouches.shift();
    this.skyTouches.push({ x, y, lantern, onName, start: this.time, duration: lantern ? 4 : 1 });
  }

  celebrateBurst(heartCount) {
    this.heartBurst = { count: heartCount, age: 0 };
    const bx = Math.round(this.vw * 0.5);
    const by = this._balloonY();
    const colors = ["#ff5e7e", "#ffe07d", "#fff6e5", "#6ef2c8", "#ff9eb5"];

    for (let i = 0; i < 32; i++) {
      const angle = (Math.PI * 2 * i) / 32 + (Math.random() - 0.5) * 0.35;
      const speed = 20 + Math.random() * 52;
      this.particles.push({
        x: bx + (Math.random() - 0.5) * 18,
        y: by + (Math.random() - 0.5) * 16,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 14,
        life: 1.0 + Math.random() * 0.85,
        maxLife: 1.85,
        color: colors[i % colors.length],
        kind: i % 2 === 0 ? "star" : "spark"
      });
    }
  }

  spawnFirework(nx = null, ny = null) {
    const fx = nx !== null ? nx * this.vw : this.vw * (0.14 + Math.random() * 0.72);
    const fy = ny !== null ? ny * this.vh : this.vh * (0.1 + Math.random() * 0.32);
    const palettes = [
      ["#ffe07d", "#fff7e6", "#ff9e44", "#d97724"],
      ["#ff5e7e", "#ff9eb5", "#fff7e6", "#c92a49"],
      ["#6ef2c8", "#b3ffe6", "#ffffff", "#30b59c"],
      ["#d48aff", "#ff94da", "#ffe8a3", "#8854d0"]
    ];
    const pal = palettes[Math.floor(Math.random() * palettes.length)];
    const count = 28;

    // Inner bright ring + outer trailing burst
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.16;
      const speed = (i % 2 === 0 ? 22 : 36) + Math.random() * 14;
      this.particles.push({
        x: fx,
        y: fy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1.05 + Math.random() * 0.65,
        maxLife: 1.7,
        color: pal[i % pal.length],
        kind: "firework"
      });
    }
  }

  start(onFrame) {
    const tick = (now) => {
      const dt = clamp((now - this.lastFrame) / 1000, 0, 0.08);
      this.lastFrame = now;
      this.update(dt);
      this.render();
      onFrame?.(this.level, this.time);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  update(dt) {
    this.time += dt;
    if (this.skyTouches.length) {
      this.skyTouches = this.skyTouches.filter(touch => this.time - touch.start < touch.duration);
    }

    this._updateFlight(dt);

    if (this.heartBurst) {
      this.heartBurst.age += dt;
      if (this.heartBurst.age >= FLIGHT_SECONDS) this.heartBurst = null;
    }

    // Shooting stars (more frequent at higher altitude)
    this.shootingStarTimer -= dt;
    if (this.shootingStarTimer <= 0 && this.level > 1.5 && this.summitTime === null) {
      this.shootingStars.push({
        x: this.vw * (0.15 + Math.random() * 0.7),
        y: this.vh * (0.04 + Math.random() * 0.25),
        vx: (Math.random() > 0.5 ? 1 : -1) * (110 + Math.random() * 60),
        vy: 35 + Math.random() * 28,
        life: 0.55,
        maxLife: 0.55
      });
      this.shootingStarTimer = 3.2 + Math.random() * 4.5;
    }
    for (let i = this.shootingStars.length - 1; i >= 0; i--) {
      const st = this.shootingStars[i];
      st.x += st.vx * dt;
      st.y += st.vy * dt;
      st.life -= dt;
      if (st.life <= 0) this.shootingStars.splice(i, 1);
    }

    // Snowfall (far + near bokeh)
    for (const s of this.snowFar) {
      s.y += (s.vy / this.vh + this.speed * 1.6) * dt;
      s.x += (s.vx / this.vw) * dt + Math.sin(this.time * 1.3 + s.wobble) * 0.005 * dt;
      if (s.y > 1.02) { s.y = -0.02; s.x = Math.random(); }
      if (s.x < -0.02) s.x = 1.02;
      if (s.x > 1.02) s.x = -0.02;
    }
    for (const s of this.snowNear) {
      s.y += (s.vy / this.vh + this.speed * 3.2) * dt;
      s.x += (s.vx / this.vw) * dt + Math.sin(this.time * 1.8 + s.wobble) * 0.009 * dt;
      if (s.y > 1.04) { s.y = -0.04; s.x = Math.random(); }
      if (s.x < -0.04) s.x = 1.04;
      if (s.x > 1.04) s.x = -0.04;
    }

    // Burner ember motes drifting down/sideways from the balloon flame
    if (Math.random() < dt * (5 + this.burnerFlare * 28)) {
      const bx = this.vw * 0.5;
      const by = this._balloonY() + 4;
      this.embers.push({
        x: bx + (Math.random() - 0.5) * 4,
        y: by + Math.random() * 2,
        vx: (Math.random() - 0.5) * (14 + this.speed * 64),
        vy: 6 + Math.random() * 14 + this.speed * this.vh * 0.85,
        life: 0.45 + Math.random() * 0.45,
        maxLife: 0.9
      });
    }
    for (let i = this.embers.length - 1; i >= 0; i--) {
      const e = this.embers[i];
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.life -= dt;
      if (e.life <= 0) this.embers.splice(i, 1);
    }

    // Curling cottage chimney smoke when near village
    if (this.level < 0.25 && Math.random() < dt * 4.5) {
      const candidates = this.village.filter((c) => c.chimney);
      const pick = candidates[Math.floor(Math.random() * candidates.length)];
      if (pick) {
        this.smokePuffs.push({
          rx: pick.rx + 0.018,
          yOff: 0,
          vx: 3.5 + Math.random() * 4.5,
          wobble: Math.random() * Math.PI * 2,
          life: 2.6,
          maxLife: 2.6
        });
      }
    }
    for (let i = this.smokePuffs.length - 1; i >= 0; i--) {
      const p = this.smokePuffs[i];
      p.yOff += 8.5 * dt;
      p.rx += ((p.vx + Math.sin(this.time * 2 + p.wobble) * 2) / this.vw) * dt;
      p.life -= dt;
      if (p.life <= 0) this.smokePuffs.splice(i, 1);
    }

    // Summit fireworks
    if (this.summitTime >= DEDICATION_SECONDS) {
      this.fireworkCooldown -= dt;
      if (this.fireworkCooldown <= 0) {
        this.spawnFirework();
        this.fireworkCooldown = 1.05 + Math.random() * 1.15;
      }
    }

    // Celebration & firework particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === "firework") {
        p.vy += 17 * dt;
        p.vx *= 0.982;
      } else {
        p.y += this.speed * this.vh * 0.8 * dt;
        p.vy += 22 * dt;
        p.vx *= 0.99;
      }
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
  }

  _drawWind(g) {
    if (!this.speed) return;
    const w = this.vw, h = this.vh;
    for (const { x, y, depth } of this.wind) {
      const progress = (y + this.level * SCREENS_PER_CLIMB * (0.8 + depth * 1.45)) % 1;
      const px = Math.round(w / 2 + x * w * (0.9 + progress * 0.35));
      const py = Math.round((progress * 1.35 - 0.3) * h);
      if (Math.abs(px - w / 2) < 23) continue;
      const length = Math.ceil(h * (0.05 + depth ** 2 * 0.3) * this.speed);
      g.fillStyle = depth > 0.75 ? "#fff7ce" : "#d6faff";
      for (let j = 0; j < length; j++) {
        g.globalAlpha = this.speed * (0.25 + depth * 0.63) * (j / length) ** 2;
        g.fillRect(px + Math.round(x * j * 0.35), py + j, depth > 0.94 ? 2 : 1, 1);
      }
    }
    // Paired golden trails fan outward behind the basket.
    const base = this._balloonY() + 20;
    const length = h * 0.53 * this.speed;
    const center = Math.round(w / 2);
    glow(g, center, base, 20, "#ffae36", this.speed * 0.8);
    for (let j = 0; j < length; j++) {
      const u = j / length;
      const dx = Math.round((4 + u * 10) * Math.cos(this.time * 10 - u * 7));
      g.globalAlpha = (1 - u) ** 1.5 * this.speed;
      for (const side of [-1, 1]) {
        const x = center + side * dx;
        g.fillStyle = side > 0 ? "#ffb044" : "#ff727e";
        g.fillRect(x - 2, base + j, 5, 1);
        g.fillStyle = "#fffaca";
        g.fillRect(x, base + j, 1, 1);
      }
    }
    g.globalAlpha = 1;
  }

  _drawMeteors(g) {
    // Shooting stars
    for (const st of this.shootingStars) {
      const a = clamp(st.life / st.maxLife, 0, 1);
      const steps = 10;
      for (let i = 0; i < steps; i++) {
        const t = i / steps;
        const px = Math.round(st.x - st.vx * 0.011 * i);
        const py = Math.round(st.y - st.vy * 0.011 * i);
        g.globalAlpha = a * (1 - t);
        g.fillStyle = i < 2 ? "#ffffff" : "#ffe8a3";
        g.fillRect(px, py, 1, 1);
      }
    }
    g.globalAlpha = 1;
  }

  _drawMountains(g, groundY) {
    const range = (peaks, base, colors) => {
      if (base - 80 > this.vh) return;
      g.fillStyle = colors[3];
      g.fillRect(0, base, this.vw, Math.max(0, this.vh - base));
      for (const p of peaks) {
        const px = Math.round(p.rx * this.vw);
        const half = Math.round(Math.max(p.w * 0.5, this.vw / peaks.length) * (this.vw < 210 ? 0.7 : 1));
        const height = Math.round(p.h * (this.vw < 210 ? 0.83 : 1));
        for (let dx = -half; dx <= half; dx++) {
          const x = px + dx;
          const slope = Math.abs(dx) / half;
          const ridge = Math.sin(x * 0.51) * 2 + Math.cos(x * 0.23) * 3 + Math.sin(x * 1.3);
          const y = base - Math.round(height * (1 - slope) + ridge);
          if (y >= base) continue;
          const lit = dx < 0;
          g.fillStyle = colors[lit ? 2 : 3];
          g.fillRect(x, y, 1, base - y);
          const snow = Math.round(height * (0.29 - slope * 0.56) + 3 * Math.cos(x * 0.6) + 2 * Math.sin(x * 1.4));
          if (snow > 0) {
            g.fillStyle = colors[lit ? 0 : 1];
            g.fillRect(x, y, 1, snow);
          }
          if (lit) {
            g.fillStyle = colors[0];
            g.fillRect(x, y, 1, 2);
            g.fillStyle = colors[1];
            g.fillRect(x, y + Math.max(0, snow), 1, Math.max(0, Math.round(4 * Math.cos(x * 0.65))));
          }
        }
      }
    };
    range(this.peaksFar, Math.round(groundY - 8 - this.level * SCREENS_PER_CLIMB * this.vh * 1.15),
      ["#ffd2b5", "#c18eb1", "#80568e", "#523c78"]);
    range(this.peaksMid, Math.round(groundY - 3 - this.level * SCREENS_PER_CLIMB * this.vh * 0.7),
      ["#d9c9ef", "#877db4", "#494984", "#2f295b"]);
    if (groundY - 40 > this.vh) return;
    for (let x = 0; x < this.vw; x += 3) {
      const h = Math.round(18 + 6 * Math.cos(x * 0.1) + 4 * Math.sin(x * 0.7));
      g.fillStyle = "#29264f";
      g.fillRect(x, groundY - h, 1, h);
      g.fillRect(x - 1, groundY - h + 3, 3, h - 3);
      g.fillRect(x - 2, groundY - h + 6, 5, h - 6);
    }
  }

  _drawPineTree(g, tx, ty, h, decorated, phase, tintDark, tintMid, tintSnow) {
    // Trunk
    g.fillStyle = "#4d2b1f";
    g.fillRect(tx - 1, ty - 4, 3, 5);

    for (let row = 0; row < h; row++) {
      const y = ty - h - 3 + row;
      const branch = (row / h * 4) % 1;
      const half = Math.floor(row * (0.185 + 0.17 * branch));
      g.fillStyle = tintDark;
      g.fillRect(tx - half, y, half * 2 + 1, 1);
      g.fillStyle = tintMid;
      g.fillRect(tx - half, y, half, 1);
      if (branch > 0.6 || row < 3) {
        g.fillStyle = tintSnow;
        g.fillRect(tx - half, y, half + 1, 1);
        g.fillRect(tx + half - 1, y, 2, 1);
      }
    }

    if (decorated) {
      const blink = Math.floor(this.time * 2.4 + phase) % 3;
      // Golden star topper
      g.fillStyle = "#ffe07d";
      g.fillRect(tx, ty - h - 4, 1, 3);
      g.fillRect(tx - 1, ty - h - 3, 3, 1);

      // Twinkling holiday bulbs
      const bulbs = [
        [-2, -7, "#ff5e7e"],
        [2, -6, "#ffe07d"],
        [-1, -11, "#6ef2c8"],
        [1, -14, "#ff5e7e"],
        [0, -9, "#ffe07d"]
      ];
      bulbs.forEach(([dx, dy, col], idx) => {
        if (-dy > h - 1) return;
        g.fillStyle = (idx + blink) % 3 === 0 ? "#ffffff" : col;
        g.fillRect(tx + dx, ty + dy, 1, 1);
      });
    }
  }

  /**
   * Storybook Snowy Christmas Village with half-timbered cottages,
   * icicles, warm glowing window cones, Victorian lampposts, and grand tree.
   */
  _drawVillage(g, groundY) {
    if (groundY - 58 > this.vh) return;

    // Back snow hill ridge (cool periwinkle shadow -> bright snow highlight)
    for (let x = 0; x < this.vw; x++) {
      const hill = Math.round(Math.sin(x * 0.025 + 0.6) * 4 + Math.cos(x * 0.06) * 2);
      const hy = Math.round(groundY - 6 + hill);
      g.fillStyle = "#a3bce3";
      g.fillRect(x, hy, 1, this.vh - hy + 50);
      g.fillStyle = "#d9e8ff";
      g.fillRect(x, hy, 1, 3);
    }

    // Background evergreens
    for (const t of this.trees) {
      if (!t.back) continue;
      this._drawPineTree(
        g,
        Math.round(t.rx * this.vw),
        Math.round(groundY - 3),
        t.h,
        false,
        t.phase,
        "#16383b",
        "#204e4f",
        "#b6d0f2"
      );
    }

    // Foreground rolling snow ground
    for (let x = 0; x < this.vw; x++) {
      const bump = Math.round(Math.sin(x * 0.035) * 2);
      const gy = Math.round(groundY + bump);
      g.fillStyle = "#c5daf7";
      g.fillRect(x, gy, 1, this.vh - gy + 50);
      g.fillStyle = "#f0f7ff";
      g.fillRect(x, gy, 1, 4);
    }

    // Half-timbered Storybook Cottages
    for (const c of this.village) {
      if (this.vw < 260 && (c.rx === 0.21 || c.rx === 0.79)) continue;
      const cx = Math.round(c.rx * this.vw - c.w / 2);
      const cy = Math.round(groundY - c.h + 1);

      // Brick chimney
      if (c.chimney) {
        const chx = cx + c.w - 8;
        g.fillStyle = "#6e343c";
        g.fillRect(chx, cy - 13, 5, 11);
        g.fillStyle = "#91454d";
        g.fillRect(chx, cy - 13, 2, 11);
        g.fillStyle = "#f2f8ff";
        g.fillRect(chx - 1, cy - 14, 7, 2);
      }

      // Cottage cream plaster walls + cool right-side shadow
      g.fillStyle = "#eddcc4";
      g.fillRect(cx, cy, c.w, c.h);
      g.fillStyle = "#baa597";
      g.fillRect(cx + c.w - 4, cy, 4, c.h);

      // Cozy half-timber wooden beams
      g.fillStyle = "#5c362c";
      g.fillRect(cx, cy, 2, c.h);
      g.fillRect(cx + c.w - 2, cy, 2, c.h);
      g.fillRect(cx, cy + Math.floor(c.h * 0.45), c.w, 1);

      // Stone foundation
      g.fillStyle = "#7a86a8";
      g.fillRect(cx - 1, cy + c.h - 2, c.w + 2, 3);

      // Sloped pitched roof with directional lighting
      const roofH = 11;
      for (let r = 0; r < roofH; r++) {
        const inset = Math.floor(((roofH - 1 - r) / roofH) * (c.w * 0.46));
        const rx = cx - 3 + inset;
        const rw = c.w + 6 - inset * 2;
        g.fillStyle = c.roof;
        g.fillRect(rx, cy - roofH + r, rw, 1);
        g.fillStyle = c.roofHi;
        g.fillRect(rx, cy - roofH + r, Math.max(1, Math.floor(rw * 0.45)), 1);
        g.fillStyle = "#fff1df";
        g.fillRect(rx, cy - roofH + r, r === 0 ? rw : 4, 1);
        g.fillRect(rx + rw - 3, cy - roofH + r, 3, 1);
      }

      // Thick snow eaves + shimmering blue-white icicles!
      g.fillStyle = "#f5faff";
      g.fillRect(cx - 3, cy - 1, c.w + 6, 2);
      g.fillStyle = "#b8dcff";
      for (let ix = cx - 2; ix < cx + c.w + 2; ix += 5) {
        g.fillRect(ix, cy + 1, 1, 2);
        if ((ix & 1) === 0) g.fillRect(ix + 2, cy + 1, 1, 1);
      }

      // Warm multi-pane glowing windows + warm snow light spill
      const flicker = 0.88 + 0.12 * Math.sin(this.time * 4.5 + c.phase);
      const winColor = flicker > 0.9 ? "#ffe285" : "#ffba52";
      const drawWindow = (wx, wy) => {
        // Warm glow on wall/snow
        glow(g, wx + 2, wy + 3, 7, "#ffae42", 0.22 * flicker);
        g.fillStyle = "#4d2b24";
        g.fillRect(wx - 1, wy - 1, 7, 8);
        g.fillStyle = winColor;
        g.fillRect(wx, wy, 5, 6);
        g.fillStyle = "#fff8dc";
        g.fillRect(wx, wy, 2, 2);
        // Window muntin cross
        g.fillStyle = "#6e3d30";
        g.fillRect(wx + 2, wy, 1, 6);
        g.fillRect(wx, wy + 3, 5, 1);
        // Snowy sill
        g.fillStyle = "#eef6ff";
        g.fillRect(wx - 1, wy + 6, 7, 1);
      };

      drawWindow(cx + 4, cy + 4);
      if (c.w >= 30) {
        drawWindow(cx + c.w - 9, cy + 4);
      }

      // Cozy wooden door with tiny holly wreath
      const dx = cx + Math.floor(c.w / 2) - 3;
      const dy = cy + c.h - 9;
      g.fillStyle = "#6e3628";
      g.fillRect(dx, dy, 6, 9);
      g.fillStyle = "#914b37";
      g.fillRect(dx + 1, dy + 1, 4, 7);
      // Holly wreath on door
      g.fillStyle = "#2b8a5b";
      g.fillRect(dx + 2, dy + 2, 2, 2);
      g.fillStyle = "#ff4d63";
      g.fillRect(dx + 2, dy + 2, 1, 1);
    }

    // Chimney curling smoke
    for (const p of this.smokePuffs) {
      const sx = Math.round(p.rx * this.vw);
      const sy = Math.round(groundY - 32 - p.yOff);
      const norm = p.life / p.maxLife;
      const sz = norm > 0.5 ? 3 : 2;
      g.globalAlpha = clamp(norm * 0.45, 0, 0.45);
      g.fillStyle = "#e6eefc";
      g.fillRect(sx, sy, sz, sz - 1);
    }
    g.globalAlpha = 1;

    // Foreground decorated pine trees
    for (const t of this.trees) {
      if (t.back) continue;
      if (this.vw < 260 && Math.abs(t.rx - 0.5) < 0.26) continue;
      this._drawPineTree(
        g,
        Math.round(t.rx * this.vw),
        Math.round(groundY + 2),
        t.h,
        t.decorated,
        t.phase,
        "#15473a",
        "#256b53",
        "#eaf4ff"
      );
    }

    // Grand Town Square Christmas Tree right near launch clearing
    const grandX = Math.round(this.vw * 0.5 + 42);
    const grandY = Math.round(groundY + 2);
    glow(g, grandX, grandY - 26, 10, "#ffe07d", 0.25);
    this._drawPineTree(g, grandX, grandY, 24, true, 0.5, "#114736", "#1f7356", "#f2f8ff");
    // Tiny wrapped Christmas presents under the tree
    g.fillStyle = "#e04856"; g.fillRect(grandX - 6, grandY - 2, 4, 3);
    g.fillStyle = "#ffe07d"; g.fillRect(grandX - 5, grandY - 2, 1, 3);
    g.fillStyle = "#4fa8ff"; g.fillRect(grandX + 3, grandY - 2, 4, 3);
    g.fillStyle = "#fff6e5"; g.fillRect(grandX + 4, grandY - 2, 1, 3);

    // Victorian Lampposts with warm snow light pools
    for (const rx of this.lampposts) {
      const lx = Math.round(rx * this.vw);
      const ly = Math.round(groundY + 2);
      glow(g, lx, ly - 12, 10, "#ffd166", 0.28);
      g.fillStyle = "#262d47";
      g.fillRect(lx, ly - 11, 1, 11);
      g.fillRect(lx - 1, ly - 1, 3, 2);
      g.fillRect(lx - 1, ly - 13, 3, 1);
      g.fillStyle = "#fff4c2";
      g.fillRect(lx, ly - 12, 1, 2);
    }
  }

  /**
   * 35x45 Hero Heart Hot-Air Balloon with real-time dynamic burner lighting,
   * twinkling fairy lights, blinking couple, and wind-fluttering scarves!
   */
  drawBalloon(g, cx, cy) {
    const sway = Math.round(Math.sin(this.time * 1.15) * 1.4 * smooth(1.5, BOARDING_SECONDS, this.boarding));
    const spriteW = BALLOON_SPRITE[0].length;
    const spriteH = BALLOON_SPRITE.length;
    const x0 = cx + sway - Math.floor(spriteW / 2);
    const rim = cy + 14;
    const y0 = rim - (spriteH - 8);

    const glowRadius = 39 + Math.round(this.burnerFlare * 14);
    glow(
      g,
      cx + sway,
      cy - 2,
      glowRadius,
      this.burnerFlare > 0.25 ? "#ffae52" : "#ff758c",
      0.4 + this.burnerFlare * 0.25
    );

    // Dynamic flickering burner flame (roars bright on ascent!)
    const flick = Math.sin(this.time * 26) > 0 ? 1 : 0;
    const flare = this.burnerFlare;
    const flameH = 3 + flick + Math.round(flare * 4);
    const fx = cx + sway;
    const fy = y0 + 25;

    glow(g, fx, fy + 2, 7 + Math.round(flare * 6), "#ffae42", 0.32 + flare * 0.28);
    g.fillStyle = "#ff7b29";
    g.fillRect(fx - 2, fy, 5, flameH);
    g.fillStyle = "#ffd166";
    g.fillRect(fx - 1, fy, 3, Math.max(2, flameH - 1));
    g.fillStyle = "#fffbe6";
    g.fillRect(fx, fy, 1, Math.max(1, flameH - 2));

    const heatPulse = 0.4 + 0.6 * flare + (flick ? 0.2 : 0);

    for (let r = 0; r < spriteH; r++) {
      const row = BALLOON_SPRITE[r];
      for (let c = 0; c < spriteW; c++) {
        const ch = row[c];
        if (ch === ".") continue;

        let col = BALLOON_COLORS[ch];

        // Dynamic burner under-lighting on the balloon's lower throat when flaring!
        if (flare > 0.15 && r >= 20 && r <= 24 && Math.abs(c - 17) <= 6 && (ch === "R" || ch === "M" || ch === "S")) {
          col = heatPulse > 0.9 ? "#ffbd66" : "#ff8652";
        }

        g.fillStyle = col;
        g.fillRect(x0 + c, y0 + r, 1, 1);
      }
    }

    // Scalloped gold garland and a starlight clasp.
    for (let i = -15; i <= 15; i++) {
      const dy = Math.round(4 * Math.sin(Math.PI * Math.abs(i) / 16));
      const x = fx + i, y = y0 + 9 + dy;
      g.fillStyle = "#a51c42";
      g.fillRect(x, y + 1, 1, 1);
      g.fillStyle = i % 4 === 0 ? "#fff7c9" : "#ffbf50";
      g.fillRect(x, y, 1, i % 4 === 0 ? 2 : 1);
    }
    g.fillStyle = "#ffdf6a";
    g.fillRect(fx - 2, y0 + 9, 5, 1);
    g.fillRect(fx, y0 + 6, 1, 7);
    g.fillRect(fx - 1, y0 + 8, 3, 3);
    g.fillStyle = "#fffce8";
    g.fillRect(fx, y0 + 8, 1, 3);

    const print = g !== this.bctx;
    const movement = !print && !this.reducedMotion.matches;
    let pose = "idle";
    if (print || this.summitTime >= 1.2) pose = "together";
    else if (this.flight && this.heartBurst?.age < 1.15) pose = "cheer";
    else if (this.level >= 5) pose = "awe";
    else if (this.level >= 3) pose = "cold";
    drawCouple(g, fx, rim, this.boarding, pose, this.time, movement);

    // Animated twinkling fairy lights draped along the basket rim!
    const fairyPhase = Math.floor(this.time * 3);
    const fairyCols = ["#ffe07d", "#ff6b81", "#6ef2c8", "#fff6e5"];
    for (let i = 0; i < 5; i++) {
      const lx = x0 + 11 + i * 3;
      const ly = rim + (i % 2 === 1 ? 1 : 0);
      g.fillStyle = fairyCols[(i + fairyPhase) % fairyCols.length];
      g.fillRect(lx, ly, 1, 1);
    }

    if (print) return;
    // Alternate sides and fan out from the basket so every heart is countable.
    if (!this.heartBurst) return;
    const { count, age } = this.heartBurst;
    const spread = this.reducedMotion.matches ? 1 : smooth(0, 0.45, age);
    g.globalAlpha = clamp((FLIGHT_SECONDS - age) / 0.45, 0, 1);
    for (let i = 0; i < count; i++) {
      const pair = Math.floor(i / 2);
      const side = i % 2 === 0 ? 1 : -1;
      const radius = 14 + spread * (10 + pair * 10);
      const hx = cx + sway + side * Math.round(radius) - 3;
      const hy = Math.round(cy + 12 - age * 8 - spread * pair * 4);
      for (let r = 0; r < HEART_MICRO.length; r++) {
        for (let c = 0; c < HEART_MICRO[r].length; c++) {
          if (HEART_MICRO[r][c] === "X") {
            g.fillStyle = "#7b143b";
            g.fillRect(hx + c, hy + r + 1, 1, 1);
            g.fillStyle = "#ff4f70";
            g.fillRect(hx + c, hy + r, 1, 1);
          }
        }
      }
      // Specular glint on the floating heart
      g.fillStyle = "#ffd6de";
      g.fillRect(hx + 1, hy + 1, 1, 1);
    }
    g.globalAlpha = 1;
  }

  _drawEmbersParticlesAndSnow(g) {
    // Burner embers
    for (const e of this.embers) {
      const a = clamp(e.life / e.maxLife, 0, 1);
      g.globalAlpha = a;
      g.fillStyle = a > 0.5 ? "#ffe07d" : "#ff7b29";
      g.fillRect(Math.round(e.x), Math.round(e.y), 1, 1);
    }
    g.globalAlpha = 1;

    // Far crisp snowfall
    const snow = 1 - smooth(0, 0.9, this.level * SCREENS_PER_CLIMB);
    if (snow) for (const s of this.snowFar) {
      g.globalAlpha = s.alpha * snow * 0.8;
      g.fillStyle = "#f2f7ff";
      g.fillRect(Math.round(s.x * this.vw), Math.round(s.y * this.vh), s.size, s.size);
    }
    g.globalAlpha = 1;

    // 4-pt stars & fireworks
    for (const p of this.particles) {
      const alpha = clamp(p.life / p.maxLife, 0, 1);
      const px = Math.round(p.x);
      const py = Math.round(p.y);
      g.globalAlpha = alpha;
      g.fillStyle = p.color;

      if (p.kind === "star") {
        g.fillRect(px, py - 1, 1, 3);
        g.fillRect(px - 1, py, 3, 1);
      } else if (p.kind === "firework") {
        g.fillRect(px, py, 2, 2);
        g.globalAlpha = alpha * 0.45;
        g.fillRect(Math.round(px - p.vx * 0.03), Math.round(py - p.vy * 0.03), 1, 1);
      } else {
        g.fillRect(px, py, 2, 2);
      }
    }
    g.globalAlpha = 1;

    // Near foreground soft pixel bokeh snow diamonds (depth of field!)
    if (!snow) return;
    for (const s of this.snowNear) {
      const sx = Math.round(s.x * this.vw);
      const sy = Math.round(s.y * this.vh);
      g.globalAlpha = s.alpha * snow;
      g.fillStyle = "#ffffff";
      g.fillRect(sx, sy - 1, 1, 3);
      g.fillRect(sx - 1, sy, 3, 1);
    }
    g.globalAlpha = 1;
  }

  render() {
    const g = this.bctx;
    const ground = this.vh > this.vw ? 0.84 - 0.15 * smooth(1.5, BOARDING_SECONDS, this.boarding) : 0.91;
    const groundY = Math.round(this.vh * (ground + this.level * SCREENS_PER_CLIMB * 2.35));
    // Let the aurora drift almost to a stop as the stars start moving.
    const skyTime = this.time - (this.summitTime ?? 0) * 0.9;
    drawSky(g, this.incoming, this.level, skyTime);
    this._drawMeteors(g);
    this._drawMountains(g, groundY);
    this._drawVillage(g, groundY);
    if (this.level === 0) {
      // Two sets of footprints leading up to the launch clearing.
      const center = Math.round(this.vw / 2);
      for (let i = 0; i < 14; i++) {
        for (const side of [-1, 1]) {
          const x = center + side * (29 + i * 3 + i % 2 * 3);
          const y = groundY + 8 + i * 4;
          g.fillStyle = "#9bb7e1";
          g.fillRect(x, y, 2, 2);
          g.fillStyle = "#eaf4ff";
          g.fillRect(x, y + 2, 2, 1);
        }
      }
    }
    this._drawWind(g);
    this._drawEmbersParticlesAndSnow(g);
    for (const touch of this.skyTouches) {
      drawSkyTouch(g, touch, (this.time - touch.start) / touch.duration, this.reducedMotion.matches);
    }
    this.drawBalloon(g, Math.round(this.vw / 2), this._balloonY());

    // Blit crisp virtual pixel buffer to full screen
    this.ctx.imageSmoothingEnabled = false;
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.ctx.drawImage(
      this.buf,
      0,
      0,
      this.vw,
      this.vh,
      0,
      0,
      this.canvas.width,
      this.canvas.height
    );
  }
}
