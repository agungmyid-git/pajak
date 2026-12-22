"use strict";

// Pembaca .xlsx ringan tanpa pustaka luar: file diproses di browser, tidak diunggah ke mana pun.
const Xlsx = (() => {
  const dec = new TextDecoder();
  const fail = (m) => { throw new Error(m); };

  async function inflate(bytes) {
    if (typeof DecompressionStream === "undefined") fail("Browser ini belum bisa membuka .xlsx. Perbarui browser atau pakai CSV.");
    const s = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    return new Uint8Array(await new Response(s).arrayBuffer());
  }

  // Baca direktori pusat ZIP lalu kembalikan pembaca per berkas.
  function unzip(buf) {
    const v = new DataView(buf), u8 = new Uint8Array(buf);
    if (u8.length >= 4 && v.getUint32(0) === 0xD0CF11E0) fail("File .xls lama atau berkata sandi belum didukung. Simpan ulang sebagai .xlsx tanpa kata sandi.");
    let end = u8.length - 22;
    const stop = Math.max(0, end - 65535);
    while (end >= stop && v.getUint32(end, true) !== 0x06054b50) end--;
    if (end < stop || end < 0) fail("File ini bukan .xlsx yang valid.");
    const files = new Map();
    let p = v.getUint32(end + 16, true);
    for (let n = v.getUint16(end + 10, true); n > 0; n--) {
      const nameLen = v.getUint16(p + 28, true);
      files.set(dec.decode(u8.subarray(p + 46, p + 46 + nameLen)).replace(/\\/g, "/"),
        { method: v.getUint16(p + 10, true), size: v.getUint32(p + 20, true), at: v.getUint32(p + 42, true) });
      p += 46 + nameLen + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    }
    return async (name) => {
      const f = files.get(name);
      if (!f) return null;
      const start = f.at + 30 + v.getUint16(f.at + 26, true) + v.getUint16(f.at + 28, true);
      const raw = u8.subarray(start, start + f.size);
      return dec.decode(f.method === 0 ? raw : await inflate(raw));
    };
  }

  const xml = (s) => new DOMParser().parseFromString(s, "application/xml");
  const all = (node, tag) => [...node.getElementsByTagNameNS("*", tag)];
  // Gabungkan teks, abaikan panduan fonetik (rPh).
  const textOf = (node) => all(node, "t").filter(t => t.parentNode.localName !== "rPh").map(t => t.textContent).join("");
  const colIndex = (ref) => [...ref.replace(/\d+/g, "")].reduce((a, c) => a * 26 + c.charCodeAt(0) - 64, 0) - 1;

  // Hasil: [{ name, rows }]; sel angka menjadi Number, lainnya string.
  async function read(buf) {
    const file = unzip(buf);
    const wb = await file("xl/workbook.xml");
    const rels = await file("xl/_rels/workbook.xml.rels");
    if (!wb || !rels) fail("File ini bukan buku kerja Excel (.xlsx).");
    const targets = Object.fromEntries(all(xml(rels), "Relationship").map(r => [r.getAttribute("Id"), r.getAttribute("Target")]));
    const sst = await file("xl/sharedStrings.xml");
    const strings = sst ? all(xml(sst), "si").map(textOf) : [];
    const sheets = [];
    for (const s of all(xml(wb), "sheet")) {
      if ((s.getAttribute("state") || "visible") !== "visible") continue;
      const id = [...s.attributes].find(a => a.localName === "id" && a.prefix);
      const target = id && targets[id.value];
      const src = target && await file(target.startsWith("/") ? target.slice(1) : "xl/" + target);
      if (!src) continue;
      const rows = all(xml(src), "row").map(r => {
        const out = [];
        for (const c of all(r, "c")) {
          const ref = c.getAttribute("r"), type = c.getAttribute("t");
          const raw = all(c, "v")[0]?.textContent ?? "";
          const val = type === "inlineStr" ? textOf(c) : type === "s" ? strings[Number(raw)] ?? "" : type === "e" ? ""
            : type === "str" || type === "b" || type === "d" || raw === "" ? raw : Number(raw);
          out[ref ? colIndex(ref) : out.length] = val;
        }
        return Array.from(out, x => x ?? "");
      });
      sheets.push({ name: s.getAttribute("name"), rows });
    }
    return sheets;
  }
  return { read };
})();
