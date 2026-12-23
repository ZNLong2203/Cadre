import { canvasToBlob } from "@/lib/image-engine/transform";

export type SampleKind = "landscape" | "portrait";

/**
 * Generates crisp, high-resolution offline sample PNG files using Canvas
 * so users can explore the studio immediately with zero external requests.
 */
export async function generateSampleFile(kind: SampleKind): Promise<File> {
  const canvas = document.createElement("canvas");
  if (kind === "landscape") {
    canvas.width = 1600;
    canvas.height = 1066;
    drawLandscapeScene(canvas);
    const blob = await canvasToBlob(canvas, "image/png");
    return new File([blob], "sunset-horizon-sample.png", { type: "image/png" });
  }

  canvas.width = 1200;
  canvas.height = 1500;
  drawPortraitPoster(canvas);
  const blob = await canvasToBlob(canvas, "image/png");
  return new File([blob], "studio-poster-sample.png", { type: "image/png" });
}

function drawLandscapeScene(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;

  // Sky twilight gradient
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.72);
  sky.addColorStop(0, "#1e1b4b");
  sky.addColorStop(0.38, "#4338ca");
  sky.addColorStop(0.7, "#db2777");
  sky.addColorStop(1, "#fb923c");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Subtle stars
  for (let i = 0; i < 90; i++) {
    const sx = ((i * 197 + 43) % 1000) / 1000 * w;
    const sy = ((i * 131 + 19) % 1000) / 1000 * (h * 0.42);
    const r = (i % 3 === 0 ? 2.2 : 1.2);
    ctx.fillStyle = `rgba(255,255,255,${0.25 + (i % 5) * 0.14})`;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sun glow
  const sunX = w * 0.62;
  const sunY = h * 0.56;
  const glow = ctx.createRadialGradient(sunX, sunY, 20, sunX, sunY, 340);
  glow.addColorStop(0, "rgba(254, 249, 195, 0.98)");
  glow.addColorStop(0.3, "rgba(253, 186, 116, 0.55)");
  glow.addColorStop(1, "rgba(251, 146, 60, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  // Crisp sun disk
  ctx.fillStyle = "#fef3c7";
  ctx.beginPath();
  ctx.arc(sunX, sunY, 96, 0, Math.PI * 2);
  ctx.fill();

  // Layered mountain silhouettes
  drawRidge(ctx, w, h, 0.63, 110, 0.0032, 0.4, "#312e81");
  drawRidge(ctx, w, h, 0.71, 95, 0.0045, 2.1, "#1e1b4b");
  drawRidge(ctx, w, h, 0.79, 68, 0.0052, 4.3, "#0f172a");

  // Water reflection band
  const water = ctx.createLinearGradient(0, h * 0.78, 0, h);
  water.addColorStop(0, "#312e81");
  water.addColorStop(0.5, "#1e1b4b");
  water.addColorStop(1, "#09090b");
  ctx.fillStyle = water;
  ctx.fillRect(0, h * 0.84, w, h * 0.16);

  // Sun shimmer on water
  for (let i = 0; i < 18; i++) {
    const ry = h * 0.855 + i * 9;
    const rw = 260 - i * 11;
    ctx.fillStyle = `rgba(253, 224, 71, ${0.42 - i * 0.02})`;
    ctx.fillRect(sunX - rw / 2 + Math.sin(i * 1.9) * 14, ry, Math.max(20, rw), 3);
  }

  // Subtle architectural corner badge for visual orientation check (rotation/flip)
  ctx.fillStyle = "rgba(255,255,255,0.88)";
  ctx.font = "600 28px Inter, system-ui, sans-serif";
  ctx.fillText("CADRE SAMPLE", 64, 78);
  ctx.fillStyle = "rgba(255,255,255,0.6)";
  ctx.font = "500 20px monospace";
  ctx.fillText("1600 × 1066 · 3:2", 64, 110);
}

function drawRidge(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  baseRatio: number,
  amp: number,
  freq: number,
  phase: number,
  color: string
) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w; x += 24) {
    const y =
      h * baseRatio -
      Math.sin(x * freq + phase) * amp -
      Math.cos(x * freq * 2.1 + phase * 1.4) * (amp * 0.42);
    ctx.lineTo(x, y);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();
}

function drawPortraitPoster(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;

  // Clean editorial background
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, "#0f172a");
  bg.addColorStop(0.55, "#1e1b4b");
  bg.addColorStop(1, "#312e81");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Soft ambient spheres
  const orb1 = ctx.createRadialGradient(w * 0.25, h * 0.28, 10, w * 0.25, h * 0.28, 420);
  orb1.addColorStop(0, "rgba(129, 140, 248, 0.7)");
  orb1.addColorStop(1, "rgba(129, 140, 248, 0)");
  ctx.fillStyle = orb1;
  ctx.fillRect(0, 0, w, h);

  const orb2 = ctx.createRadialGradient(w * 0.8, h * 0.72, 20, w * 0.8, h * 0.72, 460);
  orb2.addColorStop(0, "rgba(244, 114, 182, 0.6)");
  orb2.addColorStop(1, "rgba(244, 114, 182, 0)");
  ctx.fillStyle = orb2;
  ctx.fillRect(0, 0, w, h);

  // Crisp studio grid overlay
  ctx.strokeStyle = "rgba(255,255,255,0.06)";
  ctx.lineWidth = 1;
  for (let x = 100; x < w; x += 100) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 100; y < h; y += 100) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Geometric focal sculpture
  const cx = w / 2;
  const cy = h * 0.48;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-Math.PI / 10);
  const cardGrad = ctx.createLinearGradient(-260, -260, 260, 260);
  cardGrad.addColorStop(0, "#38bdf8");
  cardGrad.addColorStop(0.5, "#6366f1");
  cardGrad.addColorStop(1, "#ec4899");
  ctx.fillStyle = cardGrad;
  roundRect(ctx, -260, -260, 520, 520, 72);
  ctx.fill();
  ctx.restore();

  // Frosted circle overlapping sculpture
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  ctx.strokeStyle = "rgba(255,255,255,0.45)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx + 100, cy + 90, 170, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Editorial typography
  ctx.fillStyle = "rgba(255,255,255,0.94)";
  ctx.font = "700 84px Inter, system-ui, sans-serif";
  ctx.fillText("STUDIO", 96, 170);
  ctx.fillStyle = "rgba(199,210,254,0.9)";
  ctx.font = "600 84px Inter, system-ui, sans-serif";
  ctx.fillText("EDITION", 96, 258);

  ctx.fillStyle = "rgba(255,255,255,0.72)";
  ctx.font = "500 28px monospace";
  ctx.fillText("1200 × 1500 · 4:5 PORTRAIT", 96, h - 110);
  ctx.fillStyle = "rgba(255,255,255,0.48)";
  ctx.font = "500 24px Inter, system-ui, sans-serif";
  ctx.fillText("100% Generated Locally in Browser", 96, h - 68);
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
