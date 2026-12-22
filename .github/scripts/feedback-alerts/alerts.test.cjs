const {test} = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

const file = process.env.MT_TEST_SCRIPT || path.join(__dirname, 'Code.gs');
const template = fs.readFileSync(file, 'utf8');
const recipient = process.env.MT_TEST_RECIPIENT || 'inbox@example.org';
const id = n => '-' + String(n).padStart(19, '0');
const records = (...numbers) => Object.fromEntries(numbers.map(n => [id(n),true]));

function service(to = recipient) {
  const state = {keys: records(2,4,6,8), mail: [], triggers: [], saved: {},
    quota: 50, failMail: false, status: 200, locked: false};
  const props = {
    getProperties: () => ({...state.saved}),
    getProperty: key => state.saved[key] || null,
    setProperties: updates => {
      for (const v of Object.values(updates)) assert.ok(Buffer.byteLength(v) < 9000);
      Object.assign(state.saved, updates);
    },
    deleteProperty: key => delete state.saved[key]
  };
  const context = {
    console: {log() {},warn() {}},
    LockService: {getUserLock: () => ({
      waitLock() { assert.ok(!state.locked); state.locked = true; },
      releaseLock() { state.locked = false; }
    })},
    PropertiesService: {getUserProperties: () => props},
    ScriptApp: {
      getOAuthToken: () => 'mock',
      getProjectTriggers: () => state.triggers.slice(),
      newTrigger: name => ({
        timeBased() { return this; },
        everyMinutes(n) { assert.equal(n,5); return this; },
        create() {
          assert.equal(name, 'checkFeedback');
          const t = {getHandlerFunction: () => name};
          state.triggers.push(t);
          return t;
        }
      }),
      deleteTrigger(t) {state.triggers = state.triggers.filter(item => item !== t);}
    },
    UrlFetchApp: {fetch(url, opts) {
      assert.equal(url,'https://methodictruth-default-rtdb.firebaseio.com/feedback.json?shallow=true');
      assert.equal(opts.method,'get');
      assert.equal(opts.followRedirects,false);
      assert.equal(opts.headers.Authorization,'Bearer mock');
      assert.equal(state.locked,true);
      return {getResponseCode: () => state.status, getContentText: () => JSON.stringify(state.keys)};
    }},
    MailApp: {
      getRemainingDailyQuota: () => state.quota,
      sendEmail(message) {
        assert.equal(message.to, to);
        assert.equal(message.cc, undefined);
        assert.equal(message.bcc, undefined);
        assert.equal(message.replyTo, undefined);
        assert.equal(message.htmlBody, undefined);
        if (state.failMail) throw new Error('mail failure');
        state.mail.push(message);
      }
    }
  };
  const script = template.replace(/^const ALERT_RECIPIENT = .*;$/m,'const ALERT_RECIPIENT = ' + JSON.stringify(to) + ';');
  vm.runInNewContext(script,context);
  return Object.assign(state,{install:context.installFeedbackAlerts,check:context.checkFeedback,stop:context.stopFeedbackAlerts});
}

test('first run summarizes the backlog once and a quiet poll sends nothing', () => {
  const s=service();
  s.install(); s.check(); s.check();
  assert.equal(s.mail.length,1);
  assert.match(s.mail[0].body,/4 saved reports/);
  assert.equal(s.mail[0].to, recipient);
  for(const key of Object.keys(s.keys)) assert.ok(s.mail[0].body.includes('~2Ffeedback~2F'+key));
  assert.equal(s.triggers.length,1);
});
test('one email per batch, including older late arrivals and no repeats', () => {
  const s=service();
  s.install();
  s.keys=records(1,2,4,6,8,9);
  s.check(); s.check();
  assert.equal(s.mail.length,2);
  assert.match(s.mail[1].subject,/2 new feedback reports/);
  assert.ok(s.mail[1].body.includes(id(1)) && s.mail[1].body.includes(id(9)));
  assert.ok(!s.mail[1].body.includes(id(8)));
});
test('no checkpoint advance on Firebase error, quota limit or mail failure', () => {
  const s=service();
  s.install();
  const baseline = {...s.saved};
  s.keys[id(3)]=true;
  s.status=401;
  assert.throws(s.check,/401/);
  s.status=200;
  s.quota=0; assert.throws(s.check,/quota/);
  s.quota=1; s.failMail=true; assert.throws(s.check,/mail failure/);
  assert.equal(s.locked,false);
  assert.deepEqual(s.saved,baseline);
  s.failMail=false; s.check(); s.check();
  assert.equal(s.mail.length,2);
  assert.match(s.mail[1].subject,/1 new feedback report$/);
});
test('reinstall and stop preserve unrelated triggers and stored feedback', () => {
  const s=service();
  const other = {getHandlerFunction: () => 'unrelated'};
  s.triggers.push(other);
  s.install(); s.install();
  assert.equal(s.triggers.length,2);
  s.stop();
  assert.deepEqual(s.triggers,[other]);
  assert.deepEqual(s.keys,records(2,4,6,8));
});
test('failed initial setup leaves no active schedule or false success', () => {
  const s=service();
  s.status=403; assert.throws(s.install,/403/);
  s.status=200; s.failMail=true; assert.throws(s.install,/mail failure/);
  assert.equal(s.triggers.length,0);
  assert.deepEqual(s.saved,{});
  assert.equal(s.mail.length,0);
  assert.throws(s.check,/initialize/);
});
test('no blank or multi-recipient configuration, no form content or arbitrary URLs', () => {
  for (const address of ['', 'a@b.com,c@d.com','a@b.com\nbcc: c@d.com']) {
    const s=service(address);
    assert.throws(s.install,/valid/);
    assert.equal(s.triggers.length,0);
  }
  const s=service();
  s.keys={'untrusted data':true,...records(3)};
  s.install();
  assert.doesNotMatch(s.mail[0].body,/untrusted/);
  s.keys[id(9)]={message:'private',email:'attacker@example.org'};
  assert.throws(s.check,/Unexpected Firebase/);
  assert.equal(s.mail.length,1);
});
test('empty collection, large collection and deletion do not lose a new report', () => {
  const s=service();
  s.keys=null; s.install();
  s.keys=records(...Array.from({length:630},(_,i)=>i)); s.check(); s.check();
  assert.equal(s.mail.length,2);
  assert.equal(s.mail[1].body.split('~2Ffeedback~2F').length-1,10);
  s.keys=records(1,3,4); s.check();
  assert.equal(s.mail.length,2);
  s.keys[id(673)]=true; s.check();
  assert.equal(s.mail.length,3);
});
