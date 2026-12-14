const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const parser = require('@babel/parser');
const walk = require('@babel/traverse').default;

const screen = fs.readFileSync('src/screens/home/PropertyAlertRequestScreen.js', 'utf8');
const ast = parser.parse(screen, { sourceType: 'module', plugins: ['jsx'] });
const declarations = new Map();
const components = [];
walk(ast, {
  VariableDeclarator({ node }) {
    if (node.init) declarations.set(node.id.name, screen.slice(node.init.start, node.init.end));
  },
  JSXOpeningElement({ node }) {
    components.push(screen.slice(node.start, node.end));
  },
});

function context(values = {}) {
  const ctx = vm.createContext({ URL, ...values });
  ctx.safeCheckoutUrl = vm.runInContext(declarations.get('safeCheckoutUrl'), ctx);
  return ctx;
}

test('property checkout accepts only a valid hosted Paystack URL', () => {
  const { safeCheckoutUrl } = context();
  assert.equal(safeCheckoutUrl('https://checkout.paystack.com/order-token'), 'https://checkout.paystack.com/order-token');
  for (const url of [
    'http://checkout.paystack.com/order', 'https://checkout.paystack.com.evil.test/order',
    'https://checkout.paystack.com@evil.test/order', 'https://x@checkout.paystack.com/order',
    'https://checkout.paystack.com:444/order', 'https://checkout.paystack.com/', 'intent://bank', null,
  ]) assert.equal(safeCheckoutUrl(url), '');
});

test('paid request saves its reference and uses the same embedded checkout as registration', async () => {
  const stored = [], pending = [];
  const ctx = context({
    submitting: { current: false }, paymentState: { reference: '' }, pendingRestored: true,
    configReady: true, validate: () => null, buildPayload: () => ({}), setLoading() {},
    pickObject: response => response.data, setPaymentState: payment => pending.push(payment),
    pendingStorageKey: 'test-pending', storageService: { setItem: async (...args) => stored.push(args) },
    propertyService: { requestPropertyAlert: async () => ({
      success: true, payment_required: true, data: {
        reference: 'TEST-REFERENCE', authorization_url: 'https://checkout.paystack.com/order-token', access_code: 'unused',
      },
    }) },
  });
  await vm.runInContext(declarations.get('submitRequest'), ctx)();
  assert.equal(pending[0].reference, 'TEST-REFERENCE');
  assert.equal(JSON.parse(stored[0][1]).authorizationUrl, 'https://checkout.paystack.com/order-token');
  assert.ok(!stored[0][1].includes('unused'));
  assert.doesNotMatch(screen, /Linking\.openURL|openNativeCheckout|Open Payment Options|Open Paystack checkout/);
  assert.equal(components.filter(c => c.includes('Continue securely')).length, 1);
  const modal = components.find(c => c.startsWith('<RegistrationCardCheckout'));
  assert.match(modal, /onClose=\{\(\) => setCheckoutOpen\(false\)\}/);
  assert.match(modal, /completePaidRequest\(paymentState\.reference\)/);
});

test('phone screen reports acceptance only when the send response succeeds', () => {
  const phone = fs.readFileSync('src/screens/auth/VerifyPhoneScreen.js', 'utf8');
  const start = phone.indexOf('const sendOtp =');
  const end = phone.indexOf('const verifyOtp =', start);
  const send = phone.slice(start, end);
  assert.match(send, /response\?\.success !== true/);
  assert.match(send, /Code requested/);
  assert.doesNotMatch(send, /OTP sent/);
});
