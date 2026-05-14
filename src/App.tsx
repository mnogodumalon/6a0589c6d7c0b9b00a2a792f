import '@/lib/sentry';
import { lazy, Suspense } from 'react';
import { HashRouter, Routes, Route } from 'react-router-dom';
import { ActionsProvider } from '@/context/ActionsContext';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { ErrorBusProvider } from '@/components/ErrorBus';
import { Layout } from '@/components/Layout';
import DashboardOverview from '@/pages/DashboardOverview';
import AdminPage from '@/pages/AdminPage';
import ZimmerverwaltungPage from '@/pages/ZimmerverwaltungPage';
import GaesteverwaltungPage from '@/pages/GaesteverwaltungPage';
import BuchungsverwaltungPage from '@/pages/BuchungsverwaltungPage';
import PublicFormZimmerverwaltung from '@/pages/public/PublicForm_Zimmerverwaltung';
import PublicFormGaesteverwaltung from '@/pages/public/PublicForm_Gaesteverwaltung';
import PublicFormBuchungsverwaltung from '@/pages/public/PublicForm_Buchungsverwaltung';
// <public:imports>
// </public:imports>
// <custom:imports>
const NeueBuchungPage = lazy(() => import('@/pages/intents/NeueBuchungPage'));
// </custom:imports>

export default function App() {
  return (
    <ErrorBoundary>
      <ErrorBusProvider>
        <HashRouter>
          <ActionsProvider>
            <Routes>
              <Route path="public/6a0589a63ba1841b73bde1a3" element={<PublicFormZimmerverwaltung />} />
              <Route path="public/6a0589ac200a86b83a78a86a" element={<PublicFormGaesteverwaltung />} />
              <Route path="public/6a0589ad434ecc59cda539ab" element={<PublicFormBuchungsverwaltung />} />
              {/* <public:routes> */}
              {/* </public:routes> */}
              <Route element={<Layout />}>
                <Route index element={<DashboardOverview />} />
                <Route path="zimmerverwaltung" element={<ZimmerverwaltungPage />} />
                <Route path="gaesteverwaltung" element={<GaesteverwaltungPage />} />
                <Route path="buchungsverwaltung" element={<BuchungsverwaltungPage />} />
                <Route path="admin" element={<AdminPage />} />
                {/* <custom:routes> */}
                <Route path="intents/neue-buchung" element={<Suspense fallback={null}><NeueBuchungPage /></Suspense>} />
                {/* </custom:routes> */}
              </Route>
            </Routes>
          </ActionsProvider>
        </HashRouter>
      </ErrorBusProvider>
    </ErrorBoundary>
  );
}
