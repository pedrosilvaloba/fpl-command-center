import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

// Only the digest and the UTC issue time (Unix seconds) go into FPL_CHAT_INVITE.
// The original 32 random bytes, in hex, stay in the private link's fragment.
const prefix = "fpl:ask:v1:invite:";
const validFor = 7 * 86400;
export const pairSeconds = 600;
export const transferSeconds = 86400;
const digest = (s: string) => createHash("sha256").update(s).digest("hex");
type Store = {
  get(key: string): Promise<unknown>;
  eval(script: string, keys: string[], args: (string | number)[]): Promise<unknown>;
};
type Session = { key: string; stamp: string };

// Revoking the inviting session or changing the recovery code invalidates
// outstanding invitations, even if a browser has already fetched the link.
const issue = `
if redis.call("GET", KEYS[1]) ~= ARGV[1] then return 0 end
if redis.call("SET", KEYS[2], KEYS[1], "EX", ARGV[2], "NX") then return 1 end
return 0`;

export async function issueInvite(db: Store, sender: Session, transfer=false) {
  const secret = randomBytes(32).toString("hex");
  const key = prefix + "pair:" + digest(secret);
  return Number(await db.eval(issue, [sender.key, key], [sender.stamp, transfer?transferSeconds:pairSeconds])) === 1 ? secret : null;
}

// Check the invitation and register the device together. Two simultaneous
// redemptions cannot create two sessions. The raw invitation is never stored.
const redeem = `
if #KEYS == 3 then
  if redis.call("GET", KEYS[1]) ~= KEYS[3] or redis.call("GET", KEYS[3]) ~= ARGV[1] then return 0 end
elseif redis.call("EXISTS", KEYS[1]) == 1 then return 0 end
if not redis.call("SET", KEYS[2], ARGV[1], "EX", ARGV[2], "NX") then return 0 end
if #KEYS == 3 then
  redis.call("DEL", KEYS[1])
else
  redis.call("SET", KEYS[1], "used", "EX", ARGV[3])
end
return 1`;

export async function redeemInvite(
  db: Store, secret: string, device: Session, lifetime: number,
  seed = process.env.FPL_CHAT_INVITE?.trim() ?? "", now = Math.floor(Date.now() / 1000)
) {
  if (!/^[a-f0-9]{64}$/.test(secret)) return false;
  const hash = digest(secret);
  const setup = [seed,process.env.FPL_CHAT_LAUNCH?.trim()??""]
    .map(s=>/^([a-f0-9]{64})\.(\d{10})$/.exec(s))
    .find(v=>v&&timingSafeEqual(Buffer.from(hash,"hex"),Buffer.from(v[1],"hex")));
  let keys: string[];
  if (setup) {
    const age = now - Number(setup[2]);
    if (age < 0 || age >= validFor) return false;
    keys = [prefix + "used:" + hash, device.key];
  } else {
    const key = prefix + "pair:" + hash;
    const owner = await db.get(key);
    if (typeof owner !== "string" || !/^fpl:ask:v1:device:[a-f0-9]{64}$/.test(owner)) return false;
    keys = [key, device.key, owner];
  }
  return Number(await db.eval(redeem, keys, [device.stamp, lifetime, validFor])) === 1;
}
