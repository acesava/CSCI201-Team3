import React from 'react';

function Sidebar() {
    const pathname = window.location.pathname;

    const currentPath =
        pathname === '/split-expense'
            ? '/add-expense'
            : pathname === '/expense-details'
                ? '/history'
                : pathname;

    const navigation = [
        { name: 'Home', path: '/home', icon: 'home' },
        { name: 'Add Expense', path: '/add-expense', icon: 'plus' },
        { name: 'Balances', path: '/balances', icon: 'balances' },
        { name: 'History', path: '/history', icon: 'history' },
        { name: 'Profile', path: '/profile', icon: 'profile' }
    ];

    function renderIcon(icon) {
        switch (icon) {
            case 'home':
                return (
                    <>
                        <path d="m3 10 9-7 9 7" />
                        <path d="M5 9v12h14V9" />
                        <path d="M9 21v-8h6v8" />
                    </>
                );

            case 'plus':
                return (
                    <>
                        <circle cx="12" cy="12" r="9" />
                        <path d="M12 8v8M8 12h8" />
                    </>
                );

            case 'balances':
                return (
                    <>
                        <rect x="3" y="5" width="18" height="14" rx="2" />
                        <path d="M3 10h18M7 15h4" />
                    </>
                );

            case 'history':
                return (
                    <>
                        <circle cx="12" cy="12" r="9" />
                        <path d="M12 7v5l4 2" />
                    </>
                );

            case 'profile':
                return (
                    <>
                        <circle cx="12" cy="8" r="4" />
                        <path d="M4 21v-2a8 8 0 0 1 16 0v2" />
                    </>
                );

            default:
                return null;
        }
    }

    return (
        <aside className="sidebar">
            <div className="sidebar-brand">
                <h2>Split Together</h2>
            </div>

            <nav className="sidebar-nav" aria-label="Main navigation">
                {navigation.map((item) => (
                    <a
                        key={item.path}
                        href={item.path}
                        className={`sidebar-link ${currentPath === item.path ? 'active' : ''
                            }`}
                        aria-current={
                            currentPath === item.path ? 'page' : undefined
                        }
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
                            {renderIcon(item.icon)}
                        </svg>

                        <span>{item.name}</span>
                    </a>
                ))}
            </nav>
        </aside>
    );
}

export default Sidebar;