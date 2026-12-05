import { apiRequest } from './api';

export async function login(email, password) {
    const data = await apiRequest('/auth/login', 'POST', {
        email,
        password
    });

    sessionStorage.removeItem('expenseDraft');
    localStorage.setItem('token', data.token);
    return data;
}

export async function register(displayName, email, password) {
    const data = await apiRequest('/auth/register', 'POST', {
        displayName,
        email,
        password
    });

    sessionStorage.removeItem('expenseDraft');
    localStorage.setItem('token', data.token);
    return data;
}

export function getToken() {
    return localStorage.getItem('token');
}

export function clearSession() {
    localStorage.removeItem('token');
    // A half-entered expense holds the previous account's participant ids.
    sessionStorage.removeItem('expenseDraft');
}

export async function getCurrentUser() {
    const token = getToken();

    if (!token) {
        return null;
    }

    try {
        return await apiRequest('/me', 'GET', null, token);
    } catch (error) {
        if (error.status === 401) {
            clearSession();
            return null;
        }

        throw error;
    }
}

export async function logout() {
    const token = getToken();

    if (token) {
        try {
            await apiRequest('/auth/logout', 'POST', null, token);
        } catch (error) {
            if (error.status !== 401) {
                throw error;
            }
        }
    }

    clearSession();
}
export async function updateProfile(changes) {
    return apiRequest('/me', 'PATCH', changes, getToken());
}

/** The backend signs out every session on a password change and returns a fresh one. */
export async function changePassword(currentPassword, newPassword) {
    const data = await apiRequest('/me/password', 'POST', { currentPassword, newPassword }, getToken());
    localStorage.setItem('token', data.token);
    return data;
}

export async function deleteAccount(password) {
    await apiRequest('/me', 'DELETE', { password }, getToken());
    clearSession();
}
