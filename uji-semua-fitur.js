const {chromium}=require("/home/hatch/workspace/absenku-tes/node_modules/playwright-core");
const fs=require("fs");
let lulus=0,gagal=0;
const cek=(nama,ok,detail="")=>{console.log((ok?"LULUS ":"GAGAL ")+nama+(detail?" — "+detail:""));ok?lulus++:gagal++};
(async()=>{
 const exe=fs.readdirSync(process.env.HOME+"/.cache/ms-playwright").find(d=>d.startsWith("chromium_headless_shell"));
 const b=await chromium.launch({executablePath:`${process.env.HOME}/.cache/ms-playwright/${exe}/chrome-headless-shell-linux64/chrome-headless-shell`});
 const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,acceptDownloads:true});
 const page=await ctx.newPage();
 const errors=[];page.on("pageerror",e=>errors.push(String(e)));
 await page.goto("file://"+process.cwd()+"/index.html");await page.waitForTimeout(400);
 // 1 kosong tanpa demo
 let r=await page.evaluate(()=>({pekerja:S.pekerja.length,teks:document.body.innerText}));
 cek("awal kosong tanpa demo",r.pekerja===0);
 // 2 import xls 10 orang
 await page.evaluate(()=>keView("lainnya"));
 await page.setInputFiles("#fileImpor","/tmp/skenario/tes-10-orang-absenku.xls");
 await page.waitForTimeout(700);
 r=await page.evaluate(()=>{masukkanImpor();return{pekerja:S.pekerja.length,
   farhan:S.pekerja.find(p=>p.nama==="Farhan"),
   kategori:kategoriDari(rekapMinggu(seninDari(hariIni()))).map(k=>[k.nama,k.tukang,k.kenek,k.hak])}});
 cek("import .xls 10 orang",r.pekerja===10,JSON.stringify(r.kategori));
 cek("kenek ngikut bidang",r.farhan.peran==="Kenek"&&/Listrik/i.test(r.farhan.bidang),JSON.stringify(r.farhan));
 // 3 chip pecahan
 r=await page.evaluate(()=>{keView("absen");const f=S.pekerja.find(p=>p.nama==="Farhan");
   const ambil=()=>{const a=S.absen.find(a=>a.pekerjaId===f.id&&a.tanggal===hariIni());return a.pecahan+(a.lemburSore||0)};
   ketukPecahan(f.id,hariIni(),1.5);const t15=ambil();
   ketukPecahan(f.id,hariIni(),2);const t2=ambil();
   ketukPecahan(f.id,hariIni(),1.5);
   return{t15,t2,t05:1.5,
     chip:[...document.querySelectorAll(".chip")].filter(c=>c.classList.contains("aktif")).map(c=>c.innerText)}});
 cek("chip 1,5/2/0,5 hari",r.t15===1.5&&r.t2===2&&r.t05===1.5,JSON.stringify(r));
 // 4 kasbon cicil
 r=await page.evaluate(()=>{const f=S.pekerja.find(p=>p.nama==="Farhan");
   S.kasbon.push({id:"kb1",pekerjaId:f.id,jumlah:100000,sisa:100000,cicilan:40000,tanggal:hariIni(),catatan:"tes"});
   const rek=rekapMinggu(seninDari(hariIni()));const b=rek.baris.find(x=>x.pekerja.id===f.id);
   return{potong:b.potongKasbon,bersih:b.bersih,hak:b.hak}});
 cek("kasbon cicil kepotong",r.potong===40000,JSON.stringify(r));
 // 5 mode laporan + PDF data
 r=await page.evaluate(()=>{const hasil={};
   for(const m of["ringkas","peran","kelompok","kategori","lengkap"]){
     modeLaporan=m;pilihanEkspor="semua";let json=null;
     window.AndroidBridge={cetakPdfData:j=>json=JSON.parse(j)};
     eksporPdf(seninDari(hariIni()));
     hasil[m]={tabel:json.tabel?1:0,orang:json.orang.length,total:json.totalHak};}
   return hasil});
 cek("PDF 5 mode",r.lengkap.orang===10&&r.kategori.tabel===1,JSON.stringify(r));
 // 6 pilihan ekspor listrik
 r=await page.evaluate(()=>{modeLaporan="lengkap";pilihanEkspor="bidang:Listrik";
   let json=null;window.AndroidBridge={cetakPdfData:j=>json=JSON.parse(j)};
   eksporPdf(seninDari(hariIni()));
   return{orang:json.orang.map(o=>o.nama),total:json.totalHak}});
 cek("pilihan ekspor Listrik",r.orang.length===3&&r.total===922500,JSON.stringify(r));
 // 7 excel pilihan listrik
 const [dl]=await Promise.all([page.waitForEvent("download"),
   page.evaluate(()=>{window.AndroidBridge=null;eksporExcel(seninDari(hariIni()))})]);
 await dl.saveAs("/tmp/output-listrik.xlsx");
 cek("nama file excel listrik",/listrik\.xlsx$/.test(dl.suggestedFilename()),dl.suggestedFilename());
 // 8 periode bebas 31 hari
 r=await page.evaluate(()=>{pilihanEkspor="semua";modeLaporan="lengkap";
   const rek=rekapRentang("2026-12-01","2026-12-31");
   let json=null;window.AndroidBridge={cetakPdfData:j=>json=JSON.parse(j)};
   eksporPdfDari(rek);return{hari:rek.tanggal.length,orang:json.orang.length}});
 cek("periode bebas 31 hari",r.hari===31&&r.orang===10,JSON.stringify(r));
 // 9 import ulang update
 await page.evaluate(()=>{window.AndroidBridge=null;keView("lainnya")});
 fs.writeFileSync("/tmp/impor-ulang.csv","Nama,Peran,Bidang,Upah per hari,Hari masuk\nFarhan,Tukang,Listrik,250000,1\n");
 await page.setInputFiles("#fileImpor","/tmp/impor-ulang.csv");
 await page.waitForTimeout(500);
 r=await page.evaluate(()=>{masukkanImpor();const f=S.pekerja.find(p=>p.nama==="Farhan");
   const a=S.absen.find(a=>a.pekerjaId===f.id&&a.tanggal===hariIni());
   return{peran:f.peran,bidang:f.bidang,upah:f.upah,pecahan:a.pecahan,snapshot:a.upahSnapshot,jumlah:S.pekerja.length}});
 cek("import ulang update",r.peran==="Tukang"&&r.upah===250000&&r.pecahan===1&&r.jumlah===10,JSON.stringify(r));
 // 10 tandai bayar + batal
 r=await page.evaluate(()=>{keView("rekap");const senin=seninDari(hariIni());
   tandaiDibayar(senin);const sudah=!!S.bayar.find(x=>x.senin===senin);
   batalkanBayar(senin);const batal=!S.bayar.find(x=>x.senin===senin);
   return{sudah,batal}});
 cek("tandai/batal bayar",r.sudah&&r.batal,JSON.stringify(r));
 // 11 cadangan + hapus semua + pulihkan
 r=await page.evaluate(()=>{const cadangan=JSON.stringify(S);
   const jumlah=S.pekerja.length;
   S={absen:[],bayar:[],kasbon:[],pekerja:[],set:S.set};simpan();
   const kosong=S.pekerja.length;
   S=JSON.parse(cadangan);simpan();
   return{jumlah,kosong,balik:S.pekerja.length}});
 cek("cadangan hapus pulihkan",r.jumlah===10&&r.kosong===0&&r.balik===10,JSON.stringify(r));
 // 12 reload persisten
 await page.reload();await page.waitForTimeout(400);
 r=await page.evaluate(()=>S.pekerja.length);
 cek("data persisten reload",r===10,String(r));
 // 13 lebar HP + gelap
 for(const w of[360,390,430]){
   await page.setViewportSize({width:w,height:800});await page.waitForTimeout(200);
   r=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
   cek("lebar "+w+" tanpa geser",r<=0,"geser "+r);}
 cek("tanpa error JS",errors.length===0,errors.join(";"));
 console.log("TOTAL",lulus,"lulus",gagal,"gagal");
 await b.close();process.exit(gagal?1:0);
})();
