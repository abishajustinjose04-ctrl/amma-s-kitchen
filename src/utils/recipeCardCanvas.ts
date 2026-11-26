import type { Recipe } from '../types';

function loadCanvasImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 3
): number {
  const words = text.trim().split(/\s+/);
  let line = '';
  let currY = y;
  let linesDrawn = 0;

  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      linesDrawn += 1;
      if (linesDrawn >= maxLines) {
        ctx.fillText(`${line}...`, x, currY);
        return currY + lineHeight;
      }
      ctx.fillText(line, x, currY);
      line = words[i];
      currY += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, x, currY);
    currY += lineHeight;
  }
  return currY;
}

export async function renderRecipeCardDataUrl(recipe: Recipe): Promise<string> {
  const width = 1080;
  const height = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Warm Ivory Background
  ctx.fillStyle = '#F7F3EA';
  ctx.fillRect(0, 0, width, height);

  // Subtle decorative inner border
  ctx.strokeStyle = '#DFD7C8';
  ctx.lineWidth = 3;
  ctx.strokeRect(28, 28, width - 56, height - 56);

  // Top Header Strip
  ctx.fillStyle = '#183426';
  ctx.font = '600 30px Georgia, serif';
  ctx.fillText("AMMA'S KITCHEN  ·  அம்மாவின் சமையலறை", 64, 88);

  ctx.fillStyle = '#C47752';
  ctx.font = '600 22px sans-serif';
  ctx.fillText(`${recipe.cuisine.toUpperCase()}  ·  ${recipe.mealType.toUpperCase()}  ·  ${recipe.dietaryType.toUpperCase()}`, 64, 126);

  // Hero Photo Frame (rounded)
  const photoX = 64;
  const photoY = 156;
  const photoW = width - 128;
  const photoH = 510;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(photoX, photoY, photoW, photoH, 24);
  ctx.clip();

  const img = await loadCanvasImage(recipe.imageUrl);
  if (img) {
    const scale = Math.max(photoW / img.width, photoH / img.height);
    const drawW = img.width * scale;
    const drawH = img.height * scale;
    const dx = photoX + (photoW - drawW) / 2;
    const dy = photoY + (photoH - drawH) / 2;
    ctx.drawImage(img, dx, dy, drawW, drawH);
  } else {
    ctx.fillStyle = '#254735';
    ctx.fillRect(photoX, photoY, photoW, photoH);
  }

  // Subtle bottom gradient on photo
  const grad = ctx.createLinearGradient(0, photoY + photoH - 130, 0, photoY + photoH);
  grad.addColorStop(0, 'rgba(24, 52, 38, 0)');
  grad.addColorStop(1, 'rgba(24, 52, 38, 0.72)');
  ctx.fillStyle = grad;
  ctx.fillRect(photoX, photoY, photoW, photoH);
  ctx.restore();

  // Title & Tamil Subtitle
  let y = 730;
  ctx.fillStyle = '#183426';
  ctx.font = 'bold 52px Georgia, serif';
  y = wrapText(ctx, recipe.title, 64, y, width - 128, 60, 2);

  if (recipe.tamilTitle) {
    ctx.fillStyle = '#C47752';
    ctx.font = '600 30px "Noto Sans Tamil", sans-serif';
    ctx.fillText(recipe.tamilTitle, 64, y + 6);
    y += 46;
  }

  // Meta Strip (Time · Servings · Taught By)
  y += 14;
  ctx.fillStyle = '#FFFDF8';
  ctx.strokeStyle = '#E3DDD0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(64, y, width - 128, 76, 16);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#252A26';
  ctx.font = '600 24px sans-serif';
  const totalMins = recipe.prepTime + recipe.cookTime;
  const taught = recipe.taughtBy ? `Taught by ${recipe.taughtBy}` : `By ${recipe.authorName}`;
  ctx.fillText(`Time: ${totalMins} mins   ·   Serves ${recipe.servings}   ·   ${taught}`, 92, y + 47);

  // Ingredients Highlights Box
  y += 112;
  ctx.fillStyle = '#183426';
  ctx.font = 'bold 26px Georgia, serif';
  ctx.fillText('Key Ingredients', 64, y);
  y += 38;

  ctx.fillStyle = '#3C443D';
  ctx.font = '500 23px sans-serif';
  const highlights = recipe.ingredients.slice(0, 8);
  const colWidth = (width - 156) / 2;
  highlights.forEach((ing, idx) => {
    const col = idx < 4 ? 0 : 1;
    const row = idx % 4;
    const ix = 64 + col * (colWidth + 28);
    const iy = y + row * 40;
    const qty = [ing.quantity, ing.unit].filter(Boolean).join(' ');
    const line = `• ${ing.name}${qty ? ` (${qty})` : ''}`;
    ctx.fillText(line.slice(0, 34), ix, iy);
  });

  // Footer Brand Strip
  ctx.fillStyle = '#183426';
  ctx.fillRect(28, height - 110, width - 56, 82);
  ctx.fillStyle = '#F7F3EA';
  ctx.font = 'italic 24px Georgia, serif';
  ctx.fillText('“Every recipe has a story. Every story deserves to be saved.”', 64, height - 62);
  ctx.fillStyle = '#D9AC56';
  ctx.font = '600 20px sans-serif';
  ctx.fillText("Amma's Kitchen", width - 230, height - 62);

  return canvas.toDataURL('image/png');
}
