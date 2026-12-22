// Jalankan: node tests/alat.test.js
const fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert");
const ctx = {};
vm.createContext(ctx);
for (const f of ["libur.js", "massal.js"]) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "public", f), "utf8").replace(/^const /gm, "var "), ctx);
}
const { Libur, Massal } = ctx;
const eq = (a, b, m) => { assert.strictEqual(a, b, `${m}: ${a} !== ${b}`); console.log("ok -", m); };
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const dl = (y, m) => Libur.deadlines(y, m).map(e => iso(e.date)).join(" ");

eq(dl(2025, 1), "2025-02-17 2025-02-20 2025-02-28", "Jan 2025: 15 Feb Sabtu -> 17 Feb (contoh DJP)");
eq(dl(2026, 2), "2026-03-16 2026-03-25 2026-03-31", "Feb 2026: lapor melewati Idulfitri");
eq(dl(2026, 4), "2026-05-18 2026-05-20 2026-06-02", "Apr 2026: cuti bersama 15 Mei; 31 Mei Waisak, 1 Juni Pancasila");
eq(dl(2026, 12), "2027-01-15 2027-01-20 2027-02-01", "Des 2026: pindah tahun");
eq(dl(2027, 2), "2027-03-16 2027-03-22 2027-03-31", "Feb 2027: 15 Mar cuti bersama");
eq(dl(2027, 4), "2027-05-21 2027-05-21 2027-05-31", "Apr 2027: Iduladha sampai Waisak");
eq(Libur.deadlines(2027, 12)[0].unknown, true, "2028 belum ada daftar libur");
eq(Libur.deadlines(2027, 11)[0].unknown, false, "2027 lengkap");
eq(Libur.annual(2027).map(e => iso(e.date)).join(" "), "2028-03-31 2028-04-30", "SPT Tahunan tidak bergeser walau Minggu");
for (const [y, n] of [[2025, 28], [2026, 25], [2027, 26]]) eq(Object.keys(vm.runInContext("LIBUR", ctx)[y]).length, n, `jumlah tanggal ${y}`);

eq(Massal.money("Rp8.500.000,00"), 8500000, "bruto dengan sen");
eq(Massal.money("8,500,000.00"), 8500000, "bruto format Inggris");
eq(Massal.money("8.500.000"), 8500000, "bruto ribuan titik");
eq(Massal.money("8500000"), 8500000, "bruto polos");
const t = Massal.sheetText([["Daftar gaji"], [], ["No", "NPWP", "Nama Pegawai", "Gaji pokok", "Status PTKP", "Total bruto"],
  [1, "tidak", "Budi", 5000000, "TK/0", 8500000.4], ["", "", "Sari", 1, "k1", "12.000.000"], ["", "", "", "", "", ""]]);
eq(t, "Budi\tTK/0\t8.500.000\ttidak\nSari\tk1\t12.000.000", "kolom dikenali dari judul");
eq(Massal.parse(t)[0].tanpaNpwp, true, "tanpa NPWP");
eq(Massal.fromSheets([{ name: "Petunjuk", rows: [["Isi data"]] }, { name: "Data", rows: [["Ani", "K/2", 9000000]] }]).sheet, "Data", "lewati lembar tanpa data; tanpa judul");
console.log("Semua tes lulus");
