"""Amplia uma imagem 4x com Real-ESRGAN (x4plus) usando só onnxruntime, sem PyTorch.

Uso: python tools/upscale_esrgan.py entrada.jpg saida.png
Pesos: baixe RealESRGAN_x4plus.pth em
https://github.com/xinntao/Real-ESRGAN/releases/download/v0.1.0/RealESRGAN_x4plus.pth
e aponte ESRGAN_PTH para o arquivo (padrão: ./RealESRGAN_x4plus.pth).
Requer: pip install onnx onnxruntime pillow numpy
"""
import os, sys, zipfile, pickle, numpy as np
import onnx
from onnx import helper, TensorProto, numpy_helper
import onnxruntime as ort
from PIL import Image

PTH = os.environ.get('ESRGAN_PTH', 'RealESRGAN_x4plus.pth')

# ---- load torch zip checkpoint without torch ----
z = zipfile.ZipFile(PTH)
root = z.namelist()[0].split('/')[0]

class FakeStorage:
    def __init__(self, key, dtype): self.key, self.dtype = key, dtype

def rebuild(storage, offset, size, stride, *a):
    raw = z.read(f'{root}/data/{storage.key}')
    arr = np.frombuffer(raw, dtype=storage.dtype)
    n = int(np.prod(size)) if len(size) else 1
    arr = np.lib.stride_tricks.as_strided(arr[offset:], shape=size, strides=[s * arr.itemsize for s in stride]) if len(size) else arr[offset:offset + 1]
    return np.array(arr, dtype=np.float32)

class U(pickle.Unpickler):
    def find_class(self, mod, name):
        if name == '_rebuild_tensor_v2': return rebuild
        if mod == 'collections' and name == 'OrderedDict':
            import collections; return collections.OrderedDict
        if name in ('FloatStorage',): return np.float32
        return super().find_class(mod, name)
    def persistent_load(self, pid):
        _, st, key, loc, n = pid
        dt = st if isinstance(st, type) else np.float32
        return FakeStorage(key, dt)

sd = U(z.open(f'{root}/data.pkl')).load()
if 'params_ema' in sd: sd = sd['params_ema']
elif 'params' in sd: sd = sd['params']

# ---- build ONNX graph ----
nodes, inits = [], []
cnt = [0]
def nm(p): cnt[0] += 1; return f'{p}_{cnt[0]}'
def conv(x, key):
    w, b = sd[key + '.weight'], sd[key + '.bias']
    wn, bn = key + '.w', key + '.b'
    inits.append(numpy_helper.from_array(w, wn)); inits.append(numpy_helper.from_array(b, bn))
    o = nm('c'); nodes.append(helper.make_node('Conv', [x, wn, bn], [o], pads=[1, 1, 1, 1], kernel_shape=[3, 3])); return o
def lrelu(x): o = nm('l'); nodes.append(helper.make_node('LeakyRelu', [x], [o], alpha=0.2)); return o
def cat(xs): o = nm('cat'); nodes.append(helper.make_node('Concat', xs, [o], axis=1)); return o
consts = {}
def const(v):
    if v not in consts:
        n = f'k{len(consts)}'; inits.append(numpy_helper.from_array(np.array(v, np.float32), n)); consts[v] = n
    return consts[v]
def mul(x, v): o = nm('m'); nodes.append(helper.make_node('Mul', [x, const(v)], [o])); return o
def add(a, b): o = nm('a'); nodes.append(helper.make_node('Add', [a, b], [o])); return o
scales = numpy_helper.from_array(np.array([1, 1, 2, 2], np.float32), 'sc2'); inits.append(scales)
def up(x): o = nm('u'); nodes.append(helper.make_node('Resize', [x, '', 'sc2'], [o], mode='nearest')); return o

def rdb(x, p):
    x1 = lrelu(conv(x, p + '.conv1'))
    x2 = lrelu(conv(cat([x, x1]), p + '.conv2'))
    x3 = lrelu(conv(cat([x, x1, x2]), p + '.conv3'))
    x4 = lrelu(conv(cat([x, x1, x2, x3]), p + '.conv4'))
    x5 = conv(cat([x, x1, x2, x3, x4]), p + '.conv5')
    return add(mul(x5, 0.2), x)

feat = conv('input', 'conv_first')
h = feat
nb = len({k.split('.')[1] for k in sd if k.startswith('body.')})
for i in range(nb):
    p = f'body.{i}'
    o = rdb(rdb(rdb(h, p + '.rdb1'), p + '.rdb2'), p + '.rdb3')
    h = add(mul(o, 0.2), h)
feat = add(feat, conv(h, 'conv_body'))
feat = lrelu(conv(up(feat), 'conv_up1'))
feat = lrelu(conv(up(feat), 'conv_up2'))
out = conv(lrelu(conv(feat, 'conv_hr')), 'conv_last')
nodes.append(helper.make_node('Identity', [out], ['output']))
g = helper.make_graph(nodes, 'rrdb', [helper.make_tensor_value_info('input', TensorProto.FLOAT, [1, 3, None, None])],
                      [helper.make_tensor_value_info('output', TensorProto.FLOAT, [1, 3, None, None])], inits)
model = helper.make_model(g, opset_imports=[helper.make_opsetid('', 13)])
model.ir_version = 8
sess = ort.InferenceSession(model.SerializeToString(), providers=['CPUExecutionProvider'])

# ---- tiled inference ----
img = np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(np.float32) / 255.
H, W, _ = img.shape
T, P, S = 160, 12, 4
out = np.zeros((H * S, W * S, 3), np.float32)
for y in range(0, H, T):
    for x in range(0, W, T):
        y0, x0 = max(0, y - P), max(0, x - P)
        y1, x1 = min(H, y + T + P), min(W, x + T + P)
        tile = img[y0:y1, x0:x1].transpose(2, 0, 1)[None]
        r = sess.run(None, {'input': tile})[0][0].transpose(1, 2, 0)
        ty, tx = (y - y0) * S, (x - x0) * S
        th, tw = min(T, H - y) * S, min(T, W - x) * S
        out[y * S:y * S + th, x * S:x * S + tw] = r[ty:ty + th, tx:tx + tw]
        print('tile', y, x, flush=True)
Image.fromarray((np.clip(out, 0, 1) * 255 + .5).astype(np.uint8)).save(sys.argv[2])
print('done', out.shape)
