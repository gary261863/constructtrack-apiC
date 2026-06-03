import { Module } from '@nestjs/common';
import { ReportsController } from './reports.controller';
import { ReportsService } from './application/use-cases/reports.service';

@Module({
  controllers: [ReportsController],
  providers: [ReportsService],
})
export class ReportsModule {}
