/* Local desktop presentation only: the existing YouTube iframe is never moved. */
(() => {
  "use strict";
  const root = document.documentElement;
  const desktop = matchMedia("(hover: hover) and (pointer: fine)");
  const edge = 8, headerHeight = 24, border = 2, ratio = 16 / 9;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let video, header, grip, wallpaper, active = false, x = 0, y = 0, width = 0;
  let initialized = false, queued = false, resizeStart = 0;
  let title, titleTimer = 0;
  const popIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="14" rx="1.5"/><rect x="12" y="10" width="9" height="8" rx="1" fill="currentColor" stroke="none"/><path d="M8 21h8"/></svg>';
  const backIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="14" rx="1.5"/><path d="M8 21h8M9 13l6-6M9 7h6v6"/></svg>';
  const eligible = () => desktop.matches && !root.classList.contains("mobile-site");
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
  const height = () => (width - border) / ratio + headerHeight + border;
  const maxWidth = () => Math.max(1, Math.min(innerWidth - edge * 2, (innerHeight - edge * 2 - headerHeight - border) * ratio + border));
  function geometry() {
    const max = maxWidth();
    width = clamp(width, Math.min(300, max), max);
    x = clamp(x, edge, Math.max(edge, innerWidth - width - edge));
    y = clamp(y, edge, Math.max(edge, innerHeight - height() - edge));
    for (const [name, value] of Object.entries({ x, y, w: width, h: height() })) {
      video.style.setProperty("--site-video-" + name, value + "px");
    }
  }
  function syncBackdrop() {
    const playing = video.classList.contains("is-video-playing");
    const backdrop = playing && !active;
    const changed = document.body.classList.contains("video-backdrop-active") !== backdrop;
    document.body.classList.toggle("video-backdrop-active", backdrop);
    const frame = video.querySelector("iframe");
    if (frame) {
      frame.style.setProperty("opacity", playing || active ? "1" : "0", "important");
      frame.style.setProperty("visibility", playing || active ? "visible" : "hidden", "important");
    }
    if (changed) window.dispatchEvent(new CustomEvent("site-video-backdrop-state", {
      detail: { playing: backdrop, videoPlaying: playing }
    }));
  }
  function updateButton(button) {
    const pressed = String(active);
    if (button.getAttribute("aria-pressed") === pressed) return;
    const label = active ? "return video to background" : "pop out video";
    button.setAttribute("aria-pressed", pressed);
    button.setAttribute("aria-label", label);
    button.title = label;
    button.innerHTML = active ? backIcon : popIcon;
  }
  function newButton(extra = "") {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "site-video-popout-toggle no-drag " + extra;
    button.dataset.siteVideoPopout = "";
    updateButton(button);
    return button;
  }
  function ensureControls() {
    if (!initialized) return;
    if (!video.contains(header)) video.append(header);
    if (!video.contains(grip)) video.append(grip);
    const top = document.querySelector(".homepage-media-controls:not(.lounge-compat-hidden)");
    if (top && !top.querySelector("[data-site-video-popout]")) top.append(newButton("site-video-top-toggle"));
    const repeat = document.getElementById("localPlaylistRepeat");
    if (repeat && !repeat.parentElement.querySelector("[data-site-video-popout]")) repeat.after(newButton());
    for (const mode of document.querySelectorAll("[data-watch-party-video-mode]")) {
      if (!mode.parentElement.querySelector("[data-site-video-popout]")) mode.after(newButton("site-video-party-toggle flex h-7 w-7 items-center justify-center rounded-md leading-none text-white/70 hover:bg-white/10 hover:text-white"));
    }
    if (document.body.classList.contains("lounge-only") && !document.getElementById("loungeVideoPopoutControls")) {
      const controls = document.createElement("div");
      controls.id = "loungeVideoPopoutControls";
      controls.append(newButton());
      document.body.append(controls);
    }
    document.querySelectorAll("[data-site-video-popout]").forEach(updateButton);
  }
  function updateTitle() {
    const name = window.watchPartyPlayer?.getVideoTitle?.() || "no video selected";
    if (title && title.textContent !== name) {
      title.textContent = name;
      title.title = name;
    }
  }
  function setActive(next) {
    if (!initialized || (next && !eligible()) || active === next) return;
    active = next;
    if (active) {
      if (!width) {
        width = Math.min(540, innerWidth * .44, maxWidth());
        x = innerWidth - width - 28;
        y = 68;
      }
      geometry();
    }
    document.body.classList.toggle("video-popout-active", active);
    video.classList.toggle("is-video-popout", active);
    header.hidden = !active;
    grip.hidden = !active;
    syncBackdrop();
    if (active) {
      updateTitle();
      titleTimer = window.setInterval(updateTitle, 600);
    } else {
      window.clearInterval(titleTimer);
      titleTimer = 0;
    }
    ensureControls();
  }
  window.SiteVideoPopout = { isActive: () => active, toggle: () => setActive(!active) };
  function viewportChanged() {
    if (!eligible()) setActive(false);
    else if (active) geometry();
  }
  function init() {
    video = document.getElementById("bgndVideo");
    if (!video) return;
    initialized = true;
    wallpaper = document.createElement("div");
    wallpaper.id = "siteVideoWallpaper";
    wallpaper.setAttribute("aria-hidden", "true");
    video.before(wallpaper);
    header = document.createElement("div");
    header.className = "site-video-popout-header";
    header.hidden = true;
    title = document.createElement("span");
    title.className = "site-video-popout-title";
    updateTitle();
    header.append(title, newButton("site-video-restore"));
    grip = document.createElement("div");
    grip.className = "site-video-popout-grip";
    grip.setAttribute("aria-hidden", "true");
    grip.hidden = true;
    // Prevent native browser selection without intercepting Interact.js pointer events
    // or the restore button's focus and click behaviour.
    const preventHandleSelection = event => {
      if (active && event.button === 0 && !event.target.closest?.("button")) {
        event.preventDefault();
        const selection = window.getSelection();
        if (selection && Array.from({ length: selection.rangeCount }, (_, i) => selection.getRangeAt(i))
          .some(range => range.intersectsNode(video))) selection.removeAllRanges();
      }
    };
    header.addEventListener("mousedown", preventHandleSelection);
    grip.addEventListener("mousedown", preventHandleSelection);
    video.addEventListener("selectstart", event => {
      if (active) event.preventDefault();
    });
    video.addEventListener("dragstart", event => {
      if (active) event.preventDefault();
    });
    ensureControls();
    document.addEventListener("click", event => {
      if (!event.target.closest?.("[data-site-video-popout]")) return;
      event.preventDefault();
      setActive(!active);
    });
    if (typeof window.interact === "function") {
      window.interact(video).draggable({
        allowFrom: ".site-video-popout-header",
        ignoreFrom: "button",
        inertia: !reducedMotion.matches,
        listeners: { move(event) {
          if (!active) return;
          x += event.dx; y += event.dy; geometry();
        } }
      }).resizable({
        edges: { right: ".site-video-popout-grip", bottom: ".site-video-popout-grip" },
        inertia: false,
        listeners: {
          start() { resizeStart = width; },
          move(event) {
            if (!active) return;
            // Resize the 16:9 video area, excluding the fixed-height title bar.
            const fromWidth = event.rect.width - resizeStart;
            const fromHeight = (event.rect.height - ((resizeStart - border) / ratio + headerHeight + border)) * ratio;
            const delta = Math.abs(fromWidth) >= Math.abs(fromHeight) ? fromWidth : fromHeight;
            const limit = Math.max(1, Math.min(maxWidth(), innerWidth - edge - x, (innerHeight - edge - y - headerHeight - border) * ratio + border));
            width = clamp(resizeStart + delta, Math.min(300, maxWidth()), Math.max(Math.min(300, maxWidth()), limit));
            geometry();
          }
        }
      });
    }
    // Watch-party headers are recreated as room state changes.
    new MutationObserver(() => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => { queued = false; ensureControls(); });
    }).observe(document.body, { childList: true, subtree: true });
    new MutationObserver(viewportChanged).observe(root, { attributes: true, attributeFilter: ["class"] });
    window.addEventListener("resize", viewportChanged);
    desktop.addEventListener("change", viewportChanged);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();

(() => {
  "use strict";
  const root = document.documentElement;
  const selector = "#terminal,#guestBookWindow,#guestbookComments,#localPlaylistWindow,#blogWindow,#chatWindow,#chatWatchPartyPanel,.watch-party-visualizer-window,body.video-popout-active #bgndVideo";
  const eligible = () => !root.classList.contains("mobile-site");
  const byId = id => document.getElementById(id);
  const order = [];
  const keyFor = element => element.id === "guestbookComments" ? byId("guestBookWindow") || element : element;
  function group(element) {
    if (element.id !== "guestBookWindow") return [element];
    return [byId("guestbookComments"), element].filter(Boolean);
  }
  function raise(element) {
    if (!eligible() || !element?.isConnected || !element.matches(selector)) return;
    const key = keyFor(element);
    for (let i = order.length - 1; i >= 0; i--) {
      if (!order[i].isConnected || order[i] === key) order.splice(i, 1);
    }
    order.push(key);
    order.forEach((panel, i) => {
      group(panel).forEach((member, j) => {
        const value = String(120 + i * 2 + j);
        if (member.style.getPropertyValue("--desktop-window-layer") !== value) {
          member.style.setProperty("--desktop-window-layer", value);
        }
      });
    });
  }
  function visible(element) {
    if (!element || element.hidden || element.classList.contains("invisible") || element.classList.contains("jami-chat-hidden-by-visitor")) return false;
    if (element.id === "blogWindow" && !element.open) return false;
    const style = getComputedStyle(element);
    return style.display !== "none" && style.visibility !== "hidden";
  }
  function activate(event) {
    if (!eligible() || (event.type === "pointerdown" && event.button !== 0)) return;
    const panel = event.target.closest?.(selector);
    if (panel) raise(panel);
  }
  function launch(event) {
    if (!eligible()) return;
    if (event.detail === 0) activate(event);
    const button = event.target.closest?.("button");
    if (!button) return;
    const action = button.getAttribute("onclick");
    const id = {
      "showList()": "localPlaylistWindow",
      "showGuestBook()": "guestBookWindow",
      "toggleHomepageChat()": "chatWindow"
    }[action] || {
      blogTerminalButton: "blogWindow",
      chatWatchPartyButton: "chatWatchPartyPanel"
    }[button.id] || (button.hasAttribute("data-site-video-popout") ? "bgndVideo" : null);
    if (id) {
      requestAnimationFrame(() => {
        const panel = byId(id);
        if (panel?.matches(selector) && visible(panel)) raise(panel);
      });
    }
    if (button.matches("[data-watch-party-visualizer-add],[data-watch-party-visualizer-toggle]")) {
      const existing = new Set(document.querySelectorAll(".watch-party-visualizer-window"));
      requestAnimationFrame(() => {
        for (const panel of document.querySelectorAll(".watch-party-visualizer-window")) {
          if (!existing.has(panel) && visible(panel)) raise(panel);
        }
      });
    }
  }
  function init() {
    root.classList.add("desktop-window-focus");
    document.addEventListener("pointerdown", activate, {capture:true, passive:true});
    document.addEventListener("click", launch, true);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, {once:true});
  else init();
})();
