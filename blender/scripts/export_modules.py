import bpy
import os

os.makedirs(r"C:\yusha\tpv1\public\models", exist_ok=True)
os.makedirs(r"C:\yusha\tpv1\blender", exist_ok=True)

# 1. Save full side-by-side source .blend (TP-V1 + TP-P1 + TP-S1 + Studio_Preview)
blend_path = r"C:\yusha\tpv1\blender\tp-v1-modules.blend"
bpy.ops.wm.save_as_mainfile(filepath=blend_path)
print("SAVED BLEND:", blend_path)


def export_module(collection_name: str, root_name: str, glb_path: str):
    root = bpy.data.objects[root_name]
    saved_loc = root.location.copy()
    # Export cleanly centered at world (0, 0, 0) flush with feet at Z=0 (-> Y=0 in Three.js)
    root.location = (0.0, 0.0, 0.0)
    bpy.context.view_layer.update()

    bpy.ops.object.select_all(action='DESELECT')
    col = bpy.data.collections[collection_name]
    for obj in col.objects:
        obj.hide_viewport = False
        obj.hide_render = False
        obj.select_set(True)
    bpy.context.view_layer.objects.active = root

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
    print(f"EXPORTED {glb_path} ({size_kb:.1f} KB)")

    # Restore side-by-side preview placement
    root.location = saved_loc
    bpy.context.view_layer.update()


export_module("TP_P1_Asset", "TP_P1_Root", r"C:\yusha\tpv1\public\models\tp-p1-tube.glb")
export_module("TP_S1_Asset", "TP_S1_Root", r"C:\yusha\tpv1\public\models\tp-s1-monitor.glb")
