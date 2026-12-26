import { attributeIcon, matchesAttributeGroups } from './web-attributes.mjs';

export function catalogAttributeFilters(catalog, model, onChange) {
  const panel = catalog.querySelector('.catalog-attributes');
  const groups = panel.querySelector('.catalog-attribute-groups');
  const count = panel.querySelector('.catalog-filter-count');
  const chips = catalog.querySelector('.catalog-filter-chips');
  const clear = catalog.querySelector('.catalog-filter-clear');
  const results = catalog.querySelector('.catalog-results');
  const options = new Map();
  const selected = new Set();
  let selections = [];
  panel.hidden = !model.filters.length;
  panel.open = matchMedia('(min-width: 701px)').matches && !panel.hidden;

  for (const group of model.filters) {
    const section = document.createElement('details');
    section.className = 'catalog-attribute-group';
    const title = document.createElement('summary');
    title.textContent = group.name;
    section.append(title);
    for (const attribute of group.attributes) {
      const option = document.createElement('label');
      const input = document.createElement('input');
      input.type = 'checkbox';
      const icon = document.createElement('span');
      icon.innerHTML = attributeIcon(attribute);
      const label = document.createElement('span');
      label.textContent = attribute.name;
      option.append(input, icon, label);
      section.append(option);
      options.set(attribute.id, { input, attribute });
      input.addEventListener('change', () => {
        if (input.checked) selected.add(attribute.id);
        else selected.delete(attribute.id);
        update();
      });
    }
    groups.append(section);
  }

  function update() {
    selections = model.filters.map(group => group.attributes.map(a => a.id).filter(id => selected.has(id)))
      .filter(ids => ids.length);
    count.textContent = selected.size ? '(' + selected.size + ')' : '';
    clear.hidden = !selected.size;
    chips.replaceChildren();
    for (const id of selected) {
      const { attribute, input } = options.get(id);
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'catalog-filter-chip';
      chip.textContent = attribute.name + ' \u00d7';
      chip.setAttribute('aria-label', 'Quitar filtro: ' + attribute.name);
      chip.addEventListener('click', () => {
        input.checked = false;
        selected.delete(id);
        update();
        panel.querySelector('summary').focus();
      });
      chips.append(chip);
    }
    onChange();
  }

  clear.addEventListener('click', () => {
    for (const id of selected) options.get(id).input.checked = false;
    selected.clear();
    update();
    panel.querySelector('summary').focus();
  });

  return {
    matches: productId => matchesAttributeGroups(model.byProduct.get(productId), selections),
    showCount: total => { results.textContent = total === 1 ? '1 producto' : total + ' productos'; },
  };
}
