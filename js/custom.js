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
    initCodeFold();
    initCitation();
    initMobileCatBar();
    initHoverPrefetch();
    initCoverHint();
    initServiceWorker();
  }

  /* ------------------------------------------------------------------ */
  /* 5. 代码块折叠：超过 40 行的代码默认收起                             */
  /* ------------------------------------------------------------------ */

  function initCodeFold() {
    var figures = doc.querySelectorAll('figure.highlight');
    for (var i = 0; i < figures.length; i++) {
      (function (figure) {
        if (figure.querySelector('.code-fold-btn')) return;
        var lines = figure.querySelectorAll('td.code pre .line, pre .line');
        var total = lines.length;
        if (total <= 40) return;

        // 折叠靠一层 div 裁切；直接在 <table> 上设 max-height 会留出大块空白
        var table = figure.querySelector('table');
        if (!table) return;
        var viewport = doc.createElement('div');
        viewport.className = 'code-viewport';
        table.parentNode.insertBefore(viewport, table);
        viewport.appendChild(table);

        figure.classList.add('is-collapsed');

        var btn = doc.createElement('button');
        btn.type = 'button';
        btn.className = 'code-fold-btn';
        btn.textContent = '展开全部 ' + total + ' 行';
        figure.appendChild(btn);

        btn.addEventListener('click', function () {
          var collapsed = figure.classList.toggle('is-collapsed');
          btn.textContent = collapsed ? '展开全部 ' + total + ' 行' : '收起代码';
        });
      })(figures[i]);
    }
  }

  /* ------------------------------------------------------------------ */
  /* 6. 引用本文：复制 Markdown 链接 / 规范引用                          */
  /* ------------------------------------------------------------------ */

  function citeInfo() {
    var title = (doc.title || '').replace(/\s*-\s*[^-]*$/, '').trim();
    var url = location.href.split('#')[0];
    var dateEl = doc.querySelector('.new-meta-item.date p');
    var dateText = dateEl ? dateEl.textContent.replace(/^发布于：/, '').trim() : '';
    return { title: title, url: url, date: dateText };
  }

  function initCitation() {
    // 只有文章页才加：独立页/404 没有 .new-meta-item.date，页脚里也有一个同名的
    // .copyright，会在 404 左下角冒出两个按钮。
    if (!doc.querySelector('.new-meta-item.date')) return;
    var copy = doc.querySelector('.footer > .copyright');
    // 站点页脚（<footer class="footer">）里也有 .copyright，独立页上会误命中
    if (!copy || copy.closest('footer') || copy.querySelector('.cite-bar')) return;
    var info = citeInfo();

    var bar = doc.createElement('div');
    bar.className = 'cite-bar';

    var btnMd = doc.createElement('button');
    btnMd.type = 'button';
    btnMd.className = 'cite-bar__btn';
    btnMd.innerHTML = '<i class="fa-solid fa-link"></i>复制引用链接';

    var btnCite = doc.createElement('button');
    btnCite.type = 'button';
    btnCite.className = 'cite-bar__btn';
    btnCite.innerHTML = '<i class="fa-solid fa-quote-right"></i>复制规范引用';

    function flash(btn, text) {
      var old = btn.innerHTML;
      btn.classList.add('is-done');
      btn.textContent = text;
      setTimeout(function () {
        btn.classList.remove('is-done');
        btn.innerHTML = old;
      }, 1800);
    }

    btnMd.addEventListener('click', function () {
      copyText('[' + info.title + '](' + info.url + ')').then(function () {
        flash(btnMd, '已复制');
      }).catch(function () { flash(btnMd, '复制失败'); });
    });

    btnCite.addEventListener('click', function () {
      var text = 'ChenRong. ' + info.title + '[EB/OL]. ' + info.url +
        (info.date ? ', ' + info.date : '') + '.';
      copyText(text).then(function () {
        flash(btnCite, '已复制');
      }).catch(function () { flash(btnCite, '复制失败'); });
    });

    bar.appendChild(btnMd);
    bar.appendChild(btnCite);
    copy.appendChild(bar);
  }

  /* ------------------------------------------------------------------ */
  /* 7. 手机端分类快捷条：从侧栏分类部件复制一份到列表顶部               */
  /* ------------------------------------------------------------------ */

  function initMobileCatBar() {
    if (window.innerWidth > 768) return;
    if (doc.querySelector('.mobile-cat-bar')) return;

    var source = doc.querySelector('#l_side .widget.category .content');
    var main = doc.getElementById('l_main');
    if (!source || !main) return;

    var links = source.querySelectorAll('a');
    if (!links.length) return;

    var bar = doc.createElement('div');
    bar.className = 'mobile-cat-bar';

    var title = doc.createElement('div');
    title.className = 'mobile-cat-bar__title';
    title.innerHTML = '<i class="fa-solid fa-folder-open"></i>文章分类';

    var track = doc.createElement('div');
    track.className = 'mobile-cat-bar__track';

    for (var i = 0; i < links.length; i++) {
      var chip = doc.createElement('a');
      chip.className = 'mobile-cat-bar__chip';
      chip.href = links[i].getAttribute('href');
      chip.textContent = links[i].textContent.trim();
      track.appendChild(chip);
    }

    bar.appendChild(title);
    bar.appendChild(track);
    main.parentNode.insertBefore(bar, main);
  }

  /* ------------------------------------------------------------------ */
  /* 8. 悬停预取：只对用户真正指向的链接预热，替代整页预取               */
  /* ------------------------------------------------------------------ */

  function initHoverPrefetch() {
    if (!('requestIdleCallback' in window) && !window.Promise) return;
    var seen = {};
    var timer = null;
    var pending = null;

    function prefetch(href) {
      if (!href || seen[href]) return;
      seen[href] = 1;
      var link = doc.createElement('link');
      link.rel = 'prefetch';
      link.href = href;
      doc.head.appendChild(link);
    }

    doc.addEventListener('mouseover', function (e) {
      var a = e.target.closest ? e.target.closest('a') : null;
      if (!a || a.target === '_blank') return;
      var href = a.getAttribute('href');
      if (!href || href.charAt(0) === '#' || /^(mailto|tel|javascript):/.test(href)) return;
      if (a.host && a.host !== location.host) return;
      if (pending === href) return;
      pending = href;
      clearTimeout(timer);
      timer = setTimeout(function () { prefetch(a.href); }, 120);
    }, { passive: true });
  }

  /* ------------------------------------------------------------------ */
  /* 9. 封面下滑提示：告诉访客下面还有内容                               */
  /* ------------------------------------------------------------------ */

  function initCoverHint() {
    var cover = doc.querySelector('.cover-wrapper');
    if (!cover || cover.querySelector('.cover-scroll-hint')) return;
    var body = cover.querySelector('.cover-body') || cover;
    var main = doc.getElementById('l_main');
    if (!main) return;

    var hint = doc.createElement('a');
    hint.className = 'cover-scroll-hint';
    hint.href = '#l_main';
    hint.setAttribute('aria-label', '向下浏览文章');
    hint.innerHTML = '<i class="fa-solid fa-chevron-down"></i>';
    hint.addEventListener('click', function (e) {
      e.preventDefault();
      var top = main.getBoundingClientRect().top + window.pageYOffset - 64;
      window.scrollTo({ top: top, behavior: 'smooth' });
    });
    body.appendChild(hint);
  }

  /* ------------------------------------------------------------------ */
  /* 10. PWA：注册 Service Worker（页面加载完成后再注册，不影响首屏）       */
  /* ------------------------------------------------------------------ */

  function initServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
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
