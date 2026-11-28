const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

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

    const response = await fetch(`${API_BASE_URL}${path}`, {
        method,
        headers,
        body: body === null ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(15000)
    });

    if (response.status === 204) {
        return null;
    }

    const data = await response.json();

    if (!response.ok) {
        const error = new Error(data.error || 'Something went wrong.');
        error.status = response.status;
        throw error;
    }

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