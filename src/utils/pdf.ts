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

async function renderNodeToPng(node: HTMLElement): Promise<string> {
  try {
    return await toPng(node, {
      pixelRatio: 2,
      backgroundColor: '#FFFFFF',
      cacheBust: false,
    });
  } catch {
    return await toPng(node, {
      pixelRatio: 2,
      backgroundColor: '#FFFFFF',
      skipFonts: true,
      cacheBust: false,
    });
  }
}

function loadImageElement(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load rendered image for PDF.'));
    img.src = dataUrl;
  });
}

async function buildPdfDocument(element: HTMLElement, docTitle?: string): Promise<jsPDF> {
  await waitForImages(element);

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  if (docTitle) {
    pdf.setProperties({ title: docTitle });
  }

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 6;
  const usableWidth = pageWidth - margin * 2;
  const usableHeight = pageHeight - margin * 2;

  const pageNodes = Array.from(element.querySelectorAll<HTMLElement>('.pdf-page'));

  if (pageNodes.length > 0) {
    for (let i = 0; i < pageNodes.length; i += 1) {
      const dataUrl = await renderNodeToPng(pageNodes[i]);
      const img = await loadImageElement(dataUrl);
      const imgHeightMm = (img.height * usableWidth) / img.width;

      if (i > 0) pdf.addPage();

      if (imgHeightMm <= usableHeight) {
        pdf.addImage(dataUrl, 'PNG', margin, margin, usableWidth, imgHeightMm);
      } else {
        const scale = usableHeight / imgHeightMm;
        const fitWidth = usableWidth * scale;
        const offsetX = margin + (usableWidth - fitWidth) / 2;
        pdf.addImage(dataUrl, 'PNG', offsetX, margin, fitWidth, usableHeight);
      }
    }

    return pdf;
  }

  const dataUrl = await renderNodeToPng(element);
  const img = await loadImageElement(dataUrl);
  const imgHeightMm = (img.height * usableWidth) / img.width;

  if (imgHeightMm <= usableHeight) {
    pdf.addImage(dataUrl, 'PNG', margin, margin, usableWidth, imgHeightMm);
  } else {
    // Render full image once so we can find clean row/gap page breaks
    const fullCanvas = document.createElement('canvas');
    fullCanvas.width = img.width;
    fullCanvas.height = img.height;
    const fullCtx = fullCanvas.getContext('2d');
    if (!fullCtx) {
      pdf.addImage(dataUrl, 'PNG', margin, margin, usableWidth, imgHeightMm);
      return pdf;
    }
    fullCtx.fillStyle = '#FFFFFF';
    fullCtx.fillRect(0, 0, fullCanvas.width, fullCanvas.height);
    fullCtx.drawImage(img, 0, 0);

    const pxPerMm = img.width / usableWidth;
    const pageSliceHeightPx = Math.floor(usableHeight * pxPerMm);
    const searchWindowPx = Math.min(220, Math.floor(pageSliceHeightPx * 0.16));

    const findCleanBreakY = (startY: number, maxBottomY: number): number => {
      if (maxBottomY >= img.height) return img.height;
      const scanTop = Math.max(startY + Math.floor(pageSliceHeightPx * 0.5), maxBottomY - searchWindowPx);
      const scanHeight = maxBottomY - scanTop;
      if (scanHeight <= 4) return maxBottomY;

      const bandData = fullCtx.getImageData(0, scanTop, img.width, scanHeight).data;
      const stride = img.width * 4;
      const verticalBorderThreshold = Math.max(14, Math.floor(img.width * 0.01));

      let bestPaddingRow = -1;
      for (let dy = scanHeight - 1; dy >= 0; dy -= 1) {
        const rowOffset = dy * stride;
        let darkCount = 0;
        for (let x = 0; x < img.width; x += 2) {
          const i = rowOffset + x * 4;
          if (bandData[i] < 238 || bandData[i + 1] < 238 || bandData[i + 2] < 238) {
            darkCount += 1;
            if (darkCount > verticalBorderThreshold) break;
          }
        }
        if (darkCount === 0) {
          return scanTop + dy;
        }
        if (darkCount <= verticalBorderThreshold && bestPaddingRow === -1) {
          bestPaddingRow = scanTop + dy;
        }
      }

      return bestPaddingRow !== -1 ? bestPaddingRow : maxBottomY;
    };

    let offsetY = 0;
    let pageIndex = 0;

    while (offsetY < img.height) {
      const maxBottomY = Math.min(img.height, offsetY + pageSliceHeightPx);
      const cutBottomY =
        maxBottomY >= img.height ? img.height : findCleanBreakY(offsetY, maxBottomY);
      const sliceHeight = Math.max(1, cutBottomY - offsetY);

      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = sliceHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) break;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(fullCanvas, 0, offsetY, img.width, sliceHeight, 0, 0, img.width, sliceHeight);

      const sliceData = canvas.toDataURL('image/png');
      const sliceHeightMm = (sliceHeight * usableWidth) / img.width;

      if (pageIndex > 0) pdf.addPage();
      pdf.addImage(sliceData, 'PNG', margin, margin, usableWidth, sliceHeightMm);

      offsetY = cutBottomY;
      pageIndex += 1;
    }
  }

  return pdf;
}

export async function downloadElementAsPdf(
  element: HTMLElement,
  fileName: string
): Promise<void> {
  const safeName = fileName.replace(/[^a-zA-Z0-9._-]+/g, '-');
  const finalName = safeName.toLowerCase().endsWith('.pdf') ? safeName : `${safeName}.pdf`;
  const pdf = await buildPdfDocument(element, finalName.replace(/\.pdf$/i, ''));
  pdf.save(finalName);
}

export async function openElementPdfForPrint(
  element: HTMLElement,
  title: string,
  preOpenedTab?: Window | null
): Promise<boolean> {
  const pdf = await buildPdfDocument(element, title);
  pdf.autoPrint({ variant: 'non-conform' });
  const blob = pdf.output('blob');
  const blobUrl = URL.createObjectURL(blob);

  window.setTimeout(() => {
    URL.revokeObjectURL(blobUrl);
  }, 10 * 60 * 1000);

  if (preOpenedTab && !preOpenedTab.closed) {
    preOpenedTab.location.replace(blobUrl);
    try {
      preOpenedTab.focus();
    } catch {
      // ignore focus restrictions
    }
    return true;
  }

  try {
    const opened = window.open(blobUrl, '_blank');
    if (opened) {
      opened.focus();
      return true;
    }
  } catch {
    // ignore popup blockers
  }

  return false;
}
