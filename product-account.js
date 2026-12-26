import { attributeModel, attributeRibbon } from './web-attributes.mjs';
import { catalogAttributeFilters } from './catalog-attribute-filters.mjs';
import { origin as contactOrigin } from './catalog-commercial-config.mjs';

let analytics;
let trackCurrentRoute = () => {};
const catalog = document.querySelector('.products');
const detail = document.querySelector('#product-detail');
const listing = document.querySelector('#contenido');
const currency = new Intl.NumberFormat('es-GT', { style: 'currency', currency: 'GTQ' });
const pending = 'Información pendiente de confirmar.';
const products = new Map();
const productRoutes = new Map();
const productPath = product => '/producto/' + (product.webSlug || product.slug);
const developmentCatalog = globalThis.ohanaDevelopmentCatalog;
const commercial = globalThis.ohanaCommercialAuth;
let recoveryCode = false;
function openCommercialCode(mode, email = '', message = '') {
  recoveryCode = mode === 'recovery';
  showAuthView('verify', message || (recoveryCode
    ? 'Introduce el código del correo de recuperación más reciente.'
    : 'Introduce el código del correo de confirmación de registro.'));
  authTitle.textContent = recoveryCode ? 'Verificar código de recuperación' : 'Confirmar correo de registro';
  authDialog.querySelector('[data-auth-view=verify]').elements.email.value = email;
  if (!authDialog.open) authDialog.showModal();
  authTitle.focus();
}

function textElement(tag, value) {
  const element = document.createElement(tag);
  element.textContent = value ?? '';
  return element;
}

function developmentImage(path, name) {
  const image = developmentCatalog.images.get(path)?.cloneNode();
  if (image) image.alt = name;
  return image;
}

function developmentLink(path, label) {
  const link = textElement('a', label);
  link.dataset.route = path;
  const base = document.querySelector('meta[name=ohana-site-base]')?.content || '/';
  link.href = developmentCatalog.production ? base + path.slice(1) : location.pathname + '#' + path;
  return link;
}

function renderDevelopmentCards() {
  const { categories, products: items, failed } = developmentCatalog;
  const byId = new Map(categories.map(category => [category.id, category]));
  const home = document.querySelector('.category-grid');
  home.replaceChildren();
  document.querySelector('.category-section').hidden = !categories.some(category => category.show_on_home);
  const nav = document.querySelector('.catalog-toolbar .categories');
  nav.querySelectorAll('[data-category-filter]:not([data-category-filter="todos"])').forEach(button => button.remove());
  document.querySelector('.catalog .section-title p').textContent = developmentCatalog.production ? '' : 'Catálogo de prueba · ohana-dev';
  if (failed) document.querySelector('.catalog-empty').textContent = 'No se pudo cargar el catálogo. Recarga para reintentar.';
  for (const category of categories) {
    const button = textElement('button', category.name);
    button.type = 'button';
    button.dataset.categoryFilter = category.slug;
    button.setAttribute('aria-pressed', 'false');
    nav.append(button);
    if (!category.show_on_home) continue;
    const entry = textElement('li');
    const link = developmentLink('/productos/' + category.slug);
    link.dataset.categoryEntry = category.slug;
    const image = developmentImage(category.photo_path, '');
    if (image) link.append(image);
    else {
      const placeholder = textElement('span');
      placeholder.className = 'photo';
      placeholder.setAttribute('aria-hidden', 'true');
      link.append(placeholder);
    }
    link.append(textElement('span', category.name));
    entry.append(link);
    home.append(entry);
  }

  catalog.replaceChildren();
  for (const item of items) {
    const category = byId.get(item.category_id);
    if (!category || !item.variants?.length) continue;
    const card = textElement('article');
    card.dataset.product = item.id;
    card.dataset.category = category.slug;
    const webSlug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.slug || '') ? item.slug : '';
    const href = productPath({ webSlug, slug: item.id });
    if (webSlug) productRoutes.set(webSlug, item.id);
    const imageLink = developmentLink(href);
    imageLink.className = 'card-photo';
    imageLink.tabIndex = -1;
    imageLink.setAttribute('aria-hidden', 'true');
    const figure = textElement('figure');
    figure.className = 'photo';
    const photos = [...new Set([item.photo_path, ...(item.gallery_paths || [])])]
      .map((path, index) => developmentImage(path, index === 0
        ? 'Fotografía de ' + item.name : 'Fotografía ' + (index + 1) + ' de ' + item.name)).filter(Boolean);
    figure.append(photos[0] || textElement('figcaption', 'Fotografía no disponible'));
    imageLink.append(figure);
    const info = textElement('div');
    info.className = 'product-info';
    const title = textElement('h3');
    title.append(developmentLink(href, item.name));
    const titleRow = textElement('div');
    titleRow.append(title);
    const price = textElement('p');
    price.dataset.catalogPrice = '';
    const availability = textElement('p');
    availability.className = 'catalog-availability';
    info.append(titleRow, price, availability);
    card.append(imageLink, info);
    catalog.append(card);

    products.set(item.id, {
      ...item, card, slug: item.id, webSlug, photo: photos[0], photos,
      publishedOn: item.published_on || '',
      webDisplayOrder: item.display_order ?? Infinity,
      variants: item.variants.map(variant => ({ ...variant, available: variant.availability === 'Disponible' })),
    });
  }
}

if (developmentCatalog) {
  renderDevelopmentCards();
  if (!commercial) document.querySelector('#account-toggle').style.display = 'none';
  document.querySelector('#checkout-account').hidden = true;
  if (developmentCatalog.production && !commercial) {
    for (const selector of ['.cart-checkout', '#dock-checkout']) document.querySelector(selector).style.display = 'none';
  }
}

const tallow = {
  name: 'Whipped Tallow',
  description: 'Crema de sebo de res de ganado alimentado con pasto, pensada para el cuidado diario de la piel.',
  benefits: 'Ayuda a nutrir y suavizar la piel y a mantener su hidratación.',
  variants: [
    { name: 'Piel sensible', price: 85, ingredients: 'Sebo de res de ganado alimentado con pasto, aceite de jojoba y caléndula.' },
    { name: 'Piel madura', price: 85, ingredients: 'Sebo de res de ganado alimentado con pasto y aceite esencial de incienso.' },
  ],
};

function compareUnitPrices(a, b) {
  const first = Number.isFinite(a) ? a : Infinity;
  const second = Number.isFinite(b) ? b : Infinity;
  return first === second ? 0 : first < second ? -1 : 1;
}

function comparePresentations(a, b) {
  return compareUnitPrices(a.price, b.price)
    || compareUnitPrices(a.weight_min ?? a.weight_max, b.weight_min ?? b.weight_max)
    || compareUnitPrices(a.weight_max ?? a.weight_min, b.weight_max ?? b.weight_min);
}

function catalogPrice(variants) {
  const prices = [...new Set(variants.map(variant => variant.price).filter(Number.isFinite))];
  if (!prices.length) return 'Precio por confirmar';
  const price = currency.format(Math.min(...prices));
  return prices.length > 1 ? 'Desde ' + price : price;
}

for (const card of catalog.querySelectorAll('article[data-product]')) {
  const slug = card.dataset.product;
  const name = card.querySelector('h3').textContent;
  const photo = card.querySelector('img');
  const priceLabel = card.querySelector('[data-catalog-price]');
  const price = priceLabel.dataset.catalogPrice === '' ? null : Number(priceLabel.dataset.catalogPrice);
  const product = products.get(slug) || {
    slug,
    card,
    name,
    publishedOn: card.dataset.publishedOn || '',
    webDisplayOrder: Number(card.dataset.webDisplayOrder ?? Infinity),
    photo,
    photos: [...card.querySelectorAll('figure img')],
    variants: [{ name: card.dataset.presentation || 'Presentación por confirmar', price }],
    ...(slug === 'tallow' ? tallow : {}),
  };
  products.set(slug, product);
  priceLabel.textContent = catalogPrice(product.variants);
  const availability = card.querySelector('.catalog-availability');
  const soldOut = product.variants.every(variant => variant.available === false);
  availability.textContent = soldOut ? (product.variants.some(variant => variant.availability === 'Consultar disponibilidad') ? 'Consultar disponibilidad' : 'Agotado') : 'Disponible';
  availability.dataset.soldOut = String(soldOut);
  availability.hidden = !soldOut && !product.variants.some(variant => Number.isFinite(variant.price) && variant.available !== false);
}

function relatedCard(product) {
  const card = product.card.cloneNode(true);
  card.removeAttribute('id');
  card.hidden = false;
  return card;
}

function showProduct(product) {
  detail.hidden = false;
  listing.hidden = true;
  const view = document.querySelector('#product-template').content.cloneNode(true);
  detail.replaceChildren(view);
  detail.querySelector('h1').textContent = product.name;
  const back = detail.querySelector('.detail-back');
  back.dataset.route = categoryRoutes[selectedCategory];
  back.href = routeHref(back.dataset.route);
  const summary = detail.querySelector('.detail-summary');
  summary.textContent = developmentCatalog ? product.summary || '' : product.description || 'Detalles comerciales pendientes de confirmar.';
  summary.hidden = !summary.textContent;
  detail.querySelector('[data-description]').textContent = product.description || pending;
  detail.querySelector('[data-benefits]').textContent = product.benefits || pending;
  if (developmentCatalog) {
    const fields = [product.description, product.ingredients, product.benefits, product.directions, product.storage, product.delivery];
    const sections = [...detail.querySelectorAll('.detail-sections details')];
    sections.forEach((section, index) => {
      section.querySelector('p').textContent = fields[index]?.trim() || '';
      section.hidden = !section.querySelector('p').textContent;
    });
    detail.querySelector('.detail-sections').hidden = sections.every(section => section.hidden);
  }
  detail.querySelector('.detail-sections').insertAdjacentHTML('beforebegin', attributeRibbon(webAttributes.ribbon(product.id)));
  const photo = detail.querySelector('.detail-photo');
  if (product.photo) {
    const mainPhoto = product.photo.cloneNode();
    mainPhoto.loading = 'eager';
    photo.replaceChildren(mainPhoto);
    if (product.photos.length > 1) {
      const gallery = detail.querySelector('.detail-gallery');
      gallery.hidden = false;
      product.photos.forEach((image, index) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.setAttribute('aria-label', 'Ver foto ' + (index + 1));
        button.setAttribute('aria-pressed', String(index === 0));
        const thumbnail = image.cloneNode();
        thumbnail.alt = '';
        button.append(thumbnail);
        button.addEventListener('click', () => {
          gallery.querySelector('[aria-pressed=true]').setAttribute('aria-pressed', 'false');
          button.setAttribute('aria-pressed', 'true');
          const selected = image.cloneNode();
          selected.loading = 'eager';
          photo.replaceChildren(selected);
        });
        gallery.append(button);
      });
    }
  }

  const form = detail.querySelector('form');
  const options = form.querySelector('.variant-options');
  const presentations = [...product.variants.entries()]
    .sort(([, a], [, b]) => comparePresentations(a, b));
  const requestedVariant = developmentCatalog?.production ? new URLSearchParams(location.search).get('variant') : null;
  const [selectedIndex] = (requestedVariant && presentations.find(([, variant]) => variant.id === requestedVariant))
    || presentations.find(([, variant]) => Number.isFinite(variant.price) && variant.available !== false)
    || presentations[0];
  for (const [index, variant] of presentations) {
    const label = document.createElement('label');
    const radio = document.createElement('input');
    radio.type = 'radio';
    radio.name = 'variant';
    radio.value = index;
    radio.checked = index === selectedIndex;
    const name = document.createElement('span');
    name.textContent = variant.name;
    label.append(radio, name);
    options.append(label);
  }
  const currentVariant = () => Number(options.querySelector(':checked').value);
  const quantityInput = form.elements.quantity;
  const decrease = form.querySelector('[data-quantity-step="-1"]');
  function updateQuantity() {
    decrease.disabled = !quantityInput.validity.valid || quantityInput.valueAsNumber <= 1;
  }
  quantityInput.addEventListener('input', updateQuantity);
  for (const button of form.querySelectorAll('[data-quantity-step]')) {
    button.addEventListener('click', () => {
      const step = Number(button.dataset.quantityStep);
      const quantity = quantityInput.validity.valid ? quantityInput.valueAsNumber : 0;
      quantityInput.value = Math.max(1, quantity + step);
      updateQuantity();
    });
  }
  updateQuantity();
  const addButton = form.querySelector('[data-add-to-cart]');
  function updateVariant() {
    const variant = product.variants[currentVariant()];
    detail.querySelector('.detail-price').textContent = variant.price === null ? 'Precio por confirmar' : currency.format(variant.price);
    if (!developmentCatalog) detail.querySelector('[data-ingredients]').textContent = variant.ingredients || pending;
    detail.querySelector('.detail-availability').textContent = variant.availability || (variant.available === false ? 'Agotado' : variant.price === null ? 'Disponibilidad por confirmar' : 'Disponible');
    addButton.disabled = variant.price === null || variant.available === false;
  }
  options.addEventListener('change', updateVariant);
  function addToCart() {
    if (!form.reportValidity()) return;
    const quantity = quantityInput.valueAsNumber;
    if (!Number.isSafeInteger(quantity) || quantity < 1) return;
    addCartQuantity(product, currentVariant(), quantity);
  }
  addButton.addEventListener('click', addToCart);
  quantityInput.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    addButton.click();
  });
  updateVariant();

  const related = [...products.values()].filter((item) => item.slug !== product.slug && item.photo);
  for (const item of related.slice(0, 3)) detail.querySelector('.detail-related').append(relatedCard(item));
  detail.querySelector('h1').focus();
  window.scrollTo(0, 0);
}

const cartKey = developmentCatalog?.production ? 'ohana-commercial-cart-v1' : developmentCatalog ? 'ohana-dev-cart-v1' : 'ohana-demo-cart-v1';
const cartPanel = document.querySelector('#cart-panel');
const cartToggle = document.querySelector('#cart-toggle');
const cartList = cartPanel.querySelector('.cart-list');
const cartDock = document.querySelector('#cart-dock');
const dockItems = cartDock.querySelector('.cart-dock-items');
const dockToggle = cartDock.querySelector('.cart-dock-toggle');
const cartAdded = document.querySelector('#cart-added');
let cartAddedTimer;
let cartAddedTrigger;
const wideCart = matchMedia('(min-width: 1000px)');
let dockCollapsed = false;
const demoCart = new Map();

function cartProduct(key) {
  const [slug, index] = key.split('/');
  const product = products.get(slug);
  const variant = developmentCatalog ? product?.variants.find(item => item.id === index) : product?.variants[Number(index)];
  return variant && variant.price !== null && (!developmentCatalog || variant.available) ? { product, variant } : null;
}

try {
  const stored = JSON.parse(localStorage.getItem(cartKey) || '{}');
  for (const [key, quantity] of Object.entries(stored || {})) {
    if (cartProduct(key) && Number.isSafeInteger(quantity) && quantity > 0) demoCart.set(key, quantity);
  }
} catch {
  // The cart remains available for this page when local storage is unavailable.
}

function sortedCartLines(lines) {
  return [...lines].map(([key, quantity]) => ({ key, quantity, ...cartProduct(key) }))
    .sort((a, b) => compareUnitPrices(a.variant.price, b.variant.price));
}

function analyticsVariant(product) {
  const priced = product.variants.filter(variant => Number.isFinite(variant.price)).sort(comparePresentations);
  return priced.find(variant => variant.available !== false) || priced[0];
}

function analyticsItem(product, variant = analyticsVariant(product), quantity = 1, price = variant?.price) {
  if (!variant || !Number.isFinite(price)) return null;
  return {
    item_id: product.id,
    item_name: product.name,
    item_category: categoriesById.get(product.card.dataset.category),
    item_variant: variant.name,
    price, quantity,
  };
}

function analyticsCart() {
  return sortedCartLines(demoCart).map(({ product, variant, quantity }) =>
    analyticsItem(product, variant, quantity)).filter(Boolean);
}

function analyticsValue(items) {
  return Math.round(items.reduce((sum, item) => sum + item.price * item.quantity, 0) * 100) / 100;
}

function commerceEvent(name, items, fields = {}) {
  if (items.length) analytics?.send(name, { currency: 'GTQ', value: analyticsValue(items), items, ...fields });
}

function analyticsQuote(quote) {
  return quote.lines.map(line => {
    const variant = historyVariants.get(line.variant);
    return variant && analyticsItem(variant.product, variant, line.quantity, line.unit_price);
  }).filter(Boolean);
}

function addCartQuantity(product, variantIndex, quantity) {
  const variant = product.variants[variantIndex];
  if (!Number.isFinite(variant?.price) || variant.available === false) return false;
  const key = product.slug + '/' + (developmentCatalog ? variant.id : variantIndex);
  const next = (demoCart.get(key) || 0) + quantity;
  if (!Number.isSafeInteger(next) || next < 1) return false;
  demoCart.set(key, next);
  if (analytics) commerceEvent('add_to_cart', [analyticsItem(product, variant, quantity)].filter(Boolean));
  updateCart();
  showCartAdded(product, variant, quantity);
  return true;
}

function dismissCartAdded() {
  clearTimeout(cartAddedTimer);
  const restoreFocus = cartAdded.contains(document.activeElement);
  cartAdded.hidden = true;
  if (restoreFocus && cartAddedTrigger?.getClientRects().length) cartAddedTrigger.focus({ preventScroll: true });
}

function showCartAdded(product, variant, quantity) {
  cartAddedTrigger = document.activeElement;
  const imageSlot = cartAdded.querySelector('.cart-added-thumbnail');
  imageSlot.replaceChildren();
  if (product.photo) {
    const image = product.photo.cloneNode();
    image.alt = '';
    image.loading = 'eager';
    imageSlot.append(image);
  }
  imageSlot.hidden = !product.photo;
  const name = product.variants.length > 1 ? product.name + ' · ' + variant.name : product.name;
  cartAdded.hidden = false;
  cartAdded.querySelector('[data-cart-added-product]').textContent = quantity + ' × ' + name;
  clearTimeout(cartAddedTimer);
  cartAddedTimer = setTimeout(dismissCartAdded, 3000);
}

cartAdded.querySelector('.cart-added-close').addEventListener('click', dismissCartAdded);

let dockWasVisible = false;
function trackCartDock() {
  const visible = !cartDock.hidden && !dockCollapsed;
  if (analytics && visible && !dockWasVisible) commerceEvent('view_cart', analyticsCart());
  dockWasVisible = visible;
}
function updateDockVisibility() {
  const visible = wideCart.matches && demoCart.size > 0 && !['/', '/nuestra-esencia', '/contacto', '/checkout', '/pedido-demo'].includes(currentPath());
  if (!demoCart.size) dockCollapsed = false;
  cartDock.hidden = !visible;
  document.body.classList.toggle('has-cart-dock', visible);
  document.body.classList.toggle('has-collapsed-cart', visible && dockCollapsed);
  dockToggle.setAttribute('aria-expanded', String(!dockCollapsed));
  dockToggle.setAttribute('aria-label', dockCollapsed ? 'Expandir carrito' : 'Contraer carrito');
  if (visible) alignCartDock();
  trackCartDock();
}

function alignCartDock() {
  if (cartDock.hidden) return;
  const bottom = document.querySelector('.site-header').getBoundingClientRect().bottom;
  cartDock.style.top = Math.max(0, bottom) + 'px';
}

wideCart.addEventListener('change', updateDockVisibility);
window.addEventListener('scroll', alignCartDock, { passive: true });
window.addEventListener('resize', alignCartDock);
dockToggle.addEventListener('click', () => {
  dockCollapsed = !dockCollapsed;
  updateDockVisibility();
});
cartDock.querySelector('#dock-checkout').addEventListener('click', () => goTo('/checkout'));

function renderCart() {
  let units = 0;
  let subtotal = 0;
  const rows = document.createDocumentFragment();
  for (const { key, quantity, product, variant } of sortedCartLines(demoCart)) {
    const line = document.querySelector('#cart-line-template').content.firstElementChild.cloneNode(true);
    line.dataset.cartKey = key;
    if (product.photo) {
      const thumbnail = product.photo.cloneNode();
      thumbnail.alt = '';
      line.querySelector('.cart-thumbnail').append(thumbnail);
    }
    line.querySelector('h3').textContent = product.name;
    line.querySelector('.cart-variant').textContent = variant.name;
    line.querySelector('.cart-unit-price').textContent = currency.format(variant.price) + ' por unidad';
    line.querySelector('.cart-units').textContent = quantity;
    line.querySelector('.cart-remove').setAttribute('aria-label', 'Eliminar ' + product.name + ' · ' + variant.name);
    line.querySelector('[data-cart-action=decrease]').disabled = quantity <= 1;
    line.querySelector('.cart-line-total').textContent = currency.format(variant.price * quantity);
    units += quantity;
    subtotal += variant.price * quantity;
    rows.append(line);
  }
  dockItems.replaceChildren(rows.cloneNode(true));
  cartList.replaceChildren(rows);
  cartDock.querySelector('[data-dock-units]').textContent = units + (units === 1 ? ' unidad' : ' unidades');
  cartDock.querySelector('[data-dock-subtotal]').textContent = currency.format(subtotal);
  cartPanel.querySelector('.cart-empty').hidden = demoCart.size > 0;
  cartPanel.querySelector('#cart-total').textContent = currency.format(subtotal);
  cartPanel.querySelector('.cart-checkout').disabled = demoCart.size === 0;
  const badge = cartToggle.querySelector('.cart-badge');
  badge.textContent = units;
  badge.hidden = units === 0;
  cartToggle.setAttribute('aria-label', units ? 'Mi carrito, unidades: ' + units : 'Mi carrito');
}

function updateCart() {
  try {
    localStorage.setItem(cartKey, JSON.stringify(Object.fromEntries(demoCart)));
  } catch {
    // Keep the current cart usable if storage is blocked or full.
  }
  renderCart();
  updateDockVisibility();
  if (!checkout.hidden) renderCheckout();
}

function openCart() {
  if (!cartPanel.open) {
    cartPanel.showModal();
    if (analytics) commerceEvent('view_cart', analyticsCart());
  }
}

cartToggle.addEventListener('click', openCart);
let startedOutside = false;
function isOutsideCart(event) {
  if (event.target !== cartPanel) return false;
  const rect = cartPanel.getBoundingClientRect();
  return event.clientX < rect.left || event.clientX >= rect.right ||
    event.clientY < rect.top || event.clientY >= rect.bottom;
}
cartPanel.addEventListener('pointerdown', (event) => {
  startedOutside = isOutsideCart(event);
});
cartPanel.addEventListener('click', (event) => {
  if (startedOutside && isOutsideCart(event)) cartPanel.close();
  startedOutside = false;
});
for (const button of cartPanel.querySelectorAll('[data-cart-close]')) {
  button.addEventListener('click', () => cartPanel.close());
}
function changeCartLine(event) {
  const activeList = event.currentTarget;
  const scroll = activeList === dockItems ? dockItems.scrollTop : null;
  const button = event.target.closest('[data-cart-action]');
  if (!button || button.disabled) return;
  const { cartKey: key } = button.closest('[data-cart-key]').dataset;
  const action = button.dataset.cartAction;
  const previousQuantity = demoCart.get(key);
  if (action === 'remove') {
    demoCart.delete(key);
  } else {
    const quantity = demoCart.get(key) + (action === 'increase' ? 1 : -1);
    if (!Number.isSafeInteger(quantity) || quantity < 1) return;
    demoCart.set(key, quantity);
  }
  if (analytics) {
    const { product, variant } = cartProduct(key);
    const quantity = action === 'remove' ? previousQuantity : 1;
    commerceEvent(action === 'increase' ? 'add_to_cart' : 'remove_from_cart',
      [analyticsItem(product, variant, quantity)].filter(Boolean));
  }
  updateCart();
  if (scroll !== null) dockItems.scrollTop = scroll;
  const row = [...activeList.children].find(item => item.dataset.cartKey === key);
  const sameButton = row?.querySelector('[data-cart-action=' + action + ']:enabled');
  const fallback = activeList === dockItems ? (cartDock.hidden ? cartToggle : dockToggle) : cartPanel.querySelector('.cart-close');
  (sameButton || row?.querySelector('[data-cart-action=increase]') || activeList.querySelector('[data-cart-action=remove]') || fallback).focus({ preventScroll: true });
}
cartList.addEventListener('click', changeCartLine);
dockItems.addEventListener('click', changeCartLine);

const checkout = document.querySelector('#checkout');
const confirmation = document.querySelector('#order-confirmation');
const orderForm = checkout.querySelector('form');
const confirmButton = checkout.querySelector('#confirm-order');
const shippingRate = 30;
let hasConfirmation = false;
let confirmationCustomer = null;
const departments = [
  'Alta Verapaz', 'Baja Verapaz', 'Chimaltenango', 'Chiquimula', 'El Progreso',
  'Escuintla', 'Guatemala', 'Huehuetenango', 'Izabal', 'Jalapa', 'Jutiapa',
  'Petén', 'Quetzaltenango', 'Quiché', 'Retalhuleu', 'Sacatepéquez',
  'San Marcos', 'Santa Rosa', 'Sololá', 'Suchitepéquez', 'Totonicapán', 'Zacapa',
];
for (const department of departments) {
  orderForm.elements.department.add(new Option(department, department));
}

function deliveryDates(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Guatemala', year: 'numeric', month: 'numeric', day: 'numeric',
  }).formatToParts(now);
  const calendar = Object.fromEntries(parts.map(({ type, value }) => [type, Number(value)]));
  const day = new Date(Date.UTC(calendar.year, calendar.month - 1, calendar.day));
  const today = day.toISOString().slice(0, 10);
  day.setUTCDate(day.getUTCDate() + 1);
  if (day.getUTCDay() === 0) day.setUTCDate(day.getUTCDate() + 1);
  return { today, suggested: day.toISOString().slice(0, 10) };
}

function orderSummary(target, lines = demoCart, shipping = shippingRate, order = null) {
  const entries = order ? order.items.map(line => {
    const variant = historyVariants.get(line.variant_id);
    return {
      product: { name: line.name, photo: variant?.product.photo },
      variant: { name: variant?.name || '', price: line.unit_price },
      quantity: line.quantity, amount: line.amount,
    };
  }) : sortedCartLines(lines).map(({ product, variant, quantity }) =>
    ({ product, variant, quantity, amount: quantity * variant.price }));
  if (!entries.length && !order) {
    target.textContent = 'Tu carrito está vacío.';
    return;
  }
  const view = document.querySelector('#order-summary-template').content.cloneNode(true);
  const items = view.querySelector('.order-items');
  let subtotal = 0;
  for (const { product, variant, quantity, amount } of entries) {
    const item = document.querySelector('#order-item-template').content.firstElementChild.cloneNode(true);
    if (product.photo) {
      const thumbnail = product.photo.cloneNode();
      thumbnail.alt = '';
      item.querySelector('.cart-thumbnail').append(thumbnail);
    }
    item.querySelector('h3').textContent = product.name;
    item.querySelector('[data-variant]').textContent = variant.name;
    item.querySelector('[data-unit-price]').textContent = quantity + ' × ' + currency.format(variant.price) + ' por unidad';
    item.querySelector('[data-line-total]').textContent = currency.format(amount);
    subtotal += amount;
    items.append(item);
  }
  view.querySelector('[data-subtotal]').textContent = currency.format(order?.subtotal ?? subtotal);
  view.querySelector('[data-shipping]').textContent = order?.shipping_pending
    ? 'Envío por confirmar' : currency.format(order?.shipping ?? shipping);
  view.querySelector('[data-total]').textContent = order?.shipping_pending
    ? currency.format(order.subtotal) + ' sin envío' : currency.format(order?.total ?? (subtotal + shipping));
  if (order?.shipping_pending) view.querySelector('[data-total]').parentElement.firstElementChild.textContent = 'Importe parcial';
  if (order) view.querySelector('[data-shipping]').parentElement.firstElementChild.textContent = 'Envío';
  if (order?.discount > 0) {
    const row = view.querySelector('[data-subtotal]').parentElement.cloneNode(true);
    row.firstElementChild.textContent = 'Descuento';
    row.querySelector('[data-subtotal]').removeAttribute('data-subtotal');
    row.lastElementChild.textContent = currency.format(-order.discount);
    view.querySelector('[data-shipping]').parentElement.before(row);
  }
  target.replaceChildren(view);
}

function renderCheckout() {
  const dateField = orderForm.elements.deliveryDate;
  const dates = deliveryDates();
  dateField.min = dates.today;
  if (!dateField.value) dateField.value = dates.suggested;
  renderCheckoutAddresses();
  confirmButton.disabled = Boolean(commercial) || !demoCart.size;
  if (commercial) {
    refreshCheckoutQuote();
    return;
  }
  const summary = checkout.querySelector('[data-order-summary]');
  orderSummary(summary);
  checkout.querySelector('#checkout-visible-total').textContent = summary.querySelector('[data-total]')?.textContent || currency.format(0);
}

const shippingPendingMessage = 'El costo de envío será confirmado por nuestro equipo según tu ubicación. Nos pondremos en contacto contigo para coordinar la entrega';
let checkoutQuoteRevision = 0;
async function refreshCheckoutQuote() {
  const revision = ++checkoutQuoteRevision;
  checkoutQuote = null;
  syncCommercialConfirm();
  const summary = checkout.querySelector('[data-order-summary]');
  const visibleTotal = checkout.querySelector('#checkout-visible-total');
  const department = orderForm.elements.department.value;
  visibleTotal.textContent = '';
  if (!demoCart.size || !department) {
    summary.textContent = demoCart.size ? 'Selecciona el departamento para cotizar el envío.' : 'Tu carrito está vacío.';
    return;
  }
  summary.textContent = 'Actualizando cotización…';
  try {
    const items = [...demoCart].map(([key, quantity]) => ({ variant: cartProduct(key).variant.id, quantity }));
    const quote = await commercial.quote(items, department);
    if (revision !== checkoutQuoteRevision || checkout.hidden) return;
    checkoutQuote = { items, department, quote };
    syncCommercialConfirm();
    orderSummary(summary, demoCart, quote.shipping, {
      ...quote,
      items: [...quote.lines].sort((a, b) => compareUnitPrices(a.unit_price, b.unit_price)).map(line => ({
        ...line, variant_id: line.variant, name: historyVariants.get(line.variant)?.product.name || 'Producto',
      })),
    });
    visibleTotal.textContent = quote.shipping_pending
      ? currency.format(quote.subtotal) + ' sin envío' : currency.format(quote.total);
    if (quote.shipping_pending) {
      const note = document.createElement('p');
      note.textContent = shippingPendingMessage + '. La fecha definitiva está sujeta a coordinación.';
      summary.append(note);
    }
  } catch {
    if (revision !== checkoutQuoteRevision || checkout.hidden) return;
    summary.textContent = 'No pudimos cotizar el carrito. Revisa las presentaciones e inténtalo de nuevo.';
  }
}

let checkoutQuote = null;
let orderConfirmationEnabled = false;
let confirmingOrder = false;
let commercialAttempt = null;
let analyticsShipping = '';
let analyticsPayment = '';
let resumeGuestCheckout = false;
const checkoutNotice = document.createElement('div');
checkoutNotice.setAttribute('role', 'status');

function trackPayment(quote, items, measuredItems, payment) {
  if (!measuredItems.length) return;
  const paymentType = payment === 'cash' ? 'cash' : 'bank_transfer';
  const signature = JSON.stringify([quote.subtotal, items, quote.shipping_pending, quote.shipping, paymentType]);
  if (analyticsPayment === signature) return;
  commerceEvent('add_payment_info', measuredItems, { value: quote.subtotal, payment_type: paymentType });
  analyticsPayment = signature;
}

function syncCommercialConfirm() {
  confirmButton.disabled = !orderConfirmationEnabled || !checkoutQuote || confirmingOrder;
}

async function confirmCommercialOrder(fields) {
  if (!orderConfirmationEnabled || !checkoutQuote || confirmingOrder) return;
  const { quote, items, department } = checkoutQuote;
  if (department !== fields.department.value) return;
  const owner = signedInCustomer;
  const delivery = readDelivery(fields);
  const data = {
    ...delivery, items, expected_quote: quote, name: fields.fullName.value.trim(),
    phone: localPhone(fields.phone), email: fields.email.value.trim(),
    payment: fields.payment.value === 'Efectivo' ? 'cash' : 'transfer',
    delivery_date: fields.deliveryDate.value,
  };
  const payload = JSON.stringify(data);
  if (commercialAttempt?.payload !== payload || commercialAttempt.owner !== owner) {
    commercialAttempt = { owner, payload, key: crypto.randomUUID() };
  }
  confirmingOrder = true;
  syncCommercialConfirm();
  checkoutNotice.textContent = 'Confirmando el pedido…';
  const submitted = new Map(demoCart);
  try {
    const receiptKey = commercialAttempt.key;
    const measuredItems = analytics ? analyticsQuote(quote) : [];
    if (measuredItems.length) {
      const shippingTier = quote.shipping_pending ? 'pending' : 'standard';
      const cartSignature = JSON.stringify([quote.subtotal, items]);
      const shippingSignature = JSON.stringify([cartSignature, shippingTier, quote.shipping]);
      if (analyticsShipping !== shippingSignature) {
        commerceEvent('add_shipping_info', measuredItems, { value: quote.subtotal, shipping_tier: shippingTier });
        analyticsShipping = shippingSignature;
      }
      trackPayment(quote, items, measuredItems, data.payment);
    }
    const result = await commercial.confirmOrder(receiptKey, data);
    if (!result?.number) throw Error('missing_confirmation');
    if (measuredItems.length) void analytics.purchase(receiptKey, {
      currency: 'GTQ', items: measuredItems, value: result.subtotal,
      ...(result.shipping_pending ? {} : { shipping: result.shipping }),
    });
    commercialAttempt = null;
    for (const [key, quantity] of submitted) {
      const remaining = (demoCart.get(key) || 0) - quantity;
      if (remaining > 0) demoCart.set(key, remaining);
      else demoCart.delete(key);
    }
    updateCart();
    if (signedInCustomer !== owner) return;
    hasConfirmation = true;
    confirmationCustomer = owner;
    confirmation.querySelector('h1').textContent = 'Gracias por tu pedido';
    confirmation.querySelector('.order-note').textContent = result.shipping_pending ? shippingPendingMessage : 'Pedido confirmado.';
    confirmation.querySelector('.order-reference').firstChild.textContent = 'Pedido ';
    confirmation.querySelector('[data-reference]').textContent = result.number;
    confirmation.querySelector('[data-delivery-address]').textContent = formatAddress(delivery);
    confirmation.querySelector('[data-delivery-date]').textContent = historyDeliveryDate(result.delivery_date);
    confirmation.querySelector('[data-payment]').textContent = data.payment === 'cash' ? 'Efectivo' : 'Transferencia bancaria';
    orderSummary(confirmation.querySelector('[data-order-summary]'), submitted, result.shipping, {
      ...result, items: quote.lines.map(line => ({
        ...line, variant_id: line.variant, name: historyVariants.get(line.variant)?.product.name || 'Producto',
      })),
    });
    const ordersLink = document.querySelector('#confirmation-orders');
    ordersLink.hidden = !owner;
    addOrderDownload(ordersLink.parentElement, result.number, owner ? null : receiptKey);
    checkoutNotice.textContent = '';
    goTo('/pedido-demo');
    if (owner) void commercial.orders().then(orders => {
      if (signedInCustomer !== owner) return;
      owner.orders = accountOrders = orders;
      if (!accountPanel.hidden) renderAccountRoute(currentPath());
    }).catch(() => {});
  } catch (error) {
    checkoutNotice.textContent = 'No se pudo confirmar el pedido. Conservamos el carrito y tus datos para que puedas reintentar.';
    if (error?.code === '42501' && /identidad|vinculación/i.test(error.message || '')) {
      checkoutNotice.textContent = 'Necesitamos verificar tus datos de contacto para continuar. Inicia sesión o comunícate con OHANA si necesitas ayuda. ';
      if (!owner && error.details === 'OHANA_LEGACY_PHONE') {
        const heading = document.createElement('strong');
        heading.textContent = '¡Ya eres parte de OHANA!';
        checkoutNotice.replaceChildren(heading);
        for (const copy of [
          'Como parte de la actualización de nuestro sistema y el lanzamiento de nuestra tienda en línea, hemos incorporado los datos de nuestros clientes existentes.',
          'Tu número de teléfono ya se encuentra registrado. Solo necesitamos confirmar tus datos y vincular tu correo electrónico para activar tu cuenta web.',
          'Este proceso se realiza una sola vez. Después podrás iniciar sesión y realizar tus compras normalmente.',
        ]) {
          const paragraph = document.createElement('p');
          paragraph.textContent = copy;
          checkoutNotice.append(paragraph);
        }
        const message = '¡Hola! Soy cliente de OHANA y quisiera confirmar mis datos para activar mi cuenta en la nueva tienda en línea.\n\nMi correo electrónico es: ' + data.email;
        const activation = document.createElement('a');
        activation.href = 'https://wa.me/50254532326?text=' + encodeURIComponent(message);
        activation.target = '_blank';
        activation.rel = 'noopener noreferrer';
        activation.className = 'text-link';
        activation.textContent = 'Activar mi cuenta por WhatsApp';
        const login = document.createElement('button');
        login.type = 'button';
        login.className = 'text-link';
        login.textContent = 'Iniciar sesión después de activar mi cuenta';
        login.addEventListener('click', () => {
          resumeGuestCheckout = true;
          checkoutAccount.click();
        });
        checkoutNotice.append(activation, ' · ', login);
      } else if (!owner) {
        checkoutNotice.textContent = 'Ya existe un registro asociado a tus datos de contacto. Si tenemos un correo verificado, te enviaremos instrucciones de acceso. ';
        void commercial.recoverCheckoutContact(data.email, data.phone).catch(() => {});
        const help = document.createElement('a');
        help.href = 'https://wa.me/50254532326';
        help.target = '_blank';
        help.rel = 'noopener noreferrer';
        help.textContent = 'Pedir ayuda por WhatsApp';
        const login = document.createElement('button');
        login.type = 'button';
        login.className = 'text-link';
        login.textContent = 'Iniciar sesión';
        login.addEventListener('click', () => {
          resumeGuestCheckout = true;
          checkoutAccount.click();
        });
        checkoutNotice.append(login, ' · ', help);
      }
    } else if (/cotización cambió/.test(error?.message || '')) {
      checkoutNotice.textContent = 'La cotización cambió. Revisa los importes actualizados antes de confirmar.';
      await refreshCheckoutQuote();
    }
  } finally {
    confirmingOrder = false;
    syncCommercialConfirm();
  }
}

if (commercial) {
  checkoutNotice.textContent = 'Por el momento, la confirmación de pedidos en línea no está disponible.';
  confirmButton.after(checkoutNotice);
  syncCommercialConfirm();
  void commercial.checkoutEnabled().then(enabled => {
    orderConfirmationEnabled = enabled === true;
    if (orderConfirmationEnabled) {
      checkoutNotice.textContent = '';
    }
    syncCommercialConfirm();
  }).catch(() => {});
  orderForm.elements.department.addEventListener('change', () => refreshCheckoutQuote());
}

checkout.querySelector('[data-edit-cart]').addEventListener('click', openCart);
cartPanel.querySelector('.cart-checkout').addEventListener('click', () => {
  if (!demoCart.size) return;
  cartPanel.close();
  if (currentPath() === '/checkout') {
    checkout.querySelector('h1').focus();
  } else {
    goTo('/checkout');
  }
});

orderForm.addEventListener('input', (event) => {
  event.target.setCustomValidity('');
});
orderForm.addEventListener('change', event => {
  if (!analytics || event.target.name !== 'payment' || !checkoutQuote) return;
  const { quote, items } = checkoutQuote;
  trackPayment(quote, items, analyticsQuote(quote), orderForm.elements.payment.value === 'Efectivo' ? 'cash' : 'transfer');
});
orderForm.addEventListener('submit', (event) => event.preventDefault());
confirmButton.addEventListener('click', () => {
  if (!demoCart.size) return;
  const fields = orderForm.elements;
  for (const name of ['fullName', 'municipality', 'address']) {
    fields[name].setCustomValidity(fields[name].value.trim() ? '' : 'Completa este campo.');
  }
  localPhone(fields.phone);
  fields.deliveryDate.min = deliveryDates().today;
  if (!orderForm.reportValidity()) return;
  if (commercial) {
    void confirmCommercialOrder(fields);
    return;
  }

  const address = formatAddress(readDelivery(fields));
  const requested = new Date(fields.deliveryDate.value + 'T12:00:00Z');
  const reference = 'DEMO-' + Date.now().toString(36).toUpperCase();
  confirmation.querySelector('[data-reference]').textContent = reference;
  confirmation.querySelector('[data-delivery-address]').textContent = address;
  confirmation.querySelector('[data-delivery-date]').textContent = new Intl.DateTimeFormat('es-GT', {
    dateStyle: 'long', timeZone: 'America/Guatemala',
  }).format(requested);
  confirmation.querySelector('[data-payment]').textContent = fields.payment.value;
  orderSummary(confirmation.querySelector('[data-order-summary]'));
  recordDemoOrder({
    number: reference,
    purchased: new Date(),
    delivery: fields.deliveryDate.value,
    address,
    payment: fields.payment.value,
  });
  hasConfirmation = true;
  confirmationCustomer = signedInCustomer;
  document.querySelector('#confirmation-orders').hidden = !confirmationCustomer;
  checkoutAddressChoice.value = '';
  checkoutAddressOwner = undefined;
  appliedDelivery = null;
  orderForm.reset();
  checkoutDrafts.delete(signedInCustomer);
  demoCart.clear();
  updateCart();
  goTo('/pedido-demo');
});

renderCart();

const searchToggle = document.querySelector('#search-toggle');
const searchPanel = document.querySelector('#catalog-search');
const searchInput = document.querySelector('#catalog-query');
const searchClear = document.querySelector('#search-clear');
const categoryButtons = [...document.querySelectorAll('[data-category-filter]')];
const emptyCatalog = document.querySelector('.catalog-empty');
const categoriesById = new Map(categoryButtons.map(button => [button.dataset.categoryFilter, button.textContent.trim()]));
let selectedCategory = 'todos';

function normalizeSearch(value) {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('es');
}

const catalogEntries = [...catalog.querySelectorAll('[data-product]')].map(card => {
  const product = products.get(card.dataset.product);
  const category = card.dataset.category;
  const terms = [product.name, categoriesById.get(category), ...product.variants.map(variant => variant.name)];
  return { card, product, category, searchable: normalizeSearch(terms.join(' ')) };
});

const webAttributes = attributeModel(developmentCatalog?.attributes, new Set(catalogEntries.map(entry => entry.product.id)));
const attributeFilters = catalogAttributeFilters(catalog.closest('#catalogo'), webAttributes, filterCatalog);

const nameOrder = new Intl.Collator('es', { sensitivity: 'base', numeric: true });
const compareProductNames = (a, b) => nameOrder.compare(a.product.name, b.product.name);
const sortComparators = {
  recommended: (a, b) => a.product.webDisplayOrder - b.product.webDisplayOrder || compareProductNames(a, b),
  az: compareProductNames,
  za: (a, b) => compareProductNames(b, a),
  // ISO dates are simulated in the catalog until publication data comes from the ERP.
  recent: (a, b) => b.product.publishedOn.localeCompare(a.product.publishedOn) || compareProductNames(a, b),
};

const sortButtons = [...document.querySelectorAll('[data-catalog-sort]')];
function applyCatalogSort(button) {
  const compare = sortComparators[button.dataset.catalogSort];
  const ordered = [...catalogEntries].sort(compare);
  catalog.append(...ordered.map(entry => entry.card));
  for (const option of sortButtons) option.setAttribute('aria-pressed', String(option === button));
}

for (const button of sortButtons) {
  button.addEventListener('click', () => applyCatalogSort(button));
}
applyCatalogSort(sortButtons.find(button => button.getAttribute('aria-pressed') === 'true'));

function filterCatalog() {
  const words = normalizeSearch(searchInput.value.trim()).split(/\s+/).filter(Boolean);
  let visible = 0;
  for (const entry of catalogEntries) {
    const matchesCategory = selectedCategory === 'todos' || entry.category === selectedCategory;
    const matchesSearch = words.every(word => entry.searchable.includes(word));
    entry.card.hidden = !(matchesCategory && matchesSearch && attributeFilters.matches(entry.product.id));
    if (!entry.card.hidden) visible++;
  }
  emptyCatalog.hidden = visible > 0;
  attributeFilters.showCount(visible);
  searchClear.hidden = !searchInput.value;
}

function dismissSearch() {
  searchInput.value = '';
  searchPanel.hidden = true;
  searchToggle.setAttribute('aria-expanded', 'false');
  filterCatalog();
  searchToggle.focus();
}

searchToggle.addEventListener('click', () => {
  if (!searchPanel.hidden && !catalogPage.hidden) {
    dismissSearch();
    return;
  }
  searchPanel.hidden = false;
  searchToggle.setAttribute('aria-expanded', 'true');
  if (catalogPage.hidden) goTo(categoryRoutes[selectedCategory]);
  else searchInput.focus();
});
let analyticsSearchTimer;
let lastAnalyticsSearch = '';
searchInput.addEventListener('input', () => {
  filterCatalog();
  clearTimeout(analyticsSearchTimer);
  if (!searchInput.value.trim()) lastAnalyticsSearch = '';
  analyticsSearchTimer = setTimeout(() => {
    if (!analytics || catalogPage.hidden || searchPanel.hidden) return;
    const query = normalizeSearch(searchInput.value.trim());
    if (!query || query === lastAnalyticsSearch) return;
    lastAnalyticsSearch = query;
    const publicTerms = [...categoriesById.values(), ...catalogEntries.flatMap(({ product }) =>
      [product.name, ...product.variants.map(variant => variant.name)])];
    const publicTerm = publicTerms.find(term => normalizeSearch(term) === query);
    analytics.send('search', {
      search_term: publicTerm || 'otro',
      results_count: catalogEntries.filter(entry => !entry.card.hidden).length,
    });
  }, 450);
});
searchInput.addEventListener('keydown', event => {
  if (event.key === 'Escape') dismissSearch();
});
searchClear.addEventListener('click', () => {
  searchInput.value = '';
  searchInput.dispatchEvent(new Event('input', { bubbles: true }));
  searchInput.focus();
});
function selectCategory(category) {
  selectedCategory = category;
  for (const option of categoryButtons) {
    option.setAttribute('aria-pressed', String(option.dataset.categoryFilter === category));
  }
  filterCatalog();
}

for (const button of categoryButtons) {
  button.addEventListener('click', () => goTo(categoryRoutes[button.dataset.categoryFilter]));
}
for (const link of document.querySelectorAll('[data-category-entry]')) {
  link.addEventListener('click', () => { searchInput.value = ''; });
}

const accountPanel = document.querySelector('#account-panel');
const accountHeading = accountPanel.querySelector('h1');
const accountStatus = accountPanel.querySelector('.account-status');
const checkoutAccount = document.querySelector('#checkout-account');
const accountViews = [...accountPanel.querySelectorAll('[data-account-view]')];
const accountTitles = {
  menu: 'Mi cuenta', overview: 'Resumen de mi cuenta', profile: 'Mis datos personales', security: 'Seguridad y contraseña', orders: 'Mis pedidos',
  addresses: 'Mis direcciones', 'order-detail': 'Detalle del pedido',
};
const accountToggle = document.querySelector('#account-toggle');
const accountMenu = document.querySelector('#account-menu');
document.querySelector('#account-open-home').addEventListener('click', () => { closeAccountMenu(); goTo('/mi-cuenta'); });
const authDialog = document.querySelector('#auth-dialog');
const authTitle = document.querySelector('#auth-title');
const authStatus = document.querySelector('#auth-status');
const authMethods = authDialog.querySelector('.account-methods');
const authViews = [...authDialog.querySelectorAll('[data-auth-view]')];
const profileForm = document.querySelector('#account-profile-form');
const demoCode = '123456';
let demoSignedIn = false;
let demoProfile = null;
let signedInCustomer = null;
let accountOrders = [];
let accountReturn = '/';
let authReturn = null;
let pendingIdentity = null;
let orderFilter = 'all';
let verificationChannel = null;
const checkoutDrafts = new Map();
let sessionNoticeTimer;

function localPhone(field) {
  const value = field.value.trim();
  const digits = value.replace(/\D/g, '');
  const number = digits.length === 11 && digits.startsWith('502') ? digits.slice(3) : digits;
  const valid = /^\+?[\d\s()-]+$/.test(value) && number.length === 8;
  field.setCustomValidity(valid || (!value && !field.required) ? '' : 'Escribe los 8 dígitos del número de Guatemala.');
  return number;
}

function profileIdentity(profile) {
  const names = profile.fullName.trim().split(/\s+/);
  return { firstName: names[0], initials: names.slice(0, 2).map(part => [...part][0]).join('').toLocaleUpperCase('es') };
}

function updateAccountIdentity() {
  const identity = demoProfile ? profileIdentity(demoProfile) : null;
  accountToggle.querySelector('.account-guest-icon').hidden = Boolean(identity);
  accountToggle.querySelector('.header-identity').hidden = !identity;
  accountToggle.querySelector('.header-initials').textContent = identity?.initials || '';
  accountToggle.querySelector('.header-first-name').textContent = identity?.firstName || '';
  accountToggle.setAttribute('aria-label', 'Mi cuenta');
}

function notifySession(title, message) {
  const notice = document.querySelector('.session-notice');
  notice.querySelector('strong').textContent = title;
  notice.querySelector('span').textContent = message;
  notice.classList.add('is-visible');
  clearTimeout(sessionNoticeTimer);
  sessionNoticeTimer = setTimeout(() => {
    notice.classList.remove('is-visible');
    notice.querySelector('strong').textContent = '';
    notice.querySelector('span').textContent = '';
  }, 3000);
}

function switchCheckoutDraft(customer) {
  if (customer === signedInCustomer) return;
  if (checkoutAddressOwner === signedInCustomer) {
    checkoutDrafts.set(signedInCustomer, {
      fields: new FormData(orderForm),
      addressId: checkoutAddressChoice.value,
      appliedDelivery,
    });
  }
  if (resumeGuestCheckout && !signedInCustomer && customer) {
    checkoutDrafts.set(customer, { fields: new FormData(orderForm), addressId: '', appliedDelivery: null });
    resumeGuestCheckout = false;
  }
  const next = checkoutDrafts.get(customer);
  for (const field of orderForm.querySelectorAll('[name]')) {
    const value = next?.fields.get(field.name) || '';
    if (field.type === 'radio') field.checked = field.value === value;
    else field.value = value;
    field.setCustomValidity('');
  }
  appliedDelivery = next?.appliedDelivery ?? null;
  checkoutAddressChoice.replaceChildren(new Option('Usar otra dirección', ''));
  checkoutAddressLabel.value = checkoutAddressStatus.textContent = '';
  checkoutAddressOwner = undefined;
}

function fillProfile() {
  if (!demoProfile) return;
  const { firstName, initials } = profileIdentity(demoProfile);
  accountPanel.querySelector('.account-avatar').textContent = initials;
  accountPanel.querySelector('[data-profile-greeting]').textContent = 'Hola, ' + firstName;
  accountPanel.querySelector('[data-profile-full-name]').textContent = demoProfile.fullName;
  accountPanel.querySelector('[data-profile-email]').textContent = demoProfile.email || 'Correo sin registrar';
  for (const [key, value] of Object.entries(demoProfile)) {
    profileForm.elements[key].value = value;
    profileForm.elements[key].setCustomValidity('');
  }
}

function showAccountView(view, message = '') {
  for (const section of accountViews) section.hidden = section.dataset.accountView !== view;
  const back = accountPanel.querySelector('#account-back');
  back.hidden = view !== 'order-detail';
  back.dataset.accountReturn = view === 'order-detail' ? '/mi-cuenta/pedidos' : '/mi-cuenta';
  back.textContent = view === 'order-detail' ? 'Volver a Mis pedidos' : 'Volver a Mi cuenta';
  if (view === 'orders') {
    renderAccountOrders();
    if (commercial) message ||= 'Los pedidos en línea todavía están deshabilitados.';
  }
  if (view === 'addresses') {
    const list = accountPanel.querySelector('.saved-addresses');
    if (commercial && !signedInCustomer?.linked) {
      list.replaceChildren();
      message ||= 'Las direcciones guardadas estarán disponibles cuando se habilite el vínculo comercial.';
    } else renderAddresses();
  }
  if (demoSignedIn) fillProfile();
  if (view === 'overview') renderAccountOverview();
  if (view === 'security') renderSecurity();
  accountHeading.textContent = accountTitles[view];
  accountStatus.textContent = message;
  if (commercial && view === 'overview' && signedInCustomer?.enrollment === 'review') {
    const link = document.createElement('a');
    link.href = 'https://wa.me/50254532326';
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.className = 'text-link';
    link.textContent = 'Contactar a OHANA por WhatsApp';
    accountStatus.replaceChildren('Tu correo está confirmado. Para vincular tu ficha, comunícate con OHANA desde el número registrado en tus compras. ', link);
  }
  if (!accountPanel.hidden) accountHeading.focus({ preventScroll: true });
}

function setDemoSession(customer, message) {
  switchCheckoutDraft(customer);
  signedInCustomer = customer;
  demoProfile = customer?.profile || null;
  demoSignedIn = Boolean(customer);
  updateAccountIdentity();
  accountOrders = customer ? customer.orders : [];
  orderFilter = 'all';
  resetSecurityForms();
  savedAddresses = customer ? customer.addresses : [];
  if (addressDialog.open) addressDialog.close();
  resetAddressEditor();
  if (hasConfirmation && confirmationCustomer !== customer) {
    hasConfirmation = false;
    confirmationCustomer = null;
    confirmation.querySelector('[data-pdf-download]')?.remove();
    for (const field of confirmation.querySelectorAll('[data-reference], [data-delivery-address], [data-delivery-date], [data-payment], [data-order-summary]')) field.replaceChildren();
    if (currentPath() === '/pedido-demo') goTo('/');
  }
  document.querySelector('#confirmation-orders').hidden = !confirmationCustomer;
  profileForm.reset();
  accountPanel.querySelector('.saved-addresses').replaceChildren();
  for (const list of accountPanel.querySelectorAll('.account-orders')) list.replaceChildren();
  for (const field of accountPanel.querySelectorAll('[data-main-address-label], [data-main-address], [data-overview-name], [data-overview-phone], [data-security-status]')) field.replaceChildren();
  const historyDetail = accountPanel.querySelector('[data-account-view=order-detail]');
  for (const field of historyDetail.querySelectorAll('[data-history-number], [data-history-state], [data-history-purchased], [data-history-delivery], [data-history-address], [data-history-payment], [data-history-summary], [data-history-tracking]')) field.replaceChildren();
  if (!demoSignedIn) {
    for (const field of accountPanel.querySelectorAll('.account-avatar, [data-profile-greeting], [data-profile-full-name], [data-profile-email]')) field.replaceChildren();
  }
  checkoutAccount.hidden = demoSignedIn;
  document.querySelector('#checkout-guest-note').hidden = demoSignedIn;
  accountMenu.querySelector('[data-menu-guest]').hidden = demoSignedIn;
  accountMenu.querySelector('[data-menu-session]').hidden = !demoSignedIn;
  if (!accountPanel.hidden) renderAccountRoute(currentPath(), message);
  if (!checkout.hidden) renderCheckout();
}

function closeAccountMenu(restoreFocus = false) {
  accountMenu.hidden = true;
  accountToggle.setAttribute('aria-expanded', 'false');
  if (restoreFocus) accountToggle.focus({ preventScroll: true });
}

accountToggle.addEventListener('click', () => {
  if (!accountMenu.hidden) {
    closeAccountMenu();
    return;
  }
  accountMenu.hidden = false;
  accountToggle.setAttribute('aria-expanded', 'true');
  accountMenu.querySelector(demoSignedIn ? '[data-menu-session] a' : '[data-menu-guest] button').focus();
});
document.addEventListener('pointerdown', event => {
  if (!accountMenu.hidden && !event.target.closest('.account-disclosure')) closeAccountMenu();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !accountMenu.hidden) closeAccountMenu(true);
});
accountMenu.addEventListener('click', event => {
  if (event.target.closest('a[data-route]')) {
    if (!currentPath().startsWith('/mi-cuenta')) accountReturn = currentPath();
    closeAccountMenu();
  }
});
for (const button of document.querySelectorAll('[data-account-logout]')) {
  button.addEventListener('click', async () => {
    closeAccountMenu(!accountPanel.contains(button));
    if (commercial) {
      await commercialAction(() => commercial.logout());
      return;
    }
    setDemoSession(null, 'Sesión de demostración cerrada.');
    notifySession('Sesión cerrada', 'Tu carrito sigue disponible.');
  });
}

checkoutAccount.addEventListener('click', () => {
  if (demoSignedIn) {
    accountReturn = '/checkout';
    goTo('/mi-cuenta');
  } else {
    openAuth('email', checkoutAccount);
  }
});
accountPanel.querySelector('#account-close').addEventListener('click', () => goTo(accountReturn));
accountPanel.querySelector('#account-back').addEventListener('click', event => goTo(event.currentTarget.dataset.accountReturn));

function updatePasswordFeedback(form) {
  const meter = form.querySelector('.password-strength');
  if (!meter) return;
  const password = form.elements.password.value;
  const confirmation = form.elements.confirmation.value;
  const level = password.length >= 12 && /[A-Za-z]/.test(password) && /[^A-Za-z\s]/.test(password)
    ? 3 : password.length >= 8 ? 2 : 1;
  meter.hidden = !password;
  meter.dataset.strength = String(level);
  meter.querySelector('small').textContent = password ? 'Seguridad: ' + ['baja', 'media', 'alta'][level - 1] : '';
  const mismatch = Boolean(confirmation) && confirmation !== password;
  form.elements.confirmation.setCustomValidity(mismatch ? 'Las contraseñas deben coincidir.' : '');
  const feedback = form.querySelector('.password-match');
  feedback.textContent = confirmation ? (mismatch ? 'Las contraseñas no coinciden.' : 'Las contraseñas coinciden.') : '';
  feedback.classList.toggle('is-error', mismatch);
}

function clearAuthForms() {
  for (const form of authViews) {
    form.reset();
    for (const field of form.querySelectorAll('input')) field.setCustomValidity('');
    for (const button of form.querySelectorAll('[data-password-toggle]')) {
      button.parentElement.querySelector('input').type = 'password';
      button.setAttribute('aria-pressed', 'false');
      button.textContent = 'Mostrar';
      button.setAttribute('aria-label', button.getAttribute('aria-label').replace(/^Ocultar/, 'Mostrar'));
    }
    updatePasswordFeedback(form);
  }
}

function showAuthView(view, message = '') {
  if (!authViews.some(form => form.dataset.authView === view)) return;
  authDialog.querySelector('.auth-body').scrollTop = 0;
  clearAuthForms();
  if (view !== 'verify') pendingIdentity = null;
  for (const section of authViews) section.hidden = section.dataset.authView !== view;
  const isLogin = view === 'email' || view === 'whatsapp';
  authMethods.hidden = !isLogin || Boolean(commercial);
  for (const button of authMethods.querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(button.dataset.authNext === view));
  }
  authDialog.querySelector('[data-auth-next=recover]').hidden = !isLogin;
  authDialog.querySelector('#auth-back').hidden = isLogin;
  authTitle.textContent = ({ email: 'Iniciar sesión', whatsapp: 'Iniciar sesión', register: 'Crear cuenta', recover: 'Recuperar contraseña', verify: 'Verificar identidad' })[view];
  authStatus.textContent = message;
  if (commercial && view === 'recover' && !message) {
    const useCode = document.createElement('button');
    useCode.type = 'button';
    useCode.className = 'text-link';
    useCode.textContent = 'Ya tengo un código';
    useCode.addEventListener('click', () => {
      const email = authDialog.querySelector('[data-auth-view=recover]').elements.email.value.trim();
      openCommercialCode('recovery', email);
    });
    authStatus.append(useCode);
  }
  if (authDialog.open) authTitle.focus();
}

authDialog.querySelector('#auth-confirm-existing')?.addEventListener('click', event => {
  if (commercial) openCommercialCode('confirm', event.currentTarget.form.elements.email.value.trim());
});

function openAuth(view, trigger) {
  closeAccountMenu();
  authReturn = accountMenu.contains(trigger) ? accountToggle : trigger;
  showAuthView(view);
  if (!authDialog.open) authDialog.showModal();
  authTitle.focus();
}

for (const button of document.querySelectorAll('[data-auth-open]')) {
  button.addEventListener('click', () => openAuth(button.dataset.authOpen, button));
}
for (const button of authDialog.querySelectorAll('[data-auth-next]')) {
  button.addEventListener('click', () => showAuthView(button.dataset.authNext));
}
authDialog.querySelector('#auth-close').addEventListener('click', () => authDialog.close());
authDialog.addEventListener('close', () => {
  if (authDialog.open) return;
  clearAuthForms();
  authStatus.textContent = '';
  pendingIdentity = null;
  resumeGuestCheckout = false;
  if (authReturn?.getClientRects().length) authReturn.focus({ preventScroll: true });
});
for (const button of authDialog.querySelectorAll('[data-password-toggle]')) {
  button.addEventListener('click', () => {
    const input = button.parentElement.querySelector('input');
    const visible = input.type === 'password';
    input.type = visible ? 'text' : 'password';
    button.setAttribute('aria-pressed', String(visible));
    button.textContent = visible ? 'Ocultar' : 'Mostrar';
    button.setAttribute('aria-label', button.getAttribute('aria-label').replace(/^(Ocultar|Mostrar)/, button.textContent));
  });
}

function finishAuth(customer) {
  setDemoSession(customer, 'Sesión de demostración iniciada.');
  authDialog.close();
  notifySession('✓ ¡Hola, ' + profileIdentity(customer.profile).firstName + '!', 'Has iniciado sesión correctamente.');
}

for (const form of authViews) {
  const action = form.querySelector('[data-account-action]');
  form.addEventListener('submit', event => {
    event.preventDefault();
    action.click();
  });
  form.addEventListener('input', event => {
    event.target.setCustomValidity('');
    updatePasswordFeedback(form);
  });
  form.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || event.target.tagName !== 'INPUT' || event.target.type === 'checkbox') return;
    event.preventDefault();
    action.click();
  });
  action.addEventListener('click', async () => {
    const fields = form.elements;
    if (commercial) {
      const phone = fields.phone ? localPhone(fields.phone) : '';
      const fullName = fields.fullName?.value.trim();
      if (fields.fullName) fields.fullName.setCustomValidity(fullName.length < 2 ? 'Escribe tu nombre completo.' : '');
      if (fields.password && form.dataset.authView === 'register') fields.password.setCustomValidity(fields.password.value.length < 8 ? 'Usa al menos 8 caracteres.' : '');
      updatePasswordFeedback(form);
      if (!form.reportValidity()) return;
      action.disabled = true;
      try {
        const step = form.dataset.authView;
        const email = fields.email?.value.trim();
        if (step === 'email') {
          await commercial.login(email, fields.password.value);
          await refreshCommercial();
          authDialog.close();
        } else if (step === 'register') {
          await commercial.signup(email, fields.password.value, fullName, phone);
          openCommercialCode('confirm', email, 'Si el correo puede registrarse, recibirás un código de confirmación.');
        } else if (step === 'recover') {
          await commercial.recover(email);
          openCommercialCode('recovery', email, 'Si el correo está registrado, recibirás un código.');
        } else if (step === 'verify') {
          await commercial.verify(email, fields.code.value.trim(), recoveryCode);
          await refreshCommercial();
          authDialog.close();
          goTo(recoveryCode ? '/mi-cuenta/seguridad' : '/mi-cuenta');
          if (recoveryCode) document.querySelector('#account-password-options').open = true;
        }
      } catch (error) {
        if (form.dataset.authView === 'recover' && (error?.status === 429 || ['over_email_send_rate_limit', 'over_request_rate_limit'].includes(error?.code))) {
          const email = fields.email.value.trim();
          authStatus.textContent = 'Se alcanzó el límite de solicitudes. Si ya recibiste un código reciente, puedes ingresarlo aquí. ';
          const useCode = document.createElement('button');
          useCode.type = 'button';
          useCode.className = 'text-link';
          useCode.textContent = 'Ya tengo un código';
          useCode.addEventListener('click', () => openCommercialCode('recovery', email));
          authStatus.append(useCode);
        } else if (form.dataset.authView === 'verify' && error?.code === 'otp_expired') {
          authStatus.textContent = 'El código no es válido o ya venció. Usa el código del correo más reciente.';
          if (recoveryCode) {
            const email = fields.email.value.trim();
            const retry = document.createElement('button');
            retry.type = 'button';
            retry.className = 'text-link';
            retry.textContent = 'Solicitar un código nuevo';
            retry.addEventListener('click', () => {
              showAuthView('recover');
              authDialog.querySelector('[data-auth-view=recover]').elements.email.value = email;
            });
            authStatus.append(' ', retry);
          }
        } else {
          authStatus.textContent = 'No pudimos completar la solicitud. Revisa tus datos e inténtalo de nuevo.';
        }
      }
      finally { action.disabled = false; }
      return;
    }
    if (fields.fullName) fields.fullName.setCustomValidity(fields.fullName.value.trim() ? '' : 'Escribe un nombre de prueba.');
    const phone = fields.phone ? localPhone(fields.phone) : '';
    if (fields.password) fields.password.setCustomValidity(fields.password.value.trim().length >= 8 ? '' : 'Usa al menos 8 caracteres de prueba.');
    updatePasswordFeedback(form);
    if (fields.code) fields.code.setCustomValidity(fields.code.value.trim() === demoCode ? '' : 'Usa el código de prueba que aparece arriba.');
    const step = form.dataset.authView;
    const email = fields.email?.value.trim() || '';
    const fixture = demoCredentials.get(email.toLowerCase());
    if (step === 'email' && fixture && fields.password.value !== fixture.password) {
      fields.password.setCustomValidity('La contraseña de esta cuenta de demostración no coincide.');
    }
    if (step === 'register' && demoCustomers.has(email.toLowerCase())) fields.email.setCustomValidity('Este correo de demostración ya está registrado.');
    if (!form.reportValidity()) return;
    if (step === 'recover') showAuthView('email', 'Recuperación simulada. No se envió ningún correo.');
    else if (step === 'whatsapp' || step === 'register') {
      pendingIdentity = { profile: { fullName: fields.fullName?.value.trim() || 'Cliente de prueba', email, phone }, newCustomer: step === 'register' };
      showAuthView('verify');
    } else if (step === 'verify') {
      if (!pendingIdentity) return;
      const { profile, newCustomer } = pendingIdentity;
      const fixtureByPhone = !newCustomer && [...demoCredentials].find(([, value]) => value.phone === profile.phone);
      const key = fixtureByPhone ? fixtureByPhone[0] : profile.email.toLowerCase() || 'phone:' + profile.phone;
      finishAuth(getDemoCustomer(key, profile));
    } else {
      const name = email.split('@')[0].split(/[._+-]/).filter(Boolean).map(part => part[0].toUpperCase() + part.slice(1)).join(' ');
      finishAuth(getDemoCustomer(email.toLowerCase(), { fullName: name || 'Cliente de prueba', email, phone: '' }));
    }
  });
}

profileForm.addEventListener('submit', event => event.preventDefault());
profileForm.addEventListener('input', event => event.target.setCustomValidity(''));
document.querySelector('#save-account-profile').addEventListener('click', async () => {
  if (!demoSignedIn) return;
  const { fullName, email, phone } = profileForm.elements;
  const name = fullName.value.trim();
  const number = localPhone(phone);
  fullName.setCustomValidity(name ? '' : 'Escribe tu nombre de prueba.');
  if (!profileForm.reportValidity()) return;
  if (commercial) {
    await commercialAction(async () => { await commercial.saveProfile(name, number); await refreshCommercial(); });
    return;
  }
  const checks = signedInCustomer.verification;
  if (checks && email.value.trim() !== demoProfile.email) checks.email = false;
  if (checks && number !== demoProfile.phone) checks.phone = false;
  demoProfile = { fullName: name, email: email.value.trim(), phone: number };
  signedInCustomer.profile = demoProfile;
  updateAccountIdentity();
  fillProfile();
  accountStatus.textContent = 'Datos actualizados para esta sesión.';
});

const orderStates = {
  received: 'Pedido recibido',
  confirmed: 'Confirmado',
  preparing: 'En preparación',
  onTheWay: 'En camino',
  delivered: 'Entregado',
  cancelled: 'Cancelado',
};
const historyDate = new Intl.DateTimeFormat('es-GT', { dateStyle: 'medium', timeZone: 'America/Guatemala' });

function recordDemoOrder(order) {
  if (!demoSignedIn) return;
  accountOrders.unshift({ ...order, state: 'received', lines: new Map(demoCart), shipping: shippingRate });
}

function setOrderState(badge, state) {
  badge.dataset.state = state;
  badge.textContent = orderStates[state];
}

function sortedAccountOrders() {
  return [...accountOrders].sort((first, second) => second.purchased - first.purchased);
}

const historyVariants = new Map(developmentCatalog ? [...products.values()].flatMap(product =>
  product.variants.map(variant => [variant.id, { ...variant, product }])) : []);

function historyDeliveryDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value || '') ? historyDate.format(new Date(value + 'T12:00:00Z')) : 'Por confirmar';
}

function renderOrderRows(list, orders) {
  list.replaceChildren();
  for (const order of orders) {
    const row = document.querySelector('#account-order-row').content.firstElementChild.cloneNode(true);
    const included = order.items ? [...new Map(order.items.map(line => {
      const product = historyVariants.get(line.variant_id)?.product;
      return [product?.slug || line.name, product || { name: line.name }];
    })).values()] : [...new Map([...order.lines.keys()].map(key => {
      const { product } = cartProduct(key);
      return [product.slug, product];
    })).values()];
    const photos = row.querySelector('.account-order-photos');
    for (const product of included.slice(0, 3)) {
      if (product.photo) {
        const image = product.photo.cloneNode();
        image.alt = product.name;
        photos.append(image);
      } else {
        const fallback = document.createElement('span');
        fallback.className = 'order-photo-placeholder';
        fallback.textContent = 'Sin foto';
        fallback.setAttribute('aria-label', product.name + ' · Sin foto');
        photos.append(fallback);
      }
    }
    if (included.length > 3) {
      const extra = document.createElement('span');
      extra.className = 'order-photo-count';
      extra.textContent = '+' + (included.length - 3);
      extra.setAttribute('aria-label', (included.length - 3) + ' productos adicionales');
      photos.append(extra);
    }
    row.querySelector('.account-order-id strong').textContent = order.number;
    const time = row.querySelector('time');
    time.dateTime = order.purchased.toISOString();
    time.textContent = 'Compra · ' + historyDate.format(order.purchased);
    const deliveryLabel = order.state === 'delivered' ? 'Entrega realizada' : 'Entrega programada';
    row.querySelector('[data-history-delivery-list]').textContent = deliveryLabel + ' · ' + historyDeliveryDate(order.delivery);
    setOrderState(row.querySelector('.order-state'), order.state);
    const total = order.items ? order.total : [...order.lines].reduce((amount, [key, quantity]) =>
      amount + cartProduct(key).variant.price * quantity, order.shipping);
    row.querySelector('[data-history-total]').textContent = order.shipping_pending
      ? currency.format(order.subtotal) + ' · Envío por confirmar'
      : currency.format(total);
    const button = row.querySelector('button');
    button.setAttribute('aria-label', 'Ver detalle de ' + order.number);
    button.addEventListener('click', () => goTo('/mi-cuenta/pedidos/' + order.number));
    list.append(row);
  }
}

function renderAccountOverview() {
  const recent = sortedAccountOrders().slice(0, 4);
  renderOrderRows(accountPanel.querySelector('.account-recent-orders'), recent);
  accountPanel.querySelector('.recent-orders-empty').hidden = recent.length > 0;
  const address = savedAddresses.find(item => item.preferred);
  accountPanel.querySelector('[data-main-address-label]').textContent = address?.label || '';
  accountPanel.querySelector('[data-main-address]').textContent = address ? formatAddress(address) : 'Aún no tienes una dirección principal.';
  accountPanel.querySelector('[data-overview-name]').textContent = demoProfile.fullName;
  accountPanel.querySelector('[data-overview-phone]').textContent = demoProfile.phone ? '+502 ' + demoProfile.phone : 'Sin registrar';
}

function renderAccountOrders() {
  const orders = sortedAccountOrders().filter(order => orderFilter === 'all'
    || (orderFilter === 'active' ? !['delivered', 'cancelled'].includes(order.state) : order.state === orderFilter));
  const empty = accountPanel.querySelector('.account-orders-empty');
  empty.hidden = orders.length > 0;
  empty.textContent = orderFilter === 'all' ? 'Aún no tienes pedidos.' : 'No hay pedidos con este filtro.';
  for (const button of accountPanel.querySelectorAll('[data-order-filter]')) {
    button.setAttribute('aria-pressed', String(button.dataset.orderFilter === orderFilter));
  }
  renderOrderRows(accountPanel.querySelector('.account-all-orders'), orders);
}

for (const button of accountPanel.querySelectorAll('[data-order-filter]')) {
  button.addEventListener('click', () => {
    orderFilter = button.dataset.orderFilter;
    renderAccountOrders();
  });
}

function addOrderDownload(container, number, receipt = null) {
  container.querySelector('[data-pdf-download]')?.remove();
  const group = document.createElement('div');
  group.dataset.pdfDownload = '';
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'order-secondary';
  button.textContent = 'Descargar pedido (PDF)';
  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  group.append(button, status);
  container.append(group);
  button.addEventListener('click', async () => {
    button.disabled = true;
    status.textContent = '';
    try { await commercial.downloadOrder(number, receipt); }
    catch { status.textContent = 'No se pudo descargar el documento. Intenta nuevamente.'; }
    finally { button.disabled = false; }
  });
}

function showOrderDetail(order) {
  const section = accountPanel.querySelector('[data-account-view=order-detail]');
  section.querySelector('[data-history-number]').textContent = order.number;
  if (commercial && order.items) addOrderDownload(section.querySelector('[data-history-summary]').parentElement, order.number);
  setOrderState(section.querySelector('[data-history-state]'), order.state);
  section.querySelector('[data-history-delivery-label]').textContent = order.state === 'delivered' ? 'Fecha de entrega realizada' : 'Fecha de entrega programada';
  section.querySelector('[data-history-tracking]').textContent = 'Seguimiento · ' + orderStates[order.state];
  section.querySelector('[data-history-purchased]').textContent = historyDate.format(order.purchased);
  section.querySelector('[data-history-delivery]').textContent = historyDeliveryDate(order.delivery);
  section.querySelector('[data-history-address]').textContent = order.address;
  section.querySelector('[data-history-payment]').textContent = ({ cash: 'Efectivo', transfer: 'Transferencia bancaria' })[order.payment] || order.payment;
  orderSummary(section.querySelector('[data-history-summary]'), order.lines, order.shipping, order.items ? order : null);
  showAccountView('order-detail');
}

const categoryRoutes = developmentCatalog ? Object.fromEntries([['todos', '/productos'], ...developmentCatalog.categories.map(category => [category.slug, '/productos/' + category.slug])]) : {
  todos: '/productos',
  jabones: '/productos/jabones',
  cuerpo: '/productos/cuidado-facial-corporal',
  cabello: '/productos/cuidado-capilar',
  desodorantes: '/productos/desodorantes',
};
const catalogPage = document.querySelector('#catalogo');
const staticPages = new Map([
  ['/', listing],
  ['/nuestra-esencia', document.querySelector('#esencia')],
  ['/contacto', document.querySelector('#contact-page')],
  ['/puntos-de-venta', document.querySelector('#locations-page')],
  ['/checkout', checkout],
  ['/pedido-demo', confirmation],
]);
const missingPage = document.querySelector('#missing-page');
const policyPage = document.querySelector('#policy-page');
const policyAliases = new Map([['/envios-y-entregas', '/envios-y-devoluciones'], ['/cambios-y-devoluciones', '/envios-y-devoluciones']]);
const policyArticles = new Map([...policyPage.querySelectorAll('[data-policy]')].map(article => [article.dataset.policy, article]));
const routePages = [...staticPages.values(), catalogPage, detail, accountPanel, policyPage, missingPage];
const embeddedPreview = document.querySelector('meta[name=ohana-embedded-preview]') !== null;
const metadata = JSON.parse(document.querySelector('#route-metadata').textContent);
const metaDescription = document.querySelector('meta[name=description]');
const menuLinks = [...document.querySelectorAll('.header nav [data-route]')];
const savedAddressForm = document.querySelector('#saved-address-form');
const addressDialog = document.querySelector('#address-dialog');
const checkoutAddressChoice = document.querySelector('#checkout-address-choice');
const checkoutAddressLabel = document.querySelector('#checkout-address-label');
const checkoutAddressStatus = document.querySelector('#checkout-address-status');
const deliveryNames = ['department', 'municipality', 'zone', 'address', 'instructions'];
let savedAddresses = [];
let editingAddress = null;
let checkoutAddressOwner = null;
let appliedDelivery = null;
let nextAddressId = 1;

for (const department of departments) {
  savedAddressForm.elements.department.add(new Option(department, department));
}

const demoCredentials = new Map([
  ['maria@example.com', { password: 'OhanaDemo1!', phone: '55550101', fullName: 'María López' }],
  ['sofia@example.com', { password: 'OhanaDemo2!', phone: '55550102', fullName: 'Sofía Martínez' }],
]);
const demoCustomers = new Map();

function readDelivery(fields) {
  return Object.fromEntries(deliveryNames.map(name => [name, fields[name].value.trim()]));
}

function formatAddress(delivery) {
  const { address, zone, municipality, department, instructions } = delivery;
  return [address, zone && 'Zona ' + zone.replace(/^zona\s+/i, ''), municipality, department, instructions].filter(Boolean).join(', ');
}

function resetDemoCustomers() {
  demoCustomers.clear();
  const fixtureAddresses = [
    [
      ['Casa', 'Guatemala', 'Mixco', '4', 'Calle Ficticia 101', 'Portón café'],
      ['Trabajo', 'Guatemala', 'Guatemala', '10', 'Avenida de Prueba 202', 'Recepción'],
      ['Dirección alternativa', 'Sacatepéquez', 'Antigua Guatemala', '', 'Calle Inventada 303', 'Entrada principal'],
    ],
    [
      ['Casa', 'Guatemala', 'Villa Nueva', '3', 'Calle de Ejemplo 404', 'Portón blanco'],
      ['Dirección familiar', 'Escuintla', 'Escuintla', '', 'Avenida Ficticia 505', 'Tocar el timbre'],
    ],
  ];
  const fixtureOrders = [
    [
      ['delivered', 'jabon/0', 2, 30, -27, 0, 'Efectivo'],
      ['delivered', 'tallow/1', 1, 18, -15, 1, 'Transferencia bancaria'],
      ['preparing', 'desodorante/0', 2, 3, 2, 0, 'Efectivo'],
      ['onTheWay', 'tallow/0', 3, 1, 0, 2, 'Transferencia bancaria'],
    ],
    [
      ['received', 'shampoo/0', 1, 3, 3, 0, 'Efectivo'],
      ['confirmed', 'jabon/0', 3, 2, 2, 1, 'Transferencia bancaria'],
      ['cancelled', 'desodorante/0', 1, 1, 4, 0, 'Efectivo'],
    ],
  ];
  const today = Date.parse(deliveryDates().today + 'T12:00:00Z');
  const day = 86400000;
  [...demoCredentials].forEach(([email, { fullName, phone }], index) => {
    const addresses = fixtureAddresses[index].map(([label, department, municipality, zone, address, instructions], position) => ({
      id: 'fixture-' + position, label, department, municipality, zone, address, instructions, preferred: position === 0,
    }));
    const orders = fixtureOrders[index].map(([state, key, quantity, daysAgo, deliveryOffset, addressIndex, payment], position) => ({
      number: 'DEMO-C00' + (index + 1) + '-' + String(position + 1).padStart(4, '0'),
      purchased: new Date(today - daysAgo * day),
      delivery: new Date(today + deliveryOffset * day).toISOString().slice(0, 10),
      state, lines: new Map([[key, quantity]]), shipping: shippingRate,
      address: formatAddress(addresses[addressIndex]), payment,
    }));
    demoCustomers.set(email, { profile: { fullName, email, phone }, addresses, orders });
  });
}

function getDemoCustomer(key, profile) {
  if (!demoCustomers.has(key)) demoCustomers.set(key, { profile, addresses: [], orders: [] });
  return demoCustomers.get(key);
}

function resetAddressEditor() {
  editingAddress = null;
  savedAddressForm.reset();
  for (const field of savedAddressForm.querySelectorAll('input, select, textarea')) field.setCustomValidity('');
  document.querySelector('#address-form-title').textContent = 'Agregar dirección';
}

function openAddressEditor(address = null) {
  resetAddressEditor();
  editingAddress = address;
  if (address) {
    document.querySelector('#address-form-title').textContent = 'Editar dirección';
    for (const name of ['label', ...deliveryNames]) savedAddressForm.elements[name].value = address[name];
  }
  addressDialog.showModal();
  savedAddressForm.elements.label.focus();
}

function addressAction(label, callback) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'order-link';
  button.textContent = label;
  button.addEventListener('click', callback);
  return button;
}

function renderAddresses() {
  const list = accountPanel.querySelector('.saved-addresses');
  list.replaceChildren();
  const addCard = document.createElement('li');
  addCard.className = 'address-add-card';
  const add = addressAction('Agregar dirección', () => openAddressEditor());
  add.className = 'address-add';
  const plus = document.createElement('span');
  plus.textContent = '+';
  plus.setAttribute('aria-hidden', 'true');
  add.prepend(plus);
  addCard.append(add);
  list.append(addCard);

  for (const address of savedAddresses) {
    const item = document.createElement('li');
    item.classList.toggle('is-preferred', address.preferred);
    const title = document.createElement('strong');
    title.textContent = address.label;
    item.append(title);
    if (address.preferred) {
      const badge = document.createElement('span');
      badge.className = 'address-preferred';
      badge.textContent = 'Predeterminada';
      item.append(badge);
    }
    const text = document.createElement('p');
    text.textContent = [
      address.address,
      address.municipality + ', ' + address.department,
      address.zone && 'Zona ' + address.zone.replace(/^zona\s+/i, ''),
      address.instructions,
    ].filter(Boolean).join('\n');
    const actions = document.createElement('div');
    actions.className = 'address-actions';
    const edit = addressAction('Editar', () => openAddressEditor(address));
    const remove = addressAction('Eliminar', () => {
      const prompt = document.createElement('span');
      prompt.textContent = '¿Eliminar esta dirección?';
      const cancel = addressAction('Cancelar', () => {
        actions.replaceChildren(...buttons);
        remove.focus();
      });
      const confirm = addressAction('Confirmar eliminación', async () => {
        if (commercial) { await commercialAction(async () => { await commercial.removeAddress(address.id); await refreshCommercial(); }); return; }
        savedAddresses.splice(savedAddresses.indexOf(address), 1);
        if (address.preferred && savedAddresses.length) savedAddresses[0].preferred = true;
        renderAddresses();
        list.querySelector('.address-add').focus();
      });
      actions.replaceChildren(prompt, confirm, cancel);
      cancel.focus();
    });
    const buttons = [edit, remove];
    if (!address.preferred) buttons.push(addressAction('Establecer como predeterminada', async () => {
      if (commercial) { await commercialAction(async () => { await commercial.saveAddress({ ...address, preferred: true }); await refreshCommercial(); }); return; }
      for (const candidate of savedAddresses) candidate.preferred = candidate === address;
      renderAddresses();
      accountStatus.textContent = 'Dirección predeterminada actualizada.';
      list.querySelector('.is-preferred button').focus();
    }));
    actions.append(...buttons);
    item.append(text, actions);
    list.append(item);
  }
}

function validateAddress(fields, label) {
  for (const field of [label, fields.department, fields.municipality, fields.address]) {
    field.setCustomValidity(field.value.trim() ? '' : 'Completa este campo.');
  }
  return [label, fields.department, fields.municipality, fields.address].every(field => field.reportValidity());
}

function addDemoAddress(fields, label) {
  const address = { ...readDelivery(fields), label: label.value.trim(), id: 'address-' + nextAddressId++, preferred: !savedAddresses.length };
  savedAddresses.push(address);
  return address;
}

savedAddressForm.addEventListener('submit', event => event.preventDefault());
savedAddressForm.addEventListener('input', event => event.target.setCustomValidity(''));
for (const id of ['cancel-address-edit', 'close-address-editor']) document.querySelector('#' + id).addEventListener('click', () => addressDialog.close());
addressDialog.addEventListener('close', () => { if (!addressDialog.open) resetAddressEditor(); });
document.querySelector('#save-address').addEventListener('click', async () => {
  const { elements } = savedAddressForm;
  if (!demoSignedIn || !validateAddress(elements, elements.label)) return;
  if (commercial) {
    await commercialAction(async () => {
      await commercial.saveAddress({ ...readDelivery(elements), id: editingAddress?.id, label: elements.label.value.trim(), preferred: editingAddress?.preferred });
      addressDialog.close();
      await refreshCommercial();
    });
    return;
  }
  if (editingAddress) Object.assign(editingAddress, readDelivery(elements), { label: elements.label.value.trim() });
  else addDemoAddress(elements, elements.label);
  addressDialog.close();
  renderAddresses();
  accountPanel.querySelector('.address-add').focus();
  accountStatus.textContent = 'Dirección guardada durante esta sesión.';
});

function restoreManualDelivery() {
  if (!appliedDelivery) return;
  for (const name of deliveryNames) {
    const field = orderForm.elements[name];
    if (field.value === appliedDelivery.values[name]) field.value = appliedDelivery.previous[name];
  }
  appliedDelivery = null;
}

function renderCheckoutAddresses() {
  const ownerChanged = checkoutAddressOwner !== signedInCustomer;
  const draft = ownerChanged ? checkoutDrafts.get(signedInCustomer) : null;
  const original = ownerChanged ? draft?.addressId : checkoutAddressChoice.value;
  if (ownerChanged && !draft && demoProfile) {
    for (const name of ['fullName', 'phone', 'email']) orderForm.elements[name].value = demoProfile[name] || '';
  }
  const addressField = document.querySelector('#checkout-saved-address');
  addressField.hidden = !demoSignedIn;
  document.querySelector('.checkout-save-address').hidden = !demoSignedIn || Boolean(commercial && !signedInCustomer?.linked);
  checkoutAddressChoice.replaceChildren(new Option('Usar otra dirección', ''));
  for (const address of savedAddresses) {
    checkoutAddressChoice.add(new Option(address.label + (address.preferred ? ' · Predeterminada' : ''), address.id));
  }
  const selected = savedAddresses.find(address => address.id === original);
  if (selected) checkoutAddressChoice.value = selected.id;
  else if (original) restoreManualDelivery();
  if (ownerChanged && !draft) {
    const preferred = savedAddresses.find(address => address.preferred);
    if (preferred) {
      checkoutAddressChoice.value = preferred.id;
      applyCheckoutAddress(preferred);
    }
  }
  checkoutAddressOwner = signedInCustomer;
}

function applyCheckoutAddress(address) {
  if (!address) return;
  const previous = Object.fromEntries(deliveryNames.map(name => [name, orderForm.elements[name].value]));
  const values = Object.fromEntries(deliveryNames.map(name => [name, address[name]]));
  appliedDelivery = { previous, values };
  for (const name of deliveryNames) {
    orderForm.elements[name].value = values[name];
    orderForm.elements[name].setCustomValidity('');
  }
}

checkoutAddressChoice.addEventListener('change', () => {
  restoreManualDelivery();
  checkoutAddressStatus.textContent = '';
  applyCheckoutAddress(savedAddresses.find(item => item.id === checkoutAddressChoice.value));
  if (commercial) refreshCheckoutQuote();
});

document.querySelector('#checkout-save-address').addEventListener('click', async () => {
  if (!demoSignedIn || !validateAddress(orderForm.elements, checkoutAddressLabel)) return;
  if (commercial) {
    try {
      const label = checkoutAddressLabel.value.trim();
      const addressId = await commercial.saveAddress({ ...readDelivery(orderForm.elements), label });
      await refreshCommercial();
      if (addressId) {
        checkoutAddressChoice.value = addressId;
        applyCheckoutAddress(savedAddresses.find(item => item.id === addressId));
        refreshCheckoutQuote();
      }
      checkoutAddressLabel.value = '';
      checkoutAddressStatus.textContent = 'Dirección guardada.';
    } catch {
      checkoutAddressStatus.textContent = 'No se pudo guardar la dirección.';
    }
    return;
  }
  const address = addDemoAddress(orderForm.elements, checkoutAddressLabel);
  renderCheckoutAddresses();
  checkoutAddressChoice.value = address.id;
  checkoutAddressLabel.value = '';
  checkoutAddressStatus.textContent = 'Dirección guardada durante esta sesión.';
});

const checkoutSummary = document.querySelector('#checkout-summary');
const compactCheckout = matchMedia('(max-width: 700px)');
function updateCheckoutSummaryMode() {
  checkoutSummary.open = !compactCheckout.matches;
}
compactCheckout.addEventListener('change', updateCheckoutSummaryMode);
updateCheckoutSummaryMode();
resetDemoCustomers();

document.querySelector('#reset-demo')?.addEventListener('click', () => {
  setDemoSession(null, '');
  resetDemoCustomers();
  checkoutDrafts.clear();
  document.querySelector('#demo-reset-status').textContent = 'Perfiles, direcciones y pedidos de prueba restablecidos.';
});

function renderAccountRoute(path, message = '') {
  accountPanel.querySelector('#account-close').textContent = accountReturn === '/checkout' ? 'Volver al pedido' : 'Volver a la tienda';
  const sidebar = accountPanel.querySelector('.account-sidebar');
  sidebar.hidden = !demoSignedIn;
  const active = path.startsWith('/mi-cuenta/pedidos/') ? '/mi-cuenta/pedidos' : path;
  for (const link of sidebar.querySelectorAll('a')) {
    if (link.dataset.route === active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  resetSecurityForms();
  if (!demoSignedIn) {
    showAccountView('menu', message);
    return;
  }
  if (path === '/mi-cuenta/direcciones') showAccountView('addresses', message);
  else if (path.startsWith('/mi-cuenta/pedidos/')) {
    const order = accountOrders.find(item => item.number === path.split('/').at(-1));
    if (order) showOrderDetail(order);
    else showAccountView('orders', 'El pedido no está disponible en esta sesión.');
  } else {
    const view = { '/mi-cuenta/pedidos': 'orders', '/mi-cuenta/datos-personales': 'profile', '/mi-cuenta/seguridad': 'security' }[path] || 'overview';
    showAccountView(view, message);
  }
}

const accountPasswordForm = document.querySelector('#account-password-form');
const accountVerificationForm = document.querySelector('#account-verification-form');

function resetSecurityForms() {
  verificationChannel = null;
  document.querySelector('#account-password-options').open = false;
  accountVerificationForm.hidden = true;
  for (const form of [accountPasswordForm, accountVerificationForm]) {
    form.reset();
    for (const input of form.querySelectorAll('input')) input.setCustomValidity('');
  }
}

function renderSecurity() {
  for (const button of accountPanel.querySelectorAll('[data-verify-channel]')) {
    const channel = button.dataset.verifyChannel;
    const value = demoProfile[channel];
    const verified = Boolean(signedInCustomer.verification?.[channel]);
    const state = value ? (verified ? (commercial ? 'Verificado' : 'Verificado en la demostración') : 'Pendiente de verificación') : 'Sin registrar';
    accountPanel.querySelector('[data-security-status="' + channel + '"]').textContent = state;
    button.disabled = Boolean(commercial) || !value || verified;
  }
}

for (const form of [accountPasswordForm, accountVerificationForm]) {
  form.addEventListener('submit', event => event.preventDefault());
  form.addEventListener('input', event => {
    event.target.setCustomValidity('');
    accountStatus.textContent = '';
  });
}
document.querySelector('#account-password-save').addEventListener('click', async () => {
  if (!demoSignedIn) return;
  const { newPassword, confirmPassword } = accountPasswordForm.elements;
  newPassword.setCustomValidity(newPassword.value.trim().length < 8 ? 'Usa al menos 8 caracteres.' : '');
  confirmPassword.setCustomValidity(newPassword.value === confirmPassword.value ? '' : 'Las contraseñas deben coincidir.');
  if (!accountPasswordForm.reportValidity()) return;
  if (commercial) {
    await commercialAction(async () => {
      await commercial.password(newPassword.value);
      accountPasswordForm.reset();
      accountStatus.textContent = 'Contraseña actualizada.';
    });
    return;
  }
  accountPasswordForm.reset();
  accountStatus.textContent = 'Cambio de contraseña simulado. Las credenciales de acceso siguen vigentes.';
});
for (const button of accountPanel.querySelectorAll('[data-verify-channel]')) {
  button.addEventListener('click', () => {
    if (!demoSignedIn) return;
    verificationChannel = button.dataset.verifyChannel;
    accountVerificationForm.reset();
    const field = accountVerificationForm.elements.verificationCode;
    field.setCustomValidity('');
    accountVerificationForm.querySelector('[data-security-instructions]').textContent =
      'Código de prueba para ' + (verificationChannel === 'email' ? 'correo' : 'teléfono') + ': ' + demoCode + '.';
    accountVerificationForm.hidden = false;
    field.focus();
  });
}
document.querySelector('#account-verify').addEventListener('click', () => {
  if (!demoSignedIn || !verificationChannel) return;
  const field = accountVerificationForm.elements.verificationCode;
  field.setCustomValidity(field.value.trim() === demoCode ? '' : 'Escribe el código de prueba que aparece arriba.');
  if (!accountVerificationForm.reportValidity()) return;
  signedInCustomer.verification ??= {};
  signedInCustomer.verification[verificationChannel] = true;
  resetSecurityForms();
  renderSecurity();
  accountStatus.textContent = 'Verificación simulada completada.';
});

const siteBase = (document.querySelector('meta[name=ohana-site-base]')?.content || '').replace(/\/$/, '');

function currentPath() {
  const path = embeddedPreview ? location.hash.slice(1) : location.pathname.slice(siteBase.length);
  return path.replace(/\/+$/, '') || '/';
}

function routeHref(path) {
  return embeddedPreview ? (developmentCatalog ? location.pathname : '') + '#' + path : siteBase + path + (path.startsWith('/producto/') ? '/' : '');
}

function goTo(path, pointer = false) {
  if (currentPath() !== path) {
    if (embeddedPreview) {
      location.hash = path;
      return;
    }
    history.pushState(null, '', routeHref(path));
  }
  navigate({ pointer });
}

function navigate({ pointer = false, initial = false } = {}) {
  const path = currentPath();
  if (path === '/checkout' || path === '/pedido-demo') dismissCartAdded();
  closeAccountMenu();
  if (authDialog.open) authDialog.close();
  if (addressDialog.open) addressDialog.close();
  for (const page of routePages) page.hidden = true;
  const category = Object.keys(categoryRoutes).find(key => categoryRoutes[key] === path);
  const routeKey = path.startsWith('/producto/') ? path.slice('/producto/'.length) : '';
  const product = routeKey ? products.get(productRoutes.get(routeKey) || routeKey) : null;
  const accountRoute = (!developmentCatalog || commercial) && /^\/mi-cuenta(?:\/(?:direcciones|datos-personales|seguridad)|\/pedidos(?:\/[\w-]+)?)?$/.test(path);
  let page = staticPages.get(path) || missingPage;
  if (path === '/pedido-demo' && !hasConfirmation) page = checkout;
  if (category) page = catalogPage;
  if (product) page = detail;
  if (accountRoute) page = accountPanel;
  if ((developmentCatalog?.production || commercial) && ((path === '/pedido-demo' && !hasConfirmation) || (path === '/checkout' && !commercial))) page = catalogPage;
  const policyPath = policyAliases.get(path) || path;
  const policyArticle = policyArticles.get(policyPath);
  if (policyArticle) {
    page = policyPage;
    for (const article of policyArticles.values()) article.hidden = article !== policyArticle;
    page.querySelector('h1').textContent = metadata[policyPath][0].replace(/ · OHANA$/, '');
  }
  page.hidden = false;
  if (category) {
    selectCategory(category);
  }
  if (product) {
    showProduct(product);
    if (!embeddedPreview && developmentCatalog?.production && product.webSlug) {
      const preferred = routeHref(productPath(product));
      if (location.pathname !== preferred) history.replaceState(history.state, '', preferred + location.search + location.hash);
    }
  }

  const catalogUnavailable = initial && developmentCatalog?.failed
    && (path.startsWith('/producto/') || path.startsWith('/productos/'));
  if (!embeddedPreview && developmentCatalog?.production && !catalogUnavailable) {
    const publicPath = product?.webSlug ? productPath(product)
      : policyArticle ? policyPath : category || ['/', '/nuestra-esencia', '/contacto'].includes(path) ? path : '';
    const canonical = document.querySelector('link[rel=canonical]');
    const robots = document.querySelector('meta[name=robots]');
    const fallback = document.querySelector('meta[name=ohana-fallback]');
    if (publicPath && (!initial || !fallback)) {
      const link = canonical || document.createElement('link');
      link.rel = 'canonical';
      link.href = 'https://ohananatural.com' + (publicPath === '/' ? publicPath : publicPath + '/');
      if (!canonical) document.head.append(link);
      if (!(initial && routeKey && path !== publicPath)) robots?.remove();
    } else {
      canonical?.remove();
      const directive = robots || document.createElement('meta');
      directive.name = 'robots';
      directive.content = 'noindex';
      if (!robots) document.head.append(directive);
    }
  }
  if (page === checkout) renderCheckout();
  if (accountRoute) renderAccountRoute(path);
  const heading = page.querySelector('h1');
  const pageMeta = product
    ? [product.seo_title || product.name + ' · OHANA', product.seo_description ?? product.summary ?? '']
    : (category && category !== 'todos' && categoriesById.has(category)
      ? [categoriesById.get(category) + ' · OHANA',
        developmentCatalog?.categories.find(item => item.slug === category)?.description?.trim()
          || metadata[path]?.[1] || 'Explora ' + categoriesById.get(category) + ' en OHANA.']
      : metadata[path] || (accountRoute ? metadata['/mi-cuenta'] : null));
  document.title = pageMeta ? pageMeta[0] : (heading?.textContent || 'OHANA') + ' · OHANA';
  metaDescription.content = pageMeta ? pageMeta[1] : metadata['/'][1];
  if (page !== checkout) {
    analyticsShipping = '';
    analyticsPayment = '';
  }
  trackCurrentRoute = () => {
    if (!analytics) return;
    const accountPath = /^\/mi-cuenta\/pedidos\/.+/.test(path) ? '/mi-cuenta/pedidos/detalle' : path;
    const locationPath = product?.webSlug ? productPath(product) + '/'
      : category || staticPages.has(path) || policyArticle || accountRoute ? accountPath : '/404';
    const trackableTitle = product || category || (!accountRoute && page !== missingPage)
      ? document.title
      : accountRoute ? 'Mi cuenta · OHANA' : 'Página no encontrada · OHANA';
    if (!analytics.page(locationPath, trackableTitle)) return;
    if (category) {
      const items = [...catalog.children].filter(card => !card.hidden).slice(0, 200)
        .map((card, index) => {
          const item = analyticsItem(products.get(card.dataset.product));
          return item && { ...item, index };
        }).filter(Boolean);
      if (items.length) analytics.send('view_item_list', { item_list_id: category, items });
    }
    if (product) {
      const selected = detail.querySelector('.variant-options :checked');
      const item = analyticsItem(product, product.variants[Number(selected?.value)]);
      if (item) commerceEvent('view_item', [item]);
    }
    if (page === checkout && demoCart.size) commerceEvent('begin_checkout', analyticsCart());
  };
  trackCurrentRoute();
  updateDockVisibility();
  const menuPath = category || product ? '/productos' : path;
  for (const link of menuLinks) {
    if (link.dataset.route === menuPath) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  document.querySelector('.skip').href = '#' + page.id;
  if (!initial) window.scrollTo(0, 0);
  if (category && !searchPanel.hidden) searchInput.focus({ preventScroll: true });
  else if (heading) {
    if (heading.matches('#essence-title, #catalog-title')) {
      heading.classList.toggle('pointer-focus', pointer || initial);
      heading.addEventListener('blur', () => heading.classList.remove('pointer-focus'), { once: true });
    }
    heading.focus({ preventScroll: true });
  }
}

document.addEventListener('click', event => {
  const link = event.target.closest('a[data-route]');
  if (analytics && !event.defaultPrevented && event.button === 0 && link?.dataset.route.startsWith('/producto/') && (catalog.contains(link) || detail.contains(link))) {
    const key = link.dataset.route.slice('/producto/'.length);
    const product = products.get(productRoutes.get(key) || key);
    const item = product && analyticsItem(product);
    if (item) analytics.send('select_item', { item_list_id: catalog.contains(link) ? selectedCategory : 'relacionados', items: [item] });
  }
  if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  goTo(link.dataset.route, event.detail > 0);
});
document.querySelector('.skip').addEventListener('click', event => {
  event.preventDefault();
  const page = routePages.find(section => !section.hidden);
  const heading = page.querySelector('h1');
  if (heading) {
    heading.tabIndex = -1;
    heading.focus();
    heading.scrollIntoView({ block: 'start' });
  }
});
if (embeddedPreview) window.addEventListener('hashchange', navigate);
else {
  history.scrollRestoration = 'manual';
  window.addEventListener('popstate', navigate);
}
function handleQuickPurchase(event) {
  const button = event.target.closest('button[data-quick-add]');
  if (!button || button.disabled) return;
  const top = window.scrollY;
  if (addCartQuantity(products.get(button.dataset.quickAdd), 0, 1)) window.scrollTo(0, top);
}

catalog.addEventListener('click', handleQuickPurchase);
detail.addEventListener('click', handleQuickPurchase);
initQuickPurchase();
let commercialRevision = 0;
async function refreshCommercial() {
  const revision = ++commercialRevision;
  const customer = await commercial.customer();
  if (revision === commercialRevision) setDemoSession(customer, customer && !customer.linked ? (customer.enrollment === 'needs_profile' ? 'Completa tu nombre y WhatsApp en Mis datos personales para activar tu ficha.' : 'Tu cuenta está verificada. OHANA revisará el vínculo con tu ficha.') : '');
}
async function commercialAction(action) {
  try { await action(); }
  catch { accountStatus.textContent = 'No se pudo completar el cambio. Si tu ficha requiere revisión, contacta a OHANA.'; }
}
if (commercial) {
  profileForm.elements.email.readOnly = true;
  window.addEventListener('ohana-auth-return', event => {
    const { message, recovery } = event.detail;
    if (message) notifySession('Mi cuenta', message);
    if (recovery && !message) void commercialAction(async () => {
      await refreshCommercial();
      if (demoSignedIn) {
        goTo('/mi-cuenta/seguridad');
        document.querySelector('#account-password-options').open = true;
      }
    });
  });
  commercial.observe((event, session) => {
    if (event === 'SIGNED_OUT') { ++commercialRevision; setDemoSession(null, 'Sesión cerrada.'); }
    if (event === 'INITIAL_SESSION' && session) {
      setTimeout(() => void commercialAction(async () => {
        await refreshCommercial();
        if (event === 'PASSWORD_RECOVERY') {
          goTo('/mi-cuenta/seguridad');
          document.querySelector('#account-password-options').open = true;
        }
      }), 0);
    }
  });
}
try {
  analytics = globalThis.ohanaInitAnalytics?.(() => {
    analyticsShipping = '';
    analyticsPayment = '';
    trackCurrentRoute();
    dockWasVisible = false;
    trackCartDock();
  });
  dockWasVisible = false;
} catch { /* Analytics never gates shopping. */ }
document.addEventListener('click', event => {
  if (!analytics || event.defaultPrevented) return;
  const hostname = event.target.closest('a[href]')?.hostname;
  if (['wa.me', 'api.whatsapp.com', 'web.whatsapp.com'].includes(hostname)) analytics.send('click_whatsapp');
  if (['instagram.com', 'www.instagram.com'].includes(hostname)) analytics.send('click_instagram');
});
navigate({ initial: true });
if (globalThis.ohanaCommercialFlow) openCommercialCode(globalThis.ohanaCommercialFlow);

const contactForm = document.querySelector('.contact-form');
const contactSend = contactForm.querySelector('#contact-send');
const contactStatus = contactForm.querySelector('.contact-status');

contactForm.addEventListener('input', event => {
  event.target.setCustomValidity('');
  if (!contactSend.disabled) contactStatus.textContent = '';
});
contactForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (contactSend.disabled) return;
  for (const name of ['fullName', 'subject', 'message']) {
    const field = contactForm.elements.namedItem(name);
    field.setCustomValidity(field.value.trim() ? '' : 'Completa este campo.');
  }
  if (!contactForm.reportValidity()) return;

  const data = Object.fromEntries(new FormData(contactForm));
  contactSend.disabled = true;
  contactForm.setAttribute('aria-busy', 'true');
  contactStatus.textContent = 'Enviando mensaje…';
  try {
    const response = await fetch(contactOrigin + '/functions/v1/web-contact', {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(20000),
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (response.status === 429) {
      contactStatus.textContent = 'Espera unos minutos antes de volver a enviar el mensaje.';
    } else if (response.status === 400) {
      contactStatus.textContent = 'Revisa los campos del formulario y vuelve a intentarlo.';
    } else if (response.ok && (await response.json()).ok === true) {
      contactForm.reset();
      contactStatus.textContent = 'Tu mensaje se envió correctamente. Gracias por escribirnos.';
    } else {
      throw new Error('No se pudo enviar');
    }
  } catch {
    contactStatus.textContent = 'No pudimos confirmar el envío. Puedes escribirnos a contacto@ohananatural.com.';
  } finally {
    contactSend.disabled = false;
    contactForm.removeAttribute('aria-busy');
  }
});

function initQuickPurchase() {
  for (const card of catalog.querySelectorAll('[data-product]')) {
    const product = products.get(card.dataset.product);
    const variants = product.variants;
    const soldOut = variants.every(variant => variant.available === false);
    const hasPrice = variants.some(variant => Number.isFinite(variant.price));
    const addDirect = !soldOut && hasPrice && variants.length === 1;
    let action;
    if (soldOut || addDirect) {
      action = document.createElement('button');
      action.type = 'button';
      action.disabled = soldOut;
      action.textContent = soldOut ? (variants.some(variant => variant.availability === 'Consultar disponibilidad') ? 'Consultar disponibilidad' : 'Agotado') : 'Agregar al carrito';
      if (addDirect) action.dataset.quickAdd = product.slug;
    } else {
      action = document.createElement('a');
      action.dataset.route = productPath(product);
      action.href = routeHref(action.dataset.route);
      action.textContent = hasPrice ? 'Elegir presentación' : 'Consultar producto';
    }
    action.className = 'quick-purchase';
    action.setAttribute('aria-label', action.textContent + ' · ' + product.name);
    card.querySelector('.product-info').append(action);
  }
}
