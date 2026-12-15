"use strict";
/* AbsenKu — khusus absen & rekap gajian mingguan.
   Gaya & pola sama seperti BangunKu: kartu per orang, chip pecahan hari
   0 / 0,5 / 1 / 1,5 / 2, kasbon dipotong otomatis, data lokal offline.
   Bidang/jabatan pekerja DIKETIK SENDIRI — tidak ada daftar bawaan. */
const KUNCI="absenku-v1";
const HARI=["Minggu","Senin","Selasa","Rabu","Kamis","Jumat","Sabtu"];
const HARI_SINGKAT=["Min","Sen","Sel","Rab","Kam","Jum","Sab"];
const BULAN=["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];
const PECAHAN=[1,0,0.5,1.5,2]; // urutan tampil: paling sering dipakai di depan

let S=muat();
let view="beranda";
let tanggalAbsen=hariIni();
let seninRekap=seninDari(hariIni());
let jenisPeriode="minggu"; // minggu | bebas
let periodeDari=hariIni(),periodeSampai=hariIni();
function sabtuBerikutnya(dari){
  const d=new Date(dari+"T00:00:00");let tambah=(6-d.getDay()+7)%7;
  if(tambah===0)tambah=7; // hari ini Sabtu -> Sabtu depan
  return tambahHari(dari,tambah);
}
let editPekerjaId=null;
let modeLaporan="lengkap";let pilihanEkspor="semua"; // semua|bidang:<nama>|peran:<nama> // lengkap | ringkas | kelompok
let filterAbsen="semua"; // semua | tukang | kenek | tidak-masuk | belum

function bawaan(){return{pekerja:[],absen:[],kasbon:[],bayar:[],
  set:{namaUsaha:"",hariGajian:6,tema:"terang",huruf:"normal",jamStandar:8,polaJam:"pagi",jadwalJam:null,
    aturanJam:{masuk:"08:00",pulang:"16:00",istirahat:0,
      lemburSoreSampai:"22:00",lemburSoreHari:1,
      lemburPagiDari:"02:00",lemburPagiHari:1}}}}
function muat(){
  try{const raw=localStorage.getItem(KUNCI);if(!raw)return bawaan();
    const s=JSON.parse(raw);const b=bawaan();
    return{pekerja:s.pekerja||[],absen:s.absen||[],kasbon:s.kasbon||[],
      bayar:s.bayar||[],set:{...b.set,...(s.set||{}),aturanJam:{...b.set.aturanJam,...((s.set||{}).aturanJam||{})}}};}
  catch(e){return bawaan()}
}
function simpan(){
  try{localStorage.setItem(KUNCI,JSON.stringify(S))}catch(e){}
  simpanIndexedDB();
}
/* Cadangan otomatis kedua di IndexedDB: kalau localStorage kosong/kehapus
   tapi IndexedDB masih ada, data dipulihkan sendiri saat aplikasi dibuka.
   Sekalian minta penyimpanan permanen supaya browser tidak membersihkan
   data saat ruang HP sempit. */
function bukaIndexedDB(){
  return new Promise((selesai,gagal)=>{
    if(typeof indexedDB==="undefined")return gagal(new Error("tidak ada"));
    const req=indexedDB.open("absenku-db",1);
    req.onupgradeneeded=()=>req.result.createObjectStore("kv");
    req.onsuccess=()=>selesai(req.result);
    req.onerror=()=>gagal(req.error);
  });
}
async function simpanIndexedDB(){
  try{const db=await bukaIndexedDB();
    db.transaction("kv","readwrite").objectStore("kv").put(JSON.stringify(S),"data");
  }catch(e){}
}
async function pulihkanDariIndexedDB(){
  try{
    if(localStorage.getItem(KUNCI))return; // data utama masih ada
    const db=await bukaIndexedDB();
    const raw=await new Promise((selesai,gagal)=>{
      const req=db.transaction("kv").objectStore("kv").get("data");
      req.onsuccess=()=>selesai(req.result);req.onerror=()=>gagal(req.error);});
    if(raw){const data=JSON.parse(raw);
      if(Array.isArray(data.pekerja)){S={pekerja:data.pekerja,absen:data.absen||[],
        kasbon:data.kasbon||[],bayar:data.bayar||[],
        set:{...bawaan().set,...(data.set||{})}};
        try{localStorage.setItem(KUNCI,JSON.stringify(S))}catch(e){}
        if(typeof document!=="undefined"&&document.querySelector(".tabbar"))render();
        toast("Data dipulihkan dari cadangan otomatis di HP ini");}}
  }catch(e){}
}
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const $=s=>document.querySelector(s);
const nn=(v,d)=>v==null?d:v;
function semuaCocok(teks,regex){const hasil=[];let m;regex.lastIndex=0;
  while((m=regex.exec(teks))!==null){hasil.push(m);if(m.index===regex.lastIndex)regex.lastIndex++;}
  return hasil;}
const esc=s=>String(nn(s,"")).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const rp=n=>"Rp"+Math.round(+n||0).toLocaleString("id-ID");
const angkaDariNominal=v=>+String(v||"").replace(/[^0-9]/g,"")||0;
const nominalTitik=v=>{const n=angkaDariNominal(v);return n?n.toLocaleString("id-ID"):""};
const fmtHari=n=>String(Math.round((+n||0)*100)/100).replace(".",",");
function toast(pesan){const t=$("#toast");if(!t)return;t.textContent=pesan;
  t.classList.add("tampil");clearTimeout(t._x);t._x=setTimeout(()=>t.classList.remove("tampil"),3200)}

/* ---------- tanggal ---------- */
function isoDari(d){return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")}
function hariIni(){return isoDari(new Date())}
function parseIso(iso){const[a,b,c]=String(iso).split("-").map(Number);return new Date(a,(b||1)-1,c||1)}
function tambahHari(iso,n){const d=parseIso(iso);d.setDate(d.getDate()+n);return isoDari(d)}
function seninDari(iso){const d=parseIso(iso);const geser=(d.getDay()+6)%7;d.setDate(d.getDate()-geser);return isoDari(d)}
function tglPanjang(iso){const d=parseIso(iso);return HARI[d.getDay()]+", "+d.getDate()+" "+BULAN[d.getMonth()]+" "+d.getFullYear()}
function tglSingkat(iso){const d=parseIso(iso);return d.getDate()+" "+BULAN[d.getMonth()].slice(0,3)+" "+d.getFullYear()}
function tanggalMinggu(senin){return[0,1,2,3,4,5,6].map(i=>tambahHari(senin,i))} // Sen..Min

/* ---------- hitungan inti ---------- */
const pekerjaById=id=>S.pekerja.find(p=>p.id===id);
const PERAN=["Tukang","Kenek","Pengawas","Lainnya"];
function peranDari(org){
  // peran tersimpan menang; huruf besar/kecil & spasi diabaikan supaya
  // cadangan lama yang ditulis manual ("pengawas") tetap kebaca benar
  const p=PERAN.find(x=>x.toLowerCase()===String(org.peran||"").trim().toLowerCase());
  if(p)return p;
  const b=(org.bidang||"").trim();
  if(/^kenek\b/i.test(b))return"Kenek";
  if(/pengawas|mandor|supervisor/i.test(b))return"Pengawas";
  return"Tukang";
}
function labelBidang(org){
  const b=(org.bidang||"").trim();
  if(peranDari(org)==="Kenek"&&b&&!/^kenek\b/i.test(b))return"Kenek "+b;
  return b;}
function absenDi(pekerjaId,tanggal){return S.absen.find(a=>a.pekerjaId===pekerjaId&&a.tanggal===tanggal)}
function upahAbsen(a){ // pecahan x upah snapshot + lembur jam (upah/7 per jam, datar)
  const pec=+a.pecahan||0,upah=+a.upahSnapshot||0;
  const lemburSore=+a.lemburSore||0,lemburPagi=+a.lemburPagi||0;
  const lemburJam=pec>0&&pec<=1?(+a.lemburJam||0):0; // data lama
  const kotor=Math.round(pec*upah);
  const lemburRp=Math.round((lemburSore+lemburPagi)*upah+lemburJam*(upah/7));
  return{pecahan:pec,kotor,lemburJam,lemburSore,lemburPagi,
    lemburHari:Math.round((lemburSore+lemburPagi)*100)/100,
    lemburRp,total:kotor+lemburRp};
}
/* Jam masuk-keluar -> pecahan hari. Standar 1 hari = jamStandar (bawaan 7 jam,
   sama seperti BangunKu), dibulatkan per seperempat hari, maks 2 hari.
   Keluar lebih kecil dari masuk = lewat tengah malam. */
function keMenitJam(j){const m=/^(\d{1,2}):(\d{2})$/.exec(String(j||""));
  return m?(+m[1])*60+(+m[2]):null}
const bulatSeperempat=n=>Math.round(n*4)/4;
const bulatSetengah=n=>Math.round(n*2)/2; // lembur tahapan 1/2 hari: s/d 20.00 = 0,5; s/d 22.00 = 1
/* Aturan jam (diatur di Lainnya): masuk standar-pulang standar = 1 hari
   (bawaan 08.00-16.00 istirahat 1 jam). Kerja lanjut sampai jam lembur sore
   (bawaan 22.00) = lembur sore penuh +1 hari, total 2 hari. Di tengah-tengah
   kehitung proporsional per seperempat. Masuk lebih pagi dari jam standar
   sampai jam lembur pagi (bawaan 02.00) = lembur pagi penuh +1 hari. */
const POLA_JAM={
  pagi:{label:"Masuk pagi",hari:()=>({masuk:"08:00",pulang:"16:00",lemburSampai:"22:00"})},
  malam:{label:"Masuk sore–dini hari",hari:()=>({masuk:"16:00",pulang:"00:00",lemburSampai:"04:00"})},
  campuran:{label:"Sen–Jum sore, Sab–Min pagi",
    hari:d=>(d>=1&&d<=5)?{masuk:"16:00",pulang:"00:00",lemburSampai:"04:00"}
      :{masuk:"08:00",pulang:"16:00",lemburSampai:"22:00"}}};
function tambahJamStr(jam,n){const m=(nn(keMenitJam(jam),0)+n*60)%(24*60);
  return String(Math.floor(m/60)).padStart(2,"0")+":"+String(m%60).padStart(2,"0")}
function jadwalHari(d){ // d: 0=Minggu..6=Sabtu; selalu ada lemburSampai
  const j=S.set.jadwalJam&&S.set.jadwalJam[d];
  const dasar=j||{masuk:S.set.aturanJam.masuk,pulang:S.set.aturanJam.pulang,
    lemburSampai:S.set.aturanJam.lemburSoreSampai};
  if(dasar.lemburSampai)return dasar;
  // jadwal lama hasil simpan pengaturan tidak menyimpan lemburSampai:
  // sore-dini hari (pulang lewat tengah malam) lembur penuh +4 jam (00.00->04.00),
  // pagi lembur penuh +6 jam (16.00->22.00)
  const lewatTengahMalam=nn(keMenitJam(dasar.pulang),0)<=nn(keMenitJam(dasar.masuk),0);
  return{...dasar,lemburSampai:tambahJamStr(dasar.pulang,lewatTengahMalam?4:6)};}
function jamTengahLembur(j){ // titik 1½ hari: tengah jendela lembur
  const m=(keMenitJam(j.pulang)+((keMenitJam(j.lemburSampai)-keMenitJam(j.pulang)+1440)%1440)/2)%1440;
  return String(Math.floor(m/60)).padStart(2,"0")+":"+String(m%60).padStart(2,"0")}
function durasiJadwal(j){return ((keMenitJam(j.pulang)-keMenitJam(j.masuk)+1440)%1440)/60-(+S.set.aturanJam.istirahat||0)}
function aturanUntukTanggal(tanggal){
  const j=jadwalHari(parseIso(tanggal).getDay());
  return{...S.set.aturanJam,masuk:j.masuk,pulang:j.pulang,
    lemburSoreSampai:j.lemburSampai,lemburPagiDari:tambahJamStr(j.masuk,-6)};}
function pecahanDariJam(jamMasuk,jamKeluar,istirahatJam=0,jamStandar=7,aturan){
  const masuk=keMenitJam(jamMasuk),keluar0=keMenitJam(jamKeluar);
  if(masuk==null||keluar0==null)return null;
  let keluar=keluar0;if(keluar<=masuk)keluar+=24*60;
  const bersihJam=Math.max(0,(keluar-masuk)/60-(+istirahatJam||0));
  const standar=+jamStandar>0?+jamStandar:7;
  if(!aturan){
    return{jamBersih:Math.round(bersihJam*100)/100,
      pecahan:Math.min(2,bulatSeperempat(bersihJam/standar)),
      lemburSore:0,lemburPagi:0,jamStandar:standar};
  }
  const mStd=nn(keMenitJam(aturan.masuk),480);
  let pStd=nn(keMenitJam(aturan.pulang),960);if(pStd<=mStd)pStd+=24*60;
  let soreSampai=nn(keMenitJam(aturan.lemburSoreSampai),1320);
  if(soreSampai<=pStd)soreSampai+=24*60;
  const pagiDari=nn(keMenitJam(aturan.lemburPagiDari),120);
  const durasiStandar=Math.max(1,(pStd-mStd)/60-(+aturan.istirahat||0));
  // harian: porsi jam standar yang dikerjakan
  const kerjaStandar=Math.max(0,(Math.min(keluar,pStd)-Math.max(masuk,mStd))/60
    -(masuk<=mStd&&keluar>=pStd?(+aturan.istirahat||0):0));
  const pecahan=Math.min(1,bulatSeperempat(kerjaStandar/durasiStandar));
  // lembur sore: sesudah jam pulang standar sampai batas lembur sore
  const menitSore=Math.max(0,Math.min(keluar,soreSampai)-Math.max(masuk,pStd));
  const jendelaSore=Math.max(1,soreSampai-pStd);
  const lemburSore=bulatSetengah(Math.min(1,menitSore/jendelaSore)
    *(+aturan.lemburSoreHari||0));
  // lembur pagi: masuk sebelum jam standar, dari batas lembur pagi
  const menitPagi=masuk<mStd?Math.max(0,mStd-Math.max(masuk,pagiDari)):0;
  const jendelaPagi=Math.max(1,mStd-pagiDari);
  const lemburPagi=bulatSetengah(Math.min(1,menitPagi/jendelaPagi)
    *(+aturan.lemburPagiHari||0));
  return{jamBersih:Math.round(bersihJam*100)/100,pecahan,lemburSore,lemburPagi,
    jamStandar:standar,totalHari:Math.round((pecahan+lemburSore+lemburPagi)*100)/100};
}
function kasbonSisa(pekerjaId,sampaiTanggal){
  return S.kasbon.filter(k=>k.pekerjaId===pekerjaId&&k.sisa>0&&(!sampaiTanggal||k.tanggal<=sampaiTanggal))
    .sort((a,b)=>a.tanggal<b.tanggal?-1:1);
}
function bayarMinggu(senin){return S.bayar.find(b=>b.senin===senin)}

/* Rekap satu minggu (Senin..Minggu). Kasbon dipotong otomatis dari yang
   paling lama, tidak melebihi upah minggu itu. Kalau minggu sudah ditandai
   dibayar, potongan memakai catatan pembayaran (kasbon sudah berkurang). */
function daftarTanggal(dari,sampai){
  const out=[];let t=dari;
  while(t<=sampai&&out.length<62){out.push(t);t=tambahHari(t,1)}
  return out;
}
function rekapMinggu(senin){return rekapDari(tanggalMinggu(senin),bayarMinggu(senin))}
function rekapRentang(dari,sampai){return rekapDari(daftarTanggal(dari,sampai),null)}
function rekapDari(tanggal,sudahBayar){
  const senin=tanggal[0],akhir=tanggal[tanggal.length-1];
  const baris=[];
  for(const org of S.pekerja){
    const perHari=tanggal.map(t=>{const a=absenDi(org.id,t);
      return a?{tanggal:t,...upahAbsen(a)}:{tanggal:t,pecahan:0,kotor:0,lemburJam:0,lemburSore:0,lemburPagi:0,lemburHari:0,lemburRp:0,total:0}});
    const adaAbsen=perHari.some(h=>h.pecahan>0||h.lemburJam>0||h.lemburHari>0);
    if(!org.aktif&&!adaAbsen)continue;
    const totalHari=Math.round(perHari.reduce((t,h)=>t+h.pecahan,0)*100)/100;
    const kotor=perHari.reduce((t,h)=>t+h.kotor,0);
    const lemburJam=Math.round(perHari.reduce((t,h)=>t+h.lemburJam,0)*100)/100;
    const lemburSore=Math.round(perHari.reduce((t,h)=>t+h.lemburSore,0)*100)/100;
    const lemburPagi=Math.round(perHari.reduce((t,h)=>t+h.lemburPagi,0)*100)/100;
    const grandTotalHari=Math.round((totalHari+lemburSore+lemburPagi)*100)/100;
    const lemburRp=perHari.reduce((t,h)=>t+h.lemburRp,0);
    const hak=kotor+lemburRp;
    let potongKasbon=0,alokasi=[];
    if(sudahBayar){
      const r=(sudahBayar.rincian||[]).find(x=>x.pekerjaId===org.id);
      alokasi=r?r.potong||[]:[];potongKasbon=alokasi.reduce((t,x)=>t+x.jumlah,0);
    }else{
      let sisaHak=hak;
      for(const k of kasbonSisa(org.id,akhir)){
        if(sisaHak<=0)break;
        if(k.mulaiPotong&&akhir<k.mulaiPotong)continue; // ditunda, belum waktunya dipotong
        const batasCicilan=k.cicilan>0?k.cicilan:Infinity;
        const ambil=Math.min(k.sisa,sisaHak,batasCicilan);
        alokasi.push({kasbonId:k.id,jumlah:ambil});potongKasbon+=ambil;sisaHak-=ambil;
      }
    }
    baris.push({pekerja:org,perHari,totalHari,lemburSore,lemburPagi,grandTotalHari,kotor,lemburJam,lemburRp,hak,
      potongKasbon,alokasi,bersih:hak-potongKasbon,
      sisaKasbon:kasbonSisa(org.id).reduce((t,k)=>t+k.sisa,0)});
  }
  const total={totalHari:Math.round(baris.reduce((t,b)=>t+b.totalHari,0)*100)/100,
    kotor:baris.reduce((t,b)=>t+b.kotor,0),lemburRp:baris.reduce((t,b)=>t+b.lemburRp,0),
    hak:baris.reduce((t,b)=>t+b.hak,0),potongKasbon:baris.reduce((t,b)=>t+b.potongKasbon,0),
    bersih:baris.reduce((t,b)=>t+b.bersih,0)};
  return{senin,akhir,tanggal,baris,total,sudahBayar:sudahBayar||null};
}

function tandaiDibayar(senin){
  if(bayarMinggu(senin))return null;
  const r=rekapMinggu(senin);
  const rincian=r.baris.map(b=>({pekerjaId:b.pekerja.id,bersih:b.bersih,potong:b.alokasi}));
  for(const b of r.baris)for(const al of b.alokasi){
    const k=S.kasbon.find(x=>x.id===al.kasbonId);if(k)k.sisa=Math.max(0,k.sisa-al.jumlah);}
  const catatan={id:uid(),senin,tanggalBayar:hariIni(),total:r.total.bersih,rincian};
  S.bayar.push(catatan);simpan();return catatan;
}
function batalkanBayar(senin){
  const b=bayarMinggu(senin);if(!b)return false;
  for(const r of b.rincian||[])for(const al of r.potong||[]){
    const k=S.kasbon.find(x=>x.id===al.kasbonId);if(k)k.sisa+=al.jumlah;}
  S.bayar=S.bayar.filter(x=>x.id!==b.id);simpan();return true;
}

/* ---------- ekspor Excel (.xlsx asli, tanpa library) ---------- */
function crc32(bytes){let tabel=crc32._t;
  if(!tabel){tabel=crc32._t=[];for(let n=0;n<256;n++){let c=n;
    for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;tabel[n]=c>>>0}}
  let c=0xFFFFFFFF;for(const b of bytes)c=tabel[(c^b)&0xFF]^(c>>>8);
  return(c^0xFFFFFFFF)>>>0}
function zipStore(berkas){ // berkas: [{nama, isi(string)}] -> Uint8Array zip tanpa kompresi
  const enc=new TextEncoder();const potongan=[];const pusat=[];let offset=0;
  const u16=n=>[n&255,(n>>8)&255],u32=n=>[n&255,(n>>8)&255,(n>>16)&255,(n>>24)&255];
  for(const f of berkas){
    const nama=enc.encode(f.nama),isi=enc.encode(f.isi),crc=crc32(isi);
    const lokal=new Uint8Array([0x50,0x4B,3,4,...u16(20),...u16(0x800),...u16(0),
      ...u16(0),...u16(0x21),...u32(crc),...u32(isi.length),...u32(isi.length),
      ...u16(nama.length),...u16(0),...nama]);
    potongan.push(lokal,isi);
    pusat.push(new Uint8Array([0x50,0x4B,1,2,...u16(20),...u16(20),...u16(0x800),
      ...u16(0),...u16(0),...u16(0x21),...u32(crc),...u32(isi.length),
      ...u32(isi.length),...u16(nama.length),...u16(0),...u16(0),...u16(0),
      ...u16(0),...u32(0),...u32(offset),...nama]));
    offset+=lokal.length+isi.length;
  }
  const ukuranPusat=pusat.reduce((t,p)=>t+p.length,0);
  const akhir=new Uint8Array([0x50,0x4B,5,6,...u16(0),...u16(0),
    ...u16(berkas.length),...u16(berkas.length),...u32(ukuranPusat),...u32(offset),...u16(0)]);
  const semua=[...potongan,...pusat,akhir];
  const out=new Uint8Array(semua.reduce((t,p)=>t+p.length,0));let pos=0;
  for(const p of semua){out.set(p,pos);pos+=p.length}
  return out;
}
const xmlEsc=s=>String(nn(s,"")).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
function refKolom(i){let s="";i++;while(i>0){const m=(i-1)%26;s=String.fromCharCode(65+m)+s;i=(i-m-1)/26}return s}
/* sel: {v, t:"s"|"n", s:indeksStyle} ; baris: array sel; opsi: lebar kolom, gabung, bekuBaris */
function sheetXml(baris,opsi={}){
  const cols=(opsi.lebar||[]).map((w,i)=>`<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`).join("");
  const rows=baris.map((sel,r)=>{
    const cells=sel.map((c,i)=>{if(c==null)return"";
      if(c.v===""||c.v==null)return c.s?`<c r="${refKolom(i)}${r+1}" s="${c.s}"/>`:"";
      const ref=refKolom(i)+(r+1),st=c.s?` s="${c.s}"`:"";
      return c.t==="n"?`<c r="${ref}"${st}><v>${c.v}</v></c>`
        :`<c r="${ref}"${st} t="inlineStr"><is><t xml:space="preserve">${xmlEsc(c.v)}</t></is></c>`}).join("");
    return`<row r="${r+1}"${opsi.tinggi&&opsi.tinggi[r]?` ht="${opsi.tinggi[r]}" customHeight="1"`:""}>${cells}</row>`}).join("");
  const gabung=(opsi.gabung||[]).length
    ?`<mergeCells count="${opsi.gabung.length}">${opsi.gabung.map(g=>`<mergeCell ref="${g}"/>`).join("")}</mergeCells>`:"";
  const breaks=(opsi.breaks||[]).length
    ?`<rowBreaks count="${opsi.breaks.length}" manualBreakCount="${opsi.breaks.length}">${opsi.breaks.map(b=>`<brk id="${b}" man="1"/>`).join("")}</rowBreaks>`:"";
  const beku=opsi.bekuBaris?`<sheetViews><sheetView workbookViewId="0"><pane ySplit="${opsi.bekuBaris}" topLeftCell="A${opsi.bekuBaris+1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>`:"";
  return`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${beku}<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><cols>${cols}</cols><sheetData>${rows}</sheetData>${gabung}<pageSetup orientation="landscape" paperSize="9" fitToWidth="1" fitToHeight="0"/>${breaks}<pageMargins left="0.35" right="0.35" top="0.5" bottom="0.5"/></worksheet>`;
}
const ST={judul:1,subjudul:2,header:3,teks:4,nama:5,tengah:6,uang:7,uangTebal:8,totalTeks:9,totalTengah:10,totalUang:11,tengahTebal:12,uangPolos:13,teksTebalPolos:14};
function stylesXml(){return`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="1"><numFmt numFmtId="164" formatCode="&quot;Rp&quot;#,##0"/></numFmts>
<fonts count="5">
<font><sz val="11"/><name val="Calibri"/></font>
<font><b/><sz val="16"/><name val="Calibri"/></font>
<font><sz val="11"/><color rgb="FF3D4F61"/><name val="Calibri"/></font>
<font><b/><sz val="11"/><name val="Calibri"/></font>
<font><b/><sz val="11"/><name val="Calibri"/></font>
</fonts>
<fills count="4">
<fill><patternFill patternType="none"/></fill>
<fill><patternFill patternType="gray125"/></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFFFFFFF"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFFFFFFF"/></patternFill></fill>
</fills>
<borders count="2">
<border><left/><right/><top/><bottom/><diagonal/></border>
<border><left style="thin"><color rgb="FF000000"/></left><right style="thin"><color rgb="FF000000"/></right><top style="thin"><color rgb="FF000000"/></top><bottom style="thin"><color rgb="FF000000"/></bottom><diagonal/></border>
</borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="15">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"><alignment horizontal="center" vertical="center"/></xf>
<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"><alignment horizontal="center"/></xf>
<xf numFmtId="0" fontId="3" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"><alignment vertical="center"/></xf>
<xf numFmtId="0" fontId="4" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1"><alignment vertical="center"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"><alignment horizontal="center" vertical="center"/></xf>
<xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"><alignment horizontal="right"/></xf>
<xf numFmtId="164" fontId="4" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1"><alignment horizontal="right"/></xf>
<xf numFmtId="0" fontId="4" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/>
<xf numFmtId="0" fontId="4" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"><alignment horizontal="center"/></xf>
<xf numFmtId="164" fontId="4" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"><alignment horizontal="right"/></xf>
<xf numFmtId="0" fontId="4" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
<xf numFmtId="164" fontId="4" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"><alignment horizontal="right"/></xf>
<xf numFmtId="0" fontId="4" fillId="0" borderId="0" xfId="0" applyFont="1"/>
</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`}

function periodeTeks(dari,sampai){
  const a=parseIso(dari),b=parseIso(sampai);
  if(a.getMonth()===b.getMonth()&&a.getFullYear()===b.getFullYear())
    return a.getDate()+"–"+b.getDate()+" "+BULAN[b.getMonth()]+" "+b.getFullYear();
  if(a.getFullYear()===b.getFullYear())
    return a.getDate()+" "+BULAN[a.getMonth()]+" – "+b.getDate()+" "+BULAN[b.getMonth()]+" "+b.getFullYear();
  return tglSingkat(dari)+" – "+tglSingkat(sampai);
}
function kopRekap(r){
  const usaha=(S.set.namaUsaha||"").trim();
  const periode=periodeTeks(r.senin,r.akhir);
  return{judul:usaha?usaha+" — "+periode:"Rekap Gajian — "+periode,
    sub:r.sudahBayar?`Sudah dibayar ${tglSingkat(r.sudahBayar.tanggalBayar)}`:""};
}
function kolomRekap(r){
  return["No","Nama","Bidang / Jabatan",
    ...r.tanggal.map(t=>{const d=parseIso(t);
      return HARI_SINGKAT[d.getDay()]+" "+d.getDate()+"/"+(d.getMonth()+1)}),
    "Total Hari","Upah / Hari","Upah Kotor","Lembur","Potong Kasbon","Diterima"];
}
const KOLOM_REKAP=["No","Nama","Bidang / Jabatan","Sen","Sel","Rab","Kam","Jum","Sab","Min",
  "Total Hari","Upah / Hari","Upah Kotor","Lembur","Potong Kasbon","Diterima"];
function barisExcelRekap(r){
  const kop=kopRekap(r);
  const baris=[
    [{v:kop.judul,s:ST.judul}],
    [{v:kop.sub,s:ST.subjudul}],
    [],
    kolomRekap(r).map(h=>({v:h,s:ST.header})),
  ];
  r.baris.forEach((b,i)=>{
    baris.push([
      {v:i+1,t:"n",s:ST.tengah},{v:b.pekerja.nama,s:ST.nama},
      {v:labelBidang(b.pekerja)||"-",s:ST.teks},
      ...b.perHari.map(h=>({v:h.pecahan||0,t:"n",s:ST.tengah})),
      {v:b.totalHari,t:"n",s:ST.tengah},
      {v:b.pekerja.upah,t:"n",s:ST.uang},
      {v:b.kotor,t:"n",s:ST.uang},
      {v:b.lemburRp,t:"n",s:ST.uang},
      {v:b.potongKasbon,t:"n",s:ST.uang},
      {v:b.bersih,t:"n",s:ST.uangTebal},
    ]);
  });
  baris.push([
    {v:"",s:ST.totalTeks},{v:"TOTAL",s:ST.totalTeks},{v:"",s:ST.totalTeks},
    ...r.tanggal.map((_,i)=>({v:Math.round(r.baris.reduce((t,b)=>t+b.perHari[i].pecahan,0)*100)/100,t:"n",s:ST.totalTengah})),
    {v:r.total.totalHari,t:"n",s:ST.totalTengah},{v:"",s:ST.totalTeks},
    {v:r.total.kotor,t:"n",s:ST.totalUang},{v:r.total.lemburRp,t:"n",s:ST.totalUang},
    {v:r.total.potongKasbon,t:"n",s:ST.totalUang},{v:r.total.bersih,t:"n",s:ST.totalUang},
  ]);
  const ttd=Array(kolomRekap(r).length).fill(null);
  ttd[0]={v:"Mengetahui / Mandor,",s:ST.teks};
  ttd[ttd.length-1]={v:"Penerima,",s:ST.teks};
  baris.push([],[],ttd);
  return baris;
}
function barisExcelRincian(r){
  const baris=[[{v:"RINCIAN ABSEN HARIAN — "+tglSingkat(r.senin)+" s/d "+tglSingkat(r.akhir),s:ST.judul}],[],
    ["Tanggal","Hari","Nama","Bidang / Jabatan","Jam Masuk","Jam Keluar","Istirahat (jam)","Hari Kerja","Upah / Hari","Upah","Lembur Masuk Sore","Lembur Masuk Pagi","Lembur (Rp)","Total","Catatan"]
      .map(h=>({v:h,s:ST.header}))];
  const idIkut=new Set(r.baris.map(b=>b.pekerja.id));
  const semua=S.absen.filter(a=>a.tanggal>=r.senin&&a.tanggal<=r.akhir&&idIkut.has(a.pekerjaId))
    .sort((a,b)=>a.tanggal<b.tanggal?-1:a.tanggal>b.tanggal?1:0);
  for(const a of semua){
    const org=pekerjaById(a.pekerjaId);if(!org)continue;
    const h=upahAbsen(a),d=parseIso(a.tanggal);
    baris.push([{v:tglSingkat(a.tanggal),s:ST.teks},{v:HARI[d.getDay()],s:ST.teks},
      {v:org.nama,s:ST.nama},{v:labelBidang(org)||"-",s:ST.teks},
      {v:a.jamMasuk||"",s:ST.tengah},{v:a.jamKeluar||"",s:ST.tengah},
      {v:nn(a.istirahatJam,""),t:a.istirahatJam==null?"s":"n",s:ST.tengah},
      {v:h.pecahan,t:"n",s:ST.tengah},{v:a.upahSnapshot,t:"n",s:ST.uang},
      {v:h.kotor,t:"n",s:ST.uang},{v:h.lemburSore,t:"n",s:ST.tengah},{v:h.lemburPagi,t:"n",s:ST.tengah},
      {v:h.lemburRp,t:"n",s:ST.uang},{v:h.total,t:"n",s:ST.uangTebal},
      {v:a.catatan||"",s:ST.teks}]);
  }
  return baris;
}

/* Template persis punya Farhan: blok per orang — NAMA | HARI | TANGGAL |
   JAM KERJA MASUK/PULANG | HARIAN | LEMBUR MASUK SORE | LEMBUR MASUK PAGI,
   lalu TOTAL, GRAND TOTAL, UPAH, dan ringkasan di bawah. */
function tglSlash(iso){const d=parseIso(iso);
  return String(d.getDate()).padStart(2,"0")+"/"+String(d.getMonth()+1).padStart(2,"0")+"/"+d.getFullYear()}
function barisExcelTemplate(r){
  const kop=kopRekap(r),baris=[],gabung=[];
  const H=v=>({v,s:ST.header}),T=v=>({v,s:ST.tengah}),
    N=(v,t)=>({v,t:t||"s",s:ST.tengah}),TB=v=>({v,t:"n",s:ST.tengahTebal});
  baris.push([{v:kop.judul,s:ST.judul}],[{v:kop.sub,s:ST.subjudul}],[]);
  gabung.push("A1:I1","A2:I2");const breaks=[];
  for(const b of r.baris){
    const k=baris.length+1; // baris header pertama (1-based)
    if(k>4)breaks.push(k-2);
    baris.push([H("NAMA"),H("HARI"),H("TANGGAL"),H("JAM KERJA"),null,
      H("HARIAN"),H("LEMBUR MASUK SORE"),H("LEMBUR MASUK PAGI"),H("KASBON")]);
    baris.push([null,null,null,H("MASUK"),H("PULANG"),null,null,null,null]);
    gabung.push(`A${k}:A${k+1}`,`B${k}:B${k+1}`,`C${k}:C${k+1}`,`D${k}:E${k}`,
      `F${k}:F${k+1}`,`G${k}:G${k+1}`,`H${k}:H${k+1}`,`I${k}:I${k+1}`);
    const awalData=baris.length+1;
    b.perHari.forEach((h,i)=>{
      const a=absenDi(b.pekerja.id,h.tanggal),d=parseIso(h.tanggal);
      baris.push([
        i===0?{v:b.pekerja.nama+(labelBidang(b.pekerja)?" ("+labelBidang(b.pekerja)+")":""),s:ST.tengahTebal}:null,
        T(HARI[d.getDay()]),T(tglSlash(h.tanggal)),
        T(a&&a.jamMasuk?a.jamMasuk:"-"),T(a&&a.jamKeluar?a.jamKeluar:"-"),
        N(h.pecahan||0,"n"),
        h.lemburSore?N(h.lemburSore,"n"):T("-"),
        h.lemburPagi?N(h.lemburPagi,"n"):T("-"),
        (()=>{const kb=S.kasbon.filter(x=>x.pekerjaId===b.pekerja.id&&x.tanggal===h.tanggal)
          .reduce((t,x)=>t+(x.jumlah||0),0);
          return kb?{v:kb,t:"n",s:ST.uang}:T("-")})()]);
    });
    if(b.perHari.length>1)gabung.push(`A${awalData}:A${awalData+b.perHari.length-1}`);
    let row=baris.length+1;
    const KOS={v:"",s:ST.tengahTebal};
    baris.push([KOS,KOS,KOS,{v:"TOTAL",s:ST.tengahTebal},null,
      TB(b.totalHari),TB(b.lemburSore),TB(b.lemburPagi),
      b.potongKasbon?{v:b.potongKasbon,t:"n",s:ST.uangTebal}:TB(0)]);
    gabung.push(`A${row}:C${row}`,`D${row}:E${row}`);row++;
    baris.push([KOS,KOS,KOS,{v:"GRAND TOTAL",s:ST.tengahTebal},null,
      TB(b.grandTotalHari),null,null,KOS]);
    gabung.push(`A${row}:C${row}`,`D${row}:E${row}`,`F${row}:H${row}`);row++;
    baris.push([KOS,KOS,KOS,{v:"UPAH",s:ST.tengahTebal},null,
      TB(b.grandTotalHari),{v:b.pekerja.upah,t:"n",s:ST.uangTebal},
      {v:b.hak,t:"n",s:ST.uangTebal},KOS]);
    gabung.push(`A${row}:C${row}`,`D${row}:E${row}`);row++;
    if(b.potongKasbon>0){
      baris.push([KOS,KOS,KOS,{v:"POTONG KASBON",s:ST.tengahTebal},null,null,null,null,
        {v:-b.potongKasbon,t:"n",s:ST.uangTebal}]);
      gabung.push(`A${row}:C${row}`,`D${row}:H${row}`);row++;
      baris.push([KOS,KOS,KOS,{v:"DITERIMA",s:ST.tengahTebal},null,null,null,null,
        {v:b.bersih,t:"n",s:ST.uangTebal}]);
      gabung.push(`A${row}:C${row}`,`D${row}:H${row}`);row++;
    }
    baris.push([]);
  }
  // ringkasan bawah, seperti template: nama + jumlah, total, potong kasbon, sisa
  for(const b of r.baris){
    const row=baris.length+1;
    baris.push([{v:b.pekerja.nama.toUpperCase(),s:ST.teksTebalPolos},null,null,null,null,null,null,
      null,{v:b.hak,t:"n",s:ST.uangPolos}]);
    gabung.push(`A${row}:C${row}`);
  }
  let row=baris.length+1;
  baris.push([{v:"TOTAL",s:ST.teksTebalPolos},null,null,null,null,null,null,
    null,{v:r.total.hak,t:"n",s:ST.uangPolos}]);
  gabung.push(`A${row}:C${row}`);row++;
  if(r.total.potongKasbon>0){
    baris.push([{v:"POTONG KASBON",s:ST.teksTebalPolos},null,null,null,null,null,null,
      null,{v:r.total.potongKasbon,t:"n",s:ST.uangPolos}]);
    gabung.push(`A${row}:C${row}`);row++;
    baris.push([{v:"SISA DIBAYAR",s:ST.teksTebalPolos},null,null,null,null,null,null,
      null,{v:r.total.bersih,t:"n",s:ST.uangPolos}]);
    gabung.push(`A${row}:C${row}`);
  }
  return{baris,gabung,breaks};
}


function kelompokDari(r){
  const grup=[];
  for(const b of r.baris){
    const nama=labelBidang(b.pekerja)||"Lainnya";
    let g=grup.find(x=>x.nama.toLowerCase()===nama.toLowerCase());
    if(!g){g={nama,baris:[]};grup.push(g)}
    g.baris.push(b);
  }
  for(const g of grup){
    g.totalHari=Math.round(g.baris.reduce((t,b)=>t+b.totalHari,0)*100)/100;
    g.lemburSore=Math.round(g.baris.reduce((t,b)=>t+b.lemburSore,0)*100)/100;
    g.lemburPagi=Math.round(g.baris.reduce((t,b)=>t+b.lemburPagi,0)*100)/100;
    g.grandTotalHari=Math.round(g.baris.reduce((t,b)=>t+b.grandTotalHari,0)*100)/100;
    g.hak=g.baris.reduce((t,b)=>t+b.hak,0);
    g.potongKasbon=g.baris.reduce((t,b)=>t+b.potongKasbon,0);
    g.bersih=g.baris.reduce((t,b)=>t+b.bersih,0);
    g.tidakMasuk=g.baris.reduce((t,b)=>t+b.perHari.filter(h=>h.pecahan===0).length,0);
  }
  return grup;
}
function barisExcelKelompok(r){
  const kop=kopRekap(r);
  const baris=[[{v:kop.judul,s:ST.judul}],[{v:kop.sub,s:ST.subjudul}],[],
    ["Kelompok","Nama","Total Hari","Lembur Sore","Lembur Pagi","Total Hari+Lembur",
     "Upah / Hari","Total Upah","Potong Kasbon","Diterima"].map(h=>({v:h,s:ST.header}))];
  for(const g of kelompokDari(r)){
    for(const b of g.baris)baris.push([
      {v:g.nama,s:ST.teks},{v:b.pekerja.nama,s:ST.nama},
      {v:b.totalHari,t:"n",s:ST.tengah},{v:b.lemburSore,t:"n",s:ST.tengah},
      {v:b.lemburPagi,t:"n",s:ST.tengah},{v:b.grandTotalHari,t:"n",s:ST.tengah},
      {v:b.pekerja.upah,t:"n",s:ST.uang},{v:b.hak,t:"n",s:ST.uang},
      {v:b.potongKasbon,t:"n",s:ST.uang},{v:b.bersih,t:"n",s:ST.uangTebal}]);
    baris.push([{v:"Subtotal "+g.nama+" ("+g.baris.length+" orang)",s:ST.totalTeks},
      {v:"",s:ST.totalTeks},
      {v:g.totalHari,t:"n",s:ST.totalTengah},{v:g.lemburSore,t:"n",s:ST.totalTengah},
      {v:g.lemburPagi,t:"n",s:ST.totalTengah},{v:g.grandTotalHari,t:"n",s:ST.totalTengah},
      {v:"",s:ST.totalTeks},{v:g.hak,t:"n",s:ST.totalUang},
      {v:g.potongKasbon,t:"n",s:ST.totalUang},{v:g.bersih,t:"n",s:ST.totalUang}]);
  }
  baris.push([{v:"TOTAL SEMUA",s:ST.totalTeks},{v:"",s:ST.totalTeks},
    {v:r.total.totalHari,t:"n",s:ST.totalTengah},
    {v:Math.round(r.baris.reduce((t,b)=>t+b.lemburSore,0)*100)/100,t:"n",s:ST.totalTengah},
    {v:Math.round(r.baris.reduce((t,b)=>t+b.lemburPagi,0)*100)/100,t:"n",s:ST.totalTengah},
    {v:Math.round(r.baris.reduce((t,b)=>t+b.grandTotalHari,0)*100)/100,t:"n",s:ST.totalTengah},
    {v:"",s:ST.totalTeks},{v:r.total.hak,t:"n",s:ST.totalUang},
    {v:r.total.potongKasbon,t:"n",s:ST.totalUang},{v:r.total.bersih,t:"n",s:ST.totalUang}]);
  return baris;
}


/* Kategori pemborong: tukang + keneknya digabung per bidang.
   "Sipil"+"Kenek Sipil" = Sipil, dst. Bidang tanpa kenek tetap kategorinya sendiri. */
function kategoriDari(r){
  const grup=[];
  for(const b of r.baris){
    const bidang=labelBidang(b.pekerja)||"Lainnya";
    const kenek=/^kenek\s+/i.test(bidang);
    const nama=kenek?bidang.replace(/^kenek\s+/i,""):bidang;
    let g=grup.find(x=>x.nama.toLowerCase()===nama.toLowerCase());
    if(!g){g={nama,baris:[],tukang:0,kenek:0};grup.push(g)}
    g.baris.push(b);if(kenek)g.kenek++;else g.tukang++;
  }
  for(const g of grup){
    g.totalHari=Math.round(g.baris.reduce((t,b)=>t+b.totalHari,0)*100)/100;
    g.lemburSore=Math.round(g.baris.reduce((t,b)=>t+b.lemburSore,0)*100)/100;
    g.lemburPagi=Math.round(g.baris.reduce((t,b)=>t+b.lemburPagi,0)*100)/100;
    g.grandTotalHari=Math.round(g.baris.reduce((t,b)=>t+b.grandTotalHari,0)*100)/100;
    g.hak=g.baris.reduce((t,b)=>t+b.hak,0);
    g.potongKasbon=g.baris.reduce((t,b)=>t+b.potongKasbon,0);
    g.bersih=g.baris.reduce((t,b)=>t+b.bersih,0);
    g.tidakMasuk=g.baris.reduce((t,b)=>t+b.perHari.filter(h=>h.pecahan===0).length,0);
  }
  return grup;
}
function barisExcelKategori(r){
  const kop=kopRekap(r);
  const baris=[[{v:kop.judul,s:ST.judul}],[{v:kop.sub,s:ST.subjudul}],[],
    ["Kategori","Tukang","Kenek","Total Orang","Total Hari","Lembur Sore","Lembur Pagi",
     "Total Hari+Lembur","Total Upah","Potong Kasbon","Yang Harus Dibayar"]
     .map(h=>({v:h,s:ST.header}))];
  for(const g of kategoriDari(r))baris.push([
    {v:"Total "+g.nama,s:ST.nama},
    {v:g.tukang,t:"n",s:ST.tengah},{v:g.kenek,t:"n",s:ST.tengah},
    {v:g.baris.length,t:"n",s:ST.tengah},
    {v:g.totalHari,t:"n",s:ST.tengah},{v:g.lemburSore,t:"n",s:ST.tengah},
    {v:g.lemburPagi,t:"n",s:ST.tengah},{v:g.grandTotalHari,t:"n",s:ST.tengah},
    {v:g.hak,t:"n",s:ST.uang},{v:g.potongKasbon,t:"n",s:ST.uang},
    {v:g.bersih,t:"n",s:ST.uangTebal}]);
  baris.push([{v:"TOTAL SEMUA KATEGORI",s:ST.totalTeks},
    {v:r.baris.filter(b=>!/^kenek\s+/i.test(labelBidang(b.pekerja))).length,t:"n",s:ST.totalTengah},
    {v:r.baris.filter(b=>/^kenek\s+/i.test(labelBidang(b.pekerja))).length,t:"n",s:ST.totalTengah},
    {v:r.baris.length,t:"n",s:ST.totalTengah},
    {v:r.total.totalHari,t:"n",s:ST.totalTengah},
    {v:Math.round(r.baris.reduce((t,b)=>t+b.lemburSore,0)*100)/100,t:"n",s:ST.totalTengah},
    {v:Math.round(r.baris.reduce((t,b)=>t+b.lemburPagi,0)*100)/100,t:"n",s:ST.totalTengah},
    {v:Math.round(r.baris.reduce((t,b)=>t+b.grandTotalHari,0)*100)/100,t:"n",s:ST.totalTengah},
    {v:r.total.hak,t:"n",s:ST.totalUang},
    {v:r.total.potongKasbon,t:"n",s:ST.totalUang},
    {v:r.total.bersih,t:"n",s:ST.totalUang}]);
  return baris;
}
function tabelKategoriHtml(r){
  if(!r.baris.length)return`<p class="besar">Belum ada pekerja.</p>`;
  const isi=kategoriDari(r).map(g=>`<tr><td class="nama">Total ${esc(g.nama)}</td>
    <td>${g.tukang}</td><td>${g.kenek}</td><td>${g.baris.length}</td>
    <td>${fmtHari(g.totalHari)}</td><td>${fmtHari(g.lemburSore)}</td>
    <td>${fmtHari(g.lemburPagi)}</td><td>${fmtHari(g.grandTotalHari)}</td>
    <td class="kanan">${rp(g.hak)}</td><td class="kanan">${rp(g.potongKasbon)}</td>
    <td class="kanan"><strong>${rp(g.bersih)}</strong></td></tr>`).join("");
  return`<div class="tabel-geser"><table class="tabel-rekap"><thead><tr>
    <th>Kategori</th><th>Tukang</th><th>Kenek</th><th>Total Orang</th><th>Total Hari</th>
    <th>Lembur Sore</th><th>Lembur Pagi</th><th>Total Hari+Lembur</th>
    <th>Total Upah</th><th>Potong Kasbon</th><th>Yang Harus Dibayar</th>
    </tr></thead><tbody>${isi}
    <tr class="total"><td class="nama">TOTAL SEMUA KATEGORI</td>
    <td>${r.baris.filter(b=>!/^kenek\s+/i.test(labelBidang(b.pekerja))).length}</td>
    <td>${r.baris.filter(b=>/^kenek\s+/i.test(labelBidang(b.pekerja))).length}</td>
    <td>${r.baris.length}</td><td>${fmtHari(r.total.totalHari)}</td>
    <td>${fmtHari(r.baris.reduce((t,b)=>t+b.lemburSore,0))}</td>
    <td>${fmtHari(r.baris.reduce((t,b)=>t+b.lemburPagi,0))}</td>
    <td>${fmtHari(r.baris.reduce((t,b)=>t+b.grandTotalHari,0))}</td>
    <td class="kanan">${rp(r.total.hak)}</td><td class="kanan">${rp(r.total.potongKasbon)}</td>
    <td class="kanan">${rp(r.total.bersih)}</td></tr></tbody></table></div>`;
}


function peranGrupDari(r){
  const grup=PERAN.map(nama=>({nama,baris:[]})).filter(g=>
    r.baris.some(b=>peranDari(b.pekerja)===g.nama));
  for(const b of r.baris)grup.find(g=>g.nama===peranDari(b.pekerja)).baris.push(b);
  for(const g of grup){
    g.totalHari=Math.round(g.baris.reduce((t,b)=>t+b.totalHari,0)*100)/100;
    g.lemburSore=Math.round(g.baris.reduce((t,b)=>t+b.lemburSore,0)*100)/100;
    g.lemburPagi=Math.round(g.baris.reduce((t,b)=>t+b.lemburPagi,0)*100)/100;
    g.grandTotalHari=Math.round(g.baris.reduce((t,b)=>t+b.grandTotalHari,0)*100)/100;
    g.hak=g.baris.reduce((t,b)=>t+b.hak,0);
    g.potongKasbon=g.baris.reduce((t,b)=>t+b.potongKasbon,0);
    g.bersih=g.baris.reduce((t,b)=>t+b.bersih,0);
  }
  return grup;
}
function barisExcelPeran(r){
  const kop=kopRekap(r);
  const baris=[[{v:kop.judul,s:ST.judul}],[{v:kop.sub,s:ST.subjudul}],[],
    ["Peran","Nama","Bidang","Total Hari","Lembur Sore","Lembur Pagi","Total Hari+Lembur",
     "Upah / Hari","Total Upah","Potong Kasbon","Diterima"].map(h=>({v:h,s:ST.header}))];
  for(const g of peranGrupDari(r)){
    for(const b of g.baris)baris.push([
      {v:g.nama,s:ST.teks},{v:b.pekerja.nama,s:ST.nama},{v:labelBidang(b.pekerja)||"-",s:ST.teks},
      {v:b.totalHari,t:"n",s:ST.tengah},{v:b.lemburSore,t:"n",s:ST.tengah},
      {v:b.lemburPagi,t:"n",s:ST.tengah},{v:b.grandTotalHari,t:"n",s:ST.tengah},
      {v:b.pekerja.upah,t:"n",s:ST.uang},{v:b.hak,t:"n",s:ST.uang},
      {v:b.potongKasbon,t:"n",s:ST.uang},{v:b.bersih,t:"n",s:ST.uangTebal}]);
    baris.push([{v:"Subtotal "+g.nama+" ("+g.baris.length+" orang)",s:ST.totalTeks},
      {v:"",s:ST.totalTeks},{v:"",s:ST.totalTeks},
      {v:g.totalHari,t:"n",s:ST.totalTengah},{v:g.lemburSore,t:"n",s:ST.totalTengah},
      {v:g.lemburPagi,t:"n",s:ST.totalTengah},{v:g.grandTotalHari,t:"n",s:ST.totalTengah},
      {v:"",s:ST.totalTeks},{v:g.hak,t:"n",s:ST.totalUang},
      {v:g.potongKasbon,t:"n",s:ST.totalUang},{v:g.bersih,t:"n",s:ST.totalUang}]);
  }
  baris.push([{v:"TOTAL SEMUA PERAN ("+r.baris.length+" orang)",s:ST.totalTeks},
    {v:"",s:ST.totalTeks},{v:"",s:ST.totalTeks},
    {v:r.total.totalHari,t:"n",s:ST.totalTengah},
    {v:Math.round(r.baris.reduce((t,b)=>t+b.lemburSore,0)*100)/100,t:"n",s:ST.totalTengah},
    {v:Math.round(r.baris.reduce((t,b)=>t+b.lemburPagi,0)*100)/100,t:"n",s:ST.totalTengah},
    {v:Math.round(r.baris.reduce((t,b)=>t+b.grandTotalHari,0)*100)/100,t:"n",s:ST.totalTengah},
    {v:"",s:ST.totalTeks},{v:r.total.hak,t:"n",s:ST.totalUang},
    {v:r.total.potongKasbon,t:"n",s:ST.totalUang},{v:r.total.bersih,t:"n",s:ST.totalUang}]);
  return baris;
}
/* Ringkasan per peran yang langsung kebaca di HP tanpa geser tabel:
   ini jawaban pertanyaan utama Farhan "tukang doang berapa,
   pengawas doang berapa". Dipakai di Beranda, Rekap, dan PDF. */
const IKON_PERAN={Tukang:"👷",Kenek:"🧑‍🔧",Pengawas:"🦺",Lainnya:"👤"};
function ringkasanPeranHtml(r){
  const ada=peranGrupDari(r);
  if(!ada.length)return"";
  // Tukang/Kenek/Pengawas selalu tampil (termasuk Rp0) biar jelas
  // belum ada pengawasnya, bukan fiturnya yang rusak
  const grup=PERAN.filter(pr=>pr!=="Lainnya"||ada.some(g=>g.nama===pr))
    .map(pr=>ada.find(g=>g.nama===pr)||{nama:pr,baris:[],bersih:0});
  return`<div class="ringkasan-peran" role="status" aria-label="Ringkasan gajian per peran">
    ${grup.map(g=>`<div class="peran-kartu"><span class="peran-nama">${IKON_PERAN[g.nama]} ${esc(g.nama)} saja (${g.baris.length} orang)</span>
      <span class="peran-angka">${rp(g.bersih)}</span></div>`).join("")}
  </div>`;
}
function tabelPeranHtml(r){
  if(!r.baris.length)return`<p class="besar">Belum ada pekerja.</p>`;
  const isi=peranGrupDari(r).map(g=>`
    ${g.baris.map(b=>`<tr><td>${esc(g.nama)}</td><td class="nama">${esc(b.pekerja.nama)}</td>
      <td>${esc(labelBidang(b.pekerja)||"-")}</td><td>${fmtHari(b.totalHari)}</td>
      <td>${fmtHari(b.lemburSore)}</td><td>${fmtHari(b.lemburPagi)}</td>
      <td>${fmtHari(b.grandTotalHari)}</td><td class="kanan">${rp(b.pekerja.upah)}</td>
      <td class="kanan">${rp(b.hak)}</td><td class="kanan">${rp(b.potongKasbon)}</td>
      <td class="kanan"><strong>${rp(b.bersih)}</strong></td></tr>`).join("")}
    <tr class="total"><td colspan="3">Subtotal ${esc(g.nama)} (${g.baris.length} orang)</td>
      <td>${fmtHari(g.totalHari)}</td><td>${fmtHari(g.lemburSore)}</td>
      <td>${fmtHari(g.lemburPagi)}</td><td>${fmtHari(g.grandTotalHari)}</td><td></td>
      <td class="kanan">${rp(g.hak)}</td><td class="kanan">${rp(g.potongKasbon)}</td>
      <td class="kanan">${rp(g.bersih)}</td></tr>`).join("");
  return`${ringkasanPeranHtml(r)}
  <p class="label">Rincian per orang di tabel bawah ini — geser menyamping kalau perlu.</p>
  <div class="tabel-geser"><table class="tabel-rekap"><thead><tr>
    <th>Peran</th><th>Nama</th><th>Bidang</th><th>Total Hari</th><th>Lembur Sore</th>
    <th>Lembur Pagi</th><th>Total Hari+Lembur</th><th>Upah / Hari</th><th>Total Upah</th>
    <th>Potong Kasbon</th><th>Diterima</th></tr></thead><tbody>${isi}
    <tr class="total"><td colspan="3">TOTAL SEMUA PERAN (${r.baris.length} orang)</td>
      <td>${fmtHari(r.total.totalHari)}</td>
      <td>${fmtHari(r.baris.reduce((t,b)=>t+b.lemburSore,0))}</td>
      <td>${fmtHari(r.baris.reduce((t,b)=>t+b.lemburPagi,0))}</td>
      <td>${fmtHari(r.baris.reduce((t,b)=>t+b.grandTotalHari,0))}</td><td></td>
      <td class="kanan">${rp(r.total.hak)}</td><td class="kanan">${rp(r.total.potongKasbon)}</td>
      <td class="kanan">${rp(r.total.bersih)}</td></tr></tbody></table></div>`;
}

function saringRekap(r){
  if(!pilihanEkspor||pilihanEkspor==="semua")return r;
  const [jenis,nilai]=pilihanEkspor.split(/:(.+)/).filter(Boolean);
  const baris=r.baris.filter(b=>{
    if(jenis==="peran")return peranDari(b.pekerja)===nilai;
    const bidang=labelBidang(b.pekerja).replace(/^kenek\s+/i,"");
    return bidang.toLowerCase()===String(nilai||"").toLowerCase();});
  const total={...r.total};
  total.hak=baris.reduce((t,b)=>t+b.hak,0);
  total.potongKasbon=baris.reduce((t,b)=>t+b.potongKasbon,0);
  total.bersih=baris.reduce((t,b)=>t+b.bersih,0);
  total.totalHari=Math.round(baris.reduce((t,b)=>t+b.totalHari,0)*100)/100;
  return{...r,baris,total};}
function labelPilihanEkspor(){
  if(!pilihanEkspor||pilihanEkspor==="semua")return"";
  return"-"+pilihanEkspor.split(":").slice(1).join(":").toLowerCase().replace(/[^a-z0-9]+/g,"-");}
function buatXlsx(senin){return buatXlsxDari(saringRekap(rekapMinggu(senin)))}
function buatXlsxRentang(dari,sampai){return buatXlsxDari(saringRekap(rekapRentang(dari,sampai)))}
function buatXlsxDari(r,mode){
  mode=mode||(typeof modeLaporan!=="undefined"?modeLaporan:"lengkap");
  const tpl=barisExcelTemplate(r);
  const sheetTemplate=sheetXml(tpl.baris,{
    lebar:[26,13,15,11,11,11,18,18,16],gabung:tpl.gabung,breaks:tpl.breaks,tinggi:{0:26}});
  const sheetPeran=sheetXml(barisExcelPeran(r),{
    lebar:[14,26,18,12,14,14,13,15,16,16,17],gabung:["A1:K1","A2:K2"],bekuBaris:4,tinggi:{0:26,3:34}});
  const sheetKategori=sheetXml(barisExcelKategori(r),{
    lebar:[24,10,10,13,12,14,14,16,16,16,19],gabung:["A1:K1","A2:K2"],bekuBaris:4,tinggi:{0:26,3:40}});
  const sheetKelompok=sheetXml(barisExcelKelompok(r),{
    lebar:[20,26,12,14,14,13,15,16,16,17],gabung:["A1:J1","A2:J2"],bekuBaris:4,tinggi:{0:26,3:34}});
  const nKol=kolomRekap(r).length,hurufAkhir=refKolom(nKol-1);
  const sheet2=sheetXml(barisExcelRekap(r),{
    lebar:[6,24,20,...r.tanggal.map(()=>9),11,15,16,14,16,17],
    gabung:["A1:"+hurufAkhir+"1","A2:"+hurufAkhir+"2"],bekuBaris:4,tinggi:{0:26,3:34}});
  const sheetRincian=sheetXml(barisExcelRincian(r),{
    lebar:[15,11,24,20,12,12,14,11,15,16,16,16,15,16,26],gabung:["A1:O1"],bekuBaris:3,tinggi:{0:26,2:34}});
  // Semua mode selalu membawa sheet Absen (hari+tanggal+jam per orang,
  // seperti template Farhan) + Ringkasan + Rincian Harian.
  const sheetRingkasan=sheet2;
  const utama=mode==="ringkas"?["Ringkasan",sheetRingkasan]
    :mode==="kelompok"?["Per Kelompok",sheetKelompok]
    :mode==="kategori"?["Kategori Pemborong",sheetKategori]
    :mode==="peran"?["Per Peran",sheetPeran]:["Absen",sheetTemplate];
  const daftarSheet=[utama];
  if(utama[0]!=="Absen")daftarSheet.push(["Absen",sheetTemplate]);
  if(utama[0]!=="Ringkasan")daftarSheet.push(["Ringkasan",sheetRingkasan]);
  daftarSheet.push(["Rincian Harian",sheetRincian]);
  const isiTypes=daftarSheet.map((_,i)=>
    `<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("");
  const isiWorkbook=daftarSheet.map(([nama],i)=>
    `<sheet name="${nama}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join("");
  const isiRels=daftarSheet.map((_,i)=>
    `<Relationship Id="rId${i+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join("")
    +`<Relationship Id="rId${daftarSheet.length+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>`;
  return zipStore([
    {nama:"[Content_Types].xml",isi:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${isiTypes}<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`},
    {nama:"_rels/.rels",isi:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`},
    {nama:"xl/workbook.xml",isi:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${isiWorkbook}</sheets></workbook>`},
    {nama:"xl/_rels/workbook.xml.rels",isi:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${isiRels}</Relationships>`},
    {nama:"xl/styles.xml",isi:stylesXml()},
    ...daftarSheet.map(([,isi],i)=>({nama:`xl/worksheets/sheet${i+1}.xml`,isi})),
  ]);
}
function unduh(nama,blob){
  if(window.AndroidBridge&&window.AndroidBridge.simpanFile){
    blob.arrayBuffer().then(buf=>{let bin="";const b=new Uint8Array(buf);
      for(let i=0;i<b.length;i+=8192)bin+=String.fromCharCode.apply(null,b.subarray(i,i+8192));
      window.AndroidBridge.simpanFile(nama,btoa(bin));});return;}
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=nama;
  document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),4000);
}
function eksporExcel(senin){
  const r=rekapMinggu(senin);
  if(!r.baris.length){toast("Belum ada pekerja — tambah pekerja dulu");return}
  unduh(`rekap-absen-${r.senin}-sd-${r.akhir}${labelPilihanEkspor()}.xlsx`,
    new Blob([buatXlsx(senin)],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}));
  toast(modeLaporan==="peran"
    ?"Excel Per Peran terunduh: sheet Per Peran + Absen + Ringkasan + Rincian Harian"
    :"Excel terunduh: rekap mingguan + rincian harian");
}
/* PDF memakai template Excel yang sama persis: tabel grid, kop, kolom,
   header navy, baris total — dicetak A4 mendatar, simpan sebagai PDF. */
function eksporExcelRentang(){
  const dari=$("#rentangDari").value,sampai=$("#rentangSampai").value;
  if(!dari||!sampai||sampai<dari){toast("Pilih tanggal dari dan sampai yang benar");return}
  const r=rekapRentang(dari,sampai);
  if(!r.baris.length){toast("Belum ada pekerja — tambah pekerja dulu");return}
  unduh(`rekap-absen-${dari}-sd-${sampai}${labelPilihanEkspor()}.xlsx`,
    new Blob([buatXlsxRentang(dari,sampai)],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}));
  toast(modeLaporan==="peran"
    ?"Excel Per Peran rentang ini terunduh: sheet Per Peran + Absen + Ringkasan + Rincian Harian"
    :"Excel rentang tanggal terunduh");
}
function eksporPdfRentang(){
  const dari=$("#rentangDari").value,sampai=$("#rentangSampai").value;
  if(!dari||!sampai||sampai<dari){toast("Pilih tanggal dari dan sampai yang benar");return}
  eksporPdfDari(saringRekap(rekapRentang(dari,sampai)));
}
function eksporPdf(senin){eksporPdfDari(saringRekap(rekapMinggu(senin)))}
function eksporPdfDari(r){
  if(!r.baris.length){toast("Belum ada pekerja — tambah pekerja dulu");return}
  const kop=kopRekap(r);
  const tabelMode=modeLaporan==="ringkas"?tabelRekapHtml(r)
    :modeLaporan==="kategori"?tabelKategoriHtml(r)
    :modeLaporan==="peran"?tabelPeranHtml(r)
    :modeLaporan==="kelompok"?tabelKelompokHtml(r):"";
  const blok=r.baris.map(b=>`
    <table class="blok-orang"><thead>
      <tr><th rowspan="2">NAMA</th><th rowspan="2">HARI</th><th rowspan="2">TANGGAL</th>
      <th colspan="2">JAM KERJA</th><th rowspan="2">HARIAN</th>
      <th rowspan="2">LEMBUR MASUK SORE</th><th rowspan="2">LEMBUR MASUK PAGI</th></tr>
      <tr><th>MASUK</th><th>PULANG</th></tr></thead><tbody>
      ${b.perHari.map((h,i)=>{const a=absenDi(b.pekerja.id,h.tanggal),d=parseIso(h.tanggal);
        return`<tr>${i===0?`<td class="nama" rowspan="${b.perHari.length}">${esc(b.pekerja.nama)}${labelBidang(b.pekerja)?" ("+esc(labelBidang(b.pekerja))+")":""}</td>`:""}
        <td>${HARI[d.getDay()]}</td><td>${tglSlash(h.tanggal)}</td>
        <td>${a&&a.jamMasuk?esc(a.jamMasuk):"-"}</td><td>${a&&a.jamKeluar?esc(a.jamKeluar):"-"}</td>
        <td>${fmtHari(h.pecahan||0)}</td>
        <td>${h.lemburSore?fmtHari(h.lemburSore):"-"}</td>
        <td>${h.lemburPagi?fmtHari(h.lemburPagi):"-"}</td></tr>`}).join("")}
      <tr class="total"><td colspan="3"></td><td colspan="2">TOTAL</td>
        <td>${fmtHari(b.totalHari)}</td><td>${fmtHari(b.lemburSore)}</td><td>${fmtHari(b.lemburPagi)}</td></tr>
      <tr class="total"><td colspan="3"></td><td colspan="2">GRAND TOTAL</td>
        <td colspan="3">${fmtHari(b.grandTotalHari)}</td></tr>
      <tr class="total"><td colspan="3"></td><td colspan="2">UPAH</td>
        <td>${fmtHari(b.grandTotalHari)}</td><td class="kanan">${rp(b.pekerja.upah)}</td>
        <td class="kanan">${rp(b.hak)}</td></tr>
      ${b.potongKasbon>0?`<tr class="total"><td colspan="3"></td><td colspan="4">POTONG KASBON</td>
        <td class="kanan">-${rp(b.potongKasbon)}</td></tr>
      <tr class="total"><td colspan="3"></td><td colspan="4">DITERIMA</td>
        <td class="kanan">${rp(b.bersih)}</td></tr>`:""}
    </tbody></table>`).join("");
  const ringkasan=`<table class="ringkasan"><tbody>
    ${r.baris.map(b=>`<tr><td class="nama">${esc(b.pekerja.nama.toUpperCase())}</td>
      <td class="kanan">${rp(b.hak)}</td></tr>`).join("")}
    <tr class="total"><td class="nama">TOTAL</td><td class="kanan">${rp(r.total.hak)}</td></tr>
    ${r.total.potongKasbon>0?`<tr><td class="nama">POTONG KASBON</td>
      <td class="kanan">${rp(r.total.potongKasbon)}</td></tr>
    <tr class="total"><td class="nama">SISA DIBAYAR</td>
      <td class="kanan">${rp(r.total.bersih)}</td></tr>`:""}
    </tbody></table>`;
  $("#areaCetak").innerHTML=`
    <div class="kop"><h1>${esc(kop.judul)}</h1><p>${esc(kop.sub)}</p></div>
    ${tabelMode}${blok}${ringkasan}
    <div class="ttd"><div>Mengetahui / Mandor,<div class="garis">( ............................ )</div></div>
    <div>Penerima,<div class="garis">( ............................ )</div></div></div>`;
  if(window.AndroidBridge&&window.AndroidBridge.cetakPdfData){
    const wadah=document.createElement("div");wadah.innerHTML=tabelMode;
    const tabel=[...wadah.querySelectorAll("table")].map(t=>
      [...t.querySelectorAll("tr")].map(tr=>({
        total:tr.classList.contains("total"),
        sel:[...tr.children].map(td=>({t:td.textContent.trim(),
          cs:td.colSpan||1,rs:td.rowSpan||1,
          th:td.tagName==="TH",kanan:td.classList.contains("kanan"),
          nama:td.classList.contains("nama")}))})));
    const data={judul:kop.judul,sub:kop.sub,tabel,orang:r.baris.map(b=>({
      nama:b.pekerja.nama+(labelBidang(b.pekerja)?" ("+labelBidang(b.pekerja)+")":""),
      upah:b.pekerja.upah,hak:b.hak,potong:b.potongKasbon,bersih:b.bersih,
      totalHari:b.totalHari,lemburSore:b.lemburSore,lemburPagi:b.lemburPagi,
      grand:b.grandTotalHari,
      hari:b.perHari.map(h=>{const a=absenDi(b.pekerja.id,h.tanggal);
        return{hari:HARI[parseIso(h.tanggal).getDay()],tanggal:tglSlash(h.tanggal),
          masuk:a&&a.jamMasuk?a.jamMasuk:"-",pulang:a&&a.jamKeluar?a.jamKeluar:"-",
          harian:h.pecahan||0,sore:h.lemburSore||0,pagi:h.lemburPagi||0}})})),
      totalHak:r.total.hak,totalPotong:r.total.potongKasbon,totalBersih:r.total.bersih};
    window.AndroidBridge.cetakPdfData(JSON.stringify(data));return;}
  toast("Pilih 'Simpan sebagai PDF' di layar cetak");
  setTimeout(()=>window.print(),350);
}


/* Data demo: 18 orang bernama (termasuk 1 pengawas, biar filter
   Pengawas saja dan mode Per Peran langsung kelihatan isinya),
   6-11 Des 2026, ada yang tidak masuk, setengah hari, lembur sore/pagi. */
function dataDemo(){
  const orang=[
    ["Budi Santoso","Sipil",200000],["Agus Wijaya","Sipil",200000],
    ["Dedi Supriadi","Sipil",200000],["Rudi Hartono","Sipil",200000],
    ["Slamet Riyadi","Sipil",200000],["Yanto Saputra","Sipil",200000],
    ["Fajar Nugroho","Kenek Sipil",175000],["Rizki Ramadhan","Kenek Sipil",175000],
    ["Andi Pratama","Listrik",220000],["Bambang Sutrisno","Listrik",220000],
    ["Dimas Aditya","Kenek Listrik",160000],
    ["Eko Prasetyo","Plafon",400000],["Heri Gunawan","Plafon",400000],
    ["Joko Susilo","Plafon",400000],["Wahyu Hidayat","Plafon",400000],
    ["Anton Suryana","Plafon",400000],["Gilang Permana","Kenek Plafon",250000],
    ["Rahman Hakim","Pengawas Lapangan",300000,"Pengawas"]];
  // pengecualian per nama+tanggal: [pecahan, jamMasuk, jamKeluar, istirahat, lemburSore, lemburPagi]
  const khusus={
    "Budi Santoso|2026-12-09":[1,"08:00","16:00",1,1,0],
    "Agus Wijaya|2026-12-08":[0,"","",0,0,0],
    "Dedi Supriadi|2026-12-07":[0.5,"08:00","12:00",0,0,0],
    "Rudi Hartono|2026-12-11":[1,"08:00","16:00",1,0,1],
    "Slamet Riyadi|2026-12-06":[0,"","",0,0,0],
    "Rizki Ramadhan|2026-12-10":[0.5,"08:00","12:00",0,0,0],
    "Andi Pratama|2026-12-10":[1,"08:00","16:00",1,1,0],
    "Andi Pratama|2026-12-11":[1,"08:00","16:00",1,1,0],
    "Bambang Sutrisno|2026-12-09":[0,"","",0,0,0],
    "Dimas Aditya|2026-12-11":[1,"08:00","16:00",1,0,1],
    "Heri Gunawan|2026-12-07":[0,"","",0,0,0],
    "Joko Susilo|2026-12-08":[1,"08:00","16:00",1,1,0],
    "Wahyu Hidayat|2026-12-11":[0.5,"08:00","12:00",0,0,0],
    "Gilang Permana|2026-12-10":[0,"","",0,0,0]};
  const pekerja=[],absen=[];
  orang.forEach(([nama,bidang,upah,peran],i)=>{
    const id="demo"+(i+1);
    pekerja.push({id,nama,bidang,upah,peran:peran||peranDari({bidang}),aktif:true});
    for(const tgl of daftarTanggal("2026-12-06","2026-12-11")){
      const k=khusus[nama+"|"+tgl]||[1,"08:00","16:00",1,0,0];
      absen.push({id:id+"-"+tgl,pekerjaId:id,tanggal:tgl,pecahan:k[0],
        jamMasuk:k[1],jamKeluar:k[2],istirahatJam:k[3],lemburSore:k[4],lemburPagi:k[5],
        lemburJam:0,upahSnapshot:upah,catatan:""});
    }
  });
  return{pekerja,absen,kasbon:[],bayar:[],
    set:{...bawaan().set,namaUsaha:"",jamStandar:7}};
}

/* ---------- tampilan ---------- */
function terapkanTema(){
  document.body.classList.toggle("tema-gelap",S.set.tema==="gelap");
  document.body.classList.toggle("huruf-besar",S.set.huruf==="besar");
  document.body.classList.toggle("huruf-sangat-besar",S.set.huruf==="sangat-besar");
}
function keView(v){view=v;render();window.scrollTo(0,0)}
if(typeof window!=="undefined")window.keView=keView;

function vBeranda(){
  const senin=seninDari(hariIni()),r=rekapMinggu(senin);
  const aktif=S.pekerja.filter(p=>p.aktif);
  const hariIniAbsen=aktif.map(p=>absenDi(p.id,hariIni())).filter(Boolean);
  const sisa=aktif.length-hariIniAbsen.length;
  if(!aktif.length)return`<h1>AbsenKu</h1>
  <div class="kartu">
    <p class="besar"><strong>1. Nama proyek</strong></p>
    <input id="awalProyek" value="${esc(S.set.namaUsaha)}" placeholder="mis. Proyek OCBC"
      onchange="S.set.namaUsaha=this.value.trim();simpan()">
    <p class="besar"><strong>2. Jam kerja</strong></p>
    <div class="chips">${Object.entries(POLA_JAM).map(([k,v])=>
      `<button class="chip ${S.set.polaJam===k?"aktif":""}" onclick="pakaiPolaJam('${k}')">${v.label}</button>`).join("")}</div>
    <p class="label">Senin–Jumat ${jadwalHari(1).masuk.replace(":",".")}–${jadwalHari(1).pulang.replace(":",".")} = 1 hari (${fmtHari(durasiJadwal(jadwalHari(1)))} jam),
      lanjut s/d ${jamTengahLembur(jadwalHari(1)).replace(":",".")} = 1½ hari,
      s/d ${jadwalHari(1).lemburSampai.replace(":",".")} = 2 hari.<br>
      Sabtu–Minggu ${jadwalHari(6).masuk.replace(":",".")}–${jadwalHari(6).pulang.replace(":",".")} = 1 hari (${fmtHari(durasiJadwal(jadwalHari(6)))} jam),
      lanjut s/d ${jamTengahLembur(jadwalHari(6)).replace(":",".")} = 1½ hari,
      s/d ${jadwalHari(6).lemburSampai.replace(":",".")} = 2 hari.<br>
      Jam persisnya bisa diubah di Lainnya → Aturan jam kerja.</p>
    <p class="besar"><strong>3. Tambah pekerja</strong></p>
    <button class="tombol-besar" onclick="keView('pekerja')">➕ Tambah pekerja</button>
  </div>`;
  return`<h1>Beranda</h1>
  <div class="kartu">
    <div class="label">Gajian minggu ini · ${tglSingkat(r.senin)} s/d ${tglSingkat(r.akhir)}${r.sudahBayar?" · sudah dibayar":""}</div>
    <div class="total-gajian">${rp(r.total.bersih)}</div>
    <div class="label">${aktif.length} pekerja · ${sisa?sisa+" orang belum diabsen hari ini":"semua sudah diabsen hari ini"}</div>
    <details class="lipat"><summary>Rincian per peran</summary>${ringkasanPeranHtml(r)}</details>
  </div>
  <button class="tombol-besar" onclick="keView('absen')">🗓️ Absen hari ini${sisa?" — sisa "+sisa+" orang":""}</button>
  <button class="tombol-besar sekunder" onclick="keView('rekap')">🧾 Rekap & ekspor</button>`;
}

function kartuAbsenOrang(org,tanggal){
  const a=absenDi(org.id,tanggal);
  const pec=a?+a.pecahan||0:null;
  const pecTotal=a?Math.round((pec+(+a.lemburSore||0)+(+a.lemburPagi||0))*100)/100:null;
  const h=a?upahAbsen(a):null;
  const chips=PECAHAN.map(p=>`<button class="chip ${pecTotal===p?"aktif":""}"
    onclick="ketukPecahan('${org.id}','${tanggal}',${p})">${p===0?"Tidak masuk":fmtHari(p)+" hari"}</button>`).join("");
  const status=!a?["belum","⚪ Belum diabsen"]:pec===0?["tidak","❌ Tidak masuk"]:["sudah","✅ Sudah diabsen"];
  return`<div class="kartu-orang status-${status[0]}">
    <div class="kepala-orang"><div><div class="nama-orang">${esc(org.nama)}</div>
    <div class="label">${esc(peranDari(org))}${labelBidang(org)?" · "+esc(labelBidang(org)):""}</div></div>
    <span class="status-teks">${status[1]}</span></div>
    <div class="chip-baris">${chips}</div>
    ${a&&pec>0?`<div class="status-teks">${fmtHari(pecTotal)} hari — <span class="rp">${rp(h.total)}</span>${h.lemburRp?` (lembur ${rp(h.lemburRp)})`:""}</div>`:""}
    ${a?`<p class="label">Salah ketuk? Ketuk chip yang benar, langsung keganti.
      <button class="sekunder kecil" onclick="hapusAbsenHari('${a.id}')">Hapus catatan hari ini</button></p>`:""}
    <details class="lipat">
    <summary>⏰ Jam masuk–keluar (kalau mau rinci)</summary>
    <div class="baris-tombol">
      <button class="sekunder" onclick="jamSekarang('${org.id}','${tanggal}','jamMasuk')">🟢 Masuk sekarang${a&&a.jamMasuk?" ("+esc(a.jamMasuk)+")":""}</button>
      <button class="sekunder" onclick="jamSekarang('${org.id}','${tanggal}','jamKeluar')">🔴 Pulang sekarang${a&&a.jamKeluar?" ("+esc(a.jamKeluar)+")":""}</button>
    </div>
    <div class="grid">
      <label>Jam masuk<input type="time" value="${esc(a?a.jamMasuk||"":"")}"
        onchange="ubahJamOrang('${org.id}','${tanggal}','jamMasuk',this.value)"></label>
      <label>Jam keluar<input type="time" value="${esc(a?a.jamKeluar||"":"")}"
        onchange="ubahJamOrang('${org.id}','${tanggal}','jamKeluar',this.value)"></label>
    </div>
    <label>Istirahat (jam)<input type="number" inputmode="decimal" min="0" step="0.5"
      value="${a?nn(a.istirahatJam,""):""}" placeholder="mis. 1"
      onchange="ubahJamOrang('${org.id}','${tanggal}','istirahatJam',this.value)"></label>
    ${a&&a.jamMasuk&&a.jamKeluar?(()=>{const at=aturanUntukTanggal(tanggal);const h=pecahanDariJam(a.jamMasuk,a.jamKeluar,a.istirahatJam,S.set.jamStandar,at);
      return`<p class="label">Jam kerja hari ini: ${esc(at.masuk)}–${esc(at.pulang)} = 1 hari,
      lanjut s/d ${esc(at.lemburSoreSampai)} = lembur sore +${fmtHari(S.set.aturanJam.lemburSoreHari)} hari.
      Hasil: harian ${fmtHari(h.pecahan)} + sore ${fmtHari(h.lemburSore)} + pagi ${fmtHari(h.lemburPagi)}
      = <strong>${fmtHari(h.totalHari)} hari</strong>. Ketuk tombol hari / ubah lembur kalau mau manual.</p>`})():""}
    ${a?`    <div class="grid">
      <label>Lembur masuk sore (hari)
        <input type="number" inputmode="decimal" min="0" step="0.5" value="${a.lemburSore||""}"
          placeholder="0" onchange="ubahLemburHari('${a.id}','lemburSore',this.value)"></label>
      <label>Lembur masuk pagi (hari)
        <input type="number" inputmode="decimal" min="0" step="0.5" value="${a.lemburPagi||""}"
          placeholder="0" onchange="ubahLemburHari('${a.id}','lemburPagi',this.value)"></label>
    </div>
    <label>Catatan (boleh kosong)
      <input value="${esc(a.catatan||"")}" placeholder="mis. pulang cepat, kerja di lantai 2"
        onchange="ubahCatatanAbsen('${a.id}',this.value)"></label></details>`
    :`</details>`}
  </div>`;
}
function vAbsen(){
  const semuaAktif=S.pekerja.filter(p=>p.aktif);
  const aktif=semuaAktif.filter(p=>{
    const kenek=peranDari(p)==="Kenek";
    const a=absenDi(p.id,tanggalAbsen);
    if(filterAbsen==="tukang")return peranDari(p)==="Tukang";
    if(filterAbsen==="kenek")return kenek;
    if(filterAbsen==="pengawas")return peranDari(p)==="Pengawas";
    if(filterAbsen==="lainnya")return peranDari(p)==="Lainnya";
    if(filterAbsen==="tidak-masuk")return a&&a.pecahan===0;
    if(filterAbsen==="belum")return!a;
    return true;});
  const sudahAbsen=semuaAktif.filter(p=>absenDi(p.id,tanggalAbsen)).length;
  const belumAbsen=semuaAktif.length-sudahAbsen;
  const semuaMasuk=semuaAktif.length&&belumAbsen===0;
  return`<h1>Absen</h1>
  <div class="kartu">
    <p class="besar"><strong>${tglPanjang(tanggalAbsen)}</strong></p>
    ${(()=>{const at=aturanUntukTanggal(tanggalAbsen);
      const tengah=(()=>{const m=(keMenitJam(at.pulang)+((keMenitJam(at.lemburSoreSampai)-keMenitJam(at.pulang)+1440)%1440)/2)%1440;
        return String(Math.floor(m/60)).padStart(2,"0")+"."+String(m%60).padStart(2,"0")})();
      const durasi=((keMenitJam(at.pulang)-keMenitJam(at.masuk)+1440)%1440)/60-(+at.istirahat||0);
      return`<p class="label">Jam kerja hari ini: ${at.masuk.replace(":",".")}–${at.pulang.replace(":",".")} = 1 hari (${fmtHari(durasi)} jam) ·
      lanjut s/d ${tengah} = 1½ hari · s/d ${at.lemburSoreSampai.replace(":",".")} = 2 hari.
      <button class="sekunder kecil" onclick="keView('lainnya')">Atur jam</button></p>`})()}
    <div class="nav-tiga">
      <button class="sekunder" onclick="tanggalAbsen=tambahHari(tanggalAbsen,-1);render()">◀ Kemarin</button>
      <button class="sekunder" onclick="tanggalAbsen=hariIni();render()">Hari ini</button>
      <button class="sekunder" onclick="tanggalAbsen=tambahHari(tanggalAbsen,1);render()">Besok ▶</button>
    </div>
    <details class="lipat"><summary>Pilih tanggal lain</summary>
      <input type="date" value="${tanggalAbsen}" onchange="tanggalAbsen=this.value;render()"></details>
    ${semuaAktif.length?`<div class="progres-absen" role="status">
      <strong>${belumAbsen?`Sudah diabsen ${sudahAbsen} dari ${semuaAktif.length} orang — sisa ${belumAbsen} lagi`:`✅ Semua ${semuaAktif.length} orang sudah diabsen`}</strong>
      <div class="progres-jalur"><span style="width:${semuaAktif.length?Math.round(sudahAbsen/semuaAktif.length*100):0}%"></span></div></div>
    ${sudahAbsen?`<button class="sekunder tombol-besar" onclick="hapusSemuaAbsenHari()">🗑️ Hapus semua absen hari ini (${sudahAbsen} orang)</button>`:""}
    ${semuaMasuk?"":`<button class="tombol-besar" onclick="absenSemuaSatuHari()">
      ✅ Isi masuk 1 hari: yang belum saja (${belumAbsen} orang)</button>`}
    <div class="chip-baris" role="group" aria-label="Tampilkan">
      ${[["semua",`Semua (${semuaAktif.length})`],["belum",`Belum diabsen (${belumAbsen})`],
         ["tidak-masuk","Tidak masuk"],
         ...PERAN.map(pr=>[pr.toLowerCase(),`${pr} saja (${semuaAktif.filter(p=>peranDari(p)===pr).length})`])]
        .map(([v,t])=>`<button class="chip chip-filter ${filterAbsen===v?"aktif":""}" aria-pressed="${filterAbsen===v}"
          onclick="filterAbsen='${v}';render()">${filterAbsen===v?"✓ ":""}${t}</button>`).join("")}
    </div>`:""}
  </div>
  ${aktif.length?aktif.map(p=>kartuAbsenOrang(p,tanggalAbsen)).join("")
    :semuaAktif.length?`<div class="kartu"><p class="besar">${{
      pengawas:"Belum ada pengawas. Tambah di menu Pekerja, pilih chip 🦺 Pengawas dulu waktu bikin catatan baru.",
      tukang:"Belum ada tukang. Tambah di menu Pekerja, pilih chip 👷 Tukang dulu waktu bikin catatan baru.",
      kenek:"Belum ada kenek. Tambah di menu Pekerja, pilih chip 🧑‍🔧 Kenek dulu waktu bikin catatan baru.",
      lainnya:"Belum ada pekerja peran Lainnya. Tambah di menu Pekerja, pilih chip 👤 Lainnya dulu waktu bikin catatan baru.",
      belum:"✅ Semua sudah diabsen tanggal ini.",
      "tidak-masuk":"Tidak ada yang tidak masuk tanggal ini."}[filterAbsen]
      ||"Tidak ada orang di filter ini untuk tanggal tersebut."}</p>
      ${PERAN.some(pr=>pr.toLowerCase()===filterAbsen)
        ?`<button class="tombol-besar" onclick="keView('pekerja')">➕ Tambah pekerja</button>`:""}</div>`
    :`<div class="kartu"><p class="besar">Belum ada pekerja aktif.</p>
      <button class="tombol-besar" onclick="keView('pekerja')">➕ Tambah pekerja</button></div>`}`;
}
if(typeof window!=="undefined")window.ketukPecahan=(pekerjaId,tanggal,pecahan)=>{
  const org=pekerjaById(pekerjaId);if(!org)return;
  let a=absenDi(pekerjaId,tanggal);
  if(a){a.pecahan=Math.min(1,pecahan);a.lemburSore=Math.max(0,pecahan-1);a.lemburPagi=0;if(pecahan>1||pecahan===0)a.lemburJam=0;
    if(a.upahSnapshot==null)a.upahSnapshot=org.upah;}
  else{a={id:uid(),pekerjaId,tanggal,pecahan:Math.min(1,pecahan),lemburSore:Math.max(0,pecahan-1),lemburPagi:0,lemburJam:0,upahSnapshot:org.upah,catatan:""};
    S.absen.push(a);}
  simpan();render();
  toast(`${org.nama}: ${pecahan===0?"tidak masuk":fmtHari(pecahan)+" hari"} — ${rp(upahAbsen(a).total)}`);
};
if(typeof window!=="undefined")window.hapusSemuaAbsenHari=()=>{
  const n=S.absen.filter(x=>x.tanggal===tanggalAbsen).length;
  if(!n)return;
  if(!confirm("Hapus semua absen "+tglPanjang(tanggalAbsen)+" ("+n+" orang)? Hari lain tidak ikut terhapus."))return;
  S.absen=S.absen.filter(x=>x.tanggal!==tanggalAbsen);simpan();render();
  toast("Absen "+tglSingkat(tanggalAbsen)+" dihapus semua");};
if(typeof window!=="undefined")window.hapusAbsenHari=id=>{
  S.absen=S.absen.filter(x=>x.id!==id);simpan();render();toast("Catatan absen hari itu dihapus");};
if(typeof window!=="undefined")window.ubahJam=(id,field,nilai)=>{
  const a=S.absen.find(x=>x.id===id);if(!a)return;
  a[field]=field==="istirahatJam"?Math.max(0,+nilai||0):nilai;
  const org=pekerjaById(a.pekerjaId);
  if(a.jamMasuk&&a.jamKeluar){
    const h=pecahanDariJam(a.jamMasuk,a.jamKeluar,a.istirahatJam,S.set.jamStandar,aturanUntukTanggal(a.tanggal));
    if(h){a.pecahan=h.pecahan;a.lemburSore=h.lemburSore;a.lemburPagi=h.lemburPagi;a.lemburJam=0;
      simpan();render();
      toast(`${org?org.nama:""}: ${a.jamMasuk}–${a.jamKeluar} = harian ${fmtHari(h.pecahan)} + lembur sore ${fmtHari(h.lemburSore)} + pagi ${fmtHari(h.lemburPagi)} = ${fmtHari(h.totalHari)} hari — ${rp(upahAbsen(a).total)}`);
      return;}
  }
  simpan();render();
};
if(typeof window!=="undefined")window.ubahJamOrang=(pekerjaId,tanggal,field,nilai)=>{
  const org=pekerjaById(pekerjaId);if(!org)return;
  let a=absenDi(pekerjaId,tanggal);
  if(!a){a={id:uid(),pekerjaId,tanggal,pecahan:0,lemburJam:0,upahSnapshot:org.upah,catatan:""};
    S.absen.push(a);}
  window.ubahJam(a.id,field,nilai);
};
if(typeof window!=="undefined")if(typeof window!=="undefined")window.jamSekarang=(pekerjaId,tanggal,field)=>{
  const d=new Date();
  const jam=String(d.getHours()).padStart(2,"0")+":"+String(d.getMinutes()).padStart(2,"0");
  window.ubahJamOrang(pekerjaId,tanggal,field,jam);
};
if(typeof window!=="undefined")window.ubahLemburHari=(id,field,nilai)=>{const a=S.absen.find(x=>x.id===id);if(!a)return;
  a[field]=Math.max(0,+nilai||0);simpan();render()};
if(typeof window!=="undefined")window.ubahCatatanAbsen=(id,nilai)=>{const a=S.absen.find(x=>x.id===id);if(!a)return;
  a.catatan=nilai;simpan();toast("Catatan tersimpan")};
if(typeof window!=="undefined")window.absenSemuaSatuHari=()=>{
  let diisi=0;
  for(const org of S.pekerja.filter(p=>p.aktif)){
    if(absenDi(org.id,tanggalAbsen))continue; // yang sudah diabsen jangan ditimpa
    S.absen.push({id:uid(),pekerjaId:org.id,tanggal:tanggalAbsen,
      pecahan:1,lemburJam:0,upahSnapshot:org.upah,catatan:""});diisi++;
  }
  simpan();render();toast(diisi?diisi+" orang diisi masuk 1 hari":"Semua sudah diabsen, tidak ada yang diubah")};

function tabelRekapHtml(r){
  if(!r.baris.length)return`<p class="besar">Belum ada pekerja. Tambah pekerja dulu, rekapnya otomatis terisi.</p>`;
  const kepala=kolomRekap(r).map(h=>`<th>${esc(h)}</th>`).join("");
  const isi=r.baris.map((b,i)=>`<tr><td>${i+1}</td><td class="nama">${esc(b.pekerja.nama)}</td>
    <td>${esc(labelBidang(b.pekerja)||"-")}</td>
    ${b.perHari.map(h=>`<td>${h.pecahan?fmtHari(h.pecahan):"0"}</td>`).join("")}
    <td><strong>${fmtHari(b.totalHari)}</strong></td>
    <td class="kanan">${rp(b.pekerja.upah)}</td><td class="kanan">${rp(b.kotor)}</td>
    <td class="kanan">${rp(b.lemburRp)}</td><td class="kanan">${rp(b.potongKasbon)}</td>
    <td class="kanan"><strong>${rp(b.bersih)}</strong></td></tr>`).join("");
  return`<div class="tabel-geser"><table class="tabel-rekap">
    <thead><tr>${kepala}</tr></thead><tbody>${isi}
    <tr class="total"><td></td><td class="nama">TOTAL</td><td></td>
    ${r.tanggal.map((_,i)=>`<td>${fmtHari(r.baris.reduce((t,b)=>t+b.perHari[i].pecahan,0))}</td>`).join("")}
    <td>${fmtHari(r.total.totalHari)}</td><td></td>
    <td class="kanan">${rp(r.total.kotor)}</td><td class="kanan">${rp(r.total.lemburRp)}</td>
    <td class="kanan">${rp(r.total.potongKasbon)}</td><td class="kanan">${rp(r.total.bersih)}</td></tr>
    </tbody></table></div>`;
}

function tabelKelompokHtml(r){
  if(!r.baris.length)return`<p class="besar">Belum ada pekerja.</p>`;
  const isi=kelompokDari(r).map(g=>`
    ${g.baris.map(b=>`<tr><td>${esc(g.nama)}</td><td class="nama">${esc(b.pekerja.nama)}</td>
      <td>${fmtHari(b.totalHari)}</td><td>${fmtHari(b.lemburSore)}</td>
      <td>${fmtHari(b.lemburPagi)}</td><td>${fmtHari(b.grandTotalHari)}</td>
      <td class="kanan">${rp(b.pekerja.upah)}</td><td class="kanan">${rp(b.hak)}</td>
      <td class="kanan">${rp(b.potongKasbon)}</td><td class="kanan"><strong>${rp(b.bersih)}</strong></td></tr>`).join("")}
    <tr class="total"><td colspan="2">Subtotal ${esc(g.nama)} (${g.baris.length} orang)</td>
      <td>${fmtHari(g.totalHari)}</td><td>${fmtHari(g.lemburSore)}</td>
      <td>${fmtHari(g.lemburPagi)}</td><td>${fmtHari(g.grandTotalHari)}</td><td></td>
      <td class="kanan">${rp(g.hak)}</td><td class="kanan">${rp(g.potongKasbon)}</td>
      <td class="kanan">${rp(g.bersih)}</td></tr>`).join("");
  return`<div class="tabel-geser"><table class="tabel-rekap"><thead><tr>
    <th>Kelompok</th><th>Nama</th><th>Total Hari</th><th>Lembur Sore</th><th>Lembur Pagi</th>
    <th>Total Hari+Lembur</th><th>Upah / Hari</th><th>Total Upah</th><th>Potong Kasbon</th><th>Diterima</th>
    </tr></thead><tbody>${isi}
    <tr class="total"><td colspan="2">TOTAL SEMUA</td><td>${fmtHari(r.total.totalHari)}</td>
    <td>${fmtHari(r.baris.reduce((t,b)=>t+b.lemburSore,0))}</td>
    <td>${fmtHari(r.baris.reduce((t,b)=>t+b.lemburPagi,0))}</td>
    <td>${fmtHari(r.baris.reduce((t,b)=>t+b.grandTotalHari,0))}</td><td></td>
    <td class="kanan">${rp(r.total.hak)}</td><td class="kanan">${rp(r.total.potongKasbon)}</td>
    <td class="kanan">${rp(r.total.bersih)}</td></tr></tbody></table></div>`;
}


function barisDaftarRekap(b){
  const lembur=(b.lemburSore||0)+(b.lemburPagi||0);
  return`<div class="daftar-baris">
    <div class="daftar-kiri"><strong>${esc(b.pekerja.nama)}</strong>
      <span>${esc(peranDari(b.pekerja))}${labelBidang(b.pekerja)?" · "+esc(labelBidang(b.pekerja)):""} · ${fmtHari(b.grandTotalHari)} hari${lembur?" (termasuk lembur "+fmtHari(lembur)+")":""}${b.potongKasbon?" · kasbon −"+rp(b.potongKasbon):""}</span></div>
    <div class="daftar-kanan">${rp(b.bersih)}</div></div>`;
}
function daftarRekapHtml(r){
  if(!r.baris.length)return`<p class="besar">Belum ada pekerja. Tambah pekerja dulu, rekapnya otomatis terisi.</p>`;
  if(modeLaporan==="kategori"){
    return`<div class="daftar-rekap">${kategoriDari(r).map(k=>`
      <div class="daftar-baris"><div class="daftar-kiri"><strong>Total ${esc(k.nama)}</strong>
        <span>${k.tukang} tukang + ${k.kenek} kenek · ${fmtHari(k.grandTotalHari)} hari${k.potongKasbon?" · kasbon −"+rp(k.potongKasbon):""}</span></div>
        <div class="daftar-kanan">${rp(k.bersih)}</div></div>`).join("")}
      <div class="daftar-baris daftar-total"><div class="daftar-kiri"><strong>TOTAL SEMUA</strong></div>
      <div class="daftar-kanan">${rp(r.total.bersih)}</div></div></div>`;
  }
  const grup=modeLaporan==="kelompok"?kelompokDari(r)
    :modeLaporan==="peran"?peranGrupDari(r):null;
  if(grup){
    return`<div class="daftar-rekap">${grup.map(g=>`
      <div class="daftar-grup">${esc(g.nama)} <span>${g.baris.length} orang · ${rp(g.bersih)}</span></div>
      ${g.baris.map(barisDaftarRekap).join("")}`).join("")}
      <div class="daftar-baris daftar-total"><div class="daftar-kiri"><strong>TOTAL SEMUA</strong></div>
      <div class="daftar-kanan">${rp(r.total.bersih)}</div></div></div>`;
  }
  return`<div class="daftar-rekap">${r.baris.map(barisDaftarRekap).join("")}
    <div class="daftar-baris daftar-total"><div class="daftar-kiri"><strong>TOTAL SEMUA</strong></div>
    <div class="daftar-kanan">${rp(r.total.bersih)}</div></div></div>`;
}

function vRekap(){
  const bebas=jenisPeriode==="bebas";
  const r=bebas?rekapRentang(periodeDari,periodeSampai):rekapMinggu(seninRekap);
  return`<h1>Rekap Gajian</h1>
  <div class="kartu">
    <div class="chip-baris" role="group" aria-label="Pilih periode">
      <button class="chip ${!bebas?"aktif":""}" aria-pressed="${!bebas}"
        onclick="jenisPeriode='minggu';render()">${!bebas?"✓ ":""}Mingguan (Senin–Minggu)</button>
      <button class="chip ${bebas?"aktif":""}" aria-pressed="${bebas}"
        onclick="jenisPeriode='bebas';periodeDari=hariIni();periodeSampai=sabtuBerikutnya(hariIni());render()">${bebas?"✓ ":""}Periode bebas</button>
    </div>
    ${bebas?`<p class="besar"><strong>${tglSingkat(periodeDari)} s/d ${tglSingkat(periodeSampai)}</strong>
      · gajian hari ${HARI[S.set.hariGajian]}</p>
    <div class="grid">
      <label>Dari tanggal<input id="rentangDari" type="date" value="${periodeDari}"
        onchange="periodeDari=this.value;if(periodeSampai<periodeDari)periodeSampai=periodeDari;render()"></label>
      <label>Sampai tanggal<input id="rentangSampai" type="date" value="${periodeSampai}"
        onchange="periodeSampai=this.value;if(periodeSampai<periodeDari)periodeDari=periodeSampai;render()"></label>
    </div>
    <button class="sekunder tombol-besar" onclick="periodeDari=hariIni();periodeSampai=sabtuBerikutnya(hariIni());render()">📅 Hitung mulai hari ini s/d Sabtu</button>`
    :`<p class="besar"><strong>${tglSingkat(r.senin)} s/d ${tglSingkat(r.akhir)}</strong>
      · gajian hari ${HARI[S.set.hariGajian]}
      ${r.sudahBayar?`<span class="badge">✅ Sudah dibayar ${tglSingkat(r.sudahBayar.tanggalBayar)}</span>`:""}</p>
    <div class="nav-tiga">
      <button class="sekunder" onclick="seninRekap=tambahHari(seninRekap,-7);render()">◀ Lalu</button>
      <button class="sekunder" onclick="seninRekap=seninDari(hariIni());render()">Minggu ini</button>
      <button class="sekunder" onclick="seninRekap=tambahHari(seninRekap,7);render()">Depan ▶</button>
    </div>
    <details class="lipat"><summary>Pilih minggu lain</summary>
      <input type="date" value="${seninRekap}" onchange="seninRekap=seninDari(this.value);render()"></details>`}
    <div class="total-gajian"><span class="label-total">Total diterima semua pekerja</span>${rp(r.total.bersih)}</div>
    <details class="lipat"><summary>Mode laporan: ${{ringkas:"Ringkas",kelompok:"Per bidang",kategori:"Per pemborong",peran:"Per peran",lengkap:"Lengkap per hari"}[modeLaporan]}</summary>
    <div class="chip-baris">
      ${[["ringkas","Ringkas (semua orang)"],["peran","🦺 Per peran (tukang/kenek/pengawas)"],["kelompok","Per bidang persis (kenek pisah)"],["kategori","Per pemborong (sipil/listrik/dll)"],["lengkap","Lengkap per hari"]]
        .map(([v,t])=>`<button class="chip chip-mode ${modeLaporan===v?"aktif":""}" aria-pressed="${modeLaporan===v}"
          onclick="modeLaporan='${v}';render()">${modeLaporan===v?"✓ ":""}${t}</button>`).join("")}
    </div>
    <p class="label">${{ringkas:"Satu daftar semua orang: hari kerja, potong kasbon, diterima. Rincian tabel lengkapnya ada di ekspor Excel/PDF.",
      kelompok:"Dipisah per bidang persis seperti yang diketik (mis. Sipil sendiri, Kenek Sipil sendiri), ada subtotal masing-masing. Beda dengan Per peran yang memisah tukang/kenek/pengawas.",
      kategori:"Total per bidang pemborong, tukang+kenek digabung — ini yang dibayar ke pemborong.",
      peran:"Dihitung per peran: tukang doang, kenek doang, pengawas doang, masing-masing ada subtotalnya.",
      lengkap:"Ekspor Excel/PDF berisi blok per orang per hari (jam masuk/pulang, harian, lembur sore/pagi). Di layar ditampilkan ringkasannya."}[modeLaporan]}</p>
    </details>
    ${daftarRekapHtml(r)}
    <p class="label"><strong>Ekspor untuk siapa?</strong> Pilih bidang/peran buat report mandor masing-masing, lalu ekspor Excel/PDF.</p>
    <div class="chip-baris" role="group" aria-label="Pilih ekspor untuk siapa">
      <button class="chip chip-mode ${pilihanEkspor==="semua"?"aktif":""}" aria-pressed="${pilihanEkspor==="semua"}"
        onclick="pilihanEkspor='semua';render()">${pilihanEkspor==="semua"?"✓ ":""}Semua pekerja</button>
      ${kategoriDari(r).map(k=>`<button class="chip chip-mode ${pilihanEkspor==="bidang:"+k.nama?"aktif":""}" aria-pressed="${pilihanEkspor==="bidang:"+k.nama}"
        onclick="pilihanEkspor='bidang:${esc(k.nama)}';render()">${pilihanEkspor==="bidang:"+k.nama?"✓ ":""}${esc(k.nama)} (${k.baris.length} orang)</button>`).join("")}
      ${PERAN.filter(pr=>r.baris.some(b=>peranDari(b.pekerja)===pr)).map(pr=>`<button class="chip chip-mode ${pilihanEkspor==="peran:"+pr?"aktif":""}" aria-pressed="${pilihanEkspor==="peran:"+pr}"
        onclick="pilihanEkspor='peran:${pr}';render()">${pilihanEkspor==="peran:"+pr?"✓ ":""}${pr} saja</button>`).join("")}
    </div>
    <div class="ekspor-baris">
      <button onclick="${bebas?"eksporExcelRentang()":`eksporExcel('${r.senin}')`}">📗 Ekspor Excel (.xlsx)</button>
      <button class="sekunder" onclick="${bebas?"eksporPdfRentang()":`eksporPdf('${r.senin}')`}">📕 Ekspor PDF (siap cetak/kirim)</button>
    </div>
    ${bebas?`<p class="label">Tandai sudah dibayar hanya untuk periode mingguan. Periode bebas untuk hitung dan ekspor saja.</p>`
    :`<details class="lipat"><summary>📅 Ekspor rentang tanggal bebas</summary>
      <div class="grid">
        <label>Dari tanggal<input id="rentangDari" type="date" value="${r.senin}"></label>
        <label>Sampai tanggal<input id="rentangSampai" type="date" value="${r.akhir}"></label>
      </div>
      <div class="ekspor-baris">
        <button onclick="eksporExcelRentang()">📗 Excel rentang ini</button>
        <button class="sekunder" onclick="eksporPdfRentang()">📕 PDF rentang ini</button>
      </div>
    </details>`}
    ${bebas?"":(r.sudahBayar
      ?`<button class="sekunder tombol-besar" onclick="if(confirm('Batalkan tanda sudah dibayar minggu ini? Potongan kasbon dikembalikan.')){batalkanBayar('${r.senin}');render();toast('Tanda dibayar dibatalkan')}">↩️ Batalkan tanda sudah dibayar</button>`
      :`<button class="tombol-besar" onclick="if(confirm('Tandai gajian minggu ini SUDAH DIBAYAR sebesar ${rp(r.total.bersih)}? Kasbon yang terpotong akan berkurang permanen.')){tandaiDibayar('${r.senin}');render();toast('Gajian minggu ini ditandai sudah dibayar')}">💵 Tandai sudah dibayar</button>`)}
  </div>
  ${vKasbon()}`;
}
function vKasbon(){
  const daftar=[...S.kasbon].sort((a,b)=>a.tanggal<b.tanggal?1:-1);
  const aktif=S.pekerja;
  const sisaKasbon=daftar.reduce((t,k)=>t+(k.sisa||0),0);
  return`<div class="kartu"><details class="lipat"><summary><strong>Kasbon</strong>${sisaKasbon?" — sisa "+rp(sisaKasbon):""}</summary>
  ${aktif.length?`<details class="lipat"><summary>➕ Catat kasbon baru</summary><label>Pekerja
    <select id="kbPekerja">${aktif.map(p=>`<option value="${p.id}">${esc(p.nama)}${labelBidang(p)?" — "+esc(labelBidang(p)):""}</option>`).join("")}</select></label>
  <label>Jumlah kasbon (Rp)<input id="kbJumlah" type="text" inputmode="numeric" placeholder="mis. 200.000" oninput="formatNominal(this)"></label>
  <label>Tanggal<input id="kbTanggal" type="date" value="${hariIni()}"></label>
  <label>Cara potong dari gajian
    <select id="kbCara" onchange="document.getElementById('kbCicilanWrap').style.display=this.value==='cicil'?'block':'none';document.getElementById('kbMulaiWrap').style.display=this.value==='tunda'?'block':'none'">
      <option value="penuh">Potong penuh di gajian berikutnya</option>
      <option value="cicil">Dicicil tiap gajian</option>
      <option value="tunda">Tunda dulu, mulai potong tanggal tertentu</option>
    </select></label>
  <div id="kbCicilanWrap" style="display:none">
    <label>Dipotong berapa tiap gajian (Rp)<input id="kbCicilan" type="text" inputmode="numeric" placeholder="mis. 200.000" oninput="formatNominal(this)"></label>
  </div>
  <div id="kbMulaiWrap" style="display:none">
    <label>Mulai dipotong tanggal<input id="kbMulai" type="date" value="${tambahHari(hariIni(),7)}"></label>
  </div>
  <label>Catatan (boleh kosong)<input id="kbCatatan" placeholder="mis. buat berobat"></label>
  <button class="tombol-besar" onclick="tambahKasbon()">➕ Catat kasbon</button></details>`
  :`<p class="besar">Tambah pekerja dulu sebelum mencatat kasbon.</p>`}
  ${daftar.length?daftar.map(k=>{const org=pekerjaById(k.pekerjaId);
    return`<div class="riwayat-kartu"><div><strong>${esc(org?org.nama:"(pekerja dihapus)")}</strong>
      <div class="label">${tglSingkat(k.tanggal)}${k.cicilan>0?" · cicilan "+rp(k.cicilan)+"/gajian":""}${k.mulaiPotong?" · mulai potong "+tglSingkat(k.mulaiPotong):""}${k.catatan?" · "+esc(k.catatan):""}</div></div>
      <div class="riwayat-angka">${rp(k.jumlah)}<div class="label">sisa ${rp(k.sisa)}</div></div>
      <button class="sekunder kecil" onclick="if(confirm('Hapus kasbon ini?')){S.kasbon=S.kasbon.filter(x=>x.id!=='${k.id}');simpan();render()}">Hapus</button></div>`}).join("")
  :`<p class="label">Belum ada kasbon tercatat. Kasbon dipotong otomatis dari gajian orang itu.</p>`}
  </details></div>`;
}
if(typeof window!=="undefined")window.tambahKasbon=()=>{
  const pekerjaId=$("#kbPekerja").value,jumlah=angkaDariNominal($("#kbJumlah").value);
  if(!pekerjaId||jumlah<=0){toast("Isi pekerja dan jumlah kasbon dulu");return}
  const cara=$("#kbCara").value;
  const cicilan=cara==="cicil"?angkaDariNominal($("#kbCicilan").value):0;
  if(cara==="cicil"&&cicilan<=0){toast("Isi jumlah cicilan tiap gajian dulu");return}
  const mulaiPotong=cara==="tunda"?($("#kbMulai").value||tambahHari(hariIni(),7)):"";
  S.kasbon.push({id:uid(),pekerjaId,tanggal:$("#kbTanggal").value||hariIni(),
    jumlah,sisa:jumlah,catatan:$("#kbCatatan").value.trim(),cicilan,mulaiPotong});
  simpan();render();
  toast(cara==="cicil"?`Kasbon tercatat, dicicil ${rp(cicilan)} tiap gajian`
    :cara==="tunda"?`Kasbon tercatat, mulai dipotong ${tglSingkat(mulaiPotong)}`
    :"Kasbon tercatat, dipotong penuh di gajian berikutnya");
};

function formPekerja(org){
  const edit=!!org;
  return`<div class="kartu"><h2>${edit?"Ubah pekerja":"Tambah pekerja"}</h2>
  <label>Peran pekerja ini apa? (ketuk salah satu, yang ada tanda ✓ yang terpilih)</label>
  <div class="chip-baris" role="group" aria-label="Pilih peran">
    ${PERAN.map(pr=>{const terpilih=(org?peranDari(org):"Tukang")===pr;
      return`<button type="button" class="chip chip-peran ${terpilih?"aktif":""}" aria-pressed="${terpilih}"
      onclick="pilihPeran(this,'${pr}')"
      data-peran="${pr}"><span class="tanda-peran">${terpilih?"✓ ":""}</span>${IKON_PERAN[pr]} ${pr}</button>`}).join("")}
  </div>
  <p class="label" id="pkPeranPetunjuk">Terpilih: <strong>${esc(org?peranDari(org):"Tukang")}</strong></p>
  <input type="hidden" id="pkPeran" value="${org?peranDari(org):"Tukang"}">
  <label>Nama pekerja<input id="pkNama" value="${esc(org?org.nama:"")}" placeholder="Ketik nama orangnya"></label>
  <label>Bidang / jabatan (ketik sendiri, boleh kosong)
    <input id="pkBidang" value="${esc(org?org.bidang:"")}" placeholder="Ketik bidang/jabatannya sendiri"></label>
  <label>Upah per hari masuk (Rp)<input id="pkUpah" type="text" inputmode="numeric"
    value="${org?nominalTitik(org.upah):""}" placeholder="mis. 200.000" oninput="formatNominal(this);bantuanUpah(this)"></label>
  <p class="label" id="pkUpahBantuan">${org&&org.upah?"= "+rp(org.upah)+" / hari masuk":"Ketik angkanya, nanti terbaca di sini biar tidak salah nol."}</p>
  <p class="label">Pengawas gajian bulanan? Isi upah hariannya: gaji sebulan ÷ hari kerja sebulan.</p>
  <button class="tombol-besar" id="pkSimpan" data-awal="${edit?"ubah":"tambah"}"
    onclick="simpanPekerja(${edit?`'${org.id}'`:"null"})">
    ${edit?"💾 Simpan perubahan":"➕ Tambah sebagai"} ${esc(org?peranDari(org):"Tukang")}</button>
  ${edit?`<button class="sekunder tombol-besar" onclick="editPekerjaId=null;render()">Batal ubah</button>`:""}
  </div>`;
}
if(typeof window!=="undefined")window.pilihPeran=(el,pr)=>{
  document.querySelectorAll(".chip-peran").forEach(c=>{
    c.classList.remove("aktif");c.setAttribute("aria-pressed","false");
    const t=c.querySelector(".tanda-peran");if(t)t.textContent="";});
  el.classList.add("aktif");el.setAttribute("aria-pressed","true");
  const tanda=el.querySelector(".tanda-peran");if(tanda)tanda.textContent="✓ ";
  document.getElementById("pkPeran").value=pr;
  const petunjuk=document.getElementById("pkPeranPetunjuk");
  if(petunjuk)petunjuk.innerHTML=`Terpilih: <strong>${pr}</strong>. `+
    "";
  const tombol=document.getElementById("pkSimpan");
  if(tombol)tombol.textContent=(tombol.dataset.awal==="ubah"
    ?"💾 Simpan perubahan ":"➕ Tambah sebagai ")+pr;
};
if(typeof window!=="undefined")window.formatNominal=el=>{
  el.value=nominalTitik(el.value);
};
if(typeof window!=="undefined")window.bantuanUpah=el=>{
  const b=document.getElementById("pkUpahBantuan");if(!b)return;
  const n=angkaDariNominal(el.value);
  b.textContent=n>0?"= "+rp(n)+" / hari masuk"
    :"Ketik angkanya, nanti terbaca di sini biar tidak salah nol.";
};
if(typeof window!=="undefined")window.simpanPekerja=id=>{
  const nama=$("#pkNama").value.trim(),bidang=$("#pkBidang").value.trim(),
    upah=angkaDariNominal($("#pkUpah").value),peran=$("#pkPeran").value||"Tukang";
  if(!nama){toast("Nama pekerja wajib diisi");return}
  if(upah<=0){toast("Upah per hari wajib diisi");return}
  if(id){const org=pekerjaById(id);Object.assign(org,{nama,bidang,upah,peran});editPekerjaId=null;
    toast(`Tersimpan: ${nama} (${peran}${bidang?", "+bidang:""}), upah ${rp(upah)}/hari (absen lama tetap pakai upah saat itu)`);}
  let idBaru=null;
  if(!id){idBaru=uid();S.pekerja.push({id:idBaru,nama,bidang,upah,peran,aktif:true});
    toast(`Tersimpan: ${nama} (${peran}${bidang?", "+bidang:""}), upah ${rp(upah)}/hari`);}
  simpan();render();
  if(idBaru&&typeof document.getElementById==="function"){
    const kartu=document.getElementById("pekerja-"+idBaru);
    if(kartu&&kartu.scrollIntoView)kartu.scrollIntoView({block:"center"});}
};
function vPekerja(){
  const sedangEdit=editPekerjaId?pekerjaById(editPekerjaId):null;
  const senin=seninDari(hariIni()),r=rekapMinggu(senin);
  return`<h1>Pekerja</h1>
  ${sedangEdit||!S.pekerja.length?formPekerja(sedangEdit)
    :`<details class="lipat kartu"><summary>➕ Tambah pekerja baru</summary>${formPekerja(null)}</details>`}
  ${S.pekerja.length?S.pekerja.map(org=>{
    const b=r.baris.find(x=>x.pekerja.id===org.id);
    const sisa=kasbonSisa(org.id).reduce((t,k)=>t+k.sisa,0);
    return`<div class="kartu-orang" id="pekerja-${org.id}">
      <div class="nama-orang">${esc(org.nama)} ${org.aktif?"":'<span class="badge">istirahat</span>'}</div>
      <div class="label">${esc(peranDari(org))}${labelBidang(org)?" · "+esc(labelBidang(org)):""} · upah <span class="rp">${rp(org.upah)}</span>/hari · minggu ini ${b?fmtHari(b.totalHari)+" hari · "+rp(b.bersih):"0 hari"}${sisa?" · sisa kasbon "+rp(sisa):""}</div>
      <div class="baris-tombol">
        <button class="sekunder" onclick="editPekerjaId='${org.id}';render();window.scrollTo(0,0)">✏️ Ubah</button>
      </div>
      <details class="lipat"><summary>Lainnya</summary><div class="baris-tombol">
        <button class="sekunder" onclick="pekerjaById('${org.id}').aktif=${org.aktif?"false":"true"};simpan();render()">
          ${org.aktif?"⏸️ Istirahatkan":"▶️ Aktifkan lagi"}</button>
        <button class="bahaya" onclick="hapusPekerja('${org.id}')">🗑️ Hapus</button>
      </div></details></div>`}).join("")
  :""}`;
}
if(typeof window!=="undefined")window.hapusPekerja=id=>{
  const org=pekerjaById(id);if(!org)return;
  if(!confirm(`Hapus ${org.nama} permanen? Absen dan kasbonnya ikut terhapus. Kalau cuma berhenti sementara, pakai tombol Istirahatkan.`))return;
  S.pekerja=S.pekerja.filter(p=>p.id!==id);
  S.absen=S.absen.filter(a=>a.pekerjaId!==id);
  S.kasbon=S.kasbon.filter(k=>k.pekerjaId!==id);
  simpan();render();toast(org.nama+" dihapus");
};

function vLainnya(){
  return`<h1>Lainnya</h1>
  <div class="kartu"><h2>Pengaturan</h2>
    <label>Nama usaha / proyek (tampil di kop Excel & PDF, boleh kosong)
      <input id="setUsaha" value="${esc(S.set.namaUsaha)}" placeholder="mis. Proyek Rumah Pak Budi"></label>
    <label>Hari gajian
      <select id="setGajian">${HARI.map((h,i)=>`<option value="${i}" ${S.set.hariGajian===i?"selected":""}>${h}</option>`).join("")}</select></label>
    <details class="lipat"><summary>Aturan jam kerja</summary>
    <p class="label">Pola jam kerja</p>
    <div class="chips">${Object.entries(POLA_JAM).map(([k,v])=>
      `<button class="chip ${S.set.polaJam===k?"aktif":""}" onclick="pakaiPolaJam('${k}')">${v.label}</button>`).join("")}</div>
    ${[1,2,3,4,5,6,0].map(d=>`<div class="grid">
      <label>${HARI[d]} masuk<input id="jadwalMasuk${d}" type="time" value="${jadwalHari(d).masuk}"></label>
      <label>${HARI[d]} pulang<input id="jadwalPulang${d}" type="time" value="${jadwalHari(d).pulang}"></label></div>`).join("")}
    <p class="label">Pulang lewat tengah malam boleh, mis. masuk 16.00 pulang 01.00.
    Sesudah ubah jam per hari, ketuk Simpan pengaturan di bawah.</p>
    <label>Jam kerja standar 1 hari (buat hitung jam masuk–keluar)
      <input id="setJamStandar" type="number" inputmode="decimal" min="1" step="0.5"
        value="${S.set.jamStandar||8}"></label>
    <div class="grid">
      <label>Jam masuk standar<input id="aturMasuk" type="time" value="${esc(S.set.aturanJam.masuk)}"></label>
      <label>Jam pulang standar (= 1 hari)<input id="aturPulang" type="time" value="${esc(S.set.aturanJam.pulang)}"></label>
    </div>
    <label>Istirahat bawaan (jam)<input id="aturIstirahat" type="number" inputmode="decimal" min="0" step="0.5" value="${S.set.aturanJam.istirahat}"></label>
    <div class="grid">
      <label>Lembur sore sampai jam<input id="aturSoreSampai" type="time" value="${esc(S.set.aturanJam.lemburSoreSampai)}"></label>
      <label>Lembur sore penuh = berapa hari<input id="aturSoreHari" type="number" inputmode="decimal" min="0" step="0.5" value="${S.set.aturanJam.lemburSoreHari}"></label>
    </div>
    <div class="grid">
      <label>Lembur pagi dari jam<input id="aturPagiDari" type="time" value="${esc(S.set.aturanJam.lemburPagiDari)}"></label>
      <label>Lembur pagi penuh = berapa hari<input id="aturPagiHari" type="number" inputmode="decimal" min="0" step="0.5" value="${S.set.aturanJam.lemburPagiHari}"></label>
    </div>
    <p class="label">Contoh bawaan: 08.00–16.00 = 1 hari. Lanjut sampai 20.00 = lembur ½ hari, total 1½ hari. Lanjut sampai 22.00 = lembur 1 hari, total 2 hari.
    Pulang 19.00 = lembur sore 0,5, total 1,5 hari.</p></details>
    <details class="lipat"><summary>Tampilan</summary>
    <label>Tema
      <select id="setTema">
        <option value="terang" ${S.set.tema==="terang"?"selected":""}>Terang</option>
        <option value="gelap" ${S.set.tema==="gelap"?"selected":""}>Gelap</option></select></label>
    <label>Ukuran huruf
      <select id="setHuruf">
        <option value="normal" ${S.set.huruf==="normal"?"selected":""}>Normal</option>
        <option value="besar" ${S.set.huruf==="besar"?"selected":""}>Besar</option>
        <option value="sangat-besar" ${S.set.huruf==="sangat-besar"?"selected":""}>Sangat besar</option></select></label></details>
    <button class="tombol-besar" onclick="simpanPengaturan()">💾 Simpan pengaturan</button>
  </div>
  <div class="kartu"><h2>Cadangan data</h2>
    <p class="besar">Data tersimpan otomatis di HP ini, bisa offline. Unduh cadangan berkala, terutama sebelum ganti HP.</p>
    <p class="label" id="statusSimpan">Memeriksa status penyimpanan…</p>
    <div class="baris-tombol">
      <button class="sekunder" onclick="unduhCadangan()">⬇️ Unduh cadangan</button>
      <button class="sekunder" onclick="document.getElementById('fileCadangan').click()">⬆️ Pulihkan cadangan</button>
    </div>
    <input id="fileCadangan" type="file" accept="application/json" hidden onchange="pulihkanCadangan(this)">
    <p class="besar"><strong>Import dari Excel / CSV</strong></p>
    <p class="label">Pilih file .xlsx atau .csv berisi daftar pekerja/absen.
    Aplikasi mencocokkan kolomnya sendiri (nama, peran, bidang, upah, hari),
    lalu tampil pratinjau buat lu cek sebelum dimasukkan.</p>
    <div class="baris-tombol">
      <button class="sekunder" onclick="unduhTemplate()">📄 Template kosong</button>
      <button class="sekunder" onclick="document.getElementById('fileImpor').click()">📥 Import Excel / CSV</button>
    </div>
    <input id="fileImpor" type="file" accept=".xlsx,.xls,.csv,text/csv" hidden onchange="imporFile(this)">
    <div id="pratinjauImpor"></div>
  </div>
  <div class="kartu"><h2>Proyek baru</h2>
    <p class="besar">Hapus semua data, mulai dari kosong. Cadangan lama terunduh otomatis dulu. Nama proyek dan jam kerja diatur ulang dari awal, tema tetap.</p>
    <button class="bahaya tombol-besar" onclick="mulaiProyekBaru()">🗑️ Hapus semuanya — mulai proyek baru</button>
  </div>
  <div class="kartu"><details class="lipat"><summary><strong>Bantuan — cara pakai</strong></summary>
    <p class="besar"><strong>1. Atur proyek dulu</strong> di Beranda waktu masih kosong:
    isi nama proyek, pilih jam kerja (masuk pagi, masuk sore–dini hari, atau
    Senin–Jumat sore dan Sabtu–Minggu pagi). 1 hari = 8 jam kerja normal,
    lanjut lembur jadi 1½ hari, lanjut lagi jadi 2 hari. Tiap proyek boleh beda
    jam, ubah per hari di Lainnya → Aturan jam kerja.</p>
    <p class="besar"><strong>2. Tambah pekerja</strong> di menu Pekerja. Pilih dulu perannya:
    tukang, kenek, pengawas, atau lainnya. Bidang ketik sendiri, isi upah per hari.</p>
    <p class="besar"><strong>3. Absen tiap hari</strong> di menu Absen. Ketuk pecahan harinya
    (lembur setengah hari langsung ketuk 1,5 hari, tidak usah isi jam).
    Salah ketuk tinggal ketuk chip yang benar; salah satu hari bisa dihapus
    semua absen hari itu saja, hari lain aman. Pilihan harinya tidak masuk,
    0,5, 1, 1,5, 2 hari, atau ketuk Masuk sekarang / Pulang sekarang —
    jamnya kehitung sendiri, termasuk lembur sore dan pagi.</p>
    <p class="besar"><strong>4. Kasbon</strong> dicatat di menu Rekap. Dipotong otomatis
    dari gajian orang itu saja, tidak menyebar ke orang lain.</p>
    <p class="besar"><strong>5. Rekap & ekspor</strong> di menu Rekap. Gajian mingguan
    kehitung otomatis. Bisa dihitung per peran (tukang doang, pengawas doang),
    per pemborong, atau lengkap per hari. Ekspor Excel atau PDF buat dikirim.</p>
    <p class="besar"><strong>6. Sesudah dibayar</strong>, ketuk "Tandai sudah dibayar"
    supaya potongan kasbon permanen.</p>
    <p class="besar"><strong>Ganti proyek?</strong> Pakai "Hapus semuanya — mulai proyek
    baru" di atas. Cadangan data lama terunduh otomatis dulu.</p>
    <p class="besar"><strong>Data aman:</strong> tersimpan otomatis di HP ini, bisa offline.
    Unduh cadangan berkala, terutama sebelum ganti HP.</p>
  </details></div>`;
}
if(typeof window!=="undefined")window.pakaiPolaJam=pola=>{
  if(!POLA_JAM[pola])return;
  S.set.polaJam=pola;S.set.jadwalJam={};S.set.jamStandar=8;S.set.aturanJam.istirahat=0;
  for(let d=0;d<7;d++)S.set.jadwalJam[d]=POLA_JAM[pola].hari(d);
  simpan();render();toast("Jam kerja: "+POLA_JAM[pola].label);};
if(typeof window!=="undefined")window.simpanPengaturan=()=>{
  S.set.namaUsaha=$("#setUsaha").value.trim();
  S.set.hariGajian=+$("#setGajian").value;
  S.set.tema=$("#setTema").value;S.set.huruf=$("#setHuruf").value;
  S.set.jamStandar=Math.max(1,+$("#setJamStandar").value||8);
  S.set.aturanJam={masuk:$("#aturMasuk").value||"08:00",pulang:$("#aturPulang").value||"16:00",
    istirahat:Math.max(0,+$("#aturIstirahat").value||0),
    lemburSoreSampai:$("#aturSoreSampai").value||"22:00",
    lemburSoreHari:Math.max(0,+$("#aturSoreHari").value||0),
    lemburPagiDari:$("#aturPagiDari").value||"02:00",
    lemburPagiHari:Math.max(0,+$("#aturPagiHari").value||0)};
  const jadwalLama={};for(let d=0;d<7;d++)jadwalLama[d]=jadwalHari(d);
  S.set.jadwalJam={};for(let d=0;d<7;d++){
    const m=$("#jadwalMasuk"+d),pl=$("#jadwalPulang"+d);
    if(m&&pl)S.set.jadwalJam[d]={masuk:m.value||"08:00",pulang:pl.value||"16:00",
      lemburSampai:jadwalLama[d].lemburSampai};}
  simpan();terapkanTema();render();toast("Pengaturan tersimpan");
};
if(typeof window!=="undefined")if(typeof window!=="undefined")window.isiDemo=()=>{
  if(S.pekerja.length&&!confirm("Isi data demo 18 orang? Data yang sekarang akan diganti."))return;
  S=dataDemo();simpan();seninRekap=seninDari("2026-12-07");tanggalAbsen="2026-12-11";
  render();toast("Data demo terisi: 18 orang (termasuk 1 pengawas), 6-11 Des 2026");
};
if(typeof window!=="undefined")window.mulaiProyekBaru=()=>{
  if(!S.pekerja.length&&!S.absen.length){toast("Sudah kosong, siap proyek baru");return}
  if(!confirm("Hapus SEMUA data ("+S.pekerja.length+" pekerja, "+S.absen.length+
    " catatan absen, kasbon, tanda bayar) dan mulai proyek baru dari kosong?\n\n"+
    "Cadangan data lama akan diunduh otomatis dulu."))return;
  if(!confirm("Yakin? Sesudah ini aplikasi kosong seperti baru. Data lama hanya ada di file cadangan yang terunduh."))return;
  unduh("cadangan-absenku-sebelum-proyek-baru-"+hariIni()+".json",
    new Blob([JSON.stringify(S,null,2)],{type:"application/json"}));
  const setLama=S.set;
  S=bawaan();S.set={...setLama,namaUsaha:"",polaJam:"pagi",jadwalJam:null,
    jamStandar:8,aturanJam:bawaan().set.aturanJam};
  simpan();seninRekap=seninDari(hariIni());tanggalAbsen=hariIni();view="beranda";
  render();toast("Proyek baru dimulai — aplikasi kosong, cadangan lama terunduh");
};
if(typeof window!=="undefined")window.unduhCadangan=()=>unduh("cadangan-absenku-"+hariIni()+".json",
  new Blob([JSON.stringify(S,null,2)],{type:"application/json"}));
if(typeof window!=="undefined")window.pulihkanCadangan=async input=>{
  const f=input.files[0];if(!f)return;
  try{const s=JSON.parse(await f.text());
    if(!Array.isArray(s.pekerja)||!Array.isArray(s.absen))throw new Error("bentuk salah");
    if(!confirm("Pulihkan cadangan ini? Data yang sekarang akan diganti."))return;
    S={pekerja:s.pekerja,absen:s.absen,kasbon:s.kasbon||[],bayar:s.bayar||[],
      set:{...bawaan().set,...(s.set||{})}};
    simpan();terapkanTema();render();toast("Cadangan dipulihkan");
  }catch(e){toast("File cadangan tidak terbaca")}
};

async function cekStatusSimpan(){
  const el=document.querySelector("#statusSimpan");if(!el)return;
  let permanen="tidak diketahui";
  try{if(navigator.storage&&navigator.storage.persisted)
    permanen=await navigator.storage.persisted()?"permanen (dilindungi browser)":"biasa";}catch(e){}
  el.textContent=`Status penyimpanan: ${permanen} · ${S.pekerja.length} pekerja · ${S.absen.length} catatan absen tersimpan di HP ini.`;
}
function render(){
  terapkanTema();
  document.querySelectorAll(".tabbar button").forEach(b=>{
    const aktif=b.dataset.view===view;
    b.classList.toggle("aktif",aktif);
    if(aktif)b.setAttribute("aria-current","page");
    else b.removeAttribute("aria-current");});
  $("#app").innerHTML={beranda:vBeranda,absen:vAbsen,rekap:vRekap,
    pekerja:vPekerja,lainnya:vLainnya}[view]();
  cekStatusSimpan();
}
/* fungsi global untuk onclick di HTML */
if(typeof window!=="undefined"){
Object.assign(window,{eksporExcel,eksporPdf,eksporExcelRentang,eksporPdfRentang,tandaiDibayar,batalkanBayar,
  seninDari,hariIni,tambahHari,pekerjaById,simpan});
if(typeof window!=="undefined")window.tanggalAbsenSet=v=>{tanggalAbsen=v};
/* tanggalAbsen & seninRekap dipakai onclick inline sebagai variabel global */
Object.defineProperty(window,"tanggalAbsen",{get:()=>tanggalAbsen,set:v=>{tanggalAbsen=v}});
Object.defineProperty(window,"jenisPeriode",{get:()=>jenisPeriode,set:v=>{jenisPeriode=v}});
Object.defineProperty(window,"periodeDari",{get:()=>periodeDari,set:v=>{periodeDari=v}});
Object.defineProperty(window,"periodeSampai",{get:()=>periodeSampai,set:v=>{periodeSampai=v}});
Object.defineProperty(window,"sabtuBerikutnya",{value:sabtuBerikutnya});
Object.defineProperty(window,"seninRekap",{get:()=>seninRekap,set:v=>{seninRekap=v}});
Object.defineProperty(window,"editPekerjaId",{get:()=>editPekerjaId,set:v=>{editPekerjaId=v}});
Object.defineProperty(window,"modeLaporan",{get:()=>modeLaporan,set:v=>{modeLaporan=v}});
Object.defineProperty(window,"filterAbsen",{get:()=>filterAbsen,set:v=>{filterAbsen=v}});
Object.defineProperty(window,"S",{get:()=>S,set:v=>{S=v}});
}


/* Import Excel/CSV dengan pencocokan kolom otomatis ("AI" di dalam aplikasi):
   baca .xlsx (zip+XML) / .csv, tebak kolom nama/peran/bidang/upah/hari dari
   judul kolomnya, pratinjau dulu, baru dimasukkan sesudah user setuju. */
let imporSiap=null;
async function bacaZip(buf){
  const dv=new DataView(buf),u8=new Uint8Array(buf);let eocd=-1;
  for(let i=u8.length-22;i>=0;i--){if(dv.getUint32(i,true)===0x06054b50){eocd=i;break}}
  if(eocd<0)throw new Error("bukan file xlsx");
  let off=dv.getUint32(eocd+16,true);const files={};
  while(dv.getUint32(off,true)===0x02014b50){
    const method=dv.getUint16(off+10,true),csize=dv.getUint32(off+20,true);
    const nlen=dv.getUint16(off+28,true),elen=dv.getUint16(off+30,true),clen=dv.getUint16(off+32,true);
    const lho=dv.getUint32(off+42,true);
    const nama=new TextDecoder().decode(u8.subarray(off+46,off+46+nlen));
    const lnlen=dv.getUint16(lho+26,true),lelen=dv.getUint16(lho+28,true);
    const start=lho+30+lnlen+lelen;
    const comp=u8.subarray(start,start+csize);
    if(method===0)files[nama]=comp;
    else{const ds=new DecompressionStream("deflate-raw");
      files[nama]=new Uint8Array(await new Response(new Blob([comp]).stream().pipeThrough(ds)).arrayBuffer());}
    off+=46+nlen+elen+clen;}
  return files;}
function parseXlsx(files){
  const dec=new TextDecoder();
  const lepasEntitas=x=>String(x).replace(/&lt;/g,"<").replace(/&gt;/g,">")
    .replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&amp;/g,"&");
  let shared=[];
  if(files["xl/sharedStrings.xml"]){
    const xml=dec.decode(files["xl/sharedStrings.xml"]);
    shared=semuaCocok(xml,/<si>([\s\S]*?)<\/si>/g).map(m=>
      semuaCocok(m[1],/<t[^>]*>([^<]*)<\/t>/g).map(x=>lepasEntitas(x[1])).join(""));}
  const sheetNama=Object.keys(files).find(n=>/^xl\/worksheets\/sheet\d+\.xml$/.test(n));
  const xml=dec.decode(files[sheetNama]);const baris=[];
  for(const rm of semuaCocok(xml,/<row[^>]*>([\s\S]*?)<\/row>/g)){
    const sel=[];
    for(const cm of semuaCocok(rm[1],/<c r="([A-Z]+)\d+"([^>]*)>([\s\S]*?)<\/c>/g)){
      let col=0;for(const ch of cm[1])col=col*26+(ch.charCodeAt(0)-64);col--;
      const v=/<v>([^<]*)<\/v>/.exec(cm[3]);
      const inline=/<t[^>]*>([^<]*)<\/t>/.exec(cm[3]);
      sel[col]=/t="s"/.test(cm[2])&&v?shared[+v[1]]||"":inline?lepasEntitas(inline[1]):v?v[1]:"";}
    baris.push(sel);}
  return baris;}
function parseCsv(teks){
  const pemisah=teks.split("\n")[0].includes(";")?";":",";
  return teks.trim().split(/\r?\n/).map(l=>{
    const sel=[];let cur="",dalamKutip=false;
    for(let i=0;i<l.length;i++){const c=l[i];
      if(c==='"'){if(dalamKutip&&l[i+1]==='"'){cur+='"';i++}else dalamKutip=!dalamKutip}
      else if(c===pemisah&&!dalamKutip){sel.push(cur.trim());cur=""}
      else cur+=c;}
    sel.push(cur.trim());return sel;});}
/* Import .xls lama (Excel 97-2003, BIFF8 di dalam OLE2):
   baca stream Workbook, tabel string bersama (SST), sel teks/angka. */
function parseXls(buf){
  const u8=new Uint8Array(buf),dv=new DataView(buf);
  if(u8[0]!==0xD0||u8[1]!==0xCF)throw new Error("bukan file .xls lama");
  const ukuranSektor=1<<dv.getUint16(30,true);
  const ukuranMini=1<<dv.getUint16(32,true);
  const sektorDir=dv.getInt32(48,true);
  const batasMini=dv.getUint32(56,true);
  const sektorMiniFat=dv.getInt32(60,true),jmlMiniFat=dv.getUint32(64,true);
  const sektorFatAwal=dv.getInt32(68,true),jmlFat=dv.getUint32(72,true);
  const difat=[];
  for(let i=0;i<109;i++){const v=dv.getInt32(76+i*4,true);if(v>=0)difat.push(v);}
  let sektorDifat=dv.getInt32(68-4,true); // tidak dipakai; DIFAT lanjutan diabaikan
  const fat=[];
  for(const fs of difat.slice(0,jmlFat||difat.length)){
    const off=(fs+1)*ukuranSektor;
    for(let i=0;i<ukuranSektor/4;i++)fat.push(dv.getInt32(off+i*4,true));}
  const rantai=(awal,tabel)=>{const hasil=[];let s=awal;
    while(s>=0&&s<tabel.length&&hasil.length<100000){hasil.push(s);s=tabel[s];}
    return hasil;};
  const bacaSektor=s=>u8.subarray((s+1)*ukuranSektor,(s+2)*ukuranSektor);
  const gabung=(sektor,ukuran)=>{const out=new Uint8Array(sektor.length*ukuran);
    sektor.forEach((s,i)=>out.set(bacaSektor(s).subarray(0,ukuran),i*ukuran));return out;};
  // direktori
  const dirBytes=gabung(rantai(sektorDir,fat),ukuranSektor);
  const ddv=new DataView(dirBytes.buffer,dirBytes.byteOffset,dirBytes.byteLength);
  let workbook=null,miniStream=null;
  for(let off=0;off+128<=dirBytes.length;off+=128){
    const pjNama=ddv.getUint16(off+64,true);
    if(pjNama<2)continue;
    let nama="";
    for(let i=0;i<pjNama-2;i+=2)nama+=String.fromCharCode(ddv.getUint16(off+i,true));
    const tipe=dirBytes[off+66];
    const awal=ddv.getInt32(off+116,true);
    const ukuran=Number(ddv.getBigUint64(off+120,true));
    if(tipe===5)miniStream={awal,ukuran};
    if(/^(workbook|book)$/i.test(nama))workbook={awal,ukuran};}
  if(!workbook)throw new Error("stream Workbook tidak ketemu di .xls");
  let wb;
  if(workbook.ukuran<batasMini&&miniStream){
    const miniFat=[];
    let s=sektorMiniFat;
    for(let k=0;k<jmlMiniFat&&s>=0;k++){
      const off=(s+1)*ukuranSektor;
      for(let i=0;i<ukuranSektor/4;i++)miniFat.push(dv.getInt32(off+i*4,true));
      s=fat[s];}
    const miniBytes=gabung(rantai(miniStream.awal,fat),ukuranSektor)
      .subarray(0,miniStream.ukuran);
    const potong=rantai(workbook.awal,miniFat);
    wb=new Uint8Array(potong.length*ukuranMini);
    potong.forEach((ms,i)=>wb.set(
      miniBytes.subarray(ms*ukuranMini,(ms+1)*ukuranMini),i*ukuranMini));
    wb=wb.subarray(0,workbook.ukuran);
  }else{
    wb=gabung(rantai(workbook.awal,fat),ukuranSektor).subarray(0,workbook.ukuran);
  }
  const wdv=new DataView(wb.buffer,wb.byteOffset,wb.byteLength);
  // kumpulkan record; CONTINUE (0x003C) ditempel ke record sebelumnya
  const record=[];let pos=0;
  while(pos+4<=wb.length){
    const tipe=wdv.getUint16(pos,true),pj=wdv.getUint16(pos+2,true);
    const isi=wb.subarray(pos+4,pos+4+pj);pos+=4+pj;
    if(tipe===0x003C&&record.length){
      const lama=record[record.length-1];
      const baru=new Uint8Array(lama.isi.length+isi.length);
      baru.set(lama.isi);baru.set(isi,lama.isi.length);lama.isi=baru;
    }else record.push({tipe,isi});}
  const bacaTeks=(bytes,off,pj,unicode)=>{
    let t="";
    if(unicode){for(let i=0;i<pj;i++)t+=String.fromCharCode(
      bytes[off+i*2]|(bytes[off+i*2+1]<<8));}
    else{for(let i=0;i<pj;i++)t+=String.fromCharCode(bytes[off+i]);}
    return t;};
  let sst=[];
  for(const r of record){
    if(r.tipe!==0x00FC)continue;
    const b=r.isi,bdv=new DataView(b.buffer,b.byteOffset,b.byteLength);
    const unik=bdv.getUint32(4,true);let o=8;
    for(let i=0;i<unik&&o<b.length;i++){
      const pj=bdv.getUint16(o,true);o+=2;
      const flag=b[o];o+=1;
      let rich=0,ext=0;
      if(flag&0x08){rich=bdv.getUint16(o,true);o+=2;}
      if(flag&0x04){ext=bdv.getUint32(o,true);o+=4;}
      sst.push(bacaTeks(b,o,pj,flag&0x01));o+=pj*(flag&0x01?2:1);
      o+=rich*4+ext;}
  }
  // hanya sheet pertama: mulai dari offset BOUNDSHEET pertama,
  // berhenti di EOF sheet itu
  let mulaiSheet=0;
  for(const r of record){
    if(r.tipe===0x0085&&r.isi.length>=4){
      mulaiSheet=new DataView(r.isi.buffer,r.isi.byteOffset).getUint32(0,true);
      break;}}
  const recordSheet=[];
  {let pos2=mulaiSheet;
   while(pos2+4<=wb.length){
     const tipe=wdv.getUint16(pos2,true),pj=wdv.getUint16(pos2+2,true);
     recordSheet.push({tipe,isi:wb.subarray(pos2+4,pos2+4+pj)});
     pos2+=4+pj;
     if(tipe===0x000A)break;}}
  const baris=[];
  const taruh=(row,col,nilai)=>{
    while(baris.length<=row)baris.push([]);
    baris[row][col]=nilai;};
  for(const r of recordSheet){
    const b=r.isi,bdv=new DataView(b.buffer,b.byteOffset,b.byteLength);
    if(r.tipe===0x00FD&&b.length>=10){ // LABELSST
      taruh(bdv.getUint16(0,true),bdv.getUint16(2,true),
        sst[bdv.getUint32(6,true)]||"");}
    else if(r.tipe===0x0203&&b.length>=14){ // NUMBER
      taruh(bdv.getUint16(0,true),bdv.getUint16(2,true),
        String(bdv.getFloat64(6,true)));}
    else if(r.tipe===0x027E&&b.length>=10){ // RK
      const rk=bdv.getInt32(6,true);
      let nilai=(rk&2)?rk>>2:(()=>{const tmp=new DataView(new ArrayBuffer(8));
        tmp.setInt32(4,rk&0xFFFFFFFC,true);return tmp.getFloat64(0,true);})();
      if(rk&1)nilai/=100;
      taruh(bdv.getUint16(0,true),bdv.getUint16(2,true),String(nilai));}
    else if(r.tipe===0x00BD&&b.length>=6){ // MULRK: banyak angka RK sebaris
      const row=bdv.getUint16(0,true),colAwal=bdv.getUint16(2,true);
      const colAkhir=bdv.getUint16(b.length-2,true);
      for(let col=colAwal;col<=colAkhir;col++){
        const off=4+(col-colAwal)*6;
        if(off+6>b.length-2)break;
        const rk=bdv.getInt32(off+2,true);
        let nilai=(rk&2)?rk>>2:(()=>{const tmp=new DataView(new ArrayBuffer(8));
          tmp.setInt32(4,rk&0xFFFFFFFC,true);return tmp.getFloat64(0,true);})();
        if(rk&1)nilai/=100;
        taruh(row,col,String(nilai));}}
    else if(r.tipe===0x0204&&b.length>=8){ // LABEL (teks lama)
      const pj=bdv.getUint16(6,true);
      taruh(bdv.getUint16(0,true),bdv.getUint16(2,true),
        bacaTeks(b,8,Math.min(pj,b.length-8),false));}
    else if(r.tipe===0x0006&&b.length>=14){ // FORMULA angka
      taruh(bdv.getUint16(0,true),bdv.getUint16(2,true),
        String(bdv.getFloat64(6,true)));}
  }
  return baris.map(r=>Array.from({length:r.length},(_,i)=>nn(r[i],"")));
}
function cocokkanKolom(baris){
  const kunci={nama:["nama","pekerja","karyawan","tukang","orang"],
    peran:["peran","jabatan","posisi","level"],
    bidang:["bidang","keahlian","kategori","bagian"],
    upah:["upah","gaji","bayaran","tarif","harian"],
    hari:["hari masuk","jumlah hari","kehadiran","absen","masuk"]};
  let headerIdx=0,best=-1;
  baris.slice(0,10).forEach((r,i)=>{
    const skor=Object.values(kunci).filter(ks=>r.some(c=>
      ks.some(k=>String(c||"").toLowerCase().includes(k)))).length;
    if(skor>best){best=skor;headerIdx=i}});
  const header=baris[headerIdx].map(c=>String(c||"").toLowerCase());
  const peta={};
  for(const [field,ks] of Object.entries(kunci)){
    peta[field]=header.findIndex(h=>ks.some(k=>h.includes(k)));}
  if(peta.nama<0)peta.nama=0;
  if(peta.hari<0)peta.hari=header.findIndex((h,i)=>i!==peta.upah&&h.trim()==="hari");
  if(peta.hari===peta.upah)peta.hari=-1;
  const hasil=[];
  for(const r of baris.slice(headerIdx+1)){
    const nama=String(r[peta.nama]||"").trim();
    if(!nama||/^(total|grand|subtotal)/i.test(nama))continue;
    hasil.push({nama,
      peran:peta.peran>=0?String(r[peta.peran]||"").trim():"",
      bidang:peta.bidang>=0?String(r[peta.bidang]||"").trim():"",
      upah:peta.upah>=0?angkaDariNominal(r[peta.upah]):0,
      hari:peta.hari>=0?Math.min(31,parseFloat(String(r[peta.hari]||"").replace(",","."))||0):0});}
  return hasil;}
if(typeof window!=="undefined")window.imporFile=async input=>{
  const f=input.files[0];if(!f)return;
  try{
    let baris;
    if(/\.csv$/i.test(f.name))baris=parseCsv(await f.text());
    else if(/\.xls$/i.test(f.name))baris=parseXls(await f.arrayBuffer());
    else baris=parseXlsx(await bacaZip(await f.arrayBuffer()));
    imporSiap=cocokkanKolom(baris);
    if(!imporSiap.length){toast("Tidak ketemu data pekerja di file itu");return}
    $("#pratinjauImpor").innerHTML=`<p class="besar"><strong>Pratinjau import (${imporSiap.length} orang)</strong></p>
      ${imporSiap.slice(0,20).map(o=>`<p class="label">${esc(o.nama)}${o.peran?" · "+esc(o.peran):""}${o.bidang?" · "+esc(o.bidang):""}${o.upah?" · "+rp(o.upah)+"/hari":""}${o.hari?" · "+fmtHari(o.hari)+" hari":""}</p>`).join("")}
      ${imporSiap.length>20?`<p class="label">…dan ${imporSiap.length-20} orang lagi</p>`:""}
      <button class="tombol-besar" onclick="masukkanImpor()">✅ Masukkan ${imporSiap.length} orang ini</button>`;
  }catch(e){toast("File tidak bisa dibaca: "+e.message)}
  input.value="";};
if(typeof window!=="undefined")window.unduhTemplate=()=>{
  const baris=[["Nama","Peran","Bidang","Upah per hari","Hari masuk"],
    ["Budi Santoso","Tukang","Sipil",200000,1],
    ["Fajar Nugroho","Kenek","Sipil",175000,1.5],
    ["Rahman Hakim","Pengawas","Lapangan",300000,1]];
  const sheet=sheetXml(baris.map((r,i)=>r.map(c=>({v:c,s:i===0?1:0}))),
    {lebar:[24,14,16,16,14],bekuBaris:1});
  const xlsx=zipStore([
    {nama:"[Content_Types].xml",isi:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`},
    {nama:"_rels/.rels",isi:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`},
    {nama:"xl/workbook.xml",isi:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Absen" sheetId="1" r:id="rId1"/></sheets></workbook>`},
    {nama:"xl/_rels/workbook.xml.rels",isi:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`},
    {nama:"xl/styles.xml",isi:stylesXml()},
    {nama:"xl/worksheets/sheet1.xml",isi:sheet}]);
  unduh("template-absenku.xlsx",new Blob([xlsx],
    {type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}));
  toast("Template kosong terunduh");};
if(typeof window!=="undefined")window.masukkanImpor=()=>{
  if(!imporSiap)return;let baru=0,absenBaru=0;
  for(const o of imporSiap){
    let org=S.pekerja.find(p=>p.nama.toLowerCase()===o.nama.toLowerCase());
    if(!org){const bidangImpor=/^kenek$/i.test(o.peran||"")&&o.bidang&&!/^kenek\b/i.test(o.bidang)
        ?"Kenek "+o.bidang:o.bidang;
      org={id:uid(),nama:o.nama,peran:o.peran||"Tukang",bidang:bidangImpor,
      upah:o.upah||0,aktif:true};S.pekerja.push(org);baru++;}
    else{if(o.peran)org.peran=o.peran;
      if(o.bidang)org.bidang=/^kenek$/i.test(o.peran||peranDari(org))&&!/^kenek\b/i.test(o.bidang)
        ?"Kenek "+o.bidang:o.bidang;
      if(o.upah)org.upah=o.upah;}
    if(o.hari>0){const ada=absenDi(org.id,hariIni());
      if(ada){ada.pecahan=Math.min(1,o.hari);ada.lemburSore=Math.max(0,o.hari-1);
        ada.lemburPagi=0;ada.upahSnapshot=org.upah;}
      else{S.absen.push({id:uid(),pekerjaId:org.id,tanggal:hariIni(),
        pecahan:Math.min(1,o.hari),lemburSore:Math.max(0,o.hari-1),lemburPagi:0,
        lemburJam:0,upahSnapshot:org.upah,catatan:"import"});absenBaru++;}}}
  imporSiap=null;simpan();render();
  toast("Import beres: "+baru+" pekerja baru, "+absenBaru+" absen hari ini");};

if(typeof document!=="undefined"&&document.querySelector(".tabbar")){
  document.querySelectorAll(".tabbar button").forEach(b=>
    b.addEventListener("click",()=>keView(b.dataset.view)));
  const param=new URLSearchParams(location.search);
  if(["beranda","absen","rekap","pekerja","lainnya"].includes(param.get("view")))view=param.get("view");
  // demo TIDAK otomatis: hanya lewat tombol Isi data demo (perintah Farhan 13 Des)
  render();
  pulihkanDariIndexedDB();
  if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
  if("serviceWorker" in navigator&&location.protocol.startsWith("http"))
    navigator.serviceWorker.register("sw.js").catch(()=>{});
}
if(typeof module!=="undefined"&&module.exports){
  module.exports={dataDemo,kelompokDari,kategoriDari,peranDari,peranGrupDari,pecahanDariJam,rekapMinggu,rekapRentang,buatXlsxRentang,buatXlsxDari,daftarTanggal,tandaiDibayar,batalkanBayar,buatXlsx,upahAbsen,
    seninDari,tambahHari,zipStore,crc32,cocokkanKolom,parseCsv,_setS:v=>{S=v},_getS:()=>S};
}
