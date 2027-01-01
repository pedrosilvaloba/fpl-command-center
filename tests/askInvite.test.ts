import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { test } from "node:test";
import { issueInvite, pairSeconds, redeemInvite } from "../lib/askInvite";

const now = 1800000000;
const lifetime = 180 * 86400;
const secret = () => randomBytes(32).toString("hex");
const stamp = secret();
const device = () => ({ key: "fpl:ask:v1:device:" + secret(), stamp });
const setup = (value: string) => createHash("sha256").update(value).digest("hex") + "." + now;

// Model Redis' atomic EVAL boundary and EX lifetime without network access.
class Store {
  data = new Map<string, { value: string; until: number }>();
  clock = now;
  getValue(key: string) {
    const found = this.data.get(key);
    return found && found.until > this.clock ? found.value : null;
  }
  async get(key: string) { return this.getValue(key); }
  async eval(script: string, keys: string[], args: (string | number)[]) {
    const [from, to, sender] = keys;
    const [stamp, ttl, retain] = args;
    if (this.getValue(to)) return 0;
    if (args.length === 2) {
      assert.match(script, /KEYS\[1\].*~= ARGV\[1\]/);
      if (this.getValue(from) !== stamp) return 0;
      this.data.set(to, { value: from, until: this.clock + Number(ttl) });
      return 1;
    }
    assert.match(script, /"NX"/);
    if (sender) {
      if (this.getValue(from) !== sender || this.getValue(sender) !== stamp) return 0;
      this.data.delete(from);
    } else {
      if (this.getValue(from)) return 0;
      this.data.set(from, { value: "used", until: this.clock + Number(retain) });
    }
    this.data.set(to, { value: String(stamp), until: this.clock + Number(ttl) });
    return 1;
  }
}

test("a ligação inicial só pode ser usada uma vez, mesmo com dois pedidos simultâneos", async () => {
  const db = new Store(), value = secret(), seed = setup(value);
  const devices = [device(), device()];
  const claims = await Promise.all(devices.map(d => redeemInvite(db, value, d, lifetime, seed, now)));
  assert.equal(claims.filter(Boolean).length, 1);
  assert.equal(devices.filter(d => db.getValue(d.key) === stamp).length, 1);
  assert.equal(JSON.stringify([...db.data]).includes(value), false);
  assert.equal(await redeemInvite(db, value, device(), lifetime, seed, now + 86400), false);
});

test("rejeita convites desconhecidos, incompletos, expirados ou emitidos no futuro", async () => {
  const db = new Store(), value = secret(), seed = setup(value);
  for (const [candidate, config, at] of [
    [secret(), seed, now], [value.slice(1), seed, now], [value, "", now],
    [value, seed, now - 1], [value, seed, now + 7 * 86400], [value, seed + "0", now]
  ] as const) {
    assert.equal(await redeemInvite(db, candidate, device(), lifetime, config, at), false);
  }
  assert.equal(db.data.size, 0);
});

test("o emparelhamento exige uma sessão válida, expira em dez minutos e não sobrevive ao bloqueio", async () => {
  const db = new Store(), owner = device(), value = secret();
  assert.equal(await issueInvite(db, owner), null);
  assert.ok(await redeemInvite(db, value, owner, lifetime, setup(value), now));
  const expired = await issueInvite(db, owner);
  assert.ok(expired);
  assert.equal(pairSeconds, 600);
  db.clock += pairSeconds;
  assert.equal(await redeemInvite(db, expired, device(), lifetime, "", db.clock), false);
  const once = await issueInvite(db, owner);
  assert.ok(once);
  assert.equal(JSON.stringify([...db.data]).includes(once), false);
  const claims = await Promise.all([device(), device()].map(d => redeemInvite(db, once, d, lifetime, "", db.clock)));
  assert.equal(claims.filter(Boolean).length, 1);
  const pending = await issueInvite(db, owner);
  assert.ok(pending);
  assert.equal(await redeemInvite(db, pending, { ...device(), stamp: secret() }, lifetime, "", db.clock), false);
  db.data.delete(owner.key);
  assert.equal(await redeemInvite(db, pending, device(), lifetime, "", db.clock), false);
});
