# Pharma Universal — Simple PHP + MySQL Backend (cPanel Ready)

Zero Composer packages, zero `vendor/`, zero MongoDB extension required—just plain PHP 8.1+ with built-in MySQL (`pdo_mysql`) and one `.htaccess`.

## Files

| File | Purpose |
| --- | --- |
| `.htaccess` | Single `.htaccess` — blocks `.env`, `.sql`, helper files; passes `Authorization` header; routes `/api/*` to `index.php` |
| `index.php` | All storefront, auth, order, chat, translation, SEO, and admin routes (1:1 with `api/server.js`) |
| `config.php` | `.env` loader, MySQL PDO connection, row serializers, CORS, JWT (HS256), bcrypt auth, rate limiter, SSE event queue |
| `mail.php` | Pure-PHP SMTP client (SSL 465 / STARTTLS 587) for order confirmation emails |
| `chat.php` | PharmaAssist AI (OpenRouter / Gemini / OpenAI / AgentRouter / Custom + deterministic fallback) |
| `seo.php` | Dynamic `robots.txt` and `sitemap.xml` |
| `seed.sql` | Full schema + data exported from your MongoDB database (ready to import in phpMyAdmin) |
| `.env.example` | Environment template for MySQL credentials & `JWT_SECRET` |

## Deploy on cPanel (Shared Hosting)

1. **Create a MySQL Database & User in cPanel:**
   - Open **cPanel → MySQL Databases**, create a database and user, and assign **ALL PRIVILEGES**.

2. **Import your data via phpMyAdmin:**
   - Open **cPanel → phpMyAdmin**, select your new database, click **Import**, choose `api-php/seed.sql`, and click **Go**.
   - *(Tip: Do not leave `seed.sql` publicly accessible—`.htaccess` already blocks `*.sql`, and you can delete it from the server after importing.)*

3. **Build & upload the frontend:**
   ```bash
   npm run build
   ```
   Upload the **contents** of `dist/` directly into `public_html/`.
   *(Because the frontend now uses clean `BrowserRouter` URLs for SEO, add a fallback rule in `public_html/.htaccess` if deploying on cPanel:)*
   ```apache
   <IfModule mod_rewrite.c>
     RewriteEngine On
     RewriteRule ^(sitemap\.xml|robots\.txt)$ api/index.php [L]
     RewriteCond %{REQUEST_URI} !^/api/
     RewriteCond %{REQUEST_FILENAME} !-f
     RewriteCond %{REQUEST_FILENAME} !-d
     RewriteRule ^ index.html [L]
   </IfModule>
   ```

4. **Upload the PHP backend:**
   Upload the contents of `api-php/` (including `.htaccess`) into `public_html/api/`.

5. **Configure `.env`:**
   Copy `public_html/api/.env.example` to `public_html/api/.env` and fill in `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASS`, `JWT_SECRET` (32+ random chars), and `CORS_ORIGINS`.

6. **Required PHP extensions (already enabled on almost every cPanel):**
   `pdo_mysql`, `curl`, `json`, `openssl` (PHP 8.1+).
