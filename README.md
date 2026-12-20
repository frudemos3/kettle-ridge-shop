# Kettle Ridge, order online

A small demo store for Kettle Ridge, a made-up camping gear company. No database, no payment, no outside calls. Every name, order and email is made up.

## Start

    node server.js

Then open http://localhost:4173. Node only, no npm packages.

## Shop rules

1. Quantity 1 to 10 per item.
2. Shipping is $9.95, free when the subtotal before discount is over $150.
3. WINTER10 takes 10% off the subtotal, once per order.
4. A back-ordered item says "Back-ordered, ships Dec 19" on the card and in the cart.
5. Name, email and street are required. The order is refused with a message if one is empty.
6. One click on Place order makes one order. The confirmation reads "Thanks, your order W-50215 is in." Order numbers start at W-50215.

## API

- `GET /api/products`
- `POST /api/promo` with `{ "code": "..." }` answers `{ "percent": 10 }`
- `POST /api/orders` answers `{ "orderId": "W-50215" }` after a short pause
- `GET /api/orders` lists the orders

Orders are kept in memory and added to `data/orders.log`, one JSON line each.
