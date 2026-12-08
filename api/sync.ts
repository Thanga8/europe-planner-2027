import { get, put } from '@vercel/blob';

const ROOM_HASH_REGEX = /^[a-f0-9]{64}$/;
const MAX_BODY_BYTES = 250_000;

interface StoredSyncBlob {
  version: number;
  updatedAt: string;
  payload: {
    ciphertext: string;
    iv: string;
    salt: string;
  };
}

function getBlobPathname(roomHash: string): string {
  return `couple-sync/${roomHash}.json`;
}

function jsonNoStore(data: unknown, status = 200): Response {
  return Response.json(data, {
    status,
    headers: {
      'Cache-Control': 'no-store, no-cache, must-revalidate',
    },
  });
}

export async function GET(request: Request): Promise<Response> {
  try {
    if (!process.env.BLOB_READ_WRITE_TOKEN) {
      return jsonNoStore({ error: 'Blob storage is not configured on the server.' }, 503);
    }

    const url = new URL(request.url);
    const roomHash = (url.searchParams.get('room') || '').trim().toLowerCase();
    if (!ROOM_HASH_REGEX.test(roomHash)) {
      return jsonNoStore({ error: 'Invalid room identifier.' }, 400);
    }

    const result = await get(getBlobPathname(roomHash), {
      access: 'private',
      useCache: false,
    });

    if (!result || result.statusCode !== 200 || !result.stream) {
      return jsonNoStore({ exists: false, version: 0 });
    }

    const rawText = await new Response(result.stream).text();
    const parsed = JSON.parse(rawText) as StoredSyncBlob;

    return jsonNoStore({
      exists: true,
      version: parsed.version || 0,
      updatedAt: parsed.updatedAt || null,
      payload: parsed.payload,
    });
  } catch (error) {
    console.error('Couple sync GET error:', error);
    return jsonNoStore({ error: 'Failed to read encrypted sync state.' }, 500);
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    if (!process.env.BLOB_READ_WRITE_TOKEN) {
      return jsonNoStore({ error: 'Blob storage is not configured on the server.' }, 503);
    }

    const rawBody = await request.text();
    if (!rawBody || rawBody.length > MAX_BODY_BYTES) {
      return jsonNoStore({ error: 'Encrypted payload too large or empty.' }, 400);
    }

    const body = JSON.parse(rawBody) as {
      roomHash?: string;
      version?: number;
      updatedAt?: string;
      payload?: { ciphertext?: unknown; iv?: unknown; salt?: unknown };
    };

    const roomHash = (body.roomHash || '').trim().toLowerCase();
    if (!ROOM_HASH_REGEX.test(roomHash)) {
      return jsonNoStore({ error: 'Invalid room identifier.' }, 400);
    }

    const p = body.payload;
    if (
      !p ||
      typeof p.ciphertext !== 'string' ||
      typeof p.iv !== 'string' ||
      typeof p.salt !== 'string'
    ) {
      return jsonNoStore({ error: 'Malformed encrypted payload.' }, 400);
    }

    const version = typeof body.version === 'number' && Number.isFinite(body.version)
      ? body.version
      : Date.now();
    const updatedAt = typeof body.updatedAt === 'string' && body.updatedAt
      ? body.updatedAt
      : new Date().toISOString();

    const record: StoredSyncBlob = {
      version,
      updatedAt,
      payload: {
        ciphertext: p.ciphertext,
        iv: p.iv,
        salt: p.salt,
      },
    };

    await put(getBlobPathname(roomHash), JSON.stringify(record), {
      access: 'private',
      allowOverwrite: true,
      contentType: 'application/json',
    });

    return jsonNoStore({ ok: true, version, updatedAt });
  } catch (error) {
    console.error('Couple sync POST error:', error);
    return jsonNoStore({ error: 'Failed to save encrypted sync state.' }, 500);
  }
}
