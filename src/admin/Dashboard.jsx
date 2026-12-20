import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Link } from 'react-router-dom';
import {
  Users,
  ShoppingCart,
  Package,
  DollarSign,
  ArrowUpRight,
  Tag,
  FileText,
  Settings,
  Grid
} from 'lucide-react';
import { motion } from 'framer-motion';

const Dashboard = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const token = localStorage.getItem('adminToken');
        const response = await axios.get('/api/admin/stats', {
          headers: { Authorization: `Bearer ${token}` }
        });
        setData(response.data);
      } catch (err) {
        console.error('Error fetching stats:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchStats();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-28">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
      </div>
    );
  }

  const statsCards = [
    {
      label: 'Total Revenue',
      value: `$${(data?.stats?.totalRevenue || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      icon: DollarSign,
      gradient: 'from-primary to-secondary',
      tag: 'USD Base'
    },
    {
      label: 'Total Orders',
      value: data?.stats?.totalOrders || 0,
      icon: ShoppingCart,
      gradient: 'from-emerald-600 to-teal-700',
      tag: 'All Time'
    },
    {
      label: 'Active Products',
      value: data?.stats?.totalProducts || 0,
      icon: Package,
      gradient: 'from-slate-800 to-slate-900',
      tag: `${data?.stats?.totalCategories || 0} Categories`
    },
    {
      label: 'Registered Users',
      value: data?.stats?.totalUsers || 0,
      icon: Users,
      gradient: 'from-amber-500 to-orange-600',
      tag: 'Customers & Admins'
    }
  ];

  const quickLinks = [
    { label: 'Manage Offers', desc: 'Home Offer Wall & codes', to: '/admin/offers', icon: Tag },
    { label: 'Manage Blogs', desc: 'SEO articles & insights', to: '/admin/blogs', icon: FileText },
    { label: 'Add Products', desc: 'Inventory & packages', to: '/admin/products', icon: Package },
    { label: 'CMS & Currencies', desc: 'Banners, SEO & rates', to: '/admin/settings', icon: Settings }
  ];

  return (
    <div className="space-y-8">
      {/* Welcome Banner */}
      <div className="rounded-3xl bg-linear-to-r from-[#0b1912] via-[#122b1e] to-[#0f172a] text-white p-6 sm:p-8 shadow-xl relative overflow-hidden">
        <div className="absolute -right-12 -top-12 w-56 h-56 rounded-full bg-primary/20 blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="inline-block px-3 py-1 rounded-full bg-primary/20 text-primary text-[10px] font-black uppercase tracking-widest mb-2">
              Live Store Overview
            </span>
            <h1 className="text-2xl sm:text-3xl font-heading! font-black tracking-tight">
              Welcome back to PharmaAdmin
            </h1>
            <p className="text-sm text-gray-300 mt-1">
              Monitor orders, catalog performance, offers, international SEO, and currency rates in one place.
            </p>
          </div>
          <Link
            to="/admin/settings"
            className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-primary hover:bg-primary-hover text-white text-xs font-black uppercase tracking-wider shadow-lg shadow-primary/30 transition-all self-start sm:self-auto shrink-0"
          >
            Open CMS <ArrowUpRight size={15} />
          </Link>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {statsCards.map((card, index) => (
          <motion.div
            key={card.label}
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.07 }}
            whileHover={{ y: -4 }}
            className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100 hover:shadow-xl transition-all"
          >
            <div className="flex items-start justify-between">
              <div className={`p-3 rounded-2xl bg-linear-to-br ${card.gradient} text-white shadow-lg`}>
                <card.icon size={22} />
              </div>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-gray-100 text-gray-600">
                {card.tag}
              </span>
            </div>
            <div className="mt-5">
              <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">{card.label}</p>
              <h3 className="text-2xl sm:text-3xl font-heading! font-black text-gray-900 mt-1">{card.value}</h3>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Quick Actions + Recent Orders */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="p-6 border-b border-gray-100 flex items-center justify-between">
            <h2 className="text-lg font-heading! font-bold text-gray-900">Recent Orders</h2>
            <Link to="/admin/orders" className="text-primary text-xs font-black uppercase tracking-wider hover:underline">
              View All →
            </Link>
          </div>

          {/* Desktop Table */}
          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-gray-50/70 text-gray-400 text-[10px] font-black uppercase tracking-wider">
                  <th className="px-6 py-3.5">Order ID</th>
                  <th className="px-6 py-3.5">Customer</th>
                  <th className="px-6 py-3.5">Total</th>
                  <th className="px-6 py-3.5">Status</th>
                  <th className="px-6 py-3.5">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {(data?.recentOrders || []).length === 0 ? (
                  <tr>
                    <td colSpan="5" className="px-6 py-10 text-center text-sm text-gray-400">
                      No orders placed yet.
                    </td>
                  </tr>
                ) : (
                  data.recentOrders.map((order) => (
                    <tr key={order._id} className="hover:bg-gray-50/70 transition-colors">
                      <td className="px-6 py-4">
                        <span className="font-mono text-xs font-bold text-gray-500">
                          #{order._id.slice(-6).toUpperCase()}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="font-bold text-sm text-gray-900">
                          {order.billingDetails?.firstName} {order.billingDetails?.lastName}
                        </div>
                        <div className="text-xs text-gray-400">{order.billingDetails?.email}</div>
                      </td>
                      <td className="px-6 py-4 font-bold text-sm text-gray-900">
                        ${Number(order.totalAmount || 0).toFixed(2)}
                      </td>
                      <td className="px-6 py-4">
                        <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase ${
                          order.status === 'Completed' || order.status === 'Delivered'
                            ? 'bg-emerald-50 text-emerald-700'
                            : order.status === 'Cancelled'
                              ? 'bg-red-50 text-red-600'
                              : 'bg-amber-50 text-amber-700'
                        }`}>
                          {order.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-xs text-gray-500">
                        {new Date(order.createdAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Mobile Card List */}
          <div className="sm:hidden divide-y divide-gray-100">
            {(data?.recentOrders || []).map((order) => (
              <div key={order._id} className="p-4 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-mono font-bold text-gray-400">#{order._id.slice(-6).toUpperCase()}</p>
                  <p className="text-sm font-bold text-gray-900">
                    {order.billingDetails?.firstName} {order.billingDetails?.lastName}
                  </p>
                  <p className="text-xs text-gray-400">{new Date(order.createdAt).toLocaleDateString()}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-black text-gray-900">${Number(order.totalAmount || 0).toFixed(2)}</p>
                  <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-gray-100 text-gray-700">
                    {order.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Quick Navigation */}
        <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-6 space-y-4">
          <h2 className="text-lg font-heading! font-bold text-gray-900">Quick Actions</h2>
          <div className="space-y-3">
            {quickLinks.map((q) => (
              <Link
                key={q.to}
                to={q.to}
                className="flex items-center gap-3.5 p-3.5 rounded-2xl border border-gray-100 hover:border-primary/40 hover:bg-primary/5 transition-all group"
              >
                <div className="w-10 h-10 rounded-xl bg-gray-50 group-hover:bg-primary group-hover:text-white text-gray-600 flex items-center justify-center transition-colors shrink-0">
                  <q.icon size={18} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-gray-900">{q.label}</p>
                  <p className="text-xs text-gray-400 truncate">{q.desc}</p>
                </div>
                <ArrowUpRight size={16} className="text-gray-300 group-hover:text-primary transition-colors" />
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
