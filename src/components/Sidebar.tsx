import React, { useState } from "react";
import {
  Headphones,
  HeadphoneOff,
  HelpCircle,
  Lock,
  Mic,
  MicOff,
  PhoneOff,
  Radio,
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

interface SidebarProps {
  rooms: RoomMeta[];
  activeRoomId: RoomId | null;
  viewMode: ViewMode;
  totalOnline: number;
  queueCount: number;
  wsConnected: boolean;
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
  onSelectRoom: (roomId: RoomId) => void;
  onStartRandomDuo: () => void;
  onToggleMute: () => void;
  onToggleDeafen: () => void;
  onPeerVolumeChange: (peerId: string, volume: number) => void;
  onOpenProfile: () => void;
  onOpenSettings: () => void;
  onOpenE2EEInfo: () => void;
  onOpenHelp: () => void;
  onDisconnectVoice: () => void;
}

export function Sidebar({
  rooms,
  activeRoomId,
  viewMode,
  totalOnline,
  queueCount,
  wsConnected,
  myPeerId,
  profile,
  roomPeers,
  peerMetrics,
  micActive,
  isMuted,
  isDeafened,
  isSpeaking,
  micLevel,
  isSearchingDuo,
  mobileOpen,
  onCloseMobile,
  onSelectRoom,
  onStartRandomDuo,
  onToggleMute,
  onToggleDeafen,
  onPeerVolumeChange,
  onOpenProfile,
  onOpenSettings,
  onOpenE2EEInfo,
  onOpenHelp,
  onDisconnectVoice,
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

  const content = (
    <div className="flex flex-col h-full bg-[#11151F] text-slate-200 border-r border-white/10">
      {/* Brand Header */}
      <div className="flex items-center justify-between px-4 h-14 border-b border-white/10 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white shrink-0">
            <Radio className="w-4 h-4" />
          </div>
          <span className="font-bold text-[15px] tracking-tight text-white truncate">
            Stranger Lounge
          </span>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
          aria-label="Close navigation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Scrollable Channels & Live Participants */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        {/* 1-on-1 Random Match Action */}
        <div>
          <div className="px-2 mb-2 flex items-center justify-between text-[11px] font-semibold text-slate-400">
            <span>Direct Matchmaking</span>
            <span className="font-mono tabular-nums text-slate-400">
              {totalOnline} online
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              onStartRandomDuo();
              onCloseMobile();
            }}
            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
              viewMode === "duo" || isSearchingDuo
                ? "bg-indigo-600 text-white"
                : "bg-[#192030] hover:bg-[#222B40] text-slate-100 border border-white/10"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Shuffle className="w-4 h-4 shrink-0" />
              <span className="whitespace-nowrap">Random 1-on-1 Call</span>
            </span>
            {queueCount > 0 && (
              <span className="text-xs font-mono tabular-nums text-amber-300">
                {queueCount} waiting
              </span>
            )}
          </button>
        </div>

        {/* Voice Channels */}
        <div>
          <div className="px-2 mb-2 flex items-center justify-between text-[11px] font-semibold text-slate-400">
            <span>Voice Channels</span>
            <span>{rooms.length} rooms</span>
          </div>
          <div className="space-y-1">
            {rooms.map((room) => {
              const isActive = viewMode === "lounge" && activeRoomId === room.id;
              return (
                <button
                  key={room.id}
                  type="button"
                  onClick={() => {
                    onSelectRoom(room.id);
                    onCloseMobile();
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-[13.5px] font-medium transition-colors cursor-pointer ${
                    isActive
                      ? "bg-white/10 text-white"
                      : "text-slate-400 hover:bg-white/5 hover:text-slate-200"
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Volume2
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? "text-emerald-400" : "text-slate-500"
                      }`}
                    />
                    <span className="truncate">{room.name}</span>
                  </span>
                  <span className="text-xs font-mono tabular-nums text-slate-400 shrink-0">
                    {room.onlineCount}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Live Participants in Current Voice Channel (Discord-style!) */}
        {viewMode === "lounge" && activeRoomId && (
          <div>
            <div className="px-2 mb-2 flex items-center justify-between text-[11px] font-semibold text-slate-400">
              <span className="flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" />
                <span>In This Channel</span>
              </span>
              <span className="font-mono tabular-nums">{roomPeers.length}</span>
            </div>

            {roomPeers.length === 0 ? (
              <div className="px-3 py-2 text-xs text-slate-500">
                Connecting to channel...
              </div>
            ) : (
              <div className="space-y-1">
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
                      className="rounded-lg hover:bg-white/5 transition-colors"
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
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className={`w-7 h-7 rounded-full overflow-hidden shrink-0 ${
                              speaking
                                ? "ring-2 ring-emerald-400"
                                : "ring-1 ring-white/15"
                            }`}
                          >
                            <AvatarGraphic style={peer.avatar} />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[13px] font-medium text-slate-200 truncate">
                              {isMe ? `${peer.displayName} (You)` : peer.displayName}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0 text-slate-400">
                          {!isMe && metric?.e2eeMode === "aes-gcm-frame" && (
                            <Lock className="w-3 h-3 text-emerald-400" />
                          )}
                          {(isMe ? isDeafened : peer.isDeafened) ? (
                            <HeadphoneOff className="w-3.5 h-3.5 text-rose-400" />
                          ) : (isMe ? isMuted : peer.isMuted) ? (
                            <MicOff className="w-3.5 h-3.5 text-rose-400" />
                          ) : null}
                        </div>
                      </button>

                      {!isMe && showVol && (
                        <div className="px-3 pb-2 pt-1 flex items-center gap-2 text-xs text-slate-400">
                          <Volume2 className="w-3.5 h-3.5 shrink-0" />
                          <input
                            type="range"
                            min={0}
                            max={200}
                            value={vol}
                            onChange={(e) =>
                              onPeerVolumeChange(peer.peerId, Number(e.target.value))
                            }
                            className="w-full accent-indigo-500 h-1.5 cursor-pointer"
                          />
                          <span className="font-mono tabular-nums w-9 text-right">
                            {vol}%
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Quick Utilities */}
        <div className="pt-2 border-t border-white/10 space-y-1">
          <button
            type="button"
            onClick={() => {
              onOpenSettings();
              onCloseMobile();
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium text-slate-400 hover:bg-white/5 hover:text-slate-200 cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>Voice &amp; Audio Settings</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onOpenHelp();
              onCloseMobile();
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium text-slate-400 hover:bg-white/5 hover:text-slate-200 cursor-pointer"
          >
            <HelpCircle className="w-4 h-4" />
            <span>How Voice &amp; E2EE Works</span>
          </button>
        </div>
      </div>

      {/* Discord-Style Live Voice Status & User Dock */}
      <div className="border-t border-white/10 bg-[#0D1018] shrink-0">
        {/* Connection & E2EE Telemetry Bar */}
        <div className="px-3 py-2 border-b border-white/5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onOpenE2EEInfo}
            className="flex items-center gap-2 min-w-0 text-left hover:opacity-85 cursor-pointer"
          >
            <ShieldCheck
              className={`w-4 h-4 shrink-0 ${
                wsConnected ? "text-emerald-400" : "text-amber-400"
              }`}
            />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-emerald-400 truncate">
                {wsConnected ? "Voice Connected" : "Reconnecting..."}
              </div>
              <div className="text-[11px] text-slate-400 font-mono tabular-nums truncate">
                {hasFrameE2EE ? "E2EE AES-GCM" : "DTLS-SRTP"}
                {avgRtt !== null && !Number.isNaN(avgRtt) ? ` · ${avgRtt}ms` : ""}
              </div>
            </div>
          </button>

          {viewMode === "duo" && (
            <button
              type="button"
              onClick={onDisconnectVoice}
              title="Leave Call"
              className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/15 cursor-pointer"
            >
              <PhoneOff className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Local User & Mic/Deafen Controls */}
        <div className="px-3 py-2.5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onOpenProfile}
            className="flex items-center gap-2.5 min-w-0 text-left hover:bg-white/5 p-1 -ml-1 rounded-lg transition-colors cursor-pointer"
            title="Edit profile & avatar"
          >
            <div
              className={`w-9 h-9 rounded-full overflow-hidden shrink-0 ${
                isSpeaking && !isMuted
                  ? "ring-2 ring-emerald-400"
                  : "ring-1 ring-white/20"
              }`}
            >
              <AvatarGraphic style={profile.avatar} />
            </div>
            <div className="min-w-0">
              <div className="text-[13px] font-semibold text-white truncate">
                {profile.displayName}
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                {!micActive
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
              className={`p-2 rounded-lg transition-colors cursor-pointer ${
                isMuted || !micActive
                  ? "bg-rose-500/15 text-rose-400 hover:bg-rose-500/25"
                  : "text-slate-300 hover:bg-white/10 hover:text-white"
              }`}
            >
              {isMuted || !micActive ? (
                <MicOff className="w-4 h-4" />
              ) : (
                <Mic className="w-4 h-4" />
              )}
            </button>
            <button
              type="button"
              onClick={onToggleDeafen}
              title={isDeafened ? "Undeafen" : "Deafen"}
              className={`p-2 rounded-lg transition-colors cursor-pointer ${
                isDeafened
                  ? "bg-rose-500/15 text-rose-400 hover:bg-rose-500/25"
                  : "text-slate-300 hover:bg-white/10 hover:text-white"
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
              className="p-2 rounded-lg text-slate-300 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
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
      <aside className="hidden lg:block w-[264px] shrink-0 h-full">{content}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/65 backdrop-blur-sm"
            onClick={onCloseMobile}
          />
          <aside className="relative w-[280px] max-w-[85vw] h-full z-10 shadow-2xl">
            {content}
          </aside>
        </div>
      )}
    </>
  );
}
