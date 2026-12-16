import {
  Camera,
  Check,
  ChevronLeft,
  Crop,
  FlipHorizontal,
  Image as ImageIcon,
  RotateCw,
  Sparkles,
  Zap,
  ZapOff
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { detectDocumentCorners, getDefaultCorners } from '../services/imageProcessing';
import { importImagesAsPages } from '../services/importService';
import { CornerPoints, ScannedPage } from '../types/scanner';

interface CameraScannerProps {
  onCaptureComplete: (newPages: ScannedPage[]) => void;
  onCancel: () => void;
  initialBatchMode?: boolean;
}

export const CameraScanner: React.FC<CameraScannerProps> = ({
  onCaptureComplete,
  onCancel,
  initialBatchMode = false,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isBatchMode, setIsBatchMode] = useState<boolean>(initialBatchMode);
  const [capturedPages, setCapturedPages] = useState<ScannedPage[]>([]);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [hasTorch, setHasTorch] = useState<boolean>(false);
  const [isTorchOn, setIsTorchOn] = useState<boolean>(false);
  const [isDetecting, setIsDetecting] = useState<boolean>(true);
  const [autoCropOnCapture, setAutoCropOnCapture] = useState<boolean>(true);
  const [detectedCorners, setDetectedCorners] = useState<CornerPoints | null>(null);
  const [isCapturing, setIsCapturing] = useState<boolean>(false);

  // Gallery & Native Camera input refs
  const fileInputRef = useRef<HTMLInputElement>(null);
  const nativeCameraInputRef = useRef<HTMLInputElement>(null);

  // Start Camera with tiered fallback constraints (prevents OverconstrainedError)
  const startCamera = async (facing: 'environment' | 'user') => {
    // Stop existing stream
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }

    setErrorMessage(null);

    if (!navigator?.mediaDevices?.getUserMedia) {
      setHasPermission(false);
      setErrorMessage(
        'Live WebRTC camera streaming is not permitted in this browser frame. Use the "Take Photo with Phone Camera" button below.'
      );
      return;
    }

    // Constraint tiers from high-res down to basic, avoiding rigid 'min' properties
    const tiers: MediaStreamConstraints[] = [
      {
        audio: false,
        video: {
          facingMode: { ideal: facing },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
      },
      {
        audio: false,
        video: {
          facingMode: { ideal: facing },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
      },
      {
        audio: false,
        video: {
          facingMode: { ideal: facing },
        },
      },
      {
        audio: false,
        video: true,
      },
    ];

    let stream: MediaStream | null = null;
    let lastError: Error | null = null;

    for (const tier of tiers) {
      try {
        stream = await navigator.mediaDevices.getUserMedia(tier);
        if (stream) break;
      } catch (err) {
        lastError = err as Error;
        console.warn('Camera constraint tier failed, trying fallback...', err);
      }
    }

    if (!stream) {
      console.warn('All camera constraint tiers failed:', lastError);
      setHasPermission(false);
      const isDenied =
        lastError?.name === 'NotAllowedError' ||
        lastError?.name === 'PermissionDeniedError';

      setErrorMessage(
        isDenied
          ? 'Camera permission was denied. Tap "Open Phone Camera" below or allow camera access in browser site settings.'
          : 'Live camera is unavailable on this device/frame. Tap "Open Phone Camera" below to capture directly.'
      );
      return;
    }

    try {
      streamRef.current = stream;

      if (videoRef.current) {
        const video = videoRef.current;
        video.srcObject = stream;
        video.setAttribute('playsinline', 'true');
        video.setAttribute('webkit-playsinline', 'true');
        video.muted = true;
        await video.play().catch((playErr) => {
          console.warn('Video auto-play delayed until user tap:', playErr);
        });
      }

      setHasPermission(true);

      // Check torch capability
      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack) {
        const capabilities = videoTrack.getCapabilities
          ? (videoTrack.getCapabilities() as unknown as { torch?: boolean })
          : {};
        setHasTorch(Boolean(capabilities?.torch));
      }
    } catch (err) {
      console.warn('Camera stream attach error:', err);
      setHasPermission(false);
      setErrorMessage('Could not initialize video feed. Use "Open Phone Camera" below.');
    }
  };

  useEffect(() => {
    startCamera(facingMode);
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, [facingMode]);

  // Toggle Torch
  const toggleTorch = async () => {
    if (!streamRef.current) return;
    const track = streamRef.current.getVideoTracks()[0];
    if (track) {
      try {
        const nextState = !isTorchOn;
        // @ts-expect-error torch is valid in mobile Chrome/Android
        await track.applyConstraints({ advanced: [{ torch: nextState }] });
        setIsTorchOn(nextState);
      } catch (e) {
        console.warn('Torch constraint error:', e);
      }
    }
  };

  // Flip Camera
  const toggleCamera = () => {
    setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'));
  };

  // Live corner detection overlay loop
  useEffect(() => {
    let animId: number;
    let lastTime = 0;

    const detectLoop = (time: number) => {
      if (
        isDetecting &&
        videoRef.current &&
        videoRef.current.readyState >= 2 &&
        canvasRef.current &&
        !isCapturing
      ) {
        // Run edge detection every 150ms for smooth 6-7fps CV tracking
        if (time - lastTime > 150) {
          lastTime = time;
          const video = videoRef.current;
          const corners = detectDocumentCorners(video, video.videoWidth || 640, video.videoHeight || 480);
          setDetectedCorners(corners);
        }
      }
      animId = requestAnimationFrame(detectLoop);
    };

    animId = requestAnimationFrame(detectLoop);
    return () => cancelAnimationFrame(animId);
  }, [isDetecting, isCapturing]);

  // Capture current frame
  const handleCapture = async () => {
    if (!videoRef.current || isCapturing) return;

    try {
      setIsCapturing(true);

      // Trigger mobile haptic feedback
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate(40);
      }

      const video = videoRef.current;
      const w = video.videoWidth || 1920;
      const h = video.videoHeight || 1080;

      const captureCanvas = document.createElement('canvas');
      captureCanvas.width = w;
      captureCanvas.height = h;
      const ctx = captureCanvas.getContext('2d');
      if (!ctx) return;

      ctx.drawImage(video, 0, 0, w, h);
      const dataUrl = captureCanvas.toDataURL('image/jpeg', 0.92);

      // Detect corners or use default inset
      const corners = autoCropOnCapture && detectedCorners
        ? detectedCorners
        : getDefaultCorners(w, h, 0.04);

      const newPage: ScannedPage = {
        id: 'page_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
        originalDataUrl: dataUrl,
        thumbnailUrl: dataUrl,
        corners,
        rotation: 0,
        filter: 'magic_pro', // Pro CamScanner filter: crisp text, pure white paper
        brightness: 0,
        contrast: 5,
        width: w,
        height: h,
        originalSizeBytes: Math.round(dataUrl.length * 0.75),
      };

      if (isBatchMode) {
        setCapturedPages((prev) => [...prev, newPage]);
      } else {
        // Single page mode -> complete right away
        onCaptureComplete([newPage]);
      }
    } finally {
      setTimeout(() => setIsCapturing(false), 200);
    }
  };

  // Complete batch scan
  const handleDoneBatch = () => {
    if (capturedPages.length > 0) {
      onCaptureComplete(capturedPages);
    } else {
      onCancel();
    }
  };

  // Gallery import handler: preserves exact file sequence
  const handleGallerySelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    try {
      const newPages = await importImagesAsPages(Array.from(files));
      if (newPages.length === 0) return;

      if (isBatchMode) {
        setCapturedPages((prev) => [...prev, ...newPages]);
      } else {
        onCaptureComplete(newPages);
      }
    } catch (err) {
      console.warn('Gallery import error:', err);
    }
  };

  // Native hardware phone camera capture (HTML capture="environment")
  const handleNativeCameraCapture = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    try {
      const newPages = await importImagesAsPages(Array.from(files));
      if (newPages.length === 0) return;

      if (isBatchMode) {
        setCapturedPages((prev) => [...prev, ...newPages]);
      } else {
        onCaptureComplete(newPages);
      }
    } catch (err) {
      console.warn('Native camera capture error:', err);
    }
  };

  // Render corner overlay points on canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video || !detectedCorners || !isDetecting) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const videoW = video.videoWidth || 640;
    const videoH = video.videoHeight || 480;

    canvas.width = canvas.clientWidth;
    canvas.height = canvas.clientHeight;

    const scaleX = canvas.width / videoW;
    const scaleY = canvas.height / videoH;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const tl = { x: detectedCorners.topLeft.x * scaleX, y: detectedCorners.topLeft.y * scaleY };
    const tr = { x: detectedCorners.topRight.x * scaleX, y: detectedCorners.topRight.y * scaleY };
    const br = { x: detectedCorners.bottomRight.x * scaleX, y: detectedCorners.bottomRight.y * scaleY };
    const bl = { x: detectedCorners.bottomLeft.x * scaleX, y: detectedCorners.bottomLeft.y * scaleY };

    // Fill polygon with soft highlight
    ctx.beginPath();
    ctx.moveTo(tl.x, tl.y);
    ctx.lineTo(tr.x, tr.y);
    ctx.lineTo(br.x, br.y);
    ctx.lineTo(bl.x, bl.y);
    ctx.closePath();

    ctx.fillStyle = 'rgba(16, 185, 129, 0.12)';
    ctx.fill();

    // Polygon boundary
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 6]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Corner target circles
    const drawHandle = (p: { x: number; y: number }) => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 8, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#10b981';
      ctx.stroke();
    };

    drawHandle(tl);
    drawHandle(tr);
    drawHandle(br);
    drawHandle(bl);
  }, [detectedCorners, isDetecting]);

  return (
    <div className="fixed inset-0 z-50 bg-black flex flex-col select-none overflow-hidden">
      {/* Top Controls Bar */}
      <div className="absolute top-0 left-0 right-0 z-30 pt-safe px-4 py-3 flex items-center justify-between bg-gradient-to-b from-black/80 via-black/40 to-transparent">
        <button
          onClick={onCancel}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center text-white/90 active:scale-95 transition-transform"
          aria-label="Back"
        >
          <ChevronLeft className="w-6 h-6" />
        </button>

        <div className="flex items-center gap-1.5">
          {/* Auto Crop Toggle */}
          <button
            onClick={() => setAutoCropOnCapture(!autoCropOnCapture)}
            className={`min-h-[44px] px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 backdrop-blur-md transition-colors ${
              autoCropOnCapture ? 'bg-emerald-500 text-white shadow-md' : 'bg-white/15 text-white/70'
            }`}
            title="Auto Crop on Capture"
          >
            <Crop className="w-3.5 h-3.5" />
            <span className="text-[11px]">Auto Crop: {autoCropOnCapture ? 'ON' : 'OFF'}</span>
          </button>

          {/* Edge Detection Toggle */}
          <button
            onClick={() => setIsDetecting(!isDetecting)}
            className={`min-h-[44px] px-2.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 backdrop-blur-md transition-colors ${
              isDetecting ? 'bg-emerald-500/30 text-emerald-300 border border-emerald-500/50' : 'bg-white/10 text-white/70'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Auto Edge</span>
          </button>

          {/* Torch toggle if available */}
          {hasTorch && (
            <button
              onClick={toggleTorch}
              className={`min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center transition-colors ${
                isTorchOn ? 'bg-amber-400 text-slate-950 shadow-md' : 'bg-white/10 text-white/90'
              }`}
              aria-label="Toggle Flashlight"
            >
              {isTorchOn ? <Zap className="w-5 h-5 fill-current" /> : <ZapOff className="w-5 h-5" />}
            </button>
          )}

          {/* Camera flip */}
          <button
            onClick={toggleCamera}
            className="min-h-[44px] min-w-[44px] rounded-full bg-white/10 flex items-center justify-center text-white/90 active:scale-95 transition-transform"
            aria-label="Flip Camera"
          >
            <FlipHorizontal className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Main Video Viewport */}
      <div className="relative flex-1 w-full bg-slate-950 flex items-center justify-center overflow-hidden">
        {hasPermission === false ? (
          <div className="p-6 text-center max-w-sm text-slate-300 space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 mx-auto flex items-center justify-center shadow-lg">
              <Camera className="w-8 h-8" />
            </div>

            <div>
              <h3 className="text-base font-bold text-white mb-1">
                Camera Access
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                {errorMessage || 'Direct WebRTC camera stream is blocked by the browser. You can still take photos instantly with your phone camera below.'}
              </p>
            </div>

            <div className="space-y-2 pt-2">
              {/* Primary: Open Native Phone Camera (works 100% on Android) */}
              <button
                onClick={() => nativeCameraInputRef.current?.click()}
                className="w-full min-h-[44px] px-5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/25 active:scale-95 transition-transform"
              >
                <Camera className="w-4 h-4" />
                <span>Take Photo with Phone Camera</span>
              </button>

              {/* Secondary: Retry Live Camera */}
              <button
                onClick={() => startCamera(facingMode)}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs flex items-center justify-center gap-2 border border-slate-700 active:scale-95 transition-transform"
              >
                <RotateCw className="w-4 h-4" />
                <span>Retry Live Stream</span>
              </button>

              {/* Tertiary: Choose from Gallery */}
              <button
                onClick={() => fileInputRef.current?.click()}
                className="w-full min-h-[44px] px-4 py-2 rounded-xl text-slate-400 hover:text-white font-medium text-xs flex items-center justify-center gap-2 transition-colors"
              >
                <ImageIcon className="w-4 h-4" />
                <span>Choose Existing Photo from Gallery</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              className="absolute inset-0 w-full h-full object-cover"
            />
            <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none" />

            {/* Flash shutter animation */}
            {isCapturing && (
              <div className="absolute inset-0 bg-white/80 animate-pulse pointer-events-none z-20" />
            )}
          </>
        )}
      </div>

      {/* Mode Selector Tabs (Single vs Batch) */}
      <div className="bg-gradient-to-t from-black via-black/80 to-transparent pt-2 pb-1 flex justify-center">
        <div className="inline-flex p-1 bg-white/10 rounded-full backdrop-blur-md">
          <button
            onClick={() => setIsBatchMode(false)}
            className={`px-4 py-1.5 text-xs font-semibold rounded-full transition-colors ${
              !isBatchMode ? 'bg-white text-slate-950 shadow' : 'text-white/70 hover:text-white'
            }`}
          >
            Single Page
          </button>
          <button
            onClick={() => setIsBatchMode(true)}
            className={`px-4 py-1.5 text-xs font-semibold rounded-full transition-colors ${
              isBatchMode ? 'bg-emerald-500 text-white shadow' : 'text-white/70 hover:text-white'
            }`}
          >
            Multi-Page (Batch)
          </button>
        </div>
      </div>

      {/* Bottom Shutter & Action Bar */}
      <div className="bg-black pb-safe px-6 pt-3 flex items-center justify-between z-30">
        {/* Gallery & Native Camera Shortcut Buttons */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[44px] min-w-[44px] rounded-xl bg-white/10 flex items-center justify-center text-white/90 active:scale-95 transition-transform"
            aria-label="Import from Gallery"
            title="Import from Gallery"
          >
            <ImageIcon className="w-5 h-5" />
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={handleGallerySelect}
          />

          <button
            onClick={() => nativeCameraInputRef.current?.click()}
            className="min-h-[44px] min-w-[44px] rounded-xl bg-white/10 flex items-center justify-center text-emerald-400 active:scale-95 transition-transform"
            aria-label="Snap with Phone Camera"
            title="Open Native Phone Camera"
          >
            <Camera className="w-5 h-5" />
          </button>
          <input
            ref={nativeCameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={handleNativeCameraCapture}
          />
        </div>

        {/* Shutter Button */}
        <div className="flex flex-col items-center">
          <button
            onClick={handleCapture}
            disabled={isCapturing}
            className="w-20 h-20 rounded-full border-4 border-white/90 p-1 flex items-center justify-center active:scale-90 transition-transform shadow-xl"
            aria-label="Capture Document"
          >
            <div className="w-full h-full rounded-full bg-emerald-500 active:bg-emerald-400 transition-colors flex items-center justify-center">
              {isBatchMode && capturedPages.length > 0 && (
                <span className="text-white font-bold text-lg font-mono">
                  {capturedPages.length}
                </span>
              )}
            </div>
          </button>
          <span className="text-[11px] font-medium text-white/60 mt-1">
            {isBatchMode ? 'Tap to add page' : 'Tap to scan'}
          </span>
        </div>

        {/* Done / Complete Button (Batch Mode) */}
        <div className="w-14 flex items-center justify-end">
          {isBatchMode && capturedPages.length > 0 ? (
            <button
              onClick={handleDoneBatch}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-emerald-500 text-white font-bold text-xs flex items-center gap-1 active:scale-95 transition-transform shadow-lg shadow-emerald-500/30"
            >
              <Check className="w-4 h-4 stroke-[3]" />
              <span>{capturedPages.length}</span>
            </button>
          ) : (
            <div className="w-11 h-11" />
          )}
        </div>
      </div>
    </div>
  );
};
