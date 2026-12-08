import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { 
  ShoppingBag,
  Truck,
  MapPin,
  Navigation, 
  Package, 
  CheckCircle2, 
  Clock, 
  RefreshCw,
  Send,
  Sparkles,
  Zap,
  Crown,
  Award,
  Gift,
  Settings,
  Save,
  Plus,
  Sliders,
  Users,
  Lock,
  LogOut,
  ShieldAlert,
  Check,
  X,
  UserPlus,
  Trash2,
  Ticket,
  Search,
  ScanLine,
  LayoutDashboard,
  ShieldCheck,
  ArrowRight,
  UtensilsCrossed,
  BarChart3,
  TrendingUp,
  DollarSign,
  Calendar,
  Edit3,
  Eye,
  EyeOff,
  Flame,
  Layers,
  ChefHat,
  Ban,
  UserCheck,
  AlertTriangle,
  KeyRound,
  Loader2,
  Phone,
  User,
  CreditCard,
  Upload,
  Menu,
  Sun,
  Moon,
  ExternalLink,
  Copy,
  Download,
  Star,
  PanelLeft,
  ChevronRight
} from 'lucide-react';
import { 
  getAdminOrders, 
  validateOrder, 
  finishOrder, 
  deliverOrder, 
  cancelOrder, 
  Order, 
  getStoredAdminUser,
  getAuthToken,
  removeAuthToken,
  AdminUser,
  getAdminUsers,
  createAdminUser,
  updateMyAdminCredentials,
  updateAdminUserStatus,
  deleteAdminUser,
  getLoyaltySettings, 
  updateLoyaltySettings, 
  getAllLoyaltyMembers, 
  addLoyaltyOrderStamp, 
  adjustLoyaltyMember, 
  recordClientVisit,
  getProducts,
  createProduct,
  updateProduct,
  toggleProductAvailability,
  deleteProduct,
  getProductCategories,
  addProductCategory,
  updateProductCategory,
  deleteProductCategory,
  ProductCategory,
  getAdminDetailedStats,
  Product,
  AdminDetailedStats,
  LoyaltySettings, 
  LoyaltyMember, 
  getDeliverySettings,
  updateDeliverySettings,
  DeliverySettings,
  DeliveryNeighborhood,
  getUnmatchedPayments,
  resolveUnmatchedPayment,
  UnmatchedPayment,
  uploadImageAsset,
  getUploadStatus
} from '../services/api';
import { getSocket, joinAdmin } from '../services/socket';
import { formatFrenchDateTime, formatOrderSlotFromNotes } from '../utils/dateFormat';

export function AdminDashboard() {
  // État pour les tarifs et paramètres de livraison au kilomètre et par quartier
  const [deliveryData, setDeliveryData] = useState<DeliverySettings>({
    id: 1,
    price_per_km: 250,
    min_fee: 1000,
    free_threshold: 50000,
    origin_lat: 12.3714,
    origin_lng: -1.5197,
    origin_address: 'Atelier Les Douceurs de Lê Ci, Ouagadougou',
    is_active: true,
    neighborhoods: [
      { name: 'Koulouba', fee: 1000 },
      { name: 'Zone du Bois', fee: 1000 },
      { name: 'Dassasgho', fee: 1000 },
      { name: 'Gounghin', fee: 1000 },
      { name: 'Patte d\'Oie', fee: 1200 },
      { name: 'Ouaga 2000', fee: 1500 },
      { name: 'Somgandé', fee: 1500 },
      { name: 'Pissy', fee: 1800 },
      { name: 'Karpala', fee: 2000 },
      { name: 'Tampouy', fee: 2000 },
      { name: 'Kossodo', fee: 2000 },
      { name: 'Saaba', fee: 2500 }
    ]
  });
  const [newNeighborhoodName, setNewNeighborhoodName] = useState('');
  const [newNeighborhoodFee, setNewNeighborhoodFee] = useState<number>(1000);
  const [savingDelivery, setSavingDelivery] = useState(false);
  const [deliverySuccessMsg, setDeliverySuccessMsg] = useState('');
  const [simulatedKm, setSimulatedKm] = useState<number>(5);

  const navigate = useNavigate();

  // Session & Auth RBAC
  const [currentUser, setCurrentUser] = useState<AdminUser | null>(getStoredAdminUser());
  const isGerant = currentUser?.role === 'gerant';

  const [activeTab, setActiveTab] = useState<'orders' | 'menu' | 'stats' | 'loyalty' | 'team' | 'delivery'>('orders');
  const [adminTheme, setAdminTheme] = useState<'dark' | 'light'>(() => {
    try {
      return localStorage.getItem('le_ci_admin_theme_v2') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [orderSearch, setOrderSearch] = useState('');
  const [copiedRef, setCopiedRef] = useState<string | null>(null);
  const [statsPeriod, setStatsPeriod] = useState<'today' | '7d' | '30d' | 'all'>('30d');
  const [loyaltySearch, setLoyaltySearch] = useState('');
  const [loyaltyFilter, setLoyaltyFilter] = useState<'all' | 'near_reward' | 'repeat' | 'inactive'>('all');
  const [stampModalMember, setStampModalMember] = useState<LoyaltyMember | null>(null);
  const [stampAmount, setStampAmount] = useState('');
  const [stampReason, setStampReason] = useState('Commande directe (WhatsApp / Boutique)');
  const [stamping, setStamping] = useState(false);

  const handleConfirmStamp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stampModalMember) return;
    setStamping(true);
    try {
      const amountVal = Number(stampAmount) || 0;
      const res = await addLoyaltyOrderStamp({
        phone: stampModalMember.phone,
        amountFcfa: amountVal,
        reason: stampReason.trim() || 'Commande directe (WhatsApp / Boutique)'
      });
      if (res?.member) {
        setLoyaltyMembers((prev) =>
          prev.map((m) => (m.phone === res.member.phone ? { ...m, ...res.member } : m))
        );
      }
      setStampModalMember(null);
      setStampAmount('');
    } catch (err: any) {
      alert(err.message || "Erreur lors de l'ajout de la commande");
    } finally {
      setStamping(false);
    }
  };

  const toggleAdminTheme = () => {
    setAdminTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem('le_ci_admin_theme_v2', next);
      } catch {}
      return next;
    });
  };

  const selectTab = (tab: typeof activeTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  const tabTitles: Record<typeof activeTab, string> = {
    orders: 'Commandes',
    menu: 'Gestion des Plats',
    stats: 'Statistiques & Ventes',
    loyalty: 'Fidélité',
    team: 'Utilisateurs',
    delivery: 'Livraison'
  };
  const [orders, setOrders] = useState<Order[]>([]);
  const [unmatchedPayments, setUnmatchedPayments] = useState<UnmatchedPayment[]>([]);
  const [selectedOrderForPayment, setSelectedOrderForPayment] = useState<Record<number, string>>({});
  const [resolvingPaymentId, setResolvingPaymentId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<string>('ALL');
  const [nowTick, setNowTick] = useState<number>(() => Date.now());

  useEffect(() => {
    const t = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  // État Utilisateurs & Mes accès (RBAC)
  const [teamUsers, setTeamUsers] = useState<AdminUser[]>([]);
  const [loadingTeam, setLoadingTeam] = useState(false);
  const [newUserForm, setNewUserForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'employe' as 'gerant' | 'employe'
  });
  const [myCredsForm, setMyCredsForm] = useState({
    name: '',
    email: '',
    currentPassword: '',
    newPassword: ''
  });
  const [savingMyCreds, setSavingMyCreds] = useState(false);
  const [teamMessage, setTeamMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Retour visuel rapide sur les actions du dashboard
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const triggerFeedback = (text: string, type: 'success' | 'error' = 'success') => {
    setActionFeedback({ type, text });
    window.setTimeout(() => {
      setActionFeedback((curr) => (curr?.text === text ? null : curr));
    }, 3000);
  };

  // État Gestion des Plats & Catégories
  const [menuSubSection, setMenuSubSection] = useState<'all' | 'plats' | 'categories'>('all');
  const [products, setProducts] = useState<Product[]>([]);
  const [productCategories, setProductCategories] = useState<ProductCategory[]>([
    { id: 1, name: 'Signature de la maison' },
    { id: 2, name: 'Douceurs salées' },
    { id: 3, name: 'Douceurs sucrées' },
    { id: 4, name: 'Paquets' },
    { id: 5, name: 'Gâteaux' }
  ]);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [editingCategory, setEditingCategory] = useState<ProductCategory | null>(null);
  const [addingCategory, setAddingCategory] = useState(false);
  const [categorySuccessMsg, setCategorySuccessMsg] = useState('');
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [productCategoryFilter, setProductCategoryFilter] = useState('Tous');
  const [productSearch, setProductSearch] = useState('');
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [portionsList, setPortionsList] = useState<{ label: string; price: number }[]>([
    { label: '6 parts', price: 12000 },
    { label: '8 parts', price: 15000 },
    { label: '10 parts', price: 20000 },
    { label: '12 parts', price: 25000 },
    { label: '15 parts', price: 30000 },
    { label: '20 parts', price: 40000 },
    { label: '+ de 20 parts', price: 50000 }
  ]);
  const [compositionList, setCompositionList] = useState<{ name: string; count: number }[]>([
    { name: 'Mini pizza', count: 20 },
    { name: 'Nem', count: 13 },
    { name: 'Pastel', count: 11 }
  ]);
  const [savingProduct, setSavingProduct] = useState(false);
  const [uploadingProductImages, setUploadingProductImages] = useState(false);
  const [cloudinaryReady, setCloudinaryReady] = useState<boolean | null>(null);
  const [productModalError, setProductModalError] = useState('');
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [productFormData, setProductFormData] = useState({
    name: '',
    category: 'Gâteaux',
    price: 12000,
    description: '',
    images: [] as string[],
    is_available: true,
    min_pieces: 20
  });

  // État Statistiques Ventes Détaillées
  const [detailedStats, setDetailedStats] = useState<AdminDetailedStats | null>(null);
  const [loadingStats, setLoadingStats] = useState(false);

  // Fidélité
  const [loyaltySettings, setLoyaltySettings] = useState<LoyaltySettings | null>(null);
  const [loyaltyMembers, setLoyaltyMembers] = useState<LoyaltyMember[]>([]);

  // Contrôle de session au montage
  useEffect(() => {
    const token = getAuthToken();
    const stored = getStoredAdminUser();
    if (!token || !stored) {
      navigate('/portailLECI2026/login', { replace: true });
      return;
    }
    setCurrentUser(stored);
    setMyCredsForm((prev) => ({
      ...prev,
      name: stored.name || '',
      email: stored.email || ''
    }));
  }, [navigate]);

  // Si un employé tente d'accéder à un onglet réservé au gérant, on le force sur les commandes
  useEffect(() => {
    if (!isGerant && ['stats', 'team', 'delivery'].includes(activeTab)) {
      setActiveTab('orders');
    }
  }, [isGerant, activeTab]);

  // Déconnexion
  const handleLogout = () => {
    removeAuthToken();
    navigate('/portailLECI2026/login', { replace: true });
  };

  // Chargement des commandes et des paiements orphelins
  const loadOrders = async () => {
    try {
      setLoading(true);
      const [data, unmatched] = await Promise.all([
        getAdminOrders(),
        getUnmatchedPayments().catch(() => [])
      ]);
      setOrders(data);
      setUnmatchedPayments(unmatched);
    } catch (err: any) {
      if (err.message && err.message.includes('expiré')) {
        handleLogout();
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResolveUnmatchedPayment = async (paymentId: number) => {
    const orderId = selectedOrderForPayment[paymentId];
    if (!orderId) {
      alert('Veuillez sélectionner une commande à associer à ce paiement.');
      return;
    }
    setResolvingPaymentId(paymentId);
    try {
      await resolveUnmatchedPayment(paymentId, orderId);
      await loadOrders();
      if (isGerant) loadDetailedStats();
    } catch (err: any) {
      alert(err.message || 'Erreur lors de l\'association du paiement');
    } finally {
      setResolvingPaymentId(null);
    }
  };

  // Chargement de l'équipe (Gérant uniquement)
  const loadTeam = async () => {
    if (!isGerant) return;
    try {
      setLoadingTeam(true);
      const list = await getAdminUsers();
      setTeamUsers(list);
    } catch (err: any) {
      if (err.message && err.message.includes('expiré')) {
        handleLogout();
      }
    } finally {
      setLoadingTeam(false);
    }
  };

  // Chargement des plats et des catégories
  const loadProducts = async () => {
    try {
      setLoadingProducts(true);
      const [list, cats] = await Promise.all([
        getProducts(),
        getProductCategories().catch(() => [])
      ]);
      setProducts(list);
      if (cats && cats.length > 0) {
        setProductCategories(cats);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingProducts(false);
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newCategoryName.trim();
    if (!clean) return;
    setAddingCategory(true);
    setCategorySuccessMsg('');
    try {
      if (editingCategory) {
        const updated = await updateProductCategory(editingCategory.id, clean);
        setProductCategories(updated);
        setEditingCategory(null);
        setNewCategoryName('');
        setCategorySuccessMsg(`Catégorie modifiée en « ${clean} » avec succès !`);
        await loadProducts();
      } else {
        const updated = await addProductCategory(clean);
        setProductCategories(updated);
        setNewCategoryName('');
        setCategorySuccessMsg(`Catégorie « ${clean} » ajoutée avec succès !`);
      }
      setTimeout(() => setCategorySuccessMsg(''), 3500);
    } catch (err: any) {
      alert(err.message || 'Erreur lors de l\'enregistrement de la catégorie');
    } finally {
      setAddingCategory(false);
    }
  };

  const handleStartEditCategory = (cat: ProductCategory) => {
    setEditingCategory(cat);
    setNewCategoryName(cat.name);
  };

  const handleCancelEditCategory = () => {
    setEditingCategory(null);
    setNewCategoryName('');
  };

  const handleDeleteCategory = async (cat: ProductCategory) => {
    if (!window.confirm(`Supprimer la catégorie « ${cat.name} » ?`)) return;
    try {
      const updated = await deleteProductCategory(cat.id);
      setProductCategories(updated);
      if (editingCategory?.id === cat.id) {
        setEditingCategory(null);
        setNewCategoryName('');
      }
      if (productCategoryFilter === cat.name) {
        setProductCategoryFilter('Tous');
      }
    } catch (err: any) {
      alert(err.message || 'Erreur lors de la suppression de la catégorie');
    }
  };

  const handleProductImagesUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    const oversized = files.filter((f) => f.size > 10 * 1024 * 1024);
    if (oversized.length > 0) {
      triggerFeedback(`${oversized.length} image(s) ignorée(s) (maximum 10 Mo par fichier).`, 'error');
    }

    const validFiles = files.filter((f) => f.size <= 10 * 1024 * 1024);
    if (validFiles.length === 0) return;

    setUploadingProductImages(true);
    try {
      const results = await Promise.all(validFiles.map((file) => uploadImageAsset(file, 'admin')));
      const uploadedUrls = results.map((r) => r.url).filter(Boolean);
      const cloudCount = results.filter((r) => r.storage === 'cloudinary').length;
      if (results.length > 0) {
        setCloudinaryReady(cloudCount > 0);
      }
      if (uploadedUrls.length > 0) {
        setProductFormData((prev) => ({
          ...prev,
          images: [...prev.images, ...uploadedUrls]
        }));
        triggerFeedback(
          cloudCount === uploadedUrls.length
            ? `${uploadedUrls.length} image(s) envoyée(s) sur Cloudinary CDN !`
            : `${uploadedUrls.length} image(s) ajoutée(s) à la fiche du plat.`
        );
      }
    } catch {
      triggerFeedback('Impossible de traiter une ou plusieurs images.', 'error');
    } finally {
      setUploadingProductImages(false);
    }
  };

  const handleAddProductImageUrl = () => {
    const clean = imageUrlInput.trim();
    if (!clean) return;
    setProductFormData((prev) => ({
      ...prev,
      images: prev.images.includes(clean) ? prev.images : [...prev.images, clean]
    }));
    setImageUrlInput('');
    triggerFeedback('URL d’image ajoutée.');
  };

  const handleRemoveProductImage = (index: number) => {
    setProductFormData((prev) => ({
      ...prev,
      images: prev.images.filter((_, idx) => idx !== index)
    }));
  };

  const handleSetMainProductImage = (index: number) => {
    setProductFormData((prev) => {
      if (index <= 0 || index >= prev.images.length) return prev;
      const picked = prev.images[index];
      const next = [picked, ...prev.images.filter((_, idx) => idx !== index)];
      return { ...prev, images: next };
    });
    triggerFeedback('Image principale mise à jour.');
  };

  // Chargement des stats détaillées
  const loadDetailedStats = async () => {
    if (!isGerant) return;
    try {
      setLoadingStats(true);
      const stats = await getAdminDetailedStats();
      setDetailedStats(stats);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingStats(false);
    }
  };

  // Chargement fidélité
  const loadLoyaltyData = async () => {
    try {
      const [s, m] = await Promise.all([
        getLoyaltySettings().catch(() => null),
        getAllLoyaltyMembers().catch(() => [])
      ]);
      if (s) setLoyaltySettings(s);
      setLoyaltyMembers(m);
    } catch (err) {
      console.error(err);
    }
  };

  // Chargement livraison (Gérant)
  const loadDeliverySettings = async () => {
    if (!isGerant) return;
    try {
      const d = await getDeliverySettings().catch(() => null);
      if (d) setDeliveryData(d);
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddNeighborhood = () => {
    const cleanName = newNeighborhoodName.trim();
    if (!cleanName) return;
    const feeVal = Math.max(0, Number(newNeighborhoodFee) || 1000);
    const currentList = deliveryData.neighborhoods || [];
    const existsIdx = currentList.findIndex(q => q.name.toLowerCase() === cleanName.toLowerCase());
    let updatedList: DeliveryNeighborhood[];
    if (existsIdx >= 0) {
      updatedList = currentList.map((q, idx) => idx === existsIdx ? { name: cleanName, fee: feeVal } : q);
    } else {
      updatedList = [...currentList, { name: cleanName, fee: feeVal }];
    }
    setDeliveryData(prev => ({ ...prev, neighborhoods: updatedList }));
    setNewNeighborhoodName('');
    setNewNeighborhoodFee(1000);
  };

  const handleUpdateNeighborhoodFee = (index: number, fee: number) => {
    const currentList = [...(deliveryData.neighborhoods || [])];
    if (currentList[index]) {
      currentList[index] = { ...currentList[index], fee: Math.max(0, Number(fee) || 0) };
      setDeliveryData(prev => ({ ...prev, neighborhoods: currentList }));
    }
  };

  const handleUpdateNeighborhoodName = (index: number, name: string) => {
    const currentList = [...(deliveryData.neighborhoods || [])];
    if (currentList[index]) {
      currentList[index] = { ...currentList[index], name };
      setDeliveryData(prev => ({ ...prev, neighborhoods: currentList }));
    }
  };

  const handleRemoveNeighborhood = (index: number) => {
    const currentList = (deliveryData.neighborhoods || []).filter((_, i) => i !== index);
    setDeliveryData(prev => ({ ...prev, neighborhoods: currentList }));
  };

  const handleSaveDeliverySettings = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setSavingDelivery(true);
    setDeliverySuccessMsg('');
    try {
      const res = await updateDeliverySettings(deliveryData);
      if (res && res.settings) {
        setDeliveryData(res.settings);
      }
      setDeliverySuccessMsg(res.message || 'Liste des quartiers et tarifs de livraison enregistrée avec succès !');
      setTimeout(() => setDeliverySuccessMsg(''), 4000);
    } catch (err: any) {
      alert(err.message || 'Erreur lors de la sauvegarde des paramètres de livraison');
    } finally {
      setSavingDelivery(false);
    }
  };

  useEffect(() => {
    if (!currentUser) return;
    loadOrders();
    loadProducts();
    loadLoyaltyData();

    if (isGerant) {
      loadTeam();
      loadDetailedStats();
      loadDeliverySettings();
    }

    // Connexion WebSocket pour notifications temps réel
    const socket = getSocket();
    joinAdmin();

    const handleOrderEvent = () => {
      loadOrders();
      if (isGerant) loadDetailedStats();
    };

    socket.on('order:created', handleOrderEvent);
    socket.on('order:status_changed', handleOrderEvent);
    socket.on('order:validated', handleOrderEvent);
    socket.on('payment:unmatched', handleOrderEvent);

    return () => {
      socket.off('order:created', handleOrderEvent);
      socket.off('order:status_changed', handleOrderEvent);
      socket.off('order:validated', handleOrderEvent);
      socket.off('payment:unmatched', handleOrderEvent);
    };
  }, [currentUser, isGerant]);

  // Actions Commandes
  const handleValidateOrder = async (id: string) => {
    setBusyOrderId(id);
    try {
      await validateOrder(id);
      await loadOrders();
      if (isGerant) loadDetailedStats();
      triggerFeedback('Commande validée et envoyée en préparation !');
    } catch (err: any) {
      triggerFeedback(err.message || 'Erreur validation commande', 'error');
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleFinishOrder = async (id: string) => {
    setBusyOrderId(id);
    try {
      await finishOrder(id);
      await loadOrders();
      triggerFeedback('Commande marquée comme prête !');
    } catch (err: any) {
      triggerFeedback(err.message || 'Erreur lors de la mise à jour', 'error');
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleDeliverOrder = async (id: string) => {
    setBusyOrderId(id);
    try {
      const res = await deliverOrder(id);
      if (res?.order) {
        setOrders((prev) => prev.map((o) => (o.id === id ? { ...o, statut: res.order.statut || 'LIVREE' } : o)));
      }
      await loadOrders();
      triggerFeedback('Commande marquée comme livrée / récupérée !');
    } catch (err: any) {
      triggerFeedback(err.message || 'Erreur lors du passage en statut livré', 'error');
    } finally {
      setBusyOrderId(null);
    }
  };

  // Actions Utilisateurs & Mes accès (RBAC)
  const handleUpdateMyCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!myCredsForm.currentPassword.trim()) {
      setTeamMessage({ type: 'error', text: 'Veuillez saisir votre mot de passe actuel pour confirmer.' });
      return;
    }
    if (myCredsForm.newPassword.trim() && myCredsForm.newPassword.trim().length < 8) {
      setTeamMessage({ type: 'error', text: 'Le nouveau mot de passe doit comporter au moins 8 caractères.' });
      return;
    }
    setSavingMyCreds(true);
    setTeamMessage(null);
    try {
      const res = await updateMyAdminCredentials({
        currentPassword: myCredsForm.currentPassword,
        name: myCredsForm.name.trim(),
        email: myCredsForm.email.trim(),
        newPassword: myCredsForm.newPassword.trim() || undefined
      });
      setCurrentUser(res.user);
      setMyCredsForm({
        name: res.user.name || '',
        email: res.user.email || '',
        currentPassword: '',
        newPassword: ''
      });
      setTeamMessage({ type: 'success', text: res.message || 'Vos accès ont été mis à jour avec succès !' });
      loadTeam();
    } catch (err: any) {
      setTeamMessage({ type: 'error', text: err.message || 'Erreur lors de la mise à jour de vos accès' });
    } finally {
      setSavingMyCreds(false);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUserForm.name || !newUserForm.email || !newUserForm.password) {
      setTeamMessage({ type: 'error', text: 'Tous les champs sont requis.' });
      return;
    }
    if (newUserForm.password.length < 8) {
      setTeamMessage({ type: 'error', text: 'Le mot de passe doit comporter au moins 8 caractères.' });
      return;
    }

    try {
      await createAdminUser(newUserForm);
      setTeamMessage({ type: 'success', text: `Accès créé pour ${newUserForm.name} (${newUserForm.email})` });
      setNewUserForm({ name: '', email: '', password: '', role: 'employe' });
      loadTeam();
    } catch (err: any) {
      setTeamMessage({ type: 'error', text: err.message || 'Erreur création compte' });
    }
  };

  const handleToggleUserStatus = async (user: AdminUser) => {
    const newStatus = user.status === 'active' ? 'blocked' : 'active';
    const actionText = newStatus === 'blocked' ? 'bloquer' : 'débloquer';
    if (!confirm(`Voulez-vous vraiment ${actionText} l'accès de ${user.name} ?`)) return;

    try {
      await updateAdminUserStatus(user.id, newStatus);
      loadTeam();
    } catch (err: any) {
      alert(err.message || 'Erreur');
    }
  };

  const handleDeleteUser = async (user: AdminUser) => {
    if (user.id === currentUser?.id) {
      alert('Vous ne pouvez pas supprimer votre propre compte connecté.');
      return;
    }
    if (!confirm(`ATTENTION : Supprimer définitivement le compte de ${user.name} (${user.email}) ?`)) return;

    try {
      await deleteAdminUser(user.id);
      loadTeam();
    } catch (err: any) {
      alert(err.message || 'Erreur suppression');
    }
  };

  // Actions Gestion des Plats
  const getDefaultCakePortions = (basePrice = 10500) => {
    if (basePrice === 10500 || basePrice === 12000) {
      return [
        { label: '6 parts', price: 10500 },
        { label: '8 parts', price: 13500 },
        { label: '10 parts', price: 17500 },
        { label: '12 parts', price: 20500 },
        { label: '15 parts', price: 25000 },
        { label: '20 parts', price: 33000 },
        { label: 'Et plus...', price: 41000 }
      ];
    }
    return [
      { label: '6 parts', price: Math.max(500, basePrice) },
      { label: '8 parts', price: Math.max(500, Math.round(basePrice * 1.25)) },
      { label: '10 parts', price: Math.max(500, Math.round(basePrice * 1.65)) },
      { label: '12 parts', price: Math.max(500, Math.round(basePrice * 2)) },
      { label: '15 parts', price: Math.max(500, Math.round(basePrice * 2.5)) },
      { label: '20 parts', price: Math.max(500, Math.round(basePrice * 3.3)) },
      { label: 'Et plus...', price: Math.max(500, Math.round(basePrice * 4.1)) }
    ];
  };

  const applyOfficialCakePreset = (presetKey: string) => {
    const presets: Record<string, { label: string; price: number }[]> = {
      arzanier_orsia: [
        { label: '6 parts', price: 10500 },
        { label: '8 parts', price: 13500 },
        { label: '10 parts', price: 17500 },
        { label: '12 parts', price: 20500 },
        { label: '15 parts', price: 25000 },
        { label: '20 parts', price: 33000 },
        { label: 'Et plus...', price: 41000 }
      ],
      moka_chocolat: [
        { label: '6 parts', price: 8500 },
        { label: '8 parts', price: 10500 },
        { label: '10 parts', price: 13500 },
        { label: '12 parts', price: 15500 },
        { label: '15 parts', price: 21000 },
        { label: '20 parts', price: 26000 },
        { label: 'Et plus...', price: 32500 }
      ],
      moka_fraise: [
        { label: '6 parts', price: 9000 },
        { label: '8 parts', price: 11000 },
        { label: '10 parts', price: 14500 },
        { label: '12 parts', price: 16500 },
        { label: '15 parts', price: 22000 },
        { label: '20 parts', price: 27000 },
        { label: 'Et plus...', price: 33500 }
      ],
      foret: [
        { label: '6 parts', price: 10500 },
        { label: '8 parts', price: 13500 },
        { label: '10 parts', price: 16500 },
        { label: '12 parts', price: 20000 },
        { label: '15 parts', price: 25500 },
        { label: '20 parts', price: 32000 },
        { label: 'Et plus...', price: 40000 }
      ],
      infini_fraisier: [
        { label: '6 parts', price: 10500 },
        { label: '8 parts', price: 13500 },
        { label: '10 parts', price: 18500 },
        { label: '12 parts', price: 21000 },
        { label: '15 parts', price: 25000 },
        { label: '20 parts', price: 36000 },
        { label: 'Et plus...', price: 45000 }
      ],
      gateau_glace: [
        { label: '6 parts', price: 11000 },
        { label: '8 parts', price: 14000 },
        { label: '10 parts', price: 17000 },
        { label: '12 parts', price: 20500 },
        { label: '15 parts', price: 25500 },
        { label: '20 parts', price: 34000 },
        { label: 'Et plus...', price: 42500 }
      ],
      mariage_pieces_montees: [
        { label: '2 étages — Option 1', price: 30000 },
        { label: '2 étages — Option 2', price: 50000 },
        { label: '3 étages — Option 1', price: 60000 },
        { label: '3 étages — Option 2', price: 80000 },
        { label: '3 étages — Option 3', price: 100000 },
        { label: '4 étages — Option 1', price: 100000 },
        { label: '4 étages — Option 2', price: 125000 },
        { label: '4 étages — Option 3', price: 150000 },
        { label: '5 étages — Option 1', price: 150000 },
        { label: '5 étages — Option 2', price: 200000 }
      ]
    };
    const chosen = presets[presetKey];
    if (chosen) {
      setPortionsList(chosen);
      setProductFormData((prev) => ({ ...prev, price: chosen[0].price }));
    }
  };

  const handleAddPortionRow = () => {
    setPortionsList([...portionsList, { label: `${portionsList.length * 2 + 6} parts`, price: 20000 }]);
  };

  const handleUpdatePortion = (idx: number, field: 'label' | 'price', val: any) => {
    const copy = [...portionsList];
    copy[idx] = { ...copy[idx], [field]: val };
    setPortionsList(copy);
  };

  const handleRemovePortion = (idx: number) => {
    setPortionsList(portionsList.filter((_, i) => i !== idx));
  };

  const handleAddCompositionRow = () => {
    setCompositionList([...compositionList, { name: '', count: 10 }]);
  };

  const handleUpdateComposition = (idx: number, field: 'name' | 'count', val: any) => {
    const copy = [...compositionList];
    copy[idx] = { ...copy[idx], [field]: val };
    setCompositionList(copy);
  };

  const handleRemoveComposition = (idx: number) => {
    setCompositionList(compositionList.filter((_, i) => i !== idx));
  };

  const parseProductImages = (p: Product): string[] => {
    let parsed: string[] = [];
    try {
      if (p.images && Array.isArray(p.images)) {
        parsed = p.images.filter((s) => typeof s === 'string' && s.trim());
      } else if (p.images_json) {
        const raw = JSON.parse(p.images_json);
        if (Array.isArray(raw)) {
          parsed = raw.filter((s) => typeof s === 'string' && s.trim());
        }
      }
    } catch {
      // ignorer JSON invalide
    }
    if (p.image && p.image.trim() && !parsed.includes(p.image.trim())) {
      parsed = [p.image.trim(), ...parsed];
    }
    return parsed;
  };

  const refreshUploadStatus = () => {
    getUploadStatus().then((st) => setCloudinaryReady(Boolean(st.configured))).catch(() => null);
  };

  const handleOpenAddProduct = () => {
    refreshUploadStatus();
    setEditingProduct(null);
    setProductModalError('');
    setImageUrlInput('');
    setPortionsList(getDefaultCakePortions(12000));
    setCompositionList([
      { name: 'Mini pizza', count: 20 },
      { name: 'Nem', count: 13 },
      { name: 'Pastel', count: 11 }
    ]);
    setProductFormData({
      name: '',
      category: 'Gâteaux',
      price: 12000,
      description: '',
      images: [
        'https://images.unsplash.com/photo-1582180834946-f3d376b18376?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&w=1080'
      ],
      is_available: true,
      min_pieces: 20
    });
    setIsProductModalOpen(true);
  };

  const handleOpenEditProduct = (p: Product) => {
    refreshUploadStatus();
    setEditingProduct(p);
    setProductModalError('');
    setImageUrlInput('');
    let parsedPortions: { label: string; price: number }[] = [];
    try {
      if (p.portions && Array.isArray(p.portions)) {
        parsedPortions = p.portions;
      } else if (p.portions_json) {
        parsedPortions = JSON.parse(p.portions_json);
      }
    } catch (e) {}
    if (parsedPortions.length === 0 && (p.category === 'Gâteaux' || p.category?.includes('Gât'))) {
      parsedPortions = getDefaultCakePortions(p.price || 12000);
    }
    setPortionsList(parsedPortions);

    let parsedComp: { name: string; count: number }[] = [];
    try {
      if (p.composition && Array.isArray(p.composition)) {
        parsedComp = p.composition;
      } else if (p.composition_json) {
        parsedComp = JSON.parse(p.composition_json);
      }
    } catch (e) {}
    if (parsedComp.length === 0) {
      if (/sal[eé]/i.test(p.category || '')) {
        parsedComp = [
          { name: 'Mini pizza', count: 20 },
          { name: 'Nem', count: 13 },
          { name: 'Pastel', count: 11 }
        ];
      } else if (/sucr[eé]/i.test(p.category || '')) {
        parsedComp = [
          { name: 'Mini brownies', count: 20 },
          { name: 'Mini cake', count: 13 },
          { name: 'Choux à la crème', count: 11 }
        ];
      }
    }
    setCompositionList(parsedComp);

    const parsedImages = parseProductImages(p);
    setProductFormData({
      name: p.name,
      category: p.category || 'Gâteaux',
      price: p.price,
      description: p.description || '',
      images: parsedImages,
      is_available: Boolean(p.is_available),
      min_pieces: p.min_pieces && p.min_pieces > 0 ? p.min_pieces : 20
    });
    setIsProductModalOpen(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProduct(true);
    setProductModalError('');
    try {
      const cat = productFormData.category || '';
      const isCake = /g[aâ]teau/i.test(cat);
      const isMix = /sal[eé]|sucr[eé]/i.test(cat);
      const isPaquet = /paquet/i.test(cat);

      const validComposition = isMix
        ? compositionList.filter(c => c.name.trim() && Number(c.count) > 0).map(c => ({ name: c.name.trim(), count: Number(c.count) }))
        : [];

      let finalDescription = productFormData.description.trim();
      if (isMix && validComposition.length > 0 && !finalDescription) {
        const partsStr = validComposition.map(c => `${c.count} ${c.name}`).join(', ');
        finalDescription = `Paquet constitué de ${partsStr}.`;
      } else if (isPaquet && productFormData.min_pieces > 0 && !finalDescription) {
        finalDescription = `Paquet de ${productFormData.name} (minimum ${productFormData.min_pieces} pièces, ajustable selon vos envies).`;
      }

      const pendingUrl = imageUrlInput.trim();
      const rawImages = pendingUrl && !productFormData.images.includes(pendingUrl)
        ? [...productFormData.images, pendingUrl]
        : productFormData.images;
      const cleanImages = rawImages.map((s) => s.trim()).filter(Boolean);
      const finalImages = cleanImages.length > 0
        ? cleanImages
        : ['https://images.unsplash.com/photo-1582180834946-f3d376b18376?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&w=1080'];

      const payload = {
        name: productFormData.name.trim(),
        category: productFormData.category,
        subcategory: '',
        price: isCake && portionsList.length > 0 ? Number(portionsList[0].price) || productFormData.price : productFormData.price,
        description: finalDescription,
        image: finalImages[0],
        images: finalImages,
        images_json: JSON.stringify(finalImages),
        is_available: productFormData.is_available,
        portions_json: JSON.stringify(isCake ? portionsList : []),
        composition_json: JSON.stringify(validComposition),
        min_pieces: isPaquet ? Math.max(1, Number(productFormData.min_pieces) || 20) : 0
      };

      if (editingProduct) {
        await updateProduct(editingProduct.id, payload);
        triggerFeedback(`Plat « ${payload.name} » mis à jour !`);
      } else {
        await createProduct(payload);
        triggerFeedback(`Plat « ${payload.name} » ajouté au catalogue !`);
      }
      setIsProductModalOpen(false);
      setImageUrlInput('');
      await loadProducts();
    } catch (err: any) {
      const msg = err.message || 'Erreur enregistrement du plat';
      setProductModalError(msg);
      triggerFeedback(msg, 'error');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleToggleProductAvailability = async (p: Product) => {
    try {
      const nextState = !Boolean(p.is_available);
      await toggleProductAvailability(p.id, nextState);
      await loadProducts();
      triggerFeedback(`Plat « ${p.name} » ${nextState ? 'activé' : 'masqué'}.`);
    } catch (err: any) {
      triggerFeedback(err.message || 'Erreur lors du changement de statut', 'error');
    }
  };

  const handleDeleteProduct = async (id: number, name: string) => {
    if (!confirm(`Supprimer définitivement le plat "${name}" du catalogue ?`)) return;
    try {
      await deleteProduct(id);
      await loadProducts();
      triggerFeedback(`Plat « ${name} » supprimé.`);
    } catch (err: any) {
      triggerFeedback(err.message || 'Erreur suppression', 'error');
    }
  };

  // Filtrage commandes : une commande EN_ATTENTE_DE_PAIEMENT n'apparaît dans le Dashboard
  // qu'à partir du moment où le client a saisi le nom et le numéro de transfert
  const visibleOrders = orders.filter(o => {
    if (o.statut === 'EN_ATTENTE_DE_PAIEMENT') {
      return Boolean(o.payerPhone && o.payerPhone.trim());
    }
    return true;
  });

  const filteredOrders = visibleOrders.filter(o => {
    const matchesStatus = filterStatus === 'ALL' || o.statut === filterStatus;
    if (!matchesStatus) return false;
    const q = orderSearch.trim().toLowerCase();
    if (!q) return true;
    const haystack = [
      o.codeReference,
      o.id,
      o.payerName,
      o.customerName,
      o.payerPhone,
      o.customerPhone
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });

  const pendingOrdersCount = visibleOrders.filter(
    (o) => o.statut === 'EN_ATTENTE_DE_PAIEMENT' || o.statut === 'EN_PREPARATION'
  ).length;

  const isLight = adminTheme === 'light';

  const navItemClass = (isActive: boolean, collapsed = false) =>
    `w-full flex items-center ${collapsed ? 'justify-center px-2' : 'justify-between px-3'} py-2 rounded-lg text-[13px] transition-colors cursor-pointer ${
      isActive
        ? isLight
          ? 'bg-zinc-100 text-zinc-950 font-semibold'
          : 'bg-zinc-800/90 text-white font-semibold'
        : isLight
          ? 'text-zinc-600 hover:bg-zinc-100/70 hover:text-zinc-950 font-medium'
          : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-100 font-medium'
    }`;

  const renderSidebarContent = (collapsed = false) => (
    <>
      <div className="overflow-y-auto flex-1 flex flex-col">
        {/* En-tête Marque (style Shadcn TeamSwitcher) */}
        <div className={`h-14 border-b ${isLight ? 'border-zinc-200' : 'border-zinc-800'} flex items-center ${collapsed ? 'justify-center px-2' : 'px-4 gap-2.5'} shrink-0`}>
          <div className={`w-8 h-8 rounded-lg border ${isLight ? 'border-zinc-200 bg-white' : 'border-zinc-800 bg-zinc-900'} p-0.5 flex items-center justify-center shrink-0 shadow-xs`}>
            <img
              src="https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto/v1795894778/logo.webp"
              alt="Les Douceurs de Lê-Ci"
              className="w-full h-full object-contain rounded-md"
            />
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <h1 className={`font-semibold text-[13px] leading-tight truncate ${isLight ? 'text-zinc-950' : 'text-zinc-50'}`}>
                Les Douceurs de Lê-Ci
              </h1>
              <p className={`text-[11px] truncate ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
                Administration
              </p>
            </div>
          )}
        </div>

        {/* Groupes de navigation RBAC */}
        <nav className={`${collapsed ? 'p-2' : 'p-3'} space-y-5 flex-1`}>
          <div>
            {!collapsed && (
              <p className={`px-3 mb-1.5 text-[11px] font-medium tracking-wide ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
                Général
              </p>
            )}
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => selectTab('orders')}
                title="Commandes"
                className={navItemClass(activeTab === 'orders', collapsed)}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Package size={16} className="shrink-0" />
                  {!collapsed && <span className="truncate">Commandes</span>}
                </div>
                {!collapsed && pendingOrdersCount > 0 && (
                  <span
                    className={`text-[11px] px-1.5 py-0.5 rounded-md font-semibold tabular-nums ${
                      activeTab === 'orders'
                        ? isLight
                          ? 'bg-zinc-900 text-white'
                          : 'bg-zinc-100 text-zinc-900'
                        : isLight
                          ? 'bg-zinc-200/80 text-zinc-800'
                          : 'bg-zinc-800 text-zinc-200'
                    }`}
                  >
                    {pendingOrdersCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => selectTab('menu')}
                title="Gestion des Plats"
                className={navItemClass(activeTab === 'menu', collapsed)}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <UtensilsCrossed size={16} className="shrink-0" />
                  {!collapsed && <span className="truncate">Gestion des Plats</span>}
                </div>
              </button>

              <button
                type="button"
                onClick={() => selectTab('loyalty')}
                title="Fidélité"
                className={navItemClass(activeTab === 'loyalty', collapsed)}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Award size={16} className="shrink-0" />
                  {!collapsed && <span className="truncate">Fidélité</span>}
                </div>
              </button>
            </div>
          </div>

          {isGerant && (
            <div>
              {!collapsed && (
                <p className={`px-3 mb-1.5 text-[11px] font-medium tracking-wide ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
                  Gestion
                </p>
              )}
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => selectTab('stats')}
                  title="Statistiques & Ventes"
                  className={navItemClass(activeTab === 'stats', collapsed)}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <BarChart3 size={16} className="shrink-0" />
                    {!collapsed && <span className="truncate">Statistiques &amp; Ventes</span>}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => selectTab('team')}
                  title="Utilisateurs"
                  className={navItemClass(activeTab === 'team', collapsed)}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Users size={16} className="shrink-0" />
                    {!collapsed && <span className="truncate">Utilisateurs</span>}
                  </div>
                  {!collapsed && (
                    <span
                      className={`text-[11px] px-1.5 py-0.5 rounded-md font-medium tabular-nums ${
                        isLight ? 'bg-zinc-100 text-zinc-600' : 'bg-zinc-800 text-zinc-400'
                      }`}
                    >
                      {teamUsers.length}
                    </span>
                  )}
                </button>
              </div>
            </div>
          )}
        </nav>
      </div>

      {/* Pied de sidebar (NavUser style Shadcn Admin) */}
      <div className={`${collapsed ? 'p-2' : 'p-3'} border-t ${isLight ? 'border-zinc-200' : 'border-zinc-800'} space-y-2`}>
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            navigate('/');
          }}
          title="Accéder à la boutique"
          className={`w-full py-2 ${collapsed ? 'px-2 justify-center' : 'px-3 justify-center gap-2'} rounded-lg border text-xs font-medium transition flex items-center cursor-pointer ${
            isLight
              ? 'border-zinc-200 bg-white hover:bg-zinc-100 text-zinc-800 shadow-2xs'
              : 'border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-zinc-200'
          }`}
        >
          <ExternalLink size={14} className="shrink-0" />
          {!collapsed && <span>Voir la boutique</span>}
        </button>

        <div
          className={`p-2 rounded-lg border flex items-center ${collapsed ? 'justify-center' : 'justify-between gap-2'} ${
            isLight ? 'bg-zinc-50 border-zinc-200/80' : 'bg-zinc-900/80 border-zinc-800'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-semibold shrink-0 ${
                isLight
                  ? 'bg-zinc-900 text-white'
                  : 'bg-zinc-100 text-zinc-900'
              }`}
            >
              {isGerant ? <Crown size={14} /> : <ChefHat size={14} />}
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <div className={`text-xs font-semibold truncate ${isLight ? 'text-zinc-950' : 'text-zinc-100'}`}>
                  {currentUser?.name}
                </div>
                <div className={`text-[11px] truncate ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
                  {currentUser?.role === 'gerant' ? 'Gérant' : 'Employé'}
                </div>
              </div>
            )}
          </div>
          {!collapsed && (
            <button
              type="button"
              onClick={handleLogout}
              title="Se déconnecter"
              aria-label="Se déconnecter"
              className={`p-1.5 rounded-md transition cursor-pointer shrink-0 ${
                isLight
                  ? 'text-zinc-500 hover:text-rose-600 hover:bg-rose-50'
                  : 'text-zinc-400 hover:text-rose-400 hover:bg-rose-500/10'
              }`}
            >
              <LogOut size={15} />
            </button>
          )}
        </div>
      </div>
    </>
  );

  return (
    <div
      className="admin-shell min-h-screen flex flex-col md:flex-row"
      data-admin-theme={adminTheme}
    >
      {/* FEEDBACK VISUEL GLOBAL SUR ACTIONS DU DASHBOARD */}
      <AnimatePresence>
        {actionFeedback && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            className={`fixed top-4 right-4 z-[80] px-4 py-3 rounded-lg border shadow-lg flex items-center gap-2.5 text-xs font-semibold ${
              actionFeedback.type === 'error'
                ? 'bg-rose-600 border-rose-700 text-white'
                : 'bg-zinc-900 border-zinc-800 text-white'
            }`}
          >
            {actionFeedback.type === 'error' ? <AlertTriangle size={15} /> : <CheckCircle2 size={15} className="text-emerald-400" />}
            <span>{actionFeedback.text}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* DRAWER BURGER MOBILE */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMobileMenuOpen(false)}
            className="md:hidden fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex"
          >
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 320 }}
              onClick={(e) => e.stopPropagation()}
              className="admin-mobile-drawer w-72 max-w-[85vw] h-full border-r flex flex-col justify-between relative shadow-xl"
            >
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Fermer le menu"
                className={`absolute top-3 right-3 z-10 p-2 rounded-lg cursor-pointer ${
                  isLight ? 'text-zinc-500 hover:bg-zinc-100' : 'text-zinc-400 hover:bg-zinc-800'
                }`}
              >
                <X size={16} />
              </button>
              {renderSidebarContent(false)}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* SIDEBAR DESKTOP PLIABLE (SHADCN ADMIN) */}
      <aside
        className={`hidden md:flex ${
          sidebarCollapsed ? 'md:w-[68px]' : 'md:w-64'
        } md:sticky md:top-0 md:h-screen admin-sidebar border-r flex-col justify-between shrink-0 transition-[width] duration-200 ease-out`}
      >
        {renderSidebarContent(sidebarCollapsed)}
      </aside>

      {/* COLONNE PRINCIPALE : TOPBAR SHADCN + CONTENU */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* TOPBAR STICKY DESKTOP & MOBILE */}
        <header className="admin-topbar sticky top-0 z-30 h-14 border-b px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {/* Bouton burger mobile */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Ouvrir le menu"
              className={`md:hidden w-9 h-9 rounded-lg border flex items-center justify-center transition cursor-pointer shrink-0 ${
                isLight
                  ? 'border-zinc-200 bg-white hover:bg-zinc-100 text-zinc-700'
                  : 'border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-zinc-200'
              }`}
            >
              <Menu size={17} />
            </button>

            {/* Bouton plier/déplier sidebar desktop */}
            <button
              type="button"
              onClick={() => setSidebarCollapsed((prev) => !prev)}
              aria-label={sidebarCollapsed ? 'Déplier la barre latérale' : 'Réduire la barre latérale'}
              title={sidebarCollapsed ? 'Déplier la barre latérale' : 'Réduire la barre latérale'}
              className={`hidden md:inline-flex w-8 h-8 rounded-md items-center justify-center transition cursor-pointer shrink-0 ${
                isLight
                  ? 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950'
                  : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100'
              }`}
            >
              <PanelLeft size={17} />
            </button>

            <div className={`h-4 w-px shrink-0 ${isLight ? 'bg-zinc-200' : 'bg-zinc-800'}`} />

            {/* Fil d'Ariane (Breadcrumb) */}
            <div className="flex items-center gap-1.5 text-sm min-w-0">
              <span className={`hidden sm:inline font-medium ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
                Tableau de bord
              </span>
              <ChevronRight size={14} className={`hidden sm:inline shrink-0 ${isLight ? 'text-zinc-400' : 'text-zinc-600'}`} />
              <span className={`font-semibold truncate ${isLight ? 'text-zinc-950' : 'text-zinc-50'}`}>
                {tabTitles[activeTab]}
              </span>
              <span
                className={`hidden sm:inline-flex items-center gap-1.5 ml-2 px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                  isLight
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                    : 'bg-emerald-500/10 border-emerald-500/25 text-emerald-400'
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                En direct
              </span>
            </div>
          </div>

          {/* Actions rapides à droite */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={loadOrders}
              aria-label="Actualiser les données"
              title="Actualiser"
              className={`h-8 px-2.5 rounded-md border text-xs font-medium inline-flex items-center gap-1.5 transition cursor-pointer ${
                isLight
                  ? 'border-zinc-200 bg-white hover:bg-zinc-100 text-zinc-700'
                  : 'border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-zinc-200'
              }`}
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
              <span className="hidden sm:inline">Actualiser</span>
            </button>

            <button
              type="button"
              onClick={toggleAdminTheme}
              aria-label={adminTheme === 'dark' ? 'Passer en thème clair' : 'Passer en thème sombre'}
              title={adminTheme === 'dark' ? 'Thème clair' : 'Thème sombre'}
              className={`w-8 h-8 rounded-md border flex items-center justify-center transition cursor-pointer ${
                isLight
                  ? 'border-zinc-200 bg-white hover:bg-zinc-100 text-zinc-700'
                  : 'border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-zinc-200'
              }`}
            >
              {adminTheme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            </button>
          </div>
        </header>

        {/* CONTENU PRINCIPAL */}
        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 overflow-y-auto">
        {/* ============================================================ */}
        {/* ONGLET 1 : COMMANDES & KDS (ACCESSIBLE TOUS PROFILS)           */}
        {/* ============================================================ */}
        {activeTab === 'orders' && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-bold tracking-tight text-white">Commandes</h2>
                <p className="text-sm text-gray-400 mt-0.5">
                  {isGerant
                    ? "Supervision globale de l'activité, encaissements Mobile Money et statut des commandes."
                    : 'Préparez les douceurs commandées et mettez à jour leur statut en temps réel.'}
                </p>
              </div>

              <div className="flex items-center gap-2.5 w-full sm:w-auto">
                <div className="relative flex-1 sm:w-72">
                  <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="text"
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    placeholder="Rechercher réf, client, tél..."
                    className="w-full pl-9 pr-3.5 py-2 rounded-lg bg-[#111827] border border-white/10 text-sm text-white placeholder-gray-400 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Section Paiements Orphelins (unmatched_payments - §10.9 point 6) */}
            {unmatchedPayments.filter(p => !p.resolved_order_id).length > 0 && (
              <div className="bg-amber-500/10 border border-amber-500/30 rounded-3xl p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center">
                      <AlertTriangle size={18} />
                    </div>
                    <div>
                      <h3 className="text-sm font-black text-amber-300 uppercase tracking-wider">
                        Paiements reçus en attente d'association ({unmatchedPayments.filter(p => !p.resolved_order_id).length})
                      </h3>
                      <p className="text-xs text-gray-300">
                        Ces transferts SMS n'ont pas pu être associés automatiquement (ou attendent que le client renseigne son nouveau numéro dans les 30 min). Vous pouvez les associer manuellement :
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {unmatchedPayments
                    .filter(p => !p.resolved_order_id)
                    .map(payment => {
                      const candidateOrders = orders.filter(
                        o => o.statut === 'EN_ATTENTE_DE_PAIEMENT' || o.statut === 'ANNULEE'
                      );
                      return (
                        <div
                          key={payment.id}
                          className="bg-black/40 border border-amber-500/25 rounded-2xl p-4 space-y-3 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-black text-base text-amber-400">
                              {Number(payment.amount).toLocaleString('fr-FR')} FCFA
                            </span>
                            <span className="text-[11px] text-gray-400 font-mono">
                              {new Date(payment.received_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                          <div className="space-y-1 text-gray-300">
                            <div>
                              <span className="text-gray-400">Expéditeur SMS :</span>{' '}
                              <span className="font-bold text-white">{payment.sender_phone || 'Inconnu'}</span>
                              {payment.sender_name && <span className="text-amber-300 ml-1">({payment.sender_name})</span>}
                            </div>
                            {payment.transaction_ref && (
                              <div>
                                <span className="text-gray-400">Réf Trans :</span>{' '}
                                <span className="font-mono text-gray-200">{payment.transaction_ref}</span>
                              </div>
                            )}
                          </div>

                          <div className="flex flex-col sm:flex-row gap-2 pt-1">
                            <select
                              value={selectedOrderForPayment[payment.id] || ''}
                              onChange={e =>
                                setSelectedOrderForPayment(prev => ({ ...prev, [payment.id]: e.target.value }))
                              }
                              className="flex-1 bg-white/10 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-amber-400"
                            >
                              <option value="" className="bg-gray-900 text-gray-300">
                                — Choisir la commande à associer —
                              </option>
                              {candidateOrders.map(ord => (
                                <option key={ord.id} value={ord.id} className="bg-gray-900 text-white">
                                  {ord.id} • {ord.montantTotal.toLocaleString('fr-FR')} FCFA ({ord.payerName || ord.customerName})
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() => handleResolveUnmatchedPayment(payment.id)}
                              disabled={resolvingPaymentId === payment.id || !selectedOrderForPayment[payment.id]}
                              className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-extrabold text-xs transition cursor-pointer disabled:opacity-50"
                            >
                              {resolvingPaymentId === payment.id ? 'Association...' : 'Associer'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            )}

            {/* Filtres de statut (scroll horizontal sur mobile) */}
            {(() => {
              const ORDER_THEMES: Record<
                string,
                {
                  tabActive: string;
                  tabInactive: string;
                  tabBadgeActive: string;
                  tabBadgeInactive: string;
                  accentText: string;
                  pill: string;
                  statusBadge: string;
                  ctaButton: string;
                  doneBanner: string;
                }
              > = {
                EN_ATTENTE_DE_PAIEMENT: {
                  tabActive: 'bg-white text-[#111827] shadow-md',
                  tabInactive: 'bg-[#111827] text-white hover:bg-white/10 border border-white/30',
                  tabBadgeActive: 'bg-black/15 text-[#111827]',
                  tabBadgeInactive: 'bg-white/20 text-white',
                  accentText: 'text-white',
                  pill: 'bg-white/15 border border-white/30 text-white hover:bg-white/25',
                  statusBadge: 'bg-white/15 text-white border border-white/30',
                  ctaButton: 'bg-white hover:bg-gray-100 text-[#111827]',
                  doneBanner: 'bg-white/10 border border-white/25 text-white'
                },
                EN_PREPARATION: {
                  tabActive: 'bg-[#F8BE40] text-[#111827] shadow-md',
                  tabInactive: 'bg-[#111827] text-[#F8BE40] hover:bg-amber-500/15 border border-amber-400/35',
                  tabBadgeActive: 'bg-black/15 text-[#111827]',
                  tabBadgeInactive: 'bg-amber-500/20 text-[#F8BE40]',
                  accentText: 'text-[#F8BE40]',
                  pill: 'bg-amber-500/15 border border-amber-500/30 text-[#F8BE40] hover:bg-amber-500/25',
                  statusBadge: 'bg-[#F8BE40] text-[#111827]',
                  ctaButton: 'bg-[#F8BE40] hover:bg-[#e5ac2e] text-[#111827]',
                  doneBanner: 'bg-amber-500/15 border border-amber-500/30 text-[#F8BE40]'
                },
                PRETE: {
                  tabActive: 'bg-emerald-500 text-[#111827] shadow-md',
                  tabInactive: 'bg-[#111827] text-emerald-400 hover:bg-emerald-500/15 border border-emerald-500/35',
                  tabBadgeActive: 'bg-black/15 text-[#111827]',
                  tabBadgeInactive: 'bg-emerald-500/20 text-emerald-400',
                  accentText: 'text-emerald-400',
                  pill: 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/25',
                  statusBadge: 'bg-emerald-500 text-white',
                  ctaButton: 'bg-emerald-500 hover:bg-emerald-400 text-[#111827]',
                  doneBanner: 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-300'
                },
                LIVREE: {
                  tabActive: 'bg-blue-500 text-white shadow-md',
                  tabInactive: 'bg-[#111827] text-blue-400 hover:bg-blue-500/15 border border-blue-500/35',
                  tabBadgeActive: 'bg-black/20 text-white',
                  tabBadgeInactive: 'bg-blue-500/20 text-blue-400',
                  accentText: 'text-blue-400',
                  pill: 'bg-blue-500/15 border border-blue-500/30 text-blue-300 hover:bg-blue-500/25',
                  statusBadge: 'bg-blue-500 text-white',
                  ctaButton: 'bg-blue-600 hover:bg-blue-500 text-white',
                  doneBanner: 'bg-blue-500/15 border border-blue-500/30 text-blue-300'
                },
                ANNULEE: {
                  tabActive: 'bg-orange-500 text-white shadow-md',
                  tabInactive: 'bg-[#111827] text-orange-400 hover:bg-orange-500/15 border border-orange-500/35',
                  tabBadgeActive: 'bg-black/20 text-white',
                  tabBadgeInactive: 'bg-orange-500/20 text-orange-400',
                  accentText: 'text-orange-400',
                  pill: 'bg-orange-500/15 border border-orange-500/30 text-orange-300 hover:bg-orange-500/25',
                  statusBadge: 'bg-orange-500/20 text-orange-300 border border-orange-500/35',
                  ctaButton: 'bg-orange-500 hover:bg-orange-400 text-white',
                  doneBanner: 'bg-orange-500/15 border border-orange-500/30 text-orange-300'
                },
                ALL: {
                  tabActive: 'bg-red-600 text-white shadow-md',
                  tabInactive: 'bg-[#111827] text-red-400 hover:bg-red-500/15 border border-red-500/35',
                  tabBadgeActive: 'bg-black/20 text-white',
                  tabBadgeInactive: 'bg-red-500/20 text-red-400',
                  accentText: 'text-red-400',
                  pill: 'bg-red-500/15 border border-red-500/30 text-red-300 hover:bg-red-500/25',
                  statusBadge: 'bg-red-600 text-white',
                  ctaButton: 'bg-red-600 hover:bg-red-500 text-white',
                  doneBanner: 'bg-red-500/15 border border-red-500/30 text-red-300'
                }
              };

              const tabs = [
                { id: 'EN_ATTENTE_DE_PAIEMENT', label: 'En attente de validation', count: visibleOrders.filter(o => o.statut === 'EN_ATTENTE_DE_PAIEMENT').length },
                { id: 'EN_PREPARATION', label: 'En préparation', count: visibleOrders.filter(o => o.statut === 'EN_PREPARATION').length },
                { id: 'PRETE', label: 'Prêtes', count: visibleOrders.filter(o => o.statut === 'PRETE').length },
                { id: 'LIVREE', label: 'Livrées', count: visibleOrders.filter(o => o.statut === 'LIVREE').length },
                { id: 'ANNULEE', label: 'Annulées', count: visibleOrders.filter(o => o.statut === 'ANNULEE').length },
                { id: 'ALL', label: 'Tous', count: visibleOrders.length }
              ];

              return (
                <>
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {tabs.map(f => {
                      const isActive = filterStatus === f.id;
                      const tabTheme = ORDER_THEMES[f.id] || ORDER_THEMES.EN_ATTENTE_DE_PAIEMENT;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setFilterStatus(f.id)}
                          className={`px-3.5 py-2 rounded-2xl text-xs font-bold transition cursor-pointer whitespace-nowrap inline-flex items-center gap-2 shrink-0 ${
                            isActive ? tabTheme.tabActive : tabTheme.tabInactive
                          }`}
                        >
                          <span>{f.label}</span>
                          {f.count > 0 && (
                            <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                              isActive ? tabTheme.tabBadgeActive : tabTheme.tabBadgeInactive
                            }`}>
                              {f.count}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Grille de cartes de commandes (4 blocs structurés) */}
                  <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
                    {filteredOrders.map(order => {
                      const notesStr = order.notes || '';
                      const itemsSubtotal = (order.items || []).reduce((acc, it) => acc + (Number(it.price) || 0) * (Number(it.quantity) || 1), 0);
                      const hasCard = Boolean(order.hasGreetingCard || /Carte de v[œo]eux\s*\(\+200F\)/i.test(notesStr));
                      const cardTextMatch = notesStr.match(/Carte de v[œo]eux\s*\(\+200F\):\s*«\s*([^»]*)\s*»/i);
                      const cardFee = hasCard ? 200 : 0;
                      const expectedBeforeDiscount = itemsSubtotal + cardFee;
                      const discountAmount = Math.max(0, expectedBeforeDiscount - Number(order.montantTotal || 0));
                      const discountPercent = expectedBeforeDiscount > 0 && discountAmount > 0
                        ? Math.round((discountAmount / expectedBeforeDiscount) * 100)
                        : 0;

                      const isPickup = /Retrait boutique|Sans livraison/i.test(notesStr) && !order.deliveryFee;
                      const isDelivery = !isPickup;
                      const hasGiftOrder = /Cadeau offert/i.test(notesStr);
                      const hasFreeDelivery = /Livraison offerte/i.test(notesStr);
                      const hasHalfDelivery = !hasFreeDelivery && /Livraison -50%/i.test(notesStr);
                      const addrMatch = notesStr.match(/Adresse:\s*([^|\[]+(?:\|\s*Repère:[^|\[]+)?)/i);
                      const mapUrlMatch = notesStr.match(/(https?:\/\/[^\s|\]]+)/i);
                      const dateMatch = notesStr.match(/Date souhaitée:\s*([^|\[]+)/i);
                      const backupPhoneMatch = notesStr.match(/Tél secours:\s*([^|\[]+)/i);
                      const notesSpecialMatch = notesStr.match(/Notes spéciales:\s*([^|\[]+)/i);
                      const ordererPhoneMatch = notesStr.match(/(?:Commanditaire|Réceptionnaire):\s*([^|\[]+)/i);

                      const payerNameVal = order.payerName || (notesStr.match(/Payeur:\s*([^|(]+?)\s*\(/i)?.[1]?.trim()) || '';
                      const payerPhoneVal = order.payerPhone || (notesStr.match(/Payeur:[^)]*\(([^)]+)\)/i)?.[1]?.trim()) || '';
                      const paymentOperatorLabel =
                        order.modePaiement === 'moov'
                          ? 'Moov Money'
                          : order.modePaiement === 'wave'
                            ? 'Wave'
                            : order.modePaiement === 'orange' || order.modePaiement === 'orange_money'
                              ? 'Orange Money'
                              : '';
                      const receptionPhone =
                        order.customerPhone ||
                        (ordererPhoneMatch ? ordererPhoneMatch[1].trim() : '') ||
                        payerPhoneVal ||
                        '';
                      const waDigits = receptionPhone.replace(/\D/g, '');
                      const waPhone = waDigits.length === 8 ? `226${waDigits}` : waDigits;

                      const cardTheme =
                        filterStatus === 'ALL'
                          ? ORDER_THEMES.ALL
                          : ORDER_THEMES[order.statut] || ORDER_THEMES.EN_ATTENTE_DE_PAIEMENT;

                      const statusBadgeStyle =
                        (ORDER_THEMES[order.statut] || ORDER_THEMES.EN_ATTENTE_DE_PAIEMENT).statusBadge;

                      const statusText =
                        order.statut === 'EN_ATTENTE_DE_PAIEMENT'
                          ? 'EN ATTENTE'
                          : order.statut === 'PRETE'
                          ? 'PRÊTE'
                          : order.statut === 'LIVREE'
                          ? 'LIVRÉE'
                          : order.statut === 'ANNULEE'
                          ? 'ANNULÉE'
                          : order.statut.replace(/_/g, ' ');

                      return (
                        <div
                          key={order.id}
                          className="p-4 sm:p-5 rounded-3xl bg-[#111827] border border-white/10 shadow-xl flex flex-col justify-between divide-y divide-white/10"
                        >
                          {/* 1. RÉFÉRENCE DE LA COMMANDE : NUM RÉF, CMD ET NUMÉRO DE TRANSFERT */}
                          <section className="pb-3.5 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[10px] font-black uppercase tracking-wider text-gray-400">
                                1. Référence de la commande
                              </span>
                              <span className={`text-[11px] font-extrabold px-3 py-1 rounded-full uppercase tracking-wider shrink-0 ${statusBadgeStyle}`}>
                                {statusText}
                              </span>
                            </div>

                            <div className="flex items-center gap-2 flex-wrap">
                              <button
                                type="button"
                                onClick={() => {
                                  const refVal = order.codeReference || order.id;
                                  navigator.clipboard?.writeText(refVal);
                                  setCopiedRef(refVal);
                                  setTimeout(() => setCopiedRef(null), 1500);
                                }}
                                title="Copier la référence"
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl font-mono text-xs font-black cursor-pointer transition ${cardTheme.pill}`}
                              >
                                <span>RÉF : {order.codeReference || order.id}</span>
                                <Copy size={12} />
                              </button>
                              {copiedRef === (order.codeReference || order.id) && (
                                <span className="text-[10px] text-emerald-400 font-bold">Copié !</span>
                              )}
                              <span className="text-[11px] text-gray-400">
                                {formatFrenchDateTime(order.createdAt)}
                              </span>
                            </div>

                            <div className="text-[11px] font-mono text-gray-300 truncate">
                              <span className="text-gray-400">CMD :</span> {order.id}
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-0.5">
                              <span className="text-gray-300">
                                <span className="text-gray-400">N° transfert :</span>{' '}
                                <strong className={`font-mono ${cardTheme.accentText}`}>
                                  {payerPhoneVal || 'En attente de saisie'}
                                </strong>
                                {payerNameVal && (
                                  <span className="text-white font-semibold ml-1.5">({payerNameVal})</span>
                                )}
                              </span>
                              {order.loyaltyPhone && order.loyaltyPhone !== payerPhoneVal && (
                                <span className="text-[11px] font-mono text-sky-400">
                                  Fidélité : {order.loyaltyPhone}
                                </span>
                              )}
                            </div>

                            {order.statut === 'EN_ATTENTE_DE_PAIEMENT' && (() => {
                              const createdMs = new Date(order.createdAt).getTime();
                              const elapsedSec = Math.max(0, Math.floor((nowTick - createdMs) / 1000));
                              const remSec = Math.max(0, 600 - elapsedSec);
                              const mm = String(Math.floor(remSec / 60)).padStart(2, '0');
                              const ss = String(remSec % 60).padStart(2, '0');
                              return (
                                <span className={`inline-flex items-center gap-1 text-[11px] font-mono font-extrabold px-2.5 py-0.5 rounded-lg ${cardTheme.pill}`}>
                                  <Clock size={12} className="animate-pulse" />
                                  Temps restant : {mm}:{ss}
                                </span>
                              );
                            })()}
                          </section>

                          {/* 2. PÂTISSERIE & EXIGENCES CLIENT (INFORMATIONS DE PRÉPARATION EN CUISINE) */}
                          <section className="py-3.5 space-y-2.5">
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <span className={`text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5 ${cardTheme.accentText}`}>
                                <ChefHat size={13} />
                                <span>2. PÂTISSERIE & EXIGENCES CLIENT</span>
                              </span>
                              {dateMatch && (
                                <span className={`px-2.5 py-0.5 rounded-lg text-[11px] font-bold ${cardTheme.pill}`}>
                                  Pour le : {formatOrderSlotFromNotes(dateMatch[1])}
                                </span>
                              )}
                            </div>

                            <div className="space-y-2.5">
                              {order.items && order.items.map((item, idx) => {
                                const desc = item.description || '';
                                const isBouquet = item.category === 'Bouquet de fleurs' || /bouquet/i.test(item.name || '');
                                const isCake = !isBouquet && Boolean(
                                  item.isCake ||
                                  item.category === 'Gâteaux' ||
                                  /gâteau|gateau|fraisier|layer|forêt noire|red velvet|number cake|pièce montée|entremet/i.test(item.name || '') ||
                                  /Format|parts/i.test(desc)
                                );
                                const flavorMatch = desc.match(/Saveur:\s*([^|\]]+)/i);
                                const portionMatch = desc.match(/Format(?:\/Taille)?:\s*([^|\]]+)/i) || (item.name || '').match(/\(([^)]*parts[^)]*)\)/i);
                                const modelMatch = desc.match(/Modèle(?:\s*catalogue)?:\s*([^|\]]+)/i);
                                const supplMatch = desc.match(/Suppléments:\s*([^|\]]+)/i);
                                const cakeMsgMatch = desc.match(/(?:Message sur gâteau|Inscription):\s*([^|\]]+)/i);
                                const catMatch = desc.match(/Catégorie:\s*([^|\]]+)/i);
                                const cleanDesignation = (item.name || '').replace(/\s*\[.*\]$/, '');
                                const flavor = item.flavor || (flavorMatch ? flavorMatch[1].trim() : (isCake ? 'Recette Signature Lê Ci' : 'Classique artisanale'));
                                const portion = isCake ? (item.portion || (portionMatch ? portionMatch[1].trim() : '6 à 8 parts')) : null;
                                const catalogModel = item.catalogModel || (modelMatch ? modelMatch[1].trim() : '');
                                const itemPhoto = item.image || 'https://res.cloudinary.com/v3tcser6/image/upload/f_auto,q_auto/v1795894778/logo.webp';

                                return (
                                  <div key={idx} className="flex gap-3 items-start">
                                    <img
                                      src={itemPhoto}
                                      alt={cleanDesignation}
                                      className="w-14 h-14 rounded-xl object-cover shrink-0 border border-white/10 bg-black/30"
                                    />
                                    <div className="flex-1 min-w-0 text-xs space-y-1">
                                      <div className="font-extrabold text-white text-sm leading-snug">
                                        {cleanDesignation}
                                      </div>
                                      {catalogModel && catalogModel !== cleanDesignation && (
                                        <div className="text-gray-300 text-[11px]">
                                          <span className="text-gray-400">Modèle :</span> {catalogModel}
                                        </div>
                                      )}
                                      {!isBouquet && (
                                        <div className="text-gray-300 text-[11px]">
                                          <span className="text-gray-400">Saveur :</span> {flavor}
                                        </div>
                                      )}
                                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                                        <span className="px-2 py-0.5 rounded-lg bg-white/10 text-white font-bold text-[11px]">
                                          Qté : {item.quantity}
                                        </span>
                                        {isCake && portion && (
                                          <span className="px-2 py-0.5 rounded-lg bg-rose-500/20 text-rose-300 border border-rose-500/30 font-bold text-[11px]">
                                            {portion}
                                          </span>
                                        )}
                                        {(catMatch || item.category) && (
                                          <span className={`px-2 py-0.5 rounded-lg font-bold text-[11px] ${cardTheme.pill}`}>
                                            {catMatch ? catMatch[1].trim() : item.category}
                                          </span>
                                        )}
                                      </div>
                                      {supplMatch && supplMatch[1].trim() !== 'Sans supplément' && (
                                        <div className={`text-[11px] pt-0.5 ${cardTheme.accentText}`}>
                                          <span className="font-bold">Suppléments :</span> {supplMatch[1].trim()}
                                        </div>
                                      )}
                                      {cakeMsgMatch && (
                                        <div className="text-[11px] text-emerald-300 pt-0.5">
                                          <span className="font-bold">✍️ Message sur gâteau :</span> {cakeMsgMatch[1].trim()}
                                        </div>
                                      )}
                                      {desc && !flavorMatch && !portionMatch && !cakeMsgMatch && (
                                        <div className="text-[11px] text-gray-300 pt-0.5">
                                          <span className="text-gray-400">Précisions :</span> {desc}
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>

                            {hasCard && (
                              <div className="text-xs space-y-0.5 pt-1">
                                <div className={`font-extrabold flex items-center gap-1.5 ${cardTheme.accentText}`}>
                                  <Gift size={13} />
                                  <span>Carte de vœux (+200 FCFA) demandée</span>
                                </div>
                                {cardTextMatch && cardTextMatch[1].trim() && (
                                  <p className="text-white text-xs italic">
                                    « {cardTextMatch[1].trim()} »
                                  </p>
                                )}
                              </div>
                            )}

                            {hasGiftOrder && (
                              <div className="px-2.5 py-1.5 bg-amber-500/15 border border-amber-400/40 text-amber-300 text-xs font-extrabold flex items-center gap-1.5">
                                <Gift size={14} />
                                <span>🎁 Cadeau offert à joindre (2ème commande fidélité)</span>
                              </div>
                            )}

                            {notesSpecialMatch && (
                              <div className="text-xs text-gray-200 pt-0.5">
                                <span className={`font-bold ${cardTheme.accentText}`}>Notes client :</span>{' '}
                                {notesSpecialMatch[1].trim()}
                              </div>
                            )}
                          </section>

                          {/* 3. LIVRAISON (INFORMATIONS UTILES POUR LA LIVRAISON) */}
                          <section className="py-3.5 space-y-2">
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <span className={`flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider ${cardTheme.accentText}`}>
                                <Truck size={13} />
                                <span>3. {isDelivery ? 'LIVRAISON À DOMICILE' : 'RETRAIT BOUTIQUE'}</span>
                              </span>
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {hasFreeDelivery && (
                                  <span className="px-2 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[10px] font-extrabold">
                                    Livraison offerte (10e)
                                  </span>
                                )}
                                {hasHalfDelivery && (
                                  <span className="px-2 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[10px] font-extrabold">
                                    Livraison -50% (10e)
                                  </span>
                                )}
                                {dateMatch && (
                                  <span className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${cardTheme.pill}`}>
                                    {formatOrderSlotFromNotes(dateMatch[1])}
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center justify-between gap-3 flex-wrap">
                              <div className="text-xs space-y-1 min-w-0">
                                <div className="text-gray-300">
                                  <span className="text-gray-400">Lieu / Quartier :</span>{' '}
                                  <span className="font-bold text-white">
                                    {addrMatch ? addrMatch[1].trim() : (isDelivery ? 'Livraison à domicile' : "Retrait à l'atelier")}
                                  </span>
                                </div>
                                <div className="text-gray-300">
                                  <span className="text-gray-400">Contact commanditaire :</span>{' '}
                                  <strong className="font-mono text-white">{receptionPhone || 'Non renseigné'}</strong>
                                </div>
                                {backupPhoneMatch && (
                                  <div className="text-gray-300">
                                    <span className="text-gray-400">Tél secours :</span>{' '}
                                    <strong className="font-mono text-white">{backupPhoneMatch[1].trim()}</strong>
                                  </div>
                                )}
                                {mapUrlMatch && (
                                  <a
                                    href={mapUrlMatch[1]}
                                    target="_blank"
                                    rel="noreferrer"
                                    className={`inline-flex items-center gap-1 text-[11px] hover:underline font-bold pt-0.5 ${cardTheme.accentText}`}
                                  >
                                    📍 Ouvrir dans Google Maps ↗
                                  </a>
                                )}
                              </div>

                              {receptionPhone && (
                                <div className="flex items-center gap-2 shrink-0">
                                  <a
                                    href={`tel:${receptionPhone.replace(/\s+/g, '')}`}
                                    title="Appeler"
                                    className="w-9 h-9 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center text-emerald-400 transition"
                                  >
                                    <Phone size={15} />
                                  </a>
                                  <a
                                    href={`https://wa.me/${waPhone}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="px-3 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-400 text-xs font-extrabold transition"
                                  >
                                    WhatsApp
                                  </a>
                                </div>
                              )}
                            </div>
                          </section>

                          {/* 4. NUMÉRO QUI A PAYÉ, MONTANT & BOUTON DE VALIDATION MANUELLE */}
                          <section className="pt-3.5 space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="text-xs min-w-0">
                                <span className="text-gray-400 block text-[10px] uppercase font-bold">
                                  4. Numéro qui a payé{paymentOperatorLabel ? ` (${paymentOperatorLabel})` : ''}
                                </span>
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="font-mono font-black text-sm text-white">
                                    {payerPhoneVal || 'En attente'}
                                  </span>
                                  {payerNameVal && (
                                    <span className="text-xs text-gray-300">({payerNameVal})</span>
                                  )}
                                </div>
                              </div>

                              <div className="text-right">
                                <div className="flex items-center justify-end gap-1.5">
                                  {discountAmount > 0 && (
                                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[10px] font-extrabold">
                                      -{discountPercent > 0 ? `${discountPercent}%` : `${discountAmount.toLocaleString('fr-FR')} F`} Fidélité
                                    </span>
                                  )}
                                  {discountAmount > 0 && (
                                    <span className="text-[11px] text-gray-500 line-through">
                                      {expectedBeforeDiscount.toLocaleString('fr-FR')} FCFA
                                    </span>
                                  )}
                                </div>
                                <span className={`text-lg font-black block ${cardTheme.accentText}`}>
                                  {Number(order.montantTotal).toLocaleString('fr-FR')} FCFA
                                </span>
                              </div>
                            </div>

                            {order.statut === 'EN_ATTENTE_DE_PAIEMENT' && isGerant && (
                              <button
                                type="button"
                                disabled={busyOrderId === order.id}
                                onClick={() => handleValidateOrder(order.id)}
                                className={`w-full py-3 rounded-2xl font-extrabold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-60 ${cardTheme.ctaButton}`}
                              >
                                {busyOrderId === order.id && <Loader2 size={15} className="animate-spin" />}
                                <span>{busyOrderId === order.id ? 'Validation...' : 'Valider Manuellement'}</span>
                              </button>
                            )}

                            {order.statut === 'EN_PREPARATION' && (
                              <button
                                type="button"
                                disabled={busyOrderId === order.id}
                                onClick={() => handleFinishOrder(order.id)}
                                className={`w-full py-3 rounded-2xl font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-lg transition cursor-pointer disabled:opacity-60 ${cardTheme.ctaButton}`}
                              >
                                {busyOrderId === order.id ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
                                <span>{busyOrderId === order.id ? 'Mise à jour...' : 'Marquer Prête'}</span>
                              </button>
                            )}

                            {order.statut === 'PRETE' && (
                              <button
                                type="button"
                                disabled={busyOrderId === order.id}
                                onClick={() => handleDeliverOrder(order.id)}
                                className={`w-full py-3 rounded-2xl font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-lg transition cursor-pointer disabled:opacity-60 ${cardTheme.ctaButton}`}
                              >
                                {busyOrderId === order.id ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
                                <span>{busyOrderId === order.id ? 'Enregistrement...' : 'Commande Récupérée / Livrée'}</span>
                              </button>
                            )}

                            {order.statut === 'LIVREE' && (
                              <div className={`w-full py-2.5 rounded-2xl font-bold text-xs flex items-center justify-center gap-1.5 ${cardTheme.doneBanner}`}>
                                <CheckCircle2 size={15} />
                                <span>Commande Livrée / Récupérée</span>
                              </div>
                            )}
                          </section>
                        </div>
                      );
                    })}
                  </div>
                </>
              );
            })()}

            {filteredOrders.length === 0 && !loading && (
              <div className="text-center py-16 bg-[#1E293B] rounded-3xl border border-white/10">
                <Package size={40} className="mx-auto text-gray-600 mb-3" />
                <p className="text-gray-400 font-medium text-sm">Aucune commande dans cette catégorie.</p>
              </div>
            )}
          </div>
        )}

        {/* ============================================================ */}
        {/* ONGLET 2 : UTILISATEURS (RÉSERVÉ GÉRANT UNIQUEMENT)          */}
        {/* ============================================================ */}
        {activeTab === 'team' && isGerant && (
          <div className="space-y-8">
            <div>
              <h2 className="text-2xl font-black text-white flex items-center gap-2">
                <Users className="text-[#D4AF37]" size={26} />
                <span>Utilisateurs</span>
              </h2>
              <p className="text-xs text-gray-400 mt-1">
                Modifiez vos propres identifiants gérant, créez des accès collaborateurs et contrôlez les permissions.
              </p>
            </div>

            {teamMessage && (
              <div className={`p-4 rounded-2xl flex items-center gap-3 text-xs font-bold ${
                teamMessage.type === 'success' 
                  ? 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-300' 
                  : 'bg-rose-500/10 border border-rose-500/30 text-rose-300'
              }`}>
                {teamMessage.type === 'success' ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}
                <span>{teamMessage.text}</span>
              </div>
            )}

            {/* Modifier mes propres accès (Gérant) */}
            <div className="bg-[#1E293B] p-6 rounded-3xl border border-white/10">
              <h3 className="text-base font-extrabold text-white mb-1 flex items-center gap-2">
                <Lock className="text-[#D4AF37]" size={18} />
                <span>Modifier mes accès (Gérant)</span>
              </h3>
              <p className="text-xs text-gray-400 mb-4">
                Changez votre nom, votre email ou votre mot de passe de connexion. Le mot de passe actuel est obligatoire pour valider.
              </p>

              <form onSubmit={handleUpdateMyCredentials} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                    Mon Nom
                  </label>
                  <input
                    type="text"
                    required
                    value={myCredsForm.name}
                    onChange={(e) => setMyCredsForm({ ...myCredsForm, name: e.target.value })}
                    className="w-full px-4 py-2.5 bg-[#0F172A] border border-gray-700 rounded-xl text-white text-xs focus:ring-2 focus:ring-[#D4AF37] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                    Mon Email de connexion
                  </label>
                  <input
                    type="email"
                    required
                    value={myCredsForm.email}
                    onChange={(e) => setMyCredsForm({ ...myCredsForm, email: e.target.value })}
                    className="w-full px-4 py-2.5 bg-[#0F172A] border border-gray-700 rounded-xl text-white text-xs focus:ring-2 focus:ring-[#D4AF37] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                    Mot de passe actuel *
                  </label>
                  <input
                    type="password"
                    required
                    value={myCredsForm.currentPassword}
                    onChange={(e) => setMyCredsForm({ ...myCredsForm, currentPassword: e.target.value })}
                    placeholder="Mot de passe actuel"
                    className="w-full px-4 py-2.5 bg-[#0F172A] border border-gray-700 rounded-xl text-white text-xs focus:ring-2 focus:ring-[#D4AF37] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                    Nouveau mot de passe (optionnel)
                  </label>
                  <input
                    type="password"
                    value={myCredsForm.newPassword}
                    onChange={(e) => setMyCredsForm({ ...myCredsForm, newPassword: e.target.value })}
                    placeholder="Min. 8 caractères"
                    className="w-full px-4 py-2.5 bg-[#0F172A] border border-gray-700 rounded-xl text-white text-xs focus:ring-2 focus:ring-[#D4AF37] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2 lg:col-span-4 flex justify-end">
                  <button
                    type="submit"
                    disabled={savingMyCreds}
                    className="px-6 py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#c29d2b] text-black font-extrabold text-xs shadow-lg transition cursor-pointer disabled:opacity-50"
                  >
                    {savingMyCreds ? 'Enregistrement...' : 'Enregistrer mes nouveaux accès'}
                  </button>
                </div>
              </form>
            </div>

            {/* Formulaire Nouvel Accès */}
            <div className="bg-[#1E293B] p-6 rounded-3xl border border-white/10">
              <h3 className="text-base font-extrabold text-white mb-4 flex items-center gap-2">
                <UserPlus className="text-[#D4AF37]" size={18} />
                <span>Créer un Nouvel Accès Collaborateur</span>
              </h3>

              <form onSubmit={handleCreateUser} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                    Nom Complet
                  </label>
                  <input
                    type="text"
                    required
                    value={newUserForm.name}
                    onChange={(e) => setNewUserForm({ ...newUserForm, name: e.target.value })}
                    placeholder="ex: Mamadou Traoré"
                    className="w-full px-4 py-2.5 bg-[#0F172A] border border-gray-700 rounded-xl text-white text-xs focus:ring-2 focus:ring-[#D4AF37] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                    Email Professionnel
                  </label>
                  <input
                    type="email"
                    required
                    value={newUserForm.email}
                    onChange={(e) => setNewUserForm({ ...newUserForm, email: e.target.value })}
                    placeholder="mamadou@lesdouceursdeleci.com"
                    className="w-full px-4 py-2.5 bg-[#0F172A] border border-gray-700 rounded-xl text-white text-xs focus:ring-2 focus:ring-[#D4AF37] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                    Mot de Passe (min. 8 car.)
                  </label>
                  <input
                    type="text"
                    required
                    value={newUserForm.password}
                    onChange={(e) => setNewUserForm({ ...newUserForm, password: e.target.value })}
                    placeholder="P@ssword2026!"
                    className="w-full px-4 py-2.5 bg-[#0F172A] border border-gray-700 rounded-xl text-white text-xs font-mono focus:ring-2 focus:ring-[#D4AF37] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                    Rôle Attribué
                  </label>
                  <select
                    value={newUserForm.role}
                    onChange={(e) => setNewUserForm({ ...newUserForm, role: e.target.value as any })}
                    className="w-full px-4 py-2.5 bg-[#0F172A] border border-gray-700 rounded-xl text-white text-xs focus:ring-2 focus:ring-[#D4AF37] focus:outline-none"
                  >
                    <option value="employe">Employé (Commandes & KDS seul)</option>
                    <option value="gerant">Gérant (Administration totale & CA)</option>
                  </select>
                </div>

                <div className="sm:col-span-2 lg:col-span-4 flex justify-end pt-2">
                  <button
                    type="submit"
                    className="px-6 py-2.5 bg-[#D4AF37] hover:bg-[#c29d2b] text-black font-extrabold text-xs rounded-xl shadow-lg transition flex items-center gap-2 cursor-pointer"
                  >
                    <UserPlus size={16} />
                    <span>Générer l'Accès Sécurisé</span>
                  </button>
                </div>
              </form>
            </div>

            {/* Tableau des Collaborateurs */}
            <div className="bg-[#1E293B] rounded-3xl border border-white/10 overflow-hidden">
              <div className="p-5 border-b border-white/10 flex justify-between items-center">
                <h3 className="font-bold text-sm text-white">Membres Actuels de la Brigade ({teamUsers.length})</h3>
                <span className="text-[11px] text-gray-400">Authentification forte active par JWT</span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#0F172A] text-gray-400 uppercase tracking-wider text-[10px]">
                    <tr>
                      <th className="py-3 px-5">Collaborateur</th>
                      <th className="py-3 px-5">Rôle Attribué</th>
                      <th className="py-3 px-5">Statut</th>
                      <th className="py-3 px-5">Création</th>
                      <th className="py-3 px-5">Dernière Connexion</th>
                      <th className="py-3 px-5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {teamUsers.map(user => {
                      const isSelf = user.id === currentUser?.id;
                      return (
                        <tr key={user.id} className="hover:bg-white/5 transition">
                          <td className="py-3.5 px-5">
                            <div className="font-bold text-white flex items-center gap-2">
                              <span>{user.name}</span>
                              {isSelf && (
                                <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-bold">
                                  Vous
                                </span>
                              )}
                            </div>
                            <div className="text-gray-400 text-[11px] font-mono">{user.email}</div>
                          </td>

                          <td className="py-3.5 px-5">
                            <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wide ${
                              user.role === 'gerant'
                                ? 'bg-[#D4AF37]/20 text-[#D4AF37] border border-[#D4AF37]/30'
                                : 'bg-sky-500/20 text-sky-400 border border-sky-500/30'
                            }`}>
                              {user.role === 'gerant' ? <Crown size={12} /> : <ChefHat size={12} />}
                              <span>{user.role === 'gerant' ? 'Gérant' : 'Employé'}</span>
                            </span>
                          </td>

                          <td className="py-3.5 px-5">
                            <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold ${
                              user.status === 'active'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-rose-500/20 text-rose-300'
                            }`}>
                              {user.status === 'active' ? <UserCheck size={12} /> : <Ban size={12} />}
                              <span>{user.status === 'active' ? 'Actif' : 'Bloqué'}</span>
                            </span>
                          </td>

                          <td className="py-3.5 px-5 text-gray-400">
                            {new Date(user.created_at).toLocaleDateString('fr-FR')}
                          </td>

                          <td className="py-3.5 px-5 text-gray-400">
                            {user.last_login_at 
                              ? new Date(user.last_login_at).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })
                              : 'Jamais'}
                          </td>

                          <td className="py-3.5 px-5 text-right">
                            <div className="flex items-center justify-end gap-2">
                              {/* Bouton Bloquer / Débloquer */}
                              <button
                                disabled={isSelf}
                                onClick={() => handleToggleUserStatus(user)}
                                title={user.status === 'active' ? 'Bloquer l\'accès' : 'Réactiver l\'accès'}
                                className={`p-1.5 rounded-lg border text-xs font-bold transition disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer ${
                                  user.status === 'active'
                                    ? 'border-amber-500/30 text-amber-300 hover:bg-amber-500/20'
                                    : 'border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/20'
                                }`}
                              >
                                {user.status === 'active' ? <Ban size={14} /> : <UserCheck size={14} />}
                              </button>

                              {/* Bouton Supprimer */}
                              <button
                                disabled={isSelf}
                                onClick={() => handleDeleteUser(user)}
                                title="Supprimer définitivement"
                                className="p-1.5 rounded-lg border border-rose-500/30 text-rose-300 hover:bg-rose-500/20 transition disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* ONGLET 3 : GESTION DES PLATS (GÉRANT COMPLET / EMPLOYÉ : MASQUER-ACTIVER) */}
        {/* ============================================================ */}
        {activeTab === 'menu' && (
          <div className="space-y-8">
            {/* En-tête + Navigation des sections du module */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-[#1E293B] p-5 rounded-3xl border border-white/10">
              <div>
                <h2 className="text-2xl font-black text-white flex items-center gap-2">
                  <UtensilsCrossed className="text-[#D4AF37]" size={26} />
                  <span>Module Gestion des Plats du Menu</span>
                </h2>
                <p className="text-xs text-gray-400 mt-1">
                  {isGerant ? (
                    <>Organisé en 3 sections : <strong>Section Menu</strong> (plats), <strong>Section Catégorie</strong> et <strong>Section Sous-catégorie</strong>.</>
                  ) : (
                    <>Vous pouvez <strong>activer ou masquer</strong> la disponibilité des plats en temps réel.</>
                  )}
                </p>
              </div>

              {isGerant && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setMenuSubSection('all')}
                    className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                      menuSubSection === 'all'
                        ? 'bg-[#D4AF37] text-black shadow-md'
                        : 'bg-[#0F172A] text-gray-300 border border-white/10 hover:bg-white/10'
                    }`}
                  >
                    Toutes les sections
                  </button>
                  <button
                    type="button"
                    onClick={() => setMenuSubSection('plats')}
                    className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer flex items-center gap-1.5 ${
                      menuSubSection === 'plats'
                        ? 'bg-[#D4AF37] text-black shadow-md'
                        : 'bg-[#0F172A] text-gray-300 border border-white/10 hover:bg-white/10'
                    }`}
                  >
                    <UtensilsCrossed size={13} />
                    <span>1. Section Menu ({products.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMenuSubSection('categories')}
                    className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer flex items-center gap-1.5 ${
                      menuSubSection === 'categories'
                        ? 'bg-[#D4AF37] text-black shadow-md'
                        : 'bg-[#0F172A] text-gray-300 border border-white/10 hover:bg-white/10'
                    }`}
                  >
                    <Layers size={13} />
                    <span>2. Section Catégorie ({productCategories.length})</span>
                  </button>
                </div>
              )}
            </div>

            {/* ================================================================= */}
            {/* SECTION 1 : MENU (PLATS)                                          */}
            {/* ================================================================= */}
            {(!isGerant || menuSubSection === 'all' || menuSubSection === 'plats') && (
              <div className="bg-[#1E293B]/60 p-5 sm:p-6 rounded-3xl border border-white/10 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/10">
                  <div>
                    <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-[#D4AF37]/20 text-[#D4AF37] mb-1">
                      Section 1
                    </span>
                    <h3 className="text-lg font-black text-white flex items-center gap-2">
                      <UtensilsCrossed size={18} className="text-[#D4AF37]" />
                      <span>Section Menu — Gestion des Plats ({products.length})</span>
                    </h3>
                    <p className="text-xs text-gray-400">
                      {isGerant
                        ? "Créez, modifiez ou supprimez n'importe quel plat (Signature de la maison, Douceurs salées, Douceurs sucrées, Paquets, Gâteaux)."
                        : "Cliquez sur Actif / Masqué pour rendre un plat disponible ou indisponible sur la boutique."}
                    </p>
                  </div>

                  {isGerant && (
                    <button
                      onClick={handleOpenAddProduct}
                      className="px-5 py-2.5 rounded-2xl bg-[#D4AF37] hover:bg-[#c29d2b] text-black font-extrabold text-xs flex items-center gap-2 shadow-lg transition cursor-pointer self-start sm:self-auto"
                    >
                      <Plus size={16} />
                      <span>Nouveau Plat</span>
                    </button>
                  )}
                </div>

                {/* Filtres et recherche plats */}
                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="relative flex-1">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500" size={16} />
                    <input
                      type="text"
                      value={productSearch}
                      onChange={(e) => setProductSearch(e.target.value)}
                      placeholder="Rechercher un plat dans le menu..."
                      className="w-full pl-10 pr-4 py-2.5 bg-[#0F172A] border border-white/10 rounded-2xl text-white text-xs focus:ring-2 focus:ring-[#D4AF37] focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {['Tous', ...Array.from(new Set([...productCategories.map(c => c.name), ...products.map(p => p.category).filter(Boolean)]))].map(cat => (
                      <button
                        key={cat}
                        onClick={() => setProductCategoryFilter(cat)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                          productCategoryFilter === cat
                            ? 'bg-[#D4AF37] text-black'
                            : 'bg-white/5 text-gray-300 hover:bg-white/10'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Grille des plats */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                  {products
                    .filter(p => productCategoryFilter === 'Tous' || p.category === productCategoryFilter)
                    .filter(p => p.name.toLowerCase().includes(productSearch.toLowerCase()))
                    .map(product => {
                      let parsedComp: { name: string; count: number }[] = [];
                      try {
                        if (product.composition && Array.isArray(product.composition)) {
                          parsedComp = product.composition;
                        } else if (product.composition_json) {
                          parsedComp = JSON.parse(product.composition_json);
                        }
                      } catch (e) {}

                      const cardImages = parseProductImages(product);
                      const coverImage =
                        cardImages[0] ||
                        'https://images.unsplash.com/photo-1582180834946-f3d376b18376?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&w=1080';

                      return (
                        <div
                          key={product.id}
                          className={`p-4 rounded-3xl border transition flex flex-col justify-between group ${
                            product.is_available ? 'bg-[#0F172A] border-white/10' : 'bg-black/30 border-dashed border-gray-700 opacity-60'
                          }`}
                        >
                          <div>
                            <div className="relative aspect-video rounded-2xl overflow-hidden mb-3 bg-black/40">
                              <img
                                src={coverImage}
                                alt={product.name}
                                className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                              />
                              <span className="absolute top-2 left-2 px-2.5 py-0.5 rounded-full bg-black/70 backdrop-blur-md text-[10px] font-bold text-[#D4AF37]">
                                {product.category}
                              </span>
                              {cardImages.length > 1 && (
                                <span className="absolute bottom-2 right-2 px-2 py-0.5 bg-black/75 text-[10px] font-bold text-white border border-white/20">
                                  {cardImages.length} photos
                                </span>
                              )}
                            </div>

                            <h3 className="font-bold text-white text-sm mb-1">{product.name}</h3>
                            <p className="text-[11px] text-gray-400 line-clamp-2 mb-3">
                              {product.description || 'Pâtisserie fine confectionnée à la main.'}
                            </p>
                            <div className="text-base font-black text-[#D4AF37] mb-2">
                              {product.price.toLocaleString('fr-FR')} FCFA
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5 mb-3">
                              {/g[aâ]teau/i.test(product.category || '') && (
                                <span className="text-[10px] text-purple-300 bg-purple-500/20 px-2 py-0.5 rounded-full border border-purple-500/30 font-medium">
                                  Parts : 6, 8, 10, 12, 15, 20, +20
                                </span>
                              )}
                              {/paquet/i.test(product.category || '') && (
                                <span className="text-[10px] text-amber-300 bg-amber-500/20 px-2 py-0.5 rounded-full border border-amber-500/30 font-medium">
                                  Min. {product.min_pieces && product.min_pieces > 0 ? product.min_pieces : 20} pièces (ajustable)
                                </span>
                              )}
                              {parsedComp.length > 0 && (
                                <span className="text-[10px] text-emerald-300 bg-emerald-500/15 px-2 py-0.5 rounded-full border border-emerald-500/30 font-medium truncate max-w-full">
                                  {parsedComp.map(c => `${c.count} ${c.name}`).join(' + ')}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-2">
                            <button
                              onClick={() => handleToggleProductAvailability(product)}
                              className={`px-2.5 py-1.5 rounded-xl text-[10px] font-extrabold flex items-center gap-1 transition cursor-pointer ${
                                product.is_available
                                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                                  : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                              }`}
                            >
                              {product.is_available ? <Eye size={12} /> : <EyeOff size={12} />}
                              <span>{product.is_available ? 'Actif' : 'Masqué'}</span>
                            </button>

                            {isGerant && (
                              <div className="flex gap-1.5">
                                <button
                                  onClick={() => handleOpenEditProduct(product)}
                                  title="Modifier ce plat"
                                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
                                >
                                  <Edit3 size={14} />
                                </button>
                                <button
                                  onClick={() => handleDeleteProduct(product.id, product.name)}
                                  title="Supprimer ce plat"
                                  className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 transition cursor-pointer"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            )}

            {/* ================================================================= */}
            {/* SECTION 2 : CATÉGORIE (GÉRER LES CATÉGORIES DE PRODUITS — GÉRANT) */}
            {/* ================================================================= */}
            {isGerant && (menuSubSection === 'all' || menuSubSection === 'categories') && (
              <div className="bg-[#1E293B] p-5 sm:p-6 rounded-3xl border border-white/10 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/10">
                  <div>
                    <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-[#D4AF37]/20 text-[#D4AF37] mb-1">
                      Section 2
                    </span>
                    <h3 className="text-lg font-black text-white flex items-center gap-2">
                      <Layers size={18} className="text-[#D4AF37]" />
                      <span>Section Catégorie — Gestion des Catégories ({productCategories.length})</span>
                    </h3>
                    <p className="text-xs text-gray-400">
                      Créer, modifier ou supprimer les catégories de produits (Signature de la maison, Douceurs salées, Douceurs sucrées, Paquets, Gâteaux).
                    </p>
                  </div>

                  <form onSubmit={handleAddCategory} className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={newCategoryName}
                      onChange={(e) => setNewCategoryName(e.target.value)}
                      placeholder={editingCategory ? `Renommer « ${editingCategory.name} »...` : 'Nouvelle catégorie...'}
                      className="px-3.5 py-2 bg-[#0F172A] border border-gray-700 rounded-xl text-white text-xs focus:ring-2 focus:ring-[#D4AF37] focus:outline-none min-w-[210px]"
                    />
                    <button
                      type="submit"
                      disabled={addingCategory || !newCategoryName.trim()}
                      className="px-4 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#c29d2b] text-black font-extrabold text-xs flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
                    >
                      {editingCategory ? <Save size={14} /> : <Plus size={14} />}
                      <span>
                        {addingCategory
                          ? 'Enregistrement...'
                          : editingCategory
                            ? 'Modifier la catégorie'
                            : 'Ajouter la catégorie'}
                      </span>
                    </button>
                    {editingCategory && (
                      <button
                        type="button"
                        onClick={handleCancelEditCategory}
                        className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-gray-300 font-bold text-xs transition cursor-pointer"
                      >
                        Annuler
                      </button>
                    )}
                  </form>
                </div>

                {categorySuccessMsg && (
                  <div className="text-xs font-bold text-emerald-400 flex items-center gap-1.5">
                    <CheckCircle2 size={14} />
                    <span>{categorySuccessMsg}</span>
                  </div>
                )}

                <div className="flex flex-wrap gap-2.5 pt-1">
                  {productCategories.map(cat => (
                    <div
                      key={cat.id}
                      className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-bold transition ${
                        editingCategory?.id === cat.id
                          ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#D4AF37]'
                          : 'bg-[#0F172A] border-white/10 text-gray-200'
                      }`}
                    >
                      <span>{cat.name}</span>
                      <button
                        type="button"
                        onClick={() => handleStartEditCategory(cat)}
                        title={`Modifier la catégorie ${cat.name}`}
                        className="text-gray-400 hover:text-[#D4AF37] transition cursor-pointer ml-1"
                      >
                        <Edit3 size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteCategory(cat)}
                        title={`Supprimer la catégorie ${cat.name}`}
                        className="text-gray-500 hover:text-rose-400 transition cursor-pointer"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ============================================================ */}
        {/* ONGLET 4 : STATISTIQUES FINANCIÈRES (RÉSERVÉ GÉRANT)          */}
        {/* ============================================================ */}
        {activeTab === 'stats' && isGerant && (() => {
          const nowDate = new Date();
          const startOfToday = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate()).getTime();
          const cutoffMs =
            statsPeriod === 'today'
              ? startOfToday
              : statsPeriod === '7d'
              ? nowDate.getTime() - 7 * 24 * 60 * 60 * 1000
              : statsPeriod === '30d'
              ? nowDate.getTime() - 30 * 24 * 60 * 60 * 1000
              : 0;

          const periodOrders = orders.filter((o) => {
            if (!cutoffMs) return true;
            return new Date(o.createdAt).getTime() >= cutoffMs;
          });

          const paidStatuses = ['PAYEE', 'EN_PREPARATION', 'PRETE', 'LIVREE'];
          const paidPeriodOrders = periodOrders.filter((o) => paidStatuses.includes(o.statut));
          const cancelledPeriodOrders = periodOrders.filter((o) => o.statut === 'ANNULEE');

          const totalRevenue = paidPeriodOrders.reduce((acc, o) => acc + Number(o.montantTotal || 0), 0);
          const averageOrderValue = paidPeriodOrders.length > 0 ? Math.round(totalRevenue / paidPeriodOrders.length) : 0;
          const totalFinishedOutcomes = paidPeriodOrders.length + cancelledPeriodOrders.length;
          const conversionRate = totalFinishedOutcomes > 0
            ? Math.round((paidPeriodOrders.length / totalFinishedOutcomes) * 100)
            : 0;

          // Clients récurrents (2+ commandes payées sur l'historique)
          const customerOrderMap = new Map<string, number>();
          orders
            .filter((o) => paidStatuses.includes(o.statut))
            .forEach((o) => {
              const phone = (o.loyaltyPhone || o.payerPhone || o.customerPhone || '').replace(/\D/g, '').slice(-8);
              if (phone.length >= 8) {
                customerOrderMap.set(phone, (customerOrderMap.get(phone) || 0) + 1);
              }
            });
          const repeatCustomersCount = Array.from(customerOrderMap.values()).filter((c) => c >= 2).length;

          // Courbe des 7 derniers jours
          const last7Days = Array.from({ length: 7 }, (_, idx) => {
            const d = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate() - (6 - idx));
            const dayKey = d.toISOString().slice(0, 10);
            const dayOrders = orders.filter(
              (o) => paidStatuses.includes(o.statut) && (o.createdAt || '').slice(0, 10) === dayKey
            );
            const dayRev = dayOrders.reduce((acc, o) => acc + Number(o.montantTotal || 0), 0);
            return {
              label: d.toLocaleDateString('fr-FR', { weekday: 'short', day: '2-digit' }),
              revenue: dayRev,
              count: dayOrders.length
            };
          });
          const maxDayRevenue = Math.max(1, ...last7Days.map((d) => d.revenue));

          // Livraison vs Retrait & Top Zones
          let deliveryCount = 0;
          let pickupCount = 0;
          const zoneCounts = new Map<string, number>();

          paidPeriodOrders.forEach((o) => {
            const notesStr = o.notes || '';
            const isDeliv = Boolean(o.deliveryFee || /Livraison|Adresse:/i.test(notesStr)) && !/Retrait boutique/i.test(notesStr);
            if (isDeliv) {
              deliveryCount += 1;
              const addrMatch = notesStr.match(/Adresse:\s*([^|\[]+)/i);
              if (addrMatch && addrMatch[1]) {
                const rawZone = addrMatch[1].split(',')[0].trim();
                if (rawZone) {
                  zoneCounts.set(rawZone, (zoneCounts.get(rawZone) || 0) + 1);
                }
              }
            } else {
              pickupCount += 1;
            }
          });
          const totalModeCount = Math.max(1, deliveryCount + pickupCount);
          const deliveryPercent = Math.round((deliveryCount / totalModeCount) * 100);
          const topZones = Array.from(zoneCounts.entries())
            .sort((a, b) => b[1] - a[1])
            .slice(0, 4);

          // Impact Fidélité (remises -5%, points cash & livraisons offertes)
          let loyaltyDiscountCount = 0;
          let loyaltyDiscountTotal = 0;
          let halfDeliveryCount = 0;

          paidPeriodOrders.forEach((o) => {
            const notesStr = o.notes || '';
            const itemsSum = (o.items || []).reduce((acc, it) => acc + (Number(it.price) || 0) * (Number(it.quantity) || 1), 0);
            const cardFee = notesStr.includes('Carte de vœux') ? 200 : 0;
            const discount = Math.max(0, itemsSum + cardFee - Number(o.montantTotal || 0));
            if (discount > 0) {
              loyaltyDiscountCount += 1;
              loyaltyDiscountTotal += discount;
            }
            if (/Livraison offerte|Livraison -50%/i.test(notesStr)) {
              halfDeliveryCount += 1;
            }
          });

          // Top produits sur la période sélectionnée
          const productAgg = new Map<string, { name: string; quantitySold: number; totalRevenue: number }>();
          paidPeriodOrders.forEach((o) => {
            (o.items || []).forEach((it) => {
              const name = (it.name || 'Article').replace(/\s*\[.*\]$/, '');
              const qty = Math.max(1, Number(it.quantity || 1));
              const rev = (Number(it.price) || 0) * qty;
              const prev = productAgg.get(name) || { name, quantitySold: 0, totalRevenue: 0 };
              productAgg.set(name, {
                name,
                quantitySold: prev.quantitySold + qty,
                totalRevenue: prev.totalRevenue + rev
              });
            });
          });
          const topPeriodProducts = Array.from(productAgg.values())
            .sort((a, b) => b.quantitySold - a.quantitySold)
            .slice(0, 6);

          const handleExportCsv = () => {
            const headers = ['Date', 'Reference', 'ID', 'Payeur', 'Telephone', 'Mode', 'Montant_FCFA', 'Statut'];
            const rows = paidPeriodOrders.map((o) => {
              const notesStr = o.notes || '';
              const mode = /Retrait boutique/i.test(notesStr) ? 'Retrait' : 'Livraison';
              return [
                new Date(o.createdAt).toLocaleString('fr-FR'),
                o.codeReference || '',
                o.id,
                (o.payerName || o.customerName || '').replace(/;/g, ','),
                o.payerPhone || o.customerPhone || '',
                mode,
                o.montantTotal,
                o.statut
              ].join(';');
            });
            const csvContent = '\uFEFF' + [headers.join(';'), ...rows].join('\n');
            const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `ventes_les_douceurs_de_le_ci_${statsPeriod}.csv`;
            link.click();
            URL.revokeObjectURL(url);
          };

          return (
            <div className="space-y-6">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-black text-white flex items-center gap-2">
                    <BarChart3 className="text-[#F8BE40]" size={24} />
                    <span>Statistiques & Ventes</span>
                  </h2>
                  <p className="text-xs text-gray-400 mt-1">
                    Pilotage financier, conversion paiement, zones de livraison et fidélisation.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {[
                    { id: 'today', label: "Aujourd'hui" },
                    { id: '7d', label: '7 jours' },
                    { id: '30d', label: '30 jours' },
                    { id: 'all', label: 'Tout' }
                  ].map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setStatsPeriod(p.id as typeof statsPeriod)}
                      className={`px-3.5 py-2 rounded-2xl text-xs font-bold transition cursor-pointer ${
                        statsPeriod === p.id
                          ? 'bg-[#F8BE40] text-[#111827] shadow-md'
                          : 'bg-[#111827] text-gray-300 hover:text-white border border-white/10'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}

                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="px-3.5 py-2 rounded-2xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-400 text-xs font-extrabold inline-flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <Download size={14} />
                    <span>Exporter CSV</span>
                  </button>
                </div>
              </div>

              {/* 4 Cartes KPIs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="p-5 rounded-3xl bg-[#111827] border border-white/10">
                  <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Chiffre d'Affaires</span>
                  <div className="text-2xl font-black text-[#F8BE40] mt-2">
                    {totalRevenue.toLocaleString('fr-FR')} FCFA
                  </div>
                  <div className="text-[11px] text-gray-400 mt-1">
                    {paidPeriodOrders.length} commande{paidPeriodOrders.length > 1 ? 's' : ''} encaissée{paidPeriodOrders.length > 1 ? 's' : ''}
                  </div>
                </div>

                <div className="p-5 rounded-3xl bg-[#111827] border border-white/10">
                  <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Panier Moyen</span>
                  <div className="text-2xl font-black text-white mt-2">
                    {averageOrderValue.toLocaleString('fr-FR')} FCFA
                  </div>
                  <div className="text-[11px] text-gray-400 mt-1">Par commande réglée</div>
                </div>

                <div className="p-5 rounded-3xl bg-[#111827] border border-white/10">
                  <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Taux de Paiement</span>
                  <div className="text-2xl font-black text-emerald-400 mt-2">
                    {conversionRate}%
                  </div>
                  <div className="text-[11px] text-gray-400 mt-1">
                    {paidPeriodOrders.length} payées • {cancelledPeriodOrders.length} annulées/expirées
                  </div>
                </div>

                <div className="p-5 rounded-3xl bg-[#111827] border border-white/10">
                  <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Membres Fidélité</span>
                  <div className="text-2xl font-black text-sky-400 mt-2">
                    {detailedStats?.loyaltyStats.totalMembers || 0}
                  </div>
                  <div className="text-[11px] text-gray-400 mt-1">
                    {repeatCustomersCount} client{repeatCustomersCount > 1 ? 's' : ''} récurrent{repeatCustomersCount > 1 ? 's' : ''} (2+ cmd)
                  </div>
                </div>
              </div>

              {/* Courbe des ventes des 7 derniers jours */}
              <div className="bg-[#111827] p-5 sm:p-6 rounded-3xl border border-white/10">
                <div className="flex items-center justify-between gap-2 mb-5">
                  <h3 className="font-extrabold text-white text-sm sm:text-base flex items-center gap-2">
                    <TrendingUp className="text-[#F8BE40]" size={18} />
                    <span>Ventes des 7 derniers jours</span>
                  </h3>
                  <span className="text-[11px] text-gray-400">Revenu journalier (FCFA)</span>
                </div>

                <div className="grid grid-cols-7 gap-2 sm:gap-4 items-end h-44 pt-4">
                  {last7Days.map((day, idx) => {
                    const heightPct = day.revenue > 0 ? Math.max(12, Math.round((day.revenue / maxDayRevenue) * 100)) : 4;
                    return (
                      <div key={idx} className="flex flex-col items-center justify-end h-full gap-1.5">
                        <span className="text-[10px] font-bold text-[#F8BE40] text-center truncate w-full">
                          {day.revenue > 0 ? `${Math.round(day.revenue / 1000)}k` : '0'}
                        </span>
                        <div className="w-full max-w-[38px] flex-1 flex items-end justify-center bg-white/5 rounded-xl overflow-hidden p-0.5">
                          <div
                            style={{ height: `${heightPct}%` }}
                            title={`${day.label} : ${day.revenue.toLocaleString('fr-FR')} FCFA (${day.count} cmd)`}
                            className={`w-full rounded-lg transition-all duration-500 ${
                              day.revenue > 0 ? 'bg-gradient-to-t from-[#D4AF37] to-[#F8BE40]' : 'bg-white/10'
                            }`}
                          />
                        </div>
                        <span className="text-[10px] text-gray-400 capitalize text-center truncate w-full">
                          {day.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Logistique Livraison vs Retrait & Impact Fidélité */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="bg-[#111827] p-5 sm:p-6 rounded-3xl border border-white/10 space-y-4">
                  <h3 className="font-extrabold text-white text-sm sm:text-base flex items-center gap-2">
                    <Truck className="text-[#F8BE40]" size={18} />
                    <span>Livraison vs Retrait & Zones</span>
                  </h3>

                  <div className="space-y-2">
                    <div className="flex justify-between text-xs font-bold">
                      <span className="text-emerald-400">Livraison : {deliveryCount} ({deliveryPercent}%)</span>
                      <span className="text-sky-400">Retrait : {pickupCount} ({100 - deliveryPercent}%)</span>
                    </div>
                    <div className="w-full h-3 rounded-full bg-sky-500/30 overflow-hidden flex">
                      <div
                        style={{ width: `${deliveryPercent}%` }}
                        className="h-full bg-emerald-500 transition-all duration-500"
                      />
                    </div>
                  </div>

                  <div className="pt-2 border-t border-white/10">
                    <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-2">
                      Quartiers / Zones les plus actifs
                    </p>
                    {topZones.length === 0 ? (
                      <p className="text-xs text-gray-400">Aucune livraison enregistrée sur cette période.</p>
                    ) : (
                      <div className="grid grid-cols-2 gap-2">
                        {topZones.map(([zone, count]) => (
                          <div key={zone} className="p-2.5 rounded-xl bg-white/5 flex items-center justify-between text-xs">
                            <span className="font-semibold text-white truncate pr-2">{zone}</span>
                            <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-[#F8BE40] font-extrabold text-[10px]">
                              {count}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="bg-[#111827] p-5 sm:p-6 rounded-3xl border border-white/10 space-y-4">
                  <h3 className="font-extrabold text-white text-sm sm:text-base flex items-center gap-2">
                    <Award className="text-[#F8BE40]" size={18} />
                    <span>Impact Programme de Fidélité</span>
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10">
                      <span className="text-[10px] font-bold text-gray-400 uppercase block">Remises fidélité (-5% / points)</span>
                      <span className="text-lg font-black text-emerald-400 mt-1 block">{loyaltyDiscountCount}</span>
                      <span className="text-[11px] text-gray-400">-{loyaltyDiscountTotal.toLocaleString('fr-FR')} FCFA</span>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10">
                      <span className="text-[10px] font-bold text-gray-400 uppercase block">Livraisons offertes (10e)</span>
                      <span className="text-lg font-black text-[#F8BE40] mt-1 block">{halfDeliveryCount}</span>
                      <span className="text-[11px] text-gray-400">Sur la période</span>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10">
                      <span className="text-[10px] font-bold text-gray-400 uppercase block">Clients récurrents</span>
                      <span className="text-lg font-black text-sky-400 mt-1 block">{repeatCustomersCount}</span>
                      <span className="text-[11px] text-gray-400">2+ commandes réglées</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Classement Meilleures Ventes */}
              <div className="bg-[#111827] p-5 sm:p-6 rounded-3xl border border-white/10">
                <h3 className="font-extrabold text-white text-sm sm:text-base mb-4 flex items-center gap-2">
                  <Flame className="text-[#F8BE40]" size={18} />
                  <span>Top des Pâtisseries les Plus Vendues</span>
                </h3>

                {topPeriodProducts.length === 0 ? (
                  <p className="text-xs text-gray-400">Aucune vente enregistrée sur cette période.</p>
                ) : (
                  <div className="space-y-2.5">
                    {topPeriodProducts.map((p, i) => (
                      <div key={p.name} className="p-3 rounded-2xl bg-white/5 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-6 h-6 rounded-lg bg-amber-500/20 text-[#F8BE40] font-extrabold text-xs flex items-center justify-center shrink-0">
                            #{i + 1}
                          </span>
                          <span className="font-bold text-xs sm:text-sm text-white truncate">{p.name}</span>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-extrabold text-[#F8BE40] text-xs">
                            {p.totalRevenue.toLocaleString('fr-FR')} FCFA
                          </div>
                          <div className="text-[11px] text-gray-400">{p.quantitySold} vendus</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })()}

        {/* ============================================================ */}
        {/* ONGLET 5 : FIDÉLITÉ & COUPONS                                */}
        {/* ============================================================ */}
        {activeTab === 'loyalty' && (() => {
          const nowMs = Date.now();
          const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;

          const getLastOrderMs = (m: LoyaltyMember) => {
            const clean = (m.phone || '').replace(/\D/g, '').slice(-8);
            const matchedOrders = orders.filter((o) => {
              const cands = [o.loyaltyPhone, o.payerPhone, o.customerPhone]
                .filter(Boolean)
                .map((v) => String(v).replace(/\D/g, '').slice(-8));
              return clean && cands.includes(clean);
            });
            if (matchedOrders.length > 0) {
              return Math.max(...matchedOrders.map((o) => new Date(o.createdAt).getTime()));
            }
            return m.updated_at ? new Date(m.updated_at).getTime() : 0;
          };

          const nearRewardCount = loyaltyMembers.filter((m) => {
            const next = Number(m.orders_count || 0) % 10;
            return next === 1 || next === 4 || next === 9;
          }).length;
          const repeatCount = loyaltyMembers.filter((m) => Number(m.orders_count || 0) >= 2).length;
          const inactiveCount = loyaltyMembers.filter((m) => {
            const lastMs = getLastOrderMs(m);
            return lastMs > 0 && nowMs - lastMs > thirtyDaysMs;
          }).length;

          const q = loyaltySearch.trim().toLowerCase();
          const filteredMembers = [...loyaltyMembers]
            .sort((a, b) => (b.orders_count - a.orders_count) || (b.total_spent - a.total_spent))
            .filter((m) => {
              if (q && !(m.name || '').toLowerCase().includes(q) && !(m.phone || '').toLowerCase().includes(q)) {
                return false;
              }
              const cnt = Number(m.orders_count || 0);
              if (loyaltyFilter === 'near_reward') {
                return cnt % 10 === 1 || cnt % 10 === 4 || cnt % 10 === 9;
              }
              if (loyaltyFilter === 'repeat') {
                return cnt >= 2;
              }
              if (loyaltyFilter === 'inactive') {
                const lastMs = getLastOrderMs(m);
                return lastMs > 0 && nowMs - lastMs > thirtyDaysMs;
              }
              return true;
            });

          return (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-black text-white flex items-center gap-2">
                  <Award className="text-[#F8BE40]" size={24} />
                  <span>Fidélité & Clients</span>
                </h2>
                <p className="text-xs text-gray-400 mt-1">
                  Retrouvez vos clients fidèles, relancez ceux proches d'une récompense et créditez leurs commandes directes.
                </p>
              </div>

              {/* Liste des Clients Fidèles */}
              <div className="p-5 sm:p-6 rounded-3xl bg-[#111827] border border-white/10 space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-black text-white flex items-center gap-2">
                      <Users size={18} className="text-[#F8BE40]" />
                      <span>Clients Fidèles ({loyaltyMembers.length})</span>
                    </h3>
                    <p className="text-xs text-gray-400 mt-0.5">
                      Classés par nombre de commandes et montant total dépensé.
                    </p>
                  </div>

                  <div className="relative w-full lg:w-72">
                    <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                      type="text"
                      value={loyaltySearch}
                      onChange={(e) => setLoyaltySearch(e.target.value)}
                      placeholder="Rechercher nom ou téléphone..."
                      className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-[#0B1120] border border-white/10 text-xs text-white placeholder-gray-400 focus:outline-none focus:border-[#F8BE40]"
                    />
                  </div>
                </div>

                {/* Filtres rapides */}
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {[
                    { id: 'all', label: 'Tous', count: loyaltyMembers.length },
                    { id: 'near_reward', label: "À 1 cmd d'une récompense", count: nearRewardCount },
                    { id: 'repeat', label: 'Fidèles (2+ cmd)', count: repeatCount },
                    { id: 'inactive', label: 'Inactifs (30j+)', count: inactiveCount }
                  ].map((f) => {
                    const isActive = loyaltyFilter === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setLoyaltyFilter(f.id as typeof loyaltyFilter)}
                        className={`px-3.5 py-2 rounded-2xl text-xs font-bold transition cursor-pointer whitespace-nowrap inline-flex items-center gap-2 shrink-0 ${
                          isActive
                            ? 'bg-[#F8BE40] text-[#111827] shadow-md'
                            : 'bg-[#0B1120] text-gray-300 hover:text-white border border-white/10'
                        }`}
                      >
                        <span>{f.label}</span>
                        <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                          isActive ? 'bg-black/15 text-[#111827]' : 'bg-white/10 text-gray-300'
                        }`}>
                          {f.count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {filteredMembers.length === 0 ? (
                  <div className="text-center py-10 text-xs text-gray-400">
                    Aucun client fidèle dans cette catégorie.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {filteredMembers.map((m) => {
                      const ordersCount = Number(m.orders_count || 0);
                      const cyclePos = ordersCount > 0 && ordersCount % 10 === 0 ? 10 : ordersCount % 10;
                      const cycleNext = ordersCount % 10;
                      const digits = (m.phone || '').replace(/\D/g, '');
                      const waNum = digits.length === 8 ? `226${digits}` : digits;
                      const relanceText =
                        cycleNext === 1
                          ? `Bonjour ${m.name}, merci pour votre première commande chez Les Douceurs de Lê-Ci ! Un cadeau vous attend dès votre 2ème commande 🎁✨`
                          : cycleNext === 4
                            ? `Bonjour ${m.name}, vous avez déjà 4 commandes chez Les Douceurs de Lê-Ci ! Plus qu'une commande pour profiter automatiquement de -5% sur votre 5ème commande 🎂✨`
                            : cycleNext === 9
                              ? `Bonjour ${m.name}, vous êtes à 9/10 sur votre carte fidélité Les Douceurs de Lê-Ci ! Votre prochaine commande bénéficie de la livraison offerte 🚚🍰`
                              : `Bonjour ${m.name}, merci pour votre fidélité chez Les Douceurs de Lê-Ci ! Vous avez ${Number(m.points || 0)} points (= ${Number(m.points || 0)} FCFA) utilisables dans l'application ✨`;

                      return (
                        <div
                          key={m.phone}
                          className="p-4 rounded-2xl bg-[#0B1120] border border-white/10 flex flex-col justify-between gap-3"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-extrabold text-sm text-white truncate">{m.name}</span>
                                {ordersCount >= 2 && (
                                  <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-[#F8BE40] text-[10px] font-extrabold border border-amber-500/30">
                                    Fidèle
                                  </span>
                                )}
                                {cycleNext === 1 && (
                                  <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 text-[10px] font-extrabold border border-amber-500/30">
                                    Prochaine : Cadeau
                                  </span>
                                )}
                                {cycleNext === 4 && (
                                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 text-[10px] font-extrabold border border-emerald-500/30">
                                    Prochaine : -5%
                                  </span>
                                )}
                                {cycleNext === 9 && (
                                  <span className="px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-400 text-[10px] font-extrabold border border-sky-500/30">
                                    Prochaine : Liv. offerte
                                  </span>
                                )}
                              </div>
                              <p className="text-xs font-mono text-gray-400 mt-0.5">+226 {m.phone}</p>
                            </div>

                            <span className="px-2.5 py-1 rounded-xl bg-white/5 border border-white/10 text-xs font-black text-[#F8BE40] shrink-0">
                              {cyclePos} / 10
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-white/10 text-xs">
                            <div className="space-x-3">
                              <span className="text-gray-300">
                                <strong className="text-white">{ordersCount}</strong> cmd
                              </span>
                              <span className="text-[#F8BE40] font-extrabold">
                                {Number(m.total_spent || 0).toLocaleString('fr-FR')} FCFA
                              </span>
                              <span className="text-emerald-400 font-bold">
                                {Number(m.points || 0)} pts ({Number(m.points || 0)} F)
                              </span>
                            </div>

                            <div className="flex items-center gap-1.5 flex-wrap">
                              <button
                                type="button"
                                onClick={() => {
                                  setStampModalMember(m);
                                  setStampAmount('');
                                  setStampReason('Commande directe (WhatsApp / Boutique)');
                                }}
                                title="Créditer +1 commande directe (WhatsApp / Boutique)"
                                className="px-2.5 py-1.5 rounded-lg bg-[#F8BE40] hover:bg-[#e5ac2e] text-[#111827] text-[11px] font-extrabold transition inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Plus size={12} />
                                <span>+1 commande</span>
                              </button>
                              <a
                                href={`tel:${digits}`}
                                title="Appeler"
                                className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center text-emerald-400 transition"
                              >
                                <Phone size={14} />
                              </a>
                              <a
                                href={`https://wa.me/${waNum}?text=${encodeURIComponent(relanceText)}`}
                                target="_blank"
                                rel="noreferrer"
                                className="px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-400 text-[11px] font-extrabold transition"
                              >
                                Relancer
                              </a>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Modal +1 commande manuelle */}
              <AnimatePresence>
                {stampModalMember && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onClick={() => setStampModalMember(null)}
                    className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
                  >
                    <motion.form
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      onClick={(e) => e.stopPropagation()}
                      onSubmit={handleConfirmStamp}
                      className="bg-[#111827] border border-white/15 rounded-3xl p-6 max-w-md w-full space-y-4 shadow-2xl"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h4 className="text-base font-black text-white">Ajouter +1 commande</h4>
                          <p className="text-xs text-gray-400 mt-0.5">
                            Client : <strong className="text-[#F8BE40]">{stampModalMember.name}</strong> (+226 {stampModalMember.phone})
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setStampModalMember(null)}
                          className="p-1.5 rounded-lg bg-white/5 text-gray-400 hover:text-white cursor-pointer"
                        >
                          <X size={16} />
                        </button>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-gray-400 uppercase mb-1">
                          Montant de la commande en FCFA (optionnel)
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={stampAmount}
                          onChange={(e) => setStampAmount(e.target.value)}
                          placeholder="Ex: 15000"
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B1120] border border-white/10 text-white text-xs focus:outline-none focus:border-[#F8BE40]"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-gray-400 uppercase mb-1">
                          Motif
                        </label>
                        <input
                          type="text"
                          value={stampReason}
                          onChange={(e) => setStampReason(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B1120] border border-white/10 text-white text-xs focus:outline-none focus:border-[#F8BE40]"
                        />
                      </div>

                      <div className="flex gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => setStampModalMember(null)}
                          className="flex-1 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-gray-300 text-xs font-bold cursor-pointer"
                        >
                          Annuler
                        </button>
                        <button
                          type="submit"
                          disabled={stamping}
                          className="flex-1 py-2.5 rounded-xl bg-[#F8BE40] hover:bg-[#e5ac2e] text-[#111827] text-xs font-extrabold cursor-pointer disabled:opacity-50"
                        >
                          {stamping ? 'Ajout...' : 'Valider +1 commande'}
                        </button>
                      </div>
                    </motion.form>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })()}

        {/* ============================================================ */}
        {/* ONGLET 6 : SIMULATEUR OM (RÉSERVÉ GÉRANT)                     */}
        {/* ============================================================ */}
                {/* ========================================================================= */}
        {/* ONGLET LIVRAISON & GESTION DES QUARTIERS (GÉRANT)                         */}
        {/* ========================================================================= */}
        {activeTab === 'delivery' && isGerant && (
          <div className="space-y-8 max-w-4xl">
            <div>
              <h2 className="text-2xl font-black text-white flex items-center gap-2">
                <Truck className="text-[#D4AF37]" size={26} />
                <span>Gestion des Quartiers & Tarifs de Livraison</span>
              </h2>
              <p className="text-xs text-gray-400 mt-1">
                Enrichissez la liste déroulante des quartiers proposée aux clients dans le panier avec le montant de livraison associé à chaque quartier.
              </p>
            </div>

            {deliverySuccessMsg && (
              <div className="p-4 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-bold flex items-center gap-2">
                <CheckCircle2 size={18} />
                <span>{deliverySuccessMsg}</span>
              </div>
            )}

            {/* 1. Ajout d'un nouveau quartier dans la liste déroulante */}
            <div className="p-6 rounded-3xl bg-[#1E293B] border border-white/10 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/10 pb-4">
                <div>
                  <h3 className="text-base font-extrabold text-white flex items-center gap-2">
                    <MapPin size={18} className="text-[#D4AF37]" />
                    <span>Liste des Quartiers de Livraison ({(deliveryData.neighborhoods || []).length})</span>
                  </h3>
                  <p className="text-xs text-gray-400 mt-0.5">
                    Ces quartiers s'affichent sous forme de liste déroulante avec leur tarif lorsque le client choisit « Un autre endroit ».
                  </p>
                </div>
              </div>

              {/* Formulaire d'ajout rapide */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end bg-[#0F172A] p-4 rounded-2xl border border-white/10">
                <div className="sm:col-span-6">
                  <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                    Nom du nouveau quartier
                  </label>
                  <input
                    type="text"
                    value={newNeighborhoodName}
                    onChange={(e) => setNewNeighborhoodName(e.target.value)}
                    placeholder="Ex : Karpala, Wayalghin, Cissin, Tanghin..."
                    className="w-full px-4 py-2.5 bg-[#1E293B] border border-gray-700 rounded-xl text-white text-xs focus:ring-2 focus:ring-[#D4AF37] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-4">
                  <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                    Montant de la livraison (FCFA)
                  </label>
                  <input
                    type="number"
                    step="100"
                    min="0"
                    value={newNeighborhoodFee}
                    onChange={(e) => setNewNeighborhoodFee(Number(e.target.value))}
                    className="w-full px-4 py-2.5 bg-[#1E293B] border border-gray-700 rounded-xl text-white text-xs font-mono focus:ring-2 focus:ring-[#D4AF37] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <button
                    type="button"
                    onClick={handleAddNeighborhood}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#D4AF37] hover:bg-[#c29d2b] text-black font-extrabold text-xs flex items-center justify-center gap-1.5 shadow transition cursor-pointer"
                  >
                    <Plus size={15} />
                    <span>Ajouter</span>
                  </button>
                </div>
              </div>

              {/* Liste des quartiers existants modifiables */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-96 overflow-y-auto pr-1">
                {(deliveryData.neighborhoods || []).map((q, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-2xl bg-[#0F172A] border border-white/10 flex items-center justify-between gap-2"
                  >
                    <input
                      type="text"
                      value={q.name}
                      onChange={(e) => handleUpdateNeighborhoodName(idx, e.target.value)}
                      className="flex-1 px-3 py-1.5 bg-[#1E293B] border border-gray-700 rounded-lg text-white text-xs font-bold focus:outline-none focus:border-[#D4AF37]"
                    />
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        step="100"
                        min="0"
                        value={q.fee}
                        onChange={(e) => handleUpdateNeighborhoodFee(idx, Number(e.target.value))}
                        className="w-24 px-2.5 py-1.5 bg-[#1E293B] border border-gray-700 rounded-lg text-[#D4AF37] text-xs font-mono font-bold text-right focus:outline-none focus:border-[#D4AF37]"
                      />
                      <span className="text-[10px] text-gray-400 font-bold">FCFA</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveNeighborhood(idx)}
                        className="p-1.5 text-rose-400 hover:bg-rose-500/20 rounded-lg transition cursor-pointer"
                        title="Supprimer ce quartier"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Paramètres généraux de livraison */}
              <div className="pt-4 border-t border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                    Frais minimum GPS (0 à 3,5 km) en FCFA
                  </label>
                  <input
                    type="number"
                    step="100"
                    value={deliveryData.min_fee}
                    onChange={(e) => setDeliveryData(prev => ({ ...prev, min_fee: Number(e.target.value) }))}
                    className="w-full px-4 py-2.5 bg-[#0F172A] border border-gray-700 rounded-xl text-white text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                    Seuil de livraison offerte (FCFA, 0 = désactivé)
                  </label>
                  <input
                    type="number"
                    step="1000"
                    value={deliveryData.free_threshold}
                    onChange={(e) => setDeliveryData(prev => ({ ...prev, free_threshold: Number(e.target.value) }))}
                    className="w-full px-4 py-2.5 bg-[#0F172A] border border-gray-700 rounded-xl text-white text-xs font-mono"
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-white/10 flex justify-end">
                <button
                  type="button"
                  disabled={savingDelivery}
                  onClick={() => handleSaveDeliverySettings()}
                  className="px-8 py-3.5 rounded-2xl bg-[#D4AF37] hover:bg-[#c29d2b] text-black font-extrabold text-xs shadow-lg transition flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {savingDelivery ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      <span>Enregistrement...</span>
                    </>
                  ) : (
                    <>
                      <Save size={16} />
                      <span>Enregistrer les quartiers et tarifs de livraison</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        </main>
      </div>

      {/* MODAL AJOUT / ÉDITION DE PLAT (GÉRANT) */}
      {isProductModalOpen && isGerant && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#1E293B] rounded-3xl border border-white/15 max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 shadow-2xl">
            <div className="flex justify-between items-center">
              <h3 className="text-base font-extrabold text-white">
                {editingProduct ? 'Modifier la Pâtisserie' : 'Ajouter un Nouveau Plat'}
              </h3>
              <button
                onClick={() => setIsProductModalOpen(false)}
                className="p-1 rounded-lg text-gray-400 hover:text-white"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="space-y-4">
              <div>
                <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                  Nom du plat
                </label>
                <input
                  type="text"
                  required
                  value={productFormData.name}
                  onChange={(e) => setProductFormData({ ...productFormData, name: e.target.value })}
                  placeholder="ex: Fraisier Prestige"
                  className="w-full px-4 py-2.5 bg-[#0F172A] border border-gray-700 rounded-xl text-white text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                  Catégorie
                </label>
                <select
                  value={productFormData.category}
                  onChange={(e) => {
                    const nextCat = e.target.value;
                    if (/sal[eé]/i.test(nextCat) && compositionList.length === 0) {
                      setCompositionList([
                        { name: 'Mini pizza', count: 20 },
                        { name: 'Nem', count: 13 },
                        { name: 'Pastel', count: 11 }
                      ]);
                    } else if (/sucr[eé]/i.test(nextCat)) {
                      setCompositionList([
                        { name: 'Mini brownies', count: 20 },
                        { name: 'Mini cake', count: 13 },
                        { name: 'Choux à la crème', count: 11 }
                      ]);
                    } else if (/sal[eé]/i.test(nextCat)) {
                      setCompositionList([
                        { name: 'Mini pizza', count: 20 },
                        { name: 'Nem', count: 13 },
                        { name: 'Pastel', count: 11 }
                      ]);
                    }
                    setProductFormData({
                      ...productFormData,
                      category: nextCat
                    });
                  }}
                  className="w-full px-3 py-2.5 bg-[#0F172A] border border-gray-700 rounded-xl text-white text-xs"
                >
                  {Array.from(new Set([...productCategories.map(c => c.name), productFormData.category].filter(Boolean))).map(catName => (
                    <option key={catName} value={catName}>
                      {catName}
                    </option>
                  ))}
                </select>
              </div>

              {/* Prix de base (sans Quantité en stock) */}
              <div>
                <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                  {/paquet/i.test(productFormData.category || '')
                    ? 'Prix du paquet minimum (FCFA)'
                    : /g[aâ]teau/i.test(productFormData.category || '')
                      ? 'Prix de départ — 6 parts (FCFA)'
                      : 'Prix du plat / coffret (FCFA)'}
                </label>
                <input
                  type="number"
                  min="1"
                  required
                  value={productFormData.price}
                  onChange={(e) => setProductFormData({ ...productFormData, price: Number(e.target.value) })}
                  className="w-full px-3.5 py-2.5 bg-[#0F172A] border border-gray-700 rounded-xl text-white text-xs"
                />
              </div>

              {/* Configurateur de mélange précis (Douceurs salées & Douceurs sucrées) */}
              {/sal[eé]|sucr[eé]/i.test(productFormData.category || '') && (
                <div className="p-3.5 rounded-2xl bg-black/40 border border-emerald-500/30 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <label className="block text-[11px] font-bold text-emerald-300 uppercase tracking-wider">
                        Composition du mélange (nombre précis de pièces)
                      </label>
                      <p className="text-[10px] text-gray-400">
                        {/sal[eé]/i.test(productFormData.category || '')
                          ? 'Ex : 20 mini pizza, 13 nem et 11 pastel'
                          : 'Ex : 20 mini brownies, 13 mini cake et 11 choux à la crème'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleAddCompositionRow}
                      className="px-2.5 py-1 rounded-lg bg-emerald-600/30 hover:bg-emerald-600/50 text-emerald-200 border border-emerald-500/40 text-[11px] font-bold cursor-pointer transition shrink-0"
                    >
                      + Ajouter une pièce
                    </button>
                  </div>

                  <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                    {compositionList.map((cRow, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <div className="flex items-center gap-1.5 w-28 shrink-0">
                          <input
                            type="number"
                            min="1"
                            value={cRow.count}
                            onChange={(e) => handleUpdateComposition(idx, 'count', Number(e.target.value))}
                            className="w-full px-2.5 py-1.5 bg-[#0F172A] border border-gray-700 rounded-lg text-emerald-300 font-bold text-xs text-center"
                          />
                          <span className="text-[10px] text-gray-400">pcs</span>
                        </div>
                        <input
                          type="text"
                          value={cRow.name}
                          onChange={(e) => handleUpdateComposition(idx, 'name', e.target.value)}
                          placeholder="Nom de la douceur (ex: Mini pizza, Nem, Pastel...)"
                          className="flex-1 px-3 py-1.5 bg-[#0F172A] border border-gray-700 rounded-lg text-white text-xs"
                        />
                        {compositionList.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveComposition(idx)}
                            className="p-1.5 text-rose-400 hover:text-rose-300 hover:bg-rose-900/30 rounded cursor-pointer transition"
                            title="Retirer cette douceur"
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Configurateur de Paquet (Douceur unique avec nombre minimal de pièces + possibilité d'augmenter) */}
              {/paquet/i.test(productFormData.category || '') && (
                <div className="p-3.5 rounded-2xl bg-black/40 border border-amber-500/30 space-y-2">
                  <label className="block text-[11px] font-bold text-amber-300 uppercase tracking-wider">
                    Nombre minimal de pièces (Paquet de douceur unique)
                  </label>
                  <p className="text-[10px] text-gray-400">
                    Le client pourra commander à partir de ce minimum et augmenter le nombre de pièces (ex : minimum 20 mini pizzas, possibilité d'augmenter à 41 pièces...).
                  </p>
                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="number"
                      min="1"
                      value={productFormData.min_pieces}
                      onChange={(e) => setProductFormData({ ...productFormData, min_pieces: Math.max(1, Number(e.target.value) || 1) })}
                      className="w-32 px-3 py-2 bg-[#0F172A] border border-amber-500/40 rounded-xl text-amber-300 font-extrabold text-xs"
                    />
                    <span className="text-xs text-gray-300 font-semibold">pièces minimum</span>
                  </div>
                </div>
              )}

              {/* Configurateur de tarifs multi-parts (Gâteaux : 6, 8, 10, 12, 15, 20 et + de 20 parts) */}
              {(productFormData.category === 'Gâteaux' || productFormData.category?.includes('Gât')) && (
                <div className="p-3.5 rounded-2xl bg-black/40 border border-purple-500/30 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <label className="block text-[11px] font-bold text-purple-300 uppercase tracking-wider">
                        Parts du gâteau et prix selon les parts
                      </label>
                      <p className="text-[10px] text-gray-400">
                        Par défaut : 6, 8, 10, 12, 15, 20 et Et plus... Le prix varie selon le gâteau.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleAddPortionRow}
                      className="px-2.5 py-1 rounded-lg bg-purple-600/30 hover:bg-purple-600/50 text-purple-200 border border-purple-500/40 text-[11px] font-bold cursor-pointer transition shrink-0"
                    >
                      + Ajouter une part
                    </button>
                  </div>

                  <div>
                    <select
                      defaultValue=""
                      onChange={(e) => {
                        if (e.target.value) {
                          applyOfficialCakePreset(e.target.value);
                        }
                      }}
                      className="w-full px-3 py-1.5 bg-[#0F172A] border border-purple-500/40 rounded-lg text-purple-200 text-xs font-semibold"
                    >
                      <option value="">— Pré-remplir avec une grille tarifaire officielle —</option>
                      <option value="arzanier_orsia">Anniversaire : Arzanier (moringa-bissap) ou Orsia (riz-teedo) (10.500F → 33.000F)</option>
                      <option value="moka_chocolat">Anniversaire : Les mokas Vanille chocolat (8.500F → 26.000F)</option>
                      <option value="moka_fraise">Anniversaire : Les mokas Vanille fraise / fruits rouges (9.000F → 27.000F)</option>
                      <option value="foret">Anniversaire : Forêt noire, forêt blanche (10.500F → 32.000F)</option>
                      <option value="infini_fraisier">Anniversaire : Infini chocolat ou fraisiers (10.500F → 36.000F)</option>
                      <option value="gateau_glace">Anniversaire : Gâteau glacé (11.000F → 34.000F)</option>
                      <option value="mariage_pieces_montees">Mariage : Pièces montées 2 à 5 étages (30.000F → 200.000F)</option>
                    </select>
                  </div>

                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {portionsList.map((pRow, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={pRow.label}
                          onChange={(e) => handleUpdatePortion(idx, 'label', e.target.value)}
                          placeholder="ex: 6 parts"
                          className="w-1/2 px-3 py-1.5 bg-[#0F172A] border border-gray-700 rounded-lg text-white text-xs"
                        />
                        <div className="flex items-center gap-1.5 w-1/2">
                          <input
                            type="number"
                            step="1"
                            min="1"
                            value={pRow.price}
                            onChange={(e) => handleUpdatePortion(idx, 'price', Number(e.target.value))}
                            className="w-full px-3 py-1.5 bg-[#0F172A] border border-gray-700 rounded-lg text-white text-xs"
                          />
                          <span className="text-[10px] text-gray-400">FCFA</span>
                          {portionsList.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemovePortion(idx)}
                              className="p-1.5 text-rose-400 hover:text-rose-300 hover:bg-rose-900/30 rounded cursor-pointer transition"
                              title="Supprimer ce palier"
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={productFormData.description}
                  onChange={(e) => setProductFormData({ ...productFormData, description: e.target.value })}
                  placeholder="Ingrédients nobles, préparation artisanale..."
                  className="w-full px-4 py-2.5 bg-[#0F172A] border border-gray-700 rounded-xl text-white text-xs"
                />
              </div>

              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                      Images du produit ({productFormData.images.length}) — plusieurs photos possibles
                    </label>
                    {cloudinaryReady !== null && (
                      <span className={`text-[10px] font-bold ${cloudinaryReady ? 'text-emerald-400' : 'text-amber-300'}`}>
                        {cloudinaryReady
                          ? '● Cloudinary CDN actif (upload direct sans charger le serveur)'
                          : '● Mode compression locale (ajoutez vos clés Cloudinary dans .env pour le CDN)'}
                      </span>
                    )}
                  </div>
                  <label className={`inline-flex items-center gap-2 px-3.5 py-2 bg-purple-600/25 hover:bg-purple-600/40 border border-purple-400/40 text-purple-200 text-xs font-bold cursor-pointer transition ${uploadingProductImages ? 'opacity-60 pointer-events-none' : ''}`}>
                    {uploadingProductImages ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                    <span>{uploadingProductImages ? 'Envoi en cours...' : 'Ajouter des images (appareil)'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      disabled={uploadingProductImages}
                      onChange={handleProductImagesUpload}
                      className="hidden"
                    />
                  </label>
                </div>

                {productFormData.images.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 bg-white/5 p-2.5 border border-white/10">
                    {productFormData.images.map((imgUrl, idx) => (
                      <div
                        key={`${idx}-${imgUrl.slice(0, 24)}`}
                        className={`relative border overflow-hidden bg-[#0F172A] ${
                          idx === 0 ? 'border-[#D4AF37]' : 'border-white/15'
                        }`}
                      >
                        <img
                          src={imgUrl}
                          alt={`Aperçu ${idx + 1}`}
                          className="w-full h-24 object-cover"
                        />
                        {idx === 0 ? (
                          <span className="absolute top-1 left-1 px-1.5 py-0.5 bg-[#D4AF37] text-black text-[9px] font-black uppercase">
                            Principale
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleSetMainProductImage(idx)}
                            title="Définir comme image principale"
                            className="absolute top-1 left-1 px-1.5 py-0.5 bg-black/75 hover:bg-[#D4AF37] text-white hover:text-black text-[9px] font-bold flex items-center gap-0.5 transition cursor-pointer"
                          >
                            <Star size={10} />
                            <span>Principale</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleRemoveProductImage(idx)}
                          className="absolute top-1 right-1 p-1 bg-black/75 hover:bg-rose-600 text-white transition cursor-pointer"
                          title="Retirer cette image"
                        >
                          <X size={12} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={imageUrlInput}
                    onChange={(e) => setImageUrlInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddProductImageUrl();
                      }
                    }}
                    placeholder="Ou coller une URL d'image (https://... ou /products/...)"
                    className="flex-1 px-4 py-2 bg-[#0F172A] border border-gray-700 text-white text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleAddProductImageUrl}
                    disabled={!imageUrlInput.trim()}
                    className="px-3.5 py-2 bg-white/10 hover:bg-white/20 text-white text-xs font-bold border border-white/15 disabled:opacity-40 cursor-pointer shrink-0"
                  >
                    + Ajouter URL
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="availCheck"
                  checked={productFormData.is_available}
                  onChange={(e) => setProductFormData({ ...productFormData, is_available: e.target.checked })}
                  className="rounded text-[#D4AF37] focus:ring-[#D4AF37]"
                />
                <label htmlFor="availCheck" className="text-xs text-gray-300 font-semibold cursor-pointer">
                  Activer immédiatement ce plat au catalogue
                </label>
              </div>

              {productModalError && (
                <div className="p-3 bg-rose-950/80 border border-rose-500 text-rose-200 text-xs font-bold flex items-center gap-2">
                  <AlertTriangle size={15} className="shrink-0" />
                  <span>{productModalError}</span>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-3 border-t border-white/10">
                <button
                  type="button"
                  disabled={savingProduct}
                  onClick={() => setIsProductModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-white/10 text-xs font-bold text-gray-300 hover:text-white cursor-pointer disabled:opacity-50"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={savingProduct || uploadingProductImages}
                  className="px-5 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#c29d2b] text-black text-xs font-extrabold shadow flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {savingProduct && <Loader2 size={14} className="animate-spin" />}
                  <span>
                    {uploadingProductImages
                      ? 'Envoi images...'
                      : savingProduct
                        ? 'Enregistrement...'
                        : 'Enregistrer'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
