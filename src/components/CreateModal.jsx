import { useState, useRef, useEffect, useCallback } from "react";
import {
  X,
  Upload,
  Image as ImageIcon,
  Film,
  MapPin,
  Music,
  ArrowRight,
  ArrowLeft,
  Check,
  Crop,
  Sliders,
  Sparkles,
  RotateCcw,
  RotateCw,
  FlipHorizontal2,
  FlipVertical2,
  Undo2,
  Redo2,
  ZoomIn,
  ZoomOut,
  Eye,
  RefreshCw,
  Move
} from "lucide-react";
import { api } from "../services/api";

const FILTER_PRESETS = [
  { name: "Normal", css: "" },
  { name: "Clarendon", css: "contrast(1.2) saturate(1.25)" },
  { name: "Gingham", css: "brightness(1.06) hue-rotate(-10deg) saturate(0.92)" },
  { name: "Juno", css: "contrast(1.15) saturate(1.4) sepia(0.1)" },
  { name: "Valencia", css: "sepia(0.25) contrast(1.08) brightness(1.08)" },
  { name: "Slumber", css: "saturate(0.66) brightness(1.05) sepia(0.12)" },
  { name: "Moon", css: "grayscale(1) contrast(1.12) brightness(1.08)" },
  { name: "Noir", css: "grayscale(1) contrast(1.45) brightness(0.94)" },
  { name: "Warm Glow", css: "sepia(0.22) saturate(1.2) brightness(1.05)" },
  { name: "Cool Fade", css: "hue-rotate(12deg) saturate(0.85) brightness(1.04) contrast(0.96)" }
];

const DEFAULT_EDITS = {
  aspectRatio: "1:1",
  rotation: 0,
  flipH: false,
  flipV: false,
  zoom: 1,
  panX: 0,
  panY: 0,
  filterPreset: "Normal",
  brightness: 100,
  contrast: 100,
  saturation: 100,
  warmth: 0,
  exposure: 0,
  sharpness: 0
};

const SAMPLE_MEDIA = [
  {
    type: "image",
    url: "https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=1200&auto=format&fit=crop&q=85",
    title: "Alpine Valley"
  },
  {
    type: "image",
    url: "https://images.unsplash.com/photo-1514565131-fce0801e5785?w=1200&auto=format&fit=crop&q=85",
    title: "Neon Tokyo"
  },
  {
    type: "image",
    url: "https://images.unsplash.com/photo-1518791841217-8f162f1e1131?w=1200&auto=format&fit=crop&q=85",
    title: "Mountain Cloud"
  },
  {
    type: "video",
    url: "https://assets.mixkit.co/videos/preview/mixkit-tree-branches-in-the-breeze-1188-large.mp4",
    title: "Gentle Breeze"
  }
];

function buildFilterString(edits) {
  const preset = FILTER_PRESETS.find((p) => p.name === edits.filterPreset)?.css || "";
  const effectiveBrightness = Math.max(
    0.2,
    (edits.brightness / 100) * (1 + edits.exposure / 100)
  );
  const contrast = Math.max(0.2, edits.contrast / 100);
  const saturate = Math.max(0, edits.saturation / 100);
  const parts = [];
  if (preset) parts.push(preset);
  if (Math.abs(effectiveBrightness - 1) > 0.005) {
    parts.push(`brightness(${effectiveBrightness.toFixed(3)})`);
  }
  if (Math.abs(contrast - 1) > 0.005) {
    parts.push(`contrast(${contrast.toFixed(3)})`);
  }
  if (Math.abs(saturate - 1) > 0.005) {
    parts.push(`saturate(${saturate.toFixed(3)})`);
  }
  if (edits.warmth > 0) {
    parts.push(`sepia(${(edits.warmth / 100).toFixed(3)})`);
  } else if (edits.warmth < 0) {
    parts.push(`hue-rotate(${(edits.warmth * 0.7).toFixed(1)}deg)`);
  }
  return parts.length > 0 ? parts.join(" ") : "none";
}

function applySharpenConvolution(ctx, width, height, amount) {
  if (amount <= 0) return;
  const strength = (amount / 100) * 1.1;
  const imageData = ctx.getImageData(0, 0, width, height);
  const src = imageData.data;
  const output = new Uint8ClampedArray(src.length);
  const w4 = width * 4;

  // Copy borders intact
  output.set(src);

  for (let y = 1; y < height - 1; y++) {
    const rowOffset = y * w4;
    for (let x = 1; x < width - 1; x++) {
      const idx = rowOffset + x * 4;
      for (let c = 0; c < 3; c++) {
        const center = src[idx + c];
        const neighbors =
          src[idx - 4 + c] +
          src[idx + 4 + c] +
          src[idx - w4 + c] +
          src[idx + w4 + c];
        const sharpened = center + strength * (4 * center - neighbors) * 0.35;
        output[idx + c] = sharpened < 0 ? 0 : sharpened > 255 ? 255 : sharpened;
      }
      output[idx + 3] = src[idx + 3];
    }
  }
  imageData.data.set(output);
  ctx.putImageData(imageData, 0, 0);
}

function getTargetDimensions(natW, natH, aspectRatio, rotation, maxDim = 1080) {
  const isRotated = Math.abs(rotation % 180) === 90;
  const rotW = isRotated ? natH : natW;
  const rotH = isRotated ? natW : natH;

  let ratio = rotW / rotH;
  if (aspectRatio === "1:1") ratio = 1;
  else if (aspectRatio === "4:5") ratio = 4 / 5;
  else if (aspectRatio === "16:9") ratio = 16 / 9;

  let outW;
  let outH;
  if (ratio >= 1) {
    outW = Math.min(maxDim, Math.round(maxDim));
    outH = Math.round(outW / ratio);
  } else {
    outH = Math.min(maxDim, Math.round(maxDim));
    outW = Math.round(outH * ratio);
  }
  return { outW: Math.max(1, outW), outH: Math.max(1, outH), rotW, rotH };
}

function drawEditedImageToCanvas(canvas, img, edits, maxDim = 1080) {
  const natW = img.naturalWidth || img.width;
  const natH = img.naturalHeight || img.height;
  if (!natW || !natH) return;

  const { outW, outH, rotW, rotH } = getTargetDimensions(
    natW,
    natH,
    edits.aspectRatio,
    edits.rotation,
    maxDim
  );

  canvas.width = outW;
  canvas.height = outH;

  const ctx = canvas.getContext("2d", { willReadFrequently: edits.sharpness > 0 });
  if (!ctx) return;

  ctx.save();
  ctx.clearRect(0, 0, outW, outH);
  ctx.fillStyle = "#09090b";
  ctx.fillRect(0, 0, outW, outH);

  // Base cover scale so the rotated image fills the crop box
  const coverScale = Math.max(outW / rotW, outH / rotH);
  const totalScale = coverScale * edits.zoom;

  const panOffsetX = (edits.panX / 100) * outW;
  const panOffsetY = (edits.panY / 100) * outH;

  ctx.filter = buildFilterString(edits);
  ctx.translate(outW / 2 + panOffsetX, outH / 2 + panOffsetY);
  ctx.rotate((edits.rotation * Math.PI) / 180);
  ctx.scale(
    edits.flipH ? -totalScale : totalScale,
    edits.flipV ? -totalScale : totalScale
  );
  ctx.drawImage(img, -natW / 2, -natH / 2, natW, natH);
  ctx.restore();

  if (edits.sharpness > 0) {
    try {
      applySharpenConvolution(ctx, outW, outH, edits.sharpness);
    } catch {
      // Ignore cross-origin pixel read restriction cleanly
    }
  }
}

const CreateModal = ({ onClose, onPostCreated, initialTab = "post" }) => {
  const [contentType, setContentType] = useState(initialTab);
  const [step, setStep] = useState("select");
  const [mediaUrl, setMediaUrl] = useState("");
  const [mediaType, setMediaType] = useState("image");
  const [editedDataUrl, setEditedDataUrl] = useState("");

  // Non-destructive editor state with undo/redo history
  const [edits, setEdits] = useState(DEFAULT_EDITS);
  const [history, setHistory] = useState([DEFAULT_EDITS]);
  const [historyIndex, setHistoryIndex] = useState(0);
  const [activeTool, setActiveTool] = useState("crop");
  const [showOriginal, setShowOriginal] = useState(false);

  // Image element cache for crisp live canvas rendering
  const [loadedImage, setLoadedImage] = useState(null);
  const [imageLoadError, setImageLoadError] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef(null);
  const previewCanvasRef = useRef(null);

  // Caption & publish state
  const [caption, setCaption] = useState("");
  const [location, setLocation] = useState("");
  const [musicTrack, setMusicTrack] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRendering, setIsRendering] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const fileInputRef = useRef(null);

  // Load selected image into an HTMLImageElement (with CORS support for curated presets)
  useEffect(() => {
    if (!mediaUrl || mediaType !== "image") {
      setLoadedImage(null);
      return;
    }
    setImageLoadError(null);
    const img = new Image();
    if (!mediaUrl.startsWith("data:")) {
      img.crossOrigin = "anonymous";
    }
    img.onload = () => setLoadedImage(img);
    img.onerror = () => {
      setLoadedImage(null);
      setImageLoadError("Could not load image for editing. Please try another photo.");
    };
    img.src = mediaUrl;
  }, [mediaUrl, mediaType]);

  // Render live canvas preview during edit step
  useEffect(() => {
    if (step !== "edit" || mediaType !== "image" || !loadedImage || !previewCanvasRef.current) {
      return;
    }
    const raf = requestAnimationFrame(() => {
      if (!previewCanvasRef.current) return;
      const renderEdits = showOriginal
        ? {
            ...DEFAULT_EDITS,
            aspectRatio: edits.aspectRatio,
            rotation: 0,
            flipH: false,
            flipV: false,
            zoom: 1,
            panX: 0,
            panY: 0
          }
        : edits;
      drawEditedImageToCanvas(previewCanvasRef.current, loadedImage, renderEdits, 720);
    });
    return () => cancelAnimationFrame(raf);
  }, [step, mediaType, loadedImage, edits, showOriginal]);

  const commitEdits = useCallback(
    (nextEdits) => {
      setHistory((prev) => {
        const sliced = prev.slice(0, historyIndex + 1);
        const updated = [...sliced, nextEdits];
        return updated.slice(-30);
      });
      setHistoryIndex((prev) => Math.min(prev + 1, 29));
      setEdits(nextEdits);
    },
    [historyIndex]
  );

  const updateEditsLive = (partial) => {
    setEdits((prev) => ({ ...prev, ...partial }));
  };

  const handleSliderCommit = () => {
    setHistory((prev) => {
      const currentSnap = prev[historyIndex];
      if (JSON.stringify(currentSnap) === JSON.stringify(edits)) return prev;
      const sliced = prev.slice(0, historyIndex + 1);
      const updated = [...sliced, edits].slice(-30);
      setHistoryIndex(updated.length - 1);
      return updated;
    });
  };

  const handleUndo = () => {
    if (historyIndex <= 0) return;
    const nextIdx = historyIndex - 1;
    setHistoryIndex(nextIdx);
    setEdits(history[nextIdx]);
  };

  const handleRedo = () => {
    if (historyIndex >= history.length - 1) return;
    const nextIdx = historyIndex + 1;
    setHistoryIndex(nextIdx);
    setEdits(history[nextIdx]);
  };

  const handleResetEdits = () => {
    commitEdits({ ...DEFAULT_EDITS });
    setShowOriginal(false);
  };

  const resetEditorForNewMedia = () => {
    setEdits(DEFAULT_EDITS);
    setHistory([DEFAULT_EDITS]);
    setHistoryIndex(0);
    setActiveTool("crop");
    setShowOriginal(false);
    setEditedDataUrl("");
    setErrorMsg(null);
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const isVideo = file.type.startsWith("video");
    setMediaType(isVideo ? "video" : "image");
    if (isVideo) setContentType("reel");
    const reader = new FileReader();
    reader.onload = (event) => {
      if (event.target?.result) {
        resetEditorForNewMedia();
        setMediaUrl(event.target.result);
        setStep("edit");
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSelectSample = (sample) => {
    resetEditorForNewMedia();
    setMediaUrl(sample.url);
    setMediaType(sample.type);
    if (sample.type === "video") setContentType("reel");
    setStep("edit");
  };

  // Pointer drag-to-reposition on the canvas stage
  const handlePointerDown = (e) => {
    if (mediaType !== "image" || showOriginal) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setIsDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      panX: edits.panX,
      panY: edits.panY
    };
  };

  const handlePointerMove = (e) => {
    if (!isDragging || !dragStartRef.current || !previewCanvasRef.current) return;
    const rect = previewCanvasRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dxPct = ((e.clientX - dragStartRef.current.x) / rect.width) * 100;
    const dyPct = ((e.clientY - dragStartRef.current.y) / rect.height) * 100;
    const maxPan = Math.max(20, edits.zoom * 45);
    const nextPanX = Math.max(-maxPan, Math.min(maxPan, dragStartRef.current.panX + dxPct));
    const nextPanY = Math.max(-maxPan, Math.min(maxPan, dragStartRef.current.panY + dyPct));
    updateEditsLive({ panX: nextPanX, panY: nextPanY });
  };

  const handlePointerUp = () => {
    if (!isDragging) return;
    setIsDragging(false);
    dragStartRef.current = null;
    handleSliderCommit();
  };

  const handleProceedToCaption = () => {
    setErrorMsg(null);
    if (mediaType === "video") {
      setStep("caption");
      return;
    }
    if (!loadedImage) {
      setErrorMsg("Image is still loading. Please wait a moment.");
      return;
    }
    setIsRendering(true);
    try {
      const exportCanvas = document.createElement("canvas");
      drawEditedImageToCanvas(exportCanvas, loadedImage, edits, 1080);
      const dataUrl = exportCanvas.toDataURL("image/jpeg", 0.9);
      setEditedDataUrl(dataUrl);
      setStep("caption");
    } catch (err) {
      console.error("Failed to render edited image:", err);
      setErrorMsg("Could not export edited image. Please try uploading a local image.");
    } finally {
      setIsRendering(false);
    }
  };

  const handleSubmit = async () => {
    if (!mediaUrl) return;
    setIsSubmitting(true);
    setErrorMsg(null);
    try {
      if (contentType === "reel") {
        await api.createReel({
          videoUrl: mediaUrl,
          thumbnailUrl: mediaUrl,
          caption: caption.trim(),
          audioTrack: musicTrack.trim()
            ? { title: musicTrack.trim(), artist: "Pixora Sound" }
            : void 0
        });
      } else {
        const finalMedia = mediaType === "image" && editedDataUrl ? editedDataUrl : mediaUrl;
        await api.createPost({
          mediaUrls: [finalMedia],
          mediaType,
          caption: caption.trim(),
          location: location.trim() || void 0,
          musicTrack: musicTrack.trim() || void 0,
          aspectRatio: edits.aspectRatio,
          filter: "none"
        });
      }
      onPostCreated();
      onClose();
    } catch (err) {
      console.error("Error creating post", err);
      setErrorMsg(err.message || "Failed to publish. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const canUndo = historyIndex > 0;
  const canRedo = historyIndex < history.length - 1;

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-2 sm:p-4">
      <div className="relative w-full max-w-4xl bg-zinc-950 border border-zinc-800 rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-zinc-800/80 bg-zinc-900/60">
          {step !== "select" ? (
            <button
              onClick={() => setStep(step === "caption" ? "edit" : "select")}
              className="p-1 text-zinc-400 hover:text-white cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          ) : (
            <div className="w-7" />
          )}

          <span className="font-bold text-white text-sm">
            {contentType === "reel"
              ? "Create New Reel"
              : step === "edit"
              ? "Edit Photo"
              : step === "caption"
              ? "New Post Details"
              : "Create New Post"}
          </span>

          {step === "select" && (
            <button onClick={onClose} className="p-1 text-zinc-400 hover:text-white cursor-pointer">
              <X className="w-5 h-5" />
            </button>
          )}

          {step === "edit" && (
            <button
              onClick={handleProceedToCaption}
              disabled={isRendering || (mediaType === "image" && !loadedImage)}
              className="text-xs font-bold text-rose-500 hover:text-rose-400 disabled:opacity-50 flex items-center gap-1 cursor-pointer"
            >
              {isRendering ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <>
                  <span>Next</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          )}

          {step === "caption" && (
            <button
              onClick={handleSubmit}
              disabled={isSubmitting}
              className="text-xs font-bold text-rose-500 hover:text-rose-400 disabled:opacity-50 flex items-center gap-1 cursor-pointer"
            >
              {isSubmitting ? "Publishing..." : "Publish"}
            </button>
          )}
        </div>

        {errorMsg && (
          <div className="mx-4 mt-3 p-3 rounded-xl bg-red-950/60 border border-red-700/50 text-xs text-red-200">
            {errorMsg}
          </div>
        )}

        {/* ================= STEP 1: SELECT MEDIA ================= */}
        {step === "select" && (
          <div className="p-6 sm:p-8 flex flex-col items-center justify-center text-center overflow-y-auto">
            <div className="flex items-center p-1 bg-zinc-900 rounded-2xl mb-7 border border-zinc-800">
              <button
                onClick={() => setContentType("post")}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  contentType === "post"
                    ? "bg-rose-600 text-white shadow-md"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                <ImageIcon className="w-4 h-4" />
                Feed Post
              </button>
              <button
                onClick={() => setContentType("reel")}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  contentType === "reel"
                    ? "bg-rose-600 text-white shadow-md"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                <Film className="w-4 h-4" />
                Reel
              </button>
            </div>

            <div
              onClick={() => fileInputRef.current?.click()}
              className="w-full max-w-md border-2 border-dashed border-zinc-800 hover:border-rose-500/60 rounded-3xl p-8 flex flex-col items-center justify-center cursor-pointer transition-colors bg-zinc-900/30 group"
            >
              <div className="w-16 h-16 rounded-full bg-zinc-900 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                <Upload className="w-8 h-8 text-rose-500" />
              </div>
              <p className="text-sm font-semibold text-white mb-1">
                Select photos and videos to share
              </p>
              <p className="text-xs text-zinc-400 mb-4">
                Supports JPG, PNG, WEBP, and MP4
              </p>
              <span className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-medium text-xs shadow-md transition-colors">
                Select from device
              </span>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,video/*"
                className="hidden"
                onChange={handleFileUpload}
              />
            </div>

            <div className="mt-6 w-full max-w-md">
              <span className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider block mb-2">
                Or pick curated inspiration
              </span>
              <div className="grid grid-cols-4 gap-2">
                {SAMPLE_MEDIA.map((s, idx) => (
                  <div
                    key={idx}
                    onClick={() => handleSelectSample(s)}
                    className="relative aspect-square rounded-xl overflow-hidden cursor-pointer border border-zinc-800 hover:border-rose-500 group"
                  >
                    {s.type === "video" ? (
                      <div className="w-full h-full bg-zinc-900 flex items-center justify-center">
                        <Film className="w-6 h-6 text-rose-400" />
                      </div>
                    ) : (
                      <img
                        src={s.url}
                        alt={s.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                      />
                    )}
                    <span className="absolute bottom-1 left-1 right-1 text-[9px] font-bold text-white bg-black/60 rounded px-1 truncate">
                      {s.title}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ================= STEP 2: FULL PHOTO EDITOR ================= */}
        {step === "edit" && (
          <div className="flex flex-col md:flex-row flex-1 min-h-0 overflow-hidden">
            {/* Canvas Stage */}
            <div className="flex-1 bg-black flex flex-col items-center justify-center p-3 sm:p-5 relative min-h-[280px]">
              {mediaType === "image" && (
                <div className="w-full flex items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleUndo}
                      disabled={!canUndo}
                      className="p-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-200 hover:text-white disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                      title="Undo"
                    >
                      <Undo2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={handleRedo}
                      disabled={!canRedo}
                      className="p-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-200 hover:text-white disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                      title="Redo"
                    >
                      <Redo2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={handleResetEdits}
                      className="px-2.5 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-[11px] font-bold text-zinc-300 hover:text-white cursor-pointer"
                    >
                      Reset
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowOriginal((prev) => !prev)}
                    className={`px-3 py-2 rounded-xl border text-[11px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                      showOriginal
                        ? "bg-amber-500/20 border-amber-500/50 text-amber-300"
                        : "bg-zinc-900 border-zinc-800 text-zinc-300 hover:text-white"
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>{showOriginal ? "Showing Original" : "Original"}</span>
                  </button>
                </div>
              )}

              <div className="flex-1 w-full flex items-center justify-center overflow-hidden relative">
                {mediaType === "video" ? (
                  <video
                    src={mediaUrl}
                    controls
                    autoPlay
                    loop
                    className="max-h-[420px] max-w-full rounded-2xl object-contain"
                  />
                ) : imageLoadError ? (
                  <div className="text-xs text-red-300 text-center p-6">{imageLoadError}</div>
                ) : !loadedImage ? (
                  <RefreshCw className="w-6 h-6 text-zinc-500 animate-spin" />
                ) : (
                  <div className="relative flex items-center justify-center">
                    <canvas
                      ref={previewCanvasRef}
                      onPointerDown={handlePointerDown}
                      onPointerMove={handlePointerMove}
                      onPointerUp={handlePointerUp}
                      onPointerCancel={handlePointerUp}
                      className={`max-h-[400px] max-w-full rounded-xl shadow-2xl border border-zinc-800 touch-none select-none ${
                        showOriginal
                          ? "cursor-default"
                          : isDragging
                          ? "cursor-grabbing"
                          : "cursor-grab"
                      }`}
                    />
                    {showOriginal && (
                      <span className="absolute top-3 left-3 px-2 py-0.5 rounded-lg bg-black/75 text-[10px] font-bold text-amber-300 border border-amber-500/40 pointer-events-none">
                        ORIGINAL
                      </span>
                    )}
                  </div>
                )}
              </div>

              {mediaType === "image" && loadedImage && !showOriginal && (
                <div className="mt-2 flex items-center gap-1.5 text-[10px] text-zinc-500">
                  <Move className="w-3 h-3" />
                  <span>Drag image to reposition</span>
                </div>
              )}
            </div>

            {/* Right Editing Sidebar */}
            {mediaType === "image" && (
              <div className="w-full md:w-80 border-t md:border-t-0 md:border-l border-zinc-800 bg-zinc-950 flex flex-col max-h-[340px] md:max-h-none overflow-hidden">
                {/* Tool Tabs */}
                <div className="grid grid-cols-3 border-b border-zinc-800 bg-zinc-900/40">
                  {[
                    { id: "crop", label: "Crop & Flip", icon: Crop },
                    { id: "adjust", label: "Adjust", icon: Sliders },
                    { id: "filters", label: "Filters", icon: Sparkles }
                  ].map((tab) => {
                    const Icon = tab.icon;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTool(tab.id)}
                        className={`py-3 text-[11px] font-bold flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
                          activeTool === tab.id
                            ? "border-rose-500 text-white bg-zinc-900/60"
                            : "border-transparent text-zinc-400 hover:text-zinc-200"
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Active Tool Panel */}
                <div className="flex-1 p-4 overflow-y-auto space-y-5">
                  {activeTool === "crop" && (
                    <>
                      {/* Aspect Ratio */}
                      <div>
                        <span className="text-[11px] font-bold text-zinc-300 uppercase tracking-wider block mb-2">
                          Crop Ratio
                        </span>
                        <div className="grid grid-cols-4 gap-1.5">
                          {[
                            { value: "free", label: "Free" },
                            { value: "1:1", label: "1:1" },
                            { value: "4:5", label: "4:5" },
                            { value: "16:9", label: "16:9" }
                          ].map((ratio) => (
                            <button
                              key={ratio.value}
                              type="button"
                              onClick={() =>
                                commitEdits({
                                  ...edits,
                                  aspectRatio: ratio.value,
                                  panX: 0,
                                  panY: 0
                                })
                              }
                              className={`py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                                edits.aspectRatio === ratio.value
                                  ? "bg-rose-600/20 border-rose-500 text-rose-300"
                                  : "bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white"
                              }`}
                            >
                              {ratio.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Rotate & Flip */}
                      <div>
                        <span className="text-[11px] font-bold text-zinc-300 uppercase tracking-wider block mb-2">
                          Rotate & Flip
                        </span>
                        <div className="grid grid-cols-4 gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              commitEdits({
                                ...edits,
                                rotation: (edits.rotation - 90 + 360) % 360
                              })
                            }
                            className="py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 hover:border-zinc-600 text-zinc-200 flex flex-col items-center gap-1 text-[10px] font-semibold cursor-pointer"
                            title="Rotate Left"
                          >
                            <RotateCcw className="w-4 h-4" />
                            <span>-90°</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              commitEdits({
                                ...edits,
                                rotation: (edits.rotation + 90) % 360
                              })
                            }
                            className="py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 hover:border-zinc-600 text-zinc-200 flex flex-col items-center gap-1 text-[10px] font-semibold cursor-pointer"
                            title="Rotate Right"
                          >
                            <RotateCw className="w-4 h-4" />
                            <span>+90°</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => commitEdits({ ...edits, flipH: !edits.flipH })}
                            className={`py-2.5 rounded-xl border flex flex-col items-center gap-1 text-[10px] font-semibold cursor-pointer ${
                              edits.flipH
                                ? "bg-rose-600/20 border-rose-500 text-rose-300"
                                : "bg-zinc-900 border-zinc-800 hover:border-zinc-600 text-zinc-200"
                            }`}
                            title="Flip Horizontal"
                          >
                            <FlipHorizontal2 className="w-4 h-4" />
                            <span>Flip H</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => commitEdits({ ...edits, flipV: !edits.flipV })}
                            className={`py-2.5 rounded-xl border flex flex-col items-center gap-1 text-[10px] font-semibold cursor-pointer ${
                              edits.flipV
                                ? "bg-rose-600/20 border-rose-500 text-rose-300"
                                : "bg-zinc-900 border-zinc-800 hover:border-zinc-600 text-zinc-200"
                            }`}
                            title="Flip Vertical"
                          >
                            <FlipVertical2 className="w-4 h-4" />
                            <span>Flip V</span>
                          </button>
                        </div>
                      </div>

                      {/* Zoom */}
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-[11px] font-bold text-zinc-300 uppercase tracking-wider">
                            Zoom
                          </span>
                          <span className="text-[11px] font-mono text-rose-400">
                            {edits.zoom.toFixed(2)}x
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              commitEdits({
                                ...edits,
                                zoom: Math.max(1, +(edits.zoom - 0.15).toFixed(2))
                              })
                            }
                            className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white cursor-pointer"
                          >
                            <ZoomOut className="w-3.5 h-3.5" />
                          </button>
                          <input
                            type="range"
                            min={1}
                            max={3}
                            step={0.05}
                            value={edits.zoom}
                            onChange={(e) =>
                              updateEditsLive({ zoom: parseFloat(e.target.value) })
                            }
                            onMouseUp={handleSliderCommit}
                            onTouchEnd={handleSliderCommit}
                            className="flex-1 accent-rose-500 cursor-pointer"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              commitEdits({
                                ...edits,
                                zoom: Math.min(3, +(edits.zoom + 0.15).toFixed(2))
                              })
                            }
                            className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white cursor-pointer"
                          >
                            <ZoomIn className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => commitEdits({ ...edits, panX: 0, panY: 0, zoom: 1 })}
                          className="mt-2 text-[11px] text-zinc-400 hover:text-white underline cursor-pointer"
                        >
                          Center & reset zoom
                        </button>
                      </div>
                    </>
                  )}

                  {activeTool === "adjust" && (
                    <div className="space-y-4">
                      {[
                        { key: "brightness", label: "Brightness", min: 50, max: 150, suffix: "%" },
                        { key: "contrast", label: "Contrast", min: 50, max: 150, suffix: "%" },
                        { key: "saturation", label: "Saturation", min: 0, max: 200, suffix: "%" },
                        { key: "warmth", label: "Warmth", min: -50, max: 50, suffix: "" },
                        { key: "exposure", label: "Exposure", min: -50, max: 50, suffix: "" },
                        { key: "sharpness", label: "Sharpness", min: 0, max: 100, suffix: "" }
                      ].map((ctrl) => (
                        <div key={ctrl.key}>
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-xs font-semibold text-zinc-300">
                              {ctrl.label}
                            </span>
                            <span className="text-[11px] font-mono text-rose-400">
                              {edits[ctrl.key]}
                              {ctrl.suffix}
                            </span>
                          </div>
                          <input
                            type="range"
                            min={ctrl.min}
                            max={ctrl.max}
                            value={edits[ctrl.key]}
                            onChange={(e) =>
                              updateEditsLive({ [ctrl.key]: parseInt(e.target.value, 10) })
                            }
                            onMouseUp={handleSliderCommit}
                            onTouchEnd={handleSliderCommit}
                            className="w-full accent-rose-500 cursor-pointer"
                          />
                        </div>
                      ))}
                    </div>
                  )}

                  {activeTool === "filters" && (
                    <div className="grid grid-cols-2 gap-2">
                      {FILTER_PRESETS.map((f) => (
                        <button
                          key={f.name}
                          type="button"
                          onClick={() => commitEdits({ ...edits, filterPreset: f.name })}
                          className={`p-2 rounded-xl text-left border transition-all cursor-pointer ${
                            edits.filterPreset === f.name
                              ? "bg-rose-950/40 border-rose-500 text-white"
                              : "border-zinc-800 text-zinc-400 hover:border-zinc-700"
                          }`}
                        >
                          <div className="w-full h-14 rounded-lg bg-zinc-900 mb-1.5 overflow-hidden">
                            <img
                              src={mediaUrl}
                              alt={f.name}
                              className="w-full h-full object-cover"
                              style={{ filter: f.css || "none" }}
                            />
                          </div>
                          <span className="text-[11px] font-semibold block truncate">
                            {f.name}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ================= STEP 3: CAPTION & PUBLISH ================= */}
        {step === "caption" && (
          <div className="flex flex-col md:flex-row flex-1 min-h-0 overflow-hidden">
            {/* Final Rendered Preview */}
            <div className="w-full md:w-5/12 bg-black flex items-center justify-center p-4">
              <div className="w-full max-w-[340px] rounded-2xl overflow-hidden border border-zinc-800 shadow-lg bg-zinc-950 flex items-center justify-center">
                {mediaType === "video" ? (
                  <video src={mediaUrl} controls className="w-full max-h-[360px] object-cover" />
                ) : (
                  <img
                    src={editedDataUrl || mediaUrl}
                    alt="Final edited preview"
                    className="w-full max-h-[360px] object-contain"
                  />
                )}
              </div>
            </div>

            {/* Inputs */}
            <div className="flex-1 p-5 flex flex-col gap-4 overflow-y-auto">
              <div>
                <label className="text-xs font-semibold text-zinc-400 block mb-1">
                  Write a caption
                </label>
                <textarea
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="What's on your mind? #aesthetic #photography..."
                  rows={4}
                  maxLength={2200}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl p-3 text-sm text-white placeholder-zinc-400 focus:outline-none focus:border-rose-500 resize-none"
                />
                <div className="flex justify-between items-center text-[10px] text-zinc-400 mt-1">
                  <span>Hashtags, mentions and thoughts</span>
                  <span>{caption.length}/2200</span>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-zinc-400 block mb-1 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-rose-400" /> Add Location
                </label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g. Shibuya, Tokyo or Big Sur, California"
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white placeholder-zinc-400 focus:outline-none focus:border-rose-500"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-zinc-400 block mb-1 flex items-center gap-1.5">
                  <Music className="w-3.5 h-3.5 text-rose-400" /> Add Audio Track
                </label>
                <input
                  type="text"
                  value={musicTrack}
                  onChange={(e) => setMusicTrack(e.target.value)}
                  placeholder="e.g. Odesza • A Moment Apart"
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white placeholder-zinc-400 focus:outline-none focus:border-rose-500"
                />
              </div>

              <div className="pt-2">
                <button
                  onClick={handleSubmit}
                  disabled={isSubmitting}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-rose-500 to-amber-500 text-white font-bold text-sm hover:opacity-95 active:scale-[0.99] transition-all disabled:opacity-50 shadow-lg flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  {isSubmitting
                    ? "Sharing to Pixora..."
                    : `Share ${contentType === "reel" ? "Reel" : "Post"}`}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export { CreateModal };
