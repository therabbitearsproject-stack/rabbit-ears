import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { loadChannelBreakLibrary } from "./channel-break-library.mjs";
const timing = new Function(await readFile(new URL("../commercial-timing.js", import.meta.url), "utf8") + ";return CommercialTiming")();
const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
const trekPolicy = new Function("return (" + html.match(/name: "Subspace 97"[^\n]*?breaks: (\{[^}]+\})/)[1] + ")")();

test("SCI FI breaks are complete, checksum verified and isolated from the reserved library", async () => {
  const library = await loadChannelBreakLibrary("sci-fi-channel");
  assert.ok(library.commercials.length > 100);
  assert.ok(library.commercials.filter(m => m.role === "star-trek-commercial").length > 20);
  assert.ok(library.commercials.filter(m => m.role === "subspace-scifi-commercial").length > 20);
  const expansion = library.commercials.filter(m => m.source?.batch === "subspace-expansion-2026-11-17");
  assert.equal(expansion.length, 14);
  assert.ok(expansion.every(m => m.source.yearEvidence && m.source.sha256 && m.source.start === 0 &&
    Math.abs(m.dur - m.source.end) < .2), "all new spots are complete, dated and source-checksummed");
  const addedVintage = library.commercials.filter(m => m.role === "subspace-vintage-spot");
  assert.ok(addedVintage.length > 12);
  assert.ok(addedVintage.every(m => m.source.yearEvidence && m.source.sha256), "new spots retain date evidence and original checksums");
  assert.equal(library.bumpers.length, 3);
  const reserved = [["old-ad", "old.mp4", 30, "Reserved ad", 1990]];
  const catalog = { commercials: reserved, bumpers: [{ id: "old-fact", dur: 15 }], breakLibraries: { "sci-fi-channel": library } };
  const selected = timing.library(catalog, "sci-fi-channel");
  assert.deepEqual(timing.library(catalog, "missing"), { commercials: [], bumpers: [] });
  assert.equal(timing.library(catalog).commercials[0].id, "old-ad");
  const build = () => timing.build({ id: "episode", dur: 2640 }, { interval: 600, target: 180, minTail: 120 }, selected.commercials, selected.bumpers, "scifi-slot");
  const plan = build();
  assert.deepEqual(plan, build());
  for (const s of plan.segments.filter(s => s.kind !== "program")) {
    assert.ok([...library.commercials, ...library.bumpers].some(m => m.id === s.media.id));
    assert.ok(Math.abs(s.end - s.start - s.media.dur) < .00001);
  }
  const resumed = plan.segments.filter(s => s.kind === "program")[1];
  assert.equal(timing.at(plan, resumed.start).position, 600);
  assert.deepEqual(catalog.commercials, reserved);
});

test("Subspace shares a dated, no-repeat rotation across the actual lineup", async () => {
  const library = await loadChannelBreakLibrary("sci-fi-channel");
  const selected = timing.library({breakLibraries:{"sci-fi-channel": library}}, "sci-fi-channel");
  assert.ok(!selected.commercials.some(m => /star wars/i.test(m.title)));
  const catalog = JSON.parse(await readFile(new URL("../catalog.json", import.meta.url), "utf8"));
  const rows = Object.entries(catalog.pools).find(([q]) => q.startsWith("identifier:(ST9_mp4"))[1];
  const deck = timing.subspaceRotation(selected.commercials, "test");
  const history = [], played = new Set();
  let oldCount = 0, breaks = 0, count = 0;
  for (const [id,file,dur,title,year] of rows) {
    const program = {id,file,dur,title,year};
    const air = timing.subspaceYear(program);
    assert.ok(air >= 1973 && air <= 2024, title);
    oldCount += Math.floor((dur - 120) / 900);
    const plan = timing.build(program, trekPolicy, selected.commercials, [...selected.bumpers,
      {id:"custom", role:"custom-bumper",dur:15}], id, deck);
    let offset = 0, pod = [];
    for (const segment of plan.segments) {
      if (segment.kind !== "program") { pod.push(segment); continue; }
      assert.ok(Math.abs(segment.offset - offset) < .001);
      offset += segment.end - segment.start;
      if (!pod.length) continue;
      breaks++;
      assert.ok(pod.at(-1).end - pod[0].start <= 150.001);
      assert.equal(pod[0].kind, "bumper");
      assert.equal(pod.at(-1).kind, "bumper");
      const spots = pod.filter(s => s.kind === "commercial");
      assert.ok(spots.length && spots.length <= 4);
      count += spots.length;
      const files = new Set(history.flat());
      for (const s of spots) {
        assert.ok(Math.abs(s.end - s.start - s.media.dur) < .001);
        assert.ok(Math.abs(air - s.media.year) <= 2);
        assert.ok(!files.has((s.media.archiveId || "") + "|" + s.media.file), title);
        files.add((s.media.archiveId || "") + "|" + s.media.file);
        played.add(s.media.id);
      }
      history.push(spots.map(s=>(s.media.archiveId || "") + "|" + s.media.file));
      if (history.length > 3) history.shift();
      pod = [];
    }
    assert.ok(Math.abs(offset - dur) < .001);
  }
  console.log({oldCount,breaks,count,unique:played.size});
  assert.ok(breaks <= Math.ceil(oldCount * 2 / 3) && breaks >= oldCount * .64);
  assert.ok(count > breaks * 3);
});

test("Subspace uses original episode years even with missing or misleading metadata", () => {
  for (const [title,expected] of [
    ["The Next Generation · S01E11",1987],["The Next Generation · S01E12",1988],
    ["Voyager · S07E11",2001],["Enterprise · Star Trek - Enterprise - S04E10",2005],
    ["Lower Decks · Star Trek - Lower Decks - S05E01",2024],
    ["The Animated Series · Star Trek TAS S01E16",1974],["Star Trek: Generations",1994],
    ["Deep Space Nine · S04E01E02",1995],["New Voyages (fan series) · 1x10",2016]
  ]) assert.equal(timing.subspaceYear({title,year:2026}),expected);
  const deck = timing.subspaceRotation([], "cadence");
  assert.deepEqual([2,2,2].map(n=>deck.count(n)),[1,1,2]);
});

test("unique packing rejects duplicate IDs and duplicate video files without truncating spots", () => {
  const ads = [{ id: "a", file: "a.mp4", dur: 10 }, { id: "a", file: "alternate.mp4", dur: 10 },
    { id: "alias", file: "a.mp4", dur: 10 }, { id: "b", file: "b.mp4", dur: 30 }];
  for (let seed = 0; seed < 100; seed++) {
    const result = timing.pack(ads, 120, "seed" + seed, { unique: true, maxSpots: 3 });
    assert.ok(result.length <= 3);
    assert.equal(new Set(result.map(m => m.id)).size, result.length);
    assert.equal(new Set(result.map(m => m.file)).size, result.length);
    assert.ok(result.every(m => m.dur === 10 || m.dur === 30));
  }
});
