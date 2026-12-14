from openpyxl import Workbook
from openpyxl.styles import Font, Alignment, Border, Side
from openpyxl.utils import get_column_letter
wb=Workbook(); ws=wb.active; ws.title="Absen Kosong"
ws.sheet_properties.pageSetUpPr.fitToPage=True
ws.page_setup.orientation="landscape"; ws.page_setup.paperSize=ws.PAPERSIZE_A4
ws.page_setup.fitToWidth=1; ws.page_setup.fitToHeight=1
ws.page_margins.left=ws.page_margins.right=0.25; ws.page_margins.top=ws.page_margins.bottom=0.3
# dua blok berdampingan, masing-masing 9 kolom + 1 kolom jarak
lebar=[20,10,12,8,8,9,12,12,12]
for sisi in range(2):
    for i,w in enumerate(lebar):
        ws.column_dimensions[get_column_letter(sisi*10+i+1)].width=w
    ws.column_dimensions[get_column_letter(sisi*10+10)].width=2
tebal=Font(name="Calibri",size=9,bold=True); judul=Font(name="Calibri",size=14,bold=True)
tengah=Alignment(horizontal="center",vertical="center",wrap_text=True)
garis=Side(style="medium"); kotak=Border(left=garis,right=garis,top=garis,bottom=garis)
def sel(r,c,v="",font=tebal,align=tengah):
    x=ws.cell(row=r,column=c)
    try:x.value=v
    except AttributeError:pass
    x.font=font;x.alignment=align;x.border=kotak;return x
ws.merge_cells("A1:S1"); sel(1,1,"ABSEN TUKANG — ..............................",judul); ws.row_dimensions[1].height=24
ws.merge_cells("A2:S2"); sel(2,1,"Periode: ............ s/d ............")
r=3
for blok in range(10):
    sisi=blok%2; off=sisi*10
    if sisi==0 and blok>0: r+=16
    # header
    for c,v in [(1,"NAMA"),(2,"HARI"),(3,"TANGGAL"),(6,"HARIAN"),(9,"KASBON")]:
        ws.merge_cells(start_row=r,start_column=off+c,end_row=r+1,end_column=off+c)
        sel(r,off+c,v); sel(r+1,off+c)
    ws.merge_cells(start_row=r,start_column=off+4,end_row=r,end_column=off+5)
    sel(r,off+4,"JAM KERJA"); sel(r,off+5)
    sel(r+1,off+4,"MASUK"); sel(r+1,off+5,"PULANG")
    sel(r,off+7,"LEMBUR"); sel(r+1,off+7,"MASUK SORE")
    sel(r,off+8,"LEMBUR"); sel(r+1,off+8,"MASUK PAGI")
    ws.row_dimensions[r].height=15; ws.row_dimensions[r+1].height=15
    rr=r+2
    ws.merge_cells(start_row=rr,start_column=off+1,end_row=rr+6,end_column=off+1)
    for i in range(7):
        ws.row_dimensions[rr+i].height=15
        for c in range(1,10): sel(rr+i,off+c)
    rr+=7
    for label in ["TOTAL","GRAND TOTAL","UPAH","POTONG KASBON","SISA UPAH"]:
        ws.merge_cells(start_row=rr,start_column=off+1,end_row=rr,end_column=off+3)
        ws.merge_cells(start_row=rr,start_column=off+4,end_row=rr,end_column=off+5)
        for c in range(1,10): sel(rr,off+c)
        sel(rr,off+4,label); ws.row_dimensions[rr].height=15; rr+=1
r+=16
ws.merge_cells(start_row=r,start_column=1,end_row=r,end_column=19)
sel(r,1,"RINGKASAN",tebal,Alignment(horizontal="left",vertical="center")); r+=1
for i in range(5):
    for off in (0,10):
        ws.merge_cells(start_row=r,start_column=off+1,end_row=r,end_column=off+5)
        ws.merge_cells(start_row=r,start_column=off+6,end_row=r,end_column=off+9)
        for c in range(1,10):
            x=sel(r,off+c); x.border=Border(bottom=Side(style="thin"))
    r+=1
r+=1
ws.merge_cells(start_row=r,start_column=1,end_row=r,end_column=5)
sel(r,1,"Mengetahui / Mandor,",tebal,Alignment(horizontal="left"))
ws.merge_cells(start_row=r,start_column=15,end_row=r,end_column=19)
sel(r,15,"Penerima,",tebal,Alignment(horizontal="left")); r+=3
ws.merge_cells(start_row=r,start_column=1,end_row=r,end_column=5)
sel(r,1,"____________________",tebal,Alignment(horizontal="left"))
ws.merge_cells(start_row=r,start_column=15,end_row=r,end_column=19)
sel(r,15,"____________________",tebal,Alignment(horizontal="left"))
wb.save("/home/hatch/workspace/format-absen-kosong-all-in-one.xlsx")
print("all in one ok")
