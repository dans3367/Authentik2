import bpy as b, numpy as np, os
from math import *
from mathutils import Vector
b.ops.wm.read_factory_settings(use_empty=True)
s=b.context.scene
root=os.path.dirname(__file__)+'/'
def p(x,y,z):return ((x-640)/100,(640-y)/100,z/100)
def mat(name,c,r=.76,felt=True):
 m=b.data.materials.new(name);m.use_nodes=True;m.diffuse_color=(*c,1)
 n=m.node_tree.nodes;l=m.node_tree.links.new;bs=n.get('Principled BSDF');bs.inputs['Base Color'].default_value=(*c,1);bs.inputs['Roughness'].default_value=r
 if felt:
  bs.inputs['Sheen Weight'].default_value=.09
  t=n.new('ShaderNodeTexNoise');t.location=(-550,0);t.inputs['Scale'].default_value=36;t.inputs['Detail'].default_value=3
  h=n.new('ShaderNodeBump');h.location=(-255,0);h.inputs['Strength'].default_value=.52;h.inputs['Distance'].default_value= .055;l(t.outputs['Fac'],h.inputs['Height']);l(h.outputs[0],bs.inputs['Normal'])
 return m
gold=mat('Marigold',(1,.435,.004));purple=mat('Orchid',(.51,.235,.52));ink=mat('Plum',(.065,.009,.084));brown=mat('Tortoiseshell',(.072,.021,.01),.28,False);eye=mat('Espresso',(.022,.006,.003),.23,False);white=mat('Glint',(1,.96,.9),.3,False);paper=mat('Vanilla',(1,.797,.59));pink=mat('Rose',(.98,.43,.52));red=mat('Coral',(.95,.087,.065));thread=mat('Floss',(1,.67,.75))
def group(name):
 global col
 print(name,flush=True)
 col=b.data.collections.new(name);s.collection.children.link(col)
def finish(o,m):
 col.objects.link(o)
 for c in list(o.users_collection):
  if c!=col:c.objects.unlink(o)
 o.data.materials.append(m)
 if o.type=='MESH':
  for f in o.data.polygons:f.use_smooth=True
 return o
def ball(name,x,y,z,a,d,e,m,rot=0):
 b.ops.mesh.primitive_uv_sphere_add(segments=64,ring_count=40,location=p(x,y,z));o=b.context.object;o.name=name;o.scale=(a/100,d/100,e/100);o.rotation_euler.z=radians(rot);b.ops.object.transform_apply(location=False,rotation=False,scale=True);return finish(o,m)
def mesh(name,v,f,m):
 me=b.data.meshes.new(name);me.from_pydata(v,[],f);me.update();return finish(b.data.objects.new(name,me),m)
def line(name,pts,w,m,closed=False,soft=True):
 c=b.data.curves.new(name,'CURVE');c.dimensions='3D';c.bevel_depth=w/100;c.bevel_resolution=5;c.use_fill_caps=True;c.resolution_u=16
 a=c.splines.new('BEZIER');a.bezier_points.add(len(pts)-1);a.use_cyclic_u=closed
 for q,t in zip(a.bezier_points,pts):q.co=p(*t);q.handle_left_type=q.handle_right_type='AUTO' if soft else 'VECTOR'
 return finish(b.data.objects.new(name,c),m)
def smooth(A,k):
 A=np.array(A)
 for i in range(k):
  B=np.roll(A,-1,axis=0);A=np.stack((.75*A+.25*B,.25*A+.75*B),1).reshape(-1,2)
 return A
def cushion(name,A,z,h,m,k=3,profile=None):
 A=smooth(A,k);C=A.mean(0);N=len(A);v=[];f=[]
 for j,(r,t) in enumerate(profile or [(.55,-1),(.92,-.94),(1,0),(.96,.84),(.86,1)]):
  v.extend(p(x,y,z+h*t) for x,y in C+r*(A-C))
  if j:
   for i in range(N):
    a=j*N+i;d=j*N+(i+1)%N;f.append((a-N,a,d,d-N))
 f.extend([tuple(range(N)),tuple(reversed(range(j*N,(j+1)*N)))])
 o=mesh(name,v,f,m);b.context.view_layer.objects.active=o
 mod=o.modifiers.new('Padded edges','SUBSURF');mod.levels=2;b.ops.object.modifier_apply(modifier=mod.name)
 return o
group('01 • Sunshine')
body=cushion('Star',[(595,95),(778,144),(867,383),(1110,376),(1176,539),(953,710),(982,948),(836,1105),(584,1035),(510,1020),(303,1071),(253,931),(341,710),(104,543),(145,346),(300,315),(430,341),(478,206)],0,244,gold,3,[(.14,-1),(.6,-.9),(.87,-.63),(1,-.32),(1.025,0),(1,.32),(.87,.63),(.6,.9),(.32,.99),(.12,1)])
ball('Skipping foot',391,1034,118,124,92,111,gold,-27)
ball('Foot',710,1112,5,110,92,99,gold)
group('02 • Expression')
def depth(x,y):
 hit,loc,*_=body.ray_cast(Vector(p(x,y,500)),Vector((0,0,-1)))
 return loc.z*100 if hit else 0
for x,y,u,v in [(508,505,544,512),(772,531,747,539)]:
 line('Round frames',[(x+95*cos(t),y+93*sin(t),275) for t in np.arange(12)*pi/6],8.7,brown,True)
 ball('Eye',u,v,depth(u,v),21,32,16,eye,-9);ball('Catchlight',u,v-17,depth(u,v)+14,5,5,3,white)
line('Bridge',[(600,503,275),(643,493,275),(680,512,275)],8,brown)
for x,y,t in [(414,497,-1),(864,544,1)]:
 line('Temple',[(x,y,275),(x+t*42,y+4,238),(x+t*66,y+13,145)],11,brown)
sm=[(601,581),(612,597),(633,604),(653,601),(666,589)]
line('Smile',[(x,y,depth(x,y)+3) for x,y in sm],6,eye)
for x,y in sm[::4]:ball('Dimple',x,y,depth(x,y)+3,6,6,6,eye)
# diffuse blush
face=gold.copy();body.data.materials[0]=face;n=face.node_tree.nodes;l=face.node_tree.links.new
pos=n.new('ShaderNodeNewGeometry')
prev=None
for x,y in [(475,562),(800,592)]:
 d=n.new('ShaderNodeVectorMath');d.operation='DISTANCE';d.inputs[1].default_value=p(x,y,depth(x,y));l(pos.outputs['Position'],d.inputs[0])
 mix=n.new('ShaderNodeMapRange');mix.interpolation_type='SMOOTHERSTEP';mix.inputs[2].default_value=.57;mix.inputs[3].default_value=.72;mix.inputs[4].default_value=0;l(d.outputs[1],mix.inputs[0])
 a=n.new('ShaderNodeMixRGB');l(mix.outputs[0],a.inputs[0]);a.inputs[1].default_value=gold.diffuse_color;a.inputs[2].default_value=(1,.13,.036,1)
 if prev:l(prev,a.inputs[1])
 prev=a.outputs[0]
l(prev,n.get('Principled BSDF').inputs['Base Color'])
group('03 • Sleepy beret')
hat=ball('Beret',733,215,44,245,103,174,purple,-28)
for v in hat.data.vertices:
 x,y,z=v.co;v.co*= (abs(x/2.45)**3+(y/1.03)**2+ (z/1.74)**2)**(-.4)
ball('Pom',784,98,54,44,45,42,purple)
b.context.view_layer.update()
def stitch(x,y):
 v=hat.matrix_world.inverted() @ Vector(p(x,y,500))
 hit,pt,*_=hat.ray_cast(v,Vector((0,0,-1)))
 return (x,y,pt.z*100+46)
for i in range(8):
 line('Embroidered Z',[stitch(x+i,y+i) for a,d in zip([(775,185),(847,172),(774,235)],[(847,172),(774,235),(855,218)]) for x,y in np.linspace(a,d,14)],3,ink,False,False)
group('04 • Mailbag')
line('Shoulder strap',[(305,596,160),(438,694,226),(603,780,247),(759,853,222)],24,purple)
cushion('Pouch',[(706,818),(1039,737),(1105,978),(1027,1031),(755,1089)],153,120,purple)
line('Binding',[(731,907,277),(753,822,281),(802,811,272),(994,769,225),(1063,864,232)],17,purple)
def letter(x,y,z,scale,ang,seal):
 def at(a,d,h):
  t=radians(ang);return (x+scale*(a*cos(t)+d*sin(t)),y+scale*(d*cos(t)-a*sin(t)),z+scale*h)
 def panel(name,A,h,w,m):
  return cushion(name,[at(a,d,0)[:2] for a,d in A],z+h*scale,w*scale,m,2)
 def rect(a,d):return [(-a,-d),(-a+34,-d),(a-34,-d),(a,-d),(a,d),(a-34,d),(-a+34,d),(-a,d)]
 panel('Envelope',rect(147,100),0,12,paper)
 panel('Fold',[(-145,96),(-120,71),(0,-27),(120,71),(145,96),(102,96),(-102,96)],13,5,paper)
 panel('Flap',[(-145,-97),(-90,-97),(90,-97),(145,-97),(114,-74),(8,13),(-8,13),(-114,-74)],21,6,paper)
 if seal:
  A=[(16*sin(t)**3*2.6,11-2.3*(13*cos(t)-5*cos(2*t)-2*cos(3*t)-cos(4*t))) for t in np.arange(64)*pi/32]
  panel('Heart seal',A,32,13,red)
letter(951,859,283,.53,13,False)
cushion('Pocket',[(800,864),(926,893),(1062,826),(1098,963),(1010,998),(825,1025)],321,36,purple,3)
for x,y,a in [(830,892,100),(835,921,99),(842,949,110),(856,973,135),(880,986,166),(910,990,0),(939,987,8),(968,982,8),(997,977,12),(1026,970,17),(1051,957,40),(1064,933,83),(1064,906,96),(1058,878,102)]:
 ball('Running stitch',x,y,355,11,3,4,thread,a)
ball('Snap',967,950,361,24,24,15,pink)
group('05 • Delivery')
ball('Left sleeve',345,742,180,112,82,90,gold,12)
letter(245,651,301,1,5,True)
ball('Mitten',360,761,317,80,64,82,gold,17)
ball('Right sleeve',901,737,212,83,76,78,gold,30)
ball('Mitten',835,761,292,83,70,102,gold,23)
group('06 • Studio')
def aim(o):o.rotation_euler=(-o.location).to_track_quat('-Z','Y').to_euler()
for name,loc,w,size,c in [('Softbox',(-5,7,9),1450,6,(1,.86,.72)),('Fill',(6,3,7),920,6,(.91,.88,1)),('Halo',(-4,6,-3),2100,5,(1,.93,.84)),('Bounce',(-2,-6,5),340,5,(1,.73,.54))]:
 a=b.data.lights.new(name,'AREA');a.energy=w;a.shape='DISK';a.size=size;a.color=c;o=b.data.objects.new(name,a);col.objects.link(o);o.location=loc;aim(o)
cam=b.data.cameras.new('Portrait');cam.type='ORTHO';cam.ortho_scale=12.8;s.camera=b.data.objects.new('Portrait',cam);col.objects.link(s.camera);s.camera.location=(0,0,20)
s.world=b.data.worlds.new('Cream');s.world.color=(.45,.38,.36)
s.render.engine='CYCLES';s.cycles.samples=32;s.cycles.max_bounces=3;s.cycles.use_denoising=True;s.render.film_transparent=True;s.render.resolution_percentage=100;s.render.resolution_x=s.render.resolution_y=960
s.view_settings.view_transform='Standard'
s.view_settings.exposure=-.42
rng=np.random.default_rng(18)
def fuzz(o):
 me=o.data;me.calc_loop_triangles()
 V=np.array([v.co[:] for v in me.vertices]);T=V[np.array([f.vertices[:] for f in me.loop_triangles])]
 N=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]);w=np.linalg.norm(N,axis=1)
 count=int(w.sum()*245)
 idx=rng.choice(len(T),count,p=w/w.sum());n=N[idx]/w[idx,None]
 a=(T[idx]*rng.dirichlet([1,1,1],count)[:,:,None]).sum(1)
 side=np.cross(n,rng.normal(size=a.shape));side/=np.linalg.norm(side,axis=1)[:,None]
 tip=a+n*rng.uniform(.019,.055,(count,1))+np.cross(n,side)*.035
 base=a-n*.006
 verts=np.stack([base-side*.004,base+side*.004,tip],1).reshape(-1,3)
 obj=mesh('Nap • '+o.name,verts.tolist(),np.arange(count*3).reshape(-1,3).tolist(),o.data.materials[0])
 obj.matrix_world=o.matrix_world.copy();obj.parent=o;obj.matrix_parent_inverse=o.matrix_world.inverted();obj.display_type='BOUNDS';obj.hide_set(True)
b.context.view_layer.update()
for o in list(s.objects):
 if o.type=='MESH' and o.data.materials[0] in (gold,face,purple):fuzz(o)
for area in b.context.screen.areas:
 if area.type=='VIEW_3D':
  space=area.spaces.active;space.region_3d.view_perspective='CAMERA';space.overlay.show_overlays=False;space.shading.color_type='MATERIAL'
s.render.filepath='//Star Courier.png'
b.ops.object.select_all(action='DESELECT')
b.ops.wm.save_as_mainfile(filepath=root+'Star Courier.blend',compress=True)
b.ops.render.render(write_still=True)
