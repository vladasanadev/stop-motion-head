import {PlayWorld} from './play-world.js';
const canvas=document.querySelector('canvas'),status=document.querySelector('#status'),hint=document.querySelector('#hint');let world,last=performance.now(),jump=false,paused=true,started=false,accumulator=0;
function say(s){status.textContent=s;clearTimeout(say.timer);say.timer=setTimeout(()=>status.textContent='',2500)}
const audio=new Audio('../assets/paper-worlds.mp3');audio.loop=true;audio.volume=.48;let ctx;
function rustle(){ctx??=new AudioContext();ctx.resume();let b=ctx.createBuffer(1,ctx.sampleRate*.16,ctx.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.exp(-i/d.length*6)*.08;let s=ctx.createBufferSource();s.buffer=b;s.connect(ctx.destination);s.start()}
function sync(){const b=document.querySelector('#pause');b.setAttribute('aria-pressed',String(paused));b.setAttribute('aria-label',paused?'Start running':'Pause running');b.textContent=paused?'▶':'Ⅱ';hint.textContent=started?(paused?'tap anywhere to resume':'tap anywhere to jump'):'tap anywhere to start';hint.classList.toggle('hidden',started&&!paused)}
function tap(){if(!world)return;if(paused){paused=false;started=true;}else jump=true;sync()}
try{const im=new Image();im.src='./assets/vlada-profile-sheet.png';await im.decode();world=new PlayWorld(canvas,im);world.setIdle(true);sync();world.render()}catch(e){say('The airport could not load. Please reload.');throw e}
canvas.addEventListener('pointerdown',e=>{e.preventDefault();tap();if(world.pick(e.clientX,e.clientY))rustle();canvas.focus()});
window.addEventListener('keydown',e=>{if(e.code==='Space'||e.code==='ArrowUp'){e.preventDefault();if(!e.repeat)tap()}if(e.code==='Escape'){paused=!paused;started=true;jump=false;sync()}});
document.querySelector('#pause').onclick=()=>{paused=!paused;started=true;jump=false;sync()};document.querySelector('#reset').onclick=()=>{world.reset();jump=false;paused=true;started=false;accumulator=0;sync()};
document.querySelector('#sound').onclick=async()=>{if(audio.paused){await audio.play();document.querySelector('#sound').setAttribute('aria-pressed','true')}else{audio.pause();document.querySelector('#sound').setAttribute('aria-pressed','false')}};
function suspend(){paused=true;jump=false;audio.pause();document.querySelector('#sound').setAttribute('aria-pressed','false');sync()}window.addEventListener('blur',suspend);document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend()});
function frame(now){const dt=Math.min(.08,(now-last)/1000);last=now;if(!paused){accumulator+=dt;while(accumulator>=1/60){world.step(1/60,1,jump);jump=false;accumulator-=1/60;}}else accumulator=0;world.setIdle(paused);world.render();requestAnimationFrame(frame)}requestAnimationFrame(frame);
