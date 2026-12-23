import { Controller, Get, HttpCode, Inject, Param, Post } from "@nestjs/common";
import { ApiCreatedResponse, ApiOkResponse, ApiTags } from "@nestjs/swagger";
import { normalizePhone } from "@albayan/validation";
import { Public, RateLimit } from "../auth/auth.decorators";
import { unprocessable } from "../common/errors";
import { ApiZodBody, ApiZodQuery, ZBody, ZQuery } from "../common/zod";
import {
  BrandDetailDto,
  BrandListDto,
  CategoryDetailDto,
  CategoryListDto,
  CategoryListQueryDto,
  ContactEnquiryDto,
  ContactEnquiryResultDto,
  ContentQueryDto,
  ContentResponseDto,
  FurnitureDetailDto,
  FurnitureListDto,
  ProductDetailDto,
  ProductFacetsDto,
  ProductListQueryDto,
  ProductListResponseDto,
  ProjectDetailDto,
  ProjectListDto,
  ProjectListQueryDto,
  PublicSettingsDto,
  SitemapDto,
} from "./public.dto";
import { PublicCatalogueService } from "./public-catalogue.service";

/** Everything here is anonymous, read-only and returns published data only. */
@ApiTags("public")
@Public()
@RateLimit("public-read")
@Controller("api/v1")
export class PublicCatalogueController {
  constructor(@Inject(PublicCatalogueService) private readonly catalogue: PublicCatalogueService) {}

  @RateLimit("search")
  @Get("products")
  @ApiZodQuery(ProductListQueryDto)
  @ApiOkResponse({ type: ProductListResponseDto })
  products(@ZQuery(ProductListQueryDto) q: ProductListQueryDto): Promise<ProductListResponseDto> {
    return this.catalogue.listProducts(q) as Promise<ProductListResponseDto>;
  }

  @RateLimit("search")
  @Get("products/facets")
  @ApiZodQuery(ProductListQueryDto)
  @ApiOkResponse({ type: ProductFacetsDto })
  facets(@ZQuery(ProductListQueryDto) q: ProductListQueryDto): Promise<ProductFacetsDto> {
    return this.catalogue.productFacets(q);
  }

  @Get("products/:slug")
  @ApiOkResponse({ type: ProductDetailDto })
  product(@Param("slug") slug: string): Promise<ProductDetailDto> {
    return this.catalogue.getProduct(slug) as Promise<ProductDetailDto>;
  }

  @Get("brands")
  @ApiOkResponse({ type: BrandListDto })
  brands(): Promise<BrandListDto> {
    return this.catalogue.listBrands() as Promise<BrandListDto>;
  }

  @Get("brands/:slug")
  @ApiOkResponse({ type: BrandDetailDto })
  brand(@Param("slug") slug: string): Promise<BrandDetailDto> {
    return this.catalogue.getBrand(slug) as Promise<BrandDetailDto>;
  }

  @Get("categories")
  @ApiZodQuery(CategoryListQueryDto)
  @ApiOkResponse({ type: CategoryListDto })
  categories(@ZQuery(CategoryListQueryDto) q: CategoryListQueryDto): Promise<CategoryListDto> {
    return this.catalogue.listCategories(q.includeEmpty) as Promise<CategoryListDto>;
  }

  @Get("categories/:slug")
  @ApiOkResponse({ type: CategoryDetailDto })
  category(@Param("slug") slug: string): Promise<CategoryDetailDto> {
    return this.catalogue.getCategory(slug) as Promise<CategoryDetailDto>;
  }

  @Get("furniture")
  @ApiOkResponse({ type: FurnitureListDto })
  furniture(): Promise<FurnitureListDto> {
    return this.catalogue.listFurniture() as Promise<FurnitureListDto>;
  }

  @Get("furniture/:slug")
  @ApiOkResponse({ type: FurnitureDetailDto })
  furnitureOne(@Param("slug") slug: string): Promise<FurnitureDetailDto> {
    return this.catalogue.getFurniture(slug) as Promise<FurnitureDetailDto>;
  }

  @Get("projects")
  @ApiZodQuery(ProjectListQueryDto)
  @ApiOkResponse({ type: ProjectListDto })
  projects(@ZQuery(ProjectListQueryDto) q: ProjectListQueryDto): Promise<ProjectListDto> {
    return this.catalogue.listProjects(q) as Promise<ProjectListDto>;
  }

  @Get("projects/:slug")
  @ApiOkResponse({ type: ProjectDetailDto })
  project(@Param("slug") slug: string): Promise<ProjectDetailDto> {
    return this.catalogue.getProject(slug) as Promise<ProjectDetailDto>;
  }

  @Get("content")
  @ApiZodQuery(ContentQueryDto)
  @ApiOkResponse({ type: ContentResponseDto })
  content(@ZQuery(ContentQueryDto) q: ContentQueryDto): Promise<ContentResponseDto> {
    return this.catalogue.getContent(q.keys as unknown as string[]) as Promise<ContentResponseDto>;
  }

  @Get("settings/public")
  @ApiOkResponse({ type: PublicSettingsDto })
  settings(): Promise<PublicSettingsDto> {
    return this.catalogue.publicSettings() as Promise<PublicSettingsDto>;
  }

  @Get("sitemap-data")
  @ApiOkResponse({ type: SitemapDto })
  sitemap(): Promise<SitemapDto> {
    return this.catalogue.sitemap();
  }

  @RateLimit("contact")
  @Post("contact")
  @HttpCode(201)
  @ApiZodBody(ContactEnquiryDto)
  @ApiCreatedResponse({ type: ContactEnquiryResultDto })
  async contact(@ZBody(ContactEnquiryDto) body: ContactEnquiryDto): Promise<ContactEnquiryResultDto> {
    const res = await this.catalogue.createContactEnquiry(body, normalizePhone);
    if (res.invalidPhone) throw unprocessable("VALIDATION_FAILED", "Enter a valid phone number.", { issues: [{ path: "phone", message: "Enter a valid phone number.", code: "custom" }] });
    return { received: true };
  }
}
