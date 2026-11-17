(() => {
  const toggle = document.getElementById("toggle-enabled");
  if (!toggle) return;

  chrome.storage.local
    .get({ enabled: true })
    .then((data) => {
      toggle.checked = Boolean(data.enabled);
    })
    .catch(() => {
      toggle.checked = true;
    });

  toggle.addEventListener("change", () => {
    chrome.storage.local.set({ enabled: toggle.checked });
  });
})();
