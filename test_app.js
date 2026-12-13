"use strict";
const assert=require("assert");
const fs=require("fs");
const app=require("./app.js");

// Senin dari Minggu 13 Des 2026 = 7 Des 2026
assert.strictEqual(app.seninDari("2026-12-13"),"2026-12-07");
assert.strictEqual(app.seninDari("2026-12-07"),"2026-12-07");

app._setS({
  pekerja:[
    {id:"a",nama:"Budi",bidang:"Apa saja ketik sendiri",upah:200000,aktif:true},
    {id:"b",nama:"Sari",bidang:"",upah:150000,aktif:true},
    {id:"c",nama:"Istirahat",bidang:"x",upah:100000,aktif:false},
  ],
  absen:[
    {id:"1",pekerjaId:"a",tanggal:"2026-12-07",pecahan:1,lemburJam:0,upahSnapshot:200000,catatan:""},
    {id:"2",pekerjaId:"a",tanggal:"2026-12-08",pecahan:0.5,lemburJam:0,upahSnapshot:200000,catatan:""},
    {id:"3",pekerjaId:"a",tanggal:"2026-12-09",pecahan:1.5,lemburJam:3,upahSnapshot:200000,catatan:""},
    {id:"4",pekerjaId:"b",tanggal:"2026-12-07",pecahan:1,lemburJam:7,upahSnapshot:150000,catatan:""},
    {id:"5",pekerjaId:"b",tanggal:"2026-12-14",pecahan:1,lemburJam:0,upahSnapshot:150000,catatan:""}, // minggu depan
  ],
  kasbon:[
    {id:"k1",pekerjaId:"a",tanggal:"2026-12-01",jumlah:500000,sisa:500000,catatan:""},
    {id:"k2",pekerjaId:"a",tanggal:"2026-12-08",jumlah:200000,sisa:200000,catatan:""},
    {id:"k3",pekerjaId:"b",tanggal:"2026-12-20",jumlah:999999,sisa:999999,catatan:""}, // sesudah minggu ini
  ],
  bayar:[],
  set:{namaUsaha:"Proyek Tes",hariGajian:6,tema:"terang",huruf:"normal"},
});

const r=app.rekapMinggu("2026-12-07");
assert.strictEqual(r.baris.length,2,"pekerja istirahat tanpa absen tidak tampil");
const budi=r.baris[0],sari=r.baris[1];
assert.strictEqual(budi.totalHari,3);
assert.strictEqual(budi.kotor,600000); // 1 + 0,5 + 1,5 hari x 200rb
assert.strictEqual(budi.lemburRp,0,"pecahan 1,5 tidak dobel lembur jam");
assert.strictEqual(budi.potongKasbon,600000,"kasbon dipotong maks sebesar hak");
assert.strictEqual(budi.bersih,0);
assert.strictEqual(sari.kotor,150000);
assert.strictEqual(sari.lemburRp,150000,"7 jam lembur x upah/7");
assert.strictEqual(sari.potongKasbon,0,"kasbon sesudah akhir minggu tidak dipotong");
assert.strictEqual(sari.bersih,300000);
assert.strictEqual(r.total.bersih,300000);

// tandai dibayar: kasbon berkurang permanen, rekap tetap sama
const catatan=app.tandaiDibayar("2026-12-07");
assert.strictEqual(catatan.total,300000);
let S=app._getS();
assert.strictEqual(S.kasbon.find(k=>k.id==="k1").sisa,0);
assert.strictEqual(S.kasbon.find(k=>k.id==="k2").sisa,100000);
const r2=app.rekapMinggu("2026-12-07");
assert.strictEqual(r2.total.bersih,300000);
assert.strictEqual(r2.baris[0].potongKasbon,600000);
assert.strictEqual(app.tandaiDibayar("2026-12-07"),null,"tidak dobel bayar");
// batalkan: kasbon kembali
assert.strictEqual(app.batalkanBayar("2026-12-07"),true);
S=app._getS();
assert.strictEqual(S.kasbon.find(k=>k.id==="k1").sisa,500000);
assert.strictEqual(S.kasbon.find(k=>k.id==="k2").sisa,200000);

// xlsx: zip valid, berisi 2 sheet
const xlsx=app.buatXlsx("2026-12-07");
assert.strictEqual(xlsx[0],0x50);assert.strictEqual(xlsx[1],0x4B);
fs.writeFileSync("/tmp/rekap-tes.xlsx",xlsx);
console.log("SEMUA TES LULUS");

// jam masuk-keluar -> pecahan
assert.deepStrictEqual(app.pecahanDariJam("08:00","16:00",1,7),{jamBersih:7,pecahan:1,lemburSore:0,lemburPagi:0,jamStandar:7});
assert.strictEqual(app.pecahanDariJam("08:00","12:00",0,7).pecahan,0.5); // 4 jam -> 0,57 -> 0,5
assert.strictEqual(app.pecahanDariJam("08:00","20:00",1,7).pecahan,1.5); // 11 jam bersih
assert.strictEqual(app.pecahanDariJam("22:00","06:00",1,7).pecahan,1);   // lewat tengah malam
assert.strictEqual(app.pecahanDariJam("08:00","",0,7),null);
console.log("TES JAM MASUK-KELUAR LULUS");

// demo 18 orang (termasuk 1 pengawas) + kelompok
app._setS(app.dataDemo());
const rd=app.rekapRentang("2026-12-06","2026-12-11");
assert.strictEqual(rd.baris.length,18);
const grup=app.kelompokDari(rd);
assert.deepStrictEqual(grup.map(g=>g.nama+"="+g.baris.length),
  ["Sipil=6","Kenek Sipil=2","Listrik=2","Kenek Listrik=1","Plafon=5","Kenek Plafon=1","Pengawas Lapangan=1"]);
console.log("demo total hari",rd.total.totalHari,"lembur sore",
  rd.baris.reduce((t,b)=>t+b.lemburSore,0),"pagi",rd.baris.reduce((t,b)=>t+b.lemburPagi,0),
  "total upah",rd.total.bersih);
console.log("TES DEMO+KELOMPOK LULUS");

// kategori pemborong: tukang+kenek digabung
const kat=app.kategoriDari(rd);
assert.deepStrictEqual(kat.map(g=>g.nama+"="+g.tukang+"+"+g.kenek+"="+g.bersih),
  ["Sipil=6+2=9112500","Listrik=2+1=3980000","Plafon=5+1=13050000","Pengawas Lapangan=1+0=1800000"]);
// demo ada pengawasnya: mode Per Peran langsung ada subtotal pengawas
assert.deepStrictEqual(app.peranGrupDari(rd).map(g=>g.nama+"="+g.baris.length+"="+g.bersih),
  ["Tukang=13=21760000","Kenek=4=4382500","Pengawas=1=1800000"]);
assert.strictEqual(rd.total.bersih,27942500);
console.log("TES KATEGORI PEMBORONG LULUS");

// aturan jam: 08-16 = 1 hari, 16-22 lembur sore +1 (total 2)
const aturan={masuk:"08:00",pulang:"16:00",istirahat:1,lemburSoreSampai:"22:00",
  lemburSoreHari:1,lemburPagiDari:"02:00",lemburPagiHari:1};
assert.deepStrictEqual(
  (({pecahan,lemburSore,lemburPagi,totalHari})=>({pecahan,lemburSore,lemburPagi,totalHari}))
  (app.pecahanDariJam("08:00","16:00",1,7,aturan)),
  {pecahan:1,lemburSore:0,lemburPagi:0,totalHari:1});
assert.strictEqual(app.pecahanDariJam("08:00","22:00",1,7,aturan).totalHari,2);
assert.strictEqual(app.pecahanDariJam("08:00","19:00",1,7,aturan).totalHari,1.5);
assert.strictEqual(app.pecahanDariJam("08:00","12:00",0,7,aturan).pecahan,0.5);
assert.strictEqual(app.pecahanDariJam("05:00","16:00",1,7,aturan).totalHari,1.5);
console.log("TES ATURAN JAM LULUS");
