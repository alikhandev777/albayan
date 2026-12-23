import { Controller, HttpCode, Inject, Param, ParseUUIDPipe, Post } from "@nestjs/common";
import { ApiBearerAuth, ApiCreatedResponse, ApiOkResponse, ApiTags } from "@nestjs/swagger";
import { Public, RateLimit, RequirePermissions } from "../auth/auth.decorators";
import { CurrentUser, type Principal } from "../common/request-context";
import { ApiZodBody, ZBody } from "../common/zod";
import {
  AuthorizeMediaUploadDto,
  AuthorizeUploadDto,
  AuthorizeUploadResponseDto,
  FinalizeUploadDto,
  FinalizeUploadResponseDto,
} from "./uploads.dto";
import { UploadsService } from "./uploads.service";

@ApiTags("uploads")
@Controller("api/v1")
export class UploadsController {
  constructor(@Inject(UploadsService) private readonly uploads: UploadsService) {}

  /** Anonymous customers attach private files to a quotation request. */
  @Public()
  @RateLimit("upload-authorize")
  @Post("uploads/authorize")
  @ApiZodBody(AuthorizeUploadDto)
  @ApiCreatedResponse({ type: AuthorizeUploadResponseDto })
  authorize(@ZBody(AuthorizeUploadDto) body: AuthorizeUploadDto): Promise<AuthorizeUploadResponseDto> {
    return this.uploads.authorize(body, "PRIVATE", { adminUserId: null });
  }

  @Public()
  @RateLimit("upload-authorize")
  @Post("uploads/:id/finalize")
  @ApiZodBody(FinalizeUploadDto)
  @HttpCode(200)
  @ApiOkResponse({ type: FinalizeUploadResponseDto })
  finalize(@Param("id", ParseUUIDPipe) id: string, @ZBody(FinalizeUploadDto) body: FinalizeUploadDto): Promise<FinalizeUploadResponseDto> {
    return this.uploads.finalize(id, body.uploadToken, { adminUserId: null });
  }

  /** Admin media library uploads (public visibility, served through the CDN). */
  @ApiBearerAuth()
  @RequirePermissions("media.manage")
  @Post("admin/media/uploads/authorize")
  @ApiZodBody(AuthorizeMediaUploadDto)
  @ApiCreatedResponse({ type: AuthorizeUploadResponseDto })
  authorizeMedia(@ZBody(AuthorizeMediaUploadDto) body: AuthorizeMediaUploadDto, @CurrentUser() user: Principal): Promise<AuthorizeUploadResponseDto> {
    return this.uploads.authorize({ ...body, purpose: "MEDIA" }, "PUBLIC", { adminUserId: user.userId });
  }

  @ApiBearerAuth()
  @RequirePermissions("media.manage")
  @Post("admin/media/uploads/:id/finalize")
  @ApiZodBody(FinalizeUploadDto)
  @HttpCode(200)
  @ApiOkResponse({ type: FinalizeUploadResponseDto })
  finalizeMedia(@Param("id", ParseUUIDPipe) id: string, @ZBody(FinalizeUploadDto) body: FinalizeUploadDto, @CurrentUser() user: Principal): Promise<FinalizeUploadResponseDto> {
    return this.uploads.finalize(id, body.uploadToken, { adminUserId: user.userId });
  }
}
