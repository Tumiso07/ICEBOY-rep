import { useEffect, useState } from 'react';
import { Download, Mail, Trash2 } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { dateTime } from '../lib/format';
import { useToast } from '../context/ToastContext';
import { EmptyState, ErrorState, PageLoader } from '../components/ui';
import { AdminHeader } from './AdminLayout';

export default function Messages() {
  const toast = useToast();
  const [tab, setTab] = useState('messages');
  const [messages, setMessages] = useState(null);
  const [subs, setSubs] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    Promise.all([api.get('/admin/messages'), api.get('/admin/subscribers')])
      .then(([m, s]) => {
        setMessages(m.data.messages);
        setSubs(s.data.subscribers);
      })
      .catch((e) => setError(errorMessage(e)));
  }, []);

  const markRead = async (m, isRead) => {
    setMessages((l) => l.map((x) => (x.id === m.id ? { ...x, isRead } : x)));
    api.patch(`/admin/messages/${m.id}`, { isRead }).catch(() => {});
  };
  const remove = async (m) => {
    if (!window.confirm('Delete this message?')) return;
    try {
      await api.delete(`/admin/messages/${m.id}`);
      setMessages((l) => l.filter((x) => x.id !== m.id));
    } catch (e) {
      toast(errorMessage(e), { type: 'error' });
    }
  };
  const exportCsv = () => {
    const csv = 'email,subscribed_at\n' + subs.map((s) => `${s.email},${new Date(s.createdAt).toISOString()}`).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = 'iceboy-subscribers.csv';
    a.click();
  };

  if (error) return <ErrorState message={error} />;
  if (!messages) return <PageLoader />;
  const unread = messages.filter((m) => !m.isRead).length;

  return (
    <>
      <AdminHeader title="Messages" subtitle="Contact form enquiries and newsletter subscribers.">
        {tab === 'subscribers' && subs.length > 0 && <button onClick={exportCsv} className="btn-outline btn-sm"><Download className="h-4 w-4" /> Export CSV</button>}
      </AdminHeader>
      <div className="mb-6 flex gap-2">
        {[['messages', `Enquiries${unread ? ` (${unread} new)` : ''}`], ['subscribers', `Subscribers (${subs.length})`]].map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`rounded-full px-4 py-2 text-xs font-semibold uppercase tracking-wider transition ${tab === k ? 'bg-navy text-white' : 'bg-white text-ink/70 hover:text-navy'}`}>{l}</button>
        ))}
      </div>

      {tab === 'messages' ? (
        messages.length === 0 ? <EmptyState icon={Mail} title="No messages yet" text="Messages from the contact page will appear here." /> : (
          <ul className="space-y-3">
            {messages.map((m) => (
              <li key={m.id} className={`card p-5 ${!m.isRead ? 'border-l-4 border-l-ice' : ''}`} onClick={() => !m.isRead && markRead(m, true)}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-navy">{m.subject || 'No subject'}</p>
                    <p className="text-sm text-muted">{m.name} · <a href={`mailto:${m.email}?subject=Re: ${encodeURIComponent(m.subject || 'Your enquiry')}`} className="text-ice hover:underline">{m.email}</a> · {dateTime(m.createdAt)}</p>
                  </div>
                  <div className="flex gap-1">
                    <button onClick={(e) => { e.stopPropagation(); markRead(m, !m.isRead); }} className="rounded-lg px-2 py-1 text-xs text-muted hover:bg-frost">{m.isRead ? 'Mark unread' : 'Mark read'}</button>
                    <button onClick={(e) => { e.stopPropagation(); remove(m); }} className="rounded-lg p-1.5 text-muted hover:bg-red-50 hover:text-red-600" aria-label="Delete"><Trash2 className="h-4 w-4" /></button>
                  </div>
                </div>
                <p className="mt-3 whitespace-pre-wrap text-sm text-ink/80">{m.message}</p>
              </li>
            ))}
          </ul>
        )
      ) : subs.length === 0 ? <EmptyState icon={Mail} title="No subscribers yet" /> : (
        <div className="card divide-y divide-line">
          {subs.map((s) => (
            <div key={s.id} className="flex justify-between px-5 py-3 text-sm"><span>{s.email}</span><span className="text-muted">{dateTime(s.createdAt)}</span></div>
          ))}
        </div>
      )}
    </>
  );
}
