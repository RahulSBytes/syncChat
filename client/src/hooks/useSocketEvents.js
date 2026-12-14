import { useEffect, useRef } from "react";

const useSocketEvents = (socket, handlers) => {
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    if (!socket) return;

    const listeners = Object.keys(handlersRef.current).map((event) => {
      const listener = (...args) => handlersRef.current[event]?.(...args);
      socket.on(event, listener);
      return [event, listener];
    });

    return () => {
      listeners.forEach(([event, listener]) => {
        socket.off(event, listener);
      });
    };
  }, [socket]);
};

export default useSocketEvents;