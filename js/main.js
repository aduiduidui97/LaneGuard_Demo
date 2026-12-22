/**
 * 全局应用入口与视图调度
 */
(function (global) {
  let engine = null;
  let lastLaunchConfig = null;
  const DEFEAT_SAYO_VOICE_URL = "assets/voice/sayo_defeat_tip.mp3";
  let defeatSayoVoiceTimer = null;
  let defeatSayoVoicePlaying = false;

  function stopDefeatSayoVoice() {
    if (defeatSayoVoiceTimer) {
      clearTimeout(defeatSayoVoiceTimer);
      defeatSayoVoiceTimer = null;
    }
    if (defeatSayoVoicePlaying) {
      defeatSayoVoicePlaying = false;
      try {
        if (global.SfxEngine && typeof global.SfxEngine.stopAllVoices === "function") {
          global.SfxEngine.stopAllVoices();
        }
      } catch {}
    }
  }

  function playDefeatSayoVoice() {
    stopDefeatSayoVoice();
    try {
      const am = global.AudioManager;
      if (am && (am.isMuted() || am.state.voiceVolume <= 0)) return;
      if (global.SfxEngine && typeof global.SfxEngine.playVoiceUrl === "function") {
        defeatSayoVoicePlaying = true;
        global.SfxEngine.playVoiceUrl(DEFEAT_SAYO_VOICE_URL, {
          volume: 0.96,
          priority: 3,
          force: true,
          onEnd: () => {
            defeatSayoVoicePlaying = false;
          },
        });
      }
    } catch {
      defeatSayoVoicePlaying = false;
    }
  }

  function triggerDefeatSayoBounce() {
    const artWrap = document.getElementById("defeatSayoArtWrap");
    if (!artWrap) return;
    artWrap.classList.remove("is-bounce");
    void artWrap.offsetWidth;
    artWrap.classList.add("is-bounce");
  }

  function showDefeatSayoMascot() {
    stopDefeatSayoVoice();
    const defeatImg = document.getElementById("defeatSayoImg");
    if (defeatImg && !defeatImg.getAttribute("src") && defeatImg.dataset && defeatImg.dataset.src) {
      defeatImg.setAttribute("src", defeatImg.dataset.src);
    }
    const mascotEl = document.getElementById("defeatSayoMascot");
    const bubbleEl = document.getElementById("defeatSayoBubble");
    if (mascotEl) {
      mascotEl.classList.remove("hidden");
      mascotEl.setAttribute("aria-hidden", "false");
      mascotEl.classList.remove("is-visible");
      void mascotEl.offsetWidth;
      mascotEl.classList.add("is-visible");
    }
    if (bubbleEl) {
      bubbleEl.classList.remove("is-entering");
      void bubbleEl.offsetWidth;
      bubbleEl.classList.add("is-entering");
    }
    // 略微错开战败音效首拍，让小夜温柔安慰提示语音清晰响起（关闭弹窗时会自动取消）
    defeatSayoVoiceTimer = setTimeout(() => {
      defeatSayoVoiceTimer = null;
      const modal = document.getElementById("resultModal");
      if (!modal || modal.classList.contains("hidden")) return;
      playDefeatSayoVoice();
    }, 220);
  }

  function hideDefeatSayoMascot() {
    stopDefeatSayoVoice();
    const mascotEl = document.getElementById("defeatSayoMascot");
    if (mascotEl) {
      mascotEl.classList.remove("is-visible");
      mascotEl.classList.add("hidden");
      mascotEl.setAttribute("aria-hidden", "true");
    }
  }

  function showToast(msg, isError = false) {
    const container = document.getElementById("toastContainer");
    const el = document.createElement("div");
    el.className = "toast" + (isError ? " error" : "");
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => el.remove(), 2800);
  }
  global.showToast = showToast;

  function switchTab(tabName) {
    document.querySelectorAll(".nav-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.tab === tabName);
    });
    document.querySelectorAll(".tab-panel").forEach((p) => {
      p.classList.toggle("active", p.id === `tab-${tabName}`);
    });
    if (global.BgmManager && typeof global.BgmManager.setLobbyTab === "function") {
      global.BgmManager.setLobbyTab(tabName);
    }
    if (global.MetaUI) {
      if (tabName === "cuisine" && typeof global.MetaUI.onEnterCuisineTab === "function") {
        global.MetaUI.onEnterCuisineTab();
      } else if (tabName !== "cuisine" && typeof global.MetaUI.onLeaveCuisineTab === "function") {
        global.MetaUI.onLeaveCuisineTab();
      }
      if (tabName === "endless" && typeof global.MetaUI.onEnterEndlessTab === "function") {
        global.MetaUI.onEnterEndlessTab();
      }
      if (tabName === "units" && typeof global.MetaUI.onEnterUnitsTab === "function") {
        global.MetaUI.onEnterUnitsTab();
      }
    }
  }

  function showLobby() {
    hideDefeatSayoMascot();
    if (engine) engine.stop();
    document.getElementById("battleView").classList.add("hidden");
    document.getElementById("lobbyView").classList.remove("hidden");
    document.getElementById("resultModal").classList.add("hidden");
    document.getElementById("buffModal").classList.add("hidden");
    global.MetaUI.renderAll();
  }

  function enterBattle(config) {
    hideDefeatSayoMascot();
    lastLaunchConfig = config;
    document.getElementById("lobbyView").classList.add("hidden");
    document.getElementById("battleView").classList.remove("hidden");
    document.getElementById("resultModal").classList.add("hidden");
    document.getElementById("buffModal").classList.add("hidden");

    const battleImagesReady =
      global.GameData && typeof global.GameData.preloadBattleImages === "function"
        ? global.GameData.preloadBattleImages()
        : Promise.resolve();
    if (global.SfxEngine && typeof global.SfxEngine.preloadVoiceUrl === "function") {
      global.SfxEngine.preloadVoiceUrl(DEFEAT_SAYO_VOICE_URL);
    }

    const startCombat = async () => {
      await battleImagesReady;
      engine.start({
        mode: config.mode,
        levelId: config.levelId,
        profile: global.ApiClient.state.profile,
      });
      document.getElementById("btnBattlePause").textContent = "⏸ 暂停";
      document.getElementById("btnBattleSpeed").textContent = "1× 速度";
    };

    if (config.mode === "story") {
      const skipCleared = document.getElementById("skipStoryToggle").checked;
      const alreadyCleared = (global.ApiClient.state.profile.clearedLevels || []).includes(
        config.levelId
      );
      const story = global.GameData.storyCfg.stories[String(config.levelId)];
      if (story && story.pre && !(skipCleared && alreadyCleared)) {
        if (global.BgmManager && typeof global.BgmManager.enterStoryBgm === "function") {
          global.BgmManager.enterStoryBgm();
        }
        global.StoryPlayer.play(story.pre, startCombat);
        return;
      }
    }
    startCombat();
  }

  function showBuffModal(choices, onPick) {
    const modal = document.getElementById("buffModal");
    const box = document.getElementById("buffChoices");
    box.innerHTML = "";
    choices.forEach((b) => {
      const card = document.createElement("div");
      card.className = "buff-card";
      card.innerHTML = `
        <div class="buff-icon">${b.icon}</div>
        <h4>${b.name}</h4>
        <p>${b.desc}</p>
      `;
      card.addEventListener("click", () => {
        if (global.BgmManager) global.BgmManager.playSfx("buff_pick");
        else if (global.SfxEngine) global.SfxEngine.play("buff_pick");
        modal.classList.add("hidden");
        onPick(b);
      });
      box.appendChild(card);
    });
    modal.classList.remove("hidden");
    if (global.BgmManager) global.BgmManager.playSfx("buff_open");
    else if (global.SfxEngine) global.SfxEngine.play("buff_open");
  }

  async function handleBattleFinish(report) {
    let submitResp = { rewardSoul: 0, unlockedNow: [] };
    try {
      submitResp = await global.ApiClient.submitBattle(report);
    } catch (err) {
      showToast(err.message, true);
    }

    const openResultModal = () => {
      const modal = document.getElementById("resultModal");
      const badge = document.getElementById("resultBadge");
      badge.className = "result-badge " + (report.victory || report.mode === "endless" ? "victory" : "defeat");
      badge.textContent =
        report.mode === "endless"
          ? `🔥 无尽百鬼结算 · 坚持 ${report.wavesCleared} 波`
          : report.victory
          ? "⛩️ 通道稳固 · 胜利"
          : "💔 结界突破 · 撤退重整";

      const drops = Array.isArray(submitResp.droppedIngredients)
        ? submitResp.droppedIngredients
        : Array.isArray(report.droppedIngredients)
        ? report.droppedIngredients
        : [];
      const dropPillsHtml = drops
        .map((d) => {
          const item = global.CuisineData && global.CuisineData.getItem(d.id);
          if (!item) return "";
          const iconHtml =
            global.MetaUI && typeof global.MetaUI.renderFoodIcon === "function"
              ? global.MetaUI.renderFoodIcon(item.id, "xs")
              : `<span class="drop-emoji">${item.icon}</span>`;
          return `<span class="result-drop-pill">${iconHtml}<span class="drop-name">${item.name}</span><b class="drop-qty">×${d.count}</b></span>`;
        })
        .filter(Boolean)
        .join("");

      document.getElementById("resultTitle").textContent = report.levelName;
      document.getElementById("resultStats").innerHTML = `
        <div class="stat-box"><span>清波数</span><strong>${report.wavesCleared} 波</strong></div>
        <div class="stat-box"><span>击杀百鬼</span><strong>${report.kills}</strong></div>
        <div class="stat-box"><span>获得魂玉</span><strong style="color:#e9d5ff">+${submitResp.rewardSoul} 🔮</strong></div>
        ${
          dropPillsHtml
            ? `<div class="stat-box result-drops-row">
                <div class="result-drops-head">
                  <span>🍱 获得食材</span>
                  <small>已存入灵膳背包 · 可前往厨房合成料理</small>
                </div>
                <div class="result-drop-pills">${dropPillsHtml}</div>
              </div>`
            : ""
        }
      `;

      const unlockEl = document.getElementById("resultUnlockBanner");
      const unlockedNow =
        Array.isArray(submitResp.unlockedNow) && submitResp.unlockedNow.length
          ? submitResp.unlockedNow
          : !submitResp.ok &&
            report.mode === "story" &&
            report.victory &&
            Array.isArray(report.firstClearUnlockUnits) &&
            report.firstClearUnlockUnits.length
          ? report.firstClearUnlockUnits
          : [];

      if (global.MetaUI && typeof global.MetaUI.renderResultUnlockBanner === "function") {
        global.MetaUI.renderResultUnlockBanner(unlockEl, unlockedNow, report);
      } else if (unlockedNow.length) {
        const names = unlockedNow.map((id) => global.GameData.getUnit(id).name).join("、");
        unlockEl.textContent = `✨ 已解锁新式神：${names}`;
        unlockEl.classList.remove("hidden");
      } else if (report.mode === "story" && report.victory && report.levelId === 6) {
        unlockEl.textContent = "🔥 主线全通！【无尽百鬼夜行】无限关卡模式已解锁！";
        unlockEl.classList.remove("hidden");
      } else {
        unlockEl.classList.add("hidden");
      }
      modal.classList.remove("hidden");
      const isDefeat = !report.victory && report.mode !== "endless";
      if (isDefeat) {
        showDefeatSayoMascot();
      } else {
        hideDefeatSayoMascot();
      }
      const resultSfx = report.victory ? "victory" : "defeat";
      if (global.BgmManager) global.BgmManager.playSfx(resultSfx);
      else if (global.SfxEngine) global.SfxEngine.play(resultSfx);

      // 首通解锁新式神时，在胜利旋律后紧接一声清脆的金色解锁铃音
      if (unlockedNow.length) {
        setTimeout(() => {
          if (global.BgmManager) global.BgmManager.playSfx("unit_unlock");
          else if (global.SfxEngine) global.SfxEngine.play("unit_unlock");
        }, 320);
      }
    };

    if (report.mode === "story" && report.victory) {
      const story = global.GameData.storyCfg.stories[String(report.levelId)];
      if (story && story.post) {
        if (global.BgmManager && typeof global.BgmManager.enterStoryBgm === "function") {
          global.BgmManager.enterStoryBgm();
        }
        global.StoryPlayer.play(story.post, openResultModal);
        return;
      }
    }
    openResultModal();
  }

  async function bootstrap() {
    global.StoryPlayer.init();
    await global.GameData.loadAll();
    await global.ApiClient.init();

    const canvas = document.getElementById("battleCanvas");
    engine = new global.BattleEngine(canvas, {
      onToast: showToast,
      onBuffChoice: showBuffModal,
      onFinish: handleBattleFinish,
    });

    // 导航切换
    document.querySelectorAll(".nav-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (!document.getElementById("battleView").classList.contains("hidden")) {
          showLobby();
        }
        switchTab(btn.dataset.tab);
      });
    });

    // 战斗控制按钮
    document.getElementById("btnBattleExit").addEventListener("click", () => {
      if (engine.retreatAndSettle()) return;
      showLobby();
    });
    document.getElementById("btnBattlePause").addEventListener("click", (e) => {
      const paused = engine.togglePause();
      e.target.textContent = paused ? "▶ 继续" : "⏸ 暂停";
    });
    document.getElementById("btnBattleSpeed").addEventListener("click", (e) => {
      const spd = engine.toggleSpeed();
      e.target.textContent = `${spd}× 速度`;
    });
    document.getElementById("btnBattleRestart").addEventListener("click", () => {
      if (lastLaunchConfig) {
        engine.start({
          mode: lastLaunchConfig.mode,
          levelId: lastLaunchConfig.levelId,
          profile: global.ApiClient.state.profile,
        });
        document.getElementById("btnBattlePause").textContent = "⏸ 暂停";
        document.getElementById("btnBattleSpeed").textContent = "1× 速度";
        showToast("已重新开始本局（肉鸽增益与状态已重置）");
      }
    });

    // 单位弹窗按钮
    document.getElementById("btnUnitTierUp").addEventListener("click", () => engine.upgradeSelectedUnit());
    document.getElementById("btnUnitRetreat").addEventListener("click", () => engine.retreatSelectedUnit());
    document.getElementById("btnPopClose").addEventListener("click", () => engine.closePopover());
    document.getElementById("btnShovelMode").addEventListener("click", () => engine.toggleShovel());

    // 结算弹窗按钮（关闭时立即停止战败提示语音）
    document.getElementById("btnResultPrimary").addEventListener("click", () => {
      hideDefeatSayoMascot();
      showLobby();
    });
    document.getElementById("btnResultReplay").addEventListener("click", () => {
      hideDefeatSayoMascot();
      if (lastLaunchConfig) enterBattle(lastLaunchConfig);
    });

    // 战败小夜看板娘：点击可重听提示语音并轻弹反馈
    const defeatSayoStage = document.getElementById("defeatSayoStage");
    if (defeatSayoStage) {
      const replayTip = () => {
        triggerDefeatSayoBounce();
        playDefeatSayoVoice();
      };
      defeatSayoStage.addEventListener("click", replayTip);
      defeatSayoStage.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          replayTip();
        }
      });
    }

    // QA 工具按钮
    document.getElementById("btnQaGrant").addEventListener("click", async () => {
      await global.ApiClient.debugGrant(600, true);
      showToast("已发放 +600 魂玉并解锁全部式神与无尽模式！");
      global.MetaUI.renderAll();
    });
    document.getElementById("btnQaReset").addEventListener("click", async () => {
      await global.ApiClient.resetProfile();
      showToast("已重置为纯净初始存档！");
      global.MetaUI.renderAll();
    });

    // 大厅出战回调
    global.MetaUI.onStartStoryLevel = (levelId) => enterBattle({ mode: "story", levelId });
    global.MetaUI.onStartEndless = () => enterBattle({ mode: "endless", levelId: 0 });
    global.MetaUI.renderAll();
  }

  window.addEventListener("DOMContentLoaded", bootstrap);
})(window);
