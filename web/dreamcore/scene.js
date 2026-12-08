const W=1672,H=941,TAU=Math.PI*2;
const rand=n=>{const f=Math.sin(n*127.1+312.8)*43758.54;return f-Math.floor(f)};
// Image-backed paper diorama. All motion is deterministic from seconds.
export class DreamWorld{
 constructor(canvas,background,lantern){this.canvas=canvas;this.c=canvas.getContext('2d');this.background=background;this.lantern=lantern;this.touch=[];this.haze=document.createElement('canvas');this.haze.width=600;this.haze.height=200;const g=this.haze.getContext('2d');for(let i=0;i<13;i++){let x=rand(i)*600,y=100+Math.sin(i)*45,r=65+rand(i+7)*60;const a=g.createRadialGradient(x,y,0,x,y,r);a.addColorStop(0,'rgba(164,206,181,.17)');a.addColorStop(1,'rgba(164,206,181,0)');g.fillStyle=a;g.fillRect(0,0,600,200)}}
 lamp(x,y,r,alpha,color='255,225,204'){const c=this.c;c.save();c.globalCompositeOperation='screen';c.globalAlpha=alpha;const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,`rgba(${color},.8)`);g.addColorStop(.17,`rgba(${color},.2)`);g.addColorStop(1,`rgba(${color},0)`);c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);c.restore()}
 float(t,{x,y,w,phase=0,opacity=1,drift=20}){const c=this.c,p=t*TAU/15+phase,xx=x+Math.sin(p)*drift,yy=y+Math.cos(p)*drift*.5,angle=Math.sin(p)*.022,pulse=1+Math.sin(p*2)*.012;
 c.save();c.globalAlpha=opacity;c.translate(xx,yy);c.rotate(angle);c.scale(pulse,1/pulse);
 // Long paper ribbon tassels articulate independently beneath the flower canopy.
 for(let i=0;i<19;i++){const px=(i-9)*w*.0065,len=w*(.20+rand(i+5)*.13),top=w*.63;const sway=Math.sin(p*1.9+i*.23)*w*.026;
 c.beginPath();c.moveTo(px,top);c.bezierCurveTo(px+sway*.3,top+len*.3,px+sway,top+len*.72,px+sway*.5,top+len);c.strokeStyle=['#b4768e','#c28b9e','#d3a7b4','#a56e83'][i%4];c.lineWidth=w*(.0018+rand(i)*.002);c.stroke();}
 c.drawImage(this.lantern,-w/2,0,w,w*this.lantern.height/this.lantern.width);
 // An irregular travelling glow follows the bulbs already printed on the paper.
 for(let i=0;i<19;i++){const a=Math.PI*(.06+i*.88/18),lx=Math.cos(a)*w*.425,ly=w*.405+Math.sin(a)*w*.13;this.lamp(lx,ly,w*.019,opacity*(.22+.30*Math.pow(Math.max(0,Math.sin(t*.85+i*.36+phase)),4)))}
 c.restore();return{x:xx,y:yy,w};}
 mist(t){const c=this.c;c.save();c.globalAlpha=.48;for(let i=0;i<4;i++){const x=-170+i*460+Math.sin(t*.16+i)*75;c.drawImage(this.haze,x,550+i%2*110,900,290)}c.globalAlpha=.22;c.drawImage(this.haze,350+Math.sin(t*.18)*100,135,1200,450);c.restore()}
 petals(t){const c=this.c;for(let i=0;i<44;i++){const u=(t/26+rand(i))%1,x=rand(i+50)*W+Math.sin(u*TAU*2+i)*35,y=-50+u*(H+100),size=1.3+rand(i+30)*3;c.save();c.translate(x,y);c.rotate(i+t*.35);c.scale(Math.max(.2,Math.abs(Math.sin(t*.8+i))),1);c.globalAlpha=.18+rand(i+12)*.3;c.fillStyle=i%3?'#d9b4bf':'#b7cdb6';c.beginPath();c.ellipse(0,0,size,size*.55,0,0,TAU);c.fill();c.restore()}}
 lights(t){const positions=[[164,606],[224,628],[349,623],[847,600],[1225,571],[1048,660],[1211,661],[1240,793],[1123,768],[1087,137],[1170,151],[1110,88],[1244,169],[978,100]];for(let i=0;i<positions.length;i++){const [x,y]=positions[i];this.lamp(x,y,i<7?23:11,.25+.18*Math.sin(t*.8+i),'228,255,230')}
 const c=this.c;c.save();c.globalCompositeOperation='screen';for(let i=0;i<27;i++){const y=788+i*5.2,x=1120+(y-788)*.35+Math.sin(i*1.3+t)*3;c.globalAlpha=(.07+Math.sin(t+i)*.025)*(1-i/32);c.fillStyle='#ebc9bb';c.fillRect(x-7-i*.6,y,15+i*1.2,1)}c.restore()}
 render(time){const t=Math.max(0,time)%15,c=this.c;c.setTransform(this.canvas.width/W,0,0,this.canvas.height/H,0,0);c.clearRect(0,0,W,H);c.save();
 const z=1.025+t*.0025;c.translate(W*.58,H*.52);c.scale(z,z);c.translate(-W*.58-Math.sin(t*.12)*5,-H*.52);c.drawImage(this.background,0,0,W,H);
 // A mint veil returns the rose skyline to the supplied reference's green dusk.
 c.fillStyle='rgba(28,72,56,.13)';c.fillRect(0,0,W,H);
 this.float(t,{x:1136,y:556,w:61,phase:1,opacity:.44,drift:8});
 this.float(t,{x:1012,y:446,w:105,phase:3,opacity:.62,drift:12});
 this.float(t,{x:1190,y:320,w:160,phase:4,opacity:.72,drift:20});
 this.mist(t);this.lights(t);
 this.float(t,{x:1410,y:165,w:260,phase:2,opacity:.92,drift:24});
 this.float(t,{x:665,y:80,w:470,phase:-.7,opacity:1,drift:72});
 this.float(t,{x:-78,y:64,w:390,phase:2.9,opacity:1,drift:33});
 this.petals(t);
 // Soft edge falloff, not a heavy frame. Keep architecture readable.
 const vignette=c.createRadialGradient(W*.52,H*.43,250,W*.52,H*.43,1040);vignette.addColorStop(0,'rgba(12,40,30,0)');vignette.addColorStop(1,'rgba(12,32,25,.29)');c.fillStyle=vignette;c.fillRect(0,0,W,H);c.restore();
 }
}
