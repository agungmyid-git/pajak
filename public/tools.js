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
        tax = Math.floor(Calc.terTax(bruto, st.ptkp) * npwp);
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
      const takeHome = bruto - st.premi - st.iuran - st.zakat - tax;
      months.push({ m, bruto, extra, tax, rate, takeHome });
    }
    return months;
  }
  function renderSim(view) {
    const st = sim;
    const out = el("div", {});
    const update = () => {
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
        dataTable(["Bulan", "Penghasilan bruto", "Tarif", "PPh 21", "Take home"],
          ms.map(x => [BULAN[x.m - 1] + (x.extra ? " ★" : ""), rp(x.bruto), x.rate, rp(x.tax), rp(x.takeHome)]),
          ["Total", rp(totBruto), "", rp(totTax), rp(totTH)]),
        el("p", { class: "hint" }, `★ termasuk THR/bonus. Desember dihitung ulang setahun: neto ${rp(t.netoSetahun)}, PKP ${rp(t.pkp)}, PPh setahun ${rp(t.pphSetahun)}, dikurangi yang sudah dipotong Januari–November ${rp(t.pphSetahun - ms[11].tax)}.${ms[11].tax < 0 ? " Nilai negatif berarti lebih potong dan dikembalikan ke pegawai." : ""}`),
        el("div", { class: "actions" },
          el("button", { type: "button", class: "btn primary", onclick: () => printDoc({
            title: "Simulasi PPh 21 Setahun", subtitle: `PTKP ${st.ptkp}`,
            table: dataTable(["Bulan", "Bruto", "Tarif", "PPh 21", "Take home"], ms.map(x => [BULAN[x.m - 1], rp(x.bruto), x.rate, rp(x.tax), rp(x.takeHome)]), ["Total", rp(totBruto), "", rp(totTax), rp(totTH)]),
            note: "Januari–November memakai TER bulanan PP 58/2023. Desember memakai tarif Pasal 17 atas penghasilan setahun dikurangi PPh yang sudah dipotong."
          }) }, "Cetak / PDF"),
          el("button", { type: "button", class: "btn", onclick: () => download("simulasi-pph21-setahun.csv", toCsv([["Bulan", "Bruto", "Tarif", "PPh 21", "Take home"], ...ms.map(x => [BULAN[x.m - 1], x.bruto, x.rate, x.tax, x.takeHome])])) }, "Unduh CSV")));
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
        checkField(st, "tanpaNpwp", "Pegawai tidak memiliki NPWP/NIK terdaftar (tarif 120%)", update)),
      el("section", { class: "card wide" }, el("h2", {}, "Hasil per bulan"), out)));
    update();
  }
  function stat(label, value, kind) {
    return el("div", { class: "stat" + (kind ? " " + kind : "") }, el("span", {}, label), el("strong", {}, value));
  }

  // ---------- PPh 21 massal ----------
  const bulk = store.bulk = { text: "", skema: "gross" };
  function normPtkp(s) {
    const m = String(s || "").toUpperCase().replace(/\s/g, "").match(/^(TK|K)\/?([0-3])$/);
    return m ? `${m[1]}/${m[2]}` : null;
  }
  function parseBulk(text) {
    const rows = [];
    for (const line of text.split(/\r?\n/)) {
      if (!line.trim()) continue;
      const cols = line.split(line.includes("\t") ? "\t" : line.includes(";") ? ";" : ",").map(c => c.trim().replace(/^"|"$/g, ""));
      const ptkp = normPtkp(cols[1]);
      const bruto = parseMoney(cols[2]);
      if (!ptkp || !bruto) { if (rows.length || !/nama/i.test(line)) rows.push({ error: line }); continue; }
      const npwp = String(cols[3] || "").trim().toLowerCase();
      rows.push({ nama: cols[0] || "(tanpa nama)", ptkp, bruto, tanpaNpwp: ["tidak", "t", "n", "no", "0", "tanpa"].includes(npwp) });
    }
    return rows;
  }
  function renderBulk(view) {
    const st = bulk;
    const out = el("div", {});
    const ta = el("textarea", { rows: 9, placeholder: "Budi\tTK/0\t8.500.000\nSari\tK/1\t12.000.000", oninput: (e) => { st.text = e.target.value; update(); } });
    ta.value = st.text;
    const update = () => {
      const rows = parseBulk(st.text);
      out.innerHTML = "";
      if (!rows.length) { out.append(el("p", { class: "empty" }, "Belum ada data. Tempel dari Excel atau unggah CSV.")); return; }
      const ok = rows.filter(r => !r.error);
      const calc = ok.map(r => {
        const npwp = r.tanpaNpwp ? 1.2 : 1;
        const taxFn = (g) => Math.floor(Calc.terTax(g, r.ptkp) * npwp);
        const gross = st.skema === "grossup" ? Calc.grossUp(r.bruto, taxFn) : r.bruto;
        const tax = taxFn(gross);
        return { ...r, gross, tax, kat: Calc.terKategori(r.ptkp), rate: Calc.terRate(gross, r.ptkp), net: gross - tax };
      });
      const sum = (k) => calc.reduce((a, x) => a + x[k], 0);
      const head = ["Nama", "PTKP", "TER", "Bruto", "Tarif", "PPh 21", "Bersih"];
      const body = calc.map(x => [x.nama + (x.tanpaNpwp ? " *" : ""), x.ptkp, x.kat, rp(x.gross), pct(x.rate), rp(x.tax), rp(x.net)]);
      const foot = [`${calc.length} pegawai`, "", "", rp(sum("gross")), "", rp(sum("tax")), rp(sum("net"))];
      out.append(
        el("div", { class: "stats" }, stat("Jumlah pegawai", String(calc.length)), stat("Total PPh 21", rp(sum("tax")), "tax"), stat("Total bruto", rp(sum("gross")))),
        dataTable(head, body, foot),
        rows.some(r => r.error) ? el("p", { class: "error" }, `${rows.filter(r => r.error).length} baris dilewati karena PTKP atau bruto tidak terbaca: ` + rows.filter(r => r.error).map(r => `“${r.error.slice(0, 40)}”`).join(", ")) : null,
        calc.some(x => x.tanpaNpwp) ? el("p", { class: "hint" }, "* tanpa NPWP/NIK terdaftar, tarif 120%.") : null,
        el("div", { class: "actions" },
          el("button", { type: "button", class: "btn primary", onclick: () => download("pph21-massal.csv", toCsv([["Nama", "PTKP", "Kategori TER", "Bruto", "Tarif (%)", "PPh 21", "Bersih"], ...calc.map(x => [x.nama, x.ptkp, x.kat, x.gross, String(x.rate).replace(".", ","), x.tax, x.net])])) }, "Unduh CSV (Excel)"),
          el("button", { type: "button", class: "btn", onclick: () => printDoc({ title: "PPh 21 Bulanan Massal", subtitle: st.skema === "grossup" ? "Gross up" : "Gross", table: dataTable(head, body, foot), note: "Tarif efektif bulanan (TER) PP 58/2023." }) }, "Cetak / PDF")));
    };
    const file = el("input", { type: "file", accept: ".csv,.txt,text/csv", class: "file", onchange: async (e) => {
      const f = e.target.files[0]; if (!f) return;
      st.text = await f.text(); ta.value = st.text; update(); toast(`${f.name} dimuat`);
    } });
    view.append(el("div", { class: "layout" },
      el("section", { class: "card" },
        ...toolHead("PPh 21 bulanan massal", "Hitung PPh 21 TER untuk banyak pegawai sekaligus. Salin tiga kolom dari Excel (Nama, PTKP, Penghasilan bruto) lalu tempel di sini. Kolom keempat opsional: isi “tidak” bila pegawai tanpa NPWP."),
        el("div", { class: "field" }, el("span", { class: "label" }, "Skema"),
          el("div", { class: "seg" }, [["gross", "Gross"], ["grossup", "Gross up"]].map(([v, t]) =>
            el("button", { type: "button", "aria-pressed": String(st.skema === v), onclick: (e) => { st.skema = v; e.target.parentNode.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(b === e.target))); update(); } }, t)))),
        el("div", { class: "field" }, el("label", {}, "Data pegawai"), ta),
        el("div", { class: "actions" },
          el("label", { class: "btn" }, "Unggah CSV", file),
          el("button", { type: "button", class: "btn", onclick: () => download("template-pph21-massal.csv", toCsv([["Nama", "PTKP", "Penghasilan bruto", "NPWP (ya/tidak)"], ["Budi Santoso", "TK/0", 8500000, "ya"], ["Sari Dewi", "K/1", 12000000, "ya"], ["Andi", "K/3", 25000000, "tidak"]])) }, "Unduh template"))),
      el("section", { class: "card wide" }, el("h2", {}, "Hasil"), out)));
    update();
  }

  // ---------- kalender jatuh tempo ----------
  const nextWorkday = (d) => { while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1); return d; };
  function deadlines(year, month) { // month 1-12, masa pajak
    const ny = month === 12 ? year + 1 : year, nm = month === 12 ? 1 : month + 1;
    const d = (day) => nextWorkday(new Date(ny, nm - 1, day));
    const endNext = () => nextWorkday(new Date(ny, nm, 0));
    return [
      { date: d(15), title: "Setor PPh 21/26, PPh Unifikasi (23/26, 4(2), 15, 22) dan PPh 25", kind: "setor" },
      { date: d(20), title: "Lapor SPT Masa PPh 21/26 dan SPT Masa PPh Unifikasi", kind: "lapor" },
      { date: endNext(), title: "Setor dan lapor SPT Masa PPN (setor sebelum SPT dilaporkan)", kind: "ppn" }
    ];
  }
  const cal = store.cal = (() => { const n = new Date(); const prev = new Date(n.getFullYear(), n.getMonth() - 1, 1); return { year: prev.getFullYear(), month: prev.getMonth() + 1 }; })();
  const fmtDate = (d) => d.toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  function daysLeft(d) {
    const t = new Date(); t.setHours(0, 0, 0, 0);
    const n = Math.round((d - t) / 86400000);
    return n === 0 ? "Hari ini" : n > 0 ? `${n} hari lagi` : `Lewat ${-n} hari`;
  }
  function ics(events) {
    const p = (n) => String(n).padStart(2, "0");
    const ds = (d) => `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}`;
    const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//pajak.agung.my.id//Kalender Pajak//ID"];
    events.forEach((e, i) => {
      const end = new Date(e.date); end.setDate(end.getDate() + 1);
      lines.push("BEGIN:VEVENT", `UID:${ds(e.date)}-${i}@pajak.agung.my.id`, `DTSTAMP:${ds(new Date())}T000000Z`,
        `DTSTART;VALUE=DATE:${ds(e.date)}`, `DTEND;VALUE=DATE:${ds(end)}`, `SUMMARY:${e.title.replace(/,/g, "\\,")}`,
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
      const list = deadlines(st.year, st.month);
      const annual = [
        { date: nextWorkday(new Date(st.year + 1, 2, 31)), title: `Lapor SPT Tahunan PPh Orang Pribadi tahun pajak ${st.year}`, kind: "tahunan" },
        { date: nextWorkday(new Date(st.year + 1, 4, 0)), title: `Lapor SPT Tahunan PPh Badan tahun pajak ${st.year} (akhir bulan ke-4)`, kind: "tahunan" }
      ];
      const item = (e) => el("li", { class: "dl " + e.kind + (e.date < today ? " past" : "") },
        el("div", { class: "dl-date" }, el("strong", {}, String(e.date.getDate())), el("span", {}, e.date.toLocaleDateString("id-ID", { month: "short" }))),
        el("div", { class: "dl-body" }, el("strong", {}, e.title), el("span", {}, fmtDate(e.date) + " · " + daysLeft(e.date))));
      out.append(
        el("h3", {}, `Masa pajak ${BULAN[st.month - 1]} ${st.year}`),
        el("ul", { class: "deadlines" }, list.map(item)),
        el("h3", {}, "SPT Tahunan"),
        el("ul", { class: "deadlines" }, annual.map(item)),
        el("div", { class: "actions" },
          el("button", { type: "button", class: "btn primary", onclick: () => {
            const evs = []; for (let m = 1; m <= 12; m++) evs.push(...deadlines(st.year, m));
            download(`kalender-pajak-${st.year}.ics`, ics([...evs, ...annual]), "text/calendar;charset=utf-8");
          } }, `Tambah setahun ${st.year} ke kalender`),
          el("button", { type: "button", class: "btn", onclick: () => download(`pajak-${st.year}-${st.month}.ics`, ics(list), "text/calendar;charset=utf-8") }, "Masa ini saja (.ics)")),
        el("p", { class: "hint" }, "Dasar: PMK 81/2024. Jika jatuh tempo pada Sabtu/Minggu, digeser ke hari kerja berikutnya. Libur nasional dan cuti bersama belum diperhitungkan, jadi cek kalender libur bila tanggalnya berdekatan."));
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
          el("span", { class: "h-tag" }, item.label),
          el("strong", {}, `${item.hero[0]}: ${item.hero[1]}`),
          el("span", { class: "h-sub" }, [item.desc, `${item.total[0]} ${item.total[1]}`].filter(Boolean).join(" · ")),
          el("span", { class: "h-time" }, new Date(item.at).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" }))),
        el("div", { class: "h-act" },
          el("button", { type: "button", class: "btn small primary", onclick: () => window.App.open(item.mod, item.state) }, "Buka"),
          el("button", { type: "button", class: "btn small", onclick: () => printDoc({ title: item.label, subtitle: item.desc, rows: item.rows, total: item.total }) }, "Cetak"),
          el("button", { type: "button", class: "btn small ghost", "aria-label": "Hapus", onclick: () => { saveHistory(loadHistory().filter(x => x.id !== item.id)); draw(); } }, "Hapus"))))),
        el("div", { class: "actions single" },
          el("button", { type: "button", class: "btn ghost", onclick: () => { if (confirm("Hapus semua riwayat di browser ini?")) { saveHistory([]); draw(); } } }, "Hapus semua riwayat")));
    };
    view.append(card);
    draw();
  }

  window.App.registerTool({ id: "setahun", label: "Simulasi", sub: "Gaji setahun", render: renderSim });
  window.App.registerTool({ id: "massal", label: "Massal", sub: "Banyak pegawai", render: renderBulk });
  window.App.registerTool({ id: "kalender", label: "Kalender", sub: "Jatuh tempo", render: renderCal });
  window.App.registerTool({ id: "riwayat", label: "Riwayat", sub: "Tersimpan", render: renderHistory });

  if (typeof module !== "undefined") module.exports = { parseBulk, normPtkp, deadlines };
})();
