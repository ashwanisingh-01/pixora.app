const BASE_URL = "/api";
const SESSION_KEY = "pixora_session_token";

let unauthorizedHandler = null;

const setUnauthorizedHandler = (handler) => {
  unauthorizedHandler = handler;
};

const getStoredSessionToken = () => {
  try {
    return localStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
};

const setStoredSessionToken = (token) => {
  try {
    localStorage.setItem(SESSION_KEY, token);
  } catch {
  }
};

const clearStoredSessionToken = () => {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
  }
};

async function authFetch(url, options = {}) {
  const { skipAuthRedirect = false, ...fetchOptions } = options;
  const token = getStoredSessionToken();
  const headers = new Headers(fetchOptions.headers || {});
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  const res = await fetch(url, {
    ...fetchOptions,
    headers
  });

  if (res.status === 401 && !skipAuthRedirect) {
    clearStoredSessionToken();
    if (typeof unauthorizedHandler === "function") {
      unauthorizedHandler("Please log in to continue.");
    }
  }

  return res;
}

async function parseJsonOrThrow(res, fallbackMessage) {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || fallbackMessage);
    err.status = res.status;
    throw err;
  }
  return data;
}

const api = {
  // --- Auth & Session ---
  async getCurrentUser() {
    try {
      const token = getStoredSessionToken();
      if (!token) return null;
      const res = await authFetch(`${BASE_URL}/auth/me`, { skipAuthRedirect: true });
      if (res.status === 401 || !res.ok) {
        clearStoredSessionToken();
        return null;
      }
      const data = await res.json();
      if (data.sessionToken) {
        setStoredSessionToken(data.sessionToken);
      }
      return data.user || null;
    } catch {
      return null;
    }
  },
  async getAccounts() {
    const res = await authFetch(`${BASE_URL}/auth/accounts`);
    const data = await parseJsonOrThrow(res, "Please log in to continue.");
    return data.accounts || [];
  },
  async switchUser(userId) {
    const res = await authFetch(`${BASE_URL}/auth/switch`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId })
    });
    const data = await parseJsonOrThrow(res, "Failed to switch user");
    if (data.sessionToken) {
      setStoredSessionToken(data.sessionToken);
    }
    return data.user;
  },
  async logout() {
    try {
      await authFetch(`${BASE_URL}/auth/logout`, {
        method: "POST",
        skipAuthRedirect: true
      });
    } catch (err) {
      console.error("Logout error:", err);
    } finally {
      clearStoredSessionToken();
    }
  },
  async sendOtp(email) {
    const res = await authFetch(`${BASE_URL}/auth/send-otp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
      skipAuthRedirect: true
    });
    return parseJsonOrThrow(res, "Failed to send OTP verification code");
  },
  async registerWithOtp(payload) {
    const res = await authFetch(`${BASE_URL}/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      skipAuthRedirect: true
    });
    const data = await parseJsonOrThrow(res, "Registration failed");
    if (data.sessionToken) {
      setStoredSessionToken(data.sessionToken);
    }
    return data.user;
  },
  async requestLoginOtp(usernameOrEmail) {
    const res = await authFetch(`${BASE_URL}/auth/login-request`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ usernameOrEmail }),
      skipAuthRedirect: true
    });
    return parseJsonOrThrow(res, "Failed to request login code");
  },
  async verifyLoginOtp(email, otp) {
    const res = await authFetch(`${BASE_URL}/auth/login-verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, otp }),
      skipAuthRedirect: true
    });
    const data = await parseJsonOrThrow(res, "Login verification failed");
    if (data.sessionToken) {
      setStoredSessionToken(data.sessionToken);
    }
    return data.user;
  },
  async updateProfile(updates) {
    const res = await authFetch(`${BASE_URL}/auth/update-profile`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updates)
    });
    const data = await parseJsonOrThrow(res, "Failed to update profile");
    return data.user;
  },
  async removeProfilePhoto() {
    const res = await authFetch(`${BASE_URL}/auth/update-profile`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ removeAvatar: true })
    });
    const data = await parseJsonOrThrow(res, "Failed to remove profile photo");
    return data.user;
  },
  async deleteAccount() {
    const res = await authFetch(`${BASE_URL}/auth/account`, {
      method: "DELETE"
    });
    const data = await parseJsonOrThrow(res, "Failed to delete account");
    clearStoredSessionToken();
    return data;
  },
  // --- Creator Pro Verification & Payments ---
  async verifyProPayment(plan = "pro_badge") {
    const res = await authFetch(`${BASE_URL}/payments/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ plan })
    });
    const data = await parseJsonOrThrow(res, "Payment verification failed");
    return data.user;
  },
  // --- Users & Relationships ---
  async getUsers(q) {
    const url = q ? `${BASE_URL}/users?q=${encodeURIComponent(q)}` : `${BASE_URL}/users`;
    const res = await authFetch(url, { skipAuthRedirect: true });
    const data = await parseJsonOrThrow(res, "Failed to load users");
    return data.users;
  },
  async getUserProfile(username) {
    const res = await authFetch(`${BASE_URL}/users/${encodeURIComponent(username)}`, {
      skipAuthRedirect: true
    });
    return parseJsonOrThrow(res, "User not found");
  },
  async toggleFollow(userId) {
    const res = await authFetch(`${BASE_URL}/users/${userId}/follow`, { method: "POST" });
    return parseJsonOrThrow(res, "Follow action failed");
  },
  async getFollowers(userId) {
    const res = await authFetch(`${BASE_URL}/users/${userId}/followers`, { skipAuthRedirect: true });
    const data = await parseJsonOrThrow(res, "Failed to load followers");
    return data.users || [];
  },
  async getFollowing(userId) {
    const res = await authFetch(`${BASE_URL}/users/${userId}/following`, { skipAuthRedirect: true });
    const data = await parseJsonOrThrow(res, "Failed to load following");
    return data.users || [];
  },
  // --- Posts ---
  async getPosts() {
    const res = await authFetch(`${BASE_URL}/posts`, { skipAuthRedirect: true });
    const data = await parseJsonOrThrow(res, "Failed to load posts");
    return data.posts;
  },
  async getExplorePosts(category, query) {
    const params = new URLSearchParams();
    if (category) params.append("category", category);
    if (query) params.append("q", query);
    const res = await authFetch(`${BASE_URL}/posts/explore?${params.toString()}`, {
      skipAuthRedirect: true
    });
    const data = await parseJsonOrThrow(res, "Failed to load explore posts");
    return data.posts;
  },
  async createPost(post) {
    const res = await authFetch(`${BASE_URL}/posts`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(post)
    });
    const data = await parseJsonOrThrow(res, "Failed to create post");
    return data.post;
  },
  async updatePost(postId, updates) {
    const res = await authFetch(`${BASE_URL}/posts/${postId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updates)
    });
    const data = await parseJsonOrThrow(res, "Failed to update post");
    return data.post;
  },
  async deletePost(postId) {
    const res = await authFetch(`${BASE_URL}/posts/${postId}`, {
      method: "DELETE"
    });
    await parseJsonOrThrow(res, "Failed to delete post");
    return true;
  },
  async toggleLikePost(postId) {
    const res = await authFetch(`${BASE_URL}/posts/${postId}/like`, { method: "POST" });
    return parseJsonOrThrow(res, "Please log in to continue.");
  },
  async toggleSavePost(postId) {
    const res = await authFetch(`${BASE_URL}/posts/${postId}/save`, { method: "POST" });
    return parseJsonOrThrow(res, "Please log in to continue.");
  },
  async addComment(postId, text) {
    const res = await authFetch(`${BASE_URL}/posts/${postId}/comment`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text })
    });
    return parseJsonOrThrow(res, "Please log in to continue.");
  },
  // --- Stories ---
  async getStories() {
    const res = await authFetch(`${BASE_URL}/stories`, { skipAuthRedirect: true });
    const data = await parseJsonOrThrow(res, "Failed to load stories");
    return data.storyGroups;
  },
  async createStory(story) {
    const res = await authFetch(`${BASE_URL}/stories`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(story)
    });
    const data = await parseJsonOrThrow(res, "Failed to create story");
    return data.story;
  },
  async markStoryViewed(storyId) {
    await authFetch(`${BASE_URL}/stories/${storyId}/view`, {
      method: "POST",
      skipAuthRedirect: true
    });
  },
  async reactToStory(storyId, emoji) {
    const res = await authFetch(`${BASE_URL}/stories/${storyId}/react`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ emoji })
    });
    return parseJsonOrThrow(res, "Please log in to continue.");
  },
  // --- Reels ---
  async getReels() {
    const res = await authFetch(`${BASE_URL}/reels`, { skipAuthRedirect: true });
    const data = await parseJsonOrThrow(res, "Failed to load reels");
    return data.reels;
  },
  async createReel(reel) {
    const res = await authFetch(`${BASE_URL}/reels`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(reel)
    });
    const data = await parseJsonOrThrow(res, "Failed to create reel");
    return data.reel;
  },
  async toggleLikeReel(reelId) {
    const res = await authFetch(`${BASE_URL}/reels/${reelId}/like`, { method: "POST" });
    return parseJsonOrThrow(res, "Please log in to continue.");
  },
  async addReelComment(reelId, text) {
    const res = await authFetch(`${BASE_URL}/reels/${reelId}/comment`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text })
    });
    return parseJsonOrThrow(res, "Please log in to continue.");
  },
  // --- Direct Messages ---
  async getConversations() {
    const res = await authFetch(`${BASE_URL}/conversations`);
    const data = await parseJsonOrThrow(res, "Please log in to continue.");
    return data.conversations || [];
  },
  async getMessages(conversationId) {
    const res = await authFetch(`${BASE_URL}/conversations/${conversationId}/messages`);
    const data = await parseJsonOrThrow(res, "Please log in to continue.");
    return data.messages || [];
  },
  async sendMessage(conversationId, text, mediaUrl) {
    const res = await authFetch(`${BASE_URL}/conversations/${conversationId}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, mediaUrl })
    });
    const data = await parseJsonOrThrow(res, "Failed to send message");
    return data.message;
  },
  async startConversation(targetUserId) {
    const res = await authFetch(`${BASE_URL}/conversations/start`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ targetUserId })
    });
    const data = await parseJsonOrThrow(res, "Failed to start conversation");
    return data.conversation;
  },
  // --- Notifications ---
  async getNotifications() {
    const res = await authFetch(`${BASE_URL}/notifications`);
    const data = await parseJsonOrThrow(res, "Please log in to continue.");
    return data.notifications || [];
  },
  async markAllNotificationsRead() {
    const res = await authFetch(`${BASE_URL}/notifications/read-all`, { method: "POST" });
    return parseJsonOrThrow(res, "Please log in to continue.");
  }
};

export {
  api,
  clearStoredSessionToken,
  getStoredSessionToken,
  setStoredSessionToken,
  setUnauthorizedHandler
};
