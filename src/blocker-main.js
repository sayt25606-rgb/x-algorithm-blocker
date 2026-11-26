(() => {
  if (window.__X_ALG_BLOCKER_INSTALLED__) return;
  window.__X_ALG_BLOCKER_INSTALLED__ = true;

  // Internal code-only toggle (not exposed in popup UI).
  // Set to true to strip variables.seenTweetIds from HomeTimeline requests.
  const STRIP_SEEN_TWEET_IDS = false;

  const MESSAGE_SOURCE = "__X_ALG_BLOCKER__";
  const STORAGE_MIRROR_KEY = "__x_alg_blocker_enabled__";

  const BLOCKED_PATH_RE =
    /\/i\/api\/1\.1\/(flow\/timeline|flow\/viewer|graphql\/viewer_context|graphql\/user_flow|graphql\/app_context|graphql\/error_log|graphql\/ces\/p2|jot\/client_event|jot\/external_referer|jot\/error_log|promoted_content\/log)(\.json)?(\?|$)/i;

  const PAYLOAD_TELEMETRY_RE =
    /(?:^|&)log=.*?(?:%22client_event%22|"client_event"|%22client_network_request_event%22|"client_network_request_event")/;

  function readCachedEnabled() {
    try {
      return window.localStorage.getItem(STORAGE_MIRROR_KEY) !== "0";
    } catch {
      return true;
    }
  }

  let isEnabled = readCachedEnabled();

  window.addEventListener("message", (event) => {
    if (event.source !== window) return;
    if (event.origin !== window.location.origin) return;
    const data = event.data;
    if (!data || data.source !== MESSAGE_SOURCE || data.type !== "SET_ENABLED") return;
    isEnabled = Boolean(data.enabled);
    try {
      window.localStorage.setItem(STORAGE_MIRROR_KEY, isEnabled ? "1" : "0");
    } catch {
      // Ignore storage access errors
    }
  });

  function normalizeBodyString(body) {
    if (typeof body === "string") return body;
    if (body instanceof URLSearchParams) return body.toString();
    return null;
  }

  function shouldBlock(url, bodyStr) {
    if (!isEnabled) return false;
    if (BLOCKED_PATH_RE.test(url)) return true;
    if (bodyStr && url.includes("/i/api/") && PAYLOAD_TELEMETRY_RE.test(bodyStr)) return true;
    return false;
  }

  function buildDummyResponse(url, bodyStr) {
    if (/\/promoted_content\/log(\.json)?(\?|$)/i.test(url)) {
      return { body: "{}", contentType: "application/json" };
    }
    if (/\/graphql\/ces\/p2(\?|$)/i.test(url)) {
      let totalEvents = 0;
      if (bodyStr) {
        try {
          const parsed = JSON.parse(bodyStr);
          if (Array.isArray(parsed && parsed.events)) {
            totalEvents = parsed.events.length;
          }
        } catch {
          totalEvents = 0;
        }
      }
      return {
        body: JSON.stringify({
          totalEvents,
          eventsFailed: 0,
          shouldRetry: false,
          retryAfterMs: null,
          eventsFailedSequenceNumbers: null,
          message: null
        }),
        contentType: "application/json"
      };
    }
    return { body: "", contentType: "application/json" };
  }

  function rewriteHomeTimelineUrl(rawUrl) {
    try {
      const u = new URL(rawUrl, window.location.href);
      const varsRaw = u.searchParams.get("variables");
      if (!varsRaw) return rawUrl;
      const vars = JSON.parse(varsRaw);
      if (vars && Array.isArray(vars.seenTweetIds) && vars.seenTweetIds.length > 0) {
        vars.seenTweetIds = [];
        u.searchParams.set("variables", JSON.stringify(vars));
        return u.toString();
      }
    } catch {
      // Ignore malformed variables
    }
    return rawUrl;
  }

  function rewriteHomeTimelineBody(body) {
    if (typeof body !== "string") return body;
    try {
      const parsed = JSON.parse(body);
      if (parsed && parsed.variables && Array.isArray(parsed.variables.seenTweetIds) && parsed.variables.seenTweetIds.length > 0) {
        parsed.variables.seenTweetIds = [];
        return JSON.stringify(parsed);
      }
    } catch {
      // Ignore malformed JSON
    }
    return body;
  }

  function resolveAbsoluteUrl(rawUrl) {
    try {
      return new URL(rawUrl, window.location.href).toString();
    } catch {
      return rawUrl;
    }
  }

  // 1. Hook window.fetch
  const origFetch = window.fetch;
  if (typeof origFetch === "function") {
    window.fetch = function (input, init) {
      let url =
        typeof input === "string"
          ? input
          : input instanceof URL
            ? input.href
            : (input && input.url) || "";
      let body = init && init.body !== undefined ? init.body : undefined;
      const bodyStr = normalizeBodyString(body);

      if (shouldBlock(url, bodyStr)) {
        const dummy = buildDummyResponse(url, bodyStr);
        return Promise.resolve(
          new Response(dummy.body, {
            status: 200,
            statusText: "OK",
            headers: { "content-type": dummy.contentType }
          })
        );
      }

      if (isEnabled && STRIP_SEEN_TWEET_IDS && url.includes("/HomeTimeline")) {
        if (typeof input === "string") {
          input = rewriteHomeTimelineUrl(input);
        }
        if (init && typeof init.body === "string") {
          init = { ...init, body: rewriteHomeTimelineBody(init.body) };
        }
      }

      return origFetch.call(this, input, init);
    };
  }

  // 2. Hook XMLHttpRequest
  const origOpen = XMLHttpRequest.prototype.open;
  const origSend = XMLHttpRequest.prototype.send;

  XMLHttpRequest.prototype.open = function (method, url) {
    let targetUrl = String(url || "");
    if (isEnabled && STRIP_SEEN_TWEET_IDS && targetUrl.includes("/HomeTimeline")) {
      targetUrl = rewriteHomeTimelineUrl(targetUrl);
      arguments[1] = targetUrl;
    }
    this.__xabUrl = targetUrl;
    return origOpen.apply(this, arguments);
  };

  XMLHttpRequest.prototype.send = function (body) {
    const url = this.__xabUrl || "";
    const bodyStr = normalizeBodyString(body);

    if (shouldBlock(url, bodyStr)) {
      const dummy = buildDummyResponse(url, bodyStr);
      const responseUrl = resolveAbsoluteUrl(url);
      setTimeout(() => {
        try {
          Object.defineProperty(this, "readyState", { configurable: true, value: 4 });
          Object.defineProperty(this, "status", { configurable: true, value: 200 });
          Object.defineProperty(this, "statusText", { configurable: true, value: "OK" });
          Object.defineProperty(this, "responseURL", { configurable: true, value: responseUrl });
          Object.defineProperty(this, "responseText", { configurable: true, value: dummy.body });
          Object.defineProperty(this, "response", { configurable: true, value: dummy.body });
          this.getAllResponseHeaders = () => `content-type: ${dummy.contentType}\r\n`;
          this.getResponseHeader = (name) =>
            String(name).toLowerCase() === "content-type" ? dummy.contentType : null;
          this.dispatchEvent(new Event("readystatechange"));
          this.dispatchEvent(new Event("load"));
          this.dispatchEvent(new Event("loadend"));
        } catch {
          // Ignore if XHR instance was aborted or frozen
        }
      }, 0);
      return;
    }

    if (isEnabled && STRIP_SEEN_TWEET_IDS && url.includes("/HomeTimeline") && typeof body === "string") {
      body = rewriteHomeTimelineBody(body);
      return origSend.call(this, body);
    }

    return origSend.apply(this, arguments);
  };

  // 3. Hook navigator.sendBeacon
  if (typeof navigator.sendBeacon === "function") {
    const origBeacon = navigator.sendBeacon.bind(navigator);
    navigator.sendBeacon = function (url, data) {
      const targetUrl = String(url || "");
      const bodyStr = normalizeBodyString(data);
      if (shouldBlock(targetUrl, bodyStr)) {
        return true;
      }
      return origBeacon(url, data);
    };
  }
})();
