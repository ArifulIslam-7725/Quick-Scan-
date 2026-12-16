import { CornerPoints, ScannedDocument, ScannedPage } from '../types/scanner';
import { getDefaultCorners } from './imageProcessing';

const DB_NAME = 'QuickScanPDF_DB';
const DB_VERSION = 1;
const STORE_DOCUMENTS = 'documents';

/**
 * IndexedDB helper for high-capacity local document storage (100+ pages)
 */
function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_DOCUMENTS)) {
        db.createObjectStore(STORE_DOCUMENTS, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveDocument(doc: ScannedDocument): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_DOCUMENTS, 'readwrite');
    const store = tx.objectStore(STORE_DOCUMENTS);
    const req = store.put(doc);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function getDocument(id: string): Promise<ScannedDocument | null> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_DOCUMENTS, 'readonly');
    const store = tx.objectStore(STORE_DOCUMENTS);
    const req = store.get(id);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
}

export async function getAllDocuments(): Promise<ScannedDocument[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_DOCUMENTS, 'readonly');
    const store = tx.objectStore(STORE_DOCUMENTS);
    const req = store.getAll();
    req.onsuccess = () => {
      const docs: ScannedDocument[] = req.result || [];
      // Sort newest first
      docs.sort((a, b) => b.updatedAt - a.updatedAt);
      resolve(docs);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function deleteDocument(id: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_DOCUMENTS, 'readwrite');
    const store = tx.objectStore(STORE_DOCUMENTS);
    const req = store.delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

/**
 * Creates a sample document page with crisp realistic typography,
 * stamps, tables, and signatures on a canvas.
 */
export function createSyntheticSampleDocumentPage(pageIndex: number, totalPages = 3): {
  dataUrl: string;
  width: number;
  height: number;
  corners: CornerPoints;
} {
  const width = 1200;
  const height = 1680; // A4 aspect ~ 1 : 1.4
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return {
      dataUrl: '',
      width,
      height,
      corners: getDefaultCorners(width, height),
    };
  }

  // Slight off-white / parchment lighting to mimic mobile camera snapshot
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, width, height);

  // Subtle paper texture gradient
  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
  grad.addColorStop(0.5, 'rgba(241, 245, 249, 0.4)');
  grad.addColorStop(1, 'rgba(226, 232, 240, 0.6)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Document border & header
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 3;
  ctx.strokeRect(60, 60, width - 120, height - 120);

  // Header banner
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 36px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('GLOBAL VENTURES PARTNERSHIP AGREEMENT', 100, 140);

  ctx.fillStyle = '#475569';
  ctx.font = '500 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`CONFIDENTIAL DOCUMENT · SECTION ${pageIndex + 1} OF ${totalPages}`, 100, 180);
  ctx.fillText(`Doc Ref: GVP-2026-X88-${String(pageIndex + 1).padStart(3, '0')} · Date: March 2026`, 100, 215);

  // Divider line
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(100, 240);
  ctx.lineTo(width - 100, 240);
  ctx.stroke();

  // Legal/business clauses
  const clauses = [
    '1. SCOPE AND RECITALS OF COOPERATION',
    'Whereas Party A and Party B agree to standard commercial protocols for cloud processing, data security, and compliance under international commercial charters.',
    '2. ASSET ALLOCATION AND PERFORMANCE OBLIGATIONS',
    'All intellectual property created during the term shall belong exclusively to the designated joint entity, subject to verified milestones.',
    '3. AUDIT RIGHTS AND ESCROW PROVISIONS',
    'The independent auditors shall have unrestricted digital ledger access on a quarterly schedule, adhering to ISO-27001 standards.',
    '4. DISPUTE RESOLUTION AND ARBITRATION',
    'Any contested claim exceeding the threshold value shall be arbitrated under ICC rules in Zurich, Switzerland.',
  ];

  let currentY = 280;
  for (let i = 0; i < clauses.length; i++) {
    const text = clauses[i];
    if (text.startsWith('1.') || text.startsWith('2.') || text.startsWith('3.') || text.startsWith('4.')) {
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 24px "Plus Jakarta Sans", sans-serif';
      currentY += 15;
    } else {
      ctx.fillStyle = '#334155';
      ctx.font = '400 18px "Plus Jakarta Sans", sans-serif';
    }
    ctx.fillText(text, 100, currentY);
    currentY += 35;
  }

  // Draw a data table
  currentY += 20;
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(100, currentY, width - 200, 45);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('ITEM #', 120, currentY + 30);
  ctx.fillText('SERVICE COMPONENT', 240, currentY + 30);
  ctx.fillText('CYCLE RATE', 620, currentY + 30);
  ctx.fillText('Q1 BUDGET (USD)', 880, currentY + 30);

  const tableRows = [
    ['01', 'Cloud Storage & CDN Distribution', 'Monthly Recurring', '$14,800.00'],
    ['02', 'High-Speed Image Pipeline & Worker Threads', 'Per Core Unit', '$28,450.00'],
    ['03', 'End-to-End Cryptographic Verification', 'Annual Escrow', '$12,000.00'],
    ['04', 'Multi-Region High Availability Cluster', 'Dedicated Tier', '$35,200.00'],
  ];

  ctx.font = '400 17px "Plus Jakarta Sans", sans-serif';
  for (let r = 0; r < tableRows.length; r++) {
    const rowY = currentY + 45 + r * 40;
    ctx.fillStyle = r % 2 === 0 ? '#ffffff' : '#f8fafc';
    ctx.fillRect(100, rowY, width - 200, 40);

    ctx.fillStyle = '#1e293b';
    ctx.fillText(tableRows[r][0], 120, rowY + 26);
    ctx.fillText(tableRows[r][1], 240, rowY + 26);
    ctx.fillText(tableRows[r][2], 620, rowY + 26);
    ctx.fillText(tableRows[r][3], 880, rowY + 26);

    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.strokeRect(100, rowY, width - 200, 40);
  }

  currentY += 45 + tableRows.length * 40 + 40;

  // Add more realistic body text lines
  ctx.fillStyle = '#475569';
  ctx.font = '400 16px "Plus Jakarta Sans", sans-serif';
  for (let l = 0; l < 8; l++) {
    ctx.fillText(
      `Paragraph ${l + 1}: The signatories acknowledge that all schedules, exhibits, and attachments annexed hereto form an integral part of this contract. Section ${pageIndex + 1}.${l + 1} shall survive termination.`,
      100,
      currentY + l * 26
    );
  }

  // Realistic red official stamp (CamScanner filter will enhance this brilliantly)
  ctx.save();
  ctx.translate(width - 260, height - 260);
  ctx.rotate(-0.15);
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 4;
  ctx.strokeRect(-100, -50, 200, 100);
  ctx.fillStyle = '#dc2626';
  ctx.font = 'bold 22px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('VERIFIED & APPROVED', 0, -10);
  ctx.font = '16px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('OFFICIAL REGISTRY · 2026', 0, 15);
  ctx.fillText('PAGE AUTHENTICATED', 0, 35);
  ctx.restore();

  // Signature line
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(140, height - 160);
  ctx.lineTo(440, height - 160);
  ctx.stroke();

  ctx.fillStyle = '#64748b';
  ctx.font = '14px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Authorized Signatory: Dr. Marcus Vance, Managing Director', 140, height - 135);

  // Handwritten blue ink signature
  ctx.strokeStyle = '#1d4ed8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(160, height - 180);
  ctx.bezierCurveTo(200, height - 230, 240, height - 140, 280, height - 200);
  ctx.bezierCurveTo(310, height - 220, 340, height - 150, 390, height - 170);
  ctx.stroke();

  // Footer page number
  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 16px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`Page ${pageIndex + 1} of ${totalPages}`, width / 2, height - 70);

  const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
  const corners = getDefaultCorners(width, height, 0.04);

  return {
    dataUrl,
    width,
    height,
    corners,
  };
}

/**
 * Creates a ready-to-use sample multi-page document
 */
export async function createSampleDocument(pageCount = 3, title = 'Sample Consulting Contract'): Promise<ScannedDocument> {
  const pages: ScannedPage[] = [];

  for (let i = 0; i < pageCount; i++) {
    const sample = createSyntheticSampleDocumentPage(i, pageCount);
    pages.push({
      id: 'page_' + Math.random().toString(36).substring(2, 9),
      originalDataUrl: sample.dataUrl,
      thumbnailUrl: sample.dataUrl,
      corners: sample.corners,
      rotation: 0,
      filter: 'magic_pro', // Default to CamScanner Magic Color!
      brightness: 0,
      contrast: 5,
      width: sample.width,
      height: sample.height,
      originalSizeBytes: Math.round(sample.dataUrl.length * 0.75),
    });
  }

  const doc: ScannedDocument = {
    id: 'doc_' + Date.now(),
    title,
    pages,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    compressionSettings: {
      mode: 'target',
      targetSizeKb: 2048, // 2 MB target
    },
  };

  await saveDocument(doc);
  return doc;
}

/**
 * Generates an extensive multi-page document (e.g. 20, 50, or 100 pages)
 * to verify high-volume multi-page performance and target PDF size limits.
 */
export async function createLargeBenchmarkDocument(
  pageCount: number,
  title = `Stress Test Document (${pageCount} Pages)`
): Promise<ScannedDocument> {
  const pages: ScannedPage[] = [];

  // Generate unique pages
  for (let i = 0; i < pageCount; i++) {
    const sample = createSyntheticSampleDocumentPage(i, pageCount);
    pages.push({
      id: `benchmark_page_${i + 1}_${Date.now()}`,
      originalDataUrl: sample.dataUrl,
      thumbnailUrl: sample.dataUrl,
      corners: sample.corners,
      rotation: 0,
      filter: 'magic_pro',
      brightness: 0,
      contrast: 5,
      width: sample.width,
      height: sample.height,
      originalSizeBytes: Math.round(sample.dataUrl.length * 0.75),
    });
  }

  const defaultTargetKb = pageCount >= 80 ? 5120 : pageCount >= 40 ? 3072 : 2048;

  const doc: ScannedDocument = {
    id: 'doc_benchmark_' + Date.now(),
    title,
    pages,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    compressionSettings: {
      mode: 'target',
      targetSizeKb: defaultTargetKb,
    },
  };

  await saveDocument(doc);
  return doc;
}
