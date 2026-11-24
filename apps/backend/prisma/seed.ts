import { PrismaClient, Role } from '../src/generated/prisma';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import * as bcrypt from 'bcrypt';
import { normalizeSearchKey } from '../src/common/search/search-key';
import { seedModeration } from './seed-moderation';
import { seedSanctions } from './seed-sanctions';
import { rebuildPoints } from '../src/modules/ranking/rebuild-points';
import { databaseSession } from '../src/prisma/database-session';
import {
  FI_UNJU_FACULTY_ID,
  UNJU_UNIVERSITY_ID,
} from '../src/modules/institutions/institutions.constants';

const connectionString =
  process.env.DATABASE_URL ||
  'postgresql://postgres:1234@localhost:5433/devs_project?schema=public';
const pool = new Pool(databaseSession(connectionString));
const adapter = new PrismaPg(pool);

const prisma = new PrismaClient({ adapter });

const SALT_ROUNDS = 12;

async function hash(password: string) {
  return bcrypt.hash(password, SALT_ROUNDS);
}

async function main() {
  // Limpiar datos existentes (en orden inverso de dependencias)
  // moderation_events is append-only (row triggers block DELETE); TRUNCATE is the
  // development-only way to clear it.
  await prisma.$executeRawUnsafe('TRUNCATE TABLE "moderation_events"');
  await prisma.appeal.deleteMany();
  await prisma.suspensionProposal.deleteMany();
  await prisma.sanction.deleteMany();
  await prisma.report.deleteMany();
  await prisma.moderationCase.deleteMany();
  await prisma.pointTransaction.deleteMany();
  await prisma.materialRating.deleteMany();
  await prisma.material.deleteMany();
  await prisma.guideStep.deleteMany();
  await prisma.guide.deleteMany();
  await prisma.examExperience.deleteMany();
  await prisma.courseReview.deleteMany();
  await prisma.subjectProfessor.deleteMany();
  await prisma.userStudyPlan.deleteMany();
  await prisma.studyPlanSubject.deleteMany();
  await prisma.studyPlan.deleteMany();
  await prisma.subject.deleteMany();
  await prisma.professor.deleteMany();
  await prisma.career.deleteMany();
  // The insignia catalog belongs to the migrations; only holders are reset.
  await prisma.userBadge.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.emailVerification.deleteMany();
  await prisma.passwordResetRequest.deleteMany();
  await prisma.user.deleteMany();

  // Usuarios de desarrollo
  const [adminUser, moderatorUser, normalUser] = await Promise.all([
    prisma.user.create({
      data: {
        username: 'admin',
        email: 'admin@devsproject.local',
        passwordHash: await hash('AdminPass123!'),
        role: Role.ADMIN,
        displayName: 'Administrador',
        emailVerified: true,
        createdAt: new Date(Date.now() - 365 * 24 * 60 * 60 * 1000),
      },
    }),
    prisma.user.create({
      data: {
        username: 'moderator',
        email: 'moderator@devsproject.local',
        passwordHash: await hash('ModPass123!'),
        role: Role.MODERATOR,
        displayName: 'Moderador',
        emailVerified: true,
        createdAt: new Date(Date.now() - 300 * 24 * 60 * 60 * 1000),
      },
    }),
    prisma.user.create({
      data: {
        username: 'user',
        email: 'user@devsproject.local',
        passwordHash: await hash('UserPass123!'),
        role: Role.USER,
        displayName: 'Usuario de Prueba',
        emailVerified: true,
        createdAt: new Date(Date.now() - 200 * 24 * 60 * 60 * 1000),
      },
    }),
  ]);

  console.log(
    `Usuarios creados: ${adminUser.username}, ${moderatorUser.username}, ${normalUser.username}`,
  );

  // Universidad y facultad: la migración `institutions` ya las crea; el upsert
  // las repone si alguien las borró a mano.
  await prisma.university.upsert({
    where: { id: UNJU_UNIVERSITY_ID },
    update: {},
    create: {
      id: UNJU_UNIVERSITY_ID,
      name: 'Universidad Nacional de Jujuy',
      shortName: 'UNJU',
    },
  });
  await prisma.faculty.upsert({
    where: { id: FI_UNJU_FACULTY_ID },
    update: {},
    create: {
      id: FI_UNJU_FACULTY_ID,
      universityId: UNJU_UNIVERSITY_ID,
      name: 'Facultad de Ingeniería',
      shortName: 'FI',
    },
  });

  // Carrera
  const career = await prisma.career.create({
    data: {
      status: 'PUBLISHED',
      facultyId: FI_UNJU_FACULTY_ID,
      name: 'Ingeniería Informática',
      code: 'II',
    },
  });

  // Plan de estudios
  const plan = await prisma.studyPlan.create({
    data: {
      careerId: career.id,
      name: 'Plan 2023',
      code: 'II-2023',
      duration: 5,
    },
  });

  // Materias con año, cuatrimestre y créditos
  const subjectsData: Array<{
    code: string;
    name: string;
    year: number;
    semester: number;
    credits: number;
  }> = [
    // Primer año
    {
      code: '01',
      name: 'Introducción a la Programación',
      year: 1,
      semester: 1,
      credits: 8,
    },
    { code: '02', name: 'Álgebra Lineal', year: 1, semester: 1, credits: 6 },
    {
      code: '03',
      name: 'Organización de computadoras',
      year: 1,
      semester: 1,
      credits: 6,
    },
    {
      code: '04',
      name: 'Análisis Matemático I',
      year: 1,
      semester: 1,
      credits: 8,
    },
    {
      code: '05',
      name: 'Metodología de la Programación',
      year: 1,
      semester: 2,
      credits: 6,
    },
    {
      code: '06',
      name: 'Análisis Matemático II',
      year: 1,
      semester: 2,
      credits: 8,
    },
    { code: '07', name: 'Física Mecánica', year: 1, semester: 2, credits: 6 },
    {
      code: '08',
      name: 'Estructura de Datos',
      year: 1,
      semester: 2,
      credits: 6,
    },

    // Segundo año
    {
      code: '09',
      name: 'Matemática Discreta',
      year: 2,
      semester: 1,
      credits: 6,
    },
    {
      code: '10',
      name: 'Teoría de la Información y la Comunicación',
      year: 2,
      semester: 1,
      credits: 6,
    },
    {
      code: '11',
      name: 'Desarrollo Sistemático de Programas',
      year: 2,
      semester: 1,
      credits: 6,
    },
    {
      code: '12',
      name: 'Probabilidades y Estadística',
      year: 2,
      semester: 1,
      credits: 6,
    },
    {
      code: '13',
      name: 'Electricidad y Magnetismo',
      year: 2,
      semester: 2,
      credits: 6,
    },
    { code: '14', name: 'Bases de Datos', year: 2, semester: 2, credits: 8 },
    {
      code: '15',
      name: 'Programación Concurrente',
      year: 2,
      semester: 2,
      credits: 6,
    },
    { code: '16', name: 'Cálculo Numérico', year: 2, semester: 2, credits: 6 },

    // Tercer año
    {
      code: '17',
      name: 'Lógica Computacional',
      year: 3,
      semester: 1,
      credits: 6,
    },
    {
      code: '18',
      name: 'Sistemas Operativos I',
      year: 3,
      semester: 1,
      credits: 8,
    },
    {
      code: '19',
      name: 'Organización Empresarial y Modelos de Negocios',
      year: 3,
      semester: 1,
      credits: 6,
    },
    {
      code: '20',
      name: 'Modelado Orientado a Objetos',
      year: 3,
      semester: 1,
      credits: 6,
    },
    {
      code: '21',
      name: 'Cursos Optativos (90 horas)',
      year: 3,
      semester: 1,
      credits: 4,
    },
    {
      code: '22',
      name: 'Teoría de Autómatas, Lenguajes y Computación',
      year: 3,
      semester: 2,
      credits: 6,
    },
    {
      code: '23',
      name: 'Sistemas Operativos II',
      year: 3,
      semester: 2,
      credits: 6,
    },
    {
      code: '24',
      name: 'Métodos de Simulación',
      year: 3,
      semester: 2,
      credits: 6,
    },

    // Cuarto año
    {
      code: '25',
      name: 'Formulación, Evaluación de Proyectos Informáticos y Emprendedorismo Digital',
      year: 4,
      semester: 1,
      credits: 6,
    },
    {
      code: '26',
      name: 'Calidad de Software y Testing',
      year: 4,
      semester: 1,
      credits: 6,
    },
    {
      code: '27',
      name: 'Arquitectura de Redes',
      year: 4,
      semester: 1,
      credits: 8,
    },
    {
      code: '28',
      name: 'Ingeniería del Conocimiento',
      year: 4,
      semester: 2,
      credits: 6,
    },
    {
      code: '29',
      name: 'Arquitectura de Computadoras Paralelas',
      year: 4,
      semester: 2,
      credits: 6,
    },
    {
      code: '30',
      name: 'Sistemas de Información',
      year: 4,
      semester: 2,
      credits: 8,
    },
    {
      code: '31',
      name: 'Cursos Optativos (180 horas)',
      year: 4,
      semester: 2,
      credits: 6,
    },
    {
      code: '32',
      name: 'Seguridad y Auditoría Informática',
      year: 4,
      semester: 2,
      credits: 6,
    },

    // Quinto año
    {
      code: '33',
      name: 'Ingeniería de Software I',
      year: 5,
      semester: 1,
      credits: 8,
    },
    {
      code: '34',
      name: 'Sistemas Inteligentes',
      year: 5,
      semester: 1,
      credits: 6,
    },
    {
      code: '35',
      name: 'Legislación, Ética y Ejercicio Profesional',
      year: 5,
      semester: 2,
      credits: 4,
    },
    {
      code: '36',
      name: 'Ingeniería de Software II',
      year: 5,
      semester: 2,
      credits: 8,
    },
    {
      code: 'PPS',
      name: 'Práctica Profesional Supervisada',
      year: 5,
      semester: 2,
      credits: 8,
    },
    { code: 'TF', name: 'Trabajo Final', year: 5, semester: 2, credits: 16 },

    // Cursos optativos
    { code: '37', name: 'Compiladores', year: 6, semester: 0, credits: 6 },
    {
      code: '38',
      name: 'Aplicaciones de Bases de Datos I',
      year: 6,
      semester: 0,
      credits: 6,
    },
    {
      code: '39',
      name: 'Aplicaciones de Bases de Datos II',
      year: 6,
      semester: 0,
      credits: 6,
    },
    {
      code: '40',
      name: 'Introducción al Procesamiento Digital de Imágenes',
      year: 6,
      semester: 0,
      credits: 6,
    },
    {
      code: '41',
      name: 'Inteligencia Artificial',
      year: 6,
      semester: 0,
      credits: 6,
    },
    {
      code: '42',
      name: 'Recuperación Avanzada de la Información',
      year: 6,
      semester: 0,
      credits: 6,
    },
    {
      code: '43',
      name: 'Desarrollo y Arquitecturas Avanzadas de Software',
      year: 6,
      semester: 0,
      credits: 6,
    },
    {
      code: '44',
      name: 'Modelado y Proceso de Negocios',
      year: 6,
      semester: 0,
      credits: 6,
    },
    {
      code: '45',
      name: 'Taller de Formación Profesional',
      year: 6,
      semester: 0,
      credits: 4,
    },
    {
      code: '46',
      name: 'Taller de Metodología de la Investigación Científica',
      year: 6,
      semester: 0,
      credits: 4,
    },
    { code: '47', name: 'Gestión Ambiental', year: 6, semester: 0, credits: 4 },
  ];

  const subjects: Record<string, string> = {};

  for (const s of subjectsData) {
    const subject = await prisma.subject.create({
      data: {
        facultyId: FI_UNJU_FACULTY_ID,
        code: s.code,
        name: s.name,
        searchKey: normalizeSearchKey(s.name, s.code),
      },
    });
    subjects[s.code] = subject.id;

    await prisma.studyPlanSubject.create({
      data: {
        studyPlanId: plan.id,
        subjectId: subject.id,
        year: s.year,
        semester: s.semester,
        credits: s.credits,
      },
    });
  }

  console.log(
    `Creada carrera ${career.name} con ${subjectsData.length} materias`,
  );

  // Profesores de ejemplo
  const professors = [
    'Dr. Juan Pérez',
    'Ing. María González',
    'Lic. Carlos Rodríguez',
    'Prof. Ana Martínez',
    'Dr. Diego López',
  ];

  const createdProfessors = await Promise.all(
    professors.map((name) =>
      prisma.professor.create({
        data: {
          name,
          bio: `Docente de la carrera ${career.name}`,
        },
      }),
    ),
  );

  console.log(`Creados ${createdProfessors.length} profesores`);

  await seedModeration(
    prisma,
    {
      adminId: adminUser.id,
      moderatorId: moderatorUser.id,
      userId: normalUser.id,
    },
    Object.values(subjects).slice(0, 2),
    await hash('DemoPass123!'),
  );
  console.log('Creados datos de demo de moderación');

  await seedSanctions(
    prisma,
    { adminId: adminUser.id, moderatorId: moderatorUser.id },
    Object.values(subjects).slice(0, 2),
    await hash('DemoPass123!'),
  );
  console.log('Creados datos de demo de sanciones y apelaciones');

  // Demo moderators cover FI-UNJU, as the alcance-por-facultad migration did
  // for the moderators that existed then (openspec moderation/scope).
  const moderators = await prisma.user.findMany({
    where: { role: Role.MODERATOR },
    select: { id: true },
  });
  await prisma.moderatorScope.createMany({
    data: moderators.map((moderator) => ({
      userId: moderator.id,
      facultyId: FI_UNJU_FACULTY_ID,
    })),
    skipDuplicates: true,
  });

  // Points come only from the demo content, through the ledger's rules
  // (openspec reputation/points), so every total equals its movimientos.
  await rebuildPoints(prisma, { apply: true });
  console.log('Puntos de las cuentas demo calculados con el libro de puntos');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
