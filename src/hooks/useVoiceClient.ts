import { useCallback, useEffect, useRef, useState } from "react";
import type {
  AudioSettings,
  ChatMessage,
  DuoMatchInfo,
  E2EEMode,
  PeerAudioMetrics,
  PeerState,
  RevealedProfilePayload,
  RoomId,
  RoomMeta,
  UserProfile,
} from "@/src/types/voice";
import {
  decryptTextWithAes,
  deriveSharedE2EEKeys,
  encryptTextWithAes,
  generateE2EEKeyPair,
  isFrameE2EESupported,
  type E2EEKeyPair,
} from "@/src/lib/e2eeCrypto";
import { tuneOpusSdp } from "@/src/lib/sdpOpus";

const ICE_SERVERS: RTCConfiguration = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
    { urls: "stun:stun2.l.google.com:19302" },
    { urls: "stun:global.stun.twilio.com:3478" },
  ],
  iceCandidatePoolSize: 4,
};

interface PeerConnectionEntry {
  peerId: string;
  pc: RTCPeerConnection;
  initiator: boolean;
  remoteFrameCapable: boolean;
  senderTransformAttached: boolean;
  receiverTransformAttached: boolean;
  makingOffer: boolean;
  ignoreOffer: boolean;
  pendingIce: RTCIceCandidateInit[];
  remoteStream: MediaStream | null;
  audioEl: HTMLAudioElement | null;
  analyser: AnalyserNode | null;
  analyserSource: MediaStreamAudioSourceNode | null;
  aesKey: CryptoKey | null;
  safetyCode: string | null;
  e2eeMode: E2EEMode;
  dataChannel: RTCDataChannel | null;
  localVolume: number; // 0-200
  prevBytesReceived: number;
  prevTimestamp: number;
}

interface UseVoiceClientArgs {
  profile: UserProfile;
  audioSettings: AudioSettings;
}

export function useVoiceClient({ profile, audioSettings }: UseVoiceClientArgs) {
  const [wsConnected, setWsConnected] = useState(false);
  const [myPeerId, setMyPeerId] = useState<string | null>(null);
  const [rooms, setRooms] = useState<RoomMeta[]>([]);
  const [totalOnline, setTotalOnline] = useState(0);
  const [queueCount, setQueueCount] = useState(0);

  const [activeRoomId, setActiveRoomId] = useState<RoomId | null>("home");
  const [inLoungeCall, setInLoungeCall] = useState<boolean>(true);
  const [roomPeers, setRoomPeers] = useState<PeerState[]>([]);

  const [isSearchingDuo, setIsSearchingDuo] = useState(false);
  const [duoMatch, setDuoMatch] = useState<DuoMatchInfo | null>(null);
  const [partnerRevealedProfile, setPartnerRevealedProfile] =
    useState<RevealedProfilePayload | null>(null);
  const [activeIcebreaker, setActiveIcebreaker] = useState<string | null>(null);

  const [micActive, setMicActive] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isDeafened, setIsDeafened] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);
  const [pttPressed, setPttPressed] = useState(false);

  const [peerMetrics, setPeerMetrics] = useState<Record<string, PeerAudioMetrics>>({});
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [devices, setDevices] = useState<{ inputs: MediaDeviceInfo[]; outputs: MediaDeviceInfo[] }>({
    inputs: [],
    outputs: [],
  });

  const frameE2EECapable = isFrameE2EESupported();

  const wsRef = useRef<WebSocket | null>(null);
  const myPeerIdRef = useRef<string | null>(null);
  const profileRef = useRef(profile);
  profileRef.current = profile;
  const audioSettingsRef = useRef(audioSettings);
  audioSettingsRef.current = audioSettings;
  const isMutedRef = useRef(isMuted);
  isMutedRef.current = isMuted;
  const isDeafenedRef = useRef(isDeafened);
  isDeafenedRef.current = isDeafened;
  const pttPressedRef = useRef(pttPressed);
  pttPressedRef.current = pttPressed;
  const activeRoomIdRef = useRef<RoomId | null>(activeRoomId);
  activeRoomIdRef.current = activeRoomId;
  const inLoungeCallRef = useRef<boolean>(inLoungeCall);
  inLoungeCallRef.current = inLoungeCall;

  const keyPairRef = useRef<E2EEKeyPair | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const peerConnsRef = useRef<Map<string, PeerConnectionEntry>>(new Map());

  // Local Web Audio pipeline (raw mic -> GainNode -> DestinationNode -> WebRTC track)
  const rawMicStreamRef = useRef<MediaStream | null>(null);
  const processedTrackRef = useRef<MediaStreamTrack | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const micGainRef = useRef<GainNode | null>(null);
  const localAnalyserRef = useRef<AnalyserNode | null>(null);
  const destNodeRef = useRef<MediaStreamAudioDestinationNode | null>(null);
  const lastSpeakingSentRef = useRef<boolean>(false);

  const sendWs = useCallback((payload: unknown) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }, []);

  const refreshDevices = useCallback(async () => {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.enumerateDevices) return;
    try {
      const list = await navigator.mediaDevices.enumerateDevices();
      setDevices({
        inputs: list.filter((d) => d.kind === "audioinput"),
        outputs: list.filter((d) => d.kind === "audiooutput"),
      });
    } catch {
      // Ignore permission errors
    }
  }, []);

  const getOrInitKeyPair = useCallback(async (): Promise<E2EEKeyPair> => {
    if (!keyPairRef.current) {
      keyPairRef.current = await generateE2EEKeyPair();
    }
    return keyPairRef.current;
  }, []);

  const getOrInitWorker = useCallback((): Worker | null => {
    if (!frameE2EECapable) return null;
    if (!workerRef.current) {
      workerRef.current = new Worker(new URL("../lib/e2eeWorker.ts", import.meta.url), {
        type: "module",
      });
    }
    return workerRef.current;
  }, [frameE2EECapable]);

  const applyRemoteAudioVolume = useCallback((entry: PeerConnectionEntry) => {
    if (!entry.audioEl) return;
    const settings = audioSettingsRef.current;
    const deaf = isDeafenedRef.current;
    if (deaf) {
      entry.audioEl.muted = true;
      entry.audioEl.volume = 0;
      return;
    }
    entry.audioEl.muted = false;
    const combined = (settings.outputVolume / 100) * (entry.localVolume / 100);
    entry.audioEl.volume = Math.max(0, Math.min(1, combined));
  }, []);

  const closePeerConnection = useCallback((peerId: string) => {
    const entry = peerConnsRef.current.get(peerId);
    if (!entry) return;
    peerConnsRef.current.delete(peerId);

    try {
      workerRef.current?.postMessage({ type: "clear-key", peerId });
    } catch {
      // ignore
    }
    try {
      entry.dataChannel?.close();
    } catch {
      // ignore
    }
    try {
      entry.analyserSource?.disconnect();
    } catch {
      // ignore
    }
    if (entry.audioEl) {
      entry.audioEl.pause();
      entry.audioEl.srcObject = null;
      entry.audioEl.remove();
    }
    try {
      entry.pc.close();
    } catch {
      // ignore
    }

    setPeerMetrics((prev) => {
      const next = { ...prev };
      delete next[peerId];
      return next;
    });
  }, []);

  const closeAllPeerConnections = useCallback(() => {
    for (const peerId of Array.from(peerConnsRef.current.keys())) {
      closePeerConnection(peerId);
    }
  }, [closePeerConnection]);

  const attachSenderTransformIfReady = useCallback(
    (entry: PeerConnectionEntry, sender: RTCRtpSender) => {
      if (
        entry.senderTransformAttached ||
        !frameE2EECapable ||
        !entry.remoteFrameCapable
      ) {
        return;
      }
      const worker = getOrInitWorker();
      if (!worker) return;
      try {
        const TransformCtor = (
          window as unknown as {
            RTCRtpScriptTransform: new (w: Worker, opts: Record<string, unknown>) => unknown;
          }
        ).RTCRtpScriptTransform;
        (sender as unknown as { transform: unknown }).transform = new TransformCtor(worker, {
          operation: "encrypt",
          peerId: entry.peerId,
        });
        entry.senderTransformAttached = true;
      } catch {
        // Fallback cleanly if browser rejects runtime transform assignment
      }
    },
    [frameE2EECapable, getOrInitWorker]
  );

  const attachReceiverTransformIfReady = useCallback(
    (entry: PeerConnectionEntry, receiver: RTCRtpReceiver) => {
      if (
        entry.receiverTransformAttached ||
        !frameE2EECapable ||
        !entry.remoteFrameCapable
      ) {
        return;
      }
      const worker = getOrInitWorker();
      if (!worker) return;
      try {
        const TransformCtor = (
          window as unknown as {
            RTCRtpScriptTransform: new (w: Worker, opts: Record<string, unknown>) => unknown;
          }
        ).RTCRtpScriptTransform;
        (receiver as unknown as { transform: unknown }).transform = new TransformCtor(worker, {
          operation: "decrypt",
          peerId: entry.peerId,
        });
        entry.receiverTransformAttached = true;
      } catch {
        // Fallback cleanly
      }
    },
    [frameE2EECapable, getOrInitWorker]
  );

  const setupDataChannel = useCallback((entry: PeerConnectionEntry, dc: RTCDataChannel) => {
    entry.dataChannel = dc;
    dc.onmessage = async (ev) => {
      try {
        const parsed = JSON.parse(String(ev.data)) as {
          type: string;
          id: string;
          senderName: string;
          ciphertext?: string;
          text?: string;
          timestamp: number;
        };
        if (parsed.type !== "chat") return;
        let text = parsed.text ?? "";
        let encrypted = false;
        if (parsed.ciphertext && entry.aesKey) {
          text = await decryptTextWithAes(entry.aesKey, parsed.ciphertext);
          encrypted = true;
        }
        if (!text) return;
        setChatMessages((prev) => {
          if (prev.some((m) => m.id === parsed.id)) return prev;
          return [
            ...prev.slice(-79),
            {
              id: parsed.id,
              senderId: entry.peerId,
              senderName: parsed.senderName,
              text,
              timestamp: parsed.timestamp,
              encrypted,
            },
          ];
        });
      } catch {
        // Ignore malformed data channel message
      }
    };
  }, []);

  const ensurePeerConnection = useCallback(
    async (
      remotePeerId: string,
      initiator: boolean,
      remoteFrameCapable: boolean
    ): Promise<PeerConnectionEntry> => {
      const existing = peerConnsRef.current.get(remotePeerId);
      if (existing) {
        if (remoteFrameCapable && !existing.remoteFrameCapable) {
          existing.remoteFrameCapable = true;
        }
        return existing;
      }

      const pc = new RTCPeerConnection(ICE_SERVERS);
      const entry: PeerConnectionEntry = {
        peerId: remotePeerId,
        pc,
        initiator,
        remoteFrameCapable,
        senderTransformAttached: false,
        receiverTransformAttached: false,
        makingOffer: false,
        ignoreOffer: false,
        pendingIce: [],
        remoteStream: null,
        audioEl: null,
        analyser: null,
        analyserSource: null,
        aesKey: null,
        safetyCode: null,
        e2eeMode: frameE2EECapable && remoteFrameCapable ? "negotiating" : "dtls-srtp",
        dataChannel: null,
        localVolume: 100,
        prevBytesReceived: 0,
        prevTimestamp: 0,
      };
      peerConnsRef.current.set(remotePeerId, entry);

      // Attach local audio track OR recvonly transceiver so user can hear even before enabling mic
      const localTrack = processedTrackRef.current;
      if (localTrack) {
        const sender = pc.addTrack(localTrack, new MediaStream([localTrack]));
        attachSenderTransformIfReady(entry, sender);
      } else {
        const transceiver = pc.addTransceiver("audio", { direction: "sendrecv" });
        attachSenderTransformIfReady(entry, transceiver.sender);
      }

      if (initiator) {
        const dc = pc.createDataChannel("lounge-e2ee-chat", { ordered: true });
        setupDataChannel(entry, dc);
      } else {
        pc.ondatachannel = (ev) => {
          setupDataChannel(entry, ev.channel);
        };
      }

      pc.onicecandidate = (ev) => {
        if (ev.candidate) {
          sendWs({
            type: "rtc:signal",
            targetPeerId: remotePeerId,
            signalType: "ice-candidate",
            payload: ev.candidate.toJSON(),
          });
        }
      };

      pc.ontrack = (ev) => {
        attachReceiverTransformIfReady(entry, ev.receiver);

        const stream = ev.streams[0] ?? new MediaStream([ev.track]);
        entry.remoteStream = stream;

        if (!entry.audioEl) {
          const audio = document.createElement("audio");
          audio.autoplay = true;
          audio.setAttribute("playsinline", "true");
          audio.style.display = "none";
          document.body.appendChild(audio);
          entry.audioEl = audio;
        }
        entry.audioEl.srcObject = stream;
        const sinkId = audioSettingsRef.current.outputDeviceId;
        if (
          sinkId &&
          "setSinkId" in entry.audioEl &&
          typeof (entry.audioEl as HTMLAudioElement & { setSinkId: (id: string) => Promise<void> })
            .setSinkId === "function"
        ) {
          (entry.audioEl as HTMLAudioElement & { setSinkId: (id: string) => Promise<void> })
            .setSinkId(sinkId)
            .catch(() => {});
        }
        applyRemoteAudioVolume(entry);
        entry.audioEl.play().catch(() => {});

        // Remote analyser solely for live remote speaking detection
        try {
          if (!audioCtxRef.current) {
            audioCtxRef.current = new AudioContext({ latencyHint: "interactive" });
          }
          if (audioCtxRef.current.state === "suspended") {
            audioCtxRef.current.resume().catch(() => {});
          }
          const src = audioCtxRef.current.createMediaStreamSource(stream);
          const analyser = audioCtxRef.current.createAnalyser();
          analyser.fftSize = 256;
          src.connect(analyser);
          entry.analyserSource = src;
          entry.analyser = analyser;
        } catch {
          // AudioContext may wait for user gesture
        }
      };

      pc.onnegotiationneeded = async () => {
        if (!entry.initiator) return;
        try {
          entry.makingOffer = true;
          const offer = await pc.createOffer();
          if (offer.sdp) {
            offer.sdp = tuneOpusSdp(offer.sdp);
          }
          await pc.setLocalDescription(offer);
          sendWs({
            type: "rtc:signal",
            targetPeerId: remotePeerId,
            signalType: "offer",
            payload: pc.localDescription,
          });
        } catch {
          // ignore transient negotiation errors
        } finally {
          entry.makingOffer = false;
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "failed") {
          if (entry.initiator) {
            pc.restartIce();
          }
        }
      };

      // Immediately dispatch our ECDH public key for E2EE handshake
      const kp = await getOrInitKeyPair();
      sendWs({
        type: "rtc:signal",
        targetPeerId: remotePeerId,
        signalType: "e2ee-pubkey",
        payload: {
          jwk: kp.publicJwk,
          frameCapable: frameE2EECapable,
        },
      });

      return entry;
    },
    [
      applyRemoteAudioVolume,
      attachReceiverTransformIfReady,
      attachSenderTransformIfReady,
      frameE2EECapable,
      getOrInitKeyPair,
      sendWs,
      setupDataChannel,
    ]
  );

  // Sync microphone capture & Web Audio DSP pipeline
  const startMicrophone = useCallback(async (): Promise<boolean> => {
    setMicError(null);
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setMicError("Your browser does not support microphone capture.");
      return false;
    }

    try {
      const settings = audioSettingsRef.current;
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          deviceId: settings.inputDeviceId ? { exact: settings.inputDeviceId } : undefined,
          echoCancellation: settings.echoCancellation,
          noiseSuppression: settings.noiseSuppression,
          autoGainControl: settings.autoGainControl,
          channelCount: 1,
          sampleRate: 48000,
        },
      });

      if (rawMicStreamRef.current) {
        rawMicStreamRef.current.getTracks().forEach((t) => t.stop());
      }
      rawMicStreamRef.current = stream;

      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioContext({ latencyHint: "interactive" });
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === "suspended") {
        await ctx.resume();
      }

      const source = ctx.createMediaStreamSource(stream);
      const gain = ctx.createGain();
      gain.gain.value = settings.inputVolume / 100;

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;

      const dest = ctx.createMediaStreamDestination();

      source.connect(gain);
      gain.connect(analyser);
      gain.connect(dest);

      micGainRef.current = gain;
      localAnalyserRef.current = analyser;
      destNodeRef.current = dest;

      const track = dest.stream.getAudioTracks()[0];
      processedTrackRef.current = track;

      const allowTransmit =
        !isMutedRef.current &&
        !isDeafenedRef.current &&
        (!settings.pushToTalk || pttPressedRef.current);
      track.enabled = allowTransmit;

      // Hot-swap track on every active PeerConnection without dropping calls
      for (const entry of peerConnsRef.current.values()) {
        const audioSender = entry.pc
          .getSenders()
          .find((s) => s.track?.kind === "audio" || s.track === null);
        if (audioSender) {
          await audioSender.replaceTrack(track);
          attachSenderTransformIfReady(entry, audioSender);
        } else {
          const sender = entry.pc.addTrack(track, dest.stream);
          attachSenderTransformIfReady(entry, sender);
        }
      }

      setMicActive(true);
      await refreshDevices();
      return true;
    } catch (err) {
      const msg =
        err instanceof Error && err.name === "NotAllowedError"
          ? "Microphone permission was denied. Allow mic access in your browser to talk."
          : "Could not access microphone. Check your audio input device.";
      setMicError(msg);
      setMicActive(false);
      return false;
    }
  }, [attachSenderTransformIfReady, refreshDevices]);

  // Reconfigure mic constraints when input device or DSP toggles change while active
  useEffect(() => {
    if (!micActive) return;
    startMicrophone();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    audioSettings.echoCancellation,
    audioSettings.noiseSuppression,
    audioSettings.autoGainControl,
    audioSettings.inputDeviceId,
  ]);

  // Live output device switching & volume updates
  useEffect(() => {
    if (micGainRef.current) {
      micGainRef.current.gain.value = audioSettings.inputVolume / 100;
    }
    for (const entry of peerConnsRef.current.values()) {
      applyRemoteAudioVolume(entry);
      if (
        entry.audioEl &&
        audioSettings.outputDeviceId &&
        "setSinkId" in entry.audioEl &&
        typeof (entry.audioEl as HTMLAudioElement & { setSinkId: (id: string) => Promise<void> })
          .setSinkId === "function"
      ) {
        (entry.audioEl as HTMLAudioElement & { setSinkId: (id: string) => Promise<void> })
          .setSinkId(audioSettings.outputDeviceId)
          .catch(() => {});
      }
    }
  }, [
    audioSettings.inputVolume,
    audioSettings.outputVolume,
    audioSettings.outputDeviceId,
    isDeafened,
    applyRemoteAudioVolume,
  ]);

  // Push-to-Talk Spacebar listener
  useEffect(() => {
    if (!audioSettings.pushToTalk) {
      setPttPressed(false);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.code === "Space" &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA"
      ) {
        e.preventDefault();
        setPttPressed(true);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        setPttPressed(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [audioSettings.pushToTalk]);

  // VAD loop (local mic level + noise gate + remote speaking status) + WebRTC stats telemetry
  useEffect(() => {
    const buf = new Uint8Array(128);
    const vadInterval = setInterval(() => {
      const settings = audioSettingsRef.current;
      const analyser = localAnalyserRef.current;

      if (analyser && processedTrackRef.current) {
        analyser.getByteTimeDomainData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) {
          const norm = (buf[i] - 128) / 128;
          sum += norm * norm;
        }
        const rms = Math.sqrt(sum / buf.length);
        const levelPct = Math.min(100, Math.round(rms * 350));
        setMicLevel(levelPct);

        const canTransmit =
          !isMutedRef.current &&
          !isDeafenedRef.current &&
          (!settings.pushToTalk || pttPressedRef.current);

        // Noise gate: only open track when above sensitivity threshold (unless PTT pressed)
        const gateThreshold = settings.pushToTalk ? 0 : Math.max(2, settings.inputSensitivity * 0.35);
        const speakingNow = canTransmit && (settings.pushToTalk ? pttPressedRef.current : levelPct >= gateThreshold);

        processedTrackRef.current.enabled = canTransmit && (settings.pushToTalk || levelPct >= gateThreshold * 0.6);
        setIsSpeaking(speakingNow);

        if (speakingNow !== lastSpeakingSentRef.current) {
          lastSpeakingSentRef.current = speakingNow;
          sendWs({ type: "peer:update", isSpeaking: speakingNow });
        }
      } else {
        setMicLevel(0);
        setIsSpeaking(false);
      }
    }, 90);

    const statsInterval = setInterval(async () => {
      const nextMetrics: Record<string, PeerAudioMetrics> = {};
      for (const [peerId, entry] of peerConnsRef.current.entries()) {
        let rttMs: number | null = null;
        let packetLossPct: number | null = null;
        let bitrateKbps: number | null = null;
        let candidateType: string | null = null;

        try {
          const report = await entry.pc.getStats();
          let selectedPairId: string | null = null;

          report.forEach((stat) => {
            if (stat.type === "transport" && stat.selectedCandidatePairId) {
              selectedPairId = stat.selectedCandidatePairId;
            }
          });

          report.forEach((stat) => {
            if (
              stat.type === "candidate-pair" &&
              (stat.id === selectedPairId || stat.nominated || stat.state === "succeeded")
            ) {
              if (typeof stat.currentRoundTripTime === "number") {
                rttMs = Math.round(stat.currentRoundTripTime * 1000);
              }
              if (stat.remoteCandidateId) {
                const remoteCand = report.get(stat.remoteCandidateId);
                if (remoteCand && remoteCand.candidateType) {
                  candidateType = String(remoteCand.candidateType);
                }
              }
            }

            if (stat.type === "inbound-rtp" && stat.kind === "audio") {
              const bytes = Number(stat.bytesReceived ?? 0);
              const ts = Number(stat.timestamp ?? 0);
              if (entry.prevTimestamp > 0 && ts > entry.prevTimestamp) {
                const dt = (ts - entry.prevTimestamp) / 1000;
                const dBytes = Math.max(0, bytes - entry.prevBytesReceived);
                bitrateKbps = Math.round((dBytes * 8) / dt / 1000);
              }
              entry.prevBytesReceived = bytes;
              entry.prevTimestamp = ts;

              const lost = Number(stat.packetsLost ?? 0);
              const recv = Number(stat.packetsReceived ?? 0);
              if (lost + recv > 0) {
                packetLossPct = Math.max(0, Number(((lost / (lost + recv)) * 100).toFixed(1)));
              }
            }
          });
        } catch {
          // ignore stats errors on closing PC
        }

        let remoteSpeaking = false;
        if (entry.analyser) {
          entry.analyser.getByteTimeDomainData(buf);
          let sum = 0;
          for (let i = 0; i < buf.length; i++) {
            const norm = (buf[i] - 128) / 128;
            sum += norm * norm;
          }
          remoteSpeaking = Math.sqrt(sum / buf.length) * 350 > 5;
        }

        nextMetrics[peerId] = {
          peerId,
          connectionState: entry.pc.connectionState,
          rttMs,
          packetLossPct,
          bitrateKbps,
          candidateType,
          e2eeMode: entry.e2eeMode,
          safetyCode: entry.safetyCode,
          localVolume: entry.localVolume,
          remoteSpeaking,
        };
      }
      setPeerMetrics(nextMetrics);
    }, 900);

    return () => {
      clearInterval(vadInterval);
      clearInterval(statsInterval);
    };
  }, [sendWs]);

  // WebSocket signaling lifecycle + auto-reconnect
  useEffect(() => {
    let disposed = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    const connect = () => {
      if (disposed) return;
      const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
      const wsUrl = `${proto}//${window.location.host}/ws`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        setWsConnected(true);
        // Re-join current room automatically on connect/reconnect if user has not disconnected
        const roomToJoin = activeRoomIdRef.current;
        if (roomToJoin && inLoungeCallRef.current) {
          ws.send(
            JSON.stringify({
              type: "room:join",
              roomId: roomToJoin,
              profile: profileRef.current,
              e2eeFrameCapable: frameE2EECapable,
              isMuted: isMutedRef.current,
            })
          );
        }
      };

      ws.onclose = () => {
        setWsConnected(false);
        if (!disposed) {
          reconnectTimer = setTimeout(connect, 1800);
        }
      };

      ws.onmessage = async (ev) => {
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(String(ev.data)) as Record<string, unknown>;
        } catch {
          return;
        }

        const type = msg.type;
        if (type === "welcome") {
          const id = String(msg.peerId);
          myPeerIdRef.current = id;
          setMyPeerId(id);
          if (Array.isArray(msg.rooms)) setRooms(msg.rooms as RoomMeta[]);
          if (typeof msg.totalOnline === "number") setTotalOnline(msg.totalOnline);
          if (typeof msg.queueCount === "number") setQueueCount(msg.queueCount);
          return;
        }

        if (type === "rooms:summary") {
          if (Array.isArray(msg.rooms)) setRooms(msg.rooms as RoomMeta[]);
          if (typeof msg.totalOnline === "number") setTotalOnline(msg.totalOnline);
          if (typeof msg.queueCount === "number") setQueueCount(msg.queueCount);
          return;
        }

        if (type === "room:state") {
          const peersList = (msg.peers as PeerState[]) ?? [];
          setRoomPeers(peersList);
          const selfId = myPeerIdRef.current;
          if (!selfId) return;

          const self = peersList.find((p) => p.peerId === selfId);
          if (self) {
            setIsMuted(self.isMuted);
            if (processedTrackRef.current) {
              processedTrackRef.current.enabled = !self.isMuted && !isDeafenedRef.current;
            }
            setActiveRoomId(self.seatId?.startsWith("talk-") ? "home" : "hangout");
          }

          const activeSet = new Set(peersList.map((p) => p.peerId));
          for (const existingId of Array.from(peerConnsRef.current.keys())) {
            if (!activeSet.has(existingId)) {
              closePeerConnection(existingId);
            }
          }

          for (const other of peersList) {
            if (other.peerId === selfId) continue;
            const initiator = selfId.localeCompare(other.peerId) < 0;
            await ensurePeerConnection(other.peerId, initiator, other.e2eeFrameCapable);
          }
          return;
        }

        if (type === "room:peer-updated") {
          const updated = msg.peer as PeerState;
          setRoomPeers((prev) =>
            prev.map((p) => (p.peerId === updated.peerId ? updated : p))
          );
          if (updated.peerId === myPeerIdRef.current) {
            setIsMuted(updated.isMuted);
            if (processedTrackRef.current) {
              processedTrackRef.current.enabled = !updated.isMuted && !isDeafenedRef.current;
            }
            setActiveRoomId(updated.seatId?.startsWith("talk-") ? "home" : "hangout");
          }
          return;
        }

        if (type === "room:peer-left") {
          const leftId = String(msg.peerId);
          setRoomPeers((prev) => prev.filter((p) => p.peerId !== leftId));
          closePeerConnection(leftId);
          return;
        }

        if (type === "duo:searching") {
          setIsSearchingDuo(true);
          setDuoMatch(null);
          setPartnerRevealedProfile(null);
          setActiveIcebreaker(null);
          closeAllPeerConnections();
          return;
        }

        if (type === "duo:matched") {
          const match = msg.match as DuoMatchInfo;
          setIsSearchingDuo(false);
          setDuoMatch(match);
          setInLoungeCall(false);
          setActiveRoomId(null);
          setRoomPeers([]);
          setPartnerRevealedProfile(null);
          setActiveIcebreaker(null);
          setChatMessages([]);
          closeAllPeerConnections();
          await ensurePeerConnection(
            match.partner.peerId,
            match.initiator,
            match.partner.e2eeFrameCapable
          );
          return;
        }

        if (type === "duo:peer-updated") {
          const updated = msg.peer as PeerState;
          setDuoMatch((prev) =>
            prev && prev.partner.peerId === updated.peerId
              ? {
                  ...prev,
                  partner: {
                    ...prev.partner,
                    displayName: updated.displayName,
                    avatar: updated.avatar,
                  },
                }
              : prev
          );
          return;
        }

        if (type === "duo:partner-left") {
          closeAllPeerConnections();
          setDuoMatch(null);
          setPartnerRevealedProfile(null);
          setActiveIcebreaker(null);
          return;
        }

        if (type === "duo:profile-revealed") {
          setPartnerRevealedProfile(msg.profile as RevealedProfilePayload);
          return;
        }

        if (type === "duo:icebreaker") {
          setActiveIcebreaker(String(msg.text ?? ""));
          return;
        }

        if (type === "chat:message") {
          const chatMsg = msg.message as ChatMessage;
          setChatMessages((prev) => {
            if (prev.some((m) => m.id === chatMsg.id)) return prev;
            return [...prev.slice(-79), chatMsg];
          });
          return;
        }

        if (type === "rtc:signal") {
          const fromPeerId = String(msg.fromPeerId);
          const signalType = String(msg.signalType);
          const payload = msg.payload as Record<string, unknown>;

          let entry = peerConnsRef.current.get(fromPeerId);
          if (!entry) {
            const selfId = myPeerIdRef.current ?? "";
            const initiator = selfId.localeCompare(fromPeerId) < 0;
            entry = await ensurePeerConnection(
              fromPeerId,
              initiator,
              Boolean(payload?.frameCapable)
            );
          }

          if (signalType === "e2ee-pubkey") {
            const remoteJwk = payload.jwk as JsonWebKey;
            const remoteCapable = Boolean(payload.frameCapable);
            entry.remoteFrameCapable = remoteCapable;
            const kp = await getOrInitKeyPair();
            const derived = await deriveSharedE2EEKeys(kp, remoteJwk);
            entry.aesKey = derived.aesKey;
            entry.safetyCode = derived.safetyCode;
            entry.e2eeMode =
              frameE2EECapable && remoteCapable ? "aes-gcm-frame" : "dtls-srtp";

            if (frameE2EECapable && remoteCapable) {
              const worker = getOrInitWorker();
              if (worker) {
                worker.postMessage({
                  type: "set-key",
                  peerId: fromPeerId,
                  rawKey: derived.rawKey,
                });
                for (const s of entry.pc.getSenders()) {
                  attachSenderTransformIfReady(entry, s);
                }
                for (const r of entry.pc.getReceivers()) {
                  attachReceiverTransformIfReady(entry, r);
                }
              }
            }
            return;
          }

          if (signalType === "offer") {
            const desc = payload as unknown as RTCSessionDescriptionInit;
            const polite = !entry.initiator;
            const offerCollision =
              entry.makingOffer || entry.pc.signalingState !== "stable";
            entry.ignoreOffer = !polite && offerCollision;
            if (entry.ignoreOffer) return;

            await entry.pc.setRemoteDescription(desc);
            const answer = await entry.pc.createAnswer();
            if (answer.sdp) {
              answer.sdp = tuneOpusSdp(answer.sdp);
            }
            await entry.pc.setLocalDescription(answer);
            sendWs({
              type: "rtc:signal",
              targetPeerId: fromPeerId,
              signalType: "answer",
              payload: entry.pc.localDescription,
            });
            for (const cand of entry.pendingIce.splice(0)) {
              await entry.pc.addIceCandidate(cand).catch(() => {});
            }
            return;
          }

          if (signalType === "answer") {
            if (entry.pc.signalingState === "have-local-offer") {
              await entry.pc.setRemoteDescription(
                payload as unknown as RTCSessionDescriptionInit
              );
              for (const cand of entry.pendingIce.splice(0)) {
                await entry.pc.addIceCandidate(cand).catch(() => {});
              }
            }
            return;
          }

          if (signalType === "ice-candidate") {
            const cand = payload as unknown as RTCIceCandidateInit;
            if (entry.pc.remoteDescription) {
              await entry.pc.addIceCandidate(cand).catch(() => {});
            } else {
              entry.pendingIce.push(cand);
            }
          }
        }
      };
    };

    connect();
    refreshDevices();

    return () => {
      disposed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      closeAllPeerConnections();
      wsRef.current?.close();
      rawMicStreamRef.current?.getTracks().forEach((t) => t.stop());
      workerRef.current?.terminate();
    };
  }, [
    attachReceiverTransformIfReady,
    attachSenderTransformIfReady,
    closeAllPeerConnections,
    closePeerConnection,
    ensurePeerConnection,
    frameE2EECapable,
    getOrInitKeyPair,
    getOrInitWorker,
    refreshDevices,
    sendWs,
  ]);

  const joinRoom = useCallback(
    async (roomId: RoomId, seatId?: string | null) => {
      if (roomId === "home" && !micActive) {
        await startMicrophone();
      }
      const wasInLounge = activeRoomIdRef.current !== null && inLoungeCallRef.current;
      setIsSearchingDuo(false);
      setDuoMatch(null);
      setPartnerRevealedProfile(null);
      setActiveIcebreaker(null);
      if (!wasInLounge) {
        setChatMessages([]);
        closeAllPeerConnections();
      }
      setInLoungeCall(true);
      inLoungeCallRef.current = true;
      setActiveRoomId(roomId);
      sendWs({
        type: "room:join",
        roomId,
        seatId,
        profile: profileRef.current,
        e2eeFrameCapable: frameE2EECapable,
        isMuted: roomId === "hangout" ? true : false,
      });
    },
    [closeAllPeerConnections, frameE2EECapable, micActive, sendWs, startMicrophone]
  );

  const selectSeat = useCallback(
    async (seatId: string | null) => {
      if (!inLoungeCallRef.current) {
        const targetRoom: RoomId = seatId?.startsWith("listen-") ? "hangout" : "home";
        await joinRoom(targetRoom, seatId);
        return;
      }
      if (seatId?.startsWith("talk-") && !micActive) {
        await startMicrophone();
      }
      sendWs({ type: "room:seat", seatId });
    },
    [joinRoom, micActive, sendWs, startMicrophone]
  );

  const joinRandomDuo = useCallback(async () => {
    if (!micActive) {
      await startMicrophone();
    }
    setInLoungeCall(false);
    inLoungeCallRef.current = false;
    setActiveRoomId(null);
    setRoomPeers([]);
    setDuoMatch(null);
    setPartnerRevealedProfile(null);
    setActiveIcebreaker(null);
    setIsSearchingDuo(true);
    closeAllPeerConnections();
    sendWs({
      type: "duo:queue-join",
      profile: profileRef.current,
      e2eeFrameCapable: frameE2EECapable,
    });
  }, [closeAllPeerConnections, frameE2EECapable, micActive, sendWs, startMicrophone]);

  const cancelRandomDuo = useCallback(() => {
    setIsSearchingDuo(false);
    sendWs({ type: "duo:queue-leave" });
    joinRoom("home");
  }, [joinRoom, sendWs]);

  const leaveDuoToLounge = useCallback(() => {
    setDuoMatch(null);
    setIsSearchingDuo(false);
    setPartnerRevealedProfile(null);
    setActiveIcebreaker(null);
    sendWs({ type: "duo:leave" });
    joinRoom("home");
  }, [joinRoom, sendWs]);

  const disconnectVoice = useCallback(() => {
    setInLoungeCall(false);
    inLoungeCallRef.current = false;
    setIsSearchingDuo(false);
    setDuoMatch(null);
    setPartnerRevealedProfile(null);
    setActiveIcebreaker(null);
    setRoomPeers([]);

    sendWs({ type: "duo:queue-leave" });
    sendWs({ type: "duo:leave" });
    sendWs({ type: "room:leave" });

    closeAllPeerConnections();

    if (rawMicStreamRef.current) {
      rawMicStreamRef.current.getTracks().forEach((t) => t.stop());
      rawMicStreamRef.current = null;
    }
    processedTrackRef.current = null;
    micGainRef.current = null;
    localAnalyserRef.current = null;
    destNodeRef.current = null;

    setMicActive(false);
    setIsMuted(true);
    setIsSpeaking(false);
    setMicLevel(0);
    if (!activeRoomIdRef.current) {
      setActiveRoomId("home");
    }
  }, [closeAllPeerConnections, sendWs]);

  const reconnectVoice = useCallback(async () => {
    const targetRoom: RoomId = activeRoomIdRef.current ?? "home";
    await joinRoom(targetRoom);
  }, [joinRoom]);

  const toggleMute = useCallback(async () => {
    if (!inLoungeCallRef.current && !duoMatch) {
      await reconnectVoice();
      return;
    }
    if (activeRoomIdRef.current === "hangout") {
      // Listener wants to speak -> request open Central Talk Slot in Stranger Lounge
      await joinRoom("home");
      return;
    }
    if (!micActive) {
      const ok = await startMicrophone();
      if (!ok) return;
      setIsMuted(false);
      sendWs({ type: "peer:update", isMuted: false });
      return;
    }
    const next = !isMutedRef.current;
    setIsMuted(next);
    if (processedTrackRef.current) {
      processedTrackRef.current.enabled = !next && !isDeafenedRef.current;
    }
    sendWs({ type: "peer:update", isMuted: next });
  }, [duoMatch, joinRoom, micActive, reconnectVoice, sendWs, startMicrophone]);

  const toggleDeafen = useCallback(() => {
    const next = !isDeafenedRef.current;
    setIsDeafened(next);
    for (const entry of peerConnsRef.current.values()) {
      applyRemoteAudioVolume(entry);
    }
    if (processedTrackRef.current) {
      processedTrackRef.current.enabled = !next && !isMutedRef.current;
    }
    sendWs({ type: "peer:update", isDeafened: next });
  }, [applyRemoteAudioVolume, sendWs]);

  const setPeerVolume = useCallback(
    (peerId: string, volume: number) => {
      const entry = peerConnsRef.current.get(peerId);
      if (entry) {
        entry.localVolume = Math.max(0, Math.min(200, volume));
        applyRemoteAudioVolume(entry);
      }
      setPeerMetrics((prev) =>
        prev[peerId] ? { ...prev, [peerId]: { ...prev[peerId], localVolume: volume } } : prev
      );
    },
    [applyRemoteAudioVolume]
  );

  const updateServerProfile = useCallback(
    (nextProfile: UserProfile) => {
      sendWs({
        type: "peer:update",
        displayName: nextProfile.displayName,
        handle: nextProfile.handle,
        avatar: nextProfile.avatar,
        interests: nextProfile.interests,
        bio: nextProfile.bio,
      });
    },
    [sendWs]
  );

  const revealProfile = useCallback(() => {
    sendWs({ type: "duo:reveal-request" });
  }, [sendWs]);

  const sendIcebreaker = useCallback(
    (text: string) => {
      sendWs({ type: "duo:icebreaker", text });
    },
    [sendWs]
  );

  const sendChatMessage = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      const id = crypto.randomUUID();
      const timestamp = Date.now();

      // Send E2EE over WebRTC DataChannel if all active peers have open DataChannels + AES keys
      const entries = Array.from(peerConnsRef.current.values());
      const allDataChannelsReady =
        entries.length > 0 &&
        entries.every((e) => e.dataChannel?.readyState === "open" && e.aesKey !== null);

      if (allDataChannelsReady) {
        for (const entry of entries) {
          if (!entry.dataChannel || !entry.aesKey) continue;
          const ciphertext = await encryptTextWithAes(entry.aesKey, trimmed);
          entry.dataChannel.send(
            JSON.stringify({
              type: "chat",
              id,
              senderName: profileRef.current.displayName,
              ciphertext,
              timestamp,
            })
          );
        }
        setChatMessages((prev) => [
          ...prev.slice(-79),
          {
            id,
            senderId: myPeerIdRef.current ?? "me",
            senderName: profileRef.current.displayName,
            text: trimmed,
            timestamp,
            encrypted: true,
          },
        ]);
      } else {
        sendWs({ type: "chat:send", id, text: trimmed, timestamp });
      }
    },
    [sendWs]
  );

  const inVoiceCall = inLoungeCall || isSearchingDuo || Boolean(duoMatch);

  return {
    wsConnected,
    inVoiceCall,
    myPeerId,
    rooms,
    totalOnline,
    queueCount,
    activeRoomId,
    roomPeers,
    isSearchingDuo,
    duoMatch,
    partnerRevealedProfile,
    activeIcebreaker,
    micActive,
    isMuted,
    isDeafened,
    isSpeaking,
    micLevel,
    micError,
    pttPressed,
    peerMetrics,
    chatMessages,
    devices,
    frameE2EECapable,
    startMicrophone,
    joinRoom,
    selectSeat,
    joinRandomDuo,
    cancelRandomDuo,
    leaveDuoToLounge,
    disconnectVoice,
    reconnectVoice,
    toggleMute,
    toggleDeafen,
    setPeerVolume,
    updateServerProfile,
    revealProfile,
    sendIcebreaker,
    sendChatMessage,
  };
}
