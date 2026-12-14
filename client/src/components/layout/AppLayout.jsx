import UsersList from "../UsersList.jsx";
import Profile from './Profile.jsx'
import Navbar from "./Navbar.jsx";
import { useUIStore } from "../../store/store.js";
import CreateGroupForm from "../CreateGroupForm.jsx";
import FindDialog from "../FindDialog.jsx";
import Notification from "../Notification.jsx";
import { Outlet, useLocation } from "react-router-dom";
import { useChatStore } from "../../store/chatStore.js";
import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen } from "lucide-react";
import useSocketEvents from "../../hooks/useSocketEvents.js";
import { getSocket } from "../../context/SocketContext.jsx";
import { GET_ONLINE_USERS, ONLINE_USERS } from "../../constants/events.js";
import { useApiStore } from "../../store/apiStore.js";
import ViewMembers from "../ViewMembers.jsx";
import ShowProfileAttachmentList from "../minicomponents/ShowProfileAttachmentList.jsx";
import AddStoryModal from "../stories/AddStoryModal.jsx";
import StoryViewerModal from "../stories/StoryViewerModal.jsx";
// import { useAuthStore } from "../../store/authStore.js";
import usePreferencesStore from "../../store/usePreferencesStore.js";

export default function AppLayout() {

  // const user = useAuthStore((state) => state.user)
  const {
    isNewGroupClicked,
    isSearchPeopleClicked,
    isNotificationClicked,
    isLeftSidebarCollapsed,
    toggleLeftSidebar,
    isRightSidebarCollapsed,
    toggleRightSidebar,
    isViewMembersOpen,
    setIsViewMembersOpen,
    activeAttachmentModal,
    setActiveAttachmentModal,
    isAddStoryOpen,
    setIsAddStoryOpen,
    activeStoryGroupIndex,
    setActiveStoryGroupIndex,
  } = useUIStore();
  const preferences = usePreferencesStore(state => state.preferences)
  const currentSelectedChatId = useChatStore((state) => state.currentSelectedChatId)
  const contacts = useApiStore((state) => state.contacts)
  const selectedChatInfo = contacts.find((c) => c._id === currentSelectedChatId)
  const socket = getSocket()

  const location = useLocation()

  const isHomePage = location.pathname === '/';
  const [onlineUsers, setOnlineUsers] = useState([]);

  
  useEffect(() => {
    if (preferences?.accentColor) {
      document.documentElement.style.setProperty('--accent-color', preferences.accentColor);
    }
  }, [preferences?.accentColor]);

  useSocketEvents(socket, {
    [ONLINE_USERS]: (userIds) => {
      setOnlineUsers(userIds)
    }
  })

  useEffect(() => {
    if (!socket) return;
    const requestOnlineUsers = () => socket.emit(GET_ONLINE_USERS);
    if (socket.connected) requestOnlineUsers();
    socket.on("connect", requestOnlineUsers);
    return () => {
      socket.off("connect", requestOnlineUsers);
    };
  }, [socket]);



  return (<div>

    <div className="h-screen flex overflow-hidden">
      {
        isNewGroupClicked && <CreateGroupForm />
      }
      {
        isSearchPeopleClicked && <FindDialog />
      }
      {
        isNotificationClicked && <Notification />
      }
      {
        isAddStoryOpen && (
          <AddStoryModal onClose={() => setIsAddStoryOpen(false)} />
        )
      }
      {
        activeStoryGroupIndex !== null && (
          <StoryViewerModal
            initialGroupIndex={activeStoryGroupIndex}
            onClose={() => setActiveStoryGroupIndex(null)}
          />
        )
      }

      <Navbar />
      
      <div className={`hidden md:flex ${isLeftSidebarCollapsed ? 'w-[68px]' : 'w-[300px]'} bg-base dark:bg-base-dark h-full relative transition-all duration-200 border-r border-zinc-200 dark:border-zinc-800/60`}>
        <UsersList onlineUsers={onlineUsers} collapsed={isLeftSidebarCollapsed} />
        <button
          type="button"
          onClick={toggleLeftSidebar}
          title={isLeftSidebarCollapsed ? "Expand users panel" : "Collapse users panel"}
          className={`absolute top-3 ${isLeftSidebarCollapsed ? 'left-1/2 -translate-x-1/2' : 'right-2'} z-20 p-1 rounded hover:bg-black/20 text-zinc-400 hover:text-white transition`}
        >
          {isLeftSidebarCollapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
        </button>
      </div>


      <div className="flex-1 min-w-0 bg-[#212121] h-full">
        <Outlet context={{ onlineUsers }} />
      </div>

      {currentSelectedChatId && !isHomePage && (
        !isRightSidebarCollapsed ? (
          <div className="hidden lg:flex flex-[0_0_260px] max-w-[300px] h-full relative bg-base dark:bg-base-dark border-l border-zinc-200 dark:border-zinc-800/60">
            <button
              type="button"
              onClick={toggleRightSidebar}
              title="Collapse details panel"
              className="absolute top-3 left-2 z-20 p-1 rounded hover:bg-black/20 text-zinc-400 hover:text-white transition"
            >
              <PanelRightClose size={18} />
            </button>
            <Profile />
          </div>
        ) : (
          <div className="hidden lg:flex flex-col items-center py-3 px-1 bg-base dark:bg-base-dark border-l border-zinc-700/40">
            <button
              type="button"
              onClick={toggleRightSidebar}
              title="Expand details panel"
              className="p-1.5 rounded hover:bg-zinc-700/40 text-zinc-400 hover:text-white transition"
            >
              <PanelRightOpen size={18} />
            </button>
          </div>
        )
      )}
    </div>
  </div>
  );
};