import 'dotenv/config';
import { randomBytes, scryptSync } from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import {
  AbnormalFlag,
  AppointmentStatus,
  AppointmentType,
  AuditAction,
  BloodGroup,
  DiagnosticReportStatus,
  Gender,
  InvoiceItemType,
  InvoiceStatus,
  NotificationChannel,
  NotificationType,
  OrderPriority,
  PaymentMethod,
  PaymentStatus,
  Prisma,
  PrismaClient,
  QueuePriority,
  QueueStatus,
  QueueType,
  RefundStatus,
  ReportReviewAction,
  RoleName,
  SampleStatus,
  SampleType,
  TestCategory,
  TestOrderItemStatus,
  TestOrderStatus,
} from '@prisma/client';

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error('DATABASE_URL environment variable is required to run seed script.');
}

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

function hashPassword(plainPassword: string): string {
  const salt = randomBytes(16).toString('hex');
  const derivedKey = scryptSync(plainPassword, salt, 64).toString('hex');
  return `scrypt:${salt}:${derivedKey}`;
}

function utcDate(isoDate: string): Date {
  return new Date(`${isoDate}T00:00:00.000Z`);
}

function utcDateTime(isoDateTime: string): Date {
  return new Date(isoDateTime);
}

async function main(): Promise<void> {
  console.info('Seeding MediCore database...');

  const demoPasswordHash = hashPassword('Password123!');

  // --------------------------------------------------------------------------
  // 1. Roles
  // --------------------------------------------------------------------------
  const roleDefinitions: Array<{ name: RoleName; description: string }> = [
    { name: RoleName.PATIENT, description: 'Patient portal access for appointments, reports, and billing.' },
    { name: RoleName.RECEPTIONIST, description: 'Front-desk scheduling, check-in, queues, and billing.' },
    { name: RoleName.DOCTOR, description: 'Clinical consultations, prescriptions, and diagnostic orders.' },
    { name: RoleName.LAB_TECHNICIAN, description: 'Sample collection, test processing, and draft reports.' },
    { name: RoleName.LAB_REVIEWER, description: 'Pathology/diagnostic report review, approval, and amendments.' },
    { name: RoleName.ADMIN, description: 'Full system administration and multi-branch oversight.' },
  ];

  const roles = new Map<RoleName, string>();
  for (const def of roleDefinitions) {
    const role = await prisma.role.upsert({
      where: { name: def.name },
      update: { description: def.description },
      create: def,
    });
    roles.set(role.name, role.id);
  }

  const getRoleId = (name: RoleName): string => {
    const id = roles.get(name);
    if (!id) throw new Error(`Missing role: ${name}`);
    return id;
  };

  // --------------------------------------------------------------------------
  // 2. Branches
  // --------------------------------------------------------------------------
  const branchHQ = await prisma.branch.upsert({
    where: { code: 'MC-HQ' },
    update: {},
    create: {
      code: 'MC-HQ',
      name: 'MediCore Downtown Medical Center',
      addressLine1: '120 Boylston Street',
      addressLine2: 'Suite 400',
      city: 'Boston',
      state: 'MA',
      postalCode: '02116',
      country: 'US',
      phone: '+1-617-555-0100',
      email: 'downtown@medicore.local',
      timezone: 'America/New_York',
      openingHours: {
        mon_fri: '07:30-20:00',
        sat: '08:00-16:00',
        sun: '09:00-13:00',
      },
    },
  });

  const branchNorth = await prisma.branch.upsert({
    where: { code: 'MC-NORTH' },
    update: {},
    create: {
      code: 'MC-NORTH',
      name: 'MediCore Northside Diagnostics',
      addressLine1: '450 Massachusetts Avenue',
      city: 'Cambridge',
      state: 'MA',
      postalCode: '02139',
      country: 'US',
      phone: '+1-617-555-0200',
      email: 'northside@medicore.local',
      timezone: 'America/New_York',
      openingHours: {
        mon_fri: '07:00-19:00',
        sat: '08:00-14:00',
        sun: 'closed',
      },
    },
  });

  const branchWest = await prisma.branch.upsert({
    where: { code: 'MC-WEST' },
    update: {},
    create: {
      code: 'MC-WEST',
      name: 'MediCore Westgate Clinic',
      addressLine1: '88 Harvard Street',
      city: 'Brookline',
      state: 'MA',
      postalCode: '02445',
      country: 'US',
      phone: '+1-617-555-0300',
      email: 'westgate@medicore.local',
      timezone: 'America/New_York',
      openingHours: {
        mon_fri: '08:00-18:00',
        sat: '09:00-13:00',
        sun: 'closed',
      },
    },
  });

  // --------------------------------------------------------------------------
  // 3. Specializations
  // --------------------------------------------------------------------------
  const specDefs = [
    { code: 'CARD', name: 'Cardiology', description: 'Heart and cardiovascular disorders.' },
    { code: 'IM', name: 'Internal Medicine', description: 'Adult primary and complex medical care.' },
    { code: 'PED', name: 'Pediatrics', description: 'Infant, child, and adolescent healthcare.' },
    { code: 'NEUR', name: 'Neurology', description: 'Nervous system and brain disorders.' },
    { code: 'ORTH', name: 'Orthopedics', description: 'Musculoskeletal system and trauma care.' },
    { code: 'DERM', name: 'Dermatology', description: 'Skin, hair, and nail conditions.' },
  ];

  const specs = new Map<string, string>();
  for (const s of specDefs) {
    const record = await prisma.specialization.upsert({
      where: { code: s.code },
      update: {},
      create: s,
    });
    specs.set(s.code, record.id);
  }

  // --------------------------------------------------------------------------
  // 4. Users
  // --------------------------------------------------------------------------
  async function upsertUser(data: {
    email: string;
    phone: string;
    firstName: string;
    lastName: string;
    roleName: RoleName;
  }) {
    return prisma.user.upsert({
      where: { email: data.email },
      update: {},
      create: {
        email: data.email,
        phone: data.phone,
        passwordHash: demoPasswordHash,
        firstName: data.firstName,
        lastName: data.lastName,
        roleId: getRoleId(data.roleName),
        isActive: true,
        emailVerifiedAt: utcDateTime('2026-01-05T09:00:00.000Z'),
      },
    });
  }

  const adminUser = await upsertUser({
    email: 'admin@medicore.local',
    phone: '+1-617-555-1001',
    firstName: 'Eleanor',
    lastName: 'Vance',
    roleName: RoleName.ADMIN,
  });

  const recepHQ = await upsertUser({
    email: 'reception.hq@medicore.local',
    phone: '+1-617-555-1002',
    firstName: 'Hannah',
    lastName: 'Brooks',
    roleName: RoleName.RECEPTIONIST,
  });

  const recepNorth = await upsertUser({
    email: 'reception.north@medicore.local',
    phone: '+1-617-555-1003',
    firstName: 'Daniel',
    lastName: 'Kim',
    roleName: RoleName.RECEPTIONIST,
  });

  const drRahmanUser = await upsertUser({
    email: 'dr.rahman@medicore.local',
    phone: '+1-617-555-2001',
    firstName: 'Tariq',
    lastName: 'Rahman',
    roleName: RoleName.DOCTOR,
  });

  const drPatelUser = await upsertUser({
    email: 'dr.patel@medicore.local',
    phone: '+1-617-555-2002',
    firstName: 'Meera',
    lastName: 'Patel',
    roleName: RoleName.DOCTOR,
  });

  const drChenUser = await upsertUser({
    email: 'dr.chen@medicore.local',
    phone: '+1-617-555-2003',
    firstName: 'Lucas',
    lastName: 'Chen',
    roleName: RoleName.DOCTOR,
  });

  const labTech1 = await upsertUser({
    email: 'lab.tech1@medicore.local',
    phone: '+1-617-555-3001',
    firstName: 'Nadia',
    lastName: 'Hossain',
    roleName: RoleName.LAB_TECHNICIAN,
  });

  const labTech2 = await upsertUser({
    email: 'lab.tech2@medicore.local',
    phone: '+1-617-555-3002',
    firstName: 'Ethan',
    lastName: 'Rivera',
    roleName: RoleName.LAB_TECHNICIAN,
  });

  const labReviewer = await upsertUser({
    email: 'lab.reviewer@medicore.local',
    phone: '+1-617-555-3003',
    firstName: 'Dr. Grace',
    lastName: 'Okafor',
    roleName: RoleName.LAB_REVIEWER,
  });

  const patientUserAlice = await upsertUser({
    email: 'alice.morgan@example.com',
    phone: '+1-617-555-4001',
    firstName: 'Alice',
    lastName: 'Morgan',
    roleName: RoleName.PATIENT,
  });

  const patientUserMarcus = await upsertUser({
    email: 'marcus.bennett@example.com',
    phone: '+1-617-555-4002',
    firstName: 'Marcus',
    lastName: 'Bennett',
    roleName: RoleName.PATIENT,
  });

  const patientUserSofia = await upsertUser({
    email: 'sofia.alvarez@example.com',
    phone: '+1-617-555-4003',
    firstName: 'Sofia',
    lastName: 'Alvarez',
    roleName: RoleName.PATIENT,
  });

  // --------------------------------------------------------------------------
  // 5. UserBranchAccess
  // --------------------------------------------------------------------------
  const branchAccessGrants = [
    { userId: adminUser.id, branchId: branchHQ.id, isPrimary: true },
    { userId: adminUser.id, branchId: branchNorth.id, isPrimary: false },
    { userId: adminUser.id, branchId: branchWest.id, isPrimary: false },
    { userId: recepHQ.id, branchId: branchHQ.id, isPrimary: true },
    { userId: recepNorth.id, branchId: branchNorth.id, isPrimary: true },
    { userId: drRahmanUser.id, branchId: branchHQ.id, isPrimary: true },
    { userId: drRahmanUser.id, branchId: branchNorth.id, isPrimary: false },
    { userId: drPatelUser.id, branchId: branchHQ.id, isPrimary: true },
    { userId: drPatelUser.id, branchId: branchWest.id, isPrimary: false },
    { userId: drChenUser.id, branchId: branchNorth.id, isPrimary: true },
    { userId: drChenUser.id, branchId: branchWest.id, isPrimary: false },
    { userId: labTech1.id, branchId: branchHQ.id, isPrimary: true },
    { userId: labTech1.id, branchId: branchNorth.id, isPrimary: false },
    { userId: labTech2.id, branchId: branchNorth.id, isPrimary: true },
    { userId: labReviewer.id, branchId: branchHQ.id, isPrimary: true },
    { userId: labReviewer.id, branchId: branchNorth.id, isPrimary: false },
  ];

  for (const grant of branchAccessGrants) {
    await prisma.userBranchAccess.upsert({
      where: {
        userId_branchId: { userId: grant.userId, branchId: grant.branchId },
      },
      update: {},
      create: {
        userId: grant.userId,
        branchId: grant.branchId,
        isPrimary: grant.isPrimary,
        grantedById: adminUser.id,
      },
    });
  }

  // --------------------------------------------------------------------------
  // 6. Doctors, Specializations & Branch Assignments
  // --------------------------------------------------------------------------
  const drRahman = await prisma.doctor.upsert({
    where: { licenseNumber: 'MA-MED-100245' },
    update: {},
    create: {
      userId: drRahmanUser.id,
      licenseNumber: 'MA-MED-100245',
      qualification: 'MD, FACC',
      bio: 'Interventional cardiologist specializing in preventive heart health and echocardiography.',
      yearsExperience: 14,
      consultationFee: new Prisma.Decimal('180.00'),
    },
  });

  const drPatel = await prisma.doctor.upsert({
    where: { licenseNumber: 'MA-MED-100388' },
    update: {},
    create: {
      userId: drPatelUser.id,
      licenseNumber: 'MA-MED-100388',
      qualification: 'MD, FACP',
      bio: 'Board-certified internist focusing on chronic disease management and diagnostics.',
      yearsExperience: 10,
      consultationFee: new Prisma.Decimal('140.00'),
    },
  });

  const drChen = await prisma.doctor.upsert({
    where: { licenseNumber: 'MA-MED-100512' },
    update: {},
    create: {
      userId: drChenUser.id,
      licenseNumber: 'MA-MED-100512',
      qualification: 'MD, FAAP',
      bio: 'Pediatrician and adolescent medicine specialist.',
      yearsExperience: 8,
      consultationFee: new Prisma.Decimal('125.00'),
    },
  });

  const doctorSpecLinks = [
    { doctorId: drRahman.id, specializationId: specs.get('CARD')!, isPrimary: true },
    { doctorId: drRahman.id, specializationId: specs.get('IM')!, isPrimary: false },
    { doctorId: drPatel.id, specializationId: specs.get('IM')!, isPrimary: true },
    { doctorId: drChen.id, specializationId: specs.get('PED')!, isPrimary: true },
  ];

  for (const link of doctorSpecLinks) {
    await prisma.doctorSpecialization.upsert({
      where: {
        doctorId_specializationId: {
          doctorId: link.doctorId,
          specializationId: link.specializationId,
        },
      },
      update: {},
      create: link,
    });
  }

  const doctorBranchLinks = [
    { doctorId: drRahman.id, branchId: branchHQ.id, roomNumber: '301', consultationFee: null },
    { doctorId: drRahman.id, branchId: branchNorth.id, roomNumber: '204', consultationFee: new Prisma.Decimal('195.00') },
    { doctorId: drPatel.id, branchId: branchHQ.id, roomNumber: '305', consultationFee: null },
    { doctorId: drPatel.id, branchId: branchWest.id, roomNumber: '102', consultationFee: null },
    { doctorId: drChen.id, branchId: branchNorth.id, roomNumber: '210', consultationFee: null },
    { doctorId: drChen.id, branchId: branchWest.id, roomNumber: '105', consultationFee: new Prisma.Decimal('120.00') },
  ];

  for (const link of doctorBranchLinks) {
    await prisma.doctorBranch.upsert({
      where: {
        doctorId_branchId: { doctorId: link.doctorId, branchId: link.branchId },
      },
      update: {},
      create: link,
    });
  }

  // --------------------------------------------------------------------------
  // 7. Doctor Schedules
  // --------------------------------------------------------------------------
  async function ensureSchedule(data: {
    doctorId: string;
    branchId: string;
    dayOfWeek: number;
    startTime: string;
    endTime: string;
    slotDurationMinutes: number;
    roomNumber: string;
  }) {
    const existing = await prisma.doctorSchedule.findFirst({
      where: {
        doctorId: data.doctorId,
        branchId: data.branchId,
        dayOfWeek: data.dayOfWeek,
        startTime: data.startTime,
      },
    });
    if (existing) return existing;
    return prisma.doctorSchedule.create({ data });
  }

  const schedRahmanHQMon = await ensureSchedule({
    doctorId: drRahman.id,
    branchId: branchHQ.id,
    dayOfWeek: 1,
    startTime: '09:00',
    endTime: '13:00',
    slotDurationMinutes: 30,
    roomNumber: '301',
  });
  await ensureSchedule({
    doctorId: drRahman.id,
    branchId: branchNorth.id,
    dayOfWeek: 3,
    startTime: '14:00',
    endTime: '18:00',
    slotDurationMinutes: 30,
    roomNumber: '204',
  });
  const schedPatelHQTue = await ensureSchedule({
    doctorId: drPatel.id,
    branchId: branchHQ.id,
    dayOfWeek: 2,
    startTime: '10:00',
    endTime: '16:00',
    slotDurationMinutes: 20,
    roomNumber: '305',
  });
  await ensureSchedule({
    doctorId: drPatel.id,
    branchId: branchWest.id,
    dayOfWeek: 4,
    startTime: '09:00',
    endTime: '13:00',
    slotDurationMinutes: 20,
    roomNumber: '102',
  });
  await ensureSchedule({
    doctorId: drChen.id,
    branchId: branchNorth.id,
    dayOfWeek: 1,
    startTime: '09:00',
    endTime: '15:00',
    slotDurationMinutes: 20,
    roomNumber: '210',
  });

  // --------------------------------------------------------------------------
  // 8. Patients (3 portal-linked + 1 walk-in without portal user)
  // --------------------------------------------------------------------------
  const patientAlice = await prisma.patient.upsert({
    where: { patientCode: 'MC-P-2026-0001' },
    update: {},
    create: {
      userId: patientUserAlice.id,
      patientCode: 'MC-P-2026-0001',
      registeredBranchId: branchHQ.id,
      firstName: 'Alice',
      lastName: 'Morgan',
      dateOfBirth: utcDate('1988-04-12'),
      gender: Gender.FEMALE,
      bloodGroup: BloodGroup.O_POSITIVE,
      phone: '+1-617-555-4001',
      email: 'alice.morgan@example.com',
      address: '24 Newbury Street, Apt 3B, Boston, MA 02116',
      emergencyContactName: 'Robert Morgan',
      emergencyContactPhone: '+1-617-555-4101',
      allergies: 'Penicillin',
      chronicConditions: 'Mild hypertension',
    },
  });

  const patientMarcus = await prisma.patient.upsert({
    where: { patientCode: 'MC-P-2026-0002' },
    update: {},
    create: {
      userId: patientUserMarcus.id,
      patientCode: 'MC-P-2026-0002',
      registeredBranchId: branchNorth.id,
      firstName: 'Marcus',
      lastName: 'Bennett',
      dateOfBirth: utcDate('1976-11-23'),
      gender: Gender.MALE,
      bloodGroup: BloodGroup.A_POSITIVE,
      phone: '+1-617-555-4002',
      email: 'marcus.bennett@example.com',
      address: '712 Mass Ave, Cambridge, MA 02139',
      emergencyContactName: 'Claire Bennett',
      emergencyContactPhone: '+1-617-555-4102',
      chronicConditions: 'Type 2 diabetes',
    },
  });

  const patientSofia = await prisma.patient.upsert({
    where: { patientCode: 'MC-P-2026-0003' },
    update: {},
    create: {
      userId: patientUserSofia.id,
      patientCode: 'MC-P-2026-0003',
      registeredBranchId: branchWest.id,
      firstName: 'Sofia',
      lastName: 'Alvarez',
      dateOfBirth: utcDate('2018-07-09'),
      gender: Gender.FEMALE,
      bloodGroup: BloodGroup.B_POSITIVE,
      phone: '+1-617-555-4003',
      email: 'sofia.alvarez@example.com',
      address: '15 Beacon Street, Brookline, MA 02445',
      emergencyContactName: 'Diego Alvarez',
      emergencyContactPhone: '+1-617-555-4103',
    },
  });

  const patientWalkIn = await prisma.patient.upsert({
    where: { patientCode: 'MC-P-2026-0004' },
    update: {},
    create: {
      userId: null,
      patientCode: 'MC-P-2026-0004',
      registeredBranchId: branchHQ.id,
      firstName: 'Omar',
      lastName: 'Farooq',
      dateOfBirth: utcDate('1992-02-18'),
      gender: Gender.MALE,
      bloodGroup: BloodGroup.AB_POSITIVE,
      phone: '+1-617-555-4004',
      address: '300 Congress Street, Boston, MA 02210',
    },
  });

  // --------------------------------------------------------------------------
  // 9. Diagnostic Tests Catalog
  // --------------------------------------------------------------------------
  const testCatalog = [
    {
      code: 'CBC',
      name: 'Complete Blood Count',
      category: TestCategory.HEMATOLOGY,
      sampleType: SampleType.BLOOD,
      unitPrice: new Prisma.Decimal('35.00'),
      turnaroundHours: 6,
      referenceRangeText: 'WBC 4.5-11.0 x10^9/L; RBC 4.2-5.9 x10^12/L; Hgb 12-17 g/dL',
      requiresFasting: false,
    },
    {
      code: 'LIPID',
      name: 'Lipid Profile Panel',
      category: TestCategory.BIOCHEMISTRY,
      sampleType: SampleType.BLOOD,
      unitPrice: new Prisma.Decimal('55.00'),
      turnaroundHours: 12,
      referenceRangeText: 'Total Cholesterol <200 mg/dL; LDL <100 mg/dL; HDL >40 mg/dL',
      requiresFasting: true,
    },
    {
      code: 'HBA1C',
      name: 'Hemoglobin A1c',
      category: TestCategory.BIOCHEMISTRY,
      sampleType: SampleType.BLOOD,
      unitPrice: new Prisma.Decimal('45.00'),
      turnaroundHours: 12,
      referenceRangeText: 'Normal <5.7%; Prediabetes 5.7-6.4%; Diabetes >=6.5%',
      requiresFasting: false,
    },
    {
      code: 'LFT',
      name: 'Liver Function Test',
      category: TestCategory.BIOCHEMISTRY,
      sampleType: SampleType.BLOOD,
      unitPrice: new Prisma.Decimal('60.00'),
      turnaroundHours: 12,
      referenceRangeText: 'ALT 7-55 U/L; AST 8-48 U/L; ALP 40-129 U/L',
      requiresFasting: false,
    },
    {
      code: 'UA',
      name: 'Urinalysis Routine',
      category: TestCategory.MICROBIOLOGY,
      sampleType: SampleType.URINE,
      unitPrice: new Prisma.Decimal('25.00'),
      turnaroundHours: 4,
      referenceRangeText: 'pH 4.5-8.0; Protein negative; Glucose negative',
      requiresFasting: false,
    },
    {
      code: 'TSH',
      name: 'Thyroid Stimulating Hormone',
      category: TestCategory.IMMUNOLOGY,
      sampleType: SampleType.BLOOD,
      unitPrice: new Prisma.Decimal('50.00'),
      turnaroundHours: 18,
      referenceRangeText: '0.4-4.0 mIU/L',
      requiresFasting: false,
    },
    {
      code: 'ECG',
      name: '12-Lead Electrocardiogram',
      category: TestCategory.CARDIOLOGY,
      sampleType: SampleType.NONE,
      unitPrice: new Prisma.Decimal('85.00'),
      turnaroundHours: 2,
      referenceRangeText: 'Normal sinus rhythm 60-100 bpm',
      requiresFasting: false,
    },
    {
      code: 'CXR',
      name: 'Chest X-Ray (PA & Lateral)',
      category: TestCategory.RADIOLOGY,
      sampleType: SampleType.IMAGING,
      unitPrice: new Prisma.Decimal('110.00'),
      turnaroundHours: 6,
      referenceRangeText: 'Clear lung fields, normal cardiomediastinal silhouette',
      requiresFasting: false,
    },
  ];

  const tests = new Map<string, { id: string; unitPrice: Prisma.Decimal; sampleType: SampleType }>();
  for (const t of testCatalog) {
    const created = await prisma.diagnosticTest.upsert({
      where: { code: t.code },
      update: {},
      create: t,
    });
    tests.set(t.code, { id: created.id, unitPrice: created.unitPrice, sampleType: created.sampleType });
  }

  // --------------------------------------------------------------------------
  // 10. Appointments & Consultation
  // --------------------------------------------------------------------------
  const appt1 = await prisma.appointment.upsert({
    where: { appointmentNumber: 'APT-2026-0001' },
    update: {},
    create: {
      appointmentNumber: 'APT-2026-0001',
      patientId: patientAlice.id,
      doctorId: drRahman.id,
      branchId: branchHQ.id,
      scheduleId: schedRahmanHQMon.id,
      scheduledStartAt: utcDateTime('2026-12-28T14:00:00.000Z'),
      scheduledEndAt: utcDateTime('2026-12-28T14:30:00.000Z'),
      type: AppointmentType.IN_PERSON,
      status: AppointmentStatus.COMPLETED,
      reason: 'Annual cardiovascular evaluation and elevated blood pressure readings.',
      bookedById: recepHQ.id,
    },
  });

  // Same patient visiting a second branch with another doctor (demonstrates centralized profile!)
  const appt2 = await prisma.appointment.upsert({
    where: { appointmentNumber: 'APT-2026-0002' },
    update: {},
    create: {
      appointmentNumber: 'APT-2026-0002',
      patientId: patientMarcus.id,
      doctorId: drPatel.id,
      branchId: branchHQ.id,
      scheduleId: schedPatelHQTue.id,
      scheduledStartAt: utcDateTime('2026-12-29T15:00:00.000Z'),
      scheduledEndAt: utcDateTime('2026-12-29T15:20:00.000Z'),
      type: AppointmentType.FOLLOW_UP,
      status: AppointmentStatus.CHECKED_IN,
      reason: 'Quarterly diabetes follow-up and lab review.',
      bookedById: recepHQ.id,
    },
  });

  await prisma.appointment.upsert({
    where: { appointmentNumber: 'APT-2026-0003' },
    update: {},
    create: {
      appointmentNumber: 'APT-2026-0003',
      patientId: patientSofia.id,
      doctorId: drChen.id,
      branchId: branchNorth.id,
      scheduledStartAt: utcDateTime('2026-12-30T14:00:00.000Z'),
      scheduledEndAt: utcDateTime('2026-12-30T14:20:00.000Z'),
      type: AppointmentType.IN_PERSON,
      status: AppointmentStatus.CONFIRMED,
      reason: 'Routine pediatric wellness check.',
      bookedById: recepNorth.id,
    },
  });

  // Cancelled appointment releasing the exact slot for future booking (demonstrates partial exclusion index)
  await prisma.appointment.upsert({
    where: { appointmentNumber: 'APT-2026-0004' },
    update: {},
    create: {
      appointmentNumber: 'APT-2026-0004',
      patientId: patientWalkIn.id,
      doctorId: drRahman.id,
      branchId: branchHQ.id,
      scheduleId: schedRahmanHQMon.id,
      scheduledStartAt: utcDateTime('2026-12-28T14:00:00.000Z'),
      scheduledEndAt: utcDateTime('2026-12-28T14:30:00.000Z'),
      type: AppointmentType.IN_PERSON,
      status: AppointmentStatus.CANCELLED,
      reason: 'Chest discomfort screening',
      bookedById: recepHQ.id,
      cancelledById: recepHQ.id,
      cancelledAt: utcDateTime('2026-12-27T18:00:00.000Z'),
      cancellationReason: 'Patient requested rescheduling.',
    },
  });

  const consultation1 = await prisma.consultation.upsert({
    where: { appointmentId: appt1.id },
    update: {},
    create: {
      appointmentId: appt1.id,
      patientId: patientAlice.id,
      doctorId: drRahman.id,
      branchId: branchHQ.id,
      chiefComplaint: 'Occasional morning headaches and borderline elevated home BP (138/88).',
      historyOfPresentIllness: 'No chest pain, dyspnea, or syncope. Regular aerobic exercise.',
      physicalExamination: 'BP 136/86 mmHg, HR 72 bpm regular, lungs clear, no peripheral edema.',
      diagnosis: 'Essential (primary) hypertension, stage 1',
      icdCode: 'I10',
      clinicalNotes: 'Recommended DASH diet, sodium restriction, and baseline lipid/ECG panel.',
      prescriptionSummary: 'Continue lifestyle modifications; reassess after lab results.',
      followUpDate: utcDate('2027-01-18'),
      startedAt: utcDateTime('2026-12-28T14:04:00.000Z'),
      completedAt: utcDateTime('2026-12-28T14:28:00.000Z'),
    },
  });

  // --------------------------------------------------------------------------
  // 11. Diagnostic Order, Items, Samples, Reports & Review History
  // --------------------------------------------------------------------------
  const order1 = await prisma.testOrder.upsert({
    where: { orderNumber: 'ORD-2026-0001' },
    update: {},
    create: {
      orderNumber: 'ORD-2026-0001',
      patientId: patientAlice.id,
      branchId: branchHQ.id,
      doctorId: drRahman.id,
      consultationId: consultation1.id,
      orderedById: drRahmanUser.id,
      priority: OrderPriority.ROUTINE,
      status: TestOrderStatus.COMPLETED,
      clinicalIndication: 'Baseline cardiovascular risk assessment.',
      orderedAt: utcDateTime('2026-12-28T14:25:00.000Z'),
    },
  });

  const cbc = tests.get('CBC')!;
  const lipid = tests.get('LIPID')!;
  const ecg = tests.get('ECG')!;

  const order1ItemCbc = await prisma.testOrderItem.upsert({
    where: { testOrderId_diagnosticTestId: { testOrderId: order1.id, diagnosticTestId: cbc.id } },
    update: {},
    create: {
      testOrderId: order1.id,
      diagnosticTestId: cbc.id,
      priceAtOrder: cbc.unitPrice,
      status: TestOrderItemStatus.COMPLETED,
      resultValue: 'WBC 6.4, RBC 4.7, Hgb 13.8',
      resultUnit: 'panel',
      referenceRange: 'Within normal limits',
      abnormalFlag: AbnormalFlag.NORMAL,
      performedById: labTech1.id,
      performedAt: utcDateTime('2026-12-28T17:10:00.000Z'),
    },
  });

  const order1ItemLipid = await prisma.testOrderItem.upsert({
    where: { testOrderId_diagnosticTestId: { testOrderId: order1.id, diagnosticTestId: lipid.id } },
    update: {},
    create: {
      testOrderId: order1.id,
      diagnosticTestId: lipid.id,
      priceAtOrder: lipid.unitPrice,
      status: TestOrderItemStatus.COMPLETED,
      resultValue: 'Total 218, LDL 132, HDL 54, TG 160',
      resultUnit: 'mg/dL',
      referenceRange: 'Total <200; LDL <100',
      abnormalFlag: AbnormalFlag.HIGH,
      technicianNotes: 'Fasting sample verified.',
      performedById: labTech1.id,
      performedAt: utcDateTime('2026-12-28T18:00:00.000Z'),
    },
  });

  await prisma.testOrderItem.upsert({
    where: { testOrderId_diagnosticTestId: { testOrderId: order1.id, diagnosticTestId: ecg.id } },
    update: {},
    create: {
      testOrderId: order1.id,
      diagnosticTestId: ecg.id,
      priceAtOrder: ecg.unitPrice,
      status: TestOrderItemStatus.COMPLETED,
      resultValue: 'Normal sinus rhythm, HR 70 bpm, no ST-T changes',
      resultUnit: 'narrative',
      referenceRange: 'Normal sinus rhythm',
      abnormalFlag: AbnormalFlag.NORMAL,
      performedById: labTech1.id,
      performedAt: utcDateTime('2026-12-28T15:10:00.000Z'),
    },
  });

  await prisma.testSample.upsert({
    where: { sampleCode: 'SMP-2026-00001' },
    update: {},
    create: {
      sampleCode: 'SMP-2026-00001',
      testOrderId: order1.id,
      testOrderItemId: order1ItemCbc.id,
      sampleType: SampleType.BLOOD,
      status: SampleStatus.DISPOSED,
      collectedById: labTech1.id,
      collectedAt: utcDateTime('2026-12-28T14:50:00.000Z'),
      receivedById: labTech1.id,
      receivedAt: utcDateTime('2026-12-28T15:05:00.000Z'),
      storageLocation: 'HQ-LAB-RACK-A1',
    },
  });

  await prisma.testSample.upsert({
    where: { sampleCode: 'SMP-2026-00002' },
    update: {},
    create: {
      sampleCode: 'SMP-2026-00002',
      testOrderId: order1.id,
      testOrderItemId: order1ItemLipid.id,
      sampleType: SampleType.BLOOD,
      status: SampleStatus.DISPOSED,
      collectedById: labTech1.id,
      collectedAt: utcDateTime('2026-12-28T14:52:00.000Z'),
      receivedById: labTech1.id,
      receivedAt: utcDateTime('2026-12-28T15:05:00.000Z'),
      storageLocation: 'HQ-LAB-RACK-A2',
    },
  });

  // Report v1 (revision requested) -> v2 (approved & latest)
  const reportV1 = await prisma.diagnosticReport.upsert({
    where: { reportNumber: 'RPT-2026-0001-V1' },
    update: {},
    create: {
      reportNumber: 'RPT-2026-0001-V1',
      testOrderId: order1.id,
      version: 1,
      isLatest: false,
      status: DiagnosticReportStatus.REVISION_REQUESTED,
      summary: 'CBC and ECG normal. Borderline high total cholesterol.',
      findings: 'Total Cholesterol 218 mg/dL, LDL 132 mg/dL.',
      authoredById: labTech1.id,
      submittedAt: utcDateTime('2026-12-28T18:15:00.000Z'),
      reviewedById: labReviewer.id,
      reviewedAt: utcDateTime('2026-12-28T18:40:00.000Z'),
      reviewComments: 'Please include fasting confirmation and clinical interpretation for LDL elevation.',
    },
  });

  const reportV2 = await prisma.diagnosticReport.upsert({
    where: { reportNumber: 'RPT-2026-0001-V2' },
    update: {},
    create: {
      reportNumber: 'RPT-2026-0001-V2',
      testOrderId: order1.id,
      version: 2,
      isLatest: true,
      status: DiagnosticReportStatus.APPROVED,
      summary: 'CBC and 12-lead ECG within normal limits. Mild dyslipidemia noted on fasting lipid panel.',
      findings: 'WBC 6.4, Hgb 13.8. Fasting Total Cholesterol 218 mg/dL (H), LDL 132 mg/dL (H), HDL 54 mg/dL, TG 160 mg/dL.',
      interpretation: 'Fasting sample confirmed. Mildly elevated LDL warrants dietary counseling and follow-up lipid check in 3 months.',
      authoredById: labTech1.id,
      submittedAt: utcDateTime('2026-12-28T18:55:00.000Z'),
      reviewedById: labReviewer.id,
      reviewedAt: utcDateTime('2026-12-28T19:10:00.000Z'),
      approvedAt: utcDateTime('2026-12-28T19:10:00.000Z'),
      publishedAt: utcDateTime('2026-12-28T19:12:00.000Z'),
      reviewComments: 'Approved for release to physician and patient portal.',
      previousReportId: reportV1.id,
    },
  });

  const existingV1Review = await prisma.diagnosticReportReview.findFirst({
    where: { reportId: reportV1.id, action: ReportReviewAction.REVISION_REQUESTED },
  });
  if (!existingV1Review) {
    await prisma.diagnosticReportReview.createMany({
      data: [
        {
          reportId: reportV1.id,
          reviewerId: labTech1.id,
          action: ReportReviewAction.SUBMITTED,
          comments: 'Initial draft submitted for reviewer evaluation.',
          createdAt: utcDateTime('2026-12-28T18:15:00.000Z'),
        },
        {
          reportId: reportV1.id,
          reviewerId: labReviewer.id,
          action: ReportReviewAction.REVISION_REQUESTED,
          comments: 'Please include fasting confirmation and clinical interpretation for LDL elevation.',
          createdAt: utcDateTime('2026-12-28T18:40:00.000Z'),
        },
      ],
    });
  }

  const existingV2Review = await prisma.diagnosticReportReview.findFirst({
    where: { reportId: reportV2.id, action: ReportReviewAction.APPROVED },
  });
  if (!existingV2Review) {
    await prisma.diagnosticReportReview.create({
      data: {
        reportId: reportV2.id,
        reviewerId: labReviewer.id,
        action: ReportReviewAction.APPROVED,
        comments: 'Approved for release to physician and patient portal.',
        createdAt: utcDateTime('2026-12-28T19:10:00.000Z'),
      },
    });
  }

  // Second active order at Northside branch (walk-in patient / cross-branch demo)
  const order2 = await prisma.testOrder.upsert({
    where: { orderNumber: 'ORD-2026-0002' },
    update: {},
    create: {
      orderNumber: 'ORD-2026-0002',
      patientId: patientMarcus.id,
      branchId: branchNorth.id,
      doctorId: drPatel.id,
      orderedById: recepNorth.id,
      priority: OrderPriority.URGENT,
      status: TestOrderStatus.IN_PROGRESS,
      clinicalIndication: 'Quarterly glycemic control check.',
      orderedAt: utcDateTime('2026-12-29T08:30:00.000Z'),
    },
  });

  const hba1c = tests.get('HBA1C')!;
  await prisma.testOrderItem.upsert({
    where: { testOrderId_diagnosticTestId: { testOrderId: order2.id, diagnosticTestId: hba1c.id } },
    update: {},
    create: {
      testOrderId: order2.id,
      diagnosticTestId: hba1c.id,
      priceAtOrder: hba1c.unitPrice,
      status: TestOrderItemStatus.IN_ANALYSIS,
      performedById: labTech2.id,
    },
  });

  // --------------------------------------------------------------------------
  // 12. Queues & Counters (branch-isolated daily queues)
  // --------------------------------------------------------------------------
  const todayUtc = utcDate('2026-12-29');
  const hqDocScope = `DOCTOR:${drPatel.id}`;
  const northLabScope = 'DIAGNOSTIC';

  await prisma.queueCounter.upsert({
    where: {
      branchId_queueDate_scopeKey: {
        branchId: branchHQ.id,
        queueDate: todayUtc,
        scopeKey: hqDocScope,
      },
    },
    update: {},
    create: {
      branchId: branchHQ.id,
      queueDate: todayUtc,
      scopeKey: hqDocScope,
      currentSerial: 1,
    },
  });

  await prisma.queueCounter.upsert({
    where: {
      branchId_queueDate_scopeKey: {
        branchId: branchNorth.id,
        queueDate: todayUtc,
        scopeKey: northLabScope,
      },
    },
    update: {},
    create: {
      branchId: branchNorth.id,
      queueDate: todayUtc,
      scopeKey: northLabScope,
      currentSerial: 1,
    },
  });

  await prisma.queueEntry.upsert({
    where: { appointmentId: appt2.id },
    update: {},
    create: {
      branchId: branchHQ.id,
      queueDate: todayUtc,
      scopeKey: hqDocScope,
      serialNumber: 1,
      tokenCode: 'DOC-001',
      queueType: QueueType.CONSULTATION,
      priority: QueuePriority.NORMAL,
      status: QueueStatus.WAITING,
      patientId: patientMarcus.id,
      doctorId: drPatel.id,
      appointmentId: appt2.id,
      roomNumber: '305',
    },
  });

  await prisma.queueEntry.upsert({
    where: { testOrderId: order2.id },
    update: {},
    create: {
      branchId: branchNorth.id,
      queueDate: todayUtc,
      scopeKey: northLabScope,
      serialNumber: 1,
      tokenCode: 'LAB-001',
      queueType: QueueType.DIAGNOSTIC,
      priority: QueuePriority.URGENT,
      status: QueueStatus.IN_SERVICE,
      patientId: patientMarcus.id,
      testOrderId: order2.id,
      roomNumber: 'LAB-2',
      calledAt: utcDateTime('2026-12-29T08:35:00.000Z'),
      startedAt: utcDateTime('2026-12-29T08:40:00.000Z'),
    },
  });

  // --------------------------------------------------------------------------
  // 13. Invoices, Items, Partial Payments & Refund (Financial History)
  // --------------------------------------------------------------------------
  // Invoice 1: Paid in full via consultation + partial diagnostic order
  const invoice1 = await prisma.invoice.upsert({
    where: { invoiceNumber: 'INV-2026-0001' },
    update: {},
    create: {
      invoiceNumber: 'INV-2026-0001',
      patientId: patientAlice.id,
      branchId: branchHQ.id,
      appointmentId: appt1.id,
      issuedById: recepHQ.id,
      status: InvoiceStatus.PARTIALLY_PAID,
      currency: 'USD',
      subtotal: new Prisma.Decimal('355.00'),
      discountAmount: new Prisma.Decimal('15.00'),
      taxAmount: new Prisma.Decimal('0.00'),
      totalAmount: new Prisma.Decimal('340.00'),
      paidAmount: new Prisma.Decimal('200.00'),
      refundedAmount: new Prisma.Decimal('0.00'),
      balanceDue: new Prisma.Decimal('140.00'),
      issuedAt: utcDateTime('2026-12-28T14:35:00.000Z'),
      dueDate: utcDate('2027-01-12'),
      notes: 'Consultation and cardiovascular lab bundle. Installment payment accepted.',
    },
  });

  const inv1ItemsCount = await prisma.invoiceItem.count({ where: { invoiceId: invoice1.id } });
  if (inv1ItemsCount === 0) {
    await prisma.invoiceItem.createMany({
      data: [
        {
          invoiceId: invoice1.id,
          itemType: InvoiceItemType.CONSULTATION,
          description: 'Cardiology Consultation - Dr. Tariq Rahman',
          quantity: 1,
          unitPrice: new Prisma.Decimal('180.00'),
          discountAmount: new Prisma.Decimal('0.00'),
          taxAmount: new Prisma.Decimal('0.00'),
          lineTotal: new Prisma.Decimal('180.00'),
        },
        {
          invoiceId: invoice1.id,
          itemType: InvoiceItemType.DIAGNOSTIC_TEST,
          diagnosticTestId: cbc.id,
          description: 'Complete Blood Count (CBC)',
          quantity: 1,
          unitPrice: new Prisma.Decimal('35.00'),
          discountAmount: new Prisma.Decimal('0.00'),
          taxAmount: new Prisma.Decimal('0.00'),
          lineTotal: new Prisma.Decimal('35.00'),
        },
        {
          invoiceId: invoice1.id,
          itemType: InvoiceItemType.DIAGNOSTIC_TEST,
          diagnosticTestId: lipid.id,
          description: 'Lipid Profile Panel',
          quantity: 1,
          unitPrice: new Prisma.Decimal('55.00'),
          discountAmount: new Prisma.Decimal('5.00'),
          taxAmount: new Prisma.Decimal('0.00'),
          lineTotal: new Prisma.Decimal('50.00'),
        },
        {
          invoiceId: invoice1.id,
          itemType: InvoiceItemType.DIAGNOSTIC_TEST,
          diagnosticTestId: ecg.id,
          description: '12-Lead Electrocardiogram (ECG)',
          quantity: 1,
          unitPrice: new Prisma.Decimal('85.00'),
          discountAmount: new Prisma.Decimal('10.00'),
          taxAmount: new Prisma.Decimal('0.00'),
          lineTotal: new Prisma.Decimal('75.00'),
        },
      ],
    });
  }

  await prisma.payment.upsert({
    where: { paymentNumber: 'PAY-2026-0001' },
    update: {},
    create: {
      paymentNumber: 'PAY-2026-0001',
      invoiceId: invoice1.id,
      branchId: branchHQ.id,
      receivedById: recepHQ.id,
      amount: new Prisma.Decimal('120.00'),
      method: PaymentMethod.CARD,
      status: PaymentStatus.SUCCEEDED,
      transactionReference: 'TXN-CARD-20261228-001',
      paidAt: utcDateTime('2026-12-28T14:40:00.000Z'),
      notes: 'First partial payment at front desk.',
    },
  });

  await prisma.payment.upsert({
    where: { paymentNumber: 'PAY-2026-0002' },
    update: {},
    create: {
      paymentNumber: 'PAY-2026-0002',
      invoiceId: invoice1.id,
      branchId: branchHQ.id,
      receivedById: recepHQ.id,
      amount: new Prisma.Decimal('80.00'),
      method: PaymentMethod.CASH,
      status: PaymentStatus.SUCCEEDED,
      paidAt: utcDateTime('2026-12-28T14:45:00.000Z'),
      notes: 'Second partial payment in cash.',
    },
  });

  // Invoice 2: Diagnostic order paid with a partial refund
  const invoice2 = await prisma.invoice.upsert({
    where: { invoiceNumber: 'INV-2026-0002' },
    update: {},
    create: {
      invoiceNumber: 'INV-2026-0002',
      patientId: patientMarcus.id,
      branchId: branchNorth.id,
      testOrderId: order2.id,
      issuedById: recepNorth.id,
      status: InvoiceStatus.PARTIALLY_REFUNDED,
      currency: 'USD',
      subtotal: new Prisma.Decimal('45.00'),
      discountAmount: new Prisma.Decimal('0.00'),
      taxAmount: new Prisma.Decimal('0.00'),
      totalAmount: new Prisma.Decimal('45.00'),
      paidAmount: new Prisma.Decimal('45.00'),
      refundedAmount: new Prisma.Decimal('10.00'),
      balanceDue: new Prisma.Decimal('0.00'),
      issuedAt: utcDateTime('2026-12-29T08:31:00.000Z'),
      dueDate: utcDate('2026-12-29'),
    },
  });

  const inv2ItemsCount = await prisma.invoiceItem.count({ where: { invoiceId: invoice2.id } });
  if (inv2ItemsCount === 0) {
    await prisma.invoiceItem.create({
      data: {
        invoiceId: invoice2.id,
        itemType: InvoiceItemType.DIAGNOSTIC_TEST,
        diagnosticTestId: hba1c.id,
        description: 'Hemoglobin A1c',
        quantity: 1,
        unitPrice: new Prisma.Decimal('45.00'),
        discountAmount: new Prisma.Decimal('0.00'),
        taxAmount: new Prisma.Decimal('0.00'),
        lineTotal: new Prisma.Decimal('45.00'),
      },
    });
  }

  const payment3 = await prisma.payment.upsert({
    where: { paymentNumber: 'PAY-2026-0003' },
    update: {},
    create: {
      paymentNumber: 'PAY-2026-0003',
      invoiceId: invoice2.id,
      branchId: branchNorth.id,
      receivedById: recepNorth.id,
      amount: new Prisma.Decimal('45.00'),
      method: PaymentMethod.ONLINE,
      status: PaymentStatus.SUCCEEDED,
      transactionReference: 'TXN-ONL-20261229-003',
      paidAt: utcDateTime('2026-12-29T08:32:00.000Z'),
    },
  });

  await prisma.refund.upsert({
    where: { refundNumber: 'REF-2026-0001' },
    update: {},
    create: {
      refundNumber: 'REF-2026-0001',
      invoiceId: invoice2.id,
      paymentId: payment3.id,
      branchId: branchNorth.id,
      requestedById: recepNorth.id,
      approvedById: adminUser.id,
      amount: new Prisma.Decimal('10.00'),
      reason: 'Retroactive loyalty discount applied.',
      status: RefundStatus.PROCESSED,
      refundReference: 'RFD-20261229-001',
      processedAt: utcDateTime('2026-12-29T09:00:00.000Z'),
    },
  });

  // --------------------------------------------------------------------------
  // 14. Notifications
  // --------------------------------------------------------------------------
  const existingNotifications = await prisma.notification.count({
    where: { userId: patientUserAlice.id, entityId: reportV2.id },
  });
  if (existingNotifications === 0) {
    await prisma.notification.createMany({
      data: [
        {
          userId: patientUserAlice.id,
          branchId: branchHQ.id,
          type: NotificationType.LAB_REPORT_READY,
          channel: NotificationChannel.IN_APP,
          title: 'Diagnostic Report Ready',
          message: 'Your diagnostic report RPT-2026-0001-V2 has been approved and is ready to view.',
          entityType: 'DiagnosticReport',
          entityId: reportV2.id,
          sentAt: utcDateTime('2026-12-28T19:12:00.000Z'),
        },
        {
          userId: patientUserAlice.id,
          branchId: branchHQ.id,
          type: NotificationType.PAYMENT_RECEIVED,
          channel: NotificationChannel.EMAIL,
          title: 'Payment Received',
          message: 'We received $200.00 toward invoice INV-2026-0001. Remaining balance: $140.00.',
          entityType: 'Invoice',
          entityId: invoice1.id,
          isRead: true,
          readAt: utcDateTime('2026-12-28T15:00:00.000Z'),
          sentAt: utcDateTime('2026-12-28T14:46:00.000Z'),
        },
        {
          userId: labReviewer.id,
          branchId: branchNorth.id,
          type: NotificationType.LAB_REVIEW_REQUIRED,
          channel: NotificationChannel.IN_APP,
          title: 'Urgent Lab Order In Progress',
          message: 'Urgent order ORD-2026-0002 (HbA1c) will shortly be ready for review.',
          entityType: 'TestOrder',
          entityId: order2.id,
          sentAt: utcDateTime('2026-12-29T08:41:00.000Z'),
        },
      ],
    });
  }

  // --------------------------------------------------------------------------
  // 15. Append-Only Audit Logs (insert-only, never update/delete)
  // --------------------------------------------------------------------------
  const seedAuditEntries = [
    {
      requestId: 'seed-audit-0001',
      actorId: adminUser.id,
      branchId: branchHQ.id,
      action: AuditAction.CREATE,
      entityType: 'DiagnosticReport',
      entityId: reportV2.id,
      description: 'Seeded approved diagnostic report RPT-2026-0001-V2.',
      newValues: { reportNumber: 'RPT-2026-0001-V2', status: 'APPROVED', version: 2 },
    },
    {
      requestId: 'seed-audit-0002',
      actorId: adminUser.id,
      branchId: branchNorth.id,
      action: AuditAction.REFUND,
      entityType: 'Refund',
      entityId: 'REF-2026-0001',
      description: 'Approved loyalty discount refund REF-2026-0001 for $10.00.',
      newValues: { amount: '10.00', status: 'PROCESSED' },
    },
  ];

  for (const entry of seedAuditEntries) {
    const exists = await prisma.auditLog.findFirst({
      where: { requestId: entry.requestId },
    });
    if (!exists) {
      await prisma.auditLog.create({ data: entry });
    }
  }

  console.info('MediCore database seed completed successfully.');
}

main()
  .catch((error: unknown) => {
    console.error('Seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
