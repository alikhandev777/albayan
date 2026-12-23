import { createZodDto } from "nestjs-zod";
import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().min(3).max(254).email(),
  password: z.string().min(1).max(256),
});
export class LoginDto extends createZodDto(loginSchema) {}

const sessionUserSchema = z.object({
  id: z.string().uuid(),
  email: z.string(),
  name: z.string(),
  roles: z.array(z.string()),
  permissions: z.array(z.string()),
});

export const sessionResponseSchema = z.object({
  accessToken: z.string(),
  expiresIn: z.number().int(),
  csrfToken: z.string(),
  user: sessionUserSchema,
});
export class SessionResponseDto extends createZodDto(sessionResponseSchema) {}

export class MeResponseDto extends createZodDto(sessionUserSchema) {}
export class CsrfResponseDto extends createZodDto(z.object({ csrfToken: z.string() })) {}
