import React, { useState, useEffect, Suspense, lazy } from 'react';
import axios from 'axios';
import { BrowserRouter as Router, Routes, Route, useSearchParams, Navigate, useLocation } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import SEO from './components/SEO';

import Header from './components/Header';
import ScrollToTop from './components/ScrollToTop';
import Home from './pages/Home';
import AnalyticsInjector from './components/AnalyticsInjector';
import { CompareProvider } from './context/CompareContext';
import { CartProvider } from './context/CartContext';
import { AuthProvider } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
import PageTranslator from './components/PageTranslator';

// Lazy-loaded chrome components (below fold / interactive overlays)
const Footer = lazy(() => import('./components/Footer'));
const CartDrawer = lazy(() => import('./components/CartDrawer'));
const FloatingActions = lazy(() => import('./components/FloatingActions'));
const ComparePanel = lazy(() => import('./components/ComparePanel'));

// Lazy-loaded Storefront & Admin routes for fast initial load (especially over tunnels/ngrok)
const Search = lazy(() => import('./pages/Search'));
const ProductDetails = lazy(() => import('./pages/ProductDetails'));
const NotFound = lazy(() => import('./pages/NotFound'));
const FAQ = lazy(() => import('./pages/FAQ'));
const Contact = lazy(() => import('./pages/Contact'));
const HowItWorks = lazy(() => import('./pages/HowItWorks'));
const About = lazy(() => import('./pages/About'));
const WhyShop = lazy(() => import('./pages/WhyShop'));
const SecurePayment = lazy(() => import('./pages/SecurePayment'));
const ProductCategory = lazy(() => import('./pages/ProductCategory'));
const ComparePage = lazy(() => import('./pages/Compare'));
const Shop = lazy(() => import('./home/Shop'));
const Cart = lazy(() => import('./pages/Cart'));
const Checkout = lazy(() => import('./pages/Checkout'));
const PrivacyPolicy = lazy(() => import('./pages/PrivacyPolicy'));
const AntispamPolicy = lazy(() => import('./pages/AntispamPolicy'));
const DeliveryPolicy = lazy(() => import('./pages/DeliveryPolicy'));
const TermsConditions = lazy(() => import('./pages/TermsConditions'));
const ReturnsRefunds = lazy(() => import('./pages/ReturnsRefunds'));
const OrderProcessing = lazy(() => import('./pages/OrderProcessing'));
const Blog = lazy(() => import('./pages/Blog'));
const ReferFriend = lazy(() => import('./pages/ReferFriend'));
const OrderReceived = lazy(() => import('./pages/OrderReceived'));

const AdminLogin = lazy(() => import('./admin/AdminLogin'));
const AdminLayout = lazy(() => import('./admin/AdminLayout'));
const Dashboard = lazy(() => import('./admin/Dashboard'));
const ProductManagement = lazy(() => import('./admin/ProductManagement'));
const CategoryManagement = lazy(() => import('./admin/CategoryManagement'));
const OrderManagement = lazy(() => import('./admin/OrderManagement'));
const UserManagement = lazy(() => import('./admin/UserManagement'));
const SettingsManagement = lazy(() => import('./admin/SettingsManagement'));
const OfferManagement = lazy(() => import('./admin/OfferManagement'));
const BlogManagement = lazy(() => import('./admin/BlogManagement'));

const API_URL = import.meta.env.VITE_API_URL || '/api';

const safeParseJSON = (raw, fallback) => {
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
};

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error('Application render error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 p-6 text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Something went wrong</h1>
          <p className="text-gray-600 mb-6">Please refresh the page or try again shortly.</p>
          <button
            onClick={() => window.location.reload()}
            className="px-6 py-2.5 bg-primary text-white rounded-lg font-semibold cursor-pointer"
          >
            Reload Page
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

// Component to decide whether to show Home or Search results on the root path
const RootRoute = ({ config, products, categories, offers, blogs, loading }) => {
  const [searchParams] = useSearchParams();
  const isSearch = searchParams.get('s');

  if (isSearch) {
    return <Search products={products} />;
  }
  return <Home config={config} products={products} categories={categories} offers={offers} blogs={blogs} loading={loading} />;
};

// Protected Route Component for Admin (verifies token against backend)
const AdminRoute = ({ children }) => {
  const token = localStorage.getItem('adminToken');
  const user = safeParseJSON(localStorage.getItem('adminUser'), {});
  const [status, setStatus] = useState(token && user?.isAdmin ? 'checking' : 'unauthorized');

  useEffect(() => {
    let active = true;
    if (!token || !user?.isAdmin) {
      setStatus('unauthorized');
      return;
    }

    axios.get(`${API_URL}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` }
    }).then((res) => {
      if (!active) return;
      if (res.data?.isAdmin) {
        localStorage.setItem('adminUser', JSON.stringify(res.data));
        setStatus('authorized');
      } else {
        localStorage.removeItem('adminToken');
        localStorage.removeItem('adminUser');
        setStatus('unauthorized');
      }
    }).catch(() => {
      if (!active) return;
      localStorage.removeItem('adminToken');
      localStorage.removeItem('adminUser');
      setStatus('unauthorized');
    });

    return () => { active = false; };
  }, [token]);

  if (status === 'checking') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (status === 'unauthorized') {
    return <Navigate to="/admin/login" replace />;
  }

  return <AdminLayout>{children}</AdminLayout>;
};

function App() {
  const [config, setConfig] = useState(null);
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [offers, setOffers] = useState([]);
  const [blogs, setBlogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [configRes, categoriesRes, productsRes, offersRes, blogsRes] = await Promise.allSettled([
          axios.get(`${API_URL}/config`),
          axios.get(`${API_URL}/categories`),
          axios.get(`${API_URL}/products`),
          axios.get(`${API_URL}/offers`),
          axios.get(`${API_URL}/blogs`)
        ]);
        if (configRes.status === 'fulfilled' && configRes.value.data && typeof configRes.value.data === 'object') {
          setConfig(configRes.value.data);
        }
        if (categoriesRes.status === 'fulfilled' && Array.isArray(categoriesRes.value.data)) {
          setCategories(categoriesRes.value.data);
        }
        if (productsRes.status === 'fulfilled' && Array.isArray(productsRes.value.data)) {
          setProducts(productsRes.value.data);
        }
        if (offersRes.status === 'fulfilled' && Array.isArray(offersRes.value.data)) {
          setOffers(offersRes.value.data);
        }
        if (blogsRes.status === 'fulfilled' && Array.isArray(blogsRes.value.data)) {
          setBlogs(blogsRes.value.data);
        }
      } catch (error) {
        console.error('Error fetching data:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  return (
    <ErrorBoundary>
      <HelmetProvider>
        <AuthProvider>
          <CartProvider>
            <CompareProvider>
              <Router>
                <AppWithLocale config={config} categories={categories} products={products} offers={offers} blogs={blogs} dataLoading={loading} />
              </Router>
            </CompareProvider>
          </CartProvider>
        </AuthProvider>
      </HelmetProvider>
    </ErrorBoundary>
  );
}

function AppWithLocale({ config, categories, products, offers, blogs, dataLoading }) {
  const { pathname } = useLocation();
  const isAdminRoute = pathname.startsWith('/admin');

  return (
    <LanguageProvider config={config} isAdminRoute={isAdminRoute}>
      <PageTranslator isAdminRoute={isAdminRoute} />
      <AppContent config={config} categories={categories} products={products} offers={offers} blogs={blogs} dataLoading={dataLoading} />
    </LanguageProvider>
  );
}

function AppContent({ config, categories, products, offers, blogs, dataLoading }) {
  const { pathname } = useLocation();
  const isAdminRoute = pathname.startsWith('/admin');

  return (
    <div className="flex flex-col min-h-screen">
      <ScrollToTop />
      <SEO config={config} />
      <AnalyticsInjector config={config} isAdminRoute={isAdminRoute} />
      
      {!isAdminRoute && <Header config={config} categories={categories} products={products} />}
      
      <main className={isAdminRoute ? "h-screen" : "grow"}>
        <Suspense fallback={null}>
          <Routes>
          <Route path="/" element={<RootRoute config={config} products={products} categories={categories} offers={offers} blogs={blogs} loading={dataLoading} />} />
          <Route path="/shop" element={<Shop config={config} products={products} categories={categories} />} />
          <Route path="/shop/:slug" element={<ProductDetails products={products} config={config} />} />
          <Route path="/product-category/:slug" element={<ProductCategory products={products} categories={categories} config={config} />} />
          <Route path="/compare" element={<ComparePage config={config} />} />
          <Route path="/cart" element={<Cart config={config} />} />
          <Route path="/checkout" element={<Checkout config={config} />} />
          <Route path="/faq" element={<FAQ config={config} />} />
          <Route path="/contact-us" element={<Contact config={config} />} />
          <Route path="/how-it-works" element={<HowItWorks config={config} />} />
          <Route path="/about" element={<About config={config} />} />
          <Route path="/why-shop-with-us" element={<WhyShop config={config} />} />
          <Route path="/safe-payment" element={<SecurePayment config={config} />} />
          <Route path="/privacy-policy" element={<PrivacyPolicy config={config} />} />
          <Route path="/antispam-policy" element={<AntispamPolicy config={config} />} />
          <Route path="/delivery-policy" element={<DeliveryPolicy config={config} />} />
          <Route path="/terms-conditions" element={<TermsConditions config={config} />} />
          <Route path="/refund-returns-policy" element={<ReturnsRefunds config={config} />} />
          <Route path="/order-processing" element={<OrderProcessing config={config} />} />
          <Route path="/blog" element={<Blog config={config} blogs={blogs} />} />
          <Route path="/refer-a-friend" element={<ReferFriend config={config} />} />
          <Route path="/order-received" element={<OrderReceived config={config} />} />
          
          {/* Admin Routes */}
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route path="/admin/dashboard" element={<AdminRoute><Dashboard /></AdminRoute>} />
          <Route path="/admin/products" element={<AdminRoute><ProductManagement /></AdminRoute>} />
          <Route path="/admin/categories" element={<AdminRoute><CategoryManagement /></AdminRoute>} />
          <Route path="/admin/orders" element={<AdminRoute><OrderManagement /></AdminRoute>} />
          <Route path="/admin/offers" element={<AdminRoute><OfferManagement /></AdminRoute>} />
          <Route path="/admin/blogs" element={<AdminRoute><BlogManagement /></AdminRoute>} />
          <Route path="/admin/users" element={<AdminRoute><UserManagement /></AdminRoute>} />
          <Route path="/admin/settings" element={<AdminRoute><SettingsManagement /></AdminRoute>} />

            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </main>

      {!isAdminRoute && (
        <Suspense fallback={null}>
          <CartDrawer />
          <ComparePanel />
          <Footer config={config} products={products} />
          <FloatingActions config={config} />
        </Suspense>
      )}
    </div>
  );
}

export default App;
