export function Help() {
  return (
    <main id="main-content" className="max-w-3xl mx-auto px-4 sm:px-6 pt-8 pb-28 lg:pb-16">
      <p className="font-mono-meta text-cocoa-500 mb-1">GUIDE & SHORTCUTS</p>
      <h1 className="font-display text-4xl sm:text-5xl text-cocoa-900 m-0 mb-8">Help</h1>

      <section className="space-y-6">
        <div className="rounded-[24px] bg-white border border-sand-300 p-6">
          <h2 className="text-[1.125rem] font-semibold m-0 mb-2">Quick Start</h2>
          <p className="text-[0.9375rem] text-cocoa-700 m-0">
            Pick a capture mode, allow camera access (or upload photos from your device), strike a
            pose for the countdown, then refine your strip in Studio and export at full resolution.
          </p>
        </div>

        <div id="permissions" className="rounded-[24px] bg-white border border-sand-300 p-6">
          <h2 className="text-[1.125rem] font-semibold m-0 mb-2">Camera Permissions</h2>
          <ul className="text-[0.9375rem] text-cocoa-700 space-y-2 m-0 pl-5">
            <li>Chrome / Edge: Click the lock icon → Site settings → Camera → Allow.</li>
            <li>Safari (iOS): Tap aA in the address bar → Website Settings → Camera → Allow.</li>
            <li>Firefox: Click the camera icon in the address bar → Clear permissions and retry.</li>
          </ul>
        </div>

        <div className="rounded-[24px] bg-white border border-sand-300 p-6">
          <h2 className="text-[1.125rem] font-semibold m-0 mb-3">Keyboard Shortcuts</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[0.875rem] text-cocoa-700">
            <div><kbd className="font-mono bg-cream-200 px-1.5 py-0.5 rounded">Space</kbd> Start capture</div>
            <div><kbd className="font-mono bg-cream-200 px-1.5 py-0.5 rounded">Esc</kbd> Cancel countdown</div>
            <div><kbd className="font-mono bg-cream-200 px-1.5 py-0.5 rounded">C</kbd> Switch camera</div>
            <div><kbd className="font-mono bg-cream-200 px-1.5 py-0.5 rounded">⌘Z / ⇧⌘Z</kbd> Undo / Redo</div>
            <div><kbd className="font-mono bg-cream-200 px-1.5 py-0.5 rounded">E</kbd> Open Export</div>
            <div><kbd className="font-mono bg-cream-200 px-1.5 py-0.5 rounded">Arrows</kbd> Nudge selected layer</div>
          </div>
        </div>

        <div className="rounded-[24px] bg-white border border-sand-300 p-6">
          <h2 className="text-[1.125rem] font-semibold m-0 mb-2">Privacy</h2>
          <p className="text-[0.9375rem] text-cocoa-700 m-0">
            Your photos never leave your device. Everything is processed in your browser and saved
            locally in IndexedDB. Questions? Email{' '}
            <a href="mailto:surujbrh@outlook.com" className="text-rose-700 underline">
              surujbrh@outlook.com
            </a>
            .
          </p>
        </div>
      </section>
    </main>
  );
}
