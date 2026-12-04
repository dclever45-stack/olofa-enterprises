(function () {
  const state = {
    products: [],
    category: 'All',
    sort: 'featured',
    search: '',
    currency: localStorage.getItem('olofa_currency') || 'USD',
    bag: JSON.parse(localStorage.getItem('olofa_bag') || '[]'),
    activeProduct: null
  };

  // DOM Elements
  const productGrid = document.getElementById('productGrid');
  const categoryFilters = document.getElementById('categoryFilters');
  const sortSelect = document.getElementById('sortSelect');
  const searchToggleBtn = document.getElementById('searchToggleBtn');
  const searchDrawer = document.getElementById('searchDrawer');
  const searchInput = document.getElementById('searchInput');
  const clearSearchBtn = document.getElementById('clearSearchBtn');
  const currencyButtons = document.querySelectorAll('.currency-btn');
  const bagCountEl = document.getElementById('bagCount');
  const openBagBtn = document.getElementById('openBagBtn');
  const closeBagBtn = document.getElementById('closeBagBtn');
  const bagBackdrop = document.getElementById('bagBackdrop');
  const bagItemsEl = document.getElementById('bagItems');
  const bagSubtotalEl = document.getElementById('bagSubtotal');
  const bagFooterEl = document.getElementById('bagFooter');
  const productModal = document.getElementById('productModal');
  const closeModalBtn = document.getElementById('closeModalBtn');
  const modalAddBtn = document.getElementById('modalAddBtn');
  const mobileMenuBtn = document.getElementById('mobileMenuBtn');
  const mobileNav = document.getElementById('mobileNav');
  const toastEl = document.getElementById('toast');

  document.getElementById('yearNow').textContent = new Date().getFullYear();

  // Set default appointment min date to today
  const apptDateInput = document.getElementById('apptDate');
  if (apptDateInput) {
    const todayIso = new Date().toISOString().split('T')[0];
    apptDateInput.min = todayIso;
    apptDateInput.value = todayIso;
  }

  function formatMoney(usd, ngn) {
    if (state.currency === 'NGN') {
      return '₦' + Number(ngn).toLocaleString('en-NG');
    }
    return '$' + Number(usd).toLocaleString('en-US');
  }

  function showToast(message) {
    toastEl.textContent = message;
    toastEl.classList.add('show');
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => {
      toastEl.classList.remove('show');
    }, 3200);
  }

  function saveBag() {
    localStorage.setItem('olofa_bag', JSON.stringify(state.bag));
  }

  function updateCurrencyUI() {
    currencyButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.currency === state.currency);
    });
    renderProducts();
    renderBag();
    if (state.activeProduct && productModal.classList.contains('open')) {
      document.getElementById('modalPrice').textContent = formatMoney(
        state.activeProduct.priceUsd,
        state.activeProduct.priceNgn
      );
    }
  }

  function getFilteredProducts() {
    let list = state.products.slice();

    if (state.category !== 'All') {
      list = list.filter((p) => p.category === state.category);
    }

    if (state.search.trim()) {
      const q = state.search.trim().toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.subtitle.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q)
      );
    }

    if (state.sort === 'price-asc') {
      list.sort((a, b) => a.priceUsd - b.priceUsd);
    } else if (state.sort === 'price-desc') {
      list.sort((a, b) => b.priceUsd - a.priceUsd);
    } else {
      list.sort((a, b) => Number(b.featured) - Number(a.featured));
    }

    return list;
  }

  function renderProducts() {
    const items = getFilteredProducts();
    if (!items.length) {
      productGrid.innerHTML =
        '<p style="grid-column:1/-1;text-align:center;padding:3rem 0;color:#5a5248;">No pieces match your current selection. Clear your search or select another category.</p>';
      return;
    }

    productGrid.innerHTML = items
      .map(
        (p) => `
      <article class="product-card" data-id="${p.id}">
        <div class="product-media" data-quick="${p.id}">
          <img src="${p.image}" alt="${p.name}" loading="lazy" />
          ${p.badge ? `<span class="product-badge">${p.badge}</span>` : ''}
        </div>
        <div class="product-body">
          <span class="product-cat">${p.category}</span>
          <h3 class="product-title">${p.name}</h3>
          <p class="product-sub">${p.subtitle}</p>
          <div class="product-price-row">
            <span class="product-price">${formatMoney(p.priceUsd, p.priceNgn)}</span>
            <span class="product-sku">${p.sku}</span>
          </div>
          <div class="product-actions">
            <button type="button" class="btn-card-outline" data-quick="${p.id}">Quick View</button>
            <button type="button" class="btn-card-dark" data-add="${p.id}">Add to Bag</button>
          </div>
        </div>
      </article>
    `
      )
      .join('');
  }

  function openQuickView(productId) {
    const product = state.products.find((p) => p.id === productId);
    if (!product) return;
    state.activeProduct = product;

    document.getElementById('modalImage').src = product.image;
    document.getElementById('modalImage').alt = product.name;
    document.getElementById('modalSku').textContent = `${product.category} · ${product.sku}`;
    document.getElementById('modalTitle').textContent = product.name;
    document.getElementById('modalSubtitle').textContent = product.subtitle;
    document.getElementById('modalPrice').textContent = formatMoney(product.priceUsd, product.priceNgn);
    document.getElementById('modalDesc').textContent = product.description;

    const specsHtml = Object.entries(product.specs || {})
      .map(
        ([k, v]) => `
      <div class="spec-row">
        <span class="spec-key">${k}</span>
        <span class="spec-val">${v}</span>
      </div>
    `
      )
      .join('');
    document.getElementById('modalSpecs').innerHTML = specsHtml;

    const sizeSelect = document.getElementById('modalSize');
    sizeSelect.innerHTML = (product.sizes || ['Standard'])
      .map((sz) => `<option value="${sz}">${sz}</option>`)
      .join('');
    document.getElementById('modalEngraving').value = '';

    productModal.classList.add('open');
    productModal.setAttribute('aria-hidden', 'false');
  }

  function closeQuickView() {
    productModal.classList.remove('open');
    productModal.setAttribute('aria-hidden', 'true');
  }

  function addToBag(productId, size, engraving) {
    const product = state.products.find((p) => p.id === productId);
    if (!product) return;

    const chosenSize = size || (product.sizes && product.sizes[0]) || 'Standard';
    const chosenEngraving = (engraving || '').trim();
    const key = `${product.id}__${chosenSize}__${chosenEngraving}`;

    const existing = state.bag.find((item) => item.key === key);
    if (existing) {
      existing.qty += 1;
    } else {
      state.bag.push({
        key,
        id: product.id,
        sku: product.sku,
        name: product.name,
        image: product.image,
        priceUsd: product.priceUsd,
        priceNgn: product.priceNgn,
        size: chosenSize,
        engraving: chosenEngraving,
        qty: 1
      });
    }

    saveBag();
    renderBag();
    showToast(`${product.name} added to your Acquisition Bag.`);
  }

  function renderBag() {
    const totalCount = state.bag.reduce((sum, item) => sum + item.qty, 0);
    bagCountEl.textContent = totalCount;

    if (!state.bag.length) {
      bagItemsEl.innerHTML =
        '<div class="bag-empty"><p>Your Acquisition Bag is currently empty.</p><p style="margin-top:0.5rem;font-size:0.82rem;">Explore our hallmarked gold and diamond vault to reserve a piece.</p></div>';
      bagFooterEl.style.display = 'none';
      return;
    }

    bagFooterEl.style.display = 'block';
    let totalUsd = 0;
    let totalNgn = 0;

    bagItemsEl.innerHTML = state.bag
      .map((item) => {
        totalUsd += item.priceUsd * item.qty;
        totalNgn += item.priceNgn * item.qty;
        return `
        <div class="bag-item">
          <img src="${item.image}" alt="${item.name}" />
          <div>
            <div class="bag-item-title">${item.name}</div>
            <div class="bag-item-meta">
              Size: ${item.size}${item.engraving ? ` · Engraving: "${item.engraving}"` : ''}
            </div>
            <div class="bag-item-controls">
              <div class="qty-box">
                <button type="button" data-qty-dec="${item.key}" aria-label="Decrease quantity">-</button>
                <span>${item.qty}</span>
                <button type="button" data-qty-inc="${item.key}" aria-label="Increase quantity">+</button>
              </div>
              <span style="font-weight:600;color:#e3c886;">${formatMoney(
                item.priceUsd * item.qty,
                item.priceNgn * item.qty
              )}</span>
              <button type="button" class="text-link" data-remove="${item.key}">Remove</button>
            </div>
          </div>
        </div>
      `;
      })
      .join('');

    bagSubtotalEl.textContent = formatMoney(totalUsd, totalNgn);
  }

  function openBag() {
    bagBackdrop.classList.add('open');
    bagBackdrop.setAttribute('aria-hidden', 'false');
  }

  function closeBag() {
    bagBackdrop.classList.remove('open');
    bagBackdrop.setAttribute('aria-hidden', 'true');
  }

  // Event Listeners
  categoryFilters.addEventListener('click', (e) => {
    const btn = e.target.closest('.filter-pill');
    if (!btn) return;
    categoryFilters.querySelectorAll('.filter-pill').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    state.category = btn.dataset.category;
    renderProducts();
  });

  sortSelect.addEventListener('change', (e) => {
    state.sort = e.target.value;
    renderProducts();
  });

  searchToggleBtn.addEventListener('click', () => {
    searchDrawer.classList.toggle('open');
    if (searchDrawer.classList.contains('open')) {
      searchInput.focus();
    }
  });

  searchInput.addEventListener('input', (e) => {
    state.search = e.target.value;
    renderProducts();
  });

  clearSearchBtn.addEventListener('click', () => {
    searchInput.value = '';
    state.search = '';
    renderProducts();
  });

  currencyButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.currency = btn.dataset.currency;
      localStorage.setItem('olofa_currency', state.currency);
      updateCurrencyUI();
    });
  });

  productGrid.addEventListener('click', (e) => {
    const quickTrigger = e.target.closest('[data-quick]');
    if (quickTrigger) {
      openQuickView(quickTrigger.dataset.quick);
      return;
    }
    const addTrigger = e.target.closest('[data-add]');
    if (addTrigger) {
      addToBag(addTrigger.dataset.add);
    }
  });

  closeModalBtn.addEventListener('click', closeQuickView);
  productModal.addEventListener('click', (e) => {
    if (e.target === productModal) closeQuickView();
  });

  const WHATSAPP_BASE = 'https://wa.me/2349042807835';
  const modalWhatsappBtn = document.getElementById('modalWhatsappBtn');
  const bagWhatsappBtn = document.getElementById('bagWhatsappBtn');

  modalAddBtn.addEventListener('click', () => {
    if (!state.activeProduct) return;
    const size = document.getElementById('modalSize').value;
    const engraving = document.getElementById('modalEngraving').value;
    addToBag(state.activeProduct.id, size, engraving);
    closeQuickView();
    openBag();
  });

  if (modalWhatsappBtn) {
    modalWhatsappBtn.addEventListener('click', (e) => {
      if (!state.activeProduct) return;
      const size = document.getElementById('modalSize').value;
      const engraving = document.getElementById('modalEngraving').value.trim();
      const price = formatMoney(state.activeProduct.priceUsd, state.activeProduct.priceNgn);
      const msg = [
        `Hello Olofa Enterprises, I am interested in:`,
        `- Piece: ${state.activeProduct.name} (${state.activeProduct.sku})`,
        `- Listed Price: ${price}`,
        `- Size/Length: ${size}`,
        engraving ? `- Engraving: "${engraving}"` : ''
      ]
        .filter(Boolean)
        .join('\n');
      modalWhatsappBtn.href = `${WHATSAPP_BASE}?text=${encodeURIComponent(msg)}`;
    });
  }

  if (bagWhatsappBtn) {
    bagWhatsappBtn.addEventListener('click', () => {
      if (!state.bag.length) return;
      const lines = state.bag.map((item, idx) => {
        const linePrice = formatMoney(item.priceUsd * item.qty, item.priceNgn * item.qty);
        return `${idx + 1}. ${item.name} (${item.sku}) x${item.qty} | Size: ${item.size}${
          item.engraving ? ` | Engraving: "${item.engraving}"` : ''
        } — ${linePrice}`;
      });
      const totalUsd = state.bag.reduce((s, i) => s + i.priceUsd * i.qty, 0);
      const totalNgn = state.bag.reduce((s, i) => s + i.priceNgn * i.qty, 0);
      const customer = document.getElementById('orderName').value.trim();
      const city = document.getElementById('orderCity').value.trim();
      const msg = [
        `Hello Olofa Enterprises, I would like to place this jewelry order:`,
        ...lines,
        `Subtotal: ${formatMoney(totalUsd, totalNgn)}`,
        customer ? `Name: ${customer}` : '',
        city ? `Delivery City: ${city}` : ''
      ]
        .filter(Boolean)
        .join('\n');
      window.open(`${WHATSAPP_BASE}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
    });
  }

  openBagBtn.addEventListener('click', openBag);
  closeBagBtn.addEventListener('click', closeBag);
  bagBackdrop.addEventListener('click', (e) => {
    if (e.target === bagBackdrop) closeBag();
  });

  bagItemsEl.addEventListener('click', (e) => {
    const dec = e.target.closest('[data-qty-dec]');
    const inc = e.target.closest('[data-qty-inc]');
    const rem = e.target.closest('[data-remove]');

    if (dec) {
      const item = state.bag.find((i) => i.key === dec.dataset.qtyDec);
      if (item) {
        item.qty -= 1;
        if (item.qty <= 0) {
          state.bag = state.bag.filter((i) => i.key !== item.key);
        }
        saveBag();
        renderBag();
      }
    } else if (inc) {
      const item = state.bag.find((i) => i.key === inc.dataset.qtyInc);
      if (item) {
        item.qty += 1;
        saveBag();
        renderBag();
      }
    } else if (rem) {
      state.bag = state.bag.filter((i) => i.key !== rem.dataset.remove);
      saveBag();
      renderBag();
    }
  });

  mobileMenuBtn.addEventListener('click', () => {
    mobileNav.classList.toggle('open');
  });

  mobileNav.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => mobileNav.classList.remove('open'));
  });

  document.querySelectorAll('[data-footer-cat]').forEach((link) => {
    link.addEventListener('click', () => {
      const cat = link.dataset.footerCat;
      state.category = cat;
      categoryFilters.querySelectorAll('.filter-pill').forEach((b) => {
        b.classList.toggle('active', b.dataset.category === cat);
      });
      renderProducts();
    });
  });

  async function postWithStaticFallback(endpoint, payload, fallbackBuilder) {
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        return await res.json();
      }
      if (res.status === 404 || res.status === 405) {
        return fallbackBuilder();
      }
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || 'Request failed');
    } catch (err) {
      if (err instanceof TypeError) {
        return fallbackBuilder();
      }
      throw err;
    }
  }

  // Checkout Form
  document.getElementById('checkoutForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const feedback = document.getElementById('orderFeedback');
    if (!state.bag.length) return;

    const payload = {
      customerName: document.getElementById('orderName').value,
      email: document.getElementById('orderEmail').value,
      phone: document.getElementById('orderPhone').value,
      deliveryCity: document.getElementById('orderCity').value,
      currency: state.currency,
      items: state.bag.map((i) => ({
        sku: i.sku,
        name: i.name,
        size: i.size,
        engraving: i.engraving,
        qty: i.qty,
        unitUsd: i.priceUsd,
        unitNgn: i.priceNgn
      }))
    };

    try {
      const data = await postWithStaticFallback('/api/orders', payload, () => {
        const reference = `OLFA-${new Date().getFullYear()}-${Math.floor(100000 + Math.random() * 900000)}`;
        const saved = JSON.parse(localStorage.getItem('olofa_orders') || '[]');
        saved.push({ reference, ...payload, createdAt: new Date().toISOString() });
        localStorage.setItem('olofa_orders', JSON.stringify(saved));
        return { reference };
      });

      state.bag = [];
      saveBag();
      renderBag();
      e.target.reset();
      feedback.textContent = `Confirmed! Reference ${data.reference}. Our concierge will reach out shortly.`;
      showToast(`Order ${data.reference} confirmed with Olofa Enterprises.`);
    } catch (err) {
      feedback.textContent = err.message;
    }
  });

  // Bespoke Form
  document.getElementById('bespokeForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const feedback = document.getElementById('bespokeFeedback');
    const formData = new FormData(e.target);
    const payload = Object.fromEntries(formData.entries());
    payload.type = 'bespoke';

    try {
      const data = await postWithStaticFallback('/api/inquiries', payload, () => {
        const ticket = `INQ-${Math.floor(10000 + Math.random() * 90000)}`;
        const saved = JSON.parse(localStorage.getItem('olofa_inquiries') || '[]');
        saved.push({ ticket, ...payload, createdAt: new Date().toISOString() });
        localStorage.setItem('olofa_inquiries', JSON.stringify(saved));
        return {
          message: 'Thank you. A senior concierge at Olofa Enterprises will contact you within 24 hours.',
          ticket
        };
      });
      e.target.reset();
      feedback.textContent = `${data.message} Ticket: ${data.ticket}`;
      showToast(`Bespoke request ${data.ticket} received.`);
    } catch (err) {
      feedback.textContent = err.message;
    }
  });

  // Appointment Form
  document.getElementById('appointmentForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const feedback = document.getElementById('appointmentFeedback');
    const formData = new FormData(e.target);
    const payload = Object.fromEntries(formData.entries());
    payload.type = 'appointment';

    try {
      const data = await postWithStaticFallback('/api/inquiries', payload, () => {
        const ticket = `INQ-${Math.floor(10000 + Math.random() * 90000)}`;
        const saved = JSON.parse(localStorage.getItem('olofa_inquiries') || '[]');
        saved.push({ ticket, ...payload, createdAt: new Date().toISOString() });
        localStorage.setItem('olofa_inquiries', JSON.stringify(saved));
        return { ticket };
      });
      e.target.reset();
      feedback.textContent = `Appointment requested (${data.ticket}). Confirmation will be sent to your email.`;
      showToast(`Private viewing ${data.ticket} scheduled.`);
    } catch (err) {
      feedback.textContent = err.message;
    }
  });

  // Newsletter Form
  document.getElementById('newsletterForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const feedback = document.getElementById('newsletterFeedback');
    const email = document.getElementById('newsletterEmail').value;

    try {
      const data = await postWithStaticFallback('/api/newsletter', { email }, () => ({
        message: 'Welcome to the Olofa Enterprises Private Circle.'
      }));
      e.target.reset();
      feedback.textContent = data.message;
    } catch (err) {
      feedback.textContent = err.message;
    }
  });

  function setupRevealAnimations() {
    const els = document.querySelectorAll('.reveal');
    if (!('IntersectionObserver' in window)) {
      els.forEach((el) => el.classList.add('visible'));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -30px 0px' }
    );
    els.forEach((el) => observer.observe(el));
  }

  // Initial Load
  async function init() {
    setupRevealAnimations();
    try {
      const res = await fetch('/api/products');
      if (res.ok) {
        const data = await res.json();
        state.products = data.products || [];
      } else {
        throw new Error('Fallback to static JSON');
      }
    } catch {
      try {
        const staticRes = await fetch('products.json');
        const staticData = await staticRes.json();
        state.products = Array.isArray(staticData) ? staticData : (staticData.products || []);
      } catch {
        state.products = [];
      }
    }
    updateCurrencyUI();
  }

  init();
})();
