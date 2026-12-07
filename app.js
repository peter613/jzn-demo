/* =========================================================
   舊振南行銷策略競賽・數位多寶閣互動原型體驗 (Version 2)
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
      realImg: "image/jzn_pineapple.jpg",
      senderSlogan: "傳情首選・金黃酸甜送上好運",
      slogan: "年輕同儕最愛・酸甜金黃不膩口",
      hasShopLink: true,
      isCombo: false
    },
    {
      id: "green_bean",
      name: "綠豆椪",
      img: "image/green_bean.jpg",
      realImg: "image/jzn_green_bean.jpg",
      senderSlogan: "長輩最喜歡的綠豆椪・送禮零失誤",
      slogan: "長輩點名率最高・綿密清甜經典款",
      hasShopLink: true,
      isCombo: false
    },
    {
      id: "sun",
      name: "太陽餅",
      img: "image/sun.jpg",
      realImg: "image/jzn_sun.jpg",
      senderSlogan: "暖心厚禮・層層酥皮傳遞祝福",
      slogan: "拜訪致謝首選・層層酥皮麥芽香",
      hasShopLink: true,
      isCombo: false
    },
    {
      id: "combo",
      name: "經典隨心禮（三選一）",
      img: "image/three_in_one.jpg",
      realImg: null,
      senderSlogan: "不確定對方口味？讓收禮者自己挑",
      slogan: "專屬自選禮遇・三款人氣漢餅任挑一",
      hasShopLink: false,
      isCombo: true
    }
  ];

  const CAROUSEL_ITEMS = IS_SENDER ? ALL_ITEMS : ALL_ITEMS.slice(0, 3);

  const ROLE_CONFIG = {
    sender: {
      roleLabel: "送禮者",
      pushBtnText: "收入多寶閣 ⬆️",
      cabinetHint: "👆 點擊櫥櫃裡的禮盒",
      modalTag: "【已選購・準備贈送】",
      finishBtn: "體驗結束，前往評分 ✨"
    },
    receiver: {
      roleLabel: "收禮者",
      pushBtnText: "收入多寶閣 ⬆️",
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
  let currentStageIndex = 0;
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
  // 工具函式：Toast、步驟切換與中式花瓣儀式感特效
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
    currentStageIndex = trackerIndex;
    if (trackerIndex === 0) {
      ["joinStep1", "joinStep2", "joinStep3"].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.style.display = "none";
      });
      const notifyEl = document.getElementById("lineNotifySubstep");
      if (notifyEl) notifyEl.style.display = "block";
    }
    [step1El, step2El, stepCabinetEl].forEach((el) => {
      if (el) el.classList.toggle("active", el === stageEl);
    });
    setTrackerStep(trackerIndex);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function initBackNavigation() {
    const stages = [step1El, step2El, stepCabinetEl];

    document.querySelectorAll("[data-go-back]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (currentStageIndex > 0) {
          const prevIndex = currentStageIndex - 1;
          if (stages[prevIndex]) showStage(stages[prevIndex], prevIndex);
        }
      });
    });

    stepDots.forEach((dot, idx) => {
      dot.addEventListener("click", () => {
        if (idx < currentStageIndex && stages[idx]) {
          showStage(stages[idx], idx);
        }
      });
    });
  }

  function getItemByName(name) {
    return ALL_ITEMS.find((c) => c.name === name) || ALL_ITEMS[0];
  }

  // 溫潤中式花瓣散落特效（拆禮物 / 開啟祝福儀式感，柔和不刺眼）
  function spawnCeremonyPetals(originX, originY, count = 12) {
    const colors = ["#C89B3C", "#E7BF68", "#A61C1C", "#D98A4E"];
    for (let i = 0; i < count; i++) {
      const petal = document.createElement("span");
      petal.className = "unbox-petal";
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const dist = 48 + Math.random() * 68;
      petal.style.left = `${originX}px`;
      petal.style.top = `${originY}px`;
      petal.style.backgroundColor = colors[i % colors.length];
      petal.style.setProperty("--dx", `${Math.cos(angle) * dist}px`);
      petal.style.setProperty("--dy", `${Math.sin(angle) * dist - 24}px`);
      document.body.appendChild(petal);
      setTimeout(() => petal.remove(), 900);
    }
  }

  // 點擊按鈕觸發「向上飛入多寶閣」JS 動畫
  function flyImageToCabinet(srcImg, srcRect, slotImg, slotBtn, toastMsg) {
    const swipeTray = document.getElementById("swipeTray");
    const dstRect = slotImg.getBoundingClientRect();

    srcImg.style.opacity = "0";

    const ghost = document.createElement("img");
    ghost.src = srcImg.src;
    ghost.className = "flying-cake-ghost";
    ghost.style.left = `${srcRect.left}px`;
    ghost.style.top = `${srcRect.top}px`;
    ghost.style.width = `${srcRect.width}px`;
    ghost.style.height = `${srcRect.height}px`;
    ghost.style.transition =
      "left 0.52s cubic-bezier(0.22, 1, 0.36, 1), top 0.52s cubic-bezier(0.12, 0.92, 0.28, 1.04), width 0.52s ease, height 0.52s ease";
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
      if (!IS_SENDER) {
        const landed = slotBtn.getBoundingClientRect();
        spawnCeremonyPetals(landed.left + landed.width / 2, landed.top + landed.height / 2, 10);
      }
      showToast(toastMsg, 4000);
      onCabinetPlaced();
    }, 520);
  }

  // =========================================================
  // Step 1：拆禮儀式 ➔ LINE 綁定 ➔ 自動推播通知 ＋ 圖文選單會員中心
  // =========================================================
  function initStep1() {
    const giftCardSubstep = document.getElementById("giftCardSubstep");
    const giftCardBox = document.getElementById("giftCardBox");
    const lineBindSubstep = document.getElementById("lineBindSubstep");
    const lineNotifySubstep = document.getElementById("lineNotifySubstep");
    const openGiftBtn = document.getElementById("openGiftCardBtn");
    const countdownEl = document.getElementById("giftCountdown");
    const memberCountdownEl = document.getElementById("memberTicketCountdown");
    const memberCenterModal = document.getElementById("memberCenterModal");
    const closeMemberCenterBtn = document.getElementById("closeMemberCenterModal");

    if (!IS_SENDER && countdownEl) {
      let remainSec = 23 * 3600 + 59 * 60 + 48;
      const formatTime = (s) => {
        const hh = String(Math.floor(s / 3600)).padStart(2, "0");
        const mm = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
        const ss = String(s % 60).padStart(2, "0");
        return `${hh}:${mm}:${ss}`;
      };
      const syncCountdown = () => {
        const text = formatTime(remainSec);
        countdownEl.textContent = text;
        if (memberCountdownEl) memberCountdownEl.textContent = text;
      };
      syncCountdown();
      setInterval(() => {
        if (remainSec > 0) remainSec -= 1;
        syncCountdown();
      }, 1000);
    }

    // 收禮端：點擊「開啟禮盒」觸發中式拆禮儀式特效，再平滑進入 LINE 綁定
    if (openGiftBtn && giftCardSubstep && lineBindSubstep) {
      let opening = false;
      openGiftBtn.addEventListener("click", () => {
        if (opening) return;
        opening = true;
        const rect = openGiftBtn.getBoundingClientRect();
        spawnCeremonyPetals(rect.left + rect.width / 2, rect.top + rect.height / 2, 14);
        if (giftCardBox) giftCardBox.classList.add("unboxing");

        setTimeout(() => {
          giftCardSubstep.style.display = "none";
          lineBindSubstep.style.display = "block";
          window.scrollTo({ top: 0, behavior: "smooth" });
        }, 780);
      });
    }

    // 加入 LINE 後先顯示會員綁定通知 (line_notify)，未綁定前鎖定下方圖文選單，完成 join1->2->3 後才解鎖通知連結與「線上櫥櫃」
    const joinStep1 = document.getElementById("joinStep1");
    const joinStep2 = document.getElementById("joinStep2");
    const joinStep3 = document.getElementById("joinStep3");
    const lineNotifyText = document.getElementById("lineNotifyText");
    const lineNotifyActionBtn = document.getElementById("lineNotifyActionBtn");
    const bindTriggers = document.querySelectorAll("[data-line-bind]");
    let startedNotify = false;
    let isMemberBound = false;

    bindTriggers.forEach((btn) => {
      btn.addEventListener("click", () => {
        if (startedNotify) return;
        startedNotify = true;
        if (lineBindSubstep) lineBindSubstep.style.display = "none";
        if (lineNotifySubstep) lineNotifySubstep.style.display = "block";
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    });

    document.querySelectorAll("[data-start-join]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (isMemberBound) {
          showStage(step2El, 1);
          return;
        }
        if (lineNotifySubstep) lineNotifySubstep.style.display = "none";
        if (joinStep1) joinStep1.style.display = "block";
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    });

    document.querySelectorAll("[data-join-next]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const step = btn.dataset.joinNext;
        if (step === "1") {
          if (joinStep1) joinStep1.style.display = "none";
          if (joinStep2) joinStep2.style.display = "block";
        } else if (step === "2") {
          if (joinStep2) joinStep2.style.display = "none";
          if (joinStep3) joinStep3.style.display = "block";
        } else if (step === "3") {
          if (joinStep3) joinStep3.style.display = "none";
          isMemberBound = true;
          showToast("已成功綁定舊振南 LINE 會員！", 2400);

          if (lineNotifyText) {
            lineNotifyText.textContent = IS_SENDER
              ? "感謝您綁定舊振南會員！您的專屬數位送禮服務已開啟。"
              : "感謝您綁定舊振南會員！您的專屬心意糕餅已準備好，記得前往門市領取喔！";
          }
          if (lineNotifyActionBtn) {
            lineNotifyActionBtn.textContent = IS_SENDER
              ? "👉 點此前往挑選禮盒"
              : "👉 點此開啟兌換券連結";
          }
          document.querySelectorAll(".rich-menu-cabinet-tile.is-locked, .rich-menu-hotspot.is-locked").forEach((el) => {
            el.classList.remove("is-locked");
          });

          if (lineNotifySubstep) lineNotifySubstep.style.display = "block";
        }
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    });

    // 多元入口 1：綁定完成解鎖後，點擊下方圖文選單開啟「會員中心 / 我的票券」
    document.querySelectorAll("[data-open-member-center]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (!isMemberBound) return;
        if (memberCenterModal) memberCenterModal.classList.add("open");
      });
    });

    if (closeMemberCenterBtn && memberCenterModal) {
      closeMemberCenterBtn.addEventListener("click", () => {
        memberCenterModal.classList.remove("open");
      });
      memberCenterModal.addEventListener("click", (e) => {
        if (e.target === memberCenterModal) memberCenterModal.classList.remove("open");
      });
    }

    // 多元入口 2：點擊對話推播連結 或 會員中心按鈕，進入 Step 2
    document.querySelectorAll("[data-enter-step2]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (memberCenterModal) memberCenterModal.classList.remove("open");
        showStage(step2El, 1);
      });
    });
  }

  // =========================================================
  // Step 2：選品輪播（右上角切換按鈕：插畫 ↔ jzn 實體糕餅照片）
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
          ${
            item.realImg
              ? `<button type="button" class="cake-flip-btn" data-flip-btn aria-label="切換實體糕餅照片">
                   🔄 實品照
                 </button>`
              : ""
          }
          <div class="cake-flip-stage">
            <div class="cake-flip-inner">
              <div class="cake-flip-face front">
                <img src="${item.img}" alt="${item.name}設計示意圖" class="cake-img" />
              </div>
              ${
                item.realImg
                  ? `<div class="cake-flip-face back">
                       <img src="${item.realImg}" alt="${item.name}實體照片" class="cake-real-img" />
                     </div>`
                  : ""
              }
            </div>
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
                    點我進官網看「${item.name}」實品 ↗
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

    // 右上角翻轉切換：設計示意圖 <-> jzn 實體糕餅照片
    trackEl.addEventListener("click", (e) => {
      const flipBtn = e.target.closest("[data-flip-btn]");
      if (!flipBtn) return;
      const card = flipBtn.closest(".cake-card");
      const inner = card.querySelector(".cake-flip-inner");
      if (!inner) return;
      const flipped = inner.classList.toggle("is-flipped");
      flipBtn.textContent = flipped ? "🔄 示意圖" : "🔄 實品照";
    });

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
  // Step 3：按鈕觸發向上飛入多寶閣（取代原本上滑手勢）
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

    const imgClass = item.isCombo ? "combo-gift-img" : "tray-cake-img";

    trayRow.innerHTML = `
      <div class="tray-cake-item active-target" id="trayItem0">
        <img src="${item.img}" alt="${item.name}" class="${imgClass}" id="trayImg0" draggable="false" />
        <span class="tray-cake-label">${item.name}</span>
        <button type="button" id="cabinetPushBtn" class="cabinet-push-btn">
          ${ROLE_CONFIG.pushBtnText}
        </button>
      </div>
    `;

    const trayImg = document.getElementById("trayImg0");
    const pushBtn = document.getElementById("cabinetPushBtn");

    const triggerFly = () => {
      if (isPlacedInCabinet) return;
      isPlacedInCabinet = true;
      pushBtn.disabled = true;
      const srcRect = trayImg.getBoundingClientRect();
      flyImageToCabinet(
        trayImg,
        srcRect,
        slotImg,
        slotBtn,
        `「${item.name}」已放入多寶閣！`
      );
    };

    swipeTray.style.cursor = "pointer";
    swipeTray.onclick = triggerFly;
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
      if (act.toast) showToast(act.toast, 2200);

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
        showToast("✅ 已生成 24hr 限時連結並模擬轉傳給好友！", 2400);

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
  initBackNavigation();
  initStep1();
  initStep2Carousel();
  initCabinetInteractions();
  initRatingModal();
})();
