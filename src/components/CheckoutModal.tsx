import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Lock,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { Order, PaymentMethod } from '../types';
import {
  FREE_SHIPPING_THRESHOLD_MZN_CENTS,
  MOZAMBIQUE_PROVINCES,
  STANDARD_SHIPPING_MZN_CENTS,
  detectCardBrand,
  formatCardNumber,
  formatMZN,
  formatPhoneMZ,
  isValidCardExpiry,
  isValidLuhnCard,
  isValidNuitOrBi,
} from '../lib/validation';

interface CheckoutModalProps {
  open: boolean;
  onClose: () => void;
  onRequireAuth: () => void;
  onViewOrders: () => void;
}

export const CheckoutModal: React.FC<CheckoutModalProps> = ({
  open,
  onClose,
  onRequireAuth,
  onViewOrders,
}) => {
  const {
    currentUser,
    userProfile,
    cart,
    cartSubtotalCents,
    placeSecureOrder,
    pushToast,
  } = useStore();

  const [step, setStep] = useState<'shipping' | 'payment' | 'confirmed'>('shipping');
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerDocument, setCustomerDocument] = useState('');
  const [addressCep, setAddressCep] = useState('');
  const [addressStreet, setAddressStreet] = useState('');
  const [addressNumber, setAddressNumber] = useState('');
  const [addressComplement, setAddressComplement] = useState('');
  const [addressCity, setAddressCity] = useState('Pemba');
  const [addressState, setAddressState] = useState('Cabo Delgado');

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('mpesa');
  const [mobileWalletPhone, setMobileWalletPhone] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [cardHolder, setCardHolder] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [installments, setInstallments] = useState(1);

  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [copiedRef, setCopiedRef] = useState(false);

  useEffect(() => {
    if (open) {
      setErrorMsg('');
      if (step === 'confirmed' && !confirmedOrder) {
        setStep('shipping');
      }
    }
  }, [open, step, confirmedOrder]);

  useEffect(() => {
    if (userProfile) {
      setCustomerName((prev) => prev || userProfile.name || '');
      setCustomerEmail((prev) => prev || userProfile.email || '');
      setCustomerPhone((prev) => prev || userProfile.phone || '');
      setMobileWalletPhone((prev) => prev || userProfile.phone || '');
      setCustomerDocument((prev) => prev || userProfile.documentId || '');
      setAddressCep((prev) => prev || userProfile.addressCep || '');
      setAddressStreet((prev) => prev || userProfile.addressStreet || '');
      setAddressNumber((prev) => prev || userProfile.addressNumber || '');
      setAddressComplement((prev) => prev || userProfile.addressComplement || '');
      setAddressCity((prev) => prev || userProfile.addressCity || 'Pemba');
      setAddressState((prev) => prev || userProfile.addressState || 'Cabo Delgado');
    }
  }, [userProfile]);

  if (!open) return null;

  const shippingCents =
    cartSubtotalCents >= FREE_SHIPPING_THRESHOLD_MZN_CENTS
      ? 0
      : STANDARD_SHIPPING_MZN_CENTS;
  const isMobileMoney = paymentMethod === 'mpesa' || paymentMethod === 'emola';
  const discountCents = isMobileMoney ? Math.round(cartSubtotalCents * 0.05) : 0;
  const totalCents = cartSubtotalCents - discountCents + shippingCents;

  const validateShipping = (): boolean => {
    setErrorMsg('');
    if (customerName.trim().length < 2) {
      setErrorMsg('Informe o nome completo do destinatário.');
      return false;
    }
    if (!isValidNuitOrBi(customerDocument)) {
      setErrorMsg('Informe um NUIT ou número de BI válido (5 a 20 caracteres).');
      return false;
    }
    if (customerPhone.replace(/\D/g, '').length < 9) {
      setErrorMsg('Informe um telefone/WhatsApp válido (+258).');
      return false;
    }
    if (
      addressStreet.trim().length < 2 ||
      addressNumber.trim().length < 1 ||
      addressCity.trim().length < 2 ||
      addressState.trim().length < 2
    ) {
      setErrorMsg('Preencha Avenida/Bairro, Número, Cidade e Província.');
      return false;
    }
    return true;
  };

  const handleProceedToPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (validateShipping()) {
      setStep('payment');
    }
  };

  const handleConfirmOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!currentUser || !currentUser.emailVerified) {
      onRequireAuth();
      return;
    }

    let paymentSummary = 'M-Pesa Vodacom · 5% desc.';
    if (paymentMethod === 'mpesa' || paymentMethod === 'emola') {
      const digits = (mobileWalletPhone || customerPhone).replace(/\D/g, '');
      if (digits.length < 9) {
        setErrorMsg('Informe o número de telefone móvel para receber a confirmação.');
        return;
      }
      const label = paymentMethod === 'mpesa' ? 'M-Pesa Vodacom' : 'e-Mola Movitel';
      paymentSummary = `${label} (${mobileWalletPhone || customerPhone}) · 5% desc.`;
    } else if (paymentMethod === 'credit_card') {
      if (!isValidLuhnCard(cardNumber)) {
        setErrorMsg('Número do cartão inválido. Confira os dígitos.');
        return;
      }
      if (cardHolder.trim().length < 3) {
        setErrorMsg('Informe o nome impresso no cartão.');
        return;
      }
      if (!isValidCardExpiry(cardExpiry)) {
        setErrorMsg('Data de validade inválida ou vencida (use MM/AA).');
        return;
      }
      if (!/^\d{3,4}$/.test(cardCvv.trim())) {
        setErrorMsg('Código de segurança (CVV) inválido.');
        return;
      }
      const digits = cardNumber.replace(/\D/g, '');
      const brand = detectCardBrand(digits);
      const last4 = digits.slice(-4);
      paymentSummary = `${brand} final ${last4} · ${installments}x`;
    } else if (paymentMethod === 'bank_transfer') {
      paymentSummary = 'Transferência Bancária (BIM / BCI / Standard Bank)';
    }

    setSubmitting(true);
    try {
      const order = await placeSecureOrder({
        customerName,
        customerEmail: customerEmail || currentUser.email || '',
        customerPhone,
        customerDocument,
        addressCep,
        addressStreet,
        addressNumber,
        addressComplement,
        addressCity,
        addressState,
        paymentMethod,
        paymentSummary,
        discountCents,
        shippingCents,
      });
      setConfirmedOrder(order);
      setCardNumber('');
      setCardCvv('');
      setStep('confirmed');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Não foi possível concluir o pedido. Tente novamente.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleClose = () => {
    if (step === 'confirmed') {
      setConfirmedOrder(null);
      setStep('shipping');
    }
    onClose();
  };

  const paymentReference = confirmedOrder
    ? `ENTIDADE 80420 · REF ${confirmedOrder.orderNumber} · VALOR ${formatMZN(confirmedOrder.totalCents)}`
    : '';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Checkout Seguro"
    >
      <div className="bg-white text-zinc-950 w-full max-w-3xl max-h-[94dvh] flex flex-col border border-zinc-200 my-auto overflow-hidden">
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-zinc-950 text-white flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Lock className="w-4 h-4 text-white shrink-0" />
            <h2 className="font-display text-sm sm:text-lg font-bold tracking-tight truncate">
              Checkout Seguro · Oficina auto Scanner (MZN)
            </h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Fechar checkout"
            className="p-1.5 text-zinc-400 hover:text-white shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {(!currentUser || !currentUser.emailVerified) && step !== 'confirmed' ? (
          <div className="p-8 text-center space-y-4">
            <ShieldCheck className="w-10 h-10 text-zinc-950 mx-auto" />
            <h3 className="font-display text-xl font-bold">
              Identifique-se para finalizar sua compra
            </h3>
            <p className="text-sm text-zinc-600 max-w-md mx-auto">
              Para proteger seus dados fiscais, endereço de entrega em Moçambique e
              histórico de garantia, faça login ou cadastre sua conta rapidamente.
            </p>
            <button
              type="button"
              onClick={onRequireAuth}
              className="px-6 py-3 bg-zinc-950 text-white text-sm font-semibold hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              Entrar ou Cadastrar
            </button>
          </div>
        ) : step === 'confirmed' && confirmedOrder ? (
          <div className="p-6 sm:p-8 space-y-6">
            <div className="border border-zinc-950 bg-zinc-50 p-5 flex items-start gap-4">
              <CheckCircle2 className="w-6 h-6 text-zinc-950 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  Pedido Confirmado
                </p>
                <h3 className="font-display text-2xl font-bold text-zinc-950 mt-0.5">
                  Pedido #{confirmedOrder.orderNumber}
                </h3>
                <p className="text-sm text-zinc-600 mt-1">
                  Recibo registrado com segurança na sua conta. Acompanhe o envio em
                  Minha Conta.
                </p>
              </div>
            </div>

            {(confirmedOrder.paymentMethod === 'mpesa' ||
              confirmedOrder.paymentMethod === 'emola' ||
              confirmedOrder.paymentMethod === 'bank_transfer') && (
              <div className="border border-zinc-200 p-5 space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <Smartphone className="w-4 h-4" />
                  <span>Referência para Pagamento em Meticais (MT)</span>
                </div>
                <div className="p-3 bg-zinc-100 border border-zinc-200 font-mono text-xs break-all text-zinc-800">
                  {paymentReference}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(paymentReference);
                    setCopiedRef(true);
                    pushToast('Referência de pagamento copiada.', 'success');
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-zinc-950 text-white text-xs font-semibold hover:bg-zinc-800 cursor-pointer"
                >
                  {copiedRef ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copiar Referência</span>
                    </>
                  )}
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs border-t border-zinc-200 pt-5">
              <div>
                <span className="font-semibold uppercase tracking-wider text-zinc-500 block mb-1">
                  Entrega para
                </span>
                <p className="text-zinc-950 font-medium">{confirmedOrder.customerName}</p>
                <p className="text-zinc-600">
                  {confirmedOrder.addressStreet}, {confirmedOrder.addressNumber}{' '}
                  {confirmedOrder.addressComplement}
                </p>
                <p className="text-zinc-600">
                  {confirmedOrder.addressCity} · {confirmedOrder.addressState}
                </p>
              </div>
              <div>
                <span className="font-semibold uppercase tracking-wider text-zinc-500 block mb-1">
                  Resumo Financeiro
                </span>
                <p className="text-zinc-800">{confirmedOrder.paymentSummary}</p>
                <p className="font-mono text-base font-bold text-zinc-950 tabular-nums mt-1">
                  Total: {formatMZN(confirmedOrder.totalCents)}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-zinc-200">
              <button
                type="button"
                onClick={handleClose}
                className="px-5 py-2.5 border border-zinc-300 text-xs font-semibold hover:border-zinc-950 cursor-pointer"
              >
                Voltar à Loja
              </button>
              <button
                type="button"
                onClick={() => {
                  handleClose();
                  onViewOrders();
                }}
                className="px-5 py-2.5 bg-zinc-950 text-white text-xs font-semibold hover:bg-zinc-800 cursor-pointer"
              >
                Ver Meus Pedidos
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 overflow-y-auto flex-1">
            <div className="lg:col-span-8 p-4 sm:p-7">
              <div className="flex items-center gap-4 text-xs font-semibold pb-4 mb-6 border-b border-zinc-200">
                <button
                  type="button"
                  onClick={() => setStep('shipping')}
                  className={`cursor-pointer ${
                    step === 'shipping' ? 'text-zinc-950 underline underline-offset-4' : 'text-zinc-500'
                  }`}
                >
                  1. Dados e Entrega
                </button>
                <span className="text-zinc-300">/</span>
                <span className={step === 'payment' ? 'text-zinc-950 underline underline-offset-4' : 'text-zinc-400'}>
                  2. Pagamento Seguro
                </span>
              </div>

              {errorMsg && (
                <div className="mb-5 p-3 border border-zinc-900 bg-zinc-100 text-xs text-zinc-950 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {step === 'shipping' ? (
                <form onSubmit={handleProceedToPayment} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-zinc-700 mb-1">
                        Nome completo
                      </label>
                      <input
                        type="text"
                        required
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-zinc-300 focus:outline-none focus:border-zinc-950"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-zinc-700 mb-1">
                        NUIT ou BI
                      </label>
                      <input
                        type="text"
                        required
                        value={customerDocument}
                        onChange={(e) =>
                          setCustomerDocument(e.target.value.slice(0, 20))
                        }
                        placeholder="Ex: 100123456"
                        className="w-full px-3 py-2 text-sm border border-zinc-300 font-mono focus:outline-none focus:border-zinc-950"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-zinc-700 mb-1">
                        Telefone / WhatsApp (+258)
                      </label>
                      <input
                        type="tel"
                        required
                        value={customerPhone}
                        onChange={(e) =>
                          setCustomerPhone(formatPhoneMZ(e.target.value))
                        }
                        placeholder="+258 84 000 0000"
                        className="w-full px-3 py-2 text-sm border border-zinc-300 font-mono focus:outline-none focus:border-zinc-950"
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

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-zinc-700 mb-1">
                        Avenida / Rua / Bairro
                      </label>
                      <input
                        type="text"
                        required
                        value={addressStreet}
                        onChange={(e) => setAddressStreet(e.target.value)}
                        placeholder="Ex: Av. Eduardo Mondlane, Natite"
                        className="w-full px-3 py-2 text-sm border border-zinc-300 focus:outline-none focus:border-zinc-950"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-zinc-700 mb-1">
                        Casa / N.º
                      </label>
                      <input
                        type="text"
                        required
                        value={addressNumber}
                        onChange={(e) => setAddressNumber(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-zinc-300 focus:outline-none focus:border-zinc-950"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-zinc-700 mb-1">
                        Complemento
                      </label>
                      <input
                        type="text"
                        value={addressComplement}
                        onChange={(e) => setAddressComplement(e.target.value)}
                        placeholder="Flat, Oficina..."
                        className="w-full px-3 py-2 text-sm border border-zinc-300 focus:outline-none focus:border-zinc-950"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-zinc-700 mb-1">
                        Cidade / Distrito
                      </label>
                      <input
                        type="text"
                        required
                        value={addressCity}
                        onChange={(e) => setAddressCity(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-zinc-300 focus:outline-none focus:border-zinc-950"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-zinc-700 mb-1">
                        Ponto de Referência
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

                  <div className="pt-2 flex justify-end">
                    <button
                      type="submit"
                      className="px-6 py-3 bg-zinc-950 text-white text-xs sm:text-sm font-semibold hover:bg-zinc-800 transition-colors cursor-pointer"
                    >
                      Continuar para Pagamento
                    </button>
                  </div>
                </form>
              ) : (
                <form onSubmit={handleConfirmOrder} className="space-y-5">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('mpesa')}
                      className={`p-3 border text-left transition-colors cursor-pointer ${
                        paymentMethod === 'mpesa'
                          ? 'border-zinc-950 bg-zinc-950 text-white'
                          : 'border-zinc-300 bg-white text-zinc-900 hover:border-zinc-950'
                      }`}
                    >
                      <Smartphone className="w-4 h-4 mb-1.5" />
                      <span className="block text-xs font-bold">M-Pesa</span>
                      <span className="block text-[11px] opacity-80">5% desc.</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPaymentMethod('emola')}
                      className={`p-3 border text-left transition-colors cursor-pointer ${
                        paymentMethod === 'emola'
                          ? 'border-zinc-950 bg-zinc-950 text-white'
                          : 'border-zinc-300 bg-white text-zinc-900 hover:border-zinc-950'
                      }`}
                    >
                      <Smartphone className="w-4 h-4 mb-1.5" />
                      <span className="block text-xs font-bold">e-Mola</span>
                      <span className="block text-[11px] opacity-80">5% desc.</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPaymentMethod('credit_card')}
                      className={`p-3 border text-left transition-colors cursor-pointer ${
                        paymentMethod === 'credit_card'
                          ? 'border-zinc-950 bg-zinc-950 text-white'
                          : 'border-zinc-300 bg-white text-zinc-900 hover:border-zinc-950'
                      }`}
                    >
                      <CreditCard className="w-4 h-4 mb-1.5" />
                      <span className="block text-xs font-bold">Cartão</span>
                      <span className="block text-[11px] opacity-80">Até 12x</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPaymentMethod('bank_transfer')}
                      className={`p-3 border text-left transition-colors cursor-pointer ${
                        paymentMethod === 'bank_transfer'
                          ? 'border-zinc-950 bg-zinc-950 text-white'
                          : 'border-zinc-300 bg-white text-zinc-900 hover:border-zinc-950'
                      }`}
                    >
                      <Building2 className="w-4 h-4 mb-1.5" />
                      <span className="block text-xs font-bold">Banco</span>
                      <span className="block text-[11px] opacity-80">NIB / IBAN</span>
                    </button>
                  </div>

                  {(paymentMethod === 'mpesa' || paymentMethod === 'emola') && (
                    <div className="p-4 border border-zinc-200 bg-zinc-50 space-y-3">
                      <p className="text-xs text-zinc-700 leading-relaxed">
                        Pagamento instantâneo via{' '}
                        <strong>
                          {paymentMethod === 'mpesa' ? 'M-Pesa (Vodacom)' : 'e-Mola (Movitel)'}
                        </strong>{' '}
                        com <strong>5% de desconto aplicado</strong> em Meticais (MT).
                      </p>
                      <div>
                        <label className="block text-xs font-semibold text-zinc-700 mb-1">
                          Número {paymentMethod === 'mpesa' ? 'Vodacom (84/85)' : 'Movitel (86/87)'}
                        </label>
                        <input
                          type="tel"
                          value={mobileWalletPhone}
                          onChange={(e) =>
                            setMobileWalletPhone(formatPhoneMZ(e.target.value))
                          }
                          placeholder="+258 84 000 0000"
                          className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 font-mono focus:outline-none focus:border-zinc-950"
                        />
                      </div>
                    </div>
                  )}

                  {paymentMethod === 'bank_transfer' && (
                    <div className="p-4 border border-zinc-200 bg-zinc-50 text-xs text-zinc-700 leading-relaxed">
                      Após confirmar o pedido, exibiremos os dados da entidade e referência para
                      transferência via Millennium BIM, BCI ou Standard Bank em Meticais (MT).
                    </div>
                  )}

                  {paymentMethod === 'credit_card' && (
                    <div className="space-y-4 border border-zinc-200 p-4 bg-zinc-50">
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-xs font-semibold text-zinc-700">
                            Número do Cartão
                          </label>
                          {cardNumber.length >= 4 && (
                            <span className="text-xs font-mono font-semibold text-zinc-900">
                              {detectCardBrand(cardNumber)}
                            </span>
                          )}
                        </div>
                        <input
                          type="text"
                          required
                          value={cardNumber}
                          onChange={(e) =>
                            setCardNumber(formatCardNumber(e.target.value))
                          }
                          placeholder="0000 0000 0000 0000"
                          className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 font-mono focus:outline-none focus:border-zinc-950"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-zinc-700 mb-1">
                          Nome impresso no cartão
                        </label>
                        <input
                          type="text"
                          required
                          value={cardHolder}
                          onChange={(e) =>
                            setCardHolder(e.target.value.toUpperCase())
                          }
                          placeholder="COMO NO CARTÃO"
                          className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 uppercase focus:outline-none focus:border-zinc-950"
                        />
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-zinc-700 mb-1">
                            Validade
                          </label>
                          <input
                            type="text"
                            required
                            maxLength={5}
                            value={cardExpiry}
                            onChange={(e) => {
                              const d = e.target.value.replace(/\D/g, '').slice(0, 4);
                              setCardExpiry(
                                d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d
                              );
                            }}
                            placeholder="MM/AA"
                            className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 font-mono focus:outline-none focus:border-zinc-950"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-zinc-700 mb-1">
                            CVV
                          </label>
                          <input
                            type="password"
                            required
                            maxLength={4}
                            value={cardCvv}
                            onChange={(e) =>
                              setCardCvv(e.target.value.replace(/\D/g, '').slice(0, 4))
                            }
                            placeholder="000"
                            className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 font-mono focus:outline-none focus:border-zinc-950"
                          />
                        </div>
                        <div className="col-span-2 sm:col-span-1">
                          <label className="block text-xs font-semibold text-zinc-700 mb-1">
                            Parcelas
                          </label>
                          <select
                            value={installments}
                            onChange={(e) =>
                              setInstallments(parseInt(e.target.value, 10))
                            }
                            className="w-full px-2 py-2 text-sm bg-white border border-zinc-300 font-mono focus:outline-none focus:border-zinc-950"
                          >
                            {[1, 2, 3, 6, 10, 12].map((n) => (
                              <option key={n} value={n}>
                                {n}x {formatMZN(Math.round(totalCents / n))}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <p className="text-[11px] text-zinc-500 flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          Validação local Luhn. Nunca armazenamos número completo ou CVV.
                        </span>
                      </p>
                    </div>
                  )}

                  <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setStep('shipping')}
                      className="w-full sm:w-auto px-4 py-2.5 border border-zinc-300 text-xs font-semibold hover:border-zinc-950 cursor-pointer"
                    >
                      Voltar
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full sm:w-auto px-6 py-3 bg-zinc-950 text-white text-xs sm:text-sm font-semibold hover:bg-zinc-800 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {submitting ? 'Processando Pedido...' : 'Confirmar Pedido Seguro'}
                    </button>
                  </div>
                </form>
              )}
            </div>

            <aside className="lg:col-span-4 bg-zinc-50 border-t lg:border-t-0 lg:border-l border-zinc-200 p-6 flex flex-col justify-between">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 mb-4">
                  Resumo do Pedido ({cart.length}{' '}
                  {cart.length === 1 ? 'item' : 'itens'})
                </h3>
                <div className="space-y-3 mb-6 max-h-60 overflow-y-auto pr-1">
                  {cart.map(({ product, quantity }) => (
                    <div
                      key={product.id}
                      className="flex items-start justify-between gap-2 text-xs"
                    >
                      <span className="text-zinc-700 line-clamp-2">
                        <strong className="font-mono">{quantity}x</strong>{' '}
                        {product.name}
                      </span>
                      <span className="font-mono tabular-nums font-semibold text-zinc-950 shrink-0">
                        {formatMZN(product.priceCents * quantity)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="border-t border-zinc-200 pt-4 space-y-2 text-xs">
                <div className="flex justify-between text-zinc-600">
                  <span>Subtotal</span>
                  <span className="font-mono tabular-nums">
                    {formatMZN(cartSubtotalCents)}
                  </span>
                </div>
                {discountCents > 0 && (
                  <div className="flex justify-between text-zinc-900 font-medium">
                    <span>Desconto (5%)</span>
                    <span className="font-mono tabular-nums">
                      -{formatMZN(discountCents)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-zinc-600">
                  <span>Entrega</span>
                  <span className="font-mono tabular-nums">
                    {shippingCents === 0 ? 'Grátis' : formatMZN(shippingCents)}
                  </span>
                </div>
                <div className="flex justify-between text-sm font-bold text-zinc-950 pt-2 border-t border-zinc-200">
                  <span>Total</span>
                  <span className="font-mono tabular-nums">
                    {formatMZN(totalCents)}
                  </span>
                </div>
              </div>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
};
