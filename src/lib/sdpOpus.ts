/**
 * Tunes WebRTC SDP Opus codec parameters for Discord-grade crystal-clear voice:
 * - 64 kbps target average bitrate
 * - In-band Forward Error Correction (FEC) for packet-loss resilience
 * - Discontinuous Transmission (DTX) to save bandwidth during silence
 */
export function tuneOpusSdp(sdp: string): string {
  const lines = sdp.split("\r\n");
  let opusPayload: string | null = null;

  for (const line of lines) {
    const match = line.match(/^a=rtpmap:(\d+)\s+opus\/48000/i);
    if (match) {
      opusPayload = match[1];
      break;
    }
  }

  if (!opusPayload) return sdp;

  const fmtpPrefix = `a=fmtp:${opusPayload} `;
  let foundFmtp = false;

  const updated = lines.map((line) => {
    if (!line.startsWith(fmtpPrefix)) return line;
    foundFmtp = true;
    const params = line.slice(fmtpPrefix.length);
    const kv = new Map<string, string>();
    for (const part of params.split(";")) {
      const trimmed = part.trim();
      if (!trimmed) continue;
      const eq = trimmed.indexOf("=");
      if (eq !== -1) {
        kv.set(trimmed.slice(0, eq).trim(), trimmed.slice(eq + 1).trim());
      }
    }
    kv.set("minptime", "10");
    kv.set("useinbandfec", "1");
    kv.set("usedtx", "1");
    kv.set("maxaveragebitrate", "64000");
    kv.set("cbr", "0");

    const serialized = Array.from(kv.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join(";");
    return `${fmtpPrefix}${serialized}`;
  });

  if (!foundFmtp) {
    const rtpmapIdx = updated.findIndex((l) => l.startsWith(`a=rtpmap:${opusPayload} `));
    if (rtpmapIdx !== -1) {
      updated.splice(
        rtpmapIdx + 1,
        0,
        `${fmtpPrefix}minptime=10;useinbandfec=1;usedtx=1;maxaveragebitrate=64000`
      );
    }
  }

  return updated.join("\r\n");
}
