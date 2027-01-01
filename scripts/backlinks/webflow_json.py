"""Turn a simple HTML file into Webflow clipboard JSON. Usage: webflow_json.py in.html out.json"""
import json, sys, uuid
from html.parser import HTMLParser
STY = {
 'page': 'max-width: 760px; margin-left: auto; margin-right: auto; padding-top: 48px; padding-right: 20px; padding-bottom: 48px; padding-left: 20px; font-family: Arial, sans-serif; color: #1f2937; font-size: 17px; line-height: 1.6;',
 'cell': 'padding-top: 8px; padding-right: 10px; padding-bottom: 8px; padding-left: 10px; border-bottom-width: 1px; border-bottom-style: solid; border-bottom-color: #d1d5db; text-align: left;',
 'table': 'width: 100%; margin-top: 12px; margin-bottom: 16px; border-collapse: collapse;',
}
SID = {k: str(uuid.uuid4()) for k in STY}
T = {'h1': 'Heading', 'h2': 'Heading', 'p': 'Paragraph', 'strong': 'Strong', 'em': 'Emphasized', 'ul': 'List', 'li': 'ListItem', 'a': 'Link'}
nodes = []
def node(tag, attrs=None, cls=None):
    n = {'_id': str(uuid.uuid4()), 'type': T.get(tag, 'DOM'), 'tag': tag, 'classes': [SID[cls]] if cls else [], 'children': [], 'data': {'tag': tag}}
    if tag == 'a': n['data'] = {'button': False, 'block': '', 'link': {'mode': 'external', 'url': attrs['href']}}
    elif tag == 'ul': n['data'] = {'list': {'type': 'unordered', 'unstyled': False}, 'tag': 'ul'}
    elif tag == 'div': n.update(type='Block'); n['data'] = {'tag': 'div', 'text': False}
    elif n['type'] == 'DOM': n.update(tag='div'); n['data'] = {'tag': tag, 'attributes': [], 'slot': ''}
    nodes.append(n); return n
root = node('div', cls='page'); stack = [root]
class P(HTMLParser):
    def handle_starttag(s, t, a):
        n = node(t, dict(a), 'cell' if t in ('th', 'td') else 'table' if t == 'table' else None)
        stack[-1]['children'].append(n['_id']); stack.append(n)
    def handle_endtag(s, t): stack.pop()
    def handle_data(s, d):
        if len(stack) < 2 or not d.strip() and stack[-1]['type'] in ('DOM', 'List'): return
        i = str(uuid.uuid4()); nodes.append({'_id': i, 'text': True, 'v': d}); stack[-1]['children'].append(i)
P().feed(open(sys.argv[1]).read()); assert len(stack) == 1
styles = [{'_id': SID[k], 'fake': False, 'type': 'class', 'name': 'AM ' + k, 'namespace': '', 'comb': '', 'styleLess': v, 'variants': {}, 'children': [], 'selector': None} for k, v in STY.items()]
json.dump({'type': '@webflow/XscpData', 'payload': {'nodes': nodes, 'styles': styles, 'assets': [], 'ix1': [], 'ix2': {'interactions': [], 'events': [], 'actionLists': []}},
 'meta': {'unlinkedSymbolCount': 0, 'droppedLinks': 0, 'dynBindRemovedCount': 0, 'dynListBindRemovedCount': 0, 'paginationRemovedCount': 0}}, open(sys.argv[2], 'w'))
print(len(nodes), 'nodes')
