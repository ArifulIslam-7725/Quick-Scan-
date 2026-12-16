import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  FileDown,
  Info,
  Layers,
  Loader2,
  Sliders,
  Sparkles,
  X
} from 'lucide-react';
import React, { useState } from 'react';
import { calculateTargetProfile, generateOptimizedPdf } from '../services/pdfCompression';
import {
  CompressionPreset,
  CompressionProgress,
  ExportCompressionConfig,
  ExportResult,
  ScannedDocument
} from '../types/scanner';

interface ExportModalProps {
  document: ScannedDocument;
  isOpen: boolean;
  onClose: () => void;
  onExportSuccess: (result: ExportResult) => void;
}

const PRESET_SIZES = [
  { label: '500 KB', kb: 500 },
  { label: '1 MB', kb: 1024 },
  { label: '2 MB', kb: 2048 },
  { label: '3 MB', kb: 3072 },
  { label: '5 MB', kb: 5120 },
];

export const ExportModal: React.FC<ExportModalProps> = ({
  document,
  isOpen,
  onClose,
  onExportSuccess,
}) => {
  if (!isOpen) return null;

  const pageCount = document.pages.length;

  // Selected mode
  const [mode, setMode] = useState<CompressionPreset>('target');
  const [selectedTargetKb, setSelectedTargetKb] = useState<number>(
    document.compressionSettings?.targetSizeKb || (pageCount >= 60 ? 3072 : pageCount >= 30 ? 2048 : 1024)
  );
  const [customValue, setCustomValue] = useState<string>('2.5');
  const [customUnit, setCustomUnit] = useState<'MB' | 'KB'>('MB');
  const [isCustomSelected, setIsCustomSelected] = useState<boolean>(false);

  // Compression processing state
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [progress, setProgress] = useState<CompressionProgress | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  // Compute effective target KB
  const effectiveTargetKb = isCustomSelected
    ? customUnit === 'MB'
      ? Math.round(parseFloat(customValue || '1') * 1024)
      : Math.round(parseFloat(customValue || '1024'))
    : selectedTargetKb;

  // Readability & size analysis
  const targetAnalysis = calculateTargetProfile(effectiveTargetKb, pageCount);

  // Trigger compression
  const handleStartExport = async () => {
    try {
      setIsExporting(true);
      setExportError(null);

      const config: ExportCompressionConfig = {
        mode,
        targetSizeKb: effectiveTargetKb,
        customTargetKb: isCustomSelected ? effectiveTargetKb : undefined,
      };

      const result = await generateOptimizedPdf(
        document.pages,
        config,
        document.title,
        (p) => setProgress(p)
      );

      setIsExporting(false);
      onExportSuccess(result);
    } catch (err) {
      console.error('Export failed:', err);
      setIsExporting(false);
      setExportError((err as Error).message || 'Failed to generate PDF. Please try again.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-white flex items-center gap-2">
              <FileDown className="w-5 h-5 text-emerald-400" />
              Automatic PDF Size Control
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {pageCount} {pageCount === 1 ? 'page' : 'pages'} · Intelligent text-preserving compression
            </p>
          </div>
          {!isExporting && (
            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-white rounded-full hover:bg-slate-800"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          {isExporting ? (
            /* Live Progress State */
            <div className="py-8 flex flex-col items-center justify-center text-center space-y-4">
              <div className="relative">
                <Loader2 className="w-16 h-16 text-emerald-500 animate-spin" />
                <Cpu className="w-6 h-6 text-emerald-300 absolute inset-0 m-auto" />
              </div>

              <div>
                <h3 className="text-base font-bold text-white">
                  {progress?.message || 'Optimizing document pages...'}
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  Page {progress?.currentPage || 1} of {progress?.totalPages || pageCount} · Multi-pass JPEG compression
                </p>
              </div>

              {/* Progress Bar */}
              <div className="w-full bg-slate-800 rounded-full h-3 overflow-hidden p-0.5 border border-slate-700">
                <div
                  className="bg-gradient-to-r from-emerald-500 to-teal-400 h-full rounded-full transition-all duration-300 ease-out"
                  style={{ width: `${progress?.percent || 15}%` }}
                />
              </div>

              <div className="flex items-center justify-between w-full text-xs text-slate-400 font-mono">
                <span>{progress?.percent || 15}% Complete</span>
                {progress?.currentEstimatedSizeKb ? (
                  <span>~{(progress.currentEstimatedSizeKb / 1024).toFixed(2)} MB buffer</span>
                ) : null}
              </div>
            </div>
          ) : (
            <>
              {/* Compression Mode Selector Tabs */}
              <div>
                <label className="text-xs font-semibold text-slate-300 uppercase tracking-wider block mb-2">
                  Compression Mode
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-slate-950 rounded-2xl border border-slate-800">
                  <button
                    onClick={() => {
                      setMode('target');
                      setIsCustomSelected(false);
                    }}
                    className={`py-2 px-2.5 rounded-xl text-xs font-medium transition-all ${
                      mode === 'target'
                        ? 'bg-emerald-500 text-white shadow-sm'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Target Size
                  </button>
                  <button
                    onClick={() => setMode('small')}
                    className={`py-2 px-2.5 rounded-xl text-xs font-medium transition-all ${
                      mode === 'small'
                        ? 'bg-emerald-500 text-white shadow-sm'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Small Size
                  </button>
                  <button
                    onClick={() => setMode('balanced')}
                    className={`py-2 px-2.5 rounded-xl text-xs font-medium transition-all ${
                      mode === 'balanced'
                        ? 'bg-emerald-500 text-white shadow-sm'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Balanced
                  </button>
                  <button
                    onClick={() => setMode('high')}
                    className={`py-2 px-2.5 rounded-xl text-xs font-medium transition-all ${
                      mode === 'high'
                        ? 'bg-emerald-500 text-white shadow-sm'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    High Quality
                  </button>
                </div>
              </div>

              {/* Target Size Controls (Active in Target Mode) */}
              {mode === 'target' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                      Choose Target PDF Size
                    </label>
                    <span className="text-xs font-mono text-emerald-400">
                      Target: {(effectiveTargetKb / 1024).toFixed(2)} MB ({effectiveTargetKb} KB)
                    </span>
                  </div>

                  {/* Preset Buttons */}
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                    {PRESET_SIZES.map((preset) => {
                      const isSelected = !isCustomSelected && selectedTargetKb === preset.kb;
                      return (
                        <button
                          key={preset.kb}
                          onClick={() => {
                            setSelectedTargetKb(preset.kb);
                            setIsCustomSelected(false);
                          }}
                          className={`py-2.5 px-3 rounded-xl border text-xs font-semibold font-mono transition-all ${
                            isSelected
                              ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300 ring-2 ring-emerald-500/30'
                              : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Custom Size Option */}
                  <div className="pt-1">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setIsCustomSelected(true)}
                        className={`px-3 py-2 rounded-xl text-xs font-medium border transition-colors ${
                          isCustomSelected
                            ? 'bg-emerald-500 text-white border-emerald-500'
                            : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        Custom Size:
                      </button>

                      <div className="flex-1 flex items-center bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 focus-within:border-emerald-500">
                        <input
                          type="number"
                          step="0.1"
                          min="0.2"
                          max="50"
                          value={customValue}
                          onChange={(e) => {
                            setCustomValue(e.target.value);
                            setIsCustomSelected(true);
                          }}
                          onFocus={() => setIsCustomSelected(true)}
                          className="bg-transparent text-white font-mono text-sm w-full focus:outline-none"
                          placeholder="e.g. 2.5"
                        />
                        <select
                          value={customUnit}
                          onChange={(e) => {
                            setCustomUnit(e.target.value as 'MB' | 'KB');
                            setIsCustomSelected(true);
                          }}
                          className="bg-slate-800 text-xs font-mono text-slate-200 rounded px-1.5 py-0.5 border border-slate-700 focus:outline-none ml-2"
                        >
                          <option value="MB">MB</option>
                          <option value="KB">KB</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Readability & Quality Analysis Banner */}
                  <div
                    className={`p-3.5 rounded-2xl border text-xs ${
                      targetAnalysis.assessment === 'warning'
                        ? 'bg-amber-950/30 border-amber-800/60 text-amber-200'
                        : targetAnalysis.assessment === 'acceptable'
                        ? 'bg-sky-950/30 border-sky-800/60 text-sky-200'
                        : 'bg-emerald-950/30 border-emerald-800/60 text-emerald-200'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      {targetAnalysis.assessment === 'warning' ? (
                        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      )}
                      <div>
                        <div className="font-semibold">
                          {targetAnalysis.assessment === 'warning'
                            ? 'High Density Compression Alert'
                            : targetAnalysis.assessment === 'acceptable'
                            ? 'High Efficiency Compression'
                            : 'Optimal Readability Guaranteed'}
                        </div>
                        <div className="text-[11px] opacity-90 mt-1 leading-relaxed">
                          {targetAnalysis.warningMessage ||
                            `Allocation of ~${(
                              effectiveTargetKb / pageCount
                            ).toFixed(1)} KB per page delivers clear, readable text.`}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Preset Mode Details if not in Target Mode */}
              {mode !== 'target' && (
                <div className="p-4 bg-slate-950 border border-slate-800 rounded-2xl text-xs space-y-2">
                  <div className="flex items-center gap-2 text-white font-semibold">
                    <Info className="w-4 h-4 text-emerald-400" />
                    <span>
                      {mode === 'small'
                        ? 'Small Size: Maximum Compression'
                        : mode === 'balanced'
                        ? 'Balanced: Everyday Document Standard'
                        : 'High Quality: Crisp Archival Standard'}
                    </span>
                  </div>
                  <p className="text-slate-400 leading-relaxed">
                    {mode === 'small' &&
                      'Prioritizes lowest possible byte size (~35-45 KB/page). Ideal for strict email attachments, WhatsApp, and government upload portals with tiny limits.'}
                    {mode === 'balanced' &&
                      'Maintains sharp text with strong JPEG quantization (~80-100 KB/page). Excellent for business contracts, reports, and homework submissions.'}
                    {mode === 'high' &&
                      'Preserves maximum visual resolution (~220-280 KB/page). Ideal for documents containing detailed photos, certificates, or fine stamps.'}
                  </p>
                </div>
              )}

              {/* Error message if any */}
              {exportError && (
                <div className="p-3 rounded-xl bg-rose-950/40 border border-rose-800 text-rose-200 text-xs flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>{exportError}</span>
                </div>
              )}
            </>
          )}
        </div>

        {/* Modal Footer */}
        {!isExporting && (
          <div className="px-6 py-4 border-t border-slate-800 bg-slate-900/50 flex items-center justify-between">
            <button
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-400 hover:text-white"
            >
              Cancel
            </button>

            <button
              onClick={handleStartExport}
              className="min-h-[44px] px-6 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white font-bold text-xs flex items-center gap-2 shadow-lg shadow-emerald-500/25 active:scale-95 transition-transform"
            >
              <Sparkles className="w-4 h-4" />
              <span>Compress & Generate PDF</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
