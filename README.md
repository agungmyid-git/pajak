# Kalkulator Pajak

Kalkulator pajak Indonesia berbasis web statis. Live: https://pajak.agung.my.id

Cakupan:

- **PPh 21 Bulanan**: pegawai tetap dan pensiun berkala dengan tarif efektif (TER) kategori A/B/C (PP 58/2023), termasuk penghasilan lain di masa yang sama, gross dan gross up.
- **PPh 21 Final**: pesangon dan pensiun/JHT/THT sekaligus (tarif berlapis PP 68/2009, kumulatif), honor APBN/APBD per golongan.
- **PPh 21 Tidak Final**: pegawai tidak tetap (TER harian/bulanan), bukan pegawai (50% bruto × Pasal 17), komisaris tidak teratur, mantan pegawai, penarikan pensiun, peserta kegiatan.
- **PPh 21 Tahunan / masa terakhir**: formulir A1 pegawai tetap dan pensiunan, setahun atau disetahunkan.
- **PPh 23, PPh 4(2), PPh 22, PPh 15**: per kode objek pajak, gross/gross up, tarif tanpa NPWP.
- **PPh Badan**: Pasal 31E (fasilitas 50%), Pasal 17 ayat (1) huruf b, Pasal 17 ayat (2b).
- **PPN** (12%, DPP nilai lain 11/12) dan **PPnBM**.

Struktur: `public/data.js` (tabel tarif), `public/calc.js` (fungsi hitung), `public/app.js` (tampilan).

## Tes

```
node tests/calc.test.js
```

## Deploy

Di-deploy sebagai Cloudflare Worker (static assets):

```
npx wrangler deploy
```
