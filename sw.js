/*!
 * sw.js - Service Worker（离线兜底，不做激进缓存）
 *
 * 策略：本站所有请求走「网络优先」，只有网络失败时才回退到缓存。
 * 这样站点更新后会立刻生效，不会出现「页面是新的、样式是旧的」错配；
 * 断网时仍能打开最近访问过的页面。
 * 修改 VERSION 可在激活时清理旧缓存。
 */
'use strict';

var VERSION = 'v1';
var CACHE = 'cr-offline-' + VERSION;

self.addEventListener('install', function () {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        if (key !== CACHE) return caches.delete(key);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;

  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  // 只处理本站资源；统计接口（abacus）、giscus、头像等第三方一律直连
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(req).then(function (res) {
      if (res && res.status === 200 && res.type === 'basic') {
        var copy = res.clone();
        caches.open(CACHE).then(function (cache) { cache.put(req, copy); });
      }
      return res;
    }).catch(function () {
      return caches.match(req).then(function (hit) {
        if (hit) return hit;
        // 导航请求兜底到首页，避免离线时白屏
        if (req.mode === 'navigate') return caches.match('/');
        return Response.error();
      });
    })
  );
});
