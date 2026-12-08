import * as T from '../atelier/vendor/three.module.js';
import {batch} from './batch.js';
import {BaggageWorld} from './world.js?v=20261207-course-final';
import {createPlayer,stepPlayer,obstaclesAt,wrap} from './physics.js';
import {BagState,noteFor} from './bag-state.js';
import {buildEncounter,encounterAt,airportObstacles,animateEncounter} from './encounters.js';
const modulo=n=>((n%3)+3)%3;
export class PlayWorld extends BaggageWorld{
 constructor(canvas,image){
  super(canvas);this.player=createPlayer();this.time=0;this.bagState=new BagState();this.focusX=0;this.instances=[];this.belt=[];this.scene.fog=new T.Fog('#eee8dc',26,54);
  this.root.children.filter(o=>Math.abs(o.position.x)===7.3&&o.position.z===2.9).forEach(o=>o.visible=false);
  for(let x of[-9,9]){this.box(1.85,4.9,.22,'#e9dfc9',x,2.5,-4.58);this.box(1.87,.12,.32,'#c7a362',x,4.92,-4.5)}
  this.slats.forEach(m=>m.visible=false);
  this.slab(18,1.6,.29,'#294945',0,.73,2.65,this.root,.02);this.box(18,.045,.06,'#c7a362',0,.88,3.46);
  for(let i=0;i<64;i++){let m=this.slab(.27,1.5,.04,i%2?'#65706a':'#737b72',-9+i*18/64,.91,2.65,this.root,.012);this.belt.push(m)}
  const regularLines=[['people','pleasing'],['the','situationship'],['47 open','tabs']];
  this.bags.forEach((b,i)=>this.replaceNote(b,regularLines[i],43));
  const secretLines=[['not yours','to carry'],['you get to','start over'],['your next','chapter']];
  this.secrets=secretLines.map((lines,i)=>{let b=this.makeBag(i);this.replaceNote(b,lines,40);b.secret=true;return b});
  const allBags=[...this.bags,...this.secrets];
  allBags.forEach(b=>{batch(b.lid);batch(b.scene);batch(b.g,[b.lid,b.scene])});this.extras.forEach(g=>batch(g));
  batch(this.root,[...allBags.map(b=>b.g),...this.extras,...this.belt,this.airplane]);
  const originals=[];this.root.traverse(o=>originals.push(o));
  for(let n=0;n<3;n++){
   let root=n===0?this.root:this.root.clone(true);if(n)this.scene.add(root);let nodes=[];root.traverse(o=>nodes.push(o));let copy=o=>nodes[originals.indexOf(o)];
   const copyBag=b=>({g:copy(b.g),lid:copy(b.lid),scene:copy(b.scene),index:b.index,secret:!!b.secret});
   let inst={root,chunk:n-1,bags:this.bags.map(copyBag),secrets:this.secrets.map(copyBag),extras:this.extras.map(copy),belt:this.belt.map(copy),airplane:copy(this.airplane),encounters:[0,1,2].map(type=>buildEncounter(this,type))};
   inst.encounters.forEach(m=>this.scene.add(m.g));this.instances.push(inst);
  }
  this.hit=[];this.instances.forEach(inst=>[...inst.bags,...inst.secrets].forEach(b=>b.g.traverse(o=>{if(o.isMesh){o.userData.instance=inst;o.userData.case=b;this.hit.push(o)}})));
  // Explicit atlas bounds keep the wide contact stride intact and anchor every pose at the hips.
  this.spriteFrames=[{x:0,w:440,hip:285,foot:713},{x:440,w:650,hip:775,foot:703},{x:1090,w:550,hip:1355,foot:705},{x:1640,w:532,hip:1905,foot:713}];
  this.textures=this.spriteFrames.map(f=>{let tx=new T.Texture(image);tx.colorSpace=T.SRGBColorSpace;tx.repeat.set(f.w/2172,1);tx.offset.x=f.x/2172;tx.needsUpdate=true;return tx});
  this.runner=new T.Mesh(new T.PlaneGeometry(1,.84).translate(0,.42,0),new T.MeshBasicMaterial({map:this.textures[0],transparent:true,alphaTest:.12,side:T.DoubleSide,toneMapped:false}));this.scene.add(this.runner);
  this.shadow=new T.Mesh(new T.CircleGeometry(.12,20),new T.MeshBasicMaterial({color:'#294945',transparent:true,opacity:.2,depthWrite:false}));this.shadow.rotation.x=-Math.PI/2;this.shadow.scale.y=.4;this.scene.add(this.shadow);
  this.idle=true;this.viewWidth=0;this.viewHeight=0;this.renderer.shadowMap.autoUpdate=false;this.renderer.shadowMap.needsUpdate=true;
  this.camera.position.set(0,3.25,13.8);this.camera.lookAt(0,2.15,.4);this.camera.fov=33;this.camera.updateProjectionMatrix();
 }
 replaceNote(b,lines,size){const old=b.lid.children.find(m=>m.isMesh&&m.geometry.type==='PlaneGeometry'&&m.position.y<0);if(old){old.removeFromParent();old.geometry.dispose();old.material.map.dispose();old.material.dispose()}let note=this.text(lines,1.88,1.25,0,-.063,.77,{color:'#6b1025',bg:'#fff2d9',hand:true,size,family:'Georgia, serif',weight:'600'},b.lid);const material=note.material;note.material=new T.MeshBasicMaterial({map:material.map,side:T.DoubleSide,toneMapped:false});material.dispose();note.rotation.x=Math.PI/2;}
 setIdle(value){this.idle=value;}
 step(dt,axis,jump){if(this.bagState.active)return;const grounded=this.player.grounded;this.time+=dt;const obstacles=[...obstaclesAt(this.player.x,this.time),...airportObstacles(this.player.x,this.time)];stepPlayer(this.player,axis,jump,dt,obstacles);return {jumped:jump&&grounded,landed:!grounded&&this.player.grounded};}
 animate(dt){this.bagState.update(dt);const item=this.bagState.item;const offset=this.camera.aspect<1?-.65:-2.3;let target=0;if(item)target=item.chunk*18+(item.secret?2.25:wrap(-5.8+item.index*5.8-this.time*.48))-this.player.x+offset;this.focusX+=(target-this.focusX)*(1-Math.exp(-dt*8));}
 open(item){return this.bagState.open(item)}
 close(){this.bagState.close()}
 pick(x,y){const r=this.canvas.getBoundingClientRect();this.pointer.set((x-r.left)/r.width*2-1,-(y-r.top)/r.height*2+1);this.ray.setFromCamera(this.pointer,this.camera);const visible=this.hit.filter(o=>{for(let p=o;p;p=p.parent)if(!p.visible)return false;return true});let h=this.ray.intersectObjects(visible,false)[0];if(!h)return null;let {instance,case:b}=h.object.userData;return {id:`${instance.chunk}:${b.secret?'secret':b.index}`,chunk:instance.chunk,index:b.index,secret:b.secret,note:noteFor(b.index,b.secret)};}
 openShared(index){const chunk=index;this.player.x=chunk*18;this.open({id:`${chunk}:secret`,chunk,index,secret:true,note:noteFor(index,true)});}
 nearbyEncounter(){return airportObstacles(this.player.x,this.time).find(o=>Math.abs(o.x-this.player.x)<o.half+.5)}
 reset(){this.player=createPlayer();this.bagState.reset();this.focusX=0;this.time=0;}
 render(){
  const t=this.time,p=this.player,center=Math.floor((p.x+9)/18),w=this.canvas.clientWidth,h=this.canvas.clientHeight;
  if(w!==this.viewWidth||h!==this.viewHeight){this.viewWidth=w;this.viewHeight=h;this.renderer.setSize(w,h,false);this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));this.camera.aspect=w/h;this.camera.fov=w/h<1?42:33;this.camera.updateProjectionMatrix()}
  const offset=(this.camera.aspect<1?-.65:-2.3)-this.focusX,selected=this.bagState.item;
  const q=this.bagState.amount,amount=q*q*(3-2*q);
  const poseBag=(b,id)=>{const open=selected?.id===id?amount:0;b.lid.rotation.x=-open*1.85;b.scene.visible=open>.02;b.scene.scale.set(.32,Math.max(.001,open*.25),.32);return open;};
  this.instances.forEach((inst,n)=>{
   inst.chunk=center+n-1;inst.root.position.x=inst.chunk*18-p.x+offset;
   inst.belt.forEach((m,i)=>m.position.x=wrap(-9+i*18/64-t*.48));
   inst.bags.forEach((b,i)=>{b.g.position.set(wrap(-5.8+i*5.8-t*.48),.99,2.6);b.g.rotation.y=0;const open=poseBag(b,`${inst.chunk}:${i}`);b.g.scale.setScalar(.64+open*.12)});
   inst.secrets.forEach((b,i)=>{b.g.visible=i===modulo(inst.chunk);if(!b.g.visible)return;const open=poseBag(b,`${inst.chunk}:secret`);b.g.position.set(2.25,.99,3.04);b.g.rotation.y=0;b.g.scale.setScalar(.29+open*.47)});
   inst.extras.forEach((g,i)=>{g.position.set(wrap(-3+i*5.8-t*.25),.99,-1.8);g.scale.setScalar(.5);g.rotation.y=.2});inst.airplane.position.x=wrap(-4.4+t*.08);
   const data=encounterAt(inst.chunk,t);inst.encounters.forEach((m,i)=>{m.g.visible=i===data.type;if(m.g.visible){m.g.position.set(data.x-p.x+offset,.99,2.95);animateEncounter(m,data,t)}});
  });
  const frame=this.idle?0:!p.grounded?3:p.moving?[1,2][Math.floor(p.distance*2.4)%2]:0;const f=this.spriteFrames[frame];this.runner.material.map=this.textures[frame];this.runner.scale.x=.84*f.w/724;this.runner.position.set(offset+.84*(f.x+f.w/2-f.hip)/724,.99+p.y-.84*(724-f.foot)/724,3.32);this.runner.quaternion.copy(this.camera.quaternion);this.shadow.position.set(offset,.95,3.32);this.shadow.material.opacity=.18/(1+p.y*2);
  this.renderer.shadowMap.needsUpdate=true;this.renderer.render(this.scene,this.camera);
 }
}
