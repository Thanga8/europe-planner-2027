import { TripBookingItem, SyncedBookingEntry } from '../types';
import { EncryptedPayload, encryptWithPin, decryptWithPin } from './crypto';

export interface SyncPlaintextEnvelope {
  v: 1;
  scope: 'amounts_and_status';
  updatedAt: string;
  entries: Record<string, SyncedBookingEntry>;
  exchangeRates?: { EUR: number; CHF: number };
  ratesUpdatedAt?: number;
}

export interface RemoteSyncResponse {
  exists: boolean;
  version: number;
  updatedAt?: string | null;
  payload?: EncryptedPayload;
  error?: string;
}

export function normalizeRoomCode(roomCode: string): string {
  return roomCode.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
}

/**
 * Generates a readable high-entropy pairing code for husband & wife devices.
 */
export function generateCoupleRoomCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(8);
  window.crypto.getRandomValues(bytes);
  const chars = Array.from(bytes, b => alphabet[b % alphabet.length]);
  return `EU27-${chars.slice(0, 4).join('')}-${chars.slice(4, 8).join('')}`;
}

/**
 * Derives a 64-char SHA-256 hex room identifier so raw room codes never leave the device.
 */
export async function deriveRoomHash(roomCode: string): Promise<string> {
  const normalized = normalizeRoomCode(roomCode);
  const encoded = new TextEncoder().encode(`europe27-couple-sync-v1:${normalized}`);
  const hashBuffer = await window.crypto.subtle.digest('SHA-256', encoded);
  return Array.from(new Uint8Array(hashBuffer))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

function buildEncryptionKeyMaterial(roomCode: string, passphrase: string): string {
  return `${passphrase.trim()}::${normalizeRoomCode(roomCode)}`;
}

/**
 * Strips all sensitive fields (titles, hotels, PNRs, locations, notes, attachments)
 * and extracts ONLY amounts & status per booking ID.
 */
export function extractAmountsOnlySnapshot(
  bookings: TripBookingItem[],
  timestamps: Record<string, number>
): Record<string, SyncedBookingEntry> {
  const entries: Record<string, SyncedBookingEntry> = {};
  for (const item of bookings) {
    entries[item.id] = {
      id: item.id,
      bookingStatus: item.bookingStatus,
      plannedCostINR: item.plannedCostINR,
      bookedCostINR: item.bookedCostINR,
      bookedCostOriginal: item.bookedCostOriginal,
      bookedCurrency: item.bookedCurrency || 'INR',
      isRefundable: item.isRefundable,
      cancellationFeeINR: item.cancellationFeeINR || 0,
      updatedAt: timestamps[item.id] || 0,
    };
  }
  return entries;
}

function hasAmountOrStatusDiff(local: TripBookingItem, remote: SyncedBookingEntry): boolean {
  return (
    local.bookingStatus !== remote.bookingStatus ||
    local.plannedCostINR !== remote.plannedCostINR ||
    local.bookedCostINR !== remote.bookedCostINR ||
    local.bookedCostOriginal !== remote.bookedCostOriginal ||
    local.bookedCurrency !== remote.bookedCurrency ||
    local.isRefundable !== remote.isRefundable ||
    (local.cancellationFeeINR || 0) !== (remote.cancellationFeeINR || 0)
  );
}

/**
 * Two-way per-booking merge using entry timestamps (last-write-wins per item).
 */
export function mergeAmountsOnlySnapshots(
  localBookings: TripBookingItem[],
  localTimestamps: Record<string, number>,
  remoteEntries: Record<string, SyncedBookingEntry>
): {
  mergedBookings: TripBookingItem[];
  mergedTimestamps: Record<string, number>;
  appliedFromRemoteCount: number;
  needsPush: boolean;
} {
  const mergedTimestamps: Record<string, number> = { ...localTimestamps };
  let appliedFromRemoteCount = 0;
  let needsPush = false;

  const mergedBookings = localBookings.map(item => {
    const remote = remoteEntries[item.id];
    const localTs = localTimestamps[item.id] || 0;

    if (!remote) {
      if (localTs > 0) {
        needsPush = true;
      }
      return item;
    }

    const remoteTs = remote.updatedAt || 0;

    if (remoteTs > localTs) {
      mergedTimestamps[item.id] = remoteTs;
      if (hasAmountOrStatusDiff(item, remote)) {
        appliedFromRemoteCount += 1;
        return {
          ...item,
          bookingStatus: remote.bookingStatus,
          plannedCostINR: remote.plannedCostINR,
          bookedCostINR: remote.bookedCostINR,
          bookedCostOriginal: remote.bookedCostOriginal,
          bookedCurrency: remote.bookedCurrency,
          isRefundable: remote.isRefundable,
          cancellationFeeINR: remote.cancellationFeeINR,
        };
      }
      return item;
    }

    if (localTs > remoteTs && hasAmountOrStatusDiff(item, remote)) {
      needsPush = true;
    }

    return item;
  });

  // Also preserve newer timestamps for any items not present locally
  for (const [id, remote] of Object.entries(remoteEntries)) {
    if (!mergedTimestamps[id] || remote.updatedAt > mergedTimestamps[id]) {
      mergedTimestamps[id] = remote.updatedAt;
    }
  }

  return {
    mergedBookings,
    mergedTimestamps,
    appliedFromRemoteCount,
    needsPush,
  };
}

export async function encryptSyncEnvelope(
  envelope: SyncPlaintextEnvelope,
  roomCode: string,
  passphrase: string
): Promise<EncryptedPayload> {
  return encryptWithPin(
    JSON.stringify(envelope),
    buildEncryptionKeyMaterial(roomCode, passphrase)
  );
}

export async function decryptSyncEnvelope(
  payload: EncryptedPayload,
  roomCode: string,
  passphrase: string
): Promise<SyncPlaintextEnvelope> {
  const plaintext = await decryptWithPin(
    payload,
    buildEncryptionKeyMaterial(roomCode, passphrase)
  );
  const parsed = JSON.parse(plaintext) as SyncPlaintextEnvelope;
  if (!parsed || parsed.scope !== 'amounts_and_status' || !parsed.entries) {
    throw new Error('Incompatible sync payload format.');
  }
  return parsed;
}

export async function fetchRemoteSyncBlob(roomHash: string): Promise<RemoteSyncResponse> {
  const response = await fetch(`/api/sync?room=${encodeURIComponent(roomHash)}`, {
    method: 'GET',
    cache: 'no-store',
  });
  const data = (await response.json()) as RemoteSyncResponse;
  if (!response.ok) {
    throw new Error(data.error || `Sync read failed (${response.status})`);
  }
  return data;
}

export async function uploadRemoteSyncBlob(
  roomHash: string,
  payload: EncryptedPayload,
  version: number,
  updatedAt: string
): Promise<{ ok: boolean; version: number; updatedAt: string }> {
  const response = await fetch('/api/sync', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ roomHash, version, updatedAt, payload }),
  });
  const data = (await response.json()) as {
    ok?: boolean;
    version?: number;
    updatedAt?: string;
    error?: string;
  };
  if (!response.ok || !data.ok) {
    throw new Error(data.error || `Sync write failed (${response.status})`);
  }
  return {
    ok: true,
    version: data.version || version,
    updatedAt: data.updatedAt || updatedAt,
  };
}
