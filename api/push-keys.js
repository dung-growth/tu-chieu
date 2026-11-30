// GET /api/push-keys?code=OWNER_CODE: tạo khóa cho thông báo, chỉ chủ trang mở được.
// Mở trang này, chép từng khóa vào Vercel → Settings → Environment Variables, rồi Redeploy. Khóa không đi qua chat hay code.
import webpush from 'web-push';
import { randomBytes } from 'node:crypto';

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export default function handler(req, res) {
  const owner = process.env.OWNER_CODE;
  if (!owner || (req.query && req.query.code) !== owner) return res.status(401).send('Không có quyền. Mở trang này kèm ?code=<mã chủ trang>.');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  const has = !!(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
  const k = webpush.generateVAPIDKeys(), cron = randomBytes(24).toString('base64url');
  const row = (name, val, note) => `<tr><td><b>${name}</b><br><small>${note}</small></td><td><input readonly value="${esc(val)}" onclick="this.select()"></td></tr>`;
  res.status(200).send(`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Khóa thông báo</title>
<style>body{font:15px/1.5 system-ui;max-width:760px;margin:24px auto;padding:0 16px}table{width:100%;border-collapse:collapse}td{padding:10px 6px;border-top:1px solid #ddd;vertical-align:top}input{width:100%;font:13px monospace;padding:6px}small{color:#666}.w{background:#fff4e5;padding:10px 12px;border-radius:8px}</style>
<h2>Khóa cho thông báo Tứ Chiếu</h2>
${has ? '<p class="w"><b>Vercel đã có VAPID_PUBLIC_KEY và VAPID_PRIVATE_KEY.</b> Đừng thay nữa: thay khóa là mọi người đang bật thông báo phải bật lại.</p>' : ''}
<p>Chép từng dòng vào Vercel → Settings → Environment Variables (tích Production), rồi Redeploy. Tải lại trang này là ra khóa khác, nên chép cả 3 cùng một lần.</p>
<table>${row('VAPID_PUBLIC_KEY', k.publicKey, 'khóa công khai')}${row('VAPID_PRIVATE_KEY', k.privateKey, 'bí mật')}${row('CRON_SECRET', cron, 'bí mật, chuỗi ngẫu nhiên')}</table>
<p>Thêm cả <b>SUPABASE_SECRET_KEY</b>: Supabase → Project Settings → API Keys → Secret keys → tạo hoặc chép khóa <code>sb_secret_…</code>. Khóa này chỉ để ở Vercel.</p>`);
}
