import * as T from '../atelier/vendor/three.module.js';
import {batch} from './batch.js';
import {BaggageWorld,notes} from './world.js';
import {createPlayer,stepPlayer,obstaclesAt,wrap} from './physics.js';
export class PlayWorld extends BaggageWorld{
 constructor(canvas,image){super(canvas);this.player=createPlayer();this.time=0;this.opened=new Map();this.instances=[];this.belt=[];this.scene.fog=new T.Fog('#eee8dc',26,54);

 this.root.children.filter(o=>Math.abs(o.position.x)===7.3&&o.position.z===2.9).forEach(o=>o.visible=false);
 for(let x of[-9,9]){this.box(1.85,4.9,.22,'#e9dfc9',x,2.5,-4.58);this.box(1.87,.12,.32,'#c7a362',x,4.92,-4.5);}
 // One continuous front belt connects repeating terminal modules.
 this.slats.forEach(m=>m.visible=false);
 this.slab(18,1.6,.29,'#294945',0,.73,2.65,this.root,.02);this.box(18,.045,.06,'#c7a362',0,.88,3.46);
 for(let i=0;i<64;i++){let m=this.slab(.27,1.5,.04,i%2?'#65706a':'#737b72',-9+i*18/64,.91,2.65,this.root,.012);this.belt.push(m)}
 this.bags.forEach((b,i)=>{const old=b.lid.children.find(m=>m.isMesh&&m.geometry.type==='PlaneGeometry'&&m.position.y<0);if(old){b.lid.remove(old);old.geometry.dispose();old.material.map.dispose();old.material.dispose();}
 let note=this.text(notes[i],1.88,1.25,0,-.063,.77,{color:'#ad1633',bg:'#fff2d9',hand:true,size:10},b.lid);note.rotation.x=Math.PI/2;});

 this.bags.forEach(b=>{batch(b.lid);batch(b.scene);batch(b.g,[b.lid,b.scene])});this.extras.forEach(g=>batch(g));
 batch(this.root,[...this.bags.map(b=>b.g),...this.extras,...this.belt,this.airplane]);
 const originals=[];this.root.traverse(o=>originals.push(o));
 for(let n=0;n<3;n++){let root=n===0?this.root:this.root.clone(true);if(n)this.scene.add(root);let nodes=[];root.traverse(o=>nodes.push(o));let copy=o=>nodes[originals.indexOf(o)];let inst={root,chunk:n-1,bags:this.bags.map(b=>({g:copy(b.g),lid:copy(b.lid),scene:copy(b.scene),index:b.index})),extras:this.extras.map(copy),belt:this.belt.map(copy),airplane:copy(this.airplane)};this.instances.push(inst);}
 this.hit=[];this.instances.forEach(inst=>inst.bags.forEach(b=>b.g.traverse(o=>{if(o.isMesh){o.userData.instance=inst;o.userData.case=b;this.hit.push(o)}})));
 this.textures=[0,1,2,3].map(i=>{let tx=new T.Texture(image);tx.colorSpace=T.SRGBColorSpace;tx.repeat.set(.25,1);tx.offset.x=i*.25;tx.needsUpdate=true;return tx});
 this.runner=new T.Mesh(new T.PlaneGeometry(.84*image.width/4/image.height,.84).translate(0,.42,0),new T.MeshBasicMaterial({map:this.textures[0],transparent:true,alphaTest:.12,side:T.DoubleSide,toneMapped:false}));this.scene.add(this.runner);
 this.shadow=new T.Mesh(new T.CircleGeometry(.12,20),new T.MeshBasicMaterial({color:'#294945',transparent:true,opacity:.2,depthWrite:false}));this.shadow.rotation.x=-Math.PI/2;this.shadow.scale.y=.4;this.scene.add(this.shadow);this.idle=true;this.viewWidth=0;this.viewHeight=0;
 this.renderer.shadowMap.autoUpdate=false;this.renderer.shadowMap.needsUpdate=true;this.camera.position.set(0,3.25,13.8);this.camera.lookAt(0,2.15,.4);this.camera.fov=33;this.camera.updateProjectionMatrix();
 }
 setIdle(value){this.idle=value;}
 step(dt,axis,jump){this.time+=dt;stepPlayer(this.player,axis,jump,dt,obstaclesAt(this.player.x,this.time));}
 toggle(id){if(this.opened.has(id))this.opened.delete(id);else this.opened.set(id,this.time);if(this.opened.size>24)this.opened.delete(this.opened.keys().next().value);}
 interact(){let a=obstaclesAt(this.player.x,this.time).sort((a,b)=>Math.abs(a.x-this.player.x)-Math.abs(b.x-this.player.x))[0];if(a&&Math.abs(a.x-this.player.x)<2.5){this.toggle(a.id);return notes[a.index]}return null;}
 pick(x,y){const r=this.canvas.getBoundingClientRect();this.pointer.set((x-r.left)/r.width*2-1,-(y-r.top)/r.height*2+1);this.ray.setFromCamera(this.pointer,this.camera);let h=this.ray.intersectObjects(this.hit,false)[0];if(!h)return null;let {instance,case:b}=h.object.userData;this.toggle(`${instance.chunk}:${b.index}`);return notes[b.index];}
 reset(){this.player=createPlayer();this.opened.clear();this.time=0;}
 render(){const t=this.time,p=this.player,center=Math.floor((p.x+9)/18);
 const w=this.canvas.clientWidth,h=this.canvas.clientHeight;if(w!==this.viewWidth||h!==this.viewHeight){this.viewWidth=w;this.viewHeight=h;this.renderer.setSize(w,h,false);this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));this.camera.aspect=w/h;this.camera.fov=w/h<1?42:33;this.camera.updateProjectionMatrix();}
 const offset=this.camera.aspect<1?-.65:-2.3;

 this.instances.forEach((inst,n)=>{inst.chunk=center+n-1;inst.root.position.x=inst.chunk*18-p.x+offset;
 inst.belt.forEach((m,i)=>m.position.x=wrap(-9+i*18/64-t*.48));
 inst.bags.forEach((b,i)=>{b.g.position.set(wrap(-5.8+i*5.8-t*.48),.99,2.6);b.g.rotation.y=0;b.g.scale.setScalar(.64);let at=this.opened.get(`${inst.chunk}:${i}`),open=at===undefined?0:Math.min(1,(t-at)/.55);open=open*open*(3-2*open);b.lid.rotation.x=-open*1.85;b.scene.visible=open>.02;b.scene.scale.set(.32,Math.max(.001,open*.25),.32);});
 inst.extras.forEach((g,i)=>{g.position.set(wrap(-3+i*5.8-t*.25),.99,-1.8);g.scale.setScalar(.5);g.rotation.y=.2;});inst.airplane.position.x=wrap(-4.4+t*.08);
 });
 const frame=this.idle?0:!p.grounded?3:p.moving?[1,2][Math.floor(p.distance*4.8)%2]:0;this.runner.material.map=this.textures[frame];this.runner.position.set(offset,.99+p.y,3.32);this.runner.scale.x=1;this.runner.quaternion.copy(this.camera.quaternion);this.shadow.position.set(offset,.95,3.32);this.shadow.material.opacity=.18/(1+p.y*2);
 this.renderer.shadowMap.needsUpdate=true;this.renderer.render(this.scene,this.camera);
 }
}
