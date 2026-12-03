import { useState } from 'react';
import { Product, ProductCategory } from './types';
import { useStore } from './context/StoreContext';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { PromoVideoSection } from './components/PromoVideoSection';
import { CatalogSection } from './components/CatalogSection';
import { Footer } from './components/Footer';
import { ProductDetailModal } from './components/ProductDetailModal';
import { CartDrawer } from './components/CartDrawer';
import { AuthModal } from './components/AuthModal';
import { CheckoutModal } from './components/CheckoutModal';
import { AccountModal } from './components/AccountModal';
import { AdminPanelModal, AdminPanelTab } from './components/AdminPanelModal';
import { ToastStack } from './components/ToastStack';

export default function App() {
  const { addToCart } = useStore();

  const [selectedCategory, setSelectedCategory] = useState<'all' | ProductCategory>('all');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [adminInitialTab, setAdminInitialTab] = useState<AdminPanelTab>('dashboard');
  const [pendingCheckoutAfterAuth, setPendingCheckoutAfterAuth] = useState(false);

  const openAdminWithTab = (tab: AdminPanelTab = 'dashboard') => {
    setAdminInitialTab(tab);
    setAdminOpen(true);
  };

  const handleExploreCatalog = () => {
    const el = document.getElementById('catalogo');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const handleBuyNow = (product: Product, qty: number) => {
    addToCart(product, qty);
    setSelectedProduct(null);
    setCheckoutOpen(true);
  };

  const handleStartCheckoutFromCart = () => {
    setCartOpen(false);
    setCheckoutOpen(true);
  };

  const handleRequireAuthFromCheckout = () => {
    setPendingCheckoutAfterAuth(true);
    setAuthOpen(true);
  };

  const handleAuthenticated = () => {
    if (pendingCheckoutAfterAuth) {
      setPendingCheckoutAfterAuth(false);
      setCheckoutOpen(true);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-zinc-950">
      <Header
        onSelectCategory={setSelectedCategory}
        onOpenCart={() => setCartOpen(true)}
        onOpenAuth={() => {
          setPendingCheckoutAfterAuth(false);
          setAuthOpen(true);
        }}
        onOpenAccount={() => setAccountOpen(true)}
        onOpenAdmin={() => openAdminWithTab('dashboard')}
      />

      <main className="flex-1">
        <HeroSection
          onExploreCatalog={handleExploreCatalog}
          onOpenAuth={() => setAuthOpen(true)}
          onOpenAdmin={() => openAdminWithTab('create')}
        />

        <PromoVideoSection
          onExploreCatalog={handleExploreCatalog}
          onOpenAdminVideo={() => openAdminWithTab('video')}
        />

        <CatalogSection
          selectedCategory={selectedCategory}
          onSelectCategory={setSelectedCategory}
          onSelectProduct={setSelectedProduct}
          onOpenAdmin={() => openAdminWithTab('create')}
        />
      </main>

      <Footer
        onSelectCategory={setSelectedCategory}
        onOpenAuth={() => setAuthOpen(true)}
      />

      <ProductDetailModal
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
        onBuyNow={handleBuyNow}
      />

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        onCheckout={handleStartCheckoutFromCart}
      />

      <AuthModal
        open={authOpen}
        onClose={() => {
          setAuthOpen(false);
          setPendingCheckoutAfterAuth(false);
        }}
        onAuthenticated={handleAuthenticated}
      />

      <CheckoutModal
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        onRequireAuth={handleRequireAuthFromCheckout}
        onViewOrders={() => setAccountOpen(true)}
      />

      <AccountModal
        open={accountOpen}
        onClose={() => setAccountOpen(false)}
        onOpenAdmin={() => openAdminWithTab('dashboard')}
      />

      <AdminPanelModal
        open={adminOpen}
        onClose={() => setAdminOpen(false)}
        initialTab={adminInitialTab}
      />

      <ToastStack />
    </div>
  );
}
