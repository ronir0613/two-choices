import bpy, sys, json, math
from pathlib import Path
args=sys.argv[sys.argv.index('--')+1:]
src=Path(args[0]).resolve(); out=Path(args[1]).resolve(); blend=Path(args[2]).resolve()
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.fbx(filepath=str(src))
meshes=[o for o in bpy.context.scene.objects if o.type=='MESH']; rigs=[o for o in bpy.context.scene.objects if o.type=='ARMATURE']
for o in bpy.context.scene.objects: o.select_set(False)
for o in meshes+rigs:o.select_set(True)
if rigs:bpy.context.view_layer.objects.active=rigs[0]
# rebuild material nodes with explicit 2K diffuse and normal images
texdir=src.parent/'tex'; stem='rp_claudia_rigged_002'
for m in meshes:
 for mat in m.data.materials:
  if not mat: continue
  mat.use_nodes=True; nt=mat.node_tree; bs=nt.nodes.get('Principled BSDF')
  if not bs: continue
  dif=texdir/f'{stem}_dif.jpg'; norm=texdir/f'{stem}_norm.jpg'
  if dif.exists():
   im=bpy.data.images.load(str(dif),check_existing=True); im.scale(2048,2048); im.filepath_raw=str(out.parent/'claudia-diffuse-2k.jpg');im.file_format='JPEG';im.save(); im.pack(); node=nt.nodes.new('ShaderNodeTexImage');node.image=im;nt.links.new(node.outputs['Color'],bs.inputs['Base Color'])
  if norm.exists():
   im=bpy.data.images.load(str(norm),check_existing=True); im.scale(2048,2048); im.filepath_raw=str(out.parent/'claudia-normal-2k.jpg');im.file_format='JPEG';im.save();im.pack(); node=nt.nodes.new('ShaderNodeTexImage');node.image=im; nm=nt.nodes.new('ShaderNodeNormalMap');nt.links.new(node.outputs['Color'],nm.inputs['Color']);nt.links.new(nm.outputs['Normal'],bs.inputs['Normal'])
out.parent.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=str(blend))
bpy.ops.export_scene.gltf(filepath=str(out),export_format='GLB',use_selection=True,export_skins=True,export_apply=False)
for o in meshes:o.select_set(False)
coords=[(o.matrix_world@v.co) for o in meshes for v in o.data.vertices]
mins=[min(v[i] for v in coords) for i in range(3)];maxs=[max(v[i] for v in coords) for i in range(3)]
print(json.dumps({'fbx':str(src),'meshes':len(meshes),'polygons':sum(len(m.data.polygons) for m in meshes),'armatures':[(r.name,len(r.data.bones)) for r in rigs],'bound_meshes':[bool(m.parent and m.parent.type=='ARMATURE') or bool(m.find_armature()) for m in meshes],'dimensions':[maxs[i]-mins[i] for i in range(3)],'materials':[m.name for o in meshes for m in o.data.materials if m],'textures':[(im.name,im.size[:]) for im in bpy.data.images]}))
