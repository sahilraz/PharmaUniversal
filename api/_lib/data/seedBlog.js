import Blog from '../models/Blog.js';

async function seedBlog() {
  const count = await Blog.countDocuments();
  if (count === 0) {
    await Blog.create([
      {
        title: 'HOW QUICKLY DOES ANXIETY MEDICINE WORK?',
        slug: 'how-quickly-does-anxiety-medicine-work',
        excerpt: 'Understanding onset timelines, dosage consistency, and safe practices when starting modern anxiety treatments.',
        content: 'Anxiety treatments vary in how rapidly they take effect depending on their pharmacological class and individual metabolism. Fast-acting options may bring noticeable calm within 30 to 60 minutes, while maintenance therapies build steady support over 2 to 4 weeks. Always consult a licensed healthcare provider before adjusting your schedule.',
        image: 'https://pharmauniversal.com/wp-content/uploads/2024/02/How-Quickly-Does-Anxiety-Medicine-Work.jpg',
        author: 'Dr. Jane Doe',
        category: 'Anxiety',
        tags: ['anxiety', 'medication', 'usa', 'uk'],
        isPublished: true,
        publishedAt: new Date('2026-02-13')
      },
      {
        title: 'ZOPICLONE FOR SLEEP: MECHANISM, BENEFITS & DRAWBACKS',
        slug: 'zopiclone-for-sleep-mechanism-benefits-drawbacks',
        excerpt: 'A closer look at how zopiclone supports restorative sleep cycles, recommended duration, and key safety guidelines.',
        content: 'Zopiclone targets GABA receptors in the central nervous system to help reduce sleep onset latency and minimize nighttime awakenings. Short-term use combined with healthy sleep hygiene delivers the best outcomes for insomnia management across adult patients.',
        image: 'https://pharmauniversal.com/wp-content/uploads/2024/01/Zopiclone-For-Sleep-Mechanism-Benefits-Drawbacks.jpg',
        author: 'Dr. Jane Doe',
        category: 'Sleep',
        tags: ['zopiclone', 'insomnia', 'sleep'],
        isPublished: true,
        publishedAt: new Date('2026-01-20')
      },
      {
        title: 'SOCIAL ANXIETY AFTER COVID ERA: CAUSES & BEST NEW TREATMENTS',
        slug: 'social-anxiety-after-covid-era-causes-best-new-treatments',
        excerpt: 'Why social re-entry heightened anxiety worldwide and which evidence-based therapies help restore confidence.',
        content: 'Extended isolation reshaped everyday social comfort for millions across the US, UK, and Europe. Combining structured cognitive strategies with targeted therapeutic support has helped many patients rebuild social ease safely and sustainably.',
        image: 'https://pharmauniversal.com/wp-content/uploads/2023/12/Social-Anxiety-After-Covid-Era.jpg',
        author: 'Dr. Jane Doe',
        category: 'Mental Health',
        tags: ['social anxiety', 'wellness', 'mental health'],
        isPublished: true,
        publishedAt: new Date('2025-12-13')
      }
    ]);
    console.log('Default blogs seeded');
  }
}

export default seedBlog;
