import type { MathsUnitPhoto } from '../types/portal';

interface PreparedPdfPage {
  jpegBytes: Uint8Array;
  pixelWidth: number;
  pixelHeight: number;
  pageWidthPt: number;
  pageHeightPt: number;
}

function concatUint8Arrays(parts: Uint8Array[]): Uint8Array {
  const totalLength = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(totalLength);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

async function photoToJpegBytes(imageDataUrl: string): Promise<PreparedPdfPage> {
  return new Promise<PreparedPdfPage>((resolve, reject) => {
    const img = new Image();
    img.onload = async () => {
      const w = img.naturalWidth || 1200;
      const h = img.naturalHeight || 1600;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas context unavailable.'));
        return;
      }

      // Solid white backing so transparent PNGs look like crisp white PDF pages
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);

      canvas.toBlob(
        async (blob) => {
          if (!blob) {
            reject(new Error('Failed to encode page image.'));
            return;
          }
          const buf = await blob.arrayBuffer();
          const jpegBytes = new Uint8Array(buf);
          // Match A4 standard width (595.28 pt) and scale height proportionally to exact photo aspect ratio
          const pageWidthPt = w >= h ? 841.89 : 595.28;
          const pageHeightPt = Number(((pageWidthPt * h) / w).toFixed(2));
          resolve({
            jpegBytes,
            pixelWidth: w,
            pixelHeight: h,
            pageWidthPt,
            pageHeightPt,
          });
        },
        'image/jpeg',
        0.9
      );
    };
    img.onerror = () => reject(new Error('Could not load chapter photo for PDF export.'));
    img.src = imageDataUrl;
  });
}

export async function generatePdfBlobFromPhotos(photos: MathsUnitPhoto[]): Promise<Blob> {
  if (photos.length === 0) {
    throw new Error('No photos available to export as PDF.');
  }

  const encoder = new TextEncoder();
  const pages: PreparedPdfPage[] = [];
  for (const photo of photos) {
    pages.push(await photoToJpegBytes(photo.imageData));
  }

  const objects: Uint8Array[] = [];
  const offsets: number[] = [];

  const headerBytes = encoder.encode('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');

  // Object 1: Catalog, Object 2: Pages root
  const pageObjNumbers: number[] = [];
  for (let i = 0; i < pages.length; i++) {
    pageObjNumbers.push(3 + i * 3);
  }

  const catalogStr = `1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n`;
  const pagesKidsStr = pageObjNumbers.map((n) => `${n} 0 R`).join(' ');
  const pagesStr = `2 0 obj\n<< /Type /Pages /Kids [${pagesKidsStr}] /Count ${pages.length} >>\nendobj\n`;

  objects.push(encoder.encode(catalogStr));
  objects.push(encoder.encode(pagesStr));

  for (let i = 0; i < pages.length; i++) {
    const p = pages[i];
    const pageObjNum = 3 + i * 3;
    const contentObjNum = pageObjNum + 1;
    const imageObjNum = pageObjNum + 2;

    const wStr = p.pageWidthPt.toFixed(2);
    const hStr = p.pageHeightPt.toFixed(2);

    const pageObj = encoder.encode(
      `${pageObjNum} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${wStr} ${hStr}] /Resources << /XObject << /Im0 ${imageObjNum} 0 R >> >> /Contents ${contentObjNum} 0 R >>\nendobj\n`
    );

    const streamCmd = `q\n${wStr} 0 0 ${hStr} 0 0 cm\n/Im0 Do\nQ\n`;
    const contentObj = encoder.encode(
      `${contentObjNum} 0 obj\n<< /Length ${streamCmd.length} >>\nstream\n${streamCmd}endstream\nendobj\n`
    );

    const imgHeader = encoder.encode(
      `${imageObjNum} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${p.pixelWidth} /Height ${p.pixelHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpegBytes.length} >>\nstream\n`
    );
    const imgFooter = encoder.encode(`\nendstream\nendobj\n`);
    const imageObj = concatUint8Arrays([imgHeader, p.jpegBytes, imgFooter]);

    objects.push(pageObj, contentObj, imageObj);
  }

  const parts: Uint8Array[] = [headerBytes];
  let cursor = headerBytes.length;

  for (const objBytes of objects) {
    offsets.push(cursor);
    parts.push(objBytes);
    cursor += objBytes.length;
  }

  const xrefStart = cursor;
  const totalObjs = objects.length + 1;
  let xrefStr = `xref\n0 ${totalObjs}\n0000000000 65535 f \n`;
  for (const offset of offsets) {
    xrefStr += `${String(offset).padStart(10, '0')} 00000 n \n`;
  }
  const trailerStr = `trailer\n<< /Size ${totalObjs} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;
  parts.push(encoder.encode(xrefStr + trailerStr));

  const pdfBytes = concatUint8Arrays(parts);
  const exactBuffer = pdfBytes.buffer.slice(
    pdfBytes.byteOffset,
    pdfBytes.byteOffset + pdfBytes.byteLength
  ) as ArrayBuffer;
  return new Blob([exactBuffer], { type: 'application/pdf' });
}

export async function downloadChapterPhotosAsPdf(
  photos: MathsUnitPhoto[],
  filenameBase: string
): Promise<void> {
  const blob = await generatePdfBlobFromPhotos(photos);
  const url = URL.createObjectURL(blob);
  const cleanName =
    filenameBase
      .trim()
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'Maths_Chapter';

  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${cleanName}.pdf`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}
