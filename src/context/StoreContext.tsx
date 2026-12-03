import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  User as FirebaseUser,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  OperationType,
  auth,
  createAccountInSecondaryApp,
  db,
  googleProvider,
  handleFirestoreError,
} from '../lib/firebase';
import {
  AdditionalAdminEntry,
  AdminConfig,
  CartItem,
  Order,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  Product,
  ProductPhoto,
  PromoVideo,
  PromoVideoChunk,
  UserProfile,
} from '../types';
import {
  PRODUCT_LIMITS,
  PROMO_VIDEO_LIMITS,
  ProductInput,
  USER_LIMITS,
  base64ToVideoBlobUrl,
  sanitizeString,
  validateProductInput,
  validatePromoVideoFile,
} from '../lib/validation';

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'info' | 'success' | 'error';
}

export interface CheckoutPayload {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  customerDocument: string;
  addressCep: string;
  addressStreet: string;
  addressNumber: string;
  addressComplement: string;
  addressCity: string;
  addressState: string;
  paymentMethod: PaymentMethod;
  paymentSummary: string;
  discountCents: number;
  shippingCents: number;
}

interface StoreContextValue {
  currentUser: FirebaseUser | null;
  userProfile: UserProfile | null;
  authReady: boolean;
  isAdmin: boolean;
  isPrimaryAdmin: boolean;
  isSecondAdmin: boolean;
  adminConfig: AdminConfig | null;
  products: Product[];
  productsLoading: boolean;
  orders: Order[];
  ordersLoading: boolean;
  registeredUsers: UserProfile[];
  usersLoading: boolean;
  cart: CartItem[];
  cartCount: number;
  cartSubtotalCents: number;
  toasts: ToastMessage[];
  pushToast: (text: string, tone?: ToastMessage['tone']) => void;
  dismissToast: (id: string) => void;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (data: {
    name: string;
    email: string;
    password: string;
    phone?: string;
    documentId?: string;
  }) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshAuthUser: () => Promise<void>;
  logout: () => Promise<void>;
  saveUserProfile: (data: Partial<UserProfile>) => Promise<void>;
  addAdditionalAdmin: (
    email: string,
    name: string,
    initialPassword?: string
  ) => Promise<void>;
  removeAdditionalAdmin: (email: string) => Promise<void>;
  addToCart: (product: Product, quantity?: number) => void;
  updateCartQuantity: (productId: string, quantity: number) => void;
  removeFromCart: (productId: string) => void;
  clearCart: () => void;
  createProduct: (input: ProductInput) => Promise<void>;
  updateProduct: (productId: string, input: ProductInput) => Promise<void>;
  quickUpdatePriceAndStock: (
    productId: string,
    priceCents: number,
    stock: number
  ) => Promise<void>;
  deleteProduct: (productId: string) => Promise<void>;
  fetchProductPhotos: (productId: string) => Promise<string[]>;
  promoVideo: PromoVideo | null;
  promoVideoPlayableUrl: string;
  promoVideoLoading: boolean;
  savePromoVideo: (payload: {
    title: string;
    subtitle: string;
    sourceType: 'upload' | 'url';
    videoUrl?: string;
    videoFile?: File | null;
    keepExistingUpload?: boolean;
    onUploadProgress?: (pct: number, loadedBytes: number, totalBytes: number) => void;
  }) => Promise<void>;
  deletePromoVideo: () => Promise<void>;
  placeSecureOrder: (payload: CheckoutPayload) => Promise<Order>;
  updateOrderStatus: (orderId: string, status: OrderStatus) => Promise<void>;
  cancelOwnOrder: (orderId: string) => Promise<void>;
  fetchOrderItems: (orderId: string) => Promise<OrderItem[]>;
}

const StoreContext = createContext<StoreContextValue | undefined>(undefined);

const CART_STORAGE_KEY = 'oas_cart_v1';

function toMillis(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'object' && ts !== null && 'toMillis' in ts) {
    return (ts as { toMillis: () => number }).toMillis();
  }
  if (typeof ts === 'object' && ts !== null && 'seconds' in ts) {
    return ((ts as { seconds: number }).seconds || 0) * 1000;
  }
  return 0;
}

function normalizeAdditionalAdminsList(
  data?: Partial<AdminConfig> | null
): AdditionalAdminEntry[] {
  const byEmail = new Map<string, string>();
  if (data) {
    const rawSecond = (data.secondAdminEmail || '').trim().toLowerCase();
    if (rawSecond && rawSecond !== BOOTSTRAPPED_ADMIN_EMAIL) {
      byEmail.set(rawSecond, (data.secondAdminName || '').trim());
    }
    if (Array.isArray(data.additionalAdmins)) {
      for (const entry of data.additionalAdmins) {
        const email = (entry?.email || '').trim().toLowerCase();
        if (email && email !== BOOTSTRAPPED_ADMIN_EMAIL) {
          byEmail.set(email, (entry?.name || byEmail.get(email) || '').trim());
        }
      }
    }
    if (Array.isArray(data.additionalAdminEmails)) {
      for (const rawEmail of data.additionalAdminEmails) {
        const email = (rawEmail || '').trim().toLowerCase();
        if (email && email !== BOOTSTRAPPED_ADMIN_EMAIL && !byEmail.has(email)) {
          byEmail.set(email, '');
        }
      }
    }
  }
  return Array.from(byEmail.entries())
    .slice(0, 10)
    .map(([email, name]) => ({ email, name }));
}

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isPrimaryAdmin, setIsPrimaryAdmin] = useState(false);
  const [isSecondAdmin, setIsSecondAdmin] = useState(false);
  const [adminConfig, setAdminConfig] = useState<AdminConfig | null>(null);

  const [firestoreProducts, setFirestoreProducts] = useState<Product[]>([]);
  const [productsLoading, setProductsLoading] = useState(true);

  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);

  const [registeredUsers, setRegisteredUsers] = useState<UserProfile[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);

  const [promoVideo, setPromoVideo] = useState<PromoVideo | null>(null);
  const [promoVideoPlayableUrl, setPromoVideoPlayableUrl] = useState('');
  const [promoVideoLoading, setPromoVideoLoading] = useState(true);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore storage failure
    }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage failure
    }
  }, [cart]);

  const pushToast = useCallback(
    (text: string, tone: ToastMessage['tone'] = 'info') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const evaluateAdminAccess = useCallback(async (user: FirebaseUser | null) => {
    if (!user || !user.emailVerified) {
      setIsPrimaryAdmin(false);
      setIsSecondAdmin(false);
      setIsAdmin(false);
      setAdminConfig(null);
      return;
    }

    const emailLower = (user.email || '').trim().toLowerCase();
    const primaryFlag = emailLower === BOOTSTRAPPED_ADMIN_EMAIL;
    let secondFlag = false;
    let loadedConfig: AdminConfig | null = null;

    try {
      const cfgSnap = await getDoc(doc(db, 'admin_config', 'settings'));
      if (cfgSnap.exists()) {
        const data = cfgSnap.data() as AdminConfig;
        const additionalAdmins = normalizeAdditionalAdminsList(data);
        const additionalAdminEmails = additionalAdmins.map((a) => a.email);
        loadedConfig = {
          primaryAdminEmail: data.primaryAdminEmail || BOOTSTRAPPED_ADMIN_EMAIL,
          secondAdminEmail: (data.secondAdminEmail || '').trim().toLowerCase(),
          secondAdminName: data.secondAdminName || '',
          additionalAdminEmails,
          additionalAdmins,
          updatedBy: data.updatedBy,
          updatedAt: data.updatedAt,
        };
        if (!primaryFlag && additionalAdminEmails.includes(emailLower)) {
          secondFlag = true;
        }
      }
    } catch {
      // Non-admin customers receive permission-denied on admin_config/settings
    }

    setAdminConfig(loadedConfig);
    setIsPrimaryAdmin(primaryFlag);
    setIsSecondAdmin(secondFlag);
    setIsAdmin(primaryFlag || secondFlag);
  }, []);

  // Auth listener & user profile / strict two-admin verification
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      if (!user) {
        setUserProfile(null);
        setIsAdmin(false);
        setIsPrimaryAdmin(false);
        setIsSecondAdmin(false);
        setAdminConfig(null);
        setOrders([]);
        setAuthReady(true);
        return;
      }

      try {
        await evaluateAdminAccess(user);

        const userDocRef = doc(db, 'users', user.uid);
        let userSnap;
        try {
          userSnap = await getDoc(userDocRef);
        } catch (err) {
          handleFirestoreError(err, OperationType.GET, `users/${user.uid}`);
        }

        if (userSnap.exists()) {
          setUserProfile(userSnap.data() as UserProfile);
        } else if (user.emailVerified) {
          const newProfile: UserProfile = {
            uid: user.uid,
            name: sanitizeString(
              user.displayName || user.email?.split('@')[0] || 'Cliente',
              USER_LIMITS.nameMax
            ),
            email: sanitizeString(user.email || '', USER_LIMITS.emailMax),
            phone: '',
            documentId: '',
            addressCep: '',
            addressStreet: '',
            addressNumber: '',
            addressComplement: '',
            addressCity: '',
            addressState: '',
            role: 'customer',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          try {
            await setDoc(userDocRef, newProfile);
            setUserProfile(newProfile);
          } catch (err) {
            handleFirestoreError(err, OperationType.CREATE, `users/${user.uid}`);
          }
        } else {
          setUserProfile({
            uid: user.uid,
            name: user.displayName || 'Cliente',
            email: user.email || '',
            role: 'customer',
          });
        }
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsubscribe();
  }, [evaluateAdminAccess]);

  // Public products catalog listener
  useEffect(() => {
    const productsRef = collection(db, 'products');
    const unsubscribe = onSnapshot(
      productsRef,
      (snapshot) => {
        const items: Product[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Product, 'id'>),
        }));
        items.sort((a, b) => {
          if (a.featured !== b.featured) return a.featured ? -1 : 1;
          return toMillis(b.createdAt) - toMillis(a.createdAt);
        });
        setFirestoreProducts(items);
        setProductsLoading(false);
      },
      (error) => {
        setProductsLoading(false);
        handleFirestoreError(error, OperationType.LIST, 'products');
      }
    );

    return () => unsubscribe();
  }, []);

  // Storefront promotional mini-video listener
  useEffect(() => {
    let activeBlobUrl = '';
    let cancelled = false;

    const promoRef = doc(db, 'site_media', 'promo_video');
    const unsubscribe = onSnapshot(
      promoRef,
      async (snapshot) => {
        if (!snapshot.exists()) {
          if (activeBlobUrl) {
            URL.revokeObjectURL(activeBlobUrl);
            activeBlobUrl = '';
          }
          setPromoVideo(null);
          setPromoVideoPlayableUrl('');
          setPromoVideoLoading(false);
          return;
        }

        const data = snapshot.data() as PromoVideo;
        setPromoVideo(data);

        if (
          data.sourceType === 'url' ||
          (data.sourceType === 'upload' &&
            data.chunkCount === 0 &&
            typeof data.videoUrl === 'string' &&
            data.videoUrl.length > 0)
        ) {
          if (activeBlobUrl) {
            URL.revokeObjectURL(activeBlobUrl);
            activeBlobUrl = '';
          }
          setPromoVideoPlayableUrl(data.videoUrl || '');
          setPromoVideoLoading(false);
          return;
        }

        try {
          const chunksSnap = await getDocs(
            collection(db, 'site_media', 'promo_video', 'chunks')
          );
          if (cancelled) return;
          const chunkDocs = chunksSnap.docs.map((d) => d.data() as PromoVideoChunk);
          chunkDocs.sort((a, b) => a.index - b.index);
          const combinedBase64 = chunkDocs.map((c) => c.data).join('');
          if (combinedBase64) {
            const nextBlobUrl = base64ToVideoBlobUrl(
              combinedBase64,
              data.mimeType || 'video/mp4'
            );
            if (activeBlobUrl) URL.revokeObjectURL(activeBlobUrl);
            activeBlobUrl = nextBlobUrl;
            setPromoVideoPlayableUrl(nextBlobUrl);
          } else {
            setPromoVideoPlayableUrl('');
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.LIST, 'site_media/promo_video/chunks');
        } finally {
          if (!cancelled) setPromoVideoLoading(false);
        }
      },
      (error) => {
        setPromoVideoLoading(false);
        handleFirestoreError(error, OperationType.GET, 'site_media/promo_video');
      }
    );

    return () => {
      cancelled = true;
      unsubscribe();
      if (activeBlobUrl) {
        URL.revokeObjectURL(activeBlobUrl);
      }
    };
  }, []);

  // Orders listener (authenticated only)
  useEffect(() => {
    if (!authReady || !currentUser) {
      setOrders([]);
      setOrdersLoading(false);
      return;
    }

    setOrdersLoading(true);
    const ordersRef = collection(db, 'orders');
    const q = isAdmin
      ? ordersRef
      : query(ordersRef, where('userId', '==', currentUser.uid));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: Order[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Order, 'id'>),
        }));
        list.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        setOrders(list);
        setOrdersLoading(false);
      },
      (error) => {
        setOrdersLoading(false);
        handleFirestoreError(error, OperationType.LIST, 'orders');
      }
    );

    return () => unsubscribe();
  }, [authReady, currentUser, isAdmin]);

  // Registered customer accounts listener (admin only)
  useEffect(() => {
    if (!authReady || !currentUser || !isAdmin) {
      setRegisteredUsers([]);
      setUsersLoading(false);
      return;
    }

    setUsersLoading(true);
    const usersRef = collection(db, 'users');
    const unsubscribe = onSnapshot(
      usersRef,
      (snapshot) => {
        const list: UserProfile[] = snapshot.docs.map((d) => d.data() as UserProfile);
        list.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        setRegisteredUsers(list);
        setUsersLoading(false);
      },
      (error) => {
        setUsersLoading(false);
        handleFirestoreError(error, OperationType.LIST, 'users');
      }
    );

    return () => unsubscribe();
  }, [authReady, currentUser, isAdmin]);

  const products = firestoreProducts;

  // Keep cart product snapshots synced with latest stock/price
  useEffect(() => {
    if (products.length === 0) return;
    setCart((prev) =>
      prev
        .map((item) => {
          const fresh = products.find((p) => p.id === item.product.id);
          if (!fresh) return item;
          return {
            product: fresh,
            quantity: Math.min(item.quantity, Math.max(1, fresh.stock)),
          };
        })
        .filter((item) => item.product.stock > 0)
    );
  }, [products]);

  const signInWithGoogle = useCallback(async () => {
    await signInWithPopup(auth, googleProvider);
    pushToast('Sessão iniciada com sucesso.', 'success');
  }, [pushToast]);

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      pushToast('Login realizado com sucesso.', 'success');
    },
    [pushToast]
  );

  const registerWithEmail = useCallback(
    async (data: {
      name: string;
      email: string;
      password: string;
      phone?: string;
      documentId?: string;
    }) => {
      const cred = await createUserWithEmailAndPassword(
        auth,
        data.email.trim(),
        data.password
      );
      await updateProfile(cred.user, {
        displayName: sanitizeString(data.name, USER_LIMITS.nameMax),
      });
      await sendEmailVerification(cred.user);
      if (cred.user.emailVerified) {
        const userRef = doc(db, 'users', cred.user.uid);
        await setDoc(userRef, {
          uid: cred.user.uid,
          name: sanitizeString(data.name, USER_LIMITS.nameMax),
          email: sanitizeString(data.email, USER_LIMITS.emailMax),
          phone: sanitizeString(data.phone || '', USER_LIMITS.phoneMax),
          documentId: sanitizeString(data.documentId || '', USER_LIMITS.documentIdMax),
          addressCep: '',
          addressStreet: '',
          addressNumber: '',
          addressComplement: '',
          addressCity: '',
          addressState: '',
          role: 'customer',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      pushToast(
        'Conta criada! Verifique sua caixa de entrada para ativar sua conta.',
        'success'
      );
    },
    [pushToast]
  );

  const resendVerificationEmail = useCallback(async () => {
    if (!auth.currentUser) return;
    await sendEmailVerification(auth.currentUser);
    pushToast('E-mail de verificação reenviado.', 'info');
  }, [pushToast]);

  const refreshAuthUser = useCallback(async () => {
    if (!auth.currentUser) return;
    await auth.currentUser.reload();
    const refreshed = auth.currentUser;
    if (refreshed.emailVerified) {
      await refreshed.getIdToken(true);
    }
    setCurrentUser(refreshed);
    if (refreshed.emailVerified) {
      const userDocRef = doc(db, 'users', refreshed.uid);
      const snap = await getDoc(userDocRef);
      if (!snap.exists()) {
        const newProfile: UserProfile = {
          uid: refreshed.uid,
          name: sanitizeString(
            refreshed.displayName || refreshed.email?.split('@')[0] || 'Cliente',
            USER_LIMITS.nameMax
          ),
          email: sanitizeString(refreshed.email || '', USER_LIMITS.emailMax),
          phone: '',
          documentId: '',
          addressCep: '',
          addressStreet: '',
          addressNumber: '',
          addressComplement: '',
          addressCity: '',
          addressState: '',
          role: 'customer',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        await setDoc(userDocRef, newProfile);
        setUserProfile(newProfile);
      }
      await evaluateAdminAccess(refreshed);
      pushToast('E-mail verificado! Sua conta está ativa.', 'success');
    } else {
      pushToast('Verificação ainda pendente. Confira seu e-mail.', 'info');
    }
  }, [evaluateAdminAccess, pushToast]);

  const logout = useCallback(async () => {
    await signOut(auth);
    pushToast('Você saiu da sua conta.', 'info');
  }, [pushToast]);

  const saveUserProfile = useCallback(
    async (data: Partial<UserProfile>) => {
      if (!currentUser) throw new Error('Usuário não autenticado.');
      if (!currentUser.emailVerified) {
        throw new Error('Verifique seu e-mail antes de salvar seus dados.');
      }
      const userRef = doc(db, 'users', currentUser.uid);
      const payload = {
        name: sanitizeString(data.name || userProfile?.name || 'Cliente', USER_LIMITS.nameMax),
        phone: sanitizeString(data.phone ?? userProfile?.phone ?? '', USER_LIMITS.phoneMax),
        documentId: sanitizeString(
          data.documentId ?? userProfile?.documentId ?? '',
          USER_LIMITS.documentIdMax
        ),
        addressCep: sanitizeString(data.addressCep ?? userProfile?.addressCep ?? '', USER_LIMITS.cepMax),
        addressStreet: sanitizeString(
          data.addressStreet ?? userProfile?.addressStreet ?? '',
          USER_LIMITS.streetMax
        ),
        addressNumber: sanitizeString(
          data.addressNumber ?? userProfile?.addressNumber ?? '',
          USER_LIMITS.numberMax
        ),
        addressComplement: sanitizeString(
          data.addressComplement ?? userProfile?.addressComplement ?? '',
          USER_LIMITS.complementMax
        ),
        addressCity: sanitizeString(
          data.addressCity ?? userProfile?.addressCity ?? '',
          USER_LIMITS.cityMax
        ),
        addressState: sanitizeString(
          data.addressState ?? userProfile?.addressState ?? '',
          USER_LIMITS.stateMax
        ),
        updatedAt: serverTimestamp(),
      };

      try {
        await updateDoc(userRef, payload);
        setUserProfile((prev) =>
          prev ? { ...prev, ...payload } : null
        );
        pushToast('Dados cadastrais atualizados.', 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${currentUser.uid}`);
      }
    },
    [currentUser, userProfile, pushToast]
  );

  const addAdditionalAdmin = useCallback(
    async (email: string, name: string, initialPassword?: string) => {
      if (!currentUser || !isAdmin) {
        throw new Error(
          'Apenas administradores autorizados podem adicionar outro administrador.'
        );
      }

      const cleanEmail = email.trim().toLowerCase();
      const cleanName = sanitizeString(name, USER_LIMITS.nameMax);
      const cleanPassword = (initialPassword || '').trim();

      if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        throw new Error('Informe um e-mail válido para o novo administrador.');
      }
      if (cleanEmail === BOOTSTRAPPED_ADMIN_EMAIL) {
        throw new Error(
          'Este e-mail já é o Admin Principal permanente da loja.'
        );
      }
      if (cleanPassword.length > 0 && cleanPassword.length < 6) {
        throw new Error(
          'A senha inicial do administrador deve ter pelo menos 6 caracteres.'
        );
      }

      const cfgRef = doc(db, 'admin_config', 'settings');
      const existingSnap = await getDoc(cfgRef);
      const existingData = existingSnap.exists()
        ? (existingSnap.data() as AdminConfig)
        : null;
      const currentList = normalizeAdditionalAdminsList(existingData);

      if (currentList.some((a) => a.email === cleanEmail)) {
        throw new Error('Este e-mail já está autorizado como administrador.');
      }
      if (currentList.length >= 10) {
        throw new Error('Limite máximo de 10 administradores adicionais atingido.');
      }

      let createdStatus: 'none' | 'created' | 'exists' | 'disabled' = 'none';
      if (cleanPassword.length >= 6) {
        try {
          await createAccountInSecondaryApp(
            cleanEmail,
            cleanPassword,
            cleanName || 'Administrador'
          );
          createdStatus = 'created';
        } catch (authErr) {
          const msg = authErr instanceof Error ? authErr.message : '';
          if (msg.includes('auth/email-already-in-use')) {
            createdStatus = 'exists';
          } else if (msg.includes('auth/operation-not-allowed')) {
            createdStatus = 'disabled';
          } else {
            throw new Error(
              'Não foi possível criar a conta com essa senha. Verifique os dados.'
            );
          }
        }
      }

      const nextAdmins: AdditionalAdminEntry[] = [
        ...currentList,
        { email: cleanEmail, name: cleanName },
      ];
      const nextEmails = nextAdmins.map((a) => a.email);
      const preservedSecond = (existingData?.secondAdminEmail || '').trim().toLowerCase();
      const nextSecondEmail = preservedSecond || nextAdmins[0]?.email || '';
      const nextSecondName = preservedSecond
        ? existingData?.secondAdminName || ''
        : nextAdmins[0]?.name || '';

      try {
        if (existingSnap.exists()) {
          await updateDoc(cfgRef, {
            secondAdminEmail: nextSecondEmail,
            secondAdminName: nextSecondName,
            additionalAdminEmails: nextEmails,
            additionalAdmins: nextAdmins,
            updatedBy: currentUser.uid,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(cfgRef, {
            primaryAdminEmail: BOOTSTRAPPED_ADMIN_EMAIL,
            secondAdminEmail: nextSecondEmail,
            secondAdminName: nextSecondName,
            additionalAdminEmails: nextEmails,
            additionalAdmins: nextAdmins,
            updatedBy: currentUser.uid,
            updatedAt: serverTimestamp(),
          });
        }

        setAdminConfig({
          primaryAdminEmail: BOOTSTRAPPED_ADMIN_EMAIL,
          secondAdminEmail: nextSecondEmail,
          secondAdminName: nextSecondName,
          additionalAdminEmails: nextEmails,
          additionalAdmins: nextAdmins,
          updatedBy: currentUser.uid,
        });

        if (createdStatus === 'created') {
          pushToast(
            `Conta admin (${cleanEmail}) criada e autorizada! E-mail de confirmação enviado.`,
            'success'
          );
        } else if (createdStatus === 'exists') {
          pushToast(
            `E-mail ${cleanEmail} já possuía conta e agora é administrador.`,
            'success'
          );
        } else if (createdStatus === 'disabled') {
          pushToast(
            `E-mail ${cleanEmail} autorizado via Google. Para criar senha, ative E-mail/Senha no Firebase.`,
            'info'
          );
        } else {
          pushToast(
            `Administrador (${cleanEmail}) adicionado com sucesso.`,
            'success'
          );
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'admin_config/settings');
      }
    },
    [currentUser, isAdmin, pushToast]
  );

  const removeAdditionalAdmin = useCallback(
    async (email: string) => {
      if (!currentUser || !isPrimaryAdmin) {
        throw new Error(
          'Apenas o Admin Principal pode remover administradores.'
        );
      }

      const cleanEmail = email.trim().toLowerCase();
      if (!cleanEmail || cleanEmail === BOOTSTRAPPED_ADMIN_EMAIL) {
        throw new Error('O Admin Principal não pode ser removido.');
      }

      const cfgRef = doc(db, 'admin_config', 'settings');
      try {
        const existingSnap = await getDoc(cfgRef);
        if (!existingSnap.exists()) return;
        const existingData = existingSnap.data() as AdminConfig;
        const currentList = normalizeAdditionalAdminsList(existingData);
        const nextAdmins = currentList.filter((a) => a.email !== cleanEmail);
        const nextEmails = nextAdmins.map((a) => a.email);
        const nextSecondEmail = nextAdmins[0]?.email || '';
        const nextSecondName = nextAdmins[0]?.name || '';

        await updateDoc(cfgRef, {
          secondAdminEmail: nextSecondEmail,
          secondAdminName: nextSecondName,
          additionalAdminEmails: nextEmails,
          additionalAdmins: nextAdmins,
          updatedBy: currentUser.uid,
          updatedAt: serverTimestamp(),
        });

        setAdminConfig({
          primaryAdminEmail: BOOTSTRAPPED_ADMIN_EMAIL,
          secondAdminEmail: nextSecondEmail,
          secondAdminName: nextSecondName,
          additionalAdminEmails: nextEmails,
          additionalAdmins: nextAdmins,
          updatedBy: currentUser.uid,
        });

        pushToast(`Acesso administrativo de ${cleanEmail} removido.`, 'info');
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'admin_config/settings');
      }
    },
    [currentUser, isPrimaryAdmin, pushToast]
  );

  const addToCart = useCallback(
    (product: Product, quantity = 1) => {
      if (product.stock <= 0) {
        pushToast('Produto temporariamente sem estoque.', 'error');
        return;
      }
      setCart((prev) => {
        const existing = prev.find((item) => item.product.id === product.id);
        if (existing) {
          const nextQty = Math.min(product.stock, existing.quantity + quantity);
          return prev.map((item) =>
            item.product.id === product.id
              ? { product, quantity: nextQty }
              : item
          );
        }
        return [
          ...prev,
          { product, quantity: Math.min(product.stock, Math.max(1, quantity)) },
        ];
      });
      pushToast(`${product.name} adicionado à sacola.`, 'success');
    },
    [pushToast]
  );

  const updateCartQuantity = useCallback((productId: string, quantity: number) => {
    if (quantity <= 0) {
      setCart((prev) => prev.filter((item) => item.product.id !== productId));
      return;
    }
    setCart((prev) =>
      prev.map((item) =>
        item.product.id === productId
          ? {
              ...item,
              quantity: Math.min(item.product.stock, quantity),
            }
          : item
      )
    );
  }, []);

  const removeFromCart = useCallback((productId: string) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const cartCount = useMemo(
    () => cart.reduce((acc, item) => acc + item.quantity, 0),
    [cart]
  );

  const cartSubtotalCents = useMemo(
    () =>
      cart.reduce(
        (acc, item) => acc + item.product.priceCents * item.quantity,
        0
      ),
    [cart]
  );

  const syncProductPhotosSubcollection = useCallback(
    async (productId: string, galleryImages: string[], ownerUid: string) => {
      const photosCol = collection(db, 'products', productId, 'photos');
      const existingSnap = await getDocs(photosCol);

      // Delete old photos in chunks of 20
      for (let i = 0; i < existingSnap.docs.length; i += 20) {
        const delBatch = writeBatch(db);
        existingSnap.docs.slice(i, i + 20).forEach((d) => delBatch.delete(d.ref));
        await delBatch.commit();
      }

      // Write new photos in small chunks of 5 to stay well under 10 MiB Firestore batch limit
      const batchStamp = Date.now().toString(36);
      for (let i = 0; i < galleryImages.length; i += 5) {
        const chunk = galleryImages.slice(i, i + 5);
        const addBatch = writeBatch(db);
        chunk.forEach((imgUrl, offset) => {
          const position = i + offset;
          const photoId = `p_${String(position + 1).padStart(2, '0')}_${batchStamp}`;
          const photoRef = doc(db, 'products', productId, 'photos', photoId);
          addBatch.set(photoRef, {
            productId,
            imageUrl: imgUrl,
            position,
            createdBy: ownerUid,
            createdAt: serverTimestamp(),
          });
        });
        await addBatch.commit();
      }
    },
    []
  );

  const createProduct = useCallback(
    async (input: ProductInput) => {
      if (!currentUser || !isAdmin) {
        throw new Error('Permissão negada: apenas administradores.');
      }
      const validationErr = validateProductInput(input);
      if (validationErr) throw new Error(validationErr);

      const cleanSku = input.sku.trim().toUpperCase();
      const slug = cleanSku.toLowerCase().replace(/[^a-z0-9-]/g, '-');
      const productId = `${slug}-${Date.now().toString(36)}`;
      const productRef = doc(db, 'products', productId);

      const galleryImages = (
        input.images && input.images.length > 0
          ? input.images.map((s) => s.trim())
          : [input.imageUrl.trim()]
      ).slice(0, PRODUCT_LIMITS.maxPhotos);

      try {
        await setDoc(productRef, {
          name: input.name.trim(),
          sku: cleanSku,
          category: input.category,
          brand: input.brand.trim(),
          priceCents: input.priceCents,
          stock: input.stock,
          compatibility: input.compatibility.trim(),
          warranty: input.warranty.trim(),
          description: input.description.trim(),
          imageUrl: galleryImages[0],
          photoCount: galleryImages.length,
          featured: input.featured,
          createdBy: currentUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        await syncProductPhotosSubcollection(productId, galleryImages, currentUser.uid);

        pushToast(
          galleryImages.length > 1
            ? `Produto publicado com ${galleryImages.length} fotos no catálogo.`
            : 'Produto cadastrado no catálogo.',
          'success'
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `products/${productId}`);
      }
    },
    [currentUser, isAdmin, pushToast, syncProductPhotosSubcollection]
  );

  const updateProduct = useCallback(
    async (productId: string, input: ProductInput) => {
      if (!currentUser || !isAdmin) {
        throw new Error('Permissão negada: apenas administradores.');
      }
      const validationErr = validateProductInput(input);
      if (validationErr) throw new Error(validationErr);

      const galleryImages = (
        input.images && input.images.length > 0
          ? input.images.map((s) => s.trim())
          : [input.imageUrl.trim()]
      ).slice(0, PRODUCT_LIMITS.maxPhotos);

      const productRef = doc(db, 'products', productId);
      try {
        await updateDoc(productRef, {
          name: input.name.trim(),
          sku: input.sku.trim().toUpperCase(),
          category: input.category,
          brand: input.brand.trim(),
          priceCents: input.priceCents,
          stock: input.stock,
          compatibility: input.compatibility.trim(),
          warranty: input.warranty.trim(),
          description: input.description.trim(),
          imageUrl: galleryImages[0],
          photoCount: galleryImages.length,
          featured: input.featured,
          updatedAt: serverTimestamp(),
        });

        if (input.images && input.images.length > 0) {
          await syncProductPhotosSubcollection(productId, galleryImages, currentUser.uid);
        }

        pushToast(
          `Produto atualizado (${galleryImages.length} ${galleryImages.length === 1 ? 'foto' : 'fotos'}).`,
          'success'
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `products/${productId}`);
      }
    },
    [currentUser, isAdmin, pushToast, syncProductPhotosSubcollection]
  );

  const quickUpdatePriceAndStock = useCallback(
    async (productId: string, priceCents: number, stock: number) => {
      if (!currentUser || !isAdmin) {
        throw new Error('Permissão negada: apenas administradores.');
      }
      if (!Number.isInteger(priceCents) || priceCents < 100) {
        throw new Error('Preço inválido.');
      }
      if (!Number.isInteger(stock) || stock < 0 || stock > 100000) {
        throw new Error('Estoque inválido.');
      }
      const productRef = doc(db, 'products', productId);
      try {
        await updateDoc(productRef, {
          priceCents,
          stock,
          updatedAt: serverTimestamp(),
        });
        pushToast('Preço e estoque atualizados.', 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `products/${productId}`);
      }
    },
    [currentUser, isAdmin, pushToast]
  );

  const deleteProduct = useCallback(
    async (productId: string) => {
      if (!currentUser || !isAdmin) {
        throw new Error('Permissão negada: apenas administradores.');
      }
      const productRef = doc(db, 'products', productId);
      try {
        const photosSnap = await getDocs(collection(db, 'products', productId, 'photos'));
        for (let i = 0; i < photosSnap.docs.length; i += 20) {
          const delBatch = writeBatch(db);
          photosSnap.docs.slice(i, i + 20).forEach((d) => delBatch.delete(d.ref));
          await delBatch.commit();
        }
        await deleteDoc(productRef);
        pushToast('Produto removido do catálogo.', 'info');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `products/${productId}`);
      }
    },
    [currentUser, isAdmin, pushToast]
  );

  const fetchProductPhotos = useCallback(async (productId: string): Promise<string[]> => {
    try {
      const snap = await getDocs(collection(db, 'products', productId, 'photos'));
      if (snap.empty) return [];
      const rows = snap.docs.map((d) => d.data() as ProductPhoto);
      rows.sort((a, b) => a.position - b.position);
      return rows.map((r) => r.imageUrl);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, `products/${productId}/photos`);
    }
  }, []);

  const savePromoVideo = useCallback(
    async (payload: {
      title: string;
      subtitle: string;
      sourceType: 'upload' | 'url';
      videoUrl?: string;
      videoFile?: File | null;
      keepExistingUpload?: boolean;
      onUploadProgress?: (pct: number, loadedBytes: number, totalBytes: number) => void;
    }) => {
      if (!currentUser || !isAdmin) {
        throw new Error('Permissão negada: apenas administradores.');
      }

      const cleanTitle = sanitizeString(payload.title, PROMO_VIDEO_LIMITS.titleMax);
      const cleanSubtitle = sanitizeString(
        payload.subtitle || '',
        PROMO_VIDEO_LIMITS.subtitleMax
      );

      if (cleanTitle.length < PROMO_VIDEO_LIMITS.titleMin) {
        throw new Error('Informe um título com pelo menos 2 caracteres.');
      }

      const promoRef = doc(db, 'site_media', 'promo_video');
      const chunksCol = collection(db, 'site_media', 'promo_video', 'chunks');

      if (payload.sourceType === 'url') {
        const cleanUrl = sanitizeString(
          payload.videoUrl || '',
          PROMO_VIDEO_LIMITS.urlMax
        );
        if (!cleanUrl.startsWith('https://')) {
          throw new Error('Informe uma URL HTTPS válida (YouTube, Vimeo ou .mp4).');
        }

        try {
          if (promoVideo?.videoUrl?.startsWith('/api/promo-video/stream/')) {
            const oldFile = promoVideo.videoUrl.split('/').pop();
            if (oldFile) {
              const idToken = await currentUser.getIdToken();
              await fetch(`/api/promo-video/file/${encodeURIComponent(oldFile)}`, {
                method: 'DELETE',
                headers: { Authorization: `Bearer ${idToken}` },
              }).catch(() => undefined);
            }
          }

          const oldChunks = await getDocs(chunksCol);
          for (let i = 0; i < oldChunks.docs.length; i += 8) {
            const delBatch = writeBatch(db);
            oldChunks.docs.slice(i, i + 8).forEach((d) => delBatch.delete(d.ref));
            await delBatch.commit();
          }

          await setDoc(promoRef, {
            title: cleanTitle,
            subtitle: cleanSubtitle,
            sourceType: 'url',
            videoUrl: cleanUrl,
            mimeType: '',
            chunkCount: 0,
            updatedBy: currentUser.uid,
            updatedAt: serverTimestamp(),
          });

          pushToast('Vídeo de publicidade publicado com sucesso.', 'success');
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, 'site_media/promo_video');
        }
        return;
      }

      if (payload.keepExistingUpload && promoVideo?.sourceType === 'upload') {
        try {
          await updateDoc(promoRef, {
            title: cleanTitle,
            subtitle: cleanSubtitle,
            sourceType: 'upload',
            videoUrl: promoVideo.videoUrl || '',
            mimeType: promoVideo.mimeType || 'video/mp4',
            chunkCount: promoVideo.chunkCount || 0,
            updatedBy: currentUser.uid,
            updatedAt: serverTimestamp(),
          });
          pushToast('Detalhes do vídeo de publicidade atualizados.', 'success');
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, 'site_media/promo_video');
        }
        return;
      }

      const file = payload.videoFile;
      if (!file) {
        throw new Error('Selecione um vídeo do dispositivo (até 250 MB).');
      }

      const mimeType = validatePromoVideoFile(file);
      const idToken = await currentUser.getIdToken();
      const chunkSize = PROMO_VIDEO_LIMITS.uploadChunkBytes;
      const totalChunks = Math.ceil(file.size / chunkSize);

      const initRes = await fetch('/api/promo-video/upload/init', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          fileSize: file.size,
          totalChunks,
          mimeType,
          chunkSize,
        }),
      });
      if (!initRes.ok) {
        const errBody = (await initRes.json().catch(() => ({}))) as { error?: string };
        throw new Error(errBody.error || 'Não foi possível iniciar o envio do vídeo.');
      }
      const { uploadId } = (await initRes.json()) as { uploadId: string };

      payload.onUploadProgress?.(0, 0, file.size);

      for (let chunkIndex = 0; chunkIndex < totalChunks; chunkIndex++) {
        const start = chunkIndex * chunkSize;
        const end = Math.min(start + chunkSize, file.size);
        const slice = file.slice(start, end);

        const chunkRes = await fetch('/api/promo-video/upload/chunk', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${idToken}`,
            'Content-Type': 'application/octet-stream',
            'x-upload-id': uploadId,
            'x-chunk-index': String(chunkIndex),
          },
          body: slice,
        });
        if (!chunkRes.ok) {
          const errBody = (await chunkRes.json().catch(() => ({}))) as { error?: string };
          throw new Error(errBody.error || 'Falha durante o envio de uma parte do vídeo.');
        }

        const pct = Math.min(99, Math.round((end / file.size) * 100));
        payload.onUploadProgress?.(pct, end, file.size);
      }

      const completeRes = await fetch('/api/promo-video/upload/complete', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ uploadId }),
      });
      if (!completeRes.ok) {
        const errBody = (await completeRes.json().catch(() => ({}))) as { error?: string };
        throw new Error(errBody.error || 'Erro ao concluir gravação do vídeo.');
      }
      const completed = (await completeRes.json()) as { url: string; mimeType: string };
      payload.onUploadProgress?.(100, file.size, file.size);

      try {
        const oldChunks = await getDocs(chunksCol);
        for (let i = 0; i < oldChunks.docs.length; i += 8) {
          const delBatch = writeBatch(db);
          oldChunks.docs.slice(i, i + 8).forEach((d) => delBatch.delete(d.ref));
          await delBatch.commit();
        }

        await setDoc(promoRef, {
          title: cleanTitle,
          subtitle: cleanSubtitle,
          sourceType: 'upload',
          videoUrl: completed.url,
          mimeType: completed.mimeType || mimeType,
          chunkCount: 0,
          updatedBy: currentUser.uid,
          updatedAt: serverTimestamp(),
        });

        pushToast('Vídeo de publicidade publicado com sucesso.', 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'site_media/promo_video');
      }
    },
    [currentUser, isAdmin, promoVideo, pushToast]
  );

  const deletePromoVideo = useCallback(async () => {
    if (!currentUser || !isAdmin) {
      throw new Error('Permissão negada: apenas administradores.');
    }
    try {
      if (promoVideo?.videoUrl?.startsWith('/api/promo-video/stream/')) {
        const filename = promoVideo.videoUrl.split('/').pop();
        if (filename) {
          const idToken = await currentUser.getIdToken();
          await fetch(`/api/promo-video/file/${encodeURIComponent(filename)}`, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${idToken}` },
          }).catch(() => undefined);
        }
      }

      const chunksSnap = await getDocs(
        collection(db, 'site_media', 'promo_video', 'chunks')
      );
      for (let i = 0; i < chunksSnap.docs.length; i += 8) {
        const delBatch = writeBatch(db);
        chunksSnap.docs.slice(i, i + 8).forEach((d) => delBatch.delete(d.ref));
        await delBatch.commit();
      }
      await deleteDoc(doc(db, 'site_media', 'promo_video'));
      pushToast('Vídeo de publicidade removido.', 'info');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'site_media/promo_video');
    }
  }, [currentUser, isAdmin, promoVideo, pushToast]);

  const placeSecureOrder = useCallback(
    async (payload: CheckoutPayload): Promise<Order> => {
      if (!currentUser) {
        throw new Error('Faça login para concluir seu pedido.');
      }
      if (!currentUser.emailVerified) {
        throw new Error('Verifique seu e-mail antes de finalizar o pedido.');
      }
      if (cart.length === 0) {
        throw new Error('Sua sacola está vazia.');
      }

      const orderId = `ord_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const orderNumber = `OAS-${Date.now().toString(36).toUpperCase().slice(-6)}`;
      const itemCount = cart.reduce((acc, i) => acc + i.quantity, 0);
      const subtotalCents = cart.reduce(
        (acc, i) => acc + i.product.priceCents * i.quantity,
        0
      );
      const discountCents = Math.min(subtotalCents, Math.max(0, payload.discountCents));
      const shippingCents = Math.max(0, payload.shippingCents);
      const totalCents = subtotalCents - discountCents + shippingCents;

      const batch = writeBatch(db);
      const orderRef = doc(db, 'orders', orderId);

      const orderDocData = {
        orderNumber,
        userId: currentUser.uid,
        customerName: sanitizeString(payload.customerName, 100),
        customerEmail: sanitizeString(payload.customerEmail, 150),
        customerPhone: sanitizeString(payload.customerPhone, 30),
        customerDocument: sanitizeString(payload.customerDocument, 20),
        addressCep: sanitizeString(payload.addressCep || '', USER_LIMITS.cepMax),
        addressStreet: sanitizeString(payload.addressStreet, USER_LIMITS.streetMax),
        addressNumber: sanitizeString(payload.addressNumber, USER_LIMITS.numberMax),
        addressComplement: sanitizeString(payload.addressComplement || '', USER_LIMITS.complementMax),
        addressCity: sanitizeString(payload.addressCity, USER_LIMITS.cityMax),
        addressState: sanitizeString(payload.addressState, USER_LIMITS.stateMax),
        paymentMethod: payload.paymentMethod,
        paymentSummary: sanitizeString(payload.paymentSummary, 80),
        itemCount,
        subtotalCents,
        discountCents,
        shippingCents,
        totalCents,
        status: 'pending' as OrderStatus,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      batch.set(orderRef, orderDocData);

      for (let idx = 0; idx < cart.length; idx++) {
        const cartItem = cart[idx];
        if (cartItem.product.stock < cartItem.quantity) {
          throw new Error(`Estoque insuficiente para ${cartItem.product.name}.`);
        }
        const itemId = `item_${idx + 1}_${cartItem.product.id.slice(0, 24)}`;
        const itemRef = doc(db, 'orders', orderId, 'items', itemId);
        batch.set(itemRef, {
          orderId,
          userId: currentUser.uid,
          productId: cartItem.product.id,
          name: sanitizeString(cartItem.product.name, 120),
          sku: cartItem.product.sku,
          category: cartItem.product.category,
          imageUrl: cartItem.product.imageUrl,
          unitPriceCents: cartItem.product.priceCents,
          quantity: cartItem.quantity,
        });

        const prodRef = doc(db, 'products', cartItem.product.id);
        batch.update(prodRef, {
          stock: cartItem.product.stock - cartItem.quantity,
          lastOrderId: orderId,
          updatedAt: serverTimestamp(),
        });
      }

      // Sync customer shipping info to profile
      const userRef = doc(db, 'users', currentUser.uid);
      batch.update(userRef, {
        name: sanitizeString(payload.customerName, USER_LIMITS.nameMax),
        phone: sanitizeString(payload.customerPhone, USER_LIMITS.phoneMax),
        documentId: sanitizeString(payload.customerDocument, USER_LIMITS.documentIdMax),
        addressCep: sanitizeString(payload.addressCep, USER_LIMITS.cepMax),
        addressStreet: sanitizeString(payload.addressStreet, USER_LIMITS.streetMax),
        addressNumber: sanitizeString(payload.addressNumber, USER_LIMITS.numberMax),
        addressComplement: sanitizeString(payload.addressComplement || '', USER_LIMITS.complementMax),
        addressCity: sanitizeString(payload.addressCity, USER_LIMITS.cityMax),
        addressState: sanitizeString(payload.addressState, USER_LIMITS.stateMax),
        updatedAt: serverTimestamp(),
      });

      try {
        await batch.commit();
        clearCart();
        pushToast(`Pedido ${orderNumber} confirmado com segurança.`, 'success');
        return {
          id: orderId,
          ...orderDocData,
        };
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `orders/${orderId}`);
      }
    },
    [currentUser, cart, clearCart, pushToast]
  );

  const updateOrderStatus = useCallback(
    async (orderId: string, status: OrderStatus) => {
      if (!currentUser || !isAdmin) {
        throw new Error('Apenas administradores podem atualizar pedidos.');
      }
      const orderRef = doc(db, 'orders', orderId);
      try {
        await updateDoc(orderRef, {
          status,
          updatedAt: serverTimestamp(),
        });
        pushToast('Status do pedido atualizado.', 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
      }
    },
    [currentUser, isAdmin, pushToast]
  );

  const cancelOwnOrder = useCallback(
    async (orderId: string) => {
      if (!currentUser) return;
      const orderRef = doc(db, 'orders', orderId);
      try {
        await updateDoc(orderRef, {
          status: 'cancelled',
          updatedAt: serverTimestamp(),
        });
        pushToast('Pedido cancelado.', 'info');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
      }
    },
    [currentUser, pushToast]
  );

  const fetchOrderItems = useCallback(async (orderId: string): Promise<OrderItem[]> => {
    const itemsRef = collection(db, 'orders', orderId, 'items');
    try {
      const snap = await getDocs(itemsRef);
      return snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<OrderItem, 'id'>),
      }));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, `orders/${orderId}/items`);
    }
  }, []);

  const value: StoreContextValue = {
    currentUser,
    userProfile,
    authReady,
    isAdmin,
    isPrimaryAdmin,
    isSecondAdmin,
    adminConfig,
    products,
    productsLoading,
    orders,
    ordersLoading,
    registeredUsers,
    usersLoading,
    cart,
    cartCount,
    cartSubtotalCents,
    toasts,
    pushToast,
    dismissToast,
    signInWithGoogle,
    signInWithEmail,
    registerWithEmail,
    resendVerificationEmail,
    refreshAuthUser,
    logout,
    saveUserProfile,
    addAdditionalAdmin,
    removeAdditionalAdmin,
    addToCart,
    updateCartQuantity,
    removeFromCart,
    clearCart,
    createProduct,
    updateProduct,
    quickUpdatePriceAndStock,
    deleteProduct,
    fetchProductPhotos,
    promoVideo,
    promoVideoPlayableUrl,
    promoVideoLoading,
    savePromoVideo,
    deletePromoVideo,
    placeSecureOrder,
    updateOrderStatus,
    cancelOwnOrder,
    fetchOrderItems,
  };

  return (
    <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
  );
};

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error('useStore deve ser usado dentro de StoreProvider');
  }
  return ctx;
}
