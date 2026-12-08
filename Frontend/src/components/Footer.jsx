import { Link } from 'react-router-dom';
import { useSettings } from '../context/SettingsContext';
import { Logo } from './ui';

export default function Footer() {
  const { contact, socials } = useSettings();
  const year = new Date().getFullYear();
  const head = 'mb-5 text-[11px] uppercase tracking-luxe text-ink';
  const item = 'text-[13px] text-muted transition-colors hover:text-ink';

  return (
    <footer className="mt-32 border-t border-line">
      <div className="container-x grid gap-12 py-16 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <Logo className="h-9" />
        </div>
        <div>
          <h4 className={head}>Contact</h4>
          <ul className="space-y-3">
            {contact?.email && <li><a href={`mailto:${contact.email}`} className={item}>{contact.email}</a></li>}
            {contact?.phone && <li><a href={`tel:${contact.phone.replace(/\s/g, '')}`} className={item}>{contact.phone}</a></li>}
            <li><Link to="/contact" className={item}>Contact us</Link></li>
            <li><Link to="/about" className={item}>About ICE BOY</Link></li>
          </ul>
        </div>
        <div>
          <h4 className={head}>Follow</h4>
          <ul className="space-y-3">
            {socials?.instagram && <li><a href={socials.instagram} target="_blank" rel="noreferrer" className={item}>Instagram</a></li>}
            {socials?.facebook && <li><a href={socials.facebook} target="_blank" rel="noreferrer" className={item}>Facebook</a></li>}
          </ul>
        </div>
        <div>
          <h4 className={head}>Legal</h4>
          <ul className="space-y-3">
            <li><Link to="/privacy-policy" className={item}>Privacy Policy</Link></li>
            <li><Link to="/terms" className={item}>Terms and Conditions</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-line">
        <p className="container-x py-6 text-[11px] uppercase tracking-luxe text-muted">© {year} ICE BOY. All rights reserved.</p>
      </div>
    </footer>
  );
}
