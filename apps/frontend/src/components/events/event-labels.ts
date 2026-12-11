import {
  Activity,
  BookOpen,
  Calendar,
  Code,
  GraduationCap,
  type LucideIcon,
  Terminal,
  Users,
} from 'lucide-react';

import type { EventAudience, EventCategory, EventModality } from '@/types/events';

/** Each tipo's name, tint, ink and icon, from the canvas `TIPOS_EV`. */
export const eventCategoryStyles: Record<
  EventCategory,
  { label: string; tint: string; ink: string; Icon: LucideIcon }
> = {
  COMPETITION: { label: 'Competencia', tint: '#FED3DF', ink: '#B8124D', Icon: Code },
  WORKSHOP: { label: 'Taller', tint: '#D6E5FB', ink: '#0050D0', Icon: Terminal },
  TALK: { label: 'Charla', tint: '#EDE6FB', ink: '#5B4B8A', Icon: Users },
  INSTITUTIONAL: { label: 'Institucional', tint: '#E5E8EF', ink: '#4C5B8A', Icon: Calendar },
  STUDENT_CENTER: {
    label: 'Centro de estudiantes',
    tint: '#FDE7D0',
    ink: '#9A4205',
    Icon: GraduationCap,
  },
  SPORTS_CULTURE: { label: 'Deportes y cultura', tint: '#D8F1E8', ink: '#16704F', Icon: Activity },
  GROUP_TUTORING: { label: 'Tutoría grupal', tint: '#F0F7C9', ink: '#4E6A00', Icon: BookOpen },
};

export const eventAudienceLabels: Record<EventAudience, string> = {
  FACULTY: 'Mi facultad',
  UNIVERSITY: 'Toda la universidad',
  OPEN: 'Abierto a todos',
};

export const eventModalityLabels: Record<EventModality, string> = {
  IN_PERSON: 'Presencial',
  VIRTUAL: 'Virtual',
  HYBRID: 'Presencial y virtual',
};
