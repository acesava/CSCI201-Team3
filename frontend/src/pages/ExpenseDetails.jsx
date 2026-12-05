import React, { useEffect, useState } from 'react';
import Sidebar from '../components/Sidebar';
import {
    YOU,
    getExpenseById,
    updateExpense,
    deleteExpense,
    markParticipantPaid,
    getExpenseReceipt,
    deleteExpenseReceipt
} from '../services/expenses';
import ProfileAvatar from '../components/ProfileAvatar';

export default function ExpenseDetails() {
    const searchParams = new URLSearchParams(
        window.location.search
    );

    const expenseId = searchParams.get('id');
    const [showEditDialog, setShowEditDialog] = useState(false);
    const [showDeleteDialog, setShowDeleteDialog] = useState(false);

    const [editedName, setEditedName] = useState('');
    const [editedDate, setEditedDate] = useState('');
    const [editedCategory, setEditedCategory] = useState('');
    const [editedDescription, setEditedDescription] = useState('');
    const [editError, setEditError] = useState('');
    const [expense, setExpense] = useState(null);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');

    useEffect(() => {
        getExpenseById(expenseId)
            .then(setExpense)
            .catch(error => setLoadError(error.message))
            .finally(() => setLoading(false));
    }, [expenseId]);

    const [showReceiptDialog, setShowReceiptDialog] =
        useState(false);

    // Kept apart from `expense` because edits and "Mark as Paid" reload the expense without the image.
    const [storedReceiptUrl, setStoredReceiptUrl] = useState(null);
    const [receiptError, setReceiptError] = useState('');
    const [removingReceipt, setRemovingReceipt] = useState(false);
    const hasStoredReceipt = Boolean(expense?.hasReceipt);

    useEffect(() => {
        if (!hasStoredReceipt) {
            setStoredReceiptUrl(null);
            return;
        }
        let cancelled = false;
        setReceiptError('');
        getExpenseReceipt(expenseId)
            .then(url => {
                if (!cancelled) setStoredReceiptUrl(url);
            })
            .catch(error => {
                if (!cancelled) setReceiptError(error.message);
            });
        return () => {
            cancelled = true;
        };
    }, [expenseId, hasStoredReceipt]);

    const receiptUrl = expense?.receiptUrl || storedReceiptUrl;

    async function handleRemoveReceipt() {
        setRemovingReceipt(true);
        setReceiptError('');
        try {
            await deleteExpenseReceipt(expenseId);
            setStoredReceiptUrl(null);
            setShowReceiptDialog(false);
            setExpense(previous => ({ ...previous, hasReceipt: false }));
        } catch (error) {
            setReceiptError(error.message);
        } finally {
            setRemovingReceipt(false);
        }
    }

    const payerId = expense?.payerId ?? YOU;
    const isCurrentUserPayer = payerId === YOU;

    const pendingParticipants = (expense?.participants ?? [])
        .filter(participant =>
            !participant.isPaid &&
            participant.amountCents > 0 &&
            (isCurrentUserPayer
                ? !participant.isYou
                : participant.isYou)
        );

    const outstandingCents = pendingParticipants.reduce(
        (total, participant) => total + participant.amountCents,
        0
    );

    const isFullySettled = pendingParticipants.length === 0;

    function formatCurrency(cents) {
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: 'USD'
        }).format(cents / 100);
    }

    async function handleMarkAsPaid(participantId) {
        setLoadError('');
        try {
            setExpense(await markParticipantPaid(expense, participantId));
        } catch (error) {
            setLoadError(error.message);
        }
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

    function handleOpenEdit() {
        setEditedName(expense.name);
        setEditedDate(expense.date);
        setEditedCategory(expense.category);
        setEditedDescription(expense.description || '');
        setEditError('');
        setShowEditDialog(true);
    }

    async function handleSaveEdit(event) {
        event.preventDefault();

        if (!editedName.trim()) {
            setEditError('Please enter an expense name.');
            return;
        }

        if (!editedDate) {
            setEditError('Please select a date.');
            return;
        }

        const updatedExpense = {
            ...expense,
            name: editedName.trim(),
            date: editedDate,
            category: editedCategory,
            description: editedDescription.trim()
        };

        try {
            setExpense(await updateExpense(updatedExpense));
        } catch (error) {
            setEditError(error.message);
            return;
        }

        setShowEditDialog(false);
        setEditError('');
    }

    async function handleDeleteExpense() {
        try {
            await deleteExpense(expense.id);
        } catch (error) {
            setShowDeleteDialog(false);
            setLoadError(error.message);
            return;
        }

        window.location.href = '/history';
    }

    if (loading) {
        return (
            <div className="expense-details-page">
                <Sidebar />
                <main className="expense-details-content">
                    <p role="status">Loading expense...</p>
                </main>
            </div>
        );
    }

    if (!expense) {
        return (
            <div className="expense-details-page">
                <Sidebar />

                <main className="expense-details-content">
                    {loadError && <p className="page-error" role="alert">{loadError}</p>}
                    <div className="expense-not-found">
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

                        <h1>Expense Not Found</h1>

                        <p>
                            This expense does not exist or may have
                            been deleted.
                        </p>

                        <a href="/history">
                            Back to History
                        </a>
                    </div>
                </main>
            </div>
        );
    }



    return (
        <div className="expense-details-page">
            <Sidebar />

            <main className="expense-details-content">
                {loadError && <p className="page-error" role="alert">{loadError}</p>}
                <div className="expense-details-topbar">
                    <a href="/history" className="back-to-history">
                        ← Back to History
                    </a>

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
                        <ProfileAvatar />
                    </div>
                </div>

                <div className="expense-details-header">
                    <h1>Expense Details</h1>

                    <div className="expense-details-actions">
                        <button
                            type="button"
                            className="edit-expense-button"
                            onClick={handleOpenEdit}
                        >
                            Edit Expense
                        </button>

                        <button
                            type="button"
                            className="delete-expense-button"
                            onClick={() => setShowDeleteDialog(true)}
                        >
                            Delete
                        </button>
                    </div>
                </div>

                <section className="expense-overview-card">
                    <div className="expense-overview-top">
                        <div className="expense-overview-icon">
                            <svg
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.8"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                            >
                                <path d="M3 2v7a4 4 0 0 0 8 0V2" />
                                <path d="M7 2v20" />
                                <path d="M21 2c-4 0-5 5-5 9h5" />
                                <path d="M21 2v20" />
                            </svg>
                        </div>

                        <div className="expense-overview-name">
                            <h2>{expense.name}</h2>
                            <p>{expense.category}</p>
                        </div>

                        <strong className="expense-overview-amount">
                            {formatCurrency(expense.amountCents)}
                        </strong>
                    </div>

                    <div className="expense-overview-meta">
                        <div className="expense-meta-item">
                            <svg
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.8"
                            >
                                <rect x="3" y="5" width="18" height="16" rx="2" />
                                <path d="M16 3v4M8 3v4M3 10h18" />
                            </svg>

                            <span>{formatDate(expense.date)}</span>
                        </div>

                        <div className="expense-meta-item">
                            <svg
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.8"
                            >
                                <circle cx="12" cy="7" r="4" />
                                <path d="M4 21v-2a8 8 0 0 1 16 0v2Z" />
                            </svg>

                            <span>Paid by {expense.paidBy}</span>
                        </div>

                        <div className="expense-meta-item">
                            <svg
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.8"
                            >
                                <path d="M3 3h18v14H8l-5 4Z" />
                                <path d="M7 7h10M7 11h10" />
                            </svg>

                            <span>
                                {expense.description || 'No description'}
                            </span>
                        </div>
                    </div>
                </section>

                <div className="expense-details-grid">
                    <section className="expense-shares-card">
                        <h2>Participants & Shares</h2>

                        <div className="expense-share-list">
                            {expense.participants.map((participant, index) => (
                                <div
                                    key={participant.id}
                                    className="expense-share-row"
                                >
                                    <div
                                        className={`expense-share-avatar avatar-color-${index % 4}`}
                                    >
                                        {participant.initials}
                                    </div>

                                    <span className="expense-share-name">
                                        {participant.name}
                                    </span>

                                    <strong className="expense-share-amount">
                                        {formatCurrency(participant.amountCents)}
                                    </strong>

                                    <span
                                        className={`expense-payment-status ${participant.isPaid ? 'paid' : 'pending'
                                            }`}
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
                                            <circle cx="12" cy="12" r="9" />

                                            {participant.isPaid ? (
                                                <path d="m8 12 3 3 5-6" />
                                            ) : (
                                                <path d="M12 7v5l3 2" />
                                            )}
                                        </svg>

                                        {participant.isPaid ? 'Paid' : 'Pending'}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </section>

                    <section className="expense-receipt-card">
                        <h2>Receipt</h2>

                        {receiptUrl ? (
                            <div className="expense-receipt-preview">
                                <img
                                    src={receiptUrl}
                                    alt={`Receipt for ${expense.name}`}
                                    className="expense-receipt-image"
                                />

                                <button
                                    type="button"
                                    className="expand-receipt-button"
                                    aria-label="Enlarge receipt"
                                    onClick={() => setShowReceiptDialog(true)}
                                >
                                    <svg
                                        width="18"
                                        height="18"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="#174b3e"
                                        strokeWidth="2"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        aria-hidden="true"
                                    >
                                        <path d="M14 4h6v6" />
                                        <path d="M20 4l-7 7" />
                                        <path d="M10 20H4v-6" />
                                        <path d="M4 20l7-7" />
                                    </svg>
                                </button>
                            </div>
                        ) : hasStoredReceipt && !receiptError ? (
                            <p role="status">Loading receipt...</p>
                        ) : (
                            <div className="expense-receipt-empty">
                                <svg
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="1.5"
                                >
                                    <path d="M5 3h14v18l-3-2-4 2-4-2-3 2Z" />
                                    <path d="M8 7h8M8 11h8M8 15h5" />
                                </svg>

                                <h3>No Receipt Attached</h3>
                                <p>This expense does not have a receipt.</p>
                            </div>
                        )}

                        {storedReceiptUrl && (
                            <button
                                type="button"
                                className="remove-receipt-button"
                                onClick={handleRemoveReceipt}
                                disabled={removingReceipt}
                            >
                                {removingReceipt ? 'Removing...' : 'Remove Receipt'}
                            </button>
                        )}

                        {receiptError && (
                            <p role="alert">{receiptError}</p>
                        )}
                    </section>
                </div>

                <section className="expense-settlement-card">
                    <div className="settlement-header">
                        <h2>Settlement</h2>

                        <span className="settlement-outstanding">
                            Outstanding: {formatCurrency(outstandingCents)}
                        </span>
                    </div>

                    {isFullySettled ? (
                        <div className="settlement-complete">
                            <span>✓</span>

                            <div>
                                <strong>All Settled!</strong>
                                <p>
                                    {isCurrentUserPayer
                                        ? 'Everyone has paid their share.'
                                        : 'You have no outstanding balance for this expense.'}
                                </p>
                            </div>
                        </div>
                    ) : (
                        <div className="settlement-list">
                            {pendingParticipants.map(participant => (
                                <div
                                    key={participant.id}
                                    className="settlement-row"
                                >
                                    <div className="settlement-person">
                                        <div className="settlement-avatar">
                                            {participant.initials}
                                        </div>

                                        <div className="settlement-person-info">
                                            <strong>
                                                {isCurrentUserPayer
                                                    ? `${participant.name} owes you`
                                                    : `You owe ${expense.paidBy}`}
                                            </strong>

                                            <span>Payment pending</span>
                                        </div>
                                    </div>

                                    <strong className="settlement-amount">
                                        {formatCurrency(participant.amountCents)}
                                    </strong>

                                    <button
                                        type="button"
                                        className="mark-paid-button"
                                        onClick={() =>
                                            handleMarkAsPaid(participant.id)
                                        }
                                    >
                                        {isCurrentUserPayer ? 'Mark as Paid' : 'Settle Up'}
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}
                </section>

                {showReceiptDialog && receiptUrl && (
                    <div
                        className="profile-dialog-overlay"
                        onClick={() => setShowReceiptDialog(false)}
                    >
                        <div
                            className="receipt-dialog"
                            role="dialog"
                            aria-modal="true"
                            aria-labelledby="receipt-dialog-title"
                            onClick={event => event.stopPropagation()}
                        >
                            <div className="receipt-dialog-header">
                                <h2 id="receipt-dialog-title">
                                    {expense.name} Receipt
                                </h2>

                                <button
                                    type="button"
                                    className="close-receipt-button"
                                    aria-label="Close receipt"
                                    onClick={() => setShowReceiptDialog(false)}
                                >
                                    ×
                                </button>
                            </div>

                            <img
                                src={receiptUrl}
                                alt={`Enlarged receipt for ${expense.name}`}
                                className="receipt-dialog-image"
                            />
                        </div>
                    </div>
                )}

                {showEditDialog && (
                    <div className="profile-dialog-overlay">
                        <div
                            className="profile-dialog expense-edit-dialog"
                            role="dialog"
                            aria-modal="true"
                            aria-labelledby="edit-expense-title"
                        >
                            <h2 id="edit-expense-title">Edit Expense</h2>

                            <p>Update your expense information.</p>

                            <form onSubmit={handleSaveEdit}>
                                <div className="expense-edit-fields">
                                    <div className="expense-field">
                                        <label htmlFor="editedName">
                                            Expense Name
                                        </label>

                                        <input
                                            id="editedName"
                                            type="text"
                                            value={editedName}
                                            onChange={event =>
                                                setEditedName(event.target.value)
                                            }
                                            required
                                            autoFocus
                                        />
                                    </div>

                                    <div className="expense-field">
                                        <label htmlFor="editedDate">Date</label>

                                        <input
                                            id="editedDate"
                                            type="date"
                                            value={editedDate}
                                            onChange={event =>
                                                setEditedDate(event.target.value)
                                            }
                                            required
                                        />
                                    </div>

                                    <div className="expense-field">
                                        <label htmlFor="editedCategory">
                                            Category
                                        </label>

                                        <select
                                            id="editedCategory"
                                            value={editedCategory}
                                            onChange={event =>
                                                setEditedCategory(event.target.value)
                                            }
                                        >
                                            <option value="">Select a category</option>

                                            {[
                                                'Food & Dining',
                                                'Food & Drinks',
                                                'Dining',
                                                'Groceries',
                                                'Transportation',
                                                'Entertainment',
                                                'Shopping',
                                                'Housing',
                                                'Utilities',
                                                'Travel',
                                                'Health',
                                                'Other'
                                            ].map(category => (
                                                <option key={category} value={category}>
                                                    {category}
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    <div className="expense-field">
                                        <label htmlFor="editedDescription">
                                            Description
                                        </label>

                                        <textarea
                                            id="editedDescription"
                                            rows="3"
                                            value={editedDescription}
                                            onChange={event =>
                                                setEditedDescription(event.target.value)
                                            }
                                            placeholder="Add an optional description"
                                        />
                                    </div>
                                </div>

                                {editError && (
                                    <p className="expense-error" role="alert">
                                        {editError}
                                    </p>
                                )}

                                <div className="dialog-actions">
                                    <button
                                        type="button"
                                        onClick={() => setShowEditDialog(false)}
                                    >
                                        Cancel
                                    </button>

                                    <button
                                        type="submit"
                                        className="confirm-edit-expense"
                                    >
                                        Save Changes
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                )}

                {showDeleteDialog && (
                    <div className="profile-dialog-overlay">
                        <div
                            className="profile-dialog"
                            role="dialog"
                            aria-modal="true"
                            aria-labelledby="delete-expense-title"
                        >
                            <h2 id="delete-expense-title">
                                Delete Expense?
                            </h2>

                            <p>
                                Are you sure you want to delete {expense.name}?
                                This would remove the expense and its associated
                                split information.
                            </p>

                            <div className="dialog-actions">
                                <button
                                    type="button"
                                    onClick={() => setShowDeleteDialog(false)}
                                >
                                    Cancel
                                </button>

                                <button
                                    type="button"
                                    className="confirm-delete"
                                    onClick={handleDeleteExpense}
                                >
                                    Delete Expense
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </main>
        </div>
    );
}