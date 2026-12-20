"""Run in Blender 5.3 with the original Star Courier.blend open."""
import bpy as b, numpy as np, os, sys
s=b.context.scene
out=os.path.dirname(b.data.filepath)
M=b.data.materials
O=b.data.objects
R=np.random.default_rng(552)
for o in list(s.objects):
    if o.name.startswith('Nap •'):
        b.data.meshes.remove(o.data,do_unlink=True)
# Fabric surfaces use local space so the weave has a consistent gauge.
def node(m,kind,x,y):
    n=m.node_tree.nodes.new('ShaderNode'+kind);n.location=(x,y)
    return n
def link(m,a,t):m.node_tree.links.new(a,t)
def color(c):return (*c,1.)
def fabric(m,c,freq,depth,amount,contrast,sheen):
    ns=m.node_tree.nodes
    bs=ns.get('Principled BSDF')
    bs.location=(440,260);ns['Material Output'].location=(760,260)
    bs.inputs['Sheen Weight'].default_value=sheen
    bs.inputs['Sheen Roughness'].default_value=.65
    bs.inputs['Sheen Tint'].default_value=color(tuple(.28+.72*t for t in c))
    bs.inputs['Roughness'].default_value=.83
    m.diffuse_color=color(c)
    tex=node(m,'TexCoord',-1100,-120)
    noise=ns['Noise Texture'];noise.location=(-820,-120)
    noise.inputs['Scale'].default_value=freq
    noise.inputs['Distortion'].default_value=.35
    noise.inputs['Detail'].default_value=2.3
    link(m,tex.outputs['Object'],noise.inputs[0])
    bump=ns['Bump'];bump.location=(130,-210)
    bump.inputs['Strength'].default_value=amount
    bump.inputs['Distance'].default_value=depth
    bump.inputs['Filter Width'].default_value=.36
    tint=node(m,'MapRange',-540,-50)
    tint.inputs[1].default_value=.27;tint.inputs[2].default_value=.73
    tint.inputs[3].default_value=1-contrast;tint.inputs[4].default_value=1+contrast
    link(m,noise.outputs[0],tint.inputs[0])
    mix=node(m,'MixRGB',120,180);mix.blend_type='MULTIPLY';mix.inputs[0].default_value=1.
    mix.inputs[1].default_value=color(c)
    if m==O['Star'].active_material:
        for i in range(2):
            suf='.001' if i else ''
            d=ns['Vector Math'+suf];d.location=(-1100,900-i*390)
            a=ns['Map Range'+suf];a.location=(-860,900-i*390)
            a.inputs[2].default_value=.54;a.inputs[3].default_value=.83
            q=ns['Mix (Legacy)'+suf];q.location=(-585+i*240,800-i*250)
            q.inputs[1].default_value=color(c)
            q.inputs[2].default_value=(1,.129,.029,1)
            link(m,tex.outputs['Object'],d.inputs[0])
        ns.remove(ns['Geometry'])
        link(m,q.outputs[0],mix.inputs[1])
    link(m,tint.outputs[0],mix.inputs[2])
    link(m,mix.outputs[0],bs.inputs['Base Color'])
gold=(1,.445,.004)
face=O['Star'].active_material
face.name='Marigold • blush'
for m in [face,M['Marigold']]:fabric(m,gold,32,.024,.42,.245,.24)
fabric(M['Orchid'],(.388,.18,.439),45,.018,.49,.31,.26)
fabric(M['Vanilla'],(1,.812,.64),60,.007,.23,.09,.08)
fabric(M['Coral'],(.99,.128,.094),51,.015,.45,.18,.15)
fabric(M['Rose'],(1,.442,.537),51,.015,.45,.18,.15)
fabric(M['Floss'],(1,.67,.75),62,.01,.35,.16,.19)
fabric(M['Plum'],(.045,.006,.064),52,.017,.47,.39,.09)
# Softly variegated strands. Random remains constant along the hair shaft.
def yarn(name,low,high,blush=False):
    m=M.new(name);m.use_nodes=True
    bs=m.node_tree.nodes['Principled BSDF']
    bs.inputs['Roughness'].default_value=.89
    bs.inputs['Specular IOR Level'].default_value=.16
    bs.inputs['Emission Strength'].default_value=.105
    attr=node(m,'Attribute',-640,-680);attr.attribute_name='pile_normal'
    normal=node(m,'VectorTransform',-340,-610)
    normal.vector_type='NORMAL';normal.convert_from='OBJECT';normal.convert_to='WORLD'
    link(m,attr.outputs['Vector'],normal.inputs[0]);link(m,normal.outputs[0],bs.inputs['Normal'])
    info=node(m,'HairInfo',-1120,330)
    a=node(m,'MixRGB',-855,330)
    link(m,info.outputs['Random'],a.inputs[0])
    a.inputs[1].default_value=color(low);a.inputs[2].default_value=color(high)
    if blush:
        tex=node(m,'TexCoord',-1720,-100)
        for i in range(2):
            d=node(m,'VectorMath',-1450,-100-i*360);d.operation='DISTANCE'
            d.inputs[1].default_value=face.node_tree.nodes['Vector Math'+('.001' if i else '')].inputs[1].default_value
            link(m,tex.outputs['Object'],d.inputs[0])
            r=node(m,'MapRange',-1200,-100-i*360);r.interpolation_type='SMOOTHERSTEP'
            r.inputs[2].default_value=.56;r.inputs[3].default_value=.83;r.inputs[4].default_value=0
            link(m,d.outputs['Value'],r.inputs[0])
            c=node(m,'MixRGB',-620+i*240,210-i*180)
            c.inputs[2].default_value=(1,.155,.045,1)
            link(m,r.outputs[0],c.inputs[0]);link(m,a.outputs[0],c.inputs[1]);a=c
    link(m,a.outputs[0],bs.inputs['Base Color']);link(m,a.outputs[0],bs.inputs['Emission Color'])
    return m
amber=((.78,.319,.005),(1.26,.673,.083))
honey=yarn('Honey • fleece',*amber)
rosy=yarn('Honey • rosy fleece',*amber,True)
mallow=yarn('Heather • wool',(.22,.082,.254),(.663,.359,.73))
nap=b.data.collections.new('07 • Brushed fibers');s.collection.children.link(nap)
def unit(a):return a/np.maximum(np.linalg.norm(a,axis=1,keepdims=True),1e-8)
def groom(o,mat,density,length,radius):
    mesh=o.evaluated_get(b.context.evaluated_depsgraph_get()).to_mesh()
    mesh.calc_loop_triangles()
    v=np.array([v.co[:] for v in mesh.vertices])
    triangles=v[np.array([f.vertices[:] for f in mesh.loop_triangles])]
    normal=np.cross(triangles[:,1]-triangles[:,0],triangles[:,2]-triangles[:,0])
    w=np.linalg.norm(normal,axis=1)
    count=int(w.sum()*density*.5)
    idx=R.choice(len(triangles),count,p=w/w.sum())
    n=unit(normal[idx])
    a=(triangles[idx]*R.dirichlet([1,1,1],count)[:,:,None]).sum(1)
    x,y,z=a.T
    # Broad sweeps broken by little swirls and isolated loose strands.
    ang=.6+1.12*np.sin(3*x+1.8*y+z)+.65*np.sin(8*y-3*z+6*x)+.45*np.cos(22*x+14*z)+R.normal(0,.56,count)
    tilt=np.column_stack([np.cos(ang),np.sin(ang),.33*np.sin(5*y-6*z)])
    side=unit(np.cross(n,tilt));along=np.cross(side,n)
    l=length*R.uniform(.48,1.55,(count,1))
    lift=l*R.uniform(.15,.58,(count,1))
    curl=R.normal(0,.145,(count,1))*l
    if o.name=='Star':
        for u,v in [(-.96,1.28),(1.07,1.01)]:
            trim=np.clip((np.hypot((x-u)/.23,(y-v)/.34)-.97)*3,.16,1)[:,None]
            lift*=trim;l*=trim;curl*=trim
    points=[]
    for t,h,c in [(0,0,0),(.28,.73,1),(.65,1,.18),(1,.78,-.61)]:
        points.append(a+along*(t*l)+n*(lift*h-.003)+side*(curl*c+R.normal(0,.034,(count,1))*l))
    cr=b.data.hair_curves.new('Fleece • '+o.name)
    cr.add_curves([4]*count)
    cr.attributes['position'].data.foreach_set('vector',np.stack(points,axis=1).astype('f').ravel())
    rad=cr.attributes.new('radius','FLOAT','POINT')
    rad.data.foreach_set('value',(radius*R.uniform(.65,1.34,(count,1))*[.72,1,.76,.105]).astype('f').ravel())
    norm=cr.attributes.new('pile_normal','FLOAT_VECTOR','CURVE')
    norm.data.foreach_set('vector',unit(n+R.normal(0,.16,n.shape)).astype('f').ravel())
    cr.materials.append(mat)
    ob=O.new(cr.name,cr);nap.objects.link(ob);ob.parent=o
    ob.visible_shadow=False;ob.visible_diffuse=False
    ob.hide_select=True
    print(o.name,count,flush=True)
for o in list(s.objects):
    if o.type not in ('MESH','CURVE'):continue
    if o.active_material in (face,M['Marigold']):
        groom(o,rosy if o.name=='Star' else honey,1770,.092,.00335)
    elif o.active_material==M['Orchid']:
        groom(o,mallow,1960,.082 if o.name in ('Beret','Pom') else .052,.00335)
s.render.resolution_x=s.render.resolution_y=1280
s.render.filter_size=1.0
s.cycles.samples=40;s.cycles.use_denoising=True
s.cycles.use_adaptive_sampling=False
s.cycles.sample_clamp_indirect=2.5
s.view_settings.exposure=-.39
O['Fill'].data.energy=845
O['Softbox'].location=(-4,8,8)
O['Softbox'].rotation_euler=(-O['Softbox'].location).to_track_quat('-Z','Y').to_euler()
O['Bounce'].data.energy=345
s.world.color=(.42,.34,.32)
cocoa=M['Plum'].copy();cocoa.name='Cocoa • embroidery'
cocoa.node_tree.nodes['Mix (Legacy)'].inputs[1].default_value=(.044,.009,.002,1)
for o in s.objects:
    if o.name.startswith(('Eye','Catchlight')):o.location.z+=.04
    if o.name.startswith('Embroidered Z'):o.location.z+=.053
    if o.name.startswith(('Smile','Dimple')):
        o.data.materials[0]=cocoa
        o.location.z+=.012
O['Halo'].data.energy=1970
O['Halo'].location=(-5,6,-3)
O['Halo'].rotation_euler=(-O['Halo'].location).to_track_quat('-Z','Y').to_euler()
# Increase color depth along the inner seams.
for m in [M['Orchid'],face,M['Marigold'],honey,rosy,mallow]:
    bs=m.node_tree.nodes['Principled BSDF']
    orig=bs.inputs['Base Color'].links[0].from_socket
    x,y=bs.location
    bs.location.x+=410;m.node_tree.nodes['Material Output'].location.x+=410
    ao=node(m,'AmbientOcclusion',x-40,y-750);ao.samples=3
    ao.inputs['Distance'].default_value=.62
    mul=node(m,'MixRGB',x+105,y);mul.blend_type='MULTIPLY'
    mul.inputs[0].default_value=.36
    link(m,orig,mul.inputs[1]);link(m,ao.outputs['AO'],mul.inputs[2]);link(m,mul.outputs[0],bs.inputs['Base Color'])
# Side card to draw out fine hairs on the shadow side.
card=O['Fill'].copy();card.data=card.data.copy()
card.name='Apricot reflector';O['Fill'].users_collection[0].objects.link(card)
card.location=(-7.6,-2.1,-.8)
card.rotation_euler=(-card.location).to_track_quat('-Z','Y').to_euler()
card.data.energy=540;card.data.size=5;card.data.color=(1,.94,.81)
for o in s.objects:
    if o.name.startswith(('Round frames','Bridge','Temple')):o.location.z-=.18
    if o.name.startswith('Flap'):o.location.z-=.029
    if o.name=='Heart seal':o.location.z-=.032
M['Tortoiseshell'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.052,.014,.007,1)
# Coordinated colors in solid display as well as Cycles.
for m in (honey,rosy):m.diffuse_color=color(gold)
mallow.diffuse_color=M['Orchid'].diffuse_color
cocoa.diffuse_color=(.044,.009,.002,1)
s.render.filepath='//Star Courier - Plush.png'
b.ops.wm.save_as_mainfile(filepath=os.path.join(out,'Star Courier - Plush.blend'),compress=True)
