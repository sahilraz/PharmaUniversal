import React from 'react';
import { MessageSquare } from 'lucide-react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import blogAnxiety from '../assets/media/blog_anxiety.png';
import blogZopiclone from '../assets/media/blog_zopiclone.png';
import blogCovid from '../assets/media/blog_covid.png';
import { useLanguage } from '../context/LanguageContext';

const fallbackBlogs = [
  {
    id: 1,
    slug: 'how-quickly-does-anxiety-medicine-work',
    title: 'HOW QUICKLY DOES ANXIETY MEDICINE WORK?',
    author: 'Jane Doe',
    publishedAt: '2026-02-13',
    image: blogAnxiety,
    comments: 0
  },
  {
    id: 2,
    slug: 'zopiclone-for-sleep-mechanism-benefits-drawbacks',
    title: 'ZOPICLONE FOR SLEEP: MECHANISM, BENEFITS & DRAWBACKS',
    author: 'Jane Doe',
    publishedAt: '2026-01-20',
    image: blogZopiclone,
    comments: 0
  },
  {
    id: 3,
    slug: 'social-anxiety-after-covid-era-causes-best-new-treatments',
    title: 'SOCIAL ANXIETY AFTER COVID ERA: CAUSES & BEST NEW TREATMENTS',
    author: 'Jane Doe',
    publishedAt: '2025-12-13',
    image: blogCovid,
    comments: 0
  }
];

const BlogSection = ({ blogs = [], config }) => {
  const { t } = useLanguage();
  const displayBlogs = Array.isArray(blogs) && blogs.length > 0 ? blogs.slice(0, 3) : fallbackBlogs;

  const sectionLabel = config?.heroContent?.blogSectionLabel || 'Blog Section';
  const sectionTitle = config?.heroContent?.blogSectionTitle || 'Welcome to Our Online Pharmacy Blog';

  return (
    <section className="py-20 bg-white">
      <div className="container mx-auto px-4 max-w-7xl">
        {/* Section Header */}
        <div className="text-center mb-16">
          <h4 className="text-[24px] font-heading! font-bold text-[#222222] mb-4">
            {sectionLabel}
          </h4>
          <h2 className="text-[32px] lg:text-[42px] font-heading! font-bold text-[#222222] mb-6">
            {sectionTitle}
          </h2>
          <div className="w-24 h-px bg-gray-300 mx-auto"></div>
        </div>

        {/* Blog Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 lg:gap-12">
          {displayBlogs.map((blog, idx) => {
            const blogLink = blog.slug ? `/blog?post=${encodeURIComponent(blog.slug)}` : '/blog';
            const dateStr = blog.publishedAt
              ? new Date(blog.publishedAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
              : blog.date || '';

            return (
              <motion.div
                key={blog._id || blog.id || idx}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                className="group cursor-pointer"
              >
                {/* Image Container */}
                <Link to={blogLink} className="block relative aspect-video rounded-[40px] overflow-hidden mb-6 shadow-md border border-gray-100 bg-gray-50">
                  <img
                    src={blog.image || fallbackBlogs[idx % fallbackBlogs.length].image}
                    alt={blog.title}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </Link>

                {/* Blog Content */}
                <div className="px-2">
                  <Link to={blogLink}>
                    <h3 className="text-[16px] lg:text-[18px] font-heading! font-bold text-[#222222] leading-tight mb-4 group-hover:text-primary transition-colors">
                      {blog.title}
                    </h3>
                  </Link>

                  <div className="flex items-center text-[13px] text-gray-500 mb-6 font-display">
                    <span>By <span className="text-primary hover:underline cursor-pointer">{blog.author || 'Editorial Team'}</span></span>
                    <span className="mx-3 text-gray-300">|</span>
                    <span>{dateStr}</span>
                  </div>

                  <div className="pt-4 border-t border-gray-100 flex items-center justify-between">
                    <Link
                      to={blogLink}
                      className="flex items-center gap-1 text-[14px] font-bold text-[#222222] hover:text-primary transition-colors uppercase tracking-wider"
                    >
                      {t('read_more')} <span className="text-lg">»</span>
                    </Link>
                    <div className="flex items-center gap-2 text-gray-400">
                      <MessageSquare size={16} />
                      <span className="text-[14px]">{blog.comments || 0}</span>
                    </div>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default BlogSection;
