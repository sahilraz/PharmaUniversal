import React, { useState, useMemo, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronRight, Calendar, User, ArrowRight, X } from 'lucide-react';
import SEO from '../components/SEO';

const fallbackPosts = [
  {
    _id: 'default-1',
    slug: 'how-quickly-does-anxiety-medicine-work',
    title: 'HOW QUICKLY DOES ANXIETY MEDICINE WORK?',
    excerpt: 'Take Responsibility For Your Life: Protect Your Health And Inner Peace If you are thinking that someone else will come and solve your anxiety issues, you are wrong...',
    content: 'Anxiety treatments vary in how rapidly they take effect depending on their pharmacological class and individual metabolism. Fast-acting options may bring noticeable calm within 30 to 60 minutes, while maintenance therapies build steady support over 2 to 4 weeks. Always consult a licensed healthcare provider before adjusting your schedule.',
    image: 'https://pharmauniversal.com/wp-content/uploads/2024/02/How-Quickly-Does-Anxiety-Medicine-Work.jpg',
    author: 'Jane Doe',
    publishedAt: '2026-02-13',
    category: 'Anxiety'
  },
  {
    _id: 'default-2',
    slug: 'zopiclone-for-sleep-mechanism-benefits-drawbacks',
    title: 'ZOPICLONE FOR SLEEP: MECHANISM, BENEFITS & DRAWBACKS',
    excerpt: 'Compared to benzodiazepines, which can be extremely addictive and frequently result in dependence, zopiclone medication is safer. The mechanism of action is designed...',
    content: 'Zopiclone targets GABA receptors in the central nervous system to help reduce sleep onset latency and minimize nighttime awakenings. Short-term use combined with healthy sleep hygiene delivers the best outcomes for insomnia management across adult patients.',
    image: 'https://pharmauniversal.com/wp-content/uploads/2024/01/Zopiclone-For-Sleep-Mechanism-Benefits-Drawbacks.jpg',
    author: 'Jane Doe',
    publishedAt: '2026-01-20',
    category: 'Sleep'
  },
  {
    _id: 'default-3',
    slug: 'social-anxiety-after-covid-era-causes-best-new-treatments',
    title: 'SOCIAL ANXIETY AFTER COVID ERA: CAUSES & BEST NEW TREATMENTS',
    excerpt: 'Even though everyone wanted to return to "normal" life after COVID, re-entry was not simple. Many people were feeling overwhelmed by the sudden return to social gatherings...',
    content: 'Extended isolation reshaped everyday social comfort for millions across the US, UK, and Europe. Combining structured cognitive strategies with targeted therapeutic support has helped many patients rebuild social ease safely and sustainably.',
    image: 'https://pharmauniversal.com/wp-content/uploads/2023/12/Social-Anxiety-After-Covid-Era.jpg',
    author: 'Jane Doe',
    publishedAt: '2025-12-13',
    category: 'Mental Health'
  }
];

const Blog = ({ config, blogs = [] }) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [activePost, setActivePost] = useState(null);

  const posts = useMemo(() => {
    return Array.isArray(blogs) && blogs.length > 0 ? blogs : fallbackPosts;
  }, [blogs]);

  const categories = useMemo(() => {
    const set = new Set(posts.map((p) => p.category).filter(Boolean));
    return ['All', ...Array.from(set)];
  }, [posts]);

  const filteredPosts = useMemo(() => {
    if (selectedCategory === 'All') return posts;
    return posts.filter((p) => p.category?.toLowerCase() === selectedCategory.toLowerCase());
  }, [posts, selectedCategory]);

  // Open article modal when ?post=slug is present
  useEffect(() => {
    const postSlug = searchParams.get('post');
    if (postSlug) {
      const found = posts.find((p) => p.slug === postSlug);
      if (found) setActivePost(found);
    }
  }, [searchParams, posts]);

  const openPost = (post) => {
    setActivePost(post);
    if (post.slug) {
      setSearchParams({ post: post.slug });
    }
  };

  const closePost = () => {
    setActivePost(null);
    if (searchParams.get('post')) {
      setSearchParams({});
    }
  };

  const featured = posts[0];
  const formatDate = (d) =>
    d ? new Date(d).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) : '';

  return (
    <div className="bg-white min-h-screen font-display">
      <SEO
        title={activePost ? activePost.title : 'Blog & Health Insights'}
        description={activePost ? activePost.excerpt : `Read health and medication insights from ${config?.siteName || 'Pharma Universal'} for customers across the United States.`}
        image={activePost?.image}
        article={activePost}
        config={config}
        breadcrumbs={[
          { name: 'Home', path: '/' },
          { name: 'Blog', path: '/blog' }
        ]}
      />

      {/* Header Section */}
      <div className="border-b border-gray-100 py-12 bg-gray-50/50">
        <div className="container mx-auto px-4 flex flex-col md:flex-row justify-between items-center gap-6 max-w-6xl">
          <div>
            <h1 className="text-[40px] font-heading! font-black text-primary tracking-tighter uppercase leading-none">BLOG</h1>
          </div>
          <nav className="flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.2em] text-gray-400">
            <Link to="/" className="hover:text-primary transition-colors">Home</Link>
            <ChevronRight size={12} strokeWidth={3} />
            <span className="text-primary">Blog</span>
          </nav>
        </div>
      </div>

      {/* Featured Post Section */}
      {featured && (
        <section className="py-10">
          <div className="container mx-auto px-4 max-w-7xl">
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              onClick={() => openPost(featured)}
              className="group relative h-130 rounded-[40px] overflow-hidden shadow-2xl cursor-pointer"
            >
              <img src={featured.image} alt={featured.title} className="absolute inset-0 w-full h-full object-cover transition-transform duration-1000 group-hover:scale-105" />
              <div className="absolute inset-0 bg-linear-to-t from-black via-black/40 to-transparent"></div>
              <div className="absolute bottom-0 left-0 p-8 lg:p-16 w-full max-w-4xl space-y-5">
                <span className="px-4 py-1.5 bg-primary text-white text-[10px] font-black uppercase tracking-[0.2em] rounded-full">
                  Featured Article
                </span>
                <h2 className="text-3xl md:text-5xl font-heading! font-black text-white uppercase tracking-tighter leading-tight group-hover:text-primary transition-colors">
                  {featured.title}
                </h2>
                <p className="text-gray-300 text-base md:text-lg font-medium leading-relaxed italic max-w-2xl line-clamp-2">
                  {featured.excerpt}
                </p>
                <div className="flex items-center gap-8 text-gray-300 text-xs font-black uppercase tracking-widest pt-2">
                  <div className="flex items-center gap-2">
                    <User size={14} className="text-primary" />
                    <span>By {featured.author || 'Editorial Team'}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Calendar size={14} className="text-primary" />
                    <span>{formatDate(featured.publishedAt)}</span>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </section>
      )}

      {/* Blog Grid Section */}
      <section className="py-16 bg-gray-50/50">
        <div className="container mx-auto px-4 max-w-7xl">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-12 border-b border-gray-200 pb-6">
            <h2 className="text-3xl font-heading! font-black text-gray-900 uppercase tracking-tight">
              Recent <span className="text-primary">Insights</span>
            </h2>
            <div className="flex flex-wrap gap-2">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-5 py-2 border rounded-full text-[10px] font-black uppercase tracking-widest transition-all cursor-pointer ${
                    selectedCategory === cat
                      ? 'bg-black text-white border-black'
                      : 'border-gray-200 text-gray-700 hover:bg-black hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-10">
            {filteredPosts.map((post, i) => (
              <motion.article
                key={post._id || post.slug || i}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.06 }}
                className="bg-white rounded-3xl overflow-hidden shadow-sm hover:shadow-2xl transition-all border border-gray-100 group flex flex-col justify-between"
              >
                <div>
                  <div
                    onClick={() => openPost(post)}
                    className="aspect-16/10 overflow-hidden relative cursor-pointer bg-gray-100"
                  >
                    <img src={post.image} alt={post.title} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110" />
                    <div className="absolute top-4 left-4">
                      <span className="px-3 py-1 bg-white/90 backdrop-blur-sm text-[9px] font-black uppercase tracking-widest text-primary rounded-lg shadow-sm">
                        {post.category || 'Health'}
                      </span>
                    </div>
                  </div>
                  <div className="p-8 space-y-4">
                    <div className="flex items-center gap-4 text-[10px] font-black text-gray-400 uppercase tracking-widest">
                      <span className="flex items-center gap-1.5"><Calendar size={12} /> {formatDate(post.publishedAt)}</span>
                      <span>•</span>
                      <span>{post.author || 'Editorial Team'}</span>
                    </div>
                    <h3
                      onClick={() => openPost(post)}
                      className="text-xl font-heading! font-black text-gray-900 uppercase tracking-tight leading-snug group-hover:text-primary transition-colors line-clamp-2 cursor-pointer"
                    >
                      {post.title}
                    </h3>
                    <p className="text-sm text-gray-500 font-medium leading-relaxed italic line-clamp-3">
                      {post.excerpt}
                    </p>
                  </div>
                </div>
                <div className="px-8 pb-8 pt-4 border-t border-gray-50">
                  <button
                    type="button"
                    onClick={() => openPost(post)}
                    className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-widest text-primary hover:text-black transition-colors group/btn cursor-pointer"
                  >
                    Read More <ArrowRight size={14} className="group-hover/btn:translate-x-1 transition-transform" />
                  </button>
                </div>
              </motion.article>
            ))}
          </div>
        </div>
      </section>

      {/* Article Reader Modal */}
      <AnimatePresence>
        {activePost && (
          <div className="fixed inset-0 z-250 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={closePost}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.96 }}
              className="relative w-full max-w-3xl max-h-[85vh] overflow-y-auto bg-white rounded-3xl shadow-2xl"
            >
              <button
                type="button"
                onClick={closePost}
                className="sticky top-4 float-right mr-4 mt-4 p-2 bg-white/90 rounded-full shadow hover:bg-gray-100 text-gray-700 z-10 cursor-pointer"
              >
                <X size={20} />
              </button>
              {activePost.image && (
                <div className="h-64 md:h-80 w-full overflow-hidden bg-gray-100">
                  <img src={activePost.image} alt={activePost.title} className="w-full h-full object-cover" />
                </div>
              )}
              <div className="p-8 md:p-10 space-y-5">
                <div className="flex flex-wrap items-center gap-3 text-xs font-bold uppercase tracking-wider text-gray-400">
                  <span className="px-3 py-1 bg-primary/10 text-primary rounded-full">{activePost.category || 'Health'}</span>
                  <span>By {activePost.author || 'Editorial Team'}</span>
                  <span>•</span>
                  <span>{formatDate(activePost.publishedAt)}</span>
                </div>
                <h2 className="text-2xl md:text-3xl font-heading! font-black text-gray-900 uppercase leading-tight">
                  {activePost.title}
                </h2>
                {activePost.excerpt && (
                  <p className="text-base text-gray-600 italic border-l-4 border-primary pl-4">
                    {activePost.excerpt}
                  </p>
                )}
                <div className="text-gray-700 text-sm md:text-base leading-relaxed whitespace-pre-line">
                  {activePost.content || activePost.excerpt}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Blog;
