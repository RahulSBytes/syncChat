# SynqChat

SynqChat is a full-stack, real-time messaging application built with the MERN stack and Socket.IO. It supports direct and group conversations, live presence and typing indicators, WhatsApp-style 24-hour stories, message reactions and editing, media sharing, and customizable user preferences.

---

## Features

- **Real-Time Messaging**
  - Instant 1-on-1 and group chats powered by Socket.IO.
  - Live online/offline presence, typing indicators, and three-state message delivery ticks (`sent`, `delivered`, `read`).
  - Optimistic text and media sending with instant local previews and upload overlays.
  - Message actions: **Edit** (within a 10-minute window with an `edited` label), **Delete for me**, **Delete for everyone**, and **Emoji Reactions** (with `emoji-picker-react` reaction bar and full picker).

- **24-Hour Stories**
  - Create colored text stories or photo/video stories (auto-expiring after 24 hours via MongoDB TTL).
  - Full-screen story viewer with timed progress bars, view counts, viewer lists, quick emoji reactions, and direct chat replies with compact story previews.

- **Groups & Invitations**
  - Search and invite any user during group creation or from the **Members** panel.
  - Invitees receive notifications with **Accept** / **Reject** actions; group creators can track `pending` and `rejected` invites in the **Members** list.
  - Group management: rename group, remove members, leave group, and transfer ownership.

- **Unified Notifications**
  - Anchored notification popover with **All**, **Requests**, and **Activity** tabs.
  - Covers friend requests, group invites, invite responses, membership changes, story reactions/replies, message reactions, and new-message alerts.

- **Customizable Settings**
  - **Profile:** Update name, username, bio, email, and avatar.
  - **Appearance:** Light/dark theme, font size, message bubble style (`rounded`, `sharp`, `minimal`), accent color (with reset to default), and 12h/24h time format.
  - **Privacy & Security:** Visibility controls, typing indicator toggle, and password updates.
  - **General:** Notification and message tick-sound toggles.

---

## Tech Stack

- **Frontend:** React 19, Vite, Tailwind CSS, DaisyUI, Zustand, React Router, React Hook Form, Socket.IO Client, Axios, `emoji-picker-react`
- **Backend:** Node.js, Express, MongoDB & Mongoose, Socket.IO, JWT (HTTP-only cookies), Multer, Cloudinary, Joi

---

## Project Structure

```text
syncChat/
├── client/          # React + Vite frontend
│   └── src/
│       ├── components/   # Chat, Stories, Groups, Notifications, Settings, Auth
│       ├── context/      # Socket.IO provider
│       ├── hooks/        # Socket events, typing, auto-read/delivered hooks
│       └── store/        # Zustand stores (auth, api, chat, story, preferences, ui)
└── server/          # Express + Socket.IO backend
    ├── constants/        # CORS & Socket event constants
    └── src/
        ├── controllers/  # Auth, Chat, User, Story, Preferences
        ├── middleware/   # Auth, Multer, Joi validation, Error handling
        ├── models/       # User, Chat, UserChat, Message, ChatRequest, Story, Notification, UserPreferences
        ├── routes/       # REST API routes
        └── utils/        # Socket handler, helpers, Cloudinary, DB connection
```

---

## Getting Started

### Prerequisites

- Node.js (v18+ recommended)
- MongoDB instance (local or MongoDB Atlas)
- Cloudinary account (for avatars, chat attachments, and media stories)

### 1. Clone the repository

```bash
git clone https://github.com/RahulSBytes/syncChat.git
cd syncChat
```

### 2. Configure environment variables

Create a `.env` file in `server/`:

```env
PORT=8080
NODE_ENV=DEVELOPMENT
MONGODB_URL=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
CLIENT_URL=http://localhost:5173
```

Create a `.env` file in `client/` (optional if using defaults):

```env
VITE_SERVER=http://localhost:8080
```

### 3. Install dependencies & run

**Backend:**
```bash
cd server
npm install
npm run dev
```

**Frontend:**
```bash
cd client
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.
