import bpy as b, sys, os,time
args=sys.argv[sys.argv.index('--')+1:]
s=b.context.scene;c=s.cycles;r=s.render
pref=b.context.preferences.addons['cycles'].preferences
pref.compute_device_type='METAL'
for d in pref.get_devices_for_type("METAL"):
    d.use=d.type=='METAL'
c.device='GPU'
r.resolution_x=3840;r.resolution_y=2160;r.resolution_percentage=100
c.samples=32;c.adaptive_min_samples=6;c.use_adaptive_sampling=True;c.adaptive_threshold=.037
c.use_denoising=True;c.denoiser='OPENIMAGEDENOISE';c.denoising_input_passes='RGB_ALBEDO_NORMAL'
c.denoising_prefilter='ACCURATE';c.denoising_quality='HIGH';c.denoising_use_gpu=True
c.use_preview_denoising=True;c.preview_denoising_input_passes='RGB_ALBEDO_NORMAL'
c.preview_denoising_prefilter='ACCURATE';c.preview_denoising_quality='HIGH'
c.use_animated_seed=False
r.filter_size=1.45;r.use_persistent_data=True
r.image_settings.color_depth='16';r.image_settings.compression=12
# Smooth the diffuse fleece under the groom and soften variation between strands.
for name in ['Marigold','Marigold • blush','Orchid']:
    t=b.data.materials[name].node_tree
    t.nodes['Bump'].inputs['Strength'].default_value*=.55
    m=t.nodes['Map Range'] if name!='Marigold • blush' else t.nodes['Map Range.002']
    for i in [3,4]:m.inputs[i].default_value=1+.61*(m.inputs[i].default_value-1)
for name in ['Honey • fleece','Honey • rosy fleece','Heather • wool']:
    t=b.data.materials[name].node_tree
    a=t.nodes['Mix (Legacy)']
    lo,hi=a.inputs[1].default_value[:],a.inputs[2].default_value[:]
    a.inputs[1].default_value=[.77*x+.23*y for x,y in zip(lo,hi)]
    a.inputs[2].default_value=[.23*x+.77*y for x,y in zip(lo,hi)]
for obj in s.objects:
    if obj.type=='CURVES' and not obj.hide_render:
        # Soft compression of outlying highlights via material.
        obj.active_material.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value=.08
folder='/tmp/paris-master/'
r.filepath='//Paris UHD/Paris_'
if args[0]=='1':
    s.frame_set(100)
    b.ops.wm.save_as_mainfile(filepath=os.path.join(os.path.dirname(b.data.filepath),'Un Amour de Paris - UHD.blend'),compress=True)
start=time.time()
for f in range(int(args[0]),int(args[1])+1):
    if os.path.exists(folder+'p_%04d.png'%f): continue
    s.frame_set(f)
    r.filepath=folder+'p_%04d.png'%f
    b.ops.render.render(write_still=True)
    print("Done",f,round(time.time()-start,2),flush=True)
