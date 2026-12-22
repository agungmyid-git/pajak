// Libur nasional dan cuti bersama menurut SKB 3 Menteri. Format: "MM-DD": keterangan.
// 2025: SKB 1017/2/2 Tahun 2024, diubah Agustus 2025 (cuti bersama 18 Agustus).
// 2026: SKB 1497/2/5 Tahun 2025. 2027: SKB 1205/3/2 Tahun 2026.
// Tambahkan tahun baru di sini begitu SKB-nya terbit (biasanya September/Oktober tahun sebelumnya).
const LIBUR = {
  2025: {
    "01-01": "Tahun Baru Masehi", "01-27": "Isra Mikraj", "01-28": "cuti bersama Imlek", "01-29": "Tahun Baru Imlek",
    "03-28": "cuti bersama Nyepi", "03-29": "Hari Suci Nyepi", "03-31": "Idulfitri", "04-01": "Idulfitri",
    "04-02": "cuti bersama Idulfitri", "04-03": "cuti bersama Idulfitri", "04-04": "cuti bersama Idulfitri", "04-07": "cuti bersama Idulfitri",
    "04-18": "Wafat Yesus Kristus", "04-20": "Paskah", "05-01": "Hari Buruh", "05-12": "Hari Raya Waisak", "05-13": "cuti bersama Waisak",
    "05-29": "Kenaikan Yesus Kristus", "05-30": "cuti bersama Kenaikan Yesus Kristus", "06-01": "Hari Lahir Pancasila",
    "06-06": "Iduladha", "06-09": "cuti bersama Iduladha", "06-27": "Tahun Baru Islam", "08-17": "Hari Kemerdekaan",
    "08-18": "cuti bersama Hari Kemerdekaan", "09-05": "Maulid Nabi", "12-25": "Hari Natal", "12-26": "cuti bersama Natal"
  },
  2026: {
    "01-01": "Tahun Baru Masehi", "01-16": "Isra Mikraj", "02-16": "cuti bersama Imlek", "02-17": "Tahun Baru Imlek",
    "03-18": "cuti bersama Nyepi", "03-19": "Hari Suci Nyepi", "03-20": "cuti bersama Idulfitri", "03-21": "Idulfitri", "03-22": "Idulfitri",
    "03-23": "cuti bersama Idulfitri", "03-24": "cuti bersama Idulfitri", "04-03": "Wafat Yesus Kristus", "04-05": "Paskah",
    "05-01": "Hari Buruh", "05-14": "Kenaikan Yesus Kristus", "05-15": "cuti bersama Kenaikan Yesus Kristus",
    "05-27": "Iduladha", "05-28": "cuti bersama Iduladha", "05-31": "Hari Raya Waisak", "06-01": "Hari Lahir Pancasila",
    "06-16": "Tahun Baru Islam", "08-17": "Hari Kemerdekaan", "08-25": "Maulid Nabi", "12-24": "cuti bersama Natal", "12-25": "Hari Natal"
  },
  2027: {
    "01-01": "Tahun Baru Masehi", "01-05": "Isra Mikraj", "02-05": "cuti bersama Imlek", "02-06": "Tahun Baru Imlek",
    "03-08": "Hari Suci Nyepi", "03-09": "cuti bersama Idulfitri", "03-10": "Idulfitri", "03-11": "Idulfitri",
    "03-12": "cuti bersama Idulfitri", "03-15": "cuti bersama Idulfitri", "03-25": "cuti bersama Wafat Yesus Kristus",
    "03-26": "Wafat Yesus Kristus", "03-28": "Paskah", "05-01": "Hari Buruh", "05-06": "Kenaikan Yesus Kristus",
    "05-17": "Iduladha", "05-18": "cuti bersama Iduladha", "05-19": "cuti bersama Waisak", "05-20": "Hari Raya Waisak",
    "06-01": "Hari Lahir Pancasila", "06-06": "Tahun Baru Islam", "08-15": "Maulid Nabi", "08-17": "Hari Kemerdekaan",
    "12-24": "cuti bersama Natal", "12-25": "Hari Natal", "12-26": "Isra Mikraj"
  }
};

const Libur = (() => {
  const p = (n) => String(n).padStart(2, "0");
  const known = (year) => year in LIBUR;
  // Alasan sebuah tanggal bukan hari kerja, atau null.
  function reason(d) {
    const h = (LIBUR[d.getFullYear()] || {})[`${p(d.getMonth() + 1)}-${p(d.getDate())}`];
    return h || (d.getDay() === 6 ? "Sabtu" : d.getDay() === 0 ? "Minggu" : null);
  }
  // Pasal 100 dan 173 PMK 81/2024: geser ke hari kerja berikutnya.
  function shift(from) {
    const date = new Date(from), reasons = [];
    for (let r; (r = reason(date)); date.setDate(date.getDate() + 1)) if (!reasons.includes(r)) reasons.push(r);
    return { date, from: new Date(from), reasons, shifted: reasons.length > 0, unknown: !known(from.getFullYear()) || !known(date.getFullYear()) };
  }
  // Batas setor/lapor untuk satu masa pajak (month 1-12).
  function deadlines(year, month) {
    const at = (day) => shift(new Date(year, month, day)); // indeks bulan JS = bulan berikutnya
    return [
      { ...at(15), title: "Setor PPh 21/26, PPh Unifikasi (23/26, 4(2), 15, 22) dan PPh 25", kind: "setor" },
      { ...at(20), title: "Lapor SPT Masa PPh 21/26 dan SPT Masa PPh Unifikasi", kind: "lapor" },
      { ...shift(new Date(year, month + 1, 0)), title: "Setor dan lapor SPT Masa PPN (setor sebelum SPT dilaporkan)", kind: "ppn" }
    ];
  }
  // SPT Tahunan (Pasal 169) tidak termasuk ketentuan pergeseran Pasal 173, jadi tanggalnya tetap.
  function annual(year) {
    return [
      { date: new Date(year + 1, 2, 31), title: `Lapor SPT Tahunan PPh Orang Pribadi tahun pajak ${year}`, kind: "tahunan" },
      { date: new Date(year + 1, 3, 30), title: `Lapor SPT Tahunan PPh Badan tahun pajak ${year} (akhir bulan ke-4)`, kind: "tahunan" }
    ].map(e => ({ ...e, holiday: reason(e.date) }));
  }
  return { known, reason, shift, deadlines, annual };
})();
