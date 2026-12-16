import {
  Check,
  ChevronLeft,
  ChevronRight,
  Contrast,
  FileCheck,
  Palette,
  Sliders,
  Sun,
  Wand2,
  X
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { applyFilter, loadImage, warpPerspective } from '../services/imageProcessing';
import { FilterMode, ScannedPage } from '../types/scanner';

interface EnhanceScreenProps {
  pages: ScannedPage[];
  initialPageIndex?: number;
  onSave: (updatedPages: ScannedPage[]) => void;
  onCancel: () => void;
}

const FILTERS: { id: FilterMode; label: string; desc: string }[] = [
  { id: 'no_shadow', label: 'No Shadow', desc: 'Eliminates hand, phone & lighting shadows' },
  { id: 'magic_pro', label: 'Magic Pro', desc: 'Whitened paper, razor-sharp text & vivid ink' },
  { id: 'original', label: 'Original', desc: 'Untouched raw scan without processing' },
  { id: 'magic_color', label: 'Document Clear', desc: 'Clean white background with preserved color' },
  { id: 'bw', label: 'Black & White', desc: 'High-contrast binary threshold for clean docs' },
  { id: 'grayscale', label: 'Grayscale', desc: 'Even gray shades with sharpened text' },
  { id: 'color_boost', label: 'Color Boost', desc: 'Vivid saturation for diagrams & logos' },
];

export const EnhanceScreen: React.FC<EnhanceScreenProps> = ({
  pages,
  initialPageIndex = 0,
  onSave,
  onCancel,
}) => {
  const [currentPageIndex, setCurrentPageIndex] = useState(initialPageIndex);
  const [pagesState, setPagesState] = useState<ScannedPage[]>(pages);

  const currentPage = pagesState[currentPageIndex];

  const [currentFilter, setCurrentFilter] = useState<FilterMode>(currentPage.filter || 'magic_color');
  const [brightness, setBrightness] = useState<number>(currentPage.brightness || 0);
  const [contrast, setContrast] = useState<number>(currentPage.contrast || 0);
  const [showSliders, setShowSliders] = useState<boolean>(false);
  const [applyToAll, setApplyToAll] = useState<boolean>(false);

  const [previewDataUrl, setPreviewDataUrl] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState<boolean>(false);

  // Sync state when page changes
  useEffect(() => {
    setCurrentFilter(currentPage.filter || 'magic_color');
    setBrightness(currentPage.brightness || 0);
    setContrast(currentPage.contrast || 0);
  }, [currentPageIndex]);

  // Re-render processed canvas whenever filter or sliders change
  const renderTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    if (renderTimeoutRef.current) {
      window.clearTimeout(renderTimeoutRef.current);
    }

    renderTimeoutRef.current = window.setTimeout(async () => {
      try {
        setIsProcessing(true);
        const img = await loadImage(currentPage.originalDataUrl);
        const warped = warpPerspective(img, currentPage.corners, currentPage.rotation);
        const filtered = applyFilter(warped, currentFilter, brightness, contrast);
        setPreviewDataUrl(filtered.toDataURL('image/jpeg', 0.85));
      } catch (err) {
        console.warn('Enhance preview error:', err);
      } finally {
        setIsProcessing(false);
      }
    }, 60);

    return () => {
      if (renderTimeoutRef.current) {
        window.clearTimeout(renderTimeoutRef.current);
      }
    };
  }, [currentPage, currentFilter, brightness, contrast]);

  // Save changes
  const saveState = () => {
    let updated = [...pagesState];
    if (applyToAll) {
      updated = updated.map((p) => ({
        ...p,
        filter: currentFilter,
        brightness,
        contrast,
      }));
    } else {
      updated[currentPageIndex] = {
        ...currentPage,
        filter: currentFilter,
        brightness,
        contrast,
      };
    }
    setPagesState(updated);
    return updated;
  };

  const handleDone = () => {
    const finalPages = saveState();
    onSave(finalPages);
  };

  const handleNext = () => {
    saveState();
    if (currentPageIndex < pagesState.length - 1) {
      setCurrentPageIndex((prev) => prev + 1);
    }
  };

  const handlePrev = () => {
    saveState();
    if (currentPageIndex > 0) {
      setCurrentPageIndex((prev) => prev - 1);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950 text-slate-100 flex flex-col select-none overflow-hidden">
      {/* Top Bar */}
      <div className="pt-safe px-4 py-3 flex items-center justify-between border-b border-slate-800 bg-slate-900/80 backdrop-blur-md">
        <button
          onClick={onCancel}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-white"
          aria-label="Cancel"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold tracking-tight">Enhance Document</span>
          {pagesState.length > 1 && (
            <span className="text-xs font-mono text-slate-400">
              ({currentPageIndex + 1}/{pagesState.length})
            </span>
          )}
        </div>

        <button
          onClick={handleDone}
          className="min-h-[44px] px-4 py-1.5 rounded-xl bg-emerald-500 text-white font-semibold text-xs flex items-center gap-1 active:scale-95 transition-transform shadow-md shadow-emerald-500/20"
        >
          <Check className="w-4 h-4 stroke-[3]" />
          <span>Apply</span>
        </button>
      </div>

      {/* Main Preview Area */}
      <div className="relative flex-1 w-full bg-slate-950 flex items-center justify-center p-4 overflow-hidden">
        {previewDataUrl ? (
          <img
            src={previewDataUrl}
            alt="Enhanced preview"
            className="max-h-full max-w-full object-contain rounded shadow-2xl transition-opacity duration-150"
            style={{ opacity: isProcessing ? 0.8 : 1 }}
          />
        ) : (
          <div className="flex flex-col items-center justify-center text-slate-500 gap-2">
            <Wand2 className="w-8 h-8 animate-spin text-emerald-400" />
            <span className="text-xs font-medium">Applying filter...</span>
          </div>
        )}

        {/* Sliders Drawer Toggle */}
        <button
          onClick={() => setShowSliders(!showSliders)}
          className={`absolute bottom-3 right-3 min-h-[44px] px-3 py-2 rounded-xl backdrop-blur-md text-xs font-medium flex items-center gap-1.5 border transition-colors ${
            showSliders
              ? 'bg-emerald-500 text-white border-emerald-400'
              : 'bg-slate-900/90 text-slate-300 border-slate-700'
          }`}
        >
          <Sliders className="w-4 h-4" />
          <span>Fine Tune</span>
        </button>
      </div>

      {/* Optional Fine-Tuning Drawer */}
      {showSliders && (
        <div className="bg-slate-900 border-t border-slate-800 px-5 py-3 space-y-3 animate-in slide-in-from-bottom-2">
          <div className="flex items-center gap-3">
            <Sun className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="text-xs font-medium text-slate-300 w-20">Brightness</span>
            <input
              type="range"
              min="-40"
              max="40"
              value={brightness}
              onChange={(e) => setBrightness(Number(e.target.value))}
              className="flex-1 accent-emerald-500 h-1.5 bg-slate-700 rounded-lg cursor-pointer"
            />
            <span className="text-xs font-mono text-slate-400 w-8 text-right">{brightness}</span>
          </div>

          <div className="flex items-center gap-3">
            <Contrast className="w-4 h-4 text-sky-400 shrink-0" />
            <span className="text-xs font-medium text-slate-300 w-20">Contrast</span>
            <input
              type="range"
              min="-40"
              max="40"
              value={contrast}
              onChange={(e) => setContrast(Number(e.target.value))}
              className="flex-1 accent-emerald-500 h-1.5 bg-slate-700 rounded-lg cursor-pointer"
            />
            <span className="text-xs font-mono text-slate-400 w-8 text-right">{contrast}</span>
          </div>
        </div>
      )}

      {/* Filter Selection Horizontal Bar */}
      <div className="bg-slate-900/95 border-t border-slate-800 p-3">
        <div className="flex items-center justify-between mb-2 px-1">
          <span className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
            Select Enhancement
          </span>

          {pagesState.length > 1 && (
            <label className="flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={applyToAll}
                onChange={(e) => setApplyToAll(e.target.checked)}
                className="rounded accent-emerald-500 w-3.5 h-3.5"
              />
              <span>Apply to all {pagesState.length} pages</span>
            </label>
          )}
        </div>

        {/* Scrollable horizontal list of filter chips */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          {FILTERS.map((f) => {
            const isActive = currentFilter === f.id;
            return (
              <button
                key={f.id}
                onClick={() => setCurrentFilter(f.id)}
                className={`min-h-[44px] px-3.5 py-2 rounded-xl text-left flex flex-col justify-center shrink-0 border transition-all ${
                  isActive
                    ? 'bg-emerald-500/20 border-emerald-500 text-white shadow-sm'
                    : 'bg-slate-800/80 border-slate-700/60 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <span className={`text-xs font-semibold ${isActive ? 'text-emerald-400' : 'text-slate-200'}`}>
                    {f.label}
                  </span>
                  {isActive && <Check className="w-3.5 h-3.5 text-emerald-400" />}
                </div>
                <span className="text-[10px] text-slate-400 truncate max-w-[140px] mt-0.5">
                  {f.desc}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Multi-page Navigation Stepper */}
      {pagesState.length > 1 && (
        <div className="bg-slate-950 pb-safe px-4 py-2 flex items-center justify-between border-t border-slate-900">
          <button
            onClick={handlePrev}
            disabled={currentPageIndex === 0}
            className="min-h-[44px] px-3 py-1.5 rounded-lg flex items-center gap-1 text-xs font-medium text-slate-400 disabled:opacity-30 disabled:pointer-events-none"
          >
            <ChevronLeft className="w-4 h-4" />
            Previous
          </button>

          <span className="text-xs font-mono text-slate-400">
            Page {currentPageIndex + 1} of {pagesState.length}
          </span>

          <button
            onClick={handleNext}
            disabled={currentPageIndex === pagesState.length - 1}
            className="min-h-[44px] px-3 py-1.5 rounded-lg flex items-center gap-1 text-xs font-medium text-slate-400 disabled:opacity-30 disabled:pointer-events-none"
          >
            Next
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};
