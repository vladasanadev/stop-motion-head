import * as T from '../atelier/vendor/three.module.js';
const C={cream:'#fff2d9',red:'#ad1633',rose:'#e48e94',ink:'#294945',mint:'#acc6b0',pale:'#e9dfc9',gold:'#c7a362',belt:'#53615d'};
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
const rounded=(w,h,r)=>{const s=new T.Shape(),x=-w/2,y=-h/2;s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.quadraticCurveTo(x+w,y,x+w,y+r);s.lineTo(x+w,y+h-r);s.quadraticCurveTo(x+w,y+h,x+w-r,y+h);s.lineTo(x+r,y+h);s.quadraticCurveTo(x,y+h,x,y+h-r);s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);return s};
export const notes=['people pleasing','the situationship','47 open tabs'];
export class BaggageWorld{
 constructor(canvas){this.canvas=canvas;this.scene=new T.Scene();this.scene.background=new T.Color('#eee8dc');this.camera=new T.PerspectiveCamera(32,16/9,.1,100);this.renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});this.renderer.setSize(1920,1080,false);this.renderer.setPixelRatio(1);this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFSoftShadowMap;this.renderer.toneMapping=T.NeutralToneMapping;this.renderer.toneMappingExposure=1.08;this.scene.add(new T.HemisphereLight('#fff9ec','#9fa997',2));let sun=new T.DirectionalLight('#fff4dc',3.1);sun.position.set(-8,17,10);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-15,right:15,top:13,bottom:-13,near:1,far:45});sun.shadow.normalBias=.025;sun.shadow.bias=-.00025;sun.shadow.radius=5;this.scene.add(sun);this.root=new T.Group();this.scene.add(this.root);this.materials=new Map();this.grain=this.paperTexture();this.hit=[];this.slats=[];this.bags=[];this.manual=null;this.selectedAt=0;this.build();this.ray=new T.Raycaster();this.pointer=new T.Vector2();}
 paperTexture(){let c=document.createElement('canvas');c.width=c.height=256;let x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,256,256);let seed=41;for(let i=0;i<16000;i++){seed=(seed*16807)%2147483647;let a=seed%256;seed=(seed*16807)%2147483647;let b=seed%256;x.fillStyle=`rgba(90,70,45,${.015+(i%4)*.009})`;x.fillRect(a,b,1,(i%3)+1)}let t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(2,2);t.colorSpace=T.SRGBColorSpace;return t}
 mat(color){if(!this.materials.has(color))this.materials.set(color,new T.MeshStandardMaterial({color,map:this.grain,roughness:1,metalness:0}));return this.materials.get(color)}
 mesh(geo,col,parent=this.root){let m=new T.Mesh(geo,this.mat(col));m.castShadow=true;m.receiveShadow=true;parent.add(m);return m}
 box(w,h,d,col,x=0,y=0,z=0,parent=this.root){let m=this.mesh(new T.BoxGeometry(w,h,d),col,parent);m.position.set(x,y,z);return m}
 card(w,h,depth,col,x,y,z,parent=this.root,r=.12){let g=new T.ExtrudeGeometry(rounded(w,h,r),{depth,bevelEnabled:false,curveSegments:12});g.translate(0,0,-depth/2);let m=this.mesh(g,col,parent);m.position.set(x,y,z);return m}
 slab(w,d,h,col,x,y,z,parent=this.root,r=.35){let m=this.card(w,d,h,col,x,y,z,parent,r);m.rotation.x=-Math.PI/2;return m}
 label(lines,w,h,{color=C.ink,bg=C.cream,hand=false,size=60,small='',family='',weight=''}={}){let c=document.createElement('canvas');c.width=1024;c.height=Math.round(1024*h/w);let x=c.getContext('2d');x.fillStyle=bg;x.fillRect(0,0,c.width,c.height);x.strokeStyle=color;x.lineWidth=2;x.strokeRect(20,20,c.width-40,c.height-40);x.fillStyle=color;x.textAlign='center';x.textBaseline='middle';let arr=Array.isArray(lines)?lines:[lines];let sy=c.height*.47;let px=size*1024/600*(hand?2.15:1);x.font=`${hand?'italic ':''}${weight?weight+' ':''}${px}px ${family||(hand?'"Snell Roundhand", "Baskerville", cursive':'"Avenir Next", Arial, sans-serif')}`;arr.forEach((s,i)=>x.fillText(s,512,sy+(i-(arr.length-1)/2)*px*1.1,920));if(small){x.font='46px "Avenir Next",Arial';x.fillText(small,512,c.height-44)}let tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=8;return new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({map:tx,roughness:1,side:T.DoubleSide}))}
 text(lines,w,h,x,y,z,opts={},parent=this.root){let m=this.label(lines,w,h,opts);m.position.set(x,y,z);parent.add(m);return m}
 curve(points,col,r=.035,parent=this.root){let path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));return this.mesh(new T.TubeGeometry(path,24,r,5,false),col,parent)}
 plant(x,z,scale=1){let g=new T.Group();g.position.set(x,.35,z);g.scale.setScalar(scale);this.root.add(g);this.mesh(new T.CylinderGeometry(.3,.23,.5,8),C.red,g).position.y=.25;for(let i=0;i<6;i++){let a=i*2.4,s=new T.Shape();s.moveTo(0,0);s.quadraticCurveTo(-.48,.52,0,1.05);s.quadraticCurveTo(.48,.52,0,0);let leaf=this.mesh(new T.ExtrudeGeometry(s,{depth:.035,bevelEnabled:false}),i%2?C.mint:C.ink,g);leaf.position.set(0,.5,0);leaf.rotation.set(.25*Math.sin(a),a,.45*Math.cos(a))}}
 path(u){let len=13.2+2*Math.PI*2.25,d=((u%1+1)%1)*len,r=2.25;if(d<6.6)return{x:-3.3+d,z:2.65,a:0};d-=6.6;if(d<Math.PI*r){let a=Math.PI/2-d/r;return{x:3.3+r*Math.cos(a),z:.4+r*Math.sin(a),a:Math.PI/2-a}}d-=Math.PI*r;if(d<6.6)return{x:3.3-d,z:-1.85,a:Math.PI};d-=6.6;let a=-Math.PI/2-d/r;return{x:-3.3+r*Math.cos(a),z:.4+r*Math.sin(a),a:Math.PI/2-a}}
 bow(parent,x,y,z,col=C.cream){let g=new T.Group();g.position.set(x,y,z);parent.add(g);for(let s of[-1,1]){let sh=new T.Shape();sh.moveTo(0,0);sh.bezierCurveTo(s*.65,.7,s*.95,.3,s*.65,.02);sh.quadraticCurveTo(s*.3,-.2,0,0);let m=this.mesh(new T.ExtrudeGeometry(sh,{depth:.035,bevelEnabled:false}),col,g);m.rotation.x=-.2;let tail=this.box(.16,.65,.035,col,s*.14,-.25,.01,g);tail.rotation.z=s*.25}this.box(.22,.18,.1,col,0,0,.07,g);
 for(let side of[-1,1]){this.curve([[side*.08,.02,.075],[side*.3,.2,.065],[side*.58,.25,.045]],'#e5d6b4',.012,g);let fold=this.box(.032,.39,.016,'#e5d6b4',side*.15,-.24,.04,g);fold.rotation.z=side*.25;}return g}
 build(){this.slab(18,11,.36,C.cream,0,0,0,this.root,.9);this.slab(18.08,11.08,.11,C.red,0,-.19,0,this.root,.92);this.slab(17.7,10.7,.03,C.pale,0,.2,0,this.root,.8);
 // The miniature terminal has open sides, folded arches and a quiet apron beyond.
 for(let i=-3;i<=3;i++){let x=i*2.25;this.card(2.07,4.4,.14,C.mint,x,2.5,-4.55,this.root,1);this.card(1.78,4.09,.04,'#cddcd2',x,2.54,-4.45,this.root,.88);this.box(.055,3.8,.07,C.cream,x,2.46,-4.38);this.box(1.8,.06,.07,C.cream,x,2.65,-4.38);this.box(1.8,.06,.07,C.cream,x,1.55,-4.38)}
 this.box(16.2,.2,.25,C.cream,0,4.77,-4.5);this.box(16.2,.35,.28,C.ink,0,.42,-4.45);
 let plane=new T.Group();plane.position.set(-3.9,3.4,-4.25);this.root.add(plane);let sh=new T.Shape();[[-1.1,0],[-.25,.12],[.25,.7],[.49,.7],[.22,.1],[1.2,0],[.24,-.1],[.49,-.5],[.25,-.5],[-.25,-.1],[-1,-.35],[-.8,0]].forEach((p,i)=>i?sh.lineTo(...p):sh.moveTo(...p));this.mesh(new T.ExtrudeGeometry(sh,{depth:.03,bevelEnabled:false}),C.cream,plane);plane.rotation.z=.1;this.airplane=plane;
 this.card(5.9,1.2,.12,C.ink,1.7,4.1,-3.98);this.text('UNCLAIMED',5.5,.68,1.7,4.25,-3.9,{color:C.cream,bg:C.ink,size:45});this.text('LEAVE IT IN 2026   →',5.5,.34,1.7,3.81,-3.89,{color:'#dac29c',bg:C.ink,size:25});
 for(let x of[-.7,4.1])this.box(.035,1,.035,C.gold,x,5,-4);
 // Conveyor: layered oval sheets with individually travelling belt plates.
 this.slab(13.2,6.6,.45,C.ink,0,.52,.4,this.root,3.25);this.slab(13.3,6.7,.12,C.gold,0,.78,.4,this.root,3.3);this.slab(12.95,6.35,.1,C.belt,0,.86,.4,this.root,3.1);
 for(let i=0;i<100;i++){let m=this.slab(.37,1.35,.04,i%2?'#65706a':'#737b72',0,.94,0,this.root,.025);this.slats.push(m)}
 this.slab(8.25,2.95,.25,C.cream,0,.98,.4,this.root,1.45);this.slab(7.95,2.65,.025,C.mint,0,1.12,.4,this.root,1.3);
 this.text('2026',2.3,.7,0,1.18,.5,{color:C.red,bg:C.mint,size:57}).rotation.x=-Math.PI/2;
 // Little seats, stanchions, striped parcels and a wall clock.
 for(let x of[-6.7,-5.7,-4.7]){this.slab(.8,.66,.1,C.red,x,.78,-3.35);this.card(.8,.8,.09,C.red,x,1.17,-3.69);for(let z of[-3.55,-3.15])this.box(.065,.5,.065,C.gold,x,.48,z)}
 for(let x of[-7.3,7.3])this.plant(x,2.9,1.25);
 for(let i=0;i<4;i++){let x=-5.4+i*.58;this.box(.05,.63,.05,C.gold,x,.59,4.4);this.mesh(new T.SphereGeometry(.08,10,8),C.red).position.set(x,.94,4.4);this.mesh(new T.CylinderGeometry(.15,.18,.05,12),C.gold).position.set(x,.3,4.4);if(i<3)this.curve([[x,.91,4.4],[x+.29,.73,4.4],[x+.58,.91,4.4]],C.red,.025)}
 this.text('BAGGAGE CLAIM',3.7,.42,-5.4,.245,3.63,{color:C.ink,bg:C.pale,size:29}).rotation.x=-Math.PI/2;
 this.text('01',.72,.72,7.2,3.65,-4.32,{color:C.red,bg:C.cream,size:62});
 this.airportDetails();
 for(let i=0;i<3;i++)this.bags.push(this.makeBag(i));
 this.extras=[];for(let i=0;i<3;i++){let g=new T.Group();this.root.add(g);this.hatbox(g,i%2?C.rose:C.cream);g.scale.setScalar(.64+i%2*.12);this.extras.push(g)}
 }

 airportDetails(){
  // Layered ceiling trim and warm paper lamps frame the eye-level view.
  this.box(16.4,.1,.32,C.gold,0,4.92,-4.5);
  this.box(16.5,.07,.38,C.cream,0,5.04,-4.5);
  for(let x of[-6.15,6.15]){this.box(.025,.72,.025,C.gold,x,5.12,-2.9);let shade=this.mesh(new T.CylinderGeometry(.16,.45,.3,24),C.red);shade.position.set(x,4.66,-2.9);let bulb=this.mesh(new T.SphereGeometry(.105,12,8),C.cream);bulb.position.set(x,4.48,-2.9);}
  // Clock: flat printed face, layered cut rim, raised little brass hands.
  let clock=new T.Group();clock.position.set(-5.15,3.75,-4.2);this.root.add(clock);
  this.mesh(new T.CylinderGeometry(.56,.56,.1,48),C.gold,clock).rotation.x=Math.PI/2;
  let face=this.mesh(new T.CircleGeometry(.49,48),C.cream,clock);face.position.z=.061;
  for(let i=0;i<12;i++){let a=i*Math.PI/6;let tick=this.box(.028,i%3===0?.095:.05,.012,C.ink,Math.sin(a)*.405,Math.cos(a)*.405,.075,clock);tick.rotation.z=-a;}
  this.curve([[0,0,.09],[-.16,.14,.09]],C.red,.024,clock);this.curve([[0,0,.095],[.21,.18,.095]],C.ink,.018,clock);
  let pin=this.mesh(new T.CircleGeometry(.045,16),C.gold,clock);pin.position.z=.115;
  // A compact arrivals board, made from individual printed rows.
  this.card(2.05,1.55,.1,C.ink,5.75,2.97,-4.18,this.root,.07);
  this.text('ARRIVALS',1.8,.28,5.75,3.52,-4.11,{color:C.cream,bg:C.ink,size:50});
  [['PAST SELF','01'],['WHAT IFS','01'],['NEW START','02']].forEach((r,i)=>{this.text(r[0]+'    '+r[1],1.8,.25,5.75,3.17-i*.3,-4.105,{color:i===2?C.gold:C.cream,bg:C.ink,size:30});});
  this.plant(-7,-3.0,1.9);this.plant(7,-3.0,1.9);
  // A small luggage trolley, folded overnight bag and a forgotten paper coffee cup.
  let cart=new T.Group();cart.position.set(-5.75,.28,-2.7);this.root.add(cart);
  this.slab(1.2,.62,.055,C.gold,0,.18,0,cart,.04);
  for(let x of[-.48,.48]){let wheel=this.mesh(new T.CylinderGeometry(.12,.12,.08,12),C.ink,cart);wheel.rotation.z=Math.PI/2;wheel.position.set(x,.1,.13);this.box(.045,1.45,.045,C.gold,x,.85,-.22,cart);}
  this.curve([[-.48,1.57,-.22],[-.48,1.7,-.22],[.48,1.7,-.22],[.48,1.57,-.22]],C.gold,.035,cart);
  this.card(.92,.56,.45,C.rose,0,.54,0,cart,.12);this.box(.09,.55,.035,C.cream,-.26,.54,.245,cart);this.box(.09,.55,.035,C.cream,.26,.54,.245,cart);
  this.curve([[-.17,.82,0],[-.17,.98,0],[.17,.98,0],[.17,.82,0]],C.red,.03,cart);
  // Right-hand terminal console with stacked tickets, cup and brass desk lamp.
  this.card(1.35,.7,.5,C.ink,5.4,1.35,-2.85,this.root,.08);this.slab(1.6,.75,.08,C.cream,5.4,1.73,-2.85);
  for(let i=0;i<4;i++){let ticket=this.slab(.5,.29,.012,i%2?C.rose:C.cream,5.65,1.79+i*.017,-2.7);ticket.rotation.y=i*.08;}
  let cup=this.mesh(new T.CylinderGeometry(.12,.09,.25,20),C.cream);cup.position.set(4.92,1.9,-2.65);this.mesh(new T.CylinderGeometry(.135,.135,.035,20),C.red).position.set(4.92,2.04,-2.65);
  this.box(.035,.58,.035,C.gold,5.65,2.05,-3);let lamp=this.mesh(new T.ConeGeometry(.22,.18,20),C.red);lamp.position.set(5.65,2.39,-3);
  // Mechanical seams, rivets and small wayfinding plates on the carousel fascia.
  this.box(7.3,.025,.015,'#789083',0,.39,3.72);
  for(let x=-3.5;x<=3.5;x+=.5){let rivet=this.mesh(new T.SphereGeometry(.023,8,6),C.gold);rivet.position.set(x,.68,3.725);}
  for(let x of[-3.55,3.55])this.box(.016,.29,.02,'#42635b',x,.52,3.73);
  this.card(.72,.25,.025,C.gold,-2.65,.53,3.75,this.root,.035);this.text('01',.59,.18,-2.65,.53,3.77,{color:C.ink,bg:C.gold,size:72});
  this.text('→   →   →',1.45,.16,2.45,.53,3.75,{color:C.cream,bg:C.ink,size:53});
  // Fine floor inlays; enough foreground detail to anchor the traveler POV.
  for(let x=-8;x<=8;x+=1.6)this.box(.016,.007,1.15,'#d1c1a2',x,.224,4.8);
  this.box(16,.007,.016,'#d1c1a2',0,.225,4.62);this.box(16,.007,.025,C.gold,0,.225,5.23);
 }
 luggageDetails(g,lid,index,col){
  // Contrasting piping around the case and printed stitch marks along the lid.
  this.curve([[-1,.1,.78],[-1.09,.16,.78],[-1.09,.32,.78],[-1,.38,.78],[1,.38,.78],[1.09,.32,.78],[1.09,.16,.78],[1,.1,.78]],C.gold,.014,g);
  for(let i=0;i<29;i++){let x=-.96+i*.069;this.box(.025,.008,.012,C.cream,x,.325,.795,g);this.box(.025,.008,.012,C.cream,x,.145,.795,g);this.box(.024,.008,.011,C.cream,x,.105,.075,lid);this.box(.024,.008,.011,C.cream,x,.105,1.465,lid);}
  for(let x of[-1.01,1.01]){for(let z of[.12,1.43]){this.slab(.2,.19,.024,C.gold,x,.113,z,lid,.055);}for(let y of[.16,.32])this.card(.16,.1,.026,C.gold,x,y,.799,g,.025);}
  for(let x of[-.76,.76]){for(let z=.18;z<1.43;z+=.12)this.box(.025,.009,.018,C.cream,x,.132,z,lid);this.box(.2,.035,.18,C.gold,x,.15,1.17,lid);this.box(.12,.04,.09,col,x,.17,1.17,lid);}
  // Leather grip, lock screws, hinge barrels and a dangling boarding tag.
  this.box(.39,.095,.10,col,0,.4,.86,g);
  for(let x of[-.72,.72]){this.box(.085,.055,.015,'#edd69a',x,.28,.835,g);let screw=this.mesh(new T.CircleGeometry(.015,10),C.ink,g);screw.position.set(x,.28,.846);}
  for(let x of[-.75,.75]){let hinge=this.mesh(new T.CylinderGeometry(.038,.038,.22,12),C.gold,g);hinge.rotation.z=Math.PI/2;hinge.position.set(x,.43,-.75);}
  let tag=new T.Group();tag.position.set(.54,.21,.84);tag.rotation.z=-.16;g.add(tag);
  this.curve([[0,.26,0],[-.06,.35,-.02],[-.18,.23,-.02],[0,.17,0]],C.gold,.012,tag);
  this.card(.29,.43,.018,C.cream,0,0,0,tag,.035);this.text(['26'],.23,.18,0,.07,.012,{color:C.red,bg:C.cream,size:105},tag);
  for(let j=0;j<12;j++)this.box(j%3===0?.014:.006,.08,.005,C.ink,-.105+j*.019,-.105,.013,tag);
  // Airmail-style stamp and corner reinforcement on the closed outer lid.
  let stamp=this.text(['AIR'],.36,.25,-.35,.13,1.13,{color:C.red,bg:C.cream,size:85},lid);stamp.rotation.x=-Math.PI/2;stamp.rotation.z=.14;
 }

 hatbox(g,col){let m=this.mesh(new T.CylinderGeometry(.52,.52,.63,48),col,g);m.position.y=.34;this.mesh(new T.CylinderGeometry(.56,.56,.1,48),C.red,g).position.y=.69;for(let i=0;i<16;i++){let a=i/16*Math.PI*2;let st=this.box(.075,.6,.018,C.red,Math.sin(a)*.525,.34,Math.cos(a)*.525,g);st.rotation.y=a}this.bow(g,0,.95,0,C.cream)}
 makeBag(index){let g=new T.Group();this.root.add(g);let col=[C.red,'#e8b9ad',C.ink][index];this.slab(2.25,1.55,.37,col,0,.22,0,g,.18);this.slab(2.02,1.32,.035,C.cream,0,.425,0,g,.14);for(let x of[-.83,.83])for(let z of[-.49,.49])this.box(.18,.14,.16,C.ink,x,-.02,z,g);
 let lid=new T.Group();lid.position.set(0,.43,-.76);g.add(lid);this.slab(2.27,1.57,.15,col,0,.02,.77,lid,.18);
 // Folded rim and slim contrasting straps stay attached to the opening lid.
 for(let x of[-.76,.76])this.box(.12,.035,1.52,C.gold,x,.11,.77,lid);
 let inner=this.text(index===0?['people','pleasing']:index===1?['the','situationship']:['47 open','tabs'],1.91,1.26,0,-.062,.77,{color:C.red,bg:C.cream,hand:true,size:index===1?46:57,small:'LEFT IN 2026'},lid);inner.rotation.x=Math.PI/2;
 // A top label and satin-like folded paper bow on the outer surface.
 let tag=this.text(['2026'],.7,.4,.18,.12,.8,{color:C.red,bg:C.cream,size:55},lid);tag.rotation.x=-Math.PI/2;
 let bow=this.bow(lid,-.1,.13,.5,C.cream);bow.rotation.x=-Math.PI/2;bow.scale.setScalar(.58);
 this.curve([[-.3,.14,.86],[-.3,.4,.86],[.3,.4,.86],[.3,.14,.86]],C.gold,.047,g);
 for(let x of[-.72,.72])this.box(.15,.1,.05,C.gold,x,.28,.8,g);
 let scene=new T.Group();scene.position.set(0,.43,.18);scene.scale.setScalar(.55);g.add(scene);
 if(index===0){for(let i=0;i<5;i++){let stem=this.box(.025,.65,.025,C.ink,(i-2)*.29,.33,0,scene);stem.rotation.z=(i-2)*.12;let fl=new T.Group();fl.position.set((i-2)*.33,.7,0);scene.add(fl);for(let j=0;j<6;j++){let p=this.mesh(new T.CircleGeometry(.14,12),j%2?C.rose:C.red,fl);p.position.set(Math.sin(j*Math.PI/3)*.17,Math.cos(j*Math.PI/3)*.17,.01+j*.007)}this.mesh(new T.CircleGeometry(.09,16),C.gold,fl).position.z=.065}}
 if(index===1){this.card(.6,.9,.06,C.ink,0,.52,.2,scene,.08);this.text('seen',.48,.47,0,.55,.24,{color:C.red,bg:C.cream,hand:true,size:60},scene);for(let i of[-1,1]){let h=new T.Shape();h.moveTo(0,0);h.bezierCurveTo(-.5,.3,-.32,.65,0,.4);h.bezierCurveTo(.32,.65,.5,.3,0,0);let mesh=this.mesh(new T.ExtrudeGeometry(h,{depth:.03,bevelEnabled:false}),C.rose,scene);mesh.position.set(i*.67,.3,.1);mesh.rotation.z=i*.3}}
 if(index===2){for(let i=0;i<5;i++){let p=this.card(.7,.47,.025,i%2?C.mint:C.cream,(i-2)*.25,.3+i*.12,-i*.08,scene,.03);this.box(.65,.07,.02,C.red,p.position.x,p.position.y+.17,p.position.z+.025,scene)}}
 this.luggageDetails(g,lid,index,col);
 g.traverse(o=>{if(o.isMesh){o.userData.bag=index;this.hit.push(o)}});return {g,lid,scene,index};}
 choose(index,time){this.manual=index;this.selectedAt=time}
 pick(clientX,clientY,time){let r=this.canvas.getBoundingClientRect();this.pointer.set((clientX-r.left)/r.width*2-1,-(clientY-r.top)/r.height*2+1);this.ray.setFromCamera(this.pointer,this.camera);let hit=this.ray.intersectObjects(this.hit,false)[0];if(hit){this.choose(hit.object.userData.bag,time);return this.manual}return null}
 render(t,{demo=false}={}){let selected=this.manual,amount=selected===null?0:smooth((t-this.selectedAt)/.75),opening=selected===null?0:smooth((t-this.selectedAt-.4)/.8);
 if(demo){selected=null;amount=opening=0;for(let i=0;i<3;i++){let a=1.5+i*4.15,u=t-a;if(u>=0&&u<4.05){selected=i;amount=smooth(u/.7)*(1-smooth((u-3.25)/.7));opening=smooth((u-.4)/.75)*(1-smooth((u-3.1)/.65))}}}
 this.slats.forEach((s,i)=>{let p=this.path(i/100+t*.023);s.position.set(p.x,.91,p.z);s.rotation.y=p.a});this.extras.forEach((g,i)=>{let p=this.path(.13+1/6+i/3+t*.023);g.position.set(p.x,.98,p.z);g.rotation.y=p.a*.3});
 this.bags.forEach((b,i)=>{let p=this.path(i/3+t*.023+.13),v=i===selected?amount:0;let home=new T.Vector3(p.x,1,p.z),hero=new T.Vector3(0,1.05,2.95);b.g.position.copy(home.lerp(hero,v));b.g.rotation.y=(p.a+.3)*(1-v);b.g.scale.setScalar(.86+v*.54);b.lid.rotation.x=-opening*(i===selected?1.97:0);b.scene.scale.y=Math.max(.001,.38*opening*(i===selected?1:0));b.scene.visible=i===selected&&opening>.02;});
 this.airplane.position.x=-4.4+t*.17;
 let zoom=amount;this.camera.position.set(0,3.25,13.8-zoom*.8);this.camera.lookAt(0,2.15,.4);this.camera.fov=33-zoom*1.5;this.camera.updateProjectionMatrix();this.renderer.render(this.scene,this.camera);}
}
