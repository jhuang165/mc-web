import http from 'node:http';
import { randomUUID, timingSafeEqual } from 'node:crypto';
import { readFile, writeFile, rename, mkdir, stat } from 'node:fs/promises';
import { readFileSync, writeFileSync, existsSync, renameSync, mkdirSync } from 'node:fs'; // b70 sptab70: whitelist.json; b71 mpadmin71: the four list files
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';
import { DedicatedSimulation } from '../src/multiplayer/simulation.js';
import { PROTOCOL, expandChunks } from '../src/multiplayer/protocol.js';
import { AccountStore, AccountError } from './accounts.js';
import { MAX_SKIN_BYTES, MAX_CAPE_BYTES } from '../src/skin.js';
import { debugFileWriter } from '../src/multiplayer/server-debugfile.js'; // b74 mpmisc74: /debug stop writes debug/profile-results-*.txt
import { setCapeShow } from '../src/multiplayer/cape-wire.js'; // b71 mpcapes
import { applyClientSettings, chatDelivered as settingsChatDelivered, chatSendAllowed } from '../src/multiplayer/server-settings.js'; // b72 mpsettings
import { SpamCounter, chatPacket, KICK } from '../src/server-handlers.js';
import { ServerSocial, chatDisplay } from '../src/server-broadcast.js';
import readline from 'node:readline'; // b86 console86: the server console
import { readPacketId, writePacketId } from '../src/multiplayer/net-packet-ids.js'; // b87 offline87: /netstat's native packet ids
import { planSave, savePlayerData, STOP_LOG, STOP_KICK, worldSaveLine } from '../src/multiplayer/server-save.js'; // b88 console88: saves under /save-off, the stop sequence
import { readPacketBytes, writePacketBytes } from '../src/multiplayer/net-packet-ids.js'; // b88 console88: /netstat's native record sizes
import { readPackets, writePackets, kickPacket } from '../src/multiplayer/net-packet-ids.js'; // b89 console89: one /netstat record per native packet, kicks as S40
import { watchSweep, kindRecords, drainDestroyed, xpMark, xpSyncRecords } from '../src/multiplayer/net-packet-ids.js';
import { startRespawnStream, stepRespawnStream, respawnGate, rowGate, realStreamBusy, dimNet, oldViewUnloads } from '../src/multiplayer/server-respawn-chunks.js'; // b103 console103: S1F on lastExperience, the dimension transfer's records and a respawn's S26 stream // b92 console92: the S1C of a changed watcher on the native schedule
import { hooks as watchHooks, watchState } from '../src/multiplayer/net-watch-bytes.js'; // b92 console92
import { witherState } from '../src/wither-boss-mobs.js'; // b92 console92: the head targets (watchers 17-19)
import { chunkSourceFor } from '../src/multiplayer/net-native-bytes.js'; // b89 console89: the receiving player's world for the deflated chunk data
import { autosaveClock, autosaveTicksOf } from '../src/multiplayer/server-save.js'; // b89 console89: the autosave on MinecraftServer.u()'s tick counter
import { bookPacket } from '../src/multiplayer/server-books.js'; // b66 mpbooks
import { ServerPings, handleStatus, DEFAULT_MOTD } from '../src/multiplayer/server-ping.js'; // b68 mpping
import { socialTabComplete } from '../src/multiplayer/server-tabcomplete.js'; // b69 mptabcomplete
import { installServerRules } from '../src/servercommands-b59.js';
import { loadServerProperties, saveProperty, loadFavicon, hardcoreRespawn, overridesFrom, FULL_TEXT } from '../src/multiplayer/server-properties.js'; // b69 serverprops
import { ackPosLook, expectPosLook } from '../src/multiplayer/server-pos-look.js'; // b102 horse102
import { respawnSpawnRows } from '../src/multiplayer/server-respawn-spawns.js'; // b106 console106
import { holdMessage, stepRows } from '../src/multiplayer/respawn-hold.js'; // b109 console109: an entity that joins in a column the respawn stream has not reached is counted at its step only
import { mobsAndCritMessages } from '../src/multiplayer/server-crit-fx.js'; // b105 mpobjects105: the S0B crit animations right behind the hit's S19

const ROOT = fileURLToPath(new URL('../', import.meta.url));
export const DEFAULT_ORIGINS = ['https://jhuang165.github.io', 'http://localhost:5179', 'http://127.0.0.1:5179', 'https://ledoge0.tail92abaf.ts.net'];
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.ogg': 'audio/ogg', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const equalToken = (a, b) => typeof a === 'string' && Buffer.byteLength(a) === Buffer.byteLength(b) && timingSafeEqual(Buffer.from(a), Buffer.from(b));

// `token` is the owner's private server key. It no longer admits players: it
// creates admin accounts and invites. Players join with an account session.
export async function createDedicatedServer({ port = 8089, bind = '127.0.0.1', token, dataFile = path.join(ROOT, 'server-data/world.json'),
  accountsFile = path.join(path.dirname(dataFile), 'accounts.json'), accounts = null,
  origins = DEFAULT_ORIGINS, debugFs = { mkdirSync, writeFileSync } /* b74 mpmisc74: stubbed by tests */, gameMode = 'creative', difficulty = 2, pvp = true, commandBlocks = false, legacyOwner = null, motd = DEFAULT_MOTD, favicon = null, ops = [], rules = null /* b69 serverprops: a ServerRules */, newPlayerMode = null, adminOptions = {} /* b68 mpadmin: { opLevel, whitelist } */, onStop = null /* b68: after /stop closed the server */, simulation = null, tickMs = 50, saveMs = 10000, levelName = 'world' /* b88 console88: level-name, for the stop log */, kickGraceMs = 1000, log = (m) => console.log(m) /* b88 console88: the stop sequence's lines */, staticDir = path.join(ROOT, 'dist') } = {}) {
  if (typeof token !== 'string' || token.length < 16) throw new Error('MC_WEB_TOKEN must contain at least 16 characters');
  accounts ??= await AccountStore.open(accountsFile);
  if (!simulation) {
    let saved = {};
    try { saved = JSON.parse(await readFile(dataFile, 'utf8')); } catch (error) { if (error.code !== 'ENOENT') throw error; }
    simulation = new DedicatedSimulation(saved, { gameMode, difficulty, pvp, commandBlocks, legacyOwner, rules, newPlayerMode, ...adminOptions }); // b64: enable-command-block, legacyOwner
  }
  simulation.saveDebugFile ??= debugFileWriter(path.dirname(dataFile), debugFs); // b74 mpmisc74: /debug stop writes the native file under the server directory
  const sockets = new Map(), owners = new Map(); // player id → socket, player id → account id
  const pings = new ServerPings({ send: (pid, m) => { const ws = sockets.get(pid); if (ws) send(ws, m); } }); // b68 mpping: keep-alive pings and the tab list's S38 items
  let closing = false, saving = Promise.resolve(), saveError = null;
  const save = ({ force = false } = {}) => {
    // Serialize in tick order; atomic rename never truncates the last good save.
    // b88 console88 (src/multiplayer/server-save.js): /save-all (`force`) saves every world; the timer and the shutdown save always write the player data
    // (oi.j) and each world only while its levelSaving flag is off, keeping the file's part of the others.
    const plan = planSave(simulation, { force }), ready = plan.data ? JSON.stringify(plan.data) : null;
    saving = saving.catch(() => {}).then(async () => {
      let data = ready;
      if (data === null) {
        let previous = null;
        try { previous = JSON.parse(await readFile(dataFile, 'utf8')); } catch (error) { if (error.code !== 'ENOENT' && !(error instanceof SyntaxError)) throw error; }
        data = JSON.stringify(plan.compose(previous));
      }
      await mkdir(path.dirname(dataFile), { recursive: true, mode: 0o700 });
      await writeFile(dataFile + '.tmp', data, { mode: 0o600 });
      await rename(dataFile + '.tmp', dataFile);
      saveError = null;
    }).catch(error => { saveError = error; console.error('World save failed:', error.message); throw error; });
    return saving;
  };
  const server = http.createServer(async (req, res) => {
    let url;
    try { url = new URL(req.url, 'http://localhost'); }
    catch { res.writeHead(400); return res.end(); }
    if (url.pathname.startsWith('/api/')) return api(req, res, url).catch(error => {
      const status = error instanceof AccountError ? error.status : 500;
      if (status === 500) console.error('Account request failed:', error.message);
      if (!res.headersSent) json(res, status, { error: status === 500 ? 'Server error' : error.message }, req);
      else res.end();
    });
    if (url.pathname === '/health') {
      res.writeHead(saveError ? 503 : 200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      return res.end(JSON.stringify({ protocol: PROTOCOL, tick: simulation.ticks, players: sockets.size, saving: !saveError }));
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
    if (url.pathname === '/') { res.writeHead(302, { Location: '/mc-web/' }); return res.end(); }
    if (!url.pathname.startsWith('/mc-web/')) { res.writeHead(404); return res.end(); }
    try {
      const relative = decodeURIComponent(url.pathname.slice('/mc-web/'.length)) || 'index.html';
      const file = path.resolve(staticDir, relative);
      if (!file.startsWith(path.resolve(staticDir) + path.sep) || !(await stat(file)).isFile()) throw new Error('Not found');
      res.writeHead(200, { 'Content-Type': mime[path.extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' });
      res.end(req.method === 'HEAD' ? undefined : await readFile(file));
    } catch { res.writeHead(404); res.end(); }
  });
  const cors = req => {
    const origin = req.headers.origin;
    return origins.includes(origin) ? { 'Access-Control-Allow-Origin': origin, Vary: 'Origin', 'Access-Control-Allow-Private-Network': 'true' } : { Vary: 'Origin' };
  };
  const json = (res, status, body, req) => {
    res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...cors(req), ...(status === 413 ? { Connection: 'close' } : {}) });
    res.end(status === 204 ? undefined : JSON.stringify(body));
  };
  const body = (req, limit) => new Promise((resolve, reject) => {
    // A declared oversized body is refused before reading, so the client still gets the 413.
    if (Number(req.headers['content-length']) > limit) return reject(new AccountError(413, 'Request too large.'));
    const chunks = []; let size = 0;
    req.on('data', chunk => { size += chunk.length; if (size > limit) { reject(new AccountError(413, 'Request too large.')); req.destroy(); } else chunks.push(chunk); });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
  const jsonBody = async req => {
    try { const value = JSON.parse((await body(req, 4096)).toString('utf8')); if (value && typeof value === 'object') return value; } catch (error) { if (error instanceof AccountError) throw error; }
    throw new AccountError(400, 'Send a JSON object.');
  };
  const bearer = req => /^Bearer (\S{1,200})$/.exec(req.headers.authorization ?? '')?.[1] ?? null;
  const signedIn = req => { const a = accounts.authenticate(bearer(req)); if (!a) throw new AccountError(401, 'Sign in again.'); return a; };
  // Renames and skin changes reach connected players on the next presence tick.
  const refresh = account => { for (const [id, owner] of owners) if (owner === account.id) Object.assign(simulation.players.get(id) ?? {}, { name: account.name, skin: account.skinHash, cape: account.capeHash ?? null }); };
  async function api(req, res, url) {
    // Browsers send Origin; a request from a page outside the allowlist is refused.
    // Command-line clients (no Origin) still need a session or the server key.
    if (req.headers.origin && !origins.includes(req.headers.origin)) return json(res, 403, { error: 'Origin not allowed' }, req);
    if (req.method === 'OPTIONS') {
      res.writeHead(204, { ...cors(req), 'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Max-Age': '600' });
      return res.end();
    }
    const route = `${req.method} ${url.pathname}`;
    const skin = /^\/api\/skins\/([a-f0-9]{20})\.png$/.exec(url.pathname);
    if (skin && (req.method === 'GET' || req.method === 'HEAD')) {
      const png = accounts.skins.get(skin[1]);
      if (!png) return json(res, 404, { error: 'No such skin' }, req);
      res.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff', ...cors(req) });
      return res.end(req.method === 'HEAD' ? undefined : png);
    }
    const cape = /^\/api\/capes\/([a-f0-9]{20})\.png$/.exec(url.pathname); // b71 mpcapes
    if (cape && (req.method === 'GET' || req.method === 'HEAD')) {
      const png = accounts.capes.get(cape[1]);
      if (!png) return json(res, 404, { error: 'No such cape' }, req);
      res.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff', ...cors(req) });
      return res.end(req.method === 'HEAD' ? undefined : png);
    }
    if (route === 'PUT /api/cape') {
      const account = signedIn(req);
      if (req.headers['content-type'] !== 'image/png') throw new AccountError(415, 'Upload a PNG image.');
      const out = await accounts.setCape(account, await body(req, MAX_CAPE_BYTES)); refresh(account);
      return json(res, 200, { account: out }, req);
    }
    if (route === 'DELETE /api/cape') { const account = signedIn(req); const out = await accounts.clearCape(account); refresh(account); return json(res, 200, { account: out }, req); }
    if (route === 'POST /api/register') { const m = await jsonBody(req); return json(res, 201, await accounts.register(m, token), req); }
    if (route === 'POST /api/login') { const m = await jsonBody(req); return json(res, 200, await accounts.login(m), req); }
    if (route === 'POST /api/logout') { await accounts.logout(bearer(req)); return json(res, 204, null, req); }
    if (route === 'GET /api/me') return json(res, 200, { account: accounts.public(signedIn(req)) }, req);
    if (route === 'PATCH /api/me') {
      const account = signedIn(req), m = await jsonBody(req);
      const out = await accounts.rename(account, m.name); refresh(account);
      return json(res, 200, { account: out }, req);
    }
    if (route === 'PUT /api/skin') {
      const account = signedIn(req);
      if (req.headers['content-type'] !== 'image/png') throw new AccountError(415, 'Upload a PNG image.');
      const out = await accounts.setSkin(account, await body(req, MAX_SKIN_BYTES)); refresh(account);
      return json(res, 200, { account: out }, req);
    }
    if (route === 'DELETE /api/skin') { const account = signedIn(req); const out = await accounts.clearSkin(account); refresh(account); return json(res, 200, { account: out }, req); }
    if (route === 'POST /api/invites') {
      const key = bearer(req), owner = equalToken(key, token), account = owner ? null : accounts.authenticate(key);
      if (!owner && !account) throw new AccountError(401, 'Sign in again.');
      if (!owner && !account.admin) throw new AccountError(403, 'Only admins can create invites.');
      return json(res, 201, await accounts.createInvite(owner ? 'owner' : account.id), req);
    }
    return json(res, 404, { error: 'Unknown request' }, req);
  }
  const wss = new WebSocketServer({ noServer: true, maxPayload: 32768, perMessageDeflate: false });
  // b91 console91: /netstat's view of the mob a packet names (the owner string, name tag and later watcher keys natively in S0F / S1C): the Overworld's live mobs by wire number, and what
  // this connection was last told (net-watch-bytes.js). A player in another dimension has no lookup (the sizes stay the class defaults).
  // b92 console92: the lookup is per dimension (the Nether and the End have their own mob lists; wire numbers are their own) and the native state of a mob is derived once a tick for all connections.
  watchHooks.witherHeads = (e) => witherState(e).heads.map((t) => (t ? String(t.id ?? 1) : 0)); // the target's id as the signature (a player's or a mob's)
  const mobIndex = new Map(); // dimension -> { tick, map: wire number -> mob, states: wire number -> watchState }
  const mobWatch = (ws) => {
    const w = (ws.netWatch ??= { memory: new Map(), mob: null, state: null, dim: 0 });
    const dim = simulation.players.get(ws.netId)?.dimension | 0;
    if (w.dim !== dim) { w.dim = dim; w.memory.clear(); } // the client rebuilt its world: nothing is known of the other dimension's mobs
    const index = () => {
      let x = mobIndex.get(dim);
      if (!x) mobIndex.set(dim, x = { tick: -1, map: new Map(), states: new Map() });
      if (x.tick !== autosave.ticks) {
        x.tick = autosave.ticks; x.map = new Map(); x.states = new Map();
        const list = (dim ? simulation.dimensions.mobsOf(dim) : simulation.mobs)?.mobs?.entities ?? [];
        for (const e of list) x.map.set(Number(String(e.id).replace(/^mob-/, '')), e);
      }
      return x;
    };
    w.mob = (i) => index().map.get(i);
    w.state = (i, live) => { const x = index(); let st = x.states.get(i); if (!st) x.states.set(i, st = watchState(live)); return st; };
    return w;
  };
  const sweepWatch = (ws) => { if (ws.netWatch?.memory.size) for (const [packetId, bytes] of watchSweep(mobWatch(ws))) simulation.admin.netStats.write(packetId, bytes); };
  const countRespawnSpawns = (ws, rows, w) => { for (const m of [{ type: 'mobs', packets: rows.mobs }, { type: 'dispEnts', trk: rows.objs }, { type: 'vehicles', ...rows.veh }]) for (const [packetId, bytes] of writePackets(m, { self: ws.netId, watch: w, ...('hset' in m ? { hang: ws.netHang } : {}) })) simulation.admin.netStats.write(packetId, bytes); }; // b106 console106, b107 console107
  const send = (ws, message) => {
    if (ws.readyState !== WebSocket.OPEN) return;
    if (message.type === 'chat' && ws.settingsId !== undefined && !settingsChatDelivered(simulation.players.get(ws.settingsId), message)) return; // b72 mpsettings: S02 chat filter (chat visibility)
    if (ws.bufferedAmount > 2 * 1024 * 1024) { ws.terminate(); return; }
    const text = JSON.stringify(message);
    if (message.type === 'dimRespawn') { ws.netObjs?.clear(); ws.netPeers?.clear(); } // b92 console92: the rebuilt world holds no tracked objects (the rows are spawned again)
    xpMark(ws.netXp ??= {}, message); // b103 console103; b104 console104: { last } = lastExperience
    if (message.type === 'abilities' && message.respawn) for (const [packetId, bytes] of writePackets({ type: 'chunkUnload', columns: oldViewUnloads(simulation, ws.netId) }, {})) simulation.admin.netStats.write(packetId, bytes); // b104 console104: the old player's PlayerManager.removePlayer sends its S21s first
    if (message.type === 'abilities' && message.respawn) { // b106 console106: the new player's tracker spawns (mobs, items, orbs) and the rows of the other tracked objects, counted once and not sent
      const w = mobWatch(ws); w.memory.clear(); ws.netObjs?.clear(); ws.netHang = new Set(); // b108 console108: the hanging keys the new tracker spawned for this connection
      ws.netRs = startRespawnStream(simulation, simulation.players.get(ws.netId)); // b103 console103: the new player's own S26 stream
      if (!ws.netRs) countRespawnSpawns(ws, respawnSpawnRows(simulation, ws.netId), w); // b107 console107: with chunk views on, each S26 step counts the spawns of its chunks (stepRespawnStream)
    }
    for (const [packetId, bytes] of (ws.netRs && (message.type === 'chunkBulk' || message.type === 'chunkUnload') ? [] : writePackets(ws.netRs ? holdMessage(ws.netRs, message, mobWatch(ws).mob) /* b109 console109 */ : message, { ...(message.type === 'dimRespawn' ? { dim: dimNet(simulation, ws.netId, message) } : {}), self: ws.netId, tick: autosave.ticks + 1 /* the tick counter MinecraftServer.u() has raised (S03 every 20) */, chunks: chunkSourceFor(simulation, simulation.players.get(ws.netId)?.dimension | 0), ...(message.type === 'mobs' ? { watch: mobWatch(ws) } : {}), ...(message.type === 'vehicles' && ws.netHang ? { hang: ws.netHang } : {}) /* b108 console108 */, ...(message.type === 'tick' ? { peers: (ws.netPeers ??= new Set()) /* b95 console95: tracked player ids, their S13 is sent at once */ } : {}), ...(message.type === 'dispEnts' ? { objs: (ws.netObjs ??= new Map()), gate: (ws.netRs ? respawnGate(ws.netRs) : null) ?? rowGate(simulation, ws.netId) ?? undefined /* b108 console108: the respawn stream's, else the column the player holds (sees) */ } : {}), ...(message.type === 'dispEnts' || message.type === 'mobs' || message.type === 'tick' || message.type === 'vehicles' ? { destroyed: (ws.netDestroyed ??= { n: 0, next: 0 }) /* b93 console93, b94 console94: every kind's S13 ids of the tick share one queue */ } : {}) }) ?? [])) simulation.admin.netStats.write(packetId, bytes); // b86 console86: /netstat (the encoder fa records each packet); b87 offline87: under its native id; b88: native bytes; b89 console89: one record per native packet the message stands for
    ws.send(text);
  };
  // Whole-chunk resends (`chunks`) go only to clients that joined with `chunks: true`; the others get the same cells as `changes`.
  // b61 mpnether: `alt` maps a dimension to the tick message for the players in it (server-dimensions.js); everyone else gets `message`.
  const broadcast = (message, alt) => {
    const plain = new Map(), expanded = m => m.chunks ? (plain.has(m) ? plain.get(m) : (plain.set(m, expandChunks(m)), plain.get(m))) : m;
    for (const [pid, ws] of sockets) { const dim = simulation.players.get(pid)?.dimension | 0, m = alt?.[dim] ?? message; send(ws, simulation.chunkViews.messageFor(pid, simulation.playerTracker.messageFor(pid, simulation.objectTracker.messageFor(pid, ws.chunks ? m : expanded(m), dim, m), dim, m) /* b73 streamfix73: player rows of the tracked set */)); /* b71 mptrackers71: items and orbs this player tracks; b72 mpstream72: cells of columns this player was sent */ }
  };
  // Chat, commands, death and achievement broadcasts (src/server-broadcast.js); `ops` names the players who may run commands.
  installServerRules(simulation); // /gamerule values reach the fire, griefing and tick readers of this process
  // b68 mpadmin: what /kick, /ban-ip, /stop and /save-all reach (src/multiplayer/server-admin.js); `ips` is the address of each connection.
  const ips = new Map();
  const closeReason = (text) => { let t = String(text); while (Buffer.byteLength(t) > 123) t = t.slice(0, -1); return t; }; // a WebSocket close reason holds 123 bytes
  // b87 offline87: the port's account store stands in for the profile repository. It is also the login authority, so it answers with the profile that account logs in with
  // (loginProfile: the account id online, the offline UUID of its name offline), and /op, /ban and /whitelist entries match the player who joins.
  simulation.admin.directory = (name) => { const a = accounts.byName(name); return a ? simulation.admin.loginProfile(a) : null; };
  // b71 mpadmin71: ops.json, whitelist.json, banned-players.json and banned-ips.json beside server.properties (the world file's directory): read at start-up (the file wins over the
  // save's `admin` lists), written atomically (temp file + rename) after every change; /whitelist reload re-reads whitelist.json
  const listPath = (name) => path.join(path.dirname(dataFile), `${name}.json`);
  simulation.admin.listFiles = {
    read: (name) => (existsSync(listPath(name)) ? JSON.parse(readFileSync(listPath(name), 'utf8')) : null),
    write: (name, rows) => { mkdirSync(path.dirname(dataFile), { recursive: true }); writeFileSync(listPath(name) + '.tmp', JSON.stringify(rows, null, 2) + '\n'); renameSync(listPath(name) + '.tmp', listPath(name)); },
  };
  simulation.admin.loadFiles();
  simulation.admin.host = { kick: (pid, reason) => { const ws = sockets.get(pid); if (ws) ws.close(1008, closeReason(reason)); }, drop: (pid, reason) => { const ws = sockets.get(pid); if (ws) ws.close(1008, closeReason(reason)); } /* b100 mpobjects100: a netty exception closes the channel without an S40 (server-ghost-items.js) */, ipOf: (pid) => ips.get(pid), save: () => save({ force: true }) /* b88 console88: bh clears every levelSaving flag around its save */, stop: () => { void close().then(() => onStop?.()); } };
  { const kick = simulation.admin.host.kick; simulation.admin.host.kick = (pid, reason) => { if (sockets.get(pid)?.readyState === WebSocket.OPEN) simulation.admin.netStats.write(...kickPacket(reason)); kick(pid, reason); }; } // b89 console89: NetHandlerPlayServer.c(String) sends an S40 with the full reason (/kick, /ban, /ban-ip, the idle kick)
  const social = new ServerSocial({ simulation, ops, deliver: (pid, message) => { const ws = sockets.get(pid); if (ws) send(ws, message); } });
  // b86 console86: console lines (DedicatedServer.func_71331_a queues them, func_71333_ah runs them after the tick's world and network work) and the server log
  // (MinecraftServer.a(fj): the unformatted text): the console's own lines and the admin notices of every other sender.
  const consoleQueue = [];
  social.log = (m) => { const d = chatDisplay(m); console.log(typeof d === 'string' ? d.replace(/\u00a7./g, '') : d.unformatted()); };
  const consoleCommand = (line) => { if (typeof line === 'string' && line.trim()) consoleQueue.push(line); };
  simulation.rules.opSource = { any: () => social.ops.size > 0 || simulation.admin.ops.size > 0, is: name => social.isOp(name) }; // b69 serverprops: spawn-protection counts MC_WEB_OPS and the saved ops
  server.on('upgrade', (req, socket, head) => {
    socket.on('error', () => {});
    let pathname;
    try { pathname = new URL(req.url, 'http://localhost').pathname; } catch { socket.destroy(); return; }
    if (closing || pathname !== '/multiplayer' || !origins.includes(req.headers.origin) || wss.clients.size >= Math.max(12, simulation.rules.maxPlayers + 4)) {
      socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n'); return;
    }
    wss.handleUpgrade(req, socket, head, ws => wss.emit('connection', ws, req));
  });
  wss.on('connection', (ws, req) => {
    const id = randomUUID();
    const chatSpam = new SpamCounter(); // NetHandlerPlayServer.l, one per connection, decays 1 per 50 ms game tick
    let joined = false, budget = 80, budgetAt = Date.now(), alive = true;
    const timer = setTimeout(() => ws.close(1008, 'Join timed out'), 10000);
    ws.on('error', () => {});
    ws.on('pong', () => { alive = true; });
    ws.heartbeat = () => { if (!alive) return ws.terminate(); alive = false; ws.ping(); };
    ws.on('message', (data, binary) => {
      try {
        const now = Date.now();
        budget = Math.min(80, budget + (now - budgetAt) * .06); budgetAt = now;
        if (--budget < 0 || binary) return ws.close(1008, 'Message rate or format rejected');
        const m = JSON.parse(data.toString());
        if (!m || typeof m !== 'object') return ws.close(1008, 'Invalid message');
        for (const [packetId, bytes] of readPackets(m) ?? []) simulation.admin.netStats.read(packetId, bytes); // b86 console86: /netstat (the decoder ez records each packet); b87 offline87: under its native id, after the parse (ez counts only registered ids); b89 console89: one record per native packet
        if (!joined && handleStatus(m, r => send(ws, r), () => ({ motd, online: sockets.size, max: simulation.rules.maxPlayers, names: [...simulation.players.values()].map(p => p.name), favicon }))) return; // b68 mpping: pre-login status request and ping (NetHandlerStatusServer)
        if (!joined) {
          if (m.type !== 'join' || m.protocol !== PROTOCOL) return ws.close(1008, 'This game version differs from the server. Reload the page.');
          const account = accounts.authenticate(m.session);
          if (!account) return ws.close(1008, 'Sign in again.');
          // b68 mpadmin: banned, not white-listed, IP banned (ServerConfigurationManager.func_148542_a), with the native texts
          const ip = (req.socket.remoteAddress === '127.0.0.1' || req.socket.remoteAddress === '::1' || req.socket.remoteAddress === '::ffff:127.0.0.1') && typeof req.headers['x-forwarded-for'] === 'string' ? req.headers['x-forwarded-for'].split(',')[0].trim() : req.socket.remoteAddress; // behind the tunnel the client address is the forwarded one
          const profile = simulation.admin.loginProfile(account); // b87 offline87: NetHandlerLoginServer: online the account id, offline UUID.nameUUIDFromBytes("OfflinePlayer:" + name)
          const refused = simulation.admin.refusal(profile, ip, { op: social.ops.has(account.name.toLowerCase()) });
          if (refused) return ws.close(1008, closeReason(refused));
          // NetHandlerLoginServer: a second login replaces the first connection.
          const previous = [...owners].find(([, owner]) => owner === account.id)?.[0];
          if (previous === undefined && simulation.rules.full(sockets.size)) return ws.close(1008, FULL_TEXT); // b69 serverprops: max-players, "The server is full!"
          if (previous !== undefined) {
            const old = sockets.get(previous);
            pings.leave(previous); // b68 mpping
            social.forget(previous); simulation.removePlayer(previous); sockets.delete(previous); owners.delete(previous);
            old.replaced = true; if (old.readyState === WebSocket.OPEN) simulation.admin.netStats.write(...kickPacket('You logged in from another location')); /* b90 console90: oi.a kicks the old connection through nh.c(String), an S40 */ old.close(1008, 'You logged in from another location');
          }
          simulation.addPlayer(id, account.name, profile.uuid /* b87 offline87: the saved player's key is the profile UUID (playerdata/<uuid>.dat) */, { skin: account.skinHash, cape: account.capeHash ?? null });
          ips.set(id, ip); joined = true; ws.chunks = m.chunks === true; clearTimeout(timer); sockets.set(id, ws); owners.set(id, account.id);
          ws.netId = id; // b89 console89: the receiver of what send() counts (its own pose is not sent; its world gives the chunk data)
          send(ws, { type: 'welcome', protocol: PROTOCOL, id, viewDistance: simulation.rules.chunkRadius, /* b69 serverprops */ world: simulation.playerTracker.snapshot(id, simulation.objectTracker.snapshot(id, simulation.snapshot(id))) /* b73 streamfix73 */ /* b71 mptrackers71 */, self: simulation.savePlayer(simulation.players.get(id)), abilities: simulation.abilitiesOf(simulation.players.get(id)) /* b100 abilities100: S39 */ });
          expectPosLook(simulation, simulation.players.get(id)); // b102 horse102: oi.a(ej, mw) ends with setPlayerLocation (S08); the client answers once
          pings.join(id, account.name); // b68 mpping: S38 for the tab list
          social.scoreboardJoin(id); // b64 mpscoreboard: S3E teams and the displayed objectives with their scores
          if (previous === undefined) broadcast({ type: 'chat', name: '', text: `${account.name} joined the game` });
          return;
        }
        simulation.admin.activity(id, m, undefined, m.type !== 'chat' || chatSendAllowed(simulation.players.get(id))); // b68 mpadmin: idle clock (/setidletimeout)
        if (m.type === 'input') { if (!simulation.input(id, m)) ws.close(1008, 'Invalid input'); }
        else if (m.type === 'posLookAck') ackPosLook(simulation.players.get(id)); // b101 horse101: C06 reply to S08, counted by /netstat above; b102 horse102: it releases the movement gate
        else if (m.type === 'edit') simulation.queueEdit(id, m);
        else if (m.type === 'pingKeepAliveAck') pings.ack(id, m.id); // b68 mpping: C00 KeepAlive
        else if (m.type === 'settingsClient') { ws.settingsId = id; if (!applyClientSettings(simulation.players.get(id), m)) throw new Error('Invalid client settings'); } // b72 mpsettings: the whole C15
        else if (m.type === 'capeSettings') setCapeShow(simulation.players.get(id), m.show); // b71 mpcapes: C15 showCape -> the hide-cape flag
        else if (m.type === 'sleepLeave') simulation.sleep.leave(id); // b66 mpsleep: C0B action 3, leave bed
        else if (m.type === 'dig' && Number.isInteger(m.status)) simulation.queueDig(id, m.status); // C07 status 0 start / 1 abort / 2 finish, through the server's dig timer
        else if (m.type === 'pickup' && Array.isArray(m.ids)) simulation.pickup(id, m.ids, m.fit); // item entities the client reaches (Survival)
        else if (m.type === 'use' && typeof m.active === 'boolean') simulation.queueUse(id, m.active); // right button down / up: EntityPlayer.setItemInUse
        else if (m.type === 'respawn') { if (!hardcoreRespawn(simulation, id)) simulation.serverSurvival.respawn(simulation.players.get(id)); } // b69 serverprops: a hardcore death bans and kicks // C16 client status 0, perform respawn
        else if (m.type === 'attack' && Number.isInteger(m.mob)) simulation.queueAttack(id, m.mob); // C02 UseEntity (attack) on a mob, the wire id of its S0F spawn
        else if (m.type === 'attackPlayer' && typeof m.player === 'string') simulation.queuePvpAttack(id, m.player); // b63 mppvp: C02 UseEntity (attack) on another player
        else if (m.type === 'animUse' && Number.isInteger(m.mob)) simulation.queueAnimUse(id, m.mob, m.claim); // b61: C02 UseEntity (interact) on an animal
        else if (m.type === 'vehUse' || m.type === 'vehHit') simulation.queueVehicle(id, { v: m.v, hit: m.type === 'vehHit' }); // b61: C02 on a minecart or boat
        else if (m.type === 'vehCmd') social.setCartCommand(id, m.v, m.command); // b63: MC|AdvCdm on a command block minecart (Creative operator)
        else if (m.type === 'blockCmd') social.setBlockCommand(id, m.x, m.y, m.z, m.command); // b80 mpcmd80: MC|AdvCdm type 0 on a command block (op level 2, Creative)
        else if (m.type === 'sign') simulation.updateSign(id, m); // C12 update sign
        else if (m.type === 'bookEdit' || m.type === 'bookSign') { if (!bookPacket(simulation, id, m)) ws.close(1008, 'Invalid book tag!'); } // b66 mpbooks: MC|BEdit / MC|BSign
        else if (m.type === 'beacon') simulation.chooseBeacon(id, m); // MC|Beacon
        else if (m.type === 'beaconPayment') simulation.setBeaconPayment(id, m); // click on the beacon window's payment slot
        else if (m.type === 'achDrop') simulation.dropHeld(id, m.all === true); // b60: Q / Ctrl+Q, the item entity carries the thrower
        else if (m.type === 'requestStats') { const r = simulation.stats.request(simulation.players.get(id)); if (r) send(ws, r); } // b63 mpstats: C16 action 1 REQUEST_STATS, answered with S37
        else if (m.type === 'openInventory') social.openInventory(id); // C16 status 2: Taking Inventory
        else if (m.type === 'invClick') simulation.invClick(id, m); // b60: C0E window 0 (the player's inventory)
        else if (m.type === 'invAck') simulation.invAck(id); // b60: C0F window 0
        else if (m.type === 'invClose') simulation.invClose(id); // b60: C0D window 0
        else if (m.type === 'invCreative') simulation.invCreative(id, m); // b61: C10 creative inventory slot (slot -1 drops)
        else if (m.type === 'tradeSelect') simulation.tradeSelect(id, m); // b66 mptrade: MC|TrSel
        else if (m.type === 'horseJump' && Number.isInteger(m.power)) simulation.horseJump(id, m.power); // b76 mphorse76: C0B action 6
        else if (m.type === 'horseInventory') simulation.horseInventory(id); // b76: C0B action 7
        else if (m.type === 'closeWindow') simulation.closeWindow(id); // C0D
        else if (m.type === 'clickWindow') simulation.clickWindow(id, m); // C0E
        else if (m.type === 'windowInventory') simulation.windowInventory(id, m); // the client's 36 slots after S2D
        else if (m.type === 'stationEnchant' || m.type === 'stationItemName') simulation.station(id, m); // b60: C11 EnchantItem, MC|ItemName
        else if (m.type === 'confirmTransaction') simulation.confirmTransaction(id, m); // C0F
        else if (m.type === 'tabReq' && typeof m.text === 'string') send(ws, { type: 'tabReply', options: socialTabComplete(social, id, m.text) }); // b69 mptabcomplete: C14 -> S3A
        else if (m.type === 'chat' && typeof m.text === 'string') {
          if (!chatSendAllowed(simulation.players.get(id))) return; // b72 mpsettings: chat visibility HIDDEN refuses chat and commands before the spam counter
          // NetHandlerPlayServer chat: 100 character cut, whitespace collapse, illegal characters and spam (> 200, +20 per message) kick.
          // The dedicated server has no operators, so nobody is exempt.
          const r = chatPacket(chatSpam, Math.floor(Date.now() / 50), m.text, false);
          if (r.deliver && r.deliver.startsWith('/')) social.command(id, r.deliver); // /tell, /me; operators also /give, /tp, /gamemode ... on named players
          else if (r.deliver) social.chat(id, r.deliver);
          if (r.kick) { if (ws.readyState === WebSocket.OPEN) simulation.admin.netStats.write(...kickPacket(r.kick === KICK.spam ? 'disconnect.spam' : r.kick)); return ws.close(1008, r.kick); } // b90 console90: nh.c(String) is an S40; the spam kick's reason is the literal key "disconnect.spam" (bytecode-read nh), the close text stays the display text
        } else ws.close(1008, 'Unknown message');
      } catch (error) { send(ws, { type: 'error', text: error.message }); ws.close(1008, 'Request rejected'); }
    });
    ws.on('close', () => {
      clearTimeout(timer);
      if (!joined || ws.replaced) return;
      const name = simulation.players.get(id)?.name;
      pings.leave(id); // b68 mpping
      social.forget(id); simulation.removePlayer(id); sockets.delete(id); owners.delete(id); ips.delete(id);
      broadcast({ type: 'chat', name: '', text: `${name} left the game` });
    });
  });
  const autosave = autosaveClock(autosaveTicksOf(arguments[0])); // b89 console89: 900 ticks (MinecraftServer.u); `autosaveTicks`, or a test's old `saveMs` in ticks, overrides it
  const tickTimer = setInterval(() => {
    try {
      const tick = simulation.tick();
      simulation.dimensions.flush((pid, m) => { const ws = sockets.get(pid); if (ws) send(ws, m); }); // b61: `dimRespawn` goes before that player's next tick
      // b72 mpstream72: the S21 / S26 messages go before this tick's block changes (the bulk holds the columns as they stood when it was taken, the cells that follow repeat or add to it)
      for (const [pid, player] of simulation.players) { const ws = sockets.get(pid); for (const m of player.chunkOut ?? []) if (ws) send(ws, m); player.chunkOut = null; }
      broadcast(tick, simulation.dimensions.alt);
      for (const pid of simulation.admin.idle()) simulation.admin.host.kick(pid, 'You have been idle for too long!'); // b68 mpadmin: /setidletimeout
      pings.tick(); // b68 mpping: keep-alives every 40 ticks, one S38 per tick in rotation
      social.drain(); // death messages queued by the tick, to every player
      for (const line of consoleQueue.splice(0)) social.consoleCommand(line); // b86 console86: the pending console commands
      // C08 build-height refusal text goes to that player only (NetHandlerPlayServer sends a chat packet to the clicker).
      // The two S23 resends of a block placement packet go to the clicker only, after the refusal text.
      for (const [pid, player] of simulation.players) {
        const ws = sockets.get(pid);
        if (player.refusal && ws) send(ws, { type: 'chat', name: '', text: player.refusal });
        if (player.blocks && ws) send(ws, { type: 'blocks', changes: player.blocks });
        if (player.openSign && ws) send(ws, { type: 'signEditor', x: player.openSign[0], y: player.openSign[1], z: player.openSign[2] }); // S36 open sign editor
        if (player.openBeacon && ws) { // S2D open window for ContainerBeacon, with the tile's levels, effects and payment slot
          const t = simulation.tileEntities.beacons.get(...player.openBeacon);
          send(ws, { type: 'beaconWindow', x: player.openBeacon[0], y: player.openBeacon[1], z: player.openBeacon[2], levels: t.levels, primary: t.primary, secondary: t.secondary, payment: t.payment ? { id: t.payment.id, damage: t.payment.damage ?? 0 } : null });
        }
        for (const w of player.windowOut ?? []) if (ws) send(ws, w); // S2D / S30 / S2F / S32 / S31 / S2E
        player.windowOut = null;
        if (player.cracksOut && ws) send(ws, { type: 'crack', cracks: player.cracksOut }); // S25 block break animation of the other players (range 32)
        for (const stack of player.collectedOut ?? []) if (ws) send(ws, { type: 'collect', stack }); // items picked up, added to the client's inventory
        if (player.soundsOut && ws) send(ws, { type: 'sound', sounds: player.soundsOut }); // S29 random.eat / random.drink / random.burp of other players (range 16)
        for (const m of simulation.serverSurvival.outgoing(player)) if (ws) send(ws, m); // b60: S19 hurt / death, S1D / S1E effects (healthHurt, healthEffect, healthEffectEnd)
        const vitals = simulation.serverSurvival.status(player); if (vitals && ws) send(ws, vitals); // S06 update health (health, food, saturation) when one changed
        for (const m of player.itemsOut ?? []) if (ws) send(ws, m); // b59: S2F slot corrections, S28 break effects, XP gains (server-items.js)
        for (const e of player.effectsOut ?? []) if (ws) send(ws, { type: 'effect', ...e }); // S1D entity effect (beacon grants)
        if (ws) for (const m of mobsAndCritMessages(player)) send(ws, m); // b105 mpobjects105: the mobs message split around the hit's S0B crit animations (server-crit-fx.js); S0F / S14..S19 / S13 of the mobs this player tracks (server-mobs.js)
        if (ws) sweepWatch(ws); // b92 console92: S1C of a mob whose watcher changed without a packet this tick (counted only, not sent)
        if (player.vehNet && ws) for (const kinds of player.vehNet) for (const [packetId, bytes] of kindRecords(kinds)) simulation.admin.netStats.write(packetId, bytes); // b92 console92: a tracked cart's packets with no row (counted only)
        player.vehNet = null;
        if (player.vehPackets && ws) send(ws, player.vehPackets); player.vehPackets = null; // b61: minecarts and boats near this player (server-vehicles.js)
        for (const m of player.dispOut ?? []) if (ws) send(ws, m); // b61: dispEnts / dispFx of dispensed entities (server-dispense.js)
        player.dispOut = null;
        for (const m of player.chunkOut ?? []) if (ws) send(ws, m); player.chunkOut = null; // b71 mpchunks: S21 unloads, then the S26 bulk columns
        for (const m of player.pistonOut ?? []) if (ws) send(ws, m); player.pistonOut = null; // b66 mppistons: S24 and the moving blocks (server-pistons.js)
        player.refusal = null; player.blocks = null; player.openSign = null; player.openBeacon = null; player.effectsOut = null; player.cracksOut = null; player.collectedOut = null; player.soundsOut = null; player.itemsOut = null; player.mobPackets = null;
        if (ws) { // b103 console103: the update's S26 bulks of a respawned player's new view square, then its S1F (lastExperience test)
          if (ws.netRs) { const cols = stepRespawnStream(ws.netRs); if (cols?.length) for (const [packetId, bytes] of writePackets({ type: 'chunkBulk', columns: cols }, { chunks: chunkSourceFor(simulation, player.dimension | 0) })) simulation.admin.netStats.write(packetId, bytes); else if (!realStreamBusy(ws.netRs, pid)) ws.netRs = null; if (ws.netRs?.took?.length) countRespawnSpawns(ws, stepRows(ws.netRs, respawnSpawnRows(simulation, pid, ws.netRs.took), ws.netHang), mobWatch(ws)); } // b107 console107: after the S26, func_85172_a tries the entities of its chunks
          for (const [packetId, bytes] of xpSyncRecords(ws.netXp, player.experience?.total)) simulation.admin.netStats.write(packetId, bytes);
        }
        if (ws?.netDestroyed) for (const [packetId, bytes] of drainDestroyed(ws.netDestroyed)) simulation.admin.netStats.write(packetId, bytes); // b93 console93, b94 console94: the player's onUpdate sends the S13 ids queued last tick together with the ones the port already held (every kind), counted after this slot's mob, vehicle and entity messages
      }
      if (autosave.step()) void save().catch(() => {}); // b89 console89: MinecraftServer.u(): tickCounter % 900 after the tick's world, network and console work; oi.j() then a(true), silent
    }
    catch (error) { console.error('Dedicated tick failed:', error.stack); void close().catch(error => console.error(error.message)).finally(() => { process.exitCode = 1; }); }
  }, tickMs);
  const saveTimer = null; // b68 mpadmin's wall-clock save timer; b89 console89: the autosave is the tick counter above (b88: the player data is still saved under /save-off)
  const heartbeatTimer = setInterval(() => { for (const ws of wss.clients) ws.heartbeat(); }, 10000);
  try { await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, bind, resolve); }); }
  catch (error) { clearInterval(tickTimer); clearInterval(saveTimer); clearInterval(heartbeatTimer); wss.close(); throw error; }
  async function close() {
    if (closing) return;
    closing = true;
    clearInterval(tickTimer); clearInterval(saveTimer); clearInterval(heartbeatTimer);
    simulation.shuttingDown = true; // b78 mphorse78: the sockets' close events are not logouts (stopServer never runs playerLoggedOut), a rider's horse stays in the world
    // b88 console88: MinecraftServer.o() order (src/multiplayer/server-save.js): stop listening, save the players, kick them with "Server closed", save the worlds.
    log(STOP_LOG.stopping);
    const serverClosed = new Promise(resolve => server.close(resolve)); // nc.b(): no new connections (`closing` refuses upgrades)
    log(STOP_LOG.players);
    savePlayerData(simulation); // oi.j(): taken before the kicks, as natively (the file is written with the worlds below: the port has one save file)
    const open = [...wss.clients];
    for (const ws of sockets.values()) if (ws.readyState === WebSocket.OPEN) simulation.admin.netStats.write(...kickPacket(STOP_KICK)); // b89 console89: oi.u() kicks each player with an S40 (17 bytes, executed)
    for (const ws of open) ws.close(1008, STOP_KICK); // oi.u(): the S40 reason, then the channel closes
    await Promise.race([Promise.all(open.map(ws => (ws.readyState === WebSocket.CLOSED ? null : new Promise(resolve => ws.once('close', resolve))))), new Promise(resolve => setTimeout(resolve, kickGraceMs).unref?.())]);
    for (const ws of wss.clients) ws.terminate(); // a client that never answers the close
    await new Promise(resolve => wss.close(resolve));
    await serverClosed;
    log(STOP_LOG.worlds);
    for (let dim = 0; dim < 3; dim++) log(worldSaveLine(levelName, dim)); // a(false): logged for every world, saved or not
    await save(); // the player data always; each world only while its levelSaving flag is off (b68's whole-save skip under /save-off was not native)
    await accounts.save();
  }
  return { server, simulation, accounts, save, close, consoleCommand, social, port: server.address().port };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), argument = (key, fallback) => { const at = args.indexOf(key); return at < 0 ? fallback : args[at + 1]; };
  // b69 serverprops: server.properties next to the world file (created with the native defaults when missing); a flag or MC_WEB_<KEY> variable overrides a key without changing the file
  const dataFile = argument('--data', path.join(ROOT, 'server-data/world.json')), settings = await loadServerProperties(path.dirname(dataFile), { overrides: overridesFrom(args, process.env) });
  if (settings.created) console.log(`Created ${settings.path} with the native defaults`);
  settings.rules.persistIdleTimeout = n => saveProperty(settings, 'player-idle-timeout', n, { warn: m => console.warn(m) }); // b70 serverprops2: /setidletimeout writes the property back
  const favicon = await loadFavicon(path.dirname(dataFile), { warn: m => console.warn(m) });
  const app = await createDedicatedServer({ port: Number(argument('--port', 8089)), bind: argument('--bind', '127.0.0.1'), token: process.env.MC_WEB_TOKEN,
    gameMode: settings.gameType === 2 ? 'survival' : settings.gameMode, newPlayerMode: settings.gameType === 2 ? 'adventure' : null, rules: settings.rules, favicon, motd: settings.motd, /* b68 mpping */ difficulty: settings.difficulty, pvp: settings.pvp, /* b63 mppvp: server.properties pvp */ commandBlocks: settings.commandBlocks, /* b64: enable-command-block (default false) */ legacyOwner: argument('--legacy-owner', process.env.MC_WEB_LEGACY_OWNER || null), /* b64: owner name of untagged wolves */ dataFile, ops: (process.env.MC_WEB_OPS ?? '').split(',').filter(Boolean), /* b68 mpadmin */ levelName: settings.props?.map?.get('level-name') ?? 'world', adminOptions: { opLevel: settings.opLevel, whitelist: settings.whitelist, onlineMode: settings.onlineMode /* b86 console86 */ }, onStop: () => process.exit(0), origins: [...DEFAULT_ORIGINS, ...(process.env.MC_WEB_ORIGINS ?? '').split(',').filter(Boolean)] });
  console.log(`Dedicated world listening on ${app.server.address().address}:${app.port}`);
  readline.createInterface({ input: process.stdin }).on('line', (line) => app.consoleCommand(line)); // b86 console86: DedicatedServer's console reader (stdin)
  for (const signal of ['SIGTERM', 'SIGINT']) process.once(signal, () => { void app.close().then(() => process.exit(0), error => { console.error(error.message); process.exit(1); }); });
}
