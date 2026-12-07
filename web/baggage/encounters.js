import * as T from '../atelier/vendor/three.module.js';
import {batch} from './batch.js';
const C={ink:'#294945',mint:'#acc6b0',cream:'#fff2d9',red:'#ad1633',rose:'#e48e94',gold:'#c7a362',skin:'#e7ba94'};
export function encounterAt(chunk,time){const type=((chunk%3)+3)%3,phase=(time+chunk*1.7)%8;return {id:`airport:${chunk}`,type,x:chunk*18+5.1+(type===1?Math.sin(time*1.7)*.34:0),half:type===2?.55:.42,height:type===0?.64:type===1?.55:.61,active:type!==0||phase<5,phase};}
export function airportObstacles(x,time){const k=Math.floor((x+9)/18);return [k-1,k,k+1].map(c=>encounterAt(c,time)).filter(o=>o.active)}
function circle(w,r,col,x,y,z,g){const m=w.mesh(new T.CircleGeometry(r,20),col,g);m.position.set(x,y,z);return m}
function limb(w,col,x,y,length,angle,g,width=.1){const p=new T.Group();p.position.set(x,y,0);g.add(p);w.card(width,length,.09,col,0,-length/2,0,p,width/2);p.rotation.z=angle;return p}
export function buildEncounter(w,type){const g=new T.Group();const animated=[];let gate=null;
 if(type===0){
  // A uniformed paper guard stands behind a hinged striped security arm.
  const person=new T.Group();person.position.set(-.48,0,-.25);g.add(person);
  for(const x of[-.12,.12]){limb(w,C.ink,x,.5,.48,0,person,.13);w.card(.22,.09,.16,C.ink,x,.045,.04,person,.035)}
  w.card(.5,.5,.16,C.ink,0,.73,0,person,.08);w.box(.045,.43,.02,C.gold,0,.74,.095,person);
  circle(w,.2,C.skin,0,1.16,.025,person);w.card(.43,.11,.16,C.ink,0,1.32,.02,person,.04);w.box(.45,.035,.17,C.gold,0,1.27,.09,person);
  for(const x of[-.065,.065])circle(w,.015,C.ink,x,1.17,.04,person);w.card(.08,.1,.025,C.gold,.14,.83,.105,person,.02);
  limb(w,C.ink,-.23,.91,.32,-.18,person);const arm=limb(w,C.ink,.23,.91,.3,1.2,person);circle(w,.065,C.skin,0,-.34,.01,arm);animated.push(arm);
  w.box(.09,.62,.09,C.gold,.07,.31,.2,g);w.slab(.27,.25,.06,C.ink,.07,.03,.2,g,.06);
  gate=new T.Group();gate.position.set(.07,.64,.2);g.add(gate);w.card(.9,.1,.06,C.cream,.4,0,0,gate,.03);
  for(let i=0;i<5;i++){const m=w.box(.08,.1,.065,C.red,i*.18+.03,0,.005,gate);m.rotation.z=-.3}
  batch(person,animated);batch(g,[person,gate]);batch(gate);
 }else if(type===1){
  // A small impatient traveller, clutching a balloon with paper sound marks.
  for(const x of[-.09,.09]){limb(w,C.ink,x,.25,.22,0,g,.1);w.card(.17,.08,.14,C.red,x,.04,.03,g,.03)}
  w.card(.36,.32,.12,C.gold,0,.39,0,g,.09);circle(w,.16,C.skin,0,.72,.015,g);
  w.card(.29,.1,.09,C.red,0,.84,.03,g,.05);for(const x of[-.055,.055])circle(w,.013,C.ink,x,.75,.03,g);circle(w,.033,C.red,0,.66,.04,g);
  animated.push(limb(w,C.gold,-.17,.51,.2,-1.6,g,.09),limb(w,C.gold,.17,.51,.2,1.7,g,.09));
  w.curve([[.2,.52,.015],[.4,.95,0],[.34,1.3,0]],C.cream,.009,g);const balloon=circle(w,.18,C.rose,.34,1.46,0,g);balloon.scale.y=1.2;
  for(let i=0;i<3;i++){let mark=w.card(.035,.11,.02,C.red,-.26-i*.06,.75+i*.09,.04,g,.012);mark.rotation.z=-.65+i*.35;animated.push(mark)}
  batch(g,animated);
 }else{
  // Brass luggage trolley with mismatched parcels and a dangling paper tag.
  for(let x of[-.43,.43]){const wheel=w.mesh(new T.CylinderGeometry(.12,.12,.08,12),C.ink,g);wheel.rotation.x=Math.PI/2;wheel.position.set(x,.12,.12)}
  w.slab(1.05,.5,.06,C.gold,0,.26,0,g,.07);
  for(let x of[-.43,.43])w.box(.045,1.03,.045,C.gold,x,.75,-.18,g);
  w.curve([[-.43,1.23,-.18],[-.4,1.35,-.18],[.4,1.35,-.18],[.43,1.23,-.18]],C.gold,.035,g);
  w.card(.8,.34,.36,C.red,0,.46,0,g,.07);for(let x of[-.25,.25])w.box(.055,.33,.02,C.gold,x,.46,.19,g);
  w.card(.5,.28,.3,C.mint,-.1,.78,-.02,g,.05);w.box(.04,.27,.02,C.cream,-.1,.78,.14,g);w.bow(g,-.1,.95,0,C.cream).scale.setScalar(.15);
  const tag=w.card(.14,.23,.018,C.cream,.37,.58,.22,g,.02);tag.rotation.z=-.18;batch(g);
 }
 return {g,animated,gate,type};
}
export function animateEncounter(model,data,t){if(model.type===0){model.gate.rotation.z=data.active?0:1.4;model.animated[0].rotation.z=data.active?1.2:.2}else if(model.type===1){model.animated[0].rotation.z=-1.6+Math.sin(t*8)*.12;model.animated[1].rotation.z=1.7-Math.sin(t*8)*.12;model.g.position.y=.99+Math.abs(Math.sin(t*7))*.035;for(let i=2;i<model.animated.length;i++)model.animated[i].visible=Math.sin(t*6+i)>.1}}
