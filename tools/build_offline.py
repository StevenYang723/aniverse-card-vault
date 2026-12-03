"""Build the full, network-independent card game as a single UTF-8 HTML file."""
import argparse
import base64
from concurrent.futures import ThreadPoolExecutor
import hashlib
import io
import json
import mimetypes
import os
from pathlib import Path
import re
import tempfile

from PIL import Image



ROOT = Path(__file__).resolve().parents[1] / 'dist'
PACKS = ('base', 'anime', 'novel', 'game', 'ip')


def compact(value):
    return json.dumps(value, ensure_ascii=False, separators=(',', ':'))


def read_assignment(path):
    return json.loads(path.read_text(encoding='utf-8').partition(' = ')[2].rstrip().removesuffix(';'))


def inline_script(text):
    return '<script>' + re.sub(r'</script', lambda _:r'<\/script', text, flags=re.I) + '</script>'


def uri(mime, raw):
    return 'data:'+mime+';base64,'+base64.b64encode(raw).decode('ascii')


def local_image(relative):
    path = ROOT / relative
    return uri(mimetypes.guess_type(path.name)[0], path.read_bytes())


def compressed_atlas(relative, cache):
    path = ROOT / relative
    raw = path.read_bytes()
    fingerprint = hashlib.sha256(raw).hexdigest()
    cached = cache/(fingerprint+'.webp')
    if not cached.is_file():
        with Image.open(io.BytesIO(raw)) as img:
            original = img.convert('RGBA')
            output = io.BytesIO()
            img.save(output,format='WEBP',lossless=True,method=4,exact=True)
            image = output.getvalue()
        with Image.open(io.BytesIO(image)) as check:
            if check.convert('RGBA').tobytes()!=original.tobytes():
                raise ValueError(f'Non-lossless atlas conversion: {relative}')
        cached.write_bytes(image)
    return relative, uri('image/webp',cached.read_bytes())


def artwork(cache):
    cache.mkdir(parents=True,exist_ok=True)
    frames = read_assignment(ROOT/'pixel/frames.js')
    tiles = read_assignment(ROOT/'pixel/index.js')
    cells = tiles['grid']**2
    atlas_count = max(slot//cells for slot,_ in tiles['cards'].values())+1
    paths = ['pixel/frames/'+p for p in frames['files']]
    paths.extend('pixel/atlas-'+str(n).zfill(3)+'.png' for n in range(atlas_count))
    with ThreadPoolExecutor(max_workers=min(4,os.cpu_count() or 1)) as executor:
        images = dict(executor.map(lambda name:compressed_atlas(name,cache),paths))
    more = {'assets/earth.webp',*(f'assets/foil-{k}.webp' for k in PACKS)}
    for folder in ('materials','art'):
        more.update(p.relative_to(ROOT).as_posix() for p in (ROOT/folder).glob('*.png'))
    for path in sorted(more):
        images[path] = local_image(path)
    return images


def packed_catalog():
    """Keep the production shape intact and share the most repeated string columns."""
    people = read_assignment(ROOT/'catalog.js')
    present = set().union(*(row.keys() for row in people))
    keys = sorted(present,key=lambda k:(-sum(k in row for row in people),k))
    dictionaries = {}
    for key in keys:
        if key=='source':
            continue
        values = [c[key] for c in people if key in c]
        if all(isinstance(v,str) for v in values) and len(set(values))*2<len(values):
            dictionaries[key] = {value:i for i,value in enumerate(dict.fromkeys(values))}
    rows = []
    for c in people:
        row = []
        for k in keys:
            if k not in c:
                value = None
            else:
                value = c[k]
                if value is None:
                    raise ValueError('Null catalog field needs an explicit null marker')
                if k in dictionaries:
                    value = dictionaries[k][value]
                elif k=='source' and c['id'].startswith('bg') and value=='https://bangumi.tv/character/'+c['id'][2:]:
                    value = 0
            row.append(value)
        while row and row[-1] is None:
            row.pop()
        rows.append(row)
    dicts = [list(dictionaries[k]) if k in dictionaries else None for k in keys]
    return ('const roster=(()=>{const keys='+compact(keys)+',tables='+compact(dicts)+';return '+compact(rows)+
            '.map(row=>{const c={};for(let i=0;i<row.length;i++){const v=row[i];if(v!==null)c[keys[i]]=tables[i]?tables[i][v]:v}'
            "if(c.source===0)c.source='https://bangumi.tv/character/'+c.id.slice(2);return c})})();")


def css(path):
    text = (ROOT/path).read_text(encoding='utf-8')
    def image(m):
        source = m.group(1).strip().strip('"\'')
        if source.startswith(('#','data:')):
            return m[0]
        return 'url("'+local_image((Path(path).parent/source).as_posix())+'")'
    return re.sub(r'url\(([^)]+)\)',image,text)


def replacement(source,old,new):
    if source.count(old)!=1:
        raise ValueError('Production asset reference changed: '+old)
    return source.replace(old,new,1)


def javascript(path):
    if path=='catalog.js':
        return packed_catalog()
    source = (ROOT/path).read_text(encoding='utf-8')
    if path=='pixel/renderer.js':
        # All crops, viewBox coordinates, drag/zoom and print code are the original implementation.
        for expression in ("'art/'+curated[id]+'.png'",
                           "'pixel/frames/'+files[Math.floor(position/(cols*rows))]",
                           "'pixel/atlas-'+String(Math.floor(tile/cells)).padStart(3,'0')+'.png'"):
            source = replacement(source,expression,'offlineImage('+expression+')')
    elif path=='card-print.js':
        source = replacement(source,"image.src='materials/'+k+'.png'","image.src=offlineImage('materials/'+k+'.png')")
    elif path=='app.js':
        source = replacement(source,'src="assets/earth.webp"', '''src="'+offlineImage('assets/earth.webp')+'"''')
        source = replacement(source,"url(assets/foil-'+type+'.webp)", """url('+offlineImage('assets/foil-'+type+'.webp')+')""")
    return source


def static_image_tag(match):
    """Inline fallback images and make the source JPEG downloadable on file:// too."""
    tag=match[0]
    downloadable=False
    def embed(attr):
        nonlocal downloadable
        path=attr[2].split('?',1)[0].removeprefix('./')
        if not re.fullmatch(r'[A-Za-z0-9_/-]+\.(?:png|jpg|jpeg|webp)',path,re.I):
            return attr[0]
        if attr[1]=='href' and tag.startswith('<a'):
            downloadable=Path(path).name
        return attr[1]+'="'+local_image(path)+'"'
    tag=re.sub(r'\b(src|href)="([^"]+)"',embed,tag)
    if downloadable and ' download' not in tag:
        tag=tag[:-1]+' download="'+downloadable+'">'
    return tag


def build(destination,cache):
    images = artwork(cache)
    page = (ROOT/'index.html').read_text(encoding='utf-8')
    # An explicit offline CSP also prevents a future UI change from fetching remote resources.
    page = page.replace('<head>','<head><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; '
                        'script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data: blob:; '
                        'connect-src \'none\'; media-src data: blob:; font-src data:; form-action \'none\'">',1)
    if 'id="startup-card"' not in page or 'art/asuka-card.jpg' not in page or 'data:image/jpeg;base64,' not in page:
        raise ValueError('The production fallback needs a visible embedded portrait and full-card link')
    page=re.sub(r'<(?:img|a)\b[^>]*>',static_image_tag,page)
    page,n = re.subn(r'<link rel="stylesheet" href="([^"]+)"\s*/?>',
                     lambda m:'<style>'+css(m[1].split('?')[0])+'</style>',page)
    if n<2:
        raise ValueError('Production styles missing')
    assets = inline_script("const offlineImages="+compact(images)+";function offlineImage(path){"
                           "const image=offlineImages[path];if(!image)throw Error('缺少离线图片 '+path);return image}")
    # Register startup listeners first, after their target elements exist. Scripts
    # in the original deferred order then execute against the complete static DOM.
    scripts=[]
    def entry(tag):
        scripts.append(inline_script(javascript(tag[1].split('?')[0])))
        return ''
    page,n = re.subn(r'<script\b[^>]*?\bsrc="([^"]+)"[^>]*>\s*</script>',entry,page)
    if n<6 or '</body>' not in page:
        raise ValueError('Production entry scripts missing')
    page=page.replace('</body>',assets+''.join(scripts)+'</body>',1)
    destination.parent.mkdir(parents=True,exist_ok=True)
    temp=destination.with_suffix('.part')
    temp.write_text(page, encoding='utf-8')
    temp.replace(destination)
    print(f'{len(images)} embedded local images; {destination.stat().st_size:,} bytes. {destination}',flush=True)


if __name__=='__main__':
    cmd=argparse.ArgumentParser(description=__doc__)
    cmd.add_argument('output',type=Path)
    cmd.add_argument('--cache',type=Path,default=Path(tempfile.gettempdir())/'aniverse-offline-image-cache')
    args=cmd.parse_args()
    build(args.output.resolve(),args.cache.resolve())
