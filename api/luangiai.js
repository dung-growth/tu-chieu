// Vercel Serverless Function: POST /api/luangiai
// Nhận dữ liệu lá số từ trang, gọi AI bằng khóa của chủ trang, trả bài luận về dần dần.
// Gọi lần lượt từng nguồn AI; nguồn trước hết lượt, lỗi hoặc quá lâu chưa trả lời thì tự chuyển sang nguồn sau.
//
// Biến môi trường trên Vercel (Settings → Environment Variables):
//   GEMINI_API_KEY      khóa tạo ở aistudio.google.com (cần ít nhất một trong hai khóa)
//   GEMINI_MODEL        (tùy chọn) mặc định gemini-3-flash-preview
//   OPENROUTER_API_KEY  khóa tạo ở openrouter.ai → Keys; dùng các model miễn phí làm dự phòng
//   OPENROUTER_MODELS   (tùy chọn) danh sách model, cách nhau bằng dấu phẩy, theo thứ tự ưu tiên.
//                       Mặc định (11/2026): nvidia/nemotron-3.5-super-vl:free,nvidia/nemotron-3-ultra-550b-a55b:free,google/gemma-4-31b-it:free,openrouter/free
//                       openrouter/free cuối cùng: OpenRouter tự chọn một model miễn phí còn rảnh.
//   AI_ORDER            (tùy chọn) "gemini" (mặc định: Gemini trước) hoặc "openrouter" (OpenRouter trước)
//   ACCESS_CODE         (tùy chọn) mã truy cập; nếu đặt thì chỉ ai nhập đúng mã mới dùng được AI
//   RATE_LIMIT_PER_HOUR (tùy chọn) số lượt tối đa mỗi IP mỗi giờ, mặc định 8
//   OWNER_CODE          (tùy chọn) mã của chủ trang; nhập mã này vào ô "Mã truy cập" thì không bị giới hạn lượt, không tốn điểm
//   POINTS_ON           đặt "1" để bật tính điểm (chạy supabase/schema.sql phần ĐIỂM trước). Cần SUPABASE_URL, SUPABASE_ANON_KEY

import { askRules, hdRules, thayRules, qmHoiRules, qmMenhRules, keRules, summaryRules, chapterRules, hopRules, CHAPTERS, FOCUS, STYLE, SUG } from '../prompt.js';

// ===== Điểm =====
// Loại việc suy ra từ yêu cầu (máy chủ tự xác định, không tin con số trình duyệt gửi lên). Bảng giá nằm trong SQL (points_cost).
// Hợp nhau nhận theo nội dung (có dữ liệu người thứ hai), không chỉ theo nhãn, để không đổi nhãn mà trả giá câu hỏi thường
const HOP_RE = /SO SÁNH ĐỘ HỢP|người thứ hai/i;
export function reasonOf(b) {
  const brief = String(b.brief || '');
  if (b.action === 'unlock_all') return 'full';
  if (b.mode === 'ke') return 'ke';
  if (b.mode === 'chuong') return 'chuong';
  if (b.mode === 'hd') return 'sau';
  if (b.mode === 'qm-menh') return 'sau';
  if (b.mode === 'qm-hoi') return b.long ? 'ky' : 'hoi';
  if (HOP_RE.test(brief) || HOP_RE.test(String(b.question || ''))) return 'hop';
  if (b.question) return b.que ? (b.long ? 'ky' : 'hoi') : b.style !== 'thay' ? 'ky' : 'hoi';
  return 'tong';
}
const FREE_ANON = new Set(['tong', 'ke']); // chưa đăng nhập vẫn dùng được (giới hạn theo IP)
const pointsOn = () => process.env.POINTS_ON === '1' && !!process.env.SUPABASE_URL && !!process.env.SUPABASE_ANON_KEY;
async function rpc(fn, args, token) {
  const r = await fetch(process.env.SUPABASE_URL.replace(/\/$/, '') + '/rest/v1/rpc/' + fn, { method: 'POST',
    headers: { apikey: process.env.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify(args) });
  const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch (e) {}
  if (!r.ok) { const m = (j && (j.message || j.msg)) || t || ''; throw Object.assign(new Error(m), { status: r.status, code: /need_login/.test(m) || r.status === 401 ? 'login' : /ke_max/.test(m) ? 'ke_max' : 'rpc' }); }
  return j;
}
const keAnon = new Map(); // Kể nghe của người chưa đăng nhập: đếm theo IP trong ngày (tương đối, máy chủ khởi động lại là đếm lại)
const LOGIN_MSG = 'Đăng nhập để dùng. 100 người đầu tiên được tặng 100 điểm.';
const NEED_MSG = (c, b) => `Cần ${c} điểm, bạn còn ${b} điểm.`;

const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3-flash-preview';
const OR_MODELS = (process.env.OPENROUTER_MODELS || 'nvidia/nemotron-3.5-super-vl:free,nvidia/nemotron-3-ultra-550b-a55b:free,google/gemma-4-31b-it:free,openrouter/free')
  .split(',').map(s => s.trim()).filter(Boolean);
const FIRST_TEXT_TIMEOUT = Number(process.env.AI_FIRST_TIMEOUT_MS || 25000); // chờ chữ đầu tiên tối đa 25 giây rồi chuyển nguồn khác
const LIMIT = Number(process.env.RATE_LIMIT_PER_HOUR || 8);
const hits = new Map(); // đếm lượt theo IP (tương đối: máy chủ khởi động lại là đếm lại)
const clip = (s, n) => String(s || '').slice(0, n);

// Tên dễ đọc để hiện dưới câu trả lời
const prettyName = id => /gemini/i.test(id) ? 'Gemini' : /gemma-4-31b/i.test(id) ? 'Gemma 4 31B' : /gemma/i.test(id) ? 'Gemma'
  : /nemotron-3\.5-super/i.test(id) ? 'Nemotron 3.5 Super' : /nemotron-3-ultra/i.test(id) ? 'Nemotron 3 Ultra' : /nemotron/i.test(id) ? 'Nemotron'
  : id === 'openrouter/free' ? 'model miễn phí OpenRouter tự chọn' : id.split('/').pop().replace(/:free$/, '');

// Danh sách nguồn theo thứ tự thử
function providers() {
  const g = process.env.GEMINI_API_KEY ? [{ kind: 'gemini', model: GEMINI_MODEL }] : [];
  const o = process.env.OPENROUTER_API_KEY ? OR_MODELS.map(m => ({ kind: 'openrouter', model: m })) : [];
  return process.env.AI_ORDER === 'openrouter' ? [...o, ...g] : [...g, ...o];
}

// Đọc luồng SSE, trả về từng mẩu chữ
async function* sse(body) {
  const reader = body.getReader(), dec = new TextDecoder(); let buf = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true }).replace(/\r\n/g, '\n');
    let i;
    while ((i = buf.indexOf('\n\n')) >= 0) {
      const chunk = buf.slice(0, i); buf = buf.slice(i + 2);
      for (const line of chunk.split('\n')) if (line.startsWith('data:')) yield line.slice(5).trim();
    }
  }
}

// Bỏ phần "suy nghĩ" mà một số model in ra giữa <think> … </think>
function thinkFilter() {
  let inThink = false, pending = '';
  return piece => {
    let s = pending + piece, out = ''; pending = '';
    for (;;) {
      if (inThink) { const e = s.indexOf('</think>'); if (e < 0) { pending = s.slice(-8); return out; } s = s.slice(e + 8); inThink = false; }
      const b = s.indexOf('<think>');
      if (b < 0) { const keep = s.lastIndexOf('<'); if (keep >= 0 && s.length - keep < 8) { pending = s.slice(keep); s = s.slice(0, keep); } return out + s; }
      out += s.slice(0, b); s = s.slice(b + 7); inThink = true;
    }
  };
}

// Gemini tính cả phần suy nghĩ vào maxOutputTokens: nghĩ nhiều là hết chỗ viết, câu trả lời bị cụt giữa chữ.
// Vì vậy bảo nghĩ ít, và cộng thêm một khoản riêng cho phần nghĩ.
const THINK_ROOM = Number(process.env.AI_THINK_ROOM || 8192);
const thinkCfg = model => /gemini-3/i.test(model) ? { thinkingConfig: { thinkingLevel: process.env.GEMINI_THINKING || 'low' } } : /gemini-2\.5/i.test(model) ? { thinkingConfig: { thinkingBudget: 1024 } } : {};

// Gọi một nguồn; ghi p.fin = lý do dừng ('' nếu luồng đứt mà không báo); trả về bộ sinh chữ, hoặc ném lỗi kèm mã HTTP
async function* callProvider(p, messages, maxTokens, signal) {
  p.fin = '';
  if (p.kind === 'gemini') {
    const contents = messages.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }));
    const goi = cfg => fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(p.model)}:streamGenerateContent?alt=sse`, {
      method: 'POST', signal,
      headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
      body: JSON.stringify({ contents, generationConfig: { maxOutputTokens: maxTokens + THINK_ROOM, temperature: 0.7, ...cfg } })
    });
    const cfg = thinkCfg(p.model); let r = await goi(cfg);
    if (r.status === 400 && cfg.thinkingConfig) { console.error('gemini 400, gọi lại không kèm mức suy nghĩ'); r = await goi({}); }
    if (!r.ok) { const t = await r.text().catch(() => ''); throw Object.assign(new Error('gemini ' + r.status + ' ' + t.slice(0, 300)), { status: r.status }); }
    for await (const d of sse(r.body)) {
      let ev; try { ev = JSON.parse(d); } catch { continue; }
      if (ev.error) throw Object.assign(new Error('gemini stream error'), { mid: true });
      if (ev.candidates?.[0]?.finishReason) p.fin = ev.candidates[0].finishReason;
      for (const part of ev.candidates?.[0]?.content?.parts || []) if (part.text && !part.thought) yield part.text;
    }
    return;
  }
  // OpenRouter: kiểu kết nối giống OpenAI
  const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST', signal,
    headers: { 'content-type': 'application/json', 'authorization': 'Bearer ' + process.env.OPENROUTER_API_KEY,
      'HTTP-Referer': 'https://tu-chieu.vercel.app', 'X-Title': 'Tu Chieu' },
    body: JSON.stringify({ model: p.model, messages, stream: true, max_tokens: maxTokens + THINK_ROOM / 2, temperature: 0.7, reasoning: { effort: 'low' } }) // model biết suy nghĩ (Nemotron…) thì nghĩ ngắn để trả lời sớm
  });
  if (!r.ok) { const t = await r.text().catch(() => ''); throw Object.assign(new Error('openrouter ' + p.model + ' ' + r.status + ' ' + t.slice(0, 300)), { status: r.status }); }
  const strip = thinkFilter();
  for await (const d of sse(r.body)) {
    if (d === '[DONE]') break;
    let ev; try { ev = JSON.parse(d); } catch { continue; }
    if (ev.error) throw Object.assign(new Error('openrouter stream error: ' + JSON.stringify(ev.error).slice(0, 200)), { mid: true });
    if (ev.choices?.[0]?.finish_reason) p.fin = ev.choices[0].finish_reason;
    const dl = ev.choices?.[0]?.delta || {}, c = dl.content; // không hiện phần suy nghĩ (delta.reasoning)
    if (c) { const s = strip(c); if (s) yield s; }
    else if (dl.reasoning || dl.reasoning_details) yield THINK; // báo là model vẫn đang chạy, chưa có chữ
  }
}

// Kỳ Môn hỏi việc: lượt đầu, hoặc người hỏi trả lời / hỏi thêm trên CÙNG một bàn
function qmThread(b, ctx, brief) {
  const first = [{ role: 'user', content: qmHoiRules(ctx, clip(b.question, 300), clip(b.topic, 40) || 'việc khác', !!b.long) + '\n\nDỮ LIỆU:\n' + brief }];
  const fu = clip(b.followup, 400).trim(); if (!fu) return first;
  const h = (Array.isArray(b.history) ? b.history : []).slice(-4);
  if (!h.length) return first;
  h.forEach((x, i) => { if (i) first.push({ role: 'user', content: clip(x.q, 400) }); first.push({ role: 'assistant', content: clip(x.a, 6000) || '...' }); });
  const asked = /\?\s*$/.test(String(h[h.length - 1].a || '').replace(/[*_\s]+$/g, ''));
  first.push({ role: 'user', content: `${asked ? 'Đây là câu trả lời cho câu bạn vừa hỏi lại' : 'Người hỏi nói thêm hoặc hỏi tiếp'}: "${fu}"
Câu hỏi gốc: "${clip(b.question, 300)}".
Cách trả lời lượt này:
- Ghép thông tin mới với câu hỏi gốc${asked ? ' và câu bạn vừa hỏi (ví dụ người hỏi đáp "đúng" nghĩa là xác nhận điều bạn vừa hỏi)' : ''}. Câu đầu nói nhận định giờ ra sao: rõ hơn, nghiêng về có hay không, hay đổi so với lượt trước.
- Chỉ đưa căn cứ MỚI trên bàn, hoặc một căn cứ cũ nhưng đọc lại theo thông tin mới. Không lặp lại các ý, câu, lời khuyên đã nói.
- Không dùng tiêu đề, không theo bố cục lượt trước. Viết 1–3 đoạn ngắn, tối đa khoảng 150 từ.
- Dùng ĐÚNG bàn ở trên, không lập bàn mới, không thêm dữ liệu ngoài bàn. Căn cứ để trong ngoặc.
- KHÔNG hỏi lại thêm câu nào. Nếu bàn không trả lời được ý mới này thì nói thẳng là bàn không cho thấy.
${STYLE}` });
  return first;
}

// Lý do một nguồn hỏng, viết cho người đọc
function whyFailed(e, p) {
  const st = e.status, m = String(e.message || '');
  if (e.timeout) return e.think ? `suy nghĩ quá ${Math.round(THINK_MAX_MS / 1000)} giây chưa viết ra chữ` : `quá ${Math.round(FIRST_TEXT_TIMEOUT / 1000)} giây chưa trả lời`;
  if (/trả về rỗng/.test(m)) return 'trả về rỗng';
  if (st === 429) return 'hết lượt';
  if (st === 401 || st === 403) return 'khóa sai hoặc chưa được bật';
  if (st === 402) return 'tài khoản hết tín dụng';
  if (st === 404 && p.kind === 'openrouter') return /data policy|privacy|No endpoints/i.test(m)
    ? 'chưa bật dùng model miễn phí trong openrouter.ai → Settings → Privacy' : 'model không còn trên OpenRouter, đổi OPENROUTER_MODELS';
  if (st === 404) return 'sai tên model';
  if (st === 400) return 'yêu cầu bị từ chối';
  if (e.mid) return 'báo lỗi giữa luồng';
  return st ? 'lỗi ' + st : 'không kết nối được';
}

const THINK = { think: true }; // dấu hiệu model đang suy nghĩ (chưa có chữ để hiện)
const THINK_MAX_MS = Number(process.env.AI_THINK_MAX_MS || 70000); // model đang suy nghĩ thì chờ chữ đầu tiên tối đa 70 giây
// Lấy mẩu chữ thật đầu tiên. Mỗi lần chờ tối đa FIRST_TEXT_TIMEOUT; model còn đang suy nghĩ thì chờ tiếp, tổng không quá THINK_MAX_MS
async function firstText_(gen) {
  const t0 = Date.now();
  for (;;) {
    const r = await firstPiece(gen, FIRST_TEXT_TIMEOUT);
    if (r.done || r.value !== THINK) return r;
    if (Date.now() - t0 > THINK_MAX_MS) throw Object.assign(new Error('timeout (suy nghĩ quá lâu)'), { timeout: true, think: true });
  }
}
// Lấy mẩu chữ đầu tiên, có hạn giờ
function firstPiece(gen, ms) {
  let timer;
  return Promise.race([gen.next(), new Promise((_, no) => { timer = setTimeout(() => no(Object.assign(new Error('timeout'), { timeout: true })), ms); })])
    .finally(() => clearTimeout(timer));
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Chỉ nhận POST.' });
  const list0 = providers();
  const code = String(req.headers['x-access-code'] || '');
  const owner = !!process.env.OWNER_CODE && code === process.env.OWNER_CODE;
  if (!owner && process.env.ACCESS_CODE && code !== process.env.ACCESS_CODE)
    return res.status(401).json({ error: 'Sai hoặc thiếu mã truy cập.' });
  if (!list0.length) { console.error('Chưa cài GEMINI_API_KEY hoặc OPENROUTER_API_KEY'); return res.status(500).json({ error: owner ? 'Chưa cài GEMINI_API_KEY hoặc OPENROUTER_API_KEY trên Vercel.' : 'Tứ Chiếu đang tạm nghỉ, bạn quay lại sau nhé.' }); }

  const b = req.body || {};
  // Điểm: xác định loại việc, ai đang dùng, đủ điểm không (chưa trừ; chỉ trừ khi AI đã có chữ đầu tiên)
  const reason = reasonOf(b), token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
  const pts = pointsOn() && !owner;
  const ckey = clip(b.ckey, 300) || null, chapter = reason === 'tong' ? (b.rewrite ? 'viet-lai' : null) : reason === 'sau' ? (b.mode === 'qm-menh' ? 'qm-menh' : 'hd') : reason === 'hop' ? 'hop:' + (clip(b.hopKey, 120).replace(/[^\w|.,:-]/g, '') || 'x') : reason === 'chuong' ? clip(b.chapter, 40) : reason === 'full' ? (Array.isArray(b.chapters) ? b.chapters : []).map(x => clip(x, 40)).filter(k => CHAPTERS.some(c => c.k === k)).join(',') : null;
  if (reason === 'chuong' && !CHAPTERS.some(c => c.k === chapter)) return res.status(400).json({ error: 'Không có chương này.' });
  const charge = pts && !!token;
  if ((reason === 'chuong' || reason === 'full' || reason === 'tong') && charge && !ckey) return res.status(400).json({ error: 'Thiếu lá số.' });
  // Tóm tắt và chương đã viết cho người này thì trả lại bản đã lưu: không gọi AI, không tốn điểm, không viết lại miễn phí được
  // Tóm tắt, chương, Human Design, Kỳ Môn mệnh bàn, Hợp nhau: viết rồi thì trả bản lưu
  const cacheKind = charge && ckey ? (reason === 'tong' ? 'tong' : reason === 'chuong' ? 'ch:' + chapter : reason === 'sau' || reason === 'hop' ? chapter : null) : null;
  if (cacheKind && !(reason === 'tong' && b.rewrite)) {
    try {
      const hit = await rpc('points_cache_get', { p_ckey: ckey, p_kind: cacheKind }, token);
      if (hit) { res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'X-Points-Cost': '0', 'X-Cached': '1', 'Access-Control-Expose-Headers': 'X-Points-Cost, X-Cached' }); res.write(hit); return res.end(); }
    } catch (e) { if (e.code === 'login') return res.status(401).json({ error: 'Phiên đăng nhập đã hết, đăng nhập lại nhé.', login: true }); console.error('cache get:', e.message); }
  }
  // Chưa đăng nhập: Kể nghe 1 lần mỗi ngày mỗi IP
  if (pts && !token && reason === 'ke' && clip(b.text, 800).trim().length >= 2) {
    const ip0 = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '?').split(',')[0].trim(), day = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
    const k = keAnon.get(ip0); const n = k && k.day === day ? k.n : 0;
    if (n >= 1) return res.status(401).json({ error: 'Hôm nay bạn đã kể lần miễn phí. Đăng nhập để kể thêm.', login: true });
    keAnon.set(ip0, { day, n: n + 1 });
  }
  if (pts && !token && !FREE_ANON.has(reason)) return res.status(401).json({ error: LOGIN_MSG, login: true });
  if (charge) {
    try {
      if (reason === 'full') { // mở hết chương: không gọi AI, trừ điểm luôn
        if (!chapter) return res.status(400).json({ error: 'Thiếu danh sách chương.' });
        const r = await rpc('points_spend', { p_reason: 'full', p_ckey: ckey, p_ref: chapter }, token);
        if (!r.ok) return res.status(402).json({ error: NEED_MSG(r.cost, r.balance), need: r.cost, balance: r.balance });
        return res.status(200).json({ ok: true, cost: r.cost, balance: r.balance });
      }
      const q = await rpc('points_quote', { p_reason: reason, p_ckey: ckey, p_ref: chapter }, token);
      if (!q.ok) return res.status(402).json({ error: NEED_MSG(q.cost, q.balance), need: q.cost, balance: q.balance });
    } catch (e) {
      if (e.code === 'login') return res.status(401).json({ error: 'Phiên đăng nhập đã hết, đăng nhập lại nhé.', login: true });
      if (e.code === 'ke_max') return res.status(429).json({ error: 'Hôm nay bạn kể đủ 10 lần rồi, mai kể tiếp nhé.' });
      console.error('points quote:', e.status, e.message);
      return res.status(503).json({ error: 'Chưa kiểm tra được điểm, thử lại sau ít phút.' });
    }
  } else if (reason === 'full') return res.status(401).json({ error: LOGIN_MSG, login: true });

  // Giới hạn theo IP chỉ áp cho người chưa đăng nhập (người đăng nhập đã bị giới hạn bằng điểm)
  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '?').split(',')[0].trim();
  const now = Date.now();
  const list = (hits.get(ip) || []).filter(t => now - t < 3600e3);
  hits.set(ip, list);
  if (!owner && !charge && list.length >= LIMIT) {
    const mins = Math.max(1, Math.ceil((list[0] + 3600e3 - now) / 60e3));
    return res.status(429).json({ error: `Bạn đã dùng hết ${LIMIT} lượt trong giờ này, khoảng ${mins} phút nữa sẽ có lại.` });
  }

  const brief = clip(b.brief, 20000);
  if (brief.length < 200) return res.status(400).json({ error: 'Thiếu dữ liệu lá số.' });
  const focus = FOCUS.includes(b.focus) ? b.focus : 'tổng quát';
  const ctx = clip(b.ctx, 600);

  // Chưa có bài luận tổng mà hỏi thẳng: chỉ đưa dữ liệu lá số, không bắt viết bài luận
  const firstText = clip(b.first, 20000);
  // Kỳ Môn: bàn do trình duyệt tính sẵn bằng qimen.js; ở đây chỉ kiểm có đúng dữ liệu bàn rồi đưa AI đọc
  if ((b.mode === 'qm-menh' || b.mode === 'qm-hoi') && !brief.includes('[KỲ MÔN ĐỘN GIÁP · BÀN ĐÃ TÍNH SẴN]')) return res.status(400).json({ error: 'Thiếu dữ liệu bàn Kỳ Môn.' });
  if (b.mode === 'qm-hoi' && clip(b.question, 300).trim().length < 3) return res.status(400).json({ error: 'Chưa có câu hỏi.' });
  if (b.mode === 'ke' && clip(b.text, 800).trim().length < 2) return res.status(400).json({ error: 'Bạn chưa kể gì.' });
  const keMsgs = () => {
    const m = [{ role: 'user', content: keRules(clip(b.today, 800)) + '\n\nLÁ SỐ CỦA HỌ:\n' + brief }, { role: 'assistant', content: 'Mình đã đọc lá số và ngày hôm nay của bạn. Bạn kể đi.' }];
    (Array.isArray(b.history) ? b.history.slice(-4) : []).forEach(h => { m.push({ role: 'user', content: clip(h.q, 800) }); m.push({ role: 'assistant', content: clip(h.a, 1500) || '...' }); });
    m.push({ role: 'user', content: clip(b.text, 800) }); return m;
  };
  const summary = clip(b.first, 6000);
  const messages = reason === 'hop' ? [{ role: 'user', content: hopRules(ctx, clip(b.relType, 60)) + '\n\nDỮ LIỆU:\n' + brief }]
    : b.mode === 'chuong' ? [{ role: 'user', content: chapterRules(chapter, focus, ctx) + '\n\nDỮ LIỆU:\n' + brief + (summary ? '\n\nBÀI TÓM TẮT NGƯỜI ĐỌC ĐÃ ĐỌC:\n' + summary : '') }]
    : b.mode === 'ke' ? keMsgs() : b.mode === 'qm-menh' ? [{ role: 'user', content: qmMenhRules(ctx, true) + '\n\nDỮ LIỆU:\n' + brief }]
    : b.mode === 'qm-hoi' ? qmThread(b, ctx, brief)
    : b.mode === 'hd'
    ? [{ role: 'user', content: hdRules(ctx) + '\n\nDỮ LIỆU:\n' + brief }]
    : b.question && !firstText
    ? [{ role: 'user', content: `Dưới đây là DỮ LIỆU ĐÃ TÍNH SẴN của người hỏi (Bát tự, chiêm tinh, Tử vi, thần số học). Chỉ dùng dữ liệu này, không tự tính lại. Người hỏi chưa đọc bài luận tổng.${ctx ? `\nBối cảnh của người hỏi: "${ctx}".` : ''}\n\nDỮ LIỆU:\n` + brief },
       { role: 'assistant', content: 'Tôi đã đọc xong dữ liệu lá số. Bạn muốn hỏi gì?' }]
    : [{ role: 'user', content: summaryRules(focus, ctx, brief.includes('[TỬ VI')) + '\n\nDỮ LIỆU:\n' + brief }];
  let maxTokens = reason === 'tong' ? 4096 : 12288;
  if (b.mode === 'chuong' || reason === 'hop') maxTokens = 8192;
  else if (b.mode === 'ke') maxTokens = 3072;
  else if (b.mode === 'hd' || b.mode === 'qm-menh') maxTokens = 8192;
  else if (b.mode === 'qm-hoi') maxTokens = b.long ? 6144 : 4096;
  else if (b.question && b.mode !== 'ke' && reason !== 'hop') {
    if (firstText) messages.push({ role: 'assistant', content: firstText });
    (Array.isArray(b.history) ? b.history.slice(-3) : []).forEach(h => {
      messages.push({ role: 'user', content: clip(h.q, 400) });
      messages.push({ role: 'assistant', content: clip(h.a, 6000) || '...' });
    });
    const que = clip(b.que, 2000);
    const qText = que
      ? `Câu hỏi: ${clip(b.question, 400)}\n\n[QUẺ VỪA GIEO]\n${que}\n\nHãy luận câu hỏi này bằng quẻ trên, kết hợp các lá số đã có. Dùng Markdown, ba phần ngắn:\n### Quẻ nói gì\nÝ của quẻ chủ, hào động, quẻ hỗ (diễn biến bên trong), quẻ biến (kết cục), quan hệ Thể và Dụng theo Mai Hoa, gắn vào đúng câu hỏi.\n### Kết hợp lá số\nĐối chiếu với vận hiện tại trong bát tự, tử vi, chiêm tinh, thần số. Nói rõ phần so Thể với Nhật chủ là cách ghép hiện đại, không có trong sách Mai Hoa gốc.\n### Gợi ý\n2–3 việc cụ thể nên cân nhắc.\nGiọng gợi mở, không phán chắc thành hay bại, không dọa. Không chép dài kinh văn. Không tâng bốc, không tự gán hoàn cảnh người hỏi chưa nói. KHÔNG hỏi lại người hỏi, vì quẻ chỉ gieo một lần và ở đây không có chỗ trả lời. Nếu câu hỏi thiếu bối cảnh thì chia trường hợp thật ngắn (ví dụ: nếu đang có người thì…, nếu chưa thì…) rồi kết thúc. ${b.long ? 'Đây là bản GIẢI THÍCH KỸ: thêm mục ### Diễn biến theo thời gian (quẻ hỗ rồi quẻ biến ứng vào giai đoạn nào), mỗi mục viết sâu hơn. Khoảng 650–900 từ.' : 'Khoảng 350–550 từ.'}\n${STYLE}\n${SUG}`
      : `Câu hỏi: ${clip(b.question, 400)}\n\n${b.style === 'thay' ? thayRules() : askRules()}`;
    messages.push({ role: 'user', content: qText });
    maxTokens = reason === 'hoi' ? (que ? 5120 : 4096) : 6144; // câu hỏi 1 điểm trả lời ngắn; "giải thích kỹ" và Hợp nhau dài hơn
  }

  // Thử lần lượt từng nguồn cho tới khi có chữ đầu tiên
  const tStart = Date.now();
  let gen = null, first = null, used = null, lastErr = null; const tried = [];
  for (const p of list0) {
    const ctl = new AbortController();
    const g = callProvider(p, messages, maxTokens, ctl.signal);
    try {
      const t0 = Date.now(), r = await firstText_(g);
      if (r.done) throw new Error(p.model + ' trả về rỗng');
      gen = g; first = r.value; used = p;
      console.log('AI ok:', p.kind, p.model, 'chữ đầu sau', Date.now() - t0, 'ms'); // xem trong Vercel → Logs: model nào đã trả lời
      break;
    } catch (e) {
      ctl.abort(); lastErr = e;
      console.error('AI fallback:', p.kind, p.model, e.status || '', e.message);
      tried.push(prettyName(p.model) + ': ' + whyFailed(e, p));
    }
  }
  if (!gen) {
    const st = lastErr?.status;
    const msg = st === 429 ? 'Đã hết lượt AI miễn phí hôm nay.'
      : (st === 401 || st === 403) ? 'Khóa AI không hợp lệ hoặc chưa được bật, kiểm tra GEMINI_API_KEY / OPENROUTER_API_KEY.'
      : lastErr?.timeout ? 'AI đang quá tải, thử lại sau ít phút.'
      : 'AI đang bận hoặc lỗi, thử lại sau.';
    // Người dùng chỉ thấy câu chung: không tên model, không tên khóa, không lý do kỹ thuật
    if (!owner) return res.status(502).json({ error: (st === 429 || lastErr?.timeout ? 'Tứ Chiếu đang đông người hỏi, bạn thử lại sau ít phút nhé.' : 'Chưa viết được bài lúc này, bạn thử lại sau ít phút nhé.') + (charge ? ' Chưa trừ điểm nào.' : '') });
    // Chỉ chủ trang: ghi rõ đã thử những nguồn nào và vì sao hỏng, để chủ trang biết sửa chỗ nào
    const orBusy = tried.some(x => !/^Gemini/.test(x) && /hết lượt/.test(x));
    const note = ` (Đã thử ${tried.join('; ')}.${process.env.OPENROUTER_API_KEY ? '' : ' Chưa có dự phòng vì chưa cài OPENROUTER_API_KEY trên Vercel.'}${orBusy ? ' Model miễn phí trên OpenRouter hay báo hết lượt khi đông người dùng, hoặc khi tài khoản đã dùng hết 50 lượt miễn phí trong ngày (nạp một lần 10 USD thì lên 1.000 lượt/ngày).' : ''})`;
    return res.status(502).json({ error: msg + note });
  }

  // AI đã trả lời được: lúc này mới trừ điểm. Không đủ (bấm hai nơi cùng lúc) thì dừng, không gửi chữ.
  let spent = null;
  if (charge) {
    try { spent = await rpc('points_spend', { p_reason: reason, p_ckey: ckey, p_ref: chapter }, token); }
    catch (e) { console.error('points spend:', e.status, e.message); try { await gen.return(); } catch (x) {}
      return res.status(e.code === 'ke_max' ? 429 : 503).json({ error: e.code === 'ke_max' ? 'Hôm nay bạn kể đủ 10 lần rồi, mai kể tiếp nhé.' : 'Chưa trừ được điểm nên chưa gửi bài, thử lại sau ít phút.' }); }
    if (!spent.ok) { try { await gen.return(); } catch (x) {} return res.status(402).json({ error: NEED_MSG(spent.cost, spent.balance), need: spent.cost, balance: spent.balance }); }
  }

  res.writeHead(200, {
    ...(spent ? { 'X-Points-Cost': String(spent.cost), 'X-Points-Balance': String(spent.balance) } : {}), 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no',
    // Chỉ chủ trang (nhập đúng OWNER_CODE) mới được biết model nào trả lời và các nguồn đã hỏng trước đó
    ...(owner ? { 'X-AI-Model': encodeURIComponent(prettyName(used.model)), 'X-AI-Owner': encodeURIComponent(`${used.model} · chữ đầu sau ${((Date.now() - tStart) / 1000).toFixed(1)} giây${tried.length ? ' · đã bỏ qua: ' + tried.join('; ') : ''}`) } : {}),
    'Access-Control-Expose-Headers': 'X-AI-Model, X-AI-Owner, X-Points-Cost, X-Points-Balance' });
  res.write(first);
  let all = first, cut = false;
  try {
    for (;;) { const r = await gen.next(); if (r.done) break; if (r.value !== THINK) { res.write(r.value); all += r.value; } }
    // Bài bị dừng giữa chừng (hết chỗ viết, hoặc luồng đứt): tự viết tiếp từ đúng chữ đang dở, tối đa 2 lần
    const xong = () => /^(stop|end_turn)$/i.test(used.fin) || (!used.fin && /[.!?…)"”*\]]\s*$/.test(all));
    for (let k = 0; k < 2 && !xong() && (!used.fin || /max_tokens|length/i.test(used.fin)); k++) {
      console.error('AI cụt:', used.model, used.fin || 'không báo', all.length, 'chữ; viết tiếp lần', k + 1);
      const duoi = (all.match(/\S+$/) || [''])[0], ctl = new AbortController();
      const g2 = callProvider(used, [...messages, { role: 'assistant', content: all }, { role: 'user', content: `Bài trên bị ngắt giữa chừng. Viết tiếp cho trọn, KHÔNG lặp lại ý đã viết, không chào, không giải thích.${duoi ? ` Bắt đầu bằng chính từ đang viết dở "${duoi}", viết lại trọn từ đó rồi đi tiếp.` : ''} Kết bài gọn.` }], maxTokens, ctl.signal);
      let dau = '', mo = false; const truoc = all.length;
      const ra = t => { if (!t) return; res.write(t); all += t; };
      const noi = () => { mo = true; const t = dau.replace(/^\s+/, ''); ra(duoi && t.toLowerCase().startsWith(duoi.toLowerCase()) ? t.slice(duoi.length) : (duoi ? ' ' : '') + t); };
      const f = await firstText_(g2).catch(e => { ctl.abort(); throw e; });
      if (!f.done) dau = f.value;
      while (!f.done) { if (!mo && dau.trim().length >= duoi.length + 2) noi(); const r = await g2.next(); if (r.done) break; if (r.value === THINK) continue; if (mo) ra(r.value); else dau += r.value; }
      if (!mo && dau) noi();
      if (all.length === truoc) break;
    }
    if (!xong()) { cut = true; res.write('\u0000ERR:Bài bị dừng giữa chừng. Bấm lại để viết tiếp.'); }
  } catch (e) {
    console.error('AI stream cut:', used.model, e.message); cut = true;
    res.write('\u0000ERR:Bài bị gián đoạn giữa chừng. Bấm lại để viết tiếp.');
  }
  // lưu tóm tắt / chương vừa viết để lần sau trả lại bản này
  if (cacheKind && !cut && all.trim().length > 50) { try { await rpc('points_cache_put', { p_ckey: ckey, p_kind: cacheKind, p_text: all }, token); } catch (e) { console.error('cache put:', e.message); } }
  if (!owner && !charge) list.push(now); // chỉ tính lượt khi đã có câu trả lời
  res.end();
}
