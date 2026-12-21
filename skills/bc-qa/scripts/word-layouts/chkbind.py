"""Valida los dataBinding de un diseño Word de BC contra su parte customXml (NavWordReportXmlPart).
Uso: python chkbind.py <docx> [filtro]  -> lista cada control enlazado con su estado:
  OK / NS (namespace distinto) / STORE (storeItemID distinto) / NOPATH (la ruta no existe en la parte XML)
y la cadena de repeaters que lo contienen."""
import sys, zipfile, re
from lxml import etree
W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'
W15 = 'http://schemas.microsoft.com/office/word/2012/wordml'
DS = 'http://schemas.openxmlformats.org/officeDocument/2006/customXml'
ns = {'w': W, 'w15': W15}
z = zipfile.ZipFile(sys.argv[1])
flt = sys.argv[2] if len(sys.argv) > 2 else ''
# localizar la parte NavWordReportXmlPart y su itemID
part = None
for n in z.namelist():
    if re.match(r'customXml/item\d+\.xml$', n):
        raw = z.read(n)
        try:
            root = etree.fromstring(raw)
        except Exception:
            continue
        if 'microsoft-dynamics-nav/reports' in (etree.QName(root).namespace or ''):
            props = n.replace('item', 'itemProps')
            pid = etree.fromstring(z.read(props)).get('{%s}itemID' % DS)
            part = (n, root, pid)
if not part:
    sys.exit('sin parte NavWordReportXmlPart')
pname, proot, pid = part
pns = etree.QName(proot).namespace
print('PARTE', pname, 'ns', pns, 'itemID', pid)
# rutas existentes (sin índices)
paths = set()
def walk(el, pre):
    p = pre + '/' + etree.QName(el).localname
    paths.add(p)
    for c in el:
        if isinstance(c.tag, str):
            walk(c, p)
walk(proot, '')
doc = etree.fromstring(z.read('word/document.xml'))
def norm(xp):
    return re.sub(r'\[\d+\]', '', re.sub(r'ns\d+:', '', xp or ''))
def chain(el):
    out = []
    a = el.getparent()
    while a is not None:
        if a.tag == '{%s}sdt' % W:
            pr = a.find('w:sdtPr', ns)
            if pr.find('w15:repeatingSection', ns) is not None:
                db = pr.find('w15:dataBinding', ns)
                if db is None:
                    db = pr.find('w:dataBinding', ns)
                out.append(norm(db.get('{%s}xpath' % W)).split('/')[-1] if db is not None else 'RS?')
        a = a.getparent()
    return '<'.join(out)
bad = 0
for sdt in doc.iter('{%s}sdt' % W):
    pr = sdt.find('w:sdtPr', ns)
    db = pr.find('w15:dataBinding', ns)
    if db is None:
        db = pr.find('w:dataBinding', ns)
    if db is None:
        continue
    xp = db.get('{%s}xpath' % W)
    pm = db.get('{%s}prefixMappings' % W) or ''
    st = db.get('{%s}storeItemID' % W)
    kind = 'RS' if pr.find('w15:repeatingSection', ns) is not None else 'F'
    m = re.search(r"xmlns:ns0='([^']*)'", pm)
    status = []
    if m and m.group(1) != pns:
        status.append('NS=' + m.group(1).split('/reports/')[-1])
    if st and st.lower() != (pid or '').lower():
        status.append('STORE')
    if norm(xp) not in paths:
        status.append('NOPATH')
    s = ','.join(status) or 'OK'
    if s != 'OK':
        bad += 1
    line = f'{s:8} {kind:2} {norm(xp)}  [{chain(sdt)}]'
    if not flt or re.search(flt, line):
        print(line)
print('incorrectos:', bad)
