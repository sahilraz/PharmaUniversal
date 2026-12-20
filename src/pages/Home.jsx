import React, { Suspense, lazy } from 'react';
import Hero from '../components/Hero';
import WelcomeSection from '../components/WelcomeSection';
import SEO from '../components/SEO';

const OfferWall = lazy(() => import('../components/OfferWall'));
const ProductSection = lazy(() => import('../components/ProductSection'));
const CatPro = lazy(() => import('../components/CatPro'));
const WhyUs = lazy(() => import('../components/WhyUs'));
const BlogSection = lazy(() => import('../components/BlogSection'));

const SectionFallback = () => (
  <div className="py-8 container mx-auto px-4 max-w-6xl">
    <div className="h-28 rounded-2xl bg-gray-50 animate-pulse" />
  </div>
);

const Home = ({ config, products, categories, offers = [], blogs = [], loading = false }) => {
  return (
    <>
      <SEO
        title="Home"
        description={config?.seo?.description}
        config={config}
        itemList={products}
        breadcrumbs={[{ name: 'Home', path: '/' }]}
      />
      <Hero config={config} />
      <Suspense fallback={null}>
        <OfferWall offers={offers} config={config} />
      </Suspense>
      <WelcomeSection config={config} />
      <Suspense fallback={<SectionFallback />}>
        <ProductSection products={products} loading={loading} />
      </Suspense>
      <Suspense fallback={<SectionFallback />}>
        <CatPro categories={categories} products={products} config={config} />
      </Suspense>
      <Suspense fallback={<SectionFallback />}>
        <WhyUs config={config} />
      </Suspense>
      <Suspense fallback={<SectionFallback />}>
        <BlogSection blogs={blogs} config={config} />
      </Suspense>
    </>
  );
};

export default Home;
