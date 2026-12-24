"""Render website stills from the same cached geometry as the interactive model.
Run in the web directory with bpy 4.3 and numpy. See README.md.
"""
import sys,json,os
from pathlib import Path
import bpy
import numpy as np
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
source,out=map(Path,sys.argv[1:3])
width=int(sys.argv[3])
samples=int(sys.argv[4])
out.mkdir(exist_ok=True,parents=True)
# name, assembly, target in metres, cameraward vector, vertical span, aspect ratio
views=[
 ('SophiRobot-V2','robot',(0,.00,.893),(.29,-1,.055),2.10,.8),
 ('lift','lift',(.11,.035,1.319),(1.55,-1,.34),.863,1.06),
 ('chassis','base',(0,0,.09),(.75,-1,-.91),1.02,1.26),
 ('assembly','assembly',(.39,.042,1.38),(.53,-1,.48),.63,1.11),
 ('rear','rear',(0,.03,.89),(-.18,1,.16),2.12,.8)
]
def render(view):
    name,kind,target,direction,span,aspect=view
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc=bpy.context.scene
    sc.render.engine='CYCLES'
    sc.cycles.samples=samples
    sc.cycles.use_denoising=True
    sc.cycles.max_bounces=5
    sc.cycles.diffuse_bounces=2
    sc.cycles.glossy_bounces=3
    sc.cycles.sample_clamp_indirect=4
    sc.render.film_transparent=True
    sc.render.resolution_percentage=100
    sc.render.resolution_x=width
    sc.render.resolution_y=round(width/aspect)
    sc.render.image_settings.file_format='PNG'
    sc.render.image_settings.color_mode='RGBA'
    sc.render.filepath=str((out/(name+'.png')).resolve())
    sc.view_settings.view_transform='Khronos PBR Neutral'
    sc.view_settings.exposure=-.48
    sc.world=bpy.data.worlds.new('Studio')
    sc.world.use_nodes=True
    sc.world.node_tree.nodes.get('Background').inputs['Color'].default_value=(.57,.62,.72,1)
    sc.world.node_tree.nodes.get('Background').inputs['Strength'].default_value=.46
    mats={}
    def material(color,r,m):
        key=(*color,r,m)
        if key in mats: return mats[key]
        mat=bpy.data.materials.new(name='finish')
        mat.use_nodes=True
        node=mat.node_tree.nodes.get('Principled BSDF')
        node.inputs['Base Color'].default_value=(*color,1.)
        node.inputs['Metallic'].default_value=m
        node.inputs['Roughness'].default_value=r*.86
        mats[key]=mat
        return mat
    with open(source/(kind+'.bin'),'rb') as f:
        for label,num,nidx,color,r,m in json.loads((source/(kind+'.json')).read_text())['parts']:
            v=np.fromfile(f,dtype='<f4',count=3*num).reshape(-1,3)
            normals=np.fromfile(f,dtype='<f4',count=3*num).reshape(-1,3)
            idx=np.fromfile(f,dtype='<u4',count=nidx).reshape(-1,3)
            mesh=bpy.data.meshes.new(label)
            mesh.from_pydata(v.tolist(),[],idx.tolist())
            mesh.update()
            mesh.polygons.foreach_set('use_smooth',np.ones(len(idx),dtype=bool))
            mesh.normals_split_custom_set_from_vertices(normals.tolist())
            mesh.materials.append(material(color,r,m))
            ob=bpy.data.objects.new(label,mesh)
            sc.collection.objects.link(ob)
    if name in ['SophiRobot-V2','rear']:
        bpy.ops.mesh.primitive_plane_add(size=100, location=(0,0,-.0002))
        floor=bpy.context.object
        floor.is_shadow_catcher=True
        floor.data.materials.append(material([.73,.76,.82],.64,.01))
    target=Vector(target)
    def light(pos,energy,w,h,color):
        bpy.ops.object.light_add(type='AREA',location=pos)
        ob=bpy.context.object
        ob.data.energy=energy
        ob.data.color=color
        ob.data.shape='RECTANGLE'
        ob.data.size=w
        ob.data.size_y=h
        ob.rotation_euler=(Vector((0,0,.78))-ob.location).to_track_quat('-Z','Y').to_euler()
    light((-1.7,-2.5,3.6),200,2.1,2.5,(1,.965,.925))
    light((1.8,1.1,2.7),142,1,2.4,(.8,.89,1))
    light((-.8,1.7,2),88,.38,2.5,(1,1,1))
    light((2.6,-1.95,1.5),105,1.5,2.9,(.92,.96,1))
    light((0,.1,4.1),110,2,2,(1,1,1))
    bpy.ops.object.camera_add()
    cam=sc.camera=bpy.context.object
    cam.data.lens=82
    cam.data.sensor_fit='VERTICAL'
    cam.data.sensor_height=32
    cam.location=target+Vector(direction).normalized()*(span*cam.data.lens/cam.data.sensor_height)
    cam.rotation_euler=(target-cam.location).to_track_quat('-Z','Y').to_euler()
    bpy.context.view_layer.update()
    if name=='SophiRobot-V2':
        for p in [(.052,-.085,1.77),(.21,-.04,1.38),(.302,-.23,.15)]:
            n=world_to_camera_view(sc,cam,Vector(p))
            print('pin',p,round(n.x,4),round(1-n.y,4),flush=True)
    bpy.ops.render.render(write_still=True)
    print('done',name,flush=True)
for view in views:
    if (source/(view[1]+'.json')).exists() and (not sys.argv[5:] or view[0] in sys.argv[5:]):
        render(view)

