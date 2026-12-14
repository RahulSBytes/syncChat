import { useState } from "react";
import { X, Image as ImageIcon, Type, Send } from "lucide-react";
import { useStoryStore } from "../../store/storyStore.js";
import toast from "react-hot-toast";

const BG_COLORS = [
  "#248f60",
  "#0084ff",
  "#7c3aed",
  "#be123c",
  "#d97706",
  "#0f766e",
  "#1e293b",
];

export default function AddStoryModal({ onClose }) {
  const [mode, setMode] = useState("text"); // "text" | "media"
  const [text, setText] = useState("");
  const [bgColor, setBgColor] = useState(BG_COLORS[0]);
  const [mediaFile, setMediaFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const createStory = useStoryStore((state) => state.createStory);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setMediaFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (mode === "text" && !text.trim()) {
      return toast.error("Please enter text for your story");
    }
    if (mode === "media" && !mediaFile) {
      return toast.error("Please select an image or video");
    }

    setSubmitting(true);
    const formData = new FormData();
    formData.append("text", text.trim());
    formData.append("bgColor", bgColor);
    if (mode === "media" && mediaFile) {
      formData.append("avatar", mediaFile);
    }

    const ok = await createStory(formData);
    setSubmitting(false);

    if (!ok) return toast.error("Failed to post story");
    toast.success("Story posted!");
    onClose();
  };

  return (
    <div className="fixed inset-0 p-4 bg-black/60 flex items-center justify-center z-50">
      <div className="bg-surface dark:bg-surface-dark w-full max-w-md rounded-xl shadow-xl p-6 relative">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close add story modal"
          className="absolute top-4 right-4 text-muted dark:text-muted-dark hover:text-primary dark:hover:text-white cursor-pointer"
        >
          <X size={20} />
        </button>

        <h2 className="text-lg font-semibold mb-4 text-center text-primary dark:text-primary-dark">
          Add Story
        </h2>

        <div className="flex gap-2 mb-4">
          <button
            type="button"
            onClick={() => setMode("text")}
            className={`flex-1 py-2 rounded-lg text-sm font-medium flex items-center justify-center gap-2 transition cursor-pointer ${
              mode === "text"
                ? "bg-[#248F60] text-white"
                : "bg-searchbar dark:bg-searchbar-dark text-secondary dark:text-secondary-dark"
            }`}
          >
            <Type size={16} /> Text
          </button>
          <button
            type="button"
            onClick={() => setMode("media")}
            className={`flex-1 py-2 rounded-lg text-sm font-medium flex items-center justify-center gap-2 transition cursor-pointer ${
              mode === "media"
                ? "bg-[#248F60] text-white"
                : "bg-searchbar dark:bg-searchbar-dark text-secondary dark:text-secondary-dark"
            }`}
          >
            <ImageIcon size={16} /> Photo / Video
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {mode === "text" ? (
            <>
              <div
                style={{ backgroundColor: bgColor }}
                className="w-full h-52 rounded-xl flex items-center justify-center p-6 transition-colors"
              >
                <textarea
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  maxLength={300}
                  placeholder="Type your story..."
                  rows={4}
                  className="w-full bg-transparent text-white placeholder:text-white/70 text-center text-lg font-medium outline-none resize-none"
                />
              </div>
              <div className="flex items-center justify-center gap-2">
                {BG_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setBgColor(color)}
                    style={{ backgroundColor: color }}
                    className={`w-7 h-7 rounded-full cursor-pointer transition-transform ${
                      bgColor === color ? "ring-2 ring-white scale-110" : ""
                    }`}
                    aria-label={`Select color ${color}`}
                  />
                ))}
              </div>
            </>
          ) : (
            <>
              <label className="w-full h-52 rounded-xl border-2 border-dashed border-zinc-400 dark:border-zinc-600 flex flex-col items-center justify-center cursor-pointer overflow-hidden bg-searchbar dark:bg-searchbar-dark">
                <input
                  type="file"
                  accept="image/*,video/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
                {previewUrl ? (
                  mediaFile?.type?.startsWith("video/") ? (
                    <video src={previewUrl} controls className="w-full h-full object-contain" />
                  ) : (
                    <img src={previewUrl} alt="Story preview" className="w-full h-full object-contain" />
                  )
                ) : (
                  <div className="flex flex-col items-center gap-2 text-muted dark:text-muted-dark">
                    <ImageIcon size={32} />
                    <span className="text-sm">Click to select image or video</span>
                  </div>
                )}
              </label>
              <input
                type="text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Add a caption (optional)"
                className="w-full rounded-lg px-3 py-2 text-sm bg-searchbar dark:bg-searchbar-dark text-primary dark:text-primary-dark outline-none"
              />
            </>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-lg bg-[#248F60] hover:bg-[#1f744e] text-white font-medium text-sm flex items-center justify-center gap-2 transition disabled:opacity-60 cursor-pointer"
          >
            <Send size={16} />
            {submitting ? "Posting..." : "Post Story"}
          </button>
        </form>
      </div>
    </div>
  );
}
