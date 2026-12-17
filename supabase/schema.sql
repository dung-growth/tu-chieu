-- Tứ Chiếu: bảng lưu lá số theo tài khoản. Dán toàn bộ vào Supabase → SQL Editor → Run (chạy một lần).
create table if not exists public.charts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  ckey text not null,                 -- khóa nhận diện lá số (tên, ngày, giờ, nơi sinh, giới tính)
  name text,
  data jsonb not null,                -- thông tin để lập lại lá số (ngày giờ, nơi sinh…), không lưu bài AI
  updated_at timestamptz not null default now(),
  unique (user_id, ckey)
);
alter table public.charts enable row level security;
-- mỗi người chỉ thấy và sửa được lá số của chính mình
drop policy if exists "charts_own" on public.charts;
create policy "charts_own" on public.charts for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
create index if not exists charts_user_updated on public.charts (user_id, updated_at desc);

-- Lưu thời điểm người dùng đồng ý chính sách bảo mật (để chứng minh khi cần)
create table if not exists public.profiles (
  id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  consent_version text,
  consent_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
drop policy if exists "profiles_own" on public.profiles;
create policy "profiles_own" on public.profiles for all to authenticated
  using (auth.uid() = id) with check (auth.uid() = id);

-- Người dùng tự xóa tài khoản: xóa trong auth.users, các bảng trên tự xóa theo (on delete cascade)
create or replace function public.delete_me() returns void
language sql security definer set search_path = '' as $$
  delete from auth.users where id = auth.uid();
$$;
revoke all on function public.delete_me() from public, anon;
grant execute on function public.delete_me() to authenticated;

-- Cấp quyền cho người đã đăng nhập dùng hai bảng (dự án Supabase mới không tự cấp).
-- Quyền thật vẫn do các policy ở trên giới hạn: mỗi người chỉ đụng được dòng của mình.
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.charts to authenticated;
grant select, insert, update, delete on public.profiles to authenticated;

-- Lịch sử hỏi (bài đọc, hỏi đáp, Kỳ Môn, Kinh Dịch) và lời kể nếu người dùng bật đồng bộ
create table if not exists public.readings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  lid text not null,                  -- mã do trình duyệt tạo, để không lưu trùng
  ckey text,                          -- lá số lúc hỏi
  chart_name text,
  kind text not null,                 -- tong | hoi | qm | kd | ke
  question text,
  answer text,
  meta jsonb,
  created_at timestamptz not null default now(),
  unique (user_id, lid)
);
alter table public.readings enable row level security;
drop policy if exists "readings_own" on public.readings;
create policy "readings_own" on public.readings for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
create index if not exists readings_user_created on public.readings (user_id, created_at desc);
grant select, insert, update, delete on public.readings to authenticated;

-- Lựa chọn lưu trữ của từng người (và thời điểm chọn, để chứng minh đồng ý)
alter table public.profiles add column if not exists save_readings boolean;
alter table public.profiles add column if not exists save_readings_at timestamptz;
alter table public.profiles add column if not exists sync_ke boolean;
alter table public.profiles add column if not exists sync_ke_at timestamptz;

-- ============================================================
-- ĐIỂM (thêm 30/11/2026). Chạy lại cả file vẫn an toàn.
-- 100 người đăng nhập đầu tiên được tặng 100 điểm, người sau không được tặng.
-- Miễn phí cho 2 lá số đầu của mỗi tài khoản (của mình + 1 người): tóm tắt và 1 chương tự chọn mỗi lá số. Lá số thứ 3 trở đi tốn điểm.
-- Điểm là quà tặng, không mua bán, không đổi ra tiền.
-- Bảng giá nằm ở hàm points_cost bên dưới: sửa giá thì sửa ở đó rồi chạy lại.
-- Người dùng chỉ ĐỌC được điểm của mình; cộng trừ chỉ đi qua các hàm bên dưới.
-- ============================================================
create table if not exists public.credits (
  user_id uuid primary key references auth.users(id) on delete cascade,
  balance int not null default 0 check (balance >= 0),
  rank int,                                -- người thứ mấy nhận quà
  granted int not null default 0,          -- số điểm được tặng lúc đầu
  created_at timestamptz not null default now()
);
create table if not exists public.credit_log (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  delta int not null,                      -- + là cộng, - là trừ, 0 là dùng miễn phí
  reason text not null,                    -- qua | tong | hoi | ky | sau | hop | chuong | full | ke
  ckey text,                               -- lá số
  ref text,                                -- chương nào
  created_at timestamptz not null default now()
);
create index if not exists credit_log_user on public.credit_log (user_id, created_at desc);
create table if not exists public.unlocks (
  user_id uuid not null references auth.users(id) on delete cascade,
  ckey text not null,
  chapter text not null,
  free boolean not null default false,     -- chương miễn phí của lá số này
  created_at timestamptz not null default now(),
  primary key (user_id, ckey, chapter)
);
create table if not exists public.buy_interest (
  user_id uuid primary key references auth.users(id) on delete cascade,
  times int not null default 1,            -- bấm "Muốn mua thêm" mấy lần
  balance int,
  first_at timestamptz not null default now(),
  last_at timestamptz not null default now()
);
-- Bài AI đã viết cho từng người (tóm tắt, từng chương): đọc lại thì trả bản này, không gọi AI lần nữa, không tốn điểm
create table if not exists public.ai_cache (
  user_id uuid not null references auth.users(id) on delete cascade,
  ckey text not null,
  kind text not null,                      -- tong | ch:<chương>
  text text not null,
  first_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, ckey, kind)
);
alter table public.ai_cache enable row level security;
drop policy if exists "ai_cache_read_own" on public.ai_cache;
create policy "ai_cache_read_own" on public.ai_cache for select to authenticated using (auth.uid() = user_id);
revoke all on public.ai_cache from anon, authenticated;
grant select on public.ai_cache to authenticated;
alter table public.credits enable row level security;
alter table public.credit_log enable row level security;
alter table public.unlocks enable row level security;
alter table public.buy_interest enable row level security;
drop policy if exists "credits_read_own" on public.credits;
create policy "credits_read_own" on public.credits for select to authenticated using (auth.uid() = user_id);
drop policy if exists "credit_log_read_own" on public.credit_log;
create policy "credit_log_read_own" on public.credit_log for select to authenticated using (auth.uid() = user_id);
drop policy if exists "unlocks_read_own" on public.unlocks;
create policy "unlocks_read_own" on public.unlocks for select to authenticated using (auth.uid() = user_id);
revoke all on public.credits, public.credit_log, public.unlocks, public.buy_interest from anon, authenticated;
grant select on public.credits, public.credit_log, public.unlocks to authenticated;

-- Tặng điểm lần đầu (gọi nhiều lần không sao, chỉ tặng một lần)
create or replace function public.points_welcome() returns json
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); r public.credits; n int;
begin
  if uid is null then raise exception 'need_login'; end if;
  select * into r from public.credits where user_id = uid;
  if found then return json_build_object('balance', r.balance, 'rank', r.rank, 'granted', r.granted, 'new', false); end if;
  perform pg_advisory_xact_lock(4247001);           -- xếp hàng để đếm thứ tự cho đúng
  select * into r from public.credits where user_id = uid;
  if found then return json_build_object('balance', r.balance, 'rank', r.rank, 'granted', r.granted, 'new', false); end if;
  select coalesce(max(rank), 0) + 1 into n from public.credits;
  insert into public.credits (user_id, balance, rank, granted)
    values (uid, case when n <= 100 then 100 else 0 end, n, case when n <= 100 then 100 else 0 end)
    returning * into r;
  if r.granted > 0 then insert into public.credit_log (user_id, delta, reason) values (uid, r.granted, 'qua'); end if;
  return json_build_object('balance', r.balance, 'rank', r.rank, 'granted', r.granted, 'new', true);
end $$;

-- Còn bao nhiêu suất 100 điểm (ai cũng xem được, để hiện trên trang)
create or replace function public.points_left() returns int
language sql security definer set search_path = '' as $$
  select greatest(0, 100 - count(*))::int from public.credits where rank <= 100;
$$;

-- Lá số này có nằm trong 2 lá số miễn phí của tài khoản không (2 lá số đầu tiên đã đọc tóm tắt hoặc mở chương miễn phí)
create or replace function public.points_free_chart(uid uuid, p_ckey text) returns boolean
language sql stable security definer set search_path = '' as $$
  with seen as (
    select ckey, min(t) t from (
      select ckey, first_at t from public.ai_cache where user_id = uid and kind = 'tong'
      union all select ckey, created_at from public.unlocks where user_id = uid and free) x
    group by ckey)
  select exists (select 1 from (select ckey from seen order by t limit 2) f where f.ckey = p_ckey)
      or (select count(*) from seen) < 2;
$$;
revoke all on function public.points_free_chart(uuid, text) from public, anon, authenticated;

-- BẢNG GIÁ. Trả về số điểm sẽ trừ, hoặc báo lỗi nếu không được làm.
create or replace function public.points_cost(uid uuid, p_reason text, p_ckey text, p_ref text) returns int
language plpgsql security definer set search_path = '' as $$
declare n int; total int; locked int; free_left boolean;
begin
  case p_reason
    when 'hoi' then return 2;                 -- hỏi một câu, gieo quẻ, Kỳ Môn hỏi việc
    when 'ky' then return 3;                  -- giải thích kỹ hơn
    when 'sau', 'hop' then                    -- luận sâu 10: Human Design (ref hd), Kỳ Môn mệnh bàn (ref qm-menh); Hợp nhau 25 (ref hop:…). Đã viết thì đọc lại 0
      if exists (select 1 from public.ai_cache where user_id = uid and ckey is not distinct from p_ckey and kind = p_ref) then return 0; end if;
      return case when p_reason = 'hop' then 25 else 10 end;
    when 'tong' then                          -- bài tóm tắt: "Viết lại" 10; 2 lá số đầu của tài khoản miễn phí, lá số thứ 3 trở đi 5
      if p_ref = 'viet-lai' then return 10; end if;
      if exists (select 1 from public.ai_cache where user_id = uid and ckey = p_ckey and kind = 'tong') then return 0; end if;
      return case when public.points_free_chart(uid, p_ckey) then 0 else 5 end;
    when 'ke' then                            -- Kể nghe: lần đầu mỗi ngày miễn phí, sau đó 1, tối đa 10
      select count(*) into n from public.credit_log where user_id = uid and reason = 'ke'
        and (created_at at time zone 'Asia/Ho_Chi_Minh')::date = (now() at time zone 'Asia/Ho_Chi_Minh')::date;
      if n >= 10 then raise exception 'ke_max'; end if;
      return case when n < 1 then 0 else 1 end;
    when 'chuong' then                        -- một chương: đã mở thì 0, chương miễn phí đầu tiên 0, còn lại 5
      if p_ckey is null or p_ref is null then raise exception 'bad_chapter'; end if;
      if exists (select 1 from public.unlocks where user_id = uid and ckey = p_ckey and chapter = p_ref) then return 0; end if;
      free_left := not exists (select 1 from public.unlocks where user_id = uid and ckey = p_ckey and free)
        and public.points_free_chart(uid, p_ckey);
      return case when free_left then 0 else 5 end;
    when 'full' then                          -- mở hết: 5 điểm mỗi chương còn khóa, tối đa 25
      if p_ckey is null or p_ref is null then raise exception 'bad_chapter'; end if;
      select count(*) into total from unnest(string_to_array(p_ref, ',')) c(k)
        where not exists (select 1 from public.unlocks u where u.user_id = uid and u.ckey = p_ckey and u.chapter = c.k);
      free_left := not exists (select 1 from public.unlocks where user_id = uid and ckey = p_ckey and free)
        and public.points_free_chart(uid, p_ckey);
      locked := greatest(0, total - case when free_left then 1 else 0 end);
      return least(25, 5 * locked);
    else raise exception 'bad_reason';
  end case;
end $$;
revoke all on function public.points_cost(uuid, text, text, text) from public, anon, authenticated;

-- Xem trước: tốn bao nhiêu, còn bao nhiêu (không trừ)
create or replace function public.points_quote(p_reason text, p_ckey text default null, p_ref text default null) returns json
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); c int; b int;
begin
  if uid is null then raise exception 'need_login'; end if;
  perform public.points_welcome();
  c := public.points_cost(uid, p_reason, p_ckey, p_ref);
  select balance into b from public.credits where user_id = uid;
  return json_build_object('cost', c, 'balance', b, 'ok', b >= c);
end $$;

-- Trừ điểm (máy chủ gọi khi AI đã bắt đầu trả lời). Không đủ điểm thì không trừ, báo ok = false.
create or replace function public.points_spend(p_reason text, p_ckey text default null, p_ref text default null) returns json
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); c int; b int; free_left boolean;
begin
  if uid is null then raise exception 'need_login'; end if;
  perform public.points_welcome();
  select balance into b from public.credits where user_id = uid for update;   -- khóa dòng: hai lần bấm cùng lúc không trừ lố
  c := public.points_cost(uid, p_reason, p_ckey, p_ref);
  if b < c then return json_build_object('ok', false, 'cost', c, 'balance', b); end if;
  if p_reason = 'chuong' and not exists (select 1 from public.unlocks where user_id = uid and ckey = p_ckey and chapter = p_ref) then
    insert into public.unlocks (user_id, ckey, chapter, free) values (uid, p_ckey, p_ref, c = 0);
  elsif p_reason = 'full' then
    free_left := not exists (select 1 from public.unlocks where user_id = uid and ckey = p_ckey and free)
      and public.points_free_chart(uid, p_ckey);
    insert into public.unlocks (user_id, ckey, chapter, free)
      select uid, p_ckey, k, false from unnest(string_to_array(p_ref, ',')) k on conflict do nothing;
  end if;
  update public.credits set balance = balance - c where user_id = uid returning balance into b;
  insert into public.credit_log (user_id, delta, reason, ckey, ref) values (uid, -c, p_reason, p_ckey, case when p_reason = 'full' then null else p_ref end);
  return json_build_object('ok', true, 'cost', c, 'balance', b);
end $$;

-- Tình trạng điểm của tôi với một lá số
create or replace function public.points_me(p_ckey text default null) returns json
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); w json;
begin
  if uid is null then raise exception 'need_login'; end if;
  w := public.points_welcome();
  return json_build_object('balance', (select balance from public.credits where user_id = uid), 'rank', w->'rank', 'granted', w->'granted', 'new', w->'new',
    'unlocked', coalesce((select json_agg(chapter) from public.unlocks where user_id = uid and ckey = p_ckey), '[]'::json),
    'freeUsed', exists (select 1 from public.unlocks where user_id = uid and ckey = p_ckey and free)
      or not public.points_free_chart(uid, p_ckey),
    'tongCost', public.points_cost(uid, 'tong', p_ckey, null),
    'keToday', (select count(*) from public.credit_log where user_id = uid and reason = 'ke'
      and (created_at at time zone 'Asia/Ho_Chi_Minh')::date = (now() at time zone 'Asia/Ho_Chi_Minh')::date),
    'wanted', exists (select 1 from public.buy_interest where user_id = uid));
end $$;

-- Bài đã lưu (máy chủ gọi trước khi viết mới)
create or replace function public.points_cache_get(p_ckey text, p_kind text) returns text
language sql security definer set search_path = '' as $$
  select text from public.ai_cache where user_id = auth.uid() and ckey = p_ckey and kind = p_kind;
$$;
-- Lưu bài vừa viết (máy chủ gọi khi AI viết xong). Chương chỉ lưu được khi đã mở; Human Design, Kỳ Môn mệnh bàn, Hợp nhau chỉ khi đã trả điểm.
create or replace function public.points_cache_put(p_ckey text, p_kind text, p_text text) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'need_login'; end if;
  if not (p_kind = 'tong'
    or (p_kind like 'ch:%' and exists (select 1 from public.unlocks where user_id = uid and ckey = p_ckey and chapter = substr(p_kind, 4)))
    or (p_kind in ('hd', 'qm-menh') and exists (select 1 from public.credit_log where user_id = uid and reason = 'sau' and ref = p_kind and ckey is not distinct from p_ckey))
    or (p_kind like 'hop:%' and exists (select 1 from public.credit_log where user_id = uid and reason = 'hop' and ref = p_kind))) then raise exception 'bad_kind'; end if;
  insert into public.ai_cache (user_id, ckey, kind, text) values (uid, p_ckey, p_kind, left(p_text, 30000))
  on conflict (user_id, ckey, kind) do update set text = excluded.text, updated_at = now();
end $$;

-- Bấm "Muốn mua thêm": ghi lại để biết bao nhiêu người sẵn sàng trả tiền
create or replace function public.points_want_more() returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'need_login'; end if;
  insert into public.buy_interest (user_id, balance) values (uid, (select balance from public.credits where user_id = uid))
  on conflict (user_id) do update set times = public.buy_interest.times + 1, last_at = now(), balance = excluded.balance;
end $$;

revoke all on function public.points_welcome(), public.points_quote(text, text, text), public.points_spend(text, text, text),
  public.points_me(text), public.points_want_more(), public.points_left(), public.points_cache_get(text, text), public.points_cache_put(text, text, text) from public, anon;
grant execute on function public.points_welcome(), public.points_quote(text, text, text), public.points_spend(text, text, text),
  public.points_me(text), public.points_want_more(), public.points_cache_get(text, text), public.points_cache_put(text, text, text) to authenticated;
grant execute on function public.points_left() to anon, authenticated;

-- Xem nhanh tình hình (chạy riêng trong SQL Editor khi cần, không đọc nội dung ai hỏi gì):
--   select count(*) nguoi, sum(granted) da_tang, sum(balance) con_lai from public.credits;
--   select reason, count(*) lan, -sum(delta) diem from public.credit_log where delta <= 0 group by reason order by diem desc;
--   select count(*) muon_mua_them from public.buy_interest;
--   select ref chuong, count(*) from public.credit_log where reason = 'chuong' group by ref order by 2 desc;

-- ============================================================
-- THÔNG BÁO MỖI SÁNG / TỐI (30/11/2026). Chỉ máy chủ đọc ghi (khóa secret), trình duyệt không đụng trực tiếp.
-- Mỗi trình duyệt bật thông báo là một dòng: địa chỉ nhận, giọng (yen/vui), câu nhắc 14 ngày tới do trình duyệt tính sẵn.
-- Tắt thông báo hoặc trình duyệt báo hết hạn thì dòng bị xóa.
-- ============================================================
create table if not exists public.push_subs (
  endpoint text primary key,
  keys jsonb not null,                       -- p256dh, auth của trình duyệt
  skin text not null default 'yen',
  lines jsonb not null default '{}'::jsonb,  -- {"2026-12-01": "câu sáng", ...}
  evening boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.push_subs enable row level security;
revoke all on public.push_subs from anon, authenticated;
grant select, insert, update, delete on public.push_subs to service_role; -- máy chủ gửi thông báo (17/12/2026: thiếu dòng này thì gửi bị lỗi 403)

-- ============================================================
-- ĐẾM TỪNG BƯỚC (17/12/2026). Chỉ là con số cộng dồn theo ngày: không tên, không tài khoản, không địa chỉ mạng, không ngày sinh.
-- Mỗi trình duyệt tự báo tối đa một lần mỗi ngày cho mỗi bước (do-buoc.js). Bảng buoc_dem không nối được các bước của cùng một người.
-- ============================================================
create table if not exists public.buoc_dem (
  ngay date not null,
  buoc text not null,
  may text not null,              -- 'dt' điện thoại, 'mt' máy tính
  n integer not null default 0,
  primary key (ngay, buoc, may)
);
alter table public.buoc_dem enable row level security;
revoke all on public.buoc_dem from anon, authenticated;
-- Người đã đăng nhập và TỰ ĐÁNH DẤU đồng ý (profiles.track_ok) thì ghi thêm: tài khoản nào, ngày nào, tới bước nào. Không ghi câu hỏi hay lời kể.
-- Tắt đồng ý thì trình duyệt xóa hết dòng cũ; xóa tài khoản thì tự xóa theo; quá 180 ngày thì tự xóa.
alter table public.profiles add column if not exists track_ok boolean;
alter table public.profiles add column if not exists track_at timestamptz;
create table if not exists public.buoc_nguoi (
  user_id uuid not null references auth.users(id) on delete cascade,
  ngay date not null,
  buoc text not null,
  may text not null,
  primary key (user_id, ngay, buoc)
);
create index if not exists buoc_nguoi_ngay on public.buoc_nguoi (ngay);
alter table public.buoc_nguoi enable row level security;
revoke all on public.buoc_nguoi from anon, authenticated;
drop policy if exists "buoc_nguoi_xem" on public.buoc_nguoi;
create policy "buoc_nguoi_xem" on public.buoc_nguoi for select to authenticated using (auth.uid() = user_id);
drop policy if exists "buoc_nguoi_xoa" on public.buoc_nguoi;
create policy "buoc_nguoi_xoa" on public.buoc_nguoi for delete to authenticated using (auth.uid() = user_id);
grant select, delete on public.buoc_nguoi to authenticated;
create or replace function public.dem(p_buoc text, p_may text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_may not in ('dt', 'mt') or p_buoc not in ('mo', 'lap', 'bon', 'doc', 'dn', 'chuong', 'hoi', 'homnay', 'ke', 'cham', 'story', 'nhac', 'lai1', 'lai7', 'lai30') then return; end if;
  insert into public.buoc_dem as b (ngay, buoc, may, n) values ((now() at time zone 'Asia/Ho_Chi_Minh')::date, p_buoc, p_may, 1)
  on conflict (ngay, buoc, may) do update set n = b.n + 1;
  if auth.uid() is not null and exists (select 1 from public.profiles p where p.id = auth.uid() and p.track_ok) then
    insert into public.buoc_nguoi (user_id, ngay, buoc, may) values (auth.uid(), (now() at time zone 'Asia/Ho_Chi_Minh')::date, p_buoc, p_may) on conflict do nothing;
    delete from public.buoc_nguoi where ngay < current_date - 180;
  end if;
end $$;
revoke all on function public.dem(text, text) from public;
grant execute on function public.dem(text, text) to anon, authenticated;
