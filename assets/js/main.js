/* =========================================================
   main.js — منطق الواجهة (بحث، رندر، وضع ليلي، انتقالات)
   ========================================================= */

(function () {
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  // سنة الفوتر
  const yearEl = $("#year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  // =========================
  // الوضع الليلي (LocalStorage)
  // =========================
  const THEME_KEY = "ta_theme";
  const root = document.documentElement;
  const themeToggle = $("#themeToggle");

  function setTheme(theme) {
    root.setAttribute("data-theme", theme);
    localStorage.setItem(THEME_KEY, theme);
    if (themeToggle) {
      const isDark = theme === "dark";
      themeToggle.querySelector("span[aria-hidden='true']").textContent = isDark ? "☀️" : "🌙";
      themeToggle.querySelector(".btn__text").textContent = isDark ? "الوضع النهاري" : "الوضع الليلي";
    }
  }

  const saved = localStorage.getItem(THEME_KEY);
  if (saved === "dark" || saved === "light") setTheme(saved);

  if (themeToggle) {
    themeToggle.addEventListener("click", () => {
      const current = root.getAttribute("data-theme") || "light";
      setTheme(current === "dark" ? "light" : "dark");
    });
  }

  // =========================
  // انتقالات ناعمة بين الصفحات
  // =========================
  $$("a[href]").forEach(a => {
    const href = a.getAttribute("href") || "";
    const isSameSite = !href.startsWith("http") && !href.startsWith("mailto:") && !href.startsWith("#");
    if (!isSameSite) return;

    a.addEventListener("click", (e) => {
      // تجاهل فتح تبويب جديد
      if (a.target === "_blank" || e.metaKey || e.ctrlKey) return;

      const page = $(".page");
      if (!page) return;

      e.preventDefault();
      page.classList.add("is-leaving");
      setTimeout(() => {
        window.location.href = href;
      }, 170);
    });
  });

  // =========================
  // صفحات: حدّد أي صفحة نحن فيها
  // =========================
  const page = $(".page");
  const pageName = page?.dataset.page;

  // =========================
  // الرئيسية: آخر تلاوة مضافة
  // =========================
  if (pageName === "home") {
    const box = $("#latestRecitation");
    if (box) {
      const latest = (window.SURAHS || []).slice(-1)[0]; // افتراضيًا آخر عنصر (114)
      // إذا أردت "آخر تلاوة مضافة" فعليًا: غيّر المنطق (مثلاً حسب تاريخ)
      box.classList.remove("skeleton");
      box.innerHTML = `
        <div class="surah__meta">
          <h3 class="surah__name" style="margin:0;">سورة ${latest?.name || "—"}</h3>
          <span class="surah__num">رقم ${latest?.number ?? "—"}</span>
        </div>
        <audio class="audio" controls preload="none">
          <source src="${latest?.audio || ""}" type="audio/mpeg" />
          المتصفح لا يدعم تشغيل الصوت.
        </audio>
        <div class="surah__actions" style="margin-top:10px;">
          <a class="btn btn--primary" href="surahs.html">الذهاب للسور</a>
          <a class="btn" href="${latest?.audio || "#"}" download>تحميل</a>
        </div>
      `;
    }
  }

  // =========================
  // السور: رندر + بحث
  // =========================
  if (pageName === "surahs") {
    const grid = $("#surahsGrid");
    const input = $("#surahSearch");
    const clearBtn = $("#clearSurahSearch");

    function pad3(n) {
      return String(n).padStart(3, "0");
    }

    function renderSurahs(list) {
      if (!grid) return;

      if (!list.length) {
        grid.innerHTML = `
          <div class="card card--pad" style="grid-column:1/-1;">
            <h2 class="card__title">لا توجد نتائج</h2>
            <p class="text subtle">جرّب كتابة اسم آخر أو رقم السورة.</p>
          </div>
        `;
        return;
      }

      grid.innerHTML = list.map(s => {
        const num = s.number;
        const name = s.name;
        const audio = s.audio || `assets/audio/surahs/${pad3(num)}.mp3`;

        return `
          <article class="card surah" aria-label="سورة ${name}">
            <div class="surah__meta">
              <h3 class="surah__name">سورة ${name}</h3>
              <span class="surah__num">#${num}</span>
            </div>

            <audio class="audio" controls preload="none">
              <source src="${audio}" type="audio/mpeg" />
              المتصفح لا يدعم تشغيل الصوت.
            </audio>

            <div class="surah__actions">
              <a class="btn btn--primary" href="${audio}" download>تحميل</a>
              <button class="btn" type="button" data-copy="${num}">نسخ رقم السورة</button>
            </div>
          </article>
        `;
      }).join("");

      // زر نسخ رقم السورة
      $$("[data-copy]", grid).forEach(btn => {
        btn.addEventListener("click", async () => {
          const num = btn.getAttribute("data-copy");
          try {
            await navigator.clipboard.writeText(String(num));
            btn.textContent = "تم النسخ ✓";
            setTimeout(() => (btn.textContent = "نسخ رقم السورة"), 900);
          } catch {
            btn.textContent = "تعذر النسخ";
            setTimeout(() => (btn.textContent = "نسخ رقم السورة"), 900);
          }
        });
      });
    }

    function normalize(str) {
      // تبسيط بسيط للبحث العربي (بدون تعقيد كبير)
      return (str || "")
        .toString()
        .trim()
        .replace(/[إأآا]/g, "ا")
        .replace(/ى/g, "ي")
        .replace(/ة/g, "ه")
        .replace(/\s+/g, " ");
    }

    const all = window.SURAHS || [];
    renderSurahs(all);

    function applySearch() {
      const q = normalize(input?.value || "");
      if (!q) return renderSurahs(all);

      const isNumber = /^\d+$/.test(q);
      const filtered = all.filter(s => {
        const name = normalize(s.name);
        const num = String(s.number);
        return isNumber ? num.includes(q) : name.includes(q);
      });

      renderSurahs(filtered);
    }

    if (input) input.addEventListener("input", applySearch);
    if (clearBtn) clearBtn.addEventListener("click", () => {
      if (!input) return;
      input.value = "";
      input.focus();
      renderSurahs(all);
    });
  }

  // =========================
  // المقاطع: رندر
  // =========================
  if (pageName === "clips") {
    const listEl = $("#clipsList");
    const clips = (window.CLIPS || []).slice().sort((a, b) => (b.date || "").localeCompare(a.date || ""));

    function fmtDate(dateStr) {
      // عرض تاريخ بسيط (YYYY-MM-DD → YYYY/MM/DD)
      if (!dateStr) return "—";
      return dateStr.replaceAll("-", "/");
    }

    if (listEl) {
      if (!clips.length) {
        listEl.innerHTML = `
          <div class="card card--pad">
            <h2 class="card__title">لا توجد مقاطع بعد</h2>
            <p class="text subtle">أضف مقاطعك في assets/js/data.js.</p>
          </div>
        `;
      } else {
        listEl.innerHTML = clips.map(c => `
          <article class="card clip">
            <div class="clip__top">
              <h3 class="clip__title">${c.title}</h3>
              <div class="clip__meta">
                <span class="chip">المدة: ${c.duration || "—"}</span>
                <span class="chip">النشر: ${fmtDate(c.date)}</span>
              </div>
            </div>

            <audio class="audio" controls preload="none">
              <source src="${c.audio || ""}" type="audio/mpeg" />
              المتصفح لا يدعم تشغيل الصوت.
            </audio>

            <div class="surah__actions">
              <a class="btn btn--primary" href="${c.audio || "#"}" download>تحميل</a>
            </div>
          </article>
        `).join("");
      }
    }
  }

  // =========================
  // التواصل: mailto بدون Back-End
  // =========================
  if (pageName === "contact") {
    const emailLink = $("#contactEmail");
    const form = $("#contactForm");

    // تعبئة البريد والروابط من البيانات
    if (emailLink) {
      const email = window.SITE?.contactEmail || "example@domain.com";
      emailLink.textContent = email;
      emailLink.href = `mailto:${email}`;
    }

    // روابط التواصل (chips)
    const chips = $$(".social .chip");
    if (chips.length) {
      const links = window.SITE?.socialLinks || {};
      const map = { "YouTube": links.youtube, "Telegram": links.telegram, "Instagram": links.instagram };
      chips.forEach(ch => {
        const key = ch.textContent.trim();
        const href = map[key] || "#";
        ch.href = href;
        if (href && href !== "#") ch.target = "_blank";
      });
    }

    if (form) {
      form.addEventListener("submit", (e) => {
        e.preventDefault();

        const email = window.SITE?.contactEmail || "example@domain.com";
        const name = $("#name")?.value?.trim() || "";
        const from = $("#email")?.value?.trim() || "";
        const subject = $("#subject")?.value?.trim() || "";
        const message = $("#message")?.value?.trim() || "";

        const body = [
          `الاسم: ${name}`,
          `البريد: ${from}`,
          "",
          "الرسالة:",
          message
        ].join("\n");

        const mailto = `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
        window.location.href = mailto;
      });
    }
  }
})();
