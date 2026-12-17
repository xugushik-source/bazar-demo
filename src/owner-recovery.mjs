import { constant, fail, passwordHash, sha, token } from './security.mjs';
import { telegramCall } from './telegram.mjs';

const allowedOrigins = new Set(['https://bazarka.ge', 'https://bazar.xugushik.workers.dev', 'https://bazar-demo.xugushik.workers.dev']);
const ttl = 10 * 60_000;
const q = (db, sql, ...args) => db.prepare(sql).bind(...args);
const saved = (db, key) => q(db, 'SELECT value FROM app_config WHERE key=?', key).first();
const telegramText={
  ru: (c,host)=>'Базар: код смены пароля владельца: '+c+'\nВведи его только на '+host+'. Код действует 10 минут. Никому его не пересылай.',
  hy: (c,host)=>'Բազար․ գաղտնաբառը փոխելու կոդը՝ '+c+'\nՄուտքագրիր միայն '+host+' կայքում։ Այն վավեր է 10 րոպե։ Մի փոխանցիր ուրիշին։',
  ka: (c,host)=>'ბაზარი: პაროლის შეცვლის კოდი: '+c+'\nშეიყვანე მხოლოდ '+host+'-ზე. კოდი მოქმედებს 10 წუთი. არ გაუზიარო სხვას.',
};
const sessionSql = 'EXISTS(SELECT 1 FROM sessions WHERE hash=? AND user_id=? AND expires>?)';
const linkSql = "SELECT l.id,l.chat_id,l.lang FROM tg_links l JOIN tg_identities i ON i.user_id=l.ref_id AND i.telegram_user=l.telegram_user AND i.chat_id=l.chat_id WHERE l.kind='OWNER' AND l.active=1 AND l.ref_id=? AND l.chat_id=l.telegram_user AND i.linked_at<=?";
function privateLink(db, user, now) {
  return q(db, linkSql, user.id, new Date(now - 86_400_000).toISOString()).first();
}
const decode = (row) => { try { return JSON.parse(row?.value ?? '{}'); } catch { return {}; } };

export async function ownerRecovery(req, env, user, payload, action) {
  if (!user) fail('LOGIN_REQUIRED', 401);
  if (!user.owner) fail('FORBIDDEN', 403);
  const origin = new URL(req.url).origin;
  if (!allowedOrigins.has(origin) || req.headers.get('Origin') !== origin) fail('FORBIDDEN', 403);
  const raw = (req.headers.get('Cookie') || '').split(';').map(v => v.trim())
    .find(v => v.startsWith('bazar_session='))?.slice('bazar_session='.length);
  if (!raw || !/^[0-9a-f]{64}$/.test(raw)) fail('LOGIN_REQUIRED', 401);
  const at = Date.now(), db = env.DB, session = await sha(raw);
  if (!await q(db, 'SELECT 1 AS ok FROM sessions WHERE hash=? AND user_id=? AND expires>?', session, user.id, at).first()) fail('LOGIN_REQUIRED', 401);
  const key = 'owner-recovery-v1:' + user.id, prev = await saved(db, key), state = decode(prev);
  if (action === 'send') {
    if (state.sent > at - 120_000) fail('RECOVERY_WAIT', 429);
    const link = await privateLink(db, user, at);
    if (!link) fail('RECOVERY_TELEGRAM_UNAVAILABLE', 409);
    const code = token().slice(0,10).toUpperCase();
    const next = JSON.stringify({ sent: at, expires: at + ttl, remaining: 5, session, link: link.id, digest: await sha(session + ':' + code) });
    const write = prev
      ? await q(db, 'UPDATE app_config SET value=? WHERE key=? AND value=?', next, key, prev.value).run()
      : await q(db, 'INSERT OR IGNORE INTO app_config(key,value) VALUES(?,?)', key, next).run();
    if (write.meta?.changes !== 1) fail('RECOVERY_WAIT', 429);
    await telegramCall(env, 'sendMessage', {
      chat_id: link.chat_id, protect_content: true,
      text: (Object.hasOwn(telegramText,link.lang)?telegramText[link.lang]:telegramText.ru)(code,new URL(origin).hostname),
    }).catch(() => fail('RECOVERY_TELEGRAM_SEND_FAILED', 503));
    return { ok: true };
  }
  const pass = payload.password;
  if (typeof pass !== 'string' || Array.from(pass).length < 8 || pass.length > 200 || pass.trim() !== pass) fail('RECOVERY_PASSWORD_LENGTH');
  if (/^(.)\1+$/su.test(pass) || /^(?:12345678|87654321|123456789|1234567890|password|qwertyui|qwerty123|iloveyou|admin123|bazar123|[0-9]{8})$/i.test(pass)) fail('RECOVERY_WEAK_PASSWORD');
  const code = typeof payload.code === 'string' ? payload.code.trim().toUpperCase() : '';
  if (!/^[0-9A-F]{10}$/.test(code)) fail('RECOVERY_CODE');
  if (!prev || state.session !== session || state.expires <= at || state.remaining < 1) fail('RECOVERY_EXPIRED', 409);
  const next = JSON.stringify({ ...state, remaining: state.remaining - 1 });
  const attempt = await q(db, 'UPDATE app_config SET value=? WHERE key=? AND value=?', next, key, prev.value).run();
  if (attempt.meta?.changes !== 1) fail('RECOVERY_EXPIRED', 409);
  if (!constant(await sha(session + ':' + code), state.digest)) fail('RECOVERY_CODE');
  const link = await privateLink(db, user, at);
  if (link?.id !== state.link) fail('RECOVERY_TELEGRAM_UNAVAILABLE', 409);
  const salt = token(), hash = await passwordHash(pass, salt), now = Date.now();
  if (state.expires <= now) fail('RECOVERY_EXPIRED', 409);
  const protectedState = 'EXISTS(SELECT 1 FROM app_config WHERE key=? AND value=?)';
  const check = [key, next, session, user.id, now];
  const result = await db.batch([
    q(db, 'UPDATE users SET hash=?,salt=? WHERE id=? AND owner=1 AND active=1 AND ' + protectedState + ' AND ' + sessionSql, hash, salt, user.id, ...check),
    q(db, 'DELETE FROM sessions WHERE user_id=? AND hash<>? AND ' + protectedState + ' AND ' + sessionSql, user.id, session, ...check),
    q(db, 'DELETE FROM app_config WHERE key=? AND value=? AND ' + sessionSql, ...check),
  ]);
  if (result[0].meta?.changes !== 1) fail('RECOVERY_EXPIRED', 409);
  return { ok: true };
}
