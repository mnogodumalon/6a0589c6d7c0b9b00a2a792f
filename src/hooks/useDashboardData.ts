import { useState, useEffect, useMemo, useCallback } from 'react';
import type { Zimmerverwaltung, Gaesteverwaltung, Buchungsverwaltung } from '@/types/app';
import { LivingAppsService } from '@/services/livingAppsService';

export function useDashboardData() {
  const [zimmerverwaltung, setZimmerverwaltung] = useState<Zimmerverwaltung[]>([]);
  const [gaesteverwaltung, setGaesteverwaltung] = useState<Gaesteverwaltung[]>([]);
  const [buchungsverwaltung, setBuchungsverwaltung] = useState<Buchungsverwaltung[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchAll = useCallback(async () => {
    setError(null);
    try {
      const [zimmerverwaltungData, gaesteverwaltungData, buchungsverwaltungData] = await Promise.all([
        LivingAppsService.getZimmerverwaltung(),
        LivingAppsService.getGaesteverwaltung(),
        LivingAppsService.getBuchungsverwaltung(),
      ]);
      setZimmerverwaltung(zimmerverwaltungData);
      setGaesteverwaltung(gaesteverwaltungData);
      setBuchungsverwaltung(buchungsverwaltungData);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Fehler beim Laden der Daten'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  // Silent background refresh (no loading state change → no flicker)
  useEffect(() => {
    async function silentRefresh() {
      try {
        const [zimmerverwaltungData, gaesteverwaltungData, buchungsverwaltungData] = await Promise.all([
          LivingAppsService.getZimmerverwaltung(),
          LivingAppsService.getGaesteverwaltung(),
          LivingAppsService.getBuchungsverwaltung(),
        ]);
        setZimmerverwaltung(zimmerverwaltungData);
        setGaesteverwaltung(gaesteverwaltungData);
        setBuchungsverwaltung(buchungsverwaltungData);
      } catch {
        // silently ignore — stale data is better than no data
      }
    }
    function handleRefresh() { void silentRefresh(); }
    window.addEventListener('dashboard-refresh', handleRefresh);
    return () => window.removeEventListener('dashboard-refresh', handleRefresh);
  }, []);

  const zimmerverwaltungMap = useMemo(() => {
    const m = new Map<string, Zimmerverwaltung>();
    zimmerverwaltung.forEach(r => m.set(r.record_id, r));
    return m;
  }, [zimmerverwaltung]);

  const gaesteverwaltungMap = useMemo(() => {
    const m = new Map<string, Gaesteverwaltung>();
    gaesteverwaltung.forEach(r => m.set(r.record_id, r));
    return m;
  }, [gaesteverwaltung]);

  return { zimmerverwaltung, setZimmerverwaltung, gaesteverwaltung, setGaesteverwaltung, buchungsverwaltung, setBuchungsverwaltung, loading, error, fetchAll, zimmerverwaltungMap, gaesteverwaltungMap };
}