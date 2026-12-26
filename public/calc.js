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
  // Tarif dalam persen dengan presisi 0,01 poin. Bulatkan sekali di akhir.
  function percent(amount, rate, factor=1) {
    const bp = BigInt(Math.round(rate * factor * 100));
    return Number((BigInt(amount) * bp + 5000n) / 10000n);
  }
  function terTax(bruto, ptkp, akumulasi=0, factor=1) {
    const tax = x => percent(x, terRate(x,ptkp), factor);
    return tax(bruto + akumulasi) - tax(akumulasi);
  }
  function umkm(previous, month) {
    const exempt = Math.min(month, Math.max(0,500000000-previous));
    return {exempt, base:month-exempt, tax:percent(month-exempt,0.5)};
  }
  function vat(input, inclusive, general) {
    const rate=general?11:12;
    const price=inclusive ? Math.round(input*100/(100+rate)) : input;
    const base=general ? Math.round(price*11/12) : price;
    const tax=inclusive ? input-price : percent(base,12);
    return {price,base,tax};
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
    return Math.max(0, Math.round(calc(prior + amount)) - Math.round(calc(prior)));
  }

  function topRate(layers, x) {
    for (const [upper, rate] of layers) if (x <= upper) return rate;
    return layers[layers.length - 1][1];
  }

  const pasal17 = (pkp) => layered(PASAL17, pkp);

  // Cari bruto terkecil G sehingga G - pajak(G) >= neto (gross up).
  function grossUp(net, taxFn) {
    if (net <= 0) return 0;
    // Pada loncatan TER, hasil bersih tidak monoton. Iterasi dari
    // neto memberi titik tetap terkecil untuk fungsi pajak tak menurun.
    let gross=net;
    for(let i=0;i<150;i++){
      const next=net+taxFn(gross);
      if(next===gross)return gross;
      if(!Number.isSafeInteger(next)||next<gross)break;
      gross=next;
    }
    throw new RangeError("Nominal di luar rentang simulasi.");
  }

  function roundPkp(x) { return Math.max(0, floor(x / 1000) * 1000); }

  // PPh 21 tahunan (formulir A1 / pensiunan), PMK 168/2023.
  function pph21Tahunan(v) {
    const bruto = v.gaji + v.tunjPph + v.tunjLain + v.honor + v.premi + v.natura + v.bonus;
    const bulan = Math.max(1, v.akhir - v.awal + 1);
    const pensiunan = v.tjenis === "pensiun";
    const capBulan = pensiunan ? 200000 : 500000;
    const biaya = Math.min(percent(bruto,5), capBulan * bulan);
    const pengurang = biaya + v.iuran + v.zakat;
    const neto = bruto - pengurang;
    const disetahunkan = v.status === "disetahunkan";
    const netoSetahun = disetahunkan ? floor((neto + v.netoSebelum) * 12 / bulan) : neto + v.netoSebelum;
    const ptkp = PTKP[v.ptkp];
    const pkp = roundPkp(netoSetahun - ptkp);
    let pphSetahun = pasal17(pkp);
    if (disetahunkan) pphSetahun = Math.round(pphSetahun * bulan / 12);
    if (v.tanpaNpwp) pphSetahun = percent(pphSetahun,120);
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
      return { pkpFas, pkpNon, tax: Math.round((pkpFas * 11 + pkpNon * 22)/100) };
    }
    return { pkpFas: 0, pkpNon: pkp, tax: floor(pkp * 0.22) };
  }

  return { percent, vat, umkm, terKategori, terRate, terTax, layered, topRate, pasal17, grossUp, roundPkp, pph21Tahunan, pph31E };
})();

if (typeof module !== "undefined") module.exports = Calc;
