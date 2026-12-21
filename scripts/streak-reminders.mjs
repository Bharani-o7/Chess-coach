// Sends "keep your streak" reminders. Run every hour by .github/workflows/streak-reminders.yml.
// Needs the secret FIREBASE_SERVICE_ACCOUNT (the JSON key of a Firebase service account). Never commit that key.
// For each person who turned reminders on: if it's 7 PM where they live and they haven't opened the coach today, send one reminder.
import admin from 'firebase-admin';

const key = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT || '{}');
if (!key.project_id) { console.log('FIREBASE_SERVICE_ACCOUNT is not set; nothing to do.'); process.exit(0); }
admin.initializeApp({ credential: admin.credential.cert(key) });
const db = admin.firestore();
const HOUR = +(process.env.REMIND_HOUR || 19);

const localDay = (tz, d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
const localHour = (tz, d = new Date()) => +new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', hourCycle: 'h23' }).format(d);

const snap = await db.collection('pushTokens').where('on', '==', true).get();
let sent = 0, skipped = 0;
for (const doc of snap.docs) {
  const t = doc.data(); const tz = t.tz || 'UTC';
  if (!t.token) { skipped++; continue; }
  let today, hour; try { today = localDay(tz); hour = localHour(tz); } catch (e) { today = localDay('UTC'); hour = localHour('UTC'); }
  if (hour !== HOUR || t.lastReminded === today) { skipped++; continue; }
  const user = (await db.collection('users').doc(doc.id).get()).data() || {};
  let st = {}; try { st = JSON.parse(user['cc-streak'] || '{}'); } catch (e) {}
  if (st.last === today) { skipped++; continue; } // already played today
  const y = new Date(Date.now() - 864e5); const yesterday = localDay(tz, y);
  const alive = st.last === yesterday && st.cur > 0;
  const title = alive ? `\u{1F525} Keep your ${st.cur}-day streak!` : '\u265E Time for a game?';
  const body = alive ? 'Open Chess coach before midnight so your streak keeps going.' : 'Open Chess coach today to start a new streak.';
  try {
    await admin.messaging().send({ token: t.token, notification: { title, body }, webpush: { fcmOptions: { link: process.env.SITE_URL || 'https://bharani-o7.github.io/Chess-coach/' } }, data: { tag: 'streak' } });
    await doc.ref.update({ lastReminded: today }); sent++;
  } catch (e) {
    console.log('send failed for one person:', e.code || e.message);
    if (/registration-token-not-registered|invalid-argument|invalid-registration-token/.test(e.code || '')) await doc.ref.update({ token: '', on: false });
  }
}
console.log(`reminders sent: ${sent}, skipped: ${skipped}`);
