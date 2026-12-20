import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {episodeRows,buildTrekPool} from "./trek-programming.mjs";
const lib=JSON.parse(readFileSync(new URL("./star-trek-library.json",import.meta.url)));
const specials=lib.sources.filter(s=>s.kind==="special");
const rows=specials.flatMap(s=>{
  const files=Object.entries(s.programs).map(([name,p])=>({name,length:p.seconds,width:p.width,height:p.height}));
  return episodeRows({files:[...files,...files,{...files[0],name:"unlisted.mp4"}]},s);
});
test("Subspace nonfiction stays within five minutes of the removed series",()=>{
  assert(!lib.sources.some(s=>s.id==="star-trek-lower-decks-complete"));
  assert.equal(rows.length,32);
  assert.equal(new Set(rows.map(r=>r[0])).size,32);
  const duration=rows.reduce((a,r)=>a+r[2],0);
  assert(duration<=77643.3 && duration>77343.3);
});
test("No private, low resolution or substituted specials, including fallback",async()=>{
  const s=specials[0],r=rows[0],f={name:r[1],width:r[7],height:r[8],length:r[2]};
  assert.deepEqual(episodeRows({files:[{...f,private:true},{...f,height:360},{...f,length:90}]},s),[]);
  const saved=await buildTrekPool({sources:[s]},async()=>{throw Error("offline")},undefined,
    [r,[r[0],"unlisted.mp4",...r.slice(2)],["old","old.mp4",1600,"","","","star-trek-lower-decks-complete"]]);
  assert.deepEqual(saved.map(x=>x[0]),[r[0]]);
});
if(process.env.SUBSPACE_PREVIEW==="1") console.log(JSON.stringify(rows));
