// Pure shared-clock planning: commercials belong to a show's slot, never the TV guide.
const CommercialTiming = (() => {
  const hash = value => { let n = 2166136261; for (const c of String(value)) { n ^= c.charCodeAt(0); n = Math.imul(n, 16777619); } return n >>> 0; };
  const fileKey = media => media.file ? (media.archiveId && !media.local ? media.archiveId + "|" : "") + media.file : "";
  function pack(ads, target, seed, { unique = false, maxSpots = 30 } = {}) {
    const order = ads.map(media => ({ media, rank: hash(seed + media.id) }))
      .sort((a, b) => a.rank - b.rank || a.media.id.localeCompare(b.media.id)).map(a => a.media);
    const result = [], usedIds = new Set(), usedFiles = new Set(); let remaining = target;
    for (let cycle = 0; cycle < 30 && result.length < maxSpots && remaining >= 8; cycle++) {
      const next = order.find(a => a.dur <= remaining + .001 && (result.length === 0 || a.id !== result.at(-1).id) &&
        (!unique || (!usedIds.has(a.id) && (!fileKey(a) || !usedFiles.has(fileKey(a))))));
      if (!next) break;
      result.push(next); remaining -= next.dur;
      usedIds.add(next.id); if (fileKey(next)) usedFiles.add(fileKey(next));
      order.push(...order.splice(order.indexOf(next), 1));
    }
    return result;
  }
  // Subspace keeps one shuffled rolling deck per show instead of reranking the
  // same short list for every break. Move played spots to the back and prefer
  // spots absent from the preceding two breaks; tiny pools may repeat only when
  // no other complete spot fits. No browser history or random clock is involved.
  function rollingDeck(items, seed) {
    const ids = new Set(), files = new Set();
    const order = items.map(media => ({ media, rank: hash(seed + media.id) }))
      .sort((a, b) => a.rank - b.rank || a.media.id.localeCompare(b.media.id))
      .map(a => a.media).filter(media => {
        if (ids.has(media.id) || fileKey(media) && files.has(fileKey(media))) return false;
        ids.add(media.id); if (fileKey(media)) files.add(fileKey(media));
        return true;
      });
    return (target, maxSpots, recent = [], excluded = [], firstRole = null, allowed = () => true) => {
      const chosen = [], usedIds = new Set(excluded.map(m => m.id));
      const usedFiles = new Set(excluded.map(fileKey).filter(Boolean));
      const recentIds = new Set(recent.map(m => m.id));
      const recentFiles = new Set(recent.map(fileKey).filter(Boolean));
      let remaining = target;
      while (chosen.length < maxSpots && remaining >= 8) {
        const fits = media => allowed(media) && media.dur <= remaining + .001 && !usedIds.has(media.id) && (!fileKey(media) || !usedFiles.has(fileKey(media)));
        const priority = chosen.length === 0 && firstRole && order.some(media => fits(media) && media.role === firstRole);
        const eligible = media => fits(media) && (!priority || media.role === firstRole);
        const next = order.find(media => eligible(media) && !recentIds.has(media.id) && (!fileKey(media) || !recentFiles.has(fileKey(media)))) || order.find(eligible);
        if (!next) break;
        chosen.push(next); remaining -= next.dur;
        usedIds.add(next.id); if (fileKey(next)) usedFiles.add(fileKey(next));
        order.push(...order.splice(order.indexOf(next), 1));
      }
      return chosen;
    };
  }
  // A fresh, deterministic deck for each channel's whole programme rotation.
  // Eligible years/topics can vary per show without resetting recent-ad history.
  function rotation(ads, seed) {
    const deck = rollingDeck(ads, seed), recent = [];
    return (eligible, target, maxSpots = 2) => {
      const keys = new Set(eligible.map(media => media.id + "|" + fileKey(media)));
      const chosen = deck(target, maxSpots, recent.flat(), [], null,
        media => keys.has(media.id + "|" + fileKey(media)));
      recent.push(chosen); if (recent.length > 2) recent.shift();
      return chosen;
    };
  }
  // TVmaze original air dates, expressed as the first episode after New Year
  // in each season. Archive upload dates (including The Cage's 2023 upload)
  // are unrelated. The Cage first aired in full on TV in 1988.
  const airYears = {
    "The Next Generation": [1987, 12, 5, 10, 11, 10, 12, 12],
    "Deep Space Nine": [1993, 1, 11, 11, 11, 11, 10, 11],
    "Voyager": [1995, 1, 13, 13, 13, 11, 11, 11],
    "Enterprise": [2001, 12, 13, 12, 10],
    "Lower Decks": [2020, 1, 1, 1, 1, 1],
    "The Animated Series": [1973, 15, 1]
  };
  function subspaceYear(program) {
    // The Archive collection date is not the broadcast date of either special.
    const file = program.file || "";
    if (file === "Star Trek 25th Anniversary Special (1991).mp4") return 1991;
    if (file === "Star Trek Greatest Moments (1999).mp4") return 1999;
    if (file === "Star Trek 30 Years and Beyond.mp4") return 1996;
    if (/^DS9\.s[1-7] - .*480i-dvd AC3-2ch subs\.mp4$/i.test(file)) return 2003;
    const [series, episode = ""] = (program.identityTitle || program.title || "").split(" · ");
    if (series === "Star Trek: Generations") return 1994;
    if (series === "Star Trek: Insurrection") return 1998;
    if (series === "The Original Series" && /The Cage/i.test(episode)) return 1988;
    const match = episode.match(/(?:S(\d+)E|(\d+)x)(\d+)/i);
    if (match) {
      const season = +(match[1] || match[2]), number = +match[3];
      if (series === "Star Trek Continues (fan series)")
        return [2013,2014,2014,2015,2015,2016,2016,2017,2017,2017,2017][number-1];
      if (series === "New Voyages (fan series)")
        return [2004,2004,2006,2007,2008,2011,2012,2013,2014,2016][number-1];
      const dates = airYears[series];
      if (dates?.[season]) {
        const januaryStart = dates[1] === 1;
        return dates[0] + season - 1 + Number(number >= dates[season]) - Number(januaryStart);
      }
    }
    return Number(program.year) || null;
  }

  const starWars = m => /star[\W_]*wars|shadows.of.the.empire|episode.one.racer|energizer.vader|taco.bell.force|trilogy.vhs|scifi-shadows-/i.test([m.id,m.title,m.file,m.source?.archiveId].join(" "));
  function subspaceRotation(ads, seed) {
    const pool = ads.filter(m => !starWars(m));
    const deck = rollingDeck(pool, seed);
    const history = [], lastBumpers = new Map();
    let carry = 0;
    return {
      count(opportunities) {
        // Keep two out of every three former breaks across episode boundaries.
        carry += opportunities * 2;
        const count = Math.floor(carry / 3);
        carry %= 3;
        return count;
      },
      bumper(pool, role, key) {
        const choices = pool.filter(m => m.role === role);
        const fresh = choices.filter(m => m.id !== lastBumpers.get(role));
        const list = fresh.length ? fresh : choices;
        const chosen = list[hash(key + role) % list.length];
        if (chosen) lastBumpers.set(role, chosen.id);
        return chosen;
      },
      spots(year, budget, limit, window) {
        const recent = history.flat(), chosen = [];
        const trek = m => m.role === "star-trek-commercial";
        const sci = m => m.role === "subspace-scifi-commercial";
        const general = m => !trek(m) && !sci(m);
        const eligible = m => Math.abs(m.year - year) <= window;
        // Skip a category if it would force a recent repeat. Leave a break
        // shorter when the era is thin instead of filling it with reruns.
        const banned = [...recent];
        // Pace small eras over four breaks instead of exhausting them at once.
        const size = pool.filter(eligible).length;
        const remaining = size - recent.filter(eligible).length;
        limit = Math.min(limit, Math.ceil(size / 4), Math.max(1, Math.floor(size / 4), remaining - 3 * Math.floor(size / 4)));
        for (const category of [trek, sci, general, () => true]) {
          const room = limit - chosen.length;
          if (!room) break;
          const picked = deck(budget, [general, sci, trek].includes(category) ? 1 : room,
            [], banned, null, m => eligible(m) && category(m));
          for (const m of picked) { chosen.push(m); banned.push(m); budget -= m.dur; }
        }
        if (chosen.length) history.push(chosen);
        if (history.length > 3) history.shift();
        return chosen;
      }
    };
  }

  function subspace(program, policy, ads, bumpers, seed, rotation) {
    const year = subspaceYear(program), segments = [];
    const state = rotation || subspaceRotation(ads, seed);
    const opportunities = Math.max(0, Math.floor((program.dur - policy.minTail) / policy.interval));
    const breaks = state.count(opportunities);
    let t = 0, cursor = 0;
    function add(kind, media, length = media.dur, offset = 0) {
      segments.push({ kind, media, start: t, end: t + length, offset, index: segments.length });
      t += length;
    }
    for (let i = 1; i <= breaks; i++) {
      const key = seed + ":break:" + i;
      const ends = ["custom-bumper", "network-id"].map(role => state.bumper(bumpers, role, key)).filter(Boolean);
      const budget = policy.target - ends.reduce((sum, m) => sum + m.dur, 0);
      const spots = state.spots(year, budget, policy.maxAds, policy.eraWindow);
      if (!spots.length) continue;
      const cut = Math.floor(program.dur * i / (breaks + 1));
      add("program", program, cut - cursor, cursor);
      cursor = cut;
      if (hash(key) % 2) ends.reverse();
      if (ends[0]) add("bumper", ends[0]);
      for (const spot of spots) add("commercial", spot);
      if (ends[1]) add("bumper", ends[1]);
    }
    add("program", program, program.dur - cursor, cursor);
    return { segments, duration: t };
  }

  function build(program, policy, ads, bumpers, seed, adRotation = null) {
    if (policy?.mix === "trek-era") return subspace(program, policy, ads, bumpers, seed, adRotation);
    // Midnight Mirage's fixed-era movie spots are a BETWEEN-FILMS pod, never
    // scene interruptions. The film's release year does not limit these spots.
    if (policy?.mix === "between-films") {
      const segments = [{ kind: "program", media: program, start: 0, end: program.dur, offset: 0, index: 0 }];
      let duration = program.dur;
      const eligible = ads.filter(m => m.role === "movie-tv-spot" && Number.isInteger(Number(m.year)) &&
        Number(m.year) >= 1980 && Number(m.year) <= 1999 && Number.isFinite(m.dur) && m.dur >= 8 && m.dur <= 90);
      for (const media of adRotation ? adRotation(eligible, policy.target || 120, policy.maxAds || 3) : pack(eligible, policy.target || 120, seed + ":after-film", { unique: true, maxSpots: policy.maxAds || 3 })) {
        segments.push({ kind: "commercial", media, start: duration, end: duration + media.dur, offset: 0, index: segments.length });
        duration += media.dur;
      }
      return { segments, duration };
    }
    if (policy?.mix === "era") {
      const year = Number(program.year), window = policy.eraWindow || 2;
      ads = ads.filter(m => Number.isFinite(year) && Math.abs(Number(m.year) - year) <= window);
      bumpers = bumpers.filter(m => !m.series || program.title.startsWith(m.series + " · "));
    }
    const duration = program.dur, segments = []; let content = 0, t = 0, breakNo = 0;
    const subspacePrimary = media => media.role === "star-trek-commercial" || media.role === "subspace-scifi-commercial";
    const trekDeck = policy?.mix === "trek-first" ? rollingDeck(ads.filter(subspacePrimary), seed + ":trek-deck") : null;
    const vintageDeck = policy?.mix === "trek-first" ? rollingDeck(ads.filter(m => !subspacePrimary(m)), seed + ":vintage-deck") : null;
    const recentBreaks = [];
    const append = (kind, media, length, offset = 0) => { segments.push({ kind, media, start: t, end: t + length, offset, index: segments.length }); t += length; };
    const interval = policy?.interval || duration;
    while (content < duration) {
      const length = Math.min(interval, duration - content);
      append("program", program, length, content); content += length;
      if (!policy || !ads.length || duration - content < policy.minTail || content >= duration) continue;
      const number = breakNo++, key = seed + ":break:" + number;
      if (policy.mix === "trek-first") {
        const choose = (items, salt) => items.length ? items[hash(key + salt) % items.length] : null;
        const custom = choose(bumpers.filter(m => m.role === "custom-bumper"), ":custom");
        const network = choose(bumpers.filter(m => m.role === "network-id"), ":network");
        const bookends = [custom, network].filter(Boolean);
        if (hash(key + ":position") % 2) bookends.reverse();
        let budget = policy.target - bookends.reduce((n, m) => n + m.dur, 0);
        // One general vintage spot every third break; never use vintage ads to fill gaps.
        const vintage = number % (policy.vintageEvery || 3) === (policy.vintageEvery || 3) - 1
          ? vintageDeck(budget, 1, recentBreaks.flat())[0] : null;
        if (vintage) budget -= vintage.dur;
        const spots = trekDeck(budget, (policy.maxAds || 3) - (vintage ? 1 : 0), recentBreaks.flat(), vintage ? [vintage] : [], "star-trek-commercial");
        if (vintage) spots.splice(hash(key + ":insert") % (spots.length + 1), 0, vintage);
        recentBreaks.push(spots); if (recentBreaks.length > 2) recentBreaks.shift();
        if (bookends[0]) append("bumper", bookends[0], bookends[0].dur);
        for (const ad of spots) append("commercial", ad, ad.dur);
        if (bookends[1]) append("bumper", bookends[1], bookends[1].dur);
        continue;
      }
      const bumper = bumpers.length ? bumpers[hash(key) % bumpers.length] : null;
      const before = hash(key + ":position") % 2 === 0;
      if (bumper && before) append("bumper", bumper, bumper.dur);
      const spots = adRotation ? adRotation(ads, policy.target - (bumper?.dur || 0), policy.maxAds || 30) : pack(ads, policy.target - (bumper?.dur || 0), key, { unique: !!policy.uniqueAds, maxSpots: policy.maxAds || 30 });
      for (const ad of spots) append("commercial", ad, ad.dur);
      if (bumper && !before) append("bumper", bumper, bumper.dur);
    }
    return { segments, duration: t };
  }
  function at(timeline, elapsed) {
    const segment = timeline.segments.find(s => elapsed >= s.start && elapsed < s.end) || timeline.segments.at(-1);
    return { ...segment, position: segment.offset + Math.max(0, Math.min(segment.end - segment.start, elapsed - segment.start)) };
  }
  function cycle(templates, epoch, time, count) {
    const offsets = []; let total = 0;
    for (const p of templates) { offsets.push(total); total += p.end; }
    if (!total) throw new Error("Empty continuous schedule");
    let round = Math.floor((time - epoch) / total), offset = time - epoch - round * total;
    let index = templates.findIndex((p, i) => offsets[i] + p.end > offset);
    const result = [];
    for (let n = 0; n < count; n++) {
      const p = templates[index], start = epoch + round * total + offsets[index];
      result.push({ ...p, start, v0: start, end: start + p.end });
      if (++index === templates.length) { index = 0; round++; }
    }
    return result;
  }
  // A named channel library must never silently use another channel's breaks.
  function library(catalog, id, themedAds = []) {
    const source = id ? catalog?.breakLibraries?.[id] : catalog;
    const [first, last] = source?.yearRange || [1970, 1999];
    const commercials = (source?.commercials || []).map(r => Array.isArray(r)
      ? { id: r[0], file: r[1], dur: r[2], title: r[3], year: r[4], archiveId: r[6] } : r)
      .filter(m => Number(m.year) >= first && Number(m.year) <= last && (id !== "sci-fi-channel" || !starWars(m)));
    if (!themedAds.length) return { commercials, bumpers: source?.bumpers || [] };
    const ids = new Set(), files = new Set();
    const combined = [...commercials, ...themedAds.filter(media =>
      Number.isInteger(Number(media.year)) && Number(media.year) >= 1940 && Number(media.year) <= 2008 &&
      Number.isFinite(media.dur) && media.dur >= 8 && media.dur <= 90)].filter(media => {
      if (ids.has(media.id) || fileKey(media) && files.has(fileKey(media))) return false;
      ids.add(media.id); if (fileKey(media)) files.add(fileKey(media));
      return true;
    });
    // Added consumer spots still pass the programme's existing eraWindow in build().
    return { commercials: combined, bumpers: source?.bumpers || [] };
  }
  function program(media) {
    let duration = 0;
    const segments = media.cuts.map(([from, to], index) => {
      const start = duration; duration += to - from;
      return { kind: "program", media, start, end: duration, offset: from, index };
    });
    return { segments, duration };
  }
  function edit(timeline, media) {
    const segments = [];
    for (const segment of timeline.segments) {
      if (segment.kind !== "program") { segments.push({ ...segment }); continue; }
      let cursor = 0;
      for (const [from,to] of media.cuts) {
        const end = cursor + to - from;
        const a = Math.max(cursor, segment.offset), b = Math.min(end, segment.offset + segment.end - segment.start);
        if (b > a) segments.push({ ...segment, start: segment.start + a - segment.offset, end: segment.start + b - segment.offset, offset: from + a - cursor });
        cursor = end;
      }
    }
    segments.forEach((s,i) => s.index = i);
    return { ...timeline, segments };
  }
  return { build, at, pack, subspaceYear, subspaceRotation, rotation, cycle, library, program, edit };
})();
