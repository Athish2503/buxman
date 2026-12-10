import React from 'react';
import { useResolvedMedia } from '@/hooks/useResolvedMedia';

export interface MediaImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  src?: string;
}

/**
 * Drop-in <img> replacement that resolves `media://fs/...` and `media://idb/...`
 * references as well as standard data/http URLs.
 */
export function MediaImage({ src, ...rest }: MediaImageProps) {
  const resolved = useResolvedMedia(src);
  if (!resolved) return null;
  return <img src={resolved} {...rest} />;
}
