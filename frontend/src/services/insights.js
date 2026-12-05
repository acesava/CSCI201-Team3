import { apiRequest } from './api';
import { clearSession, getToken } from './auth';

export function getMonthlyInsights() {
  return getSpendingReport('/summaries/monthly?month=previous');
}

export function getSpendingForecast() {
  return getSpendingReport('/summaries/forecast');
}

async function getSpendingReport(path) {
  const token = getToken();
  if (!token) {
    const error = new Error('Log in to view your spending reports.');
    error.status = 401;
    throw error;
  }

  try {
    return await apiRequest(path, 'GET', null, token);
  } catch (error) {
    if (error.status === 401 && getToken() === token) clearSession();
    throw error;
  }
}
