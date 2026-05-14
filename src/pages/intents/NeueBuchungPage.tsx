import { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { LivingAppsService, createRecordUrl } from '@/services/livingAppsService';
import { APP_IDS } from '@/types/app';
import type { Zimmerverwaltung, Gaesteverwaltung } from '@/types/app';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';
import { IntentWizardShell } from '@/components/IntentWizardShell';
import { EntitySelectStep } from '@/components/EntitySelectStep';
import { BudgetTracker } from '@/components/BudgetTracker';
import { GaesteverwaltungDialog } from '@/components/dialogs/GaesteverwaltungDialog';
import { ZimmerverwaltungDialog } from '@/components/dialogs/ZimmerverwaltungDialog';
import { Button } from '@/components/ui/button';
import { useDashboardData } from '@/hooks/useDashboardData';
import {
  IconUser,
  IconBed,
  IconCalendar,
  IconCheck,
  IconArrowRight,
  IconArrowLeft,
  IconPlus,
  IconCoffee,
  IconCar,
  IconCreditCard,
  IconRefresh,
} from '@tabler/icons-react';

const WIZARD_STEPS = [
  { label: 'Gast' },
  { label: 'Zimmer' },
  { label: 'Details' },
  { label: 'Bestätigen' },
];

const ZAHLUNGSART_OPTIONS = [
  { key: 'kreditkarte', label: 'Kreditkarte' },
  { key: 'barzahlung', label: 'Barzahlung' },
  { key: 'ueberweisung', label: 'Überweisung' },
  { key: 'paypal', label: 'PayPal' },
  { key: 'sonstiges_zahlung', label: 'Sonstiges' },
];

function formatDatetimeLocal(value: string): string {
  // Ensure the value is in YYYY-MM-DDTHH:MM format (no seconds)
  if (!value) return '';
  // datetime-local input already returns YYYY-MM-DDTHH:MM
  return value.slice(0, 16);
}

function computeNights(checkin: string, checkout: string): number {
  if (!checkin || !checkout) return 0;
  const a = new Date(checkin);
  const b = new Date(checkout);
  const diff = b.getTime() - a.getTime();
  if (diff <= 0) return 0;
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

export default function NeueBuchungPage() {
  const [searchParams] = useSearchParams();
  const { gaesteverwaltung, zimmerverwaltung, loading, error, fetchAll } = useDashboardData();

  // Step state — initialize from URL ?step=N
  const initialStep = (() => {
    const s = parseInt(searchParams.get('step') ?? '', 10);
    return s >= 1 && s <= 4 ? s : 1;
  })();
  const [currentStep, setCurrentStep] = useState(initialStep);

  // Guest selection
  const initialGastId = searchParams.get('gastId') ?? '';
  const [selectedGastId, setSelectedGastId] = useState<string>(initialGastId);
  const [gastDialogOpen, setGastDialogOpen] = useState(false);

  // Room selection
  const [selectedZimmerId, setSelectedZimmerId] = useState<string>('');
  const [zimmerDialogOpen, setZimmerDialogOpen] = useState(false);

  // Booking details
  const [checkinDatum, setCheckinDatum] = useState('');
  const [checkoutDatum, setCheckoutDatum] = useState('');
  const [anzahlPersonen, setAnzahlPersonen] = useState(1);
  const [fruehstueck, setFruehstueck] = useState(false);
  const [transfer, setTransfer] = useState(false);
  const [sonderwuensche, setSonderwuensche] = useState('');
  const [zahlungsart, setZahlungsart] = useState('kreditkarte');

  // Submission state
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [successBuchungsnummer, setSuccessBuchungsnummer] = useState<string | null>(null);

  // Resolve selected records
  const selectedGast: Gaesteverwaltung | undefined = useMemo(
    () => gaesteverwaltung.find(g => g.record_id === selectedGastId),
    [gaesteverwaltung, selectedGastId]
  );

  const selectedZimmer: Zimmerverwaltung | undefined = useMemo(
    () => zimmerverwaltung.find(z => z.record_id === selectedZimmerId),
    [zimmerverwaltung, selectedZimmerId]
  );

  // Auto-select newly created guest after dialog close + fetchAll
  useEffect(() => {
    if (initialGastId && gaesteverwaltung.some(g => g.record_id === initialGastId)) {
      setSelectedGastId(initialGastId);
    }
  }, [gaesteverwaltung, initialGastId]);

  // Computed values
  const anzahlNaechte = useMemo(
    () => computeNights(checkinDatum, checkoutDatum),
    [checkinDatum, checkoutDatum]
  );

  const preisProNacht = selectedZimmer?.fields.preis_pro_nacht ?? 0;
  const gesamtpreis = preisProNacht * anzahlNaechte;

  const maxNights = 30;
  const budgetMax = preisProNacht * maxNights;

  const handleGastSelect = (id: string) => {
    setSelectedGastId(id);
    setCurrentStep(2);
  };

  const handleZimmerSelect = (id: string) => {
    setSelectedZimmerId(id);
    setCurrentStep(3);
  };

  const handleCreateGast = async (fields: Record<string, unknown>) => {
    const result = await LivingAppsService.createGaesteverwaltungEntry(fields as Parameters<typeof LivingAppsService.createGaesteverwaltungEntry>[0]);
    await fetchAll();
    // Auto-select the newly created guest
    if (result && typeof result === 'object') {
      const entries = Object.entries(result as Record<string, unknown>);
      if (entries.length > 0) {
        setSelectedGastId(entries[0][0]);
        setCurrentStep(2);
      }
    }
  };

  const handleCreateZimmer = async (fields: Record<string, unknown>) => {
    const result = await LivingAppsService.createZimmerverwaltungEntry(fields as Parameters<typeof LivingAppsService.createZimmerverwaltungEntry>[0]);
    await fetchAll();
    if (result && typeof result === 'object') {
      const entries = Object.entries(result as Record<string, unknown>);
      if (entries.length > 0) {
        setSelectedZimmerId(entries[0][0]);
        setCurrentStep(3);
      }
    }
  };

  const handleSubmit = async () => {
    if (!selectedGast || !selectedZimmer) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      await LivingAppsService.createBuchungsverwaltungEntry({
        gast: createRecordUrl(APP_IDS.GAESTEVERWALTUNG, selectedGast.record_id),
        zimmer: createRecordUrl(APP_IDS.ZIMMERVERWALTUNG, selectedZimmer.record_id),
        checkin_datum: formatDatetimeLocal(checkinDatum),
        checkout_datum: formatDatetimeLocal(checkoutDatum),
        anzahl_naechte: anzahlNaechte,
        anzahl_personen: anzahlPersonen,
        buchungsstatus: 'ausstehend',
        zahlungsstatus: 'zahlung_ausstehend',
        zahlungsart: zahlungsart,
        gesamtpreis: gesamtpreis,
        fruehstueck: fruehstueck,
        transfer: transfer,
        sonderwuensche: sonderwuensche,
      });
      await fetchAll();
      setSuccessBuchungsnummer(`${selectedGast.fields.nachname ?? ''} · ${selectedZimmer.fields.zimmernummer ?? ''}`);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unbekannter Fehler');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRestart = () => {
    setSelectedGastId('');
    setSelectedZimmerId('');
    setCheckinDatum('');
    setCheckoutDatum('');
    setAnzahlPersonen(1);
    setFruehstueck(false);
    setTransfer(false);
    setSonderwuensche('');
    setZahlungsart('kreditkarte');
    setSubmitError(null);
    setSuccessBuchungsnummer(null);
    setCurrentStep(1);
  };

  const kapazitaet = selectedZimmer?.fields.kapazitaet ?? 10;

  // ---- Success screen ----
  if (successBuchungsnummer !== null) {
    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-col items-center justify-center py-16 gap-5">
          <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center">
            <IconCheck size={32} className="text-green-600" stroke={2.5} />
          </div>
          <div className="text-center">
            <h2 className="text-xl font-bold text-foreground mb-1">Buchung erfolgreich angelegt!</h2>
            <p className="text-sm text-muted-foreground max-w-sm">
              Die Buchung für <span className="font-medium text-foreground">{successBuchungsnummer}</span> wurde gespeichert.
            </p>
          </div>
          <div className="rounded-xl border bg-card p-5 w-full max-w-sm space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Gast</span>
              <span className="font-medium truncate ml-4">{selectedGast?.fields.vorname} {selectedGast?.fields.nachname}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Zimmer</span>
              <span className="font-medium">{selectedZimmer?.fields.zimmernummer}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Check-in</span>
              <span className="font-medium">{checkinDatum.slice(0, 10)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Check-out</span>
              <span className="font-medium">{checkoutDatum.slice(0, 10)}</span>
            </div>
            <div className="flex justify-between border-t pt-2">
              <span className="text-muted-foreground">Gesamtpreis</span>
              <span className="font-semibold text-primary">{gesamtpreis.toFixed(2)} €</span>
            </div>
          </div>
          <Button onClick={handleRestart} className="gap-2">
            <IconRefresh size={16} />
            Neue Buchung anlegen
          </Button>
        </div>
      </div>
    );
  }

  return (
    <IntentWizardShell
      title="Neue Buchung"
      subtitle="Führe dich durch die Buchungserstellung in wenigen Schritten."
      steps={WIZARD_STEPS}
      currentStep={currentStep}
      onStepChange={setCurrentStep}
      loading={loading}
      error={error}
      onRetry={fetchAll}
    >
      {/* ---- STEP 1: Gast auswählen ---- */}
      {currentStep === 1 && (
        <div className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold mb-1">Gast auswählen</h2>
            <p className="text-sm text-muted-foreground">Wähle einen bestehenden Gast aus oder lege einen neuen an.</p>
          </div>
          <EntitySelectStep
            items={gaesteverwaltung.map(g => ({
              id: g.record_id,
              title: `${g.fields.vorname ?? ''} ${g.fields.nachname ?? ''}`.trim() || '(Kein Name)',
              subtitle: g.fields.email ?? g.fields.telefon ?? '',
              status: g.fields.nationalitaet
                ? { key: 'aktiv', label: g.fields.nationalitaet }
                : undefined,
              icon: <IconUser size={18} className="text-primary" />,
            }))}
            onSelect={handleGastSelect}
            searchPlaceholder="Gast suchen..."
            emptyIcon={<IconUser size={32} />}
            emptyText="Keine Gäste gefunden. Lege einen neuen Gast an."
            createLabel="Neuen Gast anlegen"
            onCreateNew={() => setGastDialogOpen(true)}
            createDialog={
              <GaesteverwaltungDialog
                open={gastDialogOpen}
                onClose={() => setGastDialogOpen(false)}
                onSubmit={handleCreateGast}
                defaultValues={undefined}
                enablePhotoScan={AI_PHOTO_SCAN['Gaesteverwaltung']}
                enablePhotoLocation={AI_PHOTO_LOCATION['Gaesteverwaltung']}
              />
            }
          />
        </div>
      )}

      {/* ---- STEP 2: Zimmer auswählen ---- */}
      {currentStep === 2 && (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setCurrentStep(1)}
              className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              <IconArrowLeft size={15} />
              Zurück
            </button>
            <div>
              <h2 className="text-lg font-semibold mb-0.5">Zimmer auswählen</h2>
              <p className="text-sm text-muted-foreground">Wähle ein verfügbares Zimmer für deinen Gast.</p>
            </div>
          </div>

          {selectedGast && (
            <div className="rounded-xl border bg-muted/40 px-4 py-3 flex items-center gap-3 text-sm overflow-hidden">
              <IconUser size={16} className="text-muted-foreground shrink-0" />
              <span className="font-medium truncate">
                {selectedGast.fields.vorname} {selectedGast.fields.nachname}
              </span>
              {selectedGast.fields.email && (
                <span className="text-muted-foreground truncate">{selectedGast.fields.email}</span>
              )}
            </div>
          )}

          <EntitySelectStep
            items={zimmerverwaltung.map(z => ({
              id: z.record_id,
              title: `Zimmer ${z.fields.zimmernummer ?? '—'}`,
              subtitle: [z.fields.zimmertyp?.label, z.fields.etage != null ? `Etage ${z.fields.etage}` : null].filter(Boolean).join(' · '),
              status: z.fields.verfuegbarkeit
                ? { key: z.fields.verfuegbarkeit.key, label: z.fields.verfuegbarkeit.label }
                : undefined,
              stats: [
                { label: 'Preis', value: `${z.fields.preis_pro_nacht ?? 0} €/Nacht` },
                { label: 'Kapazität', value: `${z.fields.kapazitaet ?? '—'} Pers.` },
              ],
              icon: <IconBed size={18} className="text-primary" />,
            }))}
            onSelect={handleZimmerSelect}
            searchPlaceholder="Zimmer suchen..."
            emptyIcon={<IconBed size={32} />}
            emptyText="Keine Zimmer gefunden. Lege ein neues Zimmer an."
            createLabel="Neues Zimmer anlegen"
            onCreateNew={() => setZimmerDialogOpen(true)}
            createDialog={
              <ZimmerverwaltungDialog
                open={zimmerDialogOpen}
                onClose={() => setZimmerDialogOpen(false)}
                onSubmit={handleCreateZimmer}
                defaultValues={undefined}
                enablePhotoScan={AI_PHOTO_SCAN['Zimmerverwaltung']}
                enablePhotoLocation={AI_PHOTO_LOCATION['Zimmerverwaltung']}
              />
            }
          />

          {selectedZimmerId && selectedZimmer && (
            <div className="rounded-xl border bg-primary/5 px-4 py-3 text-sm flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <IconBed size={15} className="text-primary shrink-0" />
                <span className="font-medium truncate">Zimmer {selectedZimmer.fields.zimmernummer} ausgewählt</span>
              </div>
              <span className="text-primary font-semibold shrink-0">{selectedZimmer.fields.preis_pro_nacht ?? 0} €/Nacht</span>
            </div>
          )}
        </div>
      )}

      {/* ---- STEP 3: Buchungsdetails ---- */}
      {currentStep === 3 && (
        <div className="space-y-5">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setCurrentStep(2)}
              className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              <IconArrowLeft size={15} />
              Zurück
            </button>
            <div>
              <h2 className="text-lg font-semibold mb-0.5">Buchungsdetails</h2>
              <p className="text-sm text-muted-foreground">Lege Zeitraum, Extras und Zahlungsart fest.</p>
            </div>
          </div>

          {/* Context bar */}
          <div className="rounded-xl border bg-muted/40 px-4 py-3 flex flex-wrap gap-4 text-sm overflow-hidden">
            <div className="flex items-center gap-2 min-w-0">
              <IconUser size={15} className="text-muted-foreground shrink-0" />
              <span className="truncate font-medium">{selectedGast?.fields.vorname} {selectedGast?.fields.nachname}</span>
            </div>
            <div className="flex items-center gap-2 min-w-0">
              <IconBed size={15} className="text-muted-foreground shrink-0" />
              <span className="truncate font-medium">Zimmer {selectedZimmer?.fields.zimmernummer} · {selectedZimmer?.fields.zimmertyp?.label}</span>
            </div>
          </div>

          {/* Date fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium flex items-center gap-2">
                <IconCalendar size={14} className="text-muted-foreground" />
                Check-in Datum *
              </label>
              <input
                type="datetime-local"
                value={checkinDatum}
                onChange={e => setCheckinDatum(e.target.value)}
                className="w-full border rounded-lg px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/40"
                required
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium flex items-center gap-2">
                <IconCalendar size={14} className="text-muted-foreground" />
                Check-out Datum *
              </label>
              <input
                type="datetime-local"
                value={checkoutDatum}
                onChange={e => setCheckoutDatum(e.target.value)}
                min={checkinDatum}
                className="w-full border rounded-lg px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/40"
                required
              />
            </div>
          </div>

          {/* Nights info */}
          {anzahlNaechte > 0 && (
            <div className="rounded-lg bg-primary/5 border border-primary/20 px-4 py-2.5 text-sm text-primary font-medium">
              {anzahlNaechte} {anzahlNaechte === 1 ? 'Nacht' : 'Nächte'} ausgewählt
            </div>
          )}

          {/* Persons */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium">Anzahl Personen</label>
            <input
              type="number"
              value={anzahlPersonen}
              min={1}
              max={kapazitaet}
              onChange={e => setAnzahlPersonen(Math.max(1, Math.min(kapazitaet, parseInt(e.target.value) || 1)))}
              className="w-full border rounded-lg px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
            <p className="text-xs text-muted-foreground">Max. Kapazität: {kapazitaet} Personen</p>
          </div>

          {/* Extras */}
          <div className="space-y-2">
            <p className="text-sm font-medium">Extras</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setFruehstueck(prev => !prev)}
                className={`flex items-center gap-3 p-4 rounded-xl border text-left transition-colors ${
                  fruehstueck ? 'border-primary bg-primary/5' : 'border-border bg-card hover:bg-accent'
                }`}
              >
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${fruehstueck ? 'bg-primary text-primary-foreground' : 'bg-muted'}`}>
                  <IconCoffee size={16} />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium">Frühstück</p>
                  <p className="text-xs text-muted-foreground">{fruehstueck ? 'Inkl.' : 'Nicht inkl.'}</p>
                </div>
                {fruehstueck && <IconCheck size={16} className="text-primary ml-auto shrink-0" stroke={2.5} />}
              </button>

              <button
                type="button"
                onClick={() => setTransfer(prev => !prev)}
                className={`flex items-center gap-3 p-4 rounded-xl border text-left transition-colors ${
                  transfer ? 'border-primary bg-primary/5' : 'border-border bg-card hover:bg-accent'
                }`}
              >
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${transfer ? 'bg-primary text-primary-foreground' : 'bg-muted'}`}>
                  <IconCar size={16} />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium">Transfer</p>
                  <p className="text-xs text-muted-foreground">{transfer ? 'Inkl.' : 'Nicht inkl.'}</p>
                </div>
                {transfer && <IconCheck size={16} className="text-primary ml-auto shrink-0" stroke={2.5} />}
              </button>
            </div>
          </div>

          {/* Sonderwünsche */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium">Sonderwünsche</label>
            <textarea
              value={sonderwuensche}
              onChange={e => setSonderwuensche(e.target.value)}
              rows={3}
              placeholder="z.B. Zimmer auf hoher Etage, Babybett gewünscht ..."
              className="w-full border rounded-lg px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/40 resize-none"
            />
          </div>

          {/* Zahlungsart */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium flex items-center gap-2">
              <IconCreditCard size={14} className="text-muted-foreground" />
              Zahlungsart
            </label>
            <select
              value={zahlungsart}
              onChange={e => setZahlungsart(e.target.value)}
              className="w-full border rounded-lg px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/40"
            >
              {ZAHLUNGSART_OPTIONS.map(opt => (
                <option key={opt.key} value={opt.key}>{opt.label}</option>
              ))}
            </select>
          </div>

          {/* Price preview */}
          {anzahlNaechte > 0 && preisProNacht > 0 && (
            <div className="space-y-3">
              <div className="rounded-xl border bg-card p-4 space-y-2">
                <p className="text-sm font-semibold text-foreground">Preisvorschau</p>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">{anzahlNaechte} × {preisProNacht} €/Nacht</span>
                  <span className="font-bold text-primary text-base">{gesamtpreis.toFixed(2)} €</span>
                </div>
              </div>
              <BudgetTracker
                budget={budgetMax}
                booked={gesamtpreis}
                label="Preisindikator (30-Nächte-Basis)"
                showRemaining={false}
              />
            </div>
          )}

          <div className="flex justify-end pt-2">
            <Button
              onClick={() => setCurrentStep(4)}
              disabled={!checkinDatum || !checkoutDatum || anzahlNaechte <= 0}
              className="gap-2"
            >
              Weiter zur Zusammenfassung
              <IconArrowRight size={16} />
            </Button>
          </div>
        </div>
      )}

      {/* ---- STEP 4: Zusammenfassung & Bestätigen ---- */}
      {currentStep === 4 && (
        <div className="space-y-5">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setCurrentStep(3)}
              className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              <IconArrowLeft size={15} />
              Zurück
            </button>
            <div>
              <h2 className="text-lg font-semibold mb-0.5">Zusammenfassung</h2>
              <p className="text-sm text-muted-foreground">Überprüfe alle Angaben und bestätige die Buchung.</p>
            </div>
          </div>

          {/* Summary card */}
          <div className="rounded-xl border bg-card divide-y overflow-hidden">
            {/* Guest */}
            <div className="px-5 py-4 flex items-start gap-4">
              <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                <IconUser size={17} className="text-primary" />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground mb-0.5">Gast</p>
                <p className="font-medium text-sm truncate">
                  {selectedGast?.fields.vorname} {selectedGast?.fields.nachname}
                </p>
                {selectedGast?.fields.email && (
                  <p className="text-xs text-muted-foreground truncate">{selectedGast.fields.email}</p>
                )}
              </div>
            </div>

            {/* Room */}
            <div className="px-5 py-4 flex items-start gap-4">
              <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                <IconBed size={17} className="text-primary" />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground mb-0.5">Zimmer</p>
                <p className="font-medium text-sm">Zimmer {selectedZimmer?.fields.zimmernummer}</p>
                <p className="text-xs text-muted-foreground">
                  {selectedZimmer?.fields.zimmertyp?.label}
                  {selectedZimmer?.fields.etage != null ? ` · Etage ${selectedZimmer.fields.etage}` : ''}
                </p>
              </div>
            </div>

            {/* Dates */}
            <div className="px-5 py-4 flex items-start gap-4">
              <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                <IconCalendar size={17} className="text-primary" />
              </div>
              <div className="grid grid-cols-2 gap-x-6 gap-y-1 min-w-0 flex-1 text-sm">
                <div>
                  <p className="text-xs text-muted-foreground">Check-in</p>
                  <p className="font-medium">{checkinDatum.slice(0, 16).replace('T', ' ')}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Check-out</p>
                  <p className="font-medium">{checkoutDatum.slice(0, 16).replace('T', ' ')}</p>
                </div>
                <div className="col-span-2 mt-1">
                  <span className="text-xs text-muted-foreground">Nächte: </span>
                  <span className="text-xs font-semibold">{anzahlNaechte}</span>
                  <span className="text-xs text-muted-foreground ml-3">Personen: </span>
                  <span className="text-xs font-semibold">{anzahlPersonen}</span>
                </div>
              </div>
            </div>

            {/* Extras */}
            <div className="px-5 py-4 flex flex-wrap gap-x-6 gap-y-1 text-sm">
              <div className="flex items-center gap-2">
                <IconCoffee size={14} className="text-muted-foreground" />
                <span className="text-muted-foreground">Frühstück:</span>
                <span className="font-medium">{fruehstueck ? 'Ja' : 'Nein'}</span>
              </div>
              <div className="flex items-center gap-2">
                <IconCar size={14} className="text-muted-foreground" />
                <span className="text-muted-foreground">Transfer:</span>
                <span className="font-medium">{transfer ? 'Ja' : 'Nein'}</span>
              </div>
              <div className="flex items-center gap-2">
                <IconCreditCard size={14} className="text-muted-foreground" />
                <span className="text-muted-foreground">Zahlungsart:</span>
                <span className="font-medium">
                  {ZAHLUNGSART_OPTIONS.find(o => o.key === zahlungsart)?.label ?? zahlungsart}
                </span>
              </div>
            </div>

            {sonderwuensche && (
              <div className="px-5 py-4 text-sm">
                <p className="text-xs text-muted-foreground mb-0.5">Sonderwünsche</p>
                <p className="text-sm line-clamp-2">{sonderwuensche}</p>
              </div>
            )}

            {/* Status badges */}
            <div className="px-5 py-4 flex flex-wrap gap-3 text-xs">
              <span className="bg-gray-100 text-gray-700 px-2.5 py-1 rounded-full font-medium">Buchungsstatus: Ausstehend</span>
              <span className="bg-amber-100 text-amber-700 px-2.5 py-1 rounded-full font-medium">Zahlung: Ausstehend</span>
            </div>

            {/* Price */}
            <div className="px-5 py-4 flex items-center justify-between bg-primary/5">
              <div>
                <p className="text-xs text-muted-foreground">Gesamtpreis</p>
                <p className="text-xs text-muted-foreground">{anzahlNaechte} Nächte × {preisProNacht} €/Nacht</p>
              </div>
              <p className="text-2xl font-bold text-primary">{gesamtpreis.toFixed(2)} €</p>
            </div>
          </div>

          {submitError && (
            <div className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
              Fehler beim Anlegen: {submitError}
            </div>
          )}

          <div className="flex justify-end">
            <Button
              onClick={handleSubmit}
              disabled={submitting}
              size="lg"
              className="gap-2"
            >
              {submitting ? (
                <>Buchung wird angelegt …</>
              ) : (
                <>
                  <IconCheck size={18} stroke={2.5} />
                  Buchung anlegen
                </>
              )}
            </Button>
          </div>
        </div>
      )}
    </IntentWizardShell>
  );
}
