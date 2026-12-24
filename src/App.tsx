import React, { useEffect, useState } from "react";
import { Menu, ShieldCheck } from "lucide-react";
import type { AudioSettings, RoomId, UserProfile, ViewMode } from "@/src/types/voice";
import { useVoiceClient } from "@/src/hooks/useVoiceClient";
import { Sidebar } from "@/src/components/Sidebar";
import { LoungeStage } from "@/src/components/LoungeStage";
import { DuoStage } from "@/src/components/DuoStage";
import {
  E2EEInfoModal,
  HelpModal,
  ProfileModal,
  ReportModal,
  SettingsModal,
  VoiceRoomsModal,
} from "@/src/components/Modals";

const DEFAULT_PROFILE: UserProfile = {
  displayName: `Guest_${Math.floor(100 + Math.random() * 900)}`,
  handle: "@stranger",
  avatar: "anime-boy-silver",
  interests: ["Music", "Chill", "Late Night Talk"],
  bio: "Hanging out in Stranger Lounge.",
};

const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  noiseSuppression: true,
  echoCancellation: true,
  autoGainControl: true,
  pushToTalk: false,
  inputSensitivity: 18,
  inputVolume: 100,
  outputVolume: 100,
  inputDeviceId: "",
  outputDeviceId: "",
};

function loadStored<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...(JSON.parse(raw) as Partial<T>) };
  } catch {
    return fallback;
  }
}

export default function App() {
  const [profile, setProfile] = useState<UserProfile>(() =>
    loadStored("sl_profile_v1", DEFAULT_PROFILE)
  );
  const [audioSettings, setAudioSettings] = useState<AudioSettings>(() =>
    loadStored("sl_audio_v1", DEFAULT_AUDIO_SETTINGS)
  );

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [roomsModalOpen, setRoomsModalOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [e2eeModalOpen, setE2eeModalOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  const voice = useVoiceClient({ profile, audioSettings });

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const roomParam = params.get("room") as RoomId | null;
    if (roomParam && ["home", "hangout"].includes(roomParam)) {
      voice.joinRoom(roomParam);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const viewMode: ViewMode =
    voice.isSearchingDuo || voice.duoMatch ? "duo" : "lounge";

  const activeRoom =
    voice.rooms.find((r) => r.id === voice.activeRoomId) ??
    voice.rooms[0] ?? {
      id: "home" as RoomId,
      name: "Stranger Lounge",
      subtitle: "Everyone can turn on their mic and talk live with strangers!",
      ambientTag: "Mic On · Talk",
      onlineCount: voice.roomPeers.length,
      seatedCount: voice.roomPeers.filter((p) => p.seatId !== null).length,
    };

  const handleSelectRoom = async (roomId: RoomId, autoMute?: boolean) => {
    await voice.joinRoom(roomId);
    if (autoMute === true && !voice.isMuted) {
      voice.toggleMute();
    } else if (autoMute === false && voice.isMuted) {
      voice.toggleMute();
    }
  };

  const handleSaveProfile = (next: UserProfile) => {
    setProfile(next);
    try {
      window.localStorage.setItem("sl_profile_v1", JSON.stringify(next));
    } catch {
      // ignore
    }
    voice.updateServerProfile(next);
  };

  const handleUpdateAudio = (next: AudioSettings) => {
    setAudioSettings(next);
    try {
      window.localStorage.setItem("sl_audio_v1", JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  return (
    <div className="flex h-[100dvh] w-full overflow-hidden bg-[#181330] text-slate-900">
      <Sidebar
        rooms={voice.rooms}
        activeRoomId={voice.activeRoomId}
        viewMode={viewMode}
        totalOnline={voice.totalOnline}
        queueCount={voice.queueCount}
        wsConnected={voice.wsConnected}
        inVoiceCall={voice.inVoiceCall}
        myPeerId={voice.myPeerId}
        profile={profile}
        roomPeers={voice.roomPeers}
        peerMetrics={voice.peerMetrics}
        micActive={voice.micActive}
        isMuted={voice.isMuted}
        isDeafened={voice.isDeafened}
        isSpeaking={voice.isSpeaking}
        micLevel={voice.micLevel}
        isSearchingDuo={voice.isSearchingDuo}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onSelectRoom={handleSelectRoom}
        onOpenRoomsModal={() => setRoomsModalOpen(true)}
        onStartRandomDuo={() => voice.joinRandomDuo()}
        onToggleMute={() => voice.toggleMute()}
        onToggleDeafen={() => voice.toggleDeafen()}
        onPeerVolumeChange={(id, vol) => voice.setPeerVolume(id, vol)}
        onOpenProfile={() => setProfileOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenE2EEInfo={() => setE2eeModalOpen(true)}
        onOpenHelp={() => setHelpOpen(true)}
        onDisconnectVoice={() => voice.disconnectVoice()}
        onReconnectVoice={() => voice.reconnectVoice()}
      />

      <main className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        {/* Duo Mode Header */}
        <header
          className={`${
            viewMode === "lounge" ? "hidden" : "flex"
          } h-13 px-4 border-b border-white/15 bg-slate-950/80 backdrop-blur-2xl items-center justify-between gap-4 shrink-0 text-white`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-1 rounded-xl text-slate-200 hover:bg-white/10 cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="font-bold text-sm truncate">
              {voice.duoMatch
                ? `Private Duo #${voice.duoMatch.roomNumber}`
                : "Random Matchmaking"}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setE2eeModalOpen(true)}
              className="px-2.5 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-400/35 text-emerald-300 text-xs font-semibold flex items-center gap-1 cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>E2EE</span>
            </button>
            <button
              type="button"
              onClick={() => voice.leaveDuoToLounge()}
              className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold cursor-pointer"
            >
              Back to Lounge
            </button>
          </div>
        </header>

        {viewMode === "lounge" ? (
          <LoungeStage
            room={activeRoom}
            totalOnline={voice.totalOnline}
            inVoiceCall={voice.inVoiceCall}
            myPeerId={voice.myPeerId}
            profile={profile}
            peers={voice.roomPeers}
            peerMetrics={voice.peerMetrics}
            micActive={voice.micActive}
            isMuted={voice.isMuted}
            isDeafened={voice.isDeafened}
            isSpeaking={voice.isSpeaking}
            micLevel={voice.micLevel}
            micError={voice.micError}
            pushToTalk={audioSettings.pushToTalk}
            pttPressed={voice.pttPressed}
            chatMessages={voice.chatMessages}
            onEnableMic={() => voice.startMicrophone()}
            onToggleMute={() => voice.toggleMute()}
            onToggleDeafen={() => voice.toggleDeafen()}
            onDisconnectVoice={() => voice.disconnectVoice()}
            onReconnectVoice={() => voice.reconnectVoice()}
            onSelectSeat={(seatId) => voice.selectSeat(seatId)}
            onOpenRoomsModal={() => setRoomsModalOpen(true)}
            onOpenMobileMenu={() => setMobileMenuOpen(true)}
            onOpenSettings={() => setSettingsOpen(true)}
            onOpenProfile={() => setProfileOpen(true)}
            onSendChat={(text) => voice.sendChatMessage(text)}
          />
        ) : (
          <DuoStage
            isSearching={voice.isSearchingDuo}
            match={voice.duoMatch}
            profile={profile}
            myPeerId={voice.myPeerId}
            partnerRevealed={voice.partnerRevealedProfile}
            activeIcebreaker={voice.activeIcebreaker}
            peerMetrics={voice.peerMetrics}
            micActive={voice.micActive}
            isMuted={voice.isMuted}
            isDeafened={voice.isDeafened}
            isSpeaking={voice.isSpeaking}
            queueCount={voice.queueCount}
            chatMessages={voice.chatMessages}
            onCancelSearch={() => voice.cancelRandomDuo()}
            onNextStranger={() => voice.joinRandomDuo()}
            onEndCall={() => voice.leaveDuoToLounge()}
            onToggleMute={() => voice.toggleMute()}
            onRevealProfile={() => voice.revealProfile()}
            onSendIcebreaker={(text) => voice.sendIcebreaker(text)}
            onPeerVolumeChange={(id, vol) => voice.setPeerVolume(id, vol)}
            onOpenE2EE={() => setE2eeModalOpen(true)}
            onOpenReport={() => setReportOpen(true)}
            onSendChat={(text) => voice.sendChatMessage(text)}
          />
        )}
      </main>

      <VoiceRoomsModal
        open={roomsModalOpen}
        rooms={voice.rooms}
        activeRoomId={voice.activeRoomId}
        onSelectRoom={handleSelectRoom}
        onStartRandomDuo={() => voice.joinRandomDuo()}
        onClose={() => setRoomsModalOpen(false)}
      />

      <SettingsModal
        open={settingsOpen}
        settings={audioSettings}
        micLevel={voice.micLevel}
        micActive={voice.micActive}
        devices={voice.devices}
        onStartMic={() => voice.startMicrophone()}
        onUpdate={handleUpdateAudio}
        onClose={() => setSettingsOpen(false)}
      />

      <ProfileModal
        open={profileOpen}
        profile={profile}
        onSave={handleSaveProfile}
        onClose={() => setProfileOpen(false)}
      />

      <E2EEInfoModal
        open={e2eeModalOpen}
        frameE2EECapable={voice.frameE2EECapable}
        peers={voice.roomPeers}
        peerMetrics={voice.peerMetrics}
        myPeerId={voice.myPeerId}
        onClose={() => setE2eeModalOpen(false)}
      />

      <ReportModal open={reportOpen} onClose={() => setReportOpen(false)} />
      <HelpModal open={helpOpen} onClose={() => setHelpOpen(false)} />
    </div>
  );
}
