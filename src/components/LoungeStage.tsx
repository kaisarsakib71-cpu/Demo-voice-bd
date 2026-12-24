import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AudioLines,
  Compass,
  Headphones,
  HeadphoneOff,
  Lock,
  Maximize2,
  Menu,
  MessageCircle,
  Mic,
  MicOff,
  Minus,
  Phone,
  PhoneOff,
  Play,
  Plus,
  Send,
  ShieldCheck,
  Shuffle,
  SlidersHorizontal,
  X,
} from "lucide-react";
import type {
  ChatMessage,
  PeerAudioMetrics,
  PeerState,
  RoomMeta,
  RoomSeatCoord,
  UserProfile,
} from "@/src/types/voice";
import { AvatarGraphic, VoiceAvatar } from "@/src/components/AvatarSvg";

const WORLD_W = 2048;
const WORLD_H = 1152;
const MAX_SCALE = 1.45;

// 4 Central Circular Sofa Talk Slots + 8 Side/Outer Listener Slots
const LOUNGE_SEATS: RoomSeatCoord[] = [
  // 4 Central Sofa Talk Slots (Mic On)
  { id: "talk-1", x: 34.5, y: 53.5, label: "Talk 1", role: "talk" },
  { id: "talk-2", x: 42.5, y: 47, label: "Talk 2", role: "talk" },
  { id: "talk-3", x: 52.5, y: 47, label: "Talk 3", role: "talk" },
  { id: "talk-4", x: 60.5, y: 53.5, label: "Talk 4", role: "talk" },

  // 8 Side / Outer Listener Slots (Muted Listen Mode)
  { id: "listen-1", x: 11, y: 68, label: "Side Sofa", role: "listen" },
  { id: "listen-2", x: 18.5, y: 65, label: "Side Sofa", role: "listen" },
  { id: "listen-3", x: 51, y: 27, label: "Beanbag", role: "listen" },
  { id: "listen-4", x: 58, y: 25.5, label: "Beanbag", role: "listen" },
  { id: "listen-5", x: 65, y: 29, label: "Beanbag", role: "listen" },
  { id: "listen-6", x: 72, y: 32.5, label: "Beanbag", role: "listen" },
  { id: "listen-7", x: 73.5, y: 71, label: "Rug Seat", role: "listen" },
  { id: "listen-8", x: 83, y: 75.5, label: "Rug Seat", role: "listen" },
];

interface LoungeStageProps {
  room: RoomMeta;
  totalOnline: number;
  inVoiceCall: boolean;
  myPeerId: string | null;
  profile: UserProfile;
  peers: PeerState[];
  peerMetrics: Record<string, PeerAudioMetrics>;
  micActive: boolean;
  isMuted: boolean;
  isDeafened: boolean;
  isSpeaking: boolean;
  micLevel: number;
  micError: string | null;
  pushToTalk: boolean;
  pttPressed: boolean;
  chatMessages: ChatMessage[];
  onEnableMic: () => void;
  onToggleMute: () => void;
  onToggleDeafen: () => void;
  onDisconnectVoice: () => void;
  onReconnectVoice: () => void;
  onSelectSeat: (seatId: string | null) => void;
  onOpenRoomsModal: () => void;
  onOpenMobileMenu: () => void;
  onOpenSettings: () => void;
  onOpenProfile: () => void;
  onSendChat: (text: string) => void;
}

export function LoungeStage({
  room,
  totalOnline,
  inVoiceCall,
  myPeerId,
  profile,
  peers,
  peerMetrics,
  micActive,
  isMuted,
  isDeafened,
  isSpeaking,
  micLevel,
  micError,
  pushToTalk,
  pttPressed,
  chatMessages,
  onEnableMic,
  onToggleMute,
  onToggleDeafen,
  onDisconnectVoice,
  onReconnectVoice,
  onSelectSeat,
  onOpenRoomsModal,
  onOpenMobileMenu,
  onOpenSettings,
  onOpenProfile,
  onSendChat,
}: LoungeStageProps) {
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState("");

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [fitScale, setFitScale] = useState(0.5);
  const [scale, setScale] = useState(0.5);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  const scaleRef = useRef(scale);
  scaleRef.current = scale;
  const panRef = useRef(pan);
  panRef.current = pan;
  const fitScaleRef = useRef(fitScale);
  fitScaleRef.current = fitScale;
  const initializedRef = useRef(false);

  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const dragStateRef = useRef<{
    moved: boolean;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    pinchDist: number;
    pinchScale: number;
    pinchWorldX: number;
    pinchWorldY: number;
  }>({
    moved: false,
    startX: 0,
    startY: 0,
    originX: 0,
    originY: 0,
    pinchDist: 0,
    pinchScale: 1,
    pinchWorldX: 0,
    pinchWorldY: 0,
  });

  const computeFitScale = useCallback(() => {
    const el = viewportRef.current;
    if (!el) return 0.5;
    const vw = el.clientWidth || window.innerWidth;
    const vh = el.clientHeight || window.innerHeight;
    return Math.max(0.14, Math.min(vw / WORLD_W, vh / WORLD_H));
  }, []);

  const computeCoverScale = useCallback(() => {
    const el = viewportRef.current;
    if (!el) return 0.65;
    const vw = el.clientWidth || window.innerWidth;
    const vh = el.clientHeight || window.innerHeight;
    return Math.max(0.14, Math.min(MAX_SCALE, Math.max(vw / WORLD_W, vh / WORLD_H)));
  }, []);

  const clampView = useCallback((x: number, y: number, s: number) => {
    const el = viewportRef.current;
    if (!el) return { x, y };
    const vw = el.clientWidth;
    const vh = el.clientHeight;
    const scaledW = WORLD_W * s;
    const scaledH = WORLD_H * s;

    const clampedX =
      scaledW <= vw
        ? (vw - scaledW) / 2
        : Math.max(vw - scaledW, Math.min(0, x));
    const clampedY =
      scaledH <= vh
        ? (vh - scaledH) / 2
        : Math.max(vh - scaledH, Math.min(0, y));

    return { x: clampedX, y: clampedY };
  }, []);

  const resetToFullRoom = useCallback(() => {
    const fs = computeFitScale();
    fitScaleRef.current = fs;
    setFitScale(fs);
    setScale(fs);
    const centered = clampView(0, 0, fs);
    setPan(centered);
  }, [clampView, computeFitScale]);

  const zoomAtPoint = useCallback(
    (nextScaleRaw: number, anchorClientX?: number, anchorClientY?: number) => {
      const el = viewportRef.current;
      if (!el) return;
      const minS = fitScaleRef.current;
      const nextS = Math.max(minS, Math.min(MAX_SCALE, nextScaleRaw));
      const rect = el.getBoundingClientRect();
      const cx = anchorClientX !== undefined ? anchorClientX - rect.left : rect.width / 2;
      const cy = anchorClientY !== undefined ? anchorClientY - rect.top : rect.height / 2;

      const curS = scaleRef.current;
      const curPan = panRef.current;
      const worldX = (cx - curPan.x) / curS;
      const worldY = (cy - curPan.y) / curS;

      const rawX = cx - worldX * nextS;
      const rawY = cy - worldY * nextS;

      setScale(nextS);
      setPan(clampView(rawX, rawY, nextS));
    },
    [clampView]
  );

  const centerOnSofa = useCallback(() => {
    const el = viewportRef.current;
    if (!el) return;
    const vw = el.clientWidth;
    const vh = el.clientHeight;
    const coverScale = computeCoverScale();
    const rawX = vw / 2 - WORLD_W * 0.48 * coverScale;
    const rawY = vh / 2 - WORLD_H * 0.50 * coverScale;
    setScale(coverScale);
    setPan(clampView(rawX, rawY, coverScale));
  }, [clampView, computeCoverScale]);

  const coverScaleRef = useRef(0.65);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;

    const handleResize = () => {
      const vw = el.clientWidth;
      const vh = el.clientHeight;
      if (vw <= 0 || vh <= 0) return;

      const prevCover = coverScaleRef.current;
      const nextFit = computeFitScale();
      const nextCover = computeCoverScale();
      fitScaleRef.current = nextFit;
      coverScaleRef.current = nextCover;
      setFitScale(nextFit);

      if (!initializedRef.current) {
        initializedRef.current = true;
        const rawX = vw / 2 - WORLD_W * 0.48 * nextCover;
        const rawY = vh / 2 - WORLD_H * 0.50 * nextCover;
        setScale(nextCover);
        setPan(clampView(rawX, rawY, nextCover));
        return;
      }

      const wasAtCover = Math.abs(scaleRef.current - prevCover) < 0.025;
      const targetScale = wasAtCover
        ? nextCover
        : Math.max(nextFit, Math.min(MAX_SCALE, scaleRef.current));
      setScale(targetScale);
      setPan((prev) => clampView(prev.x, prev.y, targetScale));
    };

    handleResize();
    const ro = new ResizeObserver(handleResize);
    ro.observe(el);
    window.addEventListener("resize", handleResize);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", handleResize);
    };
  }, [clampView, computeCoverScale, computeFitScale]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    const target = e.target as HTMLElement;
    if (target.closest("input, textarea, form, aside")) return;

    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = Array.from(activePointersRef.current.values());

    if (pts.length === 1) {
      dragStateRef.current = {
        ...dragStateRef.current,
        moved: false,
        startX: e.clientX,
        startY: e.clientY,
        originX: panRef.current.x,
        originY: panRef.current.y,
      };
    } else if (pts.length === 2 && viewportRef.current) {
      const rect = viewportRef.current.getBoundingClientRect();
      const midX = (pts[0].x + pts[1].x) / 2 - rect.left;
      const midY = (pts[0].y + pts[1].y) / 2 - rect.top;
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
      dragStateRef.current.moved = true;
      dragStateRef.current.pinchDist = dist;
      dragStateRef.current.pinchScale = scaleRef.current;
      dragStateRef.current.pinchWorldX = (midX - panRef.current.x) / scaleRef.current;
      dragStateRef.current.pinchWorldY = (midY - panRef.current.y) / scaleRef.current;
      setIsDragging(true);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!activePointersRef.current.has(e.pointerId)) return;
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = Array.from(activePointersRef.current.values());

    if (pts.length === 2 && viewportRef.current) {
      const rect = viewportRef.current.getBoundingClientRect();
      const midX = (pts[0].x + pts[1].x) / 2 - rect.left;
      const midY = (pts[0].y + pts[1].y) / 2 - rect.top;
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
      const ratio = dist / (dragStateRef.current.pinchDist || dist);
      const nextS = Math.max(
        fitScaleRef.current,
        Math.min(MAX_SCALE, dragStateRef.current.pinchScale * ratio)
      );
      const rawX = midX - dragStateRef.current.pinchWorldX * nextS;
      const rawY = midY - dragStateRef.current.pinchWorldY * nextS;
      setScale(nextS);
      setPan(clampView(rawX, rawY, nextS));
      return;
    }

    if (pts.length === 1) {
      const dx = e.clientX - dragStateRef.current.startX;
      const dy = e.clientY - dragStateRef.current.startY;

      if (!dragStateRef.current.moved && Math.hypot(dx, dy) > 6) {
        dragStateRef.current.moved = true;
        setIsDragging(true);
      }

      if (dragStateRef.current.moved) {
        setPan(
          clampView(
            dragStateRef.current.originX + dx,
            dragStateRef.current.originY + dy,
            scaleRef.current
          )
        );
      }
    }
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    activePointersRef.current.delete(e.pointerId);
    if (activePointersRef.current.size === 1) {
      const remaining = Array.from(activePointersRef.current.values())[0];
      dragStateRef.current.startX = remaining.x;
      dragStateRef.current.startY = remaining.y;
      dragStateRef.current.originX = panRef.current.x;
      dragStateRef.current.originY = panRef.current.y;
    } else if (activePointersRef.current.size === 0) {
      setIsDragging(false);
      setTimeout(() => {
        dragStateRef.current.moved = false;
      }, 0);
    }
  };

  const handleClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (dragStateRef.current.moved) {
      e.stopPropagation();
      e.preventDefault();
    }
  };

  const handleSubmitChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    onSendChat(chatInput);
    setChatInput("");
  };

  const talkOccupantsCount = peers.filter((p) => p.seatId?.startsWith("talk-")).length;
  const isZoomedIn = scale > fitScale + 0.04;
  const isCompactOverview = scale < 0.44;
  // Counter-scale seat anchors cleanly so seats never vanish when zoomed out or collide on mobile
  const seatCounterScale = isCompactOverview
    ? 0.56 / scale
    : Math.min(1.4, Math.max(0.85, 0.72 / scale));

  return (
    <div
      ref={viewportRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUpOrCancel}
      onPointerCancel={handlePointerUpOrCancel}
      onClickCapture={handleClickCapture}
      onWheel={(e) => {
        e.preventDefault();
        const zoomFactor = e.deltaY < 0 ? 1.12 : 0.89;
        zoomAtPoint(scaleRef.current * zoomFactor, e.clientX, e.clientY);
      }}
      style={{ touchAction: "none", overscrollBehavior: "none" }}
      className={`relative flex-1 min-h-0 overflow-hidden bg-[#1a1433] select-none ${
        isZoomedIn ? (isDragging ? "cursor-grabbing" : "cursor-grab") : "cursor-default"
      }`}
    >
      {/* Ambient blurred full-bleed backdrop fills letterbox areas cleanly on portrait mobile */}
      <img
        src="/src/assets/images/lounge_clean_backdrop_1798153470800.jpg"
        alt=""
        aria-hidden="true"
        draggable={false}
        className="absolute inset-0 w-full h-full object-cover scale-125 blur-2xl opacity-55 pointer-events-none"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-[#16112e]/70 via-transparent to-[#130e27]/85 pointer-events-none" />

      {/* ================================================================== */}
      {/* ZOOMABLE & PANNABLE FULL-ROOM WORLD (Default: Full Room Fit)       */}
      {/* ================================================================== */}
      <div
        style={{
          width: `${WORLD_W}px`,
          height: `${WORLD_H}px`,
          transformOrigin: "0 0",
          transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${scale})`,
        }}
        className="relative will-change-transform rounded-none sm:rounded-lg shadow-[0_20px_70px_rgba(0,0,0,0.55)]"
      >
        <img
          src="/src/assets/images/lounge_clean_backdrop_1798153470800.jpg"
          alt="Stranger Lounge spatial room"
          draggable={false}
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover pointer-events-none"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-slate-950/10 via-transparent to-slate-950/20 pointer-events-none" />

        {/* Central 4 Talk Slots + 8 Side Listener Slots locked to exact room furniture */}
        {LOUNGE_SEATS.map((seat) => {
          const occupant = peers.find((p) => p.seatId === seat.id);
          const isMine = occupant?.peerId === myPeerId;
          const metric = occupant ? peerMetrics[occupant.peerId] : undefined;
          const speaking = occupant
            ? isMine
              ? isSpeaking && !isMuted
              : Boolean(metric?.remoteSpeaking || occupant.isSpeaking)
            : false;

          const isTalkSlot = seat.role === "talk";

          return (
            <div
              key={seat.id}
              style={{
                left: `${seat.x}%`,
                top: `${seat.y}%`,
                transform: `translate(-50%, -50%) scale(${seatCounterScale})`,
              }}
              className="absolute z-10 origin-center"
            >
              {occupant ? (
                <VoiceAvatar
                  name={occupant.displayName}
                  avatar={occupant.avatar}
                  isSpeaking={speaking}
                  isMuted={isMine ? isMuted : occupant.isMuted}
                  isDeafened={isMine ? isDeafened : occupant.isDeafened}
                  isYou={isMine}
                  size={isCompactOverview ? "sm" : "md"}
                  onClick={() => {
                    if (isMine && isTalkSlot) {
                      onToggleMute();
                    }
                  }}
                />
              ) : (
                <button
                  type="button"
                  onClick={() => onSelectSeat(seat.id)}
                  title={
                    isTalkSlot
                      ? `Sit in ${seat.label} (Mic On)`
                      : `Sit in ${seat.label} (Listen Only)`
                  }
                  className="group flex flex-col items-center cursor-pointer"
                >
                  <div
                    className={`${
                      isCompactOverview ? "w-9 h-9" : "w-11 h-11"
                    } rounded-full border-2 border-dashed backdrop-blur-md flex items-center justify-center text-white transition-all shadow-[0_8px_22px_rgba(0,0,0,0.45)] group-hover:scale-110 ${
                      isTalkSlot
                        ? "border-amber-200/95 bg-indigo-950/60 group-hover:border-amber-300 group-hover:bg-amber-500/40"
                        : "border-white/80 bg-slate-950/50 group-hover:border-sky-300 group-hover:bg-sky-500/35"
                    }`}
                  >
                    {isTalkSlot ? (
                      <Plus className={`${isCompactOverview ? "w-4 h-4" : "w-5 h-5"} stroke-[2.5]`} />
                    ) : (
                      <Headphones className={`${isCompactOverview ? "w-3.5 h-3.5" : "w-4 h-4"} opacity-90`} />
                    )}
                  </div>
                  {!isCompactOverview && (
                    <span
                      className={`mt-1 px-2 py-0.5 rounded-lg text-[10px] font-semibold whitespace-nowrap transition-opacity ${
                        isTalkSlot
                          ? "bg-slate-950/80 text-amber-100 opacity-90"
                          : "bg-slate-950/75 text-slate-200 opacity-0 group-hover:opacity-100"
                      }`}
                    >
                      {isTalkSlot ? seat.label : "Listen"}
                    </span>
                  )}
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* ================================================================== */}
      {/* MOBILE & TABLET FLOATING HUD (< lg)                                */}
      {/* ================================================================== */}
      <div className="lg:hidden absolute inset-0 z-20 flex flex-col justify-between px-3 pt-3 pb-3.5 pointer-events-none">
        <div className="space-y-2 pointer-events-auto">
          <div className="px-2.5 py-2 rounded-full bg-slate-950/40 backdrop-blur-2xl border border-white/25 shadow-[0_12px_32px_rgba(15,23,42,0.28)] flex items-center justify-between gap-2.5">
            <button
              type="button"
              onClick={onOpenMobileMenu}
              className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 border border-white/20 text-white flex items-center justify-center shrink-0 cursor-pointer transition-colors"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="min-w-0 flex-1">
              <div className="font-bold text-[15px] text-white leading-tight truncate">
                {room.name}
              </div>
              <div className="flex items-center gap-1.5 text-[11.5px] font-medium text-white/90 mt-0.5">
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    inVoiceCall ? "bg-emerald-400" : "bg-rose-400"
                  }`}
                />
                <span className="font-mono tabular-nums">{totalOnline}</span>
                <span>online</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{talkOccupantsCount}/4 talk</span>
              </div>
            </div>

            <button
              type="button"
              onClick={onOpenRoomsModal}
              className="px-3.5 py-2.5 rounded-2xl bg-gradient-to-r from-[#ffaa64] via-[#ffc078] to-[#f48fb1] hover:brightness-105 active:scale-[0.98] text-slate-900 font-bold text-xs shadow-md flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-all"
            >
              <Shuffle className="w-3.5 h-3.5" />
              <span>Join Room</span>
            </button>
          </div>

          <div className="px-3.5 py-2 rounded-2xl bg-white/88 backdrop-blur-2xl border border-white shadow-[0_10px_28px_rgba(15,23,42,0.18)] flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-indigo-100 flex items-center justify-center text-indigo-600 shrink-0">
                <AudioLines className="w-4 h-4" />
              </div>
              <div className="min-w-0 leading-tight">
                <div className="text-[12.5px] font-bold text-slate-900 truncate">
                  Welcome to {room.name}!
                </div>
                <div className="text-[11px] font-medium text-slate-600 truncate">
                  {isZoomedIn
                    ? "Drag to pan · Pinch or tap Full to zoom out"
                    : "4 central talk seats · Outer seats to listen"}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setChatOpen((v) => !v)}
              className={`px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                chatOpen
                  ? "bg-indigo-600 border-indigo-500 text-white"
                  : "bg-white/90 hover:bg-white border-slate-200/80 text-slate-800"
              }`}
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>Chat</span>
              {chatMessages.length > 0 && (
                <span className="font-mono tabular-nums text-[10.5px] opacity-80">
                  {chatMessages.length}
                </span>
              )}
            </button>
          </div>

          {(micError || pushToTalk) && (
            <div className="flex justify-center">
              {micError ? (
                <div className="px-3.5 py-2 rounded-2xl bg-slate-950/85 backdrop-blur-xl border border-rose-500/40 text-rose-200 text-xs font-medium shadow-lg flex items-center gap-2.5">
                  <span>{micError}</span>
                  <button
                    type="button"
                    onClick={onEnableMic}
                    className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-bold shrink-0 cursor-pointer"
                  >
                    Retry
                  </button>
                </div>
              ) : (
                <div className="px-3 py-1 rounded-full bg-slate-950/75 backdrop-blur-xl border border-white/15 text-[11px] text-slate-200 flex items-center gap-2">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      pttPressed ? "bg-emerald-400" : "bg-slate-400"
                    }`}
                  />
                  <span>Hold Spacebar to talk</span>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-col items-center gap-2 pointer-events-auto">
          {/* Mobile Zoom Out / Full View / Zoom In Bar */}
          <div className="flex items-center gap-1 px-2 py-1 rounded-full bg-slate-950/70 backdrop-blur-xl border border-white/15 text-white shadow-lg">
            <button
              type="button"
              onClick={() => zoomAtPoint(scaleRef.current * 0.8)}
              disabled={!isZoomedIn}
              className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-white/15 disabled:opacity-35 cursor-pointer"
              aria-label="Zoom out"
              title="Zoom Out"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={resetToFullRoom}
              className="px-2.5 h-8 rounded-full text-[11px] font-semibold hover:bg-white/15 flex items-center gap-1 cursor-pointer whitespace-nowrap"
              title="Fit full room"
            >
              <Maximize2 className="w-3 h-3 text-amber-300" />
              <span>{isZoomedIn ? "Full View" : "Full"}</span>
            </button>
            <button
              type="button"
              onClick={() => zoomAtPoint(scaleRef.current * 1.28)}
              disabled={scale >= MAX_SCALE - 0.02}
              className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-white/15 disabled:opacity-35 cursor-pointer"
              aria-label="Zoom in"
              title="Zoom In"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            {isZoomedIn && (
              <button
                type="button"
                onClick={centerOnSofa}
                className="px-2 h-8 rounded-full text-[11px] font-semibold hover:bg-white/15 flex items-center gap-1 cursor-pointer whitespace-nowrap border-l border-white/15 ml-0.5 pl-2.5"
                title="Focus Central Sofa"
              >
                <Compass className="w-3 h-3 text-sky-300" />
                <span>Sofa</span>
              </button>
            )}
          </div>

          {/* Bottom Floating Black Glass Call Menu Control Dock with Disconnect */}
          <div className="w-full max-w-md rounded-3xl bg-slate-950/82 backdrop-blur-2xl border border-white/15 shadow-[0_18px_45px_rgba(0,0,0,0.65)] px-3 py-2 flex items-center justify-between gap-2 text-white">
            <button
              type="button"
              onClick={onOpenProfile}
              className="flex items-center gap-2.5 min-w-0 hover:bg-white/10 px-1.5 py-1 rounded-2xl transition-colors cursor-pointer"
              title="Edit profile"
            >
              <div
                className={`w-9 h-9 rounded-full overflow-hidden shrink-0 ${
                  inVoiceCall && isSpeaking && !isMuted
                    ? "ring-2 ring-emerald-400"
                    : "ring-1 ring-white/25"
                }`}
              >
                <AvatarGraphic style={profile.avatar} />
              </div>
              <div className="min-w-0 text-left">
                <div className="text-xs font-bold text-white truncate">
                  {profile.displayName}
                </div>
                <div
                  className={`text-[10.5px] font-mono tabular-nums truncate ${
                    !inVoiceCall ? "text-rose-300" : "text-slate-300"
                  }`}
                >
                  {!inVoiceCall
                    ? "Disconnected"
                    : room.id === "hangout"
                    ? "Listening"
                    : !micActive
                    ? "Tap mic"
                    : isDeafened
                    ? "Deafened"
                    : isMuted
                    ? "Muted"
                    : `Live · ${micLevel}%`}
                </div>
              </div>
            </button>

            <div className="flex items-center gap-1.5 shrink-0">
              {inVoiceCall ? (
                <>
                  <button
                    type="button"
                    onClick={onToggleMute}
                    title={
                      room.id === "hangout"
                        ? "Switch to Talk Seat & Unmute"
                        : isMuted || !micActive
                        ? "Unmute / Enable Mic"
                        : "Mute Mic"
                    }
                    className={`w-10 h-10 rounded-2xl flex items-center justify-center transition-all cursor-pointer ${
                      isMuted || !micActive
                        ? "bg-white/12 border border-white/15 text-rose-300 hover:bg-white/20"
                        : "bg-emerald-500/25 border border-emerald-400/40 text-emerald-300 hover:bg-emerald-500/35"
                    }`}
                  >
                    {isMuted || !micActive ? (
                      <MicOff className="w-4.5 h-4.5" />
                    ) : (
                      <Mic className="w-4.5 h-4.5" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={onToggleDeafen}
                    title={isDeafened ? "Undeafen" : "Deafen"}
                    className={`w-10 h-10 rounded-2xl flex items-center justify-center border transition-all cursor-pointer ${
                      isDeafened
                        ? "bg-amber-500/25 border-amber-400/40 text-amber-300"
                        : "bg-white/10 border-white/10 text-slate-200 hover:bg-white/15"
                    }`}
                  >
                    {isDeafened ? (
                      <HeadphoneOff className="w-4.5 h-4.5" />
                    ) : (
                      <Headphones className="w-4.5 h-4.5" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={onOpenSettings}
                    title="Voice Settings"
                    className="w-10 h-10 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/10 text-slate-200 flex items-center justify-center transition-all cursor-pointer"
                  >
                    <SlidersHorizontal className="w-4.5 h-4.5" />
                  </button>

                  <button
                    type="button"
                    onClick={onDisconnectVoice}
                    title="Disconnect from call"
                    aria-label="Disconnect from call"
                    className="w-10 h-10 rounded-2xl bg-rose-600/90 hover:bg-rose-500 border border-rose-400/40 text-white flex items-center justify-center shadow-md transition-all cursor-pointer"
                  >
                    <PhoneOff className="w-4.5 h-4.5" />
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    title="Voice Settings"
                    className="w-10 h-10 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/10 text-slate-200 flex items-center justify-center transition-all cursor-pointer"
                  >
                    <SlidersHorizontal className="w-4.5 h-4.5" />
                  </button>

                  <button
                    type="button"
                    onClick={onReconnectVoice}
                    className="px-3.5 h-10 rounded-2xl bg-emerald-600 hover:bg-emerald-500 border border-emerald-400/40 text-white text-xs font-bold flex items-center gap-1.5 shadow-md transition-all cursor-pointer whitespace-nowrap"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    <span>Connect</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ================================================================== */}
      {/* DESKTOP FLOATING HUD (>= lg)                                       */}
      {/* ================================================================== */}
      <div className="hidden lg:block absolute top-3.5 inset-x-4 z-20 pointer-events-none">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2 pointer-events-auto">
            {inVoiceCall && !micActive && room.id === "home" && (
              <button
                type="button"
                onClick={onEnableMic}
                className="px-3.5 py-2 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-lg flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Mic className="w-3.5 h-3.5" />
                <span>Enable Mic</span>
              </button>
            )}

            <div className="flex items-center gap-0.5 px-1.5 py-1 rounded-2xl bg-slate-950/75 backdrop-blur-xl border border-white/15 text-white shadow-lg">
              <button
                type="button"
                onClick={() => zoomAtPoint(scaleRef.current * 0.82)}
                disabled={!isZoomedIn}
                className="p-1.5 rounded-xl hover:bg-white/15 disabled:opacity-35 cursor-pointer"
                title="Zoom Out"
                aria-label="Zoom out"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={resetToFullRoom}
                className="px-2 py-1 rounded-xl text-[11px] font-semibold hover:bg-white/15 flex items-center gap-1 cursor-pointer whitespace-nowrap"
                title="Fit Full Background Room"
              >
                <Maximize2 className="w-3 h-3 text-amber-300" />
                <span>Full Room</span>
              </button>
              <button
                type="button"
                onClick={() => zoomAtPoint(scaleRef.current * 1.24)}
                disabled={scale >= MAX_SCALE - 0.02}
                className="p-1.5 rounded-xl hover:bg-white/15 disabled:opacity-35 cursor-pointer"
                title="Zoom In"
                aria-label="Zoom in"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            {isZoomedIn && (
              <button
                type="button"
                onClick={centerOnSofa}
                className="px-3 py-2 rounded-2xl bg-slate-950/75 hover:bg-slate-950/90 backdrop-blur-xl border border-white/15 text-white text-xs font-semibold shadow-lg flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Compass className="w-3.5 h-3.5 text-amber-300" />
                <span>Center Sofa</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-white/88 backdrop-blur-xl border border-white shadow-[0_12px_32px_rgba(15,23,42,0.18)] pointer-events-auto">
            <div className="w-9 h-9 rounded-xl bg-indigo-100 flex items-center justify-center text-indigo-600 shrink-0">
              <AudioLines className="w-5 h-5" />
            </div>
            <div className="leading-tight">
              <div className="text-[13.5px] font-bold text-slate-900">
                Welcome to {room.name}!
              </div>
              <div className="text-[11.5px] font-medium text-slate-600">
                {talkOccupantsCount}/4 central talk seats · Scroll or pinch to zoom
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 pointer-events-auto">
            <button
              type="button"
              onClick={() => setChatOpen((v) => !v)}
              className={`px-3.5 py-2 rounded-2xl backdrop-blur-xl border text-xs font-semibold shadow-lg flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                chatOpen
                  ? "bg-indigo-600 border-indigo-500 text-white"
                  : "bg-white/88 hover:bg-white border-white text-slate-900"
              }`}
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>Chat</span>
              {chatMessages.length > 0 && (
                <span className="font-mono tabular-nums text-[11px] opacity-80">
                  ({chatMessages.length})
                </span>
              )}
            </button>
          </div>
        </div>

        {(micError || pushToTalk) && (
          <div className="mt-2.5 flex justify-center pointer-events-auto">
            {micError ? (
              <div className="px-4 py-2 rounded-2xl bg-rose-600/95 text-white text-xs font-medium shadow-lg flex items-center gap-3">
                <span>{micError}</span>
                <button
                  type="button"
                  onClick={onEnableMic}
                  className="px-2.5 py-1 rounded-lg bg-white text-rose-700 font-bold shrink-0 cursor-pointer"
                >
                  Retry Mic
                </button>
              </div>
            ) : pushToTalk ? (
              <div className="px-3.5 py-1.5 rounded-2xl bg-white/90 backdrop-blur-xl border border-white text-xs font-medium text-slate-800 shadow-md flex items-center gap-2">
                <span
                  className={`w-2 h-2 rounded-full ${
                    pttPressed ? "bg-emerald-500" : "bg-slate-400"
                  }`}
                />
                <span>
                  Push-to-Talk active — hold{" "}
                  <kbd className="font-mono px-1.5 py-0.5 bg-slate-200 rounded text-slate-900">
                    Space
                  </kbd>{" "}
                  to speak
                </span>
              </div>
            ) : null}
          </div>
        )}
      </div>

      {/* Desktop Bottom-Left Real Online Counter */}
      <div className="hidden lg:flex absolute left-4 bottom-4 z-20 px-3.5 py-2 rounded-2xl bg-white/90 backdrop-blur-xl border border-white shadow-lg items-center gap-2 text-xs text-slate-800 pointer-events-auto">
        <span
          className={`w-2 h-2 rounded-full shrink-0 ${
            inVoiceCall ? "bg-emerald-500" : "bg-rose-500"
          }`}
        />
        <span>
          <strong className="font-mono tabular-nums text-slate-900">
            {totalOnline}
          </strong>{" "}
          online right now
        </span>
      </div>

      {/* Desktop Right Floating Voice Chat / Join Your Room Card */}
      {!chatOpen && (
        <div className="hidden lg:flex flex-col items-center text-center w-[216px] absolute right-5 top-[58%] -translate-y-1/2 z-20 rounded-3xl bg-white/90 backdrop-blur-2xl border border-white shadow-[0_20px_50px_rgba(15,23,42,0.28)] p-5 pointer-events-auto">
          <div className="flex items-center gap-2 text-slate-900 font-bold text-[15px]">
            <AudioLines className="w-5 h-5 text-indigo-600" />
            <span>Voice Chat</span>
          </div>
          <p className="text-[12px] text-slate-600 font-medium mt-1.5 leading-snug">
            Join a central talk seat or side listener spot!
          </p>
          <button
            type="button"
            onClick={onOpenRoomsModal}
            className="mt-4 w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#ffaa64] via-[#ffc078] to-[#f4a4c6] hover:brightness-105 active:scale-[0.98] text-slate-900 font-bold text-[13px] shadow-md flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5 fill-slate-900" />
            <span>Join Your Room</span>
          </button>
          <span className="mt-2.5 text-[11px] text-slate-500 font-medium">
            Stranger Lounge or Just Listen
          </span>
        </div>
      )}

      {/* Slide-over Frosted Room Chat Drawer */}
      {chatOpen && (
        <aside className="absolute right-3 sm:right-4 top-28 lg:top-16 bottom-24 lg:bottom-4 w-[310px] max-w-[calc(100vw-1.5rem)] z-30 rounded-3xl bg-white/94 backdrop-blur-2xl border border-white shadow-2xl flex flex-col overflow-hidden text-slate-900">
          <div className="px-4 h-12 border-b border-slate-200/80 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <MessageCircle className="w-4 h-4 text-indigo-600" />
              <span>Room Chat</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Live</span>
              </span>
              <button
                type="button"
                onClick={() => setChatOpen(false)}
                className="p-1 rounded-lg hover:bg-slate-200/60 text-slate-500 cursor-pointer"
                aria-label="Close chat"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
            {chatMessages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-3 text-xs text-slate-500">
                <p className="text-slate-700 font-semibold mb-1">No messages yet</p>
                <p>
                  Say hello to everyone in {room.name}. Messages encrypt peer-to-peer when connected.
                </p>
              </div>
            ) : (
              chatMessages.map((m) => (
                <div key={m.id} className="text-sm">
                  <div className="flex items-center gap-2 text-xs">
                    <span
                      className={`font-bold ${
                        m.senderId === myPeerId ? "text-indigo-600" : "text-slate-900"
                      }`}
                    >
                      {m.senderName}
                    </span>
                    <span className="text-slate-400 font-mono tabular-nums">
                      {new Date(m.timestamp).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                    {m.encrypted && <Lock className="w-3 h-3 text-emerald-600" />}
                  </div>
                  <p className="text-slate-700 text-[13px] mt-0.5 break-words leading-snug">
                    {m.text}
                  </p>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={handleSubmitChat}
            className="p-3 border-t border-slate-200/80 flex items-center gap-2 shrink-0 bg-white/60"
          >
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Write a message..."
              maxLength={350}
              className="flex-1 bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-indigo-500"
            />
            <button
              type="submit"
              disabled={!chatInput.trim()}
              className="p-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white cursor-pointer"
              aria-label="Send message"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </aside>
      )}
    </div>
  );
}
