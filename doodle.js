/* Tứ Chiếu: Mèo nhỏ cho chỗ chờ, chỗ trống, chỗ lỗi (thay người que từ 17/12/2026).
   C ngồi nghe (Kể nghe) · D liếm chân (chưa có gì) · E nằm lăn (lỗi) · F hai Mèo (Hợp nhau) · G ngắm trời nghĩ (chờ trả lời) · H chạy đi đọc (chờ viết bài) */
window.DOODLE = (() => {
  const m = (ten, w, h) => `<img class="meo-nho" src="assets/meo/${ten}.webp" width="${w}" height="${h}" alt="" aria-hidden="true">`;
  return { C: m('ngoi', 103, 110), D: m('liem', 104, 110), E: m('lan', 114, 85), F: `<span class="dd-f">${m('doi', 208, 130)}</span>`, G: m('ngam', 92, 96), H: m('chay', 115, 104) };
})();
