import * as pdfjsLib from 'pdfjs-dist';
import { CornerPoints, ScannedPage } from '../types/scanner';
import { getDefaultCorners } from './imageProcessing';

// Set up pdf.js worker URL for Vite
if (typeof window !== 'undefined' && pdfjsLib.GlobalWorkerOptions) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version || '4.10.38'}/pdf.worker.min.mjs`;
}

/**
 * Converts imported image files (JPEG, PNG, WebP) into ScannedPages.
 * Preserves strict file sequence using natural alphanumeric filename sorting
 * (e.g., page1, page2, page10) to avoid OS file picker random reordering.
 */
export async function importImagesAsPages(
  files: File[],
  onProgress?: (index: number, total: number) => void
): Promise<ScannedPage[]> {
  // Natural alphanumeric sort so page 1, 2, ... 10 are in logical order
  const sortedFiles = [...files].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' })
  );

  const pages: ScannedPage[] = [];

  for (let i = 0; i < sortedFiles.length; i++) {
    const file = sortedFiles[i];
    onProgress?.(i + 1, sortedFiles.length);

    const dataUrl = await readFileAsDataUrl(file);
    const { width, height } = await getImageDimensions(dataUrl);
    const corners = getDefaultCorners(width, height, 0.03);

    pages.push({
      id: 'page_img_' + Date.now() + '_' + i + '_' + Math.random().toString(36).substring(2, 6),
      originalDataUrl: dataUrl,
      thumbnailUrl: dataUrl,
      corners,
      rotation: 0,
      filter: 'magic_pro',
      brightness: 0,
      contrast: 5,
      width,
      height,
      originalSizeBytes: file.size,
      originalFileName: file.name,
    });
  }

  return pages;
}

/**
 * Renders pages of an uploaded PDF file into ScannedPages
 */
export async function importPdfAsPages(
  file: File,
  onProgress?: (pageNum: number, totalPages: number) => void
): Promise<ScannedPage[]> {
  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdfDoc = await loadingTask.promise;
  const numPages = pdfDoc.numPages;

  const pages: ScannedPage[] = [];

  for (let pageNum = 1; pageNum <= numPages; pageNum++) {
    onProgress?.(pageNum, numPages);

    const page = await pdfDoc.getPage(pageNum);
    // Render at crisp 2.0 scale
    const viewport = page.getViewport({ scale: 2.0 });

    const canvas = document.createElement('canvas');
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    const ctx = canvas.getContext('2d');

    if (ctx) {
      await page.render({
        canvasContext: ctx,
        viewport,
        canvas,
      }).promise;

      const dataUrl = canvas.toDataURL('image/jpeg', 0.90);
      const corners = getDefaultCorners(canvas.width, canvas.height, 0.01);

      pages.push({
        id: 'page_pdf_' + Date.now() + '_' + pageNum,
        originalDataUrl: dataUrl,
        thumbnailUrl: dataUrl,
        corners,
        rotation: 0,
        filter: 'original',
        brightness: 0,
        contrast: 0,
        width: canvas.width,
        height: canvas.height,
        originalSizeBytes: Math.round(file.size / numPages),
      });
    }
  }

  return pages;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function getImageDimensions(dataUrl: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth || img.width, height: img.naturalHeight || img.height });
    img.onerror = () => resolve({ width: 1200, height: 1600 });
    img.src = dataUrl;
  });
}
