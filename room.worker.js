// game/worker.ts
import { defineRoom } from "@parti/worker-sdk";

// game/shared.ts
var dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
var dir = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
var along = (p, a, d) => ({
  x: p.x + Math.cos(a) * d,
  y: p.y + Math.sin(a) * d
});
var point = ({ x, y }) => ({ x, y });
var inside = (p, b, m = 0) => Math.abs(p.x - b.x) <= b.w / 2 - m && Math.abs(p.y - b.y) <= b.h / 2 - m;
var living = (s) => Object.values(s.party).filter((p) => p.online && p.hp > 0);
var vendorRoom = (s) => s.training ? 0 : 2;
var vendor = (s) => {
  const r = s.rooms[vendorRoom(s)];
  if (s.training) return { x: r.x - 300, y: r.y };
  return { x: r.x + r.w / 2 - 92, y: r.y - 72 };
};
var shopping = (s, p) => s.current === vendorRoom(s) && s.rooms[s.current].done && dist(p, vendor(s)) <= 146;
function gate(s) {
  const next = s.rooms[s.current + 1];
  return { x: next.x - next.w / 2 - 110, y: next.y, w: 220, h: 260 };
}
function gathering(s) {
  const online = Object.values(s.party).filter((p) => p.online);
  const exit = s.paths[s.current] ? gate(s) : null;
  return {
    total: online.length,
    ready: online.filter((p) => p.hp && exit && inside(p, exit)).length
  };
}

// game/magic.ts
function art(name, form, cast, rest, range = 0, r = 0, life = 0, hit = {}, charge = {}, push = 0, speed = 0, delay = 0) {
  return {
    name,
    form,
    cast,
    rest,
    range,
    r,
    life,
    hit,
    charge,
    push,
    speed,
    delay,
    period: form === "\u55B7\u5C04" ? 150 : form === "\u5C04\u7EBF" ? 140 : form === "\u573A" ? 350 : 0,
    bounce: 0
  };
}
var specials = {
  \u96F7\u751F\u96F7: art("\u590D\u6D3B\u672F", "\u590D\u6D3B", 650, 520, 520, 150),
  \u96F7\u76FE\u96F7: art("\u77AC\u95F4\u79FB\u52A8", "\u95EA\u73B0", 280, 220, 600),
  \u751F\u51B0\u76FE: art("\u6D88\u9664\u672F", "\u6D88\u9664", 520, 380, 520, 150),
  \u96F7\u76FE\u706B: art("\u52A0\u901F", "\u52A0\u901F", 360, 280),
  \u6C34\u751F: art("\u751F\u547D\u4E4B\u6CC9", "\u573A", 420, 360, 460, 130, 700, { \u751F: 35 }, { \u6C34: 100 }),
  \u751F\u96F7\u751F: art("\u8FDE\u9501\u6CBB\u7597", "\u573A", 520, 420, 460, 165, 700, { \u751F: 32 }),
  \u751F\u76FE\u751F\u76FE: art("\u751F\u547D\u5C4F\u969C", "\u573A", 650, 500, 460, 145, 6500, { \u751F: 6 }),
  \u706B\u751F: art("\u751F\u547D\u70C8\u7130", "\u5C04\u7EBF", 420, 360, 820, 14, 5e3, { \u706B: 9 }, { \u706B: 45 }),
  \u6C34\u51B0: art("\u51BB\u7ED3\u6C34\u6D41", "\u5C04\u7EBF", 420, 360, 760, 16, 5e3, { \u51B0: 7, \u6C34: 2 }, { \u6C34: 45, \u51B0: 45 }, 70),
  \u706B\u706B: art("\u70C8\u7130\u55B7\u5C04", "\u55B7\u5C04", 320, 320, 280, 70, 4200, { \u706B: 40 }, { \u706B: 90 }),
  \u5CA9\u706B: art("\u7194\u5CA9\u5F39", "\u98DE\u5F39", 430, 380, 860, 20, 2400, { \u5CA9: 34, \u706B: 26 }, { \u706B: 70 }, 190, 430),
  \u5CA9\u51B0: art("\u788E\u51B0\u5CA9\u5F39", "\u98DE\u5F39", 430, 380, 900, 18, 2400, { \u5CA9: 40, \u51B0: 18 }, { \u51B0: 70 }, 240, 480),
  \u51B0\u51B0\u5CA9: art("\u5BD2\u51B0\u957F\u77DB", "\u98DE\u5F39", 520, 460, 1050, 12, 2600, { \u51B0: 52 }, { \u51B0: 90 }, 0, 620),
  \u706B\u5CA9\u5CA9\u706B: art(
    "\u9668\u77F3",
    "\u51B2\u51FB",
    850,
    650,
    720,
    125,
    500,
    { \u706B: 16, \u5CA9: 20, \u7269: 6 },
    { \u706B: 60 },
    290,
    0,
    700
  ),
  \u6C34\u96F7: art("\u5BFC\u7535\u6C34\u94FE", "\u51B2\u51FB", 500, 430, 620, 130, 350, { \u96F7: 42, \u6C34: 4 }, { \u6C34: 100, \u96F7: 85 }),
  \u6C34\u5CA9\u6C34: art("\u6F6E\u6C50\u51B2\u51FB", "\u573A", 500, 420, 460, 135, 4200, { \u6C34: 30 }, { \u6C34: 100 }, 280),
  \u96F7\u706B\u706B\u96F7: art("\u96F7\u51FB\u672F", "\u573A", 760, 520, 460, 145, 3e3, { \u96F7: 24 }, { \u96F7: 60 }),
  \u706B\u6C34: art("\u84B8\u6C7D\u4E91", "\u573A", 420, 360, 460, 125, 5500, { \u706B: 18, \u6C34: 3 }, { \u6C34: 25 }),
  \u51B0\u76FE\u76FE\u51B0: art("\u51B0\u5899", "\u5899", 620, 520, 460, 110, 6500),
  \u96F7\u6C34\u96F7\u76FE: art("\u96F7\u66B4\u9886\u57DF", "\u573A", 700, 520, 460, 155, 6e3, { \u96F7: 12 }, { \u96F7: 42 }),
  \u5CA9\u76FE\u96F7\u5CA9: art("\u91CD\u529B\u4E95", "\u573A", 720, 560, 460, 170, 4200, { \u5CA9: 35 }, {}, -120),
  \u706B\u76FE\u706B: art("\u706B\u7130\u73AF", "\u573A", 450, 360, 0, 135, 5e3, { \u706B: 8 }, { \u706B: 40 }),
  \u706B\u6C34\u6C34\u706B: art("\u5168\u573A\u964D\u96E8", "\u96E8", 900, 700, 0, 0, 8e3),
  \u6C34\u51B0\u51B0\u6C34: art("\u66B4\u98CE\u96EA", "\u96EA", 900, 700, 0, 0, 1e4)
};
var barriers = {
  \u76FE\u5CA9: { \u7269: 0.75, \u5CA9: 0.8, \u706B: 0.25, \u51B0: 0.25, \u96F7: 0.25, \u6C34: 0.25 },
  \u76FE\u706B: { \u7269: 0.25, \u706B: 0.9, \u51B0: 0.35 },
  \u76FE\u51B0: { \u7269: 0.25, \u51B0: 0.9, \u706B: 0.2 },
  \u76FE\u96F7: { \u7269: 0.25, \u96F7: 0.9, \u6C34: 0.35 },
  \u76FE\u6C34: { \u7269: 0.25, \u6C34: 0.9, \u706B: 0.35 }
};
for (const [code, name] of Object.entries({
  \u76FE\u5CA9: "\u5CA9\u77F3",
  \u76FE\u706B: "\u706B\u7130",
  \u76FE\u51B0: "\u5BD2\u51B0",
  \u76FE\u96F7: "\u63A5\u5730",
  \u76FE\u6C34: "\u6D41\u6C34"
}))
  specials[code] = art(name + "\u62A4\u76FE", "\u76FE", 300, 360, 0, code === "\u76FE\u5CA9" ? 95 : 75);
var scrolls = {
  \u96F7\u751F\u76FE\u706B: art("\u8D85\u65B0\u661F\u7206\u53D1", "\u51CF\u534A", 650, 700),
  \u5CA9\u76FE\u51B0\u751F: art("\u5747\u8861\u672F", "\u5747\u8861", 650, 650),
  \u5CA9\u51B0\u751F: art("\u6E6E\u706D\u672F", "\u6E6E\u706D", 650, 760, 620, 120),
  \u76FE\u5CA9\u5CA9\u76FE: { ...art("\u9ED1\u6D1E", "\u573A", 650, 760, 680, 340, 8e3, { \u7EAF: 8 }, {}, -160), period: 500 }
};
function base(code) {
  if (specials[code]) return specials[code];
  if (code === "\u751F") return art("\u751F\u547D\u6CBB\u6108", "\u81EA\u7597", 180, 260);
  const n = code.length, end = code.at(-1), rest = 240 + 45 * n, hit = {}, charge = {};
  const count = (k) => code.split(k).length - 1;
  for (const [k, v] of Object.entries({ \u706B: 8, \u51B0: 6, \u96F7: 7, \u6C34: 5, \u5CA9: 10 }))
    if (count(k)) hit[k] = v * count(k);
  if (hit.\u5CA9) hit.\u7269 = 3 * count("\u5CA9");
  for (const [k, v] of Object.entries({ \u706B: 30, \u51B0: 45, \u96F7: 28, \u6C34: 38 }))
    if (count(k)) charge[k] = v * count(k);
  const push = (hit.\u5CA9 ? 180 + 55 * count("\u5CA9") : 0) + (hit.\u6C34 ? 120 + 35 * count("\u6C34") : 0);
  if (end === "\u76FE") {
    if (!hit.\u5CA9) return art("\u4E2A\u4EBA\u62A4\u76FE", "\u76FE", 180 + 70 * n, rest, 0, 55 + 20 * n);
    const shape = code.replace(/[岩盾]/g, "").at(-1), ms = 430 + 120 * n;
    if (!shape || shape === "\u51B0") return art((shape || "\u5CA9") + "\u5899", "\u5899", ms, rest, 430, 44, 9e3);
    return shape === "\u751F" ? art("\u6CBB\u7597\u573A", "\u573A", ms, rest, 430, 105, 6500, { \u751F: 10 + 4 * n }) : art(shape + "\u573A", "\u573A", ms, rest, 430, 105, 6500, hit, charge, push);
  }
  if (end === "\u5CA9")
    return art("\u98DE\u5F39", "\u98DE\u5F39", 320 + 110 * n, rest, 920, 16 + 2 * n, 2400, hit, charge, push, 460);
  if (end === "\u751F")
    return art(
      "\u5C04\u7EBF",
      "\u5C04\u7EBF",
      260 + 120 * n,
      rest,
      820,
      14,
      5e3,
      Object.keys(hit).length ? hit : { \u751F: 12 * count("\u751F") },
      charge,
      hit.\u6C34 ? 80 : push
    );
  return art("\u55B7\u5C04", "\u55B7\u5C04", 40 + 120 * n, rest, 230 + 15 * n, 60, 5e3, hit, charge, push);
}
var channel = (a) => ["\u5C04\u7EBF", "\u55B7\u5C04"].includes(a.form);

// game/map.ts
function randomStream(s, index, salt) {
  let seed = (s.seed ^ Math.imul(index + 1, 2654435761) ^ salt) >>> 0;
  return () => {
    seed = seed + 1831565813 >>> 0;
    let v = Math.imul(seed ^ seed >>> 15, 1 | seed);
    v ^= v + Math.imul(v ^ v >>> 7, 61 | v);
    return ((v ^ v >>> 14) >>> 0) / 4294967296;
  };
}
var regionCount = 5;
function enter(s, p, i) {
  const r = s.rooms[s.current];
  Object.assign(p, {
    room: s.current,
    x: r.x - (s.training ? 210 : s.current ? r.w / 2 - 85 : 0),
    y: r.y + (i % 4 - 1.5) * 52,
    vx: 0,
    vy: 0,
    until: 0
  });
  delete p.job;
  const m = s.party[p.id];
  if (m) {
    delete m.goal;
    delete m.aim;
    m.hand = "";
  }
}
function stage(s) {
  s.current = 0;
  s.paths = [];
  s.rooms = [];
  s.units = [];
  s.fx = [];
  s.stock = [];
  s.drops = [];
  const layouts = [
    ["\u5F00\u9614\u5385", 1200, 900, "\u5CA9\u67F1"],
    ["\u957F\u5ECA", 1400, 820, "\u5CA9\u67F1"],
    ["\u5206\u9694\u5385", 1400, 960, "\u7B26\u5899"],
    ["\u53F0\u5730", 1350, 1050, "\u9AD8\u53F0"],
    ["\u53CC\u58C1\u5173", 1280, 970, "\u7B26\u5899"],
    ["\u56DE\u5ECA\u5EAD", 1500, 1080, "\u5CA9\u67F1"],
    ["\u9519\u77F3\u9635", 1420, 990, "\u5CA9\u67F1"],
    ["\u54E8\u5854\u5173", 1450, 1060, "\u9AD8\u53F0"]
  ];
  const available = [...layouts];
  for (let i = 0; i <= (s.training ? 0 : 5); i++) {
    const roll = randomStream(s, i, 17), prev = s.rooms[i - 1];
    const [label, width, height, kind] = i === 0 ? s.training ? ["\u8BAD\u7EC3\u573A", 1160, 850, "\u7A7A"] : ["\u8D77\u70B9", 620, 510, "\u8D77\u70B9"] : i === 5 ? ["\u9996\u9886", 1550, 1200, "\u7A7A"] : available.splice(Math.floor(roll() * available.length), 1)[0];
    const w = width + Math.floor(roll() * 100), h = height + Math.floor(roll() * 100);
    const x = prev ? prev.x + prev.w / 2 + w / 2 + 660 + Math.floor(roll() * 330) : 600, y = 1e3;
    const f = {
      kind: label === "\u5F00\u9614\u5385" && roll() < 0.5 ? "\u7A7A" : kind,
      x: x + (roll() - 0.5) * w * 0.32,
      y: y + (roll() < 0.5 ? -1 : 1) * (180 + roll() * 65),
      r: kind === "\u9AD8\u53F0" ? 88 : 62,
      at: 0
    };
    if (!i) Object.assign(f, { x, y, r: 135 });
    const extras = [];
    const flank = Math.sign(f.y - y);
    if (label === "\u53CC\u58C1\u5173") {
      Object.assign(f, { x, y: y + 205 });
      extras.push({ ...f, y: y - 205 });
    } else if (label === "\u56DE\u5ECA\u5EAD") {
      Object.assign(f, { x: x - 265, y: y - 200 });
      for (const [dx, dy] of [[265, -200], [-265, 200], [265, 200]])
        extras.push({ ...f, x: x + dx, y: y + dy });
    } else if (label === "\u9519\u77F3\u9635") {
      Object.assign(f, { x, y: y - flank * 180, r: 82 });
      for (const dx of [-300, 300]) extras.push({ ...f, x: x + dx, y: y + flank * 170, r: 55 });
    } else if (label === "\u54E8\u5854\u5173") {
      Object.assign(f, { x: x + 165 });
      extras.push({ ...f, kind: "\u7B26\u5899", x: x - 160, y: y - flank * 225 });
    }
    const room = {
      x,
      y,
      w,
      h,
      label,
      links: [],
      lock: !i,
      active: false,
      done: !i,
      elite: i > 0 && i < 5 && roll() < 0.25,
      participants: [],
      reserves: [],
      next: 0,
      count: 0,
      phase: 1,
      extras,
      feature: f
    };
    if (prev) {
      prev.links.push(i);
      room.links.push(i - 1);
      s.paths.push({ x: (prev.x + x) / 2, y, w: x - prev.x, h: 260 });
    }
    s.rooms.push(room);
  }
  Object.values(s.party).forEach((p, i) => enter(s, p, i));
}
function landing(s, p, target, range) {
  const q = along(p, dir(p, target), Math.min(range, dist(p, target)));
  const legal = (v) => traversable(s, v, 0, p.room);
  if (legal(q)) return q;
  let end = point(p);
  for (let i = 1; i <= 100; i++) {
    const t = along(p, dir(p, q), dist(p, q) * i / 100);
    if (!legal(t)) break;
    end = t;
  }
  return end;
}
function terrainBlock(s, p, r) {
  const blocks = (f) => f.kind === "\u5CA9\u67F1" || f.kind === "\u9AD8\u53F0" ? dist(f, p) < f.r + r : f.kind === "\u7B26\u5899" && Math.abs(f.x - p.x) < 21 + r && Math.abs(f.y - p.y) < 110 + r;
  return s.rooms.some((room) => blocks(room.feature) || room.extras.some(blocks));
}
function solid(s, p, r, skip = "") {
  return terrainBlock(s, p, r) || s.units.some(
    (u) => u.id !== skip && u.expires && u.hp > 0 && Math.abs(p.x - u.x) < 18 + r && Math.abs(p.y - u.y) < 70 + r
  );
}
function traversable(s, p, r, i) {
  const home = s.rooms[i];
  if (inside(p, home, r)) return true;
  if (!home.lock && (inside(p, s.paths[i - 1], r) || inside(p, s.rooms[i - 1], r))) return true;
  if (!home.done || !s.paths[i]) return false;
  const next = s.rooms[i + 1];
  if (home.openedAt !== void 0 && inside(p, next, r)) return true;
  return inside(p, s.paths[i], r) && (home.openedAt !== void 0 || p.x < next.x - next.w / 2);
}
function open(s, p, r, room, enemy = false) {
  return (enemy ? inside(p, s.rooms[room], r) : traversable(s, p, r, room)) && !solid(s, p, r);
}
function move(s, p, target, length, straight = false) {
  const n = Math.min(length, dist(p, target)), a = dir(p, target);
  for (let d = 0; d < n; d += 8) {
    const q = along(p, a, Math.min(8, n - d));
    const next = (straight ? [q] : [q, { x: q.x, y: p.y }, { x: p.x, y: q.y }]).find(
      (t) => dist(t, p) > 1e-5 && open(s, t, p.r, p.room, p.kind !== "\u5DEB\u5E08")
    );
    if (!next) break;
    Object.assign(p, next);
  }
}

// game/battle.ts
function body(id, kind, pos, room, hp, r) {
  return {
    ...point(pos),
    id,
    kind,
    room,
    hp,
    max: hp,
    r,
    angle: Math.PI / 2,
    vx: 0,
    vy: 0,
    flags: {},
    meter: {},
    armor: [],
    until: 0
  };
}
function stop(s, p) {
  delete p.job;
  p.until = s.clock + 350;
  for (const f of s.fx) if (f.owner === p.id && (channel(f.a) || f.born > s.clock)) f.a.life = 0;
}
function die(s, p) {
  stop(s, p);
  p.hp = 0;
  p.armor = [];
  p.vx = p.vy = 0;
  const m = s.party[p.id];
  if (m) {
    if (s.training) m.until = s.clock + 2e3;
    delete m.goal;
    delete m.aim;
    m.hand = "";
  }
}
var clear = (p, k) => {
  delete p.flags[k];
  delete p.meter[k];
};
function build(s, p, k, v, rain = false) {
  if (!rain && p.flags["\u9632" + k] > s.clock) {
    if (k === "\u51B0") p.meter[k] = 0;
    return;
  }
  p.meter[k] = (p.meter[k] ?? 0) + v;
  if (p.meter[k] >= 100) {
    p.meter[k] = 0;
    p.flags[k] = s.clock + (rain ? 2400 : k === "\u96F7" ? 1200 : k === "\u51B0" ? 3e3 : 5e3);
  }
}
function strike(s, t, f) {
  const a = f.a, d = { ...a.hit }, now = s.clock, prev = t.hp;
  if (t.flags.\u5E87 > now || t.underground && a.name !== "\u9668\u77F3") return 0;
  if (t.underground) {
    t.underground = false;
    t.transition = now + 2500;
  }
  const hero = t.kind === "\u5DEB\u5E08";
  const guard = t.flags.\u4E3E\u76FE > now && ["\u98DE\u5F39", "\u5C04\u7EBF", "\u55B7\u5C04"].includes(a.form) && Math.cos(t.angle - f.angle) < 0;
  if (guard && d.\u5CA9 && (t.guardHits = (t.guardHits ?? 0) + 1) >= 2) {
    delete t.flags.\u4E3E\u76FE;
    t.transition = now + 2e3;
  }
  let interrupt = !!d.\u96F7 && !f.enemy;
  if (t.flags.\u6C34 > now && d.\u96F7) {
    d.\u96F7 *= 1.25;
    t.flags.\u96F7 = now + 1200;
    interrupt = true;
  } else if (t.flags.\u6C34 > now && d.\u706B) {
    d.\u706B *= 1.4;
    clear(t, "\u6C34");
  } else if (t.flags.\u6C34 > now && d.\u51B0) {
    clear(t, "\u6C34");
    if (t.kind === "\u9996\u9886") t.flags.\u51B0 = now + 1e3;
    else if (!(t.flags.\u51BB > now)) t.flags.\u51BB = now + 2e3;
  } else if (t.flags.\u706B > now && d.\u6C34) {
    clear(t, "\u706B");
    t.flags.\u6C34 = now + 5e3;
  }
  if (t.flags.\u51BB > now) {
    if (d.\u5CA9 || d.\u7269) {
      d.\u5CA9 = (d.\u5CA9 ?? 0) + 20;
      clear(t, "\u51BB");
    } else if (d.\u706B) clear(t, "\u51BB");
  }
  for (const [k, v] of Object.entries(d)) {
    if (k === "\u751F") {
      t.hp = Math.min(t.max, t.hp + v);
      continue;
    }
    const resist = t.kind === "\u5C04\u624B" && k === "\u96F7" ? 0.1 : t.kind === "\u51B0\u5899" && k === "\u706B" ? -0.5 : k === "\u7269" ? t.kind === "\u9996\u9886" ? 0.15 : t.kind === "\u5B88\u536B" ? 0.2 : 0 : 0;
    let amount = v * (hero && !f.enemy ? 0.4 : 1) * (guard ? 0.3 : 1) * (1 - resist);
    for (const layer of t.armor) {
      const absorbed = Math.min(layer.hp, amount * (layer.rates[k] ?? 0));
      layer.hp -= absorbed;
      amount -= absorbed;
    }
    t.armor = t.armor.filter((x) => x.hp > 0);
    t.hp -= amount;
  }
  if (t.hp <= 0) die(s, t);
  else {
    if (interrupt && (t.job || s.fx.some((x) => x.owner === t.id && (channel(x.a) || x.born > now))))
      stop(s, t);
    if (a.push && !t.expires) {
      const radial = ["\u573A", "\u51B2\u51FB"].includes(a.form), angle = radial && dist(f, t) ? dir(f, t) : f.angle;
      const impulse = a.push * (a.period || 120) / 1e3 * (radial ? Math.max(0, 1 - dist(f, t) / (a.r + t.r)) : 1);
      t.vx += Math.cos(angle) * impulse;
      t.vy += Math.sin(angle) * impulse;
      const scale = Math.max(1, Math.hypot(t.vx, t.vy) / 180);
      t.vx /= scale;
      t.vy /= scale;
    }
    for (const [k, v] of Object.entries(a.charge)) build(s, t, k, v);
  }
  return prev - t.hp;
}
function activate(s, p, emit) {
  if (!p.job || p.job.at > s.clock) return;
  const { code, a, target } = p.job, m = s.party[p.id], now = s.clock;
  if (a.form === "\u7A81\u8FDB") {
    delete p.job;
    p.dash = target;
    return;
  }
  const from = point(p);
  const pulse = (at = from, targets = []) => emit?.({ ...point(at), from, code, form: a.form, r: a.r, targets: targets.map(point) });
  delete p.job;
  p.until = now + a.rest + a.delay;
  const learn = () => {
    if (m && specials[code] && !s.book.includes(code)) s.book.push(code);
  };
  if (a.form !== "\u5899") learn();
  const loc = point(p), angle = dir(p, target);
  if (a.range && !channel(a) && a.form !== "\u98DE\u5F39" && m) {
    Object.assign(loc, landing(s, p, target, a.range));
    if (a.form === "\u95EA\u73B0") {
      move(s, p, target, a.range, true);
      pulse(p);
      return;
    }
  } else if (!m && a.form === "\u51B2\u51FB") Object.assign(loc, point(target));
  const all = [...living(s), ...s.units.filter((x) => x.hp > 0 && !x.expires && !x.underground)];
  const near = all.filter((b) => !b.underground && dist(b, loc) <= a.r);
  if (["\u81EA\u7597", "\u76FE", "\u52A0\u901F", "\u6D88\u9664", "\u96E8", "\u96EA"].includes(a.form)) pulse(loc);
  if (["\u5747\u8861", "\u51CF\u534A"].includes(a.form)) pulse(loc, all);
  if (a.form === "\u590D\u6D3B")
    pulse(
      loc,
      Object.values(s.party).filter((b) => b.online && !b.hp && dist(b, loc) <= a.r)
    );
  if (a.form === "\u6E6E\u706D") pulse(loc, near.length === 1 ? near : []);
  function setLife(b, value) {
    if (b.underground || b.flags.\u5E87 > now || b.kind === "\u9AD8\u53F0\u672F\u58EB" && (a.form !== "\u6E6E\u706D" || dist(b, loc) > 88))
      return;
    const loss = b.hp - value;
    b.hp -= loss <= 0 ? loss : b.kind === "\u5DEB\u5E08" ? loss * 0.4 : b.kind === "\u9996\u9886" ? Math.min(loss, b.max * 0.15) : loss;
  }
  switch (a.form) {
    case "\u81EA\u7597":
      p.hp = Math.min(p.hp + 20, p.max);
      return;
    case "\u76FE": {
      const rates = { \u7269: 0.2 };
      for (const k of "\u5CA9\u706B\u51B0\u6C34\u96F7") rates[k] = /[岩火冰雷水]/.test(code) ? code.includes(k) ? 0.8 : 0 : 0.35;
      p.armor.push({
        hp: a.r,
        element: code.replaceAll("\u76FE", "").at(-1) ?? "\u76FE",
        rates: barriers[code] ?? rates
      });
      if (barriers[code] && code !== "\u76FE\u5CA9") p.flags["\u9632" + code[1]] = now + 9e3;
      return;
    }
    case "\u52A0\u901F":
      p.flags.\u901F = now + 6e3;
      return;
    case "\u590D\u6D3B":
      for (const b of Object.values(s.party))
        if (b.online && !b.hp && dist(b, loc) <= a.r) {
          b.hp = b.max / 4;
          b.flags = { \u5E87: now + 2e3 };
          b.meter = {};
          b.vx = b.vy = 0;
        }
      return;
    case "\u6D88\u9664":
      for (const b of near) {
        b.flags = b.flags.\u5E87 ? { \u5E87: b.flags.\u5E87 } : {};
        b.meter = {};
      }
      return;
    case "\u5747\u8861":
    case "\u51CF\u534A":
      for (const b of all) setLife(b, (a.form === "\u5747\u8861" ? b.max : b.hp) / 2);
      return;
    case "\u6E6E\u706D":
      if (near.length === 1) setLife(near[0], near[0].hp * 0.01);
      return;
    case "\u96E8":
    case "\u96EA":
      s.weather = { kind: a.form, end: now + a.life, next: now + 500 };
      return;
    case "\u5899": {
      const i = s.rooms.findIndex((b) => inside(loc, b, 70));
      if (i < 0 || living(s).some((b) => Math.abs(b.x - loc.x) < 42 && Math.abs(b.y - loc.y) < 94) || s.units.some((b) => b.expires && Math.abs(b.x - loc.x) < 36 && Math.abs(b.y - loc.y) < 140))
        return;
      for (const x of [-18, 18])
        for (const y of [-70, 70]) if (!open(s, { x: loc.x + x, y: loc.y + y }, 0, i)) return;
      learn();
      s.units.push({
        ...body("w" + ++s.serial, a.name, loc, i, a.name === "\u51B0\u5899" ? 130 : 180, a.r),
        expires: now + a.life
      });
      return;
    }
  }
  if (channel(a)) p.until = now + a.life + 350;
  const root = s.serial + 1;
  const extra = a.form === "\u98DE\u5F39" ? a.mods?.\u591A\u91CD\u98DE\u5F39 ?? 0 : a.form === "\u5C04\u7EBF" && !a.hit.\u751F ? a.mods?.\u68F1\u955C ?? 0 : 0;
  for (let i = 0; i <= extra; i++) {
    const offset = i ? Math.ceil(i / 2) * (i % 2 ? 1 : -1) * 0.17 : 0;
    const side = { ...a, hit: { ...a.hit } };
    if (i) for (const key in side.hit) side.hit[key] *= a.form === "\u98DE\u5F39" ? 0.55 : 0.5;
    s.fx.push({
      ...a.form === "\u98DE\u5F39" ? along(p, angle + offset, 18) : loc,
      code,
      id: ++s.serial,
      enemy: !m,
      owner: p.id,
      a: side,
      offset,
      root,
      angle: angle + offset,
      born: now + a.delay,
      travel: 0,
      hits: {},
      lines: []
    });
  }
}
function ray(s, f, targets) {
  const result = /* @__PURE__ */ new Set(), a = f.a;
  let origin = point(f), angle = f.angle, left = a.range;
  f.lines = [origin];
  for (let b = 0; b <= a.bounce && left > 0; b++) {
    let end = origin;
    while (left > 0) {
      const step = Math.min(6, left), q = along(end, angle, step);
      left -= step;
      let blocked = solid(s, q, 0) || !s.rooms.some((r) => inside(q, r)) && !s.paths.some((r) => inside(q, r));
      for (const t of targets)
        if (!t.underground && t.id !== f.owner && dist(q, t) <= t.r + a.r) {
          result.add(t);
          if (t.expires) blocked = true;
        }
      if (blocked) {
        angle = solid(s, { x: q.x, y: end.y }, 0) ? Math.PI - angle : -angle;
        break;
      }
      end = q;
    }
    origin = end;
    f.lines.push(end);
  }
  return result;
}
function effects(s, dt, feedback) {
  const now = s.clock, all = [...living(s), ...s.units];
  const w = s.weather;
  if (w && w.next <= now) {
    w.next += 500;
    for (const p of all)
      if (!p.expires && !p.underground && !(p.flags.\u5E87 > now)) {
        if (w.kind === "\u96E8") {
          clear(p, "\u706B");
          build(s, p, "\u6C34", 18, true);
        } else build(s, p, "\u51B0", 22);
      }
  }
  if (w && w.end <= now) delete s.weather;
  const added = [];
  const triggers = s.triggers ??= {};
  for (const key of Object.keys(triggers)) if (now - triggers[+key].start >= 1e3) delete triggers[+key];
  function reactions(t, f, wet, frozen) {
    if (f.enemy || f.secondary || t.expires) return;
    const a = f.a;
    const extra = (at, hit, r, exclude) => {
      const budget = triggers[f.root ?? f.id] ??= { start: now, count: 0 };
      if (budget.count >= 24) return void 0;
      budget.count++;
      const child = {
        ...point(at),
        owner: f.owner,
        enemy: false,
        secondary: true,
        exclude,
        id: ++s.serial,
        a: {
          ...a,
          name: "\u5143\u7D20\u51B2\u51FB",
          form: "\u51B2\u51FB",
          hit,
          charge: {},
          push: 0,
          delay: 0,
          period: 0,
          r,
          life: 300
        },
        angle: 0,
        born: now,
        travel: 0,
        hits: {},
        lines: []
      };
      added.push(child);
      return child;
    };
    if (a.hit.\u706B && a.mods?.\u4F59\u70EC && !(t.flags.\u70EC > now)) {
      t.flags.\u70EC = now + 600;
      extra(t, { \u706B: a.hit.\u706B * a.mods.\u4F59\u70EC / 100 }, 85);
    }
    if (frozen && (a.hit.\u5CA9 || a.hit.\u7269)) extra(t, { \u5CA9: 25 + (a.mods?.\u788E\u51B0 ?? 0) }, 110, t.id);
    if (wet && a.hit.\u96F7) {
      const seen = /* @__PURE__ */ new Set([t.id]);
      let origin = t;
      for (let k = 0; k < 1 + (a.mods?.\u5BFC\u7535 ?? 0); k++) {
        const next = all.filter(
          (u) => u.hp && !u.underground && u.flags.\u6C34 > now && !seen.has(u.id) && dist(origin, u) <= 180
        ).sort((x, y) => dist(origin, x) - dist(origin, y))[0];
        if (!next) break;
        const jump = extra(next, { \u96F7: a.hit.\u96F7 * 0.45 / 1.25 }, 14);
        if (jump) {
          jump.only = next.id;
          jump.lines = [point(origin), point(next)];
        }
        origin = next;
        seen.add(next.id);
      }
    }
  }
  s.fx = s.fx.filter((f) => {
    const { a } = f, age = now - f.born, owner = all.find((t) => t.id === f.owner);
    if (age < 0) return a.life > 0;
    if (age >= a.life || !a.life || channel(a) && !owner?.hp) return false;
    if (channel(a) && owner) {
      Object.assign(f, point(owner));
      const delta = owner.angle + (f.offset ?? 0) - f.angle, limit = dt * 1.5 * Math.PI;
      f.angle += a.form === "\u55B7\u5C04" ? delta : Math.max(-limit, Math.min(limit, Math.atan2(Math.sin(delta), Math.cos(delta))));
    }
    const beam = a.form === "\u5C04\u7EBF" ? ray(s, f, all) : null, bolt = a.form === "\u98DE\u5F39";
    const flight = Math.max(0, Math.min(a.range, age * a.speed / 1e3) - f.travel), steps = bolt ? Math.max(1, Math.ceil(flight / 9)) : 1;
    for (let j = 0; j < steps; j++) {
      if (bolt) {
        const d = Math.min(a.range - f.travel, flight / steps);
        Object.assign(f, along(f, f.angle, d));
        f.travel += d;
        if (terrainBlock(s, f, 0)) return false;
      }
      for (const t of all) {
        if (!t.hp || f.hits[t.id] > now) continue;
        if (f.only && f.only !== t.id || t.id === f.exclude || t.underground && a.name !== "\u9668\u77F3" || t.flags.\u5E87 > now)
          continue;
        if (t.kind === "\u9AD8\u53F0\u672F\u58EB" && (bolt || channel(a) || dist(f, s.rooms[t.room].feature) > 88)) continue;
        const hero = t.kind === "\u5DEB\u5E08";
        if ((channel(a) || bolt || f.enemy) && t.id === f.owner) continue;
        if (f.enemy && !hero && !t.expires && !bolt || !f.enemy && a.hit.\u751F && !hero) continue;
        const distance = dist(t, f);
        if (beam ? !beam.has(t) : a.form === "\u55B7\u5C04" || a.form === "\u722A" ? distance > a.range + t.r || Math.cos(dir(f, t) - f.angle) < Math.cos(a.r * Math.PI / 360) : distance > a.r + t.r)
          continue;
        if (!f.enemy || hero || t.expires) {
          const wet = t.flags.\u6C34 > now, frozen = t.flags.\u51BB > now;
          const shield = () => t.armor.reduce((sum, x) => sum + x.hp, 0);
          const before = shield(), n = strike(s, t, f), after = shield();
          reactions(t, f, wet, frozen);
          feedback(t, n, {
            ...point(t),
            id: t.id,
            n,
            element: Object.keys(a.hit)[0] ?? "",
            blocked: before - after,
            broken: !!before && !after,
            dead: t.hp <= 0
          });
        }
        f.hits[t.id] = a.period ? f.born + (Math.floor(age / a.period) + 1) * a.period : now + a.life;
        if (bolt && a.name !== "\u5BD2\u51B0\u957F\u77DB") return false;
      }
    }
    return !bolt || f.travel < a.range;
  });
  s.fx.push(...added);
}

// game/items.ts
var pools = [
  [
    ["\u591A\u91CD\u98DE\u5F39", 1, 2, 6],
    ["\u68F1\u955C", 1, 1, 3],
    ["\u9F99\u606F", 25, 55, 120],
    ["\u6269\u57DF", 20, 40, 100]
  ],
  [
    ["\u4F59\u70EC", 25, 45, 100],
    ["\u5BFC\u7535", 1, 2, 5],
    ["\u788E\u51B0", 20, 40, 100]
  ],
  [
    ["\u75BE\u548F", 12, 22, 55],
    ["\u8F7B\u7075", 10, 20, 50]
  ],
  [
    ["\u5F3A\u97E7", 20, 40, 100],
    ["\u5B88\u62A4", 20, 45, 100],
    ["\u8FC5\u6377", 8, 16, 45]
  ]
];
function mods(p) {
  const out = {};
  for (const item of Object.values(p.wear))
    for (const [key, v] of Object.entries(item.mods)) out[key] = (out[key] ?? 0) + v;
  for (const pool of pools)
    for (const [key, , , cap] of pool) if (out[key]) out[key] = Math.min(cap, out[key]);
  return out;
}
function gear(s, rand, source = "\u666E\u901A", staff = false, used = [], affordable = false) {
  const q = rand() * (affordable ? 0.95 : 1);
  const tier = source === "\u9996\u9886" ? q < 0.25 ? 3 : 2 : Math.max(source === "\u7CBE\u82F1" ? 1 : 0, q < 0.4 ? 0 : q < 0.75 ? 1 : q < 0.95 ? 2 : 3);
  const slot = staff ? "\u6756" : ["\u6756", "\u888D", "\u6212"][Math.floor(rand() * 3)];
  const values = {};
  for (let i = 0; i <= tier; i++) {
    const n = rand(), pool = pools[n < 0.35 ? 0 : n < 0.65 ? 1 : n < 0.85 ? 2 : 3];
    const valid2 = ([k2]) => !(k2 in values) && (i > 0 || !used.includes(k2));
    let list = pool.filter(valid2);
    if (!list.length) list = pools.flat().filter(valid2);
    const [k, min, max] = list[Math.floor(rand() * list.length)];
    if (!i) used.push(k);
    values[k] = min + Math.floor(rand() * (max - min + 1));
  }
  return {
    id: ++s.serial,
    name: Object.keys(values)[0] + "\u6CD5" + slot,
    slot,
    tier,
    value: [40, 70, 100, 150][tier],
    mods: values
  };
}
function stock(s, n, rand) {
  s.stock = Array.from({ length: n + 3 }, (_, i) => gear(s, rand, "\u666E\u901A", false, [], i < n));
  const values = { \u96F7\u751F\u76FE\u706B: 180, \u5CA9\u76FE\u51B0\u751F: 160, \u5CA9\u51B0\u751F: 220, \u76FE\u5CA9\u5CA9\u76FE: 200 };
  for (const [code, a] of Object.entries(scrolls))
    s.stock.push({ id: ++s.serial, slot: "\u5377", name: a.name, code, tier: 2, value: values[code], mods: {} });
}
function magic(p, code, now) {
  const scroll = scrolls[code] && p.bag.some((i) => i.code === code) && !(p.cd[code] > now);
  const m = mods(p);
  const a = { ...scroll ? scrolls[code] : base(code), mods: scroll ? {} : m };
  a.cast = Math.max(60, a.cast * (1 - (m.\u75BE\u548F ?? 0) / 100));
  a.rest = Math.max(80, a.rest * (1 - (m.\u8F7B\u7075 ?? 0) / 100));
  if (a.form === "\u55B7\u5C04") a.range *= 1 + (m.\u9F99\u606F ?? 0) / 100;
  if (!scroll && ["\u573A", "\u51B2\u51FB"].includes(a.form)) a.r *= 1 + (m.\u6269\u57DF ?? 0) / 100;
  if (a.form === "\u76FE") a.r *= 1 + (m.\u5B88\u62A4 ?? 0) / 100;
  return { a, scroll };
}
var price = (_s, i) => i.value;
function transact(s, p, { op, id }) {
  const bag = p.bag, full = bag.length >= 9, shop = shopping(s, p);
  const drop = (item2) => s.drops.push({ ...point(p), item: item2, owner: p.id, unlock: s.clock + 1800 });
  const take = (item2) => full ? drop(item2) : bag.push(item2);
  if (op === "\u8D2D\u4E70" && shop && !full) {
    const i2 = s.stock.findIndex((x) => x.id === id), item2 = s.stock[i2];
    if (item2 && s.training) {
      bag.push({ ...item2, id: ++s.serial });
    } else if (item2 && p.gold >= price(s, item2)) {
      p.gold -= price(s, item2);
      bag.push(...s.stock.splice(i2, 1));
    }
  }
  if (op === "\u62FE\u53D6" && !full) {
    const i2 = s.drops.findIndex(
      (d) => d.item.id === id && dist(d, p) <= 115 && (!d.owner || d.owner === p.id || d.unlock <= s.clock)
    );
    if (i2 >= 0) bag.push(s.drops.splice(i2, 1)[0].item);
  }
  const safe = !s.rooms[p.room]?.active;
  if (op === "\u5378\u4E0B" && safe) {
    for (const x of Object.values(p.wear))
      if (x.id === id) {
        delete p.wear[x.slot];
        take(x);
      }
  }
  const i = bag.findIndex((x) => x.id === id), item = bag[i];
  if (item) {
    if (op === "\u7A7F\u6234" && safe && "\u6756\u888D\u6212".includes(item.slot)) {
      const old = p.wear[item.slot];
      bag.splice(i, 1, ...old ? [old] : []);
      p.wear[item.slot] = item;
    }
    if (op === "\u51FA\u552E" && shop) {
      if (!s.training) p.gold += Math.floor(item.value * 0.35);
      bag.splice(i, 1);
    }
    if (op === "\u4E22\u5F03") drop(bag.splice(i, 1)[0]);
  }
  const max = 100 + (mods(p).\u5F3A\u97E7 ?? 0);
  if (p.max !== max) {
    p.hp = p.hp * max / p.max;
    p.max = max;
  }
}

// game/expedition.ts
var stats = {
  \u8FFD\u51FB\u8005: [78, 94, 25, 1],
  \u5C04\u624B: [59, 66, 23, 2],
  \u5B88\u536B: [120, 58, 31, 3],
  \u94BB\u5730\u517D: [105, 120, 24, 3],
  \u9AD8\u53F0\u672F\u58EB: [85, 0, 23, 4],
  \u971C\u86FE: [54, 86, 22, 2],
  \u7194\u7532\u87F9: [126, 70, 29, 3],
  \u6F6E\u7075: [76, 62, 24, 2],
  \u9996\u9886: [1600, 68, 58, 0]
};
function roster(r, roll) {
  let budget = 8 + 3 * (r.count - 1) - (r.elite ? 3 : 0);
  const names = [];
  if (r.feature.kind === "\u9AD8\u53F0") {
    names.push("\u9AD8\u53F0\u672F\u58EB");
    budget -= 4;
  }
  while (budget > 0) {
    const choices = ["\u8FFD\u51FB\u8005", "\u5C04\u624B", "\u5B88\u536B", "\u94BB\u5730\u517D", "\u971C\u86FE", "\u7194\u7532\u87F9", "\u6F6E\u7075"].filter((k) => stats[k][3] <= budget);
    const name = choices[Math.floor(roll() * choices.length)];
    names.push(name);
    budget -= stats[name][3];
  }
  return names;
}
function spawn(s, r, kind, elite = false) {
  const [hp, , radius] = stats[kind];
  const max = Math.round(hp * (kind === "\u9996\u9886" ? 1 + 0.6 * (r.count - 1) : elite ? 1.6 : 1));
  for (let k = 0; k < 96; k++) {
    const pos = kind === "\u9AD8\u53F0\u672F\u58EB" ? point(r.feature) : kind === "\u9996\u9886" ? point(r) : along(r, k * 2.4 + r.count + s.units.length + r.w, Math.min(r.w, r.h) * (0.19 + 0.05 * (k % 5)));
    if (kind !== "\u9AD8\u53F0\u672F\u58EB" && (!open(s, pos, radius, s.current, true) || living(s).some((p) => dist(p, pos) < (k < 48 ? 260 : 80)) || s.units.some((u) => dist(u, pos) < radius + u.r)))
      continue;
    s.units.push({
      ...body("e" + ++s.serial, kind, pos, s.current, max, radius),
      elite,
      until: s.clock + 320,
      transition: s.clock + 1500
    });
    return;
  }
}
function decide(s, u, dt) {
  const now = s.clock;
  if (u.job || u.expires || u.flags.\u51BB > now) return;
  const p = living(s).sort((a, b) => dist(u, a) - dist(u, b))[0];
  if (!p) return;
  const d = dist(p, u), speed = stats[u.kind][1] * (u.flags.\u51B0 > now ? 0.55 : 1);
  const walk = (distance) => move(s, u, along(u, u.angle, distance), speed * dt);
  const cast = (a, target = point(p)) => {
    u.job = { code: "", a, target, at: now + a.cast };
  };
  if (u.dash) {
    const start = point(u);
    move(s, u, u.dash, 630 * dt, true);
    for (const hero of living(s))
      if (dist(hero, u) < u.r + hero.r && !(hero.flags.\u649E > now)) {
        hero.flags.\u649E = now + 1100;
        s.fx.push({
          id: ++s.serial,
          owner: u.id,
          enemy: true,
          ...point(hero),
          only: hero.id,
          a: art("\u51B2\u950B", "\u51B2\u51FB", 0, 0, 0, 18, 100, { \u5CA9: 22 }),
          angle: u.angle,
          born: now,
          travel: 0,
          hits: {},
          lines: []
        });
        break;
      }
    if (dist(u, u.dash) < 5 || dist(start, u) < 1) {
      delete u.dash;
      u.until = now + 2e3;
    }
    return;
  }
  u.angle = dir(u, p);
  if (u.kind === "\u94BB\u5730\u517D") {
    if (u.underground) {
      if (now >= u.transition) {
        u.underground = false;
        u.transition = now + 3300;
        cast(art("\u6251\u51FB", "\u51B2\u51FB", 800, 600, 0, 86, 180, { \u5CA9: 16 }), point(u));
      } else if (d > 8) walk(100);
      return;
    }
    if (now >= u.transition) {
      u.underground = true;
      u.transition = now + 2400;
    }
    return;
  }
  if (u.kind === "\u5B88\u536B" && now >= u.transition) {
    u.flags.\u4E3E\u76FE = now + 2e3;
    u.guardHits = 0;
    u.transition = now + 4300;
  }
  if (u.kind === "\u9996\u9886") {
    if (now < u.until) return;
    const phase = (u.cycle ?? 0) % 3;
    if (!phase && d > 153 && d < 300) {
      walk(100);
      return;
    }
    if (!phase && d <= 153) cast(art("\u91CD\u9524", "\u722A", 800, 1500, 150, 125, 180, { \u5CA9: 18 }, {}, 100));
    else if (phase === 2) cast(art("\u9057\u8FF9\u70C8\u7130", "\u51B2\u51FB", 1200, 1500, 1500, 95, 180, { \u706B: 20 }, { \u706B: 55 }));
    else cast(art("\u51B2\u950B", "\u7A81\u8FDB", 1100, 1500, 620, 58), along(u, u.angle, Math.min(620, d + 120)));
    u.cycle = (phase === 0 && d > 153 ? 2 : phase + 1) % 3;
    return;
  }
  if (u.kind === "\u9AD8\u53F0\u672F\u58EB") {
    if (now >= u.until) cast(art("\u661F\u706B", "\u51B2\u51FB", 1200, 2800, 1800, 90, 180, { \u706B: 18 }));
    return;
  }
  if (u.kind === "\u971C\u86FE") {
    if (d > 380) walk(100);
    else if (now >= u.until) {
      cast(art("\u971C\u9488", "\u98DE\u5F39", 550, 1350, 480, 11, 1800, { \u51B0: 8 }, { \u51B0: 42 }, 0, 330));
      u.cycle = 1 - (u.cycle ?? 0);
    } else {
      const turn = (u.cycle ? 1 : -1) * (d < 180 ? 2.3 : 1.3);
      move(s, u, along(u, u.angle + turn, 100), speed * dt);
    }
    return;
  }
  if (u.kind === "\u7194\u7532\u87F9") {
    if (d > 145) walk(100);
    else if (now >= u.until)
      cast(art("\u7194\u58F3\u7206\u88C2", "\u51B2\u51FB", 980, 1750, 0, 159, 220, { \u706B: 15 }, { \u706B: 42 }, 120), point(u));
    return;
  }
  if (u.kind === "\u6F6E\u7075") {
    if (d > 455) walk(100);
    else if (now >= u.until)
      cast(art("\u9006\u6F6E", "\u51B2\u51FB", 1050, 1950, 460, 114, 240, { \u6C34: 7 }, { \u6C34: 100 }, -155));
    else if (d < 210) walk(-100);
    return;
  }
  if (u.kind === "\u5C04\u624B") {
    if (d <= 390 && now >= u.until)
      cast(art("\u96F7\u7EB9\u5F39", "\u98DE\u5F39", 675, 990, 410, 13, 2400, { \u96F7: 9 }, { \u96F7: 45 }, 0, 260));
    else if (Math.abs(d - 245) > 8) walk(Math.sign(d - 245) * 100);
    return;
  }
  const guard = u.kind === "\u5B88\u536B";
  if (d > (guard ? 120 : 74)) walk(100);
  else if (now >= u.until)
    cast(
      guard ? art("\u5B88\u536B\u9707\u6CE2", "\u722A", 805, 1170, 115, 86.4, 180, { \u5CA9: 15 }, {}, 90) : art("\u5CA9\u722A", "\u722A", 470, 805, 68, 86, 160, { \u5CA9: 10 }, {}, 45)
    );
}
function nextRoom(s) {
  const i = ++s.current, r = s.rooms[i];
  s.fx = s.fx.filter((f) => !f.enemy && channel(f.a));
  s.units = [];
  s.drops = [];
  s.stock = [];
  Object.values(s.party).forEach((p, j) => {
    if (p.online) p.room = i;
    else enter(s, p, j);
  });
  r.active = true;
  r.participants = living(s).map((p) => p.id);
  r.count = r.participants.length;
  if (r.label === "\u9996\u9886") {
    spawn(s, r, "\u9996\u9886");
    return;
  }
  const roll = randomStream(s, i, 73), names = roster(r, roll);
  if (names.length >= 3 && roll() < 0.5) {
    r.reserves = names.splice(Math.ceil(names.length * 2 / 3));
    r.next = s.clock + 6e3;
  }
  names.forEach((kind, j) => spawn(s, r, kind, r.elite && !j));
}
function encounter(s) {
  const r = s.rooms[s.current], now = s.clock;
  if (!living(s).length) {
    s.mode = "lost";
    return;
  }
  if (!r.lock && Object.values(s.party).every((p) => !p.online || inside(p, r, p.r))) r.lock = true;
  if (r.done) {
    const group = gathering(s);
    if (r.openedAt === void 0 && group.ready === group.total) r.openedAt = now;
    if (r.openedAt !== void 0 && living(s).some((p) => inside(p, s.rooms[s.current + 1], p.r)))
      nextRoom(s);
    return;
  }
  const foes = s.units.filter((u) => !u.expires && u.hp);
  const boss = r.label === "\u9996\u9886";
  if (boss) {
    const chief = foes.find((u) => u.kind === "\u9996\u9886");
    if (chief) {
      if (r.phase === 1 && chief.hp <= chief.max / 2) {
        r.phase = 2;
        for (let i = 0; i < r.count; i++) spawn(s, r, "\u8FFD\u51FB\u8005");
      }
      return;
    }
  } else {
    if (r.reserves.length) {
      if (!foes.length) r.next = Math.min(r.next, now + 800);
      if (now >= r.next) {
        for (const name of r.reserves) spawn(s, r, name);
        r.reserves = [];
        r.next = 0;
      }
      return;
    }
    if (foes.length) return;
  }
  r.active = false;
  r.done = true;
  s.fx = s.fx.filter((f) => !f.enemy);
  s.units = s.units.filter((u) => u.expires);
  const roll = randomStream(s, s.current, 101), used = [];
  const count = boss || r.elite || s.current === 1 ? r.count : Math.ceil(r.count / 2);
  for (let i = 0; i < count; i++) {
    const item = gear(s, roll, boss ? "\u9996\u9886" : r.elite ? "\u7CBE\u82F1" : "\u666E\u901A", s.current === 1, used);
    const pos = { x: r.x + (i - (count - 1) / 2) * 94, y: r.y };
    for (let j = 0; j < 10 && !open(s, pos, 10, s.current); j++)
      pos.x = r.x + (j % 2 ? 1 : -1) * Math.ceil((j + 1) / 2) * 68;
    s.drops.push({ ...pos, item, owner: "", unlock: 0 });
  }
  for (const id of r.participants) s.party[id].gold += boss ? 40 : r.elite ? 35 : 25;
  if (s.current === 2) stock(s, gathering(s).total, randomStream(s, 2, 153));
  if (boss) s.mode = "win";
}
var trainingModels = ["\u8FFD\u51FB\u8005", "\u5C04\u624B", "\u5B88\u536B", "\u94BB\u5730\u517D", "\u9AD8\u53F0\u672F\u58EB", "\u971C\u86FE", "\u7194\u7532\u87F9", "\u6F6E\u7075", "\u9996\u9886"];
function prepareTraining(s) {
  s.training = { region: Math.floor(randomStream(s, 0, 533)() * regionCount), targets: Array.from({ length: 3 }, (_, i) => ({ id: "", ready: 0, model: (s.seed + i * 3) % trainingModels.length })) };
  stage(s);
  s.book = Object.keys(specials);
  stock(s, living(s).length, randomStream(s, 0, 71));
  refreshTraining(s);
}
function refreshTraining(s) {
  const room = s.rooms[0];
  s.training.targets.forEach((slot, i) => {
    if (slot.id && s.units.some((u) => u.id === slot.id)) return;
    if (slot.id) {
      slot.id = "";
      do {
        slot.model = (slot.model + 1) % trainingModels.length;
      } while (s.training.targets.some((other) => other !== slot && other.model === slot.model));
      slot.ready = s.clock + 1500;
    }
    if (slot.ready > s.clock) return;
    slot.id = "dummy-" + ++s.serial;
    const pos = { x: room.x + (i === 1 ? 90 : 205), y: room.y + (i - 1) * 145 };
    const target = body(slot.id, "\u7A3B\u8349\u4EBA", pos, 0, 200, 26);
    target.model = trainingModels[slot.model];
    target.angle = Math.PI;
    s.units.push(target);
  });
  Object.values(s.party).forEach((p, i) => {
    if (p.hp > 0 || s.clock < p.until) return;
    enter(s, p, i);
    p.hp = p.max;
    p.flags = {};
    p.meter = {};
  });
}
function advance(s, now, feedback, emit) {
  if (s.mode !== "play" || !Object.values(s.party).some((p) => p.online)) return;
  const dt = Math.max(1e-3, Math.min(0.15, (now - s.clock) / 1e3));
  s.clock = now;
  s.units = s.units.filter((p) => p.hp > 0 && (!p.expires || p.expires > now));
  if (s.training) refreshTraining(s);
  for (const u of [...living(s), ...s.units]) {
    for (const key in u.flags) if (u.flags[key] <= now) delete u.flags[key];
    const p = s.party[u.id];
    if (p?.goal && !(p.flags.\u51BB > now)) {
      const prev = point(p);
      move(s, p, p.goal, 220 * dt * (1 + Math.min(0.45, (mods(p).\u8FC5\u6377 ?? 0) / 100)) * (p.flags.\u901F ? 1.7 : 1));
      if (dist(p, p.goal) < 1 || dist(prev, p) < 0.1) delete p.goal;
    } else if (!p && u.kind !== "\u7A3B\u8349\u4EBA") decide(s, u, dt);
    const v = Math.hypot(u.vx, u.vy);
    if (v >= 4 && u.kind !== "\u9AD8\u53F0\u672F\u58EB") {
      move(s, u, { x: u.x + u.vx, y: u.y + u.vy }, dt * v);
      u.vx *= 0.18 ** dt;
      u.vy *= 0.18 ** dt;
    } else u.vx = u.vy = 0;
    activate(s, u, emit);
  }
  effects(s, dt, feedback);
  if (!s.training) encounter(s);
}

// game/worker.ts
function mage(p) {
  return {
    ...body(p.id, "\u5DEB\u5E08", { x: 0, y: 0 }, 0, 100, 24),
    name: p.name,
    online: true,
    gold: 50,
    bag: [],
    wear: {},
    cd: {},
    hand: ""
  };
}
function join({ state: s }, p) {
  if (p.role === "spectator") return;
  if (!s.host) s.host = p.id;
  const old = s.party[p.id];
  if (old) {
    const room = s.rooms[s.current];
    if (room?.lock && old.x < room.x - room.w / 2 + old.r) enter(s, old, Object.keys(s.party).indexOf(p.id));
    old.online = true;
    old.name = p.name;
    return;
  }
  const m = mage(p);
  if (s.rooms.length) enter(s, m, Object.keys(s.party).length);
  s.party[p.id] = m;
}
function loop(c) {
  c.setTimer("pulse", 50, () => {
    if (c.state.mode !== "play") return;
    advance(
      c.state,
      c.now(),
      (_, n, hit) => {
        if (n || hit.blocked) c.broadcast("hit", hit);
      },
      (pulse) => c.broadcast("pulse", pulse)
    );
    if (c.state.mode === "play") loop(c);
  });
}
function actor(c, user) {
  const p = c.state.party[user.id];
  return c.state.mode === "play" && p?.online && p.hp > 0 ? p : null;
}
function valid(v) {
  const p = v;
  return Number.isFinite(p?.x) && Number.isFinite(p?.y) && Math.abs(p.x) < 2e4 && Math.abs(p.y) < 2e4;
}
var recipe = (x) => typeof x === "string" && /^[岩火冰生雷水盾]{0,4}$/.test(x);
var worker_default = defineRoom({
  initialState: () => ({
    host: "",
    mode: "wait",
    current: 0,
    seed: 0,
    clock: 0,
    serial: 0,
    level: 0,
    party: {},
    rooms: [],
    paths: [],
    units: [],
    fx: [],
    stock: [],
    drops: [],
    book: ["\u96F7\u751F\u96F7"]
  }),
  onRestore(c) {
    if (c.state.mode === "play") loop(c);
  },
  onJoin: join,
  onReconnect: join,
  onLeave({ state: s }, user) {
    const p = s.party[user.id];
    if (!p) return;
    p.online = false;
    p.hand = "";
    delete p.goal;
    if (p.job || s.fx.some((f) => f.owner === p.id && channel(f.a))) stop(s, p);
    if (s.host === p.id) s.host = Object.values(s.party).find((x) => x.online)?.id ?? "";
  },
  actions: {
    leaveTraining(c, { player }) {
      const s = c.state;
      if (!s.training || s.mode !== "play" || s.host !== player.id || !s.party[player.id]?.online) return;
      c.clearTimer("pulse");
      delete s.training;
      delete s.weather;
      s.mode = "wait";
      s.rooms = [];
      s.units = [];
      s.fx = [];
      s.stock = [];
      s.drops = [];
      s.book = ["\u96F7\u751F\u96F7"];
    },
    start(c, { player, payload }) {
      if (payload != null && payload !== "training") return;
      const s = c.state;
      if (s.host !== player.id || s.mode === "play" || !s.party[player.id]?.online) return;
      for (const p of Object.values(s.party))
        s.party[p.id] = { ...mage({ ...p, role: "player" }), online: p.online };
      s.mode = "play";
      s.seed = Math.floor(c.random() * 2147483647);
      s.level = 0;
      s.clock = c.now();
      s.book = ["\u96F7\u751F\u96F7"];
      delete s.weather;
      delete s.triggers;
      if (payload === "training") prepareTraining(s);
      else stage(s);
      loop(c);
    },
    halt(c, { player }) {
      const p = actor(c, player);
      if (p) delete p.goal;
    },
    walk(c, { player, payload: v }) {
      const p = actor(c, player);
      if (!p || !valid(v)) return;
      if (p.job && channel(p.job.a) || c.state.fx.some((f) => f.owner === p.id && channel(f.a))) return;
      p.goal = point(v);
      p.angle = dir(p, v);
    },
    hand(c, { player, payload: v }) {
      const p = actor(c, player);
      if (p && recipe(v)) {
        p.hand = v;
      }
    },
    cast(c, { player, payload: v }) {
      const p = actor(c, player), code = v?.code;
      if (!p || !valid(v) || !recipe(code) || !code) return;
      p.hand = "";
      if (p.job || p.until > c.now()) return;
      const { a, scroll } = magic(p, code, c.now());
      if (!a.hit.\u751F && Object.keys(a.hit).length || ["\u5747\u8861", "\u51CF\u534A", "\u6E6E\u706D"].includes(a.form))
        delete p.flags.\u5E87;
      if (scroll) p.cd[code] = c.now() + 2e4;
      delete p.goal;
      p.angle = dir(p, v);
      p.job = { code, a, target: point(v), at: c.now() + a.cast };
    },
    aim(c, { player, payload: v }) {
      const p = actor(c, player);
      if (!p || !valid(v)) return;
      if (p.job && channel(p.job.a)) {
        p.job.target = point(v);
        p.angle = dir(p, v);
      } else if (c.state.fx.some((f) => f.owner === p.id && channel(f.a))) p.angle = dir(p, v);
    },
    release(c, { player }) {
      const p = actor(c, player);
      if (p && (p.job && channel(p.job.a) || c.state.fx.some((f) => f.owner === p.id && channel(f.a))))
        stop(c.state, p);
    },
    item(c, { player, payload: v }) {
      const p = actor(c, player), a = v;
      if (p && Number.isInteger(a?.id) && typeof a.op === "string") transact(c.state, p, a);
    }
  }
});
export default worker_default;
