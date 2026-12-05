import React, { useState } from 'react';
import Sidebar from '../components/Sidebar';
import { YOU, createExpense, uploadExpenseReceipt } from '../services/expenses';
import ProfileAvatar from '../components/ProfileAvatar';

// Written by AddExpense.jsx: a downscaled JPEG data URL of the scanned or uploaded receipt.
const RECEIPT_KEY = 'expenseDraftReceipt';

export default function SplitExpense() {
    const [expenseDraft] = useState(() => {
        try {
            return JSON.parse(
                sessionStorage.getItem('expenseDraft')
            );
        } catch {
            return null;
        }
    });

    const totalAmount = (expenseDraft?.amountCents ?? 0) / 100;
    const [saveMessage, setSaveMessage] = useState('');
    const [saving, setSaving] = useState(false);
    const [receiptWarning, setReceiptWarning] = useState('');
    const [splitMethod, setSplitMethod] = useState('equal');
    const [selectedParticipants, setSelectedParticipants] =
        useState(expenseDraft?.participantIds ?? []);

    const participants = expenseDraft?.participants ?? [];

    const totalCents = expenseDraft?.amountCents ?? 0;
    const participantCount = selectedParticipants.length;

    const payerId = expenseDraft?.payerId ?? YOU;

    const payer = participants.find(
        participant => participant.id === payerId
    );

    const payerName = payerId === YOU
        ? 'You'
        : payer?.name ?? 'Unknown';
    const baseShare = participantCount > 0
        ? Math.floor(totalCents / participantCount)
        : 0;

    const expenseParticipants = participants.filter(
        participant =>
            expenseDraft?.participantIds.includes(participant.id)
    );
    const remainder = participantCount > 0
        ? totalCents % participantCount
        : 0;

    const equalShares = Object.fromEntries(
        selectedParticipants.map((id, index) => [
            id,
            baseShare + (index < remainder ? 1 : 0)
        ])
    );

    const [customAmounts, setCustomAmounts] = useState({});

    const customShares = Object.fromEntries(
        selectedParticipants.map(id => [
            id,
            Math.round(Number(customAmounts[id] || 0) * 100)
        ])
    );

    const activeShares =
        splitMethod === 'equal'
            ? equalShares
            : customShares;

    const allocatedCents = Object.values(activeShares)
        .reduce((sum, amount) => sum + amount, 0);

    const remainingCents = totalCents - allocatedCents;

    const isSplitValid =
        participantCount > 0 &&
        Number.isSafeInteger(totalCents) &&
        totalCents > 0 &&
        Object.values(activeShares).every(
            amount => Number.isSafeInteger(amount) && amount >= 0
        ) &&
        allocatedCents === totalCents;

    if (!expenseDraft) {
        return (
            <div className="split-page">
                <Sidebar />

                <main className="split-content">
                    <h1>No Expense Selected</h1>
                    <p>Please enter an expense before splitting it.</p>
                    <a href="/add-expense">Go to Add Expense</a>
                </main>
            </div>
        );
    }
    function toggleParticipant(id) {
        if (id === payerId) {
            return;
        }

        setSelectedParticipants(previous =>
            previous.includes(id)
                ? previous.filter(participantId => participantId !== id)
                : [...previous, id]
        );
    }

    function getInitials(name) {
        return name
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map(word => word[0])
            .join('')
            .toUpperCase();
    }

    function handleCustomAmountChange(id, value) {
        if (!/^\d*(\.\d{0,2})?$/.test(value)) {
            return;
        }

        setCustomAmounts(previous => ({
            ...previous,
            [id]: value
        }));
    }
    function handleBack() {
        const updatedDraft = {
            ...expenseDraft,
            participantIds: selectedParticipants
        };

        sessionStorage.setItem(
            'expenseDraft',
            JSON.stringify(updatedDraft)
        );

        window.location.href = '/add-expense';
    }

    async function handleSaveExpense() {
        if (saving || !isSplitValid || !payer ||
            !selectedParticipants.includes(payerId)) {
            return;
        }

        const newExpense = {
            name: expenseDraft.name,
            category: expenseDraft.category || 'Other',
            amountCents: totalCents,
            date: expenseDraft.date,
            paidBy: payerName,
            payerId: payerId,
            description: '',
            splitMethod: splitMethod,
            entryMethod: expenseDraft.entryMethod,

            participants: selectedParticipants.map(id => {
                const participant = participants.find(
                    person => person.id === id
                );

                return {
                    id: id,
                    name: participant.name,
                    initials: getInitials(participant.name),
                    amountCents: activeShares[id],
                    isPaid: id === payerId || activeShares[id] === 0,
                    isYou: id === YOU
                };
            }),

            receiptUrl: null
        };

        setSaving(true);
        setSaveMessage('');
        let created;
        try {
            created = await createExpense(newExpense);
        } catch (error) {
            setSaveMessage(
                error.message || 'Unable to save expense. Please try again.'
            );
            setSaving(false);
            return;
        }

        // The expense is saved; from here on Save stays disabled so a retry cannot create a duplicate.
        sessionStorage.removeItem('expenseDraft');
        const receipt = sessionStorage.getItem(RECEIPT_KEY);
        sessionStorage.removeItem(RECEIPT_KEY);

        let receiptProblem = expenseDraft.receiptNotKept
            ? 'The receipt photo was too large to keep, so it was not attached.'
            : '';
        if (receipt && created?.id) {
            try {
                await uploadExpenseReceipt(created.id, receipt);
            } catch (error) {
                receiptProblem = `The receipt photo could not be attached: ${error.message}`;
            }
        }

        if (receiptProblem) {
            setReceiptWarning(`Expense saved. ${receiptProblem}`);
            return;
        }
        window.location.href = '/history';
    }

    return (
        <div className="split-page">
            <Sidebar />

            <main className="split-content">
                <div className="split-header">
                    <div>
                        <h1>Split Expense</h1>
                        <p>
                            Choose how to split ${totalAmount.toFixed(2)}
                            {' '}among the selected participants.
                        </p>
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
                        <ProfileAvatar />
                    </div>
                </div>

                <div className="split-layout">
                    <section className="split-summary-card">
                        <h2>Expense Summary</h2>

                        <div className="split-summary-row">
                            <div className="split-summary-icon">🧾</div>
                            <span>{expenseDraft.name}</span>
                        </div>

                        <div className="split-summary-row">
                            <div className="split-summary-icon">📅</div>
                            <span>
                                {new Date(
                                    `${expenseDraft.date}T00:00:00`
                                ).toLocaleDateString('en-US', {
                                    month: 'short',
                                    day: 'numeric',
                                    year: 'numeric'
                                })}
                            </span>
                        </div>

                        <div className="split-summary-row">
                            <div className="split-summary-icon">👤</div>
                            <span>Paid by {payerName}</span>
                        </div>

                        <div className="split-summary-row split-summary-total">
                            <div className="split-summary-icon">💵</div>
                            <span>Total Amount</span>
                            <strong>${totalAmount.toFixed(2)}</strong>
                        </div>
                    </section>

                    <section className="split-method-card">
                        <h2>Split Method</h2>

                        <div className="split-method-options">
                            <label
                                className={`split-method-option ${splitMethod === 'equal' ? 'selected' : ''
                                    }`}
                            >
                                <input
                                    type="radio"
                                    name="splitMethod"
                                    value="equal"
                                    checked={splitMethod === 'equal'}
                                    onChange={() => setSplitMethod('equal')}
                                />

                                <div className="split-method-text">
                                    <strong>Equal Split</strong>
                                    <p>
                                        Split the total evenly among selected participants.
                                    </p>
                                </div>
                            </label>

                            <label
                                className={`split-method-option ${splitMethod === 'custom' ? 'selected' : ''
                                    }`}
                            >
                                <input
                                    type="radio"
                                    name="splitMethod"
                                    value="custom"
                                    checked={splitMethod === 'custom'}
                                    onChange={() => setSplitMethod('custom')}
                                />

                                <div className="split-method-text">
                                    <strong>Custom Split</strong>
                                    <p>
                                        Set a specific amount for each participant.
                                    </p>
                                </div>
                            </label>
                        </div>
                        <div className="split-participants">
                            <div className="split-participants-heading">
                                <h3>Participants</h3>

                                <span>
                                    ({selectedParticipants.length} selected)
                                </span>
                            </div>

                            <div className="split-participant-list">
                                {expenseParticipants.map((participant, index) => {
                                    const isSelected = selectedParticipants.includes(
                                        participant.id
                                    );

                                    return (
                                        <div
                                            key={participant.id}
                                            className="split-participant-row"
                                        >
                                            <input
                                                type="checkbox"
                                                checked={isSelected}
                                                onChange={() => toggleParticipant(participant.id)}
                                                aria-label={`Include ${participant.name} in split`}
                                                disabled={participant.id === payerId}
                                            />

                                            <div
                                                className={`split-participant-avatar avatar-color-${index % 4}`}
                                            >
                                                {getInitials(participant.name)}
                                            </div>

                                            <span className="split-participant-name">
                                                {participant.name}
                                                {participant.id === payerId && (
                                                    <span className="payer-badge">Payer</span>
                                                )}
                                            </span>

                                            <input
                                                className="split-participant-amount"
                                                type="text"
                                                inputMode="decimal"
                                                value={
                                                    !isSelected
                                                        ? '—'
                                                        : splitMethod === 'equal'
                                                            ? `$${(equalShares[participant.id] / 100).toFixed(2)}`
                                                            : customAmounts[participant.id] ?? ''
                                                }
                                                placeholder="0.00"
                                                onChange={event =>
                                                    handleCustomAmountChange(
                                                        participant.id,
                                                        event.target.value
                                                    )
                                                }
                                                aria-label={`Amount owed by ${participant.name}`}
                                                disabled={!isSelected}
                                                readOnly={splitMethod === 'equal'}
                                            />
                                        </div>
                                    );
                                })}
                            </div>
                            <div
                                className={`split-total-bar ${isSplitValid ? 'valid' : 'invalid'
                                    }`}
                            >
                                {!isSplitValid && (
                                    <span className="split-total-message">
                                        {participantCount === 0
                                            ? 'Select at least one participant.'
                                            : remainingCents > 0
                                                ? `$${(remainingCents / 100).toFixed(2)} remaining`
                                                : remainingCents < 0
                                                    ? `$${(Math.abs(remainingCents) / 100).toFixed(2)} over total`
                                                    : 'Enter valid amounts.'}
                                    </span>
                                )}

                                <strong>
                                    Total: ${(allocatedCents / 100).toFixed(2)}
                                </strong>

                                {isSplitValid && (
                                    <span className="split-total-check">✓</span>
                                )}
                            </div>

                        </div>
                    </section>
                </div>
                <div className="split-page-actions">
                    <button
                        type="button"
                        className="split-back-button"
                        onClick={handleBack}
                        disabled={saving}
                    >
                        Back
                    </button>

                    <button
                        type="button"
                        className="split-save-button"
                        onClick={handleSaveExpense}
                        disabled={!isSplitValid || saving}
                    >
                        {receiptWarning ? 'Saved' : saving ? 'Saving...' : 'Save Expense'}
                    </button>
                </div>

                {saveMessage && (
                    <p className="split-save-message" role="status">
                        {saveMessage}
                    </p>
                )}

                {receiptWarning && (
                    <p className="split-save-message" role="status">
                        {receiptWarning}
                        {' '}
                        <a href="/history">Continue to History</a>
                    </p>
                )}
            </main>
        </div>
    );
}