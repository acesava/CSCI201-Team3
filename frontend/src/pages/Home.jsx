import React from 'react';
import Sidebar from '../components/Sidebar';

function Home() {
    const totalYouOwe = 120;
    const peopleOweYou = 85;
    const totalExpenses = 342;
    const displayName = 'Jane Doe';
    const initials = displayName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(name => name.charAt(0).toUpperCase())
    .join('');


    function formatCurrency(amount) {
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: 'USD'
        }).format(amount);
    }

    return (
        <div className="home-page">
        <Sidebar />

        <main className="home-content">
            <div className="home-header">
            <div>
                <h1>Home</h1>
                <p>Welcome back to Split Together! Here is what you've missed: </p>
            </div>

            <div className="profile-header-actions">
                <button
                type="button"
                className="notification-button"
                aria-label="Notifications"
                disabled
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
                </button>

                <a
                href="/profile"
                className="profile-avatar-small home-avatar-link"
                aria-label="View profile"
                >
                {initials}
                </a>
            </div>
            </div>
            <section className="home-financial-summary">

                {/* Total You Owe */}
                <div className="financial-summary-item">
                    <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                    >
                    <rect x="3" y="5" width="18" height="15" rx="3" />
                    <path d="M3 9h18M16 13h5v4h-5z" />
                    </svg>

                    <h2>Total You Owe</h2>
                    <p>{formatCurrency(totalYouOwe)}</p>
                </div>

                {/* People Owe You */}
                <div className="financial-summary-item">
                    <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                    >
                    <path d="M3 8h18M3 8l5-5M3 8l5 5" />
                    <path d="M21 16H3M21 16l-5-5M21 16l-5 5" />
                    </svg>

                    <h2>People Owe You</h2>
                    <p>{formatCurrency(peopleOweYou)}</p>
                </div>

                {/* Total Expenses */}
                <div className="financial-summary-item">
                    <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                    >
                    <ellipse cx="12" cy="6" rx="8" ry="3" />
                    <path d="M4 6v4c0 4 16 4 16 0V6" />
                    <path d="M4 10v4c0 4 16 4 16 0v-4" />
                    <path d="M4 14v4c0 4 16 4 16 0v-4" />
                    </svg>

                    <h2>Total Expenses</h2>
                    <p>{formatCurrency(totalExpenses)}</p>
                </div>
                </section>
                {/* AI components — to be implemented later */}
                <div className="home-insights-grid">
                    <section className="home-insight-card">
                        <h2>AI Expense Summary & Insights</h2>

                        {/* AI Summary component goes here */}
                    </section>

                    <section className="home-insight-card">
                        <h2>Spending Forecast</h2>

                        {/* Spending Forecast component goes here */}
                    </section>
                </div>
        </main>
        </div>
    );
}

export default Home;