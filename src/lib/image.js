const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml']);

const loadImage = (url) => new Promise((resolve, reject) => {
  const image = new Image();
  image.onload = () => resolve(image);
  image.onerror = () => reject(new Error('This image could not be opened'));
  image.src = url;
});

const canvasToBlob = (canvas, type, quality) => new Promise((resolve) => {
  canvas.toBlob((blob) => resolve(blob), type, quality);
});

const compressedName = (name, type) => {
  const base = String(name || 'image').replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]+/g, '-') || 'image';
  const extension = type === 'image/png' ? 'png' : type === 'image/webp' ? 'webp' : 'jpg';
  return `${base}.${extension}`;
};

export async function prepareImage(file, { maxDimension = 1200, maxBytes = 700 * 1024 } = {}) {
  if (!file) throw new Error('Please choose an image');
  if (!ALLOWED_TYPES.has(file.type)) {
    throw new Error('Only PNG, JPG, JPEG, GIF, WEBP or SVG images are allowed');
  }
  if (file.size > 8 * 1024 * 1024) {
    throw new Error('Image is too large. Please choose a file smaller than 8 MB');
  }
  if (file.type === 'image/gif' || file.type === 'image/svg+xml') {
    if (file.size > maxBytes) {
      throw new Error('Animated GIF and SVG images must be smaller than 700 KB');
    }
    return file;
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const image = await loadImage(objectUrl);
    let width = image.naturalWidth || image.width;
    let height = image.naturalHeight || image.height;
    if (!width || !height) throw new Error('This image could not be read');

    const scale = Math.min(1, maxDimension / Math.max(width, height));
    width = Math.max(1, Math.round(width * scale));
    height = Math.max(1, Math.round(height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Image processing is not supported in this browser');
    context.drawImage(image, 0, 0, width, height);

    let type = 'image/webp';
    let blob = await canvasToBlob(canvas, type, 0.82);
    if (!blob || blob.type !== type) {
      type = 'image/jpeg';
      blob = await canvasToBlob(canvas, type, 0.82);
    }
    if (!blob) throw new Error('This image could not be compressed');

    let quality = 0.82;
    while (blob.size > maxBytes && quality > 0.5) {
      quality -= 0.1;
      blob = await canvasToBlob(canvas, type, quality);
      if (!blob) throw new Error('This image could not be compressed');
    }

    return new File([blob], compressedName(file.name, type), { type, lastModified: Date.now() });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export const createPreviewUrl = (file) => URL.createObjectURL(file);
