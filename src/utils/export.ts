import { jsPDF } from 'jspdf';
import type { MetadataAnalysis } from '../types';

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function downloadBase64File(base64: string, filename: string, mimeType = 'application/octet-stream') {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  downloadBlob(new Blob([bytes], { type: mimeType }), filename);
}

export function exportJsonReport(data: MetadataAnalysis) {
  const json = JSON.stringify(data, null, 4);
  downloadBlob(new Blob([json], { type: 'application/json;charset=utf-8' }), 'report.json');
}

export function exportCsvReport(data: MetadataAnalysis) {
  const rows: Array<[string, string]> = [];

  function flatten(prefix: string, obj: unknown) {
    if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
      for (const [key, value] of Object.entries(obj)) {
        flatten(prefix ? `${prefix}.${key}` : key, value);
      }
    } else {
      const val = Array.isArray(obj) ? obj.join('; ') : String(obj ?? '');
      rows.push([prefix, val]);
    }
  }

  flatten('', data);

  const escapeCsv = (s: string) => `"${s.replaceAll('"', '""')}"`;
  const csv = [
    'Field,Value',
    ...rows.map(([k, v]) => `${escapeCsv(k)},${escapeCsv(v)}`),
  ].join('\n');

  downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), 'report.csv');
}

export function exportPdfReport(data: MetadataAnalysis) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  let y = 50;
  const pageHeight = doc.internal.pageSize.getHeight();

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('ImageShield Pro Report', 40, y);
  y += 28;

  doc.setFontSize(10);

  function addLines(prefix: string, obj: unknown) {
    if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
      for (const [k, v] of Object.entries(obj)) {
        addLines(prefix ? `${prefix}.${k}` : k, v);
      }
    } else {
      const val = Array.isArray(obj) ? obj.join(', ') : String(obj ?? '');
      const line = `${prefix} : ${val}`;
      const wrapped = doc.splitTextToSize(line, 515) as string[];
      for (const w of wrapped) {
        if (y > pageHeight - 45) {
          doc.addPage();
          y = 45;
        }
        doc.setFont('helvetica', 'normal');
        doc.text(w, 40, y);
        y += 14;
      }
    }
  }

  addLines('', data);
  doc.save('report.pdf');
}

export async function sanitizeImageViaCanvas(file: File): Promise<{ blob: Blob; filename: string }> {
  const imgUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to decode image for sanitization.'));
      el.src = imgUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas context unavailable.');
    ctx.drawImage(img, 0, 0);

    const ext = file.name.includes('.') ? file.name.slice(file.name.lastIndexOf('.')).toLowerCase() : '.png';
    const baseName = file.name.includes('.') ? file.name.slice(0, file.name.lastIndexOf('.')) : file.name;
    const outputMime = ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg' : ext === '.webp' ? 'image/webp' : 'image/png';
    const outputExt = outputMime === 'image/jpeg' ? '.jpg' : outputMime === 'image/webp' ? '.webp' : '.png';

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Failed to export clean image.'))),
        outputMime,
        0.95
      );
    });

    return { blob, filename: `${baseName}_clean${outputExt}` };
  } finally {
    URL.revokeObjectURL(imgUrl);
  }
}
