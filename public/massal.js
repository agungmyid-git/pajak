"use strict";

// Pembacaan data PPh 21 massal: teks tempel, CSV, dan lembar Excel.
const Massal = (() => {
  function normPtkp(s) {
    const m = String(s || "").toUpperCase().replace(/\s/g, "").match(/^(TK|K)\/?([0-3])$/);
    return m ? `${m[1]}/${m[2]}` : null;
  }
  // Pemisah di dalam tanda kutip bukan batas kolom.
  function money(raw) {
    const s=String(raw??'').trim().replace(/^Rp\.?\s*/i,'');
    const m=s.match(/^((?:\d{1,3}(?:,\d{3})+|\d+))(?:\.(\d{1,2}))?$/) ||
      s.match(/^(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?$/);
    if(!m)return 0;
    const n=Number(m[1].replace(/[.,]/g,''))+(Number((m[2]||'0')[0])>=5?1:0);
    return n<=9999999999999?n:0;
  }
  function parse(text) {
    const lines=text.replace(/^\uFEFF/,'').split(/\r?\n/).filter(x=>x.trim());
    if(!lines.length)return [];
    const sample=lines[0].replace(/"(?:[^"]|"")*"/g,'');
    const sep=sample.includes('\t')?'\t':sample.includes(';')?';':',';
    function read(line){
      let quoted=false, cell='', row=[];
      for(let i=0;i<line.length;i++){
        const ch=line[i];
        if(ch==='"'){
          if(quoted&&line[i+1]==='"'){cell+='"';i++}
          else quoted=!quoted;
        }else if(ch===sep&&!quoted){row.push(cell.trim());cell=''}
        else cell+=ch;
      }
      return quoted?[]:[...row,cell.trim()];
    }
    const table=lines.map(read);
    const c=columns(table);
    const rows=[];
    for(let i=c.start;i<table.length;i++){
      const cols=table[i],ptkp=normPtkp(cols[c.ptkp]),bruto=money(cols[c.bruto]);
      const id=String(cols[c.npwp]??'').toLowerCase();
      if(!ptkp||!bruto||cols.length>(c.start?table[c.start-1].length:4)||
        (!c.start&&sep===','&&/^\d{3}$/.test(id))){
        rows.push({error:'Baris '+(i+1)+' • cek format nominal dan pemisah'});continue;
      }
      rows.push({nama:cols[c.nama]||'(tanpa nama)',ptkp,bruto,tanpaNpwp:['tidak','t','n','no','0','tanpa'].includes(id)});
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
