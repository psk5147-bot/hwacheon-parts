// Southeast Asia export landing pages: hwacheonetc.com/vi/ (Vietnamese), /id/ (Indonesian), /th/ (Thai).
// Called from build-en.mjs with the same machine list and eBay parts list, so they update with every build.
// Sold machines drop out automatically because the list comes from the live store list.
import fs from 'node:fs/promises';

export const SEA_LANGS = ['vi', 'id', 'th'];
export const altLinks = BASE => `<link rel="alternate" hreflang="ko" href="${BASE}used-machines.html"><link rel="alternate" hreflang="en" href="${BASE}en/">${SEA_LANGS.map(l => `<link rel="alternate" hreflang="${l}" href="${BASE}${l}/">`).join('')}<link rel="alternate" hreflang="x-default" href="${BASE}en/">`;
// 한국어 상품 페이지(ko)와 영문 짝 페이지(en)가 서로를 가리키는 hreflang(2026-12-24). 두 페이지에 똑같이 넣는다. enFile: m-<id>.html 또는 part-<id>.html
export const pairLinks = (BASE, id, enFile) => `<link rel="alternate" hreflang="ko" href="${BASE}p-${id}.html"><link rel="alternate" hreflang="en" href="${BASE}en/${enFile}"><link rel="alternate" hreflang="x-default" href="${BASE}en/${enFile}">`;
// 판매완료 대수: 한국어·베트남어·인도네시아어·태국어 페이지가 모두 여기 값을 쓴다. data/sold-count.json {"count","date"}을 10단위로 내림, 없으면 2026-11-27 집계값(281건).
export async function readSold(OUT) {
  let s = null; try { s = JSON.parse(await fs.readFile(`${OUT}/data/sold-count.json`, 'utf8')); } catch { s = null; }
  const ok = s && s.count >= 10 && /^20\d\d-\d\d-\d\d$/.test(s.date || '');
  return ok ? { n: Math.floor(s.count / 10) * 10, count: s.count, date: s.date } : { n: 280, count: 281, date: '2026-11-27' };
}
export const langNav = (BASE, cls = '') => [['ko', 'used-machines.html', '한국어'], ['en', 'en/', 'English'], ['vi', 'vi/', 'Tiếng Việt'], ['id', 'id/', 'Bahasa Indonesia'], ['th', 'th/', 'ไทย']]
  .map(([l, p, n]) => `<a${cls ? ` class="${cls}"` : ''} href="${BASE}${p}" hreflang="${l}" lang="${l}">${n}</a>`).join('');

const T = {
  vi: {
    locale: 'vi_VN', country: 'VN', countryName: 'Vietnam',
    nav: ['Máy cũ', 'Phụ tùng', 'Quy trình xuất khẩu', 'Liên hệ'],
    title: n => `Máy CNC cũ Hàn Quốc xuất khẩu – trung tâm gia công cũ, máy tiện, máy phay | HWACHEON ETC`,
    desc: (n, br) => `Máy CNC cũ Hàn Quốc: trung tâm gia công cũ, máy tiện CNC, máy tiện cơ, máy phay.${br ? ` Thương hiệu: ${br}.` : ''} Hiện có ${n} máy sẵn hàng. Báo giá FOB Busan/Incheon, video kiểm tra máy. Phụ tùng máy tiện Hwacheon.`,
    h1: 'Máy CNC cũ Hàn Quốc: trung tâm gia công cũ, máy tiện và máy phay xuất khẩu sang Việt Nam',
    lead: (n, b) => `HWACHEON ETC là doanh nghiệp mua bán máy công cụ đã qua sử dụng tại Asan, Hàn Quốc (gần cảng Pyeongtaek, cách cảng Incheon khoảng 2 giờ và cảng Busan khoảng 4 giờ). Chúng tôi xuất khẩu máy CNC cũ Hàn Quốc: trung tâm gia công cũ, máy tiện CNC, máy tiện cơ${b ? ', máy phay và máy doa' : ' và máy phay'}. Hiện có ${n} máy sẵn hàng, danh sách được cập nhật tự động hằng ngày. Chúng tôi cũng cung cấp phụ tùng máy tiện Hwacheon và máy phay Hwacheon chính hãng.`,
    cTitle: 'Hỏi giá xuất khẩu', cText: 'Gửi email cho chúng tôi bằng tiếng Anh hoặc tiếng Việt. Chúng tôi trả lời trong vòng 1 ngày làm việc (giờ Hàn Quốc).', cMail: 'Gửi email', cCall: 'Gọi', cHint: 'Vui lòng cho biết quốc gia, cảng đến và máy bạn quan tâm.',
    subj: 'Hỏi giá máy CNC cũ - hwacheonetc.com',
    priceSmall: '(chưa gồm VAT, giá xuất khẩu báo riêng)', priceNote: 'Giá niêm yết bằng won Hàn Quốc (KRW), chưa gồm VAT. Giá xuất khẩu EXW hoặc FOB được báo riêng theo yêu cầu.',
    whyTitle: 'Vì sao chọn chúng tôi',
    why: ['Máy thương hiệu Hàn Quốc (Hwacheon, Doosan, Hyundai WIA), phần lớn dùng hệ điều khiển FANUC phổ biến trên toàn thế giới.', 'Từ năm 2017 chúng tôi đã bán hơn {SOLD} máy công cụ cũ.', 'Chúng tôi là nhà phân phối phụ tùng Hwacheon, nên vẫn cung cấp được phụ tùng sau khi bạn mua máy.', 'Kiểm tra máy qua ảnh, video máy đang chạy hoặc gọi video trước khi quyết định.', 'Hỗ trợ xếp máy vào container ngay tại kho, có ảnh và video lúc đóng hàng.'],
    mTitle: n => `Máy cũ đang bán (${n} máy)`, detail: 'Xem chi tiết', mNote: 'Trang chi tiết có thông số và ảnh bằng tiếng Anh. Máy đã bán sẽ tự động được gỡ khỏi danh sách.',
    pTitle: 'Phụ tùng máy tiện Hwacheon và máy phay Hwacheon chính hãng',
    pText: 'Chúng tôi là nhà phân phối phụ tùng của Hwacheon Machinery tại Hàn Quốc. Phụ tùng cho máy tiện cơ Hwacheon HL380, HL460, HL580, HL720, HL950 (còn được bán với tên Webb, Whacheon) và máy phay Hwacheon: xi lanh phanh, cụm kẹp phanh, bánh răng thay, gạt phoi băng trượt, chi tiết cụm ống trục (quill) máy phay. Mua trên eBay với thanh toán an toàn và giao hàng quốc tế có mã theo dõi. Nếu không tìm thấy phụ tùng cần thiết, hãy gửi ảnh bảng tên máy và ảnh phụ tùng cũ.',
    buy: 'Mua trên eBay', options: 'Xem tùy chọn', allParts: 'Xem tất cả phụ tùng (tiếng Anh)', store: 'Cửa hàng eBay (hwacheon_etc)',
    procTitle: 'Quy trình xuất khẩu',
    steps: ['Gửi yêu cầu: loại máy, kích thước, quốc gia và cảng đến.', 'Kiểm tra máy: chúng tôi gửi ảnh, video máy đang chạy hoặc gọi video trực tiếp.', 'Báo giá xuất khẩu theo điều kiện EXW (giao tại kho) hoặc FOB cảng Busan / Incheon.', 'Xác nhận đơn hàng bằng hóa đơn chiếu lệ (Proforma Invoice) và thanh toán bằng T/T (chuyển khoản ngân hàng quốc tế).', 'Xếp máy vào container và gửi bạn ảnh, video lúc đóng hàng.', 'Giao hàng tại cảng theo điều kiện đã thỏa thuận cùng bộ chứng từ xuất khẩu.'],
    about: 'nhà buôn máy công cụ đã qua sử dụng và nhà phân phối phụ tùng Hwacheon Machinery', addrL: 'Địa chỉ', addr: 'Bldg. 101, 167 Hyudae-gil, Baebang-eup, Asan-si, Chungcheongnam-do, Hàn Quốc', regL: 'Mã số đăng ký kinh doanh', mobL: 'Di động',
    updated: d => `Cập nhật: ${d}. Mỗi máy chỉ có một chiếc; máy đã bán sẽ tự động bị gỡ khỏi danh sách.`,
    types: { 'Vertical Machining Center': 'Trung tâm gia công đứng (VMC)', 'Double Column Machining Center': 'Trung tâm gia công kiểu cổng', 'Machining Center': 'Trung tâm gia công', 'CNC Lathe': 'Máy tiện CNC', 'Conventional Lathe': 'Máy tiện cơ', 'Universal Milling Machine': 'Máy phay vạn năng', 'Conventional Milling Machine': 'Máy phay cơ', 'Bed Type Milling Machine': 'Máy phay kiểu giường', 'Milling Machine': 'Máy phay', 'CNC Horizontal Boring Machine': 'Máy doa ngang CNC', 'Boring Machine': 'Máy doa', 'CNC Router': 'Máy CNC router', 'Screw Air Compressor': 'Máy nén khí trục vít', 'Air Compressor': 'Máy nén khí', 'Machining Center Vise': 'Ê tô cho trung tâm gia công', 'CNC Pipe Bending Machine': 'Máy uốn ống CNC' },
  },
  id: {
    locale: 'id_ID', country: 'ID', countryName: 'Indonesia',
    nav: ['Mesin bekas', 'Suku cadang', 'Proses ekspor', 'Kontak'],
    title: n => `Mesin CNC Bekas Korea – Machining Center, Mesin Bubut Bekas, Mesin Milling | HWACHEON ETC`,
    desc: (n, br) => `Mesin CNC bekas Korea untuk ekspor ke Indonesia: machining center, mesin bubut CNC, mesin bubut bekas konvensional dan mesin milling.${br ? ` Merek: ${br}.` : ''} Saat ini tersedia ${n} unit. Penawaran FOB Busan/Incheon. Suku cadang Hwacheon.`,
    h1: 'Mesin CNC bekas Korea: machining center, mesin bubut bekas dan mesin milling untuk Indonesia',
    lead: (n, b) => `HWACHEON ETC adalah dealer mesin perkakas bekas di Asan, Korea Selatan (dekat pelabuhan Pyeongtaek, sekitar 2 jam ke pelabuhan Incheon dan sekitar 4 jam ke pelabuhan Busan). Kami mengekspor mesin CNC bekas Korea: machining center, mesin bubut CNC, mesin bubut bekas konvensional${b ? ', mesin milling dan mesin boring' : ' dan mesin milling'}. Saat ini tersedia ${n} unit, dan daftar ini diperbarui otomatis setiap hari. Kami juga menyediakan suku cadang asli untuk mesin bubut dan mesin milling Hwacheon.`,
    cTitle: 'Minta penawaran ekspor', cText: 'Kirim email dalam bahasa Inggris atau bahasa Indonesia. Kami membalas dalam 1 hari kerja (waktu Korea).', cMail: 'Kirim email', cCall: 'Telepon', cHint: 'Sebutkan negara, pelabuhan tujuan dan mesin yang Anda cari.',
    subj: 'Permintaan penawaran mesin CNC bekas - hwacheonetc.com',
    priceSmall: '(belum termasuk VAT Korea, harga ekspor sesuai penawaran)', priceNote: 'Harga dalam won Korea (KRW), belum termasuk VAT. Harga ekspor EXW atau FOB diberikan terpisah sesuai permintaan.',
    whyTitle: 'Mengapa membeli dari kami',
    why: ['Mesin merek Korea (Hwacheon, Doosan, Hyundai WIA), sebagian besar dengan kontrol FANUC yang banyak dipakai di seluruh dunia.', 'Sejak 2017 kami telah menjual lebih dari {SOLD} mesin perkakas bekas.', 'Kami distributor suku cadang Hwacheon, jadi suku cadang tetap tersedia setelah Anda membeli mesin.', 'Cek kondisi mesin lewat foto, video mesin berjalan atau video call sebelum memutuskan.', 'Bantuan muat ke kontainer di lokasi, lengkap dengan foto dan video saat pemuatan.'],
    mTitle: n => `Mesin bekas yang tersedia (${n} unit)`, detail: 'Lihat detail', mNote: 'Halaman detail berisi spesifikasi dan foto dalam bahasa Inggris. Mesin yang sudah terjual otomatis dihapus dari daftar.',
    pTitle: 'Suku cadang asli mesin bubut dan mesin milling Hwacheon',
    pText: 'Kami adalah distributor suku cadang Hwacheon Machinery di Korea. Suku cadang untuk mesin bubut konvensional Hwacheon HL380, HL460, HL580, HL720, HL950 (juga dijual dengan nama Webb dan Whacheon) dan mesin milling Hwacheon: master silinder rem, kaliper rem, roda gigi pengganti (change gear), wiper bed (way wiper) dan komponen quill mesin milling. Beli di eBay dengan pembayaran aman dan pengiriman internasional dengan nomor resi. Jika suku cadang yang dibutuhkan tidak ada, kirim foto pelat nama mesin dan foto suku cadang lama.',
    buy: 'Beli di eBay', options: 'Lihat pilihan', allParts: 'Lihat semua suku cadang (bahasa Inggris)', store: 'Toko eBay (hwacheon_etc)',
    procTitle: 'Proses ekspor',
    steps: ['Kirim permintaan: jenis mesin, ukuran, negara dan pelabuhan tujuan.', 'Cek mesin: kami kirim foto, video mesin berjalan atau video call langsung.', 'Penawaran ekspor dengan syarat EXW (di gudang) atau FOB pelabuhan Busan / Incheon.', 'Konfirmasi pesanan dengan Proforma Invoice dan pembayaran T/T (transfer bank internasional).', 'Mesin dimuat ke kontainer, dan kami kirimkan foto serta video saat pemuatan.', 'Penyerahan di pelabuhan sesuai syarat yang disepakati, beserta dokumen ekspor.'],
    about: 'dealer mesin perkakas bekas dan distributor suku cadang Hwacheon Machinery', addrL: 'Alamat', addr: 'Bldg. 101, 167 Hyudae-gil, Baebang-eup, Asan-si, Chungcheongnam-do, Korea Selatan', regL: 'Nomor registrasi usaha', mobL: 'Ponsel',
    updated: d => `Diperbarui: ${d}. Setiap mesin hanya satu unit; mesin yang terjual otomatis dihapus dari daftar.`,
    types: { 'Vertical Machining Center': 'Vertical machining center (VMC)', 'Double Column Machining Center': 'Machining center double column', 'Machining Center': 'Machining center', 'CNC Lathe': 'Mesin bubut CNC', 'Conventional Lathe': 'Mesin bubut konvensional', 'Universal Milling Machine': 'Mesin milling universal', 'Conventional Milling Machine': 'Mesin milling konvensional', 'Bed Type Milling Machine': 'Mesin milling tipe bed', 'Milling Machine': 'Mesin milling', 'CNC Horizontal Boring Machine': 'Mesin boring horizontal CNC', 'Boring Machine': 'Mesin boring', 'CNC Router': 'Mesin CNC router', 'Screw Air Compressor': 'Kompresor angin screw', 'Air Compressor': 'Kompresor angin', 'Machining Center Vise': 'Ragum (vise) machining center', 'CNC Pipe Bending Machine': 'Mesin bending pipa CNC' },
  },
  th: {
    locale: 'th_TH', country: 'TH', countryName: 'Thailand',
    nav: ['เครื่องมือสอง', 'อะไหล่', 'ขั้นตอนส่งออก', 'ติดต่อ'],
    title: n => `เครื่อง CNC มือสอง เกาหลี ส่งออก – แมชชีนนิ่งเซ็นเตอร์ เครื่องกลึงมือสอง เครื่องมิลลิ่ง | HWACHEON ETC`,
    desc: (n, br) => `เครื่อง CNC มือสองจากเกาหลี ${n} เครื่อง: แมชชีนนิ่งเซ็นเตอร์ เครื่องกลึง CNC เครื่องกลึงมือสอง เครื่องมิลลิ่ง${br ? ` ยี่ห้อ ${br}` : ''} ส่งออกไทย ราคา FOB ปูซาน/อินชอน พร้อมอะไหล่ Hwacheon`,
    h1: 'เครื่อง CNC มือสอง เกาหลี: แมชชีนนิ่งเซ็นเตอร์ เครื่องกลึงมือสอง และเครื่องมิลลิ่ง ส่งออกไปไทย',
    lead: (n, b) => `HWACHEON ETC เป็นผู้ค้าเครื่องจักรกลมือสองในเมืองอาซาน ประเทศเกาหลีใต้ (ใกล้ท่าเรือพย็องแท็ก ห่างจากท่าเรืออินชอนประมาณ 2 ชั่วโมง และท่าเรือปูซานประมาณ 4 ชั่วโมง) เราส่งออกเครื่อง CNC มือสองจากเกาหลี ได้แก่ เครื่องแมชชีนนิ่งเซ็นเตอร์ เครื่องกลึง CNC เครื่องกลึงมือสองแบบธรรมดา ${b ? 'เครื่องมิลลิ่ง และเครื่องคว้าน' : 'และเครื่องมิลลิ่ง'} ขณะนี้มีพร้อมขาย ${n} เครื่อง รายการอัปเดตอัตโนมัติทุกวัน นอกจากนี้เรายังจำหน่ายอะไหล่แท้สำหรับเครื่องกลึงและเครื่องมิลลิ่ง Hwacheon`,
    cTitle: 'ขอใบเสนอราคาส่งออก', cText: 'ส่งอีเมลถึงเราเป็นภาษาอังกฤษหรือภาษาไทยได้ เราตอบกลับภายใน 1 วันทำการ (เวลาเกาหลี)', cMail: 'ส่งอีเมล', cCall: 'โทร', cHint: 'กรุณาแจ้งประเทศ ท่าเรือปลายทาง และเครื่องที่สนใจ',
    subj: 'สอบถามราคาเครื่อง CNC มือสอง - hwacheonetc.com',
    priceSmall: '(ไม่รวม VAT เกาหลี ราคาส่งออกเสนอแยก)', priceNote: 'ราคาเป็นเงินวอนเกาหลี (KRW) ไม่รวม VAT ราคาส่งออกแบบ EXW หรือ FOB เสนอแยกตามคำขอ',
    whyTitle: 'ทำไมต้องซื้อกับเรา',
    why: ['เครื่องแบรนด์เกาหลี (Hwacheon, Doosan, Hyundai WIA) ส่วนใหญ่ใช้คอนโทรล FANUC ซึ่งใช้กันแพร่หลายทั่วโลก', 'ตั้งแต่ปี 2017 เราขายเครื่องจักรกลมือสองไปแล้วกว่า {SOLD} เครื่อง', 'เราเป็นตัวแทนจำหน่ายอะไหล่ Hwacheon จึงจัดหาอะไหล่ให้ได้หลังการขาย', 'ตรวจสภาพเครื่องผ่านรูปถ่าย วิดีโอขณะเครื่องทำงาน หรือวิดีโอคอลก่อนตัดสินใจ', 'ช่วยโหลดเครื่องขึ้นตู้คอนเทนเนอร์ที่หน้างาน พร้อมส่งรูปและวิดีโอขณะโหลดสินค้า'],
    mTitle: n => `เครื่องมือสองพร้อมขาย (${n} เครื่อง)`, detail: 'ดูรายละเอียด', mNote: 'หน้ารายละเอียดมีสเปกและรูปถ่ายเป็นภาษาอังกฤษ เครื่องที่ขายแล้วจะถูกนำออกจากรายการโดยอัตโนมัติ',
    pTitle: 'อะไหล่แท้เครื่องกลึงและเครื่องมิลลิ่ง Hwacheon',
    pText: 'เราเป็นตัวแทนจำหน่ายอะไหล่ของ Hwacheon Machinery ในเกาหลี มีอะไหล่สำหรับเครื่องกลึงธรรมดา Hwacheon รุ่น HL380, HL460, HL580, HL720, HL950 (ขายในชื่อ Webb และ Whacheon ด้วย) และเครื่องมิลลิ่ง Hwacheon เช่น แม่ปั๊มเบรก คาลิปเปอร์เบรก เฟืองทด (change gear) ยางปาดสไลด์ (way wiper) และชิ้นส่วนชุดควิลของเครื่องมิลลิ่ง สั่งซื้อผ่าน eBay ชำระเงินปลอดภัย จัดส่งทั่วโลกพร้อมเลขพัสดุ หากไม่พบอะไหล่ที่ต้องการ ส่งรูปป้ายชื่อเครื่องและรูปอะไหล่เดิมมาให้เราได้',
    buy: 'ซื้อบน eBay', options: 'ดูตัวเลือก', allParts: 'ดูอะไหล่ทั้งหมด (ภาษาอังกฤษ)', store: 'ร้าน eBay (hwacheon_etc)',
    procTitle: 'ขั้นตอนการส่งออก',
    steps: ['ส่งคำขอ: ประเภทเครื่อง ขนาด ประเทศ และท่าเรือปลายทาง', 'ตรวจเครื่อง: เราส่งรูป วิดีโอขณะเครื่องทำงาน หรือวิดีโอคอลสด', 'เสนอราคาส่งออกแบบ EXW (รับที่โกดัง) หรือ FOB ท่าเรือปูซาน / อินชอน', 'ยืนยันคำสั่งซื้อด้วย Proforma Invoice และชำระเงินแบบ T/T (โอนเงินระหว่างประเทศ)', 'โหลดเครื่องขึ้นตู้คอนเทนเนอร์ พร้อมส่งรูปและวิดีโอขณะโหลด', 'ส่งมอบที่ท่าเรือตามเงื่อนไขที่ตกลง พร้อมเอกสารส่งออก'],
    about: 'ผู้ค้าเครื่องจักรกลมือสองและตัวแทนจำหน่ายอะไหล่ Hwacheon Machinery', addrL: 'ที่อยู่', addr: 'Bldg. 101, 167 Hyudae-gil, Baebang-eup, Asan-si, Chungcheongnam-do, สาธารณรัฐเกาหลี', regL: 'เลขทะเบียนธุรกิจ', mobL: 'มือถือ',
    updated: d => `อัปเดต: ${d} เครื่องแต่ละรายการมีเพียงเครื่องเดียว เครื่องที่ขายแล้วจะถูกนำออกจากรายการโดยอัตโนมัติ`,
    types: { 'Vertical Machining Center': 'เครื่องแมชชีนนิ่งเซ็นเตอร์แนวตั้ง (VMC)', 'Double Column Machining Center': 'เครื่องแมชชีนนิ่งเซ็นเตอร์แบบดับเบิลคอลัมน์', 'Machining Center': 'เครื่องแมชชีนนิ่งเซ็นเตอร์', 'CNC Lathe': 'เครื่องกลึง CNC', 'Conventional Lathe': 'เครื่องกลึงธรรมดา', 'Universal Milling Machine': 'เครื่องมิลลิ่งยูนิเวอร์แซล', 'Conventional Milling Machine': 'เครื่องมิลลิ่งธรรมดา', 'Bed Type Milling Machine': 'เครื่องมิลลิ่งแบบเบด', 'Milling Machine': 'เครื่องมิลลิ่ง', 'CNC Horizontal Boring Machine': 'เครื่องคว้านแนวนอน CNC (บอริ่ง)', 'Boring Machine': 'เครื่องคว้าน (บอริ่ง)', 'CNC Router': 'เครื่อง CNC เราเตอร์', 'Screw Air Compressor': 'ปั๊มลมสกรู', 'Air Compressor': 'ปั๊มลม', 'Machining Center Vise': 'ปากกาจับชิ้นงานสำหรับแมชชีนนิ่งเซ็นเตอร์', 'CNC Pipe Bending Machine': 'เครื่องดัดท่อ CNC' },
  },
};

const extraCss = `header a.lang{font-weight:400;font-size:14px;margin-right:12px;opacity:.9}header a.lang[aria-current]{text-decoration:underline}.type{font-size:12px;color:#5a6876;margin:0 0 4px}ol.steps li{margin:6px 0}.note{font-size:14px;color:#5a6876}html[lang=th] body{line-height:1.7}`;

export async function buildSea(c) {
  const { items, parts, images, groupOrder, BASE, OUT, DATE, EMAIL, PHONE, OFFICE, esc, krw, css, GTAG, GSV, LOGO } = c;
  const urls = [];
  const sold = await readSold(OUT);
  const pimg = e => e.nid && images[e.nid] ? images[e.nid].replace(/\?type=.*$/, '') : '';
  const showParts = [...parts.filter(e => e.cat === 'lathe' && pimg(e)).slice(0, 4), ...parts.filter(e => e.cat !== 'lathe' && pimg(e)).slice(0, 4)];
  const groups = [...new Set([...groupOrder, ...items.map(i => i.type)])].filter(g => items.some(i => i.type === g));
  for (const L of SEA_LANGS) {
    const t = T[L]; const n = items.length; const path = `${L}/`;
    const hasBoring = items.some(i => /Boring/i.test(i.type)); // 2026-12-27: 머리글의 보링기(máy doa·mesin boring·เครื่องคว้าน)는 재고에 있을 때만 적는다
    const brands = ['Hwacheon', 'Doosan', 'Hyundai WIA'].filter(b => items.some(i => i.brand === b)).join(', '); // 2026-12-29: 머시닝센터에 붙여 적던 상표를 떼고, 검색 설명의 상표는 지금 재고에 있는 것만
    const typeName = g => t.types[g] || g;
    const mail = `mailto:${EMAIL}?subject=${encodeURIComponent(t.subj)}`;
    const contact = `<div class="cta" id="contact"><b>${esc(t.cTitle)}</b><br>${esc(t.cText)}<br><a class="btn" href="${mail}" data-ev="${L}_email_click">${esc(t.cMail)} ${EMAIL}</a> <a class="btn alt" href="tel:${PHONE.replace(/-/g, '')}" data-ev="${L}_phone_click">${esc(t.cCall)} ${PHONE}</a><br><small>${esc(t.cHint)}</small></div>`;
    const card = i => `<article class="p">${i.imgs[0] ? `<img loading="lazy" src="${esc(i.imgs[0])}?type=m510" alt="${esc(typeName(i.type) + ' - ' + i.title)}">` : ''}<div class="b"><h3>${esc(i.title)}</h3><div class="price">${krw(i.exVat)} <small>${esc(t.priceSmall)}</small></div><a class="btn" href="${BASE}en/m-${i.id}.html" hreflang="en" data-ev="${L}_detail_click">${esc(t.detail)}</a></div></article>`;
    const pcard = e => `<article class="p"><img loading="lazy" src="${esc(pimg(e))}?type=m510" alt="${esc(e.title)}"><div class="b"><h3>${esc(e.title)}</h3><div class="price">${e.usd ? 'US $' + e.usd.toFixed(2) : esc(t.options)}</div><a class="btn" href="${esc(e.url)}" rel="noopener" target="_blank" data-ev="${L}_ebay_click">${esc(t.buy)}</a></div></article>`;
    const org = { '@context': 'https://schema.org', '@type': 'Organization', name: 'HWACHEON ETC', alternateName: '화천이티씨', url: BASE + path, logo: LOGO, email: EMAIL, telephone: PHONE, address: { '@type': 'PostalAddress', streetAddress: 'Bldg. 101, 167 Hyudae-gil, Baebang-eup', addressLocality: 'Asan-si', addressRegion: 'Chungcheongnam-do', addressCountry: 'KR' }, areaServed: { '@type': 'Country', name: t.countryName }, contactPoint: { '@type': 'ContactPoint', contactType: 'sales', email: EMAIL, telephone: PHONE, availableLanguage: ['English', 'Korean'] } };
    const list = { '@context': 'https://schema.org', '@type': 'ItemList', name: t.mTitle(n), numberOfItems: n, itemListElement: items.map((i, k) => ({ '@type': 'ListItem', position: k + 1, url: `${BASE}en/m-${i.id}.html`, name: `${typeName(i.type)} - ${i.title}` })) };
    const page = { '@context': 'https://schema.org', '@type': 'CollectionPage', name: t.title(n), url: BASE + path, inLanguage: L, isPartOf: { '@type': 'WebSite', name: 'HWACHEON ETC', url: BASE } };
    const title = t.title(n), desc = t.desc(n, brands);
    const html = `<!doctype html><html lang="${L}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${BASE}${path}">${altLinks(BASE)}<meta property="og:type" content="website"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${BASE}${path}"><meta property="og:image" content="${esc(items[0]?.imgs[0] ? items[0].imgs[0] + '?type=w860' : LOGO)}"><meta property="og:locale" content="${t.locale}"><meta name="twitter:card" content="summary_large_image"><link rel="icon" type="image/png" href="${BASE}assets/favicon.png">${GSV}<style>${css}${extraCss}</style>${[org, list, page].map(o => `<script type="application/ld+json">${JSON.stringify(o)}</script>`).join('')}${GTAG}</head><body>`
      + `<header><div class="in"><a class="brand" href="${BASE}${path}" style="display:inline-flex;align-items:center"><img src="${BASE}assets/logo_96.png" alt="HWACHEON ETC logo" width="40" height="40" style="width:40px;height:40px;border-radius:50%;background:#fff;vertical-align:middle;margin-right:10px">HWACHEON ETC</a><a href="#machines">${esc(t.nav[0])}</a><a href="#parts">${esc(t.nav[1])}</a><a href="#process">${esc(t.nav[2])}</a><a href="#contact">${esc(t.nav[3])}</a><br>${langNav(BASE, 'lang').replace(`href="${BASE}${path}"`, `href="${BASE}${path}" aria-current="page"`)}</div></header><main>`
      + `<h1>${esc(t.h1)}</h1><p class="lead">${esc(t.lead(n, hasBoring))}</p>${contact}`
      // 2026-12-26: 부품 칸을 기계 목록 위로(영문 첫 화면과 같은 순서). 사장님 방침: 외국 판매는 기계보다 부품이 더 가능성 높다. 되돌리려면 이 줄과 아래 줄을 기계 목록(groups) 뒤로 옮긴다.
      + `<h2 id="parts">${esc(t.pTitle)}</h2><p>${esc(t.pText)}</p>${showParts.length ? `<div class="grid">${showParts.map(pcard).join('')}</div>` : ''}<p><a class="btn" href="${BASE}en/parts.html" hreflang="en" data-ev="${L}_parts_click">${esc(t.allParts)}</a> <a class="btn alt" href="https://www.ebay.com/sch/i.html?_ssn=hwacheon_etc" rel="noopener" target="_blank" data-ev="${L}_ebay_store_click">${esc(t.store)}</a></p>`
      + `<h2>${esc(t.whyTitle)}</h2><ul class="why">${t.why.map(w => `<li>${esc(w.replace('{SOLD}', sold.n))}</li>`).join('')}</ul>`
      + `<h2 id="machines">${esc(t.mTitle(n))}</h2><p class="note">${esc(t.priceNote)} ${esc(t.mNote)}</p>`
      + groups.map(g => `<h2>${esc(typeName(g))}</h2><div class="grid">${items.filter(i => i.type === g).sort((a, b) => b.price - a.price).map(card).join('')}</div>`).join('')
      + `<h2 id="process">${esc(t.procTitle)}</h2><ol class="steps">${t.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>${contact.replace(' id="contact"', '')}`
      // 2026-12-26: 화면 아래 고정 문의 줄(메일·전화). 모양은 build-en.mjs의 css .sbar
      + `<div class="sbar" role="group" aria-label="${esc(t.cTitle)}"><a href="${mail}" data-ev="${L}_email_click">${esc(t.cMail)}<small>${EMAIL}</small></a><a class="call" href="tel:${PHONE.replace(/-/g, '')}" data-ev="${L}_phone_click">${esc(t.cCall)}<small>${PHONE}</small></a></div>`
      + `</main><footer><div class="in"><b>HWACHEON ETC</b> (화천이티씨), ${esc(t.about)}<br>${esc(t.addrL)}: ${esc(t.addr)} · ${esc(t.regL)} 483-26-00262<br>Email ${EMAIL} · ${esc(t.mobL)} ${PHONE} · Office ${OFFICE}<br><a href="https://www.ebay.com/sch/i.html?_ssn=hwacheon_etc" rel="noopener" target="_blank">eBay (hwacheon_etc)</a> · ${langNav(BASE).replace(/<\/a><a/g, '</a> · <a')}<br>${esc(t.updated(DATE))}</div></footer></body></html>`;
    await fs.mkdir(`${OUT}/${L}`, { recursive: true });
    await fs.writeFile(`${OUT}/${L}/index.html`, html);
    urls.push(BASE + path);
  }
  return urls;
}
