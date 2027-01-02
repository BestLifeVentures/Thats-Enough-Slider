// Draft Hoops — the screens. One league on this device: you and eleven franchises the computer runs.
// Every rule lives in ./engine; this file only shows it and passes choices in.
import { floorX } from './engine/game.mjs';
import { ATTRS as PLACES6, RULES, CAP, SYSTEMS, overall, price, totals, pickFive, playGame, winChance, impact, multiplier, coachMult, confOf, CONF_WORDS, useSport, lineupNow as N5, squadNow as N8, plansNow, planFor } from './engine/game.mjs';
import './engine/football.mjs';
import './engine/soccer.mjs';
import { throwerOf } from './engine/diamond.mjs';
import './engine/volleyball.mjs';
import { playStretch, playRound, STRETCHES, standings, settingOf, playMatch, coached, schedule } from './engine/season.mjs';
import { KINDS, TEAM_COLORS, plusOf, art, colorOf, faceOf, kindOf, faceUrl, COACH_KINDS, coachFace, coachUrl, MAP, COURT, fillQr, FIELDS, GROUND, sportIcon } from './looks.js';
import { SPORTS, SPORT_ORDER, leagueSport } from './engine/sports.mjs';
import { peopleOf, classOf, firstNames, SETTINGS } from './engine/league.mjs';
import { LENS, textThrough } from './lens.js';
import { foundLeague, onClock, take, autoPick, cannotTake, spent, needs, priceOf, spendShift, endSeason, release, look, looksLeft, knows, rangeOf, abilities, planSees, workSlots, LONGEVITY, trade, cannotTrade, accepts, assetsOf, lopsided, cannotPlay, fillRosters, setManager, TRADE_DEADLINE, growAfterStretch, stageOf, rateOf, dealOff, resignTag, blockOf, dedupeNames, pickOwner, pickId, planShift, autoShift, developRegion, CROWDS, coachClinic, coachFix, shiftCoach, autoCoachShift, COACH_SHIFT, growAfterGame, regionTracks, upgradesLeft, trainBoost } from './engine/league.mjs';

const KEY = 'draft-hoops-league-v1', PICK_SECONDS = 30;
// Several leagues on one device (Miles 2026-12-30: "I should be able to be in multiple leagues"): each league has its own slot,
// an index lists them, and CUR says which one is open. KEY still gets a copy of the open one, for the TV screen.
const IDX = 'draft-hoops-index', CUR = 'draft-hoops-current', slot = (id) => 'draft-hoops-L-' + id;
const readJ = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
let SOLO = readJ(IDX) || [];
(() => { const old = readJ(KEY); if (!old || SOLO.length || localStorage.getItem('draft-hoops-moved')) return;   // the one league from before
  old.lid = 'L' + Date.now().toString(36); old.name ||= 'My first league';
  try { localStorage.setItem(slot(old.lid), JSON.stringify(old)); SOLO = [{ lid: old.lid, name: old.name, season: old.season, team: old.teams?.find((t) => t.you)?.name }]; localStorage.setItem(IDX, JSON.stringify(SOLO)); localStorage.setItem(CUR, old.lid); localStorage.setItem('draft-hoops-moved', '1'); } catch {} })();
// ---- One league, many sports. What is saved is the league as it has always been: its first sport, whole. A sport added later
// is kept inside it, under `more`, as a whole league state of its own (its own draft, squads, cap and contracts). ROOT is what is
// saved; L is the sport on screen: ROOT itself, or one of ROOT.more. Who runs which franchise belongs to the league, so it is
// laid over a sport each time it comes on screen. Which sport a device is looking at is that device's own business.
let ROOT = null, AT = null;
const rootSport = (R = ROOT) => R?.sport || 'hoops', sportsIn = (R = ROOT) => (R ? [rootSport(R), ...Object.keys(R.more || {})] : []);
const atKey = (R) => 'draft-hoops-at:' + (R.shared ? (typeof SH !== 'undefined' && SH?.code) || R.lid : R.lid);
function enter(R, id) { const S = R.more[id]; Object.assign(S, { name: R.name, shared: R.shared, host: R.host, lid: R.lid, sub: true }); if (id === 'hoops') delete S.sport; else S.sport = id;   // sub: this is one sport of a league, never a league to save by itself
  for (const t of S.teams) { const r = R.teams.find((x) => x.id === t.id); if (!r) continue; for (const k of ['you', 'human', 'owner', 'name', 'color', 'character', 'manager']) { if (r[k] === undefined) delete t[k]; else t[k] = r[k]; } } return S; }
// Called whenever a league is opened, loaded or replaced: L holds what was saved, and becomes the sport this device was on.
function rooted() { ROOT = L; AT = null; if (!L) return null; let at = null, seen = [], fresh = null; const all = Object.keys(L.more || {}), sk = atKey(L).replace('-at:', '-seen:');
  try { at = localStorage.getItem(atKey(L)); seen = JSON.parse(localStorage.getItem(sk) || '[]'); } catch {}
  fresh = all.filter((id) => !seen.includes(id) && L.more[id].phase === 'draft').pop() || null;   // added since this device last looked (Miles 2027-01-01: "others still see first sport")
  if (fresh) at = fresh; try { if (all.length) localStorage.setItem(sk, JSON.stringify(all)); if (fresh) localStorage.setItem(atKey(L), fresh); } catch {}
  if (at && L.more?.[at]) { AT = at; L = enter(ROOT, at); } return fresh && fresh !== at ? null : fresh; }
const openSolo = (lid = localStorage.getItem(CUR)) => { const x = lid ? readJ(slot(lid)) : null; if (x) { x.lid = lid; try { localStorage.setItem(CUR, lid); } catch {} } return x; };
// League settings, chosen before the draft. Leagues begun before settings existed keep 120 cap and their old clock.
const capNow = () => L?.set?.cap ?? CAP, secs = () => (apart() ? 0 : L?.set?.seconds ?? (L?.shared ? 75 : PICK_SECONDS)), noLimit = () => secs() === 0;
// ---- The sport a league plays changes its words, not its screens (Miles 2026-12-31: "UI should look the same though?").
// Every screen is written once, for hoops. A league of another sport looks through a lens: the numbers on a card keep their
// place and color and take that sport's word; a count of who plays follows the sport; and hoops words left in a sentence
// are swapped as the page is written. What a sport needs that words cannot do (its field, its result line) it supplies.
const HOOPS_W = { scoring: 'Scoring', playmaking: 'Playmaking', defense: 'Defense', rebounding: 'Rebounding', athleticism: 'Athleticism', iq: 'IQ' };
const lens = () => (L?.sport && LENS[L.sport]) || null;
const W = new Proxy(HOOPS_W, { get: (t, k) => lens()?.words[k] ?? t[k] });
// The numbers a card shows: hoops' six, or the five places this sport has a number in. It behaves as a list.
const ATTRS = new Proxy(PLACES6, { get: (t, k) => { const list = lens()?.places || t, v = list[k]; return typeof v === 'function' ? v.bind(list) : v; } });
// Hoops words left in a sentence, swapped as the page is written. Only the words between tags are touched, never a tag.
const sportText = (html) => textThrough(lens(), html);
const $ = (s) => document.querySelector(s), esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let L = localStorage.getItem('draft-hoops-shared') ? null : openSolo(); rooted();
const ui = { who: 'solo', sport: 'hoops', set: { order: 'snake', seconds: 30, cap: 120, series: 1, auto: false }, teamView: 'Athletes', tab: 'League', kind: 'athlete', sort: 'scoring', sheet: null, stop: 0, gameView: 'Impact', clock: PICK_SECONDS, five: null, keep: {}, shown: 0 };
// ---------- playing with other people: the league lives in the BLV database, reached through the game's own server ----------
const SHARED_KEY = 'draft-hoops-shared';
let blv = null; try { blv = JSON.parse(localStorage.getItem('world-blv') || 'null'); } catch {}
let SH = null; try { SH = JSON.parse(localStorage.getItem(SHARED_KEY) || 'null'); } catch {}
let members = [], pushing = false, again = false, toast = '';
// This page's build. The server will not save a league from an older one: it answers 426 and says to close and reopen, so
// nobody plays a round on yesterday's game in a tab left open. The page does not reload by itself (Miles 2026-12-30).
const BUILD = 2027010201;
const api = async (op, body = {}) => { const r = await fetch('/api/hoops/' + op, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-BLV-Id': blv?.id || '', 'X-Hoops-Build': String(BUILD) }, body: JSON.stringify(body) }); const d = await r.json().catch(() => ({})); if (r.status === 426) throw new Error(d.error || 'The game has been updated. Close this page and open it again.'); if (!r.ok) throw new Error(d.error || 'That did not work.'); return d; };
const say = (t) => { toast = t; render(); setTimeout(() => { if (toast === t) { toast = ''; render(); } }, 3500); };
const signIn = () => { location.href = 'https://bestlifeventures.com/play/sign-in/?return=' + encodeURIComponent(location.origin + '/hoops/' + (ui.joinCode ? '?league=' + ui.joinCode : '')); };
// In a Bubble room the game sits in a frame: once there is a league, say its link up so everyone's frame opens the same one.
const inRoom = (() => { try { return window.self !== window.top; } catch { return true; } })();
let toldRoom = '';
function tellRoom() { if (!inRoom || !SH?.code) return; const link = location.origin + '/hoops/?league=' + SH.code; if (link === toldRoom) return; toldRoom = link; try { window.parent.postMessage({ type: 'blv-game', game: 'hoops', link }, 'https://bubble.bestlifeventures.com'); } catch {} }
function adopt(d) { const was = AT; L = d.state; for (const t of L.teams) t.you = t.id === SH.team; const fresh = rooted();
  if (fresh && fresh !== was) { useSport(L.sport); if (!typing()) Object.assign(ui, { tab: 'Draft', sheet: null, sel: null, line: null, five: null, strat: null, vs: false, waitView: 'Order' }); toast = `${SPORTS[fresh].name} was added to this league. Its draft is here.`; setTimeout(() => { toast = ''; render(); }, 6000); } SH.version = d.version; if (d.members) members = d.members; localStorage.setItem(SHARED_KEY, JSON.stringify(SH)); tellRoom(); }
const strip = (S) => ({ ...S, teams: S.teams.map((t) => ({ ...t, you: undefined })) });
const outgoing = () => { const R = ROOT || L; if (!ROOT && L.sub) throw new Error('Open the league again, then try.'); return { ...strip(R), ...(R.more ? { more: Object.fromEntries(Object.entries(R.more).map(([k, S]) => [k, strip(S)])) } : {}) }; };
// Settings that belong to one manager alone and touch nobody else: their focus, and which house rule goes away with them. When
// someone else saved first, these are laid back over the newer league and saved again, instead of being thrown away.
const OWN = ['focus', 'away', 'home', 'lineup', 'plan', 'queue'];
let soft = false, softTries = 0, redraw = false, hush = false;   // hush: a save this phone made by itself never says 'Someone moved first'
const typing = () => ['SELECT', 'INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName);
const show = () => { if (typing()) redraw = true; else { redraw = false; render(); } };   // never redraw under an open list or a box being typed in
document.addEventListener('focusout', () => setTimeout(() => { if (redraw && !typing()) { redraw = false; render(); } }, 80));
async function push() {
  if (pushing) { again = true; return; } pushing = true; const wasSoft = soft, wasHush = hush; soft = false; hush = false;
  try { const d = await api('save', { code: SH.code, state: outgoing(), version: SH.version });
    if (d.stale) { const keep = wasSoft && softTries < 4 && me() ? Object.fromEntries(OWN.filter((k) => me()[k] !== undefined).map((k) => [k, JSON.parse(JSON.stringify(me()[k]))])) : null;
      const okWas = keep && L.ok?.at === okKey() ? [L.ok.at, !!L.ok.ids?.[me().id]] : null, vf = keep && L.vsFives?.[me().id];
      const nf = keep && L.nextFive?.[me().id], pf = keep && L.po?.fives?.[me().id], pc = keep && L.po?.choice?.[me().id], pr = L.po?.round; adopt(d);
      if (keep && me() && L.po && L.po.round === pr && !L.po.champion) { let again2 = false; if (pc && L.po.left && !L.po.choice?.[me().id]) { (L.po.choice ||= {})[me().id] = pc; again2 = true; } if (pf && !L.po.fives?.[me().id]) { (L.po.fives ||= {})[me().id] = pf; again2 = true; } if (again2) stepPlayoffs(); }   // my playoff pick and five, laid back over the newer league
      if (keep && me()) { Object.assign(me(), keep); if (nf) (L.nextFive ||= {})[me().id] = nf; if (vf) (L.vsFives ||= {})[me().id] = vf; if (okWas && okWas[0] === okKey()) { if (L.ok?.at !== okWas[0]) L.ok = { at: okWas[0], ids: {} }; if (okWas[1]) L.ok.ids[me().id] = 1; else delete L.ok.ids[me().id]; setTimeout(apartStep, 400); } softTries++; soft = true; again = true; show(); } else { again = false; softTries = 0; if (!wasHush) say('Someone moved first. Look again, then try.'); } }
    else { softTries = 0; SH.version = d.version; localStorage.setItem(SHARED_KEY, JSON.stringify(SH)); }
  } catch (e) { say(e.message); }
  pushing = false; if (again) { again = false; push(); }
}
// The host taps Sim, and every manager's own phone opens their own game on the court (Miles 2026-12-30: "each person should see
// their own from their phone"). One round at a time only: a skipped season opens nothing. Never over something already open.
function ownGame(had) {
  if (had < 0 || !L?.games || L.phase !== 'season') return; const fresh = L.games.length - had;
  if (apart()) { if (fresh > 0) { toast = 'Your games were played. They are on League.'; setTimeout(() => { toast = ''; }, 6000); if (!ui.sheet && !typing()) { ui.tab = 'League'; ui.lgView = 'Now'; } } return; } if (fresh <= 0 || fresh > L.teams.length / 2) return;
  const m = me(), g = m && L.games.slice(-fresh).find((x) => x.home === m.id || x.away === m.id); if (!g) return;
  if (ui.sheet || typing()) { toast = 'Your game was played. It is on League, under your results.'; setTimeout(() => { toast = ''; }, 5000); return; }
  ui.tab = 'League'; ui.lgView = 'Now'; ui.sheet = ['game', L.games.indexOf(g)]; ui.gameView = 'Watch';
}
async function pull(quiet) { if (!SH || pushing) return; try { const d = await api('get', { code: SH.code }); if (d.version !== SH.version || !L) { const had = L?.games ? L.games.length : -1, hadPo = L?.phase === 'playoffs' && me() ? poGames().length : L ? 0 : -1; adopt(d); ownGame(had); poOpen(hadPo); show(); draftTick(); setTimeout(apartStep, 1500 + Math.random() * 2500); } else if (d.members) members = d.members; } catch (e) { if (!quiet) say(e.message); } }
const isHost = () => !L?.shared || L.host === me()?.id;
// Apart is how a shared league runs unless the host says everyone is here (Miles 2027-01-02: "its baseline is apart, and then
// they're able to say we're all here or something for it to go faster"). Apart: no timers, each manager on their own phone, and
// the league stops before each stretch until every person taps I'm set. Any phone carries the league on, not only the host's.
const apart = () => !!(L?.shared && (ROOT || L).set?.pace !== 'here'), lead = () => isHost() || apart();
const okKey = () => L.season + ':' + L.round, isSet = (t) => L.ok?.at === okKey() && !!L.ok.ids?.[t.id];
const allSet = () => L.teams.filter((t) => t.human).every(isSet), allSaved = () => L.teams.filter((t) => t.human).every((t) => L.summer?.[t.id]);
// Who the league is waiting on, and for what (Miles 2027-01-02: "we should make a waiting on or something").
function waitingOn() {
  if (!L?.shared || !me()) return []; const hs = L.teams.filter((t) => t.human), W = (t, what, k = '') => ({ t, what, k: what + '@' + L.season + ':' + L.phase + ':' + L.round + ':' + k });
  if (L.phase === 'draft') { if (L.draft.started === false) return team(L.host) ? [W(team(L.host), 'start the draft')] : []; const t = onClock(L); return t && t.human && !t.auto ? [W(t, 'draft pick', L.teams.reduce((n, x) => n + x.athletes.length, 0))] : []; }
  if (L.phase === 'season') return apart() ? hs.filter((t) => !isSet(t)).map((t) => W(t, L.round >= 22 ? 'get set for the playoffs' : 'lineup')) : [];
  if (L.phase === 'playoffs') { const po = L.po; if (!po || po.champion) return [];
    const left = po.left || [...po.alive].sort((a, b) => po.place[a] - po.place[b]);
    if (left.length > 1) { const pk = team(left[0]), c = po.left ? po.choice?.[pk.id] : null; return pk.human && (!c || !left.includes(c) || c === pk.id) ? [W(pk, 'pick who to play', po.round)] : []; }
    const pr = po.left ? po.pairs[po.results.length] : null; return pr ? pr.map(team).filter((t) => t.human && !po.fives?.[t.id]).map((t) => W(t, 'playoff five', po.round)) : []; }
  if (L.phase === 'summer') return hs.filter((t) => !L.summer?.[t.id]).map((t) => W(t, 'off-season choices'));
  return [];
}
function stampWait() { if (!L?.shared || !me()) return; const old = L.wait || {}, nx = {}; for (const { t, k } of waitingOn()) nx[t.id] = old[t.id]?.k === k ? old[t.id] : { k, t: Date.now() }; L.wait = nx; }
// Lined-up picks (Miles 2027-01-02): while waiting in a draft a manager puts cards in order; on their turn the first one still
// there and allowed is taken at once, by whichever phone is open. qNext = that card, or null.
const qNext = (x) => (!x.human || x.auto ? null : (x.queue || []).map((id) => L.board.find((c) => c.id === id)).find((c) => c && !cannotTake(L, x, c)) || null);
const qTake = (x, c) => { take(L, x.id, c.id, c.kind === 'athlete' && c.age < 25 ? 3 : 2); x.queue = (x.queue || []).filter((id) => id !== c.id); };
function queueCard() {
  if (!L.shared || L.phase !== 'draft') return ''; const m = me(), q = (m.queue || []).map((id) => L.board.find((c) => c.id === id)).filter(Boolean); if (!q.length) return '';
  return `<div class="card"><div class="eye"><span>Lined up · ${q.length}</span><span>tap to remove</span></div><div class="chips">${q.map((c, i) => `<button class="chip" data-act="q" data-v="${c.id}">${i + 1}. ${esc(c.name)}</button>`).join('')}</div><div class="dim sm-t" style="margin-top:8px">On your turn the first one still there is taken for you. Anyone already taken drops off.</div></div>`;
}
const WAIT_DAYS = 3, waitedLong = (t) => !!L.wait?.[t.id] && Date.now() - L.wait[t.id].t >= WAIT_DAYS * 864e5;
// Apart: every person is set, so the rest of this stretch plays (or the playoffs start). Each game uses the five a manager chose
// for it, else their lineup. True when it ran; the caller saves.
function apartRun() {
  if (!L || !apart() || L.phase !== 'season' || !allSet()) return false;
  if (L.round >= 22) acts.playoffs();
  else { L.growth = null; const [, b] = stretchSpan(); while (L.round < b) { acts.pre(); const r = L.round, fives = L.set?.versus ? Object.fromEntries(Object.entries(L.vsFives || {}).filter(([, x]) => x?.[r]).map(([id, x]) => [id, x[r]])) : {}; playRound(L, { fives }); growAfterGame(L, foci(), { keep: true }); } L.vsFives = {}; L.nextFive = {}; }
  L.ok = null; ui.stop = 0; ui.vs = false; ui.vsR = null; return true;
}
function apartStep() { if (!L || !apart() || L.phase !== 'season' || !allSet()) return; if (pushing) return void setTimeout(apartStep, 400); try { if (apartRun()) { hush = true; save(); render(); } } catch (e) { say(e.message); } }
// What this phone has already shown of the season: after a stretch plays, a manager sees their own games before the standings.
const sawKey = () => 'draft-hoops-saw:' + (SH?.code || '') + ':' + (L.sport || 'hoops');
function unseen() { if (L?.shared && SH && !apart() && L.phase === 'season') localStorage.setItem(sawKey(), L.season + ':' + L.round);   // games the host ran for the room are already seen
  if (!apart() || L.phase !== 'season' || !SH) return 0; const [s, r] = (localStorage.getItem(sawKey()) || '').split(':').map(Number); if (!s) { localStorage.setItem(sawKey(), L.season + ':' + L.round); return 0; } return Math.max(0, L.round - (s === L.season ? r : 0)); }
const human = (t) => (L.shared ? !!t.human : !!t.you);
const ownerOf = (t) => (t.human ? t.owner || 'a manager' : 'the computer');
let MANAGERS = []; fetch('managers.json').then((r) => r.json()).then((d) => { MANAGERS = d; render(); }).catch(() => {});
const save = () => { if (L?.shared) { stampWait(); return void push(); } if (!L) return;
  if (!ROOT && L.sub) return;   // a sport without its league is never written over the league
  try { const R = ROOT || L; R.lid ||= 'L' + Date.now().toString(36); L.lid = R.lid; const raw = JSON.stringify(R); localStorage.setItem(slot(R.lid), raw); localStorage.setItem(CUR, R.lid);
    const row = { lid: R.lid, name: R.name || 'My league', team: R.teams.find((t) => t.you)?.name, season: R.season, sports: sportsIn(R) }, i = SOLO.findIndex((x) => x.lid === R.lid); if (i < 0) SOLO.push(row); else SOLO[i] = row; localStorage.setItem(IDX, JSON.stringify(SOLO));
    try { localStorage.setItem(KEY, raw); } catch {} } catch { toast = 'This device is out of room to save. Remove a league you no longer play.'; } };
const me = () => L.teams.find((t) => t.you), team = (id) => L.teams.find((t) => t.id === id);
const mid = (a) => { const v = { ...a }; for (const k of ATTRS) { const [lo, hi] = rangeOf(a, k); v[k] = (lo + hi) / 2; } return v; };
const one = (n) => (Math.round(n * 10) / 10).toString();

// ---------- small drawn pieces ----------
const eq = (a) => `<div class="eq">${ATTRS.map((k) => `<i style="--c:var(--${k});height:${Math.max(4, Math.min(30, (a[k] - 45) * 0.6))}px"></i>`).join('')}</div>`;
// Athlete pictures: twelve sheets of twelve animals, drawn once in a magenta jersey. The game cuts one face out and swaps
// the magenta for the franchise's color, so a trade or a new team color needs no new picture. Made in ChatGPT 2026-12-29.
const SWATCHES = ['e4572e', '2f6fde', '6b4fd8', '0f9aa8', 'd99a00', 'c2409a', '1f8a5b', 'c43d3d', '131a2b', 'f2c200', '7a4b1f', '5c6b80'];
const face = (a, size = 40) => `<img class="face" src="${faceUrl(a, size <= 48 ? 96 : 240, colorOf(L.teams.find((t) => t.athletes.some((x) => x.id === a.id))))}" width="${size}" height="${size}" alt="" loading="lazy">`;
// A nickname from what an athlete does best. How an athlete LOOKS is not decided yet (a jersey was tried and dropped 2026-12-29).
const NICK = new Proxy({ scoring: 'The Bucket', playmaking: 'The Maestro', defense: 'The Wall', rebounding: 'The Vacuum', athleticism: 'The Rocket', iq: 'The Professor' }, { get: (t, k) => lens()?.nick[k] ?? t[k] });
const nickOf = (a, kn) => (kn ? NICK[[...ATTRS].sort((p, q) => a[q] - a[p])[0]] : 'The Prospect');
const chip = (k, text, cls = 'f') => `<span class="chip ${cls}" style="--c:var(--${k})">${text}</span>`;
// A floor's change, said plainly. Outside hoops a change to Athleticism is spread over all five numbers, so it is shown as what each gets.
const ab = (k) => lens()?.abbr?.[k] || W[k].slice(0, 3);   // a number's short name: each sport's own three letters
const floorSay = (k, v) => (k === 'athleticism' && lens() ? `All numbers ×${floorX(v / 5).toFixed(2)}` : `${W[k]} ×${floorX(v).toFixed(2)}`);   // a floor is a multiplier: how much that number counts there
const floorChips = (g) => Object.entries(g.floor).map(([k, v]) => chip(k, floorSay(k, v), v > 0 ? 'f' : 'o')).join('');
const SKY = (c) => `<rect width="54" height="66" fill="${c}"/>`;
const SCENE = {
  'Pacific Northwest': SKY('#27364f') + '<ellipse cx="38" cy="14" rx="12" ry="5" fill="#8d97ab"/><path d="M8 58 16 30l8 28ZM22 58 32 22l10 36ZM38 58 45 34l7 24Z" fill="#1f8a5b"/><path d="M0 56h54v10H0Z" fill="#17624a"/>',
  'Golden Coast': SKY('#f0a64a') + '<circle cx="38" cy="22" r="10" fill="#fff3c4"/><path d="M0 44q14-8 27 0t27 0v22H0Z" fill="#2f6fde"/><path d="M0 54q14-8 27 0t27 0v12H0Z" fill="#0f9aa8"/>',
  'Desert Southwest': SKY('#e4572e') + '<circle cx="14" cy="16" r="8" fill="#ffd27a"/><path d="M0 50h54v16H0Z" fill="#b8742f"/><path d="M36 52V28m0 10h-7v-8m7 13h7v-9" stroke="#1f8a5b" stroke-width="4.5" fill="none" stroke-linecap="round"/>',
  'Rocky Mountain': SKY('#27364f') + '<path d="M0 66 20 28 32 46 46 14 54 30V66Z" fill="#55688c"/><path d="M46 14 52 26 46 23 41 26ZM20 28 25 37 20 35 16 37Z" fill="#fff"/>',
  'Great Plains': SKY('#9fd0ea') + '<circle cx="42" cy="18" r="7" fill="#fff8d6"/><path d="M0 42q27-8 54 0v24H0Z" fill="#d99a00"/><path d="M0 52q27-8 54 0v14H0Z" fill="#b97f00"/><path d="M12 40v-9M18 41v-11M24 40v-8" stroke="#8a6200" stroke-width="2" stroke-linecap="round"/>',
  'Lone Star': SKY('#3a2f5b') + '<path d="M27 8l3 8h8l-6.5 5 2.5 8-7-5-7 5 2.5-8L16 16h8Z" fill="#ffd27a"/><path d="M0 50h14v-8h18v8h22v16H0Z" fill="#c4622d"/>',
  'Gulf Coast': SKY('#7fd3d0') + '<path d="M0 48q14-6 27 0t27 0v18H0Z" fill="#0f9aa8"/><path d="M20 52q2-18-2-30" stroke="#7a4b1f" stroke-width="3.5" fill="none" stroke-linecap="round"/><path d="M18 22q-12-6-16 4M18 22q-4-12-14-8M18 22q10-10 18-2M18 22q12-2 14 8" stroke="#1f8a5b" stroke-width="3.5" fill="none" stroke-linecap="round"/>',
  'Deep South': SKY('#1d2740') + '<circle cx="42" cy="14" r="7" fill="#f6f3ec"/><path d="M22 60V34" stroke="#5b3a1c" stroke-width="5" stroke-linecap="round"/><ellipse cx="22" cy="28" rx="18" ry="11" fill="#2a6b4a"/><path d="M8 30v10M14 34v9M30 34v10M36 30v9" stroke="#6f9a7f" stroke-width="2" stroke-linecap="round"/><path d="M0 58h54v8H0Z" fill="#17402e"/>',
  'Great Lakes': SKY('#b9d7ef') + '<path d="M0 46q14-6 27 0t27 0v20H0Z" fill="#2f6fde"/><path d="M30 46 32 18h8l2 28Z" fill="#fff"/><path d="M31 28h10v6H31Z" fill="#e4572e"/><path d="M31 18h10l-5-7Z" fill="#131a2b"/><circle cx="36" cy="16" r="2.5" fill="#ffd27a"/>',
  'Mid-Atlantic': SKY('#f3b9a0') + '<path d="M4 66V34h9v32ZM15 66V22h10v44ZM27 66V40h8v26ZM37 66V16h7v50ZM46 66V36h6v30Z" fill="#27364f"/><path d="M18 28h4M18 36h4M39 24h3M39 32h3M39 40h3" stroke="#ffd27a" stroke-width="2"/>',
  'New England': SKY('#f6e3c4') + '<circle cx="13" cy="36" r="10" fill="#e4572e"/><circle cx="26" cy="30" r="9" fill="#d99a00"/><path d="M13 58V40M26 58V34" stroke="#5b3a1c" stroke-width="3"/><path d="M36 58V38l7-7 7 7v20Z" fill="#fff"/><path d="M43 31V20" stroke="#fff" stroke-width="2.5"/><path d="M0 58h54v8H0Z" fill="#8a5a2b"/>',
  Appalachia: SKY('#cfe3ee') + '<path d="M0 36q14-14 27-4t27-6v40H0Z" fill="#8fb3c9"/><path d="M0 46q14-12 27-2t27-8v30H0Z" fill="#4f86a3"/><path d="M0 56q14-10 27-2t27-6v18H0Z" fill="#27506b"/>',
};
// The country, cut into the twelve regions. Tap one and it rises out of the floor.
// Region marks: the name is the logo. Made in ChatGPT 2026-12-29, kept in the BLV artwork Cloudinary.
const REGION_ART = Object.fromEntries(Object.keys(MAP).map((n) => [n, art(n, 'f_auto,q_auto,w_720,c_limit')]));
function mapView(regions, picked, note = {}) {
  const draw = (g, on) => { const pts = MAP[g.name]; if (!pts) return ''; const p = pts.map((q) => q.join(',')).join(' '), cx = pts.reduce((a, q) => a + q[0], 0) / pts.length, cy = pts.reduce((a, q) => a + q[1], 0) / pts.length, w = g.name.split(/[ -]/);
    return `<g class="rg ${on ? 'on' : ''} ${note[g.name] ? 'gone' : ''}" style="--c:var(--${plusOf(g)})" data-act="region" data-v="${esc(g.name)}"><polygon class="wall" points="${p}"/><polygon class="lid" points="${p}"/><text class="lid" x="${cx.toFixed(1)}" y="${(cy - (w.length - 1) * 1.3).toFixed(1)}">${w.map((t, i) => `<tspan x="${cx.toFixed(1)}" dy="${i ? 2.7 : 0}">${esc(t)}</tspan>`).join('')}</text></g>`; };
  return `<div class="mapbox"><svg viewBox="0 0 102 64" class="map"><polygon class="floor" points="2,3 100,1 96,22 90,36 88,62 80,52 60,50 52,62 42,50 20,46 6,40"/>${regions.filter((g) => g.name !== picked).map((g) => draw(g, false)).join('')}${regions.filter((g) => g.name === picked).map((g) => draw(g, true)).join('')}</svg></div>`;
}
const wordmark = (g) => `<div class="wm" style="--c:var(--${plusOf(g)})">${REGION_ART[g.name] ? `<img src="${REGION_ART[g.name]}" alt="${esc(g.name)}" loading="lazy">` : `<span>${esc(g.name)}</span>`}</div>`;
const regionCard = (g, right = '') => `<div class="card rcard">${wordmark(g)}<div class="chips" style="margin:10px 0 6px">${floorChips(g)}</div><div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><div class="sm-t dim">${g.crowd[0].toUpperCase() + g.crowd.slice(1)} crowd · trains ${W[g.trains]}<br>At its home games these count for more or less, for both teams.</div><div class="rt">${right}</div></div></div>`;

const emblem = (c) => {
  if (c.kind === 'region') return `<div class="em ${MAP[c.name] ? 'wide' : ''}">${MAP[c.name] ? `<img src="${art(c.name, 'f_auto,q_auto,w_252,c_limit')}" alt="" loading="lazy" style="width:100%;height:100%;object-fit:cover">` : `<svg viewBox="0 0 54 66">${SCENE[c.name] || SCENE.Appalachia}</svg>`}</div>`;
  if (c.kind === 'coach') { let h = 0; /* the picture, then the clipboard with this coach's play */ for (const ch of c.id + c.name) h = (h * 31 + ch.charCodeAt(0)) >>> 0; const at = (n, lo, hi) => lo + ((h >> (n * 3)) % 97) / 97 * (hi - lo);
    const pts = Array.from({ length: 5 }, (_, i) => [at(i, 14, 40), at(i + 5, 22, 54)]), run = (i) => `M${pts[i][0].toFixed(0)} ${pts[i][1].toFixed(0)} Q${at(i + 2, 14, 40).toFixed(0)} ${at(i + 3, 20, 54).toFixed(0)} ${pts[(i + 2) % 5][0].toFixed(0)} ${pts[(i + 2) % 5][1].toFixed(0)}`;
    return `<img class="face" src="${coachUrl(c, 240, colorOf(L.teams.find((t) => t.coach?.id === c.id)))}" width="66" height="66" alt="" loading="lazy" style="margin-right:6px"><div class="em coach" style="width:40px;height:50px;border-radius:9px"><svg viewBox="0 0 54 66"><rect x="8" y="12" width="38" height="48" rx="5" fill="#f6f3ec"/><rect x="20" y="8" width="14" height="8" rx="3" fill="#e4572e"/><path d="M12 30h30M27 16v40" stroke="#d9d4c7" stroke-width="1"/><circle cx="27" cy="30" r="6" fill="none" stroke="#d9d4c7"/>
      <path class="play" d="${run(0)}" stroke="var(--${c.lifts || c.favors})" stroke-width="2.4" fill="none" stroke-linecap="round" pathLength="1"/><path class="play" style="animation-delay:.5s" d="${run(1)}" stroke="var(--${c.lifts || c.favors})" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-dasharray="3 3"/>
      ${pts.map(([x, y], i) => (i < 3 ? `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="3.2" fill="var(--${c.lifts || c.favors})"/>` : `<path d="M${(x - 3).toFixed(0)} ${(y - 3).toFixed(0)}l6 6m0-6l-6 6" stroke="#131a2b" stroke-width="1.8" stroke-linecap="round"/>`)).join('')}</svg></div>`; }
  return `<div class="em rule" style="--c:var(--${c.favors})"><svg viewBox="0 0 54 66"><rect x="8" y="8" width="38" height="50" rx="6" fill="none" stroke="#fff" stroke-width="2.5" opacity=".55"/><circle cx="27" cy="33" r="11" fill="none" stroke="#fff" stroke-width="3"/><path d="M16 33h22M27 22v22" stroke="#fff" stroke-width="2" opacity=".7"/></svg></div>`;
};
// A coach, shown not told (Miles 2026-12-30: no levels): the system, confidence as a word, and the six multipliers the five really gets.
const xOf = (n) => '×' + n.toFixed(3).replace(/0$/, '');
const coachX = (c) => { const m = coachMult(c) || {}; return ATTRS.map((k) => [k, m[k] ?? 1, c.cat?.[k] || 0]); };
const confChip = (c) => `<span class="chip ${confOf(c) === 1 ? 'o' : 'f'}" style="--c:var(--${['down', 'ink', 'up'][confOf(c)]})">${CONF_WORDS[confOf(c)]} confidence</span>`;
const pips = (n) => `<span class="pips" aria-label="step ${n} of 3">${[0, 1, 2].map((i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;
// A coach's system, in the words of the sport on screen: its own name there, and the one number it makes count for more.
const sysOf = (id) => { const x = SYSTEMS[id], l = lens(); if (!x || !l) return x; return { ...x, name: l.systems?.[id] || x.name, line: x.favors === 'athleticism' ? 'Every number counts a little more.' : `Your side’s ${W[x.favors]} counts a little more.` }; };
const coachLine = (c) => (SYSTEMS[c.system] ? `<div class="cz"><span class="chip f" style="--c:var(--${c.favors})">${sysOf(c.system).name}</span>${c.cat ? confChip(c) : ''}</div><small>${COACH_KINDS[coachFace(c)]} · ${esc(sysOf(c.system).line)}</small>${c.cat ? `<div class="chips" style="margin-top:5px">${coachX(c).filter((x) => x[2] > 0).sort((a, b) => b[2] - a[2]).slice(0, 3).map(([k, x]) => `<span class="chip o" style="--c:var(--${k})">${W[k]} ${xOf(x)}</span>`).join('')}</div>` : ''}` : `<small>${COACH_KINDS[coachFace(c)]} · ${esc(c.line)}</small>`);
const ruleChips = (c) => { const w = Object.entries(RULES[c.rule]?.weigh || {}); return w.length ? `<div class="chips" style="margin-top:5px">${w.map(([k, v]) => `<span class="chip ${v >= 1 ? 'f' : 'o'}" style="--c:var(--${k})">${W[k]} counts ${v === 0 ? 'for nothing' : v >= 1 ? '+' + Math.round((v - 1) * 100) + '%' : '−' + Math.round((1 - v) * 100) + '%'}</span>`).join('')}</div>` : ''; };
const cardLine = (c) => c.kind === 'region' ? `<div class="chips" style="margin-top:5px">${floorChips(c)}</div><small>${c.crowd[0].toUpperCase() + c.crowd.slice(1)} crowd · trains ${W[c.trains]}</small>` : c.kind === 'coach' ? coachLine(c) : `<small>${esc(RULES[c.rule]?.line || c.line)}</small>${ruleChips(c)}${RULES[c.rule]?.suits ? `<small style="margin-top:4px">${esc(RULES[c.rule].suits)}</small>` : ''}`;
const kindCard = (c, right = '') => `<div class="kc"><div style="display:flex;align-items:center">${emblem(c)}</div><div><b>${esc(c.kind === 'rule' ? RULES[c.rule]?.name || c.name : c.name)}</b>${cardLine(c)}</div><div class="rt">${right}</div></div>`;
const ICON = { Help: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.6a2.5 2.5 0 1 1 3.6 2.2c-.8.5-1.2 1-1.2 1.9M12 17.2h.01"/>', League: '<path d="M7 4h10v5a5 5 0 0 1-10 0ZM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4M12 14v4M8 20h8"/>', Team: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20a6 6 0 0 1 12 0M16 5.2a3.2 3.2 0 0 1 0 5.6M17.5 14.5A6 6 0 0 1 21 20"/>', Draft: '<rect x="4" y="5" width="11" height="15" rx="2"/><path d="M9 3h9a2 2 0 0 1 2 2v12"/>', Rules: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3ZM9 9h6M9 13h6"/>' };

// ---------- helpers on the league ----------
// The stretch the season is in (0, 1, 2; -1 when the 22 rounds are played) and the rounds it runs from and to. A stretch may be
// part played: games can be played one at a time (Miles 2026-12-29: "see the result for each game played as it happened").
const stretchSpan = () => { let r = 0; for (let i = 0; i < STRETCHES.length; i++) { if (L.round >= r && L.round < r + STRETCHES[i]) return [r, r + STRETCHES[i], i]; r += STRETCHES[i]; } return [L.round, L.round, -1]; };
const stretchNow = () => stretchSpan()[2];
const foci = () => Object.fromEntries(L.teams.filter((t) => t.focus?.length).map((t) => [t.id, t.focus]));
// The lineup a manager set to play every game (Miles 2026-12-30: "how do i choose to play people if i want them to develop").
const lineupOf = (t) => (Array.isArray(t.lineup) && new Set(t.lineup).size === N5() && t.lineup.every((id) => t.athletes.some((a) => a.id === id)) ? t.lineup : null);
// Miles 2026-12-30: "sim (all, all but player v player)". The rounds are read off the schedule: a round where two real managers
// meet is one to watch, so the middle button plays up to it and stops.
const meets = (r) => (schedule(L.teams.map((t) => t.id))[r] || []).some(([x, y]) => human(team(x)) && human(team(y)));
const toPerson = () => { if (!L.shared || L.teams.filter((t) => human(t)).length < 2) return 0; for (let r = L.round; r < 22; r++) if (meets(r)) return r - L.round; return 0; };
const myGames = () => L.games.filter((g) => g.home === me().id || g.away === me().id);
const fiveOf = (t, ids) => coached(t, ids.map((id) => t.athletes.find((a) => a.id === id)).filter(Boolean));
function replay(g) {
  const h = team(g.home), a = team(g.away);
  return { h, a, hf: fiveOf(h, g.fives[0]), af: fiveOf(a, g.fives[1]), full: playGame(fiveOf(h, g.fives[0]), fiveOf(a, g.fives[1]), g.setting, g.seed, { log: true }) };
}

// ---------- season stats, added up from the games already played ----------
const STAT = [['pts', 'Pts'], ['ast', 'Ast'], ['reb', 'Reb'], ['stl', 'Stl'], ['blk', 'Blk'], ['to', 'TO']];
function seasonStats() {
  const by = {}, teams = {};
  for (const g of L.games) [g.home, g.away].forEach((tid, side) => {
    const T = (teams[tid] ||= { g: 0, pf: 0, pa: 0, ast: 0, reb: 0, stl: 0, blk: 0, to: 0 }); T.g++; T.pf += g.score[side]; T.pa += g.score[1 - side];
    for (const id of g.fives[side]) { const st = g.stat?.[id]; if (!st) continue; const a = (by[id] ||= { id, team: tid, g: 0, pts: 0, ast: 0, reb: 0, stl: 0, blk: 0, to: 0 }); a.g++; a.team = tid; for (const [k] of STAT) { a[k] += st[k]; if (k !== 'pts') T[k] += st[k]; } }
  });
  return { by, teams };
}
const per = (n, g) => (g ? (n / g).toFixed(1) : '0.0');
const nameOf = (id) => (L.teams.flatMap((t) => t.athletes).find((a) => a.id === id) || L.board.find((a) => a.id === id))?.name || 'Gone';
function teamStatsCard(t) {
  const { by, teams } = seasonStats(), T = teams[t.id]; if (!T) return '';
  const rows = Object.values(by).filter((a) => t.athletes.some((x) => x.id === a.id)).sort((p, q) => rateOf(q) - rateOf(p)), rank = Object.values(by).filter((a) => a.g >= 3).sort((p, q) => rateOf(q) - rateOf(p)).map((a) => a.id);
  return `<div class="card"><div class="eye"><span>Team · a game</span><span>${T.g} played</span></div><div class="tstat">${[['For', T.pf], ['Against', T.pa], ['Ast', T.ast], ['Reb', T.reb], ['Stl', T.stl], ['Blk', T.blk], ['TO', T.to]].map(([n, v]) => `<div><b class="num">${per(v, T.g)}</b><span>${n}</span></div>`).join('')}</div></div>
  <div class="card"><div class="eye"><span>Athletes · a game</span><span>this season</span></div><div class="r" style="grid-template-columns:minmax(0,1fr) 20px repeat(6,26px);gap:4px"><span class="cap">Athlete · <span style="color:var(--hot)">Val</span></span><span class="cap rt">G</span>${STAT.map(([, n]) => `<span class="cap rt">${n}</span>`).join('')}</div>
  ${rows.map((a) => `<button class="r" style="grid-template-columns:minmax(0,1fr) 20px repeat(6,26px);gap:4px" data-act="athlete" data-v="${a.id}"><span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis"><b>${esc(nameOf(a.id).split(' ')[0])}</b> <b class="num" style="color:var(--hot);margin-left:4px">${rateOf(a).toFixed(1)}</b></span><span class="num dim rt">${a.g}</span>${STAT.map(([k]) => `<span class="num rt">${per(a[k], a.g)}</span>`).join('')}</button>`).join('')}<div class="dim sm-t" style="margin-top:8px">Val is value a game: points, plus assists, rebounds, steals and blocks, minus lost balls.${rows[0] && rank.indexOf(rows[0].id) >= 0 ? ` ${esc(nameOf(rows[0].id))} is ${rank.indexOf(rows[0].id) + 1}${['st', 'nd', 'rd'][rank.indexOf(rows[0].id)] || 'th'} in the league.` : ''}</div></div>`;
}
// Your results, newest first: this stretch's games so far, or the last stretch's before the next one starts. Each row says who
// did the most for you that night, and opens the game.
// The versus setting (Miles 2026-12-29): a season game between two people is played like a playoff game: each chooses their five
// first. nextGame() = my game in the round about to be played; vsOn() = it is one of those.
const vsR = () => (apart() && ui.vsR != null ? ui.vsR : L.round);
const nextGame = () => { if (L.phase !== 'season' || L.round >= 22) return null; const m = me(), g = (schedule(L.teams.map((t) => t.id))[vsR()] || []).find((x) => x.includes(m.id)); return g ? { host: team(g[0]), away: team(g[1]), opp: team(g[0] === m.id ? g[1] : g[0]) } : null; };
const vsOn = (g = nextGame()) => !!(L.set?.versus && L.shared && g && human(g.opp) && human(me()));
const myFiveSet = (t = me()) => { if (apart()) return L.vsFives?.[t.id]?.[vsR()] || null; const x = L.nextFive?.[t.id]; return x && x.round === L.round ? x.ids : null; };
function vsCard() {
  if (apart()) return ''; const g = nextGame(); if (!vsOn(g)) return '';
  const mine = myFiveSet(), theirs = myFiveSet(g.opp);
  return `<div class="card dark"><b style="font-size:16px">Your next game is against ${esc(ownerOf(g.opp))}</b><div class="dim sm-t" style="margin:3px 0 10px">${esc(g.opp.name)}, at ${esc(g.host.region.name)}. You each choose your five first. ${mine ? 'Your five is in.' : 'You have not chosen yet.'} ${theirs ? `${esc(ownerOf(g.opp))} is ready.` : `${esc(ownerOf(g.opp))} has not chosen yet.`}</div><button class="btn sm" style="background:#fff;color:var(--ink)" data-act="vsopen">${mine ? 'Change my five' : 'Choose my five'}</button><div class="dim sm-t" style="margin-top:8px">If someone has not chosen when the game is played, the game plays their best five.</div></div>`;
}
function vsScreen() {
  const g = nextGame(), m = me(); if (!vsOn(g)) { ui.vs = false; return leagueBody(); }
  const st = settingOf(g.host, g.away), bestIds = pickFive(coached(m, m.athletes), st).map((a) => a.id);
  const sel = ui.sel ||= [...(myFiveSet() || bestIds)], isBest = sel.length === N5() && sel.every((id) => bestIds.includes(id)), mine = fiveOf(m, sel);
  return `<div class="top"><b>Your five</b><span>Season ${L.season} · game ${vsR() + 1} of 22</span></div>
  <div class="card dark"><b style="font-size:16px">Against ${esc(ownerOf(g.opp))} · ${esc(g.opp.name)}</b><div class="dim sm-t" style="margin-top:3px">${g.host.id === m.id ? 'At home' : 'Away'}, at ${esc(g.host.region.name)}. Pick the 5 who play. They cannot see your five.</div></div>
  ${fiveCard(mine, sel.length === N5() ? st : null, null, isBest, 'bestfive')}
  <div class="card"><div class="eye"><span>${esc(g.opp.name)} · their 8</span><span>you cannot see who starts</span></div>${[...g.opp.athletes].sort((x, y) => overall(y) - overall(x)).map((a) => `<div class="r" style="grid-template-columns:1fr auto 30px"><div><b>${esc(a.name)}</b><small>${kindOf(a)}</small></div>${eq(onFloor(a, st))}<b class="num rt">${overall(a)}</b></div>`).join('')}</div>
  <div class="card"><div class="eye"><span>Your ${m.athletes.length} athletes · tap to swap</span><span>${sel.length} of ${N5()} in</span></div><div class="dim sm-t" style="margin-bottom:6px">This floor changes these numbers:</div><div class="chips" style="margin-bottom:10px">${floorChips(g.host.region)}</div>${m.athletes.map((a) => `<button class="r" style="grid-template-columns:22px 1fr auto 30px;${sel.includes(a.id) ? '' : 'opacity:.55'}" data-act="tog" data-v="${a.id}"><span class="rank" style="${sel.includes(a.id) ? 'background:var(--ink);color:#fff' : ''}">${sel.includes(a.id) ? '✓' : ''}</span><div style="display:flex;gap:10px;align-items:center">${face(a, 36)}<div><b>${esc(a.name)}</b><small>${kindOf(a)} · ${sel.includes(a.id) ? 'plays' : 'sits'}</small></div></div>${eq(onFloor(a, st))}<b class="num rt">${overall(a)}</b></button>`).join('')}</div>
  <button class="btn hot" data-act="vssave" ${sel.length === N5() ? '' : 'disabled'}>Play with these five</button><button class="btn line" data-act="vsclose" style="margin-top:8px">Back</button>`;
}
// Where a game was won (Miles 2026-12-30: "does it show how or why you're winning or losing"). No AI: it reads the game's own box
// score and names the count with the widest edge for the side that won: rebounds, assists, steals, blocks or lost balls.
const sideSum = (g, side) => { const o = { pts: 0, ast: 0, reb: 0, stl: 0, blk: 0, to: 0 }; for (const id of g.fives[side]) for (const k of Object.keys(o)) o[k] += g.stat?.[id]?.[k] || 0; return o; };
const EDGE = { reb: [8, 'the boards', 'rebounds'], ast: [6, 'the passing', 'assists'], stl: [3, 'the ball', 'steals'], blk: [2.5, 'the rim', 'blocks'], to: [3, 'care of the ball', 'lost balls'] };
function whyLine(g) {
  const mineSide = g.home === me().id ? 0 : 1, won = g.score[mineSide] > g.score[1 - mineSide], w = won ? mineSide : 1 - mineSide, A = sideSum(g, w), B = sideSum(g, 1 - w);
  if (lens()?.why) return lens().why(won ? 'You' : 'They', won, A, B);
  const best = Object.keys(EDGE).map((k) => [k, (k === 'to' ? B[k] - A[k] : A[k] - B[k]) / EDGE[k][0]]).sort((x, y) => y[1] - x[1])[0];
  if (!best || best[1] < 0.3) return won ? 'You shot better. The rest was even.' : 'They shot better. The rest was even.';
  const k = best[0], who = won ? 'You' : 'They';
  return k === 'to' ? `${who} kept the ball: ${A.to} lost ${won ? 'to their' : 'to your'} ${B.to}.` : k === 'stl' ? `${who} took the ball away: ${A.stl} steals to ${B.stl}.` : k === 'blk' ? `${who} owned the rim: ${A.blk} blocks to ${B.blk}.` : k === 'ast' ? `${who} passed better: ${A.ast} assists to ${B.ast}.` : `${who} won the boards: ${A.reb} rebounds to ${B.reb}.`;
}
// The season so far in one card: the record at home and away, and what you do better and worse than the teams you play, a game.
function seasonCard(games) {
  if (games.length < 3) return ''; const m = me(), n = games.length, rec = (list) => { const w = list.filter((g) => g.score[g.home === m.id ? 0 : 1] > g.score[g.home === m.id ? 1 : 0]).length; return `${w}–${list.length - w}`; };
  const you = { pts: 0, ast: 0, reb: 0, stl: 0, blk: 0, to: 0 }, them = { ...you };
  for (const g of games) { const s = g.home === m.id ? 0 : 1, a = sideSum(g, s), b = sideSum(g, 1 - s); you.pts += g.score[s]; them.pts += g.score[1 - s]; for (const k of Object.keys(a)) { you[k] += a[k]; them[k] += b[k]; } }
  const edge = Object.keys(EDGE).map((k) => [k, (k === 'to' ? them[k] - you[k] : you[k] - them[k]) / n / EDGE[k][0]]).sort((x, y) => y[1] - x[1]), up = edge[0], dn = edge[edge.length - 1];
  const say1 = (k, good) => { const d = Math.abs(you[k] - them[k]) / n; return k === 'to' ? `you lose the ball ${d.toFixed(1)} ${good ? 'fewer' : 'more'} times a game` : `${d.toFixed(1)} ${good ? 'more' : 'fewer'} ${EDGE[k][2]} a game`; };
  return `<div class="card"><div class="eye"><span>Your season · why</span><span>${rec(games)} · home ${rec(games.filter((g) => g.home === m.id))} · away ${rec(games.filter((g) => g.away === m.id))}</span></div>
    <div class="dim sm-t" style="margin-bottom:8px">${up[1] > 0.1 ? `<b class="up">What wins for you:</b> ${say1(up[0], true)}. ` : ''}${dn[1] < -0.1 ? `<b class="down">What costs you:</b> ${say1(dn[0], false)}.` : ''}</div>
    <div class="r" style="grid-template-columns:1fr repeat(6,34px)"><span></span>${STAT.map(([, t]) => `<span class="cap rt">${t}</span>`).join('')}</div>
    ${[['You', you], ['Them', them]].map(([t, o]) => `<div class="r" style="grid-template-columns:1fr repeat(6,34px)"><b>${t}</b>${STAT.map(([k]) => { const good = k === 'to' ? you[k] < them[k] : you[k] > them[k]; return `<span class="num rt ${t === 'You' ? (good ? 'up' : you[k] === them[k] ? '' : 'down') : ''}">${(o[k] / n).toFixed(1)}</span>`; }).join('')}</div>`).join('')}
    <button class="btn line sm" data-act="allgames" style="margin-top:10px">${ui.allGames ? 'Hide the games' : `All ${n} games`}</button>
    ${ui.allGames ? games.slice().reverse().map((g) => { const home = g.home === m.id, a = g.score[home ? 0 : 1], b = g.score[home ? 1 : 0]; return `<button class="r" style="grid-template-columns:1fr auto" data-act="game" data-v="${L.games.indexOf(g)}"><div><b>${home ? 'vs' : 'at'} ${esc(team(home ? g.away : g.home).name)}</b><small>${esc(whyLine(g))}</small></div><b class="num ${a > b ? 'up' : 'down'}">${a > b ? 'W' : 'L'} ${a}–${b}</b></button>`; }).join('') : ''}
    <div class="dim sm-t" style="margin-top:8px">Read from the games themselves. Each game names the count with the widest edge for the side that won.</div></div>`;
}
// Your playoff games, one row each, while the playoffs and the summer last.
// A manager's own playoff games. They used to go in one list, written with the id of whichever phone played the round, so
// everyone else saw the host's games or none (Miles 2026-12-30: "for every player who is playing"). Now each real manager has a list.
const poGames = (id = me()?.id) => L?.po?.games?.[id] || (L?.po?.mine || []).filter((g) => g.home === id || g.away === id);
const poSeries = (g) => (g?.po ? (poAll().length ? poAll() : poGames()).filter((x) => x.po && x.po.round === g.po.round && x.po.pair === g.po.pair) : []);
// A playoff game just played for me: it opens on the court, the first game of the series first.
function poOpen(had) { if (had < 0 || L?.phase !== 'playoffs') return; const list = poGames(); if (list.length <= had) return;
  if (L.shared && !apart() && !isHost()) { toast = 'Your round was played. The host can show it to everyone, or open it under Your playoff games.'; setTimeout(() => { toast = ''; }, 6000); return; }
  if (ui.sheet || typing()) { toast = 'Your playoff game was played. It is under Your playoff games.'; setTimeout(() => { toast = ''; }, 5000); return; }
  ui.tab = 'League'; ui.sheet = ['game', -2 - had]; ui.gameView = list[had]?.po?.final ? 'Plays' : 'Watch'; }
const everyoneCard = () => { if (!together() || !isHost()) return ''; const m = me(), list = poAll().filter((g) => g.home !== m.id && g.away !== m.id && !(hidGame(g) && g.po.game > 1)); if (!list.length) return '';
  return `<div class="card"><div class="eye"><span>Everyone's playoff games</span><span>show one to the room</span></div>${list.map((g) => `<button class="r" style="grid-template-columns:1fr auto" data-act="pgamek" data-v="${gKey(g)}"><div><b>${seriesOf() > 1 && !hidGame(g) ? `Game ${g.po.game} · ` : ''}${esc(team(g.away).name)} at ${esc(team(g.home).name)}</b><small>${g.po.final ? 'The final' : 'Round ' + (g.po.round + 1)}${hidGame(g) ? ' · not shown yet · starts at game 1' : ''}</small></div><span class="chip">Play-by-play</span></button>`).join('')}</div>`; };
const playoffGamesCard = () => everyoneCard() + myPlayoffGames();
const myPlayoffGames = () => { const list = poGames(), m = me(); return list.length ? `<div class="card"><div class="eye"><span>Your playoff games</span><span>tap one</span></div>${list.map((g, i) => { const home = g.home === m.id, a = g.score[home ? 0 : 1], b = g.score[home ? 1 : 0];
  if (hidGame(g) && g.po.game > 1) return '';
  if (hidGame(g)) return `<button class="r" style="grid-template-columns:1fr auto" ${isHost() ? `data-act="pgamek" data-v="${gKey(g)}"` : 'disabled'}><div><b>${g.po.final ? 'The final' : 'This round'} · ${esc(team(g.po.pair.split(':')[0] === m.id ? g.po.pair.split(':')[1] : g.po.pair.split(':')[0]).name)}</b><small>${isHost() ? 'Played. Open it to show the room.' : 'Played. The host will show it to everyone.'}</small></div><span class="chip">not shown yet</span></button>`;
  return `<button class="r" style="grid-template-columns:1fr auto" data-act="pgame" data-v="${i}"><div><b>${g.po && seriesOf() > 1 ? `Game ${g.po.game} · ` : ''}${home ? 'vs' : 'at'} ${esc(team(home ? g.away : g.home).name)}</b><small>${esc(whyLine(g))}</small></div><b class="num ${a > b ? 'up' : 'down'}">${a > b ? 'W' : 'L'} ${a}–${b}</b></button>`; }).join('')}</div>` : ''; };
function resultsCard(games, sa, i) {
  if (!games.length) return '';
  const m = me(), cur = games.filter((g) => g.round >= sa), prevFrom = [0, 0, STRETCHES[0], STRETCHES[0] + STRETCHES[1]][i < 0 ? 3 : i];
  const list = (cur.length && i >= 0 ? cur : games.filter((g) => g.round >= prevFrom)).slice().reverse(), won = list.filter((g) => g.score[g.home === m.id ? 0 : 1] > g.score[g.home === m.id ? 1 : 0]).length;
  return `<div class="card"><div class="eye"><span>${cur.length && i >= 0 ? 'This stretch so far' : 'Your last stretch'}</span><span>${won} won · ${list.length - won} lost</span></div>${list.map((g) => { const home = g.home === m.id, mine = g.score[home ? 0 : 1], theirs = g.score[home ? 1 : 0];
    const top = g.fives[home ? 0 : 1].map((id) => [id, g.stat?.[id]?.pts || 0]).sort((x, y) => y[1] - x[1])[0];
    return `<button class="r" style="grid-template-columns:1fr auto" data-act="game" data-v="${L.games.indexOf(g)}"><div><b>${home ? 'vs' : 'at'} ${esc(team(home ? g.away : g.home).name)}</b><small>${esc(whyLine(g))}${top ? ` ${esc(nameOf(top[0]).split(' ')[0])} had ${top[1]}.` : ''}</small></div><b class="num ${mine > theirs ? 'up' : 'down'}">${mine > theirs ? 'W' : 'L'} ${mine}–${theirs}</b></button>`; }).join('')}</div>`;
}
function leadersCard() {
  const { by } = seasonStats(), k = ui.lead || 'val', of = (a) => (k === 'val' ? rateOf(a) : a[k] / a.g), list = Object.values(by).filter((a) => a.g >= Math.min(3, L.round)).sort((p, q) => of(q) - of(p)).slice(0, 5); if (!list.length) return '';   // from the first game on (it used to wait for three, so the tab sat empty)
  return `<div class="card"><div class="eye"><span>League leaders · a game</span></div><div class="seg six" style="margin-bottom:6px">${[['val', 'Value'], ...STAT.slice(0, 5)].map(([id, n]) => `<button class="${k === id ? 'on' : ''}" data-act="lead" data-v="${id}">${n}</button>`).join('')}</div>
  ${list.map((a, n) => `<button class="r ${a.team === me().id ? 'mine' : ''}" style="grid-template-columns:22px 1fr auto" data-act="athlete" data-v="${a.id}"><span class="rank">${n + 1}</span><div style="display:flex;gap:10px;align-items:center">${(() => { const x = L.teams.flatMap((t) => t.athletes).find((y) => y.id === a.id); return x ? face(x, 34) : ''; })()}<div><b>${esc(nameOf(a.id))}</b><small>${a.team === me().id ? '<b class="yours">Yours</b> · ' : ''}${esc(team(a.team)?.name || '')}</small></div></div><b class="num" style="font-size:17px">${k === 'val' ? of(a).toFixed(1) : per(a[k], a.g)}</b></button>`).join('')}${k === 'val' ? '<div class="dim sm-t" style="margin-top:8px">Value a game: points, plus assists, rebounds, steals and blocks, minus lost balls. The awards use it.</div>' : ''}<button class="btn line sm" data-act="teamgo" data-v="Athletes" style="margin-top:10px">My team and athlete stats</button></div>`;
}

// ---------- screens ----------
const colorCard = (now, note) => `<div class="cap" style="margin:12px 0 8px">Team color <span class="dim" style="font-weight:500;text-transform:none;letter-spacing:0">· ${note}</span></div><div class="sw">${SWATCHES.map((c) => `<button data-act="color" data-v="${c}" class="${now === c ? 'on' : ''}" style="background:#${c}" aria-label="color"></button>`).join('')}</div>`;
// The start screen, in order (Miles 2026-12-30): your leagues, then a new one: the league and who plays, your team, your manager, the settings.
// Joining someone's league from a link, a QR code or a typed code (Miles 2026-12-30: his mom's link "took her to starting her own
// league... join was grayed out"). Its own short screen: who invited you, sign in, name a team, join. Nothing about starting a league.
function joinScreen() {
  const info = ui.joinInfo, bad = info?.error, people = info?.members || [], teams = info?.teams || [], sports = (info?.sports || ['hoops']).filter((id) => SPORTS[id]);
  if (!ui.manager && MANAGERS.length) ui.manager = MANAGERS[Math.floor(Math.random() * MANAGERS.length)].id;   // Join is never grayed out: a manager is chosen, and can be changed
  const ch = MANAGERS.find((c) => c.id === ui.manager), open = teams.filter((t) => !t.human).length, step = !blv ? 1 : 2;
  const soon = (info?.parts || []).find((x) => x.phase === 'draft' || x.phase === 'lobby'), many = sports.length > 1;
  const when = !info ? '' : soon ? `${many ? 'The ' + SPORTS[soon.sport].name.toLowerCase() + ' draft' : 'The draft'} is coming up. Get in before it starts.` : `Season ${info.season || 1} is under way. You take over a team the computer has been running.`;
  const who = (x) => { const t = teams.find((y) => y.id === x.team_id), nm = String(x.name || '').trim(); return `<div class="jwho"><i style="background:${t?.color ? '#' + esc(t.color) : 'var(--ink)'}">${esc(nm.slice(0, 1).toUpperCase())}</i><div><b>${esc(nm.split(' ')[0])}</b><small>${esc(t?.name || '')}</small></div></div>`; };
  const strip = `<div class="jsteps">${['Sign in', 'Name your team', 'Join'].map((t, i) => `<span class="${i + 1 < step ? 'done' : i + 1 === step ? 'on' : ''}"><i>${i + 1 < step ? '✓' : i + 1}</i>${t}</span>`).join('')}</div>`;
  if (bad) return `<div class="top"><b>Join a league</b><span>code ${esc(ui.joinCode)}</span></div>
  <div class="card dark"><b style="font-size:22px;display:block">We cannot find that league</b><div class="dim sm-t" style="margin-top:6px">No league has the code ${esc(ui.joinCode)}. Check it with whoever sent it.</div></div>
  <div class="card"><div class="cap" style="margin-bottom:8px">Type the code again</div><div style="display:flex;gap:8px"><input class="name" id="joincode" maxlength="6" placeholder="League code" value="${esc(ui.joinCode)}" style="margin:0;text-transform:uppercase;letter-spacing:.2em;text-align:center"><button class="btn sm" data-act="joingo" style="padding:0 18px">Try it</button></div></div>
  <button class="btn line" data-act="ownleague" style="margin-top:14px">Start my own league</button>`;
  return `<div class="jhero"><div class="jfields">${sports.map((id) => `<span style="background:${GROUND[id]}">${FIELDS[id]}</span>`).join('')}</div>
    <div class="jin"><div class="cap">${people[0] ? esc(String(people[0].name).split(' ')[0]) + ' invited you to' : 'You are invited to'}</div><b>${esc(info?.name || 'a Draft Party league')}</b>
      <div class="jtag">Run your own team of animal athletes. Draft them, set a lineup, and play a season against ${people.length > 1 ? 'each other' : 'your friends'}.</div>
      <div class="jsports">${sports.map((id) => `<span>${sportIcon(id)}${SPORTS[id].name}</span>`).join('')}</div></div></div>
  ${when ? `<div class="jwhen">${when}</div>` : ''}
  ${people.length ? `<div class="card"><div class="eye"><span>Who is in</span><span>${open ? open + ' team' + (open > 1 ? 's' : '') + ' open' : ''}</span></div><div class="jpeople">${people.map(who).join('')}<div class="jwho you"><i>+</i><div><b>You</b><small>your team</small></div></div></div></div>` : ''}
  <div class="jhow">${[['Draft', 'Pick your athletes'], ['Line up', 'Choose who plays'], ['Play', 'A few minutes a day']].map(([t, u], i) => `<div><i>${i + 1}</i><b>${t}</b><small>${u}</small></div>`).join('')}</div>
  ${strip}
  ${!blv ? `<div class="card"><b style="font-size:18px;display:block;margin-bottom:5px">First, sign in</b><div class="sm-t" style="margin-bottom:12px">It saves your team to you: nobody else can take it, and it is there on any phone. Free, about a minute, then you come straight back here.</div>
      <button class="btn hot" data-act="signin">Sign in or make a free BLV ID</button></div>`
  : `<div class="card"><div class="eye"><span>Your team</span><span>signed in as ${esc(blv.name)}</span></div><input class="name" id="teamname" maxlength="22" placeholder="Name your team" value="${esc(ui.teamname || '')}" style="margin:0">${colorCard(ui.color, 'your athletes wear it')}</div>
    <div class="card"><div class="eye"><span>Your manager</span><span>${ch ? esc(ch.name) : ''} · tap to change</span></div><div class="mgrs">${MANAGERS.map((c) => `<button class="${ui.manager === c.id ? 'on' : ''}" data-act="manager" data-v="${c.id}"><img src="${c.portrait.replace('w_640', 'w_200')}" alt="${esc(c.name)}" loading="lazy"><span>${esc(c.name)}</span><small>${mgrBest(mgrOf(c))[1]}</small></button>`).join('')}</div><div class="dim sm-t" style="margin-top:8px">One is chosen for you. Any of them works.</div></div>
    <button class="btn hot jgo" data-act="sharedjoin" ${ui.joining ? 'disabled' : ''}>${ui.joining ? 'Joining…' : `Join ${esc(info?.name || 'the league')}`}</button>`}
  ${toast ? `<div class="card dark c" style="margin-top:11px">${esc(toast)}</div>` : ''}
  <button class="jown" data-act="ownleague">Start my own league instead</button>`;
}
function joinLook() { const code = ui.joinCode; if (!code) return; fetch('/api/hoops/show?code=' + code).then((r) => r.json().then((d) => ({ ok: r.ok, d }))).then(({ ok, d }) => { if (ui.joinCode !== code) return; const st = d.state || {}, parts = ok ? [{ sport: st.sport || 'hoops', phase: st.phase }, ...Object.entries(st.more || {}).map(([k, v]) => ({ sport: k, phase: v?.phase }))] : []; ui.joinInfo = ok ? { name: d.name, members: d.members || [], season: st.season, parts, sports: parts.map((x) => x.sport), teams: (st.teams || []).map((t) => ({ id: t.id, name: t.name, color: t.color, human: !!t.human })) } : { error: true }; render(); }).catch(() => {}); }
// One tile per sport: its field drawn as lines, its icon and its name. A sport that is not built yet says Coming.
const sportTile = (id, on, act, note) => { const sp = SPORTS[id]; return `<button class="sp ${on ? 'on' : ''} ${sp.live ? '' : 'soon'}" data-act="${act}" data-v="${id}"><span class="spf" style="background:${GROUND[id]}">${FIELDS[id]}</span><span class="spn">${sportIcon(id)}<b>${sp.name}</b></span><small>${note || (sp.live ? 'Ready now' : 'Coming')}</small></button>`; };
// The league's sports, on its home: the one it plays, and Add a sport.
// A league with more than one sport shows them across the top of every screen, so a sport can be left in the middle of its draft.
const sportStrip = () => (sportsIn().length > 1 ? `<div class="spstrip">${sportsIn().map((id) => `<button class="${id === (L.sport || 'hoops') ? 'on' : ''}" data-act="sportgo" data-v="${id}">${sportIcon(id)}${SPORTS[id].name}</button>`).join('')}</div>` : '');
function sportsCard() {
  const have = sportsIn(), cur = L.sport || 'hoops', rest = SPORT_ORDER.filter((id) => !have.includes(id)), can = isHost();
  return `<div class="card"><div class="eye"><span>This league's sports</span><span>${have.length > 1 ? 'tap one to go to it' : 'add any time'}</span></div>
  <div class="sps">${have.map((id) => { const S = id === rootSport() ? ROOT : ROOT.more[id]; return sportTile(id, id === cur, 'sportgo', id === cur ? `On screen · season ${S.season || 1}` : `${S.phase === 'draft' ? 'Drafting' : 'Season ' + (S.season || 1)} · tap to open`); }).join('')}${rest.length ? `<button class="sp add" data-act="addsport"><span class="spf plus"><i></i></span><span class="spn"><b>Add a sport</b></span><small>${ui.addSport ? 'Tap to close' : `${rest.filter((id) => SPORTS[id].live).length} ready · ${rest.filter((id) => !SPORTS[id].live).length} on the way`}</small></button>` : ''}</div>
  ${ui.addSport ? `<div class="sps" style="margin-top:9px">${rest.map((id) => sportTile(id, ui.addAsk === id, 'addgo', SPORTS[id].live ? (ui.addAsk === id ? 'Tap again to add it' : can ? 'Tap to add' : 'The host adds it') : 'Coming')).join('')}</div><div class="dim sm-t" style="margin-top:8px">A sport you add starts with its own draft: the same athletes you know, with new numbers for that sport, and its own squad, cap and contracts. ${esc(L.name || 'This league')} keeps playing what it plays now.</div>` : ''}</div>`;
}
// Everything one league has won across its sports, a year at a time (Miles 2026-12-31: "winning should be a conglomerate and a per sport").
function overallCard() {
  const R = ROOT, have = sportsIn(); if (!R || have.length < 2) return '';
  const yr = R.year || 1, row = (y) => { const t = R.table?.[y] || {}; return R.teams.map((f) => ({ f, by: have.map((id) => t[id]?.[f.id]), sum: have.reduce((x, id) => x + (t[id]?.[f.id] || 0), 0) })).sort((a, b) => b.sum - a.sum); };
  const any = Object.keys(R.table?.[yr] || {}).length, show = any ? yr : yr - 1, list = row(show), champ = (R.champs || []).at(-1);
  return `<div class="card"><div class="eye"><span>Overall · year ${Math.max(1, show)}</span><span>every sport this league plays</span></div>
  ${list.some((x) => x.sum) ? `<div class="r" style="grid-template-columns:1fr repeat(${have.length},44px) 40px"><span></span>${have.map((id) => `<span class="cap rt">${SPORTS[id].name.slice(0, 4)}</span>`).join('')}<span class="cap rt">All</span></div>${list.map((x) => `<div class="r" style="grid-template-columns:1fr repeat(${have.length},44px) 40px"><b class="${x.f.you ? 'yours' : ''}">${esc(x.f.name)}</b>${x.by.map((v) => `<span class="num rt ${v == null ? 'dim' : ''}">${v == null ? '–' : v}</span>`).join('')}<b class="num rt">${x.sum}</b></div>`).join('')}` : '<div class="dim sm-t">Nothing yet this year. A sport adds to this when its season ends.</div>'}
  <div class="dim sm-t" style="margin-top:8px">A franchise gets 1 for each franchise it finishes ahead of in a sport, and 3 more for winning it. ${champ ? `Year ${champ.year}'s overall champion: <b style="color:var(--ink)">${esc(R.teams.find((t) => t.id === champ.team)?.name || '')}</b>.` : 'The most when every sport has played its year is the overall champion.'}</div></div>`;
}
// A sport's season has ended. The league has one calendar: a year holds one season of each sport at most. When every sport has
// played its year, or a sport comes round again first, the year turns and every athlete in every sport is a year older.
function sportDone(order) {
  const R = ROOT; if (!R) return; R.year ||= 1; const id = L.sport || 'hoops', done = (R.done ||= {});
  if (done[id] === R.year) newYear();
  done[id] = R.year; ((R.table ||= {})[R.year] ||= {})[id] = Object.fromEntries(order.map((tid, i) => [tid, i + (i === order.length - 1 ? 3 : 0)]));
  if (sportsIn().every((s) => done[s] === R.year)) newYear();
}
function newYear() {
  const R = ROOT, have = sportsIn(), t = R.table?.[R.year] || {};
  if (Object.keys(t).length > 1) { const best = R.teams.map((f) => [f.id, Object.values(t).reduce((x, by) => x + (by[f.id] || 0), 0)]).sort((a, b) => b[1] - a[1])[0]; (R.champs ||= []).push({ year: R.year, team: best[0], points: best[1] }); }
  R.year++;
  // One age in every sport: whoever is behind catches up to the oldest copy of themselves.
  const states = have.map((id) => [id, id === rootSport() ? R : R.more[id]]), key = (id, a) => a.pid ?? (id === rootSport() ? a.id : id + ':' + a.id), age = {};
  const each = (fn) => { for (const [id, S] of states) for (const a of [...S.teams.flatMap((x) => x.athletes), ...S.board.filter((c) => c.kind === 'athlete')]) fn(key(id, a), a); };
  each((k, a) => { age[k] = Math.max(age[k] || 0, a.age); }); each((k, a) => { a.age = age[k]; });
}
function start() {
  if (ui.joinCode && !L) return joinScreen();
  const friends = ui.who === 'friends', shared = ui.mine || [], ok = ui.manager && (!friends || blv), have = SOLO.length + shared.length > 0, making = !have || ui.making || !!ui.joinCode;
  return `<div class="top"><b>Draft Party</b><span>The sports league for game night</span></div>
  <div class="card dark"><b style="font-size:17px">Run a franchise.</b><div class="dim" style="margin-top:4px">Hoops, football, Diamond, soccer and volleyball. Draft a squad, a region, a head coach and three house rules. Athletes make each other better or worse. Build the side that fits.</div></div>
  ${have ? `<div class="card"><div class="eye"><span>Your leagues</span><span>${SOLO.length + shared.length} · you can be in several</span></div>
    ${[...SOLO].sort((a, b) => (b.lid === ui.last) - (a.lid === ui.last)).map((x) => `<div class="r" style="grid-template-columns:1fr auto auto"><button style="all:unset;cursor:pointer;display:block" data-act="open" data-v="${x.lid}"><b>${esc(x.name || 'My league')}</b><small>${esc(x.team || '')} · season ${x.season || 1} · just you${x.lid === ui.last ? ' · last played' : ''}</small></button><button class="chip" style="cursor:pointer" data-act="forget" data-v="${x.lid}">Remove</button><button class="btn sm" data-act="open" data-v="${x.lid}">Open</button></div>`).join('')}
    ${shared.map((x) => `<button class="r" style="grid-template-columns:1fr auto" data-act="sharedopen" data-v="${x.code}:${x.team_id}"><div><b>${esc(x.name)}</b><small>with other people${x.code === ui.last ? ' · last played' : ''}</small></div><span class="chip">${x.code}</span></button>`).join('')}</div>` : ''}
  ${have && !making ? `<button class="btn hot" data-act="making">Start a new league</button><div class="dim sm-t c" style="margin:8px 0 14px">A new group, or one more by yourself. Your other leagues stay saved.</div>` : ''}
  ${making ? `<div class="card"><div class="eye"><span>Start a league</span><span>1 · the league</span></div>
    <div class="sm-t" style="margin:0 0 10px"><b>One league, many sports.</b> Pick your first now, add more any time.</div>
    <input class="name" id="leaguename" maxlength="26" placeholder="Name the league" value="${esc(ui.leaguename || '')}" style="margin:0 0 12px">
    <div class="cap" style="margin-bottom:6px">Who is playing?</div>
    <div class="seg" style="margin-bottom:8px"><button class="${friends ? '' : 'on'}" data-act="who" data-v="solo">Just me</button><button class="${friends ? 'on' : ''}" data-act="who" data-v="friends">Me and friends</button></div>
    <div class="dim sm-t">${friends ? 'Up to 12 people, each with a franchise on their own phone. You get a code to send them. The computer runs every franchise nobody takes.' : 'You run one franchise and the computer runs the other eleven. You can invite people into it later.'}</div>
    ${friends && !blv ? '<button class="btn" data-act="signin" style="margin-top:10px">Sign in with BLV ID</button><div class="dim sm-t c" style="margin-top:6px">So the league knows which franchise is yours.</div>' : ''}</div>
  <div class="card"><div class="eye"><span>Pick your first sport</span><span>2 · ${SPORTS[ui.sport].name}</span></div>
    <div class="sps">${SPORT_ORDER.map((id) => sportTile(id, ui.sport === id, 'sport')).join('')}</div>
    <div class="dim sm-t" style="margin-top:8px">Hoops is ready now. The others are on the way, and you add them to this same league when they land.</div></div>
  <div class="card"><div class="eye"><span>Your team</span><span>3 · name and color</span></div>
    <input class="name" id="teamname" maxlength="22" placeholder="Name your team" value="${esc(ui.teamname || '')}" style="margin:0">
    ${colorCard(ui.color, 'your athletes wear it')}</div>
  <div class="card"><div class="eye"><span>Your manager</span><span>4 · ${ui.manager ? esc(MANAGERS.find((c) => c.id === ui.manager)?.name || '') : 'choose one'}</span></div><div class="mgrs">${MANAGERS.map((c) => `<button class="${ui.manager === c.id ? 'on' : ''}" data-act="manager" data-v="${c.id}"><img src="${c.portrait.replace('w_640', 'w_200')}" alt="${esc(c.name)}" loading="lazy"><span>${esc(c.name)}</span><small>${mgrBest(mgrOf(c))[1]}</small></button>`).join('')}</div>
  <div class="dim sm-t" style="margin-top:8px">Who you are sets where your four abilities start: Scouting, Dealing, Game plan, Development.${ui.manager ? '' : ' Tap one to see what it does.'}</div></div>
  ${(() => { const ch = MANAGERS.find((c) => c.id === ui.manager); return ch ? managerCard(mgrOf(ch), 'Your manager') : ''; })()}
  <div class="card"><div class="eye"><span>League settings</span><span>5 · set before the draft</span></div>
    ${[['order', 'Draft order', [['snake', 'Snake'], ['straight', 'Same order']]], ['seconds', 'Time per pick', [[30, '30 s'], [60, '60 s'], [90, '90 s'], [0, 'No limit']]], ['cap', 'Cap', [[100, '100'], [120, '120'], [140, '140']]], ['series', 'Playoff rounds', [[1, '1 game'], [3, 'Best of 3'], [7, 'Best of 7']]], ['auto', 'Auto-draft my team', [[0, 'Off'], [1, 'On']]], ...(friends ? [['versus', 'Choose your five against other people', [[0, 'Off'], [1, 'On']]]] : [])].map(([k, label, opts]) => `<div class="setrow"><span>${label}</span><div class="seg">${opts.map(([v, n]) => `<button class="${String(k === 'auto' || k === 'versus' ? +!!ui.set[k] : ui.set[k]) === String(v) ? 'on' : ''}" data-act="set" data-v="${k}:${v}">${n}</button>`).join('')}</div></div>`).join('')}
    <div class="dim sm-t">Snake turns the order around each round. Later seasons draft in lottery order. Auto-draft can be switched on or off during the draft.${friends ? ' Choose your five: a season game between two of you waits for both to pick who plays, the way a playoff game does.' : ''}</div></div>
  <button class="btn hot" data-act="${friends ? 'sharednew' : 'found'}" ${ok ? '' : 'disabled'}>${friends ? 'Start the league and get a code' : 'Start the league'}</button>
  ${ok ? '' : `<div class="dim sm-t c" style="margin-top:8px">${ui.manager ? 'Sign in first.' : 'Choose a manager first.'}</div>`}` : ''}
  <div class="card" style="margin-top:14px"><div class="eye"><span>Join a friend's league</span><span>got a code?</span></div>
  <div style="display:flex;gap:8px"><input class="name" id="joincode" maxlength="6" placeholder="League code" value="" style="margin:0;text-transform:uppercase;letter-spacing:.2em;text-align:center"><button class="btn sm" data-act="joingo" style="padding:0 18px">Next</button></div>
  <div class="dim sm-t c" style="margin-top:8px">Type the six letters. You name your team on the next screen.</div></div>
  ${inRoom ? '' : `<a class="card online" href="https://bubble.bestlifeventures.com/play?game=hoops" target="_blank" rel="noopener"><div><b>Play online</b><small>Not in the same room? Open a Bubble room to see and hear each other while you play. Up to 8.</small></div><span class="btn sm">Start a room</span></a>`}
  ${toast ? `<div class="card dark c">${esc(toast)}</div>` : ''}`;
}
// The league screen for a TV. A league with a code opens on any screen; one kept on this device only shows on this device.
const tvBtn = () => `<button class="btn line" style="margin-bottom:12px" data-act="tvopen">Put it on a TV</button>`;
// Miles 2026-12-30: "be clear with the directions... This is tv or this is phone?" One question, then the steps for that answer.
function tvSheet() {
  const who = ui.tvWho, link = 'tv/' + (L.shared ? '?league=' + SH.code : ''), step = (n, t) => `<div class="r" style="grid-template-columns:30px 1fr;align-items:start"><span class="rank" style="background:var(--ink);color:#fff">${n}</span><div class="sm-t" style="font-size:14.5px;line-height:1.4">${t}</div></div>`;
  return `<button class="close" data-act="close">×</button><div class="top"><b>Put it on a TV</b></div>
  <div class="cap" style="margin-bottom:6px">What are you holding right now?</div>
  <div class="seg"><button class="${who === 'tv' ? 'on' : ''}" data-act="tvwho" data-v="tv">This is the TV</button><button class="${who === 'phone' ? 'on' : ''}" data-act="tvwho" data-v="phone">This is my phone</button></div>
  ${!who ? '<div class="card dim c">The TV screen only shows the league. Everyone still plays on their own phone.</div>' : ''}
  ${who === 'tv' ? `<div class="card"><div class="eye"><span>On the TV or a laptop plugged into it</span></div>${L.shared ? step(1, 'Tap the button below. The league screen opens here and fills the screen.') + step(2, 'Leave it open. It follows the league by itself.') : step(1, 'Tap the button below. The league screen opens here.') + step(2, 'Keep playing in another tab on this same device. This league is not shared yet, so only this device can show it.')}<a class="btn hot" style="margin-top:12px;text-decoration:none" href="${link}" target="_blank" rel="noopener">Open the league screen here</a></div>` : ''}
  ${who === 'phone' ? (L.shared ? `<div class="card"><div class="eye"><span>With the TV's own browser</span><span>best</span></div>${step(1, 'On the TV, open its web browser and go to <b>jivelife.bestlifeventures.com/hoops/tv</b>')}${step(2, `Type this code with the remote: <b style="font-size:22px;letter-spacing:.14em">${SH.code}</b>`)}${step(3, 'Keep playing here on your phone. The TV follows along.')}</div>
    <div class="card"><div class="eye"><span>Or mirror this phone</span></div>${step(1, 'Tap the button below. The league screen opens on your phone.')}${step(2, 'Turn on screen mirroring: AirPlay on an iPhone, Cast on Android. Pick your TV.')}${step(3, 'Your phone is now the TV screen, so you would play on another device.')}<a class="btn line" style="margin-top:12px;text-decoration:none" href="${link}" target="_blank" rel="noopener">Open the league screen on this phone</a></div>`
    : `<div class="card"><div class="eye"><span>This league lives on this phone</span></div>${step(1, 'Get an invite code. That puts the league online, so a TV can open it.')}${step(2, 'Then come back here for the address and the code to type on the TV.')}<button class="btn hot" style="margin-top:12px" data-act="invite">${blv ? 'Get an invite code' : 'Sign in to get a code'}</button><div class="dim sm-t c" style="margin-top:8px">Friends can use the same code to join, but nobody has to.</div></div>`) : ''}`;
}
// How to play, on the League page (Miles 2026-12-30). One row until it is tapped open.
const HOW = [['The draft', 'Everyone takes turns picking until each franchise has eight athletes, a region, a head coach and three house rules. Each card costs cap, and you cannot go over the cap.'],
  ['Your five', 'Five of your eight play. Athletes make each other better or worse, so the five that fits beats the five with the biggest numbers. The game picks your best five, or set your own on Team → Lineup to play every game.'],
  ['A game', 'Six things decide it: Scoring, Playmaking, Defense, Rebounding, Athleticism and IQ. Your region, your coach, the crowd and the house rules all push those numbers up or down.'],
  ['The season', 'Twenty-two games, then the playoffs. Between games you can trade with a team or sign from the waiver wire until the trade deadline.'],
  ['The playoffs', 'The best team left picks who it plays. Win the final and the title is yours.'],
  ['The summer', 'Athletes grow or fade, a lottery sets the next draft order, and you can develop your region and send your coach to a clinic. Then you draft again.']];
// Play online from inside a league (Miles 2026-12-30: "if there's a time you're away"): a Bubble room that opens THIS league.
const onlineCard = () => (inRoom ? '' : L.shared ? `<a class="card online" href="https://bubble.bestlifeventures.com/play?game=hoops&league=${SH.code}" target="_blank" rel="noopener"><div><b>Play online</b><small>Someone away? Start a Bubble room to see and hear each other. This league opens in it. Up to 8.</small></div><span class="btn sm">Start a room</span></a>`
  : `<div class="card online"><div><b>Play online</b><small>Someone away? Get an invite code first, then a Bubble room can open this league for everyone.</small></div><button class="btn sm" data-act="invite">${blv ? 'Get a code' : 'Sign in'}</button></div>`);
// The League page in tabs (Miles 2026-12-30): what to do now, the standings, the leaders, past seasons, and help.
const lgSeg = () => `<div class="seg">${['Now', 'Standings', 'Leaders', 'History'].map((x) => `<button class="${(ui.lgView || 'Now') === x ? 'on' : ''}" data-act="lgview" data-v="${x}">${x}</button>`).join('')}</div>`;
const howCard = () => `<div class="card"><div class="cap">The game in short</div><div class="dim sm-t" style="margin:3px 0 11px">Run a made-up basketball franchise. Draft a team, play the five that fits, get through 22 games and win the playoffs. Then build again in the summer.</div><button style="all:unset;cursor:pointer;display:flex;justify-content:space-between;align-items:center;width:100%" data-act="how"><b>How to play</b><span class="chip">${ui.how ? 'Close' : 'Open'}</span></button>${ui.how ? HOW.map(([h, t]) => `<div style="margin-top:11px"><div class="cap">${h}</div><div class="dim sm-t" style="margin-top:2px">${t}</div></div>`).join('') : ''}</div>`;
const qrBox = () => (ui.qr && SH?.code ? `<div class="qrb"><div data-qr="${location.origin}/hoops/?league=${SH.code}" role="img" aria-label="QR code to join this league"></div><small>Friends point their phone's camera at this.</small></div>` : '');
const leagueBar = () => `<button class="lgbar" data-act="home"><span>${esc(L.name || 'My league')}</span><b>My leagues</b></button>`;
// Invite people at any point (Miles 2026-12-30: "even if I have played with myself, we should still be able to invite more people easily").
// Copy link answers on the button itself (Miles 2027-01-02: "when i click copy link... i need an animation"): it turns green, says Copied and pops.
const copyBtn = (style) => { const on = ui.copied && Date.now() - ui.copied < 1900; return `<button class="btn sm ${on ? 'copied' : ''}" ${on ? '' : `style="${style}"`} data-act="copylink">${on ? '<i class="tick"></i>Copied' : 'Copy link'}</button>`; };
const inviteCard = () => (L.shared ? `<div class="card"><div class="eye"><span>Invite people</span><span>${members.length} of 12 here</span></div><div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><div><b style="font-size:22px;letter-spacing:.14em">${SH.code}</b><div class="dim sm-t">They open the link, name a team and take over a franchise the computer runs.</div></div><div style="display:grid;gap:6px"><button class="btn sm hot" data-act="sharelink" style="white-space:nowrap">Share</button>${copyBtn('white-space:nowrap')}<button class="btn sm line" data-act="qr" style="white-space:nowrap">${ui.qr ? 'Hide QR' : 'QR code'}</button></div></div>${qrBox()}</div>`
  : `<div class="card"><div class="eye"><span>Invite people</span><span>${blv ? 'any time' : 'needs a BLV ID'}</span></div><div class="dim sm-t" style="margin-bottom:10px">Open this league to friends. Each takes over a franchise the computer runs, wherever the season is.</div><button class="btn sm" data-act="invite">${blv ? 'Get an invite code' : 'Sign in to invite'}</button></div>`);

// Every pick as it happens: the newest one large, with who took it, then the ones before it.
function picksCard() {
  const all = L.taken || []; if (!all.length) return '';
  const cardOf = (x) => L.teams.flatMap((t) => [...t.athletes, t.coach, t.region, ...t.rules]).find((c) => c && c.id === x.id);
  const pic = (x, px) => { const c = cardOf(x), t = team(x.team); if (!c) return '<i class="pp"></i>';
    return x.kind === 'athlete' ? `<img class="face" src="${faceUrl(c, 240, colorOf(t))}" width="${px}" height="${px}" alt="">` : x.kind === 'coach' ? `<img class="face" src="${coachUrl(c, 240, colorOf(t))}" width="${px}" height="${px}" alt="">` : x.kind === 'region' ? `<img class="face" src="${art(c.name, 'f_auto,q_auto,w_240,c_limit')}" width="${px * 1.5}" height="${px}" alt="">` : `<i class="pp" style="width:${px}px;height:${px}px;background:var(--${c.favors})"></i>`; };
  const what = (x) => { const c = cardOf(x); return x.kind === 'athlete' && c ? kindOf(c) : x.kind === 'coach' ? 'Head coach' : x.kind === 'region' ? 'Region' : 'House rule'; };
  const last = all[all.length - 1], fresh = ui.seenPick !== last.n; ui.seenPick = last.n;
  return `<div class="card"><div class="eye"><span>Picks so far</span><span>${all.length} made</span></div>
    <div class="lastpick ${fresh ? 'new' : ''}">${pic(last, 56)}<div><div class="cap" style="color:var(--hot)">Pick ${last.n} · ${esc(team(last.team).name)}${team(last.team).you ? ' · you' : ''}</div><b>${esc(last.name)}</b><small>${what(last)}</small></div></div>
    <div class="picks">${all.slice(-9, -1).reverse().map((x) => `<div class="${team(x.team).you ? 'mine' : ''}">${pic(x, 30)}<span><b>${x.n}</b> ${esc(team(x.team).name)}</span><small>${esc(x.name)}</small></div>`).join('')}</div></div>`;
}
// What I have taken so far, on the draft screen itself: athletes with their Overall, then region, coach and house rules.
function myTeamCard() {
  const m = me(), n = m.athletes.length + (m.region ? 1 : 0) + (m.coach ? 1 : 0) + m.rules.length;
  const slot = (label) => `<div class="empty"><i class="pp"></i><span>${label}</span></div>`;
  return `<div class="card"><div class="eye"><span>Your team so far</span><span>${n} of ${N8() + 5}</span></div><div class="picks mineall" style="border-top:0;padding-top:0">
    ${m.athletes.map((a) => `<div data-act="athlete" data-v="${a.id}"><img class="face" src="${faceUrl(a, 240, colorOf(m))}" width="30" height="30" alt=""><span><b>${overall(a)}</b> ${kindOf(a)}</span><small>${esc(a.name)}</small></div>`).join('')}
    ${Array.from({ length: Math.max(0, N8() - m.athletes.length) }, (_, k) => k === 0 ? slot(`${N8() - m.athletes.length} athlete${N8() - m.athletes.length > 1 ? 's' : ''} to go`) : '').join('')}
    ${m.region ? `<div data-act="teamgo" data-v="Region"><img class="face" src="${art(m.region.name, 'f_auto,q_auto,w_240,c_limit')}" width="45" height="30" alt=""><span>Region</span><small>${esc(m.region.name)}</small></div>` : slot('Region')}
    ${m.coach ? `<div data-act="teamgo" data-v="Coach"><img class="face" src="${coachUrl(m.coach, 240, colorOf(m))}" width="30" height="30" alt=""><span>Coach</span><small>${esc(m.coach.name)}</small></div>` : slot('Coach')}
    ${m.rules.map((r) => `<div data-act="teamgo" data-v="Rules"><i class="pp" style="background:var(--${r.favors})"></i><span>House rule</span><small>${esc(r.name)}</small></div>`).join('')}
    ${m.rules.length < 3 ? slot(`${3 - m.rules.length} rule${3 - m.rules.length > 1 ? 's' : ''} to go`) : ''}</div>${m.athletes.length ? '<button class="btn line sm" data-act="teamgo" data-v="Lineup" style="margin-top:10px">See my team\'s numbers together</button>' : ''}</div>`;
}
// The team's logo is its region's mark, shown whole beside the name; before a region is picked, the team color stands in.
const teamHead = (m) => `<div class="thead">${m.region ? `<img src="${art(m.region.name, 'f_auto,q_auto,w_200,c_limit')}" alt="">` : `<i style="background:${colorOf(m)}"></i>`}<b>${esc(m.name)}</b></div>`;
// What a manager is good at: four abilities, 1 to 6 at the start, set by the character (engine setManager). Shown on the
// start screen for the character you tapped, and on Team → Manager and Rules for the one you run with.
const MGR = [['scouting', 'Scouting', (t) => `${3 + Math.floor(abilities(t).scouting / 2)} looks at a rookie before a draft`], ['dealing', 'Dealing', (t) => `keeping someone costs ${dealOff(t)} less cap`], ['plan', 'Game plan', (t) => (planSees(t) ? `see ${planSees(t)} of their five in the playoffs` : 'at 3: see one of their five in the playoffs')], ['development', 'Development', (t) => `a Focus on ${workSlots(t)} athlete${workSlots(t) > 1 ? 's' : ''} each stretch`]];
const mgrOf = (ch) => { const t = {}; setManager(t, ch); return t; };
const mgrBest = (t) => [...MGR].sort((a, b) => abilities(t)[b[0]] - abilities(t)[a[0]])[0];
const managerCard = (t, head = 'You, the manager') => `<div class="card"><div class="eye"><span>${head}</span><span>each gains 1 a season</span></div>${t.character ? `<div style="display:flex;gap:12px;align-items:center;margin-bottom:10px"><img src="${t.character.portrait.replace('w_640', 'w_200')}" alt="" style="width:64px;height:64px;border-radius:16px;object-fit:cover;background:#eceae3"><div><b style="font-size:18px">${esc(t.character.name)}</b><div class="dim sm-t">Best at ${mgrBest(t)[1]}</div></div></div>` : ''}${MGR.map(([k, n, line]) => `<div class="at" style="--c:var(--ink);grid-template-columns:96px 1fr 24px"><span class="n">${n}</span><div><div class="track"><u style="width:${abilities(t)[k] * 10}%"></u></div><div class="dim" style="font-size:11.5px;margin-top:3px">${line(t)}</div></div><b class="num rt">${abilities(t)[k]}</b></div>`).join('')}</div>`;
// Sorts beside the six attributes (Miles 2026-12-29): the first tap is the one you usually want, tapping it again turns it around.
const XTRA = { age: ['Age', 'Youngest', 'Oldest', 'Youngest first', 'Oldest first'], overall: ['Overall', 'Overall: high', 'Overall: low', 'Highest overall first', 'Lowest overall first'], price: ['Price', 'Price: low', 'Price: high', 'Cheapest first', 'Most expensive first'], potential: ['Potential', 'Potential: high', 'Potential: low', 'Highest potential first', 'Lowest potential first'] };
// What everyone may see of an unscouted athlete's potential: a range 12 wide (the same one the athlete's card shows).
const potLow = (a) => a.potential - ([...a.id].reduce((x, c) => (x * 31 + c.charCodeAt(0)) >>> 0, 7) % 13);
// "Drafted round 2, pick 17 · season 1". Athletes taken before this was kept are read from this season's pick list.
const gotOf = (a) => a.got || (() => { const t = (L.taken || []).find((x) => x.id === a.id); return t ? { season: L.season, pick: t.n, round: Math.floor((t.n - 1) / L.teams.length) + 1, by: t.team } : null; })();
const gotLine = (a) => { const g = gotOf(a); if (!g) return ''; const who = g.by === me().id ? '' : ` by ${esc(team(g.by)?.name || 'another team')}`; return g.signed ? `Signed as a free agent${who} · season ${g.season}` : `Drafted${who} · round ${g.round}, pick ${g.pick} · season ${g.season}`; };
const fullNow = () => Object.values(needs(me())).every((n) => !n);
// Five athletes as ONE team: each number on their own (dark) and what playing together adds (light), and the chance to win
// when there is a game to play. st = the game's setting, or null while fewer than five are picked.
// An athlete's six numbers after a floor's changes (what a region adds or takes away for everyone playing there).
const onFloor = (a, st) => { const v = { ...a }; for (const k of ATTRS) v[k] = a[k] + (st?.floor?.[k] || 0); return v; };
// One row a number: the athletes alone, together, and the multiplier between the two (Miles 2026-12-30: "is my team this because
// it's multiplied, or are they just actually skilled").
const numberRows = (mine, tg) => { const avg = (list, k) => list.reduce((x, a) => x + a[k], 0) / Math.max(1, list.length);
  return ATTRS.map((k) => { const a0 = avg(mine, k), a1 = avg(tg, k), x = a0 ? a1 / a0 : 1; return `<div class="at" style="--c:var(--${k});grid-template-columns:88px 1fr 112px"><span class="n">${W[k]}</span><div class="track"><i style="width:${Math.min(100, Math.max(a0, a1))}%"></i><u style="width:${Math.min(100, Math.min(a0, a1))}%"></u></div><span class="v num"><span class="dim">${Math.round(a0)} →</span> <b class="${a1 > a0 + 0.5 ? 'up' : a1 < a0 - 0.5 ? 'down' : ''}">${Math.round(a1)}</b> <span class="${x > 1.004 ? 'up' : x < 0.996 ? 'down' : 'dim'}" style="font-size:11.5px">×${x.toFixed(2)}</span></span></div>`; }).join(''); };
// Before there are five: everyone you have so far, as one team (Miles 2026-12-30: "see my lineup before I have all 5").
function teamSoFar(m) {
  if (!m.athletes.length) return '<div class="card dim">Nobody yet. Your team numbers show here from your first athlete.</div>';
  const list = coached(m, m.athletes), tg = totals(list, { floor: m.region?.floor || {} });
  return `<div class="card"><div class="eye"><span>Your team so far</span><span>${list.length} athlete${list.length > 1 ? 's' : ''}</span></div><div class="dim sm-t" style="margin-bottom:8px">Everyone you have, playing together${m.region ? ' on your floor' : ''}. Dark: on their own. Light: together.</div>${numberRows(list, tg)}<div class="dim sm-t" style="margin-top:6px">× is how much playing together multiplies each number. With five or more you can try lineups here.</div></div>
  <div class="card"><div class="eye"><span>Your athletes</span><span>overall</span></div>${m.athletes.map((a) => { const t = tg.find((x) => x.id === a.id); return `<button class="r" style="grid-template-columns:auto 1fr auto 44px" data-act="athlete" data-v="${a.id}">${face(a, 36)}<div><b>${esc(a.name)}</b><small>${kindOf(a)} · ${a.age}</small></div>${eq(t || a)}<b class="num rt"><span class="dim" style="font-weight:500">${overall(a)}→</span>${Math.round(ATTRS.reduce((x, k) => x + t[k], 0) / 6)}</b></button>`; }).join('')}</div>`;
}
function fiveCard(mine, st, ch, isBest, bestAct, note = '') {
  const tg = st ? totals(mine, { floor: st.floor }) : null, avg = (list, k) => list.reduce((x, a) => x + a[k], 0) / list.length;
  return `<div class="card"><div class="eye"><span>Your five as a team</span><span>${isBest ? 'best five' : 'your pick'}</span></div>
    ${tg ? `<div style="display:flex;justify-content:space-between;align-items:flex-end;margin-bottom:8px"><div class="dim sm-t" style="max-width:${ch == null ? 100 : 62}%">Dark: the five on their own. Light: what playing together adds, from teammates, your coach and this floor.${ch == null ? '' : ' The number on the right: we play this exact game 200 times and count how often you win.'}</div>${ch == null ? '' : `<div class="rt"><div class="big" style="font-size:30px">${ch}<span style="font-size:15px"> of 100</span></div><div class="cap">games like this, won</div></div>`}</div>
    ${numberRows(mine, tg)}<div class="dim sm-t" style="margin-top:6px">× is how much playing together multiplies each number. Above 1.00 the team lifts it; below, it drags it.</div>` : `<div class="dim sm-t">Pick ${5 - mine.length} more to see how they play together.</div>`}
    ${note}${isBest ? '' : `<button class="btn line sm" data-act="${bestAct}" style="margin-top:10px">Use the best five</button>`}</div>`;
}
// Team → Lineup (Miles 2026-12-29: "a lineup view that shows the full lineup and allows you to switch who is in it to see what
// changes"). The season plays your best five by itself, so this is a place to try fives, not a setting: swap anyone and the
// team's six numbers and the chance to win the next game move. Each athlete in the five shows their own numbers with teammates in.
function lineupView(m) {
  if (m.athletes.length < N5()) return teamSoFar(m);
  const si = L.phase === 'season' && m.region ? stretchNow() : -1, rounds = si >= 0 ? schedule(L.teams.map((t) => t.id)).slice(L.round, stretchSpan()[1]) : [];
  const next = rounds.map((r) => r.find((g) => g.includes(m.id))).filter(Boolean).map(([h, a]) => ({ opp: team(h === m.id ? a : h), host: team(h), away: team(a) }))[0];
  const at = ui.lineAt === 'neutral' ? 'neutral' : 'home';
  const st = at === 'next' ? settingOf(next.host, next.away) : at === 'home' ? { floor: m.region?.floor || {}, rules: m.region && m.home ? { [m.home[0]]: true, [m.home[1]]: true } : {}, coach: m.coach } : { floor: {}, rules: {} };
  const bestIds = pickFive(coached(m, m.athletes), st).map((a) => a.id);
  if (ui.line && ui.line.some((id) => !m.athletes.some((a) => a.id === id))) ui.line = null;   // someone left the team
  const kept = lineupOf(m), broke = !kept && Array.isArray(m.lineup), sel = ui.line ||= [...(kept || bestIds)], same = kept && sel.length === N5() && sel.every((id) => kept.includes(id)), isBest = sel.length === N5() && sel.every((id) => bestIds.includes(id));
  const mine = fiveOf(m, sel), tg = sel.length === N5() ? totals(mine, { floor: st.floor }) : [], arm = L.sport === 'diamond' && sel.length ? throwerOf(sel.map((id) => m.athletes.find((a) => a.id === id))).id : null;
  const odds = (five) => { const o = pickFive(coached(next.opp, next.opp.athletes), st); return Math.round((next.host.id === m.id ? winChance(five, o, st, 7, 200) : 1 - winChance(o, five, st, 7, 200)) * 100); };
  const ch = at === 'next' && sel.length === N5() ? odds(mine) : null, bestCh = at === 'next' && !isBest && sel.length === N5() ? odds(fiveOf(m, bestIds)) : null;
  return `<div class="card dark"><b style="font-size:16px">${kept ? 'Your lineup plays every game' : 'The game picks your best five'}</b><div class="dim sm-t" style="margin-top:3px">${kept ? 'These five start every season game until you change them. Athletes who play are judged on what they do, so this is how you bring someone along.' : broke ? 'Someone in the lineup you set has left, so the game is picking again. Set a new five to take it back.' : 'Each game, the best five for that floor. Tap athletes below to build your own five, then set it to play every game.'}</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:11px">${same ? '<span class="chip" style="background:rgba(255,255,255,.16);color:#fff">This is your lineup</span>' : `<button class="btn sm" style="background:#fff;color:var(--ink)" data-act="lineset" ${sel.length === N5() ? '' : 'disabled'}>${sel.length === N5() ? 'Play this five every game' : `Choose ${N5() - sel.length} more`}</button>`}${kept || broke ? '<button class="btn sm" style="background:rgba(255,255,255,.16)" data-act="lineauto">Let the game pick</button>' : ''}</div>
    <div class="dim sm-t" style="margin-top:9px">A game against another person still uses the five you choose for that game. The playoffs ask you each game.</div></div>
  <div class="seg">${[['home', 'Home floor'], ['neutral', 'Neutral floor']].map(([k, n]) => `<button class="${at === k ? 'on' : ''}" data-act="lineat" data-v="${k}">${n}</button>`).join('')}</div>
  <div class="card" style="padding:10px 14px"><div class="dim sm-t">${at === 'next' ? `Your next game, at ${esc(next.host.region.name)}.` : at === 'home' ? `Your floor, ${esc(m.region?.name || '')}, with your two home rules.` : 'A plain floor that changes nothing, to see the athletes as they are.'}</div>${at !== 'neutral' && Object.keys(st.floor || {}).length ? `<div class="chips" style="margin-top:7px">${floorChips({ floor: st.floor })}</div>` : ''}</div>
  ${fiveCard(mine, sel.length === N5() ? st : null, ch, isBest, 'bestline', bestCh == null ? '' : `<div class="dim sm-t" style="margin-top:8px">Your best five wins about <b class="num" style="color:var(--ink)">${bestCh} of 100</b>. This five: <b class="num ${ch > bestCh ? 'up' : ch < bestCh ? 'down' : ''}">${ch} of 100</b>.</div>`)}
  <div class="card"><div class="eye"><span>Your ${m.athletes.length} athletes · tap to swap</span><span>${sel.length} of ${N5()} in</span></div>
  ${[...m.athletes].sort((a, b) => sel.includes(b.id) - sel.includes(a.id)).map((a) => { const on = sel.includes(a.id), t = tg.find((x) => x.id === a.id), full = !on && sel.length >= N5();
    return `<button class="r" style="grid-template-columns:22px 1fr auto 44px;${on ? '' : 'opacity:.55'}" data-act="ltog" data-v="${a.id}"><span class="rank" style="${on ? 'background:var(--ink);color:#fff' : ''}">${a.id === arm ? 'P' : on ? '✓' : ''}</span><div style="display:flex;gap:10px;align-items:center">${face(a, 36)}<div><b>${esc(a.name)}</b><small>${kindOf(a)} · ${a.id === arm ? 'plays · throws' : on ? 'plays' : full ? 'sits · take someone out first' : 'sits'}</small></div></div>${eq(t || onFloor(a, st))}<b class="num rt">${t ? `<span class="dim" style="font-weight:500">${overall(a)}→</span>${Math.round(ATTRS.reduce((x, k) => x + t[k], 0) / 6)}` : overall(a)}</b></button>`; }).join('')}
  <div class="dim sm-t" style="margin-top:9px">For the ones playing, the bars and the second number count their teammates in.${arm ? ' <b style="color:var(--ink)">P</b> throws: the best Throwing of the ones you play. Nobody else has a set place.' : ''}</div></div>`;
}
// The trading board: say you are open to trading something you hold (Miles 2026-12-30).
const onBlock = (c) => blockOf(L, me()).includes(c.id);
const blockBtn = (c) => `<button class="btn line sm" data-act="block" data-v="${c.id}" style="margin-top:12px">${onBlock(c) ? 'On the trading board. Take it off' : 'Put on the trading board'}</button>`;
// How a coach develops (Miles 2026-12-30: "make them kind of like players... I want to see exactly how coaches and regions can be developed").
const coachGrowth = (c, m) => { if (!SYSTEMS[c.system] || !c.cat) return ''; const lv = confOf(c), left = COACH_SHIFT - (c.moved || 0), can = m && m.shift > 0 && left > 0 && (L.round >= 22 || L.phase !== 'season'), most = Math.min(m?.shift || 0, left, COACH_SHIFT);
  return `<div class="eye"><span>What your five gets</span><span>every game, home and away</span></div>
    ${coachX(c).map(([k, x, n]) => `<div class="at" style="--c:var(--${k});grid-template-columns:96px 1fr 30px 58px"><span class="n">${W[k]}</span><div class="track"><u style="width:${n * 10}%"></u></div><span class="num dim rt">${n}</span><b class="num rt">${xOf(x)}</b></div>`).join('')}
    <div class="dim sm-t" style="margin-top:6px">Six numbers, 0 to 10. Each point is half a percent on that total for your whole five, times confidence.</div>
    <div class="eye" style="margin-top:14px"><span>Confidence</span><span>${CONF_WORDS[lv]}${c.last ? ` · ${c.last > 0 ? '+' : '−'}${Math.abs(c.last)} last season` : ''}</span></div>
    <div class="conf"><i style="left:${c.conf ?? 50}%"></i></div><div class="conf-w"><span class="${lv === 0 ? 'on' : ''}">Low · half</span><span class="${lv === 1 ? 'on' : ''}">Steady · in full</span><span class="${lv === 2 ? 'on' : ''}">High · half again</span></div>
    <div class="dim sm-t" style="margin:6px 0 4px">Confidence follows how this coach's time with you is going. It sets how much the six numbers count, and how hard the ${sysOf(c.system).name} system works ${pips(lv + 1)}</div>
    ${[['A winning record', 'up'], ['A losing record', 'down'], ['Missing the playoffs', '−3'], ['A round or two · the final · the title', '+1 · +4 · +8'], ['All of that, in one season', '12 at most'], ['A summer clinic · 2 cap', '+10'], ['Joining a new franchise', 'back to Steady']].map(([t, n]) => `<div class="r" style="grid-template-columns:1fr auto;padding:6px 0"><span class="sm-t">${t}</span><b class="num">${n}</b></div>`).join('')}
    <div class="eye" style="margin-top:14px"><span>Move the six numbers</span><span>${left} of ${COACH_SHIFT} moves left this season</span></div>
    ${can ? `<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">Move <select id="cn">${Array.from({ length: most }, (_, n) => `<option value="${n + 1}">${n + 1}</option>`).join('')}</select> from <select id="cf">${ATTRS.filter((k) => c.cat[k] > 0).map((k, i, l) => `<option value="${k}" ${k === (l.find((x) => x !== c.favors) || l[0]) ? 'selected' : ''}>${W[k]} ${c.cat[k]}</option>`).join('')}</select> to <select id="ct">${ATTRS.map((k) => `<option value="${k}" ${k === c.favors ? 'selected' : ''}>${W[k]} ${c.cat[k]}</option>`).join('')}</select><button class="btn sm" data-act="cshift">Move</button></div><div class="dim sm-t" style="margin-top:6px">Uses your Shift points, the same ones athletes use. You have ${m.shift}.</div>` : `<div class="dim sm-t">${!m ? '' : left < 1 ? 'All 10 moves are used this season.' : m.shift < 1 ? 'A Shift point moves 1 from one number to another. Win by 5 or more to earn them.' : 'Shift points are spent when the regular season ends.'}</div>`}
    <div class="dim sm-t" style="margin-top:10px">${c.years ? `${c.years} season${c.years > 1 ? 's' : ''} coached · ${c.wins || 0} wins. ` : ''}A coach with a franchise never retires. One nobody signs for three seasons does, and a new coach arrives.</div>`; };
// A region's three tracks: where each is, what the next step gives and costs. pick = the track chosen this summer (the summer screen).
const regionGrowth = (g, pick) => `<div class="eye" style="margin-top:14px"><span>How ${esc(g.name)} develops</span><span>${upgradesLeft(g)} of 3 upgrades left</span></div>
    ${regionTracks(g).map((t) => { const can = pick !== undefined && t.next && upgradesLeft(g) > 0, on = pick === t.id; return `<${can ? `button data-act="dev" data-v="${t.id}"` : 'div'} class="r" style="grid-template-columns:1fr auto;${can ? 'width:100%;text-align:left' : ''}"><div><b>${t.name}</b> ${pips(t.step)}<small>Now: ${esc(t.now.replace(/^(\w)/, (x) => x.toUpperCase()))}</small><small>${t.next ? `Next: ${esc(t.next)}` : 'As far as it goes'}</small></div>${t.next ? `<span class="chip ${on ? 'f' : ''}" style="--c:var(--ink)">${on ? 'Chosen' : t.cost + ' cap'}</span>` : ''}</${can ? 'button' : 'div'}>`; }).join('')}`;
const teamSeg = () => `<div class="seg">${['Athletes', 'Lineup', 'Region', 'Coach', 'Manager'].map((v) => `<button class="${ui.teamView === v ? 'on' : ''}" data-act="teamview" data-v="${v}">${v}</button>`).join('')}</div>`;
function teamExtra(m) {
  const none = (t) => `<div class="card dim">${t}</div>`;
  if (ui.teamView === 'Manager') return managerCard(m) + `<div class="card">${colorCard(colorOf(m), 'tap to change it')}</div>`;
  if (ui.teamView === 'Lineup') return lineupView(m);
  if (ui.teamView === 'Rules') return m.rules.length ? `<div class="card"><div class="eye"><span>House rules</span><span>${m.rules.length} of 3</span></div>${m.rules.map((r) => `<div class="r" style="grid-template-columns:auto 1fr"><i class="pp" style="background:var(--${r.favors})"></i><div><b>${esc(r.name)}</b><small>${esc(r.line)} · ${(m.home || []).includes(r.rule) ? 'at home' : m.away === r.rule ? 'away' : 'not in use'}</small></div></div>`).join('')}<div class="dim sm-t" style="margin-top:8px">Two are in force at your home games, one when you travel.</div></div>` : none('No house rules yet.');
  if (ui.teamView === 'Region') return m.region ? `<div class="card"><img src="${art(m.region.name, 'f_auto,q_auto,w_700,c_limit')}" alt="" style="width:100%;border-radius:14px;display:block;margin-bottom:10px"><b style="font-size:18px">${esc(m.region.name)}</b><div class="seg" style="margin:10px 0 0">${[['', 'What it does'], ['grow', 'How it grows']].map(([k, n]) => `<button class="${(ui.regView || '') === k ? 'on' : ''}" data-act="regview" data-v="${k}">${n}</button>`).join('')}</div>${ui.regView === 'grow' ? '' : (() => { const g = m.region, row = (k, title, sub, val, cls) => `<div class="r" style="grid-template-columns:auto 1fr auto"><i class="pp" style="background:var(--${k})"></i><div><b>${title}</b><small>${sub}</small></div><b class="num ${cls}">${val}</b></div>`;
      return `<div class="eye" style="margin-top:12px"><span>What ${esc(g.name)} does</span><span>four things</span></div>` + row('ink', `Crowd · ${g.crowd}`, 'Your five only, at your home games', `+${{ quiet: 1, loud: 2, fierce: 3 }[g.crowd]} every number`, 'up')
        + Object.entries(g.floor).sort((x, y) => y[1] - x[1]).map(([k, n]) => row(k, `At home, ${k === 'athleticism' && lens() ? 'every number' : W[k]} counts for ${n > 0 ? 'more' : 'less'}`, n > 0 ? 'For both teams. The team that is better at it gains.' : 'For both teams. A team that is weak at it loses less.', floorSay(k, n), n > 0 ? 'up' : 'down')).join('')
        + row(g.trains, `Training room · ${W[g.trains]}`, `+${Math.round(trainBoost(g) * 100)}% chance to gain ${W[g.trains]}, 3 times a season`, `+${Math.round(trainBoost(g) * 100)}%`, 'up'); })()}${ui.regView !== 'grow' ? '' : regionGrowth(m.region) + `<div class="dim sm-t" style="margin-top:8px">One change a summer, on the Summer screen. A region holds three upgrades: the first costs 1 cap, the second 2, the third 3, and a training room step is always 1. That cap joins the region's cost every year. Or reroll the floor plus, the floor minus or the training room to a new attribute at random: 3 cap for one season, and it stays. Computer teams develop theirs too.</div>`}${blockBtn(m.region)}</div>` : none('No region yet.');
  if (ui.teamView === 'Coach') return m.coach ? `<div class="seg">${[['', 'Your coach'], ['plan', 'Game plan']].map(([k, n]) => `<button class="${(ui.coachView || '') === k ? 'on' : ''}" data-act="coachview" data-v="${k}">${n}</button>`).join('')}</div>${ui.coachView === 'plan' ? strategyCard(m) + planCard(m) : `<div class="card"><div style="display:grid;grid-template-columns:auto 1fr;gap:14px;align-items:center;margin-bottom:12px"><img class="face" src="${coachUrl(m.coach, 240, colorOf(m))}" width="104" height="104" alt=""><div><div class="eye" style="margin-bottom:4px"><span>Head coach</span><span>${m.coach.seasons ? m.coach.seasons + ' left' : ''}</span></div><b style="font-size:19px">${esc(m.coach.name)}</b>${coachLine(m.coach)}</div></div>${coachGrowth(m.coach, m)}${blockBtn(m.coach)}</div>`}` : none('No head coach yet.');
  return '';
}
function draftScreen() {
  const free = L.phase !== 'draft', waiting = !free && L.draft.started === false, t = free ? null : onClock(L), mine = free ? L.phase === 'season' : !waiting && t && t.you, m = me(), need = needs(m), left = capNow() - spent(m);
  const closed = L.phase === 'playoffs' || (L.phase === 'season' && L.round >= TRADE_DEADLINE);
  // Who shows in the list. In a draft: everyone, rookies, veterans. Outside it (the Trade tab): the waiver wire, its rookies,
  // athletes on other teams, and the trading board (what franchises say they are open to trading).
  const pools = free ? [['board', 'Waivers'], ['rookies', 'Rookies'], ['teams', 'Active'], ['block', 'Trade board']] : [['board', 'All'], ['rookies', 'Rookies'], ['vets', 'Veterans']];
  const pool = pools.some(([k]) => k === ui.pool) ? ui.pool : free && L.phase !== 'season' ? 'teams' : 'board', bk = ui.bkind || 'athlete', kind = pool === 'board' ? ui.kind : pool === 'block' && bk !== 'athlete' ? 'held' : 'athlete', held = pool === 'teams' || pool === 'block';
  const ownerT = (c) => L.teams.find((x) => assetsOf(L, x).some((y) => y.id === c.id));
  const needText = Object.entries(need).filter(([, n]) => n).map(([k, n]) => `${n} ${k === 'athlete' ? 'athlete' : k === 'rule' ? 'house rule' : k}${n > 1 && k !== 'coach' && k !== 'region' ? 's' : ''}`).join(' · ') || 'Nothing. Your franchise is full.';
  // two ways to look for an athlete: what they are good at themselves, or what they make teammates better at
  const lift = (c) => (knows(L, m, c) ? ATTRS.reduce((x, k) => (c.gives[k] === ui.sort ? x * multiplier(c[k]) : x), 1) : 0), xs = { age: (c) => -c.age, overall: (c) => overall(knows(L, m, c) ? c : mid(c)), price: (c) => -priceOf(L, c), potential: (c) => (knows(L, m, c) ? c.potential : potLow(c) + 6) }, rank = (c) => (ui.old ? -1 : 1) * (xs[ui.sort] ? xs[ui.sort](c) : ui.by === 'lift' ? lift(c) : c[ui.sort]);   // Age: youngest first, tap it again for oldest first
  const fits = (c) => (free && !held && cannotTake(L, m, c) ? 1 : 0);   // signing a free agent: the ones you can afford come first
  const src = pool === 'teams' ? L.teams.filter((x) => x.id !== m.id).flatMap((x) => x.athletes) : pool === 'block' ? L.teams.flatMap((x) => blockOf(L, x).map((id) => assetsOf(L, x).find((c) => c.id === id))).filter((c) => c && c.kind === bk)
    : L.board.filter((c) => c.kind === kind && (pool !== 'rookies' || c.rookie) && (pool !== 'vets' || !c.rookie));
  const list = src.sort((a, b) => fits(a) - fits(b) || (a.kind === 'athlete' ? 0 : 1) - (b.kind === 'athlete' ? 0 : 1) || (a.kind === 'athlete' && b.kind === 'athlete' ? rank(b) - rank(a) : a.name.localeCompare(b.name))).slice(0, 40);
  ui.listIds = list.filter((c) => c.kind === 'athlete').map((c) => c.id);   // the athlete card steps through this list
  const place = waiting ? L.draft.order.findIndex((id) => pickOwner(L, pickId(1, id)) === m.id) + 1 : 0, wv = ['Order', 'Setup', 'Invite', 'Athletes'].includes(ui.waitView) && (ui.waitView !== 'Invite' || L.shared) ? ui.waitView : 'Order';
  const setRows = [['autoAll', 'Auto-draft', [[0, 'Each chooses'], [1, 'Everyone']]], ['order', 'Draft order', [['snake', 'Snake'], ['straight', 'Same order']]], ['seconds', 'Time per pick', [[30, '30 s'], [60, '60 s'], [90, '90 s'], [0, 'No limit']]], ['cap', 'Cap', [[100, '100'], [120, '120'], [140, '140']]], ['series', 'Playoff rounds', [[1, '1 game'], [3, 'Best of 3'], [7, 'Best of 7']]]];
  const setNow = (k) => (k === 'autoAll' ? +!!L.set?.autoAll : k === 'order' ? (L.draft.snake ? 'snake' : 'straight') : k === 'seconds' ? secs() : k === 'cap' ? capNow() : seriesOf());
  const order = () => `<div class="card dark c"><b style="font-size:17px">${sportsIn().length > 1 ? SPORTS[L.sport || 'hoops'].name + ' draft' : 'The draft'} has not started</b><div class="dim sm-t" style="margin:4px 0 11px">${place ? `You pick ${place}${['st', 'nd', 'rd'][place - 1] || 'th'} in round 1.` : 'You have no pick in round 1.'} Nobody picks until it starts.</div>${isHost() ? `<button class="btn hot" data-act="begin">${L.set?.autoAll ? 'Run the draft' : 'Start the draft'}</button>` : '<div class="dim">The host starts the draft.</div>'}</div>
    <div class="seg">${['Order', 'Setup', ...(L.shared ? ['Invite'] : []), 'Athletes'].map((v) => `<button class="${wv === v ? 'on' : ''}" data-act="waitview" data-v="${v}">${v}</button>`).join('')}</div>
    ${wv === 'Order' ? `<div class="card"><div class="eye"><span>Draft order</span><span>${L.season === 1 ? (L.draft.snake ? 'turns around each round' : 'the same every round') : 'from the lottery'}</span></div>${L.draft.order.map((id, i) => { const h = team(pickOwner(L, pickId(1, id))); return `<div class="slot"><span class="rank">${i + 1}</span><b>${esc(h.name)}</b><span class="dim sm-t">${h.id === m.id ? 'you' : h.id !== id ? 'pick from ' + esc(team(id).name) : human(h) ? esc(ownerOf(h)) : ''}</span></div>`; }).join('')}</div>` : ''}
    ${wv === 'Setup' ? `<div class="card"><div class="eye"><span>How this draft works</span><span>${isHost() ? 'you set it' : 'the host sets it'}</span></div>${setRows.filter(([k]) => (k !== 'order' || L.season === 1) && (k !== 'seconds' || (!L.set?.autoAll && !apart()))).map(([k, label, opts]) => `<div class="setrow"><span>${label}</span>${isHost() ? `<div class="seg">${opts.map(([v, n]) => `<button class="${String(setNow(k)) === String(v) ? 'on' : ''}" data-act="lset" data-v="${k}:${v}">${n}</button>`).join('')}</div>` : `<b style="margin-bottom:9px">${(opts.find(([v]) => String(v) === String(setNow(k))) || [0, ''])[1]}</b>`}</div>`).join('')}<div class="dim sm-t">${L.set?.autoAll ? 'Every team is picked for it the moment the draft starts. Nobody waits.' : 'These can change until the draft starts.'}</div></div>
    <div class="card"><div class="eye"><span>Your picks</span><span>only you</span></div>${L.set?.autoAll ? '<div class="setrow"><span>How my team is picked</span></div>' : `<div class="setrow"><span>Auto-draft my team</span><div class="seg">${[[0, 'Off'], [1, 'On']].map(([v, n]) => `<button class="${+!!m.auto === v ? 'on' : ''}" data-act="autoset" data-v="${v}">${n}</button>`).join('')}</div></div>`}${m.auto || L.set?.autoAll ? `<div class="seg" style="margin:0">${[['', 'Balanced'], ['now', 'Win now'], ['young', 'Build young']].map(([k, n]) => `<button class="${(m.autoPlan || '') === k ? 'on' : ''}" data-act="autoplan" data-v="${k}">${n}</button>`).join('')}</div>` : ''}</div>` : ''}
    ${wv === 'Invite' ? inviteCard() + tvBtn() + onlineCard() : ''}`;
  const pct = noLimit() ? 100 : Math.min(100, Math.round((ui.clock / secs()) * 100));
  if (!free && fullNow()) return `<div class="top"><b>Draft</b><span>Season ${L.season} · pick ${L.draft.pick + 1}</span></div>
  ${waiting ? order() : ''}<div class="card c"><b style="font-size:17px">${waiting ? 'Your franchise is already full' : "You're done drafting"}</b><div class="dim sm-t" style="margin:5px 0 10px">${waiting ? 'The others draft once it starts.' : `Your franchise is full. ${t ? esc(t.name) + ' is picking; the others are finishing up.' : ''}`}</div><button class="btn sm" data-act="teamgo" data-v="Athletes">See my team</button>${isHost() && !waiting ? ' <button class="btn line sm" data-act="skip">Finish the draft now</button>' : ''}</div>${picksCard()}`;
  if (waiting && wv !== 'Athletes') return `<div class="top"><b>Draft</b><span>Season ${L.season}<br>not started yet</span></div>${order()}`;
  return `<div class="top"><b>${free ? 'Trade' : 'Draft'}</b><span>${free ? (L.phase === 'season' ? 'Sign from the waiver wire<br>or trade with a team' : 'Signing opens when the season starts') : waiting ? `Season ${L.season}<br>not started yet` : `Season ${L.season} · pick ${L.draft.pick + 1}<br>${mine ? 'You are up' : t ? esc(t.name) + ' is picking' : ''}`}</span></div>${waiting ? order() : ''}${free && closed ? '<div class="card dim c">The trade deadline has passed. Trades open again after the playoffs.</div>' : ''}
  <div class="card" style="display:grid;grid-template-columns:56px 1fr;gap:12px;align-items:center">
    <div class="ring" id="ring" style="background:conic-gradient(var(--hot) ${mine && !free ? pct : 0}%,#e6e2d7 0)"><span id="clock">${free || (mine && noLimit()) ? '∞' : mine ? Math.floor(ui.clock / 60) + ':' + String(ui.clock % 60).padStart(2, '0') : '—'}</span></div>
    <div><div class="eye" style="margin-bottom:6px"><span>Cap left</span><span class="num">${one(left)} of ${capNow()}</span></div><div class="meter"><i style="width:${Math.round((spent(m) / capNow()) * 100)}%"></i></div><div class="dim sm-t" style="margin-top:6px">Need: ${needText}</div></div></div>
  ${held ? '' : `<div class="dim sm-t" style="margin:-4px 2px 10px">${looksLeft(L, m)} private look${looksLeft(L, m) === 1 ? '' : 's'} left. Open a rookie to use one.</div>`}
  ${!free && L.draft.pick === 0 && L.season === 1 && !ui.introDone ? `<div class="card dark"><b style="font-size:16px">How the draft works</b><div class="dim sm-t" style="margin-top:6px">Take 8 athletes, 1 region, 1 head coach and 3 house rules. Each kind has its own tab below. ${L.draft.snake ? 'The order turns around each round.' : 'The order is the same every round.'} ${noLimit() ? 'There is no clock.' : `You have ${secs()} seconds a pick, then the game picks for you.`}</div><button class="btn sm" style="margin-top:10px;background:#fff;color:var(--ink)" data-act="intro">Got it</button></div>` : ''}
  ${free ? '' : `<button class="btn sm ${m.auto ? '' : 'line'}" data-act="auto" style="margin:0 0 12px">${m.auto ? 'Auto-draft is on. Tap to pick myself' : 'Auto-draft my picks'}</button>${m.auto ? `<div class="seg" style="margin:0 0 6px">${[['', 'Balanced'], ['now', 'Win now'], ['young', 'Build young']].map(([k, n]) => `<button class="${(m.autoPlan || '') === k ? 'on' : ''}" data-act="autoplan" data-v="${k}">${n}</button>`).join('')}</div><div class="dim sm-t" style="margin:0 0 12px">${m.autoPlan === 'now' ? 'Takes the best athletes today, whatever their age.' : m.autoPlan === 'young' ? 'Takes athletes who can grow and have years left.' : 'Weighs today and what an athlete can become.'}</div>` : ''}` + myTeamCard() + picksCard()}
  ${mine || free || waiting ? '' : `<div class="card c"><b>${t ? esc(t.name) + ' is picking' : ''}</b><div class="dim sm-t" style="margin:4px 0 8px">${t ? esc(ownerOf(t)) : ''}</div></div>`}
  <div class="seg">${pools.map(([k, n]) => `<button class="${pool === k ? 'on' : ''}" data-act="pool" data-v="${k}">${n}</button>`).join('')}</div>
  ${pool === 'board' ? `<div class="seg">${[['athlete', 'Athletes'], ['region', 'Regions'], ['coach', 'Coaches'], ['rule', 'Rules']].map(([k, n]) => `<button class="${ui.kind === k ? 'on' : ''}" data-act="kind" data-v="${k}">${n}</button>`).join('')}</div>` : ''}
  ${pool === 'block' ? `<div class="seg">${[['athlete', 'Athletes'], ['region', 'Regions'], ['coach', 'Coaches']].map(([k, n]) => `<button class="${bk === k ? 'on' : ''}" data-act="bkind" data-v="${k}">${n}</button>`).join('')}</div>` : ''}
  ${kind === 'athlete' ? `<div class="seg" style="margin-bottom:8px"><button class="${ui.by === 'lift' || XTRA[ui.sort] ? '' : 'on'}" data-act="by" data-v="own">Good at</button><button class="${ui.by === 'lift' && !XTRA[ui.sort] ? 'on' : ''}" data-act="by" data-v="lift">Helps teammates</button></div><div class="chips" style="margin-bottom:11px">${ATTRS.map((k) => `<button class="chip ${ui.sort === k ? 'f' : 'o'}" style="--c:var(--${k})" data-act="sort" data-v="${k}">${W[k]}</button>`).join('')}${Object.entries(XTRA).map(([k, w]) => `<button class="chip ${ui.sort === k ? 'f' : 'o'}" style="--c:var(--ink)" data-act="sort" data-v="${k}">${ui.sort === k ? w[ui.old ? 2 : 1] : w[0]}</button>`).join('')}</div>` : ''}
  ${kind === 'region' ? (() => { const all = [...L.board.filter((c) => c.kind === 'region'), ...L.teams.map((t) => t.region).filter(Boolean)], gone = Object.fromEntries(L.teams.filter((t) => t.region).map((t) => [t.region.name, t.name]));
    const sel = all.find((g) => g.name === ui.region) || L.board.find((c) => c.kind === 'region') || all[0]; if (!sel) return ''; const no = cannotTake(L, m, sel);
    return mapView(all, sel.name, gone) + regionCard(sel, gone[sel.name] ? `<span class="chip">${esc(gone[sel.name])}</span>` : `<div class="dim sm-t" style="margin-bottom:6px;text-align:right">Costs <b class="num" style="color:var(--ink)">${one(priceOf(L, sel))}</b>${m.region ? '' : `<br>leaves you <b class="num" style="color:var(--ink)">${one(capNow() - spent(m) - priceOf(L, sel))}</b> of ${capNow()}`}</div><button class="btn sm" data-act="pick" data-v="${sel.id}" ${mine && !no ? '' : 'disabled'}>Pick</button>`); })() : ''}
  ${queueCard()}<div class="card" ${kind === 'region' ? 'hidden' : ''}>${kind === 'athlete' ? `<div class="eye"><span>${XTRA[ui.sort] ? XTRA[ui.sort][ui.old ? 4 : 3] : ui.by === 'lift' ? `Helps teammates' ${W[ui.sort]} ${ui.old ? 'least' : 'most'}` : `${W[ui.sort]}: ${ui.old ? 'lowest first' : 'highest first'}`}</span><span>tap again to reverse</span></div>` : ''}
  ${pool === 'block' ? '<div class="dim sm-t" style="margin-bottom:8px">What each franchise says it is open to trading. A computer team takes a little less for what it lists. Add your own from an athlete\'s card, or Team → Region or Coach.</div>' : ''}
  ${list.map((c) => { const T = held ? ownerT(c) : null, no = held ? null : cannotTake(L, m, c), b = held ? (T?.id === m.id ? '<span class="chip f" style="--c:var(--hot)">Yours</span>' : `<button class="btn sm" data-act="tradeget" data-v="${c.id}" ${closed ? 'disabled' : ''}>Trade</button>`) : (L.shared && L.phase === 'draft' && !mine && !free ? `<button class="btn sm ${(m.queue || []).includes(c.id) ? '' : 'line'}" data-act="q" data-v="${c.id}" ${no && !(m.queue || []).includes(c.id) ? 'disabled' : ''}>${(m.queue || []).includes(c.id) ? 'Lined up ' + ((m.queue || []).filter((id) => L.board.some((b2) => b2.id === id)).indexOf(c.id) + 1) : 'Line up'}</button>` : `<button class="btn sm" data-act="pick" data-v="${c.id}" ${mine && !no ? '' : 'disabled'}>${free ? 'Sign' : 'Pick'}</button>`);
    const kn = c.kind !== 'athlete' || knows(L, m, c), v = kn ? c : mid(c);
    return c.kind === 'athlete' ? `<div class="r dr"><button class="dl" data-act="athlete" data-v="${c.id}">${face(c, 52)}<div><b>${esc(c.name)}</b><small>${held ? esc(T?.name || '') : c.rookie ? '<b class="rk">Rookie</b>' : 'Free agent'} · ${kindOf(c)} · ${c.age}${held ? ` · ${c.seasons} left` : kn ? (c.rookie ? ' · looked at' : '') : ' · not scouted'}</small><div class="dm" style="${kn ? '' : 'opacity:.5'}">${eq(v)}<span><b class="num">${kn ? '' : '~'}${overall(v)}</b> overall</span><span><b class="num">${one(held ? c.paid ?? 0 : priceOf(L, c))}</b> ${held ? 'paid' : 'price'}</span>${ui.sort === 'potential' ? `<span><b class="num">${kn ? c.potential : potLow(c) + '–' + (potLow(c) + 12)}</b> can reach</span>` : ''}${ui.by === 'lift' ? `<span class="${lift(c) > 1.004 ? 'up' : lift(c) && lift(c) < 0.996 ? 'down' : ''}">${lift(c) ? '×' + lift(c).toFixed(2) : '?'}</span>` : ''}</div></div></button>${b}</div>`
      : `<div class="r" style="grid-template-columns:1fr">${kindCard(c, `<div class="num dim sm-t" style="margin-bottom:6px">${held ? esc(T?.name || '') : one(priceOf(L, c))}</div>${b}`)}</div>`; }).join('') || `<div class="dim c">${pool === 'block' ? (bk === 'athlete' ? 'No athletes are on the trading board yet.' : 'None of these are on the trading board yet.') : 'None here.'}</div>`}</div>`;
}

function lobbyScreen() {
  return `${leagueBar()}<div class="top"><b>League</b><span>Waiting for people</span></div>
  <div class="card dark c"><div class="cap" style="color:rgba(255,255,255,.6)">League code</div><b style="font-size:38px;letter-spacing:.18em">${SH.code}</b><div class="dim sm-t" style="margin-top:4px">Friends open jivelife.bestlifeventures.com/hoops and join with this code.</div><div style="display:flex;gap:8px;justify-content:center;margin-top:12px"><button class="btn sm hot" data-act="sharelink">Share the link</button>${copyBtn('background:rgba(255,255,255,.16)')}<button class="btn sm" style="background:rgba(255,255,255,.16)" data-act="qr">${ui.qr ? 'Hide QR' : 'QR code'}</button></div>${qrBox()}</div>
  <div class="card"><div class="eye"><span>Managers</span><span>${members.length} of 12</span></div>${members.map((x) => `<div class="r" style="grid-template-columns:1fr auto"><div><b>${esc(team(x.team_id)?.name || '')}</b><small>${esc(x.name)}</small></div>${x.team_id === L.host ? '<span class="chip">Host</span>' : ''}</div>`).join('')}<div class="dim sm-t" style="margin-top:9px">The computer runs every franchise nobody takes.</div></div>
  ${isHost() ? '<button class="btn hot" data-act="startdraft" style="margin-bottom:12px">Show the draft order</button>' : `<div class="card dim c">The host starts the draft.</div>`}${tvBtn()}`;
}
function offersCard() {
  const m = me(), hs = L.teams.filter((t) => t.human), list = (L.offers || []).filter((o) => o.status === 'offered' ? (o.to === m.id || o.from === m.id) : o.status === 'accepted'); if (!list.length) return '';
  return `<div class="card"><div class="eye"><span>Trades</span><span>${L.offers.some((o) => o.status === 'accepted') ? 'go through when the next games start' : ''}</span></div>${list.map((o) => { const out = hs.filter((t) => t.id !== o.from && t.id !== o.to), need = Math.ceil(out.length * 0.5), mineVote = o.stops.includes(m.id);
    return `<div class="r" style="grid-template-columns:1fr"><div><b>${esc(team(o.from).name)} ↔ ${esc(team(o.to).name)}</b><small>${esc(team(o.from).name)} gives: ${esc(o.giveNames.join(', ') || 'nothing')}${o.sweet ? ` + ${o.sweet} Shift` : ''}</small><small>${esc(team(o.to).name)} gives: ${esc(o.getNames.join(', ') || 'nothing')}</small>
      ${o.side >= 75 ? `<small class="down">One-sided: ${o.side}% goes one way.</small>` : ''}
      <div style="margin-top:8px;display:flex;gap:8px;align-items:center;flex-wrap:wrap">${o.status === 'offered' ? (o.to === m.id ? `<button class="btn sm hot" data-act="oaccept" data-v="${o.id}">Accept</button><button class="btn sm line" data-act="odecline" data-v="${o.id}">Decline</button>` : `<span class="chip">Waiting for ${esc(ownerOf(team(o.to)))}</span><button class="btn sm line" data-act="odecline" data-v="${o.id}">Take it back</button>`)
        : (o.from === m.id || o.to === m.id ? `<span class="chip">Agreed</span><button class="btn sm line" data-act="gshare" data-v="trade:${o.id}">Share to your group</button>` : `<button class="btn sm ${mineVote ? 'hot' : 'line'}" data-act="ostop" data-v="${o.id}">${mineVote ? 'You voted to stop it' : 'Vote to stop it'}</button>`) + `<span class="dim sm-t">${o.stops.length} of ${need} needed to stop it</span>`}</div></div></div>`; }).join('')}</div>`;
}
function paceRow() {
  if (!L.shared || L.phase === 'lobby') return ''; const a = apart();
  return `<div class="pace"><span><b>${a ? 'Playing apart' : 'Everyone is here'}</b> · ${a ? 'no timers, each on their own phone' : 'timers on, the host runs the games'}</span>${isHost() ? `<button data-act="pace">${a ? "We're all here" : 'Back to apart'}</button>` : ''}</div>`;
}
function wtCard() { const w = L.wt, m = me(); if (!w || !apart() || w.by === m.id || ![w.home, w.away].includes(m.id) || ui.wtOn === w.at || Date.now() - w.at > 4 * 60000 || !L.games[w.idx]) return '';
  return `<div class="card dark c"><b style="font-size:16px">${esc(ownerOf(team(w.by)))} is watching your game now</b><div class="dim sm-t" style="margin:4px 0 10px">Join and you both see the same game.</div><button class="btn sm" style="background:#fff;color:var(--ink)" data-act="wtjoin">Watch together</button></div>`; }
function waitCard() {
  const w = waitingOn(); if (!w.length) return ''; const m = me();
  return `<div class="card waitc"><div class="eye"><span>Waiting on</span><span>${w.some((x) => x.t.id !== m.id) ? 'tap a name to remind them' : ''}</span></div>${w.map(({ t, what }) => (t.id === m.id ? `<button class="r" style="grid-template-columns:1fr auto" data-act="tab" data-v="${L.phase === 'draft' ? 'Draft' : 'League'}"><div><b>You</b><small>${what}</small></div><span class="chip" style="background:var(--hot);color:#fff">Your turn</span></button>`
    : `<button class="r" style="grid-template-columns:1fr auto" data-act="nudge" data-v="${t.id}"><div><b>${esc(ownerOf(t))}</b><small>${esc(t.name)} · ${what}</small></div><span class="chip">Remind</span></button>${isHost() && apart() && waitedLong(t) ? `<button class="btn line sm" data-act="forthem" data-v="${t.id}" style="margin:2px 0 8px">Waited ${WAIT_DAYS} days. Let the computer choose for ${esc(ownerOf(t))}</button>` : ''}`)).join('')}${w.some((x) => x.t.id !== m.id) ? '<button class="btn line sm" data-act="gshare" data-v="wait" style="margin-top:8px">Share to your group</button>' : ''}</div>`;
}
// Apart, at a stop: what I set before the next games, and the one button that says I'm set.
function apartNow(i, left) {
  const m = me(), mine = isSet(m), rest = L.teams.filter((t) => t.human && !isSet(t) && t.id !== m.id), no = cannotPlay(L), po = i < 0, [, b] = stretchSpan(), ids = L.teams.map((t) => t.id);
  const vs = po || !L.set?.versus ? [] : Array.from({ length: b - L.round }, (_, k) => L.round + k).map((r) => { const g = (schedule(ids)[r] || []).find((x) => x.includes(m.id)), o = g && team(g[0] === m.id ? g[1] : g[0]); return o?.human ? { r, o } : null; }).filter(Boolean);
  return `<div class="dim sm-t" style="margin-bottom:10px">${po ? 'Spend Shift points on the Team tab first if you want. The playoffs start when every manager is set.' : `Set up for ${left > 1 ? `the next ${left} games` : 'the next game'}. They play when every manager is set. Nobody sees your lineup first.`}</div>
    ${po ? '' : `<button class="r" style="grid-template-columns:1fr auto" data-act="teamgo" data-v="Lineup"><div><b>Lineup</b><small>${lineupOf(m) ? 'Your set five plays every game.' : 'Your best five plays each game.'}</small></div><span class="chip">Change</span></button>`}
    ${vs.map(({ r, o }) => { const has = !!L.vsFives?.[m.id]?.[r]; return `<button class="r" style="grid-template-columns:1fr auto" data-act="vsopen" data-v="${r}"><div><b>Game ${r + 1} · against ${esc(ownerOf(o))}</b><small>${has ? 'Your five for this game is in.' : 'Your lineup plays unless you choose a five.'}</small></div><span class="chip">${has ? 'Change' : 'Choose'}</span></button>`; }).join('')}
    <button class="btn ${mine ? 'line' : 'hot'}" data-act="setme" style="margin-top:12px" ${no && !mine ? 'disabled' : ''}>${mine ? "You're set. Take it back" : "I'm set"}</button>
    <div class="dim sm-t c" style="margin-top:8px">${mine ? (rest.length ? `Waiting on ${rest.map((t) => esc(ownerOf(t))).join(', ')}. You can still change things.` : '') : rest.length ? `${rest.length} other manager${rest.length > 1 ? 's are' : ' is'} not set yet.` : 'Everyone else is set. The games play when you are.'}</div>
    ${no ? `<div class="dim sm-t c" style="margin-top:8px">${esc(no)} Sign a free agent on the Draft tab.</div>` : ''}${po ? '' : `<div class="dim sm-t c" style="margin-top:8px">${L.round >= TRADE_DEADLINE ? 'The trade deadline has passed. No trades in the last stretch.' : 'Trades close after the second stretch.'}</div>`}</div>`;
}
// Apart, after a stretch: my own games first, then the standings.
function gateScreen() {
  const n = unseen(), m = me(), all = myGames(), list = all.slice(-n), seen = ui.gw ||= {};
  return `${leagueBar()}<div class="top"><b>League</b><span>Season ${L.season} · ${L.round} of 22 played</span></div>
  <div class="card dark c"><b style="font-size:18px">Your ${n > 1 ? n + ' games are' : 'game is'} in</b><div class="dim sm-t" style="margin-top:4px">Watch ${n > 1 ? 'them' : 'it'} first, or go straight to the results.</div></div>
  <div class="card"><div class="eye"><span>Your games</span><span>watch to see the score</span></div>${list.map((g) => { const idx = L.games.indexOf(g), home = g.home === m.id, o = team(home ? g.away : g.home), won = (g.won === 'home') === home, sc = home ? g.score : [g.score[1], g.score[0]];
    return `<button class="r" style="grid-template-columns:1fr auto" data-act="gwatch" data-v="${idx}"><div><b>Game ${g.round + 1} · ${home ? 'vs' : 'at'} ${esc(o.name)}</b><small>${seen[idx] ? `${won ? 'Won' : 'Lost'} ${sc[0]}–${sc[1]}` : o.human ? `Against ${esc(ownerOf(o))}` : 'Tap to watch'}</small></div><span class="chip">${seen[idx] ? 'Again' : 'Watch'}</span></button>`; }).join('')}</div>
  <button class="btn hot" data-act="gdone">Show the results</button>`;
}
function leagueScreen() { const h0 = leagueBody(), h = L.shared && !ui.vs ? h0 + '<button class="jown" data-act="leave">Leave this league</button>' : h0, add = ui.vs ? '' : paceRow() + wtCard() + (unseen() > 0 ? '' : waitCard()), bar = '<button class="lgbar"', at = h.startsWith(bar) ? h.indexOf('</button>') + 9 : 0; return add ? h.slice(0, at) + add + h.slice(at) : h; }
function leagueBody() {
  if (L.phase === 'lobby') return lobbyScreen();
  // During a draft the league has no games yet: say so, and keep what belongs to the league within reach (Miles 2027-01-01: the League tab did nothing).
  if (L.phase === 'draft') { const d = L.draft, left = L.teams.reduce((n, t) => { const x = needs(t); return n + x.athlete + x.region + x.coach + x.rule; }, 0);
    return `${leagueBar()}<div class="top"><b>League</b><span>Season ${L.season} · the draft</span></div><div class="card dark"><b style="font-size:17px">${d.started === false ? 'The draft has not started' : 'The draft is on'}</b><div class="dim sm-t" style="margin-top:3px">${left} places still to fill across the league. Games begin when every team is full.</div><button class="btn sm" style="background:#fff;color:var(--ink);margin-top:11px" data-act="tab" data-v="Draft">Go to the draft</button></div>${L.shared ? inviteCard() : ''}${sportsCard()}${overallCard()}${tvBtn()}`; }
  // The league's sports sit at the foot of its home in every part of the year.
  if (L.phase === 'playoffs') return playoffScreen() + sportsCard();
  if (L.phase === 'summer') return summerScreen() + sportsCard();
  if (L.phase === 'lottery') return lotteryScreen() + sportsCard();
  if (ui.vs && L.phase === 'season') return vsScreen();
  if (unseen() > 0) return gateScreen();
  const table = standings(L), [sa, sb, i] = stretchSpan(), left = sb - L.round, m = me(), place = table.indexOf(m) + 1, games = myGames(), v = ui.lgView || 'Now';
    return `${leagueBar()}<div class="top"><b>League</b><span>Season ${L.season} · ${L.round} of 22 played</span></div>${lgSeg()}${toast ? `<div class="card dark c">${esc(toast)}</div>` : ''}${v === 'Now' ? `
  <div class="card"><div class="eye"><span>${i >= 0 ? `Next · ${left} game${left > 1 ? 's' : ''} in this stretch` : 'Regular season over'}</span><span>you are ${place}${['st', 'nd', 'rd'][place - 1] || 'th'}</span></div>
    ${apart() ? apartNow(i, left) : i >= 0 ? `<button class="btn hot" data-act="${isHost() ? 'play1' : 'play'}" ${cannotPlay(L) || !isHost() ? 'disabled' : ''}>${isHost() ? 'Sim next game' : 'The host plays the next games'}</button>${isHost() && toPerson() > 0 ? `<button class="btn line" data-act="simperson" style="margin-top:8px" ${cannotPlay(L) ? 'disabled' : ''}>${ui.simAsk === 'person' ? `Tap again: play ${toPerson()} game${toPerson() > 1 ? 's' : ''}` : 'Sim to the next game between two people'}</button>` : ''}${isHost() && 22 - L.round > 1 ? `<button class="btn line" data-act="skipseason" style="margin-top:8px" ${cannotPlay(L) ? 'disabled' : ''}>${ui.skipAsk ? `Tap again: play all ${22 - L.round} games left` : 'Sim all · to the end of the season'}</button>` : ''}<div class="dim sm-t c" style="margin-top:8px">Sim next game shows it on the court. ${toPerson() > 0 ? 'The second button stops before two people meet, so that game can be watched. ' : ''}Sim all plays every game left at once.</div><div class="dim sm-t c" style="margin-top:8px">${lineupOf(m) ? 'Your set lineup plays.' : 'The game puts your best five on the floor each game.'} Set your own on Team → Lineup. Athletes can change after any game.</div>${cannotPlay(L) ? `<div class="dim sm-t c" style="margin-top:8px">${esc(cannotPlay(L))} Sign a free agent on the Draft tab.</div>` : ''}<div class="dim sm-t c" style="margin-top:8px">${L.round >= TRADE_DEADLINE ? 'The trade deadline has passed.' : 'Trades close after the second stretch.'}</div>` : `<div class="dim sm-t" style="margin-bottom:10px">Spend Shift points on the Team tab first if you want. Then every franchise goes to the playoffs.</div><button class="btn hot" data-act="playoffs" ${isHost() ? '' : 'disabled'}>${isHost() ? 'Start the playoffs' : 'The host starts the playoffs'}</button>`}</div>
  ${vsCard()}${resultsCard(games, sa, i)}${seasonCard(games)}${sportsCard()}
  ${i >= 0 ? `<button class="card" style="all:unset;box-sizing:border-box;cursor:pointer;display:flex;justify-content:space-between;align-items:center;gap:10px;width:100%;background:var(--card);border:1px solid var(--line);border-radius:18px;padding:12px 14px;margin-bottom:11px" data-act="teamgo" data-v="Athletes"><div><b>Focus</b><div class="dim sm-t" style="margin-top:2px">${(m.focus || []).filter((f) => f?.id && m.athletes.some((x) => x.id === f.id)).map((f) => esc(m.athletes.find((x) => x.id === f.id).name.split(' ')[0]) + ' · ' + W[f.attr || 'scoring']).join(' · ') || 'Nobody yet. Choose who works on what.'}</div></div><span class="chip">Team</span></button>` : ''}
  ${L.growth?.changes?.length ? `<div class="card"><div class="eye"><span>Athlete changes · ${L.growth.round === L.round ? 'after the last game' : 'latest'}</span><span>${L.growth.changes.filter((c) => c.to > c.from).length} up · ${L.growth.changes.filter((c) => c.to < c.from).length} down in the league</span></div>${L.growth.changes.filter((c) => c.team === m.id).map((c) => `<div class="r" style="grid-template-columns:1fr auto"><div><b>${esc(c.name)}</b><small>${esc(c.why)}</small></div><b class="num ${c.to > c.from ? 'up' : 'down'}" style="white-space:nowrap"><span style="color:var(--${c.attr})">${W[c.attr]}</span> ${c.from} → ${c.to}</b></div>`).join('') || '<div class="dim sm-t">None of your athletes changed this time.</div>'}</div>` : ''}
  ${L.shared ? offersCard() : ''}
  <button class="card" style="all:unset;box-sizing:border-box;cursor:pointer;display:flex;justify-content:space-between;align-items:center;gap:10px;width:100%;background:var(--card);border:1px solid var(--line);border-radius:18px;padding:12px 14px;margin-bottom:11px" data-act="teamgo" data-v="Athletes"><div><b>${m.shift} Shift point${m.shift === 1 ? '' : 's'}</b><div class="dim sm-t" style="margin-top:2px">${L.round >= 22 || L.phase !== 'season' ? 'You can spend them now.' : 'They open when the regular season ends.'}</div></div><span class="chip">Team</span></button>` : ''}${v === 'Standings' ? `
  ${overallCard()}${L.round === 0 ? projectedCard() : ''}
  <div class="card"><div class="eye"><span>Standings</span><span>won · lost</span></div>
  ${table.map((t, n) => `<button class="st ${t.you ? 'me' : ''}" data-act="team" data-v="${t.id}"><span class="pos">${n + 1}</span>${t.region ? `<img src="${art(t.region.name, 'f_auto,q_auto,w_216,c_limit')}" alt="" loading="lazy">` : '<i></i>'}<div><b>${esc(t.name)}</b><div class="wl"><u style="width:${(t.w / 22) * 100}%"></u><s style="width:${(t.l / 22) * 100}%"></s></div></div><b class="num rec">${t.w}<span>–${t.l}</span></b></button>`).join('')}
  <div class="dim sm-t c" style="padding-top:9px">Tap a team to see it or trade with it.</div></div>` : ''}
  ${v === 'Leaders' ? leadersCard() || '<div class="card dim c">Leaders show after the first game.</div>' : ''}
  ${v === 'History' ? (L.book?.length ? '' : '<div class="card dim c">Nothing yet. Each season goes in the League book when it ends.</div>') : ''}
  ${v === 'History' && L.book?.length ? `<div class="card"><div class="eye"><span>League book</span></div>${[...L.book].reverse().map((y) => { const mine = y.table.findIndex((r) => r.you) + 1, open = ui.bookOpen === y.season; return `<button class="r" style="grid-template-columns:1fr auto" data-act="book" data-v="${y.season}"><div><b>Season ${y.season} · ${esc(y.champion)}</b><small>Champion · best record ${esc(y.table[0].name)} ${y.table[0].w}–${y.table[0].l} · ${open ? 'tap to close' : 'tap for the full standings'}</small></div><span class="chip">you: ${mine}${['st', 'nd', 'rd'][mine - 1] || 'th'}</span></button>${open ? y.table.map((r, n) => `<div class="r ${r.you ? 'mine' : ''}" style="grid-template-columns:22px 1fr auto"><span class="rank">${n + 1}</span><div><b>${esc(r.name)}</b><small>${esc(r.region || '')}${r.po ? ' · ' + esc(r.po) : ''}</small></div><b class="num">${r.w}–${r.l}</b></div>`).join('') : ''}`; }).join('')}</div>${awardsCard(L.book[L.book.length - 1])}` : ''}
`;
}

// How strong a team's best five is on its own floor, a number for each attribute and one for all six.
function strengthOf(t) { if (t.athletes.length < N5() || !t.region) return null; const st = { floor: t.region.floor, rules: t.home ? { [t.home[0]]: true, [t.home[1]]: true } : {}, coach: t.coach }, tg = totals(pickFive(coached(t, t.athletes), st), { floor: st.floor }); const by = Object.fromEntries(ATTRS.map((k) => [k, tg.reduce((x, a) => x + a[k], 0) / 5])); return { by, all: ATTRS.reduce((x, k) => x + by[k], 0) / 6 + (t.coach?.strength || 0) }; }
// Before the first game: where each team is expected to finish, beside where it finished last season.
function projectedCard() {
  const rows = L.teams.map((t) => [t, strengthOf(t)]).filter(([, x]) => x).sort((a, b) => b[1].all - a[1].all); if (rows.length < 2) return '';
  const last = L.book?.[L.book.length - 1], was = (t) => { const i = last ? last.table.findIndex((r) => r.name === t.name) : -1; return i < 0 ? '' : `last season ${i + 1}${['st', 'nd', 'rd'][i] || 'th'} · ${last.table[i].w}–${last.table[i].l}`; };
  return `<div class="card"><div class="eye"><span>Projected · before the first game</span><span>best five on its own floor</span></div>${rows.map(([t, x], n) => `<button class="r ${t.you ? 'mine' : ''}" style="grid-template-columns:22px 1fr auto" data-act="team" data-v="${t.id}"><span class="rank">${n + 1}</span><div><b>${esc(t.name)}</b><small>${was(t) || esc(t.region.name)}</small></div><b class="num">${Math.round(x.all)}</b></button>`).join('')}<div class="dim sm-t" style="margin-top:8px">A guess from each team's best five, with teammates, coach and floor counted in. ${last ? 'Tap a season in the League book for last season in full.' : ''}</div></div>`;
}
// What kind of team you have: each number of your best five, and where it ranks among the twelve.
// Strategy, on the Coach page (Miles 2026-12-30: "says where they are vulnerable and strong and gives recommendations"). Nothing
// here is an opinion: every line is read off numbers the game already holds: each team's six numbers against the league, ages,
// floors, house rules and the schedule. The chances are the game played many times over, kept until the team or the round changes.
// The game plan (Miles 2026-12-31: "i need more input on game strategy"): one of three, or left to the game. It is the same
// three things to set in every sport: who plays, the plan, the house rules. The card names the plan that goes at the next opponent.
const PLAN_WORD = { inside: 'Inside', outside: 'Outside', balanced: 'Balanced', run: 'Run', pass: 'Pass', attack: 'Attack', defend: 'Defend', 'swing big': 'Swing big', 'put it in play': 'Put it in play', power: 'Power', scrappy: 'Scrappy' };
const PLAN_AT = { inside: 'their Rebounding and Athleticism', outside: 'their Defense', run: 'their Strength and Tackling', pass: 'their Tackling and Speed', 'swing big': 'their Throwing, with your Power', 'put it in play': 'their Fielding', power: 'their Blocking and Digging' };
const PLAN_SAY = { attack: 'You finish better than they do, so open the game up.', defend: 'They finish better than you do, so keep the game tight.', scrappy: 'They hit harder than you do, so keep the ball up.' };
function planCard(m) {
  const plans = plansNow(), cur = plans.includes(m.plan) ? m.plan : null, g = nextGame(); let tip = '';
  if (g && g.opp?.athletes?.length >= N5() && m.athletes.length >= N5() && g.host?.region) { try { const st = settingOf(g.host, g.away), mine = fiveOf(m, lineupOf(m) || pickFive(coached(m, m.athletes), st).map((a) => a.id)), theirs = pickFive(coached(g.opp, g.opp.athletes), st), best = planFor(mine, theirs, st);
    tip = best === 'balanced' ? `Against ${esc(g.opp.name)} next, nothing stands out: Balanced.` : `Against ${esc(g.opp.name)} next: <b style="color:var(--ink)">${PLAN_WORD[best] || best}</b>. ${PLAN_SAY[best] || `It goes at ${PLAN_AT[best] || 'their weak side'}.`}`; } catch {} }
  return `<div class="card"><div class="eye"><span>Game plan</span><span>${cur ? PLAN_WORD[cur] || cur : L.sport ? 'the game chooses' : 'balanced'}</span></div>
  <div class="seg" style="margin-bottom:8px">${L.sport ? `<button class="${cur ? '' : 'on'}" data-act="plan" data-v="">Auto</button>` : ''}${plans.map((p) => `<button class="${cur === p || (!cur && !L.sport && p === 'balanced') ? 'on' : ''}" data-act="plan" data-v="${p}">${PLAN_WORD[p] || p}</button>`).join('')}</div>
  <div class="dim sm-t">${tip || 'How your side attacks. The right plan depends on who you are playing.'}${L.sport ? ' Auto plays the best plan for each game.' : ''}</div></div>`;
}
function strategyCard(m) {
  const all = L.teams.map((t) => [t, strengthOf(t)]).filter(([, x]) => x), mine = all.find(([t]) => t.id === m.id)?.[1]; if (!mine || all.length < 2 || !m.region) return '';
  const place = (k) => all.filter(([, x]) => x.by[k] > mine.by[k]).length + 1, ord = (n) => n + (['st', 'nd', 'rd'][n - 1] || 'th'), n = all.length;
  const by = [...ATTRS].sort((a, b) => place(a) - place(b)), strong = by.filter((k) => place(k) <= Math.ceil(n / 3)).slice(0, 2), weak = by.filter((k) => place(k) > n - Math.ceil(n / 3)).slice(-2).reverse(), rank = all.filter(([, x]) => x.all > mine.all).length + 1;
  const home = { floor: m.region.floor, rules: m.home ? { [m.home[0]]: true, [m.home[1]]: true } : {}, coach: m.coach }, ids = lineupOf(m) || pickFive(coached(m, m.athletes), home).map((a) => a.id), five = ids.map((id) => m.athletes.find((a) => a.id === id)).filter(Boolean);
  const old = five.filter((a) => stageOf(a) === 'slowing'), kids = m.athletes.filter((a) => stageOf(a) === 'growing' && !ids.includes(a.id) && knows(L, m, a) && a.potential - overall(a) >= 4);
  // the games left this stretch, each played many times
  const key = [L.season, L.round, ids.join(), m.athletes.length, m.coach?.id, m.away].join('|');
  if (ui.strat?.key !== key) { const out = []; if (L.phase === 'season') { const rounds = schedule(L.teams.map((t) => t.id)).slice(L.round, Math.min(22, L.round + 7));
      for (const r of rounds) { const g = r.find((x) => x.includes(m.id)); if (!g) continue; const host = team(g[0]), away = team(g[1]), opp = host.id === m.id ? away : host; if (!host.region || opp.athletes.length < N5()) continue;
        const st = settingOf(host, away), a = fiveOf(m, ids), o = pickFive(coached(opp, opp.athletes), st), p = host.id === m.id ? winChance(a, o, st, 7, 120) : 1 - winChance(o, a, st, 7, 120);
        out.push({ opp, host, atHome: host.id === m.id, p: Math.round(p * 100) }); } }
    ui.strat = { key, games: out }; }
  const games = ui.strat.games, hard = [...games].sort((a, b) => a.p - b.p)[0], easy = [...games].sort((a, b) => b.p - a.p)[0];
  const hurt = (g) => Object.entries(g.host.region.floor).filter(([k, v]) => (v < 0 && strong.includes(k)) || (v > 0 && weak.includes(k)) ).map(([k, v]) => `${W[k]} ${v > 0 ? '+' : '−'}${Math.abs(v)}`);
  // what to do about it
  const tips = [], held = m.rules.map((c) => c.rule), onBoard = (L.board || []).filter((c) => c.kind === 'rule');
  if (old.length >= 2) tips.push([`${old.length} of your five are slowing with age`, `${old.map((a) => esc(a.name.split(' ')[0]) + ' ' + a.age).join(', ')}. Their numbers can drop after any game. A younger athlete or a trade would steady it.`]);
  if (kids.length) tips.push([`${esc(kids[0].name)} is growing and sitting`, `${kids[0].age} years old, ${overall(kids[0])} now, can reach ${kids[0].potential}. Athletes who play change faster. Put them in on Lineup.`]);
  if (hard && hard.p < 45) { const why = hurt(hard); tips.push([`Hardest game ahead: ${hard.atHome ? 'vs' : 'at'} ${esc(hard.opp.name)}`, `You win about ${hard.p} of 100${hard.atHome ? '' : ` at ${esc(hard.host.region.name)}`}.${why.length ? ` That floor works against you: ${why.join(', ')}.` : ''}`]); }
  const fit = onBoard.find((c) => strong.includes(c.favors) && !held.includes(c.rule)), lean = m.rules.find((c) => weak.includes(c.favors));
  if (fit) tips.push([`A house rule that suits you: ${esc(RULES[fit.rule]?.name || fit.name)}`, `It leans on ${W[fit.favors]}, where you are ${ord(place(fit.favors))}. ${esc(RULES[fit.rule]?.suits || '')}${lean ? ` Your ${esc(RULES[lean.rule]?.name || lean.name)} leans on ${W[lean.favors]}, your weak side.` : ''}`]);
  const night = rank <= Math.ceil(n / 3) ? 'steadyNights' : rank > n - Math.ceil(n / 3) ? 'wildNights' : null;
  if (night && !held.includes(night) && onBoard.some((c) => c.rule === night)) tips.push([`${RULES[night].name} would help`, rank <= Math.ceil(n / 3) ? `You are ${ord(rank)} of ${n} on paper. With no good or bad nights, the better five wins more often.` : `You are ${ord(rank)} of ${n} on paper. Bigger swings mean more upsets, and you are the one who needs them.`]);
  if (m.coach?.cat) { const top = [...ATTRS].sort((a, b) => m.coach.cat[b] - m.coach.cat[a])[0]; if (strong.length && !strong.includes(top) && m.coach.cat[top] - m.coach.cat[strong[0]] >= 3) tips.push([`Your coach is pointed at ${W[top]}`, `${m.coach.cat[top]} points there, ${m.coach.cat[strong[0]]} in ${W[strong[0]]}, which is what your five wins with. Moving points over (Shift, after game 22) multiplies your strength.`]); }
  return `<div class="card"><div class="eye"><span>Strategy</span><span>${ord(rank)} of ${n} on paper</span></div>
    <div class="r" style="grid-template-columns:1fr;padding-top:0"><div><b class="up">Strong</b><small style="white-space:normal">${strong.length ? strong.map((k) => `${W[k]} · ${ord(place(k))}`).join(' &nbsp;·&nbsp; ') : 'Nothing in the top third of the league yet.'}</small></div></div>
    <div class="r" style="grid-template-columns:1fr"><div><b class="down">Vulnerable</b><small style="white-space:normal">${weak.length ? weak.map((k) => `${W[k]} · ${ord(place(k))}`).join(' &nbsp;·&nbsp; ') : 'Nothing in the bottom third of the league.'}</small></div></div>
    ${games.length ? `<div class="r" style="grid-template-columns:1fr"><div><b>Next ${games.length} game${games.length > 1 ? 's' : ''}</b><div class="chips" style="margin-top:6px">${games.map((g) => `<span class="chip ${g.p >= 60 ? 'f' : g.p < 45 ? 'o' : ''}" style="--c:var(--${g.p >= 60 ? 'up' : g.p < 45 ? 'down' : 'ink'})">${g.atHome ? 'vs' : 'at'} ${esc(g.opp.name)} · ${g.p}</span>`).join('')}</div><small style="white-space:normal;display:block;margin-top:6px">Your chance of 100, with the five that plays now.${easy && easy !== hard ? ` Best: ${esc(easy.opp.name)}.` : ''}</small></div></div>` : ''}
    <div class="eye" style="margin-top:12px"><span>What the numbers suggest</span></div>
    ${tips.slice(0, 4).map(([t, s]) => `<div class="r" style="grid-template-columns:1fr"><div><b>${t}</b><small style="white-space:normal">${s}</small></div></div>`).join('') || '<div class="dim sm-t">Nothing stands out. Your five, your floor and your rules fit each other.</div>'}
    <div class="dim sm-t" style="margin-top:9px">Read off the league's numbers, not an opinion. It changes as teams do.</div></div>`;
}
function shapeCard(m) {
  const all = L.teams.map((t) => [t, strengthOf(t)]).filter(([, x]) => x), mine = all.find(([t]) => t.id === m.id)?.[1]; if (!mine || all.length < 2) return '';
  const place = (k) => all.filter(([, x]) => x.by[k] > mine.by[k]).length + 1, ord = (n) => n + (['st', 'nd', 'rd'][n - 1] || 'th');
  const best = [...ATTRS].sort((a, b) => place(a) - place(b));
  return `<div class="card"><div class="eye"><span>Your team against the league</span><span>best five, own floor</span></div><div class="dim sm-t" style="margin-bottom:8px">You win with <b style="color:var(--ink)">${W[best[0]]}</b> and <b style="color:var(--ink)">${W[best[1]]}</b>. Your weakest: <b style="color:var(--ink)">${W[best.at(-1)]}</b>.</div>${ATTRS.map((k) => `<div class="at" style="--c:var(--${k});grid-template-columns:88px 1fr 78px"><span class="n">${W[k]}</span><div class="track"><u style="width:${Math.min(100, mine.by[k])}%"></u></div><span class="v num"><b>${Math.round(mine.by[k])}</b> <span class="${place(k) <= 4 ? 'up' : place(k) >= 9 ? 'down' : 'dim'}" style="font-size:11.5px">${ord(place(k))}</span></span></div>`).join('')}</div>`;
}
// Auto-spend (Miles 2026-12-30: "you can do that. Should we have a preview before they accept it?"): the plan is shown first, grouped by athlete.
function shiftPlanCard() {
  const p = ui.shiftPlan; if (!p) return ''; const by = {}; for (const x of p) { const k = x.id + x.from + x.to; (by[k] ||= { ...x, n: 0 }).n++; }
  return `<div class="card"><div class="eye"><span>Suggested Shift moves</span><span>${p.length} of ${me().shift} points</span></div>${Object.values(by).map((x) => { const a = me().athletes.find((y) => y.id === x.id); return `<div class="r" style="grid-template-columns:1fr auto"><div><b>${esc(x.name)}</b><small><span style="color:var(--${x.from})">${W[x.from]}</span> ${a[x.from]} → ${a[x.from] - x.n} · <span style="color:var(--${x.to})">${W[x.to]}</span> ${a[x.to]} → ${a[x.to] + x.n}</small></div><b class="num">${x.n} point${x.n > 1 ? 's' : ''}</b></div>`; }).join('') || '<div class="dim sm-t">No move would help your best five right now. Keep the points; they carry over.</div>'}
    <div class="dim sm-t" style="margin:8px 0">Each move is the one that lifts your best five most under your coach and home rules. Nothing changes until you accept.</div><div style="display:flex;gap:8px">${p.length ? '<button class="btn sm hot" data-act="shiftdo">Use these</button>' : ''}<button class="btn sm line" data-act="shiftno">${p.length ? 'No thanks' : 'Close'}</button></div></div>`;
}
const shiftCard = (m) => `<div class="card" style="display:flex;justify-content:space-between;align-items:center"><div><b>${m.shift} Shift points</b><div class="dim sm-t">A Shift point moves 1 from one of your athlete's numbers to another, up to 5 moves an athlete a season. It can also move 1 between your coach's six numbers, up to 10 a season. You earn 1 for every 5 points you win by. ${L.round >= 22 || L.phase !== 'season' ? 'You can spend them now: open an athlete and tap Move.' : 'They open when the regular season ends.'}</div></div>${m.shift > 0 && (L.round >= 22 || L.phase !== 'season') ? '<div style="display:grid;gap:6px;margin-left:10px"><button class="btn sm" data-act="teamgo" data-v="Athletes" style="white-space:nowrap">Spend</button><button class="btn sm line" data-act="shiftplan" style="white-space:nowrap">Suggest</button></div>' : ''}</div>${shiftPlanCard()}`;
const focusCard = (m) => (L.phase === 'season' && stretchNow() >= 0 ? `<div class="card"><div class="eye"><span>Focus for the next games</span><span>saved as you choose</span></div>${Array.from({ length: workSlots(m) }, (_, n) => `<div style="display:flex;gap:8px;margin-bottom:8px"><select data-focus="${n}" data-f="id" style="flex:1;min-width:0"><option value="">No focus</option>${m.athletes.map((a) => `<option value="${a.id}" ${m.focus?.[n]?.id === a.id ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select><select data-focus="${n}" data-f="attr">${ATTRS.map((k) => `<option value="${k}" ${(m.focus?.[n]?.attr ?? 'scoring') === k ? 'selected' : ''}>${W[k]}</option>`).join('')}</select></div>`).join('')}<div class="dim sm-t">Athletes can change after any game. Success in that number counts double. It is a chance, not a promise, and it stays until you change it.</div></div>` : '');
function teamScreen() {
  const m = me(); if (L.phase === 'draft' || !m.region) return `<div class="top">${teamHead(m)}<span>${one(capNow() - spent(m))} of ${capNow()} cap left</span></div>${teamSeg()}${ui.teamView !== 'Athletes' ? teamExtra(m) : m.athletes.length ? `<div class="card"><div class="eye"><span>Your athletes</span></div>${m.athletes.map((a) => `<div class="r" data-act="athlete" data-v="${a.id}" style="grid-template-columns:auto 1fr auto"><img class="face" src="${faceUrl(a, 240, colorOf(m))}" width="40" height="40" alt=""><div><b>${esc(a.name)}</b><small>${kindOf(a)} · ${a.age} · costs ${one(a.paid)}</small></div><b class="num">${overall(a)}</b></div>`).join('')}</div>` : '<div class="card dim">Nobody yet. Your picks show here as you make them.</div>'}`;
  const si = stretchNow(), rounds = si >= 0 ? schedule(L.teams.map((t) => t.id)).slice(L.round, stretchSpan()[1]) : [];
  const stops = rounds.map((r) => r.find((g) => g.includes(m.id))).filter(Boolean).map(([h, a]) => ({ home: h === m.id, other: team(h === m.id ? a : h), setting: settingOf(team(h), team(a)), host: team(h) }));
  const stop = stops[Math.min(ui.stop, stops.length - 1)];
  const setting = stop ? stop.setting : { floor: m.region.floor, crowd: m.region.crowd, rules: { [m.home[0]]: true, [m.home[1]]: true } };
  const setFive = lineupOf(m), five = setFive ? fiveOf(m, setFive) : pickFive(coached(m, m.athletes), setting), ids = five.map((a) => a.id), tot = totals(five, { floor: setting.floor });
  const stopBar = stops.length ? `<div class="chips" style="flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;margin-bottom:11px">${stops.map((s, n) => `<button class="chip ${n === Math.min(ui.stop, stops.length - 1) ? 'f' : ''}" style="--c:var(--ink)" data-act="stop" data-v="${n}">${s.home ? 'vs' : 'at'} ${esc(s.other.name)}</button>`).join('')}</div><div class="card"><div class="eye"><span>This game · at ${esc(stop.host.region.name)}</span></div><div class="chips">${floorChips(stop.host.region)}${Object.keys(setting.rules).map((r) => `<span class="chip">${esc(RULES[r].name)}</span>`).join('')}</div></div>` : '';
  const row = (a, t) => `<button class="r" style="grid-template-columns:auto 1fr auto 30px" data-act="athlete" data-v="${a.id}">${face(a)}<div><b>${esc(a.name)}</b><small>${kindOf(a)} · ${a.age} · <span class="${stageOf(a) === 'growing' ? 'up' : stageOf(a) === 'slowing' ? 'down' : ''}">${{ growing: '▲ growing', prime: 'prime', slowing: '▼ slowing' }[stageOf(a)]}</span></small></div>${eq(t || a)}<b class="num rt">${overall(a)}</b></button>`;
  return `<div class="top">${teamHead(m)}<span>${esc(m.region.name)} · ${m.region.crowd} crowd<br>${one(capNow() - spent(m))} of ${capNow()} cap left</span></div>${teamSeg()}${ui.teamView !== 'Athletes' ? teamExtra(m) : `
  <div class="card" style="padding:12px 14px"><div class="eye" style="margin-bottom:6px"><span>Cap</span><span class="num">${one(spent(m))} of ${capNow()}</span></div><div class="meter"><i style="width:${Math.round((spent(m) / capNow()) * 100)}%"></i></div></div>
  ${shapeCard(m)}${focusCard(m)}${shiftCard(m)}${stopBar}<div class="card"><div class="eye"><span>Playing · ${setFive ? 'your lineup' : 'picked for this game'}</span><span>overall</span></div>${five.map((a, i) => row(m.athletes.find((x) => x.id === a.id), tot[i])).join('')}
    <div class="dim sm-t" style="margin-top:9px">Bars show each athlete with teammates counted in.</div></div>
  <div class="card" style="opacity:.7"><div class="eye"><span>Sitting this one</span></div>${m.athletes.filter((a) => !ids.includes(a.id)).map((a) => row(a)).join('') || '<div class="dim">Nobody.</div>'}</div>
  ${teamStatsCard(m)}
  ${m.dead?.length ? `<div class="card"><div class="eye"><span>Still paying</span></div>${m.dead.map((d) => `<div class="r" style="grid-template-columns:1fr auto"><div><b>${esc(d.name)}</b><small>${/ reroll$/.test(d.name) ? 'this season only' : 'let go'} · ${d.seasons} season${d.seasons > 1 ? 's' : ''} left</small></div><b class="num">${one(d.paid)}</b></div>`).join('')}</div>` : ''}
  <div class="chips">${ATTRS.map((k) => chip(k, W[k], 'o')).join('')}</div>`}`;
}

// Help (Miles 2026-12-30: "rules now goes in help? as a pop up?"): the fourth tab, there in every part of the season. How to play,
// the rules in play (a pop-up), playing online, inviting people, the TV, and your other leagues.
function helpScreen() {
  const m = me(); ui.how ??= true;
  return `<div class="top"><b>Help</b><span>${esc(L.name || 'My league')}</span></div>${howCard()}
  <button class="card" style="all:unset;box-sizing:border-box;cursor:pointer;display:flex;justify-content:space-between;align-items:center;gap:10px;width:100%;background:var(--card);border:1px solid var(--line);border-radius:18px;padding:14px;margin-bottom:11px" data-act="rulesopen"><div><b>Rules in play</b><div class="dim sm-t" style="margin-top:2px">${m.region ? `${esc(m.region.name)} · ${esc(m.coach?.name || 'no coach')} · ${m.rules.length} house rule${m.rules.length === 1 ? '' : 's'}` : 'They come from the draft.'}</div></div><span class="chip">Open</span></button>
  ${onlineCard()}${inRoom ? '' : inviteCard()}${tvBtn()}
  ${L.shared ? `<div class="card"><div class="eye"><span>${esc(L.name || 'This league')}</span><span>code ${SH.code}</span></div>${members.map((x) => `<div class="r" style="grid-template-columns:1fr auto"><div><b>${esc(team(x.team_id)?.name || '')}</b><small>${esc(x.name)}</small></div>${x.team_id === L.host ? '<span class="chip">Host</span>' : ''}</div>`).join('')}</div>` : ''}
  <button class="btn line" data-act="home">My leagues · start another</button><div class="dim sm-t c" style="margin-top:8px">${esc(L.name || 'This league')} stays saved. You can be in several.</div>`;
}
function rulesScreen() {
  const m = me(); if (!m.region) return `<div class="top"><b>Rules</b></div><div class="card dim">Your region, coach and house rules come from the draft.</div>`;
  return `<div class="top"><b>Rules</b><span>What a game is played under</span></div>
  ${(() => { const all = L.teams.map((t) => t.region).filter(Boolean), sel = all.find((g) => g.name === ui.region) || m.region, owner = L.teams.find((t) => t.region?.name === sel.name);
    return mapView(all, sel.name) + regionCard(sel, `<span class="chip ${owner?.you ? 'f' : ''}" style="--c:var(--hot)">${owner?.you ? 'Yours' : esc(owner?.name || '')}</span>`); })()}
  ${m.coach ? `<div class="card"><div class="eye"><span>Head coach</span><span>${m.coach.seasons} left</span></div>${kindCard(m.coach)}</div>` : ''}
  <div class="card"><div class="eye"><span>House rules · two at home, one away</span></div>
  ${m.rules.map((c) => `<div class="r" style="grid-template-columns:1fr">${kindCard(c, `<button class="chip ${m.away === c.rule ? 'f' : ''}" style="--c:var(--ink)" data-act="away" data-v="${c.rule}">${m.away === c.rule ? 'Away' : 'Home'}</button>`)}</div>`).join('')}
  <div class="dim sm-t" style="margin-top:9px">Tap Home on a card to make it the one you bring away.</div></div>
  ${managerCard(m)}
  <div class="card"><div class="eye"><span>How a game works</span></div><div class="sm-t">${lens()?.how || 'Each team has the ball 50 times. A turn: the ball can be lost (their Defense against your IQ), someone shoots (Scoring), a pass helps (Playmaking), a try can be blocked (Athleticism), and a miss is a loose ball (Rebounding).'}</div></div>`;
}

// ---------- sheets ----------
function athleteSheet(id) {
  const m = me(), own = m.athletes.find((a) => a.id === id), a = own || L.board.find((c) => c.id === id) || L.teams.flatMap((t) => t.athletes).find((x) => x.id === id);
  if (!a) return '';
  const kn = own || knows(L, m, a), rg = (k) => rangeOf(a, k), pr = [potLow(a)];
  const lifeKnown = kn && (a.age >= 28 || a.known === false || own);
  let now = kn ? a : mid(a); const bar = kn ? a : now; if (own && m.athletes.length >= 5) { const five = pickFive(coached(m, m.athletes), { floor: m.region?.floor }).filter(Boolean); const mates = five.some((x) => x.id === id) ? five : [coached(m, [own])[0], ...five.slice(0, 4)]; now = totals(mates, {}).find((t) => t.id === id) || a; }   // with fewer than five there is no five to count teammates in yet
  const pt = (v, i) => { const ang = (Math.PI / 3) * i - Math.PI / 2, d = (Math.max(40, Math.min(110, v)) - 40) / 70 * 64; return (80 + Math.cos(ang) * d).toFixed(1) + ',' + (80 + Math.sin(ang) * d).toFixed(1); };
  const hex = (r) => ATTRS.map((_, i) => pt(40 + 70 * r, i)).join(' ');
  const canShift = own && m.shift > 0 && (L.round >= 22 || L.phase !== 'season') && (a.shifted || 0) < 5;
  const cyc = ui.cycle?.includes(id) ? ui.cycle : [], at = cyc.indexOf(id), most = own ? Math.min(m.shift, 5 - (a.shifted || 0)) : 0;
  return `<button class="close" data-act="close">×</button>${ui.back ? `<button class="btn line sm" data-act="back" style="margin:0 44px 10px 0">‹ Back to ${ui.back[0] === 'trade' ? 'the trade' : esc(team(ui.back[1])?.name || 'the team')}</button>` : ''}
  ${cyc.length > 1 ? `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin:0 44px 12px 0"><button class="btn line sm" data-act="cyc" data-v="-1">‹ Prev</button><span class="dim sm-t">${at + 1} of ${cyc.length}</span><button class="btn line sm" data-act="cyc" data-v="1">Next ›</button></div>` : ''}
  <div style="display:flex;gap:14px;align-items:center;margin-bottom:12px">${face(a, 92)}<div><b style="font-size:23px;letter-spacing:-.01em;line-height:1.1;display:block">${esc(a.name)}</b><span style="font-weight:700;color:var(--hot)">${nickOf(a, kn)}</span><div class="dim sm-t">${kindOf(a)}</div></div></div>
  <div class="dim sm-t" style="margin:-4px 0 12px">${a.rookie || a.rookieSeason === L.season ? '<b class="rk">Rookie</b> · ' : ''}Age ${a.age} · ${own ? `${a.seasons} season${a.seasons > 1 ? 's' : ''} left · paid ${one(a.paid)}` : `price ${one(priceOf(L, a))}`}${gotLine(a) ? `<br>${gotLine(a)}` : ''}</div>
  <div class="card" style="display:grid;grid-template-columns:150px 1fr;gap:6px;align-items:center;padding:8px 14px 8px 6px">
    <svg viewBox="0 0 160 160" width="150" height="150">${[1, 0.66, 0.33].map((r) => `<polygon points="${hex(r)}" fill="none" stroke="#e3e0d8"/>`).join('')}
    ${own ? `<polygon points="${ATTRS.map((k, i) => pt(now[k], i)).join(' ')}" fill="rgba(228,87,46,.18)" stroke="#e4572e" stroke-width="2.5" stroke-linejoin="round"/>` : ''}
    ${kn ? `<polygon points="${ATTRS.map((k, i) => pt(a[k], i)).join(' ')}" fill="${own ? 'none' : 'rgba(19,26,43,.1)'}" stroke="#131a2b" stroke-width="1.5" ${own ? 'stroke-dasharray="3 3"' : ''}/>` : `<polygon points="${ATTRS.map((k, i) => pt(rg(k)[1], i)).join(' ')}" fill="rgba(19,26,43,.08)" stroke="#131a2b" stroke-width="1" stroke-dasharray="2 3"/><polygon points="${ATTRS.map((k, i) => pt(rg(k)[0], i)).join(' ')}" fill="#f6f3ec" stroke="#131a2b" stroke-width="1" stroke-dasharray="2 3"/>`}
    ${ATTRS.map((k, i) => { const [x, y] = pt(118, i).split(','); return `<circle cx="${x}" cy="${y}" r="5" fill="var(--${k})"/>`; }).join('')}</svg>
    <div><div class="cap">Overall</div><div class="big" style="font-size:34px">${kn ? overall(a) : '~' + overall(mid(a))}</div><div class="cap" style="margin-top:10px">Can reach</div><div class="big">${kn ? a.potential : pr[0] + '–' + (pr[0] + 12)}</div><div class="cap" style="margin-top:10px">Longevity</div><div style="font-weight:700">${lifeKnown ? LONGEVITY[a.longevity || 'steady'].word : 'Unknown'}</div>${own ? '<div class="dim" style="font-size:11.5px;margin-top:8px;line-height:1.3">Dashed: alone.<br>Filled: on this team.</div>' : ''}</div></div>
  <div class="card"><div class="eye"><span>${own ? 'Alone → on this team' : 'Six numbers'}</span></div>
  ${ATTRS.map((k) => `<div class="at" style="--c:var(--${k})"><span class="n">${W[k]}</span><div class="track"><i style="width:${Math.min(100, now[k])}%"></i><u style="width:${Math.min(bar[k], now[k])}%"></u></div><span class="v num">${own ? `<span class="dim">${a[k]} →</span> <b>${Math.round(now[k])}</b>` : kn ? `<b>${a[k]}</b>` : `<b>${rg(k)[0]}–${rg(k)[1]}</b>`}</span></div>`).join('')}</div>
  <div class="card"><div class="eye"><span>What ${esc(a.name.split(' ')[0])} gives teammates</span></div><div style="display:grid;grid-template-columns:1fr 1fr;column-gap:14px">
  ${ATTRS.map((k) => { const x = multiplier(a[k]); return kn ? `<div class="gv">${chip(k, ab(k))}→${chip(a.gives[k], ab(a.gives[k]), 'o')}<span class="x ${x > 1.004 ? 'up' : x < 0.996 ? 'down' : 'dim'}">×${x.toFixed(2)}</span></div>` : `<div class="gv">${chip(k, W[k].slice(0, 3))}→<span class="chip">?</span></div>`; }).join('')}</div>
  ${kn ? '' : `<button class="btn" style="margin-top:12px" data-act="look" data-v="${a.id}" ${looksLeft(L, m) > 0 ? '' : 'disabled'}>Look closer · ${looksLeft(L, m)} left</button><div class="dim sm-t c" style="margin-top:8px">A look shows you alone the true numbers, where each goes, and how they will age.</div>`}</div>
  ${!own && L.teams.some((t) => !t.you && t.athletes.some((x) => x.id === a.id)) ? `<button class="btn hot" data-act="tradefor" data-v="${a.id}">Offer a trade for ${esc(a.name.split(' ')[0])}</button>` : ''}
  ${own ? `<div class="card"><div class="eye"><span>Shift points</span><span>${m.shift} left · ${5 - (a.shifted || 0)} moves on this athlete</span></div>
    ${canShift ? `<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">Move <select id="sn">${Array.from({ length: most }, (_, n) => `<option value="${n + 1}">${n + 1}</option>`).join('')}</select> from <select id="sf">${ATTRS.map((k) => `<option value="${k}">${W[k]}</option>`).join('')}</select> to <select id="st">${ATTRS.map((k, i) => `<option value="${k}" ${i === 1 ? 'selected' : ''}>${W[k]}</option>`).join('')}</select><button class="btn sm" data-act="shift" data-v="${a.id}">Move</button></div>` : `<div class="dim sm-t">${m.shift < 1 ? 'Win by 5 or more to earn Shift points.' : 'Shift points are spent when the regular season ends.'}</div>`}</div>
  ${blockBtn(a).replace('margin-top:12px', 'margin:0 0 10px;width:100%')}
  <button class="btn line" data-act="release" data-v="${a.id}" style="margin-top:0">Let ${esc(a.name.split(' ')[0])} go</button><div class="dim sm-t c" style="margin-top:8px">You keep paying ${one(a.paid)} for ${a.seasons} more season${a.seasons > 1 ? 's' : ''}.</div>` : ''}`;
}

// Watch (Miles 2026-12-30: "have a court as a background, and with what happened, pop up on the court... anytime there's a score,
// it should be a plus with the number off to the side"). The engine already writes every turn down as it plays; this shows them one
// at a time. Points are read off the score, so a house rule that pays for a steal or a block shows its +1 too.
const WATCH = { key: '', i: 0, playing: false, speed: 1, plays: [], names: [], colors: [], t: null, fly: null };
const stepMs = () => 1500 / (WATCH.speed || 1);
function watchShow() {
  const ev = $('#wev'), s0 = $('#ws0'), s1 = $('#ws1'), wn = $('#wn'); if (!ev || !s0) return false;
  WATCH.fly?.cancel(); WATCH.fly = null;
  const p = WATCH.plays[WATCH.i - 1], prev = WATCH.plays[WATCH.i - 2]?.score || [0, 0], set = (sc) => { s0.textContent = sc[0]; s1.textContent = sc[1]; };
  // The big word on the field (Miles 2027-01-01: the grey Kickoff could not be read; say what happened in a bold outlined word).
  const bigWord = (t) => { const b = $('#wbig'); if (!b) return false; b.textContent = t || ''; b.classList.remove('go'); void b.offsetWidth; if (t) b.classList.add('go'); return true; };
  if (!p) { const word = lens()?.exact['Tip-off'] || 'Tip-off'; ev.innerHTML = bigWord(word) ? '' : `<div class="wt dim">${word}</div>`; for (const el of document.querySelectorAll('#wyard,#wspot,.wbase,#wend,#whoop,#whome,#wrule')) el.hidden = true; set([0, 0]); wn.textContent = `${WATCH.plays.length} plays`; return true; }
  const d = p.total ? [p.side === 0 ? 1 : 0, p.side === 1 ? 1 : 0] : [p.score[0] - prev[0], p.score[1] - prev[1]], who = p.total ? p.side : d[0] ? 0 : d[1] ? 1 : -1;   // a sport played in sets counts the point, not the set's score: the play's side won it
  // Miles 2026-12-30: "steal gem brooks" · "gem brooks 2 points (assist mo junior)"
  const X = lens(), kick = { steal: 'Steal', block: 'Block', reb: 'Rebound', miss: 'Miss', dreb: 'Rebound', ...(X?.kick || {}) }[p.ev] || '', name = p.who || p.text, pts = p.ev === 'score' ? `${p.pts} points` : '';
  const small = X?.kick?.[p.ev] ? X.small(p) : p.ev === 'score' ? (p.other ? `(assist ${p.other})` : '') + (p.plus ? ` +${p.plus}` : '') : p.ev === 'steal' ? `from ${p.other}` : p.ev === 'block' ? `on ${p.other}` : p.ev === 'reb' ? 'second try' : p.ev === 'miss' ? `rebound ${p.other}` : p.ev === 'dreb' ? 'takes it back' : '';
  const good = p.ev === 'steal' || p.ev === 'block' || p.ev === 'miss' || p.ev === 'dreb' || X?.forDefense?.includes(p.ev) ? 1 - p.side : p.side, at = who >= 0 ? who : good, col = WATCH.colors[at];   // on the half of the team it went well for
  const pic = WATCH.faces?.[p.who];   // the athlete the play is about, in their team's color
  ev.innerHTML = `<div class="wpop ${at ? 'rt' : 'lf'} ${pic ? 'f' : ''}">${pic ? `<img class="wf" src="${pic}" alt="">` : ''}${kick && !$('#wbig') ? `<div class="wk" style="color:#${col}">${kick}</div>` : ''}<div class="wt">${esc(name)}${pts ? ` <span style="color:#${col}">${pts}</span>` : ''}</div>${small ? `<div class="ws">${esc(small)}</div>` : ''}${who >= 0 && !$('#whome') ? `<div class="wp" id="wp" style="background:#${WATCH.colors[who]}">+${d[who]}</div>` : ''}</div>`;
  wn.textContent = p.inning ? `${p.side ? 'Top' : 'Bottom'} of inning ${p.inning} · ${p.outs} out · play ${WATCH.i} of ${WATCH.plays.length}` : `play ${WATCH.i} of ${WATCH.plays.length}`;
  // Diamond: a run comes in at home plate, so that is where the +1 shows and the plate lights.
  const hm = $('#whome'); if (hm) { const runs = who >= 0 ? d[who] : 0; hm.hidden = !runs; if (runs) { hm.textContent = '+' + runs; hm.style.background = '#' + WATCH.colors[who]; hm.style.color = '#fff'; hm.style.visibility = ''; hm.classList.remove('go'); void hm.offsetWidth; hm.classList.add('go'); } }
  // A house rule changed what this play was worth: its name slides up small in the corner (Miles 2027-01-01). Only where the game knows it did.
  const wr = $('#wrule'); if (wr) { const nm = p.rule && RULES[p.rule]?.name; wr.hidden = !nm; if (nm) { wr.textContent = `House rule · ${nm}`; wr.classList.remove('go'); void wr.offsetWidth; wr.classList.add('go'); } }
  bigWord(X?.word?.(p) || kick || (p.ev === 'score' ? (p.pts - (p.plus || 0) >= 3 ? 'Three' : 'Bucket') : ''));
  // Hoops: a made shot lights the hoop it went in, in the scoring team's color.
  const hp = $('#whoop'); if (hp) { const made = p.ev === 'score'; hp.hidden = !made; if (made) { hp.style.left = p.side ? '4.5%' : '95.5%'; hp.style.color = '#' + WATCH.colors[p.side]; hp.classList.remove('go'); void hp.offsetWidth; hp.classList.add('go'); } }
  // A score lights the whole end zone it was scored in, in the scoring team's color.
  const en = $('#wend'); if (en) { const sc = who >= 0 && ['td', 'fg', 'picksix'].includes(p.ev); en.hidden = !sc; if (sc) { en.style.left = who ? '0' : '88.5%'; en.style.background = '#' + WATCH.colors[who]; en.classList.remove('go'); void en.offsetWidth; en.classList.add('go'); } }
  // The light on the field: how far this drive got, from the end its side attacks.
  const yd = $('#wyard'); if (yd) { yd.hidden = p.yard == null; if (p.yard != null) { yd.style.left = (p.side ? 100 - p.yard : p.yard) + '%'; yd.style.background = '#' + WATCH.colors[p.side]; yd.classList.remove('go'); void yd.offsetWidth; yd.classList.add('go'); } }
  // A spot: where this play happened. It is for show: the game picks a place that fits, the same on every screen.
  const spt = $('#wspot'); if (spt) { spt.hidden = p.x == null; if (p.x != null) { const flip = L.sport !== 'diamond' && p.side; spt.style.left = (flip ? 100 - p.x : p.x) + '%'; spt.style.top = p.y + '%'; const good = { score: 1, single: 1, double: 1, hr: 1, bb: 1, error: 1, kill: 1, ace: 1, goal: 1, shot: 0, miss: 0, block: 0, out: 0, k: 0, fault: 0 }[p.ev];   // green: it went in, or the batter is safe; red: a miss or an out (Miles 2027-01-01)
      const ok = p.ev === 'block' && L.sport === 'volleyball' ? 1 : good;   // in volleyball a block wins the rally
      spt.style.background = ok === 1 ? '#27a35a' : ok === 0 ? '#d8362f' : '#' + WATCH.colors[at]; spt.style.boxShadow = good == null ? '' : `0 0 0 3px #${WATCH.colors[good === 0 && (p.ev === 'out' || p.ev === 'k' || p.ev === 'block' || p.ev === 'fault') ? 1 - p.side : p.side]},0 0 0 5px rgba(255,255,255,.9),0 0 16px 5px rgba(255,255,255,.5)`; spt.classList.remove('go'); void spt.offsetWidth; spt.classList.add('go'); } }
  // Who is on base, from the game's own record of the inning.
  // A base shows only when someone is on it.
  document.querySelectorAll('.wbase').forEach((b, i) => { const who = p.on?.[i]; b.hidden = !who; b.classList.toggle('on', !!who); b.style.background = who ? '#' + WATCH.colors[p.side] : ''; b.innerHTML = who && WATCH.faces?.[who] ? `<img src="${WATCH.faces[who]}" alt="">` : ''; b.title = who || ''; });
  const wsets = $('#wsets'); if (wsets) wsets.textContent = p.sets ? `sets ${p.sets[0]}–${p.sets[1]}` : '';
  const badge = $('#wp') || (hm && !hm.hidden ? hm : null), to = who === 0 ? s0 : s1;   // in Diamond the +1 starts at home plate
  if (who < 0 || !WATCH.playing || !badge?.animate) { set(p.score); return true; }
  // the +N waits beside the play, then flies into that team's score, and the score takes it in
  set(prev); const b = badge.getBoundingClientRect(), t = to.getBoundingClientRect(), dx = t.left + t.width / 2 - (b.left + b.width / 2), dy = t.top + t.height / 2 - (b.top + b.height / 2), ms = stepMs();
  const fly = badge.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1, offset: 0 }, { transform: 'translate(0,0) scale(1)', opacity: 1, offset: 0.45 }, { transform: `translate(${dx}px,${dy}px) scale(.45)`, opacity: 0.9, offset: 1 }], { duration: ms * 0.72, easing: 'cubic-bezier(.5,0,.6,1)', fill: 'forwards' });
  WATCH.fly = fly; fly.onfinish = () => { if (WATCH.fly !== fly) return; badge.style.visibility = 'hidden'; set(p.score); to.classList.remove('bump'); void to.offsetWidth; to.classList.add('bump'); };
  return true;
}
function watchRun() {
  clearTimeout(WATCH.t); if (!watchShow() || !WATCH.playing) return;
  WATCH.t = setTimeout(() => { if (WATCH.i >= WATCH.plays.length) { WATCH.playing = false; render(); return; } WATCH.i++; watchRun(); }, stepMs());
}
const PBP = { key: '', k: 0, n: 0 };
// Watched together (Miles 2026-12-30: "Playoffs should be watched together, and so whoever's the host should control it").
// In a league with other people, the host's taps in Play-by-play are sent to a small room on the server; every other phone
// and the TV ask it about once a second and show the same game at the same possession. Only the host can move it.
let LIVEC = null, liveSent = '', liveSeen = '', LIVEDONE = new Set();
// Hidden until shown (Miles 2026-12-30: "yes hide"): in a league with other people, a playoff round a real manager is in keeps its
// score to itself until the host has played its last game to the end for the room. Only the round just played is held back;
// once the next round is played, or the summer starts, everything shows.
const hidPair = (home, away) => { if (!together()) return false; const all = poAll(); if (!all.length) return false; const r = Math.max(...all.map((g) => g.po.round)), g = all.filter((x) => x.po.round === r && x.po.pair === home + ':' + away).sort((x, y) => y.po.game - x.po.game)[0]; return !!g && !LIVEDONE.has(gKey(g)); };
const hidGame = (g) => !!g?.po && hidPair(...g.po.pair.split(':'));
const doneNow = (list) => { const before = LIVEDONE.size; for (const k of list || []) LIVEDONE.add(k); if (LIVEDONE.size !== before && !typing()) render(); };
// The championship, called out loud (Miles 2026-12-30: "very short clear play by play language with cloudflare voice (uses
// credits) of the host"). One short line a possession, last names only. Off until the host turns it on.
const VO = typeof Audio === 'function' ? new Audio() : null, SILENT = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
const last = (n) => String(n || '').trim().split(' ').slice(-1)[0];
function callLine(x, T, end) { const say = x.ev.map((p) => { const w = last(p.who), o = last(p.other), n = { 1: 'one', 2: 'two', 3: 'three', 4: 'four' }[p.pts] || p.pts;
    return p.ev === 'score' ? (p.other ? `${o} to ${w}, ${n}!` : `${w} scores ${n}.`) : p.ev === 'steal' ? `${w} steals it from ${o}.` : p.ev === 'block' ? `${w} blocks ${o}.` : p.ev === 'miss' ? `${w} misses. ${o} rebounds.` : p.ev === 'reb' ? `${w} keeps it alive.` : p.ev === 'dreb' ? `${w} takes it back.` : ''; }).filter(Boolean).join(' ');
  const sc = x.ev[x.ev.length - 1].score; return end ? `${say} Final. ${T[sc[0] > sc[1] ? 0 : 1].name} win, ${Math.max(...sc)} to ${Math.min(...sc)}.` : say; }
function sayText(text, sig, still) { const mode = ui.voice;
  fetch('/api/hoops/say?code=' + SH.code + '&sig=' + encodeURIComponent(sig), { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-BLV-Id': blv?.id || '' }, body: JSON.stringify({ text }) })
    .then(async (r) => { if (r.status === 402) { ui.voice = 'off'; say('You are out of O credits, so the voice is off.'); return; } if (!r.ok) return; const b = await r.blob(); if (mode === 'phone' && VO && still()) { VO.src = URL.createObjectURL(b); VO.play().catch(() => {}); } }).catch(() => {}); }
function speak() { const x = PBP.list?.[PBP.k - 1]; if (!x || !PBP.final || !together() || !isHost() || !['phone', 'tv'].includes(ui.voice)) return; const sig = PBP.key + ':' + PBP.k, mode = ui.voice;
  fetch('/api/hoops/say?code=' + SH.code + '&sig=' + encodeURIComponent(sig), { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-BLV-Id': blv?.id || '' }, body: JSON.stringify({ text: callLine(x, PBP.T, PBP.k >= PBP.n) }) })
    .then(async (r) => { if (r.status === 402) { ui.voice = 'off'; say('You are out of O credits, so the voice is off.'); return; } if (!r.ok) return; const b = await r.blob(); if (mode === 'phone' && VO && PBP.key + ':' + PBP.k === sig) { VO.src = URL.createObjectURL(b); VO.play().catch(() => {}); } }).catch(() => {}); }
const together = () => !!(L?.shared && !apart() && L.phase === 'playoffs' && SH), gKey = (g) => g.seed + ':' + g.home;
const poAll = () => { const m = new Map(); for (const list of Object.values(L?.po?.games || {})) for (const g of list) if (g.po) m.set(gKey(g), g); return [...m.values()].sort((x, y) => x.po.round - y.po.round || x.po.pair.localeCompare(y.po.pair) || x.po.game - y.po.game); };
function cast() { if (!together() || !isHost()) return; const sig = PBP.key + ':' + PBP.k; if (sig === liveSent) return; liveSent = sig;
  fetch('/api/hoops/live?code=' + SH.code, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-BLV-Id': blv?.id || '' }, body: JSON.stringify({ key: PBP.key, k: PBP.k, n: PBP.n, v: PBP.final && ui.voice === 'tv' ? 'tv' : undefined }) }).then((r) => r.json()).then((d) => doneNow(d.done)).catch(() => {});
  if (PBP.n > 0 && PBP.k >= PBP.n) LIVEDONE.add(PBP.key); }
function castWatch(key, n) { if (!together() || !isHost()) return; const end = WATCH.i >= n, sig = [key, 'w', WATCH.speed, WATCH.playing ? 1 : 0, end ? 'e' : '', WATCH.playing ? '' : WATCH.i].join(':'); if (sig === liveSent) return; liveSent = sig;
  fetch('/api/hoops/live?code=' + SH.code, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-BLV-Id': blv?.id || '' }, body: JSON.stringify({ key, k: Math.min(WATCH.i, n), n, m: 'w', sp: WATCH.speed, p: WATCH.playing || end ? undefined : 1 }) }).then((r) => r.json()).then((d) => doneNow(d.done)).catch(() => {});
  if (end) LIVEDONE.add(key); }
function follow(cur, age) { LIVEC = cur; if (!cur?.key) return; const sig = cur.m === 'w' ? [cur.key, 'w', cur.sp, cur.p ? 0 : 1, cur.k >= cur.n ? 'e' : '', cur.p ? cur.k : ''].join(':') : cur.key + ':' + cur.k; if (sig === liveSeen) return; const first = !liveSeen; liveSeen = sig;
  if ((first && age > 180000) || ui.unfollow === cur.key || typing()) return;   // an old game left up is not jumped into; closing it means stop following that game
  const g = poAll().find((x) => gKey(x) === cur.key); if (!g) return;
  ui.tab = 'League'; ui.sheet = ['game', 'k:' + cur.key];
  if (cur.m === 'w') { const sp = cur.sp || 1, at = cur.p || cur.k >= cur.n ? cur.k : Math.min(cur.n, cur.k + Math.floor(age / (1500 / sp)));   // it has been playing since the host's last move
    ui.gameView = 'Watch'; Object.assign(WATCH, { key: cur.key, i: at, speed: sp, playing: !cur.p && at < cur.n }); render(); return; }
  ui.gameView = 'Plays'; PBP.key = cur.key; PBP.k = cur.k; render(); }
setInterval(() => { if (!together() || document.hidden) return; fetch('/api/hoops/live?code=' + SH.code).then((r) => r.json()).then((d) => { doneNow(d.done); if (!isHost()) follow(d.cur, d.age ?? 0); }).catch(() => {}); }, 900);
function pbpBody(g, h, a, hf, af, full) {
  const key = g.seed + ':' + g.home, poss = []; for (const p of full.plays) (poss[p.pos - 1] ||= { pos: p.pos, side: p.side, ev: [] }).ev.push(p);
  const list = poss.filter(Boolean); if (PBP.key !== key) Object.assign(PBP, { key, k: 0 }); PBP.n = list.length; PBP.k = Math.min(PBP.k, list.length); Object.assign(PBP, { list, T: [h, a], final: !!g.po?.final });
  const cur = list[PBP.k - 1], prev = list[PBP.k - 2], sc = cur ? cur.ev[cur.ev.length - 1].score : [0, 0], was = prev ? prev.ev[prev.ev.length - 1].score : [0, 0], got = [sc[0] - was[0], sc[1] - was[1]];
  const T = [h, a], cols = [colorOf(h), colorOf(a)], faces = Object.fromEntries([...hf.map((x) => [x.name, faceUrl(x, 96, cols[0])]), ...af.map((x) => [x.name, faceUrl(x, 96, cols[1])])]);
  const line = (p) => { const kick = { steal: 'Steal', block: 'Block', reb: 'Rebound', miss: 'Miss', dreb: 'Rebound', score: 'Score' }[p.ev] || '', small = p.ev === 'score' ? (p.other ? `assist ${p.other}` : '') : p.ev === 'steal' ? `from ${p.other}` : p.ev === 'block' ? `on ${p.other}` : p.ev === 'reb' ? 'second try' : p.ev === 'miss' ? `rebound ${p.other}` : p.ev === 'dreb' ? 'takes it back' : '';
    const good = ['steal', 'block', 'miss', 'dreb'].includes(p.ev) ? 1 - p.side : p.side;
    return `<div class="pbl">${faces[p.who] ? `<img src="${faces[p.who]}" alt="">` : '<i></i>'}<div><span class="k" style="color:#${cols[good]}">${kick}</span><b>${esc(p.who || p.text)}${p.ev === 'score' ? ` <span style="color:#${cols[p.side]}">${p.pts} points</span>` : ''}</b>${small ? `<small>${esc(small)}</small>` : ''}</div></div>`; };
  const side = (n) => `<div class="pbt ${cur && cur.side === n ? 'has' : ''}" style="--c:#${cols[n]}"><small>${esc(T[n].name)}</small><b class="num ${got[n] > 0 ? 'bump' : ''}">${sc[n]}</b>${got[n] > 0 ? `<em>+${got[n]}</em>` : ''}<span>${cur && cur.side === n ? 'has the ball' : cur ? 'defending' : ''}</span></div>`;
  const done = PBP.k >= list.length, led = together() && !isHost() && LIVEC?.key === key; if (together() && isHost()) cast();
  return `<div class="card pbp">${together() ? `<div class="pbtog">${isHost() ? 'Everyone is watching with you. Your taps move every screen.' : led ? 'Watching together. The host taps.' : 'On your own. The host is not showing this game.'}</div>` : ''}<div class="pbs">${side(0)}${side(1)}</div>
    ${`<div class="court pbc ${L.sport ? 'fld' : ''}" ${L.sport ? `style="background:${GROUND[L.sport]}"` : ''}>${FIELDS[L.sport || 'hoops']}<i class="pbdot ${cur ? (cur.side ? 'r' : 'l') : ''}"></i><div class="pbm ${cur ? 'new' : ''}" data-k="${PBP.k}">${cur ? `<div class="cap">Possession ${cur.pos} of ${list[list.length - 1].pos} · ${esc(T[cur.side].name)} ball</div>${cur.ev.map(line).join('')}` : `<div class="cap">Tip-off</div><b style="font-size:18px;display:block;margin-top:4px">${esc(a.name)} at ${esc(h.name)}</b><div class="dim sm-t" style="margin-top:4px">One possession a tap. The score moves as points are scored.</div>`}</div></div>
    <div class="meter" style="margin:10px 0"><i style="width:${Math.round((PBP.k / list.length) * 100)}%"></i></div>
    ${done || led ? '' : `<button class="btn hot" data-act="pbpnext">${cur ? 'Next possession' : 'First possession'}</button><button class="btn line sm" data-act="pbpend" style="margin-top:8px">Skip to the end</button>`}
    ${together() && isHost() && g.po?.final && !done ? `<div class="eye" style="margin-top:14px"><span>Call it out loud</span><span>uses your O credits</span></div><div class="seg" style="margin-bottom:6px">${[['off', 'Off'], ['phone', 'This phone'], ['tv', 'The TV']].map(([k, n]) => `<button class="${(ui.voice || 'off') === k ? 'on' : ''}" data-act="voice" data-v="${k}">${n}</button>`).join('')}</div><div class="dim sm-t">One short line a possession, in the narrator's voice. A whole final is about 12 cents. For the TV, tap Sound on there first.</div>` : ''}</div>`}
  ${PBP.k > 1 ? `<div class="card feed"><div class="cap" style="margin-bottom:4px">Before that</div>${list.slice(Math.max(0, PBP.k - 6), PBP.k - 1).reverse().map((x) => `<div><span><b class="num">${x.pos}</b> · ${esc(x.ev[x.ev.length - 1].text)}</span><span class="num dim">${x.ev[x.ev.length - 1].score[0]}–${x.ev[x.ev.length - 1].score[1]}</span></div>`).join('')}</div>` : ''}`;
}
function gameSheet(idx) {
  const g = (typeof idx === 'string' ? poAll().find((x) => 'k:' + gKey(x) === idx) : idx >= 0 ? L.games[idx] : poGames()[-idx - 2]) || ui.lastPlayoff, { h, a, hf, af, full } = replay(g), m = me(), pov = h.id === m.id || a.id === m.id ? m : h, home = h.id === pov.id, mine = home ? hf : af;
  const my = g.score[home ? 0 : 1], their = g.score[home ? 1 : 0], names = Object.fromEntries([...hf, ...af].map((x) => [x.id, x.name]));
  let body = ''; const moments = full.plays.filter(lens()?.moments || ((p) => p.ev !== 'miss' && p.ev !== 'dreb'));   // Watch shows the moments; Play-by-play shows every possession
  if (ui.gameView === 'Plays' && !g.po) ui.gameView = 'Watch';
  if (ui.gameView === 'Impact') {
    const imp = mine.map((x) => [x.name, Math.round(impact(hf, af, g.setting, x.id, g.seed, 250) * 100)]).sort((p, q) => q[1] - p[1]);
    body = `<div class="card"><div class="eye"><span>Impact on winning</span><span>against a league-average athlete</span></div>${imp.map(([n, v]) => `<div class="imp"><b>${esc(n.split(' ')[0])}</b><div class="t"><i style="${v >= 0 ? `left:50%;width:${Math.min(50, v * 2.2)}%;background:var(--up)` : `right:50%;width:${Math.min(50, -v * 2.2)}%;background:var(--down)`}"></i></div><b class="num rt ${v >= 0 ? 'up' : 'down'}">${v > 0 ? '+' : ''}${v}%</b></div>`).join('')}</div>`;
  } else if (ui.gameView === 'Stats') {
    const tbl = (title, five) => `<div class="card"><div class="eye"><span>${title}</span></div><div class="r" style="grid-template-columns:1fr repeat(6,28px)"><span></span>${['Pts', 'Ast', 'Reb', 'Stl', 'Blk', 'TO'].map((s) => `<span class="cap rt">${s}</span>`).join('')}</div>${five.map((x) => { const s = full.stat[x.id]; return `<div class="r" style="grid-template-columns:1fr repeat(6,28px)"><b>${esc(x.name.split(' ')[0])}</b>${['pts', 'ast', 'reb', 'stl', 'blk', 'to'].map((k) => `<span class="num rt">${s[k]}</span>`).join('')}</div>`; }).join('')}</div>`;
    // One team at a time (Miles 2027-01-01: "use more tabs like stats your team theirs").
    const theirs = ui.statSide === 'theirs';
    body = `<div class="seg">${[['mine', 'Your team'], ['theirs', esc((home ? a : h).name)]].map(([k, n]) => `<button class="${theirs === (k === 'theirs') ? 'on' : ''}" data-act="statside" data-v="${k}">${n}</button>`).join('')}</div>` + (theirs ? tbl(`${esc((home ? a : h).name)} · their five`, home ? af : hf) : tbl('Your five', mine));
  } else if (ui.gameView === 'Plays' && g.po) { body = pbpBody(g, h, a, hf, af, full);
  } else { const key = g.seed + ':' + g.home; if (WATCH.key !== key) Object.assign(WATCH, { key, i: 0, playing: true });
    const wt = L.wt && L.wt.key === key && ui.wtOn === L.wt.at ? L.wt : null, opp = !g.po && apart() && idx >= 0 ? team(g.home === me().id ? g.away : g.home) : null;
    if (wt) { const el = Date.now() - wt.at; WATCH.speed = 1; clearTimeout(wtT); if (el < 0) { WATCH.i = 0; WATCH.playing = false; wtT = setTimeout(render, -el + 30); } else { WATCH.i = Math.min(moments.length, Math.floor(el / 1500)); WATCH.playing = WATCH.i < moments.length; } }
    wtNote = wt ? `<div class="pbtog">${Date.now() < wt.at ? 'Watching together. It starts in a few seconds.' : `Watching together with ${esc(ownerOf(team(wt.home === me().id ? wt.away : wt.home)))}.`}</div>` : opp?.human && (g.home === me().id || g.away === me().id) ? `<button class="btn line sm" data-act="wtstart" data-v="${idx}" style="margin-bottom:10px">Watch together with ${esc(ownerOf(opp))}</button>` : '';
    const ledW = together() && !isHost() && LIVEC?.key === key && LIVEC.m === 'w'; if (g.po) castWatch(key, moments.length);
    Object.assign(WATCH, { plays: moments, names: [h.name, a.name], colors: [colorOf(h), colorOf(a)], faces: Object.fromEntries([...hf.map((x) => [x.name, faceUrl(x, 96, colorOf(h))]), ...af.map((x) => [x.name, faceUrl(x, 96, colorOf(a))])]) });
    body = `${wtNote}<div class="card" style="padding:10px"><div class="court ${L.sport ? 'fld' : ''} ${L.sport === 'diamond' ? 'dia' : ''}" id="court" ${L.sport ? `style="background:${GROUND[L.sport]}"` : ''}>${FIELDS[L.sport || 'hoops']}${L.sport === 'football' ? '<i class="wend" id="wend" hidden></i><i class="wyard" id="wyard" hidden></i>' : ''}${L.sport ? '' : '<i class="whoop" id="whoop" hidden></i>'}<b class="wbig" id="wbig"></b><span class="wrule" id="wrule" hidden></span><i class="wspot" id="wspot" hidden></i>${L.sport === 'diamond' ? '<i class="wbase b1" hidden></i><i class="wbase b2" hidden></i><i class="wbase b3" hidden></i><b class="whome num" id="whome" hidden></b>' : ''}${L.sport === 'volleyball' ? '<span class="wsets num" id="wsets"></span>' : ''}
      <div class="wsb"><span><i style="background:#${WATCH.colors[0]}"></i>${esc(h.name)}</span><b class="num"><span id="ws0">0</span> – <span id="ws1">0</span></b><span>${esc(a.name)}<i style="background:#${WATCH.colors[1]}"></i></span></div><div class="wev" id="wev"></div><div class="wn dim" id="wn"></div></div>
      ${ledW ? '<div class="pbtog" style="margin:10px 0 0">Watching together. The host runs it.</div>' : ''}<div style="display:${ledW ? 'none' : 'flex'};gap:8px;margin-top:10px"><button class="btn sm" data-act="wplay" style="flex:1">${WATCH.playing ? 'Pause' : WATCH.i >= moments.length ? 'Watch again' : 'Play'}</button><div class="seg spd">${[0.5, 1, 2, 3].map((n) => `<button class="${WATCH.speed === n ? 'on' : ''}" data-act="wspeed" data-v="${n}">${n === 0.5 ? '.5x' : n + 'x'}</button>`).join('')}</div><button class="btn sm line" data-act="wend">Skip</button></div></div>
      <details class="card feed"><summary class="cap" style="cursor:pointer">Every play, as text</summary>${full.plays.slice(-80).map((p) => `<div><span>${esc(p.text)}</span><span class="num dim">${p.score[0]}–${p.score[1]}</span></div>`).join('')}</details>`; }
  const rules = Object.keys(g.setting.rules), live = ui.gameView === 'Plays' && g.po ? PBP.k < PBP.n : ui.gameView === 'Watch' && WATCH.i < moments.length;   // still playing: the final score waits
  const latest = idx >= 0 && g === [...L.games].reverse().find((x) => x.home === m.id || x.away === m.id), newest = latest && L.phase === 'season' && isHost() && stretchSpan()[2] >= 0;
  const ser = poSeries(g), sofar = ser.filter((x) => x.po.game <= g.po.game), won = (x) => (x.won === 'home') === (x.home === pov.id), sw = sofar.filter(won).length, sl = sofar.length - sw, nextG = ser.find((x) => x.po.game === g.po.game + 1), need = Math.ceil(seriesOf() / 2);
  return `<button class="close" data-act="close">×</button><div class="top"><b>${live ? 'Live' : 'Final'}</b>${latest && L.phase === 'season' ? `<span>Game ${L.round} of 22</span>` : g.po ? `<span>Playoffs${ser.length > 1 || seriesOf() > 1 ? ` · game ${g.po.game}` : ''}</span>` : ''}</div>
  <div class="card" ${live ? 'hidden' : ''}><div class="score"><div><small>${esc(pov.name)}</small><b style="color:${my > their ? 'var(--hot)' : 'inherit'}">${my}</b></div><span class="chip">${my > their ? `won by ${my - their}` : `lost by ${their - my}`}${g.po && seriesOf() > 1 ? `<br>series ${sw}–${sl}` : idx === -1 && ui.lastSeries ? `<br>series ${ui.lastSeries.mine}–${ui.lastSeries.theirs}` : ''}</span><div><small>${esc((home ? a : h).name)}</small><b style="color:${their > my ? 'var(--hot)' : 'inherit'}">${their}</b></div></div><div class="dim sm-t c" style="margin-top:8px">${esc(whyLine(g))}</div></div>
  <div class="seg stick">${['Impact', 'Stats', 'Watch', ...(g.po ? ['Plays'] : [])].map((v) => `<button class="${ui.gameView === v ? 'on' : ''}" data-act="gv" data-v="${v}">${v === 'Plays' ? 'Play-by-play' : v}</button>`).join('')}</div>${body}
  ${L.shared && !live && typeof idx === 'number' && idx >= 0 && (h.id === m.id || a.id === m.id) ? `<button class="btn line sm" data-act="gshare" data-v="game:${idx}" style="margin-bottom:11px">Share to your group</button>` : ''}
  ${newest && !live ? `<button class="btn hot" data-act="play1" style="margin-bottom:11px" ${cannotPlay(L) ? 'disabled' : ''}>Sim next game</button>` : ''}
  ${g.po && !live && nextG ? (poGames().includes(nextG) ? `<button class="btn hot" data-act="pgamew" data-v="${poGames().indexOf(nextG)}" style="margin-bottom:11px">Watch game ${nextG.po.game}</button>` : `<button class="btn hot" data-act="pgamek" data-v="${gKey(nextG)}" style="margin-bottom:11px">Game ${nextG.po.game}</button>`) : ''}
  ${g.po && !live && !nextG && seriesOf() > 1 ? `<div class="card dark c" style="margin-bottom:11px"><div class="cap" style="color:rgba(255,255,255,.6)">The round</div><b style="font-size:20px">${pov.id === m.id ? (sw >= need ? `You win it ${sw}–${sl}` : sl >= need ? `You lose it ${sw}–${sl}` : `${sw}–${sl}`) : `${esc((sw >= need ? pov : team(home ? g.away : g.home)).name)} win it ${Math.max(sw, sl)}–${Math.min(sw, sl)}`}</b></div>` : ''}
  <div class="card"><div class="eye"><span>In play · at ${esc(h.region.name)}</span></div><div class="chips">${floorChips(h.region)}${rules.map((r) => `<span class="chip">${esc(RULES[r].name)}</span>`).join('')}</div></div>`;
}

function teamSheet(id) {
  const t = team(id);
  return `<button class="close" data-act="close">×</button><div class="top"><b>${esc(t.name)}</b></div><div class="dim sm-t" style="margin:-8px 0 12px">${esc(t.region?.name || '')} · ${t.w}–${t.l} · cap ${one(spent(t))} of ${capNow()}</div>
  ${t.region ? `<div class="card">${kindCard(t.region)}</div>` : ''}${t.coach ? `<div class="card">${kindCard(t.coach)}</div>` : ''}
  ${t.you ? '' : `<button class="btn hot" data-act="trade" data-v="${t.id}" style="margin-bottom:11px">Trade with ${esc(t.name)}</button>`}
  ${teamStatsCard(t)}
  <div class="card"><div class="eye"><span>Athletes</span><span>overall</span></div>${t.athletes.map((a) => { const kn = t.you || knows(L, me(), a), v = kn ? a : mid(a); return `<button class="r" style="grid-template-columns:auto 1fr auto 34px" data-act="athlete" data-v="${a.id}">${face(a)}<div><b>${esc(a.name)}</b><small>${kindOf(a)} · ${a.age} · ${a.seasons} left · paid ${one(a.paid)}</small></div>${eq(v)}<b class="num rt">${kn ? '' : '~'}${overall(v)}</b></button>`; }).join('')}</div>`;
}
function tradeSheet(teamId) {
  const m = me(), other = team(teamId), give = ui.give ||= [], get = ui.get ||= [], sweet = ui.sweet || 0;
  const any = give.length || get.length || sweet, no = any ? cannotTrade(L, m.id, other.id, give, get, sweet, 0) : 'Tick what you get and what you give.';
  const paid = (T, ids) => ids.reduce((x, id) => x + (assetsOf(L, T).find((c) => c.id === id)?.paid ?? 0), 0), after = spent(m) + paid(other, get) - paid(m, give);
  const row = (T, c, list, act) => { const on = list.includes(c.id), kn = c.kind !== 'athlete' || T.you || knows(L, m, c), v = kn ? c : mid(c);
    return `<button class="r" style="grid-template-columns:22px 1fr auto 34px" data-act="${act}" data-v="${c.id}"><span class="rank" style="${on ? 'background:var(--ink);color:#fff' : ''}">${on ? '✓' : ''}</span><div style="display:flex;gap:10px;align-items:center">${c.kind === 'athlete' ? `<span data-act="athlete" data-v="${c.id}" style="display:flex">${face(c, 36)}</span>` : ''}<div><b>${esc(c.name)}</b><small>${c.kind === 'athlete' ? `${kindOf(c)} · paid ${one(c.paid)} · ${c.seasons} left` : c.kind === 'pick' ? 'Next draft' : c.kind === 'coach' ? `Head coach · ${c.system ? esc(c.line.replace(/strength (\d)\./, 'level $1 of 3.')) : W[c.lifts] + ' +' + c.boost}` : c.kind === 'region' ? 'Region · swap for a region' : `House rule · ${esc(RULES[c.rule]?.line || c.line)}`}</small></div></div>${c.kind === 'athlete' ? eq(v) : '<span></span>'}<b class="num rt">${c.kind === 'athlete' ? (kn ? '' : '~') + overall(v) : ''}</b></button>`; };
  const side = lopsided(L, give, get, sweet, 0);
  return `<button class="close" data-act="close">×</button><div class="top"><b>Trade with ${esc(other.name)}</b></div>
  <div class="card"><div class="eye"><span>You get</span><span>tap to add · tap a face for the card</span></div>${assetsOf(L, other).map((c) => row(other, c, get, 'get')).join('')}</div>
  <div class="card"><div class="eye"><span>You give</span><span>tap to add</span></div>${assetsOf(L, m).map((c) => row(m, c, give, 'give')).join('')}
    <div class="r" style="grid-template-columns:1fr auto auto auto"><div><b>Shift points</b><small>you have ${m.shift}</small></div><button class="btn sm line" data-act="sweet" data-v="-1">−</button><b class="num" style="min-width:20px;text-align:center">${sweet}</b><button class="btn sm line" data-act="sweet" data-v="1">+</button></div></div>
  <div class="card" style="padding:12px 14px"><div class="eye" style="margin-bottom:6px"><span>Your cap after</span><span class="num ${after > capNow() ? 'down' : ''}">${one(after)} of ${capNow()}</span></div><div class="meter"><i style="width:${Math.min(100, Math.round((after / capNow()) * 100))}%"></i></div></div>
  ${any && side >= 75 ? `<div class="card"><b>One-sided trade.</b><div class="dim sm-t">${side}% of what is in it goes one way. In a league with other people, they could stop this.</div></div>` : ''}
  ${ui.tradeMsg ? `<div class="card"><b>${esc(ui.tradeMsg)}</b></div>` : ''}
  <button class="btn hot" data-act="offer" data-v="${other.id}" ${no ? 'disabled' : ''}>Offer it</button>${no && any ? `<div class="dim sm-t c" style="margin-top:8px">${esc(no)}</div>` : ''}
  <div class="dim sm-t c" style="margin-top:10px">Contracts come with their cards. Cap room itself is never traded.</div>`;
}

// ---------- playoffs, one step at a time so you can choose ----------
const seriesOf = () => ([3, 7].includes(L.set?.series) ? L.set.series : 1);
// Where a franchise's season ended (Miles 2026-12-30): the round it lost in, or champion. Read from the rounds already played.
function finishOf(po, id) {
  if (!po) return null; if (po.champion === id) return { n: 4, line: 'Champion', mine: 'Champions. You won it all.' };
  const n = (po.history || []).findIndex((games) => games.some((g) => (g.won === 'home' ? g.away : g.home) === id)); if (n < 0) return null;
  return [{ n, line: 'Lost in the first round', mine: 'Your season ended in the first round.' }, { n, line: 'Lost in the second round', mine: 'You made it to the second round.' }, { n, line: 'Lost in the semifinals', mine: 'Congratulations: you made the semifinals.' }, { n, line: 'Lost in the final', mine: 'Congratulations: you made the final.' }][Math.min(n, 3)];
}
const finishCard = () => { const f = finishOf(L.po, me().id), place = L.po?.place?.[me().id]; return f ? `<div class="card ${f.n >= 2 ? 'dark' : ''} c"><div class="cap" style="${f.n >= 2 ? 'color:rgba(255,255,255,.6)' : ''}">Your season</div><b style="font-size:19px">${f.mine}</b><div class="dim sm-t" style="margin-top:3px">${place ? `You finished the regular season ${place}${['st', 'nd', 'rd'][place - 1] || 'th'}, ${me().w}–${me().l}.` : ''}</div></div>` : ''; };
function startPlayoffs() {
  const rank = standings(L).map((t) => t.id);
  L.po = { place: Object.fromEntries(rank.map((id, i) => [id, i + 1])), alive: rank.slice(4), waiting: rank.slice(0, 4), left: null, pairs: [], results: [], out: [], round: 0, choice: {}, fives: {} };
  L.phase = 'playoffs'; stepPlayoffs();
}
// The playoffs move on by themselves until a person has to choose: who to play, or which five. Their own phone answers; any phone carries on.
function stepPlayoffs() {
  const po = L.po, by = (a, b) => po.place[a] - po.place[b], mine = me().id;
  if (po.champion) return;
  if (!po.left) { po.left = [...po.alive].sort(by); po.pairs = []; po.results = []; po.choice = {}; po.fives = {}; }
  while (po.left.length > 1) {
    const picker = po.left[0]; let opp = po.left[po.left.length - 1];
    if (human(team(picker))) { const c = po.choice[picker]; if (!c || !po.left.includes(c) || c === picker) return; opp = c; }
    po.left = po.left.filter((id) => id !== picker && id !== opp); po.pairs.push([picker, opp]);
  }
  while (po.results.length < po.pairs.length) {
    const [hid, aid] = po.pairs[po.results.length], h = team(hid), a = team(aid);
    if ([hid, aid].some((id) => human(team(id)) && !po.fives[id])) return;
    const five = (T) => (po.fives[T.id] ? T.athletes.filter((x) => po.fives[T.id].includes(x.id)) : undefined);
    // A round is 1 game, or the first to 2 of 3, or to 4 of 7 (league setting). The better rank hosts games 1, 2, 5 and 7 (1 and 3 of three).
    const need = Math.ceil(seriesOf() / 2), w = [0, 0], scores = []; let last;
    for (let k = 0; w[0] < need && w[1] < need; k++) { const flip = need === 2 ? k === 1 : need === 4 ? [2, 3, 5].includes(k) : false, H = flip ? a : h, A = flip ? h : a;
      const g = playMatch(H, A, L.seed * 5000 + L.season * 400 + po.round * 20 + po.results.length + k * 100003 + (po.redo || 0) * 7919, { homeFive: five(H), awayFive: five(A) }), { plays, ...kept } = g;   // po.redo: a round that was undone to be played again gets new dice
      w[(g.won === 'home') !== flip ? 0 : 1]++; scores.push(flip ? [g.score[1], g.score[0]] : g.score); last = kept; kept.po = { round: po.round, game: k + 1, pair: hid + ':' + aid, final: po.alive.length + po.waiting.length === 2 }; for (const id of [hid, aid]) if (human(team(id))) ((po.games ||= {})[id] ||= []).push(kept); }
    po.results.push(need === 1 ? last : { home: hid, away: aid, won: w[0] > w[1] ? 'home' : 'away', score: w, games: scores });
    if (hid === mine || aid === mine) { ui.lastPlayoff = last; ui.lastSeries = need > 1 ? { mine: w[hid === mine ? 0 : 1], theirs: w[hid === mine ? 1 : 0] } : null; }
  }
  const winners = po.results.map((g) => (g.won === 'home' ? g.home : g.away));
  po.out.push(...po.results.map((g) => (g.won === 'home' ? g.away : g.home)).sort((a, b) => po.place[b] - po.place[a]));
  (po.history ||= []).push(po.results.map((g) => ({ home: g.home, away: g.away, score: g.score, won: g.won })));
  po.shown = po.results; po.alive = [...winners, ...po.waiting].sort(by); po.waiting = []; po.left = null; po.round++;
  if (po.alive.length === 1) { po.out.push(po.alive[0]); po.champion = po.alive[0]; }
}
// The bracket: one column a round, each team with its region's mark. Nobody knows a later round's games until they are picked,
// because the best team left chooses who they play; so later rounds show open places, never fixed lines.
function bracketCard() {
  const po = L.po; if (!po) return ''; const h = po.history || [], names = ['Round 1', 'Round 2', 'Semis', 'Final'], sizes = [4, 4, 2, 1], mine = me().id;
  const mark = (t) => (t.region ? `<img src="${art(t.region.name, 'f_auto,q_auto,w_96,c_limit')}" alt="" loading="lazy">` : '<i></i>');
  const line = (t, score, win) => `<div class="${win ? 'w' : ''}">${mark(t)}<span>${esc(t.name)}</span><b class="num">${score ?? ''}</b></div>`;
  const game = (ids, g) => { const T = ids.map(team), w = g ? (g.won === 'home' ? 0 : 1) : -1; if (g && hidPair(g.home, g.away)) return `<div class="bg ${ids.includes(mine) ? 'mine' : ''}">${line(team(g.home), '?', false) + line(team(g.away), '?', false)}</div>`;
    return `<div class="bg ${ids.includes(mine) ? 'mine' : ''}">${g ? line(T[w], g.score[w], true) + line(T[1 - w], g.score[1 - w], false) : line(T[0]) + line(T[1])}</div>`; };
  const cols = names.map((nm, n) => { let body = '';
    if (n < h.length) body = h[n].map((g) => game([g.home, g.away], g)).join('');
    else if (n === h.length && !po.champion) { const pairs = po.left ? po.pairs : [], done = po.left ? po.results : [];
      body = pairs.map((pr, i) => game(pr, done[i])).join('');
      for (let k = pairs.length; k < sizes[n]; k++) body += `<div class="bg open">${k === pairs.length && po.left?.length > 1 ? esc(team(po.left[0]).name) + ' picks next' : 'Picked next'}</div>`; }
    else for (let k = 0; k < sizes[n]; k++) body += `<div class="bg open">${k ? 'Next best picks' : 'Best team left picks'}</div>`;
    return `<div><div class="cap" style="margin-bottom:6px">${nm}</div>${body}</div>`; });
  return `<div class="card"><div class="eye"><span>Bracket</span><span>${po.champion ? 'finished' : 'the best team left picks who they play'}</span></div><div class="brk">${cols.join('')}</div></div>`;
}
function playoffScreen() {
  const po = L.po, m = me(), you = m.id, inIt = po.alive.includes(you) || po.waiting.includes(you);
  const head = `<div class="top"><b>Playoffs</b><span>Round ${Math.min(po.round + 1, 4)} · ${seriesOf() === 1 ? 'one game each' : 'best of ' + seriesOf()}</span></div>`;
  const shown = po.shown ? `<div class="card"><div class="eye"><span>Last round</span></div>${po.shown.map((g) => `<div class="r" style="grid-template-columns:1fr auto"><div><b>${esc(team(g.won === 'home' ? g.home : g.away).name)}</b><small>beat ${esc(team(g.won === 'home' ? g.away : g.home).name)}</small></div><b class="num">${Math.max(...g.score)}–${Math.min(...g.score)}</b></div>`).join('')}</div>` : '';
  const fin = po.champion && (po.history?.[po.history.length - 1] || [])[0], myHid = poGames().some(hidGame);
  if (po.champion && fin && hidPair(fin.home, fin.away)) return `${head}<div class="card dark c"><div class="cap" style="color:rgba(255,255,255,.6)">The final</div><b style="font-size:22px">It has been played.</b><div class="dim sm-t" style="margin-top:4px">${isHost() ? 'Open it below and play it for the room. The champion shows when it ends.' : 'The host will show it to everyone. No peeking.'}</div></div>${playoffGamesCard()}${bracketCard()}${isHost() ? '<button class="btn line" data-act="summer">Skip the final and go to the summer</button>' : ''}`;
  if (po.champion) return `${head}<div class="card dark c"><div class="cap" style="color:rgba(255,255,255,.6)">Champion</div><b style="font-size:26px">${esc(team(po.champion).name)}</b></div>${po.champion === you ? '' : finishCard()}${playoffGamesCard()}${bracketCard()}<button class="btn hot" data-act="summer" ${lead() ? '' : 'disabled'}>${lead() ? 'Go to the summer' : 'The host moves on to the summer'}</button>`;
  const myPair = po.left === null ? null : po.pairs.slice(po.results.length).find((p) => p.includes(you));
  if (myPair && po.left.length < 2 && !po.fives[you]) {
    const opp = team(myPair[0] === you ? myPair[1] : myPair[0]), host = team(myPair[0]);
    // The five-picker, made readable (Miles 2026-12-29: "couldn't see what my full team was and how things were multiplied... so I
    // just blindly picked"): what this screen is, the five as ONE team (alone → together, per number), the chance to win with
    // them, and a way back to the best five. It opens on the best five, so doing nothing is a fine choice.
    const st = settingOf(host, team(myPair[1])), bestIds = pickFive(coached(m, m.athletes), st).map((a) => a.id);
    const sel = ui.sel ||= [...bestIds], isBest = sel.length === N5() && sel.every((id) => bestIds.includes(id));
    const mine = fiveOf(m, sel), oppFive = pickFive(coached(opp, opp.athletes), st);
    const ch = sel.length === N5() ? Math.round((host.id === you ? winChance(mine, oppFive, st, 7, 200) : 1 - winChance(oppFive, mine, st, 7, 200)) * 100) : null;
    return `${head}<div class="card dark"><b style="font-size:16px">Playoff ${seriesOf() === 1 ? 'game' : 'round'} against ${esc(opp.name)}</b><div class="dim sm-t" style="margin-top:3px">${seriesOf() === 1 ? 'One game: lose and your season is over.' : `Best of ${seriesOf()}: first to ${Math.ceil(seriesOf() / 2)} wins. These five play every game of it.`} Pick the 5 who play. Your other ${m.athletes.length - 5} sit out. At ${esc(host.region.name)}. They cannot see your five.</div>
      <button class="btn sm" style="background:#fff;color:var(--ink);margin-top:11px" data-act="fivebest" data-v="${bestIds.join(',')}">Pick my best five and play</button><div class="dim sm-t" style="margin-top:7px">The game chooses the strongest five for this floor. Or build your own below.</div></div>
    ${fiveCard(mine, sel.length === N5() ? st : null, ch, isBest, 'bestfive')}
    <div class="card"><div class="eye"><span>${esc(opp.name)} · their 8</span><span>${planSees(m) ? `Game plan ${abilities(m).plan}: you see ${planSees(m)} who start` : 'you cannot see who starts'}</span></div>${[...opp.athletes].sort((x, y) => overall(y) - overall(x)).map((a) => `<div class="r" style="grid-template-columns:1fr auto 30px"><div><b>${esc(a.name)}</b><small>${kindOf(a)}${oppFive.slice(0, planSees(m)).some((x) => x.id === a.id) ? ' · <b class="yours">starts</b>' : ''}</small></div>${eq(onFloor(a, st))}<b class="num rt">${overall(a)}</b></div>`).join('')}<div class="dim sm-t" style="margin-top:9px">Five of these play. A higher Game plan shows you more of the five.</div></div>
    <div class="card"><div class="eye"><span>Your ${m.athletes.length} athletes · tap to swap</span><span>${sel.length} of ${N5()} in</span></div><div class="dim sm-t" style="margin-bottom:6px">This floor changes these numbers:</div><div class="chips" style="margin-bottom:10px">${floorChips(host.region)}</div>${m.athletes.map((a) => `<button class="r" style="grid-template-columns:22px 1fr auto 30px;${sel.includes(a.id) ? '' : 'opacity:.55'}" data-act="tog" data-v="${a.id}"><span class="rank" style="${sel.includes(a.id) ? 'background:var(--ink);color:#fff' : ''}">${sel.includes(a.id) ? '✓' : ''}</span><div style="display:flex;gap:10px;align-items:center">${face(a, 36)}<div><b>${esc(a.name)}</b><small>${kindOf(a)} · ${sel.includes(a.id) ? 'plays' : 'sits'}</small></div></div>${eq(onFloor(a, st))}<b class="num rt">${overall(a)}</b></button>`).join('')}<div class="dim sm-t" style="margin-top:9px">Every bar here is after this floor's changes.</div></div>
    <button class="btn hot" data-act="five" ${sel.length === N5() ? '' : 'disabled'}>Play with these five</button>`;
  }
  if (po.left && po.left[0] === you && po.left.length > 1) {
    const opts = po.left.slice(1);
    return `${head}<div class="card dark"><b style="font-size:16px">You finished ${po.place[you]}${['st', 'nd', 'rd'][po.place[you] - 1] || 'th'}. Your pick.</b><div class="dim sm-t" style="margin-top:3px">Choose who comes to your floor. Look at a team first, then pick. You choose your five on the next screen.</div></div>
    ${opts.map((id) => { const o = team(id), s = settingOf(m, o), c = Math.round(winChance(pickFive(coached(m, m.athletes), s), pickFive(coached(o, o.athletes), s), s, 7, 200) * 100);
      const open = ui.peek === id;
      return `<div class="card"><div style="display:grid;grid-template-columns:1fr auto;gap:8px;align-items:center"><div><b style="font-size:16px">${esc(o.name)}</b> <span class="dim sm-t">${po.place[id]}th · ${o.w}–${o.l}</span><div class="dim sm-t" style="margin-top:2px">${esc(ownerOf(o))} · brings ${esc(RULES[o.away].name)}</div></div><div class="rt"><div class="big">${c}<span style="font-size:13px"> of 100</span></div><div class="cap">games won</div></div></div>
        ${open ? `<div style="margin-top:10px">${[...o.athletes].sort((x, y) => overall(y) - overall(x)).map((a) => `<div class="r" style="grid-template-columns:1fr auto 30px"><div><b>${esc(a.name)}</b><small>${kindOf(a)}</small></div>${eq(onFloor(a, s))}<b class="num rt">${overall(a)}</b></div>`).join('')}<div class="dim sm-t" style="margin-top:8px">Bars are on your floor. ${o.coach ? `Coach: ${esc(o.coach.name)}.` : ''}</div></div>` : ''}
        <div style="display:flex;gap:8px;margin-top:10px"><button class="btn line sm" data-act="peek" data-v="${id}">${open ? 'Hide their team' : 'See their 8'}</button><button class="btn sm" data-act="opp" data-v="${id}">Play ${esc(o.name)}</button></div></div>`; }).join('')}`;
  }
  const waitOn = po.left && po.left.length > 1 ? team(po.left[0]) : po.left ? team((po.pairs.slice(po.results.length)[0] || []).find((id) => human(team(id)) && !po.fives[id])) : null;
  return `${head}${myHid ? `<div class="card dark c"><b style="font-size:17px">Your round was played.</b><div class="dim sm-t" style="margin-top:4px">${isHost() ? 'Open it below to show the room.' : 'The host will show it to everyone.'}</div></div>` : inIt ? '' : finishCard() || '<div class="card dim">You are out. The rest play on.</div>'}${playoffGamesCard()}${bracketCard() || shown}${waitOn ? `<div class="card dim c">Waiting for ${esc(ownerOf(waitOn))} (${esc(waitOn.name)}) to choose.</div>` : '<button class="btn hot" data-act="ponext">Play the next round</button>'}`;
}

// ---------- summer: who stays, then the lottery ----------
function expiring() { const m = me(); return [...m.athletes, m.region, m.coach].filter((c) => c && c.seasons <= 1); }   // house rules never run out
const awardsCard = (y) => `<div class="card"><div class="eye"><span>Season ${y.season} awards</span></div>${(y.awards || []).map((a) => `<div class="r" style="grid-template-columns:1fr"><div><div class="cap" style="color:var(--hot)">${esc(a.name)}</div><b>${esc(a.who)}</b> <span class="dim sm-t">${esc(a.team)}</span><small>${esc(a.line)}</small></div></div>`).join('')}
  ${y.allLeague?.length ? `<div class="r" style="grid-template-columns:1fr"><div><div class="cap" style="color:var(--hot)">All-League five</div>${y.allLeague.map((a) => `<div><b>${esc(a.who)}</b> <span class="dim sm-t">${esc(a.team)}</span></div>`).join('')}</div></div>` : ''}
  ${y.manager ? `<div class="r" style="grid-template-columns:1fr"><div><div class="cap" style="color:var(--hot)">Manager of the Year</div><b>${esc(y.manager.team)}</b><small>${esc(y.manager.line)}</small></div></div>` : ''}</div>`;
function summerScreen() {
  const ex = expiring();
  const sm = me();
  const region = sm.region ? (() => { const g = sm.region, d = ui.dev || {}, room = capNow() - spent(sm);
    return `<div class="card"><div class="eye" style="margin-bottom:0"><span>Develop your region</span><span>one change a summer · ${one(room)} cap free</span></div>${regionGrowth(g, d.track || '')}
      <div class="eye" style="margin-top:14px"><span>Or reroll one thing</span><span>3 cap, this season only</span></div>${[['plus', 'Floor plus', W[Object.keys(g.floor).find((k) => g.floor[k] > 0)]], ['minus', 'Floor minus', W[Object.keys(g.floor).find((k) => g.floor[k] < 0)]], ['trains', 'Training room', W[g.trains]]].map(([id, t, now]) => `<button data-act="dev" data-v="${id}" class="r" style="grid-template-columns:1fr auto;width:100%;text-align:left"><div><b>${t}</b><small>Now ${now}. A new attribute at random, and it stays.</small></div><span class="chip ${d.track === id ? 'f' : ''}" style="--c:var(--ink)">${d.track === id ? 'Chosen' : '3 cap'}</span></button>`).join('')}
      <div class="dim sm-t" style="margin-top:8px">An upgrade's cap joins the region's cost every year. A reroll's 3 cap is paid for the coming season only and uses no upgrade.</div>
      <div class="dim sm-t" style="margin-top:8px">${d.track ? 'Chosen. Tap it again to leave the region as it is.' : 'Tap a track to choose it.'} It happens when the summer ends, if you keep the region and the cap allows it.</div></div>`; })() : '';
  const clinic = sm.coach?.cat && SYSTEMS[sm.coach.system] ? `<div class="card"><div class="eye"><span>Coach clinic</span><span>${esc(sm.coach.name)} · ${CONF_WORDS[confOf(sm.coach)]} confidence</span></div>${(sm.coach.conf ?? 50) < 95 ? `<div class="dim sm-t" style="margin-bottom:10px">This season's record moves confidence when the summer ends. A clinic adds 10 more and costs 2 cap for as long as you hold this coach.</div><button class="btn sm ${ui.clinic ? 'hot' : 'line'}" data-act="clinic">${ui.clinic ? 'Going to a clinic · tap to cancel' : 'Send to a clinic · 2 cap'}</button>` : '<div class="dim sm-t">Confidence is as high as it goes.</div>'}</div>` : '';
  const work = workSlots(sm) ? `<div class="card"><div class="eye"><span>Summer work</span><span>up to 2 points each</span></div>${Array.from({ length: workSlots(sm) }, (_, n) => `<div style="display:flex;gap:8px;margin-bottom:8px"><select data-work="${n}" data-f="id" style="flex:1;min-width:0"><option value="">Nobody</option>${sm.athletes.map((a) => `<option value="${a.id}" ${ui.work?.[n]?.id === a.id ? 'selected' : ''}>${esc(a.name)} · ${overall(a)} of ${a.potential}</option>`).join('')}</select><select data-work="${n}" data-f="attr">${ATTRS.map((k) => `<option value="${k}" ${(ui.work?.[n]?.attr ?? 'scoring') === k ? 'selected' : ''}>${W[k]}</option>`).join('')}</select></div>`).join('')}<div class="dim sm-t">Your Development (${abilities(sm).development}) sets how many athletes. Each gains up to 2 in the number you choose, never past what they can reach. Saved as you choose.</div></div>` : '';
  const shift = sm.shift > 0 ? `<div class="card"><div class="eye"><span>${sm.shift} Shift point${sm.shift > 1 ? 's' : ''} to spend</span><span>they carry over</span></div><div class="dim sm-t" style="margin-bottom:8px">Each one moves 1 from one of an athlete's numbers to another. Tap an athlete, then Move.</div>${sm.athletes.map((a) => `<button class="r" style="grid-template-columns:auto 1fr auto" data-act="athlete" data-v="${a.id}">${face(a, 34)}<div><b>${esc(a.name)}</b><small>Overall ${overall(a)} · ${5 - (a.shifted || 0)} moves left</small></div><span class="chip o" style="--c:var(--ink)">Move</span></button>`).join('')}<button class="btn sm line" data-act="shiftplan" style="margin-top:10px">Suggest how to spend them</button></div>${shiftPlanCard()}` : '';
  const contracts = `<div class="card"><div class="eye"><span>Contracts ending</span><span>price tag, less ${dealOff(me())} for your Dealing</span></div>
  ${ex.map((c) => { const tag = resignTag(me(), c), on = ui.keep[c.id] !== false;
    return `<button class="r" style="grid-template-columns:1fr auto auto" data-act="keep" data-v="${c.id}"><div><b>${esc(c.name)}</b><small>${c.kind === 'athlete' ? `Overall ${overall(c)} · age ${c.age}` : c.kind === 'rule' ? 'House rule' : c.kind === 'coach' ? 'Head coach' : 'Region'}</small></div><span class="num dim">${one(tag)}</span><span class="chip ${on ? 'f' : ''}" style="--c:var(--ink)">${on ? 'Keep' : 'Let go'}</span></button>`; }).join('') || '<div class="dim">Nothing ends this summer.</div>'}</div>
  <div class="dim sm-t c" style="margin-bottom:11px">Anything you let go joins the draft board.</div>`;
  const rules = sm.rules.length ? `<div class="card"><div class="eye"><span>Your house rules</span><span>they stay with your team</span></div>${sm.rules.map((c) => { const out = !!ui.drop?.[c.id]; return `<button class="r" style="grid-template-columns:1fr auto" data-act="droprule" data-v="${c.id}"><div><b>${esc(RULES[c.rule]?.name || c.name)}</b><small>${esc(RULES[c.rule]?.line || c.line)}</small></div><span class="chip ${out ? '' : 'f'}" style="--c:var(--ink)">${out ? 'Let go' : 'Keep'}</span></button>`; }).join('')}<div class="dim sm-t" style="margin-top:9px">House rules never run out and cost nothing more. Let one go only if you want to draft a different one: you pick its replacement in the next draft.</div></div>` : '';
  const done = `${L.shared ? `<button class="btn ${L.summer?.[me().id] ? 'line' : 'hot'}" data-act="ready" style="margin-bottom:10px">${L.summer?.[me().id] ? 'Choices saved. Save again' : 'Save my choices'}</button><div class="dim sm-t c" style="margin-bottom:10px">Ready: ${L.teams.filter((t) => t.human && L.summer?.[t.id]).length} of ${L.teams.filter((t) => t.human).length} managers</div>` : ''}
  <button class="btn hot" data-act="lottery" ${apart() ? (allSaved() ? '' : 'disabled') : isHost() ? '' : 'disabled'}>${apart() ? (allSaved() ? 'Everyone is set. Run the lottery' : L.summer?.[me().id] ? 'The lottery runs when everyone has saved' : 'Save your choices first') : isHost() ? 'Run the lottery' : 'The host runs the lottery'}</button>`;
  // One thing at a time (Miles 2027-01-01: "a series of pop-ups that has them focus on one thing instead of … a giant screen").
  const steps = [['How it went', 'Your season, and the playoff games to look back at.', finishCard() + playoffGamesCard()],
    region && ['Your region', 'Summer is the only time a region can be upgraded: one change, paid from your cap.', region],
    clinic && ['Your coach', 'Send your coach to a clinic, or leave them as they are.', clinic],
    work && ['Summer work', 'Choose who works on what before next season.', work],
    shift && ['Shift points', 'Spend the points you earned, or keep them for later.', shift],
    ['Contracts', 'Who stays. Everyone is set to Keep; tap anyone you want to let go.', contracts],
    rules && ['House rules', 'They stay with you. Let one go only to draft a different one.', rules],
    ['Finish', 'Everything is chosen. The lottery sets the draft order, then the draft begins.', done]].filter(Boolean);
  const i = Math.max(0, Math.min(ui.sumStep || 0, steps.length - 1)), [title, line, body] = steps[i], last = i === steps.length - 1;
  return `<div class="top"><b>Summer</b><span>Season ${L.season} is over</span></div>
  <div class="card dark"><div class="cap" style="color:rgba(255,255,255,.6)">Step ${i + 1} of ${steps.length}</div><b style="font-size:20px;display:block;margin-top:2px">${title}</b><div class="dim sm-t" style="margin-top:3px">${line}</div>
    <div class="sdots">${steps.map((x, n) => `<button class="${n === i ? 'on' : n < i ? 'was' : ''}" data-act="sumstep" data-v="${n}" aria-label="${x[0]}"></button>`).join('')}</div></div>
  ${body}
  ${last ? (i ? `<button class="btn sm line" data-act="sumstep" data-v="${i - 1}" style="margin-top:10px">Back</button>` : '') : `<div style="display:flex;gap:8px;margin-bottom:10px">${i ? `<button class="btn line" data-act="sumstep" data-v="${i - 1}" style="flex:0 0 auto;width:auto;padding:0 18px">Back</button>` : ''}<button class="btn hot" data-act="sumstep" data-v="${i + 1}" style="flex:1">Next: ${steps[i + 1][0]}</button></div><button class="btn sm line" data-act="sumstep" data-v="${steps.length - 1}">Skip the rest · keep my team as it is</button>`}`;
}
function lotteryScreen() {
  const order = L.draft.order, n = ui.shown, done = n >= order.length;
  const drawing = n < 3, win = drawing && ui.drawn ? order[n] : null;
  return `<div class="top"><b>Lottery</b><span>Season ${L.season} draft order</span></div>
  <div class="drum ${win ? 'done' : ''}">${drawing ? L.teams.map((t, i) => `<div class="ball ${t.id === win ? 'win' : ''}" style="left:${8 + ((i * 37) % 84)}%;top:${10 + ((i * 53) % 70)}px;--dx:${((i * 29) % 40) - 20}px;--dy:${((i * 17) % 30) - 15}px;animation-delay:-${i * 0.13}s">${t.you ? '★' : i + 1}</div>`).join('') : `<div class="c" style="color:#fff;padding-top:44px;font-weight:700">The rest go worst to best.</div>`}</div>
  <div class="card">${order.slice(0, n).map((id, i) => `<div class="slot ${i === n - 1 ? 'new' : ''}"><span class="rank">${i + 1}</span><b>${esc(team(id).name)}</b><span class="dim sm-t">${i < 3 ? 'drawn' : ''}</span></div>`).join('') || '<div class="dim c">The first three picks are drawn. The earlier you went out, the more chances.</div>'}</div>
  ${done && ui.devNote ? `<div class="card"><div class="eye"><span>Your region and coach</span></div><b>${esc(ui.devNote)}</b></div>` : ''}${done && L.book?.length ? awardsCard(L.book[L.book.length - 1]) : ''}
  ${done ? `<div class="card"><div class="eye"><span>Your athletes over the summer</span></div>${(ui.changes || L.changes || []).filter((c) => c.team === me().id).map((c) => `<div class="r" style="grid-template-columns:1fr auto"><div><b>${esc(c.name)}</b><small>${c.why}</small></div><b class="num ${c.to > c.from ? 'up' : c.to < c.from ? 'down' : 'dim'}">${c.from} → ${c.to}</b></div>`).join('')}</div><button class="btn hot" data-act="todraft" ${lead() ? '' : 'disabled'}>${lead() ? 'Go to the draft' : 'The host opens the draft'}</button>` : `<button class="btn hot" data-act="draw">${drawing ? 'Draw pick ' + (n + 1) : 'Show the rest'}</button>`}`;
}

// ---------- draw and act ----------
function render() { try { draw(); } catch (e) { console.error(e); if (ui.sheet) { ui.sheet = null; try { draw(); } catch {} } } }
function draw() {
  const app = $('#app'); useSport(L?.sport);
  if (!L) { app.innerHTML = start(); $('#tabs').innerHTML = ''; return; }
  if (ui.tab !== 'League') ui.lgTap = false;
  if (L.phase === 'draft' && ui.tab === 'League' && !ui.lgTap) ui.tab = 'Draft';   // arriving in a draft lands on it; tapping League still opens League
  // Outside a draft the Draft tab is where free agents are signed. With a full franchise there is nothing you can take, so the tab
  // is dimmed, not hidden (Miles 2026-12-29: "just dim the draft tab dont hide it"); you can still open it to look.
  const inDraft = L.phase === 'draft' || L.phase === 'lobby';
  app.innerHTML = sportStrip() + sportText({ League: leagueScreen, Team: teamScreen, Draft: () => (L.phase === 'lobby' ? '<div class="top"><b>Draft</b></div><div class="card dim">The draft opens when the host starts it.</div>' : draftScreen()), Help: helpScreen }[ui.tab === 'Rules' ? 'Help' : ui.tab]());
  $('#tabs').innerHTML = ['League', 'Team', 'Draft', 'Help'].map((t) => `<button class="${ui.tab === t ? 'on' : ''}" data-act="tab" data-v="${t}"><svg viewBox="0 0 24 24">${ICON[t]}</svg>${t === 'Draft' && !inDraft ? 'Trade' : t}</button>`).join('');
  let land = $('#landed'); if (!land) { land = document.createElement('div'); land.id = 'landed'; document.body.appendChild(land); }
  land.hidden = !ui.landed; if (ui.landed && land.dataset.at !== String(ui.landed.at)) { land.dataset.at = ui.landed.at; land.innerHTML = `<div class="lcard">${ui.landed.img ? `<img src="${ui.landed.img}" alt="">` : ''}<div class="cap" style="color:rgba(255,255,255,.7)">${L.phase === 'draft' || !L ? 'You picked' : 'Signed'}</div><b>${esc(ui.landed.name)}</b><span>${esc(ui.landed.kind)}</span></div>`; }
  const sh = $('#sheet'), keep = ui.sheet && ui.sheetKey === String(ui.sheet) ? sh.querySelector('.in')?.scrollTop || 0 : 0;   // adding to a trade must not jump back to the top
  sh.hidden = !ui.sheet; if (ui.sheet) sh.innerHTML = sportText(`<div class="in ${ui.sheetKey === String(ui.sheet) ? '' : 'new'}">${{ athlete: athleteSheet, game: gameSheet, team: teamSheet, trade: tradeSheet, rules: () => '<button class="close" data-act="close">×</button>' + rulesScreen(), tv: tvSheet }[ui.sheet[0]](ui.sheet[1])}</div>`);
  if (ui.sheet && ui.sheetKey !== String(ui.sheet)) for (const el of sh.querySelectorAll('.score b')) { const to = +el.textContent, t0 = performance.now(); if (!to) continue; const step = (t) => { const k = Math.max(0, Math.min(1, (t - t0) / 900)); el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); }
  if (keep) { const box = sh.querySelector('.in'); if (box) box.scrollTop = keep; }
  if (ui.sheet?.[0] === 'game' && ui.gameView === 'Watch') watchRun(); else clearTimeout(WATCH.t);
  ui.sheetKey = ui.sheet ? String(ui.sheet) : null; fillQr(); draftBar();
}
let timer = null, wtT = null, wtNote = '';
// The countdown changes only the clock and its ring. Redrawing the whole screen every second made the bars and faces jump.
// The draft clock on every screen (Miles 2026-12-30): a strip above the tabs says who is picking and how long is left, wherever
// you are. Tap it to go to the draft. On the Draft tab itself the big clock is already there, so the strip stays away.
function draftBar() {
  let el = $('#dbar'); if (!el) { el = document.createElement('button'); el.id = 'dbar'; el.dataset.act = 'tab'; el.dataset.v = 'Draft'; document.body.insertBefore(el, $('#tabs')); }
  const on = L && L.phase === 'draft' && L.draft.started !== false && ui.tab !== 'Draft', t = on ? onClockNow() : null; el.hidden = !t; if (!t) return;
  const mine = !!t.you && !t.auto, time = (mine || L.shared) && !noLimit() && (t.you || t.human) ? Math.floor(ui.clock / 60) + ':' + String(Math.max(0, ui.clock % 60)).padStart(2, '0') : '';
  el.className = mine ? 'me' : ''; el.innerHTML = `<span>${mine ? 'You are up' : esc(t.name) + ' is picking'}</span>${time ? `<b class="num ${ui.clock <= 10 ? 'low' : ''}">${time}</b>` : ''}<i>${mine ? 'Pick now' : 'Draft'} ›</i>`;
}
function tickClock(full) { draftBar(); const c = $('#clock'), ring = $('#ring'); if (!c || !ring) return; const mine = onClockNow()?.you; c.textContent = mine && noLimit() ? '∞' : mine ? Math.floor(ui.clock / 60) + ':' + String(ui.clock % 60).padStart(2, '0') : '—'; ring.style.background = `conic-gradient(var(--hot) ${mine ? Math.min(100, Math.round((ui.clock / full) * 100)) : 0}%,#e6e2d7 0)`; }
const onClockNow = () => (L?.phase === 'draft' ? onClock(L) : null);
function draftTick() {
  clearTimeout(timer); draftBar(); if (!L || L.phase !== 'draft') return;
  if (L.draft.started === false) return;   // the order is on screen; nobody picks until Start (Miles 2026-12-30)
  const t = onClock(L); if (!t) { L.phase = 'season'; L.picks = {}; ui.tab = 'League'; save(); return render(); }
  // Auto-draft for everyone (the host's setting, or every person turned theirs on): nobody is watching, so the rest of the draft
  // is made in one go and saved once (Miles 2027-01-01: "it should just go immediate").
  if ((isHost() || apart()) && (L.set?.autoAll || (L.shared ? L.teams.filter((x) => x.human).every((x) => x.auto) : me()?.auto))) {
    if (pushing) { timer = setTimeout(draftTick, 200); return; }
    let n = 0, x; while (L.phase === 'draft' && (x = onClock(L)) && n++ < 3000) autoPick(L, x.id);
    if (L.phase === 'draft' && !onClock(L)) { L.phase = 'season'; L.picks = {}; } if (L.phase !== 'draft') { ui.tab = 'League'; if (L.set) delete L.set.autoAll; } else if (L.shared) L.draft.since = Date.now();
    save(); return render(); }
  if (L.shared && L.phase === 'draft') {   // turns across phones: the host's phone picks for the computer, and for a person whose time ran out
    const since = L.draft.since || (L.draft.since = Date.now()), left = noLimit() ? 999 : Math.max(0, secs() - Math.floor((Date.now() - since) / 1000));
    if (t.you && !t.auto && qNext(t)) { timer = setTimeout(() => { if (pushing) return draftTick(); const x = onClock(L), c = x?.you && qNext(x); if (c) { qTake(x, c); L.draft.since = Date.now(); say(`${c.name} was taken for you.`); hush = true; save(); render(); } draftTick(); }, 500); return; }
    if (apart() && (!t.human || t.auto || qNext(t))) { timer = setTimeout(() => { if (pushing) return draftTick(); let x, n = 0, c; while (L.phase === 'draft' && (x = onClock(L)) && n++ < 3000) { if (!x.human || x.auto) autoPick(L, x.id); else if ((c = qNext(x))) qTake(x, c); else break; } if (L.phase === 'draft' && !onClock(L)) { L.phase = 'season'; L.picks = {}; } L.draft.since = Date.now(); if (L.phase !== 'draft') ui.tab = 'League'; hush = true; save(); render(); draftTick(); }, isHost() ? 300 : 1200 + Math.random() * 2500); return; }
    if (isHost() && (t.you ? t.auto : !t.human || t.auto || left <= 0)) { timer = setTimeout(() => { if (pushing) return draftTick(); autoPick(L, t.id); L.draft.since = Date.now(); const over = L.phase !== 'draft'; if (over) ui.tab = 'League'; save(); if (over || (ui.tab === 'Draft' && !ui.sheet)) render(); draftTick(); }, ui.fast || L.teams.filter((x) => x.human).every((x) => x.auto) ? 60 : 900); return; }   // every person on auto-draft: nobody is watching, so it runs straight through
    ui.clock = left; timer = setTimeout(() => { if (t.you && left <= 0) { autoPick(L, t.id); L.draft.since = Date.now(); save(); } tickClock(secs()); draftTick(); }, 1000); return; }
  if (!t.you || t.auto) { timer = setTimeout(() => { autoPick(L, t.id); const over = L.phase !== 'draft'; if (over) ui.tab = 'League'; save(); if (over || (ui.tab === 'Draft' && !ui.sheet)) render(); draftTick(); }, ui.fast || me().auto ? 0 : 900); return; }   // auto-draft alone: it just goes
  ui.fast = false;
  if (noLimit()) return;   // no clock: the draft waits for my pick
  timer = setTimeout(() => { ui.clock--; if (ui.clock <= 0) { autoPick(L, t.id); ui.clock = secs(); save(); render(); } else tickClock(secs()); draftTick(); }, 1000);
}
// The last person to turn auto-draft on is told what it does: with everyone on auto, the rest of the draft is made at once.
const lastAutoOk = () => L.phase !== 'draft' || L.draft.started === false || L.teams.some((x) => x.id !== me().id && (L.shared ? x.human : x.you) && !x.auto) || confirm('Everyone is now on auto-draft. This will sim the rest of the draft right away.');
const acts = {
  manager(v) { ui.manager = v; }, who(v) { ui.who = v; },
  // Picking a sport. Only one that is built can be picked; the others say they are coming.
  sport(v) { const sp = SPORTS[v]; if (!sp) return; if (sp.live) { ui.sport = v; return; } say(`${sp.name} is coming. Hoops is ready now.`); return 'wait'; },
  addsport() { ui.addSport = !ui.addSport; ui.addAsk = null; }, sportnow() { ui.addSport = false; },
  // Go to another of this league's sports. Nothing is saved by looking: it only changes what this device shows.
  sportgo(v) { if (!ROOT || v === (L.sport || 'hoops')) return; if (v !== rootSport() && !ROOT.more?.[v]) return;
    if (v === rootSport()) { L = ROOT; AT = null; } else { AT = v; L = enter(ROOT, v); }
    try { AT ? localStorage.setItem(atKey(ROOT), AT) : localStorage.removeItem(atKey(ROOT)); } catch {}
    Object.assign(ui, { tab: L.phase === 'draft' ? 'Draft' : 'League', lgView: 'Now', sheet: null, sel: null, line: null, five: null, strat: null, addSport: false, addAsk: null, vs: false, clock: secs() }); useSport(L.sport); draftTick(); },
  // Add a sport to this league: a tap, then a tap to be sure. It opens with its own draft of the league's own athletes.
  addgo(v) { const sp = SPORTS[v]; if (!sp || sportsIn().includes(v)) return;
    if (!sp.live) { say(`${sp.name} is coming.`); return 'wait'; }
    if (!isHost()) { say('The host adds a sport.'); return 'wait'; }
    if (ui.addAsk !== v) { ui.addAsk = v; return; }
    const R = ROOT, S = foundLeague(Math.floor(Math.random() * 1e6) + 1, { size: R.teams.length, league: R.name, set: R.set, sport: v, people: peopleOf(R) });
    S.draft.started = false; for (const t of S.teams) { const r = R.teams.find((x) => x.id === t.id); if (r?.auto) t.auto = true; }
    (R.more ||= {})[v] = S; R.year ||= 1; acts.sportgo(v); toast = `${sp.name} is added. Its draft is ready to start.`; setTimeout(() => { toast = ''; render(); }, 4000); },
  plan(v) { soft = true; const m = me(); if (v && !(!L.sport && v === 'balanced')) m.plan = v; else delete m.plan; },
  signin() { signIn(); return 'wait'; },
  set(v) { const [k, x] = v.split(':'); ui.set[k] = k === 'order' ? x : k === 'auto' || k === 'versus' ? x === '1' : +x; ui.setTouched = true; },
  auto() { if (!me().auto && !lastAutoOk()) return 'wait'; me().auto = !me().auto; if (L.shared) push(); draftTick(); }, autoplan(v) { if (v) me().autoPlan = v; else delete me().autoPlan; if (L.shared) push(); }, teamview(v) { ui.teamView = v; }, teamgo(v) { ui.tab = 'Team'; ui.teamView = v; },
  sharednew() { const name = (ui.teamname || 'Your team').trim(), ch = MANAGERS.find((c) => c.id === ui.manager), lname = (ui.leaguename || '').trim() || name + ' league';
    const st = foundLeague(Math.floor(Math.random() * 1e6) + 1, { name, league: lname, color: ui.color, set: { ...ui.set, seconds: ui.set.seconds === 30 && !ui.setTouched ? 60 : ui.set.seconds }, sport: ui.sport }), mine = st.teams.find((t) => t.you);
    setManager(mine, ch); Object.assign(mine, { human: true, owner: blv.name, auto: !!ui.set.auto }); Object.assign(st, { shared: true, host: mine.id, phase: 'lobby', offers: [], summer: {} });
    api('create', { name: lname, team: mine.id, state: { ...st, teams: st.teams.map((t) => ({ ...t, you: undefined })) } }).then((d) => { SH = { code: d.code, version: d.version, team: mine.id }; adopt({ state: st, version: d.version, members: [{ team_id: mine.id, name: blv.name, me: true }] }); ui.tab = 'League'; render(); }).catch((e) => say(e.message)); return 'wait'; },
  joingo() { const v = ($('#joincode')?.value || '').trim().toUpperCase(); if (!/^[A-Z0-9]{6}$/.test(v)) throw new Error('A league code is six letters or numbers.'); ui.joinCode = v; ui.joinInfo = null; joinLook(); },
  ownleague() { ui.joinCode = ''; ui.joinInfo = null; ui.making = true; },
  sharedjoin() { ui.joining = true; const code = (ui.joinCode || '').trim().toUpperCase(), name = (ui.teamname || 'Your team').trim(), ch = MANAGERS.find((c) => c.id === ui.manager) || MANAGERS[0];
    (async () => { let d = await api('get', { code });
      if (!d.me) { for (let n = 0; n < 4 && !d.me; n++) { const taken = new Set(d.members.map((x) => x.team_id)), free = d.state.teams.find((t) => !taken.has(t.id) && !t.human); if (!free) throw new Error('That league is full.'); const j = await api('join', { code, team: free.id }); d = await api('get', { code }); if (j.team_id) d.me = j.team_id; }
        if (!d.me) throw new Error('Could not take a franchise. Try again.');
        SH = { code, version: d.version, team: d.me }; adopt(d); const mine = me(); Object.assign(mine, { human: true, owner: blv.name, name, ...(ui.color ? { color: ui.color } : {}) }); setManager(mine, ch); await push(); }
      else { SH = { code, version: d.version, team: d.me }; adopt(d); }
      ui.joinCode = ''; ui.joinInfo = null; ui.joining = false; ui.tab = 'League'; render(); draftTick(); })().catch((e) => { ui.joining = false; say(e.message); }); render(); return 'wait'; },
  sharedopen(v) { const [code, team] = v.split(':'); SH = { code, version: 0, team }; localStorage.setItem(SHARED_KEY, JSON.stringify(SH)); pull().then(() => { ui.tab = 'League'; render(); }); return 'wait'; },
  // Leagues: open one of yours, go back to the list (nothing is erased), remove one, open this one to friends.
  open(v) { SH = null; localStorage.removeItem(SHARED_KEY); L = openSolo(v); rooted(); if (!L) throw new Error('That league is not on this device any more.'); dedupeNames(L); coachFix(L); ui.tab = L.phase === 'draft' ? 'Draft' : 'League'; ui.sheet = null; ui.clock = secs(); draftTick(); },
  waitview(v) { ui.waitView = v; render(); return 'wait'; },
  // The host sets how a sport's draft works until it starts: each sport of a league keeps its own (Miles 2027-01-01).
  lset(v) { if (!isHost() || L.phase !== 'draft' || L.draft.started !== false) return 'wait'; const [k, x] = v.split(':'), n = +x; L.set ||= {};
    if (k === 'autoAll') { if (n) L.set.autoAll = true; else delete L.set.autoAll; } else if (k === 'order') { if (L.season !== 1) return 'wait'; L.set.order = x === 'straight' ? 'straight' : 'snake'; L.draft.snake = x !== 'straight'; } else if (SETTINGS[k]?.includes(n)) L.set[k] = n; else return 'wait'; ui.clock = secs(); },
  autoset(v) { if (v === '1' && !me().auto && !lastAutoOk()) return 'wait'; me().auto = v === '1'; },
  how() { ui.how = !ui.how; }, qr() { ui.qr = !ui.qr; },
  making() { ui.making = true; },
  home() { clearTimeout(timer); ui.last = L ? (L.shared ? SH?.code : L.lid) : ui.last; ui.making = false; if (L && !L.shared) save(); SH = null; localStorage.removeItem(SHARED_KEY); localStorage.removeItem(CUR); L = null; ROOT = null; AT = null; ui.tab = 'League'; ui.sheet = null; if (blv) api('mine').then((d) => { ui.mine = d; render(); }).catch(() => {}); },
  forget(v) { const x = SOLO.find((y) => y.lid === v); if (!x || !confirm(`Remove ${x.name || 'this league'} from this device? This cannot be undone.`)) return 'wait'; localStorage.removeItem(slot(v)); SOLO = SOLO.filter((y) => y.lid !== v); localStorage.setItem(IDX, JSON.stringify(SOLO)); },
  invite() { if (!blv) { signIn(); return 'wait'; } const st = L, mine = me(), lid = L.lid;
    Object.assign(mine, { human: true, owner: blv.name }); Object.assign(st, { shared: true, host: mine.id, offers: st.offers || [], summer: st.summer || {} });
    api('create', { name: st.name || mine.name + ' league', team: mine.id, state: outgoing() }).then((d) => { SH = { code: d.code, version: d.version, team: mine.id }; adopt({ state: st, version: d.version, members: [{ team_id: mine.id, name: blv.name, me: true }] });
      if (lid) { localStorage.removeItem(slot(lid)); SOLO = SOLO.filter((x) => x.lid !== lid); localStorage.setItem(IDX, JSON.stringify(SOLO)); localStorage.removeItem(CUR); }
      say(`League code ${d.code}. Send it to your friends.`); }).catch((e) => { delete st.shared; delete st.host; delete mine.human; say(e.message); }); return 'wait'; },
  sharelink() { const url = location.origin + '/hoops/?league=' + SH.code; if (navigator.share) navigator.share({ title: 'Draft Party', text: `Join my Draft Party league. Code ${SH.code}`, url }).catch(() => {}); else acts.copylink(); return 'wait'; },
  copylink() { const link = location.origin + '/hoops/?league=' + SH.code; (navigator.clipboard?.writeText(link) || Promise.reject()).then(() => { ui.copied = Date.now(); render(); setTimeout(() => { ui.copied = 0; render(); }, 1900); }, () => say(link)); return 'wait'; },
  startdraft() { L.phase = 'draft'; L.draft.started = false; ui.tab = 'Draft'; },
  begin() { L.draft.started = true; L.draft.since = Date.now(); ui.clock = secs(); draftTick(); },
  pool(v) { ui.pool = v; }, bkind(v) { ui.bkind = v; }, rulesopen() { ui.sheet = ['rules', 0]; }, tvopen() { ui.tvWho = null; ui.sheet = ['tv', 0]; }, tvwho(v) { ui.tvWho = v; }, book(v) { ui.bookOpen = ui.bookOpen === +v ? null : +v; },
  block(v) { const m = me(), list = ((L.block ||= {})[m.id] ||= []); list.includes(v) ? list.splice(list.indexOf(v), 1) : list.push(v); },
  tradeget(v) { const T = L.teams.find((t) => !t.you && assetsOf(L, t).some((c) => c.id === v)); if (!T) return; ui.sheet = ['trade', T.id]; ui.back = null; ui.give = []; ui.get = [v]; ui.sweet = 0; ui.tradeMsg = ''; },
  cyc(v) { const c = ui.cycle || [], i = c.indexOf(ui.sheet[1]); if (i >= 0) ui.sheet = ['athlete', c[(i + +v + c.length) % c.length]]; },
  back() { ui.sheet = ui.back; ui.back = null; },
  found() { const name = (ui.teamname || 'Your team').trim(); L = foundLeague(Math.floor(Math.random() * 1e6) + 1, { name, league: (ui.leaguename || '').trim() || name + ' league', color: ui.color, set: ui.set, sport: ui.sport }); ROOT = L; AT = null; L.draft.started = false; if (ui.set.auto) me().auto = true; const ch = MANAGERS.find((c) => c.id === ui.manager); if (ch) setManager(me(), ch); ui.tab = 'Draft'; ui.clock = secs(); ui.leaguename = ''; },
  tab(v) { ui.tab = v; ui.region = null; ui.lgTap = v === 'League'; }, statside(v) { ui.statSide = v; }, regview(v) { ui.regView = v; }, coachview(v) { ui.coachView = v; }, intro() { ui.introDone = true; }, by(v) { ui.by = v; if (XTRA[ui.sort]) ui.sort = 'scoring'; }, lead(v) { ui.lead = v; }, stop(v) { ui.stop = +v; }, region(v) { ui.region = v; },
  release(v) { const a = me().athletes.find((x) => x.id === v); if (confirm(`Let ${a.name} go? You keep paying ${one(a.paid)} for ${a.seasons} more season${a.seasons > 1 ? 's' : ''}.`)) { release(L, me().id, v); ui.sheet = null; } }, kind(v) { ui.kind = v; }, sort(v) { ui.old = ui.sort === v ? !ui.old : false; ui.sort = v; }, close() { if (ui.sheet?.[0] === 'game' && typeof ui.sheet[1] === 'string' && LIVEC?.key && ui.sheet[1] === 'k:' + LIVEC.key && !isHost()) ui.unfollow = LIVEC.key; ui.sheet = null; ui.back = null; }, gv(v) { ui.gameView = v; }, pbpnext() { PBP.k = Math.min(PBP.n, PBP.k + 1); render(); speak(); return 'wait'; },
  voice(v) { ui.voice = v; liveSent = ''; if (v === 'phone' && VO) { VO.src = SILENT; VO.play().catch(() => {}); } render(); return 'wait'; },   // the tap is what lets a phone play sound later
  pbpend() { PBP.k = PBP.n; render(); return 'wait'; },
  pgamek(v) { ui.sheet = ['game', 'k:' + v]; ui.gameView = 'Plays'; },
  athlete(v) { const T = L.teams.find((t) => t.athletes.some((a) => a.id === v)); ui.cycle = T ? T.athletes.map((a) => a.id) : ui.listIds?.includes(v) ? ui.listIds : null;   // Next and Prev walk that team, or the list it was opened from
    ui.back = ui.sheet && ui.sheet[0] !== 'athlete' ? ui.sheet : ui.sheet ? ui.back : null; ui.sheet = ['athlete', v]; }, game(v) { ui.sheet = ['game', +v]; ui.gameView = 'Impact'; },
  skip() { ui.fast = true; draftTick(); },
  pick(v) { const c = L.board.find((x) => x.id === v), was = L.phase; ui.landed = { name: c.name, kind: c.kind === 'athlete' ? kindOf(c) : c.kind === 'rule' ? 'House rule' : c.kind === 'coach' ? 'Head coach' : 'Region', img: c.kind === 'athlete' ? faceUrl(c, 240, colorOf(me())) : c.kind === 'region' ? art(c.name, 'f_auto,q_auto,w_480,c_limit') : '', at: Date.now() }; setTimeout(() => { if (ui.landed && Date.now() - ui.landed.at >= 1900) { ui.landed = null; render(); } }, 2000); take(L, me().id, v, c.kind === 'athlete' && c.age < 25 ? 3 : 2); if (L.shared) L.draft.since = Date.now(); ui.clock = secs(); if (was === 'draft' && L.phase !== 'draft') ui.tab = 'League'; else if (was === 'draft' && fullNow()) { ui.tab = 'Team'; ui.teamView = 'Athletes'; if (!L.shared) ui.fast = true; }   // nothing left to fill: the draft closes for you, and alone the rest runs at once
    draftTick(); },
  pre() { fillRosters(L); if (cannotPlay(L)) throw new Error(cannotPlay(L));
    for (const o of L.offers || []) if (o.status === 'accepted') { const no = cannotTrade(L, o.from, o.to, o.give, o.get, o.sweet, 0); if (no) o.status = 'failed'; else { trade(L, o.from, o.to, o.give, o.get, o.sweet, 0); o.status = 'done'; } } },
  // Athletes can change after every game now, not once a stretch. Several games at once keep one list of what changed.
  play() { L.growth = null; const [, b] = stretchSpan(); while (L.round < b) { acts.pre(); playRound(L); growAfterGame(L, foci(), { keep: true }); } ui.stop = 0; },
  lgview(v) { ui.lgView = v; },
  skipseason() { if (!ui.skipAsk) { ui.skipAsk = true; setTimeout(() => { if (ui.skipAsk) { ui.skipAsk = false; render(); } }, 4000); return; } ui.skipAsk = false;
    L.growth = null; while (L.round < 22 && stretchSpan()[2] >= 0) { acts.pre(); playRound(L); growAfterGame(L, foci(), { keep: true }); } L.nextFive = {}; ui.stop = 0; ui.lgView = 'Standings'; },
  simperson() { if (ui.simAsk !== 'person') { ui.simAsk = 'person'; setTimeout(() => { if (ui.simAsk) { ui.simAsk = null; render(); } }, 4000); return; } ui.simAsk = null;
    const stop = L.round + toPerson(); L.growth = null; while (L.round < stop && stretchSpan()[2] >= 0) { acts.pre(); playRound(L); growAfterGame(L, foci(), { keep: true }); } L.nextFive = {}; ui.stop = 0; },
  play1() { acts.pre(); const fives = L.set?.versus ? Object.fromEntries(Object.entries(L.nextFive || {}).filter(([, x]) => x.round === L.round).map(([id, x]) => [id, x.ids])) : {}; playRound(L, { fives }); L.nextFive = {}; growAfterGame(L, foci()); ui.stop = 0;
    const g = [...L.games].reverse().find((x) => x.home === me().id || x.away === me().id); if (g) { ui.sheet = ['game', L.games.indexOf(g)]; ui.gameView = 'Watch'; } },   // Sim: the game plays out on the court
  lineset() { const x = ui.line || []; if (x.length !== 5) throw new Error('Choose five first.'); soft = true; me().lineup = [...x]; },
  lineauto() { soft = true; me().lineup = null; ui.line = null; },
  focus() { me().focus = Array.from({ length: workSlots(me()) }, (_, n) => ({ id: document.querySelector(`[data-focus="${n}"][data-f=id]`)?.value || '', attr: document.querySelector(`[data-focus="${n}"][data-f=attr]`)?.value || 'scoring' })); },
  oaccept(v) { const o = L.offers.find((x) => x.id === v), no = cannotTrade(L, o.from, o.to, o.give, o.get, o.sweet, 0); if (no) { o.status = 'failed'; throw new Error(no); } o.status = 'accepted'; },
  odecline(v) { L.offers.find((x) => x.id === v).status = 'declined'; },
  ostop(v) { const o = L.offers.find((x) => x.id === v), m = me().id, out = L.teams.filter((t) => t.human && t.id !== o.from && t.id !== o.to); o.stops.includes(m) ? o.stops.splice(o.stops.indexOf(m), 1) : o.stops.push(m); if (out.length && o.stops.length >= Math.ceil(out.length * 0.5)) o.status = 'stopped'; },
  playoffs() { for (const t of L.teams) if (!human(t)) { autoShift(L, t.id); autoCoachShift(L, t.id); }   // franchises the computer runs spend their Shift points before the playoffs
    startPlayoffs(); },
  shiftplan() { ui.shiftPlan = planShift(L, me().id); }, shiftno() { ui.shiftPlan = null; }, shiftdo() { const n = autoShift(L, me().id, ui.shiftPlan || []); ui.shiftPlan = null; toast = `${n} Shift point${n === 1 ? '' : 's'} spent.`; setTimeout(() => { toast = ''; render(); }, 3500); },
  dev(v) { ui.dev = ui.dev?.track === v ? null : { track: v }; }, clinic() { ui.clinic = !ui.clinic; }, allgames() { ui.allGames = !ui.allGames; },
  wplay() { ui.wtOn = null; if (!WATCH.playing && WATCH.i >= WATCH.plays.length) WATCH.i = 0; WATCH.playing = !WATCH.playing; }, wspeed(v) { ui.wtOn = null; WATCH.speed = +v || 1; }, wend() { ui.wtOn = null; WATCH.i = WATCH.plays.length; WATCH.playing = false; }, pgame(v) { ui.sheet = ['game', -2 - +v]; ui.gameView = 'Impact'; }, ponext() { const had = poGames().length; stepPlayoffs(); poOpen(had); },
  opp(v) { soft = true; const had = poGames().length; L.po.choice[me().id] = v; ui.peek = null; stepPlayoffs(); poOpen(had); }, peek(v) { ui.peek = ui.peek === v ? null : v; },
  // Apart: I'm set (or I take it back). When the last person is set, this phone plays the games in the same save.
  setme() { if (!apart() || L.phase !== 'season') return 'wait'; const id = me().id; if (L.ok?.at !== okKey()) L.ok = { at: okKey(), ids: {} };
    if (L.ok.ids[id]) delete L.ok.ids[id]; else { if (cannotPlay(L)) throw new Error(cannotPlay(L)); L.ok.ids[id] = 1; }
    soft = true; if (allSet()) { soft = false; apartRun(); } },
  gwatch(v) { (ui.gw ||= {})[+v] = true; ui.sheet = ['game', +v]; ui.gameView = 'Watch'; }, gdone() { localStorage.setItem(sawKey(), L.season + ':' + L.round); ui.gw = {}; ui.lgView = 'Now'; window.scrollTo(0, 0); render(); return 'wait'; },
  pace() { if (!isHost()) return 'wait'; const R = ROOT || L; R.set ||= {}; if (apart()) { if (!confirm("Everyone is here? Timers come back on, and you run the games from your phone.")) return 'wait'; R.set.pace = 'here'; L.ok = null; } else delete R.set.pace; if (L.phase === 'draft') { L.draft.since = Date.now(); setTimeout(draftTick, 0); } },
  nudge(v) { const t = team(v), w = waitingOn().find((x) => x.t.id === v); if (!t || !w) return 'wait'; const url = location.origin + '/hoops/?league=' + SH.code, text = `${L.name || 'Our league'} is waiting on you: ${w.what}. It takes a minute.`;
    if (navigator.share) navigator.share({ title: 'Draft Party', text, url }).catch(() => {}); else { navigator.clipboard?.writeText(text + ' ' + url); say('Reminder copied. Paste it in a text.'); } return 'wait'; },
  // The host, after three days of waiting on one manager: the computer makes that one choice with their plan.
  forthem(v) { const t = team(v), w = waitingOn().find((x) => x.t.id === v); if (!isHost() || !apart() || !t || !w || !waitedLong(t)) return 'wait'; if (!confirm(`Let the computer choose for ${ownerOf(t)}? This cannot be taken back.`)) return 'wait';
    if (L.phase === 'draft') { autoPick(L, t.id); L.draft.since = Date.now(); setTimeout(draftTick, 0); }
    else if (L.phase === 'season') { if (L.ok?.at !== okKey()) L.ok = { at: okKey(), ids: {} }; L.ok.ids[t.id] = 1; apartRun(); }
    else if (L.phase === 'playoffs') { const po = L.po; if (w.what === 'pick who to play') po.choice[t.id] = po.left[po.left.length - 1]; else { const pr = po.pairs[po.results.length], h = team(pr[0]), a = team(pr[1]); po.fives[t.id] = pickFive(coached(t, t.athletes), settingOf(h, a)).map((x) => x.id); } stepPlayoffs(); }
    else if (L.phase === 'summer') (L.summer ||= {})[t.id] = { keep: {}, drop: {}, work: [], dev: null, clinic: false }; },
  // No chat in the game (Miles 2027-01-02: "I don't want to be a group text by any means"): a ready line and the league link go into
  // the group chat people already have.
  gshare(v) { const [kind, id] = String(v).split(':'), nm = L.name || 'Our league', url = location.origin + '/hoops/?league=' + SH.code; let text = '';
    if (kind === 'wait') { const w = waitingOn(); if (!w.length) return 'wait'; text = `${nm} is waiting on ${w.map((x) => `${ownerOf(x.t)} (${x.what})`).join(', ')}.`; }
    else if (kind === 'game') { const g = L.games[+id]; if (!g) return 'wait'; const h = team(g.home), a = team(g.away), hw = g.won === 'home'; text = `${nm}, game ${g.round + 1}: ${(hw ? h : a).name} ${g.score[hw ? 0 : 1]}, ${(hw ? a : h).name} ${g.score[hw ? 1 : 0]}.`; }
    else if (kind === 'trade') { const o = (L.offers || []).find((x) => String(x.id) === id); if (!o) return 'wait'; text = `Trade in ${nm}: ${team(o.from).name} gives ${o.giveNames.join(', ') || 'nothing'}; ${team(o.to).name} gives ${o.getNames.join(', ') || 'nothing'}.`; }
    if (!text) return 'wait';
    if (navigator.share) navigator.share({ title: 'Draft Party', text, url }).catch(() => {}); else { navigator.clipboard?.writeText(text + ' ' + url); say('Copied. Paste it in your group chat.'); } return 'wait'; },
  // Leaving (Miles 2027-01-02): the server takes the manager out, gives the team to the computer and passes host on, in one step.
  leave() { if (!L?.shared || !SH || ui.leaving) return 'wait'; const others = L.teams.filter((t) => t.human && t.id !== me().id), next = isHost() && others.length ? members.filter((x) => x.team_id !== me().id)[0] : null;
    if (!confirm(`Leave ${L.name || 'this league'}? The computer takes over ${me().name}.${next ? ` ${next.name} becomes the host.` : ''}${others.length ? '' : ' Nobody else is in it, so it will sit empty.'} You can come back with the league link while a team is open.`)) return 'wait';
    ui.leaving = true; const code = SH.code;
    (async () => { await api('leave', { code }); ui.leaving = false; localStorage.removeItem('draft-hoops-at:' + code); acts.home(); say('You left the league.'); })().catch((e) => { ui.leaving = false; say(e.message); });
    return 'wait'; },
  q(v) { const m = me(), q = (m.queue ||= []); if (q.includes(v)) q.splice(q.indexOf(v), 1); else q.push(v); soft = true; setTimeout(draftTick, 0); },
  // Watch together (Miles 2027-01-02): a season game between two managers. One starts it; both phones play it off the same
  // clock, so they stay together with no live line between them. Pausing or changing speed leaves the shared clock.
  wtstart(v) { const g = L.games[+v]; if (!g) return 'wait'; L.wt = { key: g.seed + ':' + g.home, idx: +v, at: Date.now() + 9000, by: me().id, home: g.home, away: g.away }; ui.wtOn = L.wt.at; WATCH.key = ''; ui.sheet = ['game', +v]; ui.gameView = 'Watch'; hush = true; },
  wtjoin() { const w = L.wt; if (!w) return 'wait'; ui.wtOn = w.at; WATCH.key = ''; (ui.gw ||= {})[w.idx] = true; ui.sheet = ['game', w.idx]; ui.gameView = 'Watch'; render(); return 'wait'; },
  bestfive() { ui.sel = null; }, vsopen(v) { ui.sel = null; ui.vsR = v != null && v !== '' ? +v : null; ui.vs = true; window.scrollTo(0, 0); }, vsclose() { ui.vs = false; ui.sel = null; ui.vsR = null; },
  vssave() { soft = true; if (apart()) ((L.vsFives ||= {})[me().id] ||= {})[vsR()] = [...ui.sel]; else (L.nextFive ||= {})[me().id] = { round: L.round, ids: [...ui.sel] }; ui.vs = false; ui.sel = null; ui.vsR = null; }, bestline() { ui.line = null; }, lineat(v) { ui.lineAt = v; ui.line = null; }, ltog(v) { const x = ui.line; if (!x) return; x.includes(v) ? x.splice(x.indexOf(v), 1) : x.length < N5() && x.push(v); },
  tog(v) { const s = ui.sel; s.includes(v) ? s.splice(s.indexOf(v), 1) : s.length < N5() && s.push(v); },
  five() { soft = true; const had = poGames().length; L.po.fives[me().id] = ui.sel; ui.sel = null; ui.lastPlayoff = null; stepPlayoffs(); poOpen(had); },
  fivebest(v) { ui.sel = v.split(','); acts.five(); },   // Miles 2026-12-30: "an option that says pick best"
  pgamew(v) { ui.sheet = ['game', -2 - +v]; ui.gameView = ui.gameView === 'Plays' || poGames()[+v]?.po?.final ? 'Plays' : 'Watch'; },
  summer() { L.phase = 'summer'; L.summer = {}; ui.keep = {}; ui.drop = {}; ui.sumStep = 0; }, sumstep(v) { ui.sumStep = +v; window.scrollTo(0, 0); }, droprule(v) { (ui.drop ||= {})[v] = !ui.drop[v]; },
  ready() { (L.summer ||= {})[me().id] = { keep: { ...ui.keep }, drop: { ...(ui.drop || {}) }, work: (ui.work || []).filter((x) => x && x.id).slice(0, workSlots(me())), dev: ui.dev?.track ? { track: ui.dev.track } : null, clinic: !!ui.clinic }; },
  keep(v) { ui.keep[v] = ui.keep[v] === false; },
  lottery() { const po = L.po, out = po.out.map(team), fin = Object.fromEntries(L.teams.map((t) => [t.name, finishOf(po, t.id)?.line])); if (!L.shared || !(L.summer ||= {})[me().id]) acts.ready();
    const fits = (t, c, tag) => spent(t) - c.paid + tag <= capNow();
    // One rookie class across a league's sports: the first sport to end its year makes the class, the others meet the same people.
    const many = ROOT && sportsIn().length > 1, sid = L.sport || 'hoops', y0 = ROOT?.year || 1, yr = ROOT?.done?.[sid] === y0 ? y0 + 1 : y0, cls = many ? ROOT.classes?.[yr] : null;
    const taken = many && !cls ? sportsIn().flatMap((id) => [...firstNames(id === rootSport() ? ROOT : ROOT.more[id])]) : null;
    ui.changes = endSeason(L, { out, champion: team(po.champion) }, { rookies: cls, taken, work: Object.fromEntries(Object.entries(L.summer).map(([id, x]) => [id, x.work || []])),
      drop: (t, c) => human(t) && L.summer[t.id]?.drop?.[c.id] === true,
      keep: (t, c, tag) => (human(t) ? L.summer[t.id]?.keep?.[c.id] !== false && fits(t, c, tag) : (c.kind !== 'athlete' || overall(c) >= 66) && fits(t, c, tag)) });
    if (many && !cls) ROOT.classes = { [yr]: classOf(L, sid === rootSport()) };   // only this year's class is kept
    sportDone(out.map((t) => t.id));
    for (const r of L.book[L.book.length - 1].table) r.po = fin[r.name]; ui.work = []; ui.devNote = '';
    for (const [id, x] of Object.entries(L.summer)) if (x.dev) { try { const g = developRegion(L, id, x.dev); if (id === me().id) ui.devNote = x.dev.track === 'trains' ? `${g.name} now trains ${W[g.trains]}.` : x.dev.track === 'plus' || x.dev.track === 'minus' ? `${g.name}'s floor is now ${Object.entries(g.floor).sort((p, q) => q[1] - p[1]).map(([k, n]) => floorSay(k, n)).join(', ')}.` : `${g.name}: ${regionTracks(g).find((t) => t.id === x.dev.track).now}.`; } catch (e) { if (id === me().id) ui.devNote = `Your region did not change: ${e.message}`; } }
    for (const [id, x] of Object.entries(L.summer)) if (x.clinic) { try { coachClinic(L, id); } catch (e) { if (id === me().id) ui.devNote += ` No clinic: ${e.message}`; } }
    { const c = me().coach; if (c?.cat) ui.devNote += `${ui.devNote ? ' ' : ''}${c.name}'s confidence is ${CONF_WORDS[confOf(c)].toLowerCase()}${c.last ? ` (${c.last > 0 ? '+' : '−'}${Math.abs(c.last)} this season)` : ''}.`; }
    ui.dev = null; ui.clinic = false;
    L.changes = ui.changes; L.po = null; L.summer = {}; L.phase = 'lottery'; ui.shown = 0; ui.drawn = false; },
  draw() { if (ui.shown < 3 && !ui.drawn) { ui.drawn = true; render(); setTimeout(() => { ui.shown++; ui.drawn = false; render(); }, 900); return 'wait'; } ui.shown = L.draft.order.length; },
  todraft() { L.phase = onClock(L) ? 'draft' : 'season'; if (L.phase === 'draft') L.draft.started = false; ui.tab = L.phase === 'draft' ? 'Draft' : 'League'; ui.clock = secs(); },
  away(v) { soft = true; const m = me(), ids = m.rules.map((c) => c.rule); m.away = v; const home = ids.filter((r) => r !== v); m.home = [home[0] ?? v, home[1] ?? home[0] ?? v]; },
  look(v) { look(L, me().id, v); }, color(v) { if (L) me().color = v; else ui.color = v; },
  team(v) { ui.sheet = ['team', v]; },
  trade(v) { ui.back = null; ui.sheet = ['trade', v]; ui.give = []; ui.get = []; ui.sweet = 0; ui.tradeMsg = ''; },
  tradefor(v) { const other = L.teams.find((t) => t.athletes.some((a) => a.id === v)); ui.back = null; ui.sheet = ['trade', other.id]; ui.give = []; ui.get = [v]; ui.sweet = 0; ui.tradeMsg = ''; },
  give(v) { const g = ui.give; g.includes(v) ? g.splice(g.indexOf(v), 1) : g.push(v); ui.tradeMsg = ''; },
  get(v) { const g = ui.get; g.includes(v) ? g.splice(g.indexOf(v), 1) : g.push(v); ui.tradeMsg = ''; },
  sweet(v) { ui.sweet = Math.max(0, Math.min(me().shift, (ui.sweet || 0) + +v)); ui.tradeMsg = ''; },
  offer(v) { const m = me(), other = team(v);
    if (L.shared && other.human) { const names = (T, ids) => ids.map((id) => assetsOf(L, T).find((c) => c.id === id)?.name || '');
      (L.offers ||= []).push({ id: 'o' + Date.now().toString(36), from: m.id, to: other.id, give: [...ui.give], get: [...ui.get], sweet: ui.sweet || 0, giveNames: names(m, ui.give), getNames: names(other, ui.get), side: lopsided(L, ui.give, ui.get, ui.sweet || 0, 0), status: 'offered', stops: [] });
      ui.give = []; ui.get = []; ui.sweet = 0; ui.tradeMsg = `Sent to ${ownerOf(other)}. If they agree, the league can still stop it before the next games.`; return; }
    if (accepts(L, other.id, ui.give, ui.get, ui.sweet || 0, 0)) { trade(L, m.id, other.id, ui.give, ui.get, ui.sweet || 0, 0); ui.give = []; ui.get = []; ui.sweet = 0; ui.tradeMsg = 'Done. The trade went through.'; }
    else ui.tradeMsg = `${other.name} said no. They want more.`; },
  cshift() { const n = +($('#cn')?.value || 1), from = $('#cf').value, to = $('#ct').value; let did = 0; try { for (; did < n; did++) shiftCoach(L, me().id, from, to); } catch (e) { if (!did) throw e; } },
  shift(v) { const n = +($('#sn')?.value || 1), from = $('#sf').value, to = $('#st').value; let did = 0; try { for (; did < n; did++) spendShift(L, me().id, v, from, to); } catch (e) { if (!did) throw e; } },   // 1 to 5 at once
};
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
  if (e.target.id === 'sheet') return;
  for (const [id, k] of [['teamname', 'teamname'], ['leaguename', 'leaguename'], ['joincode', 'joinCode']]) { const el = $('#' + id); if (el) ui[k] = k === 'joinCode' ? el.value.toUpperCase() : el.value; }   // what was typed survives the redraw
  let out; useSport(L?.sport); try { out = acts[b.dataset.act](b.dataset.v); } catch (err) { alert(err.message); }
  if (out === 'wait') return; if (L) save(); render();
});
$('#sheet').addEventListener('click', (e) => { if (e.target.id === 'sheet') { ui.sheet = null; ui.back = null; render(); } });
// Focus and summer work save themselves the moment they are chosen (Miles 2026-12-30: "don't make us save that").
document.addEventListener('change', (e) => { const el = e.target.closest?.('select'); if (!el || !L) return;
  if (el.dataset.focus != null) { acts.focus(); soft = true; save(); }
  if (el.dataset.work != null) { const n = +el.dataset.work; (ui.work ||= [])[n] = { id: document.querySelector(`[data-work="${n}"][data-f=id]`)?.value || '', attr: document.querySelector(`[data-work="${n}"][data-f=attr]`)?.value || 'scoring' }; } });
// ---------- start: a sign-in coming back, a league link, a league already open ----------
(async () => {
  const q = new URLSearchParams(location.search), code = q.get('blv_code'), league = (q.get('league') || '').toUpperCase();
  if (league) ui.joinCode = league;
  if (code || league) history.replaceState(null, '', location.pathname);
  if (code && /^[0-9a-f]{64}$/.test(code)) try { const r = await fetch('/api/signin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code }) }), d = await r.json(); if (r.ok) { blv = { id: d.id, name: d.name, at: Date.now() }; localStorage.setItem('world-blv', JSON.stringify(blv)); } } catch {}
  if (league && SH && SH.code !== league) { SH = null; localStorage.removeItem(SHARED_KEY); L = openSolo(); rooted(); }
  if (SH && blv) await pull(true); else if (SH) { SH = null; localStorage.removeItem(SHARED_KEY); L = openSolo(); rooted(); }
  // A link to a league you are already in opens it (a Bubble room, a new phone), no code to type again.
  if (league && !SH && blv) try { const mine = await api('mine'); ui.mine = mine; const row = mine.find((x) => x.code === league); if (row) { SH = { code: league, version: 0, team: row.team_id }; localStorage.setItem(SHARED_KEY, JSON.stringify(SH)); L = null; ROOT = null; AT = null; await pull(true); if (L) ui.joinCode = ''; else { SH = null; localStorage.removeItem(SHARED_KEY); } } } catch {}
  if (league && !SH) joinLook();
  if (league && !SH) { L = null; ROOT = null; AT = null; }   // a league link opens the start screen with the code filled in
  if (L && (!L.shared || isHost()) && dedupeNames(L) + coachFix(L)) save();   // leagues from before first names were unique
  // Miles 2026-12-30: opening the game shows your leagues to choose from, not the last one. A reload, the back button, a league
  // link and a Bubble room stay in the league they were in.
  const nav = performance.getEntriesByType?.('navigation')?.[0]?.type, stay = nav === 'reload' || nav === 'back_forward';
  if (L && !stay && !league && !code && !inRoom) acts.home();
  else if (blv && !SH) api('mine').then((d) => { ui.mine = d; render(); }).catch(() => {});
  render(); draftTick();
  setInterval(() => { if (SH && L && !document.hidden) pull(true); }, 4000);
})();
