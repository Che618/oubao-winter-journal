(() => {
  "use strict";

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const asset = (name) => `assets/${name}`;
  const STORAGE_KEY = "oubao-hanzhong-journal-v1";
  const openedFromBook = new URLSearchParams(location.search).get("fromBook") === "1";
  const embeddedInBook = window.parent !== window;
  if (openedFromBook) document.body.classList.add("game-standalone");
  if (embeddedInBook) document.body.classList.add("game-embedded");

  const stampDefs = [
    { key: "warm", name: "暖冬寻光章", short: "暖冬寻光" },
    { key: "food", name: "碧水丰食章", short: "碧水丰食" },
    { key: "guard", name: "湿地守护章", short: "湿地守护" }
  ];

  const galleryArtwork = window.oubaoGalleryArtwork;
  const wallpapers = galleryArtwork?.wallpapers || [];

  const quizData = [
    {
      title: "晨雾中的天汉湿地",
      subtitle: "线索 1 · 外观科普",
      image: "quiz/clue-1.webp",
      question: "为什么冬天在汉中看到的红嘴鸥，大多是“小白头”而不是黑头？",
      options: ["冬季换上素雅冬羽，只留下耳斑", "被汉中的白雪染白了", "戴了一顶白色保暖帽"],
      answer: 0,
      fact: "冬季红嘴鸥会换上素雅冬羽，原本黑色的头顶变成雪白，只在耳后留下一块可爱的深褐色“耳斑”。",
      quote: "别误会，我没戴复古蓝牙耳机，这是红嘴鸥的冬季限定款“耳斑”！"
    },
    {
      title: "芦苇荡的一江清水",
      subtitle: "线索 2 · 水质亮点",
      image: "quiz/clue-2.webp",
      question: "鸥宝超爱喝汉江水，因为汉中是哪项国家级工程的重要水源涵养地？",
      options: ["西气东输工程", "南水北调东线工程", "南水北调中线工程"],
      answer: 2,
      fact: "汉中是南水北调中线工程核心水源涵养区。一江清水北送，优良的汉江水质也为候鸟提供了安心家园。",
      quote: "一口喝下去居然带点甜？难怪挑嘴的鸟类全往这儿扎堆！"
    },
    {
      title: "汉江大桥旁的顶流邻居",
      subtitle: "线索 3 · 栖息环境",
      image: "quiz/clue-3.webp",
      question: "在汉中湿地越冬，鸥宝最引以为傲的“国宝级”邻居是谁？",
      options: ["大熊猫", "朱鹮", "金丝猴"],
      answer: 1,
      fact: "“东方宝石”朱鹮对生态环境极为挑剔。它与红嘴鸥在汉中和谐共栖，是湿地生态的一张珍贵名片。",
      quote: "嘘——对面住着国宝顶流朱鹮！能跟它做邻居，汉中生态有多优秀不用我多说了吧？"
    }
  ];

  const reportData = [
    { className: "climate", image: "report/card-1.webp", type: "卡 1 · 气候篇", title: "暖冬指数", text: "秦岭挡寒风，晒太阳不用穿秋裤！北纬 33° 的冬天，温润得刚刚好。" },
    { className: "water", image: "report/card-2.webp", type: "卡 2 · 水质篇", title: "生态指数", text: "汉江源头活水，鱼虾管够，生态绝绝子！清波之下，是完整而富饶的湿地食物链。" },
    { className: "people", image: "report/card-3.webp", type: "卡 3 · 人文篇", title: "友好指数", text: "不惊扰、懂投喂，汉中老铁处得像亲戚！温柔的观鸥距离，是这座城市最暖的风景。" }
  ];

  const defaultState = {
    stamps: { warm: false, food: false, guard: false },
    quiz: [false, false, false],
    sound: true,
    galleryUnlocked: false,
    selectedWallpaper: 0,
    nickname: "云护鸥官",
    rank: 8642,
    highScores: { flight: 0, feeding: 0 }
  };

  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (!saved) return structuredClone(defaultState);
      return {
        ...structuredClone(defaultState),
        ...saved,
        stamps: { ...defaultState.stamps, ...(saved.stamps || {}) },
        quiz: Array.isArray(saved.quiz) ? defaultState.quiz.map((v, i) => Boolean(saved.quiz[i])) : [...defaultState.quiz],
        highScores: { ...defaultState.highScores, ...(saved.highScores || {}) }
      };
    } catch (error) {
      return structuredClone(defaultState);
    }
  }

  let state = loadState();
  let currentScreen = "loading";
  let activeCleanup = null;
  let reportIndex = 0;
  let toastTimer = 0;
  let audioContext = null;
  let posterRenderToken = 0;
  let modalCleanup = null;
  let posterQRCode = null;
  const imageCache = new Map();

  /* Audio beds: global BGM + Hanjiang dusk white noise */
  const BGM_LEVEL = 0.8;
  const BGM_DUCK = 0.26;
  const DUSK_LEVEL = 0.92;
  let bgmAudio = null;
  let duskAudio = null;
  let duskActive = false;
  let pageHidden = false;
  let resetSunsetUI = null;
  let bgmBroken = false;
  let bgmRetryAt = 0;
  let bgmErrorToasted = false;
  let blockedHintShown = false;

  const birdImage = new Image();
  birdImage.src = asset("oubao.webp");

  const flightImages = {
    siberia: new Image(),
    grassland: new Image(),
    qinling: new Image(),
    sun: new Image(),
    wind: new Image(),
    rain: new Image()
  };

  const feedingImages = {
    bg: new Image(),
    fish: new Image(),
    shrimp: new Image(),
    bread: new Image(),
    spicy: new Image(),
    chips: new Image(),
    plastic: new Image(),
    stone: new Image()
  };
  const spriteCache = new WeakMap();

  // Scale and rasterize blurred shadows once, rather than processing the original PNGs every frame.
  function drawSprite(ctx, image, width, color, blur, offsetY, flash = false) {
    if (!image.complete || !image.naturalWidth) return;
    const baseWidth = Math.ceil(width / 32) * 32;
    const key = `${baseWidth}|${color}|${blur}|${offsetY}|${flash}`;
    let variants = spriteCache.get(image);
    if (!variants) { variants = new Map(); spriteCache.set(image, variants); }
    let sprite = variants.get(key);
    const padding = blur * 2 + offsetY;
    const baseHeight = baseWidth * image.naturalHeight / image.naturalWidth;
    if (!sprite) {
      const scale = Math.min(2, window.devicePixelRatio || 1);
      sprite = document.createElement("canvas");
      sprite.dataset.sprite = image.src;
      sprite.width = Math.ceil((baseWidth + padding * 2) * scale);
      sprite.height = Math.ceil((baseHeight + padding * 2) * scale);
      const paint = sprite.getContext("2d");
      paint.scale(scale, scale);
      paint.imageSmoothingQuality = "high";
      if (flash) paint.filter = "saturate(.5) brightness(1.35)";
      paint.shadowColor = color;
      paint.shadowBlur = blur * scale;
      paint.shadowOffsetY = offsetY * scale;
      paint.drawImage(image, padding, padding, baseWidth, baseHeight);
      variants.set(key, sprite);
    }
    const ratio = width / baseWidth;
    ctx.drawImage(sprite, (-baseWidth / 2 - padding) * ratio, (-baseHeight / 2 - padding) * ratio,
      (baseWidth + padding * 2) * ratio, (baseHeight + padding * 2) * ratio);
  }

  function prepareLevelImages(images, folder, button) {
    button.disabled = true;
    button.setAttribute("aria-busy", "true");
    const pending = Object.entries(images).map(([name, image]) => {
      if (!image.src) image.src = asset(`${folder}/${name === "bg" ? "wetland-bg" : name}.webp`);
      return image.decode().catch(() => {});
    });
    pending.push(birdImage.decode().catch(() => {}));
    Promise.all(pending).then(() => {
      button.disabled = false;
      button.removeAttribute("aria-busy");
    });
  }

  // A single loop per level, paused offscreen. Slow frames reduce draw frequency, not input handling.
  function runGameLoop(step) {
    let frame = 0;
    let stopped = false;
    let last = performance.now();
    let lastDraw = 0;
    let averageCost = 0;
    let minimumInterval = 0;
    const tick = (time) => {
      frame = 0;
      if (stopped || document.hidden) return;
      if (time - lastDraw >= minimumInterval) {
        const dt = Math.min(0.1, Math.max(0, (time - last) / 1000));
        last = time;
        lastDraw = time;
        const started = performance.now();
        const keepGoing = step(time, dt);
        averageCost = averageCost * 0.9 + (performance.now() - started) * 0.1;
        if (averageCost > 12) minimumInterval = 1000 / 30 - 1;
        else if (averageCost < 7) minimumInterval = 0;
        if (keepGoing === false) { stop(); return; }
      }
      if (!stopped) frame = requestAnimationFrame(tick);
    };
    const visibility = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      last = performance.now();
      if (!stopped && !document.hidden) frame = requestAnimationFrame(tick);
    };
    function stop() {
      stopped = true;
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", visibility);
    }
    document.addEventListener("visibilitychange", visibility);
    if (!document.hidden) frame = requestAnimationFrame(tick);
    return stop;
  }

  function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (error) { /* Private browsing can disable storage. */ }
  }

  function stampCount() { return Object.values(state.stamps).filter(Boolean).length; }
  function allStamps() { return stampCount() === 3; }
  function allQuiz() { return state.quiz.every(Boolean); }

  function toast(message, duration = 2300) {
    const el = $("#toast");
    clearTimeout(toastTimer);
    el.textContent = message;
    el.classList.add("show");
    toastTimer = setTimeout(() => el.classList.remove("show"), duration);
  }

  /* iOS mutes web audio when the ring/silent switch is on; a "playback" session
     keeps the music audible, the same way a video would behave. */
  function primeAudioSession() {
    try {
      if (navigator.audioSession && navigator.audioSession.type !== "playback") {
        navigator.audioSession.type = "playback";
      }
    } catch (error) { /* older browsers do not expose it */ }
  }

  function ensureAudio() {
    if (!state.sound) return null;
    primeAudioSession();
    try {
      if (!audioContext) audioContext = new (window.AudioContext || window.webkitAudioContext)();
      if (audioContext.state === "suspended") audioContext.resume();
      return audioContext;
    } catch (error) {
      return null;
    }
  }

  function tone(frequency = 520, duration = 0.07, type = "sine", volume = 0.035, delay = 0) {
    const ctx = ensureAudio();
    if (!ctx) return;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    const start = ctx.currentTime + delay;
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain).connect(ctx.destination);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.03);
  }

  function successSound() {
    tone(523, 0.16, "sine", 0.045, 0);
    tone(659, 0.18, "sine", 0.045, 0.11);
    tone(784, 0.28, "sine", 0.05, 0.23);
  }

  /* Smoothly ramp an <audio> element; harmless on platforms that pin the volume. */
  function fadeAudio(audio, target, duration = 700, onDone) {
    if (!audio) return;
    const token = (audio.__fade = (audio.__fade || 0) + 1);
    const from = audio.volume;
    const startedAt = performance.now();
    let settled = false;
    const settle = () => {
      if (settled || audio.__fade !== token) return;
      settled = true;
      try { audio.volume = Math.max(0, Math.min(1, target)); } catch (error) { /* iOS keeps its own volume */ }
      if (typeof onDone === "function") onDone();
    };
    const step = (now) => {
      if (settled || audio.__fade !== token) return;
      const k = duration <= 0 ? 1 : Math.min(1, (now - startedAt) / duration);
      const eased = 1 - Math.pow(1 - k, 3);
      try { audio.volume = Math.max(0, Math.min(1, from + (target - from) * eased)); } catch (error) { /* ignore */ }
      if (k < 1) requestAnimationFrame(step);
      else settle();
    };
    requestAnimationFrame(step);
    /* Animations pause in background tabs and some embedded previews, which used to
       leave the volume stuck at 0. Land the ramp on a timer as well. */
    setTimeout(settle, Math.max(0, duration) + 160);
  }

  function ensureBgm() {
    primeAudioSession();
    if (!bgmAudio) {
      bgmAudio = new Audio(asset("audio/bgm.mp3"));
      bgmAudio.loop = true;
      bgmAudio.preload = "auto";
      bgmAudio.volume = 0;
      bgmAudio.setAttribute("playsinline", "");
      bgmAudio.addEventListener("playing", () => { bgmBroken = false; bgmErrorToasted = false; });
      bgmAudio.addEventListener("error", () => {
        /* Stay silent here: the element may fail while still on the loading screen.
           resumeBgm surfaces the problem on the next real tap. */
        bgmBroken = true;
        bgmRetryAt = performance.now() + 4000;
      });
    }
    return bgmAudio;
  }

  function ensureDusk() {
    primeAudioSession();
    if (!duskAudio) {
      duskAudio = new Audio(asset("audio/hanjiang-dusk.mp3"));
      duskAudio.loop = true;
      duskAudio.preload = "auto";
      duskAudio.volume = 0;
      duskAudio.addEventListener("error", () => {
        duskActive = false;
        if (typeof resetSunsetUI === "function") resetSunsetUI();
        updateBgm(500);
        toast("江边白噪音没加载出来，稍后再听听吧");
      });
    }
    return duskAudio;
  }

  function bgmTarget() { return currentScreen === "sunset" ? BGM_DUCK : BGM_LEVEL; }

  function resumeBgm(fade = 1000) {
    if (!state.sound || duskActive || pageHidden) return;
    const audio = ensureBgm();
    if (bgmBroken) {
      if (performance.now() < bgmRetryAt) return;
      bgmBroken = false;
      try { audio.load(); } catch (error) { /* ignore */ }
    }
    const ramp = () => {
      const target = bgmTarget();
      if (Math.abs(audio.volume - target) > 0.02) fadeAudio(audio, target, fade);
    };
    if (!audio.paused) { ramp(); return; }
    try { audio.volume = 0; } catch (error) { /* ignore */ }
    const attempt = audio.play();
    const kick = () => { if (!audio.paused) { blockedHintShown = false; ramp(); } };
    if (attempt && typeof attempt.then === "function") {
      attempt.then(kick).catch(() => {
        /* Autoplay policy or an in-app webview refused playback. Stay quiet unless
           the second chance below also fails, so a normal first tap never nags. */
        setTimeout(() => {
          if (audio.paused && !audio.error && state.sound && !blockedHintShown) {
            blockedHintShown = true;
            toast("浏览器拦住了声音，点一下屏幕任意位置再试");
          }
        }, 900);
      });
    } else kick();
  }

  /* Called from real taps: retries a failed load and tells the user what happened. */
  function nudgeBgm(fade = 1200) {
    if (!state.sound) return;
    if (bgmBroken) {
      bgmRetryAt = 0;
      if (!bgmErrorToasted) {
        bgmErrorToasted = true;
        /* Screen changes clear the toast, so surface this after the transition. */
        setTimeout(() => toast("背景音乐没加载出来，检查一下网络或音频文件再试"), 380);
      }
    }
    resumeBgm(fade);
  }

  function hushBgm(fade = 600) {
    if (!bgmAudio || bgmAudio.paused) return;
    fadeAudio(bgmAudio, 0, fade, () => {
      if ((!state.sound || duskActive || pageHidden) && bgmAudio) bgmAudio.pause();
    });
  }

  function updateBgm(fade = 900) {
    if (!state.sound || duskActive || pageHidden) hushBgm(fade);
    else resumeBgm(fade);
  }

  /* iOS WeChat keeps <audio> locked until the JS bridge is ready. */
  function primeWeixinAudio() {
    if (primeWeixinAudio.done || !state.sound) return;
    if (!window.WeixinJSBridge || typeof window.WeixinJSBridge.invoke !== "function") return;
    primeWeixinAudio.done = true;
    try {
      window.WeixinJSBridge.invoke("getNetworkType", {}, () => {
        const audio = ensureBgm();
        try { audio.load(); } catch (error) { /* ignore */ }
      });
    } catch (error) { /* ignore */ }
  }

  /* Hanjiang dusk white noise outranks the global BGM while it plays. */
  function startRiver() {
    if (!state.sound) return false;
    const audio = ensureDusk();
    duskActive = true;
    hushBgm(450);
    if (audio.paused) {
      try { audio.currentTime = 0; } catch (error) { /* metadata not ready */ }
      try { audio.volume = 0; } catch (error) { /* ignore */ }
      const attempt = audio.play();
      if (attempt && typeof attempt.then === "function") {
        attempt.catch(() => {
          duskActive = false;
          if (typeof resetSunsetUI === "function") resetSunsetUI();
          updateBgm(500);
          toast("白噪音没播放成功，再点一下试试");
        });
      }
    }
    fadeAudio(audio, DUSK_LEVEL, 1100);
    return true;
  }

  function stopRiver(fade = 700) {
    const wasActive = duskActive;
    duskActive = false;
    if (duskAudio && !duskAudio.paused) {
      fadeAudio(duskAudio, 0, fade, () => { if (!duskActive && duskAudio) duskAudio.pause(); });
    }
    if (wasActive) updateBgm(1400);
  }

  function updateSoundUI() {
    const href = state.sound ? "#i-sound" : "#i-muted";
    $("#soundIcon").setAttribute("href", href);
    $("#soundBtn").setAttribute("aria-label", state.sound ? "关闭声音" : "开启声音");
    const coverUse = $("#coverSoundBtn use");
    if (coverUse) coverUse.setAttribute("href", href);
    $("#coverSoundBtn span").textContent = state.sound ? "声音已开启" : "开启声音";
  }

  function toggleSound() {
    state.sound = !state.sound;
    saveState();
    updateSoundUI();
    if (state.sound) {
      ensureAudio();
      nudgeBgm(1200);
      tone(660, 0.12, "sine", 0.04);
      toast("声音已开启，汉江的风与歌都回来了");
    } else {
      stopRiver(300);
      hushBgm(350);
      toast("已切换为安静模式");
    }
  }

  const chapterTitles = {
    departure: "第一幕 · 告别冰原",
    game1: "第二幕 · 寻暖穿云",
    map: "第三幕 · 天汉湿地",
    game2: "清波觅食区",
    quiz: "芦苇生态秘境",
    sunset: "落日观鸥栈道",
    report: "第四幕 · 五星报告",
    gallery: "第五幕 · 限定壁纸"
  };
  const parentScreen = { departure: "cover", game1: "departure", map: "departure", game2: "map", quiz: "map", sunset: "map", report: "map", gallery: "report" };

  function setCleanup(fn) { activeCleanup = fn; }

  function go(screenId) {
    if (!$("#" + screenId)) return;
    if (screenId === "cover" && currentScreen !== "cover" && openedFromBook && window.parent === window && document.body.dataset.gameStarted === "true") {
      history.back();
      return;
    }
    if (screenId === "cover" && currentScreen !== "cover" && document.body.dataset.gameStarted === "true") {
      document.body.classList.remove("game-started");
      delete document.body.dataset.gameStarted;
    }
    clearTimeout(toastTimer);
    $("#toast").classList.remove("show");
    if (screenId === "report" && !allStamps()) {
      toast(`还差 ${3 - stampCount()} 枚生态印章，先去湿地逛逛吧！`);
      return;
    }
    if (screenId === "gallery" && !state.galleryUnlocked) {
      toast("拆开鸥宝的火漆信封，就能领取壁纸礼包啦");
      return;
    }
    if (typeof activeCleanup === "function") {
      activeCleanup();
      activeCleanup = null;
    }
    stopRiver();
    if (typeof resetSunsetUI === "function") resetSunsetUI();
    closeModal();
    $$(".screen").forEach((screen) => screen.classList.toggle("active", screen.id === screenId));
    currentScreen = screenId;
    updateBgm(1200);
    const bare = screenId === "loading" || screenId === "cover";
    $("#globalBar").classList.toggle("is-hidden", bare);
    if (!bare) $("#chapterTitle").textContent = chapterTitles[screenId] || "鸥宝的暖冬手账";
    $("#backBtn").style.visibility = parentScreen[screenId] ? "visible" : "hidden";

    if (screenId === "departure") resetDeparture();
    if (screenId === "map") renderMap();
    if (screenId === "game1") resetFlightUI();
    if (screenId === "game2") resetFeedingUI();
    if (screenId === "quiz") renderQuiz();
    if (screenId === "report") renderReport();
    if (screenId === "gallery") renderGallery();
    if (screenId === "sunset") ensureDusk();
  }

  function showModal(html, options = {}) {
    closeModal();
    const root = $("#modalRoot");
    const closable = options.closable !== false;
    root.innerHTML = `
      <div class="modal-backdrop"></div>
      <section class="modal-panel ${options.panelClass || ""}" role="dialog" aria-modal="true" aria-label="${options.label || "鸥宝手账"}">
        ${closable ? '<button class="modal-close" aria-label="关闭"><svg><use href="#i-close"></use></svg></button>' : ""}
        ${html}
      </section>`;
    root.classList.add("open");
    if (closable) {
      $(".modal-backdrop", root).addEventListener("click", closeModal);
      $(".modal-close", root).addEventListener("click", closeModal);
    }
    if (options.confetti) launchConfetti();
    if (typeof options.onReady === "function") modalCleanup = options.onReady($(".modal-panel", root)) || null;
  }

  function closeModal() {
    if (modalCleanup) { modalCleanup(); modalCleanup = null; }
    posterRenderToken++;
    const root = $("#modalRoot");
    root.classList.remove("open");
    root.innerHTML = "";
  }

  function launchConfetti() {
    const root = $("#modalRoot");
    const colors = ["#f2bd45", "#a84f3c", "#7ea488", "#e49a75", "#f7e1a0"];
    for (let i = 0; i < 26; i += 1) {
      const piece = document.createElement("i");
      piece.className = "confetti";
      piece.style.background = colors[i % colors.length];
      piece.style.setProperty("--x", `${(Math.random() - 0.5) * 390}px`);
      piece.style.setProperty("--y", `${(Math.random() - 0.6) * 430}px`);
      piece.style.setProperty("--r", `${Math.random() * 720 - 360}deg`);
      piece.style.animationDelay = `${Math.random() * 0.15}s`;
      root.appendChild(piece);
      setTimeout(() => piece.remove(), 1700);
    }
  }

  function bigStamp(key) {
    const def = stampDefs.find((item) => item.key === key);
    return `<div class="big-stamp"><svg><use href="#i-paw"></use></svg><strong>${def.short}</strong><small>HANZHONG · WINTER</small></div>`;
  }

  function awardStamp(key) {
    state.stamps[key] = true;
    saveState();
  }

  /* Loading */
  function initLoading() {
    if (openedFromBook && new URLSearchParams(location.search).get("start") === "1") {
      go("cover");
      setTimeout(startJourney, 0);
      return;
    }
    const messages = ["厚毛衣塞不下啦，听说汉中用不上！", "3000公里特种兵飞行，即将发车！", "墨镜、鱼干抱枕、五星测评表，一个都不能少！"];
    let messageIndex = 0;
    const messageTimer = setInterval(() => {
      messageIndex = (messageIndex + 1) % messages.length;
      $("#loadingBubble").textContent = messages[messageIndex];
    }, 850);
    const started = performance.now();
    const timer = setInterval(() => {
      const progress = Math.min(92, Math.round((performance.now() - started) / 12));
      $("#loadingFill").style.width = `${progress}%`;
      $("#loadingPercent").textContent = `${progress}%`;
      $("#loadingPlane").style.left = `${progress}%`;
    }, 100);
    // Wait only for the actual first screen. Do not force a two-second animation or fetch every level.
    Promise.all([$(".cover-image").decode().catch(() => {}), birdImage.decode().catch(() => {})]).then(() => {
      clearInterval(timer);
      clearInterval(messageTimer);
      $("#loadingFill").style.width = "100%";
      $("#loadingPercent").textContent = "100%";
      requestAnimationFrame(() => go("cover"));
    });
  }

  function startJourney() {
    document.body.dataset.gameStarted = "true";
    document.body.classList.add("game-started");
    ensureAudio();
    nudgeBgm(1500);
    tone(620, 0.12, "sine", 0.04);
    go(state.stamps.warm ? "map" : "departure");
  }

  function finishJourney() {
    if (!state.galleryUnlocked || !allStamps()) return;
    if (typeof activeCleanup === "function") {
      activeCleanup();
      activeCleanup = null;
    }
    if (bgmAudio) bgmAudio.pause();
    if (duskAudio) duskAudio.pause();
    if (embeddedInBook) {
      window.parent.postMessage({ type: "oubao-game-complete" }, location.origin);
    } else if (openedFromBook) {
      history.back();
    }
  }

  /* Departure */
  function createSnow() {
    const snow = $("#snow");
    const fragment = document.createDocumentFragment();
    for (let i = 0; i < 34; i += 1) {
      const flake = document.createElement("i");
      flake.className = "snowflake";
      flake.style.left = `${Math.random() * 100}%`;
      flake.style.opacity = `${0.35 + Math.random() * 0.65}`;
      flake.style.width = flake.style.height = `${2 + Math.random() * 5}px`;
      flake.style.animationDuration = `${5 + Math.random() * 7}s`;
      flake.style.animationDelay = `${-Math.random() * 10}s`;
      fragment.appendChild(flake);
    }
    snow.appendChild(fragment);
  }

  function resetDeparture() {
    $("#departureGuide").classList.add("is-hidden");
    $("#departureIntroActions").classList.remove("is-hidden");
    $("#familyChat").classList.remove("is-hidden");
    $("#departureBirdWrap").classList.remove("takeoff");
    $("#departureSpeech").textContent = "阿嚏——！这哪是湖面，这是巨型溜冰场吧！再不走，本鸥就要变成“速冻白汤圆”了！";
    $(".hold-ring").style.setProperty("--hold", "0deg");
  }

  function initDeparture() {
    $("#showGuideBtn").addEventListener("click", () => {
      $("#departureGuide").classList.remove("is-hidden");
      $("#departureIntroActions").classList.add("is-hidden");
      $("#familyChat").classList.add("is-hidden");
      $("#departureSpeech").textContent = "爸爸妈妈放心，我会按五星级标准验货，到了汉中就给你们报平安！";
      tone(740, 0.12, "triangle", 0.03);
      setTimeout(() => $("#takeoffBtn").scrollIntoView({ behavior: "smooth", block: "center" }), 100);
    });

    const button = $("#takeoffBtn");
    const ring = $(".hold-ring", button);
    let holdStart = 0;
    let holdFrame = 0;
    let holding = false;
    let completed = false;

    const cancelHold = () => {
      if (!holding || completed) return;
      holding = false;
      button.classList.remove("holding");
      ring.style.setProperty("--hold", "0deg");
      cancelAnimationFrame(holdFrame);
    };
    const updateHold = () => {
      if (!holding || completed) return;
      const progress = Math.min(1, (performance.now() - holdStart) / 1500);
      ring.style.setProperty("--hold", `${progress * 360}deg`);
      if (progress >= 1) {
        completed = true;
        holding = false;
        button.classList.remove("holding");
        $("#departureBirdWrap").classList.add("takeoff");
        $("#departureSpeech").textContent = "西伯利亚拜拜了您嘞！汉江的小鱼，本鸥来啦——";
        if (navigator.vibrate) navigator.vibrate(35);
        successSound();
        setTimeout(() => { completed = false; go("game1"); }, 900);
        return;
      }
      holdFrame = requestAnimationFrame(updateHold);
    };
    button.addEventListener("pointerdown", (event) => {
      if (completed) return;
      event.preventDefault();
      ensureAudio();
      holding = true;
      holdStart = performance.now();
      button.classList.add("holding");
      button.setPointerCapture(event.pointerId);
      tone(310, 0.15, "triangle", 0.025);
      holdFrame = requestAnimationFrame(updateHold);
    });
    button.addEventListener("pointerup", cancelHold);
    button.addEventListener("pointercancel", cancelHold);
    button.addEventListener("contextmenu", (event) => event.preventDefault());
  }

  /* Map */
  function renderMap() {
    $("#stampTray").innerHTML = stampDefs.map((def) => `
      <div class="stamp-slot ${state.stamps[def.key] ? "earned" : ""}">
        <span class="mini-stamp"><svg><use href="#i-paw"></use></svg></span>
        <strong>${def.short}</strong>
      </div>`).join("");
    ["food", "guard"].forEach((key) => {
      const status = $(`[data-status="${key}"]`);
      status.textContent = state.stamps[key] ? "已打卡" : "未探索";
      status.classList.toggle("done", state.stamps[key]);
      status.closest(".landmark").classList.toggle("explored", state.stamps[key]);
    });
    const reportEntry = $("#reportEntry");
    reportEntry.classList.toggle("locked", !allStamps());
    $("#reportEntryHint").textContent = allStamps() ? "3 枚印章已集齐，翻开鸥宝的测评手账" : `还差 ${3 - stampCount()} 枚印章，继续探索吧`;
    const use = $("svg:last-child use", reportEntry);
    use.setAttribute("href", allStamps() ? "#i-arrow-right" : "#i-lock");

    const bubbles = ["快看这汉江水，清得像自带美颜滤镜！", "点点发光的地方，我闻到野生小鱼的香味了！", "湿地测评原则：水要清、鱼要鲜、人类要温柔！"];
    let bubbleIndex = 0;
    const bubbleTimer = setInterval(() => {
      bubbleIndex = (bubbleIndex + 1) % bubbles.length;
      $("#mapBubble").textContent = bubbles[bubbleIndex];
    }, 4000);
    const map = $("#map");
    const image = $(".map-background img");
    const parallax = (event) => {
      const rect = map.getBoundingClientRect();
      const x = ((event.clientX - rect.left) / rect.width - 0.5) * -10;
      const y = ((event.clientY - rect.top) / rect.height - 0.5) * -6;
      image.style.transform = `translate(${x}px,${y}px) scale(1.02)`;
    };
    map.addEventListener("pointermove", parallax);
    setCleanup(() => {
      clearInterval(bubbleTimer);
      map.removeEventListener("pointermove", parallax);
    });
  }

  function initMap() {
    $$("[data-destination]").forEach((button) => button.addEventListener("click", () => go(button.dataset.destination)));
    $("#reportEntry").addEventListener("click", () => go("report"));
    $("#resetBtn").addEventListener("click", () => {
      showModal(`
        <span class="reward-badge">重新体验</span>
        <h2>从第一页再出发？</h2>
        <p>这会清空本机保存的印章、问答与壁纸解锁进度。已下载到手机的壁纸不受影响。</p>
        <div class="modal-actions"><button id="confirmReset" class="primary-btn">清空进度，重新出发</button><button id="cancelReset" class="text-btn">保留当前手账</button></div>`, {
        onReady(panel) {
          $("#cancelReset", panel).addEventListener("click", closeModal);
          $("#confirmReset", panel).addEventListener("click", () => {
            const sound = state.sound;
            state = structuredClone(defaultState);
            state.sound = sound;
            saveState();
            reportIndex = 0;
            closeModal();
            go("departure");
            toast("手账已翻回第一页，重新出发吧");
          });
        }
      });
    });
  }

  /* Canvas helpers */
  function prepareCanvas(canvas) {
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(1, rect.width);
    const height = Math.max(1, rect.height);
    const mobile = matchMedia("(pointer: coarse)").matches || innerWidth <= 600;
    const dpr = Math.min(mobile ? 1.5 : 2, window.devicePixelRatio || 1, Math.sqrt(1000000 / (width * height)));
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.dataset.renderScale = String(dpr);
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "medium";
    return { ctx, width, height };
  }

  function observeCanvasSize(canvas, resize) {
    let frame = 0;
    let previous = canvas.getBoundingClientRect();
    let previousDpr = window.devicePixelRatio;
    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const next = canvas.getBoundingClientRect();
        if (Math.abs(next.width - previous.width) < 0.5 && Math.abs(next.height - previous.height) < 0.5 && previousDpr === window.devicePixelRatio) return;
        previous = next;
        previousDpr = window.devicePixelRatio;
        resize();
      });
    };
    const observer = window.ResizeObserver ? new ResizeObserver(measure) : null;
    observer?.observe(canvas);
    window.addEventListener("resize", measure);
    window.visualViewport?.addEventListener("resize", measure);
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener("resize", measure);
      window.visualViewport?.removeEventListener("resize", measure);
    };
  }

  function drawBird(ctx, x, y, width, rotation = 0, flash = false) {
    if (!birdImage.complete || !birdImage.naturalWidth) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation);
    drawSprite(ctx, birdImage, width, "rgba(33,47,51,.2)", 12, 8, flash);
    ctx.restore();
  }

  function drawCloud(ctx, x, y, size, cold = true) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = cold ? "#5c6d7a" : "rgba(255,255,255,.75)";
    ctx.beginPath();
    ctx.arc(-size * 0.35, 0, size * 0.34, 0, Math.PI * 2);
    ctx.arc(0, -size * 0.18, size * 0.45, 0, Math.PI * 2);
    ctx.arc(size * 0.4, 0, size * 0.33, 0, Math.PI * 2);
    ctx.rect(-size * 0.35, 0, size * 0.75, size * 0.3);
    ctx.fill();
    if (cold) {
      ctx.strokeStyle = "#b9d8e4";
      ctx.lineWidth = 2;
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath();
        ctx.moveTo(i * size * 0.3, size * 0.38);
        ctx.lineTo(i * size * 0.3 - 5, size * 0.64);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawWarmCurrent(ctx, x, y, radius, time) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(time * 0.001);
    ctx.strokeStyle = "rgba(255,220,100,.55)";
    ctx.lineWidth = 3;
    for (let i = 0; i < 8; i += 1) {
      ctx.rotate(Math.PI / 4);
      ctx.beginPath();
      ctx.moveTo(radius + 5, 0);
      ctx.lineTo(radius + 13, 0);
      ctx.stroke();
    }
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, radius);
    glow.addColorStop(0, "#fff5b4");
    glow.addColorStop(0.55, "#f6cb55");
    glow.addColorStop(1, "rgba(238,170,48,.25)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function smoothstep(min, max, value) {
    const t = Math.min(1, Math.max(0, (value - min) / (max - min)));
    return t * t * (3 - 2 * t);
  }

  function drawFlightScene(ctx, image, width, height, progress, index, alpha = 1) {
    if (!image.complete || !image.naturalWidth) return false;
    const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight) * 1.08;
    const drawWidth = image.naturalWidth * scale;
    const drawHeight = image.naturalHeight * scale;
    const local = Math.min(1, Math.max(0, progress * 3 - index));
    const x = -(drawWidth - width) * (0.08 + local * 0.84);
    const y = -(drawHeight - height) * (0.58 + Math.sin(local * Math.PI * 1.3) * 0.13);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.drawImage(image, x, y, drawWidth, drawHeight);
    ctx.restore();
    return true;
  }

  function drawFlightBackdrop(ctx, width, height, progress) {
    ctx.fillStyle = "#7898a9";
    ctx.fillRect(0, 0, width, height);
    if (progress < 0.34) {
      drawFlightScene(ctx, flightImages.siberia, width, height, progress, 0);
      if (progress > 0.23) {
        drawFlightScene(ctx, flightImages.grassland, width, height, progress, 1, smoothstep(0.23, 0.34, progress));
      }
    } else if (progress < 0.68) {
      drawFlightScene(ctx, flightImages.grassland, width, height, progress, 1);
      if (progress > 0.57) {
        drawFlightScene(ctx, flightImages.qinling, width, height, progress, 2, smoothstep(0.57, 0.68, progress));
      }
    } else {
      drawFlightScene(ctx, flightImages.qinling, width, height, progress, 2);
    }
    const topShade = ctx.createLinearGradient(0, 0, 0, height * 0.34);
    topShade.addColorStop(0, "rgba(25,46,59,.42)");
    topShade.addColorStop(0.55, "rgba(25,46,59,.12)");
    topShade.addColorStop(1, "rgba(25,46,59,0)");
    ctx.fillStyle = topShade;
    ctx.fillRect(0, 0, width, height * 0.34);
    const bottomShade = ctx.createLinearGradient(0, height * 0.78, 0, height);
    bottomShade.addColorStop(0, "rgba(24,48,58,0)");
    bottomShade.addColorStop(1, "rgba(24,48,58,.36)");
    ctx.fillStyle = bottomShade;
    ctx.fillRect(0, height * 0.78, width, height * 0.22);
  }

  function drawFlightWeather(ctx, item, time) {
    const name = item.type === "warm" ? "sun" : (item.type === "cloud" ? "rain" : "wind");
    const image = flightImages[name];
    if (!image.complete || !image.naturalWidth) {
      if (item.type === "warm") drawWarmCurrent(ctx, item.x, item.y, item.radius, time);
      else if (item.type === "cloud") drawCloud(ctx, item.x, item.y, item.radius, true);
      return;
    }
    const width = item.type === "warm" ? 66 : (item.type === "cloud" ? 80 : 118);
    ctx.save();
    ctx.translate(item.x, item.y);
    if (item.type === "warm") {
      const glow = ctx.createRadialGradient(0, 0, 5, 0, 0, 55);
      glow.addColorStop(0, "rgba(255,231,125,.52)");
      glow.addColorStop(1, "rgba(255,208,80,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 55, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.rotate(item.rotation + Math.sin(time * 0.003 + item.phase) * 0.06);
    const pulse = 1 + Math.sin(time * 0.004 + item.phase) * 0.035;
    ctx.scale(pulse, pulse);
    drawSprite(ctx, image, width, item.type === "warm" ? "rgba(255,210,89,.36)" : "rgba(31,57,69,.2)", 10, 4);
    ctx.restore();
  }

  function roundRectPath(ctx, x, y, width, height, radius) {
    const r = Math.min(radius, width / 2, height / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + width, y, x + width, y + height, r);
    ctx.arcTo(x + width, y + height, x, y + height, r);
    ctx.arcTo(x, y + height, x, y, r);
    ctx.arcTo(x, y, x + width, y, r);
    ctx.closePath();
  }

  function feedback(element, text) {
    element.textContent = text;
    element.classList.remove("pop");
    void element.offsetWidth;
    element.classList.add("pop");
  }

  /* Game 1: flight */
  function resetFlightUI() {
    $("#flightIntro").classList.remove("is-hidden");
    $("#flightHud").classList.add("is-hidden");
    $("#flightProgress").style.width = "0%";
    prepareLevelImages(flightImages, "flight", $("#startFlightBtn"));
  }

  function startFlight() {
    if (currentScreen !== "game1" || $("#flightIntro").classList.contains("is-hidden")) return;
    const canvas = $("#flightCanvas");
    $("#flightIntro").classList.add("is-hidden");
    $("#flightHud").classList.remove("is-hidden");
    let { ctx, width, height } = prepareCanvas(canvas);
    let running = true;
    let dragging = false;
    let stopLoop = () => {};
    let pointerRect = canvas.getBoundingClientRect();
    let hudUpdatedAt = -100;
    let displayedScore = -1;
    const scoreNode = $("#flightScore");
    const progressNode = $("#flightProgress");
    let elapsed = 0;
    let spawnClock = 0;
    let score = 0;
    let boost = 0;
    let flash = 0;
    let direction = 0;
    let items = [];
    let floaters = [];
    const keys = { left: false, right: false };
    const player = { x: width / 2, y: height - 105 };
    const duration = 25000;
    let lastLocation = "";

    const resize = () => {
      const previousWidth = width;
      const previousHeight = height;
      ({ ctx, width, height } = prepareCanvas(canvas));
      pointerRect = canvas.getBoundingClientRect();
      player.y = height - 105;
      player.x = Math.min(width - 45, Math.max(45, player.x * width / previousWidth));
      for (const item of [...items, ...floaters]) {
        item.x *= width / previousWidth;
        item.y *= height / previousHeight;
      }
    };
    const pointerMove = (event) => {
      if (!dragging) return;
      player.x = Math.min(width - 40, Math.max(40, event.clientX - pointerRect.left));
    };
    const pointerDown = (event) => {
      if (!event.isPrimary || event.button !== 0) return;
      event.preventDefault();
      pointerRect = canvas.getBoundingClientRect();
      dragging = true;
      canvas.setPointerCapture(event.pointerId);
      pointerMove(event);
    };
    const pointerUp = (event) => { if (event.isPrimary) dragging = false; };
    const keyDown = (event) => {
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") event.preventDefault();
      if (event.key === "ArrowLeft") keys.left = true;
      if (event.key === "ArrowRight") keys.right = true;
    };
    const keyUp = (event) => {
      if (event.key === "ArrowLeft") keys.left = false;
      if (event.key === "ArrowRight") keys.right = false;
    };
    const resetInput = () => { keys.left = false; keys.right = false; dragging = false; };
    const stopObserving = observeCanvasSize(canvas, resize);
    window.addEventListener("blur", resetInput);
    window.addEventListener("keydown", keyDown);
    window.addEventListener("keyup", keyUp);
    canvas.addEventListener("pointerdown", pointerDown);
    canvas.addEventListener("pointermove", pointerMove);
    canvas.addEventListener("pointerup", pointerUp);
    canvas.addEventListener("pointercancel", pointerUp);

    const cleanup = () => {
      running = false;
      stopLoop();
      stopObserving();
      window.removeEventListener("blur", resetInput);
      window.removeEventListener("keydown", keyDown);
      window.removeEventListener("keyup", keyUp);
      canvas.removeEventListener("pointerdown", pointerDown);
      canvas.removeEventListener("pointermove", pointerMove);
      canvas.removeEventListener("pointerup", pointerUp);
      canvas.removeEventListener("pointercancel", pointerUp);
    };
    setCleanup(cleanup);

    function spawn() {
      const warm = Math.random() < 0.5;
      const type = warm ? "warm" : (Math.random() < 0.68 ? "cloud" : "wind");
      items.push({
        type,
        x: 35 + Math.random() * Math.max(10, width - 70),
        y: -55,
        radius: warm ? 27 : (type === "cloud" ? 39 : 36),
        speed: 125 + Math.random() * 85 + elapsed / duration * 45,
        hit: false,
        phase: Math.random() * Math.PI * 2,
        rotation: Math.random() * Math.PI * 2,
        rotationSpeed: (warm ? 1 : (Math.random() < 0.5 ? -1 : 1)) * (0.3 + Math.random() * 0.24)
      });
    }

    function update(dt) {
      elapsed += dt * 1000;
      boost = Math.max(0, boost - dt);
      flash = Math.max(0, flash - dt);
      direction = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      player.x = Math.min(width - 40, Math.max(40, player.x + direction * 265 * dt));
      spawnClock += dt;
      const interval = Math.max(0.36, 0.65 - elapsed / duration * 0.18);
      if (spawnClock >= interval) {
        spawnClock = 0;
        spawn();
      }
      items.forEach((item) => {
        item.y += item.speed * dt * (boost > 0 ? 1.35 : 1);
        item.x += Math.sin(elapsed * 0.002 + item.phase) * 12 * dt;
        item.rotation += item.rotationSpeed * dt;
        if (!item.hit && Math.hypot(item.x - player.x, item.y - player.y) < item.radius + 35) {
          item.hit = true;
          if (item.type === "warm") {
            score += 1;
            boost = 1.8;
            floaters.push({ x: item.x, y: item.y, life: 1.1, text: "+1", good: true });
            feedback($("#flightFeedback"), "接住太阳暖流 +1，小翅膀充满电！");
            tone(820, 0.1, "sine", 0.035);
          } else {
            score = Math.max(0, score - 1);
            boost = 0;
            flash = 0.5;
            floaters.push({ x: item.x, y: item.y, life: 1.1, text: "-1", good: false });
            feedback($("#flightFeedback"), item.type === "cloud" ? "被雨云淋到啦，-1！快躲开寒流" : "风雪好大，-1！快躲开寒流云");
            tone(170, 0.16, "square", 0.025);
          }
        }
      });
      items = items.filter((item) => !item.hit && item.y < height + 80);
      floaters.forEach((floater) => { floater.life -= dt * 0.85; });
      floaters = floaters.filter((floater) => floater.life > 0).slice(-24);
      if (displayedScore !== score) { displayedScore = score; scoreNode.textContent = `☀ ${score}`; }
      const progress = Math.min(1, elapsed / duration);
      const location = progress < 0.34 ? "西伯利亚 · 起飞" : (progress < 0.68 ? "冬日草原 · 向暖" : "秦岭 · 穿云");
      if (location !== lastLocation) {
        lastLocation = location;
        $("#flightLocation").textContent = location;
      }
      if (elapsed - hudUpdatedAt >= 100) {
        hudUpdatedAt = elapsed;
        progressNode.style.width = `${progress * 100}%`;
      }
      if (elapsed >= duration) {
        cleanup();
        activeCleanup = null;
        completeFlight(score);
      }
    }

    function draw(time) {
      const progress = Math.min(1, elapsed / duration);
      drawFlightBackdrop(ctx, width, height, progress);
      if (!flightImages.siberia.complete) {
        const fallback = ctx.createLinearGradient(0, 0, 0, height);
        fallback.addColorStop(0, "#526f86");
        fallback.addColorStop(1, "#c4d4d7");
        ctx.fillStyle = fallback;
        ctx.fillRect(0, 0, width, height);
      }
      items.forEach((item) => drawFlightWeather(ctx, item, time));
      drawBird(ctx, player.x, player.y, 82 + Math.sin(time * 0.012) * 3, direction * 0.09 + Math.sin(time * 0.006) * 0.025, flash > 0);
      if (boost > 0) {
        ctx.strokeStyle = "rgba(255,221,108,.7)";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(player.x - 18, player.y + 55);
        ctx.lineTo(player.x - 25, player.y + 100);
        ctx.moveTo(player.x + 18, player.y + 55);
        ctx.lineTo(player.x + 25, player.y + 100);
        ctx.stroke();
      }
      floaters.forEach((floater) => {
        const t = 1 - Math.max(0, floater.life) / 1.1;
        const alpha = Math.min(1, floater.life * 1.9);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(floater.x, floater.y - 52 - t * 40);
        const scale = 1 + Math.sin(Math.min(1, t * 1.7) * Math.PI) * 0.22;
        ctx.scale(scale, scale);
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = "800 26px 'PingFang SC','Microsoft YaHei',sans-serif";
        ctx.lineJoin = "round";
        ctx.lineWidth = 9;
        ctx.strokeStyle = "rgba(255,255,255,.82)";
        ctx.strokeText(floater.text, 0, 0);
        ctx.lineWidth = 4;
        ctx.strokeStyle = floater.good ? "rgba(94,58,6,.4)" : "rgba(94,20,12,.4)";
        ctx.strokeText(floater.text, 0, 0);
        const floaterGradient = ctx.createLinearGradient(0, -15, 0, 15);
        if (floater.good) {
          floaterGradient.addColorStop(0, "#fff8c8");
          floaterGradient.addColorStop(0.55, "#ffd34d");
          floaterGradient.addColorStop(1, "#ff9d18");
          ctx.shadowColor = "rgba(255,190,60,.55)";
        } else {
          floaterGradient.addColorStop(0, "#ffc4b6");
          floaterGradient.addColorStop(0.55, "#ff6d52");
          floaterGradient.addColorStop(1, "#cf2c17");
          ctx.shadowColor = "rgba(224,71,47,.45)";
        }
        ctx.shadowBlur = 10;
        ctx.fillStyle = floaterGradient;
        ctx.fillText(floater.text, 0, 0);
        ctx.restore();
        ctx.save();
        ctx.globalAlpha = alpha * 0.5 * (1 - t);
        ctx.strokeStyle = floater.good ? "#ffe08a" : "#ffb3a4";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(floater.x, floater.y, 24 + t * 26, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      });
      ctx.fillStyle = "rgba(29,52,64,.48)";
      roundRectPath(ctx, width / 2 - 101, height - 37, 202, 26, 13);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,.9)";
      ctx.font = "11px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("左右滑动 · 躲开风雨雪 · 接住太阳暖流", width / 2, height - 20);
    }

    stopLoop = runGameLoop((time, dt) => {
      if (!running) return false;
      update(dt);
      if (running) draw(time);
      return running;
    });
  }

  function completeFlight(score) {
    state.highScores.flight = Math.max(state.highScores.flight, score);
    awardStamp("warm");
    successSound();
    showModal(`
      <div class="reward-photo flight"><img src="${asset("mountain.webp")}" alt="飞越秦岭后抵达汉中"></div>
      <span class="reward-badge">叮！已抵达北纬 33° 暖冬胜地</span>
      ${bigStamp("warm")}
      <h2>秦岭挡寒，汉中放晴</h2>
      <div class="eco-note">秦岭屏障阻挡北方寒流，北纬 33° 的汉中冬季温润如春。本次穿云共接住太阳暖流 <strong>${score}</strong> 颗。</div>
      <p class="reward-quote">“哇塞！秦岭大哥真能扛，把冷风全挡在山北边了！围巾扔了，墨镜戴上，这体感温度我给满分！”</p>
      <div class="modal-actions"><button id="arrivalMap" class="primary-btn">降落天汉湿地<svg><use href="#i-arrow-right"></use></svg></button></div>`, {
      closable: false,
      confetti: true,
      onReady(panel) { $("#arrivalMap", panel).addEventListener("click", () => go("map")); }
    });
  }

  /* Game 2: Han River feeding */
  function resetFeedingUI() {
    $("#feedingIntro").classList.remove("is-hidden");
    $("#feedingHud").classList.add("is-hidden");
    $("#feedingProgress").style.width = "0%";
    $("#feedingValue").textContent = "0";
    $("#feedingTime").textContent = "30s";
    prepareLevelImages(feedingImages, "feeding", $("#startFeedingBtn"));
  }

  const feedingKinds = {
    fish: { name: "小鱼", good: true, size: 70 },
    shrimp: { name: "小虾", good: true, size: 64 },
    bread: { name: "面包屑", good: true, size: 62 },
    spicy: { name: "辣条", good: false, size: 66 },
    chips: { name: "薯片", good: false, size: 66 },
    plastic: { name: "塑料袋", good: false, size: 60 },
    stone: { name: "石头", good: false, size: 62 }
  };
  const feedingGoodPool = ["fish", "shrimp", "bread"];
  const feedingBadPool = ["spicy", "chips", "plastic", "stone"];

  function paintFeedingBackdrop(ctx, width, height) {
    const image = feedingImages.bg;
    const base = ctx.createLinearGradient(0, 0, 0, height);
    base.addColorStop(0, "#cfe6ec");
    base.addColorStop(1, "#6fa4b2");
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, width, height);
    if (image.complete && image.naturalWidth) {
      const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
      const drawWidth = image.naturalWidth * scale;
      const drawHeight = image.naturalHeight * scale;
      ctx.drawImage(image, (width - drawWidth) / 2, (height - drawHeight) / 2, drawWidth, drawHeight);
    }
    const top = ctx.createLinearGradient(0, 0, 0, height * 0.32);
    top.addColorStop(0, "rgba(28,60,72,.34)");
    top.addColorStop(1, "rgba(28,60,72,0)");
    ctx.fillStyle = top;
    ctx.fillRect(0, 0, width, height * 0.32);
    const bottom = ctx.createLinearGradient(0, height - 170, 0, height);
    bottom.addColorStop(0, "rgba(22,52,60,0)");
    bottom.addColorStop(1, "rgba(22,52,60,.36)");
    ctx.fillStyle = bottom;
    ctx.fillRect(0, height - 170, width, 170);
  }

  let feedingBackdrop = null;
  function drawFeedingBackdrop(ctx, width, height, time) {
    if (!feedingBackdrop || feedingBackdrop.width !== ctx.canvas.width || feedingBackdrop.height !== ctx.canvas.height || feedingBackdrop.cssWidth !== width || feedingBackdrop.cssHeight !== height) {
      feedingBackdrop = document.createElement("canvas");
      feedingBackdrop.cssWidth = width;
      feedingBackdrop.cssHeight = height;
      feedingBackdrop.width = ctx.canvas.width;
      feedingBackdrop.height = ctx.canvas.height;
      const paint = feedingBackdrop.getContext("2d", { alpha: false });
      paint.scale(ctx.canvas.width / width, ctx.canvas.height / height);
      paintFeedingBackdrop(paint, width, height);
    }
    ctx.drawImage(feedingBackdrop, 0, 0, width, height);
    ctx.strokeStyle = "rgba(255,255,255,.2)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i += 1) {
      const y = height * 0.56 + i * 38 + Math.sin(time * 0.0013 + i) * 4;
      ctx.beginPath();
      for (let x = -30; x < width + 30; x += 34) {
        ctx.quadraticCurveTo(x + 17, y + Math.sin(time * 0.0017 + i + x * 0.02) * 4, x + 34, y);
      }
      ctx.stroke();
    }
  }

  function drawFoodSprite(ctx, item) {
    const image = feedingImages[item.kind];
    if (!image.complete || !image.naturalWidth) return;
    ctx.save();
    ctx.translate(item.x, item.y);
    ctx.rotate(item.rotation);
    drawSprite(ctx, image, item.size, "rgba(26,50,56,.26)", 12, 6);
    ctx.restore();
  }

  function startFeeding() {
    if (currentScreen !== "game2" || $("#feedingIntro").classList.contains("is-hidden")) return;
    const canvas = $("#feedingCanvas");
    $("#feedingIntro").classList.add("is-hidden");
    $("#feedingHud").classList.remove("is-hidden");
    let { ctx, width, height } = prepareCanvas(canvas);
    let running = true;
    let stopLoop = () => {};
    let hudUpdatedAt = -100;
    let displayedScore = -1;
    let displayedSeconds = -1;
    const scoreNode = $("#feedingValue");
    const progressNode = $("#feedingProgress");
    const timeNode = $("#feedingTime");
    let elapsed = 0;
    let spawnClock = 0;
    let score = 0;
    let goodHits = 0;
    let badHits = 0;
    let bounce = 0;
    let items = [];
    let floaters = [];
    let ripples = [];
    const duration = 30000;

    const resize = () => {
      const previousWidth = width;
      const previousHeight = height;
      ({ ctx, width, height } = prepareCanvas(canvas));
      for (const item of [...items, ...floaters, ...ripples]) {
        item.x *= width / previousWidth;
        item.y *= height / previousHeight;
      }
    };
    const stopObserving = observeCanvasSize(canvas, resize);

    const cleanup = () => {
      running = false;
      stopLoop();
      stopObserving();
      canvas.removeEventListener("pointerdown", tap);
    };
    setCleanup(cleanup);

    function spawn() {
      const good = Math.random() < 0.58;
      const pool = good ? feedingGoodPool : feedingBadPool;
      const kind = pool[Math.floor(Math.random() * pool.length)];
      const config = feedingKinds[kind];
      items.push({
        kind,
        good,
        name: config.name,
        size: config.size,
        x: config.size * 0.7 + 10 + Math.random() * Math.max(10, width - config.size * 1.4 - 20),
        y: height + config.size * 0.7,
        vx: (Math.random() - 0.5) * 115,
        vy: -(620 + Math.random() * 200),
        gravity: 900,
        rotation: (Math.random() - 0.5) * 1.1,
        spin: (Math.random() - 0.5) * 3.2,
        hit: false
      });
    }

    function collect(item, x, y) {
      item.hit = true;
      if (item.good) {
        score += 1;
        goodHits += 1;
        bounce = 0.3;
        floaters.push({ x: item.x, y: item.y, life: 1.05, text: "+1", good: true });
        ripples.push({ x, y, life: 0.55, duration: 0.55, good: true });
        const lines = {
          fish: "汉江小鱼 +1，鲜掉眉毛！",
          shrimp: "小虾 +1，好水质才有的鲜甜！",
          bread: "面包屑 +1，适量投喂刚刚好！"
        };
        feedback($("#feedingFeedback"), lines[item.kind]);
        tone(700 + Math.random() * 140, 0.08, "sine", 0.03);
      } else {
        score = Math.max(0, score - 1);
        badHits += 1;
        floaters.push({ x: item.x, y: item.y, life: 1.05, text: "-1", good: false });
        ripples.push({ x, y, life: 0.55, duration: 0.55, good: false });
        const lines = {
          spicy: "辣条高油高盐，-1！鸥宝肠胃受不了",
          chips: "薯片太咸啦，-1！请文明投喂",
          plastic: "塑料袋不能吃，-1！一起守护湿地",
          stone: "石头吞不下，-1！别乱扔呀"
        };
        feedback($("#feedingFeedback"), lines[item.kind]);
        tone(170, 0.16, "square", 0.024);
      }
    }

    function tap(event) {
      const rect = canvas.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      for (let i = items.length - 1; i >= 0; i -= 1) {
        const item = items[i];
        if (item.hit) continue;
        if (Math.hypot(item.x - x, item.y - y) <= item.size * 0.62) {
          collect(item, x, y);
          return;
        }
      }
      ripples.push({ x, y, life: 0.5, duration: 0.5, good: false, miss: true });
    }
    canvas.addEventListener("pointerdown", tap);

    function update(dt) {
      elapsed += dt * 1000;
      spawnClock += dt;
      const interval = Math.max(0.36, 0.62 - elapsed / duration * 0.2);
      if (spawnClock >= interval) {
        spawnClock = 0;
        spawn();
      }
      items.forEach((item) => {
        if (item.hit) return;
        item.vy += item.gravity * dt;
        item.x += item.vx * dt;
        item.y += item.vy * dt;
        item.rotation += item.spin * dt;
        const half = item.size / 2;
        if (item.x < half) { item.x = half; item.vx = Math.abs(item.vx) * 0.7; }
        else if (item.x > width - half) { item.x = width - half; item.vx = -Math.abs(item.vx) * 0.7; }
      });
      items = items.filter((item) => !item.hit && item.y < height + item.size * 1.4);
      floaters.forEach((floater) => { floater.life -= dt * 0.95; });
      floaters = floaters.filter((floater) => floater.life > 0);
      ripples.forEach((ripple) => { ripple.life -= dt; });
      ripples = ripples.filter((ripple) => ripple.life > 0);
      bounce = Math.max(0, bounce - dt);
      if (displayedScore !== score) { displayedScore = score; scoreNode.textContent = score; }
      if (elapsed - hudUpdatedAt >= 100) {
        hudUpdatedAt = elapsed;
        progressNode.style.width = `${Math.min(100, elapsed / duration * 100)}%`;
      }
      const seconds = Math.max(0, Math.ceil((duration - elapsed) / 1000));
      if (displayedSeconds !== seconds) { displayedSeconds = seconds; timeNode.textContent = `${seconds}s`; }
      if (elapsed >= duration) {
        cleanup();
        activeCleanup = null;
        completeFeeding({ score, goodHits, badHits });
      }
    }

    function draw(time) {
      drawFeedingBackdrop(ctx, width, height, time);
      drawBird(ctx, width / 2, height - 96 + Math.sin(time * 0.004) * 3 - bounce * 46, 70, 0, false);
      items.forEach((item) => drawFoodSprite(ctx, item));
      ripples.forEach((ripple) => {
        const t = 1 - ripple.life / ripple.duration;
        ctx.save();
        ctx.globalAlpha = (1 - t) * 0.72;
        ctx.strokeStyle = ripple.miss ? "rgba(255,255,255,.78)" : (ripple.good ? "#fff3bb" : "#ffd6cd");
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(ripple.x, ripple.y, 8 + t * 34, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      });
      floaters.forEach((floater) => {
        const t = 1 - Math.max(0, floater.life) / 1.05;
        ctx.save();
        ctx.globalAlpha = Math.min(1, floater.life * 2);
        ctx.translate(floater.x, floater.y - 44 - t * 38);
        const scale = 1 + Math.sin(Math.min(1, t * 1.6) * Math.PI) * 0.2;
        ctx.scale(scale, scale);
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = "800 27px 'PingFang SC','Microsoft YaHei',sans-serif";
        ctx.lineJoin = "round";
        ctx.lineWidth = 10;
        ctx.strokeStyle = "rgba(255,255,255,.86)";
        ctx.strokeText(floater.text, 0, 0);
        ctx.lineWidth = 4;
        ctx.strokeStyle = floater.good ? "rgba(94,58,6,.42)" : "rgba(94,20,12,.42)";
        ctx.strokeText(floater.text, 0, 0);
        const gradient = ctx.createLinearGradient(0, -16, 0, 16);
        if (floater.good) {
          gradient.addColorStop(0, "#fff8c8");
          gradient.addColorStop(0.55, "#ffd34d");
          gradient.addColorStop(1, "#ff9d18");
        } else {
          gradient.addColorStop(0, "#ffc4b6");
          gradient.addColorStop(0.55, "#ff6d52");
          gradient.addColorStop(1, "#cf2c17");
        }
        ctx.shadowColor = floater.good ? "rgba(255,176,40,.5)" : "rgba(207,44,23,.45)";
        ctx.shadowBlur = 8;
        ctx.fillStyle = gradient;
        ctx.fillText(floater.text, 0, 0);
        ctx.restore();
      });
      ctx.fillStyle = "rgba(24,52,60,.42)";
      roundRectPath(ctx, width / 2 - 124, height - 38, 248, 27, 14);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,.92)";
      ctx.font = "11px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "alphabetic";
      ctx.fillText("点击抛起的食物 · 鲜味 +1 · 垃圾 −1", width / 2, height - 20);
    }

    stopLoop = runGameLoop((time, dt) => {
      if (!running) return false;
      update(dt);
      if (running) draw(time);
      return running;
    });
  }

  function completeFeeding({ score, goodHits, badHits }) {
    state.highScores.feeding = Math.max(state.highScores.feeding, score);
    awardStamp("food");
    successSound();
    showModal(`
      <div class="reward-photo"><img src="${asset("humans.webp")}" alt="鸥宝与汉中市民在江边快乐合影"></div>
      <span class="reward-badge">文明投喂认证 · 干饭得分 ${score}</span>
      ${bigStamp("food")}
      <h2>水清鱼肥，快乐老家</h2>
      <div class="eco-note">这一局点中 <strong>${goodHits}</strong> 份汉江鲜味，也识别出 <strong>${badHits}</strong> 件不该入口的东西。汉江水质常年保持优良，丰富水生物与文明护鸥的市民，让候鸟安心越冬。</div>
      <p class="reward-quote">“嗝——水清鱼肥，人类还这么懂科学投喂，我宣布这里就是我的快乐老家！”</p>
      <div class="modal-actions"><button id="feedingBackMap" class="primary-btn">带着印章返回湿地地图</button></div>`, {
      closable: false,
      confetti: true,
      onReady(panel) { $("#feedingBackMap", panel).addEventListener("click", () => go("map")); }
    });
  }

  /* Quiz */
  function renderQuiz() {
    const solved = state.quiz.filter(Boolean).length;
    $("#quizProgress").textContent = `${solved} / 3`;
    $("#quizProgressFill").style.width = `${solved / 3 * 100}%`;
    $("#quizPhotos").innerHTML = quizData.map((item, index) => `
      <article class="quiz-photo-card" data-index="${index}">
        <div class="quiz-photo-frame">
          <img src="${asset(item.image)}" alt="${item.title}">
          <button class="paw-hotspot paw-${index} ${state.quiz[index] ? "solved" : ""}" data-quiz="${index}" aria-label="${state.quiz[index] ? "复习" : "发现"}${item.subtitle}">
            <svg><use href="${state.quiz[index] ? "#i-check" : "#i-paw"}"></use></svg>
          </button>
        </div>
        <div class="photo-caption"><strong>${item.title}</strong><span class="${state.quiz[index] ? "solved-label" : ""}">${state.quiz[index] ? "秘密已解锁 · 点击复习" : "寻找闪光爪印"}</span></div>
      </article>`).join("");
    $$("[data-quiz]").forEach((button) => button.addEventListener("click", () => openQuiz(Number(button.dataset.quiz))));
  }

  function openQuiz(index) {
    const item = quizData[index];
    if (state.quiz[index]) {
      showQuizFact(index, false);
      return;
    }
    showModal(`
      <span class="reward-badge">${item.subtitle}</span>
      <h2>${item.question}</h2>
      <div class="quiz-options">${item.options.map((option, optionIndex) => `<button class="quiz-option" data-option="${optionIndex}"><span>${String.fromCharCode(65 + optionIndex)}</span>${option}</button>`).join("")}</div>
      <p class="quiz-feedback" aria-live="polite"></p>`, {
      label: item.subtitle,
      onReady(panel) {
        $$("[data-option]", panel).forEach((button) => button.addEventListener("click", () => {
          const selected = Number(button.dataset.option);
          if (selected === item.answer) {
            button.classList.add("correct");
            $$("[data-option]", panel).forEach((option) => { option.disabled = true; });
            state.quiz[index] = true;
            saveState();
            successSound();
            setTimeout(() => showQuizFact(index, true), 380);
          } else {
            button.classList.remove("wrong");
            void button.offsetWidth;
            button.classList.add("wrong");
            $(".quiz-feedback", panel).textContent = "这条线索还对不上，再想想，可以重新选择。";
            tone(210, 0.12, "triangle", 0.025);
          }
        }));
      }
    });
  }

  function showQuizFact(index, newlySolved) {
    const item = quizData[index];
    showModal(`
      <span class="reward-badge">${newlySolved ? "回答正确 · 生态秘密已解锁" : "已收藏的生态线索"}</span>
      <h2>${item.subtitle}</h2>
      <div class="quiz-fact">${item.fact}</div>
      <p class="reward-quote">“${item.quote}”</p>
      <div class="modal-actions"><button id="collectClue" class="primary-btn">${newlySolved ? "收下这条线索" : "返回实景"}</button></div>`, {
      closable: false,
      onReady(panel) {
        $("#collectClue", panel).addEventListener("click", () => {
          closeModal();
          renderQuiz();
          if (newlySolved && allQuiz()) completeQuiz();
          else if (newlySolved) toast(`已解锁 ${state.quiz.filter(Boolean).length}/3 个生态秘密`);
        });
      }
    });
  }

  function completeQuiz() {
    awardStamp("guard");
    successSound();
    showModal(`
      ${bigStamp("guard")}
      <h2>生态秘密，全部破案</h2>
      <div class="eco-note">冬羽耳斑、南水北调中线水源涵养地、国宝朱鹮——三条线索共同拼出汉中的生态满分答卷。</div>
      <p class="reward-quote">“秘密全破案！这生态环境，妥妥的鸟界理想居所！”</p>
      <div class="modal-actions">
        ${allStamps() ? '<button id="quizToReport" class="primary-btn">集齐3枚印章！查看生态报告</button>' : ""}
        <button id="quizBackMap" class="${allStamps() ? "text-btn" : "primary-btn"}">返回湿地地图</button>
      </div>`, {
      closable: false,
      confetti: true,
      onReady(panel) {
        if ($("#quizToReport", panel)) $("#quizToReport", panel).addEventListener("click", () => go("report"));
        $("#quizBackMap", panel).addEventListener("click", () => go("map"));
      }
    });
  }

  /* Sunset white noise */
  function initSunset() {
    const button = $("#listenBtn");
    const label = $("strong", button);
    const hint = $("small", button);
    button.setAttribute("aria-pressed", "false");
    const rest = () => {
      button.classList.remove("listening");
      button.setAttribute("aria-pressed", "false");
      label.textContent = "点击聆听 · 汉江傍晚";
      hint.textContent = "点击播放 · 再点暂停";
    };
    resetSunsetUI = rest;
    button.addEventListener("click", () => {
      if (!state.sound) { toast("先打开右上角声音，再听汉江晚风吧"); return; }
      if (button.classList.contains("listening")) {
        rest();
        stopRiver();
        return;
      }
      if (startRiver()) {
        button.classList.add("listening");
        button.setAttribute("aria-pressed", "true");
        label.textContent = "正在播放 · 江水与晚风";
        hint.textContent = "再点一下，暂停白噪音";
      }
    });
    button.addEventListener("contextmenu", (event) => event.preventDefault());
  }

  /* Report */
  function renderReport() {
    const item = reportData[reportIndex];
    $("#reportCard").innerHTML = `
      <article class="polaroid-report ${item.className}">
        <img src="${asset(item.image)}" alt="${item.type}">
        <div class="polaroid-copy"><small>${item.type}</small><h3>${item.title} <span class="five-stars">★★★★★</span></h3><p>${item.text}</p></div>
      </article>`;
    $("#reportDots").innerHTML = reportData.map((_, index) => `<i class="${index === reportIndex ? "active" : ""}"></i>`).join("");
    $("#reportPrev").disabled = reportIndex === 0;
    $("#reportNext").disabled = reportIndex === reportData.length - 1;
    $("#reportSummary").classList.toggle("is-hidden", reportIndex !== 2);
    $("#giftBtn").classList.toggle("is-hidden", reportIndex !== 2);
  }

  function changeReport(delta) {
    const next = Math.max(0, Math.min(reportData.length - 1, reportIndex + delta));
    if (next === reportIndex) return;
    reportIndex = next;
    tone(440 + reportIndex * 70, 0.08, "triangle", 0.025);
    renderReport();
  }

  function initReport() {
    $("#reportPrev").addEventListener("click", () => changeReport(-1));
    $("#reportNext").addEventListener("click", () => changeReport(1));
    let startX = null;
    $("#reportCard").addEventListener("pointerdown", (event) => { startX = event.clientX; });
    $("#reportCard").addEventListener("pointerup", (event) => {
      if (startX === null) return;
      const distance = event.clientX - startX;
      if (Math.abs(distance) > 45) changeReport(distance < 0 ? 1 : -1);
      startX = null;
    });
    $("#giftBtn").addEventListener("click", openEnvelope);
  }

  function openEnvelope() {
    showModal(`
      <div class="envelope-modal">
        <span class="reward-badge">3 / 3 生态印章已集齐</span>
        <h2>你的“鸥”气大礼包已送达</h2>
        <div id="envelope" class="envelope"><span class="wax-seal"><svg><use href="#i-paw"></use></svg></span></div>
        <p>点击火漆信封，解锁全套 6 张汉中限定高清壁纸，还有红嘴鸥与朱鹮的隐藏同框款。</p>
        <div class="modal-actions"><button id="openEnvelopeBtn" class="primary-btn">拆封信封</button></div>
      </div>`, {
      label: "鸥宝壁纸大礼包",
      onReady(panel) {
        $("#openEnvelopeBtn", panel).addEventListener("click", (event) => {
          event.currentTarget.disabled = true;
          $("#envelope", panel).classList.add("open");
          state.galleryUnlocked = true;
          saveState();
          successSound();
          launchConfetti();
          setTimeout(() => go("gallery"), 900);
        });
      }
    });
  }

  /* Gallery */
  function renderGallery() {
    if (!galleryArtwork) {
      toast("壁纸素材暂未加载，请刷新页面后重试。");
      return;
    }
    const position = box => `left:${box.x / galleryArtwork.width * 100}%;top:${box.y / galleryArtwork.height * 100}%;width:${box.width / galleryArtwork.width * 100}%;height:${box.height / galleryArtwork.height * 100}%`;
    $("#galleryArtwork").style.backgroundImage = `url("${asset(galleryArtwork.background)}")`;
    $("#wallpaperGrid").innerHTML = wallpapers.map((item, index) => `
      <button class="gallery-art-card wallpaper-open" data-wallpaper="${index}" aria-label="预览${item.label}壁纸" style="${position(item.placement)}"><img src="${asset(item.thumb)}" alt="${item.title}" decoding="async" draggable="false"></button>`).join("");
    $$("[data-wallpaper]").forEach((button) => button.addEventListener("click", () => previewWallpaper(Number(button.dataset.wallpaper))));
    const single = $("#saveSingleWallpaperBtn");
    const bundle = $("#downloadAllWallpapersBtn");
    single.style.cssText = position(galleryArtwork.buttons[0]);
    bundle.style.cssText = position(galleryArtwork.buttons[1]);
    single.innerHTML = `<img src="${asset(galleryArtwork.buttons[0].src)}" alt="" decoding="async">`;
    bundle.innerHTML = `<img src="${asset(galleryArtwork.buttons[1].src)}" alt="" decoding="async">`;
    single.onclick = () => previewWallpaper(Math.max(0, Math.min(5, state.selectedWallpaper || 0)));
    bundle.href = asset(galleryArtwork.archive);
  }

  function previewWallpaper(index) {
    state.selectedWallpaper = index;
    saveState();
    const item = wallpapers[index];
    const root = $("#modalRoot");
    if (!$(".wallpaper-preview", root)) {
      closeModal();
      root.innerHTML = `
      <div class="modal-backdrop"></div>
      <div class="wallpaper-preview" role="dialog" aria-modal="true" aria-label="壁纸预览">
        <button class="modal-close" aria-label="关闭"><svg><use href="#i-close"></use></svg></button>
        <img decoding="async" width="${item.width}" height="${item.height}" alt="${item.title}">
        <p class="wallpaper-preview-title"></p>
        <nav class="wallpaper-preview-nav" aria-label="切换壁纸">
          <button class="round-btn" data-preview-previous aria-label="上一张壁纸"><svg><use href="#i-arrow-left"></use></svg></button>
          <span aria-live="polite"></span>
          <button class="round-btn" data-preview-next aria-label="下一张壁纸"><svg><use href="#i-arrow-right"></use></svg></button>
        </nav>
        <p class="wallpaper-save-hint">手机长按图片保存，也可点击下方按钮下载</p>
        <a class="primary-btn"><svg><use href="#i-download"></use></svg>下载这张高清壁纸</a>
      </div>`;
      root.classList.add("open");
      $(".modal-backdrop", root).addEventListener("click", closeModal);
      $(".modal-close", root).addEventListener("click", closeModal);
      $("[data-preview-previous]", root).addEventListener("click", () => previewWallpaper((state.selectedWallpaper + wallpapers.length - 1) % wallpapers.length));
      $("[data-preview-next]", root).addEventListener("click", () => previewWallpaper((state.selectedWallpaper + 1) % wallpapers.length));
    }
    const image = $(".wallpaper-preview > img", root);
    image.src = asset(`wallpapers/${item.file}`);
    image.alt = item.title;
    image.width = item.width;
    image.height = item.height;
    $(".wallpaper-preview-title", root).textContent = item.title;
    $(".wallpaper-preview-nav span", root).textContent = `${index + 1} / ${wallpapers.length}`;
    const download = $(".wallpaper-preview .primary-btn", root);
    download.href = image.src;
    download.download = item.download;
  }

  function loadImage(src) {
    if (imageCache.has(src)) return imageCache.get(src);
    const pending = new Promise((resolve, reject) => {
      const image = new Image();
      image.decoding = "async";
      image.onload = () => image.decode().catch(() => {}).then(() => resolve(image));
      image.onerror = () => { imageCache.delete(src); reject(new Error("Image unavailable")); };
      image.src = src;
    });
    imageCache.set(src, pending);
    return pending;
  }

  function drawImageCover(ctx, image, x, y, width, height) {
    const scale = Math.max(width / image.width, height / image.height);
    const sourceWidth = width / scale;
    const sourceHeight = height / scale;
    const sourceX = (image.width - sourceWidth) / 2;
    const sourceY = (image.height - sourceHeight) * 0.62;
    ctx.drawImage(image, sourceX, Math.max(0, Math.min(image.height - sourceHeight, sourceY)), sourceWidth, sourceHeight, x, y, width, height);
  }

  function rankFor(name) {
    let hash = 0;
    for (const char of name) hash = (hash * 31 + char.codePointAt(0)) % 100000;
    return 8642 + hash % 1358;
  }

  function drawQRCode(ctx, text, x, y, size) {
    ctx.fillStyle = "#fffdf5";
    ctx.fillRect(x - 7, y - 7, size + 14, size + 14);
    if (typeof window.qrcode !== "function") {
      ctx.fillStyle = "#765b45"; ctx.font = "14px sans-serif"; ctx.textAlign = "center";
      ctx.fillText("鸥宝暖冬手账", x + size / 2, y + size / 2);
      return;
    }
    try {
      const qr = window.qrcode(0, "M");
      qr.addData(text);
      qr.make();
      const count = qr.getModuleCount();
      const cell = size / count;
      ctx.fillStyle = "#4b3024";
      for (let row = 0; row < count; row += 1) {
        for (let col = 0; col < count; col += 1) {
          if (qr.isDark(row, col)) ctx.fillRect(x + col * cell, y + row * cell, Math.ceil(cell), Math.ceil(cell));
        }
      }
    } catch (error) {
      ctx.fillStyle = "#765b45"; ctx.font = "14px sans-serif"; ctx.textAlign = "center";
      ctx.fillText("3000公里的生态赴约", x + size / 2, y + size / 2);
    }
  }

  async function generatePoster() {
    const canvas = $("#posterCanvas");
    if (!canvas) return;
    const token = ++posterRenderToken;
    const ctx = canvas.getContext("2d");
    canvas.width = 750;
    canvas.height = 1200;
    const name = ($("#nicknameInput")?.value.trim() || "云护鸥官").slice(0, 12);
    const rank = rankFor(name);
    state.nickname = name;
    state.rank = rank;
    saveState();
    const selected = wallpapers[state.selectedWallpaper] || wallpapers[0];
    ctx.fillStyle = "#eadbbe"; ctx.fillRect(0, 0, 750, 1200);
    try {
      const image = await loadImage(asset(selected.thumb));
      if (token !== posterRenderToken || !$("#posterCanvas")) return;
      drawImageCover(ctx, image, 0, 0, 750, 1200);
    } catch (error) {
      ctx.fillStyle = "#88a99a"; ctx.fillRect(0, 0, 750, 1200);
    }
    if (token !== posterRenderToken) return;

    const topShade = ctx.createLinearGradient(0, 0, 0, 320);
    topShade.addColorStop(0, "rgba(48,36,28,.72)"); topShade.addColorStop(1, "rgba(48,36,28,0)");
    ctx.fillStyle = topShade; ctx.fillRect(0, 0, 750, 330);
    ctx.textAlign = "left"; ctx.fillStyle = "#fff6df";
    ctx.font = '700 24px "Microsoft YaHei", sans-serif'; ctx.fillText("3000 KM · WINTER JOURNAL", 48, 64);
    ctx.font = '700 51px "STKaiti", "KaiTi", serif'; ctx.fillText("鸥宝的汉中暖冬手账", 46, 132);
    ctx.font = '22px "Microsoft YaHei", sans-serif'; ctx.fillStyle = "#f7d992"; ctx.fillText("北纬 33° · 天汉湿地 · 生态认证", 50, 177);

    ctx.fillStyle = "rgba(255,250,236,.94)";
    roundRectPath(ctx, 38, 785, 674, 375, 26); ctx.fill();
    ctx.strokeStyle = "rgba(115,78,48,.35)"; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = "#8b7059"; ctx.font = '22px "Microsoft YaHei", sans-serif';
    ctx.fillText(`我是 ${name}`, 72, 842);
    ctx.fillStyle = "#4d3024"; ctx.font = '700 33px "Microsoft YaHei", sans-serif';
    ctx.fillText(`第 ${rank} 位汉中云护鸥官`, 70, 893);
    ctx.fillStyle = "#6f7f63"; ctx.font = '20px "Microsoft YaHei", sans-serif';
    ctx.fillText("已和鸥宝共同认证北纬 33° 的绝美生态", 72, 934);
    ctx.fillStyle = "#9a6a46"; ctx.font = '18px "Microsoft YaHei", sans-serif';
    ctx.fillText(selected.label, 72, 974);

    stampDefs.forEach((def, index) => {
      const x = 100 + index * 118;
      const y = 1055;
      ctx.save(); ctx.translate(x, y); ctx.rotate((index - 1) * .08);
      ctx.strokeStyle = "#a4523c"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, 42, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 35, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = "#a4523c"; ctx.textAlign = "center"; ctx.font = '700 14px "Microsoft YaHei", sans-serif';
      ctx.fillText(def.short.slice(0, 2), 0, -3); ctx.fillText(def.short.slice(2), 0, 16);
      ctx.restore();
    });
    const qrText = location.protocol.startsWith("http") ? `${location.href.split("#")[0]}#gallery` : "鸥宝的汉中暖冬手账：3000公里的生态赴约，来天汉湿地找我玩！";
    if (!posterQRCode) {
      posterQRCode = document.createElement("canvas");
      posterQRCode.width = posterQRCode.height = 149;
      drawQRCode(posterQRCode.getContext("2d"), qrText, 7, 7, 135);
    }
    ctx.drawImage(posterQRCode, 528, 993);
    ctx.fillStyle = "#765b45"; ctx.textAlign = "center"; ctx.font = '16px "Microsoft YaHei", sans-serif';
    ctx.fillText("扫一下，来汉中找我玩", 602, 1150);
    ctx.textAlign = "left"; ctx.fillStyle = "rgba(255,250,236,.85)"; ctx.font = '18px "Microsoft YaHei", sans-serif';
    ctx.fillText("长按保存海报，邀请好友一起云护鸥", 45, 754);
    return { token, name };
  }

  function openPoster() {
    showModal(`
      <h2>生成我的护鸥明信片</h2>
      <div class="nickname-field"><label for="nicknameInput">你的昵称</label><input id="nicknameInput" maxlength="12" value="${state.nickname.replace(/[<>&"]/g, "")}" autocomplete="off"></div>
      <canvas id="posterCanvas" width="750" height="1200" aria-label="专属汉中护鸥明信片"></canvas>
      <img id="posterImage" alt="专属汉中护鸥明信片，可长按保存" hidden decoding="async">
      <p class="poster-hint">当前选用：${wallpapers[state.selectedWallpaper].label} · 昵称会生成专属打卡编号</p>
      <div class="modal-actions"><a id="downloadPosterBtn" class="primary-btn" role="button" aria-disabled="true" aria-busy="true"><svg><use href="#i-download"></use></svg><span data-save-label>正在生成明信片…</span></a></div>
      <p class="poster-hint">也可长按上方明信片图片保存到相册。</p>`, {
      panelClass: "poster-panel",
      label: "专属护鸥明信片",
      onReady(panel) {
        let debounce = 0;
        let disposed = false;
        let objectURL = "";
        let downloaded = false;
        const button = $("#downloadPosterBtn", panel);
        const canvas = $("#posterCanvas", panel);
        const image = $("#posterImage", panel);
        const releaseURL = () => {
          if (!objectURL) return;
          const previous = objectURL;
          if (downloaded) setTimeout(() => URL.revokeObjectURL(previous), 60000);
          else URL.revokeObjectURL(previous);
          objectURL = "";
          downloaded = false;
        };
        const prepare = async () => {
          const result = await generatePoster();
          if (!result || disposed || result.token !== posterRenderToken) return;
          canvas.toBlob((blob) => {
            if (!blob || disposed || result.token !== posterRenderToken) return;
            releaseURL();
            objectURL = URL.createObjectURL(blob);
            image.src = objectURL;
            image.hidden = false;
            canvas.hidden = true;
            button.href = objectURL;
            button.download = `${result.name}-汉中护鸥明信片.png`;
            button.setAttribute("aria-disabled", "false");
            button.removeAttribute("aria-busy");
            $("[data-save-label]", button).textContent = "保存我的明信片";
          }, "image/png");
        };
        $("#nicknameInput", panel).addEventListener("input", () => {
          clearTimeout(debounce);
          posterRenderToken++;
          button.removeAttribute("href");
          button.setAttribute("aria-disabled", "true");
          button.setAttribute("aria-busy", "true");
          $("[data-save-label]", button).textContent = "正在更新明信片…";
          debounce = setTimeout(prepare, 280);
        });
        button.addEventListener("click", (event) => {
          if (button.getAttribute("aria-disabled") === "true") {
            event.preventDefault();
            toast("明信片正在生成，请稍候；准备好后可以直接下载或长按保存");
            return;
          }
          // Keep the browser's download in this tap; PNG encoding has already finished.
          downloaded = true;
          toast("如未弹出下载，请长按明信片图片保存到相册");
        });
        void prepare();
        return () => {
          disposed = true;
          clearTimeout(debounce);
          releaseURL();
        };
      }
    });
  }

  /* Global events */
  function initEvents() {
    $("#coverBackBtn").classList.toggle("is-hidden", !embeddedInBook && !openedFromBook);
    $("#coverBackBtn").addEventListener("click", () => {
      if (embeddedInBook) {
        window.parent.postMessage({ type: "oubao-game-exit" }, location.origin);
      } else if (openedFromBook) {
        history.back();
      }
    });
    $("#finishBookBtn").classList.toggle("is-hidden", !embeddedInBook && !openedFromBook);
    $("#finishBookBtn").addEventListener("click", finishJourney);
    $("#startBtn").addEventListener("click", startJourney);
    $("#soundBtn").addEventListener("click", toggleSound);
    $("#coverSoundBtn").addEventListener("click", toggleSound);
    $("#backBtn").addEventListener("click", () => go(parentScreen[currentScreen] || "cover"));
    $("#startFlightBtn").addEventListener("click", startFlight);
    $("#startFeedingBtn").addEventListener("click", startFeeding);
    $("#posterBtn").addEventListener("click", openPoster);
    $("#revisitBtn").addEventListener("click", () => go("map"));
    document.addEventListener("click", (event) => {
      if (event.target.closest("button, a") && !event.target.closest("#listenBtn, #takeoffBtn, #soundBtn, #coverSoundBtn")) tone(510, 0.045, "sine", 0.018);
    });
    document.addEventListener("visibilitychange", () => {
      pageHidden = document.hidden;
      if (pageHidden) {
        duskActive = false;
        if (duskAudio) { try { duskAudio.pause(); } catch (error) { /* ignore */ } }
        if (bgmAudio) { try { bgmAudio.pause(); } catch (error) { /* ignore */ } }
        if (typeof resetSunsetUI === "function") resetSunsetUI();
      } else {
        updateBgm(1400);
      }
    });
    document.addEventListener("pointerdown", (event) => {
      if (event.target.closest("#soundBtn, #coverSoundBtn, #listenBtn")) return;
      primeWeixinAudio();
      if (!duskActive) nudgeBgm(1200);
    });
    document.addEventListener("WeixinJSBridgeReady", primeWeixinAudio, false);
    primeWeixinAudio();
    window.addEventListener("load", () => { if (state.sound) ensureBgm(); });
    window.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && $("#modalRoot").classList.contains("open")) closeModal();
      if (currentScreen === "report" && !$("#modalRoot").classList.contains("open")) {
        if (event.key === "ArrowLeft") changeReport(-1);
        if (event.key === "ArrowRight") changeReport(1);
      }
    });
  }

  createSnow();
  updateSoundUI();
  initEvents();
  initDeparture();
  initMap();
  initSunset();
  initReport();
  initLoading();
})();
