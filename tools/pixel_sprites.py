"""Low resolution, layered character drawing. Each limb and highlight lands on an integer pixel."""
import random
from PIL import Image,ImageDraw
from pixel_scenes import mix
from pixel_traits import seed
SIZE=56
INK='#34313d'
def build(c,t,poke=None):
    a=Image.new('RGBA',(SIZE,SIZE));d=ImageDraw.Draw(a)
    rng=random.Random(seed(c['id']));r=d.rectangle;p=d.polygon;l=d.line;o=d.ellipse
    def box(x,y,w,h,col):r((x,y,x+w-1,y+h-1),fill=col)
    def shape(points,col,outline=INK):p(points,fill=col,outline=outline)
    def circ(bounds,col,edge=INK):o(bounds,fill=col,outline=edge)
    hair,coat,style,prop,acc,cloth=[t[s] for s in ('hair','coat','style','prop','acc','outfit')]
    hd=mix(hair,'#292639',.52);hh=mix(hair,'#fbdfb3',.34);hl=mix(hair,'#dfc8bc',.16)
    cd=mix(coat,'#282a40',.48);ch=mix(coat,'#f5e4c0',.31);trim=rng.choice(['#d6b481','#b8b7ae','#c1c5c9','#c5a09a']);pale='#eee4cc'
    skin=rng.choice(['#e6b49b','#edbca5','#ebc6a9','#dca98e']);shadow=mix(skin,'#a47273',.43);light=mix(skin,'#fff0cf',.46)
    eye=t['eye'];darkeye=mix(eye,'#261f3b',.62)
    if poke:
        a.paste(poke,((SIZE-poke.width)//2,52-poke.height),poke);return a
    if style in ('mech','dragon','critter','wolf','bird','horned','slime','mouse','robotcat','lizard'):
        if style=='slime':
            shape([(7,47),(8,40),(17,33),(22,28),(29,27),(37,30),(48,40),(50,47),(44,51),(14,51)],hair);l([(12,40),(20,34),(25,32)],fill=hh,width=2);box(20,40,3,2,hd);box(32,40,3,2,hd)
        elif style=='robotcat':
            circ((15,26,40,49),hair);circ((18,29,37,48),'#f2e9d4');circ((10,4,43,36),hair);circ((12,14,41,34),'#f0e9d7')
            for x in (21,27):circ((x,9,x+7,19),'#f2e9d7');box(x+3,14,2,4,INK)
            circ((24,16,29,21),'#bd504e');l((27,21,27,27),fill=INK);l([(20,26),(23,28),(31,28),(34,25)],fill=INK)
            for x,s in [(17,-1),(36,1)]:
                for yy in [-3,0,3]:l((x,23+yy,x+s*5,23+yy*1.5),fill='#746768')
            box(18,34,19,2,'#b75e58');circ((25,35,30,40),'#dfba5c');circ((10,32,16,40),'#ece5d2');circ((39,33,45,40),'#ece5d2');circ((13,47,26,51),'#ede7d3');circ((28,47,41,51),'#ede7d3')
        elif style=='mech':
            shape([(14,24),(7,18),(5,29),(12,37),(16,35)],ch);shape([(37,24),(46,17),(48,29),(43,37),(37,35)],ch)
            for x in [16,31]:shape([(x,32),(x+8,32),(x+7,46),(x+9,49),(x+8,51),(x-2,51),(x,44)],cd);box(x+1,36,4,7,ch)
            shape([(15,24),(22,21),(35,22),(39,28),(35,37),(19,37)],coat);box(21,25,13,5,cd);box(23,26,8,2,'#c88367')
            shape([(17,13),(21,6),(33,6),(39,13),(36,23),(27,26),(18,21)],'#d6d4c9');shape([(17,5),(27,13),(39,3),(35,13),(28,17),(21,13)],'#d7b863')
            box(20,17,6,2,'#90d3ba');box(29,17,6,2,'#90d3ba');box(26,20,4,3,'#aa6c68')
        else:
            b=hair
            # A front-facing torso and a broad side-facing tail make the species silhouettes legible.
            if style in ('lizard','dragon'):
                shape([(32,36),(44,37),(46,33),(47,27),(50,34),(49,41),(44,46),(35,46)],b)
            if style=='dragon':
                for x,sg in [(17,-1),(34,1)]:
                    shape([(x,39),(x+sg*11,34),(x+sg*14,19),(x+sg*6,24),(x+sg*5,21),(x,29)],cd)
                    l((x,35,x+sg*11,24),fill=ch)
            if style=='bird':
                shape([(15,32),(7,20),(8,35),(16,44)],hd);shape([(36,33),(46,18),(45,34),(38,44)],hd)
            circ((15,24,41,49),b);circ((20,33,36,47),hh,None)
            if style in ('wolf','mouse','critter','horned'):
                for x,q in [(16,-1),(34,1)]:shape([(x-2,22),(x+q*4,6 if style=='mouse' else 10),(x+7,22)],b);l((x,17,x+q*2,12),fill='#c69ca2',width=2)
            if style=='lizard':shape([(17,25),(18,13),(24,18),(27,8),(34,19),(40,16),(39,30)],hd)
            circ((12,16,42,36),b)
            for x in (19,32):box(x,24,3,5,INK);d.point((x,24),fill=pale)
            if style=='bird':shape([(24,27),(32,27),(27,32)],'#dbb46f')
            else:box(25,29,4,2,hd);l([(24,32),(26,33),(29,32)],fill=INK)
            if style=='horned':
                shape([(16,19),(16,8),(21,14),(22,19)],pale);shape([(33,18),(39,8),(38,19)],pale)
            if style=='mouse':circ((13,29,18,32),'#ce7565',None);circ((35,29,40,32),'#ce7565',None)
            for x in (13,31):circ((x,46,x+10,51),hd);box(x+3,49,5,1,hh)
            l([(16,22),(18,20),(21,19)],fill=hh,width=2)
        return a
    # Back hair, capes and scabbards sit behind the face and arms.
    tail=style.lower().replace('-','').replace('_','')
    if 'twin' in tail or tail in ('odango','doubles','twin'):
        for x,s in [(15,-1),(36,1)]:
            circ((x-3,10,x+4,19),hair);shape([(x,14),(x+s*4,15),(x+s*7,34),(x+s*3,40),(x+s*3,35),(x,29)],hair);l((x+s*2,18,x+s*4,28),fill=hl)
    if tail in ('long','hime','longside','braid','sidebun','longstraight','longwavy','wavy','curly','longwave') or ('long' in tail):
        shape([(17,12),(36,12),(39,22),(38,30),(42,37),(39,39),(34,35),(35,39),(29,37),(20,38),(16,40),(16,36),(12,38),(14,28)],hd)
        l([(16,20),(15,31),(14,35)],fill=hl,width=2);l([(36,22),(36,29),(39,35)],fill=hair,width=2)
    if 'pony' in tail or tail=='updo':
        circ((33,7,41,15),hair);shape([(36,11),(42,14),(43,24),(41,30),(44,32),(38,32),(36,26),(37,20),(34,17)],hair);l((40,16,40,24),fill=hh);box(35,11,4,2,trim)
    if cloth in ('cloak','longcoat','haori','trench','kimono','check','robe'):
        shape([(20,28),(34,28),(39,41),(42,46),(35,44),(29,46),(21,44),(13,46),(16,38)],cd)
        l([(20,30),(15,43),(20,41)],fill=ch)
    if prop in ('sword','swords','greatsword'):shape([(34,39),(43,19),(45,17),(43,24),(38,40)],'#747d88')
    # Shoes, lower legs, and the layered costume.
    pants=cd if cloth not in ('skirt','dress','sailor','miko') else '#5c5665'
    stance=rng.choice([0,0,1,2]);tilt=1 if stance==2 else 0
    for x,sy,sg in [(20-tilt,37,-1),(29+tilt,38,1)]:
        shape([(x,sy),(x+6,sy),(x+5,47),(x+6+sg,49),(x+3+sg,51),(x-1+sg,51),(x,47)],pants)
        col=skin if cloth in ('skirt','dress','sailor','miko','jersey') else mix(pants,coat,.3)
        box(x+1,41,4,4,col);box(x+1,45,4,2,ch if cloth=='jersey' else mix(pants,'#dad1c9',.35))
        shape([(x-1,48),(x+5,48),(x+7 if sg==1 else x+5,51),(x-2 if sg==-1 else x,51)],'#4d4550');box(x,50,4,1,'#98867f')
    shape([(21,26),(32,26),(36,31),(35,40),(32,42),(21,42),(17,39),(18,31)],coat)
    l([(19,32),(19,38),(22,39)],fill=ch);box(32,32,2,7,cd)
    if cloth in ('dress','skirt','sailor','band','miko'):
        shape([(19,35),(35,35),(39,42),(33,43),(29,42),(26,44),(20,42),(15,43)],coat if cloth=='dress' else cd)
        for x in (19,24,31,35):l((x,37,x-1,41),fill=ch)
        l([(18,41),(21,41),(23,42),(27,41),(29,42),(34,41),(37,41)],fill=trim)
    if cloth in ('kimono','gi','robe','haori','check','miko'):
        shape([(21,27),(27,31),(31,27),(34,28),(27,36),(18,30)],pale if cloth in ('kimono','miko') else ch)
        l((20,29,29,35),fill=cd);box(19,36,16,3,trim);box(25,36,4,2,cd)
    elif cloth in ('suit','uniform','sailor','band','skirt'):
        shape([(20,27),(33,27),(28,33),(26,34)],pale)
        if cloth in ('skirt','sailor'):shape([(22,31),(27,32),(31,30),(32,33),(28,34),(26,37),(25,34),(22,34)],'#ab6168')
        else:shape([(26,30),(28,30),(29,35),(27,37),(26,35)],trim)
        for y in [36,38]:d.point((30,y),fill=ch)
    elif cloth=='armor':
        shape([(18,27),(24,29),(27,28),(32,29),(36,27),(35,34),(28,36),(21,34)],'#adb4b8')
        l([(21,30),(26,32),(32,31)],fill='#e7e4d5');box(22,37,11,2,trim)
    elif cloth=='vest':
        shape([(23,27),(30,27),(31,37),(22,37)],skin);box(19,38,16,2,trim)
    elif cloth=='jersey':
        l([(19,28),(23,29),(26,31),(30,28),(34,28)],fill=pale);box(25,33,2,5,pale);box(29,33,2,5,pale)
    elif cloth=='fur':
        for x in range(17,35,4):shape([(x,38),(x+4,38),(x+1,44)],coat,None)
    else:
        box(26,29,1,10,trim);box(19,39,14,2,cd);box(25,38,4,2,trim)
    if cloth=='check':
        for x in range(16,37,3):
            for yy in range(31,42,3):
                if (x//3+yy//3)%2==0:box(x,yy,2,2,'#36494b')
    if acc=='triangle':
        for x,y in [(17,31),(33,34),(20,38),(34,40)]:shape([(x,y),(x+2,y),(x+1,y+2)],pale,None)
    # Arms are posed to support instruments, staves, books, or a relaxed stance.
    armed=prop not in ('none','','satchel','cup')
    shape([(18,28),(21,30),(20,36),(17,39),(14,37),(15,32)],coat)
    shape([(35,28),(38,30),(39,34 if armed else 37),(36,37 if armed else 39),(33,34)],coat)
    box(15,35,4,3,ch);box(34,34,4,2,cd)
    circ((15,36,19,40),skin);circ((34,34 if armed else 37,38,38 if armed else 41),skin)
    if cloth=='armor':
        shape([(15,29),(18,26),(22,28),(20,32),(15,32)],'#a8afb5');shape([(32,28),(35,26),(39,29),(38,32),(33,31)],'#b8bdc0')
    # Face and ears are shaded separately from the overlaid bangs.
    circ((14,16,20,24),shadow);circ((34,16,40,24),shadow)
    shape([(17,13),(21,9),(32,9),(36,13),(37,18),(36,23),(32,27),(26,28),(21,26),(17,23),(16,17)],skin)
    shape([(17,17),(19,18),(20,23),(24,26),(30,27),(25,27),(19,24),(17,22)],shadow,None)
    if acc=='elf':shape([(16,18),(10,15),(11,21),(17,23)],skin);shape([(35,19),(43,14),(41,21),(36,23)],skin)
    for x in [20,30]:
        box(x,18,4,2,INK);box(x+1,20,2,3,darkeye);d.point((x+1,20),fill='#faf2dc');d.point((x+2,22),fill=eye)
        if t['female']:d.point((x-1 if x==20 else x+4,18),fill=INK)
    box(25,23,2,1,shadow);box(26,25,3,1,'#a67071');box(18,22,2,1,'#d99c90');box(34,22,2,1,'#d99c90')
    if tail!='bald':
        if tail in ('spiky','fire','point','shag','shaggy','wild'):
            shape([(14,20),(13,15),(11,15),(14,11),(12,8),(18,9),(17,4),(22,7),(24,2),(28,6),(33,3),(32,7),(37,5),(37,9),(41,9),(38,13),(40,16),(37,22),(34,18),(32,14),(28,18),(27,15),(23,18),(23,14),(18,20),(17,17)],hair)
            l([(16,13),(20,10),(21,8)],fill=hh);l([(27,9),(31,7)],fill=hl);l((34,11,36,10),fill=hh)
        else:
            crown=[(14,18),(14,13),(16,9),(21,6),(27,5),(33,6),(37,9),(39,14),(38,21)]
            if tail in ('bob','hime','bowl','shortbob','straightbob','blunt','straight'):
                fringe=[(38,25),(34,23),(34,16),(32,17),(31,14),(30,17),(22,17),(22,15),(20,17),(18,16),(18,23),(15,25)]
            elif tail in ('side','longside','swept','wavy','longwavy','sidepart'):
                fringe=[(36,24),(33,17),(30,12),(26,16),(22,18),(19,20),(18,24),(15,21)]
            elif tail in ('curly','pompadour','wavybob'):
                fringe=[(38,23),(35,22),(34,16),(31,17),(30,14),(27,16),(25,13),(23,16),(20,16),(18,20),(16,22)]
            else:fringe=[(36,23),(34,18),(32,14),(30,17),(27,15),(25,18),(24,14),(21,17),(19,16),(17,22)]
            shape(crown+fringe,hair)
            l([(16,14),(18,11),(22,9),(27,8)],fill=hh,width=2);l([(27,7),(32,8),(34,9)],fill=hl);l([(36,12),(37,15),(36,18)],fill=hd)
            if tail in ('cropped','pixie','short','kitten'):l((20,12,25,10),fill=hl)
            if tail=='kitty':
                shape([(16,12),(14,4),(21,7)],hair);shape([(30,7),(37,3),(36,13)],hair)
            if tail in ('braid','braided'):
                for q in [0,4,8,12]:circ((34+q//6,21+q,39+q//6,27+q),hair);d.point((36+q//6,23+q),fill=hh)
    if acc=='straw':
        shape([(15,13),(17,6),(21,4),(31,4),(35,7),(37,13)],'#d9bd79');box(16,10,20,3,'#ad5a53');shape([(10,14),(16,12),(38,12),(44,15),(39,17),(14,16)],'#dbc388');l((14,14,38,14),fill='#f0dba2')
    if acc in ('headband','maskband','forehead','blindfold'):
        yy=18 if acc=='blindfold' else 14;box(16,yy,21,4,'#465366' if acc!='blindfold' else '#43404e')
        if acc in ('headband','maskband'):box(22,yy,9,3,'#aab4b6');box(25,yy+1,3,1,'#4b5661')
        if acc=='maskband':shape([(19,22),(28,21),(36,20),(34,25),(27,28),(21,25)],'#515a6a')
    if acc in ('glasses','shades'):
        for x in [18,29]:r((x,18,x+6,22),outline=INK,fill='#6f7385' if acc=='shades' else None)
        l((24,19,29,19),fill=INK)
    if acc=='bamboo':box(20,22,12,4,'#68886b');box(20,23,12,1,'#a8b98a');box(25,22,1,4,'#93a677')
    if acc in ('tiara','star','pin','camera','cube','rose','clips','brooch','butterfly'):
        g={'rose':'#bd707b','star':'#edc775','camera':'#82b8c1','cube':'#69b1c0','butterfly':'#a0b79a','clips':'#b96168'}.get(acc,trim)
        x,y=(33,10) if acc!='tiara' else (25,14);shape([(x,y-2),(x+2,y),(x+4,y),(x+3,y+2),(x+1,y+3),(x,y+2),(x-2,y)],g);d.point((x+1,y),fill=pale)
    if acc in ('bow','ribbon','wing'):
        shape([(12,8),(14,6),(21,10),(24,6),(28,6),(26,12),(21,12),(15,14)],'#b86c7b' if acc!='wing' else pale);box(19,9,4,3,ch)
    if acc in ('ears','cones'):
        for x,sg in [(17,-1),(33,1)]:shape([(x,10),(x+sg*2,2),(x+4,6),(x+4,10)],hair if acc=='ears' else '#504152')
    if acc=='witch':shape([(9,11),(18,9),(24,1),(31,2),(34,9),(44,11),(36,14),(15,14)],'#514b61');box(19,9,15,2,trim)
    if acc=='bonnet':circ((15,3,38,12),pale);l((16,11,36,11),fill=trim)
    if acc=='boar':
        shape([(13,19),(14,10),(12,4),(20,7),(32,7),(39,4),(38,12),(40,19),(37,25),(29,27),(18,25)],'#8b8e9c')
        for ex in [18,31]:box(ex,16,4,3,'#859dad');d.point((ex+2,16),fill=INK)
        circ((22,20,31,25),'#c79999');d.point((25,22),fill=INK);d.point((29,22),fill=INK)
    if acc=='skull':
        circ((15,8,38,27),'#d5ccba');box(18,15,6,5,'#484250');box(30,15,6,5,'#484250');box(25,19,3,3,'#625865')
        l((22,24,32,24),fill='#85766e')
    if acc=='scar':l([(18,14),(20,15),(19,17)],fill='#aa7473')
    if acc=='headset':l([(15,18),(16,10),(21,7),(32,7),(36,11),(37,19)],fill='#4b495a',width=2);box(35,17,4,6,cd)
    # An instrument must read well at a glance, even on a phone.
    if prop in ('guitar','bass'):
        g=rng.choice(['#af6472','#c69b65','#598698','#648d89','#a15a58'])
        if n_is(c,'户山香澄'):g='#b24e57'
        l((17,30,32,40),fill='#776052',width=2)
        shape([(15,38),(17,35),(21,35),(22,37),(25,36),(25,34),(27,35),(28,38),(25,42),(22,45),(19,46),(15,44),(14,41)],g)
        l((22,40,40,28),fill='#443b43',width=3);l((22,39,39,28),fill='#bc9c77')
        box(37,27,5,3,trim);box(17,40,4,2,'#ece0bc');box(20,42,3,1,cd);box(32,32,3,2,skin)
    elif prop in ('violin','viola'):
        shape([(19,33),(18,30),(20,28),(23,29),(26,31),(25,35),(23,37),(21,36)],'#ad7959');l((22,32,34,24),fill='#7a5b4d',width=2);l((16,28,33,37),fill='#e2c99a')
    elif prop in ('keyboard','dj','piano'):
        for x in [18,35]:l((x,40,x-3,51),fill='#57505c',width=2)
        shape([(13,35),(38,34),(41,38),(39,41),(14,42),(12,40)],'#535265');box(15,37,21,3,pale)
        for x in range(16,36,3):box(x,37,1,2,INK)
        if prop=='dj':circ((15,35,22,40),'#555a70');circ((31,35,38,40),'#555a70')
    elif prop in ('drums','drum','percussion'):
        for x in [14,36]:l((x-3,28,x+4,37),fill='#c3a279')
        circ((17,36,37,51),'#7e5668');circ((18,38,36,50),'#e0d7c1');circ((20,39,34,48),'#c3bba9');box(25,44,6,1,cd)
        for x in [11,35]:box(x,37,7,5,coat);box(x,36,7,2,'#d6cdb6')
        l((10,30,10,49),fill='#8c8583');circ((5,29,15,31),'#d4b578')
    elif prop in ('mic','vocal','vocals'):
        l((33,30,29,36),fill='#514853',width=2);circ((31,27,36,32),'#868895');box(31,29,4,1,'#cbc6ca');box(29,34,3,2,skin)
    elif prop in ('sword','swords','greatsword','spear','dagger'):
        x=39
        if prop=='spear':l((x-4,48,x+5,14),fill='#8d7663',width=2);shape([(x+3,19),(x+8,9),(x+7,21)],'#b7c4cd')
        else:
            tip=24 if prop=='dagger' else 12;shape([(x-3,38),(x+5,tip+4),(x+8,tip),(x+6,tip+11),(x,38)],'#adbcc3');l((x,34,x+6,tip+4),fill='#e2e4d7');l((x-5,35,x+1,38),fill='#c1a578',width=2);l((x-4,41,x-2,36),fill='#5d5155',width=2)
        if prop=='swords':l((16,39,8,22),fill='#c7cfca',width=2)
    elif prop in ('wand','staff','broom'):
        l((35,49,41,17),fill='#705a52',width=2);l((36,48,41,20),fill='#aa8866')
        if prop=='broom':shape([(33,44),(39,45),(41,50),(32,52)],'#bf9c65')
        else:circ((38,13,44,20),'#ccb17c');circ((39,14,43,18),'#a0c4c1')
    elif prop=='bow':
        l([(39,21),(43,26),(44,37),(40,43),(36,45)],fill='#9f805d',width=2);l((39,22,36,44),fill='#ded1ad')
    elif prop in ('book','satchel','device','shield','cup','gem','ball'):
        if prop=='ball':
            circ((10,34,20,44),'#d3b681');l([(12,35),(15,39),(13,43)],fill=cd);l((12,39,19,39),fill=cd)
        elif prop=='shield':shape([(12,30),(20,29),(25,33),(23,41),(18,46),(12,40)],trim);shape([(15,32),(20,32),(22,34),(20,39),(18,42),(15,38)],coat)
        else:shape([(12,34),(18,32),(21,40),(15,42)],'#737b8d' if prop=='device' else '#997862');l((14,35,18,34),fill=trim)
    elif prop=='bowtie':shape([(21,29),(26,30),(31,28),(32,32),(27,32),(22,33)],'#ae5159')
    return a

def n_is(c,n):return c['name']==n
