// GET /api/push-send?slot=sang|toi: Vercel tự gọi theo lịch trong vercel.json (6h sáng và 21h tối giờ Việt Nam, gói Hobby có thể trễ tới 59 phút).
// Chỉ chạy khi có đúng CRON_SECRET (Vercel tự gửi trong header Authorization).
import { pushReady, wp, db, message } from './_push.js';

export default async function handler(req, res) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.authorization !== 'Bearer ' + secret) return res.status(401).json({ error: 'Không có quyền.' });
  if (!pushReady()) return res.status(503).json({ error: 'Thông báo chưa được cài trên máy chủ.' });
  const slot = req.query && req.query.slot === 'toi' ? 'toi' : 'sang';
  let sent = 0, gone = 0, failed = 0;
  try {
    for (let from = 0; ; from += 1000) {
      const rows = await db(`push_subs?select=endpoint,keys,skin,lines,evening&order=endpoint&limit=1000&offset=${from}${slot === 'toi' ? '&evening=eq.true' : ''}`);
      if (!rows || !rows.length) break;
      for (let i = 0; i < rows.length; i += 20) { // gửi 20 cái một lượt
        await Promise.all(rows.slice(i, i + 20).map(async s => {
          try { await wp().sendNotification({ endpoint: s.endpoint, keys: s.keys }, JSON.stringify(message(s, slot)), { TTL: 6 * 3600, urgency: 'normal' }); sent++; }
          catch (e) {
            if (e.statusCode === 404 || e.statusCode === 410) { gone++; await db('push_subs?endpoint=eq.' + encodeURIComponent(s.endpoint), { method: 'DELETE' }).catch(() => {}); }
            else { failed++; console.error('push send:', e.statusCode, String(e.body || e.message).slice(0, 200)); }
          }
        }));
      }
      if (rows.length < 1000) break;
    }
  } catch (e) { console.error('push-send:', e.message); return res.status(500).json({ error: e.message, sent, gone, failed }); }
  console.log('push-send', slot, { sent, gone, failed });
  return res.status(200).json({ ok: true, slot, sent, gone, failed });
}
