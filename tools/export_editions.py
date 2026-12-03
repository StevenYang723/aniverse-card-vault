"""Export one self-contained, animated SVG for each catalog edition and an offline index."""
import argparse
import base64
import hashlib
import io
import json
import math
import re
import unicodedata
from collections import Counter
from functools import lru_cache
from html import escape
from pathlib import Path
from xml.etree import ElementTree
from zipfile import ZIP_DEFLATED, ZipFile

from PIL import Image

W, H = 360, 686
# The material edge, text ink and three reflective frame stops.
FINISH = {
    'N': ('素纸', '#827560', '#e5dcc6', '#c7bba1', '#eae2d0'),
    'R': ('银箔', '#596f85', '#edf5ff', '#9caec2', '#dae2ed'),
    'SR': ('金闪', '#846124', '#fff2b9', '#d7a344', '#f8df95'),
    'SSR': ('鎏金浮雕', '#795422', '#fdebbb', '#b4813b', '#edc880'),
    'UR': ('虹彩光刻', '#695b76', '#e9c5e3', '#a9d2dc', '#f6deb0'),
    'SP': ('钻石切面', '#244965', '#fbfeff', '#81b6d1', '#c3e8f7'),
}
NAMED_ART = {'bg43162':'kasumi','bg3453':'conan','bg2010':'pikachu','demon-tanjiro':'tanjiro'}
SPECIAL = {
    'bg43162': (('生日','7月14日'),('乐器','吉他'),('声优','爱美'),'红色的星形吉他，陪她站上乐队的舞台。',('吉他弹唱','乐队合奏'),('演奏','默契','节奏','活力','灵感'),(88,94,82,98,93)),
    'bg3453': (('学校','帝丹小学'),('道具','变声器'),('爱好','足球'),'藏在日常细节里的线索，常常先落进他的眼里。',('现场推理','观察线索'),('推理','观察','速度','应变','专注'),(99,96,80,93,90)),
    'bg2010': (('图鉴','No. 025'),('属性','电'),('分类','鼠宝可梦'),'脸颊中的电气袋会在它紧张时放出电流。',('十万伏特','电光一闪'),('电力','速度','防御','默契','灵活'),(95,97,58,90,96)),
    'demon-tanjiro': (('生日','7月14日'),('刀色','黑色'),('服饰','格纹羽织'),'沿山路前行时，风会替他捎来远处的气味。',('水之呼吸','敏锐嗅觉'),('剑技','专注','速度','毅力','感知'),(91,93,84,98,96)),
}


def read_catalog(path):
    return json.loads(path.read_text(encoding='utf-8').partition(' = ')[2].rstrip().removesuffix(';'))


def game_catalog(root):
    chars=read_catalog(root/'catalog.js')
    pixel=read_catalog(root/'pixel/index.js')
    works=sorted({w for c in chars for w in [c['work'],*c.get('series',[])]})
    pos={w:i for i,w in enumerate(works)}
    rows=[]
    counts={}
    for c in chars:
        series=[pos[w] for w in dict.fromkeys([c['work'],*c.get('series',[])])]
        slot,scene=pixel['cards'][c['id']]
        search_alias=c.get('searchAlias',[])
        aliases=[c.get('alias',''),*(search_alias if isinstance(search_alias,list) else [search_alias])]
        names_for_search=' '.join(dict.fromkeys(value for value in aliases if isinstance(value,str) and value))
        rows.append([c['id'],c['name'],c['rank'],c['importance'],c['kind'],series,
                     slot,scene,c['works'],c.get('first') or c['work'],names_for_search,
                     c.get('band',''),c.get('instrument','')])
        if c.get('fans') is not None and c.get('media') is not None:
            counts[c['id']]=(c['works'],c['media'],len(series),c['fans'],c['importance'])
    maxima=[max(1,max(col)) for col in zip(*counts.values())] if counts else []
    radii={k:[v/100 if i==4 else math.log1p(v)/math.log1p(maxima[i])
               for i,v in enumerate(values)] for k,values in counts.items()}
    return {'works':works,'rows':rows,'scenes':pixel['sceneNames']},counts,radii


def xml(value):
    return escape(str(value), quote=True)


def data_url(data):
    return 'data:image/png;base64,' + base64.b64encode(data).decode('ascii')


def image_data(image):
    buf = io.BytesIO()
    image.save(buf, format='PNG', compress_level=5)
    return data_url(buf.getvalue())


def safe_filename(value, budget=115):
    value = re.sub(r'[<>:"/\\|?*\x00-\x1f]', '・', value).strip(' .')
    return value.encode('utf-8')[:budget].decode('utf-8','ignore').rstrip(' .') or '角色'


def size_of(value):
    return sum(1 if unicodedata.east_asian_width(ch) in ('F','W') else .56 for ch in value)


def lines(value, limit, maximum=2):
    """Wrap Chinese, kana, Latin and mixed names by approximate printed width."""
    out, line, length = [], '', 0
    for char in value:
        units = size_of(char)
        if length + units > limit and line:
            out.append(line)
            if len(out) == maximum:
                out[-1] = out[-1].rstrip()[:-1] + '…'
                return out
            line, length = '', 0
        line += char
        length += units
    if line:
        out.append(line)
    return out


def text(x, y, value, sz, color='#382f32', weight=400, align='start'):
    return (f'<text x="{x}" y="{y}" text-anchor="{align}" fill="{color}" '
            f'font-size="{sz}" font-weight="{weight}">{xml(value)}</text>')


def stops(colors):
    return ''.join(f'<stop offset="{i/(len(colors)-1):.3f}" stop-color="{color}"/>'
                   for i, color in enumerate(colors))


def rng_for(identifier):
    # Match the studio's FNV-1a and LCG so the same identity has a fixed facet lattice.
    value = 2166136261
    for char in identifier:
        value = ((value ^ ord(char)) * 16777619) & 0xffffffff
    def next_value():
        nonlocal value
        value = (1664525 * value + 1013904223) & 0xffffffff
        return value / 4294967296
    return next_value


def star(x, y, r, opacity, duration, delay, color):
    return (f'<use xlink:href="#star" transform="translate({x:.2f} {y:.2f}) scale({r:.2f})" '
            f'fill="{color}" opacity="{opacity}" class="flash" '
            f'style="animation-duration:{duration:.2f}s;animation-delay:-{delay:.2f}s"/>')


def diamonds(identifier):
    # Each pair of adjacent stones shares four gently offset lattice vertices.
    # Their tables retain the 8:5 proportions of the on-screen diamond stock.
    rand=rng_for(identifier)
    dx,dy=52,32.5
    cols,rows=math.ceil(W/dx),math.ceil(H/dy)
    vertices={(col,row):((col+(rand()-.5)*.14)*dx,(row+(rand()-.5)*.14)*dy)
              for row in range(-2,rows+4) for col in range(-3,cols+4)}
    tones=('#fbfeff','#c3e8f7','#81b6d1','#4c819e','#9ff4f0','#e1cdff')
    groups={}
    rims=[];spark_sites=[]
    for row in range(-2,rows+1):
        for col in range(-1,cols+2):
            if (row+col)%2:
                continue
            top=vertices[col,row];right=vertices[col+1,row+1]
            bottom=vertices[col,row+2];left=vertices[col-1,row+1]
            center=(sum(p[0] for p in (top,right,bottom,left))/4+(rand()-.5)*dx*.28,
                    sum(p[1] for p in (top,right,bottom,left))/4+(rand()-.5)*dy*.28)
            edge=min(1,max(abs(2*center[0]/W-1),abs(2*center[1]/H-1)))
            opacity=round((.028+.23*edge**4)*32)/32
            corners=(top,right,bottom,left,top)
            for i in range(4):
                a,b=corners[i:i+2]
                choice=rand()
                tone=tones[4+int(rand()*2)] if choice>.92 and edge>.72 else tones[(i+int(rand()*2))%4]
                path=f'M{a[0]:.1f} {a[1]:.1f} L{b[0]:.1f} {b[1]:.1f} {center[0]:.1f} {center[1]:.1f}Z'
                groups.setdefault((tone,opacity),[]).append(path)
            if edge>.76 and rand()>.33:
                rims.append(f'M{left[0]:.1f} {left[1]:.1f} L{top[0]:.1f} {top[1]:.1f} {right[0]:.1f} {right[1]:.1f}')
            if edge>.75 and 6<top[0]<W-6 and 7<top[1]<H-7:
                spark_sites.append((rand(),top))
    selected=sorted(spark_sites,reverse=True)[:4+int(rand()*3)]
    stars=[star(*site,3+rand()*4,.65,3.4+rand()*4,8*rand(),'#fbfeff') for _,site in selected]
    facets=''.join(f'<path d="{" ".join(paths)}" fill="{tone}" opacity="{opacity:.3f}"/>'
                   for (tone,opacity),paths in groups.items())
    polish=('<g transform="rotate(30 180 343)"><rect x="-220" y="224" width="800" height="60" '
            'fill="url(#diamond-glint)" opacity=".43"/><g class="ice-sweep">'
            '<rect x="-220" y="0" width="800" height="82" fill="url(#diamond-glint)" opacity=".65"/></g></g>')
    return ('<g class="diamond-cut">'+facets+'<path d="'+' '.join(rims)+'" fill="none" '
            'stroke="#fbfeff" stroke-width=".85" opacity=".46"/>'+polish+''.join(stars)+'</g>')


def surface(identifier, grade):
    if grade=='SP':
        return diamonds(identifier)
    if grade not in ('UR','SR','SSR'):
        return ''
    static = '<rect x="-50" y="-50" width="140" height="790" fill="url(#shine)" transform="skewX(-24) translate(280)" opacity=".28"/>'
    # The static glint preserves the finish in print and reduced-motion viewers.
    moving = '<g class="sweep"><path d="M-186 0H-36l-175 686h-150Z" fill="url(#shine)" opacity=".60"/></g>'
    rand=rng_for(identifier)
    stars=[]
    if grade!='UR':
        for i in range(6 if grade=='SR' else 11):
            x,y,r=rand()*W,rand()*H,2.5+rand()*4
            stars.append(star(x,y,r,.6,2.6+rand()*3,rand()*5,'#ffdf92'))
    return static+moving+''.join(stars)


class Artwork:
    def __init__(self, root, catalog):
        self.root = root
        self.scenes = []
        for filename in catalog['scenes']:
            with Image.open(root/'pixel'/filename) as image:
                if image.size != (144, 76):
                    raise ValueError(f'Unexpected landscape dimensions: {filename}, {image.size}')
                self.scenes.append(image.convert('RGBA'))
        self.materials = {}
        for grade in FINISH:
            filename = 'SSR.png' if grade=='SR' else grade+'.png'
            with Image.open(root/'materials'/filename) as image:
                if grade=='SP':
                    tile=image.copy()
                    tile.thumbnail((40,58),Image.Resampling.LANCZOS)
                    self.materials[grade]=image_data(tile.quantize(colors=24))
                else:
                    self.materials[grade]=image_data(image.resize((32,32)).quantize(colors=16))
        self.named = {key:data_url((root/'art'/(value+'.png')).read_bytes()) for key,value in NAMED_ART.items()}

    @lru_cache(maxsize=8)
    def sheet(self, number):
        path=self.root/'pixel'/f'atlas-{number:03d}.png'
        if not path.exists():
            path=self.root/'pixel'/f'stamps-{number}.png'
        with Image.open(path) as im:
            return im.convert('RGBA')

    def image(self, row):
        if row[0] in self.named:
            return self.named[row[0]]
        sheet, slot = divmod(row[6],256)
        y, x = divmod(slot,16)
        stamp = self.sheet(sheet).crop((12*x,12*y,12*x+12,12*y+12))
        if not stamp.getchannel('A').getbbox():
            raise ValueError(f'Empty sprite for {row[0]}')
        background = self.scenes[row[7]]
        picture = background.copy()
        picture.alpha_composite(stamp.resize((24,24), Image.Resampling.NEAREST), (60,41))
        footprint = (60,41,84,65)
        if picture.crop(footprint).convert('RGB').tobytes() == background.crop(footprint).convert('RGB').tobytes():
            raise ValueError(f'Sprite is indistinguishable from the landscape: {row[0]}')
        return image_data(picture)


def character_details(row, work):
    special=SPECIAL.get(row[0])
    if special:
        return special[:3],special[3],special[4],special[5],special[6]
    return ([('原始评级',row[2]),('关联条目',str(row[8])),('分类',row[4])],
            '收录于《'+(row[9] or work)+'》。',
            (row[11] or row[4],row[12] or '角色典藏'),(),())


def chart(axes, values, edge, radii=None):
    cx,cy,r=180,507,57
    def point(i,rad):
        a=i*math.tau/5
        return (cx+math.sin(a)*rad,cy-math.cos(a)*rad)
    def polygon(scales):
        return ' '.join(f'{x:.2f},{y:.2f}' for i,v in enumerate(scales) for x,y in [point(i,r*v)])
    grids=''.join(f'<polygon points="{polygon([s]*5)}" fill="none" stroke="#b7ae9c" stroke-width=".9"/>' for s in (.25,.5,.75,1))
    axeslines=''.join(f'<path d="M{cx},{cy}L{x:.2f},{y:.2f}" stroke="#b7ae9c" stroke-width=".8"/>' for i in range(5) for x,y in [point(i,r)])
    radii=radii if radii is not None else [v/100 for v in values]
    valuesvg=f'<polygon points="{polygon(radii)}" fill="{edge}" fill-opacity=".18" stroke="{edge}" stroke-width="1.8"/>'
    labels=''.join(text(x,y,name,11,edge,500,'middle')+text(x,y+14,str(value),13,edge,750,'middle')
                   for (name,value),(x,y) in zip(zip(axes,values),[(180,438),(285,486),(246,562),(114,562),(75,486)]))
    points=''.join(f'<circle cx="{x:.2f}" cy="{y:.2f}" r="2.4" fill="{edge}" stroke="#fff5df" stroke-width=".7"/>'
                   for i,radius in enumerate(radii) for x,y in [point(i,r*radius)])
    return grids+axeslines+valuesvg+points+labels


def emblem(identifier, work, edge):
    digest=hashlib.sha256(identifier.encode()).digest()
    ncorners=(5,6,8)[digest[0]%3]
    pts=[]
    for i in range(ncorners*2):
        angle=i*math.pi/ncorners
        radius=25 if i%2==0 else (5+digest[1]%8)
        pts.append(f'{180+math.sin(angle)*radius:.2f},{493-math.cos(angle)*radius:.2f}')
    return ('<g opacity=".86">'
            f'<circle cx="180" cy="493" r="45" fill="url(#metal)" stroke="{edge}" stroke-width="1.5"/>'
            f'<circle cx="180" cy="493" r="39.5" fill="#f6f0e4" stroke="{edge}" stroke-width=".8"/>'
            f'<circle cx="180" cy="493" r="30.8" fill="none" stroke="{edge}" opacity=".38" stroke-dasharray=".8 3"/>'
            f'<polygon points="{" ".join(pts)}" fill="{edge}" opacity=".75"/></g>'
            + ''.join(text(180,565+i*14,s,12,edge,600,'middle') for i,s in enumerate(lines(work,22,2))))


def svg(row, work, grade, picture, material, counts=None, radii=None):
    identifier, name, native, score, kind=row[:5]
    finish, edge, light, mid, dark=FINISH[grade]
    frame=[light,mid,dark,mid,light] if grade!='UR' else ['#eec7dd','#b6cee6','#c6e8da','#f2e2af','#e6c5e3']
    paper=['#faf7ea','#f0e8d7'] if grade not in ('UR','SP') else (['#f4eadd','#e8ebdf','#f1e6ef'] if grade=='UR' else ['#fbfeff','#eff9fc','#e1f1f7'])
    diamond_defs=''
    tile_height=68 if grade=='SP' else 48
    if grade=='SP':
        frame=['#4c819e','#a7d7e7','#fbfeff','#81b6d1','#c3e8f7','#fbfeff','#5994ab']
        diamond_defs=('<linearGradient id="diamond-glint" x2="0" y2="1">'
                      '<stop stop-color="#c3e8f7" stop-opacity="0"/><stop offset=".38" stop-color="#e9fcff" stop-opacity=".25"/>'
                      '<stop offset=".5" stop-color="#fbfeff" stop-opacity=".74"/><stop offset=".57" stop-color="#9ff4f0" stop-opacity=".24"/>'
                      '<stop offset="1" stop-color="#e1cdff" stop-opacity="0"/></linearGradient>')

    shine=['#ffc75a','#fff4c0','#edb540'] if grade!='UR' else ['#dc95ca','#ef9d9c','#fbd588','#ddeea0','#96ddca','#a9c8ed','#c1a4dc']
    sg=''.join(f'<stop offset="{i/(len(shine)+1):.4f}" stop-color="{c}" stop-opacity=".7"/>' for i,c in enumerate(shine,1))
    edition=identifier+(':sp' if grade=='SP' else '')
    tally,story,tags,axes,values=character_details(row,work)
    if identifier not in SPECIAL and counts is not None:
        axes=('收录条目','媒介数','系列数','资料收藏','评级分');values=counts
    else:
        radii=None
    fonts='Noto Sans CJK SC, Microsoft YaHei, PingFang SC, sans-serif'
    styles=('@keyframes shimmer{0%,15%{transform:translateX(0)}74%,100%{transform:translateX(920px)}}'
            '@keyframes wink{0%,53%,77%,100%{opacity:.09}64%{opacity:.93}}'
            '.sweep{animation:shimmer 5.3s ease-in-out infinite}.flash{animation:wink 4s ease-in-out infinite}'
            '@media(prefers-reduced-motion:reduce),print{.sweep,.flash{animation:none}}')
    if grade=='SP':
        styles+=('@keyframes diamond-polish{0%,24%{transform:translateY(-530px)}72%,100%{transform:translateY(860px)}}'
                 '.ice-sweep{animation:diamond-polish 6.4s ease-in-out infinite}'
                 '@media(prefers-reduced-motion:reduce),print{.ice-sweep{display:none}}')
    parts=[
        f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="{W}" height="{H}" viewBox="0 0 {W} {H}" data-edition="{xml(edition)}" data-grade="{grade}" role="img" aria-labelledby="title" aria-describedby="detail" font-family="{fonts}">',
        f'<title id="title">{xml(name)} · {grade} {finish} · {xml(work)}</title>'
        f'<desc id="detail">{xml(name)}，所属作品《{xml(work)}》，登场条目《{xml(row[9] or work)}》。</desc><style>{styles}</style><defs>',
        f'<linearGradient id="metal" x2=".78" y2="1">{stops(frame)}</linearGradient>',
        f'<linearGradient id="paper" x2=".86" y2="1">{stops(paper)}</linearGradient>',
        f'<linearGradient id="shine"><stop stop-color="{shine[0]}" stop-opacity="0"/>{sg}<stop offset="1" stop-color="{shine[-1]}" stop-opacity="0"/></linearGradient>',
        diamond_defs,
        '<pattern id="fiber" width="6" height="5" patternUnits="userSpaceOnUse"><path fill="none" stroke="#776d5d" opacity=".105" stroke-width=".6" d="M0 .6h6M1 0v5M5 3l1 .2"/></pattern>',
        f'<pattern id="foil" width="48" height="{tile_height}" patternUnits="userSpaceOnUse"><image width="48" height="{tile_height}" xlink:href="{material}"/></pattern>',
        '<clipPath id="edge"><rect x="1" y="1" width="358" height="684" rx="13"/></clipPath>',
        '<clipPath id="photo"><rect x="12" y="12" width="336" height="177.33" rx="7"/></clipPath>',
        '<path id="star" d="M0-1 .14-.19 1 0 .14.16 0 1-.14.18-1 0-.14-.18Z"/></defs>',
        f'<g clip-path="url(#edge)"><rect width="360" height="686" fill="url(#metal)"/><rect width="360" height="686" fill="url(#foil)" opacity=".48"/>',
        f'<rect x="3.5" y="3.5" width="353" height="679" rx="10.5" fill="none" stroke="{edge}" stroke-width=".8"/>',
        '<rect x="9" y="9" width="342" height="183.3" rx="9" fill="#302d3b"/>',
        f'<image id="character-scene" x="12" y="12" width="336" height="177.333" clip-path="url(#photo)" style="image-rendering:pixelated" xlink:href="{picture}"/>',
        '<rect x="12" y="164" width="336" height="25" fill="#231f2d" opacity=".12" clip-path="url(#photo)"/>',
        text(21,181,'NO. '+identifier.upper()+(' / SP' if grade=='SP' else ''),10,'#fffef3',700),
        f'<rect x="9" y="199" width="342" height="477" rx="8" fill="url(#paper)" stroke="#403738" stroke-width="2.4"/>',
        '<rect x="11" y="200" width="338" height="474" rx="7" fill="url(#fiber)"/>',
        f'<rect x="23" y="217" width="47" height="31" rx="4" fill="url(#metal)" stroke="{edge}" stroke-width="1.2"/>',
        text(46,239,grade,18,edge,800,'middle'),text(337,242,str(score),28,edge,800,'end')]
    namesize=26 if size_of(name)<=8 else (20 if size_of(name)<=20 else 16)
    namelines=lines(name,210/namesize,2)
    for i,line in enumerate(namelines):
        parts.append(text(78,239 if len(namelines)==1 else 226+i*(namesize+3),line,namesize,'#30292e',750))
    group=work+' · '+(row[11] or kind)
    for i,line in enumerate(lines(group,29,2)):
        parts.append(text(23,271+i*14,line,12,'#70666a'))
    parts.append('<path d="M23 295H337M23 355H337M125 301V348M234 301V348" stroke="#c3b8ac" fill="none"/>')
    for x,(k,v) in zip((72,180,286),tally):
        parts.append(text(x,316,k,12,'#716961',400,'middle'))
        parts.append(text(x,338,v,17,'#373036',700,'middle'))
    parts.extend([f'<rect x="24" y="368" width="312" height="3" rx="2" fill="#c3b9ab"/><rect x="24" y="368" width="139" height="3" rx="2" fill="{edge}"/>',
                  f'<circle cx="162" cy="369.5" r="3" fill="#f7f0df" stroke="{edge}" stroke-width="1.5"/>',
                  f'<path d="M25 383v44" stroke="{edge}" stroke-width="2"/>',text(34,394,'角色手记',11,edge,650)])
    for i,line in enumerate(lines(story,23,2)):
        parts.append(text(34,412+15*i,line,13,'#494046'))
    parts.append(chart(axes,values,edge,radii) if axes else emblem(identifier,work,edge))
    parts.append(text(23,607,'特长' if identifier in SPECIAL else '档案标签',12,'#786c67'))
    x=23
    for tag in tags:
        val=lines(tag,10,1)[0]
        width=min(150,max(60,int(size_of(val)*13)+21))
        parts.extend([f'<rect x="{x}" y="617" width="{width}" height="25" rx="4" fill="url(#metal)" stroke="{edge}" stroke-width=".7"/>',text(x+width/2,634,val,13,'#423742',650,'middle')]);x+=width+6
    parts.extend([text(23,659,identifier.upper(),9,edge,600),text(336,659,finish,10,edge,550,'end')])
    if grade in ('UR','SP','SSR'):
        parts.append('<path d="M14 204h43l15 5m-58-2h26m305 452h-43l-14 5m57-2h-28" fill="none" stroke="'+edge+'" opacity=".45" stroke-width="1"/>')
    parts.extend([surface(identifier,grade),'</g></svg>'])
    return ''.join(parts)


INDEX = '''<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>次元卡藏 · 卡面索引</title><style>
*{box-sizing:border-box}body{max-width:910px;margin:38px auto;padding:0 18px;background:#f5f2e9;color:#332f34;font:16px/1.6 system-ui,sans-serif}h1{margin:0;font-size:32px}p{color:#736a63;margin:6px 0 18px}button,input,select{font:inherit;color:inherit;background:#fffcf7;border:1px solid #c9bfad;border-radius:7px;padding:7px 10px}.filters{display:flex;gap:8px;flex-wrap:wrap}.filters input{flex:1;min-width:160px}button{cursor:pointer}button:disabled{opacity:.5}ul{list-style:none;padding:0}li{display:flex;align-items:center;gap:12px;border-bottom:1px solid #ddd3c4;padding:7px 3px}li div{margin-right:auto}small{display:block;color:#796d62}a{color:#53475f;text-decoration-color:#a9989f}nav{display:flex;justify-content:space-between;align-items:center}#total{margin:10px 0}.rank{white-space:nowrap}</style><main><h1>次元卡藏</h1><p>解压整个压缩包后，可按角色或作品打开原始卡与 SP。</p>
<div class="filters"><input id="query" type="search" placeholder="搜索角色、作品或乐队" aria-label="搜索角色、作品或乐队"><select id="series" aria-label="作品"><option value="">全部作品</option></select><select id="rank" aria-label="原始评级"><option value="">全部原始评级</option><option>N</option><option>R</option><option>SR</option><option>SSR</option><option>UR</option></select></div><p id="total" aria-live="polite"></p><ul id="list"></ul><nav><button id="prev">上一页</button><span id="page"></span><button id="next">下一页</button></nav></main>
<script>const catalog=CATALOG;const $=id=>document.getElementById(id);let pg=0;const e=(tag,t)=>{const n=document.createElement(tag);n.textContent=t;return n};for(let i=0;i<catalog.works.length;i++){const o=e('option',catalog.works[i]);o.value=i;$('series').append(o)}
const norm=s=>s.normalize('NFKC').toLowerCase().replace(/[\\s!！·・]/gu,'');const words=catalog.rows.map(r=>norm([r[0],r[1],r[6],r[7],r[8],...r[3].map(i=>catalog.works[i])].join(' ')));
function render(){const q=norm($('query').value),s=$('series').value,g=$('rank').value;const hits=catalog.rows.filter((r,i)=>(!q||words[i].includes(q))&&(s===''||r[3].includes(+s))&&(!g||g===r[2]));const n=Math.max(1,Math.ceil(hits.length/40));pg=Math.min(pg,n-1);$('total').textContent=hits.length.toLocaleString()+' 位角色 · '+(hits.length*2).toLocaleString()+' 张卡';$('list').replaceChildren();
for(const r of hits.slice(pg*40,pg*40+40)){const li=e('li',''),b=e('div','');b.append(e('b',r[1]),e('small',catalog.works[r[3][0]]));li.append(b);for(const [idx,txt] of [[4,r[2]+' 原始卡'],[5,'SP']]){const a=e('a',txt);a.className='rank';a.href=r[idx].split('/').map(encodeURIComponent).join('/');a.target='_blank';a.rel='noopener';li.append(a)}$('list').append(li)}$('prev').disabled=pg===0;$('next').disabled=pg===n-1;$('page').textContent=(pg+1)+' / '+n}
for(const f of ['query','series','rank'])$(f).addEventListener(f==='query'?'input':'change',()=>{pg=0;render()});$('prev').onclick=()=>{pg--;render()};$('next').onclick=()=>{pg++;render()};render()</script></html>'''


def build(root, destination):
    if (root/'catalog.js').is_file():
        catalog,counts,radii=game_catalog(root)
    else:
        catalog=read_catalog(root/'editions.js');counts={};radii={}
    art=Artwork(root,catalog)
    index=[]
    ids=set()
    scene_hashes={}
    works=catalog['works']
    destination.parent.mkdir(parents=True,exist_ok=True)
    temporary=destination.with_suffix('.part')
    try:
        with ZipFile(temporary,'w',compression=ZIP_DEFLATED,compresslevel=4,allowZip64=True) as archive:
            for row in catalog['rows']:
                identifier,name,native=row[:3]
                if identifier in ids or native not in FINISH or native=='SP':
                    raise ValueError(f'Invalid edition record: {identifier}, {native}')
                ids.add(identifier)
                work=works[row[5][0]]
                folder='卡牌/'+safe_filename(work)
                stem=folder+'/'+safe_filename(name)+' ['+identifier+']'
                paths=[]
                picture=art.image(row)
                scene_hashes[identifier]=hashlib.sha256(picture.encode('ascii')).digest()
                for grade in (native,'SP'):
                    path=stem+' '+grade+'.svg'
                    archive.writestr(path,svg(row,work,grade,picture,art.materials[grade],counts.get(identifier),radii.get(identifier)))
                    paths.append(path)
                index.append([identifier,name,native,row[5],*paths,row[10],row[11],row[9] or work])
            data=json.dumps({'works':works,'rows':index},ensure_ascii=False,separators=(',',':')).replace('<',r'\u003c')
            archive.writestr('卡面索引.html',INDEX.replace('CATALOG',data,1))
        validate(temporary,index,scene_hashes)
        temporary.replace(destination)
    except BaseException:
        temporary.unlink(missing_ok=True)
        raise
    print(f'{len(index):,} unique characters, {2*len(index):,} standalone SVGs, '
          f'{len(works)} series, {destination.stat().st_size:,} bytes',flush=True)


def validate(path,index,scene_hashes):
    expected={p for row in index for p in row[4:6]}
    if len(expected)!=len(index)*2:
        raise ValueError('Duplicate edition paths')
    tested=Counter()
    with ZipFile(path) as archive:
        names=archive.namelist()
        if len(names)!=len(expected)+1 or set(names)!=expected|{'卡面索引.html'}:
            raise ValueError('Archive members differ from index')
        if archive.testzip() is not None:
            raise ValueError('Invalid CRC')
        for row in index:
            for kind,filename in zip((row[2],'SP'),row[4:6]):
                xmlroot=ElementTree.fromstring(archive.read(filename))
                if xmlroot.attrib['data-grade']!=kind or xmlroot.attrib['data-edition']!=row[0]+(':sp' if kind=='SP' else ''):
                    raise ValueError('Mismatched card identity')
                refs=[n.attrib.get('{http://www.w3.org/1999/xlink}href','') for n in xmlroot.iter('{http://www.w3.org/2000/svg}image')]
                if len(refs)!=2 or not all(url.startswith('data:image/png;base64,') for url in refs):
                    raise ValueError('Missing embedded artwork')
                scene=xmlroot.find(".//{http://www.w3.org/2000/svg}image[@id='character-scene']")
                if scene is None:
                    raise ValueError(f'Missing single character-and-landscape image in {filename}')
                scene_url=scene.attrib['{http://www.w3.org/1999/xlink}href']
                if hashlib.sha256(scene_url.encode('ascii')).digest()!=scene_hashes[row[0]]:
                    raise ValueError(f'Unexpected composited image in {filename}')
                for image in refs:
                    with Image.open(io.BytesIO(base64.b64decode(image.split(',')[1],validate=True))) as im:
                        if image==scene_url and (im.size!=(144,76) or im.format!='PNG'):
                            raise ValueError(f'Invalid composited scene in {filename}')
                        im.verify()
                tested[kind]+=1
    if set(tested)!=set(FINISH):
        raise ValueError('Incomplete grade verification')


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('assets',nargs='?',type=Path,default=Path(__file__).resolve().parents[1]/'dist',
                        help='Defaults to the production catalog and final art atlases')
    parser.add_argument('zip',type=Path)
    args=parser.parse_args()
    build(args.assets.resolve(),args.zip.resolve())
