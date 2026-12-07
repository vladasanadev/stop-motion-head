// Opening/closing uses its own clock so a stopped conveyor can still unfold a lid.
export class BagState {
 constructor(){this.item=null;this.amount=0;this.target=0;}
 open(item){if(this.item?.id===item.id&&this.target){this.close();return false}this.item=item;this.amount=0;this.target=1;return true}
 close(){this.target=0;}
 update(dt){const step=Math.max(0,Math.min(.08,dt))/.42;this.amount=Math.max(0,Math.min(1,this.amount+(this.target?step:-step)));if(!this.target&&this.amount===0)this.item=null;}
 get active(){return this.item!==null}
 reset(){this.item=null;this.amount=0;this.target=0;}
}
export const secretNotes=['not yours to carry','you get to start over','your next chapter'];
export function noteFor(index,secret=false){return secret?secretNotes[index%3]:['people pleasing','the situationship','47 open tabs'][index]}
export function sharedNote(search){const q=new URLSearchParams(search).get('note');const n=Number(q);return q!==null&&/^\d$/.test(q)&&n>=0&&n<3?n:null;}
