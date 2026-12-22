import crypto from "crypto";
import { db } from "./db.js";
import { isMongoConnected } from "./mongo.js";
import {
  UserModel,
  SessionModel,
  OtpModel,
  FollowModel,
  LikeModel,
  SavedPostModel,
  ReelLikeModel,
  ReelSaveModel,
  PostModel,
  StoryModel,
  ReelModel,
  ConversationModel,
  MessageModel,
  NotificationModel
} from "./models.js";
function escapeRegex(input) {
  return input.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function hashOtp(otp) {
  return crypto.createHash("sha256").update(otp).digest("hex");
}
function safeHashEqual(a, b) {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}
function stripUser(doc) {
  if (!doc) return null;
  const { _id: _ignoreId, usernameLower: _ignoreLower, ...rest } = doc;
  return rest;
}
function stripConversation(doc) {
  const { _id: _ignoreId, participantIds: _ignoreIds, ...rest } = doc;
  return rest;
}
function stripDoc(doc) {
  const { _id: _ignoreId, ...rest } = doc;
  return rest;
}
const memoryOtpStore = /* @__PURE__ */ new Map();
const repository = {
  // ================= OTP =================
  async saveOtp(email, otp, ttlMs = 15 * 60 * 1e3) {
    const cleanEmail = email.trim().toLowerCase();
    const expiresAt = Date.now() + ttlMs;
    const otpHash = hashOtp(String(otp).trim());
    if (isMongoConnected()) {
      await OtpModel.findOneAndUpdate(
        { email: cleanEmail },
        {
          $set: {
            email: cleanEmail,
            otpHash,
            expiresAt,
            expireDate: new Date(expiresAt)
          }
        },
        { upsert: true, new: true }
      );
      return;
    }
    memoryOtpStore.set(cleanEmail, { otpHash, expiresAt });
  },
  async deleteOtp(email) {
    const cleanEmail = email.trim().toLowerCase();
    if (isMongoConnected()) {
      await OtpModel.deleteOne({ email: cleanEmail });
      return;
    }
    memoryOtpStore.delete(cleanEmail);
  },
  async verifyAndConsumeOtp(email, otpInput) {
    const cleanEmail = email.trim().toLowerCase();
    const inputHash = hashOtp(String(otpInput).trim());
    if (isMongoConnected()) {
      const record = await OtpModel.findOne({ email: cleanEmail }).lean();
      if (!record) return { valid: false, reason: "missing" };
      if (Date.now() > record.expiresAt) {
        await OtpModel.deleteOne({ email: cleanEmail });
        return { valid: false, reason: "expired" };
      }
      if (!safeHashEqual(record.otpHash, inputHash)) {
        return { valid: false, reason: "invalid" };
      }
      await OtpModel.deleteOne({ email: cleanEmail });
      return { valid: true };
    }
    const stored = memoryOtpStore.get(cleanEmail);
    if (!stored) return { valid: false, reason: "missing" };
    if (Date.now() > stored.expiresAt) {
      memoryOtpStore.delete(cleanEmail);
      return { valid: false, reason: "expired" };
    }
    if (!safeHashEqual(stored.otpHash, inputHash)) {
      return { valid: false, reason: "invalid" };
    }
    memoryOtpStore.delete(cleanEmail);
    return { valid: true };
  },
  // ================= SESSIONS =================
  async createSession(token, userId, ttlMs = 30 * 24 * 60 * 60 * 1e3) {
    const now = Date.now();
    const expiresAt = now + ttlMs;
    if (isMongoConnected()) {
      await SessionModel.create({
        token,
        userId,
        createdAt: now,
        expiresAt,
        expireDate: new Date(expiresAt)
      });
      return;
    }
    db.update((d) => {
      d.sessions[token] = { userId, createdAt: now, expiresAt };
    });
  },
  async deleteSession(token) {
    if (isMongoConnected()) {
      await SessionModel.deleteOne({ token });
      return;
    }
    db.update((d) => {
      delete d.sessions[token];
    });
  },
  async getUserBySessionToken(token) {
    if (!token) return null;
    if (isMongoConnected()) {
      const session2 = await SessionModel.findOne({ token }).lean();
      if (!session2 || Date.now() >= session2.expiresAt) {
        if (session2) await SessionModel.deleteOne({ token });
        return null;
      }
      const user = await UserModel.findOne({ id: session2.userId }).lean();
      return stripUser(user);
    }
    const data = db.getData();
    const session = data.sessions?.[token];
    if (session) {
      if (Date.now() < session.expiresAt) {
        return data.users.find((u) => u.id === session.userId) || null;
      }
      db.update((d) => {
        delete d.sessions[token];
      });
    }
    return null;
  },
  async getPrimaryUser() {
    if (isMongoConnected()) {
      const user = await UserModel.findOne({}).lean();
      return stripUser(user);
    }
    return db.getData().users[0] || null;
  },
  // ================= USERS =================
  async getAllUsers() {
    if (isMongoConnected()) {
      const users = await UserModel.find({}).lean();
      return users.map((u) => stripUser(u));
    }
    return [...db.getData().users];
  },
  async findUserById(userId) {
    if (isMongoConnected()) {
      const user = await UserModel.findOne({ id: userId }).lean();
      return stripUser(user);
    }
    return db.getData().users.find((u) => u.id === userId) || null;
  },
  async findUserByEmail(email) {
    const cleanEmail = email.trim().toLowerCase();
    if (isMongoConnected()) {
      const user = await UserModel.findOne({ email: cleanEmail }).lean();
      return stripUser(user);
    }
    return db.getData().users.find((u) => u.email?.toLowerCase() === cleanEmail) || null;
  },
  async findUserByUsername(username) {
    const cleanUsername = username.trim().toLowerCase();
    if (isMongoConnected()) {
      const user = await UserModel.findOne({ usernameLower: cleanUsername }).lean();
      return stripUser(user);
    }
    return db.getData().users.find((u) => u.username.toLowerCase() === cleanUsername) || null;
  },
  async findUserByUsernameOrEmail(input) {
    const cleanInput = input.trim().toLowerCase();
    if (isMongoConnected()) {
      const user = await UserModel.findOne({
        $or: [{ usernameLower: cleanInput }, { email: cleanInput }]
      }).lean();
      return stripUser(user);
    }
    return db.getData().users.find(
      (u) => u.username.toLowerCase() === cleanInput || u.email?.toLowerCase() === cleanInput
    ) || null;
  },
  async findUserByUsernameOrId(identifier) {
    const cleanLower = identifier.trim().toLowerCase();
    if (isMongoConnected()) {
      const user = await UserModel.findOne({
        $or: [{ usernameLower: cleanLower }, { id: identifier }]
      }).lean();
      return stripUser(user);
    }
    return db.getData().users.find((u) => u.username.toLowerCase() === cleanLower || u.id === identifier) || null;
  },
  async createUser(newUser) {
    if (isMongoConnected()) {
      const doc = {
        ...newUser,
        usernameLower: newUser.username.toLowerCase()
      };
      if (newUser.email && newUser.email.trim()) {
        doc.email = newUser.email.trim().toLowerCase();
      } else {
        delete doc.email;
      }
      await UserModel.create(doc);
      return newUser;
    }
    db.update((d) => {
      d.users.push(newUser);
    });
    return newUser;
  },
  async getUserCounts(userId) {
    if (isMongoConnected()) {
      const [followersCount, followingCount, postsCount] = await Promise.all([
        FollowModel.countDocuments({ followingId: userId }),
        FollowModel.countDocuments({ followerId: userId }),
        PostModel.countDocuments({ userId })
      ]);
      return { followersCount, followingCount, postsCount };
    }
    const data = db.getData();
    return {
      followersCount: data.follows.filter((f) => f.followingId === userId).length,
      followingCount: data.follows.filter((f) => f.followerId === userId).length,
      postsCount: data.posts.filter((p) => p.userId === userId).length
    };
  },
  async updateUserProfile(userId, updates) {
    const cleanUpdates = {};
    if (updates.fullName !== void 0) cleanUpdates.fullName = updates.fullName;
    if (updates.bio !== void 0) cleanUpdates.bio = updates.bio;
    if (updates.website !== void 0) cleanUpdates.website = updates.website;
    if (updates.avatar !== void 0) cleanUpdates.avatar = updates.avatar;
    if (updates.address !== void 0) cleanUpdates.address = updates.address;
    if (updates.gender !== void 0) cleanUpdates.gender = updates.gender;
    if (updates.username !== void 0) {
      cleanUpdates.username = updates.username;
      cleanUpdates.usernameLower = updates.username.toLowerCase();
    }
    if (isMongoConnected()) {
      const updated = await UserModel.findOneAndUpdate(
        { id: userId },
        { $set: cleanUpdates },
        { new: true }
      ).lean();
      if (!updated) return null;
      const cleanUser = stripUser(updated);
      const syncOps = [];
      const postSet = {};
      const storySet = {};
      const reelSet = {};
      const notifSet = {};
      if (cleanUpdates.avatar !== void 0) {
        postSet.userAvatar = cleanUser.avatar;
        storySet.userAvatar = cleanUser.avatar;
        reelSet.userAvatar = cleanUser.avatar;
        notifSet["sender.avatar"] = cleanUser.avatar;
      }
      if (cleanUpdates.username !== void 0) {
        postSet.username = cleanUser.username;
        storySet.username = cleanUser.username;
        reelSet.username = cleanUser.username;
        notifSet["sender.username"] = cleanUser.username;
      }
      if (Object.keys(postSet).length > 0) {
        syncOps.push(PostModel.updateMany({ userId }, { $set: postSet }));
      }
      if (Object.keys(storySet).length > 0) {
        syncOps.push(StoryModel.updateMany({ userId }, { $set: storySet }));
      }
      if (Object.keys(reelSet).length > 0) {
        syncOps.push(ReelModel.updateMany({ userId }, { $set: reelSet }));
      }
      if (Object.keys(notifSet).length > 0) {
        syncOps.push(NotificationModel.updateMany({ "sender.id": userId }, { $set: notifSet }));
      }
      if (cleanUpdates.avatar !== void 0 || cleanUpdates.username !== void 0) {
        const commentSet = {};
        if (cleanUpdates.avatar !== void 0) commentSet["comments.$[c].userAvatar"] = cleanUser.avatar;
        if (cleanUpdates.username !== void 0) commentSet["comments.$[c].username"] = cleanUser.username;
        syncOps.push(
          PostModel.updateMany(
            { "comments.userId": userId },
            { $set: commentSet },
            { arrayFilters: [{ "c.userId": userId }] }
          ),
          ReelModel.updateMany(
            { "comments.userId": userId },
            { $set: commentSet },
            { arrayFilters: [{ "c.userId": userId }] }
          )
        );
      }
      if (
        cleanUpdates.avatar !== void 0 ||
        cleanUpdates.username !== void 0 ||
        cleanUpdates.fullName !== void 0 ||
        cleanUpdates.gender !== void 0
      ) {
        const participantSet = { "participants.$[p].avatar": cleanUser.avatar, "participants.$[p].username": cleanUser.username, "participants.$[p].fullName": cleanUser.fullName };
        if (cleanUser.gender) participantSet["participants.$[p].gender"] = cleanUser.gender;
        syncOps.push(
          ConversationModel.updateMany(
            { "participants.id": userId },
            { $set: participantSet },
            { arrayFilters: [{ "p.id": userId }] }
          )
        );
      }
      if (syncOps.length > 0) {
        await Promise.all(syncOps);
      }
      return cleanUser;
    }
    let updatedUser = null;
    db.update((d) => {
      const user = d.users.find((u) => u.id === userId);
      if (user) {
        if (cleanUpdates.fullName !== void 0) user.fullName = cleanUpdates.fullName;
        if (cleanUpdates.bio !== void 0) user.bio = cleanUpdates.bio;
        if (cleanUpdates.website !== void 0) user.website = cleanUpdates.website;
        if (cleanUpdates.avatar !== void 0) user.avatar = cleanUpdates.avatar;
        if (cleanUpdates.address !== void 0) user.address = cleanUpdates.address;
        if (cleanUpdates.gender !== void 0) user.gender = cleanUpdates.gender;
        if (cleanUpdates.username !== void 0) user.username = cleanUpdates.username;
        updatedUser = { ...user };
        for (const p of d.posts) {
          if (p.userId === userId) {
            p.userAvatar = user.avatar;
            p.username = user.username;
          }
          if (Array.isArray(p.comments)) {
            for (const c of p.comments) {
              if (c.userId === userId) {
                c.userAvatar = user.avatar;
                c.username = user.username;
              }
            }
          }
        }
        for (const r of d.reels) {
          if (r.userId === userId) {
            r.userAvatar = user.avatar;
            r.username = user.username;
          }
          if (Array.isArray(r.comments)) {
            for (const c of r.comments) {
              if (c.userId === userId) {
                c.userAvatar = user.avatar;
                c.username = user.username;
              }
            }
          }
        }
        for (const s of d.stories) {
          if (s.userId === userId) {
            s.userAvatar = user.avatar;
            s.username = user.username;
          }
        }
        for (const conv of d.conversations) {
          conv.participants = conv.participants.map((p) =>
            p.id === userId
              ? { ...p, username: user.username, fullName: user.fullName, avatar: user.avatar, gender: user.gender }
              : p
          );
        }
        for (const n of d.notifications) {
          if (n.sender?.id === userId) {
            n.sender = { ...n.sender, username: user.username, avatar: user.avatar };
          }
        }
      }
    });
    return updatedUser;
  },
  async getFollowersList(targetUserId, currentUserId) {
    if (isMongoConnected()) {
      const [follows, viewerFollows] = await Promise.all([
        FollowModel.find({ followingId: targetUserId }).lean(),
        currentUserId ? FollowModel.find({ followerId: currentUserId }).lean() : Promise.resolve([])
      ]);
      const followerIds = follows.map((f) => f.followerId);
      if (followerIds.length === 0) return [];
      const users = await UserModel.find({ id: { $in: followerIds } }).lean();
      const viewerFollowingSet = new Set(viewerFollows.map((f) => f.followingId));
      return users.map((u) => {
        const clean = stripUser(u);
        return {
          id: clean.id,
          username: clean.username,
          fullName: clean.fullName,
          avatar: clean.avatar,
          gender: clean.gender,
          isVerified: clean.isVerified,
          isFollowing: viewerFollowingSet.has(clean.id)
        };
      });
    }
    const data = db.getData();
    const followerIds = new Set(data.follows.filter((f) => f.followingId === targetUserId).map((f) => f.followerId));
    return data.users.filter((u) => followerIds.has(u.id)).map((u) => ({
      id: u.id,
      username: u.username,
      fullName: u.fullName,
      avatar: u.avatar,
      gender: u.gender,
      isVerified: u.isVerified,
      isFollowing: currentUserId ? data.follows.some((f) => f.followerId === currentUserId && f.followingId === u.id) : false
    }));
  },
  async getFollowingList(targetUserId, currentUserId) {
    if (isMongoConnected()) {
      const [follows, viewerFollows] = await Promise.all([
        FollowModel.find({ followerId: targetUserId }).lean(),
        currentUserId ? FollowModel.find({ followerId: currentUserId }).lean() : Promise.resolve([])
      ]);
      const followingIds = follows.map((f) => f.followingId);
      if (followingIds.length === 0) return [];
      const users = await UserModel.find({ id: { $in: followingIds } }).lean();
      const viewerFollowingSet = new Set(viewerFollows.map((f) => f.followingId));
      return users.map((u) => {
        const clean = stripUser(u);
        return {
          id: clean.id,
          username: clean.username,
          fullName: clean.fullName,
          avatar: clean.avatar,
          gender: clean.gender,
          isVerified: clean.isVerified,
          isFollowing: viewerFollowingSet.has(clean.id)
        };
      });
    }
    const data = db.getData();
    const followingIds = new Set(data.follows.filter((f) => f.followerId === targetUserId).map((f) => f.followingId));
    return data.users.filter((u) => followingIds.has(u.id)).map((u) => ({
      id: u.id,
      username: u.username,
      fullName: u.fullName,
      avatar: u.avatar,
      gender: u.gender,
      isVerified: u.isVerified,
      isFollowing: currentUserId ? data.follows.some((f) => f.followerId === currentUserId && f.followingId === u.id) : false
    }));
  },
  async verifyCreatorPro(userId) {
    const notification = {
      id: `notif_${Date.now()}`,
      userId,
      sender: {
        id: "pixora_official",
        username: "pixora",
        avatar: "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=100"
      },
      type: "mention",
      text: "Congratulations! Your Pixora Verified Creator Pro badge is now active.",
      createdAt: (/* @__PURE__ */ new Date()).toISOString(),
      isRead: false
    };
    if (isMongoConnected()) {
      const updated = await UserModel.findOneAndUpdate(
        { id: userId },
        { $set: { isVerified: true } },
        { new: true }
      ).lean();
      if (updated) {
        await NotificationModel.create(notification);
      }
      return stripUser(updated);
    }
    let updatedUser = null;
    db.update((d) => {
      const user = d.users.find((u) => u.id === userId);
      if (user) {
        user.isVerified = true;
        updatedUser = { ...user };
        d.notifications.unshift(notification);
      }
    });
    return updatedUser;
  },
  async deleteAccountCascade(user, activeToken) {
    const userId = user.id;
    const usernameLower = user.username.toLowerCase();
    if (isMongoConnected()) {
      const [userPosts, userReels, userConvs] = await Promise.all([
        PostModel.find({
          $or: [{ userId }, { username: new RegExp(`^${escapeRegex(user.username)}$`, "i") }]
        }).select("id").lean(),
        ReelModel.find({
          $or: [{ userId }, { username: new RegExp(`^${escapeRegex(user.username)}$`, "i") }]
        }).select("id").lean(),
        ConversationModel.find({ participantIds: userId }).select("id").lean()
      ]);
      const postIds = userPosts.map((p) => p.id);
      const reelIds = userReels.map((r) => r.id);
      const convIds = userConvs.map((c) => c.id);
      const usernameRegex = new RegExp(`^${escapeRegex(user.username)}$`, "i");
      await Promise.all([
        UserModel.deleteOne({ id: userId }),
        SessionModel.deleteMany(activeToken ? { $or: [{ userId }, { token: activeToken }] } : { userId }),
        PostModel.deleteMany({ id: { $in: postIds } }),
        LikeModel.deleteMany({ $or: [{ userId }, { postId: { $in: postIds } }] }),
        SavedPostModel.deleteMany({ $or: [{ userId }, { postId: { $in: postIds } }] }),
        PostModel.updateMany(
          { "comments.userId": userId },
          { $pull: { comments: { userId } } }
        ),
        StoryModel.deleteMany({ $or: [{ userId }, { username: usernameRegex }] }),
        ReelModel.deleteMany({ id: { $in: reelIds } }),
        ReelLikeModel.deleteMany({ $or: [{ userId }, { reelId: { $in: reelIds } }] }),
        ReelSaveModel.deleteMany({ $or: [{ userId }, { reelId: { $in: reelIds } }] }),
        FollowModel.deleteMany({ $or: [{ followerId: userId }, { followingId: userId }] }),
        ConversationModel.deleteMany({ id: { $in: convIds } }),
        MessageModel.deleteMany({ $or: [{ conversationId: { $in: convIds } }, { senderId: userId }] }),
        NotificationModel.deleteMany({ $or: [{ userId }, { "sender.id": userId }] })
      ]);
      const remainingPosts = await PostModel.find({ "comments.0": { $exists: false }, commentsCount: { $gt: 0 } }).select("id").lean();
      if (remainingPosts.length > 0) {
        await PostModel.updateMany(
          { id: { $in: remainingPosts.map((p) => p.id) } },
          { $set: { commentsCount: 0 } }
        );
      }
      return;
    }
    db.update((d) => {
      d.users = d.users.filter((u) => u.id !== userId);
      for (const [token, session] of Object.entries(d.sessions)) {
        if (session.userId === userId) delete d.sessions[token];
      }
      if (activeToken && d.sessions[activeToken]) delete d.sessions[activeToken];
      const userPostIds = new Set(
        d.posts.filter((p) => p.userId === userId || p.username.toLowerCase() === usernameLower).map((p) => p.id)
      );
      d.posts = d.posts.filter((p) => !userPostIds.has(p.id));
      d.likes = d.likes.filter((l) => l.userId !== userId && !userPostIds.has(l.postId));
      d.savedPosts = d.savedPosts.filter((s) => s.userId !== userId && !userPostIds.has(s.postId));
      for (const post of d.posts) {
        if (post.comments && post.comments.length > 0) {
          const prevCount = post.comments.length;
          post.comments = post.comments.filter(
            (c) => c.userId !== userId && c.username.toLowerCase() !== usernameLower
          );
          if (post.comments.length !== prevCount) {
            post.commentsCount = Math.max(0, post.comments.length);
          }
        }
      }
      d.stories = d.stories.filter((s) => s.userId !== userId && s.username.toLowerCase() !== usernameLower);
      const userReelIds = new Set(
        d.reels.filter((r) => r.userId === userId || r.username.toLowerCase() === usernameLower).map((r) => r.id)
      );
      d.reels = d.reels.filter((r) => !userReelIds.has(r.id));
      d.reelLikes = d.reelLikes.filter((rl) => rl.userId !== userId && !userReelIds.has(rl.reelId));
      d.reelSaves = d.reelSaves.filter((rs) => rs.userId !== userId && !userReelIds.has(rs.reelId));
      d.follows = d.follows.filter((f) => f.followerId !== userId && f.followingId !== userId);
      const userConvIds = new Set(
        d.conversations.filter((c) => c.participants.some((p) => p.id === userId)).map((c) => c.id)
      );
      d.conversations = d.conversations.filter((c) => !userConvIds.has(c.id));
      d.messages = d.messages.filter((m) => !userConvIds.has(m.conversationId) && m.senderId !== userId);
      d.notifications = d.notifications.filter((n) => n.userId !== userId && n.sender?.id !== userId);
    });
  },
  async listOtherUsers(currentUserId, query) {
    if (isMongoConnected()) {
      const filter = {};
      if (currentUserId) filter.id = { $ne: currentUserId };
      if (query && query.trim()) {
        const regex = new RegExp(escapeRegex(query.trim()), "i");
        filter.$or = [{ username: regex }, { fullName: regex }, { id: regex }];
      }
      const [users, follows] = await Promise.all([
        UserModel.find(filter).lean(),
        FollowModel.find({}).lean()
      ]);
      return users.map((u) => ({
        ...stripUser(u),
        isFollowing: currentUserId ? follows.some((f) => f.followerId === currentUserId && f.followingId === u.id) : false,
        followersCount: follows.filter((f) => f.followingId === u.id).length,
        followingCount: follows.filter((f) => f.followerId === u.id).length
      }));
    }
    const data = db.getData();
    let list = data.users.filter((u) => u.id !== currentUserId);
    if (query && query.trim()) {
      const q = query.trim().toLowerCase();
      list = list.filter(
        (u) => u.username.toLowerCase().includes(q) || u.fullName.toLowerCase().includes(q) || u.id.toLowerCase().includes(q)
      );
    }
    return list.map((u) => ({
      ...u,
      isFollowing: currentUserId ? data.follows.some((f) => f.followerId === currentUserId && f.followingId === u.id) : false,
      followersCount: data.follows.filter((f) => f.followingId === u.id).length,
      followingCount: data.follows.filter((f) => f.followerId === u.id).length
    }));
  },
  async getProfileBundle(identifier, currentUserId) {
    const target = await this.findUserByUsernameOrId(identifier);
    if (!target) return null;
    const usernameLower = target.username.toLowerCase();
    if (isMongoConnected()) {
      const usernameRegex = new RegExp(`^${escapeRegex(target.username)}$`, "i");
      const [rawPosts, rawReels, users, userLikes, userSaves, userReelLikes, userReelSaves, followersCount2, followingCount2, isFollowingDoc] = await Promise.all([
        PostModel.find({ $or: [{ userId: target.id }, { username: usernameRegex }] }).sort({ createdAt: -1 }).lean(),
        ReelModel.find({ $or: [{ userId: target.id }, { username: usernameRegex }] }).sort({ createdAt: -1 }).lean(),
        UserModel.find({}).lean(),
        currentUserId ? LikeModel.find({ userId: currentUserId }).lean() : Promise.resolve([]),
        currentUserId ? SavedPostModel.find({ userId: currentUserId }).lean() : Promise.resolve([]),
        currentUserId ? ReelLikeModel.find({ userId: currentUserId }).lean() : Promise.resolve([]),
        currentUserId ? ReelSaveModel.find({ userId: currentUserId }).lean() : Promise.resolve([]),
        FollowModel.countDocuments({ followingId: target.id }),
        FollowModel.countDocuments({ followerId: target.id }),
        currentUserId ? FollowModel.findOne({ followerId: currentUserId, followingId: target.id }).lean() : Promise.resolve(null)
      ]);
      const userMap = new Map(users.map((u) => [u.id, stripUser(u)]));
      const likedSet = new Set(userLikes.map((l) => l.postId));
      const savedSet = new Set(userSaves.map((s) => s.postId));
      const reelLikedSet = new Set(userReelLikes.map((l) => l.reelId));
      const reelSavedSet = new Set(userReelSaves.map((s) => s.reelId));
      const hydratePost = (p, savedOverride) => {
        const clean = stripDoc(p);
        const author = userMap.get(clean.userId);
        return {
          ...clean,
          username: author?.username || clean.username,
          userAvatar: author?.avatar || clean.userAvatar,
          userGender: author?.gender,
          isVerified: author?.isVerified ?? clean.isVerified,
          comments: (clean.comments || []).map((c) => {
            const cAuthor = userMap.get(c.userId);
            return cAuthor ? { ...c, username: cAuthor.username, userAvatar: cAuthor.avatar } : c;
          }),
          isLiked: likedSet.has(clean.id),
          isSaved: savedOverride !== void 0 ? savedOverride : savedSet.has(clean.id)
        };
      };
      const posts2 = rawPosts.map((p) => hydratePost(p));
      const reels2 = rawReels.map((r) => {
        const clean = stripDoc(r);
        const author = userMap.get(clean.userId);
        return {
          ...clean,
          username: author?.username || clean.username,
          userAvatar: author?.avatar || clean.userAvatar,
          userGender: author?.gender,
          isVerified: author?.isVerified ?? clean.isVerified,
          isLiked: reelLikedSet.has(clean.id),
          isSaved: reelSavedSet.has(clean.id)
        };
      });
      let savedPosts2 = [];
      if (currentUserId && target.id === currentUserId && savedSet.size > 0) {
        const rawSaved = await PostModel.find({ id: { $in: Array.from(savedSet) } }).lean();
        savedPosts2 = rawSaved.map((p) => hydratePost(p, true));
      }
      return {
        user: {
          ...target,
          followersCount: followersCount2,
          followingCount: followingCount2,
          postsCount: posts2.length,
          isFollowing: Boolean(isFollowingDoc)
        },
        posts: posts2,
        reels: reels2,
        savedPosts: savedPosts2
      };
    }
    const data = db.getData();
    const userMap = new Map(data.users.map((u) => [u.id, u]));
    const hydratePostJson = (p, savedOverride) => {
      const author = userMap.get(p.userId);
      return {
        ...p,
        username: author?.username || p.username,
        userAvatar: author?.avatar || p.userAvatar,
        userGender: author?.gender,
        isVerified: author?.isVerified ?? p.isVerified,
        comments: (p.comments || []).map((c) => {
          const cAuthor = userMap.get(c.userId);
          return cAuthor ? { ...c, username: cAuthor.username, userAvatar: cAuthor.avatar } : c;
        }),
        isLiked: currentUserId ? data.likes.some((l) => l.userId === currentUserId && l.postId === p.id) : false,
        isSaved: savedOverride !== void 0 ? savedOverride : currentUserId ? data.savedPosts.some((s) => s.userId === currentUserId && s.postId === p.id) : false
      };
    };
    const posts = data.posts.filter((p) => p.userId === target.id || p.username.toLowerCase() === usernameLower).map((p) => hydratePostJson(p));
    const reels = data.reels.filter((r) => r.userId === target.id || r.username.toLowerCase() === usernameLower).map((r) => {
      const author = userMap.get(r.userId);
      return {
        ...r,
        username: author?.username || r.username,
        userAvatar: author?.avatar || r.userAvatar,
        userGender: author?.gender,
        isVerified: author?.isVerified ?? r.isVerified,
        isLiked: currentUserId ? data.reelLikes.some((l) => l.userId === currentUserId && l.reelId === r.id) : false,
        isSaved: currentUserId ? data.reelSaves.some((s) => s.userId === currentUserId && s.reelId === r.id) : false
      };
    });
    const savedPosts = currentUserId && target.id === currentUserId ? data.posts.filter((p) => data.savedPosts.some((s) => s.userId === currentUserId && s.postId === p.id)).map((p) => hydratePostJson(p, true)) : [];
    const isFollowing = currentUserId ? data.follows.some((f) => f.followerId === currentUserId && f.followingId === target.id) : false;
    const followersCount = data.follows.filter((f) => f.followingId === target.id).length;
    const followingCount = data.follows.filter((f) => f.followerId === target.id).length;
    return {
      user: {
        ...target,
        followersCount,
        followingCount,
        postsCount: posts.length,
        isFollowing
      },
      posts,
      reels,
      savedPosts
    };
  },
  async toggleFollow(current, targetId) {
    if (isMongoConnected()) {
      const targetUser = await UserModel.findOne({ id: targetId }).lean();
      if (!targetUser) {
        return { isFollowing: false, followersCount: 0 };
      }
      const existing = await FollowModel.findOne({ followerId: current.id, followingId: targetId });
      let isFollowing2 = false;
      if (existing) {
        await FollowModel.deleteOne({ followerId: current.id, followingId: targetId });
        isFollowing2 = false;
      } else {
        await FollowModel.create({
          followerId: current.id,
          followingId: targetId,
          createdAt: (/* @__PURE__ */ new Date()).toISOString()
        });
        isFollowing2 = true;
        await NotificationModel.create({
          id: `notif_${Date.now()}`,
          userId: targetId,
          sender: {
            id: current.id,
            username: current.username,
            avatar: current.avatar
          },
          type: "follow",
          text: "started following you.",
          createdAt: (/* @__PURE__ */ new Date()).toISOString(),
          isRead: false
        });
      }
      const followersCount2 = await FollowModel.countDocuments({ followingId: targetId });
      return { isFollowing: isFollowing2, followersCount: followersCount2 };
    }
    let isFollowing = false;
    db.update((d) => {
      const targetUser = d.users.find((u) => u.id === targetId);
      if (!targetUser) return;
      const existingIndex = d.follows.findIndex(
        (f) => f.followerId === current.id && f.followingId === targetId
      );
      if (existingIndex !== -1) {
        d.follows.splice(existingIndex, 1);
        isFollowing = false;
      } else {
        d.follows.push({
          followerId: current.id,
          followingId: targetId,
          createdAt: (/* @__PURE__ */ new Date()).toISOString()
        });
        isFollowing = true;
        d.notifications.unshift({
          id: `notif_${Date.now()}`,
          userId: targetId,
          sender: {
            id: current.id,
            username: current.username,
            avatar: current.avatar
          },
          type: "follow",
          text: "started following you.",
          createdAt: (/* @__PURE__ */ new Date()).toISOString(),
          isRead: false
        });
      }
    });
    const followersCount = db.getData().follows.filter((f) => f.followingId === targetId).length;
    return { isFollowing, followersCount };
  },
  // ================= POSTS =================
  async getPostsFeed(currentUserId) {
    if (isMongoConnected()) {
      const [posts, users, likes, saves] = await Promise.all([
        PostModel.find({}).sort({ createdAt: -1 }).lean(),
        UserModel.find({}).lean(),
        currentUserId ? LikeModel.find({ userId: currentUserId }).lean() : Promise.resolve([]),
        currentUserId ? SavedPostModel.find({ userId: currentUserId }).lean() : Promise.resolve([])
      ]);
      const userMap = new Map(users.map((u) => [u.id, stripUser(u)]));
      const likedSet = new Set(likes.map((l) => l.postId));
      const savedSet = new Set(saves.map((s) => s.postId));
      return posts.map((p) => {
        const clean = stripDoc(p);
        const author = userMap.get(clean.userId);
        return {
          ...clean,
          username: author?.username || clean.username,
          userAvatar: author?.avatar || clean.userAvatar,
          isVerified: author?.isVerified ?? clean.isVerified,
          comments: (clean.comments || []).map((c) => {
            const cAuthor = userMap.get(c.userId);
            return cAuthor ? { ...c, username: cAuthor.username, userAvatar: cAuthor.avatar } : c;
          }),
          isLiked: likedSet.has(clean.id),
          isSaved: savedSet.has(clean.id)
        };
      });
    }
    const data = db.getData();
    const userMap = new Map(data.users.map((u) => [u.id, u]));
    return [...data.posts].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).map((p) => {
      const author = userMap.get(p.userId);
      return {
        ...p,
        username: author?.username || p.username,
        userAvatar: author?.avatar || p.userAvatar,
        isVerified: author?.isVerified ?? p.isVerified,
        comments: (p.comments || []).map((c) => {
          const cAuthor = userMap.get(c.userId);
          return cAuthor ? { ...c, username: cAuthor.username, userAvatar: cAuthor.avatar } : c;
        }),
        isLiked: currentUserId ? data.likes.some((l) => l.userId === currentUserId && l.postId === p.id) : false,
        isSaved: currentUserId ? data.savedPosts.some((s) => s.userId === currentUserId && s.postId === p.id) : false
      };
    });
  },
  async explorePosts(currentUserId, category, query) {
    if (isMongoConnected()) {
      const andClauses = [];
      if (category && category !== "For You") {
        const catRegex = new RegExp(escapeRegex(category.trim()), "i");
        andClauses.push({ $or: [{ caption: catRegex }, { tags: catRegex }] });
      }
      if (query && query.trim()) {
        const qRegex = new RegExp(escapeRegex(query.trim()), "i");
        andClauses.push({
          $or: [{ caption: qRegex }, { username: qRegex }, { userId: qRegex }, { location: qRegex }]
        });
      }
      const mongoFilter = andClauses.length > 0 ? { $and: andClauses } : {};
      const [posts2, users, likes, saves] = await Promise.all([
        PostModel.find(mongoFilter).sort({ createdAt: -1 }).lean(),
        UserModel.find({}).lean(),
        currentUserId ? LikeModel.find({ userId: currentUserId }).lean() : Promise.resolve([]),
        currentUserId ? SavedPostModel.find({ userId: currentUserId }).lean() : Promise.resolve([])
      ]);
      const userMap = new Map(users.map((u) => [u.id, stripUser(u)]));
      const likedSet = new Set(likes.map((l) => l.postId));
      const savedSet = new Set(saves.map((s) => s.postId));
      return posts2.map((p) => {
        const clean = stripDoc(p);
        const author = userMap.get(clean.userId);
        return {
          ...clean,
          username: author?.username || clean.username,
          userAvatar: author?.avatar || clean.userAvatar,
          userGender: author?.gender,
          isVerified: author?.isVerified ?? clean.isVerified,
          comments: (clean.comments || []).map((c) => {
            const cAuthor = userMap.get(c.userId);
            return cAuthor ? { ...c, username: cAuthor.username, userAvatar: cAuthor.avatar } : c;
          }),
          isLiked: likedSet.has(clean.id),
          isSaved: savedSet.has(clean.id)
        };
      });
    }
    const data = db.getData();
    const userMap = new Map(data.users.map((u) => [u.id, u]));
    let posts = [...data.posts];
    if (category && category !== "For You") {
      const catStr = category.toLowerCase();
      posts = posts.filter(
        (p) => p.caption.toLowerCase().includes(catStr) || p.tags && p.tags.some((t) => t.toLowerCase().includes(catStr))
      );
    }
    if (query && query.trim()) {
      const q = query.toLowerCase().trim();
      posts = posts.filter(
        (p) => p.caption.toLowerCase().includes(q) || p.username.toLowerCase().includes(q) || p.userId.toLowerCase().includes(q) || p.location && p.location.toLowerCase().includes(q)
      );
    }
    return posts.map((p) => {
      const author = userMap.get(p.userId);
      return {
        ...p,
        username: author?.username || p.username,
        userAvatar: author?.avatar || p.userAvatar,
        userGender: author?.gender,
        isVerified: author?.isVerified ?? p.isVerified,
        comments: (p.comments || []).map((c) => {
          const cAuthor = userMap.get(c.userId);
          return cAuthor ? { ...c, username: cAuthor.username, userAvatar: cAuthor.avatar } : c;
        }),
        isLiked: currentUserId ? data.likes.some((l) => l.userId === currentUserId && l.postId === p.id) : false,
        isSaved: currentUserId ? data.savedPosts.some((s) => s.userId === currentUserId && s.postId === p.id) : false
      };
    });
  },
  async createPost(newPost) {
    if (isMongoConnected()) {
      await Promise.all([
        PostModel.create(newPost),
        UserModel.updateOne({ id: newPost.userId }, { $inc: { postsCount: 1 } })
      ]);
      return newPost;
    }
    db.update((d) => {
      d.posts.unshift(newPost);
      const userInList = d.users.find((u) => u.id === newPost.userId);
      if (userInList) userInList.postsCount = (userInList.postsCount || 0) + 1;
    });
    return newPost;
  },
  async getPostById(postId) {
    if (isMongoConnected()) {
      const post = await PostModel.findOne({ id: postId }).lean();
      return post ? stripDoc(post) : null;
    }
    return db.getData().posts.find((p) => p.id === postId) || null;
  },
  async updatePost(current, postId, updates) {
    const existing = await this.getPostById(postId);
    if (!existing) return { status: "not_found", post: null };
    if (existing.userId !== current.id) {
      return { status: "forbidden", post: null };
    }
    if (isMongoConnected()) {
      const updated = await PostModel.findOneAndUpdate(
        { id: postId },
        { $set: updates },
        { new: true }
      ).lean();
      return { status: "ok", post: updated ? stripDoc(updated) : null };
    }
    let updatedPost = null;
    db.update((d) => {
      const post = d.posts.find((p) => p.id === postId);
      if (post) {
        Object.assign(post, updates);
        updatedPost = { ...post };
      }
    });
    return { status: "ok", post: updatedPost };
  },
  async deletePost(current, postId) {
    if (isMongoConnected()) {
      const targetPost = await PostModel.findOne({ id: postId }).lean();
      if (!targetPost) return "not_found";
      const isOwner = targetPost.userId === current.id;
      if (!isOwner) return "forbidden";
      await Promise.all([
        PostModel.deleteOne({ id: postId }),
        LikeModel.deleteMany({ postId }),
        SavedPostModel.deleteMany({ postId }),
        UserModel.updateOne(
          { id: targetPost.userId, postsCount: { $gt: 0 } },
          { $inc: { postsCount: -1 } }
        )
      ]);
      return "deleted";
    }
    let result = "not_found";
    db.update((d) => {
      const postIndex = d.posts.findIndex((p) => p.id === postId);
      if (postIndex !== -1) {
        const targetPost = d.posts[postIndex];
        const isOwner = targetPost.userId === current.id;
        if (!isOwner) {
          result = "forbidden";
          return;
        }
        d.posts.splice(postIndex, 1);
        result = "deleted";
        d.likes = d.likes.filter((l) => l.postId !== postId);
        d.savedPosts = d.savedPosts.filter((s) => s.postId !== postId);
        const author = d.users.find((u) => u.id === targetPost.userId);
        if (author && author.postsCount > 0) author.postsCount -= 1;
      }
    });
    return result;
  },
  async togglePostLike(current, postId) {
    if (isMongoConnected()) {
      const post = await PostModel.findOne({ id: postId }).lean();
      if (!post) return { isLiked: false, likesCount: 0 };
      const existing = await LikeModel.findOne({ userId: current.id, postId });
      let isLiked2 = false;
      let likesCount2 = post.likesCount;
      if (existing) {
        await LikeModel.deleteOne({ userId: current.id, postId });
        const updated = await PostModel.findOneAndUpdate(
          { id: postId },
          { $set: { likesCount: Math.max(0, post.likesCount - 1) } },
          { new: true }
        ).lean();
        isLiked2 = false;
        likesCount2 = updated?.likesCount ?? Math.max(0, post.likesCount - 1);
      } else {
        await LikeModel.create({ userId: current.id, postId });
        const updated = await PostModel.findOneAndUpdate(
          { id: postId },
          { $inc: { likesCount: 1 } },
          { new: true }
        ).lean();
        isLiked2 = true;
        likesCount2 = updated?.likesCount ?? post.likesCount + 1;
        if (post.userId !== current.id) {
          await NotificationModel.create({
            id: `notif_${Date.now()}`,
            userId: post.userId,
            sender: {
              id: current.id,
              username: current.username,
              avatar: current.avatar
            },
            type: "like",
            text: "liked your photo.",
            postThumbnail: post.mediaUrls[0],
            postId: post.id,
            createdAt: (/* @__PURE__ */ new Date()).toISOString(),
            isRead: false
          });
        }
      }
      return { isLiked: isLiked2, likesCount: likesCount2 };
    }
    let isLiked = false;
    let likesCount = 0;
    db.update((d) => {
      const post = d.posts.find((p) => p.id === postId);
      if (!post) return;
      const likeIndex = d.likes.findIndex((l) => l.userId === current.id && l.postId === postId);
      if (likeIndex !== -1) {
        d.likes.splice(likeIndex, 1);
        isLiked = false;
        post.likesCount = Math.max(0, post.likesCount - 1);
      } else {
        d.likes.push({ userId: current.id, postId });
        isLiked = true;
        post.likesCount += 1;
        if (post.userId !== current.id) {
          d.notifications.unshift({
            id: `notif_${Date.now()}`,
            userId: post.userId,
            sender: { id: current.id, username: current.username, avatar: current.avatar },
            type: "like",
            text: "liked your photo.",
            postThumbnail: post.mediaUrls[0],
            postId: post.id,
            createdAt: (/* @__PURE__ */ new Date()).toISOString(),
            isRead: false
          });
        }
      }
      likesCount = post.likesCount;
    });
    return { isLiked, likesCount };
  },
  async togglePostSave(current, postId) {
    if (isMongoConnected()) {
      const existing = await SavedPostModel.findOne({ userId: current.id, postId });
      if (existing) {
        await SavedPostModel.deleteOne({ userId: current.id, postId });
        return { isSaved: false };
      }
      await SavedPostModel.create({ userId: current.id, postId });
      return { isSaved: true };
    }
    let isSaved = false;
    db.update((d) => {
      const idx = d.savedPosts.findIndex((s) => s.userId === current.id && s.postId === postId);
      if (idx !== -1) {
        d.savedPosts.splice(idx, 1);
        isSaved = false;
      } else {
        d.savedPosts.push({ userId: current.id, postId });
        isSaved = true;
      }
    });
    return { isSaved };
  },
  async addPostComment(current, postId, comment) {
    if (isMongoConnected()) {
      const post = await PostModel.findOneAndUpdate(
        { id: postId },
        { $push: { comments: comment }, $inc: { commentsCount: 1 } },
        { new: true }
      ).lean();
      if (post && post.userId !== current.id) {
        await NotificationModel.create({
          id: `notif_${Date.now()}`,
          userId: post.userId,
          sender: { id: current.id, username: current.username, avatar: current.avatar },
          type: "comment",
          text: `commented: "${comment.text.substring(0, 40)}"`,
          postThumbnail: post.mediaUrls[0],
          postId: post.id,
          createdAt: (/* @__PURE__ */ new Date()).toISOString(),
          isRead: false
        });
      }
      return;
    }
    db.update((d) => {
      const post = d.posts.find((p) => p.id === postId);
      if (!post) return;
      if (!post.comments) post.comments = [];
      post.comments.push(comment);
      post.commentsCount = post.comments.length;
      if (post.userId !== current.id) {
        d.notifications.unshift({
          id: `notif_${Date.now()}`,
          userId: post.userId,
          sender: { id: current.id, username: current.username, avatar: current.avatar },
          type: "comment",
          text: `commented: "${comment.text.substring(0, 40)}"`,
          postThumbnail: post.mediaUrls[0],
          postId: post.id,
          createdAt: (/* @__PURE__ */ new Date()).toISOString(),
          isRead: false
        });
      }
    });
  },
  // ================= STORIES =================
  async getActiveStoryGroups(currentUserId) {
    const now = Date.now();
    let activeStories = [];
    let users = [];
    if (isMongoConnected()) {
      const [s, u] = await Promise.all([
        StoryModel.find({ expiresAt: { $gt: now } }).sort({ createdAt: -1 }).lean(),
        UserModel.find({}).lean()
      ]);
      activeStories = s.map((item) => stripDoc(item));
      users = u.map((item) => stripUser(item));
    } else {
      const data = db.getData();
      activeStories = data.stories.filter((s) => s.expiresAt > now);
      users = data.users;
    }
    const groupedMap = /* @__PURE__ */ new Map();
    activeStories.forEach((story) => {
      if (!groupedMap.has(story.userId)) {
        const user = users.find((u) => u.id === story.userId);
        groupedMap.set(story.userId, {
          userId: story.userId,
          username: user?.username || story.username,
          userAvatar: user?.avatar || story.userAvatar,
          userGender: user?.gender,
          isVerified: user?.isVerified,
          stories: [],
          allViewed: true
        });
      }
      const group = groupedMap.get(story.userId);
      group.stories.push(story);
      if (!story.hasViewed) group.allViewed = false;
    });
    const storyGroups = Array.from(groupedMap.values());
    storyGroups.sort((a, b) => {
      if (a.userId === currentUserId) return -1;
      if (b.userId === currentUserId) return 1;
      if (!a.allViewed && b.allViewed) return -1;
      if (a.allViewed && !b.allViewed) return 1;
      return 0;
    });
    return { storyGroups, activeStoriesCount: activeStories.length };
  },
  async createStory(story) {
    if (isMongoConnected()) {
      await StoryModel.create(story);
      return story;
    }
    db.update((d) => {
      d.stories.unshift(story);
    });
    return story;
  },
  async markStoryViewed(storyId) {
    if (isMongoConnected()) {
      await StoryModel.updateOne({ id: storyId }, { $set: { hasViewed: true }, $inc: { viewsCount: 1 } });
      return;
    }
    db.update((d) => {
      const story = d.stories.find((s) => s.id === storyId);
      if (story) {
        story.hasViewed = true;
        story.viewsCount += 1;
      }
    });
  },
  async reactToStory(current, storyId, emoji) {
    if (isMongoConnected()) {
      const story2 = await StoryModel.findOne({ id: storyId }).lean();
      if (!story2) return false;
      const conv = await ConversationModel.findOne({
        participantIds: { $all: [story2.userId, current.id] }
      }).lean();
      let convId = conv ? conv.id : null;
      if (!convId) {
        const recipient = await UserModel.findOne({ id: story2.userId }).lean();
        if (recipient) {
          const cleanRecipient = stripUser(recipient);
          const newConv = {
            id: `conv_${Date.now()}`,
            participantIds: [current.id, cleanRecipient.id],
            participants: [current, cleanRecipient],
            unreadCount: 0,
            updatedAt: (/* @__PURE__ */ new Date()).toISOString()
          };
          await ConversationModel.create(newConv);
          convId = newConv.id;
        }
      }
      if (convId) {
        const reactionMsg = {
          id: `m_${Date.now()}`,
          conversationId: convId,
          senderId: current.id,
          text: `Reacted ${emoji} to your story`,
          mediaUrl: story2.mediaUrl,
          createdAt: (/* @__PURE__ */ new Date()).toISOString(),
          isRead: false
        };
        await Promise.all([
          MessageModel.create(reactionMsg),
          ConversationModel.updateOne(
            { id: convId },
            {
              $set: { lastMessage: reactionMsg, updatedAt: reactionMsg.createdAt },
              $inc: { unreadCount: 1 }
            }
          )
        ]);
      }
      return true;
    }
    const story = db.getData().stories.find((s) => s.id === storyId);
    if (!story) return false;
    db.update((d) => {
      let conv = d.conversations.find(
        (c) => c.participants.some((p) => p.id === story.userId) && c.participants.some((p) => p.id === current.id)
      );
      if (!conv) {
        const recipient = d.users.find((u) => u.id === story.userId);
        if (recipient) {
          conv = {
            id: `conv_${Date.now()}`,
            participants: [current, recipient],
            unreadCount: 0,
            updatedAt: (/* @__PURE__ */ new Date()).toISOString()
          };
          d.conversations.unshift(conv);
        }
      }
      if (conv) {
        const reactionMsg = {
          id: `m_${Date.now()}`,
          conversationId: conv.id,
          senderId: current.id,
          text: `Reacted ${emoji} to your story`,
          mediaUrl: story.mediaUrl,
          createdAt: (/* @__PURE__ */ new Date()).toISOString(),
          isRead: false
        };
        d.messages.push(reactionMsg);
        conv.lastMessage = reactionMsg;
        conv.updatedAt = reactionMsg.createdAt;
        conv.unreadCount += 1;
      }
    });
    return true;
  },
  // ================= REELS =================
  async getReels(currentUserId) {
    if (isMongoConnected()) {
      const [reels, users, likes, saves, viewerFollows] = await Promise.all([
        ReelModel.find({}).sort({ createdAt: -1 }).lean(),
        UserModel.find({}).lean(),
        currentUserId ? ReelLikeModel.find({ userId: currentUserId }).lean() : Promise.resolve([]),
        currentUserId ? ReelSaveModel.find({ userId: currentUserId }).lean() : Promise.resolve([]),
        currentUserId ? FollowModel.find({ followerId: currentUserId }).lean() : Promise.resolve([])
      ]);
      const userMap = new Map(users.map((u) => [u.id, stripUser(u)]));
      const likedSet = new Set(likes.map((l) => l.reelId));
      const savedSet = new Set(saves.map((s) => s.reelId));
      const followingSet = new Set(viewerFollows.map((f) => f.followingId));
      return reels.map((r) => {
        const clean = stripDoc(r);
        const author = userMap.get(clean.userId);
        return {
          ...clean,
          username: author?.username || clean.username,
          userAvatar: author?.avatar || clean.userAvatar,
          userGender: author?.gender,
          isVerified: author?.isVerified ?? clean.isVerified,
          isFollowing: followingSet.has(clean.userId),
          comments: (clean.comments || []).map((c) => {
            const cAuthor = userMap.get(c.userId);
            return cAuthor ? { ...c, username: cAuthor.username, userAvatar: cAuthor.avatar } : c;
          }),
          isLiked: likedSet.has(clean.id),
          isSaved: savedSet.has(clean.id)
        };
      });
    }
    const data = db.getData();
    const userMap = new Map(data.users.map((u) => [u.id, u]));
    return data.reels.map((r) => {
      const author = userMap.get(r.userId);
      return {
        ...r,
        username: author?.username || r.username,
        userAvatar: author?.avatar || r.userAvatar,
        userGender: author?.gender,
        isVerified: author?.isVerified ?? r.isVerified,
        isFollowing: currentUserId ? data.follows.some((f) => f.followerId === currentUserId && f.followingId === r.userId) : false,
        comments: (r.comments || []).map((c) => {
          const cAuthor = userMap.get(c.userId);
          return cAuthor ? { ...c, username: cAuthor.username, userAvatar: cAuthor.avatar } : c;
        }),
        isLiked: currentUserId ? data.reelLikes.some((l) => l.userId === currentUserId && l.reelId === r.id) : false,
        isSaved: currentUserId ? data.reelSaves.some((s) => s.userId === currentUserId && s.reelId === r.id) : false
      };
    });
  },
  async createReel(newReel) {
    if (isMongoConnected()) {
      await ReelModel.create(newReel);
      return newReel;
    }
    db.update((d) => {
      d.reels.unshift(newReel);
    });
    return newReel;
  },
  async toggleReelLike(current, reelId) {
    if (isMongoConnected()) {
      const reel = await ReelModel.findOne({ id: reelId }).lean();
      if (!reel) return { isLiked: false, likesCount: 0 };
      const existing = await ReelLikeModel.findOne({ userId: current.id, reelId });
      if (existing) {
        await ReelLikeModel.deleteOne({ userId: current.id, reelId });
        const nextCount = Math.max(0, reel.likesCount - 1);
        await ReelModel.updateOne({ id: reelId }, { $set: { likesCount: nextCount } });
        return { isLiked: false, likesCount: nextCount };
      }
      await ReelLikeModel.create({ userId: current.id, reelId });
      const updated = await ReelModel.findOneAndUpdate(
        { id: reelId },
        { $inc: { likesCount: 1 } },
        { new: true }
      ).lean();
      return { isLiked: true, likesCount: updated?.likesCount ?? reel.likesCount + 1 };
    }
    let isLiked = false;
    let likesCount = 0;
    db.update((d) => {
      const reel = d.reels.find((r) => r.id === reelId);
      if (!reel) return;
      const idx = d.reelLikes.findIndex((l) => l.userId === current.id && l.reelId === reelId);
      if (idx !== -1) {
        d.reelLikes.splice(idx, 1);
        isLiked = false;
        reel.likesCount = Math.max(0, reel.likesCount - 1);
      } else {
        d.reelLikes.push({ userId: current.id, reelId });
        isLiked = true;
        reel.likesCount += 1;
      }
      likesCount = reel.likesCount;
    });
    return { isLiked, likesCount };
  },
  async addReelComment(reelId, comment) {
    if (isMongoConnected()) {
      await ReelModel.updateOne(
        { id: reelId },
        { $push: { comments: comment }, $inc: { commentsCount: 1 } }
      );
      return;
    }
    db.update((d) => {
      const reel = d.reels.find((r) => r.id === reelId);
      if (!reel) return;
      if (!reel.comments) reel.comments = [];
      reel.comments.push(comment);
      reel.commentsCount = reel.comments.length;
    });
  },
  // ================= CONVERSATIONS & MESSAGES =================
  async getUserConversations(userId) {
    if (isMongoConnected()) {
      const convs = await ConversationModel.find({ participantIds: userId }).sort({ updatedAt: -1 }).lean();
      return convs.map((c) => stripConversation(c));
    }
    return db.getData().conversations.filter((c) => c.participants.some((p) => p.id === userId));
  },
  async getConversationById(convId) {
    if (isMongoConnected()) {
      const conv = await ConversationModel.findOne({ id: convId }).lean();
      return conv ? stripConversation(conv) : null;
    }
    return db.getData().conversations.find((c) => c.id === convId) || null;
  },
  async getConversationMessages(convId) {
    if (isMongoConnected()) {
      const [messages2] = await Promise.all([
        MessageModel.find({ conversationId: convId }).sort({ createdAt: 1 }).lean(),
        ConversationModel.updateOne({ id: convId }, { $set: { unreadCount: 0 } })
      ]);
      return messages2.map((m) => stripDoc(m));
    }
    const messages = db.getData().messages.filter((m) => m.conversationId === convId);
    db.update((d) => {
      const conv = d.conversations.find((c) => c.id === convId);
      if (conv) conv.unreadCount = 0;
    });
    return messages;
  },
  async sendMessage(msg) {
    if (isMongoConnected()) {
      await Promise.all([
        MessageModel.create(msg),
        ConversationModel.updateOne(
          { id: msg.conversationId },
          { $set: { lastMessage: msg, updatedAt: msg.createdAt } }
        )
      ]);
      return msg;
    }
    db.update((d) => {
      d.messages.push(msg);
      const conv = d.conversations.find((c) => c.id === msg.conversationId);
      if (conv) {
        conv.lastMessage = msg;
        conv.updatedAt = msg.createdAt;
      }
    });
    return msg;
  },
  async startConversation(current, recipient) {
    if (isMongoConnected()) {
      const existing = await ConversationModel.findOne({
        participantIds: { $all: [current.id, recipient.id] }
      }).lean();
      if (existing) return stripConversation(existing);
      const newConv = {
        id: `conv_${Date.now()}`,
        participantIds: [current.id, recipient.id],
        participants: [current, recipient],
        unreadCount: 0,
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      await ConversationModel.create(newConv);
      return stripConversation(newConv);
    }
    const data = db.getData();
    let conv = data.conversations.find(
      (c) => c.participants.some((p) => p.id === recipient.id) && c.participants.some((p) => p.id === current.id)
    );
    if (!conv) {
      conv = {
        id: `conv_${Date.now()}`,
        participants: [current, recipient],
        unreadCount: 0,
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      db.update((d) => {
        d.conversations.unshift(conv);
      });
    }
    return conv;
  },
  // ================= NOTIFICATIONS =================
  async getNotifications(userId) {
    if (isMongoConnected()) {
      const notifs = await NotificationModel.find({ userId }).sort({ createdAt: -1 }).lean();
      return notifs.map((n) => stripDoc(n));
    }
    return db.getData().notifications.filter((n) => n.userId === userId);
  },
  async markAllNotificationsRead(userId) {
    if (isMongoConnected()) {
      await NotificationModel.updateMany({ userId }, { $set: { isRead: true } });
      return;
    }
    db.update((d) => {
      d.notifications.forEach((n) => {
        if (n.userId === userId) n.isRead = true;
      });
    });
  }
};
export {
  repository
};
