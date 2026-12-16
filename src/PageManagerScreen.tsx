import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpDown,
  Camera,
  Check,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Copy,
  Crop,
  Edit2,
  FileDown,
  Image as ImageIcon,
  MoreVertical,
  Plus,
  RotateCw,
  Sparkles,
  Square,
  Trash2,
  Wand2,
  X
} from 'lucide-react';
import React, { useRef, useState } from 'react';
import { detectDocumentCorners, loadImage } from '../services/imageProcessing';
import { ScannedDocument, ScannedPage } from '../types/scanner';

interface PageManagerScreenProps {
  document: ScannedDocument;
  onUpdateDocument: (updated: ScannedDocument) => void;
  onOpenCrop: (pageIndex: number) => void;
  onOpenEnhance: (pageIndex: number) => void;
  onAddFromCamera: () => void;
  onAddFromGallery: (files: File[]) => void;
  onStartExport: () => void;
  onDeleteDocument?: (id: string) => void;
  onBack: () => void;
}

export const PageManagerScreen: React.FC<PageManagerScreenProps> = ({
  document,
  onUpdateDocument,
  onOpenCrop,
  onOpenEnhance,
  onAddFromCamera,
  onAddFromGallery,
  onStartExport,
  onDeleteDocument,
  onBack,
}) => {
  const [selectedPageIndex, setSelectedPageIndex] = useState<number | null>(null);
  const [isRenameModalOpen, setIsRenameModalOpen] = useState<boolean>(false);
  const [renameText, setRenameText] = useState<string>(document.title);
  const [deleteConfirmDoc, setDeleteConfirmDoc] = useState<boolean>(false);
  const [deleteSinglePageIndex, setDeleteSinglePageIndex] = useState<number | null>(null);

  // Bulk selection mode for multiple page deletion/actions
  const [isSelectionMode, setIsSelectionMode] = useState<boolean>(false);
  const [selectedPageIds, setSelectedPageIds] = useState<Set<string>>(new Set());
  const [isAutoCroppingAll, setIsAutoCroppingAll] = useState<boolean>(false);
  const [showSortMenu, setShowSortMenu] = useState<boolean>(false);

  const galleryInputRef = useRef<HTMLInputElement>(null);
  const pages = document.pages;

  // Natural filename sort (ascending: 1, 2, 3... 10)
  const handleSortFilenameAsc = () => {
    setShowSortMenu(false);
    const sorted = [...pages].sort((a, b) => {
      const nameA = a.originalFileName || a.id;
      const nameB = b.originalFileName || b.id;
      return nameA.localeCompare(nameB, undefined, { numeric: true, sensitivity: 'base' });
    });
    onUpdateDocument({
      ...document,
      pages: sorted,
      updatedAt: Date.now(),
    });
  };

  // Natural filename sort (descending: 10, 9, 8... 1)
  const handleSortFilenameDesc = () => {
    setShowSortMenu(false);
    const sorted = [...pages].sort((a, b) => {
      const nameA = a.originalFileName || a.id;
      const nameB = b.originalFileName || b.id;
      return nameB.localeCompare(nameA, undefined, { numeric: true, sensitivity: 'base' });
    });
    onUpdateDocument({
      ...document,
      pages: sorted,
      updatedAt: Date.now(),
    });
  };

  // Reverse current page sequence
  const handleReverseOrder = () => {
    setShowSortMenu(false);
    const reversed = [...pages].reverse();
    onUpdateDocument({
      ...document,
      pages: reversed,
      updatedAt: Date.now(),
    });
  };

  // Title save
  const handleSaveTitle = () => {
    setIsRenameModalOpen(false);
    if (renameText.trim()) {
      onUpdateDocument({
        ...document,
        title: renameText.trim(),
        updatedAt: Date.now(),
      });
    }
  };

  // Reorder page: move left/up
  const handleMovePage = (fromIndex: number, toIndex: number) => {
    if (toIndex < 0 || toIndex >= pages.length) return;
    const newPages = [...pages];
    const [moved] = newPages.splice(fromIndex, 1);
    newPages.splice(toIndex, 0, moved);

    onUpdateDocument({
      ...document,
      pages: newPages,
      updatedAt: Date.now(),
    });

    if (selectedPageIndex === fromIndex) {
      setSelectedPageIndex(toIndex);
    }
  };

  // Rotate single page
  const handleRotatePage = (index: number) => {
    const page = pages[index];
    const nextRot = ((page.rotation + 90) % 360) as 0 | 90 | 180 | 270;
    const newPages = [...pages];
    newPages[index] = { ...page, rotation: nextRot };

    onUpdateDocument({
      ...document,
      pages: newPages,
      updatedAt: Date.now(),
    });
  };

  // Rotate ALL pages
  const handleRotateAll = () => {
    const newPages = pages.map((p) => ({
      ...p,
      rotation: (((p.rotation + 90) % 360) as 0 | 90 | 180 | 270),
    }));

    onUpdateDocument({
      ...document,
      pages: newPages,
      updatedAt: Date.now(),
    });
  };

  // Auto Crop All Pages
  const handleAutoCropAll = async () => {
    try {
      setIsAutoCroppingAll(true);
      const updatedPages: ScannedPage[] = [];

      for (let i = 0; i < pages.length; i++) {
        const page = pages[i];
        const img = await loadImage(page.originalDataUrl);
        const autoCorners = detectDocumentCorners(img, page.width, page.height);

        updatedPages.push({
          ...page,
          corners: autoCorners,
        });

        // Yield to keep UI responsive
        if (i % 3 === 0) {
          await new Promise((resolve) => setTimeout(resolve, 0));
        }
      }

      onUpdateDocument({
        ...document,
        pages: updatedPages,
        updatedAt: Date.now(),
      });
    } finally {
      setIsAutoCroppingAll(false);
    }
  };

  // Single page delete
  const confirmDeleteSinglePage = () => {
    if (deleteSinglePageIndex === null) return;
    if (pages.length <= 1) {
      alert('Document must have at least one page.');
      setDeleteSinglePageIndex(null);
      return;
    }
    const newPages = pages.filter((_, i) => i !== deleteSinglePageIndex);
    onUpdateDocument({
      ...document,
      pages: newPages,
      updatedAt: Date.now(),
    });
    setDeleteSinglePageIndex(null);
    setSelectedPageIndex(null);
  };

  // Bulk selection toggle
  const togglePageSelection = (id: string) => {
    const next = new Set(selectedPageIds);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    setSelectedPageIds(next);
  };

  // Select all / Deselect all
  const handleSelectAll = () => {
    if (selectedPageIds.size === pages.length) {
      setSelectedPageIds(new Set());
    } else {
      setSelectedPageIds(new Set(pages.map((p) => p.id)));
    }
  };

  // Delete selected pages
  const handleDeleteSelected = () => {
    if (selectedPageIds.size === 0) return;
    if (selectedPageIds.size >= pages.length) {
      alert('Cannot delete all pages. Document must retain at least one page.');
      return;
    }
    if (!confirm(`Delete ${selectedPageIds.size} selected pages?`)) return;

    const newPages = pages.filter((p) => !selectedPageIds.has(p.id));
    onUpdateDocument({
      ...document,
      pages: newPages,
      updatedAt: Date.now(),
    });
    setSelectedPageIds(new Set());
    setIsSelectionMode(false);
  };

  // Duplicate page
  const handleDuplicatePage = (index: number) => {
    const pageToDup = pages[index];
    const duplicated: ScannedPage = {
      ...pageToDup,
      id: 'page_dup_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
    };
    const newPages = [...pages];
    newPages.splice(index + 1, 0, duplicated);

    onUpdateDocument({
      ...document,
      pages: newPages,
      updatedAt: Date.now(),
    });
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Top Bar */}
      <div className="sticky top-0 z-40 bg-slate-900/90 backdrop-blur-md border-b border-slate-800 pt-safe px-4 py-3 flex items-center justify-between gap-3">
        <button
          onClick={onBack}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-white"
          aria-label="Back"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>

        {/* Document Title with explicit Rename button */}
        <div className="flex-1 flex items-center gap-2 truncate">
          <div className="truncate">
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-semibold tracking-tight text-white truncate">
                {document.title}
              </span>
              <button
                onClick={() => {
                  setRenameText(document.title);
                  setIsRenameModalOpen(true);
                }}
                className="p-1 text-slate-400 hover:text-emerald-400 rounded hover:bg-slate-800 flex items-center gap-1 text-[11px]"
                title="Rename document"
              >
                <Edit2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Rename</span>
              </button>
            </div>
            <span className="text-xs text-slate-400 font-mono">
              {pages.length} {pages.length === 1 ? 'page' : 'pages'}
            </span>
          </div>
        </div>

        {/* Top Actions: Delete Document & Export */}
        <div className="flex items-center gap-2">
          {onDeleteDocument && (
            <button
              onClick={() => setDeleteConfirmDoc(true)}
              className="p-2 text-rose-400 hover:text-rose-300 rounded-xl hover:bg-rose-500/10"
              title="Delete Document"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}

          <button
            onClick={onStartExport}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white font-semibold text-xs flex items-center gap-1.5 active:scale-95 transition-transform shadow-lg shadow-emerald-500/25 shrink-0"
          >
            <FileDown className="w-4 h-4" />
            <span>Export PDF</span>
          </button>
        </div>
      </div>

      {/* Action Ribbon with Auto Crop All, Add Scan, Selection Mode */}
      <div className="px-4 py-2.5 bg-slate-900 border-b border-slate-800/80 flex items-center justify-between text-xs text-slate-300 flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <button
            onClick={onAddFromCamera}
            className="min-h-[40px] px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 font-medium flex items-center gap-1.5 text-emerald-400"
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Add Scan</span>
          </button>

          <button
            onClick={() => galleryInputRef.current?.click()}
            className="min-h-[40px] px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 font-medium flex items-center gap-1.5 text-slate-200"
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>Import</span>
          </button>
          <input
            ref={galleryInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files) onAddFromGallery(Array.from(e.target.files));
            }}
          />

          {/* Auto Crop All Button */}
          <button
            onClick={handleAutoCropAll}
            disabled={isAutoCroppingAll}
            className="min-h-[40px] px-3 py-1.5 rounded-lg bg-emerald-950/60 hover:bg-emerald-950 border border-emerald-800/50 text-emerald-300 font-medium flex items-center gap-1.5 transition-colors disabled:opacity-50"
            title="Auto detect and crop all pages in document"
          >
            <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
            <span>{isAutoCroppingAll ? 'Cropping...' : 'Auto Crop All'}</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          {/* Bulk Selection Toggle */}
          <button
            onClick={() => {
              setIsSelectionMode(!isSelectionMode);
              setSelectedPageIds(new Set());
            }}
            className={`min-h-[40px] px-2.5 py-1.5 rounded-lg flex items-center gap-1 border transition-colors ${
              isSelectionMode
                ? 'bg-emerald-500 text-white border-emerald-400'
                : 'text-slate-400 hover:text-white border-slate-700'
            }`}
          >
            <CheckSquare className="w-3.5 h-3.5" />
            <span>{isSelectionMode ? 'Cancel Selection' : 'Select'}</span>
          </button>

          <button
            onClick={handleRotateAll}
            className="min-h-[40px] px-2.5 py-1.5 rounded-lg text-slate-400 hover:text-white flex items-center gap-1"
            title="Rotate all pages by 90°"
          >
            <RotateCw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Rotate All</span>
          </button>

          {/* Page Sorting Menu */}
          <div className="relative">
            <button
              onClick={() => setShowSortMenu(!showSortMenu)}
              className="min-h-[40px] px-2.5 py-1.5 rounded-lg text-slate-400 hover:text-white flex items-center gap-1 border border-slate-700/60 hover:border-slate-600 transition-colors"
              title="Sort page sequence"
            >
              <ArrowUpDown className="w-3.5 h-3.5 text-emerald-400" />
              <span>Sort</span>
            </button>

            {showSortMenu && (
              <div className="absolute right-0 top-full mt-1 w-56 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl p-1.5 z-40 space-y-0.5 text-xs">
                <button
                  onClick={handleSortFilenameAsc}
                  className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-800 text-slate-200 flex items-center justify-between transition-colors"
                >
                  <span>By Name (1 → 9, A → Z)</span>
                </button>
                <button
                  onClick={handleSortFilenameDesc}
                  className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-800 text-slate-200 flex items-center justify-between transition-colors"
                >
                  <span>By Name (9 → 1, Z → A)</span>
                </button>
                <div className="border-t border-slate-800 my-1" />
                <button
                  onClick={handleReverseOrder}
                  className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-800 text-slate-200 flex items-center justify-between transition-colors"
                >
                  <span>Reverse Page Order</span>
                </button>
              </div>
            )}
          </div>

          <button
            onClick={() => onOpenEnhance(0)}
            className="min-h-[40px] px-2.5 py-1.5 rounded-lg text-slate-400 hover:text-white flex items-center gap-1"
            title="Enhance filters"
          >
            <Wand2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Filters</span>
          </button>
        </div>
      </div>

      {/* Bulk Selection Toolbar Banner (when active) */}
      {isSelectionMode && (
        <div className="bg-slate-850 border-b border-slate-700 px-4 py-2 flex items-center justify-between text-xs animate-in slide-in-from-top-1">
          <div className="flex items-center gap-3">
            <button
              onClick={handleSelectAll}
              className="text-emerald-400 hover:text-emerald-300 font-semibold"
            >
              {selectedPageIds.size === pages.length ? 'Deselect All' : 'Select All'}
            </button>
            <span className="text-slate-400">
              {selectedPageIds.size} of {pages.length} selected
            </span>
          </div>

          <button
            onClick={handleDeleteSelected}
            disabled={selectedPageIds.size === 0}
            className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-semibold flex items-center gap-1 disabled:opacity-30 disabled:pointer-events-none"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete Selected ({selectedPageIds.size})</span>
          </button>
        </div>
      )}

      {/* Pages Grid */}
      <div className="flex-1 p-4 max-w-7xl mx-auto w-full">
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3.5">
          {pages.map((page, idx) => {
            const isChecked = selectedPageIds.has(page.id);
            const isSelected = selectedPageIndex === idx;

            return (
              <div
                key={page.id}
                onClick={() => {
                  if (isSelectionMode) {
                    togglePageSelection(page.id);
                  } else {
                    setSelectedPageIndex(isSelected ? null : idx);
                  }
                }}
                className={`relative bg-slate-900 border rounded-2xl overflow-hidden cursor-pointer transition-all ${
                  isChecked
                    ? 'border-emerald-500 ring-2 ring-emerald-500/40 bg-emerald-950/20'
                    : isSelected
                    ? 'border-emerald-500 ring-2 ring-emerald-500/30 shadow-lg shadow-emerald-500/10'
                    : 'border-slate-800 hover:border-slate-700'
                }`}
              >
                {/* Page Number / Selection Checkbox */}
                <div className="absolute top-2 left-2 z-10">
                  {isSelectionMode ? (
                    <div
                      className={`w-6 h-6 rounded-md flex items-center justify-center ${
                        isChecked ? 'bg-emerald-500 text-white' : 'bg-black/70 text-slate-400 border border-slate-700'
                      }`}
                    >
                      {isChecked ? <Check className="w-4 h-4 stroke-[3]" /> : null}
                    </div>
                  ) : (
                    <div className="px-2 py-0.5 rounded-md bg-black/70 backdrop-blur-md text-[10px] font-mono font-bold text-white">
                      #{idx + 1}
                    </div>
                  )}
                </div>

                {/* Filter Label */}
                <div className="absolute top-2 right-2 z-10 px-1.5 py-0.5 rounded-md bg-emerald-500/80 backdrop-blur-md text-[9px] font-semibold text-white uppercase">
                  {page.filter === 'no_shadow'
                    ? 'No Shadow'
                    : page.filter === 'magic_pro'
                    ? 'Magic Pro'
                    : page.filter === 'magic_color'
                    ? 'Clear'
                    : page.filter === 'bw'
                    ? 'B&W'
                    : page.filter}
                </div>

                {/* Image Preview */}
                <div className="aspect-[3/4] bg-slate-950 flex items-center justify-center p-2 overflow-hidden">
                  <img
                    src={page.thumbnailUrl || page.originalDataUrl}
                    alt={`Page ${idx + 1}`}
                    className="max-h-full max-w-full object-contain rounded shadow transition-transform"
                    style={{ transform: `rotate(${page.rotation}deg)` }}
                    loading="lazy"
                  />
                </div>

                {/* Card Controls */}
                <div className="p-2 bg-slate-900/90 border-t border-slate-800/80 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-1">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenCrop(idx);
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
                      title="Crop page"
                    >
                      <Crop className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenEnhance(idx);
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
                      title="Enhance filter"
                    >
                      <Wand2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRotatePage(idx);
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
                      title="Rotate 90°"
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      disabled={idx === 0}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleMovePage(idx, idx - 1);
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 disabled:opacity-20"
                      title="Move backward"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      disabled={idx === pages.length - 1}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleMovePage(idx, idx + 1);
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 disabled:opacity-20"
                      title="Move forward"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                    {/* Delete Page Button with Prompt */}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeleteSinglePageIndex(idx);
                      }}
                      className="p-1.5 rounded-lg text-rose-400 hover:text-rose-300 hover:bg-rose-500/10"
                      title="Delete page"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Optional Original Filename Tag */}
                {page.originalFileName && (
                  <div className="px-2 py-0.5 text-[9px] text-slate-400 font-mono truncate bg-slate-950/90 border-t border-slate-800/80 text-center" title={page.originalFileName}>
                    {page.originalFileName}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Rename Document Dialog */}
      {isRenameModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Edit2 className="w-4 h-4 text-emerald-400" />
                Rename Document
              </h3>
              <button
                onClick={() => setIsRenameModalOpen(false)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-400">Document Name</label>
              <input
                type="text"
                value={renameText}
                onChange={(e) => setRenameText(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSaveTitle()}
                autoFocus
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                onClick={() => setIsRenameModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveTitle}
                className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white font-semibold text-xs shadow-md shadow-emerald-500/20 active:scale-95 transition-transform"
              >
                Save Name
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Page Confirmation Dialog */}
      {deleteSinglePageIndex !== null && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-sm w-full p-6 shadow-2xl space-y-4 text-center">
            <div className="w-12 h-12 rounded-full bg-rose-500/10 text-rose-400 mx-auto flex items-center justify-center">
              <AlertTriangle className="w-6 h-6" />
            </div>

            <div>
              <h3 className="text-base font-bold text-white">Delete Page {deleteSinglePageIndex + 1}?</h3>
              <p className="text-xs text-slate-400 mt-1">
                Are you sure you want to remove this page from the document?
              </p>
            </div>

            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                onClick={() => setDeleteSinglePageIndex(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                onClick={confirmDeleteSinglePage}
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-semibold text-xs shadow-md shadow-rose-600/20 active:scale-95 transition-transform"
              >
                Delete Page
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Entire Document Confirmation Dialog */}
      {deleteConfirmDoc && onDeleteDocument && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-sm w-full p-6 shadow-2xl space-y-4 text-center">
            <div className="w-12 h-12 rounded-full bg-rose-500/10 text-rose-400 mx-auto flex items-center justify-center">
              <AlertTriangle className="w-6 h-6" />
            </div>

            <div>
              <h3 className="text-base font-bold text-white">Delete Entire Document?</h3>
              <p className="text-xs text-slate-400 mt-1">
                Are you sure you want to delete <strong className="text-slate-200">"{document.title}"</strong> and all its {pages.length} pages?
              </p>
            </div>

            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                onClick={() => setDeleteConfirmDoc(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  setDeleteConfirmDoc(false);
                  onDeleteDocument(document.id);
                }}
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-semibold text-xs shadow-md shadow-rose-600/20 active:scale-95 transition-transform"
              >
                Delete Document
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Bottom Quick Action Bar on Mobile */}
      <div className="sticky bottom-0 z-30 bg-slate-900/95 backdrop-blur-md border-t border-slate-800 pb-safe p-3 flex items-center justify-between sm:hidden">
        <div className="text-xs text-slate-400 font-mono">
          {pages.length} {pages.length === 1 ? 'Page' : 'Pages'}
        </div>
        <button
          onClick={onStartExport}
          className="min-h-[44px] px-5 py-2.5 rounded-xl bg-emerald-500 text-white font-bold text-xs flex items-center gap-2 shadow-lg shadow-emerald-500/25"
        >
          <FileDown className="w-4 h-4" />
          <span>Export Optimized PDF</span>
        </button>
      </div>
    </div>
  );
};
