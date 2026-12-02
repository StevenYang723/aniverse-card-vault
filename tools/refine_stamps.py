"""Refine duplicate 12px sprites in place, keeping each base/SP pair on a shared tile.

Run after pixel_art.py. For the release, --digital-world points to the checkout of
https://github.com/zigeyuansheng/digital-world at f379372ccd46e4dc43e7523b188818d2850cd70e.
With --baseline <atelier/dist/pixel>, read the original workshop stamps for an exact rebuild.
A rerun on an already distinct atlas leaves it unchanged.
"""
import argparse
from collections import Counter, defaultdict
from itertools import combinations
import json
import math
from pathlib import Path
import random
import re
import unicodedata

from PIL import Image

from pixel_art import pick_pokemon
from pixel_sprites import build
from pixel_traits import seed, traits

ROOT=Path(__file__).resolve().parents[1]
FIXED={'bg43162','bg3453','bg2010','demon-tanjiro'}
SIZE=12


def read(path):
    return json.loads(path.read_text(encoding='utf-8'))


def assignment(path):
    return json.loads(path.read_text(encoding='utf-8').partition(' = ')[2].rstrip().removesuffix(';'))


def visible(image):
    """Hash all publicly visible colors; ignore the RGB channels of transparent pixels."""
    out=image.copy()
    out.paste((0,0,0,0),(0,0,SIZE,SIZE),image.getchannel('A').point(lambda a:255 if a==0 else 0))
    return out.tobytes()


def at_slot(slot):
    sheet,index=divmod(slot,256)
    y,x=divmod(index,16)
    return sheet,x*SIZE,y*SIZE


def stamp(image):
    tight=image.crop(image.getbbox())
    tight.thumbnail((11,11),Image.Resampling.NEAREST)
    out=Image.new('RGBA',(12,12))
    out.paste(tight,((12-tight.width)//2,11-tight.height))
    return out


def canonical(value):
    s=unicodedata.normalize('NFKC',str(value or '')).lower()
    return re.sub(r'[\s_・－-]','',s)


class References:
    def __init__(self, digital_world):
        files=ROOT/'tools'
        self.meta=read(files/'character-appearance.json')
        bands=read(files/'band-members.json').get('members',[])
        self.band_names={n:r for r in bands for n in [r.get('name'),r.get('jp'),*(r.get('aliases') or [])] if isinstance(n,str)}
        self.band_ids={str(r['id']):r for r in bands if r.get('id')}
        self.pokemon_names=read(files/'pixel_sources/pokemon-names.json')
        self.pokemon=Image.open(files/'pixel_sources/pokemon.png').convert('RGBA')
        self.digimon={}
        if not digital_world:
            return
        folder=digital_world/'digitalpartner_sprites'
        species=read(digital_world/'plugins/dsh-plugin-digital-world/data/digimon.json')['species']
        matches=read(folder/'plugin_match_report.json')['matches']
        by_species={row['plugin_id']:folder/(row['id']+'_f0.png') for row in matches}
        exact={canonical(p.name.removesuffix('_f0.png')):p for p in folder.glob('*_f0.png')}
        index=defaultdict(set)
        for entry in species:
            img=by_species.get(entry['id']) or exact.get(canonical(entry['name']))
            if not img or not img.is_file():
                continue
            for field in ('kanji','zh','name'):
                value=canonical(entry.get(field))
                if value:
                    index[value].add(img)
        self.digimon={k:next(iter(v)) for k,v in index.items() if len(v)==1}

    def original(self,char):
        metadata=self.meta.get(char['id'],{})
        if char['work']!='数码宝贝':
            return None
        keys={canonical(s) for s in (char['name'],char.get('alias',''),metadata.get('original',''))}
        matches={self.digimon[k] for k in keys if k in self.digimon}
        if len(matches)!=1:
            return None
        with Image.open(next(iter(matches))) as image:
            result=image.convert('RGBA')
        return result if result.getbbox() else None

    def detailed(self,char):
        meta=self.meta.get(char['id'],{})
        band={}
        if char['work']=='BanG Dream!':
            band=self.band_ids.get(char['id']) or self.band_names.get(char['name'],{})
        src=char.get('img','')
        ref=None
        if src and not src.startswith('pixel/') and (ROOT/'dist'/src).is_file():
            with Image.open(ROOT/'dist'/src) as f:
                ref=f.convert('RGBA')
        palette=traits(char,ref,band,meta)
        monster=pick_pokemon(char,meta,self.pokemon_names,self.pokemon)
        return build(char,palette,monster)


def color_distance(a,b):
    return sum((a[i]-b[i])**2 for i in range(3))


def alternatives(base,large,id):
    """Recover adjacent colors from their original high-res hair/garment pixels.

    Face centers, transparent margins and the accepted palette are protected. For
    generic figures, the secondary pass moves an existing hair/collar seam by one pixel.
    """
    rand=random.Random(seed(id))
    tight=large.crop(large.getbbox())
    small=tight.copy()
    small.thumbnail((11,11),Image.Resampling.NEAREST)
    sw,sh=small.size
    sx,sy=(12-sw)//2,11-sh
    options=[]
    pixels=base.load()
    for y in range(sy,sy+sh):
        for x in range(sx,sx+sw):
            orig=pixels[x,y]
            if orig[3]<220:
                continue
            fx,fy=(x-sx+.5)/sw,(y-sy+.5)/sh
            if .30<fx<.70 and .34<fy<.61:
                continue
            left=(x-sx)*tight.width/sw;top=(y-sy)*tight.height/sh
            patch=tight.crop((int(left),int(top),math.ceil(left+tight.width/sw),math.ceil(top+tight.height/sh)))
            nearby=Counter(p for p in patch.getdata() if p[3]>=235)
            for tone,n in nearby.most_common(3):
                if color_distance(orig,tone)<32**2 or n<max(1,patch.width*patch.height*.07):
                    continue
                score=3+n/(patch.width*patch.height)+rand.random()*.48
                options.append((score,x,y,(*tone[:3],orig[3])))
            # A fallback inherits the hue already touching this local contour.
            adjacent=[]
            for dx,dy in [(-1,0),(1,0),(0,-1),(0,1)]:
                if 0<=x+dx<12 and 0<=y+dy<12:
                    px=pixels[x+dx,y+dy]
                    if px[3]>=235 and 42**2<=color_distance(orig,px)<=210**2:
                        adjacent.append(px)
            for tone,n in Counter(adjacent).most_common(2):
                options.append((1+n*.13+rand.random()*.40,x,y,(*tone[:3],orig[3])))
    ordered=[];seen=set()
    for _,x,y,tone in sorted(options,reverse=True):
        if (x,y,tone) not in seen:
            ordered.append((x,y,tone));seen.add((x,y,tone))
    return ordered


def distinct(base,large,identifier,used):
    choices=alternatives(base,large,identifier)
    for n in (1,2,3):
        for group in combinations(choices[:70],n):
            xy={(x,y) for x,y,_ in group}
            if len(xy)!=n:
                continue
            if n>1:
                xx,yy=zip(*xy)
                if max(xx)-min(xx)+max(yy)-min(yy)>5:
                    continue
            candidate=base.copy()
            for x,y,col in group:
                candidate.putpixel((x,y),col)
            if visible(candidate) not in used:
                return candidate
    raise ValueError('No distinct silhouette-preserving drawing for '+identifier)


def refine(digital_world,baseline):
    dist=ROOT/'dist';pixel=dist/'pixel'
    sprites=assignment(pixel/'index.js')
    if sprites['size']!=SIZE or sprites['grid']!=16:
        raise ValueError('Expected the 12-pixel, 16-column edition atlas')
    chars={c['id']:c for c in assignment(dist/'catalog.js')}
    location={k:at_slot(v[0]) for k,v in sprites['cards'].items()}
    if set(chars)!=set(location):
        raise ValueError('Catalog and drawing identifiers differ')
    sheets={n:Image.open((baseline/f'stamps-{n}.png') if baseline else (pixel/f'atlas-{n:03d}.png')).convert('RGBA') for n in sorted({a for a,_,_ in location.values()})}
    tiles={}
    groups=defaultdict(list)
    for id,(n,x,y) in location.items():
        tile=sheets[n].crop((x,y,x+SIZE,y+SIZE))
        if not tile.getbbox():raise ValueError('Invisible tile '+id)
        tiles[id]=tile;groups[visible(tile)].append(id)
    used=set(groups)
    repeats=[members for members in groups.values() if len(members)>1]
    if not repeats:
        print(f'{len(used):,} unique stamps verified.');return
    source=References(digital_world)
    stats=Counter()
    for members in repeats:
        references={id:source.original(chars[id]) for id in members}
        # Keep the accepted curated stamp first, then the best available uncited
        # original in this identical group. Species references may replace the group.
        frozen=[id for id in members if id in FIXED]
        if len(frozen)>1:raise ValueError('Two fixed portraits share a stamp')
        keeper=next(iter(frozen),None) or next((id for id in members if references[id] is None),None)
        for id in sorted(members):
            if id==keeper:continue
            base,full=tiles[id],references[id]
            if full is not None:
                base=stamp(full);stats['matched species references']+=1
            if full is None or visible(base) in used:
                full=source.detailed(chars[id]) if full is None else full
                base=distinct(base,full,id,used);stats['local seam/contour refinements']+=1
            tiles[id]=base;used.add(visible(base))
            n,x,y=location[id];sheets[n].paste(base,(x,y))
    keys=[visible(tile) for tile in tiles.values()]
    if len(set(keys))!=len(keys) or any(not tile.getbbox() for tile in tiles.values()):
        raise ValueError('Character-stamp visibility/uniqueness verification failed')
    for n,im in sheets.items():
        dest=pixel/f'atlas-{n:03d}.png';temp=dest.with_suffix('.part')
        im.save(temp,format='PNG',optimize=True);temp.replace(dest)
    print(f'{len(tiles):,} visible unique stamps. {dict(stats)}',flush=True)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--digital-world',type=Path)
    parser.add_argument('--baseline',type=Path)
    args=parser.parse_args()
    refine(args.digital_world,args.baseline)
