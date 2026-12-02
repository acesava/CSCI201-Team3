import React, { useState } from 'react';
import Sidebar from '../components/Sidebar';
import {
    getExpenses,
    settleBalance
} from '../services/mockExpenses';
import { calculateBalances } from '../services/balances';


function BalanceRow({ person, type, formatCurrency, onSettle }) {
    const isOwe = type === 'owe';

    return (
        <div className="balance-person-row">
            <div className="balance-person-avatar">
                {person.initials}
            </div>

            <div className="balance-person-info">
                <h3>{person.name}</h3>
                <p>
                    {person.expenses.length}{' '}
                    {person.expenses.length === 1 ? 'expense' : 'expenses'}
                </p>
            </div>

            <div className="balance-person-actions">
                <strong
                    className={isOwe ? 'balance-amount-owe' : 'balance-amount-owed'}
                >
                    {formatCurrency(person.amountCents)}
                </strong>

                <button
                    type="button"
                    className="balance-settle-button"
                    onClick={() => onSettle(person, type)}
                >
                    {isOwe ? 'Settle Up' : 'Mark as Paid'}
                </button>
            </div>
        </div>
    );
}

export default function Balances() {

    const [expenses, setExpenses] = useState(
        () => getExpenses()
    );

    const [selectedSettlement, setSelectedSettlement] = useState(null);
    const [settlementError, setSettlementError] = useState('');

    function formatCurrency(cents) {
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: 'USD'
        }).format(cents / 100);
    }

    function handleConfirmSettlement() {
        if (!selectedSettlement) return;

        try {
            const updatedExpenses = settleBalance(
                selectedSettlement.person,
                selectedSettlement.type
            );

            setExpenses(updatedExpenses);
            closeSettlement();
        } catch (error) {
            setSettlementError(
                'Unable to record payment. Please try again.'
            );
        }
    }


    const {
        youOwe,
        youreOwed,
        totalYouOwe,
        totalYouAreOwed
    } = calculateBalances(expenses);

    const settlementMap = new Map();

    expenses.forEach(expense => {
        const payerId = expense.payerId ?? 1;

        const payer = expense.participants.find(
            participant => participant.id === payerId
        );

        expense.participants.forEach(participant => {
            if (
                !participant.isPaid ||
                !participant.paidAt ||
                participant.amountCents <= 0
            ) {
                return;
            }

            let person;
            let type;

            if (payerId === 1 && !participant.isYou) {
                person = participant;
                type = 'received';
            } else if (payerId !== 1 && participant.isYou && payer) {
                person = payer;
                type = 'sent';
            } else {
                return;
            }

            const key = JSON.stringify([
                person.id,
                person.name,
                type,
                participant.paidAt
            ]);

            if (!settlementMap.has(key)) {
                settlementMap.set(key, {
                    id: key,
                    name: person.name,
                    initials: person.initials,
                    type: type,
                    amountCents: 0,
                    date: participant.paidAt,
                    expenseCount: 0
                });
            }

            const settlement = settlementMap.get(key);

            settlement.amountCents += participant.amountCents;
            settlement.expenseCount += 1;
        });
    });

    const recentSettlements = Array.from(settlementMap.values())
        .sort((a, b) => new Date(b.date) - new Date(a.date))
        .slice(0, 5);

    function formatSettlementDate(date) {
        return new Date(date).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric'
        });
    }
    function openSettlement(person, type) {
        setSettlementError('');
        setSelectedSettlement({ person, type });
    }

    function closeSettlement() {
        setSelectedSettlement(null);
        setSettlementError('');
    }

    return (
        <div className="balances-page">
            <Sidebar />

            <main className="balances-content">
                <div className="balances-header">
                    <div>
                        <h1>Balances</h1>
                        <p>
                            See what you owe, what you're owed,
                            and settle up with friends.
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

                        <a
                            href="/profile"
                            className="profile-avatar-small home-avatar-link"
                        >
                            JD
                        </a>
                    </div>
                </div>

                <div className="balances-summary">
                    <section className="balance-summary-card balance-owe-card">
                        <div className="balance-summary-icon owe-icon">
                            <svg
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.8"
                            >
                                <rect x="3" y="5" width="18" height="15" rx="3" />
                                <path d="M3 9h18" />
                                <circle cx="17" cy="14" r="1.5" />
                            </svg>
                        </div>

                        <div>
                            <h2>Total You Owe</h2>
                            <strong>{formatCurrency(totalYouOwe)}</strong>
                        </div>
                    </section>

                    <section className="balance-summary-card balance-owed-card">
                        <div className="balance-summary-icon owed-icon">
                            <svg
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.8"
                                strokeLinecap="round"
                            >
                                <circle cx="12" cy="7" r="3" />
                                <path d="M6 21v-3a6 6 0 0 1 12 0v3" />
                                <path d="M4 10a2.5 2.5 0 1 0 0-5" />
                                <path d="M20 10a2.5 2.5 0 1 1 0-5" />
                                <path d="M2 19v-3a4 4 0 0 1 3-4" />
                                <path d="M22 19v-3a4 4 0 0 0-3-4" />
                            </svg>
                        </div>

                        <div>
                            <h2>Total You Are Owed</h2>
                            <strong>{formatCurrency(totalYouAreOwed)}</strong>
                        </div>
                    </section>
                </div>

                <div className="balances-grid">
                    <section className="outstanding-balances-card">
                        <h2>You Owe</h2>

                        {youOwe.length === 0 ? (
                            <div className="balance-empty-state">
                                <div className="balance-empty-icon">✓</div>
                                <h3>You're all caught up!</h3>
                                <p>You don't owe anyone right now.</p>
                            </div>
                        ) : (
                            <div className="balance-person-list">
                                {youOwe.map(person => (
                                    <BalanceRow
                                        key={person.id}
                                        person={person}
                                        onSettle={openSettlement}
                                        type="owe"
                                        formatCurrency={formatCurrency}
                                    />
                                ))}
                            </div>
                        )}
                    </section>

                    <section className="outstanding-balances-card">
                        <h2>You're Owed</h2>

                        {youreOwed.length === 0 ? (
                            <div className="balance-empty-state">
                                <div className="balance-empty-icon">✓</div>
                                <h3>All settled!</h3>
                                <p>No one owes you money right now.</p>
                            </div>
                        ) : (
                            <div className="balance-person-list">
                                {youreOwed.map(person => (
                                    <BalanceRow
                                        key={person.id}
                                        person={person}
                                        onSettle={openSettlement}
                                        type="owed"
                                        formatCurrency={formatCurrency}
                                    />
                                ))}
                            </div>
                        )}
                    </section>
                </div>

                <section className="recent-settlements-card">
                    <h2>Recent Settlements</h2>

                    {recentSettlements.length === 0 ? (
                        <div className="balance-empty-state">
                            <div className="balance-empty-icon">
                                <svg
                                    viewBox="0 0 24 24"
                                    width="24"
                                    height="24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="1.8"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                >
                                    <circle cx="12" cy="12" r="9" />
                                    <path d="M12 7v5l3 2" />
                                </svg>
                            </div>

                            <h3>No recent settlements</h3>
                            <p>Your recorded payments will appear here.</p>
                        </div>
                    ) : (
                        <div className="settlement-list">
                            {recentSettlements.map(settlement => (
                                <div
                                    className="settlement-history-row"
                                    key={settlement.id}
                                >
                                    <div className="balance-person-avatar">
                                        {settlement.initials}
                                    </div>

                                    <div className="settlement-history-info">
                                        <h3>
                                            {settlement.type === 'received'
                                                ? `${settlement.name} paid you`
                                                : `You paid ${settlement.name}`}
                                        </h3>

                                        <p>
                                            {formatSettlementDate(settlement.date)}
                                            {' · '}
                                            {settlement.expenseCount}{' '}
                                            {settlement.expenseCount === 1
                                                ? 'expense'
                                                : 'expenses'}
                                        </p>
                                    </div>

                                    <strong
                                        className={
                                            settlement.type === 'received'
                                                ? 'settlement-received'
                                                : 'settlement-sent'
                                        }
                                    >
                                        {settlement.type === 'received' ? '+' : '-'}
                                        {formatCurrency(settlement.amountCents)}
                                    </strong>
                                </div>
                            ))}
                        </div>
                    )}
                </section>
                {selectedSettlement && (
                    <div className="profile-dialog-overlay">
                        <div
                            className="profile-dialog settlement-dialog"
                            role="dialog"
                            aria-modal="true"
                            aria-labelledby="settlement-title"
                        >
                            <h2 id="settlement-title">
                                {selectedSettlement.type === 'owe'
                                    ? 'Settle Up'
                                    : 'Mark as Paid'}
                            </h2>

                            <p>
                                {selectedSettlement.type === 'owe'
                                    ? `Confirm that you have paid ${selectedSettlement.person.name}.`
                                    : `Confirm that ${selectedSettlement.person.name} has paid you.`}
                            </p>

                            <div className="settlement-amount-box">
                                <span>Total Settlement Amount</span>

                                <strong>
                                    {formatCurrency(
                                        selectedSettlement.person.amountCents
                                    )}
                                </strong>

                                <span>
                                    Across {selectedSettlement.person.expenses.length}{' '}
                                    {selectedSettlement.person.expenses.length === 1
                                        ? 'expense'
                                        : 'expenses'}
                                </span>
                            </div>

                            <p className="settlement-disclaimer">
                                This only records a payment. No money will be
                                transferred through Split Together.
                            </p>

                            {settlementError && (
                                <p className="settlement-error" role="alert">
                                    {settlementError}
                                </p>
                            )}

                            <div className="dialog-actions">
                                <button
                                    type="button"
                                    className="settlement-cancel-button"
                                    onClick={closeSettlement}
                                >
                                    Cancel
                                </button>

                                <button
                                    type="button"
                                    className="settlement-confirm-button"
                                    onClick={handleConfirmSettlement}
                                >
                                    Confirm Payment
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </main>
        </div>
    );
}