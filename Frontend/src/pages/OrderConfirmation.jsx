import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { api, errorMessage } from '../lib/api';
import { redirectToPayFast } from '../lib/payfast';
import { useCart } from '../context/CartContext';
import OrderView from '../components/OrderView';
import { PageLoader, ErrorState } from '../components/ui';

export default function OrderConfirmation() {
  const { token } = useParams();
  const [params] = useSearchParams();
  const cancelled = params.get('cancelled') === '1';
  const { clear } = useCart();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState(null);
  const [retrying, setRetrying] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const polls = useRef(0);

  useEffect(() => {
    let timer;
    const load = () =>
      api
        .get(`/orders/access/${token}`)
        .then((r) => {
          setOrder(r.data.order);
          // PayFast's server notification can arrive a few seconds after the customer returns – check again quietly.
          if (r.data.order.paymentStatus === 'PENDING' && !cancelled) {
            if (polls.current < 15) {
              polls.current += 1;
              timer = setTimeout(load, 3000);
            } else setTimedOut(true);
          }
        })
        .catch((e) => setError(errorMessage(e)));
    load();
    return () => clearTimeout(timer);
  }, [token, cancelled]);

  useEffect(() => {
    if (order?.paymentStatus === 'PAID') clear();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order?.paymentStatus]);

  const retry = async () => {
    setRetrying(true);
    try {
      const r = await api.post(`/orders/access/${token}/pay`);
      redirectToPayFast(r.data.payment);
    } catch (e) {
      setError(errorMessage(e));
      setRetrying(false);
    }
  };

  if (error)
    return (
      <div className="container-x">
        <ErrorState message={error} />
        <div className="text-center"><Link to="/track-order" className="btn-dark">Track an order</Link></div>
      </div>
    );
  if (!order) return <PageLoader />;

  const paid = order.paymentStatus === 'PAID';
  const failed = cancelled || ['FAILED', 'CANCELLED'].includes(order.paymentStatus);
  const title = paid ? 'Thank you' : failed ? 'Payment not completed' : 'Confirming your payment';
  const text = paid
    ? `Your order is confirmed. A confirmation has been sent to ${order.email}.`
    : failed
      ? 'No payment was taken. Your order has been saved and you can complete payment below.'
      : timedOut
        ? 'If you completed payment you will receive an email once it is confirmed. Otherwise, you can pay below.'
        : 'We are waiting for PayFast to confirm your payment. This usually takes a few seconds.';

  return (
    <div className="container-x max-w-3xl pt-20 sm:pt-28">
      <div className="text-center">
        <h1 className="h-page">{title}</h1>
        <p className="mx-auto mt-5 max-w-md text-[14px] text-muted">{text}</p>
        {!paid && order.status !== 'CANCELLED' && (failed || timedOut) && (
          <button onClick={retry} disabled={retrying} className="btn-primary mt-8">{retrying ? 'Redirecting…' : 'Pay now'}</button>
        )}
      </div>
      <div className="mt-20"><OrderView order={order} /></div>
      <div className="mt-16 flex flex-wrap justify-center gap-3">
        <Link to="/shop" className="btn-dark">Continue shopping</Link>
        <Link to={`/track-order?order=${order.orderNumber}`} className="btn-outline">Track order</Link>
      </div>
    </div>
  );
}
