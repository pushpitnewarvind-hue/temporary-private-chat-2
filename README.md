# Temporary Two-Person Chat

A small Node.js + Express + Socket.IO chat app. It supports two people per room, live messages, and Sent/Seen indicators.

## Important behavior and privacy
- Messages and room membership are held only in server memory; there is no database or disk persistence.
- When a participant refreshes or disconnects, the server deletes the room and clears the other participant's page.
- A room can be joined by up to two people.
- The server does not save message content to a database. Your hosting provider may still keep ordinary connection/request logs, and this app is not end-to-end encrypted. Do not use it for passwords, financial details, or highly sensitive conversations.
- If the hosting process restarts, all active rooms disappear.
- A temporary network interruption can also reset the room.

## Run locally
Requires Node.js 18 or newer.

```bash
npm install
npm start
```
Open http://localhost:3000 in two browser windows. Create a room in one and open the copied link in the other.

## Deploy publicly
This project is ready for a Node-compatible host such as Render, Railway, or a VPS:
1. Upload this project to a GitHub repository.
2. Create a new **Web Service** on your hosting provider and connect the repository.
3. Build command: `npm install`
4. Start command: `npm start`
5. Make sure the service supports persistent WebSocket connections.
6. Open the public HTTPS URL, create a room, and share the generated room link.

The app listens on `process.env.PORT`, as required by common Node hosting platforms.

## Limitations
This generated project is the application source, not a hosted public URL. A public URL is created only after deployment to a hosting account. The assistant cannot deploy it into an account without access/authorization.
