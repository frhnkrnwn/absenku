/* Tes UX CHOUKOWEE 13 Des 2026: render semua view demo tanpa error,
   badge status, progres absen, tombol massal tidak menimpa absen lama,
   format data absenku-v1 tidak berubah. Jalankan: node test_ux.js */
"use strict";
const fs=require("fs"),vm=require("vm"),assert=require("assert");
const kode=fs.readFileSync(__dirname+"/app.js","utf8");
assert.ok(kode.includes('const KUNCI="absenku-v1"'),"kunci data berubah!");
const elemen={innerHTML:"",textContent:"",classList:{add(){},remove(){},toggle(){}}};
const ctx={console,setTimeout,clearTimeout,URLSearchParams,
  localStorage:{_d:{},getItem(k){return this._d[k]||null},setItem(k,v){this._d[k]=v}},
  document:{body:{classList:{toggle(){}}},
    querySelector:s=>s==="#app"?elemen:s==="#toast"?elemen:null,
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
for(const m of ["ringkas","kelompok","kategori","lengkap"]){modeLaporan=m;__hasil.mode[m]=vRekap()}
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
for(const m of ["ringkas","kelompok","kategori","lengkap"])
  assert.ok(h.mode[m].includes("Total diterima"),"mode "+m+" rusak");
assert.ok(h.absen.includes("Sudah diabsen")||h.absen.includes("sudah diabsen"),"progres absen hilang");
assert.ok(h.absen.includes("badge-status"),"badge status hilang");
assert.ok(h.absen.includes("Belum diabsen ("),"filter chip belum hilang");
assert.strictEqual(h.massal.sebelum,h.massal.sesudah,"absen lama tertimpa tombol massal!");
assert.strictEqual(h.massal.total,h.massal.aktif,"semua aktif harus terabsen sesudah tombol massal");
assert.strictEqual(h.kunci,"absenku-v1");
assert.strictEqual(h.bentukS,"absen,bayar,kasbon,pekerja,set","bentuk S berubah!");
console.log("TES UX: SEMUA LULUS (6 view + 4 mode laporan render, massal aman, format data utuh)");
