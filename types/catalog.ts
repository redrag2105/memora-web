/** Backend catalog DTOs (GET /api/v1/products). */

export type CatalogMaterial = {
  id: string;
  name: string;
  purity: string;
  color: string;
  currentPricePerGram: number;
  renderConfig: string;
};

export type CatalogGemstone = {
  id: string;
  type: string;
  carat: number;
  cut: string;
  color: string;
  clarity: string;
  certificationCode: string;
  price: number;
  isAvailable: boolean;
  renderConfig: string;
};

export type CatalogProduct = {
  id: string;
  name: string;
  description: string;
  baseMaterialId: string;
  basePrice: number;
  thumbnailUrl: string;
  model3dUrl: string;
  availableMaterials?: CatalogMaterial[] | null;
  availableGemstones?: CatalogGemstone[] | null;
};

export type CatalogProductsPage = {
  products: CatalogProduct[];
  total: number;
  page: number;
  limit: number;
};

export type ApiSuccessResponse<T> = {
  statusCode: number;
  message: string;
  data: T;
};

export type ListProductsParams = {
  page?: number;
  limit?: number;
  materialId?: string;
  maxPrice?: number;
  search?: string;
};
