import { ArrowLeft, Trash2, UserPlus } from 'lucide-react'
import { useEffect, useState } from 'react'
import axios from 'axios'
import { server } from '../constants/config.js'
import { useApiStore } from '../store/apiStore'
import toast from 'react-hot-toast'
import moment from 'moment'

function ViewMembers({ selectedChatInfo, setIsViewMembersClicked }) {
    const [addMember, setAddMember] = useState('')
    const [searchResults, setSearchResults] = useState([])
    const [searching, setSearching] = useState(false)
    const removeMemberFromGroup = useApiStore(state => state.removeMemberFromGroup)
    const addMemberInGroup = useApiStore(state => state.addMemberInGroup)

    useEffect(() => {
        const query = addMember.trim();
        if (!query) {
            setSearchResults([]);
            return;
        }

        const controller = new AbortController();
        const timer = setTimeout(async () => {
            try {
                setSearching(true);
                const { data } = await axios.get(`${server}/api/v1/chats/findUser`, {
                    params: { q: query, includeAll: true },
                    withCredentials: true,
                    signal: controller.signal,
                });
                if (Array.isArray(data)) {
                    const memberIds = new Set(
                        (selectedChatInfo.members || []).map((m) => String(m._id))
                    );
                    const pendingIds = new Set(
                        (selectedChatInfo.groupInvites || [])
                            .filter((inv) => inv.status === 'pending')
                            .map((inv) => String(inv.receiver?._id || inv.receiver))
                    );
                    setSearchResults(
                        data.filter(
                            (u) => !memberIds.has(String(u._id)) && !pendingIds.has(String(u._id))
                        )
                    );
                }
            } catch (err) {
                if (!axios.isCancel(err)) {
                    console.error("Search member error:", err);
                }
            } finally {
                setSearching(false);
            }
        }, 200);

        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [addMember, selectedChatInfo.members, selectedChatInfo.groupInvites]);

    async function removeMemberHandler(memberId) {
        const success = await removeMemberFromGroup(selectedChatInfo._id, memberId)
        success ? toast.success("member removed successfully") : toast.error("error removing member");
    }

    async function inviteByUsername(username) {
        if (!username) return;
        setAddMember('');
        setSearchResults([]);
        const success = await addMemberInGroup(selectedChatInfo._id, username);
        success ? toast.success("invitation sent") : toast.error("error sending invitation");
    }

    async function handleSubmit(e) {
        e.preventDefault();
        if (!addMember.trim()) return;
        await inviteByUsername(addMember.trim());
    }

    return (
        <div className="flex flex-col h-full min-h-0 flex-1 relative">
            <div className="flex items-center gap-2 pb-3 mb-2 border-b border-zinc-200 dark:border-zinc-800">
                <button
                    type="button"
                    onClick={() => setIsViewMembersClicked(false)}
                    aria-label="Back to details"
                    className="p-1.5 rounded-full hover:bg-surface dark:hover:bg-surface-dark text-primary dark:text-primary-dark transition cursor-pointer"
                >
                    <ArrowLeft size={18} />
                </button>
                <h2 className="text-base font-semibold text-primary dark:text-primary-dark">
                    Members ({selectedChatInfo.members?.length || 0})
                </h2>
            </div>

            {selectedChatInfo.members?.length > 0 ? (
                <div className="flex-1 overflow-y-auto scrollbar-thin space-y-1 pr-1">
                    {selectedChatInfo.members.map(({ _id, username, fullName, avatar }) => (
                        <div key={_id} className="items-center flex justify-between gap-2.5 px-2 py-2 rounded-lg hover:bg-surface dark:hover:bg-surface-dark transition">
                            <div className="flex gap-2 items-center min-w-0 flex-1">
                                <img
                                    src={avatar?.url || '/image.png'}
                                    className="h-8 w-8 rounded-full border-[2px] border-accent flex-shrink-0 object-cover"
                                />
                                <div className="min-w-0 flex-1">
                                    <span className="block font-semibold text-secondary dark:text-secondary-dark text-xs truncate">{fullName}</span>
                                    <span className="block font-semibold text-[10px] text-muted dark:text-muted-dark truncate">{username}</span>
                                </div>
                            </div>
                            <span className='cursor-pointer flex-shrink-0'>
                                {selectedChatInfo.creator?._id !== _id ? (
                                    <Trash2 size={16} className="text-muted dark:text-muted-dark hover:text-red-500 transition" onClick={() => removeMemberHandler(_id)} />
                                ) : (
                                    <span className='text-accent text-[11px] font-semibold'>Creator</span>
                                )}
                            </span>
                        </div>
                    ))}

                    {selectedChatInfo.groupInvites
                        ?.filter((inv) => inv.status === 'rejected' || inv.status === 'pending')
                        .map((inv) => (
                            <div key={inv._id} className="items-center flex justify-between gap-2.5 px-2 py-2 rounded-lg hover:bg-surface dark:hover:bg-surface-dark transition">
                                <div className="flex gap-2 items-center min-w-0 flex-1">
                                    <img
                                        src={inv.receiver?.avatar?.url || '/image.png'}
                                        className="h-8 w-8 rounded-full border-[2px] border-accent flex-shrink-0 object-cover"
                                    />
                                    <div className="min-w-0 flex-1">
                                        <span className="block font-semibold text-secondary dark:text-secondary-dark text-xs truncate">{inv.receiver?.fullName}</span>
                                        <span className="block font-semibold text-[10px] text-muted dark:text-muted-dark truncate">{inv.receiver?.username}</span>
                                    </div>
                                </div>
                                <span className={`flex-shrink-0 text-[11px] font-medium px-2 py-0.5 rounded-full ${inv.status === 'rejected' ? 'bg-red-500/20 text-red-400' : 'bg-amber-500/20 text-amber-400'}`}>
                                    {inv.status}
                                </span>
                            </div>
                        ))
                    }

                    {selectedChatInfo.removedMembers?.length > 0 && (
                        <div className='mt-3 pt-2 border-t border-zinc-200 dark:border-zinc-800'>
                            <h5 className='px-2 mb-1 text-xs font-medium text-muted dark:text-muted-dark'>Past Members</h5>
                            {selectedChatInfo.removedMembers.map(({ userId, removedAt }) => (
                                <div key={userId._id} className="items-center flex justify-between gap-2.5 px-2 py-2 rounded-lg hover:bg-surface dark:hover:bg-surface-dark">
                                    <div className="flex gap-2 items-center min-w-0 flex-1">
                                        <img
                                            src={userId?.avatar?.url || '/image.png'}
                                            className="h-8 w-8 rounded-full border-[2px] border-accent flex-shrink-0 object-cover"
                                        />
                                        <div className="min-w-0 flex-1">
                                            <span className="block font-semibold text-secondary dark:text-secondary-dark text-xs truncate">{userId.fullName}</span>
                                            <span className="block font-semibold text-[10px] text-muted dark:text-muted-dark truncate">{userId.username}</span>
                                        </div>
                                    </div>
                                    <span className='flex-shrink-0 text-[10px] text-muted dark:text-muted-dark'>{moment(removedAt).fromNow()}</span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            ) : (
                <div className='text-center text-muted dark:text-muted-dark text-sm py-8'>No members</div>
            )}

            <div className="pt-3 mt-2 border-t border-zinc-200 dark:border-zinc-800 relative">
                {addMember.trim().length > 0 && (
                    <div className="absolute bottom-full left-0 right-0 mb-1.5 max-h-44 overflow-y-auto scrollbar-thin bg-surface dark:bg-[#2a2a2a] border border-zinc-200 dark:border-zinc-700 rounded-xl shadow-xl p-1.5 z-20">
                        {searching ? (
                            <p className="text-xs text-muted dark:text-muted-dark text-center py-2">Searching...</p>
                        ) : searchResults.length > 0 ? (
                            searchResults.map((u) => (
                                <button
                                    key={u._id}
                                    type="button"
                                    onClick={() => inviteByUsername(u.username)}
                                    className="w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg hover:bg-zinc-200 dark:hover:bg-zinc-700/70 transition text-left cursor-pointer"
                                >
                                    <div className="flex items-center gap-2 min-w-0 flex-1">
                                        <img
                                            src={u.avatar?.url || '/image.png'}
                                            className="h-7 w-7 rounded-full object-cover flex-shrink-0 border border-zinc-400 dark:border-zinc-600"
                                        />
                                        <div className="min-w-0 flex-1">
                                            <span className="block text-xs font-medium text-primary dark:text-primary-dark truncate">{u.fullName}</span>
                                            <span className="block text-[10px] text-muted dark:text-muted-dark truncate">@{u.username}</span>
                                        </div>
                                    </div>
                                    <UserPlus size={14} className="text-[#248F60] flex-shrink-0" />
                                </button>
                            ))
                        ) : (
                            <p className="text-xs text-muted dark:text-muted-dark text-center py-2">No users found</p>
                        )}
                    </div>
                )}

                <form onSubmit={handleSubmit}>
                    <input
                        value={addMember}
                        onChange={(e) => setAddMember(e.target.value)}
                        type="text"
                        placeholder="Search user to invite..."
                        className="w-full rounded-lg text-xs text-primary dark:text-primary-dark bg-searchbar dark:bg-searchbar-dark px-3 py-2 outline-none"
                    />
                    <button
                        type="submit"
                        className="w-full mt-2 h-8 px-4 rounded-lg text-xs bg-[#248F60] text-white font-medium hover:bg-[#1f744e] transition cursor-pointer"
                    >
                        Add Member
                    </button>
                </form>
            </div>
        </div>
    )
}

export default ViewMembers
