import { CartItem, Product, ProductCategory } from '../types';

export const STORE_WHATSAPP_NUMBER = '258875817598';
export const STORE_WHATSAPP_DISPLAY = '+258 87 581 7598';

export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
export const SKU_PATTERN = /^[A-Z0-9-]+$/;
export const ORDER_NUMBER_PATTERN = /^OAS-[0-9A-Z]+$/;
export const DATA_IMAGE_PATTERN = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/;

export const PRODUCT_LIMITS = {
  nameMin: 2,
  nameMax: 120,
  skuMin: 2,
  skuMax: 40,
  brandMin: 1,
  brandMax: 60,
  priceCentsMin: 100,
  priceCentsMax: 2000000000,
  stockMin: 0,
  stockMax: 100000,
  compatibilityMin: 2,
  compatibilityMax: 160,
  warrantyMin: 2,
  warrantyMax: 60,
  descriptionMin: 5,
  descriptionMax: 2000,
  imageUrlMin: 5,
  imageUrlMax: 400000,
  maxPhotos: 30,
} as const;

export const USER_LIMITS = {
  nameMin: 2,
  nameMax: 100,
  emailMin: 3,
  emailMax: 150,
  phoneMax: 30,
  documentIdMax: 20,
  cepMax: 20,
  streetMax: 140,
  numberMax: 20,
  complementMax: 80,
  cityMax: 80,
  stateMax: 30,
} as const;

export const MOZAMBIQUE_PROVINCES = [
  'Maputo Cidade',
  'Maputo Província',
  'Gaza',
  'Inhambane',
  'Sofala',
  'Manica',
  'Tete',
  'Zambézia',
  'Nampula',
  'Cabo Delgado',
  'Niassa',
] as const;

export const FREE_SHIPPING_THRESHOLD_MZN_CENTS = 2500000; // 25.000,00 MT
export const STANDARD_SHIPPING_MZN_CENTS = 50000; // 500,00 MT

export function formatMZN(cents: number): string {
  const formatted = new Intl.NumberFormat('pt-MZ', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
  return `${formatted} MT`;
}

export function sanitizeString(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

export function formatPhoneMZ(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  const local = digits.startsWith('258') ? digits.slice(3) : digits;
  const trimmed = local.slice(0, 9);
  if (trimmed.length === 0) return '';
  if (trimmed.length <= 2) return `+258 ${trimmed}`;
  if (trimmed.length <= 5) return `+258 ${trimmed.slice(0, 2)} ${trimmed.slice(2)}`;
  return `+258 ${trimmed.slice(0, 2)} ${trimmed.slice(2, 5)} ${trimmed.slice(5)}`;
}

export function isValidNuitOrBi(value: string): boolean {
  const cleaned = value.trim();
  if (cleaned.length < 5 || cleaned.length > 20) return false;
  return /^[A-Za-z0-9.\-/ ]+$/.test(cleaned);
}

export function formatCardNumber(raw: string): string {
  return raw
    .replace(/\D/g, '')
    .slice(0, 16)
    .replace(/(\d{4})(?=\d)/g, '$1 ');
}

export function detectCardBrand(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (/^4/.test(digits)) return 'Visa';
  if (/^(5[1-5]|2[2-7])/.test(digits)) return 'Mastercard';
  if (/^3[47]/.test(digits)) return 'Amex';
  return 'Cartão';
}

export function isValidLuhnCard(raw: string): boolean {
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 13 || digits.length > 19) return false;
  let sum = 0;
  let alternate = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = parseInt(digits[i], 10);
    if (alternate) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alternate = !alternate;
  }
  return sum % 10 === 0;
}

export function isValidCardExpiry(mmYy: string): boolean {
  const match = mmYy.match(/^(\d{2})\/(\d{2})$/);
  if (!match) return false;
  const month = parseInt(match[1], 10);
  const year = 2000 + parseInt(match[2], 10);
  if (month < 1 || month > 12) return false;
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  return year > currentYear || (year === currentYear && month >= currentMonth);
}

export async function compressImageToDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Selecione um arquivo de imagem válido (JPG, PNG ou WEBP).');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Não foi possível ler a imagem selecionada.'));
      el.src = objectUrl;
    });

    const maxWidth = 900;
    const maxHeight = 675;
    let width = img.naturalWidth || maxWidth;
    let height = img.naturalHeight || maxHeight;

    const ratio = Math.min(maxWidth / width, maxHeight / height, 1);
    width = Math.max(1, Math.round(width * ratio));
    height = Math.max(1, Math.round(height * ratio));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Erro ao processar imagem no navegador.');
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    for (const quality of [0.84, 0.72, 0.58, 0.45]) {
      const dataUrl = canvas.toDataURL('image/jpeg', quality);
      if (dataUrl.length <= 360000) {
        return dataUrl;
      }
    }

    throw new Error(
      'A imagem é muito pesada mesmo após compressão. Escolha uma foto menor ou use uma URL HTTPS.'
    );
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export interface ProductInput {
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
  images?: string[];
  featured: boolean;
}

export function validateProductInput(input: ProductInput): string | null {
  const name = input.name.trim();
  const sku = input.sku.trim().toUpperCase();
  const brand = input.brand.trim();
  const compatibility = input.compatibility.trim();
  const warranty = input.warranty.trim();
  const description = input.description.trim();
  const imageUrl = input.imageUrl.trim();

  if (name.length < PRODUCT_LIMITS.nameMin || name.length > PRODUCT_LIMITS.nameMax) {
    return `Nome do produto deve ter entre ${PRODUCT_LIMITS.nameMin} e ${PRODUCT_LIMITS.nameMax} caracteres.`;
  }
  if (
    sku.length < PRODUCT_LIMITS.skuMin ||
    sku.length > PRODUCT_LIMITS.skuMax ||
    !SKU_PATTERN.test(sku)
  ) {
    return 'Código SKU deve usar apenas letras maiúsculas, números e hífens (ex: OAS-PRO-900).';
  }
  if (brand.length < PRODUCT_LIMITS.brandMin || brand.length > PRODUCT_LIMITS.brandMax) {
    return `Marca deve ter entre ${PRODUCT_LIMITS.brandMin} e ${PRODUCT_LIMITS.brandMax} caracteres.`;
  }
  if (
    !Number.isInteger(input.priceCents) ||
    input.priceCents < PRODUCT_LIMITS.priceCentsMin ||
    input.priceCents > PRODUCT_LIMITS.priceCentsMax
  ) {
    return 'Preço inválido. Informe um valor em Meticais (ex: 15000,00).';
  }
  if (
    !Number.isInteger(input.stock) ||
    input.stock < PRODUCT_LIMITS.stockMin ||
    input.stock > PRODUCT_LIMITS.stockMax
  ) {
    return 'Estoque deve ser um número inteiro entre 0 e 100.000.';
  }
  if (
    compatibility.length < PRODUCT_LIMITS.compatibilityMin ||
    compatibility.length > PRODUCT_LIMITS.compatibilityMax
  ) {
    return 'Informe a compatibilidade ou protocolos suportados (2 a 160 caracteres).';
  }
  if (warranty.length < PRODUCT_LIMITS.warrantyMin || warranty.length > PRODUCT_LIMITS.warrantyMax) {
    return 'Informe o prazo de garantia (2 a 60 caracteres).';
  }
  if (
    description.length < PRODUCT_LIMITS.descriptionMin ||
    description.length > PRODUCT_LIMITS.descriptionMax
  ) {
    return 'A descrição técnica deve ter entre 5 e 2.000 caracteres.';
  }
  if (
    imageUrl.length < PRODUCT_LIMITS.imageUrlMin ||
    imageUrl.length > PRODUCT_LIMITS.imageUrlMax ||
    (!imageUrl.startsWith('/src/assets/images/') &&
      !imageUrl.startsWith('https://') &&
      !DATA_IMAGE_PATTERN.test(imageUrl))
  ) {
    return 'Envie uma imagem do seu dispositivo, informe uma URL HTTPS ou selecione uma foto padrão.';
  }
  if (input.images && input.images.length > PRODUCT_LIMITS.maxPhotos) {
    return `Limite máximo de ${PRODUCT_LIMITS.maxPhotos} fotos por produto.`;
  }
  if (input.images) {
    for (let i = 0; i < input.images.length; i++) {
      const img = input.images[i].trim();
      if (
        img.length < PRODUCT_LIMITS.imageUrlMin ||
        img.length > PRODUCT_LIMITS.imageUrlMax ||
        (!img.startsWith('/src/assets/images/') &&
          !img.startsWith('https://') &&
          !DATA_IMAGE_PATTERN.test(img))
      ) {
        return `A foto #${i + 1} possui formato ou tamanho inválido.`;
      }
    }
  }
  return null;
}

export const ORDER_STATUS_LABELS: Record<string, string> = {
  pending: 'Aguardando Confirmação',
  paid: 'Pagamento Aprovado',
  preparing: 'Em Separação',
  shipped: 'Enviado',
  delivered: 'Entregue',
  cancelled: 'Cancelado',
};

export const PROMO_VIDEO_LIMITS = {
  titleMin: 2,
  titleMax: 120,
  subtitleMax: 400,
  urlMax: 1000,
  maxBinaryBytes: 250 * 1024 * 1024, // 250 MB max video upload
  uploadChunkBytes: 5 * 1024 * 1024, // 5 MB per HTTP chunk
} as const;

const SUPPORTED_VIDEO_MIME_TYPES = new Set([
  'video/mp4',
  'video/webm',
  'video/quicktime',
]);

export function formatBytesMB(bytes: number): string {
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(1).replace('.', ',')} MB`;
}

export function validatePromoVideoFile(file: File): string {
  const normalizedType =
    file.type && SUPPORTED_VIDEO_MIME_TYPES.has(file.type)
      ? file.type
      : file.name.toLowerCase().endsWith('.webm')
        ? 'video/webm'
        : file.name.toLowerCase().endsWith('.mov')
          ? 'video/quicktime'
          : file.name.toLowerCase().endsWith('.mp4')
            ? 'video/mp4'
            : '';

  if (!normalizedType) {
    throw new Error('Selecione um arquivo de vídeo válido (MP4, WebM ou MOV).');
  }
  if (file.size <= 0) {
    throw new Error('O arquivo de vídeo está vazio.');
  }
  if (file.size > PROMO_VIDEO_LIMITS.maxBinaryBytes) {
    throw new Error(
      `O vídeo excede o limite de 250 MB (arquivo selecionado: ${formatBytesMB(file.size)}).`
    );
  }
  return normalizedType;
}

export function base64ToVideoBlobUrl(base64: string, mimeType: string): string {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType || 'video/mp4' });
  return URL.createObjectURL(blob);
}

export function parsePromoVideoUrl(
  rawUrl: string
): { kind: 'iframe' | 'video'; src: string } | null {
  const trimmed = rawUrl.trim();
  if (!trimmed.startsWith('https://')) return null;

  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();

    if (host === 'youtu.be') {
      const id = parsed.pathname.slice(1).split('/')[0];
      if (id) {
        return { kind: 'iframe', src: `https://www.youtube.com/embed/${id}?rel=0` };
      }
    }

    if (host === 'youtube.com' || host === 'm.youtube.com') {
      if (parsed.pathname.startsWith('/watch')) {
        const id = parsed.searchParams.get('v');
        if (id) {
          return { kind: 'iframe', src: `https://www.youtube.com/embed/${id}?rel=0` };
        }
      }
      if (parsed.pathname.startsWith('/shorts/')) {
        const id = parsed.pathname.split('/')[2];
        if (id) {
          return { kind: 'iframe', src: `https://www.youtube.com/embed/${id}?rel=0` };
        }
      }
      if (parsed.pathname.startsWith('/embed/')) {
        return { kind: 'iframe', src: trimmed };
      }
    }

    if (host === 'vimeo.com') {
      const id = parsed.pathname.slice(1).split('/')[0];
      if (id && /^\d+$/.test(id)) {
        return { kind: 'iframe', src: `https://player.vimeo.com/video/${id}` };
      }
    }

    return { kind: 'video', src: trimmed };
  } catch {
    return null;
  }
}

export function buildProductWhatsAppUrl(
  product: Product,
  quantity = 1,
  customerName?: string | null
): string {
  const qty = Math.max(1, Math.floor(quantity));
  const totalCents = product.priceCents * qty;
  const lines = [
    'Olá, *Oficina auto Scanner*! Tenho interesse neste produto:',
    `• Produto: ${product.name}`,
    `• Marca / Código: ${product.brand} (${product.sku})`,
    `• Quantidade: ${qty}`,
    `• Valor: ${formatMZN(totalCents)}`,
  ];
  if (customerName && customerName.trim()) {
    lines.push(`• Cliente: ${customerName.trim()}`);
  }
  lines.push('Gostaria de concluir a compra por aqui.');
  return `https://wa.me/${STORE_WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join('\n'))}`;
}

export function buildCartWhatsAppUrl(
  items: CartItem[],
  subtotalCents: number,
  customerName?: string | null
): string {
  const lines = ['Olá, *Oficina auto Scanner*! Gostaria de encomendar os seguintes itens:'];
  items.forEach(({ product, quantity }, idx) => {
    lines.push(
      `${idx + 1}. ${quantity}x ${product.name} (${product.sku}) — ${formatMZN(product.priceCents * quantity)}`
    );
  });
  lines.push(`• Total em Meticais: ${formatMZN(subtotalCents)}`);
  if (customerName && customerName.trim()) {
    lines.push(`• Cliente: ${customerName.trim()}`);
  }
  lines.push('Aguardo retorno para finalizar o pedido.');
  return `https://wa.me/${STORE_WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join('\n'))}`;
}

