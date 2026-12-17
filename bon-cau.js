/* Tứ Chiếu: bốn câu ngắn ngay dưới bầu trời, mỗi lá số một câu, và một câu nói chỗ bốn lá số trùng hay vênh nhau.
   Tính sẵn trong trình duyệt, không gọi AI, không tốn điểm. Câu chữ viết tay, theo giọng Tứ Chiếu: tả hành vi, không dán tính từ.
   Mỗi câu gắn hai nhãn để so chéo: [nhịp: 1 nhanh, -1 chậm, 0 không rõ ; hướng: 1 về phía người khác, -1 giữ trong lòng, 0 không rõ].
   Câu kết luận chỉ dựa vào hai nhãn này, nên luôn khớp với bốn câu ở trên. */
const BONCAU = (() => {
  // Bát tự: theo can ngày. Cách bạn làm việc
  const CAN = {
    'Giáp': ['Thích đứng ra làm trước. Đã chọn hướng thì khó ai bẻ lái.', 1, 1],
    'Ất': ['Gặp chỗ khó thì bạn vòng đường khác, ít khi đối đầu.', -1, 0],
    'Bính': ['Việc gì thích là lao vào liền, và kéo cả nhóm vui theo.', 1, 1],
    'Đinh': ['Bạn để ý chuyện nhỏ của từng người, nhưng buồn thì giữ trong lòng.', 0, -1],
    'Mậu': ['Bạn nhận lời chậm, nhưng đã nhận là làm tới cùng.', -1, 0],
    'Kỷ': ['Bạn lo trước tính sau, hay thu xếp giùm người khác.', -1, 1],
    'Canh': ['Thấy sai là nói liền, chốt xong không ngoái lại.', 1, 0],
    'Tân': ['Bạn làm kỹ từng chút. Chưa vừa ý thì chưa đưa ai xem.', -1, -1],
    'Nhâm': ['Bạn chạy nhiều việc cùng lúc, ngồi yên một chỗ là chán.', 1, 1],
    'Quý': ['Bạn quan sát trước rồi mới nói, và nhớ rất lâu.', -1, -1]
  };
  const SUC = { 'Thân vượng': 'Bạn đủ sức tự gánh, nên hay ôm việc một mình.', 'Thân nhược': 'Có người làm cùng thì bạn làm tốt hơn hẳn.' };
  // Tử vi: theo sao chính đầu tiên ở cung Mệnh. Người khác thấy bạn thế nào
  const SAO = {
    'Tử Vi': ['Người ta hay nhìn bạn để chờ quyết định, dù bạn chưa nói gì.', 0, 1],
    'Thiên Cơ': ['Người ta thấy bạn tính nhanh, và cũng hay đổi kế hoạch.', 1, 0],
    'Thái Dương': ['Ai nhờ bạn cũng giúp liền, nhiều khi quên phần mình.', 1, 1],
    'Vũ Khúc': ['Người ta thấy bạn ít lời, làm nhiều, và rất rõ chuyện tiền.', 0, -1],
    'Thiên Đồng': ['Người ta dễ gần bạn, vì bạn hiếm khi làm khó ai.', -1, 1],
    'Liêm Trinh': ['Lúc đầu người ta thấy bạn khó gần. Quen rồi mới biết bạn hết lòng.', 0, -1],
    'Thiên Phủ': ['Người ta yên tâm gửi tiền, gửi việc cho bạn, vì bạn giữ kỹ.', -1, 0],
    'Thái Âm': ['Người ta thấy bạn nhẹ nhàng, ít ai biết bạn nghĩ nhiều tới vậy.', -1, -1],
    'Tham Lang': ['Bạn bắt chuyện với ai cũng được, và món gì cũng muốn thử ngay.', 1, 1],
    'Cự Môn': ['Bạn hỏi tới khi ra lẽ mới thôi, nên có lúc người ta ngại.', 0, 1],
    'Thiên Tướng': ['Người ta hay nhờ bạn đứng giữa hòa giải, vì bạn chịu nghe đủ hai bên.', -1, 1],
    'Thiên Lương': ['Người ta tìm bạn để xin lời khuyên, vì bạn nghĩ kỹ rồi mới nói.', -1, 1],
    'Thất Sát': ['Người ta thấy bạn quyết rất nhanh, và thích làm một mình.', 1, -1],
    'Phá Quân': ['Chán cái cũ là bạn bỏ làm lại từ đầu. Người ngoài nhìn vào thấy liều.', 1, 0],
    '': ['Mỗi nơi người ta thấy bạn một kiểu, vì ở với ai bạn dễ lây cách của người đó.', 0, 1]
  };
  // Chiêm tinh: Mặt Trăng. Lúc vui buồn bạn ra sao
  const TRANG = [
    ['Giận thì giận liền, lát sau đã quên.', 1, 1], ['Bạn cần chỗ quen, món quen. Đổi đột ngột là khó chịu.', -1, 0],
    ['Vui buồn gì cũng phải nói liền với ai đó mới nhẹ.', 1, 1], ['Bạn nhớ lâu ai tốt với mình, và cũng nhớ lâu ai làm mình đau.', -1, -1],
    ['Bị bỏ qua thì bạn buồn hơn bị mắng.', 0, 1], ['Lo thì bạn kiếm việc để làm, ít khi nói ra là mình đang lo.', 0, -1],
    ['Gần bạn có người cãi nhau là bạn không yên, dù không phải chuyện của mình.', 0, 1], ['Bạn buồn nhiều, nhưng ngoài miệng chỉ nói là không sao.', 0, -1],
    ['Bực là bạn muốn đi đâu đó ngay, đi về thì hết.', 1, 0], ['Mệt cũng ít kể. Bạn tự xoay trước, kẹt lắm mới nhờ.', -1, -1],
    ['Chuyện buồn bạn đem ra phân tích, nên người khác tưởng bạn không buồn.', 0, -1], ['Người bên cạnh buồn là bạn buồn lây, nên cần lúc ở một mình.', 0, -1]];
  // không rõ giờ sinh thì Mặt Trăng có thể lệch cung, dùng Mặt Trời. Điều bạn muốn được nhìn nhận
  const TROI = [
    ['Bạn thích là người làm đầu tiên, chờ lâu là nản.', 1, 0], ['Bạn muốn làm ra thứ dùng được lâu, không thích bị hối.', -1, 0],
    ['Bạn học nhanh, kể lại hay, và nhanh chán nếu không có gì mới.', 1, 1], ['Bạn lo cho người nhà trước rồi mới tới mình.', 0, 1],
    ['Làm tốt thì bạn muốn có người thấy.', 0, 1], ['Bạn thấy chỗ sai trước khi người khác thấy, và phải sửa mới yên.', -1, 0],
    ['Bạn cân hai bên rất lâu rồi mới chọn.', -1, 1], ['Bạn biết nhiều chuyện hơn những gì bạn nói ra.', 0, -1],
    ['Bạn nói thẳng, thích đi xa, ghét bị giữ một chỗ.', 1, 0], ['Bạn chịu làm lâu để tới đúng chỗ mình muốn.', -1, 0],
    ['Bạn thích làm theo cách riêng, kể cả khi không ai làm vậy.', 0, -1], ['Bạn dễ mủi lòng, và hay nhận phần thiệt để người khác vui.', 0, 1]];
  // Thần số: đường đời. Điều bạn theo đuổi
  const SO = {
    1: ['Bạn muốn tự quyết việc của mình. Bị chỉ từng bước là bực.', 1, 0], 2: ['Làm chung với đúng người thì bạn làm tốt hơn hẳn.', -1, 1],
    3: ['Bạn cần chỗ để nói, để viết, để làm ra cái gì đó của mình.', 0, 1], 4: ['Có kế hoạch rõ bạn mới yên tâm bắt tay vào.', -1, 0],
    5: ['Một việc lặp lại quá lâu là bạn bắt đầu tìm đường đi chỗ khác.', 1, 0], 6: ['Người nhà ổn thì bạn mới yên, nên hay gánh phần hơn.', 0, 1],
    7: ['Bạn muốn hiểu tới gốc, và cần nhiều giờ ở một mình.', -1, -1], 8: ['Bạn muốn thấy kết quả đo được. Tiền hay chức đều phải rõ.', 0, 0],
    9: ['Thấy người khác khổ là bạn khó làm ngơ.', 0, 1], 10: ['Chuyện đổi đột ngột thì bạn xoay rất nhanh.', 1, 0],
    11: ['Bạn bắt được ý người khác trước khi họ nói, nên đông người là mau mệt.', 0, -1], 22: ['Bạn nghĩ việc lớn, và chịu làm lâu để thành.', -1, 0],
    33: ['Nhiều người dựa vào bạn. Nhớ chừa phần cho mình.', 0, 1]
  };

  const NHIP = { 1: 'bạn phản ứng nhanh, không thích chờ', '-1': 'bạn cần thời gian, chậm mà chắc' };
  const HUONG = { 1: 'bạn để tâm nhiều tới người chung quanh', '-1': 'bạn hay giữ chuyện trong lòng' };
  const noi = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' và ' + a[a.length - 1];
  function chung(L) {
    const do1 = (j, W) => { const p = L.filter(x => x.v[j] === 1).map(x => x.ten), m = L.filter(x => x.v[j] === -1).map(x => x.ten), hon = p.length >= m.length;
      return { a: hon ? p : m, b: hon ? m : p, wa: W[hon ? 1 : -1], wb: W[hon ? -1 : 1], hoa: p.length === m.length && p.length > 1 }; };
    const c = [do1(1, NHIP), do1(2, HUONG)].sort((x, y) => y.a.length - x.a.length || y.b.length - x.b.length)[0];
    if (c.hoa) return `${noi(c.a)} nói ${c.wa}. ${noi(c.b)} nói ${c.wb}. Cả hai đều có thể đúng, tùy lúc.`;
    if (c.a.length < 2) return 'Mỗi lá số nói một mặt khác nhau, chưa thấy chỗ nào trùng.';
    return `${noi(c.a)} cùng một ý: ${c.wa}.${c.b.length ? ` Riêng ${noi(c.b)} nói ngược lại: ${c.wb}.` : ''}`;
  }
  function build(R) {
    const L = [], b = R.bazi, c = CAN[b.dayMaster], known = R.input.timeMode !== 'unknown';
    if (c) L.push({ k: 'bz', ten: 'Bát tự', vi: `sinh ngày ${b.dayMaster} ${b.dayMasterHanh}`, cau: c[0] + (SUC[b.strength.level] ? ' ' + SUC[b.strength.level] : ''), v: c });
    if (R.tuvi) { const M = (R.tuvi.palaces.find(p => p.name === 'Mệnh').major || []).map(s => s.name), s = SAO[M[0] || ''];
      if (s) L.push({ k: 'tv', ten: 'Tử vi', vi: M.length ? `cung Mệnh có ${M.join(', ')}` : 'cung Mệnh không có sao chính', cau: s[0], v: s }); }
    const P = R.astro.points, q = known ? P[1] : P[0], t = (known ? TRANG : TROI)[q.signIdx];
    if (t) L.push({ k: 'as', ten: 'Chiêm tinh', vi: `${known ? 'Mặt Trăng' : 'Mặt Trời'} ở ${q.sign}`, cau: t[0], v: t });
    const n = R.numerology.lifePath, s = SO[n]; if (s) L.push({ k: 'nm', ten: 'Thần số', vi: `số đường đời ${n}`, cau: s[0], v: s });
    return { cau: L, chung: chung(L), thieuGio: !R.tuvi };
  }
  return { build, CAN, SAO, TRANG, TROI, SO };
})();
if (typeof module !== 'undefined') module.exports = BONCAU;
