import {
  BookOpen,
  ClipboardCheck,
  FileText,
  GraduationCap,
  NotebookPen,
  PencilLine,
  ScrollText,
  type LucideIcon,
} from 'lucide-react';
import type { MaterialResourceType } from '@/types/material';

/** Pastel and icon per type; navy text on every pastel reaches AA. */
const typeStyle: Record<
  MaterialResourceType,
  { icon: LucideIcon; tone: string; iconTone: string }
> = {
  PARCIAL: { icon: FileText, tone: 'bg-pastel-pink', iconTone: 'text-destructive-ink' },
  FINAL: { icon: GraduationCap, tone: 'bg-pastel-blue', iconTone: 'text-link' },
  APUNTE: { icon: BookOpen, tone: 'bg-pastel-orange', iconTone: 'text-orange-ink' },
  RESUMEN: { icon: ScrollText, tone: 'bg-pastel-lime', iconTone: 'text-success-ink' },
  TRABAJO_PRACTICO: {
    icon: ClipboardCheck,
    tone: 'bg-[#E5E8EF]',
    iconTone: 'text-muted-foreground',
  },
  GUIA_EJERCICIOS: { icon: PencilLine, tone: 'bg-pastel-mint', iconTone: 'text-success-ink' },
  OTRO: { icon: NotebookPen, tone: 'bg-muted', iconTone: 'text-muted-foreground' },
};

export const materialTypeStyle = (type: string) =>
  typeStyle[type as MaterialResourceType] ?? {
    icon: FileText,
    tone: 'bg-muted',
    iconTone: 'text-muted-foreground',
  };
