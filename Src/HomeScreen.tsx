import {
  AlertTriangle,
  Calendar,
  Camera,
  Check,
  ChevronRight,
  Clock,
  Copy,
  Edit2,
  FileDown,
  FilePlus,
  FileSpreadsheet,
  FileText,
  FileUp,
  FolderOpen,
  Image as ImageIcon,
  Layers,
  MoreVertical,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
  Zap
} from 'lucide-react';
import React, { useRef, useState } from 'react';
import { ScannedDocument } from '../types/scanner';
import { PWAInstallButton } from './PWAInstallButton';

interface HomeScreenProps {
  documents: ScannedDocument[];
  onOpenDocument: (doc: ScannedDocument) => void;
  onNewScan: () => void;
  onImportImages: (files: File[]) => void;
  onImportPdf: (file: File) => void;
  onLoadSample: (pagesCount: number) => void;
  onDeleteDocument: (id: string) => void;
  onDuplicateDocument: (doc: ScannedDocument) => void;
  onRenameDocument: (id: string, newTitle: string) => void;
  isLoading: boolean;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  documents,
  onOpenDocument,
  onNewScan,
  onImportImages,
  onImportPdf,
  onLoadSample,
  onDeleteDocument,
  onDuplicateDocument,
  onRenameDocument,
  isLoading,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [renameModalDoc, setRenameModalDoc] = useState<ScannedDocument | null>(null);
  const [renameInputValue, setRenameInputValue] = useState('');
  const [deleteConfirmDoc, setDeleteConfirmDoc] = useState<ScannedDocument | null>(null);

  const imagesInputRef = useRef<HTMLInputElement>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);
  const nativeCameraInputRef = useRef<HTMLInputElement>(null);

  // Filtered documents
  const filteredDocs = documents.filter((doc) =>
    doc.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const openRenameModal = (doc: ScannedDocument, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setRenameModalDoc(doc);
    setRenameInputValue(doc.title);
  };

  const handleSaveRename = () => {
    if (renameModalDoc && renameInputValue.trim()) {
      onRenameDocument(renameModalDoc.id, renameInputValue.trim());
    }
    setRenameModalDoc(null);
  };

  const openDeleteModal = (doc: ScannedDocument, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setDeleteConfirmDoc(doc);
  };

  const handleConfirmDelete = () => {
    if (deleteConfirmDoc) {
      onDeleteDocument(deleteConfirmDoc.id);
    }
    setDeleteConfirmDoc(null);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Top App Header */}
      <header className="sticky top-0 z-40 bg-slate-900/90 backdrop-blur-md border-b border-slate-800 pt-safe px-4 sm:px-6 py-3.5">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-400 flex items-center justify-center text-white shadow-md shadow-emerald-500/20">
              <Camera className="w-5 h-5" />
            </div>
            <div>
              <span className="text-base sm:text-lg font-bold tracking-tight text-white block">
                QuickScan PDF
              </span>
              <span className="text-[11px] text-emerald-400 font-medium flex items-center gap-1">
                <span>CamScanner Engine · Auto Crop & No-Shadow Filters</span>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <PWAInstallButton />
            <button
              onClick={() => onLoadSample(3)}
              className="hidden sm:flex min-h-[40px] px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 items-center gap-1.5 transition-colors border border-slate-700"
            >
              <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
              <span>Sample Doc</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-6xl mx-auto w-full p-4 sm:p-6 space-y-6">
        {/* Primary Action Hero Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          {/* Action 1: Scan Document & Phone Camera */}
          <div className="relative overflow-hidden bg-gradient-to-br from-emerald-600 to-teal-700 text-white p-5 rounded-3xl shadow-xl shadow-emerald-600/20 flex flex-col justify-between min-h-[140px]">
            <div className="flex items-start justify-between">
              <button
                onClick={onNewScan}
                className="w-12 h-12 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center text-white active:scale-95 transition-transform"
                title="Start Live Camera Scanner"
              >
                <Camera className="w-6 h-6 stroke-[2.2]" />
              </button>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => nativeCameraInputRef.current?.click()}
                  className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-white/25 hover:bg-white/35 text-white active:scale-95 transition-transform flex items-center gap-1 shadow-sm"
                  title="Open phone hardware camera"
                >
                  <Camera className="w-3 h-3" />
                  <span>Phone Camera</span>
                </button>
              </div>
            </div>
            <div>
              <button
                onClick={onNewScan}
                className="text-left w-full group"
              >
                <h2 className="text-lg font-bold tracking-tight group-hover:text-emerald-100 transition-colors">
                  Scan Document
                </h2>
                <p className="text-xs text-emerald-100 mt-0.5">
                  Auto edge detection, auto crop & Magic Pro filters
                </p>
              </button>
            </div>
          </div>
          <input
            ref={nativeCameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => {
              if (e.target.files) onImportImages(Array.from(e.target.files));
            }}
          />

          {/* Action 2: Import Images */}
          <button
            onClick={() => imagesInputRef.current?.click()}
            className="group bg-slate-900 hover:bg-slate-850 border border-slate-800 hover:border-slate-700 text-white p-5 rounded-3xl shadow-lg active:scale-[0.98] transition-all text-left flex flex-col justify-between min-h-[140px]"
          >
            <div className="flex items-start justify-between">
              <div className="w-12 h-12 rounded-2xl bg-slate-800 flex items-center justify-center text-emerald-400">
                <ImageIcon className="w-6 h-6" />
              </div>
              <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-slate-800 text-slate-400">
                Gallery
              </span>
            </div>
            <div>
              <h2 className="text-lg font-bold tracking-tight">Import Images</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Batch load photos from phone gallery
              </p>
            </div>
          </button>
          <input
            ref={imagesInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files) onImportImages(Array.from(e.target.files));
            }}
          />

          {/* Action 3: Import PDF */}
          <button
            onClick={() => pdfInputRef.current?.click()}
            className="group bg-slate-900 hover:bg-slate-850 border border-slate-800 hover:border-slate-700 text-white p-5 rounded-3xl shadow-lg active:scale-[0.98] transition-all text-left flex flex-col justify-between min-h-[140px]"
          >
            <div className="flex items-start justify-between">
              <div className="w-12 h-12 rounded-2xl bg-slate-800 flex items-center justify-center text-teal-400">
                <FileUp className="w-6 h-6" />
              </div>
              <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-slate-800 text-slate-400">
                Recompress
              </span>
            </div>
            <div>
              <h2 className="text-lg font-bold tracking-tight">Import PDF</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Ingest & optimize existing heavy PDFs
              </p>
            </div>
          </button>
          <input
            ref={pdfInputRef}
            type="file"
            accept="application/pdf"
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.[0]) onImportPdf(e.target.files[0]);
            }}
          />
        </div>

        {/* Quick Benchmark Strips for 50 to 100+ Page Stress Testing */}
        <div className="bg-slate-900/70 border border-slate-800/80 rounded-2xl p-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span className="text-xs font-bold text-white flex items-center gap-1.5">
                <Zap className="w-4 h-4 text-amber-400" />
                Stress Test High-Page Documents
              </span>
              <p className="text-xs text-slate-400 mt-0.5">
                Instantly load 50 or 100 pages to test intelligent target size compression without capturing 100 manual photos.
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => onLoadSample(50)}
                className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 border border-slate-700 active:scale-95 transition-transform"
              >
                Load 50 Pages (Target 2MB)
              </button>
              <button
                onClick={() => onLoadSample(100)}
                className="px-3 py-1.5 rounded-xl bg-emerald-950/60 hover:bg-emerald-950 border border-emerald-800/60 text-xs font-semibold text-emerald-300 active:scale-95 transition-transform"
              >
                Load 100 Pages (Target 5MB)
              </button>
            </div>
          </div>
        </div>

        {/* My Documents Section */}
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold tracking-tight text-white flex items-center gap-2">
                <FolderOpen className="w-4 h-4 text-emerald-400" />
                My Documents
              </h2>
              <span className="text-xs text-slate-400">
                {documents.length} {documents.length === 1 ? 'document' : 'documents'} saved locally in device IndexedDB
              </span>
            </div>

            {/* Search Input */}
            {documents.length > 0 && (
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search documents..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                />
              </div>
            )}
          </div>

          {/* Documents Grid / Empty State */}
          {filteredDocs.length === 0 ? (
            <div className="bg-slate-900/50 border border-dashed border-slate-800 rounded-3xl p-10 text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-slate-800/80 text-slate-400 mx-auto flex items-center justify-center">
                <FileText className="w-7 h-7" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-white">No documents found</h3>
                <p className="text-xs text-slate-400 max-w-sm mx-auto mt-1">
                  Start by scanning a physical document with your camera or importing photos from your gallery.
                </p>
              </div>
              <div className="pt-2 flex justify-center gap-3">
                <button
                  onClick={onNewScan}
                  className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white font-semibold text-xs flex items-center gap-1.5 shadow-lg shadow-emerald-500/20"
                >
                  <Camera className="w-4 h-4" />
                  <span>Scan Now</span>
                </button>
                <button
                  onClick={() => onLoadSample(3)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs"
                >
                  Load Sample Document
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredDocs.map((doc) => {
                const firstPage = doc.pages[0];
                const dateStr = new Date(doc.updatedAt).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                });

                return (
                  <div
                    key={doc.id}
                    onClick={() => onOpenDocument(doc)}
                    className="group bg-slate-900 hover:bg-slate-850 border border-slate-800 hover:border-slate-700 rounded-2xl overflow-hidden cursor-pointer transition-all shadow-md hover:shadow-xl flex flex-col"
                  >
                    <div className="p-4 flex items-center gap-3.5 flex-1">
                      {/* Document First Page Thumbnail */}
                      <div className="w-16 h-20 bg-slate-950 rounded-xl overflow-hidden border border-slate-800 flex items-center justify-center shrink-0">
                        {firstPage?.thumbnailUrl ? (
                          <img
                            src={firstPage.thumbnailUrl}
                            alt={doc.title}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <FileText className="w-6 h-6 text-slate-600" />
                        )}
                      </div>

                      {/* Document Metadata */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-1">
                          <h3 className="text-sm font-bold text-white truncate group-hover:text-emerald-400 transition-colors">
                            {doc.title}
                          </h3>
                        </div>
                        <div className="flex items-center gap-2 text-xs text-slate-400 mt-1">
                          <span className="font-mono text-emerald-400 font-medium">
                            {doc.pages.length} {doc.pages.length === 1 ? 'page' : 'pages'}
                          </span>
                          <span>·</span>
                          <span className="truncate">{dateStr}</span>
                        </div>
                        <div className="text-[11px] text-slate-500 mt-1">
                          Target: {((doc.compressionSettings?.targetSizeKb || 2048) / 1024).toFixed(1)} MB
                        </div>
                      </div>

                      <ChevronRight className="w-5 h-5 text-slate-600 group-hover:text-slate-300 transition-colors" />
                    </div>

                    {/* Quick Document Actions Bar with explicit Rename and Delete buttons */}
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="px-4 py-2 bg-slate-950/60 border-t border-slate-800/80 flex items-center justify-between text-xs"
                    >
                      <button
                        onClick={() => onOpenDocument(doc)}
                        className="text-emerald-400 hover:text-emerald-300 font-semibold"
                      >
                        Edit Pages
                      </button>

                      <div className="flex items-center gap-1.5 text-slate-400">
                        {/* Rename Button */}
                        <button
                          onClick={(e) => openRenameModal(doc, e)}
                          className="px-2 py-1 rounded-lg hover:text-white hover:bg-slate-800 flex items-center gap-1 text-[11px] font-medium"
                          title="Rename document"
                        >
                          <Edit2 className="w-3.5 h-3.5 text-slate-400" />
                          <span>Rename</span>
                        </button>

                        {/* Duplicate Button */}
                        <button
                          onClick={() => onDuplicateDocument(doc)}
                          className="p-1.5 rounded-lg hover:text-white hover:bg-slate-800"
                          title="Duplicate document"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>

                        {/* Delete Button */}
                        <button
                          onClick={(e) => openDeleteModal(doc, e)}
                          className="px-2 py-1 rounded-lg text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 flex items-center gap-1 text-[11px] font-medium"
                          title="Delete document"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>

      {/* Rename Document Modal */}
      {renameModalDoc && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Edit2 className="w-4 h-4 text-emerald-400" />
                Rename Document
              </h3>
              <button
                onClick={() => setRenameModalDoc(null)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-400">Document Title</label>
              <input
                type="text"
                value={renameInputValue}
                onChange={(e) => setRenameInputValue(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSaveRename()}
                autoFocus
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
                placeholder="Enter document name..."
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                onClick={() => setRenameModalDoc(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveRename}
                className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white font-semibold text-xs shadow-md shadow-emerald-500/20 active:scale-95 transition-transform"
              >
                Save Name
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Document Confirmation Modal */}
      {deleteConfirmDoc && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-sm w-full p-6 shadow-2xl space-y-4 text-center">
            <div className="w-12 h-12 rounded-full bg-rose-500/10 text-rose-400 mx-auto flex items-center justify-center">
              <AlertTriangle className="w-6 h-6" />
            </div>

            <div>
              <h3 className="text-base font-bold text-white">Delete Document?</h3>
              <p className="text-xs text-slate-400 mt-1">
                Are you sure you want to delete <strong className="text-slate-200">"{deleteConfirmDoc.title}"</strong> ({deleteConfirmDoc.pages.length} pages)? This action cannot be undone.
              </p>
            </div>

            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                onClick={() => setDeleteConfirmDoc(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmDelete}
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-semibold text-xs shadow-md shadow-rose-600/20 active:scale-95 transition-transform flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Shutter Action Button for Thumb Reach on Mobile */}
      <div className="sticky bottom-0 z-30 sm:hidden p-4 bg-gradient-to-t from-slate-950 via-slate-950/90 to-transparent flex justify-center">
        <button
          onClick={onNewScan}
          className="w-full max-w-sm h-13 rounded-2xl bg-emerald-500 active:bg-emerald-400 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-xl shadow-emerald-500/25 active:scale-[0.98] transition-transform"
        >
          <Camera className="w-5 h-5" />
          <span>Start Document Scan</span>
        </button>
      </div>
    </div>
  );
};
