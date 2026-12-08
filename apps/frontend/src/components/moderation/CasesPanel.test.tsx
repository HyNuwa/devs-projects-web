import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { eventImageUrl } from '@/lib/events-client';
import type {
  CaseDetail,
  ContentCaseTarget,
  EventCaseTarget,
  ModerationQueue,
  QueueItem,
} from '@/lib/moderation-client';

const mocks = vi.hoisted(() => ({
  queue: vi.fn(),
  detail: vi.fn(),
  decide: vi.fn(),
  reveal: vi.fn(),
  file: vi.fn(),
  user: { id: 'mod-1', role: 'MODERATOR' } as { id: string; role: string } | null,
  searchParams: new URLSearchParams(),
  replace: vi.fn(),
}));

vi.mock('@/lib/moderation-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/moderation-client')>()),
  getModerationQueue: mocks.queue,
  getModerationCase: mocks.detail,
  decideCase: mocks.decide,
  revealCaseAuthor: mocks.reveal,
  getModerationSummary: () =>
    Promise.resolve({ overdueCases: 0, openCases: 0, pendingAppeals: 0, pendingProposals: null }),
  getCaseFile: mocks.file,
}));
vi.mock('@/stores/authStore', () => ({
  useAuthStore: (selector: (state: unknown) => unknown) =>
    selector({ user: mocks.user, isLoading: false }),
}));
vi.mock('next/navigation', () => ({
  useSearchParams: () => mocks.searchParams,
  useRouter: () => ({ replace: mocks.replace }),
  usePathname: () => '/admin',
}));

import { CasesPanel } from './CasesPanel';

const subject = { id: 'sub-1', code: 'IP-01', name: 'Introducción a la Programación' };
const queueItem = (overrides: Partial<QueueItem>): QueueItem => ({
  caseId: 'case-x',
  kind: 'REPORTS',
  targetType: 'MATERIAL',
  targetId: 'mat-x',
  label: 'Material',
  subject,
  isAnonymous: false,
  targetStatus: 'PUBLISHED',
  reportCount: 1,
  topReason: 'NO_RELACIONADO',
  highPriority: false,
  openedAt: '2026-09-29T07:00:00.000Z',
  overdueHidden: false,
  ...overrides,
});

const queue: ModerationQueue = {
  hidden: [
    queueItem({
      caseId: 'case-hidden',
      label: 'Parcial 1 escaneado',
      targetStatus: 'HIDDEN',
      topReason: 'DATOS_PERSONALES',
    }),
    queueItem({
      caseId: 'case-review',
      targetType: 'COURSE_REVIEW',
      label: 'Reseña de cursada',
      isAnonymous: true,
      targetStatus: 'HIDDEN',
      reportCount: 3,
      topReason: 'INSULTOS_O_ACOSO',
    }),
  ],
  priorReview: [
    queueItem({
      caseId: 'case-prior',
      kind: 'PRIOR_REVIEW',
      label: 'Resumen unidad 1',
      targetStatus: 'PENDING_REVIEW',
      reportCount: 0,
      topReason: null,
    }),
  ],
  reported: [queueItem({ caseId: 'case-reported', label: 'Guía 2 de cinemática', reportCount: 2 })],
};

const detail = (overrides: Partial<CaseDetail> = {}): CaseDetail => ({
  caseId: 'case-hidden',
  kind: 'REPORTS',
  status: 'OPEN',
  highPriority: true,
  openedAt: '2026-09-29T07:00:00.000Z',
  overdueHidden: false,
  target: {
    type: 'MATERIAL',
    id: 'mat-1',
    status: 'HIDDEN',
    label: 'Parcial 1 escaneado',
    subject,
    isAnonymous: false,
    fileType: 'pdf',
  },
  reports: [
    {
      reason: 'DATOS_PERSONALES',
      explanation: 'Se ve el DNI de un compañero.',
      createdAt: '2026-09-29T07:00:00.000Z',
      qualifiedReporter: true,
    },
  ],
  author: {
    hidden: false,
    id: 'author-1',
    username: 'tomi.g',
    displayName: null,
    accountCreatedAt: '2025-09-29T07:00:00.000Z',
    publishedMaterials: 14,
    removalsLast90Days: 0,
  },
  history: [],
  viewer: { canDecide: true, conflict: null },
  ...overrides,
});

afterEach(cleanup);

beforeEach(() => {
  vi.clearAllMocks();
  mocks.user = { id: 'mod-1', role: 'MODERATOR' };
  mocks.searchParams = new URLSearchParams();
  mocks.queue.mockResolvedValue(queue);
  mocks.detail.mockImplementation(async (caseId: string) =>
    caseId === 'case-review'
      ? detail({
          caseId,
          target: {
            type: 'COURSE_REVIEW',
            id: 'rev-1',
            status: 'HIDDEN',
            label: 'Reseña de cursada',
            subject,
            isAnonymous: true,
            comment: 'No la cursen con Gómez',
          },
          author: { hidden: true },
        })
      : detail({ caseId }),
  );
  mocks.decide.mockResolvedValue(undefined);
  mocks.file.mockResolvedValue(new Blob(['%PDF-1.4 test'], { type: 'application/pdf' }));
  URL.createObjectURL = vi.fn(() => 'blob:case-file');
  URL.revokeObjectURL = vi.fn();
});

describe('CasesPanel', () => {
  it('presents only returned review metadata in data tiles and keeps author hidden', async () => {
    mocks.queue.mockResolvedValue({ hidden: [queue.hidden[1]], priorReview: [], reported: [] });
    mocks.detail.mockResolvedValue(
      detail({
        caseId: 'case-review',
        target: {
          type: 'COURSE_REVIEW',
          id: 'rev-1',
          status: 'HIDDEN',
          label: 'Reseña de cursada',
          subject,
          isAnonymous: true,
          comment: 'La cursada fue desordenada.',
          academicYear: 2025,
          recommendation: 2,
        },
        author: { hidden: true },
      }),
    );
    render(<CasesPanel />);
    const tiles = await screen.findByRole('definition', { name: 'Ciclo' });
    expect(tiles).toHaveTextContent('2025');
    expect(screen.getByRole('definition', { name: 'Recomendación' })).toHaveTextContent('2 de 5');
    expect(screen.getByText('Autor oculto')).toBeInTheDocument();
    expect(mocks.reveal).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Retirar' })).toHaveClass('bg-danger');
    expect(screen.getByText('ocultos preventivamente').closest('div')).toHaveClass('border-danger');
  });
  it('turns away accounts that are not moderators', () => {
    mocks.user = { id: 'user-1', role: 'USER' };
    render(<CasesPanel />);

    expect(screen.getByText('Esta sección es solo para moderación.')).toBeInTheDocument();
    expect(mocks.queue).not.toHaveBeenCalled();
  });

  it('groups open casos and opens the most urgent one', async () => {
    render(<CasesPanel />);

    const hidden = await screen.findByRole('region', { name: /Ocultos preventivamente/ });
    expect(
      within(hidden)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual([
      expect.stringContaining('Parcial 1 escaneado'),
      expect.stringContaining('Reseña de cursada'),
    ]);
    expect(screen.getByRole('region', { name: /Revisión previa/ })).toHaveTextContent(
      'Resumen unidad 1',
    );
    expect(screen.getByRole('region', { name: /Reportados/ })).toHaveTextContent(
      'Guía 2 de cinemática',
    );
    expect(
      await screen.findByRole('heading', { level: 2, name: 'Parcial 1 escaneado' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Se ve el DNI de un compañero.', { exact: false })).toBeInTheDocument();
  });

  it('previews the caso file through the moderator session, not by framing the API', async () => {
    render(<CasesPanel />);

    const frame = await screen.findByTitle('Vista previa de Parcial 1 escaneado');
    expect(frame).toHaveAttribute('src', 'blob:case-file');
    expect(mocks.file).toHaveBeenCalledWith('case-hidden');
  });

  it('never embeds a file that is not really a PDF', async () => {
    mocks.file.mockResolvedValue(new Blob(['<html>nope</html>'], { type: 'text/html' }));
    render(<CasesPanel />);

    expect(await screen.findByText('No pudimos mostrar la vista previa.')).toBeInTheDocument();
    expect(screen.queryByTitle('Vista previa de Parcial 1 escaneado')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Abrir archivo' })).toBeInTheDocument();
  });

  it('retires with a required reason the author will see', async () => {
    const user = userEvent.setup();
    render(<CasesPanel />);
    await screen.findByRole('heading', { level: 2, name: 'Parcial 1 escaneado' });

    await user.click(screen.getByRole('button', { name: 'Retirar' }));
    expect(mocks.decide).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('Escribí la razón');

    await user.type(screen.getByLabelText('Razón para el autor'), 'Se ven datos personales.');
    await user.click(screen.getByRole('button', { name: 'Retirar' }));

    await waitFor(() =>
      expect(mocks.decide).toHaveBeenCalledWith(
        'case-hidden',
        'REMOVE',
        'Se ven datos personales.',
        { warn: false },
      ),
    );
    await waitFor(() => expect(mocks.queue).toHaveBeenCalledTimes(2));
  });

  it('keeps content visible without requiring a reason', async () => {
    const user = userEvent.setup();
    render(<CasesPanel />);
    await screen.findByRole('heading', { level: 2, name: 'Parcial 1 escaneado' });

    await user.click(screen.getByRole('button', { name: 'Mantener visible' }));

    await waitFor(() =>
      expect(mocks.decide).toHaveBeenCalledWith('case-hidden', 'KEEP_VISIBLE', undefined),
    );
  });

  it('shows «Autor oculto» for anonymous entries and reveals only with a reason', async () => {
    const user = userEvent.setup();
    mocks.reveal.mockResolvedValue({
      hidden: false,
      id: 'author-2',
      username: 'juan.p',
      displayName: null,
      accountCreatedAt: '2026-01-01T00:00:00.000Z',
      publishedMaterials: 9,
      removalsLast90Days: 1,
    });
    render(<CasesPanel />);

    await user.click(await screen.findByRole('button', { name: /Reseña de cursada/ }));
    expect(await screen.findByText('Autor oculto')).toBeInTheDocument();
    expect(screen.queryByText('juan.p')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Ver autor' }));
    expect(mocks.reveal).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText('Motivo para ver el autor'), 'Evaluar reincidencia');
    await user.click(screen.getByRole('button', { name: 'Ver autor' }));

    expect(await screen.findByText('@juan.p')).toBeInTheDocument();
    expect(mocks.reveal).toHaveBeenCalledWith('case-review', 'Evaluar reincidencia');
  });

  it.each([
    [['Series de Fourier', 'Truco del profe'], 'Temas: Series de Fourier, Truco del profe'],
    [[], null],
  ])('shows the temas %j of a final beside its comment', async (topics, shown) => {
    mocks.detail.mockResolvedValue(
      detail({
        target: {
          type: 'EXAM_EXPERIENCE',
          id: 'exam-1',
          status: 'HIDDEN',
          label: 'Experiencia de final',
          subject,
          isAnonymous: false,
          comment: 'La mesa tomó integrales dobles.',
          topics,
        },
      }),
    );
    render(<CasesPanel />);

    expect(await screen.findByText('La mesa tomó integrales dobles.')).toBeInTheDocument();
    if (shown) expect(screen.getByText(shown)).toBeInTheDocument();
    else expect(screen.queryByText(/^Temas:/)).not.toBeInTheDocument();
  });

  it('approves or rejects a revisión previa', async () => {
    const user = userEvent.setup();
    mocks.detail.mockResolvedValue(
      detail({
        caseId: 'case-prior',
        kind: 'PRIOR_REVIEW',
        reports: [],
        target: {
          type: 'MATERIAL',
          id: 'mat-2',
          status: 'PENDING_REVIEW',
          label: 'Resumen unidad 1',
          subject,
          isAnonymous: false,
          fileType: 'pdf',
        },
      }),
    );
    render(<CasesPanel />);
    await user.click(await screen.findByRole('button', { name: /Resumen unidad 1/ }));
    await screen.findByRole('heading', { level: 2, name: 'Resumen unidad 1' });

    await user.click(screen.getByRole('button', { name: 'Aprobar y publicar' }));

    await waitFor(() =>
      expect(mocks.decide).toHaveBeenCalledWith('case-prior', 'APPROVE', undefined),
    );
  });

  it('puts overdue casos in Vencidos at the top, and J starts there', async () => {
    const user = userEvent.setup();
    mocks.queue.mockResolvedValue({
      ...queue,
      vencidos: [
        queueItem({
          caseId: 'case-late',
          label: 'Guía vencida',
          targetStatus: 'HIDDEN',
          dueAt: '2026-09-27T00:00:00.000Z',
        }),
      ],
    });
    render(<CasesPanel />);

    const late = await screen.findByRole('region', { name: /Vencidos/ });
    expect(late).toHaveTextContent('Guía vencida');
    expect(late).toHaveTextContent('Vencido');
    const regions = screen
      .getAllByRole('region')
      .map((region) => region.getAttribute('aria-labelledby'));
    expect(regions[0]).toBe('queue-vencidos');
    // The most urgent caso opens first, and J moves on to the next group.
    await waitFor(() => expect(mocks.detail).toHaveBeenCalledWith('case-late'));

    await user.keyboard('j');
    await waitFor(() => expect(mocks.detail).toHaveBeenLastCalledWith('case-hidden'));
  });

  it('marks an overdue caso as «Vencido» in its detail too, never «Quedan 0 h»', async () => {
    mocks.queue.mockResolvedValue({
      ...queue,
      vencidos: [
        queueItem({
          caseId: 'case-late',
          label: 'Guía vencida',
          targetStatus: 'HIDDEN',
          openedAt: '2026-09-20T07:00:00.000Z',
          dueAt: '2026-09-22T07:00:00.000Z',
        }),
      ],
    });
    mocks.detail.mockResolvedValue(
      detail({
        caseId: 'case-late',
        openedAt: '2026-09-20T07:00:00.000Z',
        target: { ...(detail().target as ContentCaseTarget), label: 'Guía vencida' },
      }),
    );
    render(<CasesPanel />);

    const heading = await screen.findByRole('heading', { level: 2, name: 'Guía vencida' });
    const article = heading.closest('article') as HTMLElement;
    expect(within(article).getByText('Vencido')).toBeInTheDocument();
    expect(article).not.toHaveTextContent(/Quedan \d+ h/);
    expect(screen.queryByText('Quedan 0 h')).toBeNull();
  });

  it('offers «Advertir también» when retiring, checked when it is the suggested step', async () => {
    const user = userEvent.setup();
    mocks.detail.mockResolvedValue(detail({ caseId: 'case-hidden', warnSuggested: true }));
    render(<CasesPanel />);
    await screen.findByRole('heading', { level: 2, name: 'Parcial 1 escaneado' });

    const warn = screen.getByRole('checkbox', { name: /Advertir también/ });
    expect(warn).toBeChecked();
    expect(screen.getByText(/primer retiro en 90 días/)).toBeInTheDocument();

    await user.type(screen.getByLabelText('Razón para el autor'), 'Datos personales.');
    await user.click(screen.getByRole('button', { name: 'Retirar' }));
    await waitFor(() =>
      expect(mocks.decide).toHaveBeenCalledWith('case-hidden', 'REMOVE', 'Datos personales.', {
        warn: true,
      }),
    );
  });

  it('lets the moderator leave the advertencia out', async () => {
    const user = userEvent.setup();
    mocks.detail.mockResolvedValue(detail({ caseId: 'case-hidden', warnSuggested: true }));
    render(<CasesPanel />);
    await screen.findByRole('heading', { level: 2, name: 'Parcial 1 escaneado' });

    await user.click(screen.getByRole('checkbox', { name: /Advertir también/ }));
    await user.type(screen.getByLabelText('Razón para el autor'), 'Datos personales.');
    await user.click(screen.getByRole('button', { name: 'Retirar' }));

    await waitFor(() =>
      expect(mocks.decide).toHaveBeenCalledWith('case-hidden', 'REMOVE', 'Datos personales.', {
        warn: false,
      }),
    );
  });

  it('disables decisions on a conflict of interest', async () => {
    mocks.detail.mockResolvedValue(
      detail({ viewer: { canDecide: false, conflict: 'OWN_CONTENT' } }),
    );
    render(<CasesPanel />);

    expect(
      await screen.findByText(/No podés decidir sobre tu propio contenido/),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retirar' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Mantener visible' })).toBeDisabled();
  });

  it('moves between casos with J and K and never decides from the keyboard', async () => {
    const user = userEvent.setup();
    render(<CasesPanel />);
    await screen.findByRole('heading', { level: 2, name: 'Parcial 1 escaneado' });

    await user.keyboard('j');
    await waitFor(() => expect(mocks.detail).toHaveBeenLastCalledWith('case-review'));
    await user.keyboard('k');
    await waitFor(() => expect(mocks.detail).toHaveBeenLastCalledWith('case-hidden'));
    await screen.findByRole('heading', { level: 2, name: 'Parcial 1 escaneado' });

    await user.keyboard('r');
    expect(screen.getByLabelText('Razón para el autor')).toHaveFocus();
    await user.keyboard('k');
    expect(screen.getByLabelText('Razón para el autor')).toHaveValue('k');
    expect(mocks.decide).not.toHaveBeenCalled();
  });

  it.each<
    [ContentCaseTarget['type'], Partial<Pick<ContentCaseTarget, 'comment' | 'fileType' | 'topics'>>]
  >([
    ['MATERIAL', { fileType: 'pdf' }],
    ['COURSE_REVIEW', { comment: 'Muy buena cursada.' }],
    ['EXAM_EXPERIENCE', { comment: 'Tomaron integrales.', topics: [] }],
  ])('keeps «no relacionado con la materia» in the reportes of a %s', async (type, content) => {
    mocks.detail.mockResolvedValue(
      detail({
        target: {
          type,
          id: 'target-1',
          status: 'PUBLISHED',
          label: 'Contenido reportado',
          subject,
          isAnonymous: false,
          ...content,
        },
        reports: [
          {
            reason: 'NO_RELACIONADO',
            explanation: null,
            createdAt: '2026-09-29T07:00:00.000Z',
            qualifiedReporter: true,
          },
        ],
      }),
    );
    render(<CasesPanel />);

    const reports = await screen.findByRole('region', { name: /^Reportes/ });
    expect(reports).toHaveTextContent('No está relacionado con la materia');
    expect(reports).not.toHaveTextContent('vida universitaria');
  });
});

describe('CasesPanel · evento casos', () => {
  const faculty = { id: 'fac-fi', name: 'Facultad de Ingeniería', shortName: 'FI' };
  const onlineUrl = 'https://meet.example.com/taller-git';
  const registrationUrl = 'https://forms.example.com/inscripcion';
  const eventTarget: EventCaseTarget = {
    type: 'EVENT',
    id: 'event-1',
    status: 'PUBLISHED',
    label: 'Evento',
    subject: null,
    isAnonymous: false,
    cover: '/uploads/events/event-1/0.webp',
    title: 'Taller de Git',
    description: 'Aprendé a versionar tus trabajos prácticos con Git desde cero.',
    category: 'WORKSHOP',
    modality: 'HYBRID',
    place: 'Aula 15',
    onlineUrl,
    registrationUrl,
    faculty,
    dates: [
      { startsAt: '2025-03-14T22:00:00.000Z', endsAt: null },
      { startsAt: '2026-12-05T20:30:00.000Z', endsAt: '2026-12-05T23:00:00.000Z' },
    ],
    images: [{ path: '/uploads/events/event-1/0.webp', position: 0 }],
    isFree: true,
    priceNote: null,
    capacity: null,
    audience: 'UNIVERSITY',
  };
  const eventItem = queueItem({
    caseId: 'case-event',
    targetType: 'EVENT',
    targetId: 'event-1',
    label: 'Evento',
    subject: null,
    reportCount: 2,
    topReason: 'NO_RELACIONADO',
  });
  const eventDetail = (overrides: Partial<CaseDetail> = {}) =>
    detail({
      caseId: 'case-event',
      highPriority: false,
      target: eventTarget,
      reports: [
        {
          reason: 'NO_RELACIONADO',
          explanation: 'Es publicidad de un negocio.',
          createdAt: '2026-11-28T12:00:00.000Z',
          qualifiedReporter: true,
        },
      ],
      author: {
        hidden: false,
        id: 'author-max',
        username: 'max',
        displayName: 'Max Quispe',
        accountCreatedAt: '2025-03-01T12:00:00.000Z',
        publishedMaterials: 3,
        removalsLast90Days: 0,
      },
      ...overrides,
    });

  beforeEach(() => {
    mocks.queue.mockResolvedValue({ ...queue, reported: [...queue.reported, eventItem] });
    mocks.detail.mockImplementation(async (caseId: string) =>
      caseId === 'case-event' ? eventDetail() : detail({ caseId }),
    );
  });

  it('lists an evento without a materia, with its reason in university-life wording', async () => {
    render(<CasesPanel />);

    const row = await screen.findByRole('button', { name: /^Evento/ });
    expect(row).toHaveTextContent('2 reportes');
    expect(row).toHaveTextContent('No está relacionado con la vida universitaria');
    expect(row).not.toHaveTextContent(subject.name);
    expect(screen.getByRole('button', { name: /Guía 2 de cinemática/ })).toHaveTextContent(
      'No está relacionado con la materia',
    );
  });

  it('opens an evento caso with its cover, fechas, place, links as text and author', async () => {
    const user = userEvent.setup();
    const { container } = render(<CasesPanel />);

    await user.click(await screen.findByRole('button', { name: /^Evento/ }));

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Taller de Git' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Evento · FI · caso abierto/)).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Flyer de Taller de Git' })).toHaveAttribute(
      'src',
      eventImageUrl('/uploads/events/event-1/0.webp'),
    );
    expect(screen.getByText('Taller')).toBeInTheDocument();
    expect(screen.getByText('Facultad de Ingeniería')).toBeInTheDocument();
    expect(
      within(screen.getByRole('list', { name: 'Fechas' }))
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['VIE 14 MAR · 19:00', 'SÁB 5 DIC · 17:30 – 20:00']);
    expect(screen.getByText('Aula 15')).toBeInTheDocument();
    for (const url of [onlineUrl, registrationUrl]) {
      expect(screen.getByText(url).closest('a, button')).toBeNull();
      expect(container.querySelector(`a[href="${url}"]`)).toBeNull();
    }
    expect(container.querySelector('iframe')).toBeNull();
    expect(screen.getByText(eventTarget.description)).toBeInTheDocument();
    expect(screen.getByText('@max')).toBeInTheDocument();
    expect(screen.queryByText('Autor oculto')).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: /^Reportes/ })).toHaveTextContent(
      'No está relacionado con la vida universitaria',
    );
    expect(mocks.file).not.toHaveBeenCalledWith('case-event');
  });

  it('decides on an evento caso with the usual controls', async () => {
    const user = userEvent.setup();
    render(<CasesPanel />);
    await user.click(await screen.findByRole('button', { name: /^Evento/ }));
    await screen.findByRole('heading', { level: 2, name: 'Taller de Git' });

    expect(screen.getByRole('button', { name: 'Mantener visible' })).toBeEnabled();
    await user.type(screen.getByLabelText('Razón para el autor'), 'Es publicidad.');
    await user.click(screen.getByRole('button', { name: 'Retirar' }));

    await waitFor(() =>
      expect(mocks.decide).toHaveBeenCalledWith('case-event', 'REMOVE', 'Es publicidad.', {
        warn: false,
      }),
    );
  });

  it('disables decisions on an evento the moderator published', async () => {
    const user = userEvent.setup();
    mocks.detail.mockImplementation(async (caseId: string) =>
      caseId === 'case-event'
        ? eventDetail({ viewer: { canDecide: false, conflict: 'OWN_CONTENT' } })
        : detail({ caseId }),
    );
    render(<CasesPanel />);
    await user.click(await screen.findByRole('button', { name: /^Evento/ }));

    expect(
      await screen.findByText(/No podés decidir sobre tu propio contenido/),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retirar' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Mantener visible' })).toBeDisabled();
  });
});
