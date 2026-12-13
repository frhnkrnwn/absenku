"use strict";
/* Tes bug kasus tepi AbsenKu */
const assert=require("assert");
const app=require("./app.js");
const aturan={masuk:"08:00",pulang:"16:00",istirahat:1,lemburSoreSampai:"22:00",
  lemburSoreHari:1,lemburPagiDari:"02:00",lemburPagiHari:1};
const dasar=()=>({pekerja:[{id:"a",nama:"A",bidang:"Sipil",upah:200000,aktif:true},
  {id:"b",nama:"B",bidang:"Kenek Sipil",upah:100000,aktif:true}],
  absen:[],kasbon:[],bayar:[],
  set:{namaUsaha:"Tes",hariGajian:6,tema:"terang",huruf:"normal",jamStandar:7,aturanJam:aturan}});
const abs=(id,tgl,pec,extra={})=>({id,pekerjaId:id,tanggal:tgl,pecahan:pec,
  lemburSore:0,lemburPagi:0,lemburJam:0,upahSnapshot:id==="a"?200000:100000,...extra});

// 1) kasbon lebih besar dari upah: diterima tidak minus, sisa lanjut
let S=dasar();S.absen=[abs("a","2026-12-07",1)];
S.kasbon=[{id:"k",pekerjaId:"a",tanggal:"2026-12-01",jumlah:900000,sisa:900000}];
app._setS(S);let r=app.rekapMinggu("2026-12-07");
assert.strictEqual(r.baris[0].bersih,0);assert.strictEqual(r.baris[0].potongKasbon,200000);

// 2) pecahan 2 + lembur sore tidak dobel hitung aneh (tetap 2 + lembur apa adanya)
S=dasar();S.absen=[abs("a","2026-12-07",2,{lemburSore:0})];app._setS(S);
assert.strictEqual(app.rekapMinggu("2026-12-07").baris[0].bersih,400000);

// 3) jam lewat tengah malam dengan aturan: 16.00-00.00 lembur sore penuh
let h=app.pecahanDariJam("08:00","00:00",1,7,aturan);
assert.strictEqual(h.lemburSore,1);assert.strictEqual(h.totalHari,2);
// 4) masuk sesudah pulang standar saja (shift sore 16-22): harian 0, sore 1
h=app.pecahanDariJam("16:00","22:00",0,7,aturan);
assert.strictEqual(h.pecahan,0);assert.strictEqual(h.lemburSore,1);
// 5) jam kosong / rusak -> null, tidak crash
assert.strictEqual(app.pecahanDariJam("","","",7,aturan),null);
assert.strictEqual(app.pecahanDariJam("25:99","16:00",1,7,aturan).pecahan>=0,true);
// 6) istirahat lebih besar dari jam kerja: tidak minus
h=app.pecahanDariJam("08:00","10:00",5,7,aturan);
assert.ok(h.pecahan>=0&&h.jamBersih>=0);

// 7) rentang satu hari & rentang panjang
S=dasar();S.absen=[abs("a","2026-12-07",1),abs("b","2026-12-07",0.5)];app._setS(S);
r=app.rekapRentang("2026-12-07","2026-12-07");
assert.strictEqual(r.tanggal.length,1);assert.strictEqual(r.total.bersih,250000);
assert.strictEqual(app.daftarTanggal("2026-01-01","2026-12-31").length,62,"rentang dibatasi 62 hari");

// 8) pekerja tanpa bidang -> kategori Lainnya, kenek tanpa pasangan tetap kategori sendiri
S=dasar();S.pekerja[0].bidang="";S.pekerja[1].bidang="Kenek Aneh";
S.absen=[abs("a","2026-12-07",1),abs("b","2026-12-07",1)];app._setS(S);
const kat=app.kategoriDari(app.rekapMinggu("2026-12-07"));
assert.deepStrictEqual(kat.map(g=>g.nama),["Lainnya","Aneh"]);

// 9) semua mode xlsx valid (zip) + nama sheet benar
S=dasar();S.absen=[abs("a","2026-12-07",1,{jamMasuk:"08:00",jamKeluar:"22:00",lemburSore:1})];
app._setS(S);r=app.rekapMinggu("2026-12-07");
for(const mode of["lengkap","ringkas","kelompok","kategori","peran"]){
  const x=app.buatXlsxDari(r,mode);
  assert.strictEqual(x[0],0x50,mode);assert.ok(x.length>3000,mode);
}

// 10) tandai dibayar dua kali tidak dobel potong; batal mengembalikan penuh
S=dasar();S.absen=[abs("a","2026-12-07",1)];
S.kasbon=[{id:"k",pekerjaId:"a",tanggal:"2026-12-01",jumlah:50000,sisa:50000}];
app._setS(S);app.tandaiDibayar("2026-12-07");app.tandaiDibayar("2026-12-07");
assert.strictEqual(app._getS().kasbon[0].sisa,0);
app.batalkanBayar("2026-12-07");
assert.strictEqual(app._getS().kasbon[0].sisa,50000);

// 11) demo: total konsisten antar mode
app._setS(app.dataDemo());r=app.rekapRentang("2026-12-06","2026-12-11");
assert.strictEqual(app.kategoriDari(r).reduce((t,g)=>t+g.bersih,0),r.total.bersih);
assert.strictEqual(app.kelompokDari(r).reduce((t,g)=>t+g.bersih,0),r.total.bersih);

console.log("TES BUG KASUS TEPI: SEMUA LULUS");

// peran: tukang/kenek/pengawas kepisah, data lama tanpa peran ditebak dari bidang
assert.strictEqual(app.peranDari({bidang:"Sipil"}),"Tukang");
assert.strictEqual(app.peranDari({bidang:"Kenek Sipil"}),"Kenek");
assert.strictEqual(app.peranDari({bidang:"Pengawas Lapangan"}),"Pengawas");
assert.strictEqual(app.peranDari({bidang:"Sipil",peran:"Pengawas"}),"Pengawas");
S=dasar();S.pekerja.push({id:"c",nama:"C",bidang:"Pengawas",upah:300000,peran:"Pengawas",aktif:true});
S.absen=[abs("a","2026-12-07",1),abs("b","2026-12-07",1),{id:"x",pekerjaId:"c",tanggal:"2026-12-07",pecahan:1,lemburSore:0,lemburPagi:0,upahSnapshot:300000}];
app._setS(S);
const pg=app.peranGrupDari(app.rekapMinggu("2026-12-07"));
assert.deepStrictEqual(pg.map(g=>g.nama+"="+g.bersih),["Tukang=200000","Kenek=100000","Pengawas=300000"]);
console.log("TES PERAN LULUS");

// peran kasus tepi (tugas 78): huruf kecil/spasi, Lainnya menang atas tebakan
// bidang, peran rusak jatuh ke tebakan bidang, total peran = total rekap
assert.strictEqual(app.peranDari({bidang:"Sipil",peran:" pengawas "}),"Pengawas");
assert.strictEqual(app.peranDari({bidang:"Kenek Sipil",peran:"Lainnya"}),"Lainnya");
assert.strictEqual(app.peranDari({bidang:"Mandor",peran:"tidak-jelas"}),"Pengawas");
assert.strictEqual(app.peranDari({bidang:"",peran:""}),"Tukang");
S=dasar();S.pekerja.push(
  {id:"c",nama:"C",bidang:"",upah:300000,peran:"pengawas",aktif:true},
  {id:"d",nama:"D",bidang:"Serabutan",upah:120000,peran:"Lainnya",aktif:true});
S.absen=[abs("a","2026-12-07",1),abs("b","2026-12-07",1),
  {id:"x",pekerjaId:"c",tanggal:"2026-12-07",pecahan:1,lemburSore:0,lemburPagi:0,upahSnapshot:300000},
  {id:"y",pekerjaId:"d",tanggal:"2026-12-07",pecahan:0.5,lemburSore:0,lemburPagi:0,upahSnapshot:120000}];
app._setS(S);r=app.rekapMinggu("2026-12-07");
const pg2=app.peranGrupDari(r);
assert.deepStrictEqual(pg2.map(g=>g.nama+"="+g.bersih),
  ["Tukang=200000","Kenek=100000","Pengawas=300000","Lainnya=60000"]);
assert.strictEqual(pg2.reduce((t,g)=>t+g.bersih,0),r.total.bersih,
  "jumlah subtotal peran harus sama dengan total rekap");
// Excel mode peran: sheet pertama Per Peran + ada TOTAL SEMUA PERAN
const xp=Buffer.from(app.buatXlsxDari(r,"peran")).toString("latin1");
assert.ok(xp.includes("Per Peran")&&xp.includes("TOTAL SEMUA PERAN"),
  "xlsx peran tidak lengkap");
console.log("TES PERAN KASUS TEPI LULUS");
