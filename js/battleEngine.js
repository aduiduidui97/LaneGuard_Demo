/**
 * 《界守百鬼录》PvZ 式 5×9 分路策略塔防战斗核心引擎
 * 支持：主线 6 关 / 无尽百鬼模式 / 局内 1~3 阶升阶 / 肉鸽三选一 / 护甲与破甲 / 远程妖狐 / 分裂影傀儡 / 鬼王半血狂暴
 */
(function (global) {
  const ROWS = 5;
  const COLS = 9;
  const CANVAS_W = 1120;
  const CANVAS_H = 560;
  const GRID_X = 116;
  const GRID_Y = 56;
  const CELL_W = 102;
  const CELL_H = 92;

  // ===== 战斗打击感（Juice）视觉参数：仅作用于渲染/动画层，不参与任何伤害、攻速、波次等数值逻辑 =====
  const ACTOR_DRAW_SIZE = 78;
  const FX_PAL = {
    arrow: { core: [236, 254, 255], main: [45, 212, 191], glow: [34, 211, 238] }, // 岚 · 青色风矢
    frost: { core: [240, 249, 255], main: [125, 211, 252], glow: [56, 189, 248] }, // 雪音 · 冰蓝寒芒
    fireball: { core: [254, 240, 138], main: [251, 146, 60], glow: [239, 68, 68] }, // 炽华 · 赤金火弹
    yokai_fire: { core: [236, 254, 255], main: [168, 85, 247], glow: [139, 92, 246], cyan: [45, 212, 191] }, // 妖狐 · 紫青灵火
    slash: { core: [255, 247, 237], main: [253, 224, 71], glow: [245, 158, 11] }, // 通用斩光
    katana: { core: [255, 245, 246], main: [244, 63, 94], glow: [225, 29, 72] }, // 绯盾 · 绯红武士刀斩波
    gold: { core: [255, 251, 235], main: [253, 224, 71], glow: [245, 158, 11] }, // 小夜 · 金色灵环
    tongue: { core: [255, 228, 230], main: [251, 113, 133], glow: [249, 115, 22] }, // 提灯小妖 · 暖橙/淡粉溅射
    iron: { core: [254, 243, 199], main: [148, 163, 184], glow: [251, 191, 36] }, // 玄铁盾妖 · 暗铁灰/金白钝击
    wind: { core: [240, 253, 250], main: [153, 246, 228], glow: [52, 211, 153] }, // 疾风镰鼬 · 青白风刃
    shadow: { core: [199, 210, 254], main: [99, 102, 241], glow: [30, 27, 75] }, // 影傀儡 · 暗影黑液
    crimson: { core: [255, 241, 242], main: [225, 29, 72], glow: [245, 158, 11] }, // 鬼王·夜叉 · 赤红/暗金妖气
  };
  // 预部署 / 选中式神攻击范围高亮色板（柔和半透明，不遮挡棋盘与灵纹）
  const RANGE_PAL = {
    yukine: { fill: [110, 205, 255], fillA: 0.16, stroke: [140, 220, 255], strokeA: 0.78, splashLabel: "寒霜溅射" }, // 雪音 · 冰蓝
    ran: { fill: [90, 230, 180], fillA: 0.16, stroke: [110, 242, 196], strokeA: 0.78 }, // 岚 · 青绿
    chika: { fill: [255, 130, 60], fillA: 0.18, stroke: [255, 168, 96], strokeA: 0.82, splashLabel: "爆炎溅射" }, // 炽华 · 暖橙
    hitate: { fill: [240, 190, 90], fillA: 0.18, stroke: [248, 210, 118], strokeA: 0.82 }, // 绯盾 · 金褐/暖黄
    sayo: { fill: [245, 205, 95], fillA: 0.16, stroke: [253, 224, 115], strokeA: 0.8 }, // 小夜 · 浅金光环
  };
  const FX_LIMITS = { dmgTexts: 36, floatTexts: 48, fx: 130, particles: 340 };
  // 5 位式神的「前摇蓄力 → 释放 → 后摇回弹」时序与基于 Q 版精灵测算的武器/法器局部坐标（以脚底居中为原点，画幅 78x78）
  const UNIT_ATK_PROFILES = {
    sayo: { windup: 0.3, recover: 0.44, muzzleX: 7.8, muzzleY: -47.6, talismanX: 18.7, talismanY: -52.3 }, // 小夜：轻摇神乐铃 -> 脚下阵法亮起 -> 爆出灵力
    ran: { windup: 0.25, recover: 0.28, muzzleX: 25.5, muzzleY: -42.5 }, // 岚：拉弓弦 -> 放箭
    hitate: { windup: 0.15, recover: 0.34, muzzleX: 28, muzzleY: -38 }, // 绯盾：蓄势 -> 突进绯红刀斩 -> 回位
    yukine: { windup: 0.3, recover: 0.28, muzzleX: 21.1, muzzleY: -51.5 }, // 雪音：冰晶法器聚光 -> 释放霜弹
    chika: { windup: 0.25, recover: 0.34, muzzleX: 28.1, muzzleY: -43.7 }, // 炽华：拉火枪瞄准上膛 -> 开火爆焰强后坐力
  };
  const ENEMY_HIT_DUR = 0.22; // 妖怪受击后挫震颤时长
  const ENEMY_FLASH_DUR = 0.08; // 妖怪受击闪白时长
  const UNIT_HIT_DUR = 0.2; // 己方式神受击后挫时长
  const UNIT_FLASH_DUR = 0.08; // 己方式神受击闪红/白时长
  const DMG_TEXT_LIFE = 0.55; // 打怪伤害飘字寿命
  const UNIT_DMG_TEXT_LIFE = 0.45; // 式神受击红字寿命
  const DMG_FONT = '"Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif';

  const rgbaStr = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  const mixRgb = (a, b, t) => [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
  // 干脆后坐力/顶撞曲线：前 28% 迅速到位，随后带一次轻微反向过冲的弹性回弹，结束时归零
  const recoilCurve = (p) => {
    if (p <= 0 || p >= 1) return 0;
    if (p < 0.28) {
      const k = p / 0.28;
      return 1 - (1 - k) * (1 - k);
    }
    const q = (p - 0.28) / 0.72;
    return (1 - q) * (1 - q) * Math.cos(q * Math.PI * 1.5);
  };

  // 预渲染径向光晕贴图（按颜色缓存），避免每帧使用昂贵的 shadowBlur
  const glowSpriteCache = {};
  const getGlowSprite = (c) => {
    const key = c.join(",");
    if (glowSpriteCache[key]) return glowSpriteCache[key];
    const cv = document.createElement("canvas");
    cv.width = cv.height = 64;
    const g2 = cv.getContext("2d");
    const grad = g2.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, rgbaStr(c, 1));
    grad.addColorStop(0.25, rgbaStr(c, 0.55));
    grad.addColorStop(0.6, rgbaStr(c, 0.15));
    grad.addColorStop(1, rgbaStr(c, 0));
    g2.fillStyle = grad;
    g2.fillRect(0, 0, 64, 64);
    glowSpriteCache[key] = cv;
    return cv;
  };

  class BattleEngine {
    constructor(canvas, callbacks) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.cb = callbacks || {};

      this.rafId = null;
      this.lastTs = 0;
      this.running = false;
      this.paused = false;
      this.speedMult = 1;
      this.finished = false;

      // 装饰飘落樱花
      this.petals = Array.from({ length: 24 }, () => ({
        x: Math.random() * CANVAS_W,
        y: Math.random() * CANVAS_H,
        vx: -18 - Math.random() * 24,
        vy: 14 + Math.random() * 20,
        size: 3 + Math.random() * 4,
        rot: Math.random() * Math.PI * 2,
      }));

      this.hoverCell = null;
      this.selectedCardId = null;
      this.shovelMode = false;
      this.selectedUnit = null;
      this._cardHoverTimer = null;
      this._tooltipUnitId = null;

      // 打击感视觉层（命中光斑 / 伤害飘字 / 结界受击震动与脉冲 / 视觉时钟）
      this.fx = [];
      this.dmgTexts = [];
      this.fxTime = 0;
      this._bossLastSkillVoiceTs = 0;
      this._bossLastHitVoiceTs = 0;
      this.barrierShakeT = 0;
      this.barrierShakeDur = 0.35;
      this.barrierShakeAmp = 9.5;
      this.barrierPulseT = 0;
      this.barrierPulseDur = 0.42;
      this._canFilter = typeof this.ctx.filter === "string";

      this._bindCanvasEvents();
    }

    _bindCanvasEvents() {
      const toCanvasCoords = (e) => {
        const rect = this.canvas.getBoundingClientRect();
        return {
          x: ((e.clientX - rect.left) / rect.width) * CANVAS_W,
          y: ((e.clientY - rect.top) / rect.height) * CANVAS_H,
        };
      };

      const toCell = (x, y) => {
        const col = Math.floor((x - GRID_X) / CELL_W);
        const row = Math.floor((y - GRID_Y) / CELL_H);
        if (row >= 0 && row < ROWS && col >= 0 && col < COLS) {
          return { row, col };
        }
        return null;
      };

      this.canvas.addEventListener("mousemove", (e) => {
        if (!this.running) return;
        const p = toCanvasCoords(e);
        this.hoverCell = toCell(p.x, p.y);
      });

      this.canvas.addEventListener("mouseleave", () => {
        this.hoverCell = null;
      });

      this.canvas.addEventListener("click", (e) => {
        if (!this.running || this.finished) return;
        const p = toCanvasCoords(e);
        const cell = toCell(p.x, p.y);
        if (!cell) {
          this.closePopover();
          this._hideDeckTooltip();
          return;
        }
        this.handleCellClick(cell.row, cell.col);
      });

      // 全局指针监听：鼠标一旦离开当前角色卡及其上方数值表（含两者间过渡缝隙），立即隐藏数值表
      // 保留 tooltip 的 pointer-events: none，既不遮挡地图点击，也不会在离开后残留在棋盘上
      global.addEventListener("mousemove", (e) => {
        if (!this._tooltipUnitId) return;
        if (!this._isPointInCardOrTooltip(e.clientX, e.clientY, this._tooltipUnitId)) {
          this._hideDeckTooltip();
        }
      });

      document.documentElement.addEventListener("mouseleave", () => {
        if (this._tooltipUnitId) this._hideDeckTooltip();
      });

      global.addEventListener("blur", () => {
        if (this._tooltipUnitId) this._hideDeckTooltip();
      });
    }

    start(options) {
      this.stop(true);
      if (global.BgmManager) global.BgmManager.enterBattle();
      this.mode = options.mode || "story"; // "story" | "endless"
      this.profile = options.profile;
      this.levelCfg =
        this.mode === "story"
          ? global.GameData.getLevel(options.levelId)
          : global.GameData.levelsCfg.endless;
      this.levelId = this.mode === "story" ? this.levelCfg.id : 0;

      // 局外灵市永久祈福加成
      const shopOwned = (this.profile && this.profile.shopOwned) || {};
      const bonusEnergy = (shopOwned.shrine_blessing || 0) * 15;
      const bonusLives = shopOwned.soul_talisman || 0;

      this.energy = this.levelCfg.startEnergy + bonusEnergy;
      this.passiveEnergyRate = this.levelCfg.passiveEnergyRate || 4.5;
      this.maxLives = this.levelCfg.baseLives + bonusLives;
      this.lives = this.maxLives;
      this.kills = 0;
      this.elapsedSec = 0;
      this.simTime = 0;

      // 肉鸽词条状态（每次开局重置，防重开 Buff 残留！）
      this.buffs = {
        atkMult: 0,
        hpMult: 0,
        speedMult: 0,
        upgradeDiscount: 0,
        killEnergyBonus: 0,
        pickedIcons: [],
      };

      // 地形表
      this.tileMap = {};
      (this.levelCfg.tiles || []).forEach((t) => {
        this.tileMap[`${t.row},${t.col}`] = t.type;
      });

      // 实体集合
      this.units = [];
      this.enemies = [];
      this.projectiles = [];
      this.particles = [];
      this.floatTexts = [];
      this.fx = [];
      this.dmgTexts = [];
      this.fxTime = 0;
      this._bossLastSkillVoiceTs = 0;
      this._bossLastHitVoiceTs = 0;

      // 卡牌冷却
      this.unlockedUnits =
        this.mode === "endless"
          ? global.GameData.unitsCfg.units.map((u) => u.id)
          : [...(this.profile.unlockedUnits || ["sayo", "hitate", "ran"])];
      if (this.mode === "story" && this.levelCfg.unlockUnit) {
        if (!this.unlockedUnits.includes(this.levelCfg.unlockUnit)) {
          this.unlockedUnits.push(this.levelCfg.unlockUnit);
        }
      }
      this.cardCooldowns = {};
      this.unlockedUnits.forEach((id) => (this.cardCooldowns[id] = 0));

      // 波次控制
      this.currentWaveIdx = 0;
      this.wavesCleared = 0;
      this.waitingBuffChoice = false;
      this.triggeredRewardWaves = new Set();
      this.waveSpawns = [];
      this.waveTimer = 0;
      this.currentWaveHpMult = this.levelCfg.enemyHpMult || 1.0;
      this.currentWaveAtkMult = this.levelCfg.enemyAtkMult || 1.0;

      this.selectedCardId = null;
      this.shovelMode = false;
      this.selectedUnit = null;
      this.paused = false;
      this.speedMult = 1;
      this.finished = false;
      this.running = true;
      this.screenShake = 0;
      this.barrierShakeT = 0;
      this.barrierPulseT = 0;

      this.closePopover();
      this._setPauseBanner(false);
      this._hideBossWarnBanner();
      this._beginWave(0);
      this._initDeckDom();
      this._syncDeckUI();
      this._syncHud();

      this.lastTs = performance.now();
      const loop = (ts) => {
        if (!this.running) return;
        const rawDt = Math.min(0.1, (ts - this.lastTs) / 1000);
        this.lastTs = ts;
        if (!this.paused && !this.waitingBuffChoice && !this.finished) {
          this.elapsedSec += rawDt;
          // 子步进防止 2 倍速下高速单位穿模跳过阻挡格
          let rem = rawDt * this.speedMult;
          while (rem > 0) {
            const step = Math.min(0.04, rem);
            this.update(step);
            rem -= step;
            if (this.finished || this.waitingBuffChoice) break;
          }
        } else if (this.paused && !this.finished) {
          // 战术暂停下仅刷新轻量视觉特效（部署光效/飘字/樱花），敌人与计时器保持完全静止
          this._updateVisualFx(rawDt);
        }
        this.render();
        this.rafId = requestAnimationFrame(loop);
      };
      this.rafId = requestAnimationFrame(loop);
    }

    stop(keepBgm = false) {
      this.running = false;
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      this._setPauseBanner(false);
      this._hideBossWarnBanner();
      this.closePopover();
      this._hideDeckTooltip();
      if (!keepBgm && global.BgmManager) {
        global.BgmManager.exitToLobby();
      }
    }

    _setPauseBanner(show) {
      const el = document.getElementById("pauseBanner");
      if (el) el.classList.toggle("hidden", !show);
    }

    togglePause() {
      if (this.waitingBuffChoice || this.finished) return this.paused;
      this.paused = !this.paused;
      this._setPauseBanner(this.paused);
      if (global.BgmManager) global.BgmManager.setBattlePaused(this.paused);
      this._syncDeckUI();
      this._syncHud();
      this.render();
      return this.paused;
    }

    toggleSpeed() {
      this.speedMult = this.speedMult === 1 ? 2 : 1;
      if (global.BgmManager) global.BgmManager.ensureNormalRate();
      return this.speedMult;
    }

    selectCard(unitId) {
      if (!this.running || this.finished || this.waitingBuffChoice) return;
      this._playSfx("click");
      this._clearCardHoverTimer();
      this.shovelMode = false;
      this.closePopover();

      // 再次点击当前已选卡牌 -> 取消选中并关闭数值表
      if (this.selectedCardId === unitId) {
        this.selectedCardId = null;
        this._hideDeckTooltip();
        this._syncDeckUI();
        this.render();
        return;
      }

      // 无论是否冷却或灵力足够，点击角色卡时都立即在上方弹出该角色的实时数值表供查看
      this._showDeckTooltip(unitId);

      // 校验冷却与灵力：不可部署时即时反馈原因，避免选中态卡死在不可用卡牌上
      const cfg = global.GameData.getUnit(unitId);
      const cd = this.cardCooldowns[unitId] || 0;
      if (cd > 0) {
        this.selectedCardId = null;
        this._toast(`${cfg.name} 召唤冷却中（剩余 ${cd.toFixed(1)}s）`, true);
        this._syncDeckUI();
        this.render();
        return;
      }

      const meta = (this.profile.units && this.profile.units[unitId]) || { level: 1, star: 1 };
      const st = global.GameData.computeUnitStats(unitId, meta, 1);
      if (this.energy < st.cost) {
        this.selectedCardId = null;
        this._toast(`灵力不足，部署 ${cfg.name} 需要 ${st.cost}✨（当前 ${Math.floor(this.energy)}✨）`, true);
        this._syncDeckUI();
        this.render();
        return;
      }

      this.selectedCardId = unitId;
      this._syncDeckUI();
      this.render();
    }

    toggleShovel() {
      this._playSfx("click");
      this.selectedCardId = null;
      this.closePopover();
      this._hideDeckTooltip();
      this.shovelMode = !this.shovelMode;
      this._syncDeckUI();
      this.render();
    }

    _beginWave(idx) {
      this.currentWaveIdx = idx;
      this.waveTimer = 0;
      let waveData;
      if (this.mode === "story") {
        waveData = this.levelCfg.waves[idx];
        this.currentWaveHpMult = this.levelCfg.enemyHpMult || 1.0;
        this.currentWaveAtkMult = this.levelCfg.enemyAtkMult || 1.0;
      } else {
        waveData = global.GameData.generateEndlessWave(idx + 1);
        this.currentWaveHpMult = waveData.hpMult;
        this.currentWaveAtkMult = waveData.atkMult;
      }
      this.waveSpawns = waveData.spawns
        .map((s) => Object.assign({ spawned: false }, s))
        .sort((a, b) => a.time - b.time);

      this._showBanner(waveData.name);
      this._syncHud();
    }

    _showBanner(text) {
      const el = document.getElementById("waveBanner");
      if (!el) return;
      el.textContent = text;
      el.classList.remove("hidden");
      clearTimeout(this._bannerTimer);
      this._bannerTimer = setTimeout(() => el.classList.add("hidden"), 2600);
    }

    _getBossWarnEl() {
      let el = document.getElementById("bossWarnBanner");
      if (!el) {
        const wrap = document.getElementById("battleStageWrap");
        if (!wrap) return null;
        el = document.createElement("div");
        el.id = "bossWarnBanner";
        el.className = "boss-warn-banner hidden";
        el.setAttribute("role", "alert");
        el.innerHTML = `
          <span class="boss-warn-seal" aria-hidden="true">鬼</span>
          <span class="boss-warn-text">【警告 · 鬼王夜叉降临】</span>
          <span class="boss-warn-seal" aria-hidden="true">王</span>
        `;
        wrap.appendChild(el);
      }
      return el;
    }

    _hideBossWarnBanner() {
      clearTimeout(this._bossWarnTimer);
      clearTimeout(this._bossWarnFadeTimer);
      const el = document.getElementById("bossWarnBanner");
      if (el) {
        el.classList.add("hidden");
        el.classList.remove("is-fading", "is-active");
      }
    }

    _isBossEnemy(e, cfg) {
      if (!e) return false;
      const enemyCfg = cfg || (global.GameData && global.GameData.getEnemy(e.enemyId));
      return (
        e.enemyId === "boss_shuten" ||
        !!(enemyCfg && Array.isArray(enemyCfg.traits) && enemyCfg.traits.includes("boss"))
      );
    }

    _playBossVoice(trigger, opts) {
      try {
        if (global.SfxEngine && typeof global.SfxEngine.playVoice === "function") {
          global.SfxEngine.playVoice(
            "oni_king",
            trigger,
            Object.assign({ volume: 1.08 }, opts || {})
          );
        }
      } catch {}
    }

    // 鬼王·夜叉 Boss 专属登场警告横幅（约 2.5s 后平滑淡出）+ 太鼓震鸣音效 + 登场日语语音（每只 Boss 仅触发一次）
    _triggerBossAppearWarn() {
      try {
        this._playSfx("boss_appear");
        const now = performance.now();
        this._bossLastHitVoiceTs = now;
        this._bossLastSkillVoiceTs = now;
        this._playBossVoice("opening", { priority: 3, force: true });
        this.screenShake = Math.max(this.screenShake || 0, 5.2);
        const el = this._getBossWarnEl();
        if (!el) return;

        clearTimeout(this._bossWarnTimer);
        clearTimeout(this._bossWarnFadeTimer);
        el.classList.remove("hidden", "is-fading", "is-active");
        void el.offsetWidth;
        el.classList.add("is-active");

        this._bossWarnTimer = setTimeout(() => {
          el.classList.add("is-fading");
          this._bossWarnFadeTimer = setTimeout(() => {
            el.classList.add("hidden");
            el.classList.remove("is-fading", "is-active");
          }, 420);
        }, 2450);
      } catch {}
    }

    getUnitAt(row, col) {
      return this.units.find((u) => u.row === row && u.col === col && u.hp > 0) || null;
    }

    getUnitMetaStar(unitId) {
      const metaState = (this.profile && this.profile.units && this.profile.units[unitId]) || {
        level: 1,
        star: 1,
      };
      return Math.max(1, Math.min(3, Number(metaState.star) || 1));
    }

    getUnitStats(unit) {
      const tileType = this.tileMap[`${unit.row},${unit.col}`];
      const metaState = (this.profile && this.profile.units && this.profile.units[unit.unitId]) || {
        level: 1,
        star: 1,
      };
      return global.GameData.computeUnitStats(unit.unitId, metaState, unit.tier, {
        atkMult: this.buffs.atkMult,
        hpMult: this.buffs.hpMult,
        speedMult: this.buffs.speedMult,
        upgradeDiscount: this.buffs.upgradeDiscount,
        tileAtkBonus: tileType === "atk_boost" ? 0.25 : 0,
      });
    }

    handleCellClick(row, col) {
      const existing = this.getUnitAt(row, col);

      if (this.shovelMode) {
        if (existing) {
          this.retreatUnit(existing);
          this.shovelMode = false;
          this._syncDeckUI();
          this.render();
        }
        return;
      }

      if (existing) {
        this.selectedCardId = null;
        this._hideDeckTooltip();
        this._syncDeckUI();
        this.openPopover(existing);
        this.render();
        return;
      }

      this.closePopover();
      if (!this.selectedCardId) {
        this._hideDeckTooltip();
        return;
      }

      const tileType = this.tileMap[`${row},${col}`];
      if (tileType === "blocked") {
        this._toast("该格子为封印禁放格，无法部署式神", true);
        return;
      }

      const unitId = this.selectedCardId;
      if ((this.cardCooldowns[unitId] || 0) > 0) {
        this.selectedCardId = null;
        this._toast("式神召唤冷却中", true);
        this._syncDeckUI();
        return;
      }

      const metaState = (this.profile.units && this.profile.units[unitId]) || { level: 1, star: 1 };
      const stats = global.GameData.computeUnitStats(unitId, metaState, 1, {
        atkMult: this.buffs.atkMult,
        hpMult: this.buffs.hpMult,
        speedMult: this.buffs.speedMult,
        upgradeDiscount: this.buffs.upgradeDiscount,
        tileAtkBonus: tileType === "atk_boost" ? 0.25 : 0,
      });

      if (this.energy < stats.cost) {
        this.selectedCardId = null;
        this._toast(`灵力不足，部署需要 ${stats.cost} 灵力`, true);
        this._syncDeckUI();
        return;
      }

      this.energy -= stats.cost;
      this.cardCooldowns[unitId] = stats.cooldown;

      const unit = {
        uid: `u_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        unitId,
        row,
        col,
        tier: 1,
        hp: stats.maxHp,
        maxHp: stats.maxHp,
        investedEnergy: stats.cost,
        // 小夜首次产灵 1.5s 快速触发，给予玩家清晰的开局正反馈
        atkTimer: unitId === "sayo" ? 1.5 : 0.2,
        atkAnim: 0,
        hitFlash: 0,
        bobSeed: Math.random() * Math.PI * 2,
      };
      this.units.push(unit);
      if (global.BgmManager) global.BgmManager.playSfx("deploy");
      if (global.SfxEngine && typeof global.SfxEngine.playVoice === "function") {
        global.SfxEngine.playVoice(unitId, "deploy");
      }
      this._spawnBurst(
        GRID_X + (col + 0.5) * CELL_W,
        GRID_Y + (row + 0.5) * CELL_H,
        global.GameData.getUnit(unitId).color,
        14
      );
      this.selectedCardId = null;
      this._hideDeckTooltip();
      this._syncDeckUI();
      this._syncHud();
      this.render();
    }

    openPopover(unit) {
      if (!unit || unit.hp <= 0) return;
      this.selectedUnit = unit;
      const cfg = global.GameData.getUnit(unit.unitId);
      const st = this.getUnitStats(unit);
      const pop = document.getElementById("unitPopover");

      document.getElementById("popUnitName").textContent = `${cfg.name} · ${cfg.title}`;
      document.getElementById("popUnitTier").textContent = `${unit.tier} 阶`;

      const statLines = [`生命：${Math.ceil(unit.hp)} / ${st.maxHp}`];
      if (cfg.role === "producer") {
        statLines.push(`聚灵产出：+${st.energyProduce} / ${st.interval.toFixed(1)}秒`);
      } else {
        statLines.push(`攻击：${st.atk}　攻速：${(1 / st.interval).toFixed(2)}/秒`);
        if (st.armor > 0) statLines.push(`护甲减伤：${st.armor}`);
        if (st.slowFactor > 0) statLines.push(`寒霜减速：${Math.round(st.slowFactor * 100)}%`);
        if (st.armorBreak > 0) statLines.push(`爆炎破甲：-${st.armorBreak} 护甲`);
      }
      document.getElementById("popUnitStats").innerHTML = statLines.join("<br/>");
      const metaStar = this.getUnitMetaStar(unit.unitId);
      const nextTier = unit.tier + 1;
      const isStarLocked = unit.tier < 3 && nextTier > metaStar;

      const popNextEl = document.getElementById("popUnitNext");
      if (unit.tier >= 3) {
        popNextEl.textContent = "✨ 已达到战场最高 3 阶形态";
        popNextEl.classList.remove("is-star-locked");
      } else if (isStarLocked) {
        popNextEl.innerHTML =
          `<div>下一阶效果：${st.nextTierDesc}</div>` +
          `<div class="popover-star-lock-hint">※ 请先在「式神养成」中突破至 ${nextTier}★ 解锁</div>`;
        popNextEl.classList.add("is-star-locked");
      } else {
        popNextEl.textContent = `下一阶效果：${st.nextTierDesc}`;
        popNextEl.classList.remove("is-star-locked");
      }

      const upBtn = document.getElementById("btnUnitTierUp");
      upBtn.classList.remove("tier-locked-gray", "tier-no-energy");
      if (unit.tier >= 3) {
        upBtn.textContent = "已满阶";
        upBtn.disabled = true;
        upBtn.title = "已达到最高 3 阶形态";
      } else if (isStarLocked) {
        upBtn.textContent = `🔒 升至 ${nextTier} 阶 (需养成 ${nextTier}★)`;
        upBtn.disabled = true;
        upBtn.classList.add("tier-locked-gray");
        upBtn.title = `当前养成星级为 ${metaStar}★，请先在「式神养成」中突破至 ${nextTier}★`;
      } else {
        const noEnergy = this.energy < st.upgradeCost;
        upBtn.textContent = `⬆ 升至 ${nextTier} 阶 (${st.upgradeCost}✨)`;
        upBtn.disabled = noEnergy;
        if (noEnergy) upBtn.classList.add("tier-no-energy");
        upBtn.title = noEnergy
          ? `灵力不足，升至 ${nextTier} 阶需要 ${st.upgradeCost}✨`
          : `消耗 ${st.upgradeCost}✨ 升至 ${nextTier} 阶`;
      }

      const refund = Math.floor(unit.investedEnergy * 0.5);
      document.getElementById("btnUnitRetreat").textContent = `撤退 (+${refund}✨)`;

      // 定位并防止溢出画布边界
      const wrap = document.getElementById("battleStageWrap");
      const rect = this.canvas.getBoundingClientRect();
      const scaleX = rect.width / CANVAS_W;
      const scaleY = rect.height / CANVAS_H;
      const popWidth = 282;
      let left = (GRID_X + (unit.col + 0.8) * CELL_W) * scaleX;
      let top = (GRID_Y + unit.row * CELL_H) * scaleY;
      if (left + popWidth > wrap.clientWidth) {
        left = (GRID_X + (unit.col - 0.1) * CELL_W) * scaleX - popWidth;
      }
      left = Math.max(8, left);
      top = Math.max(8, Math.min(wrap.clientHeight - 206, top));

      pop.style.left = `${left}px`;
      pop.style.top = `${top}px`;
      pop.classList.remove("hidden");
    }

    closePopover() {
      this.selectedUnit = null;
      const pop = document.getElementById("unitPopover");
      if (pop) pop.classList.add("hidden");
    }

    upgradeSelectedUnit() {
      const unit = this.selectedUnit;
      // 严防并发边界缺陷：若单位在点击升阶的同一帧阵亡，直接终止并禁止扣费！
      if (!unit || unit.hp <= 0 || !this.units.includes(unit)) {
        this.closePopover();
        this._toast("该式神已阵亡，无法升阶", true);
        return;
      }
      if (unit.tier >= 3) return;

      // 局内升阶上限受限于局外「式神养成」星级（目标阶数 <= 局外养成星级）
      const metaStar = this.getUnitMetaStar(unit.unitId);
      const nextTier = unit.tier + 1;
      if (nextTier > metaStar) {
        this._toast(`需先在「式神养成」中突破至 ${nextTier}★ 才可升至 ${nextTier} 阶`, true);
        this.openPopover(unit);
        return;
      }

      const oldStats = this.getUnitStats(unit);
      const cost = oldStats.upgradeCost;
      if (this.energy < cost) {
        this._toast(`灵力不足，升阶需要 ${cost} 灵力`, true);
        return;
      }

      this.energy -= cost;
      unit.investedEnergy += cost;
      unit.tier += 1;

      const newStats = this.getUnitStats(unit);
      const hpGain = Math.max(0, newStats.maxHp - unit.maxHp);
      unit.maxHp = newStats.maxHp;
      unit.hp = Math.min(unit.maxHp, unit.hp + hpGain + Math.round(unit.maxHp * 0.25));

      const cx = GRID_X + (unit.col + 0.5) * CELL_W;
      const cy = GRID_Y + (unit.row + 0.5) * CELL_H;
      if (global.BgmManager) global.BgmManager.playSfx("tierup");
      this._spawnBurst(cx, cy, "#fde047", 22);
      this._addFloatText(cx, cy - 26, `⬆ ${unit.tier}阶觉醒!`, "#fde047", 16);

      this.openPopover(unit);
      this._syncDeckUI();
      this._syncHud();
      this.render();
    }

    retreatSelectedUnit() {
      const unit = this.selectedUnit;
      if (!unit || unit.hp <= 0 || !this.units.includes(unit)) {
        this.closePopover();
        return;
      }
      this.retreatUnit(unit);
    }

    retreatUnit(unit) {
      const idx = this.units.indexOf(unit);
      if (idx === -1) return;
      const refund = Math.floor(unit.investedEnergy * 0.5);
      this.energy += refund;
      const cx = GRID_X + (unit.col + 0.5) * CELL_W;
      const cy = GRID_Y + (unit.row + 0.5) * CELL_H;
      this._addFloatText(cx, cy - 16, `返还 +${refund}✨`, "#38bdf8", 14);
      this.units.splice(idx, 1);
      this.closePopover();
      this._syncDeckUI();
      this._syncHud();
      this.render();
    }

    applyRoguelikeBuff(buff) {
      if (!this.waitingBuffChoice || this.finished) return;
      if (buff.type === "instantEnergy") {
        this.energy += buff.value;
      } else if (buff.type === "hpMult") {
        this.buffs.hpMult = Math.min(buff.maxCap || 2.0, this.buffs.hpMult + buff.value);
        this.units.forEach((u) => {
          const st = this.getUnitStats(u);
          const diff = Math.max(0, st.maxHp - u.maxHp);
          u.maxHp = st.maxHp;
          u.hp = Math.min(u.maxHp, u.hp + diff + Math.round(u.maxHp * 0.25));
        });
      } else {
        const cap = buff.maxCap || 99;
        this.buffs[buff.type] = Math.min(cap, Number(((this.buffs[buff.type] || 0) + buff.value).toFixed(4)));
      }
      this.buffs.pickedIcons.push(buff.icon);
      this.waitingBuffChoice = false;
      if (global.BgmManager && typeof global.BgmManager.triggerBattleClimax === "function") {
        global.BgmManager.triggerBattleClimax();
      }
      this._beginWave(this.currentWaveIdx + 1);
      this._syncDeckUI();
      this._syncHud();
    }

    _spawnEnemy(enemyId, row, col = COLS + 0.25) {
      const cfg = global.GameData.getEnemy(enemyId);
      const isBoss =
        enemyId === "boss_shuten" || (cfg && Array.isArray(cfg.traits) && cfg.traits.includes("boss"));
      // 主线模式「鬼王·夜叉」已独立强化基础数值，保持 1.0x 不叠乘普通怪关卡倍率；无尽模式仍按波次缩放
      const hpMult = this.mode === "story" && isBoss ? 1.0 : this.currentWaveHpMult;
      const atkMult = this.mode === "story" && isBoss ? 1.0 : this.currentWaveAtkMult;
      const hp = Math.round(cfg.hp * hpMult);
      const atk = Math.round(cfg.atk * atkMult);
      const enemy = {
        eid: `e_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        enemyId,
        row: Math.max(0, Math.min(ROWS - 1, row)),
        col,
        hp,
        maxHp: hp,
        shield: 0,
        armor: cfg.armor || 0,
        speed: cfg.speed,
        atk,
        atkInterval: cfg.atkInterval,
        range: cfg.range || 0.35,
        atkTimer: 0.3,
        slowTimer: 0,
        slowFactor: 0,
        atkSlow: 0,
        armorBreakTimer: 0,
        armorBreakVal: 0,
        firstStrikeUsed: false,
        bossPhase2Triggered: false,
        bossIntroTriggered: false,
        hitFlash: 0,
        atkAnim: 0,
        bobSeed: Math.random() * Math.PI * 2,
      };
      this.enemies.push(enemy);
      // 若鬼王直接刷在棋盘内，立刻触发一次专属登场警告
      if (isBoss && enemy.col <= COLS - 0.05) {
        enemy.bossIntroTriggered = true;
        this._triggerBossAppearWarn();
      }
      return enemy;
    }

    update(dt) {
      this.simTime += dt;
      this.waveTimer += dt;
      if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - dt * 20);

      // 自然灵力回复
      this.energy += this.passiveEnergyRate * dt;

      // 冷却递减
      let cdChanged = false;
      Object.keys(this.cardCooldowns).forEach((id) => {
        if (this.cardCooldowns[id] > 0) {
          this.cardCooldowns[id] = Math.max(0, this.cardCooldowns[id] - dt);
          cdChanged = true;
        }
      });

      // 波次刷怪
      let allSpawned = true;
      for (const sp of this.waveSpawns) {
        if (!sp.spawned) {
          if (this.waveTimer >= sp.time) {
            sp.spawned = true;
            this._spawnEnemy(sp.enemyId, sp.row);
          } else {
            allSpawned = false;
          }
        }
      }

      // 更新己方单位
      for (const u of this.units) {
        if (u.hp <= 0) continue;
        if (u.hitFlash > 0) u.hitFlash = Math.max(0, u.hitFlash - dt * 5);
        if (u.atkAnim > 0) u.atkAnim = Math.max(0, u.atkAnim - dt * 4);

        const cfg = global.GameData.getUnit(u.unitId);
        const st = this.getUnitStats(u);

        // 3★ 绯盾低血量持续自愈
        if (st.lowHpRegen > 0 && u.hp < u.maxHp * 0.4) {
          u.hp = Math.min(u.maxHp, u.hp + st.lowHpRegen * dt);
        }

        u.atkTimer -= dt;
        if (cfg.role === "producer") {
          const prodProfile = UNIT_ATK_PROFILES[u.unitId];
          if (u._atkWindupT > 0) {
            // 小夜祈祷前摇（0.3s）：轻摇神乐铃 + 脚下暖金灵纹扩张，峰值瞬间严格同步产费到账
            u._atkWindupT -= dt;
            this._emitUnitWindupParticles(u, cfg, dt);
            if (u._atkWindupT <= 0) {
              u._atkWindupT = 0;
              this._executeSayoProduceRelease(u, cfg, st);
            }
          } else if (u.atkTimer <= 0) {
            if (prodProfile) {
              // 保持总产费周期 st.interval 100% 不变（windup 计入本轮间隔）
              const windupDur = Math.min(prodProfile.windup, Math.max(0.1, st.interval * 0.25));
              u.atkTimer = st.interval;
              u._atkWindupDur = windupDur;
              u._atkWindupT = windupDur;
              const f = this._actorFx(u);
              f.atkKind = u.unitId;
              f.atkPhase = "windup";
              f.atkDur = windupDur;
              f.atkT = windupDur;
              f.chargeEmitCd = 0;
            } else {
              u.atkTimer = st.interval;
              u.atkAnim = 1;
              this.energy += st.energyProduce;
              this._playSfx("suzushime");
              const cx = GRID_X + (u.col + 0.5) * CELL_W;
              const cy = GRID_Y + (u.row + 0.4) * CELL_H;
              const headY = GRID_Y + (u.row + 0.8) * CELL_H - ACTOR_DRAW_SIZE - 2;
              this._addFloatText(cx, headY, `+${st.energyProduce} 灵力`, "#fde047", 15);
              this._spawnBurst(cx, cy, "#f59e0b", 8);
              this._triggerUnitActionFx(u, cfg, null);
              if (st.healSelf > 0 && u.hp < u.maxHp) {
                u.hp = Math.min(u.maxHp, u.hp + st.healSelf);
              }
            }
          }
        } else {
          const atkProfile = UNIT_ATK_PROFILES[u.unitId];
          if (u._atkWindupT > 0) {
            // 正在执行攻击前摇蓄力：推进蓄力粒子并在归零瞬间严格同步触发释放判定
            u._atkWindupT -= dt;
            this._emitUnitWindupParticles(u, cfg, dt);
            if (u._atkWindupT <= 0) {
              u._atkWindupT = 0;
              const locked = u._atkTarget;
              const lockedValid =
                locked &&
                locked.hp > 0 &&
                locked.row === u.row &&
                locked.col - u.col >= -0.35 &&
                locked.col - u.col <= cfg.range;
              const liveTarget = lockedValid ? locked : this._findUnitTarget(u, cfg.range);
              u._atkTarget = null;
              if (liveTarget) {
                this._executeUnitAttackRelease(u, cfg, st, liveTarget);
              } else {
                // 前摇期间目标已全部被清除：自然收招回到待机，并立即允许下次寻敌
                const f = this._actorFx(u);
                f.atkT = 0;
                f.atkPhase = "idle";
                u.atkTimer = 0;
              }
            }
          } else if (u.atkTimer <= 0) {
            // 寻敌：同行前方（右侧）最近敌人
            const target = this._findUnitTarget(u, cfg.range);
            if (target) {
              if (atkProfile) {
                // 总攻速间隔 st.interval 保持不变（windup 计入本轮间隔，保证 DPS 与数值 100% 不变）
                const windupDur = Math.min(atkProfile.windup, Math.max(0.08, st.interval * 0.42));
                u.atkTimer = st.interval;
                u._atkWindupDur = windupDur;
                u._atkWindupT = windupDur;
                u._atkTarget = target;
                const f = this._actorFx(u);
                f.atkKind = u.unitId;
                f.atkPhase = "windup";
                f.atkDur = windupDur;
                f.atkT = windupDur;
                f.chargeEmitCd = 0;
                if (u.unitId === "ran") {
                  this._playSfx("atk_ran_draw");
                }
              } else {
                u.atkTimer = st.interval;
                u.atkAnim = 1;
                this._triggerUnitActionFx(u, cfg, target);
                if (cfg.role === "tank") {
                  this._damageEnemy(target, st.atk, st);
                } else {
                  this._fireUnitProjectile(u, st, cfg.projectile || "arrow");
                  if (st.doubleShotChance > 0 && Math.random() < st.doubleShotChance) {
                    this._fireUnitProjectile(u, st, cfg.projectile || "arrow", -12);
                  }
                }
              }
            }
          }
        }
      }

      // 更新敌方妖怪
      for (const e of this.enemies) {
        if (e.hp <= 0) continue;
        const cfg = global.GameData.getEnemy(e.enemyId);
        if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt * 5);
        if (e.atkAnim > 0) e.atkAnim = Math.max(0, e.atkAnim - dt * 4);
        if (e.slowTimer > 0) {
          e.slowTimer -= dt;
          if (e.slowTimer <= 0) {
            e.slowFactor = 0;
            e.atkSlow = 0;
          }
        }
        if (e.armorBreakTimer > 0) {
          e.armorBreakTimer -= dt;
          if (e.armorBreakTimer <= 0) e.armorBreakVal = 0;
        }

        // 查找同行前方（左侧）可攻击的己方单位
        const blocker = this._findEnemyTarget(e);
        e._fxMoving = !blocker; // 仅供渲染层区分「行进摇摆」与「驻足呼吸」
        if (blocker) {
          e.atkTimer -= dt * (1 - e.atkSlow);
          if (e.atkTimer <= 0) {
            e.atkTimer = e.atkInterval;
            e.atkAnim = 1;
            if (cfg.projectile === "yokai_fire") {
              this._triggerEnemyActionFx(e, cfg, blocker, false);
              this.projectiles.push({
                side: "enemy",
                type: "yokai_fire",
                row: e.row,
                x: GRID_X + (e.col + 0.25) * CELL_W,
                y: GRID_Y + (e.row + 0.48) * CELL_H,
                vx: -340,
                atk: e.atk,
              });
            } else {
              let dmg = e.atk;
              let isCharge = false;
              if (cfg.chargeMult && !e.firstStrikeUsed) {
                e.firstStrikeUsed = true;
                isCharge = true;
                dmg = Math.round(dmg * cfg.chargeMult);
                const ex = GRID_X + (e.col + 0.5) * CELL_W;
                const ey = GRID_Y + (e.row + 0.3) * CELL_H;
                this._addFloatText(ex, ey, "⚡冲锋重击!", "#34d399", 13);
              }
              this._triggerEnemyActionFx(e, cfg, blocker, isCharge);
              this._damageUnit(blocker, dmg, e);
            }
          }
        } else {
          // 正常向左推进
          const slowResist = cfg.slowResist || 0;
          const effSlow = e.slowFactor * (1 - slowResist);
          e.col -= e.speed * (1 - effSlow) * dt;

          // 鬼王·夜叉刚踏入棋盘右缘时触发一次专属登场警告横幅 + 太鼓震鸣
          if (
            !e.bossIntroTriggered &&
            (e.enemyId === "boss_shuten" || (cfg && Array.isArray(cfg.traits) && cfg.traits.includes("boss"))) &&
            e.col <= COLS - 0.05
          ) {
            e.bossIntroTriggered = true;
            this._triggerBossAppearWarn();
          }

          // 突破左侧鸟居防线
          if (e.col < -0.15) {
            e.hp = 0;
            this.lives = Math.max(0, this.lives - 1);
            this._triggerBarrierHitFx(e.row);
            this._addFloatText(GRID_X + 20, GRID_Y + (e.row + 0.5) * CELL_H, "结界受损 -1!", "#f87171", 17);
            if (this.lives <= 0) {
              this._finishBattle(false);
              return;
            }
          }
        }
      }

      // 更新弹道
      for (const p of this.projectiles) {
        if (p.dead) continue;
        p.x += p.vx * dt;
        if (p.x > CANVAS_W + 40 || p.x < -40 || (p.maxX != null && p.x > p.maxX)) {
          p.dead = true;
          continue;
        }
        if (p.side === "unit") {
          for (const e of this.enemies) {
            if (e.hp <= 0 || e.row !== p.row) continue;
            const ex = GRID_X + (e.col + 0.5) * CELL_W;
            if (Math.abs(p.x - ex) < 34) {
              p.dead = true;
              this._onUnitProjectileHit(p, e);
              break;
            }
          }
        } else {
          for (const u of this.units) {
            if (u.hp <= 0 || u.row !== p.row) continue;
            const ux = GRID_X + (u.col + 0.5) * CELL_W;
            if (Math.abs(p.x - ux) < 30) {
              p.dead = true;
              this._damageUnit(u, p.atk, null);
              this._spawnBurst(ux, p.y, "#c084fc", 6);
              this._spawnBurst(ux, p.y, "#2dd4bf", 5);
              this._spawnHitSpark(ux + 8, p.y, "yokai_fire", false);
              break;
            }
          }
        }
      }

      // 清理阵亡实体
      const deadSelected = this.selectedUnit && this.selectedUnit.hp <= 0;
      this.units = this.units.filter((u) => u.hp > 0);
      if (deadSelected) this.closePopover();
      this.enemies = this.enemies.filter((e) => e.hp > 0);
      this.projectiles = this.projectiles.filter((p) => !p.dead);

      // 更新粒子、飘字与樱花（以及式神/妖怪的动作计时器）
      this._updateActorAnim(dt);
      this._updateVisualFx(dt);

      // 波次结算检查（必须等所有在场敌人，含分裂怪与鬼王召唤怪全部清完！）
      if (allSpawned && this.enemies.length === 0 && !this.finished && !this.waitingBuffChoice) {
        const clearedWaveNo = this.currentWaveIdx + 1;
        this.wavesCleared = Math.max(this.wavesCleared, clearedWaveNo);
        if (this.mode === "story") {
          const totalWaves = this.levelCfg.waves.length;
          if (clearedWaveNo >= totalWaves) {
            this._finishBattle(true);
            return;
          }
          if (this._shouldTriggerPurifyReward(clearedWaveNo)) {
            this.triggeredRewardWaves.add(clearedWaveNo);
            this._triggerBuffChoice(clearedWaveNo);
            return;
          }
          this._beginWave(this.currentWaveIdx + 1);
          this._syncDeckUI();
          return;
        } else {
          if (!this.triggeredRewardWaves.has(clearedWaveNo)) {
            this.triggeredRewardWaves.add(clearedWaveNo);
            this._triggerBuffChoice(clearedWaveNo);
            return;
          }
          this._beginWave(this.currentWaveIdx + 1);
          this._syncDeckUI();
          return;
        }
      }

      // 刷新 HUD、非破坏式刷新底栏卡牌状态与弹窗按钮可用态
      this._syncHud();
      if (cdChanged || Math.floor(this.simTime * 10) % 2 === 0) {
        this._syncDeckUI();
        if (this.selectedUnit) this.openPopover(this.selectedUnit);
      }
    }

    _updateVisualFx(dt) {
      this.fxTime += dt;
      if (this.barrierShakeT > 0) this.barrierShakeT = Math.max(0, this.barrierShakeT - dt);
      if (this.barrierPulseT > 0) this.barrierPulseT = Math.max(0, this.barrierPulseT - dt);
      for (const pt of this.particles) {
        if (pt.shape === "snow") {
          pt.x += (pt.vx + Math.sin(this.fxTime * 4.2 + (pt.phase || 0)) * (pt.sway || 12)) * dt;
          pt.y += pt.vy * dt;
          pt.rot = (pt.rot || 0) + dt * 1.4;
        } else if (pt.shape === "smoke") {
          const drag = Math.pow(0.18, dt);
          pt.vx *= drag;
          pt.vy = pt.vy * Math.pow(0.45, dt) - 18 * dt;
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          pt.r = (pt.r || 4) + (pt.grow || 11) * dt;
        } else if (pt.shape === "spark_line") {
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          pt.vy += (pt.gravity || 260) * dt;
          pt.vx *= Math.pow(0.28, dt);
        } else if (pt.shape === "talisman") {
          // 小夜金色符纸残影：轻盈左右飘摇缓缓上升
          pt.x += (pt.vx + Math.sin(this.fxTime * 6.2 + (pt.phase || 0)) * (pt.sway || 16)) * dt;
          pt.y += pt.vy * dt;
          pt.rot = Math.sin(this.fxTime * 5.2 + (pt.phase || 0)) * 0.28;
        } else if (pt.shape === "spirit_orb") {
          // 小夜金色灵力光点：沿二阶贝塞尔弧线飞向画布顶边灵力资源栏
          pt.age = (pt.age || 0) + dt;
          const dur = Math.max(0.05, pt.maxLife || 0.7);
          const uT = Math.min(1, pt.age / dur);
          const ease = uT < 0.35 ? easeOutCubic(uT / 0.35) * 0.35 : 0.35 + ((uT - 0.35) / 0.65) * 0.65;
          const omt = 1 - ease;
          pt.prevX = pt.x;
          pt.prevY = pt.y;
          pt.x = omt * omt * pt.x0 + 2 * omt * ease * pt.cpx + ease * ease * pt.tx;
          pt.y = omt * omt * pt.y0 + 2 * omt * ease * pt.cpy + ease * ease * pt.ty;
        } else {
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
        }
        pt.life -= dt;
      }
      this.particles = this.particles.filter((pt) => pt.life > 0);

      for (const ft of this.floatTexts) {
        ft.y -= 34 * dt;
        ft.life -= dt;
      }
      this.floatTexts = this.floatTexts.filter((ft) => ft.life > 0);

      // 命中光斑 / 枪口光晕 / 灵环扩散
      if (this.fx.length) {
        for (const f of this.fx) f.life -= dt;
        this.fx = this.fx.filter((f) => f.life > 0);
      }
      // 伤害飘字
      if (this.dmgTexts.length) {
        for (const d of this.dmgTexts) d.age += dt;
        this.dmgTexts = this.dmgTexts.filter((d) => d.age < d.dur);
      }

      for (const pl of this.petals) {
        pl.x += pl.vx * dt;
        pl.y += pl.vy * dt;
        pl.rot += dt * 1.6;
        if (pl.x < -10 || pl.y > CANVAS_H + 10) {
          pl.x = Math.random() * CANVAS_W + 120;
          pl.y = -10;
        }
      }
    }

    _findUnitTarget(u, range) {
      let best = null;
      let minDist = Infinity;
      for (const e of this.enemies) {
        if (e.hp <= 0 || e.row !== u.row) continue;
        const dist = e.col - u.col;
        if (dist >= -0.35 && dist <= range && dist < minDist) {
          minDist = dist;
          best = e;
        }
      }
      return best;
    }

    _findEnemyTarget(e) {
      let best = null;
      let maxCol = -Infinity;
      for (const u of this.units) {
        if (u.hp <= 0 || u.row !== e.row) continue;
        const dist = e.col - u.col;
        if (dist >= -0.15 && dist <= e.range + 0.35) {
          // 总是攻击同路最靠右（最前排）的己方单位
          if (u.col > maxCol) {
            maxCol = u.col;
            best = u;
          }
        }
      }
      return best;
    }

    _fireUnitProjectile(u, st, type, yOffset = 0, originX = null, originY = null) {
      const cfg = global.GameData.getUnit(u.unitId);
      const rangeCols = cfg && cfg.range > 0 ? cfg.range : COLS;
      const sx = originX != null ? originX : GRID_X + (u.col + 0.72) * CELL_W;
      const sy = originY != null ? originY + yOffset : GRID_Y + (u.row + 0.46) * CELL_H + yOffset;
      this.projectiles.push({
        side: "unit",
        type,
        row: u.row,
        x: sx,
        y: sy,
        vx: type === "fireball" ? 390 : 520,
        maxX: GRID_X + (u.col + rangeCols + 0.65) * CELL_W,
        stats: st,
      });
    }

    _onUnitProjectileHit(p, primaryEnemy) {
      const st = p.stats;
      let rawAtk = st.atk;
      let isCrit = false;
      if (st.critChance > 0 && Math.random() < st.critChance) {
        rawAtk = Math.round(rawAtk * st.critMult);
        isCrit = true;
      }
      // 命中瞬间星火光斑（纯视觉）
      this._spawnHitSpark(p.x + (p.vx >= 0 ? 6 : -6), p.y, p.type, isCrit);

      if (p.type === "fireball" && st.splashRadius > 0) {
        const cx = GRID_X + (primaryEnemy.col + 0.5) * CELL_W;
        const cy = GRID_Y + (primaryEnemy.row + 0.5) * CELL_H;
        this._spawnBurst(cx, cy, "#f97316", 18);
        const targets = [...this.enemies];
        for (const e of targets) {
          if (e.hp <= 0) continue;
          const dr = e.row - primaryEnemy.row;
          const dc = e.col - primaryEnemy.col;
          if (Math.hypot(dr, dc) <= st.splashRadius) {
            if (st.armorBreak > 0) {
              e.armorBreakVal = Math.max(e.armorBreakVal, st.armorBreak);
              e.armorBreakTimer = st.armorBreakDuration;
            }
            const mult = e === primaryEnemy ? 1.0 : 0.78;
            this._damageEnemy(e, Math.round(rawAtk * mult), st, isCrit);
          }
        }
      } else if (p.type === "frost") {
        const cx = GRID_X + (primaryEnemy.col + 0.5) * CELL_W;
        const cy = GRID_Y + (primaryEnemy.row + 0.5) * CELL_H;
        this._spawnBurst(cx, cy, "#38bdf8", 10);
        this._applyFrost(primaryEnemy, st);
        this._damageEnemy(primaryEnemy, rawAtk, st, isCrit);
        if (st.splashRadius > 0) {
          for (const e of [...this.enemies]) {
            if (e.hp <= 0 || e === primaryEnemy) continue;
            if (Math.hypot(e.row - primaryEnemy.row, e.col - primaryEnemy.col) <= st.splashRadius) {
              this._applyFrost(e, st);
              this._damageEnemy(e, Math.round(rawAtk * 0.5), st, false);
            }
          }
        }
      } else {
        this._spawnBurst(p.x, p.y, "#5eead4", 6);
        if (p.type === "arrow") {
          this._playSfx("hit_ran");
        }
        this._damageEnemy(primaryEnemy, rawAtk, st, isCrit);
      }
    }

    _applyFrost(e, st) {
      e.slowFactor = Math.max(e.slowFactor, st.slowFactor || 0.45);
      e.slowTimer = Math.max(e.slowTimer, st.slowDuration || 2.8);
      if (st.atkSlow > 0) e.atkSlow = Math.max(e.atkSlow, st.atkSlow);
    }

    _damageEnemy(e, rawAtk, unitStats, isCrit = false) {
      if (e.hp <= 0) return;
      let dmg = global.GameData.computeDamage(rawAtk, e.armor, e.armorBreakVal);
      if (unitStats && unitStats.burnPct > 0) {
        dmg += Math.min(60, Math.round(e.maxHp * unitStats.burnPct));
      }

      if (e.shield > 0) {
        const absorb = Math.min(e.shield, dmg);
        e.shield -= absorb;
        dmg -= absorb;
      }
      e.hp -= dmg;
      e.hitFlash = 1;
      this._onEnemyHitFx(e);
      if (e.enemyId === "lantern_imp") {
        // 提灯小妖受击：非致命时播放极短空心轻叩声（致命击杀由死亡音效同步触发，避免叠音）
        if (e.hp > 0 && global.SfxEngine && typeof global.SfxEngine.playLanternHit === "function") {
          global.SfxEngine.playLanternHit();
        }
      } else if (global.BgmManager) {
        global.BgmManager.playSfx("hit");
      }

      const ex = GRID_X + (e.col + 0.5) * CELL_W;
      const ey = GRID_Y + (e.row + 0.3) * CELL_H;
      // 头顶伤害飘字（暴击 / 破甲 / 高伤 略大并偏金红）
      this._addDamageText(e, dmg, {
        crit: isCrit,
        armorBreak: e.armor > 0 && e.armorBreakVal > 0,
        heavy: dmg >= Math.max(90, e.maxHp * 0.2),
      });

      // 鬼王 Boss 半血狂暴阶段（严格单次触发！）
      const cfg = global.GameData.getEnemy(e.enemyId);
      const isBoss = this._isBossEnemy(e, cfg);
      let bossJustEnraged = false;
      if (
        cfg.phase2HpRatio &&
        !e.bossPhase2Triggered &&
        e.hp > 0 &&
        e.hp <= e.maxHp * cfg.phase2HpRatio
      ) {
        e.bossPhase2Triggered = true;
        bossJustEnraged = true;
        const shieldMult = this.mode === "story" && isBoss ? 1.0 : this.currentWaveHpMult;
        e.shield += Math.round((cfg.phase2Shield || 240) * shieldMult);
        this.screenShake = 12;
        this._showBanner("🔥 鬼王半血狂暴！开启妖盾并召唤百鬼！");
        this._playSfx("boss_enrage");
        if (isBoss) {
          const now = performance.now();
          this._bossLastHitVoiceTs = now;
          this._bossLastSkillVoiceTs = now;
          this._playBossVoice("enrage", { priority: 3, force: true });
        }
        this._spawnBurst(ex, ey, "#e11d48", 28);
        this._pushFx({
          type: "enrage_ring",
          x: ex,
          y: GRID_Y + (e.row + 0.5) * CELL_H,
          footY: GRID_Y + (e.row + 0.8) * CELL_H - 4,
          dur: 0.48,
          pal: FX_PAL.crimson,
        });
        const summon = cfg.phase2Summon;
        if (summon) {
          for (let i = 0; i < summon.count; i++) {
            const r = (e.row + i * 2 + 1) % ROWS;
            this._spawnEnemy(summon.enemyId, r, Math.min(COLS - 0.3, e.col + 0.8));
          }
        }
      }

      if (isBoss && e.hp > 0 && !bossJustEnraged && e.hp <= e.maxHp * 0.92) {
        const now = performance.now();
        if (now - (this._bossLastHitVoiceTs || 0) >= 10000) {
          this._bossLastHitVoiceTs = now;
          this._playBossVoice("hit", { priority: 2, skipIfBusy: true });
        }
      }

      if (e.hp <= 0) {
        e.hp = 0;
        if (isBoss) {
          this._playBossVoice("defeat", { priority: 3, force: true });
        }
        this.kills += 1;
        const energyGain = (cfg.rewardEnergy || 15) + (this.buffs.killEnergyBonus || 0);
        this.energy += energyGain;
        this._spawnBurst(ex, ey, cfg.color || "#c084fc", 14);
        if (e.enemyId === "lantern_imp" && global.SfxEngine && typeof global.SfxEngine.playLanternDie === "function") {
          // 提灯小妖血量归零：与妖气消散动画同步触发纸灯笼破裂+灯火噗灭音效
          global.SfxEngine.playLanternDie();
        }
        this._addFloatText(ex, ey - 10, `+${energyGain}✨`, "#fde68a", 13);

        // 影傀儡死亡分裂（限制安全落点，防止底线死亡分裂直接判负）
        if (cfg.splitInto && cfg.splitCount > 0) {
          this._spawnShadowSplitFx(e);
          for (let i = 0; i < cfg.splitCount; i++) {
            const safeCol = Math.max(0.4, Math.min(COLS - 0.2, e.col + (i === 0 ? -0.18 : 0.25)));
            const spawned = this._spawnEnemy(cfg.splitInto, e.row, safeCol);
            if (spawned) {
              const sf = this._actorFx(spawned);
              sf.emergeDur = 0.42;
              sf.emergeT = 0.42;
            }
          }
          this._addFloatText(ex, ey - 24, "暗影分裂 ×2!", "#a5b4fc", 13);
        }
      }
    }

    _damageUnit(u, rawAtk, attackerEnemy) {
      if (u.hp <= 0) return;
      const st = this.getUnitStats(u);
      const dmg = global.GameData.computeDamage(rawAtk, st.armor, 0);
      u.hp -= dmg;
      u.hitFlash = 1;
      this._onUnitHitFx(u, dmg);
      if (st.thorns > 0 && attackerEnemy && attackerEnemy.hp > 0) {
        this._damageEnemy(attackerEnemy, st.thorns, null);
      }
      if (u.hp <= 0) {
        u.hp = 0;
        const ux = GRID_X + (u.col + 0.5) * CELL_W;
        const uy = GRID_Y + (u.row + 0.5) * CELL_H;
        this._spawnBurst(ux, uy, "#ef4444", 14);
      }
    }

    _shouldTriggerPurifyReward(waveNo) {
      if (this.triggeredRewardWaves && this.triggeredRewardWaves.has(waveNo)) return false;
      const rewardWaves = this.levelCfg && this.levelCfg.purifyRewardWaves;
      if (!Array.isArray(rewardWaves)) return true;
      return rewardWaves.includes(waveNo);
    }

    _triggerBuffChoice() {
      this.waitingBuffChoice = true;
      this.closePopover();
      this._syncHud();
      this._syncDeckUI();
      if (global.BgmManager && typeof global.BgmManager.enterBattleBuffChoice === "function") {
        global.BgmManager.enterBattleBuffChoice();
      }
      const pool = [...global.GameData.levelsCfg.roguelikeBuffs];
      // 随机抽取 3 张不重复灵符
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      const choices = pool.slice(0, 3);
      if (this.cb.onBuffChoice) {
        this.cb.onBuffChoice(choices, (picked) => this.applyRoguelikeBuff(picked));
      } else {
        this.applyRoguelikeBuff(choices[0]);
      }
    }

    _rollBattleIngredientDrops(victory) {
      if (global.CuisineData && typeof global.CuisineData.rollBattleDrops === "function") {
        return global.CuisineData.rollBattleDrops(this.mode, this.levelId, this.wavesCleared, victory);
      }
      // 兜底掉落逻辑：保证主线通关胜利与无尽模式结算必掉基础食材
      const isStoryWin = this.mode === "story" && !!victory;
      const isEndlessSettle = this.mode === "endless";
      if (!isStoryWin && !isEndlessSettle) return [];
      const fallbackIds = [
        "chicken",
        "flour",
        "oil",
        "tomato",
        "matcha",
        "rock_sugar",
        "red_bean",
        "salmon",
        "nori",
        "egg",
      ];
      const lv = Math.max(1, Number(this.levelId) || 1);
      const waves = Math.max(0, Number(this.wavesCleared) || 0);
      const highTier = (isStoryWin && lv >= 3) || (isEndlessSettle && waves >= 3);
      const minCount = highTier ? 3 : 2;
      const maxCount = highTier ? 5 : 3;
      const total = minCount + Math.floor(Math.random() * (maxCount - minCount + 1));
      const map = {};
      for (let i = 0; i < total; i++) {
        const id = fallbackIds[Math.floor(Math.random() * fallbackIds.length)];
        map[id] = (map[id] || 0) + 1;
      }
      return Object.entries(map).map(([id, count]) => ({ id, count }));
    }

    _finishBattle(victory) {
      if (this.finished) return;
      this.finished = true;
      this.closePopover();
      this._hideDeckTooltip();
      this._hideBossWarnBanner();
      if (global.BgmManager) {
        global.BgmManager.setBattlePaused(true);
        // 有 UI 结算弹窗回调时，交由结算面板弹出瞬间触发 victory/defeat 音效，避免与战后剧情或结界撞裂声重叠
        if (!this.cb.onFinish) global.BgmManager.playSfx(victory ? "victory" : "defeat");
      }
      const droppedIngredients = this._rollBattleIngredientDrops(victory);

      // 首通新式神解锁预判（直接读取关卡配置与当前存档，供结算彩蛋展示使用）
      let isFirstClear = false;
      const firstClearUnlockUnits = [];
      if (this.mode === "story" && victory && this.profile) {
        const cleared = this.profile.clearedLevels || [];
        const ownedUnits = this.profile.unlockedUnits || [];
        isFirstClear = !cleared.includes(this.levelId);
        const curLv = global.GameData && global.GameData.getLevel(this.levelId);
        const nextLv = global.GameData && global.GameData.getLevel(this.levelId + 1);
        if (curLv && curLv.unlockUnit && !ownedUnits.includes(curLv.unlockUnit)) {
          firstClearUnlockUnits.push(curLv.unlockUnit);
        }
        if (
          nextLv &&
          nextLv.unlockUnit &&
          !ownedUnits.includes(nextLv.unlockUnit) &&
          !firstClearUnlockUnits.includes(nextLv.unlockUnit)
        ) {
          firstClearUnlockUnits.push(nextLv.unlockUnit);
        }
      }

      const report = {
        mode: this.mode,
        levelId: this.levelId,
        levelName: this.levelCfg.name,
        victory,
        wavesCleared: this.wavesCleared,
        kills: this.kills,
        durationSec: Math.max(4, Math.round(this.elapsedSec * 10) / 10),
        droppedIngredients,
        isFirstClear,
        firstClearUnlockUnits,
      };
      if (this.cb.onFinish) this.cb.onFinish(report);
    }

    retreatAndSettle() {
      if (this.mode === "endless" && this.wavesCleared > 0 && !this.finished) {
        this._finishBattle(false);
        return true;
      }
      this.stop();
      return false;
    }

    _spawnBurst(x, y, color, count = 10) {
      // 粒子数量上限，防止后期满屏爆裂卡顿
      const room = FX_LIMITS.particles - this.particles.length;
      if (room <= 0) return;
      count = Math.min(count, room);
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 40 + Math.random() * 120;
        this.particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          r: 2 + Math.random() * 3.5,
          color,
          life: 0.32 + Math.random() * 0.28,
        });
      }
    }

    _addFloatText(x, y, text, color = "#fff", size = 13) {
      this.floatTexts.push({ x, y, text, color, size, life: 0.85 });
      if (this.floatTexts.length > FX_LIMITS.floatTexts) {
        this.floatTexts.splice(0, this.floatTexts.length - FX_LIMITS.floatTexts);
      }
    }

    // ================= 战斗打击感（Juice）视觉层：仅动画/特效，不改动任何数值逻辑 =================
    _actorFx(obj) {
      if (!obj._fx) {
        obj._fx = {
          atkT: 0,
          atkDur: 0.18,
          atkKind: "",
          atkPhase: "idle",
          chargeEmitCd: 0,
          hitT: 0,
          flash: 0,
          walk: Math.random() * Math.PI * 2,
          dmgStack: 0,
          dmgStackT: 0,
          emergeT: 0,
          emergeDur: 0,
          emberCd: 0,
          frostCd: 0,
        };
      }
      return obj._fx;
    }

    // 角色动作计时器（只在战斗推进时步进，战术暂停时与敌人一同静止）
    _updateActorAnim(dt) {
      for (const u of this.units) {
        const f = u._fx;
        if (!f) continue;
        if (f.atkT > 0) {
          f.atkT = Math.max(0, f.atkT - dt);
          if (f.atkT <= 0 && f.atkPhase !== "windup") {
            f.atkPhase = "idle";
          }
        }
        if (f.hitT > 0) f.hitT = Math.max(0, f.hitT - dt);
        if (f.flash > 0) f.flash = Math.max(0, f.flash - dt);
        if (f.dmgStackT > 0) {
          f.dmgStackT -= dt;
          if (f.dmgStackT <= 0) f.dmgStack = 0;
        }
      }
      for (const e of this.enemies) {
        const f = this._actorFx(e);
        if (f.atkT > 0) f.atkT = Math.max(0, f.atkT - dt);
        if (f.hitT > 0) f.hitT = Math.max(0, f.hitT - dt);
        if (f.flash > 0) f.flash = Math.max(0, f.flash - dt);
        if (f.emergeT > 0) f.emergeT = Math.max(0, f.emergeT - dt);
        if (f.dmgStackT > 0) {
          f.dmgStackT -= dt;
          if (f.dmgStackT <= 0) f.dmgStack = 0;
        }
        const moving = e._fxMoving !== false;
        const slowK = e.slowTimer > 0 ? 1 - (e.slowFactor || 0) * 0.7 : 1;
        f.walk += dt * (moving ? 7.2 * slowK : 2.1);

        // 鬼王半血狂暴常驻上升红火粒子
        if (e.bossPhase2Triggered || e.enraged) {
          f.emberCd -= dt;
          if (f.emberCd <= 0) {
            f.emberCd = 0.065 + Math.random() * 0.035;
            if (this.particles.length < FX_LIMITS.particles) {
              const bx = GRID_X + (e.col + 0.5) * CELL_W + (Math.random() - 0.5) * 64;
              const by = GRID_Y + (e.row + 0.76) * CELL_H - Math.random() * 28;
              const colors = ["#ef4444", "#f97316", "#fbbf24", "#e11d48"];
              this.particles.push({
                x: bx,
                y: by,
                vx: (Math.random() - 0.5) * 26,
                vy: -(48 + Math.random() * 42),
                r: 2 + Math.random() * 2,
                color: colors[Math.floor(Math.random() * colors.length)],
                life: 0.36 + Math.random() * 0.28,
              });
            }
          }
        }

        // 减速（雪音）：敌人处于减速 debuff 时，缓慢飘落 1~2 颗微小雪花粒子
        if (e.slowTimer > 0) {
          f.frostCd = (f.frostCd || 0) - dt;
          if (f.frostCd <= 0) {
            f.frostCd = 0.44 + Math.random() * 0.22;
            const snowCount = Math.random() < 0.45 ? 2 : 1;
            const cfg =
              global.GameData && typeof global.GameData.getEnemy === "function"
                ? global.GameData.getEnemy(e.enemyId)
                : null;
            const drawH = ACTOR_DRAW_SIZE * (cfg && cfg.scale ? cfg.scale : 1.0);
            for (let si = 0; si < snowCount; si++) {
              if (this.particles.length >= FX_LIMITS.particles) break;
              this.particles.push({
                shape: "snow",
                x: GRID_X + (e.col + 0.5) * CELL_W + (Math.random() - 0.5) * 44,
                y: GRID_Y + (e.row + 0.8) * CELL_H - drawH * (0.45 + Math.random() * 0.48),
                vx: (Math.random() - 0.5) * 6,
                vy: 14 + Math.random() * 10,
                sway: 10 + Math.random() * 8,
                phase: Math.random() * Math.PI * 2,
                rot: Math.random() * Math.PI,
                r: 2.3 + Math.random() * 1.1,
                color: Math.random() < 0.5 ? "#e0f2fe" : "#7dd3fc",
                life: 0.78 + Math.random() * 0.28,
              });
            }
          }
        }
      }
    }

    _playSfx(kind) {
      try {
        if (global.BgmManager && typeof global.BgmManager.playSfx === "function") {
          global.BgmManager.playSfx(kind);
        } else if (global.SfxEngine && typeof global.SfxEngine.play === "function") {
          global.SfxEngine.play(kind);
        }
      } catch {}
    }

    // 4 位战斗式神前摇蓄力期间的武器氛围微粒（雪音法器旋雪 / 炽华枪口蓄热火星 / 岚箭头聚风）
    _emitUnitWindupParticles(u, cfg, dt) {
      const f = this._actorFx(u);
      const profile = UNIT_ATK_PROFILES[u.unitId];
      if (!profile) return;
      f.chargeEmitCd = (f.chargeEmitCd || 0) - dt;
      if (f.chargeEmitCd > 0) return;

      const cx = GRID_X + (u.col + 0.5) * CELL_W;
      const footY = GRID_Y + (u.row + 0.8) * CELL_H;
      const mx = cx + profile.muzzleX;
      const my = footY + profile.muzzleY;

      if (u.unitId === "sayo") {
        // 小夜祈祷前摇：脚下与神乐铃周围缓缓飘起 1 颗柔和暖金灵尘
        f.chargeEmitCd = 0.095;
        if (this.particles.length < FX_LIMITS.particles) {
          const ang = Math.random() * Math.PI * 2;
          const dist = 10 + Math.random() * 16;
          this.particles.push({
            x: cx + Math.cos(ang) * dist,
            y: footY - 8 - Math.random() * 12,
            vx: (Math.random() - 0.5) * 10,
            vy: -(24 + Math.random() * 18),
            r: 1.5 + Math.random() * 0.9,
            color: Math.random() < 0.5 ? "#fef3c7" : "#fbbf24",
            life: 0.34 + Math.random() * 0.14,
          });
        }
      } else if (u.unitId === "yukine") {
        // 雪音法器周围飘起旋转的微小雪花粒子
        f.chargeEmitCd = 0.068;
        if (this.particles.length < FX_LIMITS.particles) {
          const ang = Math.random() * Math.PI * 2;
          const dist = 8 + Math.random() * 14;
          this.particles.push({
            shape: "snow",
            x: mx + Math.cos(ang) * dist,
            y: my + Math.sin(ang) * dist,
            vx: -Math.cos(ang) * 14,
            vy: -14 - Math.random() * 14,
            sway: 9,
            phase: Math.random() * Math.PI * 2,
            rot: Math.random() * Math.PI,
            r: 2.0 + Math.random() * 1.3,
            color: Math.random() < 0.5 ? "#f0f9ff" : "#7dd3fc",
            life: 0.36 + Math.random() * 0.16,
          });
        }
      } else if (u.unitId === "chika") {
        // 炽华枪口火药蓄热橘红火星
        f.chargeEmitCd = 0.055;
        if (this.particles.length < FX_LIMITS.particles) {
          const ang = (Math.random() - 0.5) * 1.5;
          const spd = 34 + Math.random() * 44;
          this.particles.push({
            shape: "spark_line",
            x: mx - 3 + (Math.random() - 0.5) * 4,
            y: my + (Math.random() - 0.5) * 4,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 22,
            gravity: 210,
            r: 1.5,
            len: 5 + Math.random() * 4,
            color: Math.random() < 0.45 ? "#fef08a" : "#fb923c",
            life: 0.2 + Math.random() * 0.12,
            maxLife: 0.32,
          });
        }
      } else if (u.unitId === "ran") {
        // 岚弓箭箭头处向中心汇聚的微风灵粒
        f.chargeEmitCd = 0.075;
        if (this.particles.length < FX_LIMITS.particles) {
          const ang = Math.random() * Math.PI * 2;
          const dist = 16 + Math.random() * 8;
          this.particles.push({
            x: mx + Math.cos(ang) * dist,
            y: my + Math.sin(ang) * dist,
            vx: -Math.cos(ang) * 68,
            vy: -Math.sin(ang) * 68,
            r: 1.6 + Math.random() * 0.8,
            color: Math.random() < 0.5 ? "#99f6e4" : "#2dd4bf",
            life: 0.22,
          });
        }
      }
    }

    // 小夜产费峰值释放帧：严格同步灵力到账 + 神乐铃清脆音效 + 脚下暖金灵阵闪光 + 金色符纸残影 + 飞向灵力栏的金色光点
    _executeSayoProduceRelease(u, cfg, st) {
      const f = this._actorFx(u);
      const profile = UNIT_ATK_PROFILES.sayo;
      const cx = GRID_X + (u.col + 0.5) * CELL_W;
      const footY = GRID_Y + (u.row + 0.8) * CELL_H;
      const bellX = cx + profile.muzzleX;
      const bellY = footY + profile.muzzleY;
      const taliX = cx + profile.talismanX;
      const taliY = footY + profile.talismanY;

      // 1. 灵力实际到账 & 3阶自愈（与高光释放帧严格同帧同步）
      this.energy += st.energyProduce;
      if (st.healSelf > 0 && u.hp < u.maxHp) {
        u.hp = Math.min(u.maxHp, u.hp + st.healSelf);
      }

      // 2. 柔和清脆神乐铃音效（音量克制，避免高产费频率吵闹）
      this._playSfx("suzushime");

      // 3. 切入后摇轻落回弹阶段
      u.atkAnim = 1;
      f.atkKind = "sayo";
      f.atkPhase = "recover";
      f.atkDur = f.atkT = profile.recover;

      // 4. 头顶暖金色 +XX 灵力数字飘字
      const headY = footY - ACTOR_DRAW_SIZE - 4;
      this._addFloatText(cx, headY, `+${st.energyProduce} 灵力`, "#fde047", 15);

      // 5. 神乐铃高光闪烁 + 脚下暖金灵纹光环脉冲（克制通透，不抢输出技能焦点）
      this._pushFx({
        type: "kagura_burst",
        x: cx,
        y: bellY,
        bellX,
        bellY,
        footY: footY - 4,
        dur: 0.48,
        pal: FX_PAL.gold,
      });

      // 6. 向上轻盈飘起的 3 张金色符纸残影
      for (let i = 0; i < 3; i++) {
        if (this.particles.length >= FX_LIMITS.particles) break;
        const life = 0.68 + i * 0.1;
        this.particles.push({
          shape: "talisman",
          x: (i === 0 ? taliX : cx + (i === 1 ? -14 : 18)) + (Math.random() - 0.5) * 6,
          y: (i === 0 ? taliY : footY - 34 - i * 6) + (Math.random() - 0.5) * 6,
          vx: (i - 1) * 7,
          vy: -(34 + Math.random() * 14),
          sway: 14 + Math.random() * 8,
          phase: Math.random() * Math.PI * 2,
          rot: 0,
          w: 5.5 + (i === 0 ? 1.2 : 0),
          h: 10.5 + (i === 0 ? 1.5 : 0),
          life,
          maxLife: life,
        });
      }

      // 7. 3 颗暖金色灵力光点划出柔和弧线飞向画布顶边灵力资源栏（居中偏左 HUD 灵力徽章方向）
      const targetHudX = 412;
      const targetHudY = 6;
      for (let i = 0; i < 3; i++) {
        if (this.particles.length >= FX_LIMITS.particles) break;
        const ox = bellX + (i - 1) * 10;
        const oy = bellY + (i === 1 ? -4 : 5);
        const arcDir = i === 0 ? -1 : i === 2 ? 1 : (ox > targetHudX ? 1 : -1);
        const midX = (ox + targetHudX) * 0.5 + arcDir * (38 + i * 18);
        const midY = Math.min(oy, targetHudY) - 24 - i * 10;
        const life = 0.62 + i * 0.1;
        this.particles.push({
          shape: "spirit_orb",
          x: ox,
          y: oy,
          prevX: ox,
          prevY: oy,
          x0: ox,
          y0: oy,
          cpx: midX,
          cpy: midY,
          tx: targetHudX + (i - 1) * 8,
          ty: targetHudY,
          r: 2.8 + (i === 1 ? 0.6 : 0),
          age: 0,
          life,
          maxLife: life,
        });
      }
    }

    // 4 位式神释放帧：严格同步执行伤害/弹道生成 + 专属爆发 VFX + 切入 recover 回弹
    _executeUnitAttackRelease(u, cfg, st, target) {
      const f = this._actorFx(u);
      const profile = UNIT_ATK_PROFILES[u.unitId];
      const cx = GRID_X + (u.col + 0.5) * CELL_W;
      const footY = GRID_Y + (u.row + 0.8) * CELL_H;
      const mx = cx + (profile ? profile.muzzleX : 24);
      const my = footY + (profile ? profile.muzzleY : -42);

      u.atkAnim = 1;
      f.atkKind = u.unitId;
      f.atkPhase = "recover";
      f.atkDur = f.atkT = profile ? profile.recover : 0.24;

      if (u.unitId === "hitate" || cfg.role === "tank") {
        // 绯盾：向右突进挥出绯红色弧形武士刀斩击波，与伤害判定及受击闪白严格同帧
        this._playSfx("atk_hitate");
        this._damageEnemy(target, st.atk, st);
        const tx = GRID_X + (target.col + 0.38) * CELL_W;
        const ty = GRID_Y + (target.row + 0.48) * CELL_H;
        const slashX = Math.max(cx + 32, Math.min(cx + 68, (cx + 26 + tx) * 0.52));
        this._pushFx({
          type: "katana_slash",
          x: slashX,
          y: footY - 38,
          dur: 0.24,
          size: 38,
          pal: FX_PAL.katana,
          rays: this._makeRays(6, false),
        });
        // 命中瞬间溅射炽金/绯红金属火花
        for (let i = 0; i < 8; i++) {
          if (this.particles.length >= FX_LIMITS.particles) break;
          const ang = -1.2 + Math.random() * 2.4;
          const spd = 75 + Math.random() * 110;
          this.particles.push({
            shape: "spark_line",
            x: tx - 4 + (Math.random() - 0.5) * 10,
            y: ty + (Math.random() - 0.5) * 18,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 30,
            gravity: 340,
            r: 1.7,
            len: 7 + Math.random() * 6,
            color: i % 3 === 0 ? "#fff1f2" : i % 2 === 0 ? "#fde047" : "#fb7185",
            life: 0.22 + Math.random() * 0.14,
            maxLife: 0.36,
          });
        }
      } else if (u.unitId === "ran") {
        // 岚：松弦弹震 + 箭头青绿疾风破空环 + 同步发射青绿风矢
        this._playSfx("atk_ran");
        this._fireUnitProjectile(u, st, cfg.projectile || "arrow", 0, mx + 2, my);
        if (st.doubleShotChance > 0 && Math.random() < st.doubleShotChance) {
          this._fireUnitProjectile(u, st, cfg.projectile || "arrow", -11, mx - 6, my);
        }
        this._pushFx({
          type: "bow_release",
          x: mx + 2,
          y: my,
          dur: 0.2,
          size: 20,
          pal: FX_PAL.arrow,
        });
        for (let i = 0; i < 5; i++) {
          if (this.particles.length >= FX_LIMITS.particles) break;
          const ang = (Math.random() - 0.5) * 1.1;
          const spd = 65 + Math.random() * 85;
          this.particles.push({
            shape: "spark_line",
            x: mx,
            y: my + (Math.random() - 0.5) * 8,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            gravity: 0,
            r: 1.4,
            len: 6 + Math.random() * 5,
            color: i % 2 === 0 ? "#ecfeff" : "#2dd4bf",
            life: 0.18 + Math.random() * 0.1,
            maxLife: 0.28,
          });
        }
      } else if (u.unitId === "yukine") {
        // 雪音：冰晶法器辉光峰值释放霜星法术 + 冰晶雪花散逸粒子
        this._playSfx("atk_yukine");
        this._fireUnitProjectile(u, st, cfg.projectile || "frost", 0, mx + 4, my);
        this._pushFx({
          type: "frost_cast",
          x: mx,
          y: my,
          dur: 0.28,
          size: 22,
          pal: FX_PAL.frost,
        });
        for (let i = 0; i < 7; i++) {
          if (this.particles.length >= FX_LIMITS.particles) break;
          const ang = (i / 7) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
          const spd = 28 + Math.random() * 38;
          this.particles.push({
            shape: "snow",
            x: mx + Math.cos(ang) * 4,
            y: my + Math.sin(ang) * 4,
            vx: Math.cos(ang) * spd + 14,
            vy: Math.sin(ang) * spd - 6,
            sway: 10,
            phase: Math.random() * Math.PI * 2,
            rot: Math.random() * Math.PI,
            r: 2.3 + Math.random() * 1.4,
            color: i % 2 === 0 ? "#ffffff" : "#7dd3fc",
            life: 0.42 + Math.random() * 0.22,
          });
        }
      } else if (u.unitId === "chika") {
        // 炽华：火枪枪口爆裂火光（Muzzle Flash）+ 浓烟与火星 + 强后坐力 + 爆炎弹道
        this._playSfx("atk_chika");
        this._fireUnitProjectile(u, st, cfg.projectile || "fireball", 0, mx + 6, my);
        this.screenShake = Math.max(this.screenShake || 0, 1.8);
        this._pushFx({
          type: "muzzle_blast",
          x: mx + 2,
          y: my,
          dur: 0.22,
          size: 28,
          pal: FX_PAL.fireball,
          rays: this._makeRays(6, true),
        });
        // 枪口升腾浓烟粒子
        for (let i = 0; i < 7; i++) {
          if (this.particles.length >= FX_LIMITS.particles) break;
          const ang = -0.65 + Math.random() * 1.15;
          const spd = 48 + Math.random() * 72;
          const life = 0.42 + Math.random() * 0.26;
          this.particles.push({
            shape: "smoke",
            x: mx + 4 + Math.random() * 8,
            y: my + (Math.random() - 0.5) * 7,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 14,
            r: 4.5 + Math.random() * 3.5,
            grow: 12 + Math.random() * 7,
            color: i < 2 ? "#78716c" : i < 5 ? "#57534e" : "#a8a29e",
            life,
            maxLife: life,
          });
        }
        // 枪口高速炽热溅射火星
        for (let i = 0; i < 9; i++) {
          if (this.particles.length >= FX_LIMITS.particles) break;
          const ang = -0.75 + Math.random() * 1.5;
          const spd = 110 + Math.random() * 145;
          const life = 0.22 + Math.random() * 0.16;
          this.particles.push({
            shape: "spark_line",
            x: mx + 2,
            y: my + (Math.random() - 0.5) * 6,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 18,
            gravity: 310,
            r: 1.8,
            len: 8 + Math.random() * 6,
            color: i % 3 === 0 ? "#fef9c3" : i % 2 === 0 ? "#fb923c" : "#ef4444",
            life,
            maxLife: life,
          });
        }
      }
    }

    // 式神出手动作：远程后坐力 + 枪口光晕 / 绯盾顶撞 + 斩光 / 小夜浮起 + 金色灵环
    _triggerUnitActionFx(u, cfg, target) {
      const f = this._actorFx(u);
      const cx = GRID_X + (u.col + 0.5) * CELL_W;
      if (cfg.role === "producer") {
        f.atkKind = "produce";
        f.atkDur = f.atkT = 0.5;
        const footY = GRID_Y + (u.row + 0.8) * CELL_H;
        this._pushFx({ type: "ring", x: cx, y: footY - 34, footY: footY - 4, dur: 0.6, pal: FX_PAL.gold });
      } else if (cfg.role === "tank") {
        f.atkKind = "shove";
        f.atkDur = f.atkT = 0.2;
        this._playSfx("atk_hitate");
        if (target) {
          this._pushFx({
            type: "slash",
            x: GRID_X + (target.col + 0.36) * CELL_W,
            y: GRID_Y + (target.row + 0.46) * CELL_H,
            dur: 0.2,
            size: 26,
            pal: FX_PAL.slash,
            rays: this._makeRays(6, false),
          });
        }
      } else {
        f.atkKind = "recoil";
        f.atkDur = f.atkT = 0.18;
        const type = cfg.projectile || "arrow";
        if (type === "frost") this._playSfx("atk_yukine");
        else if (type === "fireball") this._playSfx("atk_chika");
        else this._playSfx("atk_ran");
        this._pushFx({
          type: "muzzle",
          x: GRID_X + (u.col + 0.72) * CELL_W,
          y: GRID_Y + (u.row + 0.46) * CELL_H,
          dur: 0.15,
          size: type === "fireball" ? 22 : 17,
          pal: FX_PAL[type] || FX_PAL.arrow,
          rays: this._makeRays(4, true),
        });
      }
    }

    // 己方式神受击：0.08s 轻微闪红/白 + 向左后挫(-4px) + 头顶小巧红色 -伤害 浮字 + 受击音效
    _onUnitHitFx(u, dmg) {
      const f = this._actorFx(u);
      f.flash = UNIT_FLASH_DUR;
      if (f.hitT < UNIT_HIT_DUR * 0.55) f.hitT = UNIT_HIT_DUR;
      this._playSfx("unit_hit");
      this._addUnitDamageText(u, dmg);
    }

    // 6 只妖怪专属攻击演出（纯 Canvas 视觉 + 专属合成音效，绝不修改任何数值与目标逻辑）
    _triggerEnemyActionFx(e, cfg, blocker, isCharge = false) {
      const f = this._actorFx(e);
      const ex = GRID_X + (e.col + 0.5) * CELL_W;
      const eFootY = GRID_Y + (e.row + 0.8) * CELL_H;
      const ux = blocker ? GRID_X + (blocker.col + 0.5) * CELL_W : ex - CELL_W * 0.75;
      const uFootY = blocker ? GRID_Y + (blocker.row + 0.8) * CELL_H : eFootY;
      const uMidY = uFootY - ACTOR_DRAW_SIZE * 0.5;

      if (e.enemyId === "lantern_imp") {
        // 提灯小妖：前扑 + 鲜红长舌甩击/上卷舔舐 + 暖橙/淡粉溅射星光
        f.atkKind = "tongue";
        f.atkDur = f.atkT = 0.24;
        this._playSfx("enemy_lantern");
        const tx = ux + 6;
        const ty = uMidY - 2;
        this._pushFx({
          type: "tongue",
          x0: ex - 10,
          y0: eFootY - 38,
          x1: tx,
          y1: ty,
          dur: 0.22,
          pal: FX_PAL.tongue,
        });
        this._pushFx({
          type: "spark",
          x: tx,
          y: ty,
          dur: 0.18,
          size: 16,
          pal: FX_PAL.tongue,
          crit: false,
          rays: this._makeRays(6, false),
        });
        this._spawnBurst(tx, ty, "#fb7185", 4);
        this._spawnBurst(tx, ty, "#fb923c", 3);
      } else if (e.enemyId === "shield_oni") {
        // 玄铁盾妖：沉重蓄力向左猛顶/肘击(-10px 停顿回弹) + 暗铁灰/金白钝击气环与火星
        f.atkKind = "bash";
        f.atkDur = f.atkT = 0.34;
        this._playSfx("enemy_shield");
        this.screenShake = Math.max(this.screenShake, 2.8);
        const ix = ux + 14;
        this._pushFx({
          type: "blunt_ring",
          x: ix,
          y: uMidY,
          dur: 0.22,
          size: 32,
          pal: FX_PAL.iron,
          rays: this._makeRays(8, false),
        });
        this._spawnBurst(ix, uMidY, "#fbbf24", 4);
        this._spawnBurst(ix, uMidY, "#94a3b8", 4);
      } else if (e.enemyId === "fox_mage") {
        // 妖狐术士：微扬/前倾挥杖(-6deg 回弹) + 法杖顶端紫青妖光
        f.atkKind = "cast";
        f.atkDur = f.atkT = 0.28;
        this._playSfx("enemy_fox");
        this._pushFx({
          type: "staff_glow",
          x: GRID_X + (e.col + 0.24) * CELL_W,
          y: GRID_Y + (e.row + 0.42) * CELL_H,
          dur: 0.24,
          size: 20,
          pal: FX_PAL.yokai_fire,
        });
      } else if (e.enemyId === "kamaitachi") {
        // 疾风镰鼬：短促前扑 + 青白色弧形风刃抓痕
        f.atkKind = "claw";
        f.atkDur = f.atkT = 0.2;
        this._playSfx("enemy_kamaitachi");
        const cx = ux + 4;
        this._pushFx({
          type: "wind_claw",
          x: cx,
          y: uMidY,
          dur: 0.2,
          size: isCharge ? 34 : 26,
          charge: !!isCharge,
          pal: FX_PAL.wind,
        });
        this._spawnBurst(cx, uMidY, "#99f6e4", isCharge ? 8 : 5);
      } else if (e.enemyId === "boss_shuten") {
        // 鬼王·夜叉：狼牙棒蓄力下砸模组（蓄力后仰金红闪光 -> 暗红弧形重击残影下砸 -> 震屏与红黑冲击波/火星溅射）+ 贯穿妖气刀光
        f.atkKind = "boss_cleave";
        f.atkDur = f.atkT = 0.44;
        const enraged = !!(e.bossPhase2Triggered || e.enraged);
        this._playSfx(enraged ? "enemy_boss_wave_enraged" : "enemy_boss_wave");
        const now = performance.now();
        if (now - (this._bossLastSkillVoiceTs || 0) >= 9000) {
          this._bossLastSkillVoiceTs = now;
          this._playBossVoice("skill", { priority: 2, skipIfBusy: true });
        }
        this.screenShake = Math.max(this.screenShake || 0, enraged ? 9.5 : 6.8);
        const impactX = ux + 8;
        const impactY = uMidY + 6;
        const groundY = uFootY - 4;
        this._pushFx({
          type: "boss_club_smash",
          pivotX: ex - 4,
          pivotY: eFootY - 46,
          impactX,
          impactY,
          groundY,
          dur: 0.44,
          enraged,
          pal: FX_PAL.crimson,
          rays: this._makeRays(10, false),
        });
        this._pushFx({
          type: "boss_wave",
          x0: ex - 18,
          x1: GRID_X - 10,
          y: GRID_Y + (e.row + 0.5) * CELL_H,
          dur: 0.36,
          enraged,
          pal: FX_PAL.crimson,
        });
        // 命中瞬间红黑碎屑 + 炽金火星溅射
        this._spawnBurst(impactX, impactY, "#e11d48", enraged ? 14 : 10);
        this._spawnBurst(impactX, impactY, "#2a0710", 7);
        this._spawnBurst(impactX, impactY, "#fbbf24", enraged ? 9 : 6);
        this._spawnBurst(impactX, groundY, "#f97316", 6);
      } else {
        // 影傀儡 / 小影灵：暗影短扑爪击（小影灵使用轻快高挑变体与本体区分）
        f.atkKind = "claw";
        f.atkDur = f.atkT = 0.18;
        this._playSfx(e.enemyId === "shadow_mini" ? "enemy_shadow_mini_atk" : "enemy_shadow_atk");
        this._pushFx({
          type: "shadow_swipe",
          x: ux + 4,
          y: uMidY,
          dur: 0.18,
          size: e.enemyId === "shadow_mini" ? 18 : 24,
          pal: FX_PAL.shadow,
        });
      }
    }

    // 影傀儡死亡分裂：脚底扩散暗黑粘液潭 + 冒泡动画（纯地面视觉层）+ 冒泡溅射音效
    _spawnShadowSplitFx(e) {
      this._playSfx("enemy_shadow_split");
      const ex = GRID_X + (e.col + 0.5) * CELL_W;
      const footY = GRID_Y + (e.row + 0.8) * CELL_H - 4;
      const bubbles = [];
      for (let i = 0; i < 6; i++) {
        bubbles.push({
          ox: (Math.random() - 0.5) * 62,
          oy: (Math.random() - 0.5) * 18,
          delay: 0.05 + Math.random() * 0.25,
          bdur: 0.22 + Math.random() * 0.16,
          r: 3 + Math.random() * 3.5,
        });
      }
      this._pushFx({
        type: "shadow_pool",
        layer: "ground",
        x: ex,
        y: footY,
        dur: 0.72,
        bubbles,
        pal: FX_PAL.shadow,
      });
      this._spawnBurst(ex, footY - 8, "#4338ca", 8);
    }

    // 结界受损（漏怪扣血）：0.35s 衰减震屏(8~10px) + 左侧结界红光脉冲 + 0.6s 发光放射状裂纹 + 玻璃撞裂音效
    _triggerBarrierHitFx(row) {
      this.barrierShakeDur = 0.35;
      this.barrierShakeT = 0.35;
      this.barrierShakeAmp = 9.5;
      this.barrierPulseDur = 0.42;
      this.barrierPulseT = 0.42;
      this._playSfx("barrier_hit");

      const bx = GRID_X - 4;
      const by = GRID_Y + (row + 0.5) * CELL_H;
      const branchCount = 7;
      const branches = [];
      for (let i = 0; i < branchCount; i++) {
        const baseAng = (i / branchCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.36;
        const len1 = 10 + Math.random() * 10;
        const len2 = 11 + Math.random() * 12;
        const len3 = 9 + Math.random() * 12;
        const a1 = baseAng;
        const a2 = baseAng + (Math.random() - 0.5) * 0.55;
        const a3 = a2 + (Math.random() - 0.5) * 0.5;
        const p1 = { x: Math.cos(a1) * len1, y: Math.sin(a1) * len1 };
        const p2 = { x: p1.x + Math.cos(a2) * len2, y: p1.y + Math.sin(a2) * len2 };
        const p3 = { x: p2.x + Math.cos(a3) * len3, y: p2.y + Math.sin(a3) * len3 };
        let fork = null;
        if (i % 2 === 0) {
          const fa = a1 + (Math.random() < 0.5 ? 1 : -1) * (0.48 + Math.random() * 0.35);
          const flen = 10 + Math.random() * 10;
          fork = { x: p1.x + Math.cos(fa) * flen, y: p1.y + Math.sin(fa) * flen };
        }
        branches.push({ pts: [p1, p2, p3], fork });
      }
      const shards = [];
      for (let i = 0; i < 5; i++) {
        shards.push({
          ang: (Math.random() - 0.5) * 2.2,
          dist: 18 + Math.random() * 26,
          size: 3 + Math.random() * 2.5,
          rot: Math.random() * Math.PI * 2,
        });
      }
      this._pushFx({
        type: "barrier_crack",
        x: bx,
        y: by,
        dur: 0.6,
        branches,
        shards,
        pal: FX_PAL.crimson,
      });
      this._spawnBurst(bx + 4, by, "#fca5a5", 8);
      this._spawnBurst(bx + 4, by, "#fde68a", 6);
    }

    // 妖怪受击：闪白 0.08s + 向右后方震颤回弹
    _onEnemyHitFx(e) {
      const f = this._actorFx(e);
      f.flash = ENEMY_FLASH_DUR;
      if (f.hitT < ENEMY_HIT_DUR * 0.55) f.hitT = ENEMY_HIT_DUR;
    }

    // 己方式神头顶受击红字（小巧清晰，0.45s 上飘淡出，共用数量上限防卡顿）
    _addUnitDamageText(u, dmg) {
      if (!(dmg > 0)) return;
      const f = this._actorFx(u);
      const stack = f.dmgStack % 3;
      f.dmgStack += 1;
      f.dmgStackT = 0.3;
      const headY = GRID_Y + (u.row + 0.8) * CELL_H - ACTOR_DRAW_SIZE * 0.94;
      this.dmgTexts.push({
        x: GRID_X + (u.col + 0.5) * CELL_W + (Math.random() * 14 - 7),
        y: headY - stack * 8,
        text: `-${dmg}`,
        size: 11,
        fill: ["#fecaca", "#f87171", "#ef4444"],
        label: "",
        age: 0,
        dur: UNIT_DMG_TEXT_LIFE,
        rise: 22,
      });
      if (this.dmgTexts.length > FX_LIMITS.dmgTexts) {
        this.dmgTexts.splice(0, this.dmgTexts.length - FX_LIMITS.dmgTexts);
      }
    }

    _pushFx(item) {
      item.life = item.dur;
      this.fx.push(item);
      if (this.fx.length > FX_LIMITS.fx) this.fx.splice(0, this.fx.length - FX_LIMITS.fx);
    }

    _makeRays(n, forward) {
      const rays = [];
      for (let i = 0; i < n; i++) {
        const a = forward
          ? (i / Math.max(1, n - 1) - 0.5) * 1.2 + (Math.random() - 0.5) * 0.25
          : (i / n) * Math.PI * 2 + Math.random() * 0.6;
        rays.push({ a, len: 0.65 + Math.random() * 0.5 });
      }
      return rays;
    }

    _spawnHitSpark(x, y, type, isCrit) {
      const pal = FX_PAL[type] || FX_PAL.arrow;
      let size = type === "fireball" ? 30 : type === "frost" ? 22 : 20;
      if (isCrit) size *= 1.35;
      this._pushFx({ type: "spark", x, y, dur: 0.2, size, pal, crit: !!isCrit, rays: this._makeRays(isCrit ? 10 : 7, false) });
    }

    _addDamageText(e, dmg, kind) {
      if (!(dmg > 0)) return;
      const cfg = global.GameData.getEnemy(e.enemyId);
      const scale = (cfg && cfg.scale) || 1;
      const f = this._actorFx(e);
      const stack = f.dmgStack % 4;
      f.dmgStack += 1;
      f.dmgStackT = 0.35;
      const headY = GRID_Y + (e.row + 0.8) * CELL_H - ACTOR_DRAW_SIZE * scale * 0.9;
      let size = 13;
      let fill = ["#ffffff"];
      let label = "";
      let text = String(dmg);
      if (kind.crit) {
        size = 18;
        fill = ["#fff7ae", "#fb923c", "#dc2626"];
        label = "暴击";
        text += "!";
      } else if (kind.armorBreak) {
        size = 15;
        fill = ["#fef3c7", "#f59e0b"];
        label = "破甲";
      } else if (kind.heavy) {
        size = 15;
        fill = ["#ffe4e6", "#fb7185"];
      }
      this.dmgTexts.push({
        x: GRID_X + (e.col + 0.5) * CELL_W + (Math.random() * 18 - 9),
        y: headY - stack * 9,
        text,
        size,
        fill,
        label,
        age: 0,
        dur: DMG_TEXT_LIFE,
        rise: kind.crit ? 32 : 26,
      });
      if (this.dmgTexts.length > FX_LIMITS.dmgTexts) {
        this.dmgTexts.splice(0, this.dmgTexts.length - FX_LIMITS.dmgTexts);
      }
    }

    _drawGlow(ctx, c, x, y, r, alpha) {
      if (alpha <= 0 || r <= 0) return;
      ctx.globalAlpha = Math.min(1, alpha);
      ctx.drawImage(getGlowSprite(c), x - r, y - r, r * 2, r * 2);
      ctx.globalAlpha = 1;
    }

    _drawShard(ctx, x, y, s, rot, fill) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(s * 1.35, 0);
      ctx.lineTo(0, -s * 0.62);
      ctx.lineTo(-s * 1.1, 0);
      ctx.lineTo(0, s * 0.62);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 弹道：拖尾光效 + 渐隐残影（岚青色风矢 / 雪音冰蓝寒芒 / 炽华赤金火弹 / 妖狐紫色狐火）
    _drawProjectile(ctx, p) {
      if (p.x0 == null) p.x0 = p.x;
      if (p.seed == null) p.seed = Math.random() * 10;
      const pal = FX_PAL[p.type] || FX_PAL.arrow;
      const dir = p.vx >= 0 ? 1 : -1;
      const traveled = Math.abs(p.x - p.x0);
      const t = this.fxTime + p.seed;
      ctx.save();
      ctx.lineCap = "round";
      if (p.type === "arrow") {
        const len = Math.min(58, traveled + 10);
        const tailX = p.x - dir * len;
        ctx.globalCompositeOperation = "lighter";
        const g = ctx.createLinearGradient(tailX, 0, p.x, 0);
        g.addColorStop(0, rgbaStr(pal.glow, 0));
        g.addColorStop(0.7, rgbaStr(pal.main, 0.45));
        g.addColorStop(1, rgbaStr(pal.main, 0.9));
        ctx.strokeStyle = g;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(tailX, p.y);
        ctx.lineTo(p.x - dir * 4, p.y);
        ctx.stroke();
        // 双股风旋细线
        ctx.lineWidth = 1.3;
        ctx.strokeStyle = rgbaStr(pal.core, 0.55);
        for (const k of [-1, 1]) {
          ctx.beginPath();
          for (let i = 0; i <= 8; i++) {
            const fr = i / 8;
            const x = p.x - dir * len * fr;
            const y = p.y + k * Math.sin(fr * Math.PI * 2.2 + t * 26) * 4 * fr;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
        this._drawGlow(ctx, pal.glow, p.x, p.y, 15, 0.75);
        ctx.globalCompositeOperation = "source-over";
        ctx.strokeStyle = rgbaStr(pal.core, 0.95);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(p.x - dir * 18, p.y);
        ctx.lineTo(p.x + dir * 6, p.y);
        ctx.stroke();
        ctx.fillStyle = "#ecfeff";
        ctx.beginPath();
        ctx.moveTo(p.x + dir * 13, p.y);
        ctx.lineTo(p.x + dir * 3, p.y - 4.5);
        ctx.lineTo(p.x + dir * 3, p.y + 4.5);
        ctx.closePath();
        ctx.fill();
      } else if (p.type === "frost") {
        const len = Math.min(42, traveled + 6);
        ctx.globalCompositeOperation = "lighter";
        const g = ctx.createLinearGradient(p.x - dir * len, 0, p.x, 0);
        g.addColorStop(0, rgbaStr(pal.glow, 0));
        g.addColorStop(1, rgbaStr(pal.main, 0.6));
        ctx.strokeStyle = g;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(p.x - dir * len, p.y);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
        // 冰晶渐隐残影
        for (let i = 1; i <= 4; i++) {
          const d = i * 10;
          if (d > traveled + 4) break;
          const alpha = 0.42 * (1 - i / 5);
          const s = 6.5 * (1 - i * 0.14);
          this._drawShard(ctx, p.x - dir * d, p.y + Math.sin(t * 12 + i) * 1.2, s, Math.sin(t * 8 - i) * 0.3, rgbaStr(pal.main, alpha));
        }
        this._drawGlow(ctx, pal.glow, p.x, p.y, 18, 0.8);
        ctx.globalCompositeOperation = "source-over";
        const wob = Math.sin(t * 8) * 0.25;
        this._drawShard(ctx, p.x, p.y, 7.5, wob, rgbaStr(pal.main, 1));
        this._drawShard(ctx, p.x + dir * 1.5, p.y, 3.6, wob, rgbaStr(pal.core, 1));
      } else if (p.type === "yokai_fire") {
        // 妖狐术士：紫青色灵火拖尾 + 摇曳外焰
        const R = 8.5;
        const cyan = pal.cyan || [45, 212, 191];
        ctx.globalCompositeOperation = "lighter";
        for (let i = 7; i >= 1; i--) {
          const d = i * 6.5;
          if (d > traveled + 6) continue;
          const fr = i / 8;
          const sway = Math.sin(t * 24 + i * 1.45) * (1.4 + i * 0.72);
          const lift = -i * 0.95 + Math.cos(t * 18 + i) * 1.1;
          const col = mixRgb(pal.main, cyan, Math.min(1, fr * 1.15));
          const rad = R * (1 - fr * 0.68);
          ctx.fillStyle = rgbaStr(col, 0.56 * (1 - fr));
          ctx.beginPath();
          ctx.ellipse(p.x - dir * d, p.y + sway + lift, rad * 1.25, rad * 0.85, -dir * 0.12, 0, Math.PI * 2);
          ctx.fill();
        }
        const auraPulse = 1 + Math.sin(t * 20) * 0.12;
        this._drawGlow(ctx, cyan, p.x - dir * 3, p.y - 1, R * 2.9 * auraPulse, 0.55);
        this._drawGlow(ctx, pal.glow, p.x, p.y, R * 2.5 * auraPulse, 0.82);

        // 摇曳外焰（泪滴灵火廓形）
        const tipX = p.x - dir * (13 + Math.sin(t * 28) * 3.5);
        const tipY = p.y - 11 + Math.cos(t * 22) * 3.2;
        ctx.fillStyle = rgbaStr(cyan, 0.68);
        ctx.beginPath();
        ctx.moveTo(p.x + dir * (R + 2), p.y);
        ctx.quadraticCurveTo(p.x, p.y - R * 1.35, tipX, tipY);
        ctx.quadraticCurveTo(p.x - dir * R * 1.1, p.y + R * 0.55, p.x + dir * (R + 2), p.y);
        ctx.closePath();
        ctx.fill();

        ctx.globalCompositeOperation = "source-over";
        const flicker = 1 + Math.sin(t * 34) * 0.09;
        ctx.fillStyle = rgbaStr(pal.main, 0.96);
        ctx.beginPath();
        ctx.arc(p.x, p.y, R * flicker, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = rgbaStr(cyan, 0.92);
        ctx.beginPath();
        ctx.arc(p.x + dir * 1.2, p.y - 0.5, R * 0.58, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = rgbaStr(pal.core, 1);
        ctx.beginPath();
        ctx.arc(p.x + dir * 2, p.y - 0.5, R * 0.3, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // fireball：赤金火弹跳动火舌残影
        const R = 10;
        const step = 7;
        ctx.globalCompositeOperation = "lighter";
        for (let i = 6; i >= 1; i--) {
          const d = i * step;
          if (d > traveled + 6) continue;
          const fr = i / 7;
          const jitter = Math.sin(t * 30 + i * 1.9) * i * 0.7;
          ctx.fillStyle = rgbaStr(mixRgb(pal.main, pal.glow, fr), 0.5 * (1 - fr));
          ctx.beginPath();
          ctx.arc(p.x - dir * d, p.y + jitter, R * (1 - fr * 0.7), 0, Math.PI * 2);
          ctx.fill();
        }
        this._drawGlow(ctx, pal.glow, p.x, p.y, R * 2.8, 0.8);
        ctx.globalCompositeOperation = "source-over";
        const flicker = 1 + Math.sin(t * 40) * 0.08;
        ctx.fillStyle = rgbaStr(pal.main, 1);
        ctx.beginPath();
        ctx.arc(p.x, p.y, R * flicker, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = rgbaStr(pal.core, 1);
        ctx.beginPath();
        ctx.arc(p.x + dir * 2, p.y, R * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 预部署悬停 / 选中已部署式神时的实时攻击范围高亮（严格读取真实 cfg.range 与 stats.splashRadius，仅做 Canvas 渲染）
    _drawUnitRangePreview(ctx, unitId, row, col, stats, alphaMult = 1) {
      const cfg = global.GameData.getUnit(unitId);
      if (!cfg) return;
      const pal = RANGE_PAL[unitId] || { fill: [229, 181, 103], fillA: 0.16, stroke: [247, 217, 156], strokeA: 0.75 };
      const pulse = 0.88 + 0.12 * Math.sin(this.fxTime * 4.5);

      ctx.save();
      // 1) 无攻击力的产费式神（如小夜）：高亮当前部署格 + 浅金聚灵光环
      if (cfg.role === "producer" || !(cfg.range > 0)) {
        const x = GRID_X + col * CELL_W;
        const y = GRID_Y + row * CELL_H;
        const cx = x + CELL_W / 2;
        const cy = y + CELL_H / 2;

        ctx.fillStyle = rgbaStr(pal.fill, pal.fillA * alphaMult);
        ctx.fillRect(x + 2, y + 2, CELL_W - 4, CELL_H - 4);

        const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, CELL_W * 0.48);
        grad.addColorStop(0, rgbaStr(pal.stroke, 0.24 * alphaMult * pulse));
        grad.addColorStop(0.65, rgbaStr(pal.fill, 0.1 * alphaMult));
        grad.addColorStop(1, rgbaStr(pal.fill, 0));
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, CELL_W * 0.48, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = rgbaStr(pal.stroke, pal.strokeA * alphaMult * pulse);
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 4]);
        ctx.lineDashOffset = -this.fxTime * 14;
        ctx.beginPath();
        ctx.arc(cx, cy, Math.min(CELL_W, CELL_H) * 0.37, 0, Math.PI * 2);
        ctx.stroke();

        ctx.setLineDash([7, 5]);
        ctx.strokeRect(x + 3, y + 3, CELL_W - 6, CELL_H - 6);
        ctx.restore();
        return;
      }

      // 2) 攻击型式神：依据真实 _findUnitTarget(u, cfg.range) 直线射程 [col .. min(COLS-1, col + ceil(range))]
      const maxReachCol = Math.min(COLS - 1, col + Math.ceil(cfg.range));
      const splashRadius = (stats && stats.splashRadius) || 0;

      // 2A) 若具备跨行范围溅射（如炽华 splashRadius >= 1.0），在上下相邻行铺一层极淡的溅射提示底色
      if (splashRadius >= 1.0 && maxReachCol > col) {
        const splashStartCol = Math.min(maxReachCol, col + 1);
        for (const dr of [-1, 1]) {
          const sr = row + dr;
          if (sr < 0 || sr >= ROWS) continue;
          ctx.fillStyle = rgbaStr(pal.fill, pal.fillA * 0.38 * alphaMult);
          for (let c = splashStartCol; c <= maxReachCol; c++) {
            const tx = GRID_X + c * CELL_W;
            const ty = GRID_Y + sr * CELL_H;
            ctx.fillRect(tx + 2, ty + 2, CELL_W - 4, CELL_H - 4);
          }
          // 上下溅射带外缘极细点线框
          const sx = GRID_X + splashStartCol * CELL_W + 2;
          const sy = GRID_Y + sr * CELL_H + 2;
          const sw = (maxReachCol - splashStartCol + 1) * CELL_W - 4;
          const sh = CELL_H - 4;
          ctx.strokeStyle = rgbaStr(pal.stroke, 0.34 * alphaMult);
          ctx.lineWidth = 1;
          ctx.setLineDash([3, 5]);
          ctx.strokeRect(sx, sy, sw, sh);
        }
      }

      // 2B) 主射程同行色块填充（逐格避开格线缝隙，保持棋盘青石纹理与灵纹清晰可见）
      ctx.fillStyle = rgbaStr(pal.fill, pal.fillA * alphaMult);
      for (let c = col; c <= maxReachCol; c++) {
        const tx = GRID_X + c * CELL_W;
        const ty = GRID_Y + row * CELL_H;
        ctx.fillRect(tx + 2, ty + 2, CELL_W - 4, CELL_H - 4);
      }

      // 2C) 远程直线射程内淡淡的向右瞄准方向箭头（极低透明，不干扰视线）
      if (maxReachCol - col >= 2) {
        ctx.strokeStyle = rgbaStr(pal.stroke, 0.28 * alphaMult);
        ctx.lineWidth = 1.5;
        ctx.setLineDash([]);
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        const midY = GRID_Y + (row + 0.5) * CELL_H;
        for (let c = col + 1; c <= maxReachCol; c++) {
          const ax = GRID_X + (c + 0.5) * CELL_W;
          ctx.beginPath();
          ctx.moveTo(ax - 5, midY - 7);
          ctx.lineTo(ax + 3, midY);
          ctx.lineTo(ax - 5, midY + 7);
          ctx.stroke();
        }
      }

      // 2D) 主射程外边缘 1.5px 虚线框
      const rx = GRID_X + col * CELL_W + 2.5;
      const ry = GRID_Y + row * CELL_H + 2.5;
      const rw = (maxReachCol - col + 1) * CELL_W - 5;
      const rh = CELL_H - 5;
      ctx.strokeStyle = rgbaStr(pal.stroke, pal.strokeA * alphaMult * pulse);
      ctx.lineWidth = 1.5;
      ctx.setLineDash([7, 5]);
      ctx.lineDashOffset = -this.fxTime * 16;
      ctx.strokeRect(rx, ry, rw, rh);

      // 2E) 具备 AOE 溅射半径时（炽华 / 3★或3阶雪音），在前方示波点渲染一枚柔和的溅射范围虚线环（严格裁剪在战盘内）
      if (splashRadius > 0) {
        const anchorCol = Math.min(COLS - 1, col + (col + 2 <= maxReachCol ? 2 : col + 1 <= maxReachCol ? 1 : 0));
        const scx = GRID_X + (anchorCol + 0.5) * CELL_W;
        const scy = GRID_Y + (row + 0.5) * CELL_H;
        const radX = splashRadius * CELL_W;
        const radY = splashRadius * CELL_H;

        ctx.save();
        ctx.beginPath();
        ctx.rect(GRID_X, GRID_Y, COLS * CELL_W, ROWS * CELL_H);
        ctx.clip();

        ctx.fillStyle = rgbaStr(pal.fill, 0.1 * alphaMult);
        ctx.beginPath();
        ctx.ellipse(scx, scy, radX, radY, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = rgbaStr(pal.stroke, 0.58 * alphaMult * pulse);
        ctx.lineWidth = 1.4;
        ctx.setLineDash([5, 4]);
        ctx.lineDashOffset = this.fxTime * 12;
        ctx.beginPath();
        ctx.ellipse(scx, scy, radX, radY, 0, 0, Math.PI * 2);
        ctx.stroke();

        // 角落微型溅射标签
        if (pal.splashLabel) {
          ctx.setLineDash([]);
          ctx.font = `bold 10px ${DMG_FONT}`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          const labelY = Math.max(GRID_Y + 12, scy - radY + 11);
          const text = `${pal.splashLabel} ${splashRadius.toFixed(1)}格`;
          ctx.strokeStyle = "rgba(8, 11, 20, 0.85)";
          ctx.lineWidth = 2.5;
          ctx.strokeText(text, scx, labelY);
          ctx.fillStyle = rgbaStr(pal.stroke, 0.92 * alphaMult);
          ctx.fillText(text, scx, labelY);
        }
        ctx.restore();
      }

      ctx.restore();
    }

    // 汇总指定出怪列表：按行分组统计怪物种类与数量（Boss 优先，数量降序），仅做只读统计
    _aggregateSpawnsByLane(spawns) {
      const laneMaps = Array.from({ length: ROWS }, () => ({}));
      const totalMap = {};
      for (const sp of spawns) {
        const r = Math.max(0, Math.min(ROWS - 1, sp.row));
        laneMaps[r][sp.enemyId] = (laneMaps[r][sp.enemyId] || 0) + 1;
        totalMap[sp.enemyId] = (totalMap[sp.enemyId] || 0) + 1;
      }
      const sortEntries = (obj) =>
        Object.entries(obj)
          .map(([enemyId, count]) => ({ enemyId, count, cfg: global.GameData.getEnemy(enemyId) }))
          .filter((item) => item.cfg)
          .sort((a, b) => {
            const aBoss = a.enemyId === "boss_shuten" ? 1 : 0;
            const bBoss = b.enemyId === "boss_shuten" ? 1 : 0;
            if (bBoss !== aBoss) return bBoss - aBoss;
            return b.count - a.count;
          });

      const lanes = laneMaps.map((m) => sortEntries(m));
      const totals = sortEntries(totalMap);
      return { lanes, totals };
    }

    // 计算当前应显示的顶部波次预告（不改动任何刷怪逻辑与波次生成）
    _getWaveWarningState() {
      if (this.finished) return null;
      const spawns = this.waveSpawns || [];
      const firstSpawn = spawns.length ? spawns[0].time : 0;
      const unspawned = spawns.filter((s) => !s.spawned);
      const formatSummary = (totals) =>
        totals
          .slice(0, 3)
          .map((t) => `${t.cfg.name} ×${t.count}`)
          .join(" · ") + (totals.length > 3 ? " …" : "");

      // 1) 开波备战期 / 开波倒计时（开始刷怪后 0.65s 内平滑淡出）
      if (spawns.length > 0 && this.waveTimer < firstSpawn + 0.65) {
        const alpha =
          this.waveTimer < firstSpawn ? 1 : Math.max(0, 1 - (this.waveTimer - firstSpawn) / 0.65);
        const { totals } = this._aggregateSpawnsByLane(spawns);
        const leftSec = Math.max(0, Math.ceil(firstSpawn - this.waveTimer));
        const waveNo = this.currentWaveIdx + 1;
        const prefix =
          leftSec > 0 ? `第 ${waveNo} 波来袭 (${leftSec}s)` : `第 ${waveNo} 波 · 妖潮逼近`;
        return {
          alpha,
          headerText: `${prefix}：${formatSummary(totals)}`,
          tone: "warn",
        };
      }

      // 2) 战术暂停中：若本波仍有待刷妖怪，展示剩余待出简览方便布防
      if (this.paused && unspawned.length > 0) {
        const { totals } = this._aggregateSpawnsByLane(unspawned);
        return {
          alpha: 0.92,
          headerText: `第 ${this.currentWaveIdx + 1} 波待出：${formatSummary(totals)}`,
          tone: "warn",
        };
      }

      // 3) 本波妖怪已全部刷出：主线模式下预告下一波怪物构成（只读读取 levelsCfg）
      if (
        unspawned.length === 0 &&
        this.mode === "story" &&
        this.levelCfg &&
        this.levelCfg.waves &&
        this.currentWaveIdx + 1 < this.levelCfg.waves.length
      ) {
        const nextWave = this.levelCfg.waves[this.currentWaveIdx + 1];
        if (nextWave && nextWave.spawns && nextWave.spawns.length) {
          const { totals } = this._aggregateSpawnsByLane(nextWave.spawns);
          return {
            alpha: 0.78,
            headerText: `下一波预告 · 第 ${this.currentWaveIdx + 2} 波：${formatSummary(totals)}`,
            tone: "next",
          };
        }
      }

      return null;
    }

    // 绘制顶部右侧紧凑波次简览预告条（避开居中 #waveBanner / #pauseBanner 与战盘）
    _drawWavePreview(ctx) {
      const state = this._getWaveWarningState();
      if (!state || state.alpha <= 0.02 || !state.headerText) return;

      ctx.save();
      const stripW = 342;
      const stripH = 26;
      const stripX = CANVAS_W - stripW - 6;
      const stripY = 14;
      const pulse = 0.5 + 0.5 * Math.sin(this.fxTime * 4.2);
      const isNext = state.tone === "next";

      ctx.globalAlpha = state.alpha;
      ctx.fillStyle = isNext ? "rgba(18, 16, 28, 0.84)" : "rgba(32, 12, 18, 0.86)";
      ctx.strokeStyle = isNext
        ? `rgba(245, 196, 81, ${(0.55 + 0.22 * pulse).toFixed(3)})`
        : `rgba(239, 68, 68, ${(0.62 + 0.25 * pulse).toFixed(3)})`;
      ctx.lineWidth = 1.2;
      ctx.fillRect(stripX, stripY, stripW, stripH);
      ctx.strokeRect(stripX, stripY, stripW, stripH);

      // 左侧小脉冲圆点
      ctx.fillStyle = isNext ? "#fbbf24" : "#f87171";
      ctx.beginPath();
      ctx.arc(stripX + 12, stripY + stripH / 2, 3.2 + 0.8 * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = `bold 11px ${DMG_FONT}`;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillStyle = isNext ? "#fef3c7" : "#fee2e2";
      ctx.fillText(state.headerText, stripX + 21, stripY + stripH / 2 + 0.5, stripW - 28);
      ctx.globalAlpha = 1;
      ctx.restore();
    }

    // 地面层特效（绘制在角色下方：影傀儡死亡分裂暗黑粘液潭）
    _drawGroundFx(ctx) {
      if (!this.fx.length) return;
      ctx.save();
      for (const f of this.fx) {
        if (f.layer !== "ground") continue;
        const elapsed = f.dur - f.life;
        const p = Math.max(0, Math.min(1, elapsed / f.dur));
        if (f.type === "shadow_pool") {
          // 前 0.35s 椭圆扩散 + 冒泡，随后温和收拢淡出
          const expandP = easeOutCubic(Math.min(1, elapsed / 0.35));
          const fadeA = p < 0.6 ? 1 : Math.max(0, 1 - (p - 0.6) / 0.4);
          const shrink = p < 0.65 ? 1 : 1 - ((p - 0.65) / 0.35) * 0.25;
          const rx = (10 + 42 * expandP) * shrink;
          const ry = (4 + 14 * expandP) * shrink;

          ctx.save();
          ctx.translate(f.x, f.y);
          // 外圈幽紫暗影光晕
          ctx.fillStyle = `rgba(67, 56, 202, ${(0.34 * fadeA).toFixed(3)})`;
          ctx.beginPath();
          ctx.ellipse(0, 0, rx * 1.18, ry * 1.24, 0, 0, Math.PI * 2);
          ctx.fill();
          // 粘稠暗黑阴影潭主体（两层错位椭圆营造不规则墨液感）
          ctx.fillStyle = `rgba(9, 7, 22, ${(0.88 * fadeA).toFixed(3)})`;
          ctx.beginPath();
          ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.ellipse(-rx * 0.28, ry * 0.14, rx * 0.56, ry * 0.72, 0.12, 0, Math.PI * 2);
          ctx.ellipse(rx * 0.32, -ry * 0.1, rx * 0.52, ry * 0.66, -0.1, 0, Math.PI * 2);
          ctx.fill();
          // 幽蓝高光边缘
          ctx.strokeStyle = `rgba(129, 140, 248, ${(0.55 * fadeA).toFixed(3)})`;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.ellipse(0, 0, rx * 0.94, ry * 0.88, 0, 0, Math.PI * 2);
          ctx.stroke();

          // 冒泡动画
          for (const b of f.bubbles) {
            if (elapsed < b.delay || elapsed > b.delay + b.bdur) continue;
            const bp = (elapsed - b.delay) / b.bdur;
            const br = b.r * (0.4 + 0.85 * Math.sin(bp * Math.PI));
            const by = b.oy * expandP - bp * 6;
            const bx = b.ox * expandP;
            const ba = Math.sin(bp * Math.PI) * fadeA;
            ctx.fillStyle = `rgba(49, 46, 129, ${(0.85 * ba).toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(bx, by, br, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = `rgba(165, 180, 252, ${(0.8 * ba).toFixed(3)})`;
            ctx.lineWidth = 1.1;
            ctx.stroke();
          }
          ctx.restore();
        }
      }
      ctx.restore();
    }

    // 前景特效：命中星火 / 绯盾斩光 / 枪口光晕 / 小夜灵环 + 6 只妖怪专属攻击特效
    _drawFx(ctx) {
      if (!this.fx.length) return;
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      for (const f of this.fx) {
        if (f.layer === "ground") continue;
        const p = Math.max(0, Math.min(1, 1 - f.life / f.dur));
        const e = easeOutCubic(p);
        const a = 1 - p;
        const pal = f.pal;

        if (f.type === "spark" || f.type === "muzzle") {
          ctx.globalCompositeOperation = "lighter";
          const s = f.size;
          this._drawGlow(ctx, pal.glow, f.x, f.y, s * (0.9 + 0.6 * e), 0.85 * a);
          if (pal.cyan) {
            this._drawGlow(ctx, pal.cyan, f.x, f.y, s * (0.65 + 0.45 * e), 0.55 * a);
          }
          this._drawGlow(ctx, pal.core, f.x, f.y, s * 0.45 * (1 - 0.5 * p), a);
          ctx.lineWidth = (f.crit ? 3 : 2.2) * a + 0.4;
          for (let idx = 0; idx < f.rays.length; idx++) {
            const r = f.rays[idx];
            const rayCol =
              f.type === "muzzle" ? pal.core : pal.cyan && idx % 2 === 1 ? pal.cyan : pal.main;
            ctx.strokeStyle = rgbaStr(rayCol, a);
            const r0 = s * (0.15 + 0.55 * e);
            const r1 = s * (0.45 + 0.95 * e) * r.len * (f.type === "muzzle" ? 0.8 : 1);
            const cs = Math.cos(r.a);
            const sn = Math.sin(r.a);
            ctx.beginPath();
            ctx.moveTo(f.x + cs * r0, f.y + sn * r0);
            ctx.lineTo(f.x + cs * r1, f.y + sn * r1);
            ctx.stroke();
          }
          if (f.crit) {
            const L = s * 1.6 * (1 - p * 0.3);
            ctx.strokeStyle = rgbaStr(pal.core, a);
            ctx.lineWidth = 1.6 * a + 0.3;
            ctx.beginPath();
            ctx.moveTo(f.x - L, f.y);
            ctx.lineTo(f.x + L, f.y);
            ctx.moveTo(f.x, f.y - L * 0.7);
            ctx.lineTo(f.x, f.y + L * 0.7);
            ctx.stroke();
          }
        } else if (f.type === "slash") {
          ctx.globalCompositeOperation = "lighter";
          const rad = f.size * (0.75 + 0.35 * e);
          this._drawGlow(ctx, pal.glow, f.x, f.y, f.size * 1.3, 0.6 * a);
          ctx.strokeStyle = rgbaStr(pal.main, a);
          ctx.lineWidth = 6 * a + 0.5;
          ctx.beginPath();
          ctx.arc(f.x - rad * 0.35, f.y, rad, -1.0, 1.0);
          ctx.stroke();
          ctx.strokeStyle = rgbaStr(pal.core, a);
          ctx.lineWidth = 2 * a + 0.3;
          ctx.beginPath();
          ctx.arc(f.x - rad * 0.35, f.y, rad * 0.86, -0.85, 0.85);
          ctx.stroke();
          ctx.strokeStyle = rgbaStr(pal.main, 0.8 * a);
          ctx.lineWidth = 1.6 * a + 0.3;
          ctx.beginPath();
          for (const r of f.rays) {
            const r0 = f.size * (0.2 + 0.5 * e);
            const r1 = f.size * (0.5 + 0.8 * e) * r.len;
            ctx.moveTo(f.x + Math.cos(r.a) * r0, f.y + Math.sin(r.a) * r0);
            ctx.lineTo(f.x + Math.cos(r.a) * r1, f.y + Math.sin(r.a) * r1);
          }
          ctx.stroke();
        } else if (f.type === "bow_release") {
          // 岚：松弦瞬间青绿疾风破空环 + 向前激射风纹
          ctx.globalCompositeOperation = "lighter";
          this._drawGlow(ctx, pal.glow, f.x, f.y, f.size * (1.1 + 0.5 * e), 0.78 * a);
          ctx.save();
          ctx.translate(f.x, f.y);
          ctx.scale(0.45, 1);
          ctx.strokeStyle = rgbaStr(pal.main, 0.92 * a);
          ctx.lineWidth = 3 * a + 0.6;
          ctx.beginPath();
          ctx.arc(0, 0, 8 + 20 * e, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = rgbaStr(pal.core, 0.95 * a);
          ctx.lineWidth = 1.4 * a + 0.3;
          ctx.beginPath();
          ctx.arc(4 * e, 0, 5 + 14 * e, -1.2, 1.2);
          ctx.stroke();
          ctx.restore();
          // 向前喷射的三道锐利风痕
          ctx.strokeStyle = rgbaStr(pal.core, 0.85 * a);
          ctx.lineWidth = 1.8 * a + 0.3;
          for (const oy of [-8, 0, 8]) {
            ctx.beginPath();
            ctx.moveTo(f.x - 2 + 8 * e, f.y + oy * (0.6 + 0.5 * e));
            ctx.lineTo(f.x + 16 + 22 * e, f.y + oy * (0.4 + 0.3 * e));
            ctx.stroke();
          }
        } else if (f.type === "katana_slash") {
          // 绯盾：绯红色双层弧形武士刀斩击波 / 剑气残影（从上至下疾速横扫劈斩）
          ctx.globalCompositeOperation = "lighter";
          const sweep = easeOutCubic(Math.min(1, p * 1.45));
          const rad = f.size * (0.82 + 0.38 * e);
          const ox = f.x - rad * 0.42 + 12 * e;
          const oy = f.y + 2;
          const startAng = -1.42 + 0.55 * p;
          const endAng = -1.42 + 2.65 * sweep;

          this._drawGlow(ctx, pal.glow, f.x + 8 * e, f.y, rad * 1.35, 0.68 * a);
          // 新月斩击面（弯刀剑气拖尾填充）
          ctx.fillStyle = rgbaStr(pal.glow, 0.42 * a);
          ctx.beginPath();
          ctx.arc(ox, oy, rad * 1.06, startAng, endAng, false);
          ctx.arc(ox - 10, oy + 2, rad * 0.72, endAng, startAng, true);
          ctx.closePath();
          ctx.fill();

          // 外层绯红刃气主弧
          ctx.strokeStyle = rgbaStr(pal.main, 0.96 * a);
          ctx.lineWidth = 8.5 * a + 1.0;
          ctx.beginPath();
          ctx.arc(ox, oy, rad, startAng, endAng);
          ctx.stroke();

          // 内层炽白锐利武士刀锋弧
          ctx.strokeStyle = rgbaStr(pal.core, a);
          ctx.lineWidth = 2.8 * a + 0.5;
          ctx.beginPath();
          ctx.arc(ox + 2, oy, rad * 0.96, startAng + 0.14, endAng);
          ctx.stroke();

          // 斩切边缘飞散星芒线
          ctx.strokeStyle = rgbaStr([253, 224, 71], 0.85 * a);
          ctx.lineWidth = 1.6 * a + 0.3;
          ctx.beginPath();
          for (const r of f.rays) {
            const r0 = f.size * (0.28 + 0.48 * e);
            const r1 = f.size * (0.62 + 0.82 * e) * r.len;
            ctx.moveTo(f.x + 6 + Math.cos(r.a) * r0, f.y + Math.sin(r.a) * r0);
            ctx.lineTo(f.x + 6 + Math.cos(r.a) * r1, f.y + Math.sin(r.a) * r1);
          }
          ctx.stroke();
        } else if (f.type === "frost_cast") {
          // 雪音：法器辉光峰值六瓣霜星爆闪 + 冰晶扩散环
          ctx.globalCompositeOperation = "lighter";
          this._drawGlow(ctx, pal.glow, f.x, f.y, f.size * (1.25 + 0.6 * e), 0.9 * a);
          this._drawGlow(ctx, pal.core, f.x, f.y, f.size * 0.7 * (1 - 0.35 * p), a);
          ctx.strokeStyle = rgbaStr(pal.main, 0.9 * a);
          ctx.lineWidth = 2.2 * a + 0.4;
          ctx.beginPath();
          ctx.arc(f.x, f.y, 6 + 24 * e, 0, Math.PI * 2);
          ctx.stroke();
          // 旋转六瓣冰晶星芒
          ctx.save();
          ctx.translate(f.x, f.y);
          ctx.rotate(p * 1.15);
          const arm = f.size * (0.55 + 0.65 * e);
          ctx.strokeStyle = rgbaStr(pal.core, 0.95 * a);
          ctx.lineWidth = 2.0 * a + 0.4;
          ctx.beginPath();
          for (let i = 0; i < 6; i++) {
            const ang = (i * Math.PI) / 3;
            ctx.moveTo(Math.cos(ang) * 2, Math.sin(ang) * 2);
            ctx.lineTo(Math.cos(ang) * arm, Math.sin(ang) * arm);
          }
          ctx.stroke();
          ctx.restore();
        } else if (f.type === "muzzle_blast") {
          // 炽华：火枪开火烈焰火光（Muzzle Flash 锥形火舌 + 白热爆心 + 爆轰冲击环）
          ctx.globalCompositeOperation = "lighter";
          const s = f.size;
          this._drawGlow(ctx, pal.glow, f.x + 8 * e, f.y, s * (1.35 + 0.55 * e), 0.95 * a);
          this._drawGlow(ctx, pal.core, f.x + 4, f.y, s * 0.65 * (1 - 0.3 * p), a);

          // 锯齿锥形烈焰火舌（向右侧爆发）
          const coneLen = s * (1.25 + 0.95 * e);
          const coneHalf = s * (0.52 + 0.25 * e) * (1 - 0.25 * p);
          ctx.fillStyle = rgbaStr(pal.glow, 0.82 * a);
          ctx.beginPath();
          ctx.moveTo(f.x - 2, f.y);
          ctx.lineTo(f.x + coneLen * 0.52, f.y - coneHalf);
          ctx.lineTo(f.x + coneLen * 0.42, f.y - coneHalf * 0.42);
          ctx.lineTo(f.x + coneLen, f.y);
          ctx.lineTo(f.x + coneLen * 0.42, f.y + coneHalf * 0.42);
          ctx.lineTo(f.x + coneLen * 0.52, f.y + coneHalf);
          ctx.closePath();
          ctx.fill();

          // 内层炽黄白热核心焰舌
          ctx.fillStyle = rgbaStr(pal.core, 0.96 * a);
          ctx.beginPath();
          ctx.moveTo(f.x, f.y);
          ctx.lineTo(f.x + coneLen * 0.36, f.y - coneHalf * 0.46);
          ctx.lineTo(f.x + coneLen * 0.66, f.y);
          ctx.lineTo(f.x + coneLen * 0.36, f.y + coneHalf * 0.46);
          ctx.closePath();
          ctx.fill();

          // 纵向爆轰冲击扁环
          ctx.save();
          ctx.translate(f.x + 5 + 10 * e, f.y);
          ctx.scale(0.38, 1);
          ctx.strokeStyle = rgbaStr(pal.main, 0.88 * a);
          ctx.lineWidth = 3.2 * a + 0.5;
          ctx.beginPath();
          ctx.arc(0, 0, 7 + 19 * e, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        } else if (f.type === "kagura_burst") {
          // 小夜：神乐铃释放峰值高光闪烁 + 柔和暖金色圆形灵纹法阵消散（亮度克制，不抢输出技能焦点）
          ctx.globalCompositeOperation = "lighter";
          // 神乐铃星白/暖金瞬间闪烁
          if (p < 0.65) {
            const ba = 1 - p / 0.65;
            this._drawGlow(ctx, pal.glow, f.bellX, f.bellY, 12 + 16 * e, 0.72 * ba);
            this._drawGlow(ctx, pal.core, f.bellX, f.bellY, 6 + 6 * ba, 0.88 * ba);
            const arm = 5 + 9 * e;
            ctx.strokeStyle = rgbaStr(pal.core, 0.85 * ba);
            ctx.lineWidth = 1.4 * ba + 0.3;
            ctx.beginPath();
            ctx.moveTo(f.bellX - arm, f.bellY);
            ctx.lineTo(f.bellX + arm, f.bellY);
            ctx.moveTo(f.bellX, f.bellY - arm);
            ctx.lineTo(f.bellX, f.bellY + arm);
            ctx.stroke();
          }
          // 脚下暖金/琥珀灵纹法阵高光扩张与平滑消散
          ctx.save();
          ctx.translate(f.x, f.footY);
          ctx.scale(1, 0.38);
          this._drawGlow(ctx, [245, 158, 11], 0, 0, 26 + 24 * e, 0.36 * a);
          ctx.strokeStyle = rgbaStr(pal.main, 0.78 * a);
          ctx.lineWidth = 2.2 * a + 0.5;
          ctx.beginPath();
          ctx.arc(0, 0, 24 + 22 * e, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = rgbaStr(pal.core, 0.68 * a);
          ctx.lineWidth = 1.1;
          ctx.setLineDash([6, 5]);
          ctx.beginPath();
          ctx.arc(0, 0, 17 + 16 * e, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        } else if (f.type === "ring") {
          ctx.globalCompositeOperation = "lighter";
          this._drawGlow(ctx, pal.glow, f.x, f.y, 30 + 20 * e, 0.45 * a);
          ctx.strokeStyle = rgbaStr(pal.main, 0.9 * a);
          ctx.lineWidth = 3 * a + 0.5;
          ctx.beginPath();
          ctx.arc(f.x, f.y, 14 + 34 * e, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = rgbaStr(pal.core, 0.7 * a);
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(f.x, f.y, 10 + 24 * e, 0, Math.PI * 2);
          ctx.stroke();
          // 脚底扁平灵阵扩散
          ctx.save();
          ctx.translate(f.x, f.footY);
          ctx.scale(1, 0.36);
          ctx.strokeStyle = rgbaStr(pal.main, 0.8 * a);
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, 0, 18 + 32 * e, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
          // 上升金色光点
          ctx.fillStyle = rgbaStr(pal.core, a);
          for (let i = 0; i < 6; i++) {
            const ang = (i / 6) * Math.PI * 2 + p * 1.4;
            const rr = 18 + 18 * e;
            ctx.beginPath();
            ctx.arc(f.x + Math.cos(ang) * rr, f.y + Math.sin(ang) * rr * 0.5 - 20 * e, 1.8 * a + 0.4, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (f.type === "tongue") {
          // 提灯小妖：0.22s 弹出 -> 上卷舔舐 -> 弹回（贝塞尔鲜红长舌 + 淡粉边缘高光）
          let ext;
          let curl = 0;
          if (p < 0.35) {
            ext = easeOutCubic(p / 0.35);
          } else if (p < 0.68) {
            ext = 1;
            curl = Math.sin(((p - 0.35) / 0.33) * Math.PI);
          } else {
            const q = (p - 0.68) / 0.32;
            ext = Math.max(0, 1 - q * q);
          }
          if (ext > 0.03) {
            const tx = f.x0 + (f.x1 - f.x0) * ext - 5 * curl;
            const ty = f.y0 + (f.y1 - f.y0) * ext - 16 * curl;
            const cpx = (f.x0 + tx) * 0.5 + 4 * curl;
            const cpy = (f.y0 + ty) * 0.5 + 15 * ext - 6 * curl;

            ctx.globalCompositeOperation = "source-over";
            // 深红暗边描廓，确保在夜色战盘上清晰立体
            ctx.strokeStyle = "#881337";
            ctx.lineWidth = 10;
            ctx.beginPath();
            ctx.moveTo(f.x0, f.y0);
            ctx.quadraticCurveTo(cpx, cpy, tx, ty);
            ctx.stroke();

            // 鲜红长舌主体
            ctx.strokeStyle = "#e11d48";
            ctx.lineWidth = 7;
            ctx.beginPath();
            ctx.moveTo(f.x0, f.y0);
            ctx.quadraticCurveTo(cpx, cpy, tx, ty);
            ctx.stroke();

            // 淡粉边缘高光带
            ctx.strokeStyle = "#fda4af";
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.moveTo(f.x0, f.y0 - 1.5);
            ctx.quadraticCurveTo(cpx, cpy - 1.8, tx, ty - 1.5);
            ctx.stroke();

            // 圆润舌尖与湿润高光点
            ctx.fillStyle = "#e11d48";
            ctx.beginPath();
            ctx.arc(tx, ty, 4.6, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "#ffe4e6";
            ctx.beginPath();
            ctx.arc(tx - 1, ty - 1.5, 1.7, 0, Math.PI * 2);
            ctx.fill();

            // 舔舐瞬间舌尖微闪暖橙粉光
            if (p >= 0.25 && p <= 0.78) {
              ctx.globalCompositeOperation = "lighter";
              this._drawGlow(ctx, pal.glow, tx, ty, 14, 0.55 * (0.4 + 0.6 * curl));
            }
          }
        } else if (f.type === "blunt_ring") {
          // 玄铁盾妖：暗铁灰/金白钝击气环与金属火星
          ctx.globalCompositeOperation = "lighter";
          const rad = 8 + f.size * e;
          this._drawGlow(ctx, pal.glow, f.x, f.y, f.size * 0.95, 0.65 * a);
          ctx.save();
          ctx.translate(f.x, f.y);
          ctx.scale(0.58, 1);
          // 暗铁灰外气环
          ctx.strokeStyle = rgbaStr(pal.main, 0.9 * a);
          ctx.lineWidth = 6 * a + 1;
          ctx.beginPath();
          ctx.arc(0, 0, rad, 0, Math.PI * 2);
          ctx.stroke();
          // 金白内冲击环
          ctx.strokeStyle = rgbaStr(pal.core, a);
          ctx.lineWidth = 2.4 * a + 0.5;
          ctx.beginPath();
          ctx.arc(0, 0, rad * 0.74, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();

          // 溅射金白火星
          ctx.lineWidth = 2.2 * a + 0.4;
          for (let idx = 0; idx < f.rays.length; idx++) {
            const r = f.rays[idx];
            const r0 = f.size * (0.18 + 0.45 * e);
            const r1 = f.size * (0.5 + 0.82 * e) * r.len;
            ctx.strokeStyle = rgbaStr(idx % 2 === 0 ? pal.core : pal.glow, a);
            ctx.beginPath();
            ctx.moveTo(f.x + Math.cos(r.a) * r0, f.y + Math.sin(r.a) * r0);
            ctx.lineTo(f.x + Math.cos(r.a) * r1, f.y + Math.sin(r.a) * r1);
            ctx.stroke();
          }
        } else if (f.type === "staff_glow") {
          // 妖狐术士：法杖顶端紫青妖光聚集与绽放
          ctx.globalCompositeOperation = "lighter";
          const cyan = pal.cyan || [45, 212, 191];
          const s = f.size * (0.75 + 0.6 * e);
          this._drawGlow(ctx, pal.glow, f.x, f.y, s * 1.45, 0.85 * a);
          this._drawGlow(ctx, cyan, f.x, f.y, s * 1.0, 0.8 * a);
          ctx.strokeStyle = rgbaStr(cyan, 0.85 * a);
          ctx.lineWidth = 2 * a + 0.4;
          ctx.beginPath();
          ctx.arc(f.x, f.y, 5 + 15 * e, 0, Math.PI * 2);
          ctx.stroke();
          // 十字星芒
          const L = s * 1.15 * Math.sin(Math.min(1, p * 1.3) * Math.PI);
          if (L > 1) {
            ctx.strokeStyle = rgbaStr(pal.core, a);
            ctx.lineWidth = 2 * a + 0.4;
            ctx.beginPath();
            ctx.moveTo(f.x - L, f.y);
            ctx.lineTo(f.x + L, f.y);
            ctx.moveTo(f.x, f.y - L);
            ctx.lineTo(f.x, f.y + L);
            ctx.stroke();
          }
        } else if (f.type === "wind_claw") {
          // 疾风镰鼬：青白色弧形风刃抓痕（3 道并行弯弧迅速划过并淡出）
          ctx.globalCompositeOperation = "lighter";
          const sweep = Math.min(1, p / 0.42);
          const s = f.size;
          this._drawGlow(ctx, pal.glow, f.x, f.y, s * 1.15, 0.52 * a);
          const offsets = [
            { ox: -7, oy: -8, scale: 0.92 },
            { ox: 0, oy: 0, scale: 1.08 },
            { ox: 7, oy: 8, scale: 0.9 },
          ];
          const startAng = -0.95;
          const endAng = startAng + 1.85 * easeOutCubic(sweep);
          for (const o of offsets) {
            const rad = s * o.scale * (0.85 + 0.2 * e);
            const cx = f.x + o.ox + rad * 0.45;
            const cy = f.y + o.oy;
            // 青色外风芒
            ctx.strokeStyle = rgbaStr(pal.glow, 0.78 * a);
            ctx.lineWidth = (f.charge ? 6 : 4.5) * a + 0.5;
            ctx.beginPath();
            ctx.arc(cx, cy, rad, Math.PI - endAng, Math.PI - startAng);
            ctx.stroke();
            // 青白锋锐刃芯
            ctx.strokeStyle = rgbaStr(pal.core, a);
            ctx.lineWidth = (f.charge ? 2.4 : 1.8) * a + 0.3;
            ctx.beginPath();
            ctx.arc(cx, cy, rad, Math.PI - endAng, Math.PI - startAng);
            ctx.stroke();
          }
          if (f.charge) {
            // 冲锋首击额外横向疾风裂痕
            const L = s * (0.9 + 0.5 * e);
            ctx.strokeStyle = rgbaStr(pal.core, 0.9 * a);
            ctx.lineWidth = 2.6 * a + 0.4;
            ctx.beginPath();
            ctx.moveTo(f.x + L * 0.7, f.y - L * 0.55);
            ctx.lineTo(f.x - L * 0.7, f.y + L * 0.55);
            ctx.stroke();
          }
        } else if (f.type === "shadow_swipe") {
          // 影傀儡/小影灵：暗影弧形爪击
          const rad = f.size * (0.8 + 0.25 * e);
          ctx.globalCompositeOperation = "source-over";
          ctx.strokeStyle = `rgba(30, 27, 75, ${(0.85 * a).toFixed(3)})`;
          ctx.lineWidth = 6 * a + 1;
          ctx.beginPath();
          ctx.arc(f.x + rad * 0.38, f.y, rad, Math.PI - 0.95, Math.PI + 0.95);
          ctx.stroke();
          ctx.globalCompositeOperation = "lighter";
          ctx.strokeStyle = rgbaStr(pal.core, 0.85 * a);
          ctx.lineWidth = 2 * a + 0.3;
          ctx.beginPath();
          ctx.arc(f.x + rad * 0.38, f.y, rad * 0.92, Math.PI - 0.85, Math.PI + 0.85);
          ctx.stroke();
        } else if (f.type === "boss_club_smash") {
          // 鬼王·夜叉：狼牙棒蓄力下砸（蓄力暗红金光 -> 弧形重击残影与铁棒下挥 -> 命中红黑冲击波与裂纹火星）
          const px = f.pivotX;
          const py = f.pivotY;
          const ix = f.impactX;
          const iy = f.impactY;
          const gy = f.groundY;
          const swingR = f.enraged ? 78 : 70;
          const startAng = -0.45; // 右上方蓄力高举位
          const endAng = -Math.PI * 1.07; // 左下方重砸命中位

          // 1) 蓄力段（p: 0 ~ 0.34）：狼牙棒高举，尖端泛起暗红金光脉冲 + 十字星芒
          if (p < 0.38) {
            const cp = Math.min(1, p / 0.3);
            const cFade = p < 0.28 ? easeOutCubic(cp) : Math.max(0, 1 - (p - 0.28) / 0.1);
            const tipAng = startAng + (1 - cp) * 0.18;
            const tipX = px + Math.cos(tipAng) * (swingR * 0.88);
            const tipY = py + Math.sin(tipAng) * (swingR * 0.88);
            ctx.globalCompositeOperation = "lighter";
            this._drawGlow(ctx, pal.main, tipX, tipY, (28 + 18 * cp) * (f.enraged ? 1.15 : 1), 0.72 * cFade);
            this._drawGlow(ctx, pal.glow, tipX, tipY, 16 + 10 * cp, 0.92 * cFade);
            // 暗红蓄力收缩环
            ctx.strokeStyle = rgbaStr(pal.glow, 0.88 * cFade);
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.arc(tipX, tipY, Math.max(4, 24 * (1 - cp * 0.72)), 0, Math.PI * 2);
            ctx.stroke();
            // 金红十字闪芒
            const starL = (10 + 14 * cp) * cFade;
            ctx.strokeStyle = rgbaStr(pal.core, 0.95 * cFade);
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(tipX - starL, tipY);
            ctx.lineTo(tipX + starL, tipY);
            ctx.moveTo(tipX, tipY - starL);
            ctx.lineTo(tipX, tipY + starL);
            ctx.stroke();
          }

          // 2) 挥击段（p: 0.22 ~ 0.86）：半透明暗红弧形重击残影 / 刀光轨迹 + 狼牙棒虚影
          if (p >= 0.22 && p < 0.88) {
            const sp = Math.min(1, (p - 0.22) / 0.28);
            const easeS = easeOutCubic(sp);
            const curAng = startAng + (endAng - startAng) * easeS;
            const trailTail = startAng + (endAng - startAng) * Math.max(0, easeS - 0.72);
            const smearA = p < 0.5 ? 1 : Math.max(0, 1 - (p - 0.5) / 0.38);

            // 外层暗黑红重击拖尾残影
            ctx.globalCompositeOperation = "source-over";
            ctx.strokeStyle = `rgba(38, 6, 14, ${(0.68 * smearA).toFixed(3)})`;
            ctx.lineWidth = (f.enraged ? 30 : 25) * smearA + 2;
            ctx.beginPath();
            ctx.arc(px, py, swingR * 0.94, trailTail, curAng, true);
            ctx.stroke();

            // 中层半透明暗红弧形重击扇面轨迹
            ctx.globalCompositeOperation = "lighter";
            ctx.strokeStyle = rgbaStr(pal.main, 0.68 * smearA);
            ctx.lineWidth = (f.enraged ? 24 : 19) * smearA + 1.5;
            ctx.beginPath();
            ctx.arc(px, py, swingR, trailTail, curAng, true);
            ctx.stroke();

            // 内侧暗金高速锋芒轨迹
            ctx.strokeStyle = rgbaStr(pal.glow, 0.82 * smearA);
            ctx.lineWidth = (f.enraged ? 9 : 7) * smearA + 0.8;
            ctx.beginPath();
            ctx.arc(px, py, swingR * 1.06, trailTail + (curAng - trailTail) * 0.22, curAng, true);
            ctx.stroke();

            // 最前沿赤白高光弧线
            ctx.strokeStyle = rgbaStr(pal.core, 0.92 * smearA);
            ctx.lineWidth = 3.2 * smearA + 0.5;
            ctx.beginPath();
            ctx.arc(px, py, swingR * 1.1, trailTail + (curAng - trailTail) * 0.45, curAng, true);
            ctx.stroke();

            // 沿挥击路径绘制狼牙棒重锤矢量剪影（挥击瞬间极具力量感）
            if (p < 0.62) {
              const clubA = p < 0.48 ? 0.92 : Math.max(0, 1 - (p - 0.48) / 0.14);
              ctx.save();
              ctx.globalCompositeOperation = "source-over";
              ctx.globalAlpha = clubA;
              ctx.translate(px, py);
              ctx.rotate(curAng);
              // 铁木柄
              ctx.strokeStyle = "#3f1d1d";
              ctx.lineWidth = 4.5;
              ctx.beginPath();
              ctx.moveTo(8, 0);
              ctx.lineTo(swingR * 0.48, 0);
              ctx.stroke();
              // 粗重乌铁棒身（前端加粗）
              ctx.fillStyle = f.enraged ? "#3b0a14" : "#1f1924";
              ctx.strokeStyle = "#f59e0b";
              ctx.lineWidth = 1.6;
              ctx.beginPath();
              ctx.moveTo(swingR * 0.44, -4.5);
              ctx.lineTo(swingR * 1.06, -9.5);
              ctx.quadraticCurveTo(swingR * 1.16, 0, swingR * 1.06, 9.5);
              ctx.lineTo(swingR * 0.44, 4.5);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
              // 狼牙金属钉刺（上下排）
              ctx.fillStyle = "#fde68a";
              for (const frac of [0.58, 0.74, 0.9]) {
                const sx = swingR * frac;
                const halfW = 5 + (frac - 0.44) * 8;
                ctx.beginPath();
                ctx.moveTo(sx - 2.4, -halfW);
                ctx.lineTo(sx, -halfW - 5.5);
                ctx.lineTo(sx + 2.4, -halfW);
                ctx.moveTo(sx - 2.4, halfW);
                ctx.lineTo(sx, halfW + 5.5);
                ctx.lineTo(sx + 2.4, halfW);
                ctx.fill();
              }
              ctx.restore();
            }
          }

          // 3) 命中重砸反馈（p: 0.36 ~ 1.0）：红黑地面冲击波 + 暗红裂纹 + 火星射线
          if (p >= 0.36) {
            const ip = (p - 0.36) / 0.64;
            const ie = easeOutCubic(ip);
            const ia = Math.max(0, 1 - ip);

            // 地面红黑扁平冲击波环
            ctx.save();
            ctx.globalCompositeOperation = "source-over";
            ctx.translate(ix, gy);
            ctx.scale(1, 0.36);
            ctx.fillStyle = `rgba(22, 4, 10, ${(0.58 * ia).toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(0, 0, 14 + (f.enraged ? 48 : 38) * ie, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = `rgba(185, 28, 28, ${(0.9 * ia).toFixed(3)})`;
            ctx.lineWidth = 7 * ia + 1.2;
            ctx.beginPath();
            ctx.arc(0, 0, 12 + (f.enraged ? 56 : 44) * ie, 0, Math.PI * 2);
            ctx.stroke();
            ctx.globalCompositeOperation = "lighter";
            ctx.strokeStyle = rgbaStr(pal.glow, 0.9 * ia);
            ctx.lineWidth = 3 * ia + 0.5;
            ctx.beginPath();
            ctx.arc(0, 0, 8 + (f.enraged ? 42 : 34) * ie, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();

            // 砸击中心红金爆闪 + 放射冲击射线
            ctx.globalCompositeOperation = "lighter";
            this._drawGlow(ctx, pal.main, ix, iy, (34 + 30 * ie) * (f.enraged ? 1.15 : 1), 0.82 * ia);
            this._drawGlow(ctx, pal.glow, ix, iy, 18 + 18 * ie, 0.92 * ia);
            if (Array.isArray(f.rays)) {
              for (const ray of f.rays) {
                const ang = ray.a || 0;
                const len = ray.len || 1;
                const r0 = 6 + 10 * ie;
                const r1 = (20 + 28 * ie) * len;
                ctx.strokeStyle = rgbaStr(len > 0.92 ? pal.glow : pal.main, 0.88 * ia);
                ctx.lineWidth = (len > 0.92 ? 2.6 : 1.8) * ia + 0.5;
                ctx.beginPath();
                ctx.moveTo(ix + Math.cos(ang) * r0, iy + Math.sin(ang) * r0);
                ctx.lineTo(ix + Math.cos(ang) * r1, iy + Math.sin(ang) * r1);
                ctx.stroke();
              }
            }
          }
        } else if (f.type === "boss_wave") {
          // 鬼王·夜叉：横向贯穿整条路径的赤红/暗金妖气冲击波/刀光（纯视觉演出）
          ctx.globalCompositeOperation = "lighter";
          const headP = easeOutCubic(Math.min(1, p * 1.45));
          const headX = f.x0 + (f.x1 - f.x0) * headP;
          const beamW = Math.max(24, f.x0 - headX);
          const bandH = f.enraged ? 34 : 26;
          const fade = p < 0.25 ? 1 : Math.max(0, 1 - (p - 0.25) / 0.75);

          // 1) 横贯整路赤红妖气冲击带
          const g = ctx.createLinearGradient(headX, 0, f.x0, 0);
          g.addColorStop(0, rgbaStr(pal.main, 0.85 * fade));
          g.addColorStop(0.45, rgbaStr(pal.main, 0.45 * fade));
          g.addColorStop(1, rgbaStr(pal.main, 0));
          ctx.fillStyle = g;
          ctx.fillRect(headX, f.y - bandH * 0.5, beamW, bandH);

          // 2) 暗金+赤白贯穿刀光中轴线
          const gCore = ctx.createLinearGradient(headX, 0, f.x0, 0);
          gCore.addColorStop(0, rgbaStr(pal.core, 0.95 * fade));
          gCore.addColorStop(0.35, rgbaStr(pal.glow, 0.82 * fade));
          gCore.addColorStop(1, rgbaStr(pal.glow, 0));
          ctx.strokeStyle = gCore;
          ctx.lineWidth = (f.enraged ? 6 : 4.5) * fade + 0.6;
          ctx.beginPath();
          ctx.moveTo(headX, f.y);
          ctx.lineTo(f.x0, f.y);
          ctx.stroke();

          // 3) 上下翻涌妖气边缘线
          ctx.strokeStyle = rgbaStr(pal.glow, 0.65 * fade);
          ctx.lineWidth = 2 * fade + 0.4;
          for (const k of [-1, 1]) {
            ctx.beginPath();
            const segs = 10;
            for (let i = 0; i <= segs; i++) {
              const fr = i / segs;
              const wx = headX + beamW * fr;
              const wy = f.y + k * (bandH * 0.42 + Math.sin(fr * 10 - this.fxTime * 28 + k) * 4.5);
              if (i === 0) ctx.moveTo(wx, wy);
              else ctx.lineTo(wx, wy);
            }
            ctx.stroke();
          }

          // 4) 前导赤红/暗金月牙刀波
          const arcR = f.enraged ? 40 : 32;
          this._drawGlow(ctx, pal.main, headX, f.y, arcR * 1.45, 0.85 * fade);
          this._drawGlow(ctx, pal.glow, headX + 4, f.y, arcR * 0.85, 0.7 * fade);
          ctx.strokeStyle = rgbaStr(pal.main, 0.95 * fade);
          ctx.lineWidth = 8 * fade + 1;
          ctx.beginPath();
          ctx.arc(headX + arcR * 0.52, f.y, arcR, Math.PI - 1.05, Math.PI + 1.05);
          ctx.stroke();
          ctx.strokeStyle = rgbaStr(pal.glow, 0.95 * fade);
          ctx.lineWidth = 4 * fade + 0.6;
          ctx.beginPath();
          ctx.arc(headX + arcR * 0.52, f.y, arcR * 0.92, Math.PI - 0.95, Math.PI + 0.95);
          ctx.stroke();
          ctx.strokeStyle = rgbaStr(pal.core, fade);
          ctx.lineWidth = 2 * fade + 0.4;
          ctx.beginPath();
          ctx.arc(headX + arcR * 0.52, f.y, arcR * 0.86, Math.PI - 0.85, Math.PI + 0.85);
          ctx.stroke();
        } else if (f.type === "enrage_ring") {
          // 鬼王进入半血狂暴瞬间的赤红爆发光环
          ctx.globalCompositeOperation = "lighter";
          this._drawGlow(ctx, pal.main, f.x, f.y, 44 + 42 * e, 0.78 * a);
          ctx.strokeStyle = rgbaStr(pal.main, 0.95 * a);
          ctx.lineWidth = 5 * a + 0.6;
          ctx.beginPath();
          ctx.arc(f.x, f.y, 18 + 58 * e, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = rgbaStr(pal.glow, 0.85 * a);
          ctx.lineWidth = 2.4 * a + 0.4;
          ctx.beginPath();
          ctx.arc(f.x, f.y, 12 + 42 * e, 0, Math.PI * 2);
          ctx.stroke();
          ctx.save();
          ctx.translate(f.x, f.footY);
          ctx.scale(1, 0.36);
          ctx.strokeStyle = rgbaStr(pal.main, 0.9 * a);
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(0, 0, 24 + 54 * e, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        } else if (f.type === "barrier_crack") {
          // 左侧结界受击：暗红/金白闪光爆发 + 放射状发光琉璃裂纹（约 0.6s 淡出销毁）
          ctx.globalCompositeOperation = "lighter";
          // 1) 撞击瞬间暗红 / 金白闪光 + 沿结界线纵裂光带
          if (p < 0.45) {
            const fp = p / 0.45;
            const fa = 1 - fp;
            this._drawGlow(ctx, pal.main, f.x, f.y, 42 + 34 * easeOutCubic(fp), 0.9 * fa);
            this._drawGlow(ctx, pal.core, f.x, f.y, 20 + 18 * easeOutCubic(fp), 0.95 * fa);
            const streakH = 56 + 44 * easeOutCubic(fp);
            const gLine = ctx.createLinearGradient(0, f.y - streakH, 0, f.y + streakH);
            gLine.addColorStop(0, "rgba(225, 29, 72, 0)");
            gLine.addColorStop(0.5, `rgba(254, 243, 199, ${(0.95 * fa).toFixed(3)})`);
            gLine.addColorStop(1, "rgba(225, 29, 72, 0)");
            ctx.strokeStyle = gLine;
            ctx.lineWidth = 7 * fa + 1;
            ctx.beginPath();
            ctx.moveTo(f.x, f.y - streakH);
            ctx.lineTo(f.x, f.y + streakH);
            ctx.stroke();
          }

          // 2) 放射状发光裂纹线（前 0.09s 迅速龟裂展开，0.21s~0.6s 平滑淡出）
          const grow = easeOutCubic(Math.min(1, p / 0.15));
          const crackA = p < 0.35 ? 1 : Math.max(0, 1 - (p - 0.35) / 0.65);
          const strokeCracks = (color, width) => {
            ctx.strokeStyle = color;
            ctx.lineWidth = width;
            ctx.beginPath();
            for (const b of f.branches) {
              const p1 = b.pts[0];
              const p2 = b.pts[1];
              const p3 = b.pts[2];
              ctx.moveTo(f.x, f.y);
              ctx.lineTo(f.x + p1.x * grow, f.y + p1.y * grow);
              ctx.lineTo(f.x + p2.x * grow, f.y + p2.y * grow);
              ctx.lineTo(f.x + p3.x * grow, f.y + p3.y * grow);
              if (b.fork) {
                ctx.moveTo(f.x + p1.x * grow, f.y + p1.y * grow);
                ctx.lineTo(f.x + b.fork.x * grow, f.y + b.fork.y * grow);
              }
            }
            ctx.stroke();
          };
          strokeCracks(`rgba(225, 29, 72, ${(0.82 * crackA).toFixed(3)})`, 5.4);
          strokeCracks(`rgba(251, 191, 36, ${(0.9 * crackA).toFixed(3)})`, 2.5);
          strokeCracks(`rgba(255, 251, 235, ${crackA.toFixed(3)})`, 1.2);

          // 3) 飞溅琉璃碎片微光
          if (p < 0.68) {
            const sp = p / 0.68;
            const sa = 1 - sp;
            const sd = easeOutCubic(sp);
            for (const sh of f.shards) {
              const sx = f.x + Math.cos(sh.ang) * sh.dist * sd;
              const sy = f.y + Math.sin(sh.ang) * sh.dist * sd;
              this._drawShard(ctx, sx, sy, sh.size * (1 - sp * 0.45), sh.rot + sp * 3.5, `rgba(254, 243, 199, ${(0.9 * sa).toFixed(3)})`);
            }
          }
        }
      }
      ctx.restore();
    }

    // 伤害飘字：弹出放大 -> 回落 -> 向上飘 0.55s 并淡出
    _drawDamageTexts(ctx) {
      if (!this.dmgTexts.length) return;
      ctx.save();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineJoin = "round";
      for (const d of this.dmgTexts) {
        const p = Math.min(1, d.age / d.dur);
        const y = d.y - easeOutCubic(p) * d.rise;
        let s;
        if (p < 0.12) s = 0.55 + (p / 0.12) * 0.75;
        else if (p < 0.26) s = 1.3 - ((p - 0.12) / 0.14) * 0.3;
        else s = 1;
        ctx.globalAlpha = p < 0.55 ? 1 : Math.max(0, 1 - (p - 0.55) / 0.45);
        ctx.save();
        ctx.translate(d.x, y);
        ctx.scale(s, s);
        ctx.font = `900 ${d.size}px ${DMG_FONT}`;
        ctx.lineWidth = d.size >= 16 ? 4 : 3;
        ctx.strokeStyle = "rgba(10, 6, 14, 0.9)";
        ctx.strokeText(d.text, 0, 0);
        if (d.fill.length > 1) {
          const g = ctx.createLinearGradient(0, -d.size / 2, 0, d.size / 2);
          d.fill.forEach((c, i) => g.addColorStop(i / (d.fill.length - 1), c));
          ctx.fillStyle = g;
        } else {
          ctx.fillStyle = d.fill[0];
        }
        ctx.fillText(d.text, 0, 0);
        if (d.label) {
          ctx.font = `bold 9px ${DMG_FONT}`;
          ctx.lineWidth = 2.5;
          ctx.strokeText(d.label, 0, -d.size * 0.85);
          ctx.fillStyle = d.fill[d.fill.length - 1];
          ctx.fillText(d.label, 0, -d.size * 0.85);
        }
        ctx.restore();
      }
      ctx.restore();
    }

    _toast(msg, isError) {
      if (this.cb.onToast) this.cb.onToast(msg, isError);
    }

    _syncHud() {
      document.getElementById("hudLevelName").textContent = this.levelCfg.name;
      const firstSpawn = this.waveSpawns.length ? this.waveSpawns[0].time : 0;
      const prepLeft =
        this.currentWaveIdx === 0 && this.waveTimer < firstSpawn
          ? Math.ceil(firstSpawn - this.waveTimer)
          : 0;
      let waveLabel =
        this.mode === "story"
          ? `第 ${Math.min(this.currentWaveIdx + 1, this.levelCfg.waves.length)} / ${this.levelCfg.waves.length} 波`
          : `无尽第 ${this.currentWaveIdx + 1} 波（已守 ${this.wavesCleared} 波）`;
      if (prepLeft > 0) {
        waveLabel += ` · 备战 ${prepLeft}s`;
      }
      document.getElementById("hudWaveText").textContent = waveLabel;
      document.getElementById("hudEnergy").textContent = String(Math.floor(this.energy));
      document.getElementById("hudLives").textContent = `${this.lives} / ${this.maxLives}`;
      document.getElementById("hudKills").textContent = String(this.kills);
      document.getElementById("hudBuffs").textContent = this.buffs.pickedIcons.slice(-6).join("");
    }

    /**
     * 仅在开局创建一次底部式神卡牌 DOM（避免高频 innerHTML 重建导致点击丢事件！）
     */
    _initDeckDom() {
      const container = document.getElementById("battleDeck");
      if (!container) return;
      container.innerHTML = "";
      this.deckCardEls = {};

      this.unlockedUnits.forEach((uid) => {
        const cfg = global.GameData.getUnit(uid);
        const meta = (this.profile.units && this.profile.units[uid]) || { level: 1, star: 1 };
        const st = global.GameData.computeUnitStats(uid, meta, 1);

        const card = document.createElement("div");
        card.className = "deck-card";
        card.dataset.unitId = uid;
        card.innerHTML = `
          <img src="${cfg.portrait}" alt="${cfg.name}" />
          <div class="deck-card-name">${cfg.name} · ${cfg.roleLabel}</div>
          <div class="deck-card-cost">✨ ${st.cost}</div>
          <div class="deck-cd-mask hidden"></div>
        `;
        card.addEventListener("click", (e) => {
          e.stopPropagation();
          this.selectCard(uid);
        });
        // 鼠标悬停角色卡满 0.5 秒后自动在上方弹出该角色详细数值表
        card.addEventListener("mouseenter", () => {
          this._clearCardHoverTimer();
          if (this._tooltipUnitId && this._tooltipUnitId !== uid) {
            this._hideDeckTooltip();
          }
          this._cardHoverTimer = setTimeout(() => {
            if (!this.running || this.finished) return;
            this._showDeckTooltip(uid);
          }, 500);
        });
        card.addEventListener("mouseleave", (e) => {
          this._clearCardHoverTimer();
          if (this._tooltipUnitId === uid) {
            if (!this._isPointInCardOrTooltip(e.clientX, e.clientY, uid)) {
              this._hideDeckTooltip();
            }
          }
        });
        container.appendChild(card);
        this.deckCardEls[uid] = {
          card,
          costEl: card.querySelector(".deck-card-cost"),
          cdMask: card.querySelector(".deck-cd-mask"),
        };
      });
    }

    _clearCardHoverTimer() {
      if (this._cardHoverTimer) {
        clearTimeout(this._cardHoverTimer);
        this._cardHoverTimer = null;
      }
    }

    _isPointInCardOrTooltip(clientX, clientY, unitId) {
      const refs = this.deckCardEls && this.deckCardEls[unitId];
      const tip = document.getElementById("deckStatTooltip");
      if (!refs || !refs.card) return false;

      const cRect = refs.card.getBoundingClientRect();
      const pad = 2;
      const inCard =
        clientX >= cRect.left - pad &&
        clientX <= cRect.right + pad &&
        clientY >= cRect.top - pad &&
        clientY <= cRect.bottom + pad;
      if (inCard) return true;

      if (tip && !tip.classList.contains("hidden")) {
        const tRect = tip.getBoundingClientRect();
        const inTip =
          clientX >= tRect.left - pad &&
          clientX <= tRect.right + pad &&
          clientY >= tRect.top - pad &&
          clientY <= tRect.bottom + pad;
        if (inTip) return true;

        // 卡片顶边与数值表底边正对重叠区的窄过渡桥（约 10px），允许鼠标从卡片垂直移入数值表查看，左右移出则立即关闭
        const bridgeLeft = Math.max(cRect.left, tRect.left);
        const bridgeRight = Math.min(cRect.right, tRect.right);
        const inBridge =
          bridgeLeft <= bridgeRight &&
          clientX >= bridgeLeft &&
          clientX <= bridgeRight &&
          clientY >= tRect.bottom - 2 &&
          clientY <= cRect.top + 2;
        if (inBridge) return true;
      }
      return false;
    }

    _showDeckTooltip(unitId) {
      const tip = document.getElementById("deckStatTooltip");
      const bar = document.getElementById("battleDeckBar");
      const refs = this.deckCardEls && this.deckCardEls[unitId];
      if (!tip || !bar || !refs) return;

      const cfg = global.GameData.getUnit(unitId);
      if (!cfg) return;
      const meta = (this.profile && this.profile.units && this.profile.units[unitId]) || {
        level: 1,
        star: 1,
      };
      const st = global.GameData.computeUnitStats(unitId, meta, 1, {
        atkMult: this.buffs.atkMult,
        hpMult: this.buffs.hpMult,
        speedMult: this.buffs.speedMult,
        upgradeDiscount: this.buffs.upgradeDiscount,
      });

      const roleFullMap = {
        producer: "产费辅助（灵力供给）",
        tank: "近战阻挡坦克",
        ranger: "远程高频单体",
        control: "远程减速控场",
        aoe: "范围破甲群伤",
      };
      const roleFull = roleFullMap[cfg.role] || cfg.roleLabel;
      const atkSpeedText =
        cfg.role === "producer"
          ? `每 ${st.interval.toFixed(2)}s 产出`
          : `${(1 / st.interval).toFixed(2)} 次/秒（${st.interval.toFixed(2)}s）`;
      const atkLabel = cfg.role === "producer" ? "每次聚灵" : "攻击力";
      const atkVal = cfg.role === "producer" ? `+${st.energyProduce} 灵力` : `${st.atk}`;

      const extraParts = [];
      if (cfg.role === "producer") {
        extraParts.push("首产 1.5s 快速触发");
      } else {
        extraParts.push(cfg.range >= 1.5 ? `射程：远程 ${cfg.range} 格` : `射程：近战 ${cfg.range} 格`);
      }
      if (st.armor > 0) extraParts.push(`护甲减伤：${st.armor}`);
      if (st.slowFactor > 0) extraParts.push(`减速：${Math.round(st.slowFactor * 100)}%（${st.slowDuration}s）`);
      if (st.armorBreak > 0) extraParts.push(`破甲：-${st.armorBreak}（范围 ${st.splashRadius.toFixed(2)} 格）`);

      const starInfo = cfg.stars && cfg.stars[String(meta.star)];
      const passiveLine = starInfo ? `<b>${"★".repeat(meta.star)} ${starInfo.name}</b>：${starInfo.desc}` : "";

      tip.innerHTML = `
        <div class="dst-head">
          <div class="dst-title-group">
            <strong>${cfg.name} · ${cfg.title}</strong>
            <span>Lv.${meta.level}　${"★".repeat(meta.star)}　部署费 ✨${st.cost}　冷却 ${st.cooldown}s</span>
          </div>
          <span class="dst-role-tag">${cfg.roleLabel}</span>
        </div>
        <div class="dst-grid">
          <div class="dst-cell"><span>职位定位</span><strong>${roleFull}</strong></div>
          <div class="dst-cell"><span>生命值</span><strong>❤️ ${st.maxHp}</strong></div>
          <div class="dst-cell"><span>${atkLabel}</span><strong>${cfg.role === "producer" ? "✨" : "⚔️"} ${atkVal}</strong></div>
          <div class="dst-cell"><span>${cfg.role === "producer" ? "聚灵频率" : "攻击速度"}</span><strong>${atkSpeedText}</strong></div>
        </div>
        <div class="dst-extra">
          <div>${extraParts.join("　·　")}</div>
          ${passiveLine ? `<div style="margin-top:3px">${passiveLine}</div>` : ""}
        </div>
      `;

      // 将数值表水平对齐在对应角色卡正上方，并防左右越界
      const barRect = bar.getBoundingClientRect();
      const cardRect = refs.card.getBoundingClientRect();
      const cardCenterX = cardRect.left - barRect.left + cardRect.width / 2;
      const tipW = 282;
      const clampedLeft = Math.max(8, Math.min(barRect.width - tipW - 8, cardCenterX - tipW / 2));
      const caretX = Math.max(18, Math.min(tipW - 18, cardCenterX - clampedLeft));

      tip.style.left = `${clampedLeft}px`;
      tip.style.setProperty("--caret-x", `${caretX}px`);
      tip.setAttribute("aria-hidden", "false");
      tip.classList.remove("hidden");
      this._tooltipUnitId = unitId;
    }

    _hideDeckTooltip() {
      this._clearCardHoverTimer();
      this._tooltipUnitId = null;
      const tip = document.getElementById("deckStatTooltip");
      if (tip) {
        tip.setAttribute("aria-hidden", "true");
        tip.classList.add("hidden");
      }
    }

    _syncDeckUI() {
      if (!this.deckCardEls) return;
      this.unlockedUnits.forEach((uid) => {
        const refs = this.deckCardEls[uid];
        if (!refs) return;
        const meta = (this.profile.units && this.profile.units[uid]) || { level: 1, star: 1 };
        const st = global.GameData.computeUnitStats(uid, meta, 1);
        const cd = this.cardCooldowns[uid] || 0;
        const cantAfford = this.energy < st.cost;

        refs.costEl.textContent = `✨ ${st.cost}`;
        refs.card.classList.toggle("selected", this.selectedCardId === uid);
        refs.card.classList.toggle("disabled", cd > 0 || cantAfford);

        if (cd > 0) {
          refs.cdMask.classList.remove("hidden");
          refs.cdMask.style.height = `${Math.min(100, (cd / st.cooldown) * 100)}%`;
          refs.cdMask.textContent = `${cd.toFixed(1)}s`;
        } else {
          refs.cdMask.classList.add("hidden");
          refs.cdMask.textContent = "";
        }
      });

      const shovelBtn = document.getElementById("btnShovelMode");
      if (shovelBtn) shovelBtn.classList.toggle("active", this.shovelMode);
    }

    render() {
      const ctx = this.ctx;
      ctx.save();
      const barrierShakeNow =
        this.barrierShakeT > 0 && this.barrierShakeDur > 0
          ? this.barrierShakeAmp * Math.pow(this.barrierShakeT / this.barrierShakeDur, 1.7)
          : 0;
      const shakeAmp = Math.max(this.screenShake * 0.5, barrierShakeNow);
      if (shakeAmp > 0.05) {
        ctx.translate(
          (Math.random() * 2 - 1) * shakeAmp,
          (Math.random() * 2 - 1) * shakeAmp
        );
      }

      // 1. 神社夜色背景
      const bgImg = global.GameData.images["assets/bg/shrine_night.webp"];
      if (bgImg) {
        ctx.drawImage(bgImg, 0, 0, CANVAS_W, CANVAS_H);
        ctx.fillStyle = "rgba(8, 11, 24, 0.34)";
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      } else {
        ctx.fillStyle = "#10152a";
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      }

      // 2. 左侧防线警示线 & 结界受击红光脉冲 & 5×9 青石板战盘网格
      ctx.strokeStyle = "rgba(239, 68, 68, 0.55)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(GRID_X - 4, GRID_Y);
      ctx.lineTo(GRID_X - 4, GRID_Y + ROWS * CELL_H);
      ctx.stroke();

      if (this.barrierPulseT > 0 && this.barrierPulseDur > 0) {
        const bp = 1 - this.barrierPulseT / this.barrierPulseDur;
        const ba = Math.pow(1 - bp, 1.4);
        ctx.save();
        // 左侧结界红光边缘冲刷
        const wash = ctx.createLinearGradient(0, 0, GRID_X + 42, 0);
        wash.addColorStop(0, `rgba(185, 28, 28, ${(0.38 * ba).toFixed(3)})`);
        wash.addColorStop(0.65, `rgba(225, 29, 72, ${(0.24 * ba).toFixed(3)})`);
        wash.addColorStop(1, "rgba(225, 29, 72, 0)");
        ctx.fillStyle = wash;
        ctx.fillRect(0, GRID_Y - 12, GRID_X + 42, ROWS * CELL_H + 24);

        // 结界防线暗红 / 金白双层高亮脉冲
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = `rgba(225, 29, 72, ${(0.95 * ba).toFixed(3)})`;
        ctx.lineWidth = 10 * ba + 2;
        ctx.beginPath();
        ctx.moveTo(GRID_X - 4, GRID_Y);
        ctx.lineTo(GRID_X - 4, GRID_Y + ROWS * CELL_H);
        ctx.stroke();

        ctx.strokeStyle = `rgba(254, 243, 199, ${(0.92 * ba).toFixed(3)})`;
        ctx.lineWidth = 3 * ba + 0.8;
        ctx.beginPath();
        ctx.moveTo(GRID_X - 4, GRID_Y);
        ctx.lineTo(GRID_X - 4, GRID_Y + ROWS * CELL_H);
        ctx.stroke();
        ctx.restore();
      }

      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const x = GRID_X + c * CELL_W;
          const y = GRID_Y + r * CELL_H;
          const t = this.tileMap[`${r},${c}`];

          ctx.fillStyle = (r + c) % 2 === 0 ? "rgba(15, 21, 42, 0.42)" : "rgba(22, 30, 56, 0.35)";
          ctx.fillRect(x + 2, y + 2, CELL_W - 4, CELL_H - 4);

          if (t === "atk_boost") {
            const isPreDeploy = !!this.selectedCardId;
            const isHoveredRune = !!(this.hoverCell && this.hoverCell.row === r && this.hoverCell.col === c);
            const runeWave = 0.5 + 0.5 * Math.sin(this.fxTime * 3.8 + (r + c) * 0.85);
            const rcx = x + CELL_W / 2;
            const rcy = y + CELL_H / 2;

            if (isPreDeploy || isHoveredRune) {
              // 预部署态或鼠标悬停灵纹格：柔和金色呼吸光晕（0.25~0.45）与脉冲微光边框
              const glowAlpha = isHoveredRune
                ? 0.3 + 0.15 * runeWave
                : 0.25 + 0.16 * runeWave;
              ctx.save();
              const tileGrad = ctx.createRadialGradient(rcx, rcy, 6, rcx, rcy, CELL_W * 0.62);
              tileGrad.addColorStop(0, `rgba(255, 224, 122, ${(glowAlpha * 1.05).toFixed(3)})`);
              tileGrad.addColorStop(0.65, `rgba(255, 210, 90, ${(glowAlpha * 0.72).toFixed(3)})`);
              tileGrad.addColorStop(1, `rgba(245, 180, 60, ${(glowAlpha * 0.35).toFixed(3)})`);
              ctx.fillStyle = tileGrad;
              ctx.fillRect(x + 2, y + 2, CELL_W - 4, CELL_H - 4);

              ctx.shadowColor = "rgba(255, 210, 90, 0.9)";
              ctx.shadowBlur = 8 + 10 * runeWave;
              ctx.strokeStyle = `rgba(255, 224, 128, ${(0.68 + 0.28 * runeWave).toFixed(3)})`;
              ctx.lineWidth = isHoveredRune ? 2.2 : 1.7;
              ctx.strokeRect(x + 3, y + 3, CELL_W - 6, CELL_H - 6);

              // 内圈旋转金色灵纹环
              ctx.strokeStyle = `rgba(255, 228, 140, ${(0.78 + 0.2 * runeWave).toFixed(3)})`;
              ctx.lineWidth = 1.6;
              ctx.beginPath();
              ctx.arc(rcx, rcy, 26 + 1.5 * runeWave, 0, Math.PI * 2);
              ctx.stroke();

              ctx.setLineDash([5, 4]);
              ctx.lineDashOffset = -this.fxTime * 14;
              ctx.strokeStyle = `rgba(255, 245, 200, ${(0.55 + 0.3 * runeWave).toFixed(3)})`;
              ctx.lineWidth = 1.1;
              ctx.beginPath();
              ctx.arc(rcx, rcy, 19, 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();

              ctx.fillStyle = "#fff4c2";
              ctx.font = "bold 10.5px sans-serif";
              ctx.textAlign = "center";
              ctx.fillText("灵纹 攻+25%", rcx, y + 13);
            } else {
              // 常驻柔和灵纹微光
              ctx.fillStyle = `rgba(245, 196, 81, ${(0.16 + 0.05 * runeWave).toFixed(3)})`;
              ctx.fillRect(x + 2, y + 2, CELL_W - 4, CELL_H - 4);
              ctx.strokeStyle = `rgba(245, 196, 81, ${(0.65 + 0.14 * runeWave).toFixed(3)})`;
              ctx.lineWidth = 1.5;
              ctx.beginPath();
              ctx.arc(rcx, rcy, 26, 0, Math.PI * 2);
              ctx.stroke();
              ctx.fillStyle = "rgba(253, 230, 138, 0.85)";
              ctx.font = "bold 10px sans-serif";
              ctx.textAlign = "center";
              ctx.fillText("灵纹 攻+25%", rcx, y + 13);
            }
          } else if (t === "blocked") {
            ctx.fillStyle = "rgba(127, 29, 29, 0.48)";
            ctx.fillRect(x + 2, y + 2, CELL_W - 4, CELL_H - 4);
            ctx.fillStyle = "#fca5a5";
            ctx.font = "bold 12px sans-serif";
            ctx.textAlign = "center";
            ctx.fillText("⛩ 封印禁放", x + CELL_W / 2, y + CELL_H / 2 + 4);
          }

          ctx.strokeStyle = "rgba(245, 196, 81, 0.16)";
          ctx.lineWidth = 1;
          ctx.strokeRect(x + 2, y + 2, CELL_W - 4, CELL_H - 4);
        }
      }

      // 2A. 实时攻击范围高亮层（位于棋盘格与灵纹之上、角色立绘与部署虚影之下，暂停态同样生效）
      let drewHoverRange = false;
      if (this.hoverCell && this.selectedCardId) {
        const { row, col } = this.hoverCell;
        const blocked = this.tileMap[`${row},${col}`] === "blocked";
        const occupied = !!this.getUnitAt(row, col);
        if (!blocked && !occupied) {
          const metaState = (this.profile && this.profile.units && this.profile.units[this.selectedCardId]) || {
            level: 1,
            star: 1,
          };
          const tileType = this.tileMap[`${row},${col}`];
          const previewStats = global.GameData.computeUnitStats(this.selectedCardId, metaState, 1, {
            atkMult: this.buffs.atkMult,
            hpMult: this.buffs.hpMult,
            speedMult: this.buffs.speedMult,
            upgradeDiscount: this.buffs.upgradeDiscount,
            tileAtkBonus: tileType === "atk_boost" ? 0.25 : 0,
          });
          this._drawUnitRangePreview(ctx, this.selectedCardId, row, col, previewStats, 1.0);
          drewHoverRange = true;
        }
      }
      // 选中场上已部署式神查看升阶/撤退弹窗时，同步淡淡展示其当前实时攻击/溅射范围
      if (!drewHoverRange && this.selectedUnit && this.selectedUnit.hp > 0) {
        const selStats = this.getUnitStats(this.selectedUnit);
        this._drawUnitRangePreview(
          ctx,
          this.selectedUnit.unitId,
          this.selectedUnit.row,
          this.selectedUnit.col,
          selStats,
          0.74
        );
      }

      // 悬停高亮预览 + 选中式神半透明部署虚影（即使在战术暂停态下也清晰可见！）
      if (this.hoverCell) {
        const { row, col } = this.hoverCell;
        const x = GRID_X + col * CELL_W;
        const y = GRID_Y + row * CELL_H;
        const blocked = this.tileMap[`${row},${col}`] === "blocked";
        const occupied = !!this.getUnitAt(row, col);
        if (this.selectedCardId) {
          ctx.fillStyle =
            blocked || occupied ? "rgba(239, 68, 68, 0.34)" : "rgba(52, 211, 153, 0.30)";
          ctx.fillRect(x + 2, y + 2, CELL_W - 4, CELL_H - 4);
          ctx.strokeStyle = blocked || occupied ? "#f87171" : "#34d399";
          ctx.lineWidth = 2.5;
          ctx.strokeRect(x + 2, y + 2, CELL_W - 4, CELL_H - 4);

          if (!blocked && !occupied) {
            const ghostCfg = global.GameData.getUnit(this.selectedCardId);
            const ghostSprite = ghostCfg && global.GameData.images[ghostCfg.sprite];
            if (ghostSprite) {
              ctx.save();
              ctx.globalAlpha = 0.62;
              const drawSize = 78;
              const footY = y + CELL_H * 0.8;
              ctx.drawImage(ghostSprite, x + CELL_W / 2 - drawSize / 2, footY - drawSize, drawSize, drawSize);
              ctx.restore();
            }
          }
        } else if (this.shovelMode && occupied) {
          ctx.fillStyle = "rgba(239, 68, 68, 0.35)";
          ctx.fillRect(x + 2, y + 2, CELL_W - 4, CELL_H - 4);
        }
      }

      // 2B. 地面层特效（影傀儡死亡分裂暗黑粘液潭，位于战盘之上、角色之下）
      this._drawGroundFx(ctx);

      // 3. 绘制己方 Q 版式神（统一以脚底居中 footY 为基准对齐，按行排序保证前后遮挡自然）
      const sortedUnits = [...this.units].sort((a, b) => a.row - b.row || a.col - b.col);
      const UNIT_DRAW_SIZE = 78;
      for (const u of sortedUnits) {
        const cfg = global.GameData.getUnit(u.unitId);
        const cx = GRID_X + (u.col + 0.5) * CELL_W;
        const footY = GRID_Y + (u.row + 0.8) * CELL_H;

        // 常驻错峰轻呼吸（以脚底为锚点微幅伸缩 + 上下浮动），出手与受击动作在其上叠加
        const br = Math.sin(this.simTime * 2.6 + u.bobSeed);
        let dx = 0;
        let dy = br * 1.6;
        let sx = 1 - br * 0.012;
        let sy = 1 + br * 0.02;
        let rot = 0;
        let glowA = 0;
        const uf = u._fx;
        const inWindup = !!(u._atkWindupT > 0 && uf && uf.atkPhase === "windup");
        let afterimages = null;
        if (uf && (inWindup || uf.atkT > 0)) {
          const phase = inWindup ? "windup" : uf.atkPhase || "recover";
          const p = inWindup
            ? Math.max(0, Math.min(1, 1 - u._atkWindupT / Math.max(0.001, u._atkWindupDur || uf.atkDur)))
            : Math.max(0, Math.min(1, 1 - uf.atkT / Math.max(0.001, uf.atkDur)));
          if (uf.atkKind === "sayo") {
            if (phase === "windup") {
              // 小夜前摇（0.30s）：轻盈垫脚微浮 + 柔和祈祷摇曳
              const w = 0.5 - 0.5 * Math.cos(p * Math.PI);
              dy -= 5.2 * w;
              sx *= 1 - 0.025 * w;
              sy *= 1 + 0.045 * w;
              rot += Math.sin(p * Math.PI * 5) * 0.032 * p;
              glowA = 0.28 * w;
            } else {
              // 小夜释放峰值微抬绽放 -> 平滑轻落回位，无缝恢复待机呼吸
              if (p < 0.28) {
                const k = easeOutCubic(p / 0.28);
                dy -= 5.2 + 2.2 * Math.sin(k * Math.PI);
                sx *= 1 + 0.045 * Math.sin(k * Math.PI);
                sy *= 1 + 0.055 * Math.sin(k * Math.PI);
                glowA = 0.45 * (1 - k * 0.35);
              } else {
                const q = (p - 0.28) / 0.72;
                const back = 1 - easeOutCubic(q);
                dy -= 5.2 * back;
                sy *= 1 + 0.02 * back;
                glowA = 0.29 * back;
              }
            }
          } else if (uf.atkKind === "ran") {
            if (phase === "windup") {
              // 岚前摇（0.25s）：微微后倾下沉拉满弓弦，末段轻微绷紧微颤
              const w = easeOutCubic(p);
              const tense = p > 0.65 ? Math.sin(this.fxTime * 75) * 0.45 * ((p - 0.65) / 0.35) : 0;
              dx -= 5.5 * w + tense;
              dy += 2.2 * w;
              rot -= 0.075 * w;
              sx *= 1 - 0.045 * w;
              sy *= 1 - 0.025 * w;
            } else {
              // 岚释放与回弹：松弦瞬间顺势前倾，随即带小幅后坐力弹性回正
              if (p < 0.22) {
                const k = easeOutCubic(p / 0.22);
                dx += -5.5 + 10.0 * k;
                dy += 2.2 * (1 - k) - 1.2 * k;
                rot += -0.075 + 0.13 * k;
                sx *= 1 + 0.045 * k;
                sy *= 1 - 0.025 * k;
              } else {
                const q = (p - 0.22) / 0.78;
                const d = (1 - q) * (1 - q);
                const bounce = Math.cos(q * Math.PI * 1.65) * d;
                dx += 4.5 * bounce - 2.6 * Math.sin(q * Math.PI) * (1 - q);
                dy -= 1.2 * d;
                rot += 0.055 * bounce;
                sx *= 1 + 0.03 * bounce;
              }
            }
          } else if (uf.atkKind === "hitate") {
            if (phase === "windup") {
              // 绯盾前摇（0.15s）：轻微后撤下沉蓄势、略抬头后仰
              const w = easeOutCubic(p);
              dx -= 6.5 * w;
              dy += 2.6 * w;
              rot -= 0.095 * w;
              sx *= 1 + 0.03 * w;
              sy *= 1 - 0.04 * w;
            } else {
              // 绯盾释放（突进 +21px 挥出武士刀斩波 -> 平滑退回原站位）
              if (p < 0.26) {
                const k = easeOutCubic(p / 0.26);
                dx += -6.5 + 27.5 * k;
                dy -= 2.6 * Math.sin(k * Math.PI);
                rot += -0.095 + 0.225 * k;
                sx *= 1 + 0.07 * k;
                sy *= 1 - 0.045 * k;
                afterimages = [
                  { ox: dx - 14 * k, oy: dy, alpha: 0.32 * (1 - p * 1.4), rot: rot * 0.65 },
                  { ox: dx - 24 * k, oy: dy, alpha: 0.16 * (1 - p * 1.4), rot: rot * 0.35 },
                ];
              } else {
                const q = (p - 0.26) / 0.74;
                const back = 1 - easeOutCubic(q);
                dx += 21.0 * back;
                rot += 0.13 * back;
                sx *= 1 + 0.04 * back;
                sy *= 1 - 0.025 * back;
                if (q < 0.25) {
                  const fa = (1 - q / 0.25) * 0.2;
                  afterimages = [{ ox: dx - 10 * back, oy: dy, alpha: fa, rot: rot * 0.6 }];
                }
              }
            }
          } else if (uf.atkKind === "yukine") {
            if (phase === "windup") {
              // 雪音前摇（0.30s）：优雅轻盈微浮、法器聚能
              const w = 0.5 - 0.5 * Math.cos(p * Math.PI);
              dx -= 2.2 * w;
              dy -= 4.4 * w;
              rot -= 0.04 * w;
              sx *= 1 - 0.02 * w;
              sy *= 1 + 0.03 * w;
              glowA = 0.35 * w;
            } else {
              // 雪音释放与缓落：法术前推释放 -> 轻盈回落归位
              if (p < 0.28) {
                const k = easeOutCubic(p / 0.28);
                dx += -2.2 + 6.8 * k;
                dy -= 4.4 + 0.8 * Math.sin(k * Math.PI);
                rot += -0.04 + 0.088 * k;
                sx *= 1 + 0.03 * k;
                sy *= 1 + 0.02 * (1 - k);
                glowA = 0.5 * (1 - k * 0.5);
              } else {
                const q = (p - 0.28) / 0.72;
                const back = 1 - easeOutCubic(q);
                dx += 4.6 * back;
                dy -= 4.4 * back;
                rot += 0.048 * back;
                glowA = 0.25 * back;
              }
            }
          } else if (uf.atkKind === "chika") {
            if (phase === "windup") {
              // 炽华前摇（0.25s）：举枪抬平瞄准上膛、微微后压重心并蓄热微震
              const w = easeOutCubic(p);
              const shake = p > 0.55 ? Math.sin(this.fxTime * 88) * 0.65 * ((p - 0.55) / 0.45) : 0;
              dx -= 3.8 * w - shake;
              dy += 3.0 * w;
              rot -= 0.055 * w;
              sx *= 1 + 0.035 * w;
              sy *= 1 - 0.048 * w;
            } else {
              // 炽华释放与强后坐力：开火瞬间猛烈向后顿挫位移(-13.5px) + 枪口大幅上扬 -> 弹性回弹
              if (p < 0.2) {
                const k = easeOutCubic(p / 0.2);
                dx += -3.8 - 9.7 * k;
                dy += 3.0 * (1 - k) + 2.0 * k;
                rot += -0.055 - 0.105 * k;
                sx *= 1 - 0.095 * k;
                sy *= 1 + 0.075 * k;
              } else if (p < 0.4) {
                // 短促顿挫停顿，强化重型火枪后坐力重量感
                const q = (p - 0.2) / 0.2;
                dx -= 13.5 - 2.0 * q;
                dy += 2.0 * (1 - q * 0.35);
                rot -= 0.16 - 0.025 * q;
                sx *= 0.905 + 0.025 * q;
                sy *= 1.075 - 0.02 * q;
              } else {
                const q = (p - 0.4) / 0.6;
                const back = 1 - easeOutCubic(q);
                const over = Math.sin(q * Math.PI) * (1 - q) * 2.2;
                dx += -11.5 * back + over;
                dy += 1.3 * back;
                rot += -0.135 * back + 0.015 * Math.sin(q * Math.PI) * (1 - q);
                sx *= 1 - 0.07 * back;
                sy *= 1 + 0.055 * back;
              }
            }
          } else if (uf.atkKind === "recoil") {
            // 兼容兜底远程后坐力
            const k = recoilCurve(p);
            dx -= 4 * k;
            sx *= 1 - 0.05 * k;
            sy *= 1 + 0.04 * k;
          } else if (uf.atkKind === "shove") {
            // 兼容兜底近战顶撞
            const k = recoilCurve(p);
            dx += 6 * k;
            sx *= 1 + 0.03 * k;
            sy *= 1 - 0.025 * k;
            rot = 0.05 * k;
          } else if (uf.atkKind === "produce") {
            // 小夜：柔和向上浮起 + scale(1.08)
            const k = Math.sin(p * Math.PI);
            dy -= 7 * k;
            sx *= 1 + 0.08 * k;
            sy *= 1 + 0.08 * k;
            glowA = k;
          }
        }
        // 己方式神受击：向左轻微后挫 translateX(-4px) 回弹（绯盾额外保留一次稳重护盾前顶）
        if (uf && uf.hitT > 0) {
          const hp = 1 - uf.hitT / UNIT_HIT_DUR;
          const k = Math.exp(-4.5 * hp) * Math.cos(hp * Math.PI * 2.5);
          dx -= 4 * k;
          rot -= 0.03 * k;
          if (cfg.role === "tank" && hp > 0.35 && hp < 0.85) {
            dx += 3.5 * Math.sin(((hp - 0.35) / 0.5) * Math.PI);
          }
        }
        const unitFlashing = !!(uf && uf.flash > 0);

        // 脚底阴影 / 阶位灵阵光环（统一锚定在脚底基线 footY - 4）
        const onAtkRune = this.tileMap[`${u.row},${u.col}`] === "atk_boost";
        ctx.save();
        ctx.translate(cx, footY - 4);
        ctx.scale(1, 0.38);
        if (onAtkRune) {
          // 灵纹格增益提醒：脚下极细金色灵纹印记（温和旋转微光，提示已吃到攻+25%加成）
          const rp = 0.5 + 0.5 * Math.sin(this.fxTime * 3.4 + u.bobSeed);
          ctx.save();
          ctx.rotate(this.fxTime * 0.55);
          ctx.strokeStyle = `rgba(255, 218, 108, ${(0.58 + 0.28 * rp).toFixed(3)})`;
          ctx.lineWidth = 1.25;
          ctx.setLineDash([7, 4]);
          ctx.beginPath();
          ctx.arc(0, 0, 40, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = `rgba(255, 240, 175, ${(0.72 + 0.24 * rp).toFixed(3)})`;
          for (let i = 0; i < 4; i++) {
            const ang = (i * Math.PI) / 2;
            ctx.beginPath();
            ctx.arc(Math.cos(ang) * 40, Math.sin(ang) * 40, 2.2, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
        if (u.tier >= 3) {
          ctx.strokeStyle = "#fde047";
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.arc(0, 0, 36, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = "rgba(253, 224, 71, 0.24)";
          ctx.fill();
        } else if (u.tier === 2) {
          ctx.strokeStyle = "#38bdf8";
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, 0, 32, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = "rgba(56, 189, 248, 0.18)";
          ctx.fill();
        } else {
          ctx.fillStyle = "rgba(0, 0, 0, 0.42)";
          ctx.beginPath();
          ctx.arc(0, 0, 26, 0, Math.PI * 2);
          ctx.fill();
        }
        // 小夜祈祷产费脚下暖金色/琥珀色圆形灵纹法阵（前摇渐亮扩张 -> 释放闪亮 -> 后摇平滑消散）
        if (u.unitId === "sayo" && uf && (inWindup || (uf.atkKind === "sayo" && uf.atkT > 0))) {
          const sp = inWindup
            ? Math.max(0, Math.min(1, 1 - u._atkWindupT / Math.max(0.001, u._atkWindupDur || uf.atkDur)))
            : Math.max(0, Math.min(1, 1 - uf.atkT / Math.max(0.001, uf.atkDur)));
          const sw = inWindup ? easeOutCubic(sp) : 1 - easeOutCubic(sp);
          const ringR = inWindup ? 16 + 22 * sw : 38 + 8 * sp;
          const alpha = inWindup ? 0.22 + 0.62 * sw : 0.72 * sw;
          ctx.save();
          ctx.rotate(this.fxTime * (inWindup ? 1.5 : 0.9));
          ctx.fillStyle = `rgba(245, 158, 11, ${(0.18 * alpha).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(0, 0, ringR, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = `rgba(253, 224, 71, ${(0.88 * alpha).toFixed(3)})`;
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          ctx.arc(0, 0, ringR, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = `rgba(255, 247, 214, ${(0.72 * alpha).toFixed(3)})`;
          ctx.lineWidth = 1.25;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          ctx.arc(0, 0, ringR * 0.72, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = `rgba(255, 251, 235, ${(0.92 * alpha).toFixed(3)})`;
          for (let i = 0; i < 6; i++) {
            const ang = (i * Math.PI) / 3;
            ctx.beginPath();
            ctx.arc(Math.cos(ang) * ringR, Math.sin(ang) * ringR, 2.2, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
        ctx.restore();

        // 选中高亮环
        if (this.selectedUnit === u) {
          ctx.strokeStyle = "#fde047";
          ctx.lineWidth = 2;
          ctx.strokeRect(
            GRID_X + u.col * CELL_W + 4,
            GRID_Y + u.row * CELL_H + 4,
            CELL_W - 8,
            CELL_H - 8
          );
        }

        const sprite = global.GameData.images[cfg.sprite];
        if (glowA > 0) {
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          const glowPal = u.unitId === "yukine" ? FX_PAL.frost.glow : FX_PAL.gold.glow;
          this._drawGlow(ctx, glowPal, cx + dx, footY - UNIT_DRAW_SIZE * 0.5 + dy, 54, 0.5 * glowA);
          ctx.restore();
        }
        if (sprite) {
          // 绯盾突进砍击半透明绯红速度残影（先于本体绘制，保留脚底锚点稳定）
          if (afterimages && afterimages.length) {
            for (const ai of afterimages) {
              if (ai.alpha <= 0.01) continue;
              ctx.save();
              ctx.globalAlpha = ai.alpha;
              if (this._canFilter) {
                ctx.filter = "brightness(1.25) sepia(0.8) saturate(3.2) hue-rotate(-36deg)";
              }
              ctx.translate(cx + ai.ox, footY + ai.oy);
              if (ai.rot) ctx.rotate(ai.rot);
              ctx.scale(sx, sy);
              ctx.drawImage(sprite, -UNIT_DRAW_SIZE / 2, -UNIT_DRAW_SIZE, UNIT_DRAW_SIZE, UNIT_DRAW_SIZE);
              ctx.restore();
            }
          }

          ctx.save();
          if (unitFlashing && this._canFilter) {
            // 约 0.08s 瞬时轻微闪红/闪白
            ctx.filter = "brightness(2.05) sepia(0.35) saturate(2.2) hue-rotate(-30deg)";
          }
          // 严格按底边居中（bottom center）为锚点做变换，确保 5 位式神脚底平齐
          ctx.translate(cx + dx, footY + dy);
          if (rot) ctx.rotate(rot);
          ctx.scale(sx, sy);
          ctx.drawImage(sprite, -UNIT_DRAW_SIZE / 2, -UNIT_DRAW_SIZE, UNIT_DRAW_SIZE, UNIT_DRAW_SIZE);
          if (unitFlashing && !this._canFilter) {
            ctx.globalCompositeOperation = "lighter";
            ctx.globalAlpha = 0.65;
            ctx.drawImage(sprite, -UNIT_DRAW_SIZE / 2, -UNIT_DRAW_SIZE, UNIT_DRAW_SIZE, UNIT_DRAW_SIZE);
          }
          // 4 位战斗式神专属局部武器动态矢量层（与精灵同一坐标系变换，精准贴合弓弦/刀身/法器/枪口）
          if (uf && (inWindup || uf.atkT > 0)) {
            ctx.filter = "none";
            this._drawUnitWeaponOverlay(ctx, u, uf, inWindup);
          }
          ctx.restore();
          if (unitFlashing) {
            ctx.save();
            ctx.globalCompositeOperation = "lighter";
            this._drawGlow(ctx, [239, 68, 68], cx + dx, footY - UNIT_DRAW_SIZE * 0.48 + dy, 34, 0.42 * (uf.flash / UNIT_FLASH_DUR));
            ctx.restore();
          }
        } else {
          ctx.fillStyle = unitFlashing ? "#fca5a5" : cfg.color;
          ctx.beginPath();
          ctx.arc(cx + dx, footY - 28 + dy, 24, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 4. 绘制敌方妖怪（同样按底边居中对齐，按行排序）
      const sortedEnemies = [...this.enemies].sort((a, b) => a.row - b.row || b.col - a.col);
      for (const e of sortedEnemies) {
        const cfg = global.GameData.getEnemy(e.enemyId);
        const cx = GRID_X + (e.col + 0.5) * CELL_W;
        const footY = GRID_Y + (e.row + 0.8) * CELL_H;
        const scale = cfg.scale || 1.0;
        const drawSize = Math.round(UNIT_DRAW_SIZE * scale);
        const enraged = !!(e.bossPhase2Triggered || e.enraged);

        // 行进：错峰小跳步 + 左右摇摆；驻足攻击：缓慢呼吸
        const ef = this._actorFx(e);
        let dx = ef.atkKind ? 0 : -e.atkAnim * 8;
        let dy;
        let sx;
        let sy;
        let rot;
        let hop = 0;
        if (e._fxMoving !== false) {
          hop = Math.abs(Math.sin(ef.walk));
          dy = -hop * 3.2;
          rot = Math.sin(ef.walk) * 0.045;
          sy = 1 + (hop - 0.5) * 0.05;
          sx = 1 - (hop - 0.5) * 0.03;
        } else {
          const b = Math.sin(ef.walk);
          dy = b * 1.5;
          rot = 0;
          sy = 1 + b * 0.02;
          sx = 1 - b * 0.012;
        }

        // 6 只妖怪专属攻击躯体动作
        if (ef.atkT > 0) {
          const ap = 1 - ef.atkT / ef.atkDur;
          if (ef.atkKind === "tongue") {
            const k = recoilCurve(ap);
            dx -= 6 * k;
            rot -= 0.06 * k;
            sx *= 1 + 0.04 * k;
            sy *= 1 - 0.03 * k;
          } else if (ef.atkKind === "bash") {
            // 玄铁盾妖：沉重蓄力(+4px) -> 向左猛顶(-10px) -> 短暂停顿 -> 回弹
            if (ap < 0.22) {
              const u = easeOutCubic(ap / 0.22);
              dx += 4 * u;
              rot += 0.06 * u;
              sx *= 1 - 0.06 * u;
              sy *= 1 + 0.05 * u;
            } else if (ap < 0.42) {
              const u = easeOutCubic((ap - 0.22) / 0.2);
              dx += 4 - 14 * u;
              rot += 0.06 - 0.15 * u;
              sx *= 0.94 + 0.14 * u;
              sy *= 1.05 - 0.11 * u;
            } else if (ap < 0.62) {
              dx -= 10 - Math.sin(ap * 85) * 0.7;
              rot -= 0.09;
              sx *= 1.08;
              sy *= 0.94;
            } else {
              const u = easeOutCubic((ap - 0.62) / 0.38);
              dx -= 10 * (1 - u);
              rot -= 0.09 * (1 - u);
              sx *= 1 + 0.08 * (1 - u);
              sy *= 1 - 0.06 * (1 - u);
            }
          } else if (ef.atkKind === "cast") {
            // 妖狐术士：微扬/前倾挥杖(-6deg 回弹)
            const k = recoilCurve(ap);
            dy -= 4 * Math.max(0, k);
            rot -= 0.105 * k;
            sx *= 1 - 0.03 * k;
            sy *= 1 + 0.04 * k;
          } else if (ef.atkKind === "claw") {
            // 疾风镰鼬 / 影傀儡：短促前扑
            const k = recoilCurve(ap);
            dx -= 9 * k;
            rot -= 0.08 * k;
            sx *= 1 + 0.08 * k;
            sy *= 1 - 0.05 * k;
          } else if (ef.atkKind === "boss_cleave") {
            // 鬼王·夜叉：狼牙棒蓄力高举后仰 -> 爆发向前下方重砸 -> 沉重停顿回弹
            if (ap < 0.3) {
              // 蓄力段：后仰抬高蓄势
              const u = easeOutCubic(ap / 0.3);
              dx += 8 * u;
              dy -= 9 * u;
              rot += 0.17 * u;
              sx *= 1 - 0.06 * u;
              sy *= 1 + 0.09 * u;
            } else if (ap < 0.54) {
              // 挥击段：快速向前下方大幅度挥砸
              const u = easeOutCubic((ap - 0.3) / 0.24);
              dx += 8 - 26 * u;
              dy += -9 + 14 * u;
              rot += 0.17 - 0.39 * u;
              sx *= 0.94 + 0.2 * u;
              sy *= 1.09 - 0.22 * u;
            } else if (ap < 0.7) {
              // 命中沉重顿帧震颤
              const vib = Math.sin(ap * 95) * 1.1;
              dx -= 18 - vib;
              dy += 5;
              rot -= 0.22;
              sx *= 1.14;
              sy *= 0.87;
            } else {
              // 沉稳收棒归位
              const u = easeOutCubic((ap - 0.7) / 0.3);
              dx -= 18 * (1 - u);
              dy += 5 * (1 - u);
              rot -= 0.22 * (1 - u);
              sx *= 1 + 0.14 * (1 - u);
              sy *= 1 - 0.13 * (1 - u);
            }
          }
        }

        // 影傀儡分裂出的小影灵：从黑液潭由小变大弹起浮现
        if (ef.emergeT > 0 && ef.emergeDur > 0) {
          const ep = 1 - ef.emergeT / ef.emergeDur;
          const es =
            ep < 0.65
              ? 0.12 + 1.06 * easeOutCubic(ep / 0.65)
              : 1.18 - 0.18 * easeOutCubic((ep - 0.65) / 0.35);
          sx *= es;
          sy *= es;
          dy -= Math.sin(ep * Math.PI) * 14;
        }

        // 受击：向右后方 translateX(+4px) 衰减震颤回弹
        if (ef.hitT > 0) {
          const hp = 1 - ef.hitT / ENEMY_HIT_DUR;
          const k = Math.exp(-4.5 * hp) * Math.cos(hp * Math.PI * 3);
          dx += 4 * k;
          rot += 0.035 * k;
        }
        const flashing = ef.flash > 0;
        const enragePulse = enraged ? 0.5 + 0.5 * Math.sin(this.fxTime * 7) : 0;

        // 脚底阴影（鬼王半血狂暴时替换为常驻旋转赤红法阵）
        ctx.save();
        ctx.translate(cx, footY - 4);
        ctx.scale(1 - hop * 0.1, 0.38 * (1 - hop * 0.1));
        if (enraged) {
          const rOuter = (36 + 3 * enragePulse) * scale;
          ctx.fillStyle = `rgba(225, 29, 72, ${(0.28 + 0.16 * enragePulse).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(0, 0, rOuter, 0, Math.PI * 2);
          ctx.fill();
          ctx.rotate(this.fxTime * 1.4);
          ctx.strokeStyle = `rgba(244, 63, 94, ${(0.75 + 0.25 * enragePulse).toFixed(3)})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, 0, rOuter, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = `rgba(251, 191, 36, ${(0.58 + 0.24 * enragePulse).toFixed(3)})`;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(0, 0, rOuter * 0.72, 0, Math.PI * 2);
          ctx.stroke();
          // 8 道妖纹刻度
          ctx.beginPath();
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2;
            ctx.moveTo(Math.cos(a) * rOuter * 0.72, Math.sin(a) * rOuter * 0.72);
            ctx.lineTo(Math.cos(a) * rOuter, Math.sin(a) * rOuter);
          }
          ctx.stroke();
        } else {
          ctx.fillStyle = e.slowTimer > 0 ? "rgba(56, 189, 248, 0.45)" : "rgba(0, 0, 0, 0.45)";
          ctx.beginPath();
          ctx.arc(0, 0, 26 * scale, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        // 减速（雪音）：敌人周围淡淡的冰霜蓝雾光晕
        if (e.slowTimer > 0 && drawSize > 0) {
          const frostPulse = 0.5 + 0.5 * Math.sin(this.fxTime * 5.2 + (e.bobSeed || 0));
          const frostPal = FX_PAL.frost || { main: [125, 211, 252], core: [240, 249, 255] };
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          this._drawGlow(
            ctx,
            frostPal.main,
            cx + dx,
            footY - drawSize * 0.48 + dy,
            drawSize * (0.58 + 0.06 * frostPulse),
            0.24 + 0.1 * frostPulse
          );
          this._drawGlow(
            ctx,
            frostPal.core,
            cx + dx,
            footY - drawSize * 0.52 + dy,
            drawSize * 0.34,
            0.12 + 0.06 * frostPulse
          );
          ctx.globalCompositeOperation = "source-over";
          if (typeof ctx.ellipse === "function") {
            ctx.strokeStyle = `rgba(125, 211, 252, ${(0.22 + 0.14 * frostPulse).toFixed(3)})`;
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.ellipse(
              cx + dx,
              footY - drawSize * 0.46 + dy,
              drawSize * 0.36,
              drawSize * 0.42,
              0,
              0,
              Math.PI * 2
            );
            ctx.stroke();
          }
          ctx.restore();
        }

        // 鬼王半血狂暴常驻全身赤红妖气光晕脉冲
        if (enraged) {
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          this._drawGlow(
            ctx,
            FX_PAL.crimson.main,
            cx + dx,
            footY - drawSize * 0.52 + dy,
            drawSize * (0.7 + 0.1 * enragePulse),
            0.44 + 0.22 * enragePulse
          );
          this._drawGlow(
            ctx,
            FX_PAL.crimson.glow,
            cx + dx,
            footY - drawSize * 0.48 + dy,
            drawSize * (0.42 + 0.06 * enragePulse),
            0.22 + 0.14 * enragePulse
          );
          ctx.restore();
        }

        const sprite = global.GameData.images[cfg.sprite];
        if (sprite) {
          ctx.save();
          if (flashing && this._canFilter) {
            ctx.filter = "brightness(2.6)";
          } else {
            if (e.slowTimer > 0 && this._canFilter) {
              ctx.filter = "hue-rotate(155deg) saturate(1.4)";
            } else if (enraged && this._canFilter) {
              ctx.filter = `brightness(${(1.08 + 0.1 * enragePulse).toFixed(2)}) saturate(1.32)`;
            }
            if (enraged) {
              ctx.shadowColor = "rgba(239, 68, 68, 0.95)";
              ctx.shadowBlur = 14 + 8 * enragePulse;
            }
          }
          ctx.translate(cx + dx, footY + dy);
          if (rot) ctx.rotate(rot);
          ctx.scale(sx, sy);
          ctx.drawImage(sprite, -drawSize / 2, -drawSize, drawSize, drawSize);
          // 不支持 ctx.filter 的浏览器：叠加一次 lighter 绘制模拟闪白
          if (flashing && !this._canFilter) {
            ctx.globalCompositeOperation = "lighter";
            ctx.globalAlpha = 0.75;
            ctx.drawImage(sprite, -drawSize / 2, -drawSize, drawSize, drawSize);
          }
          ctx.restore();
        } else {
          ctx.fillStyle = flashing ? "#ffffff" : cfg.color || "#e11d48";
          ctx.beginPath();
          ctx.arc(cx + dx, footY - 26 * scale + dy, 22 * scale, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 4B. 独立顶层 UI 渲染 Pass：统一绘制全部式神与妖怪的血条/护盾/阶位星标（层级严格高于所有人物贴图，杜绝遮挡重叠）
      for (const u of sortedUnits) {
        const cx = GRID_X + (u.col + 0.5) * CELL_W;
        const footY = GRID_Y + (u.row + 0.8) * CELL_H;
        ctx.fillStyle = u.tier === 3 ? "#fde047" : u.tier === 2 ? "#7dd3fc" : "#e2e8f0";
        ctx.font = "bold 11px sans-serif";
        ctx.textAlign = "center";
        ctx.strokeStyle = "rgba(7, 9, 18, 0.85)";
        ctx.lineWidth = 2.5;
        ctx.strokeText("★".repeat(u.tier), cx, footY - UNIT_DRAW_SIZE + 6);
        ctx.fillText("★".repeat(u.tier), cx, footY - UNIT_DRAW_SIZE + 6);
        // 统一固定在脚底下方 footY + 3，与人物脚底零重叠
        this._drawBar(ctx, cx - 28, footY + 3, 56, 6, u.hp / u.maxHp, "#22c55e");
      }

      for (const e of sortedEnemies) {
        const cfg = global.GameData.getEnemy(e.enemyId);
        const cx = GRID_X + (e.col + 0.5) * CELL_W;
        const footY = GRID_Y + (e.row + 0.8) * CELL_H;
        const scale = cfg.scale || 1.0;
        const drawSize = Math.round(UNIT_DRAW_SIZE * scale);
        const hasArmorBreak = e.armorBreakTimer > 0 && e.armorBreakVal > 0;
        const hasSlow = e.slowTimer > 0;
        const barW = Math.round(58 * scale);

        // 头顶状态徽标：破甲状态绘制清晰浅橙红裂纹碎盾矢量图标
        let badges = "";
        if (e.armor > 0 && !hasArmorBreak) badges += "🛡️";
        if (hasSlow) badges += "❄️";
        const headY = footY - drawSize + 4;
        if (badges && hasArmorBreak) {
          ctx.font = "12px sans-serif";
          ctx.textAlign = "center";
          ctx.fillText(badges, cx - 8, headY);
          this._drawBrokenShieldIcon(ctx, cx + 9, headY - 4, 13);
        } else if (hasArmorBreak) {
          this._drawBrokenShieldIcon(ctx, cx, headY - 4, 13);
        } else if (badges) {
          ctx.font = "12px sans-serif";
          ctx.textAlign = "center";
          ctx.fillText(badges, cx, headY);
        }

        this._drawBar(ctx, cx - barW / 2, footY + 3, barW, 6, e.hp / e.maxHp, "#ef4444");
        if (hasArmorBreak) {
          // 血条右侧同步点亮迷你破甲碎盾图标，便于混战中一眼辨识
          this._drawBrokenShieldIcon(ctx, cx + barW / 2 + 8, footY + 6, 11);
        }
        if (e.shield > 0) {
          this._drawBar(ctx, cx - barW / 2, footY - 3, barW, 4, Math.min(1, e.shield / 260), "#c084fc");
        }
      }

      // 5. 绘制弹道（拖尾光效 + 渐隐残影）与命中/出手光效
      for (const p of this.projectiles) {
        this._drawProjectile(ctx, p);
      }
      this._drawFx(ctx);

      // 6. 粒子与飘字（支持雪音减速微小雪花晶体粒子）
      for (const pt of this.particles) {
        if (!pt || !Number.isFinite(pt.x) || !Number.isFinite(pt.y)) continue;
        if (pt.shape === "snow") {
          ctx.save();
          ctx.globalAlpha = Math.max(0, Math.min(0.88, (pt.life || 0) * 1.4));
          ctx.translate(pt.x, pt.y);
          ctx.rotate(pt.rot || 0);
          ctx.strokeStyle = pt.color || "#e0f2fe";
          ctx.lineWidth = 1.1;
          ctx.lineCap = "round";
          const r = Math.max(0.5, pt.r || 2.6);
          ctx.beginPath();
          for (let k = 0; k < 3; k++) {
            const ang = (k * Math.PI) / 3;
            ctx.moveTo(Math.cos(ang) * -r, Math.sin(ang) * -r);
            ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
          }
          ctx.stroke();
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (pt.shape === "smoke") {
          const maxL = pt.maxLife || 0.55;
          const ratio = Math.max(0, Math.min(1, (pt.life || 0) / maxL));
          ctx.save();
          ctx.globalAlpha = 0.48 * ratio * ratio;
          ctx.fillStyle = pt.color || "#78716c";
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, Math.max(1.5, pt.r || 6), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (pt.shape === "spark_line") {
          const maxL = pt.maxLife || 0.3;
          const ratio = Math.max(0, Math.min(1, (pt.life || 0) / maxL));
          const spd = Math.hypot(pt.vx || 0, pt.vy || 0) || 1;
          const ux = (pt.vx || 0) / spd;
          const uy = (pt.vy || 0) / spd;
          const len = (pt.len || 7) * (0.4 + 0.6 * ratio);
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = Math.min(1, ratio * 1.45);
          ctx.strokeStyle = pt.color || "#fde047";
          ctx.lineWidth = Math.max(1, (pt.r || 1.6) * ratio + 0.5);
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(pt.x - ux * len, pt.y - uy * len);
          ctx.lineTo(pt.x + ux * 2, pt.y + uy * 2);
          ctx.stroke();
          ctx.restore();
        } else if (pt.shape === "talisman") {
          // 小夜金色符纸残影（微型竖矩形御札 + 朱砂细中线）
          const maxL = pt.maxLife || 0.75;
          const ratio = Math.max(0, Math.min(1, (pt.life || 0) / maxL));
          const fadeIn = Math.min(1, (1 - ratio) * 5);
          const alpha = Math.min(0.92, ratio * 1.35) * fadeIn;
          const w = pt.w || 6;
          const h = pt.h || 11;
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.translate(pt.x, pt.y);
          ctx.rotate(pt.rot || 0);
          ctx.fillStyle = "#fde68a";
          ctx.strokeStyle = "#f59e0b";
          ctx.lineWidth = 0.9;
          ctx.fillRect(-w / 2, -h / 2, w, h);
          ctx.strokeRect(-w / 2, -h / 2, w, h);
          // 符纸中心朱砂灵纹短笔
          ctx.strokeStyle = "#dc2626";
          ctx.lineWidth = 0.95;
          ctx.beginPath();
          ctx.moveTo(0, -h * 0.3);
          ctx.lineTo(0, h * 0.3);
          ctx.moveTo(-w * 0.24, -h * 0.12);
          ctx.lineTo(w * 0.24, -h * 0.12);
          ctx.stroke();
          ctx.restore();
        } else if (pt.shape === "spirit_orb") {
          // 小夜飞向灵力资源栏的暖金色光点（带细短柔光拖尾）
          const maxL = pt.maxLife || 0.68;
          const ratio = Math.max(0, Math.min(1, (pt.life || 0) / maxL));
          const alpha = Math.min(0.92, ratio * 2.2);
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          if (pt.prevX != null && pt.prevY != null) {
            ctx.strokeStyle = `rgba(253, 224, 71, ${(0.55 * alpha).toFixed(3)})`;
            ctx.lineWidth = Math.max(1.2, (pt.r || 2.8) * 0.9);
            ctx.lineCap = "round";
            ctx.beginPath();
            ctx.moveTo(pt.prevX - (pt.x - pt.prevX) * 1.4, pt.prevY - (pt.y - pt.prevY) * 1.4);
            ctx.lineTo(pt.x, pt.y);
            ctx.stroke();
          }
          this._drawGlow(ctx, FX_PAL.gold.glow, pt.x, pt.y, (pt.r || 2.8) * 4.2, 0.58 * alpha);
          ctx.fillStyle = `rgba(255, 251, 235, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, Math.max(1.2, (pt.r || 2.8) * (0.7 + 0.3 * ratio)), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else {
          ctx.globalAlpha = Math.max(0, Math.min(1, (pt.life || 0) * 2));
          ctx.fillStyle = pt.color;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, Math.max(0.5, pt.r || 2), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;

      for (const ft of this.floatTexts) {
        ctx.globalAlpha = Math.max(0, Math.min(1, ft.life * 1.6));
        ctx.font = `bold ${ft.size}px sans-serif`;
        ctx.textAlign = "center";
        ctx.strokeStyle = "rgba(0,0,0,0.85)";
        ctx.lineWidth = 3;
        ctx.strokeText(ft.text, ft.x, ft.y);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
      }
      ctx.globalAlpha = 1;

      // 6B. 怪物头顶伤害飘字（最上层，保证清晰）
      this._drawDamageTexts(ctx);

      // 6C. 波次预告与右侧出怪口警告提示（备战倒计时 / 暂停 / 提前 4.5s 预警 / 下一波预告）
      this._drawWavePreview(ctx);

      // 7. 暗夜飘落樱花瓣
      ctx.fillStyle = "rgba(251, 207, 232, 0.55)";
      for (const pl of this.petals) {
        ctx.save();
        ctx.translate(pl.x, pl.y);
        ctx.rotate(pl.rot);
        ctx.beginPath();
        ctx.ellipse(0, 0, pl.size, pl.size * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 战术暂停轻暗角提示（仅轻微压暗画布边缘，绝不遮盖式神与部署高亮；顶部浮条 #pauseBanner 已设 pointer-events: none）
      if (this.paused) {
        ctx.fillStyle = "rgba(8, 14, 30, 0.16)";
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
        ctx.strokeStyle = "rgba(229, 181, 103, 0.55)";
        ctx.lineWidth = 4;
        ctx.strokeRect(2, 2, CANVAS_W - 4, CANVAS_H - 4);
      }

      ctx.restore();
    }

    // 4 位式神局部武器动态矢量层（在角色局部脚底坐标系中绘制，100% 精准贴合弓弦 / 武士刀 / 雪晶法器 / 火枪枪口）
    _drawUnitWeaponOverlay(ctx, u, uf, inWindup = false) {
      const phase = inWindup ? "windup" : uf.atkPhase || "recover";
      const p = inWindup
        ? Math.max(0, Math.min(1, 1 - u._atkWindupT / Math.max(0.001, u._atkWindupDur || uf.atkDur)))
        : Math.max(0, Math.min(1, 1 - uf.atkT / Math.max(0.001, uf.atkDur)));
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      if (uf.atkKind === "sayo") {
        // 小夜：手持神乐铃 (7.8, -47.6) 高频左右轻摇微光与铃波弧线 + 悬浮符纸 (18.7, -52.3) 暖金微辉
        const bx = 7.8;
        const by = -47.6;
        const tx = 18.7;
        const ty = -52.3;
        if (phase === "windup") {
          const w = easeOutCubic(p);
          const shake = Math.sin(this.fxTime * 68) * (2.2 + 1.6 * w);
          const twinkle = 0.65 + 0.35 * Math.abs(Math.sin(this.fxTime * 42));
          // 神乐铃高频左右晃动微光
          this._drawGlow(ctx, FX_PAL.gold.glow, bx + shake * 0.5, by, 10 + 9 * w, 0.68 * w * twinkle);
          this._drawGlow(ctx, FX_PAL.gold.core, bx + shake * 0.6, by, 4 + 4 * w, 0.86 * w * twinkle);
          // 铃铛左右清脆晃动双弧波动残影（视觉化“轻摇神乐铃”）
          ctx.strokeStyle = rgbaStr(FX_PAL.gold.core, 0.8 * w * twinkle);
          ctx.lineWidth = 1.35;
          for (const side of [-1, 1]) {
            const ox = bx + side * (7 + 3 * w) + shake * 0.35;
            ctx.beginPath();
            ctx.arc(ox, by, 5.5 + 2.5 * w, side > 0 ? -0.75 : Math.PI - 0.75, side > 0 ? 0.75 : Math.PI + 0.75);
            ctx.stroke();
          }
          // 左手悬浮金色符纸暖光微辉
          this._drawGlow(ctx, FX_PAL.gold.glow, tx, ty, 7 + 6 * w, 0.52 * w);
        } else if (p < 0.42) {
          // 释放峰值瞬间神乐铃与符纸清雅高光渐隐
          const a = 1 - p / 0.42;
          this._drawGlow(ctx, FX_PAL.gold.glow, bx, by, 16 * (0.65 + 0.35 * a), 0.72 * a);
          this._drawGlow(ctx, FX_PAL.gold.core, bx, by, 7 * a, 0.9 * a);
          this._drawGlow(ctx, FX_PAL.gold.glow, tx, ty, 11 * a, 0.58 * a);
        }
      } else if (uf.atkKind === "ran") {
        // 岚：弓上梢 (8.6, -72.5)、弓下梢 (10.1, -17.2)、拉弦点 (-12.5, -41.5)、箭头 (25.5, -42.5)
        const topX = 8.6;
        const topY = -72.5;
        const botX = 10.1;
        const botY = -17.2;
        const tipX = 25.5;
        const tipY = -42.5;
        if (phase === "windup") {
          const draw = easeOutCubic(p);
          const pullX = 5.5 - 17.5 * draw;
          const pullY = -41.5 + (p > 0.65 ? Math.sin(this.fxTime * 80) * 0.65 : 0);
          const alpha = 0.35 + 0.65 * draw;
          // 外层青绿发光绷紧弓弦
          ctx.strokeStyle = rgbaStr(FX_PAL.arrow.main, 0.72 * alpha);
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(topX, topY);
          ctx.lineTo(pullX, pullY);
          ctx.lineTo(botX, botY);
          ctx.stroke();
          // 内层炽白细弦
          ctx.strokeStyle = rgbaStr(FX_PAL.arrow.core, 0.95 * alpha);
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(topX, topY);
          ctx.lineTo(pullX, pullY);
          ctx.lineTo(botX, botY);
          ctx.stroke();
          // 聚能风矢箭身
          ctx.strokeStyle = rgbaStr(FX_PAL.arrow.core, 0.85 * draw);
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          ctx.moveTo(pullX, pullY);
          ctx.lineTo(tipX, tipY);
          ctx.stroke();
          // 箭头处渐强青绿聚光 + 旋转星芒
          this._drawGlow(ctx, FX_PAL.arrow.glow, tipX, tipY, 8 + 13 * draw, 0.88 * draw);
          this._drawGlow(ctx, FX_PAL.arrow.core, tipX, tipY, 4 + 5 * draw, 0.95 * draw);
          ctx.save();
          ctx.translate(tipX, tipY);
          ctx.rotate(p * 3.8);
          const arm = 4 + 8 * draw;
          ctx.strokeStyle = rgbaStr(FX_PAL.arrow.core, 0.92 * draw);
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(-arm, 0);
          ctx.lineTo(arm, 0);
          ctx.moveTo(0, -arm);
          ctx.lineTo(0, arm);
          ctx.stroke();
          ctx.restore();
        } else if (p < 0.75) {
          // 松弦瞬间：发光弓弦高频阻尼振颤回弹
          const q = p / 0.75;
          const damp = (1 - q) * (1 - q);
          const vib = Math.sin(q * Math.PI * 6.5) * 7.2 * damp;
          const midX = 9.3 + vib;
          const midY = -44.5;
          ctx.strokeStyle = rgbaStr(FX_PAL.arrow.main, 0.78 * damp);
          ctx.lineWidth = 2.8 * damp + 0.6;
          ctx.beginPath();
          ctx.moveTo(topX, topY);
          ctx.quadraticCurveTo(midX, midY, botX, botY);
          ctx.stroke();
          ctx.strokeStyle = rgbaStr(FX_PAL.arrow.core, 0.95 * damp);
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(topX, topY);
          ctx.quadraticCurveTo(midX, midY, botX, botY);
          ctx.stroke();
        }
      } else if (uf.atkKind === "hitate") {
        // 绯盾前摇：身侧武士刀处闪过一道锋利的白金/绯红拔刀寒芒一闪
        if (phase === "windup") {
          const g = Math.sin(p * Math.PI);
          const gx = 3.5;
          const gy = -35.5;
          this._drawGlow(ctx, FX_PAL.katana.glow, gx, gy, 10 + 14 * g, 0.85 * g);
          this._drawGlow(ctx, FX_PAL.katana.core, gx, gy, 5 + 6 * g, 0.95 * g);
          ctx.save();
          ctx.translate(gx, gy);
          ctx.rotate(-0.35 + p * 0.25);
          const Lx = 18 * g;
          const Ly = 7.5 * g;
          ctx.fillStyle = rgbaStr(FX_PAL.katana.core, 0.96 * g);
          ctx.beginPath();
          ctx.moveTo(-Lx, 0);
          ctx.lineTo(0, -2.2 * g);
          ctx.lineTo(Lx, 0);
          ctx.lineTo(0, 2.2 * g);
          ctx.closePath();
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(0, -Ly);
          ctx.lineTo(1.8 * g, 0);
          ctx.lineTo(0, Ly);
          ctx.lineTo(-1.8 * g, 0);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      } else if (uf.atkKind === "yukine") {
        // 雪音：悬浮雪晶法器正中 (21.1, -51.5) 渐强冰蓝星白辉光 + 旋转六芒冰晶光环
        const ox = 21.1;
        const oy = -51.5;
        if (phase === "windup") {
          const w = easeOutCubic(p);
          const pulse = 0.88 + 0.12 * Math.sin(this.fxTime * 28);
          this._drawGlow(ctx, FX_PAL.frost.glow, ox, oy, (12 + 18 * w) * pulse, (0.35 + 0.62 * w));
          this._drawGlow(ctx, FX_PAL.frost.core, ox, oy, (5 + 8 * w) * pulse, 0.96 * w);

          // 旋转聚焦冰蓝魔法光环 + 6 颗星白冰点
          ctx.save();
          ctx.translate(ox, oy);
          ctx.rotate(p * 2.8);
          const ringR = 16.5 - 5.5 * w;
          ctx.strokeStyle = rgbaStr(FX_PAL.frost.main, 0.82 * w);
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(0, 0, ringR, 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = rgbaStr(FX_PAL.frost.core, 0.95 * w);
          for (let i = 0; i < 6; i++) {
            const ang = (i * Math.PI) / 3;
            ctx.beginPath();
            ctx.arc(Math.cos(ang) * ringR, Math.sin(ang) * ringR, 1.3 + 0.6 * w, 0, Math.PI * 2);
            ctx.fill();
          }

          // 内部星白十字星芒（随蓄力逼近峰值骤亮）
          const star = 4 + 9 * w;
          ctx.strokeStyle = rgbaStr(FX_PAL.frost.core, 0.95 * w);
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(-star, 0);
          ctx.lineTo(star, 0);
          ctx.moveTo(0, -star);
          ctx.lineTo(0, star);
          ctx.stroke();
          ctx.restore();
        } else if (p < 0.45) {
          // 释放后法器短暂冰蓝余晖
          const a = 1 - p / 0.45;
          this._drawGlow(ctx, FX_PAL.frost.glow, ox, oy, 18 * (0.6 + 0.4 * a), 0.65 * a);
          this._drawGlow(ctx, FX_PAL.frost.core, ox, oy, 8 * a, 0.85 * a);
        }
      } else if (uf.atkKind === "chika") {
        // 炽华：火枪枪口 (28.1, -43.7) 渐强橘红火药蓄热微光
        const mx = 28.1;
        const my = -43.7;
        if (phase === "windup") {
          const w = easeOutCubic(p);
          const flick = 0.86 + 0.24 * Math.sin(this.fxTime * 46);
          this._drawGlow(ctx, FX_PAL.fireball.glow, mx, my, (8 + 13 * w) * flick, (0.3 + 0.65 * w));
          this._drawGlow(ctx, FX_PAL.fireball.core, mx, my, (3.5 + 5.5 * w) * flick, 0.92 * w);
          // 枪口火药炙热小环
          ctx.strokeStyle = rgbaStr(FX_PAL.fireball.main, 0.78 * w);
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(mx, my, 3.5 + 5.5 * (1 - w * 0.45), 0, Math.PI * 2);
          ctx.stroke();
        } else if (p < 0.35) {
          // 开火后枪口残留灼热余红
          const a = 1 - p / 0.35;
          this._drawGlow(ctx, FX_PAL.fireball.glow, mx, my, 12 * a + 4, 0.65 * a);
        }
      }
      ctx.restore();
    }

    _drawBar(ctx, x, y, w, h, ratio, color) {
      const clamped = Math.max(0, Math.min(1, ratio));
      ctx.fillStyle = "rgba(0, 0, 0, 0.72)";
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = color;
      ctx.fillRect(x + 1, y + 1, (w - 2) * clamped, h - 2);
    }

    // 破甲（炽华）：浅橙红裂纹小碎盾 Canvas 矢量图标
    _drawBrokenShieldIcon(ctx, cx, cy, size = 12) {
      if (!ctx || !Number.isFinite(cx) || !Number.isFinite(cy) || !(size > 0)) return;
      const s = size * 0.5;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.lineJoin = "round";
      ctx.lineCap = "round";

      // 柔和橙红微光底
      ctx.fillStyle = "rgba(251, 113, 69, 0.28)";
      ctx.beginPath();
      ctx.arc(0, 0, s * 1.15, 0, Math.PI * 2);
      ctx.fill();

      // 左半碎盾（微向左偏裂开）
      ctx.save();
      ctx.translate(-0.8, 0);
      ctx.rotate(-0.08);
      ctx.fillStyle = "#fb7145";
      ctx.strokeStyle = "#450a0a";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-s * 0.85, -s * 0.75);
      ctx.lineTo(-0.4, -s * 0.95);
      ctx.lineTo(-1.1, -s * 0.15);
      ctx.lineTo(0.4, s * 0.22);
      ctx.lineTo(-0.5, s * 0.95);
      ctx.quadraticCurveTo(-s * 0.85, s * 0.45, -s * 0.85, -s * 0.75);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // 右半碎盾（微向右偏裂开）
      ctx.save();
      ctx.translate(0.9, 0.2);
      ctx.rotate(0.09);
      ctx.fillStyle = "#fca5a5";
      ctx.strokeStyle = "#450a0a";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0.4, -s * 0.95);
      ctx.lineTo(s * 0.85, -s * 0.75);
      ctx.quadraticCurveTo(s * 0.85, s * 0.45, 0.3, s * 0.95);
      ctx.lineTo(1.0, s * 0.22);
      ctx.lineTo(-0.5, -s * 0.15);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // 中央金白锯齿碎裂高光
      ctx.strokeStyle = "#fef08a";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.85);
      ctx.lineTo(-1.0, -s * 0.15);
      ctx.lineTo(0.8, s * 0.22);
      ctx.lineTo(-0.2, s * 0.88);
      ctx.stroke();
      ctx.restore();
    }
  }

  global.BattleEngine = BattleEngine;
})(window);
