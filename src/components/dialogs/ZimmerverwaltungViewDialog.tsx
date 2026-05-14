import type { Zimmerverwaltung } from '@/types/app';
import {
  Dialog, DialogContent, DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { IconPencil } from '@tabler/icons-react';

interface ZimmerverwaltungViewDialogProps {
  open: boolean;
  onClose: () => void;
  record: Zimmerverwaltung | null;
  onEdit: (record: Zimmerverwaltung) => void;
}

export function ZimmerverwaltungViewDialog({ open, onClose, record, onEdit }: ZimmerverwaltungViewDialogProps) {
  if (!record) return null;

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Zimmerverwaltung anzeigen</DialogTitle>
        </DialogHeader>
        <div className="flex justify-end">
          <Button size="sm" onClick={() => { onClose(); onEdit(record); }}>
            <IconPencil className="h-3.5 w-3.5 mr-1.5" />
            Bearbeiten
          </Button>
        </div>

        <div className="space-y-4">
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Zimmernummer</Label>
            <p className="text-sm">{record.fields.zimmernummer ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Zimmertyp</Label>
            <Badge variant="secondary">{record.fields.zimmertyp?.label ?? '—'}</Badge>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Preis pro Nacht (€)</Label>
            <p className="text-sm">{record.fields.preis_pro_nacht ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Maximale Personenanzahl</Label>
            <p className="text-sm">{record.fields.kapazitaet ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Ausstattungsmerkmale</Label>
            <p className="text-sm">{Array.isArray(record.fields.ausstattung) ? record.fields.ausstattung.map((v: any) => v?.label ?? v).join(', ') : '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Etage</Label>
            <p className="text-sm">{record.fields.etage ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Verfügbarkeitsstatus</Label>
            <Badge variant="secondary">{record.fields.verfuegbarkeit?.label ?? '—'}</Badge>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Bemerkungen zum Zimmer</Label>
            <p className="text-sm whitespace-pre-wrap">{record.fields.bemerkungen_zimmer ?? '—'}</p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}