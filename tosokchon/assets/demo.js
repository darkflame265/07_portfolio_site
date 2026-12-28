'use strict';

/* GitHub Pages 시연용. 서버가 없으므로 저장이 필요한 동작을 화면 이동이나 안내로 바꾼다. 입력값은 어디로도 보내지 않는다. */
(() => {
  const { root, home } = document.documentElement.dataset; // 버전 첫 화면, 현재 로그인 상태의 첫 화면
  const NOTICE = '시연용 화면이라 저장되지 않습니다.';
  const go = (url) => { location.href = url; };

  document.addEventListener('submit', (event) => {
    const form = event.target;
    const action = event.submitter?.getAttribute('formaction') || form.getAttribute('action') || '';
    const is = (text) => action.includes(text);
    if (form.id === 'search') return;                          // 상품검색은 아래에서 걸러 보여준다
    if (is('push_cart') || is('update_cart')) return;          // shop.js 가 아래 fetch 로 처리한다
    event.preventDefault();
    event.stopImmediatePropagation();
    if (is('login_proc')) return go(`${root}m/`);
    if (is('logout')) return go(root);
    if (/\/order(\/|$)/.test(action)) return go(`${home}TocPay/order_form/`);
    if (is('TocPay/order_form')) return go(`${home}TocPay/order_done/`);
    if (is('TocMember/my_order')) return go(`${home}TocMember/my_order/result/`);
    alert(NOTICE);
  }, true);

  const realFetch = window.fetch.bind(window);
  window.fetch = async (url, options = {}) => {
    const json = (data) => new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json' } });
    const path = String(url);
    if (path.includes('push_cart')) return json({ result: 'success', message: '시연용 화면이라 실제로 담기지는 않습니다. 장바구니에서 예시 상품을 볼 수 있습니다.', count: 2 });
    if (path.includes('idChk')) return json({ valid: true, message: '시연용 화면에서는 확인하지 않습니다.' });
    if (path.includes('update_cart')) {
      const quantity = Number(options.body.get('p_ea'));
      const form = document.querySelector(`[data-qty] input[name=p_num][value="${options.body.get('p_num')}"]`).form;
      const price = Number(form.closest('.cart-line').querySelector('.cart-name small').textContent.replace(/\D/g, ''));
      return json({ quantity, lineTotalWon: price * quantity });
    }
    return realFetch(url, options);
  };

  /* 상품검색: 전체상품 화면에서 이름으로 거른다 */
  document.addEventListener('DOMContentLoaded', () => {
    const keyword = (new URLSearchParams(location.search).get('searchValue') || '').trim();
    const list = document.querySelector('.cards.is-list');
    if (!keyword || !list) return;
    const items = [...list.children];
    const found = items.filter((item) => !item.querySelector('.is-sold') && item.querySelector('.card-name').textContent.toLowerCase().includes(keyword.toLowerCase()));
    items.forEach((item) => { item.hidden = !found.includes(item); });
    document.querySelector('.page-title').textContent = `‘${keyword}’ 검색 결과`;
    document.querySelector('.count b').textContent = found.length;
    document.querySelector('#searchValue').value = keyword;
    document.querySelector('.sort')?.remove();
  });
})();
