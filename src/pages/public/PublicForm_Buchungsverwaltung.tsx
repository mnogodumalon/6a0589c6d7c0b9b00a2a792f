import { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select, SelectContent, SelectItem,
  SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { lookupKey } from '@/lib/formatters';

// Empty PROXY_BASE → relative URLs (dashboard and form-proxy share the domain).
const PROXY_BASE = '';
const APP_ID = '6a0589ad434ecc59cda539ab';
const SUBMIT_PATH = `/rest/apps/${APP_ID}/records`;
const ALTCHA_SCRIPT_SRC = 'https://cdn.jsdelivr.net/npm/altcha/dist/altcha.min.js';

async function submitPublicForm(fields: Record<string, unknown>, captchaToken: string) {
  const res = await fetch(`${PROXY_BASE}/api${SUBMIT_PATH}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Captcha-Token': captchaToken,
    },
    body: JSON.stringify({ fields }),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(err || 'Submission failed');
  }
  return res.json();
}


function cleanFields(fields: Record<string, unknown>): Record<string, unknown> {
  const cleaned: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(fields)) {
    if (value == null) continue;
    if (typeof value === 'object' && !Array.isArray(value) && 'key' in (value as any)) {
      cleaned[key] = (value as any).key;
    } else if (Array.isArray(value)) {
      cleaned[key] = value.map(item =>
        typeof item === 'object' && item !== null && 'key' in item ? item.key : item
      );
    } else {
      cleaned[key] = value;
    }
  }
  return cleaned;
}

export default function PublicFormBuchungsverwaltung() {
  const [fields, setFields] = useState<Record<string, any>>({});
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const captchaRef = useRef<HTMLElement | null>(null);

  // Load the ALTCHA web component script once per page.
  useEffect(() => {
    if (document.querySelector(`script[src="${ALTCHA_SCRIPT_SRC}"]`)) return;
    const s = document.createElement('script');
    s.src = ALTCHA_SCRIPT_SRC;
    s.defer = true;
    document.head.appendChild(s);
  }, []);

  useEffect(() => {
    const hash = window.location.hash;
    const qIdx = hash.indexOf('?');
    if (qIdx === -1) return;
    const params = new URLSearchParams(hash.slice(qIdx + 1));
    const prefill: Record<string, any> = {};
    params.forEach((value, key) => { prefill[key] = value; });
    if (Object.keys(prefill).length) setFields(prev => ({ ...prefill, ...prev }));
  }, []);

  function readCaptchaToken(): string | null {
    const el = captchaRef.current as any;
    if (!el) return null;
    return el.value || el.getAttribute('value') || null;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const token = readCaptchaToken();
    if (!token) {
      setError('Bitte warte auf die Spam-Prüfung und versuche es erneut.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await submitPublicForm(cleanFields(fields), token);
      setSubmitted(true);
    } catch (err: any) {
      setError(err.message || 'Etwas ist schiefgelaufen. Bitte versuche es erneut.');
    } finally {
      setSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="text-center space-y-4 max-w-md">
          <div className="h-16 w-16 mx-auto rounded-full bg-primary/10 flex items-center justify-center">
            <svg className="h-8 w-8 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h2 className="text-xl font-bold">Vielen Dank!</h2>
          <p className="text-muted-foreground">Deine Eingabe wurde erfolgreich übermittelt.</p>
          <Button variant="outline" className="mt-4" onClick={() => { setSubmitted(false); setFields({}); }}>
            Weitere Eingabe
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-lg">
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold text-foreground">Buchungsverwaltung — Formular</h1>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 bg-card rounded-xl border border-border p-6 shadow-md">
          <div className="space-y-2">
            <Label htmlFor="buchungsnummer">Buchungsnummer</Label>
            <Input
              id="buchungsnummer"
              value={fields.buchungsnummer ?? ''}
              onChange={e => setFields(f => ({ ...f, buchungsnummer: e.target.value }))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="anzahl_personen">Anzahl der Personen</Label>
            <Input
              id="anzahl_personen"
              type="number"
              value={fields.anzahl_personen ?? ''}
              onChange={e => setFields(f => ({ ...f, anzahl_personen: e.target.value ? Number(e.target.value) : undefined }))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="checkin_datum">Check-in Datum und Uhrzeit</Label>
            <Input
              id="checkin_datum"
              type="datetime-local"
              step="60"
              value={fields.checkin_datum ?? ''}
              onChange={e => setFields(f => ({ ...f, checkin_datum: e.target.value }))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="checkout_datum">Check-out Datum und Uhrzeit</Label>
            <Input
              id="checkout_datum"
              type="datetime-local"
              step="60"
              value={fields.checkout_datum ?? ''}
              onChange={e => setFields(f => ({ ...f, checkout_datum: e.target.value }))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="anzahl_naechte">Anzahl der Nächte</Label>
            <Input
              id="anzahl_naechte"
              type="number"
              value={fields.anzahl_naechte ?? ''}
              onChange={e => setFields(f => ({ ...f, anzahl_naechte: e.target.value ? Number(e.target.value) : undefined }))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="buchungsstatus">Buchungsstatus</Label>
            <Select
              value={lookupKey(fields.buchungsstatus) ?? 'none'}
              onValueChange={v => setFields(f => ({ ...f, buchungsstatus: v === 'none' ? undefined : v as any }))}
            >
              <SelectTrigger id="buchungsstatus"><SelectValue placeholder="Auswählen..." /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">—</SelectItem>
                <SelectItem value="ausstehend">Ausstehend</SelectItem>
                <SelectItem value="bestaetigt">Bestätigt</SelectItem>
                <SelectItem value="eingecheckt">Eingecheckt</SelectItem>
                <SelectItem value="ausgecheckt">Ausgecheckt</SelectItem>
                <SelectItem value="storniert">Storniert</SelectItem>
                <SelectItem value="no_show">No-Show</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="zahlungsstatus">Zahlungsstatus</Label>
            <Select
              value={lookupKey(fields.zahlungsstatus) ?? 'none'}
              onValueChange={v => setFields(f => ({ ...f, zahlungsstatus: v === 'none' ? undefined : v as any }))}
            >
              <SelectTrigger id="zahlungsstatus"><SelectValue placeholder="Auswählen..." /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">—</SelectItem>
                <SelectItem value="zahlung_ausstehend">Ausstehend</SelectItem>
                <SelectItem value="teilweise_bezahlt">Teilweise bezahlt</SelectItem>
                <SelectItem value="vollstaendig_bezahlt">Vollständig bezahlt</SelectItem>
                <SelectItem value="rueckerstattung">Rückerstattung</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="zahlungsart">Zahlungsart</Label>
            <Select
              value={lookupKey(fields.zahlungsart) ?? 'none'}
              onValueChange={v => setFields(f => ({ ...f, zahlungsart: v === 'none' ? undefined : v as any }))}
            >
              <SelectTrigger id="zahlungsart"><SelectValue placeholder="Auswählen..." /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">—</SelectItem>
                <SelectItem value="kreditkarte">Kreditkarte</SelectItem>
                <SelectItem value="barzahlung">Barzahlung</SelectItem>
                <SelectItem value="ueberweisung">Überweisung</SelectItem>
                <SelectItem value="paypal">PayPal</SelectItem>
                <SelectItem value="sonstiges_zahlung">Sonstiges</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="gesamtpreis">Gesamtpreis (€)</Label>
            <Input
              id="gesamtpreis"
              type="number"
              value={fields.gesamtpreis ?? ''}
              onChange={e => setFields(f => ({ ...f, gesamtpreis: e.target.value ? Number(e.target.value) : undefined }))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="sonderwuensche">Sonderwünsche</Label>
            <Textarea
              id="sonderwuensche"
              value={fields.sonderwuensche ?? ''}
              onChange={e => setFields(f => ({ ...f, sonderwuensche: e.target.value }))}
              rows={3}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="fruehstueck">Frühstück inklusive</Label>
            <div className="flex items-center gap-2 pt-1">
              <Checkbox
                id="fruehstueck"
                checked={!!fields.fruehstueck}
                onCheckedChange={(v) => setFields(f => ({ ...f, fruehstueck: !!v }))}
              />
              <Label htmlFor="fruehstueck" className="font-normal">Frühstück inklusive</Label>
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="transfer">Flughafentransfer gewünscht</Label>
            <div className="flex items-center gap-2 pt-1">
              <Checkbox
                id="transfer"
                checked={!!fields.transfer}
                onCheckedChange={(v) => setFields(f => ({ ...f, transfer: !!v }))}
              />
              <Label htmlFor="transfer" className="font-normal">Flughafentransfer gewünscht</Label>
            </div>
          </div>

          <altcha-widget
            ref={captchaRef as any}
            challengeurl={`${PROXY_BASE}/api/_challenge?path=${encodeURIComponent(SUBMIT_PATH)}`}
            auto="onsubmit"
            hidefooter
          />

          {error && (
            <div className="text-sm text-destructive bg-destructive/10 rounded-lg p-3">
              {error}
            </div>
          )}

          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting ? 'Wird gesendet...' : 'Absenden'}
          </Button>
        </form>

        <p className="text-xs text-muted-foreground text-center mt-4">
          Powered by Klar
        </p>
      </div>
    </div>
  );
}
