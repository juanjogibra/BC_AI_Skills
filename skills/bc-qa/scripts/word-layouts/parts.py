import sys,zipfile,re,collections
from lxml import etree
DS='http://schemas.openxmlformats.org/officeDocument/2006/customXml'
W='http://schemas.openxmlformats.org/wordprocessingml/2006/main'
z=zipfile.ZipFile(sys.argv[1])
for n in sorted(z.namelist()):
    if re.match(r'customXml/item\d+\.xml$',n):
        try: r=etree.fromstring(z.read(n)); q=etree.QName(r); nsn=q.namespace; ln=q.localname
        except Exception as e: nsn='ERR';ln=''
        pid=etree.fromstring(z.read(n.replace('item','itemProps'))).get('{%s}itemID'%DS)
        cols=len(list(r.iter())) if nsn!='ERR' else 0
        print(n,ln,(nsn or '')[-60:],pid,'nodos',cols)
doc=etree.fromstring(z.read('word/document.xml'))
c=collections.Counter()
for db in doc.iter('{%s}dataBinding'%W, '{http://schemas.microsoft.com/office/word/2012/wordml}dataBinding'):
    pm=db.get('{%s}prefixMappings'%W) or ''; m=re.search(r"xmlns:ns0='([^']*)'",pm)
    c[(db.get('{%s}storeItemID'%W), (m.group(1) if m else '')[-50:])]+=1
for k,v in c.items(): print(v,k)
