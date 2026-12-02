"""Hand-built landscapes on a 144 × 76 pixel grid. No antialiasing."""
from PIL import Image, ImageDraw
import random, math

SIZE = (144, 76)
BIOMES = ('garden','forest','shrine','dojo','street','rooftop','school','stage','arena','harbor','desert','snow','ruin','orbit','station','court')
def mix(a,b,q):
    def rgb(v):
        if isinstance(v,str): return tuple(int(v.lstrip('#')[i:i+2],16) for i in (0,2,4))
        return v
    return tuple(int(l+(r-l)*q) for l,r in zip(rgb(a),rgb(b)))

def render(biome,variant=0):
    rnd=random.Random(532+BIOMES.index(biome)*1723+variant*351)
    im=Image.new('RGB',SIZE);d=ImageDraw.Draw(im)
    rec=d.rectangle;line=d.line;poly=d.polygon;oval=d.ellipse
    def tile(x,y,w,h,fill,edge=None):rec((x,y,x+w-1,y+h-1),fill,outline=edge)
    def grass(y,a,b):
        tile(0,y,144,76-y,a)
        for i in range(200):
            x=rnd.randrange(144);py=rnd.randrange(y,76);line((x,py,x+rnd.randrange(1,4),py),fill=mix(a,b,rnd.uniform(.15,.6)))
        for i in range(22):
            x=rnd.randrange(144);py=rnd.randrange(y,76);line([(x,py-1),(x+1,py),(x+2,py-2)],fill=b)
    def peak(base,top,light,shadow):
        x=-25
        while x<160:
            w=rnd.randrange(15,35);h=rnd.randint(4,13);px=x+w//2
            poly([(x,base),(px,top-h),(x+w+7,base)],fill=shadow)
            poly([(x,base),(px,top-h),(px-2,top-h+4),(px+3,top-h+7),(px-1,top-h+10),(px+5,base)],fill=light);x+=w-5
    def pine(x,y,s,c1,c2):
        tile(x-1,y-s//4,2,max(1,s//4),'#514643')
        for j in range(3):
            w=int(s*(.13+j*.065));t=y-s+int(j*s*.18)
            poly([(x,t),(x-w,t+s*.38),(x+w,t+s*.38)],fill=c2)
            poly([(x,t),(x-w,t+s*.38),(x-1,t+s*.32)],fill=c1)
    def tree(x,y,r=12):
        tile(x-2,y-r,4,r,'#68503e')
        for dx,dy,sz in [(0,0,r),(-r//2,1,r*.7),(r//2,0,r*.8),(0,-r//3,r*.8)]:
            oval((x+dx-sz,y-r+dy-sz,x+dx+sz,y-r+dy+sz),fill='#46634c')
            oval((x+dx-sz,y-r+dy-sz,x+dx+sz-2,y-r+dy+sz-3),fill='#699265')
        for i in range(r*2):
            dx=rnd.randrange(-r,r);dy=rnd.randrange(-r,r)
            if dx*dx+dy*dy<r*r:tile(x+dx,y-r+dy,2,1,'#8ea96c')
    def clouds():
        for i in range(6):
            x=rnd.randrange(-18,139);y=rnd.randrange(4,22);w=rnd.randrange(9,27)
            tile(x,y,w,2,'#e1eae1');tile(x+2,y-2,w//2,3,'#f9f2d8');tile(x+w//2,y-3,w//3,4,'#f9f2d8')
    def skyline(ground,far,front):
        for k,(ink,step) in enumerate([(far,7),(front,12)]):
            for x in range(-4,150,step):
                h=rnd.randint(7,26)+k*5;w=rnd.randint(5,step+3);tile(x,ground-h,w,h,ink)
                if rnd.randrange(2):tile(x+1,ground-h-3,2,4,ink)
                for xx in range(x+2,x+w-1,3):
                    for yy in range(ground-h+3,ground-1,5):
                        if rnd.randrange(4)==0:tile(xx,yy,1,2,'#d3b99b' if k else '#b8aea0')
    def fence(y,left=0,right=144):
        line((left,y,right,y),'#b5a787');line((left,y+3,right,y+3),'#877b65')
        for x in range(left,right,10):tile(x,y-2,2,9,'#8a7861');tile(x,y-2,1,8,'#bcaa83')
    def paving(y,a,b):
        tile(0,y,144,76-y,a)
        for j in range(y+1,76,5):
            line((0,j,144,j),fill=b)
            for x in range((j%2)*8,145,17):line((x,j,x-1,j+5),fill=b)
    sky1,sky2=('#759ab5','#d0dfc6')
    if biome in ('stage','orbit','station','ruin'):sky1,sky2=('#181d35','#4f536b')
    if biome in ('street','rooftop','shrine','harbor'):sky1,sky2=('#8295ba','#f0c8a6')
    if biome=='snow':sky1,sky2=('#8196b6','#dce7ed')
    if biome=='desert':sky1,sky2=('#adb2b3','#f1cc9a')
    if variant==1:sky1=mix(sky1,'#917ca9',.22);sky2=mix(sky2,'#e4b492',.2)
    if variant==2:sky1=mix(sky1,'#55797a',.19);sky2=mix(sky2,'#afd6d5',.19)
    for yy in range(76):line((0,yy,143,yy),mix(sky1,sky2,min(1,yy/40)))
    if biome in ('garden','forest','snow','shrine','desert','harbor','arena'):
        clouds();peak(43,32,'#a2b8a3','#99aea5');peak(47,38,'#799c89','#6f8d86')
    if biome=='garden':
        for x in range(0,145,8):tree(x,49,rnd.randrange(5,9))
        grass(49,'#94ae6c','#5e8852');poly([(-4,76),(11,62),(62,53),(151,53),(118,60),(74,65),(68,76)],fill='#c8b38b')
        for i in range(110):
            x=rnd.randrange(144);y=rnd.randrange(54,76)
            if im.getpixel((x,y))==(200,179,139):d.point((x,y),fill='#ab9d7a')
        fence(45);tree(12,60,13);tree(138,57,11)
        for x,y in [(12,67),(21,61),(121,64),(110,70),(5,74),(131,60)]:
            tile(x,y,1,3,'#568353');tile(x-1,y-1,3,2,'#e2a8ac');d.point((x,y),fill='#f4d394')
    elif biome=='forest':
        for x in range(-2,146,6):pine(x,48,rnd.randrange(10,23),'#728c77','#5c7969')
        grass(46,'#719066','#536f56');poly([(5,76),(39,63),(69,56),(96,49),(107,49),(86,60),(88,65),(45,76)],fill='#b5aa7f')
        for x in [-2,9,23,125,138,146]:pine(x,rnd.randrange(54,64),rnd.randrange(27,49),'#517a61','#375c50')
        for i in range(18):
            x=rnd.choice([rnd.randrange(1,33),rnd.randrange(110,143)]);y=rnd.randrange(58,76)
            poly([(x,y),(x+2,y-2),(x+6,y-2),(x+8,y),(x+6,y+1)],fill='#8e9e8b')
    elif biome=='shrine':
        for x in range(-5,149,11):tree(x,49,rnd.randrange(6,12))
        grass(48,'#899269','#687852');poly([(13,76),(55,46),(87,46),(132,76)],fill='#c0b7a6')
        for y in range(50,76,4):line((50-(y-50),y,90+(y-50),y),fill='#a19a93')
        for x in [9,39]:tile(x,23,5,34,'#a95142');tile(x+1,23,1,34,'#d67b59');tile(x,53,5,5,'#534e48')
        poly([(3,20),(48,20),(50,17),(49,22),(4,24)],fill='#494852');tile(5,23,42,3,'#b25642');tile(8,31,37,3,'#b75f49')
        for x in [16,119]:
            tile(x,48,4,16,'#7b827a');tile(x-3,49,10,2,'#636b68');tile(x-2,42,8,7,'#999e8a');tile(x,44,4,3,'#ecd4a2');poly([(x-4,43),(x+2,37),(x+8,43)],fill='#6a726b')
    elif biome in ('street','rooftop'):
        skyline(47,'#abb0bb','#808c9b')
        if biome=='rooftop':
            paving(47,'#a9a8ad','#93969e');tile(0,43,144,5,'#a0a6af');tile(0,43,144,1,'#d6d1be')
            for x in range(0,145,16):tile(x,36,1,9,'#6f7988')
            line((0,36,144,36),'#818899');line((0,40,144,40),'#9095a0');tile(3,26,22,19,'#969fac');tile(5,28,15,16,'#788391');tile(4,24,23,3,'#687586')
            for x in [116,127]:tile(x,43,10,7,'#bac0c1');rec((x+1,44,x+8,48),outline='#818b94')
        else:
            paving(51,'#bdada2','#a99e94')
            for x,w in [(0,29),(30,19),(98,23),(122,22)]:
                ht=rnd.randrange(17,33);tile(x,51-ht,w,ht,'#929298');tile(x+2,52-ht,w-4,ht-1,'#d1bba5')
                for wx in range(x+3,x+w-5,7):tile(wx,54-ht,5,7,'#728593');tile(wx,54-ht,2,3,'#b8c6c7')
                tile(x+1,42,w-2,4,'#936e6e');tile(x+2,47,w-4,4,'#6b7077')
            line((0,20,144,13),'#7f7c84');tile(136,5,2,47,'#726b68')
    elif biome=='school':
        tile(0,0,144,48,'#cfccae');tile(0,35,144,13,'#abaf9a')
        for x in [7,31,55,79,103,127]:
            tile(x,4,16,24,'#777f7a');tile(x+1,5,14,22,'#bfd8db');tile(x+2,7,5,9,'#d8e4df');line((x+8,5,x+8,27),'#a7b0a2');line((x,16,x+16,16),'#8c9a94')
        tile(0,29,144,2,'#a6a58f');tile(0,46,144,4,'#767e72')
        paving(50,'#c7b494','#ab9a7f')
        for x in [6,23,109,128]:tile(x,39,17,3,'#ad865d');tile(x+1,42,2,11,'#867f70');tile(x+13,42,2,10,'#898071')
        tile(94,7,3,39,'#b7b59b');tile(117,4,15,12,'#d5d0b6')
    elif biome=='dojo':
        tile(0,0,144,47,'#9e8871')
        for x in range(-6,145,22):
            tile(x,4,20,32,'#c9bea0')
            for q in [6,13]:tile(x+q,4,1,32,'#aa9e87')
            for y in range(10,36,7):tile(x,y,20,1,'#aa9e87')
        for x in [6,42,101,135]:tile(x,0,4,48,'#786357');tile(x,0,1,47,'#a88c71')
        paving(47,'#b49a73','#9d8263');tile(0,43,144,5,'#7e675d')
        tile(60,0,25,24,'#ac9876');tile(62,3,21,17,'#ddd2af');tile(68,7,10,2,'#776d60');tile(69,11,6,2,'#776d60')
    elif biome=='stage':
        tile(0,0,144,76,'#242438')
        for i in range(22):
            x=i*7;tile(x,4,5,34,'#302d43');tile(x,4,1,34,'#40394e')
        for x in range(0,144,11):
            line((x,4,x+10,10),'#736377');line((x,10,x+10,4),'#534b60')
        tile(0,3,144,2,'#6e627a');tile(0,10,144,1,'#453f52')
        inks=['#9de0d8','#e99ab2','#c9aff0','#e9ce9c']
        for i,x in enumerate([9,36,107,132]):
            tile(x-2,10,5,4,'#171c2c');tile(x-1,14,3,2,inks[i]);poly([(x,16),(x-12,48),(x+11,48)],fill=mix('#302a40',inks[i],.14))
        tile(47,15,50,18,'#5d4f70');tile(49,17,46,14,'#41374e')
        for x in range(50,93,4):
            hi=2+int(abs(math.sin(x*.55))*7);tile(x,29-hi,2,hi,'#a58baa' if x%3 else '#bc92a6')
        paving(48,'#655568','#51475b');tile(0,46,144,3,'#9b7c86')
        for x in [4,121]:
            tile(x,28,18,22,'#1c1f31');rec((x+1,29,x+16,48),outline='#595064');oval((x+3,32,x+14,43),fill='#303044',outline='#6d6075');oval((x+7,36,x+10,39),fill='#171a29')
        for x in range(6,141,9):tile(x,70,3,1,inks[x%4])
    elif biome in ('arena','court'):
        if biome=='court':
            tile(0,0,144,40,'#a7aaa4')
            for x in range(0,144,16):tile(x,4,13,20,'#c6d3d0');tile(x+2,6,8,6,'#e2e5d9')
        for y in range(30,49,5):
            tile(0,y,144,5,'#929f9c');tile(0,y+3,144,2,'#647778')
            for x in range(1,143,5):tile(x,y+1,3,2,rnd.choice(['#a2b3a6','#a8c1c3','#d1ad9f','#858fa2']))
        if biome=='arena':
            grass(49,'#7fa16b','#658b57');line([(0,73),(32,56),(111,56),(143,73)],fill='#dce0bb');line((70,52,70,76),'#dce0bb')
        else:
            paving(49,'#bd9c77','#b38e69');line([(0,72),(28,55),(115,55),(143,72)],fill='#ecddbc');oval((58,56,85,67),outline='#e3d5b8')
    elif biome=='harbor':
        tile(0,40,144,23,'#7aa5af');grass(60,'#b9af88','#a19671')
        for i in range(85):
            x=rnd.randrange(143);y=rnd.randrange(42,61);tile(x,y,rnd.randrange(1,7),1,'#a0c3bf')
        poly([(0,59),(125,55),(145,67),(0,73)],fill='#9b846d')
        for x in range(-4,143,9):line((x,58,x+8,72),'#756a60')
        for x,y in [(6,61),(112,58),(139,64)]:tile(x,y-7,3,10,'#796b60');tile(x,y-7,3,1,'#cac1a0')
        for x in [24,107]:poly([(x,41),(x+4,44),(x+16,44),(x+21,40)],fill='#8b7d77');poly([(x+12,24),(x+11,38),(x+2,38)],fill='#e6d7b6');tile(x+12,24,1,18,'#897b74')
    elif biome=='desert':
        peak(48,42,'#c59b79','#b4886f');grass(48,'#d8bc8a','#bea16f')
        for x,y in [(7,58),(20,54),(128,63)]:poly([(x-3,y),(x-2,y-6),(x+3,y-9),(x+8,y-7),(x+10,y)],fill='#a98a72');line((x-2,y-5,x+4,y-8),'#d8b692')
    elif biome=='snow':
        for x in range(-6,146,8):pine(x,47,rnd.randrange(9,20),'#a4c0bb','#78999e')
        grass(48,'#e0e7df','#b9ced2')
        for x in [2,17,123,140]:pine(x,rnd.randrange(54,61),rnd.randrange(24,39),'#c4d4cd','#7f9b9c')
        for i in range(60):d.point((rnd.randrange(144),rnd.randrange(67)),fill='#eff2e6')
    elif biome=='ruin':
        for x in range(-10,144,17):
            h=rnd.randrange(13,34);tile(x,47-h,13,h,'#615a70');tile(x+2,47-h+2,10,5,'#746b7c')
        paving(48,'#827987','#6d677a')
        for x in [9,120]:tile(x,20,9,31,'#81798b');tile(x+2,21,2,29,'#a098a5');tile(x-2,17,13,4,'#958c9b');tile(x-2,49,13,3,'#695f74')
        for x,y in [(26,48),(131,61),(15,65)]:
            poly([(x,y),(x-3,y-5),(x-1,y-10),(x+2,y-6)],fill='#a4bfc4');poly([(x,y),(x+1,y-8),(x+5,y-10),(x+4,y-3)],fill='#81a2b1')
    elif biome in ('orbit','station'):
        for i in range(130):
            x=rnd.randrange(144);y=rnd.randrange(42);d.point((x,y),fill=rnd.choice(['#a5b6c4','#ece8d9','#8794b1']))
        oval((91,4,120,33),fill='#8b98ac');oval((90,4,115,28),fill='#b0b7b8');line([(86,28),(100,27),(123,18)],fill='#bfb2a3',width=2)
        if biome=='station':
            for x in [3,33,105,139]:poly([(x,0),(x+5,0),(x+1,35),(x+4,47),(x,47),(x-5,36)],fill='#5f667d')
            tile(0,37,144,3,'#778199');tile(0,40,144,8,'#414a61')
            for x in range(5,143,11):tile(x,42,5,1,'#94bdc6')
        else:peak(49,43,'#666a89','#505875')
        paving(48,'#7d8094','#666c80')
        for x in [9,121]:
            poly([(x,51),(x+10,48),(x+14,51),(x+14,57),(x,57)],fill='#565d73');tile(x+2,54,6,1,'#b0d4d6')
    return im
