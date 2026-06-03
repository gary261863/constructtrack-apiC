import { PrismaClient, Role, MeasurementType, MeasurementUnit, ProjectStatus, AlertType } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seed...');

  // ── Users ──────────────────────────────────────────────────
  const passwordHash = await bcrypt.hash('Admin123!', 10);

  const adminUser = await prisma.user.upsert({
    where: { email: 'admin@constructtrack.com' },
    update: {},
    create: {
      email: 'admin@constructtrack.com',
      password: passwordHash,
      firstName: 'System',
      lastName: 'Administrator',
      role: Role.SUPER_ADMIN,
    },
  });

  const managerUser = await prisma.user.upsert({
    where: { email: 'manager@constructtrack.com' },
    update: {},
    create: {
      email: 'manager@constructtrack.com',
      password: await bcrypt.hash('Manager123!', 10),
      firstName: 'Carlos',
      lastName: 'Mendoza',
      role: Role.WAREHOUSE_MANAGER,
    },
  });

  await prisma.user.upsert({
    where: { email: 'operator@constructtrack.com' },
    update: {},
    create: {
      email: 'operator@constructtrack.com',
      password: await bcrypt.hash('Operator123!', 10),
      firstName: 'Ana',
      lastName: 'García',
      role: Role.OPERATOR,
    },
  });

  console.log('✅ Users created');

  // ── Warehouses ─────────────────────────────────────────────
  const mainWarehouse = await prisma.warehouse.upsert({
    where: { code: 'WH-001' },
    update: {},
    create: {
      name: 'Almacén Central',
      code: 'WH-001',
      location: 'Km 5 Carretera Norte, Zona Industrial',
      description: 'Almacén principal de materiales de construcción',
    },
  });

  const siteWarehouse = await prisma.warehouse.upsert({
    where: { code: 'WH-002' },
    update: {},
    create: {
      name: 'Almacén Obra Norte',
      code: 'WH-002',
      location: 'Proyecto Edificio Norte - Piso 1',
      description: 'Almacén temporal de obra en sitio',
    },
  });

  console.log('✅ Warehouses created');

  // ── Projects & Cost Centers ────────────────────────────────
  const project = await prisma.project.upsert({
    where: { code: 'PROJ-2024-001' },
    update: {},
    create: {
      name: 'Torre Empresarial Norte',
      code: 'PROJ-2024-001',
      description: 'Construcción de torre de 20 pisos para uso comercial',
      status: ProjectStatus.ACTIVE,
      startDate: new Date('2024-01-15'),
      endDate: new Date('2025-12-31'),
      budget: 5000000.00,
    },
  });

  const costCenter1 = await prisma.costCenter.upsert({
    where: { code: 'CC-001-STRUCT' },
    update: {},
    create: {
      name: 'Estructura y Cimentación',
      code: 'CC-001-STRUCT',
      description: 'Trabajos de estructura y cimentación',
      projectId: project.id,
    },
  });

  await prisma.costCenter.upsert({
    where: { code: 'CC-001-FINISH' },
    update: {},
    create: {
      name: 'Acabados y Terminaciones',
      code: 'CC-001-FINISH',
      description: 'Trabajos de acabado e instalaciones',
      projectId: project.id,
    },
  });

  console.log('✅ Projects and cost centers created');

  // ── Material Categories ────────────────────────────────────
  const cementCategory = await prisma.materialCategory.upsert({
    where: { name: 'Cementos y Aglomerantes' },
    update: {},
    create: {
      name: 'Cementos y Aglomerantes',
      description: 'Cemento, cal, yeso y materiales aglomerantes',
      color: '#94A3B8',
      icon: 'package',
    },
  });

  const steelCategory = await prisma.materialCategory.upsert({
    where: { name: 'Acero y Metales' },
    update: {},
    create: {
      name: 'Acero y Metales',
      description: 'Varillas, mallas, perfiles de acero',
      color: '#475569',
      icon: 'layers',
    },
  });

  const aggregateCategory = await prisma.materialCategory.upsert({
    where: { name: 'Agregados' },
    update: {},
    create: {
      name: 'Agregados',
      description: 'Arena, grava, ripio y materiales pétreos',
      color: '#B45309',
      icon: 'database',
    },
  });

  const chemicalCategory = await prisma.materialCategory.upsert({
    where: { name: 'Químicos y Aditivos' },
    update: {},
    create: {
      name: 'Químicos y Aditivos',
      description: 'Impermeabilizantes, acelerantes, plastificantes',
      color: '#0891B2',
      icon: 'flask',
    },
  });

  console.log('✅ Material categories created');

  // ── Materials ──────────────────────────────────────────────
  const cement = await prisma.material.upsert({
    where: { code: 'MAT-CEM-001' },
    update: {},
    create: {
      name: 'Cemento Portland IP-40',
      code: 'MAT-CEM-001',
      description: 'Cemento Portland tipo IP resistencia 40 MPa',
      categoryId: cementCategory.id,
      measurementType: MeasurementType.WEIGHT,
      defaultUnit: MeasurementUnit.KILOGRAM,
      unitCost: 0.85,
      attributes: {
        brand: 'FANCESA',
        type: 'Portland IP',
        resistance: '40 MPa',
        packagingWeight: 50,
        packagingUnit: 'kg/bolsa',
      },
    },
  });

  const steel12 = await prisma.material.upsert({
    where: { code: 'MAT-ACE-001' },
    update: {},
    create: {
      name: 'Varilla Corrugada Ø12mm',
      code: 'MAT-ACE-001',
      description: 'Varilla de acero corrugado diámetro 12mm grado 60',
      categoryId: steelCategory.id,
      measurementType: MeasurementType.COUNT,
      defaultUnit: MeasurementUnit.UNIT,
      unitWeight: 0.888,
      unitCost: 8.50,
      attributes: {
        diameter: '12mm',
        grade: 'ASTM A615 Gr.60',
        length: 12,
        lengthUnit: 'metros/varilla',
        weightPerMeter: '0.888 kg/m',
      },
    },
  });

  const sand = await prisma.material.upsert({
    where: { code: 'MAT-AGR-001' },
    update: {},
    create: {
      name: 'Arena Fina Lavada',
      code: 'MAT-AGR-001',
      description: 'Arena fina lavada para mezclas de concreto y mortero',
      categoryId: aggregateCategory.id,
      measurementType: MeasurementType.VOLUME,
      defaultUnit: MeasurementUnit.CUBIC_METER,
      unitCost: 45.00,
      attributes: {
        granulometry: 'Fina',
        finessModulus: '2.3 - 2.8',
        source: 'Río Pilcomayo',
        humidity: '<3%',
      },
    },
  });

  const gravel = await prisma.material.upsert({
    where: { code: 'MAT-AGR-002' },
    update: {},
    create: {
      name: 'Grava 3/4"',
      code: 'MAT-AGR-002',
      description: 'Grava triturada 3/4 pulgada para concreto estructural',
      categoryId: aggregateCategory.id,
      measurementType: MeasurementType.VOLUME,
      defaultUnit: MeasurementUnit.CUBIC_METER,
      unitCost: 55.00,
      attributes: {
        size: '3/4"',
        type: 'Triturada',
        maxSize: '19mm',
        source: 'Cantera El Molino',
      },
    },
  });

  const waterproofing = await prisma.material.upsert({
    where: { code: 'MAT-QUI-001' },
    update: {},
    create: {
      name: 'Impermeabilizante Sika-1',
      code: 'MAT-QUI-001',
      description: 'Aditivo impermeabilizante integral para concreto',
      categoryId: chemicalCategory.id,
      measurementType: MeasurementType.VOLUME,
      defaultUnit: MeasurementUnit.LITER,
      unitCost: 12.50,
      attributes: {
        brand: 'Sika',
        model: 'Sika-1',
        dosage: '200-400 ml por saco de cemento',
        application: 'Integral en mezcla',
      },
    },
  });

  console.log('✅ Materials created');

  // ── Inventory ──────────────────────────────────────────────
  await prisma.inventory.upsert({
    where: { materialId_warehouseId: { materialId: cement.id, warehouseId: mainWarehouse.id } },
    update: {},
    create: {
      materialId: cement.id,
      warehouseId: mainWarehouse.id,
      currentStock: 5000,
      reservedStock: 500,
      availableStock: 4500,
      minimumStock: 1000,
      maximumStock: 20000,
      reorderPoint: 2000,
    },
  });

  await prisma.inventory.upsert({
    where: { materialId_warehouseId: { materialId: steel12.id, warehouseId: mainWarehouse.id } },
    update: {},
    create: {
      materialId: steel12.id,
      warehouseId: mainWarehouse.id,
      currentStock: 850,
      reservedStock: 100,
      availableStock: 750,
      minimumStock: 200,
      maximumStock: 5000,
      reorderPoint: 400,
    },
  });

  await prisma.inventory.upsert({
    where: { materialId_warehouseId: { materialId: sand.id, warehouseId: mainWarehouse.id } },
    update: {},
    create: {
      materialId: sand.id,
      warehouseId: mainWarehouse.id,
      currentStock: 120,
      reservedStock: 20,
      availableStock: 100,
      minimumStock: 50,
      maximumStock: 500,
      reorderPoint: 80,
    },
  });

  await prisma.inventory.upsert({
    where: { materialId_warehouseId: { materialId: gravel.id, warehouseId: mainWarehouse.id } },
    update: {},
    create: {
      materialId: gravel.id,
      warehouseId: mainWarehouse.id,
      currentStock: 85,
      reservedStock: 0,
      availableStock: 85,
      minimumStock: 30,
      maximumStock: 400,
      reorderPoint: 60,
    },
  });

  await prisma.inventory.upsert({
    where: { materialId_warehouseId: { materialId: waterproofing.id, warehouseId: mainWarehouse.id } },
    update: {},
    create: {
      materialId: waterproofing.id,
      warehouseId: mainWarehouse.id,
      currentStock: 25,
      reservedStock: 0,
      availableStock: 25,
      minimumStock: 50,  // intentionally below minimum to trigger alert
      maximumStock: 500,
      reorderPoint: 100,
    },
  });

  console.log('✅ Inventory created');

  // ── Alert Rules ────────────────────────────────────────────
  await prisma.alertRule.createMany({
    skipDuplicates: true,
    data: [
      { materialId: cement.id, alertType: AlertType.LOW_STOCK, threshold: 1000 },
      { materialId: steel12.id, alertType: AlertType.LOW_STOCK, threshold: 200 },
      { materialId: sand.id, alertType: AlertType.LOW_STOCK, threshold: 50 },
      { materialId: gravel.id, alertType: AlertType.LOW_STOCK, threshold: 30 },
      { materialId: waterproofing.id, alertType: AlertType.LOW_STOCK, threshold: 50 },
      { materialId: waterproofing.id, alertType: AlertType.OUT_OF_STOCK, threshold: 0 },
    ],
  });

  console.log('✅ Alert rules created');

  // ── Sample Stock Movements ─────────────────────────────────
  await prisma.stockMovement.createMany({
    skipDuplicates: false,
    data: [
      {
        materialId: cement.id,
        warehouseId: mainWarehouse.id,
        type: 'ENTRY',
        status: 'APPROVED',
        quantity: 5000,
        unit: MeasurementUnit.KILOGRAM,
        requestedById: managerUser.id,
        approvedById: adminUser.id,
        referenceDoc: 'FACT-2024-001234',
        notes: 'Compra inicial de cemento',
        unitCost: 0.85,
        totalCost: 4250.00,
        stockBefore: 0,
        stockAfter: 5000,
        movementDate: new Date('2024-03-01'),
        approvedAt: new Date('2024-03-01'),
      },
      {
        materialId: cement.id,
        warehouseId: mainWarehouse.id,
        type: 'EXIT',
        status: 'APPROVED',
        quantity: 500,
        unit: MeasurementUnit.KILOGRAM,
        requestedById: managerUser.id,
        approvedById: adminUser.id,
        projectId: project.id,
        costCenterId: costCenter1.id,
        referenceDoc: 'REQ-2024-0045',
        notes: 'Hormigonado zapatas eje A-B',
        unitCost: 0.85,
        totalCost: 425.00,
        stockBefore: 5000,
        stockAfter: 4500,
        movementDate: new Date('2024-03-15'),
        approvedAt: new Date('2024-03-15'),
      },
    ],
  });

  console.log('✅ Sample movements created');

  console.log('\n🎉 Seed completed successfully!');
  console.log('\n📋 Test credentials:');
  console.log('  Super Admin: admin@constructtrack.com / Admin123!');
  console.log('  Manager:     manager@constructtrack.com / Manager123!');
  console.log('  Operator:    operator@constructtrack.com / Operator123!');
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
