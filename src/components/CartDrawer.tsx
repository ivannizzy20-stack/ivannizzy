import React from 'react';
import { MessageCircle, Minus, Plus, ShieldCheck, ShoppingBag, Trash2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  FREE_SHIPPING_THRESHOLD_MZN_CENTS,
  buildCartWhatsAppUrl,
  formatMZN,
} from '../lib/validation';
import { ResilientImage } from './ResilientImage';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  onCheckout: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  open,
  onClose,
  onCheckout,
}) => {
  const {
    cart,
    cartCount,
    cartSubtotalCents,
    currentUser,
    userProfile,
    updateCartQuantity,
    removeFromCart,
  } = useStore();

  if (!open) return null;

  const remainingForFreeShipping = Math.max(
    0,
    FREE_SHIPPING_THRESHOLD_MZN_CENTS - cartSubtotalCents
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Sacola de compras"
    >
      <div className="w-full max-w-md bg-white text-zinc-950 h-full flex flex-col border-l border-zinc-200">
        <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-zinc-950" />
            <h2 className="font-display text-lg font-bold tracking-tight">
              Sua Sacola ({cartCount})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar sacola"
            className="p-2 text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 py-3 bg-zinc-50 border-b border-zinc-200 text-xs text-zinc-700">
          {cartSubtotalCents === 0 ? (
            <span className="tabular-nums">
              Entrega grátis em pedidos acima de{' '}
              {formatMZN(FREE_SHIPPING_THRESHOLD_MZN_CENTS)}.
            </span>
          ) : remainingForFreeShipping === 0 ? (
            <span className="font-semibold text-zinc-950">
              Você garantiu entrega grátis para este pedido.
            </span>
          ) : (
            <span className="tabular-nums">
              Faltam <strong>{formatMZN(remainingForFreeShipping)}</strong> para
              entrega grátis.
            </span>
          )}
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4 divide-y divide-zinc-200">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <ShoppingBag className="w-10 h-10 text-zinc-300 mb-3" />
              <p className="text-sm font-semibold text-zinc-900 mb-1">
                Sua sacola está vazia
              </p>
              <p className="text-xs text-zinc-500 max-w-xs mb-6">
                Adicione scanners diagnósticos ou peças automotivas do catálogo para iniciar seu pedido.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 bg-zinc-950 text-white text-xs font-semibold hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                Continuar Comprando
              </button>
            </div>
          ) : (
            cart.map(({ product, quantity }) => (
              <div key={product.id} className="py-4 flex gap-4">
                <div className="w-20 h-20 bg-zinc-100 border border-zinc-200 shrink-0 overflow-hidden">
                  <ResilientImage
                    src={product.imageUrl}
                    alt={product.name}
                    category={product.category}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-semibold text-zinc-950 leading-snug line-clamp-2">
                      {product.name}
                    </h3>
                    <button
                      type="button"
                      aria-label={`Remover ${product.name}`}
                      onClick={() => removeFromCart(product.id)}
                      className="text-zinc-400 hover:text-zinc-950 p-1 shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="text-xs font-mono text-zinc-500 mt-0.5">
                    {product.sku}
                  </p>

                  <div className="mt-3 flex items-center justify-between gap-2">
                    <div className="inline-flex items-center border border-zinc-300">
                      <button
                        type="button"
                        aria-label="Diminuir"
                        onClick={() =>
                          updateCartQuantity(product.id, quantity - 1)
                        }
                        className="p-1.5 text-zinc-700 hover:bg-zinc-100 cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="px-2.5 font-mono text-xs font-semibold tabular-nums">
                        {quantity}
                      </span>
                      <button
                        type="button"
                        aria-label="Aumentar"
                        onClick={() =>
                          updateCartQuantity(product.id, quantity + 1)
                        }
                        disabled={quantity >= product.stock}
                        className="p-1.5 text-zinc-700 hover:bg-zinc-100 cursor-pointer disabled:opacity-40"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>

                    <span className="font-mono text-sm font-bold text-zinc-950 tabular-nums">
                      {formatMZN(product.priceCents * quantity)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {cart.length > 0 && (
          <div className="p-6 border-t border-zinc-200 bg-zinc-50 space-y-4">
            <div className="space-y-1.5 text-sm">
              <div className="flex items-center justify-between text-zinc-600">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums font-medium text-zinc-950">
                  {formatMZN(cartSubtotalCents)}
                </span>
              </div>
              <div className="flex items-center justify-between text-zinc-600">
                <span>Via M-Pesa / e-Mola (5% desc.)</span>
                <span className="font-mono tabular-nums font-semibold text-zinc-950">
                  {formatMZN(Math.round(cartSubtotalCents * 0.95))}
                </span>
              </div>
            </div>

            <div className="space-y-2.5">
              <a
                href={buildCartWhatsAppUrl(
                  cart,
                  cartSubtotalCents,
                  userProfile?.name || currentUser?.displayName
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-3.5 bg-zinc-950 text-white text-sm font-semibold hover:bg-zinc-800 transition-colors flex items-center justify-center gap-2"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Enviar Pedido no WhatsApp</span>
              </a>

              <button
                type="button"
                onClick={onCheckout}
                className="w-full py-2.5 border border-zinc-300 text-zinc-800 text-xs font-semibold hover:border-zinc-950 hover:text-zinc-950 transition-colors cursor-pointer flex items-center justify-center gap-2"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Registrar Pedido na Conta</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
