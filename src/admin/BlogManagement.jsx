import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Plus, Edit2, Trash2, X, Loader2, FileText, Calendar, CheckCircle2, EyeOff } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const emptyBlog = {
  title: '',
  slug: '',
  category: 'Health',
  author: 'Editorial Team',
  image: '',
  excerpt: '',
  content: '',
  tags: '',
  isPublished: true
};

const BlogManagement = () => {
  const [blogs, setBlogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingBlog, setEditingBlog] = useState(null);
  const [formData, setFormData] = useState(emptyBlog);
  const [saving, setSaving] = useState(false);

  const token = localStorage.getItem('adminToken');
  const apiUrl = import.meta.env.VITE_API_URL || '/api';

  const fetchBlogs = async () => {
    try {
      const res = await axios.get(`${apiUrl}/admin/blogs`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setBlogs(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBlogs();
  }, []);

  const openModal = (blog = null) => {
    if (blog) {
      setEditingBlog(blog);
      setFormData({
        title: blog.title || '',
        slug: blog.slug || '',
        category: blog.category || 'Health',
        author: blog.author || 'Editorial Team',
        image: blog.image || '',
        excerpt: blog.excerpt || '',
        content: blog.content || '',
        tags: Array.isArray(blog.tags) ? blog.tags.join(', ') : '',
        isPublished: blog.isPublished !== false
      });
    } else {
      setEditingBlog(null);
      setFormData(emptyBlog);
    }
    setIsModalOpen(true);
  };

  const handleTitleChange = (title) => {
    const slug = editingBlog
      ? formData.slug
      : title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    setFormData({ ...formData, title, slug });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...formData,
        tags: formData.tags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
      };
      if (editingBlog) {
        await axios.put(`${apiUrl}/admin/blogs/${editingBlog._id}`, payload, {
          headers: { Authorization: `Bearer ${token}` }
        });
      } else {
        await axios.post(`${apiUrl}/admin/blogs`, payload, {
          headers: { Authorization: `Bearer ${token}` }
        });
      }
      setIsModalOpen(false);
      fetchBlogs();
    } catch (err) {
      alert(err.response?.data?.message || 'Error saving blog post');
    } finally {
      setSaving(false);
    }
  };

  const togglePublish = async (blog) => {
    try {
      await axios.put(
        `${apiUrl}/admin/blogs/${blog._id}`,
        { isPublished: !blog.isPublished },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      fetchBlogs();
    } catch {
      alert('Error toggling publish state');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this blog post?')) return;
    try {
      await axios.delete(`${apiUrl}/admin/blogs/${id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      fetchBlogs();
    } catch {
      alert('Error deleting blog post');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading! font-black text-gray-900">Blog Management</h1>
          <p className="text-sm text-gray-500">Create, edit, and publish health articles for homepage and blog SEO.</p>
        </div>
        <button
          onClick={() => openModal()}
          className="bg-linear-to-r from-primary to-secondary hover:opacity-95 text-white px-6 py-3 rounded-2xl font-black text-xs uppercase tracking-wider shadow-lg shadow-primary/25 transition-all flex items-center gap-2 cursor-pointer self-start"
        >
          <Plus size={18} /> New Article
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="animate-spin text-primary" size={36} />
        </div>
      ) : blogs.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-slate-100">
          <FileText className="mx-auto text-slate-300 mb-3" size={40} />
          <p className="text-slate-500 font-medium">No blog articles yet.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {blogs.map((blog) => (
            <div key={blog._id} className="bg-white rounded-3xl overflow-hidden shadow-sm border border-slate-100 flex flex-col justify-between">
              <div>
                <div className="h-44 bg-slate-100 relative overflow-hidden">
                  {blog.image ? (
                    <img src={blog.image} alt={blog.title} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-slate-300"><FileText size={36} /></div>
                  )}
                  <span className="absolute top-3 left-3 px-2.5 py-1 bg-white/90 rounded-lg text-[10px] font-bold uppercase text-blue-600">
                    {blog.category}
                  </span>
                  <button
                    onClick={() => togglePublish(blog)}
                    className={`absolute top-3 right-3 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase flex items-center gap-1 cursor-pointer ${
                      blog.isPublished ? 'bg-emerald-500 text-white' : 'bg-slate-800/80 text-white'
                    }`}
                  >
                    {blog.isPublished ? <CheckCircle2 size={12} /> : <EyeOff size={12} />}
                    {blog.isPublished ? 'Published' : 'Draft'}
                  </button>
                </div>
                <div className="p-5">
                  <h3 className="font-bold text-slate-900 line-clamp-2 mb-2">{blog.title}</h3>
                  <p className="text-xs text-slate-500 line-clamp-2">{blog.excerpt}</p>
                </div>
              </div>
              <div className="px-5 py-3.5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-400">
                <span className="flex items-center gap-1">
                  <Calendar size={12} />
                  {blog.publishedAt ? new Date(blog.publishedAt).toLocaleDateString() : 'Draft'}
                </span>
                <div className="flex items-center gap-1">
                  <button onClick={() => openModal(blog)} className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg cursor-pointer"><Edit2 size={16} /></button>
                  <button onClick={() => handleDelete(blog._id)} className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg cursor-pointer"><Trash2 size={16} /></button>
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
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white rounded-3xl shadow-2xl p-8">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-bold text-slate-900">{editingBlog ? 'Edit Article' : 'Create Article'}</h2>
                <button onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-slate-100 rounded-full text-slate-400 cursor-pointer"><X size={22} /></button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Article Title</label>
                  <input type="text" required value={formData.title} onChange={(e) => handleTitleChange(e.target.value)} className="w-full bg-slate-50 rounded-xl py-2.5 px-4 text-sm" />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1">URL Slug</label>
                    <input type="text" required value={formData.slug} onChange={(e) => setFormData({ ...formData, slug: e.target.value })} className="w-full bg-slate-50 rounded-xl py-2.5 px-4 text-sm font-mono" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Category</label>
                    <input type="text" value={formData.category} onChange={(e) => setFormData({ ...formData, category: e.target.value })} className="w-full bg-slate-50 rounded-xl py-2.5 px-4 text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Author</label>
                    <input type="text" value={formData.author} onChange={(e) => setFormData({ ...formData, author: e.target.value })} className="w-full bg-slate-50 rounded-xl py-2.5 px-4 text-sm" />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Cover Image URL</label>
                  <input type="text" value={formData.image} onChange={(e) => setFormData({ ...formData, image: e.target.value })} className="w-full bg-slate-50 rounded-xl py-2.5 px-4 text-sm" placeholder="https://..." />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Short Excerpt</label>
                  <textarea rows="2" value={formData.excerpt} onChange={(e) => setFormData({ ...formData, excerpt: e.target.value })} className="w-full bg-slate-50 rounded-xl py-2.5 px-4 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Full Content</label>
                  <textarea rows="6" value={formData.content} onChange={(e) => setFormData({ ...formData, content: e.target.value })} className="w-full bg-slate-50 rounded-xl py-2.5 px-4 text-sm" />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1">SEO Tags (comma-separated)</label>
                    <input type="text" value={formData.tags} onChange={(e) => setFormData({ ...formData, tags: e.target.value })} className="w-full bg-slate-50 rounded-xl py-2.5 px-4 text-sm" placeholder="usa, uk, sleep, anxiety" />
                  </div>
                  <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 pt-4 cursor-pointer">
                    <input type="checkbox" checked={formData.isPublished} onChange={(e) => setFormData({ ...formData, isPublished: e.target.checked })} className="w-4 h-4" />
                    Published
                  </label>
                </div>

                <button type="submit" disabled={saving} className="w-full py-3.5 bg-linear-to-r from-primary to-secondary hover:opacity-95 text-white font-black text-xs uppercase tracking-wider rounded-2xl shadow-lg shadow-primary/25 cursor-pointer disabled:opacity-60">
                  {saving ? 'Saving...' : editingBlog ? 'Update Article' : 'Publish Article'}
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default BlogManagement;
