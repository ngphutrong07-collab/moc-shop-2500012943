import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";
import {
  getFirestore,
  collection,
  addDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyAZIO65Ml8zR3BuNrTdDLvsdRUVPebLfqE",
  authDomain: "moc-shop-2500012943-173a0.firebaseapp.com",
  projectId: "moc-shop-2500012943-173a0",
  storageBucket: "moc-shop-2500012943-173a0.firebasestorage.app",
  messagingSenderId: "857527633540",
  appId: "1:857527633540:web:40a4f237caa5b00f95e4d1",
  measurementId: "G-40BE5F37YE"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const CART_STORAGE_KEY = "ehe_coffee_cart";
const SHIPPING_FEE = 25000;
const FREESHIP_THRESHOLD = 300000;

let activeCategory = "Tất cả";
let cart = loadCart();
let toastTimer = null;

// Các phần tử DOM
const productGrid = document.getElementById("product-grid");
const filterButtons = document.querySelectorAll(".filter-btn");
const cartCountEl = document.getElementById("cart-count");
const openCartBtn = document.getElementById("open-cart-btn");
const closeCartBtn = document.getElementById("close-cart-btn");
const cartDrawer = document.getElementById("cart-drawer");
const cartBackdrop = document.getElementById("cart-backdrop");
const cartItemsEl = document.getElementById("cart-items");
const freeshipHintEl = document.getElementById("freeship-hint");
const cartSummaryEl = document.getElementById("cart-summary");
const subtotalEl = document.getElementById("subtotal-amount");
const shippingEl = document.getElementById("shipping-amount");
const totalEl = document.getElementById("total-amount");
const checkoutForm = document.getElementById("checkout-form");
const submitOrderBtn = checkoutForm.querySelector('button[type="submit"]');
const formErrorEl = document.getElementById("form-error");
const orderSuccessEl = document.getElementById("order-success");
const orderCodeEl = document.getElementById("order-code");
const continueShoppingBtn = document.getElementById("continue-shopping-btn");
const toastEl = document.getElementById("toast");

function formatVND(amount) {
  return `${amount.toLocaleString("vi-VN")}đ`;
}

function loadCart() {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveCart() {
  localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
}

function showToast(message) {
  toastEl.textContent = message;
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.hidden = true;
  }, 2200);
}

function renderProducts() {
  const list =
    activeCategory === "Tất cả"
      ? PRODUCTS
      : PRODUCTS.filter((item) => item.category === activeCategory);

  productGrid.innerHTML = list
    .map(
      (product) => `
      <article class="product-card">
        <div class="product-visual" style="background-color: ${product.bgColor};">
          <span class="product-emoji" aria-hidden="true">${product.emoji}</span>
          <span class="product-category-tag">${product.category}</span>
        </div>
        <div class="product-body">
          <h3 class="product-title">${product.name}</h3>
          <p class="product-desc">${product.description}</p>
          <div class="product-footer">
            <span class="product-price">${formatVND(product.price)}</span>
            <button type="button" class="add-btn" data-add-id="${product.id}">
              Thêm vào giỏ
            </button>
          </div>
        </div>
      </article>
    `
    )
    .join("");
}

function addToCart(productId) {
  const product = PRODUCTS.find((p) => p.id === productId);
  if (!product) return;

  const existing = cart.find((item) => item.id === productId);
  if (existing) {
    existing.qty += 1;
  } else {
    cart.push({ id: productId, qty: 1 });
  }

  saveCart();
  renderCart();
  showToast(`Đã thêm "${product.name}" vào giỏ`);
}

function updateQuantity(productId, delta) {
  const item = cart.find((entry) => entry.id === productId);
  if (!item) return;

  item.qty += delta;
  if (item.qty <= 0) {
    cart = cart.filter((entry) => entry.id !== productId);
  }

  saveCart();
  renderCart();
}

function removeFromCart(productId) {
  cart = cart.filter((entry) => entry.id !== productId);
  saveCart();
  renderCart();
}

function getCartDetails() {
  return cart
    .map((entry) => {
      const product = PRODUCTS.find((p) => p.id === entry.id);
      if (!product) return null;
      return { ...product, qty: entry.qty };
    })
    .filter(Boolean);
}

function renderCart() {
  const detailedItems = getCartDetails();
  const totalCount = detailedItems.reduce((sum, item) => sum + item.qty, 0);
  cartCountEl.textContent = String(totalCount);

  if (detailedItems.length === 0) {
    freeshipHintEl.hidden = true;
    cartItemsEl.innerHTML = `
      <div class="cart-empty">
        <p>Giỏ hàng của bạn đang trống.</p>
        <p>Hãy chọn cà phê hạt hoặc dụng cụ pha chế nhé!</p>
      </div>
    `;
    cartSummaryEl.hidden = true;
    checkoutForm.hidden = true;
    return;
  }

  orderSuccessEl.hidden = true;

  const subtotal = detailedItems.reduce((sum, item) => sum + item.price * item.qty, 0);
  const shipping = subtotal >= FREESHIP_THRESHOLD ? 0 : SHIPPING_FEE;
  const total = subtotal + shipping;

  freeshipHintEl.hidden = false;
  if (shipping === 0) {
    freeshipHintEl.textContent = "Đơn hàng của bạn đã được miễn phí giao hàng!";
  } else {
    const remaining = FREESHIP_THRESHOLD - subtotal;
    freeshipHintEl.textContent = `Mua thêm ${formatVND(remaining)} để được miễn phí giao hàng.`;
  }

  cartItemsEl.innerHTML = detailedItems
    .map(
      (item) => `
      <div class="cart-item">
        <div class="cart-item-thumb" style="background-color: ${item.bgColor};" aria-hidden="true">
          ${item.emoji}
        </div>
        <div class="cart-item-info">
          <div class="cart-item-name">${item.name}</div>
          <div class="cart-item-price">${formatVND(item.price)} × ${item.qty}</div>
        </div>
        <div class="cart-item-actions">
          <button type="button" class="qty-btn" data-qty-id="${item.id}" data-delta="-1" aria-label="Giảm số lượng">−</button>
          <span class="qty-value">${item.qty}</span>
          <button type="button" class="qty-btn" data-qty-id="${item.id}" data-delta="1" aria-label="Tăng số lượng">+</button>
          <button type="button" class="remove-btn" data-remove-id="${item.id}">Xóa</button>
        </div>
      </div>
    `
    )
    .join("");

  subtotalEl.textContent = formatVND(subtotal);
  shippingEl.textContent = shipping === 0 ? "Miễn phí (0đ)" : formatVND(shipping);
  totalEl.textContent = formatVND(total);

  cartSummaryEl.hidden = false;
  checkoutForm.hidden = false;
}

function openCart() {
  orderSuccessEl.hidden = true;
  renderCart();
  cartDrawer.hidden = false;
  cartBackdrop.hidden = false;
}

function closeCart() {
  cartDrawer.hidden = true;
  cartBackdrop.hidden = true;
}

function generateOrderCode() {
  const num = Math.floor(100000 + Math.random() * 900000);
  return `EHE-${num}`;
}

// Sự kiện lọc sản phẩm
filterButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    filterButtons.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    activeCategory = btn.dataset.category;
    renderProducts();
  });
});

// Sự kiện thêm vào giỏ
productGrid.addEventListener("click", (event) => {
  const btn = event.target.closest("[data-add-id]");
  if (!btn) return;
  addToCart(btn.dataset.addId);
});

// Sự kiện tăng/giảm/xóa trong giỏ
cartItemsEl.addEventListener("click", (event) => {
  const qtyBtn = event.target.closest("[data-qty-id]");
  if (qtyBtn) {
    updateQuantity(qtyBtn.dataset.qtyId, Number(qtyBtn.dataset.delta));
    return;
  }

  const removeBtn = event.target.closest("[data-remove-id]");
  if (removeBtn) {
    removeFromCart(removeBtn.dataset.removeId);
  }
});

openCartBtn.addEventListener("click", openCart);
closeCartBtn.addEventListener("click", closeCart);
cartBackdrop.addEventListener("click", closeCart);
continueShoppingBtn.addEventListener("click", closeCart);

// Xử lý đặt hàng COD và lưu lên Cloud Firestore
checkoutForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  formErrorEl.hidden = true;

  const name = document.getElementById("customer-name").value.trim();
  const phone = document.getElementById("customer-phone").value.trim();
  const address = document.getElementById("customer-address").value.trim();
  const note = document.getElementById("customer-note").value.trim();
  const consent = document.getElementById("consent-check").checked;

  if (!name) {
    formErrorEl.textContent = "Vui lòng nhập họ tên người nhận.";
    formErrorEl.hidden = false;
    return;
  }

  const digitsOnly = phone.replace(/\s+/g, "");
  if (!/^0\d{8,10}$/.test(digitsOnly)) {
    formErrorEl.textContent = "Vui lòng nhập số điện thoại hợp lệ (bắt đầu bằng số 0, gồm 9–11 chữ số).";
    formErrorEl.hidden = false;
    return;
  }

  if (!address) {
    formErrorEl.textContent = "Vui lòng nhập địa chỉ giao hàng.";
    formErrorEl.hidden = false;
    return;
  }

  if (!consent) {
    formErrorEl.textContent = "Vui lòng tick ô đồng ý cho cửa hàng dùng thông tin này để giao hàng.";
    formErrorEl.hidden = false;
    return;
  }

  const detailedItems = getCartDetails();
  if (detailedItems.length === 0) {
    formErrorEl.textContent = "Giỏ hàng đang trống, vui lòng chọn sản phẩm trước khi đặt hàng.";
    formErrorEl.hidden = false;
    return;
  }

  const subtotal = detailedItems.reduce((sum, item) => sum + item.price * item.qty, 0);
  const shipping = subtotal >= FREESHIP_THRESHOLD ? 0 : SHIPPING_FEE;
  const total = subtotal + shipping;
  const code = generateOrderCode();

  submitOrderBtn.disabled = true;
  submitOrderBtn.textContent = "Đang gửi đơn hàng...";

  try {
    await addDoc(collection(db, "donhang"), {
      orderCode: code,
      customer: {
        name,
        phone: digitsOnly,
        address,
        note
      },
      items: detailedItems.map((item) => ({
        id: item.id,
        name: item.name,
        price: item.price,
        qty: item.qty
      })),
      subtotal,
      shipping,
      total,
      paymentMethod: "COD",
      consent: true,
      createdAt: serverTimestamp()
    });

    cart = [];
    saveCart();
    checkoutForm.reset();
    renderCart();

    cartItemsEl.innerHTML = "";
    freeshipHintEl.hidden = true;
    orderCodeEl.textContent = code;
    orderSuccessEl.hidden = false;
  } catch (err) {
    console.error("Lỗi lưu đơn hàng Firestore:", err);
    formErrorEl.textContent = "Không thể gửi đơn hàng lúc này. Vui lòng kiểm tra kết nối mạng và thử lại.";
    formErrorEl.hidden = false;
  } finally {
    submitOrderBtn.disabled = false;
    submitOrderBtn.textContent = "Đặt hàng (COD)";
  }
});

// Khởi tạo giao diện ban đầu
renderProducts();
renderCart();
