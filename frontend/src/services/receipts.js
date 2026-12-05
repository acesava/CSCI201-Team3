import { apiRequest } from './api';
import { getToken } from './auth';

function convertToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => resolve(reader.result);

    reader.onerror = () => reject(
      new Error('Unable to read receipt image.')
    );

    reader.readAsDataURL(file);
  });
}

export async function scanReceipt(file) {
  const token = getToken();

  if (!token) {
    throw new Error('Please log in to scan a receipt.');
  }

  if (!['image/jpeg', 'image/png'].includes(file.type)) {
    throw new Error('Please select a JPEG or PNG image.');
  }

  if (file.size > 4 * 1024 * 1024) {
    throw new Error('Receipt image must be 4 MB or smaller.');
  }

  const imageBase64 = await convertToBase64(file);

  return apiRequest(
    '/receipts/scan',
    'POST',
    { imageBase64 },
    token
  );
}

const STORED_RECEIPT_EDGE = 1600;

/**
 * Shrinks a receipt photo to a JPEG data URL (longest side 1600 px), small enough for sessionStorage.
 * The backend re-validates and re-encodes it, so this only saves bandwidth and storage quota.
 */
export async function downscaleReceipt(file) {
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, STORED_RECEIPT_EDGE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    // JPEG has no alpha; paint white first so transparent PNGs do not turn black.
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.8);
  } finally {
    bitmap.close();
  }
}