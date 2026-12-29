"""blender -b -P people.py -- <in.glb> <out.glb>: keep only the rigged person, drop the giant textures"""
import bpy, sys
i, o = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=i)
for x in list(bpy.data.objects):
    if x.type == 'MESH' and not x.vertex_groups: bpy.data.objects.remove(x)
for x in bpy.data.objects:
    if x.type == 'MESH': x.data.materials.clear(); x.data.materials.append(bpy.data.materials.new('ink')); x.name = 'body'
bpy.ops.export_scene.gltf(filepath=o, export_animations=False, export_lights=False, export_cameras=False)
