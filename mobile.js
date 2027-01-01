(() => {
  const root = document.documentElement;
  // Landscape phones can be wider than the original mobile width cutoff.
  const landscapeMedia = "(orientation: landscape) and (min-width: 500px) and (max-width: 1200px) and (max-height: 550px) and (pointer: coarse)";
  const landscapeQuery = window.matchMedia(landscapeMedia);
  const query = window.matchMedia("(max-width: 760px), (max-width: 950px) and (pointer: coarse), " + landscapeMedia);
  const isPhoneLandscape = () => landscapeQuery.matches && Math.min(window.screen.width, window.screen.height) <= 550;
  const byId = id => document.getElementById(id);
  const nav = byId("mobileSiteNav");
  if (!nav) return;
  const lounge = document.body.classList.contains("lounge-only");
  const defaultView = lounge ? "chat" : "home";

  let active = false;
  let view = defaultView;
  let party = false;
  let pendingFrame = 0;
  let observed = new WeakSet();
  let disabledDrags = new Map();
  let initialChatHidden = false;
  let initialMembersVisible = null;
  let touchedMembers = false;
  let lastHeight = 0;
  let partyPanelWasOpen = false;

  const partyActive = () => lounge ? document.body.classList.contains("lounge-watch-party-enabled") : root.classList.contains("site-watch-party-active");
  function syncPartyClass() {
    if (lounge && root.classList.contains("site-watch-party-active") !== partyActive()) root.classList.toggle("site-watch-party-active", partyActive());
  }
  const menuStyles = new Map();
  let tooltipMarker = null;

  // Move the Home popover out of the terminal stacking context on mobile only.
  function mountThemeMenu() {
    const menu = byId("tooltip");
    if (lounge || !menu || tooltipMarker) return;
    tooltipMarker = document.createComment("mobile theme menu position");
    menu.before(tooltipMarker);
    menu.dataset.mobileThemeMenu = "true";
    document.body.appendChild(menu);
    watch(menu, {attributes:true,attributeFilter:["class"]});
  }
  function positionThemeMenu() {
    if (!active || lounge) return;
    const menu = byId("tooltip"), button = byId("changeTheme");
    if (!menu?.dataset.mobileThemeMenu || !button || !menu.classList.contains("opacity-100")) return;
    const viewport = window.visualViewport;
    const x = viewport?.offsetLeft || 0, y = viewport?.offsetTop || 0;
    const width = viewport?.width || window.innerWidth, height = viewport?.height || window.innerHeight;
    const rect = button.getBoundingClientRect();
    const menuWidth = menu.offsetWidth || Math.min(240,width-24);
    const rail = root.classList.contains("mobile-landscape") ? nav.getBoundingClientRect() : null;
    const leftLimit = Math.max(x+12, rail?.width ? rail.right+8 : 0);
    const left = Math.max(leftLimit,Math.min(rect.right-menuWidth,x+width-menuWidth-12));
    let bottom = y+height-12;
    for (const element of (rail?.width ? [] : [nav,document.querySelector(".homepage-media-controls")])) {
      if (!element || element.hidden) continue;
      const style = getComputedStyle(element);
      if (style.display === "none" || style.visibility === "hidden") continue;
      const bounds = element.getBoundingClientRect();
      if (bounds.height && bounds.top > y) bottom = Math.min(bottom,bounds.top-8);
    }
    const top = Math.max(y+12,Math.min(rect.bottom+8,bottom-80));
    menu.style.setProperty("--mobile-theme-top",Math.round(top)+"px");
    menu.style.setProperty("--mobile-theme-right",Math.max(0,Math.round(window.innerWidth-left-menuWidth))+"px");
    menu.style.setProperty("--mobile-theme-height",Math.max(80,Math.floor(bottom-top))+"px");
  }
  function restoreThemeMenu() {
    const menu = byId("tooltip");
    if (!tooltipMarker) return;
    if (menu) {
      delete menu.dataset.mobileThemeMenu;
      for (const key of ["--mobile-theme-top","--mobile-theme-right","--mobile-theme-height"]) menu.style.removeProperty(key);
      tooltipMarker.replaceWith(menu);
    } else tooltipMarker.remove();
    tooltipMarker = null;
  }
  // Desktop computes bottom from chat position. Set explicit mobile coordinates
  // on the actual manager elements, independent of the desktop CSS cascade.
  function positionManagers() {
    positionThemeMenu();
    const top = Math.round(window.visualViewport?.offsetTop || 0) + 12;
    for (const panel of document.body.querySelectorAll(":scope > .jami-admin-glass-panel")) {
      if (!panel.querySelector("[data-close-ban-manager],[data-close-party-manager]")) continue;
      const values = {position:"fixed",top:top+"px",right:"max(12px, env(safe-area-inset-right))",bottom:"auto",left:"auto","z-index":"100019","overflow-y":"auto","max-height":"max(80px, calc(var(--mobile-vh) - var(--mobile-bottom) - 24px))"};
      if (!menuStyles.has(panel)) menuStyles.set(panel, Object.keys(values).map(key => [key,panel.style.getPropertyValue(key),panel.style.getPropertyPriority(key)]));
      for (const [key,value] of Object.entries(values)) panel.style.setProperty(key,value,"important");
    }
    // Other chat popovers keep their normal anchor, clamped to the usable screen.
    const viewport = window.visualViewport;
    const x = Math.round(viewport?.offsetLeft || 0);
    const y = Math.round(viewport?.offsetTop || 0);
    const landscape = root.classList.contains("mobile-landscape");
    const rail = landscape ? nav.getBoundingClientRect() : null;
    const leftEdge = Math.max(x + 8, rail?.width ? rail.right + 8 : 0);
    const rightEdge = x + (viewport?.width || window.innerWidth) - 8;
    const bottomEdge = y + (viewport?.height || window.innerHeight) - (landscape ? 8 : root.classList.contains("mobile-keyboard") ? 12 : 70);
    const selector = ":scope > :is(#chatThemeMenu,#chatAvatarPicker,#chatEmojiPicker,.jami-reaction-emoji-picker-host,.jami-chat-context-menu,.jami-emoji-combine-menu,.jami-emoji-party-menu,.jami-emoji-animation-picker)";
    for (const popup of document.body.querySelectorAll(selector)) {
      watch(popup, {attributes:true,attributeFilter:["class","style"]});
      if (popup.hidden || popup.classList.contains("invisible") || getComputedStyle(popup).display === "none") continue;
      const rect = popup.getBoundingClientRect();
      const values = {position:"fixed",right:"auto",bottom:"auto",left:Math.round(Math.max(leftEdge,Math.min(rect.left,rightEdge-rect.width)))+"px",top:Math.round(Math.max(top,Math.min(rect.top,bottomEdge-rect.height)))+"px","z-index":"100019"};
      if (!menuStyles.has(popup)) menuStyles.set(popup,Object.keys(values).map(key=>[key,popup.style.getPropertyValue(key),popup.style.getPropertyPriority(key)]));
      for (const [key,value] of Object.entries(values)) if (popup.style.getPropertyValue(key)!==value || popup.style.getPropertyPriority(key)!=="important") popup.style.setProperty(key,value,"important");
    }
    for (const panel of menuStyles.keys()) if (!panel.isConnected) menuStyles.delete(panel);
  }
  function restoreManagers() {
    for (const [panel,styles] of menuStyles) for (const [key,value,priority] of styles) {
      if (value) panel.style.setProperty(key,value,priority); else panel.style.removeProperty(key);
    }
    menuStyles.clear();
  }
  const galleryOpen = () => Boolean(byId("artGallery"));
  const videoExpand = byId("mobileVideoExpand");
  const videoFrame = byId("bgndVideo");
  let nativeVideoFullscreen = false;
  function setVideoExpanded(expanded) {
    root.classList.toggle("mobile-video-expanded", expanded);
    videoExpand?.setAttribute("aria-pressed", String(expanded));
    videoExpand?.setAttribute("aria-label", expanded ? "return to music player" : "expand video");
  }
  function closeVideoExpanded() {
    setVideoExpanded(false);
    if (videoFrame && document.fullscreenElement === videoFrame) {
      Promise.resolve(document.exitFullscreen?.()).catch(() => {});
    }
  }
  videoExpand?.addEventListener("click", () => {
    if (!active || lounge || view !== "music" || partyActive()) return;
    if (root.classList.contains("mobile-video-expanded")) {
      closeVideoExpanded();
      select("music");
      return;
    }
    if (!videoFrame?.classList.contains("is-video-playing")) return;
    setVideoExpanded(true);
    if (typeof videoFrame.requestFullscreen === "function" && document.fullscreenEnabled) {
      try { Promise.resolve(videoFrame.requestFullscreen()).catch(() => {}); } catch {}
    }
  });
  document.addEventListener("fullscreenchange", () => {
    const videoIsFullscreen = Boolean(videoFrame && document.fullscreenElement === videoFrame);
    if (nativeVideoFullscreen && !videoIsFullscreen && root.classList.contains("mobile-video-expanded")) {
      setVideoExpanded(false);
      if (active && view === "music") select("music");
    }
    nativeVideoFullscreen = videoIsFullscreen;
    if (videoIsFullscreen && !root.classList.contains("mobile-video-expanded")) closeVideoExpanded();
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && root.classList.contains("mobile-video-expanded")) {
      closeVideoExpanded();
      if (active && view === "music") select("music");
    }
  });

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
    const landscape = isPhoneLandscape();
    const rotated = root.classList.contains("mobile-landscape") !== landscape;
    if (rotated) lastHeight = Math.max(height, window.innerHeight);
    root.classList.toggle("mobile-landscape", landscape);
    const keyboard = Boolean(!rotated && editing && height < lastHeight - (landscape ? 70 : 110));
    if (!editing || height >= lastHeight) lastHeight = Math.max(height, window.innerHeight);
    root.style.setProperty("--mobile-vh", height + "px");
    root.classList.toggle("mobile-keyboard", keyboard);
    positionManagers();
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
    if (musicLabel) musicLabel.textContent = (lounge || party) ? "party" : "music";
    musicButton?.setAttribute("aria-label", (lounge || party) ? "watch party" : "music player");
    if (!lounge) {
      const chatButton = nav.querySelector(':scope > button[data-mobile-view="chat"]');
      const chatLabel = chatButton?.querySelector("span");
      if (chatLabel) chatLabel.textContent = party ? "chat" : "watch party";
      chatButton?.setAttribute("aria-label", party ? "chat" : "watch party");
    }
    if (lounge && musicButton) musicButton.disabled = !party;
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
    syncPartyClass();
    if (lounge && (next !== "chat" && (next !== "music" || !party))) return;
    if (next === "blog" && !root.classList.contains("site-blog-enabled")) return;
    const previous = view;
    if (next === previous && next === "home" && !galleryOpen()) return;
    if (previous === "music" && next !== "music") {
      if (root.classList.contains("mobile-video-expanded")) closeVideoExpanded();
      closePartyPanel();
      if (!lounge && !party && byId("localPlaylistWindow") && !byId("localPlaylistWindow").hidden) window.showList?.();
    }
    if (previous === "chat" && next !== "chat") {
      window.chat?.closeAdminManagers?.();
    }
    if (next !== "chat") document.activeElement?.blur?.();
    view = next;
    root.dataset.mobileView = view;
    updateNav();
    if (previous === "blog" && next !== "blog") window.closeJmeowBlog?.();

    if (next === "blog") {
      window.openJmeowBlog?.();
    } else if (next === "home") {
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
      if (!lounge) {
        initialChatHidden = false;
        document.querySelector('#buttonRow button[onclick="toggleHomepageChat()"]')?.setAttribute("aria-pressed","true");
      }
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
    positionManagers();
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
    syncPartyClass();
    if (wasParty !== party) {
      if (party && root.classList.contains("mobile-video-expanded")) closeVideoExpanded();
      updateNav();
      if (party) select("music");
      else if (view === "music") select(defaultView);
    }

    if (view === "gallery" && !galleryOpen()) select("home");
    if (view === "guestbook" && !guest) select("home");
    if (view === "music" && !party && playlist?.hidden) select("home");
    if (view === "chat" && chat?.classList.contains("h-10")) {
      if (lounge) window.chat?.setMinimized?.(false, false);
      else select("home");
    }
    if (party && view === "chat" && window.chat?.watchPartyOpen) select("music");
    if (party && view === "music" && panelClosed) select("chat");
  }

  function scheduleSync() {
    if (!active || pendingFrame) return;
    pendingFrame = requestAnimationFrame(sync);
  }

  function setMode() {
    const nextActive = query.matches && (!landscapeQuery.matches || isPhoneLandscape() || window.innerWidth <= 950);
    if (active === nextActive) {
      if (active) setViewport();
      return;
    }
    active = nextActive;
    if (active) {
      view = defaultView;
      window.closeJmeowBlog?.();
      party = partyActive();
      syncPartyClass();
      touchedMembers = false;
      partyPanelWasOpen = false;
      lastHeight = window.innerHeight;
      initialChatHidden = byId("chatWindow")?.classList.contains("jami-chat-hidden-by-visitor") || false;
      root.classList.add("mobile-site");
      root.dataset.mobileView = view;
      nav.hidden = false;
      mountThemeMenu();
      updateNav();
      setViewport();
      window.setTerminalMinimized?.(false);
      if (galleryOpen()) window.resetTerminal?.();
      if (party) select("music");
      structure.observe(document.body, { childList: true });
      watch(root, { attributes: true, attributeFilter: ["class"] });
      if (lounge) watch(document.body, {attributes:true, attributeFilter:["class"]});
      scheduleSync();
    } else {
      if (pendingFrame) cancelAnimationFrame(pendingFrame);
      pendingFrame = 0;
      structure.disconnect();
      attributes.disconnect();
      observed = new WeakSet();
      restoreDrags();
      restoreThemeMenu();
      restoreManagers();
      if (root.classList.contains("mobile-video-expanded")) closeVideoExpanded();
      root.classList.remove("mobile-site", "mobile-keyboard", "mobile-landscape");
      if (lounge) root.classList.remove("site-watch-party-active");
      else if (partyActive()) window.setTerminalMinimized?.(true);
      delete root.dataset.mobileView;
      root.style.removeProperty("--mobile-vh");
      nav.hidden = true;
      byId("chatWindow")?.classList.toggle("jami-chat-hidden-by-visitor", initialChatHidden);
      if (initialMembersVisible !== null && !window.chat?.chatLocked && window.chat?.membersVisible !== initialMembersVisible) byId("chatMembersToggle")?.click();
      initialMembersVisible = null;
      window.scrollTo(0, 0);
    }
  }

  window.addEventListener("jmeow-blog-close", () => {
    if (active && view === "blog") select(defaultView);
  });

  nav.addEventListener("click", event => {
    const button = event.target.closest("[data-mobile-view]");
    if (button) select(button.dataset.mobileView);
  });

  document.addEventListener("click", event => {
    if (!active) return;
    const button = event.target.closest("button");
    if (!button) return;
    const opensMusic = button.id === "nextTrack" || button.id === "previousTrack" ||
      (button.id === "videoToggle" && byId("pauseIcon")?.classList.contains("hidden"));
    if (!lounge && view !== "music" && !partyActive() && opensMusic) {
      const previousView = view;
      requestAnimationFrame(() => {
        if (active && view === previousView && !partyActive()) select("music");
      });
    }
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

  window.addEventListener("scroll", positionThemeMenu, { passive: true });
  window.visualViewport?.addEventListener("scroll", positionThemeMenu, { passive: true });
  window.addEventListener("resize", setViewport, { passive: true });
  window.visualViewport?.addEventListener("resize", setViewport, { passive: true });
  document.addEventListener("focusin", setViewport);
  document.addEventListener("focusout", () => requestAnimationFrame(setViewport));
  query.addEventListener("change", setMode);
  landscapeQuery.addEventListener("change", setMode);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", setMode, { once: true });
  else setMode();
})();
