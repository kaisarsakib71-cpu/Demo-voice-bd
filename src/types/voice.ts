export type RoomId = "home" | "hangout";

export type ViewMode = "lounge" | "duo";

export type AvatarStyle =
  | "anime-girl-blue"
  | "pepe-chill"
  | "anime-girl-brown"
  | "anime-girl-dark"
  | "anime-boy-silver"
  | "anime-girl-ribbon"
  | "glasses-bro"
  | "husky"
  | "penguin"
  | "gamer-boy"
  | "pink-anime"
  | "cat-noir";

export interface UserProfile {
  displayName: string;
  handle: string;
  avatar: AvatarStyle;
  interests: string[];
  bio: string;
}

export interface PeerState {
  peerId: string;
  displayName: string;
  avatar: AvatarStyle;
  seatId: string | null;
  isMuted: boolean;
  isDeafened: boolean;
  isSpeaking: boolean;
  e2eeFrameCapable: boolean;
  joinedAt: number;
}

export interface RoomSeatCoord {
  id: string;
  x: number;
  y: number;
  label: string;
  role: "talk" | "listen";
}

export interface RoomMeta {
  id: RoomId;
  name: string;
  subtitle: string;
  ambientTag: string;
  onlineCount: number;
  seatedCount: number;
}

export interface DuoMatchInfo {
  duoRoomId: string;
  roomNumber: number;
  initiator: boolean;
  partner: {
    peerId: string;
    displayName: string;
    avatar: AvatarStyle;
    e2eeFrameCapable: boolean;
    interests: string[];
  };
  mutualInterests: string[];
  matchedAt: number;
}

export interface RevealedProfilePayload {
  peerId: string;
  displayName: string;
  handle: string;
  avatar: AvatarStyle;
  bio: string;
  interests: string[];
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: number;
  encrypted: boolean;
}

export interface AudioSettings {
  noiseSuppression: boolean;
  echoCancellation: boolean;
  autoGainControl: boolean;
  pushToTalk: boolean;
  inputSensitivity: number; // 0 to 100 (VAD threshold)
  inputVolume: number; // 0 to 150
  outputVolume: number; // 0 to 150
  inputDeviceId: string;
  outputDeviceId: string;
}

export type E2EEMode = "aes-gcm-frame" | "dtls-srtp" | "negotiating";

export interface PeerAudioMetrics {
  peerId: string;
  connectionState: RTCPeerConnectionState;
  rttMs: number | null;
  packetLossPct: number | null;
  bitrateKbps: number | null;
  candidateType: string | null;
  e2eeMode: E2EEMode;
  safetyCode: string | null;
  localVolume: number; // 0 to 200 user slider
  remoteSpeaking: boolean;
}
