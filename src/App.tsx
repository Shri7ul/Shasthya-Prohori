import { useEffect } from 'react';
import { Link, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import Disclaimer from './components/Disclaimer';
import ScenarioSwitcher from './components/ScenarioSwitcher';
import { bn } from './i18n/bn';
import { useSentinel } from './lib/flow';
import { contextSourceLabel } from './lib/sourceLabel';
import Home from './pages/Home';
import Location from './pages/Location';
import Result from './pages/Result';
import Symptoms from './pages/Symptoms';

function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname]);

  return null;
}

function AppHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-teal-900/10 bg-canvas/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 w-full max-w-2xl items-center justify-between gap-2 px-4">
        <Link
          to="/"
          className="flex min-h-[44px] min-w-0 items-center gap-2 rounded-xl"
          aria-label={bn.appName}
        >
          <span
            aria-hidden="true"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-teal-700 text-xl text-white shadow-soft"
          >
            {bn.appEmoji}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[17px] font-bold leading-tight text-ink">{bn.appName}</span>
            <span className="hidden truncate text-[10px] font-semibold text-teal-800/75 min-[380px]:block">
              {bn.appTagline}
            </span>
          </span>
        </Link>
        <div className="flex shrink-0 items-center gap-1.5">
          <span className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full border border-teal-700/15 bg-white/80 px-2.5 text-[10px] font-bold text-teal-800">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            {bn.offlineBadge}
          </span>
          <ScenarioSwitcher />
        </div>
      </div>
    </header>
  );
}

function AppFooter() {
  return (
    <footer className="px-4 pb-8 pt-10 text-center">
      <p className="text-xs font-semibold leading-relaxed text-slate-500">{bn.home.footerNote}</p>
      <p className="mt-1 text-[11px] text-slate-400">{bn.home.offlineNote}</p>
    </footer>
  );
}

function NotFound() {
  return (
    <section className="mx-auto flex w-full max-w-2xl flex-col items-start px-4 py-10">
      <p className="eyebrow">{bn.appName}</p>
      <h1 className="mt-2 text-3xl font-bold text-ink">{bn.notFound.title}</h1>
      <p className="mt-3 text-base leading-relaxed text-slate-600">{bn.notFound.body}</p>
      <Link to="/" className="btn-primary mt-6 max-w-xs">
        {bn.notFound.action}
      </Link>
    </section>
  );
}

function Layout() {
  const { state, weather, contextSource } = useSentinel();

  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#main-content"
        className="sr-only z-50 rounded-lg bg-white px-4 py-3 font-bold text-teal-800 focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
      >
        {bn.skipToContent}
      </a>
      <AppHeader />
      <Disclaimer />
      <main id="main-content" className="flex-1">
        <Outlet />
      </main>
      <AppFooter />
      <span className="sr-only" aria-live="polite">
        {bn.result.contextLine(
          contextSourceLabel(contextSource, weather, bn.scenario.options[state.scenarioId].label),
        )}
      </span>
    </div>
  );
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="symptoms" element={<Symptoms />} />
          <Route path="location" element={<Location />} />
          <Route path="result" element={<Result />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </>
  );
}
