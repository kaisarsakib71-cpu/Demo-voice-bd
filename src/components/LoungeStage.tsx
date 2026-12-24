import React, { useState } from "react";
import {
  Check,
  Copy,
  Lock,
  Mic,
  Plus,
  Send,
  ShieldCheck,
  Shuffle,
  Volume2,
} from "lucide-react";
import type {
  ChatMessage,
  PeerAudioMetrics,
  PeerState,
  RoomMeta,
  RoomSeatCoord,
} from "@/src/types/voice";
import { VoiceAvatar } from "@/src/components/AvatarSvg";

const ROOM_SEATS: RoomSeatCoord[] = [
  { id: "seat-1", x: 35, y: 50, label: "Sofa Left" },
  { id: "seat-2", x: 42, y: 47, label: "Sofa Center" },
  { id: "seat-3", x: 49, y: 51, label: "Sofa Right" },
  { id: "seat-4", x: 56, y: 46, label: "Amber Sofa 1" },
  { id: "seat-5", x: 63, y: 49, label: "Amber Sofa 2" },
  { id: "seat-6", x: 25, y: 56, label: "Armchair West" },
  { id: "seat-7", x: 38, y: 67, label: "Lounge Chair" },
  { id: "seat-8", x: 61, y: 64, label: "Window Sofa" },
  { id: "seat-9", x: 70, y: 56, label: "Corner Chair" },
  { id: "seat-10", x: 20, y: 44, label: "Studio Desk" },
  { id: "seat-11", x: 50, y: 34, label: "Mezzanine" },
  { id: "seat-12", x: 77, y: 66, label: "City View" },
];

interface LoungeStageProps {
  room: RoomMeta;
  myPeerId: string | null;
  peers: PeerState[];
  peerMetrics: Record<string, PeerAudioMetrics>;
  micActive: boolean;
  isMuted: boolean;
  isDeafened: boolean;
  isSpeaking: boolean;
  micError: string | null;
  pushToTalk: boolean;
  pttPressed: boolean;
  chatMessages: ChatMessage[];
  onEnableMic: () => void;
  onSelectSeat: (seatId: string | null) => void;
  onStartRandomDuo: () => void;
  onSendChat: (text: string) => void;
}

export function LoungeStage({
  room,
  myPeerId,
  peers,
  peerMetrics,
  micActive,
  isMuted,
  isDeafened,
  isSpeaking,
  micError,
  pushToTalk,
  pttPressed,
  chatMessages,
  onEnableMic,
  onSelectSeat,
  onStartRandomDuo,
  onSendChat,
}: LoungeStageProps) {
  const [chatInput, setChatInput] = useState("");
  const [copiedLink, setCopiedLink] = useState(false);

  const myPeer = peers.find((p) => p.peerId === myPeerId);
  const mySeatId = myPeer?.seatId ?? null;

  const handleCopyInvite = () => {
    const url = `${window.location.origin}/?room=${room.id}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleSubmitChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    onSendChat(chatInput);
    setChatInput("");
  };

  return (
    <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden bg-[#0B0E14]">
      {/* Interactive Visual Voice Stage */}
      <div className="relative flex-1 min-h-[340px] overflow-hidden">
        <img
          src="/src/assets/images/cozy_lounge_stage_1798117068655.jpg"
          alt={`${room.name} voice lounge`}
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0B0E14]/75 via-[#0B0E14]/35 to-[#0B0E14]/90" />

        {/* Stage Info Banner */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 px-5 pt-4">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-300">
              <span>{room.ambientTag}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {peers.length} {peers.length === 1 ? "person" : "people"} connected
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-emerald-400">
                <Lock className="w-3 h-3" />
                E2EE Voice
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight mt-0.5">
              {room.name}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            {!micActive && (
              <button
                type="button"
                onClick={onEnableMic}
                className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Mic className="w-3.5 h-3.5" />
                <span>Enable Microphone</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleCopyInvite}
              className="px-3.5 py-2 rounded-lg bg-[#161B26]/90 hover:bg-[#1E2534] border border-white/15 text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedLink ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Invite Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Invite Link</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Mic Error / Push-to-Talk Notice */}
        {(micError || pushToTalk) && (
          <div className="relative z-10 mx-5 mt-3">
            {micError ? (
              <div className="px-3.5 py-2 rounded-lg bg-rose-950/85 border border-rose-500/40 text-rose-200 text-xs flex items-center justify-between gap-3">
                <span>{micError}</span>
                <button
                  type="button"
                  onClick={onEnableMic}
                  className="px-2.5 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white font-semibold shrink-0 cursor-pointer"
                >
                  Retry Mic
                </button>
              </div>
            ) : pushToTalk ? (
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#161B26]/90 border border-white/15 text-xs text-slate-200">
                <span
                  className={`w-2 h-2 rounded-full ${
                    pttPressed ? "bg-emerald-400" : "bg-slate-500"
                  }`}
                />
                <span>
                  Push-to-Talk active — hold <kbd className="font-mono px-1.5 py-0.5 bg-white/10 rounded">Space</kbd> to speak
                </span>
              </div>
            ) : null}
          </div>
        )}

        {/* Desktop Spatial Lounge Seats */}
        <div className="hidden md:block absolute inset-0 z-10 pointer-events-none">
          {ROOM_SEATS.map((seat) => {
            const occupant = peers.find((p) => p.seatId === seat.id);
            const isMine = occupant?.peerId === myPeerId;
            const metric = occupant ? peerMetrics[occupant.peerId] : undefined;
            const speaking = occupant
              ? isMine
                ? isSpeaking && !isMuted
                : Boolean(metric?.remoteSpeaking || occupant.isSpeaking)
              : false;

            return (
              <div
                key={seat.id}
                style={{ left: `${seat.x}%`, top: `${seat.y}%` }}
                className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-auto"
              >
                {occupant ? (
                  <VoiceAvatar
                    name={occupant.displayName}
                    avatar={occupant.avatar}
                    isSpeaking={speaking}
                    isMuted={isMine ? isMuted : occupant.isMuted}
                    isDeafened={isMine ? isDeafened : occupant.isDeafened}
                    isYou={isMine}
                    onClick={() => {
                      if (isMine) onSelectSeat(null);
                    }}
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => onSelectSeat(seat.id)}
                    title={`Sit at ${seat.label}`}
                    className="group flex flex-col items-center cursor-pointer"
                  >
                    <div className="w-10 h-10 rounded-full border border-dashed border-white/40 bg-[#0B0E14]/55 backdrop-blur-sm flex items-center justify-center text-white/75 group-hover:border-indigo-400 group-hover:bg-indigo-600/40 group-hover:text-white transition-all">
                      <Plus className="w-4 h-4" />
                    </div>
                    <span className="mt-1 px-1.5 py-0.5 rounded bg-[#0B0E14]/80 text-[10px] text-slate-300 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                      {seat.label}
                    </span>
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Mobile Grid of Connected Users & Seats */}
        <div className="md:hidden relative z-10 px-4 pt-4 pb-6 overflow-y-auto max-h-[calc(100%-80px)]">
          <div className="grid grid-cols-3 gap-3">
            {peers.map((peer) => {
              const isMine = peer.peerId === myPeerId;
              const metric = peerMetrics[peer.peerId];
              const speaking = isMine
                ? isSpeaking && !isMuted
                : Boolean(metric?.remoteSpeaking || peer.isSpeaking);
              return (
                <div
                  key={peer.peerId}
                  className="p-3 rounded-xl bg-[#11151F]/85 border border-white/10 flex flex-col items-center"
                >
                  <VoiceAvatar
                    name={peer.displayName}
                    avatar={peer.avatar}
                    isSpeaking={speaking}
                    isMuted={isMine ? isMuted : peer.isMuted}
                    isDeafened={isMine ? isDeafened : peer.isDeafened}
                    isYou={isMine}
                  />
                </div>
              );
            })}
            {!mySeatId && (
              <button
                type="button"
                onClick={() => onSelectSeat("seat-1")}
                className="p-3 rounded-xl border border-dashed border-white/30 bg-[#11151F]/50 flex flex-col items-center justify-center text-slate-300 text-xs gap-1 cursor-pointer"
              >
                <Plus className="w-5 h-5" />
                <span>Take Seat</span>
              </button>
            )}
          </div>
        </div>

        {/* Bottom Empty-Room Helpful Callout when alone */}
        {peers.length <= 1 && (
          <div className="absolute bottom-4 left-5 right-5 z-20 flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#11151F]/90 backdrop-blur-md border border-white/10">
            <div className="text-xs sm:text-sm text-slate-300">
              <strong className="text-white">You are the first one in {room.name}.</strong>{" "}
              Share the Invite Link with a friend or open a second tab to test live E2EE voice right now.
            </div>
            <button
              type="button"
              onClick={onStartRandomDuo}
              className="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Shuffle className="w-3.5 h-3.5" />
              <span>Match Random Stranger</span>
            </button>
          </div>
        )}
      </div>

      {/* Right Channel Panel: Real-Time E2EE Text Chat & Connected Speakers */}
      <aside className="w-full lg:w-[320px] xl:w-[340px] shrink-0 bg-[#11151F] border-t lg:border-t-0 lg:border-l border-white/10 flex flex-col h-[280px] lg:h-full">
        <div className="px-4 h-12 border-b border-white/10 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Volume2 className="w-4 h-4 text-indigo-400" />
            <span>Room Chat</span>
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] text-emerald-400">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Live</span>
          </span>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
          {chatMessages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-4 text-xs text-slate-500">
              <p className="text-slate-400 font-medium mb-1">No messages yet</p>
              <p>
                Say hello to everyone in {room.name}. Messages use encrypted WebRTC DataChannels when peers are connected.
              </p>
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
                  {m.encrypted && (
                    <Lock className="w-3 h-3 text-emerald-400" aria-label="End-to-end encrypted" />
                  )}
                </div>
                <p className="text-slate-300 text-[13.5px] mt-0.5 break-words leading-snug">
                  {m.text}
                </p>
              </div>
            ))
          )}
        </div>

        <form
          onSubmit={handleSubmitChat}
          className="p-3 border-t border-white/10 flex items-center gap-2 shrink-0"
        >
          <input
            type="text"
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            placeholder={`Message #${room.name.toLowerCase().replace(/\s+/g, "-")}`}
            maxLength={350}
            className="flex-1 bg-[#181E2B] border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
          />
          <button
            type="submit"
            disabled={!chatInput.trim()}
            className="p-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white transition-colors cursor-pointer"
            aria-label="Send message"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </aside>
    </div>
  );
}
