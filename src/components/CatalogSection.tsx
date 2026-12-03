import React, { useMemo, useState } from 'react';
import { ArrowUpDown, MessageCircle, PackagePlus, Plus, Search } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { Product, ProductCategory } from '../types';
import { buildProductWhatsAppUrl, formatMZN } from '../lib/validation';
import { ResilientImage } from './ResilientImage';

interface CatalogSectionProps {
  selectedCategory: 'all' | ProductCategory;
  onSelectCategory: (cat: 'all' | ProductCategory) => void;
  onSelectProduct: (product: Product) => void;
  onOpenAdmin: () => void;
}

type SortOption = 'featured' | 'price_asc' | 'price_desc';

export const CatalogSection: React.FC<CatalogSectionProps> = ({
  selectedCategory,
  onSelectCategory,
  onSelectProduct,
  onOpenAdmin,
}) => {
  const {
    products,
    productsLoading,
    isAdmin,
    currentUser,
    userProfile,
  } = useStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('featured');

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((item) => {
      if (selectedCategory !== 'all' && item.category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q) ||
        item.brand.toLowerCase().includes(q) ||
        item.compatibility.toLowerCase().includes(q)
      );
    });

    if (sortBy === 'price_asc') {
      return [...list].sort((a, b) => a.priceCents - b.priceCents);
    }
    if (sortBy === 'price_desc') {
      return [...list].sort((a, b) => b.priceCents - a.priceCents);
    }
    return list;
  }, [products, selectedCategory, searchQuery, sortBy]);

  return (
    <section id="catalogo" className="bg-white py-16 lg:py-20 border-b border-zinc-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div>
            <p className="text-xs font-medium uppercase tracking-widest text-zinc-500 mb-2">
              Catálogo Oficial · Moçambique (MZN)
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-zinc-950 text-balance">
              Scanners e Peças Automotivas
            </h2>
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-zinc-950 text-white text-xs sm:text-sm font-medium hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Adicionar Scanner / Peça</span>
            </button>
          )}
        </div>

        {/* Filter & Search Toolbar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-8 border-b border-zinc-200 mb-10">
          <div
            role="tablist"
            aria-label="Filtrar por categoria"
            className="grid grid-cols-3 sm:inline-flex items-center p-1 bg-zinc-100 border border-zinc-200 w-full sm:w-auto self-start"
          >
            <button
              type="button"
              role="tab"
              aria-selected={selectedCategory === 'all'}
              onClick={() => onSelectCategory('all')}
              className={`px-2 sm:px-4 py-2 text-xs sm:text-sm font-medium transition-colors text-center whitespace-nowrap cursor-pointer ${
                selectedCategory === 'all'
                  ? 'bg-zinc-950 text-white'
                  : 'text-zinc-600 hover:text-zinc-950'
              }`}
            >
              Todos ({products.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={selectedCategory === 'scanner'}
              onClick={() => onSelectCategory('scanner')}
              className={`px-2 sm:px-4 py-2 text-xs sm:text-sm font-medium transition-colors text-center whitespace-nowrap cursor-pointer ${
                selectedCategory === 'scanner'
                  ? 'bg-zinc-950 text-white'
                  : 'text-zinc-600 hover:text-zinc-950'
              }`}
            >
              Scanners
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={selectedCategory === 'part'}
              onClick={() => onSelectCategory('part')}
              className={`px-2 sm:px-4 py-2 text-xs sm:text-sm font-medium transition-colors text-center whitespace-nowrap cursor-pointer ${
                selectedCategory === 'part'
                  ? 'bg-zinc-950 text-white'
                  : 'text-zinc-600 hover:text-zinc-950'
              }`}
            >
              Peças
            </button>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative flex-1 sm:w-72">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar por nome, SKU ou protocolo..."
                aria-label="Buscar produtos"
                className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-zinc-300 text-zinc-950 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-950"
              />
            </div>

            <div className="relative flex items-center">
              <ArrowUpDown className="w-4 h-4 text-zinc-500 absolute left-3 pointer-events-none" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                aria-label="Ordenar produtos"
                className="pl-9 pr-8 py-2 text-sm bg-white border border-zinc-300 text-zinc-950 focus:outline-none focus:border-zinc-950 cursor-pointer"
              >
                <option value="featured">Destaques</option>
                <option value="price_asc">Menor Preço</option>
                <option value="price_desc">Maior Preço</option>
              </select>
            </div>
          </div>
        </div>

        {/* Loading State */}
        {productsLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {[1, 2, 3].map((n) => (
              <div key={n} className="border border-zinc-200 bg-white">
                <div className="aspect-[4/3] bg-zinc-100" />
                <div className="p-5 space-y-3">
                  <div className="h-3 w-1/2 bg-zinc-100" />
                  <div className="h-5 w-3/4 bg-zinc-100" />
                  <div className="h-4 w-1/3 bg-zinc-100" />
                </div>
              </div>
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="border border-zinc-200 bg-zinc-50 p-12 sm:p-16 text-center">
            <PackagePlus className="w-10 h-10 text-zinc-900 mx-auto mb-4" />
            <h3 className="font-display text-xl font-bold text-zinc-950 mb-2">
              Nenhum produto publicado ainda
            </h3>
            <p className="text-sm text-zinc-600 max-w-md mx-auto mb-6 leading-relaxed">
              {isAdmin
                ? 'O catálogo está pronto para você publicar seus próprios scanners e peças automotivas com suas fotos e preços em Meticais (MT).'
                : 'O catálogo da Oficina auto Scanner está sendo atualizado. Volte em breve para conferir os novos produtos.'}
            </p>
            {isAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="inline-flex items-center gap-2 px-6 py-3 bg-zinc-950 text-white text-sm font-semibold hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Publicar Primeiro Scanner ou Peça</span>
              </button>
            )}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="border border-zinc-200 bg-zinc-50 p-12 text-center">
            <p className="text-base font-medium text-zinc-900 mb-2">
              Nenhum produto encontrado para este filtro.
            </p>
            <p className="text-sm text-zinc-500 mb-5">
              Tente limpar a busca ou alternar entre Scanners e Peças Automotivas.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                onSelectCategory('all');
              }}
              className="px-4 py-2 border border-zinc-950 text-zinc-950 text-xs font-semibold hover:bg-zinc-950 hover:text-white transition-colors cursor-pointer"
            >
              Limpar Filtros
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {filteredProducts.map((product) => {
              const mobileMoneyCents = Math.round(product.priceCents * 0.95);
              const outOfStock = product.stock <= 0;

              return (
                <article
                  key={product.id}
                  className="group border border-zinc-200 bg-white flex flex-col justify-between transition-transform duration-200 hover:-translate-y-0.5 hover:border-zinc-400"
                >
                  <div>
                    <button
                      type="button"
                      onClick={() => onSelectProduct(product)}
                      className="relative block w-full aspect-[4/3] bg-zinc-100 overflow-hidden border-b border-zinc-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-zinc-950"
                    >
                      <ResilientImage
                        src={product.imageUrl}
                        alt={product.name}
                        category={product.category}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                      {(product.photoCount || 1) > 1 && (
                        <span className="absolute bottom-2 right-2 px-2 py-0.5 bg-zinc-950/90 text-white text-[11px] font-mono tabular-nums">
                          {product.photoCount} fotos
                        </span>
                      )}
                    </button>

                    <div className="p-5 pb-3">
                      <div className="flex items-center gap-2 text-xs text-zinc-500 mb-2 truncate">
                        <span className="uppercase tracking-wider font-medium text-zinc-700">
                          {product.category === 'scanner' ? 'Scanner' : 'Peça'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{product.brand}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums shrink-0">
                          {product.sku}
                        </span>
                      </div>

                      <h3 className="text-base font-semibold text-zinc-950 leading-snug mb-2">
                        <button
                          type="button"
                          onClick={() => onSelectProduct(product)}
                          className="text-left hover:underline underline-offset-4 cursor-pointer"
                        >
                          {product.name}
                        </button>
                      </h3>

                      <p className="text-xs text-zinc-600 line-clamp-2 leading-relaxed">
                        {product.compatibility}
                      </p>
                    </div>
                  </div>

                  <div className="p-5 pt-3 border-t border-zinc-100 mt-auto">
                    <div className="flex items-baseline justify-between gap-2 mb-3">
                      <div>
                        <span className="font-mono text-lg font-bold text-zinc-950 tabular-nums">
                          {formatMZN(product.priceCents)}
                        </span>
                        <p className="text-xs text-zinc-500 tabular-nums mt-0.5">
                          {formatMZN(mobileMoneyCents)} via M-Pesa / e-Mola (5% desc.)
                        </p>
                      </div>
                      <span
                        className={`text-xs font-medium tabular-nums shrink-0 ${
                          outOfStock ? 'text-zinc-500' : 'text-zinc-800'
                        }`}
                      >
                        {outOfStock
                          ? 'Esgotado'
                          : `${product.stock} em estoque`}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectProduct(product)}
                        className="px-3 py-2.5 border border-zinc-300 text-zinc-950 text-xs font-semibold hover:border-zinc-950 transition-colors whitespace-nowrap cursor-pointer"
                      >
                        Detalhes
                      </button>
                      {outOfStock ? (
                        <button
                          type="button"
                          disabled
                          className="px-3 py-2.5 bg-zinc-200 text-zinc-500 text-xs font-semibold cursor-not-allowed whitespace-nowrap"
                        >
                          Indisponível
                        </button>
                      ) : (
                        <a
                          href={buildProductWhatsAppUrl(
                            product,
                            1,
                            userProfile?.name || currentUser?.displayName
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 bg-zinc-950 text-white text-xs font-semibold hover:bg-zinc-800 transition-colors whitespace-nowrap"
                        >
                          <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>WhatsApp</span>
                        </a>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
