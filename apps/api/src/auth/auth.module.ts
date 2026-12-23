import { Global, Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { AuthController } from "./auth.controller";
import { AuthGuard } from "./auth.guard";
import { AuthService } from "./auth.service";
import { JwtKeysService } from "./jwt-keys.service";
import { PasswordService } from "./password.service";
import { RateLimitGuard } from "./rate-limit.guard";

@Global()
@Module({
  controllers: [AuthController],
  providers: [
    JwtKeysService,
    PasswordService,
    AuthService,
    AuthGuard,
    RateLimitGuard,
    // Order matters: throttle first (cheap, protects the DB), then authenticate/authorise.
    { provide: APP_GUARD, useExisting: RateLimitGuard },
    { provide: APP_GUARD, useExisting: AuthGuard },
  ],
  exports: [JwtKeysService, PasswordService, AuthService, AuthGuard, RateLimitGuard],
})
export class AuthModule {}
