import React, { useEffect, useState } from 'react';
import { LogOut, Package, Shield, User, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { OrderItem } from '../types';
import {
  MOZAMBIQUE_PROVINCES,
  ORDER_STATUS_LABELS,
  formatMZN,
  formatPhoneMZ,
} from '../lib/validation';

interface AccountModalProps {
  open: boolean;
  onClose: () => void;
  onOpenAdmin: () => void;
}

export const AccountModal: React.FC<AccountModalProps> = ({
  open,
  onClose,
  onOpenAdmin,
}) => {
  const {
    currentUser,
    userProfile,
    isAdmin,
    isPrimaryAdmin,
    isSecondAdmin,
    orders,
    ordersLoading,
    saveUserProfile,
    cancelOwnOrder,
    fetchOrderItems,
    logout,
  } = useStore();

  const [tab, setTab] = useState<'orders' | 'profile'>('orders');
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [orderItemsMap, setOrderItemsMap] = useState<Record<string, OrderItem[]>>({});

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [documentId, setDocumentId] = useState('');
  const [addressCep, setAddressCep] = useState('');
  const [addressStreet, setAddressStreet] = useState('');
  const [addressNumber, setAddressNumber] = useState('');
  const [addressComplement, setAddressComplement] = useState('');
  const [addressCity, setAddressCity] = useState('');
  const [addressState, setAddressState] = useState('Maputo Cidade');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (userProfile) {
      setName(userProfile.name || '');
      setPhone(userProfile.phone || '');
      setDocumentId(userProfile.documentId || '');
      setAddressCep(userProfile.addressCep || '');
      setAddressStreet(userProfile.addressStreet || '');
      setAddressNumber(userProfile.addressNumber || '');
      setAddressComplement(userProfile.addressComplement || '');
      setAddressCity(userProfile.addressCity || '');
      setAddressState(userProfile.addressState || 'Maputo Cidade');
    }
  }, [userProfile]);

  if (!open || !currentUser) return null;

  const toggleOrderDetails = async (orderId: string) => {
    if (expandedOrderId === orderId) {
      setExpandedOrderId(null);
      return;
    }
    setExpandedOrderId(orderId);
    if (!orderItemsMap[orderId]) {
      const items = await fetchOrderItems(orderId);
      setOrderItemsMap((prev) => ({ ...prev, [orderId]: items }));
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveUserProfile({
        name,
        phone,
        documentId,
        addressCep,
        addressStreet,
        addressNumber,
        addressComplement,
        addressCity,
        addressState,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Minha Conta"
    >
      <div className="bg-white text-zinc-950 w-full max-w-3xl max-h-[94dvh] flex flex-col border border-zinc-200 my-auto overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b border-zinc-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <div className="flex items-start justify-between gap-3 min-w-0">
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold tracking-tight truncate">
                {userProfile?.name || currentUser.displayName || 'Minha Conta'}
              </h2>
              <p className="text-xs text-zinc-500 truncate">
                {currentUser.email} ·{' '}
                {isPrimaryAdmin
                  ? 'Admin Principal'
                  : isSecondAdmin
                    ? 'Segundo Admin'
                    : 'Cliente · Compras e Pedidos'}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar conta"
              className="sm:hidden p-1.5 text-zinc-500 hover:text-zinc-950 shrink-0 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAdmin();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-zinc-950 text-white text-xs font-semibold hover:bg-zinc-800 cursor-pointer"
              >
                <Shield className="w-3.5 h-3.5" />
                <span>Painel Admin</span>
              </button>
            )}
            <button
              type="button"
              onClick={async () => {
                await logout();
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-zinc-300 text-xs font-medium hover:border-zinc-950 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sair</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar conta"
              className="hidden sm:inline-flex p-1.5 text-zinc-500 hover:text-zinc-950 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="px-4 sm:px-6 pt-3 border-b border-zinc-200 flex items-center gap-6 overflow-x-auto whitespace-nowrap shrink-0">
          <button
            type="button"
            onClick={() => setTab('orders')}
            className={`pb-3 text-xs sm:text-sm font-semibold border-b-2 transition-colors cursor-pointer flex items-center gap-2 shrink-0 ${
              tab === 'orders'
                ? 'border-zinc-950 text-zinc-950'
                : 'border-transparent text-zinc-500 hover:text-zinc-900'
            }`}
          >
            <Package className="w-4 h-4" />
            <span>Meus Pedidos ({orders.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('profile')}
            className={`pb-3 text-xs sm:text-sm font-semibold border-b-2 transition-colors cursor-pointer flex items-center gap-2 shrink-0 ${
              tab === 'profile'
                ? 'border-zinc-950 text-zinc-950'
                : 'border-transparent text-zinc-500 hover:text-zinc-900'
            }`}
          >
            <User className="w-4 h-4" />
            <span>Dados Cadastrais</span>
          </button>
        </div>

        <div className="p-4 sm:p-6 overflow-y-auto flex-1">
          {tab === 'orders' ? (
            ordersLoading ? (
              <p className="text-sm text-zinc-500 py-8 text-center">
                Carregando pedidos...
              </p>
            ) : orders.length === 0 ? (
              <div className="py-12 text-center border border-zinc-200 bg-zinc-50">
                <Package className="w-8 h-8 text-zinc-400 mx-auto mb-2" />
                <p className="text-sm font-semibold text-zinc-900">
                  Nenhum pedido registrado ainda
                </p>
                <p className="text-xs text-zinc-500 mt-1">
                  Seus pedidos realizados na Oficina auto Scanner aparecerão aqui.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {orders.map((order) => {
                  const isExpanded = expandedOrderId === order.id;
                  const items = orderItemsMap[order.id] || [];
                  return (
                    <div
                      key={order.id}
                      className="border border-zinc-200 bg-white p-4"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2 text-xs text-zinc-500">
                            <span className="font-mono font-bold text-zinc-950">
                              #{order.orderNumber}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {ORDER_STATUS_LABELS[order.status] || order.status}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">
                              {order.itemCount}{' '}
                              {order.itemCount === 1 ? 'item' : 'itens'}
                            </span>
                          </div>
                          <p className="text-xs text-zinc-600 mt-1">
                            {order.paymentSummary} · Entrega em {order.addressCity},{' '}
                            {order.addressState}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                          <span className="font-mono text-sm font-bold text-zinc-950 tabular-nums">
                            {formatMZN(order.totalCents)}
                          </span>
                          <button
                            type="button"
                            onClick={() => void toggleOrderDetails(order.id)}
                            className="px-3 py-1.5 border border-zinc-300 text-xs font-semibold hover:border-zinc-950 cursor-pointer"
                          >
                            {isExpanded ? 'Ocultar' : 'Itens'}
                          </button>
                          {order.status === 'pending' &&
                            order.userId === currentUser.uid && (
                              <button
                                type="button"
                                onClick={() => void cancelOwnOrder(order.id)}
                                className="px-3 py-1.5 border border-zinc-300 text-xs text-zinc-700 hover:border-zinc-950 hover:text-zinc-950 cursor-pointer"
                              >
                                Cancelar
                              </button>
                            )}
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="mt-4 pt-3 border-t border-zinc-200 space-y-2">
                          {items.length === 0 ? (
                            <p className="text-xs text-zinc-500">
                              Carregando itens...
                            </p>
                          ) : (
                            items.map((it) => (
                              <div
                                key={it.id}
                                className="flex items-center justify-between text-xs"
                              >
                                <span className="text-zinc-800">
                                  <strong className="font-mono">{it.quantity}x</strong>{' '}
                                  {it.name} ({it.sku})
                                </span>
                                <span className="font-mono tabular-nums font-medium">
                                  {formatMZN(it.unitPriceCents * it.quantity)}
                                </span>
                              </div>
                            ))
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )
          ) : (
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    Nome completo
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-zinc-300 focus:outline-none focus:border-zinc-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    NUIT ou BI
                  </label>
                  <input
                    type="text"
                    value={documentId}
                    onChange={(e) => setDocumentId(e.target.value.slice(0, 20))}
                    placeholder="Ex: 100123456"
                    className="w-full px-3 py-2 text-sm border border-zinc-300 font-mono focus:outline-none focus:border-zinc-950"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    Telefone / WhatsApp (+258 875817598)
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(formatPhoneMZ(e.target.value))}
                    placeholder="+258 84 000 0000"
                    className="w-full px-3 py-2 text-sm border border-zinc-300 font-mono focus:outline-none focus:border-zinc-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    Referência / Código Postal
                  </label>
                  <input
                    type="text"
                    value={addressCep}
                    onChange={(e) => setAddressCep(e.target.value.slice(0, 20))}
                    placeholder="Opcional"
                    className="w-full px-3 py-2 text-sm border border-zinc-300 focus:outline-none focus:border-zinc-950"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    Avenida / Rua / Bairro
                  </label>
                  <input
                    type="text"
                    value={addressStreet}
                    onChange={(e) => setAddressStreet(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-zinc-300 focus:outline-none focus:border-zinc-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    Casa / Talhão / N.º
                  </label>
                  <input
                    type="text"
                    value={addressNumber}
                    onChange={(e) => setAddressNumber(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-zinc-300 focus:outline-none focus:border-zinc-950"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    Complemento / Flat
                  </label>
                  <input
                    type="text"
                    value={addressComplement}
                    onChange={(e) => setAddressComplement(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-zinc-300 focus:outline-none focus:border-zinc-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    Cidade / Distrito
                  </label>
                  <input
                    type="text"
                    value={addressCity}
                    onChange={(e) => setAddressCity(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-zinc-300 focus:outline-none focus:border-zinc-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    Província
                  </label>
                  <select
                    value={addressState}
                    onChange={(e) => setAddressState(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-zinc-300 bg-white focus:outline-none focus:border-zinc-950"
                  >
                    {MOZAMBIQUE_PROVINCES.map((prov) => (
                      <option key={prov} value={prov}>
                        {prov}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 bg-zinc-950 text-white text-xs font-semibold hover:bg-zinc-800 cursor-pointer disabled:opacity-50"
                >
                  {saving ? 'Salvando...' : 'Salvar Dados'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
