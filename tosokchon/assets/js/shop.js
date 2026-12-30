'use strict';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const won = (value) => value.toLocaleString('ko-KR');

/* 검색과 모바일 메뉴 */
const toggles = $$('[data-toggle]');
const setOpen = (button, open) => {
  $('#' + button.dataset.toggle).classList.toggle('is-open', open);
  button.setAttribute('aria-expanded', open);
};
toggles.forEach((button) => button.addEventListener('click', () => {
  const open = button.getAttribute('aria-expanded') !== 'true';
  toggles.forEach((other) => setOpen(other, other === button && open));
  if (open && button.dataset.toggle === 'search') $('#searchValue').focus();
}));
document.addEventListener('keydown', (event) => {
  const opened = toggles.find((button) => button.getAttribute('aria-expanded') === 'true');
  if (event.key === 'Escape' && opened) {
    setOpen(opened, false);
    opened.focus();
  }
});
document.addEventListener('click', (event) => {
  if (!event.target.closest('.header')) toggles.forEach((button) => setOpen(button, false));
});

/* 홈 배너: 자동 재생 없이 직접 넘긴다 */
const slider = $('[data-slider]');
if (slider) {
  const slides = $$('.slide', slider);
  let index = 0;
  const go = (step) => {
    slides[index].classList.remove('is-active');
    index = (index + step + slides.length) % slides.length;
    slides[index].classList.add('is-active');
    $('[data-slider-now]', slider).textContent = String(index + 1).padStart(2, '0');
  };
  $$('[data-slider-step]', slider).forEach((button) => button.addEventListener('click', () => go(Number(button.dataset.sliderStep))));
  let startX = null;
  slider.addEventListener('touchstart', (event) => { startX = event.touches[0].clientX; }, { passive: true });
  slider.addEventListener('touchend', (event) => {
    const distance = event.changedTouches[0].clientX - startX;
    if (Math.abs(distance) > 50) go(distance < 0 ? 1 : -1);
  });
}

/* 상품 상세: 수량, 금액, 담기 */
const cartForm = $('[data-cart-form]');
if (cartForm) {
  const input = $('#p_ea');
  const total = $('[data-total]', cartForm);
  const refresh = () => {
    total.textContent = input.validity.valid ? won(input.valueAsNumber * Number(total.dataset.price)) : '-';
  };
  input.addEventListener('input', refresh);
  $$('[data-step]', cartForm).forEach((button) => button.addEventListener('click', () => {
    const next = (input.valueAsNumber || 0) + Number(button.dataset.step);
    input.value = Math.min(Number(input.max), Math.max(1, next));
    refresh();
  }));

  const dialog = $('[data-cart-dialog]');
  $('[data-close]', dialog).addEventListener('click', () => dialog.close());
  cartForm.addEventListener('submit', async (event) => {
    if (event.submitter?.hasAttribute('data-buy-now')) return;
    event.preventDefault();
    const message = $('#cart-dialog-text');
    try {
      const response = await fetch(cartForm.action, {
        method: 'POST',
        body: new FormData(cartForm),
        headers: { 'X-Requested-With': 'XMLHttpRequest' },
      });
      if (!response.ok) throw new Error(String(response.status));
      const data = await response.json();
      message.textContent = data.message;
      const badge = $('[data-cart-count]');
      badge.textContent = data.count;
      badge.hidden = data.count === 0;
    } catch {
      message.textContent = '장바구니에 담지 못했습니다. 화면을 새로고침한 뒤 다시 시도해 주세요.';
    }
    dialog.showModal();
  });
}

/* 장바구니: 선택한 제품 합계 */
const cart = $('[data-cart]');
if (cart) {
  const checks = $$('.check', cart);
  const refresh = () => {
    const selected = checks.filter((check) => check.checked);
    const subtotal = selected.reduce((sum, check) => sum + Number(check.dataset.line), 0);
    const fee = selected.length ? Number(cart.dataset.shipping) : 0;
    $('[data-subtotal]').textContent = won(subtotal);
    $('[data-fee]').textContent = won(fee);
    $('[data-grand]').textContent = won(subtotal + fee);
    $('[data-order]').disabled = selected.length === 0;
  };
  checks.forEach((check) => check.addEventListener('change', refresh));
  refresh();

  /* 수량: 누르면 바로 저장한다. 요청은 차례대로 보내 마지막 수량이 남게 한다 */
  let saving = Promise.resolve();
  const order = $('#order');
  $$('[data-qty]', cart).forEach((form) => {
    const input = form.elements.p_ea;
    const line = form.closest('.cart-line');
    const minus = $('[data-step="-1"]', form);
    const plus = $('[data-step="1"]', form);
    let saved = input.valueAsNumber;
    let timer;

    const mark = () => {
      minus.disabled = input.valueAsNumber <= 1;
      plus.disabled = input.valueAsNumber >= Number(input.max);
    };
    const save = () => {
      clearTimeout(timer);
      timer = undefined;
      const quantity = input.valueAsNumber;
      if (quantity === saved) return;
      const body = new FormData(form);
      saving = saving.then(async () => {
        try {
          const response = await fetch(form.action, { method: 'POST', body, headers: { 'X-Requested-With': 'XMLHttpRequest' } });
          if (!response.ok) throw new Error(String(response.status));
          const data = await response.json();
          saved = data.quantity;
          $('.cart-total', line).textContent = won(data.lineTotalWon) + '원';
          $('.check', line).dataset.line = data.lineTotalWon;
          $('[data-cart-error]').hidden = true;
        } catch {
          input.value = saved;
          $('[data-cart-error]').hidden = false;
        }
        mark();
        refresh();
      });
    };
    const change = (value) => {
      input.value = Math.min(Number(input.max), Math.max(1, Math.floor(value) || saved));
      mark();
      clearTimeout(timer);
      timer = setTimeout(save, 250);
    };

    $$('[data-step]', form).forEach((button) => button.addEventListener('click', () => change(input.valueAsNumber + Number(button.dataset.step))));
    input.addEventListener('change', () => change(input.valueAsNumber));
    form.addEventListener('submit', (event) => { event.preventDefault(); change(input.valueAsNumber); });
    order.addEventListener('submit', () => { if (timer !== undefined) save(); }, true);
  });

  /* 저장 중에 구매를 누르면 저장이 끝난 뒤 넘어간다 */
  order.addEventListener('submit', (event) => {
    event.preventDefault();
    saving.then(() => { if ($('[data-cart-error]').hidden) order.submit(); });
  });
}

/* 입력 오류가 있으면 안내로 이동 */
$('[data-form-alert]')?.focus();

/* 우편번호 검색: 버튼을 누를 때만 카카오 우편번호 서비스를 불러온다 */
const POSTCODE_URL = 'https://t1.kakaocdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js';
const loadPostcode = () => new Promise((resolve, reject) => {
  if (window.daum?.Postcode) return resolve();
  const script = document.createElement('script');
  script.src = POSTCODE_URL;
  script.onload = resolve;
  script.onerror = reject;
  document.head.append(script);
});
$$('[data-postcode]').forEach((button) => button.addEventListener('click', async () => {
  const prefix = button.closest('[data-address]').dataset.address;
  const input = (name) => document.getElementById(prefix + name);
  try {
    await loadPostcode();
    new daum.Postcode({
      oncomplete: (data) => {
        input('zip').value = data.zonecode;
        input('road_adres').value = data.roadAddress || data.autoRoadAddress;
        input('jibun_adres').value = data.jibunAddress || data.autoJibunAddress;
        input('detail_adres').focus();
      },
    }).open();
  } catch {
    alert('우편번호 검색을 불러오지 못했습니다. 주소를 직접 입력해 주세요.');
  }
}));

/* 비밀번호 보기. 제출할 때는 다시 가려서 브라우저의 비밀번호 저장이 정상으로 동작하게 한다 */
$$('[data-reveal]').forEach((button) => {
  const input = document.getElementById(button.getAttribute('aria-controls'));
  const show = (visible) => {
    input.type = visible ? 'text' : 'password';
    button.setAttribute('aria-pressed', visible);
  };
  button.addEventListener('click', () => show(input.type === 'password'));
  input.form.addEventListener('submit', () => show(false));
});

/* 로그인: 아이디만 이 브라우저에 저장한다 */
const login = $('[data-login]');
if (login) {
  const id = $('#m_id');
  const save = $('[data-save-id]');
  const saved = localStorage.getItem('savedId');
  if (saved) {
    save.checked = true;
    id.value ||= saved;
  }
  login.addEventListener('submit', () => {
    if (save.checked) localStorage.setItem('savedId', id.value);
    else localStorage.removeItem('savedId');
  });
}

/* 회원가입: 아이디 형식과 비밀번호 일치 확인 */
const join = $('[data-join]');
if (join) {
  const id = $('#m_id');
  const hint = $('#m_id-hint');
  id.addEventListener('change', async () => {
    const body = new FormData();
    body.set('m_id', id.value);
    const token = $('input[type=hidden]', join);
    body.set(token.name, token.value);
    try {
      const response = await fetch(id.dataset.checkUrl, { method: 'POST', body, headers: { 'X-Requested-With': 'XMLHttpRequest' } });
      if (!response.ok) return;
      const data = await response.json();
      hint.textContent = data.message;
      hint.classList.toggle('is-ok', data.valid);
      hint.classList.toggle('is-bad', !data.valid);
    } catch { /* 제출할 때 서버가 다시 검사한다 */ }
  });
  const password = $('#m_pwd');
  const repeat = $('#rem_pwd');
  const match = () => repeat.setCustomValidity(repeat.value && repeat.value !== password.value ? '비밀번호가 서로 다릅니다.' : '');
  password.addEventListener('input', match);
  repeat.addEventListener('input', match);
}

/* 보안문자 새로 받기 */
$('[data-captcha-new]')?.addEventListener('click', () => {
  const image = $('[data-captcha]');
  image.src = image.src.split('?')[0] + '?' + Date.now();
});

/* 주문서 */
const checkout = $('[data-checkout]');
if (checkout) {
  const input = (name) => checkout.elements[name];
  $('[data-same]').addEventListener('change', (event) => {
    if (!event.target.checked) return;
    input('rcv_name').value = input('om_name').value;
    ['hp1', 'hp2', 'hp3', 'tel1', 'tel2', 'tel3', 'zip', 'road_adres', 'jibun_adres', 'detail_adres']
      .forEach((name) => { input('rcv_' + name).value = input('om_' + name).value; });
  });
  const bank = $('[data-bank]');
  const refresh = () => {
    const isBank = input('pay_type').value === '무통장입금';
    bank.hidden = !isBank;
    input('depositor').required = isBank;
  };
  $$('[name=pay_type]', checkout).forEach((radio) => radio.addEventListener('change', refresh));
  refresh();

  /* 작성하는 동안 접속을 유지한다. 6시간 동안 아무것도 입력하지 않으면 그만둔다 */
  const MINUTE = 60000;
  let lastInput = Date.now();
  let lastCheck = Date.now();
  const keep = async () => {
    if (Date.now() - lastInput > 360 * MINUTE) return;
    lastCheck = Date.now();
    try {
      const response = await fetch(checkout.dataset.keepUrl, { headers: { 'X-Requested-With': 'XMLHttpRequest' } });
      if (response.ok) $('[data-expired]').hidden = (await response.json()).alive;
    } catch { /* 인터넷이 잠시 끊긴 경우. 다음에 다시 확인한다 */ }
  };
  checkout.addEventListener('input', () => { lastInput = Date.now(); });
  setInterval(keep, 10 * MINUTE);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && Date.now() - lastCheck > 10 * MINUTE) keep();
  });
}

/* 포인트 사용: 표시용 계산이며 서버가 다시 계산한다 */
const pointToggle = $('[data-point-toggle]');
if (pointToggle) {
  const payable = $('[data-payable]');
  const earn = $('[data-earn]');
  const rest = $('[data-point-rest]');
  pointToggle.addEventListener('change', () => {
    const used = pointToggle.checked ? Number(pointToggle.dataset.pointToggle) : 0;
    const base = Number(payable.dataset.base) - used;
    payable.textContent = won(base + Number(payable.dataset.fee));
    earn.textContent = won(Math.floor((base * Number(earn.dataset.earn)) / 100));
    $('[data-point-used]').textContent = won(used);
    rest.textContent = won(Number(rest.dataset.pointRest) - used);
  });
}

/* 회원정보수정: 비밀번호를 바꿀 때만 새 비밀번호 칸을 연다 */
const changePassword = $('[data-change-password]');
if (changePassword) {
  const box = $('[data-new-password]');
  const refresh = () => {
    box.hidden = !changePassword.checked;
    $$('input', box).forEach((input) => { input.required = changePassword.checked; });
  };
  changePassword.addEventListener('change', refresh);
  refresh();
}

/* 되돌릴 수 없는 동작 확인 */
$$('[data-confirm]').forEach((form) => form.addEventListener('submit', (event) => {
  if (!confirm(form.dataset.confirm)) event.preventDefault();
}));
