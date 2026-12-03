/* =========================================================
   舊振南行銷策略競賽・數位多寶閣互動原型體驗
   共用互動邏輯與 Google Sheets 串接 (app.js)
   ========================================================= */

const GOOGLE_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbx-VUp_9__PqmaGMdLSdiHksAZwjLuLwq_-wuxMpLhKGPbO0w5OQj1EiunpT3sX3vOA/exec";

(function () {
  const ROLE = document.body.dataset.role || "sender"; // "sender" | "receiver"
  const IS_SENDER = ROLE === "sender";

  const ALL_ITEMS = [
    {
      id: "pineapple",
      name: "鳳梨酥",
      img: "image/pineapple.jpg",
      senderSlogan: "傳情首選・金黃酸甜送上好運",
      slogan: "經典不敗・酸甜金黃酥香",
      hasShopLink: true,
      isCombo: false
    },
    {
      id: "green_bean",
      name: "綠豆椪",
      img: "image/green_bean.jpg",
      senderSlogan: "長輩最喜歡的綠豆椪・送禮零失誤",
      slogan: "經典不敗・綿密清甜手作",
      hasShopLink: true,
      isCombo: false
    },
    {
      id: "sun",
      name: "太陽餅",
      img: "image/sun.jpg",
      senderSlogan: "暖心厚禮・層層酥皮傳遞祝福",
      slogan: "經典不敗・層層酥皮麥芽香",
      hasShopLink: true,
      isCombo: false
    },
    {
      id: "combo",
      name: "經典隨心禮（三選一）",
      img: "image/three_in_one.jpg",
      senderSlogan: "讓對方選自己愛吃・告別送禮焦慮",
      slogan: "讓對方選自己愛吃・告別送禮焦慮",
      hasShopLink: false,
      isCombo: true
    }
  ];

  const CAROUSEL_ITEMS = IS_SENDER ? ALL_ITEMS : ALL_ITEMS.slice(0, 3);

  const ROLE_CONFIG = {
    sender: {
      roleLabel: "送禮者",
      cabinetHint: "👆 點擊櫥櫃裡的禮盒",
      modalTag: "【已選購・準備贈送】",
      finishBtn: "體驗結束，前往評分 ✨"
    },
    receiver: {
      roleLabel: "收禮者",
      cabinetHint: "👆 點擊櫥櫃裡的糕餅",
      modalTag: "【好友贈送・已收到的心意】",
      finishBtn: "體驗結束，前往評分 ✨"
    }
  }[ROLE];

  // =========================================================
  // 狀態管理 & 彩蛋紀錄變數
  // =========================================================
  let selectedCake = "";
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
  const step2El = document.getElementById("step2");
  const stepCabinetEl = document.getElementById("stepCabinet");

  // =========================================================
  // 工具函式：Toast 與步驟指示切換
  // =========================================================
  let toastTimer = null;
  function showToast(msg, duration = 2000) {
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

  function getItemByName(name) {
    return ALL_ITEMS.find((c) => c.name === name) || ALL_ITEMS[0];
  }

  // =========================================================
  // 連續上滑手勢（底座固定不動，僅糕餅圖片跟隨手指並從放手座標飛入）
  // =========================================================
  function attachSwipeUp(cardEl, imgEl, isPlacedFn, onTrigger) {
    if (!cardEl || !imgEl) return;
    let startY = 0;
    let tracking = false;

    const onStart = (clientY) => {
      if (isPlacedFn()) return;
      startY = clientY;
      tracking = true;
      imgEl.style.transition = "none";
    };

    const onMove = (clientY) => {
      if (!tracking || isPlacedFn()) return;
      const dy = clientY - startY;
      if (dy < 0) {
        const clampedY = Math.max(dy, -260);
        imgEl.style.transform = `translateY(${clampedY}px) scale(1.06)`;
      } else {
        imgEl.style.transform = "";
      }
    };

    const onEnd = (clientY) => {
      if (!tracking) return;
      tracking = false;
      const dy = clientY - startY;
      if (dy < -35 && !isPlacedFn()) {
        const releaseRect = imgEl.getBoundingClientRect();
        imgEl.style.opacity = "0";
        onTrigger(releaseRect);
      } else {
        imgEl.style.transition = "transform 0.22s ease";
        imgEl.style.transform = "";
      }
    };

    cardEl.addEventListener(
      "touchstart",
      (e) => {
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
      e.preventDefault();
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

  // 共用連續拋物線飛入多寶閣動畫
  function flyImageToCabinet(srcImg, releaseRect, slotImg, slotBtn, toastMsg) {
    const swipeTray = document.getElementById("swipeTray");
    const dstRect = slotImg.getBoundingClientRect();

    const ghost = document.createElement("img");
    ghost.src = srcImg.src;
    ghost.className = "flying-cake-ghost";
    ghost.style.left = `${releaseRect.left}px`;
    ghost.style.top = `${releaseRect.top}px`;
    ghost.style.width = `${releaseRect.width}px`;
    ghost.style.height = `${releaseRect.height}px`;
    ghost.style.transition =
      "left 0.48s cubic-bezier(0.22, 1, 0.36, 1), top 0.48s cubic-bezier(0.12, 0.92, 0.28, 1.04), width 0.48s ease, height 0.48s ease";
    document.body.appendChild(ghost);

    swipeTray.classList.add("collapsing");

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
      swipeTray.style.display = "none";
      slotBtn.classList.add("placed", "gold-flash");
      showToast(toastMsg, 1600);
      onCabinetPlaced();
    }, 480);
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
      showStage(step2El, 1);
    }

    bindTriggers.forEach((btn) => {
      btn.addEventListener("click", () => {
        if (boundOnce) return;
        boundOnce = true;
        showToast("已成功綁定舊振南 LINE 會員！", 1600);
        if (memberOverlay) {
          memberOverlay.classList.add("show");
          autoAdvanceTimer = setTimeout(finishBinding, 1400);
        } else {
          setTimeout(finishBinding, 650);
        }
      });
    });

    if (continueFromMemberBtn) {
      continueFromMemberBtn.addEventListener("click", finishBinding);
    }
  }

  // =========================================================
  // Step 2：選品輪播（送禮者 4 選 1 ／ 收禮者 3 選 1）
  // =========================================================
  function initStep2Carousel() {
    if (!step2El) return;

    const trackEl = document.getElementById("carouselTrack");
    const dotsEl = document.getElementById("carouselDots");
    const prevBtn = document.getElementById("carouselPrev");
    const nextBtn = document.getElementById("carouselNext");
    const actionBtn = document.getElementById("step2ActionBtn");
    const viewportEl = document.getElementById("carouselViewport");

    trackEl.innerHTML = CAROUSEL_ITEMS.map(
      (item) => `
      <div class="cake-slide">
        <article class="cake-card" data-cake-name="${item.name}">
          <div class="cake-img-box">
            <img src="${item.img}" alt="${item.name}" class="cake-img" />
          </div>
          <h3 class="cake-name">${item.name}</h3>
          <p class="cake-slogan">${IS_SENDER ? item.senderSlogan : item.slogan}</p>
          ${
            item.hasShopLink
              ? `<div>
                  <a
                    href="https://shop.jzn.com.tw/products?query=${encodeURIComponent(item.name)}"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="official-shop-link"
                  >
                    🔍 點我進官網看「${item.name}」實品 ↗
                  </a>
                </div>`
              : ""
          }
        </article>
      </div>
    `
    ).join("");

    dotsEl.innerHTML = CAROUSEL_ITEMS.map(
      (_, idx) =>
        `<button type="button" class="carousel-dot ${idx === 0 ? "active" : ""}" data-slide-dot="${idx}" aria-label="第 ${idx + 1} 款"></button>`
    ).join("");

    function updateCarouselUI() {
      trackEl.style.transform = `translateX(-${currentSlide * 100}%)`;
      const dots = dotsEl.querySelectorAll(".carousel-dot");
      dots.forEach((d, i) => d.classList.toggle("active", i === currentSlide));
    }

    function goSlide(idx) {
      const total = CAROUSEL_ITEMS.length;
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

    actionBtn.addEventListener("click", () => {
      const picked = CAROUSEL_ITEMS[currentSlide];
      selectedCake = picked.name;
      prepareCabinetStage();
      showStage(stepCabinetEl, 2);
    });

    updateCarouselUI();
  }

  // =========================================================
  // Step 3：共用單一品項連續上滑入櫃（送禮者與收禮者皆適用）
  // =========================================================
  function prepareCabinetStage() {
    isPlacedInCabinet = false;
    const item = getItemByName(selectedCake);

    const trayRow = document.getElementById("trayCakesRow");
    const swipeTray = document.getElementById("swipeTray");
    const completeBar = document.getElementById("cabinetCompleteBar");
    const finishBtn = document.getElementById("finishExperienceBtn");
    const slotBtn = document.getElementById("cabinetSlot0");
    const slotImg = document.getElementById("cabinetSlotImg0");
    const slotBadge = document.getElementById("cabinetSlotBadge0");

    swipeTray.style.display = "flex";
    swipeTray.classList.remove("collapsing");
    completeBar.classList.remove("show");
    finishBtn.style.display = "none";

    slotImg.src = item.img;
    slotImg.alt = item.name;
    slotBtn.classList.remove("placed", "gold-flash", "clickable-glow", "is-combo");
    if (item.isCombo) slotBtn.classList.add("is-combo");
    slotBadge.textContent = "點擊查看";
    slotBadge.classList.remove("handled");

    const imgClass = item.isCombo ? "combo-gift-img swipe-follow-img" : "tray-cake-img swipe-follow-img";

    trayRow.innerHTML = `
      <div class="tray-cake-item active-target" id="trayItem0">
        <img src="${item.img}" alt="${item.name}" class="${imgClass}" id="trayImg0" draggable="false" />
        <span class="tray-cake-label">${item.name}</span>
        <span class="swipe-up-cue">⬆️ 按住糕餅向上滑入櫥櫃</span>
      </div>
    `;

    const trayItem = document.getElementById("trayItem0");
    const trayImg = document.getElementById("trayImg0");

    attachSwipeUp(
      trayItem,
      trayImg,
      () => isPlacedInCabinet,
      (releaseRect) => {
        if (isPlacedInCabinet) return;
        isPlacedInCabinet = true;
        flyImageToCabinet(
          trayImg,
          releaseRect,
          slotImg,
          slotBtn,
          `「${item.name}」已放入多寶閣！`
        );
      }
    );
  }

  function onCabinetPlaced() {
    const completeBar = document.getElementById("cabinetCompleteBar");
    const completeHint = document.getElementById("cabinetCompleteHint");
    const slotBtn = document.getElementById("cabinetSlot0");

    completeHint.textContent = ROLE_CONFIG.cabinetHint;
    setTrackerStep(2);
    completeBar.classList.add("show");
    slotBtn.classList.add("clickable-glow");
  }

  // =========================================================
  // 櫥櫃內糕餅點擊彈窗：雙軌履約分流 ＋ 數位心意小卡編輯
  // =========================================================
  function getModalActions(item) {
    if (IS_SENDER) {
      if (item.isCombo) {
        return [{ id: "gift_card", label: "生成 24hr 贈送卡連結" }];
      }
      return [
        {
          id: "store_pickup",
          label: "自選門市取貨（實體禮盒傳達心意）",
          toast: "已完成門市取貨預約！",
          resultHtml: `<strong>✅ 門市取貨預約確認</strong><br/>憑 LINE 會員條碼即可至舊振南門市核銷領取「${item.name}」實體禮盒。`
        },
        {
          id: "cold_delivery",
          label: "低溫宅配到府（實體禮盒傳達心意）",
          toast: "已完成低溫宅配登記！",
          resultHtml: `<strong>🚚 宅配登記確認</strong><br/>已登記「${item.name}」低溫宅配到府，將盡快寄出傳達心意。`
        },
        { id: "gift_card", label: "生成 24hr 贈送卡連結" }
      ];
    }

    return [
      {
        id: "store_redeem",
        label: "自選門市兌換領取",
        toast: "已產生門市兌換電子條碼！",
        resultHtml: `<strong>🏪 門市兌換核銷條碼</strong><br/>於舊振南門市出示即可免費領取「舊振南招牌${item.name}」。<div class="barcode-sim">|||| || ||| |||| | JZN-8901-FREE</div>`
      },
      {
        id: "home_delivery",
        label: "預約宅配到府",
        toast: "已完成免運宅配預約！",
        resultHtml: `<strong>📦 免運宅配預約確認</strong><br/>您的「舊振南招牌${item.name}」將由專車免運配送到府。`
      },
      {
        id: "share_card",
        label: "轉傳優惠卡給好友（雙方享折扣）",
        toast: "✨ 已發送優惠卡給好友，雙方同享折扣！",
        resultHtml: `<strong>✨ 已從 LINE 票券夾轉傳優惠卡給好友！</strong><br/>好友下單雙方同享折扣，共享舊振南百年好味道。`
      }
    ];
  }

  function initCabinetInteractions() {
    const modal = document.getElementById("cakeActionModal");
    const closeBtn = document.getElementById("closeCakeModal");
    const visualEl = document.getElementById("cakeModalVisual");
    const tagEl = document.getElementById("cakeModalTag");
    const titleEl = document.getElementById("cakeModalTitle");
    const optionsEl = document.getElementById("cakeModalOptions");
    const resultEl = document.getElementById("cakeOptionResult");
    const modalGoRatingBtn = document.getElementById("modalGoRatingBtn");
    const finishBtn = document.getElementById("finishExperienceBtn");
    const slotBtn = document.getElementById("cabinetSlot0");

    // 送禮者專用：數位心意小卡元素
    const greetingCardView = document.getElementById("greetingCardView");
    const greetingGiftBadge = document.getElementById("greetingGiftBadge");
    const greetingMessageInput = document.getElementById("greetingMessageInput");
    const sendGreetingCardBtn = document.getElementById("sendGreetingCardBtn");
    const greetingSentBox = document.getElementById("greetingSentBox");

    if (!slotBtn) return;

    slotBtn.addEventListener("click", () => {
      if (!isPlacedInCabinet) return;
      openCabinetModal();
    });

    function openCabinetModal() {
      const item = getItemByName(selectedCake);
      const actions = getModalActions(item);

      visualEl.innerHTML = `<img src="${item.img}" alt="${item.name}" class="${
        item.isCombo ? "cake-modal-thumb combo" : "cake-modal-thumb"
      }" />`;
      tagEl.textContent = ROLE_CONFIG.modalTag;
      titleEl.textContent = item.isCombo ? `舊振南${item.name}` : `舊振南招牌${item.name}`;

      optionsEl.style.display = "flex";
      optionsEl.innerHTML = actions
        .map(
          (act) => `
          <button type="button" class="modal-black-option" data-action-id="${act.id}">
            <span>• ${act.label}</span>
            <span class="modal-black-cue">›</span>
          </button>
        `
        )
        .join("");

      resultEl.classList.remove("show");
      resultEl.innerHTML = "";
      modalGoRatingBtn.style.display = "none";

      if (greetingCardView) {
        greetingCardView.classList.remove("show");
        greetingSentBox.classList.remove("show");
        greetingSentBox.innerHTML = "";
        sendGreetingCardBtn.disabled = false;
        sendGreetingCardBtn.textContent = "模擬轉傳贈送卡給好友";
      }

      modal.classList.add("open");
    }

    optionsEl.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-action-id]");
      if (!btn) return;
      const item = getItemByName(selectedCake);
      const act = getModalActions(item).find((a) => a.id === btn.dataset.actionId);
      if (!act) return;

      if (act.id === "gift_card" && greetingCardView) {
        optionsEl.style.display = "none";
        resultEl.classList.remove("show");
        greetingGiftBadge.textContent = `🎁 所選禮盒：${item.name}`;
        if (!greetingMessageInput.value.trim()) {
          greetingMessageInput.value = "一點心意，祝你順心平安！";
        }
        greetingCardView.classList.add("show");
        return;
      }

      optionsEl.querySelectorAll(".modal-black-option").forEach((b) => b.classList.remove("selected"));
      btn.classList.add("selected");

      resultEl.innerHTML = act.resultHtml;
      resultEl.classList.add("show");
      if (act.toast) showToast(act.toast, 2000);

      const badge = document.getElementById("cabinetSlotBadge0");
      if (badge) {
        badge.textContent = "已設定 ✓";
        badge.classList.add("handled");
      }

      modalGoRatingBtn.textContent = ROLE_CONFIG.finishBtn;
      modalGoRatingBtn.style.display = "block";
      finishBtn.textContent = ROLE_CONFIG.finishBtn;
      finishBtn.style.display = "block";
    });

    if (sendGreetingCardBtn) {
      sendGreetingCardBtn.addEventListener("click", () => {
        const msg = greetingMessageInput.value.trim() || "一點心意，祝你順心平安！";
        greetingSentBox.innerHTML = `
          <strong>✅ 已生成 24hr 限時連結並模擬轉傳給好友！</strong><br/>
          <span style="color: var(--jzn-walnut);">「${msg}」</span><br/>
          <span style="font-size: 12px; color: var(--jzn-muted);">https://jzn.gift/24h/X8K9-2026</span>
        `;
        greetingSentBox.classList.add("show");
        sendGreetingCardBtn.disabled = true;
        sendGreetingCardBtn.textContent = "已轉傳給好友 ✓";
        showToast("✅ 已生成 24hr 限時連結並模擬轉傳給好友！", 2000);

        const badge = document.getElementById("cabinetSlotBadge0");
        if (badge) {
          badge.textContent = "已轉傳 ✓";
          badge.classList.add("handled");
        }

        modalGoRatingBtn.textContent = ROLE_CONFIG.finishBtn;
        modalGoRatingBtn.style.display = "block";
        finishBtn.textContent = ROLE_CONFIG.finishBtn;
        finishBtn.style.display = "block";
      });
    }

    modalGoRatingBtn.addEventListener("click", () => {
      modal.classList.remove("open");
      document.getElementById("ratingModal").classList.add("open");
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
  // 共用評分彈窗 ＆ Google Sheets Webhook 串接（維持 GET 傳送不變）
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
        selected_cakes: selectedCake,
        score_fluency: scores.fluency,
        score_design: scores.design,
        score_overall: scores.overall,
        feedback: feedbackInput.value.trim()
      };

      try {
        if (GOOGLE_SCRIPT_URL && GOOGLE_SCRIPT_URL.startsWith("http")) {
          await fetch(`${GOOGLE_SCRIPT_URL}?${new URLSearchParams(payload).toString()}`, { mode: "no-cors" });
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
  initStep2Carousel();
  initCabinetInteractions();
  initRatingModal();
})();
