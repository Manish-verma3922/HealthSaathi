import { useEffect, useRef } from "react";
import { getSocket, joinRoom, onRealtimeStatus } from "./socket";

// Calls `handler` whenever the server emits one of `events` (string or array).
// Re-attaches when the socket reconnects with a new session.
export const useRealtimeEvent = (events, handler) => {
  const handlerRef = useRef(handler);
  useEffect(() => {
    handlerRef.current = handler;
  });

  const key = Array.isArray(events) ? events.join("|") : events;
  useEffect(() => {
    const names = key.split("|");
    let socket = null;
    const listener = (...args) => handlerRef.current?.(...args);
    const attach = () => {
      const current = getSocket();
      if (current === socket) return;
      names.forEach((name) => socket?.off(name, listener));
      socket = current;
      names.forEach((name) => socket?.on(name, listener));
    };
    attach();
    const stop = onRealtimeStatus(attach);
    return () => {
      stop();
      names.forEach((name) => socket?.off(name, listener));
    };
  }, [key]);
};

// Follows live events for one appointment / order / ambulance trip while the screen is open.
export const useRealtimeRoom = (type, id) => {
  useEffect(() => {
    if (!id) return undefined;
    let leave = joinRoom(type, id);
    const stop = onRealtimeStatus(() => {
      leave();
      leave = joinRoom(type, id);
    });
    return () => {
      stop();
      leave();
    };
  }, [type, id]);
};
