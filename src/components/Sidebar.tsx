import React, { useState } from "react";
import {
  Crown,
  Headphones,
  HeadphoneOff,
  HelpCircle,
  Home,
  Lock,
  Mic,
  MicOff,
  Phone,
  PhoneOff,
  Settings,
  ShieldCheck,
  Shuffle,
  SlidersHorizontal,
  Users,
  Volume2,
  X,
} from "lucide-react";
import type {
  PeerAudioMetrics,
  PeerState,
  RoomId,
  RoomMeta,
  UserProfile,
  ViewMode,
} from "@/src/types/voice";
import { AvatarGraphic } from "@/src/components/AvatarSvg";

function BrandWaveLogo({ className = "w-8 h-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 28" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="slWaveGrad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#fb923c" />
          <stop offset="50%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#818cf8" />
        </linearGradient>
      </defs>
      <path
        d="M5 18c3.5-8 8.5-8 12 0s8.5 8 12 0 8.5-8 14 0"
        stroke="url(#slWaveGrad)"
        strokeWidth="5"
        strokeLinecap="round"
      />
    </svg>
  );
}

interface SidebarProps {
  rooms: RoomMeta[];
  activeRoomId: RoomId | null;
  viewMode: ViewMode;
  totalOnline: number;
  queueCount: number;
  wsConnected: boolean;
  inVoiceCall: boolean;
  myPeerId: string | null;
  profile: UserProfile;
  roomPeers: PeerState[];
  peerMetrics: Record<string, PeerAudioMetrics>;
  micActive: boolean;
  isMuted: boolean;
  isDeafened: boolean;
  isSpeaking: boolean;
  micLevel: number;
  isSearchingDuo: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onSelectRoom: (roomId: RoomId, autoMute?: boolean) => void;
  onOpenRoomsModal: () => void;
  onStartRandomDuo: () => void;
  onToggleMute: () => void;
  onToggleDeafen: () => void;
  onPeerVolumeChange: (peerId: string, volume: number) => void;
  onOpenProfile: () => void;
  onOpenSettings: () => void;
  onOpenE2EEInfo: () => void;
  onOpenHelp: () => void;
  onDisconnectVoice: () => void;
  onReconnectVoice: () => void;
}

export function Sidebar({
  activeRoomId,
  viewMode,
  queueCount,
  wsConnected,
  inVoiceCall,
  myPeerId,
  profile,
  roomPeers,
  peerMetrics,
  micActive,
  isMuted,
  isDeafened,
  isSpeaking,
  micLevel,
  mobileOpen,
  onCloseMobile,
  onSelectRoom,
  onOpenRoomsModal,
  onStartRandomDuo,
  onToggleMute,
  onToggleDeafen,
  onPeerVolumeChange,
  onOpenProfile,
  onOpenSettings,
  onOpenE2EEInfo,
  onOpenHelp,
  onDisconnectVoice,
  onReconnectVoice,
}: SidebarProps) {
  const [expandedVolumePeer, setExpandedVolumePeer] = useState<string | null>(null);

  const metricsList = Object.values(peerMetrics);
  const avgRtt =
    metricsList.length > 0
      ? Math.round(
          metricsList
            .map((m) => m.rttMs)
            .filter((v): v is number => v !== null)
            .reduce((acc, v, _, arr) => acc + v / arr.length, 0)
        )
      : null;

  const hasFrameE2EE = metricsList.some((m) => m.e2eeMode === "aes-gcm-frame");

  const isHomeActive = viewMode === "lounge" && activeRoomId === "home";
  const isListenActive = viewMode === "lounge" && activeRoomId === "hangout";

  const content = (
    <div className="flex flex-col h-full bg-gradient-to-b from-[#ebe6f5]/95 via-[#f3e6e9]/94 to-[#f7e7da]/95 backdrop-blur-2xl text-slate-800 border-r border-white/60">
      {/* Brand Header */}
      <div className="flex items-center justify-between px-5 pt-5 pb-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <BrandWaveLogo className="w-9 h-5 shrink-0" />
          <div className="font-bold text-[16px] leading-tight tracking-tight text-slate-900">
            Stranger
            <br />
            Lounge
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-white/50 cursor-pointer"
          aria-label="Close navigation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Scrollable Navigation + Live Participants */}
      <div className="flex-1 overflow-y-auto px-3.5 py-3 space-y-4">
        <nav className="space-y-1">
          <button
            type="button"
            onClick={() => {
              onSelectRoom("home", false);
              onCloseMobile();
            }}
            className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-[14px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
              isHomeActive
                ? "bg-gradient-to-r from-[#ffe0c2] via-[#ffe8d6] to-[#f8d7e8] text-slate-900 border border-white shadow-sm"
                : "text-slate-700 hover:bg-white/45 hover:text-slate-900"
            }`}
          >
            <Home className="w-4.5 h-4.5 shrink-0" />
            <span>Home</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onOpenRoomsModal();
              onCloseMobile();
            }}
            className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-[14px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
              viewMode === "lounge" && activeRoomId !== "home" && activeRoomId !== "hangout"
                ? "bg-gradient-to-r from-[#ffe0c2] via-[#ffe8d6] to-[#f8d7e8] text-slate-900 border border-white shadow-sm"
                : "text-slate-700 hover:bg-white/45 hover:text-slate-900"
            }`}
          >
            <Volume2 className="w-4.5 h-4.5 shrink-0" />
            <span>Voice Rooms</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectRoom("hangout", true);
              onCloseMobile();
            }}
            className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-[14px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
              isListenActive
                ? "bg-gradient-to-r from-[#ffe0c2] via-[#ffe8d6] to-[#f8d7e8] text-slate-900 border border-white shadow-sm"
                : "text-slate-700 hover:bg-white/45 hover:text-slate-900"
            }`}
          >
            <Headphones className="w-4.5 h-4.5 shrink-0" />
            <span>Just Listen</span>
          </button>
        </nav>

        <div className="border-t border-slate-900/10 pt-3 space-y-1">
          <button
            type="button"
            onClick={() => {
              onOpenSettings();
              onCloseMobile();
            }}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-[14px] font-semibold text-slate-700 hover:bg-white/45 hover:text-slate-900 transition-all cursor-pointer whitespace-nowrap"
          >
            <Settings className="w-4.5 h-4.5 shrink-0" />
            <span>Settings</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onOpenHelp();
              onCloseMobile();
            }}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-[14px] font-semibold text-slate-700 hover:bg-white/45 hover:text-slate-900 transition-all cursor-pointer whitespace-nowrap"
          >
            <HelpCircle className="w-4.5 h-4.5 shrink-0" />
            <span>Help</span>
          </button>
        </div>

        {/* Live Connected Users in Channel (with per-user Discord volume slider) */}
        {viewMode === "lounge" && activeRoomId && inVoiceCall && (
          <div className="border-t border-slate-900/10 pt-3">
            <div className="px-2 mb-2 flex items-center justify-between text-[11px] font-semibold text-slate-500">
              <span className="flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" />
                <span>Connected Here</span>
              </span>
              <span className="font-mono tabular-nums text-slate-700">
                {roomPeers.length}
              </span>
            </div>

            <div className="space-y-1 max-h-44 overflow-y-auto pr-0.5">
              {roomPeers.map((peer) => {
                const isMe = peer.peerId === myPeerId;
                const metric = peerMetrics[peer.peerId];
                const speaking = isMe
                  ? isSpeaking && !isMuted
                  : Boolean(metric?.remoteSpeaking || peer.isSpeaking);
                const vol = metric?.localVolume ?? 100;
                const showVol = expandedVolumePeer === peer.peerId;

                return (
                  <div
                    key={peer.peerId}
                    className="rounded-xl bg-white/50 hover:bg-white/75 border border-white/70 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (!isMe) {
                          setExpandedVolumePeer(showVol ? null : peer.peerId);
                        } else {
                          onOpenProfile();
                        }
                      }}
                      className="w-full flex items-center justify-between px-2.5 py-1.5 text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <div
                          className={`w-6.5 h-6.5 rounded-full overflow-hidden shrink-0 ${
                            speaking
                              ? "ring-2 ring-emerald-500"
                              : "ring-1 ring-slate-300"
                          }`}
                        >
                          <AvatarGraphic style={peer.avatar} />
                        </div>
                        <span className="text-xs font-semibold text-slate-800 truncate">
                          {isMe ? `${peer.displayName} (You)` : peer.displayName}
                        </span>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {!isMe && metric?.e2eeMode === "aes-gcm-frame" && (
                          <Lock className="w-3 h-3 text-emerald-600" />
                        )}
                        {(isMe ? isDeafened : peer.isDeafened) ? (
                          <HeadphoneOff className="w-3.5 h-3.5 text-rose-500" />
                        ) : (isMe ? isMuted : peer.isMuted) ? (
                          <MicOff className="w-3.5 h-3.5 text-rose-500" />
                        ) : null}
                      </div>
                    </button>

                    {!isMe && showVol && (
                      <div className="px-2.5 pb-2 pt-0.5 flex items-center gap-2 text-[11px] text-slate-600">
                        <Volume2 className="w-3 h-3 shrink-0" />
                        <input
                          type="range"
                          min={0}
                          max={200}
                          value={vol}
                          onChange={(e) =>
                            onPeerVolumeChange(peer.peerId, Number(e.target.value))
                          }
                          className="w-full accent-indigo-600 h-1 cursor-pointer"
                        />
                        <span className="font-mono tabular-nums w-8 text-right">
                          {vol}%
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Stranger Lounge Promo Card (matches reference screenshot) */}
        <div className="rounded-2xl bg-gradient-to-br from-white/80 via-amber-50/75 to-indigo-100/75 border border-white/90 p-3.5 text-center shadow-sm">
          <div className="mx-auto mb-1.5 w-8 h-8 rounded-xl bg-indigo-500/10 flex items-center justify-center text-indigo-600">
            <Crown className="w-4 h-4" />
          </div>
          <div className="text-[13px] font-bold text-slate-900">Stranger Lounge</div>
          <div className="text-[11px] font-medium text-slate-600 mt-0.5">
            Talk + Chill + Make Friends
          </div>
          <div className="mt-2 flex justify-center">
            <BrandWaveLogo className="w-8 h-4" />
          </div>
          <button
            type="button"
            onClick={() => {
              onStartRandomDuo();
              onCloseMobile();
            }}
            className="mt-2.5 w-full py-1.5 px-3 rounded-xl bg-gradient-to-r from-[#ffaa64] via-[#ffc078] to-[#f4a4c6] hover:brightness-105 text-slate-900 font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
          >
            <Shuffle className="w-3.5 h-3.5" />
            <span>
              {queueCount > 0 ? `Match (${queueCount} waiting)` : "1-on-1 Match"}
            </span>
          </button>
        </div>
      </div>

      {/* Bottom Black Glass Live E2EE Voice & Call Control Dock */}
      <div className="border-t border-white/15 bg-slate-950/85 backdrop-blur-2xl text-white shrink-0">
        <div className="px-3.5 py-2 border-b border-white/10 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onOpenE2EEInfo}
            className="flex items-center gap-2 min-w-0 text-left hover:opacity-85 cursor-pointer"
          >
            <ShieldCheck
              className={`w-4 h-4 shrink-0 ${
                !inVoiceCall
                  ? "text-rose-400"
                  : wsConnected
                  ? "text-emerald-400"
                  : "text-amber-400"
              }`}
            />
            <div className="min-w-0">
              <div
                className={`text-[11.5px] font-bold truncate ${
                  !inVoiceCall ? "text-rose-300" : "text-emerald-400"
                }`}
              >
                {!inVoiceCall
                  ? "Disconnected"
                  : wsConnected
                  ? "Voice Connected"
                  : "Connecting..."}
              </div>
              <div className="text-[10.5px] text-slate-300 font-mono tabular-nums truncate">
                {!inVoiceCall
                  ? "Click Connect or pick a seat"
                  : hasFrameE2EE
                  ? "E2EE AES-GCM"
                  : "DTLS-SRTP"}
                {inVoiceCall && avgRtt !== null && !Number.isNaN(avgRtt)
                  ? ` · ${avgRtt}ms`
                  : ""}
              </div>
            </div>
          </button>

          {inVoiceCall ? (
            <button
              type="button"
              onClick={onDisconnectVoice}
              title="Disconnect from call"
              aria-label="Disconnect from call"
              className="p-1.5 rounded-lg bg-rose-600/80 hover:bg-rose-500 text-white transition-colors cursor-pointer shrink-0"
            >
              <PhoneOff className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onReconnectVoice}
              title="Reconnect voice"
              className="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer shrink-0"
            >
              <Phone className="w-3 h-3" />
              <span>Join</span>
            </button>
          )}
        </div>

        <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onOpenProfile}
            className="flex items-center gap-2 min-w-0 text-left hover:bg-white/10 p-1 -ml-1 rounded-xl transition-colors cursor-pointer"
            title="Edit profile & avatar"
          >
            <div
              className={`w-8.5 h-8.5 rounded-full overflow-hidden shrink-0 ${
                inVoiceCall && isSpeaking && !isMuted
                  ? "ring-2 ring-emerald-400"
                  : "ring-1 ring-white/25"
              }`}
            >
              <AvatarGraphic style={profile.avatar} />
            </div>
            <div className="min-w-0">
              <div className="text-[12.5px] font-bold text-white truncate">
                {profile.displayName}
              </div>
              <div className="text-[10.5px] text-slate-300 truncate">
                {!inVoiceCall
                  ? "Voice off"
                  : !micActive
                  ? "Click mic to talk"
                  : isDeafened
                  ? "Deafened"
                  : isMuted
                  ? "Muted"
                  : `Live · ${micLevel}%`}
              </div>
            </div>
          </button>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onToggleMute}
              title={isMuted ? "Unmute" : "Mute"}
              className={`p-2 rounded-xl transition-colors cursor-pointer ${
                !inVoiceCall || isMuted || !micActive
                  ? "bg-rose-500/25 border border-rose-400/35 text-rose-300 hover:bg-rose-500/35"
                  : "bg-white/10 text-slate-200 hover:bg-white/20"
              }`}
            >
              {!inVoiceCall || isMuted || !micActive ? (
                <MicOff className="w-4 h-4" />
              ) : (
                <Mic className="w-4 h-4" />
              )}
            </button>
            <button
              type="button"
              onClick={onToggleDeafen}
              title={isDeafened ? "Undeafen" : "Deafen"}
              className={`p-2 rounded-xl transition-colors cursor-pointer ${
                isDeafened
                  ? "bg-rose-500/25 border border-rose-400/35 text-rose-300 hover:bg-rose-500/35"
                  : "bg-white/10 text-slate-200 hover:bg-white/20"
              }`}
            >
              {isDeafened ? (
                <HeadphoneOff className="w-4 h-4" />
              ) : (
                <Headphones className="w-4 h-4" />
              )}
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              title="Audio Settings"
              className="p-2 rounded-xl bg-white/10 text-slate-200 hover:bg-white/20 transition-colors cursor-pointer"
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-[244px] shrink-0 h-full z-20">{content}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
            onClick={onCloseMobile}
          />
          <aside className="relative w-[268px] max-w-[84vw] h-full z-10 shadow-2xl">
            {content}
          </aside>
        </div>
      )}
    </>
  );
}
