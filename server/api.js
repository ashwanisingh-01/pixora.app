import { Router } from "express";
import crypto from "crypto";
import { DEFAULT_AVATAR_ICON, FEMALE_AVATAR_ICON } from "./db.js";
import { repository } from "./repository.js";
import { sendOtpEmailDetailed } from "./email.js";

const apiRouter = Router();

const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

const asString = (value) => {
  return typeof value === "string" ? value : null;
};

const generateUserId = () => {
  return "usr_" + Date.now().toString(36) + "_" + crypto.randomBytes(5).toString("hex");
};

const generateSessionToken = () => {
  return "pix_sess_" + crypto.randomBytes(24).toString("hex");
};

function extractSessionToken(req) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    return authHeader.substring(7).trim() || null;
  }
  if (typeof req.headers["x-session-token"] === "string") {
    return req.headers["x-session-token"].trim() || null;
  }
  return null;
}

async function getAuthUser(req) {
  const token = extractSessionToken(req);
  if (!token) return null;
  return repository.getUserBySessionToken(token);
}

// Strict authentication middleware: rejects missing, invalid, or expired sessions with 401
const requireAuth = asyncHandler(async (req, res, next) => {
  const user = await getAuthUser(req);
  if (!user) {
    return res.status(401).json({
      error: "Please log in to continue.",
      authRequired: true
    });
  }
  req.authUser = user;
  next();
});

// ================= AUTHENTICATION =================

apiRouter.get(
  "/auth/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = req.authUser;
    const counts = await repository.getUserCounts(user.id);
    res.json({ user: { ...user, ...counts } });
  })
);

apiRouter.get(
  "/auth/accounts",
  requireAuth,
  asyncHandler(async (_req, res) => {
    const users = await repository.getAllUsers();
    const accounts = users.map((u) => ({
      id: u.id,
      username: u.username,
      fullName: u.fullName,
      avatar: u.avatar,
      gender: u.gender,
      isVerified: u.isVerified
    }));
    res.json({ accounts });
  })
);

apiRouter.post(
  "/auth/switch",
  requireAuth,
  asyncHandler(async (req, res) => {
    const userId = asString(req.body?.userId)?.trim();
    if (!userId) {
      return res.status(400).json({ error: "User ID is required to switch account" });
    }
    const targetUser = await repository.findUserById(userId);
    if (!targetUser) {
      return res.status(404).json({ error: "User account not found" });
    }
    const oldToken = extractSessionToken(req);
    const newSessionToken = generateSessionToken();
    await repository.createSession(newSessionToken, targetUser.id);
    if (oldToken) {
      await repository.deleteSession(oldToken);
    }
    res.json({ success: true, sessionToken: newSessionToken, user: targetUser });
  })
);

apiRouter.post(
  "/auth/logout",
  asyncHandler(async (req, res) => {
    const token = extractSessionToken(req);
    if (token) {
      await repository.deleteSession(token);
    }
    res.json({ success: true, message: "Logged out successfully" });
  })
);

// ================= DISABLED SMTP ADMIN ROUTES =================

apiRouter.get("/admin/smtp-config", (_req, res) => {
  res.status(403).json({
    error: "SMTP configuration is managed exclusively via secure server environment variables."
  });
});

apiRouter.post("/admin/smtp-config", (_req, res) => {
  res.status(403).json({
    error: "SMTP configuration is managed exclusively via secure server environment variables."
  });
});

apiRouter.post("/admin/smtp-test", (_req, res) => {
  res.status(403).json({ error: "SMTP connection testing via HTTP is disabled." });
});

// ================= REGISTRATION & OTP LOGIN =================

apiRouter.post(
  "/auth/send-otp",
  asyncHandler(async (req, res) => {
    const email = asString(req.body?.email);
    if (!email || !email.includes("@")) {
      return res.status(400).json({ error: "A valid email address is required" });
    }
    const cleanEmail = email.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(cleanEmail)) {
      return res.status(400).json({ error: "Please enter a valid email format" });
    }
    const existingUser = await repository.findUserByEmail(cleanEmail);
    if (existingUser) {
      return res.status(400).json({
        error: `An account with ${cleanEmail} already exists. Please log in or switch to this account.`,
        accountExists: true,
        existingUserId: existingUser.id
      });
    }
    const otp = crypto.randomInt(100000, 1000000).toString();
    await repository.saveOtp(cleanEmail, otp, 15 * 60 * 1000);
    let delivery = { ok: false, userMessage: "We could not send the verification email. Please try again." };
    try {
      delivery = await sendOtpEmailDetailed(cleanEmail, otp);
    } catch (err) {
      console.error("sendOtpEmailDetailed dispatch caught error:", err?.message || err);
    }
    if (!delivery.ok) {
      await repository.deleteOtp(cleanEmail);
      return res.status(500).json({
        error: delivery.userMessage || "We could not send the verification email. Please try again.",
        emailDeliveryFailed: true
      });
    }
    res.json({
      success: true,
      message: "Verification code sent to your email. Please check your inbox.",
      email: cleanEmail
    });
  })
);

apiRouter.post(
  "/auth/register",
  asyncHandler(async (req, res) => {
    const fullName = asString(req.body?.fullName);
    const username = asString(req.body?.username);
    const email = asString(req.body?.email);
    const gender = asString(req.body?.gender);
    const otpRaw = req.body?.otp;
    const avatar = asString(req.body?.avatar);
    const address = asString(req.body?.address);
    if (!fullName || !fullName.trim()) {
      return res.status(400).json({ error: "Full Name is required" });
    }
    if (!username || !username.trim()) {
      return res.status(400).json({ error: "Username is required" });
    }
    const cleanUsername = username.toLowerCase().replace(/[^a-z0-9._]/g, "");
    if (cleanUsername.length < 3) {
      return res.status(400).json({ error: "Username must be at least 3 characters" });
    }
    if (!email || !email.includes("@")) {
      return res.status(400).json({ error: "A valid email address is required" });
    }
    if (gender !== "male" && gender !== "female") {
      return res.status(400).json({ error: "Please select gender: Male or Female" });
    }
    const otpStr = typeof otpRaw === "string" || typeof otpRaw === "number" ? String(otpRaw).trim() : "";
    if (otpStr.length !== 6) {
      return res.status(400).json({ error: "Please enter the 6-digit verification code" });
    }
    const cleanEmail = email.trim().toLowerCase();
    const otpResult = await repository.verifyAndConsumeOtp(cleanEmail, otpStr);
    if (!otpResult.valid) {
      if (otpResult.reason === "expired") {
        return res.status(400).json({ error: "Verification code has expired. Please request a new 6-digit code." });
      }
      return res.status(400).json({ error: "Invalid 6-digit verification code. Please check your email inbox." });
    }
    const existingUsername = await repository.findUserByUsername(cleanUsername);
    if (existingUsername) {
      return res.status(400).json({ error: "Username is already taken. Please choose another username." });
    }
    const existingEmail = await repository.findUserByEmail(cleanEmail);
    if (existingEmail) {
      return res.status(400).json({ error: "An account with this email address already exists." });
    }
    const uniqueUserId = generateUserId();
    const defaultAvatar = gender === "female" ? FEMALE_AVATAR_ICON : DEFAULT_AVATAR_ICON;
    const newUser = {
      id: uniqueUserId,
      username: cleanUsername,
      fullName: fullName.trim(),
      email: cleanEmail,
      gender,
      avatar: avatar && !avatar.includes("unsplash.com/photo-") && !avatar.includes("%232563EB") ? avatar : defaultAvatar,
      bio: `Pixora creator \u2728 ${gender === "female" ? "She/Her" : "He/Him"}`,
      address: address && address.trim() ? address.trim() : void 0,
      followersCount: 0,
      followingCount: 0,
      postsCount: 0,
      isFollowing: false,
      isVerified: false
    };
    const sessionToken = generateSessionToken();
    await repository.createUser(newUser);
    await repository.createSession(sessionToken, uniqueUserId);
    res.status(201).json({
      success: true,
      user: newUser,
      sessionToken,
      message: "Account created and verified successfully!"
    });
  })
);

apiRouter.post(
  "/auth/login-request",
  asyncHandler(async (req, res) => {
    const usernameOrEmail = asString(req.body?.usernameOrEmail);
    if (!usernameOrEmail || !usernameOrEmail.trim()) {
      return res.status(400).json({ error: "Username or Email is required." });
    }
    const user = await repository.findUserByUsernameOrEmail(usernameOrEmail);
    if (!user) {
      return res.status(404).json({ error: "Account not found. Please register a new account." });
    }
    const cleanEmail = (user.email || "").toLowerCase();
    if (!cleanEmail) {
      return res.status(400).json({ error: "This account has no associated email address." });
    }
    const otp = crypto.randomInt(100000, 1000000).toString();
    await repository.saveOtp(cleanEmail, otp, 15 * 60 * 1000);
    let delivery = { ok: false, userMessage: "We could not send the verification email. Please try again." };
    try {
      delivery = await sendOtpEmailDetailed(cleanEmail, otp);
    } catch (err) {
      console.error("sendOtpEmailDetailed dispatch caught error:", err?.message || err);
    }
    if (!delivery.ok) {
      await repository.deleteOtp(cleanEmail);
      return res.status(500).json({
        error: delivery.userMessage || "We could not send the verification email. Please try again.",
        emailDeliveryFailed: true
      });
    }
    res.json({
      success: true,
      message: "Verification code sent to the registered email address. Please check your inbox.",
      email: cleanEmail
    });
  })
);

apiRouter.post(
  "/auth/login-verify",
  asyncHandler(async (req, res) => {
    const email = asString(req.body?.email);
    const otpRaw = req.body?.otp;
    if (!email || !email.includes("@")) {
      return res.status(400).json({ error: "A valid email address is required." });
    }
    const otpStr = typeof otpRaw === "string" || typeof otpRaw === "number" ? String(otpRaw).trim() : "";
    if (otpStr.length !== 6) {
      return res.status(400).json({ error: "Please enter the 6-digit verification code." });
    }
    const cleanEmail = email.trim().toLowerCase();
    const otpResult = await repository.verifyAndConsumeOtp(cleanEmail, otpStr);
    if (!otpResult.valid) {
      if (otpResult.reason === "expired") {
        return res.status(400).json({ error: "Verification code has expired. Please request a new code." });
      }
      return res.status(400).json({ error: "Invalid or expired 6-digit verification code. Please request a new one." });
    }
    const user = await repository.findUserByEmail(cleanEmail);
    if (!user) {
      return res.status(404).json({ error: "User not found in the database." });
    }
    const sessionToken = generateSessionToken();
    await repository.createSession(sessionToken, user.id);
    res.status(200).json({
      success: true,
      user,
      sessionToken
    });
  })
);

// ================= PROTECTED ACCOUNT & PROFILE ACTIONS =================

apiRouter.post(
  "/auth/update-profile",
  requireAuth,
  asyncHandler(async (req, res) => {
    const current = req.authUser;
    const updates = {};
    if (typeof req.body?.fullName === "string") {
      const trimmedName = req.body.fullName.trim();
      if (!trimmedName) {
        return res.status(400).json({ error: "Full name cannot be empty." });
      }
      updates.fullName = trimmedName;
    }
    if (typeof req.body?.username === "string") {
      const cleanUsername = req.body.username.trim().toLowerCase().replace(/[^a-z0-9._]/g, "");
      if (cleanUsername.length < 3) {
        return res.status(400).json({ error: "Username must be at least 3 characters (letters, numbers, dots, underscores)." });
      }
      if (cleanUsername !== current.username.toLowerCase()) {
        const existing = await repository.findUserByUsername(cleanUsername);
        if (existing && existing.id !== current.id) {
          return res.status(400).json({ error: "Username is already taken. Please choose another." });
        }
      }
      updates.username = cleanUsername;
    }
    if (typeof req.body?.gender === "string") {
      if (req.body.gender === "male" || req.body.gender === "female" || req.body.gender === "other") {
        updates.gender = req.body.gender;
      }
    }
    if (typeof req.body?.bio === "string") updates.bio = req.body.bio;
    if (typeof req.body?.website === "string") updates.website = req.body.website.trim();
    if (typeof req.body?.address === "string") updates.address = req.body.address.trim();
    if (req.body?.removeAvatar === true) {
      const effectiveGender = updates.gender || current.gender;
      updates.avatar = effectiveGender === "female" ? FEMALE_AVATAR_ICON : DEFAULT_AVATAR_ICON;
    } else if (typeof req.body?.avatar === "string") {
      updates.avatar = req.body.avatar;
    }
    const updatedUser = await repository.updateUserProfile(current.id, updates) || current;
    const counts = await repository.getUserCounts(current.id);
    res.json({ success: true, user: { ...updatedUser, ...counts } });
  })
);

apiRouter.delete(
  "/auth/account",
  requireAuth,
  asyncHandler(async (req, res) => {
    const current = req.authUser;
    const activeToken = extractSessionToken(req);
    await repository.deleteAccountCascade(current, activeToken);
    res.json({
      success: true,
      message: "Your account and all associated data have been permanently deleted."
    });
  })
);

apiRouter.post(
  "/payments/verify",
  requireAuth,
  asyncHandler(async (req, res) => {
    const current = req.authUser;
    const updatedUser = await repository.verifyCreatorPro(current.id) || current;
    res.json({
      success: true,
      message: "Pixora Pro verified successfully",
      user: updatedUser
    });
  })
);

// ================= USERS & FOLLOWS =================

apiRouter.get(
  "/users",
  asyncHandler(async (req, res) => {
    const current = await getAuthUser(req);
    const q = asString(req.query.q) || void 0;
    const users = await repository.listOtherUsers(current?.id, q);
    res.json({ users });
  })
);

apiRouter.get(
  "/users/:username",
  asyncHandler(async (req, res) => {
    const username = req.params.username;
    const current = await getAuthUser(req);
    const bundle = await repository.getProfileBundle(username, current?.id);
    if (!bundle) {
      return res.status(404).json({ error: "User not found" });
    }
    res.json(bundle);
  })
);

apiRouter.post(
  "/users/:id/follow",
  requireAuth,
  asyncHandler(async (req, res) => {
    const targetId = req.params.id;
    const current = req.authUser;
    if (current.id === targetId) {
      return res.status(400).json({ error: "Cannot follow yourself" });
    }
    const result = await repository.toggleFollow(current, targetId);
    res.json({ success: true, ...result });
  })
);

apiRouter.get(
  "/users/:id/followers",
  asyncHandler(async (req, res) => {
    const current = await getAuthUser(req);
    const users = await repository.getFollowersList(req.params.id, current?.id);
    res.json({ users });
  })
);

apiRouter.get(
  "/users/:id/following",
  asyncHandler(async (req, res) => {
    const current = await getAuthUser(req);
    const users = await repository.getFollowingList(req.params.id, current?.id);
    res.json({ users });
  })
);

// ================= POSTS =================

apiRouter.get(
  "/posts",
  asyncHandler(async (req, res) => {
    const current = await getAuthUser(req);
    const posts = await repository.getPostsFeed(current?.id);
    res.json({ posts });
  })
);

apiRouter.get(
  "/posts/explore",
  asyncHandler(async (req, res) => {
    const current = await getAuthUser(req);
    const category = asString(req.query.category) || void 0;
    const q = asString(req.query.q) || void 0;
    const posts = await repository.explorePosts(current?.id, category, q);
    res.json({ posts });
  })
);

apiRouter.post(
  "/posts",
  requireAuth,
  asyncHandler(async (req, res) => {
    const current = req.authUser;
    const { mediaUrls, mediaType = "image", caption = "", location, musicTrack, aspectRatio = "1:1", filter, tags } = req.body || {};
    if (!Array.isArray(mediaUrls) || mediaUrls.length === 0 || !mediaUrls.every((u) => typeof u === "string")) {
      return res.status(400).json({ error: "Media URL is required" });
    }
    const safeMediaType = mediaUrls.length > 1 ? "carousel" : mediaType === "video" || mediaType === "carousel" ? mediaType : "image";
    const safeAspectRatio = aspectRatio === "4:5" || aspectRatio === "16:9" ? aspectRatio : "1:1";
    const newPost = {
      id: `post_${Date.now()}`,
      userId: current.id,
      username: current.username,
      userAvatar: current.avatar,
      isVerified: current.isVerified,
      mediaType: safeMediaType,
      mediaUrls,
      caption: typeof caption === "string" ? caption : "",
      location: typeof location === "string" ? location : void 0,
      musicTrack: typeof musicTrack === "string" ? musicTrack : void 0,
      likesCount: 0,
      commentsCount: 0,
      isLiked: false,
      isSaved: false,
      createdAt: new Date().toISOString(),
      aspectRatio: safeAspectRatio,
      filter: typeof filter === "string" ? filter : void 0,
      tags: Array.isArray(tags) ? tags.filter((t) => typeof t === "string") : [],
      comments: []
    };
    await repository.createPost(newPost);
    res.status(201).json({ success: true, post: newPost });
  })
);

const handleUpdatePost = asyncHandler(async (req, res) => {
  const current = req.authUser;
  const updates = {};
  if (typeof req.body?.caption === "string") updates.caption = req.body.caption;
  if (typeof req.body?.location === "string") updates.location = req.body.location;
  if (typeof req.body?.musicTrack === "string") updates.musicTrack = req.body.musicTrack;
  if (Array.isArray(req.body?.tags)) updates.tags = req.body.tags.filter((t) => typeof t === "string");
  if (Object.keys(updates).length === 0) {
    return res.status(400).json({ error: "No valid fields provided to update" });
  }
  const result = await repository.updatePost(current, req.params.id, updates);
  if (result.status === "not_found") {
    return res.status(404).json({ error: "Post not found" });
  }
  if (result.status === "forbidden") {
    return res.status(403).json({ error: "You are not authorized to edit this post" });
  }
  res.json({ success: true, post: result.post });
});

apiRouter.put("/posts/:id", requireAuth, handleUpdatePost);
apiRouter.patch("/posts/:id", requireAuth, handleUpdatePost);

apiRouter.delete(
  "/posts/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const current = req.authUser;
    const postId = req.params.id;
    const result = await repository.deletePost(current, postId);
    if (result === "not_found") {
      return res.status(404).json({ error: "Post not found" });
    }
    if (result === "forbidden") {
      return res.status(403).json({ error: "You are not authorized to delete this post" });
    }
    res.json({ success: true, message: "Post deleted successfully from database", postId });
  })
);

apiRouter.post(
  "/posts/:id/like",
  requireAuth,
  asyncHandler(async (req, res) => {
    const result = await repository.togglePostLike(req.authUser, req.params.id);
    res.json({ success: true, ...result });
  })
);

apiRouter.post(
  "/posts/:id/save",
  requireAuth,
  asyncHandler(async (req, res) => {
    const result = await repository.togglePostSave(req.authUser, req.params.id);
    res.json({ success: true, ...result });
  })
);

apiRouter.post(
  "/posts/:id/comment",
  requireAuth,
  asyncHandler(async (req, res) => {
    const current = req.authUser;
    const text = asString(req.body?.text);
    if (!text || !text.trim()) {
      return res.status(400).json({ error: "Comment text is required" });
    }
    const newComment = {
      id: `c_${Date.now()}`,
      userId: current.id,
      username: current.username,
      userAvatar: current.avatar,
      text: text.trim(),
      createdAt: new Date().toISOString(),
      likesCount: 0
    };
    await repository.addPostComment(current, req.params.id, newComment);
    res.status(201).json({ success: true, comment: newComment });
  })
);

// ================= STORIES =================

apiRouter.get(
  "/stories",
  asyncHandler(async (req, res) => {
    const current = await getAuthUser(req);
    const result = await repository.getActiveStoryGroups(current?.id);
    res.json(result);
  })
);

apiRouter.post(
  "/stories",
  requireAuth,
  asyncHandler(async (req, res) => {
    const current = req.authUser;
    const mediaUrl = asString(req.body?.mediaUrl);
    if (!mediaUrl) return res.status(400).json({ error: "Media URL is required" });
    const mediaType = req.body?.mediaType === "video" ? "video" : "image";
    const now = Date.now();
    const newStory = {
      id: `story_${now}`,
      userId: current.id,
      username: current.username,
      userAvatar: current.avatar,
      mediaUrl,
      mediaType,
      createdAt: now,
      expiresAt: now + 24 * 60 * 60 * 1000,
      caption: asString(req.body?.caption) || void 0,
      filter: asString(req.body?.filter) || void 0,
      stickers: Array.isArray(req.body?.stickers) ? req.body.stickers : [],
      viewsCount: 0,
      hasViewed: true
    };
    await repository.createStory(newStory);
    res.status(201).json({ success: true, story: newStory });
  })
);

apiRouter.post(
  "/stories/:id/view",
  asyncHandler(async (req, res) => {
    await repository.markStoryViewed(req.params.id);
    res.json({ success: true });
  })
);

apiRouter.post(
  "/stories/:id/react",
  requireAuth,
  asyncHandler(async (req, res) => {
    const current = req.authUser;
    const emoji = asString(req.body?.emoji) || "\u2764\uFE0F";
    const ok = await repository.reactToStory(current, req.params.id, emoji);
    if (!ok) return res.status(404).json({ error: "Story not found" });
    res.json({ success: true, emoji });
  })
);

// ================= REELS =================

apiRouter.get(
  "/reels",
  asyncHandler(async (req, res) => {
    const current = await getAuthUser(req);
    const reels = await repository.getReels(current?.id);
    res.json({ reels });
  })
);

apiRouter.post(
  "/reels",
  requireAuth,
  asyncHandler(async (req, res) => {
    const current = req.authUser;
    const videoUrl = asString(req.body?.videoUrl);
    if (!videoUrl) return res.status(400).json({ error: "Video URL is required" });
    const caption = asString(req.body?.caption) || "";
    const thumbnailUrl = asString(req.body?.thumbnailUrl) || videoUrl;
    const rawAudio = req.body?.audioTrack;
    const audioTrack =
      rawAudio && typeof rawAudio.title === "string" && typeof rawAudio.artist === "string"
        ? { title: rawAudio.title, artist: rawAudio.artist }
        : { title: `${current.username} \u2022 Original Audio`, artist: current.username };
    const newReel = {
      id: `reel_${Date.now()}`,
      userId: current.id,
      username: current.username,
      userAvatar: current.avatar,
      isVerified: current.isVerified,
      videoUrl,
      thumbnailUrl,
      caption,
      audioTrack,
      likesCount: 0,
      commentsCount: 0,
      sharesCount: 0,
      isLiked: false,
      isSaved: false,
      createdAt: new Date().toISOString(),
      comments: []
    };
    await repository.createReel(newReel);
    res.status(201).json({ success: true, reel: newReel });
  })
);

apiRouter.post(
  "/reels/:id/like",
  requireAuth,
  asyncHandler(async (req, res) => {
    const result = await repository.toggleReelLike(req.authUser, req.params.id);
    res.json({ success: true, ...result });
  })
);

apiRouter.post(
  "/reels/:id/comment",
  requireAuth,
  asyncHandler(async (req, res) => {
    const current = req.authUser;
    const text = asString(req.body?.text);
    if (!text || !text.trim()) {
      return res.status(400).json({ error: "Comment text is required" });
    }
    const newComment = {
      id: `rc_${Date.now()}`,
      userId: current.id,
      username: current.username,
      userAvatar: current.avatar,
      text: text.trim(),
      createdAt: new Date().toISOString(),
      likesCount: 0
    };
    await repository.addReelComment(req.params.id, newComment);
    res.status(201).json({ success: true, comment: newComment });
  })
);

// ================= DIRECT MESSAGES (PROTECTED & PARTICIPANT-SCOPED) =================

apiRouter.get(
  "/conversations",
  requireAuth,
  asyncHandler(async (req, res) => {
    const conversations = await repository.getUserConversations(req.authUser.id);
    res.json({ conversations });
  })
);

apiRouter.get(
  "/conversations/:id/messages",
  requireAuth,
  asyncHandler(async (req, res) => {
    const conv = await repository.getConversationById(req.params.id);
    if (!conv) {
      return res.status(404).json({ error: "Conversation not found" });
    }
    const isParticipant = conv.participants.some((p) => p.id === req.authUser.id);
    if (!isParticipant) {
      return res.status(403).json({ error: "You are not authorized to view this conversation" });
    }
    const messages = await repository.getConversationMessages(req.params.id);
    res.json({ messages });
  })
);

apiRouter.post(
  "/conversations/:id/messages",
  requireAuth,
  asyncHandler(async (req, res) => {
    const current = req.authUser;
    const conv = await repository.getConversationById(req.params.id);
    if (!conv) {
      return res.status(404).json({ error: "Conversation not found" });
    }
    const isParticipant = conv.participants.some((p) => p.id === current.id);
    if (!isParticipant) {
      return res.status(403).json({ error: "You are not authorized to message in this conversation" });
    }
    const text = asString(req.body?.text) || "";
    const mediaUrl = asString(req.body?.mediaUrl) || void 0;
    if (!text && !mediaUrl) {
      return res.status(400).json({ error: "Message cannot be empty" });
    }
    const newMsg = {
      id: `m_${Date.now()}`,
      conversationId: req.params.id,
      senderId: current.id,
      text,
      mediaUrl,
      createdAt: new Date().toISOString(),
      isRead: false
    };
    await repository.sendMessage(newMsg);
    res.status(201).json({ success: true, message: newMsg });
  })
);

apiRouter.post(
  "/conversations/start",
  requireAuth,
  asyncHandler(async (req, res) => {
    const current = req.authUser;
    const targetUserId = asString(req.body?.targetUserId)?.trim();
    if (!targetUserId) {
      return res.status(400).json({ error: "Recipient user ID is required" });
    }
    const recipient = await repository.findUserById(targetUserId);
    if (!recipient) {
      return res.status(404).json({ error: "Recipient not found" });
    }
    const conversation = await repository.startConversation(current, recipient);
    res.json({ conversation });
  })
);

// ================= NOTIFICATIONS (PROTECTED) =================

apiRouter.get(
  "/notifications",
  requireAuth,
  asyncHandler(async (req, res) => {
    const notifications = await repository.getNotifications(req.authUser.id);
    res.json({ notifications });
  })
);

apiRouter.post(
  "/notifications/read-all",
  requireAuth,
  asyncHandler(async (req, res) => {
    await repository.markAllNotificationsRead(req.authUser.id);
    res.json({ success: true });
  })
);

export { apiRouter };
