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
import { lookupKey, lookupKeys } from '@/lib/formatters';

// Empty PROXY_BASE → relative URLs (dashboard and form-proxy share the domain).
const PROXY_BASE = '';
const APP_ID = '6a0589a63ba1841b73bde1a3';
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

export default function PublicFormZimmerverwaltung() {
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
          <h1 className="text-2xl font-bold text-foreground">Zimmerverwaltung — Formular</h1>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 bg-card rounded-xl border border-border p-6 shadow-md">
          <div className="space-y-2">
            <Label htmlFor="zimmernummer">Zimmernummer</Label>
            <Input
              id="zimmernummer"
              value={fields.zimmernummer ?? ''}
              onChange={e => setFields(f => ({ ...f, zimmernummer: e.target.value }))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="zimmertyp">Zimmertyp</Label>
            <Select
              value={lookupKey(fields.zimmertyp) ?? 'none'}
              onValueChange={v => setFields(f => ({ ...f, zimmertyp: v === 'none' ? undefined : v as any }))}
            >
              <SelectTrigger id="zimmertyp"><SelectValue placeholder="Auswählen..." /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">—</SelectItem>
                <SelectItem value="einzelzimmer">Einzelzimmer</SelectItem>
                <SelectItem value="doppelzimmer">Doppelzimmer</SelectItem>
                <SelectItem value="suite">Suite</SelectItem>
                <SelectItem value="familienzimmer">Familienzimmer</SelectItem>
                <SelectItem value="deluxe_zimmer">Deluxe-Zimmer</SelectItem>
                <SelectItem value="penthouse">Penthouse</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="preis_pro_nacht">Preis pro Nacht (€)</Label>
            <Input
              id="preis_pro_nacht"
              type="number"
              value={fields.preis_pro_nacht ?? ''}
              onChange={e => setFields(f => ({ ...f, preis_pro_nacht: e.target.value ? Number(e.target.value) : undefined }))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="kapazitaet">Maximale Personenanzahl</Label>
            <Input
              id="kapazitaet"
              type="number"
              value={fields.kapazitaet ?? ''}
              onChange={e => setFields(f => ({ ...f, kapazitaet: e.target.value ? Number(e.target.value) : undefined }))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="ausstattung">Ausstattungsmerkmale</Label>
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Checkbox
                  id="ausstattung_wlan"
                  checked={lookupKeys(fields.ausstattung).includes('wlan')}
                  onCheckedChange={(checked) => {
                    setFields(f => {
                      const current = lookupKeys(f.ausstattung);
                      const next = checked ? [...current, 'wlan'] : current.filter(k => k !== 'wlan');
                      return { ...f, ausstattung: next.length ? next as any : undefined };
                    });
                  }}
                />
                <Label htmlFor="ausstattung_wlan" className="font-normal">WLAN</Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="ausstattung_klimaanlage"
                  checked={lookupKeys(fields.ausstattung).includes('klimaanlage')}
                  onCheckedChange={(checked) => {
                    setFields(f => {
                      const current = lookupKeys(f.ausstattung);
                      const next = checked ? [...current, 'klimaanlage'] : current.filter(k => k !== 'klimaanlage');
                      return { ...f, ausstattung: next.length ? next as any : undefined };
                    });
                  }}
                />
                <Label htmlFor="ausstattung_klimaanlage" className="font-normal">Klimaanlage</Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="ausstattung_balkon"
                  checked={lookupKeys(fields.ausstattung).includes('balkon')}
                  onCheckedChange={(checked) => {
                    setFields(f => {
                      const current = lookupKeys(f.ausstattung);
                      const next = checked ? [...current, 'balkon'] : current.filter(k => k !== 'balkon');
                      return { ...f, ausstattung: next.length ? next as any : undefined };
                    });
                  }}
                />
                <Label htmlFor="ausstattung_balkon" className="font-normal">Balkon</Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="ausstattung_meerblick"
                  checked={lookupKeys(fields.ausstattung).includes('meerblick')}
                  onCheckedChange={(checked) => {
                    setFields(f => {
                      const current = lookupKeys(f.ausstattung);
                      const next = checked ? [...current, 'meerblick'] : current.filter(k => k !== 'meerblick');
                      return { ...f, ausstattung: next.length ? next as any : undefined };
                    });
                  }}
                />
                <Label htmlFor="ausstattung_meerblick" className="font-normal">Meerblick</Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="ausstattung_badewanne"
                  checked={lookupKeys(fields.ausstattung).includes('badewanne')}
                  onCheckedChange={(checked) => {
                    setFields(f => {
                      const current = lookupKeys(f.ausstattung);
                      const next = checked ? [...current, 'badewanne'] : current.filter(k => k !== 'badewanne');
                      return { ...f, ausstattung: next.length ? next as any : undefined };
                    });
                  }}
                />
                <Label htmlFor="ausstattung_badewanne" className="font-normal">Badewanne</Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="ausstattung_dusche"
                  checked={lookupKeys(fields.ausstattung).includes('dusche')}
                  onCheckedChange={(checked) => {
                    setFields(f => {
                      const current = lookupKeys(f.ausstattung);
                      const next = checked ? [...current, 'dusche'] : current.filter(k => k !== 'dusche');
                      return { ...f, ausstattung: next.length ? next as any : undefined };
                    });
                  }}
                />
                <Label htmlFor="ausstattung_dusche" className="font-normal">Dusche</Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="ausstattung_minibar"
                  checked={lookupKeys(fields.ausstattung).includes('minibar')}
                  onCheckedChange={(checked) => {
                    setFields(f => {
                      const current = lookupKeys(f.ausstattung);
                      const next = checked ? [...current, 'minibar'] : current.filter(k => k !== 'minibar');
                      return { ...f, ausstattung: next.length ? next as any : undefined };
                    });
                  }}
                />
                <Label htmlFor="ausstattung_minibar" className="font-normal">Minibar</Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="ausstattung_safe"
                  checked={lookupKeys(fields.ausstattung).includes('safe')}
                  onCheckedChange={(checked) => {
                    setFields(f => {
                      const current = lookupKeys(f.ausstattung);
                      const next = checked ? [...current, 'safe'] : current.filter(k => k !== 'safe');
                      return { ...f, ausstattung: next.length ? next as any : undefined };
                    });
                  }}
                />
                <Label htmlFor="ausstattung_safe" className="font-normal">Safe</Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="ausstattung_fernseher"
                  checked={lookupKeys(fields.ausstattung).includes('fernseher')}
                  onCheckedChange={(checked) => {
                    setFields(f => {
                      const current = lookupKeys(f.ausstattung);
                      const next = checked ? [...current, 'fernseher'] : current.filter(k => k !== 'fernseher');
                      return { ...f, ausstattung: next.length ? next as any : undefined };
                    });
                  }}
                />
                <Label htmlFor="ausstattung_fernseher" className="font-normal">Fernseher</Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="ausstattung_kaffeemaschine"
                  checked={lookupKeys(fields.ausstattung).includes('kaffeemaschine')}
                  onCheckedChange={(checked) => {
                    setFields(f => {
                      const current = lookupKeys(f.ausstattung);
                      const next = checked ? [...current, 'kaffeemaschine'] : current.filter(k => k !== 'kaffeemaschine');
                      return { ...f, ausstattung: next.length ? next as any : undefined };
                    });
                  }}
                />
                <Label htmlFor="ausstattung_kaffeemaschine" className="font-normal">Kaffeemaschine</Label>
              </div>
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="etage">Etage</Label>
            <Input
              id="etage"
              type="number"
              value={fields.etage ?? ''}
              onChange={e => setFields(f => ({ ...f, etage: e.target.value ? Number(e.target.value) : undefined }))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="verfuegbarkeit">Verfügbarkeitsstatus</Label>
            <Select
              value={lookupKey(fields.verfuegbarkeit) ?? 'none'}
              onValueChange={v => setFields(f => ({ ...f, verfuegbarkeit: v === 'none' ? undefined : v as any }))}
            >
              <SelectTrigger id="verfuegbarkeit"><SelectValue placeholder="Auswählen..." /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">—</SelectItem>
                <SelectItem value="verfuegbar">Verfügbar</SelectItem>
                <SelectItem value="belegt">Belegt</SelectItem>
                <SelectItem value="reinigung">In Reinigung</SelectItem>
                <SelectItem value="ausser_betrieb">Außer Betrieb</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="bemerkungen_zimmer">Bemerkungen zum Zimmer</Label>
            <Textarea
              id="bemerkungen_zimmer"
              value={fields.bemerkungen_zimmer ?? ''}
              onChange={e => setFields(f => ({ ...f, bemerkungen_zimmer: e.target.value }))}
              rows={3}
            />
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
