import React, { useEffect, useState } from 'react';
import Sidebar from '../components/Sidebar';
import { getExpenses } from '../services/expenses';

export default function History() {
    const [expenses, setExpenses] = useState([]);
    const [loadError, setLoadError] = useState('');

    useEffect(() => {
        getExpenses()
            .then(setExpenses)
            .catch(error => setLoadError(error.message));
    }, []);
    const [searchQuery, setSearchQuery] = useState('');
    const [categoryFilter, setCategoryFilter] = useState('all');
    const [dateFilter, setDateFilter] = useState('all');
    const categories = [
        ...new Set(
            expenses.map(expense => expense.category).filter(Boolean)
        )
    ].sort();
    const totalExpensesCents = expenses.reduce(
        (total, expense) => total + expense.amountCents,
        0
    );


    const yourShareCents = expenses.reduce(
        (total, expense) => {
            const yourShare = expense.participants.find(
                participant => participant.isYou
            );

            return total + (yourShare?.amountCents ?? 0);
        },
        0
    );

    const transactionCount = expenses.length;

    function formatCurrency(cents) {
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: 'USD'
        }).format(cents / 100);
    }

    function formatDate(date) {
        return new Date(`${date}T00:00:00`).toLocaleDateString(
            'en-US',
            {
                month: 'short',
                day: 'numeric',
                year: 'numeric'
            }
        );
    }

    function getYourShare(expense) {
        return expense.participants.find(
            participant => participant.isYou
        )?.amountCents ?? 0;
    }

    function isExpenseSettled(expense) {
        return expense.participants.every(
            participant => participant.isPaid
        );
    }

    const filteredExpenses = expenses.filter(expense => {
        const query = searchQuery.trim().toLowerCase();

        const matchesSearch =
            expense.name.toLowerCase().includes(query) ||
            (expense.description || '').toLowerCase().includes(query);

        const matchesCategory =
            categoryFilter === 'all' ||
            expense.category === categoryFilter;

        const expenseDate = new Date(`${expense.date}T00:00:00`);

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        let matchesDate = true;

        if (dateFilter === '7days' || dateFilter === '30days') {
            const days = dateFilter === '7days' ? 7 : 30;
            const cutoff = new Date(today);

            cutoff.setDate(cutoff.getDate() - (days - 1));

            matchesDate =
                expenseDate >= cutoff && expenseDate <= today;
        } else if (dateFilter === 'thisMonth') {
            matchesDate =
                expenseDate.getMonth() === today.getMonth() &&
                expenseDate.getFullYear() === today.getFullYear();
        } else if (dateFilter === 'lastMonth') {
            const lastMonth = new Date(
                today.getFullYear(),
                today.getMonth() - 1,
                1
            );

            matchesDate =
                expenseDate.getMonth() === lastMonth.getMonth() &&
                expenseDate.getFullYear() === lastMonth.getFullYear();
        }

        return matchesSearch && matchesCategory && matchesDate;
    });

    const sortedExpenses = [...filteredExpenses].sort(
        (a, b) => b.date.localeCompare(a.date)
    );
    function handleClearFilters() {
        setSearchQuery('');
        setCategoryFilter('all');
        setDateFilter('all');
    }


    return (
        <div className="history-page">
            <Sidebar />

            <main className="history-content">
                {loadError && <p className="page-error" role="alert">{loadError}</p>}
                <div className="history-header">
                    <div>
                        <h1>History</h1>
                        <p>View and manage your past expenses.</p>
                    </div>

                    <div className="profile-header-actions">
                        <button
                            className="notification-button"
                            aria-label="Notifications"
                            disabled
                        >
                            <svg
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.8"
                            >
                                <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
                                <path d="M10 21h4" />
                            </svg>
                        </button>

                        <a
                            href="/profile"
                            className="profile-avatar-small home-avatar-link"
                        >
                            JD
                        </a>
                    </div>
                </div>

                <div className="history-summary">
                    <section className="history-summary-card">
                        <h2>Total Expenses</h2>
                        <strong>
                            {formatCurrency(totalExpensesCents)}
                        </strong>
                    </section>

                    <section className="history-summary-card">
                        <h2>Your Share</h2>
                        <strong>
                            {formatCurrency(yourShareCents)}
                        </strong>
                    </section>

                    <section className="history-summary-card">
                        <h2>Transactions</h2>
                        <strong>{transactionCount}</strong>
                    </section>
                </div>

                <section className="history-list-card">
                    <h2>Expense History</h2>

                    <div className="history-filters">
                        <div className="history-search">
                            <svg
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.8"
                                strokeLinecap="round"
                                aria-hidden="true"
                            >
                                <circle cx="11" cy="11" r="7" />
                                <path d="m16 16 4 4" />
                            </svg>

                            <input
                                type="search"
                                placeholder="Search expenses..."
                                aria-label="Search expenses"
                                value={searchQuery}
                                onChange={event =>
                                    setSearchQuery(event.target.value)
                                }
                            />
                        </div>

                        <select
                            className="history-filter-select"
                            aria-label="Filter by category"
                            value={categoryFilter}
                            onChange={event =>
                                setCategoryFilter(event.target.value)
                            }
                        >
                            <option value="all">All Categories</option>

                            {categories.map(category => (
                                <option key={category} value={category}>
                                    {category}
                                </option>
                            ))}
                        </select>

                        <select
                            className="history-filter-select"
                            aria-label="Filter by date"
                            value={dateFilter}
                            onChange={event =>
                                setDateFilter(event.target.value)
                            }
                        >
                            <option value="all">All Dates</option>
                            <option value="7days">Last 7 Days</option>
                            <option value="30days">Last 30 Days</option>
                            <option value="thisMonth">This Month</option>
                            <option value="lastMonth">Last Month</option>
                        </select>

                        {(searchQuery || categoryFilter !== 'all' ||
                            dateFilter !== 'all') && (
                                <button
                                    type="button"
                                    className="history-clear-filters"
                                    onClick={handleClearFilters}
                                >
                                    Clear Filters
                                </button>
                            )}
                    </div>
                    <div className="history-table-container">
                        <table className="history-table">
                            <thead>
                                <tr>
                                    <th>Expense</th>
                                    <th>Category</th>
                                    <th>Total</th>
                                    <th>Your Share</th>
                                    <th>Status</th>
                                    <th aria-label="Actions"></th>
                                </tr>
                            </thead>

                            <tbody>
                                {sortedExpenses.length === 0 && (
                                    <tr>
                                        <td colSpan={6}>
                                            <div className="history-empty-state">
                                                <svg
                                                    viewBox="0 0 24 24"
                                                    fill="none"
                                                    stroke="currentColor"
                                                    strokeWidth="1.5"
                                                    strokeLinecap="round"
                                                    aria-hidden="true"
                                                >
                                                    <circle cx="11" cy="11" r="7" />
                                                    <path d="m16 16 4 4" />
                                                </svg>

                                                <h3>
                                                    {expenses.length === 0
                                                        ? 'No Expenses Yet'
                                                        : 'No Matching Expenses'}
                                                </h3>

                                                <p>
                                                    {expenses.length === 0
                                                        ? 'Add your first expense to get started.'
                                                        : 'Try adjusting your search or filters.'}
                                                </p>

                                                {expenses.length === 0 ? (
                                                    <a href="/add-expense">Add Expense</a>
                                                ) : (
                                                    <button
                                                        type="button"
                                                        onClick={handleClearFilters}
                                                    >
                                                        Clear Filters
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                )}
                                {sortedExpenses.map(expense => (
                                    <tr key={expense.id}>
                                        <td>
                                            <div className="history-expense-name">
                                                <div className="history-expense-icon">
                                                    <svg
                                                        viewBox="0 0 24 24"
                                                        fill="none"
                                                        stroke="currentColor"
                                                        strokeWidth="1.8"
                                                        strokeLinecap="round"
                                                        strokeLinejoin="round"
                                                    >
                                                        <rect
                                                            x="5"
                                                            y="3"
                                                            width="14"
                                                            height="18"
                                                            rx="2"
                                                        />
                                                        <path d="M8 8h8M8 12h8M8 16h5" />
                                                    </svg>
                                                </div>

                                                <div className="history-expense-info">
                                                    <strong>{expense.name}</strong>
                                                    <span>{formatDate(expense.date)}</span>
                                                </div>
                                            </div>
                                        </td>

                                        <td>{expense.category}</td>

                                        <td className="history-amount">
                                            {formatCurrency(expense.amountCents)}
                                        </td>

                                        <td className="history-amount">
                                            {formatCurrency(getYourShare(expense))}
                                        </td>

                                        <td>
                                            <span
                                                className={`history-status ${isExpenseSettled(expense)
                                                    ? 'settled'
                                                    : 'pending'
                                                    }`}
                                            >
                                                {isExpenseSettled(expense)
                                                    ? 'Settled'
                                                    : 'Pending'}
                                            </span>
                                        </td>

                                        <td>
                                            <a
                                                className="history-details-link"
                                                href={`/expense-details?id=${expense.id}`}
                                                aria-label={`View ${expense.name} details`}
                                            >
                                                <svg
                                                    viewBox="0 0 24 24"
                                                    fill="none"
                                                    stroke="currentColor"
                                                    strokeWidth="2"
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                >
                                                    <path d="m9 18 6-6-6-6" />
                                                </svg>
                                            </a>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    <div className="history-table-footer">
                        Showing {sortedExpenses.length} of {expenses.length} expenses
                    </div>
                </section>
            </main>
        </div>
    );
}