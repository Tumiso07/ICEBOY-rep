import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { api, errorMessage, fieldErrors } from '../lib/api';
import { assetUrl, money, shippingFor, DELIVERY_LABEL } from '../lib/format';
import { redirectToPayFast } from '../lib/payfast';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { Field } from '../components/ui';

const EMPTY = { fullName: '', email: '', phone: '', address: '', city: '', province: '', postalCode: '' };

function validate(f) {
  const e = {};
  if (f.fullName.trim().length < 3) e.fullName = 'Please enter your full name.';
  if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) e.email = 'Enter a valid email address.';
  if (!/^(\+27|0)[1-9]\d{8}$/.test(f.phone.replace(/[\s()-]/g, ''))) e.phone = 'Enter a valid SA number, e.g. 071 234 5678.';
  if (f.address.trim().length < 5) e.address = 'Please enter your street address.';
  if (f.city.trim().length < 2) e.city = 'Please enter your city or town.';
  if (!f.province) e.province = 'Choose a province.';
  if (!/^\d{4}$/.test(f.postalCode.trim())) e.postalCode = 'Postal code must be 4 digits.';
  return e;
}

const H2 = ({ children }) => <h2 className="mb-6 text-[12px] uppercase tracking-luxe">{children}</h2>;

export default function Checkout() {
  const { items, subtotal, clear } = useCart();
  const { user } = useAuth();
  const { shipping, provinces } = useSettings();
  const location = useLocation();
  const navigate = useNavigate();

  const [form, setForm] = useState(EMPTY);
  const [deliveryMethod, setDeliveryMethod] = useState(location.state?.deliveryMethod || 'STANDARD');
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [paying, setPaying] = useState(false);
  const [serverError, setServerError] = useState('');
  const [created, setCreated] = useState(null); // { order, accessToken, payment }

  useEffect(() => {
    if (user) setForm((f) => ({ ...f, fullName: f.fullName || user.name, email: f.email || user.email, phone: f.phone || user.phone || '' }));
  }, [user]);

  if (!items.length && !created) return <Navigate to="/cart" replace />;

  const set = (k) => (e) => {
    const next = { ...form, [k]: e.target.value };
    setForm(next);
    if (touched[k]) setErrors(validate(next));
  };
  const blur = (k) => () => {
    setTouched((t) => ({ ...t, [k]: true }));
    setErrors(validate(form));
  };

  const shippingCost = shippingFor(shipping, deliveryMethod, subtotal);
  const methods = shipping
    ? [{ id: 'STANDARD', ...shipping.standard }, { id: 'EXPRESS', ...shipping.express }, ...(shipping.collect?.enabled !== false ? [{ id: 'COLLECT', ...shipping.collect }] : [])]
    : [];

  const submit = async (e) => {
    e.preventDefault();
    const v = validate(form);
    setErrors(v);
    setTouched(Object.fromEntries(Object.keys(EMPTY).map((k) => [k, true])));
    if (Object.keys(v).length) {
      document.querySelector(`[name="${Object.keys(v)[0]}"]`)?.focus();
      return;
    }
    setSubmitting(true);
    setServerError('');
    try {
      const r = await api.post('/orders', {
        ...form,
        phone: form.phone.replace(/[\s()-]/g, ''),
        deliveryMethod,
        items: items.map((i) => ({ productId: i.productId, quantity: i.quantity, size: i.size, color: i.color })),
      });
      setCreated(r.data);
      window.scrollTo(0, 0);
    } catch (err) {
      setServerError(errorMessage(err));
      setErrors((prev) => ({ ...prev, ...fieldErrors(err) }));
    } finally {
      setSubmitting(false);
    }
  };

  const pay = () => {
    setPaying(true);
    setServerError('');
    try {
      clear();
      redirectToPayFast(created.payment);
    } catch (err) {
      setServerError(err.message);
      setPaying(false);
    }
  };

  const simulate = async () => {
    setPaying(true);
    try {
      await api.post(`/payments/simulate/${created.accessToken}`);
      clear();
      navigate(`/order/confirmation/${created.accessToken}`, { replace: true });
    } catch (err) {
      setServerError(errorMessage(err));
      setPaying(false);
    }
  };

  const input = (k, props = {}) => (
    <input name={k} value={form[k]} onChange={set(k)} onBlur={blur(k)} className={`input ${touched[k] && errors[k] ? 'input-error' : ''}`} aria-invalid={Boolean(touched[k] && errors[k])} {...props} />
  );
  const err = (k) => (touched[k] ? errors[k] : undefined);

  const summary = created
    ? { lines: created.order.items, subtotal: created.order.subtotal, shipping: created.order.shippingCost, total: created.order.total }
    : { lines: items, subtotal, shipping: shippingCost, total: subtotal + shippingCost };

  return (
    <div className="container-x pt-14 sm:pt-20">
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <h1 className="h-page">Checkout</h1>
        <p className="text-[11px] uppercase tracking-luxe text-muted">
          <span className={created ? '' : 'text-ink'}>1. Details</span>
          <span className="mx-3">—</span>
          <span className={created ? 'text-ink' : ''}>2. Review &amp; pay</span>
        </p>
      </div>

      {serverError && <div className="mt-8 border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{serverError}</div>}

      <div className="mt-12 grid gap-16 lg:grid-cols-12">
        <div className="lg:col-span-7">
          {!created ? (
            <form onSubmit={submit} noValidate className="space-y-14">
              <section>
                <H2>Contact</H2>
                {!user && (
                  <p className="mb-6 text-[13px] text-muted">
                    Checking out as a guest. <Link to="/login" state={{ from: '/checkout' }} className="link text-ink">Sign in</Link> to save this order to your account.
                  </p>
                )}
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field label="Full name" error={err('fullName')} className="sm:col-span-2">{input('fullName', { autoComplete: 'name' })}</Field>
                  <Field label="Email address" error={err('email')}>{input('email', { type: 'email', autoComplete: 'email' })}</Field>
                  <Field label="Phone number" error={err('phone')}>{input('phone', { type: 'tel', autoComplete: 'tel', placeholder: '071 234 5678' })}</Field>
                </div>
              </section>

              <section>
                <H2>Delivery address</H2>
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field label="Street address" error={err('address')} className="sm:col-span-2">{input('address', { autoComplete: 'street-address', placeholder: 'House number, street, suburb, complex/unit' })}</Field>
                  <Field label="City / town" error={err('city')}>{input('city', { autoComplete: 'address-level2' })}</Field>
                  <Field label="Province" error={err('province')}>
                    <select name="province" value={form.province} onChange={set('province')} onBlur={blur('province')} className={`input ${err('province') ? 'input-error' : ''}`}>
                      <option value="">Select province</option>
                      {provinces.map((p) => <option key={p}>{p}</option>)}
                    </select>
                  </Field>
                  <Field label="Postal code" error={err('postalCode')}>{input('postalCode', { inputMode: 'numeric', maxLength: 4, autoComplete: 'postal-code' })}</Field>
                </div>
              </section>

              <section>
                <H2>Delivery method</H2>
                <div className="space-y-3">
                  {methods.map((m) => {
                    const cost = shippingFor(shipping, m.id, subtotal);
                    return (
                      <label key={m.id} className={`flex cursor-pointer items-center justify-between gap-3 border px-5 py-4 text-[13px] transition-colors ${deliveryMethod === m.id ? 'border-ink' : 'border-line hover:border-ink/40'}`}>
                        <span className="flex items-center gap-4">
                          <input type="radio" name="deliveryMethod" checked={deliveryMethod === m.id} onChange={() => setDeliveryMethod(m.id)} className="accent-ink" />
                          <span>
                            <span className="block">{m.label}</span>
                            <span className="text-[12px] text-muted">{m.eta}</span>
                          </span>
                        </span>
                        <span>{cost === 0 ? 'Free' : money(cost)}</span>
                      </label>
                    );
                  })}
                </div>
              </section>

              <button disabled={submitting} className="btn-primary w-full">{submitting ? 'Please wait…' : 'Continue to review'}</button>
            </form>
          ) : (
            <div className="space-y-12">
              <section>
                <div className="mb-6 flex items-baseline justify-between">
                  <H2>Review — order {created.order.orderNumber}</H2>
                  <button onClick={() => setCreated(null)} disabled={paying} className="text-[12px] text-muted underline underline-offset-4 hover:text-ink">Edit details</button>
                </div>
                <div className="grid gap-8 border-y border-line py-8 text-[13px] sm:grid-cols-2">
                  <div>
                    <p className="label">Contact</p>
                    <p>{created.order.fullName}</p>
                    <p className="text-muted">{created.order.email}</p>
                    <p className="text-muted">{created.order.phone}</p>
                  </div>
                  <div>
                    <p className="label">Deliver to</p>
                    <p>{created.order.address}</p>
                    <p className="text-muted">{created.order.city}, {created.order.province}, {created.order.postalCode}</p>
                    <p className="mt-2">{DELIVERY_LABEL[created.order.deliveryMethod]}</p>
                  </div>
                </div>
              </section>
              <section>
                <H2>Payment</H2>
                <p className="text-[13px] text-muted">You will be redirected to PayFast to pay securely by card, Instant EFT and more. We never see or store your card details.</p>
                <button onClick={pay} disabled={paying} className="btn-primary mt-8 w-full">{paying ? 'Redirecting…' : `Pay ${money(created.order.total)} with PayFast`}</button>
                {created.payment.simulationAvailable && (
                  <button onClick={simulate} disabled={paying} className="btn-outline mt-3 w-full border-dashed">Simulate successful payment (development only)</button>
                )}
              </section>
            </div>
          )}
        </div>

        <aside className="lg:col-span-5">
          <div className="bg-frost p-6 sm:p-10 lg:sticky lg:top-28">
            <h2 className="text-[12px] uppercase tracking-luxe">Order summary</h2>
            <ul className="mt-8 space-y-5">
              {summary.lines.map((i) => (
                <li key={i.key || i.id} className="flex gap-4 text-[13px]">
                  <img src={assetUrl(i.image)} alt="" className="h-20 w-16 shrink-0 bg-stone object-cover" />
                  <div className="flex-1">
                    <p>{i.name}</p>
                    <p className="text-[12px] text-muted">{[i.color, i.size].filter(Boolean).join(' · ')} · Qty {i.quantity}</p>
                  </div>
                  <p>{money(i.price * i.quantity)}</p>
                </li>
              ))}
            </ul>
            <dl className="mt-8 space-y-3 border-t border-line pt-6 text-[13px]">
              <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd>{money(summary.subtotal)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Delivery ({DELIVERY_LABEL[created?.order.deliveryMethod || deliveryMethod]})</dt><dd>{summary.shipping === 0 ? 'Free' : money(summary.shipping)}</dd></div>
              <div className="flex justify-between border-t border-line pt-4 text-[15px]"><dt>Total</dt><dd>{money(summary.total)}</dd></div>
            </dl>
            <p className="mt-4 text-[11px] text-muted">{created ? 'Total confirmed by ICE BOY.' : 'All prices in South African Rand (ZAR).'}</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
