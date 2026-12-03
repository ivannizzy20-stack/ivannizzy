import React, { useState } from 'react';
import { Menu, ShoppingBag, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ProductCategory } from '../types';

interface HeaderProps {
  onSelectCategory: (cat: 'all' | ProductCategory) => void;
  onOpenCart: () => void;
  onOpenAuth: () => void;
  onOpenAccount: () => void;
  onOpenAdmin: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  onSelectCategory,
  onOpenCart,
  onOpenAuth,
  onOpenAccount,
  onOpenAdmin,
}) => {
  const { currentUser, isAdmin, cartCount } = useStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const scrollToCatalog = (cat: 'all' | ProductCategory) => {
    onSelectCategory(cat);
    setMobileMenuOpen(false);
    const el = document.getElementById('catalogo');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-zinc-200">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 sm:gap-6 lg:gap-8">
        {/* Zone 1: Single-element Brand Wordmark */}
        <a
          href="#inicio"
          className="font-display text-base sm:text-xl font-bold tracking-tight text-zinc-950 whitespace-nowrap truncate min-w-0"
        >
          Oficina auto Scanner
        </a>

        {/* Zone 2: 4-5 Concise Single-Line Nav Links */}
        <nav
          aria-label="Navegação principal"
          className="hidden md:flex items-center gap-6 lg:gap-7 text-sm font-medium text-zinc-600"
        >
          <button
            type="button"
            onClick={() => scrollToCatalog('scanner')}
            className="hover:text-zinc-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Scanners
          </button>
          <button
            type="button"
            onClick={() => scrollToCatalog('part')}
            className="hover:text-zinc-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Peças
          </button>
          <a
            href="#oficina"
            className="hover:text-zinc-950 transition-colors whitespace-nowrap shrink-0"
          >
            Oficina
          </a>
          <button
            type="button"
            onClick={() => (currentUser ? onOpenAccount() : onOpenAuth())}
            className="hover:text-zinc-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {currentUser ? (isAdmin ? 'Minha Conta' : 'Meus Pedidos') : 'Entrar'}
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="text-zinc-950 font-semibold underline underline-offset-4 hover:text-zinc-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Painel Admin
            </button>
          )}
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenCart}
            className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 bg-zinc-950 text-white text-xs sm:text-sm font-medium hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-950"
          >
            <ShoppingBag className="w-4 h-4 shrink-0" />
            <span className="tabular-nums">Sacola ({cartCount})</span>
          </button>

          <button
            type="button"
            aria-label={mobileMenuOpen ? 'Fechar menu' : 'Abrir menu'}
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="md:hidden p-2 text-zinc-900 border border-zinc-200 hover:bg-zinc-100 transition-colors cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer Navigation */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-zinc-200 bg-white px-4 py-4 space-y-2">
          <button
            type="button"
            onClick={() => scrollToCatalog('all')}
            className="block w-full text-left py-2.5 px-2 text-sm font-medium text-zinc-800 hover:bg-zinc-100"
          >
            Catálogo Completo
          </button>
          <button
            type="button"
            onClick={() => scrollToCatalog('scanner')}
            className="block w-full text-left py-2.5 px-2 text-sm font-medium text-zinc-800 hover:bg-zinc-100"
          >
            Scanners Automotivos
          </button>
          <button
            type="button"
            onClick={() => scrollToCatalog('part')}
            className="block w-full text-left py-2.5 px-2 text-sm font-medium text-zinc-800 hover:bg-zinc-100"
          >
            Peças Automotivas
          </button>
          <a
            href="#oficina"
            onClick={() => setMobileMenuOpen(false)}
            className="block w-full text-left py-2.5 px-2 text-sm font-medium text-zinc-800 hover:bg-zinc-100"
          >
            Oficina & Garantia
          </a>
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              if (currentUser) onOpenAccount();
              else onOpenAuth();
            }}
            className="block w-full text-left py-2.5 px-2 text-sm font-medium text-zinc-950 hover:bg-zinc-100"
          >
            {currentUser ? (isAdmin ? 'Minha Conta & Pedidos' : 'Meus Pedidos') : 'Entrar / Cadastrar'}
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenAdmin();
              }}
              className="block w-full text-left py-2.5 px-2 text-sm font-semibold text-zinc-950 bg-zinc-100"
            >
              Painel Administrativo
            </button>
          )}
        </div>
      )}
    </header>
  );
};
