(() => {
  const menu = document.querySelector(".menu-toggle");
  const nav = document.querySelector("#mobile-nav");
  const symbol = (el, name) => el.querySelector("use").setAttribute("href", "assets/icons.svg#" + name);
  function setMenu(open) {
    nav.hidden = !open;
    menu.setAttribute("aria-expanded", String(open));
    menu.setAttribute("aria-label", open ? "Закрыть меню" : "Открыть меню");
    symbol(menu, open ? "close" : "menu");
  }
  menu.addEventListener("click", () => setMenu(nav.hidden));
  nav.addEventListener("click", () => setMenu(false));
  document.addEventListener("click", event => {
    if (!nav.hidden && !event.target.closest(".site-head")) setMenu(false);
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !nav.hidden) {
      setMenu(false);
      menu.focus();
    }
  });
  matchMedia("(min-width: 1021px)").addEventListener("change", e => {
    if (e.matches) setMenu(false);
  });

  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const fine = matchMedia("(hover: hover) and (pointer: fine)");
  document.addEventListener("pointermove", e => {
    if (!fine.matches || motion.matches) return;
    const el = e.target.closest(".magnet,.reactive,.config-result,.request-panel,.project-preview-grid,.gallery-tile");
    if (!el) return;
    const bounds = el.getBoundingClientRect();
    const x = (e.clientX - bounds.left) / bounds.width;
    const y = (e.clientY - bounds.top) / bounds.height;
    el.style.setProperty("--px", Math.round(x * 100) + "%");
    el.style.setProperty("--py", Math.round(y * 100) + "%");
    el.style.setProperty("--mx", ((x - 0.5) * 8).toFixed(1) + "px");
    el.style.setProperty("--my", ((y - 0.5) * 6).toFixed(1) + "px");
    el.style.setProperty("--r", ((x - 0.5) * 8).toFixed(1) + "deg");
  }, { passive: true });
  document.addEventListener("pointerout", e => {
    const el = e.target.closest(".magnet,.reactive,.config-result,.request-panel,.project-preview-grid,.gallery-tile");
    if (el && !el.contains(e.relatedTarget)) {
      for (const key of ["--px","--py","--mx","--my","--r"]) el.style.removeProperty(key);
    }
  }, { passive: true });

  const dialog = document.getElementById("photo-dialog");
  const full = document.getElementById("photo-full");
  const prev = document.getElementById("photo-prev");
  const next = document.getElementById("photo-next");
  let photos = [], position = 0, opener;
  function showImage(index) {
    position = (index + photos.length) % photos.length;
    const item = photos[position];
    full.src = item.dataset.photo;
    full.alt = item.dataset.caption;
    document.getElementById("photo-title").textContent = full.alt;
    document.getElementById("photo-count").textContent = (position + 1) + " / " + photos.length;
    prev.hidden = next.hidden = photos.length < 2;
  }
  document.addEventListener("click", event => {
    const button = event.target.closest("[data-photo]");
    if (!button) return;
    photos = Array.from(document.querySelectorAll("[data-photo]")).filter(el => el.getClientRects().length);
    opener = button;
    showImage(photos.indexOf(button));
    dialog.showModal();
    document.body.classList.add("modal-open");
    document.getElementById("photo-close").focus();
  });
  document.getElementById("photo-close").addEventListener("click", () => dialog.close());
  prev.addEventListener("click", () => showImage(position - 1));
  next.addEventListener("click", () => showImage(position + 1));
  dialog.addEventListener("click", e => {
    if (e.target === dialog) {
      const b = dialog.getBoundingClientRect();
      if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) dialog.close();
    }
  });
  dialog.addEventListener("keydown", e => {
    if (e.key === "ArrowLeft") { e.preventDefault(); showImage(position - 1); }
    if (e.key === "ArrowRight") { e.preventDefault(); showImage(position + 1); }
  });
  dialog.addEventListener("close", () => {
    document.body.classList.remove("modal-open");
    full.removeAttribute("src");
    opener?.focus({ preventScroll: true });
  });
})();

