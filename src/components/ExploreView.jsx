import { useState, useEffect } from "react";
import { Search, Heart, MessageCircle, Film, X } from "lucide-react";
import { api } from "../services/api";
import { PostCard } from "./PostCard";
const categories = [
  "For You",
  "Photography",
  "Design",
  "Travel",
  "Architecture",
  "Tokyo",
  "Cyberpunk",
  "Nature"
];
const ExploreView = ({
  currentUser,
  onSelectUser,
  onShareToMessages,
  onRequireAuth
}) => {
  const [posts, setPosts] = useState([]);
  const [activeCategory, setActiveCategory] = useState("For You");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedPost, setSelectedPost] = useState(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    loadExplorePosts();
  }, [activeCategory, searchQuery]);
  const loadExplorePosts = async () => {
    setLoading(true);
    try {
      const data = await api.getExplorePosts(activeCategory, searchQuery);
      setPosts(data);
    } catch (err) {
      console.error("Failed to load explore posts", err);
    } finally {
      setLoading(false);
    }
  };
  return <div className="w-full max-w-5xl mx-auto px-4 py-6">
      {
    /* Search Input Bar */
  }
      <div className="relative max-w-md mx-auto mb-6">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
        <input
    type="text"
    value={searchQuery}
    onChange={(e) => setSearchQuery(e.target.value)}
    placeholder="Search creators, hashtags, locations, User IDs..."
    className="w-full bg-zinc-900/90 border border-zinc-800 rounded-2xl pl-10 pr-4 py-2.5 text-sm text-white placeholder-zinc-400 focus:outline-none focus:border-rose-500 transition-colors shadow-inner"
  />
        {searchQuery && <button
    onClick={() => setSearchQuery("")}
    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white"
  >
            <X className="w-4 h-4" />
          </button>}
      </div>

      {
    /* Category Pills */
  }
      <div className="flex items-center gap-2 overflow-x-auto pb-4 mb-6 no-scrollbar">
        {categories.map((cat) => <button
    key={cat}
    onClick={() => setActiveCategory(cat)}
    className={`px-4 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${activeCategory === cat ? "bg-white text-black shadow-md" : "bg-zinc-900/80 text-zinc-400 hover:text-white hover:bg-zinc-800"}`}
  >
            {cat}
          </button>)}
      </div>

      {
    /* Grid of Posts */
  }
      {loading ? <div className="grid grid-cols-3 gap-2 md:gap-4">
          {[...Array(9)].map((_, i) => <div key={i} className="aspect-square bg-zinc-900/60 rounded-xl animate-pulse" />)}
        </div> : posts.length === 0 ? <div className="py-20 text-center text-zinc-400">
          <p className="text-base font-bold text-white mb-1">No results found</p>
          <p className="text-xs">Try searching for something else or browse categories.</p>
        </div> : <div className="grid grid-cols-3 gap-1 md:gap-3">
          {posts.map((post, idx) => {
    const isHighlighted = idx % 8 === 2;
    return <div
      key={post.id}
      onClick={() => setSelectedPost(post)}
      className={`relative group cursor-pointer overflow-hidden rounded-xl bg-zinc-950 ${isHighlighted ? "col-span-2 row-span-2 aspect-square" : "aspect-square"}`}
    >
                {post.mediaType === "video" ? <video
      src={post.mediaUrls[0]}
      className="w-full h-full object-cover"
      muted
      loop
    /> : <img
      src={post.mediaUrls[0]}
      alt={post.caption}
      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
    />}

                {
      /* Badge if video/carousel */
    }
                <div className="absolute top-2.5 right-2.5 z-10 text-white/90 drop-shadow">
                  {post.mediaType === "video" && <Film className="w-4 h-4" />}
                </div>

                {
      /* Hover Metrics Overlay */
    }
                <div className="absolute inset-0 bg-black/45 backdrop-blur-[2px] opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-6 text-white font-bold text-sm">
                  <div className="flex items-center gap-1.5">
                    <Heart className="w-5 h-5 fill-white" />
                    <span>{post.likesCount}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <MessageCircle className="w-5 h-5 fill-white" />
                    <span>{post.comments?.length || post.commentsCount || 0}</span>
                  </div>
                </div>
              </div>;
  })}
        </div>}

      {
    /* Selected Post Detail Modal */
  }
      {selectedPost && <div
    className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4"
    onClick={() => setSelectedPost(null)}
  >
          <div
    onClick={(e) => e.stopPropagation()}
    className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto"
  >
            <button
    onClick={() => setSelectedPost(null)}
    className="absolute -top-10 right-0 p-1 text-white hover:text-rose-400"
  >
              <X className="w-6 h-6" />
            </button>
            <PostCard
    post={selectedPost}
    currentUser={currentUser}
    onSelectUser={(u) => {
      setSelectedPost(null);
      onSelectUser(u);
    }}
    onShareToMessages={onShareToMessages}
    onRequireAuth={onRequireAuth}
  />
          </div>
        </div>}
    </div>;
};
export {
  ExploreView
};
