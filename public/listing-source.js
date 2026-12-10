export function listingSource(value) {
  if (typeof value !== 'string' || value.length > 600) return null;
  let url;
  try { url = new URL(value.trim()); } catch { return null; }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.port) return null;
  const host = url.hostname.replace(/^www\./, '');
  const path = url.pathname.replace(/\/+$/, '');
  if (host === 'zillow.com') {
    const match = path.match(/^\/homedetails\/(?:([\w-]+)\/)?(\d{1,20})_zpid$/i);
    if (!match) return null;
    const address = (match[1] || '').replace(/-([A-Z]{2})-(\d{5})$/i, ', $1 $2').replace(/-/g, ' ');
    return { site: 'Zillow', id: match[2], url: `https://www.zillow.com${path}/`, address };
  }
  if (host === 'streeteasy.com' && path.length <= 240 && /^\/(?:building\/[\w-]+(?:\/[\w-]+)?|(?:rental|sale)\/\d+)$/i.test(path)) {
    const canonical = path.toLowerCase();
    const [type, building, unit] = canonical.slice(1).split('/');
    const address = type === 'building' ? building.replace(/-/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase()) + (unit ? ` #${unit.toUpperCase()}` : '') : '';
    return { site: 'StreetEasy', id: `se:${canonical}`, url: `https://streeteasy.com${canonical}`, address };
  }
  return null;
}

export function addedListing(value) {
  const source = listingSource(value?.url);
  if (!source) return null;
  const field = (name, limit) => typeof value[name] === 'string' ? value[name].trim().slice(0, limit) : '';
  const address = field('address', 240);
  if (!address) return null;
  return {
    id: source.id,
    url: source.url,
    address,
    price: field('price', 32),
    rooms: field('rooms', 16),
    baths: field('baths', 16),
    yard: field('yard', 12),
    basement: field('basement', 12),
    notes: field('notes', 4000),
  };
}
