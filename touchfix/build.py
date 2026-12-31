import hashlib,sys
from pathlib import Path
raw=Path(sys.argv[1]).read_bytes()
assert hashlib.sha256(raw).hexdigest()=='21614ce92d12fd81ad60258d9a6abae2632fe9782b000b40de7455d3afe9328a'
assert raw.count(b'</body>')==1
code=Path(__file__).with_name('input.js').read_text('utf8').encode()
with open('touch.html','xb') as out:
 out.write(raw.replace(b'</body>',b'<script>'+code+b'</script></body>'))
