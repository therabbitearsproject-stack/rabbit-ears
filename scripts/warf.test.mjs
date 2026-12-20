import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {siteCode} from './tv-feed.mjs';
import {episodeRows} from './trek-programming.mjs';
for(const full of [false,true])test((full?'Full library':'As published')+' 97 spaces specials and plays full Wednesday features through both daylight changes',async()=>{
 const read=p=>readFileSync(p,'utf8'), catalog=JSON.parse(read('catalog.json'));
 const specials=new Set(JSON.parse(read('scripts/star-trek-library.json')).sources.filter(s=>s.kind==='special').map(s=>s.id));
 const anchor=Date.parse('2026-12-21T06:00Z')/1000;
 const site=siteCode({html:read('index.html'),commercialTiming:read('commercial-timing.js'),mediaCompatibility:read('media-compatibility.js'),catalog});
 const ch=site.BUILT_IN.find(c=>c.no===97);
 const rows=catalog.pools[ch.q];
 assert(rows?.length,'rebuild the Subspace catalog before applying');
 if(full){
   for(const source of JSON.parse(read('scripts/star-trek-library.json')).sources.filter(s=>specials.has(s.id))){
     const files=Object.entries(source.programs).map(([name,p])=>({name,length:p.seconds,width:p.width,height:p.height}));
     for(const row of episodeRows({files},source))if(!rows.some(r=>r[0]===row[0]))rows.push(row);
   }
 }
 const expected=rows.filter(r=>specials.has(r[6]));
 assert(expected.length>0);
 if(full)assert.equal(expected.length,32);
 catalog.programming={channels:{97:{until:anchor,items:[],leadIds:rows.filter(r=>specials.has(r[6])).map(r=>r[0])}}};
 const slots=await site.lineup(ch,anchor,11000);
 const day=new Intl.DateTimeFormat('en-US',{weekday:'short',timeZone:'America/Chicago'});
 let last=anchor,gap=0,min=Infinity,hours=Infinity;
 const aired=new Set(),features=new Set(),ids=new Set();
 for(const [i,p] of slots.entries()){
   assert.equal(p.start,i?slots[i-1].end:anchor);
   if(i)assert.notEqual(p.m.id,slots[i-1].m.id);
   const wed=day.format(p.start*1000)==='Wed';
   const intro=p.timeline.segments[0];
   assert.equal(p.m.title.startsWith('Warf Wednesdays'),wed);
   assert.equal(intro.media.id.startsWith('warf-'),wed);
   if(wed){
     features.add(p.m.id);ids.add(intro.media.file);
     assert.match(p.m.identityTitle,/^(The Next Generation|Deep Space Nine)/);
     assert(Math.abs(p.timeline.segments.filter(s=>s.kind==='program').reduce((n,s)=>n+s.end-s.start,0)-p.m.dur)<.01);
   }else if(specials.has(p.m.archiveId)){
     assert(gap>=18 && p.start-last>=43200);
     min=Math.min(gap,min); hours=Math.min(hours,(p.start-last)/3600);
     aired.add(p.m.id);last=p.end;gap=0;
   }else gap++;
   if(i%107===0)assert.equal((await site.lineup(ch,p.start+1,1))[0].start,p.start);
 }
 console.log({specials:aired.size,features:features.size,minimum:min,hours,days:(slots.at(-1).end-anchor)/86400});
 assert.deepEqual(aired,new Set(expected.map(r=>r[0])));assert.equal(features.size,29);assert.equal(ids.size,4);
 for(const path of ids)assert(readFileSync(path).length>10000);
});
