import bpy
import bmesh
import math
from mathutils import Vector, Matrix, Euler

# ==============================================================================
# TP-V1 MODULAR VINYL TURNTABLE — PRODUCTION STUDIO BUILDER (Blender 5.3.1)
# Coordinate mapping (Three.js Y-up, +Z front -> Blender Z-up, -Y front):
#   B(x, y, z) = (T.x, -T.z, T.y)
#   glTF export with export_yup=True maps Blender back 1:1 to Three.js!
# ==============================================================================

MODULE_B_X = 1.6125
DECK_TOP_Z = 0.480
PLATTER_X = -0.840
PLATTER_Y = -0.040
PLATTER_Z = 0.545

TONEARM_BASE_X = 0.520
TONEARM_BASE_Y = 0.960
TONEARM_PIVOT_Z = DECK_TOP_Z + 0.205  # 0.685

REST_YAW = -0.068
REST_PITCH = -0.028

FADER_Z_THREE_MIN = 0.58   # vol = 1 -> Blender y = -0.58
FADER_Z_THREE_MAX = 1.28   # vol = 0 -> Blender y = -1.28
DEFAULT_VOL = 0.78
DEFAULT_FADER_Y = -(FADER_Z_THREE_MAX - DEFAULT_VOL * (FADER_Z_THREE_MAX - FADER_Z_THREE_MIN))  # -0.734


def srgb_to_linear(c: float) -> float:
    if c <= 0.04045:
        return c / 12.92
    return ((c + 0.055) / 1.055) ** 2.4


def hex_to_rgba(hex_str: str, alpha: float = 1.0):
    h = hex_str.lstrip("#")
    r = srgb_to_linear(int(h[0:2], 16) / 255.0)
    g = srgb_to_linear(int(h[2:4], 16) / 255.0)
    b = srgb_to_linear(int(h[4:6], 16) / 255.0)
    return (r, g, b, alpha)


def clear_scene():
    # Remove all objects, sub-collections, and orphaned datablocks cleanly without resetting addon prefs
    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    for col in list(bpy.data.collections):
        bpy.data.collections.remove(col)
    for mesh in list(bpy.data.meshes):
        bpy.data.meshes.remove(mesh)
    for mat in list(bpy.data.materials):
        bpy.data.materials.remove(mat)
    for light in list(bpy.data.lights):
        bpy.data.lights.remove(light)
    for cam in list(bpy.data.cameras):
        bpy.data.cameras.remove(cam)
    for w in list(bpy.data.worlds):
        if w != bpy.context.scene.world:
            bpy.data.worlds.remove(w)


def get_or_create_collection(name: str, parent=None):
    col = bpy.data.collections.get(name)
    if col is None:
        col = bpy.data.collections.new(name)
        if parent is None:
            bpy.context.scene.collection.children.link(col)
        else:
            parent.children.link(col)
    return col


def make_material(
    name: str,
    hex_color: str,
    metallic: float = 0.0,
    roughness: float = 0.5,
    coat_weight: float = 0.0,
    coat_roughness: float = 0.1,
    emission_hex: str = None,
    emission_strength: float = 0.0,
    ior: float = 1.45,
):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    if bsdf is None:
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = hex_to_rgba(hex_color)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if "IOR" in bsdf.inputs:
        bsdf.inputs["IOR"].default_value = ior
    if "Coat Weight" in bsdf.inputs and coat_weight > 0.0:
        bsdf.inputs["Coat Weight"].default_value = coat_weight
        bsdf.inputs["Coat Roughness"].default_value = coat_roughness
    if emission_hex is not None and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = hex_to_rgba(emission_hex)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def create_materials():
    mats = {}
    # Required named materials (exact specs)
    mats["alu"] = make_material("MAT_Aluminum_Anodized", "#E5E6E4", metallic=0.35, roughness=0.38)
    mats["orange"] = make_material("MAT_Safety_Orange", "#FF4D1A", metallic=0.10, roughness=0.32, coat_weight=0.15, coat_roughness=0.18)
    mats["obsidian"] = make_material("MAT_Obsidian_Matte", "#121315", metallic=0.18, roughness=0.55)
    mats["vinyl"] = make_material("MAT_Vinyl_Surface", "#F5F5F3", metallic=0.45, roughness=0.25, coat_weight=0.55, coat_roughness=0.14)
    mats["copper"] = make_material("MAT_Copper_Coil", "#C87542", metallic=0.95, roughness=0.25)
    mats["pcb"] = make_material("MAT_PCB_Dark", "#15181C", metallic=0.12, roughness=0.40)
    mats["oled"] = make_material("MAT_OLED_Screen", "#000000", metallic=0.05, roughness=0.15, emission_hex="#000000", emission_strength=0.0)

    # Supporting studio hardware materials
    mats["steel"] = make_material("MAT_Stainless_Steel", "#D8DBDF", metallic=0.95, roughness=0.18)
    mats["dark_metal"] = make_material("MAT_Gunmetal_Anodized", "#23262B", metallic=0.78, roughness=0.32)
    mats["rubber"] = make_material("MAT_Sorbothane_Rubber", "#141619", metallic=0.04, roughness=0.84)
    mats["brass"] = make_material("MAT_Brass_Bearing", "#CFA254", metallic=0.92, roughness=0.26)
    mats["label"] = make_material("MAT_Vinyl_Label", "#E9E8E4", metallic=0.05, roughness=0.52)
    mats["key_light"] = make_material("MAT_Keycap_Light", "#DCDEDB", metallic=0.15, roughness=0.40)
    mats["led_orange"] = make_material("MAT_LED_Orange", "#FF4D1A", metallic=0.0, roughness=0.25, emission_hex="#FF4D1A", emission_strength=2.2)
    mats["diamond"] = make_material("MAT_Stylus_Diamond", "#FFFFFF", metallic=0.1, roughness=0.08, emission_hex="#FF4D1A", emission_strength=0.6)
    mats["cover_glass"] = make_material("MAT_Cover_Glass", "#FFFFFF", metallic=0.04, roughness=0.03, coat_weight=1.0, coat_roughness=0.02, ior=1.52)
    # 4 color-coded audiophile headshell lead wires (R/W/G/B)
    mats["wire_red"] = make_material("MAT_Wire_Red", "#D92B2B", metallic=0.05, roughness=0.42)
    mats["wire_white"] = make_material("MAT_Wire_White", "#F2F2EE", metallic=0.05, roughness=0.42)
    mats["wire_green"] = make_material("MAT_Wire_Green", "#1F9D55", metallic=0.05, roughness=0.42)
    mats["wire_blue"] = make_material("MAT_Wire_Blue", "#2563EB", metallic=0.05, roughness=0.42)
    return mats


# ==============================================================================
# BMESH PRIMITIVE & HARD-SURFACE BUILDERS
# ==============================================================================

def rounded_rect_2d_points(cx, cy, sx, sy, radius, segs=6):
    hx = sx * 0.5
    hy = sy * 0.5
    r = min(radius, hx * 0.95, hy * 0.95)
    if r <= 1e-6:
        return [
            (cx + hx, cy - hy),
            (cx + hx, cy + hy),
            (cx - hx, cy + hy),
            (cx - hx, cy - hy),
        ]
    corners = [
        (cx + hx - r, cy - hy + r, -math.pi * 0.5, 0.0),
        (cx + hx - r, cy + hy - r, 0.0, math.pi * 0.5),
        (cx - hx + r, cy + hy - r, math.pi * 0.5, math.pi),
        (cx - hx + r, cy - hy + r, math.pi, math.pi * 1.5),
    ]
    pts = []
    for ox, oy, a0, a1 in corners:
        for i in range(segs + 1):
            t = i / segs
            a = a0 + (a1 - a0) * t
            pts.append((ox + math.cos(a) * r, oy + math.sin(a) * r))
    return pts


def add_rounded_box(bm, cx, cy, z0, z1, sx, sy, radius=0.02, segs=6, mat_idx=0, cap_top=True, cap_bot=True):
    pts = rounded_rect_2d_points(cx, cy, sx, sy, radius, segs)
    n = len(pts)
    bot = [bm.verts.new((x, y, z0)) for x, y in pts]
    top = [bm.verts.new((x, y, z1)) for x, y in pts]
    faces = []
    for i in range(n):
        j = (i + 1) % n
        f = bm.faces.new((bot[i], bot[j], top[j], top[i]))
        f.material_index = mat_idx
        faces.append(f)
    if cap_top:
        ft = bm.faces.new(top)
        ft.material_index = mat_idx
        faces.append(ft)
    if cap_bot:
        fb = bm.faces.new(list(reversed(bot)))
        fb.material_index = mat_idx
        faces.append(fb)
    return faces


def add_hollow_rounded_shell(bm, cx, cy, z0, z1, sx, sy, radius, wall, top_thick, segs=6, mat_idx=0):
    """CNC-milled billet enclosure: solid top plate + outer walls + open bottom cavity."""
    outer_pts = rounded_rect_2d_points(cx, cy, sx, sy, radius, segs)
    inner_pts = rounded_rect_2d_points(cx, cy, sx - 2 * wall, sy - 2 * wall, max(0.01, radius - wall * 0.5), segs)
    n = len(outer_pts)
    z_ceil = z1 - top_thick

    ob = [bm.verts.new((x, y, z0)) for x, y in outer_pts]
    ot = [bm.verts.new((x, y, z1)) for x, y in outer_pts]
    ib = [bm.verts.new((x, y, z0)) for x, y in inner_pts]
    ic = [bm.verts.new((x, y, z_ceil)) for x, y in inner_pts]

    for i in range(n):
        j = (i + 1) % n
        # Outer wall
        f1 = bm.faces.new((ob[i], ob[j], ot[j], ot[i]))
        f1.material_index = mat_idx
        # Bottom flange rim
        f2 = bm.faces.new((ib[i], ib[j], ob[j], ob[i]))
        f2.material_index = mat_idx
        # Inner cavity wall
        f3 = bm.faces.new((ic[i], ic[j], ib[j], ib[i]))
        f3.material_index = mat_idx

    ft = bm.faces.new(ot)
    ft.material_index = mat_idx
    fc = bm.faces.new(list(reversed(ic)))
    fc.material_index = mat_idx


def add_box(bm, cx, cy, cz, sx, sy, sz, mat_idx=0, rot_euler=(0, 0, 0)):
    mat = Matrix.Translation((cx, cy, cz)) @ Euler(rot_euler, 'XYZ').to_matrix().to_4x4() @ Matrix.Diagonal((sx, sy, sz, 1.0))
    ret = bmesh.ops.create_cube(bm, size=1.0, matrix=mat)
    verts = set(ret["verts"])
    for f in bm.faces:
        if all(v in verts for v in f.verts):
            f.material_index = mat_idx


def add_cylinder(bm, cx, cy, cz, r_bot, r_top, height, segs=32, mat_idx=0, rot_euler=(0, 0, 0), cap_ends=True):
    mat = Matrix.Translation((cx, cy, cz)) @ Euler(rot_euler, 'XYZ').to_matrix().to_4x4()
    ret = bmesh.ops.create_cone(
        bm,
        cap_ends=cap_ends,
        cap_tris=False,
        segments=segs,
        radius1=r_bot,
        radius2=r_top,
        depth=height,
        matrix=mat,
    )
    verts = set(ret["verts"])
    for f in bm.faces:
        if all(v in verts for v in f.verts):
            f.material_index = mat_idx


def add_tube(bm, cx, cy, z0, z1, r_outer, r_inner, segs=48, mat_idx=0):
    """Hollow cylindrical ring from z0 to z1."""
    ob, ot, ib, it = [], [], [], []
    for i in range(segs):
        a = (i / segs) * math.tau
        ca, sa = math.cos(a), math.sin(a)
        ob.append(bm.verts.new((cx + ca * r_outer, cy + sa * r_outer, z0)))
        ot.append(bm.verts.new((cx + ca * r_outer, cy + sa * r_outer, z1)))
        ib.append(bm.verts.new((cx + ca * r_inner, cy + sa * r_inner, z0)))
        it.append(bm.verts.new((cx + ca * r_inner, cy + sa * r_inner, z1)))
    for i in range(segs):
        j = (i + 1) % segs
        for quad in (
            (ob[i], ob[j], ot[j], ot[i]),
            (it[i], it[j], ib[j], ib[i]),
            (ot[i], ot[j], it[j], it[i]),
            (ib[i], ib[j], ob[j], ob[i]),
        ):
            f = bm.faces.new(quad)
            f.material_index = mat_idx


def add_lathe_profile(bm, cx, cy, profile_rz, segs=64, mat_idx=0, closed_profile=False):
    """Revolve list of (r, z) points around vertical axis at (cx, cy)."""
    rings = []
    for r, z in profile_rz:
        if r <= 1e-6:
            rings.append([bm.verts.new((cx, cy, z))])
        else:
            ring = []
            for i in range(segs):
                a = (i / segs) * math.tau
                ring.append(bm.verts.new((cx + math.cos(a) * r, cy + math.sin(a) * r, z)))
            rings.append(ring)

    n_rings = len(rings)
    pairs = [(k, k + 1) for k in range(n_rings - 1)]
    if closed_profile:
        pairs.append((n_rings - 1, 0))

    for k0, k1 in pairs:
        r0, r1 = rings[k0], rings[k1]
        if len(r0) == 1 and len(r1) == 1:
            continue
        elif len(r0) == 1:
            c = r0[0]
            for i in range(segs):
                j = (i + 1) % segs
                f = bm.faces.new((c, r1[j], r1[i]))
                f.material_index = mat_idx
        elif len(r1) == 1:
            c = r1[0]
            for i in range(segs):
                j = (i + 1) % segs
                f = bm.faces.new((r0[i], r0[j], c))
                f.material_index = mat_idx
        else:
            for i in range(segs):
                j = (i + 1) % segs
                f = bm.faces.new((r0[i], r0[j], r1[j], r1[i]))
                f.material_index = mat_idx


def add_hex_bolt(bm, x, y, z, rot_euler=(0, 0, 0), mat_socket=1, mat_head=2):
    """CNC countersunk M3 fastener with catchlight counterbore lip, hex cap screw, and dark inner Allen bore."""
    rot = Euler(rot_euler, 'XYZ').to_matrix().to_4x4()
    base = Matrix.Translation((x, y, z)) @ rot
    # 1. Outer bright machined counterbore catchlight lip ring
    r_lip = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=20, radius1=0.037, radius2=0.035, depth=0.004, matrix=base @ Matrix.Translation((0, 0, -0.001)))
    v_lip = set(r_lip["verts"])
    for f in bm.faces:
        if all(v in v_lip for v in f.verts):
            f.material_index = mat_head
    # 2. Recessed dark countersunk bore pocket
    ret1 = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=18, radius1=0.031, radius2=0.031, depth=0.007, matrix=base @ Matrix.Translation((0, 0, 0.0005)))
    v1 = set(ret1["verts"])
    for f in bm.faces:
        if all(v in v1 for v in f.verts):
            f.material_index = mat_socket
    # 3. Brushed stainless socket-head cap screw
    head_mat = base @ Matrix.Translation((0, 0, 0.0045))
    ret2 = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=18, radius1=0.023, radius2=0.021, depth=0.006, matrix=head_mat)
    v2 = set(ret2["verts"])
    for f in bm.faces:
        if all(v in v2 for v in f.verts):
            f.material_index = mat_head
    # 4. Crisp dark inner hexagonal Allen key socket recess
    allen_mat = base @ Matrix.Translation((0, 0, 0.0072))
    ret3 = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=6, radius1=0.0115, radius2=0.0115, depth=0.0022, matrix=allen_mat)
    v3 = set(ret3["verts"])
    for f in bm.faces:
        if all(v in v3 for v in f.verts):
            f.material_index = mat_socket


def add_curved_wire(bm, pts, radius=0.0032, ring_segs=8, mat_idx=0):
    """Sweeps a clean smooth cylindrical tube along a list of 3D Vector points."""
    rings = []
    n_pts = len(pts)
    for i, p in enumerate(pts):
        if i == 0:
            t = (pts[1] - pts[0]).normalized()
        elif i == n_pts - 1:
            t = (pts[-1] - pts[-2]).normalized()
        else:
            t = (pts[i + 1] - pts[i - 1]).normalized()
        up = Vector((0, 0, 1)) if abs(t.z) < 0.92 else Vector((1, 0, 0))
        u = t.cross(up).normalized()
        v = t.cross(u).normalized()
        ring = []
        for j in range(ring_segs):
            a = (j / ring_segs) * math.tau
            offset = (u * math.cos(a) + v * math.sin(a)) * radius
            ring.append(bm.verts.new(p + offset))
        rings.append(ring)
    for i in range(n_pts - 1):
        for j in range(ring_segs):
            jn = (j + 1) % ring_segs
            bm.faces.new((rings[i][j], rings[i + 1][j], rings[i + 1][jn], rings[i][jn])).material_index = mat_idx
    bm.faces.new(list(reversed(rings[0]))).material_index = mat_idx
    bm.faces.new(rings[-1]).material_index = mat_idx


def add_uv_sphere(bm, cx, cy, cz, radius, segs=16, rings=10, mat_idx=0):
    mat = Matrix.Translation((cx, cy, cz))
    ret = bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=radius, matrix=mat)
    verts = set(ret["verts"])
    for f in bm.faces:
        if all(v in verts for v in f.verts):
            f.material_index = mat_idx


def finalize_mesh_obj(
    name: str,
    bm,
    materials: list,
    collection,
    parent=None,
    location=(0.0, 0.0, 0.0),
    rotation=(0.0, 0.0, 0.0),
    bevel_width: float = 0.0,
    bevel_segments: int = 3,
    weighted_normal: bool = True,
    smooth: bool = True,
):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name + "_Mesh")
    bm.to_mesh(mesh)
    bm.free()

    for m in materials:
        mesh.materials.append(m)

    if smooth:
        for p in mesh.polygons:
            p.use_smooth = True

    obj = bpy.data.objects.new(name, mesh)
    collection.objects.link(obj)
    obj.location = location
    obj.rotation_euler = rotation
    obj.scale = (1.0, 1.0, 1.0)
    if parent is not None:
        obj.parent = parent

    if bevel_width > 0.0:
        bev = obj.modifiers.new(name="Bevel", type='BEVEL')
        bev.width = bevel_width
        bev.segments = bevel_segments
        bev.limit_method = 'ANGLE'
        bev.angle_limit = math.radians(30.0)
        bev.use_clamp_overlap = True
        bev.harden_normals = False

    if weighted_normal and smooth:
        wn = obj.modifiers.new(name="WeightedNormal", type='WEIGHTED_NORMAL')
        wn.mode = 'FACE_AREA'
        wn.weight = 50
        wn.keep_sharp = True

    return obj


def create_empty(name: str, collection, parent=None, location=(0.0, 0.0, 0.0), rotation=(0.0, 0.0, 0.0), size=0.25):
    emp = bpy.data.objects.new(name, None)
    emp.empty_display_type = 'PLAIN_AXES'
    emp.empty_display_size = size
    collection.objects.link(emp)
    emp.location = location
    emp.rotation_euler = rotation
    emp.scale = (1.0, 1.0, 1.0)
    if parent is not None:
        emp.parent = parent
    return emp


# ==============================================================================
# LAYER 0: ISOLATION FEET
# ==============================================================================

def build_feet(mats, col, root):
    bm = bmesh.new()
    foot_positions = [
        (-1.85,  1.18),
        ( 1.82,  1.18),
        (-1.85, -1.18),
        ( 1.82, -1.18),
    ]
    for fx, fy in foot_positions:
        # Stepped Sorbothane rubber body (z = 0.000 .. 0.050), flush with z = 0.0
        rubber_profile = [
            (0.0,   0.000),
            (0.228, 0.000),
            (0.232, 0.008),
            (0.220, 0.024),
            (0.206, 0.028),
            (0.206, 0.048),
            (0.0,   0.048),
        ]
        add_lathe_profile(bm, fx, fy, rubber_profile, segs=36, mat_idx=0)
        # Machined aluminum collar ring (z = 0.046 .. 0.062)
        collar_profile = [
            (0.205, 0.046),
            (0.236, 0.046),
            (0.238, 0.054),
            (0.232, 0.062),
            (0.180, 0.062),
            (0.180, 0.046),
        ]
        add_lathe_profile(bm, fx, fy, collar_profile, segs=36, mat_idx=1, closed_profile=True)

    return finalize_mesh_obj(
        "feet_sorbothane",
        bm,
        [mats["rubber"], mats["alu"]],
        col,
        parent=root,
        bevel_width=0.002,
        bevel_segments=2,
        weighted_normal=True,
    )


# ==============================================================================
# LAYER 1: TWO-PART MODULAR CHASSIS + ORANGE TRIM
# ==============================================================================

def build_chassis_bottom(mats, col, root):
    bm = bmesh.new()
    # Structural lower sub-chassis tub (matte obsidian aluminum) recessed slightly inside orange skirt
    # Left tray floor (z = 0.062 .. 0.145)
    add_rounded_box(bm, -0.69, 0.0, 0.062, 0.145, 3.06, 3.02, radius=0.04, segs=6, mat_idx=0)
    # Right tray floor (z = 0.062 .. 0.145)
    add_rounded_box(bm, MODULE_B_X, 0.0, 0.062, 0.145, 1.12, 3.02, radius=0.04, segs=6, mat_idx=0)
    # Structural cross-bridge linking modules underneath seam (z = 0.075 .. 0.140)
    add_box(bm, 0.9525, 0.0, 0.1075, 0.34, 2.86, 0.065, mat_idx=0)

    # Crisp dark modular seam channel wall (visible between Module A & Module B: x = 0.92..0.985)
    add_box(bm, 0.9525, 0.0, 0.285, 0.115, 3.06, 0.318, mat_idx=0)
    # Two precision stainless steel modular coupling pins bridging the seam
    for py in (-0.95, 0.95):
        add_cylinder(bm, 0.9525, py, 0.310, 0.028, 0.028, 0.145, segs=20, mat_idx=1, rot_euler=(0.0, math.pi * 0.5, 0.0))

    # Internal mounting ribs & bosses inside bottom tray for exploded-view detail
    for sx, sy in ((-1.48, -0.68), (-1.48, 0.60), (-0.20, -0.68), (-0.20, 0.60)):
        add_cylinder(bm, sx, sy, 0.165, 0.042, 0.036, 0.045, segs=16, mat_idx=2)
    for sx, sy in ((1.18, -1.24), (2.04, -1.24), (1.18, 1.24), (2.04, 1.24)):
        add_cylinder(bm, sx, sy, 0.162, 0.034, 0.028, 0.040, segs=16, mat_idx=2)

    return finalize_mesh_obj(
        "chassis_bottom",
        bm,
        [mats["obsidian"], mats["steel"], mats["alu"]],
        col,
        parent=root,
        bevel_width=0.0025,
        bevel_segments=2,
        weighted_normal=True,
    )


def add_open_rounded_frame(bm, cx, cy, z0, z1, sx, sy, radius, wall, segs=6, mat_idx=0):
    """True open perimeter frame (no top/bottom center cap) for clean Exploded View clearance."""
    outer_pts = rounded_rect_2d_points(cx, cy, sx, sy, radius, segs)
    inner_pts = rounded_rect_2d_points(cx, cy, sx - 2 * wall, sy - 2 * wall, max(0.01, radius - wall * 0.5), segs)
    n = len(outer_pts)
    ob = [bm.verts.new((x, y, z0)) for x, y in outer_pts]
    ot = [bm.verts.new((x, y, z1)) for x, y in outer_pts]
    ib = [bm.verts.new((x, y, z0)) for x, y in inner_pts]
    it = [bm.verts.new((x, y, z1)) for x, y in inner_pts]
    for i in range(n):
        j = (i + 1) % n
        for quad in (
            (ob[i], ob[j], ot[j], ot[i]),
            (it[i], it[j], ib[j], ib[i]),
            (ot[i], ot[j], it[j], it[i]),
            (ib[i], ib[j], ob[j], ob[i]),
        ):
            f = bm.faces.new(quad)
            f.material_index = mat_idx


def build_orange_trim(mats, col, root):
    bm = bmesh.new()
    # Bottom signature #FF4D1A open perimeter skirt frames (clean in Exploded View, wraps chassis_bottom!)
    add_open_rounded_frame(bm, -0.69, 0.0, 0.060, 0.126, 3.18, 3.14, radius=0.045, wall=0.095, segs=6, mat_idx=0)
    add_open_rounded_frame(bm, 1.62, 0.0, 0.060, 0.126, 1.24, 3.14, radius=0.045, wall=0.095, segs=6, mat_idx=0)
    # Signature #FF4D1A right-edge bumper rail (x = 2.212 .. 2.300, y = -1.52 .. +1.52, z = 0.132 .. 0.458)
    add_rounded_box(bm, 2.255, 0.0, 0.132, 0.458, 0.088, 3.04, radius=0.030, segs=6, mat_idx=0)

    return finalize_mesh_obj(
        "orange_trim",
        bm,
        [mats["orange"]],
        col,
        parent=root,
        bevel_width=0.0032,
        bevel_segments=4,
        weighted_normal=True,
    )


def ray_hit_rounded_rect(ox, oy, dx, dy, cx, cy, sx, sy, radius):
    """Exact distance from (ox, oy) along unit ray (dx, dy) to rounded rectangle boundary."""
    hx = sx * 0.5
    hy = sy * 0.5
    r = radius
    # Intersect outer bounding box first
    ts = []
    if abs(dx) > 1e-9:
        for bx in (cx - hx, cx + hx):
            t = (bx - ox) / dx
            if t > 0:
                py = oy + t * dy
                if cy - hy - 1e-6 <= py <= cy + hy + 1e-6:
                    ts.append(t)
    if abs(dy) > 1e-9:
        for by in (cy - hy, cy + hy):
            t = (by - oy) / dy
            if t > 0:
                px = ox + t * dx
                if cx - hx - 1e-6 <= px <= cx + hx + 1e-6:
                    ts.append(t)
    t_box = min(ts)
    px = ox + t_box * dx
    py = oy + t_box * dy

    # Check if inside any corner fillet zone; if so intersect corner circle
    ix_min, ix_max = cx - hx + r, cx + hx - r
    iy_min, iy_max = cy - hy + r, cy + hy - r
    if (px < ix_min or px > ix_max) and (py < iy_min or py > iy_max):
        ccx = ix_min if px < ix_min else ix_max
        ccy = iy_min if py < iy_min else iy_max
        ex = ox - ccx
        ey = oy - ccy
        b = 2.0 * (ex * dx + ey * dy)
        c = ex * ex + ey * ey - r * r
        disc = b * b - 4.0 * c
        if disc >= 0:
            t_c = (-b + math.sqrt(disc)) * 0.5
            return (ox + t_c * dx, oy + t_c * dy)
    return (px, py)


def build_chassis_top_deck(mats, col, root):
    """
    Left Platter Module (x: -2.30..+0.92, y: -1.60..+1.60, z: 0.125..0.480).
    100% clean quad-bridged CNC top surface with circular recessed platter pocket & hollow underside.
    """
    bm = bmesh.new()
    cx, cy = -0.69, 0.0
    sx, sy = 3.22, 3.20
    z0, z1 = 0.125, DECK_TOP_Z
    z_well = 0.448
    z_inner_ceil = 0.415
    corner_r = 0.055
    well_r = 1.280
    wall_t = 0.110
    motor_bore_r = 0.840

    # Combine uniform radial angles with exact outer rounded-corner arc angles so all 4 corners stay silky smooth
    base_angles = [(i / 96.0) * math.tau for i in range(96)]
    corner_pts = rounded_rect_2d_points(cx, cy, sx, sy, corner_r, segs=8)
    for px, py in corner_pts:
        a = math.atan2(py - PLATTER_Y, px - PLATTER_X)
        if a < 0:
            a += math.tau
        base_angles.append(a)
    base_angles.sort()
    angles = []
    for a in base_angles:
        if not angles or abs(a - angles[-1]) > 0.006:
            angles.append(a)
    if angles and (math.tau - angles[-1] + angles[0]) < 0.006:
        angles.pop()
    n_seg = len(angles)

    outer_pts = []
    inner_cavity_pts = []
    well_pts = []
    bore_pts = []
    for a in angles:
        dx, dy = math.cos(a), math.sin(a)
        ox, oy = ray_hit_rounded_rect(PLATTER_X, PLATTER_Y, dx, dy, cx, cy, sx, sy, corner_r)
        ix, iy = ray_hit_rounded_rect(PLATTER_X, PLATTER_Y, dx, dy, cx, cy, sx - 2 * wall_t, sy - 2 * wall_t, max(0.015, corner_r - wall_t * 0.4))
        outer_pts.append((ox, oy))
        inner_cavity_pts.append((ix, iy))
        well_pts.append((PLATTER_X + dx * well_r, PLATTER_Y + dy * well_r))
        bore_pts.append((PLATTER_X + dx * motor_bore_r, PLATTER_Y + dy * motor_bore_r))

    # Build vertex rings (mat_idx 0 = MAT_Aluminum_Anodized, 1 = MAT_Obsidian_Matte)
    v_out_bot = [bm.verts.new((x, y, z0)) for x, y in outer_pts]
    v_out_top = [bm.verts.new((x, y, z1)) for x, y in outer_pts]
    v_well_top = [bm.verts.new((x, y, z1)) for x, y in well_pts]
    v_well_bot = [bm.verts.new((x, y, z_well)) for x, y in well_pts]
    v_bore_top = [bm.verts.new((x, y, z_well)) for x, y in bore_pts]
    v_bore_bot = [bm.verts.new((x, y, z_inner_ceil)) for x, y in bore_pts]
    v_cav_top = [bm.verts.new((x, y, z_inner_ceil)) for x, y in inner_cavity_pts]
    v_cav_bot = [bm.verts.new((x, y, z0)) for x, y in inner_cavity_pts]

    for i in range(n_seg):
        j = (i + 1) % n_seg
        # Outer anodized vertical wall
        f = bm.faces.new((v_out_bot[i], v_out_bot[j], v_out_top[j], v_out_top[i]))
        f.material_index = 0
        # Top deck anodized surface bridging outer edge to platter well
        f = bm.faces.new((v_out_top[i], v_out_top[j], v_well_top[j], v_well_top[i]))
        f.material_index = 0
        # Recessed platter well wall (obsidian dark CNC recess)
        f = bm.faces.new((v_well_top[i], v_well_top[j], v_well_bot[j], v_well_bot[i]))
        f.material_index = 1
        # Recessed platter well shelf down to motor bore
        f = bm.faces.new((v_well_bot[i], v_well_bot[j], v_bore_top[j], v_bore_top[i]))
        f.material_index = 1
        # Motor cavity bore wall
        f = bm.faces.new((v_bore_top[i], v_bore_top[j], v_bore_bot[j], v_bore_bot[i]))
        f.material_index = 1
        # Underside ceiling bridging motor bore to inner wall
        f = bm.faces.new((v_bore_bot[i], v_bore_bot[j], v_cav_top[j], v_cav_top[i]))
        f.material_index = 0
        # Inner cavity wall down to bottom rim
        f = bm.faces.new((v_cav_top[i], v_cav_top[j], v_cav_bot[j], v_cav_bot[i]))
        f.material_index = 0
        # Bottom flange rim
        f = bm.faces.new((v_cav_bot[i], v_cav_bot[j], v_out_bot[j], v_out_bot[i]))
        f.material_index = 0

    # Open circular direct-drive motor stator aperture (r = 0.84) — completely hidden beneath sub_platter when assembled,
    # and showcases the 12 radial copper stator coils + brass bearing housing when sub_platter lifts or explodes!
    # Add a thin machined dark bezel ring framing the motor aperture rim
    add_tube(bm, PLATTER_X, PLATTER_Y, 0.438, 0.449, motor_bore_r + 0.035, motor_bore_r, segs=64, mat_idx=3)

    # Rear Acoustic Vent Strip (x = -0.84, y = +1.43, z = DECK_TOP_Z)
    add_rounded_box(bm, -0.84, 1.43, DECK_TOP_Z - 0.004, DECK_TOP_Z + 0.006, 1.66, 0.125, radius=0.015, segs=4, mat_idx=1)
    for k in range(24):
        vx = -0.84 - 0.75 + k * 0.065
        add_box(bm, vx, 1.43, DECK_TOP_Z + 0.006, 0.024, 0.078, 0.005, mat_idx=3)

    # Front-left Rotary Cue/Power Cap recessed collar bezel (at -1.98, -1.18)
    add_cylinder(bm, -1.98, -1.18, DECK_TOP_Z + 0.014, 0.165, 0.155, 0.028, segs=36, mat_idx=1)

    # Stationary Tonearm Base Assembly at (0.52, +0.96, DECK_TOP_Z)
    # 1. Machined dark circular flange
    add_cylinder(bm, TONEARM_BASE_X, TONEARM_BASE_Y, DECK_TOP_Z + 0.022, 0.310, 0.290, 0.044, segs=48, mat_idx=1)
    # 3 flange M3 hex bolts
    for a in (0.0, 2.094, 4.188):
        add_hex_bolt(
            bm,
            TONEARM_BASE_X + math.cos(a) * 0.23,
            TONEARM_BASE_Y - math.sin(a) * 0.23,
            DECK_TOP_Z + 0.045,
            mat_socket=1,
            mat_head=2,
        )
    # 2. Detailed Knurled Rotary Anti-Skate Dial (offset [-0.22, -0.18] from tonearm turret)
    ask_x, ask_y = TONEARM_BASE_X - 0.22, TONEARM_BASE_Y - 0.18
    add_cylinder(bm, ask_x, ask_y, DECK_TOP_Z + 0.044, 0.072, 0.068, 0.014, segs=28, mat_idx=1)
    add_cylinder(bm, ask_x, ask_y, DECK_TOP_Z + 0.072, 0.060, 0.056, 0.046, segs=28, mat_idx=2)
    for k in range(24):
        ka = (k / 24.0) * math.tau
        add_box(bm, ask_x + math.cos(ka) * 0.059, ask_y + math.sin(ka) * 0.059, DECK_TOP_Z + 0.074, 0.004, 0.004, 0.034, mat_idx=2, rot_euler=(0, 0, ka))
    add_box(bm, ask_x, ask_y + 0.026, DECK_TOP_Z + 0.097, 0.008, 0.028, 0.005, mat_idx=4)

    # 3. Curved Hydraulic Tonearm Cueing Lift Bar + Matte Silicone Rest Pad + Mini Cue Lever
    cue_px, cue_py = TONEARM_BASE_X - 0.02, TONEARM_BASE_Y - 0.26
    add_cylinder(bm, cue_px, cue_py, DECK_TOP_Z + 0.092, 0.024, 0.020, 0.145, segs=18, mat_idx=3)
    add_cylinder(bm, cue_px, cue_py, DECK_TOP_Z + 0.168, 0.013, 0.013, 0.042, segs=16, mat_idx=2)
    # Curved crescent stainless lift arch spanning the tonearm azimuth sweep (z = 0.654, cleanly under arm wand z=0.685!)
    cue_arc_pts = []
    cue_pad_pts = []
    for k in range(13):
        ang = math.radians(-125 + k * 6.0)
        rx = TONEARM_BASE_X + math.cos(ang) * 0.27
        ry = TONEARM_BASE_Y + math.sin(ang) * 0.27
        cue_arc_pts.append(Vector((rx, ry, DECK_TOP_Z + 0.166)))
        cue_pad_pts.append(Vector((rx, ry, DECK_TOP_Z + 0.174)))
    add_curved_wire(bm, cue_arc_pts, radius=0.0085, ring_segs=10, mat_idx=2)
    add_curved_wire(bm, cue_pad_pts, radius=0.0065, ring_segs=8, mat_idx=1)
    # Manual mini stainless cueing lever arm protruding right (+X) from turret base
    add_cylinder(bm, TONEARM_BASE_X + 0.18, TONEARM_BASE_Y - 0.14, DECK_TOP_Z + 0.088, 0.008, 0.007, 0.16, segs=12, mat_idx=2, rot_euler=(0, math.pi * 0.44, -0.35))
    add_uv_sphere(bm, TONEARM_BASE_X + 0.25, TONEARM_BASE_Y - 0.17, DECK_TOP_Z + 0.104, 0.016, segs=12, rings=8, mat_idx=1)

    # 4. Vertical bearing pedestal column (rising to just below gimbal bottom)
    add_cylinder(bm, TONEARM_BASE_X, TONEARM_BASE_Y, DECK_TOP_Z + 0.115, 0.115, 0.095, 0.160, segs=32, mat_idx=3)

    # Tonearm Rest Cradle Post (placed cleanly on flat aluminum deck outside platter well along REST_YAW wand at t=0.72)
    # Pivot (0.52, +0.96, 0.685); at t=0.72 along (sin(-0.068), -cos(-0.068)) -> (0.471, +0.242), dist from platter = 1.341 > well_r(1.280)+0.048!
    cx_r, cy_r = 0.471, 0.242
    add_cylinder(bm, cx_r, cy_r, DECK_TOP_Z + 0.010, 0.044, 0.040, 0.020, segs=24, mat_idx=1)
    add_cylinder(bm, cx_r, cy_r, DECK_TOP_Z + 0.100, 0.022, 0.019, 0.180, segs=18, mat_idx=3)
    # Upward-opening U-shaped cradle saddle aligned to REST_YAW (wand bottom at t=0.72, REST_PITCH=-0.028 is z=0.681)
    saddle_segs = 16
    saddle_r = 0.034
    tube_r = 0.0105
    ring_segs = 10
    cz_s = DECK_TOP_Z + 0.225
    rot_s = Matrix.Rotation(REST_YAW, 4, 'Z')
    saddle_rings = []
    for i in range(saddle_segs + 1):
        # Angle from -pi to 0 -> bottom arc (opening upward!)
        ang = -math.pi + (i / saddle_segs) * math.pi
        px = math.cos(ang) * saddle_r
        pz = math.sin(ang) * saddle_r
        # Tangent along arc in XZ plane
        tx = -math.sin(ang)
        tz = math.cos(ang)
        nx = math.cos(ang)
        nz = math.sin(ang)
        ring = []
        for j in range(ring_segs):
            b = (j / ring_segs) * math.tau
            lx = px + nx * math.cos(b) * tube_r
            ly = math.sin(b) * tube_r
            lz = pz + nz * math.cos(b) * tube_r
            v_w = Vector((cx_r, cy_r, cz_s)) + (rot_s @ Vector((lx, ly, lz)))
            ring.append(bm.verts.new(v_w))
        saddle_rings.append(ring)
    for i in range(saddle_segs):
        for j in range(ring_segs):
            jn = (j + 1) % ring_segs
            f = bm.faces.new((saddle_rings[i][j], saddle_rings[i + 1][j], saddle_rings[i + 1][jn], saddle_rings[i][jn]))
            f.material_index = 3
    # Cap both ends of U-cradle
    bm.faces.new(list(reversed(saddle_rings[0]))).material_index = 3
    bm.faces.new(saddle_rings[-1]).material_index = 3

    # Countersunk M3 Hex Bolts on Top Deck, Front Face (-Y), and Left Face (-X)
    top_bolts = [(-2.16, 1.46), (0.80, 1.46), (-2.16, -1.46), (0.80, -1.46)]
    for bx, by in top_bolts:
        add_hex_bolt(bm, bx, by, DECK_TOP_Z + 0.001, (0, 0, 0), mat_socket=1, mat_head=2)
    front_bolts = [(-2.14, 0.38), (-2.14, 0.21), (0.78, 0.38), (0.78, 0.21)]
    for bx, bz in front_bolts:
        add_hex_bolt(bm, bx, -1.602, bz, (math.pi * 0.5, 0, 0), mat_socket=1, mat_head=2)
    left_bolts = [(1.42, 0.38), (1.42, 0.21), (-1.42, 0.38), (-1.42, 0.21)]
    for by, bz in left_bolts:
        add_hex_bolt(bm, -2.302, by, bz, (0, -math.pi * 0.5, 0), mat_socket=1, mat_head=2)

    return finalize_mesh_obj(
        "chassis_top_deck",
        bm,
        [mats["alu"], mats["obsidian"], mats["steel"], mats["dark_metal"], mats["orange"]],
        col,
        parent=root,
        bevel_width=0.0032,
        bevel_segments=4,
        weighted_normal=True,
    )


def build_chassis_console(mats, col, root):
    """
    Right Control Module (x: +0.985..+2.240, y: -1.60..+1.60, z: 0.125..0.480).
    Hollow CNC billet aluminum shell with recessed wells for OLED, mechanical keys, toggles, fader, and right I/O bay.
    """
    bm = bmesh.new()
    cx = MODULE_B_X
    sx, sy = 1.255, 3.20
    z0, z1 = 0.125, DECK_TOP_Z

    # Hollow billet shell
    add_hollow_rounded_shell(bm, cx, 0.0, z0, z1, sx, sy, radius=0.055, wall=0.095, top_thick=0.065, segs=6, mat_idx=0)

    # 1. Recessed Anodized + Matte Obsidian OLED Bezel Frame at (cx, +0.90, DECK_TOP_Z)
    oled_y = 0.90
    # Outer CNC chamfered anodized bezel trim framing OLED well
    add_open_rounded_frame(bm, cx, oled_y, z1 - 0.002, z1 + 0.023, 1.08, 0.78, radius=0.018, wall=0.022, segs=4, mat_idx=3)
    add_rounded_box(bm, cx, oled_y, z1 - 0.004, z1 + 0.015, 1.04, 0.74, radius=0.014, segs=4, mat_idx=1)
    # Raised perimeter frame lip around OLED screen (0.96 x 0.66 inner opening)
    lip_h = 0.007
    add_box(bm, cx, oled_y + 0.350, z1 + 0.015 + lip_h * 0.5, 1.03, 0.036, lip_h, mat_idx=1)
    add_box(bm, cx, oled_y - 0.350, z1 + 0.015 + lip_h * 0.5, 1.03, 0.036, lip_h, mat_idx=1)
    add_box(bm, cx - 0.500, oled_y, z1 + 0.015 + lip_h * 0.5, 0.038, 0.67, lip_h, mat_idx=1)
    add_box(bm, cx + 0.500, oled_y, z1 + 0.015 + lip_h * 0.5, 0.038, 0.67, lip_h, mat_idx=1)

    # OLED Live Pilot LED at Three.js [cx + 0.28, z1 + 0.008, -1.42] -> Blender [cx + 0.28, +1.42, z1 + 0.008]
    add_cylinder(bm, cx + 0.28, 1.42, z1 + 0.006, 0.028, 0.026, 0.010, segs=16, mat_idx=1)
    add_cylinder(bm, cx + 0.28, 1.42, z1 + 0.010, 0.020, 0.020, 0.008, segs=16, mat_idx=4)

    # 2. Recessed 4-Key Mechanical Matrix Well at (cx, +0.04, z1)
    add_rounded_box(bm, cx, 0.04, z1 - 0.004, z1 + 0.012, 1.04, 0.44, radius=0.012, segs=4, mat_idx=1)

    # 3. Two Toggle Switch Recessed Bezels + Hex Nuts + LEDs at y = -0.68
    for tx_off in (-0.34, 0.02):
        tx = cx + tx_off
        ty = -0.68
        add_rounded_box(bm, tx, ty, z1 - 0.004, z1 + 0.014, 0.18, 0.22, radius=0.010, segs=3, mat_idx=1)
        # Pilot orange LED pip at Three.js [tx+0.068, z1+0.011, 0.68-0.078] -> Blender y = -0.68 + 0.078
        add_cylinder(bm, tx + 0.068, ty + 0.078, z1 + 0.016, 0.012, 0.012, 0.006, segs=12, mat_idx=4)
        # Machined stainless hex mounting nut
        add_cylinder(bm, tx, ty, z1 + 0.024, 0.056, 0.048, 0.028, segs=6, mat_idx=2)

    # 4. Transport Recessed Keycap Well (PLAY & STOP) at (cx - 0.16, -1.12, z1)
    add_rounded_box(bm, cx - 0.16, -1.12, z1 - 0.004, z1 + 0.012, 0.68, 0.34, radius=0.012, segs=4, mat_idx=1)

    # 5. Recessed Vertical Fader Track + Anodized Bezel Trim at (cx + 0.35, -0.93, z1)
    fx = cx + 0.35
    fy = -0.93
    add_open_rounded_frame(bm, fx, fy, z1 - 0.002, z1 + 0.015, 0.132, 0.89, radius=0.014, wall=0.015, segs=4, mat_idx=3)
    add_rounded_box(bm, fx, fy, z1 - 0.004, z1 + 0.012, 0.105, 0.86, radius=0.012, segs=4, mat_idx=1)
    # Recessed dark fader channel slot
    add_box(bm, fx, fy, z1 + 0.010, 0.042, 0.80, 0.008, mat_idx=3)
    # Internal stainless steel guide rail
    add_box(bm, fx, fy, z1 + 0.012, 0.014, 0.78, 0.010, mat_idx=2)
    # Precision tick markings beside the fader slot (11 divisions)
    for k in range(11):
        ty_tick = -1.28 + (k / 10.0) * 0.70
        tick_w = 0.042 if k in (0, 5, 10) else 0.024
        add_box(bm, fx - 0.095, ty_tick, z1 + 0.002, tick_w, 0.008, 0.004, mat_idx=1)

    # 6. Right-Side Recessed I/O Bay & Cooling Louvers (x = 2.299, y = +0.45, z = 0.295)
    io_x, io_y, io_z = 2.299, 0.45, 0.295
    add_box(bm, io_x, io_y, io_z, 0.018, 1.05, 0.19, mat_idx=1)
    for k in range(8):
        ly = io_y + 0.36 - k * 0.095
        add_box(bm, io_x + 0.005, ly, io_z + 0.045, 0.012, 0.032, 0.060, mat_idx=3)
    # 3.5mm TRS Headphone Jack (metal collar + dark bore)
    add_cylinder(bm, io_x + 0.006, io_y - 0.34, io_z - 0.04, 0.038, 0.038, 0.014, segs=20, mat_idx=2, rot_euler=(0, math.pi * 0.5, 0))
    add_cylinder(bm, io_x + 0.011, io_y - 0.34, io_z - 0.04, 0.022, 0.022, 0.012, segs=16, mat_idx=3, rot_euler=(0, math.pi * 0.5, 0))
    # USB-C Port (bezel + tongue)
    add_box(bm, io_x + 0.006, io_y + 0.18, io_z - 0.04, 0.014, 0.095, 0.026, mat_idx=3)
    add_box(bm, io_x + 0.008, io_y + 0.18, io_z - 0.04, 0.012, 0.068, 0.007, mat_idx=2)

    # 7. Countersunk M3 Hex Bolts (top 4 corners + front 4)
    for bx, by in ((1.10, 1.46), (2.12, 1.46), (1.10, -1.46), (2.12, -1.46)):
        add_hex_bolt(bm, bx, by, DECK_TOP_Z + 0.001, (0, 0, 0), mat_socket=1, mat_head=2)
    for bx, bz in ((1.12, 0.38), (1.12, 0.21), (2.10, 0.38), (2.10, 0.21)):
        add_hex_bolt(bm, bx, -1.602, bz, (math.pi * 0.5, 0, 0), mat_socket=1, mat_head=2)

    return finalize_mesh_obj(
        "chassis_console",
        bm,
        [mats["alu"], mats["obsidian"], mats["steel"], mats["dark_metal"], mats["led_orange"]],
        col,
        parent=root,
        bevel_width=0.0032,
        bevel_segments=4,
        weighted_normal=True,
    )


# ==============================================================================
# LAYER 2: INTERNAL HARDWARE FOR EXPLODED VIEW
# ==============================================================================

def build_internal_motor_stator(mats, col, root):
    """
    Direct-drive brushless circular PCB stator ring + 12 radial copper stator coils +
    central machined brass bearing housing, recessed cleanly under platter (z = 0.16..0.38).
    """
    bm = bmesh.new()
    mx, my = PLATTER_X, PLATTER_Y

    # 1. Circular matte-black stator PCB ring (z = 0.195 .. 0.222, r_outer = 0.80, r_inner = 0.22)
    add_tube(bm, mx, my, 0.195, 0.222, 0.80, 0.22, segs=64, mat_idx=0)
    # Concentric copper bus trace rings on PCB top
    add_tube(bm, mx, my, 0.222, 0.226, 0.76, 0.74, segs=64, mat_idx=1)
    add_tube(bm, mx, my, 0.222, 0.226, 0.30, 0.28, segs=48, mat_idx=1)

    # 2. 12 Radial Wound Copper Stator Coils + Laminated Steel Core Poles
    num_coils = 12
    for i in range(num_coils):
        a = (i / num_coils) * math.tau
        ca, sa = math.cos(a), math.sin(a)
        # Inner steel lamination core tooth
        rc = 0.52
        add_box(bm, mx + ca * rc, my + sa * rc, 0.275, 0.32, 0.085, 0.072, mat_idx=3, rot_euler=(0, 0, a))
        # Outer T-shoe pole face
        add_box(bm, mx + ca * 0.71, my + sa * 0.71, 0.275, 0.048, 0.185, 0.078, mat_idx=3, rot_euler=(0, 0, a))
        # Copper wire coil windings wrapped around each stator pole (stepped copper winding profile)
        for seg_idx, rad_pos in enumerate((0.40, 0.48, 0.56, 0.63)):
            w_rad = 0.155 if seg_idx in (1, 2) else 0.140
            h_coil = 0.108 if seg_idx in (1, 2) else 0.098
            add_box(bm, mx + ca * rad_pos, my + sa * rad_pos, 0.276, 0.068, w_rad, h_coil, mat_idx=1, rot_euler=(0, 0, a))
        # Copper solder pad / Hall sensor SMD between coils
        ah = a + (math.tau / (num_coils * 2))
        add_box(bm, mx + math.cos(ah) * 0.67, my + math.sin(ah) * 0.67, 0.232, 0.045, 0.035, 0.018, mat_idx=4, rot_euler=(0, 0, ah))

    # 3. Central Machined Brass Bearing Housing (z = 0.165 .. 0.388)
    bearing_profile = [
        (0.035, 0.165),
        (0.235, 0.165),
        (0.235, 0.205),
        (0.195, 0.225),
        (0.185, 0.340),
        (0.145, 0.365),
        (0.130, 0.388),
        (0.042, 0.388),
        (0.035, 0.365),
        (0.035, 0.165),
    ]
    add_lathe_profile(bm, mx, my, bearing_profile, segs=48, mat_idx=2)

    # 4. 6 Mounting Standoff Bolts around outer stator PCB
    for i in range(6):
        a = (i / 6.0) * math.tau + math.pi / 6.0
        add_cylinder(bm, mx + math.cos(a) * 0.77, my + math.sin(a) * 0.77, 0.215, 0.026, 0.026, 0.048, segs=12, mat_idx=2)

    # 5. Orange-accented power bus ribbon tab heading toward Module B
    add_box(bm, mx + 0.88, my, 0.210, 0.22, 0.18, 0.018, mat_idx=5)

    return finalize_mesh_obj(
        "internal_motor_stator",
        bm,
        [mats["pcb"], mats["copper"], mats["brass"], mats["dark_metal"], mats["obsidian"], mats["orange"]],
        col,
        parent=root,
        bevel_width=0.002,
        bevel_segments=2,
        weighted_normal=True,
    )


def build_internal_pcb_dsp(mats, col, root):
    """
    Matte-black internal Audio DSP PCB beneath right console (x: 1.13..2.09, y: -1.34..+1.34, z: 0.18..0.34).
    """
    bm = bmesh.new()
    px = MODULE_B_X
    pz = 0.195

    # Main PCB substrate
    add_rounded_box(bm, px, 0.0, pz - 0.012, pz + 0.012, 0.96, 2.66, radius=0.025, segs=4, mat_idx=0)

    # 4 Corner gold/copper mounting rings
    for sx in (-0.41, 0.41):
        for sy in (-1.24, 1.24):
            add_tube(bm, px + sx, sy, pz + 0.012, pz + 0.018, 0.036, 0.018, segs=16, mat_idx=1)

    # Main Audio DSP Processor IC (QFP package at center)
    add_box(bm, px - 0.05, 0.18, pz + 0.032, 0.34, 0.34, 0.036, mat_idx=2)
    # Orange pin-1 orientation dot & gold leads around DSP
    add_cylinder(bm, px - 0.17, 0.30, pz + 0.052, 0.016, 0.016, 0.005, segs=12, mat_idx=4)
    for k in range(8):
        off = -0.13 + k * 0.037
        add_box(bm, px - 0.05 + off, 0.368, pz + 0.020, 0.016, 0.038, 0.014, mat_idx=1)
        add_box(bm, px - 0.05 + off, -0.008, pz + 0.020, 0.016, 0.038, 0.014, mat_idx=1)
        add_box(bm, px - 0.238, 0.18 + off, pz + 0.020, 0.038, 0.016, 0.014, mat_idx=1)
        add_box(bm, px + 0.138, 0.18 + off, pz + 0.020, 0.038, 0.016, 0.014, mat_idx=1)

    # Secondary DAC / ADC + Op-Amp SMD ICs
    add_box(bm, px - 0.08, 0.78, pz + 0.028, 0.24, 0.18, 0.028, mat_idx=2)
    add_box(bm, px + 0.24, 0.78, pz + 0.026, 0.14, 0.20, 0.024, mat_idx=2)
    add_box(bm, px - 0.14, -0.36, pz + 0.026, 0.18, 0.14, 0.024, mat_idx=2)
    add_box(bm, px + 0.14, -0.36, pz + 0.026, 0.18, 0.14, 0.024, mat_idx=2)
    # Brushed metal crystal oscillator can
    add_box(bm, px + 0.28, 0.24, pz + 0.028, 0.11, 0.065, 0.026, mat_idx=3)

    # Audiophile Cylindrical Electrolytic Audio Capacitors (2 rows x 4 = 8 caps)
    cap_coords = [
        (px - 0.28, -0.78, 0.062, 0.125),
        (px - 0.10, -0.78, 0.062, 0.125),
        (px + 0.08, -0.78, 0.062, 0.125),
        (px + 0.26, -0.78, 0.062, 0.125),
        (px - 0.24, -1.04, 0.052, 0.105),
        (px - 0.08, -1.04, 0.052, 0.105),
        (px + 0.08, -1.04, 0.052, 0.105),
        (px + 0.24, -1.04, 0.052, 0.105),
    ]
    for cx_c, cy_c, r_c, h_c in cap_coords:
        add_cylinder(bm, cx_c, cy_c, pz + 0.012 + h_c * 0.5, r_c, r_c, h_c, segs=20, mat_idx=2)
        # Brushed aluminum capacitor crown
        add_cylinder(bm, cx_c, cy_c, pz + 0.012 + h_c + 0.003, r_c * 0.88, r_c * 0.84, 0.008, segs=20, mat_idx=3)
        # Copper/gold stripe band
        add_cylinder(bm, cx_c, cy_c, pz + 0.012 + h_c * 0.72, r_c + 0.0015, r_c + 0.0015, 0.014, segs=20, mat_idx=1)

    # Gold / Copper PCB Traces & Orange Signal Bus Traces
    trace_lines = [
        (px - 0.34, 0.45, 0.016, 1.35, 1),
        (px - 0.29, 0.45, 0.014, 1.30, 1),
        (px + 0.36, -0.10, 0.016, 1.65, 1),
        (px + 0.31, -0.10, 0.014, 1.55, 4),
        (px, 1.08, 0.62, 0.018, 4),
        (px, -0.56, 0.68, 0.016, 1),
    ]
    for tx, ty, tsx, tsy, mid in trace_lines:
        add_box(bm, tx, ty, pz + 0.015, tsx, tsy, 0.005, mat_idx=mid)

    # Multi-pin Ribbon Header facing -X (toward motor stator seam)
    add_box(bm, px - 0.42, -0.04, pz + 0.044, 0.095, 0.44, 0.064, mat_idx=2)
    add_box(bm, px - 0.43, -0.04, pz + 0.076, 0.075, 0.40, 0.014, mat_idx=4)
    for k in range(10):
        add_cylinder(bm, px - 0.42, -0.22 + k * 0.040, pz + 0.056, 0.008, 0.008, 0.036, segs=8, mat_idx=1)

    # OLED FPC Header at +Y end
    add_box(bm, px, 1.22, pz + 0.030, 0.42, 0.075, 0.036, mat_idx=2)
    add_box(bm, px, 1.22, pz + 0.048, 0.38, 0.032, 0.010, mat_idx=4)

    return finalize_mesh_obj(
        "internal_pcb_dsp",
        bm,
        [mats["pcb"], mats["copper"], mats["obsidian"], mats["steel"], mats["orange"]],
        col,
        parent=root,
        bevel_width=0.0018,
        bevel_segments=2,
        weighted_normal=True,
    )


# ==============================================================================
# LAYER 3: SUB-PLATTER GROUP
# ==============================================================================

def build_sub_platter_group(mats, col, root):
    grp = create_empty(
        "sub_platter_group",
        col,
        parent=root,
        location=(PLATTER_X, PLATTER_Y, PLATTER_Z),
        size=0.35,
    )

    # 1. sub_platter (machined dark gunmetal skirt + machined aluminum chamfer crown + 48 stroboscope dots + matte slipmat)
    bm = bmesh.new()
    # Dark anodized gunmetal skirt (local z = -0.055 .. -0.008 -> matches TP_V1_Model.tsx #23262B contrast skirt)
    skirt_profile = [
        (0.032, -0.055),
        (1.258, -0.055),
        (1.256, -0.046),
        (1.244, -0.008),
        (0.032, -0.008),
        (0.032, -0.055),
    ]
    add_lathe_profile(bm, 0.0, 0.0, skirt_profile, segs=96, mat_idx=3)
    # Machined anodized aluminum upper chamfered platter rim (local z = -0.008 .. 0.000)
    crown_profile = [
        (1.198, -0.008),
        (1.244, -0.008),
        (1.236,  0.000),
        (1.202,  0.000),
        (1.198, -0.003),
        (1.198, -0.008),
    ]
    add_lathe_profile(bm, 0.0, 0.0, crown_profile, segs=96, mat_idx=0)

    # Matte-black felt slipmat inset (local z = -0.008 .. +0.002)
    add_tube(bm, 0.0, 0.0, -0.008, 0.002, 1.198, 0.032, segs=72, mat_idx=1)

    # 48 precision stroboscope timing dots around the outer chamfered platter skirt
    for i in range(48):
        a = (i / 48.0) * math.tau
        dx = math.cos(a) * 1.251
        dy = math.sin(a) * 1.251
        add_box(bm, dx, dy, -0.030, 0.007, 0.024, 0.015, mat_idx=2, rot_euler=(0, 0, a))

    # Add clean planar top-down radial UV (0..1 across platter diameter) for brushed metal anisotropy in R3F
    uv_sp = bm.loops.layers.uv.new("UVMap")
    for f in bm.faces:
        for loop in f.loops:
            co = loop.vert.co
            loop[uv_sp].uv = ((co.x / 2.52) + 0.5, (co.y / 2.52) + 0.5)

    finalize_mesh_obj(
        "sub_platter",
        bm,
        [mats["alu"], mats["obsidian"], mats["steel"], mats["dark_metal"]],
        col,
        parent=grp,
        bevel_width=0.002,
        bevel_segments=2,
        weighted_normal=True,
    )

    # 2. spindle_pin (precision tapered stainless steel center spindle with radial UV)
    bm_sp = bmesh.new()
    spindle_profile = [
        (0.0,   -0.060),
        (0.032, -0.060),
        (0.028,  0.010),
        (0.025,  0.085),
        (0.022,  0.148),
        (0.016,  0.158),
        (0.007,  0.163),
        (0.0,    0.165),
    ]
    add_lathe_profile(bm_sp, 0.0, 0.0, spindle_profile, segs=28, mat_idx=0)
    uv_pin = bm_sp.loops.layers.uv.new("UVMap")
    for f in bm_sp.faces:
        for loop in f.loops:
            co = loop.vert.co
            loop[uv_pin].uv = ((co.x / 0.07) + 0.5, (co.y / 0.07) + 0.5)
    finalize_mesh_obj(
        "spindle_pin",
        bm_sp,
        [mats["steel"]],
        col,
        parent=grp,
        bevel_width=0.0,
        weighted_normal=True,
    )

    return grp


# ==============================================================================
# LAYER 4: SWAPPABLE VINYL DISC GROUP
# ==============================================================================

def build_vinyl_disc_group(mats, col, root):
    grp = create_empty(
        "vinyl_disc_group",
        col,
        parent=root,
        location=(PLATTER_X, PLATTER_Y, PLATTER_Z),
        size=0.35,
    )

    # 1. vinyl_disc (thin micro-grooved 12-inch LP, top flush at local z = 0.027 -> world z = 0.572!)
    bm = bmesh.new()
    # Concentric micro-groove radial profile + outer raised lead-in lip + smooth dead-wax run-out band
    z_bot = 0.0025
    z_top = 0.0268
    profile = [
        (0.030, z_bot),
        (1.222, z_bot),
        (1.224, z_bot + 0.008),
        (1.218, z_top + 0.0012),  # Subtle raised outer lead-in lip
        (1.192, z_top + 0.0015),
        (1.180, z_top),
    ]
    # Add subtle physical concentric micro-groove rings across playable area (r = 1.16 -> 0.47)
    n_grooves = 28
    for g in range(n_grooves):
        r_hi = 1.165 - (g / n_grooves) * 0.68
        r_lo = r_hi - 0.011
        # Track break bands slightly wider every 9 grooves
        depth = 0.0014 if g in (9, 18) else 0.0007
        profile.append((r_hi, z_top))
        profile.append((r_lo, z_top - depth))
    # Smooth dead-wax run-out band & inner label recess down to center spindle hole
    profile.extend([
        (0.460, z_top),
        (0.415, z_top),
        (0.410, z_top - 0.0010),
        (0.030, z_top - 0.0010),
        (0.030, z_bot),
    ])
    add_lathe_profile(bm, 0.0, 0.0, profile, segs=96, mat_idx=0)

    # Generate clean planar 0-1 UVs matching top projection [-1.224, +1.224] so Three.js vinyl maps align 1:1
    uv_layer = bm.loops.layers.uv.new("UVMap")
    r_uv = 1.224
    for f in bm.faces:
        for loop in f.loops:
            co = loop.vert.co
            u = (co.x / (2.0 * r_uv)) + 0.5
            v = (co.y / (2.0 * r_uv)) + 0.5
            loop[uv_layer].uv = (u, v)

    finalize_mesh_obj(
        "vinyl_disc",
        bm,
        [mats["vinyl"]],
        col,
        parent=grp,
        bevel_width=0.0,
        weighted_normal=True,
    )

    # 2. vinyl_label (radius 0.41, local z = 0.0268 .. 0.0286, clean planar 0-1 UV)
    bm_lbl = bmesh.new()
    add_tube(bm_lbl, 0.0, 0.0, 0.0265, 0.0286, 0.410, 0.030, segs=64, mat_idx=0)
    # Crisp outer dark hairline + signature orange telemetry accent ring on label
    add_tube(bm_lbl, 0.0, 0.0, 0.0286, 0.0290, 0.398, 0.388, segs=64, mat_idx=2)
    add_tube(bm_lbl, 0.0, 0.0, 0.0286, 0.0291, 0.355, 0.340, segs=64, mat_idx=1)
    add_tube(bm_lbl, 0.0, 0.0, 0.0286, 0.0290, 0.215, 0.208, segs=48, mat_idx=2)
    uv_lbl = bm_lbl.loops.layers.uv.new("UVMap")
    for f in bm_lbl.faces:
        for loop in f.loops:
            co = loop.vert.co
            loop[uv_lbl].uv = ((co.x / 0.82) + 0.5, (co.y / 0.82) + 0.5)

    finalize_mesh_obj(
        "vinyl_label",
        bm_lbl,
        [mats["label"], mats["orange"], mats["obsidian"]],
        col,
        parent=grp,
        bevel_width=0.0,
        weighted_normal=True,
    )

    # 3. record_clamp (heavy CNC aluminum stabilizer puck + fine 48-flute knurled ring + radial UV + orange inlay)
    bm_cl = bmesh.new()
    clamp_profile = [
        (0.030, 0.0286),
        (0.152, 0.0286),
        (0.150, 0.042),
        (0.142, 0.078),
        (0.132, 0.085),
        (0.094, 0.085),
        (0.092, 0.0835),
        (0.034, 0.0835),
        (0.030, 0.080),
        (0.030, 0.0286),
    ]
    add_lathe_profile(bm_cl, 0.0, 0.0, clamp_profile, segs=48, mat_idx=0)
    # Brushed metal 48-flute fine CNC knurled grip ring around clamp waist
    for i in range(48):
        a = (i / 48.0) * math.tau
        add_box(bm_cl, math.cos(a) * 0.1475, math.sin(a) * 0.1475, 0.058, 0.0045, 0.0045, 0.034, mat_idx=2, rot_euler=(0, 0, a))
    # Signature safety-orange top inlay ring (r = 0.095..0.118)
    add_tube(bm_cl, 0.0, 0.0, 0.0846, 0.0865, 0.118, 0.095, segs=48, mat_idx=1)

    uv_cl = bm_cl.loops.layers.uv.new("UVMap")
    for f in bm_cl.faces:
        for loop in f.loops:
            co = loop.vert.co
            loop[uv_cl].uv = ((co.x / 0.31) + 0.5, (co.y / 0.31) + 0.5)

    finalize_mesh_obj(
        "record_clamp",
        bm_cl,
        [mats["alu"], mats["orange"], mats["steel"]],
        col,
        parent=grp,
        bevel_width=0.002,
        bevel_segments=2,
        weighted_normal=True,
    )

    return grp


# ==============================================================================
# LAYER 5: ARTICULATED TONEARM
# ==============================================================================

def build_tonearm(mats, col, root):
    # tonearm_pivot_y: rotates around Blender Z (= Three.js Y yaw)
    pivot_y = create_empty(
        "tonearm_pivot_y",
        col,
        parent=root,
        location=(TONEARM_BASE_X, TONEARM_BASE_Y, TONEARM_PIVOT_Z),
        rotation=(0.0, 0.0, REST_YAW),
        size=0.22,
    )

    # Gimbal bearing yoke (child of tonearm_pivot_y — precision CNC U-yoke with visible hex bearing cap screws)
    bm_g = bmesh.new()
    # Sculpted lower bridge + side bearing towers + top arch yoke
    add_rounded_box(bm_g, 0.0, 0.0, -0.055, -0.022, 0.196, 0.160, radius=0.024, segs=4, mat_idx=0)
    add_rounded_box(bm_g, 0.0, 0.0, 0.028, 0.058, 0.196, 0.148, radius=0.022, segs=4, mat_idx=0)
    for sx in (-0.078, 0.078):
        add_rounded_box(bm_g, sx, 0.0, -0.030, 0.036, 0.040, 0.148, radius=0.012, segs=3, mat_idx=0)
    # Inner bearing pivot drum
    add_cylinder(bm_g, 0.0, 0.0, 0.0, 0.044, 0.044, 0.118, segs=24, mat_idx=2, rot_euler=(0, math.pi * 0.5, 0))
    # Visible machined stainless bearing cap screws on ±X faces with recessed dark Allen sockets
    for sx in (-0.102, 0.102):
        add_hex_bolt(bm_g, sx, 0.0, 0.0, (0, math.pi * 0.5 if sx > 0 else -math.pi * 0.5, 0), mat_socket=2, mat_head=1)
    # Visible top gimbal azimuth bearing cap screw
    add_hex_bolt(bm_g, 0.0, 0.0, 0.060, (0, 0, 0), mat_socket=2, mat_head=1)
    finalize_mesh_obj(
        "gimbal_yoke",
        bm_g,
        [mats["dark_metal"], mats["steel"], mats["obsidian"]],
        col,
        parent=pivot_y,
        bevel_width=0.0025,
        bevel_segments=3,
        weighted_normal=True,
    )

    # tonearm_pivot_z: pitch empty at gimbal center (rotates around Blender X = Three.js X pitch)
    pivot_z = create_empty(
        "tonearm_pivot_z",
        col,
        parent=pivot_y,
        location=(0.0, 0.0, 0.0),
        rotation=(REST_PITCH, 0.0, 0.0),
        size=0.18,
    )

    # 1. tonearm_tube (straight tapered carbon-aluminum arm extending along -Y + rear counterweight stub + bayonet collar)
    bm_t = bmesh.new()
    # Main forward wand: y from 0.0 to -1.42 (center at y = -0.71)
    # Note: Blender cylinder is along Z; rotating +90deg around X aligns +Z to -Y!
    # Verify: Rx(+pi/2)*(0,0,1) = (0, -1, 0). So r_bot is at +Y (near pivot), r_top is at -Y (near headshell)!
    add_cylinder(bm_t, 0.0, -0.71, 0.0, 0.026, 0.021, 1.42, segs=28, mat_idx=0, rot_euler=(math.pi * 0.5, 0, 0))
    # Rear counterweight stub: y from 0.0 to +0.40 (center at y = +0.20)
    add_cylinder(bm_t, 0.0, 0.20, 0.0, 0.020, 0.020, 0.40, segs=20, mat_idx=0, rot_euler=(math.pi * 0.5, 0, 0))
    # Machined stainless headshell bayonet locking collar at y = -1.41
    add_cylinder(bm_t, 0.0, -1.41, 0.0, 0.034, 0.034, 0.056, segs=24, mat_idx=1, rot_euler=(math.pi * 0.5, 0, 0))
    # Small knurl collar ring on bayonet
    add_cylinder(bm_t, 0.0, -1.41, 0.0, 0.037, 0.037, 0.018, segs=24, mat_idx=1, rot_euler=(math.pi * 0.5, 0, 0))

    finalize_mesh_obj(
        "tonearm_tube",
        bm_t,
        [mats["dark_metal"], mats["steel"]],
        col,
        parent=pivot_z,
        bevel_width=0.0018,
        bevel_segments=2,
        weighted_normal=True,
    )

    # 2. counterweight (fine linear machined knurling grooves + laser-marked tracking ring collar)
    bm_cw = bmesh.new()
    # Main dark metallic counterweight barrel (y = +0.215 .. +0.390)
    add_cylinder(bm_cw, 0.0, 0.302, 0.0, 0.087, 0.087, 0.175, segs=48, mat_idx=0, rot_euler=(math.pi * 0.5, 0, 0))
    # 48 fine longitudinal linear CNC knurling ridges along the counterweight barrel
    for k in range(48):
        ka = (k / 48.0) * math.tau
        add_box(bm_cw, math.cos(ka) * 0.0885, 0.308, math.sin(ka) * 0.0885, 0.0038, 0.145, 0.0038, mat_idx=0, rot_euler=(0, -ka, 0))
    # Recessed concentric machining relief channels
    for gy in (0.232, 0.376):
        add_cylinder(bm_cw, 0.0, gy, 0.0, 0.090, 0.090, 0.010, segs=40, mat_idx=1, rot_euler=(math.pi * 0.5, 0, 0))
    # Laser-marked stepped stainless tracking-force ring collar at front face (y = +0.194 .. +0.218)
    add_cylinder(bm_cw, 0.0, 0.205, 0.0, 0.092, 0.089, 0.024, segs=40, mat_idx=1, rot_euler=(math.pi * 0.5, 0, 0))
    # 12 tiny dark laser-etched calibration ticks around the tracking ring collar
    for k in range(12):
        ka = (k / 12.0) * math.tau
        add_box(bm_cw, math.cos(ka) * 0.092, 0.205, math.sin(ka) * 0.092, 0.003, 0.016, 0.005, mat_idx=3, rot_euler=(0, -ka, 0))
    # Orange zero-reference calibration dot on top of tracking dial
    add_cylinder(bm_cw, 0.0, 0.205, 0.092, 0.009, 0.009, 0.005, segs=12, mat_idx=2)

    finalize_mesh_obj(
        "counterweight",
        bm_cw,
        [mats["dark_metal"], mats["steel"], mats["orange"], mats["obsidian"]],
        col,
        parent=pivot_z,
        bevel_width=0.0018,
        bevel_segments=2,
        weighted_normal=True,
    )

    # 3. cartridge_orange (angled #FF4D1A CNC headshell + 2 M2 hex bolts + finger lift + MM body + cantilever + diamond + 4 R/W/G/B lead wires)
    bm_c = bmesh.new()
    # Main #FF4D1A chamfered headshell body
    add_rounded_box(bm_c, 0.0, -0.060, -0.036, 0.036, 0.125, 0.240, radius=0.016, segs=4, mat_idx=0)
    # Two countersunk M2 top mounting hex bolts on headshell
    for bx in (-0.032, 0.032):
        add_hex_bolt(bm_c, bx, -0.080, 0.037, (0, 0, 0), mat_socket=1, mat_head=2)
    # Brushed stainless curved ergonomic finger lift lever extending outward (+X) & curving upward
    add_cylinder(bm_c, 0.088, -0.045, 0.008, 0.007, 0.0065, 0.066, segs=12, mat_idx=2, rot_euler=(0, math.pi * 0.42, 0))
    add_cylinder(bm_c, 0.130, -0.045, 0.036, 0.0065, 0.006, 0.056, segs=12, mat_idx=2, rot_euler=(0, 0.55, 0))
    add_uv_sphere(bm_c, 0.144, -0.045, 0.060, 0.0085, segs=10, rings=8, mat_idx=2)
    # Detailed recessed matte-obsidian moving-magnet cartridge generator body + brushed side shield plate
    add_rounded_box(bm_c, 0.0, -0.068, -0.074, -0.030, 0.096, 0.158, radius=0.010, segs=3, mat_idx=1)
    add_box(bm_c, 0.0, -0.072, -0.054, 0.100, 0.118, 0.018, mat_idx=2)
    # Delicate tapered metallic cantilever rod emerging from damper (0,-0.102,-0.070) to stylus mount (0,-0.142,-0.095)
    add_cylinder(bm_c, 0.0, -0.122, -0.0825, 0.0026, 0.0040, 0.048, segs=10, mat_idx=2, rot_euler=(-1.011, 0, 0))
    # Tiny metallic stylus collar + micro conical diamond stylus seated flush on cantilever tip
    add_cylinder(bm_c, 0.0, -0.142, -0.095, 0.0048, 0.0048, 0.005, segs=10, mat_idx=2)
    add_cylinder(bm_c, 0.0, -0.142, -0.102, 0.0006, 0.0046, 0.014, segs=6, mat_idx=3)

    # 4 Thin Color-Coded Headshell Lead Wires (RED, WHITE, GREEN, BLUE) tucking from cartridge pins into bayonet collar
    wire_specs = [
        (4, -0.026, -0.044, -0.014,  0.006),  # Red (R+)
        (5, -0.010, -0.056, -0.005, -0.008),  # White (L+)
        (6,  0.010, -0.056,  0.005, -0.008),  # Green (R-)
        (7,  0.026, -0.044,  0.014,  0.006),  # Blue (L-)
    ]
    for mat_w, x0, z0, x1, z1 in wire_specs:
        pts = [
            Vector((x0, 0.010, z0)),
            Vector((x0 * 1.15, 0.028, z0 - 0.006)),
            Vector(((x0 + x1) * 0.6, 0.048, (z0 + z1) * 0.5 - 0.008)),
            Vector((x1, 0.064, z1)),
        ]
        add_curved_wire(bm_c, pts, radius=0.0034, ring_segs=8, mat_idx=mat_w)

    # Bake headshell offset angle (-0.34 rad around Z = Three.js -0.34 rad around Y) cleanly into vertices
    bmesh.ops.rotate(bm_c, cent=(0, 0, 0), matrix=Matrix.Rotation(-0.34, 3, 'Z'), verts=bm_c.verts)

    finalize_mesh_obj(
        "cartridge_orange",
        bm_c,
        [
            mats["orange"], mats["obsidian"], mats["steel"], mats["diamond"],
            mats["wire_red"], mats["wire_white"], mats["wire_green"], mats["wire_blue"],
        ],
        col,
        parent=pivot_z,
        location=(0.0, -1.480, -0.015),
        rotation=(0.0, 0.0, 0.0),
        bevel_width=0.002,
        bevel_segments=3,
        weighted_normal=True,
    )

    return pivot_y, pivot_z


# ==============================================================================
# LAYER 6: TACTILE CONTROLS & OLED DISPLAY
# ==============================================================================

def build_keycap(name, mats, col, root, loc, sx, sy, sz, body_mat, inlay_type, inlay_mat):
    bm = bmesh.new()
    # Sculpted tapered mechanical keycap with subtle concave ergonomic finger dish on top
    z0 = -sz * 0.5
    z1 = sz * 0.5
    z_dish = z1 - 0.0048
    pts_bot = rounded_rect_2d_points(0, 0, sx, sy, 0.016, 4)
    pts_top = rounded_rect_2d_points(0, 0, sx * 0.92, sy * 0.92, 0.014, 4)
    pts_mid = rounded_rect_2d_points(0, 0, sx * 0.72, sy * 0.72, 0.011, 4)
    pts_in = rounded_rect_2d_points(0, 0, sx * 0.44, sy * 0.44, 0.007, 4)
    n = len(pts_bot)
    vb = [bm.verts.new((x, y, z0)) for x, y in pts_bot]
    vt = [bm.verts.new((x, y, z1)) for x, y in pts_top]
    vm = [bm.verts.new((x, y, z1 - 0.0028)) for x, y in pts_mid]
    vi = [bm.verts.new((x, y, z_dish)) for x, y in pts_in]
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((vb[i], vb[j], vt[j], vt[i])).material_index = 0
        bm.faces.new((vt[i], vt[j], vm[j], vm[i])).material_index = 0
        bm.faces.new((vm[i], vm[j], vi[j], vi[i])).material_index = 0
    bm.faces.new(vi).material_index = 0
    bm.faces.new(list(reversed(vb))).material_index = 0

    # Tactile top legend / LED inlay seated cleanly inside concave dish
    if inlay_type == "dot":
        add_cylinder(bm, 0.0, 0.0, z_dish + 0.0022, 0.038, 0.038, 0.005, segs=24, mat_idx=1)
    elif inlay_type == "bar_top":
        add_box(bm, 0.0, 0.088, z1 - 0.0005, 0.074, 0.017, 0.005, mat_idx=1)
    elif inlay_type == "bar_play":
        add_box(bm, 0.0, 0.064, z1 - 0.0008, 0.128, 0.020, 0.006, mat_idx=1)
    elif inlay_type == "square_stop":
        add_box(bm, 0.0, 0.0, z_dish + 0.0022, 0.064, 0.064, 0.005, mat_idx=1)

    return finalize_mesh_obj(
        name,
        bm,
        [body_mat, inlay_mat],
        col,
        parent=root,
        location=loc,
        bevel_width=0.0025,
        bevel_segments=3,
        weighted_normal=True,
    )


def build_toggle_switch(name, mats, col, root, loc, init_rot_x):
    bm = bmesh.new()
    # Pivot at local (0, 0, 0) (base of bat handle inside hex nut); handle extends upward along +Z
    profile = [
        (0.0,   0.000),
        (0.014, 0.000),
        (0.016, 0.035),
        (0.022, 0.128),
        (0.024, 0.140),
        (0.021, 0.154),
        (0.012, 0.162),
        (0.0,   0.165),
    ]
    add_lathe_profile(bm, 0.0, 0.0, profile, segs=24, mat_idx=0)
    return finalize_mesh_obj(
        name,
        bm,
        [mats["steel"]],
        col,
        parent=root,
        location=loc,
        rotation=(init_rot_x, 0.0, 0.0),
        bevel_width=0.0,
        weighted_normal=True,
    )


def build_controls_and_oled(mats, col, root):
    cx = MODULE_B_X
    z_deck = DECK_TOP_Z

    # 4-Key Mechanical Matrix (y = +0.04, z = z_deck + 0.039)
    build_keycap("btn_record", mats, col, root, (cx - 0.37, 0.04, z_deck + 0.039), 0.21, 0.34, 0.062, mats["obsidian"], "dot", mats["led_orange"])
    build_keycap("btn_mode",   mats, col, root, (cx - 0.12, 0.04, z_deck + 0.039), 0.21, 0.34, 0.062, mats["key_light"], "bar_top", mats["orange"])
    build_keycap("btn_scan",   mats, col, root, (cx + 0.13, 0.04, z_deck + 0.039), 0.21, 0.34, 0.062, mats["key_light"], "bar_top", mats["obsidian"])
    build_keycap("btn_fm",     mats, col, root, (cx + 0.38, 0.04, z_deck + 0.039), 0.21, 0.34, 0.062, mats["key_light"], "bar_top", mats["orange"])

    # Transport Keycaps (y = -1.12, z = z_deck + 0.044)
    build_keycap("btn_play", mats, col, root, (cx - 0.34, -1.12, z_deck + 0.044), 0.28, 0.26, 0.068, mats["obsidian"], "bar_play", mats["led_orange"])
    build_keycap("btn_stop", mats, col, root, (cx + 0.02, -1.12, z_deck + 0.044), 0.28, 0.26, 0.068, mats["key_light"], "square_stop", mats["obsidian"])

    # Front-Left Cue/Power Push Cap (matching TP_V1_Model.tsx at [-1.98, -1.18, z_deck + 0.064])
    bm_cue = bmesh.new()
    add_cylinder(bm_cue, 0.0, 0.0, 0.0, 0.135, 0.130, 0.058, segs=36, mat_idx=0)
    add_cylinder(bm_cue, 0.0, 0.075, 0.031, 0.014, 0.014, 0.006, segs=16, mat_idx=1)
    finalize_mesh_obj(
        "btn_cue",
        bm_cue,
        [mats["orange"], mats["led_orange"]],
        col,
        parent=root,
        location=(-1.98, -1.18, z_deck + 0.064),
        bevel_width=0.0025,
        bevel_segments=3,
        weighted_normal=True,
    )

    # Bat-Handle Toggle Switches (y = -0.68, z = z_deck + 0.031 matching hex nut crown)
    build_toggle_switch("switch_rpm",     mats, col, root, (cx - 0.34, -0.68, z_deck + 0.031),  0.44)
    build_toggle_switch("switch_crackle", mats, col, root, (cx + 0.02, -0.68, z_deck + 0.031), -0.44)

    # Sculpted Concave-Top Safety Orange Fader Knob with rubber-ribbed grip grooves (x = cx + 0.35, y = DEFAULT_FADER_Y, z = z_deck + 0.054)
    bm_f = bmesh.new()
    add_box(bm_f, 0.0, 0.0, -0.046, 0.024, 0.042, 0.022, mat_idx=1)
    # Sculpted ergonomic concave-top fader cap body
    add_rounded_box(bm_f, 0.0, 0.0, -0.038, 0.046, 0.200, 0.140, radius=0.016, segs=4, mat_idx=0)
    # Raised front & rear shoulder lips creating tactile thumb saddle
    add_box(bm_f, 0.0, -0.054, 0.048, 0.188, 0.026, 0.007, mat_idx=0)
    add_box(bm_f, 0.0,  0.054, 0.048, 0.188, 0.026, 0.007, mat_idx=0)
    # Center black calibration index groove
    add_box(bm_f, 0.0, 0.0, 0.0475, 0.194, 0.018, 0.005, mat_idx=1)
    # 6 crisp matte-rubber grip ribs on upper slopes for tactile precision
    for gy in (-0.046, -0.032, -0.019, 0.019, 0.032, 0.046):
        add_box(bm_f, 0.0, gy, 0.0485 if abs(gy) > 0.04 else 0.0472, 0.174, 0.0055, 0.004, mat_idx=1)
    finalize_mesh_obj(
        "fader_knob",
        bm_f,
        [mats["orange"], mats["obsidian"]],
        col,
        parent=root,
        location=(cx + 0.35, DEFAULT_FADER_Y, z_deck + 0.054),
        bevel_width=0.0025,
        bevel_segments=3,
        weighted_normal=True,
    )

    # OLED Display Screen Plane (`oled_screen_mesh`) — flat recessed plane facing +Z with clean 0-1 full UV unwrap
    bm_oled = bmesh.new()
    hw, hh = 0.480, 0.330
    v0 = bm_oled.verts.new((-hw, -hh, 0.0))
    v1 = bm_oled.verts.new(( hw, -hh, 0.0))
    v2 = bm_oled.verts.new(( hw,  hh, 0.0))
    v3 = bm_oled.verts.new((-hw,  hh, 0.0))
    face = bm_oled.faces.new((v0, v1, v2, v3))
    face.material_index = 0
    uv_layer = bm_oled.loops.layers.uv.new("UVMap")
    for loop, uv in zip(face.loops, [(0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0)]):
        loop[uv_layer].uv = uv

    finalize_mesh_obj(
        "oled_screen_mesh",
        bm_oled,
        [mats["oled"]],
        col,
        parent=root,
        location=(cx, 0.90, z_deck + 0.0175),
        bevel_width=0.0,
        weighted_normal=False,
        smooth=False,
    )

    # Flush Protective Cover Glass (`oled_cover_glass`, MAT_Cover_Glass) sitting 0.003 above OLED screen
    bm_gl = bmesh.new()
    ghw, ghh = 0.492, 0.342
    gv0 = bm_gl.verts.new((-ghw, -ghh, 0.0))
    gv1 = bm_gl.verts.new(( ghw, -ghh, 0.0))
    gv2 = bm_gl.verts.new(( ghw,  ghh, 0.0))
    gv3 = bm_gl.verts.new((-ghw,  ghh, 0.0))
    gface = bm_gl.faces.new((gv0, gv1, gv2, gv3))
    gface.material_index = 0
    guv = bm_gl.loops.layers.uv.new("UVMap")
    for loop, uv in zip(gface.loops, [(0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0)]):
        loop[guv].uv = uv

    finalize_mesh_obj(
        "oled_cover_glass",
        bm_gl,
        [mats["cover_glass"]],
        col,
        parent=root,
        location=(cx, 0.90, z_deck + 0.0205),
        bevel_width=0.0,
        weighted_normal=False,
        smooth=False,
    )


# ==============================================================================
# STUDIO PREVIEW LIGHTING & CAMERAS (separate collection — excluded from GLB)
# ==============================================================================

def setup_studio_preview(col_studio):
    scene = bpy.context.scene
    scene.render.engine = 'BLENDER_EEVEE'
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'

    # Soft neutral studio world (calibrated for crisp AgX metallic bevel contrast)
    world = bpy.data.worlds.new("Studio_World")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = hex_to_rgba("#D8D9D5")
        bg.inputs["Strength"].default_value = 0.38

    def add_area_light(name, loc, target, energy, size_x, size_y, color_hex):
        ldata = bpy.data.lights.new(name=name, type='AREA')
        ldata.energy = energy
        ldata.shape = 'RECTANGLE'
        ldata.size = size_x
        ldata.size_y = size_y
        ldata.color = hex_to_rgba(color_hex)[:3]
        lobj = bpy.data.objects.new(name, ldata)
        col_studio.objects.link(lobj)
        lobj.location = loc
        direction = Vector(target) - Vector(loc)
        lobj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
        return lobj

    # Overhead studio diffuser softbox
    add_area_light("Studio_Overhead", (0.0, -0.5, 6.8), (0.0, 0.0, 0.3), 750, 9.0, 4.5, "#FFFFFF")
    # Front-Left architectural key softbox (sculpts aluminum bevels & vinyl grooves)
    add_area_light("Studio_Key", (-5.5, -4.2, 3.8), (0.0, 0.0, 0.3), 850, 4.5, 2.2, "#FAF8F4")
    # Right-Rear rim softbox (highlights #FF4D1A edge & tonearm)
    add_area_light("Studio_Rim", (6.0, 3.6, 3.0), (0.5, 0.0, 0.4), 680, 4.5, 2.0, "#FFF2E8")
    # Subtle low front fill
    add_area_light("Studio_Fill", (0.4, -6.5, 1.4), (0.0, 0.0, 0.25), 220, 7.5, 1.5, "#F2F2EF")

    # Studio backdrop floor plane (hidden from GLB export)
    bm_fl = bmesh.new()
    bmesh.ops.create_grid(bm_fl, x_segments=1, y_segments=1, size=16.0, matrix=Matrix.Translation((0, 0, -0.001)))
    fl_mat = make_material("Studio_Floor_Mat", "#DCDBD7", metallic=0.0, roughness=0.76)
    finalize_mesh_obj("Studio_Floor", bm_fl, [fl_mat], col_studio, bevel_width=0.0, weighted_normal=False, smooth=False)

    # Preview cameras matching R3F HERO, TOP, STYLUS presets (mapped to Blender Z-up, -Y front!)
    def add_cam(name, loc, target, lens=55.0):
        cdata = bpy.data.cameras.new(name)
        cdata.lens = lens
        cobj = bpy.data.objects.new(name, cdata)
        col_studio.objects.link(cobj)
        cobj.location = loc
        direction = Vector(target) - Vector(loc)
        cobj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
        return cobj

    # R3F HERO: Three [5.22, 2.74, 5.81] -> target [0.04, 0.22, 0.05] => Blender (5.22, -5.81, 2.74) -> (0.04, -0.05, 0.22)
    cam_hero = add_cam("CAM_HERO", (5.22, -5.81, 2.74), (0.04, -0.05, 0.22), lens=56.0)
    # R3F TOP: Three [0.0, 8.32, 1.70] -> target [0.0, 0.30, 0.0] => Blender (0.0, -1.70, 8.32) -> (0.0, 0.0, 0.30)
    add_cam("CAM_TOP", (0.0, -1.70, 8.32), (0.0, 0.0, 0.30), lens=56.0)
    # R3F STYLUS: az=64, el=12, dist=3.55, target=[-0.08, 0.56, 0.42] => Blender (3.04, -1.94, 1.30) -> (-0.08, -0.42, 0.56)
    add_cam("CAM_STYLUS", (2.65, -2.10, 1.35), (0.05, -0.30, 0.58), lens=65.0)
    scene.camera = cam_hero


def build_all():
    clear_scene()
    col_asset = get_or_create_collection("TP_V1_Asset")
    col_studio = get_or_create_collection("Studio_Preview")

    mats = create_materials()
    root = create_empty("TP_V1_Root", col_asset, location=(0.0, 0.0, 0.0), size=0.45)

    # Layer 0
    build_feet(mats, col_asset, root)
    # Layer 1
    build_chassis_bottom(mats, col_asset, root)
    build_orange_trim(mats, col_asset, root)
    build_chassis_top_deck(mats, col_asset, root)
    build_chassis_console(mats, col_asset, root)
    # Layer 2 (Internal hardware)
    build_internal_motor_stator(mats, col_asset, root)
    build_internal_pcb_dsp(mats, col_asset, root)
    # Layer 3
    build_sub_platter_group(mats, col_asset, root)
    # Layer 4
    build_vinyl_disc_group(mats, col_asset, root)
    # Layer 5
    build_tonearm(mats, col_asset, root)
    # Layer 6 + OLED
    build_controls_and_oled(mats, col_asset, root)

    # Studio Preview Setup
    setup_studio_preview(col_studio)

    bpy.context.view_layer.update()

    # Print verification summary
    asset_objs = [o for o in col_asset.objects]
    print(f"BUILT TP-V1 SUCCESSFULLY: {len(asset_objs)} asset objects")
    for o in asset_objs:
        p = o.parent.name if o.parent else "None"
        print(f"  {o.name} ({o.type}) parent={p} loc={[round(v,3) for v in o.location]} rot={[round(v,3) for v in o.rotation_euler]}")


build_all()
