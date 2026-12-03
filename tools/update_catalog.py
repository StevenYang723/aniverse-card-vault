"""Build the fixed identity pool from a Bangumi Archive ZIP and PokeAPI species tables.

Usage: python3 tools/update_catalog.py ARCHIVE.zip names.csv species.csv
Credit lists are selected before appearance data; missing pictures never remove roles.
"""
import argparse
import collections
import csv
import json
import math
import re
import unicodedata
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
TOOLS = ROOT / "tools"
DIST = ROOT / "dist"
ROLE = {1: "主角", 2: "配角", 3: "客串"}
GRADE = {95: "UR", 84: "SSR", 72: "SR", 59: "R", 40: "N"}
EXTRA_SERIES = {"鬼灭之刃": "动漫", "刀剑神域": "轻小说", "Fate/stay night": "游戏", "崩坏：星穹铁道": "游戏"}
# Explicit forms and aliases not always identified by the archive's form relation.
IDENTITIES = [
    (3453, 3455), (7043, 181866), (7073, 181308), (16495, 17669), (2010, 46229),
    (109857, 176268), (111041, 176269, 181130), (125940,181026), (111048,181028),
    (111046,197493), (125944,197492), (111043,211883), (152028,215853), (151563,215855),
    (124794,124795),
]
OFFICIAL_BGM = {"sao-agil":16493,"sao-alice02":29735,"sao-asuna":16490,
    "sao-bercouli":68657,"sao-eldrie":67934,"sao-fanatio":68535,"sao-fizel":68534,
    "sao-gabriel":72658,"sao-kikuoka":45792,"sao-kirito":16489,"sao-klein":16491,
    "sao-leafa":17646,"sao-linel":68533,"sao-lisbeth":16494,"sao-renri":73389,
    "sao-ronye":67416,"sao-selka":66689,"sao-silica":16496,"sao-sinon":25240,
    "sao-tieze":67417,"sao-vassago":52699,"rail-1303":131266,"demon-shinobu":57310}
# Homonyms / unrelated titles that would otherwise hit a franchise title prefix.
FALSE_TITLES = re.compile(r'海賊王の(?:求婚|結婚)|龙与虎.*秘め事',re.I)
GENERIC = {'旁白','ナレーション','ナレーター','解说','解説','地球','黑影人'}
AMBIGUOUS_NAMES = {'主角','主人公','玩家','队长','女主人公','男主人公','父亲','母亲','旁白','兄','妹','父','母','老师','先生','小孩','士兵','店员','路人','？？？','???'}
def folded(value):
    return unicodedata.normalize("NFKC",value).casefold().strip()
def namekey(value):
    return re.sub(r'[\s·•・･－/／　]', '',folded(value))
def read_json(name):
    return json.loads((TOOLS/name).read_text())
def write_json(path,data,pretty=False):
    path.write_text(json.dumps(data,ensure_ascii=False,indent=1 if pretty else None,separators=None if pretty else (',',':'))+'\n')
def entries(z,table):
    with z.open(table+'.jsonlines') as f:
        for line in f:
            yield json.loads(line)
def field(info,label):
    m=re.search(r'(?:^|\n)\s*\|\s*(?:'+label+r')\s*=[ \t]*([^\r\n\|{}]+)',info)
    return m[1].strip() if m else ''
def char_name(d):
    return field(d['infobox'],'简体中文名|中文名') or d['name']
def find_subjects(z):
    types,patterns={},{}
    for line in (TOOLS/'franchises.tsv').read_text().splitlines():
        cat,w,pattern=line.split('|',2);types[w]=cat;patterns[w]=pattern
    for w,cat in EXTRA_SERIES.items():
        types[w]=cat;patterns[w]=re.escape(w)
    aliases=read_json('franchise-aliases.json')
    names=list(patterns)
    pattern=re.compile('|'.join('(?P<f'+str(i)+'>'+patterns[w]+''.join('|^'+re.escape(folded(k)) for k in aliases.get(w,[]))+')' for i,w in enumerate(names)),re.I)
    reviewed=read_json('related-subjects.json')
    selected={}
    for s in entries(z,'subject'):
        if s['type'] not in (1,2,4) or s['nsfw']:continue
        title=s['name_cn'] or s['name']
        if FALSE_TITLES.search(title+' '+s['name']):continue
        m=pattern.match(folded(s['name_cn'])) or pattern.match(folded(s['name']))
        reviewed_work=reviewed.get(str(s['id']),{}).get('series')
        if m or reviewed_work:
            selected[s['id']]=(names[int(m.lastgroup[1:])] if m else reviewed_work,title,s['type'])
    return types, selected
def evidence(z,subjects):
    credits=collections.defaultdict(dict)
    for line in entries(z,'subject-characters'):
        cid,sid,role=line['character_id'],line['subject_id'],line['type']
        if sid in subjects and role in ROLE:
            credits[cid][sid]=min(credits[cid].get(sid,3),role)
    people={d['id']:d for d in entries(z,'character') if d['id'] in credits}
    return credits,people
class Identities:
    def __init__(self,ids):self.parents={k:k for k in ids}
    def root(self,k):
        p=self.parents[k]
        if p!=k:self.parents[k]=self.root(p)
        return self.parents[k]
    def join(self,a,b):
        if a in self.parents and b in self.parents:
            x,y=self.root(a),self.root(b)
            if x!=y:self.parents[max(x,y)]=min(x,y)
def traits(d):
    box=d['infobox'];summary=d.get('summary','')
    result={'original':d['name']}
    for key,regex in [('gender','性别|性別'),('hair','发色|髪色|髮色'),('eyes','瞳色|眼睛颜色'),('species','种族|種族|物种')]:
        val=field(box,regex)
        if val:result[key]=val[:48]
    # Capture visual phrases instead of distributing whole character biographies.
    clues=re.findall(r'(?:黑|白|銀|银|粉|蓝|藍|金|茶|棕|赤|橙|红|紅|绿|緑|紫|黄|灰|水|桃|青)(?:色|褐色|灰色|金色)?(?:的)?(?:长发|長髮|长髮|短发|短髮|短髪|長髪|ロングヘア|马尾|髮|发|髪|眼睛|双瞳|眼瞳|瞳孔|瞳)|双马尾|ツインテール|ポニーテール|呆毛|黑框眼镜|黑色制服|黑发|銀髪|双刀|赤瞳|獣耳|猫耳|猫妖|机械人|機器人|蝴蝶发饰|金髪|长弓|銀髮|狐耳|红色围巾|尖耳朵',summary)
    if clues:result['description']='、'.join(dict.fromkeys(clues[:14]))
    return result
def prepare_seed():
    old={int(i[2:]):(i,n,w) for line in (TOOLS/'legacy-identities.tsv').read_text().splitlines() for i,n,w in [line.split('\t',2)]}
    official=read_json('official-characters.json')
    bind={};unmatched=[]
    for c in official:
        cid=OFFICIAL_BGM.get(c['id']) or (int(c['archive'].split('/')[-1]) if c.get('archive') else None)
        if cid:bind[cid]=c
        else:unmatched.append(c)
    return old,bind,unmatched
def resolve(people,credits,subjects,z,old,official):
    eligible={cid for cid,p in people.items() if p['role']==1 and char_name(p) not in GENERIC and p['name'].strip()}
    groups=Identities(eligible)
    for e in entries(z,'person-relations'):
        if e['person_type']=='crt' and e['relation_type']==2001:
            groups.join(e['person_id'],e['related_person_id'])
    for group in IDENTITIES:
        for cid in group[1:]:groups.join(group[0],cid)
    # Exact machine IDs take precedence over transliteration, which can collide.
    index={}
    for cid in sorted(eligible):
        p=people[cid];cn=char_name(p);jp=p['name']
        if cn in AMBIGUOUS_NAMES or jp in AMBIGUOUS_NAMES:continue
        work=collections.Counter(subjects[s][0] for s in credits[cid]).most_common(1)[0][0]
        k=(work,namekey(cn),namekey(jp))
        if k in index:groups.join(cid,index[k])
        else:index[k]=cid
    components=collections.defaultdict(list)
    for cid in sorted(eligible):components[groups.root(cid)].append(cid)
    return components
def materialize(components,credits,people,subjects,types,old,official):
    output=[];appearance={};represented=set()
    for members in components.values():
        legacy=[i for i in members if i in old];branded=[i for i in members if i in official]
        leadid=(branded or legacy or members)[0]
        basic=people[leadid]; name=char_name(basic);credit={}
        for cid in members:
            for s,role in credits[cid].items():credit[s]=min(credit.get(s,3),role)
        by_work=collections.defaultdict(list)
        for s,r in credit.items():by_work[subjects[s][0]].append((s,r))
        work=max(by_work,key=lambda w:(sum(4-r for _,r in by_work[w]),len(by_work[w])))
        id='bg'+str(leadid)
        if legacy:
            id,name,work=old[legacy[0]]
        if branded:
            brand=official[branded[0]];id,name,work=brand['id'],brand['name'],brand['work']
        selected=by_work.get(work) or [(s,r) for s,r in credit.items()]
        role=min(r for _,r in selected);leads=sum(r==1 for _,r in selected)
        score=95 if leads>=4 else 84 if role==1 else 72 if role==2 and len(selected)>=3 else 59 if role==2 else 40
        row=dict(id=id,name=name,work=work,kind=types[work],rank=GRADE[score],importance=score,role=ROLE[role],works=len(selected),leads=leads,media=len({subjects[s][2] for s,_ in selected}),fans=max(people[i]['collects'] for i in members),first=subjects[min(selected,key=lambda v:(v[1],v[0]))[0]][1],source='https://bangumi.tv/character/'+str(leadid))
        if branded:
            for k in ('rank','importance','role','source','reason','img'):
                if k in brand:row[k]=brand[k]
            row['archive']='https://bangumi.tv/character/'+str(leadid)
        elif legacy:row['img']='portraits/'+str(legacy[0])+'.webp'
        others=sorted(set(by_work)-{work})
        if others:row['series']=others
        aliases=[]
        for member in [leadid]+[i for i in members if i!=leadid]:
            p=people[member]
            for label in [char_name(p),p['name']]:
                for word in re.split(r'\s*[/／]\s*',label):
                    if word and word!=row['name'] and word not in aliases:aliases.append(word)
        if aliases:row['alias']=' / '.join(aliases[:12])
        redirect=[old[i][0] for i in legacy]+[official[i]['id'] for i in branded]
        redirect=[a for a in redirect if a!=id]
        if redirect:row['legacyIds']=redirect
        appearance[id]=traits(basic)
        output.append(row);represented.update(members)
    return output,appearance,represented
def add_pokedex(rows,appearance,names_file,species_file):
    with names_file.open() as f:
        names=collections.defaultdict(dict)
        for row in csv.DictReader(f):names[int(row['pokemon_species_id'])][int(row['local_language_id'])]=row['name']
    with species_file.open() as f:species=list(csv.DictReader(f))
    by_name={}
    for c in rows:
        if '宝可梦' not in [c['work'],*c.get('series',[])]:continue
        for name in [c['name'],appearance.get(c['id'],{}).get('original','')]:
            if name:by_name[namekey(name)]=c
    if namekey('小智的皮卡丘') in by_name:by_name[namekey('皮卡丘')]=by_name[namekey('小智的皮卡丘')]
    for s in species:
        num=int(s['id']);nm=names[num][12]
        c=next((by_name[namekey(n)] for n in [nm,names[num].get(1,''),names[num].get(4,'')] if namekey(n) in by_name),None)
        if c is None:
            special=s['is_legendary']=='1' or s['is_mythical']=='1'
            score=72 if special else 59
            c=dict(id='pk'+str(num),name=nm,work='宝可梦',kind='游戏',rank=GRADE[score],importance=score,role='传说物种' if special else '图鉴物种',works=1,first='全国图鉴 No. '+str(num).zfill(4),reason='全国图鉴物种。以其在系列设定中的定位评级。',source='https://www.pokemon.com/us/pokedex/'+s['identifier'])
            rows.append(c)
        c['dex']=num;appearance.setdefault(c['id'],{}).update(dex=num,species='宝可梦',original=names[num].get(1,nm))
    return len(species)
def build(args):
    types=None
    with zipfile.ZipFile(args.archive) as z:
        types,subjects=find_subjects(z)
        refs,people=evidence(z,subjects)
        old,branded,other=prepare_seed()
        components=resolve(people,refs,subjects,z,old,branded)
        rows,art,covered=materialize(components,refs,people,subjects,types,old,branded)
    represented={x for r in rows for x in [r['id'],*r.get('legacyIds',[])]}
    # Old published cards still work even if a source is renamed or retired.
    for seed in [*branded.values(),*other]:
        if seed['id'] not in represented:rows.append(dict(seed));represented.add(seed['id'])
    for cid,(id,n,w) in old.items():
        if id not in represented:raise ValueError('Old identity was lost: '+id+' '+w+' '+n)
    dex=add_pokedex(rows,art,args.pokemon_names,args.pokemon_species)
    merge_bands(rows,art)
    rows.sort(key=lambda c:(c['work'],c['id']))
    if len({c['id'] for c in rows})!=len(rows):raise ValueError('duplicate card ID')
    audit={}
    for w in sorted(types):
        eligible=[k for k in covered if any(subjects[s][0]==w for s in refs[k])]
        members=[r for r in rows if w==r['work'] or w in r.get('series',[])]
        if members:audit[w]={'archive_role_ids':len(eligible),'cards':len(members),'title_credits':len({s for i in eligible for s in refs[i] if subjects[s][0]==w})}
    write_json(TOOLS/'coverage.json',{'snapshot':'Bangumi Archive '+args.snapshot,'franchises':audit,'cards':len(rows),'pokedex_species':dex,'source_subjects_with_roles':len({s for cid in covered for s in refs[cid]}),'archive_ids_represented':len(covered)},True)
    write_json(TOOLS/'character-appearance.json',art)
    from localize_catalog import localize
    localize(rows, DIST)
    (DIST/'catalog.js').write_text('const roster = '+json.dumps(rows,ensure_ascii=False,separators=(',',':'))+';\n')
    print('Built',len(rows),'unique cards across',len(audit),'series.',len(covered),'archive IDs represented.',sum(len(c.get('legacyIds',[])) for c in rows),'legacy redirects.')
def merge_bands(rows,art):
    data=read_json('band-members.json')['members']
    # Join by a verified archive ID first; use exact Japanese/Chinese names for
    # supporting cast added by hand so transliteration never makes a second card.
    by_id={key:c for c in rows for key in [c['id'],*c.get('legacyIds',[])]}
    candidates=[r for r in rows if 'BanG Dream!' in [r['work'],*r.get('series',[])]]
    names=collections.defaultdict(list)
    for r in candidates:
        for n in {r['name'],art.get(r['id'],{}).get('original',''),*r.get('alias','').split(' / ')}:
            if n:names[namekey(n)].append(r)
    for member in data:
        c=by_id.get(member['id'])
        if not c:
            for v in [member.get('jp',''),member['name'],*member.get('aliases',[])]:
                found=names.get(namekey(v),[])
                if len(found)==1:
                    c=found[0];break
        if not c:
            c={'id':member['id'],'name':member['name'],'work':'BanG Dream!','kind':'游戏',
               'works':max(1,member.get('appearances') or 1),'first':member.get('first') or 'BanG Dream!',
               'source':member['source']}
            rows.append(c)
        if c['work']!='BanG Dream!' and 'BanG Dream!' not in c.get('series',[]):
            c.setdefault('series',[]).append('BanG Dream!')
        prior_name=c['name'];c['name']=member['name'];c['role']=member['role']
        c['rank']=member['rank'];c['importance']=next(s for s,g in GRADE.items() if g==c['rank'])
        c['band']=member.get('band','')
        c['instrument']={'guitar':'吉他','mic':'主唱','drums':'鼓','bass':'贝斯','keyboard':'键盘','dj':'DJ','violin':'小提琴'}.get(member.get('instrument',''),'')
        new_aliases=[prior_name,*c.get('alias','').split(' / '),member.get('jp',''),*member.get('aliases',[]),*member.get('otherBands',[])]
        c['alias']=' / '.join(dict.fromkeys(x for x in new_aliases if x and x!=c['name']))
        if c.get('source')!=member['source']:c['lineupSource']=member['source']
        c['reason']=('所属乐队：'+member['band']+'。' if member.get('band') else '')+'依系列剧情定位评定。'
        meta=art.setdefault(c['id'],{})
        for key in ('style','hair','outfit','instrument','band'):
            if member.get(key):meta[key]=member[key]
        meta['original']=member.get('jp') or c['name']
        meta.setdefault('gender','女' if member.get('primaryMember') else '')
if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    for name in ('archive','pokemon_names','pokemon_species'):parser.add_argument(name,type=Path)
    parser.add_argument('--snapshot',default='2026-12-01')
    build(parser.parse_args())
