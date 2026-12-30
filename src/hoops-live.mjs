// Draft Hoops, watched together (Miles 2026-12-30: "Playoffs should be watched together, and so whoever's the organizer should
// control it"). One of these per league code. It remembers one small thing: which game the organizer has up and which
// possession they are on. Phones and the TV read it about once a second; only the organizer can move it. Nothing private:
// the games are already public in the league, and this says only how far into one the room has got.
export class HoopsLive {
  constructor(ctx) { this.ctx = ctx; this.cur = undefined; this.host = undefined; }
  async load() { if (this.cur === undefined) { this.cur = (await this.ctx.storage.get('cur')) || null; this.host = (await this.ctx.storage.get('host')) || null; } }
  async fetch(req) {
    await this.load(); const url = new URL(req.url), json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
    if (req.method === 'GET') return json(200, { cur: this.cur, age: this.cur ? Date.now() - this.cur.at : null });   // age: how long since the organizer last moved it
    const who = url.searchParams.get('p') || ''; if (!who) return json(401, { error: 'Sign in again.' });
    if (!this.host) { if (url.searchParams.get('claim') !== '1') return json(409, { needHost: true }); this.host = who; await this.ctx.storage.put('host', who); }   // the worker has just checked this person is the organizer
    if (this.host !== who) return json(403, { error: 'Only the organizer moves the game for everyone.' });
    let b; try { b = await req.json(); } catch { return json(400, { error: 'That could not be read.' }); }
    const key = typeof b.key === 'string' && b.key.length <= 80 ? b.key : null, k = Math.max(0, Math.min(400, Math.floor(+b.k) || 0)), n = Math.max(0, Math.min(400, Math.floor(+b.n) || 0));
    this.cur = key ? { key, k, n, at: Date.now() } : null; await this.ctx.storage.put('cur', this.cur);
    return json(200, { cur: this.cur });
  }
}
