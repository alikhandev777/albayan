import { applyDecorators, Body, Query } from "@nestjs/common";
import { ApiBody, ApiQuery } from "@nestjs/swagger";
import { ZodValidationPipe, type ZodDto } from "nestjs-zod";
import { z } from "zod";

/**
 * The runtime is esbuild-based (tsx / vitest / tsup), which does not emit `design:paramtypes`. Nest's implicit
 * "validate by parameter type" therefore cannot work, so every schema is bound explicitly and documented explicitly.
 */
export const ZBody = (dto: ZodDto): ParameterDecorator => Body(new ZodValidationPipe(dto));
export const ZQuery = (dto: ZodDto): ParameterDecorator => Query(new ZodValidationPipe(dto));

/** OpenAPI request body for a DTO-validated @ZBody. */
export const ApiZodBody = (dto: ZodDto) => ApiBody({ type: dto as never });

/** Expands a z.object query schema into individual OpenAPI query parameters (so Orval generates a typed params object). */
export function ApiZodQuery(dto: ZodDto): MethodDecorator {
  const schema = (dto as unknown as { schema: z.ZodObject<z.ZodRawShape> }).schema;
  const decorators = Object.entries(schema.shape).map(([name, field]) => {
    const json = z.toJSONSchema(field as z.ZodType, { io: "input", unrepresentable: "any" }) as Record<string, unknown>;
    delete json.$schema;
    const required = !(field as z.ZodType).safeParse(undefined).success;
    return ApiQuery({ name, required, schema: json as never });
  });
  return applyDecorators(...decorators) as MethodDecorator;
}
