"use strict";

// Alat tambahan: simulasi setahun, PPh 21 massal, kalender jatuh tempo, riwayat.
(() => {
  const { el, fmt, rp, pct, parseMoney, toast, printDoc, loadHistory, saveHistory, PTKP_OPTS, BULAN, formatMoneyInput } = window.App;

  // ---------- komponen kecil ----------
  const store = {};
  function moneyField(st, key, label, hint, onChange) {
    return el("div", { class: "field" },
      el("label", { for: "t-" + key }, label),
      el("input", {
        id: "t-" + key, inputmode: "numeric", autocomplete: "off", placeholder: "0",
        value: st[key] ? fmt(st[key]) : "",
        oninput: (e) => { formatMoneyInput(e.target); st[key] = parseMoney(e.target.value); onChange(); }
      }),
      hint ? el("p", { class: "hint" }, hint) : null);
  }
  function selectField(st, key, label, options, onChange, half) {
    return el("div", { class: "field" + (half ? " half" : "") },
      el("label", { for: "t-" + key }, label),
      el("select", { id: "t-" + key, onchange: (e) => { st[key] = e.target.value; onChange(); } },
        options.map(([v, t]) => el("option", { value: v, selected: String(st[key]) === v }, t))));
  }
  function checkField(st, key, label, onChange) {
    return el("label", { class: "check" },
      el("input", { type: "checkbox", checked: !!st[key], onchange: (e) => { st[key] = e.target.checked; onChange(); } }),
      el("span", {}, label));
  }
  function toolHead(title, intro) {
    return [el("h2", {}, title), el("p", { class: "intro" }, intro)];
  }
  function download(name, text, type = "text/csv;charset=utf-8") {
    const blob = new Blob(["﻿" + text], { type });
    const a = el("a", { href: URL.createObjectURL(blob), download: name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  const csvCell = (v) => /[";\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v);
  const toCsv = (rows) => rows.map(r => r.map(csvCell).join(";")).join("\r\n");
  function dataTable(head, body, foot) {
    return el("div", { class: "table-wrap" }, el("table", { class: "data" },
      el("thead", {}, el("tr", {}, head.map(h => el("th", {}, h)))),
      el("tbody", {}, body.map(r => el("tr", {}, r.map((c, i) => el("td", { class: i > 0 && typeof c === "string" && /^-?Rp|%$|^\d/.test(c) ? "num" : "" }, c))))),
      foot ? el("tfoot", {}, el("tr", {}, foot.map((c, i) => el("td", { class: i > 0 ? "num" : "" }, c)))) : null));
  }

  // ---------- simulasi setahun ----------
  const sim = store.sim = { ptkp: "TK/0", gaji: 10000000, tunj: 0, premi: 0, iuran: 0, zakat: 0, thr: 10000000, thrBulan: "4", bonus: 0, bonusBulan: "12", tanpaNpwp: false };
  function simulasi(st) {
    const npwp = st.tanpaNpwp ? 1.2 : 1;
    const months = [];
    let dipotong = 0;
    for (let m = 1; m <= 12; m++) {
      const extra = (Number(st.thrBulan) === m ? st.thr : 0) + (Number(st.bonusBulan) === m ? st.bonus : 0);
      const bruto = st.gaji + st.tunj + st.premi + extra;
      let tax, rate;
      if (m < 12) {
        tax = Calc.terTax(bruto,st.ptkp,0,npwp);
        rate = pct(Calc.terRate(bruto, st.ptkp));
        dipotong += tax;
      } else {
        const t = Calc.pph21Tahunan({
          tjenis: "pegawai", status: "setahun", awal: 1, akhir: 12, ptkp: st.ptkp,
          gaji: st.gaji * 12, tunjPph: 0, tunjLain: st.tunj * 12, honor: 0, premi: st.premi * 12, natura: 0, bonus: st.thr + st.bonus,
          iuran: st.iuran * 12, zakat: st.zakat * 12, netoSebelum: 0, pphSebelum: 0, pphDipotong: dipotong, tanpaNpwp: st.tanpaNpwp
        });
        tax = t.akhirMasa;
        rate = "Pasal 17";
        months.annual = t;
      }
      const dtp=st.dtp?Math.max(0,tax):0;
      const takeHome = bruto - st.premi - st.iuran - st.zakat - (st.dtp?0:tax);
      months.push({ m, bruto, extra, tax, rate, dtp, takeHome });
    }
    return months;
  }
  function renderSim(view) {
    const st = sim;
    const out = el("div", {});
    const update = () => {
      if(Object.values(st).some(x=>typeof x==="number" && x>9999999999999)){
        out.replaceChildren(el("p",{class:"error"},"Masukkan maksimal 13 digit per nominal."));return;
      }
      if(st.dtp && (st.tanpaNpwp || st.gaji+st.tunj+st.premi>10000000)) {
        out.replaceChildren(el("p",{class:"error"},"DTP memerlukan identitas terintegrasi dan bruto tetap Januari maksimal Rp10 juta.")); return;
      }
      const ms = simulasi(st);
      const t = ms.annual;
      const totBruto = ms.reduce((a, x) => a + x.bruto, 0);
      const totTax = ms.reduce((a, x) => a + x.tax, 0);
      const totTH = ms.reduce((a, x) => a + x.takeHome, 0);
      out.innerHTML = "";
      out.append(
        el("div", { class: "stats" },
          stat("PPh 21 setahun", rp(totTax), "tax"),
          stat("Take home setahun", rp(totTH)),
          stat("Rata-rata per bulan", rp(totTH / 12)),
          stat("PPh Desember", rp(ms[11].tax), ms[11].tax < 0 ? "good" : "")),
        dataTable(["Bulan", "Penghasilan bruto", "Tarif", "PPh 21", "DTP tunai", "Take home"],
          ms.map(x => [BULAN[x.m - 1] + (x.extra ? " ★" : ""), rp(x.bruto), x.rate, rp(x.tax), rp(x.dtp), rp(x.takeHome)]),
          ["Total", rp(totBruto), "", rp(totTax), rp(ms.reduce((n,x)=>n+x.dtp,0)), rp(totTH)]),
        el("p", { class: "hint" }, `★ termasuk THR/bonus. Desember dihitung ulang setahun: neto ${rp(t.netoSetahun)}, PKP ${rp(t.pkp)}, PPh setahun ${rp(t.pphSetahun)}, dikurangi yang sudah dipotong Januari–November ${rp(t.pphSetahun - ms[11].tax)}.${ms[11].tax < 0 ? (st.dtp?" Selisih negatif DTP tidak dibayarkan ulang.":" Nilai negatif berarti lebih potong dan dikembalikan ke pegawai.") : ""}`),
        el("div", { class: "actions" },
          el("button", { type: "button", class: "btn primary", onclick: () => printDoc({
            title: "Simulasi PPh 21 Setahun", subtitle: `PTKP ${st.ptkp}`,
            table: dataTable(["Bulan", "Bruto", "Tarif", "PPh 21", "DTP tunai", "Take home"], ms.map(x => [BULAN[x.m - 1], rp(x.bruto), x.rate, rp(x.tax), rp(x.dtp), rp(x.takeHome)]), ["Total", rp(totBruto), "", rp(totTax), rp(ms.reduce((n,x)=>n+x.dtp,0)), rp(totTH)]),
            note: (st.dtp?"PMK 105/2025. Kelebihan DTP tidak dibayar ulang. ":"")+"Januari–November memakai TER bulanan PP 58/2023. Desember memakai tarif Pasal 17 atas penghasilan setahun dikurangi PPh yang sudah dipotong."
          }) }, "Cetak / PDF"),
          el("button", { type: "button", class: "btn", onclick: () => download("simulasi-pph21-setahun.csv", toCsv([["Bulan", "Bruto", "Tarif", "PPh 21", "DTP tunai", "Take home"], ...ms.map(x => [BULAN[x.m - 1], x.bruto, x.rate, x.tax, x.dtp, x.takeHome])])) }, "Unduh CSV")));
    };
    const months = BULAN.map((b, i) => [String(i + 1), b]);
    view.append(el("div", { class: "layout" },
      el("section", { class: "card" },
        ...toolHead("Simulasi gaji setahun", "Lihat PPh 21 dan take home pegawai tetap per bulan, Januari sampai Desember, termasuk THR dan bonus. Desember otomatis dihitung ulang setahun."),
        selectField(st, "ptkp", "Status PTKP", PTKP_OPTS, update),
        el("div", { class: "group" }, "Per bulan"),
        moneyField(st, "gaji", "Gaji pokok", null, update),
        moneyField(st, "tunj", "Tunjangan tetap dan lainnya", null, update),
        moneyField(st, "premi", "Premi BPJS/asuransi ditanggung perusahaan", "JKK, JKM, dan BPJS Kesehatan bagian pemberi kerja. Menambah bruto, tapi tidak diterima tunai.", update),
        moneyField(st, "iuran", "Iuran JHT/JP yang dibayar pegawai", "Mengurangi penghasilan neto di Desember.", update),
        moneyField(st, "zakat", "Zakat via pemberi kerja", null, update),
        el("div", { class: "group" }, "Penghasilan tidak teratur"),
        moneyField(st, "thr", "THR", null, update),
        selectField(st, "thrBulan", "Dibayar bulan", months, update),
        moneyField(st, "bonus", "Bonus / tantiem", null, update),
        selectField(st, "bonusBulan", "Dibayar bulan", months, update),
        checkField(st,"dtp","PPh 21 DTP 2026 • KLU dan identitas memenuhi syarat sepanjang tahun, tidak menerima DTP lain",update),
        el("p",{class:"hint"},"PMK 105/2025. Asumsi gaji, tunjangan dan premi merupakan bruto tetap Januari. DTP dibayar tunai dan kelebihannya tidak dikembalikan lagi."),
        checkField(st, "tanpaNpwp", "Pegawai tidak memiliki NPWP/NIK terdaftar (tarif 120%)", update)),
      el("section", { class: "card wide" }, el("h2", {}, "Hasil per bulan"), out)));
    update();
  }
  function stat(label, value, kind) {
    return el("div", { class: "stat" + (kind ? " " + kind : "") }, el("span", {}, label), el("strong", {}, value));
  }

  // ---------- PPh 21 massal ----------
  const bulk = store.bulk = { text: "", skema: "gross" };
  function renderBulk(view) {
    const st = bulk;
    const out = el("div", {});
    const ta = el("textarea", { rows: 9, placeholder: "Budi\tTK/0\t8.500.000\nSari\tK/1\t12.000.000", oninput: (e) => { st.text = e.target.value; update(); } });
    ta.value = st.text;
    const update = () => {
      const rows = Massal.parse(st.text);
      out.innerHTML = "";
      if (!rows.length) { out.append(el("p", { class: "empty" }, "Belum ada data. Unggah file Excel atau tempel datanya.")); return; }
      const bad=rows.filter(r=>r.error);
      if(bad.length){
        out.append(el("p",{class:"error"},"Total ditahan agar tidak ada pegawai yang terlewat. "+bad.map(x=>x.error).join(" · ")+'. Gunakan tab atau titik koma. Untuk CSV koma, apit nominal seperti "10,000,000" dengan tanda kutip.'));return;
      }
      const ok = rows;
      if(st.dtp && ok.some(x=>x.tanpaNpwp)){
        out.append(el("p",{class:"error"},"Pisahkan pegawai tanpa NIK/NPWP dari kelompok DTP."));return;
      }
      const calc = ok.map(r => {
        const npwp = r.tanpaNpwp ? 1.2 : 1;
        const taxFn = (g) => Calc.terTax(g,r.ptkp,0,npwp);
        const gross = st.skema === "grossup" ? Calc.grossUp(r.bruto, taxFn) : r.bruto;
        const tax = taxFn(gross);
        return { ...r, gross, tax, kat: Calc.terKategori(r.ptkp), rate: Calc.terRate(gross, r.ptkp), net: st.dtp?gross:gross-tax };
      });
      const sum = (k) => calc.reduce((a, x) => a + x[k], 0);
      if(!["gross","tax","net"].every(k=>Number.isSafeInteger(sum(k)))){out.append(el("p",{class:"error"},"Pisahkan data menjadi kelompok yang lebih kecil."));return;}
      const head = ["Nama", "PTKP", "TER", "Bruto", "Tarif", st.dtp?"PPh 21 DTP":"PPh 21", "Bersih"];
      const body = calc.map(x => [x.nama + (x.tanpaNpwp ? " *" : ""), x.ptkp, x.kat, rp(x.gross), pct(x.rate), rp(x.tax), rp(x.net)]);
      const foot = [`${calc.length} pegawai`, "", "", rp(sum("gross")), "", rp(sum("tax")), rp(sum("net"))];
      out.append(
        el("div", { class: "stats" }, stat("Jumlah pegawai", String(calc.length)), stat(st.dtp?"PPh 21 DTP tunai":"Total PPh 21", rp(sum("tax")), "tax"), stat("Total bruto", rp(sum("gross")))),
        dataTable(head, body, foot),
        rows.some(r => r.error) ? el("p", { class: "error" }, `${rows.filter(r => r.error).length} baris dilewati karena PTKP atau bruto tidak terbaca: ` + rows.filter(r => r.error).map(r => `“${r.error.slice(0, 40)}”`).join(", ")) : "",
        calc.some(x => x.tanpaNpwp) ? el("p", { class: "hint" }, "* tanpa NPWP/NIK terdaftar, tarif 120%.") : "",
        el("div", { class: "actions" },
          el("button", { type: "button", class: "btn primary", onclick: () => download("pph21-massal.csv", toCsv([["Nama", "PTKP", "Kategori TER", "Bruto", "Tarif (%)", st.dtp?"PPh 21 DTP":"PPh 21", "Bersih"], ...calc.map(x => [x.nama, x.ptkp, x.kat, x.gross, String(x.rate).replace(".", ","), x.tax, x.net])])) }, "Unduh CSV (Excel)"),
          el("button", { type: "button", class: "btn", onclick: () => printDoc({ title: "PPh 21 Bulanan Massal", subtitle: st.skema === "grossup" ? "Gross up" : "Gross", table: dataTable(head, body, foot), note: "Tarif efektif bulanan PP 58/2023. "+(st.dtp?"PPh 21 DTP dibayar tunai. PMK 105/2025.":"") }) }, "Cetak / PDF")));
    };
    const msg = el("p", { class: "hint", role: "status" });
    const file = el("input", { type: "file", accept: ".xlsx,.xlsm,.csv,.txt,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", class: "file", onchange: async (e) => {
      const f = e.target.files[0]; if (!f) return;
      const input = e.target;
      try {
        if (/\.(csv|txt)$/i.test(f.name)) {
          st.text = await f.text();
          msg.textContent = `${f.name} dimuat.`;
        } else {
          const res = Massal.fromSheets(await Xlsx.read(await f.arrayBuffer()));
          if (!res) throw new Error("Tidak ada data pegawai yang terbaca. Pastikan ada kolom Nama, PTKP, dan Penghasilan bruto, atau pakai template.");
          st.text = res.text;
          msg.textContent = `${f.name}: ${res.count} pegawai dari lembar “${res.sheet}”.`;
        }
        msg.className = "hint";
        ta.value = st.text; update(); toast("Data dimuat");
      } catch (err) {
        msg.className = "error";
        msg.textContent = `${f.name} gagal dibaca. ${err.message}`;
      }
      input.value = ""; // agar file yang sama bisa dipilih lagi setelah diperbaiki
    } });
    view.append(el("div", { class: "layout" },
      el("section", { class: "card" },
        checkField(st,"dtp","Kelompok DTP 2026 • semua pegawai tetap telah lolos syarat PMK 105/2025, termasuk KLU, NIK/NPWP dan batas bruto tetap bulan acuan Rp10 juta. Pisahkan kelompok biasa.",update),
        ...toolHead("PPh 21 bulanan massal", "Hitung PPh 21 TER untuk banyak pegawai sekaligus. Unggah file Excel (.xlsx) atau CSV, atau salin kolomnya lalu tempel di sini: Nama, PTKP, Penghasilan bruto. Kolom NPWP opsional: isi “tidak” bila pegawai tanpa NPWP. File hanya dibaca di browser ini."),
        el("div", { class: "field" }, el("span", { class: "label" }, "Skema"),
          el("div", { class: "seg" }, [["gross", "Gross"], ["grossup", "Gross up"]].map(([v, t]) =>
            el("button", { type: "button", "aria-pressed": String(st.skema === v), onclick: (e) => { st.skema = v; e.target.parentNode.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(b === e.target))); update(); } }, t)))),
        el("div", { class: "field" }, el("label", {}, "Data pegawai"), ta),
        el("div", { class: "actions" },
          el("label", { class: "btn" }, "Unggah Excel / CSV", file),
          el("a", { class: "btn", href: "template-pph21-massal.xlsx", download: "template-pph21-massal.xlsx" }, "Unduh template Excel")),
        msg),
      el("section", { class: "card wide" }, el("h2", {}, "Hasil"), out)));
    update();
  }

  // ---------- kalender jatuh tempo ----------
  const cal = store.cal = (() => { const n = new Date(); const prev = new Date(n.getFullYear(), n.getMonth() - 1, 1); return { year: prev.getFullYear(), month: prev.getMonth() + 1 }; })();
  const fmtDate = (d) => d.toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  function daysLeft(d) {
    const t = new Date(); t.setHours(0, 0, 0, 0);
    const n = Math.round((d - t) / 86400000);
    return n === 0 ? "Hari ini" : n > 0 ? `${n} hari lagi` : `Lewat ${-n} hari`;
  }
  function note(e) {
    if (e.shifted) return `Digeser dari ${e.from.toLocaleDateString("id-ID", { day: "numeric", month: "long" })} (${e.reasons.join(", ")})`;
    if (e.holiday) return `Bertepatan dengan ${e.holiday}, batasnya tetap. Lapor lebih awal.`;
    return "";
  }
  function ics(events) {
    const p = (n) => String(n).padStart(2, "0");
    const ds = (d) => `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}`;
    const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//pajak.agung.my.id//Kalender Pajak//ID"];
    events.forEach((e, i) => {
      const end = new Date(e.date); end.setDate(end.getDate() + 1);
      lines.push("BEGIN:VEVENT", `UID:${ds(e.date)}-${i}@pajak.agung.my.id`, `DTSTAMP:${ds(new Date())}T000000Z`,
        `DTSTART;VALUE=DATE:${ds(e.date)}`, `DTEND;VALUE=DATE:${ds(end)}`, `SUMMARY:${e.title.replace(/,/g, "\\,")}`,
        ...(note(e) ? [`DESCRIPTION:${note(e).replace(/,/g, "\\,")}`] : []),
        "BEGIN:VALARM", "TRIGGER:-P2D", "ACTION:DISPLAY", "DESCRIPTION:Pengingat pajak", "END:VALARM", "END:VEVENT");
    });
    lines.push("END:VCALENDAR");
    return lines.join("\r\n");
  }
  function renderCal(view) {
    const st = cal;
    const out = el("div", {});
    const now = new Date();
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const update = () => {
      out.innerHTML = "";
      const list = Libur.deadlines(st.year, st.month);
      const annual = Libur.annual(st.year);
      const item = (e) => el("li", { class: "dl " + e.kind + (e.date < today ? " past" : "") },
        el("div", { class: "dl-date" }, el("strong", {}, String(e.date.getDate())), el("span", {}, e.date.toLocaleDateString("id-ID", { month: "short" }))),
        el("div", { class: "dl-body" }, el("strong", {}, e.title), el("span", {}, fmtDate(e.date) + " · " + daysLeft(e.date)), note(e) ? el("span", { class: "dl-note" }, note(e)) : null));
      out.append(
        el("h3", {}, `Masa pajak ${BULAN[st.month - 1]} ${st.year}`),
        el("ul", { class: "deadlines" }, list.map(item)),
        el("h3", {}, "SPT Tahunan"),
        el("ul", { class: "deadlines" }, annual.map(item)),
        st.year===2025?el("p",{class:"formula"},"Relaksasi SPT tahun pajak 2025 • KEP-55/PJ/2026 dan KEP-71/PJ/2026 mengatur penghapusan sanksi bagi yang memenuhi syarat hingga 30 April 2026 (orang pribadi) dan 31 Mei 2026 (badan tahun kalender). Tanggal normal tetap ditampilkan."):null,
        el("p",{class:"hint"},"Kalender umum untuk tahun buku kalender. Periksa pengumuman DJP untuk pengecualian, relaksasi dan perubahan jadwal."),
        el("div", { class: "actions" },
          el("button", { type: "button", class: "btn primary", onclick: () => {
            const evs = []; for (let m = 1; m <= 12; m++) evs.push(...Libur.deadlines(st.year, m));
            download(`kalender-pajak-${st.year}.ics`, ics([...evs, ...annual]), "text/calendar;charset=utf-8");
          } }, `Tambah setahun ${st.year} ke kalender`),
          el("button", { type: "button", class: "btn", onclick: () => download(`pajak-${st.year}-${st.month}.ics`, ics(list), "text/calendar;charset=utf-8") }, "Masa ini saja (.ics)")),
        el("p", { class: "hint" }, "Dasar: PMK 81/2024 Pasal 100 dan 173, serta SKB 3 Menteri. Setor dan lapor masa yang jatuh pada Sabtu, Minggu, libur nasional, atau cuti bersama digeser ke hari kerja berikutnya. Batas SPT Tahunan tidak ikut bergeser."),
        list.some(e => e.unknown) ? el("p", { class: "error" }, "Sebagian tanggal jatuh di tahun yang daftar liburnya belum ada di aplikasi ini, jadi baru Sabtu dan Minggu yang diperhitungkan.") : "");
    };
    const years = []; for (let y = now.getFullYear() - 1; y <= now.getFullYear() + 1; y++) years.push([String(y), String(y)]);
    const pick = { m: String(st.month), y: String(st.year) };
    view.append(el("div", { class: "layout" },
      el("section", { class: "card" },
        ...toolHead("Kalender jatuh tempo", "Batas setor dan lapor untuk satu masa pajak, plus SPT Tahunan. Unduh ke Google Calendar, Outlook atau kalender HP lengkap dengan pengingat dua hari sebelumnya."),
        el("div", { class: "row2" },
          selectField(pick, "m", "Masa pajak", BULAN.map((b, i) => [String(i + 1), b]), () => { st.month = Number(pick.m); update(); }, true),
          selectField(pick, "y", "Tahun", years, () => { st.year = Number(pick.y); update(); }, true)),
        el("div", { class: "group" }, "Ringkasan aturan"),
        el("ul", { class: "rules" },
          el("li", {}, el("strong", {}, "Tanggal 15"), " bulan berikutnya: setor PPh potong/pungut dan PPh 25."),
          el("li", {}, el("strong", {}, "Tanggal 20"), " bulan berikutnya: lapor SPT Masa PPh 21/26 dan PPh Unifikasi."),
          el("li", {}, el("strong", {}, "Akhir bulan"), " berikutnya: setor dan lapor PPN."),
          el("li", {}, el("strong", {}, "31 Maret"), ": SPT Tahunan orang pribadi. ", el("strong", {}, "30 April"), ": SPT Tahunan badan."))),
      el("section", { class: "card wide" }, out)));
    update();
  }

  // ---------- riwayat ----------
  function renderHistory(view) {
    const card = el("section", { class: "card wide full" });
    const draw = () => {
      const h = loadHistory();
      card.innerHTML = "";
      card.append(...toolHead("Riwayat hitungan", "Hasil yang Anda simpan dengan tombol “Simpan”. Data hanya tersimpan di browser ini, tidak dikirim ke mana pun."));
      if (!h.length) { card.append(el("p", { class: "empty" }, "Belum ada riwayat. Hitung sesuatu lalu tekan “Simpan” di kartu hasil.")); return; }
      card.append(el("ul", { class: "history" }, h.map(item => el("li", {},
        el("div", { class: "h-main" },
          el("span", { class: "h-tag" }, item.label+(item.version?"":" • Arsip tarif lama")),
          el("strong", {}, `${item.hero[0]}: ${item.hero[1]}`),
          el("span", { class: "h-sub" }, [item.desc, `${item.total[0]} ${item.total[1]}`].filter(Boolean).join(" · ")),
          el("span", { class: "h-time" }, new Date(item.at).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" }))),
        el("div", { class: "h-act" },
          el("button", { type: "button", class: "btn small primary", onclick: () => window.App.open(item.mod, item.state) }, "Buka"),
          el("button", { type: "button", class: "btn small", onclick: () => printDoc({ title: item.label, subtitle: item.desc, rows: item.rows, total: item.total, note:item.note||"Arsip sebelum pembaruan. Hitung ulang sebelum digunakan." }) }, "Cetak"),
          el("button", { type: "button", class: "btn small ghost", "aria-label": "Hapus", onclick: () => { saveHistory(loadHistory().filter(x => x.id !== item.id)); draw(); } }, "Hapus"))))),
        el("div", { class: "actions single" },
          el("button", { type: "button", class: "btn ghost", onclick: () => { if (confirm("Hapus semua riwayat di browser ini?")) { saveHistory([]); draw(); } } }, "Hapus semua riwayat")));
    };
    view.append(card);
    draw();
  }

  window.App.registerTool({ id: "setahun", label: "Simulasi", sub: "Gaji setahun", render: renderSim });
  window.App.registerTool({ id: "massal", label: "Massal", sub: "Excel / CSV", render: renderBulk });
  window.App.registerTool({ id: "kalender", label: "Kalender", sub: "Jatuh tempo", render: renderCal });
  window.App.registerTool({ id: "riwayat", label: "Riwayat", sub: "Tersimpan", render: renderHistory });
})();
