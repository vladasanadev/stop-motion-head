// Small original synthesized cues; no downloaded effects or borrowed recordings.
export class AirportSound{
 constructor(){this.enabled=true;this.audio=new Audio('../assets/paper-worlds.mp3');this.audio.loop=true;this.audio.volume=.24;this.ctx=null;}
 start(){if(!this.enabled)return;this.ctx??=new AudioContext();this.ctx.resume().catch(()=>{});this.audio.play().catch(()=>{});}
 toggle(){this.enabled=!this.enabled;if(this.enabled)this.start();else{this.audio.pause();this.ctx?.suspend()}return this.enabled;}
 suspend(){this.audio.pause();this.ctx?.suspend()}
 tone(from,to,duration=.14,gain=.045,delay=0,type='sine'){if(!this.enabled||!this.ctx)return;const c=this.ctx,t=c.currentTime+delay,o=c.createOscillator(),a=c.createGain();o.type=type;o.frequency.setValueAtTime(from,t);o.frequency.exponentialRampToValueAtTime(to,t+duration);a.gain.setValueAtTime(.0001,t);a.gain.exponentialRampToValueAtTime(gain,t+.012);a.gain.exponentialRampToValueAtTime(.0001,t+duration);o.connect(a).connect(c.destination);o.start(t);o.stop(t+duration+.02)}
 rustle(){if(!this.enabled||!this.ctx)return;const c=this.ctx,b=c.createBuffer(1,c.sampleRate*.16,c.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.exp(-i/d.length*6)*.06;const s=c.createBufferSource(),f=c.createBiquadFilter();s.buffer=b;f.type='highpass';f.frequency.value=1000;s.connect(f).connect(c.destination);s.start()}
 jump(){this.tone(320,740,.18,.05);this.rustle()}
 land(){this.tone(120,65,.09,.035)}
 open(secret){this.rustle();this.tone(660,660,.18,.025);if(secret){this.tone(830,830,.2,.025,.09);this.tone(990,990,.24,.022,.18)}}
 obstacle(type){if(type===0){this.tone(520,520,.12,.025);this.tone(390,390,.12,.02,.13)}if(type===1){this.tone(720,1000,.11,.018);this.tone(960,680,.15,.018,.14)}if(type===2)this.tone(190,145,.08,.024)}
}
