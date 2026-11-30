"""Compare own copy against reference text: reports shared word 2-grams.
Usage: python -I tools/ngram-check.py <reference.html>
Visible copy comes from src/index.html text plus quoted strings in src/js/main.js."""
import re, sys, html


def text_of(h):
    h = re.sub(r'(?is)<(script|style|svg)[^>]*>.*?</\1>', ' ', h)
    h = re.sub(r'(?s)<[^>]+>', ' ', h)
    return html.unescape(h)


def grams(t):
    g, ws = set(), set()
    for seg in re.split(r'[\n|]+', t):
        w = re.findall(r"[a-z0-9$%']+", seg.lower())
        ws |= set(w)
        g |= set(zip(w, w[1:]))
    return g, ws


ref_g, ref_w = grams(text_of(open(sys.argv[1], encoding='utf8', errors='ignore').read()))
own = text_of(open('src/index.html', encoding='utf8').read())
own += '\n' + '\n'.join(re.findall(r"'([^'\n]{12,})'", open('src/js/main.js', encoding='utf8').read()))
own_g, own_w = grams(own)
shared = sorted(ref_g & own_g)
print('shared 2-grams:', len(shared))
for g in shared:
    print('  ', ' '.join(g))
