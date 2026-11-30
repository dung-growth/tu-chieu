// GET /api/config: cấu hình công khai cho trình duyệt.
// SUPABASE_URL và SUPABASE_ANON_KEY (khóa "anon"/"publishable") đặt trên Vercel → Environment Variables.
// Khóa anon được phép lộ ra trình duyệt; quyền đọc ghi đã khóa bằng Row Level Security trong supabase/schema.sql.
// TUYỆT ĐỐI không đặt khóa service_role hay Google client secret vào đây.
export default function handler(req, res) {
  res.setHeader('Cache-Control', 'public, max-age=60');
  const url = process.env.SUPABASE_URL || '', anon = process.env.SUPABASE_ANON_KEY || '';
  // GOOGLE_CLIENT_ID: mã OAuth client (loại Web) để hiện nút "Đăng nhập với Google" ngay trên trang. Mã này công khai, không phải bí mật.
  // Client ID của client "Tu Chieu Web" (công khai, Google cho phép để lộ). Biến môi trường có thì dùng biến, không thì dùng mã này.
  const gid = (process.env.GOOGLE_CLIENT_ID || '').trim() || '294234340008-c12vnq24728qlfrj682avp3ouhonemj9.apps.googleusercontent.com';
  // POINTS_ON=1: bật tính điểm (chỉ bật sau khi đã chạy phần ĐIỂM trong supabase/schema.sql)
  // Trình duyệt gửi mã ở ô "Mã truy cập": đúng OWNER_CODE thì báo owner để tắt điểm và mời đăng nhập phía trình duyệt (máy chủ vốn đã không tính điểm cho chủ trang)
  const code = String(req.headers['x-access-code'] || '');
  const owner = !!process.env.OWNER_CODE && code === process.env.OWNER_CODE;
  if (code) res.setHeader('Cache-Control', 'private, no-store');
  res.status(200).json(url && anon ? { ...(owner ? { owner: true } : {}), supabaseUrl: url, supabaseAnon: anon, ...(gid ? { googleClientId: gid } : {}), points: process.env.POINTS_ON === '1', ...(process.env.VAPID_PUBLIC_KEY ? { vapidPublic: process.env.VAPID_PUBLIC_KEY } : {}) } : {});
}
