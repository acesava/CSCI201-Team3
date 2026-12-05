import { getCurrentUser, getToken } from './auth';

const NOTIFICATION_EVENT = 'notifications-updated';

// Keep notifications separate for each registered account.
async function getNotificationContext() {
    const token = getToken();

    if (!token) return null;

    const user = await getCurrentUser();

    if (!user || !user.id || getToken() !== token) {
        return null;
    }

    return {
        key: `notifications_${user.id}`,
        enabled: user.preferences?.expenseNotifications !== false
    };
}

function readNotifications(key) {
    try {
        return JSON.parse(localStorage.getItem(key) || '[]');
    } catch {
        return [];
    }
}

function saveNotifications(key, notifications) {
    localStorage.setItem(key, JSON.stringify(notifications));

    window.dispatchEvent(new Event(NOTIFICATION_EVENT));
}

// Retrieve the current user's notifications.
export async function getNotifications() {
    const context = await getNotificationContext();

    if (!context) return [];

    return readNotifications(context.key);
}

// Create a new notification.
export async function addNotification(type, title, message) {
    try {
        const context = await getNotificationContext();

        if (!context || !context.enabled) return;

        const notifications = readNotifications(context.key);

        const notification = {
            id: crypto.randomUUID(),
            type,
            title,
            message,
            read: false,
            createdAt: new Date().toISOString()
        };

        notifications.unshift(notification);

        // Keep the most recent 50 notifications.
        saveNotifications(
            context.key,
            notifications.slice(0, 50)
        );
    } catch (error) {
        console.warn('Could not create notification:', error);
    }
}

// Mark an individual notification as read.
export async function markNotificationRead(id) {
    const context = await getNotificationContext();

    if (!context) return;

    const notifications = readNotifications(context.key).map(
        notification =>
            notification.id === id
                ? { ...notification, read: true }
                : notification
    );

    saveNotifications(context.key, notifications);
}

// Mark every notification as read.
export async function markAllNotificationsRead() {
    const context = await getNotificationContext();

    if (!context) return;

    const notifications = readNotifications(context.key).map(
        notification => ({ ...notification, read: true })
    );

    saveNotifications(context.key, notifications);
}

// Clear notification history.
export async function clearNotifications() {
    const context = await getNotificationContext();

    if (!context) return;

    saveNotifications(context.key, []);
}