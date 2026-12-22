// Methodic Truth • private Google Apps Script. Run installFeedbackAlerts once.
// Set this in the private copy only. This script has no public endpoint.
const ALERT_RECIPIENT = '';
const FEEDBACK_IDS = 'https://methodictruth-default-rtdb.firebaseio.com/feedback.json?shallow=true';
const INBOX = 'https://console.firebase.google.com/project/methodictruth/database/methodictruth-default-rtdb/data/~2Ffeedback';
const HANDLER = 'checkFeedback';
const PREFIX = 'mt.feedback.v1.';

function installFeedbackAlerts() {
  return locked_(function () {
    recipient_();
    const store = PropertiesService.getUserProperties();
    const ids = feedbackIds_();
    const existing = triggers_();
    const created = existing.length === 0
      ? ScriptApp.newTrigger(HANDLER).timeBased().everyMinutes(5).create()
      : null;
    try {
      // The first email doubles as a backlog summary. Do not silently skip
      // reports that arrived while setup was pending.
      const seen = previous_(store);
      const pending = seen === null ? ids : ids.filter(id => !seen.has(id));
      const summary = seen === null
        ? 'There are ' + ids.length + ' saved reports in Firebase.'
        : 'There are ' + ids.length + ' saved reports, including ' + pending.length + ' since your last alert.';
      notify_('Methodic Truth | Feedback alerts enabled',
        'Your feedback check runs every five minutes. ' + summary, pending);
      remember_(store, ids);
    } catch (error) {
      if (created) ScriptApp.deleteTrigger(created);
      throw error;
    }
    existing.slice(1).forEach(trigger => ScriptApp.deleteTrigger(trigger));
    console.log('Feedback check installed. Check your inbox for the confirmation.');
  });
}

function checkFeedback() {
  return locked_(function () {
    const store = PropertiesService.getUserProperties();
    const seen = previous_(store);
    if (seen === null) throw new Error('Run installFeedbackAlerts to initialize the report list.');
    const ids = feedbackIds_();
    const pending = ids.filter(id => !seen.has(id));
    if (pending.length) {
      const summary = pending.length === 1 ? '1 new feedback report' : pending.length + ' new feedback reports';
      notify_('Methodic Truth | ' + summary, 'Firebase saved ' + summary + '.', pending);
    }
    // Leave the previous checkpoint intact if authentication, fetch or mail fails.
    if (pending.length || ids.length !== seen.size) remember_(store, ids);
  });
}

function stopFeedbackAlerts() {
  locked_(function () {
    triggers_().forEach(trigger => ScriptApp.deleteTrigger(trigger));
  });
}

function triggers_() {
  return ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === HANDLER);
}

function locked_(run) {
  const lock = LockService.getUserLock();
  lock.waitLock(10000);
  try { return run(); } finally { lock.releaseLock(); }
}

function feedbackIds_() {
  // Request keys only. Avoid putting access tokens in URLs or logs.
  const response = UrlFetchApp.fetch(FEEDBACK_IDS, {
    method: 'get',
    headers: {Authorization: 'Bearer ' + ScriptApp.getOAuthToken()},
    followRedirects: false,
    muteHttpExceptions: true
  });
  const status = response.getResponseCode();
  if (status !== 200) {
    throw new Error('Firebase returned HTTP ' + status +
      '. Check the signed-in Google account and its Firebase access. Keep public reads disabled.');
  }
  let data;
  try { data = JSON.parse(response.getContentText()); }
  catch (_) { throw new Error('Firebase returned an unreadable response.'); }
  if (data === null) return [];
  if (typeof data !== 'object' || Array.isArray(data)) throw new Error('Unexpected feedback format.');
  const ids = Object.keys(data).filter(id => /^[-_A-Za-z0-9]{20}$/.test(id));
  if (ids.some(id => data[id] !== true)) throw new Error('Unexpected Firebase response.');
  if (ids.length !== Object.keys(data).length) console.warn('Ignored non-report keys under feedback.');
  if (ids.length > 18000) throw new Error('Report list exceeds the capacity of this notifier.');
  return ids.sort();
}

// Use sets, not a last timestamp. A late report can sort before a previous ID.
// Split checkpoints to stay below the Apps Script 9 KB per-property limit.
function previous_(store) {
  const all = store.getProperties();
  const size = all[PREFIX + 'parts'];
  if (size === undefined) return null;
  if (!/^\d+$/.test(size) || Number(size) > 60) throw new Error('Invalid report checkpoint.');
  const seen = new Set();
  for (let i = 0; i < Number(size); i++) {
    const part = all[PREFIX + i];
    if (!part) throw new Error('Incomplete report checkpoint.');
    part.split(',').forEach(id => seen.add(id));
  }
  return seen;
}

function remember_(store, ids) {
  const updates = {};
  const size = Math.ceil(ids.length / 300);
  for (let i = 0; i < size; i++) {
    updates[PREFIX + i] = ids.slice(i * 300, (i + 1) * 300).join(',');
  }
  updates[PREFIX + 'parts'] = String(size);
  const oldSize = Number(store.getProperty(PREFIX + 'parts') || 0);
  store.setProperties(updates);
  for (let i = size; i < oldSize; i++) store.deleteProperty(PREFIX + i);
}

function recipient_() {
  if (!/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(ALERT_RECIPIENT)) {
    throw new Error('Set one valid ALERT_RECIPIENT in your private script before installing.');
  }
  return ALERT_RECIPIENT;
}

function notify_(subject, summary, ids) {
  const recipient = recipient_();
  if (MailApp.getRemainingDailyQuota() < 1) throw new Error('Email quota exhausted. Pending reports will retry.');
  const links = ids.slice(-10).reverse().map(id => INBOX + '~2F' + id);
  const body = [summary, links.length ? 'Open in Firebase (up to 10 newest)' : '',
    links.join('\n'), 'All feedback\n' + INBOX,
    'Sign in with your Firebase account to read the messages.'].filter(Boolean).join('\n\n');
  MailApp.sendEmail({to: recipient, subject: subject, body: body, name: 'Methodic Truth'});
}
