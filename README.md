# AbsenKu — Rekap Absen & Gajian Mingguan

Aplikasi khusus absen, gaya dan pola sama seperti BangunKu, tanpa menu lain.
Jalan offline, data tersimpan di HP/browser masing-masing (localStorage).

## Fitur
- **Pekerja**: tambah/ubah/istirahatkan/hapus. Bidang/jabatan **diketik sendiri** — tidak ada daftar bawaan.
- **Absen harian**: kartu per orang, ketuk pecahan hari (tidak masuk / 0,5 / 1 / 1,5 / 2), jam masuk–jam keluar + istirahat (pecahan hari kehitung otomatis, 1 hari = 7 jam standar bisa diubah), lembur jam, catatan, tombol "semua masuk 1 hari".
- **Kasbon**: dicatat per orang, dipotong otomatis di rekap mingguan (paling lama dulu, maks sebesar upah minggu itu).
- **Rekap mingguan otomatis** Senin–Minggu: hari per hari, total hari, upah kotor, lembur, potong kasbon, diterima, total semua.
- **Tandai sudah dibayar**: potongan kasbon jadi permanen, bisa dibatalkan.
- **Ekspor Excel** `.xlsx` asli: sheet "Absen" template per orang (Nama, Hari, Tanggal, Jam Kerja Masuk/Pulang, Harian, Lembur Masuk Sore, Lembur Masuk Pagi, Total, Grand Total, Upah, ringkasan + potong kasbon) + sheet "Ringkasan" + "Rincian Harian".
- **Ekspor PDF template Excel**: blok per orang yang sama persis dengan Excel, kop + ringkasan + tanda tangan, A4 mendatar (pilih "Simpan sebagai PDF" di layar cetak). Rentang tanggal bebas juga bisa diekspor.
- Pengaturan nama usaha/proyek, hari gajian, tema gelap, ukuran huruf. Cadangan data unduh/pulihkan JSON.
- PWA: bisa dipasang di layar utama HP, jalan offline sesudah dibuka sekali.

## Tes
`node test_app.js` — hitungan rekap, kasbon, tandai dibayar/batal, dan file xlsx.

APK menyusul belakangan; untuk sekarang dipakai lewat GitHub Pages.
