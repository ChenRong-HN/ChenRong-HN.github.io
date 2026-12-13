/*!
 * bsz.js - 站点访问统计（自托管实现）
 * 兼容原版不蒜子（busuanzi）的 DOM 约定，填充以下节点：
 *   #busuanzi_value_site_pv   站点总访问量
 *   #busuanzi_value_site_uv   站点访客数
 *   #busuanzi_value_page_pv   当前页面阅读量
 * 数据存储使用 abacus.jasoncameron.dev（免注册计数 API），
 * 避免官方 busuanzi.ibruce.info 在部分网络下不可达的问题。
 * 所有请求均带超时与失败降级，不会阻塞页面渲染。
 */
(function () {
  'use strict';

  var BASE = 'https://abacus.jasoncameron.dev';
  var NS = 'chenrong-blog';
  var TIMEOUT = 6000;
  var UV_TTL = 12 * 60 * 60 * 1000; // 12 小时内同一访客不重复计数

  function hash(str) {
    var h = 5381;
    for (var i = 0; i < str.length; i++) {
      h = ((h << 5) + h + str.charCodeAt(i)) | 0;
    }
    return (h >>> 0).toString(36);
  }

  function normalize(pathname) {
    var p = String(pathname || '/').replace(/index\.html$/i, '');
    p = p.replace(/\/+$/, '');
    return p || '/';
  }

  function request(kind, key) {
    if (typeof fetch !== 'function') return Promise.resolve(null);
    var opts = { cache: 'no-store', credentials: 'omit', mode: 'cors' };
    var controller = null;
    var timer = null;
    if (typeof AbortController === 'function') {
      controller = new AbortController();
      opts.signal = controller.signal;
      timer = setTimeout(function () { controller.abort(); }, TIMEOUT);
    }
    return fetch(BASE + '/' + kind + '/' + NS + '/' + key, opts)
      .then(function (res) {
        if (timer) clearTimeout(timer);
        if (!res.ok) throw new Error('http ' + res.status);
        return res.json();
      })
      .then(function (data) {
        if (data && typeof data.value === 'number') return data.value;
        return null;
      })
      .catch(function () {
        if (timer) clearTimeout(timer);
        return null;
      });
  }

  function format(value) {
    if (typeof value !== 'number' || isNaN(value)) return null;
    if (value >= 100000) return (value / 1000).toFixed(0) + 'k';
    if (value >= 1000) return (value / 1000).toFixed(1) + 'k';
    return String(value);
  }

  function paint(id, value) {
    // 主题在侧栏 webinfo 与页脚各放了一份站点访问量节点（id 重复），
    // 因此这里用属性选择器一次取出所有同 id 节点一起填充。
    var nodes = document.querySelectorAll('[id="' + id + '"]');
    if (!nodes.length) return;
    var text = format(value);
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (text === null) {
        // 请求失败：隐藏整个统计行，避免页面出现「—」或一直转圈
        var row = el.closest ? el.closest('.item') : null;
        if (row) row.style.display = 'none';
        else if (el.parentNode && el.parentNode.style) el.parentNode.style.display = 'none';
        continue;
      }
      el.textContent = text;
    }
  }

  var storage = {
    get: function (key) {
      try { return window.localStorage.getItem(key); } catch (e) { return null; }
    },
    set: function (key, val) {
      try { window.localStorage.setItem(key, val); } catch (e) { /* ignore */ }
    }
  };

  function run() {
    var pagePath = normalize(window.location.pathname);

    // 1. 站点总访问量：每次页面浏览 +1
    request('hit', 'site-pv').then(function (v) {
      paint('busuanzi_value_site_pv', v);
    });

    // 2. 站点访客数：同一访客 12 小时内只计一次
    var stampKey = 'cr-uv-stamp';
    var cachedKey = 'cr-uv-value';
    var last = parseInt(storage.get(stampKey) || '0', 10) || 0;
    var now = Date.now();
    if (now - last > UV_TTL) {
      request('hit', 'site-uv').then(function (v) {
        if (v !== null) {
          storage.set(stampKey, String(now));
          storage.set(cachedKey, String(v));
        }
        paint('busuanzi_value_site_uv', v !== null ? v : parseInt(storage.get(cachedKey) || '', 10));
      });
    } else {
      var cached = parseInt(storage.get(cachedKey) || '', 10);
      if (!isNaN(cached)) paint('busuanzi_value_site_uv', cached);
      request('get', 'site-uv').then(function (v) {
        paint('busuanzi_value_site_uv', v !== null ? v : cached);
      });
    }

    // 3. 单篇阅读量：仅文章页存在该节点
    if (document.getElementById('busuanzi_value_page_pv')) {
      request('hit', 'page-' + hash(pagePath)).then(function (v) {
        paint('busuanzi_value_page_pv', v);
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', run, { once: true });
  } else {
    run();
  }
})();
