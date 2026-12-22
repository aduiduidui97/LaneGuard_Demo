/**
 * 配置表加载与核心数值公式中心（单一事实来源）
 */
(function (global) {
  const GameData = {
    unitsCfg: null,
    enemiesCfg: null,
    levelsCfg: null,
    storyCfg: null,
    unitsMap: {},
    enemiesMap: {},
    levelsMap: {},
    images: {},
    _battleImagesPromise: null,

    async loadAll() {
      const [uRes, eRes, lRes, sRes] = await Promise.all([
        fetch("data/units.json", { cache: "no-store" }),
        fetch("data/enemies.json", { cache: "no-store" }),
        fetch("data/levels.json", { cache: "no-store" }),
        fetch("data/story.json", { cache: "no-store" }),
      ]);
      this.unitsCfg = await uRes.json();
      this.enemiesCfg = await eRes.json();
      this.levelsCfg = await lRes.json();
      this.storyCfg = await sRes.json();

      this.unitsMap = {};
      this.unitsCfg.units.forEach((u) => (this.unitsMap[u.id] = u));

      this.enemiesMap = {};
      this.enemiesCfg.enemies.forEach((e) => (this.enemiesMap[e.id] = e));

      this.levelsMap = {};
      this.levelsCfg.levels.forEach((lv) => (this.levelsMap[lv.id] = lv));
    },

    preloadBattleImages() {
      if (this._battleImagesPromise) return this._battleImagesPromise;
      const urls = new Set(["assets/bg/shrine_night.webp"]);
      if (this.unitsCfg && Array.isArray(this.unitsCfg.units)) {
        this.unitsCfg.units.forEach((u) => {
          if (u.sprite) urls.add(u.sprite);
        });
      }
      if (this.enemiesCfg && Array.isArray(this.enemiesCfg.enemies)) {
        this.enemiesCfg.enemies.forEach((e) => {
          if (e.sprite) urls.add(e.sprite);
        });
      }

      const tasks = Array.from(urls).map(
        (src) =>
          new Promise((resolve) => {
            if (this.images[src]) {
              resolve();
              return;
            }
            const img = new Image();
            img.onload = () => {
              this.images[src] = img;
              resolve();
            };
            img.onerror = () => {
              this.images[src] = null;
              resolve();
            };
            img.src = src;
          })
      );
      this._battleImagesPromise = Promise.all(tasks);
      return this._battleImagesPromise;
    },

    preloadImages() {
      return this.preloadBattleImages();
    },

    getUnit(id) {
      return this.unitsMap[id];
    },

    getEnemy(id) {
      return this.enemiesMap[id];
    },

    getLevel(id) {
      return this.levelsMap[id];
    },

    getLevelUpCost(currentLevel) {
      const c = this.unitsCfg.upgradeCosts;
      return c.levelBaseSoul + (currentLevel - 1) * c.levelStepSoul;
    },

    getStarUpCost(currentStar) {
      return this.unitsCfg.upgradeCosts.starSoul[String(currentStar + 1)] || 0;
    },

    /**
     * 核心属性公式：局外等级/升星 × 局内升阶倍率 × 肉鸽/地形加成
     */
    computeUnitStats(unitId, metaState, tier = 1, battleMods = {}) {
      const cfg = this.unitsMap[unitId];
      const lv = Math.max(1, (metaState && metaState.level) || 1);
      const star = Math.max(1, (metaState && metaState.star) || 1);
      const tierCfg = cfg.tiers[Math.min(tier, cfg.tiers.length) - 1];

      const atkBuff = 1 + (battleMods.atkMult || 0) + (battleMods.tileAtkBonus || 0);
      const hpBuff = 1 + (battleMods.hpMult || 0);
      const spdBuff = 1 + (battleMods.speedMult || 0);

      let cost = cfg.cost;
      if (star >= 3 && cfg.stars["3"].costReduce) {
        cost = Math.max(10, cost - cfg.stars["3"].costReduce);
      }

      const maxHp = Math.round(cfg.baseHp * (1 + (lv - 1) * cfg.hpGrowth) * tierCfg.hpMult * hpBuff);
      const atk = Math.round(cfg.baseAtk * (1 + (lv - 1) * cfg.atkGrowth) * tierCfg.atkMult * atkBuff);

      let armor = (cfg.armor || 0) + (tierCfg.armorBonus || 0);
      if (star >= 2 && cfg.stars["2"].armorBonus) armor += cfg.stars["2"].armorBonus;

      let interval = cfg.atkInterval;
      if (cfg.role === "producer") {
        if (star >= 2 && cfg.stars["2"].intervalMult) interval *= cfg.stars["2"].intervalMult;
      } else {
        let speedMult = (tierCfg.speedMult || 1.0) * spdBuff;
        if (star >= 2 && cfg.stars["2"].speedMult) speedMult *= cfg.stars["2"].speedMult;
        interval = Math.max(0.25, interval / speedMult);
      }

      let energyProduce = 0;
      if (cfg.role === "producer") {
        energyProduce = Math.round((cfg.energyProduce + (lv - 1) * (cfg.energyGrowth || 0)) * (tierCfg.energyMult || 1));
      }

      let slowFactor = tierCfg.slowFactor || cfg.slowFactor || 0;
      let slowDuration = cfg.slowDuration || 0;
      let atkSlow = 0;
      if (star >= 2 && cfg.stars["2"].slowDuration) slowDuration = cfg.stars["2"].slowDuration;
      if (star >= 2 && cfg.stars["2"].atkSlow) atkSlow = cfg.stars["2"].atkSlow;

      let splashRadius = (cfg.splashRadius || 0) + (tierCfg.splashBonus || 0);
      if (star >= 2 && cfg.stars["2"].splashMult) splashRadius *= cfg.stars["2"].splashMult;
      if (tierCfg.splashRadius) splashRadius = Math.max(splashRadius, tierCfg.splashRadius);
      if (star >= 3 && cfg.stars["3"].splashRadius) splashRadius = Math.max(splashRadius, cfg.stars["3"].splashRadius);

      let armorBreak = (cfg.armorBreak || 0) + (tierCfg.armorBreakBonus || 0);
      if (star >= 2 && cfg.stars["2"].armorBreakBonus) armorBreak += cfg.stars["2"].armorBreakBonus;

      const critChance = star >= 3 && cfg.stars["3"].critChance ? cfg.stars["3"].critChance : 0;
      const critMult = star >= 3 && cfg.stars["3"].critMult ? cfg.stars["3"].critMult : 1.0;
      const burnPct = star >= 3 && cfg.stars["3"].burnPct ? cfg.stars["3"].burnPct : 0;
      const lowHpRegen = star >= 3 && cfg.stars["3"].lowHpRegen ? cfg.stars["3"].lowHpRegen : 0;
      const thorns = tierCfg.thorns || 0;
      const healSelf = tierCfg.healSelf || 0;
      const doubleShotChance = tierCfg.doubleShotChance || 0;

      const nextTierCfg = cfg.tiers[tier] || null;
      const discount = Math.min(0.6, battleMods.upgradeDiscount || 0);
      const upgradeCost = nextTierCfg ? Math.max(15, Math.round(nextTierCfg.upgradeCost * (1 - discount))) : 0;

      return {
        cost,
        cooldown: cfg.cooldown,
        maxHp,
        atk,
        armor,
        interval,
        energyProduce,
        slowFactor,
        slowDuration,
        atkSlow,
        splashRadius,
        armorBreak,
        armorBreakDuration: cfg.armorBreakDuration || 4.0,
        critChance,
        critMult,
        burnPct,
        lowHpRegen,
        thorns,
        healSelf,
        doubleShotChance,
        upgradeCost,
        nextTierDesc: nextTierCfg ? nextTierCfg.desc : "已达最高阶位 (3阶)",
      };
    },

    /**
     * 护甲减伤公式：保底 1 点伤害，杜绝负伤害回血
     */
    computeDamage(rawAtk, targetArmor, armorBreak = 0) {
      const effArmor = Math.max(0, (targetArmor || 0) - (armorBreak || 0));
      return Math.max(1, Math.round(rawAtk - effArmor));
    },

    /**
     * 无尽百鬼夜行动态波次生成器（带平滑倍率递增与每 5 波强化鬼王 Boss）
     */
    generateEndlessWave(waveNum) {
      const cfg = this.levelsCfg.endless;
      const isBossWave = waveNum % cfg.bossEveryWaves === 0;
      const pool = ["lantern_imp"];
      if (waveNum >= 2) pool.push("kamaitachi");
      if (waveNum >= 3) pool.push("shield_oni");
      if (waveNum >= 4) pool.push("fox_mage");
      if (waveNum >= 5) pool.push("shadow_puppet");

      const count = Math.min(26, 4 + Math.floor(waveNum * 1.45));
      const spawns = [];
      // 无尽第 1 波保留 8.5 秒开场备战期，让小夜稳步产费启动经济
      let t = waveNum === 1 ? 8.5 : 2.4;

      if (isBossWave) {
        spawns.push({
          time: 2.5,
          row: 2,
          enemyId: "boss_shuten",
        });
        t = 5.0;
      }

      const gapBase = waveNum === 1 ? 5.5 : Math.max(0.85, 2.55 - waveNum * 0.08);
      for (let i = 0; i < count; i++) {
        const enemyId = pool[Math.floor(Math.random() * pool.length)];
        const row = Math.floor(Math.random() * 5);
        spawns.push({
          time: Math.round(t * 10) / 10,
          row,
          enemyId,
        });
        t += gapBase * (0.75 + Math.random() * 0.5);
      }

      return {
        name: isBossWave
          ? `无尽第 ${waveNum} 波 · 鬼王降临`
          : `无尽第 ${waveNum} 波 · 百鬼潮汐`,
        hpMult: Number((1 + (waveNum - 1) * cfg.hpScalePerWave).toFixed(2)),
        atkMult: Number((1 + (waveNum - 1) * cfg.atkScalePerWave).toFixed(2)),
        spawns,
      };
    },
  };

  global.GameData = GameData;
})(window);
