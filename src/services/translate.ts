const TRANSLATION_CACHE_KEY = 'koma:synopsis-pt:v1';
const MYMEMORY_API_URL = 'https://api.mymemory.translated.net/get';
const MAX_CHUNK_CHARS = 450;

type TranslationStore = Record<string, string>;

function readStore(storage: Storage | undefined): TranslationStore {
  if (!storage) return {};
  try {
    const raw = storage.getItem(TRANSLATION_CACHE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as TranslationStore)
      : {};
  } catch {
    return {};
  }
}

function writeStore(storage: Storage | undefined, store: TranslationStore): void {
  if (!storage) return;
  try {
    storage.setItem(TRANSLATION_CACHE_KEY, JSON.stringify(store));
  } catch {
    // ignore storage quota
  }
}

/**
 * Splits long text into chunks <= maxLen, preferring sentence boundaries.
 */
export function splitIntoTranslationChunks(text: string, maxLen = MAX_CHUNK_CHARS): string[] {
  const clean = text.trim();
  if (!clean) return [];
  if (clean.length <= maxLen) return [clean];

  const sentences = clean.split(/(?<=[.!?])\s+/);
  const chunks: string[] = [];
  let current = '';

  for (const sentence of sentences) {
    if (sentence.length > maxLen) {
      if (current) {
        chunks.push(current);
        current = '';
      }
      // Hard-split exceptionally long single sentences on word boundaries
      const words = sentence.split(/\s+/);
      let part = '';
      for (const word of words) {
        const candidate = part ? `${part} ${word}` : word;
        if (candidate.length > maxLen && part) {
          chunks.push(part);
          part = word;
        } else {
          part = candidate;
        }
      }
      if (part) chunks.push(part);
      continue;
    }

    const candidate = current ? `${current} ${sentence}` : sentence;
    if (candidate.length > maxLen && current) {
      chunks.push(current);
      current = sentence;
    } else {
      current = candidate;
    }
  }

  if (current) chunks.push(current);
  return chunks;
}

export function getCachedSynopsisPt(
  mediaId: number,
  storage: Storage | undefined = globalThis.localStorage
): string | null {
  const store = readStore(storage);
  return store[String(mediaId)] ?? null;
}

export function clearTranslationCache(
  storage: Storage | undefined = globalThis.localStorage
): void {
  try {
    storage?.removeItem(TRANSLATION_CACHE_KEY);
  } catch {
    // noop
  }
}

interface MyMemoryResponse {
  responseStatus?: number;
  responseData?: {
    translatedText?: string;
  };
}

/**
 * Translates an English synopsis to Brazilian Portuguese using MyMemory's free public API,
 * caching the result in localStorage by AniList mediaId.
 */
export async function translateSynopsisToPt(
  mediaId: number,
  englishText: string,
  options: { fetchImpl?: typeof fetch; storage?: Storage } = {}
): Promise<string> {
  const storage = options.storage ?? globalThis.localStorage;
  const cached = getCachedSynopsisPt(mediaId, storage);
  if (cached) return cached;

  const chunks = splitIntoTranslationChunks(englishText);
  if (chunks.length === 0) return '';

  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  const translatedChunks: string[] = [];

  for (const chunk of chunks) {
    const url = `${MYMEMORY_API_URL}?q=${encodeURIComponent(chunk)}&langpair=en|pt-BR`;
    const response = await fetchImpl(url, {
      headers: { Accept: 'application/json' },
    });

    if (!response.ok) {
      throw new Error(`Serviço de tradução indisponível (HTTP ${response.status}).`);
    }

    const payload = (await response.json()) as MyMemoryResponse;
    if (payload.responseStatus && payload.responseStatus !== 200) {
      throw new Error('Limite temporário de tradução atingido.');
    }

    const translated = payload.responseData?.translatedText?.trim();
    if (!translated) {
      throw new Error('Resposta de tradução vazia.');
    }

    translatedChunks.push(translated);
  }

  const fullTranslation = translatedChunks.join(' ');
  const store = readStore(storage);
  store[String(mediaId)] = fullTranslation;
  writeStore(storage, store);

  return fullTranslation;
}
