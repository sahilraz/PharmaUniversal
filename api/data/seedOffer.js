import Offer from '../models/Offer.js';

async function seedOffer() {
  const count = await Offer.countDocuments();
  if (count === 0) {
    await Offer.create([
      {
        title: 'First Order Welcome Savings',
        subtitle: 'Instant discount on all Pain Relief, Sleep & Anxiety medications across USA & UK.',
        code: 'WELCOME15',
        discountText: '15% OFF',
        badgeText: 'NEW CUSTOMER',
        link: '/shop',
        accentColor: '#7CB342',
        priority: 3,
        isActive: true
      },
      {
        title: 'Express Tracked Delivery Deal',
        subtitle: 'Complimentary discreet express shipping to USA, London & across the United Kingdom.',
        code: 'FREESHIP',
        discountText: 'FREE SHIPPING',
        badgeText: 'USA & UK',
        link: '/delivery-policy',
        accentColor: '#2E7D32',
        priority: 2,
        isActive: true
      },
      {
        title: 'Bulk Pack Value Bundle',
        subtitle: 'Save up to 25% when ordering 90+ pill packages on select bestsellers.',
        code: 'BULK25',
        discountText: 'UP TO 25% OFF',
        badgeText: 'BEST VALUE',
        link: '/shop',
        accentColor: '#0f172a',
        priority: 1,
        isActive: true
      }
    ]);
    console.log('Default offers seeded');
  }
}

export default seedOffer;
