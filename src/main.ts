import { NestFactory } from '@nestjs/core';
import { ValidationPipe, VersioningType } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { ResponseInterceptor } from './common/interceptors/response.interceptor';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    logger: ['error', 'warn', 'log', 'debug'],
  });

  const configService = app.get(ConfigService);
  const port = configService.get<number>('PORT', 3000);

  // ── Global Prefix & Versioning ─────────────────────────────
  app.setGlobalPrefix('api');
  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: '1',
  });

  // ── CORS ───────────────────────────────────────────────────
  app.enableCors({
    origin: ['http://localhost:3000', 'http://localhost:4200'],
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
  });

  // ── Global Pipes ───────────────────────────────────────────
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  // ── Global Filters & Interceptors ──────────────────────────
  app.useGlobalFilters(new HttpExceptionFilter());
  app.useGlobalInterceptors(new ResponseInterceptor());

  // ── Swagger Documentation ──────────────────────────────────
  const swaggerConfig = new DocumentBuilder()
    .setTitle('ConstructTrack API')
    .setDescription(
      `## Industrial Resource Management System
      
Comprehensive API for managing construction materials inventory with:
- 📦 **Dynamic Material Attributes** - Weight, volume, count measurement types
- 🔄 **Full Traceability** - Who moved what, when, and for which project/cost center
- 🚨 **Automatic Alerts** - Low stock notifications with configurable thresholds
- 📊 **Consumption Reports** - Date range analytics per material, warehouse, project
- 🏗️ **Multi-Warehouse** - Manage multiple construction site warehouses
- 💰 **Cost Tracking** - Material costs per movement and cost center

### Authentication
Use the \`/api/v1/auth/login\` endpoint to get a JWT token, then click **Authorize** and enter: \`Bearer <your-token>\`
      `,
    )
    .setVersion('1.0.0')
    .addBearerAuth()
    .addTag('Auth', 'Authentication & authorization')
    .addTag('Users', 'User management')
    .addTag('Materials', 'Material catalog management')
    .addTag('Warehouses', 'Warehouse management')
    .addTag('Inventory', 'Stock level management')
    .addTag('Movements', 'Stock movements & traceability')
    .addTag('Alerts', 'Low stock alerts system')
    .addTag('Reports', 'Consumption reports & analytics')
    .addTag('Projects', 'Project & cost center management')
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document, {
    swaggerOptions: {
      persistAuthorization: true,
      tagsSorter: 'alpha',
      operationsSorter: 'alpha',
    },
  });

  await app.listen(port);

  console.log(`\n🚀 ConstructTrack API running on: http://localhost:${port}`);
  console.log(`📚 Swagger docs available at: http://localhost:${port}/api/docs`);
  console.log(`🌱 Environment: ${configService.get('NODE_ENV', 'development')}\n`);
}

bootstrap();
