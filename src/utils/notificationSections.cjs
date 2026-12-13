const normalize = value => String(value ?? '').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();

function getNotificationSections(notifications, query, language, unknownDate) {
  const words = normalize(query).trim().split(/\s+/).filter(Boolean);
  const locale = language && language !== 'en' ? language : 'en-GB';
  const label = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric' });
  const ordered = notifications
    .filter(({ title, message, body }) => {
      const text = normalize([title, message, body].filter(Boolean).join(' '));
      return words.every(word => text.includes(word));
    })
    .map(item => {
      const date = new Date(item.created_at ?? NaN);
      return { item, date, timestamp: Number.isFinite(date.getTime()) ? date.getTime() : -Infinity };
    })
    .sort((first, second) => second.timestamp - first.timestamp);

  const sections = new Map();
  for (const { item, date, timestamp } of ordered) {
    const hasDate = Number.isFinite(timestamp);
    const key = hasDate ? date.toDateString() : 'undated';
    if (!sections.has(key)) sections.set(key, { key, title: hasDate ? label.format(date) : unknownDate, data: [] });
    sections.get(key).data.push(item);
  }
  return [...sections.values()];
}

module.exports = { getNotificationSections };
