import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="container-x flex min-h-[60vh] flex-col items-center justify-center py-20 text-center">
      <p className="eyebrow">404</p>
      <h1 className="h-page mt-4">Page not found</h1>
      <p className="mt-4 max-w-sm text-[14px] text-muted">The page you are looking for does not exist or has moved.</p>
      <Link to="/" className="btn-dark mt-10">Return home</Link>
    </div>
  );
}
