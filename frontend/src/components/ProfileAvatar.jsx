import React, { useState, useEffect } from 'react';
import { getToken, getCurrentUser } from '../services/auth';

export default function ProfileAvatar() {
    const [isGuest, setIsGuest] = useState(!getToken());
    const [initials, setInitials] = useState(
        isGuest ? 'G' : 'U'
    );

    useEffect(() => {
        if (isGuest) return;

        getCurrentUser()
            .then(user => {
                if (!user) {
                    setIsGuest(true);
                    setInitials('G');
                    return;
                }

                const name = user.displayName || 'User';

                setInitials(
                    name.trim()
                        .split(/\s+/)
                        .slice(0, 2)
                        .map(word => word.charAt(0))
                        .join('')
                        .toUpperCase() || 'U'
                );
            })
            .catch(error => {
                console.error('Unable to load profile:', error);
            });
    }, [isGuest]);

    return (
        <a
            href={isGuest ? '/login' : '/profile'}
            className="profile-avatar-small home-avatar-link"
            aria-label={isGuest ? 'Log in' : 'View profile'}
            title={isGuest ? 'Log in' : 'View profile'}
        >
            {initials}
        </a>
    );
}