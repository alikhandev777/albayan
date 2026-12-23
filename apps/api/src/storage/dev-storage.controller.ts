import { Body, Controller, Get, Headers, Inject, Param, Put, Query, Res, Req } from "@nestjs/common";
import { ApiExcludeController } from "@nestjs/swagger";
import type { FastifyReply, FastifyRequest } from "fastify";
import { Public } from "../auth/auth.decorators";
import { AppError, notFound } from "../common/errors";
import { ENV, type Env } from "../config/env";
import { LocalStorageDriver } from "./local.driver";
import { STORAGE, type StorageDriver } from "./storage.driver";
import type { Visibility } from "./storage.driver";

/**
 * Stand-in for R2's presigned endpoints during local development/tests. Excluded from OpenAPI, disabled in
 * production and whenever the S3 driver is active. Access still requires a valid HMAC-signed, expiring URL
 * (public objects are readable without a signature, exactly like a public bucket).
 */
@ApiExcludeController()
@Controller("api/v1/dev-storage")
export class DevStorageController {
  constructor(
    @Inject(STORAGE) private readonly storage: StorageDriver,
    @Inject(ENV) private readonly env: Env,
  ) {}

  private driver(): LocalStorageDriver {
    if (this.env.NODE_ENV === "production" || !(this.storage instanceof LocalStorageDriver)) throw notFound();
    return this.storage;
  }

  @Public()
  @Put(":visibility/*")
  async put(
    @Param("visibility") visibility: string,
    @Param("*") key: string,
    @Query("exp") exp: string,
    @Query("sig") sig: string,
    @Headers("content-type") contentType: string | undefined,
    @Body() body: Buffer,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<void> {
    const driver = this.driver();
    const vis = this.vis(visibility);
    if (!driver.verify("PUT", vis, key, Number(exp), sig ?? "")) throw new AppError(403, "PERMISSION_DENIED", "Signature invalid or expired.");
    if (!Buffer.isBuffer(body) || body.length === 0) throw new AppError(400, "BAD_REQUEST", "Empty upload body.");
    await driver.put(vis, key, body, contentType ?? "application/octet-stream");
    void reply.status(200);
  }

  @Public()
  @Get(":visibility/*")
  async get(
    @Param("visibility") visibility: string,
    @Param("*") key: string,
    @Query("exp") exp: string,
    @Query("sig") sig: string,
    @Query("public") isPublic: string | undefined,
    @Res() reply: FastifyReply,
    @Req() _req: FastifyRequest,
  ): Promise<void> {
    const driver = this.driver();
    const vis = this.vis(visibility);
    const publicRead = vis === "PUBLIC" && isPublic === "1";
    if (!publicRead && !driver.verify("GET", vis, key, Number(exp), sig ?? "")) throw new AppError(403, "PERMISSION_DENIED", "Signature invalid or expired.");
    const obj = await driver.get(vis, key);
    if (!obj) throw notFound();
    void reply
      .header("content-type", obj.contentType)
      .header("x-content-type-options", "nosniff")
      .header("cache-control", vis === "PRIVATE" ? "private, no-store" : "public, max-age=31536000, immutable")
      .send(obj.body);
  }

  private vis(v: string): Visibility {
    if (v === "public") return "PUBLIC";
    if (v === "private") return "PRIVATE";
    throw notFound();
  }
}
