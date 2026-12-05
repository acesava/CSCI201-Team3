import React, { useState, useRef, useEffect } from 'react'; import Sidebar from '../components/Sidebar';
import { downscaleReceipt, scanReceipt } from '../services/receipts';
import { YOU, addParticipant, getParticipants, isPreview } from '../services/expenses';

// The receipt travels to Split Expense separately from the draft: the page navigation is a full reload,
// so it must survive in sessionStorage, and a quota error must not lose the draft itself.
const RECEIPT_KEY = 'expenseDraftReceipt';
import ProfileAvatar from '../components/ProfileAvatar';

function AddExpense() {
    const [savedDraft] = useState(() => {
        try {
            return JSON.parse(
                sessionStorage.getItem('expenseDraft')
            );
        } catch {
            return null;
        }
    });
    const [entryMode, setEntryMode] = useState('scan');
    const [receiptFile, setReceiptFile] = useState(null);
    // Downscaled receipt from an earlier visit (Back from Split Expense reloads this page).
    const [storedReceipt, setStoredReceipt] = useState(
        () => sessionStorage.getItem(RECEIPT_KEY)
    );

    const scanInputRef = useRef(null);
    const uploadInputRef = useRef(null);
    const [receiptPreview, setReceiptPreview] = useState(null);

    const [expenseName, setExpenseName] =
        useState(savedDraft?.name ?? '');

    const [amount, setAmount] = useState(
        savedDraft
            ? (savedDraft.amountCents / 100).toFixed(2)
            : ''
    );

    const [date, setDate] = useState(
        savedDraft?.date ?? new Date().toLocaleDateString('en-CA')
    );

    const [category, setCategory] =
        useState(savedDraft?.category ?? '');
    const [participantEmail, setParticipantEmail] = useState('');

    const [expenseError, setExpenseError] = useState('');
    const [expenseSuccess, setExpenseSuccess] = useState('');

    const [participants, setParticipants] = useState(
        savedDraft?.participants ?? [{ id: YOU, name: 'You' }]
    );
    const [addingParticipant, setAddingParticipant] = useState(false);

    useEffect(() => {
        getParticipants()
            .then(latestParticipants => {
                setParticipants(latestParticipants);

                const validIds = new Set(
                    latestParticipants.map(participant => participant.id)
                );

                setSelectedParticipants(previous => {
                    const validSelections = previous.filter(
                        id => validIds.has(id)
                    );

                    return validSelections.length > 0
                        ? validSelections
                        : [YOU];
                });
            })
            .catch(error => setExpenseError(error.message));
    }, []);

    const [selectedParticipants, setSelectedParticipants] =
        useState(savedDraft?.participantIds ?? [YOU]);
    const [showParticipants, setShowParticipants] = useState(false);

    const [showAddParticipant, setShowAddParticipant] = useState(false);
    const [participantName, setParticipantName] = useState('');
    const [participantPhone, setParticipantPhone] = useState('');
    const [participantError, setParticipantError] = useState('');
    const [scanning, setScanning] = useState(false);
    const [scanError, setScanError] = useState('');
    const [scanSuccess, setScanSuccess] = useState('');

    const [payerId, setPayerId] = useState(
        savedDraft?.payerId ?? YOU
    );

    const scanRequestRef = useRef(0);

    useEffect(() => {
        if (!receiptFile) {
            setReceiptPreview(null);
            return;
        }

        const url = URL.createObjectURL(receiptFile);
        setReceiptPreview(url);

        return () => URL.revokeObjectURL(url);
    }, [receiptFile]);

    function handleRemoveReceipt() {
        scanRequestRef.current += 1;
        setReceiptFile(null);
        setStoredReceipt(null);
        sessionStorage.removeItem(RECEIPT_KEY);
        setScanning(false);
        setScanError('');
        setScanSuccess('');
    }

    async function handleReceiptChange(event) {
        const file = event.target.files?.[0];
        event.target.value = '';

        if (!file) return;

        const requestId = ++scanRequestRef.current;

        setReceiptFile(file);
        setStoredReceipt(null);
        setScanning(true);
        setScanError('');
        setScanSuccess('');

        try {
            const data = await scanReceipt(file);

            if (requestId !== scanRequestRef.current) return;

            if (data.merchant) {
                setExpenseName(data.merchant);
            }

            if (Number.isSafeInteger(data.totalCents) &&
                data.totalCents > 0) {
                setAmount((data.totalCents / 100).toFixed(2));
            }

            if (data.date) {
                setDate(data.date);
            }

            if (data.category) {
                setCategory(data.category);
            }

            setScanSuccess(
                'Receipt scanned! Please review the expense details.'
            );

        } catch (error) {
            if (requestId !== scanRequestRef.current) return;

            setScanError(error.message);

        } finally {
            if (requestId === scanRequestRef.current) {
                setScanning(false);
            }
        }
    }

    function handleEntryMode(mode) {
        setEntryMode(mode);

        if (mode === 'scan') {
            scanInputRef.current.click();
        } else if (mode === 'upload') {
            uploadInputRef.current.click();
        } else {
            handleRemoveReceipt();
        }
    }

    function toggleParticipant(id) {
        setSelectedParticipants(previous =>
            previous.includes(id)
                ? previous.filter(participantId => participantId !== id)
                : [...previous, id]
        );
    }

    function closeParticipantDialog() {
        setShowAddParticipant(false);
        setParticipantName('');
        setParticipantEmail('');
        setParticipantPhone('');
        setParticipantError('');
    }

    async function handleAddParticipant(event) {
        event.preventDefault();
        setParticipantError('');

        const name = participantName.trim();
        const email = participantEmail.trim().toLowerCase();
        const phone = participantPhone.trim();

        if (!name) {
            setParticipantError('Please enter a name.');
            return;
        }

        if (!email) {
            setParticipantError('Please enter an email address.');
            return;
        }

        if (participants.some(participant =>
            participant.email?.toLowerCase() === email
        )) {
            setParticipantError('This participant has already been added.');
            return;
        }

        if (addingParticipant) return;
        setAddingParticipant(true);

        let newParticipant;
        try {
            // The backend keeps name and phone only; email is used here for the duplicate check.
            newParticipant = { ...(await addParticipant({ name, phone })), email };
        } catch (error) {
            setParticipantError(error.message);
            return;
        } finally {
            setAddingParticipant(false);
        }

        setParticipants(previous => [
            ...previous,
            newParticipant
        ]);

        setSelectedParticipants(previous => [
            ...previous,
            newParticipant.id
        ]);

        closeParticipantDialog();
    }
    async function storeReceiptForSplit() {
        if (isPreview()) {
            sessionStorage.removeItem(RECEIPT_KEY);
            return true;
        }
        if (!receiptFile) {
            if (!storedReceipt) sessionStorage.removeItem(RECEIPT_KEY);
            return true;
        }
        try {
            sessionStorage.setItem(RECEIPT_KEY, await downscaleReceipt(receiptFile));
            return true;
        } catch {
            // Too large for sessionStorage or unreadable: save the expense without its photo.
            sessionStorage.removeItem(RECEIPT_KEY);
            return false;
        }
    }

    async function handleAddExpense(event) {
        event.preventDefault();

        setExpenseError('');
        setExpenseSuccess('');

        if (!expenseName.trim()) {
            setExpenseError('Please enter an expense name.');
            return;
        }

        if (!Number.isFinite(Number(amount)) || Number(amount) <= 0) {
            setExpenseError('Please enter a valid amount.');
            return;
        }

        if (!date) {
            setExpenseError('Please select a date.');
            return;
        }

        if (selectedParticipants.length === 0) {
            setExpenseError('Please select at least one participant.');
            return;
        }

        const expenseData = {
            name: expenseName.trim(),
            amountCents: Math.round(Number(amount) * 100),
            date: date,
            category: category,
            participantIds: selectedParticipants,
            participants: participants,
            payerId: payerId,
            entryMethod: receiptFile || storedReceipt ? 'receipt' : 'manual'
        };

        if (!selectedParticipants.includes(payerId)) {
            setExpenseError('Please select a valid payer.');
            return;
        }

        if (!await storeReceiptForSplit()) {
            expenseData.receiptNotKept = true;
        }

        sessionStorage.setItem(
            'expenseDraft',
            JSON.stringify(expenseData)
        );

        window.location.href = '/split-expense';
    }

    function handleCancelExpense() {
        handleRemoveReceipt();

        setExpenseName('');
        setAmount('');
        setDate(new Date().toLocaleDateString('en-CA'));
        setCategory('');
        setSelectedParticipants([YOU]);
        setEntryMode('scan');
        setShowParticipants(false);
        setExpenseError('');
        setExpenseSuccess('');
        sessionStorage.removeItem('expenseDraft');
        setPayerId(1);
    }

    useEffect(() => {
        if (!selectedParticipants.includes(payerId)) {
            setPayerId(
                selectedParticipants.includes(1)
                    ? 1
                    : selectedParticipants[0] ?? ''
            );
        }
    }, [selectedParticipants, payerId]);

    return (
        <div className="expense-page">
            <Sidebar />

            <main className="expense-content">
                <div className="expense-header">
                    <div>
                        <h1>Add Expense</h1>
                        <p>
                            Record a new expense by scanning a receipt,
                            uploading one, or entering the details manually.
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
                <div className="expense-entry-options">
                    <button
                        type="button"
                        className={`expense-entry-button ${entryMode === 'scan' ? 'active' : ''}`}
                        onClick={() => handleEntryMode('scan')}
                        aria-pressed={entryMode === 'scan'}
                    >
                        <svg viewBox="0 0 24 24" fill="none"
                            stroke="currentColor" strokeWidth="1.8"
                            strokeLinecap="round" strokeLinejoin="round"
                            aria-hidden="true">
                            <path d="M3 7h4l2-3h6l2 3h4v13H3z" />
                            <circle cx="12" cy="13" r="4" />
                        </svg>

                        Scan Receipt
                    </button>

                    <button
                        type="button"
                        className={`expense-entry-button ${entryMode === 'upload' ? 'active' : ''}`}
                        onClick={() => handleEntryMode('upload')}
                        aria-pressed={entryMode === 'upload'}
                    >
                        <svg viewBox="0 0 24 24" fill="none"
                            stroke="currentColor" strokeWidth="1.8"
                            strokeLinecap="round" strokeLinejoin="round"
                            aria-hidden="true">
                            <path d="M7 17H5a4 4 0 0 1-1-8 8 8 0 0 1 15-1 5 5 0 0 1 0 9h-2" />
                            <path d="M12 21V10m-4 4 4-4 4 4" />
                        </svg>

                        Upload Receipt
                    </button>

                    <button
                        type="button"
                        className={`expense-entry-button ${entryMode === 'manual' ? 'active' : ''}`}
                        onClick={() => handleEntryMode('manual')}
                        aria-pressed={entryMode === 'manual'}
                    >
                        <svg viewBox="0 0 24 24" fill="none"
                            stroke="currentColor" strokeWidth="1.8"
                            strokeLinecap="round" strokeLinejoin="round"
                            aria-hidden="true">
                            <path d="m4 16-1 5 5-1L21 7l-4-4z" />
                            <path d="m14 6 4 4M12 21h9" />
                        </svg>

                        Enter Manually
                    </button>
                </div>

                <input
                    ref={scanInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handleReceiptChange}
                    hidden
                />

                <input
                    ref={uploadInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleReceiptChange}
                    hidden
                />
                <form
                    className="expense-details-card"
                    onSubmit={handleAddExpense}
                >
                    <div className="receipt-preview-panel">
                        {receiptPreview || storedReceipt ? (
                            <>
                                <img
                                    src={receiptPreview || storedReceipt}
                                    alt="Selected receipt"
                                    className="receipt-preview-image"
                                />

                                <p className="receipt-file-name">
                                    {receiptFile?.name ?? 'Saved receipt'}
                                </p>

                                <button
                                    type="button"
                                    className="remove-receipt-button"
                                    onClick={handleRemoveReceipt}
                                >
                                    Remove Receipt
                                </button>
                            </>
                        ) : (
                            <div className="receipt-empty-state">
                                <svg
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="1.4"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    aria-hidden="true"
                                >
                                    <path d="M4 3l2 1 2-1 2 1 2-1 2 1 2-1 2 1 2-1v18l-2-1-2 1-2-1-2 1-2-1-2 1-2-1-2 1z" />
                                    <path d="M8 8h8M8 12h8M8 16h5" />
                                </svg>

                                <h3>No receipt yet</h3>

                                <p>
                                    {entryMode === 'manual'
                                        ? 'Enter your expense details manually.'
                                        : 'Scan or upload a receipt to auto-fill the details.'}
                                </p>
                            </div>
                        )}

                        {scanning && (
                            <p className="scan-loading" role="status">
                                <span className="scan-spinner"></span>
                                Scanning receipt...
                            </p>
                        )}

                        {scanError && (
                            <p className="scan-error" role="alert">
                                {scanError} You can enter the details manually.
                            </p>
                        )}

                        {scanSuccess && (
                            <p className="scan-success" role="status">
                                {scanSuccess}
                            </p>
                        )}
                    </div>

                    <div className="expense-form-fields">

                        {/* Expense Name */}
                        <div className="expense-field">
                            <label htmlFor="expenseName">
                                Expense Name <span className="required-mark">*</span>
                            </label>

                            <input
                                id="expenseName"
                                type="text"
                                placeholder="e.g., Dinner, Groceries"
                                value={expenseName}
                                onChange={e => setExpenseName(e.target.value)}
                                required
                            />
                        </div>

                        {/* Amount and Date */}
                        <div className="expense-field-row">

                            <div className="expense-field">
                                <label htmlFor="amount">
                                    Amount <span className="required-mark">*</span>
                                </label>

                                <div className="expense-amount-input">
                                    <span>$</span>

                                    <input
                                        id="amount"
                                        type="number"
                                        placeholder="0.00"
                                        min="0.01"
                                        step="0.01"
                                        value={amount}
                                        onChange={e => setAmount(e.target.value)}
                                        required
                                    />
                                </div>
                            </div>

                            <div className="expense-field">
                                <label htmlFor="date">
                                    Date <span className="required-mark">*</span>
                                </label>

                                <input
                                    id="date"
                                    type="date"
                                    value={date}
                                    onChange={e => setDate(e.target.value)}
                                    required
                                />
                            </div>

                        </div>

                        {/* Category */}
                        <div className="expense-field">
                            <label htmlFor="category">Category</label>

                            <select
                                id="category"
                                value={category}
                                onChange={e => setCategory(e.target.value)}
                            >
                                <option value="">Select a category</option>
                                <option value="Dining">Dining</option>
                                <option value="Groceries">Groceries</option>
                                <option value="Transportation">Transportation</option>
                                <option value="Entertainment">Entertainment</option>
                                <option value="Shopping">Shopping</option>
                                <option value="Housing">Housing</option>
                                <option value="Utilities">Utilities</option>
                                <option value="Travel">Travel</option>
                                <option value="Other">Other</option>
                            </select>
                        </div>

                        <div className="expense-field">
                            <label id="participants-label">
                                Split With <span className="required-mark">*</span>
                            </label>

                            <div className="participant-select">

                                <button
                                    type="button"
                                    className="participant-select-button"
                                    onClick={() => setShowParticipants(!showParticipants)}
                                    aria-expanded={showParticipants}
                                    aria-labelledby="participants-label participants-selection"
                                >
                                    <span id="participants-selection">
                                        {selectedParticipants.length > 0
                                            ? `${selectedParticipants.length} participant(s) selected`
                                            : 'Select participants'}
                                    </span>

                                    <span>{showParticipants ? '⌃' : '⌄'}</span>
                                </button>

                                {showParticipants && (
                                    <div className="participant-dropdown">

                                        {participants.map(participant => (
                                            <label
                                                key={participant.id}
                                                className="participant-option"
                                            >
                                                <input
                                                    type="checkbox"
                                                    checked={selectedParticipants.includes(participant.id)}
                                                    onChange={() => toggleParticipant(participant.id)}
                                                />

                                                <span>{participant.name}</span>
                                            </label>
                                        ))}

                                    </div>
                                )}

                            </div>

                            <div className="selected-participants">
                                {participants
                                    .filter(participant =>
                                        selectedParticipants.includes(participant.id)
                                    )
                                    .map(participant => (
                                        <div
                                            key={participant.id}
                                            className="participant-chip"
                                        >
                                            <span>{participant.name}</span>

                                            <button
                                                type="button"
                                                onClick={() => toggleParticipant(participant.id)}
                                                aria-label={`Remove ${participant.name}`}
                                            >
                                                ×
                                            </button>
                                        </div>
                                    ))}
                            </div>

                            <button
                                type="button"
                                className="add-participant-button"
                                onClick={() => {
                                    setShowParticipants(false);
                                    setShowAddParticipant(true);
                                }}
                            >
                                + Add New Participant
                            </button>

                        </div>
                        <div className="expense-field">
                            <label htmlFor="payer">Paid By</label>

                            <select
                                id="payer"
                                value={String(payerId)}
                                disabled={selectedParticipants.length === 0}
                                onChange={event => {
                                    const payer = participants.find(
                                        person => String(person.id) === event.target.value
                                    );

                                    if (payer) {
                                        setPayerId(payer.id);
                                    }
                                }}
                            >
                                {selectedParticipants.length === 0 && (
                                    <option value="">Select participants first</option>
                                )}

                                {participants
                                    .filter(participant =>
                                        selectedParticipants.includes(participant.id)
                                    )
                                    .map(participant => (
                                        <option
                                            key={participant.id}
                                            value={String(participant.id)}
                                        >
                                            {participant.id === YOU
                                                ? 'You'
                                                : participant.name}
                                        </option>
                                    ))}
                            </select>

                            <p className="expense-field-helper">
                                Select the participant who originally paid for this expense.
                            </p>
                        </div>

                        {expenseError && (
                            <p className="expense-error" role="alert">
                                {expenseError}
                            </p>
                        )}

                        {expenseSuccess && (
                            <p className="expense-success" role="status">
                                {expenseSuccess}
                            </p>
                        )}

                        <div className="expense-form-actions">
                            <button
                                type="button"
                                className="cancel-expense-button"
                                onClick={handleCancelExpense}
                            >
                                Cancel
                            </button>

                            <button
                                type="submit"
                                className="save-expense-button"
                                disabled={scanning}
                            >
                                Continue to Split
                            </button>
                        </div>

                    </div>

                </form>
                {showAddParticipant && (
                    <div className="profile-dialog-overlay">
                        <div
                            className="profile-dialog"
                            role="dialog"
                            aria-modal="true"
                            aria-labelledby="add-participant-title"
                        >
                            <h2 id="add-participant-title">
                                Add New Participant
                            </h2>

                            <p>
                                Add someone to split expenses with.
                            </p>

                            <form onSubmit={handleAddParticipant}>
                                <div className="participant-dialog-fields">

                                    <div className="expense-field">
                                        <label htmlFor="participantName">
                                            Full Name <span className="required-mark">*</span>
                                        </label>

                                        <input
                                            id="participantName"
                                            type="text"
                                            placeholder="Enter full name"
                                            value={participantName}
                                            onChange={e => setParticipantName(e.target.value)}
                                            autoFocus
                                            required
                                        />
                                    </div>
                                    <div className="expense-field">
                                        <label htmlFor="participantEmail">
                                            Email Address <span className="required-mark">*</span>
                                        </label>

                                        <input
                                            id="participantEmail"
                                            type="email"
                                            placeholder="Enter registered email address"
                                            value={participantEmail}
                                            onChange={e => setParticipantEmail(e.target.value)}
                                            required
                                        />

                                        <small className="participant-helper-text">
                                            Enter the email associated with their Split Together account.
                                        </small>
                                    </div>

                                    <div className="expense-field">
                                        <label htmlFor="participantPhone">
                                            Phone Number (Optional)
                                        </label>

                                        <input
                                            id="participantPhone"
                                            type="tel"
                                            placeholder="Enter phone number"
                                            value={participantPhone}
                                            onChange={e => setParticipantPhone(e.target.value)}
                                        />
                                    </div>

                                </div>

                                {participantError && (
                                    <p className="participant-error" role="alert">
                                        {participantError}
                                    </p>
                                )}

                                <div className="dialog-actions">
                                    <button
                                        type="button"
                                        className="cancel-dialog-button"
                                        onClick={closeParticipantDialog}
                                    >
                                        Cancel
                                    </button>

                                    <button
                                        type="submit"
                                        className="confirm-add-participant"
                                    >
                                        Add Participant
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                )}
            </main>
        </div>
    );
}

export default AddExpense;