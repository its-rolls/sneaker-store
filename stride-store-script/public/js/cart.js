// The cart is saved in the browser, so it works before the customer logs in.
const CART_KEY = "stride_cart";
const COUPON_KEY = "stride_coupon";
const MAX_QTY = 10;

function read(key, fallback) {
    try {
        return JSON.parse(localStorage.getItem(key)) ?? fallback;
    } catch (error) {
        return fallback;
    }
}

function save(items) {
    localStorage.setItem(CART_KEY, JSON.stringify(items));
    window.dispatchEvent(new CustomEvent("cart:change"));
}

export function getCart() {
    return read(CART_KEY, []);
}

export function cartCount() {
    return getCart().reduce((sum, item) => sum + item.qty, 0);
}

export function addToCart(productId, size, qty = 1) {
    const items = getCart();
    const existing = items.find((item) => item.productId === productId && item.size === size);

    if (existing) {
        existing.qty = Math.min(existing.qty + qty, MAX_QTY);
    } else {
        items.push({ productId, size, qty: Math.min(qty, MAX_QTY) });
    }

    save(items);
}

export function setQty(productId, size, qty) {
    let items = getCart();

    if (qty <= 0) {
        items = items.filter((item) => !(item.productId === productId && item.size === size));
    } else {
        const item = items.find((entry) => entry.productId === productId && entry.size === size);
        if (item) item.qty = Math.min(qty, MAX_QTY);
    }

    save(items);
}

// After the server checks the cart, keep only what it accepted.
export function replaceCart(lines) {
    save(lines.map((line) => ({ productId: line.productId, size: line.size, qty: line.qty })));
}

export function clearCart() {
    save([]);
    localStorage.removeItem(COUPON_KEY);
}

export function getCoupon() {
    return read(COUPON_KEY, "");
}

export function setCoupon(code) {
    if (code) {
        localStorage.setItem(COUPON_KEY, JSON.stringify(code));
    } else {
        localStorage.removeItem(COUPON_KEY);
    }
}
