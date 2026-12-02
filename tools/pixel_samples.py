"""Four hand-directed approval scenes. Run independently of the collection build."""
from pathlib import Path
from PIL import Image,ImageDraw
import random, math

OUT=Path(__file__).resolve().parents[1]/'dist/art'
W,H=144,76

def rgb(s):return tuple(int(s[i:i+2],16) for i in (1,3,5))
def blend(a,b,n):return tuple(int(v+(q-v)*n) for v,q in zip(rgb(a),rgb(b)))

class Map:
    def __init__(self,seed,ground):
        self.g=Image.new('RGB',(W,H),ground);self.p=ImageDraw.Draw(self.g);self.rand=random.Random(seed)
        self.tileground(ground)
    def tileground(self,col):
        for y in range(-4,H,4):
            for x in range(-4,W,4):
                if self.rand.randrange(4)==0:self.p.rectangle([x,y,x+3,y+3],fill=blend(col,self.rand.choice(['#e4d69b','#465541']),self.rand.uniform(.04,.1)))
        for i in range(410):
            x=self.rand.randrange(W);y=self.rand.randrange(H)
            self.p.line((x,y,x+self.rand.randrange(0,3),y),fill=blend(col,self.rand.choice(['#f1e7be','#63705c']),.14))
    def dirt(self,points,a,b,border):
        self.p.polygon(points,fill=border)
        for y in range(H):
            for x in range(W):
                if self.g.getpixel((x,y))==rgb(border):
                    if x>0 and y>0 and self.g.getpixel((x-1,y))!=rgb(border) and self.rand.randrange(4)==0:continue
                    if self.rand.randrange(7)==0:self.g.putpixel((x,y),blend(a,b,self.rand.uniform(.25,.75)))
                    else:self.g.putpixel((x,y),rgb(a))
    def cobbles(self,x,y,w,h,a,b):
        self.p.rectangle((x,y,x+w-1,y+h-1),fill=a)
        for yy in range(y,y+h,5):
            self.p.line((x,yy,x+w-1,yy),fill=b)
            for xx in range(x+(4 if yy%2 else 0),x+w,9):
                self.p.line((xx,yy,xx,yy+3),fill=b)
    def flower(self,x,y,col):
        self.p.line([(x-2,y),(x,y+2),(x+2,y)],fill='#608253')
        self.p.rectangle([x-1,y-2,x+1,y],fill=col);self.p.point((x,y-1),fill='#f1d492')
    def grass(self,x,y,dark,light):
        self.p.line([(x,y),(x+1,y+2),(x+3,y-1)],fill=dark);self.p.point((x+4,y),fill=light)
    def tufts(self,col,n):
        for i in range(n):
            x=self.rand.randrange(W-5);y=self.rand.randrange(H-4)
            if self.g.getpixel((x,y))==rgb(col):self.grass(x,y,blend(col,'#356341',.35),blend(col,'#e2dba2',.4))
    def tree(self,x,y,scale=1,colors=None):
        # Clusters of stepped pixels describe the crown from above; only a little trunk is visible.
        palettes=[('#577457','#709467','#8aa777','#a6b880'),('#587a5c','#749b67','#8eaf77','#a5bc86')]
        sh,mid,lit,hi=colors or self.rand.choice(palettes)
        cols={'s':sh,'m':mid,'l':lit,'h':hi,'t':'#776c50','d':'#697d58'}
        stamp(self.g,[
        '     llm    ','   lllhllm  ','  lhhllllmm ',' lllllllmlms',
        ' lhlmllmmlms','lllmlmmlmmms','lllmllmmmms ',' lmmlmmmmmss',
        '  mmmmsmmss ','   mmsssss  ','     ttdd   ','     ttddd  '],cols,x,y,scale)
    def bush(self,x,y,col='#77955c'):
        stamp(self.g,['  aaab ',' abaabb','aaabbcc',' abcccd'],{'a':col,'b':blend(col,'#6d8057',.45),'c':blend(col,'#435f45',.5),'d':'#8d996b'},x,y,1)
        for j in [2,4]:self.p.point((x+j,y+1),fill=blend(col,'#cfce84',.5))
    def rock(self,x,y):
        stamp(self.g,['   aa ',' aabbc','abbccc',' cccdd'],{'a':'#c2bda6','b':'#aaa995','c':'#959987','d':'#8b907d'},x,y,1)
    def fence(self,x,y,length):
        self.p.rectangle((x,y+3,x+length,y+3),fill='#b19170');self.p.rectangle((x,y+4,x+length,y+5),fill='#998665')
        for xx in range(x,x+length,8):
            self.p.rectangle((xx,y+1,xx+2,y+7),fill='#927955');self.p.rectangle((xx,y,xx+1,y+5),fill='#c4ab81')
    def roof(self,x,y,w,h,roof,lip,wall):
        p=self.p;p.rectangle((x+3,y+3,x+w+3,y+h+9),fill='#81836b')
        p.rectangle((x+1,y+3,x+w-1,y+h+7),fill=wall)
        p.rectangle((x,y,x+w,y+h),fill=lip)
        p.rectangle((x+1,y,x+w-1,y+h-2),fill=roof)
        for yy in range(y+2,y+h-1,4):
            p.line((x+1,yy,x+w-1,yy),fill=blend(roof,lip,.42))
            for xx in range(x+(3 if yy%3 else 1),x+w-2,7):
                p.line((xx,yy,xx-1,yy-2),fill=blend(roof,'#e1d4aa',.25))
        p.rectangle((x,y-1,x+w,y+1),fill=blend(roof,'#e4d9cc',.4));p.rectangle((x-1,y+h-1,x+w+1,y+h),fill=lip)
        for xx in [x+5,x+w-9]:
            p.rectangle((xx,y+h+2,xx+4,y+h+5),fill='#767c73');p.point((xx+1,y+h+2),fill='#bfd1c4')
        p.rectangle((x+w//2-2,y+h+2,x+w//2+2,y+h+7),fill='#736953')
    def lamp(self,x,y):
        self.p.rectangle((x,y+4,x+1,y+10),fill='#81816d');self.p.rectangle((x-1,y,x+2,y+4),fill='#737769');self.p.rectangle((x,y+1,x+1,y+3),fill='#f3db9b')

def stamp(g,rows,col,x,y,s=1):
    p=ImageDraw.Draw(g)
    for yy,row in enumerate(rows):
        for xx,v in enumerate(row):
            if v in col:p.rectangle((x+xx*s,y+yy*s,x+xx*s+s-1,y+yy*s+s-1),fill=col[v])

def character(m,key):
    ink='#3c3841';skin='#edc39e'
    designs={
      'kasumi':(
        ['  h   h  ',' hhhlhhh ',' hhlhhhhh',' hfhnfhfh',' hfsffsf ','  ffff   ','  prrp   ',' gpprag  ','  pppp   ','  bb bb  '],
        {'h':'#755343','l':'#9c735b','n':'#6c493b','f':skin,'s':ink,'p':'#b97087','r':'#e8d6b9','b':'#554859','g':'#ead0ae','a':'#c24c50'}),
      'tanjiro':(
        ['   hh h  ',' hhhhlhh ',' hhhlhhhh',' hffhnffh',' hfsffs f','  fffff  ','  cgcgc  ',' fgcgcf  ','  ggcgg  ','  bb bb  '],
        {'h':'#553e43','l':'#865550','n':'#b16a5c','f':skin,'s':ink,'c':'#414d49','g':'#57957d','b':'#463e43'}),
      'conan':(
        ['    h    ',' hh hhhh ','  hhhlhhh',' hhhhlhhh',' hfhhffhh',' hsnnsnfh','  fffff  ','  ubrru  ',' fuubbuf ','  bb bb  '],
        {'h':'#4b4144','l':'#776055','f':skin,'s':'#393d47','n':'#9c9c96','u':'#546f91','b':'#414c5b','r':'#b96660'}),
      'pikachu':(
        [' b    b  ',' by  yb  ','  yyyy   ','  yyyy  y',' ys yy sy','  ryyryy ','   yyy y ','  yyyy y ','  yybyy  ','  oo oo  '],
        {'b':'#493e3f','y':'#e6c453','s':'#433e3d','r':'#c97754','o':'#bda057'})}
    rows,colors=designs[key]
    if key=='pikachu':
        rows=[' b    b  ',' by  yb  ','  yyyy   ',' yyyyyy y',' ys ysyyy','  ryyr y ','   yyy y ','  yyyyb  ','  yyyyy  ','  oo oo  ']
    p=m.p;p.ellipse((62,59,84,63),fill='#8e886b' if key in ('conan','kasumi') else '#879365')
    stamp(m.g,rows,colors,63,42,2)

def kasumi():
    m=Map(131,'#a1b77e');p=m.p
    m.dirt([(0,27),(41,27),(50,33),(85,33),(96,27),(144,27),(144,38),(99,38),(86,47),(83,76),(62,76),(65,44),(49,43),(37,38),(0,38)],'#c5b498','#a2947e','#b5aa8b')
    m.tufts('#a1b77e',105)
    m.roof(-4,-5,43,20,'#819897','#657e80','#caba97');m.roof(100,-8,43,20,'#a3858d','#806c78','#d4bc9a')
    m.fence(44,17,49)
    for x,y in [(43,10),(83,6),(88,9),(4,41),(20,42),(123,41),(136,45),(50,66),(132,70)]:m.bush(x,y)
    m.cobbles(4,48,34,14,'#c5bca0','#b2aa91')
    for xx in (9,23):
        p.rectangle((xx,49,xx+10,50),fill='#886f5e');p.rectangle((xx,50,xx+10,52),fill='#b09770');p.rectangle((xx+1,53,xx+1,54),fill='#827b68');p.rectangle((xx+8,53,xx+8,54),fill='#827b68')
    for x,y in [(6,13),(55,3),(88,12),(118,48),(137,54),(2,60)]:m.tree(x,y)
    for i in range(10):m.flower(99+(i%5)*4,51+(i//5)*4,'#d194a6')
    m.lamp(53,24);character(m,'kasumi');return m.g

def tanjiro():
    m=Map(267,'#91a574')
    m.dirt([(0,44),(28,44),(50,35),(67,27),(71,21),(64,0),(87,0),(90,20),(85,36),(74,44),(85,51),(144,58),(144,76),(94,68),(67,62),(49,59),(28,62),(0,63)],'#c1aa83','#aa936f','#ac9e7b')
    m.tufts('#91a574',120)
    for x,y in [(7,1),(23,-1),(38,6),(49,2),(99,-2),(106,4),(131,1),(4,24),(19,24),(122,21),(133,31),(14,64),(3,61),(38,66)]:
        m.tree(x,y,1,colors=('#736a50','#a78052','#bd935d','#c5aa75') if x%2==0 else None)
    m.roof(107,2,26,11,'#737c78','#5d6969','#b7ab89');m.fence(95,29,26)
    # The shrine's vermilion gate, seen from above; stage objects never dominate the little traveler.
    p=m.p
    for x in [64,87]:p.rectangle((x,8,x+2,17),fill='#aa654d');p.rectangle((x,16,x+2,18),fill='#756c5b')
    p.rectangle((61,7,93,8),fill='#695c50');p.rectangle((62,8,92,10),fill='#b87553');p.rectangle((64,12,90,13),fill='#b17756')
    for x,y in [(17,40),(102,43),(109,48),(42,62),(125,54),(132,55)]:m.rock(x,y)
    for x,y in [(39,27),(21,17),(98,45),(117,34),(4,50),(31,69)]:m.bush(x,y)
    character(m,'tanjiro');return m.g

def conan():
    m=Map(38,'#bcb6a1');p=m.p
    m.cobbles(0,0,144,76,'#bcb8a8','#afa998')
    # A quiet back lane with small garden plots, rather than a horizon of apartment blocks.
    p.polygon([(0,34),(48,34),(61,40),(89,40),(104,29),(144,29),(144,39),(108,39),(92,51),(83,53),(84,76),(61,76),(61,52),(45,46),(0,46)],fill='#b2ac9d')
    for i in range(160):
        x=m.rand.randrange(144);y=m.rand.randrange(76)
        if m.g.getpixel((x,y))==rgb('#b2ac9d'):p.point((x,y),fill='#aca698')
    m.roof(-6,-5,45,21,'#818b9b','#626d7e','#ccbea6');m.roof(72,-8,30,16,'#9c948c','#777675','#c6baa3')
    m.roof(109,42,40,19,'#b09380','#8b786b','#d2bda0')
    for a,b,w,h in [(42,2,23,25),(7,52,30,19),(108,2,31,16)]:
        p.rectangle((a,b,a+w,b+h),fill='#a29a82');p.rectangle((a+1,b+1,a+w-1,b+h-1),fill='#9eac86')
    for x,y in [(45,1),(52,10),(110,1),(122,2),(11,51),(21,57)]:m.tree(x,y)
    for x,y in [(38,18),(12,65),(133,14),(64,13)]:m.bush(x,y)
    m.lamp(38,24);m.lamp(103,64)
    # Small red mailbox and lane markings.
    p.rectangle((97,21,99,27),fill='#898277');p.rectangle((95,18,101,23),fill='#af7766');p.rectangle((96,19,100,19),fill='#765f58')
    for x in [2,10,18]:p.rectangle((x,36,x+3,42),fill='#d2cbb8')
    character(m,'conan');return m.g

def pikachu():
    m=Map(104,'#9bb674');p=m.p
    m.dirt([(-3,53),(20,50),(35,40),(59,37),(97,38),(108,28),(115,27),(144,26),(144,38),(119,39),(109,45),(101,53),(81,55),(80,75),(66,75),(66,54),(41,52),(25,61),(0,66)],'#ccbd8a','#b2a577','#b1ae7e')
    # Pond tiles and tiny short wavelets.
    pond=[(-2,1),(24,1),(35,6),(42,13),(42,20),(36,24),(24,25),(18,30),(-2,30)]
    p.polygon(pond,fill='#809f87');p.polygon([(-2,1),(23,1),(33,6),(39,13),(39,19),(34,22),(23,23),(17,27),(-2,27)],fill='#85b2ba')
    for i in range(30):
        x=m.rand.randrange(40);y=m.rand.randrange(28)
        if m.g.getpixel((x,y))==rgb('#85b2ba'):p.line((x,y,x+m.rand.randrange(2,5),y),fill='#a7c9c7')
    for x,y in [(48,-2),(56,8),(66,1),(94,-2),(112,4),(132,7),(0,36),(12,35),(125,42),(134,52),(0,62),(18,66),(26,65)]:m.tree(x,y)
    m.tufts('#9bb674',140)
    for x,y in [(46,27),(104,16),(112,62),(50,70),(121,67),(18,43),(117,20)]:m.bush(x,y)
    for i in range(9):m.flower(85+(i%3)*5,59+(i//3)*3,'#dec780')
    for x,y in [(27,31),(43,21),(108,51),(7,57)]:m.rock(x,y)
    character(m,'pikachu');return m.g

if __name__=='__main__':
    OUT.mkdir(parents=True,exist_ok=True)
    proof=Image.new('RGB',(576,304),'#ede8dc')
    for i,(name,fn) in enumerate([('kasumi',kasumi),('tanjiro',tanjiro),('conan',conan),('pikachu',pikachu)]):
        im=fn();im.save(OUT/(name+'.png'),optimize=True);proof.paste(im.resize((288,152),Image.Resampling.NEAREST),(i%2*288,i//2*152))
    proof.save('/tmp/nexus-four-samples.png')
