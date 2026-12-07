import {PlayWorld} from './play-world.js?v=20261207-course-final';
import {AirportSound} from './sound.js';
import {sharedNote} from './bag-state.js';
const $=s=>document.querySelector(s),canvas=$('canvas'),hint=$('#hint'),status=$('#status'),reading=$('#reading'),sound=new AirportSound();
let world,last=performance.now(),jump=false,paused=true,started=false,accumulator=0,lastEncounter='',wasReading=false;
function say(text){status.textContent=text;clearTimeout(say.timer);say.timer=setTimeout(()=>status.textContent='',3000)}
function sync(){const active=world?.bagState.active,item=world?.bagState.item;
 $('#pause').disabled=!!active;$('#pause').setAttribute('aria-pressed',String(paused));$('#pause').setAttribute('aria-label',paused?'Start running':'Pause running');$('#pause').textContent=paused?'▶':'Ⅱ';
 hint.hidden=!!active;hint.innerHTML=started?(paused?'tap to resume<br><span>tap a suitcase to open</span>':'tap to jump · tap a suitcase to open'):'tap to run · tap again to jump<br><span>tap a suitcase to open</span>';
 reading.hidden=!active;if(active){$('#note').textContent=item.note;$('#bag-caption').textContent=item.secret?'a little something to pass on':'leave it in 2026';$('#share-bag').hidden=!item.secret;$('#close-bag').disabled=!world.bagState.target;$('#close-bag').firstChild.textContent=paused?'close suitcase ':'close & continue ';}
}
function tap(){if(!world||world.bagState.active)return;sound.start();if(paused){paused=false;started=true;}else if(world.player.grounded)jump=true;sync()}
function close(){if(!world?.bagState.active)return;world.close();sound.rustle();sync();canvas.focus()}
try{const im=new Image();im.src='./assets/vlada-profile-sheet.png';await im.decode();world=new PlayWorld(canvas,im);const note=sharedNote(location.search);if(note!==null)world.openShared(note);world.setIdle(true);world.render();sync()}catch(e){say('The airport could not load. Please reload.');throw e}
canvas.addEventListener('pointerdown',e=>{e.preventDefault();sound.start();const item=world.pick(e.clientX,e.clientY);if(item){jump=false;const opening=world.open(item);sound.open(opening&&item.secret);sync()}else tap();canvas.focus()});
window.addEventListener('keydown',e=>{if(e.code==='Escape'){if(world.bagState.active)close();else{paused=!paused;started=true;jump=false;sync()}return}if(e.target instanceof HTMLButtonElement)return;if(e.code==='Space'||e.code==='ArrowUp'){e.preventDefault();if(!e.repeat)tap()}});
$('#pause').onclick=()=>{if(world.bagState.active)return;sound.start();paused=!paused;started=true;jump=false;sync()};
$('#reset').onclick=()=>{world.reset();jump=false;paused=true;started=false;accumulator=0;lastEncounter='';say('');history.replaceState(null,'',location.pathname);sync()};
$('#close-bag').onclick=close;
$('#sound').onclick=()=>{const enabled=sound.toggle();$('#sound').setAttribute('aria-pressed',String(enabled));$('#sound').setAttribute('aria-label',enabled?'Mute sound':'Enable sound')};
$('#share-bag').onclick=async()=>{const item=world.bagState.item;if(!item?.secret)return;const url=new URL(location.href);url.search='';url.searchParams.set('note',item.index);url.hash='';const data={title:'A little less baggage',text:item.note,url:url.href};try{if(navigator.share){await navigator.share(data)}else{await navigator.clipboard.writeText(url.href);say('little bag link copied')}}catch(e){if(e.name!=='AbortError'){try{await navigator.clipboard.writeText(url.href);say('little bag link copied')}catch{say(url.href)}}}};
function suspend(){paused=true;jump=false;sound.suspend();sync()}window.addEventListener('blur',suspend);document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend()});
function frame(now){const dt=Math.min(.08,(now-last)/1000);last=now;world.animate(dt);const active=world.bagState.active;
 if(active!==wasReading){wasReading=active;sync()}
 if(!paused&&!active){accumulator+=dt;while(accumulator>=1/60){const event=world.step(1/60,1,jump);jump=false;if(event?.jumped)sound.jump();if(event?.landed)sound.land();accumulator-=1/60}
 const near=world.nearbyEncounter();if(near&&near.id!==lastEncounter){lastEncounter=near.id;sound.obstacle(near.type);say(['security check · wait for the arm, or jump','tiny traveller, very big feelings · jump','one overpacked trolley · jump'][near.type])}
 }else accumulator=0;
 sound.audio.volume=active?.12:.24;world.setIdle(paused||active);world.render();requestAnimationFrame(frame)
}requestAnimationFrame(frame);
