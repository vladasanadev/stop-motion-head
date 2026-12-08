import {GiftWorld} from './scene.js';
const canvas=document.querySelector('canvas'),status=document.querySelector('#status');
const load=src=>new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=reject;img.src=src});
const [background,characters]=await Promise.all([load('./assets/world.png'),load('./assets/characters.png')]);
const world=new GiftWorld(canvas,background,characters);
const music=new Audio('./assets/score.mp3');music.loop=true;music.volume=.7;
let time=0,last=performance.now(),paused=matchMedia('(prefers-reduced-motion: reduce)').matches,exporting=false;
if(paused){document.querySelector('#pause').textContent='▶';document.querySelector('#pause').setAttribute('aria-label','Play animation')}
function loop(now){const dt=Math.min(.05,(now-last)/1000);last=now;if(!exporting){if(!paused)time+=dt;world.render(time)}requestAnimationFrame(loop)}requestAnimationFrame(loop);
document.querySelector('#pause').onclick=()=>{paused=!paused;document.querySelector('#pause').textContent=paused?'▶':'Ⅱ';document.querySelector('#pause').setAttribute('aria-label',paused?'Play animation':'Pause animation');if(paused)music.pause()};
document.querySelector('#sound').onclick=async()=>{if(music.paused){music.currentTime=time%15;await music.play();document.querySelector('#sound').style.opacity=1}else{music.pause();document.querySelector('#sound').style.opacity=.4}};
canvas.addEventListener('pointerdown',event=>{const rect=canvas.getBoundingClientRect();world.burst((event.clientX-rect.left)/rect.width*1672,(event.clientY-rect.top)/rect.height*941,time)});
if(new URLSearchParams(location.search).has('capture'))document.body.classList.add('capture');
async function post(url,body){const response=await fetch(url,{method:'POST',body});const result=await response.json();if(!response.ok)throw new Error(result.error||'Capture failed');return result}
document.querySelector('#record').onclick=async()=>{if(exporting)return;exporting=true;music.pause();const button=document.querySelector('#record');button.disabled=true;try{world.bursts=[];await post('/api/render/start');for(let frame=0;frame<450;frame++){world.render(frame/30);const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.97));await post(`/api/render/frame?n=${frame}`,blob);status.textContent=`Recording ${Math.round((frame+1)/450*100)}%`}const result=await post('/api/render/finish');status.textContent='Recording complete';button.textContent='Recorded';console.info(result)}catch(error){status.textContent=error.message;button.disabled=false}finally{exporting=false;time=0}};
