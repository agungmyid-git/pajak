// Jalankan: node tests/calc.test.js
const fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert");
const ctx = { module: undefined };
vm.createContext(ctx);
for (const f of ["data.js", "calc.js"]) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "public", f), "utf8").replace(/^const /gm, "var "), ctx);
}
const C = ctx.Calc;
const eq = (a, b, m) => { assert.strictEqual(a, b, `${m}: ${a} !== ${b}`); console.log("ok -", m); };

eq(C.terTax(10000000, "TK/0"), 200000, "TER A 10jt = 2%");
eq(C.terTax(5400000, "TK/0"), 0, "TER A batas 5,4jt = 0%");
eq(C.terTax(5400001, "TK/0"), 13500, "TER A 5.400.001 = 0,25%");
eq(C.terTax(10000000, "K/1"), 150000, "TER B 10jt = 1,5%");
eq(C.terTax(15000000, "K/3"), 750000, "TER C 15jt = 5%");
eq(C.terTax(2000000, "TK/0", 10000000), 480000 - 200000, "TER dengan akumulasi masa sama (12jt = 4%)");
eq(C.pasal17(100000000), 9000000, "Pasal 17 PKP 100jt");
eq(C.pasal17(6000000000), 3000000 + 28500000 + 62500000 + 1350000000 + 350000000, "Pasal 17 PKP 6M");
eq(C.layered(PESANGON = ctx.PESANGON, 150000000), 10000000, "Pesangon 150jt");
eq(C.layered(ctx.PESANGON, 50000000, 80000000), 1000000 + 4500000, "Pesangon kumulatif");
eq(C.layered(ctx.PENSIUN_SEKALIGUS, 100000000), 2500000, "JHT sekaligus 100jt");

const t = C.pph21Tahunan({ tjenis: "pegawai", status: "setahun", awal: 1, akhir: 12, ptkp: "TK/0",
  gaji: 120000000, tunjPph: 0, tunjLain: 0, honor: 0, premi: 0, natura: 0, bonus: 0, iuran: 0, zakat: 0,
  netoSebelum: 0, pphSebelum: 0, pphDipotong: 2200000, tanpaNpwp: false });
eq(t.biaya, 6000000, "Biaya jabatan maks 6jt");
eq(t.pkp, 60000000, "PKP tahunan");
eq(t.pphSetahun, 3000000, "PPh setahun");
eq(t.akhirMasa, 800000, "PPh Desember");

const d = C.pph21Tahunan({ tjenis: "pegawai", status: "disetahunkan", awal: 7, akhir: 12, ptkp: "TK/0",
  gaji: 60000000, tunjPph: 0, tunjLain: 0, honor: 0, premi: 0, natura: 0, bonus: 0, iuran: 0, zakat: 0,
  netoSebelum: 0, pphSebelum: 0, pphDipotong: 0, tanpaNpwp: false });
eq(d.biaya, 3000000, "Biaya jabatan 6 bulan");
eq(d.netoSetahun, 114000000, "Neto disetahunkan");
eq(d.pphSetahun, 1500000, "PPh disetahunkan × 6/12");

eq(C.pph31E(4000000000, 1000000000).tax, 110000000, "31E peredaran 4M");
eq(C.pph31E(10000000000, 1000000000).tax, 167200000, "31E peredaran 10M");

const f = (g) => C.terTax(g, "TK/0");
const g = C.grossUp(10000000, f);
assert(g - f(g) >= 10000000 && (g - 1) - f(g - 1) < 10000000, "gross up minimal");
console.log("ok - gross up TER: bruto", g, "pajak", f(g));
const g2 = C.grossUp(9750000, (x) => Math.floor(x * 0.025));
console.log("ok - gross up 2,5%:", g2);
console.log("Semua tes lulus");
