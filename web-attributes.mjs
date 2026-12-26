const order = new Intl.Collator('es', { sensitivity: 'base', numeric: true });
const compare = (a, b) => (a.display_order ?? 0) - (b.display_order ?? 0) || order.compare(a.name, b.name) || a.id.localeCompare(b.id);

export function attributeModel(data = {}, productIds) {
  const groups = (data.groups ?? []).slice().sort(compare);
  const groupsById = new Map(groups.map(group => [group.id, group]));
  const attributes = new Map((data.attributes ?? []).filter(a => groupsById.has(a.group_id))
    .map(a => [a.id, a]));
  const byProduct = new Map((data.products ?? []).filter(p => productIds.has(p.product_id))
    .map(p => [p.product_id, new Set(p.attribute_ids.filter(id => attributes.has(id)))]));
  const assigned = new Set([...byProduct.values()].flatMap(ids => [...ids]));
  const ordered = groups.map(group => ({ ...group, attributes: [...attributes.values()]
    .filter(a => a.group_id === group.id && assigned.has(a.id)).sort(compare) }));
  const filters = ordered.map(group => ({ ...group, attributes: group.attributes.filter(a => a.use_as_filter) }))
    .filter(group => group.attributes.length);
  const visible = ordered.flatMap(group => group.attributes).filter(a => a.show_on_product);
  return { filters, byProduct, ribbon: id => visible.filter(a => byProduct.get(id)?.has(a.id)) };
}

export function matchesAttributeGroups(ids, selections) {
  return selections.every(group => group.some(id => ids?.has(id)));
}

export function escapeAttributeText(value) {
  return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
}

export function attributeIcon(attribute) {
  return /^attribute-icons\/[a-z0-9-]+\.(?:svg|png)$/.test(attribute.icon ?? '')
    ? '<img class="web-attribute-icon" src="' + attribute.icon + '" width="20" height="20" alt="" decoding="async">'
    : '<svg class="web-attribute-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><circle cx="12" cy="12" r="5"/></svg>';
}

export function attributeRibbon(attributes) {
  if (!attributes.length) return '';
  return '<ul class="web-attribute-ribbon" aria-label="Atributos del producto">' + attributes.map(attribute =>
    '<li>' + attributeIcon(attribute) + '<span>' + escapeAttributeText(attribute.name) + '</span></li>').join('') + '</ul>';
}
