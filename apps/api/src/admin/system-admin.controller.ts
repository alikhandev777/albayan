import { Controller, Delete, Get, HttpCode, Inject, Param, ParseUUIDPipe, Patch, Put } from "@nestjs/common";
import { ApiBearerAuth, ApiCreatedResponse, ApiNoContentResponse, ApiOkResponse, ApiTags } from "@nestjs/swagger";
import { Post } from "@nestjs/common";
import { RequirePermissions } from "../auth/auth.decorators";
import { Audit, CurrentUser, type AuditContext, type Principal } from "../common/request-context";
import { ApiZodBody, ApiZodQuery, ZBody, ZQuery } from "../common/zod";
import {
  AuditListDto,
  AuditQueryDto,
  ContentListDto,
  ContentRecordDto,
  CreateAdminUserDto,
  DashboardDto,
  MediaPageDto,
  MediaQueryDto,
  MediaRecordDto,
  MediaUsageDto,
  RoleListDto,
  RoleRecordDto,
  SettingListDto,
  SettingRecordDto,
  UpdateAdminUserDto,
  UpdateMediaDto,
  UpdateRolePermissionsDto,
  UpdateSettingDto,
  UpsertContentDto,
  UserPageDto,
  UserQueryDto,
  UserRecordDto,
} from "./admin.dto";
import { SystemAdminService } from "./system-admin.service";

@ApiTags("admin")
@ApiBearerAuth()
@Controller("api/v1/admin")
export class SystemAdminController {
  constructor(@Inject(SystemAdminService) private readonly svc: SystemAdminService) {}

  @Get("dashboard")
  @ApiOkResponse({ type: DashboardDto })
  dashboard(@CurrentUser() user: Principal): Promise<DashboardDto> {
    // Any authenticated admin may load it; each block is included only if the user holds the matching read permission.
    return this.svc.dashboard(user.permissions) as Promise<DashboardDto>;
  }

  // ---- media library
  @RequirePermissions("media.manage")
  @Get("media")
  @ApiZodQuery(MediaQueryDto)
  @ApiOkResponse({ type: MediaPageDto })
  listMedia(@ZQuery(MediaQueryDto) q: MediaQueryDto): Promise<MediaPageDto> {
    return this.svc.listMedia(q) as Promise<MediaPageDto>;
  }

  @RequirePermissions("media.manage")
  @Patch("media/:id")
  @ApiZodBody(UpdateMediaDto)
  @ApiOkResponse({ type: MediaRecordDto })
  updateMedia(@Param("id", ParseUUIDPipe) id: string, @ZBody(UpdateMediaDto) body: UpdateMediaDto, @Audit() a: AuditContext): Promise<MediaRecordDto> {
    return this.svc.updateMedia(id, body, a) as Promise<MediaRecordDto>;
  }

  @RequirePermissions("media.manage")
  @Get("media/:id/usage")
  @ApiOkResponse({ type: MediaUsageDto })
  mediaUsage(@Param("id", ParseUUIDPipe) id: string): Promise<MediaUsageDto> {
    return this.svc.mediaUsage(id);
  }

  @RequirePermissions("media.manage")
  @Delete("media/:id")
  @HttpCode(204)
  @ApiNoContentResponse()
  deleteMedia(@Param("id", ParseUUIDPipe) id: string, @Audit() a: AuditContext): Promise<void> {
    return this.svc.deleteMedia(id, a);
  }

  // ---- content & settings
  @RequirePermissions("content.manage")
  @Get("content")
  @ApiOkResponse({ type: ContentListDto })
  listContent(): Promise<ContentListDto> {
    return this.svc.listContent() as Promise<ContentListDto>;
  }

  @RequirePermissions("content.manage")
  @Put("content/:key")
  @ApiZodBody(UpsertContentDto)
  @ApiOkResponse({ type: ContentRecordDto })
  upsertContent(@Param("key") key: string, @ZBody(UpsertContentDto) body: UpsertContentDto, @CurrentUser() user: Principal, @Audit() a: AuditContext): Promise<ContentRecordDto> {
    return this.svc.upsertContent(key, body, user.userId, a) as Promise<ContentRecordDto>;
  }

  @RequirePermissions("settings.manage")
  @Get("settings")
  @ApiOkResponse({ type: SettingListDto })
  listSettings(): Promise<SettingListDto> {
    return this.svc.listSettings() as Promise<SettingListDto>;
  }

  @RequirePermissions("settings.manage")
  @Put("settings/:key")
  @ApiZodBody(UpdateSettingDto)
  @ApiOkResponse({ type: SettingRecordDto })
  updateSetting(@Param("key") key: string, @ZBody(UpdateSettingDto) body: UpdateSettingDto, @CurrentUser() user: Principal, @Audit() a: AuditContext): Promise<SettingRecordDto> {
    return this.svc.updateSetting(key, body.value, body.version, user.userId, a) as Promise<SettingRecordDto>;
  }

  // ---- users & roles
  @RequirePermissions("users.manage")
  @Get("users")
  @ApiZodQuery(UserQueryDto)
  @ApiOkResponse({ type: UserPageDto })
  listUsers(@ZQuery(UserQueryDto) q: UserQueryDto): Promise<UserPageDto> {
    return this.svc.listUsers(q) as Promise<UserPageDto>;
  }

  @RequirePermissions("users.manage")
  @Post("users")
  @ApiZodBody(CreateAdminUserDto)
  @ApiCreatedResponse({ type: UserRecordDto })
  createUser(@ZBody(CreateAdminUserDto) body: CreateAdminUserDto, @Audit() a: AuditContext): Promise<UserRecordDto> {
    return this.svc.createUser(body, a) as Promise<UserRecordDto>;
  }

  @RequirePermissions("users.manage")
  @Patch("users/:id")
  @ApiZodBody(UpdateAdminUserDto)
  @ApiOkResponse({ type: UserRecordDto })
  updateUser(@Param("id", ParseUUIDPipe) id: string, @ZBody(UpdateAdminUserDto) body: UpdateAdminUserDto, @CurrentUser() user: Principal, @Audit() a: AuditContext): Promise<UserRecordDto> {
    return this.svc.updateUser(id, body, user.userId, a) as Promise<UserRecordDto>;
  }

  @RequirePermissions("roles.manage")
  @Get("roles")
  @ApiOkResponse({ type: RoleListDto })
  listRoles(): Promise<RoleListDto> {
    return this.svc.listRoles() as Promise<RoleListDto>;
  }

  @RequirePermissions("roles.manage")
  @Put("roles/:id/permissions")
  @ApiZodBody(UpdateRolePermissionsDto)
  @ApiOkResponse({ type: RoleRecordDto })
  updateRolePermissions(@Param("id", ParseUUIDPipe) id: string, @ZBody(UpdateRolePermissionsDto) body: UpdateRolePermissionsDto, @Audit() a: AuditContext): Promise<RoleRecordDto> {
    return this.svc.updateRolePermissions(id, body, a) as Promise<RoleRecordDto>;
  }

  // ---- audit log
  @RequirePermissions("audit.read")
  @Get("audit-logs")
  @ApiZodQuery(AuditQueryDto)
  @ApiOkResponse({ type: AuditListDto })
  audit(@ZQuery(AuditQueryDto) q: AuditQueryDto): Promise<AuditListDto> {
    return this.svc.listAudit(q) as Promise<AuditListDto>;
  }
}
