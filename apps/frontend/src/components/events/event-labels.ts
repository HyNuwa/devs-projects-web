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
  COMPETITION: { label: 'Competencia', tint: '#FED3DF', ink: '#E01F63', Icon: Code },
  WORKSHOP: { label: 'Taller', tint: '#D6E5FB', ink: '#0261FE', Icon: Terminal },
  TALK: { label: 'Charla', tint: '#EDE6FB', ink: '#5B4B8A', Icon: Users },
  INSTITUTIONAL: { label: 'Institucional', tint: '#E5E8EF', ink: '#4C5B8A', Icon: Calendar },
  STUDENT_CENTER: {
    label: 'Centro de estudiantes',
    tint: '#FDE7D0',
    ink: '#B14C06',
    Icon: GraduationCap,
  },
  SPORTS_CULTURE: { label: 'Deportes y cultura', tint: '#D8F1E8', ink: '#1F8F6B', Icon: Activity },
  GROUP_TUTORING: { label: 'Tutoría grupal', tint: '#F0F7C9', ink: '#6E9400', Icon: BookOpen },
};

export const eventAudienceLabels: Record<EventAudience, string> = {
  FACULTY: 'Mi facultad',
  UNIVERSITY: 'Toda la UNJu',
  OPEN: 'Abierto a todos',
};

export const eventModalityLabels: Record<EventModality, string> = {
  IN_PERSON: 'Presencial',
  VIRTUAL: 'Virtual',
  HYBRID: 'Presencial y virtual',
};
