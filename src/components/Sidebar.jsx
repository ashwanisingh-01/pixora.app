import {
  Home,
  Compass,
  Film,
  Send,
  Heart,
  PlusSquare,
  Users
} from "lucide-react";
import { PixoraLogo } from "./PixoraLogo";
import { UserPlus } from "lucide-react";
import { getAvatarUrl } from "../utils/avatar";
const Sidebar = ({
  activeTab,
  setActiveTab,
  currentUser,
  unreadMessagesCount,
  unreadNotificationsCount,
  onOpenCreate,
  onOpenRegister,
  onOpenSwitchAccount
}) => {
  return <>
      {
    /* ================= DESKTOP SIDEBAR ================= */
  }
      <aside className="hidden md:flex flex-col justify-between w-64 xl:w-72 h-screen sticky top-0 border-r border-zinc-800/80 bg-black/95 backdrop-blur-md px-4 py-6 z-40 select-none">
        <div className="flex flex-col gap-8">
          {
    /* Logo */
  }
          <div className="px-3 pt-2" onClick={() => setActiveTab("home")}>
            <PixoraLogo size="md" />
          </div>

          {
    /* Navigation Links */
  }
          <nav className="flex flex-col gap-1.5">
            <button
    onClick={() => setActiveTab("home")}
    className={`flex items-center gap-4 px-3.5 py-3 rounded-xl transition-all duration-200 group text-left ${activeTab === "home" ? "bg-zinc-900 text-white font-bold" : "text-zinc-400 hover:text-white hover:bg-zinc-900/60 font-medium"}`}
  >
              <Home className={`w-6 h-6 transition-transform group-hover:scale-110 ${activeTab === "home" ? "text-rose-500 fill-rose-500" : ""}`} />
              <span className="text-[15px]">Home</span>
            </button>

            <button
    onClick={() => setActiveTab("explore")}
    className={`flex items-center gap-4 px-3.5 py-3 rounded-xl transition-all duration-200 group text-left ${activeTab === "explore" ? "bg-zinc-900 text-white font-bold" : "text-zinc-400 hover:text-white hover:bg-zinc-900/60 font-medium"}`}
  >
              <Compass className={`w-6 h-6 transition-transform group-hover:scale-110 ${activeTab === "explore" ? "text-rose-500" : ""}`} />
              <span className="text-[15px]">Explore</span>
            </button>

            <button
    onClick={() => setActiveTab("reels")}
    className={`flex items-center gap-4 px-3.5 py-3 rounded-xl transition-all duration-200 group text-left ${activeTab === "reels" ? "bg-zinc-900 text-white font-bold" : "text-zinc-400 hover:text-white hover:bg-zinc-900/60 font-medium"}`}
  >
              <Film className={`w-6 h-6 transition-transform group-hover:scale-110 ${activeTab === "reels" ? "text-rose-500" : ""}`} />
              <span className="text-[15px]">Reels</span>
            </button>

            <button
    onClick={() => setActiveTab("messages")}
    className={`flex items-center gap-4 px-3.5 py-3 rounded-xl transition-all duration-200 group text-left relative ${activeTab === "messages" ? "bg-zinc-900 text-white font-bold" : "text-zinc-400 hover:text-white hover:bg-zinc-900/60 font-medium"}`}
  >
              <div className="relative">
                <Send className={`w-6 h-6 transition-transform group-hover:scale-110 ${activeTab === "messages" ? "text-rose-500 fill-rose-500" : ""}`} />
                {currentUser && unreadMessagesCount > 0 && <span className="absolute -top-1.5 -right-2 bg-rose-600 text-white text-[11px] font-bold px-1.5 py-0.2 rounded-full min-w-4 text-center">
                    {unreadMessagesCount}
                  </span>}
              </div>
              <span className="text-[15px]">Messages</span>
            </button>

            <button
    onClick={() => setActiveTab("notifications")}
    className={`flex items-center gap-4 px-3.5 py-3 rounded-xl transition-all duration-200 group text-left relative ${activeTab === "notifications" ? "bg-zinc-900 text-white font-bold" : "text-zinc-400 hover:text-white hover:bg-zinc-900/60 font-medium"}`}
  >
              <div className="relative">
                <Heart className={`w-6 h-6 transition-transform group-hover:scale-110 ${activeTab === "notifications" ? "text-rose-500 fill-rose-500" : ""}`} />
                {currentUser && unreadNotificationsCount > 0 && <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-rose-500 rounded-full ring-2 ring-black" />}
              </div>
              <span className="text-[15px]">Notifications</span>
            </button>

            <button
    onClick={onOpenCreate}
    className="flex items-center gap-4 px-3.5 py-3 rounded-xl text-zinc-400 hover:text-white hover:bg-zinc-900/60 font-medium transition-all duration-200 group text-left"
  >
              <PlusSquare className="w-6 h-6 transition-transform group-hover:scale-110 text-rose-400" />
              <span className="text-[15px]">Create</span>
            </button>

            <button
    onClick={() => {
      if (!currentUser && onOpenRegister) {
        onOpenRegister();
      } else {
        setActiveTab("profile");
      }
    }}
    className={`flex items-center gap-4 px-3.5 py-3 rounded-xl transition-all duration-200 group text-left ${activeTab === "profile" ? "bg-zinc-900 text-white font-bold" : "text-zinc-400 hover:text-white hover:bg-zinc-900/60 font-medium"}`}
  >
              <div className="relative">
                <img
    src={getAvatarUrl(currentUser?.avatar, currentUser?.gender)}
    alt={currentUser?.username || "Profile"}
    className={`w-7 h-7 rounded-full object-cover transition-transform group-hover:scale-105 ${activeTab === "profile" ? "ring-2 ring-rose-500" : "ring-1 ring-zinc-700"}`}
  />
              </div>
              <span className="text-[15px]">{currentUser ? "Profile" : "Log In / Register"}</span>
            </button>


          </nav>
        </div>

        {
    /* Footer controls: Current User Profile, Switch Account & Register */
  }
        <div className="flex flex-col gap-2 pt-4 border-t border-zinc-800/60">
          {currentUser ? <button
    onClick={() => setActiveTab("profile")}
    className="flex items-center justify-between w-full px-3.5 py-2.5 rounded-xl text-zinc-400 hover:text-white hover:bg-zinc-900/80 transition-all text-sm group cursor-pointer"
  >
              <div className="flex items-center gap-3">
                <img
    src={getAvatarUrl(currentUser?.avatar, currentUser?.gender)}
    alt={currentUser?.username}
    className="w-8 h-8 rounded-full object-cover ring-1 ring-zinc-700"
  />
                <div className="flex flex-col text-left">
                  <span className="text-xs text-zinc-400">Signed in as</span>
                  <span className="text-sm font-semibold text-white">@{currentUser?.username}</span>
                </div>
              </div>
              <span className="text-xs text-rose-400 font-medium">Profile</span>
            </button> : <div className="p-3 rounded-2xl bg-zinc-900/80 border border-zinc-800 text-left">
              <span className="text-[11px] font-semibold text-zinc-400 block mb-2">You are currently logged out</span>
              <button
    onClick={onOpenRegister}
    className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-500 hover:to-amber-500 text-white font-bold text-xs shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer"
  >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Log In / Register</span>
              </button>
            </div>}

          <div className="grid grid-cols-2 gap-1.5">
            {onOpenSwitchAccount && currentUser && <button
    onClick={onOpenSwitchAccount}
    className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 hover:border-zinc-700 text-xs font-semibold text-zinc-300 hover:text-white transition-all shadow-sm cursor-pointer"
    title="Switch between accounts"
  >
                <Users className="w-3.5 h-3.5 text-zinc-400" />
                <span>Switch Account</span>
              </button>}

            {onOpenRegister && currentUser && <button
    onClick={onOpenRegister}
    className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl bg-rose-950/30 hover:bg-rose-900/40 border border-rose-800/40 hover:border-rose-600/50 text-xs font-semibold text-rose-300 hover:text-white transition-all shadow-sm cursor-pointer"
    title="Register with Gmail & OTP"
  >
                <UserPlus className="w-3.5 h-3.5 text-rose-400" />
                <span>Register</span>
              </button>}
          </div>
        </div>
      </aside>

      {
    /* ================= MOBILE TOP BAR ================= */
  }
      <header className="md:hidden fixed top-0 left-0 right-0 h-14 bg-black/90 backdrop-blur-md border-b border-zinc-900 flex items-center justify-between px-4 z-40">
        <div onClick={() => setActiveTab("home")}>
          <PixoraLogo size="sm" />
        </div>

        <div className="flex items-center gap-2">
          {onOpenSwitchAccount && currentUser && <button
    onClick={onOpenSwitchAccount}
    className="p-1.5 text-zinc-300 hover:text-white bg-zinc-900/80 rounded-lg border border-zinc-800 flex items-center gap-1 text-[11px] font-semibold px-2 cursor-pointer"
    title="Switch account"
  >
              <Users className="w-3.5 h-3.5 text-zinc-400" />
              <span>Accounts</span>
            </button>}

          {onOpenRegister && <button
    onClick={onOpenRegister}
    className="p-1.5 text-rose-400 hover:text-rose-300 bg-rose-950/40 rounded-lg border border-rose-800/50 flex items-center gap-1 text-[11px] font-bold px-2 cursor-pointer"
  >
              <UserPlus className="w-3.5 h-3.5" />
              <span>{currentUser ? "Register" : "Log In"}</span>
            </button>}



          <button
    onClick={() => setActiveTab("notifications")}
    className="relative p-1.5 text-zinc-300 hover:text-white"
  >
            <Heart className="w-6 h-6" />
            {currentUser && unreadNotificationsCount > 0 && <span className="absolute top-1 right-1 w-2.5 h-2.5 bg-rose-500 rounded-full" />}
          </button>

          <button
    onClick={() => setActiveTab("messages")}
    className="relative p-1.5 text-zinc-300 hover:text-white"
  >
            <Send className="w-6 h-6" />
            {currentUser && unreadMessagesCount > 0 && <span className="absolute -top-1 -right-1 bg-rose-600 text-white text-[10px] font-bold px-1.5 rounded-full">
                {unreadMessagesCount}
              </span>}
          </button>
        </div>
      </header>

      {
    /* ================= MOBILE BOTTOM BAR ================= */
  }
      <nav className="md:hidden fixed bottom-0 left-0 right-0 h-14 bg-black/95 backdrop-blur-lg border-t border-zinc-900 flex items-center justify-around px-2 z-40">
        <button
    onClick={() => setActiveTab("home")}
    className={`p-2 transition-colors ${activeTab === "home" ? "text-white" : "text-zinc-400"}`}
  >
          <Home className={`w-6 h-6 ${activeTab === "home" ? "text-rose-500 fill-rose-500" : ""}`} />
        </button>

        <button
    onClick={() => setActiveTab("explore")}
    className={`p-2 transition-colors ${activeTab === "explore" ? "text-white" : "text-zinc-400"}`}
  >
          <Compass className={`w-6 h-6 ${activeTab === "explore" ? "text-rose-500" : ""}`} />
        </button>

        <button
    onClick={onOpenCreate}
    className="p-1.5 rounded-xl bg-gradient-to-tr from-rose-500 to-amber-500 text-white shadow-md active:scale-95 transition-transform"
  >
          <PlusSquare className="w-6 h-6" />
        </button>

        <button
    onClick={() => setActiveTab("reels")}
    className={`p-2 transition-colors ${activeTab === "reels" ? "text-white" : "text-zinc-400"}`}
  >
          <Film className={`w-6 h-6 ${activeTab === "reels" ? "text-rose-500" : ""}`} />
        </button>

        <button
    onClick={() => setActiveTab("profile")}
    className="p-2 transition-transform active:scale-95"
  >
          <img
    src={getAvatarUrl(currentUser?.avatar, currentUser?.gender)}
    alt="profile"
    className={`w-6 h-6 rounded-full object-cover ${activeTab === "profile" ? "ring-2 ring-rose-500" : "ring-1 ring-zinc-700"}`}
  />
        </button>
      </nav>
    </>;
};
export {
  Sidebar
};
