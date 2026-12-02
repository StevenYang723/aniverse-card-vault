"""Palette, outfit, silhouette and prop direction for a consistent pixel adaptation."""
import colorsys,hashlib,random,re
from PIL import Image
from pixel_scenes import mix
PALETTES={
 'yellow':'d9b55f','silver':'b7b8c7','white':'d8d7d9','black':'353443','red':'a94e52','pink':'cb859c','blue':'5d7faa','purple':'8a75ac','green':'729879','teal':'70aeb2','orange':'c27e51','brown':'866350','blonde':'d9b55f','gold':'d9b55f','gray':'9999a9','grey':'9999a9',
 '金':'d9b55f','银':'b7b8c7','銀':'b7b8c7','白':'d8d7d9','黑':'353443','黒':'353443','红':'a94e52','紅':'a94e52','赤':'a94e52','粉':'cb859c','桃':'cb859c','蓝':'5d7faa','藍':'5d7faa','青':'5d7faa','紫':'8a75ac','绿':'729879','緑':'729879','橙':'c27e51','棕':'866350','褐':'866350','茶':'866350','灰':'9999a9'
}
SCENES=[
 ('stage','BanG Dream!|轻音少女|偶像大师|孤独摇滚|少女歌剧|吹响！上低音号|冰上的尤里'),
 ('arena','排球少年|灌篮高手|黑子的篮球|蓝色监狱|网球王子|赛马娘'),
 ('harbor','海贼王|星际牛仔'),('shrine','鬼灭之刃|夏目友人帐|阴阳师|犬夜叉|东方Project|银魂|浪客剑心|死神'),
 ('station','机动战士高达|新世纪福音战士|银河英雄传说|攻壳机动队|全金属狂潮|天元突破|崩坏：星穹铁道'),
 ('rooftop','反叛的鲁路修|文豪野犬|魔法少女小圆|灵能百分百|弹丸论破|女神异闻录|无头骑士异闻录|一拳超人|我的英雄学院|咒术回战'),
 ('school','冰菓|辉夜大小姐|黑子的篮球|凉宫春日|青春|龙与虎|孤独摇滚|CLANNAD|日常|樱花庄|轻音|物语系列|魔法科高校|四月是你|境界的彼方|花牌情缘|Little Busters|齐木楠雄'),
 ('forest','宝可梦|数码宝贝|全职猎人|狼与香辛料|摇曳露营|来自深渊|虫师|约定的梦幻岛|葬送的芙莉莲|关于我转生|迷宫饭|传颂之物'),
 ('ruin','OVERLORD|进击的巨人|Fate|最终幻想|火焰之纹章|游戏王|噬神者|刀剑神域|龙珠|圣斗士|妖精的尾巴|境界触发者|Re：'),
 ('street','名侦探柯南|逆转裁判|哆啦A梦|蜡笔小新|寄生兽|魔法禁书|命运石之门|间谍过家家|海猫鸣泣|黑执事|樱桃小丸子|三月的狮子|JOJO|钢之炼金术师'),
 ('snow','黄金神威|十二国记'),('dojo','火影忍者|刀语|刀剑|幽游白书|家庭教师'),('garden','魔卡少女樱|公主|美少女战士|碧蓝幻想|零之使魔|空之轨迹|悠哉日常|紫罗兰永恒花园'),
]
# name or an unambiguous alias : hair color, style, clothing, clothing color, accessory, prop.
FAMOUS={}
def add(names,*values):
 for n in names.split('|'):FAMOUS[n]=values
add('户山香澄','#865343','kitty','uniform','#d9bcaf','star','guitar')
add('千早爱音','#d49aaa','long','uniform','#9d9eaf','none','guitar')
add('高松灯','#9d9ba7','bob','uniform','#9995ac','pin','mic')
add('后藤一里','#e7a1b4','long','jacket','#d991a9','cube','guitar')
add('伊地知虹夏','#dec37a','ponytail','skirt','#c78e75','bow','drums')
add('山田凉','#7892b4','bob','uniform','#5e6777','none','bass')
add('喜多郁代','#c66567','pony','uniform','#dad4bc','none','guitar')
add('灶门炭治郎','#673e45','spiky','check','#498d79','scar','sword')
add('灶门祢豆子','#423747','long','kimono','#d8909b','bamboo','none')
add('炼狱杏寿郎','#e0aa4a','fire','cloak','#ded5b0','fire','sword')
add('我妻善逸','#e0b65a','short','haori','#d7a540','triangle','sword')
add('嘴平伊之助','#747c92','short','fur','#886c58','boar','swords')
add('蝴蝶忍','#58506e','updo','haori','#b1c8bd','butterfly','sword')
add('漩涡鸣人|漩涡鸣门','#e7c668','spiky','jacket','#d48d4d','headband','none')
add('宇智波佐助','#38374a','spiky','robe','#a4abbc','headband','sword')
add('旗木卡卡西','#bdc1c8','spiky','jacket','#708370','maskband','book')
add('春野樱','#d48c9d','bob','jacket','#b96069','forehead','none')
add('蒙奇·D·路飞|蒙其·D·路飞|路飞','#35333a','short','vest','#bc5553','straw','none')
add('罗罗诺亚·索隆|索隆','#80a77e','cropped','robe','#527968','scar','swords')
add('娜美','#d49158','long','vest','#c1d2cc','none','staff')
add('山治','#d8b873','side','suit','#474554','none','none')
add('黑崎一护','#d2834e','spiky','robe','#353b49','none','greatsword')
add('朽木露琪亚','#333747','bob','robe','#39404b','none','sword')
add('江户川柯南|工藤新一','#594849','spiky','suit','#47648a','glasses','bowtie')
add('毛利兰','#493e49','point','skirt','#7488ad','none','none')
add('灰原哀','#9d705c','bob','uniform','#857c91','none','book')
add('孙悟空|孙悟饭','#373340','spiky','gi','#d78d42','none','none')
add('贝吉塔','#35323e','fire','armor','#485d94','none','none')
add('哆啦A梦|ドラえもん','#639fc4','robotcat','fur','#609ec2','bell','none')
add('野比大雄','#3d3a3e','short','jersey','#cfb164','glasses','none')
add('月野兔','#d9bd64','odango','sailor','#536f9a','tiara','wand')
add('木之本樱','#a57957','bob','dress','#d997a8','wing','wand')
add('鹿目圆|鹿目圆香','#d998b4','twintails','dress','#d48c9f','bow','bow')
add('晓美焰','#484255','long','dress','#827695','ribbon','shield')
add('碇真嗣','#534546','short','suit','#cbcec6','none','none')
add('绫波丽','#8caabc','bob','suit','#d4d3ce','clips','none')
add('明日香|惣流·明日香·兰格雷|式波·明日香·兰格雷','#b4774f','long','suit','#b4594e','clips','none')
add('鲁路修·兰佩路基|鲁路修','#383344','side','cloak','#5b4665','brooch','none')
add('C.C.','#99bb79','long','suit','#dbd8c9','none','none')
add('初音未来','#65a9ab','twintails','skirt','#57878e','headset','mic')
add('芙莉莲','#c7c4cd','twintails','cloak','#d7cfb7','elf','staff')
add('阿尼亚·福杰|阿尼亚·佛杰','#e5a4b3','bob','dress','#454152','cones','none')
add('约尔·福杰','#403844','long','dress','#363646','rose','dagger')
add('劳埃德·福杰','#bdaf82','side','suit','#6e8671','none','none')
add('桐人|桐谷和人','#393946','side','cloak','#424754','none','swords')
add('亚丝娜|结城明日奈','#b68a68','long','armor','#ddd6c6','none','sword')
add('Saber|阿尔托莉雅·潘德拉贡','#d1b678','updo','armor','#58749a','ribbon','sword')
add('远坂凛','#49404b','twintails','skirt','#a45458','ribbon','gem')
add('吉尔伽美什','#d5b66e','spiky','armor','#bd9d54','none','sword')
add('三月七','#dfa9bc','bob','skirt','#8ea6bd','camera','bow')
add('丹恒','#39434b','side','cloak','#679899','none','spear')
add('姬子','#a35c60','long','dress','#d1bca1','rose','cup')
add('卡芙卡','#7e4867','long','cloak','#554457','shades','sword')
add('流萤','#bbbdaf','long','skirt','#829f93','ribbon','none')
add('黄泉','#64597e','long','cloak','#807199','none','sword')
add('五条悟','#d7d3db','spiky','jacket','#494459','blindfold','none')
add('两面宿傩|虎杖悠仁','#b88282','spiky','jacket','#515667','scar','none')
add('爱德华·艾尔利克','#d4b363','braid','cloak','#ad5654','none','metalarm')
add('皮卡丘|小智的皮卡丘','#e9cc56','mouse','fur','#debe4f','cheeks','none')
add('泉此方','#6b84ba','long','sailor','#a2a7c7','ahoge','none')
add('利姆露·特恩佩斯特|利姆鲁·特恩佩斯特','#8cc6d5','slime','fur','#89c2d1','none','none')
add('丘比|丘比／孵化者','#e1dacc','critter','fur','#ece1d5','red','none')
add('埼玉|琦玉','#c5a489','bald','cloak','#d0ae58','none','none')
add('日向翔阳','#c58a52','spiky','jersey','#42464d','orange','ball')
add('影山飞雄','#454957','cropped','jersey','#414650','orange','ball')
add('博丽灵梦','#514046','long','miko','#ae5a62','bow','wand')
add('雾雨魔理沙','#daBE71','braid','dress','#464452','witch','broom')
add('琪露诺','#8db2d2','bob','dress','#6c8fb8','bow','ice')
add('哆啦美','#d9bc53','robotcat','fur','#dfbd52','bow','none')
add('安兹·乌尔·恭','#d4cbb2','bald','cloak','#484452','skull','staff')
add('鸣上悠','#b8b7bb','short','jacket','#4c505a','glasses','sword')
add('雨宫莲','#423d48','curly','cloak','#454350','glasses','dagger')

def seed(value):return int.from_bytes(hashlib.sha256(value.encode()).digest()[:8],'big')
def hue(c):
    rgb=[i/255 for i in c[:3]];return colorsys.rgb_to_hsv(*rgb)
def swatch(im,box):
    section=im.crop((round(box[0]*im.width),round(box[1]*im.height),round(box[2]*im.width),round(box[3]*im.height))).convert('RGBA').resize((24,24))
    count={}
    for *rgb,a in section.getdata():
        if a<150:continue
        h,s,v=hue(rgb)
        if v>.86 and s<.12:continue
        if .012<h<.125 and .14<s<.52 and v>.73:continue
        key=tuple(((v//27)*27+12) for v in rgb);key=tuple(min(255,v) for v in key)
        count[key]=count.get(key,0)+(1+.22*s)
    return max(count,key=count.get) if count else None
def safe_color(v):
    val=str(v or '').strip()
    if re.fullmatch('#[a-fA-F0-9]{6}',val):return val
    for k,c in PALETTES.items():
        if k in val.lower():return '#'+c
    return None
def choose_biome(work):
    for s,rx in SCENES:
        if re.search(rx,work):return s
    return ['garden','street','school','forest','station'][seed(work)%5]
def traits(c,ref,band,appearance):
    rng=random.Random(seed(c['id']));scene=choose_biome(c['work']);n=c['name'];gender=appearance.get('gender','')
    desc=' '.join(str(appearance.get(k,'')) for k in ('description','species','original'))
    monster=bool(re.search('兽$|モン$|原型机|高达试作|初号机|零号机|二号机',n))
    female=bool(re.search('女|female',str(gender),re.I)) if gender else bool(re.search('姬|希|香|娜|莉|琳|奈|姊|妹|女|杏|遥|美|菜|樱|紬|梓|咲|栞|凛|萌|琴|花|彩|葵|羽|菲|露|惠|绫|铃|雪|芽|娅|恋|七海|伊芙|罗莎|纱',n)) or (rng.random()<.36)
    hairs=['#63515b','#9a7961','#566275','#ad8c65','#59465b','#877595','#80685e','#56777c','#a27075']
    clothes=['#637b91','#6d8291','#b97c79','#879879','#7c6a88','#8f8aaf','#7a8392','#b69a70','#a68298']
    hair=rng.choice(hairs);coat=rng.choice(clothes)
    if ref:
        palette=swatch(ref,(.18,.06,.81,.35));coatpalette=swatch(ref,(.18,.67,.82,.97))
        if palette:hair=mix(palette,'#60566c',.13)
        if coatpalette:coat=mix(coatpalette,'#837e87',.15)
    hair=safe_color(appearance.get('hair')) or hair
    eye=safe_color(appearance.get('eyes')) or mix(hair,rng.choice(['#658c9b','#8d775b','#7778a7','#69998b']),.6)
    styles=(['bob','long','sidebun','twintails','braid','odango','pony','hime','curly','updo','longside','pixie'] if female else ['short','cropped','spiky','side','curly','point','pixie','swept','wavy','bowl','shag','pompadour'])
    style=rng.choice(styles);outfit=rng.choice(['jacket','robe','uniform','longcoat'])
    prop='none';acc='none'
    if scene in ('school','stage'):outfit=rng.choice(['sailor','uniform','skirt'] if female else ['uniform','jacket','suit']);prop=rng.choice(['book','none','satchel'])
    if scene in ('shrine','dojo'):outfit=rng.choice(['kimono','haori','gi','robe']);prop=rng.choice(['sword','sword','staff','none'])
    if scene=='harbor':outfit=rng.choice(['vest','jacket','cloak','longcoat']);prop=rng.choice(['sword','cup','none'])
    if scene=='ruin':outfit=rng.choice(['armor','cloak','longcoat','robe','dress']);prop=rng.choice(['sword','staff','shield','spear','bow'])
    if scene=='station':outfit=rng.choice(['armor','suit','uniform','jacket']);prop=rng.choice(['device','none','spear'])
    if scene=='arena':outfit='jersey';prop='ball'
    if scene=='street':outfit=rng.choice(['suit','jacket','skirt','longcoat'] if female else ['suit','jacket','longcoat'])
    if scene=='stage':prop=rng.choice(['mic','keyboard','guitar','bass','drums'])
    if '赛马娘' in c['work']:acc='ears'
    if '东方Project' in c['work']:outfit='dress';acc=rng.choice(['bow','bonnet','ribbon','witch'])
    if '机动战士' in c['work'] and re.search('高达|扎古|吉姆|ガンダム|ザク|GM|钢弹|钢加农|GUNDAM',n,re.I):style='mech'
    elif monster:
        style='dragon' if re.search('龙|龍|ドラ|亚古|阿古',n) else rng.choice(['critter','bird','wolf','lizard','horned'])
    if re.search('猫咪|白猫|黑猫|猫妖|貓咪',desc[:70]) and not female and not gender:style='critter'
    known=FAMOUS.get(n)
    if known:hair,style,outfit,coat,acc,prop=known
    if band:
        hair=safe_color(band.get('hair')) or hair
        coat=safe_color(band.get('outfit')) or coat
        prop=band.get('instrument') or prop
        style=band.get('style') or style
        if c['work']=='BanG Dream!' and not known:outfit=rng.choice(['band','band','skirt'])
    return dict(style=style,coat=coat,hair=hair,eye=eye,outfit=outfit,acc=acc,prop=prop,female=female,scene=scene,description=desc)
