// ============================================================================
// PRODUCT TYPES
// ============================================================================ 

export type ProductStatus = "active" | "out_of_stock" | "discontinued" | "draft";
export type ProductPublishFilter = "published" | "unpublished";
export type ProductStockFilter = "in_stock" | "out_of_stock";

export type KitCategory = "starter" | "professional" | "enterprise" | "accessory";

export type ProductSpecification = {
  sensors: {
    light: boolean;
    humidity: boolean;
    temperature: boolean;
    soil_moisture: boolean;
    [key: string]: boolean;
  };
  relays: {
    relay_1: string | null;
    relay_2: string | null;
    relay_3: string | null;
    relay_4: string | null;
    [key: string]: string | null;
  };
  category?: KitCategory;
  [key: string]: any;
};

// Represents the schema exactly as it comes from the real backend API.
export interface Product {
    id: string;
    sku: string;
    name: string;
    description: string;
    price: string | number;
    stock_quantity: number;
    specs_config: ProductSpecification;
    image_url: string;
    is_published: boolean;
    created_at: string;
}

// Map the old DashboardProduct exactly to Product to fix types.
export type DashboardProduct = Product;

export interface ProductFilter {
  search: string;
  publishState: "all" | ProductPublishFilter;
  stockLevel: "all" | ProductStockFilter;
  priceRange: [number, number] | null;
}

export interface BulkAction {
  type: "update_status" | "update_price" | "delete";
  payload?: {
    status?: ProductStatus;
    priceAdjustment?: number; // Percentage or fixed amount
    adjustmentType?: "percentage" | "fixed";
  };
}

// ============================================================================ 
// STATUS DISPLAY CONFIG
// ============================================================================ 
export const productStatusConfig: Record<
  string,
  { label: string; color: string; bgColor: string }
> = {
  active: {
    label: "Active",
    color: "text-emerald-700",
    bgColor: "bg-emerald-100",
  },
  out_of_stock: {
    label: "Out of Stock",
    color: "text-amber-700",
    bgColor: "bg-amber-100",
  },
  discontinued: {
    label: "Discontinued",
    color: "text-red-700",
    bgColor: "bg-red-100",
  },
  draft: {
    label: "Draft",
    color: "text-slate-600",
    bgColor: "bg-slate-100",
  },
};

// ============================================================================ 
// CATEGORY DISPLAY CONFIG
// ============================================================================ 
export const categoryConfig: Record<
  string,
  { label: string; color: string; bgColor: string }
> = {
  starter: { label: "Starter Kit", color: "text-blue-600", bgColor: "bg-blue-50" },
  professional: { label: "Professional", color: "text-orchid-main", bgColor: "bg-orchid-main/5" },
  enterprise: { label: "Enterprise", color: "text-purple-600", bgColor: "bg-purple-50" },
  accessory: { label: "Accessory", color: "text-slate-600", bgColor: "bg-slate-50" },
};

// ============================================================================ 
// SORTING CONFIG
// ============================================================================ 
export type SortOrder = "asc" | "desc";
export type SortField = "name" | "stock" | "price" | "createdAt";
export type CategorySortField = "name" | "productCount" | "createdAt";

export interface Category {
  id: string;
  slug: string;
  name: string;
  description: string;
  productCount: number;
  status: "active" | "inactive";
  imageUrl: string;
  createdAt: string;
  updatedAt: string;
}

// Serializable product type that can be passed from Server to Client Components
// Does not contain functions like LucideIcon
export interface SerializableProduct {
  id: string;
  name: string;
  subtitle?: string;
  price: number;
  originalPrice?: number;
  description: string;
  longDescription?: string;
  image: string;
  features?: string[];
  badge?: string;
  stock?: number;
  gallery?: string[];
  rating?: number;
  reviews?: number;
  specifications?:
    | Record<string, string>
    | Array<{ label: string; value: string }>;
  components?: string[];
  category?: string;
  inStock?: boolean;
  iconName?: string; // For icon mapping in client components
}

export interface CreateProductInput {
  sku: string;
  name: string;
  description?: string;
  price: number;
  stock_quantity?: number;
  specs_config?: Record<string, any>;
  image_url?: string;
  is_published?: boolean;
}

export interface UpdateProductInput {
  sku?: string;
  name?: string;
  description?: string;
  price?: number;
  stock_quantity?: number;
  specs_config?: Record<string, any>;
  image_url?: string;
  is_published?: boolean;
}

// API Response types
export interface ProductListResponse {
  data: Product[];
  meta?: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface ProductDetailResponse {
  data: Product;
}
