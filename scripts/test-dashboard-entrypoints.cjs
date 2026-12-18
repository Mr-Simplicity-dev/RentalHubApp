const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('tenant/landlord dashboard uses the DashboardKit layout once, without stacked duplicates', () => {
  const src = fs.readFileSync('src/screens/dashboard/DashboardScreen.js', 'utf8');
  // New layout present exactly once each; no old hero/stat-card stack above it.
  for (const component of ['StatusCard', 'MainActions', 'ServiceGrid', 'PromoCard']) {
    assert.equal((src.match(new RegExp(`<${component}\\b`, 'g')) || []).length, 1, component);
  }
  assert.doesNotMatch(src, /<DashboardHero\b|<PremiumHero\b/);
  // Landlord Add Property is a main circular action, not hidden behind a More toggle.
  assert.match(src, /label: ui\('Add Property'\)[^}]*navigate\('AddProperty'\)/);
  assert.doesNotMatch(src, /label: ui\('More'\)/);
  // Tenant main actions do not repeat the Pay Rent destination as Transactions.
  assert.doesNotMatch(src, /label: ui\('Transactions'\)[^}]*navigate\('PaymentHistory'\)[^}]*label: ui\('Saved'\)/);
  assert.match(src, /label: ui\('Agreements'\)[^}]*navigate\('TenancyAgreements'\)/);
  // Survey gate and notification bell stay on the dashboard.
  assert.match(src, /surveyStatus\.required/);
  assert.match(src, /<NotificationBell\b/);
});
