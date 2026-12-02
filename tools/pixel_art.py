"""Build a deterministic, offline pixel edition for every catalog identity.

Usage: python3 tools/pixel_art.py [--proof /tmp/contact.png]
Inputs: dist/catalog.js, original portraits, appearance metadata, band wardrobe,
and the PokeAPI sprites and name table bundled in tools/pixel_sources.
"""
import argparse
import json
from pathlib import Path
import functools
import re
from PIL import Image,ImageDraw,ImageFont
from pixel_scenes import BIOMES,render
from pixel_sprites import build
from pixel_traits import seed,traits

ROOT=Path(__file__).resolve().parents[1]
DIST=ROOT/'dist'
OUT=DIST/'pixel'
TOOLS=ROOT/'tools'
SOURCE=TOOLS/'pixel_sources'
STAMP=12
GRID=16
PER_SHEET=GRID*GRID
def read(path):
    return json.loads(path.read_text(encoding='utf8'))
def roster():
    return json.loads((DIST/'catalog.js').read_text(encoding='utf8').split('=',1)[1].strip().rstrip(';'))
def pick_pokemon(c,appearance,names,sheet):
    if c['work']!='宝可梦':return None
    base=c['name'].split('（')[0].split('(')[0]
    possibilities=[c['name'],base,str(c.get('original','')),str(appearance.get('original',''))]
    if '的' in base:possibilities.append(base.split('的')[-1])
    i=next((names[n] for n in possibilities if n in names),None)
    if not i:return None
    x=(i-1)%32*48;y=(i-1)//32*48
    im=sheet.crop((x,y,x+48,y+48));bounds=im.getbbox()
    return im.crop(bounds) if bounds else None
def draw_shadow(img,x=72,y=62):
    pen=ImageDraw.Draw(img,'RGBA')
    pen.ellipse((x-15,y-2,x+14,y+2),fill=(43,41,53,27))
    pen.ellipse((x-11,y-1,x+10,y+1),fill=(42,40,51,45))
def proof(file,samples,scenes):
    candidates=['户山香澄','高松灯','长崎素世','千早爱音','青木阳菜','山田凉','灶门炭治郎','灶门祢豆子','漩涡鸣人','江户川柯南','哆啦A梦','皮卡丘','小智的皮卡丘','孙悟空','姬子','初音未来','桐人','吉尔伽美什','白金燐子','冈部伦太郎','鹿目圆','五条悟','芙莉莲','月野兔']
    rows=[(k,*samples[k]) for k in candidates if k in samples][:20]
    proofim=Image.new('RGB',(4*290,((len(rows)+3)//4)*171),'#e9e4d6')
    fontfile='/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'
    font=ImageFont.truetype(fontfile,13) if Path(fontfile).exists() else ImageFont.load_default()
    for j,(n,fig,sc) in enumerate(rows):
        img=scenes[sc].copy();draw_shadow(img);img.paste(fig,(44,11),fig)
        x=(j%4)*290;y=j//4*171;proofim.paste(img.resize((288,152),Image.Resampling.NEAREST),(x,y))
        ImageDraw.Draw(proofim).text((x+6,y+152),n,fill='#3e3744',font=font)
    proofim.save(file)
def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--proof');args=parser.parse_args()
    OUT.mkdir(exist_ok=True);chars=sorted(roster(),key=lambda c:c['id'])
    bands=read(TOOLS/'band-members.json').get('members',[]) if (TOOLS/'band-members.json').exists() else []
    bands_by_name={name:m for m in bands for name in [m.get('name'),m.get('jp'),*(m.get('aliases') or [])] if isinstance(name,str)}
    bands_by_id={str(m['id']):m for m in bands if m.get('id')}
    metadata=read(TOOLS/'character-appearance.json') if (TOOLS/'character-appearance.json').exists() else {}
    if 'characters' in metadata:metadata=metadata['characters']
    poke_names=read(SOURCE/'pokemon-names.json');pokes=Image.open(SOURCE/'pokemon.png').convert('RGBA')
    scenes=[];scene_names=[]
    for biome in BIOMES:
        for v in range(3):
            im=render(biome,v);name=f'scene-{biome}-{v}.png';im.save(OUT/name,optimize=True);scenes.append(im);scene_names.append(name)
    data={};samples={};atlas=None;count=0
    for i,c in enumerate(chars):
        if i%PER_SHEET==0:atlas=Image.new('RGBA',(STAMP*GRID,STAMP*GRID))
        ref=None;src=c.get('img') or ''
        if src and not src.startswith('pixel/') and (DIST/src).is_file():
            with Image.open(DIST/src) as inp:ref=inp.convert('RGBA')
        a=metadata.get(c['id'],{}) or {}
        bm=None
        if c['work']=='BanG Dream!':
            bm=bands_by_id.get(c['id']) or bands_by_name.get(c['name']) or {}
        tr=traits(c,ref,bm,a);pk=pick_pokemon(c,a,poke_names,pokes);count+=int(pk is not None)
        figure=build(c,tr,pk)
        if not figure.getbbox():raise ValueError('Invisible sprite: '+c['id'])
        sc=BIOMES.index(tr['scene'])*3+seed(c['id']+'scene')%3
        samples[c['name']]=(figure,sc) if args.proof else None
        data[c['id']]=[i,sc];slot=i%PER_SHEET
        stamp=figure.crop(figure.getbbox())
        stamp.thumbnail((STAMP-1,STAMP-1),Image.Resampling.NEAREST)
        atlas.paste(stamp,((slot%GRID)*STAMP+(STAMP-stamp.width)//2,(slot//GRID+1)*STAMP-stamp.height-1))
        if slot==PER_SHEET-1 or i==len(chars)-1:
            atlas.save(OUT/f'atlas-{i//PER_SHEET:03d}.png',compress_level=7)
    config=dict(size=STAMP,grid=GRID,sceneNames=scene_names,cards=data)
    (OUT/'index.js').write_text('const NexusSprites = '+json.dumps(config,ensure_ascii=False,separators=(',',':'))+';\n')
    if args.proof:proof(args.proof,samples,scenes)
    print('Pixel cast:',len(chars),'across',(len(chars)+PER_SHEET-1)//PER_SHEET,'sheets /',len(scenes),'scenes /',count,'Pokédex matches')
if __name__=='__main__':main()
