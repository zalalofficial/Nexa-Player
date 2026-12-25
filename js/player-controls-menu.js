(() => {
  "use strict";
  const TOOLBAR = [".player-theme-trigger", ".nexa-eq-trigger"];
  function setup(screen) {
    if (!screen || screen.dataset.moreControlsReady === "1") return;
    const top = screen.querySelector(".player-top");
    const extra = screen.querySelector(".player-extra");
    const queue = screen.querySelector("#queueBtn");
    if (!top || !extra || !queue) return;
    screen.dataset.moreControlsReady = "1";

    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.id = "playerMoreBtn";
    trigger.setAttribute("aria-label", "More player controls");
    trigger.setAttribute("aria-expanded", "false");
    trigger.title = "More controls";
    trigger.textContent = "⋮";

    const menu = document.createElement("div");
    menu.className = "player-more-menu";
    menu.id = "playerMoreMenu";
    menu.hidden = true;
    menu.setAttribute("aria-label", "Additional player controls");
    top.appendChild(trigger);
    screen.appendChild(menu);

    function moveButtons() {
      [...extra.children].forEach(button => {
        if (!(button instanceof HTMLButtonElement)) return;
        if (TOOLBAR.some(selector => button.matches(selector))) {
          screen.querySelector(".player-toolbar-actions").appendChild(button);
          return;
        }
        if (button.parentElement !== menu) menu.appendChild(button);
      });
    }
    moveButtons();
    new MutationObserver(moveButtons).observe(extra, { childList: true });

    function close() {
      menu.hidden = true;
      trigger.setAttribute("aria-expanded", "false");
    }
    trigger.addEventListener("click", event => {
      event.stopPropagation();
      const opening = menu.hidden;
      menu.hidden = !opening;
      trigger.setAttribute("aria-expanded", String(opening));
    });
    menu.addEventListener("click", event => {
      const button = event.target.closest("button");
      if (button && !button.classList.contains("player-theme-trigger")) close();
    });
    document.addEventListener("click", event => {
      if (!menu.hidden && !menu.contains(event.target) && event.target !== trigger) close();
    });
    document.addEventListener("keydown", event => { if (event.key === "Escape") close(); });
  }
  const observer = new MutationObserver(() => {
    const screen = document.querySelector("#playerScreen");
    if (screen) setup(screen);
  });
  observer.observe(document.body, { childList: true });
  setup(document.querySelector("#playerScreen"));
})();
