import React, { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import moment from 'moment'
import { useUIStore } from '../store/store'
import { CheckCheck, Trash2, X } from 'lucide-react'
import { useApiStore } from '../store/apiStore.js'
import { useChatStore } from '../store/chatStore.js'
import { toast } from 'react-hot-toast'

function Notification() {
    const navigate = useNavigate()
    const popoverRef = useRef(null)
    const fetchNotifications = useApiStore((state) => state.fetchNotifications)
    const handleFriendRequest = useApiStore((state) => state.handleFriendRequest)
    const markNotificationsRead = useApiStore((state) => state.markNotificationsRead)
    const clearNotifications = useApiStore((state) => state.clearNotifications)
    const setNotificationCount = useChatStore((state) => state.setNotificationCount)
    const decrementNotification = useChatStore((state) => state.decrementNotification)
    const setCurrentSelectedChatId = useChatStore((state) => state.setCurrentSelectedChatId)

    const setIsNotificationClicked = useUIStore((state) => state.setIsNotificationClicked)
    const [pendingRequests, setPendingRequests] = useState([])
    const [activities, setActivities] = useState([])
    const [activeTab, setActiveTab] = useState('all')

    useEffect(() => {
        const handleClickOutside = (e) => {
            if (popoverRef.current && !popoverRef.current.contains(e.target)) {
                if (!e.target.closest('[data-tip="notifications"]')) {
                    setIsNotificationClicked()
                }
            }
        }
        document.addEventListener('mousedown', handleClickOutside)
        return () => document.removeEventListener('mousedown', handleClickOutside)
    }, [setIsNotificationClicked])

    useEffect(() => {
        (async function () {
            const res = await fetchNotifications()
            if (!res) return toast.error("error fetching notifications")
            const reqs = Array.isArray(res) ? res : (res.requests || [])
            const acts = Array.isArray(res) ? [] : (res.activities || [])
            const count = Array.isArray(res) ? res.length : (res.unreadCount ?? reqs.length)
            setPendingRequests(reqs)
            setActivities(acts)
            setNotificationCount(count)
            if (acts.some((a) => !a.isRead)) {
                await markNotificationsRead()
                setActivities((prev) => prev.map((a) => ({ ...a, isRead: true })))
                setNotificationCount(reqs.length)
            }
        })()
    }, [])

    async function handleRequest(requestId, accept) {
        const success = await handleFriendRequest(requestId, accept)
        if (!success) return toast.error("failed responding request")
        setPendingRequests((prev) => prev.filter((req) => req._id !== requestId))
        decrementNotification()
        toast.success("friend request responded")
    }

    async function handleMarkAllRead() {
        const ok = await markNotificationsRead()
        if (ok) {
            setActivities((prev) => prev.map((a) => ({ ...a, isRead: true })))
            setNotificationCount(pendingRequests.length)
            toast.success("Marked all as read")
        }
    }

    async function handleClearAll() {
        const ok = await clearNotifications()
        if (ok) {
            setActivities([])
            setNotificationCount(pendingRequests.length)
            toast.success("Activity cleared")
        }
    }

    const showRequests = activeTab === 'all' || activeTab === 'requests'
    const showActivities = activeTab === 'all' || activeTab === 'activity'
    const hasAny =
        (showRequests && pendingRequests.length > 0) ||
        (showActivities && activities.length > 0)

    return (
        <div
            ref={popoverRef}
            className="fixed top-14 left-4 right-4 md:right-auto md:left-[72px] md:top-20 md:w-[370px] z-50 bg-surface dark:bg-[#232323] border border-zinc-200 dark:border-zinc-700/80 rounded-2xl shadow-2xl p-4"
        >
            <div className="flex items-center justify-between mb-3">
                <h2 className="text-base font-semibold text-primary dark:text-primary-dark">Notifications</h2>
                <button
                    type="button"
                    onClick={setIsNotificationClicked}
                    aria-label="Close notifications"
                    className="p-1 rounded-full text-muted dark:text-muted-dark hover:bg-zinc-200 dark:hover:bg-zinc-700 transition cursor-pointer"
                >
                    <X size={16} />
                </button>
            </div>

            <div className="flex items-center justify-between border-b border-zinc-200 dark:border-zinc-700/80 pb-2 mb-3">
                <div className="flex gap-1.5 text-xs">
                    {[
                        { id: 'all', label: 'All' },
                        { id: 'requests', label: `Requests (${pendingRequests.length})` },
                        { id: 'activity', label: `Activity (${activities.length})` },
                    ].map((t) => (
                        <button
                            key={t.id}
                            type="button"
                            onClick={() => setActiveTab(t.id)}
                            className={`px-2.5 py-1 rounded-lg font-medium transition cursor-pointer ${
                                activeTab === t.id
                                    ? 'bg-[#248F60] text-white shadow-sm'
                                    : 'text-muted dark:text-muted-dark hover:bg-zinc-200 dark:hover:bg-zinc-700/70'
                            }`}
                        >
                            {t.label}
                        </button>
                    ))}
                </div>
                {activities.length > 0 && (
                    <div className="flex items-center gap-1">
                        <button
                            type="button"
                            onClick={handleMarkAllRead}
                            title="Mark all as read"
                            className="p-1 rounded-md text-muted dark:text-muted-dark hover:text-[#248F60] hover:bg-zinc-200 dark:hover:bg-zinc-700/60 transition cursor-pointer"
                        >
                            <CheckCheck size={14} />
                        </button>
                        <button
                            type="button"
                            onClick={handleClearAll}
                            title="Clear activity"
                            className="p-1 rounded-md text-muted dark:text-muted-dark hover:text-red-500 hover:bg-zinc-200 dark:hover:bg-zinc-700/60 transition cursor-pointer"
                        >
                            <Trash2 size={14} />
                        </button>
                    </div>
                )}
            </div>

            {hasAny ? (
                <div className="flex flex-col gap-2 max-h-80 overflow-y-auto scrollbar-thin pr-0.5">
                    {showRequests && pendingRequests.map(({ sender, _id, type, chatId }) => (
                        <div key={_id} className="flex justify-between items-center gap-2 p-2.5 rounded-xl bg-searchbar dark:bg-[#2d2d2d]">
                            <div className="flex gap-2.5 items-center w-full min-w-0">
                                <img src={sender?.avatar?.url || '/image.png'} className="h-8 w-8 rounded-full border-2 border-[#248F60] flex-shrink-0 object-cover" />
                                <div className="min-w-0 flex-1">
                                    <span className="block font-semibold text-xs text-primary dark:text-primary-dark truncate">{sender?.username}</span>
                                    <span className="block text-[11px] text-muted dark:text-muted-dark truncate">
                                        {type === 'group' ? `invited you to ${chatId?.name || 'a group'}` : 'sent you a friend request'}
                                    </span>
                                </div>
                            </div>
                            <button onClick={() => handleRequest(_id, true)} className="px-2.5 h-6 rounded-md text-xs bg-[#248F60] text-white font-medium hover:bg-[#1f744e] transition flex-shrink-0 cursor-pointer">
                                Accept
                            </button>
                            <button onClick={() => handleRequest(_id, false)} className="px-2.5 h-6 rounded-md text-xs border border-[#248F60] text-[#248F60] font-medium hover:bg-[#248F60]/10 transition flex-shrink-0 cursor-pointer">
                                Reject
                            </button>
                        </div>
                    ))}

                    {showActivities && activities.map((act) => (
                        <div
                            key={act._id}
                            onClick={() => {
                                if (act.chatId) {
                                    setCurrentSelectedChatId(act.chatId)
                                    navigate(`/chats/${act.chatId}`)
                                    setIsNotificationClicked()
                                }
                            }}
                            className={`flex items-start gap-2.5 p-2.5 rounded-xl transition ${
                                act.chatId ? 'cursor-pointer hover:bg-zinc-200 dark:hover:bg-zinc-700/60' : ''
                            } ${!act.isRead ? 'bg-[#248F60]/10' : 'bg-searchbar/70 dark:bg-[#2d2d2d]/70'}`}
                        >
                            <img
                                src={act.sender?.avatar?.url || '/image.png'}
                                className="h-8 w-8 rounded-full border border-zinc-300 dark:border-zinc-600 flex-shrink-0 object-cover mt-0.5"
                            />
                            <div className="min-w-0 flex-1">
                                <p className="text-xs text-primary dark:text-primary-dark break-words leading-snug">{act.message}</p>
                                <span className="text-[10px] text-muted dark:text-muted-dark">{moment(act.createdAt).fromNow()}</span>
                            </div>
                        </div>
                    ))}
                </div>
            ) : (
                <div className='text-center py-10 text-muted dark:text-muted-dark text-sm'>No notifications yet</div>
            )}
        </div>
    )
}

export default Notification
