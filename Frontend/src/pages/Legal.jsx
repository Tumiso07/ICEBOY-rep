import { Link } from 'react-router-dom';
import { useSettings } from '../context/SettingsContext';

// Plain-language starting point – the business owner should have these reviewed before launch.
const UPDATED = 'November 2026';

function LegalPage({ title, children }) {
  return (
    <div className="container-x max-w-3xl pt-20 sm:pt-28">
      <h1 className="h-page text-center">{title}</h1>
      <p className="mt-4 text-center text-[12px] text-muted">Last updated {UPDATED}</p>
      <div className="mt-16 space-y-10 text-[14px] leading-7 text-ink/80 [&_h2]:mb-3 [&_h2]:text-[12px] [&_h2]:uppercase [&_h2]:tracking-luxe [&_h2]:text-ink">{children}</div>
    </div>
  );
}

export function Privacy() {
  const { contact } = useSettings();
  return (
    <LegalPage title="Privacy Policy">
      <section>
        <p>ICE BOY respects your privacy and processes personal information in line with the Protection of Personal Information Act (POPIA). This policy explains what we collect, why, and your rights.</p>
      </section>
      <section>
        <h2>Information we collect</h2>
        <p>When you place an order, create an account, subscribe or contact us, we collect your name, email address, phone number, delivery address and order details. Payments are processed by PayFast; we never receive or store your card details.</p>
      </section>
      <section>
        <h2>How we use it</h2>
        <p>To process and deliver orders, send order updates, respond to enquiries, manage your account and — only if you subscribe — send news about ICE BOY. You can unsubscribe at any time.</p>
      </section>
      <section>
        <h2>Sharing</h2>
        <p>We share information only with service providers needed to run the store (payment processing, courier delivery, email and hosting). We do not sell your personal information.</p>
      </section>
      <section>
        <h2>Security and retention</h2>
        <p>Passwords are encrypted and access to customer data is restricted. We keep order records for as long as required for accounting and legal purposes.</p>
      </section>
      <section>
        <h2>Your rights</h2>
        <p>You may request access to, correction of, or deletion of your personal information by contacting us{contact?.email ? <> at <a href={`mailto:${contact.email}`} className="link">{contact.email}</a></> : ''}.</p>
      </section>
    </LegalPage>
  );
}

export function Terms() {
  const { contact, shipping } = useSettings();
  return (
    <LegalPage title="Terms and Conditions">
      <section>
        <p>By using this website and placing an order with ICE BOY you agree to the following terms.</p>
      </section>
      <section>
        <h2>Orders and pricing</h2>
        <p>All prices are in South African Rand (ZAR). An order is confirmed once payment has been successfully received. We reserve the right to cancel an order if an item is unavailable or a pricing error occurs, in which case you will be refunded in full.</p>
      </section>
      <section>
        <h2>Delivery</h2>
        <p>We deliver within South Africa. Delivery times shown at checkout are estimates.{shipping?.freeShippingThreshold > 0 ? ` Standard delivery is complimentary on orders over R${Math.round(shipping.freeShippingThreshold / 100)}.` : ''}</p>
      </section>
      <section>
        <h2>Returns and exchanges</h2>
        <p>Unworn items with original tags may be returned or exchanged within the period required by the Consumer Protection Act. Please <Link to="/contact" className="link">contact us</Link> before sending an item back.</p>
      </section>
      <section>
        <h2>Intellectual property</h2>
        <p>The ICE BOY name, logo, designs and website content belong to ICE BOY and may not be used without permission.</p>
      </section>
      <section>
        <h2>Contact</h2>
        <p>Questions about these terms can be sent to {contact?.email ? <a href={`mailto:${contact.email}`} className="link">{contact.email}</a> : 'our team via the contact page'}.</p>
      </section>
    </LegalPage>
  );
}
