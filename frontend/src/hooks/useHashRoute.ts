import { useEffect, useState } from 'react';

export const ROUTES = [
  'overview',
  'scanner',
  'opportunities',
  'ai-analyst',
  'watchlist',
  'paper-trading',
  'performance',
  'settings',
] as const;

export type Route = (typeof ROUTES)[number];

function readRoute(): Route {
  const raw = window.location.hash.replace(/^#\/?/, '').toLowerCase();
  return (ROUTES as readonly string[]).includes(raw) ? (raw as Route) : 'overview';
}

export function useHashRoute(): Route {
  const [route, setRoute] = useState<Route>(readRoute);

  useEffect(() => {
    if (!window.location.hash) {
      window.history.replaceState(null, '', '#overview');
    }
    const onHashChange = () => setRoute(readRoute());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  return route;
}

export function navigate(route: Route): void {
  window.location.hash = route;
}
