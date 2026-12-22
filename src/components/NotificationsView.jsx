import { useState, useEffect } from "react";
import { Heart, MessageCircle, UserPlus, Sparkles, CheckCheck } from "lucide-react";
import { api } from "../services/api";
import { getAvatarUrl } from "../utils/avatar";
const NotificationsView = ({
  currentUser,
  onSelectUser,
  onRequireAuth
}) => {
  const [notifications, setNotifications] = useState([]);
  const [filter, setFilter] = useState("all");
  const [followingMap, setFollowingMap] = useState({});
  useEffect(() => {
    if (!currentUser) return;
    loadNotifications();
  }, [currentUser]);
  const loadNotifications = async () => {
    try {
      const list = await api.getNotifications();
      setNotifications(list);
    } catch (err) {
      console.error("Failed to load notifications", err);
    }
  };
  const handleMarkAllRead = async () => {
    if (!currentUser) {
      onRequireAuth?.();
      return;
    }
    try {
      await api.markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch (err) {
      console.error(err);
    }
  };
  const handleFollowBack = async (userId) => {
    if (!currentUser) {
      onRequireAuth?.();
      return;
    }
    try {
      const res = await api.toggleFollow(userId);
      setFollowingMap((prev) => ({ ...prev, [userId]: res.isFollowing }));
    } catch (err) {
      console.error(err);
    }
  };
  if (!currentUser) {
    return <div className="w-full max-w-md mx-auto py-24 px-4 text-center">
        <div className="w-16 h-16 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center mx-auto mb-4">
          <Heart className="w-7 h-7 text-rose-500" />
        </div>
        <h3 className="text-xl font-bold text-white mb-2">Please log in to continue.</h3>
        <p className="text-xs text-zinc-400 mb-6">
          Sign in to view your likes, comments, and follower notifications.
        </p>
        <button
      onClick={() => onRequireAuth?.()}
      className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs transition-colors cursor-pointer"
    >
          Log In
        </button>
      </div>;
  }
  const filtered = notifications.filter((n) => {
    if (filter === "likes") return n.type === "like";
    if (filter === "comments") return n.type === "comment";
    if (filter === "follows") return n.type === "follow";
    return true;
  });
  return <div className="w-full max-w-2xl mx-auto px-4 py-6">
      {
    /* Header */
  }
      <div className="flex items-center justify-between mb-6 pb-4 border-b border-zinc-800">
        <div>
          <h2 className="text-xl font-bold text-white">Notifications</h2>
          <p className="text-xs text-zinc-400">Activity and interactions on your profile</p>
        </div>

        <button
    onClick={handleMarkAllRead}
    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-xs font-semibold text-rose-400 transition-colors"
  >
          <CheckCheck className="w-3.5 h-3.5" />
          Mark all as read
        </button>
      </div>

      {
    /* Filter Chips */
  }
      <div className="flex items-center gap-2 mb-6 overflow-x-auto no-scrollbar">
        {["all", "likes", "comments", "follows"].map((tab) => <button
    key={tab}
    onClick={() => setFilter(tab)}
    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold capitalize transition-colors ${filter === tab ? "bg-rose-600 text-white shadow-md" : "bg-zinc-900 text-zinc-400 hover:text-white"}`}
  >
            {tab}
          </button>)}
      </div>

      {
    /* List */
  }
      <div className="space-y-3">
        {filtered.length === 0 ? <div className="text-center py-16 text-zinc-400 text-xs">
            No notifications in this category yet.
          </div> : filtered.map((n) => <div
    key={n.id}
    className={`flex items-center justify-between p-3.5 rounded-2xl border transition-colors ${n.isRead ? "bg-zinc-950 border-zinc-900" : "bg-zinc-900/60 border-zinc-800 shadow-sm"}`}
  >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="relative cursor-pointer flex-shrink-0" onClick={() => onSelectUser(n.sender.username)}>
                  <img
    src={getAvatarUrl(n.sender.avatar)}
    alt={n.sender.username}
    className="w-11 h-11 rounded-full object-cover ring-1 ring-zinc-800"
  />
                  <div
    className={`absolute -bottom-1 -right-1 p-1 rounded-full text-white text-[10px] ${n.type === "like" ? "bg-rose-600" : n.type === "comment" ? "bg-sky-600" : "bg-emerald-600"}`}
  >
                    {n.type === "like" && <Heart className="w-2.5 h-2.5 fill-white" />}
                    {n.type === "comment" && <MessageCircle className="w-2.5 h-2.5 fill-white" />}
                    {n.type === "follow" && <UserPlus className="w-2.5 h-2.5" />}
                    {n.type === "mention" && <Sparkles className="w-2.5 h-2.5" />}
                  </div>
                </div>

                <div className="text-xs text-zinc-300 min-w-0">
                  <p className="leading-snug">
                    <span
    onClick={() => onSelectUser(n.sender.username)}
    className="font-bold text-white hover:underline cursor-pointer mr-1"
  >
                      {n.sender.username}
                    </span>
                    <span>{n.text}</span>
                  </p>
                  <span className="text-[10px] text-zinc-400 mt-1 block">
                    {new Date(n.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </span>
                </div>
              </div>

              {
    /* Action: follow back or post thumbnail */
  }
              {n.type === "follow" ? <button
    onClick={() => handleFollowBack(n.sender.id)}
    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex-shrink-0 ${followingMap[n.sender.id] ? "bg-zinc-800 text-zinc-300" : "bg-rose-600 hover:bg-rose-500 text-white shadow-md"}`}
  >
                  {followingMap[n.sender.id] ? "Following" : "Follow Back"}
                </button> : n.postThumbnail ? <div className="w-11 h-11 rounded-xl overflow-hidden flex-shrink-0 border border-zinc-800">
                  <img src={n.postThumbnail} alt="post" className="w-full h-full object-cover" />
                </div> : null}
            </div>)}
      </div>
    </div>;
};
export {
  NotificationsView
};
