import React, { useEffect, useState } from "react";
import { Menu, ShieldCheck, Shuffle } from "lucide-react";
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
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [e2eeModalOpen, setE2eeModalOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  const voice = useVoiceClient({ profile, audioSettings });

  // Deep-link support (?room=hangout) on first load
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const roomParam = params.get("room") as RoomId | null;
    if (roomParam && ["home", "hangout", "chill", "gaming"].includes(roomParam)) {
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
      name: "Midnight Loft",
      subtitle: "Open voice lounge",
      ambientTag: "Open Lounge",
      onlineCount: voice.roomPeers.length,
      seatedCount: voice.roomPeers.filter((p) => p.seatId !== null).length,
    };

  const handleSaveProfile = (next: UserProfile) => {
    setProfile(next);
    try {
      window.localStorage.setItem("sl_profile_v1", JSON.stringify(next));
    } catch {
      // ignore storage quota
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
    <div className="flex h-[100dvh] w-full overflow-hidden bg-[#0B0E14] text-slate-100">
      <Sidebar
        rooms={voice.rooms}
        activeRoomId={voice.activeRoomId}
        viewMode={viewMode}
        totalOnline={voice.totalOnline}
        queueCount={voice.queueCount}
        wsConnected={voice.wsConnected}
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
        onSelectRoom={(id) => voice.joinRoom(id)}
        onStartRandomDuo={() => voice.joinRandomDuo()}
        onToggleMute={() => voice.toggleMute()}
        onToggleDeafen={() => voice.toggleDeafen()}
        onPeerVolumeChange={(id, vol) => voice.setPeerVolume(id, vol)}
        onOpenProfile={() => setProfileOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenE2EEInfo={() => setE2eeModalOpen(true)}
        onOpenHelp={() => setHelpOpen(true)}
        onDisconnectVoice={() => voice.leaveDuoToLounge()}
      />

      <main className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        {/* Clean 3-Zone Top Header Bar */}
        <header className="h-14 px-4 sm:px-6 border-b border-white/10 bg-[#11151F] flex items-center justify-between gap-8 shrink-0">
          {/* Zone 1: Mobile Menu + Current Channel / Call Name */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-300 hover:bg-white/10 cursor-pointer"
              aria-label="Open channels menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="font-bold text-[15px] text-white whitespace-nowrap shrink-0">
              {viewMode === "duo"
                ? voice.duoMatch
                  ? `Private Duo #${voice.duoMatch.roomNumber}`
                  : "Random Matchmaking"
                : activeRoom.name}
            </span>
          </div>

          {/* Zone 2: Clean Single-Line Nav Links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-400">
            <button
              type="button"
              onClick={() => setE2eeModalOpen(true)}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>Encryption</span>
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Audio
            </button>
            <button
              type="button"
              onClick={() => setProfileOpen(true)}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Profile
            </button>
            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Guide
            </button>
          </nav>

          {/* Zone 3: 1 Primary CTA */}
          <div className="shrink-0">
            {viewMode === "lounge" ? (
              <button
                type="button"
                onClick={() => voice.joinRandomDuo()}
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Shuffle className="w-3.5 h-3.5" />
                <span>Join Random</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => voice.leaveDuoToLounge()}
                className="px-4 py-2 rounded-lg bg-[#1C2333] hover:bg-[#262F45] border border-white/10 text-slate-100 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                Back to Lounge
              </button>
            )}
          </div>
        </header>

        {/* Active Stage */}
        {viewMode === "lounge" ? (
          <LoungeStage
            room={activeRoom}
            myPeerId={voice.myPeerId}
            peers={voice.roomPeers}
            peerMetrics={voice.peerMetrics}
            micActive={voice.micActive}
            isMuted={voice.isMuted}
            isDeafened={voice.isDeafened}
            isSpeaking={voice.isSpeaking}
            micError={voice.micError}
            pushToTalk={audioSettings.pushToTalk}
            pttPressed={voice.pttPressed}
            chatMessages={voice.chatMessages}
            onEnableMic={() => voice.startMicrophone()}
            onSelectSeat={(seatId) => voice.selectSeat(seatId)}
            onStartRandomDuo={() => voice.joinRandomDuo()}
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
