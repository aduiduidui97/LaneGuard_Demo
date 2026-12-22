/**
 * 视觉小说式剧情演出组件
 * 1. 支持 0.4s 双缓冲全屏 CG 背景淡入淡出（background-size: cover; background-position: center; 无模糊遮挡）
 * 2. 支持单幕分两张 CG 切换（如 3/9 归途异变：初显男主独行夜路，点击或 1.2s 后自动淡入提灯小妖围拢）
 * 3. 支持全屏 CG 模式自动隐藏方形占位立绘，并 100% 向后兼容第 2~6 幕的立绘展示
 * 4. 支持震屏、红光闪屏、本命觉醒金辉；严格清理全部定时器防串行与泄漏
 */
(function (global) {
  // 场景渐变占位表（当单幕未配置 bgImage 或图片缺失时优雅降级）
  const STORY_BACKGROUNDS = {
    boundary: {
      image: "assets/bg/story_boundary.png",
      themeClass: "bg-theme-boundary",
    },
    school: {
      image: "assets/bg/story_school.png",
      themeClass: "bg-theme-school",
    },
    night_road: {
      image: "assets/bg/story_night_road.png",
      themeClass: "bg-theme-night-road",
    },
    default: {
      image: "",
      themeClass: "bg-theme-default",
    },
  };

  const PORTRAIT_ANIM_CLASSES = [
    "anim-fade-in",
    "anim-recoil",
    "anim-slam-in",
    "anim-pop",
    "anim-jolt",
    "anim-dash-in",
  ];

  const StoryPlayer = {
    lines: [],
    index: 0,
    typingTimer: null,
    bgSwitchTimer: null,
    bgSecondPending: false,
    isTyping: false,
    onDone: null,
    currentBgKey: null,
    currentBgImage: null,
    activeGradSlot: 0,
    activeImgSlot: 0,
    bgLoadSeq: 0,
    failedPortraitSrcs: new Set(),

    init() {
      this.overlay = document.getElementById("storyOverlay");
      this.stageEl = document.getElementById("storyStage");
      this.gradSlots = [
        document.getElementById("storyBgGradA"),
        document.getElementById("storyBgGradB"),
      ];
      this.imgSlots = [
        document.getElementById("storyBgImgA"),
        document.getElementById("storyBgImgB"),
      ];
      this.auraLayer = document.getElementById("storyAuraLayer");
      this.flashLayer = document.getElementById("storyFlashLayer");

      this.leftImg = document.getElementById("storyPortraitLeft");
      this.rightImg = document.getElementById("storyPortraitRight");
      this.speakerEl = document.getElementById("storySpeaker");
      this.titleEl = document.getElementById("storySpeakerTitle");
      this.progressEl = document.getElementById("storyProgress");
      this.textEl = document.getElementById("storyText");
      this.boxEl = document.getElementById("storyBox");
      this.skipBtn = document.getElementById("btnStorySkip");

      // 立绘加载失败时静默隐藏并记录，避免连续多句重复露出破图框
      [this.leftImg, this.rightImg].forEach((img) => {
        if (!img) return;
        img.addEventListener("error", () => {
          const src = img.getAttribute("src");
          if (src) this.failedPortraitSrcs.add(src);
          img.classList.add("hidden");
        });
      });

      this.boxEl.addEventListener("click", (e) => {
        // 阻止点击/拖拽剧情框右下角音量组件时误推进下一句剧情
        if (e && e.target && e.target.closest && e.target.closest(".audio-control-wrap")) {
          e.stopPropagation();
          return;
        }
        if (global.__lastAudioDragEndTs && Date.now() - global.__lastAudioDragEndTs < 260) {
          return;
        }
        this.advance();
      });
      this.skipBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        this.finish();
      });
    },

    _preloadLines(lines) {
      const seen = new Set();
      (lines || []).forEach((line) => {
        [line.bgImage, line.bgImageSecond].forEach((src) => {
          if (!src || seen.has(src)) return;
          seen.add(src);
          const pre = new Image();
          pre.src = encodeURI(src);
        });
      });
      // 预加载首句语音（异步非阻塞），降低开场首帧播音延迟
      const firstVoice = lines && lines[0] && lines[0].voice;
      if (firstVoice && global.SfxEngine && typeof global.SfxEngine.preloadVoiceUrl === "function") {
        global.SfxEngine.preloadVoiceUrl(firstVoice);
      }
    },

    stopVoice() {
      try {
        if (global.SfxEngine && typeof global.SfxEngine.stopAllVoices === "function") {
          global.SfxEngine.stopAllVoices();
        }
      } catch {}
    },

    _playLineVoice(line) {
      try {
        // 每次切换到新台词节点前，立即停止上一句尚未播完的剧情语音
        this.stopVoice();
        if (!line || !line.voice) return;
        if (global.SfxEngine && typeof global.SfxEngine.playVoiceUrl === "function") {
          const isBoss = String(line.speaker || "").includes("鬼王");
          global.SfxEngine.playVoiceUrl(line.voice, {
            volume: isBoss ? 1.05 : 0.96,
            priority: 3,
            force: true,
          });
        }
        // 顺手异步预加载下一句语音（纯后台缓存，不阻塞当前动画）
        const nextLine = this.lines[this.index + 1];
        if (
          nextLine &&
          nextLine.voice &&
          global.SfxEngine &&
          typeof global.SfxEngine.preloadVoiceUrl === "function"
        ) {
          global.SfxEngine.preloadVoiceUrl(nextLine.voice);
        }
      } catch {}
    },

    play(lines, onDone) {
      if (!lines || !lines.length) {
        if (onDone) onDone();
        return;
      }
      this.clearTimer();
      this.clearBgSwitchTimer();
      this.lines = lines;
      this.index = 0;
      this.onDone = onDone;
      this.currentBgKey = null;
      this.currentBgImage = null;
      this._resetEffects();
      this._preloadLines(lines);
      this.overlay.classList.remove("hidden");
      this.renderCurrent();
    },

    clearTimer() {
      if (this.typingTimer) {
        clearInterval(this.typingTimer);
        this.typingTimer = null;
      }
      this.isTyping = false;
    },

    clearBgSwitchTimer() {
      if (this.bgSwitchTimer) {
        clearTimeout(this.bgSwitchTimer);
        this.bgSwitchTimer = null;
      }
      this.bgSecondPending = false;
    },

    _resetEffects() {
      if (this.stageEl) {
        this.stageEl.classList.remove("shake-light", "shake-heavy");
      }
      if (this.flashLayer) {
        this.flashLayer.classList.remove("flash-crimson");
      }
      if (this.auraLayer) {
        this.auraLayer.classList.remove("aura-gold");
      }
      if (this.overlay) {
        this.overlay.classList.remove("cg-mode");
      }
    },

    _applyBackground(bgKey, explicitImage) {
      const key = bgKey && STORY_BACKGROUNDS[bgKey] ? bgKey : "default";
      const cfg = STORY_BACKGROUNDS[key];
      const targetImage = explicitImage || cfg.image || "";

      // 1) 双缓冲 CSS 渐变底色 0.4s 淡入淡出（作为无图占位与切换基底）
      if (this.currentBgKey !== key) {
        this.currentBgKey = key;
        if (this.gradSlots[0] && this.gradSlots[1]) {
          const nextIdx = 1 - this.activeGradSlot;
          const curEl = this.gradSlots[this.activeGradSlot];
          const nextEl = this.gradSlots[nextIdx];
          nextEl.className = `story-bg-slot ${cfg.themeClass}`;
          void nextEl.offsetWidth;
          nextEl.classList.add("is-visible");
          curEl.classList.remove("is-visible");
          this.activeGradSlot = nextIdx;
        }
      }

      // 2) 全屏剧情 CG 背景图双缓冲 0.4s 淡入淡出（background-size: cover; background-position: center;）
      if (this.currentBgImage === targetImage) return;
      this.currentBgImage = targetImage;

      if (this.imgSlots[0] && this.imgSlots[1]) {
        const seq = ++this.bgLoadSeq;
        const curImg = this.imgSlots[this.activeImgSlot];
        const nextIdx = 1 - this.activeImgSlot;
        const nextImg = this.imgSlots[nextIdx];

        if (!targetImage) {
          curImg.classList.remove("is-visible");
          nextImg.classList.remove("is-visible");
          return;
        }

        const safeUrl = encodeURI(targetImage);
        const probe = new Image();
        probe.onload = () => {
          if (seq !== this.bgLoadSeq) return;
          nextImg.style.backgroundImage = `url("${safeUrl}")`;
          nextImg.classList.remove("is-visible");
          void nextImg.offsetWidth;
          nextImg.classList.add("is-visible");
          curImg.classList.remove("is-visible");
          this.activeImgSlot = nextIdx;
        };
        probe.onerror = () => {
          if (seq !== this.bgLoadSeq) return;
          curImg.classList.remove("is-visible");
          nextImg.classList.remove("is-visible");
        };
        probe.src = safeUrl;
      }
    },

    _triggerSecondBg(line) {
      this.clearBgSwitchTimer();
      if (!line || !line.bgImageSecond) return;
      this._applyBackground(line.bg, line.bgImageSecond);
      if (line.bgSecondEffect) {
        this._triggerEffect(line.bgSecondEffect);
      }
    },

    _applyPortraitSlot(imgEl, cfg) {
      if (!imgEl) return;
      imgEl.classList.remove("is-active", "is-dimmed", "is-cutout", ...PORTRAIT_ANIM_CLASSES);

      if (!cfg || !cfg.src || this.failedPortraitSrcs.has(cfg.src)) {
        imgEl.classList.add("hidden");
        if (!cfg || !cfg.src) imgEl.removeAttribute("src");
        return;
      }

      const isCutout = !!cfg.transparent || /protagonist\.(?:png|webp)$/i.test(cfg.src);
      if (isCutout) imgEl.classList.add("is-cutout");
      imgEl.classList.add(cfg.dim ? "is-dimmed" : "is-active");

      const prevSrc = imgEl.getAttribute("src");
      if (prevSrc !== cfg.src) {
        imgEl.setAttribute("src", cfg.src);
      }
      imgEl.classList.remove("hidden");

      if (cfg.anim) {
        const animClass = `anim-${cfg.anim}`;
        if (PORTRAIT_ANIM_CLASSES.includes(animClass)) {
          void imgEl.offsetWidth;
          imgEl.classList.add(animClass);
        }
      }
    },

    _triggerEffect(effectName) {
      if (this.stageEl) {
        this.stageEl.classList.remove("shake-light", "shake-heavy");
      }
      if (this.flashLayer) {
        this.flashLayer.classList.remove("flash-crimson");
      }

      if (effectName === "shake-light" && this.stageEl) {
        void this.stageEl.offsetWidth;
        this.stageEl.classList.add("shake-light");
      } else if (effectName === "crimson-flash-shake") {
        if (this.stageEl) {
          void this.stageEl.offsetWidth;
          this.stageEl.classList.add("shake-heavy");
        }
        if (this.flashLayer) {
          void this.flashLayer.offsetWidth;
          this.flashLayer.classList.add("flash-crimson");
        }
      }
    },

    _applyStageEffects(line) {
      if (this.auraLayer) {
        this.auraLayer.classList.toggle("aura-gold", line.aura === "gold");
      }
      this._triggerEffect(line.effect || "");
    },

    renderCurrent() {
      this.clearTimer();
      this.clearBgSwitchTimer();
      const line = this.lines[this.index];
      if (!line) {
        this.finish();
        return;
      }

      const isCgScene = !!line.bgImage;
      if (this.overlay) {
        this.overlay.classList.toggle("cg-mode", isCgScene);
      }

      this.speakerEl.textContent = line.speaker || "旁白";
      this.titleEl.textContent = line.title || "";
      this.titleEl.style.display = line.title ? "inline-block" : "none";
      this.progressEl.textContent = `${this.index + 1} / ${this.lines.length}`;

      // 1. 全屏 CG / 场景背景切换（0.4s 淡入淡出）
      this._applyBackground(line.bg, line.bgImage);

      // 若该幕配置了双阶段背景切换（如 3/9：第三幕背景图1 -> 第三幕背景图2），启动定时淡入切换
      if (line.bgImageSecond) {
        this.bgSecondPending = true;
        const delayMs = typeof line.bgSwitchDelayMs === "number" ? line.bgSwitchDelayMs : 1200;
        const curIdx = this.index;
        this.bgSwitchTimer = setTimeout(() => {
          if (this.index !== curIdx || !this.bgSecondPending) return;
          this._triggerSecondBg(line);
        }, delayMs);
      }

      // 2. 立绘展示：全屏剧情 CG 幕（hidePortraits: true）隐藏方形立绘，完整呈现 CG；第 2~6 幕照常展示立绘
      if (line.hidePortraits) {
        this._applyPortraitSlot(this.leftImg, null);
        this._applyPortraitSlot(this.rightImg, null);
      } else if (line.portraits && typeof line.portraits === "object") {
        this._applyPortraitSlot(this.leftImg, line.portraits.left || null);
        this._applyPortraitSlot(this.rightImg, line.portraits.right || null);
      } else {
        const leftCfg = line.portrait && line.side !== "right" ? { src: line.portrait } : null;
        const rightCfg = line.portrait && line.side === "right" ? { src: line.portrait } : null;
        this._applyPortraitSlot(this.leftImg, leftCfg);
        this._applyPortraitSlot(this.rightImg, rightCfg);
      }

      // 3. 震屏 / 红闪 / 金色灵力微光演出
      this._applyStageEffects(line);

      // 3.5 同步播放当前台词节点归档语音（非阻塞，不阻塞打字机与 0.4s CG 淡入淡出）
      this._playLineVoice(line);

      // 4. 逐字打字机演出（长句完整展示，绝不截断）
      const fullText = line.text || "";
      let pos = 0;
      this.textEl.textContent = "";
      this.textEl.scrollTop = 0;
      this.boxEl.scrollTop = 0;
      this.isTyping = true;

      this.typingTimer = setInterval(() => {
        pos += 1;
        this.textEl.textContent = fullText.slice(0, pos);
        if (pos >= fullText.length) {
          this.clearTimer();
        }
      }, 24);
    },

    advance() {
      const line = this.lines[this.index];
      if (!line) {
        this.finish();
        return;
      }

      // 若处于双背景幕且尚未切到第二张（例如 3/9 提前点击），先切到第二张 CG 并速显全文，再点进入下一幕
      if (this.bgSecondPending) {
        this._triggerSecondBg(line);
        if (this.isTyping) {
          this.clearTimer();
          this.textEl.textContent = line.text || "";
        }
        return;
      }

      if (this.isTyping) {
        this.clearTimer();
        this.textEl.textContent = line.text || "";
        return;
      }
      this.index += 1;
      if (this.index >= this.lines.length) {
        this.finish();
      } else {
        this.renderCurrent();
      }
    },

    finish() {
      this.clearTimer();
      this.clearBgSwitchTimer();
      this.stopVoice();
      this._resetEffects();
      this.currentBgKey = null;
      this.currentBgImage = null;
      if (this.imgSlots[0]) this.imgSlots[0].classList.remove("is-visible");
      if (this.imgSlots[1]) this.imgSlots[1].classList.remove("is-visible");
      const storyAudioWrap = this.overlay && this.overlay.querySelector(".audio-control-story");
      if (storyAudioWrap) storyAudioWrap.classList.remove("is-open");
      this.overlay.classList.add("hidden");
      const cb = this.onDone;
      this.onDone = null;
      if (cb) cb();
    },
  };

  global.StoryPlayer = StoryPlayer;
})(window);
