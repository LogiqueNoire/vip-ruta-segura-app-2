'use strict';

const { q } = require('./db');

const WEBHOOK_URL = String(process.env.MAKE_WEBHOOK_URL || '').trim();
let running = false;

function isConfigured() {
  try { return new URL(WEBHOOK_URL).protocol === 'https:'; }
  catch (_) { return false; }
}

async function pendingCount() {
  const result = await q('select count(*)::int as count from make_outbox where delivered_at is null');
  return result.rows[0].count;
}

async function claimBatch() {
  const result = await q(`
    with ready as (
      select id from make_outbox
      where delivered_at is null and next_attempt_at <= now()
        and (locked_until is null or locked_until < now())
      order by id limit 10 for update skip locked
    )
    update make_outbox m set locked_until = now() + interval '5 minutes'
    from ready where m.id = ready.id
    returning m.id, m.payload, m.attempts, m.created_at
  `);
  return result.rows.sort((a, b) => a.id - b.id);
}

async function markFailure(event, reason, creditLimited) {
  const attempts = event.attempts + 1;
  const seconds = creditLimited ? 3600 : Math.min(86400, 30 * 2 ** Math.min(attempts - 1, 12));
  await q(`update make_outbox set attempts = $2, last_error = $3,
    next_attempt_at = now() + ($4::int * interval '1 second'), locked_until = null
    where id = $1 and delivered_at is null`, [event.id, attempts, reason.slice(0, 300), seconds]);
  if (creditLimited) {
    await q(`update make_outbox set next_attempt_at = greatest(next_attempt_at, now() + interval '1 hour')
      where delivered_at is null`);
  }
}

async function syncPending() {
  if (!isConfigured() || running) return;
  running = true;
  try {
    const batch = await claimBatch();
    for (const event of batch) {
      let response;
      try {
        response = await fetch(WEBHOOK_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Event-Id': String(event.id) },
          body: JSON.stringify({ ...event.payload, event_id: String(event.id), occurred_at: event.created_at }),
          signal: AbortSignal.timeout(10000)
        });
      } catch (error) {
        await markFailure(event, error.name === 'TimeoutError' ? 'timeout' : 'network error', false);
        continue;
      }
      if (response.ok) {
        await q('update make_outbox set delivered_at = now(), locked_until = null, last_error = null where id = $1', [event.id]);
      } else {
        const creditLimited = response.status === 402 || response.status === 429;
        await markFailure(event, 'HTTP ' + response.status, creditLimited);
        if (creditLimited) break;
      }
    }
  } finally { running = false; }
}

module.exports = { isConfigured, pendingCount, syncPending };
