import React, { useEffect, useState } from 'react';
import Sidebar from '../components/Sidebar';
import MonthlySpendingInsights from '../components/MonthlySpendingInsights';
import { getBalanceSummary, getExpenses, isPreview } from '../services/expenses';
import { getCurrentUser } from '../services/auth';
import ProfileAvatar from '../components/ProfileAvatar';

function Home() {
    const isGuest = isPreview();

    const [displayName, setDisplayName] = useState(
        isGuest ? 'Guest' : ''
    );
    const [expenses, setExpenses] = useState([]);
    const [summary, setSummary] = useState({ totalYouOwe: 0, totalYouAreOwed: 0 });
    const [loadError, setLoadError] = useState('');

    useEffect(() => {
        Promise.all([getExpenses(), getBalanceSummary()])
            .then(([loadedExpenses, loadedSummary]) => {
                setExpenses(loadedExpenses);
                setSummary(loadedSummary);
            })
            .catch(error => setLoadError(error.message));

        if (!isPreview()) {
            getCurrentUser()
                .then(user => user && setDisplayName(user.displayName))
                .catch(() => { });
        }
    }, []);

    const initials = displayName
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map(name => name.charAt(0).toUpperCase())
        .join('');

    const { totalYouOwe, totalYouAreOwed } = summary;

    const totalExpensesCents = expenses.reduce(
        (total, expense) => total + expense.amountCents,
        0
    );

    function formatCurrency(cents) {
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: 'USD'
        }).format(cents / 100);
    }

    return (
        <div className="home-page">
            <Sidebar />

            <main className="home-content">
                {isGuest && (
                    <div className="guest-banner">
                        <div>
                            <strong>You're exploring as a guest!</strong>
                            <p>
                                Try Split Together with sample data.
                                Create an account to save your own expenses.
                            </p>
                        </div>

                        <a href="/signup" className="guest-banner-button">
                            Create Account
                        </a>
                    </div>
                )}
                {loadError && <p className="page-error" role="alert">{loadError}</p>}
                <div className="home-header">
                    <div>
                        <h1>Home</h1>
                        <p>
                            {isGuest
                                ? "Welcome to Split Together! Take a look around."
                                : "Welcome back to Split Together! Here is what you've missed:"}
                        </p>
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

                        <ProfileAvatar />
                    </div>
                </div>
                <section className="home-financial-summary">

                    {/* Total You Owe */}
                    <a href="/balances" className="financial-summary-item">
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
                    </a>

                    {/* People Owe You */}
                    <a href="/balances" className="financial-summary-item">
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

                        <h2>You Are Owed</h2>
                        <p>{formatCurrency(totalYouAreOwed)}</p>
                    </a>

                    {/* Total Expenses */}
                    <a href="/history" className="financial-summary-item">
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
                        <p>{formatCurrency(totalExpensesCents)}</p>
                    </a>
                </section>
                <div className="home-insights-grid">
                    <MonthlySpendingInsights />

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
