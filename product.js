const catalog = document.querySelector('.products');
const detail = document.querySelector('#product-detail');
const listing = document.querySelector('#contenido');
const currency = new Intl.NumberFormat('es-GT', { style: 'currency', currency: 'GTQ' });
const pending = 'Informaci�n pendiente de confirmar.';
const products = new Map();
const tallow = {
  name: 'Whipped Tallow',
  description: 'Crema de sebo de res de ganado alimentado con pasto, pensada para el cuidado diario de la piel.',
  benefits: 'Ayuda a nutrir y suavizar la piel y a mantener su hidrataci�n.',
  variants: [
    { name: 'Piel sensible', price: 85, ingredients: 'Sebo de res de ganado alimentado con pasto, aceite de jojoba y cal�ndula.' },
    { name: 'Piel madura', price: 85, ingredients: 'Sebo de res de ganado alimentado con pasto y aceite esencial de incienso.' },
  ],
};

for (const card of catalog.querySelectorAll('article[data-product]')) {
  const slug = card.dataset.product;
  const name = card.querySelector('h3').textContent;
  const photo = card.querySelector('img');
  const price = Number(card.querySelector('.product-info > p')?.textContent.trim().slice(1)) || null;
  products.set(slug, {
    slug,
    name,
    photo,
    photos: [...card.querySelectorAll('figure img')],
    variants: [{ name: card.querySelector('.product-info div p')?.textContent || 'Presentaci�n por confirmar', price }],
    ...(slug === 'tallow' ? tallow : {}),
  });
}

function relatedCard(product) {
  const link = document.createElement('a');
  link.className = 'detail-card';
  link.href = '#producto/' + product.slug;
  if (product.photo) link.append(product.photo.cloneNode());
  const name = document.createElement('span');
  name.textContent = product.name;
  link.append(name);
  return link;
}

function showProduct(product) {
  detail.hidden = false;
  listing.hidden = true;
  const view = document.querySelector('#product-template').content.cloneNode(true);
  detail.replaceChildren(view);
  detail.querySelector('h1').textContent = product.name;
  detail.querySelector('.detail-summary').textContent = product.description || 'Detalles comerciales pendientes de confirmar.';
  detail.querySelector('[data-description]').textContent = product.description || pending;
  detail.querySelector('[data-benefits]').textContent = product.benefits || pending;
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
  const select = form.elements.variant;
  for (const [index, variant] of product.variants.entries()) {
    select.add(new Option(variant.name, index));
  }
  const status = form.querySelector('[role=status]');
  function updateVariant() {
    const variant = product.variants[Number(select.value)];
    detail.querySelector('.detail-price').textContent = variant.price === null ? 'Precio por confirmar' : currency.format(variant.price);
    detail.querySelector('[data-ingredients]').textContent = variant.ingredients || pending;
    detail.querySelector('.detail-availability').textContent = variant.price === null ? 'Disponibilidad por confirmar' : 'Disponible en demostraci�n';
    form.querySelector('button').disabled = variant.price === null;
    status.textContent = '';
  }
  select.addEventListener('change', updateVariant);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const variant = product.variants[Number(select.value)];
    if (variant.price === null) return;
    const quantity = form.elements.quantity.valueAsNumber;
    const key = product.slug + '/' + select.value;
    demoCart.set(key, (demoCart.get(key) || 0) + quantity);
    const total = [...demoCart.values()].reduce((sum, count) => sum + count, 0);
    status.textContent = `Agregado al carrito de demostraci�n. Unidades en el carrito: ${total}.`;
  });
  updateVariant();

  const related = [...products.values()].filter((item) => item.slug !== product.slug && item.photo);
  for (const item of related.slice(0, 3)) detail.querySelector('.detail-related').append(relatedCard(item));
  document.title = product.name + ' � OHANA';
  detail.querySelector('h1').focus();
  window.scrollTo(0, 0);
}

const demoCart = new Map();
const homeTitle = document.title;
function navigate() {
  const product = products.get(location.hash.slice('#producto/'.length));
  if (location.hash.startsWith('#producto/') && product) {
    showProduct(product);
    return;
  }
  const wasDetail = !detail.hidden;
  detail.hidden = true;
  listing.hidden = false;
  document.title = homeTitle;
  if (wasDetail) {
    const target = document.getElementById(location.hash.slice(1)) || catalog;
    target.scrollIntoView();
  }
}

window.addEventListener('hashchange', navigate);
navigate();

