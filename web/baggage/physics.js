export const wrap=(x,n=18)=>((x+n/2)%n+n)%n-n/2;
export function createPlayer(){return {x:-3,y:0,vy:0,direction:1,distance:0,moving:false,grounded:true};}
export function obstaclesAt(x,t){const center=Math.floor((x+9)/18),out=[];for(let k=center-1;k<=center+1;k++)for(let i=0;i<3;i++)out.push({x:k*18+wrap(-5.8+i*5.8-t*.48),half:.72,height:.43,id:`${k}:${i}`,index:i,chunk:k});return out;}
export function stepPlayer(p,axis,jump,dt,obstacles){dt=Math.max(0,Math.min(.04,dt));const oldY=p.y,oldX=p.x;if(jump&&p.grounded){p.vy=5.4;p.grounded=false;}p.vy-=14.4*dt;p.y+=p.vy*dt;let nextX=p.x+Math.max(-1,Math.min(1,axis))*3.65*dt;
 for(const o of obstacles){const reach=o.half+.19;if(axis&&Math.abs(oldX-o.x)>=reach-.001&&Math.abs(nextX-o.x)<reach&&p.y<o.height-.035&&oldY<o.height-.025){if(oldX<=o.x)nextX=Math.min(nextX,o.x-reach);else nextX=Math.max(nextX,o.x+reach);}}
 p.x=nextX;let support=0;for(const o of obstacles)if(Math.abs(p.x-o.x)<o.half+.13&&oldY>=o.height-.04&&p.vy<=0)support=Math.max(support,o.height);
 if(p.y<=support){p.y=support;p.vy=0;p.grounded=true;}else p.grounded=false;
 p.distance+=Math.abs(p.x-oldX);p.moving=Math.abs(axis)>.01&&Math.abs(p.x-oldX)>.0001;if(axis)p.direction=Math.sign(axis);return p;
}
