/**
 * 《界守百鬼录》和风音效引擎（支持外部真实音源优先导入 + Web Audio 兜底）
 * - 优先自动探测并缓存 ./assets/sfx/ 目录下的同名 .mp3 / .wav / .ogg 真实音频（fetch + decodeAudioData，零重复 404）
 * - 外部文件缺失或加载失败时，默认仅对 UI/系统反馈类音效保留 Web Audio 合成兜底，其余静默跳过（可随时调 SYNTH_FALLBACK_MODE）
 * - 单例 AudioContext，首次交互自动解锁（resume），实时同步 BgmManager / localStorage 全局静音状态
 * - 全链路 try/catch 保护 + 同类节流防爆音 + 动态压限
 */
(function (global) {
  const AUDIO_SETTINGS_KEY = "game_audio_settings";
  const MUTE_STORAGE_KEY = "laneguard_bgm_muted_v1";
  const DEFAULT_AUDIO_SETTINGS = Object.freeze({
    isMuted: false,
    bgmVolume: 60,
    voiceVolume: 85,
    sfxVolume: 70,
  });

  // 顶部导航栏 6 个主页面的独立 BGM 映射表（null 表示沿用现有原大厅背景乐）
  const DEFAULT_LOBBY_BGM = "__default__";
  const PAGE_BGM_MAP = {
    campaign: "assets/bgm/main_campaign.mp3", // 出征主线
    endless: "assets/bgm/endless_mode.mp3", // 无尽百鬼
    units: "assets/bgm/shikigami_growth.mp3", // 式神养成
    market: "assets/bgm/battle_report.mp3", // 灵市战报
    codex: null, // 百鬼图鉴（继续使用当前现有原背景乐）
    cuisine: "assets/bgm/spirit_shop.mp3", // 灵膳商店
  };
  const BGM_TRACK_CATALOG = [
    { key: "./assets/bgm/main_campaign.mp3", name: "出征主线 · 灵界古道", kind: "lobby" },
    { key: "./assets/bgm/endless_mode.mp3", name: "无尽百鬼 · 骑士王之傲", kind: "lobby" },
    { key: "./assets/bgm/shikigami_growth.mp3", name: "式神养成 · 星茶会", kind: "lobby" },
    { key: "./assets/bgm/battle_report.mp3", name: "灵市战报 · 轻谣集市", kind: "lobby" },
    { key: "./assets/bgm/spirit_shop.mp3", name: "灵膳商店 · 暖灯茶肆", kind: "lobby" },
    { key: "__default__", name: "百鬼图鉴 · 和风原韵", kind: "lobby" },
    { key: "__battle_prep__", name: "战场蓄势 · 疾弦起势", kind: "battle" },
    { key: "__battle_climax__", name: "战场高潮 · 燃魂破阵", kind: "battle" },
  ];
  const PAGE_BGM_TAB_ALIAS = {
    出征主线: "campaign",
    无尽百鬼: "endless",
    式神养成: "units",
    灵市战报: "market",
    百鬼图鉴: "codex",
    灵膳商店: "cuisine",
  };

  function clampVolInt(val, fallback) {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(0, Math.min(100, Math.round(n)));
  }

  /**
   * 全局统一音频状态管理器（Single Source of Truth）
   * - 维护 isMuted / bgmVolume(0-100) / voiceVolume(0-100) / sfxVolume(0-100) 与 PAGE_BGM_MAP
   * - 自动持久化至 localStorage["game_audio_settings"]（并兼容同步旧键 laneguard_bgm_muted_v1）
   * - 任意一处 UI 或逻辑修改后，通过订阅机制实时同步至大厅、战斗 HUD、剧情框与全音频总线
   */
  const AudioManager = {
    STORAGE_KEY: AUDIO_SETTINGS_KEY,
    DEFAULTS: DEFAULT_AUDIO_SETTINGS,
    DEFAULT_LOBBY_BGM,
    PAGE_BGM_MAP,
    BGM_TRACK_CATALOG,
    state: { ...DEFAULT_AUDIO_SETTINGS },
    _listeners: [],
    _initialized: false,

    getPageBgmPath(tabId) {
      const raw = String(tabId || "").trim();
      const canonical = PAGE_BGM_TAB_ALIAS[raw] || raw;
      if (!Object.prototype.hasOwnProperty.call(this.PAGE_BGM_MAP, canonical)) {
        return null;
      }
      const mapped = this.PAGE_BGM_MAP[canonical];
      return typeof mapped === "string" && mapped.trim() ? mapped.trim() : null;
    },

    init() {
      if (this._initialized) return;
      this._initialized = true;
      this._load();
    },

    _load() {
      let loaded = null;
      let hasLegacyBgmField = false;
      try {
        const raw = global.localStorage && global.localStorage.getItem(AUDIO_SETTINGS_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === "object") {
            hasLegacyBgmField = Object.prototype.hasOwnProperty.call(parsed, "preferredBgm");
            loaded = {
              isMuted: !!parsed.isMuted,
              bgmVolume: clampVolInt(parsed.bgmVolume, DEFAULT_AUDIO_SETTINGS.bgmVolume),
              voiceVolume: clampVolInt(parsed.voiceVolume, DEFAULT_AUDIO_SETTINGS.voiceVolume),
              sfxVolume: clampVolInt(parsed.sfxVolume, DEFAULT_AUDIO_SETTINGS.sfxVolume),
            };
          }
        }
      } catch {}

      if (!loaded) {
        let legacyMuted = DEFAULT_AUDIO_SETTINGS.isMuted;
        try {
          legacyMuted = !!(global.localStorage && global.localStorage.getItem(MUTE_STORAGE_KEY) === "1");
        } catch {}
        loaded = {
          ...DEFAULT_AUDIO_SETTINGS,
          isMuted: legacyMuted,
        };
      }
      this.state = loaded;
      // 清除旧版本残留在 localStorage 中的 preferredBgm 字段，仅持久化音量与静音状态
      if (hasLegacyBgmField) {
        this._save();
      }
    },

    _save() {
      try {
        if (global.localStorage) {
          const persisted = {
            isMuted: !!this.state.isMuted,
            bgmVolume: this.state.bgmVolume,
            voiceVolume: this.state.voiceVolume,
            sfxVolume: this.state.sfxVolume,
          };
          global.localStorage.setItem(AUDIO_SETTINGS_KEY, JSON.stringify(persisted));
          global.localStorage.setItem(MUTE_STORAGE_KEY, this.state.isMuted ? "1" : "0");
        }
      } catch {}
    },

    getSettings() {
      return {
        isMuted: this.state.isMuted,
        bgmVolume: this.state.bgmVolume,
        voiceVolume: this.state.voiceVolume,
        sfxVolume: this.state.sfxVolume,
      };
    },

    isMuted() {
      return !!this.state.isMuted;
    },

    getBgmGain() {
      return this.state.isMuted ? 0 : this.state.bgmVolume / 100;
    },

    getVoiceGain() {
      return this.state.isMuted ? 0 : this.state.voiceVolume / 100;
    },

    getSfxGain() {
      return this.state.isMuted ? 0 : this.state.sfxVolume / 100;
    },

    /** 切换/设置静音：严格保留三条滑块原数值，绝不清零 */
    setMuted(muted) {
      const next = !!muted;
      const prevMuted = this.state.isMuted;
      if (prevMuted === next) {
        this._save();
        this._notify("mute", { prevMuted, unmutedNow: false });
        return this.getSettings();
      }
      this.state.isMuted = next;
      this._save();
      this._notify("mute", { prevMuted, unmutedNow: prevMuted && !next });
      return this.getSettings();
    },

    toggleMute() {
      return this.setMuted(!this.state.isMuted);
    },

    /**
     * 设置单轨音量（channel: "bgm" | "voice" | "sfx", value: 0..100）
     * 静音状态下拖动任意滑块至 > 0 时自动反向解除静音（autoUnmute !== false），绝不误归零其他滑块
     */
    setVolume(channel, value, opts) {
      const keyMap = {
        bgm: "bgmVolume",
        bgmVolume: "bgmVolume",
        voice: "voiceVolume",
        voiceVolume: "voiceVolume",
        sfx: "sfxVolume",
        sfxVolume: "sfxVolume",
      };
      const field = keyMap[channel];
      if (!field) return this.getSettings();
      const autoUnmute = !(opts && opts.autoUnmute === false);
      const nextVal = clampVolInt(value, this.state[field]);
      const prevMuted = this.state.isMuted;
      const unmutedNow = autoUnmute && prevMuted && nextVal > 0;

      if (this.state[field] === nextVal && !unmutedNow) {
        return this.getSettings();
      }
      this.state[field] = nextVal;
      if (unmutedNow) {
        this.state.isMuted = false;
      }
      this._save();
      this._notify(field.replace("Volume", ""), { prevMuted, unmutedNow });
      return this.getSettings();
    },

    subscribe(listener) {
      if (typeof listener !== "function") return () => {};
      if (!this._listeners.includes(listener)) {
        this._listeners.push(listener);
      }
      return () => {
        const idx = this._listeners.indexOf(listener);
        if (idx >= 0) this._listeners.splice(idx, 1);
      };
    },

    _notify(reason, meta) {
      const snapshot = this.getSettings();
      this._listeners.slice().forEach((fn) => {
        try {
          fn(snapshot, reason, meta || null);
        } catch {}
      });
    },
  };

  AudioManager.init();
  global.AudioManager = AudioManager;

  const DEFAULT_THROTTLE_MS = 60;
  const KIND_THROTTLE_MS = {
    hit: 85,
    hit_ran: 80,
    unit_hit: 85,
    atk_ran_draw: 130,
    atk_yukine: 120,
    atk_chika: 130,
    atk_hitate: 100,
    enemy_lantern: 130,
    enemy_shield: 160,
    enemy_fox: 140,
    enemy_kamaitachi: 115,
    enemy_shadow_atk: 120,
    enemy_shadow_mini_atk: 105,
    enemy_boss_wave: 180,
    enemy_boss_wave_enraged: 180,
    barrier_hit: 140,
    buff_open: 160,
    buff_pick: 100,
    awaken_3star: 400,
    boss_enrage: 320,
    boss_appear: 450,
    unit_unlock: 300,
    suzushime: 260,
    victory: 240,
    defeat: 240,
  };

  // 兼容旧名称与新语义名称的统一映射
  const KIND_ALIAS = {
    energy: "spirit",
    tierup: "upgrade",
  };

  // 外部真实音源目录与自动探测扩展名顺序（直接往 E:/LaneGuard_Demo/assets/sfx/ 放入同名文件即可生效）
  const EXTERNAL_SFX_BASE = "./assets/sfx/";
  const EXTERNAL_SFX_EXTS = [".mp3", ".wav", ".ogg"];

  // 角色语音目录与映射配置（按 <角色名>_<触发类型>.mp3 放入 E:/LaneGuard_Demo/assets/voice/ 即可自动生效）
  const VOICE_BASE = "./assets/voice/";
  const VOICE_EXTS = [".mp3", ".wav", ".ogg"];
  const VOICE_DEFAULT_VOL = 0.88;
  // 兼容代码内 unitId 与日语罗马音/中文拼音文件名（hitate->hidate, ran->arashi, chika->chihua）
  const VOICE_PREFIX_MAP = {
    sayo: ["sayo", "xiaoye"],
    hitate: ["hidate", "hitate", "feidun"],
    hidate: ["hidate", "hitate", "feidun"],
    ran: ["arashi", "ran", "lan"],
    arashi: ["arashi", "ran", "lan"],
    yukine: ["yukine", "xueyin"],
    chika: ["chihua", "chika"],
    chihua: ["chihua", "chika"],
    oni_king: ["oni_king", "boss_shuten"],
    boss_shuten: ["oni_king", "boss_shuten"],
  };
  const VOICE_CANONICAL_UNIT = {
    xiaoye: "sayo",
    hidate: "hitate",
    feidun: "hitate",
    arashi: "ran",
    lan: "ran",
    xueyin: "yukine",
    chihua: "chika",
    boss_shuten: "oni_king",
  };

  // 外部真实音源映射表：file 可写不带后缀的基础名（自动依次探测 .mp3 / .wav / .ogg）或完整文件名
  const EXTERNAL_SFX_MAP = {
    // UI 与通用反馈
    click: { file: "click", vol: 0.55 },
    deploy: { file: "deploy", vol: 0.65 },
    upgrade: { file: "upgrade", vol: 0.68 },
    spirit: { file: "spirit", vol: 0.55 },
    suzushime: { file: "suzushime", vol: 0.42 },
    victory: { file: "victory", vol: 0.72 },
    defeat: { file: "defeat", vol: 0.72 },
    buff_open: { file: "buff_open", vol: 0.55 },
    buff_pick: { file: "buff_pick", vol: 0.65 },
    awaken_3star: { file: "awaken_3star", vol: 0.82 },
    unit_unlock: { file: "unit_unlock", vol: 0.72 },
    // 式神攻击
    atk_ran_draw: { file: "atk_ran_draw", vol: 0.5, pitchJitter: 0.06 },
    atk_ran: { file: "atk_ran", vol: 0.52 },
    hit_ran: { file: "hit_ran", vol: 0.66, pitchJitter: 0.07 },
    atk_yukine: { file: "atk_yukine", vol: 0.54, pitchJitter: 0.06 },
    atk_chika: { file: "atk_chika", vol: 0.62, pitchJitter: 0.05 },
    atk_hitate: { file: "atk_hitate", vol: 0.62, pitchJitter: 0.06 },
    // 怪物攻击与 Boss
    enemy_lantern: { file: "enemy_lantern", vol: 0.62, pitchJitter: 0.06 },
    enemy_shield: { file: "enemy_shield", vol: 0.64, pitchJitter: 0.04 },
    enemy_fox: { file: "enemy_fox", vol: 0.56, pitchJitter: 0.06 },
    enemy_kamaitachi: { file: "enemy_kamaitachi", vol: 0.58, pitchJitter: 0.07 },
    enemy_shadow_split: { file: "enemy_shadow_split", vol: 0.58 },
    enemy_shadow_atk: { file: "enemy_shadow_atk", vol: 0.56, baseRate: 1.0, pitchJitter: 0.06 },
    enemy_shadow_mini_atk: { file: "enemy_shadow_atk", vol: 0.42, baseRate: 1.24, pitchJitter: 0.08 },
    enemy_boss_wave: { file: "enemy_boss_wave", vol: 0.78, baseRate: 1.0, pitchJitter: 0.04 },
    enemy_boss_wave_enraged: { file: "enemy_boss_wave", vol: 0.86, baseRate: 0.9, pitchJitter: 0.04 },
    boss_enrage: { file: "boss_enrage", vol: 0.84 },
    boss_appear: { file: "boss_appear", vol: 0.94 },
    // 受击与结界
    hit: { file: "hit", vol: 0.42 },
    unit_hit: { file: "unit_hit", vol: 0.48 },
    barrier_hit: { file: "barrier_hit", vol: 0.76 },
  };

  // 外部文件缺失时的内置合成兜底策略："ui"（仅 UI 类保留兜底）| "all"（全部兜底）| "none"（静默跳过）
  const SYNTH_FALLBACK_MODE = "ui";
  const UI_FALLBACK_KINDS = new Set([
    "click",
    "deploy",
    "upgrade",
    "spirit",
    "suzushime",
    "buff_open",
    "buff_pick",
    "victory",
    "defeat",
    "awaken_3star",
    "unit_unlock",
  ]);

  const SfxEngine = {
    EXTERNAL_SFX_BASE,
    EXTERNAL_SFX_MAP,
    VOICE_BASE,
    VOICE_PREFIX_MAP,
    ctx: null,
    masterGain: null,
    sfxGain: null,
    voiceGain: null,
    compressor: null,
    noiseBuffer: null,
    muted: false,
    voiceVolume: VOICE_DEFAULT_VOL,
    sfxVolume: 0.7,
    _unlockBound: false,
    _audioSubBound: false,
    _lastPlayTs: {},
    _lanternDieActiveEnds: [], // 提灯小妖死亡音效同屏并发控制（最多同时播放 3 个）
    _lanternHitActiveEnds: [], // 提灯小妖受击音效同屏并发控制（最多同时播放 3 个）
    _extCache: {}, // { [kind]: { status: "loading"|"ready"|"audio"|"missing", buffer?, url?, vol?, promise? } }
    _voiceCache: {}, // { [cacheKey]: { status: "loading"|"ready"|"audio"|"missing", buffer?, url?, promise? } }
    _activeVoices: {}, // { [canonicalUnitId]: { stop: Function, audio?: HTMLAudioElement, baseVol?: number } }
    _activeVoicePriority: 0, // 当前播放语音的优先级（高优先级 Boss 台词不被普通部署语音打断）
    _pendingVoiceToken: 0, // 异步加载中的语音序号，防止加载瞬间被低优先级语音抢占
    _voiceGlobalSeq: 0, // 全局语音序号：播放任何新语音时自动打断上一句并丢弃过期异步回调，防重叠吵杂

    init() {
      try {
        this._applyAudioSettings(AudioManager.getSettings());
        if (!this._audioSubBound) {
          this._audioSubBound = true;
          AudioManager.subscribe((settings, reason, meta) => {
            this._applyAudioSettings(settings, reason, meta);
          });
        }
        this._bindAutoUnlock();
      } catch {}
    },

    unlockAudio() {
      try {
        const ctx = this._ensureContext();
        if (ctx && ctx.state === "suspended" && typeof ctx.resume === "function") {
          ctx.resume().catch(() => {});
        }
        this._applyAudioSettings(AudioManager.getSettings());
      } catch {}
    },

    _calcSfxBusGain(sfxVolumePct) {
      const ratio = Math.max(0, Math.min(1, Number(sfxVolumePct) / 100));
      return ratio <= 0 ? 0 : Math.min(1.5, ratio * 1.35);
    },

    _calcVoiceBusGain(voiceVolumePct) {
      return Math.max(0, Math.min(1, Number(voiceVolumePct) / 100));
    },

    _applyAudioSettings(settings, reason, meta) {
      try {
        const s = settings || AudioManager.getSettings();
        const wasMuted = this.muted;
        this.muted = !!s.isMuted;
        this.voiceVolume = this._calcVoiceBusGain(s.voiceVolume);
        this.sfxVolume = Math.max(0, Math.min(1, Number(s.sfxVolume) / 100));
        const unmutedNow = !this.muted && (wasMuted || !!(meta && meta.unmutedNow));

        if (!this.muted && this.ctx && this.ctx.state === "suspended" && typeof this.ctx.resume === "function") {
          this.ctx.resume().catch(() => {});
        }

        if (this.ctx) {
          const now = this.ctx.currentTime;
          const instant = unmutedNow || this.ctx.state === "suspended";
          if (this.masterGain) {
            this.masterGain.gain.cancelScheduledValues(now);
            const targetMaster = this.muted ? 0 : 0.95;
            if (instant) {
              this.masterGain.gain.setValueAtTime(targetMaster, now);
            } else {
              this.masterGain.gain.setTargetAtTime(targetMaster, now, 0.02);
            }
          }
          if (this.sfxGain) {
            this.sfxGain.gain.cancelScheduledValues(now);
            const targetSfx = this._calcSfxBusGain(s.sfxVolume);
            if (instant) {
              this.sfxGain.gain.setValueAtTime(targetSfx, now);
            } else {
              this.sfxGain.gain.setTargetAtTime(targetSfx, now, 0.02);
            }
          }
          if (this.voiceGain) {
            this.voiceGain.gain.cancelScheduledValues(now);
            const targetVoice = this._calcVoiceBusGain(s.voiceVolume);
            if (instant) {
              this.voiceGain.gain.setValueAtTime(targetVoice, now);
            } else {
              this.voiceGain.gain.setTargetAtTime(targetVoice, now, 0.02);
            }
          }
        }

        // 实时同步正在播放的 HTML5 Audio 降级语音音量与静音状态
        const voiceScale = this.muted ? 0 : this._calcVoiceBusGain(s.voiceVolume);
        Object.keys(this._activeVoices).forEach((uid) => {
          const h = this._activeVoices[uid];
          if (h && h.audio) {
            try {
              h.audio.muted = this.muted;
              h.audio.volume = Math.max(0, Math.min(1, (h.baseVol || 1) * voiceScale));
            } catch {}
          }
        });
      } catch {}
    },

    clearExternalCache() {
      this._extCache = {};
      this._voiceCache = {};
    },

    setVoiceVolume(vol) {
      const n = Number(vol);
      if (Number.isFinite(n)) {
        const pct = n <= 1.5 ? Math.round(Math.max(0, Math.min(1, n)) * 100) : Math.round(Math.max(0, Math.min(100, n)));
        AudioManager.setVolume("voice", pct, { autoUnmute: false });
      }
    },

    setSfxVolume(vol) {
      const n = Number(vol);
      if (Number.isFinite(n)) {
        const pct = n <= 1.5 ? Math.round(Math.max(0, Math.min(1, n)) * 100) : Math.round(Math.max(0, Math.min(100, n)));
        AudioManager.setVolume("sfx", pct, { autoUnmute: false });
      }
    },

    _normalizeVoiceUnit(unitId) {
      const key = String(unitId || "").trim().toLowerCase();
      return VOICE_CANONICAL_UNIT[key] || key;
    },

    _getVoiceUrls(unitId, triggerType) {
      const rawKey = String(unitId || "").trim().toLowerCase();
      const canonical = this._normalizeVoiceUnit(rawKey);
      const trigger = String(triggerType || "").trim().toLowerCase();
      const prefixes = VOICE_PREFIX_MAP[rawKey] || VOICE_PREFIX_MAP[canonical] || [canonical];
      const urls = [];
      for (const prefix of prefixes) {
        for (const ext of VOICE_EXTS) {
          urls.push(`${VOICE_BASE}${prefix}_${trigger}${ext}`);
        }
      }
      return urls;
    },

    isVoicePlaying(unitId) {
      if (unitId) {
        const canonical = this._normalizeVoiceUnit(unitId);
        return !!this._activeVoices[canonical];
      }
      return (
        Object.keys(this._activeVoices).length > 0 ||
        (this._pendingVoiceToken > 0 && this._pendingVoiceToken === this._voiceGlobalSeq)
      );
    },

    stopVoice(unitId) {
      try {
        const canonical = this._normalizeVoiceUnit(unitId);
        const cur = this._activeVoices[canonical];
        if (cur && typeof cur.stop === "function") {
          cur.stop();
        }
        delete this._activeVoices[canonical];
        if (!Object.keys(this._activeVoices).length) {
          this._activeVoicePriority = 0;
        }
      } catch {}
    },

    _clearActiveVoices() {
      try {
        Object.keys(this._activeVoices).forEach((uid) => this.stopVoice(uid));
        this._pendingVoiceToken = 0;
        this._activeVoicePriority = 0;
      } catch {}
    },

    stopAllVoices() {
      try {
        this._voiceGlobalSeq += 1;
        this._clearActiveVoices();
      } catch {}
    },

    async _loadVoiceUrlAsset(url, cacheKey, ctx) {
      const safeUrl = encodeURI(url);
      if (typeof global.fetch === "function") {
        try {
          const res = await global.fetch(safeUrl, { cache: "no-cache" });
          if (res && res.ok) {
            const ctype = (res.headers && res.headers.get && res.headers.get("content-type")) || "";
            if (!/text\/html/i.test(ctype)) {
              const arrBuf = await res.arrayBuffer();
              if (arrBuf && arrBuf.byteLength >= 64) {
                const activeCtx = ctx || this._ensureContext();
                if (activeCtx && typeof activeCtx.decodeAudioData === "function") {
                  const decoded = await activeCtx.decodeAudioData(arrBuf.slice(0));
                  if (decoded) {
                    const entry = { status: "ready", buffer: decoded, url: safeUrl };
                    this._voiceCache[cacheKey] = entry;
                    return entry;
                  }
                }
                const audioEntry = { status: "audio", url: safeUrl };
                this._voiceCache[cacheKey] = audioEntry;
                return audioEntry;
              }
            }
          }
        } catch {}
      }
      const missing = { status: "missing" };
      this._voiceCache[cacheKey] = missing;
      return missing;
    },

    preloadVoiceUrl(url) {
      try {
        if (!url || typeof url !== "string") return;
        const cleanUrl = url.trim();
        if (!cleanUrl) return;
        const cacheKey = `url:${cleanUrl}`;
        if (this._voiceCache[cacheKey]) return;
        const ctx = this._ensureContext();
        const pending = { status: "loading", promise: null };
        this._voiceCache[cacheKey] = pending;
        pending.promise = this._loadVoiceUrlAsset(cleanUrl, cacheKey, ctx);
      } catch {}
    },

    /**
     * 按静态音频路径播放剧情单句语音（非阻塞、自动缓存、与全局静音同步；切句/跳过时调用 stopAllVoices 立即终止）
     * @param {string} url 静态音频路径（例如 "assets/voice/story/ch2_pre_01.mp3"）
     * @param {number|{volume?: number, priority?: number, force?: boolean, onStart?: Function, onEnd?: Function}} [volumeOrOpts]
     */
    playVoiceUrl(url, volumeOrOpts) {
      const opts =
        typeof volumeOrOpts === "number"
          ? { volume: volumeOrOpts }
          : volumeOrOpts && typeof volumeOrOpts === "object"
          ? volumeOrOpts
          : {};
      const notifyEnd = () => {
        if (typeof opts.onEnd === "function") {
          try {
            opts.onEnd();
          } catch {}
        }
      };

      try {
        const cleanUrl = String(url || "").trim();
        if (!cleanUrl || this.isMuted()) {
          notifyEnd();
          return;
        }
        const canonicalId = "story";
        const priority = typeof opts.priority === "number" ? opts.priority : 3;
        const cacheKey = `url:${cleanUrl}`;

        // 立刻打断上一句语音并废除所有在途异步回调，防连点翻页重叠
        this.stopAllVoices();
        const token = ++this._voiceGlobalSeq;
        this._activeVoicePriority = priority;

        const clearPendingIfCurrent = () => {
          if (this._pendingVoiceToken === token) {
            this._pendingVoiceToken = 0;
          }
          if (!Object.keys(this._activeVoices).length) {
            this._activeVoicePriority = 0;
          }
        };

        const cached = this._voiceCache[cacheKey];
        if (cached && (cached.status === "ready" || cached.status === "audio")) {
          this._startVoiceEntry(canonicalId, token, cached, opts);
          return;
        }
        if (cached && cached.status === "missing") {
          clearPendingIfCurrent();
          notifyEnd();
          return;
        }
        if (cached && cached.status === "loading" && cached.promise) {
          this._pendingVoiceToken = token;
          cached.promise.then((entry) => {
            if (this._pendingVoiceToken === token) this._pendingVoiceToken = 0;
            if (entry && (entry.status === "ready" || entry.status === "audio")) {
              this._startVoiceEntry(canonicalId, token, entry, opts);
            } else {
              clearPendingIfCurrent();
              notifyEnd();
            }
          });
          return;
        }

        const ctx = this._ensureContext();
        const pending = { status: "loading", promise: null };
        this._voiceCache[cacheKey] = pending;
        this._pendingVoiceToken = token;
        pending.promise = this._loadVoiceUrlAsset(cleanUrl, cacheKey, ctx).then((entry) => {
          if (this._pendingVoiceToken === token) this._pendingVoiceToken = 0;
          if (entry && (entry.status === "ready" || entry.status === "audio")) {
            this._startVoiceEntry(canonicalId, token, entry, opts);
          } else {
            clearPendingIfCurrent();
            notifyEnd();
          }
          return entry;
        });
      } catch {
        notifyEnd();
      }
    },

    async _loadVoiceAsset(unitId, triggerType, cacheKey, ctx) {
      const urls = this._getVoiceUrls(unitId, triggerType);
      if (typeof global.fetch === "function") {
        for (const url of urls) {
          try {
            const res = await global.fetch(url, { cache: "no-cache" });
            if (!res || !res.ok) continue;
            const ctype = (res.headers && res.headers.get && res.headers.get("content-type")) || "";
            if (/text\/html/i.test(ctype)) continue;
            const arrBuf = await res.arrayBuffer();
            if (!arrBuf || arrBuf.byteLength < 64) continue;
            const activeCtx = ctx || this._ensureContext();
            if (activeCtx && typeof activeCtx.decodeAudioData === "function") {
              const decoded = await activeCtx.decodeAudioData(arrBuf.slice(0));
              if (decoded) {
                const entry = { status: "ready", buffer: decoded, url };
                this._voiceCache[cacheKey] = entry;
                return entry;
              }
            }
            const audioEntry = { status: "audio", url };
            this._voiceCache[cacheKey] = audioEntry;
            return audioEntry;
          } catch {}
        }
      }
      const missing = { status: "missing" };
      this._voiceCache[cacheKey] = missing;
      return missing;
    },

    _startVoiceEntry(canonicalId, token, entry, opts) {
      const onStart = opts && typeof opts.onStart === "function" ? opts.onStart : null;
      const onEnd = opts && typeof opts.onEnd === "function" ? opts.onEnd : null;
      const volOverride = opts && typeof opts.volume === "number" ? opts.volume : undefined;
      const priority = opts && typeof opts.priority === "number" ? opts.priority : 1;
      let ended = false;
      const fireEnd = () => {
        if (ended) return;
        ended = true;
        if (!Object.keys(this._activeVoices).length) {
          this._activeVoicePriority = 0;
        }
        if (onEnd) {
          try {
            onEnd();
          } catch {}
        }
      };

      try {
        if (this.isMuted() || AudioManager.state.voiceVolume <= 0 || this._voiceGlobalSeq !== token) {
          fireEnd();
          return;
        }
        const clipVol =
          typeof volOverride === "number" && Number.isFinite(volOverride)
            ? Math.max(0, Math.min(1.5, volOverride))
            : 1.0;
        if (clipVol <= 0) {
          fireEnd();
          return;
        }

        // 播放新语音前自动打断上一句语音，杜绝多句语音重叠吵杂（不递增 token，保留当前有效序号）
        this._clearActiveVoices();
        this._activeVoicePriority = priority;

        const playViaHtmlAudio = () => {
          if (!entry.url || typeof global.Audio !== "function") {
            fireEnd();
            return;
          }
          const a = new global.Audio(entry.url);
          a.muted = this.isMuted();
          a.volume = Math.max(0, Math.min(1, clipVol * AudioManager.getVoiceGain()));
          const handle = {
            audio: a,
            baseVol: clipVol,
            stop: () => {
              try {
                a.onended = null;
                a.pause();
                a.currentTime = 0;
              } catch {}
              fireEnd();
            },
          };
          this._activeVoices[canonicalId] = handle;
          a.onended = () => {
            if (this._activeVoices[canonicalId] === handle) {
              delete this._activeVoices[canonicalId];
            }
            fireEnd();
          };
          const p = a.play();
          if (onStart) {
            try {
              onStart();
            } catch {}
          }
          if (p && typeof p.catch === "function") {
            p.catch(() => {
              if (this._activeVoices[canonicalId] === handle) {
                delete this._activeVoices[canonicalId];
              }
              fireEnd();
            });
          }
        };

        if (entry.status === "ready" && entry.buffer) {
          const ctx = this._ensureContext();
          const voiceDest = this.voiceGain || this.masterGain;
          if (!ctx || !voiceDest) {
            playViaHtmlAudio();
            return;
          }
          if (ctx.state === "suspended") {
            if (typeof ctx.resume === "function") {
              ctx.resume().catch(() => {});
            }
            playViaHtmlAudio();
            return;
          }
          const src = ctx.createBufferSource();
          src.buffer = entry.buffer;
          const gain = ctx.createGain();
          gain.gain.setValueAtTime(clipVol, ctx.currentTime);
          src.connect(gain);
          gain.connect(voiceDest);
          const handle = {
            stop: () => {
              try {
                src.onended = null;
                src.stop();
              } catch {}
              try {
                src.disconnect();
                gain.disconnect();
              } catch {}
              fireEnd();
            },
          };
          this._activeVoices[canonicalId] = handle;
          src.onended = () => {
            if (this._activeVoices[canonicalId] === handle) {
              delete this._activeVoices[canonicalId];
            }
            fireEnd();
          };
          src.start(ctx.currentTime + 0.002);
          if (onStart) {
            try {
              onStart();
            } catch {}
          }
        } else if (entry.status === "audio" && entry.url && typeof global.Audio === "function") {
          playViaHtmlAudio();
        } else {
          fireEnd();
        }
      } catch {
        fireEnd();
      }
    },

    /**
     * 播放式神/Boss 角色语音（优先读取 assets/voice/{unitId}_{trigger}.mp3，新语音自动打断上一句防重叠，缺失时静默跳过）
     * @param {string} unitId 角色 ID（sayo / hitate|hidate / ran|arashi / yukine / chika|chihua / oni_king|boss_shuten）
     * @param {string} triggerType 触发类型（deploy / awaken / feed_fav / bond_1~3 / opening / enrage / skill / hit / defeat 等）
     * @param {number|{volume?: number, priority?: number, force?: boolean, skipIfBusy?: boolean, onStart?: Function, onEnd?: Function}} [volumeOrOpts] 可选音量或状态回调
     */
    playVoice(unitId, triggerType, volumeOrOpts) {
      const opts =
        typeof volumeOrOpts === "number"
          ? { volume: volumeOrOpts }
          : volumeOrOpts && typeof volumeOrOpts === "object"
          ? volumeOrOpts
          : {};
      const notifyEnd = () => {
        if (typeof opts.onEnd === "function") {
          try {
            opts.onEnd();
          } catch {}
        }
      };

      try {
        if (!unitId || !triggerType || this.isMuted()) {
          notifyEnd();
          return;
        }
        const canonicalId = this._normalizeVoiceUnit(unitId);
        const trigger = String(triggerType).trim().toLowerCase();
        if (!canonicalId || !trigger) {
          notifyEnd();
          return;
        }

        const priority = typeof opts.priority === "number" ? opts.priority : 1;
        const force = !!opts.force;
        const skipIfBusy = !!opts.skipIfBusy;
        if (skipIfBusy && this.isVoicePlaying()) {
          notifyEnd();
          return;
        }
        if (!force && this.isVoicePlaying() && priority < this._activeVoicePriority) {
          notifyEnd();
          return;
        }

        const cacheKey = `${canonicalId}:${trigger}`;
        const token = ++this._voiceGlobalSeq;

        // 立即打断当前正在播放的上一句语音（保留本次 token）
        this._clearActiveVoices();
        this._activeVoicePriority = priority;

        const clearPendingIfCurrent = () => {
          if (this._pendingVoiceToken === token) {
            this._pendingVoiceToken = 0;
          }
          if (!Object.keys(this._activeVoices).length) {
            this._activeVoicePriority = 0;
          }
        };

        const cached = this._voiceCache[cacheKey];
        if (cached && (cached.status === "ready" || cached.status === "audio")) {
          this._startVoiceEntry(canonicalId, token, cached, opts);
          return;
        }
        if (cached && cached.status === "missing") {
          clearPendingIfCurrent();
          notifyEnd();
          return;
        }
        if (cached && cached.status === "loading" && cached.promise) {
          this._pendingVoiceToken = token;
          cached.promise.then((entry) => {
            if (this._pendingVoiceToken === token) this._pendingVoiceToken = 0;
            if (entry && (entry.status === "ready" || entry.status === "audio")) {
              this._startVoiceEntry(canonicalId, token, entry, opts);
            } else {
              clearPendingIfCurrent();
              notifyEnd();
            }
          });
          return;
        }

        const ctx = this._ensureContext();
        const pending = { status: "loading", promise: null };
        this._voiceCache[cacheKey] = pending;
        this._pendingVoiceToken = token;
        pending.promise = this._loadVoiceAsset(unitId, trigger, cacheKey, ctx).then((entry) => {
          if (this._pendingVoiceToken === token) this._pendingVoiceToken = 0;
          if (entry && (entry.status === "ready" || entry.status === "audio")) {
            this._startVoiceEntry(canonicalId, token, entry, opts);
          } else {
            clearPendingIfCurrent();
            notifyEnd();
          }
          return entry;
        });
      } catch {
        notifyEnd();
      }
    },

    _getExternalSpec(kind) {
      const entry = this.EXTERNAL_SFX_MAP[kind];
      const rawFile = typeof entry === "string" ? entry : entry && entry.file ? entry.file : kind;
      const vol = entry && typeof entry.vol === "number" ? entry.vol : 0.65;
      const baseRate = entry && typeof entry.baseRate === "number" && entry.baseRate > 0 ? entry.baseRate : 1.0;
      const pitchJitter = entry && typeof entry.pitchJitter === "number" ? entry.pitchJitter : 0;
      const hasExt = /\.(mp3|wav|ogg|m4a)$/i.test(rawFile);
      const urls = hasExt
        ? [rawFile.startsWith("http") || rawFile.startsWith("./") || rawFile.startsWith("/") ? rawFile : `${EXTERNAL_SFX_BASE}${rawFile}`]
        : EXTERNAL_SFX_EXTS.map((ext) => `${EXTERNAL_SFX_BASE}${rawFile}${ext}`);
      return { urls, vol, baseRate, pitchJitter };
    },

    _shouldFallbackToSynth(kind) {
      if (SYNTH_FALLBACK_MODE === "all") return true;
      if (SYNTH_FALLBACK_MODE === "ui") return UI_FALLBACK_KINDS.has(kind);
      return false;
    },

    _playSynth(kind, ctx) {
      try {
        if (!this._shouldFallbackToSynth(kind)) return;
        if (this.isMuted() || AudioManager.state.sfxVolume <= 0) return;
        const activeCtx = ctx || this._ensureContext();
        const dest = this.sfxGain || this.masterGain;
        if (!activeCtx || !dest || activeCtx.state === "suspended") return;
        const handler = this._handlers[kind];
        if (handler) {
          handler.call(this, activeCtx, dest, activeCtx.currentTime + 0.002);
        }
      } catch {}
    },

    _playDecodedBuffer(ctx, buffer, vol, pitchJitter, baseRate) {
      try {
        const dest = this.sfxGain || this.masterGain;
        if (!ctx || !buffer || !dest || this.isMuted() || AudioManager.state.sfxVolume <= 0 || ctx.state === "suspended") return false;
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        const rateBase = typeof baseRate === "number" && baseRate > 0 ? baseRate : 1.0;
        const jitterFactor = pitchJitter > 0 ? 1 + (Math.random() * 2 - 1) * pitchJitter : 1.0;
        if (src.playbackRate && (rateBase !== 1.0 || jitterFactor !== 1.0)) {
          src.playbackRate.value = Math.max(0.5, Math.min(2.0, rateBase * jitterFactor));
        }
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(Math.max(0.05, Math.min(1.5, vol || 0.65)), ctx.currentTime);
        src.connect(gain);
        gain.connect(dest);
        src.start(ctx.currentTime + 0.002);
        return true;
      } catch {
        return false;
      }
    },

    _playHtmlAudio(url, vol) {
      try {
        const sfxScale = AudioManager.getSfxGain();
        if (!url || this.isMuted() || sfxScale <= 0 || typeof global.Audio !== "function") return false;
        const a = new global.Audio(url);
        a.volume = Math.max(0, Math.min(1.0, (vol || 0.65) * sfxScale));
        const p = a.play();
        if (p && typeof p.catch === "function") p.catch(() => {});
        return true;
      } catch {
        return false;
      }
    },

    // 按 EXTERNAL_SFX_MAP 依次探测 assets/sfx/<name>.{mp3,wav,ogg}，fetch + decodeAudioData 缓存
    async _loadExternalAudio(kind, ctx) {
      const { urls, vol, baseRate, pitchJitter } = this._getExternalSpec(kind);
      if (typeof global.fetch === "function") {
        for (const url of urls) {
          try {
            const res = await global.fetch(url, { cache: "no-cache" });
            if (!res || !res.ok) continue;
            const ctype = (res.headers && res.headers.get && res.headers.get("content-type")) || "";
            if (/text\/html/i.test(ctype)) continue;
            const arrBuf = await res.arrayBuffer();
            if (!arrBuf || arrBuf.byteLength < 64) continue;
            const activeCtx = ctx || this._ensureContext();
            if (activeCtx && typeof activeCtx.decodeAudioData === "function") {
              const decoded = await activeCtx.decodeAudioData(arrBuf.slice(0));
              if (decoded) {
                const entry = { status: "ready", buffer: decoded, url, vol, baseRate, pitchJitter };
                this._extCache[kind] = entry;
                return entry;
              }
            }
            const audioEntry = { status: "audio", url, vol, baseRate, pitchJitter };
            this._extCache[kind] = audioEntry;
            return audioEntry;
          } catch {}
        }
      }
      const missing = { status: "missing" };
      this._extCache[kind] = missing;
      return missing;
    },

    _readStoredMute() {
      try {
        if (global.BgmManager && !global.BgmManager._usesAudioManager && typeof global.BgmManager.muted === "boolean") {
          return global.BgmManager.muted;
        }
        return AudioManager.isMuted();
      } catch {
        return false;
      }
    },

    isMuted() {
      return this._readStoredMute();
    },

    setMuted(muted) {
      try {
        AudioManager.setMuted(!!muted);
        if (!muted) {
          this.unlockAudio();
        }
      } catch {}
    },

    _bindAutoUnlock() {
      if (this._unlockBound) return;
      this._unlockBound = true;
      const unlock = (e) => {
        try {
          if (e && e.target && e.target.closest && (e.target.closest(".bgm-mute-btn") || e.target.closest(".audio-control-wrap"))) {
            return;
          }
          const ctx = this._ensureContext();
          if (ctx && ctx.state === "running") {
            global.removeEventListener("pointerdown", unlock, true);
            global.removeEventListener("keydown", unlock, true);
            global.removeEventListener("click", unlock, true);
          }
        } catch {}
      };
      global.addEventListener("pointerdown", unlock, true);
      global.addEventListener("keydown", unlock, true);
      global.addEventListener("click", unlock, true);
    },

    _ensureContext() {
      try {
        if (!this.ctx) {
          const AC = global.AudioContext || global.webkitAudioContext;
          if (!AC) return null;
          const ctx = new AC();
          const settings = AudioManager.getSettings();
          const master = ctx.createGain();
          master.gain.value = this.isMuted() ? 0 : 0.95;

          const sfxBus = ctx.createGain();
          sfxBus.gain.value = this._calcSfxBusGain(settings.sfxVolume);
          sfxBus.connect(master);

          const voiceBus = ctx.createGain();
          voiceBus.gain.value = this._calcVoiceBusGain(settings.voiceVolume);
          voiceBus.connect(master);

          // 温和动态压限器：阈值设为 -6dB 仅防混战削波爆音，不再压扁正常打击音效动态
          const comp = ctx.createDynamicsCompressor();
          comp.threshold.value = -6;
          comp.knee.value = 12;
          comp.ratio.value = 4;
          comp.attack.value = 0.004;
          comp.release.value = 0.12;

          master.connect(comp);
          comp.connect(ctx.destination);

          this.ctx = ctx;
          this.masterGain = master;
          this.sfxGain = sfxBus;
          this.voiceGain = voiceBus;
          this.compressor = comp;
          this.noiseBuffer = this._createNoiseBuffer(ctx);
        }
        if (this.ctx.state === "suspended") {
          const p = this.ctx.resume();
          if (p && typeof p.catch === "function") p.catch(() => {});
        }
        if (this.masterGain) {
          const muted = this.isMuted();
          if (muted !== this.muted) {
            this.muted = muted;
            this.masterGain.gain.setValueAtTime(muted ? 0 : 0.95, this.ctx.currentTime);
          }
        }
        return this.ctx;
      } catch {
        return null;
      }
    },

    // 预生成 1 秒白噪音缓存，避免每次播放重复分配缓冲
    _createNoiseBuffer(ctx) {
      const length = Math.max(1, Math.floor(ctx.sampleRate * 1.0));
      const buf = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      return buf;
    },

    /**
     * 播放指定名称的和风音效（优先导入 assets/sfx/ 外部真实音频，缺失时按兜底策略静默跳过或仅兜底 UI 类）
     * @param {string} rawKind
     */
    play(rawKind) {
      try {
        if (!rawKind || this.isMuted()) return;
        const kind = KIND_ALIAS[rawKind] || rawKind;
        if (kind === "lantern_die") {
          this.playLanternDie();
          return;
        }
        if (kind === "lantern_hit") {
          this.playLanternHit();
          return;
        }
        const nowMs = global.performance ? global.performance.now() : Date.now();
        const minGap = KIND_THROTTLE_MS[kind] || DEFAULT_THROTTLE_MS;
        const prevTs = this._lastPlayTs[kind] || 0;
        if (nowMs - prevTs < minGap) return;
        this._lastPlayTs[kind] = nowMs;

        const ctx = this._ensureContext();
        const cached = this._extCache[kind];

        // 1) 外部真实音频已缓存就绪 -> 0 延迟直接播放
        if (cached && cached.status === "ready") {
          this._playDecodedBuffer(ctx, cached.buffer, cached.vol, cached.pitchJitter, cached.baseRate);
          return;
        }
        if (cached && cached.status === "audio") {
          this._playHtmlAudio(cached.url, cached.vol);
          return;
        }
        // 2) 外部文件已探测不存在 -> 仅对 UI 类音效兜底合成，其余静默跳过
        if (cached && cached.status === "missing") {
          this._playSynth(kind, ctx);
          return;
        }
        // 3) 正在首次异步探测中 -> 不重复发起请求
        if (cached && cached.status === "loading") {
          return;
        }

        // 4) 首次触发该音效：异步探测 assets/sfx/<name>.{mp3,wav,ogg}，命中即刻播真实音频，未命中再按策略兜底
        const pending = { status: "loading", promise: null };
        this._extCache[kind] = pending;
        pending.promise = this._loadExternalAudio(kind, ctx).then((entry) => {
          if (this.isMuted()) return;
          if (entry.status === "ready") {
            this._playDecodedBuffer(this._ensureContext(), entry.buffer, entry.vol, entry.pitchJitter, entry.baseRate);
          } else if (entry.status === "audio") {
            this._playHtmlAudio(entry.url, entry.vol);
          } else {
            this._playSynth(kind, this._ensureContext());
          }
        });
      } catch {}
    },

    playSfx(rawKind) {
      this.play(rawKind);
    },

    /**
     * 提灯小妖专属死亡程序化音效（零外部音频依赖，约 0.16s）：
     * 纸灯笼破裂低音噗声（260Hz -> 90Hz, 0.08s）+ 带通 1800Hz 白噪声熄灭散气声（0.14s 淡出）
     * 含 ±8% 随机频率微调、60ms 节流、同屏最多 3 个并发，并严格同步全局静音状态。
     */
    playLanternDie() {
      try {
        if (this.isMuted() || AudioManager.state.sfxVolume <= 0) return;
        const nowMs = global.performance ? global.performance.now() : Date.now();
        const prevTs = this._lastPlayTs.lantern_die || 0;
        if (nowMs - prevTs < 60) return;

        // 清理已结束的并发记录，同屏最多同时播放 3 个防爆音
        const active = (this._lanternDieActiveEnds || []).filter((endTs) => endTs > nowMs);
        this._lanternDieActiveEnds = active;
        if (active.length >= 3) return;

        const ctx = this._ensureContext();
        const dest = this.sfxGain || this.masterGain;
        if (!ctx || !dest || ctx.state === "suspended") return;
        if (!this.noiseBuffer) {
          this.noiseBuffer = this._createNoiseBuffer(ctx);
        }

        this._lastPlayTs.lantern_die = nowMs;
        active.push(nowMs + 165);

        const t = ctx.currentTime + 0.002;
        const pitchVar = 0.92 + Math.random() * 0.16; // ±8% 随机频率微调

        // 1) 低音噗声：正弦波 + 柔化三角波从 260Hz 快速下滑至 90Hz（0.08s，快速衰减）
        this._osc(ctx, dest, {
          type: "sine",
          f0: 260 * pitchVar,
          f1: 90 * pitchVar,
          freqDur: 0.08,
          start: t,
          dur: 0.082,
          atk: 0.0025,
          gain: 0.21,
        });
        this._osc(ctx, dest, {
          type: "triangle",
          f0: 260 * pitchVar,
          f1: 90 * pitchVar,
          freqDur: 0.08,
          start: t,
          dur: 0.072,
          atk: 0.002,
          gain: 0.085,
          filterType: "lowpass",
          filterFreq: 980 * pitchVar,
        });

        // 2) 熄灭散气声：带通滤波（中心约 1800Hz）白噪声，0.14s 内自然淡出，总长约 0.16s
        this._noise(ctx, dest, {
          filterType: "bandpass",
          f0: 1800 * pitchVar,
          f1: 1450 * pitchVar,
          q: 1.6,
          start: t + 0.015,
          dur: 0.14,
          atk: 0.008,
          gain: 0.155,
        });
      } catch {}
    },

    /**
     * 提灯小妖受击程序化音效（零外部音频依赖，约 0.05s）：
     * 极短空心轻叩声（380Hz -> 220Hz），音量约死亡音效的 35%，带节流与并发限制避免密集波次吵闹。
     */
    playLanternHit() {
      try {
        if (this.isMuted() || AudioManager.state.sfxVolume <= 0) return;
        const nowMs = global.performance ? global.performance.now() : Date.now();
        const prevTs = this._lastPlayTs.lantern_hit || 0;
        if (nowMs - prevTs < 75) return;

        const active = (this._lanternHitActiveEnds || []).filter((endTs) => endTs > nowMs);
        this._lanternHitActiveEnds = active;
        if (active.length >= 3) return;

        const ctx = this._ensureContext();
        const dest = this.sfxGain || this.masterGain;
        if (!ctx || !dest || ctx.state === "suspended") return;

        this._lastPlayTs.lantern_hit = nowMs;
        active.push(nowMs + 55);

        const t = ctx.currentTime + 0.002;
        const pitchVar = 0.92 + Math.random() * 0.16; // ±8% 随机频率微调

        // 空心轻叩声：380Hz -> 220Hz（0.05s，音量约死亡音效 35%）
        this._osc(ctx, dest, {
          type: "sine",
          f0: 380 * pitchVar,
          f1: 220 * pitchVar,
          freqDur: 0.048,
          start: t,
          dur: 0.05,
          atk: 0.002,
          gain: 0.068,
        });
        this._osc(ctx, dest, {
          type: "triangle",
          f0: 380 * pitchVar,
          f1: 220 * pitchVar,
          freqDur: 0.045,
          start: t,
          dur: 0.045,
          atk: 0.0015,
          gain: 0.026,
          filterType: "lowpass",
          filterFreq: 1200 * pitchVar,
        });
      } catch {}
    },

    // ===== 基础合成原语（所有增益控制在 0.12~0.25 柔和区间） =====
    _osc(ctx, dest, opts) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = opts.start;
      const dur = Math.max(0.015, opts.dur || 0.1);
      const peak = opts.gain || 0.16;
      const atk = Math.min(opts.atk || 0.005, dur * 0.4);

      osc.type = opts.type || "sine";
      osc.frequency.setValueAtTime(Math.max(20, opts.f0), start);
      if (opts.f1 && opts.f1 !== opts.f0) {
        const rampEnd = start + (opts.freqDur || dur);
        if (opts.linearFreq) {
          osc.frequency.linearRampToValueAtTime(Math.max(20, opts.f1), rampEnd);
        } else {
          osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.f1), rampEnd);
        }
      }

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(peak, start + atk);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

      let outNode = osc;
      if (opts.filterFreq) {
        const flt = ctx.createBiquadFilter();
        flt.type = opts.filterType || "lowpass";
        flt.frequency.setValueAtTime(opts.filterFreq, start);
        if (opts.filterEndFreq) {
          flt.frequency.exponentialRampToValueAtTime(Math.max(40, opts.filterEndFreq), start + dur);
        }
        if (opts.q) flt.Q.value = opts.q;
        osc.connect(flt);
        outNode = flt;
      }

      outNode.connect(gain);
      gain.connect(dest);
      osc.start(start);
      osc.stop(start + dur + 0.02);
      return osc;
    },

    _noise(ctx, dest, opts) {
      if (!this.noiseBuffer) return;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const start = opts.start;
      const dur = Math.max(0.015, opts.dur || 0.08);
      const peak = opts.gain || 0.15;
      const atk = Math.min(opts.atk || 0.004, dur * 0.35);

      const flt = ctx.createBiquadFilter();
      flt.type = opts.filterType || "bandpass";
      flt.frequency.setValueAtTime(Math.max(60, opts.f0 || 1200), start);
      if (opts.fMid && opts.midRatio) {
        flt.frequency.exponentialRampToValueAtTime(Math.max(60, opts.fMid), start + dur * opts.midRatio);
      }
      if (opts.f1) {
        flt.frequency.exponentialRampToValueAtTime(Math.max(60, opts.f1), start + dur);
      }
      flt.Q.value = opts.q || 1.6;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(peak, start + atk);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

      src.connect(flt);
      flt.connect(gain);
      gain.connect(dest);
      const offset = Math.random() * Math.max(0.01, this.noiseBuffer.duration - dur - 0.02);
      src.start(start, offset, dur + 0.02);
    },

    // ===== 全部和风合成音效库 =====
    _handlers: {
      // ---------- 1. UI 与通用音效 ----------
      // 轻快木鱼/折扇短促咔哒声（高频三角波快速衰减）
      click(ctx, dest, t) {
        this._osc(ctx, dest, {
          type: "triangle",
          f0: 1180,
          f1: 620,
          freqDur: 0.032,
          start: t,
          dur: 0.048,
          atk: 0.002,
          gain: 0.15,
          filterType: "lowpass",
          filterFreq: 2800,
        });
        this._osc(ctx, dest, {
          type: "sine",
          f0: 2150,
          f1: 1450,
          start: t,
          dur: 0.02,
          atk: 0.001,
          gain: 0.08,
        });
      },

      // 部署式神：低沉有力的落子声（180Hz -> 60Hz 正弦波下潜）
      deploy(ctx, dest, t) {
        this._osc(ctx, dest, {
          type: "sine",
          f0: 180,
          f1: 60,
          freqDur: 0.14,
          start: t,
          dur: 0.17,
          atk: 0.003,
          gain: 0.24,
        });
        this._osc(ctx, dest, {
          type: "triangle",
          f0: 540,
          f1: 230,
          start: t,
          dur: 0.04,
          atk: 0.002,
          gain: 0.11,
          filterType: "lowpass",
          filterFreq: 1800,
        });
      },

      // 升阶 / 养成升级突破：短促上扬的金色三音琶音
      upgrade(ctx, dest, t) {
        const notes = [587.33, 880.0, 1174.66]; // D5 -> A5 -> D6 和风五声金鸣
        notes.forEach((f, i) => {
          const st = t + i * 0.058;
          this._osc(ctx, dest, {
            type: "triangle",
            f0: f,
            start: st,
            dur: 0.26,
            atk: 0.006,
            gain: 0.17 + i * 0.02,
            filterType: "lowpass",
            filterFreq: 3600,
          });
          this._osc(ctx, dest, {
            type: "sine",
            f0: f * 2,
            start: st,
            dur: 0.16,
            atk: 0.005,
            gain: 0.055,
          });
        });
      },

      // 小夜神乐铃（suzushime）：清脆柔和的巫女串铃两段轻摇（音量克制，略低于攻击音效防吵闹）
      suzushime(ctx, dest, t) {
        const clusters = [
          { offset: 0, gainScale: 1.0 },
          { offset: 0.088, gainScale: 0.86 },
        ];
        const freqs = [2637, 3520, 4186, 5274];
        clusters.forEach((cl) => {
          const st = t + cl.offset;
          freqs.forEach((f, idx) => {
            this._osc(ctx, dest, {
              type: "sine",
              f0: f + idx * 14,
              start: st + idx * 0.008,
              dur: idx === 0 ? 0.34 : 0.24 - idx * 0.025,
              atk: 0.003,
              gain: (idx === 0 ? 0.068 : 0.042 - idx * 0.006) * cl.gainScale,
            });
          });
          // 极轻微高频金属铃珠轻颤光泽
          this._noise(ctx, dest, {
            start: st,
            dur: 0.065,
            atk: 0.004,
            filterType: "bandpass",
            f0: 6200,
            f1: 7400,
            q: 4.5,
            gain: 0.022 * cl.gainScale,
          });
        });
      },

      // 小夜产灵：清脆风铃“叮咚”双泛音（1046Hz + 1318Hz 轻柔淡出）
      spirit(ctx, dest, t) {
        this._osc(ctx, dest, {
          type: "sine",
          f0: 1046,
          start: t,
          dur: 0.28,
          atk: 0.004,
          gain: 0.15,
        });
        this._osc(ctx, dest, {
          type: "sine",
          f0: 2092,
          start: t,
          dur: 0.15,
          atk: 0.003,
          gain: 0.045,
        });
        this._osc(ctx, dest, {
          type: "sine",
          f0: 1318,
          start: t + 0.065,
          dur: 0.34,
          atk: 0.004,
          gain: 0.14,
        });
        this._osc(ctx, dest, {
          type: "sine",
          f0: 2636,
          start: t + 0.065,
          dur: 0.18,
          atk: 0.003,
          gain: 0.04,
        });
      },

      // 战斗胜利（通途稳固）：轻快上扬五声音阶琶音 C5->D5->E5->G5->C6 + 清脆高音和弦余韵（约 1.05s）
      victory(ctx, dest, t) {
        const arp = [523.25, 587.33, 659.25, 783.99, 1046.5];
        arp.forEach((f, i) => {
          const st = t + i * 0.082;
          this._osc(ctx, dest, {
            type: "triangle",
            f0: f,
            start: st,
            dur: i === arp.length - 1 ? 0.68 : 0.28,
            atk: 0.006,
            gain: 0.15 + i * 0.01,
            filterType: "lowpass",
            filterFreq: 3800,
          });
          this._osc(ctx, dest, {
            type: "sine",
            f0: f * 2,
            start: st,
            dur: i === arp.length - 1 ? 0.45 : 0.14,
            atk: 0.005,
            gain: 0.045,
          });
        });
        // 落定清脆高音和弦（C5 + G5 + C6 + E6 微光泛音）
        const chordT = t + 0.34;
        [
          { f: 523.25, g: 0.12, type: "sine", dur: 0.72 },
          { f: 783.99, g: 0.13, type: "triangle", dur: 0.7 },
          { f: 1046.5, g: 0.15, type: "triangle", dur: 0.74 },
          { f: 1318.5, g: 0.1, type: "sine", dur: 0.65 },
          { f: 2093.0, g: 0.04, type: "sine", dur: 0.48 },
        ].forEach((n) => {
          this._osc(ctx, dest, {
            type: n.type,
            f0: n.f,
            start: chordT,
            dur: n.dur,
            atk: 0.012,
            gain: n.g,
            filterType: "lowpass",
            filterFreq: 4200,
          });
        });
      },

      // 战斗失败（结界突破）：缓慢下行低频余音 260->207->155Hz + 沉闷太鼓“咚……”（约 1.15s）
      defeat(ctx, dest, t) {
        // 沉闷低音太鼓：85Hz -> 40Hz 慢衰减
        this._osc(ctx, dest, {
          type: "sine",
          f0: 85,
          f1: 40,
          freqDur: 0.85,
          start: t,
          dur: 1.08,
          atk: 0.01,
          gain: 0.23,
        });
        this._noise(ctx, dest, {
          filterType: "lowpass",
          f0: 250,
          f1: 95,
          q: 1.1,
          start: t,
          dur: 0.14,
          atk: 0.004,
          gain: 0.11,
        });
        // 三声缓慢下行低频余音（低通滤波锯齿波 + 温润三角波衬底）
        const notes = [
          { f0: 260, f1: 254, delay: 0.02, dur: 0.42, g: 0.14 },
          { f0: 207, f1: 201, delay: 0.28, dur: 0.46, g: 0.14 },
          { f0: 155, f1: 146, delay: 0.54, dur: 0.64, g: 0.15 },
        ];
        notes.forEach((n) => {
          const st = t + n.delay;
          this._osc(ctx, dest, {
            type: "sawtooth",
            f0: n.f0,
            f1: n.f1,
            start: st,
            dur: n.dur,
            atk: 0.018,
            gain: n.g * 0.72,
            filterType: "lowpass",
            filterFreq: 660,
            filterEndFreq: 210,
            q: 1.4,
          });
          this._osc(ctx, dest, {
            type: "triangle",
            f0: n.f0,
            f1: n.f1,
            start: st,
            dur: n.dur,
            atk: 0.015,
            gain: n.g,
            filterType: "lowpass",
            filterFreq: 780,
          });
        });
      },

      // 三选一灵符弹窗展开：轻柔卷轴纸响 + 提醒风铃
      buff_open(ctx, dest, t) {
        this._noise(ctx, dest, {
          filterType: "bandpass",
          f0: 1400,
          f1: 2700,
          q: 1.6,
          start: t,
          dur: 0.11,
          atk: 0.01,
          gain: 0.09,
        });
        this._osc(ctx, dest, {
          type: "sine",
          f0: 1174.66,
          start: t + 0.03,
          dur: 0.22,
          atk: 0.005,
          gain: 0.11,
        });
        this._osc(ctx, dest, {
          type: "sine",
          f0: 1567.98,
          start: t + 0.095,
          dur: 0.25,
          atk: 0.005,
          gain: 0.1,
        });
      },

      // 选择灵符 Buff（附魔/贴符）：极短纸符轻响/风铃切入 + 上扬清亮双音泛音和弦 659->988->1318Hz（约 0.45s）
      buff_pick(ctx, dest, t) {
        // 纸符轻响 + 轻脆风铃切入
        this._noise(ctx, dest, {
          filterType: "bandpass",
          f0: 3200,
          f1: 5400,
          q: 2.6,
          start: t,
          dur: 0.048,
          atk: 0.002,
          gain: 0.11,
        });
        this._osc(ctx, dest, {
          type: "sine",
          f0: 2637,
          start: t,
          dur: 0.095,
          atk: 0.002,
          gain: 0.075,
        });
        // 上扬清亮泛音和弦 659Hz -> 988Hz -> 1318Hz 微光闪烁淡出
        const notes = [
          { f: 659, delay: 0.025, dur: 0.36, g: 0.15 },
          { f: 988, delay: 0.078, dur: 0.36, g: 0.16 },
          { f: 1318, delay: 0.132, dur: 0.34, g: 0.17 },
        ];
        notes.forEach((n) => {
          const st = t + n.delay;
          this._osc(ctx, dest, {
            type: "sine",
            f0: n.f,
            start: st,
            dur: n.dur,
            atk: 0.006,
            gain: n.g,
          });
          this._osc(ctx, dest, {
            type: "triangle",
            f0: n.f * 2,
            start: st + 0.008,
            dur: n.dur * 0.65,
            atk: 0.005,
            gain: 0.05,
            filterType: "highpass",
            filterFreq: 1200,
          });
        });
      },

      // 式神 3★ 觉醒突破仪式：太鼓重击(75Hz) + 凤鸣/金属破空高频扫频滑音 + 上扬金色和弦余音
      awaken_3star(ctx, dest, t) {
        // 1) 低频太鼓重击（75Hz 沉重振鸣下潜）
        this._osc(ctx, dest, {
          type: "sine",
          f0: 75,
          f1: 38,
          freqDur: 0.58,
          start: t,
          dur: 0.68,
          atk: 0.004,
          gain: 0.25,
        });
        this._noise(ctx, dest, {
          filterType: "lowpass",
          f0: 260,
          f1: 90,
          q: 1.2,
          start: t,
          dur: 0.15,
          atk: 0.003,
          gain: 0.14,
        });

        // 2) 凤鸣 / 金属破空清响（高频扫频滑音 + 气切金鸣）
        const cry = ctx.createOscillator();
        const cryGain = ctx.createGain();
        const cryFlt = ctx.createBiquadFilter();
        cry.type = "triangle";
        cry.frequency.setValueAtTime(980, t + 0.05);
        cry.frequency.exponentialRampToValueAtTime(2480, t + 0.23);
        cry.frequency.exponentialRampToValueAtTime(1960, t + 0.44);
        cryFlt.type = "bandpass";
        cryFlt.frequency.setValueAtTime(2100, t + 0.05);
        cryFlt.Q.value = 1.8;
        cryGain.gain.setValueAtTime(0.0001, t + 0.05);
        cryGain.gain.linearRampToValueAtTime(0.14, t + 0.11);
        cryGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.46);
        cry.connect(cryFlt);
        cryFlt.connect(cryGain);
        cryGain.connect(dest);
        cry.start(t + 0.05);
        cry.stop(t + 0.48);

        this._noise(ctx, dest, {
          filterType: "bandpass",
          f0: 2200,
          f1: 5800,
          q: 3.0,
          start: t + 0.04,
          dur: 0.24,
          atk: 0.015,
          gain: 0.12,
        });

        // 3) 上扬金色和弦余音（五声华彩逐次绽放 + 璀璨长尾）
        const chord = [
          { f: 523.25, delay: 0.14, dur: 0.88, g: 0.14, type: "triangle" },
          { f: 659.25, delay: 0.2, dur: 0.86, g: 0.14, type: "sine" },
          { f: 783.99, delay: 0.26, dur: 0.85, g: 0.15, type: "triangle" },
          { f: 1046.5, delay: 0.32, dur: 0.88, g: 0.16, type: "triangle" },
          { f: 1318.5, delay: 0.38, dur: 0.82, g: 0.12, type: "sine" },
          { f: 2093.0, delay: 0.4, dur: 0.62, g: 0.055, type: "sine" },
        ];
        chord.forEach((n) => {
          this._osc(ctx, dest, {
            type: n.type,
            f0: n.f,
            start: t + n.delay,
            dur: n.dur,
            atk: 0.01,
            gain: n.g,
            filterType: "lowpass",
            filterFreq: 4400,
          });
        });
      },

      // ---------- 2. 式神攻击专属音效 ----------
      // 岚（风矢）：短促清脆的弓弦崩弹 + 轻微气切“嗖”声
      atk_ran(ctx, dest, t) {
        this._osc(ctx, dest, {
          type: "sine",
          f0: 420,
          f1: 190,
          start: t,
          dur: 0.06,
          atk: 0.002,
          gain: 0.15,
        });
        this._osc(ctx, dest, {
          type: "triangle",
          f0: 840,
          f1: 350,
          start: t,
          dur: 0.038,
          atk: 0.002,
          gain: 0.085,
        });
        this._noise(ctx, dest, {
          filterType: "bandpass",
          f0: 2300,
          f1: 4900,
          q: 3.2,
          start: t + 0.01,
          dur: 0.085,
          atk: 0.005,
          gain: 0.13,
        });
      },

      // 雪音（寒芒）：清冷锐利的冰晶碎响（高频三角波泛音快速闪烁衰减）
      atk_yukine(ctx, dest, t) {
        const partials = [
          { f: 1760, delay: 0, dur: 0.12, g: 0.13 },
          { f: 2349, delay: 0.018, dur: 0.11, g: 0.11 },
          { f: 3136, delay: 0.036, dur: 0.1, g: 0.09 },
        ];
        partials.forEach((p) => {
          this._osc(ctx, dest, {
            type: "triangle",
            f0: p.f,
            f1: p.f * 1.03,
            start: t + p.delay,
            dur: p.dur,
            atk: 0.002,
            gain: p.g,
            filterType: "highpass",
            filterFreq: 1200,
          });
        });
        this._noise(ctx, dest, {
          filterType: "highpass",
          f0: 5200,
          q: 1.2,
          start: t,
          dur: 0.045,
          atk: 0.002,
          gain: 0.07,
        });
      },

      // 炽华（火弹）：沉闷爆燃的火球出膛声（中低频带通噪音 + 低音下潜）
      atk_chika(ctx, dest, t) {
        this._osc(ctx, dest, {
          type: "sine",
          f0: 165,
          f1: 52,
          start: t,
          dur: 0.16,
          atk: 0.004,
          gain: 0.21,
        });
        this._noise(ctx, dest, {
          filterType: "bandpass",
          f0: 660,
          f1: 230,
          q: 1.4,
          start: t,
          dur: 0.19,
          atk: 0.008,
          gain: 0.19,
        });
      },

      // 绯盾（格挡/顶撞）：厚实的铁木盾牌闷响（低频敲击 + 极短金属泛音）
      atk_hitate(ctx, dest, t) {
        this._osc(ctx, dest, {
          type: "sine",
          f0: 150,
          f1: 58,
          start: t,
          dur: 0.11,
          atk: 0.003,
          gain: 0.21,
        });
        this._noise(ctx, dest, {
          filterType: "lowpass",
          f0: 480,
          f1: 180,
          q: 1.0,
          start: t,
          dur: 0.065,
          atk: 0.002,
          gain: 0.12,
        });
        this._osc(ctx, dest, {
          type: "triangle",
          f0: 760,
          f1: 720,
          start: t,
          dur: 0.055,
          atk: 0.002,
          gain: 0.075,
        });
        this._osc(ctx, dest, {
          type: "triangle",
          f0: 1145,
          start: t,
          dur: 0.042,
          atk: 0.002,
          gain: 0.055,
        });
      },

      // ---------- 3. 怪物攻击与特殊专属音效 ----------
      // 提灯小妖（长舌甩击）：滑稽带感的“咻—啪”甩舌声（上滑下拉扫频 + 湿润拍击）
      enemy_lantern(ctx, dest, t) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(290, t);
        osc.frequency.exponentialRampToValueAtTime(790, t + 0.072);
        osc.frequency.exponentialRampToValueAtTime(215, t + 0.145);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(0.15, t + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.155);
        osc.connect(gain);
        gain.connect(dest);
        osc.start(t);
        osc.stop(t + 0.17);

        // 舌尖湿润拍击“啪”
        this._noise(ctx, dest, {
          filterType: "bandpass",
          f0: 1500,
          f1: 880,
          q: 2.6,
          start: t + 0.072,
          dur: 0.048,
          atk: 0.002,
          gain: 0.16,
        });
        this._osc(ctx, dest, {
          type: "triangle",
          f0: 470,
          f1: 170,
          start: t + 0.072,
          dur: 0.036,
          atk: 0.002,
          gain: 0.11,
        });
      },

      // 玄铁盾妖（盾牌肘击）：比绯盾更低沉厚重的金属铁盾撞击声
      enemy_shield(ctx, dest, t) {
        this._osc(ctx, dest, {
          type: "sine",
          f0: 112,
          f1: 38,
          start: t,
          dur: 0.17,
          atk: 0.003,
          gain: 0.24,
        });
        this._noise(ctx, dest, {
          filterType: "lowpass",
          f0: 340,
          f1: 120,
          q: 1.1,
          start: t,
          dur: 0.095,
          atk: 0.003,
          gain: 0.16,
        });
        this._osc(ctx, dest, {
          type: "triangle",
          f0: 465,
          f1: 420,
          start: t,
          dur: 0.09,
          atk: 0.002,
          gain: 0.095,
        });
        this._osc(ctx, dest, {
          type: "triangle",
          f0: 690,
          f1: 630,
          start: t,
          dur: 0.075,
          atk: 0.002,
          gain: 0.07,
        });
      },

      // 妖狐术士（挥杖鬼火）：幽冷空灵的妖火呼啸声（中高频正弦波微颤音滑落）
      enemy_fox(ctx, dest, t) {
        const osc = ctx.createOscillator();
        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        const gain = ctx.createGain();

        osc.type = "sine";
        osc.frequency.setValueAtTime(920, t);
        osc.frequency.exponentialRampToValueAtTime(440, t + 0.24);

        lfo.type = "sine";
        lfo.frequency.setValueAtTime(16, t);
        lfoGain.gain.setValueAtTime(28, t);
        lfo.connect(lfoGain);
        lfoGain.connect(osc.frequency);

        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(0.14, t + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);

        osc.connect(gain);
        gain.connect(dest);
        osc.start(t);
        lfo.start(t);
        osc.stop(t + 0.27);
        lfo.stop(t + 0.27);

        this._noise(ctx, dest, {
          filterType: "bandpass",
          f0: 1850,
          f1: 880,
          q: 3.5,
          start: t,
          dur: 0.22,
          atk: 0.02,
          gain: 0.085,
        });
      },

      // 疾风镰鼬（风刃抓痕）：极快的利刃破空声（高频白噪音尖锐扫频）
      enemy_kamaitachi(ctx, dest, t) {
        this._noise(ctx, dest, {
          filterType: "bandpass",
          f0: 1650,
          fMid: 6200,
          midRatio: 0.45,
          f1: 2300,
          q: 4.2,
          start: t,
          dur: 0.115,
          atk: 0.004,
          gain: 0.18,
        });
        this._osc(ctx, dest, {
          type: "triangle",
          f0: 1920,
          f1: 860,
          start: t + 0.008,
          dur: 0.065,
          atk: 0.003,
          gain: 0.085,
        });
      },

      // 影傀儡（死亡黑液分裂）：低沉冒泡的粘液溅射声（低频短促气泡上浮音效）
      enemy_shadow_split(ctx, dest, t) {
        this._noise(ctx, dest, {
          filterType: "lowpass",
          f0: 520,
          f1: 190,
          q: 1.8,
          start: t,
          dur: 0.12,
          atk: 0.004,
          gain: 0.14,
        });
        const bubbles = [
          { delay: 0.025, f0: 140, f1: 340, dur: 0.065 },
          { delay: 0.095, f0: 170, f1: 410, dur: 0.068 },
          { delay: 0.17, f0: 155, f1: 375, dur: 0.065 },
        ];
        bubbles.forEach((b) => {
          this._osc(ctx, dest, {
            type: "sine",
            f0: b.f0,
            f1: b.f1,
            start: t + b.delay,
            dur: b.dur,
            atk: 0.005,
            gain: 0.14,
          });
        });
      },

      // 影傀儡 / 小影灵普通近战爪击
      enemy_shadow_atk(ctx, dest, t) {
        this._noise(ctx, dest, {
          filterType: "bandpass",
          f0: 950,
          f1: 380,
          q: 2.2,
          start: t,
          dur: 0.08,
          atk: 0.004,
          gain: 0.12,
        });
      },

      // 鬼王·夜叉（穿透刀光）：低沉撕裂的赤红气浪重击
      enemy_boss_wave(ctx, dest, t) {
        this._osc(ctx, dest, {
          type: "sawtooth",
          f0: 170,
          f1: 54,
          start: t,
          dur: 0.25,
          atk: 0.006,
          gain: 0.2,
          filterType: "lowpass",
          filterFreq: 920,
          filterEndFreq: 220,
          q: 2.0,
        });
        this._noise(ctx, dest, {
          filterType: "bandpass",
          f0: 1250,
          f1: 340,
          q: 1.6,
          start: t,
          dur: 0.24,
          atk: 0.008,
          gain: 0.18,
        });
      },

      // 鬼王·夜叉（半血狂暴触发）：低频压迫吼叫 / 太鼓震鸣（90Hz -> 45Hz 锯齿波低通长衰减）
      boss_enrage(ctx, dest, t) {
        this._osc(ctx, dest, {
          type: "sawtooth",
          f0: 90,
          f1: 45,
          freqDur: 0.62,
          start: t,
          dur: 0.72,
          atk: 0.02,
          gain: 0.24,
          filterType: "lowpass",
          filterFreq: 520,
          filterEndFreq: 150,
          q: 2.8,
        });
        // 太鼓低频重锤叠加
        this._osc(ctx, dest, {
          type: "sine",
          f0: 118,
          f1: 42,
          start: t,
          dur: 0.4,
          atk: 0.005,
          gain: 0.23,
        });
        this._noise(ctx, dest, {
          filterType: "lowpass",
          f0: 280,
          f1: 110,
          q: 1.2,
          start: t,
          dur: 0.36,
          atk: 0.01,
          gain: 0.14,
        });
      },

      // 鬼王·夜叉登场警告（威猛压迫加强版）：
      // 独立软限幅 Boss 总线提升穿透力防爆音 + 重型太鼓双连击(85->38Hz) + 滚鼓余震 + 低通鬼王咆哮/金属震鸣 + 法螺贝暗沉战号泛音
      boss_appear(ctx, dest, t) {
        // 独立 Boss 增益总线 + 柔和 tanh 软限幅，显著放大音量压过 BGM 且杜绝数字削波爆音
        const bus = ctx.createGain();
        bus.gain.setValueAtTime(1.38, t);
        let outNode = bus;
        if (typeof ctx.createWaveShaper === "function") {
          const shaper = ctx.createWaveShaper();
          const n = 256;
          const curve = new Float32Array(n);
          for (let i = 0; i < n; i++) {
            const x = (i * 2) / (n - 1) - 1;
            curve[i] = Math.tanh(x * 1.45);
          }
          shaper.curve = curve;
          shaper.oversample = "2x";
          bus.connect(shaper);
          outNode = shaper;
        }
        const busTrim = ctx.createGain();
        busTrim.gain.setValueAtTime(0.92, t);
        outNode.connect(busTrim);
        busTrim.connect(dest);

        // 1) 重型太鼓双连击：主锤 85Hz -> 38Hz + 略轻半拍余震滚鼓
        const strikeTaiko = (startAt, f0, f1, bodyGain, crackGain, dur) => {
          this._osc(ctx, bus, {
            type: "sine",
            f0,
            f1,
            freqDur: dur * 0.65,
            start: startAt,
            dur,
            atk: 0.006,
            gain: bodyGain,
          });
          this._osc(ctx, bus, {
            type: "triangle",
            f0: f0 * 1.9,
            f1: f1 * 1.35,
            freqDur: dur * 0.42,
            start: startAt,
            dur: dur * 0.52,
            atk: 0.004,
            gain: bodyGain * 0.56,
            filterType: "lowpass",
            filterFreq: 480,
            filterEndFreq: 130,
          });
          this._noise(ctx, bus, {
            filterType: "bandpass",
            f0: 360,
            f1: 110,
            q: 1.2,
            start: startAt,
            dur: 0.16,
            atk: 0.002,
            gain: crackGain,
          });
        };
        strikeTaiko(t, 85, 38, 0.58, 0.34, 0.96); // 第一重锤
        strikeTaiko(t + 0.24, 82, 36, 0.46, 0.26, 0.86); // 第二连击重锤
        strikeTaiko(t + 0.45, 74, 35, 0.32, 0.16, 0.92); // 半拍滚鼓余震

        // 2) 低沉鬼王咆哮（双失谐锯齿波经共鸣低通扫频轰鸣）
        [
          { f0: 98, f1: 46, g: 0.28 },
          { f0: 103, f1: 43, g: 0.24 },
        ].forEach((r) => {
          this._osc(ctx, bus, {
            type: "sawtooth",
            f0: r.f0,
            f1: r.f1,
            freqDur: 0.95,
            start: t + 0.04,
            dur: 1.18,
            atk: 0.045,
            gain: r.g,
            filterType: "lowpass",
            filterFreq: 960,
            filterEndFreq: 180,
            q: 3.4,
          });
        });

        // 3) 狼牙棒撼地金属震鸣泛音（冷冽压迫质感）
        [
          { f0: 292, f1: 258, g: 0.16, dur: 0.48 },
          { f0: 438, f1: 392, g: 0.12, dur: 0.42 },
          { f0: 618, f1: 560, g: 0.08, dur: 0.34 },
        ].forEach((m) => {
          this._osc(ctx, bus, {
            type: "triangle",
            f0: m.f0,
            f1: m.f1,
            start: t + 0.01,
            dur: m.dur,
            atk: 0.004,
            gain: m.g,
            filterType: "bandpass",
            filterFreq: m.f0 * 1.1,
            q: 2.2,
          });
        });

        // 4) 浑厚法螺贝 / 长号式暗沉战阵泛音（A2 + E3 + 凶戾 C3 暗沉张力和声）
        [
          { type: "sawtooth", f0: 110.0, f1: 103.5, g: 0.24, flt0: 760, flt1: 280 },
          { type: "triangle", f0: 164.81, f1: 155.5, g: 0.2, flt0: 880, flt1: 340 },
          { type: "sawtooth", f0: 130.81, f1: 123.5, g: 0.13, flt0: 640, flt1: 240 },
        ].forEach((h) => {
          this._osc(ctx, bus, {
            type: h.type,
            f0: h.f0,
            f1: h.f1,
            freqDur: 1.15,
            start: t + 0.09,
            dur: 1.28,
            atk: 0.12,
            gain: h.g,
            filterType: "lowpass",
            filterFreq: h.flt0,
            filterEndFreq: h.flt1,
            q: 1.8,
          });
        });
      },

      // 首通解锁新式神彩蛋：清脆华丽的金色灵契解锁铃音
      unit_unlock(ctx, dest, t) {
        const notes = [783.99, 1046.5, 1318.51, 1567.98]; // G5 -> C6 -> E6 -> G6
        notes.forEach((f, i) => {
          const st = t + i * 0.068;
          this._osc(ctx, dest, {
            type: "sine",
            f0: f,
            start: st,
            dur: i === notes.length - 1 ? 0.55 : 0.24,
            atk: 0.005,
            gain: 0.14 + i * 0.012,
          });
          this._osc(ctx, dest, {
            type: "triangle",
            f0: f * 2,
            start: st,
            dur: i === notes.length - 1 ? 0.34 : 0.12,
            atk: 0.004,
            gain: 0.045,
          });
        });
      },

      // ---------- 4. 受击通用反馈 ----------
      // 怪物受击轻钝击（已配置 85ms 节流防爆音）
      hit(ctx, dest, t) {
        this._osc(ctx, dest, {
          type: "sine",
          f0: 235,
          f1: 105,
          start: t,
          dur: 0.048,
          atk: 0.002,
          gain: 0.13,
        });
        this._noise(ctx, dest, {
          filterType: "bandpass",
          f0: 1150,
          f1: 680,
          q: 1.8,
          start: t,
          dur: 0.04,
          atk: 0.002,
          gain: 0.12,
        });
      },

      // 己方式神掉血闷响（已配置 85ms 节流防爆音）
      unit_hit(ctx, dest, t) {
        this._osc(ctx, dest, {
          type: "sine",
          f0: 138,
          f1: 62,
          start: t,
          dur: 0.075,
          atk: 0.002,
          gain: 0.16,
        });
        this._noise(ctx, dest, {
          filterType: "lowpass",
          f0: 420,
          f1: 170,
          q: 1.0,
          start: t,
          dur: 0.06,
          atk: 0.002,
          gain: 0.13,
        });
      },

      // 结界受损（漏怪扣血）：低沉撞击震感 + 清脆琉璃/玻璃撞裂声
      barrier_hit(ctx, dest, t) {
        // 1) 低沉撞击震感：140Hz -> 45Hz 正弦波下潜（约 0.25s）
        this._osc(ctx, dest, {
          type: "sine",
          f0: 140,
          f1: 45,
          freqDur: 0.25,
          start: t,
          dur: 0.27,
          atk: 0.003,
          gain: 0.24,
        });
        // 2) 清脆玻璃撞裂：高频带通白噪音短促爆发 + 4 声错落高频泛音短鸣（2200Hz~4200Hz）
        this._noise(ctx, dest, {
          filterType: "bandpass",
          f0: 3600,
          f1: 2100,
          q: 2.2,
          start: t,
          dur: 0.088,
          atk: 0.002,
          gain: 0.16,
        });
        const cracks = [
          { type: "triangle", f0: 2480, f1: 2360, delay: 0.0, dur: 0.075, gain: 0.14 },
          { type: "sine", f0: 3560, f1: 3420, delay: 0.016, dur: 0.068, gain: 0.13 },
          { type: "triangle", f0: 4120, f1: 3920, delay: 0.036, dur: 0.058, gain: 0.11 },
          { type: "sine", f0: 2890, f1: 2740, delay: 0.064, dur: 0.082, gain: 0.1 },
        ];
        cracks.forEach((c) => {
          this._osc(ctx, dest, {
            type: c.type,
            f0: c.f0,
            f1: c.f1,
            start: t + c.delay,
            dur: c.dur,
            atk: 0.0015,
            gain: c.gain,
            filterType: "highpass",
            filterFreq: 1500,
          });
        });
      },
    },
  };

  SfxEngine.init();
  global.SfxEngine = SfxEngine;
  global.playVoice = function (unitId, triggerType, volume) {
    SfxEngine.playVoice(unitId, triggerType, volume);
  };
  global.playLanternDie = function () {
    SfxEngine.playLanternDie();
  };
  global.playLanternHit = function () {
    SfxEngine.playLanternHit();
  };
})(window);
