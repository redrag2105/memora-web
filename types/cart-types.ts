export interface ApiResponse<T> {
  data: T;
  message?: string;
  success?: boolean;
}

export interface CartItem {
  id: string;
  productId: string;
  quantity: number;
  name?: string;
  price?: number;
}

export interface Cart {
  id: string;
  items: CartItem[];
}
