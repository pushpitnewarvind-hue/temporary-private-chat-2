const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const crypto = require("crypto");
const path = require("path");

const app = express();
const server = http.createServer(app);
const io = new Server(server);
const PORT = process.env.PORT || 3000;

// Intentionally in-memory only: messages are never written to disk/database.
const rooms = new Map();

app.use(express.static(path.join(__dirname, "public")));
app.get("/health", (_req, res) => res.json({ ok: true }));

function newRoomId() {
  return crypto.randomBytes(12).toString("hex");
}
function getRoom(id) {
  if (!rooms.has(id)) rooms.set(id, { users: new Set(), messages: [], resetting: false });
  return rooms.get(id);
}
function resetRoom(roomId, reason = "A participant refreshed or left. The chat has been reset.") {
  const room = rooms.get(roomId);
  if (!room || room.resetting) return;
  room.resetting = true;
  io.to(roomId).emit("room-reset", { message: reason });
  // Disconnect everyone from the old room and discard all in-memory messages.
  for (const socketId of room.users) {
    const s = io.sockets.sockets.get(socketId);
    if (s) {
      s.leave(roomId);
      s.data.roomId = null;
      s.emit("room-reset", { message: reason });
    }
  }
  rooms.delete(roomId);
}

io.on("connection", (socket) => {
  socket.on("create-room", (ack) => {
    const id = newRoomId();
    socket.join(id);
    socket.data.roomId = id;
    socket.data.joinedAt = Date.now();
    const room = getRoom(id);
    room.users.add(socket.id);
    if (typeof ack === "function") ack({ ok: true, roomId: id, count: 1 });
  });

  socket.on("join-room", ({ roomId } = {}, ack) => {
    const id = String(roomId || "").trim();
    const room = rooms.get(id);
    if (!room || room.resetting) {
      if (typeof ack === "function") ack({ ok: false, error: "This room is no longer available. Create a new room." });
      return;
    }
    if (room.users.size >= 2) {
      if (typeof ack === "function") ack({ ok: false, error: "This room already has two people." });
      return;
    }
    socket.join(id);
    socket.data.roomId = id;
    socket.data.joinedAt = Date.now();
    room.users.add(socket.id);
    io.to(id).emit("presence", { count: room.users.size });
    if (typeof ack === "function") ack({ ok: true, count: room.users.size });
  });

  socket.on("send-message", ({ text } = {}, ack) => {
    const id = socket.data.roomId;
    const room = id && rooms.get(id);
    const message = String(text || "").trim();
    if (!room || room.resetting || !message || message.length > 4000) {
      if (typeof ack === "function") ack({ ok: false });
      return;
    }
    const item = {
      id: crypto.randomUUID(),
      sender: socket.id,
      text: message,
      time: Date.now(),
      status: "sent"
    };
    room.messages.push(item);
    socket.to(id).emit("new-message", item);
    socket.emit("own-message", item);
    socket.emit("message-status", { id: item.id, status: "sent" });
    if (typeof ack === "function") ack({ ok: true, id: item.id });
  });

  socket.on("mark-seen", ({ messageId } = {}) => {
    const id = socket.data.roomId;
    const room = id && rooms.get(id);
    if (!room) return;
    const msg = room.messages.find(m => m.id === messageId);
    if (!msg || msg.sender === socket.id) return;
    io.to(id).emit("message-status", { id: messageId, status: "seen" });
  });

  socket.on("disconnect", () => {
    const id = socket.data.roomId;
    if (id && rooms.has(id)) {
      // A refresh closes the old socket; reset the entire room for both participants.
      resetRoom(id);
    }
  });
});

server.listen(PORT, () => console.log(`Temporary chat listening on ${PORT}`));