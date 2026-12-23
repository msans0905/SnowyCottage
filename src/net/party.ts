import type { CharacterName } from '../game/characters.ts';
import { Predictor } from './predict.ts';
import { FULL, PATH, REPLACED, type Lobby, type ToHost, type ToPlayer } from './protocol.ts';

// This device's connection to the host.

/** Kept for as long as the tab is open, so a refresh or a dropped connection gets the same racer back. */
function myToken() {
  let id = sessionStorage.getItem('party-id');
  if (!id) sessionStorage.setItem('party-id', id = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join(''));
  return id;
}

export class Party {
  lobby: Lobby | null = null;
  race: Predictor | null = null;
  /** Shown to the player when something is wrong. */
  trouble = 'Connecting';
  private ws!: WebSocket;
  private readonly version: string;
  /** Called when the lobby changes or a race begins or ends. */
  private readonly changed: () => void;

  constructor(version: string, changed: () => void) { this.version = version; this.changed = changed; this.connect(); }

  private connect() {
    const ws = this.ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}${PATH}?v=${this.version}&id=${myToken()}`);
    ws.onmessage = (e) => this.receive(JSON.parse(e.data));
    ws.onclose = (e) => {
      this.lobby = null; this.race = null;
      this.trouble = e.code === FULL ? 'The party is full' : e.code === REPLACED ? 'Open in another tab' : 'Lost the host, trying again';
      this.changed();
      if (e.code !== REPLACED) setTimeout(() => this.connect(), 1000);
    };
  }

  private receive(m: ToPlayer | { t: 'reload' }) {
    if (m.t === 'reload') { location.reload(); return; }
    this.trouble = '';
    if (m.t === 'lobby') {
      this.lobby = m;
      if (m.phase === 'lobby' || m.slot < 0) this.race = null;
      this.changed();
    } else if (this.lobby && this.lobby.slot >= 0) {
      if (this.race?.race === m.r) this.race.accept(m);
      else { this.race = new Predictor(m, this.lobby.slot); this.changed(); }
    }
  }

  send(m: ToHost) { if (this.ws.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(m)); }
  pick(racer: CharacterName) { this.send({ t: 'pick', racer }); }
}
