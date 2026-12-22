# Methodic Truth feedback alerts

This is a private, standalone Google Apps Script for the Firebase project owner.
Pushing this template to GitHub does not install it. The browser form only
writes to Realtime Database. Keep public reads disabled. No credentials, email
addresses or deployment URLs go into the website or this repository.

## Activate once

1. Sign in to [Apps Script](https://script.google.com/home) with a Google account
   that can read the Methodic Truth Realtime Database. Create a new, private
   standalone project. Keep it unshared.
2. Open Project Settings and enable the option to show the appsscript.json
   manifest in the editor. Open Editor. Replace the manifest with the contents
   of appsscript.json here. Replace Code.gs with the script here and set the
   blank ALERT_RECIPIENT in your private copy to the owner's single email address.
3. Save both files. Select installFeedbackAlerts in the function menu, click
   Run and review Google's permissions. No web app deployment is required.
   The OAuth grant permits Firebase database access, external requests, access
   to the account email, trigger management and sending mail. The code makes
   only an authenticated GET for keys at /feedback. The Firebase scope can
   allow more than this, so review the code and keep the project private.
4. Verify the confirmation email with the existing report count and links.
   In Triggers look for one checkFeedback clock trigger. For an end-to-end
   test submit one clearly marked report without personal information via
   /feedback. Check the inbox and Apps Script Executions after the next interval.

## Operation

Every five minutes the script compares Firebase push IDs with the previous
successful check. It sends one plain-text message per nonempty batch, with links
to the latest ten new records and the full private console. The optional reply
address from the website never determines where alerts go. This script never
reads feedback text, writes to Firebase or reads Gmail.

On failure, check Executions. Google can send trigger failure summaries. A
failed email call leaves the reports pending for the next run. A crash after
mail submission but before state storage can cause a repeat. A successful
send call cannot guarantee inbox delivery. Check Spam and the configured
recipient. HTTP 401 or 403 requires checking Google account access and the
manifest scopes. Do not make the database public. Reinstall in the same script
to renew access or change the address. Run stopFeedbackAlerts to remove the
schedule without changing the data. The script stores report IDs in Apps Script
user properties and handles up to 18,000 records. It is intended for a low-volume
inbox. Use an event-driven handler at higher volumes.

Run the local tests from the repository root with
`node --test .github/scripts/feedback-alerts/alerts.test.cjs`. These use simulated
Google services and never send email.
