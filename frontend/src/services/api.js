const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

export const API_TIMEOUT_MS = 28_000;

export async function apiRequest(path, method = 'GET', body = null, token = null) {
    if (!API_BASE_URL) {
        throw new Error('Backend URL is not configured.');
    }

    const headers = {
        'Content-Type': 'application/json'
    };

    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    let response;
    try {
        response = await fetch(`${API_BASE_URL}${path}`, {
            method,
            headers,
            body: body === null ? undefined : JSON.stringify(body),
            signal: AbortSignal.timeout(API_TIMEOUT_MS)
        });
    } catch (cause) {
        throw new Error(cause.name === 'TimeoutError' || cause.name === 'AbortError'
            ? 'The request timed out. Please try again.'
            : 'Could not reach the backend. Please try again.');
    }

    if (response.status === 429) {
        const retryAfter = response.headers.get('retry-after');
        const seconds = /^\d+$/.test(retryAfter || '') ? Number(retryAfter)
            : Math.max(0, Math.ceil((Date.parse(retryAfter) - Date.now()) / 1000));
        const error = new Error(Number.isFinite(seconds)
            ? `Too many requests. Wait ${seconds} seconds before trying again.`
            : 'Too many requests. Please wait before trying again.');
        error.status = 429;
        throw error;
    }

    if (response.status === 204) {
        return null;
    }

    const data = await response.json().catch(() => null);

    if (!response.ok) {
        const error = new Error(data?.error || 'Something went wrong. Please try again.');
        error.status = response.status;
        throw error;
    }

    if (data === null) throw new Error('The backend returned an unexpected response.');

    return data;
}

export async function register(displayName, email, password) {
    const data = await apiRequest('/auth/register', 'POST', {
        displayName,
        email,
        password
    });

    localStorage.setItem('token', data.token);
    return data;
}
