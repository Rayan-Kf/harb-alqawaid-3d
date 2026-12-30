// المنسّق: يربط منطق اللعبة بالعالم ثلاثي الأبعاد والواجهة والصوت.
import * as THREE from 'three';
import { GAME_RULES as R, TYPES, TYPE_INFO } from './rules.js';
import { GameState } from './state.js';
import { NetworkSyncManager } from './network.js';
import { makeBot } from './personas.js';
import { Rematch } from './rematch.js';
import { slotPos, tentPos, targetPos, airPos, JET_PARK_X, other, SLOT_LOCAL, TENT_LOCAL, DIR, E, DUO } from './layout.js';
import { navy } from './navy.js';
import { growJet, flyB2 } from './jets.js';
import { setTextureQuality, materials } from './textures.js';
import { buildWorld, buildBaseGround } from './world.js';
import { PostFX } from './post.js';
import { GEN, makePlatform, makeTent, makeRuins, makeMissile, makeDroneMesh, makeInterceptor, makeMarker, makeJet, makeBomb, makeAirfield, burnAirfield, charJet, MATERIALS } from './models.js';
import { platformSite, airfieldSite } from './build.js';
import { shipView, shipEvent } from './fleet.js';
import { paintCovers, snapBase } from './cover.js';
import { parade } from './parade.js';
import { BaseLook, cleanLook, seen, isLive, setLive, unlock } from './base.js';
import { starHeight } from './tents.js';
import { ending } from './endings.js';
import { warmCrew } from './crew.js';
import { victory } from './victory.js';
import { reportImpact, reportMiss } from './reports.js';
import { ANY, pickMap } from './maps.js';
import { Effects } from './effects.js';
import { TacticalAudio } from './audio.js';
import { CameraDirector } from './camera.js';
import { HUD, SetupScreen, showResult, showGain, friendLeftResult, TENT_NAMES, KIND_NAME, KIND_SHORT, store, uiScale, fullscreen, defaultQuality, esc } from './ui.js';
import { initSeat } from './seat.js';
import { drawFlag, loadFonts, flagHex, flagBg } from './flag.js';
import { testEnd, canTest, mode } from './admin.js';
import { openLab, bindLab, autoLab } from './lab.js';
import { hear } from './hear.js';
import { Account, errorText } from './account.js';
import { Home } from './home.js';
import { Matchmaker } from './match.js';
import { Training, isNew, welcome } from './training.js';
import { initMobile, fromApp, offerInstall } from './mobile.js';
import { OnlineSession, newRoomCode, makeSnapshot, eventsForGuest, applySnapshot, mirrorEvent, realStep, guestStep, keepHosting } from './online.js';

const $ = (id) => document.getElementById(id);
const TEAM = { player: 0x3d8bff, enemy: 0xff4a3a };
const Y_ROT = { player: 0, enemy: Math.PI };

class Game {
  constructor() {
    this.quality = store.get('7rb.quality') || defaultQuality();
    const canvas = $('scene');
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: this.quality !== 'low', powerPreference: 'high-performance' });
    setTextureQuality(this.quality);
    this.ratio = this.maxRatio(); this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.98;
    this.renderer.shadowMap.enabled = this.quality !== 'low';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.5, 3000);
    this.world = buildWorld(this.scene, this.quality, this.renderer);
    this.grounds = ['player', 'enemy'].map((side) => buildBaseGround(this.scene, side, TEAM[side],
      SLOT_LOCAL.map((_, i) => slotPos(side, i)), TENT_LOCAL.map((_, i) => tentPos(side, i))));
    this.looks = this.grounds.map((g, i) => new BaseLook(g, i ? 'enemy' : 'player'));
    this.effects = new Effects(this.scene, this.quality);
    this.effects.setScale(window.innerHeight * this.ratio);
    this.audio = new TacticalAudio();
    this.effects.onCook = (p) => this.audio.explosion(this.audioDist(p), 0.45);
    this.post = this.quality === 'low' ? null : new PostFX(this.renderer, this.scene, this.camera);
    this.director = new CameraDirector(this.camera, canvas);
    this.director.onModeChange = (m) => this.hud && this.hud.setCamMode(m);

    this.satCam = new THREE.OrthographicCamera(-60, 60, 40, -40, 1, 600);
    this.satCam.up.set(0, 0, -1);
    this.satCam.position.set(0, 220, -136);
    this.satCam.lookAt(0, 0, -136); this.satCam.updateMatrixWorld();
    this.sat = null;

    this.clock = new THREE.Clock();
    this.t = 0;
    this.lastReports = {}; this._weld = new THREE.Vector3();
    this.newMatch();
    this.hud = new HUD(this);
    this.hud.setCamMode('free');
    this.mode = 'bot';
    this.session = null;
    this.actSeq = 0;
    this.setupScreen = new SetupScreen((cfg) => this.onSetupReady(cfg), this.audio, {
      host: () => this.hostRoom(),
      join: (code) => this.joinRoom(code),
      leave: () => { this.leaveRoom(); this.newMatch(); },
      unready: () => {
        if (!this.session) return;
        if (this.mode === 'host') this.hostCfg = null;
        this.session.send('ready', { on: false });
      },
      kick: () => { if (this.mode === 'host' && this.session?.peer) { const n = this.setupScreen.peerName(); this.session.kick(); this.waitForPlayer(`طلّعت ${esc(n)} من الغرفة`); } },
      meChanged: () => this.sendMe(),
      colorsChanged: () => this.applyColors(),
      roomChanged: () => this.sendRoom(),
      back: () => this.goHome(),
      myPoints: () => this.account?.me?.points,
      colorPicked: (c) => this.account?.setColor(c),
      qualityChanged: (q) => this.applyQuality(q),
      roomRendered: () => this.home?.renderRoomFriends(),
    });
    unlock(() => !!this.lab || (mode.live && this.mode === 'bot')); this.applyColors();
    this.account = new Account({ status: () => (this.match?.on || this.state.phase !== 'setup' || this.onlineStarted ? 'battle' : this.session ? 'room' : 'home'), onChange: () => { setLive(this.account?.switches); const b = isLive('walls') + JSON.stringify([seen(this.myLook()), isLive('tents')]); if (b !== this.baseNow) { this.baseNow = b; this.applyColors(); } this.home?.render(); } });
    this.home = new Home(this.account, {
      play: (mode) => (mode === 'train' ? this.train() : isNew() ? this.train(mode) : this.openSetup(mode)),
      invite: (f) => this.inviteFriend(f), leaveTo: (v) => { this.goHome(); this.home.go(v); },
      join: (i) => { this.openSetup('online'); this.joinRoom(i.room); },
      canJoin: () => !this.match?.on && this.state.phase === 'setup' && !this.onlineStarted && !this.ended && !this.session?.peer,
      room: () => (this.setupScreen.room.state === 'waiting' && this.session ? this.session.code : null),
      name: (n) => this.setupScreen.setAccountName(n),
      look: () => this.setupScreen,
      shake: (on) => { this.director.shakeOn = on; }, audio: this.audio,
      lab: () => openLab(this), testEnd: (how, kind) => testEnd(this, how, kind),
      modeChanged: () => this.applyColors(), shop: { wore: () => this.applyColors(), snap: (...a) => snapBase(this, ...a), parade: (...a) => parade(this, ...a), color: () => this.myHex() },
      color: (c) => this.setupScreen.pickColor(c),
      chime: () => this.audio.buildDone(),
    });
    this.rematch = new Rematch(this);
    this.match = new Matchmaker(this.account, {
      me: () => { const U = this.setupScreen; return { name: U.name || 'أنت', flag: U.flag, color: U.color, points: this.account.me?.points, rukn: this.account.me?.rukn, face: this.account.me?.face }; },
      open: (room, host) => this.openRandomRoom(room, host),
      drop: () => { this.leaveRoom(); this.newMatch(); this.setupScreen.setRoom({ state: 'idle' }); },
      startOnline: (map) => { this.voted = map; this.setupScreen.waiting = false; this.setupScreen.ready(); },
      startRobot: (r, cfg, map) => { this.voted = map; this.beginRobot(r, cfg); }, send: (d) => this.session?.send('vote', d),
      cancel: () => { this.match.cancelSearch(); this.openSetup('random'); this.match.hide(); },
      tick: () => this.audio.click(), chime: () => this.audio.buildDone(),
    });
    this.goHome();
    uiScale.init(); this.resize();
    this.bindInput();
    window.addEventListener('resize', () => this.resize());
    this.renderer.setAnimationLoop(() => this.frame());
    this.startBackgroundTicker();
    initSeat(this); initMobile(this); fromApp(() => { if (isNew() && !this.account.key) welcome(this); }); // أول مرة يدخل: التدريب قبل كل شي
  }

  // ---------- التنقل بين الصفحات ----------
  goHome() {
    this.setupScreen.hide(); $('hud').classList.add('hidden');
    this.home.show(); offerInstall(this.account);
  }

  openSetup(mode) {
    this.leaveRoom(); this.random = null;
    if (mode === 'bot') this.mode = 'bot';
    this.home.hide(); $('hud').classList.add('hidden');
    this.setupScreen.open(mode);
  }

  // التدريب. after: وش كان يبي يلعب، نكمل له بعد التدريب أو التخطي
  train(after) {
    this.openSetup('bot'); this.newMatch(); this.random = null; this.difficulty = 'training';
    this.audio.unlock(); this.applyQuality(this.setupScreen.quality);
    this.useMap('desert'); this.training = new Training(this, after); this.training.begin(); this.applyColors(); this.menuButton('إيقاف مؤقت');
  }
  endTraining(mode) { this.training = null; this.setMenu(false); this.closeSatellite(); this.newMatch(); if (mode) this.openSetup(mode); else this.goHome(); }

  // ---------- اللعب العشوائي ----------
  search(cfg) {
    this.leaveRoom(); this.newMatch();
    this.randomCfg = cfg; this.random = null;
    const U = this.setupScreen;
    U.setRoom({ state: 'idle' }); U.rival = null; U.random = true;
    U.hide(); $('hud').classList.add('hidden');
    this.match.start(cfg);
  }

  async openRandomRoom(code, host) {
    const role = host ? 'host' : 'guest', U = this.setupScreen;
    this.leaveRoom();
    this.mode = role; this.random = 'human'; U.mode = 'online'; U.random = true;
    U.setRoom({ state: 'joining', code, role });
    const sess = this.makeSession(role, code);
    try { await sess.start(); } catch { if (this.session === sess) this.match.lost(); }
  }

  // روبوتات العشوائي كلها نخبة، ونقاطها كاملة
  beginRobot(robot, cfg) {
    this.random = 'robot'; this.mode = 'bot';
    this.setupScreen.mode = 'bot'; this.setupScreen.rival = robot;
    this.begin({ ...cfg, difficulty: 'elite', minutes: R.DEFAULT_MINUTES });
    this.match.hide();
  }

  // إذا ما عندي غرفة تنتظر، نفتح وحدة ونرسل كودها لصديقي
  async inviteFriend(f) {
    if (this.setupScreen.room.state !== 'waiting' || !this.session) {
      this.openSetup('online');
      this.audio.unlock();
      await this.hostRoom();
      if (this.setupScreen.room.state !== 'waiting') return null; // الخطأ مكتوب في الغرفة
    }
    const r = await this.account.invite(f.id, this.session.code);
    if (r.error && this.session && !this.session.peer) this.setupScreen.setRoom({ text: errorText(r.error) });
    return r;
  }

  // ---------- دورة الجولة ----------
  newMatch() {
    this.lab?.stop();
    this.onlineStarted = false; this.lastScene?.(); this.lastScene = null;
    this.state = new GameState({ seed: Math.floor(Math.random() * 1e9) });
    this.net = new NetworkSyncManager(this.state);
    this.bot = null;
    this.clearVisuals(); this.hud?.fresh();
    this.ended = false;
    this.director.script = null;
    this.director.setMode('free');
  }

  clearVisuals() {
    if (this.slotVis) for (const side of ['player', 'enemy']) for (const v of this.slotVis[side]) this.scene.remove(v.root);
    if (this.tentVis) for (const side of ['player', 'enemy']) for (const v of this.tentVis[side]) this.scene.remove(v.root);
    if (this.projVis) for (const v of this.projVis.values()) this.scene.remove(v.mesh);
    if (this.itcVis) for (const v of this.itcVis.values()) this.scene.remove(v.mesh);
    if (this.warnVis) for (const v of this.warnVis.values()) this.scene.remove(v);
    if (this.airVis) for (const side of ['player', 'enemy']) this.scene.remove(this.airVis[side].root);
    for (const side of ['player', 'enemy']) { this.airVis?.[side]?.site?.dispose(); this.slotVis?.[side]?.forEach((v) => v.site?.dispose()); }
    this.airVis = {};
    for (const side of ['player', 'enemy']) { const root = new THREE.Group(), p = airPos(side); root.position.set(p.x, 0, p.z); this.scene.add(root); this.airVis[side] = { root, key: '', model: null, was: '', turn: 1 }; }
    this.director.airfield = false;
    this.effects.reset();
    this.projVis = new Map(); this.itcVis = new Map(); this.warnVis = new Map();
    this.slotVis = {}; this.tentVis = {};
    for (const side of ['player', 'enemy']) {
      this.slotVis[side] = SLOT_LOCAL.map((_, i) => {
        const root = new THREE.Group(); const p = slotPos(side, i);
        root.position.set(p.x, 0.7, p.z); root.rotation.y = Y_ROT[side];
        this.scene.add(root);
        return { root, key: '', model: null, site: null, aim: 0 };
      });
      this.tentVis[side] = TENT_LOCAL.map((_, i) => {
        const root = new THREE.Group(); const p = tentPos(side, i);
        root.position.set(p.x, 0.4, p.z); root.rotation.y = Y_ROT[side];
        const tent = { group: new THREE.Group().add(makeTent(side).group) }; root.add(tent.group);
        this.scene.add(root);
        return { root, tent, key: '', ruins: null, star: null };
      });
      this.looks[side === 'player' ? 0 : 1].hold(this.tentVis[side].map((v) => v.tent.group));
    }
  }

  onSetupReady(cfg) {
    if (cfg.mode === 'random') { this.audio.unlock(); this.applyQuality(cfg.quality); this.search(cfg); return true; }
    if (cfg.mode !== 'online') { this.mode = 'bot'; this.random = null; this.begin(cfg); return true; }
    this.applyQuality(cfg.quality);
    if (!this.session || !this.session.peer) return false;
    if (this.mode === 'host') {
      this.hostCfg = cfg;
      this.session.send('ready', { on: true });
      this.tryStartOnline();
    } else {
      this.net.dispatch('player', { type: 'SETUP', platforms: cfg.platforms, general: cfg.general });
      this.session.send('setup', { cfg: { platforms: cfg.platforms, general: cfg.general } });
    }
    return false;
  }

  // ---------- غرفة الأصدقاء ----------
  async hostRoom() {
    this.leaveRoom();
    const code = newRoomCode();
    this.mode = 'host';
    this.setupScreen.setRoom({ state: 'connecting', code, role: 'host' });
    const sess = this.makeSession('host', code);
    try {
      const kind = await sess.start();
      if (this.session !== sess) return;
      this.setupScreen.setRoom({ state: 'waiting', code, role: 'host', kind });
    } catch (err) {
      if (this.session === sess) { this.session = null; this.setupScreen.setRoom({ state: 'error', text: err.message || 'تعذّر فتح الغرفة' }); }
    }
  }

  async joinRoom(code) {
    this.leaveRoom();
    this.mode = 'guest';
    this.setupScreen.setRoom({ state: 'joining', code, role: 'guest' });
    const sess = this.makeSession('guest', code);
    try {
      const kind = await sess.start();
      if (this.session !== sess) return;
      this.setupScreen.setRoom({ state: 'joining', code, role: 'guest', kind });
      setTimeout(() => {
        if (this.session === sess && !sess.peer) { this.leaveRoom(); this.setupScreen.setRoom({ state: 'error', text: `ما لقيت غرفة بالكود ${code}. تأكد إن صديقك فاتحها` }); }
      }, 9000);
    } catch (err) {
      if (this.session === sess) { this.session = null; this.setupScreen.setRoom({ state: 'error', text: err.message || 'تعذّر الاتصال' }); }
    }
  }

  makeSession(role, code) {
    const sess = new OnlineSession(role, code, {
      onMessage: (t, m) => { if (this.session === sess) this.onNet(t, m); },
      onPeer: () => { if (this.session === sess) this.onPeerJoined(); },
      onLost: () => { if (this.session === sess) this.onPeerLost(); },
      link: this.account.linkRules(() => this.session === sess && this.state.phase === 'battle', () => !!this.random),
    });
    this.session = sess;
    this.hostCfg = null; this.guestSetup = null;
    return sess;
  }

  leaveRoom() {
    this.rematch?.reset();
    this.account?.clearInvites();
    if (this.session) this.session.close();
    this.session = null;
    this.hostCfg = null; this.guestSetup = null;
  }

  // الغرفة مفتوحة وصاحبها لحاله
  waitForPlayer(text) {
    this.hostCfg = null; this.guestSetup = null;
    this.newMatch();
    this.setupScreen.waiting = false;
    this.setupScreen.setRoom({ state: 'waiting', friendReady: false, text });
  }

  sendRoom() { if (this.session?.peer) this.session.send('room', { autoDefense: this.setupScreen.autoValue(), minutes: this.setupScreen.playMinutes(), map: this.setupScreen.map }); }

  // اسمي ولون علمي للي معي في الغرفة
  sendMe() { if (this.session?.peer) { const U = this.setupScreen; this.session.send('me', { name: U.name, color: U.color, flag: U.flag, win: U.win, points: this.account.me?.points, rukn: this.account.me?.rukn, face: this.account.me?.face, base: this.myLook() }); } }

  // شكل قاعدتي اللي مركّبه من المتجر
  myLook() { return this.lab?.look || cleanLook((mode.live && this.mode === 'bot' && mode.look) || this.account?.me?.base); }
  myHex() { const U = this.setupScreen; return flagHex(flagBg(U.flag, U.color)); }

  // العلم وخطوط الأسلحة بلون كل لاعب
  applyColors() {
    const U = this.setupScreen;
    if (!U) return;
    const look = U.color + JSON.stringify([U.flag, this.myLook()]); if (look !== this.coverLook) { this.coverLook = look; this.coverOld = true; }
    loadFonts(U.flag, U.foe()?.flag)?.then(() => { this.applyColors(); U.renderPlayers(); this.home?.drawMe(); });
    this.hud?.setSides({ flag: U.flag, color: U.color, name: 'نحن' }, { flag: U.foe()?.flag, color: U.foeColor(), name: U.foe()?.name || 'العدو' });
    ['player', 'enemy'].forEach((side, i) => {
      const color = side === 'player' ? U.color : U.foeColor(), hex = U.colorHex(color);
      this.grounds[i].setFlag((canvas) => drawFlag(canvas, side === 'player' ? U.flag : U.foe()?.flag, color));
      materials().team[side].color.setHex(hex);
      this.looks[i].apply(i ? this.lab?.foeLook || U.foeBase() : this.myLook(), i ? flagHex(flagBg(U.foe()?.flag, color)) : this.myHex());
    });
  }

  onPeerJoined() {
    const sess = this.session;
    this.setupScreen.setRoom({ state: 'connected', code: sess.code, role: sess.role, friendReady: false, text: '' });
    this.account.clearInvites();
    this.sendMe();
    if (sess.role === 'host') this.sendRoom();
    this.audio.buildDone();
  }

  onPeerLost() {
    const S = this.state;
    if (this.match.on) { this.match.lost(); return; }
    if (S.phase === 'setup' && !this.onlineStarted) {
      if (this.mode === 'host') { this.session.reopen(); this.waitForPlayer(`${esc(this.setupScreen.peerName())} طلع من الغرفة`); return; }
      this.leaveRoom(); this.newMatch();
      this.setupScreen.setRoom({ state: 'error', text: `${esc(this.setupScreen.peerName())} طلع من الغرفة أو انقطع اتصاله` });
      return;
    }
    if (this.ended) { if (this.random) this.rematch.left(); else friendLeftResult(this.setupScreen.peerName()); return; }
    if (this.mode === 'host') S.finish('player', 'disconnect');
    else this.onGameOver({ type: 'game_over', winner: 'player', reason: 'disconnect' });
  }

  onNet(t, m) {
    const S = this.state;
    switch (t) {
      case 'full':
        this.leaveRoom();
        this.setupScreen.setRoom({ state: 'error', text: 'هالغرفة فيها لاعبين' });
        break;
      case 'room':
        if (this.mode === 'guest') this.setupScreen.setRoomRules(m);
        break;
      case 'setup':
        if (this.mode === 'host') { this.guestSetup = m.cfg; this.setupScreen.setFriendReady(true); this.tryStartOnline(); }
        break;
      case 'kick':
        if (this.mode !== 'guest' || m.to !== this.session.id) break;
        this.session.gone.add(m.sid);
        this.leaveRoom();
        this.hud.report('صاحب الغرفة طلّعك منها', 'warn');
        if (S.phase === 'setup') { this.newMatch(); this.setupScreen.setRoom({ state: 'error', text: 'صاحب الغرفة طلّعك منها' }); }
        break;
      case 'again': this.rematch.asked(); break;
      case 'vote': this.match.vote.net(m); break;
      case 'me':
        this.setupScreen.setPeer(m);
        if (this.match.on && this.setupScreen.peer) this.match.peer(this.setupScreen.peer);
        break;
      case 'ready':
        if (!m.on && this.mode === 'host') this.guestSetup = null;
        this.setupScreen.setFriendReady(!!m.on);
        break;
      case 'start':
        if (this.mode === 'guest') { S.autoDefense = m.autoDefense; S.setMinutes(m.minutes); this.useMap(m.map || 'desert'); this.beginOnline(); }
        break;
      case 'snap':
        // اللي رجع للغرفة يتجاهل بقايا الجولة اللي خلصت
        if (this.mode === 'guest' && this.onlineStarted) {
          applySnapshot(S, m.s);
          for (const e of m.ev) this.onEvent(mirrorEvent(e));
        }
        break;
      case 'action':
        if (this.mode === 'host') {
          const r = this.net.dispatch('enemy', m.action);
          this.session.send('ack', { id: m.id, ok: r.ok, reason: r.reason || null });
        }
        break;
      case 'ack':
        if (this.mode === 'guest' && !m.ok) { this.hud.report(m.reason || 'ما انقبل الأمر', 'warn'); this.audio.deny(); }
        break;
    }
  }

  tryStartOnline() {
    if (!this.hostCfg || !this.guestSetup) return;
    const S = this.state;
    S.autoDefense = this.setupScreen.autoValue(); S.heatOn = this.account.switches?.heat === true;
    S.setMinutes(this.setupScreen.playMinutes());
    let r = this.net.dispatch('player', { type: 'SETUP', platforms: this.hostCfg.platforms, general: this.hostCfg.general });
    if (r.ok) r = this.net.dispatch('enemy', { type: 'SETUP', platforms: this.guestSetup.platforms, general: this.guestSetup.general });
    if (!r.ok) { this.setupScreen.setRoom({ state: 'connected', text: r.reason }); return; }
    this.hostCfg = null; this.guestSetup = null;
    const map = this.useMap(this.random ? this.voted || ANY : this.setupScreen.map);
    this.session.send('start', { autoDefense: S.autoDefense, minutes: S.matchSeconds / 60, map });
    this.beginOnline();
  }

  // القائمة: ضد البوت توقف اللعبة، وفي الأونلاين تنفتح واللعبة ماشية لأن فيه لاعب ثاني
  setMenu(on) {
    if (on && this.state.phase !== 'battle') return;
    const bot = this.mode === 'bot';
    $('paused').classList.toggle('hidden', !on);
    $('pause-title').textContent = bot ? 'اللعبة متوقفة' : 'القائمة';
    if (on) { const boss = mode.live || !!this.lab; $('hide-icons').hidden = !boss; $('admin-end').hidden = !boss || !canTest(this); $('popover').classList.add('hidden'); $('confirm').classList.add('hidden'); }
    if (this.paused || (on && bot)) { this.paused = on; this.audio.setPaused(on); }
  }

  menuButton(label) {
    const b = $('btn-pause');
    b.classList.toggle('menu', this.mode !== 'bot'); b.title = label; b.setAttribute('aria-label', label);
  }

  // خلص الجيم: نرجع لنفس الغرفة مع نفس الصديق
  backToRoom() {
    const { code, role } = this.session;
    this.newMatch();
    this.setupScreen.setRoom({ state: 'connected', code, role });
    this.setupScreen.show();
  }

  beginOnline() {
    const S = this.state;
    this.menuButton('القائمة');
    this.onlineStarted = true;
    this.setupScreen.room.friendReady = false;
    this.applyColors();
    this.setupScreen.hide(); this.match.hide();
    $('hud').classList.remove('hidden');
    this.director.playIntro(4);
    this.snapTimer = 1; this.outbox = [];
    this.countdown(['3', '2', '1', 'ابدأ!'], () => {
      if (this.mode === 'host') S.startBattle();
      this.hud.report(`المعركة بدأت ضد ${esc(this.setupScreen.peerName())}. الدفاع ${S.autoDefense ? 'آلي ويدوي' : 'يدوي بس'}.`, 'info');
    });
  }

  useMap(id) {
    this.parade?.(); id = pickMap(id); const w = this.world;
    if (w.use(id)) { this.effects.setMood(w.mood); GEN.sea = id === 'sea'; for (const l of this.looks) l.sea(GEN.sea); }
    w.fires.forEach((f, i) => this.effects.setEmitter(`map-${i}`, f, f.k));
    return id;
  }

  begin(cfg) {
    this.audio.unlock(); autoLab(this); warmCrew();
    this.applyQuality(cfg.quality); this.useMap(this.random ? this.voted || ANY : this.setupScreen.map);
    const S = this.state;
    S.autoDefense = cfg.autoDefense; S.heatOn = this.account.switches?.heat === true;
    S.setMinutes(cfg.minutes);
    this.difficulty = cfg.difficulty;
    const r = this.net.dispatch('player', { type: 'SETUP', platforms: cfg.platforms, general: cfg.general });
    if (!r.ok) { this.hud.report(r.reason, 'bad'); return; }
    this.bot = makeBot(S, this.net, cfg.difficulty, this.random && this.setupScreen.rival?.name, this.account.switches?.mind === true);
    this.bot.setup();
    this.applyColors();
    this.menuButton('إيقاف مؤقت');
    $('hud').classList.remove('hidden');
    this.director.playIntro(4);
    this.countdown(this.lab ? ['ابدأ!'] : ['3', '2', '1', 'ابدأ!'], () => {
      S.startBattle();
      this.hud.report(`المعركة بدأت ضد ${this.random ? `الروبوت ${this.setupScreen.peerName()}` : `بوت ${R.BOT[cfg.difficulty].name}`}. الدفاع ${S.autoDefense ? 'آلي ويدوي' : 'يدوي بس'}.`, 'info');
    });
  }

  applyQuality(q) {
    if (q === this.quality) return;
    this.quality = q;
    this.ratio = this.maxRatio();
    if (q === 'low') this.post = null; else if (!this.post) this.post = new PostFX(this.renderer, this.scene, this.camera);
    this.renderer.shadowMap.enabled = q !== 'low';
    this.world.sun.castShadow = q !== 'low';
    this.effects.q = q === 'low' ? 0.5 : q === 'medium' ? 0.75 : 1;
    this.scene.traverse((o) => { for (const m of [].concat(o.material || [])) m.needsUpdate = true; });
    this.resize();
  }

  maxRatio() { return Math.min(window.devicePixelRatio, this.quality === 'high' ? 2 : 1.25); }

  // إذا الجهاز ما لحق، ننزّل دقة الرسم شوي بدل ما تقطّع اللعبة
  adaptRatio(raw) {
    if (document.hidden || raw > 0.4) return;
    this.avg = (this.avg || 0.016) * 0.97 + raw * 0.03; this.sinceAdapt = (this.sinceAdapt || 0) + raw;
    if (this.sinceAdapt < 3) return;
    if (this.avg > 0.027 && this.ratio > 0.75) this.ratio = Math.max(0.75, this.ratio * 0.82);
    else if (this.avg < 0.0125 && this.ratio < this.maxRatio()) this.ratio = Math.min(this.maxRatio(), this.ratio * 1.1);
    else return;
    this.sinceAdapt = 0; this.resize();
  }

  countdown(words, done) {
    const el = $('countdown');
    el.classList.remove('hidden', 'go');
    let i = 0;
    const step = () => {
      if (i >= words.length) { el.classList.add('hidden'); return; }
      el.textContent = words[i];
      el.classList.toggle('go', i === words.length - 1);
      if (i < words.length - 1) this.audio.tone({ freq: 660, dur: 0.15, type: 'square', gain: 0.08 });
      else { this.audio.tone({ freq: 990, dur: 0.4, type: 'square', gain: 0.1 }); done(); }
      i++;
      setTimeout(step, i === words.length ? 700 : 1000);
    };
    step();
  }

  // ---------- أوامر اللاعب ----------
  act(action) {
    if (this.mode === 'guest') return this.guestAct(action);
    const r = this.net.dispatch('player', action);
    if (!r.ok) { this.hud.report(r.reason, 'warn'); this.audio.deny(); }
    else if (!['LAUNCH', 'INTERCEPT', 'AIM'].includes(action.type)) this.audio.click();
    return r;
  }

  guestAct(action) {
    const S = this.state;
    if (!this.session || S.phase !== 'battle') { this.hud.report('الجولة مو شغالة', 'warn'); return { ok: false }; }
    if (action.type === 'LAUNCH') {
      const c = S.canLaunch('player', action.kind);
      if (!c.ok) { this.hud.report(c.reason, 'warn'); this.audio.deny(); return c; }
      if (!S.validTarget('player', action.target)) { this.hud.report('الهدف غير صالح', 'warn'); this.audio.deny(); return { ok: false }; }
    }
    this.session.send('action', { id: ++this.actSeq, action });
    if (!['LAUNCH', 'INTERCEPT', 'AIM'].includes(action.type)) this.audio.click();
    return { ok: true };
  }

  setCameraMode(key) {
    this.audio.click();
    if (key === 'follow') { if (!this.director.cycleFollow()) this.hud.report('ما عندك سلاح بالجو الحين', 'warn'); return; }
    this.director.setMode(key);
  }

  bindInput() {
    window.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT' && e.target.type !== 'range') return;
      if (!e.repeat && !e.metaKey && !e.ctrlKey && (e.key === 'p' || e.key === 'ح')) { this.setMenu($('paused').classList.contains('hidden')); return; }
      if (!$('paused').classList.contains('hidden')) { if (e.key !== 'Escape') return; if ($('confirm').classList.contains('hidden')) this.setMenu(false); else $('confirm').classList.add('hidden'); return; }
      if (e.key === 'Escape') { this.closeSatellite(); $('popover').classList.add('hidden'); $('confirm').classList.add('hidden'); return; }
      if (!e.metaKey && !e.ctrlKey && (e.key === '+' || e.key === '=')) uiScale.step(1);
      if (!e.metaKey && !e.ctrlKey && e.key === '-') uiScale.step(-1);
      if (!e.metaKey && !e.ctrlKey && (e.key === 'f' || e.key === 'ب')) fullscreen.toggle();
      const n = parseInt(e.key, 10);
      if (n >= 1 && n <= 6 && this.state.phase !== 'setup') {
        const keys = ['free', 'mybase', 'enemy', 'field', 'follow', 'cine'];
        this.setCameraMode(keys[n - 1]);
      }
      if (this.state.phase === 'battle' && !this.sat) {
        if (e.key === 'q' || e.key === 'ض') this.openSatellite('MISSILE');
        if (e.key === 'e' || e.key === 'ث') this.openSatellite('DRONE');
        if (e.key === 'r' || e.key === 'ق') this.openSatellite('JET');
      }
    });
    $('sat-close').onclick = () => this.closeSatellite();
    $('sat-cancel').onclick = () => this.closeSatellite();
    // الضغط برا مربع الخريطة يسكّرها
    $('satellite').onclick = (e) => { if (e.target === $('satellite')) this.closeSatellite(); };
    $('btn-pause').onclick = () => this.setMenu(true);
    $('btn-resume').onclick = () => this.setMenu(false);
    $('btn-surrender').onclick = () => {
      if (this.state.phase !== 'battle') return;
      $('confirm').classList.remove('hidden');
    };
    bindLab(this); $('confirm-no').onclick = () => $('confirm').classList.add('hidden');
    $('confirm-yes').onclick = () => { $('confirm').classList.add('hidden'); this.setMenu(false); this.act({ type: 'SURRENDER' }); };
  }

  // ---------- القمر الصناعي ----------
  openSatellite(kind) {
    const c = this.state.canLaunch('player', kind);
    if (!c.ok) { this.hud.report(c.reason + (c.wait ? ` (${Math.ceil(c.wait)}ث)` : ''), 'warn'); this.audio.deny(); return; }
    this.audio.click();
    this.sat = { kind, selected: null, markers: [] };
    $('satellite').classList.remove('hidden'); $('hud').classList.add('sat-open');
    $('sat-target').innerHTML = `اضغط على هدف لل${KIND_SHORT[kind]} مرة عشان تحدده، ومرة ثانية عشان تطلق`;
    const box = $('sat-markers');
    box.innerHTML = '';
    for (let i = 0; i < SLOT_LOCAL.length; i++) this.sat.markers.push(this.makeMarker(box, { kind: 'slot', index: i }));
    for (let i = 0; i < TENT_LOCAL.length; i++) this.sat.markers.push(this.makeMarker(box, { kind: 'tent', index: i }));
    this.sat.markers.push(this.makeMarker(box, { kind: 'air', index: 0 }));
  }

  makeMarker(box, target) {
    const el = document.createElement('div');
    el.className = 'mk' + (target.kind === 'tent' ? ' tentmk' : '');
    el.innerHTML = '<span></span>';
    // ضغطة أولى: تحديد الهدف (أصفر). ضغطة ثانية على نفس الهدف: إطلاق، والخريطة تتسكر على طول
    el.onclick = () => {
      const sat = this.sat;
      if (!sat) return;
      if (!this.state.validTarget('player', target)) { this.audio.deny(); return; }
      if (sat.selected !== target) {
        sat.selected = target;
        for (const m of sat.markers) m.el.classList.toggle('armed', m.target === target);
        this.audio.lock();
        $('sat-target').innerHTML = `الهدف: <b>${this.targetName('enemy', target)}</b> · اضغط عليه مرة ثانية للإطلاق`;
        return;
      }
      if (this.act({ type: 'LAUNCH', kind: sat.kind, target }).ok) this.closeSatellite();
    };
    box.appendChild(el);
    return { el, target, label: el.querySelector('span') };
  }

  targetName(side, target) {
    if (target.kind === 'air') return navy('المطار');
    if (target.kind === 'tent') return TENT_NAMES[target.index];
    const s = this.state.sides[side].slots[target.index];
    return `${s.type ? TYPE_INFO[s.type].name : 'خانة'} (خانة ${target.index + 1})`;
  }

  closeSatellite() {
    if (!this.sat) return;
    this.sat = null;
    $('satellite').classList.add('hidden'); $('hud').classList.remove('sat-open');
  }

  updateSatellite() {
    const sat = this.sat;
    if (!sat) return;
    const rect = $('sat-view').getBoundingClientRect();
    const aspect = rect.width / rect.height;
    // إذا العدو بنى مطار، الصورة توسع عشان يبان خلف قاعدته
    const wide = this.state.sides.enemy.air.status !== 'none';
    const halfW = (wide ? Math.max(66, 56 * aspect) : 64) + E, halfH = halfW / aspect;
    $('sat-markers').classList.toggle('wide', wide);
    const c = this.satCam, cz = wide ? -150 : -136;
    if (c.position.z !== cz) { c.position.z = cz; c.updateMatrixWorld(); }
    c.left = -halfW; c.right = halfW; c.top = halfH; c.bottom = -halfH; c.updateProjectionMatrix();
    const S = this.state, foe = S.sides.enemy, known = S.sides.player.knowledge.tents;
    const v = new THREE.Vector3();
    for (const m of sat.markers) {
      const p = targetPos('enemy', m.target);
      v.set(p.x, 1, p.z).project(c);
      m.el.style.left = `${(v.x + 1) / 2 * rect.width}px`;
      m.el.style.top = `${(1 - v.y) / 2 * rect.height}px`;
      let label = '', show = true, dead = false;
      if (m.target.kind === 'slot') {
        const s = foe.slots[m.target.index];
        if (s.status === 'empty' || s.status === 'locked') show = false;
        else if (s.status === 'ruins') { dead = true; label = `${m.target.index + 1} · ركام`; }
        else label = `${m.target.index + 1} · ${TYPE_INFO[s.type].short}${s.status === 'building' ? ' (تنبني)' : ''}`;
      } else if (m.target.kind === 'air') {
        const a = foe.air;
        show = a.status !== 'none'; dead = a.status === 'ruins';
        label = navy(`المطار${dead ? ' · مدمّر' : a.status === 'building' ? ' (ينبني)' : ''}`);
      } else {
        const t = foe.tents[m.target.index];
        dead = t.destroyed;
        label = `${TENT_NAMES[m.target.index]}${t.destroyed ? ' · مدمّرة' : known[m.target.index] === 'survived' ? ' · صمدت' : ''}`;
      }
      m.el.classList.toggle('hidden', !show);
      m.el.classList.toggle('dead', dead);
      if (m.label.textContent !== label) m.label.textContent = label;
      if (dead && sat.selected === m.target) { sat.selected = null; m.el.classList.remove('armed'); $('sat-target').textContent = 'الهدف تدمّر، اختر هدف ثاني'; }
    }
    const clock = new Date();
    $('sat-clock').textContent = `${clock.toISOString().slice(11, 19)} UTC · ALT 412KM`;
    if (Math.floor(this.t * 20) % 2 === 0) this.hud.drawNoise();
  }

  renderSatellite() {
    if (!this.sat) return;
    const rect = $('sat-view').getBoundingClientRect();
    const r = this.renderer;
    const y = window.innerHeight - rect.bottom;
    r.setScissorTest(true);
    r.setViewport(rect.left, y, rect.width, rect.height);
    r.setScissor(rect.left, y, rect.width, rect.height);
    const fog = this.scene.fog; this.scene.fog = null; r.toneMappingExposure = this.world.mood.sat;
    r.render(this.scene, this.satCam);
    this.scene.fog = fog; r.toneMappingExposure = this.world.mood.exposure;
    r.setScissorTest(false);
    r.setViewport(0, 0, window.innerWidth, window.innerHeight);
  }

  // ---------- الإطار ----------
  frame() {
    const raw = this.clock.getDelta(), dt = Math.min(0.05, raw) * (this.slow || 1);
    if (!this.paused) this.t += dt;
    const S = this.state;
    // القوائم تغطي الشاشة كلها، فما نرسم الساحة وراها. أول لقطات ترسمها مرة عشان تكون جاهزة
    const menu = ['home', 'setup', 'match'].some((id) => !$(id).classList.contains('hidden'));
    $('menu-bg').classList.toggle('hidden', !menu);
    this.warm = (this.warm || 0) + 1;
    // نجهّز شكل البناء ورا القوائم، عشان أول بناء في الجولة ما يعلّق
    if (this.warm === 1 && menu) { this.sample = [platformSite('AIR_DEFENSE', makePlatform('AIR_DEFENSE', TEAM.player)), airfieldSite(makeAirfield(TEAM.player), 'player', 1)]; for (const x of this.sample) { x.group.traverse((o) => { o.frustumCulled = false; }); this.scene.add(x.group); } }
    if (this.warm === 4) for (const x of this.sample || []) this.scene.remove(x.group);
    if (menu && this.warm > 5 && this.coverOld && !this.painting) this.paintCovers();
    if (menu && this.warm > 3) { this.logicStep(dt); this.training?.update(); return; }
    this.adaptRatio(raw);
    if (this.paused) { this.camera.updateMatrixWorld(); if (this.post) this.post.render(0, this.t); else this.renderer.render(this.scene, this.camera); this.renderSatellite(); return; }
    this.logicStep(realStep(this, dt));
    this.syncVisuals(dt);
    this.effects.update(dt);
    this.world.update(dt, this.t, this);
    for (const g of this.grounds) g.update(this.t);
    
    this.director.setFollowList([...this.projVis.values()].filter((v) => v.owner === 'player' && v.kind !== 'BOMB').map((v) => ({ pos: v.mesh.position, dir: v.dir })));
    this.director.update(dt);
    this.hud.update(dt, this.t);
    this.updateSatellite(); this.training?.update();
    this.audio.approach(this.nearby(dt));
    this.camera.updateMatrixWorld(); this.effects.setCamera(this.camera);
    if (this.post) this.post.render(dt, this.t); else this.renderer.render(this.scene, this.camera);
    this.renderSatellite();
  }

  // صور القوائم تنرسم أول ما تفتح، والخلفية تنرسم من جديد إذا تغيّر علمك
  async paintCovers() {
    if ($('home').classList.contains('hidden') || this.home.view !== 'play' || this.state.phase !== 'setup') return;
    this.useMap('desert'); this.painting = true; const first = !this.covers; this.coverOld = false;
    try { if (await paintCovers(this, !first)) this.covers = true; else this.coverOld = true; } catch (e) { console.warn(e); }
    this.painting = false;
  }

  // منطق اللعبة لوحده (بدون رسم)، عشان يقدر يشتغل حتى لو التبويب مخفي
  logicStep(dt) {
    const S = this.state;
    this.lastLogic = performance.now();
    let left = dt * (this.speed ?? 1); // 0 = واقف (التدريب)
    if (this.mode === 'guest') guestStep(S, dt);
    else {
      while (left > 1e-6) {
        const step = Math.min(0.05, left); left -= step;
        if (S.phase === 'battle') { if (this.lab) this.lab.step(step); else if (this.bot && this.mode === 'bot') this.bot.update(step); S.update(step); }
        else if (S.phase === 'over') S.update(step);
      }
    }
    const events = S.drainEvents();
    for (const e of events) { this.onEvent(e); this.training?.event(e); }
    if (this.mode === 'host' && this.session && this.onlineStarted) {
      this.outbox.push(...eventsForGuest(events));
      this.snapTimer += dt;
      const urgent = events.some((e) => e.type === 'game_over');
      if (this.snapTimer >= 0.2 || urgent) {
        this.snapTimer = 0;
        this.session.send('snap', { s: makeSnapshot(S), ev: this.outbox });
        this.outbox = [];
      }
    }
  }

  startBackgroundTicker() { keepHosting(this); }

  resize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.fov = this.camera.aspect < 1 ? 74 : 50;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    if (this.post) this.post.setSize(window.innerWidth, window.innerHeight, this.ratio);
    this.effects.setScale(window.innerHeight * this.ratio);
  }

  nearby(dt) { return hear(this, dt); }

  audioDist(pos) {
    // اتجاه الصوت يمين أو يسار حسب الكاميرا
    const e = this.camera.matrixWorld.elements, c = this.camera.position, dx = pos.x - c.x, dz = pos.z - c.z;
    this.audio.pan = Math.max(-0.9, Math.min(0.9, (dx * e[0] + dz * e[2]) / (Math.hypot(dx, dz) + 30)));
    return Math.min(1, this.camera.position.distanceTo(new THREE.Vector3(pos.x, pos.y, pos.z)) / 420);
  }

  // ---------- مزامنة المجسمات ----------
  syncVisuals(dt) {
    const S = this.state;
    for (const side of ['player', 'enemy']) {
      const sd = S.sides[side];
      sd.slots.forEach((s, i) => this.syncSlot(side, i, s, dt));
      sd.tents.forEach((t, i) => this.syncTent(side, i, t));
      this.syncAir(side, sd.air, dt);
    }
    // الأسلحة بالجو
    const alive = new Set();
    for (const p of shipView(S.projectiles, S)) {
      alive.add(p.id);
      let v = this.projVis.get(p.id);
      if (!v) v = this.addProjectile(p);
      const m = v.mesh;
      m.position.set(p.pos.x, p.pos.y, p.pos.z);
      const dx = p.pos.x - p.prev.x, dy = p.pos.y - p.prev.y, dz = p.pos.z - p.prev.z;
      const len = Math.hypot(dx, dy, dz);
      if (len > 1e-4) { v.dir.set(dx / len, dy / len, dz / len); }
      if (p.state === 'crashing') {
        if (!v.burning) this.burn(v);
        m.lookAt(m.position.x - v.dir.x, m.position.y - v.dir.y, m.position.z - v.dir.z);
        m.rotateZ(p.crash.spin); m.rotateX(Math.sin(p.crash.spin) * 0.6);
        this.effects.trail('BURNING', p.pos, p.prev);
      } else {
        m.lookAt(m.position.x - v.dir.x, m.position.y - v.dir.y, m.position.z - v.dir.z);
        if (p.kind === 'MISSILE') { this.effects.trail('MISSILE', p.pos, p.prev); if (m.userData.glow) m.userData.glow.scale.z = 0.8 + Math.random() * 0.5; }
        else if (p.kind === 'JET') this.syncJet(m, v, p, dt);
        else if (p.kind === 'DRONE') { this.effects.trail('DRONE', p.pos, p.prev); if (m.userData.prop) m.userData.prop.rotation.z += dt * 50; m.rotateZ(Math.sin(this.t * 3 + p.id) * 0.15); }
      }
    }
    for (const [id, v] of this.projVis) if (!alive.has(id)) { this.scene.remove(v.mesh); this.projVis.delete(id); }

    const aliveI = new Set();
    for (const itc of shipView(S.interceptors, S)) {
      aliveI.add(itc.id);
      let v = this.itcVis.get(itc.id);
      if (!v) { const mesh = makeInterceptor(); this.scene.add(mesh); v = { mesh, dir: new THREE.Vector3(0, 1, 0) }; this.itcVis.set(itc.id, v); }
      v.mesh.position.set(itc.pos.x, itc.pos.y, itc.pos.z);
      const dx = itc.pos.x - itc.prev.x, dy = itc.pos.y - itc.prev.y, dz = itc.pos.z - itc.prev.z;
      const len = Math.hypot(dx, dy, dz);
      if (len > 1e-4) v.dir.set(dx / len, dy / len, dz / len);
      v.mesh.lookAt(v.mesh.position.x - v.dir.x, v.mesh.position.y - v.dir.y, v.mesh.position.z - v.dir.z);
      this.effects.trail('ITC', itc.pos, itc.prev);
    }
    for (const [id, v] of this.itcVis) if (!aliveI.has(id)) { this.scene.remove(v.mesh); this.itcVis.delete(id); }

    // علامة تحذير تحت أهدافنا لما الرادار مستوى 3
    const info = S.radarInfo('player');
    const warnAlive = new Set();
    if (info >= 2) for (const p of S.threatsFor('player')) {
      warnAlive.add(p.id);
      let w = this.warnVis.get(p.id);
      if (!w) { w = makeMarker(0xff3b2e); this.scene.add(w); this.warnVis.set(p.id, w); }
      w.position.set(p.to.x, 1.2, p.to.z);
      const k = 1 + Math.sin(this.t * 8) * 0.12; w.scale.set(k, k, k);
    }
    for (const [id, w] of this.warnVis) if (!warnAlive.has(id)) { this.scene.remove(w); this.warnVis.delete(id); }
  }

  addProjectile(p) {
    const mesh = p.kind === 'MISSILE' ? makeMissile(TEAM[p.owner]) : p.kind === 'JET' ? makeJet(TEAM[p.owner]) : p.kind === 'BOMB' ? makeBomb() : makeDroneMesh(TEAM[p.owner], 1.4);
    mesh.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    this.scene.add(mesh);
    const v = { mesh, kind: p.kind, owner: p.owner, dir: new THREE.Vector3(0, 0, -1), burning: false };
    this.projVis.set(p.id, v);
    return v;
  }

  burn(v) {
    v.burning = true;
    v.mesh.traverse((o) => { if (o.isMesh && !o.material.isMeshBasicMaterial && o.material !== MATERIALS.charred ) o.material = MATERIALS.charred; });
    if (v.mesh.userData.glow) v.mesh.userData.glow.visible = false;
  }

  // الطائرة بالجو: تميل مع اللفة، والعجلات تنزل عند الإقلاع والهبوط بس
  syncJet(m, v, p, dt) {
    const s = p.t * p.dur, u = m.userData, low = p.pos.y < 9;
    const yaw = Math.atan2(v.dir.x, v.dir.z);
    let turn = v.yaw === undefined || dt <= 0 ? 0 : Math.atan2(Math.sin(yaw - v.yaw), Math.cos(yaw - v.yaw)) / dt;
    v.yaw = yaw;
    if (Math.abs(turn) > 4) turn = 0;
    v.bank = (v.bank || 0) + (Math.max(-1.15, Math.min(1.15, turn * 0.9)) - (v.bank || 0)) * Math.min(1, dt * 4);
    m.rotateZ(p.pos.y > 3 ? v.bank : 0);
    m.position.y += low && p.pos.y < 2 ? 0.32 : 0;
    if (GEN[p.owner].JET === 5) flyB2(m, (q) => this.state.projPosAt(p, Math.max(0, Math.min(1, q / p.dur))), s, p.dur, DIR[p.owner], p.path, dt);
    u.gear.visible = low; u.bomb.visible = !p.struck;
    const back = s > p.dur - 5;
    u.glow.visible = !back; u.glow.scale.z = (s < 4 ? 1.25 : 0.6) + Math.random() * 0.3;
    if (p.pos.y > 4) this.effects.trail(p.hp < R.AIR.JET_HP ? 'BURNING' : 'JET', p.pos, p.prev);
  }

  syncAir(side, a, dt) {
    const vis = this.airVis[side], ekey = `${side}-air`, pos = airPos(side);
    const key = `${a.status}:${a.uid}:${GEN[side].JET}${GEN[side].AIR}${GEN.sea}`;
    if (vis.key !== key) {
      vis.key = key;
      vis.site?.dispose(); vis.site = null; vis.root.clear(); vis.model = null;
      this.effects.setEmitter(ekey, null); this.effects.setEmitter(ekey + '2', null);
      if (a.status !== 'none') { vis.model = makeAirfield(TEAM[side]); vis.root.add(vis.model.group); growJet(vis.model.parts.jet, GEN[side].JET, 0, DIR[side]); }
      if (a.status === 'building') { vis.site = airfieldSite(vis.model, side, side === 'player' ? 1 : -1); vis.parked = false; }
      if (a.status === 'ruins') {
        burnAirfield(vis.model);
        if (!GEN.sea) this.effects.setEmitter(ekey, { x: -48, y: 2, z: pos.z + Math.sign(pos.z) * 13 }, 1);
        if (!GEN.sea) this.effects.setEmitter(ekey + '2', { x: -14, y: 2, z: pos.z + Math.sign(pos.z) * 12 }, 0.6);
        if (a.jet === 'lost' && vis.parked) charJet(vis.model.parts.jet); else vis.model.parts.jet.visible = false;
      }
      if (side === 'player') this.director.airfield = a.status !== 'none';
    }
    if (!vis.model || a.status === 'ruins') return;
    const m = vis.model.parts;
    if (a.status === 'building') {
      vis.site.update(1 - a.buildLeft / R.AIR.BUILD, dt); this.weld(vis, dt); this.airSmoke(ekey, a, pos);
      return;
    }
    this.airSmoke(ekey, a, pos);
    m.lamp.visible = Math.floor(this.t * 1.5) % 2 === 0;
    vis.parked = a.jet === 'ready' || a.jet === 'prep' || a.jet === 'repair';
    m.jet.visible = vis.parked;
    // ترجع ومقدمتها لبرا، فيلفونها للإقلاع الجاي
    if (vis.was === 'flying' && vis.parked) vis.turn = 0;
    vis.was = a.jet;
    vis.turn = Math.min(1, vis.turn + dt / 5);
    const e = vis.turn * vis.turn * (3 - 2 * vis.turn);
    m.jet.rotation.y = Math.PI / 2 - Math.PI * e;
    m.jet.userData.bomb.visible = a.jet === 'ready';
  }

  airSmoke(ekey, a, pos) { if (!GEN.sea && a.hp < R.AIR.HP && !this.effects.emitters.has(ekey)) this.effects.setEmitter(ekey, { x: -48, y: 6, z: pos.z + Math.sign(pos.z) * 13 }, 0.4); }

  // شرر لحام عند القطعة اللي توها ركبت
  weld(vis, dt) {
    vis.weld = (vis.weld ?? 0.5) - dt;
    if (vis.weld > 0 || !vis.site.busy) return;
    vis.weld = vis.weld < -0.45 ? 0.5 + Math.random() * 1.2 : vis.weld;
    this.effects.weld(vis.site.group.localToWorld(this._weld.copy(vis.site.spot)));
  }

  syncSlot(side, i, s, dt) {
    const vis = this.slotVis[side][i];
    const key = `${s.status}:${s.type}:${s.uid}:${GEN[side][s.type]}`;
    const ekey = `${side}-slot-${i}`;
    if (vis.key !== key) {
      vis.key = key;
      vis.root.clear();
      vis.model = null; vis.site?.dispose(); vis.site = null;
      if (s.status === 'active') { vis.model = makePlatform(s.type, TEAM[side]); vis.root.add(vis.model.group); }
      else if (s.status === 'building') { vis.site = platformSite(s.type, makePlatform(s.type, TEAM[side])); vis.root.add(vis.site.group); }
      else if (s.status === 'ruins') vis.root.add(makeRuins(1, s.type, TEAM[side]));
      if (s.status === 'ruins') this.effects.setEmitter(ekey, { ...slotPos(side, i), y: 1 }, 1);
      else this.effects.setEmitter(ekey, null);
    }
    if (s.status === 'active' && s.hp < R.PLATFORM_HP && !this.effects.emitters.has(ekey)) this.effects.setEmitter(ekey, { ...slotPos(side, i), y: 2 }, 0.4);
    if (vis.site) { vis.site.update(1 - s.buildLeft / R.BUILD_SECONDS, dt); this.weld(vis, dt); }
    const m = vis.model;
    if (!m) return;
    const S = this.state;
    const blink = Math.floor(this.t * 2.5) % 2 === 0;
    if (m.kind === 'RADAR') {
      m.parts.head.rotation.y += dt * (m.parts.rate || 1.6);
      m.parts.lamp.visible = Math.floor(this.t * 1.5) % 2 === 0;
    } else if (m.kind === 'AIR_DEFENSE') {
      const threats = S.projectiles.filter((p) => p.owner !== side && p.state === 'flying' && p.detected);
      const sp = slotPos(side, i);
      let target = null, bd = 1e9;
      for (const p of threats) { const d = Math.hypot(p.pos.x - sp.x, p.pos.z - sp.z); if (d < bd) { bd = d; target = p; } }
      let yaw = Math.sin(this.t * 0.4 + i) * 0.6, pitch = 0.55;
      if (target) {
        const dx = target.pos.x - sp.x, dz = target.pos.z - sp.z;
        yaw = Math.atan2(-dx, -dz) - Y_ROT[side];
        pitch = Math.min(1.2, Math.max(0.3, Math.atan2(target.pos.y, Math.hypot(dx, dz)) + 0.3));
      }
      let d = yaw - vis.aim; d = Math.atan2(Math.sin(d), Math.cos(d));
      vis.aim += d * Math.min(1, dt * 4);
      m.parts.turret.rotation.y = vis.aim;
      m.parts.elev.rotation.x += (pitch - m.parts.elev.rotation.x) * Math.min(1, dt * 3);
      m.parts.tubes.forEach((tb, k) => { const on = k < s.ready; if (tb.material !== (on ? tb.userData.on : tb.userData.off)) tb.material = on ? tb.userData.on : tb.userData.off; });
      m.parts.lamp.visible = s.ready > 0 || blink;
    } else {
      const kind = m.kind === 'MISSILE_LAUNCHER' ? 'MISSILE' : 'DRONE';
      const mag = S.sides[side].mags[kind];
      const ready = s.cooldown <= 0 && mag.ammo > 0;
      const want = ready ? (kind === 'MISSILE' ? m.parts.up || 0.95 : 0.28) : 0.08;
      m.parts.pivot.rotation.x += (want - m.parts.pivot.rotation.x) * Math.min(1, dt * 2.5);
      m.parts.doors?.((m.parts.pivot.rotation.x - 0.08) * 6);
      const ammoVis = kind === 'MISSILE' ? m.parts.missile : m.parts.drone;
      ammoVis.visible = ready || (s.cooldown < 1.5 && mag.ammo > 0);
      m.parts.lamp.material.emissive.setHex(ready ? 0x40ff70 : mag.restockLeft > 0 ? 0xffa020 : 0xff4030);
      m.parts.lamp.visible = ready || blink;
      if (m.parts.rack) m.parts.rack.visible = mag.ammo > 1;
    }
  }

  syncTent(side, i, t) {
    const vis = this.tentVis[side][i];
    const key = `${t.destroyed}:${t.damaged}`;
    if (vis.key !== key) {
      vis.key = key;
      const ekey = `${side}-tent-${i}`;
      if (t.destroyed) {
        vis.tent.group.visible = false;
        if (!vis.ruins) { vis.ruins = makeRuins(0.8, null, TEAM[side], this.looks[side === 'player' ? 0 : 1].ruin()); vis.root.add(vis.ruins); }
        this.effects.setEmitter(ekey, { ...tentPos(side, i), y: 1 }, 0.8);
      } else {
        vis.tent.group.visible = true; if (vis.ruins) { vis.root.remove(vis.ruins); vis.ruins = null; } // رجعت (ميدان التجربة)
        this.effects.setEmitter(ekey, t.damaged ? { ...tentPos(side, i), y: 3 } : null, 0.35);
      }
    }
    if (side === 'player' && !vis.star && this.state.sides.player.ready && this.state.sides.player.general === i) {
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.55), new THREE.MeshStandardMaterial({ color: 0xf2c14e, emissive: 0xf2c14e, emissiveIntensity: 0.8 }));
            vis.root.add(star); vis.star = star;
    }
    if (vis.star) { vis.star.rotation.y += 0.03; vis.star.position.y = starHeight(this.looks[0].now.tent) + Math.sin(this.t * 2) * 0.3; vis.star.visible = !t.destroyed; }
  }

  // ---------- الأحداث ----------
  rateLimited(key, sec) {
    const last = this.lastReports[key] || -99;
    if (this.t - last < sec) return true;
    this.lastReports[key] = this.t;
    return false;
  }

  onEvent(e) {
    e = shipEvent(e);
    const S = this.state;
    const H = this.hud;
    switch (e.type) {
      case 'launch': {
        const p = e.proj;
        const dir = { x: p.to.x - p.from.x, z: p.to.z - p.from.z };
        const l = Math.hypot(dir.x, dir.z) || 1;
        this.effects.launchBurst(p.from, p.kind === 'JET' ? { x: 1, z: 0 } : { x: dir.x / l, z: dir.z / l }, p.kind === 'MISSILE' ? 1.7 : 0.8);
        if (p.kind === 'MISSILE' && p.owner === 'player') this.director.shake('launch');
        const d = this.audioDist(p.from) * (p.owner === 'player' ? 0.45 : 0.9);
        this.audio.launch(p.kind, d, p.owner);
        if (p.owner === 'player') {
          if (p.kind === 'JET') H.report(`✈ الطائرة أقلعت باتجاه ${this.targetName('enemy', p.target)}`, 'info');
          this.director.cineEvent('launch', () => { const v = this.projVis.get(p.id); return v ? v.mesh.position : null; }, 2.4);
        }
        break;
      }
      case 'bomb':
        this.audio.jetPass(this.audioDist(e.proj.from), e.proj.owner);
        break;
      case 'jet_hurt': {
        const p = e.proj;
        this.effects.airBurst(p.pos, 0.9); this.audio.airBurst(this.audioDist(p.pos));
        if (p.owner === 'player') H.report(p.struck ? '🔥 أصيبت طائرتنا وهي راجعة' : '🔥 أصيبت طائرتنا وفشلت في إكمال المهمة', 'warn');
        else H.report(`✅ تمت إصابة طائرة العدو${p.struck ? '' : ' ورجعت بدون ما ترمي'} (+${R.BOUNTY.DAMAGE_JET}⚡)`, 'good');
        break;
      }
      case 'jet_back':
        if (e.side === 'player') H.report(e.hurt ? `🔧 رجعت الطائرة مصابة، تتصلح ${R.AIR.REPAIR}ث` : '✈ رجعت الطائرة سليمة', e.hurt ? 'warn' : 'good');
        break;
      case 'jet_ready':
        if (e.side === 'player') { this.audio.buildDone(); H.report('✈ الطائرة جاهزة للطلعة', 'good'); }
        break;
      case 'jet_bought':
        if (e.side === 'player') { this.audio.cash(); H.report(`✈ الطائرة الجديدة توصل بعد ${R.AIR.NEW_JET_WAIT}ث`, 'info'); }
        break;
      case 'air_start':
        if (e.side === 'player') H.report('🏗 بدأ بناء المطار خلف القاعدة', 'info');
        else H.report('⚠ العدو يبني مطار خلف قاعدته', 'warn');
        break;
      case 'air_done':
        if (e.side === 'player') { this.audio.buildDone(); H.report('✅ المطار جاهز', 'good'); }
        break;
      case 'detected':
        if (e.side === 'player') {
          this.audio.radarPing();
          if (!this.rateLimited('detect', 7)) { this.audio.siren(); H.report(e.proj.kind === 'JET' && this.state.radarInfo('player') >= 1 ? '⚠ طائرة حربية طلعت من قاعدة العدو!' : '⚠ تم رصد تهديد قادم!', 'bad'); }
        }
        break;
      case 'intercept_launch': {
        const pos = e.itc.from;
        this.effects.launchBurst(pos, { x: 0, z: 0 }, 0.9);
        this.audio.launchInterceptor(this.audioDist(pos) * (e.itc.owner === 'player' ? 0.5 : 0.9), e.itc.owner);
        break;
      }
      case 'intercept_hit': {
        const p = e.proj;
        this.effects.airBurst(p.pos, 0.9);
        this.audio.airBurst(this.audioDist(p.pos));
        const bounty = p.kind === 'JET' ? R.BOUNTY.SHOOT_JET : p.kind === 'MISSILE' ? R.BOUNTY.INTERCEPT_MISSILE : R.BOUNTY.INTERCEPT_DRONE;
        if (e.itc.owner === 'player') {
          H.report(p.kind === 'JET' ? `✅ تم إسقاط طائرة العدو! (+${bounty}⚡)` : `✅ تم اعتراض ${KIND_NAME[p.kind]} (+${bounty}⚡)${p.kind === 'MISSILE' ? ' · المعنويات +1%' : ''}`, 'good');
          this.director.cineEvent('intercept', () => { const v = this.projVis.get(p.id); return v ? v.mesh.position : null; }, 2.4);
        } else if (p.kind === 'JET') H.report('☠ العدو أسقط طائرتنا، تقدر تشتري بدالها', 'bad');
        else if (!this.rateLimited('eic', 2)) H.report(p.kind === 'DRONE' ? 'فشلت المسيّرة في الوصول إلى الهدف' : 'فشل الصاروخ في الوصول إلى الهدف', 'warn');
        break;
      }
      case 'intercept_miss':
        if (e.itc) { this.effects.airBurst(e.itc.pos, 0.5); this.audio.airBurst(Math.min(1, this.audioDist(e.itc.pos) + 0.2)); }
        reportMiss(e, H, () => this.rateLimited('miss', 3));
        break;
      case 'crash_ground':
        this.effects.explosion(e.proj.pos, e.proj.kind === 'JET' ? 1.2 : 0.55);
        this.audio.explosion(this.audioDist(e.proj.pos), 0.6);
        break;
      case 'impact': this.onImpact(e); break;
      case 'build_start':
        if (e.side === 'player') H.report(`🏗 بدأ بناء ${TYPE_INFO[e.ptype].name} في الخانة ${e.slot + 1}. اضغطها مرة ثانية إذا تبي تسرّع`, 'info');
        break;
      case 'rush':
        if (e.side === 'player') { this.audio.cash(); H.report(`⏩ سرّعت ${e.name}`, 'good'); }
        break;
      case 'build_done':
        if (e.side === 'player') { this.audio.buildDone(); H.report(`✅ ${TYPE_INFO[e.ptype].name} جاهزة في الخانة ${e.slot + 1}`, 'good'); }
        break;
      case 'restock_start':
        if (e.side === 'player') H.report(`🔄 بدأت تعبئة مخزن ${e.kind === 'MISSILE' ? 'الصواريخ' : 'المسيّرات'}`, 'info');
        break;
      case 'restock_done':
        if (e.side === 'player') { this.audio.buildDone(); H.report(`📦 خلصت تعبئة ${e.kind === 'MISSILE' ? 'الصواريخ' : 'المسيّرات'}`, 'good'); }
        break;
      case 'upgrade':
        if (e.side === 'player') { this.audio.cash(); H.report('⬆ تمت الترقية', 'good'); }
        break;
      case 'fortify':
        if (e.side === 'player') { this.audio.cash(); H.report(`🛡 تحصّنت ${TENT_NAMES[e.tent]}`, 'good'); }
        break;
      case 'expand':
        if (e.side === 'player') H.report('🧱 توسّعت القاعدة، صار عندك خانة سابعة', 'good');
        break;
      case 'double_income':
        this.audio.horn();
        H.report('⚡ الدخل صار مضاعف!', 'warn');
        break;
      case 'game_over': this.onGameOver(e); break;
    }
  }

  onImpact(e) {
    const p = e.proj, H = this.hud;
    if (e.side === 'player' && e.result === 'general') return; // هالضربة لها مشهدها من داخل الخيمة
    const pos = p.to;
    const big = p.kind === 'BOMB' ? 1.6 : p.kind === 'MISSILE' ? 1.25 : 0.7;
    this.effects.explosion({ x: pos.x, y: 1, z: pos.z }, big);
    const d = this.audioDist(pos);
    this.audio.explosion(d, big);
    if (e.side === 'player' && e.result !== 'late') this.director.shake(p.kind);
    if (this.post && d < 0.5) this.post.hit = Math.min(1.5, (0.5 - d) * 3 * big);
    if (e.result === 'platform' || e.result === 'general' || e.result === 'air') this.effects.cookOff(pos, e.result === 'general' ? 6 : 4);
    if (e.result === 'late') return;
    if (p.owner === 'player') this.director.cineEvent('impact', () => pos, 2.6);
    reportImpact(e, H, this.audio, this.setupScreen, this.state);
  }

  onGameOver(e) {
    if (this.ended) return;
    this.ended = true;
    this.setMenu(false); $('confirm').classList.add('hidden');
    this.closeSatellite();
    const S = this.state;
    const won = e.winner === 'player', draw = !e.winner, died = !won && e.reason === 'general';
    if (won) { $('hud').classList.add('hidden'); this.lastScene?.(); this.lastScene = victory(this, e.reason === 'general' ? tentPos('enemy', e.tent) : null); }
    const film = won ? 0 : ending(this, e); // مشهد الهزيمة أو التعادل، وكم ثانية ياخذ
    if (!won && !draw) setTimeout(() => this.audio.defeat(), film ? film * 1000 - 400 : 900);
    const me = S.sides.player, foe = S.sides.enemy;
    const reason = e.reason === 'general'
      ? (won ? `ضربت خيمة ${this.setupScreen.foeTitle()} (${TENT_NAMES[e.tent]})` : `${this.setupScreen.foeTitle()} ضرب خيمتك (${TENT_NAMES[e.tent]})`)
      : e.reason === 'wiped' ? (won ? `كل قاعدة ${this.setupScreen.foeTitle()} صارت ركام` : 'قاعدتك كلها صارت ركام')
      : e.reason === 'surrender' ? (won ? 'العدو استسلم' : 'استسلمت')
      : e.reason === 'disconnect' ? (won ? `${this.setupScreen.peerName()} طلع من الجولة` : 'انقطع اتصالك بالجولة')
      : e.reason === 'morale' ? `خلص الوقت ومعنوياتك ${Math.round(me.morale)}% مقابل ${Math.round(foe.morale)}%`
        : `خلص الوقت والمعنويات متساوية (${Math.round(me.morale)}%)`;
    const vs = this.mode === 'bot' && this.bot ? `${this.random ? ` خصمك الروبوت ${this.setupScreen.peerName()}.` : ''} أسلوبه: ${this.bot.says}.` : this.mode !== 'bot' ? ` جولة أونلاين مع ${this.setupScreen.peerName()}.` : '';
    const foeCard = this.setupScreen.foe(), random = this.random;
    const gain = S.tested ? Promise.resolve() : this.account.result(this.mode !== 'bot' ? 'human' : this.difficulty, draw ? 'draw' : won ? 'win' : 'loss', S.time, { plat: me.stats.plat, tent: me.stats.tent, stop: me.stats.intercepts, jet: me.stats.jet });
    const leave = () => {
      this.leaveRoom();
      this.mode = 'bot';
      this.newMatch();
      this.setupScreen.setRoom({ state: 'idle' });
      this.goHome();
    };
    const show = () => {
      if (S !== this.state) return;
      $('hud').classList.add('hidden'); this.lastScene?.fade();
      if (this.training) { this.training.end(won); return; }
      $('result-revive').hidden = !this.lab; showResult({
        title: draw ? 'تعادل' : won ? 'انتصار' : 'هزيمة',
        cls: draw ? 'draw' : won ? 'win' : 'lose',
        reason: `${reason}.${vs}`, vs: foeCard ? [{ name: this.setupScreen.name || 'أنت', flag: this.setupScreen.flag, color: this.setupScreen.color }, { name: this.setupScreen.peerName(), flag: foeCard.flag, color: foeCard.color }] : null,
        words: !won && !draw && e.reason !== 'disconnect' && foeCard?.win ? { text: foeCard.win, name: this.setupScreen.peerName(), flag: foeCard.flag, color: foeCard.color } : null,
        stats: [
          ['ضرباتك اللي وصلت', me.stats.hits], ['اعتراضاتك', me.stats.intercepts], ['أطلقت', me.stats.launched],
          ['ضربات العدو', foe.stats.hits], ['فلوس كسبتها', Math.round(me.stats.earned)], ['مدة الجولة', `${Math.floor(S.time / 60)}:${String(Math.floor(S.time % 60)).padStart(2, '0')}`],
        ],
        friendHere: this.session?.peer, friend: this.setupScreen.peerName(),
        online: this.mode !== 'bot', random,
        onAgain: () => { if (random) this.search(this.randomCfg); else if (this.session?.peer) this.backToRoom(); else if (this.mode === 'bot') { this.newMatch(); this.goHome(); this.home.start('bot'); } else leave(); },
        onLeave: leave,
      });
      this.rematch.show(); this.home.guide.sawFlag(foeCard?.flag);
      gain.then((g) => { if (g && this.ended && showGain(g, S.time)) this.audio.victory(); });
    };
    if (won) this.lastScene.over.then(show); else setTimeout(show, film ? film * 1000 : 1500);
  }
}

window.game = new Game();
if (DUO) import('./team.js').then((m) => m.install(window.game)); // 2 ضد 2
