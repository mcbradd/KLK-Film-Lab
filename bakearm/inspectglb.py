import json,base64,re,struct,os
from pathlib import Path
b=base64.b64decode(re.search('data-resource="film">([^<]+)',Path(os.environ['FILM_ROOT'],'Senketsu-09.html').read_text(encoding='utf8'))[1])
doc=json.loads(b[20:20+struct.unpack_from('<I',b,12)[0]])
print([(i,n.get('name'),n['mesh']) for i,n in enumerate(doc['nodes']) if 'mesh' in n and 'Final' in n.get('name','')])
print([(a.get('name'),len(a['channels'])) for a in doc['animations']])
print(doc.get('extensionsUsed'),len(doc['buffers']))
