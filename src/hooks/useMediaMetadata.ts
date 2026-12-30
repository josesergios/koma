import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchMediaByIds } from '../services/anilist';
import type { MediaMetadata } from '../types/media';

export function useMediaMetadata(ids: number[]) {
  const [mediaMap, setMediaMap] = useState<Map<number, MediaMetadata>>(() => new Map());
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const idsKey = useMemo(() => {
    const unique = [...new Set(ids)].sort((a, b) => a - b);
    return unique.join(',');
  }, [ids]);

  const load = useCallback(
    async (forceRefresh = false) => {
      if (!idsKey) {
        setMediaMap(new Map());
        setLoading(false);
        return;
      }

      const parsedIds = idsKey.split(',').map(Number);
      setLoading(true);
      setError(null);

      try {
        const fetched = await fetchMediaByIds(parsedIds, { forceRefresh });
        setMediaMap(fetched);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Erro ao carregar metadados do AniList.');
      } finally {
        setLoading(false);
      }
    },
    [idsKey]
  );

  useEffect(() => {
    void load(false);
  }, [load]);

  return {
    mediaMap,
    loading,
    error,
    refresh: () => load(true),
  };
}
