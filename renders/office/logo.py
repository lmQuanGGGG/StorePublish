"""Logo SP: nét lấy từ renders/hero/scene.py."""
import math, re
import numpy as np

def svg_cubics(d):
    """list of contours, each a list of cubic segments (p0, c0, c1, p1)"""
    tok = re.findall(r"[MLHVQCAZ]|-?\d*\.?\d+", d)
    i, cur, start, segs, out, cmd = 0, np.zeros(2), np.zeros(2), [], [], ""

    def num():
        nonlocal i
        i += 1
        return float(tok[i - 1])

    def line(p):
        if np.linalg.norm(p - cur) > 1e-6:
            segs.append((cur, cur + (p - cur) / 3, cur + (p - cur) * 2 / 3, p))

    while i < len(tok):
        if tok[i].isalpha():
            cmd = tok[i]
            i += 1
        if cmd == "M":
            cur = start = np.array([num(), num()])
            cmd = "L"
        elif cmd in "LHV":
            p = np.array([num(), num()]) if cmd == "L" else np.array([num(), cur[1]]) if cmd == "H" else np.array([cur[0], num()])
            line(p)
            cur = p
        elif cmd == "C":
            a, b, p = (np.array([num(), num()]) for _ in range(3))
            segs.append((cur, a, b, p))
            cur = p
        elif cmd == "Q":
            c, p = (np.array([num(), num()]) for _ in range(2))
            segs.append((cur, cur + (c - cur) * 2 / 3, p + (c - p) * 2 / 3, p))
            cur = p
        elif cmd == "A":
            r, _, _, large, swp = num(), num(), num(), num(), num()
            p = np.array([num(), num()])
            half = (p - cur) / 2
            h = np.linalg.norm(half)
            r = max(r, h)
            side = 1 if (large != swp) else -1
            c = (cur + p) / 2 + side * math.sqrt(max(r * r - h * h, 0)) * np.array([-half[1], half[0]]) / h
            a0, a1 = math.atan2(*(cur - c)[::-1]), math.atan2(*(p - c)[::-1])
            if swp and a1 < a0:
                a1 += 2 * math.pi
            if not swp and a1 > a0:
                a1 -= 2 * math.pi
            n = max(1, math.ceil(abs(a1 - a0) / (math.pi / 2) - 1e-6))
            st = (a1 - a0) / n
            k = 4 / 3 * math.tan(st / 4)
            q = cur
            for s in range(n):
                u, w = a0 + st * s, a0 + st * (s + 1)
                e = c + r * np.array([math.cos(w), math.sin(w)])
                segs.append((q, q + k * r * np.array([-math.sin(u), math.cos(u)]), e - k * r * np.array([-math.sin(w), math.cos(w)]), e))
                q = e
            cur = p
        elif cmd == "Z":
            line(start)
            out.append(segs)
            segs, cur, cmd = [], start, ""
    return out + ([segs] if segs else [])          # a last open line counts too


def carve(shape, seam, gap):
    """an SVG shape with a groove of width `gap` taken out of it along the edge `seam`"""
    import pathops

    def path(d):
        o, segs = pathops.Path(), svg_cubics(d)
        pen = o.getPen()
        for ct in segs:
            pen.moveTo(tuple(map(float, ct[0][0])))
            for q in ct:
                pen.curveTo(*(tuple(map(float, c)) for c in q[1:]))
            pen.closePath() if d.rstrip().endswith("Z") else pen.endPath()
        return o
    cut = path(seam)
    cut.stroke(gap * 2, pathops.LineCap.ROUND_CAP, pathops.LineJoin.ROUND_JOIN, 4)
    left = pathops.op(path(shape), cut, pathops.PathOp.DIFFERENCE)
    from fontTools.pens.svgPathPen import SVGPathPen
    pen = SVGPathPen(None, ntos=lambda v: f"{v:.3f}")
    left.draw(pen)
    return svg_cubics(re.sub(r"(?<=\d)-", " -", pen.getCommands()))


A = ("M434,149 L270,149 A76,76 0 0 0 270,301 L338,301 Q362,301 360,325 L355,352 Q372,330 411,330 L411,318 Q411,249 340,249 L270,249 "
     "A25,25 0 0 1 270,199 L388,199 Q398,199 404,191 Z")
B = ("M386,221 L455,221 A80,80 0 0 1 455,381 L400,381 L388,415 L327,454 L355,352 Q372,330 411,330 L452,330 A29.5,29.5 0 0 0 452,271 L398,271 Q380,254 362,250 Z")


def contours():
    """hai mảnh của logo, khe hở ở chỗ giao nhau; trục y đã lật lên, tâm ở gốc, cao 1"""
    out = []
    for d, seam in ((A, "M355,352 Q372,330 411,330"), (B, "M411,318 Q411,249 340,249")):
        out.append([[tuple(np.array([(q[0] - 364.5) / 305, (301.5 - q[1]) / 305]) for q in s) for s in c] for c in carve(d, seam, 5)])
    return out
