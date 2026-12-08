"""Original 15-second dreamcore cue: blurred bells, tape-like pads, quiet rain."""
from pathlib import Path
import numpy as np, wave, subprocess, imageio_ffmpeg
out=Path(__file__).resolve().parents[1]/'outputs/dreamcore';out.mkdir(parents=True,exist_ok=True)
sr=48000;duration=15;n=sr*duration;mix=np.zeros((n,2));rng=np.random.default_rng(2762)
def hz(m):return 440*2**((m-69)/12)
def add(start,y,pan=0):
 i=int(start*sr);end=min(n,i+len(y));y=y[:max(0,end-i)]
 if len(y):mix[i:end,0]+=y*np.sqrt((1-pan)/2);mix[i:end,1]+=y*np.sqrt((1+pan)/2)
def chime(start,note,gain=.08):
 t=np.arange(int(sr*4))/sr;f=hz(note);v=(np.sin(2*np.pi*f*t+.9*np.sin(t*2))*np.exp(-t*.8)+.18*np.sin(2*np.pi*f*2.002*t)*np.exp(-t*1.8));v*=np.minimum(1,t/.06)*gain
 add(start,v,-.3)
 for d in range(1,5):add(start+d*.375,v*.42**d,(-1)**d*.7)
for start,chord in [(0,[45,52,59,60,64]),(5,[41,48,55,57,64]),(10,[48,55,59,62,67])]:
 t=np.arange(int(sr*7))/sr;env=np.minimum(1,t/1.8)*np.minimum(1,(7-t)/2)
 for j,note in enumerate(chord):
  f=hz(note);p=(np.sin(2*np.pi*f*t+.008*np.sin(t*1.9))+np.sin(2*np.pi*f*1.0017*t))*.016*env;add(start,p,(j-2)/3)
for start,note in [(0.1,76),(1.6,83),(3.2,79),(5.3,76),(7.1,72),(9.2,79),(10.8,74),(12.4,83)]:chime(start,note)
t=np.arange(n)/sr;noise=rng.normal(0,1,n);soft=np.convolve(noise,np.ones(60)/60,mode='same');add(0,soft*.025)
for start in [0.2,5.1,10.1]:
 t2=np.arange(int(sr*3))/sr;add(start,np.sin(2*np.pi*55*t2)*np.minimum(1,t2/.3)*np.exp(-t2*1.7)*.038)
fade=np.minimum(1,t/.65)*np.minimum(1,(duration-t)/1.8);mix*=fade[:,None];mix=np.tanh(mix*2.4)
with wave.open(str(out/'dreamcore-original.wav'),'wb') as f:f.setnchannels(2);f.setsampwidth(2);f.setframerate(sr);f.writeframes((mix*32767).astype('<i2').tobytes())
subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(),'-y','-v','error','-i',str(out/'dreamcore-original.wav'),'-c:a','libmp3lame','-b:a','256k',str(out/'dreamcore-original.mp3')],check=True)
