"""Corrige enlaces de un diseño Word de BC.
Uso: python bindfix.py <src.docx> <dst.docx> <cfg.json>
cfg = {
  "wrap":   [{"text": "paymentMethod", "path": "Header/PaymentMethodDescription"}],   # párrafo de texto plano -> control enlazado
  "rebind": [{"from": "SerialNo_Line", "to": "SerialLotNo_Line"}],                     # control existente -> otro campo (mismo nivel)
  "text":   [{"old": "  /  Lote", "new": ""}]                                           # texto literal a sustituir (w:t fuera de controles)
}
Los controles nuevos usan el namespace y el itemID reales de la parte NavWordReportXmlPart del propio documento."""
import sys, zipfile, re, json, random
from lxml import etree
W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'
W15 = 'http://schemas.microsoft.com/office/word/2012/wordml'
DS = 'http://schemas.openxmlformats.org/officeDocument/2006/customXml'
ns = {'w': W, 'w15': W15}
q = lambda n, t: '{%s}%s' % (n, t)
src, dst, cfg = sys.argv[1], sys.argv[2], json.load(open(sys.argv[3], encoding='utf-8'))
zin = zipfile.ZipFile(src)
# parte NAV (urn:microsoft-dynamics-nav/...) y su itemID
pns = pid = None
for n in zin.namelist():
    if re.match(r'customXml/item\d+\.xml$', n):
        try:
            r = etree.fromstring(zin.read(n))
        except Exception:
            continue
        nsn = etree.QName(r).namespace or ''
        if nsn.startswith('urn:microsoft-dynamics-nav/reports/'):
            pns = nsn
            pid = etree.fromstring(zin.read(n.replace('item', 'itemProps'))).get(q(DS, 'itemID'))
assert pns, 'sin parte NAV'
rep = pns.split('/reports/')[1].rstrip('/')          # p. ej. Picking_List/5752
prefix = "xmlns:ns0='%s' " % pns
log = []

def rid():
    return str(random.randint(-2**31, 2**31 - 1))

def fix(root):
    # 1) wrap
    for w in cfg.get('wrap', []):
        n = 0
        for p in list(root.iter(q(W, 'p'))):
            if ''.join(p.itertext()) != w['text']:
                continue
            a = p.getparent(); inside = False
            while a is not None:
                if a.tag == q(W, 'sdt'):
                    inside = True; break
                a = a.getparent()
            if inside:
                continue
            runs = [c for c in p if c.tag == q(W, 'r')]
            if not runs:
                continue
            rpr = runs[0].find('w:rPr', ns)
            pos = list(p).index(runs[0])
            for c in list(p):
                if c.tag in (q(W, 'r'), q(W, 'proofErr')):
                    p.remove(c)
            parts = w['path'].split('/')
            xp = '/ns0:NavWordReportXmlPart[1]/' + '/'.join('ns0:%s[1]' % x for x in parts)
            sdt = etree.Element(q(W, 'sdt')); pr = etree.SubElement(sdt, q(W, 'sdtPr'))
            if rpr is not None:
                pr.append(etree.fromstring(etree.tostring(rpr)))
            etree.SubElement(pr, q(W, 'alias')).set(q(W, 'val'), '#Nav: /' + w['path'])
            etree.SubElement(pr, q(W, 'tag')).set(q(W, 'val'), '#Nav: ' + rep)
            etree.SubElement(pr, q(W, 'id')).set(q(W, 'val'), rid())
            db = etree.SubElement(pr, q(W, 'dataBinding'))
            db.set(q(W, 'prefixMappings'), prefix); db.set(q(W, 'xpath'), xp); db.set(q(W, 'storeItemID'), pid)
            etree.SubElement(pr, q(W, 'text'))
            cnt = etree.SubElement(sdt, q(W, 'sdtContent'))
            r = etree.SubElement(cnt, q(W, 'r'))
            if rpr is not None:
                r.append(etree.fromstring(etree.tostring(rpr)))
            etree.SubElement(r, q(W, 't')).text = parts[-1]
            p.insert(pos, sdt)
            n += 1
        log.append(('wrap', w['text'], n))
    # 2) rebind
    for rb in cfg.get('rebind', []):
        n = 0
        for db in list(root.iter(q(W, 'dataBinding'), q(W15, 'dataBinding'))):
            xp = db.get(q(W, 'xpath')) or ''
            if not re.search(r'ns0:%s\[1\]$' % re.escape(rb['from']), xp):
                continue
            db.set(q(W, 'xpath'), re.sub(r'ns0:%s\[1\]$' % re.escape(rb['from']), 'ns0:%s[1]' % rb['to'], xp))
            pr = db.getparent()
            al = pr.find('w:alias', ns)
            if al is not None:
                al.set(q(W, 'val'), re.sub(r'/%s$' % re.escape(rb['from']), '/' + rb['to'], al.get(q(W, 'val'))))
            cnt = pr.getparent().find('w:sdtContent', ns)
            for t in cnt.iter(q(W, 't')):
                if t.text == rb['from']:
                    t.text = rb['to']
            n += 1
        log.append(('rebind', rb['from'], rb['to'], n))
    # 3) texto literal
    for tx in cfg.get('text', []):
        n = 0
        for t in root.iter(q(W, 't')):
            if t.text and tx['old'] in t.text:
                t.text = t.text.replace(tx['old'], tx['new']); n += 1
        log.append(('text', tx['old'], n))

zout = zipfile.ZipFile(dst, 'w', zipfile.ZIP_DEFLATED)
for item in zin.infolist():
    data = zin.read(item.filename)
    if re.match(r'word/(document|header\d*|footer\d*)\.xml$', item.filename):
        root = etree.fromstring(data)
        before = len(log)
        fix(root)
        data = etree.tostring(root, xml_declaration=True, encoding='UTF-8', standalone=True)
        for l in log[before:]:
            if l[-1]:
                print(item.filename, l)
        del log[before:]
    zout.writestr(item, data)
zout.close()
