import { Module } from "@nestjs/common";
import { CatalogueAdminController } from "./catalogue-admin.controller";
import { CatalogueAdminService } from "./catalogue-admin.service";
import { SystemAdminController } from "./system-admin.controller";
import { SystemAdminService } from "./system-admin.service";

@Module({
  controllers: [CatalogueAdminController, SystemAdminController],
  providers: [CatalogueAdminService, SystemAdminService],
})
export class AdminModule {}
