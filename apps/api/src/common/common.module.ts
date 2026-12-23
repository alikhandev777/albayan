import { Global, Module } from "@nestjs/common";
import { IdempotencyService } from "./idempotency.service";
import { RevalidationService } from "./revalidation.service";

@Global()
@Module({ providers: [IdempotencyService, RevalidationService], exports: [IdempotencyService, RevalidationService] })
export class CommonModule {}
