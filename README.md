# Pixora — Full-Stack MERN Social Media Application

Pixora is a full-stack photo and video sharing social application built on the **MERN stack**:

- **MongoDB** (via **Mongoose**) — Persistent database storage for users, sessions, hashed OTPs, posts, comments, stories, reels, likes, saves, follows, direct messages, notifications, and live streams.
- **Express.js** — REST API backend serving `/api/*` and SPA fallback routes.
- **React (Vite + JavaScript/JSX + Tailwind CSS)** — Responsive frontend interface (`src/*.jsx`, `src/*.js`).
- **Node.js (ES6+ JavaScript)** — Runtime server (`server.js`, `server/*.js`) with Gmail SMTP (Nodemailer) OTP verification.

> **Fallback behavior**: If `MONGODB_URI` is not yet configured in your environment, Pixora safely falls back to the local JSON store (`data/pixora-db.json`) so local preview continues to work. As soon as `MONGODB_URI` is set, all data is stored in MongoDB and any existing local data is automatically migrated on first connection when the `users` collection is empty.

---

## 1. Local Development Setup

### Prerequisites
- [Node.js](https://nodejs.org) (v18 or higher recommended)
- A [MongoDB Atlas](https://www.mongodb.com/atlas) cluster (free tier works) or a local MongoDB instance

### Installation
```bash
npm install
```

### Environment Variables
Copy `.env.example` to `.env` (`.env` is excluded from Git):
```bash
cp .env.example .env
```

Set your values in `.env`:
```env
PORT=3000

# MongoDB Connection (MERN Database)
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/?retryWrites=true&w=majority
MONGODB_DB_NAME=pixora

# Gmail SMTP Configuration for Real OTP Email Delivery
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-16-char-app-password
SMTP_FROM=your-email@gmail.com
```

### Run in Development
```bash
npm run dev
```
The app runs at `http://localhost:3000`. Check `GET /api/health` to confirm `"database": "mongodb"`.

---

## 2. Production Build & Start

```bash
npm run build
npm start
```

Configure all environment variables (`MONGODB_URI`, `MONGODB_DB_NAME`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`) in your hosting platform's Secrets / Environment Variables panel. Never commit real credentials to Git.

---

## 3. MongoDB Collections

Mongoose automatically creates collections and indexes on startup:

- `users` — Account profiles (unique `id`, `usernameLower`, sparse unique `email`)
- `sessions` — Auth session tokens with automatic TTL expiration
- `otps` — SHA-256 hashed 6-digit verification codes with automatic TTL expiration
- `posts` & embedded `comments` — Feed posts, carousels, and Explore search
- `stories` — 24-hour expiring stories with views and stickers
- `reels` & embedded `comments` — Short-form video reels
- `follows` — Unique compound index `{ followerId, followingId }`
- `likes` & `saved_posts` — Unique compound indexes `{ userId, postId }`
- `reel_likes` & `reel_saves` — Unique compound indexes `{ userId, reelId }`
- `conversations` & `messages` — Direct messaging threads
- `notifications` — Activity alerts
- `live_streams` — Active live rooms and comments

---

## 4. Gmail App Password Setup (SMTP OTP Verification)

Regular Gmail passwords are not supported by Google SMTP. Generate a **16-character App Password**:

1. Open your [Google Account Security](https://myaccount.google.com/security) page.
2. Enable **2-Step Verification**.
3. Open **App passwords**, create one (e.g. `Pixora Social`), and copy the 16-character code.
4. Set it as `SMTP_PASS` in your environment variables (spaces are stripped automatically by the server).

---

## 5. Required Environment Variables

| Variable | Required | Default | Description |
|---|---|---|---|
| `PORT` | No | `3000` | Port Express listens on |
| `MONGODB_URI` | Yes (production) | — | MongoDB Atlas or self-hosted connection string |
| `MONGODB_DB_NAME` | No | URI default | Target database name (e.g. `pixora`) |
| `SMTP_HOST` | Yes | `smtp.gmail.com` | SMTP server hostname |
| `SMTP_PORT` | Yes | `587` | `587` for STARTTLS or `465` for SSL |
| `SMTP_USER` | Yes | — | Gmail address used to authenticate SMTP |
| `SMTP_PASS` | Yes | — | 16-character Gmail App Password |
| `SMTP_FROM` | Yes | `SMTP_USER` | Sender email address for verification emails |
