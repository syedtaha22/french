// One button for three theme settings: system, light and dark. This file is loaded in the head,
// so the setting is applied before the page is first painted. The key is shared with the blog.
(() => {
  const STORAGE_KEY = "theme";
  const NEXT = { system: "light", light: "dark", dark: "system" };
  const root = document.documentElement;
  const system = window.matchMedia("(prefers-color-scheme: dark)");

  function apply(setting) {
    root.dataset.themeSetting = setting;
    root.dataset.theme = setting === "system" ? (system.matches ? "dark" : "light") : setting;
  }

  /** Applies a setting with the page fading from the old colors to the new ones. */
  function fadeTo(setting) {
    const swap = () => {
      root.classList.add("theme-switching");
      apply(setting);
      void document.body.offsetWidth; // apply the new colors while transitions are off
      root.classList.remove("theme-switching");
    };
    if (document.startViewTransition) document.startViewTransition(swap);
    else swap();
  }

  let stored = null;
  try {
    stored = localStorage.getItem(STORAGE_KEY);
  } catch {}
  apply(stored || "system");

  system.addEventListener("change", () => {
    if (root.dataset.themeSetting === "system") fadeTo("system");
  });

  document.addEventListener("DOMContentLoaded", () => {
    document.querySelector(".theme-toggle")?.addEventListener("click", () => {
      const next = NEXT[root.dataset.themeSetting] ?? "light";
      try {
        localStorage.setItem(STORAGE_KEY, next);
      } catch {}
      fadeTo(next);
    });
  });
})();
