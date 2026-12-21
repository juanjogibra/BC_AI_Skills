import sys,zipfile,re
from lxml import etree
W='http://schemas.openxmlformats.org/wordprocessingml/2006/main'
doc=etree.fromstring(zipfile.ZipFile(sys.argv[1]).read('word/document.xml'))
pat=sys.argv[2]; seen=set()
for tr in doc.iter('{%s}tr'%W):
    cells=[]
    for tc in tr.iterfind('.//{%s}tc'%W):
        if tc.getparent() is not None and etree.QName(tc.getparent()).localname not in ('tr','sdtContent'): pass
        b=[d.get('{%s}xpath'%W).split('/')[-1].replace('ns0:','').replace('[1]','') for d in tc.iter('{%s}dataBinding'%W)]
        t=''.join(tc.itertext()).strip()
        cells.append(('|'.join(b) or '"'+t[:25]+'"'))
    s=' ; '.join(cells)
    if re.search(pat,s) and s not in seen:
        seen.add(s); print('ROW:',s)
for p in doc.iter('{%s}p'%W):
    t=''.join(p.itertext())
    if re.search(r'Fecha venc|Vencim|DueDate',t) and len(t)<120:
        b=[d.get('{%s}xpath'%W).split('/')[-1] for d in p.iter('{%s}dataBinding'%W)]
        print('P:',repr(t),b)
