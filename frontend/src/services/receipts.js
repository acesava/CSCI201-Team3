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