import {json,fail,sessionUser,log,id} from '../../_lib/core.js';

const readBody=async request=>{try{const raw=await request.text();if(raw.length>20000)return {};return JSON.parse(raw)}catch{return {}}};
const clean=(v,max=120)=>String(v??'').trim().slice(0,max);
const money=v=>Number.isFinite(Number(v))&&Number(v)>=0&&Number(v)<=1000000&&Math.round(Number(v)*100)===Number(v)*100;
async function ensureStore(env){
 await env.DB.prepare("CREATE TABLE IF NOT EXISTS store_categories(id TEXT PRIMARY KEY,name TEXT NOT NULL UNIQUE,slug TEXT NOT NULL UNIQUE,description TEXT NOT NULL DEFAULT '',sort_order INTEGER NOT NULL DEFAULT 0,active INTEGER NOT NULL DEFAULT 1,created_at TEXT NOT NULL,updated_at TEXT NOT NULL)").run();
 await env.DB.prepare("CREATE TABLE IF NOT EXISTS store_products(id TEXT PRIMARY KEY,category_id TEXT NOT NULL REFERENCES store_categories(id),name TEXT NOT NULL,brand TEXT NOT NULL DEFAULT '',model_number TEXT NOT NULL,sku TEXT NOT NULL UNIQUE,description TEXT NOT NULL DEFAULT '',price REAL NOT NULL CHECK(price>=0),compare_at_price REAL,image_url TEXT,attributes_json TEXT NOT NULL DEFAULT '{}',stock_quantity INTEGER NOT NULL DEFAULT 0 CHECK(stock_quantity>=0),active INTEGER NOT NULL DEFAULT 1,created_at TEXT NOT NULL,updated_at TEXT NOT NULL)").run();
 await env.DB.prepare("CREATE TABLE IF NOT EXISTS store_orders(id TEXT PRIMARY KEY,order_no TEXT NOT NULL UNIQUE,customer_name TEXT NOT NULL,customer_phone TEXT NOT NULL,customer_email TEXT,items_json TEXT NOT NULL,total REAL NOT NULL,status TEXT NOT NULL DEFAULT 'جديد',notes TEXT NOT NULL DEFAULT '',created_at TEXT NOT NULL,updated_at TEXT NOT NULL)").run();
 const orderCols=await env.DB.prepare("PRAGMA table_info(store_orders)").all();
 const colNames=new Set((orderCols.results||[]).map(x=>x.name));
 if(!colNames.has('delivery_address'))await env.DB.prepare("ALTER TABLE store_orders ADD COLUMN delivery_address TEXT NOT NULL DEFAULT ''").run();
 if(!colNames.has('payment_method'))await env.DB.prepare("ALTER TABLE store_orders ADD COLUMN payment_method TEXT NOT NULL DEFAULT 'الدفع عند الاستلام'").run();
 if(!colNames.has('payment_status'))await env.DB.prepare("ALTER TABLE store_orders ADD COLUMN payment_status TEXT NOT NULL DEFAULT 'غير محصل'").run();
 await env.DB.prepare("CREATE TABLE IF NOT EXISTS store_stock_movements(id TEXT PRIMARY KEY,product_id TEXT NOT NULL REFERENCES store_products(id),movement_type TEXT NOT NULL,quantity_change INTEGER NOT NULL,quantity_after INTEGER NOT NULL,reason TEXT NOT NULL,created_by TEXT NOT NULL,created_at TEXT NOT NULL)").run();
 const productCols=await env.DB.prepare("PRAGMA table_info(store_products)").all();
 const productNames=new Set((productCols.results||[]).map(x=>x.name));
 if(!productNames.has('wholesale_price'))await env.DB.prepare("ALTER TABLE store_products ADD COLUMN wholesale_price REAL").run();
 if(!productNames.has('supplier_name'))await env.DB.prepare("ALTER TABLE store_products ADD COLUMN supplier_name TEXT NOT NULL DEFAULT ''").run();
 if(!productNames.has('minimum_wholesale_quantity'))await env.DB.prepare("ALTER TABLE store_products ADD COLUMN minimum_wholesale_quantity INTEGER NOT NULL DEFAULT 1").run();
 await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_store_products_category_active ON store_products(category_id,active,name)").run();
 await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_store_stock_product_created ON store_stock_movements(product_id,created_at)").run();
 const defaults=[['computers','أجهزة الكمبيوتر','computers','أجهزة مكتبية ومحطات عمل ولابتوبات',1],['monitors','الشاشات','monitors','شاشات العمل والألعاب',2],['cpu','المعالجات','cpu','معالجات Intel وAMD',3],['gpu','كروت الشاشة','gpu','بطاقات الرسوميات',4],['ram','الرامات','ram','ذاكرة الكمبيوتر',5],['storage','التخزين','storage','أقراص SSD وHDD',6],['accessories','الملحقات','accessories','لوحات المفاتيح والفأرات والمحولات',7],['gaming','الألعاب والصوت','gaming','ملحقات الألعاب والصوت',8]];
 const businessDefaults=[['networking','الشبكات والإنترنت','networking','راوترات وشبكات وموزعات اتصال',9],['printers','الطابعات ومستلزماتها','printers','طابعات وأحبار وملصقات',10],['security','المراقبة والأمن','security','كاميرات وأنظمة تسجيل ومراقبة',11],['power','الكهرباء والطاقة','power','UPS وحماية الطاقة والشواحن',12],['office','تجهيزات الشركات والمكاتب','office','شاشات تفاعلية واجتماعات وعرض',13],['pos','أجهزة المحلات والمخازن','pos','نقاط بيع وباركود وتجهيزات جرد',14],['education','تجهيزات المدارس والمؤسسات','education','معدات تعليمية وماسحات ضوئية',15]];
 for(const [idv,name,slug,description,sort] of businessDefaults)await env.DB.prepare("INSERT OR IGNORE INTO store_categories(id,name,slug,description,sort_order,active,created_at,updated_at) VALUES(?,?,?,?,?,1,?,?)").bind(idv,name,slug,description,sort,new Date().toISOString(),new Date().toISOString()).run();
 await env.DB.prepare("CREATE TABLE IF NOT EXISTS store_price_reviews(id TEXT PRIMARY KEY,product_id TEXT NOT NULL REFERENCES store_products(id),observed_price REAL NOT NULL CHECK(observed_price>=0),source_name TEXT NOT NULL,source_url TEXT NOT NULL DEFAULT '',status TEXT NOT NULL DEFAULT 'بانتظار الموافقة',created_at TEXT NOT NULL,reviewed_at TEXT,reviewed_by TEXT)").run();
 await env.DB.prepare("UPDATE store_categories SET active=0,updated_at=? WHERE slug IN ('shoes','electronics','clothing')").bind(new Date().toISOString()).run();
 for(const [idv,name,slug,description,sort] of defaults)await env.DB.prepare("INSERT OR IGNORE INTO store_categories(id,name,slug,description,sort_order,active,created_at,updated_at) VALUES(?,?,?,?,?,1,?,?)").bind(idv,name,slug,description,sort,new Date().toISOString(),new Date().toISOString()).run();

 // Initial technology catalog: quote-only until real supplier prices and stock are verified.
 const catalog=[
 ['computers','لابتوب للدراسة والعمل','متعدد العلامات','لابتوب 14 بوصة','SFV-CAT-LAP14','لابتوب للاستخدام اليومي والدراسة والعمل المكتبي. الماركة والمواصفات النهائية حسب عرض المورد.'],
 ['computers','لابتوب أعمال احترافي','متعدد العلامات','لابتوب أعمال','SFV-CAT-LAPBIZ','لابتوب للأعمال المكتبية والاجتماعات والتنقل. المواصفات والموديل يحددان عند تأكيد المورد.'],
 ['computers','كمبيوتر مكتبي للأعمال','متعدد العلامات','Desktop Business','SFV-CAT-DESKBIZ','جهاز مكتبي للموظفين والمكاتب والأنظمة الإدارية.'],
 ['computers','كمبيوتر ألعاب مكتبي','متعدد العلامات','Gaming Desktop','SFV-CAT-GAMINGPC','كمبيوتر ألعاب بفئات أداء متعددة، وتحدد بطاقة الرسوميات والمعالج وفق الميزانية.'],
 ['computers','محطة عمل احترافية','متعدد العلامات','Workstation','SFV-CAT-WORKSTATION','محطة عمل للتصميم والهندسة والمهام الاحترافية.'],
 ['monitors','شاشة 24 بوصة للعمل','متعدد العلامات','Monitor 24 FHD','SFV-CAT-MON24','شاشة Full HD للاستخدام المكتبي والدراسة.'],
 ['monitors','شاشة 27 بوصة للألعاب','متعدد العلامات','Gaming Monitor 27','SFV-CAT-MON27','شاشة ألعاب 27 بوصة، وتحدد الدقة ومعدل التحديث حسب الموديل المتاح.'],
 ['cpu','معالج Intel للكمبيوتر','Intel','Intel Core Series','SFV-CAT-CPUINT','معالجات Intel لأجهزة الاستخدام اليومي والألعاب والعمل. يحدد رقم الجيل والموديل في عرض السعر.'],
 ['cpu','معالج AMD Ryzen','AMD','AMD Ryzen Series','SFV-CAT-CPUAMD','معالجات AMD Ryzen لفئات متعددة من أجهزة الكمبيوتر.'],
 ['gpu','بطاقة رسومات للألعاب','متعدد العلامات','Graphics Card','SFV-CAT-GPU','بطاقات رسومات NVIDIA GeForce أو AMD Radeon حسب الميزانية والتوفر.'],
 ['ram','ذاكرة RAM للكمبيوتر','متعدد العلامات','DDR4 / DDR5 RAM','SFV-CAT-RAM','ذاكرة DDR4 أو DDR5 بسعات مختلفة، مع التحقق من توافق الجهاز.'],
 ['storage','قرص SSD داخلي','متعدد العلامات','NVMe SSD','SFV-CAT-SSDINT','وحدات تخزين SSD داخلية بسرعات وسعات مختلفة.'],
 ['storage','قرص SSD خارجي','متعدد العلامات','Portable SSD','SFV-CAT-SSDEXT','وحدة تخزين خارجية محمولة للنسخ الاحتياطي ونقل الملفات.'],
 ['accessories','طقم لوحة مفاتيح وماوس','متعدد العلامات','Keyboard Mouse Combo','SFV-CAT-KBMS','طقم عملي للمكتب والدراسة والاستخدام اليومي.'],
 ['accessories','محطة توصيل USB-C','متعدد العلامات','USB-C Dock','SFV-CAT-DOCK','محطة توصيل لتوسيع منافذ اللابتوب وربط الشاشات والملحقات.'],
 ['gaming','سماعة ألعاب','متعدد العلامات','Gaming Headset','SFV-CAT-HEADSET','سماعة للألعاب والاجتماعات والصوت، حسب توافق الجهاز.'],
 ['gaming','كاميرا ويب للاجتماعات','متعدد العلامات','Webcam','SFV-CAT-WEBCAM','كاميرا ويب للاجتماعات والتعليم والعمل عن بعد.'],
 ['accessories','قارئ باركود لنقاط البيع','متعدد العلامات','Barcode Scanner','SFV-CAT-BARCODE','قارئ باركود للمحلات ونقاط البيع، مع التحقق من توافق النظام.'],
 ['accessories','طابعة فواتير حرارية','متعدد العلامات','Thermal Receipt Printer','SFV-CAT-RECEIPT','طابعة فواتير حرارية للمحلات ونقاط البيع.']
 ];
 for(const [slug,name,brand,model,sku,description] of catalog){
  const cat=await env.DB.prepare("SELECT id FROM store_categories WHERE slug=? AND active=1").bind(slug).first();
  if(cat)await env.DB.prepare("INSERT OR IGNORE INTO store_products(id,category_id,name,brand,model_number,sku,description,price,compare_at_price,image_url,attributes_json,stock_quantity,wholesale_price,supplier_name,minimum_wholesale_quantity,active,created_at,updated_at) VALUES(?,?,?,?,?,?,?,0,NULL,NULL,'{}',0,NULL,'',1,1,?,?)").bind('catalog-'+sku.toLowerCase(),cat.id,name,brand,model,sku,description,new Date().toISOString(),new Date().toISOString()).run();
 }

 // Apply the exact-model catalog only once. This prevents API requests from overwriting
 // later owner edits to product names, model numbers, descriptions, or images.
 await env.DB.prepare("CREATE TABLE IF NOT EXISTS store_catalog_migrations(version TEXT PRIMARY KEY, applied_at TEXT NOT NULL)").run();
 const modelImageMigration = await env.DB.prepare("SELECT version FROM store_catalog_migrations WHERE version=?").bind('2026-12-exact-model-catalog-v1').first();
 if (!modelImageMigration) {
  const appliedAt = new Date().toISOString();
  const modelUpdates = [
   // Study and general-purpose laptop: Saudi Lenovo V15 G5 IRL part 83GW00ELAD.
   env.DB.prepare("UPDATE store_products SET name=?,brand=?,model_number=?,image_url=?,description=?,updated_at=? WHERE sku=?").bind(
    'لابتوب Lenovo V15 Gen 5 للدراسة والعمل','Lenovo','83GW00ELAD',
    'https://p3-ofp.static.pub/fes/cms/2024/05/17/t7s0iw77gpx1asifnfouhk4y23pvh050.png?height=584&width=584',
    'Lenovo V15 Gen 5 IRL، رقم التهيئة 83GW00ELAD. لابتوب للاستخدام الدراسي والمكتبي؛ تُراجع مواصفات الذاكرة والتخزين والضمان مع المورد قبل عرض السعر النهائي.','' + appliedAt,'SFV-CAT-LAP14'),
   // Business laptop family: Dell Pro 14 PC14250.
   env.DB.prepare("UPDATE store_products SET name=?,brand=?,model_number=?,image_url=?,description=?,updated_at=? WHERE sku=?").bind(
    'لابتوب Dell Pro 14 للأعمال','Dell','PC14250',
    'https://multimedia.bbycastatic.ca/multimedia/products/500x500/193/19390/19390986_1.jpeg',
    'Dell Pro 14 PC14250. نموذج أعمال قابل لاختلاف التهيئة؛ يعتمد المعالج والذاكرة والتخزين والضمان على عرض المورد المحدد.','' + appliedAt,'SFV-CAT-LAPBIZ'),
   // Business desktop: HP Pro Tower 400 G9, Saudi product code CU6Z1EA.
   env.DB.prepare("UPDATE store_products SET name=?,brand=?,model_number=?,image_url=?,description=?,updated_at=? WHERE sku=?").bind(
    'كمبيوتر HP Pro Tower 400 G9 للأعمال','HP','CU6Z1EA',
    'https://www.hp.com/de-de/shop/Html/Merch/Images/882B8EA-ABD_1750x1285.jpg',
    'HP Pro Tower 400 G9 برقم المنتج CU6Z1EA. جهاز مكتبي للأعمال؛ تُراجع مواصفات التهيئة الإقليمية ونظام التشغيل والضمان قبل التوريد.','' + appliedAt,'SFV-CAT-DESKBIZ'),
   // Gaming desktop tower: HP Victus 15L TG02-0018nw, product 95T01EA.
   env.DB.prepare("UPDATE store_products SET name=?,brand=?,model_number=?,image_url=?,description=?,updated_at=? WHERE sku=?").bind(
    'كمبيوتر ألعاب HP Victus 15L','HP','TG02-0018nw / 95T01EA',
    'https://immagini.trovaprezzi.it/magazine/2025/03/HP-Victus-15L-TG02.jpg',
    'HP Victus 15L TG02-0018nw برقم المنتج 95T01EA. تهيئة ألعاب مدمجة؛ يجب تأكيد المعالج وبطاقة الرسوميات والذاكرة والتخزين من رقم المنتج عند طلب عرض السعر.','' + appliedAt,'SFV-CAT-GAMINGPC'),
   // Configurable professional workstation family.
   env.DB.prepare("UPDATE store_products SET name=?,brand=?,model_number=?,image_url=?,description=?,updated_at=? WHERE sku=?").bind(
    'محطة عمل HP Z2 Tower G1i','HP','Z2 Tower G1i',
    'https://www.hp.com/fr-fr/shop/Html/Merch/Images/4ddd2175-93ba-42fa-853b-01d2c0a71040_1750x1285.jpg',
    'HP Z2 Tower G1i محطة عمل قابلة للتجهيز حسب المعالج والذاكرة وبطاقة الرسوميات. تُحدد التهيئة النهائية والتوافق والضمان في عرض السعر.','' + appliedAt,'SFV-CAT-WORKSTATION'),
   // Exact Dell business monitor model (previously verified).
   env.DB.prepare("UPDATE store_products SET name=?,brand=?,model_number=?,image_url=?,description=?,updated_at=? WHERE sku=?").bind(
    'شاشة Dell 24 بوصة للعمل','Dell','P2422H',
    'https://i.dell.com/is/image/DellContent/content/dam/ss2/product-images/dell-client-products/peripherals/monitors/p-series/p2422h/media-gallery/peripherals_monitor_p2422h_gallery_1.psd?chrss=full&fmt=png-alpha&hei=804&pscan=auto&qlt=100%2C1&resMode=sharp2&scl=1&size=808%2C804&wid=808',
    'شاشة Dell P2422H مقاس 23.8 بوصة بدقة Full HD ولوحة IPS ومعدل تحديث 60Hz.','' + appliedAt,'SFV-CAT-MON24'),
   // 27-inch QHD gaming monitor.
   env.DB.prepare("UPDATE store_products SET name=?,brand=?,model_number=?,image_url=?,description=?,updated_at=? WHERE sku=?").bind(
    'شاشة ألعاب Gigabyte 27 بوصة QHD','GIGABYTE','GS27Q',
    'https://www.gigabyte.com/Image/5a1b6a4b6ed73e042282dadf5f3b88e6/ProductRemoveBg/45055',
    'شاشة GIGABYTE GS27Q مقاس 27 بوصة بدقة QHD ومعدل تحديث 165Hz مع إمكانية رفعه إلى 170Hz حسب إعدادات الشركة.','' + appliedAt,'SFV-CAT-MON27'),
   // Intel desktop processor.
   env.DB.prepare("UPDATE store_products SET name=?,brand=?,model_number=?,image_url=?,description=?,updated_at=? WHERE sku=?").bind(
    'معالج Intel Core i5-14400F','Intel','Core i5-14400F',
    'https://bizweb.dktcdn.net/100/492/473/products/thanhphatdesktopremake-cpuintelcore-i5-14400f.jpg?v=1744617993673',
    'Intel Core i5-14400F، معالج مكتبي من الجيل الرابع عشر. نسخة F تتطلب بطاقة رسومية منفصلة لعرض الصورة.','' + appliedAt,'SFV-CAT-CPUINT'),
   // AMD AM5 processor.
   env.DB.prepare("UPDATE store_products SET name=?,brand=?,model_number=?,image_url=?,description=?,updated_at=? WHERE sku=?").bind(
    'معالج AMD Ryzen 5 7600','AMD','Ryzen 5 7600',
    'https://cdn11.bigcommerce.com/s-ms4wz8cgi2/images/stencil/1280x1280/products/33445/18265/CPUAMDR57600__72008.1680052871.jpg?c=1',
    'AMD Ryzen 5 7600 بمعمارية Zen 4، ست أنوية و12 مسار معالجة ومقبس AM5.','' + appliedAt,'SFV-CAT-CPUAMD'),
   // Mainstream current-generation graphics card.
   env.DB.prepare("UPDATE store_products SET name=?,brand=?,model_number=?,image_url=?,description=?,updated_at=? WHERE sku=?").bind(
    'بطاقة ASUS Dual GeForce RTX 5060 OC 8GB','ASUS','DUAL-RTX5060-O8G',
    'https://media.ldlc.com/r1600/ld/products/00/06/24/04/LD0006240468.jpg',
    'ASUS Dual GeForce RTX 5060 OC بذاكرة 8GB GDDR7. يجب التحقق من أبعاد البطاقة ومتطلبات الطاقة وتوافق صندوق الكمبيوتر قبل البيع.','' + appliedAt,'SFV-CAT-GPU'),
   // Exact Kingston kit SKU and model-specific official image asset.
   env.DB.prepare("UPDATE store_products SET name=?,brand=?,model_number=?,image_url=?,description=?,updated_at=? WHERE sku=?").bind(
    'ذاكرة Kingston FURY Beast DDR5 سعة 32GB','Kingston','KF560C36BBE2K2-32',
    'https://media.kingston.com/kingston/product/FURY_Beast_Black_DDR5_1-tn.png',
    'طقم Kingston FURY Beast بسعة 32GB (2×16GB) DDR5-6000 CL36، رقم القطعة KF560C36BBE2K2-32. يجب التأكد من توافق اللوحة الأم والمعالج.','' + appliedAt,'SFV-CAT-RAM'),
   // Internal NVMe SSD.
   env.DB.prepare("UPDATE store_products SET name=?,brand=?,model_number=?,image_url=?,description=?,updated_at=? WHERE sku=?").bind(
    'قرص WD_BLACK SN770 NVMe SSD سعة 1TB','Western Digital','WDS100T3X0E',
    'https://bizweb.dktcdn.net/thumb/grande/100/512/769/products/o-cung-ssd-m2-pcie-1tb-wd-black-sn770-nvme-2280.jpg?v=1716018436990',
    'قرص WD_BLACK SN770 NVMe M.2 PCIe 4.0 بسعة 1TB، رقم الموديل WDS100T3X0E.','' + appliedAt,'SFV-CAT-SSDINT'),
   // Portable external SSD.
   env.DB.prepare("UPDATE store_products SET name=?,brand=?,model_number=?,image_url=?,description=?,updated_at=? WHERE sku=?").bind(
    'قرص Samsung T7 Shield خارجي سعة 1TB','Samsung','MU-PE1T0S/AM',
    'https://media.binglee.com.au/5/d/4/0/5d40de35c3586b69ff6869855f33161cb05b76f5_Samsung_MU_PE1T0S_SSD_Hero_12.jpg',
    'قرص Samsung Portable SSD T7 Shield بسعة 1TB، تخزين خارجي محمول بواجهة USB.','' + appliedAt,'SFV-CAT-SSDEXT'),
   // Wireless keyboard/mouse bundle.
   env.DB.prepare("UPDATE store_products SET name=?,brand=?,model_number=?,image_url=?,description=?,updated_at=? WHERE sku=?").bind(
    'طقم Logitech MK270 لاسلكي لوحة مفاتيح وماوس','Logitech','MK270',
    'https://assets.logitech.com/assets/55089/mk270-gallery.png',
    'طقم Logitech MK270 اللاسلكي، لوحة مفاتيح وماوس للاستخدام المكتبي والمنزلي.','' + appliedAt,'SFV-CAT-KBMS'),
   // Five-port USB-C hub.
   env.DB.prepare("UPDATE store_products SET name=?,brand=?,model_number=?,image_url=?,description=?,updated_at=? WHERE sku=?").bind(
    'محطة UGREEN Revodok 105 USB-C بخمسة منافذ','UGREEN','15495',
    'https://www.ugreen.com/cdn/shop/files/15495.png?v=1772096325&width=1800',
    'UGREEN Revodok 105 رقم 15495: موزع USB-C بخمسة منافذ، HDMI حتى 4K@30Hz، منفذ USB-C PD حتى 100W، ومنفذ USB-A 5Gbps ومنفذين USB-A 2.0.','' + appliedAt,'SFV-CAT-DOCK'),
   // Exact Logitech wireless gaming headset model (previously verified).
   env.DB.prepare("UPDATE store_products SET name=?,brand=?,model_number=?,image_url=?,description=?,updated_at=? WHERE sku=?").bind(
    'سماعة Logitech G435 اللاسلكية للألعاب','Logitech','G435',
    'https://resource.logitechg.com/w_544%2Ch_466%2Car_7%3A6%2Cc_pad%2Cq_auto%2Cf_auto%2Cdpr_1.0/d_transparent.gif/content/dam/gaming/en/products/g435/2025/gallery/g435-3qtr-front-left-angle-black-gallery-1.png',
    'سماعة Logitech G435 اللاسلكية للألعاب بتقنيتي LIGHTSPEED وBluetooth.','' + appliedAt,'SFV-CAT-HEADSET'),
   // Full HD webcam for meetings and remote work.
   env.DB.prepare("UPDATE store_products SET name=?,brand=?,model_number=?,image_url=?,description=?,updated_at=? WHERE sku=?").bind(
    'كاميرا Logitech Brio 300 للاجتماعات','Logitech','Brio 300',
    'https://www.logitech.com/content/dam/logitech/en/products/webcams/brio-300/gallery/brio-300-gallery-graphite-4.png',
    'كاميرا Logitech Brio 300 بدقة Full HD 1080p مع اتصال USB-C، مناسبة للاجتماعات والعمل عن بُعد.','' + appliedAt,'SFV-CAT-WEBCAM'),
   // 2D barcode reader for retail/POS.
   env.DB.prepare("UPDATE store_products SET name=?,brand=?,model_number=?,image_url=?,description=?,updated_at=? WHERE sku=?").bind(
    'قارئ باركود Honeywell Voyager XP 1470g','Honeywell','1470G2D-2USB-1',
    'https://i.ebayimg.com/images/g/RscAAOSwyHFm0Zjx/s-l1200.jpg',
    'قارئ Honeywell Voyager XP 1470g ثنائي الأبعاد لقراءة الباركود ورموز QR عبر USB، مخصص لنقاط البيع والأعمال.','' + appliedAt,'SFV-CAT-BARCODE'),
   // Thermal POS receipt printer.
   env.DB.prepare("UPDATE store_products SET name=?,brand=?,model_number=?,image_url=?,description=?,updated_at=? WHERE sku=?").bind(
    'طابعة فواتير Epson TM-T20IV الحرارية','Epson','C31CL47002',
    'https://i8.amplience.net/i/epsonemear/02_t20iv_t20iv-sp_t82iv_left_58?%24product-xlarge%24=&fmt=auto&img404=missing_product&v=1',
    'طابعة Epson TM-T20IV حرارية لنقاط البيع. تختلف المنافذ حسب التهيئة؛ يجب تأكيد واجهة USB/Serial/Ethernet المطلوبة قبل اعتماد الطلب.','' + appliedAt,'SFV-CAT-RECEIPT')
  ];
  modelUpdates.push(env.DB.prepare("INSERT INTO store_catalog_migrations(version,applied_at) VALUES(?,?)").bind('2026-12-exact-model-catalog-v1',appliedAt));
  await env.DB.batch(modelUpdates);
 }

 
 // Exact-model security catalog batch. Prices and stock stay unpublished until owner verification.
 const securityCatalog = [
 ['SFV-SEC-CAM2143','كاميرا مراقبة Hikvision Dome بدقة 4MP','Hikvision','DS-2CD2143G2-I-S','https://ssc-sa.com/wp-content/uploads/2024/05/%D9%87%D9%8A%D9%83-%D9%81%D9%8A%D8%AC%D9%86-DS-2CD2143G2-IS-%D9%83%D8%A7%D9%85%D9%8A%D8%B1%D8%A7-%D9%85%D8%B1%D8%A7%D9%82%D8%A8%D8%A9-%D8%AF%D8%A7%D8%AE%D9%84%D9%8A%D8%A9-%D8%A8%D8%B9%D8%AF%D8%B3%D8%A9-%D8%AB%D8%A7%D8%A8%D8%AA%D8%A9-%D9%88-%D8%AF%D9%82%D8%A9-4-%D9%85%D9%8A%D8%AC%D8%A7-%D8%A8%D9%8A%D9%83%D8%B3%D9%84-%D9%85%D9%82%D8%A7%D9%88%D9%85%D8%A9-%D9%84%D9%84%D9%85%D8%A7%D8%A1-%D9%88%D8%A7%D9%84%D8%BA%D8%A8%D8%A7%D8%B1-1.jpg','كاميرا شبكة ثابتة بدقة 4MP وعدسة ثابتة ومقاومة للعوامل الجوية IP67. يجب تأكيد العدسة والملحقات والضمان قبل التوريد.'],
 ['SFV-SEC-CAM2155','كاميرا مراقبة Hikvision Dome بدقة 5MP','Hikvision','DS-2CD2155FWD-I-S','https://ssc-sa.com/wp-content/uploads/2024/05/%D9%87%D9%8A%D9%83-%D9%81%D9%8A%D8%AC%D9%86-DS-2CD2155FWD-IS-%D9%83%D8%A7%D9%85%D9%8A%D8%B1%D8%A7-%D9%85%D8%B1%D8%A7%D9%82%D8%A8%D8%A9-%D8%AF%D8%A7%D8%AE%D9%84%D9%8A%D8%A9-%D8%A8%D8%B9%D8%AF%D8%B3%D8%A9-%D8%AB%D8%A7%D8%A8%D8%AA%D8%A9-%D9%88%D8%AF%D9%82%D8%A9-5-%D9%85%D9%8A%D8%AC%D8%A7-%D8%A8%D9%8A%D9%83%D8%B3%D9%84-%D9%88%D9%84%D8%B1%D8%A4%D9%8A%D8%A9-%D9%84%D9%8A%D9%84%D9%8A%D8%A9-%D8%AA%D8%B5%D9%84-%D9%84-30-%D9%85%D8%AA%D8%B1.jpg','كاميرا شبكة داخلية بدقة 5MP ورؤية ليلية حتى 30 متراً وفق بيانات الموديل.'],
 ['SFV-SEC-CAM2163','كاميرا مراقبة Hikvision Dome بدقة 6MP','Hikvision','DS-2CD2163G2-I-S','https://ssc-sa.com/wp-content/uploads/2024/05/%D9%87%D9%8A%D9%83-%D9%81%D9%8A%D8%AC%D9%86-DS-2CD2163G2-Is-%D9%83%D8%A7%D9%85%D9%8A%D8%B1%D8%A7-%D9%85%D8%B1%D8%A7%D9%82%D8%A8%D8%A9-%D8%AF%D9%88%D9%88%D9%85-%D8%A8%D8%AF%D9%82%D8%A9-6MP-4-600x600.png','كاميرا Dome شبكية بدقة 6MP مع WDR وتصنيف IP67 ومقاومة عبث IK10 حسب مواصفات الموديل.'],
 ['SFV-SEC-CAM10KF','كاميرا مراقبة Hikvision Bullet بدقة 5MP','Hikvision','DS-2CE10KF0T-FS','https://ssc-sa.com/wp-content/uploads/2024/05/%D9%87%D9%8A%D9%83-%D9%81%D9%8A%D8%AC%D9%86-DS-2CE10KF0T-FS-%D9%83%D8%A7%D9%85%D9%8A%D8%B1%D8%A7-%D9%85%D8%B1%D8%A7%D9%82%D8%A8%D8%A9-%D8%AE%D8%A7%D8%B1%D8%AC%D9%8A%D8%A9-%D9%85%D9%8A%D9%86%D9%8A-%D8%A8%D9%88%D9%84%D9%8A%D8%AA-%D8%A8%D8%B9%D8%AF%D8%B3%D8%A9-%D8%A8%D8%A4%D8%B1%D9%8A%D8%A9-%D8%AB%D8%A7%D8%A8%D8%AA%D8%A9-%D9%88%D8%AF%D9%82%D8%A9-5-%D9%85%D9%8A%D8%AC%D8%A7-%D8%A8%D9%8A%D9%83%D8%B3%D9%84-600x789.png','كاميرا Bullet خارجية بدقة 5MP؛ يجب تأكيد توافق جهاز التسجيل ونوع التوصيل قبل البيع.'],
 ['SFV-SEC-DVR7208','مسجل مراقبة Hikvision DVR ثماني القنوات','Hikvision','iDS-7208HUHI-M1/S','https://ssc-sa.com/wp-content/uploads/2024/04/%D8%AC%D9%87%D8%A7%D8%B2-%D8%AA%D8%B3%D8%AC%D9%8A%D9%84-%D9%87%D9%8A%D9%83-%D9%81%D9%8A%D8%AC%D9%86-IDS-7208HUHI-%D8%AB%D9%85%D8%A7%D9%86-%D9%82%D9%86%D9%88%D8%A7%D8%AA-DVR-1-600x600.webp','مسجل DVR بثماني قنوات يدعم عدة أنواع من إشارات الفيديو؛ سعة القرص الصلب غير مشمولة ويجب تحديدها في عرض السعر.']
 ];
 const securityVersion='2026-12-security-model-catalog-v1';
 const securityDone=await env.DB.prepare("SELECT version FROM store_catalog_migrations WHERE version=?").bind(securityVersion).first();
 if(!securityDone){
  const stamp=new Date().toISOString();
  const cat=await env.DB.prepare("SELECT id FROM store_categories WHERE slug='security' AND active=1").first();
  if(cat){
   const ops=[];
   for(const [sku,name,brand,model,image,description] of securityCatalog){
    ops.push(env.DB.prepare("INSERT OR IGNORE INTO store_products(id,category_id,name,brand,model_number,sku,description,price,compare_at_price,image_url,attributes_json,stock_quantity,wholesale_price,supplier_name,minimum_wholesale_quantity,active,created_at,updated_at) VALUES(?,?,?,?,?,?,?,0,NULL,?,'{}',0,NULL,'',1,1,?,?)").bind('catalog-'+sku.toLowerCase(),cat.id,name,brand,model,sku,description,image,stamp,stamp));
   }
   ops.push(env.DB.prepare("INSERT INTO store_catalog_migrations(version,applied_at) VALUES(?,?)").bind(securityVersion,stamp));
   await env.DB.batch(ops);
  }
 }


 // Second verified exact-model batch. All remain quote-only until the owner confirms
 // landed cost, retail price, warranty terms, and physically verified stock.
 const generalCatalogVersion='2026-12-general-model-catalog-v1';
 const generalDone=await env.DB.prepare("SELECT version FROM store_catalog_migrations WHERE version=?").bind(generalCatalogVersion).first();
 if(!generalDone){
  const stamp=new Date().toISOString();
  const generalCatalog=[
   ['SFV-NET-AX55','راوتر TP-Link Archer AX55 Wi-Fi 6','TP-Link','Archer AX55','https://images-cdn.ubuy.co.in/66b5da391c039665604d6bc9-tp-link-next-gen-wi-fi-6-ax3000-mbps.jpg','راوتر AX3000 ثنائي النطاق بمعيار Wi-Fi 6، يدعم سرعات تصل إلى 2402Mbps على 5GHz و574Mbps على 2.4GHz وأربع هوائيات خارجية.'],
   ['SFV-PRN-L3250','طابعة Epson EcoTank L3250 متعددة الوظائف','Epson','C11CJ67418','https://zayoom.com/cdn/shop/files/EpsonEcoTankL3250All-in-OneInkTankPrinter2.jpg?v=1761559357&width=1500','طابعة A4 ملونة للطباعة والنسخ والمسح الضوئي مع Wi-Fi Direct وخزانات حبر قابلة لإعادة التعبئة.'],
   ['SFV-STO-MYPAS1TB','قرص WD My Passport خارجي 1TB','Western Digital','WDBYVG0010BBK','https://cdn.mafrservices.com/sys-master-root/h56/he1/13897559998494/1674286_main.jpg','قرص HDD خارجي محمول بسعة 1TB وواجهة USB 3.2 Gen 1؛ يجب تأكيد رقم القطعة الإقليمي والضمان عند التوريد.'],
   ['SFV-PWR-SMV1000','مزود طاقة APC Easy UPS 1000VA','APC','SMV1000I-MSX','https://microless.com/cdn/products/46d0cd8ccae63741c1101a6346a07718-hi.jpg','مزود طاقة غير منقطع Line Interactive بقدرة 1000VA/700W وجهد 230V مع شاشة LCD؛ يلزم التحقق من نوع المقبس والبطارية والضمان.'],
   ['SFV-OFF-SCAN2600','ماسح مستندات HP ScanJet Pro 2600 f1','HP','20G05A','https://th-media.apjonlinecdn.com/catalog/product/cache/b3b166914d87ce343d4dc5ec5117b502/2/0/20G05A-1_T1679021876.png','ماسح مستندات HP ScanJet Pro 2600 f1 برقم المنتج 20G05A، مع وحدة تغذية تلقائية ومسح مزدوج؛ اتصال USB.']
  ];
  const ops=[];
  for(const [sku,name,brand,model,image,description] of generalCatalog){
   const category=sku.startsWith('SFV-NET-')?'networking':sku.startsWith('SFV-PRN-')?'printers':sku.startsWith('SFV-STO-')?'storage':sku.startsWith('SFV-PWR-')?'power':'office';
   const cat=await env.DB.prepare("SELECT id FROM store_categories WHERE slug=? AND active=1").bind(category).first();
   if(cat)ops.push(env.DB.prepare("INSERT OR IGNORE INTO store_products(id,category_id,name,brand,model_number,sku,description,price,compare_at_price,image_url,attributes_json,stock_quantity,wholesale_price,supplier_name,minimum_wholesale_quantity,active,created_at,updated_at) VALUES(?,?,?,?,?,?,?,0,NULL,?,'{}',0,NULL,'',1,1,?,?)").bind('catalog-'+sku.toLowerCase(),cat.id,name,brand,model,sku,description,image,stamp,stamp));
  }
  ops.push(env.DB.prepare("INSERT INTO store_catalog_migrations(version,applied_at) VALUES(?,?)").bind(generalCatalogVersion,stamp));
  await env.DB.batch(ops);
 }

 // Saudi-local supplier batch: exact Hikvision models listed by a Saudi supplier
 // that advertises pickup in Riyadh, Dammam, and Jeddah. Keep price/stock at zero
 // until SF V confirms the relevant branch quantity and its own wholesale quote.
 const saudiLocalVersion='2026-12-saudi-local-stock-models-v1';
 const saudiLocalDone=await env.DB.prepare("SELECT version FROM store_catalog_migrations WHERE version=?").bind(saudiLocalVersion).first();
 if(!saudiLocalDone){
  const stamp=new Date().toISOString();
  const localCatalog=[
   ['SFV-SEC-LOCAL-CAM6B','كاميرا Hikvision خارجية Bullet بدقة 6MP','Hikvision','DS-2CD1063G2-LIU B28','https://alshuja.shop/media/products/1050/ds-2cd1063g2-liu-b28-271c13b0-lg.webp','كاميرا شبكة خارجية بدقة 6MP من نوع Bullet. يجب تأكيد العدسة والملحقات وتوفر المخزون المحلي والضمان قبل اعتماد البيع.','Al Shuja'],
   ['SFV-SEC-LOCAL-CAM6D','كاميرا Hikvision داخلية Dome بدقة 6MP','Hikvision','DS-2CD1163G2-LIU B28','https://alshuja.shop/media/products/1052/ds-2cd1163g2-liu-b28-9824c625-sm.webp','كاميرا شبكة داخلية Dome بدقة 6MP. يجب تأكيد العدسة والملحقات وتوفر المخزون المحلي والضمان قبل اعتماد البيع.','Al Shuja'],
   ['SFV-SEC-LOCAL-CAM8D','كاميرا Hikvision Dome بدقة 8MP','Hikvision','DS-2CD1183G2-LIU B28','https://alshuja.shop/media/products/1051/ds-2cd1183g2-liu-b28-024139ac-lg.webp','كاميرا شبكة Dome بدقة 8MP. يجب تأكيد العدسة والملحقات وتوفر المخزون المحلي والضمان قبل اعتماد البيع.','Al Shuja'],
   ['SFV-SEC-LOCAL-CAM8B','كاميرا Hikvision Bullet بدقة 8MP','Hikvision','DS-2CD1083G2-LIU B28','https://alshuja.shop/media/products/1049/ds-2cd1083g2-liu-b28-aaace65e-lg.webp','كاميرا شبكة Bullet بدقة 8MP. يجب تأكيد العدسة والملحقات وتوفر المخزون المحلي والضمان قبل اعتماد البيع.','Al Shuja'],
   ['SFV-SEC-LOCAL-NVR8','مسجل Hikvision شبكي NVR بثماني قنوات','Hikvision','DS-7608NXI-K1 8P','https://alshuja.shop/media/products/1048/ds-7608nxi-k1-8p-8d3b2b2e-lg.webp','مسجل شبكي NVR بثماني قنوات. يجب تأكيد توافقه مع الكاميرات وسعة التخزين والضمان قبل اعتماد البيع.','Al Shuja'],
   ['SFV-NET-LOCAL-POE8','سويتش Hikvision جيجابت PoE بثمانية منافذ','Hikvision','DS-3E1510P-EI/M','https://alshuja.shop/media/products/1045/ds-3e1510p-ei-m-8d3ef2a6-lg.webp','سويتش شبكات جيجابت PoE بثمانية منافذ من Hikvision. يجب تأكيد ميزانية الطاقة والمنافذ والضمان قبل اعتماد البيع.','Al Shuja']
  ];
  const ops=[];
  for(const [sku,name,brand,model,image,description,supplier] of localCatalog){
   const category=sku.startsWith('SFV-NET-')?'networking':'security';
   const cat=await env.DB.prepare("SELECT id FROM store_categories WHERE slug=? AND active=1").bind(category).first();
   if(cat)ops.push(env.DB.prepare("INSERT OR IGNORE INTO store_products(id,category_id,name,brand,model_number,sku,description,price,compare_at_price,image_url,attributes_json,stock_quantity,wholesale_price,supplier_name,minimum_wholesale_quantity,active,created_at,updated_at) VALUES(?,?,?,?,?,?,?,0,NULL,?,'{}',0,NULL,?,1,1,?,?)").bind('catalog-'+sku.toLowerCase(),cat.id,name,brand,model,sku,description,image,supplier,stamp,stamp));
  }
  ops.push(env.DB.prepare("INSERT INTO store_catalog_migrations(version,applied_at) VALUES(?,?)").bind(saudiLocalVersion,stamp));
  await env.DB.batch(ops);
 }

// Never publish fabricated demo products or prices. Archive legacy demo rows if they already exist.
 await env.DB.prepare("UPDATE store_products SET active=0,updated_at=? WHERE sku LIKE 'DEMO-%'").bind(new Date().toISOString()).run();
}
async function owner(request,env){const user=await sessionUser(request,env);return user?.role==='owner'?user:null}
export async function onRequest({request,env,params}){
 try{
  await ensureStore(env);
  const method=request.method.toUpperCase(),parts=new URL(request.url).pathname.replace(/^\/api\/store\/?/,'').split('/').filter(Boolean),route=parts[0]||'',sub=parts[1]||'';
  if(method==='POST'&&route==='orders'){
   const b=await readBody(request),name=clean(b.name,70),phone=clean(b.phone,25),email=clean(b.email,120),address=clean(b.delivery_address,500),notes=clean(b.notes,500);
   if(!name||phone.replace(/[^0-9+]/g,'').length<8)return fail('أدخل الاسم ورقم التواصل الصحيح.');
   if(address.length<10)return fail('أدخل عنوان التوصيل بالتفصيل.');
   if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return fail('البريد الإلكتروني غير صحيح.');
   if(!Array.isArray(b.items)||!b.items.length||b.items.length>20)return fail('السلة فارغة أو غير صحيحة.');
   const merged=new Map();for(const x of b.items){const q=Number(x.quantity);if(typeof x.id!=='string'||!Number.isInteger(q)||q<1||q>10)return fail('تحقق من المنتجات والكميات.');merged.set(x.id,(merged.get(x.id)||0)+q);}
   const items=[];let total=0;
   for(const [pid,q] of merged){const p=await env.DB.prepare('SELECT id,name,brand,model_number,price,stock_quantity,wholesale_price FROM store_products WHERE id=? AND active=1').bind(pid).first();if(!p)return fail('أحد المنتجات لم يعد متاحاً.');if(Number(p.price)<=0)return fail('هذا المنتج بانتظار اعتماد السعر النهائي؛ اطلب عرض سعر بدلاً من الشراء.');if(Number(p.stock_quantity)<q)return fail('عذراً، الكمية المطلوبة غير متوفرة حالياً: '+p.name);items.push({id:p.id,name:p.name,brand:p.brand,model_number:p.model_number,price:Number(p.price),wholesale_price:p.wholesale_price===null?null:Number(p.wholesale_price),quantity:q});total+=Number(p.price)*q;}
   const oid=id(),now=new Date().toISOString(),orderNo='SFV-'+now.slice(2,10).replace(/-/g,'')+'-'+oid.slice(0,6).toUpperCase();
   await env.DB.prepare("INSERT INTO store_orders(id,order_no,customer_name,customer_phone,customer_email,delivery_address,payment_method,payment_status,items_json,total,status,notes,created_at,updated_at) VALUES(?,?,?,?,?,?,'الدفع عند الاستلام','غير محصل',?,?,'جديد',?,?,?)").bind(oid,orderNo,name,phone,email||null,address,JSON.stringify(items),total,notes,now,now).run();
   return json({ok:true,order_no:orderNo,total,status:'جديد'});
  }
  if(method==='GET'&&route==='orders'){
   const user=await owner(request,env);if(!user)return fail('عرض الطلبات متاح لرئيس التنفيذ فقط.',403);
   const rows=await env.DB.prepare('SELECT * FROM store_orders ORDER BY created_at DESC LIMIT 300').all();
   return json({orders:(rows.results||[]).map(x=>({...x,items:(()=>{try{return JSON.parse(x.items_json)}catch{return []}})()}))});
  }
  if(method==='PATCH'&&route==='orders'&&sub){
   const user=await owner(request,env);if(!user)return fail('تحديث الطلبات متاح لرئيس التنفيذ فقط.',403);
   const b=await readBody(request),status=clean(b.status,20);
   if(!['مقبول','ملغي','مكتمل'].includes(status))return fail('حالة الطلب غير صحيحة.');
   const order=await env.DB.prepare('SELECT * FROM store_orders WHERE id=?').bind(sub).first();if(!order)return fail('الطلب غير موجود.',404);
   const current=order.status;if(current==='مكتمل'||current==='ملغي'||current===status)return fail('لا يمكن تغيير حالة الطلب الحالية.',409);
   if(current!=='جديد'&&current!=='مقبول')return fail('انتقال حالة الطلب غير مسموح.',409);
   if(status==='مكتمل'&&current!=='مقبول')return fail('يجب قبول الطلب وخصم المخزون أولاً.',409);
   const items=JSON.parse(order.items_json||'[]'),now=new Date().toISOString(),ops=[];
   if(status==='مقبول'&&current==='جديد'){
    for(const item of items){const p=await env.DB.prepare('SELECT stock_quantity FROM store_products WHERE id=? AND active=1').bind(item.id).first();if(!p||Number(p.stock_quantity)<Number(item.quantity))return fail('المخزون غير كافٍ للمنتج: '+item.name,409);}
    for(const item of items){const p=await env.DB.prepare('SELECT stock_quantity FROM store_products WHERE id=?').bind(item.id).first();const after=Number(p.stock_quantity)-Number(item.quantity);ops.push(env.DB.prepare('UPDATE store_products SET stock_quantity=?,updated_at=? WHERE id=? AND stock_quantity>=?').bind(after,now,item.id,item.quantity));ops.push(env.DB.prepare("INSERT INTO store_stock_movements(id,product_id,movement_type,quantity_change,quantity_after,reason,created_by,created_at) VALUES(?,?,?,?,?,?,?,?)").bind(id(),item.id,'صرف لطلب',-item.quantity,after,'طلب '+order.order_no,user.id,now));}
   }
   if(status==='ملغي'&&current==='مقبول'){
    for(const item of items){const p=await env.DB.prepare('SELECT stock_quantity FROM store_products WHERE id=?').bind(item.id).first();if(!p)return fail('تعذر العثور على منتج لإرجاعه للمخزون.',409);const after=Number(p.stock_quantity)+Number(item.quantity);ops.push(env.DB.prepare('UPDATE store_products SET stock_quantity=?,updated_at=? WHERE id=?').bind(after,now,item.id));ops.push(env.DB.prepare("INSERT INTO store_stock_movements(id,product_id,movement_type,quantity_change,quantity_after,reason,created_by,created_at) VALUES(?,?,?,?,?,?,?,?)").bind(id(),item.id,'إرجاع من طلب ملغي',item.quantity,after,'إلغاء الطلب '+order.order_no,user.id,now));}
   }
   if(ops.length){const result=await env.DB.batch(ops);for(let i=0;i<result.length;i+=2){if(!(result[i]?.meta?.changes>0))return fail('تغير المخزون أثناء العملية؛ أعد المحاولة.',409);}}
   await env.DB.prepare('UPDATE store_orders SET status=?,updated_at=? WHERE id=?').bind(status,now,sub).run();
   if(status==='مكتمل'){
    await env.DB.prepare("UPDATE store_orders SET payment_status='محصل' WHERE id=?").bind(sub).run();
    await env.DB.prepare("INSERT INTO finance_entries(id,kind,amount,description,entry_date,created_by,created_at) VALUES(?,'إيراد',?,?,?,?,?)").bind(id(),Number(order.total),'مبيعات متجر '+order.order_no+' - الدفع عند الاستلام',now.slice(0,10),user.id,now).run();
   }
   await log(env,user.id,'تحديث طلب متجر '+order.order_no+' إلى '+status);return json({ok:true});
  }
  if(method==='GET'&&route==='categories'){
   const admin=new URL(request.url).searchParams.get('admin')==='1';
   if(admin&&!await owner(request,env))return fail('هذه البيانات لرئيس التنفيذ فقط.',403);
   const rows=await env.DB.prepare('SELECT c.*, (SELECT COUNT(*) FROM store_products p WHERE p.category_id=c.id AND p.active=1) product_count FROM store_categories c '+(admin?'':'WHERE c.active=1')+' ORDER BY c.sort_order,c.name').all();
   return json({categories:rows.results||[]});
  }
  if(method==='GET'&&route==='products'){
   const admin=new URL(request.url).searchParams.get('admin')==='1';
   if(admin&&!await owner(request,env))return fail('هذه البيانات لرئيس التنفيذ فقط.',403);
   const category=new URL(request.url).searchParams.get('category')||'';
   const rows=await env.DB.prepare('SELECT p.*,c.name category_name,c.slug category_slug FROM store_products p JOIN store_categories c ON c.id=p.category_id WHERE '+(admin?'1=1':'p.active=1 AND c.active=1')+(category?' AND (p.category_id=? OR c.slug=?)':'')+' ORDER BY c.sort_order,p.name LIMIT 500').bind(...(category?[category,category]:[])).all();
   return json({products:(rows.results||[]).map(p=>{const {stock_quantity,...visible}=p;return {...visible,...(admin?{stock_quantity:Number(stock_quantity),wholesale_price:p.wholesale_price===null?null:Number(p.wholesale_price),supplier_name:p.supplier_name,minimum_wholesale_quantity:Number(p.minimum_wholesale_quantity||1)}:{wholesale_price:undefined,supplier_name:undefined,minimum_wholesale_quantity:undefined}),availability:Number(stock_quantity)>0?'متوفر':'غير متوفر',in_stock:Number(stock_quantity)>0,attributes:(()=>{try{return JSON.parse(p.attributes_json)}catch{return {}}})()}})});
  }
  if(method==='GET'&&route==='price-reviews'){
   if(!await owner(request,env))return fail('مراجعات الأسعار لرئيس التنفيذ فقط.',403);
   const rows=await env.DB.prepare('SELECT r.*,p.name product_name,p.model_number,p.price current_price FROM store_price_reviews r JOIN store_products p ON p.id=r.product_id ORDER BY CASE WHEN r.status=\'بانتظار الموافقة\' THEN 0 ELSE 1 END,r.created_at DESC LIMIT 200').all();
   return json({reviews:rows.results||[]});
  }
  if(method==='GET'&&route==='inventory'){
   if(!await owner(request,env))return fail('المخزون متاح لرئيس التنفيذ فقط.',403);
   const rows=await env.DB.prepare('SELECT p.id,p.name,p.brand,p.model_number,p.sku,p.price,p.stock_quantity,p.active,c.name category_name FROM store_products p JOIN store_categories c ON c.id=p.category_id ORDER BY c.name,p.name').all();
   const summary=await env.DB.prepare('SELECT COUNT(*) products,COALESCE(SUM(stock_quantity),0) units,COALESCE(SUM(stock_quantity*price),0) retail_value FROM store_products WHERE active=1').first();
   return json({items:rows.results||[],summary});
  }
  if(!['POST','PUT','PATCH','DELETE'].includes(method))return fail('المسار غير موجود.',404);
  if(request.headers.get('Origin')&&request.headers.get('Origin')!==new URL(request.url).origin)return fail('مصدر الطلب غير مسموح.',403);
  const user=await owner(request,env);if(!user)return fail('هذه العملية لرئيس التنفيذ فقط.',403);
  const b=await readBody(request),now=new Date().toISOString();
  if(route==='price-reviews'&&method==='POST'){
   const productId=clean(b.product_id,120),observed=Number(b.observed_price),source=clean(b.source_name,120),url=clean(b.source_url,500);
   const product=await env.DB.prepare('SELECT id,name FROM store_products WHERE id=? AND active=1').bind(productId).first();
   if(!product||!money(observed)||observed<=0||!source||url&&!/^https:\/\//i.test(url))return fail('تحقق من المنتج والسعر واسم المصدر ورابط HTTPS.');
   const rid=id();await env.DB.prepare("INSERT INTO store_price_reviews(id,product_id,observed_price,source_name,source_url,status,created_at) VALUES(?,?,?,?,?,'بانتظار الموافقة',?)").bind(rid,productId,observed,source,url,now).run();
   await log(env,user.id,'إضافة سعر مرصود للمراجعة: '+product.name);return json({ok:true,id:rid});
  }
  if(route==='price-reviews'&&sub&&method==='PATCH'){
   const status=clean(b.status,30);if(!['موافق','مرفوض'].includes(status))return fail('حالة المراجعة غير صحيحة.');
   const review=await env.DB.prepare("SELECT * FROM store_price_reviews WHERE id=? AND status='بانتظار الموافقة'").bind(sub).first();if(!review)return fail('المراجعة غير موجودة أو تمت معالجتها.',404);
   if(status==='موافق')await env.DB.prepare('UPDATE store_products SET price=?,updated_at=? WHERE id=?').bind(Number(review.observed_price),now,review.product_id).run();
   await env.DB.prepare('UPDATE store_price_reviews SET status=?,reviewed_at=?,reviewed_by=? WHERE id=?').bind(status,now,user.id,sub).run();
   await log(env,user.id,(status==='موافق'?'اعتماد':'رفض')+' تحديث سعر المنتج '+review.product_id);return json({ok:true});
  }
  if(route==='categories'&&method==='POST'){
   const name=clean(b.name,70),slug=clean(b.slug,70).toLowerCase().replace(/[^a-z0-9-]/g,'-');
   if(!name||!slug)return fail('أدخل اسم القسم ورمزه الإنجليزي.');
   const cid=id();await env.DB.prepare('INSERT INTO store_categories(id,name,slug,description,sort_order,active,created_at,updated_at) VALUES(?,?,?,?,?,1,?,?)').bind(cid,name,slug,clean(b.description,240),Math.max(0,Math.min(99,Number(b.sort_order)||0)),now,now).run();
   await log(env,user.id,'إضافة قسم متجر: '+name);return json({ok:true,id:cid});
  }
  if(route==='categories'&&sub&&method==='PUT'){
   const name=clean(b.name,70);if(!name)return fail('اسم القسم مطلوب.');
   await env.DB.prepare('UPDATE store_categories SET name=?,description=?,sort_order=?,active=?,updated_at=? WHERE id=?').bind(name,clean(b.description,240),Math.max(0,Math.min(99,Number(b.sort_order)||0)),b.active===false?0:1,now,sub).run();
   await log(env,user.id,'تعديل قسم متجر: '+name);return json({ok:true});
  }
  if(route==='categories'&&sub&&method==='DELETE'){
   const count=await env.DB.prepare('SELECT COUNT(*) n FROM store_products WHERE category_id=? AND active=1').bind(sub).first();
   if(Number(count?.n)>0)return fail('لا يمكن حذف قسم يحتوي على منتجات نشطة. انقل المنتجات أو أرشفها أولاً.');
   await env.DB.prepare('UPDATE store_categories SET active=0,updated_at=? WHERE id=?').bind(now,sub).run();
   await log(env,user.id,'أرشفة قسم متجر '+sub);return json({ok:true});
  }
  if(route==='products'&&method==='POST'){
   const category=clean(b.category_id,100),name=clean(b.name,120),brand=clean(b.brand,80),model=clean(b.model_number,80),sku=clean(b.sku,60),price=Number(b.price),stock=Number(b.stock_quantity||0),image=clean(b.image_url,500),compare=b.compare_at_price===''||b.compare_at_price==null?null:Number(b.compare_at_price),wholesale=b.wholesale_price===''||b.wholesale_price==null?null:Number(b.wholesale_price),supplier=clean(b.supplier_name,120),minimum=Number(b.minimum_wholesale_quantity||1);
   const cat=await env.DB.prepare('SELECT id FROM store_categories WHERE id=? AND active=1').bind(category).first();
   if(!cat||!name||!model||!sku||!money(price)||!Number.isInteger(stock)||stock<0||stock>1000000||!/^https:\/\//i.test(image)&&image)return fail('تحقق من القسم والاسم ورقم الموديل وSKU والسعر والكمية ورابط الصورة HTTPS.');
   if(compare!==null&&!money(compare))return fail('سعر المقارنة غير صحيح.');if(wholesale!==null&&(!money(wholesale)||wholesale>price))return fail('سعر الجملة يجب أن يكون صحيحاً ولا يتجاوز سعر البيع.');if(!Number.isInteger(minimum)||minimum<1||minimum>100000)return fail('الحد الأدنى لكمية الجملة غير صحيح.');
   const pid=id();await env.DB.prepare('INSERT INTO store_products(id,category_id,name,brand,model_number,sku,description,price,compare_at_price,image_url,attributes_json,stock_quantity,wholesale_price,supplier_name,minimum_wholesale_quantity,active,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1,?,?)').bind(pid,category,name,brand,model,sku,clean(b.description,1200),price,compare,image||null,JSON.stringify(b.attributes&&typeof b.attributes==='object'?b.attributes:{}),stock,wholesale,supplier,minimum,now,now).run();
   if(stock>0)await env.DB.prepare('INSERT INTO store_stock_movements(id,product_id,movement_type,quantity_change,quantity_after,reason,created_by,created_at) VALUES(?,?,?,?,?,?,?,?)').bind(id(),pid,'رصيد افتتاحي',stock,stock,'إضافة منتج جديد',user.id,now).run();
   await log(env,user.id,'إضافة منتج للمتجر: '+name+' / '+model);return json({ok:true,id:pid});
  }
  if(route==='products'&&sub&&method==='PUT'){
   const category=clean(b.category_id,100),name=clean(b.name,120),model=clean(b.model_number,80),sku=clean(b.sku,60),price=Number(b.price),stock=Number(b.stock_quantity),image=clean(b.image_url,500),compare=b.compare_at_price===''||b.compare_at_price==null?null:Number(b.compare_at_price),wholesale=b.wholesale_price===''||b.wholesale_price==null?null:Number(b.wholesale_price),supplier=clean(b.supplier_name,120),minimum=Number(b.minimum_wholesale_quantity||1);
   if(!name||!model||!sku||!money(price)||!Number.isInteger(stock)||stock<0||stock>1000000)return fail('تحقق من اسم المنتج والموديل ورقم SKU والسعر والكمية.');
   if(compare!==null&&!money(compare))return fail('سعر المقارنة غير صحيح.');if(wholesale!==null&&(!money(wholesale)||wholesale>price))return fail('سعر الجملة يجب أن يكون صحيحاً ولا يتجاوز سعر البيع.');if(!Number.isInteger(minimum)||minimum<1||minimum>100000)return fail('الحد الأدنى لكمية الجملة غير صحيح.');
   const old=await env.DB.prepare('SELECT stock_quantity FROM store_products WHERE id=?').bind(sub).first();if(!old)return fail('المنتج غير موجود.',404);
   const delta=stock-Number(old.stock_quantity),statements=[env.DB.prepare('UPDATE store_products SET category_id=?,name=?,brand=?,model_number=?,sku=?,description=?,price=?,compare_at_price=?,image_url=?,attributes_json=?,stock_quantity=?,wholesale_price=?,supplier_name=?,minimum_wholesale_quantity=?,active=?,updated_at=? WHERE id=?').bind(category,name,clean(b.brand,80),model,sku,clean(b.description,1200),price,compare,image||null,JSON.stringify(b.attributes&&typeof b.attributes==='object'?b.attributes:{}),stock,wholesale,supplier,minimum,b.active===false?0:1,now,sub)];
   if(delta)statements.push(env.DB.prepare('INSERT INTO store_stock_movements(id,product_id,movement_type,quantity_change,quantity_after,reason,created_by,created_at) VALUES(?,?,?,?,?,?,?,?)').bind(id(),sub,'تعديل يدوي',delta,stock,'تعديل كمية المنتج',user.id,now));
   await env.DB.batch(statements);await log(env,user.id,'تعديل منتج المتجر: '+name);return json({ok:true});
  }
  if(route==='products'&&sub&&method==='DELETE'){
   await env.DB.prepare('UPDATE store_products SET active=0,updated_at=? WHERE id=?').bind(now,sub).run();await log(env,user.id,'أرشفة منتج المتجر '+sub);return json({ok:true});
  }
  if(route==='stock'&&sub&&method==='POST'){
   const delta=Number(b.quantity_change),reason=clean(b.reason,240);if(!Number.isInteger(delta)||delta===0||Math.abs(delta)>100000||!reason)return fail('أدخل تغيير كمية صحيحاً وسبب الحركة.');
   const p=await env.DB.prepare('SELECT stock_quantity FROM store_products WHERE id=? AND active=1').bind(sub).first();if(!p)return fail('المنتج غير موجود.',404);
   const next=Number(p.stock_quantity)+delta;if(next<0)return fail('لا يمكن أن يصبح المخزون بالسالب.');
   await env.DB.batch([env.DB.prepare('UPDATE store_products SET stock_quantity=?,updated_at=? WHERE id=?').bind(next,now,sub),env.DB.prepare('INSERT INTO store_stock_movements(id,product_id,movement_type,quantity_change,quantity_after,reason,created_by,created_at) VALUES(?,?,?,?,?,?,?,?)').bind(id(),sub,delta>0?'توريد':'سحب',delta,next,reason,user.id,now)]);
   await log(env,user.id,'حركة مخزون: '+p.id+' ('+delta+')');return json({ok:true,stock_quantity:next});
  }
  return fail('المسار غير موجود.',404);
 }catch(error){console.error('SFV store API error',error?.stack||error);return fail(String(error?.message||'تعذر تنفيذ العملية.').includes('UNIQUE constraint failed')?'القيمة مستخدمة مسبقاً؛ تحقق من رمز القسم أو SKU.':'حدث خطأ في المتجر أو قاعدة البيانات.',500)}
}
