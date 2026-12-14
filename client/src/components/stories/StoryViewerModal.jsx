import { useEffect, useState } from "react";
import { X, ChevronLeft, ChevronRight, Trash2, Eye, Send } from "lucide-react";
import moment from "moment";
import { useStoryStore } from "../../store/storyStore.js";
import { useAuthStore } from "../../store/authStore.js";
import { Avatar } from "../minicomponents/Avatar.jsx";
import toast from "react-hot-toast";

const STORY_REACTIONS = ["❤️", "😂", "😮", "😢", "👏", "🔥"];
const STORY_DURATION_MS = 5000;

export default function StoryViewerModal({ initialGroupIndex, onClose }) {
  const storyGroups = useStoryStore((state) => state.storyGroups);
  const markStoryViewed = useStoryStore((state) => state.markStoryViewed);
  const deleteStory = useStoryStore((state) => state.deleteStory);
  const fetchStories = useStoryStore((state) => state.fetchStories);
  const reactToStory = useStoryStore((state) => state.reactToStory);
  const replyToStory = useStoryStore((state) => state.replyToStory);
  const user = useAuthStore((state) => state.user);

  const [groupIndex, setGroupIndex] = useState(initialGroupIndex);
  const [storyIndex, setStoryIndex] = useState(0);
  const [showViewers, setShowViewers] = useState(false);
  const [progress, setProgress] = useState(0);
  const [replyText, setReplyText] = useState("");
  const [isPaused, setIsPaused] = useState(false);
  const [sendingReply, setSendingReply] = useState(false);

  const currentGroup = storyGroups[groupIndex];
  const currentStory = currentGroup?.stories?.[storyIndex];

  useEffect(() => {
    if (!currentStory) return;
    setProgress(0);
    if (String(currentStory.userId?._id) !== String(user?._id)) {
      markStoryViewed(currentStory._id);
    }
  }, [currentStory?._id]);

  const goNext = () => {
    setShowViewers(false);
    setProgress(0);
    if (!currentGroup) return onClose();
    if (storyIndex < currentGroup.stories.length - 1) {
      setStoryIndex((i) => i + 1);
    } else if (groupIndex < storyGroups.length - 1) {
      setGroupIndex((g) => g + 1);
      setStoryIndex(0);
    } else {
      fetchStories();
      onClose();
    }
  };

  const goPrev = () => {
    setShowViewers(false);
    setProgress(0);
    if (storyIndex > 0) {
      setStoryIndex((i) => i - 1);
    } else if (groupIndex > 0) {
      const prevGroup = storyGroups[groupIndex - 1];
      setGroupIndex((g) => g - 1);
      setStoryIndex(Math.max(0, (prevGroup?.stories?.length || 1) - 1));
    }
  };

  useEffect(() => {
    if (
      !currentStory ||
      currentStory.media?.mediaType === "video" ||
      showViewers ||
      isPaused
    ) {
      return;
    }

    const stepMs = 50;
    const increment = (stepMs / STORY_DURATION_MS) * 100;
    const interval = setInterval(() => {
      setProgress((prev) => {
        if (prev + increment >= 100) {
          clearInterval(interval);
          setTimeout(goNext, 0);
          return 100;
        }
        return prev + increment;
      });
    }, stepMs);

    return () => clearInterval(interval);
  }, [groupIndex, storyIndex, currentStory?._id, showViewers, isPaused]);

  if (!currentGroup || !currentStory) {
    return null;
  }

  const isOwner = String(currentGroup.user?._id) === String(user?._id);
  const myReaction = currentStory.reactions?.find(
    (r) => String(r.userId?._id || r.userId) === String(user?._id)
  )?.emoji;

  const handleDelete = async () => {
    const ok = await deleteStory(currentStory._id);
    if (!ok) return toast.error("Failed to delete story");
    toast.success("Story deleted");
    if (currentGroup.stories.length <= 1) {
      onClose();
    } else if (storyIndex >= currentGroup.stories.length - 1) {
      setStoryIndex(0);
    }
  };

  const handleReact = async (emoji) => {
    const ok = await reactToStory(currentStory._id, emoji);
    if (!ok) toast.error("Failed to react");
  };

  const handleReplySubmit = async (e) => {
    e.preventDefault();
    if (!replyText.trim()) return;
    setSendingReply(true);
    const ok = await replyToStory(currentStory._id, replyText.trim());
    setSendingReply(false);
    if (!ok) return toast.error("Failed to send reply");
    setReplyText("");
    setIsPaused(false);
    toast.success("Reply sent!");
  };

  return (
    <div className="fixed inset-0 bg-black/90 flex items-center justify-center z-50 p-2 sm:p-4">
      <div className="relative w-full max-w-md h-[85vh] max-h-[720px] rounded-2xl overflow-hidden bg-zinc-900 flex flex-col shadow-2xl">
        {/* Progress bars */}
        <div className="absolute top-3 left-3 right-3 z-20 flex gap-1">
          {currentGroup.stories.map((s, idx) => {
            const barWidth =
              idx < storyIndex ? 100 : idx === storyIndex ? progress : 0;
            return (
              <div
                key={s._id}
                className="flex-1 h-1 bg-white/30 rounded-full overflow-hidden"
              >
                <div
                  style={{ width: `${barWidth}%` }}
                  className="h-full bg-white transition-[width] duration-75 ease-linear"
                />
              </div>
            );
          })}
        </div>

        {/* Header */}
        <div className="absolute top-6 left-3 right-3 z-20 flex items-center justify-between text-white">
          <div className="flex items-center gap-2.5 min-w-0">
            <Avatar user={currentGroup.user} />
            <div className="min-w-0">
              <p className="text-sm font-semibold truncate">
                {isOwner
                  ? "My Story"
                  : currentGroup.user?.fullName || currentGroup.user?.username}
              </p>
              <p className="text-[11px] text-white/70">
                {moment(currentStory.createdAt).fromNow()}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isOwner && (
              <button
                type="button"
                onClick={handleDelete}
                aria-label="Delete story"
                className="p-1.5 rounded-full hover:bg-white/20 transition cursor-pointer"
              >
                <Trash2 size={18} />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                fetchStories();
                onClose();
              }}
              aria-label="Close story viewer"
              className="p-1.5 rounded-full hover:bg-white/20 transition cursor-pointer"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Story Body */}
        <div className="flex-1 min-h-0 overflow-hidden relative flex items-center justify-center">
          {currentStory.media?.mediaType === "image" ? (
            <img
              src={currentStory.media.url}
              alt="Story"
              className="w-full h-full object-contain bg-black"
            />
          ) : currentStory.media?.mediaType === "video" ? (
            <video
              src={currentStory.media.url}
              controls
              autoPlay
              onTimeUpdate={(e) => {
                const v = e.currentTarget;
                if (v.duration) setProgress((v.currentTime / v.duration) * 100);
              }}
              onEnded={goNext}
              className="w-full h-full object-contain bg-black"
            />
          ) : (
            <div
              style={{ backgroundColor: currentStory.bgColor || "#248f60" }}
              className="w-full h-full flex items-center justify-center p-8 text-center"
            >
              <p className="text-white text-2xl font-semibold break-words whitespace-pre-wrap">
                {currentStory.text}
              </p>
            </div>
          )}

          {currentStory.media?.mediaType !== "text" && currentStory.text && (
            <div className="absolute bottom-4 left-0 right-0 bg-black/55 px-4 py-2 text-center text-white text-sm">
              {currentStory.text}
            </div>
          )}

          {/* Left/Right navigation areas */}
          <button
            type="button"
            onClick={goPrev}
            aria-label="Previous story"
            className="absolute left-2 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/30 hover:bg-black/50 text-white cursor-pointer z-10"
          >
            <ChevronLeft size={20} />
          </button>
          <button
            type="button"
            onClick={goNext}
            aria-label="Next story"
            className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/30 hover:bg-black/50 text-white cursor-pointer z-10"
          >
            <ChevronRight size={20} />
          </button>
        </div>

        {/* Footer: Owner Viewers OR Viewer React + Reply */}
        {isOwner ? (
          <div className="bg-black/75 px-4 py-2.5 text-white flex items-center justify-between z-20">
            <button
              type="button"
              onClick={() => setShowViewers((v) => !v)}
              className="flex items-center gap-1.5 text-xs hover:text-[#248F60] transition cursor-pointer"
            >
              <Eye size={15} />
              <span>{currentStory.viewers?.length || 0} views</span>
            </button>
            {currentStory.reactions?.length > 0 && (
              <div className="flex items-center gap-1 text-sm">
                {currentStory.reactions.map((r, i) => (
                  <span key={r._id || i}>{r.emoji}</span>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="bg-black/80 px-3 py-2.5 flex flex-col gap-2 z-20 border-t border-white/10">
            <div className="flex items-center justify-around">
              {STORY_REACTIONS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => handleReact(emoji)}
                  className={`text-xl p-1 rounded-full transition-transform hover:scale-125 cursor-pointer ${
                    myReaction === emoji ? "bg-white/20 scale-110" : ""
                  }`}
                >
                  {emoji}
                </button>
              ))}
            </div>
            <form onSubmit={handleReplySubmit} className="flex items-center gap-2">
              <input
                type="text"
                value={replyText}
                onFocus={() => setIsPaused(true)}
                onBlur={() => {
                  if (!replyText.trim()) setIsPaused(false);
                }}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="Reply to story..."
                className="flex-1 rounded-full bg-white/15 text-white placeholder:text-white/60 px-3.5 py-1.5 text-sm outline-none"
              />
              <button
                type="submit"
                disabled={sendingReply || !replyText.trim()}
                aria-label="Send story reply"
                className="p-2 rounded-full bg-[#248F60] hover:bg-[#1f744e] text-white disabled:opacity-40 transition cursor-pointer"
              >
                <Send size={15} />
              </button>
            </form>
          </div>
        )}

        {isOwner && showViewers && (
          <div className="absolute bottom-10 left-0 right-0 max-h-56 bg-zinc-800/95 p-3 overflow-y-auto z-30 border-t border-zinc-700">
            <p className="text-xs font-semibold text-zinc-300 mb-2">Viewed by</p>
            {currentStory.viewers?.length > 0 ? (
              currentStory.viewers.map((v, i) => {
                const reaction = currentStory.reactions?.find(
                  (r) => String(r.userId?._id || r.userId) === String(v.userId?._id || v.userId)
                );
                return (
                  <div
                    key={v.userId?._id || i}
                    className="flex items-center justify-between py-1 text-xs text-white"
                  >
                    <span>
                      {v.userId?.fullName || v.userId?.username || "User"}{" "}
                      {reaction ? reaction.emoji : ""}
                    </span>
                    <span className="text-zinc-400">
                      {moment(v.viewedAt).fromNow()}
                    </span>
                  </div>
                );
              })
            ) : (
              <p className="text-xs text-zinc-400">No views yet</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
