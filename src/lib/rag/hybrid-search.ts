import { RagChunk } from './semantic-chunker';

const VECTOR_DIM = 128;

const SYNONYMS: Record<string, string[]> = {
  commute: ['uber', 'ola', 'rapido', 'fuel', 'petrol', 'diesel', 'metro', 'cab', 'taxi', 'auto', 'transportation'],
  cab: ['uber', 'ola', 'rapido', 'taxi', 'auto'],
  fuel: ['petrol', 'diesel', 'cng', 'indianoil', 'bpcl', 'hpcl', 'shell', 'pump', 'garage'],
  food: ['dining', 'restaurant', 'cafe', 'swiggy', 'zomato', 'lunch', 'dinner', 'breakfast', 'coffee'],
  dining: ['restaurant', 'cafe', 'food', 'dishes', 'rating'],
  unpaid: ['pending', 'approved', 'owe', 'owed', 'due'],
  claim: ['reimbursement', 'reimburse', 'claims', 'report'],
  claims: ['reimbursement', 'reimburse', 'claim', 'report'],
  gym: ['workout', 'exercise', 'training', 'fitness', 'weights'],
  movie: ['watchlist', 'media', 'film', 'series', 'show'],
  trip: ['travel', 'flight', 'hotel', 'vacation'],
};

const STOP_WORDS = new Set([
  'the', 'is', 'at', 'which', 'on', 'a', 'an', 'and', 'or', 'in', 'to', 'of',
  'for', 'my', 'i', 'me', 'how', 'much', 'did', 'spend', 'spent', 'from', 'are',
  'still', 'what', 'was', 'were', 'with', 'this', 'that', 'vs', 'versus',
]);

function stemToken(t: string): string {
  if (t.length <= 3) return t;
  if (t.endsWith('ies') && t.length > 4) return t.slice(0, -3) + 'y';
  if (t.endsWith('ing') && t.length > 5) return t.slice(0, -3);
  if (t.endsWith('ed') && t.length > 4) return t.slice(0, -2);
  if (t.endsWith('es') && t.length > 4) return t.slice(0, -2);
  if (t.endsWith('s') && !t.endsWith('ss') && t.length > 3) return t.slice(0, -1);
  return t;
}

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9.\-]+/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 1 && !STOP_WORDS.has(t))
    .map(stemToken);
}

export function expandQueryTokens(tokens: string[]): string[] {
  const expanded = new Set(tokens);
  for (const t of tokens) {
    const syns = SYNONYMS[t];
    if (syns) {
      for (const s of syns) expanded.add(s);
    }
  }
  return Array.from(expanded);
}

function fnv1aHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Lightweight 128-dim L2-normalized character-trigram + token hash embedding.
 * Zero external downloads, handles typos and morphological variants offline.
 */
export function embedText(text: string): Float32Array {
  const vec = new Float32Array(VECTOR_DIM);
  const tokens = tokenize(text);

  for (const tok of tokens) {
    // Whole-token projection (higher weight)
    const hTok = fnv1aHash(tok);
    const idxTok = hTok % VECTOR_DIM;
    const signTok = (hTok & 1) === 0 ? 1 : -1;
    vec[idxTok] += 2.0 * signTok;

    // Character trigrams for fuzzy/subword similarity
    const padded = `^${tok}$`;
    for (let i = 0; i <= padded.length - 3; i++) {
      const tri = padded.slice(i, i + 3);
      const h = fnv1aHash(tri);
      const idx = h % VECTOR_DIM;
      const sign = (h & 1) === 0 ? 1 : -1;
      vec[idx] += 1.0 * sign;
    }
  }

  let norm = 0;
  for (let i = 0; i < VECTOR_DIM; i++) norm += vec[i] * vec[i];
  norm = Math.sqrt(norm);
  if (norm > 0) {
    for (let i = 0; i < VECTOR_DIM; i++) vec[i] /= norm;
  }
  return vec;
}

export function cosineSimilarity(a: Float32Array, b: Float32Array): number {
  let dot = 0;
  for (let i = 0; i < VECTOR_DIM; i++) dot += a[i] * b[i];
  return dot;
}

export interface IndexedChunk {
  chunk: RagChunk;
  tokens: string[];
  tf: Map<string, number>;
  vector: Float32Array;
}

export interface HybridSearchResult {
  chunk: RagChunk;
  rrfScore: number;
  bm25Score: number;
  vectorScore: number;
}

export class OfflineHybridIndex {
  private docs: IndexedChunk[] = [];
  private df = new Map<string, number>();
  private avgDocLen = 1;

  build(chunks: RagChunk[]) {
    this.df.clear();
    let totalLen = 0;
    this.docs = chunks.map((chunk) => {
      const tokens = tokenize(`${chunk.title} ${chunk.subtitle} ${chunk.text}`);
      totalLen += tokens.length;
      const tf = new Map<string, number>();
      const seen = new Set<string>();
      for (const t of tokens) {
        tf.set(t, (tf.get(t) || 0) + 1);
        if (!seen.has(t)) {
          seen.add(t);
          this.df.set(t, (this.df.get(t) || 0) + 1);
        }
      }
      return {
        chunk,
        tokens,
        tf,
        vector: embedText(`${chunk.title} ${chunk.text}`),
      };
    });
    this.avgDocLen = this.docs.length > 0 ? totalLen / this.docs.length : 1;
  }

  search(query: string, topK = 12): HybridSearchResult[] {
    if (this.docs.length === 0) return [];
    const rawTokens = tokenize(query);
    const qTokens = expandQueryTokens(rawTokens);
    const qVec = embedText(`${query} ${qTokens.join(' ')}`);

    const N = this.docs.length;
    const k1 = 1.5;
    const b = 0.75;

    const scored = this.docs.map((doc) => {
      let bm25 = 0;
      const dl = doc.tokens.length || 1;
      for (const qt of qTokens) {
        const f = doc.tf.get(qt) || 0;
        if (f === 0) continue;
        const df = this.df.get(qt) || 0;
        const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
        const denom = f + k1 * (1 - b + (b * dl) / this.avgDocLen);
        bm25 += idf * ((f * (k1 + 1)) / denom);
      }

      const vectorScore = cosineSimilarity(qVec, doc.vector);
      return { doc, bm25, vectorScore };
    });

    // Rank by BM25 and by Vector Similarity separately, then fuse via RRF
    const byBm25 = [...scored].sort((a, b) => b.bm25 - a.bm25);
    const byVec = [...scored].sort((a, b) => b.vectorScore - a.vectorScore);

    const bm25Rank = new Map<string, number>();
    byBm25.forEach((item, idx) => bm25Rank.set(item.doc.chunk.id, idx + 1));

    const vecRank = new Map<string, number>();
    byVec.forEach((item, idx) => vecRank.set(item.doc.chunk.id, idx + 1));

    const RRF_K = 60;
    const fused: HybridSearchResult[] = scored.map((item) => {
      const r1 = bm25Rank.get(item.doc.chunk.id) || N;
      const r2 = vecRank.get(item.doc.chunk.id) || N;
      const rrfScore =
        (item.bm25 > 0.15 ? 1 / (RRF_K + r1) : 0) +
        (item.vectorScore > 0.14 ? 1 / (RRF_K + r2) : 0);

      return {
        chunk: item.doc.chunk,
        rrfScore,
        bm25Score: item.bm25,
        vectorScore: item.vectorScore,
      };
    });

    return fused
      .filter((r) => r.rrfScore > 0)
      .sort((a, b) => b.rrfScore - a.rrfScore)
      .slice(0, topK);
  }
}
