type Ctx2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/** Dibuja barra superior translúcida con la fecha/hora Perú y la marca GOES-19 · SENAMHI. */
export function drawStampOverlay(ctx: Ctx2D, stamp: string, width: number, height: number): void {
  const barHeight = Math.round(height * 0.09);
  const fade = barHeight + Math.round(height * 0.035);
  const gradient = ctx.createLinearGradient(0, 0, 0, fade);
  gradient.addColorStop(0, 'rgba(0,0,0,0.72)');
  gradient.addColorStop(1, 'rgba(0,0,0,0)');

  ctx.save();
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, fade);

  const padX = Math.round(width * 0.028);
  const centerY = Math.round(barHeight * 0.52);

  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = 4;

  ctx.textAlign = 'left';
  ctx.font = `600 ${Math.round(width * 0.03)}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
  ctx.fillStyle = 'rgba(255,255,255,0.97)';
  ctx.fillText(stamp, padX, centerY);

  ctx.textAlign = 'right';
  ctx.font = `500 ${Math.round(width * 0.021)}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
  ctx.fillStyle = 'rgba(255,255,255,0.78)';
  ctx.fillText('GOES-19 · SENAMHI', width - padX, centerY + 1);

  ctx.restore();
}
