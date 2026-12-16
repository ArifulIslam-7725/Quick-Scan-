import {
  Check,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  RotateCw,
  Sparkles,
  X
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { detectDocumentCorners, distance, getDefaultCorners } from '../services/imageProcessing';
import { CornerPoints, Point, ScannedPage } from '../types/scanner';

interface CropScreenProps {
  pages: ScannedPage[];
  initialPageIndex?: number;
  onSaveCrop: (updatedPages: ScannedPage[]) => void;
  onCancel: () => void;
}

export const CropScreen: React.FC<CropScreenProps> = ({
  pages,
  initialPageIndex = 0,
  onSaveCrop,
  onCancel,
}) => {
  const [currentPageIndex, setCurrentPageIndex] = useState(initialPageIndex);
  const [pagesState, setPagesState] = useState<ScannedPage[]>(pages);

  const currentPage = pagesState[currentPageIndex];
  const [corners, setCorners] = useState<CornerPoints>(currentPage.corners);
  const [rotation, setRotation] = useState<0 | 90 | 180 | 270>(currentPage.rotation);

  const containerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);

  // Dragging state
  const [draggingCorner, setDraggingCorner] = useState<keyof CornerPoints | null>(null);
  const [magnifierPos, setMagnifierPos] = useState<Point | null>(null);
  const [imageBounds, setImageBounds] = useState<{ x: number; y: number; width: number; height: number }>({
    x: 0,
    y: 0,
    width: 1,
    height: 1,
  });

  // Sync state when page changes
  useEffect(() => {
    setCorners(currentPage.corners);
    setRotation(currentPage.rotation);
  }, [currentPageIndex]);

  // Measure displayed image bounds inside container
  const updateImageBounds = () => {
    if (!imageRef.current || !containerRef.current) return;
    const img = imageRef.current;
    const container = containerRef.current.getBoundingClientRect();
    const imgRect = img.getBoundingClientRect();

    setImageBounds({
      x: imgRect.left - container.left,
      y: imgRect.top - container.top,
      width: imgRect.width,
      height: imgRect.height,
    });
  };

  useEffect(() => {
    window.addEventListener('resize', updateImageBounds);
    return () => window.removeEventListener('resize', updateImageBounds);
  }, []);

  // Map image natural coordinates to display coordinates
  const naturalToDisplay = (p: Point): Point => {
    if (!currentPage.width || !currentPage.height) return p;
    const scaleX = imageBounds.width / currentPage.width;
    const scaleY = imageBounds.height / currentPage.height;
    return {
      x: imageBounds.x + p.x * scaleX,
      y: imageBounds.y + p.y * scaleY,
    };
  };

  // Map display coordinates to image natural coordinates
  const displayToNatural = (dispX: number, dispY: number): Point => {
    const relX = dispX - imageBounds.x;
    const relY = dispY - imageBounds.y;
    const scaleX = currentPage.width / imageBounds.width;
    const scaleY = currentPage.height / imageBounds.height;

    const natX = Math.max(0, Math.min(currentPage.width, relX * scaleX));
    const natY = Math.max(0, Math.min(currentPage.height, relY * scaleY));

    return { x: Math.round(natX), y: Math.round(natY) };
  };

  // Drag handlers
  const handlePointerDown = (cornerKey: keyof CornerPoints, e: React.PointerEvent) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDraggingCorner(cornerKey);

    const container = containerRef.current?.getBoundingClientRect();
    if (container) {
      setMagnifierPos({
        x: e.clientX - container.left,
        y: e.clientY - container.top,
      });
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!draggingCorner || !containerRef.current) return;
    const container = containerRef.current.getBoundingClientRect();
    const dispX = e.clientX - container.left;
    const dispY = e.clientY - container.top;

    setMagnifierPos({ x: dispX, y: dispY });

    const newNatPoint = displayToNatural(dispX, dispY);
    setCorners((prev) => ({
      ...prev,
      [draggingCorner]: newNatPoint,
    }));
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (draggingCorner) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // pointer capture release fallback
      }
      setDraggingCorner(null);
      setMagnifierPos(null);
    }
  };

  // Rotate by 90 degrees
  const handleRotate = () => {
    const nextRot = ((rotation + 90) % 360) as 0 | 90 | 180 | 270;
    setRotation(nextRot);
  };

  // Auto Detect Corners
  const handleAutoDetect = () => {
    if (!imageRef.current) return;
    const detected = detectDocumentCorners(
      imageRef.current,
      currentPage.width,
      currentPage.height
    );
    setCorners(detected);
  };

  // Auto Crop & Apply immediately
  const handleAutoCropAndApply = () => {
    let finalCorners = corners;
    if (imageRef.current) {
      finalCorners = detectDocumentCorners(
        imageRef.current,
        currentPage.width,
        currentPage.height
      );
      setCorners(finalCorners);
    }
    const updated = [...pagesState];
    updated[currentPageIndex] = {
      ...currentPage,
      corners: finalCorners,
      rotation,
    };
    setPagesState(updated);
    onSaveCrop(updated);
  };

  // Reset to full page
  const handleResetFull = () => {
    setCorners(getDefaultCorners(currentPage.width, currentPage.height, 0.01));
  };

  // Save current page changes into state
  const saveCurrentPageState = () => {
    const updated = [...pagesState];
    updated[currentPageIndex] = {
      ...currentPage,
      corners,
      rotation,
    };
    setPagesState(updated);
    return updated;
  };

  // Switch to next or prev page
  const handleNextPage = () => {
    saveCurrentPageState();
    if (currentPageIndex < pagesState.length - 1) {
      setCurrentPageIndex((prev) => prev + 1);
    }
  };

  const handlePrevPage = () => {
    saveCurrentPageState();
    if (currentPageIndex > 0) {
      setCurrentPageIndex((prev) => prev - 1);
    }
  };

  // Complete crop workflow
  const handleComplete = () => {
    const finalPages = saveCurrentPageState();
    onSaveCrop(finalPages);
  };

  // Calculate display points
  const dispTL = naturalToDisplay(corners.topLeft);
  const dispTR = naturalToDisplay(corners.topRight);
  const dispBR = naturalToDisplay(corners.bottomRight);
  const dispBL = naturalToDisplay(corners.bottomLeft);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950 text-slate-100 flex flex-col select-none overflow-hidden">
      {/* Top Bar */}
      <div className="pt-safe px-4 py-3 flex items-center justify-between border-b border-slate-800 bg-slate-900/80 backdrop-blur-md">
        <button
          onClick={onCancel}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-white"
          aria-label="Cancel Crop"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold tracking-tight">Crop & Straighten</span>
          {pagesState.length > 1 && (
            <span className="text-xs font-mono text-slate-400">
              ({currentPageIndex + 1}/{pagesState.length})
            </span>
          )}
        </div>

        <button
          onClick={handleComplete}
          className="min-h-[44px] px-4 py-1.5 rounded-xl bg-emerald-500 text-white font-semibold text-xs flex items-center gap-1 active:scale-95 transition-transform shadow-md shadow-emerald-500/20"
        >
          <Check className="w-4 h-4 stroke-[3]" />
          <span>Done</span>
        </button>
      </div>

      {/* Main Image Cropping Canvas Area */}
      <div
        ref={containerRef}
        onPointerMove={handlePointerMove}
        className="relative flex-1 w-full bg-slate-950 flex items-center justify-center p-4 overflow-hidden touch-none"
      >
        <img
          ref={imageRef}
          src={currentPage.originalDataUrl}
          alt="Page scan for cropping"
          onLoad={updateImageBounds}
          className="max-h-full max-w-full object-contain pointer-events-none rounded shadow-2xl transition-transform duration-200"
          style={{ transform: `rotate(${rotation}deg)` }}
        />

        {/* SVG Polygon Overlay */}
        <svg className="absolute inset-0 w-full h-full pointer-events-none">
          {/* Shaded outer mask (everything outside polygon) */}
          <path
            d={`M 0 0 L ${imageBounds.x + imageBounds.width} 0 L ${imageBounds.x + imageBounds.width} ${imageBounds.y + imageBounds.height} L 0 ${imageBounds.y + imageBounds.height} Z
               M ${dispTL.x} ${dispTL.y} L ${dispBL.x} ${dispBL.y} L ${dispBR.x} ${dispBR.y} L ${dispTR.x} ${dispTR.y} Z`}
            fill="rgba(0, 0, 0, 0.55)"
            fillRule="evenodd"
          />

          {/* Polygon active boundary */}
          <polygon
            points={`${dispTL.x},${dispTL.y} ${dispTR.x},${dispTR.y} ${dispBR.x},${dispBR.y} ${dispBL.x},${dispBL.y}`}
            fill="rgba(16, 185, 129, 0.08)"
            stroke="#10b981"
            strokeWidth="2.5"
          />

          {/* Grid lines inside polygon */}
          <line
            x1={(dispTL.x + dispTR.x) / 2}
            y1={(dispTL.y + dispTR.y) / 2}
            x2={(dispBL.x + dispBR.x) / 2}
            y2={(dispBL.y + dispBR.y) / 2}
            stroke="#10b981"
            strokeWidth="1"
            strokeDasharray="4 4"
            opacity="0.6"
          />
          <line
            x1={(dispTL.x + dispBL.x) / 2}
            y1={(dispTL.y + dispBL.y) / 2}
            x2={(dispTR.x + dispBR.x) / 2}
            y2={(dispTR.y + dispBR.y) / 2}
            stroke="#10b981"
            strokeWidth="1"
            strokeDasharray="4 4"
            opacity="0.6"
          />
        </svg>

        {/* 4 Interactive Corner Drag Handles */}
        {[
          { key: 'topLeft' as const, point: dispTL, label: 'TL' },
          { key: 'topRight' as const, point: dispTR, label: 'TR' },
          { key: 'bottomRight' as const, point: dispBR, label: 'BR' },
          { key: 'bottomLeft' as const, point: dispBL, label: 'BL' },
        ].map(({ key, point }) => (
          <div
            key={key}
            onPointerDown={(e) => handlePointerDown(key, e)}
            onPointerUp={handlePointerUp}
            className="absolute touch-none cursor-move flex items-center justify-center -translate-x-1/2 -translate-y-1/2 z-20 group"
            style={{ left: point.x, top: point.y }}
          >
            {/* Extended 48x48 hit box for mobile thumb reach */}
            <div className="w-12 h-12 flex items-center justify-center">
              <div
                className={`w-6 h-6 rounded-full border-2 border-white shadow-lg transition-transform ${
                  draggingCorner === key
                    ? 'scale-125 bg-emerald-400 ring-4 ring-emerald-500/40'
                    : 'bg-emerald-500 hover:scale-110'
                }`}
              />
            </div>
          </div>
        ))}

        {/* Circular Magnifier Loupe on mobile drag */}
        {draggingCorner && magnifierPos && (
          <div
            className="absolute pointer-events-none z-30 w-28 h-28 rounded-full border-4 border-white shadow-2xl overflow-hidden bg-black -translate-x-1/2 -translate-y-full -mt-8"
            style={{ left: magnifierPos.x, top: magnifierPos.y }}
          >
            <div
              className="w-full h-full relative"
              style={{
                backgroundImage: `url(${currentPage.originalDataUrl})`,
                backgroundSize: `${imageBounds.width * 2.6}px ${imageBounds.height * 2.6}px`,
                backgroundPosition: `-${(magnifierPos.x - imageBounds.x) * 2.6 - 56}px -${
                  (magnifierPos.y - imageBounds.y) * 2.6 - 56
                }px`,
                backgroundRepeat: 'no-repeat',
              }}
            >
              {/* Target crosshair in center of loupe */}
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-6 h-6 border border-emerald-400 rounded-full flex items-center justify-center">
                  <div className="w-1.5 h-1.5 bg-emerald-400 rounded-full" />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Action Toolbar */}
      <div className="bg-slate-900 border-t border-slate-800 px-4 py-2 flex items-center justify-around z-20">
        <button
          onClick={handleAutoCropAndApply}
          className="min-h-[44px] px-3.5 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-500/50 text-emerald-300 hover:bg-emerald-500/30 flex flex-col items-center justify-center transition-colors"
        >
          <Sparkles className="w-4 h-4 text-emerald-400 mb-0.5" />
          <span className="text-[11px] font-bold">Auto Crop</span>
        </button>

        <button
          onClick={handleAutoDetect}
          className="min-h-[44px] flex flex-col items-center justify-center text-slate-300 hover:text-white px-3 py-1"
        >
          <Sparkles className="w-4 h-4 text-slate-400 mb-0.5" />
          <span className="text-[11px] font-medium">Detect Box</span>
        </button>

        <button
          onClick={handleResetFull}
          className="min-h-[44px] flex flex-col items-center justify-center text-slate-300 hover:text-white px-3 py-1"
        >
          <Maximize2 className="w-4 h-4 mb-0.5" />
          <span className="text-[11px] font-medium">Full Page</span>
        </button>

        <button
          onClick={handleRotate}
          className="min-h-[44px] flex flex-col items-center justify-center text-slate-300 hover:text-white px-3 py-1"
        >
          <RotateCw className="w-4 h-4 mb-0.5" />
          <span className="text-[11px] font-medium">Rotate 90°</span>
        </button>
      </div>

      {/* Multi-page Navigation Stepper (if > 1 page) */}
      {pagesState.length > 1 && (
        <div className="bg-slate-950 pb-safe px-4 py-2 flex items-center justify-between border-t border-slate-900">
          <button
            onClick={handlePrevPage}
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
            onClick={handleNextPage}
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
