import bpy as b,os,math,random,sys,numpy as np
from math import sin,cos,pi,radians,sqrt
from mathutils import Vector,Quaternion
s=b.context.scene;O=b.data.objects;M=b.data.materials
root=os.path.dirname(b.data.filepath)
random.seed(29);u=random.uniform
def group(n):
 global col
 col=b.data.collections.new(n);s.collection.children.link(col)
def mat(n,h,e=.12,r=.67):
 c=tuple((a/255/12.92 if a<11 else ((a/255+.055)/1.055)**2.4) for a in bytes.fromhex(h))+(1,)
 m=M.new(n);m.use_nodes=True;m.diffuse_color=c
 a=m.node_tree.nodes['Principled BSDF']
 a.inputs['Base Color'].default_value=tuple(x*(1-min(.95,e*.78)) for x in c[:3])+(1,)
 a.inputs['Emission Color'].default_value=c;a.inputs['Emission Strength'].default_value=e
 a.inputs['Roughness'].default_value=r;a.inputs['Specular IOR Level'].default_value=.2
 return m
def place(name,data,pos,parent=None,material=None):
 o=O.new(name,data);col.objects.link(o);o.parent=parent;o.location=pos
 if material:data.materials.append(material)
 return o
def empty(n,pos=(0,0,0),p=None):
 o=place(n,None,pos,p);o.empty_display_size=.4;return o
def mesh(n,v,f,m,loc,p):
 d=b.data.meshes.new(n);d.from_pydata(v,[],f);d.update();return place(n,d,loc,p,m)
def box(n,loc,dim,m,p=None,r=.04,angle=0):
 a,h,w=[i/2 for i in dim]
 o=mesh(n,[(x*a,y*h,z*w) for z in (-1,1) for x,y in [(-1,-1),(1,-1),(1,1),(-1,1)]],[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],m,loc,p)
 if r:
  mod=o.modifiers.new('Roundover','BEVEL');mod.width=r;mod.segments=3;mod.harden_normals=True
 o.rotation_euler.z=angle;return o
def orb(n,loc,scale,m,p=None,angle=0):
 N=24;K=14
 v=[(sin(pi*j/K)*cos(i*pi*2/N),sin(pi*j/K)*sin(i*pi*2/N),cos(pi*j/K)) for j in range(K+1) for i in range(N)]
 f=[(a,a+N,d+N,d) for j in range(K) for i in range(N) for a,d in [(j*N+i,j*N+(i+1)%N)]]
 o=mesh(n,v,f,m,loc,p);o.scale=scale;o.rotation_euler.z=angle
 for face in o.data.polygons:face.use_smooth=True
 return o
def stroke(n,pts,r,m,p=None,radii=None,z=0):
 c=b.data.curves.new(n,'CURVE');c.dimensions='3D';c.bevel_depth=r;c.bevel_resolution=3;c.use_fill_caps=True
 sp=c.splines.new('POLY');sp.points.add(len(pts)-1)
 for i,(q,t) in enumerate(zip(sp.points,pts)):
  q.co=(*(t if len(t)==3 else (*t,z)),1)
  if radii is not None:q.radius=radii[i]
 return place(n,c,(0,0,0),p,m)
def key(o,k,f,v):
 setattr(o,k,v);o.keyframe_insert(data_path=k,frame=f)
def sc(o,f,a):key(o,'scale',f,(a,a,a))
def arc(x,y,rx,ry,a,d,num=32):
 return [(x+rx*cos(t),y+ry*sin(t)) for t in np.linspace(a,d,num)]
def aim(o,target):o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
def sky(m,stops):
 t=m.node_tree;bs=t.nodes.get('Principled BSDF')
 v=t.nodes.new('ShaderNodeTexCoord');sep=t.nodes.new('ShaderNodeSeparateXYZ');c=t.nodes.new('ShaderNodeValToRGB')
 v.location=(-860,210);sep.location=(-660,210);c.location=(-460,210)
 t.links.new(v.outputs['Generated'],sep.inputs[0]);t.links.new(sep.outputs['Y'],c.inputs[0])
 el=c.color_ramp.elements;el.remove(el[1])
 for j,(pos,h) in enumerate(stops):
  q=el.new(pos) if j else el[0];q.position=pos;q.color=mat('Swatch',h).diffuse_color
 t.links.new(c.outputs[0],bs.inputs['Emission Color'])
 return m
group('08  •  Choreography')
artist=empty('Étoile | body');feet=[]
for o in list(s.objects):
 if o.type in ('LIGHT','CAMERA','EMPTY','CURVES'):continue
 if o.users_collection[0].name.startswith('04') or o.name in ['Envelope.001','Fold.001','Flap.001','Heart seal']:
  o.hide_render=True;o.hide_set(True)
  for a in o.children:a.hide_render=True;a.hide_set(True)
 elif o.name in ('Skipping foot','Foot'):feet.append(o)
 elif o.name not in ('Mitten.001','Right sleeve'):o.parent=artist
for a in feet:
 a.scale=(.79,.92,.78)
 a.location=(-1.72 if a.name.startswith('S') else .94,-4.69,.64)
 orb("Ankle",(a.location.x,-4.14,.08),(.66,.99,.63),M["Marigold"])
 a.rotation_euler.z=.07 if a.name.startswith('S') else -.07
# Reduce hidden undercoat for animation playback.
for ob in list(s.objects):
 if ob.type=='CURVES':
  c=ob.data;count=len(c.curves);c.remove_curves(indices=list(range(int(.43*count),count)))
  attr=c.attributes['radius'];rad=np.empty(len(c.points),dtype='f');attr.data.foreach_get('value',rad);attr.data.foreach_set('value',rad*1.42)
for m in M:
 if m.node_tree:
  for node in m.node_tree.nodes:
   if node.type=='AMBIENT_OCCLUSION':node.samples=1
ivory=mat('Porcelaine','fff1d7');red=mat('Coquelicot','db293b');blue=mat('Bleu marine','243963');teal=mat('Vert de gris','218384')
ochre=mat('Miel','f5b331');brass=mat('Laiton','eca85a',.1,.25);brass.node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value=.48
wood=mat('Noyer','98532e');oak=mat('Chêne','ce8042');pale=mat('Érable','efba77')
# Palette and paint
group('09  •  Palette & brush')
palette=empty('Palette',(-2.48,-.85,3.02),artist)
orb('Maple palette',(0,0,0),(1.94,1.13,.18),pale,palette)
orb('Rim',(0,-.055,-.05),(1.963,1.154,.17),oak,palette)
O['Mitten'].location=(-2.83,-1.56,3.28);O['Left sleeve'].location=(-2.92,-1.32,2.07)
vermilion=mat('Vermilion oil','e12239',.35,.31)
for i,(x,y,m) in enumerate([(-1.47,.04,blue),(-.96,.6,teal),(-.22,.81,ivory),(.54,.71,ochre),(1.27,.29,vermilion),(.94,-.37,M['Orchid'])]):
 orb('Gouache',(x,y,.157),(.32,.225,.117),m,palette,.3*i)
 orb('Dab',(x+.091,y+.061,.228),(.16,.127,.088),m,palette)
brush=empty('Brush • tip constraint')
stroke('Lacquer',[(0,0,i) for i in [-4.99,-4.95,-4.46,-1.42,-1.13]],.114,blue,brush,[.18,.62,.87,1.39,1.31])
stroke('Ferrule',[(0,0,-1.49),(0,0,-.74)],.157,brass,brush,[1,.84])
for h in [-1.46,-1.33,-.84]:stroke('Band',[(0,0,h),(0,0,h+.048)],.166,ivory,brush)
stroke('Sable',[(0,0,i) for i in [-.78,-.61,-.35,-.12,-.02]],.178,wood,brush,[.72,1,.83,.52,.08])
stroke('Wet paint',[(0,0,i) for i in [-.49,-.35,-.11,.006]],.179,vermilion,brush,[.96,.98,.63,.2])
orb('Bead',(0,0,-.08),(.11,.11,.11),vermilion,brush)
# Café terrace
group('10  •  Montmartre')
back=sky(mat('Ciel','517999',1.26),[(0,'ffbe94'),(.47,'ffdfa8'),(.72,'99d6e6'),(1,'4699c4')])
box('Summer sky',(4,0,-16),(46,19,.16),back,None,0)
cloud=mat('Chantilly','fff0da',1.06)
for x,y,k in [(-5.7,3.9,1.5),(4.58,3.68,.94),(15.15,4.1,1.27),(1.92,2.62,.68)]:
 for dx,dy,r in [(-1,0,.58),(-.44,.2,.81),(.33,.1,.57),(.88,0,.38)]:
  orb('Cloud',(x+dx*k,y+dy*k,-13),(r*k,r*k*.61,.35),cloud)
birds=empty('Swallows',(3.84,4.65,-9))
slate=mat('Zinc','677194',.86);dusk=mat('Zinc • shade','545978',.82);cream=mat('Limestone','f7ce9f',.97);peach=mat('Apricot','e6a584',.97);glass=mat('Windows','718199',.85);glow=mat('Sunlit','ffe49e',1.2)
for x,y,k in [(0,0,.34),(-.75,-.31,.24),(.8,.24,.21)]:
 stroke('Swallow',[(x+t*k,y+k*(1-(abs(t)-1)**2)*.5) for t in np.linspace(-1,1,17)],.038,dusk,birds,[.12]+[1]*15+[.12])
key(birds,'location',1,(1.5,4.4,-9));key(birds,'location',120,(5.9,5.14,-9))
for j in range(11):
 x=-8+j*2.56;y=u(-.7,1.31);z=-10+u(0,1.1)
 box('Maison',(x,y-4,z),(2.52,8,1.1),[peach,cream,ivory][j%3],None,.02)
 box('Cornice',(x,y,z+.58),(2.63,.15,.24),cream)
 box('Mansard',(x,y+.52,z),(2.51,1.02,1),slate if j%2 else dusk,None,.078)
 box('Roof line',(x,y+1,z),(2.6,.11,1.18),dusk)
 for dx in [-.82,0,.82]:
  box('Dormer',(x+dx,y+.47,z+.5),(.42,.68,.23),cream)
  box('Attic pane',(x+dx,y+.45,z+.627),(.27,.45,.05),glass)
  for dy in [-.72,-2,-3.28]:
   box('Casement',(x+dx,y+dy,z+.562),(.38,.77,.066),random.choice([glass,glass,glow]))
   box('Sill',(x+dx,y+dy-.42,z+.6),(.55,.105,.15),cream)
 box('Chimney',(x+.62,y+1.25,z),(.43,.74,.47),peach)
 for i in [.51,.76]:box('Flue',(x+i,y+1.66,z),(.136,.29,.22),wood)
iron=mat('Wrought iron','233453',.46); deck=mat('Balcony','b67252',.29)
for j in range(9):box('Plank',(4,-5.69+(4-j)*.115,(j-4)*1.45),(32,.33,1.447),deck,None,.035)
for y in [-1.98,-2.28,-4.77]:box('Rail',(4,y,-4.7),(30,.115,.21),iron)
for i in range(-6,16):
 x=i*1.17
 stroke('Baluster',[(x,-5,-4.7),(x,-2,-4.7)],.051,iron)
 for d in [-1,1]:
  stroke('Scroll',arc(x+.287*d,-2.69,.284,.39,0,pi*2),.036,iron,z=-4.7)
# Striped scalloped awning
for j in range(24):
 x=-9+j*1.19;m=red if j%2 else ivory
 box('Canvas stripe',(x,6.79,4.9),(1.191,1.79,.13),m,None,.016)
 orb('Scallop',(x,5.91,4.9),(.596,.405,.067),m)
# Flowers in window boxes
leaf=mat('Sage','377762',.35);fresh=mat('Mint','69a36a',.3);rose=mat('Rose','f96c78',.28)
for x in [-6.39,15.29]:
 box('Jardinière',(x,-4.56,-2.8),(2.53,1.56,1.36),wood,None,.14)
 box('Terracotta lip',(x,-3.85,-2.8),(2.75,.32,1.56),oak,None,.075)
 for j in range(25):orb('Leaf',(x+u(-1.22,1.22),u(-3.93,-3.04),u(-3,-2)),(.26,.64,.22),random.choice([leaf,fresh]),None,u(-1.6,1.6))
 for j in range(8):
  a=x+u(-1,1);h=u(-3.6,-2.45);m=random.choice([rose,red,ivory])
  for t in np.arange(5)*1.25664:orb('Geranium',(a+.175*cos(t),h+.175*sin(t),-1.8),(.165,.17,.145),m)
  orb('Pollen',(a,h,-1.65),(.095,.095,.08),ochre)
group('11  •  Chevalet')
board=empty('Easel',(9.24,.52,1.42));board.rotation_euler.y=-.195
for i in [-1,1]:
 box('Splayed leg',(i*2.22,-1,-.74),(.41,10.46,.47),oak,board,.056,i*.186)
 box('Leg inlay',(i*2.22,-1,-.49),(.072,10.45,.035),pale,board,.012,i*.186)
box('Spine',(0,-.45,-.98),(.56,10.5,.52),wood,board,.063)
box('Stretcher',(0,-4.55,-.61),(5.77,.36,.45),oak,board)
box('Canvas',(0,0,-.164),(8.36,7.16,.32),ivory,board,.071)
box('Shelf',(0,-3.695,-.1),(9,.31,1.06),oak,board,.06)
box('Shelf lip',(0,-3.554,.44),(9,.127,.114),pale,board)
box('Top clamp',(0,3.7,-.025),(1.96,.44,.94),oak,board,.076)
for x,y in [(-2.85,-3.698),(2.85,-3.698),(0,3.746)]:
 orb('Pin',(x,y,.453),(.095,.095,.075),brass,board)
group('12  •  La Seine • gouache')
wash=sky(mat('Evening wash','fcc287',1.09),[(0,'f29578'),(.33,'ffb378'),(.56,'ffdaa5'),(.82,'9ad8db'),(1,'72bfd4')])
box('Sky wash',(0,0,.008),(7.68,6.48,.016),wash,board,.007)
sea=mat('Seine','53a4b8',.96);navy=mat('Prussian blue','22345b',.92);lav=mat('Ultramarine','656398',.87);mist=mat('Lilac','ae8aa0',.98);butter=mat('Naples yellow','ffdf96',1.26);snow=mat('Linen','fff0cc',1.1)
def paint(pts,w,m,z=.09,taper=None):
 a=stroke('Gouache',pts,w,m,board,taper,z);a.scale.z=.085;a.location.z=z*.915;a.visible_shadow=False;return a
def smear(x,y,l,w,m,z):
 paint([(x-l*.5,y+u(-.036,.036)),(x-l*.31,y),(x+l*.27,y+.01),(x+l*.5,y+u(-.034,.034))],w,m,z,[.1,1,.93,.06])
orb('Soleil',(2.52,1.55,.04),(.713,.713,.023),butter,board)
for x,y,w in [(2.66,1.14,1.97),(.08,2.42,1.64),(-3.1,-.07,1.32),(-.51,.13,1.4),(3.22,2.68,1.08)]:
 for j in range(4):smear(x+u(-.18,.18),y+u(-.091,.091),w*u(.58,1),u(.035,.071),snow,.064)
for j in range(44):
 x=-3.75+.174*j;h=u(.19,.73)
 box('Painted roofs',(x,-1+h/2,.075),(.2,h,.018),random.choice([lav,mist,mist]),board,0)
 if j%4==0:paint([(x,-.88),(x,h-.86)],.029,lav,.089)
for x in [-3.1,-2.4,-.75,2.97]:
 for i in range(9):orb('Poplars',(x+u(-.43,.43),u(-1.03,-.61),.105),(.204,u(.206,.48),.018),random.choice([lav,teal]),board)
box('River',(0,-2.115,.104),(7.675,2.243,.024),sea,board,.006)
for j in range(99):
 x=u(-3.48,3.48);y=u(-3.16,-1.16)
 smear(x,y,min(2*(3.8-abs(x)),u(.25,1.45)),u(.016,.076),random.choice([navy,lav,teal,snow] if abs(x-2.51)>.49 else [butter,snow,ochre]),.124+j*.0001)
for x in [-2.56,0,2.56]:
 paint(arc(x,-1.8,1.178,.59,0,pi),.113,navy,.164)
paint([(-3.84,-1.1),(3.84,-1.1)],.16,navy,.17)
paint([(-3.84,-.936),(3.84,-.936)],.031,butter,.18)
# Eiffel Tower, latticed silhouette
X=1.02
for d in [-1,1]:
 paint([(X+d*x,y) for x,y in [(1.13,-.98),(.66,-.09),(.33,.88),(.14,1.89),(.06,2.47)]],.157,navy,.19,[1.5,1.03,.68,.45,.32])
 for j in range(7):
  y=-.36+.34*j;w=.76*(1-j/8)**1.52
  paint([(X+d*w,y),(X-d*w*.76,y+.34)],.029,navy,.191)
paint(arc(X,-1.08,.752,.708,0,pi),.104,navy,.198)
for y,w,h in [(-.17,1.77,.098),(.83,1.02,.074),(2.36,.39,.083)]:
 paint([(X-w/2,y),(X+w/2,y)],h,navy,.202)
 paint([(X-w/2,y+.03),(X+w/2,y+.03)],.015,butter,.213)
paint([(X,2.3),(X,2.91)],.049,navy,.19,[1,.4])
# Bateau
paint([(-2.64,-2.32),(-2.27,-2.41),(-1.67,-2.39),(-1.38,-2.28)],.136,navy,.2,[.34,1,1,.1])
paint([(-2.1,-2.24),(-2.1,-1.47)],.031,navy,.188)
for i in range(13):
 h=i/13
 paint([(-2.052,-2.245+h*.67),(-1.54-h*.5,-2.245+h*.67)],.033,snow,.204)
for x,y in [(2.89,.35),(3.25,.62),(-.19,1.59)]:
 paint([(x-.23,y+.092),(x-.09,y+.074),(x,y),(x+.1,y+.089),(x+.22,y+.123)],.038,navy,.188,[.16,1,1,1,.16])
def heart(t):
 return (-1.86+1.27*sin(t)**3,.98+.079*(13*cos(t)-5*cos(2*t)-2*cos(3*t)-cos(4*t)))
raw=np.array([heart(t) for t in np.linspace(0,-2*pi,1201)])
distance=np.r_[0,np.cumsum(np.linalg.norm(np.diff(raw,axis=0),axis=1))];distance/=distance[-1]
def at(t):return np.array([np.interp(t,distance,raw[:,j]) for j in [0,1]])
path=[tuple(at(i/240)) for i in range(241)]
heartline=paint(path,.156,vermilion,.229,[.84+.18*sin(i*.056)**2+.059*sin(i*.384) for i in range(241)])
heartline.name='Mon cœur • live brush path'
heartline.data.bevel_factor_mapping_end='SPLINE'
b.context.view_layer.update()
# Glints on wet paint
glint=mat('Glint • champagne','fff2ad',2.4)
for x,y,f in [(-3.33,2.39,80),(-.42,2.34,85),(-1.24,-.056,90),(1.01,2.82,96)]:
 o=empty('Éclat',(x,y,.42),board)
 for a in [0,pi/2]:
  stroke('Starburst',[(-cos(a)*.245,-sin(a)*.276),(0,0),(cos(a)*.245,sin(a)*.276)],.061,glint,o,[.005,1,.005])
 for t,q in [(f-5,.0001),(f,1.25),(f+9,.0001)]:sc(o,t,q)
s.frame_start=1;s.frame_end=120;s.render.fps=20
s.camera.location=(4.42,.36,29);s.camera.data.ortho_scale=22.8
for f,k,x,y in [(1,23.16,4.37,.36),(68,22.27,4.6,.35),(90,22.31,4.63,.37),(120,23.16,4.37,.36)]:
 key(s.camera.data,'ortho_scale',f,k);key(s.camera,'location',f,(x,y,29))
for light in [o for o in s.objects if o.type=='LIGHT']:
 light.data.energy*=.82
for name,loc,energy,size,target in [('Window',(10,5,8),810,8,(9,0,1)),('Sunset',(14,3,-2),820,6,(9,0,1))]:
 a=b.data.lights.new(name,'AREA');a.energy=energy;a.shape='DISK';a.size=size;a.color=(1,.88,.78);o=place(name,a,loc);aim(o,target)
s.world.color=(.56,.52,.59)
s.render.film_transparent=False;s.view_settings.exposure=-.31
s.render.resolution_x=1152;s.render.resolution_y=648
s.cycles.samples=5;s.cycles.max_bounces=2;s.cycles.use_denoising=True
s.render.use_persistent_data=True;s.cycles.use_animated_seed=False
s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGB'
s.render.filepath='//frames/Paris_'
def ease(t):t=max(0,min(1,t));return t*t*(3-2*t)
def curve(f,pts):
 for (a,x),(d,y) in zip(pts,pts[1:]):
  if f<=d:return x+(y-x)*ease((f-a)/(d-a))
 return pts[-1][1]
lid=stroke('Wink',arc(0,0,.208,.082,0,pi),.05,M['Espresso'],artist,[.2]+[1]*30+[.2])
lid.location=(1.07,.99,2.525)
for x in [-1.72,.94]:
 orb('Slipper shadow',(x,-5.48,.55),(1.18,.111,.49),mat('Shadow','783925',.28))
def anim(f):
 phase=2*pi*(f-1)/119
 progress=curve(f,[(1,0),(16,0),(46,.5),(48,.5),(78,1)])
 key(heartline.data,'bevel_factor_end',f,max(.00001,progress))
 if f in (1,15,16):
  key(heartline,'hide_render',f,f<16);key(heartline,'hide_viewport',f,f<16)
 x,y=at(progress)
 touch=curve(f,[(1,0),(16,1),(78,1),(92,0)])
 lift=1-touch
 tip=board.matrix_world@Vector((x,y,.243))
 rest=Vector((5.59,2.64+.19*sin(phase*2),2.82))
 tip=tip.lerp(rest,lift);tip.y+=.54*sin(lift*pi)
 turn=curve(f,[(1,0),(78,0),(96,1),(107,1),(120,0)])
 nod=curve(f,[(1,0),(11,.084),(22,-.04),(46,.093),(68,-.034),(79,.046),(94,-.095),(99,-.128),(114,.032),(120,0)])
 lean=touch*(tip.x-6.25)*.34
 by=-.31+.106*sin(phase*3)+turn*.21
 key(artist,'location',f,(-.33+lean,by,0))
 key(artist,'rotation_euler',f,(.035+nod*.38,.27+.054*touch-.29*turn,-.024-nod))
 key(artist,'scale',f,(.88,.88+.012*sin(phase*3),.875))
 key(palette,'rotation_euler',f,(-.19+.075*cos(phase*2),.025,-.12+.092*sin(phase*2)))
 for j in range(2):
  suffix='.001' if j else ''
  blink=curve(f,[(1,1),(7,1),(9,.1),(11,1),(80,1),(82,.08),(84,1),(95,1),(98,.095 if j else 1),(103,.095 if j else 1),(106,1)])
  if j:sc(lid,f,curve(f,[(1,.0001),(96,.0001),(98,1),(103,1),(105,.0001)]))
  for n,h in [('Eye',0),('Catchlight',.17)]:
   a=O[n+suffix];xx=[-.96,1.07][j]+.102*(1-turn);yy=[1.28,1.01][j]+h*blink+.061*(tip.y-1.5)*(1-turn)
   key(a,'location',f,(xx,yy,[2.47,2.48][j]+(.14 if h else 0)))
   key(a,'scale',f,(1,blink,blink if h else 1) if not(j and 98<=f<=103) else (.0001,)*3)
 # Fixed-length brush, swivelling wrist, sleeve reaches back into body.
 axis=Vector((1,.49+.25*tip.y+.11*sin(phase*4),-.67-.31*lift)).normalized()
 if touch<1:axis=axis.lerp(Vector((.605,.791,-.085)),lift).normalized()
 grip=tip-axis*3.84
 key(brush,'location',f,tip);brush.rotation_mode='QUATERNION';key(brush,'rotation_quaternion',f,axis.to_track_quat('Z','Y'))
 hand=O['Mitten.001'];key(hand,'location',f,grip);key(hand,'scale',f,(.86,.89,.72))
 key(hand,'rotation_euler',f,(.1,-.24,.28+nod))
 shoulder=Vector((2.39+lean,by-.42,1.04))
 sleeve=O['Right sleeve'];delta=grip-shoulder
 key(sleeve,'location',f,shoulder+.51*delta);sleeve.rotation_mode='QUATERNION'
 key(sleeve,'rotation_quaternion',f,delta.to_track_quat('X','Y'))
 key(sleeve,'scale',f,((delta.length*.5+.39)/.83,.84,.81))
for f in range(1,121):anim(f)
for f,n in [(1,'Bonjour'),(16,'First touch'),(47,'Heart point'),(78,'Lift brush'),(99,'Clin d’œil')]:s.timeline_markers.new(n,frame=f)
s.frame_set(100)
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
if 'save' in args:
 b.ops.wm.save_as_mainfile(filepath=root+'/Un Amour de Paris.blend',compress=True)
else:
 for f in args:
  s.frame_set(int(f));s.render.filepath='/tmp/atelier'+f+'.png';b.ops.render.render(write_still=True)
