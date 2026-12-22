import { useState, useEffect } from "react";
import { Plus, UserPlus } from "lucide-react";
import { api } from "../services/api";
import { PostCard } from "./PostCard";
import { getAvatarUrl } from "../utils/avatar";
const HomeFeed = ({
  currentUser,
  onOpenStoryViewer,
  onOpenStoryCreator,
  onSelectUser,
  onOpenRegister,
  onShareToMessages,
  onOpenInfo,
  onRequireAuth
}) => {
  const [posts, setPosts] = useState([]);
  const [storyGroups, setStoryGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    loadFeed();
  }, []);
  const loadFeed = async () => {
    setLoading(true);
    try {
      const [feedPosts, stories] = await Promise.all([
        api.getPosts(),
        api.getStories()
      ]);
      setPosts(feedPosts);
      setStoryGroups(stories);
    } catch (err) {
      console.error("Failed to load feed", err);
    } finally {
      setLoading(false);
    }
  };
  const handlePostUpdate = (updatedPost) => {
    setPosts((prev) => prev.map((p) => p.id === updatedPost.id ? updatedPost : p));
  };
  const handlePostDelete = (deletedPostId) => {
    setPosts((prev) => prev.filter((p) => p.id !== deletedPostId));
  };
  const currentUserStoryGroup = storyGroups.find((g) => g.userId === currentUser?.id);
  return <div className="w-full max-w-5xl mx-auto flex justify-center gap-10 px-2 sm:px-4 py-4 md:py-6">
      {
    /* ================= MAIN COLUMN (Stories + Posts) ================= */
  }
      <div className="w-full max-w-[470px] flex flex-col items-center">
        {
    /* ================= STORIES TRAY ================= */
  }
        <div className="w-full bg-black border border-zinc-800/80 rounded-2xl p-3.5 mb-6 overflow-x-auto no-scrollbar shadow-sm">
          <div className="flex items-center gap-4 min-w-max">
            {
    /* Current User Story Item (+ button) */
  }
            <div className="flex flex-col items-center gap-1.5 cursor-pointer group">
              <div className="relative">
                <div
    onClick={() => {
      if (currentUserStoryGroup && currentUserStoryGroup.stories.length > 0) {
        const idx = storyGroups.findIndex((g) => g.userId === currentUser?.id);
        onOpenStoryViewer(idx !== -1 ? idx : 0);
      } else {
        onOpenStoryCreator();
      }
    }}
    className={`p-[2.5px] rounded-full transition-transform group-hover:scale-105 ${currentUserStoryGroup && currentUserStoryGroup.stories.length > 0 ? "pixora-ring" : "p-0"}`}
  >
                  <img
    src={getAvatarUrl(currentUser?.avatar)}
    alt="Your story"
    className="w-14 h-14 rounded-full object-cover ring-2 ring-black"
  />
                </div>

                {
    /* Plus badge to add story */
  }
                <button
    onClick={(e) => {
      e.stopPropagation();
      onOpenStoryCreator();
    }}
    className="absolute bottom-0 right-0 w-4 h-4 rounded-full bg-rose-600 text-white flex items-center justify-center ring-2 ring-black hover:bg-rose-500 transition-colors shadow"
  >
                  <Plus className="w-3 h-3 stroke-[3]" />
                </button>
              </div>
              <span className="text-[11px] text-zinc-300 font-medium truncate max-w-[64px]">
                Your Story
              </span>
            </div>

            {
    /* Other Users' Stories */
  }
            {storyGroups.filter((g) => g.userId !== currentUser?.id).map((group) => {
    const groupIdx = storyGroups.findIndex((g) => g.userId === group.userId);
    return <div
      key={group.userId}
      onClick={() => onOpenStoryViewer(groupIdx)}
      className="flex flex-col items-center gap-1.5 cursor-pointer group"
    >
                    <div className="relative">
                      <div
      className={`p-[2.5px] rounded-full transition-transform group-hover:scale-105 ${group.allViewed ? "ring-2 ring-zinc-700" : "pixora-ring"}`}
    >
                        <img
      src={getAvatarUrl(group.userAvatar)}
      alt={group.username}
      className="w-14 h-14 rounded-full object-cover ring-2 ring-black"
    />
                      </div>
                    </div>

                    <span className="text-[11px] text-zinc-300 font-medium truncate max-w-[64px]">
                      {group.username}
                    </span>
                  </div>;
  })}
          </div>
        </div>

        {
    /* ================= POSTS FEED ================= */
  }
        {loading ? <div className="w-full space-y-6">
            {[...Array(2)].map((_, i) => <div key={i} className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 space-y-4 animate-pulse">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-zinc-900" />
                  <div className="h-4 w-28 bg-zinc-900 rounded" />
                </div>
                <div className="w-full aspect-square bg-zinc-900 rounded-xl" />
              </div>)}
          </div> : posts.length === 0 ? <div className="py-20 text-center text-zinc-400">
            <p className="text-base font-bold text-white mb-2">No posts yet</p>
            <p className="text-xs">Follow creators or upload your first photo!</p>
          </div> : posts.map((post) => <PostCard
    key={post.id}
    post={post}
    currentUser={currentUser}
    onSelectUser={onSelectUser}
    onPostUpdate={handlePostUpdate}
    onDeletePost={handlePostDelete}
    onOpenStory={(uid) => {
      const sIdx = storyGroups.findIndex((g) => g.userId === uid);
      if (sIdx !== -1) onOpenStoryViewer(sIdx);
    }}
    onShareToMessages={onShareToMessages}
    onRequireAuth={onRequireAuth}
  />)}
      </div>

      {
    /* ================= RIGHT SIDEBAR (Desktop suggestions) ================= */
  }
      <div className="hidden lg:flex flex-col w-72 flex-shrink-0 pt-2 space-y-6 select-none">
        {
    /* Current user card */
  }
        <div className="flex items-center justify-between">
          {currentUser ? <div
    onClick={() => onSelectUser(currentUser.username)}
    className="flex items-center gap-3 cursor-pointer group"
  >
            <img
    src={getAvatarUrl(currentUser.avatar)}
    alt={currentUser.username}
    className="w-12 h-12 rounded-full object-cover ring-1 ring-zinc-800"
  />
            <div className="text-left">
              <div className="font-bold text-sm text-white group-hover:underline">
                {currentUser.username}
              </div>
              <div className="text-xs text-zinc-400 truncate max-w-[140px]">
                {currentUser.fullName}
              </div>
            </div>
          </div> : <div
    onClick={() => onRequireAuth?.()}
    className="flex items-center gap-3 cursor-pointer group"
  >
            <img
    src={getAvatarUrl()}
    alt="Guest"
    className="w-12 h-12 rounded-full object-cover ring-1 ring-zinc-800"
  />
            <div className="text-left">
              <div className="font-bold text-sm text-white group-hover:underline">
                Guest Viewer
              </div>
              <div className="text-xs text-rose-400 font-semibold">
                Please log in to continue.
              </div>
            </div>
          </div>}
        </div>

        {
    /* Register Account Card */
  }
        {onOpenRegister && <div
    onClick={onOpenRegister}
    className="p-3.5 rounded-2xl bg-zinc-900/60 border border-zinc-800 hover:border-zinc-700 cursor-pointer transition-all shadow-sm group"
  >
            <div className="flex items-center gap-2 mb-1.5">
              <UserPlus className="w-4 h-4 text-rose-400" />
              <span className="text-xs font-bold text-white group-hover:text-rose-400 transition-colors">
                Register New Account
              </span>
            </div>
            <p className="text-[11px] text-zinc-400 mb-2 leading-relaxed">
              Register with your Gmail ID, select Male/Female, and verify with a 6-digit OTP code.
            </p>
            <span className="text-[11px] font-bold text-rose-400 group-hover:underline flex items-center gap-1">
              Create Account →
            </span>
          </div>}

        {
    /* Pixora Footer Links */
  }
        <div className="text-[11px] text-zinc-400 space-y-2 pt-2">
          <div className="flex flex-wrap gap-x-2 gap-y-1">
            <button
    onClick={() => onOpenInfo?.("about")}
    className="hover:text-zinc-200 transition-colors cursor-pointer"
  >
              About
            </button>
            <span>•</span>
            <button
    onClick={() => onOpenInfo?.("help")}
    className="hover:text-zinc-200 transition-colors cursor-pointer"
  >
              Help
            </button>
            <span>•</span>
            <button
    onClick={() => onOpenInfo?.("privacy")}
    className="hover:text-zinc-200 transition-colors cursor-pointer"
  >
              Privacy
            </button>
            <span>•</span>
            <button
    onClick={() => onOpenInfo?.("terms")}
    className="hover:text-zinc-200 transition-colors cursor-pointer"
  >
              Terms
            </button>
          </div>
          <div className="text-zinc-500 font-medium">© 2026 PIXORA INC. ALL RIGHTS RESERVED.</div>
        </div>
      </div>
    </div>;
};
export {
  HomeFeed
};
