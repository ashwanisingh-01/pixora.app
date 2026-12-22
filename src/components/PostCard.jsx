import { useState, useRef } from "react";
import {
  Heart,
  MessageCircle,
  Send,
  Bookmark,
  MoreHorizontal,
  ChevronLeft,
  ChevronRight,
  Music,
  MapPin,
  CheckCircle2,
  Share2,
  Copy,
  Trash2,
  RefreshCw
} from "lucide-react";
import { api } from "../services/api";
import { getAvatarUrl } from "../utils/avatar";
const PostCard = ({
  post,
  currentUser,
  onSelectUser,
  onPostUpdate,
  onDeletePost,
  onOpenStory,
  onShareToMessages,
  onRequireAuth
}) => {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isLiked, setIsLiked] = useState(post.isLiked || false);
  const [likesCount, setLikesCount] = useState(post.likesCount);
  const [isSaved, setIsSaved] = useState(post.isSaved || false);
  const [showHeartBurst, setShowHeartBurst] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [comments, setComments] = useState(post.comments || []);
  const [showAllComments, setShowAllComments] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [isExpandedCaption, setIsExpandedCaption] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteError, setDeleteError] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const commentInputRef = useRef(null);
  const lastTapRef = useRef(0);
  const isOwner = currentUser && (currentUser.id === post.userId || currentUser.username.toLowerCase() === post.username.toLowerCase());
  const handleOpenDelete = () => {
    setShowMenu(false);
    if (!currentUser) {
      onRequireAuth?.();
      return;
    }
    setDeleteError(null);
    setShowDeleteModal(true);
  };
  const handleConfirmDelete = async () => {
    if (!currentUser) {
      onRequireAuth?.();
      return;
    }
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await api.deletePost(post.id);
      setShowDeleteModal(false);
      onDeletePost?.(post.id);
    } catch (err) {
      setDeleteError(err.message || "Failed to delete post from database");
      setIsDeleting(false);
    }
  };
  const performLike = async () => {
    const nextState = !isLiked;
    setIsLiked(nextState);
    setLikesCount((prev) => prev + (nextState ? 1 : -1));
    try {
      const res = await api.toggleLikePost(post.id);
      setIsLiked(res.isLiked);
      setLikesCount(res.likesCount);
    } catch (e) {
      setIsLiked(!nextState);
      setLikesCount((prev) => prev + (!nextState ? 1 : -1));
    }
  };
  const handleLike = () => {
    if (!currentUser) {
      onRequireAuth?.();
      return;
    }
    performLike();
  };
  const performSave = async () => {
    const nextState = !isSaved;
    setIsSaved(nextState);
    try {
      const res = await api.toggleSavePost(post.id);
      setIsSaved(res.isSaved);
    } catch {
      setIsSaved(!nextState);
    }
  };
  const handleSave = () => {
    if (!currentUser) {
      onRequireAuth?.();
      return;
    }
    performSave();
  };
  const handleDoubleTap = () => {
    const now = Date.now();
    if (now - lastTapRef.current < 300) {
      if (!currentUser) {
        onRequireAuth?.();
        lastTapRef.current = now;
        return;
      }
      if (!isLiked) {
        performLike();
      }
      setShowHeartBurst(true);
      setTimeout(() => setShowHeartBurst(false), 900);
    }
    lastTapRef.current = now;
  };
  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!currentUser) {
      onRequireAuth?.();
      return;
    }
    if (!commentText.trim()) return;
    const text = commentText.trim();
    setCommentText("");
    try {
      const res = await api.addComment(post.id, text);
      if (res.comment) {
        setComments((prev) => [...prev, res.comment]);
      }
    } catch (err) {
      console.error("Failed to post comment", err);
      setCommentText(text);
    }
  };
  const handleCopyLink = () => {
    navigator.clipboard.writeText(`${window.location.origin}/#post-${post.id}`);
    setCopiedLink(true);
    setTimeout(() => {
      setCopiedLink(false);
      setShowMenu(false);
    }, 1500);
  };
  const quickEmojis = ["\u2764\uFE0F", "\u{1F525}", "\u2728", "\u{1F44F}", "\u{1F60D}"];
  return <article className="bg-black border border-zinc-800/80 rounded-2xl overflow-hidden mb-6 max-w-[470px] w-full mx-auto shadow-sm">
      {
    /* Header */
  }
      <div className="flex items-center justify-between px-3.5 py-3">
        <div className="flex items-center gap-3">
          <div
    onClick={() => onOpenStory ? onOpenStory(post.userId) : onSelectUser(post.username)}
    className="p-[2px] rounded-full pixora-ring cursor-pointer hover:scale-105 transition-transform"
  >
            <img
    src={getAvatarUrl(post.userAvatar)}
    alt={post.username}
    className="w-8 h-8 rounded-full object-cover ring-2 ring-black"
  />
          </div>

          <div className="flex flex-col">
            <div className="flex items-center gap-1.5">
              <span
    onClick={() => onSelectUser(post.username)}
    className="font-bold text-sm text-white hover:underline cursor-pointer tracking-tight"
  >
                {post.username}
              </span>
              {post.isVerified && <CheckCircle2 className="w-3.5 h-3.5 text-sky-400 fill-sky-400/20" />}
            </div>

            {post.location && <span className="text-[11px] text-zinc-400 flex items-center gap-0.5 truncate max-w-[200px]">
                <MapPin className="w-2.5 h-2.5 flex-shrink-0" />
                {post.location}
              </span>}
          </div>
        </div>

        <div className="relative">
          <button
    onClick={() => setShowMenu(!showMenu)}
    className="p-1.5 text-zinc-400 hover:text-white rounded-full hover:bg-zinc-900 transition-colors"
  >
            <MoreHorizontal className="w-5 h-5" />
          </button>

          {
    /* Options Dropdown */
  }
          {showMenu && <div className="absolute right-0 top-8 w-48 bg-zinc-900 border border-zinc-800 rounded-xl shadow-2xl py-1.5 z-30 text-sm">
              <button
    onClick={handleCopyLink}
    className="w-full flex items-center gap-2.5 px-3 py-2 text-zinc-300 hover:bg-zinc-800 hover:text-white text-left"
  >
                <Copy className="w-4 h-4" />
                {copiedLink ? "Link Copied!" : "Copy Link"}
              </button>
              <button
    onClick={() => {
      setShowMenu(false);
      if (!currentUser) {
        onRequireAuth?.();
        return;
      }
      onShareToMessages?.(post);
    }}
    className="w-full flex items-center gap-2.5 px-3 py-2 text-zinc-300 hover:bg-zinc-800 hover:text-white text-left"
  >
                <Share2 className="w-4 h-4" />
                Share to Direct
              </button>
              {isOwner && <button
    onClick={handleOpenDelete}
    className="w-full flex items-center gap-2.5 px-3 py-2 text-red-400 hover:bg-red-950/40 hover:text-red-300 text-left font-semibold border-t border-zinc-800/80 cursor-pointer"
  >
                  <Trash2 className="w-4 h-4 text-red-400" />
                  Delete Post
                </button>}
              <button
    onClick={() => setShowMenu(false)}
    className="w-full flex items-center gap-2.5 px-3 py-2 text-zinc-400 hover:bg-zinc-800 text-left border-t border-zinc-800 cursor-pointer"
  >
                Cancel
              </button>
            </div>}
        </div>
      </div>

      {
    /* Media with Double-tap Heart */
  }
      <div
    className="relative bg-zinc-950 aspect-square overflow-hidden select-none cursor-pointer flex items-center justify-center"
    onClick={handleDoubleTap}
  >
        {post.mediaType === "video" ? <video
    src={post.mediaUrls[0]}
    controls
    playsInline
    className="w-full h-full object-cover"
  /> : <img
    src={post.mediaUrls[currentSlide]}
    alt="post media"
    className="w-full h-full object-cover transition-opacity duration-300"
    style={{
      filter: post.filter ? `${post.filter}` : void 0
    }}
  />}

        {
    /* Carousel arrows */
  }
        {post.mediaUrls.length > 1 && <>
            {currentSlide > 0 && <button
    onClick={(e) => {
      e.stopPropagation();
      setCurrentSlide((prev) => prev - 1);
    }}
    className="absolute left-2.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-black/60 backdrop-blur-md text-white flex items-center justify-center hover:bg-black/80 transition-all shadow-md"
  >
                <ChevronLeft className="w-4 h-4" />
              </button>}

            {currentSlide < post.mediaUrls.length - 1 && <button
    onClick={(e) => {
      e.stopPropagation();
      setCurrentSlide((prev) => prev + 1);
    }}
    className="absolute right-2.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-black/60 backdrop-blur-md text-white flex items-center justify-center hover:bg-black/80 transition-all shadow-md"
  >
                <ChevronRight className="w-4 h-4" />
              </button>}

            {
    /* Slide Dots Indicator */
  }
            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/40 backdrop-blur-sm">
              {post.mediaUrls.map((_, idx) => <div
    key={idx}
    className={`w-1.5 h-1.5 rounded-full transition-all ${idx === currentSlide ? "w-2 bg-rose-500" : "bg-white/50"}`}
  />)}
            </div>
          </>}

        {
    /* Animated Double Tap Heart Burst */
  }
        {showHeartBurst && <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
            <Heart className="w-24 h-24 text-rose-500 fill-rose-500 filter drop-shadow-lg animate-heart-burst" />
          </div>}
      </div>

      {
    /* Action Row */
  }
      <div className="px-3.5 pt-3 pb-1">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-3.5">
            <button
    onClick={handleLike}
    className="group p-0.5 transition-transform active:scale-125"
  >
              <Heart
    className={`w-6 h-6 transition-colors duration-200 ${isLiked ? "text-rose-500 fill-rose-500 scale-105" : "text-zinc-200 group-hover:text-zinc-400"}`}
  />
            </button>

            <button
    onClick={() => {
      if (!currentUser) {
        onRequireAuth?.();
        return;
      }
      commentInputRef.current?.focus();
    }}
    className="p-0.5 text-zinc-200 hover:text-zinc-400 transition-colors"
  >
              <MessageCircle className="w-6 h-6" />
            </button>

            <button
    onClick={() => {
      if (!currentUser) {
        onRequireAuth?.();
        return;
      }
      onShareToMessages?.(post);
    }}
    className="p-0.5 text-zinc-200 hover:text-zinc-400 transition-colors"
  >
              <Send className="w-6 h-6" />
            </button>
          </div>

          <button
    onClick={handleSave}
    className="p-0.5 transition-transform active:scale-125"
  >
            <Bookmark
    className={`w-6 h-6 ${isSaved ? "text-white fill-white" : "text-zinc-200 hover:text-zinc-400"}`}
  />
          </button>
        </div>

        {
    /* Likes Count */
  }
        <div className="font-bold text-sm text-zinc-100 mb-1">
          {likesCount.toLocaleString()} {likesCount === 1 ? "like" : "likes"}
        </div>

        {
    /* Caption */
  }
        <div className="text-sm text-zinc-200 leading-snug mb-1">
          <span
    onClick={() => onSelectUser(post.username)}
    className="font-bold text-white hover:underline cursor-pointer mr-2"
  >
            {post.username}
          </span>
          {isExpandedCaption || post.caption.length <= 90 ? <span>{post.caption}</span> : <span>
              {post.caption.substring(0, 90)}...{" "}
              <button
    onClick={() => setIsExpandedCaption(true)}
    className="text-zinc-400 hover:text-zinc-200 font-medium text-xs ml-1"
  >
                more
              </button>
            </span>}
        </div>

        {
    /* Music Track Badge */
  }
        {post.musicTrack && <div className="flex items-center gap-1.5 text-xs text-zinc-400 my-1">
            <Music className="w-3 h-3 text-rose-400" />
            <span className="truncate">{post.musicTrack}</span>
          </div>}

        {
    /* Comments Count / Toggle */
  }
        {comments.length > 0 && <button
    onClick={() => setShowAllComments(!showAllComments)}
    className="text-xs text-zinc-400 hover:text-zinc-300 font-medium my-1 block"
  >
            {showAllComments ? "Hide comments" : `View all ${comments.length} ${comments.length === 1 ? "comment" : "comments"}`}
          </button>}

        {
    /* Comments List */
  }
        {showAllComments && comments.length > 0 && <div className="flex flex-col gap-1.5 my-2 max-h-48 overflow-y-auto pr-1">
            {comments.map((c) => <div key={c.id} className="flex items-start justify-between text-xs text-zinc-300">
                <div>
                  <span
    onClick={() => onSelectUser(c.username)}
    className="font-bold text-white hover:underline cursor-pointer mr-1.5"
  >
                    {c.username}
                  </span>
                  <span>{c.text}</span>
                </div>
                <button className="text-zinc-400 hover:text-rose-500 ml-2">
                  <Heart className="w-3 h-3" />
                </button>
              </div>)}
          </div>}

        {
    /* Timestamp */
  }
        <div className="text-[10px] text-zinc-400 uppercase tracking-wider my-1">
          {new Date(post.createdAt).toLocaleDateString(void 0, {
    month: "short",
    day: "numeric"
  })}
        </div>
      </div>

      {
    /* Inline Quick Comment Input */
  }
      <form
    onSubmit={handleAddComment}
    className="flex items-center gap-2 px-3.5 py-2.5 border-t border-zinc-900 bg-zinc-950/60"
  >
        <input
    ref={commentInputRef}
    type="text"
    value={commentText}
    onFocus={() => {
      if (!currentUser) {
        commentInputRef.current?.blur();
        onRequireAuth?.();
      }
    }}
    onChange={(e) => setCommentText(e.target.value)}
    placeholder={currentUser ? "Add a comment..." : "Log in to comment..."}
    className="flex-1 bg-transparent text-sm text-white placeholder-zinc-400 focus:outline-none"
  />

        {commentText.trim() ? <button
    type="submit"
    className="text-rose-500 font-bold text-xs hover:text-rose-400 transition-colors uppercase tracking-wide"
  >
            Post
          </button> : <div className="flex items-center gap-1.5">
            {quickEmojis.map((emoji) => <button
    key={emoji}
    type="button"
    onClick={() => {
      if (!currentUser) {
        onRequireAuth?.();
        return;
      }
      setCommentText((prev) => prev + emoji);
    }}
    className="hover:scale-125 transition-transform text-sm select-none"
  >
                {emoji}
              </button>)}
          </div>}
      </form>

      {
    /* In-app Delete Confirmation Modal (no window.confirm/alert) */
  }
      {showDeleteModal && <div
    className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
    onClick={(e) => {
      e.stopPropagation();
      if (!isDeleting) setShowDeleteModal(false);
    }}
  >
          <div
    className="w-full max-w-sm bg-zinc-950 border border-zinc-800 rounded-3xl p-6 shadow-2xl text-center space-y-4"
    onClick={(e) => e.stopPropagation()}
  >
            <div className="w-12 h-12 rounded-2xl bg-red-950/60 border border-red-800/60 flex items-center justify-center text-red-400 mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-bold text-base text-white">Delete Post?</h3>
              <p className="text-xs text-zinc-400 mt-1.5 leading-relaxed">
                Are you sure you want to delete this post? It will be permanently removed from the database and feed.
              </p>
            </div>

            {deleteError && <div className="p-2.5 bg-red-950/60 border border-red-800/60 rounded-xl text-xs text-red-300">
                {deleteError}
              </div>}

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
    type="button"
    disabled={isDeleting}
    onClick={() => setShowDeleteModal(false)}
    className="py-2.5 px-4 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-300 font-semibold text-xs transition-colors cursor-pointer disabled:opacity-50"
  >
                Cancel
              </button>
              <button
    type="button"
    disabled={isDeleting}
    onClick={handleConfirmDelete}
    className="py-2.5 px-4 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
  >
                {isDeleting ? <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Deleting...</span>
                  </> : <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </>}
              </button>
            </div>
          </div>
        </div>}
    </article>;
};
export {
  PostCard
};
