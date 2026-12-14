import { useRef, useCallback, useEffect } from 'react';
import { getSocket } from '../context/SocketContext.jsx';
import { START_TYPING, STOP_TYPING } from '../constants/events.js';
import usePreferencesStore from '../store/usePreferencesStore.js';

export const useTypingIndicator = (chatId, members) => {
  const socket = getSocket();
  const typingEnabled = usePreferencesStore(
    (state) => state.preferences?.privacy?.typingIndicator ?? true
  );
  const isTypingRef = useRef(false);
  const typingTimeoutRef = useRef(null);
  const latestRef = useRef({ chatId, members, socket, typingEnabled });
  latestRef.current = { chatId, members, socket, typingEnabled };

  const stopTyping = useCallback(() => {
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }

    if (isTypingRef.current) {
      isTypingRef.current = false;
      const { chatId: cid, members: m, socket: s } = latestRef.current;
      if (cid) {
        s.emit(STOP_TYPING, { chatId: cid, members: m });
      }
    }
  }, []);

  // Start typing (with debounce)
  const startTyping = useCallback(() => {
    const { chatId: cid, members: m, socket: s, typingEnabled: enabled } = latestRef.current;
    if (!cid || !enabled) return;

    if (!isTypingRef.current) {
      isTypingRef.current = true;
      s.emit(START_TYPING, { chatId: cid, members: m });
    }

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    typingTimeoutRef.current = setTimeout(() => {
      stopTyping();
    }, 2000);
  }, [stopTyping]);

  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = null;
      }
      if (isTypingRef.current) {
        isTypingRef.current = false;
        const { chatId: cid, members: m, socket: s } = latestRef.current;
        if (cid) {
          s.emit(STOP_TYPING, { chatId: cid, members: m });
        }
      }
    };
  }, [chatId]);

  return { startTyping, stopTyping };
};