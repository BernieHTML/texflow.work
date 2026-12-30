#!/usr/bin/env python3
"""Takes the striped connector out of the team's Shapr3D export.

    python3 _src/connector-model/extract.py path/to/export.glb

The export also holds a rover, a plain kiosk, an older green handle, loose pins
and 9 MB of near-plain textures. This keeps the two connector halves, exactly as
modelled, and puts each one's origin at its open mouth: the handle points along
+x and the inlet opens toward -x. Needs numpy. The positions below were measured
in shapr3Dglb29.glb, so check them against any new export.
"""
import json, struct, sys
from pathlib import Path
import numpy as np

OUT = Path(__file__).resolve().parents[2] / 'vesperadynamics/assets/models/scirv-connector-striped.glb'
ANGLE = np.radians(50)          # the handle lies turned 50 degrees from the inlet
AXIS_Y = -0.9333                # height of both centre lines
INLET_Z = -0.26425
# Export material number -> name used by js/model.js. The small green faces (3)
# are unpainted patches, so they take the colour of the part around them.
NAMES = {0: 'lining', 1: 'black', 2: 'white', 4: 'steel', 5: 'collar', 6: 'body',
         7: 'key', 8: 'pin', 9: 'yellow', 11: 'key', 14: 'socket'}
UNPAINTED = {'handle': 'body', 'inlet': 'steel'}

data = Path(sys.argv[1]).read_bytes()
size = struct.unpack('<I', data[12:16])[0]
gltf, blob = json.loads(data[20:20 + size]), data[28 + size:]
TYPES = {5123: '<u2', 5125: '<u4', 5126: '<f4'}


def read(index):
    a = gltf['accessors'][index]
    view = gltf['bufferViews'][a['bufferView']]
    kind, width = np.dtype(TYPES[a['componentType']]), {'SCALAR': 1, 'VEC3': 3}[a['type']]
    stride = view.get('byteStride', width * kind.itemsize)
    start = view.get('byteOffset', 0) + a.get('byteOffset', 0)
    return np.ndarray((a['count'], width), kind, blob, start, (stride, kind.itemsize)).copy()


found = {'handle': {}, 'inlet': {}}
for mesh in gltf['meshes']:
    for part in mesh['primitives']:
        position, normal = (read(part['attributes'][k]) for k in ('POSITION', 'NORMAL'))
        triangles = position[read(part['indices']).reshape(-1, 3)]
        normals = normal[read(part['indices']).reshape(-1, 3)]
        middle = triangles.mean(1)
        level = (middle[:, 1] < -0.86) & (middle[:, 1] > -1.01)
        for name, inside in {
            'handle': level & (middle[:, 0] < -0.65) & (middle[:, 0] > -1.05) & (middle[:, 2] > -0.88) & (middle[:, 2] < -0.41),
            'inlet': level & (middle[:, 0] > -0.645) & (middle[:, 0] < -0.49) & (middle[:, 2] > -0.345) & (middle[:, 2] < -0.18),
        }.items():
            if inside.any():
                paint = NAMES.get(part['material'], UNPAINTED[name])
                found[name].setdefault(paint, []).append((triangles[inside], normals[inside]))

c, s = np.cos(ANGLE), np.sin(ANGLE)
turn = np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
views, accessors, meshes, nodes, chunks, materials = [], [], [], [], [], []


def add(array, target, kind, width, **extra):
    raw = array.tobytes()
    views.append({'buffer': 0, 'byteOffset': sum(map(len, chunks)), 'byteLength': len(raw), 'target': target})
    chunks.append(raw + bytes(-len(raw) % 4))
    accessors.append({'bufferView': len(views) - 1, 'componentType': kind, 'count': len(array), 'type': width, **extra})
    return len(accessors) - 1


for name, paints in found.items():
    whole = {k: tuple(np.concatenate(x).reshape(-1, 3).astype(float) for x in zip(*v)) for k, v in paints.items()}
    if name == 'handle':
        whole = {k: (p @ turn.T, n @ turn.T) for k, (p, n) in whole.items()}
        ring = whole['collar'][0]
        mouth = [whole['steel'][0][:, 0].max(), AXIS_Y, (ring[:, 2].min() + ring[:, 2].max()) / 2]
    else:
        mouth = [whole['steel'][0][:, 0].min(), AXIS_Y, INLET_Z]
    primitives = []
    for paint, (p, n) in whole.items():
        packed = np.concatenate([p - mouth, n], 1).astype('<f4').round(6)
        unique, index = np.unique(packed, axis=0, return_inverse=True)
        p, n = unique[:, :3].copy(), unique[:, 3:].copy()
        if paint not in materials:
            materials.append(paint)
        primitives.append({'material': materials.index(paint), 'attributes': {
            'POSITION': add(p, 34962, 5126, 'VEC3', min=p.min(0).tolist(), max=p.max(0).tolist()),
            'NORMAL': add(n, 34962, 5126, 'VEC3')},
            'indices': add(index.ravel().astype('<u2'), 34963, 5123, 'SCALAR')})
        print(f'{name:7}{paint:8}{len(index.ravel()) // 3:6} triangles', p.min(0).round(4), p.max(0).round(4))
    meshes.append({'name': name, 'primitives': primitives})
    nodes.append({'name': name, 'mesh': len(meshes) - 1})

body = b''.join(chunks)
head = json.dumps({'asset': {'version': '2.0', 'generator': 'Shapr3D, trimmed by extract.py'}, 'scene': 0,
                   'scenes': [{'nodes': [0, 1]}], 'nodes': nodes, 'meshes': meshes, 'accessors': accessors,
                   'materials': [{'name': m} for m in materials],
                   'bufferViews': views, 'buffers': [{'byteLength': len(body)}]}, separators=(',', ':')).encode()
head += b' ' * (-len(head) % 4)
OUT.write_bytes(struct.pack('<4sII', b'glTF', 2, 28 + len(head) + len(body)) + struct.pack('<I4s', len(head), b'JSON') + head
                + struct.pack('<I4s', len(body), b'BIN\0') + body)
print(OUT.stat().st_size, 'bytes')
