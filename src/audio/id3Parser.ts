/**
 * Lightweight zero-dependency client-side ID3v2 (v2.2 / v2.3 / v2.4) metadata & APIC cover art parser.
 * Extracts TIT2 (title), TPE1 (artist), and embedded album art directly from uploaded .mp3 files.
 */

export interface Id3Metadata {
  title?: string;
  artist?: string;
  coverArtUrl?: string;
}

function readSynchsafeInt(view: DataView, offset: number): number {
  return (
    ((view.getUint8(offset) & 0x7f) << 21) |
    ((view.getUint8(offset + 1) & 0x7f) << 14) |
    ((view.getUint8(offset + 2) & 0x7f) << 7) |
    (view.getUint8(offset + 3) & 0x7f)
  );
}

function readUint24(view: DataView, offset: number): number {
  return (
    (view.getUint8(offset) << 16) |
    (view.getUint8(offset + 1) << 8) |
    view.getUint8(offset + 2)
  );
}

function decodeAscii(bytes: Uint8Array, start: number, len: number): string {
  let out = '';
  const end = Math.min(bytes.length, start + len);
  for (let i = start; i < end; i++) {
    out += String.fromCharCode(bytes[i]);
  }
  return out;
}

function decodeTextFrame(bytes: Uint8Array): string {
  if (bytes.length < 2) return '';
  const encoding = bytes[0];
  const payload = bytes.subarray(1);

  try {
    let text = '';
    if (encoding === 0) {
      text = new TextDecoder('iso-8859-1').decode(payload);
    } else if (encoding === 1) {
      // UTF-16 with BOM
      if (payload.length >= 2 && payload[0] === 0xfe && payload[1] === 0xff) {
        text = new TextDecoder('utf-16be').decode(payload.subarray(2));
      } else if (payload.length >= 2 && payload[0] === 0xff && payload[1] === 0xfe) {
        text = new TextDecoder('utf-16le').decode(payload.subarray(2));
      } else {
        text = new TextDecoder('utf-16le').decode(payload);
      }
    } else if (encoding === 2) {
      text = new TextDecoder('utf-16be').decode(payload);
    } else {
      text = new TextDecoder('utf-8').decode(payload);
    }
    return text.replace(/\0+$/g, '').trim();
  } catch {
    return decodeAscii(payload, 0, payload.length).replace(/\0+$/g, '').trim();
  }
}

function findTerminator(bytes: Uint8Array, start: number, isUtf16: boolean): number {
  if (isUtf16) {
    for (let i = start; i + 1 < bytes.length; i += 2) {
      if (bytes[i] === 0 && bytes[i + 1] === 0) return i + 2;
    }
    return bytes.length;
  }
  for (let i = start; i < bytes.length; i++) {
    if (bytes[i] === 0) return i + 1;
  }
  return bytes.length;
}

function normalizeImageMime(rawMime: string, imgBytes: Uint8Array): string {
  const clean = rawMime.trim().toLowerCase();
  if (clean === 'image/jpeg' || clean === 'image/jpg' || clean === 'jpg') return 'image/jpeg';
  if (clean === 'image/png' || clean === 'png') return 'image/png';
  if (clean === 'image/webp' || clean === 'webp') return 'image/webp';
  // Magic-byte sniff fallback
  if (imgBytes.length >= 3 && imgBytes[0] === 0xff && imgBytes[1] === 0xd8 && imgBytes[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    imgBytes.length >= 4 &&
    imgBytes[0] === 0x89 &&
    imgBytes[1] === 0x50 &&
    imgBytes[2] === 0x4e &&
    imgBytes[3] === 0x47
  ) {
    return 'image/png';
  }
  return 'image/jpeg';
}

function parseApicFrame(bytes: Uint8Array, isV22: boolean): string | undefined {
  if (bytes.length < 6) return undefined;
  const encoding = bytes[0];
  const isUtf16 = encoding === 1 || encoding === 2;
  let pos = 1;
  let mime = 'image/jpeg';

  if (isV22) {
    mime = decodeAscii(bytes, pos, 3);
    pos += 3;
  } else {
    const mimeEnd = findTerminator(bytes, pos, false);
    mime = decodeAscii(bytes, pos, Math.max(0, mimeEnd - pos - 1));
    pos = mimeEnd;
  }

  // Skip picture type byte (1 byte)
  if (pos >= bytes.length) return undefined;
  pos += 1;

  // Skip null-terminated description string
  pos = findTerminator(bytes, pos, isUtf16);
  if (pos >= bytes.length) return undefined;

  const imgSlice = bytes.slice(pos);
  if (imgSlice.length < 16) return undefined;

  const resolvedMime = normalizeImageMime(mime, imgSlice);
  const blob = new Blob([imgSlice], { type: resolvedMime });
  return URL.createObjectURL(blob);
}

/**
 * Parses ID3v2 tags from an uploaded audio File without decoding the whole audio stream.
 */
export async function parseId3Tags(file: File): Promise<Id3Metadata> {
  try {
    // Read header first (10 bytes)
    if (file.size < 10) return {};
    const headBuf = await file.slice(0, 10).arrayBuffer();
    const headView = new DataView(headBuf);
    const headBytes = new Uint8Array(headBuf);

    if (decodeAscii(headBytes, 0, 3) !== 'ID3') {
      return {};
    }

    const majorVer = headView.getUint8(3);
    const flags = headView.getUint8(5);
    const tagSize = readSynchsafeInt(headView, 6);
    if (tagSize <= 0 || majorVer < 2 || majorVer > 4) return {};

    // Cap read at 6 MB to stay snappy on giant embedded cover art
    const readEnd = Math.min(file.size, 10 + Math.min(tagSize, 6 * 1024 * 1024));
    const tagBuf = await file.slice(10, readEnd).arrayBuffer();
    const view = new DataView(tagBuf);
    const bytes = new Uint8Array(tagBuf);

    let offset = 0;
    // Skip extended header (ID3v2.3 / v2.4)
    if ((flags & 0x40) !== 0 && bytes.length >= 4) {
      const extSize = majorVer === 4 ? readSynchsafeInt(view, 0) : view.getUint32(0, false);
      offset += majorVer === 4 ? extSize : extSize + 4;
    }

    const result: Id3Metadata = {};
    const headerLen = majorVer === 2 ? 6 : 10;

    while (offset + headerLen <= bytes.length) {
      // Padding reached
      if (bytes[offset] === 0) break;

      let frameId = '';
      let frameSize = 0;

      if (majorVer === 2) {
        frameId = decodeAscii(bytes, offset, 3);
        frameSize = readUint24(view, offset + 3);
      } else {
        frameId = decodeAscii(bytes, offset, 4);
        frameSize =
          majorVer === 4 ? readSynchsafeInt(view, offset + 4) : view.getUint32(offset + 4, false);
      }

      if (frameSize <= 0 || offset + headerLen + frameSize > bytes.length) {
        break;
      }

      const payload = bytes.subarray(offset + headerLen, offset + headerLen + frameSize);

      if ((frameId === 'TIT2' || frameId === 'TT2') && !result.title) {
        const val = decodeTextFrame(payload);
        if (val) result.title = val;
      } else if ((frameId === 'TPE1' || frameId === 'TP1') && !result.artist) {
        const val = decodeTextFrame(payload);
        if (val) result.artist = val;
      } else if ((frameId === 'APIC' || frameId === 'PIC') && !result.coverArtUrl) {
        const artUrl = parseApicFrame(payload, majorVer === 2);
        if (artUrl) result.coverArtUrl = artUrl;
      }

      offset += headerLen + frameSize;

      if (result.title && result.artist && result.coverArtUrl) {
        break;
      }
    }

    return result;
  } catch {
    return {};
  }
}
