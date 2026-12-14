import { useState } from "react";

function getInitial(username) {
  if (!username || typeof username !== "string") return "?";
  return username.trim().charAt(0).toUpperCase();
}


const BG_COLORS = [
  "bg-rose-500",
  "bg-orange-500",
  "bg-amber-500",
  "bg-emerald-500",
  "bg-teal-500",
  "bg-cyan-500",
  "bg-blue-500",
  "bg-indigo-500",
  "bg-violet-500",
  "bg-fuchsia-500",
];

function getColorClass(username) {
  if (!username) return BG_COLORS[0];
  let hash = 0;
  for (let i = 0; i < username.length; i++) {
    hash = username.charCodeAt(i) + ((hash << 5) - hash);
  }
  return BG_COLORS[Math.abs(hash) % BG_COLORS.length];
}

export function Avatar({ user }) {
  const [imgError, setImgError] = useState(false);
  const url = user?.avatar?.url;
  const username = user?.username;

  const showFallback = !url || imgError;

  if (showFallback) {
    return (
      <div
        className={`h-10 w-10 rounded-full border border-muted dark:border-muted-dark flex items-center justify-center text-white font-semibold select-none ${getColorClass(username)}`}
        aria-label={username ? `${username}'s avatar` : "avatar"}
      >
        {getInitial(username)}
      </div>
    );
  }

  return (
    <img
      src={url}
      alt={username ? `${username}'s avatar` : "avatar"}
      onError={() => setImgError(true)}
      className="h-10 w-10 rounded-full border border-muted dark:border-muted-dark object-cover"
    />
  );
}