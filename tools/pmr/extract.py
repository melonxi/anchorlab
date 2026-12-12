import pickle

import bpy
import numpy as np

bpy.ops.wm.open_mainfile(
    filepath=__import__("os").path.abspath("Z-Anatomy/Startup.blend"), use_scripts=False
)
out = {}
with open("bounds", "w") as f:
    for o in bpy.data.objects:
        if o.type != "MESH" or len(o.data.vertices) < 8:
            continue
        col = ",".join(c.name for c in o.users_collection)
        if col.startswith(("2:", "7:", "5:", "6:")) and not "eye" in o.name.lower():
            continue
        m = o.data
        if "SUBSURF" in [mod.type for mod in o.modifiers]:
            m = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
        if not len(m.polygons):
            continue
        xyz = np.empty(len(m.vertices) * 3, np.float32)
        m.vertices.foreach_get("co", xyz)
        mat = np.array(o.matrix_world)
        xyz = (xyz.reshape(-1, 3) @ mat[:3, :3].T + mat[:3, 3]) * 1000
        tri = np.empty(len(m.loop_triangles) * 3, np.int32)
        m.loop_triangles.foreach_get("vertices", tri)
        out[o.name] = (xyz.astype("f"), tri.reshape(-1, 3), col)
        print(
            o.name, *np.round(np.r_[xyz.min(0), xyz.max(0)], 1), len(tri) // 3, file=f
        )
pickle.dump(out, open("data", "wb"))
