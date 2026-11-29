import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const source=html.slice(html.indexOf('// ---------- Viewer counts ----------'),html.indexOf('// ---------- Suggestions'));
class Element {
 constructor(){this.dataset={};this.hidden=false;this.attributes={};this.children=[];this._text='';this.title='';}
 set textContent(value){this._text=String(value);this.children=[];}
 get textContent(){return this._text+this.children.map(e=>e.textContent).join('');}
 set innerHTML(value){this._text='';this.children=value?[new Element(),new Element()]:[];}
 get lastElementChild(){return this.children.at(-1);}
 append(e){this.children.push(e);e.parentElement=this;}
 setAttribute(k,v){this.attributes[k]=String(v);}
}
function fixture(){
 const ids=Object.fromEntries(['viewers','rListeners','gPlayers','online','onN','onMix','onFoot','total'].map(k=>[k,new Element()]));
 ids.total.textContent='337 visits since launch';
 const number=new Element();let badge;
 const row={ch:{q:'fixture'},el:{querySelector:s=>s==='.n'?number:(badge||=number.children.find(e=>e.className==='vw'))}};
 const stationBadge=new Element(),gameBadge=new Element();
 const station={dataset:{id:'fixture'},querySelector:()=>stationBadge};
 const game={dataset:{id:'fixture'},querySelector:()=>gameBadge};
 const context=vm.createContext({window:{},document:{createElement:()=>new Element(),querySelectorAll:s=>s.startsWith('.station')?[station]:[game]},
  $:id=>ids[id],rows:[row],channels:()=>[row.ch],cur:0,mode:'tv',hash:()=>7,gameRoom:id=>'game-'+id,gCur:'fixture',audio:{dataset:{id:'fixture'},paused:false,addEventListener(){}}});
 vm.runInContext(source,context);
 return {ids,number,stationBadge,gameBadge,context,setMode:mode=>{context.mode=mode;},paint:counts=>context.window.reCounts(counts),badge:()=>number.children[0]};
}

test('every audience surface hides through20, appears at21, then clears when it drops',()=>{
 const f=fixture();
 for(const mode of ['tv','radio','games']){
  f.setMode(mode);
  for(const n of [0,1,20,21,42,20,0]){
   const room=mode==='tv'?'tv-7':mode==='radio'?'radio-fixture':'game-fixture';f.paint({online:n,[room]:n});
   const visible=n>20;
   assert.equal(f.ids.online.hidden,!visible,mode+' header '+n);
   assert.equal(f.ids.onFoot.hidden,!visible,mode+' footer '+n);
   assert.equal(f.ids.onN.textContent,visible?n+' on now':'');
   const audience=mode==='tv'?f.ids.viewers:mode==='radio'?f.ids.rListeners:f.ids.gPlayers;
   assert.equal(audience.hidden,!visible,mode+' active player '+n);
   const badge=mode==='tv'?f.badge():mode==='radio'?f.stationBadge:f.gameBadge;
   assert.equal(badge.hidden,!visible,mode+' directory badge '+n);
   if(!visible){assert.equal(badge.textContent,'');assert.equal(audience.textContent,'');assert.equal(f.ids.online.title,'');assert.equal(f.ids.onMix.textContent,'');}
   if(mode==='tv')assert.equal(badge.attributes['aria-label'],visible?n+' watching':'');
   assert.equal(f.ids.total.textContent,'337 visits since launch');
  }
 }
 assert.equal(vm.runInContext('counts.online',f.context),0);
});

test('an above-threshold total never reveals smaller audience breakdowns',()=>{
 const f=fixture();f.paint({online:60,'tv-7':20,'radio-fixture':20,'game-fixture':20});
 assert.equal(f.ids.online.hidden,false);assert.equal(f.ids.onMix.textContent,'');assert.equal(f.ids.online.title,'60 people have Rabbit-Ears.stream open right now');
 assert.equal(f.badge().hidden,true);assert.equal(f.badge().dataset.count,0);
 f.paint({online:42,'tv-7':21,'radio-fixture':21});
 assert.equal(f.ids.onMix.textContent,'· 21 watching · 21 listening');
 f.paint({'tv-7':21});assert.equal(f.ids.onN.textContent,'21 on now');
 f.paint({'tv-7':20});assert.equal(f.ids.online.hidden,true);
 assert.equal(vm.runInContext('counts["tv-7"]',f.context),20,'real presence remains available internally');
});
