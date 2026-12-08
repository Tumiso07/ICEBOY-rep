import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Mail, Phone } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { assetUrl, money, dateTime, date, ORDER_STATUS, PAYMENT_STATUS, DELIVERY_LABEL, whatsappLink } from '../lib/format';
import { useToast } from '../context/ToastContext';
import { useSettings } from '../context/SettingsContext';
import { ErrorState, Field, PageLoader, Spinner, StatusBadge } from '../components/ui';
import { WhatsAppIcon } from '../components/icons';
import { AdminHeader } from './AdminLayout';

export default function OrderDetail() {
  const { id } = useParams();
  const toast = useToast();
  const { provinces } = useSettings();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [upd, setUpd] = useState({});
  const [delivery, setDelivery] = useState({});
  const [editDelivery, setEditDelivery] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = () =>
    api
      .get(`/admin/orders/${id}`)
      .then((r) => {
        const o = r.data.order;
        setData(r.data);
        setUpd({ status: o.status, paymentStatus: o.paymentStatus, courier: o.courier || '', trackingNumber: o.trackingNumber || '', adminNotes: o.adminNotes || '', note: '', notifyCustomer: true });
        setDelivery({ fullName: o.fullName, phone: o.phone, address: o.address, city: o.city, province: o.province, postalCode: o.postalCode, deliveryMethod: o.deliveryMethod });
      })
      .catch((e) => setError(errorMessage(e)));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => void load(), [id]);

  if (error) return <ErrorState message={error} />;
  if (!data) return <PageLoader />;
  const o = data.order;

  const save = async (payload) => {
    setSaving(true);
    try {
      await api.patch(`/admin/orders/${o.id}`, payload);
      toast('Order updated');
      setEditDelivery(false);
      await load();
    } catch (e) {
      toast(errorMessage(e), { type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const saveStatus = (e) => {
    e.preventDefault();
    if (upd.status === 'CANCELLED' && o.status !== 'CANCELLED' && !window.confirm('Cancel this order? Stock will be returned if it was paid.')) return;
    const payload = { status: upd.status, courier: upd.courier || null, trackingNumber: upd.trackingNumber || null, adminNotes: upd.adminNotes || null, notifyCustomer: upd.notifyCustomer };
    if (upd.note) payload.note = upd.note;
    if (upd.paymentStatus !== o.paymentStatus) payload.paymentStatus = upd.paymentStatus;
    save(payload);
  };

  return (
    <>
      <Link to="/admin/orders" className="mb-4 inline-flex items-center gap-2 text-sm text-muted hover:text-navy"><ArrowLeft className="h-4 w-4" /> Orders</Link>
      <AdminHeader title={o.orderNumber} subtitle={`Placed ${dateTime(o.createdAt)}${o.paidAt ? ` · Paid ${dateTime(o.paidAt)}` : ''}`}>
        <StatusBadge status={o.status} />
        <StatusBadge status={o.paymentStatus} type="payment" />
      </AdminHeader>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <section className="card divide-y divide-line">
            {o.items.map((i) => (
              <div key={i.id} className="flex items-center gap-4 p-4">
                <img src={assetUrl(i.image)} alt="" className="h-16 w-12 rounded-lg bg-frost object-cover" />
                <div className="flex-1 text-sm">
                  {i.productId ? <Link to={`/admin/products/${i.productId}`} className="font-semibold text-navy hover:text-ice">{i.name}</Link> : <p className="font-semibold">{i.name}</p>}
                  <p className="text-xs text-muted">{[i.color && `Colour: ${i.color}`, i.size && `Size: ${i.size}`].filter(Boolean).join(' · ')}</p>
                </div>
                <p className="text-sm text-muted">{money(i.price)} × {i.quantity}</p>
                <p className="w-24 text-right text-sm font-semibold">{money(i.price * i.quantity)}</p>
              </div>
            ))}
            <dl className="space-y-1.5 p-4 text-sm">
              <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd>{money(o.subtotal)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Shipping ({DELIVERY_LABEL[o.deliveryMethod]})</dt><dd>{o.shippingCost ? money(o.shippingCost) : 'Free'}</dd></div>
              <div className="flex justify-between text-base font-bold text-navy"><dt>Total</dt><dd>{money(o.total)}</dd></div>
              {o.paymentReference && <div className="flex justify-between pt-2 text-xs text-muted"><dt>Payment reference</dt><dd>{o.paymentReference}</dd></div>}
            </dl>
          </section>

          <form onSubmit={saveStatus} className="card space-y-4 p-6">
            <h2 className="font-semibold text-navy">Fulfilment</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Order status">
                <select value={upd.status} onChange={(e) => setUpd({ ...upd, status: e.target.value })} className="input">
                  {Object.entries(ORDER_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                </select>
              </Field>
              <Field label="Payment status" hint={o.paymentStatus !== 'PAID' ? 'Set to Paid for manual payments (e.g. EFT) – stock is deducted.' : undefined}>
                <select value={upd.paymentStatus} onChange={(e) => setUpd({ ...upd, paymentStatus: e.target.value })} className="input">
                  {Object.entries(PAYMENT_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                </select>
              </Field>
              <Field label="Courier"><input value={upd.courier} onChange={(e) => setUpd({ ...upd, courier: e.target.value })} className="input" placeholder="e.g. The Courier Guy, Pargo" /></Field>
              <Field label="Tracking number"><input value={upd.trackingNumber} onChange={(e) => setUpd({ ...upd, trackingNumber: e.target.value })} className="input" /></Field>
            </div>
            <Field label="Note for order history (optional)"><input value={upd.note} onChange={(e) => setUpd({ ...upd, note: e.target.value })} className="input" placeholder="e.g. Handed to courier" /></Field>
            <Field label="Internal notes (never shown to customer)"><textarea rows={3} value={upd.adminNotes} onChange={(e) => setUpd({ ...upd, adminNotes: e.target.value })} className="input" /></Field>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={upd.notifyCustomer} onChange={(e) => setUpd({ ...upd, notifyCustomer: e.target.checked })} className="accent-navy" /> Email the customer when the status changes</label>
            <button disabled={saving} className="btn-primary btn-sm">{saving && <Spinner className="h-4 w-4" />} Update order</button>
          </form>

          <section className="card p-6">
            <h2 className="mb-4 font-semibold text-navy">Order history</h2>
            <ol className="relative space-y-4 border-l border-line pl-6">
              {o.history.map((h) => (
                <li key={h.id} className="relative">
                  <span className="absolute -left-[29px] top-1 h-3 w-3 rounded-full border-2 border-white bg-ice" />
                  <p className="text-sm font-semibold text-navy">{ORDER_STATUS[h.status]?.label || PAYMENT_STATUS[h.status]?.label || (h.status === 'NOTE' ? 'Note' : h.status)}</p>
                  {h.note && <p className="text-sm text-ink/80">{h.note}</p>}
                  <p className="text-xs text-muted">{dateTime(h.createdAt)}</p>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <div className="space-y-6">
          <section className="card p-6 text-sm">
            <h2 className="mb-3 font-semibold text-navy">Customer</h2>
            <p className="font-medium">{o.fullName}</p>
            <p className="text-xs text-muted">{o.user ? 'Registered customer' : 'Guest checkout'}</p>
            <div className="mt-3 space-y-2">
              <a href={`mailto:${o.email}`} className="flex items-center gap-2 text-navy hover:text-ice"><Mail className="h-4 w-4" /> {o.email}</a>
              <a href={`tel:${o.phone}`} className="flex items-center gap-2 text-navy hover:text-ice"><Phone className="h-4 w-4" /> {o.phone}</a>
              <a href={whatsappLink(o.phone.replace(/^0/, '27'), `Hi ${o.fullName.split(' ')[0]}, this is ICE BOY about your order ${o.orderNumber}.`)} target="_blank" rel="noreferrer" className="flex items-center gap-2 text-navy hover:text-ice"><WhatsAppIcon className="h-4 w-4 text-[#25D366]" /> WhatsApp customer</a>
            </div>
          </section>

          <section className="card p-6 text-sm">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-semibold text-navy">Delivery information</h2>
              <button onClick={() => setEditDelivery((v) => !v)} className="text-xs font-semibold text-ice hover:text-navy">{editDelivery ? 'Cancel' : 'Edit'}</button>
            </div>
            {!editDelivery ? (
              <>
                <p>{o.fullName}</p>
                <p className="text-muted">{o.address}</p>
                <p className="text-muted">{o.city}, {o.province}, {o.postalCode}</p>
                <p className="mt-2 font-medium text-navy">{DELIVERY_LABEL[o.deliveryMethod]}</p>
              </>
            ) : (
              <div className="space-y-3">
                {[['fullName', 'Recipient'], ['phone', 'Phone'], ['address', 'Address'], ['city', 'City'], ['postalCode', 'Postal code']].map(([k, l]) => (
                  <Field key={k} label={l}><input value={delivery[k]} onChange={(e) => setDelivery({ ...delivery, [k]: e.target.value })} className="input py-2" /></Field>
                ))}
                <Field label="Province">
                  <select value={delivery.province} onChange={(e) => setDelivery({ ...delivery, province: e.target.value })} className="input py-2">{provinces.map((p) => <option key={p}>{p}</option>)}</select>
                </Field>
                <Field label="Method">
                  <select value={delivery.deliveryMethod} onChange={(e) => setDelivery({ ...delivery, deliveryMethod: e.target.value })} className="input py-2">
                    {Object.entries(DELIVERY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </Field>
                <button onClick={() => save({ ...delivery, note: 'Delivery details updated', notifyCustomer: false })} disabled={saving} className="btn-primary btn-sm w-full">{saving && <Spinner className="h-4 w-4" />} Save delivery info</button>
              </div>
            )}
          </section>

          <section className="card p-6 text-sm">
            <h2 className="mb-3 font-semibold text-navy">Customer's other orders</h2>
            {data.customerOrders.length === 0 ? <p className="text-muted">First order from this customer.</p> : (
              <ul className="divide-y divide-line">
                {data.customerOrders.map((c) => (
                  <li key={c.id}>
                    <Link to={`/admin/orders/${c.id}`} className="flex items-center justify-between py-2 hover:text-ice">
                      <span><span className="font-medium text-navy">{c.orderNumber}</span><span className="block text-xs text-muted">{date(c.createdAt)}</span></span>
                      <span className="text-right">{money(c.total)}<span className="block"><StatusBadge status={c.status} /></span></span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
