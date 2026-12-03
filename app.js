/* =========================================================
   舊振南行銷策略競賽・數位多寶閣互動原型體驗
   共用互動邏輯與 Google Sheets 串接 (app.js)
   ========================================================= */

const GOOGLE_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbx-VUp_9__PqmaGMdLSdiHksAZwjLuLwq_-wuxMpLhKGPbO0w5OQj1EiunpT3sX3vOA/exec";

(function () {
  const ROLE = document.body.dataset.role || "sender"; // "sender" | "receiver"
  const IS_SENDER = ROLE === "sender";

  const CAKES = [
    {
      id: "pineapple",
      name: "鳳梨酥",
      img: "image/pineapple.jpg",
      senderSlogan: "傳情首選・金黃酸甜送上好運",
      slogan: "經典不敗・酸甜金黃酥香"
    },
    {
      id: "green_bean",
      name: "綠豆椪",
      img: "image/green_bean.jpg",
      senderSlogan: "長輩最喜歡的綠豆椪・送禮零失誤",
      slogan: "經典不敗・綿密清甜手作"
    },
    {
      id: "sun",
      name: "太陽餅",
      img: "image/sun.jpg",
      senderSlogan: "暖心厚禮・層層酥皮傳遞祝福",
      slogan: "經典不敗・層層酥皮麥芽香"
    }
  ];

  const ROLE_CONFIG = {
    sender: {
      roleLabel: "送禮者",
      cabinetHint: "👆 點擊櫥櫃裡的經典隨心禮",
      modalTag: "【已選購・準備贈送】",
      modalTitle: "舊振南經典隨心禮（三選一）",
      finishBtn: "體驗結束，前往評分 ✨",
      actions: [
        "生成 24hr 贈送卡連結"
      ]
    },
    receiver: {
      roleLabel: "收禮者",
      cabinetHint: "👆 點擊櫥櫃裡的糕餅",
      modalTag: "【好友贈送・已收到的心意】",
      finishBtn: "體驗結束，前往評分 ✨",
      actions: [
        "1. 自選門市兌換領取",
        "2. 預約宅配到府",
        "3. 轉傳分享卡（彼此獲得優惠）"
      ]
    }
  }[ROLE];

  // =========================================================
  // 狀態管理 & 唯一彩蛋紀錄變數
  // =========================================================
  let selectedCake = ""; // 收禮者三選一唯一彩蛋紀錄；送禮者送出時固定為 "送禮者(經典隨心禮)"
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

  function getCakeByName(name) {
    return CAKES.find((c) => c.name === name) || CAKES[0];
  }

  // =========================================================
  // 連續上滑手勢（底座固定不動，僅糕餅圖片跟隨手指並從放手座標飛入）
  // =========================================================
  function attachSwipeUp(cardEl, imgEl, isPlacedFn, onTrigger) {
    if (!cardEl || !imgEl) return;
    let startY = 0;
    let lastDy = 0;
    let tracking = false;

    const onStart = (clientY) => {
      if (isPlacedFn()) return;
      startY = clientY;
      lastDy = 0;
      tracking = true;
      imgEl.style.transition = "none";
    };

    const onMove = (clientY) => {
      if (!tracking || isPlacedFn()) return;
      lastDy = clientY - startY;
      if (lastDy < 0) {
        const clampedY = Math.max(lastDy, -260);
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
        // 取得當下手指停留的即時座標再無縫起飛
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

    // 同步平滑收合下方托盤（不留虛化空框）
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
  // Step 2：三款糕餅輪播（送禮者預覽＆看官網實品 ／ 收禮者三選一）
  // =========================================================
  function initStep2Carousel() {
    if (!step2El) return;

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
          <p class="cake-slogan">${IS_SENDER ? cake.senderSlogan : cake.slogan}</p>
          <div>
            <a
              href="https://shop.jzn.com.tw/products?query=${encodeURIComponent(cake.name)}"
              target="_blank"
              rel="noopener noreferrer"
              class="official-shop-link"
            >
              🔍 點我進官網看「${cake.name}」實品 ↗
            </a>
          </div>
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

    actionBtn.addEventListener("click", () => {
      if (IS_SENDER) {
        initSenderComboStage();
        showStage(stepCabinetEl, 2);
        return;
      }
      const picked = CAKES[currentSlide];
      selectedCake = picked.name;
      prepareReceiverCabinetStage();
      showStage(stepCabinetEl, 2);
    });

    updateCarouselUI();
  }

  // =========================================================
  // 送禮者 Step 3：經典隨心禮（三選一）連續上滑入櫃
  // =========================================================
  function initSenderComboStage() {
    isPlacedInCabinet = false;
    const comboCard = document.getElementById("comboGiftSwipeItem");
    const trayComboImg = document.getElementById("trayComboImg");
    const slotImg = document.getElementById("cabinetSlotImg0");
    const slotBtn = document.getElementById("cabinetSlot0");
    const swipeTray = document.getElementById("swipeTray");

    swipeTray.style.display = "flex";
    swipeTray.classList.remove("collapsing");
    trayComboImg.style.opacity = "1";
    trayComboImg.style.transform = "";

    attachSwipeUp(
      comboCard,
      trayComboImg,
      () => isPlacedInCabinet,
      (releaseRect) => {
        if (isPlacedInCabinet) return;
        isPlacedInCabinet = true;
        flyImageToCabinet(
          trayComboImg,
          releaseRect,
          slotImg,
          slotBtn,
          "「經典隨心禮（三選一）」已放入多寶閣！"
        );
      }
    );
  }

  // =========================================================
  // 收禮者 Step 3：單一糕餅連續上滑入櫃
  // =========================================================
  function prepareReceiverCabinetStage() {
    isPlacedInCabinet = false;
    const cake = getCakeByName(selectedCake);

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

    slotImg.src = cake.img;
    slotImg.alt = cake.name;
    slotBtn.classList.remove("placed", "gold-flash", "clickable-glow");
    slotBadge.textContent = "點擊查看";
    slotBadge.classList.remove("handled");

    trayRow.innerHTML = `
      <div class="tray-cake-item active-target" id="trayItem0">
        <img src="${cake.img}" alt="${cake.name}" class="tray-cake-img swipe-follow-img" id="trayImg0" draggable="false" />
        <span class="tray-cake-label">${cake.name}</span>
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
          `「${cake.name}」已放入個人多寶閣！`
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
  // 櫥櫃內糕餅／經典隨心禮點擊彈窗（純黑字條列 ＋ 前往評分）
  // =========================================================
  function initCabinetInteractions() {
    const modal = document.getElementById("cakeActionModal");
    const closeBtn = document.getElementById("closeCakeModal");
    const visualEl = document.getElementById("cakeModalVisual");
    const tagEl = document.getElementById("cakeModalTag");
    const titleEl = document.getElementById("cakeModalTitle");
    const optionsEl = document.getElementById("cakeModalOptions");
    const modalGoRatingBtn = document.getElementById("modalGoRatingBtn");
    const finishBtn = document.getElementById("finishExperienceBtn");
    const slotBtn = document.getElementById("cabinetSlot0");

    if (!slotBtn) return;

    slotBtn.addEventListener("click", () => {
      if (!isPlacedInCabinet) return;
      openCabinetModal();
    });

    function openCabinetModal() {
      const cake = getCakeByName(selectedCake);

      if (IS_SENDER) {
        visualEl.innerHTML = `<img src="image/three_in_one.jpg" alt="經典隨心禮（三選一）" class="cake-modal-thumb combo" />`;
        tagEl.textContent = ROLE_CONFIG.modalTag;
        titleEl.textContent = ROLE_CONFIG.modalTitle;
      } else {
        visualEl.innerHTML = `<img src="${cake.img}" alt="${cake.name}" class="cake-modal-thumb" />`;
        tagEl.textContent = ROLE_CONFIG.modalTag;
        titleEl.textContent = `舊振南招牌${cake.name}`;
      }

      optionsEl.innerHTML = ROLE_CONFIG.actions
        .map((label) => `<div class="modal-info-item">• ${label}</div>`)
        .join("");

      const badge = document.getElementById("cabinetSlotBadge0");
      if (badge) {
        badge.textContent = "已查看 ✓";
        badge.classList.add("handled");
      }

      modal.classList.add("open");
      finishBtn.textContent = ROLE_CONFIG.finishBtn;
      finishBtn.style.display = "block";
    }

    function openRatingFromModal() {
      modal.classList.remove("open");
      document.getElementById("ratingModal").classList.add("open");
    }

    if (modalGoRatingBtn) {
      modalGoRatingBtn.addEventListener("click", openRatingFromModal);
    }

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
        selected_cakes: IS_SENDER ? "送禮者(經典隨心禮)" : selectedCake,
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
