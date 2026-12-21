from pathlib import Path
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.lib.units import mm
from reportlab.pdfgen import canvas
from reportlab.lib.utils import ImageReader
from reportlab.graphics.barcode.qr import QrCodeWidget
from reportlab.graphics import renderPDF
from reportlab.graphics.shapes import Drawing
from PIL import Image

OUT = Path('output/pdf/presentoir-partylens-flyer-11x20-a4.pdf')
OUT.parent.mkdir(parents=True, exist_ok=True)
W, H = A4
NAVY = colors.HexColor('#24113b')
ORANGE = colors.HexColor('#f97316')
BLUE = colors.HexColor('#2563eb')
RED = colors.HexColor('#dc2626')
GREY = colors.HexColor('#64748b')
LOGO = Path('public/logo-partylens.png')
FLYER_1 = Path('C:/Users/damie/Desktop/1.png')
FLYER_2 = Path('C:/Users/damie/Desktop/2.png')
FLYER_15 = Path('C:/Users/damie/Desktop/15.png')
WIDE_BACKGROUND = Path('tmp/pdfs/partylens-wide-background.png')

def make_wide_background():
    source = FLYER_15 if FLYER_15.exists() else FLYER_1
    if not source.exists(): return None
    image = Image.open(source).convert('RGB')
    width, height = image.size
    target_ratio = 1.8
    crop_h = int(width / target_ratio)
    top = max(0, min(height - crop_h, int((height - crop_h) * 0.55)))
    WIDE_BACKGROUND.parent.mkdir(parents=True, exist_ok=True)
    image.crop((0, top, width, top + crop_h)).save(WIDE_BACKGROUND, quality=95)
    return WIDE_BACKGROUND

WIDE_BACKGROUND = make_wide_background()

def header(c, name, page):
    c.setFillColor(NAVY); c.rect(0, H-34*mm, W, 34*mm, fill=1, stroke=0)
    if LOGO.exists(): c.drawImage(ImageReader(str(LOGO)), 18*mm, H-27*mm, width=42*mm, height=16*mm, preserveAspectRatio=True, mask='auto')
    c.setFillColor(colors.white); c.setFont('Helvetica-Bold', 14); c.drawRightString(W-18*mm, H-20*mm, name)
    c.setFillColor(ORANGE); c.rect(0, H-37*mm, W, 3*mm, fill=1, stroke=0)
    c.setFillColor(GREY); c.setFont('Helvetica', 8); c.drawString(18*mm, H-45*mm, f'PRESENTOIR FLYER 11 x 20 cm - PAGE {page}/3')

def cut(c, a, b, d, e):
    c.setStrokeColor(RED); c.setLineWidth(1.2); c.line(a,b,d,e); c.setLineWidth(1)

def fold(c, a, b, d, e):
    c.setStrokeColor(BLUE); c.setDash(5,3); c.line(a,b,d,e); c.setDash()

def note(c, text, x, y, color=GREY):
    c.setFillColor(color); c.setFont('Helvetica', 8); c.drawString(x, y, text)

def qr(c, value, x, y, size):
    widget = QrCodeWidget(value)
    widget.barWidth = size
    widget.barHeight = size
    drawing = Drawing(size, size)
    drawing.add(widget)
    renderPDF.draw(drawing, c, x, y)

c = canvas.Canvas(str(OUT), pagesize=A4); c.setTitle('Presentoir PartyLens pour flyer 11 x 20 cm')

# Page 1: branded rear panel
header(c, 'PANNEAU ARRIERE', 1)
x,y,pw,ph = 50*mm,38*mm,110*mm,200*mm
cut(c,x,y,x+pw,y); cut(c,x,y,x,y+ph); cut(c,x+pw,y,x+pw,y+ph); cut(c,x,y+ph,x+pw,y+ph)
c.setFillColor(NAVY); c.roundRect(x+1*mm,y+1*mm,pw-2*mm,ph-2*mm,4*mm,fill=1,stroke=0)
if FLYER_1.exists(): c.drawImage(ImageReader(str(FLYER_1)), x+1*mm, y+1*mm, width=pw-2*mm, height=ph-2*mm, preserveAspectRatio=False, mask='auto')
c.setStrokeColor(ORANGE); c.setLineWidth(2); c.roundRect(x+1*mm,y+1*mm,pw-2*mm,ph-2*mm,4*mm,fill=0,stroke=1); c.setLineWidth(1)
note(c,'Decouper sur le contour rouge. Cette piece forme le panneau vertical arriere.',18*mm,22*mm)
note(c,'Imprimer a 100 % sur papier 250 a 350 g/m2.',18*mm,14*mm)
c.showPage()

# Page 2: real front pocket box
header(c, 'BOITE AVANT POUR FLYERS', 2)
bx,by,bw,front_h = 48*mm,78*mm,110*mm,55*mm
depth=35*mm; side=30*mm
# front wall
cut(c,bx,by,bx+bw,by); cut(c,bx,by,bx,by+front_h); cut(c,bx+bw,by,bx+bw,by+front_h); cut(c,bx,by+front_h,bx+bw,by+front_h)
# straight rectangular side walls
cut(c,bx,by,bx-side,by); cut(c,bx-side,by,bx-side,by+front_h); cut(c,bx-side,by+front_h,bx,by+front_h)
cut(c,bx+bw,by,bx+bw+side,by); cut(c,bx+bw+side,by,bx+bw+side,by+front_h); cut(c,bx+bw+side,by+front_h,bx+bw,by+front_h)
# bottom of the box and glue tabs
cut(c,bx,by,bx,by-depth); cut(c,bx+bw,by,bx+bw,by-depth); cut(c,bx,by-depth,bx+bw,by-depth)
cut(c,bx,by-depth,bx-12*mm,by-depth+7*mm); cut(c,bx-12*mm,by-depth+7*mm,bx-12*mm,by-7*mm); cut(c,bx-12*mm,by-7*mm,bx,by)
cut(c,bx+bw,by-depth,bx+bw+12*mm,by-depth+7*mm); cut(c,bx+bw+12*mm,by-depth+7*mm,bx+bw+12*mm,by-7*mm); cut(c,bx+bw+12*mm,by-7*mm,bx+bw,by)
# straight rear glue tabs to attach the box to page 1
tab_y = by + 15*mm
tab_h = front_h - 30*mm
cut(c,bx-side,tab_y,bx-side-12*mm,tab_y); cut(c,bx-side-12*mm,tab_y,bx-side-12*mm,tab_y+tab_h); cut(c,bx-side-12*mm,tab_y+tab_h,bx-side,tab_y+tab_h)
cut(c,bx+bw+side,tab_y,bx+bw+side+12*mm,tab_y); cut(c,bx+bw+side+12*mm,tab_y,bx+bw+side+12*mm,tab_y+tab_h); cut(c,bx+bw+side+12*mm,tab_y+tab_h,bx+bw+side,tab_y+tab_h)
fold(c,bx-side,tab_y,bx-side,tab_y+tab_h); fold(c,bx+bw+side,tab_y,bx+bw+side,tab_y+tab_h)
fold(c,bx,by,bx+bw,by); fold(c,bx,by,bx-side,by); fold(c,bx+bw,by,bx+bw+side,by)
c.setFillColor(NAVY); c.roundRect(bx+2*mm,by+2*mm,bw-4*mm,front_h-4*mm,3*mm,fill=1,stroke=0)
if WIDE_BACKGROUND and WIDE_BACKGROUND.exists(): c.drawImage(ImageReader(str(WIDE_BACKGROUND)), bx+2*mm, by+2*mm, width=bw-4*mm, height=front_h-4*mm, preserveAspectRatio=True, anchor='c', mask='auto')
c.setStrokeColor(ORANGE); c.roundRect(bx+2*mm,by+2*mm,bw-4*mm,front_h-4*mm,3*mm,fill=0,stroke=1)
note(c,'FACE AVANT : le flyer vertical de 11 cm se glisse derriere cette paroi.',18*mm,34*mm)
note(c,'Replier le fond vers l arriere, puis les deux cotes vers l interieur.',18*mm,26*mm)
note(c,'Coller les languettes du bas sous le fond pour former la boite.',18*mm,18*mm)
note(c,'Les languettes laterales se collent au panneau arriere de la page 1.',18*mm,10*mm,RED)
c.showPage()

# Page 3: rear support
header(c, 'PIED DE SOUTIEN ARRIERE', 3)
sx,sy,sw,sh = 45*mm,45*mm,110*mm,190*mm
base=60*mm; glue=18*mm
cut(c,sx,sy,sx+sw,sy); cut(c,sx,sy,sx,sy+sh); cut(c,sx+sw,sy,sx+sw,sy+sh); cut(c,sx,sy+sh,sx+sw,sy+sh)
fold(c,sx,sy+base,sx+sw,sy+base)
cut(c,sx,sy,sx-glue,sy+8*mm); cut(c,sx-glue,sy+8*mm,sx-glue,sy+base-8*mm); cut(c,sx-glue,sy+base-8*mm,sx,sy+base)
c.setFillColor(NAVY); c.roundRect(sx+4*mm,sy+base+4*mm,sw-8*mm,sh-base-8*mm,3*mm,fill=1,stroke=0)
c.setFillColor(colors.white); c.setFont('Helvetica-Bold',20); c.drawCentredString(sx+sw/2,sy+base+(sh-base)/2,'PARTYLENS')
c.setFillColor(ORANGE); c.setFont('Helvetica-Bold',12); c.drawCentredString(sx+sw/2,sy+base+(sh-base)/2-12*mm,'SUPPORT ARRIERE')
note(c,'Plier la base vers l avant pour former le pied.',18*mm,30*mm)
note(c,'Coller la languette sur le dos du panneau arriere.',18*mm,22*mm)
note(c,'Assembler ensuite le panneau arriere avec la boite avant.',18*mm,14*mm)
c.save(); print(OUT)
