import bpy
import bmesh
import math
from mathutils import Vector, Matrix, Euler

# ==============================================================================
# TP-P1 TUBE PREAMP & TP-S1 MINI MONITOR — BLENDER 5.3.1 STUDIO BUILDER
# Matches C:\yusha\tpv1\blender\tp-v1.blend chassis_console dimensions 1:1:
#   Width sx = 1.255, Depth sy = 3.200, Slab z = 0.125..0.480 (DECK_TOP_Z = 0.480)
#   Corner radius r = 0.055, Bevel width = 0.0025..0.003 (3 segs) + WeightedNormal
#   Feet flush at z = 0.000, lower trim z = 0.060..0.126, front bolts z = 0.38, 0.21
#   Docked X center next to TP-V1 (right rail ends x=2.300 + 0.065 gap) = +2.9925
# ==============================================================================

SLAB_SX = 1.255
SLAB_SY = 3.200
SLAB_Z0 = 0.125
DECK_TOP_Z = 0.480
CORNER_R = 0.055
DOCK_X = 2.9925


def srgb_to_linear(c: float) -> float:
    if c <= 0.04045:
        return c / 12.92
    return ((c + 0.055) / 1.055) ** 2.4


def hex_to_rgba(hex_str: str, alpha: float = 1.0):
    h = hex_str.lstrip("#")
    return (
        srgb_to_linear(int(h[0:2], 16) / 255.0),
        srgb_to_linear(int(h[2:4], 16) / 255.0),
        srgb_to_linear(int(h[4:6], 16) / 255.0),
        alpha,
    )


def get_or_create_material(
    name: str,
    hex_color: str,
    metallic: float = 0.0,
    roughness: float = 0.5,
    coat_weight: float = 0.0,
    emission_hex: str = None,
    emission_strength: float = 0.0,
    alpha: float = 1.0,
):
    mat = bpy.data.materials.get(name)
    if mat is not None:
        return mat
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf is None:
        bsdf = mat.node_tree.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = hex_to_rgba(hex_color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if "Alpha" in bsdf.inputs:
        bsdf.inputs["Alpha"].default_value = alpha
    if "Coat Weight" in bsdf.inputs and coat_weight > 0.0:
        bsdf.inputs["Coat Weight"].default_value = coat_weight
        bsdf.inputs["Coat Roughness"].default_value = 0.04
    if emission_hex is not None and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = hex_to_rgba(emission_hex)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def ensure_materials():
    return {
        "alu": get_or_create_material("MAT_Aluminum_Anodized", "#E5E6E4", metallic=0.35, roughness=0.38),
        "orange": get_or_create_material("MAT_Safety_Orange", "#FF4D1A", metallic=0.10, roughness=0.32),
        "obsidian": get_or_create_material("MAT_Obsidian_Matte", "#121315", metallic=0.18, roughness=0.55),
        "gold": get_or_create_material("MAT_Brass_Gold", "#DFB45A", metallic=0.95, roughness=0.20),
        "steel": get_or_create_material("MAT_Stainless_Steel", "#D8DBDF", metallic=0.95, roughness=0.18),
        "dark_metal": get_or_create_material("MAT_Gunmetal_Anodized", "#23262B", metallic=0.78, roughness=0.32),
        "rubber": get_or_create_material("MAT_Sorbothane_Rubber", "#141619", metallic=0.04, roughness=0.84),
        "led_orange": get_or_create_material("MAT_LED_Orange", "#FF4D1A", metallic=0.0, roughness=0.22, emission_hex="#FF4D1A", emission_strength=2.2),
        "tube_glass": get_or_create_material("MAT_Tube_Glass", "#FFFFFF", metallic=0.05, roughness=0.04, coat_weight=1.0, alpha=0.22),
        "tube_filament": get_or_create_material("MAT_Tube_Filament", "#FFA45B", metallic=0.0, roughness=0.20, emission_hex="#FF6A1A", emission_strength=3.0),
    }


def get_or_reset_collection(name: str):
    col = bpy.data.collections.get(name)
    if col is not None:
        for obj in list(col.objects):
            bpy.data.objects.remove(obj, do_unlink=True)
    else:
        col = bpy.data.collections.new(name)
        bpy.context.scene.collection.children.link(col)
    return col


# ==============================================================================
# BMESH HARD-SURFACE HELPERS (identical CNC language to build_tpv1.py)
# ==============================================================================

def rounded_rect_2d_points(cx, cy, sx, sy, radius, segs=6):
    hx, hy = sx * 0.5, sy * 0.5
    r = min(radius, hx * 0.95, hy * 0.95)
    corners = [
        (cx + hx - r, cy - hy + r, -math.pi * 0.5, 0.0),
        (cx + hx - r, cy + hy - r, 0.0, math.pi * 0.5),
        (cx - hx + r, cy + hy - r, math.pi * 0.5, math.pi),
        (cx - hx + r, cy - hy + r, math.pi, math.pi * 1.5),
    ]
    pts = []
    for ox, oy, a0, a1 in corners:
        for i in range(segs + 1):
            a = a0 + (a1 - a0) * (i / segs)
            pts.append((ox + math.cos(a) * r, oy + math.sin(a) * r))
    return pts


def ray_hit_rounded_rect(ox, oy, dx, dy, cx, cy, sx, sy, radius):
    hx, hy = sx * 0.5, sy * 0.5
    r = radius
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
    px, py = ox + t_box * dx, oy + t_box * dy

    ix_min, ix_max = cx - hx + r, cx + hx - r
    iy_min, iy_max = cy - hy + r, cy + hy - r
    if (px < ix_min or px > ix_max) and (py < iy_min or py > iy_max):
        ccx = ix_min if px < ix_min else ix_max
        ccy = iy_min if py < iy_min else iy_max
        ex, ey = ox - ccx, oy - ccy
        b = 2.0 * (ex * dx + ey * dy)
        c = ex * ex + ey * ey - r * r
        disc = b * b - 4.0 * c
        if disc >= 0:
            t_c = (-b + math.sqrt(disc)) * 0.5
            return (ox + t_c * dx, oy + t_c * dy)
    return (px, py)


def add_rounded_box(bm, cx, cy, z0, z1, sx, sy, radius=0.02, segs=6, mat_idx=0):
    pts = rounded_rect_2d_points(cx, cy, sx, sy, radius, segs)
    n = len(pts)
    bot = [bm.verts.new((x, y, z0)) for x, y in pts]
    top = [bm.verts.new((x, y, z1)) for x, y in pts]
    for i in range(n):
        j = (i + 1) % n
        f = bm.faces.new((bot[i], bot[j], top[j], top[i]))
        f.material_index = mat_idx
    bm.faces.new(top).material_index = mat_idx
    bm.faces.new(list(reversed(bot))).material_index = mat_idx


def add_open_rounded_frame(bm, cx, cy, z0, z1, sx, sy, radius, wall, segs=6, mat_idx=0):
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
            bm.faces.new(quad).material_index = mat_idx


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
        bm, cap_ends=cap_ends, cap_tris=False, segments=segs,
        radius1=r_bot, radius2=r_top, depth=height, matrix=mat,
    )
    verts = set(ret["verts"])
    for f in bm.faces:
        if all(v in verts for v in f.verts):
            f.material_index = mat_idx


def add_tube(bm, cx, cy, z0, z1, r_outer, r_inner, segs=48, mat_idx=0):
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
            bm.faces.new(quad).material_index = mat_idx


def add_lathe_profile(bm, cx, cy, profile_rz, segs=48, mat_idx=0, closed_profile=False):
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

    pairs = [(k, k + 1) for k in range(len(rings) - 1)]
    if closed_profile:
        pairs.append((len(rings) - 1, 0))

    for k0, k1 in pairs:
        r0, r1 = rings[k0], rings[k1]
        if len(r0) == 1 and len(r1) == 1:
            continue
        elif len(r0) == 1:
            c = r0[0]
            for i in range(segs):
                bm.faces.new((c, r1[(i + 1) % segs], r1[i])).material_index = mat_idx
        elif len(r1) == 1:
            c = r1[0]
            for i in range(segs):
                bm.faces.new((r0[i], r0[(i + 1) % segs], c)).material_index = mat_idx
        else:
            for i in range(segs):
                j = (i + 1) % segs
                bm.faces.new((r0[i], r0[j], r1[j], r1[i])).material_index = mat_idx


def add_hex_bolt(bm, x, y, z, rot_euler=(0, 0, 0), mat_socket=1, mat_head=2):
    """CNC countersunk M3 fastener with catchlight counterbore lip, socket head cap screw, and dark inner Allen bore."""
    rot = Euler(rot_euler, 'XYZ').to_matrix().to_4x4()
    base = Matrix.Translation((x, y, z)) @ rot
    r_lip = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=20, radius1=0.037, radius2=0.035, depth=0.004, matrix=base @ Matrix.Translation((0, 0, -0.001)))
    v_lip = set(r_lip["verts"])
    for f in bm.faces:
        if all(v in v_lip for v in f.verts):
            f.material_index = mat_head
    r1 = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=18, radius1=0.031, radius2=0.031, depth=0.007, matrix=base @ Matrix.Translation((0, 0, 0.0005)))
    v1 = set(r1["verts"])
    for f in bm.faces:
        if all(v in v1 for v in f.verts):
            f.material_index = mat_socket
    r2 = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=18, radius1=0.023, radius2=0.021, depth=0.006, matrix=base @ Matrix.Translation((0, 0, 0.0045)))
    v2 = set(r2["verts"])
    for f in bm.faces:
        if all(v in v2 for v in f.verts):
            f.material_index = mat_head
    r3 = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=6, radius1=0.0115, radius2=0.0115, depth=0.0022, matrix=base @ Matrix.Translation((0, 0, 0.0072)))
    v3 = set(r3["verts"])
    for f in bm.faces:
        if all(v in v3 for v in f.verts):
            f.material_index = mat_socket


def add_shared_dock_hardware(bm, mat_obs=1, mat_steel=2, mat_gold=3):
    """Exact M3 front/top corner hex bolts + left magnetic pogo-pin coupler matching TP-V1."""
    # Front face M3 hex bolts (exact z = 0.38, 0.21 matching TP-V1 front line!)
    for bx in (-0.49, 0.49):
        for bz in (0.38, 0.21):
            add_hex_bolt(bm, bx, -1.602, bz, (math.pi * 0.5, 0, 0), mat_socket=mat_obs, mat_head=mat_steel)

    # Top deck 4 corner M3 hex bolts (exact y = ±1.46 matching TP-V1!)
    for bx in (-0.51, 0.51):
        for by in (-1.46, 1.46):
            add_hex_bolt(bm, bx, by, DECK_TOP_Z + 0.001, (0, 0, 0), mat_socket=mat_obs, mat_head=mat_steel)

    # Left-side recessed magnetic pogo-pin dock channel (bridges 6.5mm air gap to TP-V1)
    add_box(bm, -0.642, 0.0, 0.295, 0.044, 2.86, 0.270, mat_idx=mat_obs)
    # 2 stainless steel alignment coupling pins (exact z = 0.310, y = ±0.95 matching TP-V1!)
    for py in (-0.95, 0.95):
        add_cylinder(bm, -0.665, py, 0.310, 0.028, 0.028, 0.068, segs=20, mat_idx=mat_steel, rot_euler=(0, math.pi * 0.5, 0))
    # 4 spring-loaded gold pogo pins (MAT_Brass_Gold)
    for py in (-0.36, -0.12, 0.12, 0.36):
        add_cylinder(bm, -0.668, py, 0.295, 0.014, 0.014, 0.064, segs=16, mat_idx=mat_gold, rot_euler=(0, math.pi * 0.5, 0))


def finalize_mesh(
    name: str, bm, materials: list, col, parent=None,
    loc=(0.0, 0.0, 0.0), bevel_width=0.003, bevel_segs=3, weighted_normal=True, smooth=True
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
    col.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = (0.0, 0.0, 0.0)
    obj.scale = (1.0, 1.0, 1.0)
    if parent is not None:
        obj.parent = parent
    if bevel_width > 0.0:
        bev = obj.modifiers.new(name="Bevel", type='BEVEL')
        bev.width = bevel_width
        bev.segments = bevel_segs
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


def build_shared_feet_and_trim(prefix: str, mats, col, root):
    # 1. Stepped Sorbothane feet (flush at z = 0.0) + dark lower structural floor
    bm_f = bmesh.new()
    for fy in (-1.18, 1.18):
        rubber_profile = [
            (0.0,   0.000),
            (0.228, 0.000),
            (0.232, 0.008),
            (0.220, 0.024),
            (0.206, 0.028),
            (0.206, 0.048),
            (0.0,   0.048),
        ]
        add_lathe_profile(bm_f, 0.0, fy, rubber_profile, segs=36, mat_idx=0)
        collar_profile = [
            (0.205, 0.046),
            (0.236, 0.046),
            (0.238, 0.054),
            (0.232, 0.062),
            (0.180, 0.062),
            (0.180, 0.046),
        ]
        add_lathe_profile(bm_f, 0.0, fy, collar_profile, segs=36, mat_idx=1, closed_profile=True)
    # Dark obsidian lower base tray tucked cleanly inside orange lower trim
    add_rounded_box(bm_f, 0.0, 0.0, 0.062, 0.145, 1.12, 3.02, radius=0.04, segs=6, mat_idx=0)
    finalize_mesh(f"{prefix}_feet", bm_f, [mats["obsidian"], mats["steel"]], col, parent=root, bevel_width=0.002, bevel_segs=2)

    # 2. Signature thin lower perimeter trim + right-edge bumper rail (exact match to TP-V1 orange_trim!)
    bm_t = bmesh.new()
    add_open_rounded_frame(bm_t, 0.0, 0.0, 0.060, 0.126, 1.24, 3.14, radius=0.045, wall=0.095, segs=6, mat_idx=0)
    add_rounded_box(bm_t, 0.6425, 0.0, 0.132, 0.458, 0.088, 3.04, radius=0.030, segs=6, mat_idx=0)
    finalize_mesh(f"{prefix}_trim", bm_t, [mats["orange"]], col, parent=root, bevel_width=0.0032, bevel_segs=4)


# ==============================================================================
# MODULE 1: TP-P1 VACUUM TUBE PREAMP (`tp-p1-tube.glb`)
# ==============================================================================

def build_tp_p1(mats, col, root_x=DOCK_X):
    root = bpy.data.objects.new("TP_P1_Root", None)
    root.empty_display_type = 'PLAIN_AXES'
    root.empty_display_size = 0.35
    col.objects.link(root)
    root.location = (root_x, 0.0, 0.0)

    build_shared_feet_and_trim("p1", mats, col, root)

    # Main CNC slab + recessed obsidian tube deck + sleek low-profile protective rings + dial collar
    bm = bmesh.new()
    # Exact 1.255 x 3.200 x 0.355 CNC aluminum slab (z = 0.125 .. 0.480)
    add_rounded_box(bm, 0.0, 0.0, SLAB_Z0, DECK_TOP_Z, SLAB_SX, SLAB_SY, radius=CORNER_R, segs=6, mat_idx=0)

    # Recessed matte obsidian top bay for dual compact vacuum tubes (rear half: y = +0.56, sy = 1.54)
    bay_y = 0.56
    add_rounded_box(bm, 0.0, bay_y, DECK_TOP_Z - 0.004, DECK_TOP_Z + 0.010, 0.98, 1.54, radius=0.016, segs=4, mat_idx=1)
    # Fine CNC perimeter lip framing the tube bay
    add_open_rounded_frame(bm, 0.0, bay_y, DECK_TOP_Z + 0.006, DECK_TOP_Z + 0.018, 0.99, 1.55, radius=0.016, wall=0.022, segs=4, mat_idx=4)

    # Dual compact vacuum tube sockets, dark vertical anode plates & sleek low-profile protective halo rings
    tube_ys = (0.94, 0.18)  # rear (left/L) and front (right/R)
    for ty in tube_ys:
        # Machined dark anodized ceramic socket base + brushed stainless collar
        add_cylinder(bm, 0.0, ty, DECK_TOP_Z + 0.022, 0.215, 0.200, 0.028, segs=36, mat_idx=4)
        add_cylinder(bm, 0.0, ty, DECK_TOP_Z + 0.040, 0.175, 0.168, 0.014, segs=36, mat_idx=2)

        # Sleek low-profile minimalist machined protective halo ring (z = 0.655..0.675, neatly below tube dome top!)
        add_tube(bm, 0.0, ty, DECK_TOP_Z + 0.172, DECK_TOP_Z + 0.192, 0.212, 0.194, segs=48, mat_idx=4)
        # 2 crisp low-profile vertical side support struts anchoring halo ring cleanly into socket perimeter
        for sx in (-0.203, 0.203):
            add_cylinder(bm, sx, ty, DECK_TOP_Z + 0.105, 0.013, 0.012, 0.155, segs=14, mat_idx=4)
            add_cylinder(bm, sx, ty, DECK_TOP_Z + 0.182, 0.016, 0.016, 0.022, segs=14, mat_idx=2)

        # Internal slotted dark steel vertical anode plates + mica spacer discs + chrome getter ring
        for ax in (-0.068, 0.068):
            add_box(bm, ax, ty, DECK_TOP_Z + 0.185, 0.015, 0.115, 0.210, mat_idx=4)
        add_cylinder(bm, 0.0, ty, DECK_TOP_Z + 0.295, 0.110, 0.110, 0.007, segs=24, mat_idx=2)
        add_cylinder(bm, 0.0, ty, DECK_TOP_Z + 0.078, 0.110, 0.110, 0.007, segs=24, mat_idx=2)
        add_tube(bm, 0.0, ty, DECK_TOP_Z + 0.335, DECK_TOP_Z + 0.345, 0.065, 0.052, segs=24, mat_idx=2)

    # Front Gain Dial Recessed Collar & Radial Calibration Scale (y = -0.78)
    dial_y = -0.78
    add_cylinder(bm, 0.0, dial_y, DECK_TOP_Z + 0.008, 0.345, 0.335, 0.018, segs=48, mat_idx=1)
    # 11 crisp machined calibration tick marks around the dial perimeter
    for k in range(11):
        ang = math.radians(225 - k * 27)
        tx = math.cos(ang) * 0.385
        ty = dial_y + math.sin(ang) * 0.385
        add_box(bm, tx, ty, DECK_TOP_Z + 0.002, 0.036 if k in (0, 5, 10) else 0.022, 0.009, 0.005, mat_idx=1, rot_euler=(0, 0, ang))
    # Warm amber pilot bias LED pip
    add_cylinder(bm, -0.36, -0.34, DECK_TOP_Z + 0.007, 0.024, 0.022, 0.010, segs=16, mat_idx=1)
    add_cylinder(bm, -0.36, -0.34, DECK_TOP_Z + 0.011, 0.016, 0.016, 0.008, segs=16, mat_idx=5)

    add_shared_dock_hardware(bm, mat_obs=1, mat_steel=2, mat_gold=3)

    finalize_mesh(
        "p1_chassis",
        bm,
        [mats["alu"], mats["obsidian"], mats["steel"], mats["gold"], mats["dark_metal"], mats["led_orange"]],
        col,
        parent=root,
        bevel_width=0.0032,
        bevel_segs=4,
    )

    # Separate Named Tube Glass Meshes (`tube_glass_l`, `tube_glass_r`) & Emissive Filaments (`tube_filament_l`, `tube_filament_r`)
    for suffix, ty in (("l", tube_ys[0]), ("r", tube_ys[1])):
        # Compact low-profile vacuum glass envelope (r = 0.138, top dome at local z = +0.375 -> world z = 0.855)
        bm_g = bmesh.new()
        glass_profile = [
            (0.138, 0.000),
            (0.138, 0.255),
            (0.134, 0.285),
            (0.120, 0.315),
            (0.095, 0.342),
            (0.058, 0.362),
            (0.020, 0.372),
            (0.010, 0.392),
            (0.000, 0.398),
        ]
        add_lathe_profile(bm_g, 0.0, 0.0, glass_profile, segs=40, mat_idx=0)
        finalize_mesh(
            f"tube_glass_{suffix}",
            bm_g,
            [mats["tube_glass"]],
            col,
            parent=root,
            loc=(0.0, ty, DECK_TOP_Z + 0.046),
            bevel_width=0.0,
            weighted_normal=False,
        )

        # Bright glowing amber inner filament core + upper/lower cathode heater glow
        bm_fil = bmesh.new()
        add_cylinder(bm_fil, 0.0, 0.0, 0.140, 0.032, 0.028, 0.220, segs=18, mat_idx=0)
        add_cylinder(bm_fil, 0.0, 0.0, 0.032, 0.048, 0.042, 0.024, segs=18, mat_idx=0)
        # Upper filament glow tip sphere
        ret = bmesh.ops.create_uvsphere(bm_fil, u_segments=14, v_segments=10, radius=0.026, matrix=Matrix.Translation((0, 0, 0.262)))
        for f in bm_fil.faces:
            f.material_index = 0
        finalize_mesh(
            f"tube_filament_{suffix}",
            bm_fil,
            [mats["tube_filament"]],
            col,
            parent=root,
            loc=(0.0, ty, DECK_TOP_Z + 0.046),
            bevel_width=0.0,
            weighted_normal=False,
        )

    # Separate Named CNC Knurled Gain Dial (`p1_gain_dial`) with 48 knurl flutes, concentric machined crown grooves & radial UV
    bm_d = bmesh.new()
    dial_profile = [
        (0.0,   0.000),
        (0.268, 0.000),
        (0.264, 0.092),
        (0.246, 0.106),
        (0.220, 0.106),
        (0.215, 0.104),
        (0.185, 0.106),
        (0.180, 0.1045),
        (0.145, 0.106),
        (0.0,   0.106),
    ]
    add_lathe_profile(bm_d, 0.0, 0.0, dial_profile, segs=64, mat_idx=0)
    # 48 crisp linear CNC perimeter knurl flutes around dial barrel
    for k in range(48):
        a = (k / 48.0) * math.tau
        add_box(bm_d, math.cos(a) * 0.267, math.sin(a) * 0.267, 0.046, 0.0042, 0.0048, 0.080, mat_idx=0, rot_euler=(0, 0, a))
    # Brushed aluminum top crown cap with subtle concentric turned grooves
    crown_profile = [
        (0.232, 0.106),
        (0.228, 0.112),
        (0.205, 0.112),
        (0.200, 0.1105),
        (0.170, 0.112),
        (0.165, 0.1105),
        (0.0,   0.112),
    ]
    add_lathe_profile(bm_d, 0.0, 0.0, crown_profile, segs=64, mat_idx=1)
    # Signature recessed #FF4D1A indicator notch bar
    add_box(bm_d, 0.0, 0.145, 0.1145, 0.022, 0.105, 0.008, mat_idx=2)

    uv_d = bm_d.loops.layers.uv.new("UVMap")
    for f in bm_d.faces:
        for loop in f.loops:
            co = loop.vert.co
            loop[uv_d].uv = ((co.x / 0.54) + 0.5, (co.y / 0.54) + 0.5)

    finalize_mesh(
        "p1_gain_dial",
        bm_d,
        [mats["dark_metal"], mats["steel"], mats["orange"]],
        col,
        parent=root,
        loc=(0.0, dial_y, DECK_TOP_Z + 0.016),
        bevel_width=0.002,
        bevel_segs=2,
    )

    return root


# ==============================================================================
# MODULE 2: TP-S1 MINIMALIST LOW-PROFILE MINI MONITOR (`tp-s1-monitor.glb`)
# ==============================================================================

def build_tp_s1(mats, col, root_x=DOCK_X):
    root = bpy.data.objects.new("TP_S1_Root", None)
    root.empty_display_type = 'PLAIN_AXES'
    root.empty_display_size = 0.35
    col.objects.link(root)
    root.location = (root_x, 0.0, 0.0)

    build_shared_feet_and_trim("s1", mats, col, root)

    # Quad-bridged CNC aluminum slab with TRUE circular recessed acoustic woofer bay (exact same height 0.480!)
    bm = bmesh.new()
    woofer_cx, woofer_cy = 0.0, -0.34
    well_r = 0.485
    z_well = DECK_TOP_Z - 0.052  # 0.428 recessed pocket depth

    # Combine uniform radial angles + exact outer rounded-corner arc angles for razor-sharp matching corners
    base_angles = [(i / 80.0) * math.tau for i in range(80)]
    for px, py in rounded_rect_2d_points(0.0, 0.0, SLAB_SX, SLAB_SY, CORNER_R, segs=6):
        a = math.atan2(py - woofer_cy, px - woofer_cx)
        if a < 0:
            a += math.tau
        base_angles.append(a)
    base_angles.sort()
    angles = []
    for a in base_angles:
        if not angles or abs(a - angles[-1]) > 0.008:
            angles.append(a)
    if angles and (math.tau - angles[-1] + angles[0]) < 0.008:
        angles.pop()

    n_seg = len(angles)
    outer_pts = []
    well_pts = []
    for a in angles:
        dx, dy = math.cos(a), math.sin(a)
        ox, oy = ray_hit_rounded_rect(woofer_cx, woofer_cy, dx, dy, 0.0, 0.0, SLAB_SX, SLAB_SY, CORNER_R)
        outer_pts.append((ox, oy))
        well_pts.append((woofer_cx + dx * well_r, woofer_cy + dy * well_r))

    v_out_bot = [bm.verts.new((x, y, SLAB_Z0)) for x, y in outer_pts]
    v_out_top = [bm.verts.new((x, y, DECK_TOP_Z)) for x, y in outer_pts]
    v_well_top = [bm.verts.new((x, y, DECK_TOP_Z)) for x, y in well_pts]
    v_well_bot = [bm.verts.new((x, y, z_well)) for x, y in well_pts]

    for i in range(n_seg):
        j = (i + 1) % n_seg
        # Outer anodized vertical wall
        bm.faces.new((v_out_bot[i], v_out_bot[j], v_out_top[j], v_out_top[i])).material_index = 0
        # Top CNC billet deck surface bridging perimeter to circular acoustic bay
        bm.faces.new((v_out_top[i], v_out_top[j], v_well_top[j], v_well_top[i])).material_index = 0
        # Recessed dark obsidian acoustic bay wall
        bm.faces.new((v_well_top[i], v_well_top[j], v_well_bot[j], v_well_bot[i])).material_index = 1

    # Cap bottom of slab + acoustic bay floor cleanly
    bm.faces.new(list(reversed(v_out_bot))).material_index = 0
    bm.faces.new(v_well_bot).material_index = 1

    # Concentric machined acoustic groove bezel + micro-ribbed surround roll + 4 M2 hex bolts inside circular bay
    bezel_profile = [
        (well_r, DECK_TOP_Z - 0.014),
        (well_r, DECK_TOP_Z + 0.004),
        (0.470,  DECK_TOP_Z + 0.004),
        (0.466,  DECK_TOP_Z + 0.0015),  # Concentric machined groove 1
        (0.456,  DECK_TOP_Z + 0.004),
        (0.448,  DECK_TOP_Z + 0.0015),  # Concentric machined groove 2
        (0.436,  DECK_TOP_Z + 0.004),
        (0.430,  DECK_TOP_Z - 0.004),
        (0.430,  DECK_TOP_Z - 0.014),
    ]
    add_lathe_profile(bm, woofer_cx, woofer_cy, bezel_profile, segs=64, mat_idx=4, closed_profile=True)
    # Sculpted multi-rib compliance surround roll (r = 0.365 .. 0.432)
    surround_profile = [
        (0.432, DECK_TOP_Z - 0.016),
        (0.424, DECK_TOP_Z - 0.005),
        (0.414, DECK_TOP_Z + 0.002),   # Outer compliance rib
        (0.402, DECK_TOP_Z - 0.0015),  # Micro-rib trough
        (0.390, DECK_TOP_Z + 0.0025),  # Inner compliance rib
        (0.378, DECK_TOP_Z - 0.006),
        (0.365, DECK_TOP_Z - 0.018),
        (0.432, DECK_TOP_Z - 0.018),
    ]
    add_lathe_profile(bm, woofer_cx, woofer_cy, surround_profile, segs=64, mat_idx=1, closed_profile=True)
    # 4 recessed stainless mounting bolts around acoustic trim ring
    for ang in (0.785, 2.356, 3.927, 5.498):
        add_hex_bolt(
            bm,
            woofer_cx + math.cos(ang) * 0.458,
            woofer_cy + math.sin(ang) * 0.458,
            DECK_TOP_Z + 0.004,
            (0, 0, 0),
            mat_socket=1,
            mat_head=2,
        )

    # Compact Offset Micro-Tweeter Bay (upper-left clean architectural balance: x = -0.14, y = +0.72)
    tw_x, tw_y = -0.14, 0.72
    add_cylinder(bm, tw_x, tw_y, DECK_TOP_Z + 0.002, 0.240, 0.232, 0.012, segs=48, mat_idx=1)
    # Brushed concentric waveguide bevel ring
    add_tube(bm, tw_x, tw_y, DECK_TOP_Z + 0.006, DECK_TOP_Z + 0.012, 0.222, 0.145, segs=48, mat_idx=4)
    # Signature thin #FF4D1A concentric acoustic phase ring
    add_tube(bm, tw_x, tw_y, DECK_TOP_Z + 0.008, DECK_TOP_Z + 0.014, 0.142, 0.125, segs=48, mat_idx=6)
    # Woven obsidian silk dome tweeter crown
    dome_profile = [
        (0.118, DECK_TOP_Z + 0.004),
        (0.110, DECK_TOP_Z + 0.022),
        (0.088, DECK_TOP_Z + 0.040),
        (0.052, DECK_TOP_Z + 0.052),
        (0.000, DECK_TOP_Z + 0.056),
    ]
    add_lathe_profile(bm, tw_x, tw_y, dome_profile, segs=36, mat_idx=1)

    # Minimalist Offset Knurled Micro Level Rotary Knob (x = +0.34, y = +0.62)
    kn_x, kn_y = 0.34, 0.62
    add_cylinder(bm, kn_x, kn_y, DECK_TOP_Z + 0.006, 0.132, 0.126, 0.012, segs=32, mat_idx=1)
    add_cylinder(bm, kn_x, kn_y, DECK_TOP_Z + 0.036, 0.108, 0.104, 0.056, segs=36, mat_idx=4)
    for k in range(28):
        ka = (k / 28.0) * math.tau
        add_box(bm, kn_x + math.cos(ka) * 0.107, kn_y + math.sin(ka) * 0.107, DECK_TOP_Z + 0.036, 0.004, 0.004, 0.044, mat_idx=4, rot_euler=(0, 0, ka))
    add_cylinder(bm, kn_x, kn_y, DECK_TOP_Z + 0.066, 0.095, 0.092, 0.006, segs=36, mat_idx=2)
    add_box(bm, kn_x, kn_y + 0.054, DECK_TOP_Z + 0.070, 0.014, 0.048, 0.005, mat_idx=6)

    # Tiny Recessed #FF4D1A Power Status LED Dot (x = +0.34, y = +1.08)
    add_cylinder(bm, 0.34, 1.08, DECK_TOP_Z + 0.004, 0.024, 0.022, 0.008, segs=16, mat_idx=1)
    add_cylinder(bm, 0.34, 1.08, DECK_TOP_Z + 0.008, 0.016, 0.016, 0.007, segs=16, mat_idx=5)

    # Subtle Rear Acoustic Louver Strip matching TP-V1 rear vent language (y = +1.36)
    add_rounded_box(bm, 0.0, 1.34, DECK_TOP_Z - 0.004, DECK_TOP_Z + 0.005, 0.78, 0.105, radius=0.012, segs=4, mat_idx=1)
    for k in range(12):
        add_box(bm, -0.33 + k * 0.060, 1.34, DECK_TOP_Z + 0.005, 0.022, 0.064, 0.005, mat_idx=4)

    # Minimalist Front-Edge Bass Reflex Micro Slot on lower front lip (y = -1.20)
    add_rounded_box(bm, 0.0, -1.16, DECK_TOP_Z - 0.004, DECK_TOP_Z + 0.006, 0.62, 0.078, radius=0.016, segs=4, mat_idx=1)

    add_shared_dock_hardware(bm, mat_obs=1, mat_steel=2, mat_gold=3)

    finalize_mesh(
        "s1_chassis",
        bm,
        [mats["alu"], mats["obsidian"], mats["steel"], mats["gold"], mats["dark_metal"], mats["led_orange"], mats["orange"]],
        col,
        parent=root,
        bevel_width=0.0032,
        bevel_segs=4,
    )

    # Separate Named Bass-Reactive Woofer Cone (`s1_woofer_cone`) with micro-ribbed compliance edge & dust cap seam
    bm_w = bmesh.new()
    cone_profile = [
        (0.372,  0.006),
        (0.364,  0.011),  # Outer micro-rib lip
        (0.352,  0.005),
        (0.338,  0.007),  # Secondary stiffening ring
        (0.280, -0.014),
        (0.210, -0.026),
        (0.148, -0.035),
        (0.134, -0.038),  # Crisp recessed dust-cap glue seam trench
        (0.124, -0.035),
        (0.115, -0.014),
        (0.088,  0.003),
        (0.048,  0.013),
        (0.000,  0.016),
    ]
    add_lathe_profile(bm_w, 0.0, 0.0, cone_profile, segs=64, mat_idx=0)
    # Crisp thin concentric #FF4D1A voice-coil hairline ring nestled inside dust-cap seam
    add_tube(bm_w, 0.0, 0.0, -0.035, -0.029, 0.138, 0.125, segs=64, mat_idx=1)

    uv_w = bm_w.loops.layers.uv.new("UVMap")
    for f in bm_w.faces:
        for loop in f.loops:
            co = loop.vert.co
            loop[uv_w].uv = ((co.x / 0.76) + 0.5, (co.y / 0.76) + 0.5)

    finalize_mesh(
        "s1_woofer_cone",
        bm_w,
        [mats["obsidian"], mats["orange"]],
        col,
        parent=root,
        loc=(woofer_cx, woofer_cy, DECK_TOP_Z - 0.022),
        bevel_width=0.0,
        weighted_normal=True,
    )

    return root


def main():
    # Open existing TP-V1 scene so TP_V1_Root and Studio_Preview lighting sit right next to our modules!
    bpy.ops.wm.open_mainfile(filepath=r"C:\yusha\tpv1\blender\tp-v1.blend")
    mats = ensure_materials()

    col_p1 = get_or_reset_collection("TP_P1_Asset")
    col_s1 = get_or_reset_collection("TP_S1_Asset")

    # Place TP-P1 docked right at x=2.9925 and TP-S1 right next to it at x=4.34 for side-by-side comparison!
    build_tp_p1(mats, col_p1, root_x=DOCK_X)
    build_tp_s1(mats, col_s1, root_x=DOCK_X + 1.36)

    bpy.context.view_layer.update()
    print("BUILT TP-P1 & TP-S1 SUCCESSFULLY")
    for cname in ("TP_P1_Asset", "TP_S1_Asset"):
        col = bpy.data.collections[cname]
        print(f"Collection {cname}: {[o.name for o in col.objects]}")


main()
