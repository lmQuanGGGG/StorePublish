#!/usr/bin/env python3
"""Văn phòng StorePublish, Blender Cycles trên CPU. Dựng hết bằng code: không mô hình, HDRI hay ảnh chất liệu tải về.

    pip install bpy numpy pillow fonttools skia-pathops
    python renders/office/scene.py --views 0-16 --set d            # hình cuối 2240x1400
    python renders/office/scene.py --views 0,8 --set m             # khung dọc 900x1738
    python renders/office/scene.py --views 0-3 --set door-d        # chỉ hai cánh cửa đóng, nền trong suốt
    python renders/office/scene.py --views 0-5 --set d --scale .3  # bản nháp
Đơn vị mét, Z lên, Y đi vào nhà. Mỗi hình chỉ phụ thuộc số thứ tự của nó nên chia cho bao nhiêu máy cũng được.
"""
import argparse, json, math, os, random, sys, time
import bpy, numpy as np
from mathutils import Matrix, Vector
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from kit import *            # noqa
from kit import FACE_S, FACE_W, Face, Mat, Part, V, at, bark, concrete, fabric, flat, glow, leaf, pane, place, plain, plaster, srgb, tiles, unit, wood
import logo as LOGO

PATH = [  # p, mắt, điểm nhìn
    (0, (-3.6, -7.4, 1.35), (.6, 0, 1.45)), (.06, (-3.2, -6.6, 1.45), (.5, 0, 1.5)), (.12, (-1.6, -4.4, 1.9), (.2, 1, 1.6)),
    (.17, (-.4, -2.2, 1.95), (.1, 4, 1.5)), (.215, (0, -.3, 1.65), (0, 6, 1.45)), (.27, (.1, 1.6, 1.6), (-1, 9.5, 1.35)),
    (.33, (.5, 3, 1.55), (-2, 9.2, 1.25)), (.39, (1, 4.2, 1.5), (-3.4, 8.2, 1.15)), (.43, (1.6, 4.8, 1.52), (.2, 9.6, 1.3)),
    (.47, (2.2, 5.2, 1.55), (3.5, 10, 1.4)), (.54, (3.6, 5.5, 1.5), (7.2, 9.8, 1.3)), (.61, (4.6, 5.4, 1.45), (7.6, 9.9, 1.25)),
    (.66, (5.8, 5.5, 1.48), (10, 8.4, 1.3)), (.70, (7.2, 5.8, 1.5), (12, 6.6, 1.4)), (.75, (9.9, 6.2, 1.55), (17, 6.2, 1.5)),
    (.82, (11.6, 6.2, 1.62), (17, 6.2, 1.52)), (.88, (13.6, 6.2, 1.6), (17, 6.2, 1.55))]
OPEN = [((-2.3, -8.1, 1.2), (-1.0, 0, 1.45)), ((-2.1, -6.5, 1.45), (-.6, 0, 1.5))]       # set 'o': hai hình mở màn khung dọc 0.8, máy đứng thẳng hơn
SETS = dict(d=(2240, 1400, 76), m=(900, 1738, 50))
EXPOSURE = 0.2
WARM, SOFT, AMBER, COOL = (1, .84, .66), (1, .88, .74), (1, .70, .42), (.55, .74, 1)


# ================================================================ chất liệu
def materials():
    g = {}
    g['floor'] = tiles('floor', .8, .8, '#7c7771', '#4f4b47', .005, .15, .10, 0, .35, .22)
    g['terrace'] = tiles('terrace', .6, .6, '#a39a8e', '#6b655d', .004, .42, .07, 0, .4, .2)
    g['step'] = tiles('step', .9, .5, '#4a4a4c', '#2a2a2b', .004, .5, .06, 0, .4, .2)
    g['pave'] = tiles('pave', .2, .1, '#786a62', '#3f3936', .005, .72, .2, .5, .8, .25)
    g['asphalt'] = concrete('asphalt', '#2b2c2f')
    g['ceil'] = tiles('ceil', 1.2, .6, '#f6f3ee', '#cfcbc3', .003, .85, .008, 0, .18, .015)
    g['wall'] = plaster('wall', '#ebe7e0'); g['taupe'] = plaster('taupe', '#d6cdc1', .8, .3, 26); g['char'] = plaster('char', '#26272a', .7, .1); g['skirt'] = plain('skirt', '#efece6', .4)
    g['conc'] = concrete('conc', '#a59d92'); g['black'] = plain('black', '#141517', .42, 0, .15); g['sat'] = plain('sat', '#17181b', .3, 0, .06, 40, Coat_Weight=.15, Coat_Roughness=.25)
    g['plastic'] = plain('plastic', '#1b1c1f', .5, 0, .2); g['alu'] = plain('alu', '#c4c7cb', .32, 1, .08, 700); g['steel'] = plain('steel', '#9a9da1', .28, 1)
    g['white'] = plain('white', '#eceae6', .38); g['screen'] = plain('screen', '#07080b', .1, 0, 0, 0, Coat_Weight=1.0, Coat_Roughness=.03)
    for a, q in enumerate('xyz'): g['w' + q] = wood('wood_' + q, a)
    g['wdark'] = wood('wood_back', 2, '#3a2518', '#533724', '#694a33', .5, .19)
    g['navy'] = fabric('navy', '#182644', 1100, .5, .2); g['grey'] = fabric('grey', '#565554', 800, .7, .22); g['pillow'] = fabric('pillow', '#736e69', 650, .8, .2); g['rug'] = fabric('rug', '#434347', 320, 1.0, .3); g['seat'] = fabric('seat', '#202124', 900, .5, .2, .1)
    m = Mat('net'); w = m('TexChecker', Vector=m.pos, Scale=260.0, Color1=(1, 1, 1), Color2=(0, 0, 0)).outputs[1]
    g['net'] = m.bsdf(m.ramp(w, (0, srgb('#101113')), (1, srgb('#2c2d31'))), .7, Normal=m.bump(w, .5, .001), Sheen_Weight=.15)
    g['mat'] = plain('mat', '#4a4a4c', .95, 0, 1.0, 420); g['soil'] = plain('soil', '#241a12', .95, 0, 1.0, 90); g['pot'] = concrete('pot', '#8b8884'); g['potd'] = plain('potd', '#2a2b2e', .5, 0, .3, 120)
    g['leaf'] = leaf('leaf', '#1f4a1c', '#3f7a2c'); g['leaf2'] = leaf('leaf2', '#27501c', '#4f7d2e'); g['hedge'] = leaf('hedge', '#1c3f18', '#3c6b26', .42); g['tree'] = leaf('tree', '#1b3a17', '#355c22', .5); g['stem'] = plain('stem', '#3d5a26', .5)
    g['bark'] = bark('bark'); g['paper'] = plain('paper', '#e8e3d8', .8); g['ceram'] = plain('ceram', '#d9d5cd', .25)
    for i, c in enumerate(('#e6e2da', '#26282c', '#1e2c47', '#b9b2a6', '#6d6a66', '#8a5a3c', '#d8d3c8', '#3c4a45')): g['bk%d' % i] = plain('bk%d' % i, c, .55, 0, .1)
    g['glass'] = pane('glass'); g['gfront'] = pane('gfront', (.97, .98, .98), .32)
    g['upglass'] = plain('upglass', '#0c1626', .06, 0, 0, 0, Specular_IOR_Level=.9)
    g['lamp'] = glow('lamp', SOFT, 9); g['strip'] = glow('strip', SOFT, 7); g['ember'] = glow('ember', AMBER, 5); g['halo'] = glow('halo', (1, .97, .93), 1.9); g['halo2'] = glow('halo2', (1, .96, .91), 1.35)
    g['ink'] = plain('ink', '#2b4a9a', .5); g['red'] = plain('red', '#b8453a', .5); g['board'] = plain('board', '#efefec', .16, 0, 0, 0, Coat_Weight=.4); g['poster'] = plain('poster', '#13233f', .45); g['pink'] = plain('pink', '#d99a92', .6)
    m = Mat('tv'); s = m('SeparateXYZ', Vector=m.pos)
    r = m.math('ADD', m.math('MULTIPLY', s.outputs[1], -.38), m.math('MULTIPLY', s.outputs[2], .55)); c = m.ramp(m.math('ADD', r, .5), (.1, (.002, .006, .017)), (.62, (.007, .021, .058)), (1, (.018, .046, .11)))
    m.put(m.o.inputs[0], m('AddShader', _0=m('Emission', Color=c, Strength=1.5), _1=m('BsdfGlossy', Color=(.03,) * 3, Roughness=.08))); g['tv'] = m.m
    m = Mat('city'); b = m('TexBrick', dict(offset=0), Vector=m('CombineXYZ', X=m.math('ADD', m('SeparateXYZ', Vector=m.pos).outputs[0], m('SeparateXYZ', Vector=m.pos).outputs[1]), Y=m('SeparateXYZ', Vector=m.pos).outputs[2]).outputs[0], Color1=(0, 0, 0), Color2=(1, 1, 1), Mortar=(0, 0, 0), Scale=1.0, Mortar_Size=.40, Mortar_Smooth=0.0, Bias=0.0, Brick_Width=1.35, Row_Height=1.5)
    lit = m.math('MULTIPLY', m.math('GREATER_THAN', b.outputs[0], .70), m.math('SUBTRACT', 1, b.outputs[1]))
    m.put(m.o.inputs[0], m('AddShader', _0=m('BsdfDiffuse', Color=(.09, .095, .11)), _1=m('Emission', Color=(1, .72, .42), Strength=m.math('MULTIPLY', m.math('MULTIPLY', lit, m.math('SUBTRACT', b.outputs[0], .6)), m('MapRange', Value=m.noise(2.4), _1=.35, _2=.65, _3=.25, _4=1.5).outputs[0])))); g['city'] = m.m
    return g


# ================================================================ món đồ dùng lại
def blade(L, W, bend, fold=.25, nu=6, twist=0):
    """một chiếc lá mọc theo +X, cong xuống"""
    G = []; a = 0; p = V(0, 0, 0)
    for i in range(nu):
        t = i / (nu - 1); w = W / 2 * (math.sin(math.pi * min(1, t * .93 + .07) ** .75) ** .9 if i < nu - 1 else .02); d = V(math.cos(a), 0, math.sin(a)); up = V(-math.sin(a), 0, math.cos(a)); s = V(0, math.cos(twist * t), math.sin(twist * t))
        G.append([p - s * w + up * w * fold, p, p + s * w + up * w * fold]); p = p + d * L / (nu - 1); a -= bend / (nu - 1)
    return np.array(G)


def spin(G, az, el, o=(0, 0, 0), roll=0):
    R = Matrix.Rotation(az, 3, 'Z') @ Matrix.Rotation(-el, 3, 'Y') @ Matrix.Rotation(roll, 3, 'X')
    return G @ np.array(R).T + V(*o)


def plant(g, seed, n, L, W, h, pot=(.17, .13, .34), mat='leaf', potm='pot', bend=1.1, nu=6, el=(.45, 1.35), stalk=0):
    R = random.Random(seed); s = Part(); r1, r0, ph = pot
    s.lathe([(0, 0), (r0 - .006, 0), (r0, .006), (r1, ph - .006), (r1 - .004, ph), (r1 - .016, ph), (r1 - .02, ph - .035), (0, ph - .03)], g[potm], 24)
    s.lathe([(r1 - .019, ph - .034), (0, ph - .022)], g['soil'], 14)
    for i in range(n):
        az = i * 2.39996 + R.uniform(-.3, .3); t = i / max(1, n - 1); e = el[0] + (el[1] - el[0]) * t + R.uniform(-.1, .1); q = R.uniform(.8, 1.1) * (1 - .25 * abs(t - .4))
        if stalk:
            z = ph + stalk * (.25 + .75 * t); rr = .02 + .035 * R.random(); base = V(rr * math.cos(az), rr * math.sin(az), ph - .03); a = V(math.cos(az) * h * .35 * q * math.cos(e), math.sin(az) * h * .35 * q * math.cos(e), z)
            c = V(base[0] * .8, base[1] * .8, (z + ph) / 2 + .04); pts = [base * (1 - u) ** 2 + c * 2 * u * (1 - u) + a * u * u for u in np.linspace(0, 1, 5)]; s.tube(pts, np.linspace(.007, .004, 5), g['stem'], 5, False); o = a
        else: o = V(.012 * math.cos(az), .012 * math.sin(az), ph - .03)
        s.sheet(spin(blade(L * q, W * q, bend * R.uniform(.7, 1.25), .28, nu, R.uniform(-.4, .4)), az, e, o, R.uniform(-.3, .3)), g[mat])
    return s


def bush(g, seed, sx, sy, sz, n, L=.075, mat='hedge'):
    """bụi cây: lõi tối, lá thật phủ ngoài"""
    R = np.random.default_rng(seed); s = Part(); s.cushion((0, 0, sz * .46), (sx * .9, sy * .86, sz * .86), g['hedge'], .55, .05, 7, seed, None, .08)
    lf = blade(L, L * .46, .7, .3, 4)
    for i in range(n):
        d = unit(R.normal(size=3)); d[2] = abs(d[2]) if R.random() < .72 else d[2]
        q = d / (np.sum(np.abs(d) ** 3.6) ** (1 / 3.6)); p = q * V(sx, sy, sz) / 2 * R.uniform(.86, 1.06) + V(0, 0, sz * .48)
        s.sheet(spin(lf * R.uniform(.75, 1.25), math.atan2(d[1], d[0]) + R.uniform(-1.1, 1.1), math.asin(np.clip(d[2], -1, 1)) * .6 + R.uniform(-.2, .7), p, R.uniform(-.7, .7)), g[mat])
    return s


def tree(g, seed, h, r, crown, n, L):
    R = np.random.default_rng(seed); s = Part()
    top = h * .52; pts = [V(.12 * math.sin(z * .9 + seed), .1 * math.cos(z * .7), z) for z in np.linspace(-.1, top, 9)]
    s.tube(pts, [r * (1.35 if i == 0 else 1.08 if i == 1 else 1 - .045 * i) for i in range(9)], g['bark'], 16, False); ends = []
    for i in range(7):
        a = i * 2.4 + R.uniform(-.3, .3); z0 = pts[-1 - i % 3]; e = V(math.cos(a) * crown * .62, math.sin(a) * crown * .62, h * (.72 + .22 * R.random())); m = (z0 + e) / 2 + V(0, 0, .5)
        q = [z0 * (1 - u) ** 2 + m * 2 * u * (1 - u) + e * u * u for u in np.linspace(0, 1, 6)]; s.tube(q, np.linspace(r * .5, r * .08, 6), g['bark'], 7, False); ends += q[3:]
    lf = blade(L, L * .5, .6, .3, 3)
    for i in range(n):
        c = ends[R.integers(len(ends))]; p = c + unit(R.normal(size=3)) * V(1, 1, .7) * crown * .30 * R.random() ** .45
        s.sheet(spin(lf * R.uniform(.7, 1.3), R.uniform(0, 6.28), R.uniform(-.9, .5), p, R.uniform(-1, 1)), g['tree'])
    return s


def chair(g, seed=0):
    """ghế lưới văn phòng, ngồi quay về +Y"""
    s = Part(); k, net = g['plastic'], g['net']
    for i in range(5):
        a = math.radians(90 + 72 * i); d = V(math.cos(a), math.sin(a), 0)
        s.loft([[d * t + V(-d[1], d[0], 0) * u * w + V(0, 0, z + v * hh) for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for t, w, z, hh in ((.03, .026, .115, .026), (.17, .021, .098, .018), (.30, .015, .078, .011))], k)
        c = d * .295; sd = V(-d[1], d[0], 0)
        for q in (-1, 1): s.cyl(c + sd * q * .008 + V(0, 0, .028), c + sd * q * .026 + V(0, 0, .028), .028, k, 7, .004)
        s.cyl(c + V(0, 0, .03), c + V(0, 0, .085), .008, g['steel'], 6)
    s.cyl((0, 0, .09), (0, 0, .30), .03, k, 14); s.cyl((0, 0, .29), (0, 0, .40), .016, g['steel'], 12); s.box(-.10, .10, -.13, .12, .385, .425, k, .012)
    s.cushion((0, .015, .468), (.50, .49, .085), g['seat'], .34, .16, 7, seed)
    G = []; rim = []
    H = np.linspace(0, 1, 9); U = np.linspace(-1, 1, 7)
    for t in H:
        w = .222 + .016 * math.sin(math.pi * t) - .018 * t ** 5; z = .565 + .54 * t; y = -.235 - .10 * t - .045 * math.sin(math.pi * t) * -1 - .03 * t * t
        G.append([(u * w, y - .038 * (1 - u * u) + .0, z - .034 * abs(u) ** 5 * (1 if t > .5 else -1) * abs(2 * t - 1) ** 7) for u in U])
    G = np.array(G); s.sheet(G + V(0, .006, 0), net); s.sheet(G[:, ::-1] - V(0, .006, 0), net)
    rim = list(G[0]) + [G[i][-1] for i in range(1, 9)] + list(G[-1][::-1][1:]) + [G[i][0] for i in range(7, 0, -1)]
    rim.append(rim[0]); s.tube(rim, .0125, k, 6, False)
    s.loft([[(-w, y, z), (w, y, z), (w, y - th, z), (-w, y - th, z)] for w, y, z, th in ((.045, -.10, .405, .03), (.045, -.24, .42, .035), (.035, -.315, .52, .03), (.03, -.325, .70, .024), (.02, -.335, .86, .018))], k)
    s.loft([[(u * .19, -.262 - .05 * (1 - u * u) - th, .72 + v * .04) for u, v, th in ((-1, -1, 0), (-.5, -1, 0), (0, -1, 0), (.5, -1, 0), (1, -1, 0), (1, 1, 0), (.5, 1, 0), (0, 1, 0), (-.5, 1, 0), (-1, 1, 0))], [(u * .19, -.285 - .05 * (1 - u * u), .72 + v * .036) for u, v in ((-1, -1), (-.5, -1), (0, -1), (.5, -1), (1, -1), (1, 1), (.5, 1), (0, 1), (-.5, 1), (-1, 1))]], k)
    for q in (-1, 1):
        s.loft([[(q * x + a * .014, y + b * .024, z) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))][::q] for x, y, z in ((.10, -.02, .405), (.24, -.02, .415), (.285, -.03, .47), (.285, -.04, .64))], k)
        s.box(q * .285 - .04, q * .285 + .04, -.15, .11, .64, .668, k, .012)
    return s


def imac(g):
    """màn hình liền máy màu bạc, không logo; mặt kính quay về -Y"""
    s = Part(); w, h, z = .27, .40, .125
    s.box(-w, w, -.006, .006, z, z + h, g['alu'], .003); s.box(-w + .004, w - .004, -.0085, -.005, z + .072, z + h - .004, g['screen'], .001)
    s.loft([[(x * a, .006 + d, z + h / 2 + y * b) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))][::-1] for a, b, d in ((w - .012, h / 2 - .012, 0), (w * .62, h * .30, .018), (w * .3, h * .16, .026))], g['alu'])
    s.loft([[(x * .085, y, zz) for x, y, zz in ((-1, a, b), (1, a, b), (1, c, d), (-1, c, d))] for a, b, c, d in ((-.075, 0, -.075, .005), (.075, 0, .075, .005), (.095, .008, .088, .012), (.062, .16, .054, .157), (.032, .27, .024, .268))], g['alu'])
    return s


def keyboard(g):
    s = Part(); s.box(-.145, .145, -.058, .058, 0, .009, g['alu'], .003)
    for r in range(5):
        for c in range(14 if r else 13):
            if r == 0 and 3 < c < 9: continue
            x = -.139 + c * .02; s.box(x, x + .0175, -.053 + r * .0215, -.053 + r * .0215 + .019, .009, .0115, g['white'], 0)
    s.box(-.059, .038, -.053, -.034, .009, .0115, g['white'], 0)
    return s


def book(s, g, R, x, y, z, w, h, d, lie=False, face=-1):
    c = g['bk%d' % R.choices(range(8), (5, 4, 3, 3, 2, 1, 4, 1))[0]]
    if lie: s.box(x, x + h, y, y + d, z, z + .003, c, 0); s.box(x, x + h, y, y + d, z + w - .003, z + w, c, 0); s.box(x, x + h, y, y + .004, z, z + w, c, .001); s.box(x + .003, x + h - .003, y + .004, y + d - .004, z + .003, z + w - .003, g['paper'], 0)
    else: s.box(x, x + w, y, y + d, z, z + h, c, .0018); s.box(x + .003, x + w - .003, y + .004, y + d - .003, z + h - .001, z + h + .0008, g['paper'], 0)


def shelf(g, x0, x1, y, dep, h, levels, bays, seed, lights):
    """kệ khung sắt đen, lưng gỗ, đèn ấm giấu dưới từng tầng; mặt trước ở y, sâu vào +Y"""
    R = random.Random(seed); s = Part(); k = g['black']; t = .028; yb = y + dep; bw = (x1 - x0) / bays
    s.box(x0, x1, yb - .02, yb, .06, h, g['wdark'], .001)
    for i in range(bays + 1):
        x = x0 + i * bw; x = min(max(x, x0 + t / 2), x1 - t / 2)
        for yy in (y + t / 2, yb - .02 - t / 2): s.box(x - t / 2, x + t / 2, yy - t / 2, yy + t / 2, 0, h, k, .002)
    zs = [.10 + (h - .14) * i / levels for i in range(levels + 1)]
    for z in zs:
        s.box(x0, x1, y, y + t, z - .03, z, k, .002); s.box(x0 + .002, x1 - .002, y + t, yb - .02, z - .022, z, g['wx'], .001)
    s.box(x0, x1, y, y + t, h - .028, h, k, .002)
    for a, z in enumerate(zs[:-1]):
        top = zs[a + 1] - .03
        s.box(x0 + .05, x1 - .05, yb - .05, yb - .035, top + .002, top + .010, g['ember'], .001); lights.append(((x0 + x1) / 2, yb - .045, top - .004, x1 - x0 - .12))
        for i in range(bays):
            x, e = x0 + i * bw + .05, x0 + (i + 1) * bw - .05; kind = R.choice('bbbsbbvb')
            if (a * 3 + i * 2 + seed) % 5 == 0: kind = 'p'
            hh = min(.30, top - z - .06)
            if kind == 'b':
                n = R.randint(9, 17); x += R.uniform(0, max(0, (e - x) - n * .031 - .05) * .6)
                for _ in range(n):
                    w = R.uniform(.016, .042)
                    if x + w > e: break
                    book(s, g, R, x, y + .05 + R.uniform(0, .02), z, w, hh * R.uniform(.72, .98), R.uniform(.17, .21)); x += w + .0015
                if e - x > .17: s.lathe([(0, 0), (.035, 0), (.048, .04), (.03, .10), (.018, .125), (.024, .14), (.018, .14), (0, .11)], g['ceram' if a % 2 else 'potd'], 16, (e - .08, y + .15, z))
            elif kind == 's':
                zz = z; x += R.uniform(0, .08)
                for _ in range(R.randint(3, 6)): w = R.uniform(.022, .04); book(s, g, R, x + R.uniform(0, .015), y + .06, zz, w, R.uniform(.22, .27), .19, True); zz += w
                q = x + .34
                for _ in range(R.randint(4, 8)):
                    w = R.uniform(.018, .04)
                    if q + w > e: break
                    book(s, g, R, q, y + .06, z, w, hh * R.uniform(.7, .95), R.uniform(.17, .2)); q += w + .0015
                s.box(x + .06, x + .15, y + .10, y + .18, zz, zz + .055, g['plastic'], .006)
            elif kind == 'v':
                s.lathe([(0, 0), (.05, 0), (.066, .05), (.055, .12), (.025, .17), (.032, .19), (.026, .19), (0, .16)], g['ceram'], 18, (x + .10, y + .16, z)); s.box(x + .24, x + .40, y + .20, y + .215, z, z + .21, g['bk%d' % R.choice((0, 2, 6))], .003)
            else:
                P = plant(g, seed * 100 + a * 10 + i, 16, .15, .03, .12, (.052, .042, .085), 'leaf2', 'potd', 1.5, 4, (.35, 1.3)); M = Matrix.Translation(((x + e) / 2 + R.uniform(-.08, .08), y + .16, z))
                for v, n, m0, m1 in [(np.concatenate(P.v), np.concatenate(P.n), P.f, P.m)]:
                    for q in range(len(P.mats)): s.add(v, [f for f, i2 in zip(m0, m1) if i2 == q], P.mats[q], n, M)
    return s


# ================================================================ dựng cảnh
class Office:
    def __init__(s):
        s.g = materials(); s.dec = Part(); s.lights = []; s.warmbars = []
        s.sb = Face(HERE + '/fonts/Montserrat-SemiBold.ttf'); s.md = Face(HERE + '/fonts/Montserrat-Medium.ttf'); s.hand = Face(HERE + '/fonts/Caveat-Medium.ttf')
        s.logo = LOGO.contours()
        for f in (s.shell, s.facade, s.street, s.work, s.lounge, s.meeting, s.fixtures, s.sky): f()
        place(s.dec, kind='decal', name='lettering')

    def sp(s, part, h, mat, z0, z1, M, x=0, y=0, b=0, steps=7):
        for c in s.logo: part.solid(flat(c, h, x, y, steps), z0, z1, mat, b, M)

    def area(s, p, d, sx, sy, W, col=WARM, spread=150, shape='RECTANGLE', cam=False):
        l = bpy.data.lights.new('a', 'AREA'); l.shape = shape; l.size, l.size_y = sx, sy; l.energy = W; l.color = col; l.spread = math.radians(spread)
        o = bpy.data.objects.new('a', l); o.location = p; o.rotation_euler = Vector(d).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = cam; o.visible_glossy = False
        bpy.context.scene.collection.objects.link(o); return o

    def spot(s, p, d, W, deg):
        l = bpy.data.lights.new('r', 'SPOT'); l.energy = W; l.color = SOFT; l.spot_size = math.radians(deg); l.spot_blend = 1.0; l.shadow_soft_size = .03
        o = bpy.data.objects.new('r', l); o.location = p; o.rotation_euler = Vector(d).to_track_quat('-Z', 'Y').to_euler(); o.visible_glossy = False; bpy.context.scene.collection.objects.link(o)

    # ---- vỏ nhà
    def shell(s):
        g = s.g; p = Part(); w, sk = g['wall'], g['skirt']

        def skirt(x0, x1, y0, y1): p.box(x0, x1, y0, y1, 0, .10, sk, .003)
        p.box(-7.2, 17.3, 0, 10.4, -.25, 0, g['floor'], .001)
        p.box(-7.2, 10.5, .12, 10.4, 3.2, 3.4, g['ceil'], .001)
        p.box(-3, 1.5, 9.5, 9.8, 0, 3.2, w, .004); skirt(-3, 1.5, 9.486, 9.5); p.box(1.5, 3.5, 9.62, 9.8, 0, 3.2, w)                   # tường logo, lưng kệ
        p.box(3.5, 3.9, .12, 4.0, 0, 3.2, w, .004); skirt(3.486, 3.5, .15, 4.0); skirt(3.486, 3.914, 4.0, 4.014)                          # tường ngăn, phần trước
        p.box(3.5, 3.9, 8.0, 10.3, 0, 3.2, w, .004); skirt(3.486, 3.5, 8.0, 9.2); skirt(3.486, 3.914, 7.986, 8.0); p.box(3.5, 3.9, 4.0, 8.0, 2.85, 3.2, w, .004)
        p.box(3.9, 10.5, 3.8, 4.0, 0, 3.2, w, .004); skirt(3.9, 10.4, 4.0, 4.014)
        p.box(3.9, 10.5, 10.0, 10.3, 0, 3.2, g['char'], .004); p.box(3.9, 7.4, 9.986, 10.0, 0, .10, g['black'], .003)
        p.box(10.38, 10.5, 7.9, 10.0, 0, 3.2, w, .004); skirt(10.366, 10.38, 7.9, 10.0); p.box(10.38, 10.5, 3.3, 4.0, 0, 3.2, w, .004)
        t = g['taupe']
        p.box(10.4, 17.2, 9.0, 9.2, 0, 3.4, t, .004); skirt(10.5, 17, 8.986, 9.0); p.box(10.4, 17.2, 3.3, 3.5, 0, 3.4, t, .004); skirt(10.5, 17, 3.5, 3.514)
        p.box(17.0, 17.2, 3.3, 9.2, 0, 3.4, t, .004); skirt(16.986, 17.0, 3.5, 9.0)
        # trần phòng họp có hộc đèn hắt
        c = plain('gyp', '#efebe4', .85)
        for a in ((10.40, 17.1, 3.4, 4.6), (10.40, 17.1, 7.8, 9.1), (10.40, 11.7, 4.6, 7.8), (15.9, 17.1, 4.6, 7.8)): p.box(*a, 2.92, 3.02, c, .004)
        p.box(10.40, 17.1, 3.4, 9.1, 3.22, 3.4, c, .001); p.box(10.40, 10.5, 3.4, 9.1, 3.0, 3.3, c, .001)
        for a in ((11.62, 15.98, 4.52, 4.54), (11.62, 15.98, 7.86, 7.88), (11.62, 11.64, 4.54, 7.86), (15.96, 15.98, 4.54, 7.86)): p.box(*a, 3.03, 3.045, g['strip'], .001)
        # ổ điện, công tắc
        for x, z in ((-2.6, .32), (1.2, .32), (1.25, 1.25)): p.box(x - .043, x + .043, 9.492, 9.5, z - .043, z + .043, g['white'], .003); p.box(x - .02, x + .02, 9.490, 9.493, z - .028, z + .028, sk, .001)
        for y, z in ((3.6, 1.25), (1.2, .32)): p.box(3.492, 3.5, y - .043, y + .043, z - .043, z + .043, g['white'], .003)
        for y, z in ((4.6, .32), (7.9, .32), (4.5, 1.25)): p.box(16.992, 17.0, y - .043, y + .043, z - .043, z + .043, g['white'], .003); p.box(16.990, 16.993, y - .02, y + .02, z - .03, z + .03, sk, .001)
        # cửa sổ nhìn ra phố: cạnh X=-7 và đoạn Y=9.5 bên trái tường logo
        k = g['black']; gl = Part()
        for y0, y1, n in ((.12, 9.62, 6),):
            for i in range(n + 1): y = y0 + (y1 - y0) * i / n; p.box(-7.08, -6.98, y - .03, y + .03, 0, 3.2, k, .003)
            for z in (.04, .82, 2.45, 3.16): p.box(-7.07, -6.99, y0, y1, z - .04, z + .04, k, .003)
            gl.box(-7.04, -7.03, y0, y1, .05, 3.15, g['glass'], 0)
        for i in range(4): x = -6.98 + 3.98 * i / 3; p.box(x - .03, x + .03, 9.5, 9.6, 0, 3.2, k, .003)
        for z in (.04, .82, 2.45, 3.16): p.box(-7, -3, 9.51, 9.59, z - .04, z + .04, k, .003)
        gl.box(-7, -3, 9.55, 9.56, .05, 3.15, g['glass'], 0)
        p.box(-7.0, -6.62, 5.95, 6.4, 0, 3.2, w, .004); skirt(-6.62, -6.606, 5.95, 6.4); skirt(-7, -6.606, 5.936, 5.95)
        place(p, name='shell'); place(gl, kind='glass', name='window')

    # ---- mặt tiền
    def facade(s):
        g = s.g; p = Part(); gl = Part(); k = g['black']; f = .07
        for x in (-6.2 + f / 2, -4.43, -2.67, -.9 - f / 2, .9 + f / 2, 2.05, 3.2 - f / 2): p.box(x - f / 2, x + f / 2, -.03, .10, 0, 2.65, k, .003)
        for x0, x1 in ((-6.2, -.9), (.9, 3.2)):
            for z in (.05, 2.6): p.box(x0, x1, -.02, .09, z - .05, z + .05, k, .003)
            gl.box(x0 + .01, x1 - .01, .03, .042, .09, 2.56, g['gfront'], 0)
        p.box(-.9, .9, -.03, .10, 2.5, 2.65, k, .003); p.box(-.9, .9, -.02, .09, -.01, .008, g['steel'], .002)
        p.box(-6.25, 3.25, -.16, .02, 2.65, 3.92, g['sat'], .006); p.box(-6.3, 3.5, .02, .14, 2.65, 3.4, g['wall'], .002)
        lit, side = g['halo'], g['sat']
        for m, z0, z1 in ((side, 0, .034), (lit, .034, .038)):
            s.sp(p, .74, m, z0, z1, Matrix.Translation((-2.62, -.16, 3.27)) @ FACE_S)
            s.sb.write(p, 'STOREPUBLISH', .235, m, z0, z1, Matrix.Translation((-1.98, -.16, 3.27)) @ FACE_S, .20, align='l')
        s.md.write(s.dec, 'APPS • WEBSITES • AI SOLUTIONS • PUBLISH', .078, lit, 0, .004, Matrix.Translation((-1.97, -.16, 3.04)) @ FACE_S, .16, align='l', steps=3)
        c = g['conc']
        p.box(-7.7, -6.2, -.45, .3, -.4, 9, c, .01); p.box(3.2, 4.1, -.40, .3, -.4, 9, c, .01)
        p.box(-7.7, 5.0, -2.05, .02, 3.92, 4.22, tiles('soffit', 1.35, 1.02, '#1b1c1f', '#08080a', .008, .3, .05, 0, .5, .05), .008); p.box(-7.7, 5.0, -2.08, -2.05, 3.88, 4.26, k, .004)
        for x in (-5.2, -2.9, -.6, 1.7, 4.0): s.down(p, x, -1.05, 3.92, 38, .062)
        # tầng trên: kính xanh đêm
        p.box(-7.7, 17.4, .25, 10.6, 3.42, 9, c, .01)
        for i in range(9):
            x = -6.2 + i * 1.2 if i < 8 else 3.2
            if x < 3.3: p.box(x - .04, x + .04, .02, .22, 4.2, 8.8, k, .003)
        for z in (4.35, 5.15, 7.6, 8.7): p.box(-6.2, 3.2, .04, .2, z - .05, z + .05, k, .003)
        p.box(-6.2, 3.2, .12, .24, 4.2, 8.8, g['upglass'], .001)
        # nhà bên cạnh
        p.box(4.1, 17, .55, .7, -.36, 3.4, g['upglass'], .001); p.box(4.1, 17, -.9, .7, 3.4, 3.75, k, .006); p.box(4.1, 17, .3, .6, 3.75, 9, g['upglass'], .001)
        for i in range(7): x = 5.4 + i * 1.9; p.box(x - .05, x + .05, .28, .6, -.36, 9, k, .003)
        p.box(8.2, 8.9, -.3, .6, -.36, 9, c, .01)
        # biển vẫy, bảng số nhà
        p.box(3.60, 3.66, -.62, -.40, 3.05, 3.10, k, .002); p.box(3.60, 3.66, -.62, -.40, 2.62, 2.67, k, .002); p.box(3.55, 3.71, -1.42, -.60, 2.50, 3.24, g['sat'], .006)
        Mw = Matrix.Translation((3.55, -1.01, 2.93)) @ FACE_W
        s.sp(p, .27, lit, 0, .006, Mw, 0, .03); s.sb.write(s.dec, 'STOREPUBLISH', .042, lit, 0, .006, Mw, .1, 0, -.25, steps=2)
        p.box(3.42, 3.72, -.418, -.40, 1.68, 1.84, k, .003); s.md.write(s.dec, 'S2.05', .058, g['white'], 0, .003, Matrix.Translation((3.57, -.418, 1.731)) @ FACE_S, .06, steps=6)
        # thềm, bậc, vỉa hè; để trống trước cửa cho khối chữ 3D của trang
        p.box(-6.2, 4.1, -1.5, 0, -.2, 0, g['terrace'], .006); p.box(-6.2, 4.1, -1.53, -1.44, -.2, .001, g['step'], .006); p.box(-6.2, 4.1, -1.88, -1.5, -.4, -.18, g['step'], .006)
        p.box(-22, 24, -16, -1.6, -.6, -.36, g['pave'], .001)
        s.g['mat'] and p.box(-.95, .95, -1.15, -.22, 0, .012, g['mat'], .004)
        place(p, name='facade'); place(gl, kind='glass', name='shopfront')
        for q, kind in ((-1, 'door-l'), (1, 'door-r')):
            d = Part(); a, b = (-.9, -.004) if q < 0 else (.004, .9)
            for x in (a + .045, b - .045): d.box(x - .04, x + .04, .01, .055, .012, 2.49, k, .003)
            d.box(a + .085, b - .085, .01, .055, .012, .13, k, .003); d.box(a + .085, b - .085, .01, .055, 2.40, 2.49, k, .003)
            h = q * .075
            for yy in (-.045, .11): d.cyl((h, yy, .72), (h, yy, 1.62), .013, k, 12)
            for z in (.82, 1.52): d.cyl((h, -.045, z), (h, .11, z), .008, k, 8)
            place(d, kind=kind, name=kind); e = Part(); e.box(a + .08, b - .08, .028, .038, .12, 2.41, g['gfront'], 0); place(e, kind=kind, name=kind + '-kinh')['pane'] = 1

    def down(s, p, x, y, z, W, r=.05, col=SOFT, spread=120):
        """đèn âm trần: viền trắng, mặt sáng lõm vào"""
        p.lathe([(r * .82, 0), (r * 1.18, -.004), (r * 1.22, 0)], s.g['white'], 20, (x, y, z)); p.lathe([(0, -.0005), (r * .84, -.0008)], s.g['lamp'], 20, (x, y, z), None)
        s.area((x, y, z - .012), (0, 0, -1), r * 1.6, r * 1.6, W, col, spread, 'DISK')

    # ---- phố, cây
    def street(s):
        g = s.g; p = Part(); st, bk = g['step'], g['soil']
        for x0, x1, y0, y1 in ((-6.7, -3.0, -3.3, -2.1), (3.0, 8.4, -2.9, -1.95)):
            for a in ((x0, x1, y0, y0 + .12), (x0, x1, y1 - .12, y1), (x0, x0 + .12, y0 + .12, y1 - .12), (x1 - .12, x1, y0 + .12, y1 - .12)): p.box(*a, -.38, .06, st, .008)
            p.box(x0 + .1, x1 - .1, y0 + .1, y1 - .1, -.36, .01, bk, .001)
        p.box(-60, -7.3, -40, 60, -.6, -.38, g['asphalt'], .001); p.box(-60, 60, -60, -16, -.6, -.42, g['asphalt'], .001); p.box(-10.5, -7.3, -2, 30, -.5, -.3, g['pave'], .001)
        for x, y, w, d, h in ((-46, 6, 9, 14, 17), (-50, 26, 12, 14, 24), (-38, 44, 16, 9, 15), (-16, 52, 18, 9, 21), (-44, -16, 9, 16, 20), (6, -44, 22, 9, 22), (-20, -46, 18, 9, 17), (30, -42, 18, 9, 26)): p.box(x - w / 2, x + w / 2, y - d / 2, y + d / 2, -.5, h, g['city'], .02)
        place(p, name='street')
        A, B = bush(g, 3, 1.35, 1.0, .82, 500, .11).mesh('hedgeA'), bush(g, 8, 1.2, .95, .70, 430, .105).mesh('hedgeB')
        for i, (x, y, r, k) in enumerate(((-6.1, -2.7, 0, 1), (-5.0, -2.72, 170, .98), (-3.75, -2.7, 20, .95), (3.75, -2.42, 90 * 0 + 8, .9), (5.0, -2.42, 180, .92), (6.3, -2.4, 12, .95), (7.6, -2.42, 190, .9))): place((A, B)[i % 2], at(x, y, -.03, r, k))
        big = plant(g, 21, 34, .42, .10, .9, (.03, .03, .02), 'hedge', 'soil', 1.0, 5, (.25, 1.35), .55).mesh('shrub')
        for x, y, r in ((-6.2, -1.75, 0), (-5.6, -3.0, 80), (7.9, -1.6, 30), (4.6, -1.2, 200)): place(big, at(x, y, -.36 if y > -1.9 else .0, r, 1.05))
        place(tree(g, 5, 7.6, .27, 3.6, 2200, .18), at(5.3, -4.0, -.36), name='tree'); far = tree(g, 9, 7.0, .17, 4.0, 210, .60).mesh('treefar')
        for i, (x, y) in enumerate(((-12, 1.5), (-13, 6.5), (-11.6, 11.5), (-15.5, 16), (-6, 17), (-10, 22), (-1, 20), (-18, -4), (-9, -13), (4, -14))): place(far, at(x, y, -.4, i * 77, .85 + .1 * (i % 4)))

    # ---- khu làm việc
    def work(s):
        g = s.g; p = Part(); k = g['black']; R = random.Random(4)
        CH, IM, KB = chair(g).mesh('chair'), imac(g).mesh('imac'), keyboard(g).mesh('keyboard'); s.CH = CH
        for r, y in enumerate((3.7, 7.1)):
            x0, x1 = (-6.25, -1.45) if r == 0 else (-5.75, -.95)
            for b in range(3):
                a = x0 + b * 1.6; p.box(a + .001, a + 1.599, y - .8, y - .002, .705, .738, g['wx'], .003); p.box(a + .001, a + 1.599, y + .002, y + .8, .705, .738, g['wx'], .003)
                for q in (-1, 1):
                    xc = a + .8 + q * .0; f = 0 if q < 0 else 180; sx = 1 if q < 0 else -1
                    place(IM, at(xc + R.uniform(-.05, .05), y + q * .27, .738, f + R.uniform(-4, 4))); place(KB, at(xc, y + q * .56, .738, f + R.uniform(-2, 2)))
                    p.cushion((xc + sx * .23, y + q * .56, .751), (.058, .108, .028), g['white'], .75, .1, 5, 1, None, 0)
                    place(CH, at(xc + R.uniform(-.12, .12), y + q * R.uniform(.98, 1.12), 0, f + R.uniform(-22, 22)))
                    xp = a + (.24 if q < 0 else 1.36); m = g['wz'] if (b + r) % 2 == 0 else k; yy = y + q * .40
                    p.box(xp - .2, xp + .2, yy - .26, yy + .26, .05, .66, m, .004)
                    for i, (z0, z1) in enumerate(((.06, .26), (.265, .455), (.46, .65))):
                        yf = yy + q * .26; p.box(xp - .194, xp + .194, min(yf, yf + q * .016), max(yf, yf + q * .016), z0, z1, m, .003); p.box(xp - .06, xp + .06, min(yf + q * .016, yf + q * .030), max(yf + q * .016, yf + q * .030), z1 - .045, z1 - .033, k, .002)
                    for dx in (-.15, .15):
                        for dy in (-.2, .2): p.cyl((xp + dx, yy + dy, 0), (xp + dx, yy + dy, .05), .02, g['plastic'], 8)
                    # đồ lặt vặt trên bàn
                    it = (b * 2 + (q > 0) + r * 3) % 4; u = xc - sx * .42; w = y + q * .45
                    if it == 0: p.box(u - .075, u + .075, w - .105, w + .105, .738, .752, g['bk1'], .003, ); p.cyl((u + .05, w - .09, .757), (u + .05, w + .07, .757), .0045, g['alu'], 8)
                    elif it == 1: p.lathe([(0, 0), (.034, 0), (.039, .006), (.041, .088), (.037, .088), (.034, .012), (0, .010)], g['ceram'], 20, (u, w, .738)); p.tube([(u + .039 + .022 * math.sin(t), w, .782 + .024 * math.cos(t)) for t in np.linspace(.2, 2.94, 7)], .004, g['ceram'], 6)
                    elif it == 2: p.box(u - .10, u + .10, w - .13, w + .13, .738, .744, g['paper'], .001); p.box(u - .085, u + .105, w - .11, w + .14, .744, .757, g['bk2'], .003)
                    else:
                        p.lathe([(0, 0), (.036, 0), (.038, .004), (.038, .095), (.034, .095), (.034, .01), (0, .01)], g['potd'], 16, (u, w, .738))
                        for i in range(4): e = i * 1.7; p.cyl((u + .012 * math.cos(e), w + .012 * math.sin(e), .75), (u + .03 * math.cos(e), w + .03 * math.sin(e), .88), .0035, g['bk%d' % (i * 2)], 6, .001)
                p.box(a + .3, a + 1.3, y - .09, y + .09, .60, .615, k, .003)
                p.tube([(a + .8, y + .02, .74), (a + .82, y + .03, .70), (a + .9, y + .02, .62)], .003, g['plastic'], 5)
            for x in (x0 + .05, x0 + 1.6, x0 + 3.2, x1 - .05):
                for q in (-1, 1): p.box(x - .025, x + .025, y + q * .765 - .025, y + q * .765 + .025, 0, .705, k, .003)
                p.box(x - .025, x + .025, y - .74, y + .74, .0, .035, k, .003); p.box(x - .024, x + .024, y - .74, y + .74, .665, .705, k, .003)
            for q in (-1, 1): p.box(x0 + .05, x1 - .05, y + q * .75 - .015, y + q * .75 + .015, .665, .705, k, .003)
            # đèn bàn
            lx, ly = x1 - .30, y - .05
            p.lathe([(0, 0), (.075, 0), (.078, .004), (.078, .014), (.072, .018), (0, .018)], k, 24, (lx, ly, .738)); p.tube([(lx, ly, .75), (lx, ly, 1.12), (lx - .01, ly, 1.16), (lx - .05, ly, 1.18), (lx - .34, ly, 1.18)], .007, k, 8)
            p.box(lx - .36, lx - .10, ly - .016, ly + .016, 1.160, 1.176, k, .004); p.box(lx - .35, lx - .11, ly - .010, ly + .010, 1.1585, 1.1605, g['strip'], 0); s.area((lx - .23, ly, 1.155), (0, 0, -1), .24, .02, 1.6, WARM, 140)
        small = plant(g, 31, 22, .20, .034, .15, (.062, .05, .10), 'leaf2', 'pot', 1.5, 5, (.35, 1.35)).mesh('deskplant')
        for x, y, r in ((-2.95, 3.66, 0), (-4.55, 3.72, 90), (-2.5, 7.12, 40), (-4.1, 7.06, 140)): place(small, at(x, y, .738, r))
        BIG = plant(g, 41, 30, .46, .15, .9, (.20, .15, .46), 'leaf', 'pot', 1.0, 7, (.3, 1.4), .85).mesh('bigplant'); s.BIG = BIG
        for x, y, r, k2 in ((-3.35, 9.05, 0, 1), (2.95, .75, 60, .95), (-6.45, 8.9, 100, .9)): place(BIG, at(x, y, 0, r, k2))
        # tường logo
        M = Matrix.Translation((-.75, 9.5, 0)) @ FACE_S; q = g['black']
        s.sp(p, .62, q, .012, .036, M, 0, 2.12, .002); s.sb.write(p, 'STOREPUBLISH', .155, q, .010, .028, M, .20, 0, 1.52, b=.001); s.md.write(s.dec, 'APPS • WEBSITES • AI SOLUTIONS • PUBLISH', .050, q, 0, .004, M, .14, 0, 1.36, steps=2)
        # hai khung tranh nhỏ giữa logo và kệ
        for i, z in enumerate((1.96, 1.30)):
            p.box(.68, 1.16, 9.474, 9.5, z, z + .60, k, .003); p.box(.698, 1.142, 9.470, 9.4745, z + .018, z + .582, g['paper'], .0008)
            if i == 0: s.dec.cyl((.92, 9.4700, z + .355), (.92, 9.4694, z + .355), .095, g['potd'], 48, 0); bars = ((-.15, .15, -.13, -.122), (-.15, .15, -.16, -.157))
            else: bars = ((-.13, -.06, -.17, .03), (-.04, .03, -.17, .17), (.05, .12, -.17, -.06))
            for u0, u1, v0, v1 in bars: s.dec.box(.92 + u0, .92 + u1, 9.4694, 9.4700, z + .30 + v0, z + .30 + v1, g['bk2' if v1 > .1 else 'potd'], 0)
        # tivi và tủ thấp trên tường X=3.5
        p.box(3.455, 3.485, 1.35, 2.75, 1.25, 2.05, g['plastic'], .004); p.box(3.450, 3.456, 1.36, 2.74, 1.265, 2.04, g['screen'], .001)
        p.box(3.06, 3.48, 1.3, 2.9, .08, .62, g['wy'], .004); p.box(3.04, 3.48, 1.28, 2.92, .62, .65, g['wy'], .003); p.box(3.12, 3.46, 1.36, 2.84, 0, .08, k, .002)
        for i in range(4): a = 1.305 + i * .3985; p.box(3.045, 3.062, a, a + .392, .09, .612, g['wz'], .003); p.box(3.034, 3.046, a + (.36 if i % 2 == 0 else .02), a + (.372 if i % 2 == 0 else .032), .42, .56, k, .002)
        p.box(3.14, 3.30, 2.3, 2.52, .65, .70, g['plastic'], .006); place(small, at(3.24, 1.62, .65, 20, .95))
        w = []; p2 = shelf(g, 1.56, 3.44, 9.22, .38, 2.95, 6, 2, 3, w); s.warmbars += w; place(p2, name='shelfA'); place(p, name='work')

    # ---- phòng khách
    def lounge(s):
        g = s.g; p = Part(); n = g['navy']; k = g['black']
        p.box(4.25, 9.0, 6.15, 9.0, .0, .014, g['rug'], .005)
        # sofa: X 4.35..6.95
        x0, x1, y0, y1 = 4.78, 7.26, 8.78, 9.72
        p.box(x0 + .1, x1 - .1, y0 + .10, y1 - .05, .13, .27, n, .02); p.cushion(((x0 + x1) / 2, (y0 + y1) / 2, .25), (x1 - x0 - .06, y1 - y0 - .06, .20), n, .16, .02, 8, 2)
        for q in (0, 1):
            xc = x0 + .20 + (x1 - x0 - .40) * (.25 + .5 * q); w = (x1 - x0 - .40) / 2
            p.cushion((xc, y0 + .335, .405), (w - .008, .70, .175), n, .20, .10, 9, 3 + q); p.cushion((xc, y1 - .27, .655), (w - .012, .21, .44), n, .26, .16, 9, 6 + q, Matrix.Translation((0, y1 - .27, .655)) @ Matrix.Rotation(math.radians(-9), 4, 'X') @ Matrix.Translation((0, -(y1 - .27), -.655)))
        p.cushion(((x0 + x1) / 2, y1 - .07, .47), (x1 - x0 - .1, .17, .62), n, .2, .03, 9, 9)
        for q, xx in ((0, x0 + .10), (1, x1 - .10)): p.cushion((xx, (y0 + y1) / 2 + .01, .40), (.21, y1 - y0, .52), n, .2, .03, 9, 11 + q)
        for xx in (x0 + .14, x1 - .14):
            for yy in (y0 + .12, y1 - .12): p.cyl((xx, yy, 0), (xx, yy, .14), .018, k, 10)
        for xc, a, t, sd in ((x0 + .42, 24, -20, 20), (x1 - .42, -20, 16, 21)):
            M = Matrix.Translation((xc, y1 - .43, .69)) @ Matrix.Rotation(math.radians(t), 4, 'Z') @ Matrix.Rotation(math.radians(-16), 4, 'X') @ Matrix.Rotation(math.radians(a * .4), 4, 'Y'); p.cushion((0, 0, 0), (.44, .15, .42), g['pillow'], .42, .30, 9, sd, M, .010)
        # ghế bành
        a = Part(); gr = g['grey']; rings = []
        for t in np.linspace(-1, 1, 25):
            th = t * math.radians(128); c, sn = math.sin(th), -math.cos(th); h = .60 + .22 * (1 / (1 + math.exp((abs(t) - .58) * 14))) - .03 * abs(t) ** 3; e = .30 + .02 * (1 - abs(t)); R0 = .355; lean = .10 * (1 - abs(t)) ** .6; o = V(c, sn, 0)
            pr = [(-.035, e), (.035, e), (.048, e + .05), (.05 + lean * .5, (e + h) / 2), (.045 + lean, h - .035), (.022 + lean, h - .004), (-.012 + lean, h), (-.036 + lean, h - .03), (-.042 + lean * .5, (e + h) / 2), (-.042, e + .05)]
            rings.append([o * (R0 + q) * V(1, .98, 1) + V(0, .02, z) for q, z in pr][::-1])
        a.loft(rings, gr); a.cushion((0, .03, .30), (.64, .64, .12), gr, .3, .02, 8, 31); a.cushion((0, .065, .40), (.585, .62, .15), gr, .26, .14, 10, 32)
        for q in (-1, 1): a.cyl((q * .20, .24, .27), (q * .265, .31, 0), .021, g['wz'], 12, .002, .012); a.cyl((q * .19, -.20, .27), (q * .255, -.29, 0), .021, g['wz'], 12, .002, .012)
        AR = a.mesh('armchair'); place(AR, at(5.35, 6.72, .014, 18)); place(AR, at(8.05, 7.05, .014, 58))
        # bàn tròn
        t = Part(); t.lathe([(0, .385), (.455, .385), (.46, .39), (.46, .408), (.455, .413), (0, .413)], k, 56)
        for r in (0, 90):
            q = Matrix.Rotation(math.radians(r), 4, 'Z')
            for b in ((-.40, -.38, 0, .385), (.38, .40, 0, .385)): t.box(b[0], b[1], -.01, .01, b[2], b[3], k, .002, q)
            t.box(-.40, .40, -.01, .01, .0 + r * 0, .02, k, .002, q)
        place(t, at(6.55, 7.62, .014, 20), name='round'); p.box(6.72, 6.94, 7.40, 7.56, .427, .455, g['bk5'], .003); p.box(6.724, 6.936, 7.404, 7.556, .431, .451, g['paper'], .001)
        place(plant(g, 51, 26, .22, .04, .2, (.075, .06, .12), 'leaf2', 'potd', 1.35, 6, (.35, 1.35)), at(6.44, 7.72, .427), name='tableplant'); place(s.BIG, at(4.32, 9.42, 0, 200, 1.12))
        place(plant(g, 61, 14, .62, .19, 1.2, (.21, .16, .50), 'leaf2', 'pot', .7, 8, (.75, 1.45), .75), at(10.0, 4.55, 0, 40), name='fig')
        M = Matrix.Translation((5.85, 10.0, 0)) @ FACE_S; h = g['halo2']; m = g['white']
        s.sp(p, .66, m, .015, .040, M, 0, 2.05, .002); s.sp(p, .652, h, .040, .0405, M, 0, 2.05); s.sb.write(p, 'STOREPUBLISH', .165, m, .008, .026, M, .20, 0, 1.40); s.sb.write(p, 'STOREPUBLISH', .164, h, .026, .0264, M, .2055, 0, 1.4005); s.md.write(s.dec, 'APPS • WEBSITES • AI SOLUTIONS • PUBLISH', .054, h, 0, .004, M, .14, 0, 1.235, steps=2)
        # poster
        p.box(10.345, 10.38, 8.35, 9.15, 1.15, 2.25, k, .004); p.box(10.341, 10.346, 8.375, 9.125, 1.175, 2.225, g['poster'], .001); M = Matrix.Translation((10.341, 9.05, 0)) @ FACE_W
        for i, t2 in enumerate(('Build.', 'Automate.', 'Publish.')): s.sb.write(s.dec, t2, .062, g['white'], 0, .0008, M, .0, 0, 2.045 - i * .115, 'l', steps=3)
        for i, t2 in enumerate(('We build digital products,', 'implement AI solutions', 'and help you publish', 'your apps to the world.')): s.md.write(s.dec, t2, .027, g['white'], 0, .0006, M, .0, 0, 1.62 - i * .056, 'l', steps=2)
        w = []; q = shelf(g, 7.42, 10.18, 9.60, .40, 2.95, 6, 3, 7, w); s.warmbars += w; place(q, name='shelfB'); place(p, name='lounge')

    # ---- phòng họp
    def meeting(s):
        g = s.g; p = Part(); gl = Part(); k = g['black']
        X = 10.44
        for y in (4.03, 5.6 - .03, 6.8 + .03, 7.87): p.box(X - .05, X + .05, y - .03, y + .03, 0, 3.0, k, .003)
        for a, b in ((4.0, 5.57), (6.83, 7.9)):
            for z in (.04, 2.42, 2.96): p.box(X - .045, X + .045, a, b, z - .04, z + .04, k, .003)
            gl.box(X - .006, X + .006, a + .03, b - .03, .07, 2.93, g['glass'], 0)
        p.box(X - .045, X + .045, 5.57, 6.83, 2.38, 2.46, k, .003); p.box(X - .045, X + .045, 5.57, 6.83, 2.92, 3.0, k, .003); gl.box(X - .006, X + .006, 5.6, 6.8, 2.45, 2.93, g['glass'], 0); p.box(X - .07, X + .07, 3.98, 7.92, 2.99, 3.21, g['wall'], .003)
        # cánh cửa kính mở vào phòng họp, áp vách
        for z0, z1 in ((.012, .10), (2.29, 2.37)): p.box(10.56, 11.70, 6.86, 6.90, z0, z1, k, .003)
        for x in (10.58, 11.68): p.box(x - .035, x + .035, 6.86, 6.90, .012, 2.37, k, .003)
        gl.box(10.6, 11.66, 6.875, 6.885, .09, 2.30, g['glass'], 0); p.cyl((11.6, 6.82, .85), (11.6, 6.82, 1.45), .012, k, 10); p.cyl((11.6, 6.82, .95), (11.6, 6.87, .95), .007, k, 8); p.cyl((11.6, 6.82, 1.35), (11.6, 6.87, 1.35), .007, k, 8)
        # bàn họp
        p.box(12.2, 15.6, 5.45, 6.95, .715, .752, g['wx'], .004)
        for x in (12.75, 15.05): p.box(x - .30, x + .30, 5.95, 6.45, .02, .715, k, .005); p.box(x - .38, x + .38, 5.75, 6.65, 0, .02, k, .004)
        p.box(13.05, 14.75, 6.16, 6.24, .60, .70, k, .003); p.box(13.55, 13.95, 6.12, 6.28, .7515, .7545, g['plastic'], .001); p.box(13.565, 13.935, 6.135, 6.265, .7540, .7552, g['sat'], .001)
        for x in (12.68, 13.50, 14.32, 15.14):
            for q in (-1, 1): r = ((x * 7.3 + q) % 1 - .5) * 16; place(s.CH, at(x, 6.2 + q * (1.02 + (x * 3.1 % 1) * .05), 0, (0 if q < 0 else 180) + r))
        place(plant(g, 71, 30, .19, .026, .15, (.075, .06, .11), 'leaf2', 'potd', 1.3, 5, (.4, 1.4)), at(14.35, 6.2, .752), name='meetplant')
        place(s.BIG, at(16.45, 8.45, 0, 150, 1.12)); place(s.BIG, at(16.5, 4.0, 0, 20, .95))
        # tủ thấp
        for x in (12.9, 13.9): p.box(x, x + .8, 3.5, 3.525, 1.15, 2.2, k, .004); p.box(x + .02, x + .78, 3.525, 3.529, 1.17, 2.18, g['paper'], .001); p.box(x + .14, x + .66, 3.529, 3.531, 1.33, 2.02, g['bk2' if x < 13 else 'bk3'], .001)
        p.box(12.0, 15.2, 3.52, 3.94, .08, .70, g['wx'], .004); p.box(11.98, 15.22, 3.50, 3.96, .70, .73, g['wx'], .003); p.box(12.05, 15.15, 3.54, 3.88, 0, .08, k, .002)
        for i in range(6): a = 12.005 + i * .5325; p.box(a, a + .527, 3.938, 3.955, .09, .692, g['wz'], .003)
        for i in range(5): p.box(12.4 + i * .038, 12.4 + i * .038 + .034, 3.6, 3.80, .73, .73 + .22 + .02 * (i % 3), g['bk%d' % (i % 5)], .002)
        p.lathe([(0, 0), (.06, 0), (.085, .08), (.07, .19), (.035, .25), (.045, .28), (.038, .28), (0, .22)], g['ceram'], 24, (14.5, 3.72, .73))
        # tivi
        t = Part(); t.box(16.945, 16.985, 5.25, 7.15, 1.015, 2.085, g['plastic'], .005); place(t, kind='static', name='tvbody'); t = Part(); t.box(-.002, .002, -.940, .940, -.522, .522, g['tv'], 0); place(t, Matrix.Translation((16.943, 6.2, 1.555)), 'tv', 'tv')
        d = Part(); M = Matrix.Translation((16.940, 6.2, 1.55)) @ FACE_W; h = glow('tvtext', (.92, .95, 1), 1.25); s.sp(d, .30, h, 0, .0006, M, 0, .14); s.sb.write(d, 'STOREPUBLISH', .075, h, 0, .0006, M, .16, 0, -.155, steps=3); s.md.write(d, 'APPS • WEBSITES • AI SOLUTIONS • PUBLISH', .024, h, 0, .0006, M, .14, 0, -.235, steps=2); place(d, kind='decal', name='tvlogo')
        p.box(16.955, 16.99, 5.7, 6.7, .985, 1.0, g['plastic'], .003)
        # bảng trắng vẽ sơ đồ
        p.box(12.3, 15.5, 8.965, 8.985, .92, 2.38, g['board'], .002)
        for b in ((12.28, 15.52, 2.38, 2.405), (12.28, 15.52, .895, .92)): p.box(b[0], b[1], 8.955, 8.99, b[2], b[3], g['alu'], .003)
        for x in (12.28, 15.50): p.box(x, x + .022, 8.955, 8.99, .92, 2.38, g['alu'], .003)
        p.box(12.9, 14.9, 8.90, 8.965, .885, .897, g['alu'], .003)
        for i, c in enumerate(('ink', 'red', 'black')): p.cyl((13.3 + i * .2, 8.93, .905), (13.43 + i * .2, 8.93, .905), .008, g[c], 8)
        s.sketch(); place(p, name='meeting'); place(gl, kind='glass', name='partition')

    def sketch(s):
        """nét bút trên bảng: u từ trái qua phải khi đứng nhìn vào bảng"""
        g = s.g; d = Part(); R = random.Random(2); M = Matrix.Translation((12.3, 8.9645, 0)) @ FACE_S; ink = g['ink']

        def ln(pts, m=ink, w=.0035):
            q = [];
            for a, b in zip(pts[:-1], pts[1:]):
                n = max(2, int(math.dist(a, b) / .05))
                q += [(a[0] + (b[0] - a[0]) * i / n + R.uniform(-.0012, .0012), a[1] + (b[1] - a[1]) * i / n + R.uniform(-.0012, .0012)) for i in range(n)]
            q = np.array(q + [pts[-1]]); t = unit(np.gradient(q, axis=0)); nn = np.stack([-t[:, 1], t[:, 0]], 1) * w / 2
            d.sheet(np.stack([np.c_[q + nn, np.full(len(q), .0004)], np.c_[q - nn, np.full(len(q), .0004)]], 0), m, M)

        def rc(x, y, w, h): ln([(x, y), (x + w, y), (x + w, y + h), (x, y + h), (x, y)])

        def tx(t, x, y, h=.05, m=ink): s.hand.write(d, t, h, m, 0, .0004, M, .02, x, y, 'c', steps=3)

        def ar(a, b):
            ln([a, b]); v = unit(V(*b) - V(*a)); n = V(-v[1], v[0])
            for q in (-1, 1): ln([b, tuple(V(*b) - v * .035 + n * q * .02)])

        def page(x, y, w, h):
            rc(x, y, w, h); ln([(x, y + h - .05), (x + w, y + h - .05)])
            for i in range(3): ln([(x + .02 + i * .02, y + h - .025), (x + .028 + i * .02, y + h - .025)])
            rc(x + .03, y + h * .42, w * .36, h * .34); rc(x + w * .54, y + h * .42, w * .36, h * .34); ln([(x + .03, y + h * .30), (x + w - .04, y + h * .30)]); ln([(x + .03, y + h * .20), (x + w * .6, y + h * .20)]); rc(x + w * .3, y + .03, w * .4, .04)
        for c in s.logo:
            for l, _ in flat(c, .24, .62, 2.17, 5): ln([tuple(q) for q in l] + [tuple(l[0])], ink, .004)
        s.md.write(d, 'STOREPUBLISH', .036, ink, 0, .0004, M, .2, .62, 1.965, steps=2)
        page(.28, 1.46, .46, .42); tx('Home Page', .51, 1.375); page(1.04, 1.52, .36, .32); tx('Our Services', 1.22, 1.435); page(.36, 1.02, .40, .28); page(1.04, 1.02, .36, .32); tx('Contact', 1.22, .945)
        ar((.77, 1.68), (1.01, 1.68)); ar((.79, 1.16), (1.01, 1.16)); ar((1.22, 1.41), (1.22, 1.36)); ar((1.43, 1.68), (1.70, 1.68)); tx('User Flow', 1.86, 2.10, .06); ln([(1.75, 2.05), (1.98, 2.055)])
        for i, t in enumerate(('Plan', 'Design', 'Develop', 'Test', 'Launch')): y = 1.92 - i * .19; ln([(1.72, 1.68), (1.80, y + .02), (1.93, y + .02)]); ln([(1.965, y + .02), (1.98, y), (2.015, y + .05)], g['red'], .005); s.hand.write(d, t, .055, ink, 0, .0004, M, .02, 2.06, y, 'l', steps=3)
        place(d, kind='decal', name='sketch')

    # ---- đèn, máy lạnh
    def fixtures(s):
        g = s.g; p = Part()

        def bar(x0, x1, y, z, W, w=.045):
            p.box(x0, x1, y - w / 2, y + w / 2, z - .003, z + .02, g['strip'], .001); p.box(x0 - .008, x1 + .008, y - w / 2 - .008, y + w / 2 + .008, z - .001, z + .02, g['white'], .001); s.area(((x0 + x1) / 2, y, z - .02), (0, 0, -1), x1 - x0, w, W, WARM, 165)
        for y in (2.0, 5.4, 8.35): bar(-6.0, -3.2, y, 3.2, 62); bar(-1.6, 1.2, y, 3.2, 62)
        for x, y in ((2.4, 1.2), (2.4, 3.6), (2.6, 6.2), (-.2, 3.7), (-4.6, 3.7), (-2.4, .9), (-5.4, .9), (.2, .9), (-2.3, 7.0), (-5.4, 7.0), (.4, 7.1), (2.5, 8.2)): s.down(p, x, y, 3.2, 26)
        for x in (-2.35, -1.55, -.75, .05, .85): s.down(p, x, 9.02, 3.2, 13, .04, SOFT, 70)
        for x, y in ((5.0, 5.2), (7.0, 5.2), (9.2, 5.2), (5.0, 7.4), (7.2, 7.3), (9.3, 7.2), (8.0, 8.6), (9.9, 8.7)): s.down(p, x, y, 3.2, 30)
        # ray đèn rọi trước tường đen
        p.box(4.5, 7.2, 8.93, 8.965, 3.165, 3.2, g['black'], .003)
        for x in (4.95, 5.85, 6.75):
            a, b = V(x, 8.95, 3.07), V(x, 9.03, 2.945); p.cyl((x, 8.95, 3.165), (x, 8.95, 3.08), .008, g['black'], 8); p.cyl(a - (b - a) * .35, b, .036, g['black'], 18, .003); c = b + (b - a) * .012; e = unit(b - a)
            p.cyl(b - e * .002, c, .028, g['lamp'], 16, .0005); o = V(x, 9.99, 1.75) - c; s.spot(tuple(c + e * .01), tuple(o), 210, 66)
        for x, y in ((11.2, 4.4), (13.8, 4.0), (16.3, 4.6), (11.2, 8.0), (12.9, 8.5), (14.8, 8.5), (16.4, 7.8), (16.45, 6.2)): s.down(p, x, y, 2.92, 24)
        for q, d, a, b in (((13.8, 4.50, 3.06), (0, .75, .5), 4.3, .03), ((13.8, 7.90, 3.06), (0, -.75, .5), 4.3, .03), ((11.60, 6.2, 3.06), (.75, 0, .5), .03, 3.2), ((16.0, 6.2, 3.06), (-.75, 0, .5), .03, 3.2)):
            o = s.area(q, d, max(a, b), .03, 26 * max(a, b) / 4.3, SOFT, 170)
            if b > a: o.rotation_euler = Vector(d).to_track_quat('-Z', 'X').to_euler()
        for x, y, z in ((-2.4, 3.75, 3.2), (6.2, 6.4, 3.2), (13.8, 6.2, 3.22)):
            p.box(x - .47, x + .47, y - .47, y + .47, z - .028, z + .01, g['white'], .012); p.box(x - .29, x + .29, y - .29, y + .29, z - .031, z - .02, g['skirt'], .006)
            for i in range(15): u = -.26 + i * .037; p.box(x - .27, x + .27, y + u - .006, y + u + .006, z - .035, z - .030, g['steel' if i % 2 else 'white'], .001)
            for q in (-1, 1): p.box(x - .30, x + .30, y + q * .375 - .035, y + q * .375 + .035, z - .031, z - .02, g['potd'], .002); p.box(x + q * .375 - .035, x + q * .375 + .035, y - .30, y + .30, z - .031, z - .02, g['potd'], .002)
        for x, y in ((-.4, 5.0), (5.6, 8.0), (-4.4, 5.9)): p.lathe([(0, -.03), (.045, -.03), (.05, -.022), (.052, 0)], g['white'], 18, (x, y, 3.2))
        # ánh ấm trong nhà hắt qua kính ra thềm và bậc, nơi trang đặt chữ 3D
        s.area((-.9, -.10, 2.42), (0, -1, -.72), 6.4, .10, 240, WARM, 125)
        # hắt nhẹ lên trần, thay cho ánh dội mà ít lần nảy tia chưa đủ
        for x, y, a, b, W in ((-2.2, 4.8, 8, 8, 70), (7.2, 7.0, 5.6, 5, 34)): s.area((x, y, 2.2), (0, 0, 1), a, b, W, SOFT, 170)
        for x, y, z, w in s.warmbars: s.area((x, y, z), (0, -.25, -1), w, .015, 5.5 * w, AMBER, 160)
        place(p, name='fixtures')

    def sky(s):
        w = bpy.data.worlds.new('sky'); bpy.context.scene.world = w; w.use_nodes = True; t = w.node_tree; m = Mat.__new__(Mat); m.t = t; bg = t.nodes['Background']
        z = m('SeparateXYZ', Vector=m('TexCoord').outputs['Generated']).outputs[2]
        c = m.ramp(m('MapRange', Value=z, _1=-.1, _2=1.0).outputs[0], (0, (.05, .06, .09)), (.09, (.30, .33, .42)), (.16, (.20, .30, .50)), (.38, (.085, .175, .40)), (1, (.030, .075, .22)))
        cl = m.noise(2.6, m('Mapping', Vector=m('TexCoord').outputs['Generated'], Scale=(1, 1, 3.2)).outputs[0], 5, .6); c = m.mix(m('MapRange', Value=cl, _1=.5, _2=.75, _4=.35).outputs[0], c, (.24, .28, .38)); m.put(bg.inputs[0], c); bg.inputs[1].default_value = 4.0
        # bầu trời máy quay thấy (kể cả nhìn qua kính) tối riêng theo giờ chạng vạng; ánh trời chiếu vào cảnh và phản chiếu giữ nguyên
        c2 = m.ramp(m('MapRange', Value=z, _1=0, _2=.8).outputs[0], (0, (.085, .118, .195)), (.10, (.060, .095, .185)), (.30, (.030, .060, .145)), (.6, (.014, .034, .095)), (1, (.008, .020, .060)))
        c2 = m.mix(m('MapRange', Value=cl, _1=.45, _2=.75, _4=.30).outputs[0], c2, (.075, .095, .15))
        m.put(t.nodes['World Output'].inputs[0], m('MixShader', _0=m('LightPath').outputs['Is Camera Ray'], _1=bg.outputs[0], _2=m('Background', Color=c2, Strength=1.0)))


# ================================================================ máy quay, dựng hình
def camera(eye, look, fov):
    cd = bpy.data.cameras.new('cam'); cd.sensor_fit = 'HORIZONTAL'; cd.sensor_width = 36; cd.angle = math.radians(fov); cd.clip_start, cd.clip_end = .02, 200
    o = bpy.data.objects.new('cam', cd); bpy.context.scene.collection.objects.link(o); o.matrix_world = Matrix.Translation(eye) @ (Vector(look) - Vector(eye)).to_track_quat('-Z', 'Y').to_matrix().to_4x4(); return o


def setup(samples, threads=0):
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; c = sc.cycles; c.device = 'CPU'; c.samples = samples; c.use_adaptive_sampling = True; c.adaptive_threshold = .015; c.seed = 11
    c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.denoising_input_passes = 'RGB_ALBEDO_NORMAL'; c.denoising_prefilter = 'ACCURATE'
    c.max_bounces, c.diffuse_bounces, c.glossy_bounces, c.transmission_bounces, c.transparent_max_bounces = 7, 4, 3, 4, 16; c.sample_clamp_indirect = 4; c.caustics_reflective = c.caustics_refractive = False; c.blur_glossy = .5; c.use_light_tree = True
    v = sc.view_settings; v.view_transform = 'AgX'; v.look = 'AgX - Medium High Contrast'; v.exposure = EXPOSURE; r = sc.render; r.use_persistent_data = True; r.film_transparent = False
    if threads: r.threads_mode, r.threads = 'FIXED', threads
    return sc


def pose(p):
    """mắt và điểm nhìn tại tiến độ p: nội suy bậc 3 đơn điệu (PCHIP) qua các mốc PATH"""
    x = np.array([q[0] for q in PATH]); Y = np.array([[*q[1], *q[2]] for q in PATH], float); h = np.diff(x)[:, None]; d = np.diff(Y, axis=0) / h
    a, b = d[:-1], d[1:]; w1, w2 = 2 * h[1:] + h[:-1], h[1:] + 2 * h[:-1]
    with np.errstate(all='ignore'): m = np.where(a * b > 0, (w1 + w2) / (w1 / a + w2 / b), 0)
    m = np.vstack([d[:1], np.nan_to_num(m), d[-1:]]); p = min(max(p, x[0]), x[-1]); i = min(int(np.searchsorted(x, p, 'right')) - 1, len(x) - 2); H = h[i][0]; t = (p - x[i]) / H
    r = (2 * t ** 3 - 3 * t * t + 1) * Y[i] + (t ** 3 - 2 * t * t + t) * H * m[i] + (3 * t * t - 2 * t ** 3) * Y[i + 1] + (t ** 3 - t * t) * H * m[i + 1]
    return tuple(r[:3]), tuple(r[3:])


def shots(name):
    """danh sách (mắt, điểm nhìn, góc ngang, rộng, cao) của một bộ hình"""
    if name == 'fill':
        f = HERE + '/fill.json'; return [(q['eye'], q['look'], q['fov'], 1280, 800) for q in json.load(open(f))] if os.path.exists(f) else []
    if name == 'o': return [(e, l, 50, 1440, 1800) for e, l in OPEN]
    name = name.removeprefix('door-')
    if name[0] == 'p': W, H, v = SETS[name[1]]; return [(*pose(float(t)), v, W, H) for t in name[3:].split('+')]          # vd pd:.24+.43 là góc bất kỳ, dùng cho check.py
    W, H, v = SETS[name]; return [(q[1], q[2], v, W, H) for q in PATH]


def nums(t):
    o = []
    for q in t.split(','): a, _, b = q.partition('-'); o += range(int(a), int(b or a) + 1)
    return o


def main():
    a = argparse.ArgumentParser(); a.add_argument('--views', default='0-16'); a.add_argument('--set', default='d'); a.add_argument('--scale', type=float, default=1); a.add_argument('--samples', type=int, default=64); a.add_argument('--out', default=HERE + '/out/views'); a.add_argument('--threads', type=int, default=0); a.add_argument('--ext', default='webp'); a = a.parse_args(sys.argv[1:])
    t = time.time(); bpy.ops.wm.read_factory_settings(use_empty=True); Office(); sc = setup(a.samples, a.threads); drawn = {}
    for o in bpy.data.objects:
        if o.type == 'MESH': me = o.data; me.calc_loop_triangles(); drawn[o['kind']] = drawn.get(o['kind'], 0) + len(me.loop_triangles)
        dr = o.get('kind', '').startswith('door')
        if a.set.startswith('door-'):
            o.is_holdout = not dr
            if o.get('kind') == 'glass': o.visible_camera = False                            # kính khác không để lại vệt trong hình cửa
        elif dr: o.hide_render = True
    if os.environ.get('TRIS'): sys.exit(print(sorted(((sum(1 for o in bpy.data.objects if o.data == m) * len(m.loop_triangles), m.name) for m in bpy.data.meshes), reverse=True)[:22]))
    print('dựng xong %.1fs' % (time.time() - t), drawn, sum(drawn.values()), flush=True); os.makedirs(a.out, exist_ok=True); L = shots(a.set)
    solo = a.set.startswith('door-'); sc.render.film_transparent = solo; tone = 'RGBA' if solo else 'RGB'
    for i in nums(a.views):
        if i >= len(L): break
        eye, look, fov, W, H = L[i]; t = time.time(); sc.camera = camera(eye, look, fov); r = sc.render; r.resolution_x, r.resolution_y = round(W * a.scale), round(H * a.scale); f = '%s/%s-%02d' % (a.out, 'p' if ':' in a.set else a.set, i); r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = tone; r.filepath = f + '.r.png'; bpy.ops.render.render(write_still=True)
        from PIL import Image
        im = Image.open(f + '.r.png').convert(tone); im.save(f + '.tmp.' + a.ext, quality=90, method=6); os.replace(f + '.tmp.' + a.ext, f + '.' + a.ext); os.remove(f + '.r.png'); print('%s %.1fs' % (f, time.time() - t), flush=True)


if __name__ == '__main__':
    main()
