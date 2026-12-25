import bpy, os, sys, json
from pathlib import Path
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
root=Path(args[0] if args else '.renderpeople-source').resolve()
out=Path(args[1] if len(args)>1 else 'public/assets/characters/renderpeople').resolve()
models={'claudia':'rp_claudia_rigged_002_FBX/rp_claudia_rigged_002_yup_a.fbx','carla':'rp_carla_rigged_001_FBX/rp_carla_rigged_001_yup_a.fbx','eric':'rp_eric_rigged_001_FBX/rp_eric_rigged_001_yup_a.fbx'}
out.mkdir(parents=True,exist_ok=True)
for name,rel in models.items():
 bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
 src=root/rel
 bpy.ops.import_scene.fbx(filepath=str(src), automatic_bone_orientation=False)
 meshes=[o for o in bpy.context.scene.objects if o.type=='MESH']; rigs=[o for o in bpy.context.scene.objects if o.type=='ARMATURE']
 for m in meshes:
  for mat in m.data.materials:
   if not mat: continue
   mat.use_nodes=True; bs=mat.node_tree.nodes.get('Principled BSDF')
   if not bs: continue
   base=src.parent/'tex'/f'{src.stem.split("_yup_a")[0]}_dif.jpg'
   norm=src.parent/'tex'/f'{src.stem.split("_yup_a")[0]}_norm.jpg'
   if base.exists():
    im=bpy.data.images.load(str(base),check_existing=True); im.pack(); tex=mat.node_tree.nodes.new('ShaderNodeTexImage');tex.image=im;mat.node_tree.links.new(tex.outputs['Color'],bs.inputs['Base Color'])
   if norm.exists():
    im=bpy.data.images.load(str(norm),check_existing=True); im.pack(); tex=mat.node_tree.nodes.new('ShaderNodeTexImage');tex.image=im;n=bpy.data.nodes if False else mat.node_tree.nodes.new('ShaderNodeNormalMap');mat.node_tree.links.new(tex.outputs['Color'],n.inputs['Color']);mat.node_tree.links.new(n.outputs['Normal'],bs.inputs['Normal'])
 # Preserve the source rig and bind pose; seated posing is handled as an explicit follow-up asset task.
 bpy.ops.object.select_all(action='DESELECT')
 for o in meshes+rigs:o.select_set(True)
 if rigs:bpy.context.view_layer.objects.active=rigs[0]
 bpy.ops.export_scene.gltf(filepath=str(out/f'{name}.glb'),export_format='GLB',use_selection=True,export_skins=True,export_morph=True,export_apply=False)
 print(json.dumps({'character':name,'fbx':str(src),'meshes':len(meshes),'polygons':sum(len(m.data.polygons) for m in meshes),'armatures':[r.name for r in rigs],'bones':sum(len(r.data.bones) for r in rigs)}))
