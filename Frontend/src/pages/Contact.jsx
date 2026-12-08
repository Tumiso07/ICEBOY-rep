import { useState } from 'react';
import { api, errorMessage, fieldErrors } from '../lib/api';
import { whatsappLink } from '../lib/format';
import { useSettings } from '../context/SettingsContext';
import { Field } from '../components/ui';
import { SOCIALS, WhatsAppIcon } from '../components/icons';

const EMPTY = { name: '', email: '', subject: '', message: '' };

export default function Contact() {
  const { contact, socials } = useSettings();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState({ state: 'idle', msg: '' });

  const validate = () => {
    const e = {};
    if (form.name.trim().length < 2) e.name = 'Please enter your name.';
    if (!/^\S+@\S+\.\S+$/.test(form.email)) e.email = 'Enter a valid email address.';
    if (form.message.trim().length < 10) e.message = 'Your message should be at least 10 characters.';
    return e;
  };

  const submit = async (e) => {
    e.preventDefault();
    const v = validate();
    setErrors(v);
    if (Object.keys(v).length) return;
    setStatus({ state: 'loading', msg: '' });
    try {
      const r = await api.post('/contact', form);
      setStatus({ state: 'done', msg: r.data.message });
      setForm(EMPTY);
    } catch (err) {
      setErrors(fieldErrors(err));
      setStatus({ state: 'error', msg: errorMessage(err) });
    }
  };

  const f = (k, props = {}) => {
    const { as: Tag = 'input', ...rest } = props;
    return <Tag value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} className={`input ${errors[k] ? 'input-error' : ''}`} {...rest} />;
  };

  const activeSocials = SOCIALS.filter((s) => socials?.[s.key]);
  const row = 'border-b border-line py-5';

  return (
    <div className="container-x pt-20 sm:pt-28">
      <div className="text-center">
        <h1 className="h-page">Contact</h1>
        <p className="mx-auto mt-5 max-w-md text-[14px] text-muted">For questions about sizing, orders or collaborations, our team is here to help.</p>
      </div>

      <div className="mx-auto mt-20 grid max-w-6xl gap-16 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <ul className="border-t border-line text-[14px]">
            {contact?.email && (
              <li className={row}><p className="label">Email</p><a href={`mailto:${contact.email}`} className="hover:text-navy">{contact.email}</a></li>
            )}
            {contact?.phone && (
              <li className={row}><p className="label">Phone</p><a href={`tel:${contact.phone.replace(/\s/g, '')}`} className="hover:text-navy">{contact.phone}</a></li>
            )}
            {contact?.hours && <li className={row}><p className="label">Hours</p>{contact.hours}</li>}
            {contact?.address && <li className={row}><p className="label">Location</p>{contact.address}</li>}
            {activeSocials.length > 0 && (
              <li className={row}>
                <p className="label">Follow</p>
                <div className="flex flex-wrap gap-x-6 gap-y-2">
                  {activeSocials.map(({ key, label }) => (
                    <a key={key} href={socials[key]} target="_blank" rel="noreferrer" className="underline underline-offset-4 hover:text-navy">{label}</a>
                  ))}
                </div>
              </li>
            )}
          </ul>
          {contact?.whatsapp && (
            <a href={whatsappLink(contact.whatsapp, 'Hi ICE BOY!')} target="_blank" rel="noreferrer" className="btn-outline mt-8 w-full">
              <WhatsAppIcon className="h-4 w-4" /> Chat on WhatsApp
            </a>
          )}
        </div>

        <div className="lg:col-span-6 lg:col-start-7">
          {status.state === 'done' ? (
            <div className="border-t border-line pt-10 text-center">
              <p className="text-[12px] uppercase tracking-luxe">Message sent</p>
              <p className="mt-4 text-[14px] text-muted">{status.msg}</p>
              <button onClick={() => setStatus({ state: 'idle', msg: '' })} className="btn-outline btn-sm mt-8">Send another message</button>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-6" noValidate>
              {status.state === 'error' && <div className="border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{status.msg}</div>}
              <div className="grid gap-6 sm:grid-cols-2">
                <Field label="Name" error={errors.name}>{f('name', { autoComplete: 'name' })}</Field>
                <Field label="Email" error={errors.email}>{f('email', { type: 'email', autoComplete: 'email' })}</Field>
              </div>
              <Field label="Subject (optional)" error={errors.subject}>{f('subject')}</Field>
              <Field label="Message" error={errors.message}>{f('message', { as: 'textarea', rows: 6 })}</Field>
              <button disabled={status.state === 'loading'} className="btn-dark w-full sm:w-auto">{status.state === 'loading' ? 'Sending…' : 'Send message'}</button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
