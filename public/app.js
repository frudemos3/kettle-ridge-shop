// Kettle Ridge, order online: the page logic.
const FREE_SHIPPING_OVER = 150;
const SHIPPING = 9.95;
const MAX_QTY = 10;

let products = [];
const cart = [];           // [{ sku, qty }]
const promo = { code: null, percent: 0 };
let submitting = false;

const $ = (sel) => document.querySelector(sel);
const money = (n) => (n < 0 ? '-$' : '$') + Math.abs(n).toFixed(2);
const product = (sku) => products.find((p) => p.sku === sku);

function stockText(p) {
  return p.stock > 0 ? 'In stock' : 'Back-ordered, ships ' + p.restockDate;
}

function renderProducts() {
  const box = $('#products');
  box.innerHTML = '';
  for (const p of products) {
    const card = document.createElement('article');
    card.className = 'card';
    card.dataset.sku = p.sku;
    card.innerHTML = `
      <img src="${p.image}" alt="${p.name}">
      <div class="name">${p.name}</div>
      <div class="price">${money(p.price)}</div>
      <div class="stock ${p.stock > 0 ? '' : 'back'}">${stockText(p)}</div>
      <button type="button" class="btn add">Add to cart</button>`;
    card.querySelector('.add').onclick = () => addToCart(p.sku);
    box.appendChild(card);
  }
}

function addToCart(sku) {
  const line = cart.find((l) => l.sku === sku);
  if (line) line.qty = Math.min(MAX_QTY, line.qty + 1);
  else cart.push({ sku, qty: 1 });
  $('#order-msg').textContent = '';
  render();
}

function removeLine(index) {
  cart.splice(index, 1);
  render();
}

function setQty(line, value) {
  const q = parseInt(value, 10);
  line.qty = Math.min(MAX_QTY, Math.max(1, isNaN(q) ? 1 : q));
  render();
}

function totals() {
  const subtotal = cart.reduce((s, l) => s + product(l.sku).price * l.qty, 0);
  const discount = Math.round(subtotal * promo.percent) / 100;
  const shipping = cart.length === 0 || subtotal > FREE_SHIPPING_OVER ? 0 : SHIPPING;
  return { subtotal, discount, shipping, total: subtotal - discount + shipping };
}

function renderCart() {
  const list = $('#cart');
  list.innerHTML = '';
  $('#cart-empty').hidden = cart.length > 0;
  for (let i = 0; i < cart.length; i++) {
    const line = cart[i];
    const p = product(line.sku);
    const li = document.createElement('li');
    li.className = 'line';
    li.dataset.sku = p.sku;
    li.innerHTML = `
      <div><div class="name">${p.name}</div><div class="delivery">${p.stock > 0 ? 'Ships tomorrow' : 'Back-ordered, ships ' + p.restockDate}</div></div>
      <div class="qty-box">
        <button type="button" class="btn small minus" aria-label="One less ${p.name}">-</button>
        <input class="qty" type="text" inputmode="numeric" value="${line.qty}" aria-label="Quantity of ${p.name}">
        <button type="button" class="btn small plus" aria-label="One more ${p.name}">+</button>
        <span class="note">1 to 10 per item</span>
      </div>
      <div class="line-total">${money(p.price * line.qty)}</div>
      <button type="button" class="btn small remove">Remove</button>`;
    li.querySelector('.minus').onclick = () => setQty(line, line.qty - 1);
    li.querySelector('.plus').onclick = () => setQty(line, line.qty + 1);
    li.querySelector('.qty').onchange = (e) => setQty(line, e.target.value);
    li.querySelector('.remove').onclick = () => removeLine(i);
    list.appendChild(li);
  }
}

function renderSummary() {
  const t = totals();
  $('#subtotal').textContent = money(t.subtotal);
  $('#discount').textContent = t.discount ? money(-t.discount) : '$0.00';
  $('#shipping').textContent = money(t.shipping);
  $('#total').textContent = money(t.total);
}

function render() {
  renderCart();
  renderSummary();
}

async function applyPromo() {
  const msg = $('#promo-msg');
  const code = $('#promo-code').value.trim().toUpperCase();
  if (!code) { msg.textContent = 'Type a code first.'; msg.className = 'msg bad'; return; }
  const r = await fetch('/api/promo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code }) });
  const res = await r.json();
  if (!r.ok) { msg.textContent = res.error; msg.className = 'msg bad'; return; }
  promo.code = code;
  promo.percent = res.percent;
  $('#apply-promo').disabled = true;
  msg.textContent = code + ' applied: ' + res.percent + '% off.';
  msg.className = 'msg good';
  renderSummary();
}

function customer() {
  const v = (id) => $('#' + id).value.trim();
  return { name: v('name'), email: v('email'), street: v('street'), city: v('city'), state: v('state'), zip: v('zip') };
}

async function placeOrder() {
  const msg = $('#order-msg');
  const c = customer();
  if (!cart.length) { msg.textContent = 'Your cart is empty.'; msg.className = 'msg bad'; return; }
  if (!c.name || !c.email || !c.street) { msg.textContent = 'Please fill in your name, email and street.'; msg.className = 'msg bad'; return; }
  if (submitting) return;
  submitting = true;
  const btn = $('#place-order');
  btn.disabled = true;
  btn.textContent = 'Placing order...';
  msg.textContent = '';
  try {
    const r = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: cart.map((l) => ({ sku: l.sku, qty: l.qty })), promo: promo.code, totals: totals(), customer: c }),
    });
    const res = await r.json();
    if (!r.ok) { msg.textContent = res.error; msg.className = 'msg bad'; return; }
    msg.textContent = 'Thanks, your order ' + res.orderId + ' is in.';
    msg.className = 'msg good';
    cart.length = 0;
    promo.code = null;
    promo.percent = 0;
    $('#apply-promo').disabled = false;
    $('#promo-code').value = '';
    $('#promo-msg').textContent = '';
    render();
  } finally {
    submitting = false;
    btn.disabled = false;
    btn.textContent = 'Place order';
  }
}

async function start() {
  products = await (await fetch('/api/products')).json();
  renderProducts();
  render();
  $('#apply-promo').onclick = applyPromo;
  $('#place-order').addEventListener('click', (e) => { e.preventDefault(); placeOrder(); });
  $('#checkout').addEventListener('submit', (e) => e.preventDefault());
}

start();
