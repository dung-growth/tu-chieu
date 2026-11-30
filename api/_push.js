// Dùng chung cho thông báo (api/push-sub.js, api/push-send.js). File bắt đầu bằng "_" nên Vercel không coi là một đường dẫn API.
// Biến môi trường trên Vercel:
//   VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY  cặp khóa ký thông báo (tạo ở /api/push-keys?code=OWNER_CODE)
//   SUPABASE_SECRET_KEY                  khóa secret của Supabase (Project Settings → API Keys → Secret keys). CHỈ đặt ở Vercel, không đưa ra trình duyệt
//   CRON_SECRET                          chuỗi bí mật bất kỳ; Vercel tự gửi kèm khi chạy lịch, người ngoài không gọi gửi thông báo được
import webpush from 'web-push';

export const pushReady = () => !!(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY && process.env.SUPABASE_URL && process.env.SUPABASE_SECRET_KEY);

let vapidSet = false;
export function wp() {
  if (!vapidSet) { webpush.setVapidDetails('mailto:tuchieusupport@gmail.com', process.env.VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY); vapidSet = true; }
  return webpush;
}

// Gọi bảng push_subs bằng khóa secret (chỉ máy chủ)
export async function db(path, { method = 'GET', body, prefer } = {}) {
  const key = process.env.SUPABASE_SECRET_KEY;
  const headers = { apikey: key, 'Content-Type': 'application/json', ...(prefer ? { Prefer: prefer } : {}) };
  if (key.startsWith('eyJ')) headers.Authorization = 'Bearer ' + key; // khóa service_role kiểu cũ (JWT)
  const r = await fetch(process.env.SUPABASE_URL.replace(/\/$/, '') + '/rest/v1/' + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const t = await r.text();
  if (!r.ok) throw Object.assign(new Error('supabase ' + r.status + ' ' + t.slice(0, 200)), { status: r.status });
  return t ? JSON.parse(t) : null;
}

// Ngày theo giờ Việt Nam, dạng 2026-12-01
export const vnDate = (ms = Date.now()) => new Date(ms + 7 * 3600e3).toISOString().slice(0, 10);

// Câu thông báo
export function message(sub, slot) {
  const vui = sub.skin === 'vui', today = vnDate();
  if (slot === 'toi') return vui
    ? { title: 'Tứ Chiếu', body: 'Hôm nay chấm mấy điểm nè? Vào chấm một cái cho Tứ Chiếu biết.', url: '/#homnay' }
    : { title: 'Tứ Chiếu', body: 'Hôm nay có đúng như lá số nói không? Chấm điểm ngày của bạn.', url: '/#homnay' };
  const line = sub.lines && sub.lines[today];
  return { title: vui ? 'Chào buổi sáng!' : 'Hôm nay của bạn', body: line || (vui ? 'Hôm nay của bạn có gì vui? Mở xem lá số nói gì nè.' : 'Hôm nay của bạn đã sẵn sàng. Mở xem lá số nói gì.'), url: '/#homnay' };
}
