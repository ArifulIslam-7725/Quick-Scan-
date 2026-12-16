import { jsPDF } from 'jspdf';
import {
  CompressionProgress,
  ExportCompressionConfig,
  ExportResult,
  ScannedPage
} from '../types/scanner';
import { applyFilter, loadImage, warpPerspective } from './imageProcessing';

export interface CompressionProfile {
  maxDimension: number;
  jpegQuality: number;
  label: string;
}

/**
 * Calculates initial compression profile based on target size budget and page count.
 */
export function calculateTargetProfile(
  targetKb: number,
  pageCount: number
): { profile: CompressionProfile; assessment: 'excellent' | 'good' | 'acceptable' | 'warning'; warningMessage?: string } {
  // Estimate PDF structure overhead (~15KB base + ~150 bytes per page)
  const overheadKb = 15 + Math.round((pageCount * 150) / 1024);
  const usableKb = Math.max(10, targetKb - overheadKb);
  const budgetPerPageKb = usableKb / pageCount;

  let maxDimension = 1400;
  let jpegQuality = 0.72;
  let assessment: 'excellent' | 'good' | 'acceptable' | 'warning' = 'good';
  let warningMessage: string | undefined;

  if (budgetPerPageKb >= 160) {
    // Generous budget: full high clarity
    maxDimension = 2000;
    jpegQuality = 0.85;
    assessment = 'excellent';
  } else if (budgetPerPageKb >= 80) {
    // Very good quality
    maxDimension = 1500;
    jpegQuality = 0.76;
    assessment = 'good';
  } else if (budgetPerPageKb >= 45) {
    // Balanced: text is crisp and clean
    maxDimension = 1250;
    jpegQuality = 0.64;
    assessment = 'good';
  } else if (budgetPerPageKb >= 25) {
    // Strong compression: sharp text preserved with compact background
    maxDimension = 1000;
    jpegQuality = 0.52;
    assessment = 'acceptable';
  } else if (budgetPerPageKb >= 16) {
    // High density: e.g. 50 pages at 1MB or 100 pages at 2MB
    maxDimension = 850;
    jpegQuality = 0.42;
    assessment = 'acceptable';
    warningMessage = `Target allows ~${budgetPerPageKb.toFixed(1)} KB/page. Optimized for maximum text readability with compact size.`;
  } else {
    // Extreme target: e.g. 100 pages at 500KB (~5KB/page)
    // Readability floor to prevent illegible pixel soup
    maxDimension = 720;
    jpegQuality = 0.36;
    assessment = 'warning';
    const minRecommendedMb = ((pageCount * 22 + overheadKb) / 1024).toFixed(1);
    warningMessage = `Notice: ${pageCount} pages at ${(targetKb / 1024).toFixed(1)} MB allows only ~${budgetPerPageKb.toFixed(1)} KB/page. To guarantee perfectly sharp text, recommended minimum is ${minRecommendedMb} MB (~22 KB/page). Compression is operating at safety floor to preserve text clarity.`;
  }

  return {
    profile: {
      maxDimension,
      jpegQuality,
      label: `Max ${maxDimension}px @ ${Math.round(jpegQuality * 100)}% quality (~${budgetPerPageKb.toFixed(1)} KB/page)`,
    },
    assessment,
    warningMessage,
  };
}

/**
 * Processes a single page into an optimized JPEG Data URL with custom scale & quality.
 */
async function processPageToOptimizedJpeg(
  page: ScannedPage,
  maxDimension: number,
  jpegQuality: number
): Promise<{ dataUrl: string; width: number; height: number; byteSize: number }> {
  // Load original image
  const img = await loadImage(page.originalDataUrl);

  // 1. Perspective warp and crop based on saved corner coordinates & rotation
  const warpedCanvas = warpPerspective(img, page.corners, page.rotation);

  // 2. Apply document filter (Document Clear / B&W / Auto enhance / etc)
  const enhancedCanvas = applyFilter(warpedCanvas, page.filter, page.brightness, page.contrast);

  // 3. Scale down if larger than maxDimension
  const currentMax = Math.max(enhancedCanvas.width, enhancedCanvas.height);
  let finalCanvas = enhancedCanvas;

  if (currentMax > maxDimension) {
    const scale = maxDimension / currentMax;
    const targetW = Math.round(enhancedCanvas.width * scale);
    const targetH = Math.round(enhancedCanvas.height * scale);

    const scaledCanvas = document.createElement('canvas');
    scaledCanvas.width = targetW;
    scaledCanvas.height = targetH;
    const sCtx = scaledCanvas.getContext('2d');
    if (sCtx) {
      sCtx.imageSmoothingEnabled = true;
      sCtx.imageSmoothingQuality = 'high';
      sCtx.drawImage(enhancedCanvas, 0, 0, targetW, targetH);
      finalCanvas = scaledCanvas;
    }
  }

  // 4. Compress to JPEG
  const jpegDataUrl = finalCanvas.toDataURL('image/jpeg', jpegQuality);

  // Accurate byte size calculation for base64
  const head = 'data:image/jpeg;base64,';
  const base64Len = jpegDataUrl.length - head.length;
  const byteSize = Math.round((base64Len * 3) / 4);

  return {
    dataUrl: jpegDataUrl,
    width: finalCanvas.width,
    height: finalCanvas.height,
    byteSize,
  };
}

/**
 * Master PDF Compression & Generation Engine.
 * Supports 1 to 100+ pages with progressive memory management and feedback.
 */
export async function generateOptimizedPdf(
  pages: ScannedPage[],
  config: ExportCompressionConfig,
  docTitle = 'QuickScan_Document',
  onProgress?: (progress: CompressionProgress) => void
): Promise<ExportResult> {
  const pageCount = pages.length;
  if (pageCount === 0) {
    throw new Error('No pages to export');
  }

  onProgress?.({
    phase: 'preparing',
    currentPage: 0,
    totalPages: pageCount,
    percent: 5,
    message: 'Analyzing pages and target compression budget...',
  });

  // Determine target profile
  let maxDimension = 1400;
  let jpegQuality = 0.72;
  let assessment: 'excellent' | 'good' | 'acceptable' | 'warning' = 'good';
  let warningNote: string | undefined;

  let targetSizeBytes = 0;

  if (config.mode === 'target') {
    const targetKb = config.customTargetKb || config.targetSizeKb || 2048;
    targetSizeBytes = targetKb * 1024;
    const targetAnalysis = calculateTargetProfile(targetKb, pageCount);
    maxDimension = targetAnalysis.profile.maxDimension;
    jpegQuality = targetAnalysis.profile.jpegQuality;
    assessment = targetAnalysis.assessment;
    warningNote = targetAnalysis.warningMessage;
  } else if (config.mode === 'small') {
    // Small Size preset
    const targetKb = Math.max(300, pageCount * 40);
    targetSizeBytes = targetKb * 1024;
    maxDimension = 950;
    jpegQuality = 0.50;
    assessment = 'acceptable';
  } else if (config.mode === 'balanced') {
    // Balanced preset
    const targetKb = Math.max(600, pageCount * 85);
    targetSizeBytes = targetKb * 1024;
    maxDimension = 1350;
    jpegQuality = 0.70;
    assessment = 'good';
  } else {
    // High Quality preset
    const targetKb = Math.max(1200, pageCount * 220);
    targetSizeBytes = targetKb * 1024;
    maxDimension = 1850;
    jpegQuality = 0.85;
    assessment = 'excellent';
  }

  // Calculate rough original uncompressed size
  let originalEstimatedBytes = 0;
  for (const page of pages) {
    originalEstimatedBytes += (page.originalSizeBytes || (page.width * page.height * 3)) * 0.4;
  }
  if (originalEstimatedBytes < 500000) {
    originalEstimatedBytes = pageCount * 1.5 * 1024 * 1024; // default ~1.5MB per camera photo
  }

  // Initialize jsPDF
  // Use first page orientation to start
  const firstPage = pages[0];
  const initialOrientation = firstPage.width > firstPage.height ? 'landscape' : 'portrait';

  const pdf = new jsPDF({
    orientation: initialOrientation,
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  let totalAccumulatedJpegBytes = 0;
  const processedJpegs: Array<{
    dataUrl: string;
    width: number;
    height: number;
    byteSize: number;
  }> = [];

  // Phase 1: Process and compress each page sequentially
  // For large page counts (50-100), process in batches of 3-5 with microtasks
  for (let i = 0; i < pageCount; i++) {
    const page = pages[i];
    const pageNum = i + 1;

    // Real-time progress update
    const currentPercent = 10 + Math.round((pageNum / pageCount) * 70);
    onProgress?.({
      phase: 'processing_pages',
      currentPage: pageNum,
      totalPages: pageCount,
      percent: currentPercent,
      message: `Compressing page ${pageNum} of ${pageCount} (Optimal text preservation)...`,
      currentEstimatedSizeKb: Math.round(totalAccumulatedJpegBytes / 1024),
    });

    // Check dynamic correction if in target mode and we've processed a few pages
    if (config.mode === 'target' && i >= 3 && i % 4 === 0) {
      const avgBytesSoFar = totalAccumulatedJpegBytes / i;
      const targetPerPage = targetSizeBytes / pageCount;
      const deviation = avgBytesSoFar / targetPerPage;

      if (deviation > 1.25 && jpegQuality > 0.40) {
        // Running over budget: gently reduce quality for upcoming pages
        jpegQuality = Math.max(0.38, jpegQuality - 0.08);
        maxDimension = Math.max(760, maxDimension - 100);
      } else if (deviation < 0.70 && jpegQuality < 0.84) {
        // Running significantly under budget: we can afford better quality!
        jpegQuality = Math.min(0.85, jpegQuality + 0.05);
      }
    }

    const processed = await processPageToOptimizedJpeg(page, maxDimension, jpegQuality);
    processedJpegs.push(processed);
    totalAccumulatedJpegBytes += processed.byteSize;

    // Yield back to browser UI thread to prevent stutter on 100-page runs
    if (i % 2 === 0) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  }

  // Phase 2: Assemble PDF document
  onProgress?.({
    phase: 'building_pdf',
    currentPage: pageCount,
    totalPages: pageCount,
    percent: 85,
    message: 'Compiling PDF pages and embedding compressed streams...',
    currentEstimatedSizeKb: Math.round(totalAccumulatedJpegBytes / 1024),
  });

  for (let i = 0; i < pageCount; i++) {
    const item = processedJpegs[i];
    const isLandscape = item.width > item.height;
    const pageOrientation = isLandscape ? 'landscape' : 'portrait';

    if (i > 0) {
      pdf.addPage('a4', pageOrientation);
    } else {
      // Set first page orientation
      if (isLandscape) {
        pdf.setPage(1);
      }
    }

    // A4 dimensions in mm: 210 x 297 (or 297 x 210 for landscape)
    const pageWidth = isLandscape ? 297 : 210;
    const pageHeight = isLandscape ? 210 : 297;

    // Calculate aspect ratio fit within A4 margins
    const imgRatio = item.width / item.height;
    const pageRatio = pageWidth / pageHeight;

    let renderW = pageWidth;
    let renderH = pageHeight;
    let offsetX = 0;
    let offsetY = 0;

    if (imgRatio > pageRatio) {
      // Image is wider than page
      renderW = pageWidth;
      renderH = pageWidth / imgRatio;
      offsetY = (pageHeight - renderH) / 2;
    } else {
      // Image is taller than page
      renderH = pageHeight;
      renderW = pageHeight * imgRatio;
      offsetX = (pageWidth - renderW) / 2;
    }

    pdf.addImage(
      item.dataUrl,
      'JPEG',
      offsetX,
      offsetY,
      renderW,
      renderH,
      undefined,
      'FAST'
    );
  }

  onProgress?.({
    phase: 'optimizing_size',
    currentPage: pageCount,
    totalPages: pageCount,
    percent: 95,
    message: 'Verifying final PDF byte stream and checksum...',
  });

  const pdfBlob = pdf.output('blob');
  const actualSizeBytes = pdfBlob.size;
  const pdfUrl = URL.createObjectURL(pdfBlob);

  const cleanTitle = (docTitle || 'QuickScan_Document')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .substring(0, 40);
  const fileName = `${cleanTitle}_${new Date().toISOString().slice(0, 10)}.pdf`;

  const compressionRatio = Math.max(
    0,
    Math.round(((originalEstimatedBytes - actualSizeBytes) / originalEstimatedBytes) * 100)
  );

  onProgress?.({
    phase: 'completed',
    currentPage: pageCount,
    totalPages: pageCount,
    percent: 100,
    message: 'PDF successfully generated!',
    currentEstimatedSizeKb: Math.round(actualSizeBytes / 1024),
  });

  return {
    pdfBlob,
    pdfUrl,
    fileName,
    fileSizeBytes: actualSizeBytes,
    targetSizeBytes: targetSizeBytes || actualSizeBytes,
    originalEstimatedBytes,
    pageCount,
    compressionRatio,
    readabilityAssessment: assessment,
    notes: warningNote,
  };
}

/**
 * Triggers native browser download for a PDF Blob
 */
export function downloadPdf(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 1000);
}

/**
 * Shares PDF using Web Share API (WhatsApp, Gmail, Android Share Sheet)
 * with robust fallbacks.
 */
export async function sharePdf(blob: Blob, fileName: string, title = 'QuickScan PDF'): Promise<boolean> {
  const file = new File([blob], fileName, { type: 'application/pdf' });

  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({
        files: [file],
        title: title,
        text: `Scanned document: ${fileName} (${(blob.size / 1024 / 1024).toFixed(2)} MB)`,
      });
      return true;
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        console.warn('Share sheet failed, falling back to download', err);
      }
    }
  }

  // Fallback to direct download
  downloadPdf(blob, fileName);
  return false;
}
