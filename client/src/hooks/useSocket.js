import { useEffect, useRef } from 'react';
import { io } from 'socket.io-client';

let socket = null;

function getSocket() {
  if (!socket) {
    socket = io('/', { transports: ['websocket', 'polling'] });
  }
  return socket;
}

export function useSocket(eventHandlers = {}) {
  const handlersRef = useRef(eventHandlers);
  handlersRef.current = eventHandlers;

  useEffect(() => {
    const s = getSocket();

    const wrapped = {};
    for (const [event, handler] of Object.entries(handlersRef.current)) {
      wrapped[event] = (...args) => handlersRef.current[event]?.(...args);
      s.on(event, wrapped[event]);
    }

    return () => {
      for (const [event, handler] of Object.entries(wrapped)) {
        s.off(event, handler);
      }
    };
  }, []);

  return getSocket();
}
