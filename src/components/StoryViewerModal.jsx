import { useState, useEffect } from "react";
import { X, ChevronLeft, ChevronRight, Send, Eye } from "lucide-react";
import { api } from "../services/api";
import { getAvatarUrl } from "../utils/avatar";
const StoryViewerModal = ({
  storyGroups,
  initialGroupIndex,
  currentUser,
  onClose,
  onSelectUser,
  onRequireAuth
}) => {
  const [groupIndex, setGroupIndex] = useState(initialGroupIndex);
  const [storyIndex, setStoryIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [progress, setProgress] = useState(0);
  const [replyText, setReplyText] = useState("");
  const [showHeartBurst, setShowHeartBurst] = useState(false);
  const [burstEmoji, setBurstEmoji] = useState("\u2764\uFE0F");
  const [votedPolls, setVotedPolls] = useState({});
  const currentGroup = storyGroups[groupIndex];
  const stories = currentGroup?.stories || [];
  const currentStory = stories[storyIndex];
  useEffect(() => {
    if (currentStory && !currentStory.hasViewed) {
      api.markStoryViewed(currentStory.id);
    }
  }, [currentStory]);
  useEffect(() => {
    if (!currentStory || isPaused) return;
    const duration = 5e3;
    const step = 50;
    const timer = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          handleNext();
          return 0;
        }
        return prev + step / duration * 100;
      });
    }, step);
    return () => clearInterval(timer);
  }, [currentStory, isPaused, groupIndex, storyIndex]);
  const handleNext = () => {
    setProgress(0);
    if (storyIndex < stories.length - 1) {
      setStoryIndex((prev) => prev + 1);
    } else if (groupIndex < storyGroups.length - 1) {
      setGroupIndex((prev) => prev + 1);
      setStoryIndex(0);
    } else {
      onClose();
    }
  };
  const handlePrev = () => {
    setProgress(0);
    if (storyIndex > 0) {
      setStoryIndex((prev) => prev - 1);
    } else if (groupIndex > 0) {
      setGroupIndex((prev) => prev - 1);
      const prevStories = storyGroups[groupIndex - 1]?.stories || [];
      setStoryIndex(Math.max(0, prevStories.length - 1));
    }
  };
  const handleSendReply = async (e) => {
    if (e) e.preventDefault();
    if (!currentUser) {
      onClose();
      onRequireAuth?.();
      return;
    }
    if (!replyText.trim() || !currentStory) return;
    try {
      const conv = await api.startConversation(currentStory.userId);
      await api.sendMessage(conv.id, `Replied to your story: "${replyText.trim()}"`, currentStory.mediaUrl);
      setReplyText("");
      setBurstEmoji("\u2728");
      setShowHeartBurst(true);
      setTimeout(() => setShowHeartBurst(false), 900);
    } catch (err) {
      console.error("Failed to send reply", err);
    }
  };
  const handleQuickReaction = async (emoji) => {
    if (!currentUser) {
      onClose();
      onRequireAuth?.();
      return;
    }
    if (!currentStory) return;
    setBurstEmoji(emoji);
    setShowHeartBurst(true);
    setTimeout(() => setShowHeartBurst(false), 900);
    try {
      await api.reactToStory(currentStory.id, emoji);
    } catch (err) {
      console.error("Error reacting to story", err);
    }
  };
  if (!currentGroup || !currentStory) {
    return null;
  }
  const hoursLeft = Math.max(0, Math.round((currentStory.expiresAt - Date.now()) / (1e3 * 3600)));
  return <div className="fixed inset-0 z-50 bg-black/95 backdrop-blur-xl flex items-center justify-center select-none">
      {
    /* Close button */
  }
      <button
    onClick={onClose}
    className="absolute top-4 right-4 z-50 p-2 text-white/80 hover:text-white rounded-full bg-zinc-900/80 hover:bg-zinc-800 transition-colors"
  >
        <X className="w-6 h-6" />
      </button>

      {
    /* Prev Group Arrow */
  }
      {groupIndex > 0 && <button
    onClick={handlePrev}
    className="hidden md:flex absolute left-8 top-1/2 -translate-y-1/2 p-3 text-white/70 hover:text-white rounded-full bg-zinc-900/60 hover:bg-zinc-800 transition-colors z-40"
  >
          <ChevronLeft className="w-8 h-8" />
        </button>}

      {
    /* Next Group Arrow */
  }
      {groupIndex < storyGroups.length - 1 && <button
    onClick={handleNext}
    className="hidden md:flex absolute right-8 top-1/2 -translate-y-1/2 p-3 text-white/70 hover:text-white rounded-full bg-zinc-900/60 hover:bg-zinc-800 transition-colors z-40"
  >
          <ChevronRight className="w-8 h-8" />
        </button>}

      {
    /* Story Stage Container */
  }
      <div className="relative w-full max-w-md h-[92vh] max-h-[840px] bg-zinc-950 rounded-2xl overflow-hidden shadow-2xl flex flex-col justify-between border border-zinc-800/80">
        {
    /* Top Progress Bars */
  }
        <div className="absolute top-3 left-3 right-3 z-30 flex items-center gap-1.5">
          {stories.map((s, idx) => {
    let width = "0%";
    if (idx < storyIndex) width = "100%";
    else if (idx === storyIndex) width = `${progress}%`;
    return <div key={s.id} className="h-1 flex-1 bg-white/30 rounded-full overflow-hidden">
                <div
      className="h-full bg-white transition-all duration-75 ease-linear rounded-full"
      style={{ width }}
    />
              </div>;
  })}
        </div>

        {
    /* Story Header */
  }
        <div className="absolute top-6 left-3 right-3 z-30 flex items-center justify-between pointer-events-auto">
          <div className="flex items-center gap-2.5">
            <img
    src={getAvatarUrl(currentGroup.userAvatar)}
    alt={currentGroup.username}
    className="w-9 h-9 rounded-full object-cover ring-2 ring-rose-500 cursor-pointer"
    onClick={() => {
      onClose();
      onSelectUser(currentGroup.username);
    }}
  />
            <div className="flex flex-col">
              <span
    onClick={() => {
      onClose();
      onSelectUser(currentGroup.username);
    }}
    className="text-white font-bold text-sm hover:underline cursor-pointer flex items-center gap-1.5 drop-shadow-md"
  >
                {currentGroup.username}
              </span>
              <span className="text-[11px] text-zinc-300 drop-shadow flex items-center gap-1">
                <span>{new Date(currentStory.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                <span>•</span>
                <span className="text-amber-400 font-medium">Expires in {hoursLeft}h</span>
              </span>
            </div>
          </div>
        </div>

        {
    /* Media & Tap navigation areas */
  }
        <div
    className="relative flex-1 w-full h-full flex items-center justify-center cursor-pointer overflow-hidden"
    onMouseDown={() => setIsPaused(true)}
    onMouseUp={() => setIsPaused(false)}
    onTouchStart={() => setIsPaused(true)}
    onTouchEnd={() => setIsPaused(false)}
  >
          {currentStory.mediaType === "video" ? <video
    src={currentStory.mediaUrl}
    autoPlay
    playsInline
    loop
    className="w-full h-full object-cover"
  /> : <img
    src={currentStory.mediaUrl}
    alt="story"
    className="w-full h-full object-cover"
  />}

          {
    /* Left tap area (back) */
  }
          <div
    className="absolute left-0 top-0 bottom-0 w-1/3 z-20 cursor-pointer"
    onClick={(e) => {
      e.stopPropagation();
      handlePrev();
    }}
  />

          {
    /* Right tap area (next) */
  }
          <div
    className="absolute right-0 top-0 bottom-0 w-2/3 z-20 cursor-pointer"
    onClick={(e) => {
      e.stopPropagation();
      handleNext();
    }}
  />

          {
    /* Caption Overlay */
  }
          {currentStory.caption && <div className="absolute bottom-24 left-4 right-4 z-25 text-center pointer-events-none">
              <span className="inline-block px-3 py-1.5 rounded-xl bg-black/60 backdrop-blur-md text-white text-sm font-semibold shadow-lg">
                {currentStory.caption}
              </span>
            </div>}

          {
    /* Interactive Stickers */
  }
          {currentStory.stickers?.map((st, i) => <div
    key={i}
    className="absolute z-25 transform -translate-x-1/2 -translate-y-1/2 pointer-events-auto"
    style={{
      left: `${st.x ?? 50}%`,
      top: `${st.y ?? 45}%`
    }}
  >
              {st.type === "poll" && <div className="bg-zinc-900/90 backdrop-blur-md border border-zinc-700 p-3 rounded-2xl shadow-xl w-60 text-center">
                  <div className="text-white font-bold text-xs mb-2">{st.text}</div>
                  <div className="flex gap-2 text-xs font-semibold">
                    <button
    onClick={(e) => {
      e.stopPropagation();
      setVotedPolls((prev) => ({ ...prev, [st.text]: "A" }));
    }}
    className={`flex-1 py-1.5 rounded-xl transition-all ${votedPolls[st.text] === "A" ? "bg-rose-600 text-white" : "bg-zinc-800 text-zinc-300 hover:bg-zinc-700"}`}
  >
                      {votedPolls[st.text] ? "68% Yes" : "Yes"}
                    </button>
                    <button
    onClick={(e) => {
      e.stopPropagation();
      setVotedPolls((prev) => ({ ...prev, [st.text]: "B" }));
    }}
    className={`flex-1 py-1.5 rounded-xl transition-all ${votedPolls[st.text] === "B" ? "bg-rose-600 text-white" : "bg-zinc-800 text-zinc-300 hover:bg-zinc-700"}`}
  >
                      {votedPolls[st.text] ? "32% No" : "No"}
                    </button>
                  </div>
                </div>}

              {st.type === "location" && <div className="px-3 py-1.5 rounded-full bg-rose-500/90 backdrop-blur-md text-white text-xs font-bold shadow-lg flex items-center gap-1.5">
                  📍 {st.text}
                </div>}

              {st.type === "music" && <div className="px-3 py-1.5 rounded-full bg-zinc-900/80 backdrop-blur-md text-white text-xs font-medium border border-zinc-700 shadow-lg flex items-center gap-1.5">
                  🎵 {st.text}
                </div>}
            </div>)}

          {
    /* Heart burst animation on reaction */
  }
          {showHeartBurst && <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-30">
              <span className="text-6xl animate-heart-burst">{burstEmoji}</span>
            </div>}
        </div>

        {
    /* Bottom Reaction & Reply Bar */
  }
        <div className="relative z-30 p-3 bg-gradient-to-t from-black/90 via-black/60 to-transparent">
          {
    /* Quick reactions */
  }
          <div className="flex items-center justify-center gap-3 mb-2">
            {["\u2764\uFE0F", "\u{1F525}", "\u{1F602}", "\u{1F62E}", "\u{1F622}", "\u{1F44F}"].map((emoji) => <button
    key={emoji}
    onClick={() => handleQuickReaction(emoji)}
    className="text-xl hover:scale-125 active:scale-95 transition-transform"
  >
                {emoji}
              </button>)}
          </div>

          <form onSubmit={handleSendReply} className="flex items-center gap-2">
            <input
    type="text"
    value={replyText}
    onChange={(e) => setReplyText(e.target.value)}
    placeholder={`Reply to ${currentGroup.username}...`}
    onFocus={() => setIsPaused(true)}
    onBlur={() => setIsPaused(false)}
    className="flex-1 bg-zinc-900/90 border border-zinc-700/80 rounded-full px-4 py-2 text-sm text-white placeholder-zinc-400 focus:outline-none focus:border-rose-500"
  />
            {replyText.trim() && <button
    type="submit"
    className="p-2 bg-rose-600 hover:bg-rose-500 text-white rounded-full transition-colors"
  >
                <Send className="w-4 h-4" />
              </button>}
          </form>

          {
    /* Author views indicator */
  }
          {currentStory.userId === currentUser?.id && <div className="flex items-center justify-center gap-1.5 mt-2 text-xs text-zinc-400">
              <Eye className="w-3.5 h-3.5" />
              <span>{currentStory.viewsCount} views</span>
            </div>}
        </div>
      </div>
    </div>;
};
export {
  StoryViewerModal
};
