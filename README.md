# Kalkulator Pajak

Kalkulator pajak Indonesia berbasis web statis. Live: https://pajak.agung.my.id

Cakupan:

- **PPh 21 Bulanan**: pegawai tetap dan pensiun berkala dengan tarif efektif (TER) kategori A/B/C (PP 58/2023), termasuk penghasilan lain di masa yang sama, gross dan gross up.
- **PPh 21 Final**: pesangon dan pensiun/JHT/THT sekaligus (tarif berlapis PP 68/2009, kumulatif), honor APBN/APBD per golongan.
- **PPh 21 Tidak Final**: pegawai tidak tetap (TER harian/bulanan), bukan pegawai (50% bruto × Pasal 17), komisaris tidak teratur, mantan pegawai, penarikan pensiun, peserta kegiatan.
- **PPh 21 Tahunan / masa terakhir**: formulir A1 pegawai tetap dan pensiunan, setahun atau disetahunkan.
- **PPh 23, PPh 4(2), PPh 22, PPh 15**: per kode objek pajak, gross/gross up, tarif tanpa NPWP. PPh 22 mencakup pungutan marketplace 0,5% (PMK 37/2025).
- **PPh Badan**: Pasal 31E (fasilitas 50%), Pasal 17 ayat (1) huruf b, Pasal 17 ayat (2b).
- **PPN** (12%, DPP nilai lain 11/12) dan **PPnBM**.

Alat tambahan:

- **Simulasi gaji setahun**: PPh 21 dan take home Januari–Desember, termasuk THR, bonus, BPJS; Desember dihitung ulang dengan Pasal 17.
- **PPh 21 massal**: unggah .xlsx/CSV atau tempel dari Excel (Nama, PTKP, Bruto, NPWP), unduh hasil CSV. Template: `public/template-pph21-massal.xlsx`.
- **Kalender jatuh tempo** (PMK 81/2024), memperhitungkan libur nasional dan cuti bersama, unduh ke kalender (.ics).
- **Riwayat** hitungan tersimpan di browser, **Cetak/PDF** ringkasan perhitungan.
- **PWA**: bisa dipasang di HP dan dipakai offline (`public/sw.js`, naikkan `VERSION` tiap rilis).

Struktur: `public/data.js` (tabel tarif), `public/calc.js` (fungsi hitung), `public/app.js` (tampilan), `public/tools.js` (alat tambahan), `public/massal.js` dan `public/xlsx.js` (pembaca data massal), `public/libur.js` (libur nasional dan jatuh tempo).

Setiap tahun, tambahkan daftar libur tahun berikutnya ke `public/libur.js` setelah SKB 3 Menteri terbit.

## Tes

```
node tests/calc.test.js
node tests/alat.test.js
```

## Deploy

Di-deploy sebagai Cloudflare Worker (static assets):

```
npx wrangler deploy
```
