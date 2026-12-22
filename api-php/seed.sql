-- =============================================================================
-- Pharma Universal — MySQL / MariaDB Schema & Exported MongoDB Seed Data
-- Compatible with MySQL 5.7+, MySQL 8.0+, and MariaDB 10.2+ (cPanel phpMyAdmin)
-- Generated automatically from MongoDB (.env MONGO_URI)
-- =============================================================================

SET NAMES utf8mb4;
SET time_zone = '+00:00';
SET FOREIGN_KEY_CHECKS = 0;

CREATE TABLE IF NOT EXISTS `configs` (
  `_id` CHAR(24) NOT NULL,
  `siteName` VARCHAR(255) NOT NULL DEFAULT 'Pharma Universal',
  `tagline` VARCHAR(255) NOT NULL DEFAULT 'A Trusted Online Pharmacy',
  `logo` TEXT NULL,
  `banners` LONGTEXT NULL,
  `heroContent` LONGTEXT NULL,
  `contact` LONGTEXT NULL,
  `seo` LONGTEXT NULL,
  `localization` LONGTEXT NULL,
  `currencies` LONGTEXT NULL,
  `aiChat` LONGTEXT NULL,
  `socialLinks` LONGTEXT NULL,
  PRIMARY KEY (`_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `categories` (
  `_id` CHAR(24) NOT NULL,
  `name` VARCHAR(150) NOT NULL,
  `label` VARCHAR(150) NOT NULL,
  `slug` VARCHAR(180) NOT NULL,
  `image` TEXT NULL,
  PRIMARY KEY (`_id`),
  UNIQUE KEY `uq_categories_slug` (`slug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `products` (
  `_id` CHAR(24) NOT NULL,
  `name` VARCHAR(255) NOT NULL,
  `fullName` VARCHAR(255) NOT NULL,
  `slug` VARCHAR(220) NOT NULL,
  `image` TEXT NULL,
  `category` CHAR(24) NULL,
  `isAvailable` TINYINT(1) NOT NULL DEFAULT 1,
  `onFooter` TINYINT(1) NOT NULL DEFAULT 0,
  `onSale` TINYINT(1) NOT NULL DEFAULT 0,
  `features` LONGTEXT NULL,
  `packages` LONGTEXT NULL,
  `tags` LONGTEXT NULL,
  `description` LONGTEXT NULL,
  `createdAt` DATETIME(3) NULL,
  `updatedAt` DATETIME(3) NULL,
  PRIMARY KEY (`_id`),
  UNIQUE KEY `uq_products_slug` (`slug`),
  KEY `idx_products_category` (`category`),
  KEY `idx_products_available` (`isAvailable`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `users` (
  `_id` CHAR(24) NOT NULL,
  `firstName` VARCHAR(100) NOT NULL,
  `lastName` VARCHAR(100) NOT NULL,
  `email` VARCHAR(254) NOT NULL,
  `password` VARCHAR(255) NOT NULL,
  `phone` VARCHAR(40) NULL,
  `address` VARCHAR(300) NULL,
  `city` VARCHAR(100) NULL,
  `state` VARCHAR(100) NULL,
  `zip` VARCHAR(40) NULL,
  `country` VARCHAR(100) NOT NULL DEFAULT 'United States (US)',
  `isAdmin` TINYINT(1) NOT NULL DEFAULT 0,
  `failedLoginAttempts` INT NOT NULL DEFAULT 0,
  `lockUntil` DATETIME(3) NULL,
  `createdAt` DATETIME(3) NULL,
  `updatedAt` DATETIME(3) NULL,
  PRIMARY KEY (`_id`),
  UNIQUE KEY `uq_users_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `orders` (
  `_id` CHAR(24) NOT NULL,
  `user` CHAR(24) NULL,
  `items` LONGTEXT NOT NULL,
  `billingDetails` LONGTEXT NOT NULL,
  `totalAmount` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `status` VARCHAR(40) NOT NULL DEFAULT 'Pending',
  `paymentMethod` VARCHAR(120) NOT NULL DEFAULT 'Direct Bank Transfer',
  `createdAt` DATETIME(3) NULL,
  `updatedAt` DATETIME(3) NULL,
  PRIMARY KEY (`_id`),
  KEY `idx_orders_user` (`user`),
  KEY `idx_orders_created` (`createdAt`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `settings` (
  `_id` CHAR(24) NOT NULL,
  `settingKey` VARCHAR(120) NOT NULL,
  `value` LONGTEXT NOT NULL,
  `description` TEXT NULL,
  `createdAt` DATETIME(3) NULL,
  `updatedAt` DATETIME(3) NULL,
  PRIMARY KEY (`_id`),
  UNIQUE KEY `uq_settings_key` (`settingKey`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `offers` (
  `_id` CHAR(24) NOT NULL,
  `title` VARCHAR(150) NOT NULL,
  `subtitle` VARCHAR(300) NOT NULL DEFAULT '',
  `code` VARCHAR(60) NOT NULL DEFAULT '',
  `discountText` VARCHAR(80) NOT NULL,
  `badgeText` VARCHAR(60) NOT NULL DEFAULT 'LIMITED OFFER',
  `link` VARCHAR(300) NOT NULL DEFAULT '/shop',
  `image` VARCHAR(500) NOT NULL DEFAULT '',
  `accentColor` VARCHAR(30) NOT NULL DEFAULT '#7CB342',
  `validUntil` DATETIME(3) NULL,
  `isActive` TINYINT(1) NOT NULL DEFAULT 1,
  `priority` INT NOT NULL DEFAULT 0,
  `createdAt` DATETIME(3) NULL,
  `updatedAt` DATETIME(3) NULL,
  PRIMARY KEY (`_id`),
  KEY `idx_offers_active_priority` (`isActive`, `priority`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `blogs` (
  `_id` CHAR(24) NOT NULL,
  `title` VARCHAR(220) NOT NULL,
  `slug` VARCHAR(240) NOT NULL,
  `excerpt` VARCHAR(600) NOT NULL DEFAULT '',
  `content` LONGTEXT NOT NULL,
  `image` VARCHAR(500) NOT NULL DEFAULT '',
  `author` VARCHAR(120) NOT NULL DEFAULT 'Editorial Team',
  `category` VARCHAR(80) NOT NULL DEFAULT 'Health',
  `tags` LONGTEXT NULL,
  `isPublished` TINYINT(1) NOT NULL DEFAULT 1,
  `publishedAt` DATETIME(3) NULL,
  `createdAt` DATETIME(3) NULL,
  `updatedAt` DATETIME(3) NULL,
  PRIMARY KEY (`_id`),
  UNIQUE KEY `uq_blogs_slug` (`slug`),
  KEY `idx_blogs_published` (`isPublished`, `publishedAt`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- Data for table `configs`
REPLACE INTO `configs` (`_id`, `siteName`, `tagline`, `logo`, `banners`, `heroContent`, `contact`, `seo`, `localization`, `currencies`, `aiChat`, `socialLinks`) VALUES ('6a085e3ca3ed0a30a35b22dd', 'Pharma Universal - A Trusted Online Pharmacy', 'A Trusted Online Pharmacy', 'https://i.ibb.co/BHyBzWy8/logo-3.png', '[]', '{\"welcomeTitle\":\"WELCOME TO PHARMA UNIVERSAL\",\"welcomeSubtitle\":\"Highly Rated Pharmacy for Pain, Anxiety and Insomnia Treatment\",\"welcomeDescription\":\"Embarked on this journey with an aim to provide people with effective, safe, and easy to use medications to help eliminate & treat ailments and physical problems across the USA, UK, London, and worldwide.\",\"offerWallTitle\":\"Exclusive Pharmacy Offers\",\"offerWallSubtitle\":\"Save on verified treatments with our latest promotional codes and seasonal deals\",\"categoriesTitle\":\"No Prescription Needed: Unlocking Better Products and Peak Performance!\",\"stepsTitle\":\"Get Your Order In 3 Simple Steps\",\"whyUsTitle\":\"Why Choose Pharma Universal\",\"blogSectionLabel\":\"Blog Section\",\"blogSectionTitle\":\"Welcome to Our Online Pharmacy Blog\",\"copyrightText\":\"\"}', '{\"address\":\"230 Oxford Rd Kenilworth, IL 60043 USA\",\"email\":\"davidmillerlive6@gmail.com\",\"phone\":\"+1 (123) 456-7890\",\"supportEmail\":\"davidmillerlive6@gmail.com\"}', '{\"title\":\"Pharma Universal | Online Pharmacy in USA for Quality Medications\",\"description\":\"PharmaUniversal is a trusted online pharmacy in the USA. Fast, discreet 2-4 day tracked US delivery for pain relief, anxiety, sleep aids & wellness medications.\",\"keywords\":\"pharmauniversal, pharma universal, online pharmacy USA, buy medicine online USA, pain relief medication USA, anxiety relief medication, sleep aids online USA, discreet US shipping, online pharmacy United States, fast US delivery\",\"ogImage\":\"https://ibb.co/fzfTmvqB\",\"canonicalBaseUrl\":\"\",\"autoDetectHostname\":true,\"googleAnalyticsId\":\"\",\"googleTagManagerId\":\"\",\"googleSiteVerification\":\"\",\"bingSiteVerification\":\"\",\"yandexVerification\":\"\",\"facebookPixelId\":\"\",\"twitterHandle\":\"\",\"robotsDirective\":\"index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1\",\"customHeadMeta\":\"\",\"customBodyScripts\":\"\",\"targetRegions\":[{\"code\":\"US\",\"name\":\"United States (Nationwide)\",\"hreflang\":\"en-US\",\"cityFocus\":\"All 50 US States\",\"deliveryNote\":\"Express 2-4 Day US Delivery\",\"seoTitleSuffix\":\"USA\"},{\"code\":\"US-NE\",\"name\":\"Northeast US\",\"hreflang\":\"en-US\",\"cityFocus\":\"New York, Boston, Philadelphia, NJ\",\"deliveryNote\":\"2-3 Day Tracked US Shipping\",\"seoTitleSuffix\":\"Northeast USA\"},{\"code\":\"US-MW\",\"name\":\"Midwest US\",\"hreflang\":\"en-US\",\"cityFocus\":\"Chicago, Detroit, Minneapolis, Columbus\",\"deliveryNote\":\"2-4 Day Tracked US Shipping\",\"seoTitleSuffix\":\"Midwest USA\"},{\"code\":\"US-W\",\"name\":\"West Coast US\",\"hreflang\":\"en-US\",\"cityFocus\":\"Los Angeles, San Francisco, Seattle, Phoenix\",\"deliveryNote\":\"2-4 Day Tracked US Shipping\",\"seoTitleSuffix\":\"West Coast USA\"},{\"code\":\"US-S\",\"name\":\"South US\",\"hreflang\":\"en-US\",\"cityFocus\":\"Miami, Houston, Dallas, Atlanta\",\"deliveryNote\":\"2-4 Day Tracked US Shipping\",\"seoTitleSuffix\":\"South USA\"},{\"code\":\"US-ES\",\"name\":\"United States (Español)\",\"hreflang\":\"es-US\",\"cityFocus\":\"Miami, Los Angeles, Houston, New York\",\"deliveryNote\":\"Envío Rápido 2-4 Días EE. UU.\",\"seoTitleSuffix\":\"EE. UU.\"}],\"backlinks\":[{\"label\":\"FDA Drug Safety & Medications\",\"url\":\"https://www.fda.gov/drugs\",\"region\":\"USA\",\"rel\":\"noopener noreferrer\"},{\"label\":\"MedlinePlus (NIH) Drug Info\",\"url\":\"https://medlineplus.gov/druginformation.html\",\"region\":\"USA\",\"rel\":\"noopener noreferrer\"},{\"label\":\"DailyMed (NIH) Drug Labels\",\"url\":\"https://dailymed.nlm.nih.gov/\",\"region\":\"USA\",\"rel\":\"noopener noreferrer\"},{\"label\":\"CDC Medication Safety\",\"url\":\"https://www.cdc.gov/medication-safety/\",\"region\":\"USA\",\"rel\":\"noopener noreferrer\"},{\"label\":\"Mayo Clinic Drugs & Supplements\",\"url\":\"https://www.mayoclinic.org/drugs-supplements\",\"region\":\"USA\",\"rel\":\"noopener noreferrer\"},{\"label\":\"WebMD Drugs & Medications\",\"url\":\"https://www.webmd.com/drugs/2/index\",\"region\":\"USA\",\"rel\":\"noopener noreferrer\"},{\"label\":\"Drugs.com US Drug Reference\",\"url\":\"https://www.drugs.com/\",\"region\":\"USA\",\"rel\":\"noopener noreferrer\"},{\"label\":\"SAMHSA National Helpline (US)\",\"url\":\"https://www.samhsa.gov/find-help/national-helpline\",\"region\":\"USA\",\"rel\":\"noopener noreferrer\"}]}', '{\"defaultLanguage\":\"en-US\",\"enabledLanguages\":[\"en-US\",\"es\",\"en-GB\",\"en-IN\",\"fr\",\"de\",\"hi\",\"ar\",\"ja\",\"pt\"]}', '[{\"code\":\"USD\",\"symbol\":\"$\",\"name\":\"US Dollar\",\"rate\":1,\"localeCode\":\"en-US\",\"localeLabel\":\"United States (USD)\",\"flag\":\"🇺🇸\",\"isActive\":true},{\"code\":\"INR\",\"symbol\":\"₹\",\"name\":\"Indian Rupee\",\"rate\":85,\"localeCode\":\"en-IN\",\"localeLabel\":\"India English (INR)\",\"flag\":\"🇮🇳\",\"isActive\":true},{\"code\":\"GBP\",\"symbol\":\"£\",\"name\":\"British Pound\",\"rate\":0.79,\"localeCode\":\"en-GB\",\"localeLabel\":\"UK / London (GBP)\",\"flag\":\"🇬🇧\",\"isActive\":true},{\"code\":\"EUR\",\"symbol\":\"€\",\"name\":\"Euro\",\"rate\":0.92,\"localeCode\":\"de\",\"localeLabel\":\"Europe (EUR)\",\"flag\":\"🇪🇺\",\"isActive\":true},{\"code\":\"CAD\",\"symbol\":\"C$\",\"name\":\"Canadian Dollar\",\"rate\":1.38,\"localeCode\":\"en-CA\",\"localeLabel\":\"Canada English (CAD)\",\"flag\":\"🇨🇦\",\"isActive\":true},{\"code\":\"AUD\",\"symbol\":\"A$\",\"name\":\"Australian Dollar\",\"rate\":1.54,\"localeCode\":\"en-AU\",\"localeLabel\":\"Australia English (AUD)\",\"flag\":\"🇦🇺\",\"isActive\":true},{\"code\":\"AED\",\"symbol\":\"د.إ\",\"name\":\"UAE Dirham\",\"rate\":3.67,\"localeCode\":\"ar\",\"localeLabel\":\"UAE / Arabic (AED)\",\"flag\":\"🇦🇪\",\"isActive\":true},{\"code\":\"JPY\",\"symbol\":\"¥\",\"name\":\"Japanese Yen\",\"rate\":152,\"localeCode\":\"ja\",\"localeLabel\":\"Japan (JPY)\",\"flag\":\"🇯🇵\",\"isActive\":true},{\"code\":\"CHF\",\"symbol\":\"CHF\",\"name\":\"Swiss Franc\",\"rate\":0.88,\"localeCode\":\"fr\",\"localeLabel\":\"Switzerland (CHF)\",\"flag\":\"🇨🇭\",\"isActive\":true},{\"code\":\"SGD\",\"symbol\":\"S$\",\"name\":\"Singapore Dollar\",\"rate\":1.34,\"localeCode\":\"en-SG\",\"localeLabel\":\"Singapore English (SGD)\",\"flag\":\"🇸🇬\",\"isActive\":true}]', '{\"enabled\":true,\"assistantName\":\"PharmaAssist AI\",\"welcomeMessage\":\"Hi! I\'m PharmaAssist AI for PharmaUniversal. Ask me about live medicine stock, dosages & concerns, prescriptions, refunds/policies, or real-time order & payment status.\"}', '{\"facebook\":\"https://facebook.com\",\"twitter\":\"https://twitter.com\",\"instagram\":\"https://instagram.com\",\"vimeo\":\"https://vimeo.com\"}');

-- Data for table `categories`
REPLACE INTO `categories` (`_id`, `name`, `label`, `slug`, `image`) VALUES ('6a085e3da3ed0a30a35b22de', 'AntiDepressants', 'Anti Depressants', 'anti-depressants', 'https://i.ibb.co/XZHTypxK/IMG-20260808-022719.png');
REPLACE INTO `categories` (`_id`, `name`, `label`, `slug`, `image`) VALUES ('6a085e3da3ed0a30a35b22df', 'Anxiety', 'Anxiety Medications', 'anxiety', 'https://i.ibb.co/Y7Hc1x1n/IMG-20260808-022656.png');
REPLACE INTO `categories` (`_id`, `name`, `label`, `slug`, `image`) VALUES ('6a085e3da3ed0a30a35b22e0', 'Painkillers', 'Pain Medications', 'pain-treatment', 'https://i.ibb.co/VYvsPFqS/IMG-20260808-022823.png');
REPLACE INTO `categories` (`_id`, `name`, `label`, `slug`, `image`) VALUES ('6a085e3da3ed0a30a35b22e1', 'Sleeping Pills', 'Sleeping Pills', 'sleeping-pills', 'https://i.ibb.co/Q3XxSDFy/sleeping-pills-800x600-full.jpg');

-- Data for table `products`
REPLACE INTO `products` (`_id`, `name`, `fullName`, `slug`, `image`, `category`, `isAvailable`, `onFooter`, `onSale`, `features`, `packages`, `tags`, `description`, `createdAt`, `updatedAt`) VALUES ('6a085e3da3ed0a30a35b22e2', 'Adderall 30mg ', 'Adderall 30mg pills ', 'aderail-30mg', 'https://i.ibb.co/Lh8mRs2p/Adderall.png', '6a085e3da3ed0a30a35b22df', 1, 1, 1, '[\"Used to treat depression and anxiety disorders\",\"Fast US shipping available\",\"High customer satisfaction\",\"Genuine medication\",\"Affordable pricing\"]', '[{\"label\":\"180 Pills\",\"price\":389,\"mrp\":null},{\"label\":\"180 Pills\",\"price\":689,\"mrp\":null}]', '[\"sertraline\",\"antidepressant\",\"depression\",\"anxiety\"]', '\n        <h2>Sertraline 50mg Tablets</h2>\n        <p>\n          Sertraline is commonly prescribed for depression,\n          panic attacks, anxiety, and mood disorders.\n        </p>\n      ', '2026-05-16 12:08:29.718', '2026-08-03 18:59:11.915');
REPLACE INTO `products` (`_id`, `name`, `fullName`, `slug`, `image`, `category`, `isAvailable`, `onFooter`, `onSale`, `features`, `packages`, `tags`, `description`, `createdAt`, `updatedAt`) VALUES ('6a085e3da3ed0a30a35b22e3', 'Rivotril 2mg ', 'Rivotril 2mg pills ', 'rivotril-2mg', 'https://i.ibb.co/sdnCzFdQ/Buy-rivotril-2mg.png', '6a085e3da3ed0a30a35b22df', 1, 0, 1, '[\"Popular SSRI medication\",\"Helps improve mood and sleep\",\"US to US delivery\",\"Low price guaranteed\",\"Trusted generic medicine\"]', '[{\"label\":\"180 pills \",\"price\":349,\"mrp\":null},{\"label\":\"\",\"price\":489,\"mrp\":null}]', '[\"fluoxetine\",\"prozac\",\"depression\",\"ssri\"]', '\n        <h2>Fluoxetine 20mg Capsules</h2>\n        <p>\n          Fluoxetine is widely used to treat depression,\n          OCD, panic disorder, and anxiety.\n        </p>\n      ', '2026-05-16 12:08:29.811', '2026-08-03 18:47:28.986');
REPLACE INTO `products` (`_id`, `name`, `fullName`, `slug`, `image`, `category`, `isAvailable`, `onFooter`, `onSale`, `features`, `packages`, `tags`, `description`, `createdAt`, `updatedAt`) VALUES ('6a085e3da3ed0a30a35b22e4', 'Bensedin', 'Bensedin 10mg pills', 'bensedin-10mg', 'https://i.ibb.co/tpwptsTB/bensedin-10-mg.png', '6a085e3da3ed0a30a35b22df', 1, 1, 1, '[\"Used for anxiety and panic disorders\",\"Trending anxiety medication\",\"Quick delivery in the USA\",\"Secure packaging\",\"Affordable rates\"]', '[{\"label\":\"180 pills \",\"price\":319,\"mrp\":95},{\"label\":\"180 pills \",\"price\":419,\"mrp\":null}]', '[\"alprazolam\",\"xanax\",\"anxiety\",\"panic-disorder\"]', '\n        <h2>Alprazolam 1mg Tablets</h2>\n        <p>\n          Alprazolam helps manage anxiety disorders,\n          panic attacks, and stress symptoms.\n        </p>\n      ', '2026-05-16 12:08:29.812', '2026-08-03 19:05:44.632');
REPLACE INTO `products` (`_id`, `name`, `fullName`, `slug`, `image`, `category`, `isAvailable`, `onFooter`, `onSale`, `features`, `packages`, `tags`, `description`, `createdAt`, `updatedAt`) VALUES ('6a085e3da3ed0a30a35b22e5', 'Ksalol 1mg', 'ksalol 1mg pills ', 'ksalol-1mg', 'https://i.ibb.co/kVbHHKpx/ksalol-1mg.png', '6a085e3da3ed0a30a35b22df', 1, 0, 0, '[\"Helps relieve anxiety and muscle spasms\",\"Long trusted medication\",\"US domestic shipping\",\"Top quality tablets\",\"Best value packs\"]', '[{\"label\":\"180 Pills\",\"price\":389,\"mrp\":65},{\"label\":\"180 pills \",\"price\":590,\"mrp\":null}]', '[\"diazepam\",\"valium\",\"anxiety\"]', '\n        <h2>Diazepam 5mg Tablets</h2>\n        <p>\n          Diazepam is used for anxiety disorders,\n          alcohol withdrawal, and muscle spasms.\n        </p>\n      ', '2026-05-16 12:08:29.812', '2026-08-03 19:13:42.933');
REPLACE INTO `products` (`_id`, `name`, `fullName`, `slug`, `image`, `category`, `isAvailable`, `onFooter`, `onSale`, `features`, `packages`, `tags`, `description`, `createdAt`, `updatedAt`) VALUES ('6a085e3da3ed0a30a35b22e6', 'Alprablue', 'Alprazolam 0.5mg pills ', 'alprazolam-0.5mg', 'https://i.ibb.co/n8VdGMGg/alprablue-1mg.png', '6a085e3da3ed0a30a35b22df', 1, 1, 1, '[\"Used to treat moderate to severe pain\",\"Trending painkiller medication\",\"Fast delivery in 3-4 days\",\"Lowest price guaranteed\",\"Trusted by repeat customers\"]', '[{\"label\":\"180 pills\",\"price\":289,\"mrp\":null},{\"label\":\"180 pills \",\"price\":489,\"mrp\":null}]', '[\"tramadol\",\"painkiller\",\"pain-relief\"]', '\n        <h2>Tramadol 100mg Tablets</h2>\n        <p>\n          Tramadol is an opioid pain medication\n          used to manage moderate to severe pain.\n        </p>\n      ', '2026-05-16 12:08:29.812', '2026-08-03 19:10:05.141');
REPLACE INTO `products` (`_id`, `name`, `fullName`, `slug`, `image`, `category`, `isAvailable`, `onFooter`, `onSale`, `features`, `packages`, `tags`, `description`, `createdAt`, `updatedAt`) VALUES ('6a085e3da3ed0a30a35b22e7', 'Clonazepam 2mg', 'Clonazepam 2mg pills ', 'clonazepam-2mg', 'https://i.ibb.co/35YK4D09/clonazepam-2mg-USA.png', '6a085e3da3ed0a30a35b22df', 1, 0, 0, '[\"Effective pain management medicine\",\"Reliable prescription medication\",\"US to US shipping available\",\"Discreet packaging\",\"Competitive pricing\"]', '[{\"label\":\"180 Pills\",\"price\":349,\"mrp\":null},{\"label\":\"\",\"price\":549,\"mrp\":null}]', '[\"codeine\",\"painkiller\",\"pain-treatment\"]', '\n        <h2>Codeine 30mg Tablets</h2>\n        <p>\n          Codeine is commonly used for pain relief\n          and cough suppression treatment.\n        </p>\n      ', '2026-05-16 12:08:29.812', '2026-08-03 18:53:45.410');
REPLACE INTO `products` (`_id`, `name`, `fullName`, `slug`, `image`, `category`, `isAvailable`, `onFooter`, `onSale`, `features`, `packages`, `tags`, `description`, `createdAt`, `updatedAt`) VALUES ('6a085e3da3ed0a30a35b22e8', 'Alpz 1mg', 'Alpz 1mg pills ', 'alpz-1mg', 'https://i.ibb.co/tPK00XNT/buy-alpz.png', '6a085e3da3ed0a30a35b22df', 1, 1, 1, '[\"Used to treat insomnia\",\"Helps improve sleep quality\",\"Fast shipping across the USA\",\"Genuine medication\",\"Popular sleeping pill\"]', '[{\"label\":\"180 Pills\",\"price\":319,\"mrp\":null},{\"label\":\"180 Pills\",\"price\":519,\"mrp\":null}]', '[\"zolpidem\",\"sleeping-pill\",\"insomnia\"]', '\n        <h2>Zolpidem 10mg Tablets</h2>\n        <p>\n          Zolpidem helps people with insomnia\n          fall asleep faster and sleep longer.\n        </p>\n      ', '2026-05-16 12:08:29.812', '2026-08-03 19:18:30.051');
REPLACE INTO `products` (`_id`, `name`, `fullName`, `slug`, `image`, `category`, `isAvailable`, `onFooter`, `onSale`, `features`, `packages`, `tags`, `description`, `createdAt`, `updatedAt`) VALUES ('6a085e3da3ed0a30a35b22e9', 'Xanax Alko 1mg', 'Xanax Alko 1mg Tablets', 'xanax-alko-1mg', 'https://i.ibb.co/Qv5G17VN/xanax-1mg.png', '6a085e3da3ed0a30a35b22df', 1, 0, 1, '[\"Short-term insomnia treatment\",\"Improves sleep cycle\",\"US domestic delivery\",\"High-quality tablets\",\"Trusted sleep medication\"]', '[{\"label\":\"180 pills \",\"price\":300,\"mrp\":null},{\"label\":\"180 pills \",\"price\":600,\"mrp\":null}]', '[\"zopiclone\",\"sleep\",\"insomnia\"]', '\n        <h2>Zopiclone 7.5mg Tablets</h2>\n        <p>\n          Zopiclone is prescribed for short-term\n          treatment of sleeping problems.\n        </p>\n      ', '2026-05-16 12:08:29.812', '2026-08-03 19:16:20.522');
REPLACE INTO `products` (`_id`, `name`, `fullName`, `slug`, `image`, `category`, `isAvailable`, `onFooter`, `onSale`, `features`, `packages`, `tags`, `description`, `createdAt`, `updatedAt`) VALUES ('6a70eb360424ab09dc8e138e', 'Zoltrate 10mg', 'Zoltrate 10mg pills ', 'zoltrate-10mg', 'https://i.ibb.co/M4NcMHH/zoltrate-10mg.png', '6a085e3da3ed0a30a35b22e1', 1, 1, 1, '[\"Effective Sleeping Pills to Treat Insomnia\",\"Trending Sleeping Tablet: Sold 340 Packs in last 30 days\",\"Genuine Medication\",\"US To US Delivery in 3-4 Days\",\"Lowest Price Guaranteed (Without Prescription)\"]', '[{\"label\":\"180 pills\",\"price\":349,\"mrp\":0},{\"label\":\"360 pills\",\"price\":519,\"mrp\":0}]', '[\"Sleeping\"]', '\n        <h2>Zopiclone 7.5mg Tablets</h2>\n        <p>\n          Zopiclone is prescribed for short-term\n          treatment of sleeping problems.\n        </p>\n      ', '2026-08-03 19:25:42.461', '2026-12-17 17:27:08.904');
REPLACE INTO `products` (`_id`, `name`, `fullName`, `slug`, `image`, `category`, `isAvailable`, `onFooter`, `onSale`, `features`, `packages`, `tags`, `description`, `createdAt`, `updatedAt`) VALUES ('6a70ed8398bb3e555aa9fb33', 'Hemofarm Belbien 10mg', 'Hemofarm Belbien 10mg pills', 'hemofarm-belbien-10mg', 'https://i.ibb.co/xtvhcpzr/Belbien-1.png', '6a085e3da3ed0a30a35b22e1', 1, 1, 1, '[\"Effective Sleeping Pills to Treat Insomnia\",\"Trending Sleeping Tablet: Sold 1040 Packs in last 30 days\",\"Genuine Medication\",\"US To US Delivery in 3-4 Days\",\"Lowest Price Guaranteed (Without Prescription)\"]', '[{\"label\":\"180 pills\",\"price\":389,\"mrp\":38},{\"label\":\"180 pills \",\"price\":589,\"mrp\":589}]', '[\"Effective Sleeping Pills to Treat Insomnia Trending Sleeping Tablet: Sold 1040 Packs in last 30 days Genuine Medication US To US Delivery in 3-4 Days Lowest Price Guaranteed (Without Prescription)\"]', '', '2026-08-03 19:35:31.252', '2026-08-03 19:35:31.252');
REPLACE INTO `products` (`_id`, `name`, `fullName`, `slug`, `image`, `category`, `isAvailable`, `onFooter`, `onSale`, `features`, `packages`, `tags`, `description`, `createdAt`, `updatedAt`) VALUES ('6a76180d50717638b1254740', 'Citra 100mg', 'Citra 100mg 180 pills ', 'citra-100mg', 'https://i.ibb.co/MDq271Kk/citra-100.png', '6a085e3da3ed0a30a35b22e0', 1, 1, 1, '[\"Effective Painkillers to Treat Chronic Pain\",\"Trending Painkiller: Sold 424 Packs in last 30 days\",\"Genuine Medication\",\"US To US Delivery in 3-4 Days\",\"Lowest Price Guaranteed (Without Prescription)\"]', '[{\"label\":\"180 pills \",\"price\":279,\"mrp\":null},{\"label\":\"180 pills \",\"price\":579,\"mrp\":null}]', '[]', '', '2026-08-07 17:38:21.068', '2026-08-07 17:38:38.990');
REPLACE INTO `products` (`_id`, `name`, `fullName`, `slug`, `image`, `category`, `isAvailable`, `onFooter`, `onSale`, `features`, `packages`, `tags`, `description`, `createdAt`, `updatedAt`) VALUES ('6a7618d750717638b1254741', 'Tapentadol 100mg', 'Tapentadol 100mg 180 pills ', 'tapentadol-100mg', 'https://i.ibb.co/ZzhZ2px4/Topdol-Tapentadol.png', '6a085e3da3ed0a30a35b22e0', 1, 1, 1, '[\"Effective Painkillers to Treat Chronic Pain\",\"Trending Painkiller: Sold 1050 Packs in last 30 days\",\"Genuine Medication\",\"US To US Delivery in 3-4 Days\",\"Lowest Price Guaranteed (Without Prescription)\"]', '[{\"label\":\"180 pills \",\"price\":279,\"mrp\":null},{\"label\":\"180 pills \",\"price\":479,\"mrp\":null}]', '[]', '', '2026-08-07 17:41:43.203', '2026-08-07 17:41:59.959');
REPLACE INTO `products` (`_id`, `name`, `fullName`, `slug`, `image`, `category`, `isAvailable`, `onFooter`, `onSale`, `features`, `packages`, `tags`, `description`, `createdAt`, `updatedAt`) VALUES ('6a76194d50717638b1254742', 'Hydrocodone 10mg', 'Hydrocodone 10mg 180 pills ', 'hydrocodone-10mg', 'https://i.ibb.co/67StvCwz/hydro-10.png', '6a085e3da3ed0a30a35b22e0', 1, 1, 1, '[\"Hydrocodone is used to treat moderate to severe pain.\",\"Trending Painkiller: Sold 950 Packs in last 30 days\",\"Genuine Medication\",\"US To US Delivery in 3-4 Days\",\"Lowest Price Guaranteed (Without Prescription)\"]', '[{\"label\":\"180 pills \",\"price\":279,\"mrp\":null},{\"label\":\"180 pills \",\"price\":579,\"mrp\":null}]', '[]', '', '2026-08-07 17:43:41.596', '2026-08-07 17:44:43.193');
REPLACE INTO `products` (`_id`, `name`, `fullName`, `slug`, `image`, `category`, `isAvailable`, `onFooter`, `onSale`, `features`, `packages`, `tags`, `description`, `createdAt`, `updatedAt`) VALUES ('6a761a1260cfc0d0d6759e5a', 'Belladol 100mg Tramadol', 'Belladol 100mg Tramadol 180 pills ', 'belladol-100mg-tramadol', 'https://i.ibb.co/KpfJBn4w/bella-01.png', '6a085e3da3ed0a30a35b22e0', 1, 0, 1, '[\"Effective Painkillers to Treat Chronic Pain\",\"Trending Painkiller: Sold 245 Packs in last 30 days\",\"Genuine Tramadol Medication\",\"US To US Delivery in 3-4 Days\",\"Lowest Price Guaranteed (Without Prescription)\"]', '[{\"label\":\"180 pills \",\"price\":279,\"mrp\":null},{\"label\":\"180 pills \",\"price\":579,\"mrp\":null}]', '[]', '', '2026-08-07 17:46:58.180', '2026-08-07 17:47:08.100');
REPLACE INTO `products` (`_id`, `name`, `fullName`, `slug`, `image`, `category`, `isAvailable`, `onFooter`, `onSale`, `features`, `packages`, `tags`, `description`, `createdAt`, `updatedAt`) VALUES ('6a761af160cfc0d0d6759e5d', 'Clovidol 100mg', 'Clovidol 100mg 180 pills ', 'clovidol-100mg', 'https://i.ibb.co/BK6ZpmYZ/clovidol-100mg.png', '6a085e3da3ed0a30a35b22e0', 1, 0, 1, '[\"Effective Painkillers to Treat Chronic Pain\",\"Trending Painkiller: Sold 1245 Packs in last 30 days\",\"Genuine Medication\",\"US To US Delivery in 3-4 Days\",\"Lowest Price Guaranteed (Without Prescription)\"]', '[{\"label\":\"180 pills \",\"price\":279,\"mrp\":null},{\"label\":\"180 pills \",\"price\":579,\"mrp\":null}]', '[]', '', '2026-08-07 17:50:41.664', '2026-08-07 17:50:58.340');
REPLACE INTO `products` (`_id`, `name`, `fullName`, `slug`, `image`, `category`, `isAvailable`, `onFooter`, `onSale`, `features`, `packages`, `tags`, `description`, `createdAt`, `updatedAt`) VALUES ('6a763fe563b2d376272f6ff8', 'Codeine Phosphate', 'Codeine Phosphate 30mg', 'codeine-phosphate-30-mg', 'https://i.ibb.co/zTDdK6HY/codeine.png', '6a085e3da3ed0a30a35b22e0', 1, 1, 1, '[\"Effective Painkillers to Treat Pain\",\"Trending Painkiller: Sold 359 Packs in last 30 days\",\"Genuine Medication\",\"US To US Delivery in 3-4 Days\",\"Lowest Price Guaranteed (Without Prescription)\"]', '[{\"label\":\"180 pills \",\"price\":279,\"mrp\":null},{\"label\":\"180 pills \",\"price\":579,\"mrp\":null}]', '[]', '', '2026-08-07 20:28:21.200', '2026-08-07 20:28:41.395');
REPLACE INTO `products` (`_id`, `name`, `fullName`, `slug`, `image`, `category`, `isAvailable`, `onFooter`, `onSale`, `features`, `packages`, `tags`, `description`, `createdAt`, `updatedAt`) VALUES ('6a76409563b2d376272f6ffc', 'Dihydrocodeine 30 mg', 'Dihydrocodeine 30 mg', 'dihydrocodeine-30-mg', 'https://i.ibb.co/F4Qfd664/dihydrocodom.png', '6a085e3da3ed0a30a35b22e0', 1, 0, 1, '[\"Effective Painkillers to Treat Pain\",\"Trending Painkiller: Sold 359 Packs in last 30 days\",\"Genuine Medication\",\"US To US Delivery in 3-4 Days\",\"Lowest Price Guaranteed (Without Prescription)\"]', '[{\"label\":\"180 pills \",\"price\":290,\"mrp\":null},{\"label\":\"180 pills \",\"price\":490,\"mrp\":null}]', '[]', '', '2026-08-07 20:31:17.182', '2026-08-07 20:31:28.254');
REPLACE INTO `products` (`_id`, `name`, `fullName`, `slug`, `image`, `category`, `isAvailable`, `onFooter`, `onSale`, `features`, `packages`, `tags`, `description`, `createdAt`, `updatedAt`) VALUES ('6a76412163b2d376272f6ffd', 'Ol Tram 100mg', 'Ol Tram 100mg', 'ol-tram-100mg', 'https://i.ibb.co/pj1vvTSz/oltram-100mg.png', '6a085e3da3ed0a30a35b22e0', 1, 0, 1, '[\"Effective Painkillers to Treat Pain\",\"Trending Painkiller: Sold 524 Packs in last 30 days\",\"Genuine Medication\",\"US To US Delivery in 3-4 Days\",\"Lowest Price Guaranteed (Without Prescription)\"]', '[{\"label\":\"180 pills \",\"price\":279,\"mrp\":null},{\"label\":\"180 pills \",\"price\":560,\"mrp\":null}]', '[]', '', '2026-08-07 20:33:37.340', '2026-08-07 20:33:47.505');
REPLACE INTO `products` (`_id`, `name`, `fullName`, `slug`, `image`, `category`, `isAvailable`, `onFooter`, `onSale`, `features`, `packages`, `tags`, `description`, `createdAt`, `updatedAt`) VALUES ('6a7641ab5f6c8ee15a754a0c', 'Tapdol Tapentadol', 'Tapdol Tapentadol', 'tapdol-tapentadol', 'https://i.ibb.co/YBwx2ZcW/topdol-100.png', '6a085e3da3ed0a30a35b22e0', 1, 0, 1, '[\"Effective Painkillers to Treat Pain\",\"Trending Painkiller: Sold 359 Packs in last 30 days\",\"Genuine Medication\",\"US To US Delivery in 3-4 Days\",\"Lowest Price Guaranteed (Without Prescription)\"]', '[{\"label\":\"180 pills \",\"price\":270,\"mrp\":null},{\"label\":\"180 pills \",\"price\":590,\"mrp\":null}]', '[]', '', '2026-08-07 20:35:55.430', '2026-08-07 20:36:04.732');
REPLACE INTO `products` (`_id`, `name`, `fullName`, `slug`, `image`, `category`, `isAvailable`, `onFooter`, `onSale`, `features`, `packages`, `tags`, `description`, `createdAt`, `updatedAt`) VALUES ('6a76422b5f6c8ee15a754a0d', 'Trakem Tramadol 100mg', 'Trakem Tramadol 100mg', 'trakem-tramadol-100mg', 'https://i.ibb.co/fd7qSy2K/trakem-100.png', '6a085e3da3ed0a30a35b22e0', 1, 0, 1, '[\"Effective Painkillers to Treat Pain\",\"Trending Painkiller: Sold 359 Packs in last 30 days\",\"Genuine Medication\",\"US To US Delivery in 3-4 Days\",\"Lowest Price Guaranteed (Without Prescription)\"]', '[{\"label\":\"180 pills \",\"price\":279,\"mrp\":null},{\"label\":\"180 pills \",\"price\":490,\"mrp\":null}]', '[]', '', '2026-08-07 20:38:03.328', '2026-08-07 20:38:11.926');
REPLACE INTO `products` (`_id`, `name`, `fullName`, `slug`, `image`, `category`, `isAvailable`, `onFooter`, `onSale`, `features`, `packages`, `tags`, `description`, `createdAt`, `updatedAt`) VALUES ('6a7642c463b2d376272f6ffe', 'OL tram 100mg Loose Pills', 'OL tram 100mg Loose Pills', 'ol-tram-100mg-loose-pills', 'https://i.ibb.co/21VQmzzN/ol-tram-loose-pills.png', '6a085e3da3ed0a30a35b22e0', 1, 0, 1, '[\"Effective Painkillers to Treat Pain\",\"Trending Painkiller: Sold 650 Packs in last 30 days\",\"Genuine Medication\",\"US To US Delivery in 3-4 Days\",\"Lowest Price Guaranteed (Without Prescription)\"]', '[{\"label\":\"180 pills \",\"price\":270,\"mrp\":null},{\"label\":\"180 pills \",\"price\":579,\"mrp\":null}]', '[]', '', '2026-08-07 20:40:36.677', '2026-08-07 20:40:51.450');
REPLACE INTO `products` (`_id`, `name`, `fullName`, `slug`, `image`, `category`, `isAvailable`, `onFooter`, `onSale`, `features`, `packages`, `tags`, `description`, `createdAt`, `updatedAt`) VALUES ('6a764325fa0b6be5c043ae4a', 'Oxycodone 30mg ', 'Oxycodone 30mg', 'oxycodone-30mg', 'https://i.ibb.co/FbZDztY4/oxy-30mg.png', '6a085e3da3ed0a30a35b22e0', 1, 0, 1, '[\"Oxycodone is used to treat moderate to severe pain.\",\"Trending Painkiller: Sold 650 Packs in last 30 days\",\"Genuine Medication\",\"US To US Delivery in 3-4 Days\",\"Lowest Price Guaranteed (Without Prescription)\"]', '[{\"label\":\"180 pills \",\"price\":279,\"mrp\":null},{\"label\":\"180 pills \",\"price\":579,\"mrp\":null}]', '[]', '', '2026-08-07 20:42:13.232', '2026-08-07 20:42:22.761');
REPLACE INTO `products` (`_id`, `name`, `fullName`, `slug`, `image`, `category`, `isAvailable`, `onFooter`, `onSale`, `features`, `packages`, `tags`, `description`, `createdAt`, `updatedAt`) VALUES ('6a76439a5f6c8ee15a754a0e', 'Jpdol Tramadol 100mg', 'Jpdol Tramadol 100mg', 'jpdol-tramadol-100mg', 'https://i.ibb.co/PZCDbMdw/jpdol-100.png', '6a085e3da3ed0a30a35b22e0', 1, 0, 1, '[\"Pain reliever used for moderate to severe pain\",\"Trending Painkiller: Sold 655 Packs in last 30 days\",\"Genuine Medication\",\"US To US Delivery in 3-4 Days\",\"Lowest Price Guaranteed (Without Prescription)\"]', '[{\"label\":\"180 pills \",\"price\":279,\"mrp\":null},{\"label\":\"180 pills \",\"price\":579,\"mrp\":null}]', '[]', '', '2026-08-07 20:44:10.768', '2026-08-07 20:44:18.451');
REPLACE INTO `products` (`_id`, `name`, `fullName`, `slug`, `image`, `category`, `isAvailable`, `onFooter`, `onSale`, `features`, `packages`, `tags`, `description`, `createdAt`, `updatedAt`) VALUES ('6a7643ff5f6c8ee15a754a0f', 'Pain O Soma 350mg (carisoprodol)', 'Pain O Soma 350mg (carisoprodol)', 'pain-o-soma-350mg-(carisoprodol)', 'https://i.ibb.co/ksnCt9g9/Pain-o-soma.png', '6a085e3da3ed0a30a35b22e0', 1, 0, 1, '[\"Carisoprodol is used short-term to treat muscle pain and discomfort.\",\"Trending Painkiller: Sold 630 Packs in last 30 days\",\"Genuine Medication\",\"US To US Delivery in 3-4 Days\",\"Lowest Price Guaranteed (Without Prescription)\"]', '[{\"label\":\"180 pills \",\"price\":279,\"mrp\":null},{\"label\":\"180 pills \",\"price\":479,\"mrp\":null}]', '[]', '', '2026-08-07 20:45:51.096', '2026-08-07 20:46:00.015');

-- Data for table `users`
REPLACE INTO `users` (`_id`, `firstName`, `lastName`, `email`, `password`, `phone`, `address`, `city`, `state`, `zip`, `country`, `isAdmin`, `failedLoginAttempts`, `lockUntil`, `createdAt`, `updatedAt`) VALUES ('6a78f5666836c47f25e766c3', 'System', 'Admin', 'admin@pharmauniversal.com', '$2b$10$Ha/PUBpDKIDbG6bIy0upUu5U95IZ9QWRvcrctvNkKXjlTTRvsrVDe', NULL, NULL, NULL, NULL, NULL, 'United States (US)', 1, 0, NULL, '2026-08-09 21:47:18.648', '2026-12-22 07:07:27.262');

-- Data for table `orders`
REPLACE INTO `orders` (`_id`, `user`, `items`, `billingDetails`, `totalAmount`, `status`, `paymentMethod`, `createdAt`, `updatedAt`) VALUES ('6ae56ac6140c8d8b9fa7bbf4', NULL, '[{\"product\":\"6a76422b5f6c8ee15a754a0d\",\"name\":\"Trakem Tramadol 100mg\",\"image\":\"https://i.ibb.co/fd7qSy2K/trakem-100.png\",\"selectedPackage\":{\"price\":279},\"quantity\":1,\"_id\":\"6ae56ac6140c8d8b9fa7bbf5\"}]', '{\"firstName\":\"William \",\"lastName\":\"Stewart\",\"email\":\"pstewart619@yahoo.com\",\"phone\":\"3144988500\",\"address\":\"11204 Furnace Creek Rd\",\"city\":\"Potosi\",\"state\":\"MO\",\"zip\":\"63664\",\"country\":\"United States (US)\"}', 279, 'Processing', 'CashApp, Zelle, Venmo & Western Union', '2026-10-31 04:12:54.155', '2026-11-30 15:11:10.168');

-- Data for table `settings`
REPLACE INTO `settings` (`_id`, `settingKey`, `value`, `description`, `createdAt`, `updatedAt`) VALUES ('6a085e3ea3ed0a30a35b22ea', 'smtp_config', '{\"host\":\"smtp-relay.brevo.com\",\"port\":587,\"secure\":false,\"auth\":{\"user\":\"ab70bc001@smtp-brevo.com\",\"pass\":\"bskVuxTsQdQFk2z\"},\"senderName\":\"PharmaUniversal\",\"senderEmail\":\"noreply@pharmauniversal.shop\"}', 'SMTP Configuration for sending emails', '2026-05-16 12:08:30.017', '2026-05-20 01:50:10.274');
REPLACE INTO `settings` (`_id`, `settingKey`, `value`, `description`, `createdAt`, `updatedAt`) VALUES ('6a085e3ea3ed0a30a35b22eb', 'admin_notify_email', '\"sahilraz9265@gmail.com\"', 'Email address to notify admin of new orders', '2026-05-16 12:08:30.018', '2026-05-20 01:49:03.415');
REPLACE INTO `settings` (`_id`, `settingKey`, `value`, `description`, `createdAt`, `updatedAt`) VALUES ('6b2a23a1c82a19fb71931b08', 'ai_chat_providers', '[]', 'Configured AI operator keys & models for PharmaAssist AI', '2026-12-22 07:15:45.698', '2026-12-22 07:15:45.698');

-- Data for table `offers`
REPLACE INTO `offers` (`_id`, `title`, `subtitle`, `code`, `discountText`, `badgeText`, `link`, `image`, `accentColor`, `validUntil`, `isActive`, `priority`, `createdAt`, `updatedAt`) VALUES ('6b240bf07195357273347da4', 'First Order Welcome Savings', 'Instant discount on all Pain Relief, Sleep & Anxiety medications across USA & UK.', 'WELCOME15', '15% OFF', 'NEW CUSTOMER', '/shop', '', '#7CB342', NULL, 1, 3, '2026-12-17 16:21:04.431', '2026-12-17 16:21:04.431');
REPLACE INTO `offers` (`_id`, `title`, `subtitle`, `code`, `discountText`, `badgeText`, `link`, `image`, `accentColor`, `validUntil`, `isActive`, `priority`, `createdAt`, `updatedAt`) VALUES ('6b240bf07195357273347da5', 'Express Tracked Delivery Deal', 'Complimentary discreet express shipping to USA, London & across the United Kingdom.', 'FREESHIP', 'FREE SHIPPING', 'USA & UK', '/delivery-policy', '', '#2E7D32', NULL, 1, 2, '2026-12-17 16:21:04.432', '2026-12-17 16:21:04.432');
REPLACE INTO `offers` (`_id`, `title`, `subtitle`, `code`, `discountText`, `badgeText`, `link`, `image`, `accentColor`, `validUntil`, `isActive`, `priority`, `createdAt`, `updatedAt`) VALUES ('6b240bf07195357273347da6', 'Bulk Pack Value Bundle', 'Save up to 25% when ordering 90+ pill packages on select bestsellers.', 'BULK25', 'UP TO 25% OFF', 'BEST VALUE', '/shop', '', '#0f172a', NULL, 1, 1, '2026-12-17 16:21:04.433', '2026-12-17 16:21:04.433');

-- Data for table `blogs`
REPLACE INTO `blogs` (`_id`, `title`, `slug`, `excerpt`, `content`, `image`, `author`, `category`, `tags`, `isPublished`, `publishedAt`, `createdAt`, `updatedAt`) VALUES ('6b240bf07195357273347da7', 'HOW QUICKLY DOES ANXIETY MEDICINE WORK?', 'how-quickly-does-anxiety-medicine-work', 'Understanding onset timelines, dosage consistency, and safe practices when starting modern anxiety treatments.', 'Anxiety treatments vary in how rapidly they take effect depending on their pharmacological class and individual metabolism. Fast-acting options may bring noticeable calm within 30 to 60 minutes, while maintenance therapies build steady support over 2 to 4 weeks. Always consult a licensed healthcare provider before adjusting your schedule.', 'https://pharmauniversal.com/wp-content/uploads/2024/02/How-Quickly-Does-Anxiety-Medicine-Work.jpg', 'Dr. Jane Doe', 'Anxiety', '[\"anxiety\",\"medication\",\"usa\",\"uk\"]', 1, '2026-02-13 00:00:00.000', '2026-12-17 16:21:04.569', '2026-12-17 16:21:04.569');
REPLACE INTO `blogs` (`_id`, `title`, `slug`, `excerpt`, `content`, `image`, `author`, `category`, `tags`, `isPublished`, `publishedAt`, `createdAt`, `updatedAt`) VALUES ('6b240bf07195357273347da9', 'SOCIAL ANXIETY AFTER COVID ERA: CAUSES & BEST NEW TREATMENTS', 'social-anxiety-after-covid-era-causes-best-new-treatments', 'Why social re-entry heightened anxiety worldwide and which evidence-based therapies help restore confidence.', 'Extended isolation reshaped everyday social comfort for millions across the US, UK, and Europe. Combining structured cognitive strategies with targeted therapeutic support has helped many patients rebuild social ease safely and sustainably.', 'https://pharmauniversal.com/wp-content/uploads/2023/12/Social-Anxiety-After-Covid-Era.jpg', 'Dr. Jane Doe', 'Mental Health', '[\"social anxiety\",\"wellness\",\"mental health\"]', 1, '2025-12-13 00:00:00.000', '2026-12-17 16:21:04.570', '2026-12-17 16:21:04.570');
REPLACE INTO `blogs` (`_id`, `title`, `slug`, `excerpt`, `content`, `image`, `author`, `category`, `tags`, `isPublished`, `publishedAt`, `createdAt`, `updatedAt`) VALUES ('6b240bf07195357273347da8', 'ZOPICLONE FOR SLEEP: MECHANISM, BENEFITS & DRAWBACKS', 'zopiclone-for-sleep-mechanism-benefits-drawbacks', 'A closer look at how zopiclone supports restorative sleep cycles, recommended duration, and key safety guidelines.', 'Zopiclone targets GABA receptors in the central nervous system to help reduce sleep onset latency and minimize nighttime awakenings. Short-term use combined with healthy sleep hygiene delivers the best outcomes for insomnia management across adult patients.', 'https://pharmauniversal.com/wp-content/uploads/2024/01/Zopiclone-For-Sleep-Mechanism-Benefits-Drawbacks.jpg', 'Dr. Jane Doe', 'Sleep', '[\"zopiclone\",\"insomnia\",\"sleep\"]', 1, '2026-01-20 00:00:00.000', '2026-12-17 16:21:04.570', '2026-12-17 16:21:04.570');

SET FOREIGN_KEY_CHECKS = 1;
