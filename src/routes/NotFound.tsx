import { Link } from 'wouter';

export function NotFound() {
  return (
    <main id="main-content" className="max-w-md mx-auto px-4 py-20 text-center">
      <p className="font-mono-meta text-rose-700 mb-2">FRAME 404</p>
      <h1 className="font-display text-4xl text-cocoa-900 m-0 mb-3">Frame not found.</h1>
      <p className="text-cocoa-700 mb-6">This route is empty. Step back into the booth.</p>
      <Link
        href="/"
        className="inline-flex items-center justify-center h-12 px-6 rounded-full bg-rose-700 text-white font-medium no-underline"
      >
        Go home
      </Link>
    </main>
  );
}
