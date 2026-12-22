import { useState, useEffect, useRef, useCallback } from "react";
import { api, setUnauthorizedHandler } from "./services/api";
import { Sidebar } from "./components/Sidebar";
import { HomeFeed } from "./components/HomeFeed";
import { ExploreView } from "./components/ExploreView";
import { ReelsView } from "./components/ReelsView";
import { MessagesView } from "./components/MessagesView";
import { NotificationsView } from "./components/NotificationsView";
import { ProfileView } from "./components/ProfileView";
import { StoryViewerModal } from "./components/StoryViewerModal";
import { StoryCreatorModal } from "./components/StoryCreatorModal";
import { CreateModal } from "./components/CreateModal";
import { RegisterModal } from "./components/RegisterModal";
import { AccountSwitchModal } from "./components/AccountSwitchModal";
import { InfoModal } from "./components/InfoModal";
const PROTECTED_TABS = new Set(["messages", "notifications"]);
function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [activeTab, setActiveTab] = useState("home");
  const [targetProfileUser, setTargetProfileUser] = useState(void 0);
  const [storyGroups, setStoryGroups] = useState([]);
  const [isStoryViewerOpen, setIsStoryViewerOpen] = useState(false);
  const [storyViewerIndex, setStoryViewerIndex] = useState(0);
  const [isStoryCreatorOpen, setIsStoryCreatorOpen] = useState(false);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createInitialTab, setCreateInitialTab] = useState("post");
  const [reels, setReels] = useState([]);
  const [isRegisterOpen, setIsRegisterOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState("login");
  const [authNotice, setAuthNotice] = useState(null);
  const [isAccountSwitchOpen, setIsAccountSwitchOpen] = useState(false);
  const [isInfoOpen, setIsInfoOpen] = useState(false);
  const [infoTab, setInfoTab] = useState("about");
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [preselectedChatUserId, setPreselectedChatUserId] = useState(void 0);
  const [feedKey, setFeedKey] = useState(0);
  const pendingActionRef = useRef(null);
  const currentUserRef = useRef(null);
  useEffect(() => {
    currentUserRef.current = currentUser;
  }, [currentUser]);
  const openAuthModal = useCallback((mode = "login", notice = null) => {
    setAuthModalMode(mode);
    setAuthNotice(notice);
    setIsRegisterOpen(true);
  }, []);
  const clearProtectedState = useCallback((redirectHome = true) => {
    setCurrentUser(null);
    currentUserRef.current = null;
    setTargetProfileUser(void 0);
    setPreselectedChatUserId(void 0);
    setUnreadMessages(0);
    setUnreadNotifications(0);
    setIsCreateOpen(false);
    setIsStoryCreatorOpen(false);
    setIsAccountSwitchOpen(false);
    setFeedKey((prev) => prev + 1);
    if (redirectHome) {
      setActiveTab("home");
      window.history.replaceState({ tab: "home", username: void 0 }, "", "/");
    }
  }, []);
  const requireAuth = useCallback((action, message = "Please log in to continue.") => {
    if (currentUserRef.current) {
      action?.();
      return true;
    }
    pendingActionRef.current = action || null;
    openAuthModal("login", message);
    return false;
  }, [openAuthModal]);
  const navigateToTab = useCallback((tab, username, replace = false) => {
    setActiveTab(tab);
    if (tab === "profile") {
      setTargetProfileUser(username);
    }
    const state = { tab, username: tab === "profile" ? username : void 0 };
    const url = tab === "home" ? "/" : `/#${tab}${tab === "profile" && username ? `/${encodeURIComponent(username)}` : ""}`;
    if (replace) {
      window.history.replaceState(state, "", url);
    } else {
      window.history.pushState(state, "", url);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);
  useEffect(() => {
    setUnauthorizedHandler((msg) => {
      clearProtectedState(true);
      openAuthModal("login", msg || "Please log in to continue.");
    });
    return () => setUnauthorizedHandler(null);
  }, [clearProtectedState, openAuthModal]);
  useEffect(() => {
    const handlePopState = (event) => {
      const state = event.state;
      const nextTab = state?.tab || "home";
      const nextUsername = state?.username;
      const isProtectedRoute = PROTECTED_TABS.has(nextTab) || (nextTab === "profile" && !nextUsername);
      if (isProtectedRoute && !currentUserRef.current) {
        setActiveTab("home");
        setTargetProfileUser(void 0);
        window.history.replaceState({ tab: "home", username: void 0 }, "", "/");
        openAuthModal("login", "Please log in to continue.");
        return;
      }
      setActiveTab(nextTab);
      if (nextTab === "profile") {
        setTargetProfileUser(nextUsername);
      }
    };
    window.history.replaceState({ tab: "home", username: void 0 }, "", window.location.pathname + window.location.hash);
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [openAuthModal]);
  useEffect(() => {
    initApp();
  }, []);
  const loadUnreadCounts = async (user) => {
    if (!user) {
      setUnreadMessages(0);
      setUnreadNotifications(0);
      return;
    }
    try {
      const [conversations, notifications] = await Promise.all([
        api.getConversations().catch(() => []),
        api.getNotifications().catch(() => [])
      ]);
      setUnreadMessages(conversations.reduce((acc, c) => acc + (c.unreadCount || 0), 0));
      setUnreadNotifications(notifications.filter((n) => !n.isRead).length);
    } catch {
      setUnreadMessages(0);
      setUnreadNotifications(0);
    }
  };
  const initApp = async () => {
    try {
      const user = await api.getCurrentUser();
      setCurrentUser(user);
      currentUserRef.current = user;
      await Promise.all([loadStories(), loadReels(), loadUnreadCounts(user)]);
    } catch (err) {
      console.error("Initialization error", err);
    } finally {
      setAuthChecked(true);
    }
  };
  const handleUserUpdated = useCallback((updatedUser) => {
    setCurrentUser(updatedUser);
    currentUserRef.current = updatedUser;
    setFeedKey((prev) => prev + 1);
    loadStories();
    loadReels();
  }, []);
  const loadStories = async () => {
    try {
      const groups = await api.getStories();
      setStoryGroups(groups);
    } catch (err) {
      console.error(err);
    }
  };
  const loadReels = async () => {
    try {
      const r = await api.getReels();
      setReels(r);
    } catch (err) {
      console.error(err);
    }
  };
  const handleSelectUser = (username) => {
    if (!username) {
      requireAuth(() => {
        if (currentUserRef.current?.username) {
          navigateToTab("profile", currentUserRef.current.username);
        }
      });
      return;
    }
    navigateToTab("profile", username);
  };
  const handleOpenStoryViewer = (groupIndex) => {
    setStoryViewerIndex(groupIndex);
    setIsStoryViewerOpen(true);
  };
  const handleShareToMessages = (item) => {
    requireAuth(() => {
      navigateToTab("messages");
    });
  };
  const handleOpenMessageWithUser = (userId) => {
    requireAuth(() => {
      setPreselectedChatUserId(userId);
      navigateToTab("messages");
    });
  };
  const handleOpenInfo = (tab) => {
    setInfoTab(tab);
    setIsInfoOpen(true);
  };
  const handleLogout = async () => {
    pendingActionRef.current = null;
    try {
      await api.logout();
    } catch (err) {
      console.error("Logout error:", err);
    } finally {
      clearProtectedState(true);
      openAuthModal("login", null);
      loadStories();
      loadReels();
    }
  };
  const handleAccountDeleted = () => {
    pendingActionRef.current = null;
    clearProtectedState(true);
    openAuthModal("login", null);
    loadStories();
    loadReels();
  };
  return <div className="min-h-screen bg-black text-white flex flex-col md:flex-row font-sans selection:bg-rose-500 selection:text-white">
      {
    /* Sidebar Navigation (Desktop sidebar & Mobile bars) */
  }
      <Sidebar
    activeTab={activeTab}
    setActiveTab={(tab) => {
      if (tab === "profile") {
        requireAuth(() => {
          navigateToTab("profile", currentUserRef.current?.username);
        });
        return;
      }
      if (tab === "messages" || tab === "notifications") {
        requireAuth(() => {
          navigateToTab(tab);
        });
        return;
      }
      navigateToTab(tab);
    }}
    currentUser={currentUser}
    unreadMessagesCount={currentUser ? unreadMessages : 0}
    unreadNotificationsCount={currentUser ? unreadNotifications : 0}
    onOpenCreate={() => {
      requireAuth(() => {
        setCreateInitialTab("post");
        setIsCreateOpen(true);
      });
    }}
    onOpenRegister={() => {
      pendingActionRef.current = null;
      openAuthModal(currentUser ? "register" : "login", null);
    }}
    onOpenSwitchAccount={() => {
      requireAuth(() => setIsAccountSwitchOpen(true));
    }}
  />

      {
    /* Main Content Area */
  }
      <main className="flex-1 w-full pt-14 pb-14 md:pt-0 md:pb-0 min-h-screen overflow-x-hidden">
        {activeTab === "home" && <HomeFeed
    key={feedKey}
    currentUser={currentUser}
    onOpenStoryViewer={handleOpenStoryViewer}
    onOpenStoryCreator={() => requireAuth(() => setIsStoryCreatorOpen(true))}
    onSelectUser={handleSelectUser}
    onOpenRegister={() => {
      pendingActionRef.current = null;
      openAuthModal("register", null);
    }}
    onShareToMessages={handleShareToMessages}
    onOpenInfo={handleOpenInfo}
    onRequireAuth={requireAuth}
  />}

        {activeTab === "explore" && <ExploreView
    currentUser={currentUser}
    onSelectUser={handleSelectUser}
    onShareToMessages={handleShareToMessages}
    onRequireAuth={requireAuth}
  />}

        {activeTab === "reels" && <ReelsView
    reels={reels}
    currentUser={currentUser}
    onSelectUser={handleSelectUser}
    onOpenCreateReel={() => {
      requireAuth(() => {
        setCreateInitialTab("reel");
        setIsCreateOpen(true);
      });
    }}
    onShareToMessages={handleShareToMessages}
    onRequireAuth={requireAuth}
  />}

        {activeTab === "messages" && <MessagesView
    currentUser={currentUser}
    onSelectUser={handleSelectUser}
    preselectedUserId={preselectedChatUserId}
    onRequireAuth={requireAuth}
  />}

        {activeTab === "notifications" && <NotificationsView
    currentUser={currentUser}
    onSelectUser={handleSelectUser}
    onRequireAuth={requireAuth}
  />}

        {activeTab === "profile" && <ProfileView
    username={targetProfileUser}
    currentUser={currentUser}
    onSelectUser={handleSelectUser}
    onOpenMessageWithUser={handleOpenMessageWithUser}
    onShareToMessages={handleShareToMessages}
    onOpenSwitchAccount={() => requireAuth(() => setIsAccountSwitchOpen(true))}
    onLogout={handleLogout}
    onAccountDeleted={handleAccountDeleted}
    onUserUpdated={handleUserUpdated}
    onRequireAuth={requireAuth}
  />}
      </main>

      {
    /* ================= MODALS ================= */
  }

      {
    /* 24-Hour Story Viewer Modal */
  }
      {isStoryViewerOpen && storyGroups.length > 0 && <StoryViewerModal
    storyGroups={storyGroups}
    initialGroupIndex={storyViewerIndex}
    currentUser={currentUser}
    onClose={() => setIsStoryViewerOpen(false)}
    onSelectUser={handleSelectUser}
    onRequireAuth={requireAuth}
  />}

      {
    /* 24-Hour Story Creator Modal */
  }
      {isStoryCreatorOpen && currentUser && <StoryCreatorModal
    onClose={() => setIsStoryCreatorOpen(false)}
    onStoryCreated={() => {
      loadStories();
      setFeedKey((prev) => prev + 1);
    }}
  />}

      {
    /* Create / Upload Suite Modal (Feed Post & Reel) */
  }
      {isCreateOpen && currentUser && <CreateModal
    initialTab={createInitialTab}
    onClose={() => setIsCreateOpen(false)}
    onPostCreated={() => {
      setFeedKey((prev) => prev + 1);
      loadReels();
      navigateToTab("home");
    }}
  />}

      {
    /* Gmail Registration & Login with 6-Digit OTP */
  }
      {(isRegisterOpen || (authChecked && !currentUser)) && <RegisterModal
    isOpen={isRegisterOpen || (authChecked && !currentUser)}
    dismissible={Boolean(currentUser)}
    currentEmail={currentUser?.email}
    initialMode={authModalMode}
    authNotice={authNotice}
    onClose={() => {
      if (!currentUserRef.current) return;
      pendingActionRef.current = null;
      setAuthNotice(null);
      setIsRegisterOpen(false);
    }}
    onUserRegistered={(newUser) => {
      setCurrentUser(newUser);
      currentUserRef.current = newUser;
      setAuthNotice(null);
      setIsRegisterOpen(false);
      setFeedKey((prev) => prev + 1);
      loadStories();
      loadReels();
      loadUnreadCounts(newUser);
      const pending = pendingActionRef.current;
      pendingActionRef.current = null;
      if (pending) {
        pending();
      } else {
        navigateToTab("profile", newUser.username);
      }
    }}
  />}

      {
    /* Switch Account Modal */
  }
      {isAccountSwitchOpen && currentUser && <AccountSwitchModal
    isOpen={isAccountSwitchOpen}
    onClose={() => setIsAccountSwitchOpen(false)}
    currentUser={currentUser}
    onUserSwitched={(switchedUser) => {
      setCurrentUser(switchedUser);
      currentUserRef.current = switchedUser;
      setFeedKey((prev) => prev + 1);
      loadStories();
      loadReels();
      loadUnreadCounts(switchedUser);
      navigateToTab("profile", switchedUser.username);
    }}
    onOpenRegister={() => {
      pendingActionRef.current = null;
      openAuthModal("register", null);
    }}
    onLogout={handleLogout}
  />}

      {
    /* Info Modal (About, Help, Privacy, Terms) */
  }
      {isInfoOpen && <InfoModal
    isOpen={isInfoOpen}
    activeTab={infoTab}
    onSelectTab={(tab) => setInfoTab(tab)}
    onClose={() => setIsInfoOpen(false)}
  />}
    </div>;
}
export {
  App as default
};
