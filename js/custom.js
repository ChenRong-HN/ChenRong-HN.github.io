/*!
 * custom.js - 站内交互增强
 * 1) 代码块复制按钮（含语言角标）
 * 2) 正文图片点击放大（fancybox）
 * 3) 文章阅读进度条
 * 不依赖任何外部库，失败时静默降级。
 */
(function () {
  'use strict';

  var doc = document;

  /* ------------------------------------------------------------------ */
  /* 1. 代码块复制按钮                                                    */
  /* ------------------------------------------------------------------ */

  function codeText(figure) {
    var lines = figure.querySelectorAll('td.code pre .line, pre .line');
    if (lines.length) {
      var arr = [];
      for (var i = 0; i < lines.length; i++) arr.push(lines[i].textContent);
      return arr.join('\n');
    }
    var pre = figure.querySelector('td.code pre') || figure.querySelector('pre');
    return pre ? pre.textContent : '';
  }

  function langOf(figure) {
    var cls = (figure.className || '').split(/\s+/);
    for (var i = 0; i < cls.length; i++) {
      if (cls[i] && cls[i] !== 'highlight') return cls[i];
    }
    return 'code';
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      var ta = doc.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:-1000px;opacity:0';
      doc.body.appendChild(ta);
      ta.select();
      try {
        doc.execCommand('copy') ? resolve() : reject();
      } catch (e) {
        reject(e);
      } finally {
        doc.body.removeChild(ta);
      }
    });
  }

  function initCopyButtons(root) {
    var figures = root.querySelectorAll('figure.highlight');
    for (var i = 0; i < figures.length; i++) {
      (function (figure) {
        if (figure.querySelector('.code-copy-btn')) return;
        figure.classList.add('has-copy-btn');

        var bar = doc.createElement('div');
        bar.className = 'code-toolbar';

        var lang = doc.createElement('span');
        lang.className = 'code-lang';
        lang.textContent = langOf(figure);
        bar.appendChild(lang);

        var btn = doc.createElement('button');
        btn.type = 'button';
        btn.className = 'code-copy-btn';
        btn.setAttribute('aria-label', '复制代码');
        btn.textContent = '复制';
        bar.appendChild(btn);

        figure.insertBefore(bar, figure.firstChild);

        btn.addEventListener('click', function () {
          var text = codeText(figure);
          copyText(text).then(function () {
            btn.textContent = '已复制';
            btn.classList.add('is-done');
            setTimeout(function () {
              btn.textContent = '复制';
              btn.classList.remove('is-done');
            }, 1800);
          }).catch(function () {
            btn.textContent = '复制失败';
            setTimeout(function () { btn.textContent = '复制'; }, 1800);
          });
        });
        // 阻止点击按钮时触发代码块的其它事件
        btn.addEventListener('mousedown', function (e) { e.stopPropagation(); });
      })(figures[i]);
    }
  }

  /* ------------------------------------------------------------------ */
  /* 2. 图片点击放大                                                      */
  /* ------------------------------------------------------------------ */

  // 这些容器里的图片属于卡片/图标，套上灯箱会破坏原有布局，先打上排除标记
  var NO_FANCYBOX_ZONE = '.sites-wrap, .friends, .ghcard, .link-card, .tag-plugin, .tabs, .folding';

  function markExcludedImages(body) {
    var imgs = body.querySelectorAll('img');
    for (var i = 0; i < imgs.length; i++) {
      var img = imgs[i];
      var rect = img.getBoundingClientRect();
      var tooSmall = rect.width > 0 && rect.width < 60;
      if (img.classList.contains('no-fancybox')) continue;
      if (tooSmall || (img.closest && img.closest(NO_FANCYBOX_ZONE))) {
        img.classList.add('no-fancybox');
      }
    }
  }

  function initFancybox(attempt) {
    var body = doc.getElementById('post-body');
    if (!body) return;
    if (!body.querySelector('img')) return;

    // volantis 的主题脚本以顶层 const 暴露 VolantisFancyBox（全局词法绑定，
    // 不是 window 的属性），因此这里用 typeof 直接探测标识符。
    if (typeof VolantisFancyBox !== 'undefined') {
      try {
        markExcludedImages(body);
        VolantisFancyBox.groupBind('#post-body img:not(.no-fancybox)', 'post-gallery');
      } catch (e) {
        /* 静默降级：不影响阅读 */
      }
      return;
    }
    // 主题脚本尚未就绪时轮询等待（最多约 8 秒）
    if (attempt < 80) {
      setTimeout(function () { initFancybox(attempt + 1); }, 100);
    }
  }

  /* ------------------------------------------------------------------ */
  /* 3. 阅读进度条                                                        */
  /* ------------------------------------------------------------------ */

  function initProgress() {
    var body = doc.getElementById('post-body');
    if (!body) return;
    // 内容不足一屏时没必要显示进度条（如 404、短页面）
    if (body.offsetHeight < window.innerHeight * 1.2) return;

    var bar = doc.createElement('div');
    bar.className = 'reading-progress';
    bar.innerHTML = '<span></span>';
    doc.body.appendChild(bar);
    var fill = bar.firstChild;

    var ticking = false;

    function update() {
      ticking = false;
      var rect = body.getBoundingClientRect();
      var total = body.offsetHeight - window.innerHeight * 0.6;
      var passed = -rect.top;
      var ratio = total > 0 ? passed / total : 0;
      if (ratio < 0) ratio = 0;
      if (ratio > 1) ratio = 1;
      fill.style.transform = 'scaleX(' + ratio + ')';
      if (ratio >= 1) bar.classList.add('is-complete');
      else bar.classList.remove('is-complete');
    }

    function onScroll() {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(update);
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    update();
  }

  /* ------------------------------------------------------------------ */
  /* 启动                                                                */
  /* ------------------------------------------------------------------ */

  function boot() {
    initCopyButtons(doc);
    initFancybox(0);
    initProgress();
    initServiceWorker();
  }

  /* ------------------------------------------------------------------ */
  /* 4. PWA：注册 Service Worker（页面加载完成后再注册，不影响首屏）        */
  /* ------------------------------------------------------------------ */

  function initServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    // 本地预览（file:// 或 localhost 端口调试）时也允许注册，便于验证
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('/sw.js').catch(function () {
        /* 注册失败不提示，不影响正常浏览 */
      });
    });
  }

  if (doc.readyState === 'loading') {
    doc.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
