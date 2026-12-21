import sys,zipfile,re
from lxml import etree
W='http://schemas.openxmlformats.org/wordprocessingml/2006/main'; ns={'w':W,'w15':'http://schemas.microsoft.com/office/word/2012/wordml'}
z=zipfile.ZipFile(sys.argv[1]); pat=sys.argv[2]
for part in [n for n in z.namelist() if re.match(r'word/(document|header\d*|footer\d*)\.xml$',n)]:
    doc=etree.fromstring(z.read(part))
    for p in doc.iter('{%s}p'%W):
        t=''.join(p.itertext())
        if re.search(pat,t):
            # which sdt ancestors / descendants with binding
            info=[]
            for sdt in p.iter('{%s}sdt'%W):
                pr=sdt.find('w:sdtPr',ns); db=pr.find('w:dataBinding',ns)
                if db is None: db=pr.find('w15:dataBinding',ns)
                tag=pr.find('w:tag',ns); al=pr.find('w:alias',ns)
                info.append(('in', (db.get('{%s}xpath'%W).split('/')[-1] if db is not None else 'SIN-BINDING'), db.get('{%s}storeItemID'%W) if db is not None else '', ''.join(sdt.itertext())[:40]))
            a=p.getparent()
            while a is not None:
                if a.tag=='{%s}sdt'%W:
                    pr=a.find('w:sdtPr',ns); db=pr.find('w:dataBinding',ns)
                    info.append(('anc', db.get('{%s}xpath'%W).split('/')[-1] if db is not None else 'SIN-BINDING'))
                a=a.getparent()
            print(part, repr(t[:80]), info)
