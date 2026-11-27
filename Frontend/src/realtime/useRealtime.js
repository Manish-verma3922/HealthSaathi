import { useEffect, useRef, useState } from "react";
import { getSocket, isRealtimeConnected, joinRoom, onRealtimeStatus } from "./socket";

// Whether live updates are connected right now (pages poll less often while they are).
export const useRealtimeConnected = () => {
  const [connected, setConnected] = useState(isRealtimeConnected);
  useEffect(() => onRealtimeStatus(setConnected), []);
  return connected;
};

// Calls `handler(payload)` whenever one of `events` arrives.
export const useRealtimeEvent = (events, handler) => {
  const handlerRef = useRef(handler);
  useEffect(() => {
    handlerRef.current = handler;
  }, [handler]);
  const connected = useRealtimeConnected();
  const key = [events].flat().filter(Boolean).join("|");

  useEffect(() => {
    const socket = getSocket();
    if (!socket || !key) return undefined;
    const names = key.split("|");
    const listener = (payload) => handlerRef.current?.(payload);
    names.forEach((name) => socket.on(name, listener));
    return () => names.forEach((name) => socket.off(name, listener));
  }, [key, connected]);
};

// Joins the live room of an appointment or order while the component is shown.
export const useRealtimeRoom = (type, id) => {
  const connected = useRealtimeConnected();
  useEffect(() => (connected && id ? joinRoom(type, id) : undefined), [type, id, connected]);
};
