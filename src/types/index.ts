export type ProductCategory = 'scanner' | 'part';

export interface Product {
  id: string;
  name: string;
  sku: string;
  category: ProductCategory;
  brand: string;
  priceCents: number;
  stock: number;
  compatibility: string;
  warranty: string;
  description: string;
  imageUrl: string;
  featured: boolean;
  photoCount?: number;
  createdBy: string;
  lastOrderId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ProductPhoto {
  id: string;
  productId: string;
  imageUrl: string;
  position: number;
  createdBy: string;
  createdAt?: unknown;
}

export type UserRole = 'customer' | 'admin';

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  phone?: string;
  documentId?: string;
  addressCep?: string;
  addressStreet?: string;
  addressNumber?: string;
  addressComplement?: string;
  addressCity?: string;
  addressState?: string;
  role: UserRole;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type PaymentMethod = 'mpesa' | 'emola' | 'credit_card' | 'bank_transfer';

export type OrderStatus =
  | 'pending'
  | 'paid'
  | 'preparing'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  customerDocument: string;
  addressCep?: string;
  addressStreet: string;
  addressNumber: string;
  addressComplement?: string;
  addressCity: string;
  addressState: string;
  paymentMethod: PaymentMethod;
  paymentSummary: string;
  itemCount: number;
  subtotalCents: number;
  discountCents: number;
  shippingCents: number;
  totalCents: number;
  status: OrderStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OrderItem {
  id: string;
  orderId: string;
  userId: string;
  productId: string;
  name: string;
  sku: string;
  category: ProductCategory;
  imageUrl: string;
  unitPriceCents: number;
  quantity: number;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface AdditionalAdminEntry {
  email: string;
  name: string;
}

export interface AdminConfig {
  primaryAdminEmail: string;
  secondAdminEmail: string;
  secondAdminName: string;
  additionalAdminEmails?: string[];
  additionalAdmins?: AdditionalAdminEntry[];
  updatedBy?: string;
  updatedAt?: unknown;
}

export type PromoVideoSourceType = 'upload' | 'url';

export interface PromoVideo {
  title: string;
  subtitle: string;
  sourceType: PromoVideoSourceType;
  videoUrl: string;
  mimeType: string;
  chunkCount: number;
  updatedBy?: string;
  updatedAt?: unknown;
}

export interface PromoVideoChunk {
  mediaId: string;
  index: number;
  data: string;
  updatedBy?: string;
  updatedAt?: unknown;
}


