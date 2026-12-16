// Fungsi hitung murni (tanpa DOM), dipakai oleh app.js dan tes.
"use strict";

const Calc = (() => {
  const floor = Math.floor;

  function terKategori(ptkp) { return TER_KATEGORI[ptkp] || "A"; }

  function terRate(bruto, ptkp) {
    const table = TER[terKategori(ptkp)];
    for (const [limit, rate] of table) if (bruto <= limit) return rate;
    return table[table.length - 1][1];
  }

  // PPh dengan tarif TER untuk penghasilan bruto pada satu masa, setelah
  // dikurangi PPh atas penghasilan yang sudah dipotong pada masa yang sama.
  function terTax(bruto, ptkp, akumulasi = 0) {
    const total = bruto + akumulasi;
    const all = floor(total * terRate(total, ptkp) / 100);
    const before = floor(akumulasi * terRate(akumulasi, ptkp) / 100);
    return Math.max(0, all - before);
  }

  // Pajak progresif berlapis atas penghasilan tambahan `amount`
  // di atas akumulasi `prior` (dipakai untuk Pasal 17, pesangon, JHT).
  function layered(layers, amount, prior = 0) {
    const calc = (x) => {
      let tax = 0, lower = 0;
      for (const [upper, rate] of layers) {
        if (x <= lower) break;
        tax += (Math.min(x, upper) - lower) * rate / 100;
        lower = upper;
      }
      return tax;
    };
    return Math.max(0, floor(calc(prior + amount) - calc(prior)));
  }

  function topRate(layers, x) {
    for (const [upper, rate] of layers) if (x <= upper) return rate;
    return layers[layers.length - 1][1];
  }

  const pasal17 = (pkp) => layered(PASAL17, pkp);

  // Cari bruto terkecil G sehingga G - pajak(G) >= neto (gross up).
  function grossUp(net, taxFn) {
    if (net <= 0) return 0;
    let lo = net, hi = net * 2 + 1000;
    while (hi - taxFn(hi) < net) hi *= 2;
    while (hi - lo > 1) {
      const mid = floor((lo + hi) / 2);
      if (mid - taxFn(mid) >= net) hi = mid; else lo = mid;
    }
    return lo - taxFn(lo) >= net ? lo : hi;
  }

  function roundPkp(x) { return Math.max(0, floor(x / 1000) * 1000); }

  // PPh 21 tahunan (formulir A1 / pensiunan), PMK 168/2023.
  function pph21Tahunan(v) {
    const bruto = v.gaji + v.tunjPph + v.tunjLain + v.honor + v.premi + v.natura + v.bonus;
    const bulan = Math.max(1, v.akhir - v.awal + 1);
    const pensiunan = v.tjenis === "pensiun";
    const capBulan = pensiunan ? 200000 : 500000;
    const biaya = Math.min(floor(bruto * 0.05), capBulan * bulan);
    const pengurang = biaya + v.iuran + v.zakat;
    const neto = bruto - pengurang;
    const disetahunkan = v.status === "disetahunkan";
    const netoSetahun = disetahunkan ? floor((neto + v.netoSebelum) * 12 / bulan) : neto + v.netoSebelum;
    const ptkp = PTKP[v.ptkp];
    const pkp = roundPkp(netoSetahun - ptkp);
    let pphSetahun = pasal17(pkp);
    if (disetahunkan) pphSetahun = floor(pphSetahun * bulan / 12);
    if (v.tanpaNpwp) pphSetahun = floor(pphSetahun * 1.2);
    const terutang = pphSetahun - v.pphSebelum;
    const akhirMasa = terutang - v.pphDipotong;
    return { bruto, bulan, biaya, pengurang, neto, netoSetahun, ptkp, pkp, pphSetahun, terutang, akhirMasa, pensiunan, disetahunkan };
  }

  function pph31E(peredaran, pkp) {
    pkp = roundPkp(pkp);
    if (peredaran <= 4800000000) return { pkpFas: pkp, pkpNon: 0, tax: floor(pkp * 0.11) };
    if (peredaran <= 50000000000) {
      const pkpFas = floor(4800000000 / peredaran * pkp);
      const pkpNon = pkp - pkpFas;
      return { pkpFas, pkpNon, tax: floor(pkpFas * 0.11 + pkpNon * 0.22) };
    }
    return { pkpFas: 0, pkpNon: pkp, tax: floor(pkp * 0.22) };
  }

  return { terKategori, terRate, terTax, layered, topRate, pasal17, grossUp, roundPkp, pph21Tahunan, pph31E };
})();

if (typeof module !== "undefined") module.exports = Calc;
