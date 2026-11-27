// One shared Socket.IO connection for the signed-in user (same server events as the website).
// The server only sends "something changed" events; screens react by fetching fresh data.
import { io } from "socket.io-client";
import { API_BASE_URL } from "@/api/client";

let socket = null;
let socketToken = null;
const statusListeners = new Set();

const notifyStatus = () => statusListeners.forEach((listener) => listener(Boolean(socket?.connected)));

// Connects (or reconnects with a new token); `null` disconnects.
export const setRealtimeToken = (token) => {
  if (token === socketToken) return;
  socket?.disconnect();
  socket = null;
  socketToken = token;
  if (!token) {
    notifyStatus();
    return;
  }
  // React Native has no browser long-polling quirks to work around, so use websockets directly.
  socket = io(API_BASE_URL.replace(/\/api$/, ""), { auth: { token }, transports: ["websocket"] });
  socket.on("connect", notifyStatus);
  socket.on("disconnect", notifyStatus);
  socket.on("connect_error", notifyStatus);
};

export const getSocket = () => socket;

export const onRealtimeStatus = (listener) => {
  statusListeners.add(listener);
  return () => statusListeners.delete(listener);
};

// Follows live events for one appointment, order or ambulance trip; returns a function that stops.
export const joinRoom = (type, id) => {
  if (!socket || !id) return () => {};
  const join = () => socket?.emit("room:join", { type, id });
  join();
  // Rooms are forgotten on reconnect, so join again each time.
  socket.on("connect", join);
  const current = socket;
  return () => {
    current.off("connect", join);
    current.emit("room:leave", { type, id });
  };
};
