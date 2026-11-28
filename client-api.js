(() => {
  "use strict";
  const uuid = () => {
    if (crypto.randomUUID) return crypto.randomUUID();
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 15) | 64;
    bytes[8] = (bytes[8] & 63) | 128;
    const s = Array.from(bytes, n => n.toString(16).padStart(2, "0")).join("");
    return [s.slice(0,8),s.slice(8,12),s.slice(12,16),s.slice(16,20),s.slice(20)].join("-");
  };
  function endpoint() {
    return String(window.AQUABEAT_ENDPOINT || "").trim();
  }
  function configured() {
    return /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(endpoint());
  }
  function failure(code) {
    return Object.assign(new Error(code), {code});
  }
  function read(parameters) {
    return new Promise((resolve, reject) => {
      if (!configured()) return reject(failure("UNCONFIGURED"));
      const callback = "aqua_" + uuid().replace(/-/g, "");
      const url = new URL(endpoint());
      Object.entries({...parameters, callback}).forEach(([key,value]) => url.searchParams.set(key,value));
      const el = document.createElement("script");
      function finish(err, value) {
        clearTimeout(timer);
        el.remove();
        delete window[callback];
        if (err) reject(err);
        else resolve(value);
      }
      const timer = setTimeout(() => finish(failure("TIMEOUT")), 18000);
      window[callback] = data => data.ok ? finish(null,data) : finish(failure(data.code || "SERVER"));
      el.onerror = () => finish(failure("NETWORK"));
      el.src = url.href;
      document.head.appendChild(el);
    });
  }
  async function submit(kind, fields) {
    if (!configured()) throw failure("UNCONFIGURED");
    const id = fields.id;
    if (!id) throw failure("INVALID");
    // Opaque POST cannot confirm a write. Check its receipt via a public read
    // containing only the random request ID. Never put contacts in a URL.
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 16000);
    try {
      await fetch(endpoint(), {
        method:"POST", mode:"no-cors", credentials:"omit", redirect:"follow",
        body:new URLSearchParams({...fields,kind}), signal:controller.signal
      });
    } catch (_) {
      // A redirect or timeout may happen after the row was committed.
    } finally {
      clearTimeout(timer);
    }
    for (let n = 0; n < 3; n++) {
      const result = await read({action:"receipt",kind,id});
      if (result.registered) return result;
      if (n < 2) await new Promise(resolve => setTimeout(resolve, 1000 * (n+1)));
    }
    throw failure("UNCONFIRMED");
  }
  window.AquaAPI = Object.freeze({
    configured, newId:uuid, listReviews:() => read({action:"reviews"}),
    submitReview:fields => submit("review",fields),
    submitOrder:fields => submit("order",fields)
  });
})();
