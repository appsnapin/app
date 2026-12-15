import { Link } from 'wouter';

export function Offline() {
  return (
    <main id="main-content" className="max-w-md mx-auto px-4 py-20 text-center">
      <p className="font-mono-meta text-rose-700 mb-2">OFFLINE</p>
      <h1 className="font-display text-4xl text-cocoa-900 m-0 mb-3">You are offline.</h1>
      <p className="text-cocoa-700 mb-6">
        The booth and your saved creations still work offline. Return home to start a session.
      </p>
      <Link
        href="/"
        className="inline-flex items-center justify-center h-12 px-6 rounded-full bg-rose-700 text-white font-medium no-underline"
      >
        Back to booth
      </Link>
    </main>
  );
}
