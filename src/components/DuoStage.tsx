import React, { useEffect, useState } from "react";
import {
  Check,
  Copy,
  Flag,
  Headphones,
  Loader2,
  Lock,
  Mic,
  MicOff,
  PhoneOff,
  Send,
  ShieldCheck,
  SkipForward,
  Sparkles,
  UserCheck,
  Volume2,
} from "lucide-react";
import type {
  ChatMessage,
  DuoMatchInfo,
  PeerAudioMetrics,
  RevealedProfilePayload,
  UserProfile,
} from "@/src/types/voice";
import { VoiceAvatar } from "@/src/components/AvatarSvg";

const ICEBREAKERS = [
  "What song or soundtrack have you been replaying lately?",
  "If you could teleport anywhere for dinner tonight, where would you go?",
  "Night owl or early bird — when are you most active?",
  "What game, anime, or show are you currently hooked on?",
  "Share one unpopular opinion or random fun fact!",
];

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

interface DuoStageProps {
  isSearching: boolean;
  match: DuoMatchInfo | null;
  profile: UserProfile;
  myPeerId: string | null;
  partnerRevealed: RevealedProfilePayload | null;
  activeIcebreaker: string | null;
  peerMetrics: Record<string, PeerAudioMetrics>;
  micActive: boolean;
  isMuted: boolean;
  isDeafened: boolean;
  isSpeaking: boolean;
  queueCount: number;
  chatMessages: ChatMessage[];
  onCancelSearch: () => void;
  onNextStranger: () => void;
  onEndCall: () => void;
  onToggleMute: () => void;
  onRevealProfile: () => void;
  onSendIcebreaker: (text: string) => void;
  onPeerVolumeChange: (peerId: string, volume: number) => void;
  onOpenE2EE: () => void;
  onOpenReport: () => void;
  onSendChat: (text: string) => void;
}

export function DuoStage({
  isSearching,
  match,
  profile,
  myPeerId,
  partnerRevealed,
  activeIcebreaker,
  peerMetrics,
  micActive,
  isMuted,
  isDeafened,
  isSpeaking,
  queueCount,
  chatMessages,
  onCancelSearch,
  onNextStranger,
  onEndCall,
  onToggleMute,
  onRevealProfile,
  onSendIcebreaker,
  onPeerVolumeChange,
  onOpenE2EE,
  onOpenReport,
  onSendChat,
}: DuoStageProps) {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [iRevealed, setIRevealed] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [chatInput, setChatInput] = useState("");

  useEffect(() => {
    if (!match) {
      setElapsedSeconds(0);
      setIRevealed(false);
      return;
    }
    const start = match.matchedAt;
    const tick = () => {
      setElapsedSeconds(Math.max(0, Math.floor((Date.now() - start) / 1000)));
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [match]);

  const partnerMetric = match ? peerMetrics[match.partner.peerId] : undefined;
  const partnerSpeaking = Boolean(partnerMetric?.remoteSpeaking);
  const partnerVol = partnerMetric?.localVolume ?? 100;

  const handleCopyInvite = () => {
    navigator.clipboard?.writeText(window.location.origin).catch(() => {});
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleRevealClick = () => {
    if (iRevealed) return;
    setIRevealed(true);
    onRevealProfile();
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    onSendChat(chatInput);
    setChatInput("");
  };

  if (isSearching && !match) {
    return (
      <div className="relative flex-1 flex items-center justify-center p-6 overflow-hidden bg-[#0B0E14]">
        <img
          src="/src/assets/images/duo_call_backdrop_1798117068140.jpg"
          alt="Private voice studio"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-50"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0B0E14]/80 via-[#0B0E14]/65 to-[#0B0E14]/90" />

        <div className="relative z-10 max-w-md w-full rounded-2xl bg-[#11151F]/95 border border-white/10 p-7 text-center shadow-2xl">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
            <Loader2 className="w-7 h-7 animate-spin" />
          </div>
          <h2 className="text-xl font-bold text-white mt-4">
            Searching for an online stranger
          </h2>
          <p className="text-sm text-slate-400 mt-2 leading-relaxed">
            You are in the live matchmaking queue. As soon as another real person clicks{" "}
            <strong className="text-slate-200">Random 1-on-1 Call</strong>, you will connect with end-to-end encryption.
          </p>
          <div className="mt-4 text-xs text-slate-400 font-mono tabular-nums">
            Queue active · {queueCount} waiting
          </div>

          <div className="mt-6 flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              onClick={handleCopyInvite}
              className="flex-1 py-2.5 px-4 rounded-lg bg-[#1A202E] hover:bg-[#232B3D] border border-white/10 text-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {copiedLink ? (
                <>
                  <Check className="w-4 h-4 text-emerald-400" />
                  <span>Link Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span>Copy App Link</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onCancelSearch}
              className="flex-1 py-2.5 px-4 rounded-lg bg-rose-600/20 hover:bg-rose-600/30 border border-rose-500/30 text-rose-200 text-xs font-semibold cursor-pointer"
            >
              Back to Voice Rooms
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!match) {
    return null;
  }

  const partnerName = partnerRevealed
    ? partnerRevealed.displayName
    : match.partner.displayName;

  return (
    <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden bg-[#0B0E14]">
      {/* Main 1-on-1 Stage */}
      <div className="relative flex-1 flex flex-col justify-between p-5 sm:p-7 overflow-y-auto">
        <img
          src="/src/assets/images/duo_call_backdrop_1798117068140.jpg"
          alt="Private E2EE voice studio"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0B0E14]/80 via-[#0B0E14]/55 to-[#0B0E14]/90" />

        {/* Header Meta */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-300">
              <span>Private Duo #{match.roomNumber}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-white">
                {formatDuration(elapsedSeconds)}
              </span>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={onOpenE2EE}
                className="inline-flex items-center gap-1 text-emerald-400 hover:underline cursor-pointer"
              >
                <Lock className="w-3 h-3" />
                <span>
                  {partnerMetric?.e2eeMode === "aes-gcm-frame"
                    ? "AES-256-GCM E2EE"
                    : "DTLS-SRTP Encrypted"}
                </span>
              </button>
            </div>
            <h1 className="text-xl font-bold text-white mt-0.5">
              {partnerRevealed ? `You & ${partnerName}` : "1-on-1 Voice Call"}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenE2EE}
              className="px-3 py-1.5 rounded-lg bg-[#11151F]/90 border border-emerald-500/30 text-emerald-300 text-xs font-mono tabular-nums flex items-center gap-1.5 hover:bg-[#182030] cursor-pointer"
              title="Inspect E2EE Safety Code"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{partnerMetric?.safetyCode ?? "Verifying keys..."}</span>
            </button>
            <button
              type="button"
              onClick={onOpenReport}
              className="p-2 rounded-lg bg-[#11151F]/90 border border-white/10 text-slate-400 hover:text-rose-400 cursor-pointer"
              title="Report user"
              aria-label="Report user"
            >
              <Flag className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Center Acoustic Pair + Icebreaker */}
        <div className="relative z-10 my-6 flex flex-col items-center">
          {activeIcebreaker && (
            <div className="mb-6 max-w-lg px-4 py-2.5 rounded-xl bg-amber-500/15 border border-amber-400/30 text-amber-100 text-xs sm:text-sm text-center flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
              <span>{activeIcebreaker}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full max-w-2xl">
            {/* Local User Card */}
            <div className="rounded-2xl bg-[#11151F]/90 backdrop-blur-md border border-white/10 p-6 flex flex-col items-center text-center">
              <VoiceAvatar
                name={profile.displayName}
                avatar={profile.avatar}
                isSpeaking={isSpeaking && !isMuted}
                isMuted={isMuted || !micActive}
                isDeafened={isDeafened}
                isYou
                size="lg"
              />
              <div className="mt-3 text-sm font-semibold text-white">
                {profile.displayName}
              </div>
              <div className="text-xs text-slate-400 mt-0.5">
                {!micActive ? "Mic off" : isMuted ? "Muted" : isSpeaking ? "Speaking" : "Connected"}
              </div>
            </div>

            {/* Partner Card */}
            <div className="rounded-2xl bg-[#11151F]/90 backdrop-blur-md border border-white/10 p-6 flex flex-col items-center text-center">
              <VoiceAvatar
                name={partnerName}
                avatar={partnerRevealed ? partnerRevealed.avatar : match.partner.avatar}
                isSpeaking={partnerSpeaking}
                isMuted={false}
                size="lg"
              />
              <div className="mt-3 text-sm font-semibold text-white">
                {partnerName}
              </div>
              <div className="text-xs text-slate-400 mt-0.5 font-mono tabular-nums">
                {partnerMetric?.connectionState === "connected"
                  ? `Connected · ${partnerMetric.rttMs ?? "--"}ms · ${partnerMetric.bitrateKbps ?? "--"} kbps`
                  : `WebRTC: ${partnerMetric?.connectionState ?? "connecting"}`}
              </div>

              {/* Partner Volume Control */}
              <div className="mt-4 w-full flex items-center gap-2 text-xs text-slate-400">
                <Volume2 className="w-3.5 h-3.5 shrink-0" />
                <input
                  type="range"
                  min={0}
                  max={200}
                  value={partnerVol}
                  onChange={(e) =>
                    onPeerVolumeChange(match.partner.peerId, Number(e.target.value))
                  }
                  className="w-full accent-indigo-500 h-1.5 cursor-pointer"
                />
                <span className="font-mono tabular-nums w-9 text-right">
                  {partnerVol}%
                </span>
              </div>

              {partnerRevealed && (
                <div className="mt-3 w-full pt-3 border-t border-white/10 text-left text-xs">
                  <div className="font-semibold text-indigo-300">
                    {partnerRevealed.handle}
                  </div>
                  <p className="text-slate-300 mt-1 leading-snug">
                    {partnerRevealed.bio}
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="mt-4 text-xs text-slate-300">
            Mutual interests: {match.mutualInterests.join(" · ")}
          </div>
        </div>

        {/* Bottom Duo Black Glass Call Control Dock */}
        <div className="relative z-10 flex justify-center">
          <div className="inline-flex flex-wrap items-center justify-center gap-2 p-2 rounded-2xl bg-slate-950/78 backdrop-blur-2xl border border-white/15 shadow-[0_18px_45px_rgba(0,0,0,0.6)]">
            <button
              type="button"
              onClick={onToggleMute}
              className={`px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer ${
                isMuted || !micActive
                  ? "bg-rose-500/30 border border-rose-400/40 text-rose-200"
                  : "bg-white/10 hover:bg-white/15 border border-white/10 text-slate-100"
              }`}
            >
              {isMuted || !micActive ? (
                <MicOff className="w-4 h-4" />
              ) : (
                <Mic className="w-4 h-4 text-emerald-400" />
              )}
              <span>{isMuted || !micActive ? "Unmute Mic" : "Mic Live"}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const pick = ICEBREAKERS[Math.floor(Math.random() * ICEBREAKERS.length)];
                onSendIcebreaker(pick);
              }}
              className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-slate-100 text-xs font-semibold flex items-center gap-2 cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-amber-400" />
              <span>Icebreaker</span>
            </button>

            <button
              type="button"
              onClick={handleRevealClick}
              disabled={iRevealed}
              className={`px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer ${
                iRevealed
                  ? "bg-emerald-500/25 border border-emerald-400/40 text-emerald-200"
                  : "bg-white/10 hover:bg-white/15 border border-white/10 text-slate-100"
              }`}
            >
              <UserCheck className="w-4 h-4" />
              <span>{iRevealed ? "Profile Shared" : "Reveal Profile"}</span>
            </button>

            <button
              type="button"
              onClick={onNextStranger}
              className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-2 cursor-pointer"
            >
              <SkipForward className="w-4 h-4" />
              <span>Next Stranger</span>
            </button>

            <button
              type="button"
              onClick={onEndCall}
              className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex items-center gap-2 cursor-pointer"
            >
              <PhoneOff className="w-4 h-4" />
              <span>End Call</span>
            </button>
          </div>
        </div>
      </div>

      {/* Right E2EE Text Chat Panel */}
      <aside className="w-full lg:w-[320px] shrink-0 bg-[#11151F] border-t lg:border-t-0 lg:border-l border-white/10 flex flex-col h-[260px] lg:h-full">
        <div className="px-4 h-12 border-b border-white/10 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Headphones className="w-4 h-4 text-indigo-400" />
            <span>Duo Chat</span>
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] text-emerald-400">
            <Lock className="w-3 h-3" />
            <span>E2EE</span>
          </span>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
          {chatMessages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-4 text-xs text-slate-500">
              <p className="text-slate-400 font-medium mb-1">Private 1-on-1 Chat</p>
              <p>Text messages are encrypted peer-to-peer over your WebRTC DataChannel.</p>
            </div>
          ) : (
            chatMessages.map((m) => (
              <div key={m.id} className="text-sm">
                <div className="flex items-center gap-2 text-xs">
                  <span
                    className={`font-semibold ${
                      m.senderId === myPeerId ? "text-indigo-400" : "text-slate-200"
                    }`}
                  >
                    {m.senderName}
                  </span>
                  <span className="text-slate-500 font-mono tabular-nums">
                    {new Date(m.timestamp).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
                <p className="text-slate-300 text-[13.5px] mt-0.5 break-words leading-snug">
                  {m.text}
                </p>
              </div>
            ))
          )}
        </div>

        <form
          onSubmit={handleSendChat}
          className="p-3 border-t border-white/10 flex items-center gap-2 shrink-0"
        >
          <input
            type="text"
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            placeholder="Send encrypted message..."
            maxLength={350}
            className="flex-1 bg-[#181E2B] border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
          />
          <button
            type="submit"
            disabled={!chatInput.trim()}
            className="p-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white cursor-pointer"
            aria-label="Send message"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </aside>
    </div>
  );
}
