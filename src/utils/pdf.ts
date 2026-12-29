import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';

function waitForImages(container: HTMLElement): Promise<void> {
  const imgs = Array.from(container.querySelectorAll('img'));
  if (imgs.length === 0) return Promise.resolve();
  return Promise.all(
    imgs.map((img) => {
      if (img.complete) return Promise.resolve();
      return new Promise<void>((resolve) => {
        img.addEventListener('load', () => resolve(), { once: true });
        img.addEventListener('error', () => resolve(), { once: true });
      });
    })
  ).then(() => undefined);
}

export async function downloadElementAsPdf(
  element: HTMLElement,
  fileName: string
): Promise<void> {
  await waitForImages(element);

  const safeName = fileName.replace(/[^a-zA-Z0-9._-]+/g, '-');
  const finalName = safeName.toLowerCase().endsWith('.pdf') ? safeName : `${safeName}.pdf`;

  let dataUrl: string;
  try {
    dataUrl = await toPng(element, {
      pixelRatio: 2,
      backgroundColor: '#FFFFFF',
      cacheBust: false,
    });
  } catch {
    // Fallback if cross-origin webfont CSS rules block serialization
    dataUrl = await toPng(element, {
      pixelRatio: 2,
      backgroundColor: '#FFFFFF',
      skipFonts: true,
      cacheBust: false,
    });
  }

  const img = new Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Failed to load rendered image for PDF.'));
    img.src = dataUrl;
  });

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 6;
  const usableWidth = pageWidth - margin * 2;
  const usableHeight = pageHeight - margin * 2;

  const imgHeightMm = (img.height * usableWidth) / img.width;

  if (imgHeightMm <= usableHeight) {
    pdf.addImage(dataUrl, 'PNG', margin, margin, usableWidth, imgHeightMm);
  } else {
    // Multi-page slice if a form has many rows
    const pxPerMm = img.width / usableWidth;
    const pageSliceHeightPx = Math.floor(usableHeight * pxPerMm);
    let offsetY = 0;
    let pageIndex = 0;

    while (offsetY < img.height) {
      const sliceHeight = Math.min(pageSliceHeightPx, img.height - offsetY);
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = sliceHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) break;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, offsetY, img.width, sliceHeight, 0, 0, img.width, sliceHeight);

      const sliceData = canvas.toDataURL('image/png');
      const sliceHeightMm = (sliceHeight * usableWidth) / img.width;

      if (pageIndex > 0) pdf.addPage();
      pdf.addImage(sliceData, 'PNG', margin, margin, usableWidth, sliceHeightMm);

      offsetY += sliceHeight;
      pageIndex += 1;
    }
  }

  pdf.save(finalName);
}
