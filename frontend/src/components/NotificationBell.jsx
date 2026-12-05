import React, { useEffect, useRef, useState } from 'react';
import { getToken } from '../services/auth';
import {
    getNotifications,
    markNotificationRead,
    markAllNotificationsRead
} from '../services/notifications';

function NotificationBell() {
    const [isOpen, setIsOpen] = useState(false);
    const [notifications, setNotifications] = useState([]);
    const [error, setError] = useState('');

    const containerRef = useRef(null);
    const isGuest = !getToken();

    const unreadCount = notifications.filter(
        notification => !notification.read
    ).length;

    async function loadNotifications() {
        try {
            const token = getToken();
            const data = await getNotifications();

            if (getToken() === token) {
                setNotifications(data);
                setError('');
            }
        } catch {
            setError('Unable to load notifications.');
        }
    }

    useEffect(() => {
        loadNotifications();

        window.addEventListener(
            'notifications-updated',
            loadNotifications
        );

        return () => {
            window.removeEventListener(
                'notifications-updated',
                loadNotifications
            );
        };
    }, []);

    // Close the dropdown when clicking outside.
    useEffect(() => {
        function handleOutsideClick(event) {
            if (
                containerRef.current &&
                !containerRef.current.contains(event.target)
            ) {
                setIsOpen(false);
            }
        }

        function handleKeyDown(event) {
            if (event.key === 'Escape') {
                setIsOpen(false);
            }
        }

        document.addEventListener('mousedown', handleOutsideClick);
        document.addEventListener('keydown', handleKeyDown);

        return () => {
            document.removeEventListener(
                'mousedown',
                handleOutsideClick
            );

            document.removeEventListener(
                'keydown',
                handleKeyDown
            );
        };
    }, []);

    async function handleMarkRead(id) {
        try {
            await markNotificationRead(id);
            await loadNotifications();
        } catch {
            setError('Unable to update notification.');
        }
    }

    async function handleMarkAllRead() {
        try {
            await markAllNotificationsRead();
            await loadNotifications();
        } catch {
            setError('Unable to update notifications.');
        }
    }

    function formatTime(createdAt) {
        const date = new Date(createdAt);

        const minutes = Math.max(
            0,
            Math.floor((Date.now() - date.getTime()) / 60000)
        );

        if (minutes < 1) return 'Just now';
        if (minutes < 60) return `${minutes}m ago`;
        if (minutes < 1440) {
            return `${Math.floor(minutes / 60)}h ago`;
        }

        return date.toLocaleDateString();
    }

    function getNotificationIcon(type) {
        switch (type) {
            case 'expense':
                return '🧾';
            case 'settlement':
                return '✓';
            case 'participant':
                return '👤';
            default:
                return '🔔';
        }
    }

    if (isGuest) return null;

    return (
        <div
            className="notification-container"
            ref={containerRef}
        >
            <button
                type="button"
                className="notification-button"
                aria-label={`Notifications (${unreadCount} unread)`}
                aria-expanded={isOpen}
                onClick={() => {
                    setIsOpen(!isOpen);
                    loadNotifications();
                }}
            >
                <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                >
                    <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
                    <path d="M10 21h4" />
                </svg>

                {unreadCount > 0 && (
                    <span className="notification-badge">
                        {unreadCount}
                    </span>
                )}
            </button>

            {isOpen && (
                <div className="notification-dropdown">
                    <div className="notification-header">
                        <h3>Notifications</h3>

                        {unreadCount > 0 && (
                            <button
                                type="button"
                                className="notification-read-all"
                                onClick={handleMarkAllRead}
                            >
                                Mark all as read
                            </button>
                        )}
                    </div>

                    {error && (
                        <p role="alert">{error}</p>
                    )}

                    <div className="notification-list">
                        {notifications.length === 0 ? (
                            <div className="notification-empty">
                                <p>You're all caught up!</p>
                                <span>
                                    New notifications will appear here.
                                </span>
                            </div>
                        ) : (
                            notifications.map(notification => (
                                <button
                                    type="button"
                                    key={notification.id}
                                    className={
                                        `notification-item ${
                                            notification.read
                                                ? ''
                                                : 'unread'
                                        }`
                                    }
                                    onClick={() =>
                                        handleMarkRead(notification.id)
                                    }
                                >
                                    <span className="notification-icon">
                                        {getNotificationIcon(
                                            notification.type
                                        )}
                                    </span>

                                    <div className="notification-text">
                                        <strong>
                                            {notification.title}
                                        </strong>

                                        <p>{notification.message}</p>

                                        <span className="notification-time">
                                            {formatTime(
                                                notification.createdAt
                                            )}
                                        </span>
                                    </div>

                                    {!notification.read && (
                                        <span className="notification-dot" />
                                    )}
                                </button>
                            ))
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}

export default NotificationBell;