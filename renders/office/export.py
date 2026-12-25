#!/usr/bin/env python3
"""Xuất khối và máy quay cho trang: out/mesh.bin, out/scene.json, out/views.json. Chạy: python renders/office/export.py"""
import json, math, os, sys
import bpy, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import scene as S
from kit import Part, place

NOTE = ("ready: hình đã có trên nhánh hay chưa; size: cỡ thật của tệp. "
        "Đơn vị mét, Z hướng lên, Y đi vào nhà. mesh.bin little-endian. Vị trí = min + int16_không_dấu / 65535 * (max - min), lưu kiểu uint16 x3; "
        "matrix là 16 số theo cột (kiểu WebGL). glass: không chắn hình phía sau. sky: vòm xa để hứng hình bầu trời, chỉ có trong khối. "
        "view: thế giới -> máy quay (nhìn về -Z); proj: ma trận chiếu WebGL, z từ -1 tới 1.")


def col(m): return [round(float(m[r][c]), 7) for c in range(4) for r in range(4)]


def pack(me, buf):
    n = len(me.vertices); v = np.empty(n * 3, np.float32); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3).astype(float)
    me.calc_loop_triangles(); f = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('vertices', f); f = f.reshape(-1, 3)
    lo, hi = v.min(0), v.max(0); e = np.maximum(hi - lo, 1e-6); q = np.round((v - lo) / e * 65535).astype(np.uint16)
    u, inv = np.unique(q, axis=0, return_inverse=True); f = inv.reshape(-1)[f]; f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])]
    f = f[np.argsort(f.min(1), kind='stable')]; t = np.uint16 if len(u) < 65536 else np.uint32; r = dict(name=me.name, vertices=len(u), triangles=len(f), min=[round(float(x), 6) for x in lo], max=[round(float(x), 6) for x in lo + e], position=len(buf))
    buf += u.astype('<u2').tobytes(); buf += b'\0' * (-len(buf) % 4); r['index'] = len(buf); r['indexType'] = 'u16' if t is np.uint16 else 'u32'; buf += f.astype(t).tobytes(); buf += b'\0' * (-len(buf) % 4)
    return r


def sizes():
    """ghi cỡ thật của từng tệp hình đang có vào views.json; ready = hình đã có trên nhánh"""
    from PIL import Image
    f = HERE + '/out/views.json'; j = json.load(open(f))
    for r in j['views']:
        q = HERE + '/out/' + r['file']; r['ready'] = os.path.exists(q)
        if r['ready']: r['size'] = list(Image.open(q).size)
        if 'door' in r: r['doorReady'] = os.path.exists(HERE + '/out/' + r['door'])
    json.dump(j, open(f + '.tmp', 'w'), ensure_ascii=False, indent=1); os.replace(f + '.tmp', f)


def views():
    """chỉ ghi lại views.json, không đụng mesh.bin và scene.json"""
    out = HERE + '/out'
    V = []; dg = bpy.context.evaluated_depsgraph_get()
    for k in ('d', 'm', 'fill', 'o'):
        for i, (eye, look, fov, W, H) in enumerate(S.shots(k)):
            c = S.camera(eye, look, fov); bpy.context.view_layer.update(); r = dict(file='views/%s-%02d.webp' % (k, i), set=k, p=S.PATH[i][0] if k in 'dm' else None, eye=[round(float(x), 5) for x in eye], look=[round(float(x), 5) for x in look], fovX=fov, fovY=round(math.degrees(2 * math.atan(math.tan(math.radians(fov) / 2) * H / W)), 5), size=[W, H], view=col(c.matrix_world.inverted()), proj=col(c.calc_matrix_camera(dg, x=W, y=H)))
            if k in 'dm' and i < 4: r['door'] = 'views/door-%s-%02d.webp' % (k, i)
            V.append(r)
    json.dump(dict(note=NOTE, exposure=S.EXPOSURE, path=dict(interpolation='PCHIP theo p, từng thành phần của eye và look', keys=[dict(p=p, eye=e, look=l) for p, e, l in S.PATH]), views=V), open(out + '/views.json', 'w'), ensure_ascii=False, indent=1)
    sizes(); return V


def main():
    out = HERE + '/out'; os.makedirs(out + '/views', exist_ok=True); bpy.ops.wm.read_factory_settings(use_empty=True); S.Office()
    d = Part(); d.lathe([(110 * math.cos(a), 110 * math.sin(a)) for a in np.linspace(-.16, math.pi / 2, 9)], S.plain('sky', '#ffffff'), 24, (0, 0, 0)); place(d, kind='sky', name='sky')
    bpy.context.view_layer.update(); buf, meshes, seen, nodes = bytearray(), [], {}, []
    for o in bpy.data.objects:
        if o.type != 'MESH' or o['kind'] == 'decal': continue
        if o.data.name not in seen: seen[o.data.name] = len(meshes); meshes.append(pack(o.data, buf))
        n = dict(name=o.name, kind=o['kind'], mesh=seen[o.data.name], matrix=col(o.matrix_world))
        if o['kind'].startswith('door'): n['glass'] = bool(o.get('pane')); n['hinge'] = dict(origin=[-.9 if o['kind'] == 'door-l' else .9, .033, 0], axis=[0, 0, 1], openAngle=1.45 if o['kind'] == 'door-l' else -1.45)
        nodes.append(n)
    tri = sum(meshes[n['mesh']]['triangles'] for n in nodes); open(out + '/mesh.bin.tmp', 'wb').write(buf); os.replace(out + '/mesh.bin.tmp', out + '/mesh.bin')
    json.dump(dict(note=NOTE, triangles=tri, uniqueTriangles=sum(m['triangles'] for m in meshes), meshes=meshes, nodes=nodes), open(out + '/scene.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    V = views(); print('tam giác vẽ ra', tri, '| lưới riêng', len(meshes), '| món', len(nodes), '| mesh.bin %.2f MB' % (len(buf) / 1e6), '| hình', len(V))


if __name__ == '__main__':
    if sys.argv[1:] == ['sizes']: sizes()
    elif sys.argv[1:] == ['views']: bpy.ops.wm.read_factory_settings(use_empty=True); views()
    else: main()
