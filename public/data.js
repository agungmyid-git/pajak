// Data tarif. Sumber: PP 58/2023 (TER), PMK 168/2023, UU HPP (Pasal 17),
// serta daftar kode objek pajak dan tarif yang dipakai pada kalkulator DJP.
"use strict";

const PTKP = {
  "TK/0": 54000000, "TK/1": 58500000, "TK/2": 63000000, "TK/3": 67500000,
  "K/0": 58500000, "K/1": 63000000, "K/2": 67500000, "K/3": 72000000
};

const TER_KATEGORI = {
  "TK/0": "A", "TK/1": "A", "K/0": "A",
  "TK/2": "B", "TK/3": "B", "K/1": "B", "K/2": "B",
  "K/3": "C"
};

// [batas atas penghasilan bruto bulanan, tarif %]; baris terakhir tanpa batas.
const TER = {
  A: [
    [5400000, 0], [5650000, 0.25], [5950000, 0.5], [6300000, 0.75], [6750000, 1],
    [7500000, 1.25], [8550000, 1.5], [9650000, 1.75], [10050000, 2], [10350000, 2.25],
    [10700000, 2.5], [11050000, 3], [11600000, 3.5], [12500000, 4], [13750000, 5],
    [15100000, 6], [16950000, 7], [19750000, 8], [24150000, 9], [26450000, 10],
    [28000000, 11], [30050000, 12], [32400000, 13], [35400000, 14], [39100000, 15],
    [43850000, 16], [47800000, 17], [51400000, 18], [56300000, 19], [62200000, 20],
    [68600000, 21], [77500000, 22], [89000000, 23], [103000000, 24], [125000000, 25],
    [157000000, 26], [206000000, 27], [337000000, 28], [454000000, 29], [550000000, 30],
    [695000000, 31], [910000000, 32], [1400000000, 33], [Infinity, 34]
  ],
  B: [
    [6200000, 0], [6500000, 0.25], [6850000, 0.5], [7300000, 0.75], [9200000, 1],
    [10750000, 1.5], [11250000, 2], [11600000, 2.5], [12600000, 3], [13600000, 4],
    [14950000, 5], [16400000, 6], [18450000, 7], [21850000, 8], [26000000, 9],
    [27700000, 10], [29350000, 11], [31450000, 12], [33950000, 13], [37100000, 14],
    [41100000, 15], [45800000, 16], [49500000, 17], [53800000, 18], [58500000, 19],
    [64000000, 20], [71000000, 21], [80000000, 22], [93000000, 23], [109000000, 24],
    [129000000, 25], [163000000, 26], [211000000, 27], [374000000, 28], [459000000, 29],
    [555000000, 30], [704000000, 31], [957000000, 32], [1405000000, 33], [Infinity, 34]
  ],
  C: [
    [6600000, 0], [6950000, 0.25], [7350000, 0.5], [7800000, 0.75], [8850000, 1],
    [9800000, 1.25], [10950000, 1.5], [11200000, 1.75], [12050000, 2], [12950000, 3],
    [14150000, 4], [15550000, 5], [17050000, 6], [19500000, 7], [22700000, 8],
    [26600000, 9], [28100000, 10], [30100000, 11], [32600000, 12], [35400000, 13],
    [38900000, 14], [43000000, 15], [47400000, 16], [51200000, 17], [55800000, 18],
    [60400000, 19], [66700000, 20], [74500000, 21], [83200000, 22], [95600000, 23],
    [110000000, 24], [134000000, 25], [169000000, 26], [221000000, 27], [390000000, 28],
    [463000000, 29], [561000000, 30], [709000000, 31], [965000000, 32], [1419000000, 33],
    [Infinity, 34]
  ]
};

// Lapisan tarif Pasal 17 ayat (1) huruf a UU PPh (UU HPP): [batas atas lapisan, tarif %]
const PASAL17 = [[60000000, 5], [250000000, 15], [500000000, 25], [5000000000, 30], [Infinity, 35]];
// PP 68/2009: pesangon dibayar sekaligus
const PESANGON = [[50000000, 0], [100000000, 5], [500000000, 15], [Infinity, 25]];
// PP 68/2009: manfaat pensiun, THT, JHT dibayar sekaligus
const PENSIUN_SEKALIGUS = [[50000000, 0], [Infinity, 5]];

const PPH21_KODE = {
  bulanan: [
    ["21-100-01", "Pegawai Tetap"],
    ["21-100-02", "Penerima Pensiun Berkala"]
  ],
  final: [
    ["21-401-01", "Uang Pesangon yang Dibayarkan Sekaligus"],
    ["21-401-02", "Uang Manfaat Pensiun, THT, atau JHT yang Dibayarkan Sekaligus"],
    ["21-402-01", "Honor/Imbalan dari APBN/APBD untuk PNS, TNI/POLRI, Pejabat Negara dan Pensiunannya"]
  ],
  tidakfinal: [
    ["21-100-03", "Pegawai Tidak Tetap"],
    ["21-100-04", "Distributor Pemasaran Berjenjang"],
    ["21-100-05", "Agen Asuransi"],
    ["21-100-06", "Penjaja Barang Dagangan"],
    ["21-100-07", "Tenaga Ahli"],
    ["21-100-08", "Seniman"],
    ["21-100-09", "Bukan Pegawai Lainnya"],
    ["21-100-10", "Anggota Dewan Komisaris/Pengawas yang Menerima Imbalan Tidak Teratur"],
    ["21-100-11", "Mantan Pegawai yang Menerima Jasa Produksi, Tantiem, Bonus atau Imbalan"],
    ["21-100-12", "Pegawai yang Melakukan Penarikan Uang Pensiun"],
    ["21-100-13", "Peserta Kegiatan"]
  ]
};

// [kode, uraian, tarif %]
const PPH23 = [
  ["24-100-01", "Hadiah, Penghargaan, Bonus dan Lainnya Selain yang Telah Dipotong PPh Pasal 21", 15],
  ["24-100-02", "Sewa dan Penghasilan Lain Sehubungan dengan Penggunaan Harta (selain tanah/bangunan)", 2],
  ["24-101-01", "Dividen dalam negeri • WP badan dalam negeri", 0],
  ["24-102-01", "Bunga Selain yang Dikenakan PPh Pasal 4 ayat (2)", 15],
  ["24-103-01", "Royalti", 15],
  ["24-104-01", "Jasa Teknik", 2],
  ["24-104-02", "Jasa Manajemen", 2],
  ["24-104-03", "Jasa Konsultan", 2],
  ["24-104-04", "Jasa Penilai (Appraisal)", 2],
  ["24-104-05", "Jasa Aktuaris", 2],
  ["24-104-06", "Jasa Akuntansi, Pembukuan, dan Atestasi Laporan Keuangan", 2],
  ["24-104-07", "Jasa Hukum", 2],
  ["24-104-08", "Jasa Arsitektur", 2],
  ["24-104-09", "Jasa Perencanaan Kota dan Arsitektur Landscape", 2],
  ["24-104-10", "Jasa Perancang (Design)", 2],
  ["24-104-11", "Jasa Pengeboran (Drilling) di Bidang Migas, Kecuali oleh BUT", 2],
  ["24-104-12", "Jasa Penunjang di Bidang Usaha Panas Bumi dan Migas", 2],
  ["24-104-13", "Jasa Penambangan dan Jasa Penunjang di Bidang Panas Bumi dan Migas", 2],
  ["24-104-14", "Jasa Penunjang di Bidang Penerbangan dan Bandar Udara", 2],
  ["24-104-15", "Jasa Penebangan Hutan", 2],
  ["24-104-16", "Jasa Pengolahan Limbah", 2],
  ["24-104-17", "Jasa Penyedia Tenaga Kerja dan/atau Tenaga Ahli (Outsourcing)", 2],
  ["24-104-18", "Jasa Perantara dan/atau Keagenan", 2],
  ["24-104-19", "Jasa Bidang Perdagangan Surat Berharga, Kecuali Bursa Efek, KSEI dan KPEI", 2],
  ["24-104-20", "Jasa Kustodian/Penyimpanan/Penitipan, Kecuali oleh KSEI", 2],
  ["24-104-21", "Jasa Pengisian Suara (Dubbing) dan/atau Sulih Suara", 2],
  ["24-104-22", "Jasa Mixing Film", 2],
  ["24-104-23", "Jasa Pembuatan Sarana Promosi (Film, Iklan, Poster, Banner, Baliho, dll.)", 2],
  ["24-104-24", "Jasa Software/Hardware/Sistem Komputer, termasuk Perawatan dan Perbaikan", 2],
  ["24-104-25", "Jasa Pembuatan dan/atau Pengelolaan Website", 2],
  ["24-104-26", "Jasa Internet Termasuk Sambungannya", 2],
  ["24-104-27", "Jasa Penyimpanan, Pengolahan dan/atau Penyaluran Data, Informasi, dan/atau Program", 2],
  ["24-104-28", "Jasa Instalasi/Pemasangan Mesin, Peralatan, Listrik, Telepon, Air, Gas, AC, TV Kabel", 2],
  ["24-104-29", "Jasa Perawatan/Perbaikan Mesin, Peralatan, Listrik, Telepon, Air, Gas, AC, TV Kabel", 2],
  ["24-104-30", "Jasa Perawatan Kendaraan dan/atau Alat Transportasi Darat, Laut dan Udara", 2],
  ["24-104-31", "Jasa Maklon", 2],
  ["24-104-32", "Jasa Penyelidikan dan Keamanan", 2],
  ["24-104-33", "Jasa Penyelenggara Kegiatan atau Event Organizer", 2],
  ["24-104-34", "Jasa Penyediaan Tempat/Waktu di Media dan/atau Jasa Periklanan", 2],
  ["24-104-35", "Jasa Pembasmian Hama", 2],
  ["24-104-36", "Jasa Kebersihan atau Cleaning Service", 2],
  ["24-104-37", "Jasa Sedot Septic Tank", 2],
  ["24-104-38", "Jasa Pemeliharaan Kolam", 2],
  ["24-104-39", "Jasa Katering atau Tata Boga", 2],
  ["24-104-40", "Jasa Freight Forwarding", 2],
  ["24-104-41", "Jasa Logistik", 2],
  ["24-104-42", "Jasa Pengurusan Dokumen", 2],
  ["24-104-43", "Jasa Pengepakan", 2],
  ["24-104-44", "Jasa Loading dan Unloading", 2],
  ["24-104-45", "Jasa Laboratorium dan/atau Pengujian", 2],
  ["24-104-46", "Jasa Pengelolaan Parkir", 2],
  ["24-104-47", "Jasa Penyondiran Tanah", 2],
  ["24-104-48", "Jasa Penyiapan dan/atau Pengolahan Lahan", 2],
  ["24-104-49", "Jasa Pembibitan dan/atau Penanaman Bibit", 2],
  ["24-104-50", "Jasa Pemeliharaan Tanaman", 2],
  ["24-104-51", "Jasa Pemanenan", 2],
  ["24-104-52", "Jasa Pengolahan Hasil Pertanian, Perkebunan, Perikanan, Peternakan dan/atau Perhutanan", 2],
  ["24-104-53", "Jasa Dekorasi", 2],
  ["24-104-54", "Jasa Pencetakan/Penerbitan", 2],
  ["24-104-55", "Jasa Penerjemahan", 2],
  ["24-104-56", "Jasa Pengangkutan/Ekspedisi Kecuali yang Diatur dalam Pasal 15 UU PPh", 2],
  ["24-104-57", "Jasa Pelayanan Pelabuhan", 2],
  ["24-104-58", "Jasa Pengangkutan Melalui Jalur Pipa", 2],
  ["24-104-59", "Jasa Pengelolaan Penitipan Anak", 2],
  ["24-104-60", "Jasa Pelatihan dan/atau Kursus", 2],
  ["24-104-61", "Jasa Pengiriman dan Pengisian Uang ke ATM", 2],
  ["24-104-62", "Jasa Sertifikasi", 2],
  ["24-104-63", "Jasa Survey", 2],
  ["24-104-64", "Jasa Tester", 2],
  ["24-104-65", "Jasa Lain yang Pembayarannya Dibebankan pada APBN atau APBD", 2],
  ["24-104-66", "Jasa Layanan Transaksi Pembayaran terkait Distribusi Token", 2],
  ["24-104-67", "Jasa Pemasaran dengan Media Voucer oleh Penyelenggara Voucer", 2],
  ["24-104-68", "Jasa Layanan Transaksi Pembayaran terkait Distribusi Voucer", 2],
  ["24-104-69", "Jasa Program Loyalitas dan Penghargaan Pelanggan oleh Penyelenggara Voucer", 2]
];

const PPH42 = [
  ["28-401-01", "Bunga obligasi/SUN dalam negeri dan BUT • tarif umum", 10],
  ["28-401-02", "Bunga obligasi WPLN selain BUT • sebelum P3B", 10],
  ["28-401-03", "Bunga Obligasi yang Diterima WP Dalam Negeri dan BUT (10%)", 10],
  ["28-401-04", "Diskonto SPN yang Diterima WP Dalam Negeri dan BUT", 20],
  ["28-401-05", "Diskonto SPN yang Diterima WP Luar Negeri", 20],
  ["28-401-06", "Bunga Obligasi yang Diterima WP Dalam Negeri dan BUT", 10],
  ["28-402-01", "Pengalihan Hak atas Tanah dan/atau Bangunan", 2.5],
  ["28-402-02", "Pengalihan Rumah Sederhana/Rusun Sederhana oleh WP yang Usaha Pokoknya Pengalihan Tanah/Bangunan", 1],
  ["28-402-03", "Pengalihan Tanah/Bangunan kepada Pemerintah/BUMN/BUMD Penugasan untuk Kepentingan Umum", 0],
  ["28-403-01", "Persewaan Tanah dan/atau Bangunan", 10],
  ["28-404-01", "Bunga Tabungan dan Deposito di Dalam Negeri (bukan dari DHE)", 20],
  ["28-404-02", "Bunga Deposito IDR dari DHE, tenor 1 bulan", 7.5],
  ["28-404-03", "Bunga Deposito IDR dari DHE, tenor 3 bulan", 5],
  ["28-404-04", "Bunga Deposito IDR dari DHE, tenor 6 bulan atau lebih", 0],
  ["28-404-05", "Bunga Deposito USD dari DHE, tenor 1 bulan", 10],
  ["28-404-06", "Bunga Deposito USD dari DHE, tenor 3 bulan", 7.5],
  ["28-404-07", "Bunga Deposito USD dari DHE, tenor 6 bulan", 2.5],
  ["28-404-08", "Bunga Deposito USD dari DHE, tenor lebih dari 6 bulan", 0],
  ["28-404-09", "Bunga Deposito/Tabungan di Luar Negeri melalui Bank di Indonesia", 20],
  ["28-404-10", "Diskonto Sertifikat Bank Indonesia", 20],
  ["28-404-11", "Jasa Giro", 20],
  ["28-405-01", "Hadiah Undian (WP Dalam Negeri)", 25],
  ["28-405-02", "Hadiah Undian (WP Luar Negeri)", 25],
  ["28-406-01", "Penjualan Saham di Bursa Efek (Bukan Saham Pendiri)", 0.1],
  ["PENDIRI", "Tambahan saham pendiri • nilai saham sesuai ketentuan IPO", 0.5],
  ["28-407-01", "Penjualan saham pendiri di bursa • nilai transaksi", 0.1],
  ["28-408-01", "Penjualan Saham Milik Perusahaan Modal Ventura Tidak di Bursa Efek", 0.1],
  ["28-409-22", "Pekerjaan Konstruksi, Penyedia Bersertifikat Kualifikasi Kecil / SKK Perseorangan", 1.75],
  ["28-409-23", "Pekerjaan Konstruksi, Penyedia Tidak Memiliki Sertifikat", 4],
  ["28-409-24", "Pekerjaan Konstruksi, Penyedia Bersertifikat Selain Kualifikasi Kecil", 2.65],
  ["28-409-25", "Pekerjaan Konstruksi Terintegrasi, Penyedia Bersertifikat Badan Usaha", 2.65],
  ["28-409-26", "Pekerjaan Konstruksi Terintegrasi, Penyedia Tidak Bersertifikat", 4],
  ["28-409-27", "Jasa Konsultansi Konstruksi, Penyedia Bersertifikat", 3.5],
  ["28-409-28", "Jasa Konsultansi Konstruksi, Penyedia Tidak Bersertifikat", 6],
  ["28-409-15", "Pekerjaan Konstruksi, Bersertifikat Kualifikasi Kecil / SKK (Disetor Sendiri)", 1.75],
  ["28-409-16", "Pekerjaan Konstruksi, Tidak Bersertifikat (Disetor Sendiri)", 4],
  ["28-409-17", "Pekerjaan Konstruksi, Bersertifikat Selain Kualifikasi Kecil (Disetor Sendiri)", 2.65],
  ["28-409-18", "Pekerjaan Konstruksi Terintegrasi, Bersertifikat (Disetor Sendiri)", 2.65],
  ["28-409-19", "Pekerjaan Konstruksi Terintegrasi, Tidak Bersertifikat (Disetor Sendiri)", 4],
  ["28-409-20", "Jasa Konsultansi Konstruksi, Bersertifikat (Disetor Sendiri)", 3.5],
  ["28-409-21", "Jasa Konsultansi Konstruksi, Tidak Bersertifikat (Disetor Sendiri)", 6],
  ["28-417-01", "Bunga Simpanan Koperasi kepada Anggota Orang Pribadi (s.d. Rp240.000)", 0],
  ["28-417-02", "Bunga Simpanan Koperasi kepada Anggota Orang Pribadi (di atas Rp240.000)", 10],
  ["28-419-01", "Dividen yang Diterima WP Orang Pribadi Dalam Negeri", 10],
  ["28-421-01", "Uplift Hulu Migas", 20],
  ["28-421-02", "Participating Interest Eksplorasi Hulu Migas", 5],
  ["28-421-03", "Participating Interest Eksploitasi Hulu Migas", 7],
  ["28-423-01", "Transaksi dengan WP yang Menggunakan Tarif PP 55/2022 jo. PP 20/2026 (bagian omzet kena pajak)", 0.5],
  ["28-423-03", "Transaksi dengan WP OP UMKM dengan Peredaran Usaha s.d. Rp500 juta", 0],
  ["28-423-12", "PPh UMKM di IKN (tarif 0%) atas Penjualan/Penyerahan Jasa", 0],
  ["28-499-02", "Penghasilan dari Kerja Sama dengan Lembaga Pengelola Investasi (LPI)", 7.5]
];

const PPH22 = [
  ["22-100-01", "Impor yang Dipungut DJBC, tarif 10%", 10],
  ["22-100-02", "Impor yang Dipungut DJBC, tarif 7,5%", 7.5],
  ["22-100-03", "Impor yang Dipungut DJBC, tarif 0,5%", 0.5],
  ["22-100-04", "Impor oleh Importir yang Memiliki API", 2.5],
  ["22-100-05", "Impor oleh Importir yang Tidak Memiliki API", 7.5],
  ["22-100-06", "Pembelian Barang oleh BUMN/Badan Usaha Tertentu", 1.5],
  ["22-100-07", "Penjualan Hasil Produksi ke Distributor (Industri Semen)", 0.25],
  ["22-100-08", "Penjualan Hasil Produksi ke Distributor (Industri Baja)", 0.3],
  ["22-100-09", "Penjualan Hasil Produksi ke Distributor (Industri Otomotif)", 0.45],
  ["22-100-10", "Penjualan Hasil Produksi ke Distributor (Industri Farmasi)", 0.3],
  ["22-100-11", "Penjualan Hasil Produksi ke Distributor (Industri Kertas)", 0.1],
  ["22-100-12", "Penjualan Kendaraan Bermotor oleh ATPM, APM dan Importir Umum", 0.45],
  ["22-100-13", "Pembelian Batubara, Mineral Logam dan Bukan Logam dari Pemegang IUP", 1.5],
  ["22-100-14", "Penjualan Emas Batangan di Dalam Negeri oleh Badan Usaha", 0.25],
  ["22-100-15", "Pembelian Bahan Hasil Kehutanan oleh Industri/Eksportir", 0.25],
  ["22-100-16", "Pembelian Bahan Hasil Perkebunan oleh Industri/Eksportir", 0.25],
  ["22-100-17", "Pembelian Bahan Hasil Pertanian oleh Industri/Eksportir", 0.25],
  ["22-100-18", "Pembelian Bahan Hasil Peternakan oleh Industri/Eksportir", 0.25],
  ["22-100-19", "Pembelian Bahan Hasil Perikanan oleh Industri/Eksportir", 0.25],
  ["22-100-20", "Penjualan BBM oleh Pertamina kepada Selain SPBU/Agen (Tidak Final)", 0.3],
  ["22-100-21", "Penjualan BBM oleh Badan Usaha Selain Pertamina kepada Selain SPBU/Agen (Tidak Final)", 0.3],
  ["22-100-22", "Penjualan Pelumas oleh Importir/Produsen", 0.3],
  ["22-100-23", "Penjualan Pulsa dan Kartu Perdana oleh Distributor Tingkat Kedua", 0.5],
  ["22-100-24", "Penjualan BBG oleh Produsen/Importir kepada Selain SPBU/Agen (Tidak Final)", 0.3],
  ["22-101-01", "Transaksi melalui Pihak Lain dalam Sistem Informasi Pengadaan", 0.5],
  ["22-102-02", "Penjualan oleh Pedagang Dalam Negeri melalui Marketplace", 0.5],
  ["22-401-01", "Penjualan BBM oleh Pertamina kepada SPBU/Agen/Penyalur (Final)", 0.25],
  ["22-401-02", "Penjualan BBM oleh Badan Usaha Selain Pertamina kepada SPBU/Agen (Final)", 0.3],
  ["22-401-03", "Penjualan BBG oleh Produsen/Importir kepada SPBU/Agen (Final)", 0.3],
  ["22-403-01", "Barang Sangat Mewah: Pesawat/Helikopter Pribadi, Kapal Pesiar, Yacht, Kendaraan", 5],
  ["22-403-02", "Barang Sangat Mewah: Rumah beserta Tanah, Apartemen, Kondominium", 1],
  ["22-404-01", "Ekspor Batubara, Mineral Logam, dan Mineral Bukan Logam", 1.5],
  ["KR-DN", "Kripto • PPMSE dalam negeri", 0.21],
  ["EMAS-IMP", "Impor emas batangan dengan atau tanpa API", 0.25],
  ["INSTANSI", "Pembelian barang oleh instansi pemerintah", 1.5],
  ["22-405-02", "Kripto • PPMSE luar negeri yang memungut", 1],
  ["22-405-03", "Kripto • luar negeri, setor sendiri bila wajib", 1],
  ["22-900-01", "Pembelian Barang oleh BUMN/Badan Usaha Tertentu (lainnya)", 1.5]
];

const PPH15 = [
  ["28-410-01", "Pengangkutan Orang/Barang termasuk Sewa Kapal oleh Perusahaan Pelayaran Dalam Negeri", 1.2],
  ["28-410-02", "Imbalan kepada Perusahaan Pelayaran Dalam Negeri", 1.2],
  ["28-411-01", "Imbalan kepada Pelayaran/Penerbangan Luar Negeri (Selain Charter)", 2.64],
  ["28-411-02", "Charter Kapal/Pesawat kepada Pelayaran/Penerbangan Luar Negeri melalui BUT", 2.64],
  ["28-413-01", "Penghasilan WP Luar Negeri yang Mempunyai Kantor Perwakilan Dagang di Indonesia", 0.44],
  ["28-499-01", "Jasa Maklon Internasional di Bidang Produksi Mainan Anak-anak", 2.1],
  ["29-101-01", "Charter Pesawat Udara kepada Perusahaan Penerbangan Dalam Negeri", 1.8]
];

const PPNBM_TARIF = [10, 15, 20, 25, 30, 35, 40, 45, 50, 60, 70, 75, 95, 125, 150, 200];
