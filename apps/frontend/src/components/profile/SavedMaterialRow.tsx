import Link from 'next/link';
import { Bookmark, Heart } from 'lucide-react';
import { materialTypeStyle } from '@/components/subjects/material-type-style';
import { resourceTypeLabel } from '@/lib/presentation-labels';
import type { SavedMaterial } from '@/lib/mochila-client';
import styles from './MochilaPage.module.css';

/** Shares MaterialCard's type/icon tokens without imposing its discovery-card geometry. */
export function SavedMaterialRow({
  material,
  busy,
  onRemove,
  viewedAt,
}: {
  material: SavedMaterial;
  busy: boolean;
  onRemove: () => void;
  viewedAt: number;
}) {
  const { icon: Icon, tone } = materialTypeStyle(material.resourceType);
  const days = Math.max(
    0,
    Math.floor((viewedAt - new Date(material.savedAt).getTime()) / 86_400_000),
  );
  const savedTime = days === 0 ? 'Guardado hoy' : days === 1 ? 'Ayer' : `Hace ${days} días`;
  return (
    <li className={styles.savedRow}>
      <span className={`${styles.typeChip} ${tone}`}>
        <Icon aria-hidden="true" className="size-4" />
        {resourceTypeLabel(material.resourceType)}
      </span>
      <div className={styles.savedIdentity}>
        <Link
          className={styles.materialLink}
          href={`/materiales/${encodeURIComponent(material.id)}`}
        >
          {material.title}
        </Link>
        <p className={styles.savedContext}>
          {material.subject.code ? (
            <Link href={`/materias/${encodeURIComponent(material.subject.code)}`}>
              {material.subject.name}
            </Link>
          ) : (
            <span>{material.subject.name}</span>
          )}
          {material.academicYear !== null ? (
            <>
              <span aria-hidden="true"> · </span>
              <span>Ciclo {material.academicYear}</span>
            </>
          ) : null}
        </p>
      </div>
      <span className={styles.savedHelpful}>
        <Heart aria-hidden="true" className="size-4 text-destructive-ink" />
        <span>{material.helpfulCount}</span>
        <span className="sr-only">personas indicaron que les sirvió</span>
      </span>
      <time className={styles.savedTime} dateTime={material.savedAt}>
        {savedTime}
      </time>
      <button
        id={`saved-bookmark-${material.id}`}
        aria-label={`Quitar de Guardados: ${material.title}`}
        aria-pressed="true"
        className={styles.bookmark}
        disabled={busy}
        onClick={onRemove}
        type="button"
      >
        <Bookmark aria-hidden="true" className="size-4 fill-current" />
      </button>
    </li>
  );
}
