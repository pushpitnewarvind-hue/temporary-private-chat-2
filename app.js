const socket = io();
const $ = (id) => document.getElementById(id);
const sections = ["home", "waiting", "chat"];
let roomId = null;
let myMessages = new Map();
let isResetting = false;

function show(name) { sections.forEach(s => $(s).classList.toggle("hidden", s !== name)); }
function setError(id, msg) { $(id).textContent = msg || ""; }
function roomUrl(id) { const u = new URL(location.href); u.searchParams.set("room", id); return u.toString(); }
function extractRoom(value) {
  const raw = value.trim();
  try { const u = new URL(raw); return u.searchParams.get("room") || raw; } catch { return raw; }
}
function addMessage(m, mine) {
  const empty = document.querySelector(".empty"); if (empty) empty.remove();
  const el = document.createElement("div");
  el.className = "bubble " + (mine ? "mine" : "theirs");
  const body = document.createElement("div"); body.textContent = m.text;
  const meta = document.createElement("div"); meta.className = "meta";
  meta.textContent = mine ? "Sent ✓" : new Date(m.time).toLocaleTimeString([], {hour:"2-digit", minute:"2-digit"});
  el.append(body, meta); el.dataset.messageId = m.id;
  $("messages").appendChild(el); $("messages").scrollTop = $("messages").scrollHeight;
  if (mine) myMessages.set(m.id, meta);
  else socket.emit("mark-seen", {messageId:m.id});
}
function updateStatus({id,status}) {
  const meta = myMessages.get(id);
  if (meta) meta.textContent = status === "seen" ? "Seen ✓✓" : "Sent ✓";
}
function resetView(message) {
  if (isResetting) return;
  isResetting = true; roomId = null; myMessages.clear();
  $("messages").replaceChildren();
  $("messageInput").value = "";
  history.replaceState({}, "", location.pathname);
  show("home");
  setError("homeError", message || "The room was reset. Create a new chat to start again.");
}
function enterChat(id) {
  roomId = id; isResetting = false; myMessages.clear();
  $("messages").innerHTML = '<div class="empty">You’re connected. Say hello 👋</div>';
  show("chat"); $("messageInput").focus();
}
function join(id) {
  setError("homeError", "");
  socket.emit("join-room", {roomId:id}, (res) => {
    if (!res || !res.ok) { setError("homeError", res?.error || "Could not join this room."); return; }
    enterChat(id);
    history.replaceState({}, "", "?room=" + encodeURIComponent(id));
  });
}
$("createBtn").onclick = () => {
  setError("homeError", "");
  socket.emit("create-room", (res) => {
    if (!res?.ok) return setError("homeError", "Could not create a room. Please try again.");
    roomId = res.roomId;
    $("shareLink").value = roomUrl(roomId);
    show("waiting");
    history.replaceState({}, "", "?room=" + encodeURIComponent(roomId));
  });
};
$("joinBtn").onclick = () => join(extractRoom($("roomInput").value));
$("copyBtn").onclick = async () => {
  try { await navigator.clipboard.writeText($("shareLink").value); $("copyBtn").textContent = "Copied!"; }
  catch { $("shareLink").select(); document.execCommand("copy"); $("copyBtn").textContent = "Copied!"; }
  setTimeout(() => $("copyBtn").textContent = "Copy", 1500);
};
$("cancelBtn").onclick = () => { socket.disconnect(); resetView("Room cancelled. Create a new chat when you’re ready."); };
$("sendForm").onsubmit = (e) => {
  e.preventDefault(); const text = $("messageInput").value.trim();
  if (!text || !roomId) return;
  $("messageInput").value = "";
  socket.emit("send-message", {text}, (res) => { if (!res?.ok) setError("homeError", "Message could not be sent."); });
  // Sender's own message is rendered from server acknowledgement/status event.
  socket.once("message-status", () => {});
};
socket.on("new-message", m => addMessage(m, false));
socket.on("own-message", m => addMessage(m, true));
socket.on("message-status", updateStatus);
socket.on("presence", ({count}) => {
  $("presence").textContent = count === 2 ? "Both people connected" : "Waiting for the other person…";
  if (count === 2 && $("waiting").classList.contains("hidden") === false) enterChat(roomId);
});
socket.on("room-reset", ({message}) => resetView(message));
socket.on("connect", () => {
  const id = new URLSearchParams(location.search).get("room");
  if (id && !roomId) join(id);
});
socket.on("disconnect", () => {
  if (roomId && !isResetting) resetView("Connection lost. The temporary room has been reset.");
});