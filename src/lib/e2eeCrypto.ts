export interface E2EEKeyPair {
  publicKey: CryptoKey;
  privateKey: CryptoKey;
  publicJwk: JsonWebKey;
}

export function isFrameE2EESupported(): boolean {
  if (typeof window === "undefined") return false;
  return (
    typeof (window as unknown as { RTCRtpScriptTransform?: unknown }).RTCRtpScriptTransform !==
      "undefined" &&
    typeof RTCRtpSender !== "undefined" &&
    "transform" in RTCRtpSender.prototype &&
    typeof RTCRtpReceiver !== "undefined" &&
    "transform" in RTCRtpReceiver.prototype &&
    typeof crypto !== "undefined" &&
    typeof crypto.subtle !== "undefined"
  );
}

export async function generateE2EEKeyPair(): Promise<E2EEKeyPair> {
  const pair = await crypto.subtle.generateKey(
    {
      name: "ECDH",
      namedCurve: "P-256",
    },
    true,
    ["deriveBits"]
  );
  const publicJwk = await crypto.subtle.exportKey("jwk", pair.publicKey);
  return {
    publicKey: pair.publicKey,
    privateKey: pair.privateKey,
    publicJwk,
  };
}

export interface DerivedE2EEKeys {
  rawKey: ArrayBuffer;
  aesKey: CryptoKey;
  safetyCode: string;
}

export async function deriveSharedE2EEKeys(
  myPair: E2EEKeyPair,
  remotePublicJwk: JsonWebKey
): Promise<DerivedE2EEKeys> {
  const remotePubKey = await crypto.subtle.importKey(
    "jwk",
    remotePublicJwk,
    {
      name: "ECDH",
      namedCurve: "P-256",
    },
    true,
    []
  );

  const sharedBits = await crypto.subtle.deriveBits(
    {
      name: "ECDH",
      public: remotePubKey,
    },
    myPair.privateKey,
    256
  );

  // Domain-separate via HKDF-SHA256 to derive AES-256-GCM key
  const hkdfBase = await crypto.subtle.importKey("raw", sharedBits, "HKDF", false, [
    "deriveBits",
    "deriveKey",
  ]);

  const salt = new TextEncoder().encode("stranger-lounge-e2ee-v1");
  const info = new TextEncoder().encode("opus-frame-aes-256-gcm");

  const aesKey = await crypto.subtle.deriveKey(
    {
      name: "HKDF",
      hash: "SHA-256",
      salt,
      info,
    },
    hkdfBase,
    { name: "AES-GCM", length: 256 },
    true,
    ["encrypt", "decrypt"]
  );

  const rawKey = await crypto.subtle.exportKey("raw", aesKey);

  // Compute deterministic 12-digit Discord-style safety verification code from sorted public keys
  const mySpki = await crypto.subtle.exportKey("spki", myPair.publicKey);
  const remoteSpki = await crypto.subtle.exportKey("spki", remotePubKey);
  const myB64 = btoa(String.fromCharCode(...new Uint8Array(mySpki)));
  const remoteB64 = btoa(String.fromCharCode(...new Uint8Array(remoteSpki)));
  const ordered = [myB64, remoteB64].sort().join("|");
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ordered));
  const bytes = new Uint8Array(digest);

  const groups: string[] = [];
  for (let i = 0; i < 4; i++) {
    const val = ((bytes[i * 2] << 8) | bytes[i * 2 + 1]) % 10000;
    groups.push(val.toString().padStart(4, "0"));
  }
  const safetyCode = groups.join(" ");

  return { rawKey, aesKey, safetyCode };
}

export async function encryptTextWithAes(aesKey: CryptoKey, plaintext: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(plaintext);
  const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, aesKey, encoded);
  const combined = new Uint8Array(iv.length + cipher.byteLength);
  combined.set(iv, 0);
  combined.set(new Uint8Array(cipher), iv.length);
  return btoa(String.fromCharCode(...combined));
}

export async function decryptTextWithAes(aesKey: CryptoKey, payloadB64: string): Promise<string> {
  const bin = atob(payloadB64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  const iv = bytes.slice(0, 12);
  const cipher = bytes.slice(12);
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, aesKey, cipher);
  return new TextDecoder().decode(plain);
}
