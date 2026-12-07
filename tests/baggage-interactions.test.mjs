import test from 'node:test';
import assert from 'node:assert/strict';
import {BagState,sharedNote} from '../web/baggage/bag-state.js';
import {encounterAt,airportObstacles} from '../web/baggage/encounters.js';
import {createPlayer,stepPlayer} from '../web/baggage/physics.js';
import {PlayWorld} from '../web/baggage/play-world.js';

test('opening and closing animate while the game clock and player stay frozen',()=>{
 const bagState=new BagState(),player=createPlayer(),fake={bagState,player,time:4};
 bagState.open({id:'0:1',note:'the situationship'});
 for(let i=0;i<180;i++){PlayWorld.prototype.step.call(fake,1/60,1,true);bagState.update(1/60)}
 assert.equal(fake.time,4);assert.equal(player.x,-3);assert.equal(player.y,0);assert.equal(bagState.amount,1);
 bagState.close();for(let i=0;i<10;i++){PlayWorld.prototype.step.call(fake,1/60,1,false);bagState.update(1/60)}
 assert.ok(bagState.active);assert.equal(player.x,-3);
 for(let i=0;i<30;i++)bagState.update(1/60);
 assert.equal(bagState.active,false);assert.equal(bagState.amount,0);
 PlayWorld.prototype.step.call(fake,1/60,1,false);assert.ok(fake.time>4);assert.ok(player.x>-3);
});
test('tapping the same bag closes it; reset clears the note',()=>{const s=new BagState();s.open({id:'a'});s.update(.08);assert.equal(s.open({id:'a'}),false);assert.equal(s.target,0);s.reset();assert.equal(s.active,false);assert.equal(s.amount,0)});
test('the security arm holds the runner then opens a path without a restart',()=>{
 const p=createPlayer();p.x=4;
 for(let i=0;i<240;i++)stepPlayer(p,1,false,1/60,airportObstacles(p.x,i/60));
 assert.ok(p.x<4.5);assert.equal(encounterAt(0,4).active,true);assert.equal(encounterAt(0,5.1).active,false);
 for(let i=0;i<120;i++)stepPlayer(p,1,false,1/60,airportObstacles(p.x,5.1+i/60));
 assert.ok(p.x>10);
});
test('the trolley is an obstacle that a grounded jump can clear',()=>{const o=encounterAt(2,0),p=createPlayer();p.x=o.x-o.half-.2;const start=p.x;for(let i=0;i<20;i++)stepPlayer(p,1,false,1/60,[o]);assert.ok(p.x<start+.03);for(let i=0;i<70;i++)stepPlayer(p,1,i===0,1/60,[o]);assert.ok(p.x>o.x+o.half);assert.equal(p.grounded,true)});
test('the course cycles guard, child and trolley in both travel directions',()=>{assert.deepEqual([-1,0,1,2,3].map(k=>encounterAt(k,0).type),[2,0,1,2,0]);assert.ok(Math.abs(encounterAt(1,2).x-(18+5.1))<=.34)});
test('only the three known secret notes can be opened from a shared link',()=>{for(let n=0;n<3;n++)assert.equal(sharedNote('?note='+n),n);for(const q of ['', '?note=', '?note=-1','?note=3','?note=<script>','?note=1.0'])assert.equal(sharedNote(q),null)});
