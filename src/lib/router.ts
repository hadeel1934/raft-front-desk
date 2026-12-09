import { useCallback, useEffect, useState } from 'react';

export type Route = 'home' | 'lookup' | 'dashboard' | 'record';

const VALID: Route[] = ['home', 'lookup', 'dashboard', 'record'];

function parseHash(): Route {
  const h = window.location.hash.replace(/^#\/?/, '');
  return (VALID as string[]).includes(h) ? (h as Route) : 'home';
}

export function useRoute(): [Route, (r: Route) => void] {
  const [route, setRouteState] = useState<Route>(parseHash);

  useEffect(() => {
    const onHash = () => setRouteState(parseHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const navigate = useCallback((r: Route) => {
    window.location.hash = `#/${r}`;
    setRouteState(r);
  }, []);

  return [route, navigate];
}
