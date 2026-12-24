import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import express from "express";
import { WebSocket, WebSocketServer } from "ws";
import type { RoomId, AvatarStyle } from "./src/types/voice.ts";

interface ServerRoomDef {
  id: RoomId;
  name: string;
  subtitle: string;
  ambientTag: string;
}

interface ConnectedPeer {
  peerId: string;
  ws: WebSocket;
  displayName: string;
  handle: string;
  avatar: AvatarStyle;
  interests: string[];
  bio: string;
  /** Which UI mode the user picked ("home" = talk, "hangout" = listen) */
  roomId: RoomId | null;
  /** True when user is inside the unified live voice lounge */
  inLounge: boolean;
  seatId: string | null;
  duoRoomId: string | null;
  isMuted: boolean;
  isDeafened: boolean;
  isSpeaking: boolean;
  e2eeFrameCapable: boolean;
  joinedAt: number;
  lastPartnerId: string | null;
  isAlive: boolean;
}

interface DuoSession {
  duoRoomId: string;
  roomNumber: number;
  peerA: string;
  peerB: string;
  revealedBy: Set<string>;
  matchedAt: number;
}

const TALK_SEAT_IDS = ["talk-1", "talk-2", "talk-3", "talk-4"];
const LISTEN_SEAT_IDS = [
  "listen-1",
  "listen-2",
  "listen-3",
  "listen-4",
  "listen-5",
  "listen-6",
  "listen-7",
  "listen-8",
];
const ALL_SEAT_IDS = new Set([...TALK_SEAT_IDS, ...LISTEN_SEAT_IDS]);

const ROOM_DEFS: ServerRoomDef[] = [
  {
    id: "home",
    name: "Stranger Lounge",
    subtitle: "4 central sofa seats where everyone can turn on their mic and talk live!",
    ambientTag: "Mic On · 4 Talk Slots",
  },
  {
    id: "hangout",
    name: "Just Listen",
    subtitle: "Chill on the side sofas & beanbags — muted listener seats around the room.",
    ambientTag: "Listener Mode",
  },
];

const VALID_ROOM_IDS = new Set<RoomId>(ROOM_DEFS.map((r) => r.id));

const peers = new Map<string, ConnectedPeer>();
const duoQueue: string[] = [];
const duoSessions = new Map<string, DuoSession>();

function safeSend(ws: WebSocket, data: unknown): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(data));
  }
}

function serializePeerForRoom(p: ConnectedPeer) {
  return {
    peerId: p.peerId,
    displayName: p.displayName,
    avatar: p.avatar,
    seatId: p.seatId,
    isMuted: p.isMuted,
    isDeafened: p.isDeafened,
    isSpeaking: p.isSpeaking,
    e2eeFrameCapable: p.e2eeFrameCapable,
    joinedAt: p.joinedAt,
  };
}

function getLoungePeers(): ConnectedPeer[] {
  const list: ConnectedPeer[] = [];
  for (const p of peers.values()) {
    if (p.inLounge) {
      list.push(p);
    }
  }
  return list.sort((a, b) => a.joinedAt - b.joinedAt);
}

function getRoomSummaries() {
  const loungePeers = getLoungePeers();
  const talkPeers = loungePeers.filter((p) => p.seatId?.startsWith("talk-"));
  const listenPeers = loungePeers.filter((p) => !p.seatId?.startsWith("talk-"));

  return ROOM_DEFS.map((def) => {
    const count = def.id === "home" ? talkPeers.length : listenPeers.length;
    return {
      ...def,
      onlineCount: count,
      seatedCount: count,
    };
  });
}

function broadcastGlobalSummary(): void {
  const payload = {
    type: "rooms:summary",
    rooms: getRoomSummaries(),
    totalOnline: peers.size,
    queueCount: duoQueue.length,
  };
  for (const p of peers.values()) {
    safeSend(p.ws, payload);
  }
}

function broadcastLoungeState(): void {
  const loungePeers = getLoungePeers();
  const serialized = loungePeers.map(serializePeerForRoom);
  for (const p of loungePeers) {
    safeSend(p.ws, {
      type: "room:state",
      roomId: p.roomId ?? "home",
      peers: serialized,
    });
  }
}

function removeFromQueue(peerId: string): void {
  const idx = duoQueue.indexOf(peerId);
  if (idx !== -1) {
    duoQueue.splice(idx, 1);
  }
}

function leaveCurrentDuo(peer: ConnectedPeer, notifyPartner = true): void {
  if (!peer.duoRoomId) return;
  const session = duoSessions.get(peer.duoRoomId);
  peer.duoRoomId = null;
  if (!session) return;

  const partnerId = session.peerA === peer.peerId ? session.peerB : session.peerA;
  duoSessions.delete(session.duoRoomId);

  if (notifyPartner) {
    const partner = peers.get(partnerId);
    if (partner) {
      partner.duoRoomId = null;
      safeSend(partner.ws, {
        type: "duo:partner-left",
        duoRoomId: session.duoRoomId,
      });
    }
  }
}

function leaveLounge(peer: ConnectedPeer): void {
  if (!peer.inLounge) return;
  peer.inLounge = false;
  peer.roomId = null;
  peer.seatId = null;

  for (const other of getLoungePeers()) {
    safeSend(other.ws, {
      type: "room:peer-left",
      roomId: "home",
      peerId: peer.peerId,
    });
  }
}

function tryMatchDuo(peer: ConnectedPeer): boolean {
  let matchIdx = duoQueue.findIndex((id) => {
    if (id === peer.peerId) return false;
    const candidate = peers.get(id);
    if (!candidate || candidate.ws.readyState !== WebSocket.OPEN) return false;
    return candidate.lastPartnerId !== peer.peerId && peer.lastPartnerId !== id;
  });

  if (matchIdx === -1) {
    matchIdx = duoQueue.findIndex((id) => {
      if (id === peer.peerId) return false;
      const candidate = peers.get(id);
      return Boolean(candidate && candidate.ws.readyState === WebSocket.OPEN);
    });
  }

  if (matchIdx === -1) {
    return false;
  }

  const [partnerId] = duoQueue.splice(matchIdx, 1);
  const partner = peers.get(partnerId);
  if (!partner) return false;

  const duoRoomId = `duo-${crypto.randomUUID().slice(0, 8)}`;
  const roomNumber = Math.floor(1000 + Math.random() * 9000);
  const matchedAt = Date.now();

  peer.duoRoomId = duoRoomId;
  partner.duoRoomId = duoRoomId;
  peer.lastPartnerId = partner.peerId;
  partner.lastPartnerId = peer.peerId;

  const session: DuoSession = {
    duoRoomId,
    roomNumber,
    peerA: partner.peerId,
    peerB: peer.peerId,
    revealedBy: new Set<string>(),
    matchedAt,
  };
  duoSessions.set(duoRoomId, session);

  const partnerInterestSet = new Set(
    partner.interests.map((s) => s.trim().toLowerCase()).filter(Boolean)
  );
  const mutual = peer.interests.filter((item) =>
    partnerInterestSet.has(item.trim().toLowerCase())
  );
  const mutualInterests = mutual.length > 0 ? mutual : ["Live Voice Chat", "Spontaneous Talk"];

  safeSend(partner.ws, {
    type: "duo:matched",
    match: {
      duoRoomId,
      roomNumber,
      initiator: true,
      partner: {
        peerId: peer.peerId,
        displayName: peer.displayName,
        avatar: peer.avatar,
        e2eeFrameCapable: peer.e2eeFrameCapable,
        interests: peer.interests,
      },
      mutualInterests,
      matchedAt,
    },
  });

  safeSend(peer.ws, {
    type: "duo:matched",
    match: {
      duoRoomId,
      roomNumber,
      initiator: false,
      partner: {
        peerId: partner.peerId,
        displayName: partner.displayName,
        avatar: partner.avatar,
        e2eeFrameCapable: partner.e2eeFrameCapable,
        interests: partner.interests,
      },
      mutualInterests,
      matchedAt,
    },
  });

  return true;
}

function sanitizeText(input: unknown, maxLen: number, fallback: string): string {
  if (typeof input !== "string") return fallback;
  const trimmed = input.trim().slice(0, maxLen);
  return trimmed || fallback;
}

function sanitizeInterests(input: unknown): string[] {
  if (!Array.isArray(input)) return ["Music", "Late Night Talk"];
  return input
    .filter((v): v is string => typeof v === "string")
    .map((v) => v.trim().slice(0, 24))
    .filter(Boolean)
    .slice(0, 6);
}

const VALID_AVATARS = new Set<AvatarStyle>([
  "anime-girl-blue",
  "pepe-chill",
  "anime-girl-brown",
  "anime-girl-dark",
  "anime-boy-silver",
  "anime-girl-ribbon",
  "glasses-bro",
  "husky",
  "penguin",
  "gamer-boy",
  "pink-anime",
  "cat-noir",
]);

function sanitizeAvatar(input: unknown): AvatarStyle {
  if (typeof input === "string" && VALID_AVATARS.has(input as AvatarStyle)) {
    return input as AvatarStyle;
  }
  return "anime-boy-silver";
}

function applyProfileUpdate(peer: ConnectedPeer, msg: Record<string, unknown>) {
  if (msg.displayName !== undefined) {
    peer.displayName = sanitizeText(msg.displayName, 24, peer.displayName);
  }
  if (msg.handle !== undefined) {
    peer.handle = sanitizeText(msg.handle, 24, peer.handle);
  }
  if (msg.avatar !== undefined) {
    peer.avatar = sanitizeAvatar(msg.avatar);
  }
  if (msg.interests !== undefined) {
    peer.interests = sanitizeInterests(msg.interests);
  }
  if (msg.bio !== undefined) {
    peer.bio = sanitizeText(msg.bio, 140, peer.bio);
  }
  if (typeof msg.isMuted === "boolean") {
    // Listener seats stay muted
    peer.isMuted = peer.seatId?.startsWith("listen-") ? true : msg.isMuted;
  }
  if (typeof msg.isDeafened === "boolean") {
    peer.isDeafened = msg.isDeafened;
  }
  if (typeof msg.isSpeaking === "boolean") {
    peer.isSpeaking = peer.isMuted ? false : msg.isSpeaking;
  }
  if (typeof msg.e2eeFrameCapable === "boolean") {
    peer.e2eeFrameCapable = msg.e2eeFrameCapable;
  }
}

function assignSeatForMode(
  mode: RoomId,
  takenSeats: Set<string>,
  currentSeat: string | null
): { seatId: string | null; isListener: boolean } {
  if (mode === "hangout") {
    if (currentSeat && currentSeat.startsWith("listen-") && !takenSeats.has(currentSeat)) {
      return { seatId: currentSeat, isListener: true };
    }
    for (const candidate of LISTEN_SEAT_IDS) {
      if (!takenSeats.has(candidate)) {
        return { seatId: candidate, isListener: true };
      }
    }
    return { seatId: null, isListener: true };
  }

  // mode === "home": prefer the 4 central talk seats first; overflow to listener seats if all 4 full
  if (currentSeat && currentSeat.startsWith("talk-") && !takenSeats.has(currentSeat)) {
    return { seatId: currentSeat, isListener: false };
  }
  for (const candidate of TALK_SEAT_IDS) {
    if (!takenSeats.has(candidate)) {
      return { seatId: candidate, isListener: false };
    }
  }
  for (const candidate of LISTEN_SEAT_IDS) {
    if (!takenSeats.has(candidate)) {
      return { seatId: candidate, isListener: true };
    }
  }
  return { seatId: null, isListener: true };
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json());

  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      totalOnline: peers.size,
      queueCount: duoQueue.length,
      rooms: getRoomSummaries(),
    });
  });

  app.get("/api/rooms", (_req, res) => {
    res.json({
      rooms: getRoomSummaries(),
      totalOnline: peers.size,
      queueCount: duoQueue.length,
    });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: "/ws" });

  wss.on("connection", (ws) => {
    const peerId = `u-${crypto.randomUUID().slice(0, 10)}`;
    const defaultNum = Math.floor(100 + Math.random() * 900);

    const peer: ConnectedPeer = {
      peerId,
      ws,
      displayName: `Guest_${defaultNum}`,
      handle: `@guest_${defaultNum}`,
      avatar: "anime-boy-silver",
      interests: ["Music", "Chill"],
      bio: "Hanging out in Stranger Lounge.",
      roomId: null,
      inLounge: false,
      seatId: null,
      duoRoomId: null,
      isMuted: false,
      isDeafened: false,
      isSpeaking: false,
      e2eeFrameCapable: false,
      joinedAt: Date.now(),
      lastPartnerId: null,
      isAlive: true,
    };

    peers.set(peerId, peer);

    safeSend(ws, {
      type: "welcome",
      peerId,
      rooms: getRoomSummaries(),
      totalOnline: peers.size,
      queueCount: duoQueue.length,
    });

    broadcastGlobalSummary();

    ws.on("pong", () => {
      peer.isAlive = true;
    });

    ws.on("message", (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(raw.toString()) as Record<string, unknown>;
      } catch {
        return;
      }

      const type = msg.type;
      if (typeof type !== "string") return;

      if (type === "ping") {
        safeSend(ws, { type: "pong", ts: Date.now() });
        return;
      }

      if (type === "room:join") {
        const requestedMode = msg.roomId as RoomId;
        if (!VALID_ROOM_IDS.has(requestedMode)) return;

        removeFromQueue(peer.peerId);
        leaveCurrentDuo(peer, true);

        if (msg.profile && typeof msg.profile === "object") {
          applyProfileUpdate(peer, msg.profile as Record<string, unknown>);
        }
        if (typeof msg.e2eeFrameCapable === "boolean") {
          peer.e2eeFrameCapable = msg.e2eeFrameCapable;
        }

        const wasInLounge = peer.inLounge;
        peer.inLounge = true;
        peer.roomId = requestedMode;
        if (!wasInLounge) {
          peer.joinedAt = Date.now();
        }

        const others = getLoungePeers().filter((p) => p.peerId !== peer.peerId);
        const takenSeats = new Set(others.map((p) => p.seatId).filter(Boolean) as string[]);

        if (
          typeof msg.seatId === "string" &&
          ALL_SEAT_IDS.has(msg.seatId) &&
          !takenSeats.has(msg.seatId)
        ) {
          peer.seatId = msg.seatId;
          if (msg.seatId.startsWith("listen-")) {
            peer.roomId = "hangout";
            peer.isMuted = true;
            peer.isSpeaking = false;
          } else {
            peer.roomId = "home";
            peer.isMuted = typeof msg.isMuted === "boolean" ? msg.isMuted : false;
          }
        } else {
          const assigned = assignSeatForMode(requestedMode, takenSeats, peer.seatId);
          peer.seatId = assigned.seatId;
          if (assigned.isListener) {
            peer.roomId = "hangout";
            peer.isMuted = true;
            peer.isSpeaking = false;
          } else {
            peer.roomId = "home";
            peer.isMuted = typeof msg.isMuted === "boolean" ? msg.isMuted : false;
          }
        }

        broadcastLoungeState();
        broadcastGlobalSummary();
        return;
      }

      if (type === "room:leave") {
        leaveLounge(peer);
        broadcastGlobalSummary();
        return;
      }

      if (type === "room:seat") {
        if (!peer.inLounge) return;
        const targetSeat = typeof msg.seatId === "string" ? msg.seatId : null;
        if (targetSeat) {
          if (!ALL_SEAT_IDS.has(targetSeat)) return;
          const occupied = getLoungePeers().some(
            (p) => p.peerId !== peer.peerId && p.seatId === targetSeat
          );
          if (occupied) return;
        }

        peer.seatId = targetSeat;
        if (targetSeat?.startsWith("talk-")) {
          peer.roomId = "home";
          peer.isMuted = false;
        } else {
          peer.roomId = "hangout";
          peer.isMuted = true;
          peer.isSpeaking = false;
        }

        const serialized = serializePeerForRoom(peer);
        for (const other of getLoungePeers()) {
          safeSend(other.ws, {
            type: "room:peer-updated",
            roomId: other.roomId ?? "home",
            peer: serialized,
          });
        }
        broadcastGlobalSummary();
        return;
      }

      if (type === "peer:update") {
        applyProfileUpdate(peer, msg);
        if (peer.inLounge) {
          const serialized = serializePeerForRoom(peer);
          for (const other of getLoungePeers()) {
            safeSend(other.ws, {
              type: "room:peer-updated",
              roomId: other.roomId ?? "home",
              peer: serialized,
            });
          }
        }
        if (peer.duoRoomId) {
          const session = duoSessions.get(peer.duoRoomId);
          if (session) {
            const partnerId = session.peerA === peer.peerId ? session.peerB : session.peerA;
            const partner = peers.get(partnerId);
            if (partner) {
              safeSend(partner.ws, {
                type: "duo:peer-updated",
                peer: serializePeerForRoom(peer),
              });
            }
          }
        }
        return;
      }

      if (type === "duo:queue-join") {
        leaveLounge(peer);
        leaveCurrentDuo(peer, true);
        removeFromQueue(peer.peerId);

        if (msg.profile && typeof msg.profile === "object") {
          applyProfileUpdate(peer, msg.profile as Record<string, unknown>);
        }
        if (typeof msg.e2eeFrameCapable === "boolean") {
          peer.e2eeFrameCapable = msg.e2eeFrameCapable;
        }

        const matched = tryMatchDuo(peer);
        if (!matched) {
          duoQueue.push(peer.peerId);
          safeSend(ws, {
            type: "duo:searching",
            queuePosition: duoQueue.length,
            totalOnline: peers.size,
          });
        }
        broadcastGlobalSummary();
        return;
      }

      if (type === "duo:queue-leave") {
        removeFromQueue(peer.peerId);
        broadcastGlobalSummary();
        return;
      }

      if (type === "duo:leave") {
        removeFromQueue(peer.peerId);
        leaveCurrentDuo(peer, true);
        broadcastGlobalSummary();
        return;
      }

      if (type === "duo:reveal-request") {
        if (!peer.duoRoomId) return;
        const session = duoSessions.get(peer.duoRoomId);
        if (!session) return;
        session.revealedBy.add(peer.peerId);

        const partnerId = session.peerA === peer.peerId ? session.peerB : session.peerA;
        const partner = peers.get(partnerId);
        if (partner) {
          safeSend(partner.ws, {
            type: "duo:profile-revealed",
            profile: {
              peerId: peer.peerId,
              displayName: peer.displayName,
              handle: peer.handle,
              avatar: peer.avatar,
              bio: peer.bio,
              interests: peer.interests,
            },
          });
        }
        return;
      }

      if (type === "duo:icebreaker") {
        if (!peer.duoRoomId) return;
        const session = duoSessions.get(peer.duoRoomId);
        if (!session) return;
        const text = sanitizeText(msg.text, 180, "");
        if (!text) return;
        for (const id of [session.peerA, session.peerB]) {
          const target = peers.get(id);
          if (target) {
            safeSend(target.ws, {
              type: "duo:icebreaker",
              fromPeerId: peer.peerId,
              text,
            });
          }
        }
        return;
      }

      if (type === "chat:send") {
        const text = sanitizeText(msg.text, 400, "");
        if (!text) return;
        const chatMsg = {
          id: sanitizeText(msg.id, 40, crypto.randomUUID()),
          senderId: peer.peerId,
          senderName: peer.displayName,
          text,
          timestamp: Date.now(),
          encrypted: false,
        };

        if (peer.inLounge) {
          for (const target of getLoungePeers()) {
            safeSend(target.ws, {
              type: "chat:message",
              scope: "room",
              message: chatMsg,
            });
          }
        } else if (peer.duoRoomId) {
          const session = duoSessions.get(peer.duoRoomId);
          if (session) {
            for (const id of [session.peerA, session.peerB]) {
              const target = peers.get(id);
              if (target) {
                safeSend(target.ws, {
                  type: "chat:message",
                  scope: "duo",
                  message: chatMsg,
                });
              }
            }
          }
        }
        return;
      }

      if (type === "rtc:signal") {
        const targetPeerId = msg.targetPeerId;
        const signalType = msg.signalType;
        if (typeof targetPeerId !== "string" || typeof signalType !== "string") return;

        const target = peers.get(targetPeerId);
        if (!target) return;

        const sameLounge = Boolean(peer.inLounge && target.inLounge);
        const sameDuo = Boolean(peer.duoRoomId && target.duoRoomId === peer.duoRoomId);
        if (!sameLounge && !sameDuo) return;

        safeSend(target.ws, {
          type: "rtc:signal",
          fromPeerId: peer.peerId,
          signalType,
          payload: msg.payload,
        });
      }
    });

    ws.on("close", () => {
      removeFromQueue(peer.peerId);
      leaveCurrentDuo(peer, true);
      leaveLounge(peer);
      peers.delete(peer.peerId);
      broadcastGlobalSummary();
    });
  });

  const heartbeat = setInterval(() => {
    for (const [id, peer] of peers.entries()) {
      if (!peer.isAlive) {
        peer.ws.terminate();
        removeFromQueue(id);
        leaveCurrentDuo(peer, true);
        leaveLounge(peer);
        peers.delete(id);
        broadcastGlobalSummary();
        continue;
      }
      peer.isAlive = false;
      peer.ws.ping();
    }
  }, 25000);

  wss.on("close", () => {
    clearInterval(heartbeat);
  });

  const isProd = process.env.NODE_ENV === "production";
  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      const indexPath = path.join(distDir, "index.html");
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send("Build artifacts not found. Run npm run build first.");
      }
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Stranger Lounge server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
