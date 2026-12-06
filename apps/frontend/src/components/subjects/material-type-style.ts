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
const typeStyle: Record<MaterialResourceType, { icon: LucideIcon; tone: string }> = {
  PARCIAL: { icon: FileText, tone: 'bg-pastel-pink' },
  FINAL: { icon: GraduationCap, tone: 'bg-pastel-blue' },
  APUNTE: { icon: BookOpen, tone: 'bg-pastel-orange' },
  RESUMEN: { icon: ScrollText, tone: 'bg-pastel-lime' },
  TRABAJO_PRACTICO: { icon: ClipboardCheck, tone: 'bg-[#E5E8EF]' },
  GUIA_EJERCICIOS: { icon: PencilLine, tone: 'bg-pastel-mint' },
  OTRO: { icon: NotebookPen, tone: 'bg-muted' },
};

export const materialTypeStyle = (type: string) =>
  typeStyle[type as MaterialResourceType] ?? { icon: FileText, tone: 'bg-muted' };
