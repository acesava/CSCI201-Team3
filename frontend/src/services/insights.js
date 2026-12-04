import { apiRequest } from './api';
import { clearSession, getToken } from './auth';

export async function getMonthlyInsights() {
  const token = getToken();
  if (!token) {
    const error = new Error('Log in to view your monthly spending insights.');
    error.status = 401;
    throw error;
  }

  try {
    // The backend chooses the current UTC month and the user from the session.
    return await apiRequest('/summaries/monthly', 'GET', null, token);
  } catch (error) {
    if (error.status === 401 && getToken() === token) clearSession();
    throw error;
  }
}
