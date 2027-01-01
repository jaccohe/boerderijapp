#!/usr/bin/env python3
"""Zet de voorlopige gewaspercelen van RVO om naar kleine kaartvakjes voor de app, in ../percelen.

  pip install shapely pyproj numpy
  python3 percelen.py            zoekt zelf bij PDOK de nieuwste conceptkaart; doet niets als die er al is of niet nodig is
  python3 percelen.py kaart.gpkg gebruikt een bestand dat al is opgehaald

De GitHub-actie "Percelen bijwerken" draait dit vanzelf. Bron: open data van RVO via PDOK, publiek domein.
index.json zegt welk jaar erin staat. Een bestand per kaartvakje op zoomniveau 12, x-y.bin. Een perceel dat over de rand
loopt staat in elk vakje dat het raakt. Landschapselementen (sloten, houtwallen) gaan niet mee. Grenzen worden 0,3 m
vereenvoudigd en op 6 decimalen bewaard.

Indeling, alles varint (zz = zigzag):
  aantal gewassen, per gewas: lengte en UTF-8 naam, gewascode, lengte en UTF-8 categorie
  aantal percelen, per perceel: id, gewasnummer, aantal ringen, per ring: aantal punten (zonder sluitpunt),
  per punt zz(dx) zz(dy) in 1e-6 graad vanaf het vorige punt; het eerste punt telt vanaf de linkerbovenhoek van het vakje.
"""
import json, math, os, re, sqlite3, sys, tempfile, urllib.request
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from multiprocessing import Pool
import numpy as np, shapely
from pyproj import Transformer

Z, TOL = 12, .3
ATOM = 'https://service.pdok.nl/rvo/gewaspercelen/atom/'
LIVE = 'https://api.pdok.nl/rvo/gewaspercelen/ogc/v1/collections/brpgewas/items?f=json&limit=1'
DOEL = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'percelen')
KOP = {0: 0, 1: 32, 2: 48, 3: 48, 4: 64}

def varint(n, b):
    while n > 127: b.append(n & 127 | 128); n >>= 7
    b.append(n)

def tekst(t, b): u = t.encode(); varint(len(u), b); b += u

def zz(n, b): varint(2 * n if n >= 0 else -2 * n - 1, b)

def hoek(x, y):
    n = 2 ** Z
    return round((x / n * 360 - 180) * 1e6), round(math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * y / n)))) * 1e6)

def vak(lon, lat):
    n = 2 ** Z
    return (lon + 180) / 360 * n, (1 - np.arcsinh(np.tan(np.radians(lat))) / math.pi) / 2 * n

def deel(a):
    """leest percelen met id in [van, tot) en geeft {vakje: [(id, gewas, bytes per ring)]}"""
    pad, van, tot = a
    tr = Transformer.from_crs(28992, 4326, always_xy=True)
    R = sqlite3.connect(pad).execute("select id, geom, category, gewas, gewascode from brp_gewas where id>=? and id<? and category<>'Landschapselement'", (van, tot)).fetchall()
    if not R: return {}, 0, 0.
    g = shapely.from_wkb([r[1][8 + KOP[r[1][3] >> 1 & 7]:] for r in R])
    s = shapely.simplify(g, TOL, preserve_topology=True)
    uit, n = defaultdict(list), 0
    for r, p in zip(R, s):
        for q in shapely.get_parts(p) if p.geom_type == 'MultiPolygon' else [p]:
            if q.is_empty: continue
            ringen = []
            for c in [q.exterior, *q.interiors]:
                x, y = tr.transform(*np.asarray(c.coords)[:-1].T[:2])
                ringen.append(np.round(np.stack([x, y], 1) * 1e6).astype(np.int64))
            e = ringen[0] / 1e6
            x, y = vak(e[:, 0], e[:, 1])
            for X in range(int(x.min()), int(x.max()) + 1):
                for Y in range(int(y.min()), int(y.max()) + 1):
                    uit[X, Y].append((r[0], (r[3] or '', r[4] or 0, r[2] or ''), ringen))
            n += 1
    B = {}
    for k, L in uit.items():
        o = hoek(*k)
        B[k] = []
        for i, gw, ringen in L:
            b = bytearray(); varint(len(ringen), b)
            px, py = o
            for c in ringen:
                varint(len(c), b)
                for x, y in c.tolist(): zz(x - px, b); zz(y - py, b); px, py = x, y
            B[k].append((i, gw, bytes(b)))
    return B, n, float(shapely.area(g).sum() / 1e4)

def haal(url, **kop):
    return urllib.request.urlopen(urllib.request.Request(url, headers=kop), timeout=120)

def zoek():
    """(adres, versie) van de nieuwste conceptkaart, of None als er niets te doen is"""
    K = re.findall(r'href="(https://service\.pdok\.nl/[^"]*concept_(\d{4})\.gpkg)"', haal(ATOM + 'basisregistratie_gewaspercelen_brp.xml').read().decode())
    if not K: return print('PDOK heeft nu geen conceptkaart.')
    url, jaar = max(K, key=lambda k: k[1])
    live = json.load(haal(LIVE))['features'][0]['properties']['jaar']
    if live >= int(jaar): return print(f'PDOK heeft {live} al definitief, de app gebruikt die vanzelf.')
    with urllib.request.urlopen(urllib.request.Request(url, method='HEAD'), timeout=120) as r: versie, n = r.headers['ETag'].strip('"'), int(r.headers['Content-Length'])
    try: oud = json.load(open(DOEL + '/index.json'))
    except FileNotFoundError: oud = {}
    if oud.get('versie') == versie: return print(f'De conceptkaart van {jaar} staat er al in.')
    return url, versie, n

def ophalen(url, n, pad):
    """in stukken, want een enkele verbinding met PDOK is traag"""
    S = 32 << 20
    with open(pad, 'wb') as f: f.truncate(n)
    def stuk(a):
        for poging in range(5):
            try:
                with haal(url, Range=f'bytes={a}-{min(a + S, n) - 1}') as r: b = r.read()
                if r.status != 206 or len(b) != min(S, n - a): raise OSError('stuk niet compleet')
                with open(pad, 'r+b') as f: f.seek(a); f.write(b)
                return
            except OSError:
                if poging == 4: raise
    with ThreadPoolExecutor(8) as T: list(T.map(stuk, range(0, n, S)))

def maak(pad, versie):
    db = sqlite3.connect(pad)
    m = db.execute('select max(id) from brp_gewas').fetchone()[0]
    jaar, status = db.execute('select jaar, status from brp_gewas limit 1').fetchone()
    dag = db.execute("select last_change from gpkg_contents where table_name='brp_gewas'").fetchone()[0][:10]
    S = 40000
    V, n, ha = defaultdict(list), 0, 0.
    with Pool() as pool:
        for B, k, h in pool.imap(deel, [(pad, i, i + S) for i in range(0, m + 1, S)]):
            n += k; ha += h
            for q, L in B.items(): V[q] += L
    # heel Nederland is ongeveer 1,3 miljoen percelen en 1,8 miljoen hectare; anders klopt het bestand niet en blijft de oude kaart staan
    if not (9e5 < n < 2e6 and 1.6e6 < ha < 2.1e6): sys.exit(f'Dit lijkt niet te kloppen: {n} percelen, {ha:.0f} ha')
    os.makedirs(DOEL, exist_ok=True)
    for f in os.listdir(DOEL):
        if f.endswith('.bin'): os.remove(f'{DOEL}/{f}')
    tot = 0
    for (x, y), L in V.items():
        gw = sorted({q[1] for q in L}); nr = {q: i for i, q in enumerate(gw)}
        b = bytearray(); varint(len(gw), b)
        for t, c, cat in gw: tekst(t, b); varint(c, b); tekst(cat, b)
        varint(len(L), b)
        for i, q, r in L: varint(i, b); varint(nr[q], b); b += r
        with open(f'{DOEL}/{x}-{y}.bin', 'wb') as f: f.write(b)
        tot += len(b)
    with open(DOEL + '/index.json', 'w') as f: json.dump({'jaar': jaar, 'status': status, 'dag': dag, 'versie': versie}, f); f.write('\n')
    print(f'{status} {jaar} van {dag}: {n} percelen, {ha:.0f} ha, {len(V)} vakjes, {tot / 1e6:.1f} MB')

if __name__ == '__main__':
    if len(sys.argv) > 1: maak(sys.argv[1], os.path.basename(sys.argv[1]))
    elif q := zoek():
        with tempfile.TemporaryDirectory() as d: ophalen(q[0], q[2], d + '/k.gpkg'); maak(d + '/k.gpkg', q[1])
