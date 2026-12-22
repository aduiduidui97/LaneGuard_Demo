/**
 * 大厅 5 大页签 UI 渲染与交互（出征主线 / 无尽百鬼 / 式神养成 / 灵市战报 / 百鬼图鉴）
 * + 全屏和风封面启动层切换 & 纯 CSS 灵力萤火虫氛围粒子初始化
 */
(function (global) {
  const ACT_GLYPHS = ["壱", "弐", "参", "肆", "伍", "终"];
  const STAGE_FEATURED_PORTRAITS = {
    1: "assets/portraits/sayo.webp",
    2: "assets/portraits/yukine.webp",
    3: "assets/portraits/chika.webp",
    4: "assets/portraits/hitate.webp",
    5: "assets/portraits/ran.webp",
    6: "assets/portraits/boss_shuten.webp",
  };
  const STAGE_TACTICAL_TIPS = {
    1: "优先在后排部署「小夜」持续聚灵，中央金色地脉灵纹格可为「岚」提供 +25% 攻击力；点击场上式神可消耗灵力升至 2～3 阶。",
    2: "「疾风镰鼬」移速极快且首击带冲锋重击，用前排「绯盾」拦路并配合新收服的「雪音」寒霜减速即可轻松化解。",
    3: "「玄铁盾妖」拥有 14 点高护甲减伤，低阶弓手容易刮痧；部署新收服的「炽华」破甲溅射或将主力升至高阶即可击穿铁壁。",
    4: "「妖狐术士」会在 2.8 格外隔空发射妖火弹打击同路最前排，务必将「绯盾」顶在最右侧吸收火力保护后排输出。",
    5: "「影傀儡」阵亡会分裂为 2 只高速小影灵；借助外苑三连金色灵纹格让「炽华」与「雪音」打响范围清屏反击。",
    6: "终章决战「鬼王·夜叉」自带 50% 减速抗性，半血时会开启妖盾并召唤百鬼狂暴，请善用局外满编练度与 3 阶构筑一举击溃！",
  };

  // 好感度投喂专属喜爱语音与立绘中文气泡（音频缓存路径：assets/audio/feed/{unitId}_{like|delicious}.mp3）
  const FEED_VOICE_BASE = "assets/audio/feed/";
  const FEED_VOICE_MOODS = ["like", "delicious"];
  const FEED_VOICE_LINES = {
    sayo: {
      like: "「这个……我最喜欢了！」",
      delicious: "「好香，味道真不错！」",
    },
    hitate: {
      like: "「嗯！正是我喜欢的口味！」",
      delicious: "「好吃！感觉力气都恢复了！」",
    },
    ran: {
      like: "「哼哼，这个我可是很喜欢的。」",
      delicious: "「不错嘛，还挺好吃的！」",
    },
    yukine: {
      like: "「这份心意与味道，我都很喜欢。」",
      delicious: "「清甜可口，非常好吃。」",
    },
    chika: {
      like: "「哇！是本小姐最喜欢的那个！」",
      delicious: "「超级好吃！再来一份！」",
    },
  };

  // 式神 3★ 觉醒终极形态配置（支持直接放入 assets/shikigami/<name>_3star.png 或 _awaken.png 自动替换，缺图时优雅降级为 CSS 觉醒特绘滤镜+元素粒子）
  const UNIT_AWAKEN_CONFIG = {
    chika: {
      artCandidates: [
        "assets/shikigami/chihua_3star.png",
        "assets/portraits/chika_3star.png",
        "assets/portraits/chika_awaken.png",
      ],
      title: "3星特解版 · 浴火真凰",
      badge: "【3星觉醒 · 浴火破甲真姿】",
      theme: "fire",
      accent: "#ff6a00",
      glowRgb: "255, 106, 0",
      emberColors: ["#ffd56b", "#ff7a18", "#ff3b1f"],
    },
    hitate: {
      artCandidates: [
        "assets/shikigami/hitate_3star.png",
        "assets/portraits/hitate_3star.png",
        "assets/portraits/hitate_awaken.png",
      ],
      title: "3星特解版 · 不动磐岩",
      badge: "【3星觉醒 · 磐石铁壁真姿】",
      theme: "iron",
      accent: "#e11d48",
      glowRgb: "239, 68, 68",
      emberColors: ["#fde68a", "#fb7185", "#cbd5e1"],
    },
    ran: {
      artCandidates: [
        "assets/shikigami/ran_3star.png",
        "assets/portraits/ran_3star.png",
        "assets/portraits/ran_awaken.png",
      ],
      title: "3星特解版 · 穿云疾风",
      badge: "【3星觉醒 · 狂风青矢真姿】",
      theme: "wind",
      accent: "#10b981",
      glowRgb: "16, 185, 129",
      emberColors: ["#a7f3d0", "#34d399", "#fde68a"],
    },
    yukine: {
      artCandidates: [
        "assets/shikigami/yukine_3star.png",
        "assets/portraits/yukine_3star.png",
        "assets/portraits/yukine_awaken.png",
      ],
      title: "3星特解版 · 澄雪霜华",
      badge: "【3星觉醒 · 冰晶雪雾真姿】",
      theme: "frost",
      accent: "#38bdf8",
      glowRgb: "56, 189, 248",
      emberColors: ["#e0f2fe", "#7dd3fc", "#ffffff"],
    },
    sayo: {
      artCandidates: [
        "assets/shikigami/sayo_3star.png",
        "assets/portraits/sayo_3star.png",
        "assets/portraits/sayo_awaken.png",
      ],
      title: "3星特解版 · 向阳灵泉",
      badge: "【3星觉醒 · 鎏金灵源真姿】",
      theme: "gold",
      accent: "#f59e0b",
      glowRgb: "245, 196, 81",
      emberColors: ["#fef3c7", "#fde047", "#f59e0b"],
    },
  };

  const MUTE_STORAGE_KEY = "laneguard_bgm_muted_v1";

  /**
   * 内置 Web Audio 和风五声音阶双 BGM 合成器 + 轻量化战斗音效
   * 作用：当 assets/audio/ 尚未放入用户自定义 MP3 时自动作为高质量降级配乐播放；
   * 一旦放入 beneath_the_mask.mp3 / life_will_change.mp3，自动让位给自定义音频，零冲突。
   */
  const SynthBgmEngine = {
    ctx: null,
    masterGain: null,
    bgmBusGain: null,
    lobbyGain: null,
    battleGain: null,
    battleFilter: null,
    sfxGain: null,
    noiseBuffer: null,
    _bgmScale: 0.6,
    _sfxScale: 0.7,
    _muted: false,

    lobbyTimer: null,
    battleTimer: null,
    lobbyStep: 0,
    battleStep: 0,
    lastHitSfxTs: 0,

    ensureContext() {
      if (this.ctx) {
        if (this.ctx.state === "suspended") {
          this.ctx.resume().catch(() => {});
        }
        return true;
      }
      const AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return false;
      try {
        const ctx = new AC();
        const masterGain = ctx.createGain();
        masterGain.gain.value = this._muted ? 0 : 1.0;
        masterGain.connect(ctx.destination);

        const bgmBusGain = ctx.createGain();
        bgmBusGain.gain.value = Math.max(0, Math.min(1, this._bgmScale));
        bgmBusGain.connect(masterGain);

        const lobbyGain = ctx.createGain();
        lobbyGain.gain.value = 0.0001;
        lobbyGain.connect(bgmBusGain);

        const battleFilter = ctx.createBiquadFilter();
        battleFilter.type = "lowpass";
        battleFilter.frequency.value = 16000;
        battleFilter.connect(bgmBusGain);

        const battleGain = ctx.createGain();
        battleGain.gain.value = 0.0001;
        battleGain.connect(battleFilter);

        const sfxGain = ctx.createGain();
        sfxGain.gain.value = 0.32 * Math.max(0, Math.min(1, this._sfxScale));
        sfxGain.connect(masterGain);

        // 预生成极短白噪缓冲供和风打击/拍子木使用
        const len = Math.floor(ctx.sampleRate * 0.12);
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

        this.ctx = ctx;
        this.masterGain = masterGain;
        this.bgmBusGain = bgmBusGain;
        this.lobbyGain = lobbyGain;
        this.battleGain = battleGain;
        this.battleFilter = battleFilter;
        this.sfxGain = sfxGain;
        this.noiseBuffer = buf;
        return true;
      } catch {
        return false;
      }
    },

    setMuted(muted) {
      this._muted = !!muted;
      if (!this.ctx || !this.masterGain) return;
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(this._muted ? 0 : 1, now, 0.03);
    },

    setVolumes(bgmScale, sfxScale, muted) {
      const wasMuted = this._muted;
      this._bgmScale = Math.max(0, Math.min(1, Number(bgmScale) || 0));
      this._sfxScale = Math.max(0, Math.min(1, Number(sfxScale) || 0));
      if (typeof muted === "boolean") this._muted = muted;
      if (!this.ctx) return;
      if (!this._muted && this.ctx.state === "suspended" && typeof this.ctx.resume === "function") {
        this.ctx.resume().catch(() => {});
      }
      const now = this.ctx.currentTime;
      const instant = (wasMuted && !this._muted) || this.ctx.state === "suspended";
      if (this.masterGain) {
        this.masterGain.gain.cancelScheduledValues(now);
        const targetMaster = this._muted ? 0 : 1;
        if (instant) {
          this.masterGain.gain.setValueAtTime(targetMaster, now);
        } else {
          this.masterGain.gain.setTargetAtTime(targetMaster, now, 0.03);
        }
      }
      if (this.bgmBusGain) {
        this.bgmBusGain.gain.cancelScheduledValues(now);
        if (instant) {
          this.bgmBusGain.gain.setValueAtTime(this._bgmScale, now);
        } else {
          this.bgmBusGain.gain.setTargetAtTime(this._bgmScale, now, 0.03);
        }
      }
      if (this.sfxGain) {
        this.sfxGain.gain.cancelScheduledValues(now);
        const targetSfx = 0.32 * this._sfxScale;
        if (instant) {
          this.sfxGain.gain.setValueAtTime(targetSfx, now);
        } else {
          this.sfxGain.gain.setTargetAtTime(targetSfx, now, 0.03);
        }
      }
    },

    _rampGain(gainNode, target, durationSec) {
      if (!this.ctx || !gainNode) return;
      const now = this.ctx.currentTime;
      const val = Math.max(0.0001, target);
      gainNode.gain.cancelScheduledValues(now);
      gainNode.gain.setValueAtTime(Math.max(0.0001, gainNode.gain.value), now);
      gainNode.gain.linearRampToValueAtTime(val, now + Math.max(0.05, durationSec));
    },

    _playNote(dest, freq, startOffset, dur, type, peakGain, lpFreq = 2600) {
      if (!this.ctx || !dest || !freq) return;
      const now = this.ctx.currentTime + startOffset;
      const osc = this.ctx.createOscillator();
      const flt = this.ctx.createBiquadFilter();
      const env = this.ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      flt.type = "lowpass";
      flt.frequency.setValueAtTime(lpFreq, now);

      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(peakGain, now + 0.025);
      env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      osc.connect(flt);
      flt.connect(env);
      env.connect(dest);
      osc.start(now);
      osc.stop(now + dur + 0.04);
    },

    _playTaiko(dest, heavy = true) {
      if (!this.ctx || !dest) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(heavy ? 128 : 168, now);
      osc.frequency.exponentialRampToValueAtTime(heavy ? 46 : 74, now + 0.14);
      env.gain.setValueAtTime(heavy ? 0.42 : 0.24, now);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
      osc.connect(env);
      env.connect(dest);
      osc.start(now);
      osc.stop(now + 0.26);
    },

    _playRim(dest, gain = 0.09) {
      if (!this.ctx || !dest || !this.noiseBuffer) return;
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const flt = this.ctx.createBiquadFilter();
      flt.type = "bandpass";
      flt.frequency.value = 2400;
      flt.Q.value = 3.2;
      const env = this.ctx.createGain();
      env.gain.setValueAtTime(gain, now);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
      src.connect(flt);
      flt.connect(env);
      env.connect(dest);
      src.start(now);
      src.stop(now + 0.065);
    },

    startLobby(vol, fadeMs = 800) {
      if (!this.ensureContext()) return;
      // 暗夜神社平调子五声音阶（D Hirajoshi）Lo-Fi 夜曲循环
      const chords = [
        [146.83, 220.0, 293.66, 349.23], // Dm7
        [116.54, 174.61, 293.66, 329.63], // Bbmaj7
        [130.81, 196.0, 293.66, 392.0], // Csus2
        [110.0, 164.81, 220.0, 329.63], // Am7
      ];
      const melody = [
        587.33, 0, 622.25, 587.33, 440.0, 0, 392.0, 0,
        587.33, 0, 783.99, 622.25, 587.33, 0, 440.0, 0,
        466.16, 0, 587.33, 440.0, 392.0, 0, 311.13, 0,
        440.0, 0, 587.33, 0, 440.0, 392.0, 293.66, 0,
      ];

      if (!this.lobbyTimer) {
        const tick = () => {
          if (!this.ctx || this.ctx.state !== "running") return;
          const s = this.lobbyStep++;
          if (s % 8 === 0) {
            const ch = chords[Math.floor((s / 8) % chords.length)];
            ch.forEach((f, idx) => {
              this._playNote(this.lobbyGain, f, idx * 0.04, 3.1, "sine", 0.11, 950);
            });
          }
          const note = melody[s % melody.length];
          if (note > 0) {
            this._playNote(this.lobbyGain, note, 0, 1.05, "triangle", 0.15, 1900);
            this._playNote(this.lobbyGain, note * 2, 0.01, 0.45, "sine", 0.035, 3200);
          }
        };
        tick();
        this.lobbyTimer = setInterval(tick, 410);
      }
      this._rampGain(this.lobbyGain, vol, fadeMs / 1000);
    },

    stopLobby(fadeMs = 800) {
      if (!this.ctx) return;
      this._rampGain(this.lobbyGain, 0, fadeMs / 1000);
      setTimeout(() => {
        if (this.lobbyGain && this.lobbyGain.gain.value <= 0.005 && this.lobbyTimer) {
          clearInterval(this.lobbyTimer);
          this.lobbyTimer = null;
        }
      }, fadeMs + 80);
    },

    startBattle(vol, fadeMs = 800, reset = false) {
      if (!this.ensureContext()) return;
      if (reset) this.battleStep = 0;

      // 和风太鼓 + 三味线疾走战曲（132 BPM，16分/8分律动）
      const bass = [
        146.83, 146.83, 174.61, 146.83, 196.0, 174.61, 130.81, 146.83,
        116.54, 116.54, 146.83, 116.54, 130.81, 146.83, 164.81, 130.81,
      ];
      const lead = [
        587.33, 0, 698.46, 783.99, 880.0, 0, 783.99, 698.46,
        587.33, 523.25, 587.33, 0, 440.0, 523.25, 587.33, 0,
        698.46, 0, 880.0, 783.99, 698.46, 587.33, 523.25, 587.33,
        440.0, 0, 523.25, 587.33, 698.46, 0, 587.33, 0,
      ];

      if (!this.battleTimer) {
        const tick = () => {
          if (!this.ctx || this.ctx.state !== "running") return;
          const s = this.battleStep++;
          if (s % 4 === 0) this._playTaiko(this.battleGain, true);
          else if (s % 4 === 2) this._playTaiko(this.battleGain, false);
          if (s % 2 === 1) this._playRim(this.battleGain, 0.08);

          const b = bass[s % bass.length];
          this._playNote(this.battleGain, b, 0, 0.21, "sawtooth", 0.14, 720);

          const l = lead[s % lead.length];
          if (l > 0) {
            this._playNote(this.battleGain, l, 0, 0.34, "triangle", 0.16, 2800);
          }
        };
        tick();
        this.battleTimer = setInterval(tick, 225);
      }
      if (this.battleFilter) {
        const now = this.ctx.currentTime;
        this.battleFilter.frequency.cancelScheduledValues(now);
        this.battleFilter.frequency.setTargetAtTime(16000, now, 0.12);
      }
      this._rampGain(this.battleGain, vol, fadeMs / 1000);
    },

    duckBattle(vol, isDucked, fadeMs = 320) {
      if (!this.ctx) return;
      this._rampGain(this.battleGain, vol, fadeMs / 1000);
      if (this.battleFilter) {
        const now = this.ctx.currentTime;
        this.battleFilter.frequency.cancelScheduledValues(now);
        this.battleFilter.frequency.setTargetAtTime(isDucked ? 820 : 16000, now, 0.1);
      }
    },

    stopBattle(fadeMs = 800) {
      if (!this.ctx) return;
      this._rampGain(this.battleGain, 0, fadeMs / 1000);
      setTimeout(() => {
        if (this.battleGain && this.battleGain.gain.value <= 0.005 && this.battleTimer) {
          clearInterval(this.battleTimer);
          this.battleTimer = null;
          this.battleStep = 0;
        }
      }, fadeMs + 80);
    },

    playSfx(kind) {
      if (!this.ctx || this.ctx.state !== "running") return;
      if (kind === "hit") {
        const now = performance.now();
        if (now - this.lastHitSfxTs < 95) return;
        this.lastHitSfxTs = now;
        this._playRim(this.sfxGain, 0.16);
      } else if (kind === "deploy") {
        this._playNote(this.sfxGain, 587.33, 0, 0.14, "triangle", 0.24, 3000);
        this._playNote(this.sfxGain, 880.0, 0.06, 0.22, "sine", 0.22, 3600);
      } else if (kind === "energy") {
        this._playNote(this.sfxGain, 1046.5, 0, 0.14, "sine", 0.14, 4200);
        this._playNote(this.sfxGain, 1318.5, 0.05, 0.18, "sine", 0.12, 4200);
      } else if (kind === "tierup") {
        [587.33, 739.99, 880.0, 1174.66].forEach((f, i) => {
          this._playNote(this.sfxGain, f, i * 0.055, 0.3, "triangle", 0.22, 3800);
        });
      } else if (kind === "victory") {
        [587.33, 698.46, 880.0, 1174.66].forEach((f, i) => {
          this._playNote(this.sfxGain, f, i * 0.09, 0.5, "triangle", 0.24, 3600);
        });
      } else if (kind === "defeat") {
        [440.0, 392.0, 311.13, 293.66].forEach((f, i) => {
          this._playNote(this.sfxGain, f, i * 0.12, 0.45, "sine", 0.24, 1500);
        });
      }
    },
  };

  /**
   * 双 BGM 自动切换与平滑交叉淡入淡出管理器
   * - 优先播放用户自定义 MP3：./assets/audio/beneath_the_mask.mp3 与 ./assets/audio/life_will_change.mp3
   * - 若尚未放入 MP3，自动无缝启用内置和风双 BGM 合成器 + 轻量化音效，保证打开即有配乐且 0 报错！
   */
  const BgmManager = {
    // 逻辑满额基准：战斗曲母带响度高（-7~-10 dB RMS），刻意压低基准把动态空间留给战斗音效与式神语音
    LOBBY_VOL: 0.58,
    BATTLE_PREP_VOL: 0.28, // 战斗蓄势段基准：垫在音效下方，进战不刺耳、不抢打击声
    BATTLE_VOL: 0.38,      // 选完灵符后的高潮燃战基准：相对蓄势段仍有明显推升，但绝不盖过 SFX 与语音
    DUCK_VOL: 0.13,
    FADE_MS: 800,
    BATTLE_ENTER_FADE_MS: 3200, // 从剧情/大厅进战时的柔和感知淡入时长（3.2s）
    BATTLE_LOBBY_OUT_MS: 1200,  // 进战时主线/大厅乐柔和退场时长（1.2s）
    TAB_FADE_MS: 500, // 顶部 6 页切换 BGM 平滑淡入淡出时长（0.5s）
    DUCK_MS: 320,

    _usesAudioManager: true,
    initialized: false,
    manifestReady: false,
    unlocked: false,
    muted: false,
    currentMode: "lobby", // "lobby" | "battle"
    currentTab: "campaign", // 当前顶部导航页签
    activeLobbyKey: "__default__", // "__default__"（原大厅 BGM）或 "./assets/bgm/xxx.mp3"
    manualOverride: false, // 仅当前会话内存生效：点击「更换背景音乐」后置为 true，切页不再覆盖，刷新重置为 false
    manualBgmKey: null, // 当前会话通过「更换背景音乐」手动选中的曲目 Key（仅存内存，不写入 localStorage）
    battleManualKey: null, // 战斗中通过「更换背景音乐」临时切换的曲目 Key（仅存内存）
    battlePhase: "prep", // "prep"（选灵符前蓄势）| "climax"（选完灵符高潮爆发）
    battleDucked: false,
    tracks: null,
    pageTracks: {}, // 按实际路径缓存的各页面独立 BGM 音轨
    availableBgmFiles: null, // /api/health 返回的 assets/bgm/ 文件名列表（0 404 探测）
    failedPageBgms: new Set(),
    _audioUnsub: null,
    _trackFlashTimer: null,

    _getAudioSettings() {
      if (global.AudioManager && typeof global.AudioManager.getSettings === "function") {
        return global.AudioManager.getSettings();
      }
      return { isMuted: this.muted, bgmVolume: 60, voiceVolume: 85, sfxVolume: 70 };
    },

    _getBgmScale() {
      const s = this._getAudioSettings();
      return s.isMuted ? 0 : Math.max(0, Math.min(1, s.bgmVolume / 100));
    },

    _createTrack(src, defaultVol, isOptionalAux) {
      const audio = new Audio();
      audio.loop = true;
      audio.preload = "none";
      audio.volume = 0;
      audio.playbackRate = 1.0;
      if ("preservesPitch" in audio) audio.preservesPitch = true;

      const track = {
        src,
        audio,
        defaultVol,
        logicalVol: 0,
        desiredVol: defaultVol,
        srcBound: false,
        preloaded: false,
        playPending: false,
        useSynth: false,
        isOptionalAux: !!isOptionalAux,
        fadeRaf: null,
      };
      audio.addEventListener("error", () => {
        track.useSynth = true;
        this._cancelFade(track);
        this._syncMuteButtons();
        if (!track.isOptionalAux && !this.muted && this.unlocked) {
          this._playActiveSynth();
        }
      });
      return track;
    },

    _hasBattleClimaxTrack() {
      return !!(this.tracks && this.tracks.battleClimax && !this.tracks.battleClimax.useSynth);
    },

    _getActiveBattleTrack() {
      if (!this.tracks) return null;
      if (this.battleManualKey) {
        if (this.battleManualKey === "__default__") return this.tracks.lobby;
        return this._getOrCreatePageTrack(this.battleManualKey);
      }
      if (this.battlePhase === "climax" && this._hasBattleClimaxTrack()) {
        return this.tracks.battleClimax;
      }
      return this.tracks.battle;
    },

    _getBattleTargetVol() {
      if (this.battleDucked) return this.DUCK_VOL;
      if (this.battleManualKey) return this.BATTLE_VOL;
      return this.battlePhase === "climax" ? this.BATTLE_VOL : this.BATTLE_PREP_VOL;
    },

    _preloadBattleClimax() {
      if (!this._hasBattleClimaxTrack()) return;
      const climax = this.tracks.battleClimax;
      if (climax.preloaded) return;
      climax.preloaded = true;
      climax.audio.preload = "auto";
      this._ensureSrc(climax);
      try {
        climax.audio.load();
      } catch {}
    },

    _stopBattleTrack(track, durationMs, checkStillLeft) {
      if (!track || track.useSynth) return;
      if (!track.audio.paused || track.audio.currentTime > 0 || (track.logicalVol || 0) > 0.001) {
        this._fadeTo(track, 0, durationMs, () => {
          if (!checkStillLeft || checkStillLeft()) {
            track.audio.pause();
            try {
              track.audio.currentTime = 0;
            } catch {}
          }
        });
      }
    },

    init() {
      if (this.initialized) return;
      this.initialized = true;

      const initSettings = this._getAudioSettings();
      this.muted = !!initSettings.isMuted;
      this.manualOverride = false;
      this.manualBgmKey = null;

      this.tracks = {
        lobby: this._createTrack("./assets/audio/beneath_the_mask.mp3", this.LOBBY_VOL, false),
        battle: this._createTrack("./assets/bgm/battle_phase1.mp3?v=2", this.BATTLE_PREP_VOL, false),
        battleClimax: this._createTrack("./assets/bgm/battle_climax.mp3", this.BATTLE_VOL, true),
      };
      this.tracks.lobby.audio.muted = this.muted;
      this.tracks.battle.audio.muted = this.muted;
      this.tracks.battleClimax.audio.muted = this.muted;
      // 兜底保护：即便第 1 波超过 2 分 11 秒，也直接回到 10.105s（高张力段起点）循环，绝不掉回低声前奏
      this.tracks.battle.audio.addEventListener("timeupdate", () => {
        const a = this.tracks && this.tracks.battle && this.tracks.battle.audio;
        if (!a || !this.tracks.battle.src || !/battle_phase1/i.test(this.tracks.battle.src)) return;
        if (a.duration && a.duration > 60 && a.currentTime >= a.duration - 0.18) {
          try {
            a.currentTime = 10.105;
          } catch {}
        }
      });
      SynthBgmEngine.setVolumes(
        initSettings.bgmVolume / 100,
        initSettings.sfxVolume / 100,
        this.muted
      );

      if (global.AudioManager && typeof global.AudioManager.subscribe === "function") {
        this._audioUnsub = global.AudioManager.subscribe((settings, reason, meta) => {
          this._onAudioSettingsChanged(settings, reason, meta);
        });
      }

      this._bindAudioControls();
      this._syncMuteButtons();
      this._bindAutoplayUnlock();

      const isLocalBackendHost = (() => {
        try {
          const loc = global.location;
          if (!loc || (loc.protocol !== "http:" && loc.protocol !== "https:")) return false;
          const host = String(loc.hostname || "").toLowerCase();
          return host === "localhost" || host === "127.0.0.1";
        } catch {
          return false;
        }
      })();

      if (!isLocalBackendHost) {
        // 公网静态托管（GitHub Pages / Netlify 等）直接跳过 /api/health 探测，避免控制台 404
        this.manifestReady = true;
        this.tracks.lobby.useSynth = true;
        this._syncMuteButtons();
        if (!this.muted) {
          this._triggerCurrentModeAudio(false);
        }
        return;
      }

      // 仅在 localhost / 127.0.0.1 探测本地 assets/audio/ 与 assets/bgm/ 清单（支持 mp3/wav/ogg/m4a）
      fetch("/api/health", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((info) => {
          this.manifestReady = true;
          const bgmList = info && Array.isArray(info.bgmFiles) ? info.bgmFiles : [];
          const audioList = info && Array.isArray(info.audioFiles) ? info.audioFiles : [];
          if (info && Array.isArray(info.bgmFiles)) {
            this.availableBgmFiles = bgmList.slice();
          }

          if (info && (Array.isArray(info.audioFiles) || Array.isArray(info.bgmFiles))) {
            const matchLobby = audioList.find((f) => /^beneath_the_mask\./i.test(f));
            if (matchLobby) {
              this.tracks.lobby.src = `./assets/audio/${matchLobby}`;
            } else {
              this.tracks.lobby.useSynth = true;
            }

            // 战斗 BGM 优先使用分段动态曲：assets/bgm/battle_phase1.* 与 assets/bgm/battle_climax.*
            const matchPhase1 = bgmList.find((f) => /^battle_phase1\./i.test(f));
            const matchClimax = bgmList.find((f) => /^battle_climax\./i.test(f));
            const matchLegacyBattle = audioList.find((f) => /^life_will_change\./i.test(f));
            if (matchPhase1) {
              this.tracks.battle.src = `./assets/bgm/${matchPhase1}?v=2`;
              this.tracks.battle.useSynth = false;
            } else if (matchLegacyBattle) {
              this.tracks.battle.src = `./assets/audio/${matchLegacyBattle}`;
              this.tracks.battle.useSynth = false;
            } else {
              this.tracks.battle.useSynth = true;
            }

            if (matchClimax) {
              this.tracks.battleClimax.src = `./assets/bgm/${matchClimax}`;
              this.tracks.battleClimax.useSynth = false;
            } else {
              this.tracks.battleClimax.useSynth = true;
            }
          }
          this._syncMuteButtons();
          if (!this.muted) {
            this._triggerCurrentModeAudio(false);
          }
        })
        .catch(() => {
          this.manifestReady = true;
          if (!this.muted) {
            this._triggerCurrentModeAudio(false);
          }
        });
    },

    _createPageTrack(src) {
      const audio = new Audio();
      audio.loop = true;
      audio.preload = "none";
      audio.volume = 0;
      audio.muted = this.muted;
      audio.playbackRate = 1.0;
      if ("preservesPitch" in audio) audio.preservesPitch = true;

      const track = {
        src,
        audio,
        defaultVol: this.LOBBY_VOL,
        logicalVol: 0,
        desiredVol: this.LOBBY_VOL,
        srcBound: false,
        playPending: false,
        useSynth: false,
        isPageTrack: true,
        failed: false,
        fadeRaf: null,
      };
      audio.addEventListener("error", () => {
        track.failed = true;
        this.failedPageBgms.add(src);
        this._cancelFade(track);
        try {
          audio.pause();
        } catch {}
        this._fallbackFromFailedPageTrack(src);
      });
      return track;
    },

    _getOrCreatePageTrack(src) {
      if (!this.pageTracks[src]) {
        this.pageTracks[src] = this._createPageTrack(src);
      }
      return this.pageTracks[src];
    },

    _normalizeBgmUrl(rawPath) {
      if (!rawPath) return null;
      const p = String(rawPath).trim();
      if (!p) return null;
      if (p.startsWith("http") || p.startsWith("./") || p.startsWith("/")) return p;
      return `./${p}`;
    },

    /**
     * 解析目标页签对应的 BGM Key：
     * - 返回 "__default__"：明确使用原大厅背景乐（例如「百鬼图鉴」）
     * - 返回 "./assets/bgm/xxx.mp3"：已确认存在且可用的页面专属 BGM
     * - 返回 null：文件尚未放入或加载失败（由调用方静默回退保持当前正在播放的 BGM）
     */
    _resolveTabBgmKey(tabName) {
      const rawPath =
        global.AudioManager && typeof global.AudioManager.getPageBgmPath === "function"
          ? global.AudioManager.getPageBgmPath(tabName)
          : null;
      if (!rawPath) return "__default__";

      const normUrl = this._normalizeBgmUrl(rawPath);
      if (!normUrl || this.failedPageBgms.has(normUrl)) return null;

      // 若后端 /api/health 返回了 assets/bgm/ 实盘清单，先做零 404 精确/同名多后缀匹配
      if (Array.isArray(this.availableBgmFiles)) {
        const cleanFile = rawPath.replace(/^\.?\/?assets\/bgm\//i, "");
        const stem = cleanFile.replace(/\.[^.]+$/, "").toLowerCase();
        const exact = this.availableBgmFiles.find((f) => f.toLowerCase() === cleanFile.toLowerCase());
        const byStem =
          exact ||
          this.availableBgmFiles.find((f) => f.replace(/\.[^.]+$/, "").toLowerCase() === stem);
        if (!byStem) return null;
        const matchedUrl = `./assets/bgm/${byStem}`;
        return this.failedPageBgms.has(matchedUrl) ? null : matchedUrl;
      }

      return normUrl;
    },

    _isLobbyKeyPlaying(key) {
      if (!this.tracks) return false;
      if (key === "__default__") {
        if (this.tracks.lobby.useSynth) return !!SynthBgmEngine.lobbyTimer;
        return !this.tracks.lobby.audio.paused;
      }
      const pt = this.pageTracks[key];
      return !!(pt && !pt.failed && !pt.audio.paused);
    },

    _fadeOutLobbyKey(key, durationMs) {
      if (!this.tracks || !key) return;
      const isStillActive = () =>
        (this.currentMode === "lobby" && this.activeLobbyKey === key) ||
        (this.currentMode === "battle" && this.battleManualKey === key);
      if (key === "__default__") {
        if (this.tracks.lobby.useSynth) {
          SynthBgmEngine.stopLobby(durationMs);
        } else if (!this.tracks.lobby.audio.paused) {
          this._fadeTo(this.tracks.lobby, 0, durationMs, () => {
            if (!isStillActive()) {
              this.tracks.lobby.audio.pause();
            }
          });
        }
        return;
      }
      const pt = this.pageTracks[key];
      if (pt && !pt.audio.paused) {
        this._fadeTo(pt, 0, durationMs, () => {
          if (!isStillActive()) {
            pt.audio.pause();
            try {
              pt.audio.currentTime = 0;
            } catch {}
          }
        });
      }
    },

    _fadeInLobbyKey(key, durationMs, resetTime, volOverride) {
      if (!this.tracks || !key || this.muted) return;
      const s = this._getAudioSettings();
      const targetVol = typeof volOverride === "number" ? volOverride : this.LOBBY_VOL;
      if (key === "__default__") {
        if (this.tracks.lobby.useSynth) {
          if (this.unlocked) {
            SynthBgmEngine.ensureContext();
            SynthBgmEngine.setVolumes(s.bgmVolume / 100, s.sfxVolume / 100, this.muted);
            SynthBgmEngine.startLobby(targetVol, durationMs);
          }
        } else {
          this._startTrackWithFade(this.tracks.lobby, targetVol, durationMs, false);
        }
        return;
      }
      const pt = this._getOrCreatePageTrack(key);
      if (pt.failed) {
        this._fallbackFromFailedPageTrack(key);
        return;
      }
      this._startTrackWithFade(pt, targetVol, durationMs, !!resetTime);
    },

    _resolveCatalogKeyIfAvailable(rawKey) {
      if (!rawKey) return null;
      if (rawKey === "__default__" || rawKey === "__battle_prep__") return rawKey;
      if (rawKey === "__battle_climax__") {
        return this._hasBattleClimaxTrack() ? rawKey : null;
      }
      const normUrl = this._normalizeBgmUrl(rawKey);
      if (!normUrl || this.failedPageBgms.has(normUrl)) return null;
      if (Array.isArray(this.availableBgmFiles)) {
        const cleanFile = normUrl.replace(/^\.?\/?assets\/bgm\//i, "").replace(/\?.*$/, "");
        const stem = cleanFile.replace(/\.[^.]+$/, "").toLowerCase();
        const exact = this.availableBgmFiles.find((f) => f.toLowerCase() === cleanFile.toLowerCase());
        const byStem =
          exact ||
          this.availableBgmFiles.find((f) => f.replace(/\.[^.]+$/, "").toLowerCase() === stem);
        if (!byStem) return null;
        const matchedUrl = `./assets/bgm/${byStem}`;
        return this.failedPageBgms.has(matchedUrl) ? null : matchedUrl;
      }
      return normUrl;
    },

    _getAvailableBgmEntries(mode) {
      const catalog =
        global.AudioManager && Array.isArray(global.AudioManager.BGM_TRACK_CATALOG)
          ? global.AudioManager.BGM_TRACK_CATALOG
          : [{ key: "__default__", name: "百鬼图鉴 · 和风原韵", kind: "lobby" }];

      const entries = [];
      const seenKeys = new Set();

      const pushIfValid = (item) => {
        const resolved = this._resolveCatalogKeyIfAvailable(item.key);
        if (!resolved || seenKeys.has(resolved)) return;
        seenKeys.add(resolved);
        entries.push({ key: resolved, name: item.name, kind: item.kind });
      };

      if (mode === "battle") {
        catalog.filter((it) => it.kind === "battle").forEach(pushIfValid);
      }
      catalog.filter((it) => it.kind === "lobby").forEach(pushIfValid);

      // 动态兼容用户在 assets/bgm/ 新放入的其余非战斗音频文件
      if (Array.isArray(this.availableBgmFiles)) {
        this.availableBgmFiles.forEach((fname) => {
          if (/^battle_(phase1|climax)\./i.test(fname)) return;
          const url = `./assets/bgm/${fname}`;
          if (seenKeys.has(url) || this.failedPageBgms.has(url)) return;
          seenKeys.add(url);
          const cleanLabel = fname.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ");
          entries.push({ key: url, name: `自定义曲目 · ${cleanLabel}`, kind: "lobby" });
        });
      }
      return entries;
    },

    _getTrackDisplayName(key) {
      if (!key) return "跟随页面";
      const catalog =
        global.AudioManager && Array.isArray(global.AudioManager.BGM_TRACK_CATALOG)
          ? global.AudioManager.BGM_TRACK_CATALOG
          : [];
      const norm = key.startsWith("__") ? key : this._normalizeBgmUrl(key);
      const found = catalog.find((it) => {
        if (it.key === norm || it.key === key) return true;
        if (!it.key.startsWith("__") && norm && !norm.startsWith("__")) {
          const s1 = it.key.replace(/^\.?\/?assets\/bgm\//i, "").replace(/\.[^.]+$/, "").toLowerCase();
          const s2 = norm.replace(/^\.?\/?assets\/bgm\//i, "").replace(/\.[^.]+$/, "").toLowerCase();
          return s1 === s2;
        }
        return false;
      });
      if (found) return found.name;
      if (key === "__default__") return "百鬼图鉴 · 和风原韵";
      const base = String(key).split("/").pop() || key;
      return base.replace(/\?.*$/, "").replace(/\.[^.]+$/, "");
    },

    _getCurrentTrackLabel() {
      if (this.currentMode === "battle") {
        if (this.battleManualKey) {
          return this._getTrackDisplayName(this.battleManualKey);
        }
        if (this.battlePhase === "climax" && this._hasBattleClimaxTrack()) {
          return this._getTrackDisplayName("__battle_climax__");
        }
        return this._getTrackDisplayName("__battle_prep__");
      }
      return this._getTrackDisplayName(this.activeLobbyKey || "__default__");
    },

    _syncTrackNameLabels(flash, customLabel) {
      const label = customLabel || this._getCurrentTrackLabel();
      document.querySelectorAll("[data-audio-track-name]").forEach((el) => {
        el.textContent = label;
        el.title = `当前背景音乐：${label}`;
      });
      if (flash) {
        if (this._trackFlashTimer) {
          clearTimeout(this._trackFlashTimer);
          this._trackFlashTimer = null;
        }
        const rows = document.querySelectorAll("[data-audio-track-now]");
        rows.forEach((row) => {
          row.classList.remove("is-flash");
          void row.offsetWidth;
          row.classList.add("is-flash");
        });
        this._trackFlashTimer = setTimeout(() => {
          this._trackFlashTimer = null;
          document.querySelectorAll("[data-audio-track-now]").forEach((row) => {
            row.classList.remove("is-flash");
          });
        }, 1600);
      }
    },

    _resolveDesiredLobbyKey(tabName) {
      if (this.manualOverride && this.manualBgmKey) {
        const resolvedManual = this._resolveCatalogKeyIfAvailable(this.manualBgmKey);
        if (resolvedManual) return resolvedManual;
        // 手动选中的曲目文件失效或缺失：仅在内存中重置覆盖状态并回退至页面默认曲
        this.manualOverride = false;
        this.manualBgmKey = null;
      }
      return this._resolveTabBgmKey(tabName);
    },

    /** 点击「更换背景音乐」：在可用曲目列表中循环切歌（0.5s 平滑 Crossfade），仅当前会话内存生效（不写入 localStorage） */
    cycleBgm() {
      this.init();
      this.unlocked = true;
      const mode = this.currentMode === "battle" ? "battle" : "lobby";
      const entries = this._getAvailableBgmEntries(mode);
      if (!entries.length) return;

      if (mode === "battle") {
        const curKey =
          this.battleManualKey ||
          (this.battlePhase === "climax" && this._hasBattleClimaxTrack()
            ? "__battle_climax__"
            : "__battle_prep__");
        const curIdx = entries.findIndex((e) => e.key === curKey);
        const next = entries[(curIdx + 1) % entries.length];
        if (!next || next.key === curKey) return;

        const prevManual = this.battleManualKey;
        const targetVol = this.battleDucked ? this.DUCK_VOL : this.BATTLE_VOL;
        const prepVol = this.battleDucked ? this.DUCK_VOL : this.BATTLE_PREP_VOL;

        if (next.key === "__battle_prep__" || next.key === "__battle_climax__") {
          this.battleManualKey = null;
          if (prevManual) this._fadeOutLobbyKey(prevManual, this.TAB_FADE_MS);
          const toClimax = next.key === "__battle_climax__" && this._hasBattleClimaxTrack();
          this.battlePhase = toClimax ? "climax" : "prep";
          const outTrack = toClimax ? this.tracks.battle : this.tracks.battleClimax;
          const inTrack = toClimax ? this.tracks.battleClimax : this.tracks.battle;
          this._stopBattleTrack(
            outTrack,
            this.TAB_FADE_MS,
            () => this.currentMode !== "battle" || this.battlePhase !== (toClimax ? "prep" : "climax")
          );
          if (!this.muted && inTrack) {
            if (inTrack.useSynth) {
              const s = this._getAudioSettings();
              this.unlocked = true;
              SynthBgmEngine.ensureContext();
              SynthBgmEngine.setVolumes(s.bgmVolume / 100, s.sfxVolume / 100, false);
              SynthBgmEngine.startBattle(toClimax ? targetVol : prepVol, this.TAB_FADE_MS, true);
            } else {
              this._startTrackWithFade(inTrack, toClimax ? targetVol : prepVol, this.TAB_FADE_MS, true, 0);
            }
          }
        } else {
          this.battleManualKey = next.key;
          if (prevManual && prevManual !== next.key) {
            this._fadeOutLobbyKey(prevManual, this.TAB_FADE_MS);
          }
          if (this.tracks.battle && this.tracks.battle.useSynth) {
            SynthBgmEngine.stopBattle(this.TAB_FADE_MS);
          }
          const stillManual = () => this.currentMode !== "battle" || !!this.battleManualKey;
          this._stopBattleTrack(this.tracks.battle, this.TAB_FADE_MS, stillManual);
          this._stopBattleTrack(this.tracks.battleClimax, this.TAB_FADE_MS, stillManual);
          if (!this.muted) {
            this._fadeInLobbyKey(next.key, this.TAB_FADE_MS, true, targetVol);
          }
        }

        this._syncTrackNameLabels(true, next.name);
        return;
      }

      // 大厅 / 剧情模式手动切歌：仅存当前会话内存（manualOverride = true），绝不写入 localStorage
      const prevKey = this.activeLobbyKey || "__default__";
      const curIdx = entries.findIndex((e) => e.key === prevKey);
      const next = entries[(curIdx + 1) % entries.length];
      if (!next) return;

      this.manualOverride = true;
      this.manualBgmKey = next.key;

      this.activeLobbyKey = next.key;
      if (prevKey !== next.key) {
        this._fadeOutLobbyKey(prevKey, this.TAB_FADE_MS);
      }
      if (!this.muted) {
        this._fadeInLobbyKey(next.key, this.TAB_FADE_MS, next.key !== "__default__");
      }
      this._syncTrackNameLabels(true, next.name);
    },

    _fallbackFromFailedPageTrack(failedSrc) {
      // 若失败曲目正好是用户手动选中的曲目，自动静默跳过并切换下一首可用曲目（0 报错不卡死）
      if (this.currentMode === "battle" && this.battleManualKey === failedSrc) {
        this.battleManualKey = null;
        const fallbackTrack = this._getActiveBattleTrack();
        if (!this.muted && this.unlocked && fallbackTrack && !fallbackTrack.useSynth) {
          this._startTrackWithFade(fallbackTrack, this._getBattleTargetVol(), this.TAB_FADE_MS, false);
        }
        this._syncTrackNameLabels(false);
        return;
      }
      if (this.activeLobbyKey !== failedSrc) return;
      const entries = this._getAvailableBgmEntries("lobby").filter(
        (e) => e.key !== failedSrc
      );
      const fallbackKey = entries.length ? entries[0].key : "__default__";
      this.activeLobbyKey = fallbackKey;
      if (this.manualOverride && this.manualBgmKey === failedSrc) {
        this.manualBgmKey = fallbackKey;
      }
      if (this.currentMode === "lobby" && !this.muted && this.unlocked) {
        this._fadeInLobbyKey(fallbackKey, this.TAB_FADE_MS, false);
      }
      this._syncTrackNameLabels(false);
    },

    /** 进入主线战前/战后剧情：切至「出征主线」专属 BGM（若当前会话已手动切歌则保持手动曲目；若已在播则无缝续播不重头；战后剧情 0.5s 淡出战曲切回） */
    enterStoryBgm() {
      this.init();
      const wasBattle = this.currentMode === "battle";
      const prevBattleManual = this.battleManualKey;
      this.currentMode = "lobby";
      this.battleManualKey = null;
      this.battlePhase = "prep";
      this.battleDucked = false;
      this.currentTab = "campaign";

      if (wasBattle && this.tracks) {
        if (this.tracks.battle && this.tracks.battle.useSynth) {
          SynthBgmEngine.stopBattle(this.TAB_FADE_MS);
        }
        const stillLobby = () => this.currentMode === "lobby";
        this._stopBattleTrack(this.tracks.battle, this.TAB_FADE_MS, stillLobby);
        this._stopBattleTrack(this.tracks.battleClimax, this.TAB_FADE_MS, stillLobby);
      }

      if (!this.manifestReady) return;
      const resolved = this._resolveDesiredLobbyKey("campaign");
      const prevKey = (wasBattle && prevBattleManual) || this.activeLobbyKey || "__default__";
      const targetKey = resolved !== null ? resolved : prevKey || "__default__";
      const alreadyPlaying =
        targetKey === prevKey &&
        ((!wasBattle && this._isLobbyKeyPlaying(targetKey)) ||
          (wasBattle && prevBattleManual === targetKey && this._isLobbyKeyPlaying(targetKey)));
      if (alreadyPlaying) {
        this.activeLobbyKey = targetKey;
        if (wasBattle && !this.muted) {
          this._fadeInLobbyKey(targetKey, this.TAB_FADE_MS, false);
        }
        this._syncTrackNameLabels(false);
        return;
      }

      this.activeLobbyKey = targetKey;
      if (prevKey !== targetKey) {
        this._fadeOutLobbyKey(prevKey, this.TAB_FADE_MS);
      }
      if (!this.muted) {
        this._fadeInLobbyKey(targetKey, this.TAB_FADE_MS, wasBattle && targetKey !== "__default__");
      }
      this._syncTrackNameLabels(false);
    },

    /** 切换顶部导航页签：默认按 PAGE_BGM_MAP 切换各自页面默认乐曲；若当前会话已手动「更换背景音乐」（manualOverride=true）则保持手动曲目不被覆盖 */
    setLobbyTab(tabName) {
      this.init();
      const nextTab = String(tabName || "campaign").trim() || "campaign";
      this.currentTab = nextTab;
      if (this.currentMode !== "lobby" || !this.manifestReady) return;

      const resolved = this._resolveDesiredLobbyKey(nextTab);
      const prevKey = this.activeLobbyKey || "__default__";
      const prevPlaying = this._isLobbyKeyPlaying(prevKey);

      // 缺文件容错：若当前已有背景乐在播，直接保持当前乐曲无缝继续；尚未起播则回退原大厅背景乐
      let targetKey = resolved;
      if (targetKey === null) {
        targetKey = prevPlaying ? prevKey : "__default__";
      }

      // 与当前正在播放的 BGM 相同：无缝续播，绝不重头开始
      if (targetKey === prevKey && prevPlaying) {
        this._syncTrackNameLabels(false);
        return;
      }

      this.activeLobbyKey = targetKey;
      if (prevKey !== targetKey) {
        this._fadeOutLobbyKey(prevKey, this.TAB_FADE_MS);
      }
      if (!this.muted) {
        this._fadeInLobbyKey(targetKey, this.TAB_FADE_MS, prevKey !== targetKey && targetKey !== "__default__");
      }
      this._syncTrackNameLabels(false);
    },

    _applyTrackLiveVolume(track, settingsOverride) {
      if (!track || track.useSynth) return;
      const s = settingsOverride || this._getAudioSettings();
      const isMuted = !!s.isMuted;
      const scale = isMuted ? 0 : Math.max(0, Math.min(1, s.bgmVolume / 100));
      track.audio.muted = isMuted;
      track.audio.volume = Math.max(0, Math.min(1, (track.logicalVol || 0) * scale));
    },

    _syncAllTracksAudioState(settingsOverride) {
      const s = settingsOverride || this._getAudioSettings();
      this.muted = !!s.isMuted;
      if (this.tracks) {
        this._applyTrackLiveVolume(this.tracks.lobby, s);
        this._applyTrackLiveVolume(this.tracks.battle, s);
        this._applyTrackLiveVolume(this.tracks.battleClimax, s);
      }
      Object.keys(this.pageTracks).forEach((k) => {
        this._applyTrackLiveVolume(this.pageTracks[k], s);
      });
      SynthBgmEngine.setVolumes(s.bgmVolume / 100, s.sfxVolume / 100, this.muted);
    },

    _ensureCurrentModeAudioActive(settingsOverride) {
      const s = settingsOverride || this._getAudioSettings();
      if (this.muted || s.bgmVolume <= 0 || !this.tracks || !this.manifestReady) return;
      this.unlocked = true;

      if (this.currentMode === "battle") {
        const battleTrack = this._getActiveBattleTrack();
        const targetVol = this._getBattleTargetVol();
        if (!battleTrack) return;
        if (battleTrack.useSynth) {
          const synthRunning =
            this.battleManualKey === "__default__" ? SynthBgmEngine.lobbyTimer : SynthBgmEngine.battleTimer;
          SynthBgmEngine.ensureContext();
          SynthBgmEngine.setVolumes(s.bgmVolume / 100, s.sfxVolume / 100, false);
          if (!synthRunning) {
            this._triggerCurrentModeAudio(false);
          }
          return;
        }
        battleTrack.audio.muted = false;
        if (battleTrack.audio.paused) {
          this._triggerCurrentModeAudio(false);
        } else {
          if (!battleTrack.fadeRaf && !battleTrack.playPending && (battleTrack.logicalVol || 0) < 0.01) {
            battleTrack.logicalVol = targetVol;
          }
          this._applyTrackLiveVolume(battleTrack, s);
        }
        return;
      }

      // 大厅 / 剧情模式：若目标曲目未播、已暂停或逻辑音量为 0，立即恢复播放并应用最新音量
      const desiredKey = this._resolveDesiredLobbyKey(this.currentTab);
      const targetKey = desiredKey !== null ? desiredKey : this.activeLobbyKey || "__default__";
      if (this.activeLobbyKey !== targetKey) {
        this._fadeOutLobbyKey(this.activeLobbyKey, this.TAB_FADE_MS);
        this.activeLobbyKey = targetKey;
      }

      if (targetKey === "__default__") {
        if (this.tracks.lobby.useSynth) {
          SynthBgmEngine.ensureContext();
          SynthBgmEngine.setVolumes(s.bgmVolume / 100, s.sfxVolume / 100, false);
          if (!SynthBgmEngine.lobbyTimer) {
            this._triggerCurrentModeAudio(false);
          }
        } else {
          const t = this.tracks.lobby;
          t.audio.muted = false;
          if (t.audio.paused) {
            this._triggerCurrentModeAudio(false);
          } else {
            if (!t.fadeRaf && !t.playPending && (t.logicalVol || 0) < 0.01) t.logicalVol = this.LOBBY_VOL;
            this._applyTrackLiveVolume(t, s);
          }
        }
        return;
      }

      const pt = this.pageTracks[targetKey];
      if (!pt || pt.failed || pt.audio.paused) {
        this._triggerCurrentModeAudio(false);
      } else {
        pt.audio.muted = false;
        if (!pt.fadeRaf && !pt.playPending && (pt.logicalVol || 0) < 0.01) {
          pt.logicalVol = this.LOBBY_VOL;
        }
        this._applyTrackLiveVolume(pt, s);
      }
    },

    _onAudioSettingsChanged(settings, reason, meta) {
      const s = settings || this._getAudioSettings();
      const wasMuted = this.muted;
      this._syncAllTracksAudioState(s);
      this._syncMuteButtons(s);

      // 解除静音（含静音态拖动任意滑块至 > 0）或调大背景音时，确保当前场景/当前页签 BGM 立即恢复出声
      const unmutedNow = !this.muted && (wasMuted || !!(meta && meta.unmutedNow));
      if (!this.muted && (unmutedNow || reason === "bgm")) {
        this._ensureCurrentModeAudioActive(s);
      }
    },

    _bindAudioControls() {
      const wraps = document.querySelectorAll(".audio-control-wrap");
      wraps.forEach((wrap) => {
        if (wrap.dataset.audioControlBound === "1") return;
        wrap.dataset.audioControlBound = "1";

        const btn = wrap.querySelector(".bgm-mute-btn");
        const popover = wrap.querySelector(".audio-popover");
        const sliders = wrap.querySelectorAll(".audio-slider");
        const bgmSwitchBtn = wrap.querySelector("[data-bgm-switch]");
        const statusBadge = wrap.querySelector("[data-audio-status]");

        let closeTimer = null;
        let isHovered = false;
        let isDragging = false;

        const cancelClose = () => {
          if (closeTimer) {
            clearTimeout(closeTimer);
            closeTimer = null;
          }
        };

        const openPopover = () => {
          cancelClose();
          wrap.classList.add("is-open");
          if (btn) btn.setAttribute("aria-expanded", "true");
        };

        const scheduleClose = () => {
          cancelClose();
          if (isDragging) return;
          closeTimer = setTimeout(() => {
            closeTimer = null;
            if (!isHovered && !isDragging) {
              wrap.classList.remove("is-open");
              if (btn) btn.setAttribute("aria-expanded", "false");
            }
          }, 180);
        };

        const handleEnter = () => {
          isHovered = true;
          openPopover();
        };

        const handleLeave = () => {
          isHovered = false;
          scheduleClose();
        };

        wrap.addEventListener("mouseenter", handleEnter);
        wrap.addEventListener("mouseleave", handleLeave);
        // 阻止整块音量组件（图标、桥接区与弹窗）的点击/按下冒泡至剧情框等外层容器
        wrap.addEventListener("click", (e) => e.stopPropagation());
        wrap.addEventListener("pointerdown", (e) => e.stopPropagation());
        wrap.addEventListener("mousedown", (e) => e.stopPropagation());

        if (popover) {
          popover.addEventListener("mouseenter", handleEnter);
          // 阻止弹窗内部点击/按下冒泡至外层容器（mouseleave 由外层 wrap 统一感知，避免在按钮与面板间往返移动误触关闭）
          popover.addEventListener("click", (e) => e.stopPropagation());
          popover.addEventListener("pointerdown", (e) => e.stopPropagation());
        }

        if (btn) {
          btn.dataset.bgmBound = "1";
          btn.addEventListener("click", (e) => {
            e.stopPropagation();
            this.toggleMute();
          });
        }

        if (bgmSwitchBtn) {
          bgmSwitchBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            this.cycleBgm();
          });
        }

        if (statusBadge) {
          statusBadge.addEventListener("click", (e) => {
            e.stopPropagation();
            this.toggleMute();
          });
        }

        const endDrag = () => {
          if (!isDragging) return;
          isDragging = false;
          global.__lastAudioDragEndTs = Date.now();
          if (!isHovered) {
            scheduleClose();
          }
        };

        window.addEventListener("pointerup", endDrag);
        window.addEventListener("pointercancel", endDrag);
        window.addEventListener("mouseup", endDrag);
        window.addEventListener("touchend", endDrag);

        sliders.forEach((slider) => {
          const channel = slider.dataset.audioChannel;
          const startDrag = () => {
            isDragging = true;
            openPopover();
            if (global.SfxEngine && typeof global.SfxEngine.unlockAudio === "function") {
              global.SfxEngine.unlockAudio();
            }
          };
          slider.addEventListener("pointerdown", startDrag);
          slider.addEventListener("mousedown", startDrag);
          slider.addEventListener("touchstart", startDrag, { passive: true });
          slider.addEventListener("focus", openPopover);
          slider.addEventListener("blur", () => {
            if (!isHovered && !isDragging) scheduleClose();
          });

          slider.addEventListener("input", () => {
            const val = Number(slider.value);
            if (val > 0 && global.SfxEngine && typeof global.SfxEngine.unlockAudio === "function") {
              global.SfxEngine.unlockAudio();
            }
            if (global.AudioManager) {
              global.AudioManager.setVolume(channel, val);
            }
          });

          // 拖拽结束松手时：兜底同步静音解除与最新音量；若调节音效轨且非静音，播放点击试听
          slider.addEventListener("change", () => {
            const val = Number(slider.value);
            if (global.AudioManager && val > 0 && global.AudioManager.isMuted()) {
              global.AudioManager.setVolume(channel, val);
            }
            if (channel === "sfx" && val > 0 && !this.muted && global.SfxEngine) {
              if (typeof global.SfxEngine.unlockAudio === "function") {
                global.SfxEngine.unlockAudio();
              }
              global.SfxEngine.play("click");
            }
          });
        });
      });

      // 兜底：兼容未包裹在 .audio-control-wrap 中的旧按钮 ID（仅保留游戏内大厅、战斗与剧情入口）
      ["btnBgmMuteLobby", "btnBgmMuteBattle", "btnBgmMuteStory"].forEach((id) => {
        const btn = document.getElementById(id);
        if (btn && !btn.dataset.bgmBound) {
          btn.dataset.bgmBound = "1";
          btn.addEventListener("click", (e) => {
            e.stopPropagation();
            this.toggleMute();
          });
        }
      });
    },

    _syncMuteButtons(settingsOverride) {
      const s = settingsOverride || this._getAudioSettings();
      const isMuted = !!s.isMuted;

      document.querySelectorAll(".audio-control-wrap").forEach((wrap) => {
        const btn = wrap.querySelector(".bgm-mute-btn");
        const sliderList = wrap.querySelector("[data-audio-sliders]");
        const statusBadge = wrap.querySelector("[data-audio-status]");

        if (btn) {
          btn.classList.toggle("is-muted", isMuted);
          btn.setAttribute("aria-pressed", isMuted ? "true" : "false");
          btn.title = isMuted
            ? "当前已静音（点击恢复声音 · 悬停调节三轨音量）"
            : `背景音 ${s.bgmVolume}% · 语音 ${s.voiceVolume}% · 音效 ${s.sfxVolume}%（点击静音）`;
        }
        if (sliderList) {
          sliderList.classList.toggle("is-muted", isMuted);
        }
        if (statusBadge) {
          statusBadge.textContent = isMuted ? "已静音" : "开启";
          statusBadge.classList.toggle("is-muted", isMuted);
        }

        const channelMap = {
          bgm: s.bgmVolume,
          voice: s.voiceVolume,
          sfx: s.sfxVolume,
        };
        Object.keys(channelMap).forEach((ch) => {
          const val = channelMap[ch];
          const input = wrap.querySelector(`.audio-slider[data-audio-channel="${ch}"]`);
          const label = wrap.querySelector(`[data-audio-val="${ch}"]`);
          if (input) {
            if (String(input.value) !== String(val)) {
              input.value = String(val);
            }
            input.style.setProperty("--val", `${val}%`);
          }
          if (label) {
            label.textContent = String(val);
          }
        });
      });
      this._syncTrackNameLabels(false);
    },

    _armTitleUnlock() {
      const titleScreen = document.getElementById("titleScreen");
      if (!titleScreen || titleScreen.dataset.bgmUnlockArmed === "1") return;
      titleScreen.dataset.bgmUnlockArmed = "1";
      titleScreen.addEventListener(
        "click",
        (e) => {
          if (e && e.target && e.target.closest && e.target.closest(".audio-control-wrap")) {
            titleScreen.dataset.bgmUnlockArmed = "0";
            this._armTitleUnlock();
            return;
          }
          titleScreen.dataset.bgmUnlockArmed = "0";
          this.unlocked = true;
          const s = this._getAudioSettings();
          SynthBgmEngine.ensureContext();
          SynthBgmEngine.setVolumes(s.bgmVolume / 100, s.sfxVolume / 100, this.muted);
          if (!this.muted && this.manifestReady) {
            this._triggerCurrentModeAudio(false);
          }
        },
        { once: true }
      );
    },

    _bindAutoplayUnlock() {
      const unlockHandler = (e) => {
        // 若首次点击的是音频控制区，交由 AudioManager 交互处理，不抢跑触发播放
        if (
          e &&
          e.target &&
          e.target.closest &&
          (e.target.closest(".bgm-mute-btn") || e.target.closest(".audio-control-wrap"))
        ) {
          return;
        }
        this.unlocked = true;
        const s = this._getAudioSettings();
        SynthBgmEngine.ensureContext();
        SynthBgmEngine.setVolumes(s.bgmVolume / 100, s.sfxVolume / 100, this.muted);
        window.removeEventListener("pointerdown", unlockHandler, true);
        window.removeEventListener("keydown", unlockHandler, true);
        if (!this.muted && this.manifestReady) {
          this._triggerCurrentModeAudio(false);
        }
      };

      // 封面启动层专用一次性点击解锁（点击封面空白处或「踏入灵界」均立即解锁并平滑淡入大厅 BGM）
      this._armTitleUnlock();

      window.addEventListener("pointerdown", unlockHandler, true);
      window.addEventListener("keydown", unlockHandler, true);
    },

    _playActiveSynth() {
      if (this.muted) return;
      const s = this._getAudioSettings();
      SynthBgmEngine.ensureContext();
      SynthBgmEngine.setVolumes(s.bgmVolume / 100, s.sfxVolume / 100, false);
      if (this.currentMode === "battle") {
        const targetVol = this._getBattleTargetVol();
        SynthBgmEngine.startBattle(targetVol, this.FADE_MS, false);
      } else {
        SynthBgmEngine.startLobby(this.LOBBY_VOL, this.FADE_MS);
      }
    },

    _triggerCurrentModeAudio(resetBattleTime) {
      if (!this.tracks || !this.manifestReady) return;
      const s = this._getAudioSettings();
      if (this.currentMode === "battle") {
        const targetVol = this._getBattleTargetVol();
        if (this.battleManualKey) {
          this._fadeInLobbyKey(this.battleManualKey, this.TAB_FADE_MS, false, targetVol);
          this._syncTrackNameLabels(false);
          return;
        }
        const activeBattle = this._getActiveBattleTrack() || this.tracks.battle;
        const enterDur = resetBattleTime && this.battlePhase !== "climax" ? this.BATTLE_ENTER_FADE_MS : this.FADE_MS;
        const curve = resetBattleTime && this.battlePhase !== "climax" ? "easeIn" : "easeOut";
        if (activeBattle.useSynth) {
          if (this.unlocked) {
            SynthBgmEngine.ensureContext();
            SynthBgmEngine.setVolumes(s.bgmVolume / 100, s.sfxVolume / 100, this.muted);
            SynthBgmEngine.startBattle(targetVol, enterDur, resetBattleTime);
          }
        } else {
          this._startTrackWithFade(activeBattle, targetVol, enterDur, resetBattleTime, undefined, curve);
        }
      } else {
        const resolved = this._resolveDesiredLobbyKey(this.currentTab);
        const targetKey = resolved !== null ? resolved : this.activeLobbyKey || "__default__";
        this.activeLobbyKey = targetKey;
        this._fadeInLobbyKey(targetKey, this.FADE_MS, false);
      }
      this._syncTrackNameLabels(false);
    },

    _ensureSrc(track) {
      if (track.useSynth) return false;
      if (!track.srcBound) {
        track.srcBound = true;
        track.audio.src = track.src;
      }
      return true;
    },

    _cancelFade(track) {
      if (track && track.fadeRaf) {
        cancelAnimationFrame(track.fadeRaf);
        track.fadeRaf = null;
      }
    },

    _fadeTo(track, endLogicalVol, durationMs, onDone, curve) {
      if (!track) {
        if (onDone) onDone();
        return;
      }
      this._cancelFade(track);
      const clampedEnd = Math.max(0, Math.min(1, endLogicalVol));
      track.desiredVol = clampedEnd;

      if (track.useSynth) {
        track.logicalVol = clampedEnd;
        if (onDone) onDone();
        return;
      }

      const startVol = typeof track.logicalVol === "number" ? track.logicalVol : 0;
      if (durationMs <= 0 || Math.abs(startVol - clampedEnd) < 0.004) {
        track.logicalVol = clampedEnd;
        this._applyTrackLiveVolume(track);
        if (onDone) onDone();
        return;
      }

      const t0 = performance.now();
      const step = (now) => {
        const p = Math.min(1, (now - t0) / durationMs);
        // "easeIn" 使用感知平方曲线（p^2），贴合人耳对数听觉，进战从无声平滑渐强绝不突兀吓人
        const eased = curve === "easeIn" ? p * p : p * (2 - p);
        track.logicalVol = Math.max(0, Math.min(1, startVol + (clampedEnd - startVol) * eased));
        this._applyTrackLiveVolume(track);
        if (p < 1) {
          track.fadeRaf = requestAnimationFrame(step);
        } else {
          track.fadeRaf = null;
          track.logicalVol = clampedEnd;
          this._applyTrackLiveVolume(track);
          if (onDone) onDone();
        }
      };
      track.fadeRaf = requestAnimationFrame(step);
    },

    _startTrackWithFade(track, targetVol, durationMs, resetTime, startVolOverride, curve) {
      if (!track || track.useSynth || !this.manifestReady) return;
      if (!this._ensureSrc(track)) return;
      track.audio.loop = true;
      track.audio.playbackRate = 1.0;
      track.audio.muted = this.muted;
      track.desiredVol = targetVol;

      if (resetTime) {
        try {
          track.audio.currentTime = 0;
        } catch {}
      }

      const wasPaused = track.audio.paused;
      // 若目标音轨已在正常播放且无需归零进度（例如从封面无缝进入大厅），直接保持连续播放不重头、不打断
      if (!wasPaused && !resetTime && (Math.abs((track.logicalVol || 0) - targetVol) < 0.01 || track.fadeRaf)) {
        this._applyTrackLiveVolume(track);
        return;
      }
      if (wasPaused || typeof startVolOverride === "number") {
        const initVol = typeof startVolOverride === "number" ? Math.max(0, Math.min(1, startVolOverride)) : 0;
        track.logicalVol = initVol;
        this._applyTrackLiveVolume(track);
      }

      try {
        track.playPending = true;
        const playPromise = track.audio.play();
        if (playPromise && typeof playPromise.then === "function") {
          playPromise
            .then(() => {
              track.playPending = false;
              this.unlocked = true;
              this._fadeTo(track, targetVol, durationMs, null, curve);
            })
            .catch((err) => {
              track.playPending = false;
              if (err && err.name === "NotAllowedError") {
                this.unlocked = false;
                this._armTitleUnlock();
              } else if (err && err.name !== "AbortError") {
                if (track.isPageTrack) {
                  track.failed = true;
                  this.failedPageBgms.add(track.src);
                  this._fallbackFromFailedPageTrack(track.src);
                } else {
                  track.useSynth = true;
                  this._syncMuteButtons();
                  if (!this.muted && this.unlocked) this._playActiveSynth();
                }
              }
            });
        } else {
          track.playPending = false;
          this.unlocked = true;
          this._fadeTo(track, targetVol, durationMs, null, curve);
        }
      } catch {
        track.playPending = false;
        if (track.isPageTrack) {
          track.failed = true;
          this.failedPageBgms.add(track.src);
          this._fallbackFromFailedPageTrack(track.src);
        } else {
          track.useSynth = true;
        }
      }
    },

    /** 进入战斗：1.2s 柔和淡出当前剧情/大厅 BGM，并用 3.2s 感知渐强淡入第 1 阶段蓄势战斗曲，避免刚看完剧情进战吓一跳 */
    enterBattle() {
      this.init();
      const wasBattle = this.currentMode === "battle";
      this.currentMode = "battle";
      this.battleManualKey = null;
      this.battlePhase = "prep";
      this.battleDucked = false;

      const { battle, battleClimax } = this.tracks;
      // 柔和淡出当前正在播放的主线/大厅/页签 BGM
      this._fadeOutLobbyKey("__default__", this.BATTLE_LOBBY_OUT_MS);
      Object.keys(this.pageTracks).forEach((k) => {
        this._fadeOutLobbyKey(k, this.BATTLE_LOBBY_OUT_MS);
      });

      // 若此前停留在高潮段（例如点击重开本局），立即淡出并重置高潮轨，让新对局完整重走「蓄势 → 选灵符 → 高潮爆发」
      if (battleClimax) {
        this._stopBattleTrack(
          battleClimax,
          wasBattle ? 360 : 180,
          () => this.currentMode !== "battle" || this.battlePhase !== "climax" || !!this.battleManualKey
        );
      }

      const fadeInMs = wasBattle ? 1600 : this.BATTLE_ENTER_FADE_MS;
      battle.audio.playbackRate = 1.0;
      if (battle.useSynth) {
        if (!this.muted) {
          const s = this._getAudioSettings();
          this.unlocked = true;
          SynthBgmEngine.ensureContext();
          SynthBgmEngine.setVolumes(s.bgmVolume / 100, s.sfxVolume / 100, false);
          SynthBgmEngine.startBattle(this.BATTLE_PREP_VOL, fadeInMs, true);
        }
      } else {
        this._startTrackWithFade(battle, this.BATTLE_PREP_VOL, fadeInMs, true, 0, "easeIn");
        // 延迟 800ms 静默预载高潮段，保证第 1 波结束选完灵符瞬间 0 延迟炸出高潮
        setTimeout(() => {
          if (this.currentMode === "battle") this._preloadBattleClimax();
        }, 800);
      }
      this._syncTrackNameLabels(false);
    },

    /** 弹出「灵符三选一」：柔和压低当前战曲营造蓄力屏息感，并确保高潮段已预加载就绪 */
    enterBattleBuffChoice() {
      this.init();
      if (this.currentMode !== "battle") return;
      this.battleDucked = true;
      this._preloadBattleClimax();
      const active = this._getActiveBattleTrack();
      if (!active) return;
      if (active.useSynth) {
        if (this.battleManualKey === "__default__") {
          SynthBgmEngine.startLobby(this.DUCK_VOL, 260);
        } else {
          SynthBgmEngine.duckBattle(this.DUCK_VOL, true, 260);
        }
      } else {
        this._fadeTo(active, this.DUCK_VOL, 260);
      }
    },

    /** 选完灵符瞬间：首次直接轰然切入高潮段（battle_climax.mp3 强拍起爆）；后续波次从低吟疾速拉回满额燃战 */
    triggerBattleClimax() {
      this.init();
      if (this.currentMode !== "battle") return;
      this.battleDucked = false;

      const { battle, battleClimax } = this.tracks;
      const canClimax = this._hasBattleClimaxTrack();

      if (!this.battleManualKey && this.battlePhase !== "climax" && canClimax) {
        this.battlePhase = "climax";
        // 蓄势段 100ms 利落收束并归零
        this._stopBattleTrack(
          battle,
          100,
          () => this.currentMode !== "battle" || this.battlePhase === "climax" || !!this.battleManualKey
        );
        if (!this.muted) {
          // 紧贴选卡瞬间 0 延迟切入高潮首拍镲片与电吉他爆发（75% 起势 65ms 冲顶，兼顾无爆音与瞬时爆发力）
          battleClimax.audio.playbackRate = 1.0;
          this._startTrackWithFade(
            battleClimax,
            this.BATTLE_VOL,
            65,
            true,
            this.BATTLE_VOL * 0.78
          );
        }
        this._syncTrackNameLabels(false);
        return;
      }

      // 已处于高潮段（第 2/3 次选灵符）、战斗中手动换曲或降级回退：220ms 畅快推回满音量
      const active = this._getActiveBattleTrack();
      if (!active) return;
      const targetVol = this._getBattleTargetVol();
      if (active.useSynth) {
        if (this.battleManualKey === "__default__") {
          SynthBgmEngine.startLobby(targetVol, 220);
        } else {
          SynthBgmEngine.duckBattle(targetVol, false, 220);
        }
      } else if (active.audio.paused && !this.muted) {
        this._startTrackWithFade(active, targetVol, 220, false);
      } else {
        this._fadeTo(active, targetVol, 220);
      }
    },

    /** 战术暂停音量压低（Ducking）：保持比例压低，绝不切断且尊重背景音滑块 */
    setBattlePaused(isPaused) {
      this.init();
      if (this.currentMode !== "battle") return;
      this.battleDucked = !!isPaused;
      const targetVol = this._getBattleTargetVol();
      const active = this._getActiveBattleTrack();
      if (!active) return;
      if (active.useSynth) {
        if (this.battleManualKey === "__default__") {
          SynthBgmEngine.startLobby(targetVol, this.DUCK_MS);
        } else {
          SynthBgmEngine.duckBattle(targetVol, this.battleDucked, this.DUCK_MS);
        }
      } else {
        this._fadeTo(active, targetVol, this.DUCK_MS);
      }
    },

    /** 1x / 2x 切换速度时强制锁回原速 1.0，不跟倍速变调 */
    ensureNormalRate() {
      if (!this.tracks) return;
      this.tracks.battle.audio.playbackRate = 1.0;
      if (this.tracks.battleClimax && this.tracks.battleClimax.audio) {
        this.tracks.battleClimax.audio.playbackRate = 1.0;
      }
      this.tracks.lobby.audio.playbackRate = 1.0;
      Object.keys(this.pageTracks).forEach((k) => {
        const pt = this.pageTracks[k];
        if (pt && pt.audio) pt.audio.playbackRate = 1.0;
      });
    },

    /** 播放和风合成音效（优先走独立 SfxEngine，同步受全局 AudioManager 控制） */
    playSfx(kind) {
      if (this.muted) return;
      if (global.SfxEngine) {
        global.SfxEngine.play(kind);
        return;
      }
      if (!this.unlocked) return;
      const s = this._getAudioSettings();
      if (s.sfxVolume <= 0) return;
      SynthBgmEngine.ensureContext();
      SynthBgmEngine.setVolumes(s.bgmVolume / 100, s.sfxVolume / 100, false);
      SynthBgmEngine.playSfx(kind);
    },

    /** 撤离或结算返回大厅：战斗 BGM（含蓄势段与高潮段）0.8s 淡出并归零进度，恢复当前页签/偏好对应 BGM 淡入 */
    exitToLobby() {
      this.init();
      const wasBattle = this.currentMode === "battle";
      const prevBattleManual = this.battleManualKey;
      this.currentMode = "lobby";
      this.battleManualKey = null;
      this.battlePhase = "prep";
      this.battleDucked = false;

      const { battle, battleClimax } = this.tracks;
      if (battle.useSynth) {
        SynthBgmEngine.stopBattle(this.FADE_MS);
      }
      const stillLobby = () => this.currentMode === "lobby";
      this._stopBattleTrack(battle, this.FADE_MS, stillLobby);
      this._stopBattleTrack(battleClimax, this.FADE_MS, stillLobby);

      const resolved = this._resolveDesiredLobbyKey(this.currentTab);
      const targetKey = resolved !== null ? resolved : this.activeLobbyKey || "__default__";
      this.activeLobbyKey = targetKey;
      if (prevBattleManual && prevBattleManual !== targetKey) {
        this._fadeOutLobbyKey(prevBattleManual, this.FADE_MS);
      }
      if (!this.muted) {
        if (wasBattle || !this._isLobbyKeyPlaying(targetKey)) {
          this._fadeInLobbyKey(targetKey, this.FADE_MS, false);
        }
      }
      this._syncTrackNameLabels(false);
    },

    setMuted(muted) {
      this.init();
      const next = !!muted;
      if (!next && global.SfxEngine && typeof global.SfxEngine.unlockAudio === "function") {
        global.SfxEngine.unlockAudio();
      }
      if (global.AudioManager && typeof global.AudioManager.setMuted === "function") {
        global.AudioManager.setMuted(next);
        return;
      }
      this.muted = next;
      this._onAudioSettingsChanged(this._getAudioSettings(), "mute", { unmutedNow: !next });
    },

    toggleMute() {
      this.init();
      if (this.muted && global.SfxEngine && typeof global.SfxEngine.unlockAudio === "function") {
        global.SfxEngine.unlockAudio();
      }
      if (global.AudioManager && typeof global.AudioManager.toggleMute === "function") {
        global.AudioManager.toggleMute();
        return;
      }
      this.muted = !this.muted;
      this._onAudioSettingsChanged(this._getAudioSettings(), "mute", { unmutedNow: !this.muted });
    },

    getDebugState() {
      if (!this.tracks) return null;
      return {
        mode: this.currentMode,
        battlePhase: this.battlePhase,
        currentTab: this.currentTab,
        activeLobbyKey: this.activeLobbyKey,
        manualOverride: this.manualOverride,
        manualBgmKey: this.manualBgmKey,
        muted: this.muted,
        unlocked: this.unlocked,
        battleDucked: this.battleDucked,
        availableBgmFiles: this.availableBgmFiles,
        synthCtxState: SynthBgmEngine.ctx ? SynthBgmEngine.ctx.state : "none",
        lobbyUsingSynth: this.tracks.lobby.useSynth,
        battleUsingSynth: this.tracks.battle.useSynth,
        battleClimaxReady: this._hasBattleClimaxTrack(),
        lobbySrc: this.tracks.lobby.src,
        battleSrc: this.tracks.battle.src,
        battleClimaxSrc: this.tracks.battleClimax ? this.tracks.battleClimax.src : null,
      };
    },
  };

  global.BgmManager = BgmManager;

  function initTitleAndAmbience() {
    BgmManager.init();
    // 1. 生成轻量纯 CSS 灵力萤火虫粒子节点（pointer-events: none）
    const particleHost = document.getElementById("ambientParticles");
    if (particleHost && !particleHost.dataset.ready) {
      particleHost.dataset.ready = "1";
      const frag = document.createDocumentFragment();
      const count = 22;
      for (let i = 0; i < count; i++) {
        const dot = document.createElement("span");
        dot.className = "spirit-firefly";
        const isCrimson = i % 4 === 0;
        const x = ((i * 37 + 11) % 94) + 3;
        const y = ((i * 29 + 17) % 82) + 18;
        const size = (i % 3) * 1.4 + 2.8;
        const dur = 9 + (i % 6) * 2.2;
        const delay = -((i * 1.7) % 12);
        const drift = (i % 2 === 0 ? 1 : -1) * (16 + (i % 4) * 9);
        const maxOp = isCrimson ? 0.55 : 0.75;

        dot.style.setProperty("--x", `${x}%`);
        dot.style.setProperty("--y", `${y}%`);
        dot.style.setProperty("--size", `${size}px`);
        dot.style.setProperty("--dur", `${dur}s`);
        dot.style.setProperty("--delay", `${delay}s`);
        dot.style.setProperty("--drift", `${drift}px`);
        dot.style.setProperty("--max-opacity", String(maxOp));
        dot.style.setProperty("--color", isCrimson ? "#e05248" : "#e5b567");
        dot.style.setProperty(
          "--glow",
          isCrimson ? "rgba(200, 62, 55, 0.55)" : "rgba(229, 181, 103, 0.5)"
        );
        frag.appendChild(dot);
      }
      particleHost.appendChild(frag);
    }

    // 2. 全屏封面进入 / 点击顶栏 Logo 返回封面
    const titleScreen = document.getElementById("titleScreen");
    const enterBtn = document.getElementById("btnEnterRealm");
    const brandBtn = document.getElementById("brandHomeBtn");

    if (enterBtn && titleScreen && !enterBtn.dataset.bound) {
      enterBtn.dataset.bound = "1";
      enterBtn.addEventListener("click", () => {
        BgmManager.playSfx("click");
        MetaUI.openAuthModal("login");
      });
    }

    MetaUI._ensureAuthModalBindings();
    MetaUI._ensureNewbieGuideBindings();

    if (brandBtn && titleScreen && !brandBtn.dataset.bound) {
      brandBtn.dataset.bound = "1";
      brandBtn.addEventListener("click", () => {
        // 若当前在战斗界面，复用出征主线导航按钮平滑切回大厅（不破坏 main.js 流程）
        const battleView = document.getElementById("battleView");
        if (battleView && !battleView.classList.contains("hidden")) {
          const campaignNav = document.querySelector('.nav-btn[data-tab="campaign"]');
          if (campaignNav) campaignNav.click();
        }
        titleScreen.classList.remove("fade-out");
      });
    }
    // 3. 无尽百鬼左侧背景图优雅降级（若未放入自定义图或加载失败则隐藏，露出暗红渐变底纹）
    const endlessBgImg = document.getElementById("endlessBgImg");
    if (endlessBgImg && !endlessBgImg.dataset.bound) {
      endlessBgImg.dataset.bound = "1";
      endlessBgImg.addEventListener("error", () => {
        endlessBgImg.style.display = "none";
      });
    }
  }

  window.addEventListener("DOMContentLoaded", initTitleAndAmbience);

  const MetaUI = {
    selectedLevelId: 1,
    _previewLevelId: null,
    _displayedLevelId: null,
    _campaignListLeaveBound: false,
    _authModalBound: false,
    _guideModalBound: false,
    _guideActive: false,
    _guideReplayMode: false,
    _guideStep: 1,
    _guideDelayTimer: null,
    _guideTypingTimer: null,
    _guideTransitioning: false,
    _cuisineBound: false,
    _cuisineSubTab: "grocery",
    _awakenArtCache: {},
    _ceremonyTimer: null,
    selectedUnitId: "sayo",
    onStartStoryLevel: null,
    onStartEndless: null,
    _openEnemyKey: null,
    _enemyPinnedByClick: false,
    _enemyHoverShowTimer: null,
    _enemyHoverHideTimer: null,
    _enemyPopoverBound: false,

    _hydrateLazyImg(el) {
      if (!el) return;
      if (!el.getAttribute("src") && el.dataset && el.dataset.src) {
        el.setAttribute("src", el.dataset.src);
      }
    },

    renderAll() {
      initTitleAndAmbience();
      this._ensureEnemyPopoverBindings();
      this.closeEnemyPopover();
      const st = global.ApiClient.state;
      if (!st) return;
      this.renderHeader(st);
      this.renderCampaign(st);
      this.renderEndless(st);
      this.renderUnits(st);
      this.renderMarket(st);
      this.renderCodex();
      this.renderCuisine(st);
    },

    _clearEnemyHoverTimers() {
      if (this._enemyHoverShowTimer) {
        clearTimeout(this._enemyHoverShowTimer);
        this._enemyHoverShowTimer = null;
      }
      if (this._enemyHoverHideTimer) {
        clearTimeout(this._enemyHoverHideTimer);
        this._enemyHoverHideTimer = null;
      }
    },

    _scheduleEnemyHoverHide() {
      if (this._enemyPinnedByClick || !this._openEnemyKey) return;
      if (this._enemyHoverHideTimer) clearTimeout(this._enemyHoverHideTimer);
      this._enemyHoverHideTimer = setTimeout(() => {
        this._enemyHoverHideTimer = null;
        if (!this._enemyPinnedByClick) {
          this.closeEnemyPopover();
        }
      }, 150);
    },

    _ensureEnemyPopoverBindings() {
      if (this._enemyPopoverBound) return;
      this._enemyPopoverBound = true;

      const pop = document.getElementById("campaignEnemyPopover");
      if (pop) {
        pop.addEventListener("mouseenter", () => {
          if (this._enemyHoverHideTimer) {
            clearTimeout(this._enemyHoverHideTimer);
            this._enemyHoverHideTimer = null;
          }
        });
        pop.addEventListener("mouseleave", () => {
          this._scheduleEnemyHoverHide();
        });
      }

      document.addEventListener("click", (e) => {
        if (!this._openEnemyKey) return;
        const p = document.getElementById("campaignEnemyPopover");
        if (p && p.contains(e.target)) return;
        if (e.target && e.target.closest && e.target.closest(".enemy-chip")) return;
        this.closeEnemyPopover();
      });

      global.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && this._openEnemyKey) {
          this.closeEnemyPopover();
        }
      });

      global.addEventListener("resize", () => {
        if (this._openEnemyKey) this.closeEnemyPopover();
      });

      document.querySelectorAll(".nav-btn, #brandHomeBtn").forEach((el) => {
        el.addEventListener("click", () => {
          this.closeEnemyPopover();
          BgmManager.playSfx("click");
        });
      });
    },

    _triggerDetailPortraitBounce() {
      const portrait = document.querySelector("#levelDetailCard .detail-bg-portrait");
      if (!portrait) return;
      portrait.classList.remove("is-breathing", "pop-shake");
      // 强制浏览器同步 reflow，确保切换关卡或重复点击当前关卡都能完整重播 0.35s 弹性回弹动画
      void portrait.offsetWidth;
      portrait.classList.add("pop-shake");
    },

    closeEnemyPopover() {
      this._clearEnemyHoverTimers();
      this._openEnemyKey = null;
      this._enemyPinnedByClick = false;
      const pop = document.getElementById("campaignEnemyPopover");
      if (pop) {
        pop.classList.add("hidden");
        pop.setAttribute("aria-hidden", "true");
      }
      document.querySelectorAll("#levelDetailCard .enemy-chip.active").forEach((chip) => {
        chip.classList.remove("active");
        chip.setAttribute("aria-expanded", "false");
      });
    },

    openEnemyPopover(enemyId, lv, chipEl, options = {}) {
      const fromHover = !!options.fromHover;
      const pop = document.getElementById("campaignEnemyPopover");
      if (!pop || !lv) return;

      if (this._enemyHoverHideTimer) {
        clearTimeout(this._enemyHoverHideTimer);
        this._enemyHoverHideTimer = null;
      }

      const key = `${lv.id}:${enemyId}`;
      const isAlreadySameOpen = this._openEnemyKey === key && !pop.classList.contains("hidden");
      if (isAlreadySameOpen) {
        if (fromHover) return;
        // 若此前是通过悬停打开，点击转为固定展示；若已点击固定，再次点击收起
        if (!this._enemyPinnedByClick) {
          this._enemyPinnedByClick = true;
          return;
        }
        this.closeEnemyPopover();
        return;
      }
      this._enemyPinnedByClick = !fromHover;

      const e = global.GameData.getEnemy(enemyId);
      if (!e) return;

      const isBoss = e.id === "boss_shuten" || (Array.isArray(e.traits) && e.traits.includes("boss"));
      const hpMult = isBoss ? 1.0 : lv.enemyHpMult || 1;
      const atkMult = isBoss ? 1.0 : lv.enemyAtkMult || 1;
      const hpPct = Math.round(hpMult * 100);
      const atkPct = Math.round(atkMult * 100);
      const actualHp = Math.round(e.hp * hpMult);
      const actualAtk = Math.round(e.atk * atkMult);
      const speedTier =
        e.speed >= 0.75 ? "极速" : e.speed >= 0.55 ? "高速" : e.speed >= 0.35 ? "中速" : "缓慢";
      const rangeText = e.range >= 1.5 ? `远程 ${e.range} 格` : "近战";
      const atkRateText = `${(1 / e.atkInterval).toFixed(2)} 次/秒`;

      // 从敌人真实 JSON 配置动态提炼特性标签
      const traitPills = [];
      if (e.chargeMult) {
        traitPills.push(`冲锋首击 ×${e.chargeMult}`);
      }
      if ((e.armor || 0) >= 10) {
        traitPills.push(`重甲减伤 -${e.armor}`);
      }
      if (e.range >= 1.5) {
        traitPills.push(`远程施法 ${e.range} 格`);
      }
      if (e.splitInto && e.splitCount) {
        const sub = global.GameData.getEnemy(e.splitInto);
        traitPills.push(`阵亡分裂 ${e.splitCount}×${sub ? sub.name : e.splitInto}`);
      }
      if (e.slowResist) {
        traitPills.push(`减速抗性 ${Math.round(e.slowResist * 100)}%`);
      }
      if (e.phase2HpRatio) {
        const shieldVal = Math.round((e.phase2Shield || 240) * hpMult);
        const summonCount = e.phase2Summon ? e.phase2Summon.count : 0;
        traitPills.push(
          `半血狂暴：+${shieldVal} 护盾 / 召唤 ${summonCount} 怪`
        );
      }
      if (!traitPills.length) {
        traitPills.push("常规前锋");
      }

      const hpSubText = isBoss
        ? `Boss 保持 100% 基础值：${actualHp}`
        : hpPct === 100
        ? `本关 ${hpPct}% 生效：${actualHp}`
        : `本关 ${hpPct}% 生效：${actualHp}（+${actualHp - e.hp}）`;
      const atkSubText = isBoss
        ? `Boss 100% 基础值 · ${rangeText}`
        : atkPct === 100
        ? `${rangeText} · ${atkRateText}`
        : `本关 ${atkPct}% 生效：${actualAtk} · ${rangeText}`;

      pop.innerHTML = `
        <div class="edp-head">
          <div class="edp-avatar">
            <img src="${e.sprite}" alt="${e.name}" />
          </div>
          <div class="edp-title-wrap">
            <div class="edp-title-row">
              <strong>${e.name}</strong>
              ${e.traits && e.traits.includes("boss") ? `<span class="boss-tag">鬼王 BOSS</span>` : ""}
            </div>
            <div class="edp-sub">击杀回灵 +${e.rewardEnergy} ✨ · 攻频 ${atkRateText}</div>
          </div>
          <button type="button" class="edp-close" id="btnCloseEnemyPop" aria-label="关闭怪物数值">×</button>
        </div>
        <div class="edp-grid">
          <div class="edp-stat">
            <span>基础生命值</span>
            <strong>❤️ ${e.hp}</strong>
            <small>${hpSubText}</small>
          </div>
          <div class="edp-stat">
            <span>基础攻击力</span>
            <strong>⚔️ ${e.atk}</strong>
            <small>${atkSubText}</small>
          </div>
          <div class="edp-stat">
            <span>移动速度</span>
            <strong>💨 ${e.speed.toFixed(2)} 格/秒</strong>
            <small>移速档位：${speedTier}</small>
          </div>
          <div class="edp-stat">
            <span>护甲 / 固定减伤</span>
            <strong>🛡️ ${e.armor || 0}</strong>
            <small>${e.armor > 0 ? `每次受击减免 ${e.armor} 点` : "无护甲减伤"}</small>
          </div>
        </div>
        <div class="edp-traits">
          ${traitPills.map((t) => `<span class="edp-trait-pill">${t}</span>`).join("")}
        </div>
        <div class="edp-desc">${e.desc}</div>
      `;

      // 更新标签选中态
      document.querySelectorAll("#levelDetailCard .enemy-chip").forEach((c) => {
        const isCurrent = c === chipEl;
        c.classList.toggle("active", isCurrent);
        c.setAttribute("aria-expanded", isCurrent ? "true" : "false");
      });

      // 先展示以获取准确尺寸，再精确定位在点击标签上方且保证绝不遮挡「出征此幕」按钮
      pop.classList.remove("hidden", "hide-caret");
      pop.setAttribute("aria-hidden", "false");
      pop.style.left = "0px";
      pop.style.top = "0px";

      const popRect = pop.getBoundingClientRect();
      const chipRect = chipEl.getBoundingClientRect();
      const startBtn = document.getElementById("btnStartStage");
      const startBtnTop = startBtn ? startBtn.getBoundingClientRect().top : global.innerHeight - 60;

      const chipCenterX = chipRect.left + chipRect.width / 2;
      const clampedLeft = Math.max(
        12,
        Math.min(global.innerWidth - popRect.width - 12, chipCenterX - popRect.width / 2)
      );
      const preferredTop = chipRect.top - popRect.height - 10;
      const maxSafeTop = startBtnTop - popRect.height - 12;
      const clampedTop = Math.max(12, Math.min(maxSafeTop, preferredTop));

      const caretX = Math.max(20, Math.min(popRect.width - 20, chipCenterX - clampedLeft));
      pop.style.left = `${Math.round(clampedLeft)}px`;
      pop.style.top = `${Math.round(clampedTop)}px`;
      pop.style.setProperty("--caret-x", `${Math.round(caretX)}px`);
      if (Math.abs(clampedTop + popRect.height - chipRect.top) > 22) {
        pop.classList.add("hide-caret");
      }

      const closeBtn = document.getElementById("btnCloseEnemyPop");
      if (closeBtn) {
        closeBtn.addEventListener("click", (ev) => {
          ev.stopPropagation();
          this.closeEnemyPopover();
        });
      }

      this._openEnemyKey = key;
    },

    _setAuthError(msg) {
      const errEl = document.getElementById("authErrorMsg");
      if (!errEl) return;
      if (!msg) {
        errEl.textContent = "";
        errEl.classList.add("hidden");
      } else {
        errEl.textContent = msg;
        errEl.classList.remove("hidden");
      }
    },

    _resetAuthPasswordVisibility() {
      const modal = document.getElementById("authModal");
      if (!modal) return;
      modal.querySelectorAll(".auth-pass-toggle").forEach((btn) => {
        const targetId = btn.dataset.target;
        const input = targetId ? document.getElementById(targetId) : null;
        if (input) input.type = "password";
        btn.classList.remove("is-visible");
        btn.setAttribute("aria-label", "显示密码");
        btn.setAttribute("title", "显示密码");
        btn.setAttribute("aria-pressed", "false");
      });
    },

    _switchAuthTab(tabName) {
      const loginForm = document.getElementById("authLoginForm");
      const regForm = document.getElementById("authRegisterForm");
      this._resetAuthPasswordVisibility();
      document.querySelectorAll("#authModal .auth-tab").forEach((btn) => {
        const active = btn.dataset.authTab === tabName;
        btn.classList.toggle("active", active);
        btn.setAttribute("aria-selected", active ? "true" : "false");
      });
      if (loginForm) loginForm.classList.toggle("hidden", tabName !== "login");
      if (regForm) regForm.classList.toggle("hidden", tabName !== "register");
      this._setAuthError("");
    },

    openAuthModal(defaultTab = "login") {
      this._ensureAuthModalBindings();
      const modal = document.getElementById("authModal");
      if (!modal) return;

      this._switchAuthTab(defaultTab);
      const loginUser = document.getElementById("authLoginUser");
      const loginPass = document.getElementById("authLoginPass");
      const rememberBox = document.getElementById("authRememberMe");
      const regUser = document.getElementById("authRegUser");
      const regPass = document.getElementById("authRegPass");
      const regPass2 = document.getElementById("authRegPass2");

      if (loginPass) loginPass.value = "";
      if (regUser) regUser.value = "";
      if (regPass) regPass.value = "";
      if (regPass2) regPass2.value = "";

      const remembered = global.AuthManager ? global.AuthManager.getRemembered() : { remember: false, username: "" };
      if (loginUser && rememberBox) {
        if (remembered.remember && remembered.username) {
          loginUser.value = remembered.username;
          rememberBox.checked = true;
        } else {
          loginUser.value = "";
          rememberBox.checked = false;
        }
      }

      modal.classList.remove("hidden");
      modal.setAttribute("aria-hidden", "false");

      setTimeout(() => {
        if (defaultTab === "register" && regUser) {
          regUser.focus();
        } else if (loginUser && loginUser.value && loginPass) {
          loginPass.focus();
        } else if (loginUser) {
          loginUser.focus();
        }
      }, 40);
    },

    closeAuthModal() {
      const modal = document.getElementById("authModal");
      if (!modal) return;
      this._resetAuthPasswordVisibility();
      modal.classList.add("hidden");
      modal.setAttribute("aria-hidden", "true");
      this._setAuthError("");
    },

    async _completeAuthEnter(user, toastMsg, opts = {}) {
      if (global.ApiClient && typeof global.ApiClient.setCurrentUser === "function") {
        await global.ApiClient.setCurrentUser(user);
      }
      this.closeAuthModal();
      const titleScreen = document.getElementById("titleScreen");
      if (titleScreen) titleScreen.classList.add("fade-out");
      this.renderAll();
      // 进入大厅后再空闲预热战斗精灵与战场底图，避免封面首屏抢占带宽
      if (global.GameData && typeof global.GameData.preloadBattleImages === "function") {
        const warmBattle = () => global.GameData.preloadBattleImages();
        if (typeof global.requestIdleCallback === "function") {
          global.requestIdleCallback(warmBattle, { timeout: 1500 });
        } else {
          setTimeout(warmBattle, 600);
        }
      }
      if (toastMsg && global.showToast) {
        global.showToast(toastMsg);
      }
      // 新注册用户 / 首次进入未完成引导时：先正常展示「出征主线」主界面，约 0.5s 后平滑渐暗并由小夜对话引入指南
      const st = global.ApiClient && global.ApiClient.state;
      const needGuide =
        global.AuthManager &&
        typeof global.AuthManager.shouldShowNewbieGuide === "function" &&
        global.AuthManager.shouldShowNewbieGuide(user, st && st.profile, !!(opts && opts.isNewUser));
      if (needGuide) {
        this.openNewbieGuide({ withIntro: true, replayMode: false, delayMs: 500 });
      }
    },

    _clearNewbieGuideTimers() {
      if (this._guideDelayTimer) {
        clearTimeout(this._guideDelayTimer);
        this._guideDelayTimer = null;
      }
      if (this._guideTypingTimer) {
        clearInterval(this._guideTypingTimer);
        this._guideTypingTimer = null;
      }
    },

    _stopGuideIntroVoice() {
      try {
        if (global.SfxEngine && typeof global.SfxEngine.stopAllVoices === "function") {
          global.SfxEngine.stopAllVoices();
        }
      } catch {}
    },

    _ensureNewbieGuideBindings() {
      if (this._guideModalBound) return;
      const overlay = document.getElementById("newbieGuideOverlay");
      if (!overlay) return;
      this._guideModalBound = true;

      // 出征主线右上角常驻「新手指南」回看入口（直达图一，不重复弹小夜对话）
      const reopenBtn = document.getElementById("btnReopenNewbieGuide");
      if (reopenBtn) {
        reopenBtn.addEventListener("click", () => {
          BgmManager.playSfx("click");
          this.openNewbieGuide({ withIntro: false, replayMode: true, delayMs: 0 });
        });
      }

      // 阶段 0：小夜引导对话框任意处 / 「查看指南 →」点击，停止语音并淡出衔接第一张图
      const proceedFromSayoIntro = (ev) => {
        if (ev) {
          ev.preventDefault();
          ev.stopPropagation();
        }
        if (!this._guideActive || this._guideStep !== 0 || this._guideTransitioning) return;
        this._guideTransitioning = true;
        BgmManager.playSfx("click");
        this._clearNewbieGuideTimers();
        this._stopGuideIntroVoice();

        const introEl = document.getElementById("guideSayoIntro");
        if (introEl) introEl.classList.add("is-leaving");
        overlay.classList.remove("is-intro-mode");

        setTimeout(() => {
          if (introEl) {
            introEl.classList.add("hidden");
            introEl.classList.remove("is-leaving");
          }
          this._guideTransitioning = false;
          if (!this._guideActive) return;
          this._showGuideLessonModal(1);
        }, 230);
      };

      const sayoBox = document.getElementById("guideSayoBox");
      const startLessonsBtn = document.getElementById("btnGuideStartLessons");
      if (sayoBox) {
        sayoBox.addEventListener("click", proceedFromSayoIntro);
        sayoBox.addEventListener("keydown", (ev) => {
          if (ev.key === "Enter" || ev.key === " ") {
            proceedFromSayoIntro(ev);
          }
        });
      }
      if (startLessonsBtn) {
        startLessonsBtn.addEventListener("click", proceedFromSayoIntro);
      }

      // 阶段 1 & 2：右下角按钮（式神好感养成 → / 出征主线 →）
      const actionBtn = document.getElementById("btnGuideAction");
      if (actionBtn) {
        actionBtn.addEventListener("click", async () => {
          if (!this._guideActive || this._guideTransitioning) return;
          BgmManager.playSfx("click");
          if (this._guideStep === 1) {
            this._setNewbieGuideStep(2);
          } else {
            await this._completeNewbieGuide();
          }
        });
      }

      // 回看模式专用关闭按钮（首次强制引导时隐藏且不可用）
      const replayCloseBtn = document.getElementById("btnGuideReplayClose");
      if (replayCloseBtn) {
        replayCloseBtn.addEventListener("click", (ev) => {
          ev.stopPropagation();
          if (!this._guideActive || !this._guideReplayMode) return;
          BgmManager.playSfx("click");
          this._closeReplayGuide();
        });
      }

      // 遮罩点击：首次强制引导时阻断关闭并脉冲提示按钮；回看模式点击空白遮罩可关闭
      overlay.addEventListener("click", (ev) => {
        if (!this._guideActive || this._guideTransitioning) return;
        if (this._guideReplayMode && ev.target === overlay) {
          BgmManager.playSfx("click");
          this._closeReplayGuide();
          return;
        }
        if (this._guideStep === 0) {
          const introBtn = document.getElementById("btnGuideStartLessons");
          if (introBtn && !ev.target.closest("#guideSayoBox")) {
            introBtn.classList.remove("is-nudge");
            void introBtn.offsetWidth;
            introBtn.classList.add("is-nudge");
          }
          return;
        }
        if (ev.target === overlay || (ev.target.closest(".guide-stage") && !ev.target.closest("#btnGuideAction"))) {
          if (actionBtn) {
            actionBtn.classList.remove("is-nudge");
            void actionBtn.offsetWidth;
            actionBtn.classList.add("is-nudge");
          }
        }
      });

      // ESC 键：首次强制引导时拦截防跳过；回看模式允许按 ESC 退出
      global.addEventListener(
        "keydown",
        (ev) => {
          if (!this._guideActive || ev.key !== "Escape") return;
          ev.preventDefault();
          ev.stopPropagation();
          if (this._guideReplayMode) {
            BgmManager.playSfx("click");
            this._closeReplayGuide();
          }
        },
        true
      );
    },

    _setNewbieGuideStep(step) {
      this._guideStep = step === 2 ? 2 : 1;
      const img1 = document.getElementById("guideImgLesson1");
      const img2 = document.getElementById("guideImgLesson2");
      const titleEl = document.getElementById("guideStepTitle");
      const counterEl = document.getElementById("guideStepCounter");
      const actionBtn = document.getElementById("btnGuideAction");
      const labelEl = actionBtn ? actionBtn.querySelector(".guide-btn-label") : null;

      if (img1) img1.classList.toggle("is-active", this._guideStep === 1);
      if (img2) img2.classList.toggle("is-active", this._guideStep === 2);
      if (titleEl) {
        titleEl.textContent =
          this._guideStep === 1
            ? "第 1 课：如何部署式神与运用灵力"
            : "第 2 课：式神好感度养成与灵膳商店";
      }
      if (counterEl) {
        counterEl.textContent = `${this._guideStep} / 2`;
      }
      if (actionBtn) {
        const isFinal = this._guideStep === 2;
        actionBtn.classList.toggle("is-final", isFinal);
        actionBtn.setAttribute("aria-label", isFinal ? "开始游戏，出征主线" : "前往第 2 课：式神好感养成");
        actionBtn.title = isFinal ? "开始游戏，前往出征主线" : "点击进入下一课：式神好感养成";
      }
      if (labelEl) {
        labelEl.textContent = this._guideStep === 1 ? "式神好感养成 →" : "开始游戏 →";
      }
    },

    _showGuideLessonModal(step = 1) {
      const overlay = document.getElementById("newbieGuideOverlay");
      const introEl = document.getElementById("guideSayoIntro");
      const dialogWrap = document.getElementById("guideDialogWrap");
      const replayCloseBtn = document.getElementById("btnGuideReplayClose");
      if (!overlay || !dialogWrap) return;

      overlay.classList.remove("is-intro-mode");
      if (introEl) introEl.classList.add("hidden");
      if (replayCloseBtn) replayCloseBtn.classList.toggle("hidden", !this._guideReplayMode);

      this._setNewbieGuideStep(step);
      dialogWrap.classList.remove("hidden", "is-entering");
      void dialogWrap.offsetWidth;
      dialogWrap.classList.add("is-entering");
    },

    _showGuideSayoIntro() {
      const overlay = document.getElementById("newbieGuideOverlay");
      const introEl = document.getElementById("guideSayoIntro");
      const dialogWrap = document.getElementById("guideDialogWrap");
      const textEl = document.getElementById("guideSayoText");
      if (!overlay || !introEl) {
        this._showGuideLessonModal(1);
        return;
      }

      this._guideStep = 0;
      if (dialogWrap) dialogWrap.classList.add("hidden");
      overlay.classList.add("is-intro-mode");
      overlay.classList.remove("hidden", "is-closing");
      overlay.setAttribute("aria-hidden", "false");

      introEl.classList.remove("hidden", "is-leaving");

      // 打字机逐字呈现小夜引导台词（绝不阻塞点击与语音播放）
      const fullLine = "守界人大人，初次接手神社肯定还不熟悉吧？我先带你快速了解一下布阵和灵膳吧！";
      if (textEl) {
        let pos = 0;
        textEl.textContent = "";
        this._clearNewbieGuideTimers();
        this._guideTypingTimer = setInterval(() => {
          pos += 1;
          textEl.textContent = fullLine.slice(0, pos);
          if (pos >= fullLine.length) {
            clearInterval(this._guideTypingTimer);
            this._guideTypingTimer = null;
          }
        }, 26);
      }

      // 同步沿用小夜 VOICEVOX 声线播放引导语音，点击切换时自动停止
      if (global.SfxEngine && typeof global.SfxEngine.playVoiceUrl === "function") {
        global.SfxEngine.playVoiceUrl("assets/audio/guide/sayo_intro.mp3", {
          volume: 0.98,
          priority: 3,
          force: true,
        });
      }
    },

    openNewbieGuide(options = {}) {
      this._ensureNewbieGuideBindings();
      const overlay = document.getElementById("newbieGuideOverlay");
      if (!overlay) return;

      // 按需加载两张教学图（仅在打开新手指南时才请求，绝不在封面首屏抢占带宽）
      this._hydrateLazyImg(document.getElementById("guideImgLesson1"));
      this._hydrateLazyImg(document.getElementById("guideImgLesson2"));

      const withIntro = options.withIntro !== false;
      const replayMode = !!options.replayMode;
      const delayMs = typeof options.delayMs === "number" ? Math.max(0, options.delayMs) : 0;

      this._clearNewbieGuideTimers();
      this._stopGuideIntroVoice();
      this._guideActive = true;
      this._guideReplayMode = replayMode;
      this._guideTransitioning = false;

      // 锁定主界面交互，防止过渡或浏览期间误点主界面按钮
      const appEl = document.getElementById("app");
      if (appEl) {
        appEl.classList.add("is-guide-locked");
        try {
          appEl.inert = true;
        } catch {}
      }

      // 预加载小夜引导语音，消除 0.5s 后出场播音延迟
      if (withIntro && global.SfxEngine && typeof global.SfxEngine.preloadVoiceUrl === "function") {
        global.SfxEngine.preloadVoiceUrl("assets/audio/guide/sayo_intro.mp3");
      }

      const startGuideNow = () => {
        if (!this._guideActive) return;
        if (withIntro) {
          this._showGuideSayoIntro();
        } else {
          overlay.classList.remove("hidden", "is-closing", "is-intro-mode");
          overlay.setAttribute("aria-hidden", "false");
          this._showGuideLessonModal(1);
        }
      };

      if (delayMs > 0) {
        // 先保持「出征主线」主界面清晰可见约 0.5s，随后再平滑渐暗背景并淡入小夜引导对话
        const campaignNav = document.querySelector('.nav-btn[data-tab="campaign"]');
        if (campaignNav && !campaignNav.classList.contains("active")) {
          if (appEl) {
            appEl.classList.remove("is-guide-locked");
            try {
              appEl.inert = false;
            } catch {}
          }
          campaignNav.click();
          if (appEl) {
            appEl.classList.add("is-guide-locked");
            try {
              appEl.inert = true;
            } catch {}
          }
        }
        this._guideDelayTimer = setTimeout(() => {
          this._guideDelayTimer = null;
          startGuideNow();
        }, delayMs);
      } else {
        startGuideNow();
      }
    },

    _closeReplayGuide() {
      this._clearNewbieGuideTimers();
      this._stopGuideIntroVoice();
      this._guideActive = false;
      this._guideReplayMode = false;
      this._guideTransitioning = false;

      const appEl = document.getElementById("app");
      if (appEl) {
        appEl.classList.remove("is-guide-locked");
        try {
          appEl.inert = false;
        } catch {}
      }
      const overlay = document.getElementById("newbieGuideOverlay");
      const dialogWrap = document.getElementById("guideDialogWrap");
      if (overlay) {
        overlay.classList.add("is-closing");
        overlay.setAttribute("aria-hidden", "true");
        setTimeout(() => {
          overlay.classList.add("hidden");
          overlay.classList.remove("is-closing", "is-intro-mode");
          if (dialogWrap) dialogWrap.classList.remove("is-entering");
        }, 280);
      }
    },

    async _completeNewbieGuide() {
      if (!this._guideActive) return;
      if (this._guideReplayMode) {
        this._closeReplayGuide();
        return;
      }
      this._clearNewbieGuideTimers();
      this._stopGuideIntroVoice();
      this._guideActive = false;
      this._guideTransitioning = false;

      // 1. 立即落盘本地缓存（hasCompletedGuide='true'）并上报服务器 guide_completed: true
      if (global.ApiClient && typeof global.ApiClient.completeGuide === "function") {
        await global.ApiClient.completeGuide();
      } else {
        try {
          localStorage.setItem("hasCompletedGuide", "true");
          localStorage.setItem("isNewUser", "false");
        } catch {}
      }

      // 2. 解锁主界面交互并平滑关闭指南遮罩
      const appEl = document.getElementById("app");
      if (appEl) {
        appEl.classList.remove("is-guide-locked");
        try {
          appEl.inert = false;
        } catch {}
      }
      const overlay = document.getElementById("newbieGuideOverlay");
      const dialogWrap = document.getElementById("guideDialogWrap");
      if (overlay) {
        overlay.classList.add("is-closing");
        overlay.setAttribute("aria-hidden", "true");
        setTimeout(() => {
          overlay.classList.add("hidden");
          overlay.classList.remove("is-closing", "is-intro-mode");
          if (dialogWrap) dialogWrap.classList.remove("is-entering");
        }, 280);
      }

      // 3. 顺滑切入「出征主线」并选中高亮第 1 章「托付之夜」
      this.selectedLevelId = 1;
      this._previewLevelId = null;
      const campaignNav = document.querySelector('.nav-btn[data-tab="campaign"]');
      if (campaignNav) campaignNav.click();
      this.renderAll();

      const ch1Card = document.querySelector('#levelList .level-card[data-level-id="1"]');
      const startBtn = document.getElementById("btnStartStage");
      [ch1Card, startBtn].forEach((el) => {
        if (!el) return;
        el.classList.remove("is-guide-highlight");
        void el.offsetWidth;
        el.classList.add("is-guide-highlight");
        setTimeout(() => el.classList.remove("is-guide-highlight"), 3300);
      });
      if (global.showToast) {
        global.showToast("✨ 新手入门已完成！请点击「出征此幕」开启第一幕 · 托付之夜");
      }
    },

    _ensureAuthModalBindings() {
      if (this._authModalBound) return;
      const modal = document.getElementById("authModal");
      if (!modal) return;
      this._authModalBound = true;

      // 页签切换
      modal.querySelectorAll(".auth-tab").forEach((btn) => {
        btn.addEventListener("click", () => {
          BgmManager.playSfx("click");
          this._switchAuthTab(btn.dataset.authTab || "login");
        });
      });

      // 密码输入框右侧小眼睛独立显隐切换（防表单误提交，保留输入框光标聚焦）
      modal.querySelectorAll(".auth-pass-toggle").forEach((btn) => {
        btn.addEventListener("click", (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          const targetId = btn.dataset.target;
          const input = targetId ? document.getElementById(targetId) : null;
          if (!input) return;
          const nextShow = input.type === "password";
          input.type = nextShow ? "text" : "password";
          btn.classList.toggle("is-visible", nextShow);
          const tip = nextShow ? "隐藏密码" : "显示密码";
          btn.setAttribute("aria-label", tip);
          btn.setAttribute("title", tip);
          btn.setAttribute("aria-pressed", nextShow ? "true" : "false");
          BgmManager.playSfx("click");
          try {
            input.focus();
            const end = input.value.length;
            if (typeof input.setSelectionRange === "function") {
              input.setSelectionRange(end, end);
            }
          } catch {}
        });
      });

      // 右上角关闭 & 点击遮罩关闭
      const closeBtn = document.getElementById("btnAuthClose");
      if (closeBtn) {
        closeBtn.addEventListener("click", () => {
          BgmManager.playSfx("click");
          this.closeAuthModal();
        });
      }
      modal.addEventListener("click", (ev) => {
        if (ev.target === modal) {
          BgmManager.playSfx("click");
          this.closeAuthModal();
        }
      });

      // ESC 关闭弹窗
      global.addEventListener("keydown", (ev) => {
        if (ev.key === "Escape" && !modal.classList.contains("hidden")) {
          BgmManager.playSfx("click");
          this.closeAuthModal();
        }
      });

      // 记住我勾选框音效
      const rememberBox = document.getElementById("authRememberMe");
      if (rememberBox) {
        rememberBox.addEventListener("change", () => {
          BgmManager.playSfx("click");
        });
      }

      // 登录表单提交（支持按钮点击与回车快捷登录）
      const loginForm = document.getElementById("authLoginForm");
      if (loginForm) {
        loginForm.addEventListener("submit", async (ev) => {
          ev.preventDefault();
          BgmManager.playSfx("click");
          const username = document.getElementById("authLoginUser").value;
          const password = document.getElementById("authLoginPass").value;
          const remember = !!(rememberBox && rememberBox.checked);
          const res = global.AuthManager.login(username, password, remember);
          if (!res.ok) {
            this._setAuthError(res.error);
            return;
          }
          await this._completeAuthEnter(res.user, `欢迎归来，守界人「${res.user.nickname}」！`, {
            isNewUser: !!res.isNewUser,
          });
        });
      }

      // 注册表单提交
      const regForm = document.getElementById("authRegisterForm");
      if (regForm) {
        regForm.addEventListener("submit", async (ev) => {
          ev.preventDefault();
          BgmManager.playSfx("click");
          const username = document.getElementById("authRegUser").value;
          const password = document.getElementById("authRegPass").value;
          const confirm = document.getElementById("authRegPass2").value;
          const res = global.AuthManager.register(username, password, confirm);
          if (!res.ok) {
            this._setAuthError(res.error);
            return;
          }
          await this._completeAuthEnter(res.user, `契约缔结成功，欢迎「${res.user.nickname}」！`, {
            isNewUser: true,
          });
        });
      }

      // 游客登录快捷入口（沿用默认存档，绝不覆盖已注册账号独立存档）
      const guestBtn = document.getElementById("btnAuthGuest");
      if (guestBtn) {
        guestBtn.addEventListener("click", async () => {
          BgmManager.playSfx("click");
          const res = global.AuthManager.loginAsGuest();
          await this._completeAuthEnter(res.user, "已以「游客」身份踏入灵界");
        });
      }

      // 大厅右上角「切换账号」入口
      const switchBtn = document.getElementById("btnSwitchAccount");
      if (switchBtn) {
        switchBtn.addEventListener("click", () => {
          BgmManager.playSfx("click");
          this.closeEnemyPopover();
          const battleView = document.getElementById("battleView");
          if (battleView && !battleView.classList.contains("hidden")) {
            const campaignNav = document.querySelector('.nav-btn[data-tab="campaign"]');
            if (campaignNav) campaignNav.click();
          }
          const titleScreen = document.getElementById("titleScreen");
          if (titleScreen) titleScreen.classList.remove("fade-out");
          this.openAuthModal("login");
        });
      }
    },

    renderHeader(st) {
      document.getElementById("headerSoul").textContent = String(st.profile.soul);
      const user = global.AuthManager ? global.AuthManager.getCurrentUser() : { isGuest: true, nickname: "游客" };
      const userNameEl = document.getElementById("headerUserName");
      if (userNameEl) {
        userNameEl.textContent = `👤 ${user.isGuest ? "游客" : user.nickname}`;
      }
      const badge = document.getElementById("modeBadge");
      const text = document.getElementById("modeText");
      badge.classList.remove("online", "offline");
      if (st.mode === "backend") {
        badge.classList.add("online");
        text.textContent = "本地后端联调 (可抓包)";
      } else if (!user.isGuest) {
        badge.classList.add("offline");
        text.textContent = "本地账号独立存档";
      } else {
        badge.classList.add("offline");
        text.textContent = "纯前端离线存档";
      }
    },

    renderCampaign(st) {
      const listEl = document.getElementById("levelList");
      const cleared = st.profile.clearedLevels || [];
      const maxUnlocked = Math.min(6, (cleared.length ? Math.max(...cleared) : 0) + 1);

      if (this.selectedLevelId > maxUnlocked) this.selectedLevelId = maxUnlocked;
      this._previewLevelId = null;

      if (!this._campaignListLeaveBound) {
        this._campaignListLeaveBound = true;
        listEl.addEventListener("mouseleave", () => {
          if (this._previewLevelId == null) return;
          this._previewLevelId = null;
          if (this._displayedLevelId !== this.selectedLevelId) {
            this.renderCampaignDetail(global.ApiClient.state, true, this.selectedLevelId);
          }
        });
      }

      listEl.innerHTML = "";
      global.GameData.levelsCfg.levels.forEach((lv, idx) => {
        const isCleared = cleared.includes(lv.id);
        const isLocked = lv.id > maxUnlocked;
        const card = document.createElement("div");
        card.className = "level-card";
        card.dataset.levelId = String(lv.id);
        if (lv.id === this.selectedLevelId) card.classList.add("selected");
        if (isLocked) card.classList.add("locked");

        const stageImgPath = `./assets/stages/act0${lv.id}.webp`;
        card.innerHTML = `
          <div class="level-card-bg" aria-hidden="true">
            <img class="level-card-bg-img" src="${stageImgPath}" alt="" loading="lazy" decoding="async" />
          </div>
          <div class="level-card-scrim" aria-hidden="true"></div>
          <span class="level-act-glyph" aria-hidden="true">${ACT_GLYPHS[idx] || lv.id}</span>
          <div class="level-card-top">
            <span class="level-num">第 ${ACT_GLYPHS[idx] || lv.id} 幕 · ACT 0${lv.id}</span>
            ${
              isCleared
                ? `<span class="clear-tag">已封印</span>`
                : lv.id === 6
                ? `<span class="boss-tag">鬼王 BOSS</span>`
                : isLocked
                ? `<span class="lock-tag">未解锁</span>`
                : `<span class="boss-tag">可出征</span>`
            }
          </div>
          <div class="level-card-body">
            <h3>${lv.name}</h3>
            <p>${lv.subtitle}</p>
            <div class="level-card-footer">
              <span>${lv.waves.length} 波次</span>
              <span>·</span>
              <span>◈ ${lv.rewardSoul}${isCleared ? "" : ` (+${lv.firstClearBonus})`}</span>
            </div>
          </div>
        `;
        // 优雅降级：若自定义关卡插图暂未放入或加载失败，隐藏破图节点并展示暗夜和风 CSS 渐变底纹
        const bgImg = card.querySelector(".level-card-bg-img");
        if (bgImg) {
          bgImg.addEventListener("error", () => {
            bgImg.style.display = "none";
          });
        }
        // 悬停实时预览：移入任意关卡卡片时同步切换右侧详情面板（未解锁关卡仅预览不可锁定/出征）
        card.addEventListener("mouseenter", () => {
          this._previewLevelId = lv.id === this.selectedLevelId ? null : lv.id;
          if (this._displayedLevelId !== lv.id) {
            this.renderCampaignDetail(global.ApiClient.state || st, true, lv.id);
          }
        });

        if (!isLocked) {
          card.addEventListener("click", () => {
            BgmManager.playSfx("click");
            this.closeEnemyPopover();
            const isAlreadyDisplayed = this._displayedLevelId === lv.id;
            this.selectedLevelId = lv.id;
            this._previewLevelId = null;
            listEl.querySelectorAll(".level-card").forEach((c) => {
              c.classList.toggle("selected", Number(c.dataset.levelId) === lv.id);
            });
            if (isAlreadyDisplayed) {
              // 重复点击当前已选中关卡，或点击当前正悬停预览的关卡将其锁定：原地重播右侧立绘弹性回弹（不闪烁卡片 DOM）
              this._triggerDetailPortraitBounce();
            } else {
              this.renderCampaignDetail(global.ApiClient.state || st, true, lv.id);
            }
          });
        }
        listEl.appendChild(card);
      });

      this.renderCampaignDetail(st, false, this.selectedLevelId);
    },

    renderCampaignDetail(st, triggerPortraitBounce = false, levelId = null) {
      const detailEl = document.getElementById("levelDetailCard");
      const cleared = (st && st.profile && st.profile.clearedLevels) || [];
      const maxUnlocked = Math.min(6, (cleared.length ? Math.max(...cleared) : 0) + 1);
      const targetLevelId = levelId != null ? levelId : this.selectedLevelId;
      const lv = global.GameData.getLevel(targetLevelId);
      if (!detailEl || !lv) return;

      this._displayedLevelId = lv.id;
      this.closeEnemyPopover();

      const isLocked = lv.id > maxUnlocked;
      const isFirst = !cleared.includes(lv.id);
      const enemyIds = new Set();
      lv.waves.forEach((w) => w.spawns.forEach((s) => enemyIds.add(s.enemyId)));

      const chipsHtml = Array.from(enemyIds)
        .map((eid) => {
          const e = global.GameData.getEnemy(eid);
          return `
            <button type="button" class="enemy-chip" data-enemy-id="${e.id}" aria-expanded="false" title="悬停或点击查看「${e.name}」详细数值">
              <img src="${e.sprite}" alt="${e.name}" loading="lazy" decoding="async" />
              <span>${e.name}</span>
              <i class="enemy-chip-info" aria-hidden="true">ⓘ</i>
            </button>
          `;
        })
        .join("");

      const unlockCfg = lv.unlockUnit ? global.GameData.getUnit(lv.unlockUnit) : null;
      const bgPortrait = STAGE_FEATURED_PORTRAITS[lv.id] || "assets/portraits/sayo.webp";

      detailEl.innerHTML = `
        <img class="detail-bg-portrait is-breathing" src="${bgPortrait}" alt="" loading="lazy" decoding="async" aria-hidden="true" />
        <div class="detail-content-top">
          <div class="detail-header">
            <span class="level-num">第 ${lv.id} 幕 · 共 ${lv.waves.length} 波次</span>
            <h3>${lv.name}</h3>
            <p style="color:var(--text-muted);font-size:12.5px">${lv.subtitle}</p>
          </div>
          <div class="detail-meta-grid">
            <div class="detail-kv"><span>初始灵力</span><strong>✨ ${lv.startEnergy}</strong></div>
            <div class="detail-kv"><span>通关魂玉</span><strong>◈ ${lv.rewardSoul}${isFirst ? ` (+${lv.firstClearBonus} 首通)` : ""}</strong></div>
            <div class="detail-kv"><span>敌方属性倍率</span><strong>血量 ${Math.round((lv.enemyHpMult || 1) * 100)}% / 攻击 ${Math.round((lv.enemyAtkMult || 1) * 100)}%</strong></div>
            <div class="detail-kv"><span>结界生命</span><strong>⛩️ ${lv.baseLives}</strong></div>
          </div>
          ${
            unlockCfg
              ? `<div class="unlock-banner">本幕剧情收服新式神：<strong>${unlockCfg.name}（${unlockCfg.title}）</strong></div>`
              : ""
          }
          <div style="font-size:11.5px;color:var(--gold);letter-spacing:0.1em">本幕出没百鬼 <span style="color:var(--text-muted);font-size:10.5px;letter-spacing:0">（悬停或点击查看数值）</span></div>
          <div class="enemy-chips">${chipsHtml}</div>
          <div class="detail-tactical-note">
            <strong>守界军策 · 战术指引</strong>
            <span>${STAGE_TACTICAL_TIPS[lv.id] || lv.subtitle}</span>
          </div>
        </div>
        <div class="detail-footer-action">
          <button class="btn btn-crimson btn-lg" style="width:100%${isLocked ? ";opacity:0.5;cursor:not-allowed" : ""}" id="btnStartStage"${isLocked ? " disabled" : ""}>${isLocked ? `未解锁 · 需先通关第 ${lv.id - 1} 幕` : "出征此幕"}</button>
        </div>
      `;

      detailEl.querySelectorAll(".enemy-chip").forEach((chip) => {
        const enemyId = chip.dataset.enemyId;
        chip.addEventListener("click", (e) => {
          e.stopPropagation();
          BgmManager.playSfx("click");
          this._clearEnemyHoverTimers();
          this.openEnemyPopover(enemyId, lv, chip, { fromHover: false });
        });
        chip.addEventListener("mouseenter", () => {
          if (this._enemyHoverHideTimer) {
            clearTimeout(this._enemyHoverHideTimer);
            this._enemyHoverHideTimer = null;
          }
          if (this._enemyHoverShowTimer) {
            clearTimeout(this._enemyHoverShowTimer);
            this._enemyHoverShowTimer = null;
          }
          this._enemyHoverShowTimer = setTimeout(() => {
            this._enemyHoverShowTimer = null;
            this.openEnemyPopover(enemyId, lv, chip, { fromHover: true });
          }, 500);
        });
        chip.addEventListener("mouseleave", () => {
          if (this._enemyHoverShowTimer) {
            clearTimeout(this._enemyHoverShowTimer);
            this._enemyHoverShowTimer = null;
          }
          this._scheduleEnemyHoverHide();
        });
      });

      document.getElementById("btnStartStage").addEventListener("click", () => {
        if (isLocked) return;
        BgmManager.playSfx("click");
        this.closeEnemyPopover();
        if (this.onStartStoryLevel) this.onStartStoryLevel(lv.id);
      });

      if (triggerPortraitBounce) {
        this._triggerDetailPortraitBounce();
        const reduceMotion = global.matchMedia && global.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const contentTop = detailEl.querySelector(".detail-content-top");
        if (!reduceMotion && contentTop && typeof contentTop.animate === "function") {
          contentTop.animate(
            [
              { opacity: 0.72, transform: "translateY(4px)" },
              { opacity: 1, transform: "translateY(0)" },
            ],
            { duration: 200, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
          );
        }
      }
    },

    onEnterEndlessTab() {
      this._hydrateLazyImg(document.getElementById("endlessBgImg"));
    },

    renderEndless(st) {
      const endlessTab = document.getElementById("tab-endless");
      if (endlessTab && endlessTab.classList.contains("active")) {
        this._hydrateLazyImg(document.getElementById("endlessBgImg"));
      }
      const prof = st.profile;
      const unlocked = prof.endlessUnlocked || (prof.clearedLevels || []).includes(6);
      document.getElementById("endlessBestWave").textContent = `${prof.bestEndlessWave || 0} 波`;
      document.getElementById("endlessLockStatus").textContent = unlocked
        ? "已正式解锁"
        : "通关第 6 关或灵市购买通行令";

      // 渲染上半区百鬼阵容展示台（鬼王居中 C 位 + 四只小鬼左右错落，独立悬停呼吸/抖动）
      const yokaiStage = document.getElementById("endlessYokaiStage");
      if (yokaiStage && !yokaiStage.dataset.ready) {
        yokaiStage.dataset.ready = "1";
        const showcaseSlots = [
          { id: "lantern_imp", x: "13%", bottom: "18px", h: "clamp(88px, 13vh, 122px)", z: 3, flip: -1, dur: "4.2s", delay: "-2.1s", floatY: "-6px" },
          { id: "shield_oni", x: "29%", bottom: "10px", h: "clamp(108px, 16vh, 148px)", z: 4, flip: -1, dur: "4.7s", delay: "-1.1s", floatY: "-4px" },
          { id: "boss_shuten", x: "50%", bottom: "22px", h: "clamp(158px, 23vh, 224px)", z: 5, flip: 1, dur: "5.1s", delay: "0s", floatY: "-6px", isBoss: true },
          { id: "fox_mage", x: "71%", bottom: "12px", h: "clamp(108px, 16vh, 146px)", z: 4, flip: 1, dur: "4.5s", delay: "-0.7s", floatY: "-5px" },
          { id: "kamaitachi", x: "87%", bottom: "16px", h: "clamp(94px, 13.8vh, 128px)", z: 3, flip: 1, dur: "3.9s", delay: "-1.8s", floatY: "-6px" },
        ];
        yokaiStage.innerHTML = showcaseSlots
          .map((slot) => {
            const cfg = global.GameData.getEnemy(slot.id);
            if (!cfg) return "";
            const style = [
              `--slot-x:${slot.x}`,
              `--slot-bottom:${slot.bottom}`,
              `--unit-h:${slot.h}`,
              `--slot-z:${slot.z}`,
              `--flip:${slot.flip}`,
              `--idle-dur:${slot.dur}`,
              `--idle-delay:${slot.delay}`,
              `--float-y:${slot.floatY}`,
            ].join(";");
            return `
              <div class="endless-yokai-unit ${slot.isBoss ? "is-boss" : ""}" style="${style}" title="${cfg.name} · ${cfg.desc}">
                <img src="${cfg.sprite}" alt="${cfg.name}" loading="lazy" decoding="async" />
                <span class="endless-yokai-tag">${cfg.name}</span>
              </div>
            `;
          })
          .join("");
      }

      const startBtn = document.getElementById("btnStartEndless");
      startBtn.disabled = !unlocked;
      startBtn.onclick = () => {
        BgmManager.playSfx("click");
        if (this.onStartEndless) this.onStartEndless();
      };

      const previewBtn = document.getElementById("btnPreviewEndless");
      previewBtn.onclick = () => {
        BgmManager.playSfx("click");
        if (this.onStartEndless) this.onStartEndless();
      };

      const lbEl = document.getElementById("endlessLeaderboardList");
      const lb = st.endlessLeaderboard || [];
      if (!lb.length) {
        lbEl.innerHTML = `
          <div class="leaderboard-empty">
            <div class="leaderboard-empty-seal" aria-hidden="true">榜</div>
            <div class="leaderboard-empty-title">虚位以待 · 尚无守界纪录</div>
            <p class="leaderboard-empty-sub">踏入无尽百鬼夜行，击败汹涌妖潮，在此铭刻你的最高波次与击杀战绩。</p>
          </div>`;
      } else {
        lbEl.innerHTML = lb
          .map(
            (r, idx) => `
            <div class="lb-row">
              <span class="lb-rank">#${idx + 1}</span>
              <span>${r.player_name || "守界人"}</span>
              <strong style="color:var(--gold-bright)">${r.waves_cleared} 波</strong>
              <span style="color:var(--text-muted)">${r.kills} 击杀</span>
            </div>`
          )
          .join("");
      }
    },

    _triggerUnitPortraitBounce() {
      const targets = document.querySelectorAll(
        "#unitDetail .unit-portrait-frame img, #unitDetail .unit-detail-bg-portrait"
      );
      targets.forEach((el) => {
        el.classList.remove("is-breathing", "pop-shake");
        void el.offsetWidth;
        el.classList.add("pop-shake");
      });
    },

    _getAwakenConfig(unitId, cfg) {
      return (
        UNIT_AWAKEN_CONFIG[unitId] || {
          artCandidates: [
            `assets/shikigami/${unitId}_3star.png`,
            `assets/portraits/${unitId}_3star.png`,
            `assets/portraits/${unitId}_awaken.png`,
          ],
          title: `3星特解版 · ${cfg ? cfg.title : "觉醒真姿"}`,
          badge: "【3星觉醒 · 终极真姿】",
          theme: "gold",
          accent: "#f59e0b",
          glowRgb: "245, 196, 81",
          emberColors: ["#fef3c7", "#fde047", "#f59e0b"],
        }
      );
    },

    // 无闪烁探测 3★ 专属特绘资源：优先用常规立绘+觉醒滤镜立即渲染，若磁盘存在专属 _3star/_awaken 图则自动无缝切换
    _probeAwakenArt(unitId, candidates, fallbackSrc, onResolved) {
      const cached = this._awakenArtCache[unitId];
      if (cached) {
        if (!cached.isFallback && onResolved) onResolved(cached.src);
        return;
      }
      let idx = 0;
      const tryNext = () => {
        if (!candidates || idx >= candidates.length) {
          this._awakenArtCache[unitId] = { src: fallbackSrc, isFallback: true };
          return;
        }
        const url = candidates[idx++];
        const probe = new Image();
        probe.onload = () => {
          this._awakenArtCache[unitId] = { src: url, isFallback: false };
          if (onResolved) onResolved(url);
        };
        probe.onerror = tryNext;
        probe.src = url;
      };
      tryNext();
    },

    _buildAwakenEmbersHtml(awakenCfg) {
      const colors = awakenCfg.emberColors || ["#ffd56b", "#ff7a18", "#ff3b1f"];
      const parts = [];
      for (let i = 0; i < 14; i++) {
        const left = ((i * 29 + 7) % 92) + 4;
        const size = (i % 3) * 1.6 + 3.2;
        const dur = (3.4 + (i % 5) * 0.9).toFixed(2);
        const delay = (-((i * 0.73) % 4.5)).toFixed(2);
        const drift = (i % 2 === 0 ? 1 : -1) * (12 + (i % 4) * 7);
        const col = colors[i % colors.length];
        parts.push(
          `<span class="awaken-ember" style="--ex:${left}%;--es:${size}px;--edur:${dur}s;--edelay:${delay}s;--edrift:${drift}px;--ecolor:${col}"></span>`
        );
      }
      return parts.join("");
    },

    // 3★ 突破全屏仪式演出：金色/炽火灵气冲击波 + 大字【星级突破 · 觉醒解锁】+ 三颗大金星依次点亮
    _playStar3AwakenCeremony(cfg, awakenCfg) {
      if (this._ceremonyTimer) {
        clearTimeout(this._ceremonyTimer);
        this._ceremonyTimer = null;
      }
      const existing = document.getElementById("awakenCeremonyOverlay");
      if (existing) existing.remove();

      const raysHtml = Array.from({ length: 12 }, (_, i) => {
        const deg = i * 30;
        return `<span class="awaken-ray" style="--ray-deg:${deg}deg;--ray-delay:${(i % 4) * 0.04}s"></span>`;
      }).join("");

      const overlay = document.createElement("div");
      overlay.id = "awakenCeremonyOverlay";
      overlay.className = `awaken-ceremony-overlay theme-${awakenCfg.theme}`;
      overlay.style.setProperty("--awaken-accent", awakenCfg.accent);
      overlay.style.setProperty("--awaken-glow-rgb", awakenCfg.glowRgb);
      overlay.setAttribute("role", "status");
      overlay.setAttribute("aria-live", "polite");
      overlay.innerHTML = `
        <div class="awaken-ceremony-backdrop"></div>
        <div class="awaken-ceremony-stage">
          <div class="awaken-burst-core"></div>
          <div class="awaken-shockwave"></div>
          <div class="awaken-shockwave awaken-shockwave-2"></div>
          <div class="awaken-rays">${raysHtml}</div>
          <div class="awaken-ceremony-banner">
            <div class="awaken-ceremony-kicker">SHIKIGAMI ULTIMATE AWAKENING</div>
            <div class="awaken-ceremony-title">【星级突破 · 觉醒解锁】</div>
            <div class="awaken-ceremony-sub">${cfg.name} · ${awakenCfg.title}</div>
            <div class="awaken-ceremony-stars" aria-label="三星觉醒">
              <span class="ceremony-star" style="--star-delay:0.22s">★</span>
              <span class="ceremony-star" style="--star-delay:0.48s">★</span>
              <span class="ceremony-star" style="--star-delay:0.74s">★</span>
            </div>
            <div class="awaken-ceremony-plaque">${awakenCfg.badge}</div>
          </div>
        </div>
      `;
      document.body.appendChild(overlay);

      this._ceremonyTimer = setTimeout(() => {
        overlay.classList.add("is-fading");
        this._ceremonyTimer = setTimeout(() => {
          overlay.remove();
          this._ceremonyTimer = null;
        }, 420);
      }, 1900);
    },

    onEnterUnitsTab() {
      if (this.selectedUnitId) {
        this._preloadUnitFeedVoices(this.selectedUnitId);
      }
    },

    renderUnits(st) {
      const rosterEl = document.getElementById("unitRoster");
      const prof = st.profile;

      rosterEl.innerHTML = "";
      global.GameData.unitsCfg.units.forEach((u) => {
        const unlocked = prof.unlockedUnits.includes(u.id);
        const uState = prof.units[u.id] || { level: 1, star: 1 };
        const isAwakened = unlocked && uState.star >= 3;
        const item = document.createElement("div");
        item.className = "roster-item";
        item.dataset.unitId = u.id;
        if (u.id === this.selectedUnitId) item.classList.add("selected");
        if (!unlocked) item.classList.add("locked");
        if (isAwakened) item.classList.add("is-awakened");

        const starText = unlocked
          ? isAwakened
            ? `Lv.${uState.level}　<span class="roster-stars is-awakened">★★★</span>`
            : `Lv.${uState.level}　<span class="roster-stars">${"★".repeat(uState.star)}</span>`
          : `第 ${u.unlockLevel} 关收服解锁`;

        item.innerHTML = `
          <img class="roster-avatar ${isAwakened ? "is-awakened" : ""}" src="${u.portrait}" alt="${u.name}" loading="lazy" decoding="async" />
          <div class="roster-info">
            <h4>${u.name} · ${u.roleLabel}</h4>
            <p>${starText}</p>
          </div>
        `;
        item.addEventListener("click", () => {
          BgmManager.playSfx("click");
          const isSame = this.selectedUnitId === u.id;
          this.selectedUnitId = u.id;
          rosterEl.querySelectorAll(".roster-item").forEach((el) => {
            el.classList.toggle("selected", el.dataset.unitId === u.id);
          });
          if (isSame) {
            // 重复点击当前式神：立即重播立绘与右侧背景立绘弹性回弹 + 常驻呼吸
            this._triggerUnitPortraitBounce();
          } else {
            if (global.SfxEngine && typeof global.SfxEngine.stopAllVoices === "function") {
              global.SfxEngine.stopAllVoices();
            }
            this.renderUnitDetail(global.ApiClient.state, true);
          }
        });
        rosterEl.appendChild(item);
      });

      this.renderUnitDetail(st, false);
    },

    // 投喂好感度粒子爱心 / 金光反馈动画（叠加在立绘框之上，不影响点击）
    _spawnFeedHeartBurst(resp) {
      const frame = document.getElementById("unitPortraitFrame");
      if (!frame) return;
      const isBest = resp.feedTier === "best";
      const isLike = resp.feedTier === "like";
      const layer = document.createElement("div");
      layer.className = `feed-burst-layer ${isBest ? "is-crit" : isLike ? "is-like" : ""}`;
      const badgeText = isBest
        ? `❤ +${resp.expGain} 最爱暴击!`
        : isLike
        ? `❤ +${resp.expGain} 喜爱加成!`
        : `❤ +${resp.expGain}`;
      const particleCount = isBest ? 10 : isLike ? 7 : 5;
      const icons = isBest ? ["❤", "✨", "💛", "★"] : isLike ? ["❤", "✨", "💗"] : ["❤", "✨"];
      const particles = Array.from({ length: particleCount }, (_, i) => {
        const px = 18 + ((i * 19 + 7) % 64);
        const py = 34 + ((i * 13 + 5) % 36);
        const dx = ((i % 2 === 0 ? 1 : -1) * (14 + (i % 4) * 9)).toFixed(0);
        const dy = -(36 + (i % 4) * 16);
        const delay = (i * 0.035).toFixed(2);
        const icon = icons[i % icons.length];
        return `<span class="feed-heart-pt" style="--px:${px}%;--py:${py}%;--dx:${dx}px;--dy:${dy}px;--delay:${delay}s">${icon}</span>`;
      }).join("");
      layer.innerHTML = `<div class="feed-float-label">${badgeText}</div>${particles}`;
      frame.appendChild(layer);
      setTimeout(() => layer.remove(), 1180);
    },

    // 预加载当前式神的投喂喜爱/好吃 MP3 语音（纯后台缓存，不阻塞 UI）
    _preloadUnitFeedVoices(unitId) {
      try {
        if (!unitId || !FEED_VOICE_LINES[unitId]) return;
        if (global.SfxEngine && typeof global.SfxEngine.preloadVoiceUrl === "function") {
          FEED_VOICE_MOODS.forEach((mood) => {
            global.SfxEngine.preloadVoiceUrl(`${FEED_VOICE_BASE}${unitId}_${mood}.mp3`);
          });
        }
      } catch {}
    },

    // 投喂「最爱(best)」或「喜欢(like)」料理时按 喜欢 -> 好吃 顺序轮播语音（连续快速投喂立即打断上一句）
    _triggerFeedVoiceFeedback(unitId, feedTier) {
      if (feedTier !== "best" && feedTier !== "like") return null;
      const lines = FEED_VOICE_LINES[unitId];
      if (!lines) return null;
      if (!this._feedVoiceCycleMap) this._feedVoiceCycleMap = {};
      const idx = this._feedVoiceCycleMap[unitId] || 0;
      const mood = FEED_VOICE_MOODS[idx % FEED_VOICE_MOODS.length];
      this._feedVoiceCycleMap[unitId] = (idx + 1) % FEED_VOICE_MOODS.length;

      const audioUrl = `${FEED_VOICE_BASE}${unitId}_${mood}.mp3`;
      if (global.SfxEngine && typeof global.SfxEngine.playVoiceUrl === "function") {
        global.SfxEngine.playVoiceUrl(audioUrl, {
          volume: 1.0,
          priority: 3,
          force: true,
        });
      }
      return {
        mood,
        tier: feedTier,
        text: lines[mood] || "",
      };
    },

    // 在立绘底部铭牌正上方居中弹出上下分层的暗金和风台词气泡（绝不遮挡面部与头发，不阻塞交互）
    _spawnFeedSpeechBubble(feedback) {
      if (!feedback || !feedback.text) return;
      const host =
        document.getElementById("unitPortraitStage") ||
        document.getElementById("unitPortraitFrame");
      if (!host) return;
      if (this._feedBubbleTimer) {
        clearTimeout(this._feedBubbleTimer);
        this._feedBubbleTimer = null;
      }
      host.querySelectorAll(".feed-speech-bubble").forEach((el) => el.remove());

      const bubble = document.createElement("div");
      const tierCls =
        feedback.tier === "best"
          ? "is-best"
          : feedback.tier === "like"
          ? "is-like"
          : "is-normal";
      const moodTag =
        feedback.tier === "best"
          ? feedback.mood === "delicious"
            ? "最爱 · 绝赞"
            : "最爱 · 心仪"
          : feedback.tier === "like"
          ? feedback.mood === "delicious"
            ? "美味 · 喜欢"
            : "合口 · 喜欢"
          : "普通";
      bubble.className = `feed-speech-bubble ${tierCls}`;
      bubble.innerHTML = `<span class="feed-bubble-tag">${moodTag}</span><span class="feed-bubble-text">${feedback.text}</span>`;
      host.appendChild(bubble);

      this._feedBubbleTimer = setTimeout(() => {
        bubble.classList.add("is-fading");
        setTimeout(() => bubble.remove(), 320);
        this._feedBubbleTimer = null;
      }, 2500);
    },

    renderUnitDetail(st, triggerPortraitBounce = false) {
      const detailEl = document.getElementById("unitDetail");
      if (!detailEl || !st) return;
      const prof = st.profile;
      const cfg = global.GameData.getUnit(this.selectedUnitId);
      const unlocked = prof.unlockedUnits.includes(cfg.id);
      const uState = prof.units[cfg.id] || { level: 1, star: 1 };
      const aff = (prof.affection && prof.affection[cfg.id]) || { level: uState.level || 1, exp: 0 };
      const expNeed = global.CuisineData ? global.CuisineData.getExpNeed(aff.level) : 0;
      const expPct = aff.level >= 10 ? 100 : expNeed > 0 ? Math.min(100, Math.round((aff.exp / expNeed) * 100)) : 0;
      const pref = (global.CuisineData && global.CuisineData.UNIT_PREFS[cfg.id]) || {};
      const bestIds = Array.isArray(pref.bestIds) && pref.bestIds.length ? pref.bestIds : pref.best ? [pref.best] : [];
      const likeIds = Array.isArray(pref.likeIds) && pref.likeIds.length ? pref.likeIds : pref.like ? [pref.like] : [];
      const bestItems = global.CuisineData
        ? bestIds.map((id) => global.CuisineData.getItem(id)).filter(Boolean)
        : [];
      const likeItems = global.CuisineData
        ? likeIds.map((id) => global.CuisineData.getItem(id)).filter(Boolean)
        : [];
      const inventory = prof.inventory || {};

      const isAwakened = unlocked && uState.star >= 3;
      const awakenCfg = this._getAwakenConfig(cfg.id, cfg);
      const stats = global.GameData.computeUnitStats(cfg.id, uState, 1);
      const starCost = uState.star < 3 ? global.GameData.getStarUpCost(uState.star) : 0;

      // 切换详情面板 3★ 觉醒氛围状态与主题色变量
      detailEl.classList.toggle("is-awakened", isAwakened);
      detailEl.dataset.awakenTheme = isAwakened ? awakenCfg.theme : "";
      if (isAwakened) {
        detailEl.style.setProperty("--awaken-accent", awakenCfg.accent);
        detailEl.style.setProperty("--awaken-glow-rgb", awakenCfg.glowRgb);
      } else {
        detailEl.style.removeProperty("--awaken-accent");
        detailEl.style.removeProperty("--awaken-glow-rgb");
      }

      const cachedArt = isAwakened ? this._awakenArtCache[cfg.id] : null;
      const portraitSrc = isAwakened && cachedArt ? cachedArt.src : cfg.portrait;
      const useFallbackFilter = isAwakened && (!cachedArt || cachedArt.isFallback);

      const starsHtml = ["1", "2", "3"]
        .map((s) => {
          const sCfg = cfg.stars[s];
          const ok = unlocked && uState.star >= Number(s);
          const isStar3Gold = s === "3" && ok;
          return `
            <div class="star-item ${ok ? "unlocked" : ""} ${isStar3Gold ? "is-star3-awakened" : ""}">
              <div class="star-item-copy">
                <div><strong class="${isStar3Gold ? "star3-title-gold" : ""}" style="${isStar3Gold ? "" : "color:var(--gold-bright)"}">${"★".repeat(Number(s))} ${sCfg.name}</strong> — <span class="${isStar3Gold ? "star3-desc-gold" : ""}">${sCfg.desc}</span></div>
                <div class="star-lore">${ok ? sCfg.lore : "（升星突破后解锁羁绊语录）"}</div>
              </div>
              <button type="button" class="bond-voice-btn ${ok ? "" : "is-locked"}" data-bond-star="${s}" ${ok ? "" : "disabled"} title="${ok ? `试听 ${cfg.name} ${s}★ 羁绊语录` : "升星突破后解锁语音试听"}" aria-label="${ok ? `试听 ${cfg.name} ${s}星羁绊语音` : "未解锁羁绊语音"}">
                <svg class="bond-voice-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M4.2 9.4H8.2L13.2 5.4V18.6L8.2 14.6H4.2V9.4Z" fill="currentColor" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/>
                  <path class="voice-wave w1" d="M16 9.1C17.3 10.4 17.3 13.6 16 14.9" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/>
                  <path class="voice-wave w2" d="M18.7 6.6C21.1 9 21.1 15 18.7 17.4" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/>
                </svg>
              </button>
            </div>`;
        })
        .join("");

      // 整理背包可投喂成品料理（过滤生食材，禁止直接投喂生材）：最爱 > 喜欢 > 其他成品料理
      const tierRank = { best: 0, like: 1, normal: 2 };
      const ownedFeedables = Object.entries(inventory)
        .filter(([, count]) => count > 0)
        .map(([itemId, count]) => {
          const item = global.CuisineData && global.CuisineData.getItem(itemId);
          if (!item || item.kind !== "dish") return null;
          const info = global.CuisineData.getFeedInfo(cfg.id, itemId);
          return { item, count, info };
        })
        .filter(Boolean)
        .sort((a, b) => (tierRank[a.info.tier] ?? 9) - (tierRank[b.info.tier] ?? 9) || b.info.exp - a.info.exp);

      const canFeed = unlocked && aff.level < 10;
      const feedCardsHtml = ownedFeedables.length
        ? ownedFeedables
            .map(({ item, count, info }) => {
              const badgeHtml =
                info.tier === "best"
                  ? `<span class="feed-badge feed-badge-best">最爱 ↑</span>`
                  : info.tier === "like"
                  ? `<span class="feed-badge feed-badge-like">喜欢</span>`
                  : "";
              return `
                <button type="button" class="feed-item-card is-${info.tier}" data-feed-item="${item.id}" ${!canFeed ? "disabled" : ""} title="点击投喂「${item.name}」：好感度 +${info.exp}（${info.label}）">
                  ${badgeHtml}
                  ${this.renderFoodIcon(item.id, "md")}
                  <span class="feed-item-name">${item.name}</span>
                  <span class="feed-item-meta">+${info.exp}❤ · ×${count}</span>
                </button>`;
            })
            .join("")
        : `<div class="feed-empty-hint">
            <span>暂无可投喂的料理，请前往「灵膳商店 → 料理合成」制作</span>
            <button type="button" class="btn btn-sm btn-gold-outline" id="btnGoCuisineFromUnit">前往料理合成 →</button>
          </div>`;

      const starBtnClass = isAwakened ? "btn btn-awaken-max" : "btn btn-crimson";
      const starBtnText = isAwakened
        ? "★ 已觉醒至 3★ (终极形态)"
        : uState.star >= 3
        ? "已满星 (3★)"
        : `★ 突破至 ${uState.star + 1}★（消耗 ${starCost} 魂玉）`;

      detailEl.innerHTML = `
        <div class="shikigami-detail-bg ${isAwakened ? `is-awakened theme-${awakenCfg.theme}` : ""}" aria-hidden="true">
          ${isAwakened ? `<div class="awaken-bg-aura"></div><div class="awaken-bg-embers">${this._buildAwakenEmbersHtml(awakenCfg)}</div>` : ""}
        </div>
        <img class="unit-detail-bg-portrait is-breathing ${isAwakened ? "is-awakened" : ""} ${useFallbackFilter ? "is-awaken-fallback" : ""}" src="${portraitSrc}" alt="" loading="lazy" decoding="async" aria-hidden="true" />
        <div class="unit-detail-bg-scrim ${isAwakened ? "is-awakened" : ""}" aria-hidden="true"></div>
        <div class="unit-portrait-stage" id="unitPortraitStage">
          <div class="unit-portrait-frame ${isAwakened ? `is-awakened theme-${awakenCfg.theme}` : ""}" id="unitPortraitFrame" title="点击触发立绘弹性呼吸反馈">
            ${isAwakened ? `<div class="awaken-portrait-halo" aria-hidden="true"></div>` : ""}
            <img class="is-breathing ${isAwakened ? "is-awakened" : ""} ${useFallbackFilter ? "is-awaken-fallback" : ""}" src="${portraitSrc}" alt="${cfg.name}" loading="lazy" decoding="async" />
            <div class="unit-origin-badge ${isAwakened ? "is-awaken-plaque" : ""}">${isAwakened ? awakenCfg.badge : cfg.originTag || cfg.title}</div>
          </div>
        </div>
        <div class="unit-info-col">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px">
            <div>
              <h2 style="font-family:var(--font-serif);font-size:22px;color:#fff6dc;letter-spacing:0.06em">${cfg.name} <span class="${isAwakened ? "unit-awaken-title" : ""}" style="${isAwakened ? "" : "font-size:13px;color:var(--gold)"}">${isAwakened ? awakenCfg.title : cfg.title}</span></h2>
              <p style="font-size:12px;color:var(--text-muted)">${unlocked ? `好感等级：Lv.${aff.level} / 10　星级：${isAwakened ? `<span class="detail-stars-awakened">★★★</span>` : "★".repeat(uState.star)}` : `尚未收服（推进至第 ${cfg.unlockLevel} 关剧情收服）`}</p>
            </div>
            <img src="${cfg.sprite}" alt="战场精灵" loading="lazy" decoding="async" class="${isAwakened ? "unit-chibi-awakened" : ""}" style="width:54px;height:54px;object-fit:contain;background:rgba(8,11,20,0.65);border-radius:2px;border:1px solid rgba(229,181,103,0.45);padding:3px" />
          </div>

          <div class="unit-stat-grid">
            <div class="stat-box"><span>部署灵力</span><strong>✨ ${stats.cost}</strong></div>
            <div class="stat-box"><span>基础生命</span><strong>❤️ ${stats.maxHp}</strong></div>
            <div class="stat-box"><span>${cfg.role === "producer" ? "每次聚灵" : "基础攻击"}</span><strong>${cfg.role === "producer" ? `+${stats.energyProduce}✨` : `⚔️ ${stats.atk}`}</strong></div>
            <div class="stat-box"><span>冷却 CD</span><strong>${stats.cooldown}s</strong></div>
            <div class="stat-box"><span>${cfg.role === "producer" ? "聚灵间隔" : "攻击间隔"}</span><strong>${stats.interval.toFixed(2)}s</strong></div>
            <div class="stat-box"><span>基础护甲</span><strong>🛡️ ${stats.armor}</strong></div>
          </div>

          <div style="font-size:11px;color:var(--gold);letter-spacing:0.1em">星级被动与羁绊传记</div>
          <div class="star-list">${starsHtml}</div>

          <!-- ❤ 好感度投喂面板（替代原魂玉直接升级，好感等级直接挂钩式神战斗属性） -->
          <div class="affection-feed-panel">
            <div class="affection-head">
              <div class="affection-lv-group">
                <span class="affection-title">❤ 好感度投喂</span>
                <strong class="affection-lv">Lv.${aff.level} / 10</strong>
                <div class="affection-bar-wrap" title="${aff.level >= 10 ? "好感度已满" : `距下一级还需 ${Math.max(0, expNeed - aff.exp)} 好感`}">
                  <div class="affection-bar-fill" style="width:${expPct}%"></div>
                </div>
                <span class="affection-exp-text">${aff.level >= 10 ? "MAX" : `${aff.exp}/${expNeed}`}</span>
              </div>
              <div class="affection-pref-hint" title="${likeItems.length ? `喜欢：${likeItems.map((it) => it.name).join(" / ")}` : ""}">
                ${
                  bestItems.length
                    ? `<span class="pref-inline-item">最爱：${bestItems
                        .map((it) => `${this.renderFoodIcon(it.id, "xs")}<b>${it.name}</b>`)
                        .join(" / ")}</span>`
                    : ""
                }${likeItems.length ? `<span class="pref-inline-item"> · 喜欢：${likeItems.map((it) => it.name).join("/")}</span>` : ""}
              </div>
            </div>
            <div class="feed-tray">${feedCardsHtml}</div>
          </div>

          <div class="upgrade-bar">
            <button class="${starBtnClass}" id="btnMetaStarUp" ${!unlocked || uState.star >= 3 ? "disabled" : ""}>
              ${starBtnText}
            </button>
            <button type="button" class="btn btn-gold-outline btn-sm" id="btnOpenCuisineTab">🍳 去灵膳商店备餐</button>
          </div>
        </div>
      `;

      // 若达到 3★ 且尚未探测过专属特绘，异步静默探测并在有自定义 _3star/_awaken 图片时无缝替换
      if (isAwakened && !cachedArt) {
        const currentUnitId = cfg.id;
        this._probeAwakenArt(currentUnitId, awakenCfg.artCandidates, cfg.portrait, (resolvedSrc) => {
          if (this.selectedUnitId !== currentUnitId) return;
          detailEl
            .querySelectorAll(".unit-detail-bg-portrait, .unit-portrait-frame img")
            .forEach((imgEl) => {
              imgEl.src = resolvedSrc;
              imgEl.classList.remove("is-awaken-fallback");
            });
        });
      }

      const portraitFrame = document.getElementById("unitPortraitFrame");
      if (portraitFrame) {
        portraitFrame.addEventListener("click", () => {
          BgmManager.playSfx("click");
          this._triggerUnitPortraitBounce();
        });
      }

      // 星级羁绊语录右侧扬声器试听按钮（已解锁播放日语配音 + 金色声波脉冲高亮，自动防重叠）
      detailEl.querySelectorAll(".bond-voice-btn").forEach((btn) => {
        btn.addEventListener("click", (ev) => {
          ev.stopPropagation();
          if (btn.disabled) return;
          const star = btn.dataset.bondStar;
          if (!star || !global.SfxEngine || typeof global.SfxEngine.playVoice !== "function") return;
          detailEl.querySelectorAll(".bond-voice-btn.is-playing").forEach((el) => {
            if (el !== btn) el.classList.remove("is-playing");
          });
          global.SfxEngine.playVoice(cfg.id, `bond_${star}`, {
            onStart: () => {
              btn.classList.add("is-playing");
            },
            onEnd: () => {
              btn.classList.remove("is-playing");
            },
          });
        });
      });

      // 仅在处于「式神养成」页签时后台静默预加载投喂 MP3 语音，避免首屏加载抢占带宽
      const unitsTabEl = document.getElementById("tab-units");
      if (unitsTabEl && unitsTabEl.classList.contains("active")) {
        this._preloadUnitFeedVoices(cfg.id);
      }

      // 点击成品料理卡片进行投喂（兜底校验：禁止投喂生食材，不消耗库存、不加好感）
      const feedDishToUnit = async (itemId) => {
        const item = global.CuisineData && global.CuisineData.getItem(itemId);
        if (!item || item.kind !== "dish") return;
        try {
          const resp = await global.ApiClient.feedUnit(cfg.id, itemId);
          // 投喂「最爱」或「喜欢」料理时立即播放轮播语音（非阻塞、自动打断上一句）；普通料理仅播通用音效
          const feedFeedback = this._triggerFeedVoiceFeedback(cfg.id, resp.feedTier);
          if (resp.leveledUp) {
            BgmManager.playSfx("upgrade");
            global.showToast(`❤ ${cfg.name} 好感度升至 Lv.${resp.newLevel}，战力提升！`);
          } else {
            BgmManager.playSfx("spirit");
            if (resp.feedTier === "best") {
              global.showToast(`✨ ${cfg.name} 超爱「${resp.itemName}」！好感度 +${resp.expGain}（1.6×暴击）`);
            } else if (resp.feedTier === "like") {
              global.showToast(`❤ ${cfg.name} 很喜欢「${resp.itemName}」，好感度 +${resp.expGain}`);
            } else {
              global.showToast(`投喂「${resp.itemName}」，${cfg.name} 好感度 +${resp.expGain}`);
            }
          }
          this.renderAll();
          this._triggerUnitPortraitBounce();
          this._spawnFeedHeartBurst(resp);
          if (feedFeedback) {
            this._spawnFeedSpeechBubble(feedFeedback);
          }
        } catch (err) {
          BgmManager.playSfx("click");
          global.showToast(err.message, true);
        }
      };

      detailEl.querySelectorAll(".feed-item-card").forEach((btn) => {
        btn.addEventListener("click", () => feedDishToUnit(btn.dataset.feedItem));
      });

      const jumpToCuisine = (subTab) => {
        BgmManager.playSfx("click");
        if (subTab) {
          this._cuisineSubTab = subTab;
          this._syncCuisineSubTab();
        }
        const navBtn = document.querySelector('.nav-btn[data-tab="cuisine"]');
        if (navBtn) {
          navBtn.click();
        } else if (typeof this.onEnterCuisineTab === "function") {
          this.onEnterCuisineTab();
        }
      };
      const goCuisineEmpty = document.getElementById("btnGoCuisineFromUnit");
      if (goCuisineEmpty) goCuisineEmpty.addEventListener("click", () => jumpToCuisine("kitchen"));
      const openCuisineBtn = document.getElementById("btnOpenCuisineTab");
      if (openCuisineBtn) openCuisineBtn.addEventListener("click", () => jumpToCuisine());

      document.getElementById("btnMetaStarUp").addEventListener("click", async () => {
        try {
          const resp = await global.ApiClient.starUpUnit(cfg.id);
          if (resp.newStar >= 3) {
            BgmManager.playSfx("awaken_3star");
            if (global.SfxEngine && typeof global.SfxEngine.playVoice === "function") {
              setTimeout(() => global.SfxEngine.playVoice(cfg.id, "awaken"), 240);
            }
            global.showToast(`🔥 ${cfg.name} 完成 3★ 觉醒突破！解锁「${awakenCfg.title}」`);
            this.renderAll();
            this._triggerUnitPortraitBounce();
            this._playStar3AwakenCeremony(cfg, awakenCfg);
          } else {
            BgmManager.playSfx("upgrade");
            global.showToast(`${cfg.name} 突破至 ${resp.newStar}★，解锁新被动与羁绊台词！`);
            this.renderAll();
          }
        } catch (err) {
          global.showToast(err.message, true);
        }
      });

      if (triggerPortraitBounce) {
        this._triggerUnitPortraitBounce();
      }
    },

    renderMarket(st) {
      const shopEl = document.getElementById("shopList");
      const prof = st.profile;
      shopEl.innerHTML = "";

      (st.shopItems || []).forEach((item) => {
        const owned = (prof.shopOwned && prof.shopOwned[item.id]) || 0;
        const maxed = owned >= item.maxCount;
        const row = document.createElement("div");
        row.className = "shop-item";
        row.innerHTML = `
          <div>
            <h4>${item.name} <span style="color:var(--gold);font-size:11px">(${owned}/${item.maxCount})</span></h4>
            <p>${item.desc}</p>
          </div>
          <button class="btn btn-sm btn-gold" ${maxed ? "disabled" : ""}>
            ${maxed ? "已满级" : `◈ ${item.costSoul} 购买`}
          </button>
        `;
        row.querySelector("button").addEventListener("click", async () => {
          try {
            await global.ApiClient.shopBuy(item.id, 1);
            BgmManager.playSfx("upgrade");
            global.showToast(`成功兑换：${item.name}`);
            this.renderAll();
          } catch (err) {
            global.showToast(err.message, true);
          }
        });
        shopEl.appendChild(row);
      });

      const histEl = document.getElementById("battleHistoryList");
      const history = st.history || [];
      if (!history.length) {
        histEl.innerHTML = `<p style="color:var(--text-muted);font-size:12.5px">暂无战报记录，快去出征第一幕吧。</p>`;
      } else {
        histEl.innerHTML = `
          <table class="history-table">
            <thead>
              <tr><th>模式 / 关卡</th><th>结果</th><th>清波数</th><th>击杀</th><th>耗时</th><th>获得魂玉</th></tr>
            </thead>
            <tbody>
              ${history
                .map(
                  (h) => `
                  <tr>
                    <td>${h.mode === "endless" ? "无尽百鬼" : `主线第 ${h.level_id} 幕`}</td>
                    <td style="color:${h.victory ? "#e5b567" : "#fca5a5"}">${h.mode === "endless" ? "冲榜结算" : h.victory ? "胜利" : "失败"}</td>
                    <td>${h.waves_cleared} 波</td>
                    <td>${h.kills}</td>
                    <td>${h.duration_sec}s</td>
                    <td style="color:var(--gold-bright)">+${h.reward_soul} ◈</td>
                  </tr>`
                )
                .join("")}
            </tbody>
          </table>
        `;
      }
    },

    renderCodex() {
      const grid = document.getElementById("codexGrid");
      if (!grid || grid.dataset.rendered === "1") return;
      grid.dataset.rendered = "1";

      // 6 种妖怪专属满幅场景插画位（./assets/codex/<enemy_id>.png，支持随时用 AI 原图直接替换）
      const CODEX_FALLBACK_GRADS = {
        lantern_imp: "radial-gradient(ellipse 72% 78% at 50% 34%, rgba(245, 168, 52, 0.3) 0%, #0d111d 100%)",
        kamaitachi: "radial-gradient(ellipse 74% 76% at 62% 28%, rgba(52, 211, 153, 0.26) 0%, #0d111d 100%)",
        shield_oni: "radial-gradient(ellipse 70% 76% at 50% 34%, rgba(56, 189, 248, 0.24) 0%, #0c0f19 100%)",
        fox_mage: "radial-gradient(ellipse 74% 76% at 55% 32%, rgba(168, 85, 247, 0.3) 0%, #0d111d 100%)",
        shadow_puppet: "radial-gradient(ellipse 74% 76% at 50% 34%, rgba(99, 102, 241, 0.28) 0%, #0b0e18 100%)",
        boss_shuten: "radial-gradient(ellipse 78% 82% at 50% 32%, rgba(200, 40, 52, 0.38) 0%, #0d0e18 100%)",
      };

      const enemies = global.GameData.enemiesCfg.enemies.filter((e) => !e.isSummon);
      grid.innerHTML = enemies
        .map((e, idx) => {
          const isBoss = e.id === "boss_shuten" || (e.traits && e.traits.includes("boss"));
          const sceneSrc = `./assets/codex/${e.id}.webp`;
          const fallbackGrad = CODEX_FALLBACK_GRADS[e.id] || CODEX_FALLBACK_GRADS.lantern_imp;
          const breatheDelay = `${-(idx * 0.7).toFixed(1)}s`;
          const cardStyle = `--codex-bg-grad:${fallbackGrad};--breathe-delay:${breatheDelay}`;

          return `
            <div class="codex-card ${isBoss ? "is-boss" : ""}" data-enemy-id="${e.id}" style="${cardStyle}" role="button" tabindex="0">
              <div class="codex-bg-layer" aria-hidden="true">
                <div class="codex-bg-hover">
                  <img class="codex-bg-scene is-breathing" src="${sceneSrc}" alt="" loading="lazy" decoding="async" draggable="false" />
                </div>
              </div>
              <div class="codex-bg-scrim" aria-hidden="true"></div>
              <div class="codex-sprite-wrap">
                <div class="codex-sprite-hover">
                  <img class="codex-sprite is-breathing" src="${e.sprite}" alt="${e.name}" loading="lazy" decoding="async" draggable="false" />
                </div>
              </div>
              <div class="codex-body">
                <h4>${e.name}</h4>
                <p>${e.desc}</p>
                <div class="codex-tags">
                  <span>血量 ${e.hp}</span>
                  <span>护甲 ${e.armor}</span>
                  <span>攻击 ${e.atk}</span>
                  <span>移速 ${e.speed}</span>
                  <span>击杀 +${e.rewardEnergy}✨</span>
                </div>
              </div>
            </div>`;
        })
        .join("");

      // 场景插图优雅降级，防止破图
      grid.querySelectorAll(".codex-bg-scene").forEach((img) => {
        img.addEventListener("error", () => {
          img.style.display = "none";
        });
      });

      // 点击卡片触发 0.3s 弹性抖动回弹（popShake）-> 无缝衔接常驻缓慢呼吸（charBreathe），并维持选中金色流光边框
      // 动画只作用于背景插画 / 怪物头像 <img>；悬停放大由外层 *-hover 容器负责，两者 transform 互不覆盖；
      // 文字与数值所在的 .codex-body 不参与任何动画，保持静止清晰。
      const BOSS_CODEX_VOICE_CYCLE = ["opening", "enrage", "skill", "hit", "defeat"];
      let bossCodexVoiceIdx = 0;
      const triggerCardSelect = (card) => {
        BgmManager.playSfx("click");
        grid.querySelectorAll(".codex-card.selected").forEach((c) => {
          if (c !== card) c.classList.remove("selected");
        });
        card.classList.add("selected");

        const animTargets = card.querySelectorAll(".codex-sprite, .codex-bg-scene");
        animTargets.forEach((el) => {
          el.classList.remove("pop-shake");
          void el.offsetWidth; // 强制回流，保证连续点击时可重复触发
          el.classList.add("pop-shake");
        });

        // 点击鬼王图鉴卡片时循环试听 5 句战斗语音（opening -> enrage -> skill -> hit -> defeat）
        if (
          card.dataset &&
          card.dataset.enemyId === "boss_shuten" &&
          global.SfxEngine &&
          typeof global.SfxEngine.playVoice === "function"
        ) {
          const trigger = BOSS_CODEX_VOICE_CYCLE[bossCodexVoiceIdx % BOSS_CODEX_VOICE_CYCLE.length];
          bossCodexVoiceIdx += 1;
          global.SfxEngine.playVoice("oni_king", trigger, { volume: 1.05, priority: 3, force: true });
        }
      };

      grid.querySelectorAll(".codex-card").forEach((card) => {
        card.addEventListener("click", () => triggerCardSelect(card));
        card.addEventListener("keydown", (ev) => {
          if (ev.key === "Enter" || ev.key === " ") {
            ev.preventDefault();
            triggerCardSelect(card);
          }
        });
      });
    },

    // 通关 / 首通解锁新式神结算彩蛋横幅（金色流光 + 式神小头像徽章）
    renderResultUnlockBanner(unlockEl, unlockedUnitIds, report) {
      if (!unlockEl) return;
      const ids = Array.isArray(unlockedUnitIds) ? unlockedUnitIds.filter(Boolean) : [];
      if (ids.length) {
        const units = ids
          .map((id) => global.GameData && global.GameData.getUnit(id))
          .filter(Boolean);
        if (units.length) {
          const names = units.map((u) => u.name).join("、");
          const avatarsHtml = units
            .map(
              (u) =>
                `<span class="unlock-unit-badge" title="${u.name} · ${u.title || ""}">
                  <img class="unlock-unit-avatar" src="${u.portrait || u.sprite}" alt="${u.name}" />
                </span>`
            )
            .join("");
          unlockEl.className = "unlock-banner is-unit-unlock";
          unlockEl.innerHTML = `
            <div class="unlock-avatars-wrap">${avatarsHtml}</div>
            <div class="unlock-copy">
              <strong class="unlock-main-title">✨ 已解锁新式神：${names}</strong>
              <span class="unlock-sub-hint">已缔结灵契入队 · 可前往「式神养成」编队与投喂</span>
            </div>
          `;
          return;
        }
      }
      if (report && report.mode === "story" && report.victory && report.levelId === 6) {
        unlockEl.className = "unlock-banner";
        unlockEl.textContent = "🔥 主线全通！【无尽百鬼夜行】无限关卡模式已解锁！";
        return;
      }
      unlockEl.className = "unlock-banner hidden";
      unlockEl.innerHTML = "";
    },

    // 灵膳商店小夜看板娘多句台词池与本地 VOICEVOX 语音绑定（走全局 voiceVolume 通道，缺文件静默跳过）
    CUISINE_MASCOT_LINES: {
      welcome: {
        text: "欢迎来到商店。",
        voiceUrl: "assets/voice/shop/welcome.mp3",
      },
      clickPool: [
        {
          text: "主人想要买些什么？",
          voiceUrl: "assets/voice/shop/click_1.mp3",
        },
        {
          text: "今天的灵膳食材很新鲜哦，要多挑几样吗？",
          voiceUrl: "assets/voice/shop/click_2.mp3",
        },
        {
          text: "魂玉足够的话，也可以试试看『料理合成』呢～",
          voiceUrl: "assets/voice/shop/click_3.mp3",
        },
        {
          text: "买完好吃的别忘了送给各位式神，好感会涨得很快哦！",
          voiceUrl: "assets/voice/shop/click_4.mp3",
        },
      ],
      purchaseThanks: [],
    },
    _cuisineMascotClickIdx: -1,
    _cuisineMascotLastClickTs: 0,
    _cuisineMascotFadeTimer: null,
    _cuisineMascotVoicePlaying: false,

    _stopCuisineMascotVoice() {
      this._cuisineMascotVoicePlaying = false;
      try {
        if (global.SfxEngine && typeof global.SfxEngine.stopAllVoices === "function") {
          global.SfxEngine.stopAllVoices();
        }
      } catch {}
    },

    /** 语音播报：必须先停后播、严格绑定全局 voiceVolume 通道与 isMuted 开关、缺文件静默跳过 */
    _playCuisineMascotVoice(voiceUrl) {
      this._stopCuisineMascotVoice();
      if (!voiceUrl) return;
      try {
        const am = global.AudioManager;
        if (am && (am.isMuted() || am.state.voiceVolume <= 0)) return;
        if (global.SfxEngine && typeof global.SfxEngine.playVoiceUrl === "function") {
          this._cuisineMascotVoicePlaying = true;
          global.SfxEngine.playVoiceUrl(voiceUrl, {
            volume: 0.96,
            priority: 2,
            force: true,
            onEnd: () => {
              this._cuisineMascotVoicePlaying = false;
            },
          });
        }
      } catch {}
    },

    _preloadCuisineMascotVoices() {
      try {
        if (!global.SfxEngine || typeof global.SfxEngine.preloadVoiceUrl !== "function") return;
        const lines = this.CUISINE_MASCOT_LINES;
        if (lines.welcome && lines.welcome.voiceUrl) {
          global.SfxEngine.preloadVoiceUrl(lines.welcome.voiceUrl);
        }
        (lines.clickPool || []).forEach((item) => {
          if (item && item.voiceUrl) global.SfxEngine.preloadVoiceUrl(item.voiceUrl);
        });
      } catch {}
    },

    _setCuisineMascotDialogue(lineObj, opts = {}) {
      const bubbleEl = document.getElementById("cuisineMascotBubble");
      const textEl = document.getElementById("cuisineMascotText");
      if (!bubbleEl || !textEl || !lineObj) return;

      if (this._cuisineMascotFadeTimer) {
        clearTimeout(this._cuisineMascotFadeTimer);
        this._cuisineMascotFadeTimer = null;
      }

      if (opts.animateEnter) {
        textEl.classList.remove("is-fading");
        textEl.textContent = lineObj.text;
        bubbleEl.classList.remove("is-entering");
        void bubbleEl.offsetWidth;
        bubbleEl.classList.add("is-entering");
      } else {
        textEl.classList.add("is-fading");
        this._cuisineMascotFadeTimer = setTimeout(() => {
          this._cuisineMascotFadeTimer = null;
          textEl.textContent = lineObj.text;
          textEl.classList.remove("is-fading");
        }, 120);
      }

      this._playCuisineMascotVoice(lineObj.voiceUrl);
    },

    _triggerCuisineMascotBounce() {
      const artWrap = document.getElementById("cuisineMascotArtWrap");
      if (!artWrap) return;
      artWrap.classList.remove("is-bounce");
      void artWrap.offsetWidth;
      artWrap.classList.add("is-bounce");
    },

    /** 进入或切换到「灵膳商店」时调用：显示看板娘并重置播报「欢迎来到商店。」 */
    onEnterCuisineTab() {
      this._bindCuisineControls();
      this._hydrateLazyImg(document.getElementById("cuisineMascotImg"));
      this._preloadCuisineMascotVoices();
      const mascotEl = document.getElementById("cuisineMascot");
      if (mascotEl) {
        mascotEl.classList.add("is-visible");
        mascotEl.setAttribute("aria-hidden", "false");
      }
      this._cuisineMascotClickIdx = -1;
      this._setCuisineMascotDialogue(this.CUISINE_MASCOT_LINES.welcome, { animateEnter: true });
    },

    /** 离开「灵膳商店」时调用：隐藏看板娘并立刻停止在途语音与定时器 */
    onLeaveCuisineTab() {
      const mascotEl = document.getElementById("cuisineMascot");
      if (mascotEl) {
        mascotEl.classList.remove("is-visible");
        mascotEl.setAttribute("aria-hidden", "true");
      }
      if (this._cuisineMascotFadeTimer) {
        clearTimeout(this._cuisineMascotFadeTimer);
        this._cuisineMascotFadeTimer = null;
      }
      if (this._cuisineMascotVoicePlaying) {
        this._stopCuisineMascotVoice();
      }
    },

    _handleCuisineMascotClick() {
      const now = Date.now();
      if (now - (this._cuisineMascotLastClickTs || 0) < 220) return;
      this._cuisineMascotLastClickTs = now;

      BgmManager.playSfx("click");
      this._triggerCuisineMascotBounce();

      const pool = this.CUISINE_MASCOT_LINES.clickPool || [];
      if (!pool.length) return;
      // 首次点击播第 1 句，后续在多句池中按序轮换（不与上一句重复）
      this._cuisineMascotClickIdx = (this._cuisineMascotClickIdx + 1) % pool.length;
      const nextLine = pool[this._cuisineMascotClickIdx];
      this._setCuisineMascotDialogue(nextLine, { animateEnter: false });
    },

    _bindCuisineControls() {
      if (this._cuisineBound) return;
      const tabRoot = document.getElementById("tab-cuisine");
      if (!tabRoot) return;
      this._cuisineBound = true;

      const mascotTrigger = document.getElementById("cuisineMascotTrigger");
      if (mascotTrigger && !mascotTrigger.dataset.mascotBound) {
        mascotTrigger.dataset.mascotBound = "1";
        mascotTrigger.addEventListener("click", () => this._handleCuisineMascotClick());
        mascotTrigger.addEventListener("keydown", (ev) => {
          if (ev.key === "Enter" || ev.key === " ") {
            ev.preventDefault();
            this._handleCuisineMascotClick();
          }
        });
      }

      tabRoot.querySelectorAll(".cuisine-subtab").forEach((btn) => {
        btn.addEventListener("click", () => {
          BgmManager.playSfx("click");
          this._cuisineSubTab = btn.dataset.cuisineSub || "grocery";
          this._syncCuisineSubTab();
        });
      });

      const refreshBtn = document.getElementById("btnRefreshCuisineShop");
      if (refreshBtn) {
        refreshBtn.addEventListener("click", async () => {
          BgmManager.playSfx("click");
          try {
            await global.ApiClient.refreshCuisineShop();
            BgmManager.playSfx("spirit");
            global.showToast("🔄 杂货铺已上新 6 件灵膳货物！");
            this.renderAll();
          } catch (err) {
            global.showToast(err.message, true);
          }
        });
      }
    },

    _syncCuisineSubTab() {
      const sub = this._cuisineSubTab || "grocery";
      document.querySelectorAll("#tab-cuisine .cuisine-subtab").forEach((btn) => {
        const active = btn.dataset.cuisineSub === sub;
        btn.classList.toggle("active", active);
        btn.setAttribute("aria-selected", active ? "true" : "false");
      });
      const groceryPanel = document.getElementById("cuisineGroceryPanel");
      const kitchenPanel = document.getElementById("cuisineKitchenPanel");
      const refreshBtn = document.getElementById("btnRefreshCuisineShop");
      if (groceryPanel) groceryPanel.classList.toggle("hidden", sub !== "grocery");
      if (kitchenPanel) kitchenPanel.classList.toggle("hidden", sub !== "kitchen");
      if (refreshBtn) refreshBtn.classList.toggle("hidden", sub !== "grocery");
    },

    // ================= 11 种食材/料理精致内联 SVG 和风矢量图鉴（独立梯度 ID，零隐藏容器冲突） =================
    _foodSvgUid: 0,

    _buildFoodSvgMarkup(itemId, u) {
      switch (itemId) {
        case "fried_chicken":
          return `<svg viewBox="0 0 64 64" class="food-svg-art" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <radialGradient id="f_${u}_p" cx="48%" cy="42%" r="55%"><stop offset="0%" stop-color="#5a1e22"/><stop offset="78%" stop-color="#280d12"/><stop offset="100%" stop-color="#17070b"/></radialGradient>
              <radialGradient id="f_${u}_m" cx="38%" cy="32%" r="65%"><stop offset="0%" stop-color="#fef08a"/><stop offset="38%" stop-color="#f59e0b"/><stop offset="78%" stop-color="#c2590a"/><stop offset="100%" stop-color="#7c2d12"/></radialGradient>
              <linearGradient id="f_${u}_b" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fffdf5"/><stop offset="100%" stop-color="#d6cfc2"/></linearGradient>
            </defs>
            <ellipse cx="32" cy="49" rx="25" ry="9" fill="url(#f_${u}_p)" stroke="#eab354" stroke-width="1.3"/>
            <ellipse cx="32" cy="48.5" rx="19" ry="5.5" fill="none" stroke="#f7d99c" stroke-opacity="0.32" stroke-width="0.9"/>
            <path d="M12 45 C14 36,24 34,30 39 C26 44,18 48,12 45 Z" fill="#16a34a" stroke="#4ade80" stroke-width="0.7"/>
            <path d="M15 44 Q21 40 27 40" stroke="#86efac" stroke-width="0.8" fill="none" opacity="0.7"/>
            <path d="M44 45 L51 40 C55 43,53 49,47 49 Z" fill="#fef08a" stroke="#eab308" stroke-width="1"/>
            <path d="M46 45 L50 42.5" stroke="#ca8a04" stroke-width="0.8" opacity="0.65"/>
            <path d="M17 44 L26 37" stroke="url(#f_${u}_b)" stroke-width="5.5" stroke-linecap="round"/>
            <circle cx="15.5" cy="43" r="3.4" fill="url(#f_${u}_b)"/><circle cx="18.2" cy="46.2" r="3.2" fill="url(#f_${u}_b)"/>
            <path d="M19 38 L25 44 L20 47 L15 41 Z" fill="#fef3c7" stroke="#e5b567" stroke-width="0.8"/>
            <path d="M20.5 39.5 L23.5 43.2" stroke="#dc2626" stroke-width="1.6" stroke-linecap="round"/>
            <path d="M23 36 C21 26,30 16,42 17 C51 18,55 26,51 35 C47 43,36 45,27 42 C24 41,23.5 38.5,23 36 Z" fill="url(#f_${u}_m)" stroke="#7c2d12" stroke-width="1.2"/>
            <path d="M29 24 C34 19,43 19,47 24" stroke="#fef9c3" stroke-width="2.4" stroke-linecap="round" fill="none" opacity="0.78"/>
            <circle cx="34" cy="28" r="2.1" fill="#fde047" opacity="0.7"/><circle cx="42" cy="31" r="2.4" fill="#d97706" opacity="0.6"/><circle cx="37" cy="35" r="1.9" fill="#fef08a" opacity="0.55"/><circle cx="46" cy="27" r="1.6" fill="#fef3c7" opacity="0.75"/>
            <path d="M31 12 C29 9,33 7,31 4" stroke="#fde68a" stroke-width="1.3" stroke-linecap="round" fill="none" opacity="0.7"/>
            <path d="M40 13 C38 10,42 8,40 5" stroke="#fde68a" stroke-width="1.2" stroke-linecap="round" fill="none" opacity="0.6"/>
          </svg>`;

        case "tomato_noodles":
          return `<svg viewBox="0 0 64 64" class="food-svg-art" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id="f_${u}_bw" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#2c1d30"/><stop offset="55%" stop-color="#181224"/><stop offset="100%" stop-color="#0b0812"/></linearGradient>
              <radialGradient id="f_${u}_sp" cx="45%" cy="40%" r="60%"><stop offset="0%" stop-color="#ff7a59"/><stop offset="55%" stop-color="#dc2626"/><stop offset="100%" stop-color="#991b1b"/></radialGradient>
              <radialGradient id="f_${u}_yk" cx="40%" cy="35%" r="60%"><stop offset="0%" stop-color="#fef08a"/><stop offset="55%" stop-color="#f59e0b"/><stop offset="100%" stop-color="#c2410c"/></radialGradient>
            </defs>
            <path d="M10 31 C10 48,20 55,32 55 C44 55,54 48,54 31 Z" fill="url(#f_${u}_bw)" stroke="#e5b567" stroke-width="1.4"/>
            <rect x="22" y="53" width="20" height="4" rx="1.5" fill="#181224" stroke="#e5b567" stroke-width="1"/>
            <path d="M14 41 Q23 45 32 41 T50 41" stroke="#e5b567" stroke-width="1" fill="none" opacity="0.45"/>
            <ellipse cx="32" cy="31" rx="22" ry="9.5" fill="#7f1d1d" stroke="#f7d99c" stroke-width="1.4"/>
            <ellipse cx="32" cy="31.5" rx="19.5" ry="7.6" fill="url(#f_${u}_sp)"/>
            <path d="M17 31 Q22 27 27 31 T37 31 T47 31" stroke="#fde68a" stroke-width="2.2" fill="none" stroke-linecap="round"/>
            <path d="M19 34.5 Q24 31 30 34.5 T43 34" stroke="#facc15" stroke-width="2" fill="none" stroke-linecap="round"/>
            <path d="M23 28.5 Q28 25.5 34 28.5" stroke="#fef9c3" stroke-width="1.7" fill="none" stroke-linecap="round"/>
            <ellipse cx="22" cy="27.5" rx="6.5" ry="4.4" fill="#ef4444" stroke="#fca5a5" stroke-width="1"/>
            <ellipse cx="22" cy="27.5" rx="3.4" ry="2" fill="#fee2e2" opacity="0.45"/>
            <ellipse cx="42.5" cy="26.8" rx="6.8" ry="5" fill="#fffbeb" stroke="#e5e7eb" stroke-width="0.9"/>
            <ellipse cx="42.5" cy="27.2" rx="3.8" ry="2.8" fill="url(#f_${u}_yk)"/>
            <circle cx="41.4" cy="26.3" r="0.9" fill="#fffbeb"/>
            <circle cx="32" cy="24.8" r="4" fill="#fff7ed" stroke="#f472b6" stroke-width="1"/>
            <path d="M30.2 24.8 C30.2 23.2,33.8 23.2,33.8 24.8 C33.8 26.2,31.2 26.5,31.2 25" stroke="#ec4899" stroke-width="1.1" fill="none" stroke-linecap="round"/>
            <circle cx="29" cy="33" r="1.6" fill="#4ade80"/><circle cx="35" cy="33.5" r="1.5" fill="#22c55e"/><circle cx="32" cy="31" r="1.3" fill="#86efac"/>
            <path d="M22 18 C20 14,24 11,22 7" stroke="#fff7ed" stroke-width="1.5" stroke-linecap="round" fill="none" opacity="0.72"/>
            <path d="M32 16 C30 12,34 9,32 5" stroke="#fff7ed" stroke-width="1.6" stroke-linecap="round" fill="none" opacity="0.82"/>
            <path d="M42 18 C40 14,44 11,42 7" stroke="#fff7ed" stroke-width="1.5" stroke-linecap="round" fill="none" opacity="0.72"/>
          </svg>`;

        case "roast_chicken":
          return `<svg viewBox="0 0 64 64" class="food-svg-art" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id="f_${u}_pl" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#3c2a21"/><stop offset="100%" stop-color="#1a1210"/></linearGradient>
              <radialGradient id="f_${u}_gl" cx="35%" cy="28%" r="68%"><stop offset="0%" stop-color="#fdba74"/><stop offset="32%" stop-color="#ea580c"/><stop offset="72%" stop-color="#9a3412"/><stop offset="100%" stop-color="#5c1d0c"/></radialGradient>
            </defs>
            <ellipse cx="32" cy="50" rx="25" ry="8.5" fill="url(#f_${u}_pl)" stroke="#d97706" stroke-width="1.2"/>
            <ellipse cx="32" cy="49" rx="19" ry="5" fill="none" stroke="#f97316" stroke-opacity="0.35" stroke-width="1"/>
            <path d="M16 44 L26 37" stroke="#f5efe6" stroke-width="5.6" stroke-linecap="round"/>
            <circle cx="14.5" cy="43" r="3.4" fill="#f5efe6"/><circle cx="17.5" cy="46.2" r="3.1" fill="#e7dfd3"/>
            <path d="M23 36 C21 25,31 15,43 16 C52 17,56 26,51 35 C47 43,35 45,27 42 C24 41,23.5 38,23 36 Z" fill="url(#f_${u}_gl)" stroke="#5c1d0c" stroke-width="1.2"/>
            <path d="M30 20 L35 39 M38 18 L43 38 M45 20 L48 34" stroke="#451a03" stroke-width="2.1" stroke-linecap="round" opacity="0.62"/>
            <path d="M29 24 C34 19,43 18.5,48 23.5" stroke="#fff7ed" stroke-width="2.4" stroke-linecap="round" fill="none" opacity="0.82"/>
            <circle cx="34" cy="27" r="1.1" fill="#fef3c7"/><circle cx="39" cy="25" r="1.1" fill="#fef3c7"/><circle cx="43" cy="29" r="1.1" fill="#fef3c7"/><circle cx="36" cy="33" r="1" fill="#fef3c7"/>
            <path d="M19 20 C17 15,21 12,20 8 C23 11,24 15,21 20 Z" fill="#f97316" opacity="0.85"/>
            <path d="M49 16 C48 12,51 9,50 6 C53 9,54 12,51 16 Z" fill="#fbbf24" opacity="0.85"/>
            <circle cx="25" cy="14" r="1.4" fill="#fde047"/><circle cx="46" cy="11" r="1.3" fill="#fb923c"/>
          </svg>`;

        case "matcha_ice":
          return `<svg viewBox="0 0 64 64" class="food-svg-art" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id="f_${u}_mc" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#bbf7d0"/><stop offset="45%" stop-color="#4ade80"/><stop offset="100%" stop-color="#15803d"/></linearGradient>
              <linearGradient id="f_${u}_cp" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#f5c451"/><stop offset="55%" stop-color="#b45309"/><stop offset="100%" stop-color="#78350f"/></linearGradient>
              <linearGradient id="f_${u}_wf" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fef3c7"/><stop offset="100%" stop-color="#d97706"/></linearGradient>
            </defs>
            <g transform="rotate(24 44 19)">
              <rect x="41" y="7" width="6" height="23" rx="2.5" fill="url(#f_${u}_wf)" stroke="#92400e" stroke-width="0.9"/>
              <path d="M41.5 12 L46.5 14 M41.5 17 L46.5 19 M41.5 22 L46.5 24" stroke="#b45309" stroke-width="1"/>
            </g>
            <path d="M22 39 L42 39 L37 56 L27 56 Z" fill="url(#f_${u}_cp)" stroke="#fde68a" stroke-width="1.2"/>
            <path d="M24 44 L40 44 M25.5 49 L38.5 49" stroke="#fef3c7" stroke-width="0.9" opacity="0.45"/>
            <ellipse cx="32" cy="56.5" rx="9" ry="2.6" fill="#291d14" stroke="#e5b567" stroke-width="1"/>
            <path d="M18 39 C17 33,22 30,32 30 C42 30,47 33,46 39 Z" fill="url(#f_${u}_mc)" stroke="#14532d" stroke-width="1.1"/>
            <path d="M21 32 C20 26,25 23,32 23 C39 23,44 26,43 32 Z" fill="url(#f_${u}_mc)" stroke="#14532d" stroke-width="1.1"/>
            <path d="M25 24 C25 18,30 14,33 10 C35 15,40 18,39 24 Z" fill="url(#f_${u}_mc)" stroke="#14532d" stroke-width="1.1"/>
            <path d="M24 35 C27 33.5,33 33.5,37 35" stroke="#dcfce7" stroke-width="1.8" stroke-linecap="round" fill="none" opacity="0.8"/>
            <path d="M26 27.5 C29 26,33 26,36 27.5" stroke="#ecfdf5" stroke-width="1.6" stroke-linecap="round" fill="none" opacity="0.85"/>
            <circle cx="25.5" cy="36.5" r="2.6" fill="#7f1d1d" stroke="#fca5a5" stroke-width="0.6"/>
            <circle cx="29.5" cy="38" r="2.4" fill="#991b1b" stroke="#fca5a5" stroke-width="0.6"/>
            <circle cx="23.5" cy="39.2" r="2.2" fill="#7f1d1d"/>
            <circle cx="24.8" cy="35.7" r="0.7" fill="#fecaca"/>
            <path d="M15 21 L16.2 18 L17.4 21 L20.4 22.2 L17.4 23.4 L16.2 26.4 L15 23.4 L12 22.2 Z" fill="#e0f2fe" opacity="0.9"/>
            <circle cx="51" cy="33" r="1.5" fill="#bae6fd" opacity="0.85"/>
          </svg>`;

        case "sweet_tomato":
          return `<svg viewBox="0 0 64 64" class="food-svg-art" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <radialGradient id="f_${u}_ds" cx="50%" cy="45%" r="55%"><stop offset="0%" stop-color="#27476e"/><stop offset="80%" stop-color="#13233b"/><stop offset="100%" stop-color="#0a1324"/></radialGradient>
              <radialGradient id="f_${u}_tm" cx="34%" cy="30%" r="68%"><stop offset="0%" stop-color="#ff8585"/><stop offset="42%" stop-color="#ef4444"/><stop offset="85%" stop-color="#b91c1c"/><stop offset="100%" stop-color="#7f1d1d"/></radialGradient>
            </defs>
            <ellipse cx="32" cy="46" rx="25" ry="10.5" fill="url(#f_${u}_ds)" stroke="#e5b567" stroke-width="1.4"/>
            <ellipse cx="32" cy="45" rx="19.5" ry="6.8" fill="#d97706" opacity="0.38"/>
            <circle cx="23" cy="38" r="10.5" fill="url(#f_${u}_tm)" stroke="#7f1d1d" stroke-width="1.1"/>
            <circle cx="41" cy="38" r="10.5" fill="url(#f_${u}_tm)" stroke="#7f1d1d" stroke-width="1.1"/>
            <circle cx="32" cy="30" r="11" fill="url(#f_${u}_tm)" stroke="#7f1d1d" stroke-width="1.1"/>
            <path d="M26 26 C27.5 23,31 22,34 23" stroke="#fff5f5" stroke-width="2.2" stroke-linecap="round" fill="none" opacity="0.88"/>
            <path d="M17.5 34.5 C19 32.5,21.5 32,23.5 32.5" stroke="#fff5f5" stroke-width="1.8" stroke-linecap="round" fill="none" opacity="0.82"/>
            <path d="M36.5 34.5 C38 32.5,40.5 32,42.5 32.5" stroke="#fff5f5" stroke-width="1.8" stroke-linecap="round" fill="none" opacity="0.82"/>
            <path d="M32 20 C29 14,22 14,20 18 C25 20,29 21,32 20 Z" fill="#22c55e" stroke="#86efac" stroke-width="0.8"/>
            <path d="M32 20 C35 14,42 14,44 18 C39 20,35 21,32 20 Z" fill="#16a34a" stroke="#86efac" stroke-width="0.8"/>
            <polygon points="29,34 33,32 35,36 31,38" fill="#ffffff" fill-opacity="0.85" stroke="#fef08a" stroke-width="0.7"/>
            <polygon points="39,28 42,27 43,30 40,31" fill="#e0f2fe" fill-opacity="0.9" stroke="#ffffff" stroke-width="0.6"/>
            <polygon points="21,42 24,41 25,44 22,45" fill="#fef9c3" fill-opacity="0.85"/>
            <path d="M47 19 L48 16.5 L49 19 L51.5 20 L49 21 L48 23.5 L47 21 L44.5 20 Z" fill="#fffbeb"/>
          </svg>`;

        case "chicken":
          return `<svg viewBox="0 0 64 64" class="food-svg-art" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <radialGradient id="f_${u}_rk" cx="36%" cy="30%" r="68%"><stop offset="0%" stop-color="#fff1e6"/><stop offset="45%" stop-color="#fdba74"/><stop offset="85%" stop-color="#e07a47"/><stop offset="100%" stop-color="#a84a28"/></radialGradient>
              <linearGradient id="f_${u}_bd" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#5c3d28"/><stop offset="100%" stop-color="#2e1d12"/></linearGradient>
            </defs>
            <ellipse cx="32" cy="49" rx="24" ry="8" fill="url(#f_${u}_bd)" stroke="#c89b62" stroke-width="1.2"/>
            <path d="M16 44 L27 36" stroke="#fffdf7" stroke-width="6" stroke-linecap="round"/>
            <circle cx="14.2" cy="42.5" r="3.6" fill="#fffdf7" stroke="#d6cfc2" stroke-width="0.8"/>
            <circle cx="17.5" cy="46.2" r="3.4" fill="#f3ede2" stroke="#d6cfc2" stroke-width="0.8"/>
            <path d="M23 36 C21 25,30 15,43 16 C52 17,55 25,51 34 C47 42,35 45,27 42 C24 41,23.5 38.5,23 36 Z" fill="url(#f_${u}_rk)" stroke="#9a3412" stroke-width="1.1"/>
            <path d="M30 23 C35 19,43 19,47 24" stroke="#ffffff" stroke-width="2.3" stroke-linecap="round" fill="none" opacity="0.78"/>
            <path d="M43 44 C46 39,52 38,54 41 C50 44,47 45,43 44 Z" fill="#22c55e" stroke="#86efac" stroke-width="0.7"/>
            <path d="M40 46 C42 42,46 41,48 43 C45 46,43 47,40 46 Z" fill="#16a34a" stroke="#86efac" stroke-width="0.6"/>
          </svg>`;

        case "flour":
          return `<svg viewBox="0 0 64 64" class="food-svg-art" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id="f_${u}_bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fffef5"/><stop offset="58%" stop-color="#e7e0d2"/><stop offset="100%" stop-color="#b8ae9c"/></linearGradient>
              <radialGradient id="f_${u}_pd" cx="45%" cy="35%" r="65%"><stop offset="0%" stop-color="#ffffff"/><stop offset="70%" stop-color="#f1f5f9"/><stop offset="100%" stop-color="#cbd5e1"/></radialGradient>
            </defs>
            <path d="M18 15 L23 11 L29 15 L35 11 L40 15 L36 22 L22 22 Z" fill="#e7e0d2" stroke="#a89e8c" stroke-width="1"/>
            <path d="M21 22 C13 28,11 43,16 51 C21 55,37 55,42 51 C47 43,45 28,37 22 Z" fill="url(#f_${u}_bg)" stroke="#a89e8c" stroke-width="1.3"/>
            <rect x="20" y="20" width="18" height="3.6" rx="1.8" fill="#c83e37" stroke="#f5c451" stroke-width="0.8"/>
            <path d="M29 31 L29 44 M29 33 L25 30 M29 36 L33 33 M29 39 L25 36 M29 42 L33 39" stroke="#d99726" stroke-width="1.4" stroke-linecap="round" opacity="0.85"/>
            <path d="M32 53 C35 44,44 41,51 45 C55 47,56 52,52 54 C46 56,37 56,32 53 Z" fill="url(#f_${u}_pd)" stroke="#cbd5e1" stroke-width="1"/>
            <circle cx="44" cy="46" r="1.4" fill="#ffffff"/><circle cx="48" cy="49" r="1.1" fill="#ffffff"/>
            <path d="M47 43 L54 36" stroke="#b45309" stroke-width="2.4" stroke-linecap="round"/>
            <circle cx="48" cy="24" r="1.4" fill="#fef3c7" opacity="0.85"/><circle cx="52" cy="29" r="1.1" fill="#ffffff" opacity="0.75"/>
          </svg>`;

        case "oil":
          return `<svg viewBox="0 0 64 64" class="food-svg-art" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id="f_${u}_lq" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fef08a"/><stop offset="45%" stop-color="#f59e0b"/><stop offset="100%" stop-color="#b45309"/></linearGradient>
              <linearGradient id="f_${u}_gl" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#ffffff" stop-opacity="0.55"/><stop offset="35%" stop-color="#ffffff" stop-opacity="0.08"/><stop offset="100%" stop-color="#ffffff" stop-opacity="0.25"/></linearGradient>
            </defs>
            <rect x="25" y="9" width="10" height="7" rx="1.8" fill="#a16207" stroke="#fde68a" stroke-width="0.9"/>
            <path d="M24 16 L36 16 L35 24 C42 28,45 36,44 48 C43.5 53,39 56,30 56 C21 56,16.5 53,16 48 C15 36,18 28,25 24 Z" fill="url(#f_${u}_gl)" stroke="#f7d99c" stroke-width="1.4"/>
            <path d="M18.5 36 C23 34,37 34,41.5 36 C42.5 41,42.5 46,42 48.5 C41.5 52,37.5 54,30 54 C22.5 54,18.5 52,18 48.5 C17.5 46,17.5 41,18.5 36 Z" fill="url(#f_${u}_lq)"/>
            <ellipse cx="30" cy="36" rx="11.5" ry="2.6" fill="#fef9c3" opacity="0.72"/>
            <rect x="23.5" y="21" width="13" height="3.2" rx="1" fill="#b91c1c" stroke="#f5c451" stroke-width="0.8"/>
            <path d="M22 31 C20 36,20 44,21.5 50" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" fill="none" opacity="0.65"/>
            <path d="M51 28 C51 28,56 35,56 39 C56 42,53.8 44,51 44 C48.2 44,46 42,46 39 C46 35,51 28,51 28 Z" fill="url(#f_${u}_lq)" stroke="#fef08a" stroke-width="1"/>
            <circle cx="49.5" cy="38.5" r="1.4" fill="#fffbeb" opacity="0.85"/>
          </svg>`;

        case "tomato":
          return `<svg viewBox="0 0 64 64" class="food-svg-art" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <radialGradient id="f_${u}_rd" cx="35%" cy="30%" r="68%"><stop offset="0%" stop-color="#ff8a8a"/><stop offset="38%" stop-color="#ef4444"/><stop offset="80%" stop-color="#b91c1c"/><stop offset="100%" stop-color="#7f1d1d"/></radialGradient>
            </defs>
            <ellipse cx="32" cy="54" rx="18" ry="4" fill="#000000" opacity="0.38"/>
            <path d="M32 19 C18 19,11 28,12 40 C13 50,22 55,32 54 C42 55,51 50,52 40 C53 28,46 19,32 19 Z" fill="url(#f_${u}_rd)" stroke="#7f1d1d" stroke-width="1.3"/>
            <path d="M21 28 C23 24,27 23,30 23.5" stroke="#fff5f5" stroke-width="3" stroke-linecap="round" fill="none" opacity="0.85"/>
            <circle cx="19" cy="34" r="1.8" fill="#ffffff" opacity="0.72"/>
            <path d="M32 21 C32 15,35 11,39 10" stroke="#15803d" stroke-width="2.6" stroke-linecap="round" fill="none"/>
            <path d="M32 20 L21 15 L26 22 L17 25 L28 24 L32 29 L36 24 L47 25 L38 22 L43 15 Z" fill="#22c55e" stroke="#14532d" stroke-width="1" stroke-linejoin="round"/>
            <circle cx="46" cy="33" r="2" fill="#ffffff" fill-opacity="0.55"/><circle cx="44" cy="39" r="1.2" fill="#ffffff" fill-opacity="0.5"/>
          </svg>`;

        case "matcha":
          return `<svg viewBox="0 0 64 64" class="food-svg-art" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <radialGradient id="f_${u}_mt" cx="42%" cy="32%" r="65%"><stop offset="0%" stop-color="#bbf7d0"/><stop offset="45%" stop-color="#22c55e"/><stop offset="100%" stop-color="#14532d"/></radialGradient>
              <linearGradient id="f_${u}_ch" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#3f3632"/><stop offset="100%" stop-color="#1c1817"/></linearGradient>
            </defs>
            <path d="M12 34 C12 49,21 55,32 55 C43 55,52 49,52 34 Z" fill="url(#f_${u}_ch)" stroke="#d6b478" stroke-width="1.4"/>
            <ellipse cx="32" cy="34" rx="20" ry="7.2" fill="#14532d" stroke="#e5b567" stroke-width="1.2"/>
            <path d="M15 34 C19 24,26 17,32 16 C38 17,45 24,49 34 C44 38,20 38,15 34 Z" fill="url(#f_${u}_mt)" stroke="#14532d" stroke-width="1"/>
            <circle cx="28" cy="25" r="1.4" fill="#dcfce7" opacity="0.75"/><circle cx="35" cy="23" r="1.2" fill="#dcfce7" opacity="0.7"/><circle cx="31" cy="30" r="1.5" fill="#86efac" opacity="0.65"/>
            <path d="M36 22 L53 12" stroke="#d9a05b" stroke-width="2.8" stroke-linecap="round"/>
            <path d="M34 23 C33 20,36 19,38 21" stroke="#f5d38e" stroke-width="2" stroke-linecap="round" fill="none"/>
            <path d="M12 24 C10 18,16 14,22 17 C19 22,15 24,12 24 Z" fill="#4ade80" stroke="#15803d" stroke-width="0.9"/>
            <path d="M18 26 C18 21,23 19,27 22 C24 26,21 27,18 26 Z" fill="#22c55e" stroke="#14532d" stroke-width="0.8"/>
          </svg>`;

        case "rock_sugar":
          return `<svg viewBox="0 0 64 64" class="food-svg-art" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id="f_${u}_c1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ffffff"/><stop offset="50%" stop-color="#e0f2fe"/><stop offset="100%" stop-color="#7dd3fc"/></linearGradient>
              <linearGradient id="f_${u}_c2" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fffbeb"/><stop offset="55%" stop-color="#fde68a"/><stop offset="100%" stop-color="#cbd5e1"/></linearGradient>
            </defs>
            <ellipse cx="32" cy="50" rx="23" ry="8" fill="#131c33" stroke="#e5b567" stroke-width="1.3"/>
            <polygon points="15,43 22,28 33,31 30,47 18,48" fill="url(#f_${u}_c1)" stroke="#bae6fd" stroke-width="1.1"/>
            <polygon points="22,28 33,31 27,39 18,38" fill="#ffffff" fill-opacity="0.65"/>
            <polygon points="29,46 37,25 49,30 47,47 36,50" fill="url(#f_${u}_c2)" stroke="#fef3c7" stroke-width="1.1"/>
            <polygon points="37,25 49,30 42,38 33,36" fill="#ffffff" fill-opacity="0.68"/>
            <polygon points="24,33 32,16 42,21 39,37 28,39" fill="url(#f_${u}_c1)" stroke="#ffffff" stroke-width="1.2"/>
            <polygon points="32,16 42,21 35,28 27,26" fill="#ffffff" fill-opacity="0.82"/>
            <path d="M18 20 L19.3 16.5 L20.6 20 L24 21.3 L20.6 22.6 L19.3 26 L18 22.6 L14.5 21.3 Z" fill="#ffffff"/>
            <path d="M49 20 L50 17.5 L51 20 L53.5 21 L51 22 L50 24.5 L49 22 L46.5 21 Z" fill="#fef08a"/>
            <circle cx="29" cy="12" r="1.4" fill="#e0f2fe"/>
          </svg>`;

        case "red_bean":
          return `<svg viewBox="0 0 64 64" class="food-svg-art" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <radialGradient id="f_${u}_ds" cx="48%" cy="42%" r="58%"><stop offset="0%" stop-color="#3f1723"/><stop offset="78%" stop-color="#1e0b13"/><stop offset="100%" stop-color="#11060b"/></radialGradient>
              <radialGradient id="f_${u}_bn" cx="35%" cy="30%" r="68%"><stop offset="0%" stop-color="#e11d48"/><stop offset="42%" stop-color="#9f1239"/><stop offset="85%" stop-color="#6b0f1a"/><stop offset="100%" stop-color="#3b0710"/></radialGradient>
            </defs>
            <path d="M42 26 L55 14" stroke="#d9a05b" stroke-width="3" stroke-linecap="round"/>
            <ellipse cx="32" cy="46" rx="24" ry="10.5" fill="url(#f_${u}_ds)" stroke="#e5b567" stroke-width="1.4"/>
            <ellipse cx="32" cy="44.5" rx="18" ry="6.4" fill="#4c0519" opacity="0.65"/>
            <ellipse cx="21" cy="41" rx="6" ry="4.2" transform="rotate(-18 21 41)" fill="url(#f_${u}_bn)" stroke="#450a0a" stroke-width="0.9"/>
            <ellipse cx="31" cy="43" rx="6.2" ry="4.3" transform="rotate(8 31 43)" fill="url(#f_${u}_bn)" stroke="#450a0a" stroke-width="0.9"/>
            <ellipse cx="42" cy="41" rx="6" ry="4.2" transform="rotate(20 42 41)" fill="url(#f_${u}_bn)" stroke="#450a0a" stroke-width="0.9"/>
            <ellipse cx="26" cy="34" rx="6.2" ry="4.4" transform="rotate(14 26 34)" fill="url(#f_${u}_bn)" stroke="#450a0a" stroke-width="0.9"/>
            <ellipse cx="37" cy="34" rx="6.2" ry="4.4" transform="rotate(-14 37 34)" fill="url(#f_${u}_bn)" stroke="#450a0a" stroke-width="0.9"/>
            <ellipse cx="32" cy="27.5" rx="6.4" ry="4.5" transform="rotate(-6 32 27.5)" fill="url(#f_${u}_bn)" stroke="#450a0a" stroke-width="0.9"/>
            <path d="M29.8 25.4 C31.2 24.8,33 24.8,34.4 25.5" stroke="#ffe4e6" stroke-width="1.3" stroke-linecap="round" fill="none" opacity="0.9"/>
            <path d="M24 32.5 L26.5 33.2 M35.5 32.8 L38 32 M29.5 41.5 L32 42" stroke="#fef2f2" stroke-width="1.2" stroke-linecap="round" opacity="0.85"/>
            <circle cx="19.5" cy="39.6" r="0.9" fill="#fecdd3"/><circle cx="40.5" cy="39.5" r="0.9" fill="#fecdd3"/>
          </svg>`;

        case "salmon":
          return `<svg viewBox="0 0 64 64" class="food-svg-art" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id="f_${u}_bd" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#334155"/><stop offset="100%" stop-color="#0f172a"/></linearGradient>
              <linearGradient id="f_${u}_sl" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fdba74"/><stop offset="40%" stop-color="#fb7145"/><stop offset="82%" stop-color="#ea580c"/><stop offset="100%" stop-color="#9a3412"/></linearGradient>
            </defs>
            <rect x="8" y="38" width="48" height="14" rx="4" fill="url(#f_${u}_bd)" stroke="#e5b567" stroke-width="1.3"/>
            <path d="M12 42 C15 33,27 31,34 37 C28 43,19 45,12 42 Z" fill="#15803d" stroke="#4ade80" stroke-width="0.8"/>
            <path d="M15 38 C20 22,35 16,50 22 C54 24,55 31,50 37 C43 44,28 45,17 42 C14.5 41,14.5 39.5,15 38 Z" fill="url(#f_${u}_sl)" stroke="#7c2d12" stroke-width="1.2"/>
            <path d="M23 39 C26 30,30 24,35 19" stroke="#ffedd5" stroke-width="2" stroke-linecap="round" fill="none" opacity="0.85"/>
            <path d="M31 41 C34 32,38 26,43 20.5" stroke="#ffedd5" stroke-width="2" stroke-linecap="round" fill="none" opacity="0.82"/>
            <path d="M39 40 C42 33,45 28,49 23.5" stroke="#ffedd5" stroke-width="1.8" stroke-linecap="round" fill="none" opacity="0.78"/>
            <path d="M20 29 C26 23,37 21,46 24" stroke="#ffffff" stroke-width="2.1" stroke-linecap="round" fill="none" opacity="0.58"/>
            <path d="M47 46 C47 41,51 39,53 41 C55 43,54 47,50 47.5 Z" fill="#84cc16" stroke="#ecfccb" stroke-width="0.8"/>
          </svg>`;

        case "nori":
          return `<svg viewBox="0 0 64 64" class="food-svg-art" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id="f_${u}_nr" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#1e4d36"/><stop offset="52%" stop-color="#0d291c"/><stop offset="100%" stop-color="#04110b"/></linearGradient>
              <linearGradient id="f_${u}_bd" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#991b1b"/><stop offset="50%" stop-color="#dc2626"/><stop offset="100%" stop-color="#991b1b"/></linearGradient>
            </defs>
            <g transform="rotate(-10 29 33)">
              <rect x="13" y="13" width="28" height="39" rx="2.5" fill="url(#f_${u}_nr)" stroke="#34d399" stroke-opacity="0.45" stroke-width="1.1"/>
            </g>
            <g transform="rotate(8 35 33)">
              <rect x="21" y="12" width="29" height="40" rx="2.5" fill="url(#f_${u}_nr)" stroke="#6ee7b7" stroke-opacity="0.62" stroke-width="1.2"/>
              <path d="M25 18 H46 M25 23 H46 M25 28 H46 M25 42 H46 M25 47 H46" stroke="#34d399" stroke-opacity="0.22" stroke-width="1"/>
              <rect x="20.5" y="29" width="30" height="9.5" fill="url(#f_${u}_bd)" stroke="#f5c451" stroke-width="1.1"/>
              <path d="M25 33.8 Q30 31.5 35.5 33.8 T46 33.8" stroke="#fde68a" stroke-width="1" fill="none" opacity="0.88"/>
            </g>
            <path d="M16 18 L17 15.5 L18 18 L20.5 19 L18 20 L17 22.5 L16 20 L13.5 19 Z" fill="#fef08a" opacity="0.9"/>
            <circle cx="51" cy="21" r="1.4" fill="#a7f3d0" opacity="0.8"/>
          </svg>`;

        case "egg":
          return `<svg viewBox="0 0 64 64" class="food-svg-art" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <radialGradient id="f_${u}_e1" cx="35%" cy="30%" r="68%"><stop offset="0%" stop-color="#ffffff"/><stop offset="48%" stop-color="#fef3c7"/><stop offset="86%" stop-color="#e5b567"/><stop offset="100%" stop-color="#b47b34"/></radialGradient>
              <radialGradient id="f_${u}_e2" cx="36%" cy="30%" r="68%"><stop offset="0%" stop-color="#fffdf5"/><stop offset="45%" stop-color="#fde68a"/><stop offset="85%" stop-color="#d99441"/><stop offset="100%" stop-color="#92400e"/></radialGradient>
            </defs>
            <ellipse cx="32" cy="49" rx="24" ry="8.5" fill="#2c1d10" stroke="#d99726" stroke-width="1.3"/>
            <path d="M12 49 Q22 44 32 49 T52 49 M16 52 Q26 47 36 52 T49 51" stroke="#b47b34" stroke-width="1.3" fill="none" opacity="0.7"/>
            <ellipse cx="24" cy="35" rx="12.5" ry="15.5" transform="rotate(-12 24 35)" fill="url(#f_${u}_e1)" stroke="#a16207" stroke-width="1.1"/>
            <ellipse cx="40" cy="36" rx="12" ry="15" transform="rotate(14 40 36)" fill="url(#f_${u}_e2)" stroke="#92400e" stroke-width="1.1"/>
            <path d="M18.5 29 C19.5 24,22.5 22,25 23" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round" fill="none" opacity="0.9"/>
            <path d="M36 29 C37.5 25,40.5 24,43 25.5" stroke="#fffbeb" stroke-width="2.3" stroke-linecap="round" fill="none" opacity="0.85"/>
            <path d="M49 18 L50.1 15.2 L51.2 18 L54 19.1 L51.2 20.2 L50.1 23 L49 20.2 L46.2 19.1 Z" fill="#fef08a"/>
          </svg>`;

        case "sanshoku_dango":
          return `<svg viewBox="0 0 64 64" class="food-svg-art" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <radialGradient id="f_${u}_pk" cx="35%" cy="30%" r="68%"><stop offset="0%" stop-color="#fff1f7"/><stop offset="42%" stop-color="#f9a8d4"/><stop offset="82%" stop-color="#ec4899"/><stop offset="100%" stop-color="#9d174d"/></radialGradient>
              <radialGradient id="f_${u}_wh" cx="35%" cy="30%" r="68%"><stop offset="0%" stop-color="#ffffff"/><stop offset="55%" stop-color="#f8fafc"/><stop offset="100%" stop-color="#cbd5e1"/></radialGradient>
              <radialGradient id="f_${u}_gr" cx="35%" cy="30%" r="68%"><stop offset="0%" stop-color="#dcfce7"/><stop offset="45%" stop-color="#4ade80"/><stop offset="85%" stop-color="#16a34a"/><stop offset="100%" stop-color="#14532d"/></radialGradient>
            </defs>
            <ellipse cx="34" cy="52" rx="22" ry="7" fill="#23121b" stroke="#e5b567" stroke-width="1.2"/>
            <line x1="12" y1="53" x2="52" y2="12" stroke="#eab354" stroke-width="3.2" stroke-linecap="round"/>
            <line x1="12" y1="53" x2="52" y2="12" stroke="#fef3c7" stroke-width="1" stroke-linecap="round" opacity="0.7"/>
            <circle cx="24" cy="41" r="9.6" fill="url(#f_${u}_gr)" stroke="#14532d" stroke-width="1.1"/>
            <circle cx="33.5" cy="31.2" r="9.6" fill="url(#f_${u}_wh)" stroke="#94a3b8" stroke-width="1.1"/>
            <circle cx="43" cy="21.5" r="9.6" fill="url(#f_${u}_pk)" stroke="#9d174d" stroke-width="1.1"/>
            <path d="M19.5 37.5 C20.5 35.2,22.8 34.4,25 35" stroke="#ecfdf5" stroke-width="2" stroke-linecap="round" fill="none" opacity="0.88"/>
            <path d="M29 27.8 C30 25.6,32.4 24.8,34.5 25.4" stroke="#ffffff" stroke-width="2.1" stroke-linecap="round" fill="none" opacity="0.95"/>
            <path d="M38.5 18 C39.6 15.8,42 15,44 15.6" stroke="#fff1f7" stroke-width="2" stroke-linecap="round" fill="none" opacity="0.9"/>
            <path d="M14 22 C16 18,21 19,20 23 C18 25,14 25,14 22 Z" fill="#fbcfe8" opacity="0.88"/>
            <path d="M47 41 C49 38,53 39,52 42.5 C50 44,47 43.5,47 41 Z" fill="#f9a8d4" opacity="0.82"/>
          </svg>`;

        case "salmon_onigiri":
          return `<svg viewBox="0 0 64 64" class="food-svg-art" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <radialGradient id="f_${u}_rc" cx="42%" cy="35%" r="65%"><stop offset="0%" stop-color="#ffffff"/><stop offset="65%" stop-color="#f1f5f9"/><stop offset="100%" stop-color="#cbd5e1"/></radialGradient>
              <linearGradient id="f_${u}_nr" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#1e4d36"/><stop offset="100%" stop-color="#05170f"/></linearGradient>
              <radialGradient id="f_${u}_sm" cx="40%" cy="35%" r="65%"><stop offset="0%" stop-color="#fed7aa"/><stop offset="45%" stop-color="#f97316"/><stop offset="100%" stop-color="#c2410c"/></radialGradient>
            </defs>
            <ellipse cx="32" cy="53" rx="23" ry="6.5" fill="#1b1828" stroke="#e5b567" stroke-width="1.2"/>
            <path d="M32 13 C38 13,52 38,51 46 C50 51,43 52,32 52 C21 52,14 51,13 46 C12 38,26 13,32 13 Z" fill="url(#f_${u}_rc)" stroke="#94a3b8" stroke-width="1.2"/>
            <path d="M21 37 H43 L45 51.5 C40 52.2,24 52.2,19 51.5 Z" fill="url(#f_${u}_nr)" stroke="#34d399" stroke-opacity="0.45" stroke-width="1"/>
            <path d="M23 41 H41 M22.5 46 H41.5" stroke="#34d399" stroke-opacity="0.22" stroke-width="1"/>
            <path d="M25 22 C27 16,37 16,39 22 C37 26,27 26,25 22 Z" fill="url(#f_${u}_sm)" stroke="#9a3412" stroke-width="0.9"/>
            <path d="M28 19.5 C30.5 18,34 18,36 19.5" stroke="#ffedd5" stroke-width="1.5" stroke-linecap="round" fill="none" opacity="0.88"/>
            <circle cx="24" cy="31" r="1.2" fill="#cbd5e1"/><circle cx="38" cy="30" r="1.2" fill="#cbd5e1"/><circle cx="30" cy="32" r="1.1" fill="#d97706"/><circle cx="35" cy="27.5" r="1" fill="#92400e"/>
            <path d="M21 27 C23 23,25 21,26.5 20" stroke="#ffffff" stroke-width="2" stroke-linecap="round" fill="none" opacity="0.85"/>
          </svg>`;

        case "flame_sukiyaki":
          return `<svg viewBox="0 0 64 64" class="food-svg-art" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id="f_${u}_pt" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#3f3f46"/><stop offset="55%" stop-color="#18181b"/><stop offset="100%" stop-color="#09090b"/></linearGradient>
              <radialGradient id="f_${u}_br" cx="48%" cy="45%" r="55%"><stop offset="0%" stop-color="#f97316"/><stop offset="55%" stop-color="#b45309"/><stop offset="100%" stop-color="#5c1d0c"/></radialGradient>
              <radialGradient id="f_${u}_yk" cx="38%" cy="32%" r="65%"><stop offset="0%" stop-color="#fef9c3"/><stop offset="50%" stop-color="#f59e0b"/><stop offset="100%" stop-color="#c2410c"/></radialGradient>
            </defs>
            <ellipse cx="32" cy="54" rx="22" ry="5" fill="#ea580c" opacity="0.32"/>
            <path d="M8 34 C4 34,4 40,9 40 M56 34 C60 34,60 40,55 40" stroke="#a1a1aa" stroke-width="2.6" stroke-linecap="round" fill="none"/>
            <path d="M10 33 C10 48,19 54,32 54 C45 54,54 48,54 33 Z" fill="url(#f_${u}_pt)" stroke="#e5b567" stroke-width="1.3"/>
            <ellipse cx="32" cy="33" rx="22" ry="9.5" fill="#27272a" stroke="#f5c451" stroke-width="1.4"/>
            <ellipse cx="32" cy="33.5" rx="19.5" ry="7.6" fill="url(#f_${u}_br)"/>
            <rect x="16" y="28" width="10" height="8" rx="1.6" transform="rotate(-10 21 32)" fill="#fef3c7" stroke="#d97706" stroke-width="0.9"/>
            <path d="M18 30 L24 30 M18 33 L24 33" stroke="#92400e" stroke-width="1" opacity="0.65"/>
            <path d="M36 25 C41 22,49 25,48 31 C45 34,39 33,36 25 Z" fill="#22c55e" stroke="#15803d" stroke-width="0.9"/>
            <ellipse cx="42" cy="34.5" rx="7" ry="4.5" fill="#dc2626" stroke="#fca5a5" stroke-width="0.9"/>
            <path d="M19 36 C22 33,28 33,31 37 C28 40,21 40,19 36 Z" fill="#9a3412" stroke="#fdba74" stroke-width="0.8"/>
            <circle cx="32" cy="32" r="5.5" fill="url(#f_${u}_yk)" stroke="#fffbeb" stroke-width="1.1"/>
            <circle cx="30.5" cy="30.3" r="1.3" fill="#ffffff" opacity="0.9"/>
            <path d="M21 20 C19 15,24 12,22 7 C25 11,26 15,23 20 Z" fill="#fb923c" opacity="0.88"/>
            <path d="M32 18 C30 13,35 10,33 5 C36 9,37 13,34 18 Z" fill="#fde047" opacity="0.9"/>
            <path d="M43 20 C41 16,45 13,44 9 C47 12,47 16,45 20 Z" fill="#f97316" opacity="0.85"/>
          </svg>`;

        case "tamago_ramen":
          return `<svg viewBox="0 0 64 64" class="food-svg-art" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id="f_${u}_bw" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#8f241f"/><stop offset="55%" stop-color="#451014"/><stop offset="100%" stop-color="#1a0709"/></linearGradient>
              <radialGradient id="f_${u}_sp" cx="45%" cy="38%" r="62%"><stop offset="0%" stop-color="#fef08a"/><stop offset="52%" stop-color="#f59e0b"/><stop offset="100%" stop-color="#92400e"/></radialGradient>
              <radialGradient id="f_${u}_yk" cx="38%" cy="35%" r="62%"><stop offset="0%" stop-color="#fef9c3"/><stop offset="48%" stop-color="#f97316"/><stop offset="100%" stop-color="#c2410c"/></radialGradient>
            </defs>
            <rect x="34" y="12" width="11" height="17" rx="1.2" transform="rotate(-8 39 20)" fill="#0d291c" stroke="#34d399" stroke-opacity="0.55" stroke-width="1"/>
            <rect x="42" y="14" width="11" height="17" rx="1.2" transform="rotate(10 47 22)" fill="#14532d" stroke="#6ee7b7" stroke-opacity="0.6" stroke-width="1"/>
            <path d="M10 32 C10 49,20 55,32 55 C44 55,54 49,54 32 Z" fill="url(#f_${u}_bw)" stroke="#e5b567" stroke-width="1.4"/>
            <rect x="22" y="53.5" width="20" height="3.8" rx="1.5" fill="#2b0c10" stroke="#e5b567" stroke-width="1"/>
            <ellipse cx="32" cy="32" rx="22" ry="9.5" fill="#78350f" stroke="#f7d99c" stroke-width="1.4"/>
            <ellipse cx="32" cy="32.5" rx="19.5" ry="7.6" fill="url(#f_${u}_sp)"/>
            <path d="M16 33 Q22 29 28 33 T40 33 T48 32.5" stroke="#fef9c3" stroke-width="2.1" fill="none" stroke-linecap="round"/>
            <path d="M19 36 Q25 32.5 31 36 T44 35.5" stroke="#fde047" stroke-width="1.9" fill="none" stroke-linecap="round"/>
            <ellipse cx="24" cy="28" rx="7.2" ry="5.4" transform="rotate(-10 24 28)" fill="#fffdf5" stroke="#d6d3d1" stroke-width="1"/>
            <ellipse cx="24" cy="28.3" rx="4" ry="3" transform="rotate(-10 24 28.3)" fill="url(#f_${u}_yk)"/>
            <circle cx="22.8" cy="27.3" r="0.9" fill="#ffffff"/>
            <ellipse cx="37.5" cy="29.5" rx="7.2" ry="5.4" transform="rotate(12 37.5 29.5)" fill="#fffdf5" stroke="#d6d3d1" stroke-width="1"/>
            <ellipse cx="37.5" cy="29.8" rx="4" ry="3" transform="rotate(12 37.5 29.8)" fill="url(#f_${u}_yk)"/>
            <circle cx="36.3" cy="28.8" r="0.9" fill="#ffffff"/>
            <circle cx="29" cy="35.5" r="1.6" fill="#4ade80"/><circle cx="33" cy="36.5" r="1.5" fill="#22c55e"/><circle cx="45" cy="34" r="1.4" fill="#86efac"/>
            <path d="M18 20 C16 16,20 13,18 9" stroke="#fff7ed" stroke-width="1.5" stroke-linecap="round" fill="none" opacity="0.78"/>
            <path d="M27 18 C25 14,29 11,27 7" stroke="#fff7ed" stroke-width="1.5" stroke-linecap="round" fill="none" opacity="0.82"/>
          </svg>`;

        case "matcha_daifuku":
          return `<svg viewBox="0 0 64 64" class="food-svg-art" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <radialGradient id="f_${u}_mo" cx="38%" cy="30%" r="68%"><stop offset="0%" stop-color="#dcfce7"/><stop offset="45%" stop-color="#4ade80"/><stop offset="85%" stop-color="#16a34a"/><stop offset="100%" stop-color="#14532d"/></radialGradient>
              <radialGradient id="f_${u}_rb" cx="42%" cy="38%" r="60%"><stop offset="0%" stop-color="#be123c"/><stop offset="55%" stop-color="#7f1d1d"/><stop offset="100%" stop-color="#450a0a"/></radialGradient>
            </defs>
            <ellipse cx="32" cy="50" rx="25" ry="9" fill="#172038" stroke="#e5b567" stroke-width="1.3"/>
            <path d="M11 47 C16 37,30 35,38 42 C30 49,19 51,11 47 Z" fill="#15803d" stroke="#4ade80" stroke-width="0.8"/>
            <ellipse cx="24" cy="36" rx="13.5" ry="12" fill="url(#f_${u}_mo)" stroke="#14532d" stroke-width="1.1"/>
            <path d="M17 31 C19.5 27.5,24.5 26.5,28.5 28" stroke="#ecfdf5" stroke-width="2.1" stroke-linecap="round" fill="none" opacity="0.82"/>
            <path d="M28 43 C28 31,36 24,44 24 C52 24,55 31,55 43 C48 48,35 48,28 43 Z" fill="url(#f_${u}_mo)" stroke="#14532d" stroke-width="1.1"/>
            <ellipse cx="41.5" cy="41.5" rx="13" ry="9.5" fill="#4ade80" stroke="#14532d" stroke-width="1"/>
            <ellipse cx="41.5" cy="41.5" rx="10.2" ry="7.2" fill="#fffdf5"/>
            <ellipse cx="41.5" cy="41.8" rx="6.8" ry="4.8" fill="url(#f_${u}_rb)"/>
            <circle cx="39.5" cy="40.5" r="1.2" fill="#fda4af" opacity="0.65"/>
            <circle cx="22" cy="21" r="1.3" fill="#bbf7d0"/><circle cx="27" cy="18" r="1.1" fill="#86efac"/><circle cx="46" cy="20" r="1.3" fill="#fef08a"/>
          </svg>`;

        default:
          return `<svg viewBox="0 0 64 64" class="food-svg-art" xmlns="http://www.w3.org/2000/svg">
            <circle cx="32" cy="32" r="22" fill="#2c2438" stroke="#e5b567" stroke-width="2"/>
            <circle cx="32" cy="32" r="10" fill="#f5c451"/>
          </svg>`;
      }
    },

    renderFoodIcon(itemId, size = "lg") {
      const item = global.CuisineData && global.CuisineData.getItem(itemId);
      const kind = item ? item.kind : "ingredient";
      const uid = ++this._foodSvgUid;
      const svg = this._buildFoodSvgMarkup(itemId, uid);
      return `<span class="food-medallion size-${size} is-${kind} item-${itemId}" aria-hidden="true">${svg}</span>`;
    },

    renderCuisine(st) {
      if (!st || !global.CuisineData) return;
      this._bindCuisineControls();
      this._syncCuisineSubTab();

      const prof = st.profile || {};
      const inv = prof.inventory || {};
      const shop = (st.cuisineShop && st.cuisineShop.items) || prof.shopItems || [];
      const refreshCost = (st.cuisineShop && st.cuisineShop.refreshCost) || global.CuisineData.REFRESH_COST;

      const refreshBtn = document.getElementById("btnRefreshCuisineShop");
      if (refreshBtn) {
        refreshBtn.textContent = `🔄 刷新货物（消耗 ${refreshCost} 魂玉）`;
        refreshBtn.disabled = (prof.soul || 0) < refreshCost;
      }

      // 1. 🛍️ 杂货铺 6 格随机商品（紧凑居中工坊卡 + 大尺寸矢量图标 + 悬停浮动流光）
      const shopGrid = document.getElementById("cuisineShopGrid");
      if (shopGrid) {
        shopGrid.innerHTML = shop
          .map((slot) => {
            const item = global.CuisineData.getItem(slot.itemId);
            if (!item) return "";
            const isDish = item.kind === "dish";
            const owned = inv[item.id] || 0;
            const cantAfford = (prof.soul || 0) < slot.price;
            const fans = isDish ? global.CuisineData.getDishFans(item.id) : null;
            const subHint =
              isDish && fans && fans.bestFor.length
                ? `最爱：<b>${fans.bestFor.join(" / ")}</b>（+${fans.bestExp}❤）`
                : isDish && fans && fans.likeFor.length
                ? `喜欢：<b>${fans.likeFor.join(" / ")}</b>（+${fans.likeExp}❤）`
                : item.desc;
            return `
              <div class="cuisine-shop-card scroll-panel ${isDish ? "is-dish" : "is-ing"} ${slot.purchased ? "is-sold" : ""}">
                <div class="cuisine-card-top">
                  <span class="cuisine-kind-tag ${isDish ? "dish" : "ing"}">${isDish ? "成品料理" : "基础食材"}</span>
                  <span class="cuisine-owned-tag">背包 ×${owned}</span>
                </div>
                <div class="cuisine-card-mid">
                  ${this.renderFoodIcon(item.id, "lg")}
                  <div class="cuisine-item-info">
                    <h4>${item.name} <small>×${slot.qty}</small></h4>
                    <p>${subHint}</p>
                  </div>
                </div>
                <button type="button" class="btn btn-sm ${slot.purchased ? "btn-ghost" : "btn-gold"} cuisine-buy-btn" data-slot-id="${slot.slotId}" ${slot.purchased || cantAfford ? "disabled" : ""}>
                  ${slot.purchased ? "已购入（刷新后补货）" : `◈ ${slot.price} 魂玉购买`}
                </button>
              </div>`;
          })
          .join("");

        shopGrid.querySelectorAll(".cuisine-buy-btn").forEach((btn) => {
          btn.addEventListener("click", async () => {
            const slotId = btn.dataset.slotId;
            try {
              const resp = await global.ApiClient.buyCuisineShopItem(slotId);
              BgmManager.playSfx("spirit");
              global.showToast(`🛍️ 购入「${resp.itemName} ×${resp.qty}」已存入灵膳背包！`);
              this.renderAll();
            } catch (err) {
              BgmManager.playSfx("click");
              global.showToast(err.message, true);
            }
          });
        });
      }

      // 2. 🍳 料理合成 5 道食谱（紧凑手游工坊卡：左大图圆盘徽章 + 右名称/库存/喜好 + 底材料与右下角合成按钮）
      const recipeGrid = document.getElementById("cuisineRecipeGrid");
      if (recipeGrid) {
        recipeGrid.innerHTML = global.CuisineData.RECIPES.map((dish) => {
          const ownedDish = inv[dish.id] || 0;
          const fans = global.CuisineData.getDishFans(dish.id);
          const reqs = Object.entries(dish.recipe);
          const canCraft = reqs.every(([ingId, need]) => (inv[ingId] || 0) >= need);
          const reqsHtml = reqs
            .map(([ingId, need]) => {
              const ing = global.CuisineData.getItem(ingId);
              const have = inv[ingId] || 0;
              const ok = have >= need;
              return `<span class="recipe-mat-pill ${ok ? "is-ok" : "is-lack"}">${this.renderFoodIcon(ingId, "xs")}<span>${ing ? ing.name : ingId}</span><b>${have}/${need}</b></span>`;
            })
            .join("");

          const prefRows = [];
          if (fans.bestFor.length) {
            prefRows.push(
              `<div class="recipe-pref-row"><span class="pref-tag best">最爱 +${fans.bestExp}❤</span><span class="pref-names">${fans.bestFor.join(" / ")}</span></div>`
            );
          }
          if (fans.likeFor.length) {
            prefRows.push(
              `<div class="recipe-pref-row"><span class="pref-tag like">喜欢 +${fans.likeExp}❤</span><span class="pref-names">${fans.likeFor.join(" / ")}</span></div>`
            );
          }

          return `
            <div class="cuisine-recipe-card scroll-panel ${canCraft ? "is-craftable" : "is-lacking"}" data-dish-id="${dish.id}">
              <div class="recipe-main">
                ${this.renderFoodIcon(dish.id, "lg")}
                <div class="recipe-info">
                  <div class="recipe-title-row">
                    <h4>${dish.name}</h4>
                    <span class="recipe-owned">库存 ×${ownedDish}</span>
                  </div>
                  <div class="recipe-prefs">${prefRows.join("")}</div>
                </div>
              </div>
              <div class="recipe-footer">
                <div class="recipe-mats">${reqsHtml}</div>
                <button type="button" class="btn btn-sm ${canCraft ? "btn-gold" : "btn-ghost"} recipe-craft-btn" data-dish-id="${dish.id}" ${!canCraft ? "disabled" : ""}>
                  ${canCraft ? "🍳 合成" : "材料不足"}
                </button>
              </div>
            </div>`;
        }).join("");

        const triggerCraft = async (dishId) => {
          try {
            const resp = await global.ApiClient.craftDish(dishId);
            BgmManager.playSfx("upgrade");
            global.showToast(`🍳 烹制成功：「${resp.dishName} ×1」已存入灵膳背包！`);
            this.renderAll();
          } catch (err) {
            BgmManager.playSfx("click");
            global.showToast(err.message, true);
          }
        };

        recipeGrid.querySelectorAll(".recipe-craft-btn").forEach((btn) => {
          btn.addEventListener("click", (ev) => {
            ev.stopPropagation();
            triggerCraft(btn.dataset.dishId);
          });
        });

        recipeGrid.querySelectorAll(".cuisine-recipe-card.is-craftable").forEach((card) => {
          card.addEventListener("click", () => {
            triggerCraft(card.dataset.dishId);
          });
        });
      }

      // 3. 底部灵膳背包实时一览（同步采用精致 SVG 小徽章）
      const pantryEl = document.getElementById("cuisinePantryList");
      if (pantryEl) {
        const allItems = [...global.CuisineData.RECIPES, ...global.CuisineData.INGREDIENTS];
        const ownedChips = allItems
          .filter((it) => (inv[it.id] || 0) > 0)
          .map(
            (it) =>
              `<span class="pantry-chip ${it.kind === "dish" ? "is-dish" : "is-ing"}">${this.renderFoodIcon(it.id, "xs")}<span>${it.name}</span><b>×${inv[it.id]}</b></span>`
          );
        pantryEl.innerHTML = ownedChips.length
          ? ownedChips.join("")
          : `<span class="pantry-empty">暂无食材或料理，可在上方杂货铺购买或通关关卡掉落获取</span>`;
      }
    },
  };

  global.MetaUI = MetaUI;
})(window);
