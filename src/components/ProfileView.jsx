import { useState, useEffect, useRef } from "react";
import {
  Grid,
  Film,
  Bookmark,
  Tag,
  CheckCircle2,
  Heart,
  MessageCircle,
  ExternalLink,
  User as UserIcon,
  Upload,
  X,
  Check,
  MapPin,
  Trash2,
  AlertTriangle,
  RefreshCw,
  Users,
  LogOut,
  Edit3
} from "lucide-react";
import { api } from "../services/api";
import { PostCard } from "./PostCard";
import {
  getAvatarUrl,
  isDefaultAvatar,
  DEFAULT_AVATAR_ICON,
  FEMALE_AVATAR_ICON
} from "../utils/avatar";

const ProfileView = ({
  username,
  currentUser,
  onSelectUser,
  onOpenMessageWithUser,
  onShareToMessages,
  onOpenSwitchAccount,
  onLogout,
  onAccountDeleted,
  onUserUpdated,
  onRequireAuth
}) => {
  const isSelf = currentUser
    ? !username || username.toLowerCase() === currentUser.username.toLowerCase()
    : false;
  const targetUsername = username || currentUser?.username;

  const [userProfile, setUserProfile] = useState(isSelf ? currentUser : null);
  const [posts, setPosts] = useState([]);
  const [reels, setReels] = useState([]);
  const [savedPosts, setSavedPosts] = useState([]);
  const [activeTab, setActiveTab] = useState("posts");
  const [isFollowing, setIsFollowing] = useState(false);
  const [selectedPost, setSelectedPost] = useState(null);
  const [loading, setLoading] = useState(Boolean(targetUsername));
  const [toastMsg, setToastMsg] = useState(null);

  // Edit Profile modal state
  const [showEditModal, setShowEditModal] = useState(false);
  const [editName, setEditName] = useState("");
  const [editUsername, setEditUsername] = useState("");
  const [editBio, setEditBio] = useState("");
  const [editGender, setEditGender] = useState("male");
  const [editWebsite, setEditWebsite] = useState("");
  const [editAvatar, setEditAvatar] = useState("");
  const [editAddress, setEditAddress] = useState("");
  const [editError, setEditError] = useState(null);
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  // Remove Profile Photo confirmation
  const [showRemovePhotoModal, setShowRemovePhotoModal] = useState(false);
  const [isRemovingPhoto, setIsRemovingPhoto] = useState(false);
  const [removePhotoError, setRemovePhotoError] = useState(null);

  // Delete Account confirmation
  const [showDeleteAccountModal, setShowDeleteAccountModal] = useState(false);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [deleteAccountError, setDeleteAccountError] = useState(null);

  // Followers / Following list modal
  const [connectionsModalType, setConnectionsModalType] = useState(null);
  const [connectionsList, setConnectionsList] = useState([]);
  const [connectionsLoading, setConnectionsLoading] = useState(false);
  const [connectionsError, setConnectionsError] = useState(null);

  const galleryInputRef = useRef(null);
  const modalGalleryInputRef = useRef(null);

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg((curr) => (curr === msg ? null : curr)), 2600);
  };

  useEffect(() => {
    loadProfileData();
  }, [targetUsername, currentUser?.id]);

  const populateEditFields = (user) => {
    setEditName(user.fullName || "");
    setEditUsername(user.username || "");
    setEditBio(user.bio || "");
    setEditGender(user.gender || "male");
    setEditWebsite(user.website || "");
    setEditAvatar(user.avatar || "");
    setEditAddress(user.address || "");
    setEditError(null);
  };

  const loadProfileData = async () => {
    if (!targetUsername) {
      setUserProfile(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await api.getUserProfile(targetUsername);
      setUserProfile(data.user);
      setPosts(data.posts || []);
      setReels(data.reels || []);
      setSavedPosts(data.savedPosts || []);
      setIsFollowing(data.user.isFollowing || false);
      populateEditFields(data.user);
    } catch (err) {
      console.error("Failed to load profile", err);
      setUserProfile(null);
    } finally {
      setLoading(false);
    }
  };

  const openEditModal = () => {
    if (!currentUser || !isSelf) {
      onRequireAuth?.();
      return;
    }
    if (userProfile) {
      populateEditFields(userProfile);
    }
    setShowEditModal(true);
  };

  const handleToggleFollow = async () => {
    if (!currentUser) {
      onRequireAuth?.();
      return;
    }
    if (!userProfile) return;
    const nextState = !isFollowing;
    setIsFollowing(nextState);
    setUserProfile((prev) =>
      prev
        ? {
            ...prev,
            followersCount: Math.max(0, prev.followersCount + (nextState ? 1 : -1))
          }
        : null
    );
    try {
      const res = await api.toggleFollow(userProfile.id);
      setIsFollowing(res.isFollowing);
      setUserProfile((prev) =>
        prev ? { ...prev, followersCount: res.followersCount } : null
      );
    } catch {
      setIsFollowing(!nextState);
      setUserProfile((prev) =>
        prev
          ? {
              ...prev,
              followersCount: Math.max(0, prev.followersCount + (nextState ? -1 : 1))
            }
          : null
      );
    }
  };

  const triggerGalleryUpload = () => {
    if (!currentUser || !isSelf) {
      onRequireAuth?.();
      return;
    }
    galleryInputRef.current?.click();
  };

  const handleGalleryUpload = (e) => {
    if (!currentUser || !isSelf) {
      e.target.value = "";
      onRequireAuth?.();
      return;
    }
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (event) => {
      if (event.target?.result) {
        const dataUrl = event.target.result;
        try {
          const updated = await api.updateProfile({ avatar: dataUrl });
          setUserProfile(updated);
          setEditAvatar(updated.avatar);
          onUserUpdated?.(updated);
          showToast("Profile photo updated!");
        } catch (err) {
          console.error("Failed to update avatar from gallery", err);
          showToast(err.message || "Failed to update photo.");
        }
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!currentUser || !isSelf) {
      onRequireAuth?.();
      return;
    }
    setEditError(null);

    const cleanName = editName.trim();
    const cleanUsername = editUsername.trim().toLowerCase().replace(/[^a-z0-9._]/g, "");

    if (!cleanName) {
      setEditError("Full name is required.");
      return;
    }
    if (cleanUsername.length < 3) {
      setEditError("Username must be at least 3 characters (letters, numbers, dots, underscores).");
      return;
    }

    setIsSavingProfile(true);
    try {
      const updated = await api.updateProfile({
        fullName: cleanName,
        username: cleanUsername,
        bio: editBio.trim(),
        gender: editGender,
        website: editWebsite.trim(),
        avatar: editAvatar,
        address: editAddress.trim()
      });
      const usernameChanged = userProfile && updated.username.toLowerCase() !== userProfile.username.toLowerCase();
      setUserProfile(updated);
      setShowEditModal(false);
      onUserUpdated?.(updated);
      if (usernameChanged) {
        onSelectUser(updated.username);
      } else {
        loadProfileData();
      }
      showToast("Profile saved successfully!");
    } catch (err) {
      setEditError(err.message || "Could not save profile changes. Please try again.");
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleConfirmRemovePhoto = async () => {
    if (!currentUser || !isSelf) {
      onRequireAuth?.();
      return;
    }
    setIsRemovingPhoto(true);
    setRemovePhotoError(null);
    try {
      const updated = await api.removeProfilePhoto();
      setUserProfile(updated);
      setEditAvatar(updated.avatar);
      setShowRemovePhotoModal(false);
      onUserUpdated?.(updated);
      loadProfileData();
      showToast("Profile photo removed.");
    } catch (err) {
      setRemovePhotoError(err.message || "Could not remove profile photo.");
    } finally {
      setIsRemovingPhoto(false);
    }
  };

  const handleConfirmDeleteAccount = async () => {
    if (!currentUser || !isSelf) {
      onRequireAuth?.();
      return;
    }
    setIsDeletingAccount(true);
    setDeleteAccountError(null);
    try {
      await api.deleteAccount();
      setShowDeleteAccountModal(false);
      if (onAccountDeleted) {
        onAccountDeleted();
      } else if (onLogout) {
        onLogout();
      }
    } catch (err) {
      setDeleteAccountError(err.message || "Failed to delete account");
      setIsDeletingAccount(false);
    }
  };

  const openConnectionsModal = async (type) => {
    if (!userProfile) return;
    setConnectionsModalType(type);
    setConnectionsLoading(true);
    setConnectionsError(null);
    try {
      const list =
        type === "followers"
          ? await api.getFollowers(userProfile.id)
          : await api.getFollowing(userProfile.id);
      setConnectionsList(list);
    } catch (err) {
      setConnectionsError(err.message || `Could not load ${type}.`);
      setConnectionsList([]);
    } finally {
      setConnectionsLoading(false);
    }
  };

  const handleToggleConnectionFollow = async (targetId) => {
    if (!currentUser) {
      onRequireAuth?.();
      return;
    }
    const prevList = connectionsList;
    setConnectionsList((list) =>
      list.map((u) => (u.id === targetId ? { ...u, isFollowing: !u.isFollowing } : u))
    );
    try {
      const res = await api.toggleFollow(targetId);
      setConnectionsList((list) =>
        list.map((u) => (u.id === targetId ? { ...u, isFollowing: res.isFollowing } : u))
      );
      if (isSelf) {
        setUserProfile((prev) =>
          prev
            ? {
                ...prev,
                followingCount: Math.max(
                  0,
                  prev.followingCount + (res.isFollowing ? 1 : -1)
                )
              }
            : null
        );
      }
    } catch {
      setConnectionsList(prevList);
    }
  };

  const usingDefaultAvatar = isDefaultAvatar(editAvatar || userProfile?.avatar);

  if (loading && !userProfile) {
    return (
      <div className="w-full max-w-4xl mx-auto p-8 animate-pulse">
        <div className="flex items-center gap-8 mb-8">
          <div className="w-24 h-24 rounded-full bg-zinc-900" />
          <div className="space-y-3 flex-1">
            <div className="h-5 w-40 bg-zinc-900 rounded" />
            <div className="h-4 w-60 bg-zinc-900 rounded" />
          </div>
        </div>
      </div>
    );
  }

  if (!userProfile) {
    if (!currentUser && !username) {
      return (
        <div className="w-full max-w-md mx-auto py-24 px-4 text-center">
          <div className="w-16 h-16 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center mx-auto mb-4 text-zinc-400">
            <UserIcon className="w-8 h-8 text-zinc-500" />
          </div>
          <h3 className="text-xl font-bold text-white mb-2">Please log in to continue.</h3>
          <p className="text-xs text-zinc-400 mb-6">
            Sign in or register a new profile to view your profile and share posts, reels, and stories.
          </p>
          <div className="flex justify-center gap-3">
            <button
              onClick={() => onRequireAuth?.()}
              className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-bold text-white transition-colors cursor-pointer"
            >
              Log In
            </button>
          </div>
        </div>
      );
    }
    return (
      <div className="py-20 text-center text-zinc-400">
        <p className="text-lg font-bold text-white mb-2">User not found</p>
        <button
          onClick={() => {
            if (currentUser) {
              onSelectUser(currentUser.username);
            } else {
              onRequireAuth?.();
            }
          }}
          className="text-rose-500 font-semibold text-sm cursor-pointer"
        >
          {currentUser ? "Go to my profile" : "Log in to continue"}
        </button>
      </div>
    );
  }

  return (
    <div className="w-full max-w-4xl mx-auto px-4 py-8">
      {/* Hidden file input for profile photo upload */}
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleGalleryUpload}
      />

      {/* Toast notification */}
      {toastMsg && (
        <div className="fixed top-5 right-5 z-50 bg-emerald-600 text-white px-4 py-2.5 rounded-2xl shadow-xl flex items-center gap-2 text-xs font-bold animate-in fade-in slide-in-from-top-3">
          <Check className="w-4 h-4" />
          {toastMsg}
        </div>
      )}

      {/* ================= PROFILE HEADER ================= */}
      <div className="flex flex-col md:flex-row items-start md:items-center gap-6 md:gap-12 mb-10 pb-8 border-b border-zinc-800">
        {/* Clean Avatar (no upload/change-photo overlay icon) */}
        <div className="flex-shrink-0">
          <div className="p-1 rounded-full pixora-ring">
            <img
              src={getAvatarUrl(userProfile.avatar, userProfile.gender)}
              alt={userProfile.username}
              className="w-24 h-24 md:w-36 md:h-36 rounded-full object-cover ring-4 ring-black bg-zinc-900"
            />
          </div>
        </div>

        {/* User Details */}
        <div className="flex-1 space-y-4 min-w-0">
          {/* Username */}
          <div className="flex items-center gap-2">
            <h1 className="text-xl md:text-2xl font-bold text-white font-brand truncate">
              {userProfile.username}
            </h1>
            {userProfile.isVerified && (
              <CheckCircle2 className="w-5 h-5 text-sky-400 fill-sky-400/20 flex-shrink-0" />
            )}
          </div>

          {/* Action Buttons */}
          {isSelf ? (
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={openEditModal}
                className="h-9 px-3.5 rounded-xl bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 text-white text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5 text-zinc-300" />
                <span>Edit Profile</span>
              </button>
              <button
                onClick={triggerGalleryUpload}
                className="h-9 px-3.5 rounded-xl bg-rose-950/40 border border-rose-600/40 hover:bg-rose-900/60 text-rose-300 text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Upload Photo</span>
              </button>
              {onOpenSwitchAccount && (
                <button
                  onClick={onOpenSwitchAccount}
                  className="h-9 px-3.5 rounded-xl bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 text-zinc-200 hover:text-white text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Users className="w-3.5 h-3.5 text-zinc-400" />
                  <span>Switch Account</span>
                </button>
              )}
              {onLogout && (
                <button
                  onClick={onLogout}
                  className="h-9 px-3.5 rounded-xl bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 text-zinc-200 hover:text-white text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5 text-zinc-400" />
                  <span>Log Out</span>
                </button>
              )}
              <button
                onClick={() => {
                  setDeleteAccountError(null);
                  setShowDeleteAccountModal(true);
                }}
                className="h-9 px-3.5 rounded-xl bg-red-950/40 border border-red-900/50 hover:bg-red-900/60 text-red-400 hover:text-red-300 text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer"
                title="Delete Account and all user data"
              >
                <Trash2 className="w-3.5 h-3.5 text-red-400" />
                <span>Delete Account</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button
                onClick={handleToggleFollow}
                className={`h-9 px-5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  isFollowing
                    ? "bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700"
                    : "bg-rose-600 hover:bg-rose-500 text-white shadow-md"
                }`}
              >
                {isFollowing ? "Following" : "Follow"}
              </button>
              <button
                onClick={() => onOpenMessageWithUser?.(userProfile.id)}
                className="h-9 px-4 rounded-xl bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 text-white text-xs font-bold transition-colors cursor-pointer"
              >
                Message
              </button>
            </div>
          )}

          {/* Stats Bar (Followers & Following clickable) */}
          <div className="flex items-center gap-7 text-sm">
            <div className="text-zinc-300">
              <span className="font-bold text-white mr-1">{posts.length}</span> posts
            </div>
            <button
              type="button"
              onClick={() => openConnectionsModal("followers")}
              className="text-zinc-300 hover:text-white transition-colors cursor-pointer"
            >
              <span className="font-bold text-white mr-1">
                {(userProfile.followersCount || 0).toLocaleString()}
              </span>
              followers
            </button>
            <button
              type="button"
              onClick={() => openConnectionsModal("following")}
              className="text-zinc-300 hover:text-white transition-colors cursor-pointer"
            >
              <span className="font-bold text-white mr-1">
                {(userProfile.followingCount || 0).toLocaleString()}
              </span>
              following
            </button>
          </div>

          {/* Bio & Links (Email ID and User ID stay hidden) */}
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <div className="font-bold text-sm text-white">{userProfile.fullName}</div>
              {userProfile.gender && (
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                    userProfile.gender === "female"
                      ? "bg-rose-950/60 text-rose-300 border border-rose-800/40"
                      : "bg-zinc-900 text-zinc-300 border border-zinc-700/60"
                  }`}
                >
                  {userProfile.gender === "female"
                    ? "Female"
                    : userProfile.gender === "other"
                    ? "Other"
                    : "Male"}
                </span>
              )}
            </div>

            {userProfile.address && (
              <div className="text-xs text-zinc-300 flex items-center gap-1.5 pt-0.5">
                <MapPin className="w-3.5 h-3.5 text-rose-400 flex-shrink-0" />
                <span>{userProfile.address}</span>
              </div>
            )}

            {userProfile.bio && (
              <p className="text-xs text-zinc-300 whitespace-pre-line leading-relaxed max-w-lg pt-0.5">
                {userProfile.bio}
              </p>
            )}
            {userProfile.website && (
              <a
                href={userProfile.website}
                target="_blank"
                rel="noreferrer"
                className="text-xs font-semibold text-rose-400 hover:underline flex items-center gap-1 pt-1 w-fit"
              >
                <ExternalLink className="w-3 h-3" />
                {userProfile.website.replace(/^https?:\/\//, "")}
              </a>
            )}
          </div>
        </div>
      </div>

      {/* ================= TABS NAVIGATION ================= */}
      <div className="flex items-center justify-center gap-10 border-b border-zinc-800 mb-6">
        <button
          onClick={() => setActiveTab("posts")}
          className={`flex items-center gap-2 py-3 text-xs font-bold uppercase tracking-wider transition-colors border-b-2 -mb-[1px] cursor-pointer ${
            activeTab === "posts"
              ? "border-white text-white"
              : "border-transparent text-zinc-400 hover:text-zinc-300"
          }`}
        >
          <Grid className="w-4 h-4" />
          Posts
        </button>

        <button
          onClick={() => setActiveTab("reels")}
          className={`flex items-center gap-2 py-3 text-xs font-bold uppercase tracking-wider transition-colors border-b-2 -mb-[1px] cursor-pointer ${
            activeTab === "reels"
              ? "border-white text-white"
              : "border-transparent text-zinc-400 hover:text-zinc-300"
          }`}
        >
          <Film className="w-4 h-4" />
          Reels
        </button>

        {isSelf && (
          <button
            onClick={() => setActiveTab("saved")}
            className={`flex items-center gap-2 py-3 text-xs font-bold uppercase tracking-wider transition-colors border-b-2 -mb-[1px] cursor-pointer ${
              activeTab === "saved"
                ? "border-white text-white"
                : "border-transparent text-zinc-400 hover:text-zinc-300"
            }`}
          >
            <Bookmark className="w-4 h-4" />
            Saved
          </button>
        )}

        <button
          onClick={() => setActiveTab("tagged")}
          className={`flex items-center gap-2 py-3 text-xs font-bold uppercase tracking-wider transition-colors border-b-2 -mb-[1px] cursor-pointer ${
            activeTab === "tagged"
              ? "border-white text-white"
              : "border-transparent text-zinc-400 hover:text-zinc-300"
          }`}
        >
          <Tag className="w-4 h-4" />
          Tagged
        </button>
      </div>

      {/* ================= TAB CONTENT ================= */}
      {activeTab === "posts" &&
        (posts.length === 0 ? (
          <div className="py-20 text-center text-zinc-400 text-xs">No posts uploaded yet.</div>
        ) : (
          <div className="grid grid-cols-3 gap-1 md:gap-3">
            {posts.map((post) => (
              <div
                key={post.id}
                onClick={() => setSelectedPost(post)}
                className="relative aspect-square group cursor-pointer overflow-hidden rounded-xl bg-zinc-950"
              >
                {post.mediaType === "video" ? (
                  <video src={post.mediaUrls[0]} className="w-full h-full object-cover" />
                ) : (
                  <img
                    src={post.mediaUrls[0]}
                    alt="post"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                )}
                <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-6 text-white font-bold text-sm">
                  <div className="flex items-center gap-1.5">
                    <Heart className="w-5 h-5 fill-white" />
                    <span>{post.likesCount}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <MessageCircle className="w-5 h-5 fill-white" />
                    <span>{post.comments?.length || post.commentsCount || 0}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ))}

      {activeTab === "reels" &&
        (reels.length === 0 ? (
          <div className="py-20 text-center text-zinc-400 text-xs">No reels created yet.</div>
        ) : (
          <div className="grid grid-cols-3 gap-1 md:gap-3">
            {reels.map((reel) => (
              <div
                key={reel.id}
                className="relative aspect-[9/16] group cursor-pointer overflow-hidden rounded-xl bg-zinc-950"
              >
                <video src={reel.videoUrl} className="w-full h-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                <div className="absolute bottom-2 left-2 flex items-center gap-1 text-white text-xs font-bold">
                  <Film className="w-3.5 h-3.5" />
                  <span>{reel.likesCount}</span>
                </div>
              </div>
            ))}
          </div>
        ))}

      {activeTab === "saved" &&
        (savedPosts.length === 0 ? (
          <div className="py-20 text-center text-zinc-400 text-xs">
            Only you can see what you've saved. No saved posts yet.
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-1 md:gap-3">
            {savedPosts.map((post) => (
              <div
                key={post.id}
                onClick={() => setSelectedPost(post)}
                className="relative aspect-square group cursor-pointer overflow-hidden rounded-xl bg-zinc-950"
              >
                <img
                  src={post.mediaUrls[0]}
                  alt="saved post"
                  className="w-full h-full object-cover"
                />
              </div>
            ))}
          </div>
        ))}

      {activeTab === "tagged" && (
        <div className="py-20 text-center text-zinc-400 text-xs">
          No tagged photos of {userProfile.fullName} yet.
        </div>
      )}

      {/* ================= EDIT PROFILE MODAL ================= */}
      {showEditModal && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => {
            if (!isSavingProfile) setShowEditModal(false);
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-zinc-950 border border-zinc-800 rounded-3xl p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between pb-4 border-b border-zinc-800 mb-5">
              <div>
                <h3 className="font-bold text-white text-base">Edit Profile & Settings</h3>
                <p className="text-[11px] text-zinc-400">
                  Update your profile details or manage your account
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowEditModal(false)}
                className="p-1.5 text-zinc-400 hover:text-white rounded-full hover:bg-zinc-900 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {editError && (
              <div className="mb-4 p-3 rounded-xl bg-red-950/60 border border-red-700/40 text-xs text-red-200">
                {editError}
              </div>
            )}

            <form onSubmit={handleSaveProfile} className="space-y-4">
              {/* Profile Picture with Change & Remove Profile Photo */}
              <div>
                <label className="text-xs font-semibold text-zinc-300 block mb-2">
                  Profile Picture
                </label>
                <div className="flex flex-col sm:flex-row items-center gap-4 p-4 bg-zinc-900/70 border border-zinc-800 rounded-2xl">
                  <div className="flex flex-col items-center gap-2">
                    <img
                      src={getAvatarUrl(editAvatar || userProfile.avatar, editGender)}
                      alt="preview"
                      className="w-16 h-16 rounded-full object-cover ring-2 ring-rose-500 bg-zinc-900"
                    />
                    <button
                      type="button"
                      disabled={usingDefaultAvatar}
                      onClick={() => {
                        setRemovePhotoError(null);
                        setShowRemovePhotoModal(true);
                      }}
                      className="text-[11px] font-semibold text-rose-400 hover:text-rose-300 hover:underline disabled:text-zinc-500 disabled:no-underline cursor-pointer disabled:cursor-not-allowed"
                    >
                      Remove Profile Photo
                    </button>
                  </div>

                  <div className="flex-1 space-y-2 text-center sm:text-left">
                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                      <button
                        type="button"
                        onClick={() => modalGalleryInputRef.current?.click()}
                        className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        Change Profile Picture
                      </button>
                    </div>
                    <p className="text-[11px] text-zinc-400">
                      {usingDefaultAvatar
                        ? "Currently using the default avatar icon."
                        : "Upload a new photo or remove it to revert to the default avatar."}
                    </p>
                    <input
                      ref={modalGalleryInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        if (file) {
                          const reader = new FileReader();
                          reader.onload = (ev) => {
                            if (ev.target?.result) {
                              setEditAvatar(ev.target.result);
                            }
                          };
                          reader.readAsDataURL(file);
                        }
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* Full Name */}
              <div>
                <label className="text-xs font-semibold text-zinc-300 block mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-rose-500"
                />
              </div>

              {/* Username */}
              <div>
                <label className="text-xs font-semibold text-zinc-300 block mb-1">
                  Username
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-zinc-500">
                    @
                  </span>
                  <input
                    type="text"
                    required
                    value={editUsername}
                    onChange={(e) =>
                      setEditUsername(
                        e.target.value.toLowerCase().replace(/[^a-z0-9._]/g, "")
                      )
                    }
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl pl-7 pr-3 py-2.5 text-xs text-white focus:outline-none focus:border-rose-500"
                  />
                </div>
              </div>

              {/* Bio */}
              <div>
                <label className="text-xs font-semibold text-zinc-300 block mb-1">Bio</label>
                <textarea
                  value={editBio}
                  onChange={(e) => setEditBio(e.target.value)}
                  rows={3}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-rose-500 resize-none"
                />
              </div>

              {/* Gender */}
              <div>
                <label className="text-xs font-semibold text-zinc-300 block mb-1.5">
                  Gender
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { value: "male", label: "Male" },
                    { value: "female", label: "Female" },
                    { value: "other", label: "Other" }
                  ].map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        setEditGender(opt.value);
                        if (isDefaultAvatar(editAvatar)) {
                          setEditAvatar(
                            opt.value === "female"
                              ? FEMALE_AVATAR_ICON
                              : DEFAULT_AVATAR_ICON
                          );
                        }
                      }}
                      className={`py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                        editGender === opt.value
                          ? "bg-rose-600/20 border-rose-500 text-rose-300"
                          : "bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Address / Location */}
              <div>
                <label className="text-xs font-semibold text-zinc-300 block mb-1">
                  Location
                </label>
                <div className="relative">
                  <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                  <input
                    type="text"
                    value={editAddress}
                    onChange={(e) => setEditAddress(e.target.value)}
                    placeholder="e.g. San Francisco, California"
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl pl-9 pr-3 py-2.5 text-xs text-white focus:outline-none focus:border-rose-500"
                  />
                </div>
              </div>

              {/* Website */}
              <div>
                <label className="text-xs font-semibold text-zinc-300 block mb-1">
                  Website
                </label>
                <input
                  type="text"
                  value={editWebsite}
                  onChange={(e) => setEditWebsite(e.target.value)}
                  placeholder="https://yourwebsite.com"
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-rose-500"
                />
              </div>

              {/* Save / Cancel Buttons */}
              <div className="grid grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  disabled={isSavingProfile}
                  onClick={() => setShowEditModal(false)}
                  className="py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 font-bold text-xs transition-colors cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingProfile}
                  className="py-2.5 rounded-xl bg-gradient-to-r from-rose-600 to-amber-600 text-white font-bold text-xs shadow-lg hover:opacity-95 transition-opacity flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {isSavingProfile ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <span>Save Changes</span>
                  )}
                </button>
              </div>
            </form>

            {/* Account Management Section */}
            <div className="pt-5 mt-5 border-t border-zinc-800/80 space-y-3">
              <div className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider">
                Account Management
              </div>

              {onOpenSwitchAccount && (
                <div className="flex items-center justify-between p-3 bg-zinc-900/70 border border-zinc-800 rounded-2xl">
                  <div>
                    <p className="text-xs font-bold text-white">Switch Account</p>
                    <p className="text-[11px] text-zinc-400">
                      Change between registered Pixora accounts
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setShowEditModal(false);
                      onOpenSwitchAccount();
                    }}
                    className="px-3 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-bold transition-colors cursor-pointer"
                  >
                    Switch Account
                  </button>
                </div>
              )}

              <div className="flex items-center justify-between p-3 bg-red-950/20 border border-red-900/40 rounded-2xl">
                <div>
                  <p className="text-xs font-bold text-red-400">Delete Account</p>
                  <p className="text-[11px] text-zinc-400">
                    Permanently remove your profile and all content
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowEditModal(false);
                    setDeleteAccountError(null);
                    setShowDeleteAccountModal(true);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-red-950/80 border border-red-800/60 hover:bg-red-900 text-red-300 text-xs font-bold transition-colors cursor-pointer"
                >
                  Delete Account
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= REMOVE PROFILE PHOTO CONFIRMATION ================= */}
      {showRemovePhotoModal && (
        <div
          className="fixed inset-0 z-[60] bg-black/85 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => {
            if (!isRemovingPhoto) setShowRemovePhotoModal(false);
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-zinc-950 border border-zinc-800 rounded-3xl p-6 shadow-2xl text-white space-y-4"
          >
            <div className="text-center space-y-1.5">
              <h3 className="text-base font-bold font-brand">Remove Profile Photo?</h3>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Your profile photo will revert to the default avatar everywhere on Pixora. Your
                account, posts, and followers will not be deleted.
              </p>
            </div>

            {removePhotoError && (
              <div className="p-3 rounded-xl bg-red-950/60 border border-red-800/50 text-xs text-red-300">
                {removePhotoError}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                disabled={isRemovingPhoto}
                onClick={() => setShowRemovePhotoModal(false)}
                className="py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-300 font-bold text-xs transition-colors cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isRemovingPhoto}
                onClick={handleConfirmRemovePhoto}
                className="py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isRemovingPhoto ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  "Remove Photo"
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= DELETE ACCOUNT CONFIRMATION ================= */}
      {showDeleteAccountModal && (
        <div
          className="fixed inset-0 z-[60] bg-black/85 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => {
            if (!isDeletingAccount) setShowDeleteAccountModal(false);
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-zinc-950 border border-red-900/50 rounded-3xl p-6 md:p-8 shadow-2xl text-white space-y-4"
          >
            <div className="w-12 h-12 rounded-2xl bg-red-950/80 border border-red-700/60 flex items-center justify-center text-red-400 mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>

            <div className="text-center space-y-1">
              <h2 className="text-lg font-bold text-white font-brand">
                Permanently Delete Account?
              </h2>
              <p className="text-xs text-red-300/90 font-semibold">
                Warning: This action is irreversible!
              </p>
            </div>

            <div className="bg-zinc-900/80 border border-zinc-800 rounded-2xl p-4 text-xs text-zinc-300 space-y-2">
              <p>Deleting your account will permanently remove:</p>
              <ul className="list-disc list-inside space-y-1 text-zinc-400 text-[11px] pl-1">
                <li>Your profile and account details</li>
                <li>All posts, reels, and stories uploaded by you</li>
                <li>All likes, saved items, and comments</li>
                <li>All direct chat conversations and messages</li>
                <li>Your follower connections and notifications</li>
              </ul>
            </div>

            {deleteAccountError && (
              <div className="p-3 bg-red-950/60 border border-red-800/60 rounded-xl text-xs text-red-300">
                {deleteAccountError}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                disabled={isDeletingAccount}
                onClick={() => setShowDeleteAccountModal(false)}
                className="py-3 px-4 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-300 font-bold text-xs transition-colors cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeletingAccount}
                onClick={handleConfirmDeleteAccount}
                className="py-3 px-4 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-red-900/30 disabled:opacity-50"
              >
                {isDeletingAccount ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-4 h-4" />
                    <span>Yes, Delete Account</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= FOLLOWERS / FOLLOWING MODAL ================= */}
      {connectionsModalType && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setConnectionsModalType(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-zinc-950 border border-zinc-800 rounded-3xl overflow-hidden shadow-2xl text-white"
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-zinc-800">
              <h3 className="font-bold text-sm capitalize">{connectionsModalType}</h3>
              <button
                onClick={() => setConnectionsModalType(null)}
                className="p-1 text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="max-h-96 overflow-y-auto p-3 space-y-2">
              {connectionsLoading ? (
                <div className="py-10 flex justify-center text-zinc-500">
                  <RefreshCw className="w-5 h-5 animate-spin" />
                </div>
              ) : connectionsError ? (
                <div className="py-8 text-center text-xs text-red-300">{connectionsError}</div>
              ) : connectionsList.length === 0 ? (
                <div className="py-10 text-center text-xs text-zinc-500">
                  No {connectionsModalType} yet.
                </div>
              ) : (
                connectionsList.map((u) => (
                  <div
                    key={u.id}
                    className="flex items-center justify-between gap-3 p-2.5 rounded-2xl hover:bg-zinc-900/70 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setConnectionsModalType(null);
                        onSelectUser(u.username);
                      }}
                      className="flex items-center gap-3 min-w-0 text-left flex-1 cursor-pointer"
                    >
                      <img
                        src={getAvatarUrl(u.avatar, u.gender)}
                        alt={u.username}
                        className="w-10 h-10 rounded-full object-cover ring-1 ring-zinc-800 flex-shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1">
                          <span className="text-xs font-bold text-white truncate">
                            @{u.username}
                          </span>
                          {u.isVerified && (
                            <CheckCircle2 className="w-3.5 h-3.5 text-sky-400 fill-sky-400/20 flex-shrink-0" />
                          )}
                        </div>
                        <div className="text-[11px] text-zinc-400 truncate">
                          {u.fullName}
                        </div>
                      </div>
                    </button>

                    {currentUser?.id !== u.id && (
                      <button
                        type="button"
                        onClick={() => handleToggleConnectionFollow(u.id)}
                        className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition-colors cursor-pointer flex-shrink-0 ${
                          u.isFollowing
                            ? "bg-zinc-800 hover:bg-zinc-700 text-zinc-200"
                            : "bg-rose-600 hover:bg-rose-500 text-white"
                        }`}
                      >
                        {u.isFollowing ? "Following" : "Follow"}
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================= POST DETAIL MODAL ================= */}
      {selectedPost && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setSelectedPost(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto"
          >
            <button
              onClick={() => setSelectedPost(null)}
              className="absolute -top-10 right-0 p-1 text-white hover:text-rose-400 cursor-pointer"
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
              onDeletePost={(deletedId) => {
                setSelectedPost(null);
                setPosts((prev) => prev.filter((p) => p.id !== deletedId));
              }}
              onShareToMessages={onShareToMessages}
              onRequireAuth={onRequireAuth}
            />
          </div>
        </div>
      )}
    </div>
  );
};

export { ProfileView };
