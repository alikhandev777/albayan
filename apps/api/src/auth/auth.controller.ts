import { Controller, Get, HttpCode, Inject, Post, Req, Res } from "@nestjs/common";
import { ApiCookieAuth, ApiOkResponse, ApiTags, ApiBearerAuth, ApiNoContentResponse } from "@nestjs/swagger";
import type { FastifyReply, FastifyRequest } from "fastify";
import { timingSafeEqual } from "node:crypto";
import { ENV, type Env } from "../config/env";
import { Audit, CurrentUser, auditContextOf, type AuditContext, type Principal } from "../common/request-context";
import { unauthorized, AppError } from "../common/errors";
import { Public, RateLimit } from "./auth.decorators";
import { ApiZodBody, ZBody } from "../common/zod";
import { AuthService, type SessionTokens } from "./auth.service";
import { CsrfResponseDto, LoginDto, MeResponseDto, SessionResponseDto } from "./auth.dto";
import { randomBytes } from "node:crypto";

const REFRESH_COOKIE = "ab_rt";
const CSRF_COOKIE = "ab_csrf";
const COOKIE_PATH = "/api/v1/auth";

const safeEqual = (a: string, b: string) => {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
};

@ApiTags("auth")
@Controller("api/v1/auth")
export class AuthController {
  private readonly allowedOrigins: Set<string>;

  constructor(
    @Inject(AuthService) private readonly auth: AuthService,
    @Inject(ENV) private readonly env: Env,
  ) {
    this.allowedOrigins = new Set([...env.CORS_ALLOWED_ORIGINS, env.ADMIN_URL].map((o) => o.replace(/\/$/, "")));
  }

  @Public()
  @RateLimit("login")
  @Post("login")
  @ApiZodBody(LoginDto)
  @HttpCode(200)
  @ApiOkResponse({ type: SessionResponseDto })
  async login(
    @ZBody(LoginDto) body: LoginDto,
    @Req() req: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
    @Audit() audit: AuditContext,
  ): Promise<SessionResponseDto> {
    this.assertOrigin(req);
    const { tokens, principal } = await this.auth.login(body, { ip: req.ip || null, userAgent: audit.userAgent, audit });
    this.setSessionCookies(reply, tokens);
    return this.toResponse(tokens, principal);
  }

  /** Cross-origin pages cannot read this response (CORS), so only the real admin app can learn the CSRF token. */
  @Public()
  @RateLimit("refresh")
  @Get("csrf")
  @ApiOkResponse({ type: CsrfResponseDto })
  csrf(@Req() req: FastifyRequest, @Res({ passthrough: true }) reply: FastifyReply): CsrfResponseDto {
    this.assertOrigin(req);
    const existing = req.cookies?.[CSRF_COOKIE];
    if (existing) return { csrfToken: existing };
    const csrfToken = randomBytes(32).toString("base64url");
    reply.setCookie(CSRF_COOKIE, csrfToken, this.cookieOptions(60 * 60 * 24 * this.env.REFRESH_TOKEN_TTL_DAYS));
    return { csrfToken };
  }

  @Public()
  @RateLimit("refresh")
  @Post("refresh")
  @HttpCode(200)
  @ApiCookieAuth(REFRESH_COOKIE)
  @ApiOkResponse({ type: SessionResponseDto })
  async refresh(
    @Req() req: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
    @Audit() audit: AuditContext,
  ): Promise<SessionResponseDto> {
    this.assertCsrf(req);
    const presented = req.cookies?.[REFRESH_COOKIE];
    if (!presented) throw unauthorized("AUTH_REQUIRED", "No session.");
    try {
      const { tokens, principal } = await this.auth.refresh(presented, { ip: req.ip || null, userAgent: audit.userAgent, audit });
      this.setSessionCookies(reply, tokens);
      return this.toResponse(tokens, principal);
    } catch (err) {
      // A definitively dead session must not keep a useless cookie around; a benign race must keep it.
      if (err instanceof AppError && err.code === "AUTH_SESSION_REVOKED") this.clearSessionCookies(reply);
      throw err;
    }
  }

  @Public()
  @Post("logout")
  @HttpCode(204)
  @ApiNoContentResponse()
  async logout(@Req() req: FastifyRequest, @Res({ passthrough: true }) reply: FastifyReply): Promise<void> {
    this.assertCsrf(req);
    await this.auth.logout(req.cookies?.[REFRESH_COOKIE], auditContextOf(req));
    this.clearSessionCookies(reply);
  }

  @Get("me")
  @ApiBearerAuth()
  @ApiOkResponse({ type: MeResponseDto })
  me(@CurrentUser() user: Principal): MeResponseDto {
    return this.toUser(user);
  }

  // ---- helpers ----

  private toUser(p: Principal) {
    return { id: p.userId, email: p.email, name: p.name, roles: p.roleKeys, permissions: [...p.permissions].sort() };
  }

  private toResponse(tokens: SessionTokens, principal: Principal): SessionResponseDto {
    return { accessToken: tokens.accessToken, expiresIn: tokens.expiresIn, csrfToken: tokens.csrfToken, user: this.toUser(principal) };
  }

  private cookieOptions(maxAgeSeconds: number, path = "/") {
    return {
      httpOnly: true,
      secure: this.env.COOKIE_SECURE,
      sameSite: this.env.COOKIE_SAMESITE,
      path,
      maxAge: maxAgeSeconds,
      ...(this.env.COOKIE_DOMAIN ? { domain: this.env.COOKIE_DOMAIN } : {}),
    } as const;
  }

  private setSessionCookies(reply: FastifyReply, tokens: SessionTokens): void {
    const maxAge = Math.max(1, Math.floor((tokens.refreshExpiresAt.getTime() - Date.now()) / 1000));
    reply.setCookie(REFRESH_COOKIE, tokens.refreshToken, this.cookieOptions(maxAge, COOKIE_PATH));
    reply.setCookie(CSRF_COOKIE, tokens.csrfToken, this.cookieOptions(maxAge, "/"));
  }

  private clearSessionCookies(reply: FastifyReply): void {
    reply.clearCookie(REFRESH_COOKIE, this.cookieOptions(0, COOKIE_PATH));
    reply.clearCookie(CSRF_COOKIE, this.cookieOptions(0, "/"));
  }

  private assertOrigin(req: FastifyRequest): void {
    const origin = req.headers.origin;
    if (origin && !this.allowedOrigins.has(origin.replace(/\/$/, ""))) {
      throw new AppError(403, "AUTH_CSRF_FAILED", "Origin not allowed.");
    }
  }

  /** Cookie-authenticated mutations: Origin allow-list + header-vs-cookie CSRF token. */
  private assertCsrf(req: FastifyRequest): void {
    this.assertOrigin(req);
    const header = req.headers["x-csrf-token"];
    const cookie = req.cookies?.[CSRF_COOKIE];
    if (typeof header !== "string" || !cookie || !safeEqual(header, cookie)) {
      throw new AppError(403, "AUTH_CSRF_FAILED", "CSRF validation failed.");
    }
  }
}
