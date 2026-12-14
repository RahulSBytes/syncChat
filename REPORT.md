# SynqChat — End-to-End Audit & Remaining Work Report

Generated: 2026-12-15

This report documents the remaining bugs, incomplete features, security gaps, and UX/engineering improvements identified across the client and server codebases.

---

## 1. Security & Stability Gaps

- **Unprotected Admin Routes (`client/src/App.jsx`, `server/src/index.js`)**
  - `/admin` (`AdminLayout`, `Dashboard`, `UserManagement`, `ChatManagement`, `MessagesManagement`) is not wrapped in `<ProtectRoute>` or an admin-role check, and no admin API routes are mounted in `server/src/index.js`.
- **Unsafe `NODE_ENV` Access (`server/src/index.js`)**
  - `process.env.NODE_ENV.trim()` will throw a `TypeError` on startup if `NODE_ENV` is undefined. Use `(process.env.NODE_ENV || "PRODUCTION").trim()`.
- **Duplicate `userSocketIDs` Export (`server/src/index.js` vs `server/src/utils/socketHelpers.js`)**
  - `server/src/index.js` exports an unused `userSocketIDs = new Map()` that is separate from the active `userSocketIDs` map in `server/src/utils/socketHelpers.js`.

---

## 2. Saved Settings Not Yet Enforced in App Behavior

The following preferences are stored in `UserPreferences` and editable in Settings, but are not yet enforced end-to-end:

- **Profile Photo Visibility (`privacy.profilePhoto`: `everyone | contacts | nobody`)**
  - Saved in `PrivacyTab.jsx`, but user avatars are still returned and rendered unconditionally in `getMyChats`, `findUsers`, and `Avatar.jsx`.
- **Online Status Visibility (`privacy.onlineStatus`: `everyone | contacts | nobody`)**
  - Saved in `PrivacyTab.jsx`, but `server/src/utils/socket.js` still adds every connected user to `onlineUsers` and broadcasts to everyone.
- **Last Seen (`privacy.lastSeenVisible`)**
  - `User` schema and `socket.js` `disconnect` handler do not record a `lastSeen` timestamp, and `Chats.jsx` only shows `"Online"` / `"Offline"`.
- **Enter to Send (`enterToSend`)**
  - Stored in `UserPreferences`, but the message `<textarea>` in `Chats.jsx` has no `onKeyDown` handler to submit on `Enter` (while allowing `Shift+Enter` for newlines).

---

## 3. Known Code Bugs & Incomplete Handlers

- **`newContactAdded` State Mutation Bug (`client/src/store/apiStore.js`)**
  - `contacts: state.contacts.push(data)` mutates the array and sets `contacts` to the returned array length (a number) instead of `[...state.contacts, data]`.
- **`deleteChat` Attachment Crash Risk (`server/src/controllers/chat.controller.js`)**
  - `deleteChat` accesses `obj.attachments[0].public_id` without checking whether `obj.attachments` is non-empty, which will throw on text-only messages.
- **Admin Placeholder Action (`client/src/components/layout/MobileHeader.jsx`)**
  - `"Switch To Admin"` in `navigations` has an empty handler `() => { return }`.
- **Mobile Settings Drawer Backdrop Layering (`client/src/components/settings/Settings.jsx`)**
  - When `mobileMenuOpen` is true on small screens, the `z-40` backdrop covers the top header's close button instead of letting the header sit cleanly or placing a close button inside the drawer.
- **Notification Bell Tooltip Overlap (`client/src/components/layout/Navbar.jsx`)**
  - When the Bell icon stays focused/hovered after opening the **Notifications** popover, the DaisyUI tooltip can overlap the bottom-left corner of the popover.

---

## 4. Recommended Feature & Architecture Improvements

- **Message Pagination / Infinite Scroll**
  - `GET /api/v1/chats/getmsgs/:id` currently fetches all messages in a chat at once. Add cursor/page-based pagination (`limit`, `before`) and upward infinite scroll in `Chats.jsx`.
- **Unified Global & Contact Search**
  - Integrate `FindDialog` ("Find People On SynqChat") directly into the left sidebar search (`UsersList.jsx`) under a *"Global People"* section so users have one unified search bar.
- **Quote-Reply & Forward for Chat Messages**
  - Extend the message context menu (`Chats.jsx`) with **Reply** (similar to `storyReply`) and **Forward** to another chat.
- **Automated Test Suite**
  - Add backend integration tests (e.g., Vitest/Jest + Supertest) for auth, group invites, message edit/delete/react, stories, and notifications, plus frontend component tests.
