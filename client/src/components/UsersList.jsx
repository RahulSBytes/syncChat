import { Plus, Search, UserX2 } from 'lucide-react'
import Groupprof from './layout/Groupprof'

import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '../store/authStore.js'
import { useApiStore } from '../store/apiStore.js';
import { useChatStore } from '../store/chatStore.js';
import { useUIStore } from '../store/store.js';
import { useStoryStore } from '../store/storyStore.js';
import axios from 'axios';
import { server } from '../constants/config.js';
import toast from 'react-hot-toast';
import Tab from './minicomponents/Tab.jsx'
import MobileHeader from './layout/MobileHeader.jsx'



function UsersList({ onlineUsers, collapsed = false }) {

  const [search, setSearch] = useState('')
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const [selectedType, setSelectedType] = useState('all')
  const searchInputRef = useRef(null)
  const navigate = useNavigate()
  const unreadCounts = useApiStore((state) => state.unreadCounts);
  const setUnreadCounts = useApiStore((state) => state.setUnreadCounts);
  const contacts = useApiStore((state) => state.contacts)
  const fetchContact = useApiStore((state) => state.fetchContact)
  const user = useAuthStore(state => state.user)
  const currentSelectedChatId = useChatStore(state => state.currentSelectedChatId)
  const setCurrentSelectedChatId = useChatStore(state => state.setCurrentSelectedChatId)
  const setLeftSidebarCollapsed = useUIStore(state => state.setLeftSidebarCollapsed)
  const shouldFocusSearch = useUIStore(state => state.shouldFocusSearch)
  const setShouldFocusSearch = useUIStore(state => state.setShouldFocusSearch)
  const setIsAddStoryOpen = useUIStore(state => state.setIsAddStoryOpen)
  const setActiveStoryGroupIndex = useUIStore(state => state.setActiveStoryGroupIndex)
  const storyGroups = useStoryStore(state => state.storyGroups)
  const fetchStories = useStoryStore(state => state.fetchStories)

  useEffect(() => {
    if (!collapsed && shouldFocusSearch) {
      setIsSearchOpen(true);
      setTimeout(() => searchInputRef.current?.focus(), 0);
      setShouldFocusSearch(false);
    }
  }, [collapsed, shouldFocusSearch, setShouldFocusSearch]);

  useEffect(() => {
    fetchStories();
  }, [fetchStories]);



  useEffect(() => {
    (
      async function () {
        const success = await fetchContact();
        if (!success) toast.error("error fetching contact")
      }
    )()
  }, [])

  useEffect(() => {
    const fetchUnreadCounts = async () => {
      try {
        const { data } = await axios.get(
          `${server}/api/v1/chats/unread-counts`,
          { withCredentials: true }
        );

        if (data.success) {
          setUnreadCounts(data.unreadCounts, data.totalUnread);
        }
      } catch (error) {
        console.error("Error fetching unread counts:", error);
      }
    };

    fetchUnreadCounts();
  }, [setUnreadCounts]);


  function handleSearch(string) {
    setSearch(string);
  }

  const filteredContacts = contacts.filter((el) => {
    if (search.trim() === '') return true;
    if (el.groupChat) {
      return el.name?.toLowerCase().includes(search.toLowerCase());
    } else {
      const otherMember = el.members.find((member) => member._id !== user._id);
      return otherMember?.fullName?.toLowerCase().includes(search.toLowerCase());
    }
  });


  const tabs = [
    { label: "All", value: "all" },
    { label: "Group", value: "group" },
    { label: "Friends", value: "friends" },
  ]

  if (collapsed) {
    return (
      <aside className="flex flex-col items-center bg-base dark:bg-base-dark h-full w-full pt-12 pb-4 gap-4 overflow-hidden">
        <button
          type="button"
          title="Search contacts"
          aria-label="Search contacts"
          onClick={() => {
            setShouldFocusSearch(true);
            setLeftSidebarCollapsed(false);
          }}
          className="flex justify-center items-center w-9 h-9 rounded-full bg-searchbar dark:bg-searchbar-dark text-placeholder-txt hover:text-accent hover:bg-[#4b4b4b] transition cursor-pointer flex-shrink-0"
        >
          <Search size={17} strokeWidth={2.2} />
        </button>

        <div className="flex-1 w-full overflow-y-auto flex flex-col items-center gap-3 py-1 scrollbar-none">
          {contacts?.map((chat) => {
            const otherUser = !chat.groupChat
              ? chat.members?.find((el) => el._id !== user?._id)
              : null;
            const displayName = chat.groupChat ? chat.name : (otherUser?.fullName || 'Unknown User');
            const avatarUrl = chat.groupChat
              ? (chat.avatar?.url || '/image.png')
              : (otherUser?.avatar?.url || '/image.png');
            const isOnline = !chat.groupChat && otherUser?._id && onlineUsers?.includes(otherUser._id);

            return (
              <button
                key={chat._id}
                type="button"
                title={displayName}
                onClick={() => {
                  setCurrentSelectedChatId(chat._id);
                  navigate(`/chats/${chat._id}`);
                }}
                className={`relative p-0.5 rounded-full transition cursor-pointer flex-shrink-0 ${
                  currentSelectedChatId === chat._id ? 'ring-2 ring-accent' : 'hover:opacity-85'
                }`}
              >
                <img
                  src={avatarUrl}
                  alt={displayName}
                  className="h-10 w-10 rounded-full object-cover border border-zinc-600"
                />
                {isOnline && (
                  <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-[#5dbb63] ring-2 ring-base dark:ring-base-dark" />
                )}
              </button>
            );
          })}
        </div>
      </aside>
    );
  }

  return (
    <aside className="flex flex-col bg-base dark:bg-base-dark h-full w-full pt-4">

      <MobileHeader user={user} />

      {/* Stories Header + Search Toggle */}
      <div className="flex items-center justify-between px-4 pr-10 pt-1 pb-2">
        <h2 className="text-lg font-semibold text-primary dark:text-primary-dark">Stories</h2>
        <button
          type="button"
          aria-label="Toggle search"
          title="Search chats"
          onClick={() => {
            setIsSearchOpen((prev) => {
              const next = !prev;
              if (next) setTimeout(() => searchInputRef.current?.focus(), 0);
              else setSearch('');
              return next;
            });
          }}
          className="p-1.5 rounded-full hover:bg-searchbar dark:hover:bg-searchbar-dark text-primary dark:text-primary-dark transition cursor-pointer"
        >
          <Search size={18} strokeWidth={2.2} />
        </button>
      </div>

      {/* Expandable Search Bar */}
      {isSearchOpen && (
        <div className="flex justify-center px-4 pb-2">
          <div className="w-full flex bg-searchbar dark:bg-searchbar-dark rounded-full pl-4 pr-2 py-[4px] items-center">
            <input
              ref={searchInputRef}
              value={search}
              onChange={(e) => handleSearch(e.target.value)}
              type="text"
              placeholder="search contact"
              className="w-full bg-transparent outline-none text-sm pb-[2px] text-secondary dark:text-secondary-dark placeholder:text-placeholder-txt"
            />
            <span className="flex justify-center items-center p-1 rounded-full">
              <Search size={15} strokeWidth={2.2} className='text-placeholder-txt' />
            </span>
          </div>
        </div>
      )}

      {/* Horizontal Stories Strip */}
      <div className="flex items-start gap-3 px-4 py-2 overflow-x-auto scrollbar-none flex-shrink-0">
        <button
          type="button"
          onClick={() => setIsAddStoryOpen(true)}
          className="flex flex-col items-center gap-1 flex-shrink-0 cursor-pointer group"
        >
          <div className="w-12 h-12 rounded-full border-2 border-dashed border-zinc-400 dark:border-zinc-500 flex items-center justify-center text-primary dark:text-primary-dark group-hover:border-[#248F60] group-hover:text-[#248F60] transition">
            <Plus size={20} />
          </div>
          <span className="text-[11px] text-muted dark:text-muted-dark max-w-[56px] truncate">Add story</span>
        </button>

        {storyGroups.map((group, idx) => {
          const label = group.isMine
            ? 'My Story'
            : group.user?.fullName?.split(' ')[0] || group.user?.username || 'User';
          const avatarUrl = group.user?.avatar?.url;
          const initial = label.charAt(0).toUpperCase();

          return (
            <button
              key={group.user?._id || idx}
              type="button"
              onClick={() => setActiveStoryGroupIndex(idx)}
              className="flex flex-col items-center gap-1 flex-shrink-0 cursor-pointer"
            >
              <div
                className={`w-12 h-12 rounded-full p-[2px] ${
                  group.hasUnviewed || group.isMine
                    ? 'ring-2 ring-[#248F60]'
                    : 'ring-2 ring-zinc-400 dark:ring-zinc-600'
                }`}
              >
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={label}
                    className="w-full h-full rounded-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full rounded-full bg-emerald-600 text-white font-semibold flex items-center justify-center text-sm">
                    {initial}
                  </div>
                )}
              </div>
              <span className="text-[11px] text-primary dark:text-primary-dark max-w-[56px] truncate">
                {label}
              </span>
            </button>
          );
        })}
      </div>

      {/* Chats Section Header */}
      <div className="px-4 pt-3 pb-1 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-primary dark:text-primary-dark">Chats</h3>
      </div>

      <div className="flex justify-evenly pt-1">
        {tabs.map((tab) => <Tab key={tab.label} selectedType={selectedType} label={tab.label} value={tab.value} setSelectedType={setSelectedType} />)}
      </div>

      {contacts && (
        <div className="flex-1 overflow-y-auto px-0 my-3 flex flex-col gap-1 scrollbar-thin">
          {(() => {
            const list =
              selectedType === "group"
                ? filteredContacts.filter((chat) => chat.groupChat)
                : selectedType === "friends"
                  ? filteredContacts.filter((chat) => !chat.groupChat)
                  : filteredContacts;

            if (list.length === 0) {
              const emptyText =
                selectedType === "group"
                  ? "No groups yet."
                  : selectedType === "friends"
                    ? "No friends here."
                    : "It's quiet... too quiet.";

              return (
                <div className="flex flex-1 flex-col items-center justify-center gap-2 py-12 text-zinc-400 dark:text-zinc-600">
                  <UserX2 className="h-8 w-8" strokeWidth={1.5} />
                  <p className="text-sm">{emptyText}</p>
                </div>
              );
            }

            return list.map((chat) => (
              <Groupprof
                key={chat._id}
                data={chat}
                onlineUsers={selectedType !== "group" ? onlineUsers : undefined}
                unreadCount={unreadCounts[chat._id] || 0}
              />
            ));
          })()}
        </div>
      )}
    </aside>
  )
}

export default UsersList