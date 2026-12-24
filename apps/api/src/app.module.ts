import { type DynamicModule, Global, Module } from "@nestjs/common";
import { APP_FILTER } from "@nestjs/core";
import { AuditModule } from "./audit/audit.module";
import { AuthModule } from "./auth/auth.module";
import { CommonModule } from "./common/common.module";
import { AllExceptionsFilter } from "./common/http-exception.filter";
import { ENV, type Env } from "./config/env";
import { DatabaseModule } from "./database/database.module";
import { CronController } from "./health/cron.controller";
import { HealthController } from "./health/health.controller";
import { NotificationsModule } from "./notifications/notifications.module";
import { RfqModule } from "./rfq/rfq.module";
import { StorageModule } from "./storage/storage.module";
import { UploadsModule } from "./uploads/uploads.module";
import { CatalogueModule } from "./catalogue/catalogue.module";
import { AdminModule } from "./admin/admin.module";

@Global()
@Module({})
class EnvModule {
  static forRoot(env: Env): DynamicModule {
    return { module: EnvModule, providers: [{ provide: ENV, useValue: env }], exports: [ENV] };
  }
}

@Module({})
export class AppModule {
  static forRoot(env: Env): DynamicModule {
    return {
      module: AppModule,
      imports: [
        EnvModule.forRoot(env),
        DatabaseModule,
        CommonModule,
        AuditModule,
        StorageModule,
        NotificationsModule,
        AuthModule,
        UploadsModule,
        RfqModule,
        CatalogueModule,
        AdminModule,
      ],
      controllers: [HealthController, CronController],
      providers: [
        { provide: APP_FILTER, useClass: AllExceptionsFilter },
      ],
    };
  }
}
