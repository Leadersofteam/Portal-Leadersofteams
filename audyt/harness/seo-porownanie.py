#!/usr/bin/env python3
"""SEO: stary widok vs V17 pod tym samym adresem. Użycie: seo-porownanie.py <BASE> <flaga-nowego> <flaga-starego|-> ścieżka…
Flaga = wartość ciasteczka lot_wyglad ('-' = bez ciasteczka). Wypisuje tylko różnice oraz komplet pól nowego widoku."""
import re
import sys
import time
import urllib.error
import urllib.request
from html.parser import HTMLParser

base, nowa, stara, *trasy = sys.argv[1:]


class Meta(HTMLParser):
    def __init__(self):
        super().__init__()
        self.pola, self.w, self.buf = {}, None, ''

    def handle_starttag(self, t, a):
        a = dict(a)
        if t in ('title', 'h1') or (t == 'script' and a.get('type') == 'application/ld+json'):
            self.w, self.buf = t, ''
        if t == 'meta':
            k = a.get('name') or a.get('property')
            if k and re.match(r'(description|robots|og:|twitter:(card|image))', k):
                self.pola[k] = a.get('content', '')
        if t == 'link' and a.get('rel') == 'canonical':
            self.pola['canonical'] = a.get('href')

    def handle_data(self, d):
        if self.w:
            self.buf += d

    def handle_endtag(self, t):
        if t != self.w:
            return
        if t == 'script':
            typy = re.findall(r'"@type":"(\w+)"', self.buf)
            self.pola.setdefault('jsonld', [])
            self.pola['jsonld'].append(f"{typy[0] if typy else '?'}({len(typy)})")
        elif t == 'title':
            self.pola.setdefault('title', self.buf.strip())
        else:
            self.pola.setdefault('h1', []).append(' '.join(self.buf.split()))
        self.w = None


def pobierz(sciezka, flaga):
    h = {'User-Agent': 'audyt-seo (Googlebot-like)'}
    if flaga != '-':
        h['Cookie'] = f'lot_wyglad={flaga}'
    try:
        with urllib.request.urlopen(urllib.request.Request(base + sciezka, headers=h), timeout=30) as r:
            kod, body, naglowki = r.status, r.read().decode(), r.headers
    except urllib.error.HTTPError as e:
        kod, body, naglowki = e.code, e.read().decode(), e.headers
    m = Meta()
    m.feed(body)
    m.pola['kod'] = kod
    if naglowki.get('x-robots-tag'):
        m.pola['x-robots-tag'] = naglowki['x-robots-tag']
    return m.pola


for t in trasy:
    a, b = pobierz(t, stara), pobierz(t, nowa)
    print(f'== {t}')
    for k in sorted(set(a) | set(b)):
        x, y = a.get(k), b.get(k)
        if x != y:
            print(f'  RÓŻNICA {k}:\n    stary: {str(x)[:170]}\n    nowy:  {str(y)[:170]}')
        else:
            print(f'  = {k}: {str(x)[:90]}')
    time.sleep(1.5)
