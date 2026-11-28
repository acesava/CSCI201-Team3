import React, { useState } from 'react';
import Sidebar from '../components/Sidebar';

function Profile() {
    const [displayName, setDisplayName] = useState('Jane Doe');
    const [email] = useState('jane@example.com');
    const [isEditingName, setIsEditingName] = useState(false);
    const [editedName, setEditedName] = useState(displayName);
    const [expenseNotifications, setExpenseNotifications] = useState(true);
    const [monthlySummary, setMonthlySummary] = useState(true);
    const [currency, setCurrency] = useState('USD');
    const [showDeleteDialog, setShowDeleteDialog] = useState(false);
    const [showLogoutDialog, setShowLogoutDialog] = useState(false);
    const [showPasswordDialog, setShowPasswordDialog] = useState(false);
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [passwordError, setPasswordError] = useState('');

    const initials = displayName
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map(name => name.charAt(0).toUpperCase())
        .join('');

    function handleSaveName() {
        if (!editedName.trim()) {
            return;
        }

        setDisplayName(editedName.trim());
        setIsEditingName(false);
    }

    function handleChangePassword(e) {
        e.preventDefault();
        setPasswordError('');

        if (!currentPassword) {
            setPasswordError('Please enter your current password.');
            return;
        }

        if (newPassword.length < 8 || newPassword.length > 128) {
            setPasswordError('Password must be 8–128 characters.');
            return;
        }

        if (newPassword === currentPassword) {
            setPasswordError('New password must be different.');
            return;
        }

        if (newPassword !== confirmPassword) {
            setPasswordError('Passwords do not match.');
            return;
        }

        setPasswordError('Validation passed. Backend integration pending.');
    }

    function closePasswordDialog() {
        setShowPasswordDialog(false);
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setPasswordError('');
    }

    return (
        <div className="profile-page">
        <Sidebar />

        <main className="profile-content">

            {/* Page Header */}
            <div className="profile-header">
            <div>
                <h1>Profile</h1>
                <p>Manage your account and preferences.</p>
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

                <div className="profile-avatar-small">
                {initials}
                </div>
            </div>
            </div>

            {/* Profile Card */}
            <section className="profile-card">
            <div className="profile-avatar">
                {initials}
            </div>

            <div className="profile-user-info">
                <h2>{displayName}</h2>
                <p>{email}</p>
            </div>

            <button
                type="button"
                className="profile-picture-button"
                disabled
            >
                Change Profile Picture
            </button>
            </section>
            <div className="profile-settings-grid">
                <section className="settings-card">
                    <h2>Account Information</h2>

                    <div className="settings-field">
                    <label htmlFor="profile-name">Full Name</label>

                    <div className="settings-input-row">
                        <input
                        id="profile-name"
                        type="text"
                        value={isEditingName ? editedName : displayName}
                        onChange={(e) => setEditedName(e.target.value)}
                        readOnly={!isEditingName}
                        />

                        <button
                        type="button"
                        className="settings-edit-button"
                        onClick={() => {
                            if (isEditingName) {
                            handleSaveName();
                            } else {
                            setEditedName(displayName);
                            setIsEditingName(true);
                            }
                        }}
                        >
                        {isEditingName ? 'Save' : 'Edit'}
                        </button>

                        {isEditingName && (
                        <button
                            type="button"
                            className="settings-edit-button"
                            onClick={() => setIsEditingName(false)}
                        >
                            Cancel
                        </button>
                        )}
                    </div>
                    </div>

                    <div className="settings-field">
                    <label htmlFor="profile-email">Email</label>
                    <input
                        id="profile-email"
                        type="email"
                        value={email}
                        readOnly
                    />
                    </div>

                    <div className="settings-field">
                    <label>Password</label>

                    <button
                        type="button"
                        className="settings-password-button"
                        onClick={() => setShowPasswordDialog(true)}
                    >
                        <span>••••••••</span>
                        <span>›</span>
                    </button>
                    </div>
                </section>
                <section className="settings-card">
                    <h2>Preferences</h2>

                    <div className="preference-row">
                        <label htmlFor="expense-notifications">
                        Expense Notifications
                        </label>

                        <input
                        id="expense-notifications"
                        className="preference-toggle"
                        type="checkbox"
                        role="switch"
                        checked={expenseNotifications}
                        onChange={(e) => setExpenseNotifications(e.target.checked)}
                        />
                    </div>

                    <div className="preference-row">
                        <label htmlFor="monthly-summary">
                        Monthly Summary Email
                        </label>

                        <input
                        id="monthly-summary"
                        className="preference-toggle"
                        type="checkbox"
                        role="switch"
                        checked={monthlySummary}
                        onChange={(e) => setMonthlySummary(e.target.checked)}
                        />
                    </div>

                    <div className="settings-field currency-field">
                        <label htmlFor="default-currency">
                        Default Currency
                        </label>

                        <select
                        id="default-currency"
                        value={currency}
                        onChange={(e) => setCurrency(e.target.value)}
                        >
                        <option value="USD">USD ($)</option>
                        <option value="EUR">EUR (€)</option>
                        <option value="GBP">GBP (£)</option>
                        <option value="CAD">CAD ($)</option>
                        </select>
                    </div>
                    </section>
            </div>
            {/* Account Management */}
            <section className="settings-card account-management">
            <h2>Account Management</h2>

            <button
                type="button"
                className="delete-account-button"
                onClick={() => setShowDeleteDialog(true)}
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
                <path d="M3 6h18M9 6V3h6v3" />
                <path d="M5 6l1 15h12l1-15" />
                <path d="M10 10v7M14 10v7" />
                </svg>

                <span className="delete-account-text">
                <span>Delete Account</span>
                <small>Permanently remove your account and data.</small>
                </span>

                <span className="delete-chevron">›</span>
            </button>
            </section>

            {/* Log Out Button */}
            <button
                type="button"
                className="profile-logout-button"
                onClick={() => setShowLogoutDialog(true)}
                >
                Log Out
            </button>

            {/* Delete Account Dialog */}
            {showDeleteDialog && (
            <div className="profile-dialog-overlay">
                <section
                className="profile-dialog"
                role="dialog"
                aria-modal="true"
                aria-labelledby="delete-dialog-title"
                >
                <h2 id="delete-dialog-title">Delete Account?</h2>

                <p>
                    Deleting your account will permanently remove
                    your account information and expense history.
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
                    className="confirm-delete-button"
                    disabled
                    >
                    Delete Account
                    </button>
                </div>
                </section>
            </div>
            )}

            {/* Log Out Dialog */}
            {showLogoutDialog && (
            <div className="profile-dialog-overlay">
                <section
                className="profile-dialog"
                role="dialog"
                aria-modal="true"
                aria-labelledby="logout-dialog-title"
                >
                <h2 id="logout-dialog-title">Log Out?</h2>

                <p>Are you sure you want to log out?</p>

                <div className="dialog-actions">
                    <button
                    type="button"
                    onClick={() => setShowLogoutDialog(false)}
                    >
                    Cancel
                    </button>

                    <button
                    type="button"
                    className="confirm-logout-button"
                    disabled
                    >
                    Log Out
                    </button>
                </div>
                </section>
            </div>
            )}
            {showPasswordDialog && (
                <div className="profile-dialog-overlay">
                    <section
                    className="profile-dialog"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="password-dialog-title"
                    >
                    <h2 id="password-dialog-title">Change Password</h2>
                    <p>Update your password to keep your account secure.</p>

                    <form onSubmit={handleChangePassword}>
                        <div className="settings-field">
                        <label htmlFor="current-password">
                            Current Password
                        </label>
                        <input
                            id="current-password"
                            type="password"
                            autoComplete="current-password"
                            value={currentPassword}
                            onChange={(e) => setCurrentPassword(e.target.value)}
                            required
                        />
                        </div>

                        <div className="settings-field">
                        <label htmlFor="new-password">
                            New Password
                        </label>
                        <input
                            id="new-password"
                            type="password"
                            autoComplete="new-password"
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            required
                        />
                        </div>

                        <div className="settings-field">
                        <label htmlFor="confirm-new-password">
                            Confirm New Password
                        </label>
                        <input
                            id="confirm-new-password"
                            type="password"
                            autoComplete="new-password"
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            required
                        />
                        </div>

                        {passwordError && (
                        <p className="password-message" role="status">
                            {passwordError}
                        </p>
                        )}

                        <div className="dialog-actions">
                        <button
                            type="button"
                            onClick={closePasswordDialog}
                        >
                            Cancel
                        </button>

                        <button
                            type="submit"
                            className="confirm-password-button"
                        >
                            Update Password
                        </button>
                        </div>
                    </form>
                    </section>
                </div>
                )}
        </main>
        </div>
    );
}

export default Profile;