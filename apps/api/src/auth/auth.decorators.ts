import { SetMetadata } from "@nestjs/common";
import type { PermissionKey } from "@albayan/database";

export const IS_PUBLIC = "albayan:isPublic";
export const REQUIRED_PERMISSIONS = "albayan:requiredPermissions";
export const REQUIRED_ANY_PERMISSIONS = "albayan:requiredAnyPermissions";
export const RATE_LIMIT_POLICY = "albayan:rateLimitPolicy";

/** Opt a route OUT of the default-deny global auth guard. Use only for genuinely public endpoints. */
export const Public = () => SetMetadata(IS_PUBLIC, true);

/** All listed permissions are required (AND). Enforced server-side by AuthGuard. */
export const RequirePermissions = (...permissions: PermissionKey[]) => SetMetadata(REQUIRED_PERMISSIONS, permissions);

/** At least ONE of the listed permissions is required (OR). Combine with RequirePermissions for AND-of-ORs. */
export const RequireAny = (...permissions: PermissionKey[]) => SetMetadata(REQUIRED_ANY_PERMISSIONS, permissions);

export type RateLimitPolicyName = "public-read" | "search" | "rfq-submit" | "upload-authorize" | "contact" | "login" | "refresh";
export const RateLimit = (policy: RateLimitPolicyName) => SetMetadata(RATE_LIMIT_POLICY, policy);
