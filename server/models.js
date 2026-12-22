import mongoose, { Schema } from "mongoose";
const CommentSchema = new Schema(
  {
    id: { type: String, required: true },
    userId: { type: String, required: true },
    username: { type: String, required: true },
    userAvatar: { type: String, default: "" },
    text: { type: String, required: true },
    createdAt: { type: String, required: true },
    likesCount: { type: Number, default: 0 },
    isLiked: { type: Boolean, default: false }
  },
  { _id: false }
);
const StickerSchema = new Schema(
  {
    type: { type: String, enum: ["poll", "question", "location", "music"], required: true },
    text: { type: String, required: true },
    x: { type: Number },
    y: { type: Number }
  },
  { _id: false }
);
const UserSnapshotSchema = new Schema(
  {
    id: { type: String, required: true },
    username: { type: String, required: true },
    fullName: { type: String, required: true },
    email: { type: String },
    gender: { type: String, enum: ["male", "female", "other"] },
    avatar: { type: String, default: "" },
    bio: { type: String, default: "" },
    website: { type: String },
    address: { type: String },
    isVerified: { type: Boolean, default: false },
    followersCount: { type: Number, default: 0 },
    followingCount: { type: Number, default: 0 },
    postsCount: { type: Number, default: 0 },
    isFollowing: { type: Boolean, default: false }
  },
  { _id: false }
);
const UserSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    username: { type: String, required: true },
    usernameLower: { type: String, required: true, unique: true, index: true },
    fullName: { type: String, required: true },
    email: { type: String, sparse: true, unique: true, lowercase: true, trim: true },
    gender: { type: String, enum: ["male", "female", "other"] },
    avatar: { type: String, default: "" },
    bio: { type: String, default: "" },
    website: { type: String },
    address: { type: String },
    isVerified: { type: Boolean, default: false },
    followersCount: { type: Number, default: 0 },
    followingCount: { type: Number, default: 0 },
    postsCount: { type: Number, default: 0 }
  },
  { collection: "users", versionKey: false, timestamps: false }
);
const SessionSchema = new Schema(
  {
    token: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    createdAt: { type: Number, required: true },
    expiresAt: { type: Number, required: true },
    expireDate: { type: Date, required: true, expires: 0 }
  },
  { collection: "sessions", versionKey: false }
);
const OtpSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    otpHash: { type: String, required: true },
    expiresAt: { type: Number, required: true },
    expireDate: { type: Date, required: true, expires: 0 }
  },
  { collection: "otps", versionKey: false }
);
const FollowSchema = new Schema(
  {
    followerId: { type: String, required: true, index: true },
    followingId: { type: String, required: true, index: true },
    createdAt: { type: String, required: true }
  },
  { collection: "follows", versionKey: false }
);
FollowSchema.index({ followerId: 1, followingId: 1 }, { unique: true });
const PostLikeSchema = new Schema(
  {
    userId: { type: String, required: true, index: true },
    postId: { type: String, required: true, index: true }
  },
  { collection: "likes", versionKey: false }
);
PostLikeSchema.index({ userId: 1, postId: 1 }, { unique: true });
const SavedPostSchema = new Schema(
  {
    userId: { type: String, required: true, index: true },
    postId: { type: String, required: true, index: true }
  },
  { collection: "saved_posts", versionKey: false }
);
SavedPostSchema.index({ userId: 1, postId: 1 }, { unique: true });
const ReelLikeSchema = new Schema(
  {
    userId: { type: String, required: true, index: true },
    reelId: { type: String, required: true, index: true }
  },
  { collection: "reel_likes", versionKey: false }
);
ReelLikeSchema.index({ userId: 1, reelId: 1 }, { unique: true });
const ReelSaveSchema = new Schema(
  {
    userId: { type: String, required: true, index: true },
    reelId: { type: String, required: true, index: true }
  },
  { collection: "reel_saves", versionKey: false }
);
ReelSaveSchema.index({ userId: 1, reelId: 1 }, { unique: true });
const PostSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    username: { type: String, required: true, index: true },
    userAvatar: { type: String, default: "" },
    isVerified: { type: Boolean, default: false },
    mediaType: { type: String, enum: ["image", "video", "carousel"], required: true },
    mediaUrls: { type: [String], required: true },
    caption: { type: String, default: "" },
    location: { type: String },
    musicTrack: { type: String },
    likesCount: { type: Number, default: 0 },
    commentsCount: { type: Number, default: 0 },
    createdAt: { type: String, required: true, index: true },
    comments: { type: [CommentSchema], default: [] },
    aspectRatio: { type: String, enum: ["1:1", "4:5", "16:9"] },
    filter: { type: String },
    tags: { type: [String], default: [] }
  },
  { collection: "posts", versionKey: false }
);
const StorySchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    username: { type: String, required: true },
    userAvatar: { type: String, default: "" },
    mediaUrl: { type: String, required: true },
    mediaType: { type: String, enum: ["image", "video"], required: true },
    createdAt: { type: Number, required: true },
    expiresAt: { type: Number, required: true, index: true },
    caption: { type: String },
    filter: { type: String },
    stickers: { type: [StickerSchema], default: [] },
    viewsCount: { type: Number, default: 0 },
    hasViewed: { type: Boolean, default: false }
  },
  { collection: "stories", versionKey: false }
);
const ReelSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    username: { type: String, required: true },
    userAvatar: { type: String, default: "" },
    isVerified: { type: Boolean, default: false },
    videoUrl: { type: String, required: true },
    thumbnailUrl: { type: String },
    caption: { type: String, default: "" },
    audioTrack: {
      title: { type: String, required: true },
      artist: { type: String, required: true }
    },
    likesCount: { type: Number, default: 0 },
    commentsCount: { type: Number, default: 0 },
    sharesCount: { type: Number, default: 0 },
    createdAt: { type: String, required: true, index: true },
    comments: { type: [CommentSchema], default: [] }
  },
  { collection: "reels", versionKey: false }
);
const MessageSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    conversationId: { type: String, required: true, index: true },
    senderId: { type: String, required: true, index: true },
    text: { type: String, default: "" },
    mediaUrl: { type: String },
    createdAt: { type: String, required: true, index: true },
    reaction: { type: String },
    isRead: { type: Boolean, default: false }
  },
  { collection: "messages", versionKey: false }
);
const ConversationSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    participantIds: { type: [String], required: true, index: true },
    participants: { type: [UserSnapshotSchema], required: true },
    lastMessage: { type: MessageSchema },
    unreadCount: { type: Number, default: 0 },
    updatedAt: { type: String, required: true, index: true }
  },
  { collection: "conversations", versionKey: false }
);
const NotificationSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    sender: {
      id: { type: String, required: true },
      username: { type: String, required: true },
      avatar: { type: String, default: "" }
    },
    type: { type: String, enum: ["like", "comment", "follow", "mention"], required: true },
    text: { type: String, required: true },
    postThumbnail: { type: String },
    postId: { type: String },
    createdAt: { type: String, required: true, index: true },
    isRead: { type: Boolean, default: false }
  },
  { collection: "notifications", versionKey: false }
);
function getModel(name, schema) {
  return mongoose.models[name] || mongoose.model(name, schema);
}
const UserModel = getModel("User", UserSchema);
const SessionModel = getModel("Session", SessionSchema);
const OtpModel = getModel("Otp", OtpSchema);
const FollowModel = getModel("Follow", FollowSchema);
const LikeModel = getModel("Like", PostLikeSchema);
const SavedPostModel = getModel("SavedPost", SavedPostSchema);
const ReelLikeModel = getModel("ReelLike", ReelLikeSchema);
const ReelSaveModel = getModel("ReelSave", ReelSaveSchema);
const PostModel = getModel("Post", PostSchema);
const StoryModel = getModel("Story", StorySchema);
const ReelModel = getModel("Reel", ReelSchema);
const ConversationModel = getModel("Conversation", ConversationSchema);
const MessageModel = getModel("Message", MessageSchema);
const NotificationModel = getModel("Notification", NotificationSchema);
export {
  ConversationModel,
  FollowModel,
  LikeModel,
  MessageModel,
  NotificationModel,
  OtpModel,
  PostModel,
  ReelLikeModel,
  ReelModel,
  ReelSaveModel,
  SavedPostModel,
  SessionModel,
  StoryModel,
  UserModel
};
