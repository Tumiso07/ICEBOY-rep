// Submits the server-signed PayFast form. All fields (including the signature) come from our API;
// the merchant key's secret passphrase never touches the browser.
export function redirectToPayFast(payment) {
  if (!payment?.action) throw new Error('Online payment is not configured yet. Please contact us to complete your order.');
  const form = document.createElement('form');
  form.method = 'POST';
  form.action = payment.action;
  for (const [name, value] of Object.entries(payment.fields)) {
    const input = document.createElement('input');
    input.type = 'hidden';
    input.name = name;
    input.value = value;
    form.appendChild(input);
  }
  document.body.appendChild(form);
  form.submit();
}
