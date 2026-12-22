"use strict";

// Pembacaan data PPh 21 massal: teks tempel, CSV, dan lembar Excel.
const Massal = (() => {
  function normPtkp(s) {
    const m = String(s || "").toUpperCase().replace(/\s/g, "").match(/^(TK|K)\/?([0-3])$/);
    return m ? `${m[1]}/${m[2]}` : null;
  }
  // "8.500.000", "Rp8.500.000,00", "8,500,000.00" -> 8500000. Dua digit terakhir setelah pemisah dianggap sen.
  const money = (s) => Number(String(s ?? "").trim().replace(/[.,]\d{1,2}$/, "").replace(/\D/g, "")) || 0;

  function parse(text) {
    const rows = [];
    for (const line of text.split(/\r?\n/)) {
      if (!line.trim()) continue;
      const cols = line.split(line.includes("\t") ? "\t" : line.includes(";") ? ";" : ",").map(c => c.trim().replace(/^"|"$/g, ""));
      const ptkp = normPtkp(cols[1]);
      const bruto = money(cols[2]);
      if (!ptkp || !bruto) { if (rows.length || !/nama/i.test(line)) rows.push({ error: line }); continue; }
      const npwp = String(cols[3] || "").trim().toLowerCase();
      rows.push({ nama: cols[0] || "(tanpa nama)", ptkp, bruto, tanpaNpwp: ["tidak", "t", "n", "no", "0", "tanpa"].includes(npwp) });
    }
    return rows;
  }

  // Cari baris judul; urutan kolom di file boleh bebas asal judulnya dikenali.
  function columns(rows) {
    for (let i = 0; i < Math.min(rows.length, 20); i++) {
      const h = rows[i].map(c => typeof c === "string" ? c.toLowerCase() : "");
      const find = (...res) => { for (const re of res) { const k = h.findIndex(c => re.test(c)); if (k >= 0) return k; } return -1; };
      const ptkp = find(/ptkp/, /^status/);
      const bruto = find(/bruto/, /penghasilan/, /gaji/);
      if (ptkp >= 0 && bruto >= 0 && ptkp !== bruto) return { start: i + 1, nama: find(/^nama/, /nama|pegawai|karyawan/), ptkp, bruto, npwp: find(/npwp/) };
    }
    return { start: 0, nama: 0, ptkp: 1, bruto: 2, npwp: 3 };
  }

  const clean = (v) => String(v ?? "").replace(/\s+/g, " ").trim();
  // Ubah satu lembar menjadi teks bertab yang sama dengan hasil tempel.
  function sheetText(rows) {
    const c = columns(rows);
    return rows.slice(c.start).map(r => {
      const b = r[c.bruto];
      const cells = [clean(r[c.nama]), clean(r[c.ptkp]), typeof b === "number" ? Math.round(b).toLocaleString("id-ID") : clean(b), clean(r[c.npwp])];
      if (!cells[1] && !cells[2]) return ""; // baris kosong atau catatan
      return cells.join("\t").trimEnd();
    }).filter(Boolean).join("\n");
  }
  // Pakai lembar pertama yang berisi data pegawai.
  function fromSheets(sheets) {
    for (const s of sheets) {
      const text = sheetText(s.rows);
      const count = parse(text).filter(r => !r.error).length;
      if (count) return { text, sheet: s.name, count };
    }
    return null;
  }
  return { normPtkp, money, parse, sheetText, fromSheets };
})();
