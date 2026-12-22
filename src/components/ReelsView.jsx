import { useState, useRef, useEffect } from "react";
import {
  Heart,
  MessageCircle,
  Send,
  Bookmark,
  Volume2,
  VolumeX,
  Play,
  Music,
  Plus,
  X,
  CheckCircle2
} from "lucide-react";
import { api } from "../services/api";
import { getAvatarUrl } from "../utils/avatar";

const ReelsView = ({
  reels,
  currentUser,
  onSelectUser,
  onOpenCreateReel,
  onShareToMessages,
  onRequireAuth
}) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isMuted, setIsMuted] = useState(true);
  const [isPlaying, setIsPlaying] = useState(true);
  const [likesState, setLikesState] = useState({});
  const [followState, setFollowState] = useState({});
  const [commentsByReel, setCommentsByReel] = useState({});
  const [activeCommentsReelId, setActiveCommentsReelId] = useState(null);
  const [commentText, setCommentText] = useState("");
  const [showHeartBurst, setShowHeartBurst] = useState(false);

  const containerRef = useRef(null);
  const videoRefs = useRef([]);

  useEffect(() => {
    const lMap = {};
    const fMap = {};
    const cMap = {};
    reels.forEach((r) => {
      lMap[r.id] = { isLiked: r.isLiked || false, count: r.likesCount || 0 };
      if (r.userId && fMap[r.userId] === void 0) {
        fMap[r.userId] = Boolean(r.isFollowing);
      }
      cMap[r.id] = r.comments || [];
    });
    setLikesState(lMap);
    setFollowState(fMap);
    setCommentsByReel(cMap);
  }, [reels]);

  useEffect(() => {
    videoRefs.current.forEach((video, idx) => {
      if (!video) return;
      if (idx === activeIndex) {
        video.currentTime = 0;
        video.play().catch(() => {});
        setIsPlaying(true);
      } else {
        video.pause();
      }
    });
  }, [activeIndex]);

  const handleScroll = (e) => {
    const target = e.currentTarget;
    const itemHeight = target.clientHeight;
    if (itemHeight > 0) {
      const newIndex = Math.round(target.scrollTop / itemHeight);
      if (newIndex !== activeIndex && newIndex >= 0 && newIndex < reels.length) {
        setActiveIndex(newIndex);
      }
    }
  };

  const togglePlay = (idx) => {
    const video = videoRefs.current[idx];
    if (!video) return;
    if (video.paused) {
      video.play();
      setIsPlaying(true);
    } else {
      video.pause();
      setIsPlaying(false);
    }
  };

  const handleLike = async (reel) => {
    if (!currentUser) {
      onRequireAuth?.();
      return;
    }
    const current = likesState[reel.id] || { isLiked: false, count: reel.likesCount || 0 };
    const nextState = !current.isLiked;
    setLikesState((prev) => ({
      ...prev,
      [reel.id]: {
        isLiked: nextState,
        count: Math.max(0, current.count + (nextState ? 1 : -1))
      }
    }));
    if (nextState) {
      setShowHeartBurst(true);
      setTimeout(() => setShowHeartBurst(false), 800);
    }
    try {
      const res = await api.toggleLikeReel(reel.id);
      setLikesState((prev) => ({
        ...prev,
        [reel.id]: { isLiked: res.isLiked, count: res.likesCount }
      }));
    } catch {
      setLikesState((prev) => ({ ...prev, [reel.id]: current }));
    }
  };

  const handleFollowToggle = async (targetUserId) => {
    if (!currentUser) {
      onRequireAuth?.();
      return;
    }
    if (!targetUserId || currentUser.id === targetUserId) return;
    const prevState = Boolean(followState[targetUserId]);
    setFollowState((prev) => ({ ...prev, [targetUserId]: !prevState }));
    try {
      const res = await api.toggleFollow(targetUserId);
      setFollowState((prev) => ({ ...prev, [targetUserId]: res.isFollowing }));
    } catch {
      setFollowState((prev) => ({ ...prev, [targetUserId]: prevState }));
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!currentUser) {
      onRequireAuth?.();
      return;
    }
    if (!activeCommentsReelId || !commentText.trim()) return;
    const text = commentText.trim();
    setCommentText("");
    try {
      const res = await api.addReelComment(activeCommentsReelId, text);
      if (res.comment) {
        setCommentsByReel((prev) => ({
          ...prev,
          [activeCommentsReelId]: [...(prev[activeCommentsReelId] || []), res.comment]
        }));
      }
    } catch (err) {
      console.error("Failed to post comment", err);
      setCommentText(text);
    }
  };

  const activeComments = activeCommentsReelId ? commentsByReel[activeCommentsReelId] || [] : [];

  if (!reels || reels.length === 0) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-8 text-center text-zinc-400">
        <p className="text-lg font-bold text-white mb-2">No reels yet</p>
        <p className="text-sm mb-4">Be the first to create a short vertical video on Pixora!</p>
        <button
          onClick={onOpenCreateReel}
          className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-sm cursor-pointer"
        >
          Create Reel
        </button>
      </div>
    );
  }

  return (
    <div className="relative w-full h-[calc(100vh-3.5rem)] md:h-screen flex justify-center bg-black overflow-hidden">
      {/* Vertical Snap Scroll Container */}
      <div
        ref={containerRef}
        onScroll={handleScroll}
        className="w-full max-w-[420px] h-full overflow-y-scroll snap-y snap-mandatory no-scrollbar relative"
      >
        {reels.map((reel, idx) => {
          const reelLikes = likesState[reel.id] || {
            isLiked: reel.isLiked || false,
            count: reel.likesCount || 0
          };
          const reelComments = commentsByReel[reel.id] || reel.comments || [];
          const isOwnReel = currentUser?.id === reel.userId;
          const isFollowingCreator = Boolean(followState[reel.userId]);

          return (
            <div
              key={reel.id}
              className="relative w-full h-full snap-start snap-always flex items-center justify-center bg-zinc-950 overflow-hidden"
            >
              {/* HTML5 Video */}
              <video
                ref={(el) => {
                  videoRefs.current[idx] = el;
                }}
                src={reel.videoUrl}
                poster={reel.thumbnailUrl}
                loop
                playsInline
                muted={isMuted}
                onClick={() => togglePlay(idx)}
                className="w-full h-full object-cover cursor-pointer"
              />

              {/* Gradient Overlays */}
              <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-black/85 pointer-events-none" />

              {/* Sound Toggle */}
              <button
                onClick={() => setIsMuted(!isMuted)}
                className="absolute top-4 right-4 z-20 p-2.5 rounded-full bg-black/50 backdrop-blur-md text-white hover:bg-black/70 transition-all cursor-pointer"
              >
                {isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
              </button>

              {!isPlaying && activeIndex === idx && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
                  <div className="w-16 h-16 rounded-full bg-black/60 backdrop-blur-md flex items-center justify-center">
                    <Play className="w-8 h-8 text-white ml-1" />
                  </div>
                </div>
              )}

              {/* Heart Burst Animation */}
              {showHeartBurst && activeIndex === idx && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-30">
                  <Heart className="w-28 h-28 text-rose-500 fill-rose-500 animate-heart-burst drop-shadow-2xl" />
                </div>
              )}

              {/* Right Side Action Bar (no floating blue avatar icon) */}
              <div className="absolute right-3 bottom-20 z-20 flex flex-col items-center gap-5">
                {/* Like */}
                <button
                  onClick={() => handleLike(reel)}
                  className="flex flex-col items-center group transition-transform active:scale-125 cursor-pointer"
                >
                  <div className="p-2.5 rounded-full bg-black/40 backdrop-blur-md group-hover:bg-black/60 transition-colors">
                    <Heart
                      className={`w-6 h-6 transition-colors ${
                        reelLikes.isLiked ? "text-rose-500 fill-rose-500" : "text-white"
                      }`}
                    />
                  </div>
                  <span className="text-[11px] font-bold text-white mt-1 drop-shadow">
                    {reelLikes.count.toLocaleString()}
                  </span>
                </button>

                {/* Comment */}
                <button
                  onClick={() => setActiveCommentsReelId(reel.id)}
                  className="flex flex-col items-center group cursor-pointer"
                >
                  <div className="p-2.5 rounded-full bg-black/40 backdrop-blur-md group-hover:bg-black/60 transition-colors">
                    <MessageCircle className="w-6 h-6 text-white" />
                  </div>
                  <span className="text-[11px] font-bold text-white mt-1 drop-shadow">
                    {(reelComments.length || reel.commentsCount || 0).toLocaleString()}
                  </span>
                </button>

                {/* Share */}
                <button
                  onClick={() => {
                    if (!currentUser) {
                      onRequireAuth?.();
                      return;
                    }
                    onShareToMessages?.(reel);
                  }}
                  className="flex flex-col items-center group cursor-pointer"
                >
                  <div className="p-2.5 rounded-full bg-black/40 backdrop-blur-md group-hover:bg-black/60 transition-colors">
                    <Send className="w-6 h-6 text-white" />
                  </div>
                  <span className="text-[11px] font-bold text-white mt-1 drop-shadow">
                    {(reel.sharesCount || 0).toLocaleString()}
                  </span>
                </button>

                {/* Bookmark */}
                <button className="flex flex-col items-center group cursor-pointer">
                  <div className="p-2.5 rounded-full bg-black/40 backdrop-blur-md group-hover:bg-black/60 transition-colors">
                    <Bookmark className="w-6 h-6 text-white" />
                  </div>
                </button>

                {/* Spinning Vinyl Record Disk */}
                <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-zinc-800 to-zinc-950 border-2 border-zinc-600 flex items-center justify-center animate-spin [animation-duration:4s] shadow-lg">
                  <div className="w-3 h-3 rounded-full bg-rose-500" />
                </div>
              </div>

              {/* Instagram-style Bottom Creator & Caption Section */}
              <div className="absolute left-4 right-16 bottom-5 z-20 text-left">
                <div className="flex items-center gap-2.5 mb-2.5">
                  <button
                    type="button"
                    onClick={() => onSelectUser(reel.username)}
                    className="flex items-center gap-2 min-w-0 cursor-pointer group"
                  >
                    <img
                      src={getAvatarUrl(reel.userAvatar, reel.userGender)}
                      alt={reel.username}
                      className="w-9 h-9 rounded-full object-cover ring-1 ring-white/80 bg-zinc-900 flex-shrink-0"
                    />
                    <div className="flex items-center gap-1 min-w-0">
                      <span className="font-bold text-white text-sm drop-shadow truncate group-hover:underline">
                        @{reel.username}
                      </span>
                      {reel.isVerified && (
                        <CheckCircle2 className="w-3.5 h-3.5 text-sky-400 fill-sky-400/20 flex-shrink-0" />
                      )}
                    </div>
                  </button>

                  {!isOwnReel && reel.userId && (
                    <button
                      type="button"
                      onClick={() => handleFollowToggle(reel.userId)}
                      className={`px-3 py-1 rounded-lg text-[11px] font-bold transition-colors flex-shrink-0 cursor-pointer border ${
                        isFollowingCreator
                          ? "bg-black/50 backdrop-blur-sm border-white/40 text-white hover:bg-black/70"
                          : "bg-rose-600 border-rose-500 text-white hover:bg-rose-500 shadow"
                      }`}
                    >
                      {isFollowingCreator ? "Following" : "Follow"}
                    </button>
                  )}
                </div>

                {/* Caption */}
                {reel.caption && (
                  <p className="text-xs text-white/95 leading-relaxed drop-shadow line-clamp-2 mb-2">
                    {reel.caption}
                  </p>
                )}

                {/* Audio Track Ticker */}
                <div className="flex items-center gap-2 text-xs text-zinc-300 drop-shadow">
                  <Music className="w-3.5 h-3.5 text-rose-400 flex-shrink-0 animate-pulse" />
                  <span className="truncate text-[11px] font-medium">
                    {reel.audioTrack?.title || "Original Sound"} •{" "}
                    {reel.audioTrack?.artist || reel.username}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Floating "Create Reel" Button */}
      <button
        onClick={onOpenCreateReel}
        className="hidden md:flex absolute top-6 right-8 items-center gap-2 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-rose-600 to-amber-600 text-white font-bold text-xs shadow-xl hover:scale-105 transition-transform z-30 cursor-pointer"
      >
        <Plus className="w-4 h-4" />
        Create Reel
      </button>

      {/* ================= Sliding Comments Drawer ================= */}
      {activeCommentsReelId && (
        <div
          className="absolute inset-0 z-40 bg-black/70 backdrop-blur-sm flex flex-col justify-end"
          onClick={() => setActiveCommentsReelId(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-zinc-950 border-t border-zinc-800 rounded-t-3xl max-h-[70vh] h-[500px] flex flex-col w-full max-w-[420px] mx-auto overflow-hidden animate-in slide-in-from-bottom duration-300"
          >
            <div className="flex items-center justify-between px-5 py-3 border-b border-zinc-800">
              <span className="font-bold text-sm text-white">Comments</span>
              <button
                onClick={() => setActiveCommentsReelId(null)}
                className="p-1 text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 p-4 overflow-y-auto space-y-4">
              {activeComments.length > 0 ? (
                activeComments.map((c) => (
                  <div key={c.id} className="flex items-start gap-3 text-xs">
                    <img
                      src={getAvatarUrl(c.userAvatar)}
                      alt={c.username}
                      className="w-7 h-7 rounded-full object-cover bg-zinc-900"
                    />
                    <div className="flex-1">
                      <span className="font-bold text-white mr-1.5">{c.username}</span>
                      <span className="text-zinc-300">{c.text}</span>
                      <div className="text-[10px] text-zinc-400 mt-1">Just now</div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center text-xs text-zinc-400 py-12">
                  No comments yet. Start the conversation!
                </div>
              )}
            </div>

            <form
              onSubmit={handleAddComment}
              className="p-3 border-t border-zinc-800 flex items-center gap-2 bg-zinc-900/60"
            >
              <input
                type="text"
                value={commentText}
                onFocus={(e) => {
                  if (!currentUser) {
                    e.target.blur();
                    onRequireAuth?.();
                  }
                }}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder={currentUser ? "Add a comment..." : "Log in to comment..."}
                className="flex-1 bg-zinc-900 border border-zinc-700/80 rounded-full px-4 py-2 text-xs text-white placeholder-zinc-400 focus:outline-none focus:border-rose-500"
              />
              <button
                type="submit"
                disabled={!commentText.trim()}
                className="px-3 py-2 bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white rounded-full text-xs font-bold transition-colors cursor-pointer"
              >
                Post
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export { ReelsView };
