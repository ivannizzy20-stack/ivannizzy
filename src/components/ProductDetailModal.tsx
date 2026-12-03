import React, { useEffect, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  MessageCircle,
  Minus,
  Plus,
  ShieldCheck,
  Truck,
  X,
} from 'lucide-react';
import { Product } from '../types';
import {
  FREE_SHIPPING_THRESHOLD_MZN_CENTS,
  buildProductWhatsAppUrl,
  formatMZN,
} from '../lib/validation';
import { useStore } from '../context/StoreContext';
import { ResilientImage } from './ResilientImage';

interface ProductDetailModalProps {
  product: Product | null;
  onClose: () => void;
  onBuyNow: (product: Product, qty: number) => void;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  onClose,
  onBuyNow,
}) => {
  const { addToCart, fetchProductPhotos, currentUser, userProfile } = useStore();
  const [quantity, setQuantity] = useState(1);
  const [photos, setPhotos] = useState<string[]>([]);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);

  useEffect(() => {
    if (!product) {
      setPhotos([]);
      setActivePhotoIndex(0);
      setQuantity(1);
      return;
    }

    let cancelled = false;
    setQuantity(1);
    setActivePhotoIndex(0);
    setPhotos([product.imageUrl]);

    fetchProductPhotos(product.id)
      .then((gallery) => {
        if (!cancelled && gallery.length > 0) {
          setPhotos(gallery);
        }
      })
      .catch(() => {
        // Fallback to cover photo already displayed
      });

    return () => {
      cancelled = true;
    };
  }, [product, fetchProductPhotos]);

  if (!product) return null;

  const outOfStock = product.stock <= 0;
  const mobileMoneyCents = Math.round(product.priceCents * 0.95);
  const installmentCents = Math.round(product.priceCents / 12);
  const displayedPhotos = photos.length > 0 ? photos : [product.imageUrl];
  const currentSrc = displayedPhotos[activePhotoIndex] || product.imageUrl;

  const goPrev = () => {
    setActivePhotoIndex((idx) =>
      idx <= 0 ? displayedPhotos.length - 1 : idx - 1
    );
  };

  const goNext = () => {
    setActivePhotoIndex((idx) =>
      idx >= displayedPhotos.length - 1 ? 0 : idx + 1
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-2 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdp-title"
    >
      <div className="bg-white text-zinc-950 w-full max-w-4xl max-h-[94dvh] flex flex-col border border-zinc-200 overflow-hidden my-auto">
        <div className="flex items-center justify-between gap-2 px-4 sm:px-6 py-3 sm:py-4 border-b border-zinc-200 shrink-0">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-xs text-zinc-500 min-w-0">
            <span className="uppercase tracking-wider font-semibold text-zinc-900">
              {product.category === 'scanner' ? 'Scanner Automotivo' : 'Peça Automotiva'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{product.sku}</span>
            {displayedPhotos.length > 1 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {displayedPhotos.length} fotos
                </span>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar detalhes"
            className="p-2 text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100 transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 overflow-y-auto flex-1">
          <div className="md:col-span-6 bg-zinc-100 border-b md:border-b-0 md:border-r border-zinc-200 flex flex-col justify-center p-4 sm:p-6 gap-3">
            <div className="w-full aspect-[4/3] overflow-hidden bg-white border border-zinc-200 relative">
              <ResilientImage
                src={currentSrc}
                alt={`${product.name} - Foto ${activePhotoIndex + 1}`}
                category={product.category}
                className="w-full h-full object-cover"
              />
              {displayedPhotos.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={goPrev}
                    aria-label="Foto anterior"
                    className="absolute left-2 top-1/2 -translate-y-1/2 p-2 bg-zinc-950/80 text-white hover:bg-zinc-950 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={goNext}
                    aria-label="Próxima foto"
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-2 bg-zinc-950/80 text-white hover:bg-zinc-950 cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  <span className="absolute bottom-2 right-2 px-2 py-0.5 bg-zinc-950/85 text-white text-[11px] font-mono tabular-nums">
                    {activePhotoIndex + 1} / {displayedPhotos.length}
                  </span>
                </>
              )}
            </div>

            {displayedPhotos.length > 1 && (
              <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5 max-h-32 overflow-y-auto">
                {displayedPhotos.map((src, idx) => (
                  <button
                    key={`${idx}-${src.slice(0, 20)}`}
                    type="button"
                    onClick={() => setActivePhotoIndex(idx)}
                    aria-label={`Ver foto ${idx + 1}`}
                    className={`aspect-square overflow-hidden border bg-white cursor-pointer ${
                      idx === activePhotoIndex
                        ? 'border-zinc-950 ring-1 ring-zinc-950'
                        : 'border-zinc-200 opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={src}
                      alt={`Miniatura ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="md:col-span-6 p-4 sm:p-6 md:p-8 flex flex-col justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-zinc-500 mb-1">
                {product.brand}
              </p>
              <h2
                id="pdp-title"
                className="font-display text-2xl font-bold tracking-tight text-zinc-950 mb-4"
              >
                {product.name}
              </h2>

              <div className="pb-5 mb-5 border-b border-zinc-200">
                <div className="flex items-baseline gap-3 flex-wrap">
                  <span className="font-mono text-2xl font-bold text-zinc-950 tabular-nums">
                    {formatMZN(product.priceCents)}
                  </span>
                  <span className="text-xs text-zinc-500 tabular-nums">
                    ou 12x de {formatMZN(installmentCents)}
                  </span>
                </div>
                <p className="text-sm font-semibold text-zinc-900 mt-1 tabular-nums">
                  {formatMZN(mobileMoneyCents)} via M-Pesa / e-Mola (5% de desconto)
                </p>
              </div>

              <div className="space-y-3 text-sm mb-6">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500 block">
                    Compatibilidade e Protocolos
                  </span>
                  <p className="text-zinc-800 mt-0.5">{product.compatibility}</p>
                </div>
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500 block">
                    Especificação Técnica
                  </span>
                  <p className="text-zinc-600 text-xs leading-relaxed mt-0.5">
                    {product.description}
                  </p>
                </div>
              </div>

              <div className="space-y-2 text-xs text-zinc-700 pb-6 border-b border-zinc-200 mb-6">
                <div className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-zinc-950 shrink-0" />
                  <span className="tabular-nums">
                    {outOfStock
                      ? 'Produto esgotado no momento'
                      : `Disponibilidade imediata (${product.stock} unidades em estoque)`}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-zinc-950 shrink-0" />
                  <span>{product.warranty}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Truck className="w-4 h-4 text-zinc-950 shrink-0" />
                  <span className="tabular-nums">
                    Entrega grátis acima de {formatMZN(FREE_SHIPPING_THRESHOLD_MZN_CENTS)}
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              {!outOfStock && (
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-zinc-600">
                    Quantidade
                  </span>
                  <div className="inline-flex items-center border border-zinc-300">
                    <button
                      type="button"
                      aria-label="Diminuir quantidade"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      className="p-2.5 text-zinc-700 hover:bg-zinc-100 cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="px-4 font-mono text-sm font-semibold tabular-nums">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      aria-label="Aumentar quantidade"
                      onClick={() =>
                        setQuantity((q) => Math.min(product.stock, q + 1))
                      }
                      className="p-2.5 text-zinc-700 hover:bg-zinc-100 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={outOfStock}
                  onClick={() => {
                    addToCart(product, quantity);
                    onClose();
                  }}
                  className="px-4 py-3 border border-zinc-950 text-zinc-950 text-xs font-semibold hover:bg-zinc-100 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Adicionar à Sacola
                </button>
                {outOfStock ? (
                  <button
                    type="button"
                    disabled
                    className="px-4 py-3 bg-zinc-300 text-zinc-600 text-xs font-semibold cursor-not-allowed"
                  >
                    Indisponível
                  </button>
                ) : (
                  <a
                    href={buildProductWhatsAppUrl(
                      product,
                      quantity,
                      userProfile?.name || currentUser?.displayName
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 px-4 py-3 bg-zinc-950 text-white text-xs font-semibold hover:bg-zinc-800 transition-colors"
                  >
                    <MessageCircle className="w-4 h-4 shrink-0" />
                    <span>Pedir no WhatsApp</span>
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
