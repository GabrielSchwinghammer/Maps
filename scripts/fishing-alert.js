// Run on a schedule by .github/workflows/fishing-alerts.yml.
//   check: is a prime fishing window close or under way? If so, write alert.json and a tag that names it.
//   send:  push alert.json to the phones listed in the PUSH_SUBSCRIPTIONS secret.
// The workflow remembers tags it has sent, so each morning or evening gets one alert at most.
const fs = require('fs'), F = require('../fishing.js');
const get = async (url, o = {}) => { for (let i = 0; ; i++) try { const r = await fetch(url, { ...o, signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); } catch (e) { if (i === 2) throw new Error(new URL(url).host + ': ' + e.message); await new Promise(n => setTimeout(n, 3000 * (i + 1))); } };
const queue = (tag, title, body) => { fs.writeFileSync('alert.json', JSON.stringify({ tag, title, body })); if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `tag=${tag}\n`); console.log(`${tag}: ${title}. ${body}`); };
const dayOf = t => F.local(t, { year: 'numeric', month: '2-digit', day: '2-digit' }).replace(/\D+/g, '-');

async function check() { const now = Date.now();
  if (process.env.TEST === 'true') return queue('test-' + now, 'Fishing alerts are working', `You’ll hear from me when conditions look prime on ${F.place}.`);
  const w = F.due(F.hours(await get(process.env.WEATHER_URL || F.url())), now);
  if (w) { const b = w.best; return queue(`${dayOf(w.start)}-${F.hourOf(w.start) < 12 ? 'am' : 'pm'}`, w.start <= now ? `Prime fishing now until ${F.clock(w.end)}` : `Prime fishing ${F.clock(w.start)} to ${F.clock(w.end)}`,
    `Score ${b.score}: ${b.why.slice(0, 3).join(', ')}. ${Math.round(b.temp)}°F, wind ${Math.round(b.wind)} mph, pressure ${b.inHg.toFixed(2)} and ${F.trend(b)}.` + (b.ice ? ' Check ice thickness yourself.' : '')); }
  console.log('No prime window close enough to alert about.');
  // GitHub switches off scheduled jobs in a public repository after 60 days without a change. Say so before it happens.
  if (process.env.GITHUB_REPOSITORY && F.hourOf(now) === 9) { const [c] = await get(`https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}/commits?per_page=1`, { headers: { authorization: 'Bearer ' + process.env.GITHUB_TOKEN } });
    if ((now - Date.parse(c.commit.committer.date)) / 864e5 > 53) queue('pause-' + dayOf(now), 'Fishing alerts will pause soon', 'GitHub turns them off after 60 days without an app change. Ask Claude to refresh them.'); } }

async function send() { const push = require('web-push'), { PUSH_SUBSCRIPTIONS: subs, VAPID_PRIVATE_KEY: key } = process.env;
  if (!subs || !key) throw new Error('Alerts aren’t set up yet: the PUSH_SUBSCRIPTIONS or VAPID_PRIVATE_KEY secret is missing.');
  push.setVapidDetails('https://gabrielschwinghammer.github.io/Maps/', F.pushKey, key);
  const list = [].concat(JSON.parse(subs)), text = fs.readFileSync('alert.json', 'utf8'); let bad = 0;
  for (const [i, s] of list.entries()) try { await push.sendNotification(s, text, { TTL: 3600, urgency: 'high', timeout: 20000 }); console.log(`Phone ${i + 1}: sent`); }
    catch (e) { bad++; console.error(`Phone ${i + 1}: ${[404, 410].includes(e.statusCode) ? 'no longer accepts alerts. Turn them on again in the app and update the secret.' : 'failed, ' + (e.statusCode || e.code || 'bad subscription')}`); }
  if (bad === list.length) throw new Error('No phone got the alert.'); }
({ check, send })[process.argv[2]]().catch(e => { console.error(e.message); process.exit(1); });
