/**
 * Converts a Capacitor Camera photo result into a normalized data URL.
 */
export function cameraPhotoToDataUrl(photo: {
  dataUrl?: string;
  base64String?: string;
  format?: string;
}): string | null {
  if (photo.dataUrl) {
    return photo.dataUrl;
  }
  if (photo.base64String) {
    const rawFormat = (photo.format || 'jpeg').toLowerCase();
    const mimeSubtype = rawFormat === 'jpg' ? 'jpeg' : rawFormat;
    return `data:image/${mimeSubtype};base64,${photo.base64String}`;
  }
  return null;
}

/**
 * Resizes and compresses an image data URL to keep it well under WebView localStorage limits
 * while preserving legibility for viewing and local OCR.
 */
export function compressImageDataUrl(
  dataUrl: string,
  maxDimension = 1400,
  quality = 0.78
): Promise<string> {
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return Promise.resolve(dataUrl);
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        let { width, height } = img;
        if (!width || !height) {
          resolve(dataUrl);
          return;
        }

        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL('image/jpeg', quality);
        resolve(compressed && compressed.length < dataUrl.length ? compressed : dataUrl);
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}
