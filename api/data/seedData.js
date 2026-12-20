import Config from '../models/Config.js';
import Category from '../models/Category.js';
import Product from '../models/Product.js';
import Setting from '../models/Setting.js';
import User from '../models/User.js';
import seedConfig from './seedConfig.js';
import seedCategory from './seedCategory.js';
import seedProduct from './seedProduct.js';
import seedOffer from './seedOffer.js';
import seedBlog from './seedBlog.js';

const seedData = async () => {
  try {
    // Seed or backfill Config currencies
    await seedConfig();

    // Seed Categories
    const categoryCount = await Category.countDocuments();
    if (categoryCount === 0) {
      await seedCategory();
    }

    // Seed Products
    const productCount = await Product.countDocuments();
    if (productCount === 0) {
      await seedProduct();
    }

    // Seed Offers & Blogs
    await seedOffer();
    await seedBlog();

    // Seed Settings
    const settingCount = await Setting.countDocuments();
    if (settingCount === 0) {
      await Setting.create([
        {
          key: 'smtp_config',
          value: {
            host: 'smtp.gmail.com',
            port: 587,
            secure: false,
            auth: {
              user: 'your-email@gmail.com',
              pass: 'your-app-password'
            },
            senderName: 'Pharma Universal'
          },
          description: 'SMTP Configuration for sending emails'
        },
        {
          key: 'admin_notify_email',
          value: 'admin@pharmauniversal.com',
          description: 'Email address to notify admin of new orders'
        }
      ]);
      console.log('Settings seeded');
    }
    // Seed or restore primary Admin User if no admin exists
    const adminEmail = (process.env.ADMIN_EMAIL || 'admin@pharmauniversal.com').trim().toLowerCase();
    const adminPassword = process.env.ADMIN_PASSWORD || 'Admin@123';
    const existingAdminCount = await User.countDocuments({ isAdmin: true });
    const adminUser = await User.findOne({ email: adminEmail });

    if (!adminUser) {
      await User.create({
        firstName: 'System',
        lastName: 'Admin',
        email: adminEmail,
        password: adminPassword, // Will be hashed by pre-save hook
        isAdmin: true
      });
      if (!process.env.ADMIN_PASSWORD) {
        console.warn('[SECURITY WARNING] Default admin seeded without ADMIN_PASSWORD env var. Change the admin password immediately.');
      }
      console.log('Admin user seeded');
    } else if (!adminUser.isAdmin && existingAdminCount === 0) {
      adminUser.isAdmin = true;
      await adminUser.save();
      console.log(`Restored admin privileges for ${adminEmail} (no active admin existed)`);
    }
    
  } catch (error) {
    console.error('Error seeding data:', error);
  }
};

export default seedData;
