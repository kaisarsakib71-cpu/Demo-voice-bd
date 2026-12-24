/// <reference lib="webworker" />

interface EncodedFrame {
  data: ArrayBuffer;
  timestamp: number;
  type?: string;
}

interface RTCTransformEvent extends Event {
  transformer: {
    readable: ReadableStream<EncodedFrame>;
    writable: WritableStream<EncodedFrame>;
    options: {
      operation: "encrypt" | "decrypt";
      peerId: string;
    };
  };
}

const MAGIC_0 = 0xe2;
const MAGIC_1 = 0xee;
const IV_LEN = 12;
const TRAILER_LEN = IV_LEN + 2;

const keyMap = new Map<string, CryptoKey>();
const ivCounterMap = new Map<string, number>();

self.onmessage = async (event: MessageEvent) => {
  const data = event.data as
    | { type: "set-key"; peerId: string; rawKey: ArrayBuffer }
    | { type: "clear-key"; peerId: string };

  if (data.type === "set-key") {
    try {
      const key = await crypto.subtle.importKey(
        "raw",
        data.rawKey,
        { name: "AES-GCM", length: 256 },
        false,
        ["encrypt", "decrypt"]
      );
      keyMap.set(data.peerId, key);
      ivCounterMap.set(data.peerId, 0);
    } catch {
      // Ignore malformed key
    }
  } else if (data.type === "clear-key") {
    keyMap.delete(data.peerId);
    ivCounterMap.delete(data.peerId);
  }
};

function nextIv(peerId: string): Uint8Array<ArrayBuffer> {
  const counter = (ivCounterMap.get(peerId) ?? 0) + 1;
  ivCounterMap.set(peerId, counter);
  const buf = new ArrayBuffer(IV_LEN);
  const iv = new Uint8Array(buf);
  // 4 random-ish prefix + 8-byte monotonic counter for strict AES-GCM IV uniqueness
  crypto.getRandomValues(iv.subarray(0, 4));
  const view = new DataView(buf);
  view.setUint32(4, Math.floor(counter / 0x100000000));
  view.setUint32(8, counter >>> 0);
  return iv;
}

(self as unknown as { onrtctransform: (e: RTCTransformEvent) => void }).onrtctransform = (
  event: RTCTransformEvent
) => {
  const { readable, writable, options } = event.transformer;
  const { operation, peerId } = options;

  const transformStream = new TransformStream<EncodedFrame, EncodedFrame>({
    async transform(frame, controller) {
      // Pass through empty DTX frames unchanged
      if (!frame.data || frame.data.byteLength === 0) {
        controller.enqueue(frame);
        return;
      }

      const key = keyMap.get(peerId);
      if (!key) {
        // Key exchange still finishing (<30ms); drop frame so no unencrypted audio leaks
        return;
      }

      if (operation === "encrypt") {
        try {
          const iv = nextIv(peerId);
          const encrypted = await crypto.subtle.encrypt(
            { name: "AES-GCM", iv },
            key,
            frame.data
          );
          const out = new Uint8Array(encrypted.byteLength + TRAILER_LEN);
          out.set(new Uint8Array(encrypted), 0);
          out.set(iv, encrypted.byteLength);
          out[encrypted.byteLength + IV_LEN] = MAGIC_0;
          out[encrypted.byteLength + IV_LEN + 1] = MAGIC_1;
          frame.data = out.buffer;
          controller.enqueue(frame);
        } catch {
          // Drop frame on transient encryption failure
        }
      } else {
        const view = new Uint8Array(frame.data);
        if (
          view.byteLength <= TRAILER_LEN ||
          view[view.byteLength - 2] !== MAGIC_0 ||
          view[view.byteLength - 1] !== MAGIC_1
        ) {
          return;
        }
        try {
          const cipherLen = view.byteLength - TRAILER_LEN;
          const ciphertext = view.subarray(0, cipherLen);
          const iv = view.subarray(cipherLen, cipherLen + IV_LEN);
          const decrypted = await crypto.subtle.decrypt(
            { name: "AES-GCM", iv },
            key,
            ciphertext
          );
          frame.data = decrypted;
          controller.enqueue(frame);
        } catch {
          // Drop tampered or stale-key frame silently
        }
      }
    },
  });

  readable.pipeThrough(transformStream).pipeTo(writable).catch(() => {});
};
