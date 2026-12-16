import { Link, useLocation } from 'react-router-dom';
import { useStorageProblem } from '../storage';

export default function Layout({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const storageProblem = useStorageProblem();

  const navLinks = [
    { to: '/', label: 'Home' },
    { to: '/progress', label: 'Progress' },
    { to: '/history', label: 'History' },
    { to: '/admin', label: 'Admin' },
  ];

  return (
    <div className="min-h-screen bg-slate-50">
      <nav className="bg-indigo-700 text-white shadow">
        <div className="max-w-4xl mx-auto px-4 flex items-center gap-6 h-14">
          <Link to="/" className="flex items-center gap-2 font-bold text-lg tracking-tight">
            <img src="/icon-192.png" alt="" width={28} height={28} className="rounded-md" />
            Quizzy
          </Link>
          <div className="flex gap-4 ml-4">
            {navLinks.map(link => (
              <Link
                key={link.to}
                to={link.to}
                className={`text-sm font-medium px-2 py-1 rounded transition-colors ${
                  location.pathname === link.to
                    ? 'bg-white/20 text-white'
                    : 'text-indigo-200 hover:text-white'
                }`}
              >
                {link.label}
              </Link>
            ))}
          </div>
        </div>
      </nav>
      {storageProblem && (
        <div role="alert" className="bg-amber-100 text-amber-900 text-sm px-4 py-2 text-center">
          Your browser could not save your latest progress or Admin changes. Its storage may be full, or private
          browsing is on. Clear old History, or use Admin to export your changes as a CSV backup.
        </div>
      )}
      <main className="max-w-4xl mx-auto px-4 py-8">{children}</main>
      <footer className="max-w-4xl mx-auto px-4 pb-8 text-center text-xs text-slate-500">
        Practice tool only, provided “as is”, without warranty. Questions may contain errors. Not affiliated with
        any competition organizer.{' '}
        <Link to="/disclaimer" className="underline hover:text-indigo-600">Disclaimer &amp; terms of use</Link>{' '}
        <Link to="/privacy" className="underline hover:text-indigo-600">Privacy notice</Link>
      </footer>
    </div>
  );
}
