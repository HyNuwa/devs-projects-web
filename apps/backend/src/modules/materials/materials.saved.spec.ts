import { MaterialsService } from './materials.service';
import { publicVisibility } from '../moderation/visibility';

describe('private saved-material read', () => {
  const savedMaterial = { findMany: jest.fn(), count: jest.fn() };
  const prisma = {
    savedMaterial,
    $transaction: jest.fn(
      (
        action: (tx: {
          savedMaterial: typeof savedMaterial;
        }) => Promise<unknown>,
      ) => action({ savedMaterial }),
    ),
  };
  const service = new MaterialsService(
    prisma as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    savedMaterial.findMany.mockResolvedValue([]);
    savedMaterial.count.mockResolvedValue(8);
  });

  it('scopes both rows and totals to the session owner and existing visibility, with bounded stable paging', async () => {
    const now = new Date('2026-12-08T12:00:00Z');
    const result = await service.findSaved('owner', { page: 2, limit: 6 }, now);
    const where = {
      userId: 'owner',
      material: { isDeleted: false, ...publicVisibility(now) },
    };
    expect(savedMaterial.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where,
        skip: 6,
        take: 6,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      }),
    );
    expect(savedMaterial.count).toHaveBeenCalledWith({ where });
    expect(result).toEqual({
      data: [],
      meta: { page: 2, limit: 6, total: 8, totalPages: 2 },
    });
  });
});
