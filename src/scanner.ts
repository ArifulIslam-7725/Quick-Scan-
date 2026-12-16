export interface Point {
  x: number;
  y: number;
}

export interface CornerPoints {
  topLeft: Point;
  topRight: Point;
  bottomRight: Point;
  bottomLeft: Point;
}

export type FilterMode =
  | 'original'
  | 'no_shadow'
  | 'magic_pro'
  | 'magic_color'
  | 'bw'
  | 'grayscale'
  | 'auto_enhance'
  | 'color_boost';

export type CompressionPreset = 'small' | 'balanced' | 'high' | 'target';

export interface ScannedPage {
  id: string;
  originalDataUrl: string; // High-res source capture
  thumbnailUrl: string;    // Fast preview thumbnail
  corners: CornerPoints;
  rotation: 0 | 90 | 180 | 270;
  filter: FilterMode;
  brightness: number; // -50 to 50
  contrast: number;   // -50 to 50
  width: number;
  height: number;
  originalSizeBytes?: number;
  originalFileName?: string;
}

export interface ScannedDocument {
  id: string;
  title: string;
  pages: ScannedPage[];
  createdAt: number;
  updatedAt: number;
  compressionSettings: ExportCompressionConfig;
  lastExportedSize?: number;
}

export interface ExportCompressionConfig {
  mode: CompressionPreset;
  targetSizeKb: number; // Target in KB, e.g. 500, 1024, 2048, 3072, 5120
  customTargetKb?: number;
}

export interface CompressionProgress {
  phase: 'preparing' | 'processing_pages' | 'optimizing_size' | 'building_pdf' | 'completed';
  currentPage: number;
  totalPages: number;
  percent: number;
  message: string;
  currentEstimatedSizeKb?: number;
}

export interface ExportResult {
  pdfBlob: Blob;
  pdfUrl: string;
  fileName: string;
  fileSizeBytes: number;
  targetSizeBytes: number;
  originalEstimatedBytes: number;
  pageCount: number;
  compressionRatio: number;
  readabilityAssessment: 'excellent' | 'good' | 'acceptable' | 'warning';
  notes?: string;
}
