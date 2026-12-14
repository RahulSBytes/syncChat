import { create } from "zustand";
import axios from "axios";
import { server } from "../constants/config.js";
import { apiRequest } from "../helpers/helpers.js";
import { persist } from "zustand/middleware";

export const useApiStore = create(
  persist((set, get) => ({
    messagesRelatedToChat: [],

    fetchMessages: async (currentSelectedChatId) => {
      const [data, error] = await apiRequest(
        axios.get(`${server}/api/v1/chats/getmsgs/${currentSelectedChatId}`, {
          withCredentials: true,
        })
      );
      if (error) return false;
      set({ messagesRelatedToChat: data.chat });
      return true;
    },

    updateMessageDeletionFromSocket: (data) => {
      set((state) => ({
        messagesRelatedToChat: state.messagesRelatedToChat.map((msg) => {
          return msg._id === data._id ? data : msg;
        }),
      }));
    },

    updateMessageReactionFromSocket: ({ messageId, reactions }) => {
      set((state) => ({
        messagesRelatedToChat: state.messagesRelatedToChat.map((msg) =>
          msg._id === messageId ? { ...msg, reactions } : msg
        ),
      }));
    },

    reactToMessage: async (messageId, emoji) => {
      const [data, error] = await apiRequest(
        axios.post(
          `${server}/api/v1/chats/${messageId}/react`,
          { emoji },
          { withCredentials: true }
        )
      );
      if (error || !data?.success) return false;
      get().updateMessageReactionFromSocket({
        messageId,
        reactions: data.reactions,
      });
      return true;
    },

    updateMessageEditFromSocket: ({ messageId, text, isEdited, editedAt }) => {
      set((state) => ({
        messagesRelatedToChat: state.messagesRelatedToChat.map((msg) =>
          msg._id === messageId ? { ...msg, text, isEdited, editedAt } : msg
        ),
      }));
    },

    editMessage: async (messageId, text) => {
      const [data, error] = await apiRequest(
        axios.patch(
          `${server}/api/v1/chats/${messageId}/edit`,
          { text },
          { withCredentials: true }
        )
      );
      if (error || !data?.success) return { success: false, message: error };
      get().updateMessageEditFromSocket({
        messageId,
        text: data.text,
        isEdited: data.isEdited,
        editedAt: data.editedAt,
      });
      return { success: true };
    },

    addMessageFromSocket: (newMessage) => {
      const { messagesRelatedToChat } = get();
      if (messagesRelatedToChat.some((m) => m._id === newMessage._id)) return;
      const optimisticIdx = messagesRelatedToChat.findIndex(
        (m) =>
          m.isOptimistic &&
          String(m.sender?._id) === String(newMessage.sender?._id) &&
          (m.text || "") === (newMessage.text || "") &&
          (m.attachments?.length || 0) === (newMessage.attachments?.length || 0)
      );
      if (optimisticIdx !== -1) {
        const updated = [...messagesRelatedToChat];
        updated[optimisticIdx] = newMessage;
        set({ messagesRelatedToChat: updated });
        return;
      }
      set({ messagesRelatedToChat: [...messagesRelatedToChat, newMessage] });
    },

    addOptimisticMessage: (tempMsg) => {
      set((state) => ({
        messagesRelatedToChat: [...state.messagesRelatedToChat, tempMsg],
      }));
    },

    resolveOptimisticMessage: (tempId, realMsg) => {
      set((state) => {
        const alreadyHasReal =
          realMsg?._id &&
          state.messagesRelatedToChat.some((m) => m._id === realMsg._id);
        if (alreadyHasReal) {
          return {
            messagesRelatedToChat: state.messagesRelatedToChat.filter(
              (m) => m._id !== tempId
            ),
          };
        }
        return {
          messagesRelatedToChat: state.messagesRelatedToChat.map((m) =>
            m._id === tempId ? realMsg : m
          ),
        };
      });
    },

    removeOptimisticMessage: (tempId) => {
      set((state) => ({
        messagesRelatedToChat: state.messagesRelatedToChat.filter(
          (m) => m._id !== tempId
        ),
      }));
    },

    contacts: [],

    // ######## count related methods

    unreadCounts: {},
    totalUnread: 0,

    setUnreadCounts: (unreadCounts, totalUnread) => {
      set({ unreadCounts, totalUnread });
    },

    setUnreadCount: (chatId, count) => {
      set((state) => {
        const newCounts = { ...state.unreadCounts, [chatId]: count };
        const total = Object.values(newCounts).reduce((sum, c) => sum + c, 0);

        return {
          unreadCounts: newCounts,
          totalUnread: total,
        };
      });
    },

    incrementUnreadCount: (chatId) => {
      set((state) => {
        const currentCount = state.unreadCounts[chatId] || 0;
        const newCount = currentCount + 1;

        return {
          unreadCounts: {
            ...state.unreadCounts,
            [chatId]: newCount,
          },
          totalUnread: state.totalUnread + 1,
        };
      });
    },

    resetUnreadCount: (chatId) => {
      set((state) => {
        const oldCount = state.unreadCounts[chatId] || 0;

        return {
          unreadCounts: {
            ...state.unreadCounts,
            [chatId]: 0,
          },
          totalUnread: Math.max(0, state.totalUnread - oldCount),
        };
      });
    },

    // ######## count related methods

    fetchContact: async () => {

      const [data, error] = await apiRequest(
        axios.get(`${server}/api/v1/chats`, { withCredentials: true })
      );
      if (error) return false;
      set({ contacts: data.chats });
      return true;
    },

    updateContactsList: (data) => {
      set((state) => ({
        contacts: state.contacts.map((contact) =>
          data.chatId == contact._id
            ? { ...contact, lastMessage: data.lastMessageObj }
            : contact
        ),
      }));
    },

    newContactAdded: (data) => {
      set((state) => ({
        contacts: state.contacts.push(data),
      }));
    },

    updateChat: (updatedChat) => {
      set((state) => ({
        contacts: state.contacts.map((chat) =>
          chat._id === updatedChat._id ? { ...chat, ...updatedChat } : chat
        ),
      }));
    },

    updateContactUnreadCount: (chatId, unreadCount) => {
      set((state) => ({
        contacts: state.contacts.map((contact) =>
          contact._id === chatId ? { ...contact, unreadCount } : contact
        ),
      }));
    },

    updateMessageStatuses: (messageIds, status) => {
      set((state) => ({
        messagesRelatedToChat: state.messagesRelatedToChat.map((msg) =>
          messageIds.includes(msg._id) ? { ...msg, status } : msg
        ),
      }));
    },

    removeMemberFromGroup: async (chatId, memberId) => {
      const [_, error] = await apiRequest(
        axios.patch(
          `${server}/api/v1/chats/removemember`,
          { chatId, memberId },
          { withCredentials: true }
        )
      );

      return error ? false : true;
    },

    addMemberInGroup: async (chatId, username) => {
      const [_, error] = await apiRequest(
        axios.patch(
          `${server}/api/v1/chats/addmember`,
          { chatId, username },
          { withCredentials: true }
        )
      );
      return error ? false : true;
    },

    sendMessage: async (formData, currentSelectedChatId) => {
      const [data, error] = await apiRequest(
        axios.post(
          `${server}/api/v1/chats/sendMessage/${currentSelectedChatId}`,
          formData,
          { withCredentials: true }
        )
      );

      return error ? false : data?.message || true;
    },

    createGroup: async (formData) => {
      const [data, error] = await apiRequest(
        axios.post(`${server}/api/v1/chats`, formData, {
          withCredentials: true,
        })
      );
      return error ? false : data;
    },

    handleInvite: async (userId) => {
      const [_, error] = await apiRequest(
        axios.post(
          `${server}/api/v1/users/sendfriendrequest?q=${userId}`,
          {},
          { withCredentials: true }
        )
      );
      return error ? false : true;
    },

    fetchUsersEligibleForInvitation: async (searchQuery) => {
      const controller = new AbortController();

      const [data, error] = await apiRequest(
        axios.get(`${server}/api/v1/chats/findUser`, {
          params: { q: searchQuery.trim() },
          withCredentials: true,
          signal: controller.signal,
        })
      );

      return error ? [] : data;
    },

    fetchNotifications: async () => {
      const [data, error] = await apiRequest(
        axios.get(`${server}/api/v1/users/notifications`, {
          withCredentials: true,
        })
      );
      if (error || !data) return { requests: [], activities: [], unreadCount: 0 };
      return {
        requests: data.data || [],
        activities: data.activities || [],
        unreadCount: data.unreadCount ?? (data.data?.length || 0),
      };
    },

    markNotificationsRead: async () => {
      const [_, error] = await apiRequest(
        axios.patch(`${server}/api/v1/users/notifications/read`, {}, { withCredentials: true })
      );
      return !error;
    },

    clearNotifications: async () => {
      const [_, error] = await apiRequest(
        axios.delete(`${server}/api/v1/users/notifications/clear`, { withCredentials: true })
      );
      return !error;
    },

    handleFriendRequest: async (requestId, accept) => {
      const [_, error] = await apiRequest(
        axios.post(
          `${server}/api/v1/users/respondfriendrequest`,
          { requestId, accept },
          { withCredentials: true }
        )
      );
      return error ? false : true;
    },

    leaveGroup: async (chatId, newCreatorId = null) => {
      const [_, error] = await apiRequest(
        axios.patch(
          `${server}/api/v1/chats/leavegroup`,
          { chatId, newCreatorId },
          { withCredentials: true }
        )
      );

      return error ? false : true;
    },
  }))
);
