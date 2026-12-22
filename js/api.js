/**
 * 前后端自适应 API 层
 * - 优先探测本地 Python 后端（/api/health），全部养成/商店/战报走真实 HTTP 接口，便于 Charles 抓包测试
 * - 无后端环境（如 GitHub Pages 纯静态线上试玩）自动降级为 LocalStorage 持久化
 */
(function (global) {
  const LS_KEY = "laneguard_profile_v1";
  const LS_HIST_KEY = "laneguard_history_v1";
  const ACCOUNTS_KEY = "laneguard_accounts";
  const CURRENT_USER_KEY = "laneguard_current_user";
  const REMEMBER_KEY = "laneguard_remember_auth";

  const GUEST_USER = { isGuest: true, username: "guest", nickname: "游客" };

  // 轻量前端密码混淆哈希（双 32 位加盐哈希，避免明文存储且不依赖 HTTPS WebCrypto）
  function hashPassword(username, rawPwd) {
    const str = `lg_salt_v1::${String(username || "").toLowerCase()}::${String(rawPwd || "")}`;
    let h1 = 0x811c9dc5;
    let h2 = 5381;
    for (let i = 0; i < str.length; i++) {
      const ch = str.charCodeAt(i);
      h1 ^= ch;
      h1 = Math.imul(h1, 0x01000193) >>> 0;
      h2 = (((h2 << 5) + h2) ^ ch) >>> 0;
    }
    return `h1_${h1.toString(16).padStart(8, "0")}_${h2.toString(16).padStart(8, "0")}`;
  }

  function safeReadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function safeWriteJson(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch {}
  }

  const AuthManager = {
    getAccounts() {
      const list = safeReadJson(ACCOUNTS_KEY, []);
      return Array.isArray(list) ? list : [];
    },

    getCurrentUser() {
      const u = safeReadJson(CURRENT_USER_KEY, null);
      if (u && typeof u === "object") {
        if (u.isGuest) return Object.assign({}, GUEST_USER);
        if (u.username) {
          return {
            isGuest: false,
            username: String(u.username),
            nickname: String(u.nickname || u.username),
          };
        }
      }
      return Object.assign({}, GUEST_USER);
    },

    saveCurrentUser(user) {
      const normalized =
        !user || user.isGuest
          ? Object.assign({}, GUEST_USER)
          : {
              isGuest: false,
              username: String(user.username),
              nickname: String(user.nickname || user.username),
            };
      safeWriteJson(CURRENT_USER_KEY, normalized);
      return normalized;
    },

    getRemembered() {
      const r = safeReadJson(REMEMBER_KEY, null);
      if (r && r.remember && r.username) {
        return { remember: true, username: String(r.username) };
      }
      return { remember: false, username: "" };
    },

    saveRemembered(remember, username) {
      safeWriteJson(REMEMBER_KEY, {
        remember: !!remember,
        username: remember ? String(username || "").trim() : "",
      });
    },

    register(rawUsername, rawPassword, rawConfirm) {
      const username = String(rawUsername || "").trim();
      const password = String(rawPassword || "");
      const confirm = String(rawConfirm || "");

      if (!username) return { ok: false, error: "请输入用户名 / 昵称" };
      if (username.length < 2 || username.length > 16) {
        return { ok: false, error: "用户名长度需在 2 ~ 16 个字符之间" };
      }
      if (username.toLowerCase() === "guest" || username === "游客") {
        return { ok: false, error: "「游客」为系统保留身份，请更换其他名称" };
      }
      if (!password) return { ok: false, error: "请设置登录密码" };
      if (password.length < 4) return { ok: false, error: "密码长度至少为 4 位" };
      if (password !== confirm) return { ok: false, error: "两次输入的密码不一致，请重新确认" };

      const accounts = this.getAccounts();
      const lower = username.toLowerCase();
      if (accounts.some((a) => String(a.username || "").toLowerCase() === lower)) {
        return { ok: false, error: "该账号已存在，请直接登录或更换用户名" };
      }

      const record = {
        username,
        nickname: username,
        passwordHash: hashPassword(username, password),
        createdAt: Date.now(),
        isNewUser: true,
        guideCompleted: false,
      };
      accounts.push(record);
      safeWriteJson(ACCOUNTS_KEY, accounts);
      try {
        localStorage.setItem("isNewUser", "true");
      } catch {}

      const user = this.saveCurrentUser({
        isGuest: false,
        username: record.username,
        nickname: record.nickname,
      });
      return { ok: true, user, isNewUser: true, guideCompleted: false };
    },

    login(rawUsername, rawPassword, remember) {
      const username = String(rawUsername || "").trim();
      const password = String(rawPassword || "");

      if (!username) return { ok: false, error: "请输入账号" };
      if (!password) return { ok: false, error: "请输入密码" };

      const accounts = this.getAccounts();
      const lower = username.toLowerCase();
      const found = accounts.find((a) => String(a.username || "").toLowerCase() === lower);
      if (!found) {
        return { ok: false, error: "账号不存在，请检查输入或先注册账号" };
      }
      if (found.passwordHash !== hashPassword(found.username, password)) {
        return { ok: false, error: "密码错误，请重新输入" };
      }

      this.saveRemembered(!!remember, found.username);
      const user = this.saveCurrentUser({
        isGuest: false,
        username: found.username,
        nickname: found.nickname || found.username,
      });
      const guideCompleted = !!found.guideCompleted;
      const isNewUser = !guideCompleted && !!found.isNewUser;
      return { ok: true, user, isNewUser, guideCompleted };
    },

    loginAsGuest() {
      const user = this.saveCurrentUser(GUEST_USER);
      return { ok: true, user, isNewUser: false };
    },

    shouldShowNewbieGuide(user, profile, explicitIsNewUser = false) {
      if (explicitIsNewUser) return true;
      const cleared = Array.isArray(profile && profile.clearedLevels) ? profile.clearedLevels : [];
      if (user && !user.isGuest && user.username) {
        const lower = String(user.username).toLowerCase();
        const found = this.getAccounts().find((a) => String(a.username || "").toLowerCase() === lower);
        if (found && found.guideCompleted === true) return false;
        if (profile && profile.guide_completed === true) return false;
        if (found && found.isNewUser === true) return true;
        return cleared.length === 0;
      }
      try {
        if (localStorage.getItem("hasCompletedGuide") === "true") return false;
        if (localStorage.getItem("isNewUser") === "true") return true;
      } catch {}
      if (profile && profile.guide_completed === true) return false;
      return true;
    },

    markAccountGuideCompleted(user) {
      try {
        localStorage.setItem("hasCompletedGuide", "true");
        localStorage.setItem("isNewUser", "false");
      } catch {}
      if (user && !user.isGuest && user.username) {
        const accounts = this.getAccounts();
        const lower = String(user.username).toLowerCase();
        let changed = false;
        accounts.forEach((a) => {
          if (String(a.username || "").toLowerCase() === lower) {
            a.isNewUser = false;
            a.guideCompleted = true;
            changed = true;
          }
        });
        if (changed) safeWriteJson(ACCOUNTS_KEY, accounts);
      }
    },
  };

  function getActiveStorageKeys(user) {
    if (!user || user.isGuest || !user.username) {
      return {
        profileKey: LS_KEY,
        historyKey: LS_HIST_KEY,
        cuisineKey: "laneguard_cuisine_v1",
      };
    }
    const safeId = encodeURIComponent(user.username.toLowerCase());
    return {
      profileKey: `laneguard_profile_user_${safeId}`,
      historyKey: `laneguard_history_user_${safeId}`,
      cuisineKey: `laneguard_cuisine_user_${safeId}`,
    };
  }

  // ================= 灵膳食材、料理配方与式神喜好配置（纯前端数据表） =================
  const CUISINE_REFRESH_COST = 20;
  const AFFECTION_EXP_TABLE = [0, 80, 110, 140, 170, 200, 240, 280, 320, 360];

  const INGREDIENTS = [
    { id: "chicken", name: "鸡腿", icon: "🍗", kind: "ingredient", price: 20, desc: "鲜嫩多汁的新鲜鸡腿，炙烤与油炸皆宜" },
    { id: "flour", name: "面粉", icon: "🌾", kind: "ingredient", price: 15, desc: "石磨细研灵麦粉，可裹衣油炸或手打拉面" },
    { id: "oil", name: "食用油", icon: "🍶", kind: "ingredient", price: 15, desc: "清亮菜籽油，煎炸炙烤激香必备" },
    { id: "tomato", name: "番茄", icon: "🍅", kind: "ingredient", price: 15, desc: "饱满多汁的现世红番茄，酸甜开胃" },
    { id: "matcha", name: "抹茶", icon: "🍵", kind: "ingredient", price: 20, desc: "宇治初摘茶粉，茶韵清冽回甘" },
    { id: "rock_sugar", name: "冰糖", icon: "🧊", kind: "ingredient", price: 15, desc: "晶莹剔透的古法冰糖，清甜润口" },
    { id: "red_bean", name: "红豆", icon: "🫘", kind: "ingredient", price: 18, desc: "甘甜沙糯的基础甜品原料，熬馅制果皆佳" },
    { id: "salmon", name: "三文鱼", icon: "🐟", kind: "ingredient", price: 24, desc: "新鲜肥美的橘红海味，适合刺身、饭团与煮汤" },
    { id: "nori", name: "海苔", icon: "🌿", kind: "ingredient", price: 16, desc: "炭火焙烤的酥脆海苔，提鲜增香的和风配料" },
    { id: "egg", name: "鸡蛋", icon: "🥚", kind: "ingredient", price: 16, desc: "百搭嫩滑的灵鸡鲜蛋，拉面、寿喜烧与甜点必备" },
  ];

  const RECIPES = [
    {
      id: "fried_chicken",
      name: "炸鸡腿",
      icon: "🍗",
      kind: "dish",
      price: 68,
      recipe: { chicken: 1, flour: 1, oil: 1 },
      bestUnits: ["chika", "hitate"],
      likeUnits: [],
      bestExp: 80,
      likeExp: 50,
      baseExp: 30,
      desc: "金黄酥脆的唐扬炸鸡腿，香气四溢，极易令爱肉式神眉开眼笑",
    },
    {
      id: "tomato_noodles",
      name: "番茄浓汤面",
      icon: "🍜",
      kind: "dish",
      price: 46,
      recipe: { tomato: 1, flour: 1 },
      bestUnits: [],
      likeUnits: ["yukine", "ran", "hitate"],
      bestExp: 80,
      likeExp: 50,
      baseExp: 30,
      desc: "酸甜浓郁的手打番茄拉面，热气腾腾暖胃舒心",
    },
    {
      id: "roast_chicken",
      name: "炙烤鸡腿",
      icon: "🍖",
      kind: "dish",
      price: 48,
      recipe: { chicken: 1, oil: 1 },
      bestUnits: ["ran"],
      likeUnits: ["chika"],
      bestExp: 80,
      likeExp: 50,
      baseExp: 30,
      desc: "炭火刷油炙烤鸡腿，焦香四溢、肉汁饱满",
    },
    {
      id: "matcha_ice",
      name: "抹茶雪糕",
      icon: "🍨",
      kind: "dish",
      price: 48,
      recipe: { matcha: 1, rock_sugar: 1 },
      bestUnits: ["sayo", "yukine"],
      likeUnits: [],
      bestExp: 80,
      likeExp: 50,
      baseExp: 30,
      desc: "宇治清苦茶香与清甜冰糖交织的沁凉雪糕",
    },
    {
      id: "sweet_tomato",
      name: "糖醋番茄",
      icon: "🥗",
      kind: "dish",
      price: 42,
      recipe: { tomato: 1, rock_sugar: 1 },
      bestUnits: [],
      likeUnits: ["sayo"],
      bestExp: 80,
      likeExp: 50,
      baseExp: 30,
      desc: "晶莹冰糖蜜渍的酸甜番茄，清凉爽口",
    },
    {
      id: "sanshoku_dango",
      name: "三色团子",
      icon: "🍡",
      kind: "dish",
      price: 62,
      recipe: { flour: 1, red_bean: 1, rock_sugar: 1 },
      bestUnits: ["sayo"],
      likeUnits: ["yukine"],
      bestExp: 85,
      likeExp: 55,
      baseExp: 35,
      desc: "樱粉、白玉、抹茶三色软糯团子串，甜而不腻的和风花见名点",
    },
    {
      id: "salmon_onigiri",
      name: "三文鱼饭团",
      icon: "🍙",
      kind: "dish",
      price: 68,
      recipe: { salmon: 1, nori: 1, flour: 1 },
      bestUnits: ["ran"],
      likeUnits: ["hitate"],
      bestExp: 85,
      likeExp: 55,
      baseExp: 35,
      desc: "酥脆海苔包裹饱满饭团与炙烤三文鱼松，行军途中极佳灵膳",
    },
    {
      id: "flame_sukiyaki",
      name: "炽焰寿喜烧",
      icon: "🍲",
      kind: "dish",
      price: 76,
      recipe: { chicken: 1, egg: 1, tomato: 1 },
      bestUnits: ["chika"],
      likeUnits: ["hitate"],
      bestExp: 90,
      likeExp: 60,
      baseExp: 35,
      desc: "滚烫铁锅慢炖鸡腿与酸甜番茄，佐嫩滑鲜蛋液，热辣酣畅",
    },
    {
      id: "tamago_ramen",
      name: "玉子拉面",
      icon: "🍜",
      kind: "dish",
      price: 64,
      recipe: { flour: 1, egg: 1, nori: 1 },
      bestUnits: ["hitate"],
      likeUnits: ["ran"],
      bestExp: 85,
      likeExp: 55,
      baseExp: 35,
      desc: "浓汤劲道拉面配双份流心溏心玉子与脆海苔，饱腹提神",
    },
    {
      id: "matcha_daifuku",
      name: "抹茶红豆大福",
      icon: "🍵",
      kind: "dish",
      price: 72,
      recipe: { matcha: 1, red_bean: 1, rock_sugar: 1 },
      bestUnits: ["yukine"],
      likeUnits: ["sayo"],
      bestExp: 90,
      likeExp: 60,
      baseExp: 35,
      desc: "宇治抹茶冰皮裹住绵密赤豆沙与冰糖心，清雅甘润",
    },
  ];

  // 自动由食谱聚合各式神的最爱 / 喜欢清单（同时兼容旧的 best / like 单值字段）
  const UNIT_PREFS = {};
  ["sayo", "hitate", "ran", "yukine", "chika"].forEach((uid) => {
    const bestIds = RECIPES.filter((r) => (r.bestUnits || []).includes(uid)).map((r) => r.id);
    const likeIds = RECIPES.filter((r) => (r.likeUnits || []).includes(uid)).map((r) => r.id);
    UNIT_PREFS[uid] = {
      best: bestIds[0] || "",
      like: likeIds[0] || "",
      bestIds,
      likeIds,
    };
  });

  const ITEM_MAP = {};
  INGREDIENTS.forEach((it) => (ITEM_MAP[it.id] = it));
  RECIPES.forEach((it) => (ITEM_MAP[it.id] = it));

  const CuisineData = {
    INGREDIENTS,
    RECIPES,
    UNIT_PREFS,
    REFRESH_COST: CUISINE_REFRESH_COST,

    getItem(id) {
      return ITEM_MAP[id] || null;
    },

    getExpNeed(level) {
      const lv = Math.max(1, Math.min(10, Number(level) || 1));
      if (lv >= 10) return 0;
      return AFFECTION_EXP_TABLE[lv] || 120;
    },

    getFeedInfo(unitId, itemId) {
      const item = ITEM_MAP[itemId];
      if (!item) return { exp: 0, tier: "raw", label: "" };
      if (item.kind === "ingredient") {
        return { exp: 5, tier: "raw", label: "生食材（建议合成料理）" };
      }
      if ((item.bestUnits || []).includes(unitId)) {
        return { exp: item.bestExp || 80, tier: "best", label: "最爱暴击 1.6×" };
      }
      if ((item.likeUnits || []).includes(unitId)) {
        return { exp: item.likeExp || 50, tier: "like", label: "喜爱加成" };
      }
      return { exp: item.baseExp || 30, tier: "normal", label: "常规料理" };
    },

    getDishFans(dishId) {
      const item = ITEM_MAP[dishId];
      const unitNames = { sayo: "小夜", hitate: "绯盾", ran: "岚", yukine: "雪音", chika: "炽华" };
      if (!item || item.kind !== "dish") {
        return { bestFor: [], likeFor: [], bestExp: 80, likeExp: 50, baseExp: 30 };
      }
      return {
        bestFor: (item.bestUnits || []).map((uid) => unitNames[uid] || uid),
        likeFor: (item.likeUnits || []).map((uid) => unitNames[uid] || uid),
        bestExp: item.bestExp || 80,
        likeExp: item.likeExp || 50,
        baseExp: item.baseExp || 30,
      };
    },

    rollShopItems() {
      // 固定 6 个随机商品槽位：4 份基础食材（每份 1~2 个）+ 2 道成品料理（每份 1 道）
      const ingPool = [...INGREDIENTS].sort(() => Math.random() - 0.5);
      const dishPool = [...RECIPES].sort(() => Math.random() - 0.5);
      const slots = [];
      for (let i = 0; i < 4; i++) {
        const it = ingPool[i % ingPool.length];
        const qty = Math.random() < 0.45 ? 2 : 1;
        slots.push({
          slotId: `slot_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 5)}`,
          itemId: it.id,
          qty,
          price: qty === 2 ? Math.round(it.price * 1.85) : it.price,
          purchased: false,
        });
      }
      for (let i = 0; i < 2; i++) {
        const it = dishPool[i % dishPool.length];
        slots.push({
          slotId: `slot_${Date.now()}_${i + 4}_${Math.random().toString(36).slice(2, 5)}`,
          itemId: it.id,
          qty: 1,
          price: it.price,
          purchased: false,
        });
      }
      return slots;
    },

    rollBattleDrops(mode, levelId, wavesCleared, victory) {
      const lv = Math.max(1, Number(levelId) || 1);
      const waves = Math.max(0, Number(wavesCleared) || 0);
      const isStoryWin = mode === "story" && !!victory;
      const isEndlessSettle = mode === "endless";
      if (!isStoryWin && !isEndlessSettle) return [];

      let minCount = 2;
      let maxCount = 3;
      if (isStoryWin) {
        if (lv >= 5) {
          minCount = 4;
          maxCount = 5;
        } else if (lv >= 3) {
          minCount = 3;
          maxCount = 5;
        } else {
          // 第 1~2 幕至少掉落 2 份基础食材（2~3 份）
          minCount = 2;
          maxCount = 3;
        }
      } else {
        // 无尽模式结算：高波次掉 3~5 份，低波次保底 2~3 份
        if (waves >= 6) {
          minCount = 4;
          maxCount = 5;
        } else if (waves >= 3) {
          minCount = 3;
          maxCount = 5;
        } else {
          minCount = 2;
          maxCount = 3;
        }
      }

      const total = minCount + Math.floor(Math.random() * (maxCount - minCount + 1));
      const map = {};
      for (let i = 0; i < total; i++) {
        const picked = INGREDIENTS[Math.floor(Math.random() * INGREDIENTS.length)];
        map[picked.id] = (map[picked.id] || 0) + 1;
      }
      return Object.entries(map).map(([id, count]) => ({ id, count }));
    },
  };

  function defaultCuisineData(profile) {
    const affection = {};
    const unitIds = ["sayo", "hitate", "ran", "yukine", "chika"];
    unitIds.forEach((uid) => {
      const existingLv =
        profile && profile.units && profile.units[uid] && profile.units[uid].level
          ? Math.max(1, Math.min(10, Number(profile.units[uid].level)))
          : 1;
      affection[uid] = { level: existingLv, exp: 0 };
    });
    return {
      inventory: {},
      affection,
      shopItems: CuisineData.rollShopItems(),
      shopRefreshedAt: Date.now(),
      shopRefreshCost: CUISINE_REFRESH_COST,
      backendSoulSpent: 0,
    };
  }

  function loadCuisineData(user, profile) {
    const { cuisineKey } = getActiveStorageKeys(user);
    const base = defaultCuisineData(profile);
    const raw = safeReadJson(cuisineKey, null);
    let dirty = !raw;
    const data = raw && typeof raw === "object" ? Object.assign(base, raw) : base;

    if (!data.inventory || typeof data.inventory !== "object") {
      data.inventory = {};
      dirty = true;
    }
    if (!data.affection || typeof data.affection !== "object") {
      data.affection = base.affection;
      dirty = true;
    }
    // 兼容迁移旧存档等级 -> 好感度等级，确保老玩家战力绝不倒退
    ["sayo", "hitate", "ran", "yukine", "chika"].forEach((uid) => {
      const existingLv =
        profile && profile.units && profile.units[uid] && profile.units[uid].level
          ? Math.max(1, Math.min(10, Number(profile.units[uid].level)))
          : 1;
      if (!data.affection[uid]) {
        data.affection[uid] = { level: existingLv, exp: 0 };
        dirty = true;
      } else {
        const curLv = Math.max(1, Math.min(10, Number(data.affection[uid].level) || 1));
        if (existingLv > curLv) {
          data.affection[uid].level = existingLv;
          dirty = true;
        } else {
          data.affection[uid].level = curLv;
        }
        data.affection[uid].exp = Math.max(0, Number(data.affection[uid].exp) || 0);
        if (data.affection[uid].level >= 10) data.affection[uid].exp = 0;
      }
    });
    if (!Array.isArray(data.shopItems) || data.shopItems.length !== 6) {
      data.shopItems = CuisineData.rollShopItems();
      data.shopRefreshedAt = Date.now();
      dirty = true;
    }
    data.shopRefreshCost = CUISINE_REFRESH_COST;
    data.backendSoulSpent = Math.max(0, Number(data.backendSoulSpent) || 0);

    if (dirty) {
      safeWriteJson(cuisineKey, data);
    }
    return data;
  }

  function saveCuisineData(user, data) {
    const { cuisineKey } = getActiveStorageKeys(user);
    safeWriteJson(cuisineKey, data);
  }

  // 将好感度等级与灵膳数据挂载到 profile，保持战力成长公式 100% 统一挂钩
  function hydrateProfileWithCuisine(profile, user, isBackend) {
    const cuisine = loadCuisineData(user, profile);
    if (!profile.units) profile.units = defaultProfile().units;
    Object.keys(cuisine.affection).forEach((uid) => {
      if (!profile.units[uid]) profile.units[uid] = { level: 1, star: 1 };
      profile.units[uid].level = cuisine.affection[uid].level;
    });
    if (isBackend && cuisine.backendSoulSpent > 0) {
      profile.soul = Math.max(0, (Number(profile.soul) || 0) - cuisine.backendSoulSpent);
    }
    profile.inventory = Object.assign({}, cuisine.inventory);
    profile.affection = cuisine.affection;
    profile.shopItems = cuisine.shopItems;
    return cuisine;
  }

  const SHOP_ITEMS = [
    {
      id: "shrine_blessing",
      name: "神社灵脉祈福",
      desc: "永久增加每局初始灵力 +15（最多叠加 5 次）",
      costSoul: 90,
      maxCount: 5,
    },
    {
      id: "soul_talisman",
      name: "镇魂御守",
      desc: "永久增加每局结界生命 +1（最多叠加 2 次）",
      costSoul: 160,
      maxCount: 2,
    },
    {
      id: "endless_pass",
      name: "百鬼夜行通行令",
      desc: "立即提前解锁「🔥无尽百鬼夜行」无限关卡模式（通关主线 6 关也会免费解锁）",
      costSoul: 50,
      maxCount: 1,
    },
  ];

  function genRequestId(prefix) {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  }

  function defaultProfile() {
    return {
      playerName: "守界人",
      soul: 120,
      clearedLevels: [],
      unlockedUnits: ["sayo", "hitate", "ran"],
      units: {
        sayo: { level: 1, star: 1 },
        hitate: { level: 1, star: 1 },
        ran: { level: 1, star: 1 },
        yukine: { level: 1, star: 1 },
        chika: { level: 1, star: 1 },
      },
      shopOwned: {
        shrine_blessing: 0,
        soul_talisman: 0,
        endless_pass: 0,
      },
      bestEndlessWave: 0,
      endlessUnlocked: false,
      totalKills: 0,
      guide_completed: false,
    };
  }

  function loadLocalProfile(user) {
    const { profileKey } = getActiveStorageKeys(user);
    const base = defaultProfile();
    if (user && !user.isGuest && user.nickname) {
      base.playerName = user.nickname;
    }
    try {
      const raw = localStorage.getItem(profileKey);
      if (!raw) return base;
      const merged = Object.assign(base, JSON.parse(raw));
      if (user && !user.isGuest && user.nickname) {
        merged.playerName = user.nickname;
      }
      return merged;
    } catch {
      return base;
    }
  }

  function saveLocalProfile(prof, user) {
    const { profileKey } = getActiveStorageKeys(user);
    localStorage.setItem(profileKey, JSON.stringify(prof));
  }

  function loadLocalHistory(user) {
    const { historyKey } = getActiveStorageKeys(user);
    try {
      return JSON.parse(localStorage.getItem(historyKey) || "[]");
    } catch {
      return [];
    }
  }

  function saveLocalHistory(list, user) {
    const { historyKey } = getActiveStorageKeys(user);
    localStorage.setItem(historyKey, JSON.stringify(list.slice(0, 20)));
  }

  const ApiClient = {
    serverAvailable: false,
    currentUser: AuthManager.getCurrentUser(),
    mode: "offline", // "backend" | "offline"
    state: null,

    _useBackend() {
      // 游客模式沿用原有默认存档（本地有后端时连 SQLite，无后端时连 laneguard_profile_v1）；
      // 已注册前端账号一律走独立 localStorage 存档，严防覆盖默认/游客进度！
      return this.serverAvailable && (!this.currentUser || this.currentUser.isGuest);
    },

    async setCurrentUser(user) {
      this.currentUser = AuthManager.saveCurrentUser(user);
      this.mode = this._useBackend() ? "backend" : "offline";
      return this.fetchState();
    },

    async completeGuide() {
      const user = this.currentUser || AuthManager.getCurrentUser();
      AuthManager.markAccountGuideCompleted(user);
      if (this.state && this.state.profile) {
        this.state.profile.guide_completed = true;
      }
      if (!this._useBackend()) {
        const prof = loadLocalProfile(user);
        prof.guide_completed = true;
        saveLocalProfile(prof, user);
      }
      if (this.serverAvailable) {
        try {
          const res = await fetch("/api/guide/complete", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              guide_completed: true,
              username: user && !user.isGuest ? user.username : "guest",
              isGuest: !user || !!user.isGuest,
            }),
          });
          if (res.ok) {
            const data = await res.json();
            if (this._useBackend() && this.state && data && data.profile) {
              this.state.profile.guide_completed = true;
            }
            return { ok: true, guide_completed: true, remote: true };
          }
        } catch {}
      }
      return { ok: true, guide_completed: true, remote: false };
    },

    _isLocalBackendHost() {
      try {
        const loc = global.location;
        if (!loc || (loc.protocol !== "http:" && loc.protocol !== "https:")) return false;
        const host = String(loc.hostname || "").toLowerCase();
        return host === "localhost" || host === "127.0.0.1";
      } catch {
        return false;
      }
    },

    async init() {
      this.currentUser = AuthManager.getCurrentUser();
      this.serverAvailable = false;
      if (this._isLocalBackendHost()) {
        try {
          const res = await fetch("/api/health", { cache: "no-store" });
          if (res.ok) {
            const j = await res.json();
            if (j && j.status === "ok") {
              this.serverAvailable = true;
            }
          }
        } catch {
          this.serverAvailable = false;
        }
      }
      this.mode = this._useBackend() ? "backend" : "offline";
      return this.fetchState();
    },

    async fetchState() {
      const user = this.currentUser;
      if (this._useBackend()) {
        this.mode = "backend";
        const res = await fetch("/api/state", { cache: "no-store" });
        const data = await res.json();
        const cuisine = hydrateProfileWithCuisine(data.profile, user, true);
        data.cuisineShop = {
          items: cuisine.shopItems,
          refreshedAt: cuisine.shopRefreshedAt,
          refreshCost: cuisine.shopRefreshCost,
        };
        this.state = data;
        return data;
      }
      this.mode = "offline";
      const profile = loadLocalProfile(user);
      const cuisine = hydrateProfileWithCuisine(profile, user, false);
      const history = loadLocalHistory(user);
      const endlessLeaderboard = history
        .filter((h) => h.mode === "endless")
        .sort((a, b) => b.waves_cleared - a.waves_cleared || b.kills - a.kills)
        .slice(0, 10);
      this.state = {
        ok: true,
        mode: "offline",
        profile,
        shopItems: SHOP_ITEMS,
        cuisineShop: {
          items: cuisine.shopItems,
          refreshedAt: cuisine.shopRefreshedAt,
          refreshCost: cuisine.shopRefreshCost,
        },
        history,
        endlessLeaderboard,
      };
      return this.state;
    },

    async _post(url, body) {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || `请求失败 (${res.status})`);
      }
      return data;
    },

    async upgradeUnit(unitId) {
      if (this._useBackend()) {
        const resp = await this._post("/api/unit/upgrade", {
          unitId,
          requestId: genRequestId("upg"),
        });
        await this.fetchState();
        return resp;
      }
      const user = this.currentUser;
      const prof = loadLocalProfile(user);
      if (!prof.unlockedUnits.includes(unitId)) throw new Error("该式神尚未收服解锁");
      const u = prof.units[unitId];
      if (u.level >= 10) throw new Error("已达满级 (Lv.10)");
      const cost = global.GameData.getLevelUpCost(u.level);
      if (prof.soul < cost) throw new Error(`魂玉不足，升级需要 ${cost} 魂玉`);
      prof.soul -= cost;
      u.level += 1;
      saveLocalProfile(prof, user);
      await this.fetchState();
      return { ok: true, unitId, newLevel: u.level, cost, profile: prof };
    },

    async starUpUnit(unitId) {
      if (this._useBackend()) {
        const curProf = this.state && this.state.profile;
        if (curProf && curProf.units && curProf.units[unitId]) {
          const need = global.GameData.getStarUpCost(curProf.units[unitId].star);
          if (curProf.soul < need) throw new Error(`魂玉不足，升星需要 ${need} 魂玉`);
        }
        const resp = await this._post("/api/unit/star", {
          unitId,
          requestId: genRequestId("star"),
        });
        await this.fetchState();
        return resp;
      }
      const user = this.currentUser;
      const prof = loadLocalProfile(user);
      if (!prof.unlockedUnits.includes(unitId)) throw new Error("该式神尚未收服解锁");
      const u = prof.units[unitId];
      if (u.star >= 3) throw new Error("已达最高星级 (3★)");
      const cost = global.GameData.getStarUpCost(u.star);
      if (prof.soul < cost) throw new Error(`魂玉不足，升星需要 ${cost} 魂玉`);
      prof.soul -= cost;
      u.star += 1;
      saveLocalProfile(prof, user);
      await this.fetchState();
      return { ok: true, unitId, newStar: u.star, cost, profile: prof };
    },

    async shopBuy(itemId, qty = 1) {
      if (this._useBackend()) {
        const itemDef = SHOP_ITEMS.find((i) => i.id === itemId);
        const curProf = this.state && this.state.profile;
        if (itemDef && curProf && curProf.soul < itemDef.costSoul * qty) {
          throw new Error(`魂玉不足，需要 ${itemDef.costSoul * qty} 魂玉`);
        }
        const resp = await this._post("/api/shop/buy", {
          itemId,
          qty,
          requestId: genRequestId("shop"),
        });
        await this.fetchState();
        return resp;
      }
      const item = SHOP_ITEMS.find((i) => i.id === itemId);
      if (!item) throw new Error("商品不存在");
      const user = this.currentUser;
      const prof = loadLocalProfile(user);
      const owned = prof.shopOwned[itemId] || 0;
      if (owned + qty > item.maxCount) throw new Error(`已达上限 (${owned}/${item.maxCount})`);
      const total = item.costSoul * qty;
      if (prof.soul < total) throw new Error(`魂玉不足，需要 ${total} 魂玉`);
      prof.soul -= total;
      prof.shopOwned[itemId] = owned + qty;
      if (itemId === "endless_pass") prof.endlessUnlocked = true;
      saveLocalProfile(prof, user);
      await this.fetchState();
      return { ok: true, itemId, qty, cost: total, profile: prof };
    },

    // ================= 灵膳商店、料理合成与好感度投喂 API =================
    async feedUnit(unitId, itemId) {
      const user = this.currentUser;
      const isBackend = this._useBackend();
      const curProf = (this.state && this.state.profile) || loadLocalProfile(user);
      if (!curProf.unlockedUnits || !curProf.unlockedUnits.includes(unitId)) {
        throw new Error("该式神尚未收服解锁，无法投喂");
      }
      const item = CuisineData.getItem(itemId);
      if (!item) throw new Error("物品不存在");

      const cuisine = loadCuisineData(user, curProf);
      const owned = cuisine.inventory[itemId] || 0;
      if (owned <= 0) throw new Error(`背包中没有「${item.name}」`);

      const aff = cuisine.affection[unitId] || { level: 1, exp: 0 };
      if (aff.level >= 10) throw new Error("该式神好感度已达上限 (Lv.10)");

      const feedInfo = CuisineData.getFeedInfo(unitId, itemId);
      cuisine.inventory[itemId] = owned - 1;
      if (cuisine.inventory[itemId] <= 0) delete cuisine.inventory[itemId];

      const oldLevel = aff.level;
      aff.exp += feedInfo.exp;
      while (aff.level < 10) {
        const need = CuisineData.getExpNeed(aff.level);
        if (need > 0 && aff.exp >= need) {
          aff.exp -= need;
          aff.level += 1;
        } else {
          break;
        }
      }
      if (aff.level >= 10) aff.exp = 0;
      cuisine.affection[unitId] = aff;
      saveCuisineData(user, cuisine);

      // 离线/多账号模式下同步更新本地 profile.units[unitId].level
      if (!isBackend) {
        const prof = loadLocalProfile(user);
        if (prof.units && prof.units[unitId]) {
          prof.units[unitId].level = aff.level;
        }
        saveLocalProfile(prof, user);
      }
      await this.fetchState();
      return {
        ok: true,
        unitId,
        itemId,
        itemName: item.name,
        itemIcon: item.icon,
        expGain: feedInfo.exp,
        feedTier: feedInfo.tier,
        feedLabel: feedInfo.label,
        oldLevel,
        newLevel: aff.level,
        leveledUp: aff.level > oldLevel,
        exp: aff.exp,
        expNeed: CuisineData.getExpNeed(aff.level),
      };
    },

    async craftDish(dishId) {
      const dish = RECIPES.find((r) => r.id === dishId);
      if (!dish) throw new Error("食谱不存在");
      const user = this.currentUser;
      const curProf = (this.state && this.state.profile) || loadLocalProfile(user);
      const cuisine = loadCuisineData(user, curProf);

      for (const [ingId, need] of Object.entries(dish.recipe)) {
        const have = cuisine.inventory[ingId] || 0;
        if (have < need) {
          const ing = CuisineData.getItem(ingId);
          throw new Error(`材料不足：缺少「${ing ? ing.name : ingId}」`);
        }
      }
      for (const [ingId, need] of Object.entries(dish.recipe)) {
        cuisine.inventory[ingId] = (cuisine.inventory[ingId] || 0) - need;
        if (cuisine.inventory[ingId] <= 0) delete cuisine.inventory[ingId];
      }
      cuisine.inventory[dish.id] = (cuisine.inventory[dish.id] || 0) + 1;
      saveCuisineData(user, cuisine);
      await this.fetchState();
      return { ok: true, dishId: dish.id, dishName: dish.name, dishIcon: dish.icon };
    },

    async buyCuisineShopItem(slotId) {
      const user = this.currentUser;
      const isBackend = this._useBackend();
      const curProf = (this.state && this.state.profile) || loadLocalProfile(user);
      const cuisine = loadCuisineData(user, curProf);
      const slot = cuisine.shopItems.find((s) => s.slotId === slotId);
      if (!slot) throw new Error("该商品已刷新过期");
      if (slot.purchased) throw new Error("该货位已售罄，可刷新货物");

      const item = CuisineData.getItem(slot.itemId);
      if (!item) throw new Error("商品配置无效");
      if (curProf.soul < slot.price) {
        throw new Error(`魂玉不足，购买需要 ${slot.price} 魂玉`);
      }

      if (isBackend) {
        cuisine.backendSoulSpent = (cuisine.backendSoulSpent || 0) + slot.price;
      } else {
        const prof = loadLocalProfile(user);
        if (prof.soul < slot.price) throw new Error(`魂玉不足，购买需要 ${slot.price} 魂玉`);
        prof.soul -= slot.price;
        saveLocalProfile(prof, user);
      }
      slot.purchased = true;
      cuisine.inventory[slot.itemId] = (cuisine.inventory[slot.itemId] || 0) + slot.qty;
      saveCuisineData(user, cuisine);
      await this.fetchState();
      return { ok: true, itemId: slot.itemId, itemName: item.name, itemIcon: item.icon, qty: slot.qty, cost: slot.price };
    },

    async refreshCuisineShop() {
      const user = this.currentUser;
      const isBackend = this._useBackend();
      const curProf = (this.state && this.state.profile) || loadLocalProfile(user);
      const cost = CUISINE_REFRESH_COST;
      if (curProf.soul < cost) {
        throw new Error(`魂玉不足，刷新货物需要 ${cost} 魂玉`);
      }
      const cuisine = loadCuisineData(user, curProf);
      if (isBackend) {
        cuisine.backendSoulSpent = (cuisine.backendSoulSpent || 0) + cost;
      } else {
        const prof = loadLocalProfile(user);
        if (prof.soul < cost) throw new Error(`魂玉不足，刷新货物需要 ${cost} 魂玉`);
        prof.soul -= cost;
        saveLocalProfile(prof, user);
      }
      cuisine.shopItems = CuisineData.rollShopItems();
      cuisine.shopRefreshedAt = Date.now();
      saveCuisineData(user, cuisine);
      await this.fetchState();
      return { ok: true, cost, items: cuisine.shopItems };
    },

    async submitBattle(report) {
      const droppedIngredients = Array.isArray(report.droppedIngredients)
        ? report.droppedIngredients
        : CuisineData.rollBattleDrops(report.mode, report.levelId, report.wavesCleared, report.victory);
      const payload = {
        mode: report.mode,
        levelId: report.levelId,
        levelName: report.levelName,
        victory: report.victory,
        wavesCleared: report.wavesCleared,
        kills: report.kills,
        durationSec: report.durationSec,
        requestId: genRequestId("bat"),
      };
      const grantDrops = (profile) => {
        if (!droppedIngredients.length || report._dropsPersisted) return;
        report._dropsPersisted = true;
        const cuisine = loadCuisineData(this.currentUser, profile);
        droppedIngredients.forEach((d) => {
          if (!d || !d.id || !(d.count > 0)) return;
          cuisine.inventory[d.id] = (cuisine.inventory[d.id] || 0) + d.count;
        });
        saveCuisineData(this.currentUser, cuisine);
      };

      if (this._useBackend()) {
        try {
          const resp = await this._post("/api/battle/submit", payload);
          grantDrops(resp.profile || (this.state && this.state.profile));
          await this.fetchState();
          return Object.assign({}, resp, { droppedIngredients });
        } catch (err) {
          // 即使后端上报异常，仍确保本次通关/无尽掉落的基础食材写入当前账号背包
          grantDrops(this.state && this.state.profile);
          if (this.state && this.state.profile) {
            hydrateProfileWithCuisine(this.state.profile, this.currentUser, true);
          }
          throw err;
        }
      }
      const user = this.currentUser;
      const prof = loadLocalProfile(user);
      let rewardSoul = 0;
      const unlockedNow = [];
      if (report.mode === "story") {
        const lv = global.GameData.getLevel(report.levelId);
        if (report.victory) {
          const isFirst = !prof.clearedLevels.includes(report.levelId);
          rewardSoul = lv.rewardSoul + (isFirst ? lv.firstClearBonus : 0);
          if (isFirst) {
            prof.clearedLevels.push(report.levelId);
            prof.clearedLevels.sort((a, b) => a - b);
          }
          if (lv.unlockUnit && !prof.unlockedUnits.includes(lv.unlockUnit)) {
            prof.unlockedUnits.push(lv.unlockUnit);
            unlockedNow.push(lv.unlockUnit);
          }
          const nextLv = global.GameData.getLevel(report.levelId + 1);
          if (nextLv && nextLv.unlockUnit && !prof.unlockedUnits.includes(nextLv.unlockUnit)) {
            prof.unlockedUnits.push(nextLv.unlockUnit);
            unlockedNow.push(nextLv.unlockUnit);
          }
          if (report.levelId === 6) prof.endlessUnlocked = true;
        } else {
          rewardSoul = Math.min(40, report.kills * 2);
        }
      } else {
        const perWave = global.GameData.levelsCfg.endless.soulPerWave;
        rewardSoul = report.wavesCleared * perWave + Math.min(80, report.kills);
        if (report.wavesCleared > prof.bestEndlessWave) {
          prof.bestEndlessWave = report.wavesCleared;
        }
      }
      prof.soul += rewardSoul;
      prof.totalKills += report.kills;
      saveLocalProfile(prof, user);
      grantDrops(prof);

      const history = loadLocalHistory(user);
      history.unshift({
        mode: report.mode,
        level_id: report.levelId || 0,
        player_name: prof.playerName || "守界人",
        victory: report.victory ? 1 : 0,
        waves_cleared: report.wavesCleared,
        kills: report.kills,
        duration_sec: Math.round(report.durationSec * 10) / 10,
        reward_soul: rewardSoul,
        created_at: Date.now() / 1000,
      });
      saveLocalHistory(history, user);
      await this.fetchState();
      return { ok: true, rewardSoul, unlockedNow, droppedIngredients, profile: prof };
    },

    async debugGrant(soul = 600, unlockAll = true) {
      if (this._useBackend()) {
        const resp = await this._post("/api/debug/grant", { soul, unlockAll });
        await this.fetchState();
        return resp;
      }
      const user = this.currentUser;
      const prof = loadLocalProfile(user);
      prof.soul += soul;
      if (unlockAll) {
        prof.unlockedUnits = global.GameData.unitsCfg.units.map((u) => u.id);
        prof.endlessUnlocked = true;
      }
      saveLocalProfile(prof, user);
      await this.fetchState();
      return { ok: true, profile: prof };
    },

    async resetProfile() {
      const { profileKey, historyKey, cuisineKey } = getActiveStorageKeys(this.currentUser);
      localStorage.removeItem(cuisineKey);
      if (this._useBackend()) {
        const resp = await this._post("/api/debug/reset", {});
        await this.fetchState();
        return resp;
      }
      localStorage.removeItem(profileKey);
      localStorage.removeItem(historyKey);
      await this.fetchState();
      return { ok: true };
    },
  };

  global.CuisineData = CuisineData;
  global.AuthManager = AuthManager;
  global.ApiClient = ApiClient;
})(window);
