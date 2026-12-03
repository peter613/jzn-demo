/* =========================================================
   舊振南行銷策略競賽・數位多寶閣互動原型體驗
   共用互動邏輯與 Google Sheets 串接 (app.js)
   - 送禮者：LINE 綁定 ➔ 經典隨心盲盒（扇形三款）上滑入櫃 ➔ 履約選項 ➔ 評分
   - 收禮者：24hr 贈送卡 ➔ LINE 綁定 ➔ 三選一輪播 ➔ 上滑入櫃 ➔ 領取分享 ➔ 評分
   ========================================================= */

// ★ 請在此貼上您部署好的 Google Apps Script 網頁應用程式網址
const GOOGLE_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbzG3yYR_W2mWqiGgqs0PEdbkAg6Eb2KKaggaM9OiZl-wEjUeVsNOSOotYHgREjTu4PA/exec";

(function () {
  const ROLE = document.body.dataset.role || "sender"; // "sender" | "receiver"
  const IS_SENDER = ROLE === "sender";

  const CAKES = [
    {
      id: "pineapple",
      name: "鳳梨酥",
      img: "image/pineapple.jpg",
      slogan: "「經典不敗・酸甜金黃酥香一口入魂」",
      desc: "飽滿鳳梨果香與柔和奶油酥皮完美交織，下午茶配茶首選。"
    },
    {
      id: "green_bean",
      name: "綠豆椪",
      img: "image/green_bean.jpg",
      slogan: "「經典不敗・綿密清甜百年手作工藝」",
      desc: "細緻如雪的綠豆內餡搭配層層薄酥，清爽不甜膩的職人滋味。"
    },
    {
      id: "sun",
      name: "太陽餅",
      img: "image/sun.jpg",
      slogan: "「經典不敗・層層酥皮麥芽甜蜜滋味」",
      desc: "一口咬下酥脆千層外皮，感受麥芽糖餡在口中化開的幸福感。"
    }
  ];

  const ROLE_CONFIG = {
    sender: {
      roleLabel: "送禮者",
      cabinetHint: "👇 點擊櫥櫃裡的隨心盲盒，選擇送禮履約方式",
      modalTag: "【已選購・準備贈送】",
      modalTitle: "【已選購・準備贈送】舊振南經典漢餅隨心盲盒（三款任選）",
      itemLabel: "經典漢餅隨心盲盒",
      finishBtn: "完成送禮體驗，前往評分 ✨",
      actions: [
        {
          id: "store_pickup",
          label: "自選門市取貨",
          sub: "最快 30 分鐘・跨店彈性取",
          renderResult: () => `
            <strong>✅ 門市取貨預約確認</strong><br/>
            已為您保留「舊振南高雄中正旗艦店」的<b>經典漢餅隨心盲盒</b>取貨名額！憑 LINE 會員條碼即可快速領取。
          `
        },
        {
          id: "cold_delivery",
          label: "低溫宅配到府",
          sub: "新鮮鎖鮮・直送親友府上",
          renderResult: () => `
            <strong>🚚 低溫宅配填單確認</strong><br/>
            已建立<b>經典漢餅隨心盲盒</b>低溫保鮮配送單，將由黑貓低溫宅急便於 2 個工作天內送達指定地址。
          `
        },
        {
          id: "gift_card_link",
          label: "生成 24hr 贈送卡連結",
          sub: "LINE 一鍵傳情・好友自選口味",
          renderResult: () => `
            <strong>🎁 已生成 24 小時限時贈送卡連結！</strong><br/>
            好友點擊即可從鳳梨酥、綠豆椪、太陽餅中自選喜愛口味入櫃，超過 24 小時未領取將自動退回您的帳戶。
            <div class="copy-link-row">
              <input class="fake-link-input" type="text" readonly value="https://jzn.gift/24h/X8K9-2026" />
              <button type="button" class="copy-btn" data-copy-link="https://jzn.gift/24h/X8K9-2026">複製連結</button>
            </div>
          `
        }
      ]
    },
    receiver: {
      roleLabel: "收禮者",
      cabinetHint: "👇 點擊櫥櫃裡收到的糕餅，選擇領取或分享",
      modalTag: "【好友贈送・已收到的心意】",
      finishBtn: "完成收禮體驗，前往評分 ✨",
      actions: [
        {
          id: "store_redeem",
          label: "自選門市兌換領取",
          sub: "全台百貨/旗艦店皆可核銷",
          renderResult: (cake) => `
            <strong>🏪 門市兌換核銷條碼已產生</strong><br/>
            請於任意舊振南門市出示下方條碼，即可免費兌換領取「舊振南招牌${cake.name}」！
            <div class="barcode-sim">|||| || ||| |||| | JZN-8901-FREE</div>
          `
        },
        {
          id: "home_delivery",
          label: "預約宅配到府",
          sub: "好友已買單・免運直送到家",
          renderResult: (cake) => `
            <strong>📦 免運宅配預約確認</strong><br/>
            您的「舊振南招牌${cake.name}」已排入專車配送，預計 2～3 日內送達府上，完全免運費！
          `
        },
        {
          id: "share_card",
          label: "轉傳分享卡（彼此獲得優惠）",
          sub: "LINE 票券夾分享・雙向折價券",
          renderResult: () => `
            <strong>✨ 已從 LINE 票券夾發送雙向分享卡！</strong><br/>
            好友下單雙方同享優惠，一人領餅、雙人共享舊振南百年好味道！
          `
        }
      ]
    }
  }[ROLE];

  // =========================================================
  // 狀態管理 & 唯一彩蛋紀錄變數
  // =========================================================
  let selectedCake = ""; // 收禮者三選一唯一彩蛋紀錄；送禮者送出時固定為 "送禮者(隨心盲盒)"
  let currentSlide = 0;
  let isPlacedInCabinet = false;

  const scores = {
    fluency: 0,
    design: 0,
    overall: 0
  };

  // DOM 參照
  const toastEl = document.getElementById("toast");
  const stepDots = document.querySelectorAll(".step-dot");
  const step1El = document.getElementById("step1");
  const step2El = document.getElementById("step2"); // 僅 receiver.html 存在
  const stepCabinetEl = document.getElementById("stepCabinet");

  // =========================================================
  // 工具函式：Toast 與步驟指示切換
  // =========================================================
  let toastTimer = null;
  function showToast(msg, duration = 2200) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove("show");
    }, duration);
  }

  function setTrackerStep(activeIndex) {
    stepDots.forEach((dot, i) => {
      dot.classList.toggle("active", i === activeIndex);
      dot.classList.toggle("done", i < activeIndex);
    });
  }

  function showStage(stageEl, trackerIndex) {
    [step1El, step2El, stepCabinetEl].forEach((el) => {
      if (el) el.classList.toggle("active", el === stageEl);
    });
    setTrackerStep(trackerIndex);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function getCakeByName(name) {
    return CAKES.find((c) => c.name === name) || CAKES[0];
  }

  // 共用上滑手勢偵測（支援手機觸控與桌面滑鼠拖曳，deltaY < -40px 觸發）
  function attachSwipeUp(cardEl, fallbackBtn, isPlacedFn, onTrigger) {
    if (!cardEl) return;
    let startY = 0;
    let tracking = false;

    if (fallbackBtn) {
      fallbackBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (!isPlacedFn()) onTrigger();
      });
    }

    const onStart = (clientY) => {
      if (isPlacedFn()) return;
      startY = clientY;
      tracking = true;
    };

    const onMove = (clientY) => {
      if (!tracking || isPlacedFn()) return;
      const dy = clientY - startY;
      if (dy < 0) {
        cardEl.style.transform = `translateY(${Math.max(dy * 0.45, -54)}px) scale(1.02)`;
      }
    };

    const onEnd = (clientY) => {
      if (!tracking) return;
      tracking = false;
      const dy = clientY - startY;
      cardEl.style.transform = "";
      if (dy < -40 && !isPlacedFn()) {
        onTrigger();
      }
    };

    cardEl.addEventListener(
      "touchstart",
      (e) => {
        if (e.target.closest("button")) return;
        onStart(e.touches[0].clientY);
      },
      { passive: true }
    );

    cardEl.addEventListener(
      "touchmove",
      (e) => {
        if (!tracking) return;
        onMove(e.touches[0].clientY);
      },
      { passive: true }
    );

    cardEl.addEventListener("touchend", (e) => {
      if (!tracking) return;
      onEnd(e.changedTouches[0].clientY);
    });

    cardEl.addEventListener("mousedown", (e) => {
      if (e.target.closest("button")) return;
      onStart(e.clientY);
    });

    window.addEventListener("mousemove", (e) => {
      if (!tracking) return;
      onMove(e.clientY);
    });

    window.addEventListener("mouseup", (e) => {
      if (!tracking) return;
      onEnd(e.clientY);
    });
  }

  // =========================================================
  // Step 1：收禮者 24hr 贈送卡倒數 + LINE 會員快速綁定
  // =========================================================
  function initStep1() {
    const giftCardSubstep = document.getElementById("giftCardSubstep");
    const lineBindSubstep = document.getElementById("lineBindSubstep");
    const openGiftBtn = document.getElementById("openGiftCardBtn");
    const countdownEl = document.getElementById("giftCountdown");

    if (!IS_SENDER && countdownEl) {
      let remainSec = 23 * 3600 + 59 * 60 + 48;
      const formatTime = (s) => {
        const hh = String(Math.floor(s / 3600)).padStart(2, "0");
        const mm = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
        const ss = String(s % 60).padStart(2, "0");
        return `${hh}:${mm}:${ss}`;
      };
      countdownEl.textContent = formatTime(remainSec);
      setInterval(() => {
        if (remainSec > 0) remainSec -= 1;
        countdownEl.textContent = formatTime(remainSec);
      }, 1000);
    }

    if (openGiftBtn && giftCardSubstep && lineBindSubstep) {
      openGiftBtn.addEventListener("click", () => {
        giftCardSubstep.style.display = "none";
        lineBindSubstep.style.display = "block";
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    }

    const bindTriggers = document.querySelectorAll("[data-line-bind]");
    const memberOverlay = document.getElementById("memberWelcomeOverlay");
    const continueFromMemberBtn = document.getElementById("continueFromMemberBtn");
    let boundOnce = false;
    let autoAdvanceTimer = null;

    function finishBinding() {
      clearTimeout(autoAdvanceTimer);
      if (memberOverlay) memberOverlay.classList.remove("show");
      if (IS_SENDER) {
        initSenderBlindBoxStage();
        showStage(stepCabinetEl, 1);
      } else {
        showStage(step2El, 1);
      }
    }

    bindTriggers.forEach((btn) => {
      btn.addEventListener("click", () => {
        if (boundOnce) return;
        boundOnce = true;
        showToast("已成功綁定舊振南 LINE 會員！", 1800);
        if (memberOverlay) {
          memberOverlay.classList.add("show");
          autoAdvanceTimer = setTimeout(finishBinding, 1500);
        } else {
          setTimeout(finishBinding, 700);
        }
      });
    });

    if (continueFromMemberBtn) {
      continueFromMemberBtn.addEventListener("click", finishBinding);
    }
  }

  // =========================================================
  // 送禮者流程：經典隨心盲盒上滑入櫃（飛入中央大格）
  // =========================================================
  function initSenderBlindBoxStage() {
    isPlacedInCabinet = false;
    const blindCard = document.getElementById("blindBoxSwipeItem");
    const pushBtn = document.getElementById("pushBlindBoxBtn");
    const trayFanGroup = document.getElementById("trayFanGroup");
    const cabinetFanWrap = document.getElementById("cabinetFanWrap");
    const slotBtn = document.getElementById("cabinetSlot0");

    attachSwipeUp(
      blindCard,
      pushBtn,
      () => isPlacedInCabinet,
      () => {
        if (isPlacedInCabinet) return;
        isPlacedInCabinet = true;

        const srcRect = trayFanGroup.getBoundingClientRect();
        const dstRect = cabinetFanWrap.getBoundingClientRect();

        blindCard.classList.add("placed");

        // 複製整組扇形盲盒執行飛入多寶閣中央大格動畫
        const ghost = trayFanGroup.cloneNode(true);
        ghost.removeAttribute("id");
        ghost.classList.add("flying-fan-ghost");
        ghost.style.margin = "0";
        ghost.style.left = `${srcRect.left}px`;
        ghost.style.top = `${srcRect.top}px`;
        ghost.style.width = `${srcRect.width}px`;
        ghost.style.height = `${srcRect.height}px`;
        document.body.appendChild(ghost);

        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            ghost.style.left = `${dstRect.left}px`;
            ghost.style.top = `${dstRect.top}px`;
            ghost.style.width = `${dstRect.width}px`;
            ghost.style.height = `${dstRect.height}px`;
          });
        });

        setTimeout(() => {
          ghost.remove();
          slotBtn.classList.add("placed", "fly-animate");
          showToast("「經典漢餅隨心盲盒」已放入多寶閣！", 1600);
          onCabinetPlaced();
        }, 560);
      }
    );
  }

  // =========================================================
  // 收禮者 Step 2：三選一輪播（經典不敗文案）
  // =========================================================
  function initReceiverStep2() {
    if (IS_SENDER || !step2El) return;

    const trackEl = document.getElementById("carouselTrack");
    const dotsEl = document.getElementById("carouselDots");
    const prevBtn = document.getElementById("carouselPrev");
    const nextBtn = document.getElementById("carouselNext");
    const actionBtn = document.getElementById("step2ActionBtn");
    const viewportEl = document.getElementById("carouselViewport");

    trackEl.innerHTML = CAKES.map(
      (cake) => `
      <div class="cake-slide">
        <article class="cake-card" data-cake-name="${cake.name}">
          <div class="cake-img-box">
            <img src="${cake.img}" alt="${cake.name}" class="cake-img" />
          </div>
          <h3 class="cake-name">${cake.name}</h3>
          <p class="cake-slogan">${cake.slogan}</p>
          <p class="cake-desc">${cake.desc}</p>
        </article>
      </div>
    `
    ).join("");

    dotsEl.innerHTML = CAKES.map(
      (_, idx) =>
        `<button type="button" class="carousel-dot ${idx === 0 ? "active" : ""}" data-slide-dot="${idx}" aria-label="第 ${idx + 1} 款"></button>`
    ).join("");

    function updateCarouselUI() {
      trackEl.style.transform = `translateX(-${currentSlide * 100}%)`;
      const dots = dotsEl.querySelectorAll(".carousel-dot");
      dots.forEach((d, i) => d.classList.toggle("active", i === currentSlide));
    }

    function goSlide(idx) {
      const total = CAKES.length;
      currentSlide = (idx + total) % total;
      updateCarouselUI();
    }

    prevBtn.addEventListener("click", () => goSlide(currentSlide - 1));
    nextBtn.addEventListener("click", () => goSlide(currentSlide + 1));
    dotsEl.addEventListener("click", (e) => {
      const dot = e.target.closest("[data-slide-dot]");
      if (dot) goSlide(Number(dot.dataset.slideDot));
    });

    let startX = 0;
    let startY = 0;
    let isDraggingX = false;

    viewportEl.addEventListener(
      "touchstart",
      (e) => {
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
        isDraggingX = true;
      },
      { passive: true }
    );

    viewportEl.addEventListener("touchend", (e) => {
      if (!isDraggingX) return;
      isDraggingX = false;
      const dx = e.changedTouches[0].clientX - startX;
      const dy = e.changedTouches[0].clientY - startY;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
        if (dx < 0) goSlide(currentSlide + 1);
        else goSlide(currentSlide - 1);
      }
    });

    // 三選一：點擊「就決定是這個了！」存入唯一彩蛋 selectedCake，直接進入上滑入櫃畫面
    actionBtn.addEventListener("click", () => {
      const picked = CAKES[currentSlide];
      selectedCake = picked.name;
      showToast(`已選擇「${selectedCake}」！向上滑動收藏入櫃`, 1800);
      prepareReceiverCabinetStage();
      showStage(stepCabinetEl, 2);
    });

    updateCarouselUI();
  }

  // =========================================================
  // 收禮者 Step 3：單一糕餅上滑飛入多寶閣中央大格
  // =========================================================
  function prepareReceiverCabinetStage() {
    isPlacedInCabinet = false;
    const cake = getCakeByName(selectedCake);

    const trayRow = document.getElementById("trayCakesRow");
    const swipeTray = document.getElementById("swipeTray");
    const completeBar = document.getElementById("cabinetCompleteBar");
    const finishBtn = document.getElementById("finishExperienceBtn");
    const fulfillmentSummary = document.getElementById("fulfillmentSummary");
    const slotBtn = document.getElementById("cabinetSlot0");
    const slotImg = document.getElementById("cabinetSlotImg0");
    const slotBadge = document.getElementById("cabinetSlotBadge0");

    swipeTray.style.display = "flex";
    completeBar.classList.remove("show");
    finishBtn.style.display = "none";
    fulfillmentSummary.classList.remove("show");
    fulfillmentSummary.innerHTML = "";

    slotImg.src = cake.img;
    slotImg.alt = cake.name;
    slotBtn.classList.remove("placed", "fly-animate", "clickable-glow");
    slotBadge.textContent = "點擊查看";
    slotBadge.classList.remove("handled");

    trayRow.innerHTML = `
      <div class="tray-cake-item active-target" id="trayItem0">
        <img src="${cake.img}" alt="${cake.name}" class="tray-cake-img" id="trayImg0" />
        <span class="tray-cake-label">${cake.name}</span>
        <button type="button" class="push-cabinet-btn" id="pushSingleCakeBtn">推入櫥櫃 ⬆️</button>
        <span class="placed-status-tag">已入櫃 ✓</span>
      </div>
    `;

    const trayItem = document.getElementById("trayItem0");
    const trayImg = document.getElementById("trayImg0");
    const pushBtn = document.getElementById("pushSingleCakeBtn");

    attachSwipeUp(
      trayItem,
      pushBtn,
      () => isPlacedInCabinet,
      () => {
        if (isPlacedInCabinet) return;
        isPlacedInCabinet = true;

        const srcRect = trayImg.getBoundingClientRect();
        const dstRect = slotImg.getBoundingClientRect();

        trayItem.classList.add("placed");
        trayItem.classList.remove("active-target");

        const ghost = document.createElement("img");
        ghost.src = trayImg.src;
        ghost.className = "flying-cake-ghost";
        ghost.style.left = `${srcRect.left}px`;
        ghost.style.top = `${srcRect.top}px`;
        ghost.style.width = `${srcRect.width}px`;
        ghost.style.height = `${srcRect.height}px`;
        document.body.appendChild(ghost);

        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            ghost.style.left = `${dstRect.left}px`;
            ghost.style.top = `${dstRect.top}px`;
            ghost.style.width = `${dstRect.width}px`;
            ghost.style.height = `${dstRect.height}px`;
          });
        });

        setTimeout(() => {
          ghost.remove();
          slotBtn.classList.add("placed", "fly-animate");
          showToast(`「${cake.name}」已放入個人多寶閣！`, 1500);
          onCabinetPlaced();
        }, 560);
      }
    );
  }

  function onCabinetPlaced() {
    const swipeTray = document.getElementById("swipeTray");
    const completeBar = document.getElementById("cabinetCompleteBar");
    const completeHint = document.getElementById("cabinetCompleteHint");
    const slotBtn = document.getElementById("cabinetSlot0");

    completeHint.innerHTML = `<span class="animated-hand-down">👇</span><span>${ROLE_CONFIG.cabinetHint.replace("👇 ", "")}</span>`;
    if (IS_SENDER) setTrackerStep(2);

    setTimeout(() => {
      swipeTray.style.display = "none";
      completeBar.classList.add("show");
      slotBtn.classList.add("clickable-glow");
    }, 360);
  }

  // =========================================================
  // 櫥櫃內糕餅／盲盒點擊彈窗
  // =========================================================
  function initCabinetInteractions() {
    const modal = document.getElementById("cakeActionModal");
    const closeBtn = document.getElementById("closeCakeModal");
    const visualEl = document.getElementById("cakeModalVisual");
    const tagEl = document.getElementById("cakeModalTag");
    const titleEl = document.getElementById("cakeModalTitle");
    const optionsEl = document.getElementById("cakeModalOptions");
    const resultEl = document.getElementById("cakeOptionResult");
    const finishBtn = document.getElementById("finishExperienceBtn");
    const fulfillmentSummary = document.getElementById("fulfillmentSummary");
    const slotBtn = document.getElementById("cabinetSlot0");

    if (!slotBtn) return;

    slotBtn.addEventListener("click", () => {
      if (!isPlacedInCabinet) return;
      openCabinetModal();
    });

    function openCabinetModal() {
      const cake = getCakeByName(selectedCake);

      if (IS_SENDER) {
        visualEl.innerHTML = `
          <div class="blind-box-fan compact" aria-hidden="true">
            <img src="image/pineapple.jpg" alt="" class="fan-cake left" />
            <img src="image/green_bean.jpg" alt="" class="fan-cake center" />
            <img src="image/sun.jpg" alt="" class="fan-cake right" />
          </div>
        `;
        tagEl.textContent = ROLE_CONFIG.modalTag;
        titleEl.textContent = ROLE_CONFIG.modalTitle;
      } else {
        visualEl.innerHTML = `<img src="${cake.img}" alt="${cake.name}" class="cake-modal-thumb" />`;
        tagEl.textContent = ROLE_CONFIG.modalTag;
        titleEl.textContent = `${ROLE_CONFIG.modalTag} 舊振南招牌${cake.name}`;
      }

      resultEl.classList.remove("show");
      resultEl.innerHTML = "";

      optionsEl.innerHTML = ROLE_CONFIG.actions.map(
        (act) => `
          <button type="button" class="modal-option-btn" data-action-id="${act.id}">
            <div>
              <div>${act.label}</div>
              <div style="font-size: 11.5px; color: var(--jzn-muted); font-weight: 500; margin-top: 2px;">${act.sub}</div>
            </div>
            <span class="modal-option-arrow">➔</span>
          </button>
        `
      ).join("");

      modal.classList.add("open");
    }

    optionsEl.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-action-id]");
      if (!btn) return;
      const act = ROLE_CONFIG.actions.find((a) => a.id === btn.dataset.actionId);
      const cake = getCakeByName(selectedCake);

      optionsEl.querySelectorAll(".modal-option-btn").forEach((b) => b.classList.remove("selected"));
      btn.classList.add("selected");

      resultEl.innerHTML = act.renderResult(cake);
      resultEl.classList.add("show");

      const badge = document.getElementById("cabinetSlotBadge0");
      if (badge) {
        badge.textContent = "已設定 ✓";
        badge.classList.add("handled");
      }

      const itemName = IS_SENDER ? ROLE_CONFIG.itemLabel : cake.name;
      fulfillmentSummary.innerHTML = `✨ 已完成「<b>${itemName}</b>」的${act.label}設定`;
      fulfillmentSummary.classList.add("show");
      finishBtn.textContent = ROLE_CONFIG.finishBtn;
      finishBtn.style.display = "block";
    });

    resultEl.addEventListener("click", (e) => {
      const copyBtn = e.target.closest("[data-copy-link]");
      if (!copyBtn) return;
      const link = copyBtn.dataset.copyLink;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(link).catch(() => {});
      }
      copyBtn.textContent = "已複製 ✓";
      showToast("已複製 24 小時限時贈送卡連結！");
    });

    closeBtn.addEventListener("click", () => modal.classList.remove("open"));
    modal.addEventListener("click", (e) => {
      if (e.target === modal) modal.classList.remove("open");
    });

    finishBtn.addEventListener("click", () => {
      document.getElementById("ratingModal").classList.add("open");
    });
  }

  // =========================================================
  // 共用評分彈窗 ＆ Google Sheets Webhook 串接
  // =========================================================
  function initRatingModal() {
    const ratingModal = document.getElementById("ratingModal");
    const closeRatingBtn = document.getElementById("closeRatingModal");
    const ratingFormView = document.getElementById("ratingFormView");
    const ratingThanksView = document.getElementById("ratingThanksView");
    const submitBtn = document.getElementById("submitRatingBtn");
    const feedbackInput = document.getElementById("feedbackInput");

    document.querySelectorAll(".stars-row").forEach((row) => {
      const metric = row.dataset.metric;
      const buttons = row.querySelectorAll(".star-btn");
      const badge = document.getElementById(`scoreBadge_${metric}`);

      buttons.forEach((btn) => {
        btn.addEventListener("click", () => {
          const val = Number(btn.dataset.val);
          scores[metric] = val;
          buttons.forEach((b) => {
            b.classList.toggle("lit", Number(b.dataset.val) <= val);
          });
          if (badge) badge.textContent = `${val} / 5 星`;
        });
      });
    });

    closeRatingBtn.addEventListener("click", () => {
      ratingModal.classList.remove("open");
    });

    ratingModal.addEventListener("click", (e) => {
      if (e.target === ratingModal) ratingModal.classList.remove("open");
    });

    submitBtn.addEventListener("click", async () => {
      if (!scores.fluency || !scores.design || !scores.overall) {
        showToast("請先完成三項 1～5 顆星評分再送出喔！");
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = "資料傳送中...";

      const payload = {
        timestamp: new Date().toLocaleString("zh-TW", { hour12: false }),
        role: ROLE_CONFIG.roleLabel,
        selected_cakes: IS_SENDER ? "送禮者(隨心盲盒)" : selectedCake,
        score_fluency: scores.fluency,
        score_design: scores.design,
        score_overall: scores.overall,
        feedback: feedbackInput.value.trim()
      };

      try {
        if (GOOGLE_SCRIPT_URL && GOOGLE_SCRIPT_URL.startsWith("http")) {
          await fetch(GOOGLE_SCRIPT_URL, {
            method: "POST",
            mode: "no-cors",
            body: JSON.stringify(payload)
          });
        } else {
          console.info("[原型模擬送出] Google Apps Script Payload:", payload);
        }
      } catch (err) {
        console.warn("Google Apps Script 傳送異常：", err);
      }

      ratingFormView.style.display = "none";
      ratingThanksView.classList.add("show");
      submitBtn.disabled = false;
      submitBtn.textContent = "送出評分";
    });
  }

  // 啟動所有模組
  initStep1();
  initReceiverStep2();
  initCabinetInteractions();
  initRatingModal();
})();
