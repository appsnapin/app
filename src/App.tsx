import { Suspense, lazy, useEffect, useState } from 'react';
import { Route, Switch, useLocation } from 'wouter';
import { MotionConfig } from 'motion/react';
import { ToastContainer } from '@/components/feedback/Toast';
import { ConfirmDialog } from '@/components/feedback/ConfirmDialog';
import { TabBar } from '@/components/layout/TabBar';
import { TopBar } from '@/components/layout/TopBar';
import { decodeRecipe, type RecipePayload } from '@/core/share/recipe';
import { getAllTemplates } from '@/core/templates/registry';
import { useUiStore } from '@/store/ui';

const Home = lazy(() => import('@/routes/Home').then((m) => ({ default: m.Home })));
const Booth = lazy(() => import('@/routes/Booth').then((m) => ({ default: m.Booth })));
const Studio = lazy(() => import('@/routes/Studio').then((m) => ({ default: m.Studio })));
const Templates = lazy(() => import('@/routes/Templates').then((m) => ({ default: m.Templates })));
const Creations = lazy(() => import('@/routes/Creations').then((m) => ({ default: m.Creations })));
const CreationDetail = lazy(() =>
  import('@/routes/CreationDetail').then((m) => ({ default: m.CreationDetail })),
);
const Help = lazy(() => import('@/routes/Help').then((m) => ({ default: m.Help })));
const Settings = lazy(() => import('@/routes/Settings').then((m) => ({ default: m.Settings })));
const Offline = lazy(() => import('@/routes/Offline').then((m) => ({ default: m.Offline })));
const NotFound = lazy(() => import('@/routes/NotFound').then((m) => ({ default: m.NotFound })));

export function App() {
  const [location, navigate] = useLocation();
  const pushToast = useUiStore((s) => s.pushToast);
  const [pendingRecipe, setPendingRecipe] = useState<RecipePayload | null>(null);

  const isFocusRoute = location.startsWith('/booth') || location.startsWith('/studio');

  // Parse #r=<recipe> hash link
  useEffect(() => {
    const hash = window.location.hash;
    if (!hash.startsWith('#r=')) return;
    const payload = hash.slice(3);
    const knownIds = new Set(getAllTemplates().map((t) => t.id));
    decodeRecipe(payload, knownIds)
      .then((rec) => {
        setPendingRecipe(rec);
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      })
      .catch(() => {
        pushToast({ kind: 'error', message: "This link doesn't look right." });
      });
  }, [pushToast]);

  return (
    <MotionConfig reducedMotion="user">
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>

      {!isFocusRoute && <TopBar />}

      <Suspense
        fallback={
          <div className="min-h-[60vh] flex items-center justify-center font-mono-meta text-cocoa-500">
            LOADING…
          </div>
        }
      >
        <Switch>
          <Route path="/" component={Home} />
          <Route path="/booth" component={Booth} />
          <Route path="/studio" component={Studio} />
          <Route path="/templates" component={Templates} />
          <Route path="/creations" component={Creations} />
          <Route path="/creations/:id" component={CreationDetail} />
          <Route path="/help" component={Help} />
          <Route path="/settings" component={Settings} />
          <Route path="/offline" component={Offline} />
          <Route component={NotFound} />
        </Switch>
      </Suspense>

      {!isFocusRoute && <TabBar />}
      <ToastContainer />

      <ConfirmDialog
        open={Boolean(pendingRecipe)}
        title="Try this look?"
        body={
          pendingRecipe
            ? `Template: ${pendingRecipe.t} · Filter: ${pendingRecipe.f} (${pendingRecipe.fi}%)`
            : ''
        }
        confirmLabel="Open Booth"
        onConfirm={() => {
          if (pendingRecipe) {
            const tplId = pendingRecipe.t;
            setPendingRecipe(null);
            navigate(`/booth?template=${tplId}`);
          }
        }}
        onCancel={() => setPendingRecipe(null)}
      />
    </MotionConfig>
  );
}
