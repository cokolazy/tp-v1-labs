import bpy
import os

os.makedirs(r"C:\yusha\tpv1\public\models", exist_ok=True)
os.makedirs(r"C:\yusha\tpv1\blender", exist_ok=True)

# 1. Save full source .blend (with Studio_Preview collection intact for easy studio re-renders!)
blend_path = r"C:\yusha\tpv1\blender\tp-v1.blend"
bpy.ops.wm.save_as_mainfile(filepath=blend_path)
print("SAVED BLEND:", blend_path)

# 2. Select ONLY TP_V1_Asset collection objects for clean GLB export (zero preview lights/floor/cameras)
bpy.ops.object.select_all(action='DESELECT')
col_asset = bpy.data.collections["TP_V1_Asset"]
for obj in col_asset.objects:
    obj.hide_viewport = False
    obj.hide_render = False
    obj.select_set(True)
bpy.context.view_layer.objects.active = bpy.data.objects["TP_V1_Root"]

glb_path = r"C:\yusha\tpv1\public\models\tp-v1.glb"
bpy.ops.export_scene.gltf(
    filepath=glb_path,
    use_selection=True,
    export_format='GLB',
    export_yup=True,
    export_apply=True,
    export_texcoords=True,
    export_normals=True,
    export_materials='EXPORT',
    export_cameras=False,
    export_lights=False,
    export_draco_mesh_compression_enable=True,
    export_draco_mesh_compression_level=6,
)
size_kb = os.path.getsize(glb_path) / 1024.0
print(f"EXPORTED GLB: {glb_path} ({size_kb:.1f} KB)")
