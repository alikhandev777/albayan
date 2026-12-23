import { Controller, Get, Headers, Inject, HttpCode, Param, ParseUUIDPipe, Patch, Post, Res } from "@nestjs/common";
import { ApiBearerAuth, ApiCreatedResponse, ApiHeader, ApiOkResponse, ApiTags } from "@nestjs/swagger";
import type { FastifyReply } from "fastify";
import { Public, RateLimit, RequirePermissions } from "../auth/auth.decorators";
import { assertIdempotencyKey } from "../common/idempotency.service";
import { ApiZodBody, ApiZodQuery, ZBody, ZQuery } from "../common/zod";
import { Audit, CurrentUser, type AuditContext, type Principal } from "../common/request-context";
import {
  AttachmentUrlDto,
  CreateRfqDto,
  CreatedRfqDto,
  ListRfqsQueryDto,
  RfqDetailDto,
  RfqListResponseDto,
  RfqStatusResultDto,
  UpdateRfqStatusDto,
} from "./rfq.dto";
import { RfqService } from "./rfq.service";

@ApiTags("rfqs")
@Controller("api/v1")
export class RfqController {
  constructor(@Inject(RfqService) private readonly rfqs: RfqService) {}

  /** Anonymous customers submit a quotation request. The reference is returned only after the transaction commits. */
  @Public()
  @RateLimit("rfq-submit")
  @Post("rfqs")
  @ApiZodBody(CreateRfqDto)
  @ApiHeader({ name: "Idempotency-Key", required: true, description: "Client-generated UUID. Retrying with the same key never creates a duplicate." })
  @ApiCreatedResponse({ type: CreatedRfqDto })
  async create(
    @ZBody(CreateRfqDto) body: CreateRfqDto,
    @Headers("idempotency-key") key: string | undefined,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<CreatedRfqDto> {
    const result = await this.rfqs.submit(body, assertIdempotencyKey(key));
    void reply.status(result.status);
    if (result.replayed) void reply.header("idempotent-replay", "true");
    return result.body;
  }

  @ApiBearerAuth()
  @RequirePermissions("rfqs.read")
  @Get("admin/rfqs")
  @ApiZodQuery(ListRfqsQueryDto)
  @ApiOkResponse({ type: RfqListResponseDto })
  list(@ZQuery(ListRfqsQueryDto) query: ListRfqsQueryDto): Promise<RfqListResponseDto> {
    return this.rfqs.list(query) as Promise<RfqListResponseDto>;
  }

  @ApiBearerAuth()
  @RequirePermissions("rfqs.read")
  @Get("admin/rfqs/:id")
  @ApiOkResponse({ type: RfqDetailDto })
  get(@Param("id", ParseUUIDPipe) id: string): Promise<RfqDetailDto> {
    return this.rfqs.get(id) as Promise<RfqDetailDto>;
  }

  @ApiBearerAuth()
  @RequirePermissions("rfqs.update")
  @Patch("admin/rfqs/:id/status")
  @ApiZodBody(UpdateRfqStatusDto)
  @ApiOkResponse({ type: RfqStatusResultDto })
  updateStatus(
    @Param("id", ParseUUIDPipe) id: string,
    @ZBody(UpdateRfqStatusDto) body: UpdateRfqStatusDto,
    @CurrentUser() user: Principal,
    @Audit() audit: AuditContext,
  ): Promise<RfqStatusResultDto> {
    return this.rfqs.updateStatus(id, body, { userId: user.userId, canOverride: user.permissions.has("rfqs.override_status") }, audit);
  }

  @ApiBearerAuth()
  @RequirePermissions("rfqs.read")
  @Post("admin/rfqs/:id/attachments/:attachmentId/download-url")
  @HttpCode(200)
  @ApiOkResponse({ type: AttachmentUrlDto })
  attachmentUrl(
    @Param("id", ParseUUIDPipe) id: string,
    @Param("attachmentId", ParseUUIDPipe) attachmentId: string,
    @Audit() audit: AuditContext,
  ): Promise<AttachmentUrlDto> {
    return this.rfqs.attachmentDownloadUrl(id, attachmentId, audit);
  }
}
