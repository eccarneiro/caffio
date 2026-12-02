"""Recorta grãos individuais de uma foto (remove fundo com rembg e separa cada grão).

Uso: python tools/recortar_graos.py assets-src/graos-caindo.jpg img/
Requer: pip install rembg onnxruntime opencv-python pillow numpy
Os grãos que tocam a borda superior da imagem são descartados.
"""
import sys, numpy as np, cv2
from PIL import Image
from rembg import remove, new_session

src, outdir = sys.argv[1], sys.argv[2]
crop = Image.open(src).convert('RGB').crop((520, 0, 1520, 830))  # área dos grãos no ar
a = np.array(remove(crop, session=new_session('isnet-general-use')))
al = a[..., 3]
m = (al > 100).astype('uint8')
d = cv2.distanceTransform(m, cv2.DIST_L2, 5)
n, lab = cv2.connectedComponents((d > 70).astype('uint8'))  # um "núcleo" por grão
k3 = np.ones((3, 3), np.uint8)
for _ in range(200):  # cresce cada núcleo até preencher o grão
    prev = lab.copy()
    for l in range(1, n):
        g = cv2.dilate((lab == l).astype('uint8'), k3)
        lab[(g == 1) & (lab == 0) & (m == 1)] = l
    if (lab == prev).all():
        break
E = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (41, 41))
k = 0
for l in range(1, n):
    reg = (lab == l).astype('uint8')
    if np.where(reg)[0].min() <= 2:
        continue
    reg = cv2.morphologyEx(reg, cv2.MORPH_OPEN, E)
    _, cc, st, _ = cv2.connectedComponentsWithStats(reg)
    reg = cv2.dilate((cc == 1 + np.argmax(st[1:, 4])).astype('uint8'), np.ones((5, 5), np.uint8))
    sm = cv2.GaussianBlur(reg.astype(float), (0, 0), 1.5)
    b = a.copy(); b[..., 3] = (al * np.clip(sm * 1.25, 0, 1)).astype('uint8')
    o = Image.fromarray(b, 'RGBA'); o = o.crop(o.getbbox()); o.thumbnail((420, 420), Image.LANCZOS)
    k += 1; o.save(f'{outdir}/b{k}.webp', quality=84, method=6)
print(k, 'grãos salvos')
