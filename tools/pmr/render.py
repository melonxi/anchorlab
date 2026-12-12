"""Z-Anatomy 2023 mesh poses in world millimetres. Run from the build directory."""

import ctypes as C
import math
import pickle
import re
import sys

import numpy as np
import trimesh
from PIL import Image
from scipy.sparse import csr_matrix

data = pickle.load(open("data", "rb"))
raster = C.CDLL("./raster.so").render
raster.argtypes = [C.c_int] * 4 + [C.c_void_p] * 4 + [C.c_float] * 2 + [C.c_void_p]
raster.restype = None

# Camera: focus point, viewing direction toward camera, vertical extent, roll, surface opacity, muscles.
# The upper, occipital portion of trapezius is labelled 'Ascending' in this mesh release.
scenes = {
    "fists": (
        (-267, -42, 854),
        (-0.62, -1, -0.22),
        255,
        -74,
        0.74,
        "flexor digitorum profundus|flexor digitorum superficialis",
    ),
    "biceps": (
        (-210, -149, 1156),
        (-1, -0.56, 0),
        699,
        3,
        0.23,
        "head of biceps brachii",
    ),
    "triceps": (
        (-205, -211, 1194),
        (-1, 0.35, 0),
        692,
        9,
        0.24,
        "head of triceps brachii",
    ),
    "forehead": ((0, -65, 1655), (0, -1, 0), 112, 0, 0.98, "frontalis muscle"),
    "eyes": ((0, -69, 1589), (0, -1, 0), 85, 0, 0.99, "orbicularis oculi"),
    "jaw": (
        (-5, -57, 1488),
        (-0.86, -0.7, -0.34),
        142,
        0,
        0.88,
        "anterior belly of digastric|geniohyoid",
    ),
    "neck": ((0, 0, 1446), (-1, -0.46, 0), 235, 0, 0.69, "longus colli|longus capitis"),
    "shoulders": (
        (0, 32, 1390),
        (0.06, 1, 0.14),
        379,
        0,
        0.24,
        "ascending part of trapezius|levator scapulae",
    ),
    "shoulder_blades": (
        (0, 70, 1330),
        (0.1, 1, 0.05),
        351,
        0,
        0.16,
        "transverse part of trapezius|rhomboid",
    ),
    "chest": (
        (0, -12, 1215),
        (-0.6, -1, 0.06),
        360,
        0,
        0.14,
        "external intercostal muscles|^diaphragm$",
    ),
    "stomach": (
        (0, -20, 1075),
        (-0.98, -1, 0.08),
        422,
        0,
        0.2,
        "transversus abdominis",
    ),
    "lower_back": (
        (0, 40, 1077),
        (-0.82, 1, 0.08),
        440,
        0,
        0.27,
        "iliocostalis lumborum|longissimus thoracis",
    ),
    "buttocks": (
        (0, 61, 823),
        (-0.45, 1, 0.04),
        385,
        0,
        0.24,
        "gluteus maximus muscle",
    ),
    "thighs": (
        (-88, 0, 573),
        (-0.94, -0.68, 0.12),
        492,
        -82,
        0.26,
        "rectus femoris|vastus (medialis|lateralis|intermedius)",
    ),
    "calves": (
        (-80, 0, 198),
        (-1, -0.45, 0),
        372,
        -58,
        0.38,
        "tibialis anterior muscle",
    ),
    "feet": (
        (-95, -27, 34),
        (-0.57, -0.21, -1),
        186,
        0,
        0.55,
        "flexor digitorum brevis|flexor hallucis brevis",
    ),
}


def smooth(x, a, b):
    x = np.clip((x - a) / (b - a), 0, 1)
    return x * x * (3 - 2 * x)


def rot(p, pivot, degrees, axis=0):
    a, b = (axis + 1) % 3, (axis + 2) % 3
    rad = np.deg2rad(degrees)
    u, v = p[:, a] - pivot[a], p[:, b] - pivot[b]
    p[:, a] = pivot[a] + u * np.cos(rad) - v * np.sin(rad)
    p[:, b] = pivot[b] + v * np.cos(rad) + u * np.sin(rad)


def unit(v):
    return v / np.linalg.norm(v)


def camera(view, roll):
    n = unit(np.array(view))
    x = unit(np.cross([0, 0, 1], n))
    y = np.cross(n, x)
    a = math.radians(roll)
    return np.array(
        [x * math.cos(a) + y * math.sin(a), x * math.sin(a) - y * math.cos(a), n]
    ).T.astype("f")


def build(key):
    focus, view, h, roll, skin, target = scenes[key]
    pts = []
    faces = []
    materials = []
    offset = 0
    for name, (p, f, col) in data.items():
        n = name.lower()
        if not col.startswith(("1:", "4:", "9:")) or len(f) < 3:
            continue
        if re.search(
            r"bursa|fascia|sheath|retinaculum|\.g$|pubic hairs|anal region|urogenital|perine|pelvic diaphragm|sphincter|penis|testis|bulbospong|ischiocavern",
            n,
        ):
            continue
        if key in ("fists", "biceps", "triceps"):
            if "Right upper limb" not in col or re.search("clavicle|scapula.r", n):
                continue
        elif key in ("calves", "feet", "thighs"):
            if "Right lower limb" not in col or re.search(
                "hip bone|gluteal|gluteus|pelvis", n
            ):
                continue
        elif "upper limb" in col and key not in (
            "shoulders",
            "shoulder_blades",
            "neck",
        ):
            continue
        if key in ("chest", "stomach", "lower_back") and "lower limb" in col:
            continue
        if key in ("chest", "stomach", "lower_back") and col.startswith("9:"):
            continue
        if key == "neck" and n.endswith(".l") and "longus" in n:
            continue
        if key == "chest" and re.search("pectoralis|serratus anterior|latissimus", n):
            continue
        if key == "shoulder_blades" and re.search("descending part of trapezius", n):
            continue
        if key == "stomach" and "oblique muscle.r" in n:
            continue
        if key == "lower_back" and "latissimus" in n:
            continue
        kind = 1 if col.startswith("1:") else 2 if col.startswith("4:") else 4
        if re.search(target, n):
            kind = 3
        if n.startswith(("hairs", "eyelashes")):
            kind = 5
        if n.startswith("eyebrow."):
            kind = 5
        if n.startswith("eyelashes"):
            continue
        if key == "chest" and n == "diaphragm":
            kind = 10
        if key in ("forehead", "eyes", "jaw") and kind < 3:
            continue
        if key in ("fists", "feet") and kind < 3:
            continue
        zlo, zhi = focus[2] - h * 0.92, focus[2] + h * 0.92
        if p[:, 2].min() > zhi or p[:, 2].max() < zlo:
            continue
        if kind == 4 and "region" not in n and len(f) < 6:
            continue
        faces.append(f + offset)
        pts.append(p)
        materials.append(np.full(len(p), kind, np.int32))
        offset += len(p)
    # Complete the atlas's open orbit and oral seam with curved lid/lip surfaces.
    if key in ("eyes", "forehead", "jaw", "neck"):
        eyes = key in ("eyes", "forehead")
        for sign in [-1, 1] if eyes else [1]:
            width, height = (18, 12) if eyes else (26, 12)
            u, v = np.mgrid[-width:width:161j, -height:height:101j]
            if eyes:
                xyz = [
                    sign * (31 + u),
                    -86
                    + 0.47 * u
                    + 0.023 * u * u
                    + 0.055 * v * v
                    + 16 * ((u / 18) ** 6 + (v / 12) ** 6),
                    1591 + v,
                ]
            else:
                xyz = [
                    u,
                    -102
                    + 0.032 * u * u
                    + 0.059 * v * v
                    + 9 * ((u / 26) ** 6 + (v / 12) ** 6),
                    1530 + v,
                ]
            a = np.stack(xyz, -1).reshape(-1, 3)
            ids = np.arange(len(a)).reshape(u.shape)[:-1, :-1].flatten()
            b = (ids[:, None] + [0, 1, 101, 1, 102, 101]).reshape(-1, 3)
            faces.append(b + offset)
            pts.append(a)
            materials.append(np.full(len(a), 11, np.int32))
            offset += len(a)
    if key in ("biceps", "triceps"):
        for center, axes in [
            ((0, 9, 1140), (161, 129, 361)),
            ((0, 21, 1380), (72, 66, 188)),
            ((-109, 29, 1352), (94, 95, 87)),
            ((0, 6, 960), (140, 108, 312)),
        ]:
            ball = trimesh.creation.icosphere(subdivisions=4)
            a = ball.vertices * axes + center
            faces.append(ball.faces + offset)
            pts.append(a)
            materials.append(np.full(len(a), 9, np.int32))
            offset += len(a)
    p = np.concatenate(pts)
    f = np.concatenate(faces)
    mat = np.concatenate(materials)
    # Weld regional skin boundaries before smoothing the low-poly outer shell.
    groups = []
    faces = []
    materials = []
    offset = 0
    for m in np.unique(mat):
        ids = np.flatnonzero(mat == m)
        sub = f[mat[f[:, 0]] == m]
        a = p[ids]
        b = np.searchsorted(ids, sub)
        if m == 4:
            a[abs(a[:, 0]) < 1.8, 0] = 0
            _, ix, ix2 = np.unique(
                a.round(2), axis=0, return_index=True, return_inverse=True
            )
            a = a[ix]
            b = ix2[b]
            b = b[(b[:, 0] != b[:, 1]) & (b[:, 1] != b[:, 2]) & (b[:, 0] != b[:, 2])]
            for _ in range(2):
                a, b = trimesh.remesh.subdivide(a, b)
                w = csr_matrix(
                    (np.ones(b.size), (b.flatten(), np.roll(b, 1, axis=1).flatten())),
                    shape=(len(a), len(a)),
                )
                w = w + w.T
                counts = np.maximum(1, w.sum(axis=1).A)
                a = 0.55 * a + 0.45 * (w @ a) / counts
        groups.append(a)
        faces.append(b + offset)
        materials.append(np.full(len(a), m, np.int32))
        offset += len(a)
    p = np.concatenate(groups).astype("f")
    f = np.concatenate(faces).astype("i")
    mat = np.concatenate(materials)
    x, y, z = p.T
    u = x * 0.91 + y * 0.41
    if key in ("shoulders", "shoulder_blades", "stomach"):
        u = z + 0.25 * y
    if key in ("chest", "buttocks"):
        u = z + 0.42 * abs(x)
    if key in ("feet", "jaw"):
        u = x + 0.22 * z
    if key == "eyes":
        u = np.hypot((abs(x) - 31) * 0.68, z - 1591)
    if key == "biceps" or key == "triceps":
        u = x * 0.74 + y * 0.67 - (z - 1100) * 0.18
    uv = (u * 2.4 + 0.6 * np.sin(0.1 * z + 0.08 * x)).astype("f")
    if key in ("eyes", "forehead", "jaw", "neck"):
        uv[mat == 11] = 0
    return p, f, mat, uv


def pose(key, base, mat, t):
    p = base.copy()
    x, y, z = base.T
    X, Y, Z = p.T
    a = abs(x)
    hit = mat == 3
    if key in ("biceps", "triceps"):
        flex = key == "biceps"
        elbow = (0, 31, 1101)
        # Elbow hinge and graded musculotendinous transition near the joint.
        e = smooth(z, 1141, 1062)
        rot(p, elbow, -(28 + 88 * t if flex else 62 - 54 * t) * e)
        rot(p, (0, 30, 1380), -(18 if flex else 46))
        if flex:
            w = smooth(z, 1075, 1202) * smooth(z, 1370, 1245) * t
            Y -= w * (hit * 14 + smooth(y, 28, -24) * 10)
            X -= w * hit * 4
        else:
            w = smooth(z, 1090, 1200) * smooth(z, 1380, 1240) * t
            Z += w * (hit * 10 + smooth(y, 45, 88) * 8)
        p[mat == 9] = base[mat == 9]
    if key == "fists":
        # Nearest digit axis, from the phalanges of this right hand.
        joints = [
            (-305, -47, 813, -60, 788),
            (-299, -43, 773, -57, 733),
            (-272, -42, 775, -60, 733),
            (-252, -41, 776, -57, 738),
            (-237, -40, 784, -56, 752),
        ]
        digit = np.argmin(
            np.stack(
                [
                    abs(x - c[0] - (z - c[2]) * 0.23)
                    + np.maximum(z - c[2] - 12, 0) * 0.4
                    for c in joints
                ]
            ),
            axis=0,
        )
        for i, (cx, cy, cz, py, pz) in enumerate(joints):
            ids = (digit == i) & (z < cz + 12)
            q = p[ids].copy()
            if not i:
                rot(q, (cx, cy, cz), -30 * t * smooth(z[ids], cz + 12, cz - 10))
                rot(q, (cx, cy, cz), -48 * t * smooth(z[ids], cz + 12, cz - 16), 1)
            else:
                for zz, yy, angle in [
                    (pz - 19, py - 15, 39),
                    (pz, py, 63),
                    (cz, cy, 51),
                ]:
                    rot(q, (cx, yy, zz), -angle * t * smooth(z[ids], zz + 9, zz - 5))
            p[ids] = q
    if key in ("forehead", "eyes"):
        if key == "forehead":
            Z += 7 * t * np.exp(-(((z - 1615) / 24) ** 2)) * smooth(y, -35, -70)
        else:
            w = t * smooth(y, -46, -67) * smooth(a, 7, 20) * smooth(a, 56, 41)
            Z -= (z - 1589) * (mat != 11) * w * 0.44 * np.exp(-(((z - 1591) / 17) ** 2))
    if key == "jaw":
        rot(p, (0, -6, 1574), 7 * t * smooth(z, 1540, 1525) * smooth(y, 34, -35))
    if key == "neck":
        w = smooth(z, 1400, 1540)
        rot(p, (0, 14, 1549), 5 * t * w)
        Y += t * 10 * w
    if key == "shoulders":
        w = smooth(a, 24, 150) * smooth(z, 1542, 1410)
        Z += 47 * t * w
        X -= np.sign(x) * w * t * 8
    if key == "shoulder_blades":
        w = smooth(a, 7, 98) * smooth(z, 1530, 1420) * smooth(z, 1090, 1240)
        X -= np.sign(x) * w * t * 21
        Y += w * t * 15
    if key == "chest":
        w = smooth(z, 970, 1140) * smooth(z, 1470, 1300)
        X += x * 0.067 * w * t
        Y -= smooth(y, 54, -108) * w * t * 17
        Z += t * w * (9 - 25 * (mat == 10) * smooth(a, 127, 86))
    if key == "stomach":
        w = np.exp(-(((z - 1025) / 121) ** 2))
        Y += 21 * t * w * smooth(y, 5, -100)
        X -= x * 0.047 * t * w
    if key == "lower_back":
        w = smooth(z, 865, 1070)
        rot(p, (0, 0, 1000), -6 * t * w)
        Y -= t * 11 * np.exp(-(((z - 1030) / 100) ** 2))
    if key == "buttocks":
        w = smooth(y, 0, 68) * np.exp(-(((z - 814) / 91) ** 2))
        X -= x * 0.078 * w * t
        Y += 11 * t * w * smooth(a, 0, 52)
    if key == "thighs":
        rot(p, (0, 36, 439), 38 * (1 - t) * smooth(z, 475, 410))
        w = np.exp(-(((z - 629) / 125) ** 2)) * t
        Y -= w * smooth(y, 21, -42) * 11
        X += (x + 87) * w * 0.086
    if key == "calves":
        rot(p, (0, 34, 77), (9 - 23 * t) * smooth(z, 117, 54))
        Y -= t * hit * 5 * np.exp(-(((z - 295) / 66) ** 2))
    if key == "feet":
        # Toe flexion around oblique MTP line and interphalangeal joints.
        line = -89 + 0.45 * (a - 80)
        for delta, angle in [(30, 24), (0, 30)]:
            rot(p, (0, 0, 16), t * angle * smooth(y - line, -delta + 7, -delta - 8))
            # move the hinge from the origin to the individual joint line
            ang = np.deg2rad(t * angle * smooth(y - line, -delta + 7, -delta - 8))
            Y += (line - delta) * (1 - np.cos(ang))
            Z -= (line - delta) * np.sin(ang)
    return p


def frame(key, model, t, w=640, h=448, ss=1):
    base, f, mat, uv = model
    center, view, height, roll, skin, _ = scenes[key]
    p = pose(key, base, mat, t)
    if key in ("eyes", "forehead", "jaw", "neck"):
        uv = uv.copy()
        x, y, z = p.T
        dx = abs(x) - 31
        dz = z - 1591
        lid = np.clip(1 - (dx / 14) ** 2, 0, 1)
        if key in ("eyes", "forehead"):
            close = t if key == "eyes" else 0.22
            upper = (5 - 8 * close) * lid + 0.07 * dx
            lower = (-4 + close) * lid + 0.07 * dx
            eye = (mat == 11) & (lid > 0) & (y < -47)
            iris = np.hypot(dx, dz)
            white = eye & (dz < upper) & (dz > lower)
            uv[white] = 1
            uv[white & (iris < 5.6)] = 2
            uv[white & (iris < 2.6)] = 3
            uv[white & (((x - np.sign(x) * 31 + 2) ** 2 + (dz - 2) ** 2) < 1.2)] = 4
            uv[eye & (abs(dz - upper) < 0.88)] = 3
        else:
            lip = (mat == 11) & (abs(x) < 25) & (y < -78)
            opening = t if key == "jaw" else 0
            line = 1530 - 5 * opening + 0.007 * x**2
            uv[lip & (abs(z - line) < (5 + 4 * opening) * (1 - (x / 25) ** 2))] = 5
            uv[lip & (abs(z - line) < (1 + 4 * opening) * (1 - (x / 25) ** 2))] = 3
    p = (p - np.array(center, "f")) @ camera(view, roll)
    p *= ss * h / height
    p += np.array([ss * w / 2, ss * h / 2, 0], "f")
    out = np.zeros((h * ss, w * ss, 4), "uint8")
    raster(
        w * ss,
        h * ss,
        len(p),
        len(f),
        p.ctypes.data,
        f.ctypes.data,
        mat.ctypes.data,
        uv.ctypes.data,
        t,
        skin,
        out.ctypes.data,
    )
    # Blend the narrow mirrored skin seam in the two straight-on portraits.
    if key in ("forehead", "eyes"):
        mid = w * ss // 2
        edge = round(h * ss * 1.25 / height)
        band = out[:, mid - edge : mid + edge + 1]
        row = np.arange(ss * h) < ss * h * (0.5 + (center[2] - 1554) / height)
        if key == "forehead":
            row &= np.arange(ss * h) > ss * h * 0.84
        band[row] = np.linspace(
            band[row, 0].astype(float),
            band[row, -1].astype(float),
            2 * edge + 1,
            axis=1,
        )
    im = Image.fromarray(out)
    return im.resize((w, h), Image.Resampling.LANCZOS) if ss > 1 else im


if __name__ == "__main__":
    for key in sys.argv[1:] or scenes:
        obj = build(key)
        print(key, len(obj[0]), sum(obj[2] == 3), flush=True)
        for i in (0, 1):
            frame(key, obj, i).save(f"{key}{i}.png")
