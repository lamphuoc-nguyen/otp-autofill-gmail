# Store listing — English

## Display name (max 45 chars)

```
OTP Autofill for Gmail
```

## Short description (max 132 chars)

```
Reads the latest OTP from your own Gmail and fills it into the current page. No servers, no stored codes.
```

## Category

Productivity

## Detailed description

```
Waiting for that verification email? Press Alt+Shift+O — the newest OTP is already in the input field.

OTP Autofill for Gmail reads only the messages that just arrived in your own Gmail account,
extracts the verification code, and types it into the field on the page you have open. No tab
switching, no manual copy and paste.

■ HOW IT WORKS
1. Install the extension and sign in with your Google account (once).
2. Click the code field on the website.
3. Press Alt+Shift+O or click the extension icon.
4. The code is filled in and copied to your clipboard. On pages that block script injection
   (browser system pages, PDFs, the extension store) just press Ctrl+V.

■ WHAT MAKES IT GOOD
• Smart field detection: prefers autocomplete="one-time-code", handles six single-character
  boxes, finds inputs inside shadow DOM and contenteditable editors, skips email/password/zip/CVV
  and search fields.
• Handles alphanumeric codes (A1B2C3, X7K9P2), not just six-digit numbers.
• Works with React and Vue: uses the native value setter plus InputEvent, so the page state
  actually updates instead of showing text that gets discarded on submit.
• Picks the right number: candidate scoring avoids years (2026), prices, discount codes and
  order numbers.
• Lookback window defaults to 5 minutes and is configurable from 1 to 60 minutes.
• Optional "inbox only" mode and a custom Gmail search filter.
• Built-in "Test now" button in Settings to verify the connection.

■ PRIVACY
• No servers, no service accounts, nowhere for your data to go.
• One single Gmail scope: gmail.readonly.
• Message content and OTPs are processed in memory only — never written to disk, never logged,
  never sent to the developer or any third party.
• The only locally stored data is your account email address and your settings.
• Signing out revokes the token immediately; you can also revoke at myaccount.google.com/permissions.
• Full policy: <YOUR_PRIVACY_POLICY_URL>

■ KNOWN LIMITATIONS
• Only reads messages inside the time window you configure (5 minutes by default) — a data
  minimisation choice, not a way to read your mailbox.
• Supports 4–8 digit numeric codes and 6–8 character alphanumeric codes (e.g. A1B2C3).
  Hyphen-separated codes such as ABC-123456 are not supported yet.
• Cannot reach fields inside a closed shadow root (a browser security limit).
• Browser system pages (chrome://, edge://, the web store, the PDF viewer) do not allow injection;
  the code is still copied to your clipboard.
• Requires a network connection to call the Gmail API.

■ WHAT IT NEVER DOES
No reading outside your window. No sending, deleting or modifying mail. No browsing-history
tracking. No ads. No remotely hosted code.
```
