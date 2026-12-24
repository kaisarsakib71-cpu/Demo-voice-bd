import React from "react";
import { Headphones, MicOff } from "lucide-react";
import type { AvatarStyle } from "@/src/types/voice";

export const AVATAR_OPTIONS: { id: AvatarStyle; label: string }[] = [
  { id: "anime-boy-silver", label: "Silver" },
  { id: "anime-girl-blue", label: "Sky" },
  { id: "anime-girl-dark", label: "Midnight" },
  { id: "anime-girl-brown", label: "Hazel" },
  { id: "anime-girl-ribbon", label: "Crimson" },
  { id: "pink-anime", label: "Blossom" },
  { id: "gamer-boy", label: "Gamer" },
  { id: "glasses-bro", label: "Studio" },
  { id: "pepe-chill", label: "Chill" },
  { id: "husky", label: "Husky" },
  { id: "penguin", label: "Penguin" },
  { id: "cat-noir", label: "Noir Cat" },
];

export function AvatarGraphic({
  style,
  className = "w-full h-full",
}: {
  style: AvatarStyle;
  className?: string;
}) {
  switch (style) {
    case "anime-girl-blue":
      return (
        <svg viewBox="0 0 80 80" className={className}>
          <rect width="80" height="80" fill="#dbeafe" />
          <path d="M16 74c2-16 14-22 24-22s22 6 24 22" fill="#2563eb" />
          <circle cx="40" cy="36" r="18" fill="#ffe4d6" />
          <path
            d="M19 38c0-15 9-25 21-25s21 10 21 25c-4-7-10-10-21-10s-17 3-21 10z"
            fill="#38bdf8"
          />
          <circle cx="33" cy="38" r="2.5" fill="#1e293b" />
          <circle cx="47" cy="38" r="2.5" fill="#1e293b" />
          <path d="M37 45c2 2 4 2 6 0" stroke="#e11d48" strokeWidth="2" fill="none" strokeLinecap="round" />
        </svg>
      );
    case "pepe-chill":
      return (
        <svg viewBox="0 0 80 80" className={className}>
          <rect width="80" height="80" fill="#bbf7d0" />
          <path d="M14 78c4-14 14-20 26-20s22 6 26 20" fill="#2563eb" />
          <ellipse cx="40" cy="43" rx="22" ry="18" fill="#4ade80" />
          <circle cx="31" cy="31" r="7" fill="#4ade80" />
          <circle cx="49" cy="31" r="7" fill="#4ade80" />
          <ellipse cx="31" cy="32" rx="5" ry="3.5" fill="#ffffff" />
          <ellipse cx="49" cy="32" rx="5" ry="3.5" fill="#ffffff" />
          <circle cx="32" cy="32" r="2" fill="#0f172a" />
          <circle cx="48" cy="32" r="2" fill="#0f172a" />
          <path d="M26 49c8 3 20 3 28 0" stroke="#15803d" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        </svg>
      );
    case "anime-girl-brown":
      return (
        <svg viewBox="0 0 80 80" className={className}>
          <rect width="80" height="80" fill="#ffedd5" />
          <path d="M16 76c3-16 14-22 24-22s21 6 24 22" fill="#9a3412" />
          <circle cx="40" cy="37" r="17" fill="#fde2d0" />
          <path d="M20 37c0-15 9-24 20-24s20 9 20 24c-5-8-12-11-20-11s-15 3-20 11z" fill="#7c2d12" />
          <circle cx="33" cy="39" r="2.5" fill="#1e293b" />
          <circle cx="47" cy="39" r="2.5" fill="#1e293b" />
          <path d="M36 46c2.5 2 5.5 2 8 0" stroke="#be123c" strokeWidth="2" fill="none" strokeLinecap="round" />
        </svg>
      );
    case "anime-girl-dark":
      return (
        <svg viewBox="0 0 80 80" className={className}>
          <rect width="80" height="80" fill="#e0e7ff" />
          <path d="M16 76c3-16 14-22 24-22s21 6 24 22" fill="#312e81" />
          <path d="M18 35c0-16 10-24 22-24s22 8 22 24l3 24H15l3-24z" fill="#1e1b4b" />
          <circle cx="40" cy="38" r="16" fill="#ffe4d6" />
          <path d="M22 33c5-9 12-12 18-12s13 3 18 12c-5-3-12-4-18-4s-13 1-18 4z" fill="#1e1b4b" />
          <circle cx="34" cy="39" r="2.5" fill="#1e293b" />
          <circle cx="46" cy="39" r="2.5" fill="#1e293b" />
          <path d="M37 46c2 2 4 2 6 0" stroke="#e11d48" strokeWidth="2" fill="none" strokeLinecap="round" />
        </svg>
      );
    case "anime-boy-silver":
      return (
        <svg viewBox="0 0 80 80" className={className}>
          <rect width="80" height="80" fill="#e2e8f0" />
          <path d="M16 76c3-16 14-22 24-22s21 6 24 22" fill="#475569" />
          <circle cx="40" cy="37" r="17" fill="#fde6d8" />
          <path d="M20 35c1-14 10-22 20-22s19 8 20 22l-5-5-6 4-9-6-8 6-6-4-6 5z" fill="#94a3b8" />
          <circle cx="34" cy="39" r="2.4" fill="#1e293b" />
          <circle cx="46" cy="39" r="2.4" fill="#1e293b" />
          <path d="M37 46h6" stroke="#64748b" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case "anime-girl-ribbon":
      return (
        <svg viewBox="0 0 80 80" className={className}>
          <rect width="80" height="80" fill="#fce7f3" />
          <path d="M16 76c3-16 14-22 24-22s21 6 24 22" fill="#be185d" />
          <circle cx="40" cy="38" r="16" fill="#ffe4d6" />
          <path d="M21 36c2-14 10-22 19-22s17 8 19 22c-6-6-12-8-19-8s-13 2-19 8z" fill="#1e293b" />
          <path d="M26 20l8 4-6 5-2-9zm28 0l-8 4 6 5 2-9z" fill="#f43f5e" />
          <circle cx="34" cy="39" r="2.5" fill="#1e293b" />
          <circle cx="46" cy="39" r="2.5" fill="#1e293b" />
          <path d="M36 46c2.5 2.5 5.5 2.5 8 0" stroke="#e11d48" strokeWidth="2" fill="none" strokeLinecap="round" />
        </svg>
      );
    case "glasses-bro":
      return (
        <svg viewBox="0 0 80 80" className={className}>
          <rect width="80" height="80" fill="#fef3c7" />
          <path d="M16 76c3-16 14-22 24-22s21 6 24 22" fill="#1f2937" />
          <circle cx="40" cy="37" r="17" fill="#b45309" />
          <path d="M23 30c2-11 9-16 17-16s15 5 17 16c-5-4-11-5-17-5s-12 1-17 5z" fill="#111827" />
          <rect x="27" y="34" width="10" height="7" rx="2" fill="none" stroke="#111827" strokeWidth="2" />
          <rect x="43" y="34" width="10" height="7" rx="2" fill="none" stroke="#111827" strokeWidth="2" />
          <line x1="37" y1="37" x2="43" y2="37" stroke="#111827" strokeWidth="2" />
          <path d="M36 47c2.5 2 5.5 2 8 0" stroke="#fef3c7" strokeWidth="2" fill="none" strokeLinecap="round" />
        </svg>
      );
    case "husky":
      return (
        <svg viewBox="0 0 80 80" className={className}>
          <rect width="80" height="80" fill="#cbd5e1" />
          <polygon points="20,34 25,14 36,28" fill="#475569" />
          <polygon points="60,34 55,14 44,28" fill="#475569" />
          <circle cx="40" cy="43" r="20" fill="#475569" />
          <path d="M24 44c0-10 8-16 16-16s16 6 16 16c0 10-7 17-16 17s-16-7-16-17z" fill="#f8fafc" />
          <circle cx="33" cy="40" r="2.5" fill="#0284c7" />
          <circle cx="47" cy="40" r="2.5" fill="#0284c7" />
          <ellipse cx="40" cy="47" rx="4" ry="3" fill="#0f172a" />
          <path d="M36 52c2 2 6 2 8 0" stroke="#0f172a" strokeWidth="2" fill="none" strokeLinecap="round" />
        </svg>
      );
    case "penguin":
      return (
        <svg viewBox="0 0 80 80" className={className}>
          <rect width="80" height="80" fill="#bae6fd" />
          <ellipse cx="40" cy="46" rx="22" ry="26" fill="#0f172a" />
          <ellipse cx="40" cy="50" rx="15" ry="18" fill="#f8fafc" />
          <circle cx="32" cy="36" r="3" fill="#ffffff" />
          <circle cx="48" cy="36" r="3" fill="#ffffff" />
          <circle cx="32" cy="36" r="1.5" fill="#0f172a" />
          <circle cx="48" cy="36" r="1.5" fill="#0f172a" />
          <polygon points="35,42 45,42 40,48" fill="#f59e0b" />
        </svg>
      );
    case "gamer-boy":
      return (
        <svg viewBox="0 0 80 80" className={className}>
          <rect width="80" height="80" fill="#ddd6fe" />
          <path d="M16 76c3-16 14-22 24-22s21 6 24 22" fill="#4f46e5" />
          <circle cx="40" cy="38" r="16" fill="#fde2d0" />
          <path d="M21 34c2-13 10-20 19-20s17 7 19 20l-8-4-11-3-11 3-8 4z" fill="#312e81" />
          <path d="M20 38a20 20 0 0 1 40 0" stroke="#1e293b" strokeWidth="4" fill="none" />
          <rect x="17" y="34" width="6" height="12" rx="3" fill="#4f46e5" />
          <rect x="57" y="34" width="6" height="12" rx="3" fill="#4f46e5" />
          <circle cx="34" cy="40" r="2.3" fill="#1e293b" />
          <circle cx="46" cy="40" r="2.3" fill="#1e293b" />
          <path d="M36 47c3 2 5 2 8 0" stroke="#e11d48" strokeWidth="2" fill="none" strokeLinecap="round" />
        </svg>
      );
    case "pink-anime":
      return (
        <svg viewBox="0 0 80 80" className={className}>
          <rect width="80" height="80" fill="#fbcfe8" />
          <path d="M16 76c3-16 14-22 24-22s21 6 24 22" fill="#db2777" />
          <circle cx="40" cy="38" r="16" fill="#ffe4d6" />
          <path d="M19 38c1-16 10-25 21-25s20 9 21 25c-6-8-13-11-21-11s-15 3-21 11z" fill="#f472b6" />
          <circle cx="34" cy="39" r="2.5" fill="#1e293b" />
          <circle cx="46" cy="39" r="2.5" fill="#1e293b" />
          <path d="M36 46c2.5 2 5.5 2 8 0" stroke="#be185d" strokeWidth="2" fill="none" strokeLinecap="round" />
        </svg>
      );
    case "cat-noir":
      return (
        <svg viewBox="0 0 80 80" className={className}>
          <rect width="80" height="80" fill="#334155" />
          <polygon points="22,35 24,14 38,26" fill="#0f172a" />
          <polygon points="58,35 56,14 42,26" fill="#0f172a" />
          <circle cx="40" cy="43" r="19" fill="#0f172a" />
          <circle cx="33" cy="40" r="3.2" fill="#facc15" />
          <circle cx="47" cy="40" r="3.2" fill="#facc15" />
          <circle cx="33" cy="40" r="1.4" fill="#0f172a" />
          <circle cx="47" cy="40" r="1.4" fill="#0f172a" />
          <polygon points="38,46 42,46 40,49" fill="#f472b6" />
        </svg>
      );
  }
}

interface VoiceAvatarProps {
  name: string;
  avatar: AvatarStyle;
  isSpeaking: boolean;
  isMuted: boolean;
  isDeafened?: boolean;
  isYou?: boolean;
  size?: "sm" | "md" | "lg";
  onClick?: () => void;
}

export function VoiceAvatar({
  name,
  avatar,
  isSpeaking,
  isMuted,
  isDeafened,
  isYou,
  size = "md",
  onClick,
}: VoiceAvatarProps) {
  const dim =
    size === "lg"
      ? "w-20 h-20"
      : size === "sm"
      ? "w-9 h-9"
      : "w-13 h-13";

  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative flex flex-col items-center cursor-pointer focus-visible:outline-none"
    >
      <div className="relative">
        {isSpeaking && !isMuted && (
          <span className="absolute -inset-1 rounded-full border-2 border-emerald-400 animate-voice-ring pointer-events-none" />
        )}
        <div
          className={`${dim} rounded-full overflow-hidden transition-transform duration-150 group-hover:scale-105 ${
            isSpeaking && !isMuted
              ? "ring-[3px] ring-emerald-400 shadow-[0_0_20px_rgba(16,185,129,0.45)]"
              : isYou
              ? "ring-2 ring-indigo-400"
              : "ring-2 ring-white/25"
          }`}
        >
          <AvatarGraphic style={avatar} />
        </div>
        {(isMuted || isDeafened) && (
          <span className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-rose-600 border-2 border-[#0B0E14] flex items-center justify-center text-white">
            {isDeafened ? (
              <Headphones className="w-2.5 h-2.5" />
            ) : (
              <MicOff className="w-2.5 h-2.5" />
            )}
          </span>
        )}
      </div>
      {size !== "sm" && (
        <span
          className={`mt-1.5 px-2 py-0.5 rounded-md text-[11px] font-semibold max-w-[100px] truncate ${
            isYou
              ? "bg-indigo-600 text-white"
              : "bg-[#0B0E14]/85 text-slate-100 border border-white/10"
          }`}
        >
          {isYou ? `${name} (You)` : name}
        </span>
      )}
    </button>
  );
}
