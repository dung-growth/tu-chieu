// POST /api/push-sub: trình duyệt bật thông báo (lưu địa chỉ nhận + câu nhắc 14 ngày tới), gửi ngay một thông báo thử khi vừa bật.
// DELETE /api/push-sub: tắt thông báo (xóa dòng).
import { pushReady, wp, db, message } from './_push.js';

const clip = (s, n) => String(s ?? '').slice(0, n);
const okEndpoint = e => typeof e === 'string' && /^https:\/\/[^\s]{10,900}$/.test(e);

export default async function handler(req, res) {
  if (!pushReady()) return res.status(503).json({ error: 'Thông báo chưa được cài trên máy chủ.' });
  const b = req.body || {};
  const endpoint = b.subscription ? b.subscription.endpoint : b.endpoint;
  if (!okEndpoint(endpoint)) return res.status(400).json({ error: 'Địa chỉ nhận thông báo không hợp lệ.' });
  const eq = 'push_subs?endpoint=eq.' + encodeURIComponent(endpoint);
  try {
    if (req.method === 'DELETE') { await db(eq, { method: 'DELETE' }); return res.status(200).json({ ok: true }); }
    if (req.method !== 'POST') return res.status(405).json({ error: 'Chỉ nhận POST hoặc DELETE.' });
    const k = b.subscription.keys || {};
    if (!k.p256dh || !k.auth) return res.status(400).json({ error: 'Thiếu khóa của trình duyệt.' });
    const lines = {};
    Object.entries(b.lines && typeof b.lines === 'object' ? b.lines : {}).slice(0, 20).forEach(([d, t]) => { if (/^\d{4}-\d{2}-\d{2}$/.test(d)) lines[d] = clip(t, 180); });
    const row = { endpoint, keys: { p256dh: clip(k.p256dh, 200), auth: clip(k.auth, 100) }, skin: b.skin === 'vui' ? 'vui' : 'yen', lines, evening: b.evening !== false, updated_at: new Date().toISOString() };
    await db('push_subs?on_conflict=endpoint', { method: 'POST', body: row, prefer: 'resolution=merge-duplicates' });
    if (b.test) { // vừa bật: gửi thử để người dùng thấy ngay
      const m = message(row, 'sang');
      await wp().sendNotification({ endpoint, keys: row.keys }, JSON.stringify({ title: 'Đã bật nhắc mỗi ngày', body: m.body, url: m.url }), { TTL: 600 }).catch(e => console.error('push test:', e.statusCode, e.body));
    }
    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error('push-sub:', e.message);
    return res.status(500).json({ error: 'Chưa lưu được, thử lại sau.' });
  }
}
