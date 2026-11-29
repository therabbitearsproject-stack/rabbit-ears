import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const base=resolve(root,'assets/touch-arcade');
const manifest=JSON.parse(readFileSync(resolve(base,'manifest.json'),'utf8'));
test('every Touch Arcade selection is locally playable and has its attributed source',()=>{
  assert.equal(manifest.games.length,35);
  assert.equal(new Set(manifest.games.map(g=>g.id)).size,35);
  assert.deepEqual([...new Set(manifest.games.map(g=>g.source))].sort(),['GH Arcade','Web Games']);
  for(const game of manifest.games){
    assert.match(game.id,/^touch-(gh|web)-[a-z0-9-]+$/);
    assert.ok(game.controls,game.id);
    assert.ok(existsSync(resolve(base,game.url)),game.url);
    assert.ok(existsSync(resolve(base,game.thumbnail)),game.thumbnail);
    const html=readFileSync(resolve(base,game.url),'utf8');
    assert.match(html,/embed\.js/);
    for(const match of html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["']/g)){
      assert.doesNotMatch(match[1],/^https?:|analytics|goatcounter/i,game.id);
      const target=match[1].startsWith('/')?resolve(root,'.'+match[1]):resolve(dirname(resolve(base,game.url)),match[1]);
      assert.ok(existsSync(target),game.id+': '+match[1]);
    }
  }
  for(const upstream of Object.values(manifest.upstreams)) assert.match(upstream.commit,/^[a-f0-9]{40}$/);
  assert.match(readFileSync(resolve(base,'web/i18n.js'),'utf8'),/var GC_SITE = '';/);
  for(const name of ['GH-Arcade-MIT.txt','Web-Games-MIT.txt','Phaser-MIT.txt','OFL-press-start-2p.txt','OFL-space-grotesk.txt']) assert.ok(existsSync(resolve(base,'licenses',name)),name);
});
