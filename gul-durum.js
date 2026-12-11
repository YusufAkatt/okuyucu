'use strict';
/* Okuma arkadaşı (gül) – DURUM ARAYÜZÜ.
   Görsel taraf (gul.js) sadece bu arayüzü kullanır:
     window.okuyucuGul.getState()  -> { buyume: 0..1, soluk: 0..1, tasma: 0..sınırsız, dk: toplam okunan dakika }
     window.okuyucuGul.onChange(fn) -> durum değişince fn() çağrılır
   Değerleri app.js'teki gulCompute() hesaplar (okuma süresi + seri) ve _set ile buraya iter. */
(function () {
  const subs = [];
  let state = { buyume: 0, soluk: 0, tasma: 0, dk: 0 };
  window.okuyucuGul = {
    getState() { return { buyume: state.buyume, soluk: state.soluk, tasma: state.tasma, dk: state.dk }; },
    onChange(fn) { subs.push(fn); },
    /* sahte değer / mantık tarafı durumu güncellerken kullanır */
    _set(s) { state = { buyume: Math.max(0, Math.min(1, s.buyume)), soluk: Math.max(0, Math.min(1, s.soluk)), tasma: Math.max(0, s.tasma || 0), dk: Math.max(0, s.dk || 0) }; subs.forEach(f => { try { f(); } catch (e) {} }); }
  };
})();
