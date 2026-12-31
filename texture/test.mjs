export async function run() {
  const data = await (await fetch(new URL('./result.json', import.meta.url))).json()
  return summarize(data)
}

function summarize({images}) {
  const total = key => images.reduce((sum, image) => sum + image[key], 0)
  const normals = images.filter(image => image.role === 'normal')
  return {
    maps: images.length,
    originalBytes: total('original'),
    losslessBytes: total('lossless'),
    hybridBytes: total('hybrid'),
    maximumNormalErrorP99Degrees: Math.max(...normals.map(image => image.p99Degrees)),
    maximumColorErrorP99: Math.max(...images.filter(image => image.role === 'color').map(image => image.p99)),
    rgba8MiB: total('pixels') * 4 / 1048576
  }
}

// Local reproduction only. Run node test.mjs path/to/Lead.glb with Pillow and numpy.
if (typeof process !== 'undefined' && process.argv[2]) {
  const {execFileSync} = await import('node:child_process')
  const data = JSON.parse(execFileSync('python', ['-c', String.raw`
import io, sys, json, hashlib, struct
import numpy as np
from PIL import Image, __version__, features

asset = open(sys.argv[1], 'rb').read()
size = struct.unpack_from('<I', asset, 12)[0]
doc = json.loads(asset[20:20+size])
binary = memoryview(asset)[28+size:]
roles = {}
for material in doc['materials']:
    pbr = material['pbrMetallicRoughness']
    for entry, role in [(material.get('normalTexture'), 'normal'),
                        (pbr.get('baseColorTexture'), 'color'),
                        (pbr.get('metallicRoughnessTexture'), 'material')]:
        if entry:
            roles[doc['textures'][entry['index']]['source']] = role

def encode(image, lossless):
    buffer = io.BytesIO()
    image.save(buffer, 'WEBP', quality=90, method=0, lossless=lossless)
    return buffer.tell(), np.asarray(Image.open(buffer).convert('RGB'))

def unit(rgb):
    vec = rgb.astype(np.float32) - 127.5
    return vec / np.linalg.norm(vec, axis=2, keepdims=True)

images = []
for index, desc in enumerate(doc['images']):
    view = doc['bufferViews'][desc['bufferView']]
    start = view.get('byteOffset', 0)
    raw = binary[start:start+view['byteLength']]
    image = Image.open(io.BytesIO(raw))
    assert image.mode == 'RGB'
    original = np.asarray(image)
    length, decoded = encode(image, True)
    assert np.array_equal(original, decoded)
    role = roles[index]
    record = dict(role=role, pixels=image.width*image.height, original=len(raw),
                  lossless=length, hybrid=length)
    if role != 'material':
        record['hybrid'], decoded = encode(image, False)
        errors = np.abs(original.astype(np.int16)-decoded).max(axis=2)
        record['p99'] = int(np.percentile(errors, 99))
        if role == 'normal':
            angles = []
            for y in range(0, image.height, 128):
                rows = slice(y, y+128)
                dots = (unit(original[rows])*unit(decoded[rows])).sum(axis=2)
                angles.append(np.degrees(np.arccos(np.clip(dots, -1, 1))))
            record['p99Degrees'] = round(float(np.percentile(np.concatenate(angles), 99)), 2)
    images.append(record)
print(json.dumps(dict(sha256=hashlib.sha256(asset).hexdigest(), pillow=__version__,
                      webp=features.version('webp'), numpy=np.__version__, images=images)))
`, process.argv[2]]))
  const {writeFileSync} = await import('node:fs')
  writeFileSync(new URL('./result.json', import.meta.url), JSON.stringify(data, null, 2)+'\n')
  console.log(summarize(data))
}
