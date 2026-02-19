/**
 * Invite code system for connecting overlays to remote relay rooms.
 *
 * An invite code encodes a relay URL + room ID into a compact string.
 * Two formats are supported:
 *
 * 1. **Full invite**: base64url encoding of "url#room"
 *    e.g., encodeInvite("wss://relay.app", "clover") → "d3NzOi8vcmVsYXkuYXBwI2Nsb3Zlcg"
 *
 * 2. **Short invite**: just the room name (requires a default relay URL)
 *    e.g., "clover-abc123" — decoded using the configured default relay
 */

export interface InviteTarget {
  url: string;
  room: string;
}

/** Encode a relay URL and room into a compact invite code. */
export function encodeInvite(url: string, room: string): string {
  const raw = `${url}#${room}`;
  return toBase64Url(raw);
}

/**
 * Decode an invite code back into a relay URL and room.
 *
 * If the code is a valid base64url string containing '#', it's a full invite.
 * Otherwise, it's treated as a plain room name on the default relay.
 *
 * @param code - The invite code to decode
 * @param defaultRelayUrl - Fallback relay URL for short (room-only) codes
 * @throws If the code is a plain room name and no default relay URL is provided
 */
export function decodeInvite(code: string, defaultRelayUrl?: string): InviteTarget {
  // Try decoding as base64url first
  try {
    const decoded = fromBase64Url(code);
    const hashIndex = decoded.indexOf('#');
    if (hashIndex > 0) {
      const url = decoded.substring(0, hashIndex);
      const room = decoded.substring(hashIndex + 1);
      // Sanity check: URL should start with ws:// or wss://
      if ((url.startsWith('ws://') || url.startsWith('wss://')) && room.length > 0) {
        return { url, room };
      }
    }
  } catch {
    // Not valid base64 — fall through to short code handling
  }

  // Treat as a plain room name
  if (!defaultRelayUrl) {
    throw new Error(
      `Cannot decode invite code "${code}": not a full invite and no default relay URL configured`,
    );
  }

  return { url: defaultRelayUrl, room: code };
}

// ── Base64URL helpers (no Node.js Buffer dependency for portability) ──

function toBase64Url(str: string): string {
  // Use Buffer in Node.js (available in Electron too)
  const base64 = Buffer.from(str, 'utf-8').toString('base64');
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(encoded: string): string {
  let base64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
  // Restore padding
  while (base64.length % 4 !== 0) {
    base64 += '=';
  }
  return Buffer.from(base64, 'base64').toString('utf-8');
}
