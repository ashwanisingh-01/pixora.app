import { useState, useRef, useEffect } from "react";
import { X, Camera, Upload, Sparkles, MapPin, Music, HelpCircle, Check, RefreshCw } from "lucide-react";
import { api } from "../services/api";
const backgroundPresets = [
  "https://images.unsplash.com/photo-1579546929518-9e396f3cc809?w=800&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=800&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=800&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1519681393784-d120267933ba?w=800&auto=format&fit=crop&q=80"
];
const filters = [
  { name: "Normal", css: "none" },
  { name: "Golden Hour", css: "sepia(0.3) saturate(1.4) contrast(1.1)" },
  { name: "Cyberpunk", css: "hue-rotate(290deg) contrast(1.3) saturate(1.5)" },
  { name: "Glow", css: "brightness(1.15) contrast(1.1) saturate(1.2)" },
  { name: "Noir", css: "grayscale(1) contrast(1.3)" }
];
const StoryCreatorModal = ({
  onClose,
  onStoryCreated
}) => {
  const [mediaUrl, setMediaUrl] = useState(backgroundPresets[0]);
  const [selectedFilter, setSelectedFilter] = useState(filters[0]);
  const [caption, setCaption] = useState("");
  const [stickerType, setStickerType] = useState("none");
  const [stickerValue, setStickerValue] = useState("");
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const fileInputRef = useRef(null);
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);
  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setIsCameraActive(true);
    } catch (err) {
      alert("Camera permission denied or camera not available. You can upload an image or choose a preset.");
    }
  };
  const capturePhoto = () => {
    if (!videoRef.current) return;
    const canvas = document.createElement("canvas");
    canvas.width = videoRef.current.videoWidth || 720;
    canvas.height = videoRef.current.videoHeight || 1280;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
      const dataUri = canvas.toDataURL("image/jpeg", 0.85);
      setMediaUrl(dataUri);
      stopCamera();
    }
  };
  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setIsCameraActive(false);
  };
  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result) {
          setMediaUrl(event.target.result);
          stopCamera();
        }
      };
      reader.readAsDataURL(file);
    }
  };
  const handleSubmit = async () => {
    if (!mediaUrl) return;
    setIsSubmitting(true);
    try {
      const stickers = [];
      if (stickerType !== "none" && stickerValue.trim()) {
        stickers.push({
          type: stickerType,
          text: stickerValue.trim(),
          x: 50,
          y: 50
        });
      }
      await api.createStory({
        mediaUrl,
        mediaType: "image",
        caption: caption.trim() || void 0,
        filter: selectedFilter.css,
        stickers
      });
      onStoryCreated();
      onClose();
    } catch (err) {
      console.error("Failed to create story", err);
      alert("Failed to publish story");
    } finally {
      setIsSubmitting(false);
    }
  };
  return <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4">
      {
    /* Container */
  }
      <div className="relative w-full max-w-lg bg-zinc-950 border border-zinc-800 rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-[92vh]">
        {
    /* Header */
  }
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-zinc-800/80">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-rose-500" />
            <h2 className="text-base font-bold text-white">Create Story</h2>
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-400 font-semibold">
              Expires in 24h
            </span>
          </div>
          <button onClick={onClose} className="p-1 text-zinc-400 hover:text-white rounded-full">
            <X className="w-5 h-5" />
          </button>
        </div>

        {
    /* Story Canvas / Preview */
  }
        <div className="relative w-full aspect-[9/16] max-h-[480px] bg-black overflow-hidden flex items-center justify-center">
          {isCameraActive ? <video
    ref={videoRef}
    autoPlay
    playsInline
    className="w-full h-full object-cover"
  /> : <img
    src={mediaUrl}
    alt="Story Preview"
    className="w-full h-full object-cover"
    style={{ filter: selectedFilter.css }}
  />}

          {
    /* Caption preview overlay */
  }
          {caption && !isCameraActive && <div className="absolute bottom-12 left-4 right-4 text-center pointer-events-none">
              <span className="inline-block px-3 py-1.5 rounded-xl bg-black/60 backdrop-blur-md text-white text-sm font-semibold shadow-lg">
                {caption}
              </span>
            </div>}

          {
    /* Sticker Preview Overlay */
  }
          {stickerType !== "none" && stickerValue && !isCameraActive && <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none">
              {stickerType === "poll" && <div className="bg-zinc-900/90 border border-zinc-700 p-2.5 rounded-xl text-center w-52 shadow-xl">
                  <div className="text-xs font-bold text-white mb-1.5">{stickerValue}</div>
                  <div className="flex gap-1.5 text-xs">
                    <span className="flex-1 py-1 bg-zinc-800 text-zinc-300 rounded-lg">Yes</span>
                    <span className="flex-1 py-1 bg-zinc-800 text-zinc-300 rounded-lg">No</span>
                  </div>
                </div>}
              {stickerType === "location" && <div className="px-3 py-1.5 rounded-full bg-rose-500/90 text-white text-xs font-bold shadow-lg">
                  📍 {stickerValue}
                </div>}
              {stickerType === "music" && <div className="px-3 py-1.5 rounded-full bg-zinc-900/90 border border-zinc-700 text-white text-xs font-medium shadow-lg">
                  🎵 {stickerValue}
                </div>}
            </div>}

          {
    /* Camera Capture Trigger */
  }
          {isCameraActive && <div className="absolute bottom-6 flex items-center justify-center gap-4 z-20">
              <button
    onClick={capturePhoto}
    className="w-16 h-16 rounded-full bg-white ring-4 ring-rose-500 flex items-center justify-center shadow-lg active:scale-95 transition-transform"
  >
                <div className="w-12 h-12 rounded-full bg-white border-2 border-black" />
              </button>
              <button
    onClick={stopCamera}
    className="p-3 bg-zinc-900/80 rounded-full text-white"
  >
                <X className="w-5 h-5" />
              </button>
            </div>}
        </div>

        {
    /* Controls Section */
  }
        <div className="p-4 space-y-3 overflow-y-auto">
          {
    /* Media Sources Bar */
  }
          <div className="flex items-center gap-2">
            <button
    onClick={startCamera}
    className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-200 text-xs font-medium transition-colors"
  >
              <Camera className="w-4 h-4 text-rose-400" />
              {isCameraActive ? "Active" : "Camera"}
            </button>

            <button
    onClick={() => fileInputRef.current?.click()}
    className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-200 text-xs font-medium transition-colors"
  >
              <Upload className="w-4 h-4 text-rose-400" />
              Upload Media
            </button>
            <input
    ref={fileInputRef}
    type="file"
    accept="image/*,video/*"
    className="hidden"
    onChange={handleFileUpload}
  />
          </div>

          {
    /* Quick Preset Backgrounds */
  }
          <div>
            <span className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider block mb-1.5">
              Backdrop Presets
            </span>
            <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
              {backgroundPresets.map((bg, idx) => <button
    key={idx}
    onClick={() => {
      setMediaUrl(bg);
      stopCamera();
    }}
    className={`w-12 h-12 rounded-xl overflow-hidden flex-shrink-0 border-2 transition-all ${mediaUrl === bg ? "border-rose-500 scale-105" : "border-transparent opacity-70 hover:opacity-100"}`}
  >
                  <img src={bg} alt="preset" className="w-full h-full object-cover" />
                </button>)}
            </div>
          </div>

          {
    /* Filters Bar */
  }
          <div>
            <span className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider block mb-1.5">
              Filter
            </span>
            <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
              {filters.map((f) => <button
    key={f.name}
    onClick={() => setSelectedFilter(f)}
    className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${selectedFilter.name === f.name ? "bg-rose-600 text-white" : "bg-zinc-900 text-zinc-400 hover:text-white"}`}
  >
                  {f.name}
                </button>)}
            </div>
          </div>

          {
    /* Caption Input */
  }
          <div>
            <input
    type="text"
    value={caption}
    onChange={(e) => setCaption(e.target.value)}
    placeholder="Add text / thoughts overlay..."
    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white placeholder-zinc-400 focus:outline-none focus:border-rose-500"
  />
          </div>

          {
    /* Interactive Stickers selection */
  }
          <div className="flex items-center gap-2">
            <button
    onClick={() => {
      setStickerType(stickerType === "poll" ? "none" : "poll");
      setStickerValue("Summer vibes or Autumn chill?");
    }}
    className={`flex-1 py-1.5 px-2 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 transition-colors ${stickerType === "poll" ? "bg-rose-600 text-white" : "bg-zinc-900 text-zinc-400 hover:text-white"}`}
  >
              <HelpCircle className="w-3.5 h-3.5" />
              Poll
            </button>

            <button
    onClick={() => {
      setStickerType(stickerType === "location" ? "none" : "location");
      setStickerValue("Tokyo, Japan");
    }}
    className={`flex-1 py-1.5 px-2 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 transition-colors ${stickerType === "location" ? "bg-rose-600 text-white" : "bg-zinc-900 text-zinc-400 hover:text-white"}`}
  >
              <MapPin className="w-3.5 h-3.5" />
              Location
            </button>

            <button
    onClick={() => {
      setStickerType(stickerType === "music" ? "none" : "music");
      setStickerValue("Fred again.. \u2022 Danielle");
    }}
    className={`flex-1 py-1.5 px-2 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 transition-colors ${stickerType === "music" ? "bg-rose-600 text-white" : "bg-zinc-900 text-zinc-400 hover:text-white"}`}
  >
              <Music className="w-3.5 h-3.5" />
              Music
            </button>
          </div>

          {stickerType !== "none" && <input
    type="text"
    value={stickerValue}
    onChange={(e) => setStickerValue(e.target.value)}
    placeholder="Edit sticker text..."
    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-1.5 text-xs text-white placeholder-zinc-400 focus:outline-none focus:border-rose-500"
  />}

          {
    /* Share Button */
  }
          <button
    onClick={handleSubmit}
    disabled={isSubmitting || !mediaUrl}
    className="w-full py-2.5 rounded-xl bg-gradient-to-r from-rose-500 to-amber-500 text-white font-bold text-sm hover:opacity-95 active:scale-[0.98] transition-all disabled:opacity-50 flex items-center justify-center gap-2 shadow-lg"
  >
            {isSubmitting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
            Share to Your Story (24h)
          </button>
        </div>
      </div>
    </div>;
};
export {
  StoryCreatorModal
};
