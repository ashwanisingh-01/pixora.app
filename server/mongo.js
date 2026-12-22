import mongoose from "mongoose";
import { db } from "./db.js";
import {
  UserModel,
  SessionModel,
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
let connected = false;
let lastErrorName = null;
let lastErrorHint = null;
function sanitizeErrorMessage(rawMessage) {
  return rawMessage.replace(/mongodb(\+srv)?:\/\/[^\s"'`]+/gi, "[REDACTED_URI]").replace(/\/\/[^/\s"'`]+@/g, "//[REDACTED]@").trim();
}
function normalizeMongoUri(rawInput) {
  let s = rawInput.trim();
  if (s.startsWith('"') && s.endsWith('"') || s.startsWith("'") && s.endsWith("'")) {
    s = s.slice(1, -1).trim();
  }
  s = s.replace(/^(MONGODB_URI|MONGO_URI)\s*=\s*/i, "").trim();
  if (s.startsWith('"') && s.endsWith('"') || s.startsWith("'") && s.endsWith("'")) {
    s = s.slice(1, -1).trim();
  }
  if (!s) {
    return { uri: null, hint: "MONGODB_URI is empty." };
  }
  if (/<username>|<password>|<cluster>|<db_password>/i.test(s)) {
    return {
      uri: null,
      hint: "MONGODB_URI still contains placeholder text (such as <password> or <username>). Replace it with your real MongoDB credentials."
    };
  }
  const schemeMatch = s.match(/^(mongodb(?:\+srv)?):\/\/(.*)$/i);
  if (!schemeMatch) {
    return {
      uri: null,
      hint: 'MONGODB_URI must start with "mongodb://" or "mongodb+srv://".'
    };
  }
  const scheme = schemeMatch[1].toLowerCase();
  const remainder = schemeMatch[2].trim();
  const firstSlashIdx = remainder.indexOf("/");
  const authorityPart = firstSlashIdx === -1 ? remainder : remainder.slice(0, firstSlashIdx);
  const pathAndQuery = firstSlashIdx === -1 ? "" : remainder.slice(firstSlashIdx);
  let authSection = "";
  let hostSection = authorityPart;
  const lastAtIdx = authorityPart.lastIndexOf("@");
  if (lastAtIdx !== -1) {
    authSection = authorityPart.slice(0, lastAtIdx);
    hostSection = authorityPart.slice(lastAtIdx + 1);
  }
  if (!hostSection) {
    return {
      uri: null,
      hint: 'MONGODB_URI is missing the cluster/host address after "@".'
    };
  }
  if (scheme === "mongodb+srv" && /:\d+$/.test(hostSection)) {
    hostSection = hostSection.replace(/:\d+$/, "");
  }
  let encodedAuth = "";
  if (authSection) {
    const firstColonIdx = authSection.indexOf(":");
    const safeEncodeComponent = (part) => {
      try {
        return encodeURIComponent(decodeURIComponent(part));
      } catch {
        return encodeURIComponent(part);
      }
    };
    if (firstColonIdx !== -1) {
      const userPart = authSection.slice(0, firstColonIdx);
      const passPart = authSection.slice(firstColonIdx + 1);
      encodedAuth = `${safeEncodeComponent(userPart)}:${safeEncodeComponent(passPart)}@`;
    } else {
      encodedAuth = `${safeEncodeComponent(authSection)}@`;
    }
  }
  let cleanPathAndQuery = pathAndQuery;
  const queryIdx = pathAndQuery.indexOf("?");
  if (queryIdx !== -1) {
    const pathOnly = pathAndQuery.slice(0, queryIdx);
    const rawQuery = pathAndQuery.slice(queryIdx + 1).trim();
    const validParams = rawQuery.split("&").map((p) => p.trim()).filter((p) => p.includes("=") && p.split("=")[0].trim().length > 0 && p.split("=").slice(1).join("=").trim().length > 0);
    cleanPathAndQuery = validParams.length > 0 ? `${pathOnly}?${validParams.join("&")}` : pathOnly;
  }
  hostSection = hostSection.replace(/\s+/g, "");
  const normalized = `${scheme}://${encodedAuth}${hostSection}${cleanPathAndQuery}`;
  return { uri: normalized, hint: null };
}
function isMongoConnected() {
  return connected && mongoose.connection.readyState === 1;
}
function getDatabaseBackend() {
  return isMongoConnected() ? "mongodb" : "local-json";
}
function getDatabaseStatusMessage() {
  if (isMongoConnected()) {
    return "MongoDB connected";
  }
  if (!process.env.MONGODB_URI && !process.env.MONGO_URI) {
    return "MONGODB_URI not configured; running on local JSON store";
  }
  if (lastErrorHint) {
    return `${lastErrorHint} Running on local JSON store.`;
  }
  return lastErrorName ? `MongoDB unavailable (${lastErrorName}); running on local JSON store` : "Connecting to MongoDB";
}
async function seedMongoFromExistingStoreIfEmpty() {
  const existingUsersCount = await UserModel.countDocuments();
  if (existingUsersCount > 0) {
    return;
  }
  const snapshot = db.getData();
  console.log("[PIXORA DB] MongoDB is empty \u2014 migrating existing data into MongoDB collections...");
  if (snapshot.users.length > 0) {
    await UserModel.insertMany(
      snapshot.users.map((u) => {
        const doc = {
          ...u,
          usernameLower: u.username.toLowerCase()
        };
        if (u.email && u.email.trim()) {
          doc.email = u.email.trim().toLowerCase();
        } else {
          delete doc.email;
        }
        return doc;
      }),
      { ordered: false }
    ).catch(() => {
    });
  }
  const sessionEntries = Object.entries(snapshot.sessions || {});
  if (sessionEntries.length > 0) {
    await SessionModel.insertMany(
      sessionEntries.filter(([, s]) => s.expiresAt > Date.now()).map(([token, s]) => ({
        token,
        userId: s.userId,
        createdAt: s.createdAt,
        expiresAt: s.expiresAt,
        expireDate: new Date(s.expiresAt)
      })),
      { ordered: false }
    ).catch(() => {
    });
  }
  if (snapshot.follows.length > 0) {
    await FollowModel.insertMany(snapshot.follows, { ordered: false }).catch(() => {
    });
  }
  if (snapshot.likes.length > 0) {
    await LikeModel.insertMany(snapshot.likes, { ordered: false }).catch(() => {
    });
  }
  if (snapshot.savedPosts.length > 0) {
    await SavedPostModel.insertMany(snapshot.savedPosts, { ordered: false }).catch(() => {
    });
  }
  if (snapshot.reelLikes.length > 0) {
    await ReelLikeModel.insertMany(snapshot.reelLikes, { ordered: false }).catch(() => {
    });
  }
  if (snapshot.reelSaves.length > 0) {
    await ReelSaveModel.insertMany(snapshot.reelSaves, { ordered: false }).catch(() => {
    });
  }
  if (snapshot.posts.length > 0) {
    await PostModel.insertMany(snapshot.posts, { ordered: false }).catch(() => {
    });
  }
  if (snapshot.stories.length > 0) {
    await StoryModel.insertMany(snapshot.stories, { ordered: false }).catch(() => {
    });
  }
  if (snapshot.reels.length > 0) {
    await ReelModel.insertMany(snapshot.reels, { ordered: false }).catch(() => {
    });
  }
  if (snapshot.conversations.length > 0) {
    await ConversationModel.insertMany(
      snapshot.conversations.map((c) => ({
        ...c,
        participantIds: c.participants.map((p) => p.id)
      })),
      { ordered: false }
    ).catch(() => {
    });
  }
  if (snapshot.messages.length > 0) {
    await MessageModel.insertMany(snapshot.messages, { ordered: false }).catch(() => {
    });
  }
  if (snapshot.notifications.length > 0) {
    await NotificationModel.insertMany(snapshot.notifications, { ordered: false }).catch(() => {
    });
  }
  console.log("[PIXORA DB] Initial data migration to MongoDB completed.");
}
async function connectMongoDB() {
  const rawUri = (process.env.MONGODB_URI || process.env.MONGO_URI || "").trim();
  if (!rawUri) {
    console.warn("[PIXORA DB] MONGODB_URI is not set. Using local JSON storage until a MongoDB URI is provided.");
    connected = false;
    lastErrorName = null;
    lastErrorHint = null;
    return false;
  }
  const { uri, hint } = normalizeMongoUri(rawUri);
  if (!uri) {
    connected = false;
    lastErrorName = "MongoParseError";
    lastErrorHint = hint || "Invalid MONGODB_URI format.";
    console.warn(`[PIXORA DB] ${lastErrorHint} Falling back to local JSON storage.`);
    return false;
  }
  mongoose.set("strictQuery", true);
  mongoose.connection.removeAllListeners("disconnected");
  mongoose.connection.removeAllListeners("reconnected");
  mongoose.connection.on("disconnected", () => {
    connected = false;
    console.warn("[PIXORA DB] MongoDB disconnected.");
  });
  mongoose.connection.on("reconnected", () => {
    connected = true;
    lastErrorName = null;
    lastErrorHint = null;
    console.log("[PIXORA DB] MongoDB reconnected.");
  });
  try {
    const rawDbName = (process.env.MONGODB_DB_NAME || "").trim().replace(/^["']|["']$/g, "");
    const dbName = rawDbName && !/[/\\. "$]/.test(rawDbName) ? rawDbName : void 0;
    await mongoose.connect(uri, {
      dbName,
      serverSelectionTimeoutMS: 5e3,
      autoIndex: true
    });
    connected = true;
    lastErrorName = null;
    lastErrorHint = null;
    console.log("[PIXORA DB] Connected to MongoDB successfully.");
    await seedMongoFromExistingStoreIfEmpty();
    return true;
  } catch (err) {
    connected = false;
    lastErrorName = err?.name || "MongoConnectionError";
    const safeMsg = sanitizeErrorMessage(String(err?.message || ""));
    lastErrorHint = safeMsg ? `MongoDB connection issue (${lastErrorName}): ${safeMsg}` : `MongoDB connection issue (${lastErrorName}).`;
    console.warn(`[PIXORA DB] ${lastErrorHint} Falling back to local JSON storage.`);
    return false;
  }
}
export {
  connectMongoDB,
  getDatabaseBackend,
  getDatabaseStatusMessage,
  isMongoConnected,
  normalizeMongoUri
};
