import React from 'react';

/** Shown on every app page when nobody is logged in, because guests only see sample data. */
function GuestPreviewBar() {
  return (
    <div className="guest-preview-bar" role="region" aria-label="Guest preview">
      <p>
        <strong>Guest preview</strong> · You're looking at sample data that shows how Split Together works.
        Nothing you add or change here is saved.
      </p>
      <div className="guest-preview-actions">
        <a href="/login">Log in</a>
        <a href="/signup" className="guest-preview-primary">Create account</a>
      </div>
    </div>
  );
}

export default GuestPreviewBar;
