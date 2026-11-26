(() => {
  const ext = globalThis.browser ?? globalThis.chrome;
  const MESSAGE_SOURCE = "__X_ALG_BLOCKER__";
  const STORAGE_MIRROR_KEY = "__x_alg_blocker_enabled__";

  function syncEnabledToPage(enabled) {
    const value = Boolean(enabled);
    try {
      window.localStorage.setItem(STORAGE_MIRROR_KEY, value ? "1" : "0");
    } catch {
      // Ignore storage access errors
    }
    window.postMessage(
      {
        source: MESSAGE_SOURCE,
        type: "SET_ENABLED",
        enabled: value
      },
      window.location.origin
    );
  }

  ext.storage.local
    .get({ enabled: true })
    .then((data) => {
      syncEnabledToPage(data.enabled);
    })
    .catch(() => {
      syncEnabledToPage(true);
    });

  ext.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "local" || !changes.enabled) return;
    syncEnabledToPage(changes.enabled.newValue);
  });
})();
