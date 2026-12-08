import { TripBookingItem, SyncedBookingEntry } from '../types';
import { EncryptedPayload, encryptWithPin, decryptWithPin } from './crypto';

export interface SyncPlaintextEnvelope {
  v: 1 | 2;
  scope: 'amounts_and_status' | 'details_and_amounts';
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
 * Strips all private credentials/media (PNRs, PDFs, QR codes, emergency contacts, notes, URLs)
 * and extracts ONLY activity/booking names, locations, dates, amounts & status.
 */
export function extractAmountsOnlySnapshot(
  bookings: TripBookingItem[],
  timestamps: Record<string, number>
): Record<string, SyncedBookingEntry> {
  const entries: Record<string, SyncedBookingEntry> = {};
  const activeIds = new Set<string>();

  for (const item of bookings) {
    activeIds.add(item.id);
    entries[item.id] = {
      id: item.id,
      date: item.date,
      dayNumber: item.dayNumber,
      category: item.category,
      title: item.title,
      location: item.location,
      checkOutDate: item.checkOutDate,
      nightsCount: item.nightsCount,
      mergedDayNumbers: item.mergedDayNumbers,
      mergedItemIds: item.mergedItemIds,
      bookingStatus: item.bookingStatus,
      plannedCostINR: item.plannedCostINR,
      bookedCostINR: item.bookedCostINR,
      bookedCostOriginal: item.bookedCostOriginal,
      bookedCurrency: item.bookedCurrency || 'INR',
      isRefundable: item.isRefundable,
      cancellationDeadline: item.cancellationDeadline,
      cancellationFeeINR: item.cancellationFeeINR || 0,
      updatedAt: timestamps[item.id] || 0,
    };
  }

  // Include deletion/merge tombstones for tracked booking IDs no longer in local list
  for (const [id, ts] of Object.entries(timestamps)) {
    if (id.startsWith('__') || activeIds.has(id) || !ts) continue;
    entries[id] = {
      id,
      deleted: true,
      bookingStatus: 'cancelled',
      plannedCostINR: 0,
      bookedCostINR: null,
      bookedCostOriginal: null,
      bookedCurrency: 'INR',
      isRefundable: false,
      cancellationFeeINR: 0,
      updatedAt: ts,
    };
  }

  return entries;
}

function arraysEqual(a?: number[], b?: number[]): boolean {
  if (!a && !b) return true;
  if (!a || !b || a.length !== b.length) return false;
  return a.every((v, idx) => v === b[idx]);
}

function hasSyncedFieldsDiff(local: TripBookingItem, remote: SyncedBookingEntry): boolean {
  if (
    local.bookingStatus !== remote.bookingStatus ||
    local.plannedCostINR !== remote.plannedCostINR ||
    local.bookedCostINR !== remote.bookedCostINR ||
    local.bookedCostOriginal !== remote.bookedCostOriginal ||
    local.bookedCurrency !== remote.bookedCurrency ||
    local.isRefundable !== remote.isRefundable ||
    (local.cancellationFeeINR || 0) !== (remote.cancellationFeeINR || 0)
  ) {
    return true;
  }

  if (remote.title !== undefined && local.title !== remote.title) return true;
  if (remote.location !== undefined && local.location !== remote.location) return true;
  if (remote.date !== undefined && local.date !== remote.date) return true;
  if (remote.dayNumber !== undefined && local.dayNumber !== remote.dayNumber) return true;
  if (remote.category !== undefined && local.category !== remote.category) return true;
  if (remote.checkOutDate !== undefined && local.checkOutDate !== remote.checkOutDate) return true;
  if (remote.nightsCount !== undefined && local.nightsCount !== remote.nightsCount) return true;
  if (remote.mergedDayNumbers !== undefined && !arraysEqual(local.mergedDayNumbers, remote.mergedDayNumbers)) return true;
  if (
    remote.cancellationDeadline !== undefined &&
    local.cancellationDeadline !== remote.cancellationDeadline
  ) {
    return true;
  }

  return false;
}

function buildBookingFromRemote(remote: SyncedBookingEntry): TripBookingItem {
  const isRefund = Boolean(remote.isRefundable);
  return {
    id: remote.id,
    date: remote.date || '2027-02-06',
    dayNumber: remote.dayNumber || 1,
    category: remote.category || 'activity',
    title: remote.title || 'Shared Booking',
    location: remote.location || 'Europe',
    details: '',
    plannedCostINR: remote.plannedCostINR || 0,
    bookedCostINR: remote.bookedCostINR ?? null,
    bookedCostOriginal: remote.bookedCostOriginal ?? null,
    bookedCurrency: remote.bookedCurrency || 'INR',
    bookingStatus: remote.bookingStatus,
    provider: '',
    confirmationNumber: '',
    cancellationDeadline: remote.cancellationDeadline ?? null,
    isRefundable: isRefund,
    refundPolicy:
      remote.bookingStatus === 'not_booked'
        ? 'Not booked yet'
        : isRefund
        ? 'Free cancellation'
        : 'Non-refundable booking',
    cancellationFeeINR: remote.cancellationFeeINR || 0,
    emergencyContact: '',
    bookingUrl: '',
    notes: '',
    checkOutDate: remote.checkOutDate,
    nightsCount: remote.nightsCount,
    mergedDayNumbers: remote.mergedDayNumbers,
    mergedItemIds: remote.mergedItemIds,
  };
}

/**
 * Two-way per-booking merge using entry timestamps (last-write-wins per item).
 * Preserves local PDFs, QR passes, PNRs, notes & contacts strictly on device.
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

  const localIds = new Set<string>();
  const mergedBookings: TripBookingItem[] = [];

  for (const item of localBookings) {
    localIds.add(item.id);
    const remote = remoteEntries[item.id];
    const localTs = localTimestamps[item.id] || 0;

    if (!remote) {
      if (localTs > 0) {
        needsPush = true;
      }
      mergedBookings.push(item);
      continue;
    }

    const remoteTs = remote.updatedAt || 0;

    if (remoteTs > localTs) {
      mergedTimestamps[item.id] = remoteTs;
      if (remote.deleted) {
        appliedFromRemoteCount += 1;
        continue;
      }
      if (hasSyncedFieldsDiff(item, remote)) {
        appliedFromRemoteCount += 1;
        mergedBookings.push({
          ...item,
          date: remote.date ?? item.date,
          dayNumber: remote.dayNumber ?? item.dayNumber,
          category: remote.category ?? item.category,
          title: remote.title ?? item.title,
          location: remote.location ?? item.location,
          checkOutDate: remote.checkOutDate !== undefined ? remote.checkOutDate : item.checkOutDate,
          nightsCount: remote.nightsCount !== undefined ? remote.nightsCount : item.nightsCount,
          mergedDayNumbers:
            remote.mergedDayNumbers !== undefined ? remote.mergedDayNumbers : item.mergedDayNumbers,
          mergedItemIds:
            remote.mergedItemIds !== undefined ? remote.mergedItemIds : item.mergedItemIds,
          bookingStatus: remote.bookingStatus,
          plannedCostINR: remote.plannedCostINR,
          bookedCostINR: remote.bookedCostINR,
          bookedCostOriginal: remote.bookedCostOriginal,
          bookedCurrency: remote.bookedCurrency,
          isRefundable: remote.isRefundable,
          cancellationDeadline:
            remote.cancellationDeadline !== undefined
              ? remote.cancellationDeadline
              : item.cancellationDeadline,
          cancellationFeeINR: remote.cancellationFeeINR,
        });
        continue;
      }
      mergedBookings.push(item);
      continue;
    }

    if (localTs > remoteTs && (remote.deleted || hasSyncedFieldsDiff(item, remote))) {
      needsPush = true;
    }

    mergedBookings.push(item);
  }

  // Bring in new items created/combined on partner device
  for (const [id, remote] of Object.entries(remoteEntries)) {
    if (id.startsWith('__')) continue;
    const remoteTs = remote.updatedAt || 0;
    const localTs = localTimestamps[id] || 0;

    if (!mergedTimestamps[id] || remoteTs > mergedTimestamps[id]) {
      mergedTimestamps[id] = remoteTs;
    }

    if (!localIds.has(id)) {
      if (!remote.deleted && remote.title && remoteTs > localTs) {
        mergedBookings.push(buildBookingFromRemote(remote));
        appliedFromRemoteCount += 1;
      } else if (localTs > remoteTs) {
        // Local device deleted an item that remote still has -> push deletion tombstone
        needsPush = true;
      }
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
  if (
    !parsed ||
    (parsed.scope !== 'amounts_and_status' && parsed.scope !== 'details_and_amounts') ||
    !parsed.entries
  ) {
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
