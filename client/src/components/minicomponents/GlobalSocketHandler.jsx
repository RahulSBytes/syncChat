import { getSocket } from "../../context/SocketContext";
import  useSocketEvents  from "../../hooks/useSocketEvents";
import { useChatStore } from "../../store/chatStore";
import { useApiStore } from "../../store/apiStore";
import { useAuthStore } from "../../store/authStore";
import axios from "axios";
import { server } from "../../constants/config";
import {
  NEW_MESSAGE,
  MESSAGE_DELIVERED,
  MESSAGE_READ,
  UNREAD_COUNT_UPDATED,
  REFETCH_CHATS,
  MESSAGE_DELETED,
  UPDATE_LAST_MESSAGE,
  UPDATE_CHAT,
  NEW_REQUEST,
  NEW_STORY,
  MESSAGE_REACTION,
  MESSAGE_EDITED,
  NEW_NOTIFICATION,
  ALERT,
} from "../../constants/events";
import { useStoryStore } from "../../store/storyStore";
import usePreferencesStore from "../../store/usePreferencesStore";
import toast from "react-hot-toast";

function GlobalSocketHandler() {
  const socket = getSocket();
  const user = useAuthStore((state) => state.user);
  const currentSelectedChatId = useChatStore((state) => state.currentSelectedChatId);
  const incrementNotification = useChatStore((state) => state.incrementNotification);
  const fetchStories = useStoryStore((state) => state.fetchStories);
  

  const { 
    addMessageFromSocket, 
    updateMessageStatuses, 
    
    updateMessageDeletionFromSocket,
    updateMessageReactionFromSocket,
    updateMessageEditFromSocket,
    updateContactsList,
    fetchContact,
    incrementUnreadCount,  
    setUnreadCount,  
    updateChat,
  } = useApiStore();

  useSocketEvents(socket, {
    [NEW_REQUEST]: () => {
      incrementNotification();
    },

    [NEW_STORY]: () => {
      fetchStories();
    },

    [MESSAGE_REACTION]: (data) => {
      updateMessageReactionFromSocket(data);
    },

    [MESSAGE_EDITED]: (data) => {
      updateMessageEditFromSocket(data);
    },

    [NEW_NOTIFICATION]: (data) => {
      if (data?.recipient && user?._id && String(data.recipient) !== String(user._id)) {
        return;
      }
      incrementNotification();
      const prefs = usePreferencesStore.getState().preferences;
      if (
        data?.type === "new_message" &&
        data?.chatId !== currentSelectedChatId &&
        prefs?.notifications !== false
      ) {
        toast(data.message, { icon: "💬" });
      }
    },

    [ALERT]: (data) => {
      if (data?.message) {
        toast(data.message, { icon: "🔔" });
      }
    },

    [NEW_MESSAGE]: async (data) => {
      
      const isMyMessage = data.sender._id === user?._id;
      const isCurrentChat = data.chat === currentSelectedChatId;
      
      
      if (!isMyMessage) {
        try {
         await axios.put(
            `${server}/api/v1/chats/delivered/${data.chat}`,
            {},
            { withCredentials: true }
          );
        } catch (err) {
          console.error("Mark delivered error:", err);
        }
      }
      
      if (isCurrentChat) {
        addMessageFromSocket(data);
        
        if (!isMyMessage) {
          setTimeout(() => {
            axios.put(
              `${server}/api/v1/chats/read/${data.chat}`,
              {},
              { withCredentials: true }
            ).catch(err => console.error("Mark read error:", err));
          }, 1000);
        }
      } else {
        // Message for different chat - increment unread
        if (!isMyMessage) {
          incrementUnreadCount(data.chat);
        }
      }
    },

    [MESSAGE_DELIVERED]: ({ messageIds}) => {
      updateMessageStatuses(messageIds, "delivered");
    },

    [MESSAGE_READ]: ({ messageIds }) => {
      updateMessageStatuses(messageIds, "read");
    },

  [UNREAD_COUNT_UPDATED]: ({ chatId, unreadCount, increment }) => {
      console.log("🔢 UNREAD_COUNT_UPDATED:", { chatId, unreadCount, increment });
      
      if (increment) {
        incrementUnreadCount(chatId);
      } else {
        setUnreadCount(chatId, unreadCount);
      }
    },

    [REFETCH_CHATS]: () => {
      fetchContact();
    },

    [MESSAGE_DELETED]: (data) => {
      updateMessageDeletionFromSocket(data[0]);
    },

    [UPDATE_LAST_MESSAGE]: (data) => {
      updateContactsList(data);
    },

    [UPDATE_CHAT]: (data) => {
      updateChat(data);
    },
  });

  return null;
}

export default GlobalSocketHandler;