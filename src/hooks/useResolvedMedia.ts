import { useEffect, useState } from 'react';
import { mediaStorage } from '@/lib/media-storage';

/**
 * Resolves either an inline data URL / HTTP URL or a native `media://` reference
 * into a displayable `src` string for `<img>` tags.
 */
export function useResolvedMedia(refOrUrl?: string | null): string | null {
  const [resolved, setResolved] = useState<string | null>(() =>
    refOrUrl && !mediaStorage.isMediaRef(refOrUrl) ? refOrUrl : null
  );

  useEffect(() => {
    let cancelled = false;
    if (!refOrUrl) {
      setResolved(null);
      return;
    }
    if (!mediaStorage.isMediaRef(refOrUrl)) {
      setResolved(refOrUrl);
      return;
    }
    mediaStorage.resolveImage(refOrUrl).then((url) => {
      if (!cancelled) setResolved(url);
    });
    return () => {
      cancelled = true;
    };
  }, [refOrUrl]);

  return resolved;
}
