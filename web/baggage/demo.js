import {PlayWorld} from './play-world.js?v=retro-stride';
import {obstaclesAt} from './physics.js';
import {airportObstacles} from './encounters.js';
const canvas=document.querySelector('canvas'),status=document.querySelector('output');
const im=new Image();im.src='./assets/vlada-profile-run-v2.png';await im.decode();
const world=new PlayWorld(canvas,im);world.render();world.renderer.setPixelRatio(1);
const events=[];let busy=false,raf,secretOpened=false;
function size(){document.querySelector('#stage').style.transform=`scale(${Math.min(innerWidth/1920,innerHeight/1080)})`}addEventListener('resize',size);size();
function tick(i){const t=i/30;
 if(i===42){world.open({id:'0:1',chunk:0,index:1,secret:false,note:'the situationship'});events.push({t,type:'open'})}
 if(i===108){world.close();events.push({t,type:'close'})}
 if(i>=156&&!secretOpened&&world.player.grounded){secretOpened=true;world.open({id:'0:secret',chunk:0,index:0,secret:true,note:'not yours to carry'});events.push({t,type:'secret'})}
 if(i===228){world.close();events.push({t,type:'close'})}
 world.animate(1/30);
 let axis=t<.2?0:1;
 if(i<42){const target=-world.time*.48;if(target-world.player.x<1.5)axis=0}
 if(!world.bagState.active){const p=world.player,near=[...obstaclesAt(p.x,world.time),...airportObstacles(p.x,world.time)].filter(o=>o.x>p.x&&o.x-p.x<o.half+.58&&p.y<o.height).sort((a,b)=>a.x-b.x)[0];const event=world.step(1/30,axis,axis>0&&!!near&&p.grounded);if(event?.jumped)events.push({t,type:'jump'});if(event?.landed)events.push({t,type:'land'})}
 world.setIdle(!axis||world.bagState.active);world.render();
}
world.render();
document.querySelector('#preview').onclick=()=>{if(busy)return;cancelAnimationFrame(raf);world.reset();events.length=0;secretOpened=false;let i=0,last=performance.now(),a=0;const draw=now=>{a+=Math.min(.1,(now-last)/1000);last=now;while(a>=1/30&&i<450){tick(i++);a-=1/30}if(i<450)raf=requestAnimationFrame(draw);else status.textContent='Preview finished'};raf=requestAnimationFrame(draw)};
document.querySelector('#export').onclick=async()=>{if(busy)return;busy=true;cancelAnimationFrame(raf);world.reset();events.length=0;secretOpened=false;try{let r=await fetch('/api/render/start',{method:'POST'});if(!r.ok)throw Error('Start the local capture server first');for(let i=0;i<450;i++){tick(i);const b=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.97));r=await fetch('/api/render/frame?n='+i,{method:'POST',body:b});if(!r.ok)throw Error('Frame export failed');status.textContent='Recording '+Math.round(i/4.5)+'%'}r=await fetch('/api/render/finish',{method:'POST'});if(!r.ok)throw Error('Encoding failed');status.textContent='Film saved · 1920 × 1080 · 15 seconds';const blob=new Blob([JSON.stringify(events)],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='airport-demo-sounds.json';document.body.append(a);a.textContent='Download sound timings';a.style.cssText='position:fixed;bottom:60px;left:12px';}catch(e){status.textContent=e.message}finally{busy=false}};
