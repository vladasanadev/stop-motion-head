from pathlib import Path
import numpy as np, wave, subprocess, imageio_ffmpeg
out=Path(__file__).resolve().parents[1] / 'outputs/gift-house'; out.mkdir(parents=True, exist_ok=True)
sr=48000;duration=15;n=sr*duration;mix=np.zeros((n,2));rng=np.random.default_rng(2596)
def hz(note):return 440*2**((note-69)/12)
def add(start,y,pan=0):
 i=int(start*sr);end=min(n,i+len(y));y=y[:end-i]
 if len(y):mix[i:end,0]+=y*np.sqrt((1-pan)/2);mix[i:end,1]+=y*np.sqrt((1+pan)/2)
def bell(start,note,gain=.12,length=1.6,pan=0):
 t=np.arange(int(sr*length))/sr;f=hz(note);s=(np.sin(2*np.pi*f*t)*np.exp(-t*3)+.25*np.sin(2*np.pi*f*2.01*t)*np.exp(-t*7)+.09*np.sin(2*np.pi*f*3.99*t)*np.exp(-t*10));s*=np.minimum(1,t/.008)*gain;add(start,s,pan)
beat=15/32
chords=[[50,57,62,66],[47,54,59,62],[43,50,55,59],[45,52,57,61]]
for j,chord in enumerate(chords):
 start=j*beat*8;t=np.arange(int(sr*4.5))/sr;env=np.minimum(1,t/.45)*np.minimum(1,(4.5-t)/.7)
 for k,note in enumerate(chord):
  f=hz(note);pad=(np.sin(2*np.pi*f*t)+.25*np.sin(2*np.pi*f*1.002*t)+.1*np.sin(2*np.pi*f*2*t))*env*.024;add(start,pad,(k-1.5)/3)
 for k in range(8):
  note=chord[[0,2,1,3,2,1,3,2][k]]+24;bell(start+k*beat,note,.065,.9,(-1)**k*.5)
melody=[74,81,78,76,83,78,74,76,79,86,83,81,85,81,78,74]
for i,note in enumerate(melody):bell(i*beat*2+.02,note,.105,1.7,np.sin(i)*.2)
for i in range(32):
 start=i*beat;t=np.arange(int(sr*.13))/sr
 if i%4==0:add(start,np.sin(2*np.pi*(95*t-160*t*t))*np.exp(-t*35)*.06)
 else:add(start,rng.normal(0,1,len(t))*np.exp(-t*65)*.012,(-1)**i*.2)
for start in [3.9,7.7,11.5]:
 for i,note in enumerate([86,90,93,98]):bell(start+i*.075,note,.045,.9,(-1)**i*.65)
fade=np.minimum(1,np.arange(n)/(sr*.12))*np.minimum(1,(n-1-np.arange(n))/(sr*.65));mix*=fade[:,None];mix=np.tanh(mix*1.8);mix*=.78/max(.78,float(np.max(np.abs(mix))))
with wave.open(str(out/'gift-house-original-score.wav'),'wb') as w:w.setnchannels(2);w.setsampwidth(2);w.setframerate(sr);w.writeframes((mix*32767).astype('<i2').tobytes())
ff=imageio_ffmpeg.get_ffmpeg_exe();subprocess.run([ff,'-y','-loglevel','error','-i',str(out/'gift-house-original-score.wav'),'-c:a','libmp3lame','-b:a','256k',str(out/'gift-house-original-score.mp3')],check=True)
