"""Generate a small vocabulary index. Usage: python scripts/books/reading-index.py VERIFIED_PDFS
No PDF copy or excerpt is published. Retain only word forms and their first page in a bounded sample.
Existing samples can be reused only when the edition hash is identical.
"""
from pathlib import Path
from collections import Counter
from hashlib import sha256
import re
import sys
import json
import pymupdf as pdf
pdf.TOOLS.mupdf_display_errors(False)
pdf.TOOLS.mupdf_display_warnings(False)
cache=Path(sys.argv[1])
target=Path('public/books/reading-index.json')
def load(p):
    return json.loads(Path(p).read_text())
last=load(target) if target.exists() else {}
index={}
dictionary=load("public/books/english-plus.json") | load("public/books/meanings.json")
trivial=set("""a about access according activities activity adapted after agency all also america american an and
another answer answers are around article as at attribution author authors available back based be
before below block book building bureau but by can canada center cf change changes chapter
city class college come commons complete connect content contents continue copy copyright could course create
creative credits current data department description did different digital directions do document each edition education
educational end english eric example examples exercise family federal figure file financial first following for
form found four from funded funding general given go goals group guide had has have
he her here him his how http i i'm if illustrated image in including index
information institute instructor internet into introduction is it its just keep language learner learning lesson
level library license licensed link list literacy look made many material materials may more most
mr much must my name national near need new next no not note notes now
number of off on one only open opening opportunities or order original other our out
page pages part pdf people permission personal photo plan please point practice press print printed
program project provided public published publishing question questions read reading really record records reference reprinted
required reserved resource resources result review revised right rights s said same say says scanned
section see self service session she sheet should site skill skills so some source state
statement steps story student students study subject table teacher teachers team terms text than thank
that the their them then there these they this those three time title to toronto
total training two unit university up us use used version very volume was washington way
we website went were weve what when where which who why will with words work
workbook worksheets world would write www year yes yet york you your""".split())
def vocab(pages,full,term=''):
    locations={}
    count=Counter()
    for page,text in pages:
        for form in re.findall(r"\b[a-zA-ZéÉ]+(?:['’][a-zA-ZéÉ]+)*\b",text):
            word=form.lower().replace('’',"'")
            if len(word)>25:continue
            locations.setdefault(word,page)
            count[word]+=1
    def score(w):
        root=w.rstrip('s')
        return (w==term, w not in trivial and len(w)>3 and (w in dictionary or root in dictionary), min(count[w],8), w in dictionary, -locations[w])
    # Sort independently of the word order so the index never encodes a passage.
    ordered=sorted(sorted(count),key=score,reverse=True)
    if not full:ordered=[t for t in ordered if len(t)>2 and t not in trivial][:95]
    return {w:locations[w]for w in ordered}
# Two scans use decorative hand lettering. These individual page references were
# checked against the plates and apply only to the exact scans below.
checked={
    'pdf-art-ia22':('ab65afcb709beb00c146a0a0cd1f930bdda8b0b0c3a78b2aa68ac858a91e023a',
        dict(apple=9,bed=47,bit=11,cut=13,dealt=15,eat=17,fought=19,got=21,had=23,jumped=25,
            knelt=27,large=47,longed=29,mourned=31,nodded=33,opened=35,peeped=37,pie=9,
            quartered=39,ran=41,sang=43,slice=47,took=45)),
    'pdf-art-ia57':('6230735f45c11103010306c0fa75d7faa2f2c4b244859443117afd90b2665da4',
        dict(away=17,brought=28,called=20,day=9,hearts=5,king=20,knave=13,made=5,
            queen=5,steal=32,stole=13,summer=9,tarts=5,took=17))
}
def add(b):
    uid=b['id']
    f=b.get('pdf')
    if not f or f.get('document')=='picture':
        path=Path('content/picture-readings/'+uid+'.json') if f else Path('public/books/'+uid+'/pages.json')
        pages=load(path)['pages']
        result=vocab(enumerate(pages,2 if f else 1),True)
        index[uid]={"kind":"story","words":result}
        return
    if uid in checked:
        digest,result=checked[uid]
        first,last_page=min(result.values()),max(result.values())
        if digest!=f['sha256'] or first<1 or last_page>b['pages']:raise ValueError(uid+' check plates again')
        index[uid]={"kind":"sample","words":result,"first":first,"last":last_page,"digest":digest}
        return
    path=cache/(uid+'.pdf')
    cached=last.get(uid,{})
    if not path.exists() and cached.get('digest')==f['sha256']:
        index[uid]=cached
        return
    if not path.exists():return
    if sha256(path.read_bytes()).hexdigest()!=f['sha256']:raise ValueError(uid+' edition mismatch')
    with pdf.open(path) as doc:
        if doc.page_count!=b['pages']:raise ValueError(uid+' page count')
        start=max(1,min(f.get('start',1),doc.page_count))
        pages=[]
        for n in range(start,min(doc.page_count+1,start+16)):
            text=doc[n-1].get_text()
            if len(text.strip())>=36:pages.append((n,text))
            if sum(len(s)for _,s in pages)>=11000:break
        if not pages:return
        result=vocab(pages,False,f['term'])
        if f.get('url','').startswith('https://archive.org/'):
            result={w:n for w,n in result.items() if w in dictionary or w.rstrip('s') in dictionary or w==f['term']}
        if len(result)>=8:
            index[uid]={"kind":"sample","words":result,"first":pages[0][0],"last":pages[-1][0],"digest":f['sha256']}
for b in load("content/library.json")+load("content/editions.json"):add(b)
target.write_text(json.dumps(index,separators=(',',':'),ensure_ascii=False)+'\n')
print(Counter(x["kind"]for x in index.values()),target.stat().st_size)
