from pathlib import Path
import hashlib,sys
root=Path(__file__).resolve().parent
source=Path('Senketsu-09.html')
digest=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert digest(source)=='53543e8cf5484e31cb74a33ddc7596b513657af7cf9cf9ce14107d0e5b38794a'
script=(root/'rates.py').read_text(encoding='utf8')
src=source.read_text(encoding='utf8')
before=src[src.index('function Sd(){if(sn)'):src.index('var Cw=',src.index('function Sd(){if(sn)'))]
after=script.split("after='''",1)[1].split("'''",1)[0]
after=after.replace('if(sn.paused&&!pending){','if(sn.ended&&target>=sn.duration-.125)return; if(sn.paused&&!pending){')
assert src.count(before)==1
stamp='<meta name="dcc-review" content="r09-recovery-01">'
review=src.replace(before,after).replace('<head>','<head>\n'+stamp,1).replace('<title>','<title>Recovery review 01 | ',1)
dest=root/'Senketsu-09-Recovery.html'
dest.write_text(review,encoding='utf8')
assert review.replace(after,before).replace('\n'+stamp,'').replace('<title>Recovery review 01 | ','<title>')==src
print(digest(dest))
