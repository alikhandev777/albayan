import { Controller, Delete, Get, Headers, HttpCode, Inject, Param, ParseUUIDPipe, Patch, Post, Put, Res } from "@nestjs/common";
import { ApiBearerAuth, ApiCreatedResponse, ApiHeader, ApiNoContentResponse, ApiOkResponse, ApiTags } from "@nestjs/swagger";
import type { FastifyReply } from "fastify";
import { RequireAny, RequirePermissions } from "../auth/auth.decorators";
import { assertIdempotencyKey } from "../common/idempotency.service";
import { Audit, type AuditContext } from "../common/request-context";
import { ApiZodBody, ApiZodQuery, ZBody, ZQuery } from "../common/zod";
import {
  AdminPageQueryDto,
  AdminProductListQueryDto,
  BrandPageDto,
  BrandRecordDto,
  CategoryPageDto,
  CategoryRecordDto,
  CreateBrandDto,
  CreateCategoryDto,
  CreateDocumentDto,
  CreateFurnitureDto,
  CreateProductDto,
  CreateProjectDto,
  CreateVariantDto,
  DocumentRecordDto,
  FurniturePageDto,
  FurnitureRecordDto,
  OkDto,
  ProductDetailAdminDto,
  ProductPageDto,
  ProductSavedDto,
  ProjectDetailAdminDto,
  ProjectPageDto,
  ProjectRecordDto,
  SetProductMediaDto,
  SetProjectMediaDto,
  UpdateBrandDto,
  UpdateCategoryDto,
  UpdateDocumentDto,
  UpdateFurnitureDto,
  UpdateProductDto,
  UpdateProjectDto,
  UpdateVariantDto,
  VariantRecordDto,
} from "./admin.dto";
import { CatalogueAdminService } from "./catalogue-admin.service";

const IDEMPOTENCY = { name: "Idempotency-Key", required: true, description: "Client-generated UUID created once per form. A retried request returns the first result." } as const;

@ApiTags("admin")
@ApiBearerAuth()
@Controller("api/v1/admin")
export class CatalogueAdminController {
  constructor(@Inject(CatalogueAdminService) private readonly svc: CatalogueAdminService) {}

  // ---------------- brands ----------------
  @RequireAny("brands.manage", "products.read")
  @Get("brands")
  @ApiZodQuery(AdminPageQueryDto)
  @ApiOkResponse({ type: BrandPageDto })
  listBrands(@ZQuery(AdminPageQueryDto) q: AdminPageQueryDto): Promise<BrandPageDto> {
    return this.svc.listBrands(q) as Promise<BrandPageDto>;
  }

  @RequireAny("brands.manage", "products.read")
  @Get("brands/:id")
  @ApiOkResponse({ type: BrandRecordDto })
  getBrand(@Param("id", ParseUUIDPipe) id: string): Promise<BrandRecordDto> {
    return this.svc.getBrand(id) as Promise<BrandRecordDto>;
  }

  @RequirePermissions("brands.manage")
  @Post("brands")
  @ApiZodBody(CreateBrandDto)
  @ApiCreatedResponse({ type: BrandRecordDto })
  createBrand(@ZBody(CreateBrandDto) body: CreateBrandDto, @Audit() a: AuditContext): Promise<BrandRecordDto> {
    return this.svc.createBrand(body, a) as Promise<BrandRecordDto>;
  }

  @RequirePermissions("brands.manage")
  @Patch("brands/:id")
  @ApiZodBody(UpdateBrandDto)
  @ApiOkResponse({ type: BrandRecordDto })
  updateBrand(@Param("id", ParseUUIDPipe) id: string, @ZBody(UpdateBrandDto) body: UpdateBrandDto, @Audit() a: AuditContext): Promise<BrandRecordDto> {
    return this.svc.updateBrand(id, body, a) as Promise<BrandRecordDto>;
  }

  @RequirePermissions("brands.manage")
  @Delete("brands/:id")
  @HttpCode(204)
  @ApiNoContentResponse()
  deleteBrand(@Param("id", ParseUUIDPipe) id: string, @Audit() a: AuditContext): Promise<void> {
    return this.svc.deleteBrand(id, a);
  }

  // ---------------- categories ----------------
  @RequireAny("categories.manage", "products.read")
  @Get("categories")
  @ApiZodQuery(AdminPageQueryDto)
  @ApiOkResponse({ type: CategoryPageDto })
  listCategories(@ZQuery(AdminPageQueryDto) q: AdminPageQueryDto): Promise<CategoryPageDto> {
    return this.svc.listCategories(q) as Promise<CategoryPageDto>;
  }

  @RequireAny("categories.manage", "products.read")
  @Get("categories/:id")
  @ApiOkResponse({ type: CategoryRecordDto })
  getCategory(@Param("id", ParseUUIDPipe) id: string): Promise<CategoryRecordDto> {
    return this.svc.getCategory(id) as Promise<CategoryRecordDto>;
  }

  @RequirePermissions("categories.manage")
  @Post("categories")
  @ApiZodBody(CreateCategoryDto)
  @ApiCreatedResponse({ type: CategoryRecordDto })
  createCategory(@ZBody(CreateCategoryDto) body: CreateCategoryDto, @Audit() a: AuditContext): Promise<CategoryRecordDto> {
    return this.svc.createCategory(body, a) as Promise<CategoryRecordDto>;
  }

  @RequirePermissions("categories.manage")
  @Patch("categories/:id")
  @ApiZodBody(UpdateCategoryDto)
  @ApiOkResponse({ type: CategoryRecordDto })
  updateCategory(@Param("id", ParseUUIDPipe) id: string, @ZBody(UpdateCategoryDto) body: UpdateCategoryDto, @Audit() a: AuditContext): Promise<CategoryRecordDto> {
    return this.svc.updateCategory(id, body, a) as Promise<CategoryRecordDto>;
  }

  @RequirePermissions("categories.manage")
  @Delete("categories/:id")
  @HttpCode(204)
  @ApiNoContentResponse()
  deleteCategory(@Param("id", ParseUUIDPipe) id: string, @Audit() a: AuditContext): Promise<void> {
    return this.svc.deleteCategory(id, a);
  }

  // ---------------- products ----------------
  @RequirePermissions("products.read")
  @Get("products")
  @ApiZodQuery(AdminProductListQueryDto)
  @ApiOkResponse({ type: ProductPageDto })
  listProducts(@ZQuery(AdminProductListQueryDto) q: AdminProductListQueryDto): Promise<ProductPageDto> {
    return this.svc.listProducts(q) as Promise<ProductPageDto>;
  }

  @RequirePermissions("products.read")
  @Get("products/:id")
  @ApiOkResponse({ type: ProductDetailAdminDto })
  getProduct(@Param("id", ParseUUIDPipe) id: string): Promise<ProductDetailAdminDto> {
    return this.svc.getProduct(id) as Promise<ProductDetailAdminDto>;
  }

  @RequirePermissions("products.create")
  @Post("products")
  @ApiHeader(IDEMPOTENCY)
  @ApiZodBody(CreateProductDto)
  @ApiCreatedResponse({ type: ProductSavedDto })
  async createProduct(
    @ZBody(CreateProductDto) body: CreateProductDto,
    @Headers("idempotency-key") key: string | undefined,
    @Audit() a: AuditContext,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<ProductSavedDto> {
    const r = await this.svc.createProduct(body, a, assertIdempotencyKey(key));
    void reply.status(r.status);
    if (r.replayed) void reply.header("idempotent-replay", "true");
    return r.body as ProductSavedDto;
  }

  @RequirePermissions("products.update")
  @Patch("products/:id")
  @ApiZodBody(UpdateProductDto)
  @ApiOkResponse({ type: ProductSavedDto })
  updateProduct(@Param("id", ParseUUIDPipe) id: string, @ZBody(UpdateProductDto) body: UpdateProductDto, @Audit() a: AuditContext): Promise<ProductSavedDto> {
    return this.svc.updateProduct(id, body, a) as Promise<ProductSavedDto>;
  }

  @RequirePermissions("products.delete")
  @Delete("products/:id")
  @HttpCode(204)
  @ApiNoContentResponse()
  deleteProduct(@Param("id", ParseUUIDPipe) id: string, @Audit() a: AuditContext): Promise<void> {
    return this.svc.deleteProduct(id, a);
  }

  @RequirePermissions("products.update")
  @Post("products/:id/variants")
  @ApiZodBody(CreateVariantDto)
  @ApiCreatedResponse({ type: VariantRecordDto })
  createVariant(@Param("id", ParseUUIDPipe) id: string, @ZBody(CreateVariantDto) body: CreateVariantDto, @Audit() a: AuditContext): Promise<VariantRecordDto> {
    return this.svc.createVariant(id, body, a) as Promise<VariantRecordDto>;
  }

  @RequirePermissions("products.update")
  @Patch("variants/:id")
  @ApiZodBody(UpdateVariantDto)
  @ApiOkResponse({ type: VariantRecordDto })
  updateVariant(@Param("id", ParseUUIDPipe) id: string, @ZBody(UpdateVariantDto) body: UpdateVariantDto, @Audit() a: AuditContext): Promise<VariantRecordDto> {
    return this.svc.updateVariant(id, body, a) as Promise<VariantRecordDto>;
  }

  @RequirePermissions("products.update")
  @Delete("variants/:id")
  @HttpCode(204)
  @ApiNoContentResponse()
  deleteVariant(@Param("id", ParseUUIDPipe) id: string, @Audit() a: AuditContext): Promise<void> {
    return this.svc.deleteVariant(id, a);
  }

  @RequirePermissions("products.update")
  @Put("products/:id/media")
  @ApiZodBody(SetProductMediaDto)
  @ApiOkResponse({ type: OkDto })
  setProductMedia(@Param("id", ParseUUIDPipe) id: string, @ZBody(SetProductMediaDto) body: SetProductMediaDto, @Audit() a: AuditContext): Promise<OkDto> {
    return this.svc.setProductMedia(id, body, a);
  }

  @RequirePermissions("products.update")
  @Post("products/:id/documents")
  @ApiZodBody(CreateDocumentDto)
  @ApiCreatedResponse({ type: DocumentRecordDto })
  createDocument(@Param("id", ParseUUIDPipe) id: string, @ZBody(CreateDocumentDto) body: CreateDocumentDto, @Audit() a: AuditContext): Promise<DocumentRecordDto> {
    return this.svc.createDocument(id, body, a) as Promise<DocumentRecordDto>;
  }

  @RequirePermissions("products.update")
  @Patch("documents/:id")
  @ApiZodBody(UpdateDocumentDto)
  @ApiOkResponse({ type: DocumentRecordDto })
  updateDocument(@Param("id", ParseUUIDPipe) id: string, @ZBody(UpdateDocumentDto) body: UpdateDocumentDto, @Audit() a: AuditContext): Promise<DocumentRecordDto> {
    return this.svc.updateDocument(id, body, a) as Promise<DocumentRecordDto>;
  }

  @RequirePermissions("products.update")
  @Delete("documents/:id")
  @HttpCode(204)
  @ApiNoContentResponse()
  deleteDocument(@Param("id", ParseUUIDPipe) id: string, @Audit() a: AuditContext): Promise<void> {
    return this.svc.deleteDocument(id, a);
  }

  // ---------------- furniture categories ----------------
  @RequirePermissions("categories.manage")
  @Get("furniture-categories")
  @ApiZodQuery(AdminPageQueryDto)
  @ApiOkResponse({ type: FurniturePageDto })
  listFurniture(@ZQuery(AdminPageQueryDto) q: AdminPageQueryDto): Promise<FurniturePageDto> {
    return this.svc.listFurniture(q) as Promise<FurniturePageDto>;
  }

  @RequirePermissions("categories.manage")
  @Get("furniture-categories/:id")
  @ApiOkResponse({ type: FurnitureRecordDto })
  getFurniture(@Param("id", ParseUUIDPipe) id: string): Promise<FurnitureRecordDto> {
    return this.svc.getFurniture(id) as Promise<FurnitureRecordDto>;
  }

  @RequirePermissions("categories.manage")
  @Post("furniture-categories")
  @ApiZodBody(CreateFurnitureDto)
  @ApiCreatedResponse({ type: FurnitureRecordDto })
  createFurniture(@ZBody(CreateFurnitureDto) body: CreateFurnitureDto, @Audit() a: AuditContext): Promise<FurnitureRecordDto> {
    return this.svc.createFurniture(body, a) as Promise<FurnitureRecordDto>;
  }

  @RequirePermissions("categories.manage")
  @Patch("furniture-categories/:id")
  @ApiZodBody(UpdateFurnitureDto)
  @ApiOkResponse({ type: FurnitureRecordDto })
  updateFurniture(@Param("id", ParseUUIDPipe) id: string, @ZBody(UpdateFurnitureDto) body: UpdateFurnitureDto, @Audit() a: AuditContext): Promise<FurnitureRecordDto> {
    return this.svc.updateFurniture(id, body, a) as Promise<FurnitureRecordDto>;
  }

  @RequirePermissions("categories.manage")
  @Delete("furniture-categories/:id")
  @HttpCode(204)
  @ApiNoContentResponse()
  deleteFurniture(@Param("id", ParseUUIDPipe) id: string, @Audit() a: AuditContext): Promise<void> {
    return this.svc.deleteFurniture(id, a);
  }

  // ---------------- projects ----------------
  @RequirePermissions("projects.manage")
  @Get("projects")
  @ApiZodQuery(AdminPageQueryDto)
  @ApiOkResponse({ type: ProjectPageDto })
  listProjects(@ZQuery(AdminPageQueryDto) q: AdminPageQueryDto): Promise<ProjectPageDto> {
    return this.svc.listProjects(q) as Promise<ProjectPageDto>;
  }

  @RequirePermissions("projects.manage")
  @Get("projects/:id")
  @ApiOkResponse({ type: ProjectDetailAdminDto })
  getProject(@Param("id", ParseUUIDPipe) id: string): Promise<ProjectDetailAdminDto> {
    return this.svc.getProject(id) as Promise<ProjectDetailAdminDto>;
  }

  @RequirePermissions("projects.manage")
  @Post("projects")
  @ApiHeader(IDEMPOTENCY)
  @ApiZodBody(CreateProjectDto)
  @ApiCreatedResponse({ type: ProjectRecordDto })
  async createProject(
    @ZBody(CreateProjectDto) body: CreateProjectDto,
    @Headers("idempotency-key") key: string | undefined,
    @Audit() a: AuditContext,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<ProjectRecordDto> {
    const r = await this.svc.createProject(body, a, assertIdempotencyKey(key));
    void reply.status(r.status);
    if (r.replayed) void reply.header("idempotent-replay", "true");
    return r.body as ProjectRecordDto;
  }

  @RequirePermissions("projects.manage")
  @Patch("projects/:id")
  @ApiZodBody(UpdateProjectDto)
  @ApiOkResponse({ type: ProjectRecordDto })
  updateProject(@Param("id", ParseUUIDPipe) id: string, @ZBody(UpdateProjectDto) body: UpdateProjectDto, @Audit() a: AuditContext): Promise<ProjectRecordDto> {
    return this.svc.updateProject(id, body, a) as Promise<ProjectRecordDto>;
  }

  @RequirePermissions("projects.manage")
  @Put("projects/:id/media")
  @ApiZodBody(SetProjectMediaDto)
  @ApiOkResponse({ type: OkDto })
  setProjectMedia(@Param("id", ParseUUIDPipe) id: string, @ZBody(SetProjectMediaDto) body: SetProjectMediaDto, @Audit() a: AuditContext): Promise<OkDto> {
    return this.svc.setProjectMedia(id, body, a);
  }

  @RequirePermissions("projects.manage")
  @Delete("projects/:id")
  @HttpCode(204)
  @ApiNoContentResponse()
  deleteProject(@Param("id", ParseUUIDPipe) id: string, @Audit() a: AuditContext): Promise<void> {
    return this.svc.deleteProject(id, a);
  }
}
