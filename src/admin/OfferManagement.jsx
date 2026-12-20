import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Plus, Edit2, Trash2, X, Loader2, Tag, Sparkles, CheckCircle2, EyeOff } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const emptyForm = {
  title: '',
  subtitle: '',
  code: '',
  discountText: '',
  badgeText: 'LIMITED OFFER',
  link: '/shop',
  image: '',
  accentColor: '#7CB342',
  validUntil: '',
  priority: 0,
  isActive: true
};

const OfferManagement = () => {
  const [offers, setOffers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingOffer, setEditingOffer] = useState(null);
  const [formData, setFormData] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const token = localStorage.getItem('adminToken');
  const apiUrl = import.meta.env.VITE_API_URL || '/api';

  const fetchOffers = async () => {
    try {
      const res = await axios.get(`${apiUrl}/admin/offers`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setOffers(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOffers();
  }, []);

  const openModal = (offer = null) => {
    if (offer) {
      setEditingOffer(offer);
      setFormData({
        title: offer.title || '',
        subtitle: offer.subtitle || '',
        code: offer.code || '',
        discountText: offer.discountText || '',
        badgeText: offer.badgeText || 'LIMITED OFFER',
        link: offer.link || '/shop',
        image: offer.image || '',
        accentColor: offer.accentColor || '#7CB342',
        validUntil: offer.validUntil ? new Date(offer.validUntil).toISOString().split('T')[0] : '',
        priority: offer.priority ?? 0,
        isActive: offer.isActive !== false
      });
    } else {
      setEditingOffer(null);
      setFormData(emptyForm);
    }
    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...formData,
        priority: Number(formData.priority) || 0,
        validUntil: formData.validUntil ? new Date(formData.validUntil).toISOString() : null
      };
      if (editingOffer) {
        await axios.put(`${apiUrl}/admin/offers/${editingOffer._id}`, payload, {
          headers: { Authorization: `Bearer ${token}` }
        });
      } else {
        await axios.post(`${apiUrl}/admin/offers`, payload, {
          headers: { Authorization: `Bearer ${token}` }
        });
      }
      setIsModalOpen(false);
      fetchOffers();
    } catch (err) {
      alert(err.response?.data?.message || 'Error saving offer');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (offer) => {
    try {
      await axios.put(
        `${apiUrl}/admin/offers/${offer._id}`,
        { isActive: !offer.isActive },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      fetchOffers();
    } catch {
      alert('Failed to update offer status');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this offer?')) return;
    try {
      await axios.delete(`${apiUrl}/admin/offers/${id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      fetchOffers();
    } catch {
      alert('Error deleting offer');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading! font-black text-gray-900">Offer Wall Management</h1>
          <p className="text-sm text-gray-500">Manage homepage promotional offers, promo codes, and seasonal deals.</p>
        </div>
        <button
          onClick={() => openModal()}
          className="bg-linear-to-r from-primary to-secondary hover:opacity-95 text-white px-6 py-3 rounded-2xl font-black text-xs uppercase tracking-wider shadow-lg shadow-primary/25 transition-all flex items-center gap-2 cursor-pointer self-start"
        >
          <Plus size={18} /> Add Offer
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="animate-spin text-primary" size={36} />
        </div>
      ) : offers.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-slate-100">
          <Sparkles className="mx-auto text-slate-300 mb-3" size={40} />
          <p className="text-slate-500 font-medium">No offers yet. Create your first homepage offer!</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {offers.map((offer) => (
            <div key={offer._id} className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 flex flex-col justify-between relative overflow-hidden">
              <div className="absolute top-0 left-0 right-0 h-1.5" style={{ backgroundColor: offer.accentColor || '#7CB342' }} />
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="px-3 py-1 rounded-full text-[10px] font-bold uppercase text-white" style={{ backgroundColor: offer.accentColor || '#7CB342' }}>
                    {offer.badgeText || 'OFFER'}
                  </span>
                  <button
                    onClick={() => toggleActive(offer)}
                    className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase flex items-center gap-1 cursor-pointer ${
                      offer.isActive ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-100 text-slate-400'
                    }`}
                  >
                    {offer.isActive ? <CheckCircle2 size={12} /> : <EyeOff size={12} />}
                    {offer.isActive ? 'Active' : 'Hidden'}
                  </button>
                </div>
                <h3 className="text-lg font-bold text-slate-900 mb-1">{offer.title}</h3>
                <p className="text-2xl font-black text-blue-600 mb-2">{offer.discountText}</p>
                {offer.subtitle && <p className="text-xs text-slate-500 mb-4">{offer.subtitle}</p>}
              </div>

              <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-slate-700 bg-slate-50 px-3 py-1.5 rounded-lg">
                  <Tag size={12} className="text-blue-500" />
                  {offer.code || 'NO CODE'}
                </div>
                <div className="flex items-center gap-1">
                  <button onClick={() => openModal(offer)} className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg cursor-pointer">
                    <Edit2 size={16} />
                  </button>
                  <button onClick={() => handleDelete(offer._id)} className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg cursor-pointer">
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-100 flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setIsModalOpen(false)} className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" />
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto bg-white rounded-3xl shadow-2xl p-8">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-bold text-slate-900">{editingOffer ? 'Edit Offer' : 'Create Offer'}</h2>
                <button onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-slate-100 rounded-full text-slate-400 cursor-pointer"><X size={22} /></button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Offer Title</label>
                  <input type="text" required value={formData.title} onChange={(e) => setFormData({ ...formData, title: e.target.value })} className="w-full bg-slate-50 rounded-xl py-2.5 px-4 text-sm" placeholder="First Order Welcome Savings" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Discount Text</label>
                    <input type="text" required value={formData.discountText} onChange={(e) => setFormData({ ...formData, discountText: e.target.value })} className="w-full bg-slate-50 rounded-xl py-2.5 px-4 text-sm" placeholder="15% OFF" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Promo Code</label>
                    <input type="text" value={formData.code} onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })} className="w-full bg-slate-50 rounded-xl py-2.5 px-4 text-sm font-mono uppercase" placeholder="WELCOME15" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Badge Label</label>
                    <input type="text" value={formData.badgeText} onChange={(e) => setFormData({ ...formData, badgeText: e.target.value })} className="w-full bg-slate-50 rounded-xl py-2.5 px-4 text-sm" placeholder="USA & UK" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Accent Color</label>
                    <input type="color" value={formData.accentColor} onChange={(e) => setFormData({ ...formData, accentColor: e.target.value })} className="w-full h-10 bg-slate-50 rounded-xl p-1 cursor-pointer" />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Subtitle / Description</label>
                  <textarea rows="2" value={formData.subtitle} onChange={(e) => setFormData({ ...formData, subtitle: e.target.value })} className="w-full bg-slate-50 rounded-xl py-2.5 px-4 text-sm" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Target Link</label>
                    <input type="text" value={formData.link} onChange={(e) => setFormData({ ...formData, link: e.target.value })} className="w-full bg-slate-50 rounded-xl py-2.5 px-4 text-sm" placeholder="/shop" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Valid Until (Optional)</label>
                    <input type="date" value={formData.validUntil} onChange={(e) => setFormData({ ...formData, validUntil: e.target.value })} className="w-full bg-slate-50 rounded-xl py-2.5 px-4 text-sm" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4 items-center">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Priority (Higher = First)</label>
                    <input type="number" value={formData.priority} onChange={(e) => setFormData({ ...formData, priority: e.target.value })} className="w-full bg-slate-50 rounded-xl py-2.5 px-4 text-sm" />
                  </div>
                  <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 pt-4 cursor-pointer">
                    <input type="checkbox" checked={formData.isActive} onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })} className="w-4 h-4" />
                    Active on Home Page
                  </label>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Optional Banner Image URL</label>
                  <input type="text" value={formData.image} onChange={(e) => setFormData({ ...formData, image: e.target.value })} className="w-full bg-slate-50 rounded-xl py-2.5 px-4 text-sm" placeholder="https://..." />
                </div>

                <button type="submit" disabled={saving} className="w-full py-3.5 bg-linear-to-r from-primary to-secondary hover:opacity-95 text-white font-black text-xs uppercase tracking-wider rounded-2xl shadow-lg shadow-primary/25 cursor-pointer disabled:opacity-60">
                  {saving ? 'Saving...' : editingOffer ? 'Update Offer' : 'Create Offer'}
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default OfferManagement;
