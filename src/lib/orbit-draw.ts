import { PLAYER_H, PLAYER_W, WORLD_H, type Game } from "./orbit-game";
const C = { mint: "#5ff2e2", cream: "#fff4dc", gold: "#ffc94a", pink: "#f2668c", night: "#101b35" };
function round(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  color: string,
) {
  c.fillStyle = color;
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fill();
}
function star(c: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const rr = i % 2 ? r * 0.48 : r;
    const px = x + Math.cos(a) * rr,
      py = y + Math.sin(a) * rr;
    if (i === 0) c.moveTo(px, py);
    else c.lineTo(px, py);
  }
  c.closePath();
  c.fill();
}
/** Original astronaut pastry chef: mint suit, glass bubble, chef toque and scarf. */
export function drawChef(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  phase: number,
  facing: number,
  power: boolean,
) {
  c.save();
  c.translate(x, y);
  c.scale(scale * facing, scale);
  if (power) {
    c.shadowColor = C.gold;
    c.shadowBlur = 20;
  }
  round(c, -19, 6, 12, 24, 5, C.pink); // oxygen backpack
  round(c, -11, 13, 23, 24, 7, C.mint);
  round(c, -13, 33, 10, 10, 4, C.cream);
  round(c, 4, 33 + Math.sin(phase) * 3, 10, 10, 4, C.cream);
  round(c, -18, 17 + Math.sin(phase) * 3, 8, 16, 4, C.cream);
  round(c, 12, 17 - Math.sin(phase) * 3, 8, 16, 4, C.cream);
  round(c, -11, 12, 25, 6, 2, C.pink);
  c.fillStyle = "#f8c39b";
  c.beginPath();
  c.ellipse(0, 1, 11, 12, 0, 0, Math.PI * 2);
  c.fill();
  round(c, -9, -3, 18, 9, 4, C.night);
  c.fillStyle = C.cream;
  c.fillRect(-6, -1, 3, 3);
  c.fillRect(4, -1, 3, 3);
  c.fillStyle = C.cream;
  for (const [tx, ty, r] of [
    [-9, -15, 8],
    [0, -19, 10],
    [9, -15, 8],
  ]) {
    c.beginPath();
    c.arc(tx!, ty!, r!, 0, Math.PI * 2);
    c.fill();
  }
  round(c, -11, -16, 22, 10, 3, C.cream);
  c.fillStyle = "rgb(173 244 255 / .13)";
  c.strokeStyle = "rgb(193 253 255 / .8)";
  c.lineWidth = 2;
  c.beginPath();
  c.arc(0, -2, 24, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  c.strokeStyle = "rgb(255 255 255 / .65)";
  c.lineWidth = 3;
  c.beginPath();
  c.arc(0, -2, 19, 3.5, 4.2);
  c.stroke();
  round(c, -7, 23, 14, 8, 3, C.cream);
  star(c, 0, 27, 4, C.pink);
  c.restore();
}
export function drawOrbit(
  c: CanvasRenderingContext2D,
  g: Game,
  width: number,
  height: number,
  sky: HTMLImageElement,
  clock: number,
  zoom: number,
  pan: { x: number; y: number },
  still: boolean,
) {
  const scale = height / WORLD_H;
  const view = width / scale / zoom;
  const camera = Math.max(0, Math.min(g.end - view + 140, g.x - view * 0.3));
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, width, height);
  const bg = c.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, "#10182f");
  bg.addColorStop(1, "#34345f");
  c.fillStyle = bg;
  c.fillRect(0, 0, width, height);
  if (sky.complete && sky.naturalWidth) {
    const h = height,
      w = (h * sky.naturalWidth) / sky.naturalHeight;
    const shift = -(camera * 0.09) % w;
    c.drawImage(sky, shift, 0, w, h);
    c.drawImage(sky, shift + w, 0, w, h);
  }
  c.save();
  c.translate(pan.x, pan.y);
  c.scale(scale * zoom, scale * zoom);
  c.translate(-camera, 0);
  // distant orbit paths and station lights
  c.strokeStyle = "rgb(255 244 220 / .12)";
  c.lineWidth = 1;
  for (let i = 0; i < 5; i++) {
    c.beginPath();
    c.ellipse(camera + view * 0.7, 150, 350 + i * 50, 130 + i * 25, -0.18, 0, Math.PI * 2);
    c.stroke();
  }
  for (const p of g.platforms) {
    if (p.x + p.w < camera - 100 || p.x > camera + view + 100) continue;
    if (p.kind === "cake") {
      round(c, p.x, p.y + 8, p.w, p.h, 15, "#71465d");
      round(c, p.x, p.y + 35, p.w, 12, 4, "#b77a83");
      round(c, p.x, p.y + 78, p.w, 12, 4, "#b77a83");
      round(c, p.x, p.y, p.w, 22, 10, C.cream);
      for (let x = p.x + 12; x < p.x + p.w - 10; x += 28) {
        round(c, x, p.y + 12, 13, 17 + (x % 3) * 3, 6, C.cream);
      }
      for (let x = p.x + 18; x < p.x + p.w - 10; x += 35) {
        c.save();
        c.translate(x, p.y + 7);
        c.rotate(x * 0.04);
        round(c, -3, -1, 7, 3, 1, x % 2 ? C.pink : C.mint);
        c.restore();
      }
      round(c, p.x + 8, p.y + 110, p.w - 16, 7, 3, "#423951");
    } else {
      round(c, p.x, p.y, p.w, p.h, 7, "#d59b61");
      round(c, p.x, p.y, p.w, 6, 3, C.cream);
      c.strokeStyle = "#88532e";
      for (let x = p.x + 12; x < p.x + p.w; x += 15) {
        c.beginPath();
        c.moveTo(x, p.y + 8);
        c.lineTo(x, p.y + 20);
        c.stroke();
      }
    }
  }
  for (const t of g.treats) {
    if (t.taken || t.x < camera - 40 || t.x > camera + view + 40) continue;
    const y = t.y + (still ? 0 : Math.sin(clock * 3 + t.x) * 3);
    c.save();
    c.shadowColor = t.power ? C.mint : C.gold;
    c.shadowBlur = 12;
    if (t.power) {
      round(c, t.x - 11, y - 13, 22, 24, 5, C.cream);
      round(c, t.x - 8, y - 9, 16, 9, 3, "#6e3e4a");
      c.strokeStyle = C.mint;
      c.lineWidth = 3;
      c.strokeRect(t.x + 11, y - 7, 6, 10);
    } else {
      star(c, t.x, y, 13, C.gold);
      star(c, t.x - 2, y - 2, 7, C.cream);
    }
    c.restore();
  }
  for (const e of g.enemies) {
    if (!e.alive) continue;
    c.save();
    c.translate(e.x + 15, e.y + 15);
    round(c, -19, -10, 38, 21, 8, C.pink);
    round(c, -12, -8, 24, 10, 4, C.night);
    c.fillStyle = C.cream;
    c.fillRect(-8, -5, 5, 4);
    c.fillRect(4, -5, 5, 4);
    c.strokeStyle = C.mint;
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(-28, -13);
    c.lineTo(-11, -13);
    c.moveTo(11, -13);
    c.lineTo(28, -13);
    c.stroke();
    c.restore();
  }
  // finish rocket
  const rx = g.end + 10;
  c.save();
  c.translate(rx, 430);
  round(c, -25, -110, 50, 102, 22, C.cream);
  round(c, -17, -81, 34, 34, 16, C.mint);
  round(c, -11, -77, 22, 23, 10, C.night);
  c.fillStyle = C.pink;
  c.beginPath();
  c.moveTo(-25, -45);
  c.lineTo(-43, 0);
  c.lineTo(-20, -8);
  c.fill();
  c.beginPath();
  c.moveTo(25, -45);
  c.lineTo(43, 0);
  c.lineTo(20, -8);
  c.fill();
  star(c, 0, -27, 10, C.gold);
  c.restore();
  if (g.invincible <= 0 || Math.floor(clock * 12) % 2 === 0)
    drawChef(
      c,
      g.x + PLAYER_W / 2,
      g.y,
      1,
      g.grounded ? clock * Math.abs(g.vx) * 0.07 : 0,
      g.vx < 0 ? -1 : 1,
      g.power > 0,
    );
  // small shadow beneath chef, no state effects
  c.fillStyle = "rgb(16 27 53 / .2)";
  c.beginPath();
  c.ellipse(g.x + 15, g.y + PLAYER_H + 2, 18, 4, 0, 0, Math.PI * 2);
  c.fill();
  c.restore();
}
