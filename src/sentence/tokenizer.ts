const UNK_PENALTY = 10.0;
const METASPACE = '\u2581';
const GRADER_SEP = '<sep>';

export interface TokenizerSpec {
  /** Sparse or full vocabulary entries: [id, piece, score]. */
  pieces: [number, string, number][];
  /** Minimum score across the full vocabulary (unk score = minScore - 10). */
  minScore: number;
  unkId: number;
  /** Added tokens matched in raw text before Metaspace/Unigram: [id, content]. */
  addedTokens: [number, string][];
  bosId: number;
  eosId: number;
  padId: number;
  maxLen: number;
}

export interface EncodedInput {
  inputIds: number[];
  attentionMask: number[];
}

export interface Tokenizer {
  readonly spec: TokenizerSpec;
  encode(text: string): EncodedInput;
}

interface RawAddedToken {
  id: number;
  content: string;
}

interface RawSpecialTokenInfo {
  ids?: number[];
}

interface RawTemplateItem {
  SpecialToken?: { id: string };
}

interface RawTokenizerJson {
  model?: {
    type?: string;
    unk_id?: number;
    vocab?: [string, number][];
    byte_fallback?: boolean;
  };
  added_tokens?: RawAddedToken[];
  padding?: {
    pad_id?: number;
  } | null;
  truncation?: {
    max_length?: number;
  } | null;
  post_processor?: {
    single?: RawTemplateItem[];
    special_tokens?: Record<string, RawSpecialTokenInfo>;
  } | null;
}

/** Format the model input string matching ml/sentence-grader/src/grader.py input_text(). */
export function graderInputText(
  level: string,
  title: string,
  meaning: string,
  sentence: string,
): string {
  return `[${level}] ${title}：${meaning}${GRADER_SEP}${sentence}`;
}

/** Parse a Hugging Face tokenizers `tokenizer.json` (Unigram) into a TokenizerSpec. */
export function fromTokenizerJson(json: unknown): TokenizerSpec {
  if (!json || typeof json !== 'object') {
    throw new Error('Invalid tokenizer.json: expected an object');
  }
  const raw = json as RawTokenizerJson;
  const model = raw.model;
  if (!model || !Array.isArray(model.vocab) || model.vocab.length === 0) {
    throw new Error('Invalid tokenizer.json: missing model.vocab');
  }
  if (model.type !== undefined && model.type !== 'Unigram') {
    throw new Error(`Unsupported tokenizer model type: ${model.type}`);
  }

  const vocab = model.vocab;
  const pieces: [number, string, number][] = new Array(vocab.length);
  let minScore = Infinity;
  for (let id = 0; id < vocab.length; id++) {
    const entry = vocab[id];
    if (!Array.isArray(entry) || typeof entry[0] !== 'string' || typeof entry[1] !== 'number') {
      throw new Error(`Invalid tokenizer.json vocab entry at index ${id}`);
    }
    const [piece, score] = entry;
    pieces[id] = [id, piece, score];
    if (score < minScore) minScore = score;
  }

  const addedTokens: [number, string][] = [];
  const addedByContent = new Map<string, number>();
  if (Array.isArray(raw.added_tokens)) {
    for (const tok of raw.added_tokens) {
      if (tok && typeof tok.id === 'number' && typeof tok.content === 'string') {
        addedTokens.push([tok.id, tok.content]);
        if (!addedByContent.has(tok.content)) {
          addedByContent.set(tok.content, tok.id);
        }
      }
    }
  }

  const specialTokens = raw.post_processor?.special_tokens;
  const single = raw.post_processor?.single;

  const resolveTemplateToken = (
    item: RawTemplateItem | undefined,
    fallbackContent: string,
    fallbackId: number,
  ): number => {
    const key = item?.SpecialToken?.id;
    if (key) {
      const fromSpecial = specialTokens?.[key]?.ids?.[0];
      if (typeof fromSpecial === 'number') return fromSpecial;
      const fromAdded = addedByContent.get(key);
      if (typeof fromAdded === 'number') return fromAdded;
    }
    const fallbackFromAdded = addedByContent.get(fallbackContent);
    return typeof fallbackFromAdded === 'number' ? fallbackFromAdded : fallbackId;
  };

  const unkId = typeof model.unk_id === 'number' ? model.unk_id : 0;
  const bosId = resolveTemplateToken(single?.[0], '<s>', 1);
  const eosId = resolveTemplateToken(single?.[single.length - 1], '</s>', 2);
  const padId =
    typeof raw.padding?.pad_id === 'number'
      ? raw.padding.pad_id
      : (addedByContent.get('<pad>') ?? 3);
  const maxLen = typeof raw.truncation?.max_length === 'number' ? raw.truncation.max_length : 192;

  return {
    pieces,
    minScore,
    unkId,
    addedTokens,
    bosId,
    eosId,
    padId,
    maxLen,
  };
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function codePointLength(s: string): number {
  let count = 0;
  for (let i = 0; i < s.length; ) {
    const cp = s.codePointAt(i)!;
    i += cp > 0xffff ? 2 : 1;
    count++;
  }
  return count;
}

/** Encode a single Unicode code point as UTF-8 bytes (pure TS, no TextEncoder/Buffer dependency). */
function utf8Bytes(cp: number): number[] {
  const scalar = cp >= 0xd800 && cp <= 0xdfff ? 0xfffd : cp;
  if (scalar <= 0x7f) {
    return [scalar];
  }
  if (scalar <= 0x7ff) {
    return [0xc0 | (scalar >> 6), 0x80 | (scalar & 0x3f)];
  }
  if (scalar <= 0xffff) {
    return [
      0xe0 | (scalar >> 12),
      0x80 | ((scalar >> 6) & 0x3f),
      0x80 | (scalar & 0x3f),
    ];
  }
  return [
    0xf0 | (scalar >> 18),
    0x80 | ((scalar >> 12) & 0x3f),
    0x80 | ((scalar >> 6) & 0x3f),
    0x80 | (scalar & 0x3f),
  ];
}

/** Build a SentencePiece Unigram tokenizer (Viterbi + byte fallback) from a TokenizerSpec. */
export function createTokenizer(spec: TokenizerSpec): Tokenizer {
  const pieceMap = new Map<string, readonly [number, number]>();
  let maxPieceLen = 0;

  for (const [id, piece, score] of spec.pieces) {
    pieceMap.set(piece, [id, score]);
    const cpLen = codePointLength(piece);
    if (cpLen > maxPieceLen) maxPieceLen = cpLen;
  }

  const byteIds = new Int32Array(256);
  byteIds.fill(-1);
  for (let b = 0; b < 256; b++) {
    const hex = b.toString(16).toUpperCase().padStart(2, '0');
    const entry = pieceMap.get(`<0x${hex}>`);
    if (entry !== undefined) {
      byteIds[b] = entry[0];
    }
  }

  const addedTokenIds = new Map<string, number>();
  for (const [id, content] of spec.addedTokens) {
    if (content.length > 0 && !addedTokenIds.has(content)) {
      addedTokenIds.set(content, id);
    }
  }

  const addedContents = [...addedTokenIds.keys()].sort((a, b) => b.length - a.length);
  const addedRegex =
    addedContents.length > 0 ? new RegExp(addedContents.map(escapeRegExp).join('|'), 'g') : null;

  const unkScore = spec.minScore - UNK_PENALTY;

  function encodeSegment(rawSegment: string, out: number[]): void {
    const text = rawSegment.replace(/ /g, METASPACE);

    const offsets: number[] = [];
    for (let i = 0; i < text.length; ) {
      offsets.push(i);
      const cp = text.codePointAt(i)!;
      i += cp > 0xffff ? 2 : 1;
    }
    offsets.push(text.length);

    const n = offsets.length - 1;
    if (n === 0) return;

    const bestScore = new Float64Array(n + 1);
    const bestPrev = new Int32Array(n + 1);
    const bestId = new Int32Array(n + 1);
    const bestIsUnk = new Uint8Array(n + 1);
    bestPrev.fill(-1);
    bestScore[0] = 0;
    bestPrev[0] = 0;

    for (let start = 0; start < n; start++) {
      const baseScore = bestScore[start];
      const startOff = offsets[start];
      let hasSingle = false;
      const maxEnd = Math.min(n, start + maxPieceLen);

      for (let end = start + 1; end <= maxEnd; end++) {
        const sub = text.slice(startOff, offsets[end]);
        const entry = pieceMap.get(sub);
        if (entry === undefined) continue;
        const [id, pieceScore] = entry;
        const score = baseScore + pieceScore;
        if (bestPrev[end] === -1 || score > bestScore[end]) {
          bestScore[end] = score;
          bestPrev[end] = start;
          bestId[end] = id;
          bestIsUnk[end] = 0;
        }
        if (end === start + 1) hasSingle = true;
      }

      if (!hasSingle) {
        const end = start + 1;
        const score = baseScore + unkScore;
        if (bestPrev[end] === -1 || score > bestScore[end]) {
          bestScore[end] = score;
          bestPrev[end] = start;
          bestId[end] = spec.unkId;
          bestIsUnk[end] = 1;
        }
      }
    }

    const pathEnds: number[] = [];
    for (let pos = n; pos > 0; pos = bestPrev[pos]) {
      pathEnds.push(pos);
    }
    pathEnds.reverse();

    let prevWasUnk = false;
    for (let i = 0; i < pathEnds.length; i++) {
      const end = pathEnds[i];
      if (bestIsUnk[end] === 1) {
        const start = bestPrev[end];
        const cp = text.codePointAt(offsets[start])!;
        const bytes = utf8Bytes(cp);
        let allBytesFound = true;
        for (let b = 0; b < bytes.length; b++) {
          if (byteIds[bytes[b]] === -1) {
            allBytesFound = false;
            break;
          }
        }
        if (allBytesFound) {
          for (let b = 0; b < bytes.length; b++) {
            out.push(byteIds[bytes[b]]);
          }
          prevWasUnk = false;
        } else if (!prevWasUnk) {
          out.push(spec.unkId);
          prevWasUnk = true;
        }
      } else {
        out.push(bestId[end]);
        prevWasUnk = false;
      }
    }
  }

  function encode(text: string): EncodedInput {
    const bodyIds: number[] = [];

    if (addedRegex !== null) {
      addedRegex.lastIndex = 0;
      let cursor = 0;
      let match: RegExpExecArray | null;
      while ((match = addedRegex.exec(text)) !== null) {
        if (match.index > cursor) {
          encodeSegment(text.slice(cursor, match.index), bodyIds);
        }
        bodyIds.push(addedTokenIds.get(match[0])!);
        cursor = match.index + match[0].length;
      }
      if (cursor < text.length) {
        encodeSegment(text.slice(cursor), bodyIds);
      }
    } else if (text.length > 0) {
      encodeSegment(text, bodyIds);
    }

    const maxLen = spec.maxLen;
    if (maxLen <= 0) {
      return { inputIds: [], attentionMask: [] };
    }

    const inputIds: number[] = new Array(maxLen).fill(spec.padId);
    const attentionMask: number[] = new Array(maxLen).fill(0);

    inputIds[0] = spec.bosId;
    attentionMask[0] = 1;
    if (maxLen === 1) {
      return { inputIds, attentionMask };
    }

    const bodyCount = Math.min(bodyIds.length, maxLen - 2);
    for (let i = 0; i < bodyCount; i++) {
      inputIds[i + 1] = bodyIds[i];
      attentionMask[i + 1] = 1;
    }
    inputIds[bodyCount + 1] = spec.eosId;
    attentionMask[bodyCount + 1] = 1;

    return { inputIds, attentionMask };
  }

  return { spec, encode };
}
