import React, { useState, useEffect } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  Grid,
  ShoppingCart,
  Users,
  Settings,
  LogOut,
  Menu,
  X,
  ChevronRight,
  Tag,
  FileText,
  ExternalLink,
  ShieldCheck
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const AdminLayout = ({ children }) => {
  const [isSidebarOpen, setSidebarOpen] = useState(window.innerWidth >= 1024);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 1024);
  const navigate = useNavigate();
  const location = useLocation();

  let adminUser = {};
  try {
    adminUser = JSON.parse(localStorage.getItem('adminUser') || '{}') || {};
  } catch {
    adminUser = {};
  }

  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth < 1024;
      setIsMobile(mobile);
      setSidebarOpen(!mobile);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('adminToken');
    localStorage.removeItem('adminUser');
    navigate('/admin/login');
  };

  const menuItems = [
    { icon: LayoutDashboard, label: 'Dashboard', path: '/admin/dashboard' },
    { icon: Package, label: 'Products', path: '/admin/products' },
    { icon: Grid, label: 'Categories', path: '/admin/categories' },
    { icon: ShoppingCart, label: 'Orders', path: '/admin/orders' },
    { icon: Tag, label: 'Offer Wall', path: '/admin/offers' },
    { icon: FileText, label: 'Blog Articles', path: '/admin/blogs' },
    { icon: Users, label: 'Users', path: '/admin/users' },
    { icon: Settings, label: 'CMS & Settings', path: '/admin/settings' }
  ];

  const currentPage = menuItems.find((m) => m.path === location.pathname)?.label || 'Admin';
  const toggleSidebar = () => setSidebarOpen((prev) => !prev);

  return (
    <div className="min-h-screen bg-[#f4f7f5] flex font-display w-full overflow-hidden notranslate" translate="no">
      {/* Sidebar */}
      <AnimatePresence mode="wait">
        {(isSidebarOpen || !isMobile) && (
          <motion.aside
            initial={isMobile ? { x: -290 } : { width: isSidebarOpen ? 272 : 84 }}
            animate={isMobile ? { x: 0 } : { width: isSidebarOpen ? 272 : 84 }}
            exit={isMobile ? { x: -290 } : {}}
            transition={{ type: 'spring', damping: 28, stiffness: 240 }}
            className={`${
              isMobile ? 'fixed inset-y-0 left-0 w-68' : 'relative'
            } z-50 bg-linear-to-b from-[#0b1912] via-[#0e1f16] to-[#0a131c] text-white shadow-2xl overflow-hidden shrink-0 border-r border-white/5`}
          >
            <div className="h-full flex flex-col">
              {/* Brand Header */}
              <div className="h-20 px-5 flex items-center justify-between border-b border-white/10">
                <Link to="/admin/dashboard" className="flex items-center gap-3 overflow-hidden">
                  <div className="w-10 h-10 bg-linear-to-br from-primary to-secondary rounded-xl flex items-center justify-center font-heading! font-black text-lg text-white shadow-lg shadow-primary/30 shrink-0">
                    P
                  </div>
                  {(isSidebarOpen || isMobile) && (
                    <div className="leading-tight whitespace-nowrap">
                      <span className="font-heading! font-black text-lg tracking-tight text-white">
                        Pharma<span className="text-primary">Admin</span>
                      </span>
                      <p className="text-[10px] uppercase tracking-[0.2em] text-emerald-300/60 font-bold">
                        Control Center
                      </p>
                    </div>
                  )}
                </Link>
                {isMobile && (
                  <button
                    onClick={toggleSidebar}
                    className="p-2 hover:bg-white/10 rounded-xl text-gray-400 hover:text-white transition-colors cursor-pointer"
                  >
                    <X size={20} />
                  </button>
                )}
              </div>

              {/* Navigation */}
              <nav className="flex-1 px-3 py-5 space-y-1.5 overflow-y-auto admin-scrollbar">
                {menuItems.map((item) => {
                  const isActive = location.pathname === item.path;
                  return (
                    <Link
                      key={item.path}
                      to={item.path}
                      onClick={() => isMobile && setSidebarOpen(false)}
                      title={!isSidebarOpen && !isMobile ? item.label : undefined}
                      className={`relative flex items-center gap-3.5 px-3.5 py-3 rounded-2xl transition-all group cursor-pointer ${
                        isActive
                          ? 'text-white'
                          : 'text-gray-400 hover:bg-white/5 hover:text-white'
                      }`}
                    >
                      {isActive && (
                        <motion.div
                          layoutId="adminActiveNav"
                          transition={{ type: 'spring', stiffness: 320, damping: 28 }}
                          className="absolute inset-0 bg-linear-to-r from-primary to-secondary rounded-2xl shadow-lg shadow-primary/25"
                        />
                      )}
                      <item.icon size={20} className="relative z-10 shrink-0" />
                      {(isSidebarOpen || isMobile) && (
                        <span className="relative z-10 text-sm font-semibold whitespace-nowrap">{item.label}</span>
                      )}
                      {isActive && (isSidebarOpen || isMobile) && (
                        <ChevronRight size={16} className="relative z-10 ml-auto opacity-80" />
                      )}
                    </Link>
                  );
                })}
              </nav>

              {/* Footer Sign Out */}
              <div className="p-3 border-t border-white/10 space-y-2">
                <a
                  href="/#/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full flex items-center gap-3.5 px-3.5 py-2.5 text-gray-400 hover:bg-white/5 hover:text-primary rounded-2xl transition-all text-sm font-semibold"
                >
                  <ExternalLink size={18} className="shrink-0" />
                  {(isSidebarOpen || isMobile) && <span>Live Storefront</span>}
                </a>
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center gap-3.5 px-3.5 py-2.5 text-gray-400 hover:bg-red-500/15 hover:text-red-400 rounded-2xl transition-all cursor-pointer text-sm font-semibold"
                >
                  <LogOut size={18} className="shrink-0" />
                  {(isSidebarOpen || isMobile) && <span>Sign Out</span>}
                </button>
              </div>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">
        {/* Topbar */}
        <header className="h-20 bg-white/85 backdrop-blur-md border-b border-gray-200/70 px-4 sm:px-6 lg:px-8 flex items-center justify-between shrink-0 z-20">
          <div className="flex items-center gap-3 sm:gap-4">
            <button
              onClick={toggleSidebar}
              className="p-2.5 hover:bg-gray-100 rounded-xl text-gray-600 transition-colors cursor-pointer"
              aria-label="Toggle Sidebar"
            >
              <Menu size={22} />
            </button>
            <div>
              <h2 className="text-base sm:text-lg font-heading! font-black text-gray-900 tracking-tight uppercase">
                {currentPage}
              </h2>
              <p className="text-[11px] text-gray-400 hidden sm:block">
                Storefront &amp; Operations Management
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 sm:gap-4">
            <a
              href="/#/"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden md:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-600 hover:border-primary hover:text-primary transition-colors"
            >
              View Site <ExternalLink size={13} />
            </a>

            <div className="flex items-center gap-3 pl-2 sm:border-l border-gray-200">
              <div className="text-right hidden sm:block">
                <p className="text-sm font-bold text-gray-900 leading-tight">
                  {adminUser.firstName || 'System'} {adminUser.lastName || 'Admin'}
                </p>
                <p className="text-[10px] font-bold uppercase tracking-wider text-primary flex items-center justify-end gap-1">
                  <ShieldCheck size={11} /> Super Admin
                </p>
              </div>
              <div className="w-10 h-10 bg-linear-to-br from-primary/20 to-secondary/20 text-secondary rounded-2xl flex items-center justify-center font-heading! font-black border border-primary/30">
                {adminUser.firstName?.[0] || 'A'}
              </div>
            </div>
          </div>
        </header>

        {/* Animated Page Outlet */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 admin-scrollbar">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            className="max-w-7xl mx-auto"
          >
            {children}
          </motion.div>
        </main>
      </div>

      {/* Mobile Overlay */}
      <AnimatePresence>
        {isMobile && isSidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/55 backdrop-blur-sm z-40"
            onClick={() => setSidebarOpen(false)}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

export default AdminLayout;
