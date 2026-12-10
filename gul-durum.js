'use strict';
/* Okuma arkadaşı (gül) – DURUM ARAYÜZÜ.
   Görsel taraf (gul.js) sadece bu arayüzü kullanır:
     window.okuyucuGul.getState()  -> { buyume: 0..1, soluk: 0..1 }
     window.okuyucuGul.onChange(fn) -> durum değişince fn() çağrılır
   Şimdilik SAHTE sabit değerler var. Büyüme mantığı (okuma süresi, seri, kayıt, yedek)
   bu dosyada gerçek hesapla değiştirilecek; arayüz aynı kalmalı. */
(function () {
  const subs = [];
  let state = { buyume: 0.6, soluk: 0 };
  window.okuyucuGul = {
    getState() { return { buyume: state.buyume, soluk: state.soluk }; },
    onChange(fn) { subs.push(fn); },
    /* sahte değer / mantık tarafı durumu güncellerken kullanır */
    _set(s) { state = { buyume: Math.max(0, Math.min(1, s.buyume)), soluk: Math.max(0, Math.min(1, s.soluk)) }; subs.forEach(f => { try { f(); } catch (e) {} }); }
  };
})();
