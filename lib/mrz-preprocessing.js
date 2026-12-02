/**
 * Browser-only: crop and downsample the MRZ zone of a passport image.
 * Returns a Blob suitable for Tesseract OCR. Never modifies the original File.
 *
 * TD3 passports carry the MRZ in the bottom ~25% of the page.
 * Cropping before OCR reduces noise and improves character recognition.
 */

const MRZ_ZONE_FRACTION = 0.28; // bottom 28% of image height
const OCR_MAX_WIDTH_PX  = 1500; // downsample wider images to this width

/**
 * @param {File} file - JPEG or PNG File object
 * @param {object} [opts]
 * @param {number} [opts.mrzFraction] - fraction of image height to keep from the bottom
 * @param {number} [opts.maxWidth] - maximum width in pixels after downsampling
 * @returns {Promise<Blob>} PNG blob ready for Tesseract
 */
export function cropMrzZone(file, { mrzFraction = MRZ_ZONE_FRACTION, maxWidth = OCR_MAX_WIDTH_PX } = {}) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      URL.revokeObjectURL(url);

      const srcW = img.naturalWidth;
      const srcH = img.naturalHeight;

      // Crop: take bottom mrzFraction of the image
      const cropY = Math.floor(srcH * (1 - mrzFraction));
      const cropH = srcH - cropY;

      // Downsample if the image is very wide
      const scale = Math.min(1, maxWidth / srcW);
      const dstW  = Math.max(1, Math.round(srcW * scale));
      const dstH  = Math.max(1, Math.round(cropH * scale));

      const canvas = document.createElement('canvas');
      canvas.width  = dstW;
      canvas.height = dstH;

      const ctx = canvas.getContext('2d');
      // drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh)
      ctx.drawImage(img, 0, cropY, srcW, cropH, 0, 0, dstW, dstH);

      canvas.toBlob(blob => {
        if (blob) resolve(blob);
        else reject(new Error('canvas.toBlob returned null'));
      }, 'image/png');
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to decode image for MRZ preprocessing'));
    };

    img.src = url;
  });
}
