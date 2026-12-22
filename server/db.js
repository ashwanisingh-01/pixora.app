import fs from "fs";
import path from "path";

const DATA_DIR = path.resolve(process.cwd(), "data");
const DB_FILE = path.join(DATA_DIR, "pixora-db.json");

const DEFAULT_AVATAR_ICON = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="96" height="96"><circle cx="48" cy="48" r="48" fill="%2327272A"/><circle cx="48" cy="36" r="16" fill="%23A1A1AA"/><path d="M20 82 C20 62 32 54 48 54 C64 54 76 62 76 82 Z" fill="%23A1A1AA"/></svg>`;
const MALE_AVATAR_ICON = DEFAULT_AVATAR_ICON;
const FEMALE_AVATAR_ICON = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="96" height="96"><circle cx="48" cy="48" r="48" fill="%233F1D2E"/><circle cx="48" cy="36" r="15" fill="%23FDA4AF"/><path d="M22 82 C22 63 34 55 48 55 C62 55 74 63 74 82 Z" fill="%23FDA4AF"/></svg>`;

const isLegacyDefaultAvatar = (avatar) => {
  if (!avatar || typeof avatar !== "string") return true;
  return (
    !avatar.trim() ||
    avatar.includes("%232563EB") ||
    avatar.includes("unsplash.com/photo-") ||
    avatar.includes("images.unsplash")
  );
};

class Database {
  data;
  constructor() {
    this.data = this.loadData();
  }
  loadData() {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      if (fs.existsSync(DB_FILE)) {
        const fileContent = fs.readFileSync(DB_FILE, "utf-8");
        const parsed = JSON.parse(fileContent);
        parsed.users = Array.isArray(parsed.users) ? parsed.users : [];
        parsed.sessions = parsed.sessions && typeof parsed.sessions === "object" ? parsed.sessions : {};
        parsed.follows = Array.isArray(parsed.follows) ? parsed.follows : [];
        parsed.likes = Array.isArray(parsed.likes) ? parsed.likes : [];
        parsed.savedPosts = Array.isArray(parsed.savedPosts) ? parsed.savedPosts : [];
        parsed.reelLikes = Array.isArray(parsed.reelLikes) ? parsed.reelLikes : [];
        parsed.reelSaves = Array.isArray(parsed.reelSaves) ? parsed.reelSaves : [];
        parsed.posts = Array.isArray(parsed.posts) ? parsed.posts : [];
        parsed.stories = Array.isArray(parsed.stories) ? parsed.stories : [];
        parsed.reels = Array.isArray(parsed.reels) ? parsed.reels : [];
        parsed.conversations = Array.isArray(parsed.conversations) ? parsed.conversations : [];
        parsed.messages = Array.isArray(parsed.messages) ? parsed.messages : [];
        parsed.notifications = Array.isArray(parsed.notifications) ? parsed.notifications : [];
        delete parsed.currentUser;
        delete parsed.sessions.default_pixora_session;
        let dbModified = false;
        for (const u of parsed.users) {
          if (isLegacyDefaultAvatar(u.avatar)) {
            u.avatar = u.gender === "female" ? FEMALE_AVATAR_ICON : DEFAULT_AVATAR_ICON;
            dbModified = true;
          }
        }
        for (const p of parsed.posts) {
          if (isLegacyDefaultAvatar(p.userAvatar)) {
            const author = parsed.users.find(
              (u) => u.id === p.userId || u.username.toLowerCase() === (p.username || "").toLowerCase()
            );
            p.userAvatar = author?.avatar || DEFAULT_AVATAR_ICON;
            dbModified = true;
          }
        }
        for (const s of parsed.stories) {
          if (isLegacyDefaultAvatar(s.userAvatar)) {
            const author = parsed.users.find(
              (u) => u.id === s.userId || u.username.toLowerCase() === (s.username || "").toLowerCase()
            );
            s.userAvatar = author?.avatar || DEFAULT_AVATAR_ICON;
            dbModified = true;
          }
        }
        for (const r of parsed.reels) {
          if (isLegacyDefaultAvatar(r.userAvatar)) {
            const author = parsed.users.find(
              (u) => u.id === r.userId || u.username.toLowerCase() === (r.username || "").toLowerCase()
            );
            r.userAvatar = author?.avatar || DEFAULT_AVATAR_ICON;
            dbModified = true;
          }
        }
        if (dbModified) {
          this.saveData(parsed);
        }
        return parsed;
      }
    } catch (e) {
      console.warn("Could not read existing database file, initializing empty database.", e);
    }
    const initialData = {
      users: [],
      sessions: {},
      follows: [],
      likes: [],
      savedPosts: [],
      reelLikes: [],
      reelSaves: [],
      posts: [],
      stories: [],
      reels: [],
      conversations: [],
      messages: [],
      notifications: []
    };
    this.saveData(initialData);
    return initialData;
  }
  saveData(data) {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), "utf-8");
    } catch (err) {
      console.error("Error saving database:", err);
    }
  }
  getData() {
    return this.data;
  }
  update(fn) {
    fn(this.data);
    this.saveData(this.data);
    return this.data;
  }
}

const db = new Database();

export {
  DEFAULT_AVATAR_ICON,
  FEMALE_AVATAR_ICON,
  MALE_AVATAR_ICON,
  db
};
