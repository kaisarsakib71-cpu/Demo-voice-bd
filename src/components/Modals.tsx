import React, { useState } from "react";
import {
  CheckCircle2,
  HelpCircle,
  Lock,
  Mic,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  User,
  X,
} from "lucide-react";
import type {
  AudioSettings,
  PeerAudioMetrics,
  PeerState,
  UserProfile,
} from "@/src/types/voice";
import { AVATAR_OPTIONS, AvatarGraphic } from "@/src/components/AvatarSvg";

interface SettingsModalProps {
  open: boolean;
  settings: AudioSettings;
  micLevel: number;
  micActive: boolean;
  devices: { inputs: MediaDeviceInfo[]; outputs: MediaDeviceInfo[] };
  onStartMic: () => void;
  onUpdate: (next: AudioSettings) => void;
  onClose: () => void;
}

export function SettingsModal({
  open,
  settings,
  micLevel,
  micActive,
  devices,
  onStartMic,
  onUpdate,
  onClose,
}: SettingsModalProps) {
  if (!open) return null;

  const toggle = (key: "noiseSuppression" | "echoCancellation" | "autoGainControl" | "pushToTalk") => {
    onUpdate({ ...settings, [key]: !settings[key] });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl bg-[#141925] border border-white/10 shadow-2xl p-6 text-slate-100 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal className="w-5 h-5 text-indigo-400" />
            <div>
              <h3 className="font-bold text-base text-white">Voice &amp; Audio Settings</h3>
              <p className="text-xs text-slate-400">
                Opus 48 kHz voice DSP, input gate, and hardware devices
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-4">
          {/* Hardware Device Selection */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Input Device (Microphone)
              </label>
              <select
                value={settings.inputDeviceId}
                onChange={(e) => onUpdate({ ...settings, inputDeviceId: e.target.value })}
                className="w-full bg-[#1C2333] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
              >
                <option value="">System Default</option>
                {devices.inputs.map((d, i) => (
                  <option key={d.deviceId || i} value={d.deviceId}>
                    {d.label || `Microphone ${i + 1}`}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Output Device (Speaker / Headset)
              </label>
              <select
                value={settings.outputDeviceId}
                onChange={(e) => onUpdate({ ...settings, outputDeviceId: e.target.value })}
                className="w-full bg-[#1C2333] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
              >
                <option value="">System Default</option>
                {devices.outputs.map((d, i) => (
                  <option key={d.deviceId || i} value={d.deviceId}>
                    {d.label || `Speaker ${i + 1}`}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Live Mic Test Meter & Noise Gate */}
          <div className="p-3.5 rounded-xl bg-[#1A202E] border border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                <Mic className="w-3.5 h-3.5 text-emerald-400" />
                <span>Mic Sensitivity &amp; Live Level</span>
              </span>
              {!micActive && (
                <button
                  type="button"
                  onClick={onStartMic}
                  className="text-xs font-semibold text-indigo-400 hover:text-indigo-300 cursor-pointer"
                >
                  Test Mic
                </button>
              )}
            </div>

            <div className="relative h-2.5 rounded-full bg-[#0B0E14] overflow-hidden">
              <div
                className="h-full bg-emerald-500 transition-all duration-75"
                style={{ width: `${micLevel}%` }}
              />
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-amber-400"
                style={{ left: `${Math.min(100, settings.inputSensitivity * 0.35)}%` }}
                title="Noise gate threshold"
              />
            </div>

            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Noise Gate Threshold</span>
              <span className="font-mono tabular-nums">{settings.inputSensitivity}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={settings.inputSensitivity}
              onChange={(e) =>
                onUpdate({ ...settings, inputSensitivity: Number(e.target.value) })
              }
              className="w-full accent-indigo-500 h-1.5 cursor-pointer"
            />
          </div>

          {/* Volume Sliders */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3 rounded-xl bg-[#1A202E] border border-white/10">
              <div className="flex justify-between text-xs font-medium mb-2">
                <span>Input Volume</span>
                <span className="font-mono tabular-nums text-indigo-400">
                  {settings.inputVolume}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={150}
                value={settings.inputVolume}
                onChange={(e) =>
                  onUpdate({ ...settings, inputVolume: Number(e.target.value) })
                }
                className="w-full accent-indigo-500 cursor-pointer"
              />
            </div>
            <div className="p-3 rounded-xl bg-[#1A202E] border border-white/10">
              <div className="flex justify-between text-xs font-medium mb-2">
                <span>Master Output</span>
                <span className="font-mono tabular-nums text-indigo-400">
                  {settings.outputVolume}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={150}
                value={settings.outputVolume}
                onChange={(e) =>
                  onUpdate({ ...settings, outputVolume: Number(e.target.value) })
                }
                className="w-full accent-indigo-500 cursor-pointer"
              />
            </div>
          </div>

          {/* DSP Toggles */}
          <div className="space-y-2">
            {(
              [
                {
                  key: "noiseSuppression",
                  label: "Noise Suppression",
                  desc: "Filter keyboard clicks and background fan noise",
                },
                {
                  key: "echoCancellation",
                  label: "Echo Cancellation",
                  desc: "Prevent speaker audio from looping back into your mic",
                },
                {
                  key: "autoGainControl",
                  label: "Auto Gain Control",
                  desc: "Balance quiet and loud voices automatically",
                },
                {
                  key: "pushToTalk",
                  label: "Push-to-Talk (Spacebar)",
                  desc: "Hold Spacebar to transmit voice instead of always-on mic",
                },
              ] as const
            ).map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => toggle(item.key)}
                className="w-full flex items-center justify-between p-3 rounded-xl bg-[#1A202E] hover:bg-[#20283A] border border-white/10 text-left cursor-pointer"
              >
                <div>
                  <div className="text-sm font-medium text-white">{item.label}</div>
                  <div className="text-xs text-slate-400">{item.desc}</div>
                </div>
                <span
                  className={`w-10 h-5.5 rounded-full p-0.5 transition-colors shrink-0 ${
                    settings[item.key] ? "bg-indigo-600" : "bg-slate-700"
                  }`}
                >
                  <span
                    className={`block w-4.5 h-4.5 rounded-full bg-white transition-transform ${
                      settings[item.key] ? "translate-x-4.5" : "translate-x-0"
                    }`}
                  />
                </span>
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-sm cursor-pointer"
        >
          Done
        </button>
      </div>
    </div>
  );
}

interface ProfileModalProps {
  open: boolean;
  profile: UserProfile;
  onSave: (next: UserProfile) => void;
  onClose: () => void;
}

export function ProfileModal({ open, profile, onSave, onClose }: ProfileModalProps) {
  const [draft, setDraft] = useState<UserProfile>(profile);
  const [interestsText, setInterestsText] = useState(profile.interests.join(", "));

  React.useEffect(() => {
    if (open) {
      setDraft(profile);
      setInterestsText(profile.interests.join(", "));
    }
  }, [open, profile]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedInterests = interestsText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 6);
    onSave({
      ...draft,
      displayName: draft.displayName.trim() || "Guest",
      handle: draft.handle.trim() || "@guest",
      interests: parsedInterests.length > 0 ? parsedInterests : ["Voice Chat"],
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-2xl bg-[#141925] border border-white/10 shadow-2xl p-6 text-slate-100 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <User className="w-5 h-5 text-indigo-400" />
            <h3 className="font-bold text-base text-white">Edit Profile &amp; Avatar</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-2">
              Choose Avatar
            </label>
            <div className="grid grid-cols-6 gap-2">
              {AVATAR_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDraft({ ...draft, avatar: opt.id })}
                  title={opt.label}
                  className={`p-1 rounded-full transition-all cursor-pointer ${
                    draft.avatar === opt.id
                      ? "ring-2 ring-indigo-500 bg-indigo-500/20"
                      : "opacity-75 hover:opacity-100"
                  }`}
                >
                  <div className="w-10 h-10 rounded-full overflow-hidden">
                    <AvatarGraphic style={opt.id} />
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Display Name
              </label>
              <input
                type="text"
                maxLength={24}
                value={draft.displayName}
                onChange={(e) => setDraft({ ...draft, displayName: e.target.value })}
                className="w-full bg-[#1C2333] border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Handle
              </label>
              <input
                type="text"
                maxLength={24}
                value={draft.handle}
                onChange={(e) => setDraft({ ...draft, handle: e.target.value })}
                className="w-full bg-[#1C2333] border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Interests (comma separated)
            </label>
            <input
              type="text"
              value={interestsText}
              onChange={(e) => setInterestsText(e.target.value)}
              placeholder="Music, Gaming, Coding, Lo-Fi"
              className="w-full bg-[#1C2333] border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Short Bio (shared only if you Reveal Profile)
            </label>
            <textarea
              rows={2}
              maxLength={140}
              value={draft.bio}
              onChange={(e) => setDraft({ ...draft, bio: e.target.value })}
              className="w-full bg-[#1C2333] border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500 resize-none"
            />
          </div>
        </div>

        <button
          type="submit"
          className="mt-5 w-full py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-sm cursor-pointer"
        >
          Save Profile
        </button>
      </form>
    </div>
  );
}

interface E2EEInfoModalProps {
  open: boolean;
  frameE2EECapable: boolean;
  peers: PeerState[];
  peerMetrics: Record<string, PeerAudioMetrics>;
  myPeerId: string | null;
  onClose: () => void;
}

export function E2EEInfoModal({
  open,
  frameE2EECapable,
  peers,
  peerMetrics,
  myPeerId,
  onClose,
}: E2EEInfoModalProps) {
  if (!open) return null;

  const entries = Object.values(peerMetrics);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl bg-[#141925] border border-white/10 shadow-2xl p-6 text-slate-100">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
            <div>
              <h3 className="font-bold text-base text-white">End-to-End Voice Encryption</h3>
              <p className="text-xs text-slate-400">
                ECDH P-256 Key Exchange + AES-256-GCM Frame Transform
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-3.5 rounded-xl bg-[#1A202E] border border-white/10 text-xs text-slate-300 space-y-2 leading-relaxed">
          <p>
            Your browser supports{" "}
            <strong className="text-white">
              {frameE2EECapable ? "RTCRtpScriptTransform (AES-256-GCM Frame E2EE)" : "DTLS-SRTP"}
            </strong>
            . Every connected peer exchanges ephemeral ECDH P-256 public keys and derives a shared secret locally—the signaling server never sees your voice or encryption keys.
          </p>
        </div>

        <div className="mt-4 space-y-2">
          <div className="text-xs font-semibold text-slate-400">
            Active Peer Verification Codes
          </div>
          {entries.length === 0 ? (
            <div className="p-3 rounded-xl bg-[#1A202E] border border-white/10 text-xs text-slate-400">
              No remote peers currently connected. Once another user joins, their 12-digit E2EE safety code and live RTT latency appear here.
            </div>
          ) : (
            entries.map((m) => {
              const peerObj = peers.find((p) => p.peerId === m.peerId && p.peerId !== myPeerId);
              return (
                <div
                  key={m.peerId}
                  className="p-3 rounded-xl bg-[#1A202E] border border-white/10 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="text-xs font-semibold text-white">
                      {peerObj?.displayName ?? "Connected Partner"}
                    </div>
                    <div className="text-[11px] text-slate-400 flex items-center gap-1.5 mt-0.5">
                      <Lock className="w-3 h-3 text-emerald-400" />
                      <span>
                        {m.e2eeMode === "aes-gcm-frame" ? "AES-256-GCM Frame" : "DTLS-SRTP"}
                      </span>
                      <span>·</span>
                      <span className="font-mono tabular-nums">
                        {m.rttMs ?? "--"}ms
                      </span>
                    </div>
                  </div>
                  <div className="font-mono tabular-nums text-xs font-bold text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 px-2.5 py-1 rounded">
                    {m.safetyCode ?? "Pending"}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-sm cursor-pointer"
        >
          Close
        </button>
      </div>
    </div>
  );
}

export function ReportModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [reason, setReason] = useState("Harassment or hate speech");
  const [submitted, setSubmitted] = useState(false);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl bg-[#141925] border border-white/10 shadow-2xl p-6 text-slate-100">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <ShieldAlert className="w-5 h-5 text-rose-400" />
            <h3 className="font-bold text-base text-white">Report &amp; Disconnect</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        {submitted ? (
          <div className="py-6 text-center">
            <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto mb-2" />
            <p className="font-semibold text-white">Report Recorded</p>
            <p className="text-xs text-slate-400 mt-1">
              You can click Next Stranger or End Call to leave immediately.
            </p>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setSubmitted(true);
              setTimeout(() => {
                setSubmitted(false);
                onClose();
              }, 1400);
            }}
            className="space-y-2.5"
          >
            {[
              "Harassment or hate speech",
              "Spam or loud mic abuse",
              "Inappropriate audio",
              "Impersonation",
            ].map((item) => (
              <label
                key={item}
                className="flex items-center gap-3 p-3 rounded-xl bg-[#1A202E] border border-white/10 cursor-pointer text-sm"
              >
                <input
                  type="radio"
                  name="report-reason"
                  checked={reason === item}
                  onChange={() => setReason(item)}
                  className="accent-rose-500"
                />
                <span>{item}</span>
              </label>
            ))}
            <button
              type="submit"
              className="mt-3 w-full py-2.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-semibold text-sm cursor-pointer"
            >
              Submit Report
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export function HelpModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl bg-[#141925] border border-white/10 shadow-2xl p-6 text-slate-100">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <HelpCircle className="w-5 h-5 text-indigo-400" />
            <h3 className="font-bold text-base text-white">How Stranger Lounge Works</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="space-y-2.5 text-xs text-slate-300 leading-relaxed">
          <div className="p-3 rounded-xl bg-[#1A202E] border border-white/10">
            <strong className="text-white block mb-0.5">1. Real-Time Voice Channels</strong>
            Pick any room in the sidebar. All connected users show up in the channel list and on the lounge seats—adjust anyone&apos;s volume individually from 0% to 200%.
          </div>
          <div className="p-3 rounded-xl bg-[#1A202E] border border-white/10">
            <strong className="text-white block mb-0.5">2. End-to-End Encrypted Voice</strong>
            Audio uses 48 kHz Opus with FEC over WebRTC plus ECDH P-256 + AES-256-GCM frame encryption where supported. Compare the 12-digit safety code with your partner to verify.
          </div>
          <div className="p-3 rounded-xl bg-[#1A202E] border border-white/10">
            <strong className="text-white block mb-0.5">3. Testing Multi-User Voice</strong>
            Click <strong>Invite Link</strong> and open it in a second browser window or on your phone to test real two-way E2EE voice right away.
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-sm cursor-pointer"
        >
          Got it
        </button>
      </div>
    </div>
  );
}
