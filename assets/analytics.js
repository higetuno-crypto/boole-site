// GA4: ページ表示と、予約・電話・Instagram・地図リンクのクリックを計測する。
(() => {
  const ID = 'G-7WPYJKDRH3';
  // 手元での確認やコピーされたページのアクセスを本番データに混ぜない。
  if (location.hostname !== 'higetuno-crypto.github.io') return;

  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { dataLayer.push(arguments); };
  gtag('js', new Date());
  gtag('config', ID);

  const s = document.createElement('script');
  s.async = true;
  s.src = 'https://www.googletagmanager.com/gtag/js?id=' + ID;
  document.head.append(s);

  const eventName = (a) => {
    if (a.protocol === 'tel:') return 'phone_click';
    if (a.hostname === 'beauty.hotpepper.jp') return 'reserve_click';
    if (a.hostname === 'www.instagram.com') return 'instagram_click';
    if (a.hostname === 'www.google.com' && a.pathname.startsWith('/maps')) return 'map_click';
  };
  const track = (e) => {
    if (e.type === 'auxclick' && e.button !== 1) return; // 中クリック（別タブで開く）だけ拾う
    const a = e.target.closest?.('a[href]');
    const name = a && eventName(a);
    if (name) gtag('event', name, { link_url: a.href, link_text: a.textContent.trim().slice(0, 100) });
  };
  addEventListener('click', track, true);
  addEventListener('auxclick', track, true);
})();
