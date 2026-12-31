// Draft Hoops, watched together (Miles 2026-12-30: "Playoffs should be watched together, and so whoever's the organizer should
// control it"). One of these per league code. It remembers one small thing: which game the organizer has up and which
// possession they are on. Phones and the TV read it about once a second; only the organizer can move it. Nothing private:
// the games are already public in the league, and this says only how far into one the room has got.
export class HoopsLive {
  constructor(ctx) { this.ctx = ctx; this.cur = undefined; this.host = undefined; this.clips = new Map(); }   // clips: the last few spoken calls, kept in memory only
  async load() { if (this.cur === undefined) { this.cur = (await this.ctx.storage.get('cur')) || null; this.host = (await this.ctx.storage.get('host')) || null; this.done = (await this.ctx.storage.get('done')) || []; } }   // done: games shown to the end
  async fetch(req) {
    await this.load(); const url = new URL(req.url), json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
    if (url.pathname === '/clip' && req.method === 'GET') { const c = this.clips.get(url.searchParams.get('sig') || ''); return c ? new Response(c, { headers: { 'content-type': 'audio/mpeg', 'cache-control': 'no-store', 'accept-ranges': 'bytes', 'content-length': String(c.byteLength) } }) : json(404, { error: 'Not ready.' }); }
    if (req.method === 'GET') return json(200, { cur: this.cur, age: this.cur ? Date.now() - this.cur.at : null, done: this.done });   // age: how long since the organizer last moved it
    const who = url.searchParams.get('p') || ''; if (!who) return json(401, { error: 'Sign in again.' });
    if (!this.host) { if (url.searchParams.get('claim') !== '1') return json(409, { needHost: true }); this.host = who; await this.ctx.storage.put('host', who); }   // the worker has just checked this person is the organizer
    if (this.host !== who) return json(403, { error: 'Only the organizer moves the game for everyone.' });
    if (url.pathname === '/host') return json(200, { ok: true });   // asked only: is this person the organizer?
    if (url.pathname === '/clip') { const sig = (url.searchParams.get('sig') || '').slice(0, 90), bytes = await req.arrayBuffer(); if (!sig || bytes.byteLength > 400000) return json(400, { error: 'Too long.' }); this.clips.set(sig, bytes); while (this.clips.size > 6) this.clips.delete(this.clips.keys().next().value); return json(200, { ok: true }); }
    let b; try { b = await req.json(); } catch { return json(400, { error: 'That could not be read.' }); }
    const key = typeof b.key === 'string' && b.key.length <= 80 ? b.key : null, k = Math.max(0, Math.min(400, Math.floor(+b.k) || 0)), n = Math.max(0, Math.min(400, Math.floor(+b.n) || 0));
    this.cur = key ? { key, k, n, at: Date.now(), v: b.v === 'tv' ? 'tv' : undefined, m: b.m === 'w' ? 'w' : undefined, sp: [0.5, 1, 2, 3].includes(+b.sp) ? +b.sp : undefined, p: b.p ? 1 : undefined } : null;   // m 'w': the organizer is on Watch (it plays by itself at speed sp; p: paused)   // s: the starters are being announced
    if (key && n > 0 && k >= n && !this.done.includes(key)) { this.done.push(key); if (this.done.length > 300) this.done.shift(); await this.ctx.storage.put('done', this.done); }   // v: the TV should say this possession out loud await this.ctx.storage.put('cur', this.cur);
    return json(200, { cur: this.cur, done: this.done });
  }
}
