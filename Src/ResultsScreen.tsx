import {
  ArrowLeft,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileCheck2,
  Layers,
  Mail,
  MessageCircle,
  Percent,
  RotateCcw,
  Share2,
  Sparkles
} from 'lucide-react';
import React, { useState } from 'react';
import { downloadPdf, sharePdf } from '../services/pdfCompression';
import { ExportResult } from '../types/scanner';

interface ResultsScreenProps {
  result: ExportResult;
  onBackToEdit: () => void;
  onDoneHome: () => void;
}

export const ResultsScreen: React.FC<ResultsScreenProps> = ({
  result,
  onBackToEdit,
  onDoneHome,
}) => {
  const [shareSuccess, setShareSuccess] = useState<boolean | null>(null);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [previewMode, setPreviewMode] = useState<'details' | 'pdf'>('details');

  const originalMb = (result.originalEstimatedBytes / (1024 * 1024)).toFixed(2);
  const finalMb = (result.fileSizeBytes / (1024 * 1024)).toFixed(2);
  const finalKb = Math.round(result.fileSizeBytes / 1024);
  const targetMb = (result.targetSizeBytes / (1024 * 1024)).toFixed(2);

  const handleDownload = () => {
    downloadPdf(result.pdfBlob, result.fileName);
  };

  const handleShare = async () => {
    const success = await sharePdf(result.pdfBlob, result.fileName, 'QuickScan PDF');
    setShareSuccess(success);
    setTimeout(() => setShareSuccess(null), 3000);
  };

  // WhatsApp share link fallback
  const handleWhatsAppShare = () => {
    const text = encodeURIComponent(
      `Check out this scanned PDF: ${result.fileName} (${finalMb} MB, ${result.pageCount} pages, compressed with QuickScan PDF)`
    );
    window.open(`https://api.whatsapp.com/send?text=${text}`, '_blank');
  };

  // Gmail share link fallback
  const handleGmailShare = () => {
    const subject = encodeURIComponent(`Scanned PDF: ${result.fileName}`);
    const body = encodeURIComponent(
      `Attached is the scanned document: ${result.fileName}\nPages: ${result.pageCount}\nSize: ${finalMb} MB`
    );
    window.open(`mailto:?subject=${subject}&body=${body}`, '_blank');
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Top Header */}
      <div className="sticky top-0 z-40 bg-slate-900/90 backdrop-blur-md border-b border-slate-800 pt-safe px-4 py-3 flex items-center justify-between">
        <button
          onClick={onBackToEdit}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-white"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>

        <span className="text-sm font-semibold tracking-tight text-white">
          Export Completed
        </span>

        <button
          onClick={onDoneHome}
          className="min-h-[44px] px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200"
        >
          Done
        </button>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 max-w-2xl mx-auto w-full p-4 sm:p-6 space-y-6">
        {/* Success Banner */}
        <div className="text-center space-y-2 py-2">
          <div className="inline-flex p-3 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 mb-1">
            <CheckCircle2 className="w-10 h-10" />
          </div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
            PDF Optimized & Generated
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            {result.fileName}
          </p>
        </div>

        {/* Big Metrics Card */}
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {/* Final Size */}
            <div className="bg-slate-950/80 border border-slate-800/80 rounded-2xl p-4">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">
                Final PDF Size
              </span>
              <div className="text-2xl sm:text-3xl font-extrabold font-mono text-emerald-400">
                {finalMb} <span className="text-sm font-normal text-emerald-300">MB</span>
              </div>
              <span className="text-[11px] font-mono text-slate-500">
                {finalKb} KB
              </span>
            </div>

            {/* Original Size */}
            <div className="bg-slate-950/80 border border-slate-800/80 rounded-2xl p-4">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">
                Original Scan Size
              </span>
              <div className="text-2xl sm:text-3xl font-extrabold font-mono text-slate-300 line-through decoration-rose-500/60">
                {originalMb} <span className="text-sm font-normal text-slate-400">MB</span>
              </div>
              <span className="text-[11px] text-slate-500 font-medium">
                Uncompressed
              </span>
            </div>

            {/* Percentage Reduced */}
            <div className="col-span-2 sm:col-span-1 bg-gradient-to-br from-emerald-950/30 to-slate-950 border border-emerald-800/40 rounded-2xl p-4">
              <span className="text-[11px] font-semibold text-emerald-400 uppercase tracking-wider block mb-1 flex items-center gap-1">
                <Percent className="w-3.5 h-3.5" />
                Size Reduced
              </span>
              <div className="text-2xl sm:text-3xl font-extrabold font-mono text-white">
                -{result.compressionRatio}%
              </div>
              <span className="text-[11px] text-emerald-300 font-medium">
                Space Saved
              </span>
            </div>
          </div>

          {/* Target vs Actual Comparison Bar */}
          <div className="p-3.5 bg-slate-950 rounded-2xl border border-slate-800 text-xs flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-400" />
              <span className="text-slate-300">
                Target: <strong className="text-white font-mono">{targetMb} MB</strong>
              </span>
            </div>
            <div className="text-right">
              <span className="text-slate-400">Achieved: </span>
              <span className="text-emerald-400 font-bold font-mono">{finalMb} MB</span>
            </div>
          </div>

          {/* Document Properties Strip */}
          <div className="grid grid-cols-2 gap-3 text-xs border-t border-slate-800/80 pt-4 text-slate-300">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-slate-500" />
              <span>
                Total Pages: <strong className="text-white">{result.pageCount}</strong>
              </span>
            </div>
            <div className="flex items-center gap-2">
              <FileCheck2 className="w-4 h-4 text-slate-500" />
              <span>
                Readability: <strong className="text-emerald-400 capitalize">{result.readabilityAssessment}</strong>
              </span>
            </div>
          </div>

          {/* Diagnostic Note (if any) */}
          {result.notes && (
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-400 leading-relaxed">
              {result.notes}
            </div>
          )}
        </div>

        {/* Primary Download and Share Action Buttons */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            onClick={handleDownload}
            className="min-h-[48px] px-6 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-white font-bold text-sm flex items-center justify-center gap-2.5 shadow-lg shadow-emerald-500/25 active:scale-95 transition-transform"
          >
            <Download className="w-5 h-5 stroke-[2.5]" />
            <span>Save to Storage (Download)</span>
          </button>

          <button
            onClick={handleShare}
            className="min-h-[48px] px-6 py-3 rounded-2xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-sm flex items-center justify-center gap-2.5 border border-slate-700 active:scale-95 transition-transform"
          >
            <Share2 className="w-5 h-5" />
            <span>Share via Android Sheet</span>
          </button>
        </div>

        {/* Quick App Direct Share Links */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block mb-3">
            Quick Share Channels
          </span>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              onClick={handleWhatsAppShare}
              className="py-2.5 px-3 rounded-xl bg-emerald-950/40 hover:bg-emerald-950/60 border border-emerald-800/40 text-emerald-300 font-medium text-xs flex items-center justify-center gap-2 active:scale-95 transition-transform"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Send via WhatsApp</span>
            </button>

            <button
              onClick={handleGmailShare}
              className="py-2.5 px-3 rounded-xl bg-rose-950/40 hover:bg-rose-950/60 border border-rose-800/40 text-rose-300 font-medium text-xs flex items-center justify-center gap-2 active:scale-95 transition-transform"
            >
              <Mail className="w-4 h-4" />
              <span>Email via Gmail</span>
            </button>
          </div>
        </div>

        {/* In-Browser PDF Preview Viewer */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
          <div className="p-4 border-b border-slate-800 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-300 flex items-center gap-2">
              <Eye className="w-4 h-4 text-emerald-400" />
              Live PDF Viewer
            </span>
            <a
              href={result.pdfUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-emerald-400 hover:text-emerald-300 flex items-center gap-1 font-medium"
            >
              <span>Open in New Tab</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
          <div className="h-96 w-full bg-slate-950">
            <iframe
              src={result.pdfUrl}
              title="Scanned PDF Preview"
              className="w-full h-full border-0"
            />
          </div>
        </div>

        {/* Bottom Back Button */}
        <div className="pt-2 pb-6 text-center">
          <button
            onClick={onBackToEdit}
            className="text-xs font-medium text-slate-400 hover:text-white flex items-center gap-1.5 mx-auto"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Re-adjust Pages or Filters</span>
          </button>
        </div>
      </div>
    </div>
  );
};
