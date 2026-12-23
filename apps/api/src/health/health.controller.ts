import { Controller, Get, Inject } from "@nestjs/common";
import { ApiOkResponse, ApiTags } from "@nestjs/swagger";
import { sql } from "drizzle-orm";
import { createZodDto } from "nestjs-zod";
import { z } from "zod";
import type { Database } from "@albayan/database";
import { Public } from "../auth/auth.decorators";
import { AppError } from "../common/errors";
import { DB } from "../database/database.module";

class HealthDto extends createZodDto(z.object({ status: z.literal("ok") })) {}

@ApiTags("health")
@Controller("health")
export class HealthController {
  constructor(@Inject(DB) private readonly db: Database) {}

  @Public()
  @Get("live")
  @ApiOkResponse({ type: HealthDto })
  live(): HealthDto {
    return { status: "ok" };
  }

  /** Readiness checks the database only, and reports no connection details or error text. */
  @Public()
  @Get("ready")
  @ApiOkResponse({ type: HealthDto })
  async ready(): Promise<HealthDto> {
    try {
      await this.db.execute(sql`select 1`);
      return { status: "ok" };
    } catch {
      throw new AppError(503, "INTERNAL_ERROR", "Not ready.");
    }
  }
}
