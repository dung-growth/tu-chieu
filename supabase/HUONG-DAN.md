# Bật đăng nhập cho Tứ Chiếu

Làm một lần, khoảng 20–30 phút. Không dán khóa nào vào chat hay vào code: khóa chỉ nằm trong Supabase và Vercel.

## 1. Tạo dự án Supabase

1. Vào supabase.com, đăng nhập, bấm **New project**. Region chọn khu vực châu Á gần Việt Nam (Tứ Chiếu đang dùng **Southeast Asia (Singapore)**). Đổi region thì sửa lại dòng Supabase trong `chinh-sach-bao-mat.html`.
2. Mở **SQL Editor**, dán toàn bộ file `supabase/schema.sql`, bấm **Run**. Lệnh này tạo bảng lưu lá số, bảng lưu thời điểm đồng ý chính sách, hàm cho người dùng tự xóa tài khoản, và khóa quyền: mỗi người chỉ đọc, sửa được dữ liệu của chính mình. Chạy lại nhiều lần cũng không sao.
3. Mở **Project Settings → API** (hoặc **API Keys**), chép hai thứ:
   - **Project URL** (dạng `https://xxxx.supabase.co`)
   - Khóa **anon** hoặc **publishable**. KHÔNG lấy khóa `service_role` hay `secret`.

## 2. Dán vào Vercel

Vercel → dự án tu-chieu → **Settings → Environment Variables**, thêm:

| Tên | Giá trị |
|---|---|
| `SUPABASE_URL` | Project URL ở trên |
| `SUPABASE_ANON_KEY` | khóa anon/publishable ở trên |

Lưu xong bấm **Redeploy** để web nhận biến mới.

## 3. Cho phép quay về web sau khi đăng nhập

Supabase → **Authentication → URL Configuration**:

- **Site URL**: `https://tu-chieu.vercel.app`
- **Redirect URLs**: thêm `https://tu-chieu.vercel.app/**`

## 4. Đăng nhập bằng Google

1. Supabase → **Authentication → Sign In / Providers → Google**. Chép dòng **Callback URL** (dạng `https://xxxx.supabase.co/auth/v1/callback`).
2. Vào console.cloud.google.com, tạo một project mới tên Tứ Chiếu.
3. **Google Auth Platform** (hoặc **APIs & Services → OAuth consent screen**): chọn **External**, tên ứng dụng "Tứ Chiếu", email hỗ trợ là tuchieusupport@gmail.com. Điền thêm:
   - Trang chủ: `https://tu-chieu.vercel.app`
   - Chính sách bảo mật: `https://tu-chieu.vercel.app/chinh-sach-bao-mat.html`
   - Điều khoản: `https://tu-chieu.vercel.app/dieu-khoan.html`
4. **Clients → Create client** (hoặc **Credentials → Create OAuth client ID**): loại **Web application**.
   - Authorized JavaScript origins: `https://tu-chieu.vercel.app`
   - Authorized redirect URIs: dán Callback URL ở bước 1.
5. Google đưa **Client ID** và **Client secret**. Dán cả hai vào trang Google provider trong Supabase, bật **Enable**, Save.
6. Nếu Google để app ở chế độ **Testing**, chỉ email được thêm vào danh sách test mới đăng nhập được. Khi muốn mở cho mọi người thì bấm **Publish app**.

## 5. Email nhận link

- Supabase có sẵn dịch vụ gửi mail nhưng giới hạn rất thấp, chỉ đủ để thử. Khi mở cho người dùng thật, vào **Authentication → Emails → SMTP Settings** để nối một dịch vụ gửi mail (ví dụ Resend, Brevo).
- Đổi mẫu email sang tiếng Việt: **Authentication → Emails → Templates → Magic Link**:
  - Subject: `Mã đăng nhập Tứ Chiếu: {{ .Token }}`
  - Body (có cả mã số và link: trên app đã cài ở iPhone, link mở ra Safari nên người dùng cần nhập mã):
    ```html
    <p>Chào bạn,</p>
    <p>Mã đăng nhập Tứ Chiếu của bạn:</p>
    <p style="font-size:28px;font-weight:700;letter-spacing:6px">{{ .Token }}</p>
    <p>Nhập mã này vào ô "Mã trong email" trên Tứ Chiếu. Hoặc bấm link nếu bạn đang mở Tứ Chiếu trên chính máy này:</p>
    <p><a href="{{ .ConfirmationURL }}">Đăng nhập Tứ Chiếu</a></p>
    <p>Mã và link chỉ dùng được một lần. Nếu bạn không yêu cầu, cứ bỏ qua email này.</p>
    ```

## Thử

Mở web, bấm **Đăng nhập**, chọn Google. Vào được thì lập một lá số, bấm vào ảnh đại diện góc trên: lá số phải nằm trong "Lá số đã lưu". Mở web trên điện thoại, đăng nhập cùng tài khoản: lá số gần nhất tự mở ra.

Chưa làm các bước trên thì web vẫn chạy bình thường, nút Đăng nhập chỉ báo "Đăng nhập sắp mở".

## 6. Nút Google ngay trên trang (để Google hiện tên "Tứ Chiếu" thay vì địa chỉ supabase.co)

1. Google Cloud → project Tu Chieu → **Google Auth Platform → Clients → Tu Chieu Web**. Chép **Client ID** (đuôi `.apps.googleusercontent.com`). Kiểm mục **Authorized JavaScript origins** có `https://tu-chieu.vercel.app`.
2. Vercel → **Settings → Environment Variables**: thêm `GOOGLE_CLIENT_ID` = Client ID ở trên. Mã này công khai, KHÔNG phải Client secret. Lưu xong **Redeploy**.
3. Supabase → **Authentication → Sign In / Providers → Google**: dán cùng Client ID vào ô **Client IDs** (Authorized Client IDs). Giữ nguyên Client ID và Client secret đang có. Bấm Save.
4. Thử: mở web bằng Chrome hoặc Safari, bấm Đăng nhập. Nút Google giờ là nút của Google, bấm vào hiện cửa sổ nhỏ chọn tài khoản, không chuyển sang trang supabase.co.
5. Chạy ổn vài ngày rồi mới: Google Auth Platform → **Branding** → xóa `wrtldqgjblwioejgcoir.supabase.co` khỏi Authorized domains → bấm xin duyệt thương hiệu lại. (Xóa rồi thì cách đăng nhập Google cũ qua supabase.co không chạy nữa; web chỉ dùng cách cũ khi nút mới không tải được.)

## Bật điểm (30/11/2026)

Làm đúng thứ tự, bước 1 xong mới tới bước 2. Chưa bật thì web chạy như cũ (không tính điểm), chỉ đổi cách viết bài: tóm tắt trước, chương nào bấm mới viết.

1. Supabase → **SQL Editor** → dán toàn bộ `supabase/schema.sql` → **Run**. Chạy lại cả file không sao. Phần mới tạo 5 bảng `credits`, `credit_log`, `unlocks`, `buy_interest`, `ai_cache` (bài tóm tắt và chương đã viết, để đọc lại không gọi AI) và các hàm `points_…`.
2. Vercel → **Settings → Environment Variables** → thêm `POINTS_ON` = `1` → Save → **Redeploy**.
3. Kiểm: mở https://tu-chieu.vercel.app/api/config phải thấy `"points":true`. Đăng nhập: cạnh nút Tài khoản hiện "100 điểm", có thông báo "Bạn là người thứ 1". Từ người thứ 101 trở đi được 0 điểm (vẫn đọc miễn phí tóm tắt và 1 chương mỗi lá số). Muốn đổi số người hoặc số điểm tặng: sửa hàm `points_welcome` (hai chỗ `n <= 100`, `100`) và `points_left`.
4. Tắt nhanh khi có sự cố: xóa `POINTS_ON` (hoặc đặt `0`) rồi Redeploy. Điểm của mọi người vẫn giữ nguyên trong Supabase.

Đổi giá: sửa hàm `points_cost` trong `schema.sql` rồi chạy lại. Nhớ sửa cả bảng giá hiện cho người dùng trong `points.js` (hàm `info`, mảng `TAGS`) và mục 7 của `dieu-khoan.html`.

Xem tình hình (SQL Editor, chỉ số đếm, không đọc nội dung ai hỏi gì):
```sql
select count(*) nguoi, sum(granted) da_tang, sum(balance) con_lai from public.credits;
select reason, count(*) lan, -sum(delta) diem from public.credit_log where delta <= 0 group by reason order by diem desc;
select ref chuong, count(*) from public.credit_log where reason = 'chuong' group by ref order by 2 desc;
select count(*) het_diem from public.credits where balance < 3;
select count(*) muon_mua_them from public.buy_interest;
```
Mã chủ trang (`OWNER_CODE`) không tốn điểm.

## Bật thông báo mỗi ngày (30/11/2026)

1. Supabase → SQL Editor → dán lại toàn bộ `supabase/schema.sql` → Run (chạy lại nhiều lần không sao, có thêm bảng `push_subs`).
2. Supabase → Project Settings → API Keys → chép khóa **secret** (sb_secret_…). Vercel → Settings → Environment Variables → thêm `SUPABASE_SECRET_KEY` = khóa đó, tích Production. Khóa này chỉ nằm trong Vercel, không dán vào chat hay code.
3. Redeploy một lần, rồi mở `https://tu-chieu.vercel.app/api/push-keys?code=OWNER_CODE_CỦA_BẠN`. Trang hiện 3 dòng: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `CRON_SECRET`. Thêm cả 3 vào Vercel (tích Production). Chỉ làm một lần; đổi khóa VAPID thì mọi người phải bật nhắc lại.
4. Redeploy lần nữa.
5. Thử: mở trang trên điện thoại → mục Hôm nay → bấm "Nhắc tôi mỗi ngày" → cho phép thông báo → sẽ có một thông báo thử ngay.
   - Android (Chrome): dùng được ngay.
   - iPhone: phải mở bằng Safari → Chia sẻ → Thêm vào màn hình chính, rồi mở Tứ Chiếu từ biểu tượng đó mới bật được.
6. Giờ gửi nằm trong `vercel.json`: sáng 23:00 UTC (6h sáng VN), tối 14:00 UTC (21h VN). Gói Hobby của Vercel có thể gửi trễ tới gần 1 tiếng.
7. Xem cron chạy: Vercel → Settings → Cron Jobs. Bấm "Run" để gửi thử cho tất cả.

## Xem người dùng đi tới bước nào (17/12/2026)

Chạy lại `supabase/schema.sql` là có bảng `buoc_dem`. Máy của bạn: mở https://tu-chieu.vercel.app/?khongdem=1 một lần trên từng trình duyệt để khỏi đếm chính mình (`?khongdem=0` để đếm lại).

Mỗi trình duyệt tính một lần mỗi ngày cho mỗi bước, nên đây là số lượt người trong ngày, không phải số người khác nhau trong cả tuần.

```sql
-- 14 ngày gần nhất, theo từng bước
select buoc, sum(n) tong, sum(n) filter (where may = 'dt') dien_thoai, sum(n) filter (where may = 'mt') may_tinh
from public.buoc_dem where ngay > current_date - 14 group by buoc order by tong desc;
```
mo mở trang · lap lập lá số · bon đọc tới bốn câu · doc đọc xong luận giải · dn đăng nhập · chuong mở chương · hoi hỏi · homnay mở Hôm nay · ke kể nghe · cham chấm điểm ngày · story tạo ảnh story · nhac bấm nhắc mỗi ngày · lai1 quay lại ngày hôm sau · lai7 sau 2 đến 7 ngày · lai30 sau 8 đến 30 ngày.

Người đã đăng nhập và tự đồng ý (không có câu hỏi hay lời kể):

```sql
-- từng người: dùng mấy ngày, tới những bước nào
select u.email, count(distinct b.ngay) so_ngay, min(b.ngay) ngay_dau, max(b.ngay) ngay_cuoi, string_agg(distinct b.buoc, ', ') cac_buoc
from public.buoc_nguoi b join auth.users u on u.id = b.user_id group by u.email order by ngay_cuoi desc;
```
