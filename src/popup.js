(() => {
  const ext = globalThis.browser ?? globalThis.chrome;
  const REQUIRED_ORIGINS = ["https://x.com/*", "https://twitter.com/*"];

  const toggle = document.getElementById("toggle-enabled");
  const banner = document.getElementById("permission-banner");
  const permissionText = document.getElementById("permission-text");
  const grantBtn = document.getElementById("grant-permission");

  if (toggle) {
    ext.storage.local
      .get({ enabled: true })
      .then((data) => {
        toggle.checked = Boolean(data.enabled);
      })
      .catch(() => {
        toggle.checked = true;
      });

    toggle.addEventListener("change", () => {
      ext.storage.local.set({ enabled: toggle.checked });
    });
  }

  async function refreshPermissionState() {
    if (!banner || !ext.permissions?.contains) return;
    try {
      const granted = await ext.permissions.contains({ origins: REQUIRED_ORIGINS });
      banner.hidden = Boolean(granted);
    } catch {
      banner.hidden = true;
    }
  }

  if (grantBtn && ext.permissions?.request) {
    grantBtn.addEventListener("click", async () => {
      try {
        const granted = await ext.permissions.request({ origins: REQUIRED_ORIGINS });
        if (granted) {
          if (permissionText) {
            permissionText.textContent = "許可されました。開いている X タブを再読み込みしてください。";
          }
          grantBtn.hidden = true;
        }
      } catch {
        // Ignore if user dismissed or browser rejected the request
      }
    });
  }

  refreshPermissionState();
})();
