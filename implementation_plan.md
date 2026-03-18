# Build Real-Time Group Photo/Video Sharing App

This document outlines the architecture and implementation steps for the React Native (Expo) mobile app and the Node.js (Express) backend.

## User Review Required

> [!IMPORTANT]
> The application requires external services configuration. Please provide or confirm that you will set up the following in a `.env` file for the **backend**:
> - `MONGO_URI`: MongoDB Atlas connection string (e.g., `mongodb+srv://...`)
> - `JWT_SECRET`: Secret key for JWT signing.
> - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`: Credentials for Cloudinary media upload.
> 
> You can create a free account on MongoDB Atlas and Cloudinary if you haven't already. I will set up placeholders in a `.env.example` file.

## Proposed Changes

### Backend Architecture (Node.js + Express)
The backend will be built in the `backend/` directory using standard MVC-like modular structure.

#### Directory Structure
- `backend/controllers/`: Logic for auth, groups, media, and messages.
- `backend/models/`: Mongoose schemas (`User`, `Group`, `Message`).
- `backend/routes/`: Express routers.
- `backend/services/`: Cloudinary upload logic.
- `backend/websocket/`: Socket.io event handlers and connection management.

#### Database Models
- **User**: `name`, `email`, `password` (hashed).
- **Group**: `name`, `invite_code` (unique), `admin` (User ID), `members` (Array of User IDs).
- **Message**: `group` (Group ID), `sender` (User ID), `content` (URL or text), `type` (text | image | video), `status` (pending | delivered), `timestamp`.

#### API Endpoints
- `POST /auth/signup` & `POST /auth/login`
- `POST /groups/create` & `POST /groups/join`
- `POST /media/upload`: Accepts multipart form data (image/video), uploads to Cloudinary, returns URL.
- `POST /messages/send`: Send a message via REST natively, used as fallback or initial send.
- `GET /messages/group/:groupId`: Fetch chat history and any pending messages for a group.

#### WebSocket (Socket.io)
- Events: `register_user` (binds socket ID to User ID), `join_group_room`, `send_media`, `receive_media`.

---

### Mobile App Architecture (React Native + Expo)
The mobile app will be built in the `mobile/` directory using Expo.

#### Libraries
- React Navigation (Native Stack) for routing.
- Axios for API requests.
- Socket.io-client for real-time chat.
- Expo Secure Store to securely save the JWT.
- Expo Image Picker and Expo Camera for capturing and selecting media.
- Expo File System (if needed for cache/uploads).

#### Directory Structure
- `mobile/screens/`: `Login`, `Signup`, `Home` (Group List), `GroupScreen` (Chat UI), `Camera` (Capture).
- `mobile/components/`: `MediaCard`, `MessageItem`, generic UI elements.
- `mobile/services/`: `api.js` (Axios instance), `socket.js` (Socket.io instantiation).
- `mobile/theme/`: Colors and styling constants (Modern light theme as requested).

#### Features & Flow
1. **Auth**: User logs in/signs up -> JWT stored -> Navigated to Home screen.
2. **Home**: Fetches user's groups. Options to 'Create Group' or 'Join Group' (via invite code).
3. **Group Chat**: Displays messages in a grid/feed. Real-time reception via Socket.io. Offline messages are fetched when mounting the screen (handled as 'pending' delivery).
4. **Camera/Upload**: Tap attachment icon -> Open Camera or Gallery -> Upload via `/media/upload` -> Emit Socket event with returned URL.

## Verification Plan

### Automated/Build Verification
- Verify backend can start via `npm run dev` with no errors.
- Verify Expo app can build bundler via `npx expo start` without build failures.
- Check API routes with curl/node scripts.

### Manual Verification
1. Add environment variables for MongoDB and Cloudinary.
2. Start the Backend (`npm run dev`).
3. Start Expo Go Mobile App (`npx expo start`) and scan QR via physical phone or simulator.
4. **Test Auth**: Sign up, log out, log in.
5. **Test Groups**: Create a group "Goa Trip" -> Copy invite code. Register another account -> Join via code.
6. **Test Media**: In the group, upload a photo/video.
7. **Test Real-Time**: Verify the second user receives the photo instantly via socket.
8. **Test Offline**: Disconnect second user, send a message from first user, reconnect second user and verify message is fetched.
