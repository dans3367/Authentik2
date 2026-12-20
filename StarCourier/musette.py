"""Original six-second miniature for Étoile. Execute in Blender."""
import bpy as b, numpy as np, wave, os
sr=48000
mix=np.zeros((sr*6,2))
rng=np.random.default_rng(10)
def play(at,n,d,gain,voice='reed',pan=0):
    f=440*2**((n-69)/12)
    k=int(at*sr)
    t=np.arange(min(int((d+.48)*sr),len(mix)-k))/sr
    ph=2*np.pi*f*t
    osc=np.sin
    if voice=='reed':
        # paired free reeds with a light musette tuning
        v=np.zeros_like(t)
        for detune,level in [(0,1),(.0068,.53),(-.0039,.19)]:
            a=ph*(1+detune)+.078*osc(33*t)+.248*np.exp(-t*55)
            v+=level*sum(amp*osc(i*a+.15*i) for i,amp in enumerate([0,1,.36,.18,.11,.086,.048,.041,.019,.015]))
        v*= (1-np.exp(-t*65))*(.8+.23*np.sin(np.pi*t/d)+.045*osc(t*34))*np.exp(-np.maximum(t-d,0)*27)
    elif voice=='pluck':
        v=sum(amp*osc(i*ph*(1+.00008*i**2))*np.exp(-t*(4.25+2*i)) for i,amp in enumerate([0,1,.65,.31,.28,.14,.1,.055]))
        v*=(1-np.exp(-350*t))*np.exp(-np.maximum(t-d,0)*22)
    elif voice=='bass':
        v=(osc(ph)+.57*osc(ph*2)+.24*osc(ph*3)+.125*osc(ph*4))*(1-np.exp(-85*t))*np.exp(-t*4.5)
    else:
        v=(osc(ph)+.29*osc(2.002*ph)*np.exp(-8*t)+.14*osc(3.986*ph)*np.exp(-12*t))*(1-np.exp(-355*t))*np.exp(-t*6.8)
    mix[k:k+len(t)]+=v[:,None]*gain*np.array([np.sqrt(1-pan),np.sqrt(1+pan)])
for j,(low,chord) in enumerate([(41,[57,60,64,67]),(45,[55,60,64,69]),(43,[55,59,62,65]),(36,[55,60,64,69])]):
    start=.024+1.5*j
    play(start,low,.46,.33,'bass',-.09)
    play(start+.006,low+12,.28,.123,'pluck',-.25)
    for beat in [.5,1.0]:
        if j==3 and beat==1:continue
        for i,n in enumerate(chord):
            play(start+beat+.009*i,n,.25,.135 if j<3 else .115,'pluck',-.41+i*.09)
for a,n,d in [(0,69,.33),(.46,72,.2),(.72,76,.19),(.98,79,.39),(1.5,76,.51),(2.13,74,.102),(2.25,72,.182),(2.49,69,.32),(3,71,.32),(3.47,74,.21),(3.71,77,.19),(3.98,76,.16),(4.21,74,.149),(4.495,72,.67)]:
    play(a+.026,n,d,.118 if n>74 else .144,'reed',.18)
for a,n in [(0,81),(.72,88),(1.5,84),(2.49,81),(3.94,83),(4.175,86),(4.43,88),(4.76,91),(4.92,96)]:
    play(a+.019,n,.57,.062 if a<3 else .095,'bell',.38)
for i,n in enumerate([48,55,60,64,67,72,76]):
    play(4.935+i*.046,n,.46,.115,'pluck',i*.12-.48)
# Short stereo room reflections
dry=mix.copy()
for j in range(100):
    t=rng.uniform(.033,.61);delay=int(t*sr)
    mix[delay:]+=dry[:-delay,::-1]*rng.uniform(-1,1,(1,2))*.123*np.exp(-t*6)
mix*=np.minimum(1,np.linspace(6,0,len(mix))/.47)[:,None]
mix=np.tanh(mix*.85/np.max(np.abs(mix)))
wav=os.path.join(os.path.dirname(__file__),'Valse miniature.wav')
with wave.open(wav,'wb') as w:
    w.setparams((2,2,sr,0,'NONE','NONE'));w.writeframes((mix*32767).astype('<i2').tobytes())
if b.data.filepath.endswith('Un Amour de Paris.blend'):
    s=b.context.scene
    seq=s.sequence_editor_create()
    track=seq.strips.new_sound('Valse miniature',wav,1,1)
    b.ops.file.pack_all()
    print('Audio',track.frame_final_duration,track.sound.packed_file.size)
    b.context.preferences.filepaths.save_version=0
    b.ops.wm.save_as_mainfile(filepath=b.data.filepath,compress=True)
