(() => {
  const root = document.documentElement;
  const query = window.matchMedia("(max-width: 760px), (max-width: 950px) and (pointer: coarse)");
  const byId = id => document.getElementById(id);
  const nav = byId("mobileSiteNav");
  if (!nav) return;

  let active = false;
  let view = "home";
  let party = false;
  let pendingFrame = 0;
  let observed = new WeakSet();
  let disabledDrags = new Map();
  let initialChatHidden = false;
  let initialMembersVisible = null;
  let touchedMembers = false;
  let lastHeight = 0;
  let partyPanelWasOpen = false;

  const partyActive = () => root.classList.contains("site-watch-party-active");
  const galleryOpen = () => Boolean(byId("artGallery"));

  function disableDrag(target) {
    if (!target || typeof window.interact !== "function" || disabledDrags.has(target)) return;
    try {
      const interaction = window.interact(target);
      if (interaction.draggable()?.enabled) {
        interaction.draggable(false);
        disabledDrags.set(target, interaction);
      }
    } catch {}
  }

  function restoreDrags() {
    disabledDrags.forEach(interaction => {
      try { interaction.draggable(true); } catch {}
    });
    disabledDrags.clear();
  }

  function setViewport() {
    if (!active) return;
    const viewport = window.visualViewport;
    const height = Math.round(viewport?.height || window.innerHeight);
    const focus = document.activeElement;
    const editing = focus?.matches("input:not([type=range]):not([type=checkbox]):not([type=file]), textarea, [contenteditable=true]");
    const keyboard = Boolean(editing && height < lastHeight - 110);
    if (!editing || height >= lastHeight) lastHeight = Math.max(height, window.innerHeight);
    root.style.setProperty("--mobile-vh", height + "px");
    root.classList.toggle("mobile-keyboard", keyboard);
  }

  function updateNav() {
    nav.querySelectorAll("[data-mobile-view]").forEach(button => {
      if (button.dataset.mobileView === view) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    });
    const homeButton = nav.querySelector(':scope > button[data-mobile-view="home"]');
    const musicButton = nav.querySelector(':scope > button[data-mobile-view="music"]');
    const homeLabel = homeButton?.querySelector("span");
    const musicLabel = musicButton?.querySelector("span");
    if (homeLabel) homeLabel.textContent = "home";
    if (musicLabel) musicLabel.textContent = party ? "party" : "music";
    musicButton?.setAttribute("aria-label", party ? "watch party" : "music player");
  }

  function closePartyPanel() {
    if (window.chat?.watchPartyOpen) {
      window.chat.watchPartyOpen = false;
      window.chat.renderWatchParty?.();
    }
  }

  function select(next) {
    if (!active) return;
    party = partyActive();
    const previous = view;
    if (next === previous && next === "home" && !galleryOpen()) return;
    if (previous === "music" && next !== "music") {
      closePartyPanel();
      if (!party && byId("localPlaylistWindow") && !byId("localPlaylistWindow").hidden) window.showList?.();
    }
    if (previous === "chat" && next !== "chat") {
      window.chat?.closeAdminManagers?.();
    }
    if (next !== "chat") document.activeElement?.blur?.();
    view = next;
    root.dataset.mobileView = view;
    updateNav();

    if (next === "home") {
      if (galleryOpen()) window.resetTerminal?.();
      window.setTerminalMinimized?.(false);
    } else if (next === "gallery") {
      window.setTerminalMinimized?.(false);
      if (!galleryOpen()) window.showArt?.();
    } else if (next === "guestbook") {
      if (!byId("guestBookWindow")) window.showGuestBook?.();
    } else if (next === "music") {
      if (party) {
        if (window.chat?.watchParty?.enabled && !window.chat.chatLocked && !window.chat.watchPartyOpen) window.chat.toggleWatchParty?.();
      } else {
        const panel = byId("localPlaylistWindow");
        if (panel?.hidden) window.showList?.();
        if (panel?.classList.contains("is-minimized")) byId("localPlaylistMinimize")?.click();
      }
    } else if (next === "chat") {
      const panel = byId("chatWindow");
      panel?.classList.remove("jami-chat-hidden-by-visitor");
      if (window.chat?.isMinimized) window.chat.setMinimized?.(false, false);
      requestAnimationFrame(() => {
        if (!window.chat?.userHasScrolledUp) window.chat?.scrollMessagesToBottom?.();
      });
    }

    window.scrollTo(0, 0);
    scheduleSync();
  }

  const attributes = new MutationObserver(scheduleSync);
  const structure = new MutationObserver(scheduleSync);

  function watch(element, options) {
    if (!element || observed.has(element)) return;
    observed.add(element);
    attributes.observe(element, options);
  }

  function sync() {
    pendingFrame = 0;
    if (!active) return;
    const chat = byId("chatWindow");
    const guest = byId("guestBookWindow");
    const playlist = byId("localPlaylistWindow");
    const watchPartyPanel = byId("chatWatchPartyPanel");

    disableDrag("#terminal");
    disableDrag("#localPlaylistWindow");
    disableDrag(chat);
    disableDrag(guest);
    watch(chat, { attributes: true, attributeFilter: ["class"] });
    watch(playlist, { attributes: true, attributeFilter: ["hidden", "class"] });
    watch(watchPartyPanel, { attributes: true, attributeFilter: ["class"] });
    watch(byId("terminalContent"), { childList: true });

    if (!touchedMembers && chat && window.chat && !window.chat.chatLocked) {
      touchedMembers = true;
      initialMembersVisible = window.chat.membersVisible;
      if (window.chat.membersVisible) byId("chatMembersToggle")?.click();
    }

    const panelOpen = Boolean(window.chat?.watchPartyOpen);
    const panelClosed = partyPanelWasOpen && !panelOpen;
    partyPanelWasOpen = panelOpen;
    const wasParty = party;
    party = partyActive();
    if (wasParty !== party) {
      updateNav();
      if (party) select("music");
      else if (view === "music") select("home");
    }

    if (view === "gallery" && !galleryOpen()) select("home");
    if (view === "guestbook" && !guest) select("home");
    if (view === "music" && !party && playlist?.hidden) select("home");
    if (view === "chat" && chat?.classList.contains("h-10")) select("home");
    if (party && view === "chat" && window.chat?.watchPartyOpen) select("music");
    if (party && view === "music" && panelClosed) select("chat");
  }

  function scheduleSync() {
    if (!active || pendingFrame) return;
    pendingFrame = requestAnimationFrame(sync);
  }

  function setMode() {
    if (active === query.matches) return;
    active = query.matches;
    if (active) {
      view = "home";
      party = partyActive();
      touchedMembers = false;
      partyPanelWasOpen = false;
      lastHeight = window.innerHeight;
      initialChatHidden = byId("chatWindow")?.classList.contains("jami-chat-hidden-by-visitor") || false;
      root.classList.add("mobile-site");
      root.dataset.mobileView = view;
      nav.hidden = false;
      updateNav();
      setViewport();
      window.setTerminalMinimized?.(false);
      if (galleryOpen()) window.resetTerminal?.();
      if (party) select("music");
      structure.observe(document.body, { childList: true });
      watch(root, { attributes: true, attributeFilter: ["class"] });
      scheduleSync();
    } else {
      if (pendingFrame) cancelAnimationFrame(pendingFrame);
      pendingFrame = 0;
      structure.disconnect();
      attributes.disconnect();
      observed = new WeakSet();
      restoreDrags();
      root.classList.remove("mobile-site", "mobile-keyboard");
      if (partyActive()) window.setTerminalMinimized?.(true);
      delete root.dataset.mobileView;
      root.style.removeProperty("--mobile-vh");
      nav.hidden = true;
      byId("chatWindow")?.classList.toggle("jami-chat-hidden-by-visitor", initialChatHidden);
      if (initialMembersVisible !== null && !window.chat?.chatLocked && window.chat?.membersVisible !== initialMembersVisible) byId("chatMembersToggle")?.click();
      initialMembersVisible = null;
      window.scrollTo(0, 0);
    }
  }

  nav.addEventListener("click", event => {
    const button = event.target.closest("[data-mobile-view]");
    if (button) select(button.dataset.mobileView);
  });

  document.addEventListener("click", event => {
    if (!active) return;
    const button = event.target.closest("button");
    if (!button) return;
    const action = button.getAttribute("onclick") || "";
    const next = { "showArt()": "gallery", "showList()": "music", "showGuestBook()": "guestbook", "toggleHomepageChat()": "chat" }[action];
    if (next && button.closest("#buttonRow")) {
      event.preventDefault();
      event.stopImmediatePropagation();
      select(next);
    }
  }, true);

  document.addEventListener("click", event => {
    if (!active) return;
    const button = event.target.closest("button");
    if (!button) return;
    if (button.id === "localPlaylistMinimize" && view === "music" && byId("localPlaylistWindow")?.classList.contains("is-minimized")) select("home");
    if (button.id === "chatWatchPartyButton" && party && window.chat?.watchPartyOpen) select("music");
    scheduleSync();
  });

  window.addEventListener("resize", setViewport, { passive: true });
  window.visualViewport?.addEventListener("resize", setViewport, { passive: true });
  document.addEventListener("focusin", setViewport);
  document.addEventListener("focusout", () => requestAnimationFrame(setViewport));
  query.addEventListener("change", setMode);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", setMode, { once: true });
  else setMode();
})();
