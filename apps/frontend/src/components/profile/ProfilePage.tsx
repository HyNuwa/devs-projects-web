'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  AtSign,
  Calendar,
  Camera,
  Mail,
  Pencil,
  Save,
  Shield,
  Upload,
  X,
} from 'lucide-react';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { avatarSrc } from '@/components/layout/account';
import { useAuthStore } from '@/stores/authStore';
import { api } from '@/lib/api';
import { Button, Input, useToast } from '@/components/ui';
import { MyCareerRequests } from './MyCareerRequests';
import { MyCareers } from './MyCareers';
import { PublicProfileEditor } from './PublicProfileEditor';
import Link from 'next/link';
import { PageTitle } from '@/components/ui/shadcn';
import { SpaceTabs, spaceControl } from './SpaceTabs';
import styles from './ProfilePage.module.css';

const ROLE_LABELS: Record<string, string> = {
  VISITOR: 'Visitante',
  USER: 'Estudiante',
  MODERATOR: 'Moderador',
  ADMIN: 'Administrador',
  SUPERADMIN: 'Super Admin',
};

const BIO_MAX_LENGTH = 500;

export function ProfilePage() {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const checkAuth = useAuthStore((state) => state.checkAuth);
  const { addToast } = useToast();

  const [section, setSection] = useState('account');
  const [isEditing, setIsEditing] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [isSavingAvatar, setIsSavingAvatar] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const startEditing = () => {
    if (!user) return;
    setDisplayName(user.displayName ?? '');
    setBio(user.bio ?? '');
    setIsEditing(true);
  };

  useEffect(() => {
    const syncHash = () => {
      if (window.location.hash === '#mis-envios') {
        router.replace('/mi-espacio/aportes');
        return;
      }
      if (window.location.hash === '#perfil-publico') queueMicrotask(() => setSection('public'));
      if (window.location.hash === '#mi-carrera') queueMicrotask(() => setSection('studies'));
    };
    syncHash();
    window.addEventListener('hashchange', syncHash);
    return () => window.removeEventListener('hashchange', syncHash);
  }, [router]);

  // Revoke object URLs to avoid memory leaks
  useEffect(() => {
    return () => {
      if (avatarPreview) {
        URL.revokeObjectURL(avatarPreview);
      }
    };
  }, [avatarPreview]);

  const handleSaveProfile = async () => {
    setIsSavingProfile(true);
    try {
      await api.patch('/users/me', {
        displayName: displayName.trim() || null,
        bio: bio.trim() || null,
      });
      addToast('Perfil actualizado', 'success');
      await checkAuth();
      setIsEditing(false);
    } catch {
      addToast('Error al actualizar el perfil', 'error');
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleAvatarChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      addToast('Selecciona un archivo de imagen válido', 'error');
      return;
    }

    setAvatarFile(file);
    if (avatarPreview) {
      URL.revokeObjectURL(avatarPreview);
    }
    setAvatarPreview(URL.createObjectURL(file));
  };

  const handleSaveAvatar = async () => {
    if (!avatarFile) return;

    setIsSavingAvatar(true);
    try {
      const formData = new FormData();
      formData.append('file', avatarFile);
      await api.post('/users/me/avatar', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      addToast('Avatar actualizado', 'success');
      await checkAuth();
      resetAvatar();
    } catch {
      addToast('Error al actualizar el avatar', 'error');
    } finally {
      setIsSavingAvatar(false);
    }
  };

  const resetAvatar = () => {
    setAvatarFile(null);
    setAvatarPreview(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const memberSince = user
    ? new Date(user.createdAt).toLocaleDateString('es-ES', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : '';

  return (
    <AuthGuard>
      <div className={styles.page}>
        <div className={styles.container}>
          <SpaceTabs active="settings" />
          <header className={styles.header}>
            <div>
              <PageTitle lead="Configuración" />
              <p className={styles.subtitle}>
                Tu perfil y lo que estudiás. Solo vos ves esta página.
              </p>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element -- owner-authorized local illustration */}
            <img
              alt=""
              src="/assets/ilustraciones/gato-engranaje.webp"
              width={460}
              height={437}
              className={styles.heroArt}
            />
          </header>
          <div className={styles.settingsLayout}>
            <nav aria-label="Secciones de configuración" className={styles.sideNav}>
              {(
                [
                  ['account', 'Mi cuenta'],
                  ['public', 'Perfil público'],
                  ['studies', 'Lo que estudio'],
                  ['requests', 'Mis solicitudes'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={section === id}
                  className={spaceControl}
                  onClick={() => {
                    if (isEditing || avatarPreview) {
                      if (!window.confirm('Tenés cambios sin guardar. ¿Querés descartarlos?'))
                        return;
                      setIsEditing(false);
                      resetAvatar();
                    }
                    setSection(id);
                  }}
                >
                  {label}
                </button>
              ))}
              {user ? (
                <Link
                  className={spaceControl}
                  href={`/usuarios/${encodeURIComponent(user.username)}`}
                >
                  Ver mi perfil público →
                </Link>
              ) : null}
            </nav>
            <div className={styles.settingsContent}>
              {user && section === 'account' && user.emailVerified === false && (
                <div className={styles.verifyBanner} role="status">
                  <AlertTriangle size={20} className={styles.verifyIcon} aria-hidden="true" />
                  <div className={styles.verifyContent}>
                    <span className={`${styles.verifyTitle} font-sans`}>EMAIL SIN VERIFICAR</span>
                    <p className={styles.verifyText}>
                      Verificá tu email para desbloquear todas las funciones. Revisá tu bandeja de
                      entrada.
                    </p>
                  </div>
                  {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- Preserve the existing document navigation; the upload slot catch-all matches this URL too. */}
                  <a href="/auth/login" className={styles.verifyLink}>
                    Verificar mi email
                  </a>
                </div>
              )}

              {user && section === 'account' && (
                <div className={styles.grid}>
                  {/* Avatar card */}
                  <section className={`${styles.card} ${styles.avatarCard}`}>
                    <div className={styles.avatarFrame}>
                      {/* eslint-disable-next-line @next/next/no-img-element -- avatar from an arbitrary host or /avatars */}
                      <img
                        src={avatarSrc(user)}
                        alt={`Avatar de ${user.username}`}
                        className={styles.avatarImage}
                      />
                      <button
                        type="button"
                        className={styles.avatarEditBtn}
                        onClick={() => fileInputRef.current?.click()}
                        aria-label="Cambiar avatar"
                      >
                        <Camera size={16} />
                        Cambiar avatar
                      </button>
                    </div>

                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      className={styles.fileInput}
                      onChange={handleAvatarChange}
                    />

                    {avatarPreview && (
                      <div className={styles.avatarActions}>
                        <Button
                          variant="primary"
                          size="sm"
                          isLoading={isSavingAvatar}
                          leftIcon={<Upload size={16} />}
                          onClick={handleSaveAvatar}
                        >
                          Guardar avatar
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          leftIcon={<X size={16} />}
                          onClick={resetAvatar}
                          disabled={isSavingAvatar}
                        >
                          Cancelar
                        </Button>
                      </div>
                    )}

                    <div className={styles.identity}>
                      <h2 className={styles.username}>{user.displayName || user.username}</h2>
                      <span className={styles.roleBadge}>
                        <Shield size={14} />
                        {ROLE_LABELS[user.role] ?? user.role}
                      </span>
                    </div>

                    <div className={styles.memberSince}>
                      <Calendar size={14} />
                      <span>Miembro desde {memberSince}</span>
                    </div>
                  </section>

                  {/* Details card */}
                  <section className={`${styles.card} ${styles.detailsCard}`}>
                    <div className={styles.cardHeader}>
                      <h2 className={styles.cardTitle}>Datos de tu cuenta</h2>
                      {!isEditing && (
                        <Button
                          variant="outline"
                          size="sm"
                          leftIcon={<Pencil size={16} />}
                          onClick={startEditing}
                        >
                          Editar perfil
                        </Button>
                      )}
                    </div>

                    {isEditing ? (
                      <div className={styles.form}>
                        <Input
                          label="Nombre visible"
                          placeholder="Cómo te llaman en la comunidad"
                          value={displayName}
                          maxLength={50}
                          onChange={(event) => setDisplayName(event.target.value)}
                        />

                        <div className={styles.field}>
                          <label htmlFor="profile-bio" className={styles.fieldLabel}>
                            Biografía
                          </label>
                          <textarea
                            id="profile-bio"
                            className={styles.textarea}
                            placeholder="Cuéntanos quién eres, qué estudias, tus intereses..."
                            value={bio}
                            maxLength={BIO_MAX_LENGTH}
                            onChange={(event) => setBio(event.target.value)}
                          />
                          <span className={styles.charCount}>
                            {bio.length}/{BIO_MAX_LENGTH}
                          </span>
                        </div>

                        <div className={styles.formActions}>
                          <Button
                            variant="primary"
                            isLoading={isSavingProfile}
                            leftIcon={<Save size={16} />}
                            onClick={handleSaveProfile}
                          >
                            Guardar cambios
                          </Button>
                          <Button
                            variant="ghost"
                            leftIcon={<X size={16} />}
                            onClick={() => setIsEditing(false)}
                            disabled={isSavingProfile}
                          >
                            Cancelar
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className={styles.infoList}>
                        <div className={styles.infoRow}>
                          <div className={styles.infoIcon}>
                            <AtSign size={18} />
                          </div>
                          <div>
                            <div className={styles.infoLabel}>Usuario</div>
                            <div className={styles.infoValue}>@{user.username}</div>
                          </div>
                        </div>

                        <div className={styles.infoRow}>
                          <div className={styles.infoIcon}>
                            <Mail size={18} />
                          </div>
                          <div>
                            <div className={styles.infoLabel}>Email</div>
                            <div className={styles.infoValue}>{user.email}</div>
                          </div>
                        </div>

                        <div className={styles.infoRow}>
                          <div className={styles.infoIcon}>
                            <Pencil size={18} />
                          </div>
                          <div>
                            <div className={styles.infoLabel}>Biografía</div>
                            {user.bio ? (
                              <div className={styles.infoValue}>{user.bio}</div>
                            ) : (
                              <div className={`${styles.infoValue} ${styles.bioEmpty}`}>
                                Aún no has escrito una biografía. ¡Preséntate a la comunidad!
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </section>
                </div>
              )}

              {user && (
                <div hidden={section !== 'public'}>
                  <PublicProfileEditor onSaved={() => void checkAuth()} user={user} />
                </div>
              )}

              {user && section === 'studies' && <MyCareers />}
              {user && section === 'requests' && <MyCareerRequests />}

              <section id="mis-envios" className="pt-6">
                <Link className={spaceControl} href="/mi-espacio/aportes">
                  Ver Mis aportes →
                </Link>
              </section>
            </div>
          </div>
        </div>
      </div>
    </AuthGuard>
  );
}
