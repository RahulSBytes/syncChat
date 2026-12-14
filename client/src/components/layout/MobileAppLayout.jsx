import UsersList from "../UsersList.jsx";
import Profile from './Profile.jsx';
import MobileNavbar from "./MobileNavbar.jsx";
import { useUIStore } from "../../store/store.js";
import CreateGroupForm from "../CreateGroupForm.jsx";
import FindDialog from "../FindDialog.jsx";
import Notification from "../Notification.jsx";
import { Outlet, useParams } from "react-router-dom";
// import { useChatStore } from "../../store/chatStore.js";
import { useEffect, useState } from "react";
import useSocketEvents from "../../hooks/useSocketEvents.js";
import { getSocket } from "../../context/SocketContext.jsx";
import { GET_ONLINE_USERS, ONLINE_USERS } from "../../constants/events.js";
import { useAuthStore } from "../../store/authStore.js";
import { useChatStore } from "../../store/chatStore.js";
import { useApiStore } from "../../store/apiStore.js";
import ViewMembers from "../ViewMembers.jsx";
import ShowProfileAttachmentList from "../minicomponents/ShowProfileAttachmentList.jsx";
import AddStoryModal from "../stories/AddStoryModal.jsx";
import StoryViewerModal from "../stories/StoryViewerModal.jsx";

export default function MobileAppLayout() {
  const user = useAuthStore((state) => state.user);
  const {
    isNewGroupClicked,
    isSearchPeopleClicked,
    isNotificationClicked,
    isViewMembersOpen,
    setIsViewMembersOpen,
    activeAttachmentModal,
    setActiveAttachmentModal,
    isAddStoryOpen,
    setIsAddStoryOpen,
    activeStoryGroupIndex,
    setActiveStoryGroupIndex,
  } = useUIStore();
  const currentSelectedChatId = useChatStore((state) => state.currentSelectedChatId);
  const contacts = useApiStore((state) => state.contacts);
  const selectedChatInfo = contacts.find((c) => c._id === currentSelectedChatId);
  const socket = getSocket();

  const { id: chatId } = useParams();

  console.log("currently loggedin user ::", user.username, user._id);

  const [onlineUsers, setOnlineUsers] = useState([]);

  useSocketEvents(socket, {
    [ONLINE_USERS]: (userIds) => {
      setOnlineUsers(userIds);
    }
  });

  useEffect(() => {
    if (!socket) return;
    const requestOnlineUsers = () => socket.emit(GET_ONLINE_USERS);
    if (socket.connected) requestOnlineUsers();
    socket.on("connect", requestOnlineUsers);
    return () => {
      socket.off("connect", requestOnlineUsers);
    };
  }, [socket]);

  return (
    <div className="h-screen flex flex-col overflow-hidden">
      {isNewGroupClicked && <CreateGroupForm />}
      {isSearchPeopleClicked && <FindDialog />}
      {isNotificationClicked && <Notification />}
      {isAddStoryOpen && (
        <AddStoryModal onClose={() => setIsAddStoryOpen(false)} />
      )}
      {activeStoryGroupIndex !== null && (
        <StoryViewerModal
          initialGroupIndex={activeStoryGroupIndex}
          onClose={() => setActiveStoryGroupIndex(null)}
        />
      )}

      {!chatId && (
        <div className="">
          <UsersList onlineUsers={onlineUsers}/>
        </div>
      )}
      
      {chatId && (
        <div className="flex-1 bg-[#212121] overflow-hidden">
          <Outlet context={{ onlineUsers }} />
        </div>
      )}
    </div>
  );
}