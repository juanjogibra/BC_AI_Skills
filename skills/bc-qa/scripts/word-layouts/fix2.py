"""Correcciones de enlaces por fila / fuera de repeater, repeater de fila y nodos nuevos en la parte NAV.
Uso: python fix2.py <src.docx> <dst.docx> <cfg.json>
ops:
 {"op":"rebind_row","row":["A","B"],"from":"B","topath":"Header/Totals/X"}      # solo en filas cuyos enlaces son exactamente A,B
 {"op":"rebind_outside","from":"F","topath":"Header/Totals/X"}                  # solo controles F sin repeater por encima
 {"op":"repeat_row","row":["A","B"],"rs":"Header/DueDateLine","map":{"A":"DueDate","B":"DueAmount"}}
 {"op":"part","after":"<Line>","xml":"<X>X</X>"}  |  {"op":"part","before":"</Header>","xml":"..."}   (primera aparición de after / última de before)
"""
import sys, zipfile, re, json, random
from lxml import etree
W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'
W15 = 'http://schemas.microsoft.com/office/word/2012/wordml'
DS = 'http://schemas.openxmlformats.org/officeDocument/2006/customXml'
ns = {'w': W, 'w15': W15}
q = lambda n, t: '{%s}%s' % (n, t)
src, dst, cfg = sys.argv[1], sys.argv[2], json.load(open(sys.argv[3], encoding='utf-8'))
zin = zipfile.ZipFile(src)
pns = pid = pname = None
for n in zin.namelist():
    if re.match(r'customXml/item\d+\.xml$', n):
        try:
            r = etree.fromstring(zin.read(n))
        except Exception:
            continue
        nsn = etree.QName(r).namespace or ''
        if nsn.startswith('urn:microsoft-dynamics-nav/reports/'):
            pns, pname = nsn, n
            pid = etree.fromstring(zin.read(n.replace('item', 'itemProps'))).get(q(DS, 'itemID'))
rep = pns.split('/reports/')[1].rstrip('/')
prefix = "xmlns:ns0='%s' " % pns
rid = lambda: str(random.randint(-2**31, 2**31 - 1))
full = lambda p, last_idx=True: '/ns0:NavWordReportXmlPart[1]/' + '/'.join('ns0:%s[1]' % x for x in p.split('/')) if last_idx else \
    '/ns0:NavWordReportXmlPart[1]/' + '/'.join(['ns0:%s[1]' % x for x in p.split('/')[:-1]] + ['ns0:' + p.split('/')[-1]])
last = lambda db: re.sub(r'\[\d+\]', '', (db.get(q(W, 'xpath')) or '').split('/')[-1]).replace('ns0:', '')
def bindings(el):
    return list(el.iter(q(W, 'dataBinding'), q(W15, 'dataBinding')))
def in_rs(el):
    a = el.getparent()
    while a is not None:
        if a.tag == q(W, 'sdt'):
            pr = a.find('w:sdtPr', ns)
            if pr is not None and pr.find('w15:repeatingSection', ns) is not None:
                return True
        a = a.getparent()
    return False
def retarget(db, path):
    old = last(db)
    db.set(q(W, 'xpath'), full(path)); db.set(q(W, 'prefixMappings'), prefix); db.set(q(W, 'storeItemID'), pid)
    pr = db.getparent()
    al = pr.find('w:alias', ns)
    if al is not None:
        al.set(q(W, 'val'), '#Nav: /' + path)
    cnt = pr.getparent().find('w:sdtContent', ns)
    for t in cnt.iter(q(W, 't')):
        if t.text == old:
            t.text = path.split('/')[-1]
def rows_matching(root, names):
    out = []
    for tr in root.iter(q(W, 'tr')):
        got = []
        for db in bindings(tr):
            n = last(db)
            if n not in got:
                got.append(n)
        if got == names:
            out.append(tr)
    return out
def rs_dbns(root):
    for pr in root.iter(q(W, 'sdtPr')):
        if pr.find('w15:repeatingSection', ns) is not None:
            return W15 if pr.find('w15:dataBinding', ns) is not None else W
    return W15
def fix(root, log):
    for op in cfg['ops']:
        k = op['op']; n = 0
        if k == 'rebind_row':
            for tr in rows_matching(root, op['row']):
                for db in bindings(tr):
                    if last(db) == op['from']:
                        retarget(db, op['topath']); n += 1
        elif k == 'rebind_outside':
            for db in bindings(root):
                if last(db) == op['from'] and not in_rs(db):
                    retarget(db, op['topath']); n += 1
        elif k == 'repeat_row':
            dbns = rs_dbns(root)
            for tr in rows_matching(root, op['row']):
                for db in bindings(tr):
                    nm = last(db)
                    if nm in op['map']:
                        retarget(db, op['rs'] + '/' + op['map'][nm])
                tbl = tr.getparent(); pos = list(tbl).index(tr)
                sdt = etree.Element(q(W, 'sdt')); pr = etree.SubElement(sdt, q(W, 'sdtPr'))
                etree.SubElement(pr, q(W, 'alias')).set(q(W, 'val'), '#Nav: /' + op['rs'])
                etree.SubElement(pr, q(W, 'tag')).set(q(W, 'val'), '#Nav: ' + rep)
                etree.SubElement(pr, q(W, 'id')).set(q(W, 'val'), rid())
                db = etree.SubElement(pr, q(dbns, 'dataBinding'))
                db.set(q(W, 'prefixMappings'), prefix); db.set(q(W, 'xpath'), full(op['rs'], False)); db.set(q(W, 'storeItemID'), pid)
                etree.SubElement(pr, q(W15, 'repeatingSection'))
                c = etree.SubElement(sdt, q(W, 'sdtContent'))
                item = etree.SubElement(c, q(W, 'sdt')); ipr = etree.SubElement(item, q(W, 'sdtPr'))
                etree.SubElement(ipr, q(W, 'id')).set(q(W, 'val'), rid()); etree.SubElement(ipr, q(W15, 'repeatingSectionItem'))
                ic = etree.SubElement(item, q(W, 'sdtContent'))
                tbl.remove(tr); ic.append(tr); tbl.insert(pos, sdt); n += 1
        if k != 'part':
            log.append((k, op.get('from') or op.get('rs'), n))
zout = zipfile.ZipFile(dst, 'w', zipfile.ZIP_DEFLATED)
for item in zin.infolist():
    data = zin.read(item.filename)
    if re.match(r'word/(document|header\d*|footer\d*)\.xml$', item.filename):
        root = etree.fromstring(data); log = []
        fix(root, log)
        data = etree.tostring(root, xml_declaration=True, encoding='UTF-8', standalone=True)
        for l in log:
            if l[-1]:
                print(item.filename, l)
    elif item.filename == pname:
        utf16 = data[:2] == b'\xff\xfe'
        t = data.decode('utf-16') if utf16 else data.decode('utf-8')
        for op in [o for o in cfg['ops'] if o['op'] == 'part']:
            tagname = re.match(r'<([A-Za-z0-9_]+)', op['xml']).group(1)
            if '<%s>' % tagname in t:
                print('part: ya existe', tagname); continue
            if 'after' in op:
                i = t.find(op['after']); assert i >= 0, op; i += len(op['after'])
            else:
                i = t.rfind(op['before']); assert i >= 0, op
            t = t[:i] + op['xml'] + t[i:]
            print('part: +', tagname)
        data = t.encode('utf-16') if utf16 else t.encode('utf-8')
    zout.writestr(item, data)
zout.close()
