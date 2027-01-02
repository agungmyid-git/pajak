"use strict";

(() => {
  // ---------- format ----------
  const fmt = (n) => Math.round(n).toLocaleString("id-ID");
  const rp = (n) => (n < 0 ? "-Rp " : "Rp ") + fmt(Math.abs(n));
  const pct = (n) => Number(n).toLocaleString("id-ID", { maximumFractionDigits: 4 }) + "%";
  const parseMoney = (s) => Number(String(s ?? "").replace(/\D/g, "")) || 0;
  const parseNum = (s) => { const v = parseFloat(String(s ?? "").replace(/\./g, "").replace(",", ".")); return isFinite(v) ? v : 0; };

  const PTKP_OPTS = Object.keys(PTKP).map(k => [k, `${k} (Rp ${fmt(PTKP[k])})`]);
  const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
  const BULAN_OPTS = BULAN.map((b, i) => [String(i + 1), b]);
  const kodeOpts = list => list.map(([k,d,r]) => {
    const crypto=isCrypto({kode:k});
    const label=/^\d/.test(k)&&!crypto?k:"Simulasi";
    return [k,`${label} · ${d}${r!==undefined&&!crypto?` (${pct(r)})`:""}`];
  });
  const findRate = (list, k) => (list.find(x => x[0] === k) || [])[2] ?? 0;
  const findName = (list, k) => (list.find(x => x[0] === k) || [])[1] ?? "";

  const SKEMA = { id: "skema", type: "seg", label: "Skema penghitungan", options: [["gross", "Gross"], ["grossup", "Gross up"]], def: "gross" };
  const NPWP = (label) => ({ id: "tanpaNpwp", type: "check", label: label || "Penerima tidak memiliki NPWP (atau NIK yang terdaftar)" });

  // Hitung sederhana berbasis tarif tetap + gross up.
  function flatResult(v, rate, name, { surcharge = 1, dppLabel = "Penghasilan bruto (DPP)" } = {}) {
    const eff = rate * surcharge;
    const taxFn = (g) => Calc.percent(g,eff);
    const input = v.bruto;
    const gross = v.skema === "grossup" ? Calc.grossUp(input,taxFn) : input;
    const tax = taxFn(gross);
    const rows = [];
    if (v.skema === "grossup") rows.push(["Nilai bersih yang diinginkan", rp(input)]);
    rows.push([dppLabel, rp(gross)]);
    rows.push(["Tarif", pct(rate) + (surcharge !== 1 ? ` × ${surcharge * 100}% = ${pct(eff)}` : "")]);
    rows.push([name, rp(tax), "tax"]);
    return {
      rows,
      total: ["Diterima bersih", rp(gross - tax)],
      hero: [name, rp(tax)], split: { tax, net: gross - tax, taxLabel: name },
      formula: v.skema === "grossup"
        ? `Bruto = bersih ÷ (1 − ${pct(eff)}), lalu ${name} = bruto × ${pct(eff)}.`
        : `${name} = DPP × ${pct(eff)}. Bersih = DPP − ${name}.`
    };
  }

  const choice=(id,label,options,show)=>({id,label,type:'select',options,def:options[0][0],show});
  const flag=(id,label,show)=>({id,label,type:'check',show});
  const money=(id,label,show,hint)=>({id,label,type:'money',show,hint});
  const isCrypto=v=>['KR-DN','22-405-02','22-405-03'].includes(v.kode);
  const isImport=v=>/^22-100-0[1-5]$/.test(v.kode)||v.kode==='EMAS-IMP';
  const isMarket=v=>v.kode==='22-102-02';
  const limit22=v=>['22-100-06','22-900-01'].includes(v.kode)?10000000:v.kode==='INSTANSI'?2000000:0;
  const dtpLabel='PPh 21 DTP 2026 • Saya sudah memeriksa KLU pemberi kerja, NIK/NPWP terintegrasi, syarat penghasilan dan tidak menerima DTP lain.';
  const dtpHint='PMK 105/2025 • Pegawai tetap: bruto tetap dan teratur termasuk nonkas pada Januari atau bulan pertama bekerja maksimal Rp10 juta. Periksa KLU di lampiran. DTP dibayarkan tunai, tidak menambah bruto.';
  const law={
    pph21:'PP 58/2023, PMK 168/2023, PP 68/2009 dan PP 80/2010',
    pph23:'UU PPh Pasal 23, Pasal 4 ayat (3) dan PER-1/PJ/2023',
    pph42:'UU PPh Pasal 4 ayat (2), PP 91/2021, PP 9/2021, PP 9/2022, PP 14/1997 dan PP 55/2022 jo. PP 20/2026',
    pph22:'PMK 51/2025, PMK 50/2025 dan PMK 37/2025',
    pph15:'UU PPh Pasal 15 • tarif domestik sebelum P3B. Untuk kantor perwakilan dagang gunakan nilai ekspor bruto',
    badan:'UU PPh Pasal 17 dan 31E, PP 55/2022 • 19% hanya bagi perseroan terbuka yang memenuhi seluruh persyaratan',
    ppn:'PMK 131/2024 • skema umum, tidak termasuk DPP dan besaran khusus',
    ppnbm:'UU PPN Pasal 8, PP 73/2019 jo. PP 74/2021 dan PMK 141/2021 beserta perubahannya'
  };
  function compute23(v){
    if(v.kode==='24-101-01'){
      const r=flatResult(v,0,'PPh 23');
      r.formula='Dividen dalam negeri kepada WP badan dalam negeri dikecualikan dari objek PPh. Untuk orang pribadi gunakan menu PPh 4(2) • Dividen.';
      return r;
    }
    const special=v.kode==='24-103-01'&&v.norm;
    const r=flatResult(v,special?6:findRate(PPH23,v.kode),'PPh 23',{surcharge:v.tanpaNpwp?2:1});
    if(special){
      if(v.tanpaNpwp)return {error:'Periksa identitas dan bukti pemberitahuan NPPN terlebih dahulu.'};
      const tax=g=>Calc.percent(Calc.percent(g,40),15);
      const g=v.skema==='grossup'?Calc.grossUp(v.bruto,tax):v.bruto;
      const t=tax(g);
      return {hero:['PPh 23',rp(t)],total:['Diterima bersih',rp(g-t)],rows:[['Royalti bruto',rp(g)],['DPP 40%',rp(Calc.percent(g,40))],['PPh 23 • 15% dari DPP',rp(t),'tax']],formula:'Royalti orang pribadi dalam negeri pengguna NPPN dengan bukti yang sah. Tarif efektif 6% sebelum pembulatan.'};
    }
    return r;
  }
  // Tarif 0,5% juga berlaku bila pedagang tidak menyampaikan NPWP (Pasal 8 ayat (8)), jadi tanpa tambahan 100%.
  function computeMarket(v){
    const bebas=['pernyataan','skb','kecuali'].includes(v.pedagang);
    const r=flatResult({...v,bruto:v.omzet,skema:'gross'},bebas?0:findRate(PPH22,v.kode),'PPh 22',{dppLabel:'Omzet di tagihan'});
    r.total[0]='Setelah PPh 22';
    r.formula=bebas
      ?'Marketplace tidak memungut PPh 22. Penghasilan tetap terutang PPh sesuai ketentuan yang berlaku bagi pedagang. PMK 37/2025 Pasal 10.'
      :'PPh 22 = omzet di tagihan × 0,5%. Pungutan ini menjadi bagian pelunasan bagi pengguna PPh final, atau kredit pajak bagi pengguna tarif umum. Hasil belum dikurangi biaya marketplace. PMK 37/2025 Pasal 8.';
    if(v.pedagang==='kecuali')r.formula+=' Hanya untuk transaksi pulsa dan kartu perdana; emas, perhiasan, batu permata dan sejenisnya oleh pabrikan atau pedagang emas perhiasan atau pengusaha emas batangan; pengalihan hak atau PPJB tanah/bangunan; serta jasa pengiriman oleh orang pribadi mitra aplikasi angkutan. Penjualan lain di toko yang sama tetap dipungut.';
    if(v.pedagang==='belum')r.formula+=' Serahkan surat pernyataan omzet ke marketplace agar penjualan berikutnya tidak dipungut.';
    return r;
  }
  function compute22(v){
    if(isMarket(v))return computeMarket(v);
    const kr=isCrypto(v),limit=limit22(v);
    let rate=findRate(PPH22,v.kode);
    const old=kr&&v.period==='old';
    if(old) rate=v.dealer==='no'?0.2:0.1;
    if(isImport(v))v={...v,skema:"gross"};
    if(limit && !v.splitPay && v.bruto<=limit){
      const r=flatResult(v,0,'PPh 22');
      r.formula='Dikecualikan untuk pembayaran sampai '+rp(limit)+' di luar PPN, sepanjang tidak dipecah dari transaksi yang nilai sebenarnya lebih besar. PMK 51/2025 Pasal 4.';
      return r;
    }
    const r=flatResult(v,rate,'PPh 22',{surcharge:!kr && !v.kode.startsWith("22-40") && v.tanpaNpwp?2:1,dppLabel:'Dasar pemungutan'});
    if(kr)r.rows.unshift(['Periode',old?'Jan–Jul 2025':'Sejak Agustus 2025']);
    if(kr) r.formula+=(old?' Skema historis hingga 31 Juli 2025. Gunakan status pedagang saat transaksi.':' Sejak 1 Agustus 2025. Tarif atas nilai penjualan kripto, bukan laba. PMK 50/2025.');
    if(isImport(v)){
      r.formula='PPh 22 = nilai impor × tarif sesuai pos tarif. PPh dipungut sebagai tambahan pembayaran.';
      r.total=['Nilai impor + PPh 22',rp(r.split.net+2*r.split.tax)];
      r.split=null;
    }
    return r;
  }
  function compute42(v){
    if(v.kode==='28-419-01'){
      if(v.invest>v.bruto)return {error:'Bagian yang dikecualikan tidak boleh melebihi dividen.'};
      const base=v.bruto-v.invest,t=Calc.percent(base,10);
      return {hero:['PPh final',rp(t)],total:['Setelah PPh',rp(v.bruto-t)],rows:[['Dividen bruto',rp(v.bruto)],['Bagian dikecualikan',rp(v.invest)],['DPP',rp(base)],['Setor sendiri 10%',rp(t),'tax']],formula:'Orang pribadi dalam negeri. Hanya bagian yang memenuhi ketentuan investasi dan pelaporan yang dikecualikan.'};
    }
    if(v.kode==="PENDIRI")v={...v,skema:"gross"};
    const r=flatResult(v,findRate(PPH42,v.kode),'PPh 4(2)');
    if(['28-401-01','28-401-02','28-401-03','28-401-06'].includes(v.kode))r.formula+=' Bunga obligasi umum. Cek pengecualian bank/dana pensiun dan ketentuan P3B untuk penerima luar negeri.';
    if(v.kode==='PENDIRI'){r.formula='Tambahan satu kali jika berlaku. Gunakan nilai saham pendiri sesuai ketentuan, terpisah dari PPh penjualan di bursa.';r.total=['Tambahan PPh',rp(r.split.tax)];r.split=null;}
    if(v.kode==='28-407-01')r.formula+=' Tambahan saham pendiri 0,5% dihitung terpisah, bukan setiap penjualan.';
    if(v.kode.startsWith('28-423'))r.formula+=' Untuk menghitung bagian omzet yang melampaui Rp500 juta, gunakan Alat Lainnya → Pajak UMKM.';
    return r;
  }

  // ---------- definisi kalkulator ----------
  const MODULES = [
    {
      id: "pph21", label: "PPh 21",
      intro: "Pemotongan atas penghasilan orang pribadi: pegawai, pensiunan, bukan pegawai. Memakai tarif efektif (TER) PP 58/2023 dan PMK 168/2023.",
      fields: [
        { id: "jenis", type: "select", label: "Jenis pemotongan", options: [["bulanan", "PPh 21 Bulanan (TER)"], ["final", "PPh 21 Final"], ["tidakfinal", "PPh 21 Tidak Final (bukan pegawai, dll.)"], ["tahunan", "PPh 21 Tahunan / Masa Terakhir"]], def: "bulanan" },
        { id: "kodeBln", type: "select", label: "Kode objek pajak", options: kodeOpts(PPH21_KODE.bulanan), def: "21-100-01", show: v => v.jenis === "bulanan" },
        { id: "kodeFinal", type: "select", label: "Kode objek pajak", options: kodeOpts(PPH21_KODE.final), def: "21-401-01", show: v => v.jenis === "final" },
        { id: "kodeTF", type: "select", label: "Kode objek pajak", options: kodeOpts(PPH21_KODE.tidakfinal), def: "21-100-09", show: v => v.jenis === "tidakfinal" },
        { id: "bayar", type: "seg", label: "Cara pembayaran", options: [["bulanan", "Bulanan"], ["harian", "Harian / mingguan / borongan"]], def: "harian", show: v => v.jenis === "tidakfinal" && v.kodeTF === "21-100-03" },
        { ...SKEMA, show: v => v.jenis !== "tahunan" },
        { id: "golongan", type: "select", label: "Golongan / pangkat", options: [["0", "Golongan I dan II, Tamtama, Bintara (0%)"], ["5", "Golongan III, Perwira Pertama (5%)"], ["15", "Golongan IV, Perwira Menengah/Tinggi, Pejabat Negara (15%)"]], def: "5", show: v => v.jenis === "final" && v.kodeFinal === "21-402-01" },
        { id: "bruto", type: "money", label: v => brutoLabel(v), show: v => v.jenis !== "tahunan" },
        { id: "hari", type: "number", label: "Jumlah hari kerja dalam pembayaran ini", def: "1", show: v => isHarian(v) },
        { id: "akumulasi", type: "money", label: v => v.jenis === "final" ? "Akumulasi pembayaran sebelumnya (jenis yang sama)" : "Penghasilan yang sudah dipotong PPh 21 pada masa yang sama", hint: "Isi 0 jika tidak ada.", show: v => usesTer(v) || (v.jenis === "final" && v.kodeFinal !== "21-402-01" && !v.later) },
        { id: "ptkp", type: "select", label: "Status PTKP", options: PTKP_OPTS, def: "TK/0", show: v => usesTer(v) || v.jenis === "tahunan" },
        // tahunan
        { id: "tjenis", type: "seg", label: "Penerima", options: [["pegawai", "Pegawai tetap (A1)"], ["pensiun", "Pensiunan"]], def: "pegawai", show: v => v.jenis === "tahunan" },
        { id: "status", type: "seg", label: "Status penghitungan", options: [["setahun", "Setahun penuh"], ["disetahunkan", "Disetahunkan"]], def: "setahun", show: v => v.jenis === "tahunan", hint: "Disetahunkan dipakai untuk pegawai yang bekerja kurang dari setahun, misalnya baru masuk dari luar negeri." },
        { id: "awal", type: "select", label: "Masa awal", options: BULAN_OPTS, def: "1", half: true, show: v => v.jenis === "tahunan" },
        { id: "akhir", type: "select", label: "Masa akhir", options: BULAN_OPTS, def: "12", half: true, show: v => v.jenis === "tahunan" },
        { id: "gaji", type: "money", label: v => v.tjenis === "pensiun" ? "Uang pensiun" : "Gaji / uang pensiun berkala", show: v => v.jenis === "tahunan", group: "Penghasilan bruto pada masa tersebut" },
        { id: "tunjPph", type: "money", label: "Tunjangan PPh", show: v => v.jenis === "tahunan" },
        { id: "tunjLain", type: "money", label: "Tunjangan lainnya, uang lembur, dsb.", show: v => v.jenis === "tahunan" },
        { id: "honor", type: "money", label: "Honorarium dan imbalan lain sejenis", show: v => v.jenis === "tahunan" },
        { id: "premi", type: "money", label: "Premi asuransi yang dibayar pemberi kerja", show: v => v.jenis === "tahunan" },
        { id: "natura", type: "money", label: "Natura dan kenikmatan yang dikenakan PPh 21", show: v => v.jenis === "tahunan" },
        { id: "bonus", type: "money", label: "Tantiem, bonus, gratifikasi, jasa produksi, THR", show: v => v.jenis === "tahunan" },
        { id: "iuran", type: "money", label: "Iuran pensiun / JHT / THT yang dibayar pegawai", show: v => v.jenis === "tahunan", group: "Pengurang" },
        { id: "zakat", type: "money", label: "Zakat / sumbangan keagamaan wajib via pemberi kerja", show: v => v.jenis === "tahunan" },
        { id: "netoSebelum", type: "money", label: "Penghasilan neto masa sebelumnya (dari pemberi kerja lain)", show: v => v.jenis === "tahunan", group: "Data lain" },
        { id: "pphSebelum", type: "money", label: "PPh 21 yang dipotong masa sebelumnya (pemberi kerja lain)", show: v => v.jenis === "tahunan" },
        { id: "pphDipotong", type: "money", label: "PPh 21 yang sudah dipotong di masa pajak sebelumnya (mis. Januari–November)", show: v => v.jenis === "tahunan" },
        {...NPWP(),show:v=>v.jenis!=="final" || (v.kodeFinal!=="21-402-01" && v.later)},
        flag("later","Pembayaran tahun kalender ketiga atau berikutnya • nonfinal",v=>v.jenis==="final"&&v.kodeFinal!=="21-402-01"),
        {...flag("dtp",dtpLabel,v=>v.jenis==="bulanan"&&v.kodeBln==="21-100-01"||v.jenis==="tahunan"&&v.tjenis==="pegawai"||v.jenis==="tidakfinal"&&v.kodeTF==="21-100-03"),hint:dtpHint},
        money("awalDtp","Bruto tetap dan teratur bulan acuan (Rp)",v=>v.dtp && v.jenis!=="tidakfinal" && (v.jenis==="bulanan"&&v.kodeBln==="21-100-01"||v.jenis==="tahunan"&&v.tjenis==="pegawai"),"Isi bruto Januari atau bulan pertama bekerja, termasuk komponen tetap nonkas. Jangan masukkan THR.")
      ],
      compute: computePph21
    },
    {
      id: "pph23", label: "PPh 23",
      intro: "Pemotongan atas dividen, bunga, royalti, hadiah, sewa harta, dan imbalan jasa kepada wajib pajak dalam negeri.",
      fields: [
        { id: "kode", type: "select", label: "Kode objek pajak", options: kodeOpts(PPH23), def: "24-104-03", search: true },
        SKEMA,
        { id: "bruto", type: "money", label: v => v.skema === "grossup" ? "Nilai bersih yang diterima (Rp)" : "Penghasilan bruto, tidak termasuk PPN (Rp)" },
        flag("norm","Orang pribadi pengguna NPPN yang sudah menyerahkan bukti pemberitahuan sebelum pemotongan",v=>v.kode==="24-103-01"),
        {...NPWP("Penerima tidak memiliki NPWP (tarif 100% lebih tinggi)"),show:v=>v.kode!=="24-101-01"}
      ],
      compute: compute23,
      describe: v => findName(PPH23, v.kode)
    },
    {
      id: "pph42", label: "PPh 4(2)",
      intro: "PPh final Pasal 4 ayat (2): sewa tanah/bangunan, jasa konstruksi, bunga deposito, pengalihan tanah/bangunan, UMKM, dan lainnya.",
      fields: [
        { id: "kode", type: "select", label: "Kode objek pajak", options: kodeOpts(PPH42), def: "28-403-01", search: true },
        {...SKEMA,show:v=>!["28-419-01","PENDIRI"].includes(v.kode)},
        money("bruto",v=>v.kode==="PENDIRI"?"Nilai saham pendiri (Rp)":v.kode==="28-419-01"?"Dividen dalam negeri (Rp)":v.skema==="grossup"?"Target bersih (Rp)":"Jumlah bruto di luar PPN (Rp)"),
        money("invest","Bagian investasi yang memenuhi syarat pengecualian (Rp)",v=>v.kode==="28-419-01","Pastikan jenis, jangka waktu dan laporan realisasi investasi memenuhi ketentuan.")
      ],
      compute: compute42,
      describe: v => findName(PPH42, v.kode)
    },
    {
      id: "pph22", label: "PPh 22",
      intro: "Pemungutan atas impor, pembelian oleh instansi/BUMN, penjualan lewat marketplace, penjualan barang tertentu, dan barang sangat mewah.",
      fields: [
        { id: "kode", type: "select", label: "Kode objek pajak", options: kodeOpts(PPH22), def: "22-100-06", search: true },
        choice("period","Periode transaksi kripto",[["new","Mulai 1 Agustus 2025 • termasuk tahun 2026"],["old","Januari–Juli 2025 • tarif historis"]],isCrypto),
        choice("dealer","Status pedagang sebelum perubahan tarif",[["yes","Terdaftar di Bappebti • 0,1%"],["no","Bukan pedagang fisik terdaftar • 0,2%"]],v=>isCrypto(v)&&v.period==="old"),
        choice("pedagang","Status pedagang",[["kena","Dipungut 0,5% • badan, atau orang pribadi beromzet di atas Rp500 juta setahun"],["belum","Dipungut 0,5% • orang pribadi s.d. Rp500 juta, belum menyerahkan surat pernyataan"],["pernyataan","Tidak dipungut • orang pribadi s.d. Rp500 juta, sudah menyerahkan surat pernyataan"],["skb","Tidak dipungut • surat keterangan bebas sudah diserahkan ke marketplace"],["kecuali","Tidak dipungut • transaksi ini termasuk yang dikecualikan (pulsa, emas, tanah/bangunan, kurir mitra aplikasi)"]],isMarket),
        {...SKEMA,show:v=>!isImport(v)&&!isMarket(v)},
        money("bruto",v=>isImport(v)?"Nilai impor (Rp)":v.skema==="grossup"?"Target bersih (Rp)":"Nilai transaksi di luar PPN (Rp)",v=>!isMarket(v)),
        money("omzet","Omzet di tagihan, di luar PPN dan PPnBM (Rp)",isMarket,"Isi sebelum dikurangi diskon dan biaya marketplace. Tambahkan ongkir bila memakai kurir toko sendiri. Omzet Rp500 juta dihitung dari semua toko, online dan fisik."),
        flag("splitPay","Bagian dari transaksi yang nilai sebenarnya di atas batas pengecualian",v=>!!limit22(v)),
        {...NPWP("Tidak memiliki NPWP (hanya untuk objek yang dikenai tambahan 100%)"),show:v=>!isCrypto(v)&&!isMarket(v)&&!v.kode.startsWith("22-40")}
      ],
      compute: compute22,
      describe: v => findName(PPH22, v.kode)
    },
    {
      id: "pph15", label: "PPh 15",
      intro: "Norma penghitungan khusus untuk pelayaran, penerbangan, perwakilan dagang asing, dan maklon mainan anak.",
      fields: [
        { id: "kode", type: "select", label: "Kode objek pajak", options: kodeOpts(PPH15), def: "28-410-01" },
        SKEMA,
        { id: "bruto", type: "money", label: v => v.skema === "grossup" ? "Nilai bersih yang diterima (Rp)" : "Penghasilan bruto (Rp)" }
      ],
      compute: v => flatResult(v, findRate(PPH15, v.kode), "PPh 15"),
      describe: v => findName(PPH15, v.kode)
    },
    {
      id: "badan", label: "PPh Badan",
      intro: "PPh terutang wajib pajak badan dalam negeri berdasarkan Penghasilan Kena Pajak (PKP).",
      fields: [
        { id: "jenisTarif", type: "select", label: "Jenis tarif", options: [["31E", "Pasal 31E ayat (1): fasilitas 50% untuk peredaran bruto s.d. Rp50 miliar"], ["17_1b", "Pasal 17 ayat (1) huruf b: tarif 22%"], ["17_2b", "Pasal 17 ayat (2b): perseroan terbuka memenuhi syarat, tarif 19%"]], def: "31E" },
        { id: "peredaran", type: "money", label: "Peredaran bruto setahun (Rp)", show: v => v.jenisTarif === "31E" },
        { id: "pkp", type: "money", label: "Penghasilan Kena Pajak (Rp)" }
      ],
      compute: computeBadan
    },
    {
      id: "ppn", label: "PPN",
      intro: "Pajak Pertambahan Nilai tarif 12% (UU HPP). Untuk barang/jasa selain barang mewah dipakai DPP nilai lain 11/12 dari harga jual (PMK 131/2024).",
      fields: [
        { id: "jenisPpn", type: "select", label: "Jenis penyerahan", options: [["umum", "Barang/jasa umum (DPP nilai lain 11/12, efektif 11%)"], ["mewah", "Barang mewah kena PPnBM (12% dari harga jual)"]], def: "umum" },
        { id: "termasuk", type: "seg", label: "Harga yang dimasukkan", options: [["tidak", "Belum termasuk PPN"], ["ya", "Sudah termasuk PPN"]], def: "tidak" },
        { id: "harga", type: "money", label: v => v.termasuk === "ya" ? "Harga termasuk PPN (Rp)" : "Harga jual / penggantian (Rp)" }
      ],
      compute: computePpn
    },
    {
      id: "ppnbm", label: "PPnBM",
      intro: "Pajak Penjualan atas Barang Mewah. Tarif bergantung pada kelompok barang (10% sampai 200%).",
      fields: [
        { id: "tarifBm", type: "select", label: "Tarif PPnBM", options: PPNBM_TARIF.map(t => [String(t), pct(t)]), def: "20" },
        { id: "harga", type: "money", label: "Harga jual sebelum pajak (Rp)" },
        choice("bmBase","Porsi harga jual sebagai DPP PPnBM",[["100","100% • umum"],["20","20% • fasilitas tertentu"],["40","40% • fasilitas tertentu"],["manual","Masukkan DPP khusus sesuai aturan"]]),
        money("manualBase","DPP khusus PPnBM (Rp)",v=>v.bmBase==="manual","Gunakan ketentuan yang berlaku untuk jenis barang Anda."),
        { id: "denganPpn", type: "check", label: "Tampilkan juga PPN 12%" }
      ],
      compute: computePpnbm
    }
  ];

  function isHarian(v) { return v.jenis === "tidakfinal" && v.kodeTF === "21-100-03" && v.bayar === "harian"; }
  function usesTer(v) {
    return v.jenis === "bulanan" ||
      (v.jenis === "tidakfinal" && (v.kodeTF === "21-100-10" || (v.kodeTF === "21-100-03" && v.bayar === "bulanan")));
  }
  function brutoLabel(v) {
    if (v.skema === "grossup") return "Penghasilan yang ingin diterima bersih (Rp)";
    if (isHarian(v)) return "Penghasilan bruto pembayaran ini (Rp)";
    if (v.jenis === "bulanan") return "Penghasilan bruto sebulan (Rp)";
    return "Penghasilan bruto (Rp)";
  }

  // ---------- PPh 21 ----------
  function computePph21(v) {
    const late=v.jenis==="final" && v.kodeFinal!=="21-402-01" && v.later;
    const dtp=v.dtp && (v.jenis==="bulanan"&&v.kodeBln==="21-100-01" || v.jenis==="tahunan"&&v.tjenis==="pegawai" || v.jenis==="tidakfinal"&&v.kodeTF==="21-100-03");
    if(v.jenis==="final"&&!late)v={...v,tanpaNpwp:false};
    if(dtp&&v.tanpaNpwp)return {error:"DTP memerlukan NIK/NPWP terintegrasi."};
    if(dtp&&v.jenis!=="tidakfinal"&&(!v.awalDtp||v.awalDtp>10000000))return {error:"Periksa bruto tetap bulan acuan. Batas DTP Rp10 juta."};
    if(v.jenis==="tahunan"){
      if(dtp&&(v.netoSebelum||v.pphSebelum||v.status==="disetahunkan"))return {error:"DTP tahunan terbatas pada satu pemberi kerja dan seluruh masa kerja yang memenuhi syarat."};
      return computeTahunan({...v,dtp});
    }
    if(isHarian(v)&&!(Number.isInteger(parseNum(v.hari))&&parseNum(v.hari)>=1&&parseNum(v.hari)<=31))return {error:"Masukkan 1 sampai 31 hari kerja untuk masa ini."};
    const npwp = v.tanpaNpwp ? 1.2 : 1;
    const ak = v.akumulasi || 0;
    let taxFn, info = [], formula = "", name = "PPh 21", dppFn = (g) => g;

    if (usesTer(v)) {
      const kat = Calc.terKategori(v.ptkp);
      taxFn = (g) => Calc.terTax(g,v.ptkp,ak,npwp);
      info = (g) => [["Kategori TER", `${kat} (${v.ptkp})`], ["Tarif efektif bulanan", pct(Calc.terRate(g + ak, v.ptkp))]];
      formula = `PPh 21 = TER kategori ${kat} × penghasilan bruto sebulan${ak ? " (digabung dengan penghasilan sebelumnya di masa yang sama, lalu dikurangi PPh yang sudah dipotong)" : ""}.`;
    } else if (v.jenis === "final") {
      if(late){
        taxFn=g=>Calc.percent(Calc.pasal17(g),100,npwp);
        formula="Mulai tahun kalender ketiga, pembayaran ini dikenai PPh 21 nonfinal dengan tarif Pasal 17 atas bruto.";
      } else if (v.kodeFinal === "21-402-01") {
        const r = Number(v.golongan);
        taxFn = (g) => Calc.percent(g,r,npwp);
        info = () => [["Tarif", pct(r)]];
        formula = `PPh 21 final = bruto × ${pct(r)} sesuai golongan.`;
      } else {
        const layers = v.kodeFinal === "21-401-01" ? PESANGON : PENSIUN_SEKALIGUS;
        taxFn = (g) => Calc.layered(layers, g, ak);
        info = (g) => [["Tarif lapisan tertinggi", pct(Calc.topRate(layers, g + ak))]];
        formula = v.kodeFinal === "21-401-01"
          ? "Tarif pesangon (PP 68/2009): 0% s.d. Rp50 juta, 5% s.d. Rp100 juta, 15% s.d. Rp500 juta, 25% di atasnya. Dihitung kumulatif dengan pembayaran sebelumnya."
          : "Tarif pensiun/JHT/THT sekaligus (PP 68/2009): 0% s.d. Rp50 juta, 5% di atasnya. Dihitung kumulatif dengan pembayaran sebelumnya.";
      }
    } else if (isHarian(v)) {
      const hari = Math.max(1, Math.round(parseNum(v.hari)) || 1);
      taxFn = (g) => {
        const avg = g / hari;
        if (avg <= 450000) return 0;
        if (avg <= 2500000) return Calc.percent(g,0.5,npwp);
        return Math.round(Calc.pasal17(Math.round(g * 0.5)) * npwp);
      };
      dppFn = (g) => (g / hari > 2500000 ? Math.round(g * 0.5) : g);
      info = (g) => {
        const avg = g / hari;
        return [["Rata-rata sehari", rp(avg)], ["Tarif", avg <= 450000 ? "0% (s.d. Rp450.000 sehari)" : avg <= 2500000 ? "0,5% (TER harian)" : "Pasal 17 atas 50% bruto"]];
      };
      formula = "TER harian: 0% bila rata-rata sehari s.d. Rp450.000, 0,5% bila s.d. Rp2.500.000. Di atas itu: tarif Pasal 17 × 50% penghasilan bruto.";
    } else {
      const half = ["21-100-04", "21-100-05", "21-100-06", "21-100-07", "21-100-08", "21-100-09"].includes(v.kodeTF);
      const f = half ? 0.5 : 1;
      dppFn = (g) => Math.round(g * f);
      taxFn = (g) => Math.round(Calc.pasal17(Math.round(g * f)) * npwp);
      info = (g) => [["Tarif lapisan (Pasal 17)", pct(Calc.topRate(PASAL17, Math.round(g * f)))]];
      formula = half
        ? "Bukan pegawai: DPP = 50% × penghasilan bruto, dikenai tarif Pasal 17 (5%, 15%, 25%, 30%, 35%)."
        : "DPP = 100% penghasilan bruto, dikenai tarif Pasal 17 (5%, 15%, 25%, 30%, 35%).";
    }

    const input = v.bruto;
    const gross = v.skema === "grossup" ? Calc.grossUp(input, taxFn) : input;
    const tax = taxFn(gross);
    const rows = [];
    if (v.skema === "grossup") {
      rows.push(["Penghasilan yang diinginkan", rp(input)]);
      rows.push(["Tunjangan PPh (gross up)", rp(gross - input)]);
    }
    rows.push(["Penghasilan bruto", rp(gross)]);
    if (dppFn(gross) !== gross) rows.push(["Dasar pengenaan pajak", rp(dppFn(gross))]);
    rows.push(...info(gross));
    if (v.tanpaNpwp) rows.push(["Tanpa NPWP", "× 120%"]);
    rows.push([name, rp(tax), "tax"]);
    if(dtp){
      if(v.jenis==="tidakfinal" && (isHarian(v)?gross/Math.max(1,Math.round(parseNum(v.hari)))>500000:gross+ak>10000000))return {error:"Upah melebihi batas DTP pegawai tidak tetap (Rp500 ribu per hari atau Rp10 juta per bulan)."};
      rows.push(["DTP dibayar tunai",rp(tax)]);
      return {rows,total:["Diterima termasuk DTP",rp(gross)],hero:["PPh 21 DTP",rp(tax)],formula:formula+" PMK 105/2025. Insentif tunai ditambahkan setelah penghitungan pajak."};
    }
    return { rows, total: ["Diterima bersih", rp(gross - tax)], hero: ["PPh 21", rp(tax)], split: { tax, net: gross - tax, taxLabel: "PPh 21" }, formula };
  }

  function computeTahunan(v) {
    const t = Calc.pph21Tahunan({
      tjenis: v.tjenis, status: v.status, awal: Number(v.awal), akhir: Number(v.akhir), ptkp: v.ptkp,
      gaji: v.gaji, tunjPph: v.tunjPph, tunjLain: v.tunjLain, honor: v.honor, premi: v.premi, natura: v.natura, bonus: v.bonus,
      iuran: v.iuran, zakat: v.zakat, netoSebelum: v.netoSebelum, pphSebelum: v.pphSebelum, pphDipotong: v.pphDipotong,
      tanpaNpwp: v.tanpaNpwp
    });
    if (Number(v.akhir) < Number(v.awal)) return { error: "Masa akhir tidak boleh sebelum masa awal." };
    const rows = [
      ["Penghasilan bruto", rp(t.bruto)],
      [t.pensiunan ? "Biaya pensiun (5%, maks. Rp200.000/bulan)" : "Biaya jabatan (5%, maks. Rp500.000/bulan)", rp(-t.biaya)],
      ["Iuran pensiun/JHT dan zakat", rp(-(v.iuran + v.zakat))],
      ["Penghasilan neto", rp(t.neto)]
    ];
    if (v.netoSebelum) rows.push(["Neto masa sebelumnya", rp(v.netoSebelum)]);
    rows.push([t.disetahunkan ? `Neto disetahunkan (× 12/${t.bulan})` : "Neto setahun", rp(t.netoSetahun)]);
    rows.push([`PTKP (${v.ptkp})`, rp(-t.ptkp)]);
    rows.push(["Penghasilan Kena Pajak (dibulatkan ribuan)", rp(t.pkp)]);
    rows.push([`PPh 21 Pasal 17${t.disetahunkan ? ` × ${t.bulan}/12` : ""}${v.tanpaNpwp ? " × 120%" : ""}`, rp(t.pphSetahun)]);
    if (v.pphSebelum) rows.push(["PPh 21 masa sebelumnya", rp(-v.pphSebelum)]);
    rows.push(["PPh 21 terutang", rp(t.terutang), "tax"]);
    rows.push(["Sudah dipotong di masa sebelumnya", rp(-v.pphDipotong)]);
    if(v.dtp){
      rows.push(["DTP masa terakhir",rp(Math.max(0,t.akhirMasa))],["Kelebihan DTP tidak dikembalikan",rp(Math.max(0,-t.akhirMasa))]);
      return {rows,total:["DTP tunai masa terakhir",rp(Math.max(0,t.akhirMasa))],hero:["PPh 21 setahun",rp(t.terutang)],formula:"PMK 105/2025. Asumsi seluruh potongan sebelumnya merupakan DTP. Kelebihan tidak dikembalikan lagi ke pegawai."};
    }
    const label = t.akhirMasa >= 0 ? `PPh 21 masa ${BULAN[Number(v.akhir) - 1]}` : "Lebih dipotong (dikembalikan)";
    return {
      rows,
      total: [label, rp(Math.abs(t.akhirMasa))],
      hero: ["PPh 21 setahun", rp(t.terutang)], split: { tax: Math.max(0, t.terutang), net: Math.max(0, t.bruto - Math.max(0, t.terutang)), taxLabel: "PPh 21 setahun", netLabel: "Sisa penghasilan" },
      formula: "Neto = bruto − biaya jabatan/pensiun − iuran − zakat. PKP = neto setahun − PTKP. PPh setahun memakai tarif Pasal 17, lalu dikurangi PPh yang sudah dipotong dengan TER."
    };
  }

  function computeBadan(v) {
    if(v.jenisTarif==="31E"&&!v.peredaran&&v.pkp)return {error:"Isi peredaran bruto untuk menguji fasilitas Pasal 31E."};
    const pkp = Calc.roundPkp(v.pkp);
    const rows = [];
    let tax, formula;
    if (v.jenisTarif === "31E") {
      const r = Calc.pph31E(v.peredaran, pkp);
      tax = r.tax;
      rows.push(["Peredaran bruto", rp(v.peredaran)], ["PKP (dibulatkan ribuan)", rp(pkp)],
        ["PKP mendapat fasilitas (tarif 11%)", rp(r.pkpFas)], ["PKP tanpa fasilitas (tarif 22%)", rp(r.pkpNon)]);
      formula = "Peredaran s.d. Rp4,8 miliar: seluruh PKP 11%. Rp4,8–50 miliar: PKP fasilitas = Rp4,8 miliar ÷ peredaran × PKP, kena 11%; sisanya 22%. Di atas Rp50 miliar: 22%.";
    } else {
      const rate = v.jenisTarif === "17_2b" ? 19 : 22;
      tax = Math.floor(pkp * rate / 100);
      rows.push(["PKP (dibulatkan ribuan)", rp(pkp)], ["Tarif", pct(rate)]);
      formula = `PPh Badan = PKP × ${pct(rate)}.`;
    }
    return { rows, total: ["PPh Badan terutang", rp(tax)], hero: ["PPh Badan", rp(tax)], split: { tax, net: Math.max(0, pkp - tax), taxLabel: "PPh Badan", netLabel: "Laba setelah pajak" }, formula };
  }

  function computePpn(v) {
    const umum = v.jenisPpn === "umum";
    const eff = umum ? 11 : 12;
    const {price:harga,base:dpp,tax:ppn}=Calc.vat(v.harga,v.termasuk==="ya",umum);
    const rows = [["Harga jual / penggantian", rp(harga)]];
    if (umum) rows.push(["DPP nilai lain (11/12)", rp(dpp)]);
    rows.push(["Tarif PPN", "12%"], ["PPN", rp(ppn), "tax"]);
    return {
      rows,
      total: ["Harga termasuk PPN", rp(harga + ppn)],
      hero: ["PPN", rp(ppn)], split: { tax: ppn, net: harga, taxLabel: "PPN", netLabel: "Harga jual" },
      formula: umum ? "PPN = 12% × (11/12 × harga jual), setara 11% dari harga jual." : "PPN = 12% × harga jual."
    };
  }

  function computePpnbm(v) {
    const r = Number(v.tarifBm);
    if(["20","40"].includes(v.bmBase)&&r!==15)return {error:"Contoh DPP 20% dan 40% khusus kendaraan tertentu dengan tarif 15%. Gunakan DPP manual untuk ketentuan lain."};
    const dpp=v.bmBase==="manual"?v.manualBase:Calc.percent(v.harga,Number(v.bmBase));
    if(dpp>v.harga)return {error:"Periksa nilai DPP dan harga jual."};
    const bm = Calc.percent(dpp,r);
    const rows = [["Harga jual",rp(v.harga)],["DPP PPnBM",rp(dpp)], ["Tarif PPnBM", pct(r)], ["PPnBM", rp(bm), "tax"]];
    let total = v.harga + bm;
    if (v.denganPpn) {
      const ppn = Calc.percent(v.harga,12);
      rows.push(["PPN 12%", rp(ppn), "tax"]);
      total += ppn;
    }
    return { rows, total: ["Harga termasuk pajak", rp(total)], hero: ["Total pajak", rp(total - v.harga)], split: { tax: total - v.harga, net: v.harga, taxLabel: "Pajak", netLabel: "Harga jual" }, formula: "PPnBM = DPP × tarif. PPN opsional dihitung dari harga jual penuh. Verifikasi kategori barang sebelum memilih DPP khusus." };
  }

  // ---------- UI ----------
  const $ = (s, el = document) => el.querySelector(s);
  const state = {};
  let current = MODULES[0];

  function getValues(mod) {
    const s = state[mod.id] || (state[mod.id] = {});
    const v = {};
    for (const f of mod.fields) {
      const raw = s[f.id] ?? f.def ?? (f.type === "check" ? false : "");
      v[f.id] = f.type === "money" ? parseMoney(raw) : raw;
    }
    return v;
  }

  function el(tag, attrs = {}, ...kids) {
    const e = document.createElement(tag);
    for (const [k, val] of Object.entries(attrs)) {
      if (k === "class") e.className = val;
      else if (k.startsWith("on")) e.addEventListener(k.slice(2), val);
      else if (val !== false && val != null) e.setAttribute(k, val === true ? "" : val);
    }
    for (const kid of kids.flat()) if (kid != null) e.append(kid);
    return e;
  }

  const TAB_SUB = { pph21: "Karyawan", pph23: "Jasa & sewa", pph42: "Final", pph22: "Impor & beli", pph15: "Pelayaran", badan: "Perusahaan", ppn: "Tarif 12%", ppnbm: "Brg. mewah" };
  const TOOLS = [];
  const allViews = () => [...MODULES, ...TOOLS];
  const isTool = (m) => TOOLS.includes(m);
  function go(m) { current = m; if (location.hash.slice(1) !== m.id) history.replaceState(null, "", "#" + m.id); renderAll(); }
  function renderTabs() {
    const mk = (m) => el("button", { type: "button", role: "tab", "aria-selected": String(m === current), onclick: () => go(m) },
      el("span", { class: "t" }, m.label), el("span", { class: "s" }, m.sub || TAB_SUB[m.id] || ""));
    const nav = $("#tabs");
    nav.innerHTML = "";
    MODULES.forEach(m => nav.append(mk(m)));
    const tools = $("#tools");
    tools.innerHTML = "";
    const ext = $("#extra");
    ext.replaceChildren();
    if (current.extra) $("#more").open = true;
    TOOLS.forEach(m => (m.extra ? ext : tools).append(mk(m)));
  }

  function renderForm() {
    const mod = current;
    const s = state[mod.id] || (state[mod.id] = {});
    const v = getValues(mod);
    const form = $("#form");
    const focusId = document.activeElement?.dataset?.fid;
    const caret = document.activeElement?.selectionStart;
    form.innerHTML = "";
    $("#title").textContent = mod.label;
    $("#intro").textContent = mod.intro;

    let row = null;
    for (const f of mod.fields) {
      if (f.show && !f.show(v)) continue;
      if (f.group) form.append(el("div", { class: "group" }, f.group));
      const label = typeof f.label === "function" ? f.label(v) : f.label;
      const id = `f-${mod.id}-${f.id}`;
      const raw = s[f.id] ?? f.def ?? "";
      let control;
      if (f.type === "select") {
        control = el("select", { id, "data-fid": f.id, onchange: (e) => { s[f.id] = e.target.value;
          if(["kode","kodeBln","kodeTF","kodeFinal","jenis","tjenis"].includes(f.id)){
            for(const key of ["norm","splitPay","dtp","awalDtp","period","dealer","invest","later","akumulasi"]) delete s[key];
          }
          renderAll(); } },
          f.options.map(([val, text]) => el("option", { value: val, selected: String(raw) === val }, text)));
      } else if (f.type === "seg") {
        control = el("div", { class: "seg", role: "group", "aria-label": label },
          f.options.map(([val, text]) => el("button", { type: "button", "aria-pressed": String(raw === val), onclick: () => { s[f.id] = val; renderAll(); } }, text)));
      } else if (f.type === "check") {
        const box = el("label", { class: "check" },
          el("input", { type: "checkbox", id, checked: !!s[f.id], onchange: (e) => { s[f.id] = e.target.checked; renderAll(); } }),
          el("span", {}, label));
        form.append(box); if(f.hint)form.append(el("p",{class:"hint"},f.hint));
        continue;
      } else {
        const isMoney = f.type === "money";
        control = el("input", {
          id, "data-fid": f.id, inputmode: isMoney ? "numeric" : "decimal", autocomplete: "off", placeholder: "0",
          value: isMoney ? (parseMoney(raw) ? fmt(parseMoney(raw)) : "") : raw,
          oninput: (e) => {
            if (isMoney) formatMoneyInput(e.target);
            s[f.id] = e.target.value;
            renderResult();
          }
        });
      }
      const wrap = el("div", { class: "field" + (f.half ? " half" : "") },
        f.type === "seg" ? el("span", { class: "label" }, label) : el("label", { for: id }, label),
        control,
        f.hint ? el("p", { class: "hint" }, f.hint) : null);
      if (f.half) {
        if (!row) { row = el("div", { class: "row2" }); form.append(row); }
        row.append(wrap);
        if (row.children.length === 2) row = null;
      } else {
        row = null;
        form.append(wrap);
      }
    }
    if (focusId) {
      const f = form.querySelector(`[data-fid="${focusId}"]`);
      if (f) { f.focus(); try { if (caret != null) f.setSelectionRange(caret, caret); } catch (_) {} }
    }
  }

  function formatMoneyInput(input) {
    const raw = input.value;
    const caret = input.selectionStart ?? raw.length;
    const digitsBefore = raw.slice(0, caret).replace(/\D/g, "").length;
    const digits = raw.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
    const out = digits.length>15 ? digits : digits ? Number(digits).toLocaleString("id-ID") : "";
    input.value = out;
    let pos = 0, seen = 0;
    while (pos < out.length && seen < digitsBefore) { if (/\d/.test(out[pos])) seen++; pos++; }
    try { input.setSelectionRange(pos, pos); } catch (_) {}
  }

  let lastResult = null;
  function renderResult() {
    const mod = current;
    const v = getValues(mod);
    const r = mod.fields.some(f=>f.type==="money" && (!f.show||f.show(v)) && v[f.id]>9999999999999) ? {error:"Maksimal 13 digit per nominal."}:mod.compute(v);
    if(!r.error){
      if(mod.id==="ppn"&&v.termasuk==="ya")r.formula+=" Nilai PPN ditentukan dari selisih total dan harga sebelum PPN setelah pembulatan.";
      r.formula+=" · "+law[mod.id];
    }
    lastResult = { mod, v, r };
    const box = $("#rows");
    box.innerHTML = "";
    if (r.error) {
      box.append(el("p", { class: "error" }, r.error));
      $("#totalLabel").textContent = "";
      $("#totalValue").textContent = "";
      $("#formula").textContent = "";
      $("#heroLabel").textContent = $("#dockLabel").textContent = "Periksa isian";
      $("#objek").hidden=true;$("#dockSub").textContent="";
      $("#heroValue").textContent = "–";
      $("#dockValue").textContent = "–";
      $("#split").hidden = true;
      return;
    }
    const desc = mod.describe ? mod.describe(v) : "";
    $("#objek").textContent = desc;
    $("#objek").hidden = !desc;
    for (const [k, val, kind] of r.rows) {
      box.append(el("div", { class: "line" + (kind === "tax" ? " tax" : "") }, el("span", {}, k), el("strong", {}, val)));
    }
    $("#totalLabel").textContent = r.total[0];
    $("#totalValue").textContent = r.total[1];
    $("#formula").textContent = r.formula || "";
    const hero = r.hero || r.total;
    $("#heroLabel").textContent = hero[0];
    $("#heroValue").textContent = hero[1];
    $("#dockLabel").textContent = hero[0];
    $("#dockValue").textContent = hero[1];
    $("#dockSub").textContent = `${r.total[0]}: ${r.total[1]}`;
    renderSplit(r.split);
  }

  function renderSplit(sp) {
    const box = $("#split");
    if (!sp || sp.tax + sp.net <= 0) { box.hidden = true; return; }
    box.hidden = false;
    const share = sp.tax / (sp.tax + sp.net) * 100;
    $("#splitTax").style.width = Math.max(share, sp.tax > 0 ? 1.5 : 0) + "%";
    $("#splitTaxLabel").textContent = `${sp.taxLabel} ${pct(Math.round(share * 100) / 100)}`;
    $("#splitNetLabel").textContent = `${sp.netLabel || "Diterima bersih"} ${pct(Math.round((100 - share) * 100) / 100)}`;
  }

  function renderAll() {
    renderTabs();
    const tool = isTool(current);
    $("#calcView").hidden = tool;
    $("#toolView").hidden = !tool;
    document.body.classList.toggle("tool-mode", tool);
    if (tool) { const v = $("#toolView"); v.innerHTML = ""; current.render(v); }
    else { renderForm(); renderResult(); }
  }

  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg; t.classList.add("show");
    clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove("show"), 1800);
  }

  $("#copy").addEventListener("click", async () => {
    if (!lastResult || lastResult.r.error) return;
    const { mod, v, r } = lastResult;
    const lines = [`Kalkulator ${mod.label}`];
    const desc = mod.describe ? mod.describe(v) : "";
    if (desc) lines.push(desc);
    for (const [k, val] of r.rows) lines.push(`${k}: ${val}`);
    lines.push(`${r.total[0]}: ${r.total[1]}`);
    const text = lines.join("\n");
    try { await navigator.clipboard.writeText(text); }
    catch (_) {
      const ta = document.createElement("textarea");
      ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand("copy"); ta.remove();
    }
    toast("Hasil disalin");
  });

  $("#reset").addEventListener("click", () => { state[current.id] = {}; renderAll(); });

  // ---------- riwayat ----------
  const HKEY = "riwayat-v1";
  const loadHistory = () => { try { return JSON.parse(localStorage.getItem(HKEY)) || []; } catch (_) { return []; } };
  const saveHistory = (h) => localStorage.setItem(HKEY, JSON.stringify(h.slice(0, 100)));
  $("#save").addEventListener("click", () => {
    if (!lastResult || lastResult.r.error) return;
    const { mod, v, r } = lastResult;
    const h = loadHistory();
    h.unshift({
      note:r.formula, version:21, id: Date.now(), at: new Date().toISOString(), mod: mod.id, label: mod.label,
      desc: mod.describe ? mod.describe(v) : (v.jenis ? ({ bulanan: "Bulanan (TER)", final: "Final", tidakfinal: "Tidak final", tahunan: "Tahunan" })[v.jenis] : ""),
      hero: r.hero || r.total, total: r.total, rows: r.rows, state: { ...(state[mod.id] || {}) }
    });
    saveHistory(h);
    toast("Tersimpan di riwayat");
  });

  // ---------- cetak / PDF ----------
  function printDoc({ title, subtitle, rows = [], total, table, note }) {
    const meta = JSON.parse(localStorage.getItem("cetak-meta") || "{}");
    const dlg = $("#printDialog");
    for (const k of ["pemotong", "penerima", "idPenerima", "masa"]) dlg.querySelector(`[name=${k}]`).value = meta[k] || "";
    dlg.onclose = () => {
      if (dlg.returnValue !== "ok") return;
      const m = {};
      for (const k of ["pemotong", "penerima", "idPenerima", "masa"]) m[k] = dlg.querySelector(`[name=${k}]`).value.trim();
      localStorage.setItem("cetak-meta", JSON.stringify(m));
      const area = $("#printArea");
      area.innerHTML = "";
      const metaRows = [["Pemotong / pemberi penghasilan", m.pemotong], ["Penerima penghasilan", m.penerima], ["NPWP / NIK penerima", m.idPenerima], ["Masa / tanggal", m.masa]].filter(x => x[1]);
      area.append(...[
        el("div", { class: "p-head" },
          el("div", {}, el("div", { class: "p-title" }, "Ringkasan Perhitungan Pajak"), el("div", { class: "p-sub" }, title + (subtitle ? " · " + subtitle : ""))),
          el("div", { class: "p-date" }, "Dibuat " + new Date().toLocaleString("id-ID", { dateStyle: "long", timeStyle: "short" }))),
        metaRows.length ? el("table", { class: "p-meta" }, metaRows.map(([k, val]) => el("tr", {}, el("th", {}, k), el("td", {}, val)))) : null,
        rows.length ? el("table", { class: "p-rows" }, rows.map(([k, val, kind]) => el("tr", { class: kind === "tax" ? "tax" : "" }, el("td", {}, k), el("td", {}, val))),
          total ? el("tr", { class: "total" }, el("td", {}, total[0]), el("td", {}, total[1])) : null) : null,
        table || null,
        note ? el("p", { class: "p-note" }, note) : null,
        el("p", { class: "p-foot" }, "Dokumen ini adalah hasil simulasi dari pajak.agung.my.id, bukan bukti potong resmi. Bukti potong resmi diterbitkan oleh pemotong melalui Coretax DJP.")].filter(Boolean));
      setTimeout(() => window.print(), 50);
    };
    dlg.showModal();
  }
  $("#print").addEventListener("click", () => {
    if (!lastResult || lastResult.r.error) return;
    const { mod, v, r } = lastResult;
    printDoc({ title: mod.label, subtitle: mod.describe ? mod.describe(v) : "", rows: r.rows, total: r.total, note: r.formula });
  });

  // tema terang/gelap
  const root = document.documentElement;
  const themeBtn = $("#theme");
  const applyTheme = (t) => {
    if (t) root.dataset.theme = t; else delete root.dataset.theme;
    const dark = t ? t === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
    themeBtn.setAttribute("aria-label", dark ? "Ganti ke mode terang" : "Ganti ke mode gelap");
    themeBtn.textContent = dark ? "☀" : "☾";
    document.querySelector('meta[name="theme-color"]').content = dark ? "#0a1817" : "#0b716d";
  };
  applyTheme(localStorage.getItem("theme"));
  themeBtn.addEventListener("click", () => {
    const dark = root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
    const next = dark ? "light" : "dark";
    localStorage.setItem("theme", next);
    applyTheme(next);
  });

  // ringkasan melayang di layar kecil, disembunyikan saat kartu hasil terlihat
  const dock = $("#dock");
  const topbar = $("#topbar");
  const onScroll = () => topbar.classList.toggle("scrolled", window.scrollY > 8);
  window.addEventListener("scroll", onScroll, { passive: true }); onScroll();
  dock.addEventListener("click", () => $("#result").scrollIntoView({ behavior: "smooth", block: "start" }));
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([e]) => dock.classList.toggle("hide", e.isIntersecting), { threshold: 0.15 }).observe($("#result"));
  }

  window.addEventListener("hashchange", () => {
    const m = allViews().find(x => x.id === location.hash.slice(1));
    if (m && m !== current) { current = m; renderAll(); }
  });

  // API untuk tools.js
  window.App = {
    el, fmt, rp, pct, parseMoney, parseNum, toast, printDoc, loadHistory, saveHistory, PTKP_OPTS, BULAN, formatMoneyInput,
    registerTool: (t) => TOOLS.push(t),
    open: (modId, st) => { const m = MODULES.find(x => x.id === modId); if (!m) return; state[modId] = { ...st }; go(m); window.scrollTo({ top: 0, behavior: "smooth" }); }
  };
  document.addEventListener("DOMContentLoaded", () => {
    const fromHash = allViews().find(m => m.id === location.hash.slice(1));
    if (fromHash) current = fromHash;
    renderAll();
  });
})();
