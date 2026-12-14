const A=require('./app.js');
const baris=[['Nama','Peran','Bidang','Upah per hari','Hari masuk'],
['Sugiyono','Tukang','Sipil','200000','1'],
['Farhan','Kenek','Sipil','175000','1.5'],
['Budi Santoso','Tukang','Listrik','220000','2'],
['Rahman Hakim','Pengawas','Lapangan','300000','1']];
const h=A.cocokkanKolom(baris);
console.log(h);
const total=h.reduce((t,o)=>t+o.upah*o.hari,0);
console.log('TOTAL',total);
if(total!==1202500){console.error('SALAH TOTAL');process.exit(1)}
const csv=A.cocokkanKolom(A.parseCsv('Nama;Upah;Hari masuk\nAndi;200.000;1,5'));
console.log(csv);
if(csv[0].upah!==200000||csv[0].hari!==1.5){console.error('SALAH CSV');process.exit(1)}
const kutip=A.cocokkanKolom(A.parseCsv('Nama,Upah per hari,Hari\n"Budi, Jr.",220000,1.5'));
console.log(kutip);
if(kutip[0].nama!=='Budi, Jr.'||kutip[0].upah!==220000||kutip[0].hari!==1.5){console.error('SALAH CSV KUTIP/HARI');process.exit(1)}
console.log('TES IMPORT LULUS');
