import React, { useState } from 'react';
import splitIllustration from '../assets/split-illustration.png';
import { register } from '../services/auth';

function Signup() {
    const [displayName, setDisplayName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [message, setMessage] = useState('');
    const [loading, setLoading] = useState(false);

    async function handleSubmit(event) {
        event.preventDefault();

        if (loading) return;

        setMessage('');

        if (!displayName.trim()) {
            setMessage('Please enter your name.');
            return;
        }

        if (password.length < 8 || password.length > 128) {
            setMessage('Password must be between 8 and 128 characters.');
            return;
        }

        if (password !== confirmPassword) {
            setMessage('Passwords do not match.');
            return;
        }

        setLoading(true);

        try {
            await register(displayName.trim(), email, password);
            window.location.replace('/home');
        } catch (error) {
            setMessage(error.message);
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="login-page signup-page">
            <div className="login-branding">
                <svg
                    className="login-wave"
                    viewBox="0 0 100 800"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                >
                    <path
                        d="M100 0 H55 C5 130 95 250 55 400 C15 550 95 670 55 800 H100 Z"
                        fill="#fffef8"
                    />
                </svg>

                <h2>Split Together</h2>
                <p>Track, split, and settle expenses with friends.</p>

                <img
                    src={splitIllustration}
                    alt="Friends splitting expenses"
                    className="login-illustration"
                />
            </div>

            <div className="login-content">
                <div className="login-form-container">
                    <h1>Welcome to Split Together</h1>
                    <p className="login-subtitle">
                        Create an account to make sharing expenses effortless!
                    </p>

                    <form onSubmit={handleSubmit} className="login-form">

                        {/* Full Name */}
                        <div className="form-field">
                            <label htmlFor="displayName">Full Name</label>

                            <div className="input-wrapper">
                                <svg
                                    className="input-icon"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="1.8"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    aria-hidden="true"
                                >
                                    <circle cx="12" cy="8" r="4" />
                                    <path d="M4 21v-2a8 8 0 0 1 16 0v2" />
                                </svg>

                                <input
                                    id="displayName"
                                    type="text"
                                    placeholder="Enter your full name"
                                    autoComplete="name"
                                    value={displayName}
                                    required
                                    onChange={(event) =>
                                        setDisplayName(event.target.value)
                                    }
                                />
                            </div>
                        </div>

                        {/* Email */}
                        <div className="form-field">
                            <label htmlFor="email">Email</label>

                            <div className="input-wrapper">
                                <svg
                                    className="input-icon"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="1.8"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    aria-hidden="true"
                                >
                                    <rect x="3" y="5" width="18" height="14" rx="2" />
                                    <path d="m3 7 9 6 9-6" />
                                </svg>

                                <input
                                    id="email"
                                    type="email"
                                    placeholder="Enter your email"
                                    autoComplete="email"
                                    value={email}
                                    required
                                    onChange={(event) =>
                                        setEmail(event.target.value)
                                    }
                                />
                            </div>
                        </div>

                        {/* Password */}
                        <div className="form-field">
                            <label htmlFor="password">Password</label>

                            <div className="input-wrapper">
                                <svg
                                    className="input-icon"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="1.8"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    aria-hidden="true"
                                >
                                    <rect x="5" y="10" width="14" height="11" rx="2" />
                                    <path d="M8 10V7a4 4 0 0 1 8 0v3" />
                                </svg>

                                <input
                                    id="password"
                                    type={showPassword ? 'text' : 'password'}
                                    placeholder="Create a password"
                                    autoComplete="new-password"
                                    value={password}
                                    minLength={8}
                                    maxLength={128}
                                    required
                                    onChange={(event) =>
                                        setPassword(event.target.value)
                                    }
                                />

                                <button
                                    type="button"
                                    className="password-toggle"
                                    onClick={() => setShowPassword(prev => !prev)}
                                    aria-label={showPassword ? 'Hide passwords' : 'Show passwords'}
                                    aria-pressed={showPassword}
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
                                        <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
                                        <circle cx="12" cy="12" r="3" />
                                        {showPassword && <path d="M3 3l18 18" />}
                                    </svg>
                                </button>
                            </div>

                            <p className="password-hint">
                                Must be at least 8 characters.
                            </p>
                        </div>

                        {/* Confirm Password */}
                        <div className="form-field">
                            <label htmlFor="confirmPassword">
                                Confirm Password
                            </label>

                            <div className="input-wrapper">
                                <svg
                                    className="input-icon"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="1.8"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    aria-hidden="true"
                                >
                                    <rect x="5" y="10" width="14" height="11" rx="2" />
                                    <path d="M8 10V7a4 4 0 0 1 8 0v3" />
                                </svg>

                                <input
                                    id="confirmPassword"
                                    type={showPassword ? 'text' : 'password'}
                                    placeholder="Confirm your password"
                                    autoComplete="new-password"
                                    value={confirmPassword}
                                    required
                                    onChange={(event) =>
                                        setConfirmPassword(event.target.value)
                                    }
                                />
                            </div>
                        </div>

                        <button
                            type="submit"
                            className="login-button"
                            disabled={loading}
                        >
                            {loading ? 'Creating account...' : 'Sign Up'}
                        </button>
                    </form>

                    <div className="signup-divider" aria-hidden="true"></div>

                    <p className="signup-prompt">
                        Already have an account?{' '}
                        <a href="/login" className="signup-link">
                            Login!
                        </a>
                    </p>

                    <div className="guest-section">
                        <div className="guest-divider">
                            <span>or</span>
                        </div>

                        <a href="/home" className="guest-button">
                            Continue as Guest
                        </a>

                        <p className="guest-description">
                            Preview the app with sample data. Nothing you do as a guest is saved.
                        </p>
                    </div>

                    {message && (
                        <p className="login-message" role="status">
                            {message}
                        </p>
                    )}
                </div>
            </div>
        </div>
    );
}

export default Signup;
