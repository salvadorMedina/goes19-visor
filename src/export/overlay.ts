type Ctx2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/** Dibuja barra superior translúcida con la fecha/hora Perú y la marca GOES-19 · SENAMHI. */
export function drawStampOverlay(ctx: Ctx2D, stamp: string, width: number, height: number): void {
  const barHeight = Math.max(26, Math.round(height * 0.09));
  const fade = barHeight + Math.max(8, Math.round(height * 0.035));
  const gradient = ctx.createLinearGradient(0, 0, 0, fade);
  gradient.addColorStop(0, 'rgba(0,0,0,0.72)');
  gradient.addColorStop(1, 'rgba(0,0,0,0)');

  ctx.save();
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, fade);

  const padX = Math.max(10, Math.round(width * 0.028));
  const centerY = Math.round(barHeight * 0.52);
  const mainFont = Math.max(12, Math.round(width * 0.03));

  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = 4;

  ctx.textAlign = 'left';
  ctx.font = `600 ${mainFont}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
  ctx.fillStyle = 'rgba(255,255,255,0.97)';
  ctx.fillText(stamp, padX, centerY);

  // La marca solo se muestra si hay ancho suficiente para no pisar la fecha/hora.
  if (width >= 520) {
    ctx.textAlign = 'right';
    ctx.font = `500 ${Math.max(11, Math.round(width * 0.021))}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
    ctx.fillStyle = 'rgba(255,255,255,0.78)';
    ctx.fillText('GOES-19 · SENAMHI', width - padX, centerY + 1);
  }

  ctx.restore();
}
