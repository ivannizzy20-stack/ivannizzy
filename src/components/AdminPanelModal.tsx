import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  Check,
  ClipboardList,
  Edit3,
  Film,
  ImagePlus,
  LayoutDashboard,
  Package,
  PackagePlus,
  Shield,
  Trash2,
  TrendingUp,
  Upload,
  Users,
  Video,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { BOOTSTRAPPED_ADMIN_EMAIL } from '../lib/firebase';
import { OrderStatus, Product, ProductCategory, PromoVideoSourceType } from '../types';
import {
  ORDER_STATUS_LABELS,
  PRODUCT_LIMITS,
  PROMO_VIDEO_LIMITS,
  compressImageToDataUrl,
  formatBytesMB,
  formatMZN,
  parsePromoVideoUrl,
  validatePromoVideoFile,
} from '../lib/validation';
import { ResilientImage } from './ResilientImage';

export type AdminPanelTab =
  | 'dashboard'
  | 'create'
  | 'catalog'
  | 'orders'
  | 'video'
  | 'admins';

interface AdminPanelModalProps {
  open: boolean;
  onClose: () => void;
  initialTab?: AdminPanelTab;
}

export const AdminPanelModal: React.FC<AdminPanelModalProps> = ({
  open,
  onClose,
  initialTab = 'dashboard',
}) => {
  const {
    isAdmin,
    isPrimaryAdmin,
    adminConfig,
    products,
    orders,
    registeredUsers,
    usersLoading,
    createProduct,
    updateProduct,
    quickUpdatePriceAndStock,
    deleteProduct,
    fetchProductPhotos,
    promoVideo,
    promoVideoPlayableUrl,
    savePromoVideo,
    deletePromoVideo,
    updateOrderStatus,
    addAdditionalAdmin,
    removeAdditionalAdmin,
    pushToast,
  } = useStore();

  const [tab, setTab] = useState<AdminPanelTab>(initialTab);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [newAdminEmailInput, setNewAdminEmailInput] = useState('');
  const [newAdminNameInput, setNewAdminNameInput] = useState('');
  const [newAdminPasswordInput, setNewAdminPasswordInput] = useState('');
  const [savingAdmins, setSavingAdmins] = useState(false);
  const [removingAdminEmail, setRemovingAdminEmail] = useState<string | null>(null);
  const [adminErrorMsg, setAdminErrorMsg] = useState('');

  // Promo video state
  const [videoTitle, setVideoTitle] = useState('');
  const [videoSubtitle, setVideoSubtitle] = useState('');
  const [videoSourceType, setVideoSourceType] = useState<PromoVideoSourceType>('upload');
  const [videoUrlInput, setVideoUrlInput] = useState('');
  const [selectedVideoFile, setSelectedVideoFile] = useState<File | null>(null);
  const [videoLocalPreviewUrl, setVideoLocalPreviewUrl] = useState('');
  const [uploadProgressPct, setUploadProgressPct] = useState<number | null>(null);
  const [uploadProgressText, setUploadProgressText] = useState('');
  const [savingVideo, setSavingVideo] = useState(false);
  const [videoErrorMsg, setVideoErrorMsg] = useState('');
  const videoFileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (promoVideo) {
      setVideoTitle(promoVideo.title || '');
      setVideoSubtitle(promoVideo.subtitle || '');
      setVideoSourceType(promoVideo.sourceType);
      setVideoUrlInput(promoVideo.sourceType === 'url' ? promoVideo.videoUrl || '' : '');
    }
  }, [promoVideo]);

  useEffect(() => {
    return () => {
      if (videoLocalPreviewUrl) {
        URL.revokeObjectURL(videoLocalPreviewUrl);
      }
    };
  }, [videoLocalPreviewUrl]);

  const [quickEditId, setQuickEditId] = useState<string | null>(null);
  const [quickPrice, setQuickPrice] = useState('');
  const [quickStock, setQuickStock] = useState('');

  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [category, setCategory] = useState<ProductCategory>('scanner');
  const [brand, setBrand] = useState('Oficina auto Scanner');
  const [priceMzn, setPriceMzn] = useState('');
  const [stock, setStock] = useState('10');
  const [compatibility, setCompatibility] = useState('');
  const [warranty, setWarranty] = useState('12 meses garantia oficial');
  const [description, setDescription] = useState('');
  const [galleryImages, setGalleryImages] = useState<string[]>([]);
  const [urlInput, setUrlInput] = useState('');
  const [featured, setFeatured] = useState(true);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadProgress, setUploadProgress] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const dashboardStats = useMemo(() => {
    const activeOrders = orders.filter((o) => o.status !== 'cancelled');
    const totalRevenueCents = activeOrders.reduce((sum, o) => sum + o.totalCents, 0);
    const confirmedOrdersCount = orders.filter((o) =>
      ['paid', 'preparing', 'shipped', 'delivered'].includes(o.status)
    ).length;
    const pendingOrdersCount = orders.filter((o) => o.status === 'pending').length;

    const scanners = products.filter((p) => p.category === 'scanner');
    const parts = products.filter((p) => p.category === 'part');
    const totalStockUnits = products.reduce((sum, p) => sum + p.stock, 0);
    const inventoryValueCents = products.reduce(
      (sum, p) => sum + p.priceCents * p.stock,
      0
    );
    const scannersStockValueCents = scanners.reduce(
      (sum, p) => sum + p.priceCents * p.stock,
      0
    );
    const partsStockValueCents = parts.reduce(
      (sum, p) => sum + p.priceCents * p.stock,
      0
    );
    const lowStockProducts = [...products]
      .filter((p) => p.stock <= 3)
      .sort((a, b) => a.stock - b.stock);

    const statusSummary = (Object.keys(ORDER_STATUS_LABELS) as OrderStatus[]).map(
      (statusKey) => {
        const matched = orders.filter((o) => o.status === statusKey);
        return {
          status: statusKey,
          label: ORDER_STATUS_LABELS[statusKey],
          count: matched.length,
          totalCents: matched.reduce((sum, o) => sum + o.totalCents, 0),
        };
      }
    );

    return {
      totalRevenueCents,
      activeOrdersCount: activeOrders.length,
      confirmedOrdersCount,
      pendingOrdersCount,
      scannersCount: scanners.length,
      partsCount: parts.length,
      totalStockUnits,
      inventoryValueCents,
      scannersStockValueCents,
      partsStockValueCents,
      lowStockProducts,
      statusSummary,
    };
  }, [orders, products]);

  const additionalAdminsList = useMemo(() => {
    if (adminConfig?.additionalAdmins && adminConfig.additionalAdmins.length > 0) {
      return adminConfig.additionalAdmins;
    }
    if (adminConfig?.secondAdminEmail) {
      return [
        {
          email: adminConfig.secondAdminEmail,
          name: adminConfig.secondAdminName || '',
        },
      ];
    }
    return [];
  }, [adminConfig]);

  const totalAdminsCount = 1 + additionalAdminsList.length;

  if (!open || !isAdmin) return null;

  const parseMznToCents = (raw: string): number => {
    const cleaned = raw.trim().replace(/\s/g, '');
    const normalized =
      cleaned.includes(',') && cleaned.includes('.')
        ? cleaned.replace(/\./g, '').replace(',', '.')
        : cleaned.replace(',', '.');
    const num = parseFloat(normalized);
    return Number.isFinite(num) ? Math.round(num * 100) : NaN;
  };

  const livePriceCents = parseMznToCents(priceMzn);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setSku('');
    setCategory('scanner');
    setBrand('Oficina auto Scanner');
    setPriceMzn('');
    setStock('10');
    setCompatibility('');
    setWarranty('12 meses garantia oficial');
    setDescription('');
    setGalleryImages([]);
    setUrlInput('');
    setUploadProgress('');
    setFeatured(true);
    setErrorMsg('');
  };

  const startEdit = async (p: Product) => {
    setEditingId(p.id);
    setName(p.name);
    setSku(p.sku);
    setCategory(p.category);
    setBrand(p.brand);
    setPriceMzn((p.priceCents / 100).toFixed(2).replace('.', ','));
    setStock(String(p.stock));
    setCompatibility(p.compatibility);
    setWarranty(p.warranty);
    setDescription(p.description);
    setGalleryImages([p.imageUrl]);
    setUrlInput('');
    setFeatured(p.featured);
    setErrorMsg('');
    setTab('create');

    try {
      const storedPhotos = await fetchProductPhotos(p.id);
      if (storedPhotos.length > 0) {
        setGalleryImages(storedPhotos);
      }
    } catch {
      // Fallback already populated with cover photo
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setErrorMsg('');
    const remainingSlots = PRODUCT_LIMITS.maxPhotos - galleryImages.length;
    if (remainingSlots <= 0) {
      setErrorMsg(`Limite máximo de ${PRODUCT_LIMITS.maxPhotos} fotos atingido.`);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    const filesToProcess = files.slice(0, remainingSlots);
    setUploadingImage(true);
    const loaded: string[] = [];

    try {
      for (let i = 0; i < filesToProcess.length; i++) {
        setUploadProgress(`Processando ${i + 1} de ${filesToProcess.length} fotos...`);
        const compressed = await compressImageToDataUrl(filesToProcess[i]);
        loaded.push(compressed);
      }

      setGalleryImages((prev) => [...prev, ...loaded].slice(0, PRODUCT_LIMITS.maxPhotos));
      pushToast(
        `${loaded.length} ${loaded.length === 1 ? 'foto adicionada' : 'fotos adicionadas'} com sucesso.`,
        'success'
      );

      if (files.length > remainingSlots) {
        setErrorMsg(
          `Apenas ${remainingSlots} fotos foram adicionadas para respeitar o máximo de ${PRODUCT_LIMITS.maxPhotos} fotos por produto.`
        );
      }
    } catch (err) {
      if (loaded.length > 0) {
        setGalleryImages((prev) => [...prev, ...loaded].slice(0, PRODUCT_LIMITS.maxPhotos));
      }
      setErrorMsg(
        err instanceof Error ? err.message : 'Não foi possível carregar todas as imagens.'
      );
    } finally {
      setUploadingImage(false);
      setUploadProgress('');
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleAddUrlPhoto = () => {
    const clean = urlInput.trim();
    if (!clean) return;
    if (!clean.startsWith('https://')) {
      setErrorMsg('A URL da foto deve começar com https://');
      return;
    }
    if (galleryImages.length >= PRODUCT_LIMITS.maxPhotos) {
      setErrorMsg(`Limite máximo de ${PRODUCT_LIMITS.maxPhotos} fotos por produto.`);
      return;
    }
    setErrorMsg('');
    setGalleryImages((prev) => [...prev, clean]);
    setUrlInput('');
  };

  const setAsCoverPhoto = (idx: number) => {
    if (idx === 0) return;
    setGalleryImages((prev) => {
      const next = [...prev];
      const [chosen] = next.splice(idx, 1);
      return [chosen, ...next];
    });
  };

  const removePhotoAt = (idx: number) => {
    setGalleryImages((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmitProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const priceCents = parseMznToCents(priceMzn);
    const parsedStock = parseInt(stock, 10);

    if (!Number.isFinite(priceCents) || priceCents < 100) {
      setErrorMsg('Informe um preço válido em Meticais (ex: 15000,00).');
      return;
    }

    if (galleryImages.length === 0) {
      setErrorMsg('Envie pelo menos 1 foto do seu dispositivo ou adicione uma URL HTTPS.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        name,
        sku: sku.toUpperCase(),
        category,
        brand,
        priceCents,
        stock: Number.isFinite(parsedStock) ? parsedStock : 0,
        compatibility,
        warranty,
        description,
        imageUrl: galleryImages[0],
        images: galleryImages,
        featured,
      };
      if (editingId) {
        await updateProduct(editingId, payload);
      } else {
        await createProduct(payload);
      }
      resetForm();
      setTab('catalog');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Erro ao salvar produto.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const startQuickEdit = (p: Product) => {
    setQuickEditId(p.id);
    setQuickPrice((p.priceCents / 100).toFixed(2).replace('.', ','));
    setQuickStock(String(p.stock));
  };

  const saveQuickEdit = async (productId: string) => {
    const cents = parseMznToCents(quickPrice);
    const stk = parseInt(quickStock, 10);
    if (!Number.isFinite(cents) || cents < 100) {
      pushToast('Preço em Meticais inválido.', 'error');
      return;
    }
    if (!Number.isInteger(stk) || stk < 0) {
      pushToast('Quantidade em estoque inválida.', 'error');
      return;
    }
    await quickUpdatePriceAndStock(productId, cents, stk);
    setQuickEditId(null);
  };

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminErrorMsg('');
    if (!newAdminEmailInput.trim()) {
      setAdminErrorMsg('Informe o e-mail do novo administrador.');
      return;
    }
    if (newAdminPasswordInput.trim() && newAdminPasswordInput.trim().length < 6) {
      setAdminErrorMsg('A senha inicial deve ter pelo menos 6 caracteres.');
      return;
    }
    setSavingAdmins(true);
    try {
      await addAdditionalAdmin(
        newAdminEmailInput,
        newAdminNameInput,
        newAdminPasswordInput
      );
      setNewAdminEmailInput('');
      setNewAdminNameInput('');
      setNewAdminPasswordInput('');
    } catch (err) {
      setAdminErrorMsg(
        err instanceof Error ? err.message : 'Erro ao adicionar administrador.'
      );
    } finally {
      setSavingAdmins(false);
    }
  };

  const handleRemoveAdditionalAdmin = async (email: string) => {
    setAdminErrorMsg('');
    setRemovingAdminEmail(email);
    try {
      await removeAdditionalAdmin(email);
    } catch (err) {
      setAdminErrorMsg(
        err instanceof Error ? err.message : 'Erro ao remover administrador.'
      );
    } finally {
      setRemovingAdminEmail(null);
    }
  };

  const handleVideoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setVideoErrorMsg('');
    try {
      validatePromoVideoFile(file);
      if (videoLocalPreviewUrl) {
        URL.revokeObjectURL(videoLocalPreviewUrl);
      }
      const nextPreview = URL.createObjectURL(file);
      setVideoSourceType('upload');
      setSelectedVideoFile(file);
      setVideoLocalPreviewUrl(nextPreview);
      pushToast(`Vídeo selecionado (${formatBytesMB(file.size)}).`, 'success');
    } catch (err) {
      setVideoErrorMsg(
        err instanceof Error ? err.message : 'Não foi possível selecionar o vídeo.'
      );
    } finally {
      if (videoFileInputRef.current) videoFileInputRef.current.value = '';
    }
  };

  const handleSubmitPromoVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    setVideoErrorMsg('');

    if (videoTitle.trim().length < PROMO_VIDEO_LIMITS.titleMin) {
      setVideoErrorMsg('Informe um título para a publicidade.');
      return;
    }

    if (videoSourceType === 'url') {
      const parsed = parsePromoVideoUrl(videoUrlInput);
      if (!parsed) {
        setVideoErrorMsg(
          'Informe um link HTTPS válido (YouTube, Vimeo ou arquivo .mp4).'
        );
        return;
      }
    } else if (
      !selectedVideoFile &&
      !(promoVideo?.sourceType === 'upload' && promoVideoPlayableUrl)
    ) {
      setVideoErrorMsg('Selecione um vídeo do dispositivo (até 250 MB) ou cole um link HTTPS.');
      return;
    }

    setSavingVideo(true);
    setUploadProgressPct(null);
    setUploadProgressText('');
    try {
      await savePromoVideo({
        title: videoTitle,
        subtitle: videoSubtitle,
        sourceType: videoSourceType,
        videoUrl: videoSourceType === 'url' ? videoUrlInput : '',
        videoFile: selectedVideoFile,
        keepExistingUpload:
          videoSourceType === 'upload' &&
          !selectedVideoFile &&
          promoVideo?.sourceType === 'upload',
        onUploadProgress: (pct, loaded, total) => {
          setUploadProgressPct(pct);
          setUploadProgressText(
            `Enviando ${pct}% (${formatBytesMB(loaded)} / ${formatBytesMB(total)})`
          );
        },
      });
      setSelectedVideoFile(null);
    } catch (err) {
      setVideoErrorMsg(
        err instanceof Error ? err.message : 'Erro ao publicar vídeo.'
      );
    } finally {
      setSavingVideo(false);
      setUploadProgressPct(null);
      setUploadProgressText('');
    }
  };

  const handleRemovePromoVideo = async () => {
    setVideoErrorMsg('');
    setSavingVideo(true);
    try {
      await deletePromoVideo();
      setVideoTitle('');
      setVideoSubtitle('');
      setVideoUrlInput('');
      setSelectedVideoFile(null);
      if (videoLocalPreviewUrl) {
        URL.revokeObjectURL(videoLocalPreviewUrl);
        setVideoLocalPreviewUrl('');
      }
    } catch (err) {
      setVideoErrorMsg(
        err instanceof Error ? err.message : 'Erro ao remover vídeo.'
      );
    } finally {
      setSavingVideo(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-0 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Painel Administrativo"
    >
      <div className="bg-white text-zinc-950 w-full max-w-5xl h-[100dvh] sm:h-auto sm:max-h-[92dvh] flex flex-col border-0 sm:border border-zinc-200 my-auto overflow-hidden">
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-zinc-950 text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Shield className="w-4 h-4 text-white shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-sm sm:text-lg font-bold tracking-tight truncate">
                Painel Administrativo · Oficina auto Scanner (MZN)
              </h2>
              <p className="text-[11px] text-zinc-400 truncate">
                Acesso ativo: {isPrimaryAdmin ? 'Admin Principal' : 'Administrador'} ({totalAdminsCount}{' '}
                {totalAdminsCount === 1 ? 'conta ativa' : 'contas ativas'})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar painel administrativo"
            className="p-1.5 text-zinc-400 hover:text-white shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-4 sm:px-6 pt-3 border-b border-zinc-200 flex items-center gap-5 sm:gap-6 overflow-x-auto whitespace-nowrap bg-zinc-50 shrink-0">
          <button
            type="button"
            onClick={() => setTab('dashboard')}
            className={`pb-3 text-xs sm:text-sm font-semibold border-b-2 transition-colors cursor-pointer flex items-center gap-2 shrink-0 ${
              tab === 'dashboard'
                ? 'border-zinc-950 text-zinc-950'
                : 'border-transparent text-zinc-500 hover:text-zinc-950'
            }`}
          >
            <LayoutDashboard className="w-4 h-4" />
            <span>Dashboard</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('create')}
            className={`pb-3 text-xs sm:text-sm font-semibold border-b-2 transition-colors cursor-pointer flex items-center gap-2 shrink-0 ${
              tab === 'create'
                ? 'border-zinc-950 text-zinc-950'
                : 'border-transparent text-zinc-500 hover:text-zinc-950'
            }`}
          >
            <PackagePlus className="w-4 h-4" />
            <span>
              {editingId ? 'Editar Item' : 'Adicionar Scanner / Peça'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setTab('catalog')}
            className={`pb-3 text-xs sm:text-sm font-semibold border-b-2 transition-colors cursor-pointer flex items-center gap-2 shrink-0 ${
              tab === 'catalog'
                ? 'border-zinc-950 text-zinc-950'
                : 'border-transparent text-zinc-500 hover:text-zinc-950'
            }`}
          >
            <Edit3 className="w-4 h-4" />
            <span>Catálogo ({products.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('orders')}
            className={`pb-3 text-xs sm:text-sm font-semibold border-b-2 transition-colors cursor-pointer flex items-center gap-2 shrink-0 ${
              tab === 'orders'
                ? 'border-zinc-950 text-zinc-950'
                : 'border-transparent text-zinc-500 hover:text-zinc-950'
            }`}
          >
            <ClipboardList className="w-4 h-4" />
            <span>Pedidos ({orders.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('video')}
            className={`pb-3 text-xs sm:text-sm font-semibold border-b-2 transition-colors cursor-pointer flex items-center gap-2 shrink-0 ${
              tab === 'video'
                ? 'border-zinc-950 text-zinc-950'
                : 'border-transparent text-zinc-500 hover:text-zinc-950'
            }`}
          >
            <Film className="w-4 h-4" />
            <span>Vídeo Publicidade</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('admins')}
            className={`pb-3 text-xs sm:text-sm font-semibold border-b-2 transition-colors cursor-pointer flex items-center gap-2 shrink-0 ${
              tab === 'admins'
                ? 'border-zinc-950 text-zinc-950'
                : 'border-transparent text-zinc-500 hover:text-zinc-950'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Administradores ({totalAdminsCount})</span>
          </button>
        </div>

        <div className="p-4 sm:p-6 flex-1 overflow-y-auto">
          {tab === 'dashboard' && (
            <div className="space-y-6">
              {/* Top 4 KPI Metric Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="border border-zinc-950 bg-zinc-950 text-white p-4 sm:p-5 flex flex-col justify-between">
                  <div className="flex items-center justify-between gap-2 text-xs text-zinc-400">
                    <span className="uppercase tracking-wider font-semibold">
                      Receita em Pedidos
                    </span>
                    <TrendingUp className="w-4 h-4 text-white shrink-0" />
                  </div>
                  <p className="font-mono text-2xl font-bold tabular-nums mt-3">
                    {formatMZN(dashboardStats.totalRevenueCents)}
                  </p>
                  <p className="text-[11px] text-zinc-400 mt-1.5 tabular-nums">
                    {dashboardStats.activeOrdersCount} pedidos ativos ·{' '}
                    {dashboardStats.confirmedOrdersCount} aprovados/concluídos
                  </p>
                </div>

                <div className="border border-zinc-200 bg-white p-4 sm:p-5 flex flex-col justify-between">
                  <div className="flex items-center justify-between gap-2 text-xs text-zinc-500">
                    <span className="uppercase tracking-wider font-semibold">
                      Pedidos Recebidos
                    </span>
                    <ClipboardList className="w-4 h-4 text-zinc-950 shrink-0" />
                  </div>
                  <p className="font-mono text-2xl font-bold text-zinc-950 tabular-nums mt-3">
                    {orders.length}
                  </p>
                  <p className="text-[11px] text-zinc-600 mt-1.5 tabular-nums">
                    {dashboardStats.pendingOrdersCount > 0
                      ? `${dashboardStats.pendingOrdersCount} aguardando confirmação`
                      : 'Nenhum pedido pendente'}
                  </p>
                </div>

                <div className="border border-zinc-200 bg-white p-4 sm:p-5 flex flex-col justify-between">
                  <div className="flex items-center justify-between gap-2 text-xs text-zinc-500">
                    <span className="uppercase tracking-wider font-semibold">
                      Catálogo & Estoque
                    </span>
                    <Package className="w-4 h-4 text-zinc-950 shrink-0" />
                  </div>
                  <p className="font-mono text-2xl font-bold text-zinc-950 tabular-nums mt-3">
                    {products.length}{' '}
                    <span className="text-sm font-normal text-zinc-500">itens</span>
                  </p>
                  <p className="text-[11px] text-zinc-600 mt-1.5 tabular-nums">
                    {dashboardStats.scannersCount} scanners · {dashboardStats.partsCount}{' '}
                    peças · {dashboardStats.totalStockUnits} un.
                  </p>
                </div>

                <div className="border border-zinc-200 bg-white p-4 sm:p-5 flex flex-col justify-between">
                  <div className="flex items-center justify-between gap-2 text-xs text-zinc-500">
                    <span className="uppercase tracking-wider font-semibold">
                      Contas & Publicidade
                    </span>
                    <Users className="w-4 h-4 text-zinc-950 shrink-0" />
                  </div>
                  <p className="font-mono text-2xl font-bold text-zinc-950 tabular-nums mt-3">
                    {usersLoading ? '...' : registeredUsers.length}{' '}
                    <span className="text-sm font-normal text-zinc-500">contas</span>
                  </p>
                  <p className="text-[11px] text-zinc-600 mt-1.5 truncate">
                    Vídeo:{' '}
                    <strong className="text-zinc-950">
                      {promoVideo ? 'Publicado na loja' : 'Não publicado'}
                    </strong>
                  </p>
                </div>
              </div>

              {/* Middle Row: Catalog & Orders Analytics + Quick Actions & Stock Alerts */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 space-y-6">
                  {/* Category & Inventory Valuation */}
                  <div className="border border-zinc-200 bg-white p-4 sm:p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-3">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-950">
                        Distribuição do Catálogo & Valor em Estoque
                      </h3>
                      <span className="font-mono text-xs font-bold text-zinc-950 tabular-nums">
                        {formatMZN(dashboardStats.inventoryValueCents)}
                      </span>
                    </div>

                    <div className="space-y-3">
                      <div>
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="font-medium text-zinc-800">
                            Scanners Automotivos ({dashboardStats.scannersCount})
                          </span>
                          <span className="font-mono text-zinc-700 tabular-nums">
                            {formatMZN(dashboardStats.scannersStockValueCents)}
                          </span>
                        </div>
                        <div className="w-full h-2 bg-zinc-100 overflow-hidden">
                          <div
                            className="h-full bg-zinc-950 transition-all"
                            style={{
                              width: `${
                                products.length > 0
                                  ? Math.round(
                                      (dashboardStats.scannersCount / products.length) *
                                        100
                                    )
                                  : 0
                              }%`,
                            }}
                          />
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="font-medium text-zinc-800">
                            Peças Automotivas ({dashboardStats.partsCount})
                          </span>
                          <span className="font-mono text-zinc-700 tabular-nums">
                            {formatMZN(dashboardStats.partsStockValueCents)}
                          </span>
                        </div>
                        <div className="w-full h-2 bg-zinc-100 overflow-hidden">
                          <div
                            className="h-full bg-zinc-500 transition-all"
                            style={{
                              width: `${
                                products.length > 0
                                  ? Math.round(
                                      (dashboardStats.partsCount / products.length) * 100
                                    )
                                  : 0
                              }%`,
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Order Status Distribution */}
                  <div className="border border-zinc-200 bg-white p-4 sm:p-5 space-y-4">
                    <div className="flex items-center justify-between gap-2 border-b border-zinc-100 pb-3">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-950">
                        Pedidos por Status
                      </h3>
                      <button
                        type="button"
                        onClick={() => setTab('orders')}
                        className="text-xs font-semibold text-zinc-950 hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        <span>Gerir Pedidos</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {orders.length === 0 ? (
                      <p className="text-xs text-zinc-500 py-4">
                        Os indicadores por status aparecerão assim que houver pedidos registrados.
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {dashboardStats.statusSummary.map((row) => {
                          const pct =
                            orders.length > 0
                              ? Math.round((row.count / orders.length) * 100)
                              : 0;
                          return (
                            <div key={row.status} className="space-y-1">
                              <div className="flex items-center justify-between text-xs">
                                <span className="text-zinc-700">
                                  {row.label}{' '}
                                  <strong className="font-mono text-zinc-950">
                                    ({row.count})
                                  </strong>
                                </span>
                                <span className="font-mono text-zinc-700 tabular-nums">
                                  {formatMZN(row.totalCents)}
                                </span>
                              </div>
                              <div className="w-full h-1.5 bg-zinc-100 overflow-hidden">
                                <div
                                  className={`h-full ${
                                    row.status === 'cancelled'
                                      ? 'bg-zinc-400'
                                      : 'bg-zinc-950'
                                  }`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                {/* Quick Actions & Low Stock Alerts */}
                <div className="lg:col-span-5 space-y-6">
                  <div className="border border-zinc-200 bg-zinc-50 p-4 sm:p-5 space-y-3">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-950">
                      Ações Rápidas
                    </h3>
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          resetForm();
                          setTab('create');
                        }}
                        className="p-3 bg-zinc-950 text-white text-left hover:bg-zinc-800 transition-colors cursor-pointer"
                      >
                        <PackagePlus className="w-4 h-4 mb-1.5" />
                        <span className="block text-xs font-semibold">Novo Produto</span>
                        <span className="block text-[10px] text-zinc-300">
                          Scanner ou Peça
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setTab('catalog')}
                        className="p-3 bg-white border border-zinc-300 text-zinc-950 text-left hover:border-zinc-950 transition-colors cursor-pointer"
                      >
                        <Edit3 className="w-4 h-4 mb-1.5" />
                        <span className="block text-xs font-semibold">Editar Preços</span>
                        <span className="block text-[10px] text-zinc-500">
                          {products.length} cadastrados
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setTab('video')}
                        className="p-3 bg-white border border-zinc-300 text-zinc-950 text-left hover:border-zinc-950 transition-colors cursor-pointer"
                      >
                        <Film className="w-4 h-4 mb-1.5" />
                        <span className="block text-xs font-semibold">
                          Mini Vídeo
                        </span>
                        <span className="block text-[10px] text-zinc-500">
                          {promoVideo ? 'Publicado' : 'Publicar até 250 MB'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setTab('admins')}
                        className="p-3 bg-white border border-zinc-300 text-zinc-950 text-left hover:border-zinc-950 transition-colors cursor-pointer"
                      >
                        <Users className="w-4 h-4 mb-1.5" />
                        <span className="block text-xs font-semibold">
                          Administradores
                        </span>
                        <span className="block text-[10px] text-zinc-500">
                          {totalAdminsCount}{' '}
                          {totalAdminsCount === 1 ? 'ativo (Principal)' : 'ativos'}
                        </span>
                      </button>
                    </div>
                  </div>

                  <div className="border border-zinc-200 bg-white p-4 sm:p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2 border-b border-zinc-100 pb-2.5">
                      <div className="flex items-center gap-1.5">
                        <AlertTriangle className="w-4 h-4 text-zinc-950 shrink-0" />
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-950">
                          Alertas de Estoque ({dashboardStats.lowStockProducts.length})
                        </h3>
                      </div>
                    </div>

                    {dashboardStats.lowStockProducts.length === 0 ? (
                      <p className="text-xs text-zinc-500 py-3">
                        {products.length === 0
                          ? 'Publique produtos para acompanhar os níveis de estoque.'
                          : 'Todos os produtos possuem estoque confortável (acima de 3 unidades).'}
                      </p>
                    ) : (
                      <div className="space-y-2 max-h-56 overflow-y-auto">
                        {dashboardStats.lowStockProducts.map((item) => (
                          <div
                            key={item.id}
                            className="flex items-center justify-between gap-3 p-2.5 border border-zinc-200 bg-zinc-50 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="font-semibold text-zinc-950 truncate">
                                {item.name}
                              </p>
                              <p className="font-mono text-[11px] text-zinc-600">
                                {item.sku} ·{' '}
                                <strong className="text-zinc-950">
                                  {item.stock === 0
                                    ? 'Esgotado'
                                    : `${item.stock} un. restante(s)`}
                                </strong>
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => void startEdit(item)}
                              className="px-2.5 py-1 border border-zinc-950 text-zinc-950 font-semibold hover:bg-zinc-950 hover:text-white transition-colors shrink-0 cursor-pointer"
                            >
                              Repor
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Bottom Row: Recent Orders & Registered Accounts */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="border border-zinc-200 bg-white p-4 sm:p-5 space-y-3">
                  <div className="flex items-center justify-between border-b border-zinc-100 pb-2.5">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-950">
                      Últimos Pedidos
                    </h3>
                    <button
                      type="button"
                      onClick={() => setTab('orders')}
                      className="text-xs font-semibold text-zinc-950 hover:underline cursor-pointer"
                    >
                      Ver todos ({orders.length})
                    </button>
                  </div>

                  {orders.length === 0 ? (
                    <p className="text-xs text-zinc-500 py-4">
                      Nenhum pedido registrado ainda.
                    </p>
                  ) : (
                    <div className="divide-y divide-zinc-100">
                      {orders.slice(0, 5).map((order) => (
                        <div
                          key={order.id}
                          className="py-2.5 flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-zinc-950 truncate">
                              <span className="font-mono">#{order.orderNumber}</span> ·{' '}
                              {order.customerName}
                            </p>
                            <p className="text-[11px] text-zinc-500 truncate">
                              {ORDER_STATUS_LABELS[order.status] || order.status} ·{' '}
                              {order.addressState}
                            </p>
                          </div>
                          <span className="font-mono font-bold text-zinc-950 tabular-nums shrink-0">
                            {formatMZN(order.totalCents)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="border border-zinc-200 bg-white p-4 sm:p-5 space-y-3">
                  <div className="flex items-center justify-between border-b border-zinc-100 pb-2.5">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-950">
                      Clientes Cadastrados ({registeredUsers.length})
                    </h3>
                  </div>

                  {usersLoading ? (
                    <p className="text-xs text-zinc-500 py-4">
                      Carregando contas...
                    </p>
                  ) : registeredUsers.length === 0 ? (
                    <p className="text-xs text-zinc-500 py-4">
                      Nenhuma conta cadastrada no momento.
                    </p>
                  ) : (
                    <div className="divide-y divide-zinc-100 max-h-60 overflow-y-auto">
                      {registeredUsers.slice(0, 8).map((u) => (
                        <div
                          key={u.uid}
                          className="py-2.5 flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-zinc-950 truncate">
                              {u.name}
                            </p>
                            <p className="text-[11px] text-zinc-500 truncate">
                              {u.email}
                            </p>
                          </div>
                          <span className="font-mono text-[11px] text-zinc-600 shrink-0">
                            {u.phone || u.addressState || 'Conta ativa'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {tab === 'create' && (
            <form onSubmit={handleSubmitProduct} className="space-y-5">
              {errorMsg && (
                <div className="p-3 border border-zinc-900 bg-zinc-100 text-xs text-zinc-950 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                <div className="md:col-span-7 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-zinc-700 mb-1">
                        Categoria
                      </label>
                      <select
                        value={category}
                        onChange={(e) =>
                          setCategory(e.target.value as ProductCategory)
                        }
                        className="w-full px-3 py-2 text-sm border border-zinc-300 bg-white focus:outline-none focus:border-zinc-950"
                      >
                        <option value="scanner">Scanner Automotivo</option>
                        <option value="part">Peça Automotiva</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-zinc-700 mb-1">
                        Código SKU
                      </label>
                      <input
                        type="text"
                        required
                        value={sku}
                        onChange={(e) => setSku(e.target.value.toUpperCase())}
                        placeholder="EX: OAS-SCN-950"
                        className="w-full px-3 py-2 text-sm border border-zinc-300 font-mono uppercase focus:outline-none focus:border-zinc-950"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">
                      Nome do Scanner ou Peça
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Ex: Scanner Automotivo OBD2 Bi-Direcional"
                      className="w-full px-3 py-2 text-sm border border-zinc-300 focus:outline-none focus:border-zinc-950"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-zinc-700 mb-1">
                        Marca / Fabricante
                      </label>
                      <input
                        type="text"
                        required
                        value={brand}
                        onChange={(e) => setBrand(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-zinc-300 focus:outline-none focus:border-zinc-950"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-zinc-700 mb-1">
                        Preço em Metical (MT)
                      </label>
                      <input
                        type="text"
                        required
                        value={priceMzn}
                        onChange={(e) => setPriceMzn(e.target.value)}
                        placeholder="Ex: 25000,00"
                        className="w-full px-3 py-2 text-sm border border-zinc-300 font-mono focus:outline-none focus:border-zinc-950"
                      />
                      {Number.isFinite(livePriceCents) && livePriceCents >= 100 && (
                        <span className="text-[11px] font-mono text-zinc-500 mt-1 block tabular-nums">
                          Exibição: {formatMZN(livePriceCents)}
                        </span>
                      )}
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-zinc-700 mb-1">
                        Estoque (un.)
                      </label>
                      <input
                        type="number"
                        required
                        min={0}
                        max={100000}
                        value={stock}
                        onChange={(e) => setStock(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-zinc-300 font-mono focus:outline-none focus:border-zinc-950"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-zinc-700 mb-1">
                        Compatibilidade / Protocolos
                      </label>
                      <input
                        type="text"
                        required
                        value={compatibility}
                        onChange={(e) => setCompatibility(e.target.value)}
                        placeholder="OBD2 · CAN-FD · Linha Leve e Diesel"
                        className="w-full px-3 py-2 text-sm border border-zinc-300 focus:outline-none focus:border-zinc-950"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-zinc-700 mb-1">
                        Garantia
                      </label>
                      <input
                        type="text"
                        required
                        value={warranty}
                        onChange={(e) => setWarranty(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-zinc-300 focus:outline-none focus:border-zinc-950"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">
                      Descrição Técnica
                    </label>
                    <textarea
                      required
                      rows={3}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Detalhe funções diagnósticas, aplicação mecânica e itens inclusos..."
                      className="w-full px-3 py-2 text-sm border border-zinc-300 focus:outline-none focus:border-zinc-950"
                    />
                  </div>
                </div>

                {/* Multi-Photo Upload & Gallery Box (12+ photos supported) */}
                <div className="md:col-span-5 space-y-4">
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-xs font-semibold text-zinc-700">
                        Galeria de Fotos (até {PRODUCT_LIMITS.maxPhotos} fotos)
                      </label>
                      <span className="font-mono text-[11px] font-semibold text-zinc-950 tabular-nums">
                        {galleryImages.length} / {PRODUCT_LIMITS.maxPhotos}
                      </span>
                    </div>

                    <div className="aspect-[4/3] border border-dashed border-zinc-400 bg-zinc-50 overflow-hidden relative flex items-center justify-center">
                      {galleryImages[0] ? (
                        <>
                          <ResilientImage
                            src={galleryImages[0]}
                            alt={name || 'Foto principal do produto'}
                            category={category}
                            className="w-full h-full object-cover"
                          />
                          <span className="absolute top-2 left-2 px-2 py-0.5 bg-zinc-950/90 text-white text-[10px] font-mono uppercase tracking-wider">
                            Foto Principal
                          </span>
                          <button
                            type="button"
                            onClick={() => removePhotoAt(0)}
                            className="absolute top-2 right-2 px-2.5 py-1 bg-zinc-950/85 text-white text-[11px] font-medium hover:bg-zinc-950 cursor-pointer"
                          >
                            Remover
                          </button>
                        </>
                      ) : (
                        <div className="p-6 text-center">
                          <ImagePlus className="w-8 h-8 text-zinc-400 mx-auto mb-2" />
                          <p className="text-xs font-medium text-zinc-700 mb-1">
                            Envie 1 ou mais de 12 fotos do produto
                          </p>
                          <p className="text-[11px] text-zinc-500">
                            Selecione várias fotos de uma vez do computador/telemóvel.
                          </p>
                        </div>
                      )}
                    </div>

                    <input
                      ref={fileInputRef}
                      type="file"
                      multiple
                      accept="image/jpeg,image/jpg,image/png,image/webp"
                      onChange={handleFileChange}
                      className="hidden"
                    />

                    <button
                      type="button"
                      disabled={uploadingImage || galleryImages.length >= PRODUCT_LIMITS.maxPhotos}
                      onClick={() => fileInputRef.current?.click()}
                      className="mt-2.5 w-full py-2.5 px-4 bg-zinc-950 text-white text-xs font-semibold hover:bg-zinc-800 transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>
                        {uploadingImage
                          ? uploadProgress || 'Processando fotos...'
                          : galleryImages.length === 0
                            ? 'Carregar Fotos do Dispositivo (múltiplas)'
                            : `Adicionar Mais Fotos (${galleryImages.length}/${PRODUCT_LIMITS.maxPhotos})`}
                      </span>
                    </button>
                  </div>

                  {galleryImages.length > 0 && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-[11px] text-zinc-600">
                        <span>
                          {galleryImages.length} {galleryImages.length === 1 ? 'foto na galeria' : 'fotos na galeria'}
                        </span>
                        <button
                          type="button"
                          onClick={() => setGalleryImages([])}
                          className="underline hover:text-zinc-950 cursor-pointer"
                        >
                          Limpar todas
                        </button>
                      </div>
                      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-48 overflow-y-auto p-1 border border-zinc-200 bg-zinc-50">
                        {galleryImages.map((img, idx) => (
                          <div
                            key={`${idx}-${img.slice(0, 24)}`}
                            className={`relative aspect-square border bg-white overflow-hidden group ${
                              idx === 0 ? 'border-zinc-950 ring-1 ring-zinc-950' : 'border-zinc-200'
                            }`}
                          >
                            <img
                              src={img}
                              alt={`Foto ${idx + 1}`}
                              className="w-full h-full object-cover"
                            />
                            <span className="absolute bottom-0.5 left-0.5 px-1 bg-zinc-950/80 text-white text-[9px] font-mono">
                              #{idx + 1}
                            </span>
                            {idx !== 0 && (
                              <button
                                type="button"
                                onClick={() => setAsCoverPhoto(idx)}
                                title="Definir como capa"
                                className="absolute top-0.5 left-0.5 px-1 py-0.5 bg-zinc-950/85 text-white text-[9px] opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity cursor-pointer"
                              >
                                Capa
                              </button>
                            )}
                            <button
                              type="button"
                              aria-label={`Remover foto ${idx + 1}`}
                              onClick={() => removePhotoAt(idx)}
                              className="absolute top-0.5 right-0.5 p-0.5 bg-zinc-950/85 text-white hover:bg-zinc-950 cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">
                      Ou adicione link (URL HTTPS) à galeria
                    </label>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="url"
                        value={urlInput}
                        onChange={(e) => setUrlInput(e.target.value)}
                        placeholder="https://exemplo.com/foto.jpg"
                        className="flex-1 px-3 py-2 text-xs border border-zinc-300 font-mono focus:outline-none focus:border-zinc-950"
                      />
                      <button
                        type="button"
                        onClick={handleAddUrlPhoto}
                        className="px-3 py-2 border border-zinc-950 text-zinc-950 text-xs font-semibold hover:bg-zinc-950 hover:text-white transition-colors shrink-0 cursor-pointer"
                      >
                        Adicionar
                      </button>
                    </div>
                  </div>

                  <label className="flex items-center gap-2 text-xs font-medium text-zinc-800 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={featured}
                      onChange={(e) => setFeatured(e.target.checked)}
                      className="accent-zinc-950 w-4 h-4"
                    />
                    <span>Exibir em destaque no início do catálogo</span>
                  </label>
                </div>
              </div>

              <div className="pt-4 border-t border-zinc-200 flex items-center justify-end gap-3">
                {editingId && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="px-4 py-2.5 border border-zinc-300 text-xs font-semibold hover:border-zinc-950 cursor-pointer"
                  >
                    Cancelar Edição
                  </button>
                )}
                <button
                  type="submit"
                  disabled={submitting || uploadingImage}
                  className="px-6 py-2.5 bg-zinc-950 text-white text-xs sm:text-sm font-semibold hover:bg-zinc-800 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {submitting
                    ? 'Salvando...'
                    : editingId
                      ? 'Atualizar Produto'
                      : 'Publicar Produto'}
                </button>
              </div>
            </form>
          )}

          {tab === 'catalog' && (
            <div className="space-y-4">
              {products.length === 0 ? (
                <div className="border border-zinc-200 bg-zinc-50 p-10 text-center space-y-3">
                  <p className="text-sm font-semibold text-zinc-950">
                    Nenhum produto publicado ainda
                  </p>
                  <p className="text-xs text-zinc-600 max-w-md mx-auto">
                    Use a aba Adicionar Scanner / Peça para publicar suas próprias fotos e
                    preços em Meticais (MT).
                  </p>
                  <button
                    type="button"
                    onClick={() => setTab('create')}
                    className="px-5 py-2.5 bg-zinc-950 text-white text-xs font-semibold hover:bg-zinc-800 cursor-pointer"
                  >
                    Adicionar Produto
                  </button>
                </div>
              ) : (
                <>
                  {/* Mobile Product Cards */}
                  <div className="md:hidden space-y-3">
                    {products.map((p) => {
                      const isQuickEditing = quickEditId === p.id;
                      return (
                        <div key={p.id} className="border border-zinc-200 p-3.5 space-y-3 bg-white">
                          <div className="flex items-start gap-3">
                            <div className="w-12 h-12 border border-zinc-200 bg-zinc-100 shrink-0 overflow-hidden">
                              <ResilientImage
                                src={p.imageUrl}
                                alt={p.name}
                                category={p.category}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 text-[11px] text-zinc-500">
                                <span className="font-mono">{p.sku}</span>
                                <span>·</span>
                                <span>{p.category === 'scanner' ? 'Scanner' : 'Peça'}</span>
                              </div>
                              <p className="text-sm font-semibold text-zinc-950 leading-snug">
                                {p.name}
                              </p>
                              {(p.photoCount || 1) > 1 && (
                                <p className="text-[11px] font-mono text-zinc-500">
                                  {p.photoCount} fotos publicadas
                                </p>
                              )}
                            </div>
                          </div>

                          {isQuickEditing ? (
                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <label className="block text-[10px] font-semibold text-zinc-600 mb-1">
                                  Preço (MT)
                                </label>
                                <input
                                  type="text"
                                  value={quickPrice}
                                  onChange={(e) => setQuickPrice(e.target.value)}
                                  aria-label="Novo preço em Meticais"
                                  className="w-full px-2.5 py-1.5 border border-zinc-950 bg-white font-mono text-xs"
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] font-semibold text-zinc-600 mb-1">
                                  Estoque
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  value={quickStock}
                                  onChange={(e) => setQuickStock(e.target.value)}
                                  aria-label="Novo estoque"
                                  className="w-full px-2.5 py-1.5 border border-zinc-950 bg-white font-mono text-xs"
                                />
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-center justify-between text-xs pt-1 border-t border-zinc-100">
                              <span className="font-mono font-bold text-zinc-950 tabular-nums">
                                {formatMZN(p.priceCents)}
                              </span>
                              <span className="font-mono text-zinc-600 tabular-nums">
                                {p.stock} un. em estoque
                              </span>
                            </div>
                          )}

                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            {isQuickEditing ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => void saveQuickEdit(p.id)}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 bg-zinc-950 text-white text-xs font-semibold cursor-pointer"
                                >
                                  <Check className="w-3 h-3" />
                                  <span>Salvar</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setQuickEditId(null)}
                                  className="px-3 py-1.5 border border-zinc-300 text-xs text-zinc-700 cursor-pointer"
                                >
                                  Cancelar
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => startQuickEdit(p)}
                                  className="px-2.5 py-1.5 border border-zinc-300 text-xs text-zinc-800 hover:border-zinc-950 cursor-pointer"
                                >
                                  Preço/Qtd
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void startEdit(p)}
                                  className="px-2.5 py-1.5 border border-zinc-300 text-xs text-zinc-800 hover:border-zinc-950 cursor-pointer"
                                >
                                  Editar Tudo
                                </button>
                                {confirmDeleteId === p.id ? (
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      await deleteProduct(p.id);
                                      setConfirmDeleteId(null);
                                    }}
                                    className="px-2.5 py-1.5 bg-zinc-950 text-white text-xs cursor-pointer"
                                  >
                                    Confirmar
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    aria-label={`Remover ${p.name}`}
                                    onClick={() => setConfirmDeleteId(p.id)}
                                    className="p-1.5 border border-zinc-300 text-zinc-600 hover:text-zinc-950 hover:border-zinc-950 cursor-pointer ml-auto"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Desktop Product Table */}
                  <div className="hidden md:block overflow-x-auto border border-zinc-200">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-zinc-50 border-b border-zinc-200 text-zinc-600 uppercase tracking-wider">
                        <tr>
                          <th className="py-3 px-4 font-semibold">SKU</th>
                          <th className="py-3 px-4 font-semibold">Produto</th>
                          <th className="py-3 px-4 font-semibold">Categoria</th>
                          <th className="py-3 px-4 font-semibold text-right">
                            Preço (MT)
                          </th>
                          <th className="py-3 px-4 font-semibold text-right">Estoque</th>
                          <th className="py-3 px-4 font-semibold text-right">Ações</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-200">
                        {products.map((p) => {
                          const isQuickEditing = quickEditId === p.id;
                          return (
                            <tr key={p.id} className="hover:bg-zinc-50">
                              <td className="py-3 px-4 font-mono tabular-nums text-zinc-600 whitespace-nowrap">
                                {p.sku}
                              </td>
                              <td className="py-3 px-4 font-medium text-zinc-950">
                                <div className="flex items-center gap-2.5">
                                  <div className="w-9 h-9 border border-zinc-200 bg-zinc-100 shrink-0 overflow-hidden">
                                    <ResilientImage
                                      src={p.imageUrl}
                                      alt={p.name}
                                      category={p.category}
                                      className="w-full h-full object-cover"
                                    />
                                  </div>
                                  <div>
                                    <span>{p.name}</span>
                                    {(p.photoCount || 1) > 1 && (
                                      <span className="block text-[11px] font-mono text-zinc-500">
                                        {p.photoCount} fotos publicadas
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </td>
                              <td className="py-3 px-4 text-zinc-600 whitespace-nowrap">
                                {p.category === 'scanner' ? 'Scanner' : 'Peça'}
                              </td>
                              <td className="py-3 px-4 font-mono tabular-nums text-right font-semibold whitespace-nowrap">
                                {isQuickEditing ? (
                                  <input
                                    type="text"
                                    value={quickPrice}
                                    onChange={(e) => setQuickPrice(e.target.value)}
                                    aria-label="Novo preço em Meticais"
                                    className="w-28 px-2 py-1 text-right border border-zinc-950 bg-white font-mono text-xs"
                                  />
                                ) : (
                                  formatMZN(p.priceCents)
                                )}
                              </td>
                              <td className="py-3 px-4 font-mono tabular-nums text-right whitespace-nowrap">
                                {isQuickEditing ? (
                                  <input
                                    type="number"
                                    min={0}
                                    value={quickStock}
                                    onChange={(e) => setQuickStock(e.target.value)}
                                    aria-label="Novo estoque"
                                    className="w-20 px-2 py-1 text-right border border-zinc-950 bg-white font-mono text-xs"
                                  />
                                ) : (
                                  `${p.stock} un.`
                                )}
                              </td>
                              <td className="py-3 px-4 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1.5">
                                  {isQuickEditing ? (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => void saveQuickEdit(p.id)}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-zinc-950 text-white cursor-pointer"
                                      >
                                        <Check className="w-3 h-3" />
                                        <span>Salvar</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setQuickEditId(null)}
                                        className="px-2 py-1 border border-zinc-300 text-zinc-700 cursor-pointer"
                                      >
                                        Cancelar
                                      </button>
                                    </>
                                  ) : (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => startQuickEdit(p)}
                                        className="px-2.5 py-1 border border-zinc-300 text-zinc-800 hover:border-zinc-950 cursor-pointer"
                                      >
                                        Preço/Qtd
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => void startEdit(p)}
                                        className="px-2.5 py-1 border border-zinc-300 text-zinc-800 hover:border-zinc-950 cursor-pointer"
                                      >
                                        Editar Tudo
                                      </button>
                                      {confirmDeleteId === p.id ? (
                                        <button
                                          type="button"
                                          onClick={async () => {
                                            await deleteProduct(p.id);
                                            setConfirmDeleteId(null);
                                          }}
                                          className="px-2.5 py-1 bg-zinc-950 text-white cursor-pointer"
                                        >
                                          Confirmar
                                        </button>
                                      ) : (
                                        <button
                                          type="button"
                                          aria-label={`Remover ${p.name}`}
                                          onClick={() => setConfirmDeleteId(p.id)}
                                          className="p-1.5 border border-zinc-300 text-zinc-600 hover:text-zinc-950 hover:border-zinc-950 cursor-pointer"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      )}
                                    </>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          )}

          {tab === 'orders' && (
            <div className="space-y-3">
              {orders.length === 0 ? (
                <p className="text-sm text-zinc-500 text-center py-10 border border-zinc-200 bg-zinc-50">
                  Nenhum pedido recebido até o momento.
                </p>
              ) : (
                orders.map((order) => (
                  <div
                    key={order.id}
                    className="border border-zinc-200 p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                        <span className="font-mono font-bold text-zinc-950">
                          #{order.orderNumber}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-zinc-800">
                          {order.customerName}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="text-zinc-500">{order.customerEmail}</span>
                      </div>
                      <p className="text-xs text-zinc-600">
                        {order.addressStreet}, {order.addressNumber} — {order.addressCity},{' '}
                        {order.addressState} · {order.paymentSummary}
                      </p>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono text-sm font-bold tabular-nums">
                        {formatMZN(order.totalCents)}
                      </span>
                      <select
                        value={order.status}
                        aria-label={`Status do pedido ${order.orderNumber}`}
                        onChange={(e) =>
                          void updateOrderStatus(
                            order.id,
                            e.target.value as OrderStatus
                          )
                        }
                        className="px-2.5 py-1.5 text-xs border border-zinc-300 bg-white focus:outline-none focus:border-zinc-950 cursor-pointer"
                      >
                        {Object.entries(ORDER_STATUS_LABELS).map(
                          ([value, label]) => (
                            <option key={value} value={value}>
                              {label}
                            </option>
                          )
                        )}
                      </select>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'video' && (
            <form onSubmit={handleSubmitPromoVideo} className="space-y-5 max-w-3xl">
              <div className="border border-zinc-200 bg-zinc-50 p-4 text-xs text-zinc-700 leading-relaxed">
                Publique um <strong>vídeo de publicidade</strong> exibido em destaque na
                página inicial da loja. Envie um vídeo diretamente do seu telemóvel/computador
                (<strong>suporta até 250 MB</strong>) ou cole um link do YouTube, Vimeo ou MP4 HTTPS.
              </div>

              {videoErrorMsg && (
                <div className="p-3 border border-zinc-900 bg-zinc-100 text-xs text-zinc-950 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{videoErrorMsg}</span>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                <div className="md:col-span-6 space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">
                      Título da Campanha / Publicidade
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={PROMO_VIDEO_LIMITS.titleMax}
                      value={videoTitle}
                      onChange={(e) => setVideoTitle(e.target.value)}
                      placeholder="Ex: Novo Scanner Bidirecional em Ação na Oficina"
                      className="w-full px-3 py-2 text-sm border border-zinc-300 focus:outline-none focus:border-zinc-950"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">
                      Descrição Curta (opcional)
                    </label>
                    <textarea
                      rows={3}
                      maxLength={PROMO_VIDEO_LIMITS.subtitleMax}
                      value={videoSubtitle}
                      onChange={(e) => setVideoSubtitle(e.target.value)}
                      placeholder="Apresente sua oficina, promoções da semana ou demonstração do equipamento..."
                      className="w-full px-3 py-2 text-sm border border-zinc-300 focus:outline-none focus:border-zinc-950"
                    />
                  </div>

                  <div>
                    <span className="block text-xs font-semibold text-zinc-700 mb-1.5">
                      Origem do Vídeo
                    </span>
                    <div className="grid grid-cols-2 border border-zinc-200 bg-zinc-100 p-1">
                      <button
                        type="button"
                        onClick={() => setVideoSourceType('upload')}
                        className={`py-2 text-xs font-semibold cursor-pointer transition-colors ${
                          videoSourceType === 'upload'
                            ? 'bg-white text-zinc-950 shadow-xs'
                            : 'text-zinc-600 hover:text-zinc-950'
                        }`}
                      >
                        Enviar Vídeo (MP4/WebM)
                      </button>
                      <button
                        type="button"
                        onClick={() => setVideoSourceType('url')}
                        className={`py-2 text-xs font-semibold cursor-pointer transition-colors ${
                          videoSourceType === 'url'
                            ? 'bg-white text-zinc-950 shadow-xs'
                            : 'text-zinc-600 hover:text-zinc-950'
                        }`}
                      >
                        Link YouTube / HTTPS
                      </button>
                    </div>
                  </div>

                  {videoSourceType === 'upload' ? (
                    <div className="space-y-2.5">
                      <input
                        ref={videoFileInputRef}
                        type="file"
                        accept="video/mp4,video/webm,video/quicktime"
                        onChange={handleVideoFileChange}
                        className="hidden"
                      />
                      <button
                        type="button"
                        disabled={savingVideo}
                        onClick={() => videoFileInputRef.current?.click()}
                        className="w-full py-2.5 px-4 bg-zinc-950 text-white text-xs font-semibold hover:bg-zinc-800 transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>
                          Selecionar Vídeo do Dispositivo (até 250 MB)
                        </span>
                      </button>

                      {selectedVideoFile && (
                        <p className="text-[11px] font-mono text-zinc-700 truncate">
                          Arquivo: {selectedVideoFile.name} ({formatBytesMB(selectedVideoFile.size)})
                        </p>
                      )}

                      {uploadProgressPct !== null && (
                        <div className="space-y-1">
                          <div className="w-full h-2 bg-zinc-200 overflow-hidden">
                            <div
                              className="h-full bg-zinc-950 transition-all duration-200"
                              style={{ width: `${uploadProgressPct}%` }}
                            />
                          </div>
                          <p className="text-[11px] font-mono text-zinc-700 tabular-nums">
                            {uploadProgressText}
                          </p>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div>
                      <label className="block text-xs font-semibold text-zinc-700 mb-1">
                        Link do Vídeo (YouTube, Shorts, Vimeo ou .mp4 HTTPS)
                      </label>
                      <input
                        type="url"
                        value={videoUrlInput}
                        onChange={(e) => setVideoUrlInput(e.target.value)}
                        placeholder="https://www.youtube.com/watch?v=..."
                        className="w-full px-3 py-2 text-xs border border-zinc-300 font-mono focus:outline-none focus:border-zinc-950"
                      />
                    </div>
                  )}
                </div>

                <div className="md:col-span-6 space-y-2">
                  <span className="block text-xs font-semibold text-zinc-700">
                    Prévia do Mini Vídeo
                  </span>
                  <div className="aspect-video border border-zinc-300 bg-zinc-950 flex items-center justify-center overflow-hidden">
                    {(() => {
                      if (videoSourceType === 'url') {
                        const parsed = parsePromoVideoUrl(videoUrlInput);
                        if (!parsed) {
                          return (
                            <div className="p-6 text-center text-zinc-400">
                              <Video className="w-8 h-8 mx-auto mb-2 opacity-60" />
                              <p className="text-xs">Cole um link HTTPS para visualizar</p>
                            </div>
                          );
                        }
                        if (parsed.kind === 'iframe') {
                          return (
                            <iframe
                              src={parsed.src}
                              title="Prévia do vídeo"
                              className="w-full h-full border-0"
                              allowFullScreen
                            />
                          );
                        }
                        return (
                          <video
                            src={parsed.src}
                            controls
                            playsInline
                            className="w-full h-full object-contain bg-black"
                          />
                        );
                      }

                      const previewSrc =
                        videoLocalPreviewUrl ||
                        (promoVideo?.sourceType === 'upload' ? promoVideoPlayableUrl : '');
                      if (previewSrc) {
                        return (
                          <video
                            key={previewSrc}
                            src={previewSrc}
                            controls
                            playsInline
                            className="w-full h-full object-contain bg-black"
                          />
                        );
                      }

                      return (
                        <div className="p-6 text-center text-zinc-400">
                          <Film className="w-8 h-8 mx-auto mb-2 opacity-60" />
                          <p className="text-xs">Nenhum mini vídeo selecionado ainda</p>
                        </div>
                      );
                    })()}
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-zinc-200 flex flex-wrap items-center justify-between gap-3">
                {promoVideo ? (
                  <button
                    type="button"
                    disabled={savingVideo}
                    onClick={() => void handleRemovePromoVideo()}
                    className="px-4 py-2.5 border border-zinc-300 text-xs font-semibold text-zinc-700 hover:border-zinc-950 hover:text-zinc-950 cursor-pointer disabled:opacity-50"
                  >
                    Remover Vídeo Publicado
                  </button>
                ) : (
                  <span className="text-xs text-zinc-500">
                    Nenhum vídeo publicado na página inicial no momento.
                  </span>
                )}

                <button
                  type="submit"
                  disabled={savingVideo}
                  className="px-6 py-2.5 bg-zinc-950 text-white text-xs sm:text-sm font-semibold hover:bg-zinc-800 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {savingVideo ? 'Enviando e Publicando...' : 'Publicar Vídeo de Publicidade'}
                </button>
              </div>
            </form>
          )}

          {tab === 'admins' && (
            <div className="space-y-6 max-w-2xl">
              <div className="border border-zinc-200 bg-zinc-50 p-4 text-xs text-zinc-700 leading-relaxed">
                Apenas contas listadas nesta secção conseguem abrir e operar o painel
                administrativo da <strong>Oficina auto Scanner</strong>. Contas normais
                criadas pelos clientes dão acesso somente às compras e pedidos.
              </div>

              <div className="border border-zinc-200 p-5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-500">
                    Conta 1 · Permanente
                  </span>
                  <span className="text-xs font-semibold text-zinc-950">
                    Admin Principal
                  </span>
                </div>
                <p className="font-mono text-sm font-bold text-zinc-950 break-all">
                  {BOOTSTRAPPED_ADMIN_EMAIL}
                </p>
                <p className="text-xs text-zinc-600">
                  Controle completo de produtos, preços em Meticais, pedidos e gestão da
                  equipe administrativa.
                </p>
              </div>

              <div className="border border-zinc-200 p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-500">
                    Equipe ({additionalAdminsList.length}/10 adicionais)
                  </span>
                  <span className="text-xs font-semibold text-zinc-950">
                    Outros Administradores
                  </span>
                </div>

                {additionalAdminsList.length === 0 ? (
                  <p className="text-xs text-zinc-500 py-2 border border-dashed border-zinc-200 px-3">
                    Nenhum outro administrador adicionado ainda. Use o formulário abaixo para
                    adicionar um novo admin.
                  </p>
                ) : (
                  <div className="divide-y divide-zinc-200 border border-zinc-200">
                    {additionalAdminsList.map((adminItem, idx) => (
                      <div
                        key={adminItem.email}
                        className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-[11px] text-zinc-500 font-mono">
                            <span>Admin #{idx + 2}</span>
                            {adminItem.name && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-sans font-semibold text-zinc-800">
                                  {adminItem.name}
                                </span>
                              </>
                            )}
                          </div>
                          <p className="font-mono text-xs sm:text-sm font-bold text-zinc-950 break-all mt-0.5">
                            {adminItem.email}
                          </p>
                        </div>

                        {isPrimaryAdmin && (
                          <button
                            type="button"
                            disabled={removingAdminEmail === adminItem.email}
                            onClick={() => void handleRemoveAdditionalAdmin(adminItem.email)}
                            className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 border border-zinc-300 text-xs font-semibold text-zinc-700 hover:border-zinc-950 hover:text-zinc-950 cursor-pointer disabled:opacity-50 shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>
                              {removingAdminEmail === adminItem.email ? 'Removendo...' : 'Remover'}
                            </span>
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="border border-zinc-200 p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-500">
                    Novo Acesso
                  </span>
                  <span className="text-xs font-semibold text-zinc-950">
                    Adicionar Outro Admin
                  </span>
                </div>

                {adminErrorMsg && (
                  <div className="p-3 border border-zinc-900 bg-zinc-100 text-xs text-zinc-950 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{adminErrorMsg}</span>
                  </div>
                )}

                <form onSubmit={handleAddAdmin} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-zinc-700 mb-1">
                        E-mail do Novo Admin
                      </label>
                      <input
                        type="email"
                        required
                        value={newAdminEmailInput}
                        onChange={(e) => setNewAdminEmailInput(e.target.value)}
                        placeholder="novoadmin@gmail.com"
                        className="w-full px-3 py-2 text-sm border border-zinc-300 font-mono focus:outline-none focus:border-zinc-950"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-zinc-700 mb-1">
                        Nome do Admin
                      </label>
                      <input
                        type="text"
                        value={newAdminNameInput}
                        onChange={(e) => setNewAdminNameInput(e.target.value)}
                        placeholder="Ex: Gerente Pemba"
                        className="w-full px-3 py-2 text-sm border border-zinc-300 focus:outline-none focus:border-zinc-950"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">
                      Criar conta com senha (opcional — mín. 6 caracteres)
                    </label>
                    <input
                      type="password"
                      minLength={6}
                      value={newAdminPasswordInput}
                      onChange={(e) => setNewAdminPasswordInput(e.target.value)}
                      placeholder="Deixe em branco se já tiver conta ou entrar com Google"
                      className="w-full px-3 py-2 text-sm border border-zinc-300 focus:outline-none focus:border-zinc-950"
                    />
                    <p className="text-[11px] text-zinc-500 mt-1.5">
                      Preencha uma senha para criar agora a conta de login deste
                      administrador (sem encerrar sua sessão). Ele receberá um e-mail de
                      confirmação ou pode entrar diretamente com Google usando o mesmo
                      endereço.
                    </p>
                  </div>

                  <div className="flex justify-end pt-2">
                    <button
                      type="submit"
                      disabled={savingAdmins || additionalAdminsList.length >= 10}
                      className="px-5 py-2.5 bg-zinc-950 text-white text-xs font-semibold hover:bg-zinc-800 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {savingAdmins
                        ? 'Salvando...'
                        : newAdminPasswordInput.trim()
                          ? 'Criar Conta e Adicionar Admin'
                          : 'Adicionar Outro Admin'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
