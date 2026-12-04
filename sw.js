/* Mầm Khoa Học – service worker: ưu tiên mạng (luôn lấy bản mới), mất mạng thì dùng bản đã lưu. */
const C = "mkh-v1";
self.addEventListener("install", e => { self.skipWaiting(); });
self.addEventListener("activate", e => { e.waitUntil(self.clients.claim()); });
self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  // MathJax (vẽ công thức) từ máy chủ ngoài: tải 1 lần rồi giữ lại, lần sau mở web không cần mạng vẫn vẽ được công thức
  if (r.method === "GET" && /(^|\.)(jsdelivr\.net|unpkg\.com|cdnjs\.cloudflare\.com)$/.test(u.hostname) && /mathjax/i.test(u.pathname)) {
    e.respondWith(caches.open(C).then(c => c.match(r).then(m => m || fetch(r).then(res => { if (res.ok || res.type === "opaque") c.put(r, res.clone()); return res; }))));
    return;
  }
  if (r.method !== "GET" || u.origin !== location.origin) return; // không can thiệp việc gửi kết quả về Google
  e.respondWith(fetch(r).then(res => { if (res.ok) { const cp = res.clone(); caches.open(C).then(c => c.put(r, cp)); } return res; })
    .catch(() => caches.match(r, { ignoreSearch: true }).then(m => m || caches.match("index.html"))));
});
