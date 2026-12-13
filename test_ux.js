/* Tes UX CHOUKOWEE 13 Des 2026: render semua view demo tanpa error,
   badge status, progres absen, tombol massal tidak menimpa absen lama,
   format data absenku-v1 tidak berubah. Jalankan: node test_ux.js */
"use strict";
const fs=require("fs"),vm=require("vm"),assert=require("assert");
const kode=fs.readFileSync(__dirname+"/app.js","utf8");
assert.ok(kode.includes('const KUNCI="absenku-v1"'),"kunci data berubah!");
const elemen={innerHTML:"",textContent:"",classList:{add(){},remove(){},toggle(){}}};
const ctx={console,setTimeout,clearTimeout,URLSearchParams,print(){},
  localStorage:{_d:{},getItem(k){return this._d[k]||null},setItem(k,v){this._d[k]=v}},
  document:{body:{classList:{toggle(){}}},
    querySelector:s=>["#app","#toast","#areaCetak"].includes(s)?elemen:null,
    querySelectorAll:()=>[]},
  navigator:{},location:{search:"",protocol:"file:"}};
ctx.window=ctx;ctx.globalThis=ctx;
vm.createContext(ctx);
vm.runInContext(kode+`
;S=dataDemo();tanggalAbsen="2026-12-11";seninRekap=seninDari("2026-12-07");
globalThis.__hasil={};
for(const [nama,fn] of [["beranda",vBeranda],["absen",vAbsen],["rekap",vRekap],
    ["pekerja",vPekerja],["lainnya",vLainnya],["kasbon",vKasbon]])
  __hasil[nama]=fn(); // vRekap dulu error: variabel a/pec/h sisa tempel
__hasil.mode={};
for(const m of ["ringkas","peran","kelompok","kategori","lengkap"]){modeLaporan=m;__hasil.mode[m]=vRekap()}
// alur peran: filter Pengawas saja, form, PDF mode peran, filter kosong
filterAbsen="pengawas";__hasil.filterPengawas=vAbsen();filterAbsen="semua";
modeLaporan="peran";eksporPdfDari(rekapMinggu(seninRekap));
__hasil.pdfPeran=document.querySelector("#areaCetak").innerHTML;
const pekerjaAsli=S.pekerja;
S={...S,pekerja:S.pekerja.filter(p=>peranDari(p)!=="Pengawas")};
filterAbsen="pengawas";__hasil.kosongPengawas=vAbsen();
S={...S,pekerja:pekerjaAsli};filterAbsen="semua";
// tombol massal: yang sudah 0,5 / tidak masuk / lembur tidak boleh ditimpa
const sebelum=JSON.stringify(S.absen.filter(a=>a.tanggal===tanggalAbsen));
absenSemuaSatuHari();
const sesudah=S.absen.filter(a=>a.tanggal===tanggalAbsen);
__hasil.massal={sebelum,sesudah:JSON.stringify(sesudah.filter(a=>
  JSON.parse(sebelum).some(b=>b.id===a.id))),total:sesudah.length,
  aktif:S.pekerja.filter(p=>p.aktif).length};
__hasil.kunci=KUNCI;__hasil.bentukS=Object.keys(S).sort().join(",");
`,ctx);
const h=ctx.__hasil;
for(const v of ["beranda","absen","rekap","pekerja","lainnya","kasbon"])
  assert.ok(h[v].length>200,"view "+v+" kosong");
for(const m of ["ringkas","peran","kelompok","kategori","lengkap"])
  assert.ok(h.mode[m].includes("Total diterima"),"mode "+m+" rusak");
assert.ok(h.absen.includes("Sudah diabsen")||h.absen.includes("sudah diabsen"),"progres absen hilang");
assert.ok(h.absen.includes("badge-status"),"badge status hilang");
assert.ok(h.absen.includes("Belum diabsen ("),"filter chip belum hilang");
assert.strictEqual(h.massal.sebelum,h.massal.sesudah,"absen lama tertimpa tombol massal!");
assert.strictEqual(h.massal.total,h.massal.aktif,"semua aktif harus terabsen sesudah tombol massal");
assert.strictEqual(h.kunci,"absenku-v1");
assert.strictEqual(h.bentukS,"absen,bayar,kasbon,pekerja,set","bentuk S berubah!");
// tugas 78: peran kebaca tanpa geser tabel, filter berangka, form jelas
assert.ok(h.beranda.includes("Gajian per peran minggu ini"),"ringkasan peran Beranda hilang");
assert.ok(h.beranda.includes("Pengawas saja (1 orang)"),"pengawas demo tidak tampil di Beranda");
assert.ok(h.mode.peran.includes("daftar-rekap"),"daftar ringkas Rekap hilang");
assert.ok(h.mode.peran.includes("Pengawas <span>1 orang"),"grup pengawas Rekap hilang");
assert.ok(h.mode.peran.includes("TOTAL SEMUA"),"total semua Rekap hilang");
assert.ok(!h.mode.peran.includes("tabel-geser"),"layar Rekap tidak boleh tabel geser lagi");
assert.ok(h.mode.peran.indexOf("Dihitung per peran")<h.mode.peran.indexOf("daftar-rekap"),
  "penjelasan mode harus di atas daftar");
assert.ok(!h.mode.kategori.includes("undefined"),"daftar kategori ada undefined");
assert.ok(h.absen.includes("Pengawas saja (1)"),"filter pengawas tanpa angka");
assert.ok(h.absen.includes("Lainnya saja (0)"),"filter Lainnya hilang");
assert.ok(h.filterPengawas.includes("Rahman Hakim"),"filter pengawas tidak menampilkan pengawas");
assert.ok(!h.filterPengawas.includes("Budi Santoso"),"filter pengawas bocor tukang");
assert.ok(h.kosongPengawas.includes("Belum ada pengawas"),"pesan filter pengawas kosong tidak membantu");
assert.ok(h.pekerja.includes("Peran pekerja ini apa?"),"label peran form tidak jelas");
assert.ok(h.pekerja.includes("Tambah sebagai Tukang"),"tombol simpan tidak menyebut peran");
assert.ok(h.pekerja.includes('aria-pressed="true"'),"chip peran terpilih tanpa aria-pressed");
assert.ok(h.pekerja.includes("gajian bulanan"),"petunjuk upah pengawas bulanan hilang");
assert.ok(h.pdfPeran.includes("Subtotal Pengawas"),"PDF peran tanpa subtotal pengawas");
assert.ok(h.pdfPeran.includes("ringkasan-peran"),"PDF peran tanpa ringkasan peran");
console.log("TES UX: SEMUA LULUS (6 view + 5 mode laporan render, peran jelas, massal aman, format data utuh)");
