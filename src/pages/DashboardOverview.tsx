import { useDashboardData } from '@/hooks/useDashboardData';
import { enrichBuchungsverwaltung } from '@/lib/enrich';
import type { EnrichedBuchungsverwaltung } from '@/types/enriched';
import type { Zimmerverwaltung } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { LivingAppsService, createRecordUrl } from '@/services/livingAppsService';
import { formatDate, formatCurrency } from '@/lib/formatters';
import { useState, useMemo } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { StatCard } from '@/components/StatCard';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';
import { BuchungsverwaltungDialog } from '@/components/dialogs/BuchungsverwaltungDialog';
import { ZimmerverwaltungDialog } from '@/components/dialogs/ZimmerverwaltungDialog';
import {
  IconAlertCircle, IconTool, IconRefresh, IconCheck,
  IconPlus, IconPencil, IconTrash, IconBed, IconUsers,
  IconCalendar, IconCurrencyEuro, IconClock, IconDoorEnter, IconDoorExit,
  IconFilter, IconChevronRight, IconClipboardCheck,
} from '@tabler/icons-react';

const APPGROUP_ID = '6a0589c6d7c0b9b00a2a792f';
const REPAIR_ENDPOINT = '/claude/build/repair';

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  ausstehend:   { label: 'Ausstehend',   color: 'text-amber-700',   bg: 'bg-amber-50 border-amber-200' },
  bestaetigt:   { label: 'Bestätigt',    color: 'text-blue-700',    bg: 'bg-blue-50 border-blue-200' },
  eingecheckt:  { label: 'Eingecheckt',  color: 'text-green-700',   bg: 'bg-green-50 border-green-200' },
  ausgecheckt:  { label: 'Ausgecheckt',  color: 'text-slate-600',   bg: 'bg-slate-50 border-slate-200' },
  storniert:    { label: 'Storniert',    color: 'text-red-700',     bg: 'bg-red-50 border-red-200' },
  no_show:      { label: 'No-Show',      color: 'text-orange-700',  bg: 'bg-orange-50 border-orange-200' },
};

const ZIMMER_STATUS_CONFIG: Record<string, { label: string; dot: string; badge: string }> = {
  verfuegbar:     { label: 'Verfügbar',       dot: 'bg-green-500',  badge: 'bg-green-100 text-green-700' },
  belegt:         { label: 'Belegt',          dot: 'bg-red-500',    badge: 'bg-red-100 text-red-700' },
  reinigung:      { label: 'In Reinigung',    dot: 'bg-amber-500',  badge: 'bg-amber-100 text-amber-700' },
  ausser_betrieb: { label: 'Außer Betrieb',   dot: 'bg-slate-400',  badge: 'bg-slate-100 text-slate-600' },
};

const KANBAN_COLUMNS = ['ausstehend', 'bestaetigt', 'eingecheckt', 'ausgecheckt'];

export default function DashboardOverview() {
  const {
    zimmerverwaltung, gaesteverwaltung, buchungsverwaltung,
    zimmerverwaltungMap, gaesteverwaltungMap,
    loading, error, fetchAll,
  } = useDashboardData();

  const enrichedBuchungsverwaltung = enrichBuchungsverwaltung(buchungsverwaltung, { gaesteverwaltungMap, zimmerverwaltungMap });

  // State — ALL hooks before early returns!
  const [buchungDialogOpen, setBuchungDialogOpen] = useState(false);
  const [editBuchung, setEditBuchung] = useState<EnrichedBuchungsverwaltung | null>(null);
  const [deleteBuchung, setDeleteBuchung] = useState<EnrichedBuchungsverwaltung | null>(null);
  const [zimmerDialogOpen, setZimmerDialogOpen] = useState(false);
  const [editZimmer, setEditZimmer] = useState<Zimmerverwaltung | null>(null);
  const [statusFilter, setStatusFilter] = useState<string | null>(null);

  const today = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const checkinHeute = useMemo(() =>
    enrichedBuchungsverwaltung.filter(b =>
      b.fields.checkin_datum?.slice(0, 10) === today &&
      b.fields.buchungsstatus?.key !== 'storniert' &&
      b.fields.buchungsstatus?.key !== 'no_show'
    ), [enrichedBuchungsverwaltung, today]);

  const checkoutHeute = useMemo(() =>
    enrichedBuchungsverwaltung.filter(b =>
      b.fields.checkout_datum?.slice(0, 10) === today &&
      b.fields.buchungsstatus?.key !== 'storniert' &&
      b.fields.buchungsstatus?.key !== 'no_show'
    ), [enrichedBuchungsverwaltung, today]);

  const verfuegbareZimmer = useMemo(() =>
    zimmerverwaltung.filter(z => z.fields.verfuegbarkeit?.key === 'verfuegbar'), [zimmerverwaltung]);

  const umsatzGesamt = useMemo(() =>
    buchungsverwaltung.reduce((sum, b) => sum + (b.fields.gesamtpreis ?? 0), 0),
    [buchungsverwaltung]);

  const kanbanData = useMemo(() => {
    const cols: Record<string, EnrichedBuchungsverwaltung[]> = {};
    for (const col of KANBAN_COLUMNS) cols[col] = [];
    for (const b of enrichedBuchungsverwaltung) {
      const key = b.fields.buchungsstatus?.key ?? 'ausstehend';
      if (cols[key] !== undefined) cols[key].push(b);
    }
    return cols;
  }, [enrichedBuchungsverwaltung]);

  const filteredKanban = useMemo(() => {
    if (!statusFilter) return kanbanData;
    const result: Record<string, EnrichedBuchungsverwaltung[]> = {};
    for (const col of KANBAN_COLUMNS) {
      result[col] = kanbanData[col].filter(b => {
        const key = b.fields.zahlungsstatus?.key ?? '';
        return key === statusFilter;
      });
    }
    return result;
  }, [kanbanData, statusFilter]);

  if (loading) return <DashboardSkeleton />;
  if (error) return <DashboardError error={error} onRetry={fetchAll} />;

  const handleBuchungSubmit = async (fields: Record<string, unknown>) => {
    if (editBuchung) {
      await LivingAppsService.updateBuchungsverwaltungEntry(editBuchung.record_id, fields as any);
    } else {
      await LivingAppsService.createBuchungsverwaltungEntry(fields as any);
    }
    fetchAll();
  };

  const handleBuchungDelete = async () => {
    if (!deleteBuchung) return;
    await LivingAppsService.deleteBuchungsverwaltungEntry(deleteBuchung.record_id);
    setDeleteBuchung(null);
    fetchAll();
  };

  const handleZimmerSubmit = async (fields: Record<string, unknown>) => {
    if (editZimmer) {
      await LivingAppsService.updateZimmerverwaltungEntry(editZimmer.record_id, fields as any);
    } else {
      await LivingAppsService.createZimmerverwaltungEntry(fields as any);
    }
    fetchAll();
  };

  const openEditBuchung = (b: EnrichedBuchungsverwaltung) => {
    setEditBuchung(b);
    setBuchungDialogOpen(true);
  };

  const openNewBuchung = () => {
    setEditBuchung(null);
    setBuchungDialogOpen(true);
  };

  const openEditZimmer = (z: Zimmerverwaltung) => {
    setEditZimmer(z);
    setZimmerDialogOpen(true);
  };

  const openNewZimmer = () => {
    setEditZimmer(null);
    setZimmerDialogOpen(true);
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Workflow-Navigation */}
      <div className="grid grid-cols-1 gap-3">
        <a
          href="#/intents/neue-buchung"
          className="bg-card border border-border rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow flex items-center gap-4 overflow-hidden border-l-4 border-l-primary"
        >
          <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
            <IconClipboardCheck size={20} className="text-primary" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-foreground truncate">Neue Buchung anlegen</p>
            <p className="text-xs text-muted-foreground truncate">Gast auswählen → Zimmer wählen → Details eingeben → Buchung bestätigen</p>
          </div>
          <IconChevronRight size={18} className="text-muted-foreground shrink-0" />
        </a>
      </div>

      {/* KPI-Karten */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          title="Buchungen gesamt"
          value={String(buchungsverwaltung.length)}
          description="Alle Buchungen"
          icon={<IconCalendar size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Zimmer verfügbar"
          value={`${verfuegbareZimmer.length} / ${zimmerverwaltung.length}`}
          description="Freie Zimmer"
          icon={<IconBed size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Check-in heute"
          value={String(checkinHeute.length)}
          description="Ankünfte heute"
          icon={<IconDoorEnter size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Umsatz gesamt"
          value={formatCurrency(umsatzGesamt)}
          description="Alle Buchungen"
          icon={<IconCurrencyEuro size={18} className="text-muted-foreground" />}
        />
      </div>

      {/* Heute: Check-in & Check-out */}
      {(checkinHeute.length > 0 || checkoutHeute.length > 0) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {checkinHeute.length > 0 && (
            <div className="rounded-2xl border border-green-200 bg-green-50 p-4">
              <div className="flex items-center gap-2 mb-3">
                <IconDoorEnter size={16} className="text-green-600 shrink-0" />
                <span className="text-sm font-semibold text-green-700">Ankünfte heute ({checkinHeute.length})</span>
              </div>
              <div className="space-y-2">
                {checkinHeute.slice(0, 3).map(b => (
                  <div key={b.record_id} className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-green-900 truncate min-w-0">
                      {b.gastName || b.fields.buchungsnummer || '–'}
                    </span>
                    <span className="text-xs text-green-600 shrink-0">
                      {b.zimmerName || '–'}
                    </span>
                  </div>
                ))}
                {checkinHeute.length > 3 && (
                  <span className="text-xs text-green-600">+{checkinHeute.length - 3} weitere</span>
                )}
              </div>
            </div>
          )}
          {checkoutHeute.length > 0 && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
              <div className="flex items-center gap-2 mb-3">
                <IconDoorExit size={16} className="text-amber-600 shrink-0" />
                <span className="text-sm font-semibold text-amber-700">Abreisen heute ({checkoutHeute.length})</span>
              </div>
              <div className="space-y-2">
                {checkoutHeute.slice(0, 3).map(b => (
                  <div key={b.record_id} className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-amber-900 truncate min-w-0">
                      {b.gastName || b.fields.buchungsnummer || '–'}
                    </span>
                    <span className="text-xs text-amber-600 shrink-0">
                      {b.zimmerName || '–'}
                    </span>
                  </div>
                ))}
                {checkoutHeute.length > 3 && (
                  <span className="text-xs text-amber-600">+{checkoutHeute.length - 3} weitere</span>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Kanban Board — Buchungen */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-semibold text-foreground">Buchungsübersicht</h2>
            <div className="flex items-center gap-1 flex-wrap">
              <button
                onClick={() => setStatusFilter(null)}
                className={`text-xs px-2 py-0.5 rounded-full border transition-colors ${!statusFilter ? 'bg-primary text-primary-foreground border-primary' : 'border-border text-muted-foreground hover:bg-muted'}`}
              >
                Alle
              </button>
              <button
                onClick={() => setStatusFilter(statusFilter === 'zahlung_ausstehend' ? null : 'zahlung_ausstehend')}
                className={`text-xs px-2 py-0.5 rounded-full border transition-colors ${statusFilter === 'zahlung_ausstehend' ? 'bg-amber-600 text-white border-amber-600' : 'border-border text-muted-foreground hover:bg-muted'}`}
              >
                <IconFilter size={10} className="inline mr-0.5" />Zahlung offen
              </button>
            </div>
          </div>
          <Button size="sm" onClick={openNewBuchung}>
            <IconPlus size={14} className="mr-1 shrink-0" />
            <span className="hidden sm:inline">Neue Buchung</span>
            <span className="sm:hidden">Buchung</span>
          </Button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 overflow-x-auto">
          {KANBAN_COLUMNS.map(colKey => {
            const cfg = STATUS_CONFIG[colKey];
            const items = filteredKanban[colKey] ?? [];
            return (
              <div key={colKey} className={`rounded-2xl border ${cfg.bg} flex flex-col min-h-[220px]`}>
                <div className={`px-3 py-2.5 border-b border-current/10 flex items-center justify-between`}>
                  <span className={`text-xs font-semibold uppercase tracking-wide ${cfg.color}`}>{cfg.label}</span>
                  <span className={`text-xs font-bold ${cfg.color} bg-white/60 rounded-full w-5 h-5 flex items-center justify-center`}>{items.length}</span>
                </div>
                <div className="flex-1 p-2 space-y-2 overflow-y-auto max-h-80">
                  {items.length === 0 && (
                    <div className="flex flex-col items-center justify-center py-8 gap-1">
                      <IconCalendar size={24} className="text-current opacity-20" />
                      <span className="text-xs text-current opacity-40">Keine Buchungen</span>
                    </div>
                  )}
                  {items.map(b => (
                    <BookingCard
                      key={b.record_id}
                      booking={b}
                      onEdit={() => openEditBuchung(b)}
                      onDelete={() => setDeleteBuchung(b)}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Zimmer-Statusgrid */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h2 className="text-base font-semibold text-foreground">Zimmerstatus</h2>
          <Button size="sm" variant="outline" onClick={openNewZimmer}>
            <IconPlus size={14} className="mr-1 shrink-0" />
            <span className="hidden sm:inline">Zimmer hinzufügen</span>
            <span className="sm:hidden">Zimmer</span>
          </Button>
        </div>
        {zimmerverwaltung.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3 rounded-2xl border border-dashed">
            <IconBed size={40} className="text-muted-foreground" stroke={1.5} />
            <p className="text-sm text-muted-foreground">Noch keine Zimmer angelegt</p>
            <Button size="sm" onClick={openNewZimmer}>
              <IconPlus size={14} className="mr-1" />Zimmer anlegen
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
            {zimmerverwaltung.map(z => (
              <ZimmerCard key={z.record_id} zimmer={z} onEdit={() => openEditZimmer(z)} />
            ))}
          </div>
        )}
      </div>

      {/* Dialogs */}
      <BuchungsverwaltungDialog
        open={buchungDialogOpen}
        onClose={() => { setBuchungDialogOpen(false); setEditBuchung(null); }}
        onSubmit={handleBuchungSubmit}
        defaultValues={editBuchung ? {
          ...editBuchung.fields,
          gast: editBuchung.fields.gast ? createRecordUrl(APP_IDS.GAESTEVERWALTUNG, editBuchung.fields.gast) : undefined,
          zimmer: editBuchung.fields.zimmer ? createRecordUrl(APP_IDS.ZIMMERVERWALTUNG, editBuchung.fields.zimmer) : undefined,
        } : undefined}
        gaesteverwaltungList={gaesteverwaltung}
        zimmerverwaltungList={zimmerverwaltung}
        enablePhotoScan={AI_PHOTO_SCAN['Buchungsverwaltung']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Buchungsverwaltung']}
      />

      <ZimmerverwaltungDialog
        open={zimmerDialogOpen}
        onClose={() => { setZimmerDialogOpen(false); setEditZimmer(null); }}
        onSubmit={handleZimmerSubmit}
        defaultValues={editZimmer?.fields}
        enablePhotoScan={AI_PHOTO_SCAN['Zimmerverwaltung']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Zimmerverwaltung']}
      />

      <ConfirmDialog
        open={!!deleteBuchung}
        title="Buchung löschen"
        description={`Buchung ${deleteBuchung?.fields.buchungsnummer || ''} wirklich löschen?`}
        onConfirm={handleBuchungDelete}
        onClose={() => setDeleteBuchung(null)}
      />
    </div>
  );
}

// Booking Card Component
function BookingCard({
  booking,
  onEdit,
  onDelete,
}: {
  booking: EnrichedBuchungsverwaltung;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const zahlungKey = booking.fields.zahlungsstatus?.key ?? '';
  const zahlungLabel = booking.fields.zahlungsstatus?.label ?? '';

  return (
    <div className="bg-white/80 rounded-xl p-2.5 border border-white/60 shadow-sm">
      <div className="flex items-start justify-between gap-1 mb-1.5">
        <p className="text-xs font-semibold text-foreground truncate min-w-0">
          {booking.gastName || booking.fields.buchungsnummer || '–'}
        </p>
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            onClick={onEdit}
            className="p-0.5 rounded hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
            title="Bearbeiten"
          >
            <IconPencil size={12} />
          </button>
          <button
            onClick={onDelete}
            className="p-0.5 rounded hover:bg-red-50 transition-colors text-muted-foreground hover:text-red-600"
            title="Löschen"
          >
            <IconTrash size={12} />
          </button>
        </div>
      </div>

      {booking.zimmerName && (
        <div className="flex items-center gap-1 mb-1">
          <IconBed size={11} className="text-muted-foreground shrink-0" />
          <span className="text-xs text-muted-foreground truncate">{booking.zimmerName}</span>
        </div>
      )}

      <div className="flex items-center gap-1 mb-1">
        <IconClock size={11} className="text-muted-foreground shrink-0" />
        <span className="text-xs text-muted-foreground">
          {formatDate(booking.fields.checkin_datum)} – {formatDate(booking.fields.checkout_datum)}
        </span>
      </div>

      {booking.fields.anzahl_personen && (
        <div className="flex items-center gap-1 mb-1.5">
          <IconUsers size={11} className="text-muted-foreground shrink-0" />
          <span className="text-xs text-muted-foreground">{booking.fields.anzahl_personen} Person{booking.fields.anzahl_personen !== 1 ? 'en' : ''}</span>
        </div>
      )}

      <div className="flex items-center justify-between gap-1 flex-wrap">
        {booking.fields.gesamtpreis != null && (
          <span className="text-xs font-semibold text-foreground">{formatCurrency(booking.fields.gesamtpreis)}</span>
        )}
        {zahlungLabel && (
          <Badge
            variant="outline"
            className={`text-[10px] px-1.5 py-0 h-4 shrink-0 ${zahlungKey === 'vollstaendig_bezahlt' ? 'bg-green-50 text-green-700 border-green-200' : zahlungKey === 'zahlung_ausstehend' ? 'bg-amber-50 text-amber-700 border-amber-200' : 'bg-muted text-muted-foreground'}`}
          >
            {zahlungLabel}
          </Badge>
        )}
      </div>
    </div>
  );
}

// Zimmer Card Component
function ZimmerCard({
  zimmer,
  onEdit,
}: {
  zimmer: Zimmerverwaltung;
  onEdit: () => void;
}) {
  const statusKey = zimmer.fields.verfuegbarkeit?.key ?? 'verfuegbar';
  const statusCfg = ZIMMER_STATUS_CONFIG[statusKey] ?? ZIMMER_STATUS_CONFIG['verfuegbar'];

  return (
    <button
      onClick={onEdit}
      className="rounded-xl border bg-card p-3 text-left hover:shadow-md transition-all group w-full"
    >
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm font-bold text-foreground truncate min-w-0">
          {zimmer.fields.zimmernummer || '–'}
        </span>
        <div className={`w-2.5 h-2.5 rounded-full shrink-0 ${statusCfg.dot}`} />
      </div>
      <p className="text-xs text-muted-foreground mb-2 truncate">
        {zimmer.fields.zimmertyp?.label || '–'}
      </p>
      <div className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full inline-block ${statusCfg.badge}`}>
        {statusCfg.label}
      </div>
      {zimmer.fields.preis_pro_nacht != null && (
        <p className="text-xs font-semibold text-foreground mt-1.5">{formatCurrency(zimmer.fields.preis_pro_nacht)}/Nacht</p>
      )}
    </button>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-64 rounded-2xl" />)}
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
        {[...Array(6)].map((_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)}
      </div>
    </div>
  );
}

function DashboardError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  const [repairing, setRepairing] = useState(false);
  const [repairStatus, setRepairStatus] = useState('');
  const [repairDone, setRepairDone] = useState(false);
  const [repairFailed, setRepairFailed] = useState(false);

  const handleRepair = async () => {
    setRepairing(true);
    setRepairStatus('Reparatur wird gestartet...');
    setRepairFailed(false);

    const errorContext = JSON.stringify({
      type: 'data_loading',
      message: error.message,
      stack: (error.stack ?? '').split('\n').slice(0, 10).join('\n'),
      url: window.location.href,
    });

    try {
      const resp = await fetch(REPAIR_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ appgroup_id: APPGROUP_ID, error_context: errorContext }),
      });

      if (!resp.ok || !resp.body) {
        setRepairing(false);
        setRepairFailed(true);
        return;
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const raw of lines) {
          const line = raw.trim();
          if (!line.startsWith('data: ')) continue;
          const content = line.slice(6);
          if (content.startsWith('[STATUS]')) {
            setRepairStatus(content.replace(/^\[STATUS]\s*/, ''));
          }
          if (content.startsWith('[DONE]')) {
            setRepairDone(true);
            setRepairing(false);
          }
          if (content.startsWith('[ERROR]') && !content.includes('Dashboard-Links')) {
            setRepairFailed(true);
          }
        }
      }
    } catch {
      setRepairing(false);
      setRepairFailed(true);
    }
  };

  if (repairDone) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <div className="w-12 h-12 rounded-2xl bg-green-500/10 flex items-center justify-center">
          <IconCheck size={22} className="text-green-500" />
        </div>
        <div className="text-center">
          <h3 className="font-semibold text-foreground mb-1">Dashboard repariert</h3>
          <p className="text-sm text-muted-foreground max-w-xs">Das Problem wurde behoben. Bitte laden Sie die Seite neu.</p>
        </div>
        <Button size="sm" onClick={() => window.location.reload()}>
          <IconRefresh size={14} className="mr-1" />Neu laden
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center py-24 gap-4">
      <div className="w-12 h-12 rounded-2xl bg-destructive/10 flex items-center justify-center">
        <IconAlertCircle size={22} className="text-destructive" />
      </div>
      <div className="text-center">
        <h3 className="font-semibold text-foreground mb-1">Fehler beim Laden</h3>
        <p className="text-sm text-muted-foreground max-w-xs">
          {repairing ? repairStatus : error.message}
        </p>
      </div>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={onRetry} disabled={repairing}>Erneut versuchen</Button>
        <Button size="sm" onClick={handleRepair} disabled={repairing}>
          {repairing
            ? <span className="inline-block w-3.5 h-3.5 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin mr-1" />
            : <IconTool size={14} className="mr-1" />}
          {repairing ? 'Reparatur läuft...' : 'Dashboard reparieren'}
        </Button>
      </div>
      {repairFailed && <p className="text-sm text-destructive">Automatische Reparatur fehlgeschlagen. Bitte kontaktieren Sie den Support.</p>}
    </div>
  );
}
