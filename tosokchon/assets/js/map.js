'use strict';

/* 카카오맵 약도. 불러오지 못하면 지도 자리를 숨기고 주소와 지도 링크만 남긴다. */
(() => {
  const box = document.querySelector('[data-map]');
  try {
    new daum.roughmap.Lander({
      timestamp: box.dataset.map,
      key: box.dataset.mapKey,
      mapWidth: String(Math.floor(box.clientWidth)),
      mapHeight: window.innerWidth < 760 ? '340' : '520',
    }).render();
  } catch {
    box.hidden = true;
  }
})();
