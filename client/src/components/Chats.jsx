import { useEffect, useMemo, useRef, useState } from 'react'
import EmojiPicker from 'emoji-picker-react';
import { ArrowLeft, Bubbles, Check, Clapperboard, Dot, DotIcon, Ellipsis, FileAudio, FileAudio2, FilePlay, FileText, Image, Paperclip, Play, Send, SmilePlus, X } from 'lucide-react'
import { useChatStore } from '../store/chatStore.js';
import moment from 'moment'
import { useAuthStore } from '../store/authStore.js';
import AttachmentGrid from './minicomponents/AttachmentGrid.jsx';
import toast from 'react-hot-toast';
import TypingIndicator from './minicomponents/TypingIndicator.jsx'
import { useApiStore } from '../store/apiStore.js';
import { getSocket } from '../context/SocketContext.jsx';
import { CHAT_CLEARED, MESSAGE_DELETED, MESSAGE_DELIVERED, MESSAGE_READ, NEW_CONTACT_ADDED, NEW_MESSAGE, REFETCH_CHATS, START_TYPING, STOP_TYPING, UNREAD_COUNT_UPDATED, UPDATE_CHAT, UPDATE_LAST_MESSAGE } from '../constants/events.js';
import useSocketEvents from '../hooks/useSocketEvents.js';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { useTypingIndicator } from '../hooks/useTypingIndicator.js';
import Profile from "./layout/Profile.jsx"
import axios from 'axios';
import { server } from '../constants/config.js';
import MessageStatus from './minicomponents/MessageStatus.jsx';
import { useAutoMarkRead } from '../hooks/useAutoMarkRead.js';
import { useAutoMarkDelivered } from '../hooks/useAutoMarkDelivered.js';
import usePreferencesStore from '../store/usePreferencesStore.js';

function playTickSound() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(680, ctx.currentTime);
    gain.gain.setValueAtTime(0.05, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.04);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.04);
  } catch {
    // Ignore audio context errors if blocked
  }
}

function Chats() {
  const { onlineUsers } = useOutletContext();
  const preferences = usePreferencesStore((state) => state.preferences);

  // All state/hooks at the top (always called)
  const [sending, setSending] = useState(false);
  const [isEmojiOpen, setIsEmojiOpen] = useState(false);
  const [isAttachmentOpen, setIsAttachmentOpen] = useState(false);
  const [msg, setMsg] = useState('');
  const [selectedFiles, setSelectedFiles] = useState([]);
  const selectedFilePreviews = useMemo(
    () =>
      selectedFiles.map((file) =>
        file.type.startsWith('image/') || file.type.startsWith('video/')
          ? URL.createObjectURL(file)
          : null
      ),
    [selectedFiles]
  );

  useEffect(() => {
    return () => {
      selectedFilePreviews.forEach((url) => {
        if (url) URL.revokeObjectURL(url);
      });
    };
  }, [selectedFilePreviews]);
  const emojiButtonRef = useRef(null);
  const attachmentButtonRef = useRef(null);
  const contextMenuRef = useRef(null);
  const messagesListRef = useRef(null);
  const shouldAutoScrollRef = useRef(true);
  const [contextMenu, setContextMenu] = useState({
    visible: false,
    messageId: null,
    x: 0,
    y: 0,
    data: null
  });
  const [editingMessage, setEditingMessage] = useState({ messageId: null, text: '' });
  const [typingUsers, setTypingUsers] = useState(new Map());

  const emojiRef = useRef(null);
  const attachmentRef = useRef(null);
  const messagesEndRef = useRef(null);
  const chatContainerRef = useRef(null);

  const user = useAuthStore((state) => state.user);
  const {
    isSendingMessage,
    contacts,
    resetUnreadCount,
    updateContactUnreadCount,
    updateMessageStatuses,
    fetchMessages,
    addMessageFromSocket,
    sendMessage,
    reactToMessage,
    editMessage,
    addOptimisticMessage,
    resolveOptimisticMessage,
    removeOptimisticMessage,
    messagesRelatedToChat,
    updateMessageDeletionFromSocket,
    updateContactsList,
    fetchContact
  } = useApiStore();
  // const preferences = usePreferencesStore(state => state.preferences)
  const currentSelectedChatId = useChatStore((state) => state.currentSelectedChatId);
  const darkMode = useChatStore((state) => state.darkMode);
  // Auto-mark delivered when messages load
  useAutoMarkDelivered(currentSelectedChatId);

  // Auto-mark read when chat is visible
  useAutoMarkRead(currentSelectedChatId, true);
  const navigate = useNavigate();
  const socket = getSocket();

  const chatInfo = contacts?.find((el) => el._id == currentSelectedChatId);

  // Call hook unconditionally with safe fallbacks
  const { startTyping, stopTyping } = useTypingIndicator(
    chatInfo?._id || null,
    chatInfo?.members || []
  );

  useEffect(() => {
    setTypingUsers(new Map());
  }, [currentSelectedChatId]);

  // All useEffect hooks (always called)
  useEffect(() => {
    function handleClickOutside(e) {
      // Exclude button from "outside" check
      if (
        contextMenu.visible &&
        !e.target.closest('#custom-context-menu')
      ) {
        setContextMenu({ visible: false, messageId: null, x: 0, y: 0, data: null });
      }
      if (
        isEmojiOpen &&
        emojiRef.current &&
        !emojiRef.current.contains(e.target) &&
        emojiButtonRef.current &&
        !emojiButtonRef.current.contains(e.target) 
      ) {
        setIsEmojiOpen(false);
      }
      if (
        isAttachmentOpen &&
        attachmentRef.current &&
        !attachmentRef.current.contains(e.target) &&
        attachmentButtonRef.current &&
        !attachmentButtonRef.current.contains(e.target)
      ) {
        setIsAttachmentOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isEmojiOpen, isAttachmentOpen, contextMenu.visible]);

  useEffect(() => {
    if (!currentSelectedChatId) return;
    (async function () {
      const success = await fetchMessages(currentSelectedChatId);
      if (!success) toast.error("failed fetching messages");
    })();
  }, [currentSelectedChatId]);

  useEffect(() => {
    const container = chatContainerRef.current;
    const listEl = messagesListRef.current;
    if (!container || !listEl) return;

    const scrollToBottom = (behavior = 'smooth') => {
      container.scrollTo({
        top: container.scrollHeight,
        behavior,
      });
    };

    const observer = new ResizeObserver(() => {
      if (shouldAutoScrollRef.current) {
        scrollToBottom('smooth');
      }
    });

    const onMediaLoad = () => {
      if (shouldAutoScrollRef.current) {
        scrollToBottom('smooth');
      }
    };

    observer.observe(listEl);
    container.addEventListener('load', onMediaLoad, true);
    return () => {
      observer.disconnect();
      container.removeEventListener('load', onMediaLoad, true);
    };
  }, [currentSelectedChatId, messagesRelatedToChat.length > 0]);

  useEffect(() => {
    shouldAutoScrollRef.current = true;
    const id = requestAnimationFrame(() => {
      if (chatContainerRef.current) {
        chatContainerRef.current.scrollTo({
          top: chatContainerRef.current.scrollHeight,
          behavior: 'smooth',
        });
      }
    });
    return () => cancelAnimationFrame(id);
  }, [messagesRelatedToChat.length, typingUsers.size]);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'instant', block: 'end' });
    });
    return () => cancelAnimationFrame(id);
  }, [currentSelectedChatId]);

  useEffect(() => {
    const handleScroll = () => {
      if (contextMenu.visible) {
        setContextMenu({ visible: false, messageId: null, x: 0, y: 0, data: null });
      }
    };
    const handleWheel = (e) => {
      const c = chatContainerRef.current;
      if (!c) return;
      if (e.deltaY < 0) {
        shouldAutoScrollRef.current = false;
      } else if (c.scrollHeight - c.scrollTop - c.clientHeight < 60) {
        shouldAutoScrollRef.current = true;
      }
    };
    const el = chatContainerRef.current;
    if (el) {
      el.addEventListener("scroll", handleScroll);
      el.addEventListener("wheel", handleWheel, { passive: true });
    }
    return () => {
      if (el) {
        el.removeEventListener("scroll", handleScroll);
        el.removeEventListener("wheel", handleWheel);
      }
    };
  }, [contextMenu.visible]);



  useEffect(() => {
    if (currentSelectedChatId) {
      resetUnreadCount(currentSelectedChatId);
    }
  }, [currentSelectedChatId, resetUnreadCount]);


  useSocketEvents(socket, {
    [NEW_MESSAGE]: async (data) => {
      const isMyMessage = data.sender._id === user._id;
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

      try {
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
        }
      } catch (error) {
        console.log("error socket handler ", error)
      }

    },

    [MESSAGE_DELIVERED]: ({ messageIds }) => {
      updateMessageStatuses(messageIds, "delivered");
    },

    [MESSAGE_READ]: ({ messageIds }) => {
      updateMessageStatuses(messageIds, "read");
    },

    [UNREAD_COUNT_UPDATED]: ({ chatId, unreadCount }) => {
      updateContactUnreadCount(chatId, unreadCount);
    },
    [REFETCH_CHATS]: () => {
      console.log("refreshing chat")

      fetchContact();
    },
    [MESSAGE_DELETED]: (data) => {
      updateMessageDeletionFromSocket(data[0]);
    },
    [UPDATE_LAST_MESSAGE]: (data) => updateContactsList(data),
    [START_TYPING]: ({ chatId: typingChatId, userId, username }) => {
      if (typingChatId === currentSelectedChatId && userId !== user._id) {
        setTypingUsers(prev => new Map(prev).set(userId, username));
      }
    },
    [NEW_MESSAGE]: (data) => {
      if (data?.chat === currentSelectedChatId && data?.sender?._id) {
        setTypingUsers(prev => {
          if (!prev.has(data.sender._id)) return prev;
          const m = new Map(prev);
          m.delete(data.sender._id);
          return m;
        });
      }
    },
    [CHAT_CLEARED]: async ({ chatId }) => {
      if (chatId == currentSelectedChatId) {
        await fetchMessages(chatId); // learnnnnnnnnning *_*
      }
    },
    [STOP_TYPING]: ({ chatId: typingChatId, userId }) => {
      if (typingChatId === currentSelectedChatId) {
        setTypingUsers(prev => {
          const m = new Map(prev);
          m.delete(userId);
          return m;
        });
      }
    },

  });




  // Render loading state in JSX, not early return
  if (!chatInfo || !user) {
    return <div>Loading...</div>;
  }

  let { _id: otherUserId, fullName, avatar } = chatInfo.members.find((el) => el._id != user._id) || {};
  if (chatInfo.groupChat) fullName = chatInfo.name;


  // let isDeleteForEveryone = false;
  async function handleDeleteMessage(messageId, messageInfo, isDeleteForEveryone) {
    const endpoint = isDeleteForEveryone
      ? `${server}/api/v1/chats/${messageId}/delete-for-everyone`
      : `${server}/api/v1/chats/${messageId}/delete-for-me`;
    const { data } = await axios.delete(endpoint, { data: { messageInfo, chatId: currentSelectedChatId }, withCredentials: true })
    data.success ? toast.success("message deleted successfully") : toast.error("error deleting message");
  }


  async function handleSendMsg() {
    const { text, attachment } = { text: msg, attachment: selectedFiles };
    if (!text.trim() && (!attachment || attachment.length === 0)) {
      toast.error("Something is missing");
      return;
    }

    stopTyping();
    setMsg('');
    setSelectedFiles([]);

    const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const localUrls = [];
    const optimisticAttachments = (attachment || []).map((file, idx) => {
      const url = URL.createObjectURL(file);
      localUrls.push(url);
      const fileType = file.type.startsWith('image/')
        ? 'image'
        : file.type.startsWith('video/')
        ? 'video'
        : file.type.startsWith('audio/')
        ? 'audio'
        : 'raw';
      return {
        public_id: `${tempId}-${idx}`,
        url,
        fileType,
        fileSize: file.size,
        filename: file.name,
        deletedFor: [],
        deletedForEveryone: false,
      };
    });

    shouldAutoScrollRef.current = true;
    addOptimisticMessage({
      _id: tempId,
      chat: currentSelectedChatId,
      sender: {
        _id: user._id,
        username: user.username,
        fullName: user.fullName,
        avatar: user.avatar,
      },
      text: text.trim(),
      attachments: optimisticAttachments,
      createdAt: new Date().toISOString(),
      status: 'sent',
      reactions: [],
      isOptimistic: true,
      isUploading: optimisticAttachments.length > 0,
    });

    if (preferences?.tickSound !== false) {
      playTickSound();
    }

    requestAnimationFrame(() => {
      if (chatContainerRef.current) {
        chatContainerRef.current.scrollTo({
          top: chatContainerRef.current.scrollHeight,
          behavior: 'smooth',
        });
      }
    });

    const formData = new FormData();
    formData.append('text', text);
    if (attachment && attachment.length > 0) {
      attachment.forEach((file) => formData.append("files", file));
    }

    const result = await sendMessage(formData, currentSelectedChatId);
    localUrls.forEach((u) => URL.revokeObjectURL(u));

    if (!result) {
      removeOptimisticMessage(tempId);
      toast.error("error sending message");
    } else if (typeof result === 'object' && result._id) {
      resolveOptimisticMessage(tempId, result);
    }
  }

  const removeSelectedFile = (index) => {
    setSelectedFiles(prev => prev.filter((_, i) => i !== index));
  };
  const clearAllFiles = () => setSelectedFiles([]);

  const autoResize = (e) => {
    e.target.style.height = 'auto';
    e.target.style.height = Math.min(e.target.scrollHeight, 90) + 'px';
  };


  const handleFileSelect = (acceptedTypes) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = acceptedTypes;
    input.multiple = true;
    input.onchange = (e) => {
      const newFiles = Array.from(e.target.files);
      if (newFiles.length > 0) {
        setSelectedFiles(currentFiles => {
          const emptySpace = 6 - currentFiles.length;
          if (emptySpace <= 0 || newFiles.length > emptySpace) {
            toast.error("only 6 files can be sent at a time.")
            return currentFiles;
          }
          const updatedFiles = [...currentFiles, ...newFiles.slice(0, emptySpace)];
          return updatedFiles;
        });
      }
    };
    input.onclick = setIsAttachmentOpen((prev) => !prev);
    input.click();
  };

  const handleInputChange = (e) => {
    const value = e.target.value;
    setMsg(value);
    value.length > 0 ? startTyping() : stopTyping();
  }

  useEffect(() => {
    if (!contextMenu.visible || !contextMenuRef.current) return;
    const el = contextMenuRef.current;

    const adjustPosition = () => {
      const rect = el.getBoundingClientRect();
      const maxX = Math.max(12, window.innerWidth - rect.width - 12);
      const maxY = Math.max(12, window.innerHeight - rect.height - 12);
      const clampedX = Math.max(12, Math.min(contextMenu.x, maxX));
      const clampedY = Math.max(12, Math.min(contextMenu.y, maxY));
      if (clampedX !== contextMenu.x || clampedY !== contextMenu.y) {
        setContextMenu((prev) => ({ ...prev, x: clampedX, y: clampedY }));
      }
    };

    adjustPosition();
    const observer = new ResizeObserver(adjustPosition);
    observer.observe(el);
    return () => observer.disconnect();
  }, [contextMenu.visible, contextMenu.x, contextMenu.y]);

  const handleContextMenu = (messageId, data, e) => {
    e.preventDefault();
    const menuWidth = Math.min(280, window.innerWidth - 24);
    const menuHeight = 190;

    const { innerWidth, innerHeight } = window;
    const x = Math.max(12, Math.min(e.clientX, innerWidth - menuWidth - 12));
    const y = Math.max(12, Math.min(e.clientY, innerHeight - menuHeight - 12));

    setContextMenu({ visible: true, messageId, x, y, data });
  };

  function onEmojiSelect({ emoji }) {

    console.log("emoji :: ",emoji)
    setMsg(prev => prev + emoji)
  }

  const haveYouBlocked = !chatInfo.isBlocked

  // const BubbleShape = preferences?.messageBubbleStyle === "rounded" ? "rounded-full" : preferences?.messageBubbleStyle === "minimal" ? "rounded-t-md rounded-br-md" : "rounded-sm"



  return (
    <div className="flex-1 min-w-0 h-full flex flex-col relative ">
      <div className='sticky bg-surface dark:bg-surface-dark top-0 z-10 flex justify-between items-center p-3 border-b border-placeholder-txt/30'>
        <div className='flex items-center w-full '>
          <button onClick={() => navigate('/')} className="mr-2 text-white hover:bg-gray-700 rounded md:hidden">
            <ArrowLeft className="w-5 h-5" />
          </button>

          <img src={chatInfo.groupChat ? chatInfo.avatar.url || '../../public/image.png' : avatar.url || '../../public/unknown.jpg'} className='h-10 w-10 rounded-full mr-2 ' />
          <div className='flex flex-col'>
            <span className='font-semibold text-lg text-primary dark:text-primary-dark'>{chatInfo.name || fullName}</span>
            {chatInfo.groupChat ? (
              <span className='text-xs font-medium text-muted dark:text-muted-dark'>
                {chatInfo.members.length} members
              </span>
            )
              :
              <span className='text-xs font-medium text-accent'>
                {!haveYouBlocked ? "Blocked" : onlineUsers.includes(otherUserId) ? "Online" : "Offline"}
              </span>
            }
          </div>
        </div>


        {/* sidebarrr */}

        <div className="drawer drawer-end lg:hidden w-min mr-10">
          <input id="my-drawer-5" type="checkbox" className="drawer-toggle" />
          <div className="drawer-content">
            <label htmlFor="my-drawer-5" className="drawer-button"><Ellipsis /></label>
          </div>
          <div className="drawer-side z-40">
            <label htmlFor="my-drawer-5" aria-label="close sidebar" className="drawer-overlay"></label>
            <div className="bg-base dark:bg-base-dark min-h-full h-full w-80 flex flex-col">
              <div className="flex justify-end px-4 pt-4">
                <label htmlFor="my-drawer-5" className="drawer-button cursor-pointer text-primary dark:text-primary-dark">
                  <X size={20} />
                </label>
              </div>
              <Profile />
            </div>
          </div>
        </div>


      </div>



      {/* MESSAGES SECTION */}
      <div ref={chatContainerRef} className='overflow-y-auto bg-surface dark:bg-surface-dark scrollbar-thin scrollbar-thumb-zinc-300 dark:scrollbar-thumb-zinc-700 scrollbar-track-transparent px-6 py-4 flex-1 min-h-0 flex flex-col'>

        {messagesRelatedToChat.length > 0 ? (
          <div ref={messagesListRef} className="flex flex-col gap-2">
            {messagesRelatedToChat.map((msg, index) => {
              const { _id, sender, attachments = [], text = '', textDeletedFor = [], textDeletedForEveryone = false, createdAt, status = '', reactions = [], isEdited = false, storyReply = null } = msg;

              if (textDeletedFor.includes(user._id) && attachments.every((el) => el.deletedFor.includes(user._id))) return null;

              const msgDate = moment(createdAt).format('DD-MM-YYYY');
              const prevMsgDate = index > 0 ? moment(messagesRelatedToChat[index - 1].createdAt).format('DD-MM-YYYY') : null;
              const isDateTransition = msgDate !== prevMsgDate;

              return (
                <div key={_id} className="animate-message-in">
                  {isDateTransition && (
                    <div className="text-center text-xs my-2 text-zinc-400">
                      {moment(createdAt).calendar(null, {
                        sameDay: '[Today]',
                        lastDay: '[Yesterday]',
                        lastWeek: 'dddd, MMM D',
                        sameElse: 'MMMM D, YYYY'
                      })}
                    </div>
                  )}

                  <div className={`chat ${sender._id === user._id ? 'chat-end' : 'chat-start'}`}>

                    <div className={`w-full rounded-t-lg flex gap-1 flex-col min-w-0 ${sender._id === user._id ? 'items-end' : 'items-start'}`}>

                      {attachments.length > 0 && (
                        <div className="relative flex justify-end max-w-[60%]">
                          <AttachmentGrid attachments={attachments} handleContextMenu={handleContextMenu} userId={user._id} _id={_id} />
                          {msg.isUploading && (
                            <div className="absolute inset-0 bg-black/45 rounded-lg flex flex-col items-center justify-center gap-1.5 backdrop-blur-[1px]">
                              <span className="loading loading-spinner loading-md text-white"></span>
                              <span className="text-[11px] font-medium text-white">Sending...</span>
                            </div>
                          )}
                        </div>
                      )}
                      {(text.length > 0 || textDeletedForEveryone) && (
                        <div className="max-w-[70%]">
                          {textDeletedForEveryone ? (
                            <span className="text-xs italic text-zinc-500 bg-[#2d2d2d] py-1 px-2 rounded">this message was deleted</span>
                          ) : editingMessage.messageId === _id ? (
                            <form
                              onSubmit={async (e) => {
                                e.preventDefault();
                                if (!editingMessage.text.trim()) return toast.error("Message cannot be empty");
                                const res = await editMessage(_id, editingMessage.text);
                                if (!res.success) return toast.error(res.message || "Failed to edit message");
                                setEditingMessage({ messageId: null, text: '' });
                                toast.success("Message edited");
                              }}
                              className="flex items-center gap-1.5 bg-surface dark:bg-zinc-800 border border-[#248F60] rounded-lg px-2.5 py-1.5"
                            >
                              <input
                                type="text"
                                autoFocus
                                value={editingMessage.text}
                                onChange={(e) => setEditingMessage((prev) => ({ ...prev, text: e.target.value }))}
                                onKeyDown={(e) => {
                                  if (e.key === 'Escape') setEditingMessage({ messageId: null, text: '' });
                                }}
                                className="bg-transparent text-sm text-primary dark:text-white outline-none min-w-[160px]"
                              />
                              <button type="submit" className="text-xs px-2 py-0.5 rounded bg-[#248F60] text-white cursor-pointer">Save</button>
                              <button
                                type="button"
                                onClick={() => setEditingMessage({ messageId: null, text: '' })}
                                className="text-xs px-1.5 py-0.5 rounded bg-zinc-500/30 text-secondary dark:text-zinc-300 cursor-pointer"
                              >
                                Cancel
                              </button>
                            </form>
                          ) : (
                            <div
                              onContextMenu={(e) => handleContextMenu(_id, { type: 'text', text }, e)}
                              className={`whitespace-pre-wrap text-message-text break-words py-[6px] px-3 font-sans ${
                                preferences?.appearance?.fontSize === 'small'
                                  ? 'text-xs'
                                  : preferences?.appearance?.fontSize === 'large'
                                  ? 'text-base'
                                  : 'text-sm'
                              } ${
                                preferences?.messageBubbleStyle === 'sharp'
                                  ? 'rounded-none'
                                  : preferences?.messageBubbleStyle === 'minimal'
                                  ? 'rounded-2xl border border-zinc-600/30'
                                  : 'rounded-lg'
                              } ${sender._id === user._id
                                ? ' bg-message-sent-bg '
                                : 'bg-me bg-message-received-bg'
                                }`}
                            >
                              {storyReply && (
                                <div className="flex items-center justify-between gap-2.5 mb-1.5 p-2 rounded-md bg-black/20 border-l-2 border-[#248F60]">
                                  <div className="min-w-0 flex-1">
                                    <span className="block text-[10px] font-semibold text-[#5dbb63]">
                                      Story
                                    </span>
                                    <p className="text-xs text-white/80 truncate">
                                      {storyReply.text || (storyReply.mediaType === 'video' ? 'Video story' : 'Photo story')}
                                    </p>
                                  </div>
                                  {storyReply.mediaUrl ? (
                                    storyReply.mediaType === 'video' ? (
                                      <video
                                        src={storyReply.mediaUrl}
                                        className="w-10 h-10 rounded object-cover flex-shrink-0"
                                      />
                                    ) : (
                                      <img
                                        src={storyReply.mediaUrl}
                                        alt="Story preview"
                                        className="w-10 h-10 rounded object-cover flex-shrink-0"
                                      />
                                    )
                                  ) : (
                                    <div
                                      style={{ backgroundColor: storyReply.bgColor || '#248f60' }}
                                      className="w-10 h-10 rounded flex items-center justify-center text-[9px] text-white font-medium p-1 overflow-hidden flex-shrink-0 text-center leading-tight"
                                    >
                                      {storyReply.text?.slice(0, 12) || 'Story'}
                                    </div>
                                  )}
                                </div>
                              )}
                              <span>{text}</span>
                            </div>
                          )}
                        </div>
                      )}
                      {reactions.length > 0 && !textDeletedForEveryone && (
                        <div className="flex flex-wrap gap-1 mt-0.5">
                          {Object.entries(
                            reactions.reduce((acc, r) => {
                              if (!acc[r.emoji]) acc[r.emoji] = [];
                              acc[r.emoji].push(r.userId);
                              return acc;
                            }, {})
                          ).map(([emoji, userIds]) => {
                            const reactedByMe = userIds.some((id) => String(id) === String(user._id));
                            return (
                              <button
                                key={emoji}
                                type="button"
                                onClick={() => reactToMessage(_id, emoji)}
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs border transition cursor-pointer ${
                                  reactedByMe
                                    ? 'bg-[#248F60]/20 border-[#248F60] text-primary dark:text-white'
                                    : 'bg-surface dark:bg-zinc-800 border-zinc-300 dark:border-zinc-700 text-secondary dark:text-zinc-300'
                                }`}
                              >
                                <span>{emoji}</span>
                                <span>{userIds.length}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      <span className="text-[10px] text-zinc-400 flex items-center gap-1">
                        {isEdited && !textDeletedForEveryone && (
                          <span className="italic text-zinc-400">edited ·</span>
                        )}
                        {moment(createdAt).format(preferences?.timeFormat === '24h' ? 'HH:mm' : 'hh:mm a')}

                        {sender._id === user._id && <> <DotIcon size={12} absoluteStrokeWidth /> <MessageStatus status={status} /> </>} </span>

                      {contextMenu.visible && contextMenu.messageId === _id && (
                        <div
                          ref={contextMenuRef}
                          id="custom-context-menu"
                          onMouseDown={(e) => e.stopPropagation()}
                          onClick={(e) => e.stopPropagation()}
                          className="fixed z-50 w-max max-w-[calc(100vw-24px)] max-h-[calc(100vh-24px)] overflow-y-auto bg-surface dark:bg-[#2a2a2a] text-primary dark:text-white border border-zinc-200 dark:border-zinc-700 rounded-xl shadow-xl"
                          style={{ top: contextMenu.y, left: contextMenu.x }}
                        >
                          <div className="border-b border-zinc-200 dark:border-zinc-700 p-1 [&_.EmojiPickerReact]:!w-full [&_.epr-reactions]:!w-full [&_.epr-reactions]:!justify-between">
                            <EmojiPicker
                              reactionsDefaultOpen={true}
                              reactions={['1f44d', '2764-fe0f', '1f602', '1f62e', '1f622', '1f64f']}
                              height={260}
                              previewConfig={{ showPreview: false }}
                              style={{ '--epr-emoji-size': '20px', '--epr-reaction-emoji-size': '20px' }}
                              theme={darkMode ? "dark" : "light"}
                              onReactionClick={async (emojiData) => {
                                await reactToMessage(contextMenu.messageId, emojiData.emoji);
                                setContextMenu({ visible: false, messageId: null, x: 0, y: 0, data: null });
                              }}
                              onEmojiClick={async (emojiData) => {
                                await reactToMessage(contextMenu.messageId, emojiData.emoji);
                                setContextMenu({ visible: false, messageId: null, x: 0, y: 0, data: null });
                              }}
                            />
                          </div>
                          <div className="flex flex-col text-sm">
                            {sender._id === user._id &&
                              !textDeletedForEveryone &&
                              text.length > 0 &&
                              Date.now() - new Date(createdAt).getTime() <= 10 * 60 * 1000 && (
                                <button
                                  className="px-4 py-2 hover:bg-[#689969] text-left cursor-pointer"
                                  onClick={() => {
                                    setEditingMessage({ messageId: _id, text });
                                    setContextMenu({ visible: false, messageId: null, x: 0, y: 0, data: null });
                                  }}
                                >
                                  Edit
                                </button>
                              )}
                            <button className="px-4 py-2 hover:bg-[#689969] text-left cursor-pointer"
                              onClick={() => {
                                handleDeleteMessage(contextMenu.messageId, contextMenu.data, false);
                                setContextMenu({ visible: false, messageId: null, x: 0, y: 0, data: null });
                              }}>
                              Delete for me
                            </button>
                            {haveYouBlocked && sender._id === user._id && (
                              <button className="px-4 py-2 hover:bg-[#689969] text-left"
                                onClick={() => {
                                  handleDeleteMessage(contextMenu.messageId, contextMenu.data, true);
                                  setContextMenu({ visible: false, messageId: null, x: 0, y: 0, data: null });
                                }}>
                                Delete for everyone
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
            <div ref={messagesEndRef} />
          </div>

        ) : (
          <div className="flex items-center justify-center flex-1">
            <p className="text-gray-500">No messages yet</p>
          </div>
        )}

        {typingUsers.size > 0 && (
          <div className="relative left-4 bottom-3 flex items-center gap-1 w-full text-[#919191] text-xs">
            <span className='m-0 p-0'>
              {chatInfo?.groupChat
                ? `${Array.from(typingUsers.values()).join(', ')} typing`
                : 'Typing'}
            </span>
            <TypingIndicator />
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* INPUT SECTION */}
      {haveYouBlocked && <div className='sticky bottom-0 bg-surface dark:bg-surface-dark pt-2 pb-4 px-3 w-full border-t border-placeholder-txt'>
        {isEmojiOpen && (
          <div ref={emojiRef} className="absolute bottom-full left-0 w-full z-20">
            <EmojiPicker theme={darkMode ? "dark" : "light"} onEmojiClick={onEmojiSelect} height={200} width='100%'
              previewConfig={{ showPreview: false }} searchDisabled={true} skinTonesDisabled={true} />
          </div>
        )}
        <form className='flex items-center relative'>
          <div ref={attachmentButtonRef} className='p-2 rounded-full hover:bg-zinc-200 dark:hover:bg-zinc-700 cursor-pointer relative transition-colors'>
            <div
              ref={attachmentRef}
              className={`absolute flex flex-col items-start bottom-12 left-0 bg-surface dark:bg-[#2a2a2a] border border-zinc-200 dark:border-zinc-700 p-2 gap-1.5 rounded-xl shadow-xl z-20 w-max origin-bottom-left transition-all duration-150 ease-out ${
                isAttachmentOpen
                  ? 'opacity-100 scale-100 translate-y-0 pointer-events-auto'
                  : 'opacity-0 scale-95 translate-y-2 pointer-events-none'
              }`}
            >
              {[
                { label: 'Images', accept: 'image/*', Icon: Image },
                { label: 'Videos', accept: 'video/*', Icon: FilePlay },
                { label: 'Audio', accept: 'audio/*', Icon: FileAudio2 },
                { label: 'Documents', accept: '*/*', Icon: FileText },
              ].map(({ label, accept, Icon }) => (
                <span
                  key={label}
                  onClick={() => handleFileSelect(accept)}
                  className='text-primary dark:text-primary-dark bg-searchbar dark:bg-[#353535] hover:bg-zinc-200 dark:hover:bg-[#444] justify-start px-3 py-2 flex text-sm gap-2.5 items-center w-full rounded-lg cursor-pointer transition-all duration-150 hover:translate-x-1 hover:scale-[1.02] active:scale-[0.98]'
                >
                  <Icon size={15} className='text-accent' />
                  {label}
                </span>
              ))}
            </div>
            <Paperclip onClick={() => setIsAttachmentOpen(prev => !prev)} size={18} className='text-muted dark:text-muted-dark' />
          </div>
          <span
            ref={emojiButtonRef}
            onClick={() => setIsEmojiOpen((prev) => !prev)}
            className="p-2 rounded-full hover:bg-zinc-300 hover:dark:bg-zinc-600 mr-2 cursor-pointer"
          >
            <SmilePlus size={18} className='text-muted dark:text-muted-dark' />
          </span>
          <div className='flex items-center flex-1 flex-col'>
            {selectedFiles.length > 0 && (
              <div className='w-full mb-2 p-2.5 bg-searchbar dark:bg-[#2a2a2a] border border-zinc-200 dark:border-zinc-700/80 rounded-xl shadow-sm animate-message-in'>
                <div className='flex items-center justify-between mb-2'>
                  {selectedFiles.length < 6 && (
                    <div><span className='text-xs font-medium text-muted dark:text-muted-dark'>You can add {6 - selectedFiles.length} more</span></div>
                  )}
                  <button type="button" onClick={clearAllFiles}
                    className='text-xs text-red-500 dark:text-red-400 hover:bg-red-500/10 px-2 py-0.5 rounded-md transition cursor-pointer'>
                    Clear all
                  </button>
                </div>
                <div className='flex flex-col gap-1.5 max-h-32 overflow-y-auto scrollbar-thin'>

                  {selectedFiles.map((file, index) => (
                    <div key={`${file.name}-${index}`} className='flex items-center justify-between bg-surface dark:bg-[#353535] border border-zinc-200/70 dark:border-zinc-700/60 px-2.5 py-1.5 rounded-lg transition-all duration-150'>
                      <div className='flex items-center flex-1 min-w-0'>
                        <span className='mr-2.5 flex-shrink-0'>
                          {file.type.startsWith('image/') && selectedFilePreviews[index] ? (
                            <img
                              src={selectedFilePreviews[index]}
                              alt={file.name}
                              className="w-10 h-10 rounded-md object-cover border border-zinc-300 dark:border-zinc-600"
                            />
                          ) : file.type.startsWith('video/') && selectedFilePreviews[index] ? (
                            <div className="relative w-10 h-10 rounded-md overflow-hidden border border-zinc-300 dark:border-zinc-600 bg-black">
                              <video
                                src={selectedFilePreviews[index]}
                                muted
                                preload="metadata"
                                className="w-full h-full object-cover"
                              />
                              <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                                <Play size={14} className="text-white" />
                              </div>
                            </div>
                          ) : file.type.startsWith('audio/') ? <FileAudio size={16} className='text-accent' /> : <FileText size={16} className='text-accent' />}
                        </span>
                        <div className='flex flex-col flex-1 min-w-0'>
                          <span className='text-xs text-primary dark:text-primary-dark font-medium truncate'>{file.name}</span>
                          <span className='text-[10px] text-muted dark:text-muted-dark'>{(file.size / 1024 / 1024).toFixed(2)} MB</span>
                        </div>
                      </div>
                      <button type="button" onClick={() => removeSelectedFile(index)}
                        className='ml-2 p-1 hover:bg-zinc-200 dark:hover:bg-zinc-600 rounded-full text-red-500 dark:text-red-400 transition cursor-pointer'>
                        <X size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div className='flex items-center w-full'>
              <textarea onInput={autoResize} value={msg} onChange={handleInputChange}
                className="w-full resize-none rounded-3xl px-4 outline-none min-h-[35px] max-h-[112px] py-2 overflow-y-auto bg-searchbar dark:bg-searchbar-dark text-primary dark:text-primary-dark transition-all duration-150"
                placeholder={selectedFiles.length > 0 ? `Send ${selectedFiles.length} file${selectedFiles.length !== 1 ? 's' : ''} with message...` : "Type a message..."} rows={1} />
              <button disabled={!msg.trim() && selectedFiles.length === 0} type="button" onClick={handleSendMsg}
                className={`p-2 rounded-full ml-1 transition-all duration-150 ${
                  (!msg.trim() && selectedFiles.length === 0)
                    ? 'opacity-60 cursor-default'
                    : 'hover:bg-zinc-200 dark:hover:bg-zinc-700 hover:scale-110 active:scale-95 cursor-pointer'
                }`}>
                <Send size={20} className="transition-transform duration-150" color={(!msg.trim() && selectedFiles.length === 0) ? '#666' : '#248f60'} />
              </button>
            </div>
          </div>
        </form>
      </div>}
    </div>
  )
}

export default Chats