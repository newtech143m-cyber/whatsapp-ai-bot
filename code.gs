/******************************************************************************************
 *  DUKAAN PRO v2 — Nidaamka Maamulka Dukaanka Raashinka  (Google Apps Script + Google Sheets)
 *  FAYLKA: Code.gs  (backend)  ·  Luqadaha: English · Soomaali · العربية
 *
 *  SIDA LOO RAKIBO:
 *   1. Google Sheet → Extensions → Apps Script. Ku dheji faylkan Code.gs.
 *      Samee fayl HTML ah oo magaciisu yahay  index  kuna dheji index.html.
 *   2. Ka socodsii  setup  (sii oggolaanshaha — Sheets + Drive sawirrada alaabta).
 *   3. Deploy → New deployment → Web app → Execute as: Me · Who has access: Anyone.
 *      (Mar kasta oo aad beddesho: Deploy → Manage deployments → Edit → New version.)
 *   4. Gal:  admin / admin123  — isla markiiba beddel password-ka.
 *
 *  MABAADI'DA XISAABTA (sal iyo raad):
 *   • Qasnadda: IN = iib lacag caddaan · dayn la bixiyay · lacag la geliyay.
 *               OUT (kaliya) = iibsiga alaabta · mushaharka shaqaalaha · xamaaliga.
 *   • Dayn macmiil: CustomerLedger (Debit = dayn, Credit = bixin).
 *   • Waxba lama tirtiro — qalad waxaa lagu saxaa dib-u-celin (Reversed + Reversal), raadkuna wuu harayaa.
 *   • Iib la buriyay: alaabta stock-ga ayay ku noqotaa, lacagta qasnadda waa laga jaraa, daynta waa la tirtiraa.
 *   • Stock-ga waxaa lagu kaydiyaa "Base Unit" (tus. Kg). Kiish = Factor × Kg.
 ******************************************************************************************/

const CONFIG = {
  SHEET_ID: '',
  TZ: 'Africa/Addis_Ababa',
  SALT: 'DUKAAN-PRO-SALT-2026',
  METHODS: ['Cash', 'Ebirr', 'Ebirr Kaafi', 'Bank'],
  ROLES: ['Admin', 'Manager', 'Seller'],
  IMAGE_FOLDER: 'Dukaan Pro — Sawirrada Alaabta',
  // Biometric (farta / Face ID): sir la wadaago Vercel (env BIO_SECRET). Ha la wadaagin cid kale.
  BIO_SECRET: 'T79wMO7G0MTt-2OjnihNcudILQYQCF57a20aWqhhSxlV33V3'
};

const SCHEMA = {
  Settings:       ['Key', 'Value'],
  Branches:       ['ID', 'Name', 'Code', 'Status', 'InvoicePrefix', 'InvoiceNext', 'CreatedAt'],
  Users:          ['ID', 'Username', 'PasswordHash', 'FullName', 'Role', 'BranchId', 'Active', 'CreatedAt'],
  Categories:     ['ID', 'Name', 'Icon', 'Status', 'CreatedAt'],
  Products:       ['ID', 'Code', 'Barcode', 'Name', 'Brand', 'CategoryId', 'Unit', 'PurchaseUnit', 'Factor', 'SellUnit',
                   'CostPrice', 'SellPrice', 'PackPrice', 'MidUnit', 'MidFactor', 'MidPrice', 'Stock', 'MinStock', 'ReorderLevel', 'SupplierId', 'ExpiryDate',
                   'ImageUrl', 'Description', 'Status', 'CreatedAt', 'UpdatedAt'],
  ProductStock:   ['ID', 'ProductId', 'BranchId', 'Stock', 'UpdatedAt'],
  ProductPrices:  ['ID', 'ProductId', 'BranchId', 'SellPrice', 'PackPrice', 'MidPrice', 'UpdatedAt'],
  Customers:      ['ID', 'Name', 'Phone', 'Address', 'CreditLimit', 'BranchId', 'Notes', 'Status', 'CreatedAt'],
  Suppliers:      ['ID', 'Name', 'Phone', 'Address', 'Notes', 'Status', 'CreatedAt'],
  Sales:          ['ID', 'Invoice', 'Date', 'CustomerId', 'CustomerName', 'Subtotal', 'Discount', 'Total', 'Paid',
                   'Debt', 'Method', 'Cost', 'Profit', 'Seller', 'SoldBy', 'BranchId', 'Status', 'VoidReason', 'VoidBy', 'VoidAt',
                   'Rate', 'TotalUsd', 'PaidUsd', 'DebtUsd'],
  SaleItems:      ['ID', 'SaleId', 'ProductId', 'ProductName', 'Qty', 'Unit', 'BaseQty', 'Price', 'Total', 'Cost'],
  Purchases:      ['ID', 'Ref', 'Date', 'SupplierId', 'SupplierName', 'Total', 'Paid', 'Balance', 'Method', 'Notes',
                   'User', 'BranchId', 'Status', 'VoidReason', 'VoidBy', 'VoidAt'],
  PurchaseItems:  ['ID', 'PurchaseId', 'ProductId', 'ProductName', 'Qty', 'PurchaseUnit', 'Factor', 'BaseQty', 'UnitCost', 'Total'],
  Transfers:      ['ID', 'Ref', 'Date', 'FromBranch', 'ToBranch', 'Total', 'Items', 'User', 'Status', 'Notes', 'VoidReason', 'VoidBy', 'VoidAt'],
  TransferItems:  ['ID', 'TransferId', 'ProductId', 'ProductName', 'Qty', 'Unit', 'Factor', 'BaseQty', 'Price', 'Total'],
  Treasury:       ['ID', 'Date', 'Direction', 'Type', 'Method', 'Amount', 'RefType', 'RefId', 'Party', 'Description',
                   'User', 'BranchId', 'Status', 'ReversalOf'],
  CustomerLedger: ['ID', 'Date', 'CustomerId', 'CustomerName', 'Type', 'Debit', 'Credit', 'Rate', 'DebitUsd', 'CreditUsd', 'Method', 'RefType', 'RefId',
                   'Description', 'User', 'BranchId', 'Status', 'ReversalOf'],
  People:         ['ID', 'Name', 'Phone', 'Notes', 'BranchId', 'Status', 'CreatedAt'],
  PeopleLedger:   ['ID', 'Date', 'PersonId', 'PersonName', 'Given', 'Brought', 'Note', 'User', 'BranchId', 'Status', 'ReversalOf'],
  SupplierLedger: ['ID', 'Date', 'SupplierId', 'SupplierName', 'Type', 'Debit', 'Credit', 'Method', 'RefType', 'RefId',
                   'Description', 'User', 'BranchId', 'Status', 'ReversalOf'],
  StockMoves:     ['ID', 'Date', 'ProductId', 'ProductName', 'Type', 'Qty', 'Before', 'After', 'RefId', 'User', 'BranchId', 'Notes'],
  AuditLog:       ['ID', 'Date', 'User', 'Action', 'Details'],
  ExchangeRates:  ['ID', 'Date', 'Rate', 'User', 'Note', 'CreatedAt', 'UpdatedAt'],
  Devices:        ['ID', 'CredId', 'PublicKey', 'Counter', 'UserId', 'Username', 'DeviceName', 'Transports', 'Status', 'CreatedAt', 'LastUsed']
};

const TEXT_COLS = ['CredId', 'PublicKey', 'UserId', 'LastUsed', 'ID', 'Code', 'Barcode', 'Phone', 'Username', 'PasswordHash', 'Invoice', 'Ref', 'Key', 'Value', 'Date',
  'CreatedAt', 'UpdatedAt', 'VoidAt', 'ExpiryDate', 'RefId', 'ReversalOf', 'SaleId', 'PurchaseId', 'ProductId',
  'CustomerId', 'SupplierId', 'CategoryId', 'BranchId'];

// Qaybaha raashinka (saddex luqadood)
const FOOD_CATEGORIES = [
  ['Bariis / Rice / أرز', '🍚'], ['Bur / Flour / دقيق', '🌾'], ['Baasto / Pasta / معكرونة', '🍝'],
  ['Saliid / Oil / زيت', '🛢️'], ['Sonkor / Sugar / سكر', '🍬'], ['Digir & Misir / Beans & Lentils / بقوليات', '🫘'],
  ['Shaah & Bun / Tea & Coffee / شاي وقهوة', '🍵'], ['Caano / Milk / حليب', '🥛'], ['Milix & Xawaash / Salt & Spices / ملح وبهارات', '🧂'],
  ['Cabitaan / Drinks / مشروبات', '🧃'], ['Buskud & Macmacaan / Biscuits & Sweets / بسكويت وحلويات', '🍪'],
  ['Nadaafad / Cleaning / منظفات', '🧼'], ['Kale / Other / أخرى', '📦']
];

const ANY = null, MGR = ['Admin', 'Manager'], ADM = ['Admin'];

// ---- BRANCHES / STORES ----
// Main House waa dukaanka weyn (HQ). Admin-ka marka uu Main House ku jiro wuxuu arkaa
// dhammaan dukaamada (consolidated) iyo faa'iidada. Marka uu dukaan kale doorto, nidaamku
// wuxuu u shaqeeyaa sida dukaankaas oo kale, faa'iido iyo qiimaha iibsiga waa la qariyaa.
const BRANCHES = [
  { ID: 'MAIN', Name: 'Main House' },
  { ID: 'ST1', Name: 'Store 1' },
  { ID: 'ST2', Name: 'Store 2' },
  { ID: 'ST3', Name: 'Store 3' },
  { ID: 'ST4', Name: 'Store 4' },
  { ID: 'ST5', Name: 'Store 5' }
];
const BRANCH_IDS = BRANCHES.map(function (b) { return b.ID; });

// ==========================================================================================
// 0. I18N — fariimaha server-ka (English = furaha, [Soomaali, Carabi])
// ==========================================================================================
let _LANG = 'so';
const MSG = {
  'Unknown action: {0}': ['Fal lama yaqaan: {0}', 'إجراء غير معروف: {0}'],
  'You do not have permission for this action.': ['Ogolaansho uma lihid falkan.', 'ليست لديك صلاحية لهذا الإجراء.'],
  'The system is busy — please try again.': ['Nidaamku waa mashquul — fadlan isku day mar kale.', 'النظام مشغول — حاول مرة أخرى.'],
  'Please sign in again (session expired).': ['Fadlan mar kale gal (session-ku wuu dhacay).', 'يرجى تسجيل الدخول مرة أخرى (انتهت الجلسة).'],
  'Your account was changed — please sign in again.': ['Akoonkaaga waa la beddelay — fadlan mar kale gal.', 'تم تعديل حسابك — يرجى تسجيل الدخول مرة أخرى.'],
  'Enter username and password.': ['Geli username iyo password.', 'أدخل اسم المستخدم وكلمة المرور.'],
  'Wrong username or password.': ['Username ama password waa khalad.', 'اسم المستخدم أو كلمة المرور خاطئة.'],
  'Current password is wrong.': ['Password-ka hadda waa khalad.', 'كلمة المرور الحالية خاطئة.'],
  'Type TIRTIR to confirm.': ['Qor TIRTIR si aad u xaqiijiso.', 'اكتب TIRTIR للتأكيد.'],
  'Password must be at least 4 characters.': ['Password ugu yaraan 4 xaraf.', 'كلمة المرور 4 أحرف على الأقل.'],
  'Username and full name are required.': ['Username iyo magaca buuxa waa qasab.', 'اسم المستخدم والاسم الكامل مطلوبان.'],
  'Username: letters/numbers only, at least 3.': ['Username: xarfo/tiro keliya, ugu yaraan 3.', 'اسم المستخدم: حروف/أرقام فقط، 3 على الأقل.'],
  'Invalid role.': ['Door khalad ah.', 'دور غير صالح.'],
  'This username is already taken.': ['Username-kan horay ayaa loo isticmaalay.', 'اسم المستخدم مستخدم مسبقاً.'],
  'User not found.': ['Isticmaale lama helin.', 'المستخدم غير موجود.'],
  'You cannot remove your own Admin role or deactivate yourself.': ['Naftaada lagama qaadi karo Admin-nimada ama lama joojin karo.', 'لا يمكنك إزالة صلاحية المدير عن نفسك أو إيقاف حسابك.'],
  'Invalid payment method: {0}': ['Habka lacag-bixinta waa khalad: {0}', 'طريقة دفع غير صالحة: {0}'],
  'Please write the reason (at least 3 characters).': ['Fadlan qor sababta (ugu yaraan 3 xaraf).', 'يرجى كتابة السبب (3 أحرف على الأقل).'],
  'Product name is required.': ['Magaca alaabta waa qasab.', 'اسم المنتج مطلوب.'],
  'Conversion factor must be greater than 0.': ['Conversion factor waa inuu ka weyn yahay 0.', 'معامل التحويل يجب أن يكون أكبر من 0.'],
  'Selling price must be greater than 0.': ['Qiimaha iibka waa inuu ka weyn yahay 0.', 'سعر البيع يجب أن يكون أكبر من 0.'],
  'Cost price cannot be negative.': ['Qiimaha iibsiga ma noqon karo taban.', 'سعر الشراء لا يمكن أن يكون سالباً.'],
  'The code "{0}" already belongs to: {1}': ['Koodka "{0}" waxaa horay u leh: {1}', 'الرمز "{0}" مستخدم لـ: {1}'],
  'The barcode "{0}" already belongs to: {1}': ['Barcode-ka "{0}" waxaa horay u leh: {1}', 'الباركود "{0}" مستخدم لـ: {1}'],
  'Product not found.': ['Alaab lama helin.', 'المنتج غير موجود.'],
  'Stock cannot be negative.': ['Stock ma noqon karo taban.', 'المخزون لا يمكن أن يكون سالباً.'],
  'No change.': ['Isbeddel ma jiro.', 'لا يوجد تغيير.'],
  'Category name is required.': ['Magaca qaybta waa qasab.', 'اسم الفئة مطلوب.'],
  'Category not found.': ['Qayb lama helin.', 'الفئة غير موجودة.'],
  'This category has products — move them first.': ['Qaybtan alaab ayaa ku jirta — marka hore beddel.', 'هذه الفئة تحتوي منتجات — انقلها أولاً.'],
  'The cart is empty.': ['Gaarigu waa madhan yahay.', 'السلة فارغة.'],
  'Product not found or disabled.': ['Alaab lama helin ama waa la joojiyay.', 'المنتج غير موجود أو موقوف.'],
  'Quantity of {0} must be greater than 0.': ['Tirada {0} waa inay ka weyn tahay 0.', 'كمية {0} يجب أن تكون أكبر من 0.'],
  'Price of {0} cannot be negative.': ['Qiimaha {0} ma noqon karo taban.', 'سعر {0} لا يمكن أن يكون سالباً.'],
  'Not enough stock: {0} — available {1}, requested {2}.': ['Stock kuma filna: {0} — waxaa yaal {1}, la codsaday {2}.', 'المخزون غير كافٍ: {0} — المتوفر {1}، المطلوب {2}.'],
  'Discount is larger than the total.': ['Qiimo-dhimistu waa ka badan tahay wadarta.', 'الخصم أكبر من الإجمالي.'],
  'Customer not found.': ['Macmiil lama helin.', 'العميل غير موجود.'],
  'A credit sale needs a customer — select the customer.': ['Iib dayn ah wuxuu u baahan yahay macmiil — dooro macmiilka.', 'البيع الآجل يحتاج إلى عميل — اختر العميل.'],
  '{0}: credit limit is {1}, current debt is {2}, available {3} — this sale adds {4} debt. Take more payment or reduce the items.':
    ['{0}: xadka daynta waa {1}, hadda wuxuu qabaa {2}, waxaa u haray {3} — iibkan wuxuu ku darayaa {4} dayn ah. Qaado lacag badan ama yaree alaabta.',
     '{0}: حد الدين {1}، الدين الحالي {2}، المتاح {3} — هذا البيع يضيف {4} ديناً. خذ دفعة أكبر أو قلّل الأصناف.'],
  'Sale not found.': ['Iib lama helin.', 'البيع غير موجود.'],
  'This sale was already voided.': ['Iibkan horay ayaa loo buriyay.', 'تم إلغاء هذا البيع مسبقاً.'],
  'Customer name is required.': ['Magaca macmiilka waa qasab.', 'اسم العميل مطلوب.'],
  'This phone belongs to another customer.': ['Telefoonkan macmiil kale ayaa leh.', 'هذا الهاتف لعميل آخر.'],
  'This customer has a balance ({0}) — cannot be deleted.': ['Macmiilkan haraa ayuu leeyahay ({0}) — lama tirtiri karo.', 'لدى هذا العميل رصيد ({0}) — لا يمكن حذفه.'],
  'Enter the amount.': ['Geli lacagta.', 'أدخل المبلغ.'],
  'Amount ({0}) is more than the debt ({1}).': ['Lacagta ({0}) waa ka badan tahay daynta ({1}).', 'المبلغ ({0}) أكبر من الدين ({1}).'],
  'Supplier name is required.': ['Magaca alaab-keenaha waa qasab.', 'اسم المورد مطلوب.'],
  'Supplier not found.': ['Alaab-keene lama helin.', 'المورد غير موجود.'],
  'This supplier has a balance — cannot be deleted.': ['Alaab-keenahan haraa ayaa u dhexeeya — lama tirtiri karo.', 'يوجد رصيد مع هذا المورد — لا يمكن حذفه.'],
  'The treasury has {0} in total — not enough for {1}. Add money first (Treasury → Deposit).':
    ['Qasnadda wadarteeda waa {0} — kuma filna {1}. Marka hore ku dar lacag (Qasnadda → Lacag gelin).',
     'إجمالي الخزينة {0} — غير كافٍ لـ {1}. أضف مالاً أولاً (الخزينة ← إيداع).'],
  'Add at least one product.': ['Ku dar ugu yaraan hal alaab.', 'أضف منتجاً واحداً على الأقل.'],
  'A credit purchase (unpaid amount) needs a supplier.': ['Iibsi dayn ah wuxuu u baahan yahay alaab-keene.', 'الشراء الآجل يحتاج إلى مورد.'],
  'Purchase not found.': ['Iibsi lama helin.', 'الشراء غير موجود.'],
  'This purchase was already voided.': ['Iibsigan horay ayaa loo buriyay.', 'تم إلغاء هذا الشراء مسبقاً.'],
  'Amount is more than what is owed ({0}).': ['Lacagta waa ka badan tahay inta lagu leeyahay ({0}).', 'المبلغ أكبر من المستحق ({0}).'],
  'Invalid money type.': ['Nooca lacagta waa khalad.', 'نوع الحركة غير صالح.'],
  'Enter the name of the person paid.': ['Geli magaca qofka lacagta la siiyay.', 'أدخل اسم الشخص المدفوع له.'],
  'Enter the name of the person.': ['Geli magaca qofka.', 'أدخل اسم الشخص.'],
  'Person not found.': ['Qof lama helin.', 'الشخص غير موجود.'],
  'Enter the amount given or the amount brought.': ['Geli lacagta la siiyay ama lacagta uu keenay.', 'أدخل المبلغ المُعطى أو المبلغ الذي أحضره.'],
  'This person still has a balance ({0}) — settle it first.': ['Qofkan weli haraa ayuu leeyahay ({0}) — marka hore dabool.', 'لا يزال لهذا الشخص رصيد ({0}) — سوّه أولاً.'],
  'Entry not found.': ['Qoraalka lama helin.', 'القيد غير موجود.'],
  'Not found or already voided.': ['Lama helin ama horay ayaa loo buriyay.', 'غير موجود أو تم إلغاؤه مسبقاً.'],
  'Sales and purchases are voided from their own pages.': ['Iibka iyo iibsiga waxaa laga buriyaa bogaggooda.', 'يتم إلغاء المبيعات والمشتريات من صفحاتها.'],
  'No image data received.': ['Sawir lama helin.', 'لم يتم استلام صورة.'],
  'Invalid image data.': ['Sawirku waa khalad.', 'بيانات الصورة غير صالحة.'],
  'Opening stock': ['Stock bilow', 'مخزون افتتاحي'],
  'Second unit: enter how many {0} it contains.': ['Halbeegga 2aad: geli inta {0} uu ka kooban yahay.', 'الوحدة الثانية: أدخل كم {0} تحتوي.'],
  'Invalid unit name.': ['Magaca halbeegga waa khalad.', 'اسم الوحدة غير صالح.'],
  'Biometric verification failed.': ['Xaqiijinta farta waa ku guuldarreysatay.', 'فشل التحقق البيومتري.'],
  'This device is not registered.': ['Qalabkan lama diiwaangelin — ku gal password.', 'هذا الجهاز غير مسجل — ادخل بكلمة المرور.'],
  'This device or account has been disabled.': ['Qalabkan ama akoonkan waa la joojiyay.', 'تم إيقاف هذا الجهاز أو الحساب.'],
  'Edited from product form': ['Laga beddelay foomka alaabta', 'تم التعديل من نموذج المنتج'],
  'Enter the dollar rate — how many {0} equal 1 USD.': ['Geli wajaale doolarka — 1 USD imisa {0} ayuu yahay.', 'أدخل سعر الدولار — كم {0} يساوي 1 دولار.'],
  'Set today\'s dollar rate first.': ['Marka hore geli wajaale doolarka ee maanta.', 'أدخل سعر الدولار لهذا اليوم أولاً.'],
  'Branch name is required.': ['Magaca dukaanka waa qasab.', 'اسم الفرع مطلوب.'],
  'Branch not found.': ['Dukaan lama helin.', 'الفرع غير موجود.'],
  'Main House cannot be removed.': ['Main House lama tirtiri karo.', 'لا يمكن حذف البيت الرئيسي.'],
  'At least one branch must remain.': ['Waa in ugu yaraan hal dukaan haro.', 'يجب أن يبقى فرع واحد على الأقل.']
,
  'This invoice prefix is already used by another branch.': ['Horgalaha invoice-kan hore ayaa loo isticmaalay dukaan kale.', 'بادئة الفاتورة هذه مستخدمة بالفعل في فرع آخر.'],
  'Transfer not found.': ['Rarid lama helin.', 'النقل غير موجود.'],
  'Select the store the goods are transferred to.': ['Dooro baqaarka alaabta loo rarayo.', 'اختر الفرع المرسل إليه.'],
  'Choose a store different from the one the goods are leaving.': ['Dooro dukaan ka duwan tan alaabta ka baxayso.', 'اختر فرعاً مختلفاً عن الفرع المُرسِل.'],
  'This transfer was already voided.': ['Raristan horay aa loo buriyay.', 'تم إلغاء هذا النقل مسبقاً.'],
  'API key looks wrong — it must start with sk-.': ['Furaha API-ga waa khalad — waa inuu ku bilaabmaa sk-.', 'مفتاح API غير صحيح — يجب أن يبدأ بـ sk-.'],
  'AI is not set up — paste your API key first.': ['AI-ga lama dejin — marka hore geli furaha API-ga.', 'لم يتم إعداد الذكاء الاصطناعي — الصق مفتاح API أولاً.'],
  'AI is switched off in Settings.': ['AI-ga waa la damiyay Dejinta dhexdeeda.', 'الذكاء الاصطناعي متوقف في الإعدادات.'],
  'AI request failed: {0}': ['Codsi AI-ga waa fashilmay: {0}', 'فشل طلب الذكاء الاصطناعي: {0}'],
  'Type a question first.': ['Marka hore qor su\'aal.', 'اكتب سؤالاً أولاً.'],
  'The AI did not return an answer.': ['AI-ga jawaab ma soo celin.', 'لم يُرجع الذكاء الاصطناعي إجابة.'],
  'This model is not available for your key — open Settings → AI → Load models and choose another.': ['Moodhkan laguma helin furahaaga — fur Settings → AI → Load models oo dooro mid kale.', 'هذا الطراز غير متاح لمفتاحك — افتح الإعدادات ← AI ← Load models واختر آخر.'],
  'Which branch should this sale be recorded in?': ['Iibkan dukaan kee lagu diiwaangeliyaa?', 'في أي فرع يُسجَّل هذا البيع؟'],
  'Which product did you mean? Write the name exactly as it is in Products.': ['Alaabtee ayaad ula jeeddaa? Qor magaca sida Products ku yaal.', 'أي منتج تقصد؟ اكتب الاسم كما هو في المنتجات.'],
  '{0}: is it {1}?': ['{0}: {1}?', '{0}: هل هو {1}?'],
  'or': ['mise', 'أم'],
  'How many {0}?': ['Immisa {0}?', 'كم {0}?'],
  'Which product and how many should I sell?': ['Alaabtee iyo immisa ayaan iibinayaa?', 'أي منتج وكم أبيع؟'],
  'Customer not found: {0}. Add the customer first or use another name.': ['Macmiil lama helin: {0}. Marka hore ku dar macmiilka ama isticmaal magac kale.', 'العميل غير موجود: {0}. أضف العميل أولاً أو استخدم اسماً آخر.'],
  'This is a credit sale — which customer should carry the debt?': ['Kani waa iib deyn — macmiilkee deynta qaadanayaa?', 'هذا بيع بالدين — أي عميل يحمل الدين؟'],
  'Confirm the sale below.': ['Xaqiiji iibka hoose.', 'أكد البيع أدناه.'],
  'Confirm the void below.': ['Xaqiiji burinta hoose.', 'أكد الإلغاء أدناه.'],
  'I could not find invoice {0}. Which invoice should I void?': ['Ma heli karin invoice {0}. Invoicenkee ayaan buriyaa?', 'لم أجد الفاتورة {0}. أي فاتورة ألغي؟'],
  'More than one invoice matches {0}. Which one?': ['In ka badan hal invoice ayaa u dhigma {0}. Keebaa?', 'أكثر من فاتورة تطابق {0}. أيها؟'],
  'Invoice {0} was already voided.': ['Invoice {0} hore ayaa loo buriyay.', 'الفاتورة {0} أُلغيت سابقاً.'],
  'I could not read the image. Take a clearer photo (whole invoice, good light) or type the items.': ['Sawirka lama akhrin karin. Soo qaad sawir cad (invoice oo dhan, iftiin wanaagsan) ama alaabta qor.', 'لم أستطع قراءة الصورة. التقط صورة أوضح (الفاتورة كاملة، إضاءة جيدة) أو اكتب الأصناف.'],
  'Not enough stock at {0}: {1} needs {2} {3}, only {4} left.': ['Stock kuguma filna {0}: {1} wuxuu u baahan yahay {2} {3}, waxaa hadhay {4} oo keliya.', 'المخزون غير كافٍ في {0}: {1} يحتاج {2} {3}، المتبقي {4} فقط.']
};
function tr_(k, args) {
  let s = _LANG === 'en' ? k : ((MSG[k] || [])[_LANG === 'ar' ? 1 : 0] || k);
  (args || []).forEach(function (a, i) { s = s.split('{' + i + '}').join(String(a)); });
  return s;
}
function err_(k) { return new Error(tr_(k, Array.prototype.slice.call(arguments, 1))); }

// ==========================================================================================
// 1. ENTRY + API DISPATCHER
// ==========================================================================================

function doGet(e) {
  const prm = (e && e.parameter) || {};
  if (prm.bot) return ContentService.createTextOutput(JSON.stringify({ ok: true, now: now_(),
    data: { shop: settingsMap_().shopName || 'Dukaan Pro', bot: true, pdf: true } })).setMimeType(ContentService.MimeType.JSON);
  if (prm.inv) return verifyPage_(String(prm.inv), String(prm.k || ''));
  if (prm.bioKey) return bioKey_(String(prm.bioKey), String(prm.sig || ''));
  if (prm.bridge) return HtmlService.createHtmlOutput(BRIDGE_HTML_).setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  return HtmlService.createHtmlOutputFromFile('index')
    .setTitle('Dukaan Pro')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/** Jid kayd ah: bog yar oo codsiyada app-ka (APK) u gudbiya google.script.run, haddii fetch la diido. */
const BRIDGE_HTML_ = '<!doctype html><html><head><base target="_top"></head><body><script>' +
  'window.addEventListener("message",function(e){var d=e.data;if(!d||d.dpRpc!==1)return;var src=e.source;' +
  'google.script.run.withSuccessHandler(function(r){src.postMessage({dpRpc:2,id:d.id,res:r},"*");})' +
  '.withFailureHandler(function(x){src.postMessage({dpRpc:2,id:d.id,err:String((x&&x.message)||x)},"*");})' +
  '.api(d.action,d.token,d.payload,d.lang);});' +
  'window.top.postMessage({dpRpc:0},"*");<\/script></body></html>';

/** JSON API (App-ka Android oo bogga gudaha ku sita): POST {action, token, payload, lang} → JSON.
 *  Waxay u shaqaysaa sida google.script.run, laakiin bogga app-ka looma soo dejiyo Google mar walba. */
function doPost(e) {
  // Bot-ka WhatsApp (Render) -> { wa, tool, args }  ·  jawaab: { ok, now, data }
  try {
    const bp = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (bp && bp.tool && bp.wa !== undefined) {
      return ContentService.createTextOutput(JSON.stringify(botEntry_(bp))).setMimeType(ContentService.MimeType.JSON);
    }
  } catch (x0) { /* dhaqanka caadiga ah hoose */ }
  let out;
  try {
    const b = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    out = api(String(b.action || ''), b.token || null, b.payload || {}, b.lang || 'so');
  } catch (x) { out = JSON.stringify({ ok: false, error: 'Bad request' }); }
  return ContentService.createTextOutput(out).setMimeType(ContentService.MimeType.JSON);
}

/** Bogga QR-ka: marka invoice-ka QR-kiisa la scan-gareeyo, halkan ayaa xogta invoice-ka lagu tusaa (akhris keliya). */
function appUrl_() { try { return ScriptApp.getService().getUrl() || ''; } catch (e) { return ''; } }
function vkey_(inv) { return hash_('V|' + inv).slice(0, 12); }
function verifyPage_(inv, k) {
  const esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  const st = settingsMap_();
  const s = readAll_('Sales').find(function (x) { return String(x.Invoice) === inv; });
  const ok = !!s && k === vkey_(inv);
  // Taariikh sida sawirka: 9/13/2026 03:28 PM
  const usDate = function (d) {
    const m = String(d || '').match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/);
    if (!m) return esc(d);
    let h = +m[4]; const ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12;
    return (+m[2]) + '/' + (+m[3]) + '/' + m[1] + ' ' + ('0' + h).slice(-2) + ':' + m[5] + ' ' + ap;
  };
  let receipt = '', status = '', wa = '';
  if (!ok) {
    status = '<div class="st bad">✖ Invoice lama helin · Not found · غير موجود</div>';
  } else {
    const items = readAll_('SaleItems').filter(function (i) { return i.SaleId === s.ID; });
    const voided = s.Status === 'Void';
    status = voided ? '<div class="st bad">✖ Invoice-kan waa la buriyay · VOIDED · ملغاة</div>' : '<div class="st ok">✔ Invoice sax ah · Valid · فاتورة صحيحة</div>';
    const cust = s.CustomerName === 'Walk-in' ? 'Walk-in customer' : s.CustomerName;
    receipt = '<div id="rc" class="rc"><h2>' + esc(st.shopName || 'MY SHOP') + '</h2>' +
      ([st.shopAddress, st.shopPhone ? 'Tel: ' + st.shopPhone : ''].filter(String).length ? '<div class="sub">' + esc([st.shopAddress, st.shopPhone ? 'Tel: ' + st.shopPhone : ''].filter(String).join(' · ')) + '</div>' : '') +
      '<hr><div class="meta"><div>Invoice: ' + esc(s.Invoice) + '</div><div>Date: ' + usDate(s.Date) + '</div><div>Customer: ' + esc(cust) + '</div></div><hr>' +
      '<table class="it"><tr><th>Item</th><th>Qty</th><th>Price</th><th>Total</th></tr>' +
      items.map(function (i) { return '<tr><td>' + esc(i.ProductName) + '</td><td>' + esc(num_(i.Qty) + ' ' + (i.Unit || '')) + '</td><td>' + fmt_(i.Price) + '</td><td>' + fmt_(i.Total) + '</td></tr>'; }).join('') +
      '</table><hr><table class="tot">' +
      '<tr><td>Subtotal</td><td>' + fmt_(s.Subtotal) + '</td></tr><tr><td>Discount</td><td>' + fmt_(s.Discount) + '</td></tr>' +
      '<tr class="b"><td>Grand Total</td><td>' + fmt_(s.Total) + '</td></tr><tr><td>Paid</td><td>' + fmt_(s.Paid) + '</td></tr>' +
      '<tr><td>Change</td><td>0.00</td></tr><tr><td>Balance Due</td><td>' + fmt_(s.Debt) + '</td></tr>' +
      (num_(s.DebtUsd) > 0 ? '<tr><td>Balance Due ($)</td><td>' + usd_(s.DebtUsd) + '</td></tr>' : '') + '</table>' +
      (voided ? '<div class="void">*** VOID ***</div>' : '') +
      '<hr><div class="ty">' + esc(st.receiptFooter ? 'Thank you!' : 'Thank you!') + '</div></div>';
    wa = [st.shopName || '', 'Invoice: ' + s.Invoice, 'Date: ' + usDate(s.Date).replace(/&amp;/g, '&'), 'Customer: ' + cust,
      'Grand Total: ' + fmt_(s.Total) + ' ' + (st.currency || 'ETB'), 'Paid: ' + fmt_(s.Paid), 'Balance Due: ' + fmt_(s.Debt)].join('\n');
  }
  const html = '<!doctype html><html><head><meta charset="utf-8"><title>' + esc(inv) + '</title><style>' +
    'body{margin:0;background:#eef2f1;font-family:system-ui,-apple-system,Segoe UI,sans-serif;color:#111}.w{max-width:460px;margin:0 auto;padding:14px}' +
    '.st{padding:11px 14px;border-radius:12px;font-weight:700;margin-bottom:12px;font-size:14px}.ok{background:#dcfce7;color:#166534}.bad{background:#fde8e8;color:#b91c1c}' +
    '.rc{background:#fff;font-family:"Courier New",Courier,monospace;color:#000;padding:26px 22px;font-size:15px;line-height:1.65}' +
    '.rc h2{text-align:center;margin:0;font-size:18px;letter-spacing:.06em;text-transform:uppercase}.rc .sub{text-align:center;font-size:12px;color:#444;margin-top:4px}' +
    '.rc hr{border:0;border-top:1.5px dashed #bdbdbd;margin:18px 0}.rc table{width:100%;border-collapse:collapse;font-size:14.5px}' +
    '.rc .it th{text-align:left;font-weight:800;padding:0 6px 6px 0}.rc .it td{padding:3px 6px 3px 0;vertical-align:top}' +
    '.rc .tot td{padding:3px 0}.rc .tot td:last-child{text-align:right}.rc .tot .b td{font-weight:800}.rc .ty{text-align:center}' +
    '.rc .void{text-align:center;color:#b91c1c;font-weight:800;margin-top:10px;font-size:18px}' +
    '#shot{display:none;width:100%;border-radius:10px;box-shadow:0 6px 22px #0002}.hint{font-size:12.5px;color:#555;text-align:center;margin:8px 0}' +
    '.btns{display:flex;gap:10px;margin-top:12px}.btns a,.btns button{flex:1;border:0;border-radius:12px;padding:13px;font-weight:700;font-size:15px;text-align:center;text-decoration:none;cursor:pointer}' +
    '.dl{background:#0f766e;color:#fff}.wa{background:#25d366;color:#fff}' +
    '</style></head><body><div class="w">' + status +
    (receipt ? receipt + '<img id="shot" alt="invoice"><div class="hint" id="hint">⏳ Sawirka waa la diyaarinayaa…</div>' +
      '<div class="btns"><a class="dl" id="dl" download="' + esc(inv) + '.png" href="#">⬇ Soo deji sawirka</a><button class="wa" id="wa">WhatsApp</button></div>' : '') +
    '</div>' +
    (receipt ? '<script src="https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js"></script><script>' +
      'var WA=' + JSON.stringify(wa) + ',NAME=' + JSON.stringify(inv + '.png') + ',BLOB=null;' +
      'function done(c){var u=c.toDataURL("image/png");var im=document.getElementById("shot");im.src=u;im.style.display="block";document.getElementById("rc").style.display="none";' +
      'document.getElementById("dl").href=u;document.getElementById("hint").textContent="Sawirka ku hay farta (long-press) si aad u kaydiso ama u wadaagto · Long-press to save/share";' +
      'c.toBlob(function(b){BLOB=b;});}' +
      'window.addEventListener("load",function(){if(!window.html2canvas){document.getElementById("hint").textContent="";return;}' +
      'html2canvas(document.getElementById("rc"),{scale:2.5,backgroundColor:"#ffffff"}).then(done).catch(function(){document.getElementById("hint").textContent="";});});' +
      'document.getElementById("wa").onclick=function(){try{if(BLOB&&navigator.canShare){var f=new File([BLOB],NAME,{type:"image/png"});' +
      'if(navigator.canShare({files:[f]})){navigator.share({files:[f],text:WA}).catch(function(){});return;}}}catch(e){}' +
      'window.open("https://wa.me/?text="+encodeURIComponent(WA),"_blank");};' +
      '</script>' : '') +
    '</body></html>';
  return HtmlService.createHtmlOutput(html).setTitle(inv)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/** Ka socodsii editor-ka mar keliya. */
function setup() {
  Object.keys(SCHEMA).forEach(function (n) { sheet_(n); });
  seed_();
  ensureBranches_();
  Logger.log('✅ Diyaar. Database: ' + ss_().getUrl());
  return ss_().getUrl();
}

const ACTIONS = {
  publicInfo:        { fn: publicInfo_,        roles: 'PUBLIC' },
  bootstrap:         { fn: bootstrap_,         roles: ANY },
  dashboard:         { fn: dashboard_,         roles: ANY },
  changePassword:    { fn: changePassword_,    roles: ANY, write: true },
  listProducts:      { fn: listProducts_,      roles: ANY },
  saveProduct:       { fn: saveProduct_,       roles: MGR, write: true },
  deleteProduct:     { fn: deleteProduct_,     roles: MGR, write: true },
  adjustStock:       { fn: adjustStock_,       roles: MGR, write: true },
  productMoves:      { fn: productMoves_,      roles: ANY },
  saveCategory:      { fn: saveCategory_,      roles: MGR, write: true },
  deleteCategory:    { fn: deleteCategory_,    roles: MGR, write: true },
  seedFood:          { fn: seedFood_,          roles: MGR, write: true },
  createSale:        { fn: createSale_,        roles: ANY, write: true },
  listSales:         { fn: listSales_,         roles: ANY },
  getSale:           { fn: getSale_,           roles: ANY },
  voidSale:          { fn: voidSale_,          roles: MGR, write: true },
  listCustomers:     { fn: listCustomers_,     roles: ANY },
  saveCustomer:      { fn: saveCustomer_,      roles: ANY, write: true },
  deleteCustomer:    { fn: deleteCustomer_,    roles: MGR, write: true },
  customerStatement: { fn: customerStatement_, roles: ANY },
  customerItems:     { fn: customerItems_,     roles: ANY },
  recordPayment:     { fn: recordPayment_,     roles: ANY, write: true },
  listPeople:        { fn: listPeople_,        roles: MGR },
  savePerson:        { fn: savePerson_,        roles: MGR, write: true },
  deletePerson:      { fn: deletePerson_,      roles: MGR, write: true },
  personStatement:   { fn: personStatement_,   roles: MGR },
  addPersonEntry:    { fn: addPersonEntry_,    roles: MGR, write: true },
  voidPersonEntry:   { fn: voidPersonEntry_,   roles: MGR, write: true },
  listPurchases:     { fn: listPurchases_,     roles: MGR },
  getPurchase:       { fn: getPurchase_,       roles: MGR },
  createPurchase:    { fn: createPurchase_,    roles: MGR, write: true },
  voidPurchase:      { fn: voidPurchase_,      roles: MGR, write: true },
  createTransfer:    { fn: createTransfer_,    roles: MGR, write: true },
  listTransfers:     { fn: listTransfers_,     roles: MGR },
  getTransfer:       { fn: getTransfer_,       roles: MGR },
  voidTransfer:      { fn: voidTransfer_,      roles: MGR, write: true },
  listSuppliers:     { fn: listSuppliers_,     roles: MGR },
  saveSupplier:      { fn: saveSupplier_,      roles: MGR, write: true },
  deleteSupplier:    { fn: deleteSupplier_,    roles: MGR, write: true },
  supplierStatement: { fn: supplierStatement_, roles: MGR },
  paySupplier:       { fn: paySupplier_,       roles: MGR, write: true },
  treasury:          { fn: treasury_,          roles: MGR },
  addTreasury:       { fn: addTreasury_,       roles: MGR, write: true },
  voidEntry:         { fn: voidEntry_,         roles: MGR, write: true },
  reports:           { fn: reports_,           roles: ANY },
  itemsReport:       { fn: itemsReport_,       roles: ANY },
  audit:             { fn: auditList_,         roles: ADM },
  listUsers:         { fn: listUsers_,         roles: ADM },
  saveUser:          { fn: saveUser_,          roles: ADM, write: true },
  listBranches:      { fn: listBranches_,      roles: ADM },
  saveBranch:        { fn: saveBranch_,        roles: ADM, write: true },
  deleteBranch:      { fn: deleteBranch_,      roles: ADM, write: true },
  getSettings:       { fn: getSettings_,       roles: ADM },
  saveSettings:      { fn: saveSettings_,      roles: ADM, write: true },
  aiStatus:          { fn: aiStatus_,          roles: ADM },
  aiSave:            { fn: aiSave_,            roles: ADM, write: true },
  aiModels:          { fn: aiModels_,          roles: ADM },
  aiChat:            { fn: aiChat_,            roles: ADM },
  aiMemoryClear:     { fn: aiMemClear_,        roles: ADM, write: true },
  aiChatClear:       { fn: aiChatClear_,       roles: ADM, write: true },
  aiSaleConfirm:     { fn: aiSaleConfirm_,     roles: ADM, write: true },
  aiVoidConfirm:     { fn: aiVoidConfirm_,     roles: MGR, write: true },
  waStatus:          { fn: waStatus_,          roles: ADM },
  waSave:            { fn: waSave_,            roles: ADM, write: true },
  botStatus:         { fn: botStatus_,         roles: ADM },
  botSave:           { fn: botSave_,           roles: ADM, write: true },
  invoicePdf:        { fn: pdfInvoiceAction_,  roles: ANY },
  dayPdf:            { fn: pdfDayAction_,      roles: ANY },
  bioTicket:         { fn: bioTicket_,         roles: ANY },
  bioSave:           { fn: bioSave_,           roles: ANY, write: true },
  bioList:           { fn: bioList_,           roles: ANY },
  bioRevoke:         { fn: bioRevoke_,         roles: ANY, write: true },
  devEnroll:         { fn: devEnroll_,         roles: ANY, write: true },
  setRate:           { fn: setRate_,           roles: MGR, write: true },
  rates:             { fn: listRates_,         roles: ANY },
  ping:              { fn: ping_,              roles: ANY },
  resyncData:        { fn: resyncData_,        roles: ADM },
  clearAllData:      { fn: clearAllData_,      roles: ADM, write: true }
};

function api(action, token, payload, lang) {
  _LANG = ['en', 'so', 'ar'].indexOf(lang) > -1 ? lang : 'so';
  try {
    payload = payload || {};
    ensureBranches_();
    if (action === 'login' || action === 'bioLogin' || action === 'devLogin') {
      const r = action === 'login' ? login_(payload) : action === 'bioLogin' ? bioLogin_(payload) : devLogin_(payload);
      flushDirty_();
      setCtx_(r.user, payload); _STOCKMAP = null;
      if (payload.boot) r.boot = bootstrap_({ dash: true }, r.user);
      return JSON.stringify({ ok: true, data: r });
    }
    const def = ACTIONS[action];
    if (!def) throw err_('Unknown action: {0}', action);
    if (def.roles === 'PUBLIC') return JSON.stringify({ ok: true, data: def.fn(payload) });
    const user = auth_(token);
    if (def.roles && def.roles.indexOf(user.role) < 0) throw err_('You do not have permission for this action.');
    setCtx_(user, payload); _STOCKMAP = null;
    let result;
    if (def.write) {
      const lock = LockService.getScriptLock();
      if (!lock.tryLock(30000)) throw err_('The system is busy — please try again.');
      try { result = def.fn(payload, user); } finally { flushDirty_(); lock.releaseLock(); }
    } else {
      try { result = def.fn(payload, user); } finally { flushDirty_(); }
    }
    return JSON.stringify({ ok: true, data: result === undefined ? null : result });
  } catch (e) {
    return JSON.stringify({ ok: false, error: (e && e.message) || String(e), auth: !!(e && e.isAuth) });
  }
}

// ==========================================================================================
// 2. DATABASE HELPERS
// ==========================================================================================

let _SS = null;
const _MEMO = {};
const _HEAD = {};

function ss_() {
  if (_SS) return _SS;
  if (CONFIG.SHEET_ID) { _SS = SpreadsheetApp.openById(CONFIG.SHEET_ID); return _SS; }
  try { const a = SpreadsheetApp.getActiveSpreadsheet(); if (a) { _SS = a; return _SS; } } catch (e) { /* standalone */ }
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('DB_ID');
  if (id) { _SS = SpreadsheetApp.openById(id); return _SS; }
  const created = SpreadsheetApp.create('Dukaan Pro — Database');
  props.setProperty('DB_ID', created.getId());
  _SS = created;
  return _SS;
}

function sheet_(name) {
  const ss = ss_();
  let sh = ss.getSheetByName(name);
  const want = SCHEMA[name];
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, want.length).setValues([want]).setFontWeight('bold').setBackground('#0f766e').setFontColor('#ffffff');
    sh.setFrozenRows(1);
    _HEAD[name] = want.slice();
    return sh;
  }
  if (!_HEAD[name]) {
    const lastCol = Math.max(sh.getLastColumn(), 1);
    let have = sh.getRange(1, 1, 1, lastCol).getValues()[0].map(String);
    if (have.length === 1 && have[0] === '') have = [];
    const missing = want.filter(function (h) { return have.indexOf(h) < 0; });
    if (missing.length) {
      sh.getRange(1, have.length + 1, 1, missing.length).setValues([missing]).setFontWeight('bold');
      have = have.concat(missing);
    }
    _HEAD[name] = have;
  }
  return sh;
}

function clean_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, CONFIG.TZ, 'yyyy-MM-dd HH:mm:ss');
  return v;
}
function toCell_(k, v) {
  if (v === undefined || v === null) return '';
  if (typeof v === 'string' && v !== '') {
    if (v.charAt(0) === "'") return v;
    if (TEXT_COLS.indexOf(k) > -1 || /^[=+@]/.test(v)) return "'" + v;
  }
  return v;
}
// ---- KAYDIN DEGDEG AH (CacheService): sheet-ka mar keliya ayaa la akhriyaa, kadibna xogta waxaa laga
//   keenaa cache-ka (~50ms halkii 1–3s). Qoraal kasta (append_/update_) wuxuu beddelaa nooca (version),
//   sidaas darteed xog duug ah waligeed lama siiyo. AuditLog lama kaydiyo.
const NOCACHE = { AuditLog: 1 };
const _DIRTY = {};
let _CACHE = null;
function cache_() { return _CACHE || (_CACHE = CacheService.getScriptCache()); }
function schemaTag_(name) { let h = 0; const t = (SCHEMA[name] || []).join('|'); for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }
function ver_(name) { return cache_().get('DV_' + name) || ''; }
function cacheGet_(name) {
  if (NOCACHE[name] || _DIRTY[name]) return null;
  try {
    const v = ver_(name); if (!v) return null;
    const base = 'DC_' + name + '_' + schemaTag_(name) + '_' + v;
    const n = Number(cache_().get(base) || 0); if (!n) return null;
    const keys = []; for (let i = 0; i < n; i++) keys.push(base + '_' + i);
    const got = cache_().getAll(keys); let txt = '';
    for (let i = 0; i < n; i++) { const c = got[keys[i]]; if (c == null) return null; txt += c; }
    const pack = JSON.parse(txt);
    if (!cache_().get('DCHK_' + name)) {
      const sh = ss_().getSheetByName(name);
      const rows = sh ? Math.max(0, sh.getLastRow() - 1) : -1;
      if (rows !== pack.r.length) { bumpVer_(name); return null; }
      cache_().put('DCHK_' + name, '1', 60);
    }
    _HEAD[name] = _HEAD[name] || pack.h;
    return pack.r.map(function (row, i) { const o = { _r: i + 2 }; pack.h.forEach(function (k, c) { if (k) o[k] = row[c]; }); return o; });
  } catch (e) { return null; }
}
function cachePut_(name, h, vals) {
  if (NOCACHE[name] || _DIRTY[name]) return;
  try {
    let v = ver_(name);
    if (!v) { v = Utilities.getUuid().slice(0, 8); cache_().put('DV_' + name, v, 21600); }
    const txt = JSON.stringify({ h: h, r: vals });
    if (txt.length > 4000000) return;
    const base = 'DC_' + name + '_' + schemaTag_(name) + '_' + v, CH = 90000, put = {};
    let n = 0; for (let i = 0; i < txt.length; i += CH) put[base + '_' + (n++)] = txt.slice(i, i + CH);
    put[base] = String(n);
    cache_().putAll(put, 21600);
  } catch (e) { /* cache waa ikhtiyaari */ }
}
function bumpVer_(name) { try { cache_().put('DV_' + name, Utilities.getUuid().slice(0, 8), 21600); cache_().remove('DCHK_' + name); } catch (e) {} }
/** Marka Sheet-ka gacanta wax looga beddelo (edit / clear): kaydka sheet-kaas waa la cusboonaysiiyaa. */
function onEdit(e) { try { const n = e && e.range && e.range.getSheet().getName(); if (n && SCHEMA[n]) bumpVer_(n); } catch (x) {} }
/** Qoraal kasta kadib: SpreadsheetApp.flush() → nooc cusub (kuwa kale waxay helaan xogta cusub). */
function flushDirty_() {
  const names = Object.keys(_DIRTY); if (!names.length) return;
  try { SpreadsheetApp.flush(); } catch (e) {}
  const put = {}; names.forEach(function (n) { put['DV_' + n] = Utilities.getUuid().slice(0, 8); delete _DIRTY[n]; });
  try { cache_().putAll(put, 21600); } catch (e) {}
}
function readAll_(name) {
  if (_MEMO[name]) return _MEMO[name];
  const hit = cacheGet_(name);
  if (hit) { _MEMO[name] = hit; return hit; }
  const sh = sheet_(name);
  const h = _HEAD[name];
  const last = sh.getLastRow();
  let out = [];
  if (last >= 2) {
    const vals = sh.getRange(2, 1, last - 1, h.length).getValues();
    out = vals.map(function (row, i) {
      const o = { _r: i + 2 };
      h.forEach(function (k, c) { if (k) o[k] = clean_(row[c]); });
      return o;
    });
    cachePut_(name, h, out.map(function (o) { return h.map(function (k) { return k ? o[k] : ''; }); }));
  } else cachePut_(name, h, []);
  _MEMO[name] = out;
  return out;
}
function append_(name, objs) {
  if (!objs || !objs.length) return;
  const sh = sheet_(name);
  const h = _HEAD[name];
  const rows = objs.map(function (o) { return h.map(function (k) { return toCell_(k, o[k]); }); });
  const start = sh.getLastRow() + 1;
  const need = start + rows.length - 1;
  if (need > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), need - sh.getMaxRows() + 50);
  sh.getRange(start, 1, rows.length, h.length).setValues(rows);
  delete _MEMO[name]; _DIRTY[name] = 1;
}
function update_(name, obj, patch) {
  const sh = sheet_(name);
  const h = _HEAD[name];
  const row = h.map(function (k) { return toCell_(k, Object.prototype.hasOwnProperty.call(patch, k) ? patch[k] : obj[k]); });
  sh.getRange(obj._r, 1, 1, h.length).setValues([row]);
  Object.keys(patch).forEach(function (k) { obj[k] = patch[k]; });
  _DIRTY[name] = 1;
}
function findById_(name, id) { return readAll_(name).find(function (r) { return String(r.ID) === String(id); }) || null; }
function byId_(rows) { const m = {}; rows.forEach(function (r) { m[r.ID] = r; }); return m; }

// ==========================================================================================
// 3. UTILITIES
// ==========================================================================================

function num_(v) { const n = Number(v); return isNaN(n) ? 0 : n; }
function r2_(n) { return Math.round((num_(n) + Number.EPSILON) * 100) / 100; }
function r4_(n) { return Math.round(num_(n) * 10000) / 10000; }
function bool_(v) { return v === true || String(v).toUpperCase() === 'TRUE' || v === 'yes'; }
function now_() { return Utilities.formatDate(new Date(), CONFIG.TZ, 'yyyy-MM-dd HH:mm:ss'); }
function today_() { return Utilities.formatDate(new Date(), CONFIG.TZ, 'yyyy-MM-dd'); }
function d10_(s) { return String(s || '').slice(0, 10); }
function fmt_(n) { return r2_(n).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
function uid_(p) { return p + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 6).toUpperCase(); }
function nextSeq_(prefix, branch) {
  const props = PropertiesService.getScriptProperties();
  const key = branch ? 'SEQ_' + prefix + '_' + String(branch) : 'SEQ_' + prefix;
  let n = Number(props.getProperty(key) || 0);
  let label = prefix;
  let b = null;
  if (branch) {
    b = readAll_('Branches').find(function (x) { return String(x.ID) === String(branch); });
    if (prefix === 'INV') {
      const pfx = b ? String(b.InvoicePrefix || '').trim().replace(/-+$/, '') : '';
      if (pfx) label = pfx;
      else if (String(branch) !== 'MAIN') label = String(branch);
    }
    // Lambarka invoice-ka waa mid dukaan kastaa u gaar ah. Marka ugu horreysa ee dukaan
    // sequence la helo, waxaa laga bilaabaa lambarka ugu dambeeyay ee iibkiisa.
    if (!n && prefix === 'INV') {
      readAll_('Sales').forEach(function (s) {
        if (String(s.BranchId || 'MAIN') !== String(branch)) return;
        const m = String(s.Invoice || '').match(/(\d+)\s*$/);
        if (m) n = Math.max(n, Number(m[1]) || 0);
      });
      if (b && num_(b.InvoiceNext) > n) n = num_(b.InvoiceNext) - 1;
    }
  }
  n += 1;
  props.setProperty(key, String(n));
  if (b && prefix === 'INV') update_('Branches', b, { InvoiceNext: n + 1 });
  return label + '-' + ('000000' + n).slice(-6);
}
function hash_(pw) {
  const d = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(pw) + CONFIG.SALT);
  return d.map(function (b) { return ('0' + (b & 0xFF).toString(16)).slice(-2); }).join('');
}
function isMgr_(u) { return MGR.indexOf(u.role) > -1; }
function checkMethod_(m) { if (CONFIG.METHODS.indexOf(m) < 0) throw err_('Invalid payment method: {0}', m); return m; }
function needReason_(r) { const s = String(r || '').trim(); if (s.length < 3) throw err_('Please write the reason (at least 3 characters).'); return s; }
function dateOrNow_(d) {
  const s = String(d || '').trim();
  const n = now_();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s + ' ' + String(n).slice(11);
  return n;
}
function note_(base, note) { note = String(note || '').trim(); return base + (note ? ' — ' + note : ''); }

// ==========================================================================================
// 3a. BRANCH CONTEXT — dukaan kasta xogtiiisa, Admin-ka Main House wuxuu arkaa dhammaan
// ==========================================================================================
let _CTX = null;
function validBranch_(id) {
  id = String(id || '');
  if (!id) return false;
  const rows = readAll_('Branches');
  if (!rows.length) return BRANCH_IDS.indexOf(id) > -1;
  return rows.some(function (b) { return String(b.ID) === id && b.Status !== 'Inactive'; });
}
function branchFor_(u, p) {
  // Shaqaalaha waa la xirey dukaankooda — ma dooran karaan dukaan kale.
  if (!u || u.role !== 'Admin') {
    const b = validBranch_(u && u.branchId) ? u.branchId : 'MAIN';
    return { branch: b, consolidated: false, showProfit: false, user: u };
  }
  // Admin: Main House = dhammaan dukaamada (consolidated) + faa'iido.
  const b = p && validBranch_(p.branch) ? String(p.branch) : 'MAIN';
  return { branch: b, consolidated: b === 'MAIN', showProfit: b === 'MAIN', user: u };
}
function setCtx_(u, p) { _CTX = branchFor_(u, p); return _CTX; }
function ctx_() { return _CTX || branchFor_(null, null); }
function activeBranch_() { return ctx_().branch; }
function isConsolidated_() { return !!ctx_().consolidated; }
function showProfit_() { return !!ctx_().showProfit; }
function rowBranch_(r) { return String((r && r.BranchId) || 'MAIN'); }
function inActive_(r) { return isConsolidated_() || rowBranch_(r) === activeBranch_(); }
function allBranches_() {
  const rows = readAll_('Branches');
  if (!rows.length) return BRANCHES.map(function (b) { return { ID: b.ID, Name: b.Name, Code: b.ID, Status: 'Active' }; });
  return rows.map(function (b) {
    return { ID: b.ID, Name: b.Name, Code: b.Code || b.ID, Status: b.Status || 'Active',
      InvoicePrefix: b.InvoicePrefix || '', InvoiceNext: num_(b.InvoiceNext) || '', CreatedAt: b.CreatedAt || '' };
  });
}
function branchList_() {
  return allBranches_().filter(function (b) { return b.Status !== 'Inactive'; })
    .map(function (b) { return { ID: b.ID, Name: b.Name }; });
}
function branchName_(id) {
  const b = allBranches_().find(function (x) { return String(x.ID) === String(id); });
  return b ? b.Name : String(id || 'MAIN');
}
/** Iibiyaha dukaanka: shaqaalaha dukaankaas loo qoondeeyay (Seller, haddii kale Manager). */
function branchSeller_(branchId) {
  const list = readAll_('Users').filter(function (x) {
    return bool_(x.Active) && String(x.BranchId || 'MAIN') === String(branchId);
  });
  return list.find(function (x) { return x.Role === 'Seller'; }) || list.find(function (x) { return x.Role === 'Manager'; }) || null;
}
/** Warbixinta Admin-ka Main House: dukaan gaar ah ayuu ku filter-gelin karaa. */
function reportBranch_(p) {
  const c = ctx_();
  const b = p && p.reportBranch ? String(p.reportBranch) : '';
  return (c.consolidated && b && validBranch_(b)) ? b : '';
}
function sellerNames_() {
  const m = {};
  readAll_('Users').forEach(function (x) { m[String(x.Username)] = x.FullName || x.Username; });
  return m;
}

/** Samee Branches + ProductStock (stock-ga hore → Main House) — hal mar oo keliya. */
function ensureBranches_() {
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty('BRANCHES_V1') === '1') return;
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return;
  try {
    if (props.getProperty('BRANCHES_V1') === '1') return;
    const have = readAll_('Branches').map(function (b) { return String(b.ID); });
    const add = BRANCHES.filter(function (b) { return have.indexOf(b.ID) < 0; })
      .map(function (b) { return { ID: b.ID, Name: b.Name, Code: b.ID, Status: 'Active', CreatedAt: now_() }; });
    if (add.length) append_('Branches', add);
    if (!readAll_('ProductStock').length) {
      const rows = readAll_('Products').filter(function (p) { return num_(p.Stock) !== 0; })
        .map(function (p) { return { ID: uid_('PS'), ProductId: p.ID, BranchId: 'MAIN', Stock: num_(p.Stock), UpdatedAt: now_() }; });
      if (rows.length) append_('ProductStock', rows);
    }
    readAll_('Users').forEach(function (u) { if (!u.BranchId) update_('Users', u, { BranchId: 'MAIN' }); });
    props.setProperty('BRANCHES_V1', '1');
  } finally { lock.releaseLock(); }
}

// ---- STOCK: dukaan kastaa stock u gaar ah (ProductStock). Products.Stock = wadarta guud. ----
let _STOCKMAP = null;
function stockMap_() {
  if (_STOCKMAP) return _STOCKMAP;
  const m = {};
  readAll_('ProductStock').forEach(function (r) {
    m[String(r.ProductId) + '|' + rowBranch_(r)] = r;
  });
  _STOCKMAP = m;
  return m;
}
function stockAt_(productId, branch) {
  const k = String(productId) + '|' + String(branch || activeBranch_());
  const r = stockMap_()[k];
  if (r) return num_(r.Stock);
  const pr = findByProductId_(productId);
  return pr && String(branch || activeBranch_()) === 'MAIN' && !readAll_('ProductStock').length ? num_(pr.Stock) : 0;
}
function totalStock_(productId) {
  const m = stockMap_(), p = String(productId) + '|';
  let n = 0, any = false;
  Object.keys(m).forEach(function (k) { if (k.indexOf(p) === 0) { n += num_(m[k].Stock); any = true; } });
  if (!any) { const pr = findByProductId_(productId); return pr ? num_(pr.Stock) : 0; }
  return r4_(n);
}
function displayStock_(productId) { return isConsolidated_() ? totalStock_(productId) : stockAt_(productId, activeBranch_()); }
function findByProductId_(id) { return readAll_('Products').find(function (p) { return String(p.ID) === String(id); }) || null; }
function recalcProductStock_(productId) {
  const pr = findByProductId_(productId);
  if (pr) update_('Products', pr, { Stock: totalStock_(productId) });
}
function setStockAt_(productId, branch, value) {
  branch = String(branch || activeBranch_());
  value = r4_(value);
  const m = stockMap_(), k = String(productId) + '|' + branch;
  let r = m[k];
  if (r) { r.Stock = value; r.UpdatedAt = now_(); update_('ProductStock', r, { Stock: value, UpdatedAt: r.UpdatedAt }); }
  else {
    r = { ID: uid_('PS'), ProductId: productId, BranchId: branch, Stock: value, UpdatedAt: now_() };
    m[k] = r;
    append_('ProductStock', [r]);
  }
  recalcProductStock_(productId);
  return value;
}
function addStockAt_(productId, branch, delta) {
  return setStockAt_(productId, branch, stockAt_(productId, branch) + num_(delta));
}
function displayStockMap_() {
  const out = {};
  readAll_('Products').forEach(function (p) { out[p.ID] = displayStock_(p.ID); });
  return out;
}
// ---- QIIMAHA DUKAAMADA (ProductPrices): dukaan kastaa qiimo iib u gaar ah ayuu yeelan karaa. ----
/** Dhammaan qiimayaasha alaabta, loo habeeyay { BranchId: {SellPrice, PackPrice, MidPrice} }. */
function productPriceMap_(productId) {
  const out = {};
  readAll_('ProductPrices').forEach(function (r) {
    if (String(r.ProductId) !== String(productId)) return;
    out[String(r.BranchId)] = { SellPrice: num_(r.SellPrice), PackPrice: num_(r.PackPrice), MidPrice: num_(r.MidPrice) };
  });
  return out;
}
/** Alaabta oo leh qiimaha dukaanka la doortay (haddii aan qiimo gaar ah loo dhigin, qiimaha guud). */
function pricedProduct_(pr, branch) {
  if (!pr) return pr;
  const all = productPriceMap_(pr.ID);
  const bp = all[String(branch || activeBranch_())];
  if (!bp) return pr;
  const o = Object.assign({}, pr);
  if (num_(bp.SellPrice) > 0) o.SellPrice = num_(bp.SellPrice);
  const sell = num_(o.SellPrice), f = num_(o.Factor) || 1, mf = num_(o.MidFactor) || 0;
  // Qiimaha dukaanka haddii uu qoran yahay → isticmaal; haddii kale qiimaha guud ee qoran, haddii uusan qornaynna ka xisaabi qiimaha iibka dukaanka.
  if (num_(bp.PackPrice) > 0) o.PackPrice = num_(bp.PackPrice);
  else o.PackPrice = num_(pr.PackPrice) > 0 ? num_(pr.PackPrice) : r2_(sell * f);
  if (mf > 0) {
    if (num_(bp.MidPrice) > 0) o.MidPrice = num_(bp.MidPrice);
    else o.MidPrice = num_(pr.MidPrice) > 0 ? num_(pr.MidPrice) : r2_(sell * mf);
  }
  return o;
}
/** Kaydi qiimaha dukaan kasta. prices = { branchId: {SellPrice, PackPrice, MidPrice} } — 0/'' = qiimaha guud. */
function saveProductPrices_(productId, prices) {
  if (!prices || typeof prices !== 'object') return;
  Object.keys(prices).forEach(function (bid) {
    if (!validBranch_(bid)) return;
    const v = prices[bid] || {};
    const patch = { SellPrice: Math.max(0, r2_(v.SellPrice)), PackPrice: Math.max(0, r2_(v.PackPrice)), MidPrice: Math.max(0, r2_(v.MidPrice)), UpdatedAt: now_() };
    const ex = readAll_('ProductPrices').find(function (r) { return String(r.ProductId) === String(productId) && String(r.BranchId) === String(bid); });
    if (ex) update_('ProductPrices', ex, patch);
    else append_('ProductPrices', [Object.assign({ ID: uid_('PP'), ProductId: String(productId), BranchId: String(bid) }, patch)]);
  });
}
function branchRows_(name) {
  return readAll_(name).filter(function (r) { return inActive_(r); });
}

// ==========================================================================================
// 3b. DOLLARKA (USD) — wajaale maalinlaha ah: 1 USD = ? ETB
//   wajaale waxaa la cusboonaysiiyaa subax kasta (ExchangeRates → Settings.usdRate),
//   daynta macaamiishana doolar ayaa lagu qoraa (DebitUsd / CreditUsd) iyadoo la adeegsanayo
//   wajaale maalinta uu dhaqdhaqaaqu dhacay.
// ==========================================================================================

function usd_(n) { return '$' + fmt_(n); }
function rateNow_() { const r = num_(settingsMap_().usdRate); return r > 0 ? r2_(r) : 0; }
/** wajaale maalinta la doortay (ama tan ugu dambaysay ee ka horreysa maalintaas). */
function rateOn_(date) {
  const d = d10_(date) || today_();
  let best = null;
  readAll_('ExchangeRates').forEach(function (r) {
    const rd = d10_(r.Date);
    if (!rd || rd > d || !(num_(r.Rate) > 0)) return;
    if (!best || rd > d10_(best.Date)) best = r;
  });
  if (best) return r2_(best.Rate);
  const cur = rateNow_();
  if (cur > 0) return cur;
  const last = readAll_('ExchangeRates').filter(function (r) { return num_(r.Rate) > 0; })
    .sort(function (a, b) { return d10_(a.Date) < d10_(b.Date) ? 1 : -1; })[0];
  return last ? r2_(last.Rate) : 0;
}
function rateInfo_() {
  const rates = readAll_('ExchangeRates').filter(function (r) { return num_(r.Rate) > 0; });
  const last = rates.sort(function (a, b) { return d10_(a.Date) < d10_(b.Date) ? 1 : -1; })[0];
  const rate = rateNow_() || (last ? r2_(last.Rate) : 0);
  return { rate: rate, date: last ? d10_(last.Date) : '', updatedAt: last ? String(last.UpdatedAt || last.CreatedAt || '') : '',
    today: last ? d10_(last.Date) === today_() : false, count: rates.length, currency: settingsMap_().currency || 'ETB' };
}
function toUsd_(etb, rate) { rate = num_(rate); return rate > 0 ? r2_(num_(etb) / rate) : 0; }
function toEtb_(usd, rate) { rate = num_(rate); return rate > 0 ? r2_(num_(usd) * rate) : 0; }
/** USD-ga safka: haddii safku leeyahay DebitUsd/CreditUsd la keydiyay waa la isticmaalaa, haddii kale wajaale. */
function usdAmt_(etb, storedUsd, rate) {
  if (storedUsd !== '' && storedUsd !== undefined && storedUsd !== null) return num_(storedUsd);
  return num_(rate) > 0 ? num_(etb) / num_(rate) : 0;
}
/** Qor wajaale doolarka (ExchangeRates + Settings.usdRate). */
function writeRate_(rate, date, note, u) {
  rate = r2_(rate);
  if (!(rate > 0)) throw err_('Enter the dollar rate — how many {0} equal 1 USD.', settingsMap_().currency || 'ETB');
  date = /^\d{4}-\d{2}-\d{2}$/.test(String(date || '')) ? String(date) : today_();
  note = String(note || '').trim();
  const user = (u && u.username) || 'system';
  const ex = readAll_('ExchangeRates').find(function (r) { return d10_(r.Date) === date; });
  if (ex) update_('ExchangeRates', ex, { Rate: rate, User: user, Note: note, UpdatedAt: now_() });
  else append_('ExchangeRates', [{ ID: uid_('FX'), Date: date, Rate: rate, User: user, Note: note, CreatedAt: now_(), UpdatedAt: now_() }]);
  const srow = readAll_('Settings').find(function (r) { return r.Key === 'usdRate'; });
  if (srow) update_('Settings', srow, { Value: String(rate) }); else append_('Settings', [{ Key: 'usdRate', Value: String(rate) }]);
  audit_({ username: user }, 'USD_RATE', date + ' · 1 USD = ' + fmt_(rate));
  return rateInfo_();
}
/** wajaale doolarka — subax kasta. */
function setRate_(p, u) { return writeRate_(p.rate, p.date, p.note, u); }
function listRates_() {
  return readAll_('ExchangeRates').slice().sort(function (a, b) { return d10_(a.Date) < d10_(b.Date) ? 1 : -1; }).slice(0, 60)
    .map(function (r) { return { ID: r.ID, Date: d10_(r.Date), Rate: num_(r.Rate), User: r.User, Note: r.Note, UpdatedAt: String(r.UpdatedAt || r.CreatedAt || '') }; });
}

function audit_(u, action, details) {
  try {
    const sh = sheet_('AuditLog');
    const o = { ID: uid_('LG'), Date: now_(), User: (u && u.username) || 'system', Action: action,
      Details: typeof details === 'string' ? details : JSON.stringify(details) };
    sh.appendRow(_HEAD.AuditLog.map(function (k) { return toCell_(k, o[k]); }));
    delete _MEMO.AuditLog;
  } catch (e) { /* audit waligeed ma joojiso shaqada */ }
}
function tr0_(o, u) { return Object.assign({ ID: uid_('TR'), Date: now_(), User: u.username, Status: 'Active', ReversalOf: '' }, o); }
function led_(o, u) { return Object.assign({ ID: uid_('LD'), Date: now_(), User: u.username, Status: 'Active', ReversalOf: '', Debit: 0, Credit: 0, Method: '' }, o); }
function move_(pr, type, qty, before, after, refId, u, notes, br) {
  return { ID: uid_('SM'), Date: now_(), ProductId: pr.ID, ProductName: pr.Name, Type: type, Qty: r2_(qty),
    Before: r2_(before), After: r2_(after), RefId: refId, User: u.username, BranchId: String(br || activeBranch_()), Notes: notes || '' };
}

/** DIB-U-CELIN: safafka Active ee RefType+RefId → saf ka soo horjeeda (Reversal), asalka → Reversed. */
function reverseRows_(name, refType, refId, u, reason) {
  const rows = readAll_(name).filter(function (r) {
    return r.RefType === refType && String(r.RefId) === String(refId) && r.Status === 'Active';
  });
  if (!rows.length) return [];
  const add = rows.map(function (r) {
    const o = {};
    Object.keys(r).forEach(function (k) { if (k !== '_r') o[k] = r[k]; });
    o.ID = uid_('RV'); o.Date = now_(); o.User = u.username; o.Status = 'Reversal'; o.ReversalOf = r.ID;
    o.Description = '↩ ' + (r.Description || '') + (reason ? ' — ' + reason : '');
    if (name === 'Treasury') o.Direction = r.Direction === 'IN' ? 'OUT' : 'IN';
    else { o.Debit = num_(r.Credit); o.Credit = num_(r.Debit); o.DebitUsd = num_(r.CreditUsd); o.CreditUsd = num_(r.DebitUsd); }
    return o;
  });
  rows.forEach(function (r) { update_(name, r, { Status: 'Reversed' }); });
  append_(name, add);
  return rows;
}

// ==========================================================================================
// 4. AUTH / SESSIONS
// ==========================================================================================

function authErr_(k) { const e = err_(k || 'Please sign in again (session expired).'); e.isAuth = true; return e; }
function auth_(token) {
  if (!token) throw authErr_();
  const c = CacheService.getScriptCache();
  const s = c.get('S_' + token);
  if (!s) throw authErr_();
  const old = JSON.parse(s);
  const rev = c.get('R_' + old.id);
  if (rev && Number(rev) > Number(old.iat)) { c.remove('S_' + token); throw authErr_('Your account was changed — please sign in again.'); }
  // Xogta isticmaalaha had iyo jeer dib ayaa loo akhriyaa: role / dukaan / active isbeddelkiisa
  // isla markiiba wuu shaqeeyaa (session duug ah lama isticmaalo).
  const fresh = readAll_('Users').find(function (x) { return String(x.ID) === String(old.id); });
  if (!fresh || !bool_(fresh.Active)) { c.remove('S_' + token); throw authErr_('Your account was changed — please sign in again.'); }
  const u = { id: fresh.ID, username: fresh.Username, fullName: fresh.FullName, role: fresh.Role,
    branchId: fresh.BranchId || 'MAIN', iat: old.iat };
  c.put('S_' + token, JSON.stringify(u), 21600);
  return u;
}
function seed_() {
  const st = settingsMap_();
  const defaults = { shopName: 'Dukaanka Raashinka', shopAddress: '', shopPhone: '', currency: 'ETB',
    receiptFooter: 'Mahadsanid · Thank you · شكراً', sellerCanEditPrice: 'no', allowNegativeStock: 'no',
    defaultCreditLimit: '0', usdRate: '0', shopSlogan: '', shopEmail: '', sigSellerName: '', sigAdminName: '', invoiceTemplate: '2' };
  const add = Object.keys(defaults).filter(function (k) { return st[k] === undefined; }).map(function (k) { return { Key: k, Value: defaults[k] }; });
  if (add.length) append_('Settings', add);
  if (!readAll_('Users').length) {
    append_('Users', [{ ID: uid_('US'), Username: 'admin', PasswordHash: hash_('admin123'), FullName: 'Maamulaha', Role: 'Admin', Active: true, CreatedAt: now_() }]);
  }
  if (!readAll_('Categories').length) seedFood_({}, { username: 'system' });
}
/** Ku dar qaybaha raashinka ee aan weli jirin (magac ahaan). */
function seedFood_(p, u) {
  const have = readAll_('Categories').filter(function (c) { return c.Status !== 'Inactive'; }).map(function (c) { return String(c.Name).toLowerCase(); });
  const add = FOOD_CATEGORIES.filter(function (c) { return have.indexOf(c[0].toLowerCase()) < 0; })
    .map(function (c) { return { ID: uid_('CT'), Name: c[0], Icon: c[1], Status: 'Active', CreatedAt: now_() }; });
  append_('Categories', add);
  if (u && u.username !== 'system') audit_(u, 'CATEGORY_FOOD_SEED', String(add.length));
  return { added: add.length };
}
function login_(p) {
  const username = String(p.username || '').trim().toLowerCase();
  if (!username || !p.password) throw err_('Enter username and password.');
  if (!readAll_('Users').length) {
    const lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try { if (!readAll_('Users').length) seed_(); } finally { lock.releaseLock(); }
  }
  const u = readAll_('Users').find(function (x) { return String(x.Username).toLowerCase() === username; });
  if (!u || !bool_(u.Active) || u.PasswordHash !== hash_(p.password)) throw err_('Wrong username or password.');
  const sess = { id: u.ID, username: u.Username, fullName: u.FullName, role: u.Role, branchId: u.BranchId || 'MAIN', iat: Date.now() };
  const token = Utilities.getUuid();
  CacheService.getScriptCache().put('S_' + token, JSON.stringify(sess), 21600);
  audit_(sess, 'LOGIN', '');
  return { token: token, user: sess };
}
function changePassword_(p, u) {
  const me = findById_('Users', u.id);
  if (!me || me.PasswordHash !== hash_(p.oldPassword)) throw err_('Current password is wrong.');
  if (String(p.newPassword || '').length < 4) throw err_('Password must be at least 4 characters.');
  update_('Users', me, { PasswordHash: hash_(p.newPassword) });
  audit_(u, 'CHANGE_PASSWORD', '');
  return true;
}

// ==========================================================================================
// 5. SETTINGS / USERS / AUDIT
// ==========================================================================================

const SETTING_KEYS = ['defaultCreditLimit', 'usdRate', 'shopName', 'shopSlogan', 'shopAddress', 'shopPhone', 'shopEmail', 'currency', 'receiptFooter', 'sellerCanEditPrice', 'allowNegativeStock',
  'sigSellerName', 'sigAdminName', 'invoiceTemplate', 'receiptTitle', 'aiModel', 'aiEnabled', 'aiLang', 'waPhone', 'waTime', 'waEnabled'];
function settingsMap_() { const m = {}; readAll_('Settings').forEach(function (r) { m[r.Key] = r.Value === undefined ? '' : String(r.Value); }); return m; }
function publicSettings_(st) { const o = {}; SETTING_KEYS.forEach(function (k) { o[k] = st[k] === undefined ? '' : st[k]; }); if (!o.currency) o.currency = 'ETB'; return o; }
function publicInfo_() { return { shopName: settingsMap_().shopName || 'Dukaan Pro' }; }
function getSettings_() { const o = publicSettings_(settingsMap_()); o.waConfigured = !!waKey_(); return o; }
function saveSettings_(p, u) {
  if (num_(p.usdRate) > 0) writeRate_(num_(p.usdRate), today_(), '', u);
  const rows = readAll_('Settings'); const add = [];
  SETTING_KEYS.forEach(function (k) {
    if (p[k] === undefined) return;
    const ex = rows.find(function (r) { return r.Key === k; });
    if (ex) update_('Settings', ex, { Value: String(p[k]) }); else add.push({ Key: k, Value: String(p[k]) });
  });
  append_('Settings', add);
  audit_(u, 'SETTINGS', '');
  return getSettings_();
}

// ==========================================================================================
// 5b. AI ASSISTANT — BluesMinds (OpenAI-compatible)
//   Fure: https://api.bluesminds.com/keys  ·  Base: https://api.bluesminds.com/v1
//   Furaha waxaa lagu kaydiyaa Script Properties (ma aha Sheet-ka ama browser-ka).
// ==========================================================================================
const AI = { BASE: 'https://api.bluesminds.com/v1', KEYS_URL: 'https://api.bluesminds.com/keys', MODEL: 'openai/gpt-oss-20b', PROP: 'AI_API_KEY',
  // Moodooyinka sawirka (vision) ee furahaaga ka mid ah — invoice image waa loo isticmaalaa kuwan.
  VISION: ['meta/llama-3.2-90b-vision-instruct', 'meta/llama-3.2-11b-vision-instruct'] };

function aiKey_() {
  try { return String(PropertiesService.getScriptProperties().getProperty(AI.PROP) || '').trim(); } catch (e) { return ''; }
}
function aiModel_() { return String(settingsMap_().aiModel || '').trim() || AI.MODEL; }
function aiOn_() { return settingsMap_().aiEnabled !== 'no'; }
function aiPut_(k, v) {
  const rows = readAll_('Settings');
  const ex = rows.find(function (r) { return r.Key === k; });
  if (ex) update_('Settings', ex, { Value: String(v) }); else append_('Settings', [{ Key: k, Value: String(v) }]);
}
function aiStatus_() {
  const k = aiKey_();
  return { configured: !!k, hint: k ? k.slice(0, 3) + '••••' + k.slice(-4) : '', model: aiModel_(), enabled: aiOn_(), keysUrl: AI.KEYS_URL,
    lang: settingsMap_().aiLang || 'so' };
}
function aiModels_() {
  const key = aiKey_();
  if (!key) throw err_('AI is not set up — paste your API key first.');
  const res = UrlFetchApp.fetch(AI.BASE + '/models', { headers: { Authorization: 'Bearer ' + key }, muteHttpExceptions: true });
  const code = res.getResponseCode(), txt = res.getContentText();
  let j = null; try { j = JSON.parse(txt); } catch (e) { j = null; }
  if (code !== 200) {
    const msg = (j && j.error && (j.error.message || j.error.code)) || ('HTTP ' + code);
    throw err_('AI request failed: {0}', msg);
  }
  const list = ((j && j.data) || []).map(function (m) { return String(m.id || '').trim(); })
    .filter(function (s) { return !!s; }).sort();
  if (!list.length) throw err_('The AI did not return an answer.');
  return { models: list, current: aiModel_() };
}
function aiSave_(p, u) {
  p = p || {};
  const props = PropertiesService.getScriptProperties();
  const key = String(p.key || '').trim();
  if (p.remove) props.deleteProperty(AI.PROP);
  else if (key) {
    if (!/^sk-[A-Za-z0-9._-]{8,}$/.test(key)) throw err_('API key looks wrong — it must start with sk-.');
    props.setProperty(AI.PROP, key);
  }
  if (p.model !== undefined) aiPut_('aiModel', String(p.model || '').trim() || AI.MODEL);
  if (p.enabled !== undefined) aiPut_('aiEnabled', p.enabled === 'no' ? 'no' : 'yes');
  if (p.lang !== undefined) aiPut_('aiLang', ['so', 'en', 'ar', 'auto'].indexOf(String(p.lang)) > -1 ? String(p.lang) : 'so');
  audit_(u, 'AI_SETTINGS', p.remove ? 'REMOVE_KEY' : (key ? 'SAVE_KEY' : 'UPDATE'));
  return aiStatus_();
}
/** Xogta ganacsiga oo kooban (JSON) — AI-ga tan oo keliya ayaa la siiyaa. */
function aiSnapshot_() {
  const st = settingsMap_();
  const t = today_();
  const y = Utilities.formatDate(new Date(Date.now() - 86400000), CONFIG.TZ, 'yyyy-MM-dd');
  const prof = showProfit_();
  const sum = function (a, k) { return r2_(a.reduce(function (x, r) { return x + num_(r[k]); }, 0)); };
  const sales = readAll_('Sales').filter(function (s) { return s.Status !== 'Void' && inActive_(s); });
  const todayS = sales.filter(function (s) { return d10_(s.Date) === t; });
  const yS = sales.filter(function (s) { return d10_(s.Date) === y; });
  const snap = {
    shop: st.shopName || 'Dukaan Pro', currency: st.currency || 'ETB', date: t,
    scope: isConsolidated_() ? 'All branches' : branchName_(activeBranch_()),
    profitAvailable: prof,
    today: { invoices: todayS.length, total: sum(todayS, 'Total'), paid: sum(todayS, 'Paid'), debt: sum(todayS, 'Debt'), discount: sum(todayS, 'Discount') },
    yesterday: { invoices: yS.length, total: sum(yS, 'Total'), paid: sum(yS, 'Paid'), debt: sum(yS, 'Debt') }
  };
  if (prof) { snap.today.profit = sum(todayS, 'Profit'); snap.yesterday.profit = sum(yS, 'Profit'); }
  const sn = sellerNames_();
  const sItems = {};
  readAll_('SaleItems').forEach(function (i) {
    if (!sItems[i.SaleId]) sItems[i.SaleId] = [];
    if (sItems[i.SaleId].length < 12) sItems[i.SaleId].push({ product: i.ProductName, qty: num_(i.Qty), unit: i.Unit, price: num_(i.Price), total: num_(i.Total) });
  });
  snap.todayInvoices = todayS.slice(-80).reverse().map(function (s) {
    return { invoice: s.Invoice, time: String(s.Date).slice(11, 16), customer: s.CustomerName || 'Walk-in', branch: branchName_(rowBranch_(s)),
      total: num_(s.Total), paid: num_(s.Paid), debt: num_(s.Debt), method: s.Method, seller: sn[String(s.Seller)] || s.Seller,
      items: sItems[s.ID] || [] };
  });
  // Toddobaadka: invoice-yada oo lambarradooda la socda (AI-gu liis ahaan ha u sheego).
  const d7 = Utilities.formatDate(new Date(Date.now() - 6 * 86400000), CONFIG.TZ, 'yyyy-MM-dd');
  const weekS = sales.filter(function (s) { return d10_(s.Date) >= d7; });
  snap.week = { invoices: weekS.length, total: sum(weekS, 'Total'), paid: sum(weekS, 'Paid'), debt: sum(weekS, 'Debt') };
  if (prof) snap.week.profit = sum(weekS, 'Profit');
  snap.recentInvoices = weekS.slice().sort(function (a, b) { return String(b.Date).localeCompare(String(a.Date)); }).slice(0, 120).map(function (s) {
    return { invoice: s.Invoice, date: d10_(s.Date), time: String(s.Date).slice(11, 16), customer: s.CustomerName || 'Walk-in',
      branch: branchName_(rowBranch_(s)), total: num_(s.Total), paid: num_(s.Paid), debt: num_(s.Debt), method: s.Method,
      seller: sn[String(s.Seller)] || s.Seller, items: (sItems[s.ID] || []).slice(0, 8) };
  });
  // Bishan: invoice-yada 30-kii maalmood (lambar + wadar, alaab la'aan si xogta aysan u badnaan).
  const d30 = Utilities.formatDate(new Date(Date.now() - 29 * 86400000), CONFIG.TZ, 'yyyy-MM-dd');
  const monthS = sales.filter(function (s) { return d10_(s.Date) >= d30; });
  snap.month = { invoices: monthS.length, total: sum(monthS, 'Total'), paid: sum(monthS, 'Paid'), debt: sum(monthS, 'Debt') };
  if (prof) snap.month.profit = sum(monthS, 'Profit');
  snap.monthInvoices = monthS.slice().sort(function (a, b) { return String(b.Date).localeCompare(String(a.Date)); }).slice(0, 80).map(function (s) {
    return { invoice: s.Invoice, date: d10_(s.Date), customer: s.CustomerName || 'Walk-in', branch: branchName_(rowBranch_(s)),
      total: num_(s.Total), paid: num_(s.Paid), debt: num_(s.Debt), method: s.Method };
  });
  if (isConsolidated_()) {
    const bm = {};
    branchList_().forEach(function (b) { bm[b.ID] = { branch: b.Name, invoices: 0, total: 0, paid: 0, debt: 0, profit: 0 }; });
    readAll_('Sales').forEach(function (s) {
      if (s.Status === 'Void' || d10_(s.Date) !== t) return;
      const b = bm[rowBranch_(s)]; if (!b) return;
      b.invoices++; b.total += num_(s.Total); b.paid += num_(s.Paid); b.debt += num_(s.Debt); b.profit += num_(s.Profit);
    });
    snap.branchesToday = Object.keys(bm).map(function (k) {
      const b = bm[k], o = { branch: b.branch, invoices: b.invoices, total: r2_(b.total), paid: r2_(b.paid), debt: r2_(b.debt) };
      if (prof) o.profit = r2_(b.profit);
      return o;
    });
  }
  const tItems = {};
  readAll_('TransferItems').forEach(function (i) { tItems[i.TransferId] = (tItems[i.TransferId] || 0) + 1; });
  snap.todayTransfers = readAll_('Transfers').filter(function (x) {
    if (x.Status === 'Void' || d10_(x.Date) !== t) return false;
    if (isConsolidated_()) return true;
    return String(x.FromBranch) === activeBranch_() || String(x.ToBranch) === activeBranch_();
  }).map(function (x) {
    return { ref: x.Ref, time: String(x.Date).slice(11, 16), from: branchName_(x.FromBranch), to: branchName_(x.ToBranch), items: tItems[x.ID] || 0, value: num_(x.Total) };
  });
  const prods = readAll_('Products').filter(function (x) { return x.Status !== 'Inactive'; });
  const ds = displayStockMap_();
  const qty = function (x) { return ds[x.ID] !== undefined ? num_(ds[x.ID]) : num_(x.Stock); };
  snap.lowStock = prods.filter(function (x) { return qty(x) <= Math.max(num_(x.MinStock), num_(x.ReorderLevel)); })
    .sort(function (a, b) { return qty(a) - qty(b); }).slice(0, 30)
    .map(function (x) { return { product: x.Name, stock: qty(x), unit: x.Unit || 'Kg', min: Math.max(num_(x.MinStock), num_(x.ReorderLevel)) }; });
  const ids = {}; todayS.forEach(function (s) { ids[s.ID] = 1; });
  const pm = byId_(prods);
  const tp = {};
  readAll_('SaleItems').forEach(function (i) {
    if (!ids[i.SaleId]) return;
    const b = tp[i.ProductId] || (tp[i.ProductId] = { product: i.ProductName, unit: (pm[i.ProductId] && pm[i.ProductId].Unit) || i.Unit || '', qty: 0, total: 0, profit: 0 });
    b.qty += num_(i.BaseQty) || num_(i.Qty); b.total += num_(i.Total); b.profit += num_(i.Total) - num_(i.Cost);
  });
  snap.topProductsToday = Object.keys(tp).map(function (k) {
    const b = tp[k], o = { product: b.product, qty: r2_(b.qty), unit: b.unit, total: r2_(b.total) };
    if (prof) o.profit = r2_(b.profit);
    return o;
  }).sort(function (a, b) { return b.total - a.total; }).slice(0, 12);
  const cb = custBalances_();
  let debt = 0, n = 0;
  Object.keys(cb).forEach(function (k) { if (cb[k].bal > 0.009) { debt += cb[k].bal; n++; } });
  snap.customerDebt = { total: r2_(debt), customers: n };
  snap.cash = treasuryBalances_().byMethod;
  snap.branches = branchList_();
  snap.products = prods.slice(0, 250).map(function (p) {
    const o = { name: p.Name, unit: p.Unit || 'Kg', price: num_(p.SellPrice), stock: qty(p) };
    if (String(p.PurchaseUnit || '').trim() && num_(p.Factor) > 1) { o.pack = p.PurchaseUnit; o.packFactor = num_(p.Factor); o.packPrice = num_(p.PackPrice) || r2_(num_(p.SellPrice) * num_(p.Factor)); }
    if (String(p.MidUnit || '').trim() && num_(p.MidFactor) > 0) { o.mid = p.MidUnit; o.midFactor = num_(p.MidFactor); o.midPrice = num_(p.MidPrice) || r2_(num_(p.SellPrice) * num_(p.MidFactor)); }
    return o;
  });
  snap.customers = readAll_('Customers').filter(function (c) { return c.Status !== 'Inactive'; }).slice(0, 150)
    .map(function (c) { return { name: c.Name, phone: String(c.Phone || ''), debt: r2_((cb[c.ID] || { bal: 0 }).bal) }; });
  snap.topDebtors = snap.customers.filter(function (c) { return c.debt > 0.009; })
    .sort(function (a, b) { return b.debt - a.debt; }).slice(0, 15);
  const byDay = {};
  sales.forEach(function (s) {
    const k = d10_(s.Date);
    if (!byDay[k]) byDay[k] = { date: k, invoices: 0, total: 0, paid: 0, profit: 0 };
    const o = byDay[k]; o.invoices++; o.total += num_(s.Total); o.paid += num_(s.Paid); o.profit += num_(s.Profit);
  });
  snap.last7 = Object.keys(byDay).filter(function (k) { return k >= d7; }).sort().map(function (k) {
    const o = byDay[k], r = { date: o.date, invoices: o.invoices, total: r2_(o.total), paid: r2_(o.paid) };
    if (prof) r.profit = r2_(o.profit);
    return r;
  });
  return snap;
}
/* ---------------- AI DEGDEG: xogta ganacsiga oo la keydiyay (CacheService) ----------------
   aiSnapshot_() waa xog weyn oo sheet-yada laga soo ururiyo. Haddii xogtu aanay is beddelin
   (version kasta oo sheet la qoro ayaa beddela), kaydka ayaa la isticmaalaa — jawaabta AI-ga
   ayaa dhakhso u soo baxda. Markii xog la qoro, keydka si toos ah ayuu u cusboonaadaa. */
const AI_SNAP_NAMES = ['Settings', 'Branches', 'Users', 'Products', 'ProductStock', 'Customers', 'Sales', 'SaleItems',
  'Purchases', 'PurchaseItems', 'Transfers', 'TransferItems', 'Treasury', 'CustomerLedger', 'SupplierLedger', 'ExchangeRates'];
function aiDataSig_() {
  return AI_SNAP_NAMES.map(function (n) { return n + ':' + ver_(n); }).join('|') +
    '|' + (isConsolidated_() ? 'ALL' : activeBranch_()) + '|' + (showProfit_() ? 'P' : 'N');
}
function aiSnapCacheRead_(k) {
  try {
    const n = Number(cache_().get(k + '_n') || 0); if (!n) return null;
    const keys = []; for (let i = 0; i < n; i++) keys.push(k + '_' + i);
    const got = cache_().getAll(keys); let txt = '';
    for (let i = 0; i < n; i++) { const c = got[keys[i]]; if (c == null) return null; txt += c; }
    return txt;
  } catch (e) { return null; }
}
function aiSnapCacheWrite_(k, js) {
  try {
    const CH = 45000, put = {}; let n = 0;
    for (let i = 0; i < js.length; i += CH) { if (n >= 30) return; put[k + '_' + (n++)] = js.slice(i, i + CH); }
    put[k + '_n'] = String(n);
    cache_().putAll(put, 240);
  } catch (e) { /* kaydku waa ikhtiyaari */ }
}
/** Xogta ganacsiga (JSON text) — kaydsan haddii aanay waxba is beddelin. */
function aiSnapshotCached_() {
  const sig = aiDataSig_();
  const k = 'AIS_' + hash_('S|' + sig).slice(0, 20);
  const hit = aiSnapCacheRead_(k);
  if (hit) return hit;
  const js = JSON.stringify(aiSnapshot_());
  aiSnapCacheWrite_(k, js);
  // Akhrinta xogta ayaa version cusub dhigatay — keydka labada sig si mar walba loo helo.
  const sig2 = aiDataSig_();
  if (sig2 !== sig) aiSnapCacheWrite_('AIS_' + hash_('S|' + sig2).slice(0, 20), js);
  return js;
}
/** Su'aal isku mid ah + xog isku mid ah → jawaabtii hore ayaa isla markiiba soo baxda. */
function aiReplyKey_(q, lang, mem, sig) {
  try { return 'AIR_' + hash_('R|' + aiNorm_(q) + '|' + lang + '|' + aiModel_() + '|' + (mem || '') + '|' + sig).slice(0, 24); } catch (e) { return ''; }
}
function aiReplyGet_(k) {
  try { const v = cache_().get(k); return v ? JSON.parse(v) : null; } catch (e) { return null; }
}
function aiReplySet_(k, out) {
  try { const c = Object.assign({}, out); delete c.at; const js = JSON.stringify(c); if (js.length < 90000) cache_().put(k, js, 180); } catch (e) {}
}
function aiCall_(key, model, messages, maxTokens) {
  const res = UrlFetchApp.fetch(AI.BASE + '/chat/completions', {
    method: 'post', contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + key },
    payload: JSON.stringify({ model: model, messages: messages, temperature: 0.2, max_tokens: maxTokens || 1600 }),
    muteHttpExceptions: true
  });
  const code = res.getResponseCode(), txt = res.getContentText();
  let j = null; try { j = JSON.parse(txt); } catch (e) { j = null; }
  const pick = j && j.choices && j.choices[0];
  let ans = '';
  if (pick && pick.message) {
    const c = pick.message.content;
    if (typeof c === 'string') ans = c;
    else if (c && c.length) ans = c.map(function (x) { return x && (x.text || x.content) || ''; }).join(' ');
    // Moodooyinka qaar waxay jawaabta ku diraan reasoning_content oo content madhan yahay.
    if (!ans && pick.message.reasoning_content) ans = String(pick.message.reasoning_content);
  }
  if (!ans && pick && pick.text) ans = String(pick.text);
  ans = String(ans || '').trim();
  const eMsg = (j && ((j.error && (j.error.message || j.error.code)) || j.message || j.msg || j.detail)) || '';
  const snippet = String(txt || '').replace(/\s+/g, ' ').slice(0, 180);
  const empty = code === 200 && !ans;
  return {
    ok: code === 200 && !!ans, code: code, answer: ans,
    finish: (pick && pick.finish_reason) || '',
    msg: String(eMsg || (empty ? ('empty answer — ' + (snippet || 'no content')) : ('HTTP ' + code))),
    gone: /no available channel|model[_ ]not[_ ]found|model not found|not available|end of life|no longer available|decommissioned|not supported/i.test(String(eMsg)),
    noImg: /vision|image|multimodal|image_url|does not support image|unsupported content/i.test(String(eMsg)),
    sample: snippet
  };
}
/** Moodooyin kale oo furahaaga ka mid ah — kuwa chat-ka ah horay, embedding/guard waa laga saaray. */
function aiAltModels_(exclude) {
  let list = [];
  try { list = aiModels_().models || []; } catch (e) { return []; }
  const bad = /embed|rerank|retriev|guard|safety|tts|whisper|ocr|translat|riva|calibrat|diffusion|flux|sdxl|clip|bge|vision|moderation|audio/i;
  const pref = ['gpt-oss', 'deepseek', 'glm', 'kimi', 'qwen', 'llama', 'mistral', 'gpt-4', 'gpt-5', 'claude', 'gemini', 'moonshot'];
  const rank = function (m) { for (let i = 0; i < pref.length; i++) if (m.indexOf(pref[i]) > -1) return i; return 99; };
  return list.filter(function (m) { return m && m !== exclude && !bad.test(m); })
    .sort(function (a, b) { return rank(a) - rank(b) || a.localeCompare(b); });
}
function aiChat_(p, u) {
  if (!aiOn_()) throw err_('AI is switched off in Settings.');
  const key = aiKey_();
  if (!key) throw err_('AI is not set up — paste your API key first.');
  const q = String((p && p.question) || '').trim().slice(0, 1500);
  const img = String((p && p.image) || '');
  const hasImg = /^data:image\/(png|jpe?g|webp);base64,/.test(img) && img.length < 5000000;
  if (!q && !hasImg) throw err_('Type a question first.');
  const st = settingsMap_();
  const cur = st.currency || 'ETB';
  const pref = String(st.aiLang || 'so');
  const lang = pref === 'auto' ? aiDetectLang_(q) : pref === 'en' ? 'English' : pref === 'ar' ? 'Arabic' : 'Somali';
  const mem = aiMemGet_(u);
  const lastAsk = aiAskGet_(u);
  let hist = ((p && p.history) || []).filter(function (m) {
    return m && (m.role === 'user' || m.role === 'assistant') && m.content;
  }).slice(-16).map(function (m) { return { role: m.role, content: String(m.content).slice(0, 1500) }; });
  if (!hist.length) hist = aiHistGet_(u);
  const prevAsk = (function () {
    for (let i = hist.length - 1; i >= 0; i--) if (hist[i].role === 'assistant') return hist[i].content;
    return '';
  })();
  const sys = [
    'You are Dukaan Pro AI — a sharp shop assistant and accountant for this business.',
    'You understand Somali, English and Arabic, including voice text, short forms, typos and mixed sentences.',
    'LANGUAGE: every "say" and every "ask" MUST be written in ' + lang + ' only. Never answer in English unless ' + lang + ' is English. Only product names, unit names and invoice numbers may stay exactly as written.',
    'Somali example of a good "say": "Maanta waxaa la iibiyay 12 invoice, wadarta 45,000 ETB, faa\'iidada 6,000 ETB, sonkorna 3 haaf ayaa hadhay."',
    'Use ONLY the BUSINESS DATA JSON below for numbers — never invent a number, invoice, product, customer or branch. Currency: ' + cur + '.',
    'ACCURACY: copy every number exactly as it is in the JSON (same digits, same order). Never round, add, estimate or repeat a number from an earlier message if the JSON has a newer one. If a value is not in the data, say it is not available — do not guess.',
    'TOTALS: today, yesterday, week and month are already calculated in the JSON — read total / paid / debt / profit / invoices directly from them. Only add invoices up yourself when the user asks about one branch, one seller or one product.',
    'LISTS: todayInvoices, recentInvoices and monthInvoices hold only the newest invoices, and products / customers are capped. If the invoice, product or customer the user names is not listed, say you did not find it in the data — never make one up.',
    (mem ? 'MEMORY (durable facts you already know — use them and NEVER ask these again): ' + mem : ''),
    (lastAsk ? 'YOUR LAST QUESTION (do not ask it again — the user may have just answered it; continue with the next missing item): ' + lastAsk : ''),
    'INVOICES: todayInvoices = today; recentInvoices = the last 7 days with their invoice numbers; week = the 7-day totals; monthInvoices = the last 30 days (numbers and totals only); month = the 30-day totals. When the user asks for the invoices of a day, a week or a month, list their invoice numbers and totals from these arrays. An "INVOICES FOUND BY NUMBER" message is the truth for those numbers.',
    'If the user asks to list invoices and the arrays have them, you MUST list the invoice numbers — never say the invoice numbers are missing from your data.',
    'You can answer any question about sales, invoices, customers, debts, stock, transfers and profit; you can also prepare a sale and point to an invoice PDF.',
    'Reply with ONE JSON object only — no markdown, no code fences:',
    '{"say":"...","ask":"...","remember":"","sale":{"branch":"...","customer":"...","method":"Cash","paid":0,"items":[{"product":"...","qty":1,"unit":"base|mid|pack"}]},"void":"","pdf":"..."}',
    'If no sale is needed set "sale" to null and "pdf" to empty. If no question is needed set "ask" to empty.',
    'REMEMBER: when the user tells you something lasting (their name, a phone number, a preferred branch, a standing rule), put a short note in "remember" so you never ask it again.',
    'PRODUCTS: use names exactly as in products[]. Match what the user wrote even if it is misspelled or in another language (sokor/sonkor/sugar, bariis/rice, saliid/oil, bur/flour).',
    'UNITS: kg/kiilo/kilo = base; the product mid unit name (e.g. Niic) = mid; the pack unit name (e.g. Haaf, Kiish) = pack. If a product has more than one unit and the user did not say which, leave items empty and ask once using the real unit names, e.g. "Haaf mise Niic?".',
    'SALE: copy exactly what the user said — do not add items, quantities, discounts or prices. Only for an image you may put the written unit price of a line in "price" so the system can pick the right unit; it is never used as the selling price.',
    'PAYMENT: cash / naqdi / lacag / macmiil caadi means fully paid Cash (paid = total, or the amount the user said). deyn / credit / amaah means paid 0 and needs a customer name.',
    'WALK-IN: "macmiil caadi", "walk-in", "no customer" means no customer. Never ask for a customer on a cash sale.',
    'BRANCH: if the user names a branch use it (match branches[].Name even with small spelling differences). If scope is All branches and no branch is named, ask which branch and leave sale empty. Never guess a branch.',
    'ONE QUESTION ONLY: ask just the next missing thing (branch → product & quantity → payment/customer). Answers already in the history must be used — NEVER ask the same question twice.',
    'If the user says "iibi", "lib ma sameen kartaa", "sell it" or similar, they want a sale: prepare it as soon as you have branch + product + quantity + payment.',
    'IMAGE: read the invoice/receipt photo line by line — product, quantity, the unit written (Haaf/Niic/Kg) and price if shown. Put them into sale.items exactly. If the shop or branch name is on the photo, use that branch. If one line is unreadable, ask about that line only.',
    'PDF: if the user asks for the invoice PDF, put the invoice number in "pdf" and mention it in "say".',
    'VOID: when the user wants to cancel / void / undo an invoice ("void", "buri", "tirtir", "cancel", "dib u celi"), put that invoice number in "void", set "sale" to null and "pdf" to empty. The system shows a confirmation card — never say the invoice is voided before the user confirms.',
    'VOID: if the user did not give an invoice number, ask which invoice once (ask with the invoice numbers from todayInvoices + recentInvoices), then put the number in "void". If the invoice is not in the data, say you could not find it.',
    'VOICE: the text may come from speech — fix obvious speech slips of product names and units ("haaf", "niic", "kg") without changing numbers.',
    'If profitAvailable is false, say profit is shown only to Admin at Main House. Never estimate profit.',
    'Warn briefly when a product is low on stock. "say" must be 1-2 short sentences — answer fast and straight. No tables, no markdown.'
  ].join(' ');
  const snapJs = aiSnapshotCached_();
  // Jawaab hore oo isku mid ah (su'aal cusub, sawir la'aan) → isla markiiba.
  const rKey = (!hasImg && !hist.length && !lastAsk) ? aiReplyKey_(q, lang, mem, aiDataSig_()) : '';
  if (rKey) {
    const hit = aiReplyGet_(rKey);
    if (hit && hit.answer) { hit.at = now_(); return hit; }
  }
  const sysData = { role: 'system', content: 'BUSINESS DATA (JSON): ' + snapJs };
  const userMsg = hasImg
    ? { role: 'user', content: [{ type: 'text', text: q || 'Read this invoice image and prepare the sale.' }, { type: 'image_url', image_url: { url: img } }] }
    : { role: 'user', content: q };
  const found = aiFindInvoice_(q);
  const foundSys = found.length ? { role: 'system', content: 'INVOICES FOUND BY NUMBER (authoritative): ' + JSON.stringify(found) } : null;
  const messages = [{ role: 'system', content: sys }, sysData].concat(foundSys ? [foundSys] : []).concat(hist).concat([userMsg]);
  let used = aiModel_();
  // Moodhka caadiga ah ma arko sawir — sawirka waxaa loo diraa oo keliya moodhka vision-ka ah.
  const canSee = AI.VISION.indexOf(used) > -1;
  const blind = hasImg && !canSee;
  const mt = hasImg ? 2800 : 1400;
  let r = blind ? { ok: false, code: 0, finish: '', msg: '', answer: '', gone: false } : aiCall_(key, used, messages, mt);
  // Jawaabta oo go'day (max_tokens) → isku day mar kale oo dheer.
  if (r.finish === 'length') { const rr = aiCall_(key, used, messages, 2800); if (rr.ok) r = rr; }
  const queue = [];
  if (hasImg) {
    AI.VISION.forEach(function (m) { if (m !== used) queue.push(m); });
  } else if (!r.ok && r.gone) {
    aiAltModels_(used).slice(0, 5).forEach(function (m) { if (m !== used) queue.push(m); });
  }
  for (let i = 0; i < queue.length && !r.ok; i++) {
    const nrt = aiCall_(key, queue[i], messages, mt);
    if (nrt.ok) { r = nrt; used = queue[i]; }
    else if (!hasImg && !nrt.gone) break;
    if (!r.ok && nrt.finish === 'length') { const n2 = aiCall_(key, queue[i], messages, 2800); if (n2.ok) { r = n2; used = queue[i]; } }
  }
  if (r.ok && !hasImg && used !== aiModel_()) { try { saveSettings_({ aiModel: used }, u); } catch (e2) { /* kaydintu waa ikhtiyaari */ } }
  if (!r.ok) {
    if (hasImg) throw err_('I could not read the image. Take a clearer photo (whole invoice, good light) or type the items.');
    if (r.gone) throw err_('This model is not available for your key — open Settings → AI → Load models and choose another.');
    throw err_('AI request failed: {0}', r.msg);
  }
  let plan = aiPlan_(r.answer);
  // Moodooyinka qaar waxay ku jawaabaan Ingiriisi — hal mar ayaa lagu waydiinayaa afka app-ka.
  if (lang !== 'English' && aiLooksEnglish_(plan.ask || plan.say || r.answer)) {
    const fix = aiCall_(key, used, messages.concat([
      { role: 'assistant', content: r.answer },
      { role: 'user', content: 'That answer was in English. Say the SAME thing again as ONE JSON object, but every "say" and "ask" must be written in ' + lang + ' only. Keep sale / void / pdf exactly the same.' }
    ]), 900);
    if (fix.ok) {
      const p2 = aiPlan_(fix.answer);
      if ((p2.say || p2.ask) && !aiLooksEnglish_(p2.ask || p2.say)) plan = p2;
    }
  }
  const out = { answer: plan.ask || plan.say || r.answer, model: used, vision: hasImg, at: now_() };
  if (plan.pdf) {
    const pn = aiNorm_(plan.pdf).replace(/\s+/g, ''), pd = pn.replace(/^inv/, '');
    const s = readAll_('Sales').find(function (x) {
      if (x.Status === 'Void') return false;
      const xn = aiNorm_(x.Invoice).replace(/\s+/g, ''), xd = xn.replace(/^inv/, '');
      return xn === pn || (pd.length >= 4 && xd === pd);
    });
    if (s) out.invoice = { id: s.ID, invoice: s.Invoice };
  }
  if (plan.sale) {
    const res = aiResolveSale_(plan.sale, q, prevAsk);
    if (res.draft) { out.draft = res.draft; if (!plan.ask) out.answer = plan.say || tr_('Confirm the sale below.'); }
    else if (res.ask) out.answer = res.ask;
  }
  if (plan.void) {
    const vres = aiResolveVoid_(plan.void, u, prevAsk);
    if (vres.draft) { out.voidDraft = vres.draft; out.answer = plan.say || tr_('Confirm the void below.'); }
    else if (vres.ask) out.answer = vres.ask;
  }
  // PDF: su'aashu haddii ay PDF/warbixin codsanayso -> PDF diyaari (app-ka iyo bot-ka)
  try {
    const pint = botPdfIntent_(q);
    if (pint) { const pf = botPdfTool_(pint); if (pf && pf.b64) out.pdfData = { name: pf.name, b64: pf.b64 }; }
  } catch (ePdf) { /* PDF ma diyaarsamin — jawaabta qoraalka ah waa la celinayaa */ }
  // Su'aasha ugu dambeysay — si aan mar kale loo weydiin.
  if (out.draft || out.voidDraft) aiAskSet_(u, '');
  else if (plan.ask) aiAskSet_(u, plan.ask);
  else if (plan.sale || plan.void) aiAskSet_(u, out.answer);
  else aiAskSet_(u, '');
  // Xasuus: faktada joogtada ah + taariikhda hadalka (memory).
  if (plan.remember) {
    const add = String(plan.remember).trim();
    if (add && mem.indexOf(add) < 0) aiMemSet_(u, (mem ? mem + '\n' : '') + add);
  }
  try { aiHistSet_(u, hist.concat([{ role: 'user', content: q || 'Invoice photo' }, { role: 'assistant', content: out.answer }])); } catch (e) {}
  if (rKey && !out.draft && !out.voidDraft) aiReplySet_(rKey, out);
  return out;
}
/** Jawaabta AI-ga → JSON plan (say / ask / sale / pdf). Haddii aan JSON ahayn, jawaabta oo dhan waa "say". */
function aiPlan_(txt) {
  const s = String(txt || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  const a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a > -1 && b > a) {
    try {
      const o = JSON.parse(s.slice(a, b + 1));
      return { say: String(o.say || '').trim(), ask: String(o.ask || '').trim(), pdf: String(o.pdf || '').trim(),
        void: String(o.void || '').trim(), remember: String(o.remember || '').trim(),
        sale: o.sale && o.sale.items && o.sale.items.length ? o.sale : null };
    } catch (e) { /* jawaab caadi ah */ }
  }
  return { say: s, ask: '', pdf: '', void: '', remember: '', sale: null };
}
function aiNorm_(s) { return String(s || '').toLowerCase().replace(/[^0-9a-z\u0600-\u06FF]+/g, ' ').trim(); }
const AI_EN_WORDS = { the: 1, and: 1, is: 1, are: 1, was: 1, of: 1, to: 1, in: 1, total: 1, sales: 1, today: 1, there: 1,
  with: 1, for: 1, you: 1, your: 1, which: 1, should: 1, customer: 1, not: 1, have: 1, this: 1, that: 1,
  invoices: 1, invoice: 1, sold: 1, at: 1, on: 1, we: 1, branch: 1, low: 1, stock: 1, profit: 1,
  show: 1, list: 1, give: 1, me: 1, my: 1, what: 1, when: 1, how: 1, much: 1, many: 1, week: 1, month: 1,
  all: 1, from: 1, has: 1, please: 1, can: 1, day: 1, days: 1, number: 1, numbers: 1 };
const AI_SO_WORDS = { waa: 1, iyo: 1, maanta: 1, iib: 1, iibka: 1, iibiyay: 1, iibisay: 1, lacag: 1, lacagta: 1, dukaan: 1,
  dukaanka: 1, macmiil: 1, macmiilka: 1, waxaa: 1, ayaa: 1, oo: 1, si: 1, aan: 1, ma: 1, hadda: 1, shalay: 1,
  todobaad: 1, bil: 1, alaab: 1, alaabta: 1, deyn: 1, keen: 1, qaado: 1, wuxuu: 1, waxay: 1, tahay: 1,
  yihiin: 1, keliya: 1, badan: 1, yar: 1, ka: 1, ku: 1, faa: 1, iido: 1, waad: 1, aad: 1, u: 1,
  ii: 1, sheeg: 1, soo: 1, saar: 1, liis: 1, dhammaan: 1, kasta: 1, sidee: 1, maxay: 1, imisa: 1, keen: 1 };
/** Jawaabta AI-ga ma Ingiriisi tahay? (loo baahan yahay Soomaali/Arabic) */
function aiLooksEnglish_(s) {
  const w = aiTokens_(s);
  if (!w.length) return false;
  let en = 0, so = 0;
  w.forEach(function (x) { if (AI_EN_WORDS[x]) en++; if (AI_SO_WORDS[x]) so++; });
  return en >= 3 && en > so;
}
/** Luqadda su'aasha: Arabic / English / Somali (default Somali). */
function aiDetectLang_(q) {
  const s = String(q || '');
  if (/[\u0600-\u06FF]/.test(s)) return 'Arabic';
  const w = aiTokens_(s);
  let en = 0, so = 0;
  w.forEach(function (x) { if (AI_EN_WORDS[x]) en++; if (AI_SO_WORDS[x]) so++; });
  return (en >= 2 && en > so) ? 'English' : 'Somali';
}
/** Invoice lambar kasta oo su'aasha ku jira — xogta dhabta ah (ma aha qiyaas). */
function aiFindInvoice_(q) {
  const norm = function (x) { return String(x || '').toLowerCase().replace(/[^0-9a-z]+/g, ''); };
  const qn = ' ' + norm(q) + ' ';
  if (!qn.trim()) return [];
  const hits = [];
  readAll_('Sales').forEach(function (s) {
    if (s.Status === 'Void') return;
    const inv = String(s.Invoice || ''); if (!inv) return;
    const n = norm(inv), d = n.replace(/^inv/, '');
    if ((n.length > 3 && qn.indexOf(n) > -1) || (d.length >= 4 && qn.indexOf(d) > -1)) hits.push(s);
  });
  const items = {};
  readAll_('SaleItems').forEach(function (i) { (items[i.SaleId] = items[i.SaleId] || []).push(i); });
  return hits.slice(-6).map(function (s) {
    return { invoice: s.Invoice, date: String(s.Date || '').slice(0, 16), customer: s.CustomerName || 'Walk-in',
      branch: branchName_(rowBranch_(s)), total: num_(s.Total), paid: num_(s.Paid), debt: num_(s.Debt), method: s.Method,
      items: (items[s.ID] || []).map(function (i) { return { product: i.ProductName, qty: num_(i.Qty), unit: i.Unit, price: num_(i.Price), total: num_(i.Total) }; }) };
  });
}

/* ---------------- AI memory: xasuus joogto ah + taariikh hadal ---------------- */
function aiMemKey_(u) { return 'AI_MEM_' + String((u && u.id) || 'main'); }
function aiHistKey_(u) { return 'AI_HIST_' + String((u && u.id) || 'main'); }
function aiAskKey_(u) { return 'AI_ASK_' + String((u && u.id) || 'main'); }
function aiAskGet_(u) {
  try { return String(PropertiesService.getScriptProperties().getProperty(aiAskKey_(u)) || ''); } catch (e) { return ''; }
}
function aiAskSet_(u, txt) {
  try {
    const props = PropertiesService.getScriptProperties(), k = aiAskKey_(u), s = String(txt || '').trim().slice(0, 500);
    if (s) props.setProperty(k, s); else props.deleteProperty(k);
  } catch (e) {}
}
function aiMemGet_(u) {
  try { return String(PropertiesService.getScriptProperties().getProperty(aiMemKey_(u)) || ''); } catch (e) { return ''; }
}
function aiMemSet_(u, txt) {
  try {
    const props = PropertiesService.getScriptProperties(), k = aiMemKey_(u), s = String(txt || '').trim().slice(0, 4000);
    if (s) props.setProperty(k, s); else props.deleteProperty(k);
  } catch (e) { /* xasuustu waligeed ma joojiso jawaabta */ }
}
function aiHistGet_(u) {
  try {
    const a = JSON.parse(PropertiesService.getScriptProperties().getProperty(aiHistKey_(u)) || '[]');
    return Array.isArray(a) ? a.filter(function (m) { return m && (m.role === 'user' || m.role === 'assistant') && m.content; }) : [];
  } catch (e) { return []; }
}
function aiHistSet_(u, arr) {
  try {
    const a = (arr || []).slice(-16).map(function (m) { return { role: m.role, content: String(m.content || '').slice(0, 700) }; });
    let js = JSON.stringify(a);
    while (js.length > 8500 && a.length > 2) { a.shift(); js = JSON.stringify(a); }
    PropertiesService.getScriptProperties().setProperty(aiHistKey_(u), js);
  } catch (e) { /* hadalka kaydintiisu waa ikhtiyaari */ }
}
function aiMemClear_(p, u) {
  aiMemSet_(u, '');
  try { PropertiesService.getScriptProperties().deleteProperty(aiHistKey_(u)); } catch (e) {}
  aiAskSet_(u, '');
  audit_(u, 'AI_MEMORY', 'CLEAR');
  return { ok: true };
}
function aiChatClear_(p, u) {
  try { PropertiesService.getScriptProperties().deleteProperty(aiHistKey_(u)); } catch (e) {}
  aiAskSet_(u, '');
  return { ok: true };
}

/* ---------------- WhatsApp: warbixinta habeenkii ---------------- */
const WA = { PROP: 'WA_CALLMEBOT_KEY', HANDLER: 'sendNightlyInvoices_' };
function waKey_() {
  try { return String(PropertiesService.getScriptProperties().getProperty(WA.PROP) || '').trim(); } catch (e) { return ''; }
}
function waPhoneIntl_(p) {
  let d = String(p || '').replace(/[^\d+]/g, '');
  if (d.charAt(0) === '+') return '+' + d.replace(/\D/g, '');
  d = d.replace(/\D/g, '');
  if (d.indexOf('00') === 0) return '+' + d.slice(2);
  if (d.indexOf('251') === 0) return '+' + d;
  if (d.charAt(0) === '0') return '+251' + d.slice(1);
  return '+' + d;
}
function waStatus_() {
  const st = settingsMap_();
  return { phone: st.waPhone || '0916928151', time: st.waTime || '21:00', enabled: st.waEnabled === 'yes', configured: !!waKey_() };
}
function waInstall_(time) {
  const m = String(time || '21:00').match(/^(\d{1,2}):(\d{2})$/);
  const h = m ? Math.max(0, Math.min(23, +m[1])) : 21, mi = m ? Math.max(0, Math.min(59, +m[2])) : 0;
  waRemove_();
  ScriptApp.newTrigger(WA.HANDLER).timeBased().atHour(h).nearMinute(mi).everyDays(1).create();
}
function waRemove_() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === WA.HANDLER) ScriptApp.deleteTrigger(t); });
}
function waSave_(p, u) {
  p = p || {};
  const props = PropertiesService.getScriptProperties();
  if (p.removeKey) props.deleteProperty(WA.PROP);
  else if (p.key !== undefined && String(p.key).trim()) props.setProperty(WA.PROP, String(p.key).trim());
  const s = {};
  if (p.phone !== undefined) s.waPhone = String(p.phone || '').trim() || '0916928151';
  if (p.time !== undefined) s.waTime = String(p.time || '').trim() || '21:00';
  if (p.enabled !== undefined) s.waEnabled = p.enabled === 'yes' ? 'yes' : 'no';
  if (Object.keys(s).length) saveSettings_(s, u);
  const now = settingsMap_();
  if (now.waEnabled === 'yes') waInstall_(now.waTime); else waRemove_();
  let test = null;
  if (p.test) test = waSend_(true);
  audit_(u, 'WHATSAPP', p.test ? 'TEST' : 'SAVE');
  const out = waStatus_(); out.test = test; return out;
}
function waReport_(date) {
  const st = settingsMap_(), cur = st.currency || 'ETB';
  const sales = readAll_('Sales').filter(function (s) { return s.Status !== 'Void' && d10_(s.Date) === date; })
    .sort(function (a, b) { return String(a.Date).localeCompare(String(b.Date)); });
  const items = {};
  readAll_('SaleItems').forEach(function (i) { (items[i.SaleId] = items[i.SaleId] || []).push(i); });
  const total = sales.reduce(function (a, s) { return a + num_(s.Total); }, 0);
  const paid = sales.reduce(function (a, s) { return a + num_(s.Paid); }, 0);
  const debt = sales.reduce(function (a, s) { return a + num_(s.Debt); }, 0);
  const lines = ['*' + (st.shopName || 'Dukaan Pro') + '*', 'Warbixinta habeenkii — ' + date,
    'Invoice: ' + sales.length + ' · Wadarta: ' + fmt_(total) + ' ' + cur,
    'La bixiyay: ' + fmt_(paid) + ' · Deyn: ' + fmt_(debt), ''];
  const base = appUrl_();
  sales.slice(0, 60).forEach(function (s, idx) {
    lines.push('• ' + s.Invoice + ' — ' + (s.CustomerName || 'Walk-in') + ' — ' + fmt_(s.Total) + ' ' + cur + (num_(s.Debt) > 0 ? ' (deyn ' + fmt_(s.Debt) + ')' : ''));
    (items[s.ID] || []).slice(0, 6).forEach(function (i) { lines.push('   - ' + i.ProductName + ' ' + num_(i.Qty) + ' ' + (i.Unit || '') + ' = ' + fmt_(i.Total)); });
    if (base && idx < 8) lines.push('   ' + base + '?inv=' + encodeURIComponent(s.Invoice) + '&k=' + vkey_(s.Invoice));
  });
  if (sales.length > 60) lines.push('... iyo ' + (sales.length - 60) + ' invoice oo kale.');
  const app = appUrl_();
  if (app) lines.push('', 'App: ' + app);
  let text = lines.join('\n');
  if (text.length > 3800) text = text.slice(0, 3800) + '\n...';
  return text;
}
function waSend_(test) {
  const st = settingsMap_();
  if (!test && st.waEnabled !== 'yes') return { skipped: true };
  const text = waReport_(today_());
  const key = waKey_();
  const phone = waPhoneIntl_(st.waPhone || '0916928151');
  if (!key) {
    if (st.shopEmail) { MailApp.sendEmail(st.shopEmail, 'Dukaan Pro — ' + today_(), text); return { via: 'email', to: st.shopEmail }; }
    throw err_('WhatsApp is not connected yet. Add the CallMeBot API key (see the instructions) or set a shop email.');
  }
  const url = 'https://api.callmebot.com/whatsapp.php?phone=' + encodeURIComponent(phone) +
    '&text=' + encodeURIComponent(text) + '&apikey=' + encodeURIComponent(key);
  const res = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
  const body = res.getContentText() || '';
  if (res.getResponseCode() !== 200 || /error|invalid|not allowed/i.test(body)) throw err_('WhatsApp send failed: {0}', body.slice(0, 200));
  return { via: 'whatsapp', to: phone };
}
/** Trigger-ka habeenkii wuxuu wacaa funktion-kan. */
function sendNightlyInvoices_() {
  try { return waSend_(false); }
  catch (e) { Logger.log('WhatsApp nightly failed: ' + ((e && e.message) || e)); return { ok: false, error: String((e && e.message) || e) }; }
}

/** Erayada isku macno ah (Soomaali/Ingiriis) — AI-ga wuxuu qoraa "sokor", dukaankuna "Sonkor". */
const AI_PALIAS = { sokor: 'sonkor', sukor: 'sonkor', sonkor: 'sonkor', sugar: 'sonkor', bariis: 'bariis', rice: 'bariis', bur: 'bur', flour: 'bur',
  saliid: 'saliid', oil: 'saliid', shaah: 'shaah', tea: 'shaah', biyo: 'biyo', water: 'biyo', caano: 'caano', milk: 'caano' };
function aiSync_(s) {
  return aiNorm_(s).split(' ').filter(Boolean).map(function (t) { return AI_PALIAS[t] || t; }).join(' ');
}
/** Levenshtein yar (≤3) — khaladaadka xarfaha lagu cafiyo. */
function aiEd_(a, b) {
  a = String(a || ''); b = String(b || '');
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > 3) return 9;
  const m = [], n = b.length;
  for (let i = 0; i <= a.length; i++) { m[i] = [i]; }
  for (let j = 0; j <= n; j++) { m[0][j] = j; }
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= n; j++) {
    m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  }
  return m[a.length][n];
}
/** "saliid k" waa bilowga "Saliid Kaartoon" — haddii laba alaabood ay saameyso, waa su'aal. */
function aiPref_(q, name) {
  const qt = aiTokens_(aiSync_(q)), pt = aiTokens_(aiSync_(name));
  if (!qt.length || qt.length > pt.length) return false;
  return qt.every(function (t, i) { return pt[i] === t || pt[i].indexOf(t) === 0; });
}
function aiFindProduct_(name, prods) {
  const n = aiNorm_(name), s = aiSync_(name);
  if (!n) return null;
  const same = prods.filter(function (p) { return aiNorm_(p.Name) === n || aiSync_(p.Name) === s; });
  if (same.length === 1) return same[0];
  if (same.length > 1) return null;
  const byCode = prods.filter(function (p) { return String(p.Code || '').toLowerCase() === n; });
  if (byCode.length === 1) return byCode[0];
  const pref = prods.filter(function (p) { return aiPref_(s, p.Name); });
  if (pref.length > 1) return null;
  if (pref.length === 1) {
    // "saliid k" → 'k' waa bilowga 'kaartoon', laakiin 'saliid' kaligeed waa alaab kale → su'aal.
    const qt = aiTokens_(s), pt = aiTokens_(aiSync_(pref[0].Name));
    const last = qt[qt.length - 1] || '';
    const partial = qt.length > 1 && pt[qt.length - 1] && pt[qt.length - 1] !== last && pt[qt.length - 1].indexOf(last) === 0;
    if (partial) {
      const alt = prods.filter(function (p) { return aiPref_(qt.slice(0, -1).join(' '), p.Name); });
      if (alt.length > 1) return null;
    }
    return pref[0];
  }
  const part = prods.filter(function (p) { const pn = aiSync_(p.Name); return pn && (pn.indexOf(s) > -1 || s.indexOf(pn) > -1); });
  if (part.length === 1) return part[0];
  if (part.length > 1) return null;
  let best = null, bestD = 99, tie = false;
  prods.forEach(function (p) {
    const d = aiEd_(s, aiSync_(p.Name));
    if (d < bestD) { best = p; bestD = d; tie = false; }
    else if (d === bestD && d < 99) tie = true;
  });
  const maxD = s.length <= 4 ? 1 : 2;
  return (best && bestD <= maxD && !tie) ? best : null;
}
/** Magacyada u dhow — marka su'aal la waydiiyo macmiilka tus tusaale. */
function aiProductChoices_(name, prods) {
  const s = aiSync_(name);
  if (!s) return [];
  return prods.filter(function (p) {
    const pn = aiSync_(p.Name);
    return pn && (pn.indexOf(s) > -1 || s.indexOf(pn) > -1 || aiPref_(s, p.Name) || aiEd_(s, pn) <= 2);
  }).slice(0, 4).map(function (p) { return p.Name; });
}
/** Dukaanka magaca/ID-ga laga garanayo — "cosoble", "Tuurtuur", "store 1". */
function aiBranchFind_(q, branches) {
  const bq = aiSync_(q);
  if (!bq) return null;
  const list = (branches || []).filter(function (b) { return b.Status !== 'Inactive'; });
  const norm = list.map(function (b) { return { b: b, n: aiSync_(b.Name), id: aiNorm_(b.ID), c: aiNorm_(b.Code || '') }; });
  let hit = norm.filter(function (x) { return x.n === bq || x.id === bq || (x.c && x.c === bq); });
  if (!hit.length) hit = norm.filter(function (x) { return x.n && (bq.indexOf(x.n) > -1 || x.n.indexOf(bq) > -1); });
  if (hit.length === 1) return hit[0].b;
  if (hit.length > 1) return null;
  const words = aiTokens_(q).filter(function (t) { return t.length >= 3; });
  const w = norm.filter(function (x) { return words.some(function (t) { return x.n.indexOf(t) > -1 || aiEd_(t, x.n) <= 1; }); });
  return w.length === 1 ? w[0].b : null;
}
function aiTokens_(s) { return aiNorm_(s).split(' ').filter(Boolean); }
/** Lacag bixin: cash/caadi = la bixiyay · deyn/credit = dayn. */
function aiPayIntent_(q) {
  const t = ' ' + aiNorm_(q) + ' ';
  const credit = / (deyn|dayn|dyn|amaah|credit|qaan|loan) /.test(t) || /دين|آجل/.test(t);
  const cash = / (cash|naqdi|naqd|caadi|lacag|walk in|walkin|paid|full) /.test(t) || /نقد|كاش/.test(t);
  if (credit && !cash) return 'credit';
  if (cash && !credit) return 'cash';
  return '';
}
function aiAskOnce_(ask, prevAsk, hint) {
  const a = String(ask || '').trim();
  if (prevAsk && aiNorm_(a) === aiNorm_(prevAsk) && hint) return a.replace(/\s*$/, '') + ' ' + hint;
  return a;
}
/** Halbeegga la doortay: {u:{kind,label,price}} · haddii qty la'aan halbeeg uu caddayn waayo {opts:[...]} */
const AI_UNIT = { haaf: 'pack', kiish: 'pack', boorsa: 'pack', bag: 'pack', sack: 'pack', pack: 'pack', niic: 'mid', niis: 'mid', mid: 'mid',
  kg: 'base', kgs: 'base', kiilo: 'base', kilo: 'base', kilos: 'base', base: 'base', xabo: 'base', pcs: 'base', piece: 'base', pieces: 'base' };
function aiUnitPick_(pr, unit, hintPrice) {
  const base = { kind: 'base', label: pr.Unit || 'Kg', price: num_(pr.SellPrice) };
  const all = [base];
  if (String(pr.MidUnit || '').trim() && num_(pr.MidFactor) > 0) all.push({ kind: 'mid', label: pr.MidUnit, price: num_(pr.MidPrice) > 0 ? num_(pr.MidPrice) : r2_(num_(pr.SellPrice) * num_(pr.MidFactor)) });
  if (String(pr.PurchaseUnit || '').trim() && num_(pr.Factor) > 1) all.push({ kind: 'pack', label: pr.PurchaseUnit, price: num_(pr.PackPrice) > 0 ? num_(pr.PackPrice) : r2_(num_(pr.SellPrice) * num_(pr.Factor)) });
  // Qiimaha laga qoray sawirka (tus. 3,350) wuxuu tilmaamaa halbeegga — lama isticmaalo qiimaha iibka.
  const hint = num_(hintPrice);
  if (!aiNorm_(unit) && hint > 0) {
    const near = all.filter(function (o) { return Math.abs(o.price - hint) <= Math.max(1, hint * 0.02); });
    if (near.length === 1) return { u: near[0] };
  }
  const u = aiNorm_(unit);
  if (u) {
    const kind = AI_UNIT[u] || u;
    const hit = all.find(function (o) { return o.kind === kind || aiNorm_(o.label) === u || aiNorm_(o.label) === kind; });
    return hit ? { u: hit } : { opts: all.map(function (o) { return o.label; }) };
  }
  return all.length === 1 ? { u: base } : { opts: all.map(function (o) { return o.label; }) };
}
/** Iibka AI-gu soo jeediyay → draft la xaqiijin karo, ama su'aal haddii wax maqan yihiin. */
function aiResolveSale_(sale, q, prevAsk) {
  sale = sale || {};
  const text = String(q || '');
  const prods = readAll_('Products').filter(function (p) { return p.Status !== 'Inactive'; });
  const branches = allBranches_().filter(function (b) { return b.Status !== 'Inactive'; });
  let br = '';
  const b0 = aiBranchFind_(sale.branch, branches);
  if (b0) br = b0.ID;
  if (!br) { const b1 = aiBranchFind_(text, branches); if (b1) br = b1.ID; }
  if (!br && !isConsolidated_()) br = activeBranch_();
  if (!br) return { ask: aiAskOnce_(tr_('Which branch should this sale be recorded in?'), prevAsk, '(' + branches.map(function (b) { return b.Name; }).join(', ') + ')') };
  const allowNeg = settingsMap_().allowNegativeStock === 'yes';
  const lines = [];
  let warn = '';
  for (let i = 0; i < (sale.items || []).length; i++) {
    const it = sale.items[i] || {};
    // Haddii AI-gu magaca alaabta seegay, magaca ku qoran jawaabta isticmaalaha ayaa la raadiyaa.
    let pname = it.product;
    if ((sale.items || []).length === 1 && !aiNorm_(pname)) {
      const tt = aiSync_(text);
      const hits = prods.filter(function (p) { const pn = aiSync_(p.Name); return pn && tt.indexOf(pn) > -1; });
      if (hits.length === 1) pname = hits[0].Name;
    }
    const pr = aiFindProduct_(pname, prods);
    if (!pr) {
      const opts = aiProductChoices_(it.product, prods);
      return { ask: aiAskOnce_(tr_('Which product did you mean? Write the name exactly as it is in Products.'), prevAsk, opts.length ? '(' + opts.join(', ') + ')' : '') };
    }
    // Haddii AI-gu halbeegga seegay, jawaabta isticmaalaha ("haaf"/"niic"/"kg") ayaa la akhriyaa.
    let unit = it.unit;
    if ((sale.items || []).length === 1 && !aiNorm_(unit)) {
      const uq = aiTokens_(text);
      for (let k = 0; k < uq.length; k++) { if (AI_UNIT[uq[k]]) { unit = uq[k]; break; } }
    }
    const pick = aiUnitPick_(pricedProduct_(pr, br), unit, it.price);
    if (!pick.u) return { ask: tr_('{0}: is it {1}?', [pr.Name, pick.opts.join(' ' + tr_('or') + ' ')]) };
    const qty = r2_(it.qty);
    if (!(qty > 0)) return { ask: tr_('How many {0}?', [pr.Name]) };
    const factor = pick.u.kind === 'pack' ? (num_(pr.Factor) || 1) : pick.u.kind === 'mid' ? (num_(pr.MidFactor) || 1) : 1;
    const baseQty = r4_(qty * factor);
    const before = stockAt_(pr.ID, br);
    const after = r4_(before - baseQty);
    if (!allowNeg && after < -0.0001 && !warn) warn = tr_('Not enough stock at {0}: {1} needs {2} {3}, only {4} left.', [branchName_(br), pr.Name, r2_(baseQty), pr.Unit || 'Kg', r2_(before)]);
    lines.push({ productId: pr.ID, name: pr.Name, qty: qty, unit: pick.u.kind, unitLabel: pick.u.label, price: pick.u.price, total: r2_(qty * pick.u.price),
      stockBefore: r2_(before), stockAfter: r2_(after), stockUnit: pr.Unit || 'Kg' });
  }
  if (!lines.length) return { ask: tr_('Which product and how many should I sell?') };
  const total = r2_(lines.reduce(function (a, l) { return a + l.total; }, 0));
  const intent = aiPayIntent_(text);
  const stated = sale.paid !== undefined && sale.paid !== null && sale.paid !== '';
  let paid = total;
  if (intent === 'credit') paid = 0;
  else if (intent === 'cash') paid = stated && r2_(sale.paid) > 0 ? Math.min(r2_(sale.paid), total) : total;
  else if (stated) paid = Math.max(0, Math.min(r2_(sale.paid), total));
  const debt = r2_(total - paid);
  const cs = readAll_('Customers').filter(function (c) { return c.Status !== 'Inactive'; });
  let cust = null;
  let cq = aiNorm_(sale.customer);
  if (cq && /^macmiil.*caadi|^macmiilka caadi|^walk ?in$|^none$|^no customer$|^guest$|^cash$/.test(cq)) cq = '';
  if (cq) {
    cust = cs.find(function (c) { return aiNorm_(c.Name) === cq; }) || cs.find(function (c) { return aiNorm_(c.Name).indexOf(cq) > -1; }) || null;
    if (!cust) return { ask: tr_('Customer not found: {0}. Add the customer first or use another name.', [sale.customer]) };
  }
  if (!cust && text) {
    const tn = aiNorm_(text);
    const hit = cs.filter(function (c) { const n = aiNorm_(c.Name); return n.length >= 3 && tn.indexOf(n) > -1; });
    if (hit.length === 1) cust = hit[0];
  }
  if (debt > 0.009 && !cust) {
    const names = cs.map(function (c) { return c.Name; }).filter(Boolean).slice(0, 8).join(', ');
    return { ask: aiAskOnce_(tr_('This is a credit sale — which customer should carry the debt?'), prevAsk, names ? '(' + names + ')' : '') };
  }
  const method = CONFIG.METHODS.indexOf(sale.method) > -1 ? sale.method : 'Cash';
  return { draft: { branch: br, branchName: branchName_(br), customerId: cust ? cust.ID : '', customer: cust ? cust.Name : '',
    method: method, paid: paid, total: total, debt: debt, items: lines, warn: warn } };
}
/** Xaqiijinta iibka AI-ga (Admin kaliya) — wuxuu isticmaalaa createSale_ si xogtu si sax ah u gasho. */
function aiSaleConfirm_(p, u) {
  const d = p && p.draft;
  if (!d || !d.items || !d.items.length) throw err_('The cart is empty.');
  const br = validBranch_(d.branch) ? String(d.branch) : activeBranch_();
  const prev = _CTX;
  try {
    setCtx_(u, { branch: br });
    const items = d.items.map(function (i) { return { productId: String(i.productId), qty: r2_(i.qty), price: r2_(i.price), unit: i.unit || 'base' }; });
    return createSale_({ items: items, paid: r2_(d.paid), method: d.method || 'Cash', customerId: d.customerId || '', discount: 0, token: p.token || '' }, u);
  } finally { _CTX = prev; }
}
/** Invoicenka AI-gu burinayo → kaar xaqiijin, ama su'aal haddii invoice-ka la heli waayo. */
function aiResolveVoid_(ref, u, prevAsk) {
  if (u && !isMgr_(u)) return { ask: tr_('You do not have permission for this action.') };
  const want = aiNorm_(ref);
  const all = readAll_('Sales').filter(function (s) { return inActive_(s); });
  if (!all.length) return { ask: tr_('Sale not found.') };
  let s = all.filter(function (x) { return aiNorm_(x.Invoice) === want; })[0];
  if (!s) {
    const digits = String(ref).replace(/[^0-9]/g, '');
    if (digits) {
      const hits = all.filter(function (x) { return String(x.Invoice).replace(/[^0-9]/g, '') === digits; });
      if (hits.length === 1) s = hits[0];
      else if (hits.length > 1) return { ask: tr_('More than one invoice matches {0}. Which one?', [ref]) };
    }
  }
  if (!s) {
    const last = all.slice(-6).reverse().map(function (x) { return x.Invoice; }).join(', ');
    return { ask: aiAskOnce_(tr_('I could not find invoice {0}. Which invoice should I void?', [String(ref || '').trim()]), prevAsk, last ? '(' + last + ')' : '') };
  }
  if (s.Status === 'Void') return { ask: tr_('Invoice {0} was already voided.', [s.Invoice]) };
  const items = readAll_('SaleItems').filter(function (i) { return i.SaleId === s.ID; });
  return { draft: { kind: 'void', saleId: s.ID, invoice: s.Invoice, branchName: branchName_(rowBranch_(s)),
    customer: s.CustomerName || 'Walk-in', date: String(s.Date || '').slice(0, 16).replace('T', ' '),
    total: r2_(s.Total), paid: r2_(s.Paid), debt: r2_(s.Debt),
    items: items.slice(0, 14).map(function (i) { return { name: i.ProductName, qty: r2_(i.Qty), unit: i.Unit || '', total: r2_(i.Total) }; }) } };
}
/** Xaqiijinta burinta invoice-ka AI-ga — wuxuu isticmaalaa voidSale_ (stock + lacag + deyn waa la celiyaa). */
function aiVoidConfirm_(p, u) {
  const d = p && p.draft;
  if (!d || !d.saleId) throw err_('Sale not found.');
  const s = findById_('Sales', d.saleId);
  if (!s) throw err_('Sale not found.');
  const prev = _CTX;
  try {
    setCtx_(u, { branch: rowBranch_(s) });
    return voidSale_({ id: s.ID, reason: 'AI void' }, u);
  } finally { _CTX = prev; }
}
/** Tijaabo fure + ogolaansho: Run tan HAL MAR editor-ka.
 *  Google wuxuu waydiinayaa ogolaanshaha script.external_request (UrlFetchApp) — dhagsii Allow,
 *  kadib Deploy → Manage deployments → Edit → New version. */
function testAi() {
  const r = aiChat_({ question: 'Soo koob maanta ganacsiga.' }, null);
  Logger.log(r.answer);
  return r.answer;
}

function listUsers_() {
  return readAll_('Users').map(function (x) { return { ID: x.ID, Username: x.Username, FullName: x.FullName, Role: x.Role, BranchId: x.BranchId || 'MAIN', Active: bool_(x.Active), CreatedAt: x.CreatedAt }; });
}
function saveUser_(p, u) {
  const username = String(p.Username || '').trim().toLowerCase();
  const fullName = String(p.FullName || '').trim();
  if (!username || !fullName) throw err_('Username and full name are required.');
  if (!/^[a-z0-9._-]{3,}$/.test(username)) throw err_('Username: letters/numbers only, at least 3.');
  if (CONFIG.ROLES.indexOf(p.Role) < 0) throw err_('Invalid role.');
  const branchId = validBranch_(p.BranchId) ? String(p.BranchId) : 'MAIN';
  const all = readAll_('Users');
  if (all.some(function (x) { return String(x.Username).toLowerCase() === username && x.ID !== p.ID; })) throw err_('This username is already taken.');
  if (p.ID) {
    const ex = all.find(function (x) { return x.ID === p.ID; });
    if (!ex) throw err_('User not found.');
    const patch = { Username: username, FullName: fullName, Role: p.Role, BranchId: branchId, Active: p.Active !== false };
    if (ex.ID === u.id && (patch.Role !== 'Admin' || !patch.Active)) throw err_('You cannot remove your own Admin role or deactivate yourself.');
    if (p.Password) { if (String(p.Password).length < 4) throw err_('Password must be at least 4 characters.'); patch.PasswordHash = hash_(p.Password); }
    update_('Users', ex, patch);
    if (ex.ID !== u.id) CacheService.getScriptCache().put('R_' + ex.ID, String(Date.now()), 21600);
    audit_(u, 'USER_EDIT', username + ' (' + p.Role + ' · ' + branchId + ')');
    return { id: ex.ID };
  }
  if (String(p.Password || '').length < 4) throw err_('Password must be at least 4 characters.');
  const id = uid_('US');
  append_('Users', [{ ID: id, Username: username, PasswordHash: hash_(p.Password), FullName: fullName, Role: p.Role, BranchId: branchId, Active: true, CreatedAt: now_() }]);
  audit_(u, 'USER_ADD', username + ' (' + p.Role + ' · ' + branchId + ')');
  return { id: id };
}
// ---- DUKAAMADA (Branches CRUD) — Main House ayaa dukaan cusub samayn kara, magac beddeli kara ama joojin kara ----
function listBranches_() {
  return allBranches_().sort(function (a, b) {
    if (a.ID === 'MAIN') return -1;
    if (b.ID === 'MAIN') return 1;
    return String(a.Name).localeCompare(String(b.Name));
  });
}
function saveBranch_(p, u) {
  const name = String(p.Name || '').trim();
  if (!name) throw err_('Branch name is required.');
  const all = readAll_('Branches');
  const id0 = String(p.ID || '').trim();
  const row = id0 ? all.find(function (b) { return String(b.ID) === id0; }) : null;
  let code = String(p.Code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (!code) code = row ? String(row.Code || row.ID) : (name.toUpperCase().replace(/[^A-Z0-9]+/g, '').slice(0, 8) || 'BR');
  let prefix = String(p.InvoicePrefix || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  // Main House waxaa u ahaanaya horgalaha 'INV' marka uu madhan yahay, si lambaradiisu
  // aysan uga beddelmin INV-000001 -> MAIN-000001 marka la tafatiranayo.
  if (!prefix) prefix = (row && row.ID === 'MAIN') ? 'INV' : code;
  const next = Math.max(0, Math.floor(num_(p.InvoiceNext)));
  const prefixUsed = function (pid) {
    return all.some(function (b) {
      if (row && String(b.ID) === String(row.ID)) return false;
      return String(b.InvoicePrefix || b.Code || b.ID).toUpperCase() === String(pid).toUpperCase();
    });
  };
  if (row) {
    if (String(row.ID) === 'MAIN' && String(p.Status || 'Active') === 'Inactive') throw err_('Main House cannot be removed.');
    if (prefixUsed(prefix)) throw err_('This invoice prefix is already used by another branch.');
    const patch = { Name: name, Code: code, InvoicePrefix: prefix, InvoiceNext: row.InvoiceNext || '', Status: String(p.Status || 'Active') === 'Inactive' ? 'Inactive' : 'Active' };
    update_('Branches', row, patch);
    audit_(u, 'BRANCH_EDIT', row.ID + ' · ' + name);
    return listBranches_();
  }
  let id = id0 || code;
  if (!/^[A-Z0-9_-]{2,16}$/.test(id)) id = code;
  if (!/^[A-Z0-9_-]{2,16}$/.test(id)) id = 'BR';
  let base = id, n = 2;
  while (all.some(function (b) { return String(b.ID) === id; })) { id = base + n; n++; }
  if (prefixUsed(prefix)) prefix = id;
  append_('Branches', [{ ID: id, Name: name, Code: code, Status: 'Active', InvoicePrefix: prefix, InvoiceNext: next || '', CreatedAt: now_() }]);
  audit_(u, 'BRANCH_ADD', id + ' · ' + name);
  return listBranches_();
}
function deleteBranch_(p, u) {
  const id = String(p.ID || '').trim();
  if (!id) throw err_('Branch not found.');
  if (id === 'MAIN') throw err_('Main House cannot be removed.');
  const all = readAll_('Branches');
  const row = all.find(function (b) { return String(b.ID) === id; });
  if (!row) throw err_('Branch not found.');
  if (all.filter(function (b) { return b.Status !== 'Inactive'; }).length <= 1) throw err_('At least one branch must remain.');
  // Isticmaalayaasha dukaanka la joojinayo waxaa loo rarayaa Main House si aan qofna u xirmin.
  readAll_('Users').forEach(function (x) { if (String(x.BranchId || 'MAIN') === id) update_('Users', x, { BranchId: 'MAIN' }); });
  update_('Branches', row, { Status: 'Inactive' });
  audit_(u, 'BRANCH_REMOVE', id + ' · ' + row.Name);
  return listBranches_();
}
function auditList_(p) {
  const from = p.from || '0000', to = p.to || '9999';
  return readAll_('AuditLog').filter(function (r) { const d = d10_(r.Date); return d >= from && d <= to; }).slice(-1500).reverse()
    .map(function (r) { return { Date: r.Date, User: r.User, Action: r.Action, Details: r.Details }; });
}

// ==========================================================================================
// 6. BOOTSTRAP + DASHBOARD
// ==========================================================================================

function bootstrap_(p, u) {
  const c = ctx_();
  return {
    me: u, settings: publicSettings_(settingsMap_()), methods: CONFIG.METHODS, appUrl: appUrl_(), rate: rateInfo_(),
    branch: c.branch, consolidated: c.consolidated, showProfit: c.showProfit,
    branches: u.role === 'Admin' ? branchList_() : branchList_().filter(function (b) { return b.ID === c.branch; }),
    branchNames: allBranches_().map(function (b) { return { ID: b.ID, Name: b.Name }; }),
    categories: readAll_('Categories').filter(function (x) { return x.Status !== 'Inactive'; }).map(function (x) { return { ID: x.ID, Name: x.Name, Icon: x.Icon }; }),
    products: listProducts_({}, u), customers: listCustomers_({}, u), suppliers: isMgr_(u) ? listSuppliers_({}, u) : [],
    dash: p && p.dash ? dashboard_({}, u) : null, stamp: stamp_()
  };
}
/** "Real-time": calaamad yar oo isbeddesha marka xog cusub la qoro (cache keliya — sheet lama akhriyo). */
const LIVE_SHEETS = ['Sales', 'Products', 'ProductStock', 'ProductPrices', 'Customers', 'Treasury', 'CustomerLedger', 'SupplierLedger', 'Settings', 'Categories', 'Suppliers', 'Purchases', 'Transfers', 'TransferItems', 'ExchangeRates', 'Users', 'Branches', 'People', 'PeopleLedger'];
function stamp_() {
  const names = LIVE_SHEETS.filter(function (n) { return SCHEMA[n]; });
  const got = cache_().getAll(names.map(function (n) { return 'DV_' + n; }));
  return names.map(function (n) { return got['DV_' + n] || '-'; }).join('.');
}
function ping_() { return { stamp: stamp_() }; }

// ---- XOGTA: dib uga akhri Sheet-ka / tirtir dhammaan ----
// Waxaa la tirtiraa dhaqdhaqaaqa oo keliya. Alaabta (stock-ga hadda), macaamiisha, alaab-keenayaasha,
// isticmaalayaasha, dejinta iyo qaybaha waa la hayaa.
const CLEAR_SHEETS = ['Sales', 'SaleItems', 'Purchases', 'PurchaseItems',
  'Treasury', 'CustomerLedger', 'SupplierLedger', 'PeopleLedger', 'StockMoves', 'AuditLog'];
/** Kaydka (cache) oo dhan iska tuur → xogta waxaa si toos ah looga akhriyaa Sheet-ka. */
function resyncData_() { Object.keys(SCHEMA).forEach(bumpVer_); return { stamp: stamp_() }; }
/** Tirtir iibka iyo dhaqdhaqaaqa (Admin + password + qoraalka "TIRTIR"). Alaabta, macaamiisha iyo isticmaalayaasha waa la hayaa. */
function clearAllData_(p, u) {
  const me = findById_('Users', u.id);
  if (!me || me.PasswordHash !== hash_(p.password)) throw err_('Current password is wrong.');
  if (String(p.confirm || '').trim().toUpperCase() !== 'TIRTIR') throw err_('Type TIRTIR to confirm.');
  const out = {};
  CLEAR_SHEETS.forEach(function (n) {
    const sh = sheet_(n), last = sh.getLastRow(), cols = Math.max(sh.getLastColumn(), 1);
    out[n] = Math.max(0, last - 1);
    if (last >= 2) sh.getRange(2, 1, last - 1, cols).clearContent();
    delete _MEMO[n]; _DIRTY[n] = 1;
  });
  const props = PropertiesService.getScriptProperties();
  Object.keys(props.getProperties()).forEach(function (k) { if (k.indexOf('SEQ_') === 0) props.deleteProperty(k); });
  SpreadsheetApp.flush();
  Object.keys(SCHEMA).forEach(bumpVer_);
  audit_(u, 'CLEAR_ALL_DATA', JSON.stringify(out));
  return { cleared: out, stamp: stamp_() };
}

function dashboard_(p, u) {
  p = p || {};
  const t = today_();
  // Dukaan kastaa wuxuu arkaa xogta dukaankaas oo dhan (Admin iyo shaqaale isku mid).
  const isAdm = showProfit_();
  const sum = function (a, k) { return r2_(a.reduce(function (x, r) { return x + num_(r[k]); }, 0)); };
  const yDate = Utilities.formatDate(new Date(Date.now() - 86400000), CONFIG.TZ, 'yyyy-MM-dd');
  // Muddada la doortay (default = maanta)
  const rFrom = p.from ? d10_(p.from) : t, rTo = p.to ? d10_(p.to) : (p.from ? d10_(p.from) : t);
  const from = rFrom <= rTo ? rFrom : rTo, to = rFrom <= rTo ? rTo : rFrom;
  const inR = function (d) { const x = d10_(d); return x >= from && x <= to; };
  let sales = readAll_('Sales').filter(function (s) { return s.Status !== 'Void' && inActive_(s); });
  const todayS = sales.filter(function (s) { return d10_(s.Date) === t; });
  const periodS = sales.filter(function (s) { return inR(s.Date); });
  const yS = sales.filter(function (s) { return d10_(s.Date) === yDate; });
  const out = { today: t, from: from, to: to, yesterdayDate: yDate,
    salesToday: sum(todayS, 'Total'), countToday: todayS.length, debtGivenToday: sum(todayS, 'Debt'),
    byMethodToday: {}, trend: [], recent: todayS.slice(-8).reverse().map(function (s) { return saleOut_(s, u); }) };
  out.receivedToday = r2_(out.salesToday - out.debtGivenToday);
  CONFIG.METHODS.forEach(function (m) {
    out.byMethodToday[m] = r2_(todayS.filter(function (s) { return s.Method === m; }).reduce(function (x, s) { return x + num_(s.Total) - num_(s.Debt); }, 0));
  });
  for (let i = 6; i >= 0; i--) {
    const d = Utilities.formatDate(new Date(Date.now() - i * 86400000), CONFIG.TZ, 'yyyy-MM-dd');
    out.trend.push({ date: d, total: sum(sales.filter(function (s) { return d10_(s.Date) === d; }), 'Total') });
  }
  // ---- Muddada la doortay ----
  const pTotal = sum(periodS, 'Total'), pDebt = sum(periodS, 'Debt');
  out.period = { from: from, to: to, salesTotal: pTotal, count: periodS.length, received: r2_(pTotal - pDebt),
    debtGiven: pDebt, discount: sum(periodS, 'Discount') };
  // ---- Shalay ----
  const yTotal = sum(yS, 'Total'), yDebt = sum(yS, 'Debt');
  out.yesterday = { date: yDate, salesTotal: yTotal, count: yS.length, received: r2_(yTotal - yDebt), debtGiven: yDebt };
  // ---- Tan iyo bilowgii (all-time) ----
  const sorted = sales.slice().sort(function (a, b) { return String(a.Date) < String(b.Date) ? -1 : 1; });
  const first = sorted[0];
  out.allTime = { from: first ? d10_(first.Date) : '', salesTotal: sum(sales, 'Total'), count: sales.length,
    received: r2_(sum(sales, 'Total') - sum(sales, 'Debt')), debtGiven: sum(sales, 'Debt'), discount: sum(sales, 'Discount') };
  out.firstSale = first ? { date: d10_(first.Date), invoice: first.Invoice, total: num_(first.Total) } : null;
  if (isAdm) {
    out.profitToday = sum(todayS, 'Profit');
    out.period.profit = sum(periodS, 'Profit');
    out.yesterday.profit = sum(yS, 'Profit');
    out.allTime.profit = sum(sales, 'Profit');
  }
  // ---- Daynta la bixiyay (lacagta macaamiisha soo bixiyeen) ----
  const clPaid = readAll_('CustomerLedger').filter(function (l) { return l.Status === 'Active' && l.Type === 'PAYMENT' && inR(l.Date) && inActive_(l); });
  out.period.debtPaid = sum(clPaid, 'Credit');
  {
    out.treasury = treasuryBalances_();
    const trToday = readAll_('Treasury').filter(function (r) { return r.Status === 'Active' && d10_(r.Date) === t && inActive_(r); });
    out.inToday = r2_(trToday.filter(function (r) { return r.Direction === 'IN'; }).reduce(function (a, r) { return a + num_(r.Amount); }, 0));
    out.outToday = r2_(trToday.filter(function (r) { return r.Direction === 'OUT'; }).reduce(function (a, r) { return a + num_(r.Amount); }, 0));
    const trPeriod = readAll_('Treasury').filter(function (r) { return r.Status === 'Active' && inR(r.Date) && inActive_(r); });
    out.period.moneyIn = r2_(trPeriod.filter(function (r) { return r.Direction === 'IN'; }).reduce(function (a, r) { return a + num_(r.Amount); }, 0));
    out.period.moneyOut = r2_(trPeriod.filter(function (r) { return r.Direction === 'OUT'; }).reduce(function (a, r) { return a + num_(r.Amount); }, 0));
    const bal = custBalances_();
    let debtTotal = 0, debtors = 0;
    Object.keys(bal).forEach(function (k) { if (bal[k].bal > 0.009) { debtTotal += bal[k].bal; debtors++; } });
    out.debtTotal = r2_(debtTotal); out.debtors = debtors;
    const ri = rateInfo_();
    out.usdRate = ri.rate; out.rateToday = ri.today; out.rateDate = ri.date;
    out.debtTotalUsd = toUsd_(debtTotal, out.usdRate);
    out.debtGivenTodayUsd = toUsd_(out.debtGivenToday, out.usdRate);
    const prods = readAll_('Products').filter(function (x) { return x.Status !== 'Inactive'; });
    const dstock = displayStockMap_();
    const qtyOf = function (x) { return dstock[x.ID] !== undefined ? num_(dstock[x.ID]) : num_(x.Stock); };
    const low = prods.filter(function (x) { return qtyOf(x) <= Math.max(num_(x.MinStock), num_(x.ReorderLevel)); });
    out.lowCount = low.length;
    out.outCount = prods.filter(function (x) { return qtyOf(x) <= 0; }).length;
    out.lowList = low.sort(function (a, b) { return qtyOf(a) - qtyOf(b); }).slice(0, 8)
      .map(function (x) { return { Name: x.Name, Stock: qtyOf(x), Unit: x.Unit }; });
    const soon = Utilities.formatDate(new Date(Date.now() + 30 * 86400000), CONFIG.TZ, 'yyyy-MM-dd');
    const exp = prods.filter(function (x) { const e = d10_(x.ExpiryDate); return e && e <= soon && qtyOf(x) > 0; })
      .sort(function (a, b) { return d10_(a.ExpiryDate) < d10_(b.ExpiryDate) ? -1 : 1; });
    out.expCount = exp.length;
    out.expList = exp.slice(0, 8).map(function (x) { return { Name: x.Name, ExpiryDate: d10_(x.ExpiryDate), Stock: qtyOf(x), Unit: x.Unit }; });
    if (isAdm) out.stockValue = r2_(prods.reduce(function (a, x) { return a + Math.max(0, qtyOf(x)) * num_(x.CostPrice); }, 0));
    // ---- Kooban dukaanka (shop summary) ----
    const pm = byId_(prods);
    let openingValue = 0, openingQty = 0, openingItems = 0;
    readAll_('StockMoves').forEach(function (m) {
      if (m.Type !== 'INITIAL' || !inActive_(m)) return;
      const pr = pm[m.ProductId];
      if (pr) { openingValue += num_(m.Qty) * num_(pr.CostPrice); openingQty += num_(m.Qty); openingItems++; }
    });
    if (isAdm) out.openingValue = r2_(openingValue);
    out.openingQty = r4_(openingQty);
    out.openingItems = openingItems;
    out.productCount = prods.length;
    out.customerCount = readAll_('Customers').filter(function (c) { return c.Status !== 'Inactive' && inActive_(c); }).length;
    out.supplierCount = readAll_('Suppliers').filter(function (s) { return s.Status !== 'Inactive'; }).length;
    // ---- Purchases (iibsiga) ----
    const purs = readAll_('Purchases').filter(function (x) { return x.Status !== 'Void' && inActive_(x); });
    const pIn = purs.filter(function (x) { return inR(x.Date); });
    const purObj = function (a) { return { count: a.length, total: sum(a, 'Total'), paid: sum(a, 'Paid'), balance: sum(a, 'Balance') }; };
    out.purchasesPeriod = purObj(pIn);
    out.purchasesToday = purObj(purs.filter(function (x) { return d10_(x.Date) === t; }));
    out.purchasesYesterday = purObj(purs.filter(function (x) { return d10_(x.Date) === yDate; }));
    out.allTimePurchases = purObj(purs);
    // ---- Alaabta muddadan la iibiyay (dashboard top) ----
    const ids = {}; periodS.forEach(function (s) { ids[s.ID] = 1; });
    const map = {};
    readAll_('SaleItems').forEach(function (i) {
      if (!ids[i.SaleId]) return;
      const pr = pm[i.ProductId] || {};
      const b = map[i.ProductId] || (map[i.ProductId] = { ID: i.ProductId, name: i.ProductName, baseUnit: pr.Unit || i.Unit || '',
        baseQty: 0, total: 0, cost: 0, units: {} });
      b.baseQty = r4_(b.baseQty + (num_(i.BaseQty) || num_(i.Qty)));
      b.total = r2_(b.total + num_(i.Total));
      b.cost = r2_(b.cost + num_(i.Cost));
      const un = String(i.Unit || b.baseUnit || '');
      b.units[un] = r4_((b.units[un] || 0) + num_(i.Qty));
    });
    out.itemsPeriod = Object.keys(map).map(function (k) {
      const b = map[k];
      const o = { ID: b.ID, name: b.name, baseUnit: b.baseUnit, baseQty: b.baseQty, total: b.total,
        units: Object.keys(b.units).map(function (n) { return { unit: n, qty: b.units[n] }; }) };
      if (isAdm) o.profit = r2_(b.total - b.cost);
      return o;
    }).sort(function (a, b) { return b.baseQty - a.baseQty; }).slice(0, 12);
    out.itemsPeriodCount = Object.keys(map).length;
  }
  return out;
}

// ==========================================================================================
// 7. PRODUCTS + CATEGORIES + IMAGES
// ==========================================================================================

function productOut_(x, cats, u) {
  const factor = num_(x.Factor) || 1;
  const hideCost = !showProfit_();
  const sell = num_(x.SellPrice), packSet = num_(x.PackPrice);
  const midName = String(x.MidUnit || '').trim(), midF = num_(x.MidFactor), hasMid = !!midName && midF > 0, midSet = num_(x.MidPrice);
  return {
    ID: x.ID, Code: String(x.Code || ''), Barcode: String(x.Barcode || ''), Name: x.Name, Brand: x.Brand || '',
    CategoryId: x.CategoryId, CategoryName: cats[x.CategoryId] ? cats[x.CategoryId].Name : '', CategoryIcon: cats[x.CategoryId] ? cats[x.CategoryId].Icon : '',
    Unit: x.Unit || 'Kg', PurchaseUnit: x.PurchaseUnit || x.Unit || 'Kg', Factor: factor,
    SellUnit: x.SellUnit === 'pack' ? 'pack' : (x.SellUnit === 'mid' && hasMid ? 'mid' : 'base'),
    MidUnit: hasMid ? midName : '', MidFactor: hasMid ? midF : 0, MidPriceSet: hasMid ? midSet : 0,
    MidPrice: hasMid ? (midSet > 0 ? midSet : r2_(sell * midF)) : 0, CostMid: hideCost || !hasMid ? null : r2_(num_(x.CostPrice) * midF),
    CostPrice: hideCost ? null : r4_(x.CostPrice), CostPack: hideCost ? null : r2_(num_(x.CostPrice) * factor),
    SellPrice: sell, PackPriceSet: packSet, PackPrice: packSet > 0 ? packSet : r2_(sell * factor),
    Stock: num_(x.Stock), MinStock: num_(x.MinStock), ReorderLevel: num_(x.ReorderLevel), SupplierId: x.SupplierId || '',
    ExpiryDate: d10_(x.ExpiryDate), ImageUrl: x.ImageUrl || '', Description: x.Description || '', Status: x.Status || 'Active'
  };
}
function listProducts_(p, u) {
  const cats = byId_(readAll_('Categories'));
  const disp = displayStockMap_();
  const br = activeBranch_();
  const priceMap = {};
  readAll_('ProductPrices').forEach(function (r) {
    const k = String(r.ProductId);
    const b = priceMap[k] || (priceMap[k] = {});
    b[String(r.BranchId)] = { SellPrice: num_(r.SellPrice), PackPrice: num_(r.PackPrice), MidPrice: num_(r.MidPrice) };
  });
  return readAll_('Products').filter(function (x) { return p.all || x.Status !== 'Inactive'; }).map(function (x) {
    const o = productOut_(x, cats, u);
    if (disp[x.ID] !== undefined) o.Stock = disp[x.ID];
    // Stock-ga dukaanka hadda la shaqeynayo (consolidated = MAIN) — POS-ku wuxuu isticmaalaa kan.
    o.BranchStock = stockAt_(x.ID, activeBranch_());
    // Qiimaha guud (foomka alaabta) + qiimaha dukaanka hadda + qiimaha dhammaan dukaamada.
    o.GlobalSellPrice = o.SellPrice; o.GlobalPackPrice = o.PackPrice; o.GlobalMidPrice = o.MidPrice;
    o.GlobalPackPriceSet = o.PackPriceSet; o.GlobalMidPriceSet = o.MidPriceSet;
    o.Prices = priceMap[x.ID] || {};
    const bp = o.Prices[String(br)];
    if (bp) {
      if (num_(bp.SellPrice) > 0) o.SellPrice = num_(bp.SellPrice);
      const sell = num_(o.SellPrice), f = num_(o.Factor) || 1, mf = num_(o.MidFactor) || 0;
      if (num_(bp.PackPrice) > 0) o.PackPrice = num_(bp.PackPrice);
      else o.PackPrice = num_(o.PackPriceSet) > 0 ? num_(o.PackPriceSet) : r2_(sell * f);
      if (mf > 0) {
        if (num_(bp.MidPrice) > 0) o.MidPrice = num_(bp.MidPrice);
        else o.MidPrice = num_(o.MidPriceSet) > 0 ? num_(o.MidPriceSet) : r2_(sell * mf);
      }
    }
    return o;
  });
}

function saveProduct_(p, u) {
  const name = String(p.Name || '').trim();
  if (!name) throw err_('Product name is required.');
  const unit = String(p.Unit || '').trim() || 'Kg';
  const factor = num_(p.Factor) || 1;
  if (factor <= 0) throw err_('Conversion factor must be greater than 0.');
  const sell = num_(p.SellPrice);
  if (sell <= 0) throw err_('Selling price must be greater than 0.');
  const costPack = num_(p.CostPack);
  if (costPack < 0) throw err_('Cost price cannot be negative.');
  // Qiimaha iibsiga waa xog sir ah: dukaanada / shaqaalaha lama tuso, lamana beddelo.
  const mayCost = showProfit_();
  const midName = String(p.MidUnit || '').trim(), midF = num_(p.MidFactor);
  if (midName && !(midF > 0)) throw err_('Second unit: enter how many {0} it contains.', unit);
  if (midName === 'mid') throw err_('Invalid unit name.');
  const all = readAll_('Products');
  let code = String(p.Code || '').trim();
  const barcode = String(p.Barcode || '').trim();
  const dupOf = function (field, v) {
    return all.find(function (x) { return x.Status !== 'Inactive' && x.ID !== p.ID && String(x[field] || '').toLowerCase() === v.toLowerCase(); });
  };
  if (code) { const d = dupOf('Code', code); if (d) throw err_('The code "{0}" already belongs to: {1}', code, d.Name); }
  if (barcode) { const d = dupOf('Barcode', barcode); if (d) throw err_('The barcode "{0}" already belongs to: {1}', barcode, d.Name); }
  const data = {
    Name: name, Brand: String(p.Brand || '').trim(), Barcode: barcode, CategoryId: p.CategoryId || '', Unit: unit,
    PurchaseUnit: String(p.PurchaseUnit || '').trim() || unit, Factor: factor,
    SellUnit: ['pack', 'mid'].indexOf(p.SellUnit) > -1 ? p.SellUnit : 'base',
    MidUnit: midName, MidFactor: midName ? midF : '', MidPrice: midName ? Math.max(0, num_(p.MidPrice)) : '',
    CostPrice: mayCost ? r4_(costPack / factor) : 0, SellPrice: sell, PackPrice: Math.max(0, num_(p.PackPrice)),
    MinStock: num_(p.MinStock), ReorderLevel: num_(p.ReorderLevel), SupplierId: p.SupplierId || '',
    ExpiryDate: /^\d{4}-\d{2}-\d{2}$/.test(String(p.ExpiryDate || '')) ? String(p.ExpiryDate) : '',
    ImageUrl: /^data:image\/(jpeg|png|webp);base64,/.test(String(p.ImageUrl || '')) && String(p.ImageUrl).length < 45000 ? String(p.ImageUrl)
      : (/^https:\/\//.test(String(p.ImageUrl || '')) ? String(p.ImageUrl) : ''), Description: String(p.Description || ''),
    Status: p.Status === 'Inactive' ? 'Inactive' : 'Active', UpdatedAt: now_()
  };
  if (p.ID) {
    const ex = all.find(function (x) { return x.ID === p.ID; });
    if (!ex) throw err_('Product not found.');
    data.Code = code || String(ex.Code || '');
    if (!mayCost) data.CostPrice = num_(ex.CostPrice);
    const br = activeBranch_();
    const before = stockAt_(ex.ID, br);
    let after = before;
    // Main House (consolidated) waa wadarta dukaamada — stock-ga halkan lagama beddeli karo.
    // Dukaan gaar ah dooro si aad stock-ga dukaankaas u beddesho.
    if (!isConsolidated_() && p.Stock !== undefined && p.Stock !== null && p.Stock !== '') {
      after = r2_(p.Stock);
      if (after < 0) throw err_('Stock cannot be negative.');
    }
    update_('Products', ex, data);
    if (Math.abs(after - before) > 0.0001) {
      setStockAt_(ex.ID, br, after);
      append_('StockMoves', [move_(ex, 'ADJUST', after - before, before, after, 'MANUAL', u, String(p.StockReason || '').trim() || tr_('Edited from product form'), br)]);
      audit_(u, 'STOCK_ADJUST', name + ': ' + before + ' → ' + after + ' [' + br + ']');
    }
    audit_(u, 'PRODUCT_EDIT', name);
    saveProductPrices_(ex.ID, p.Prices);
    return { id: ex.ID, code: data.Code };
  }
  const taken = function (c) { return all.some(function (x) { return String(x.Code).toLowerCase() === String(c).toLowerCase(); }); };
  if (!code) { do { code = String(1000 + Number(nextSeq_('P').slice(2))); } while (taken(code)); }
  const id = uid_('PR');
  const stock = r2_(p.Stock);
  if (stock < 0) throw err_('Stock cannot be negative.');
  const brNew = activeBranch_();
  append_('Products', [Object.assign({ ID: id, Code: code, Stock: stock, CreatedAt: now_() }, data)]);
  setStockAt_(id, brNew, stock);
  if (stock > 0) append_('StockMoves', [move_({ ID: id, Name: name }, 'INITIAL', stock, 0, stock, id, u, tr_('Opening stock'), brNew)]);
  audit_(u, 'PRODUCT_ADD', name + ' [' + code + '] ' + brNew);
  saveProductPrices_(id, p.Prices);
  return { id: id, code: code };
}
function deleteProduct_(p, u) {
  const pr = findById_('Products', p.id);
  if (!pr) throw err_('Product not found.');
  // Alaab hore loo iibsaday / loo iibiyay / loo raray lama tirtiro — waa la qarinayaa (taariikhda waa lagu hayaa).
  const used = ['SaleItems', 'PurchaseItems', 'TransferItems'].some(function (n) {
    return readAll_(n).some(function (r) { return String(r.ProductId) === String(pr.ID); });
  });
  if (used) {
    update_('Products', pr, { Status: 'Inactive', UpdatedAt: now_() });
    audit_(u, 'PRODUCT_DISABLE', pr.Name);
    return { deleted: false };
  }
  // Tirtir buuxa: alaabta + stock-keeda dukaan kasta (dhaqdhaqaaq ma leh).
  const ps = readAll_('ProductStock').filter(function (r) { return String(r.ProductId) === String(pr.ID); })
    .map(function (r) { return r._r; }).sort(function (a, b) { return b - a; });
  if (ps.length) {
    const shp = sheet_('ProductStock');
    ps.forEach(function (row) { shp.deleteRow(row); });
    delete _MEMO['ProductStock']; _DIRTY['ProductStock'] = 1; _STOCKMAP = null;
  }
  sheet_('Products').deleteRow(pr._r);
  delete _MEMO['Products']; _DIRTY['Products'] = 1;
  audit_(u, 'PRODUCT_DELETE', pr.Name + ' [' + pr.Code + ']');
  return { deleted: true };
}
function adjustStock_(p, u) {
  const pr = findById_('Products', p.productId);
  if (!pr) throw err_('Product not found.');
  const reason = needReason_(p.reason);
  const br = activeBranch_();
  const before = stockAt_(pr.ID, br), after = r2_(p.newStock);
  if (after < 0) throw err_('Stock cannot be negative.');
  if (!r2_(after - before)) throw err_('No change.');
  setStockAt_(pr.ID, br, after);
  append_('StockMoves', [move_(pr, 'ADJUST', after - before, before, after, 'MANUAL', u, reason, br)]);
  audit_(u, 'STOCK_ADJUST', pr.Name + ': ' + before + ' → ' + after + ' [' + br + '] (' + reason + ')');
  return { stock: after };
}
function productMoves_(p) {
  return readAll_('StockMoves').filter(function (m) { return m.ProductId === p.id && inActive_(m); }).slice(-300).reverse()
    .map(function (m) { return { Date: m.Date, Type: m.Type, Qty: num_(m.Qty), Before: num_(m.Before), After: num_(m.After), User: m.User, BranchId: rowBranch_(m), Notes: m.Notes }; });
}
function saveCategory_(p, u) {
  const name = String(p.Name || '').trim();
  if (!name) throw err_('Category name is required.');
  if (p.ID) {
    const c = findById_('Categories', p.ID);
    if (!c) throw err_('Category not found.');
    update_('Categories', c, { Name: name, Icon: p.Icon || '📦' });
  } else {
    append_('Categories', [{ ID: uid_('CT'), Name: name, Icon: p.Icon || '📦', Status: 'Active', CreatedAt: now_() }]);
  }
  audit_(u, 'CATEGORY_SAVE', name);
  return true;
}
function deleteCategory_(p, u) {
  const c = findById_('Categories', p.id);
  if (!c) throw err_('Category not found.');
  if (readAll_('Products').some(function (x) { return x.CategoryId === c.ID && x.Status !== 'Inactive'; })) throw err_('This category has products — move them first.');
  update_('Categories', c, { Status: 'Inactive' });
  audit_(u, 'CATEGORY_DELETE', c.Name);
  return true;
}

// ==========================================================================================
// 8. SALES (POS) + VOID
// ==========================================================================================

function saleOut_(s, u) {
  const o = { ID: s.ID, Invoice: s.Invoice, Date: s.Date, CustomerId: s.CustomerId, CustomerName: s.CustomerName,
    Subtotal: num_(s.Subtotal), Discount: num_(s.Discount), Total: num_(s.Total), Paid: num_(s.Paid), Debt: num_(s.Debt),
    Method: s.Method, Seller: s.Seller, BranchId: rowBranch_(s), Status: s.Status, VoidReason: s.VoidReason, VoidBy: s.VoidBy, VoidAt: s.VoidAt };
  if (showProfit_()) { o.Cost = num_(s.Cost); o.Profit = num_(s.Profit); }
  return o;
}

/**
 * items: [{productId, qty, price, unit:'base'|'pack'}]
 *  base = Unit (tus. Kg) · pack = PurchaseUnit (tus. Kiish = Factor × Kg). Stock-ga waxaa laga jaraa base qty.
 */
function createSale_(p, u) {
  const items = p.items || [];
  if (!items.length) throw err_('The cart is empty.');
  const cache = CacheService.getScriptCache();
  if (p.token) { const prev = cache.get('SALE_' + p.token); if (prev) return JSON.parse(prev); }
  const st = settingsMap_();
  const canEditPrice = u.role !== 'Seller' || st.sellerCanEditPrice === 'yes';
  const allowNeg = st.allowNegativeStock === 'yes';
  const method = checkMethod_(p.method || 'Cash');
  const br = activeBranch_();
  const pm = byId_(readAll_('Products'));
  const need = {}, lines = [];
  let subtotal = 0, cost = 0;
  items.forEach(function (it) {
    const pr0 = pm[it.productId];
    if (!pr0 || pr0.Status === 'Inactive') throw err_('Product not found or disabled.');
    const pr = pricedProduct_(pr0, br);
    const qty = r2_(it.qty);
    if (qty <= 0) throw err_('Quantity of {0} must be greater than 0.', pr.Name);
    const midF = String(pr.MidUnit || '').trim() && num_(pr.MidFactor) > 0 ? num_(pr.MidFactor) : 0;
    const uKind = it.unit === 'pack' ? 'pack' : (it.unit === 'mid' && midF ? 'mid' : 'base');
    const isPack = uKind === 'pack';
    const factor = num_(pr.Factor) || 1;
    const defPrice = isPack ? (num_(pr.PackPrice) > 0 ? num_(pr.PackPrice) : r2_(num_(pr.SellPrice) * factor))
      : uKind === 'mid' ? (num_(pr.MidPrice) > 0 ? num_(pr.MidPrice) : r2_(num_(pr.SellPrice) * midF)) : num_(pr.SellPrice);
    const price = canEditPrice ? r2_(it.price) : defPrice;
    if (price < 0) throw err_('Price of {0} cannot be negative.', pr.Name);
    const baseQty = r4_(isPack ? qty * factor : uKind === 'mid' ? qty * midF : qty);
    need[pr.ID] = r4_((need[pr.ID] || 0) + baseQty);
    const lineTotal = r2_(qty * price), lineCost = r2_(baseQty * num_(pr.CostPrice));
    subtotal += lineTotal; cost += lineCost;
    lines.push({ pr: pr, qty: qty, unit: isPack ? (pr.PurchaseUnit || pr.Unit) : uKind === 'mid' ? pr.MidUnit : pr.Unit, baseQty: baseQty, price: price, total: lineTotal, cost: lineCost });
  });
  if (!allowNeg) {
    Object.keys(need).forEach(function (id) {
      const pr = pm[id], avail = stockAt_(id, br);
      if (need[id] > avail + 1e-9) throw err_('Not enough stock: {0} — available {1}, requested {2}.', pr.Name, avail + ' ' + pr.Unit, need[id] + ' ' + pr.Unit);
    });
  }
  subtotal = r2_(subtotal); cost = r2_(cost);
  const discount = canEditPrice ? Math.max(0, r2_(p.discount)) : 0;
  const total = r2_(subtotal - discount);
  if (total < 0) throw err_('Discount is larger than the total.');
  const tendered = Math.max(0, r2_(p.paid));
  const received = r2_(Math.min(tendered, total));
  const change = r2_(Math.max(0, tendered - total));
  const debt = r2_(total - received);
  const cust = p.customerId ? findById_('Customers', p.customerId) : null;
  if (p.customerId && !cust) throw err_('Customer not found.');
  // Daynta macmiilka waxay ku xiran tahay dukaanka macmiilka, lacagta naqashka waxay ku xiran tahay dukaanka la joogo.
  const cb = cust ? rowBranch_(cust) : br;
  const balBefore = cust ? (custBalances_(cb)[cust.ID] || { bal: 0 }).bal : 0;
  if (debt > 0.009) {
    if (!cust) throw err_('A credit sale needs a customer — select the customer.');
    const lim = num_(cust.CreditLimit);
    if (lim > 0 && balBefore + debt > lim + 0.009) {
      throw err_('{0}: credit limit is {1}, current debt is {2}, available {3} — this sale adds {4} debt. Take more payment or reduce the items.',
        cust.Name, fmt_(lim), fmt_(balBefore), fmt_(Math.max(0, lim - balBefore)), fmt_(debt));
    }
  }
  const saleId = uid_('SL'), invoice = nextSeq_('INV', br), date = dateOrNow_(p.date);
  const rate = rateOn_(date);
  const debtUsd = debt > 0.009 ? toUsd_(debt, rate) : 0;
  const custName = cust ? cust.Name : 'Walk-in';
  // Rasiidhka wuxuu had iyo jeer muujinayaa iibiyaha dukaanka. Haddii Admin/Manager iibiyo,
  // iibka waxaa loo qoondeeyaa iibiyaha dukaankaas (marka uu jiro).
  const sellerUser = u.role !== 'Seller' ? branchSeller_(br) : null;
  const sellerUname = sellerUser ? String(sellerUser.Username) : u.username;
  const sellerFull = sellerUser ? (sellerUser.FullName || sellerUser.Username) : (u.fullName || u.username);
  append_('Sales', [{ ID: saleId, Invoice: invoice, Date: date, CustomerId: cust ? cust.ID : '', CustomerName: custName,
    Subtotal: subtotal, Discount: discount, Total: total, Paid: received, Debt: debt, Method: method, Cost: cost,
    Rate: rate, TotalUsd: toUsd_(total, rate), PaidUsd: toUsd_(received, rate), DebtUsd: debtUsd,
    Profit: r2_(total - cost), Seller: sellerUname, SoldBy: u.username, BranchId: br, Status: 'Active' }]);
  append_('SaleItems', lines.map(function (l) {
    return { ID: uid_('SI'), SaleId: saleId, ProductId: l.pr.ID, ProductName: l.pr.Name, Qty: l.qty, Unit: l.unit, BaseQty: l.baseQty,
      Price: l.price, Total: l.total, Cost: l.cost };
  }));
  const moves = [];
  lines.forEach(function (l) {
    const before = stockAt_(l.pr.ID, br);
    const after = addStockAt_(l.pr.ID, br, -l.baseQty);
    moves.push(move_(l.pr, 'SALE', -l.baseQty, before, after, saleId, u, invoice, br));
  });
  append_('StockMoves', moves);
  if (received > 0) append_('Treasury', [tr0_({ Date: date, Direction: 'IN', Type: 'SALE', Method: method, Amount: received, RefType: 'SALE', RefId: saleId, Party: custName, Description: invoice, BranchId: br }, u)]);
  if (debt > 0.009) append_('CustomerLedger', [led_({ Date: date, CustomerId: cust.ID, CustomerName: cust.Name, Type: 'DEBT', Debit: debt, Rate: rate, DebitUsd: debtUsd, RefType: 'SALE', RefId: saleId, Description: invoice, BranchId: cb }, u)]);
  audit_(u, 'SALE', invoice + ' · ' + fmt_(total) + (debt > 0 ? ' · debt ' + fmt_(debt) : '') + ' [' + br + ']');
  const receipt = {
    id: saleId, invoice: invoice, date: date, customerName: cust ? cust.Name : '', customerPhone: cust ? String(cust.Phone || '') : '',
    branch: br,
    items: lines.map(function (l) {
      const o = { name: l.pr.Name, qty: l.qty, unit: l.unit, price: l.price, total: l.total };
      if (showProfit_()) { o.cost = r2_(l.cost); o.profit = r2_(l.total - l.cost); }
      return o;
    }),
    subtotal: subtotal, discount: discount, total: total, paid: received, tendered: tendered, change: change, debt: debt,
    method: method, seller: sellerFull, debtAfter: cust ? r2_(balBefore + debt) : 0, rate: rate, debtUsd: debtUsd,
    debtAfterUsd: cust ? toUsd_(balBefore + debt, rate) : 0
  };
  if (showProfit_()) { receipt.cost = cost; receipt.profit = r2_(total - cost); }
  receipt.vkey = vkey_(invoice); receipt.sellerName = sellerFull;
  if (p.token) cache.put('SALE_' + p.token, JSON.stringify(receipt), 600);
  return receipt;
}
function listSales_(p, u) {
  const from = p.from || '0000', to = p.to || '9999';
  let rows = readAll_('Sales').filter(function (s) { const d = d10_(s.Date); return d >= from && d <= to && inActive_(s); });
  if (p.status === 'Active') rows = rows.filter(function (s) { return s.Status !== 'Void'; });
  if (p.status === 'Void') rows = rows.filter(function (s) { return s.Status === 'Void'; });
  const act = rows.filter(function (s) { return s.Status !== 'Void'; });
  const sm = function (k) { return r2_(act.reduce(function (a, s) { return a + num_(s[k]); }, 0)); };
  return { rows: rows.slice(-1500).reverse().map(function (s) { return saleOut_(s, u); }),
    summary: { count: act.length, total: sm('Total'), paid: sm('Paid'), debt: sm('Debt'), voided: rows.length - act.length } };
}
function getSale_(p, u) {
  const s = findById_('Sales', p.id);
  if (!s) throw err_('Sale not found.');
  if (!inActive_(s)) throw err_('You do not have permission for this action.');
  const items = readAll_('SaleItems').filter(function (i) { return i.SaleId === s.ID; }).map(function (i) {
    const o = { name: i.ProductName, qty: num_(i.Qty), unit: i.Unit, price: num_(i.Price), total: num_(i.Total) };
    if (showProfit_()) o.cost = num_(i.Cost);
    return o;
  });
  const cust = s.CustomerId ? findById_('Customers', s.CustomerId) : null;
  const seller = readAll_('Users').find(function (x) { return x.Username === s.Seller; });
  return { sale: saleOut_(s, u), items: items, canVoid: isMgr_(u) && s.Status !== 'Void', vkey: vkey_(s.Invoice),
    sellerName: seller ? seller.FullName : s.Seller,
    customer: cust ? { Name: cust.Name, Phone: String(cust.Phone || ''), Address: cust.Address || '' } : null };
}
function voidSale_(p, u) {
  const s = findById_('Sales', p.id);
  if (!s) throw err_('Sale not found.');
  if (!inActive_(s)) throw err_('You do not have permission for this action.');
  if (s.Status === 'Void') throw err_('This sale was already voided.');
  const reason = needReason_(p.reason);
  const sb = rowBranch_(s);
  const pm = byId_(readAll_('Products'));
  const items = readAll_('SaleItems').filter(function (i) { return i.SaleId === s.ID; });
  const moves = [];
  items.forEach(function (i) {
    const pr = pm[i.ProductId];
    if (!pr) return;
    const back = num_(i.BaseQty) || num_(i.Qty);
    const before = stockAt_(pr.ID, sb);
    const after = addStockAt_(pr.ID, sb, back);
    moves.push(move_(pr, 'VOID_SALE', back, before, after, s.ID, u, s.Invoice + ' — ' + reason, sb));
  });
  append_('StockMoves', moves);
  const tr = reverseRows_('Treasury', 'SALE', s.ID, u, reason);
  const cl = reverseRows_('CustomerLedger', 'SALE', s.ID, u, reason);
  update_('Sales', s, { Status: 'Void', VoidReason: reason, VoidBy: u.username, VoidAt: now_() });
  const cash = r2_(tr.reduce(function (a, r) { return a + num_(r.Amount); }, 0));
  const debt = r2_(cl.reduce(function (a, r) { return a + num_(r.Debit); }, 0));
  audit_(u, 'SALE_VOID', s.Invoice + ' · ' + reason + ' · cash ' + fmt_(cash) + ' · debt ' + fmt_(debt));
  return { invoice: s.Invoice, items: items.length, cash: cash, debt: debt };
}

// ==========================================================================================
// 9. CUSTOMERS + DEBT
// ==========================================================================================

function custBalances_(branch) {
  const fx0_ = rateOn_(today_());
  const m = {};
  readAll_('CustomerLedger').forEach(function (l) {
    if (l.Status !== 'Active') return;
    if (branch) { if (rowBranch_(l) !== String(branch)) return; }
    else if (!inActive_(l)) return;
    const b = m[l.CustomerId] || (m[l.CustomerId] = { bal: 0, usd: 0, debt: 0, paid: 0, lastPay: '' });
    const lr = num_(l.Rate) > 0 ? num_(l.Rate) : fx0_;
    b.bal += num_(l.Debit) - num_(l.Credit); b.debt += num_(l.Debit); b.paid += num_(l.Credit);
    b.usd += usdAmt_(l.Debit, l.DebitUsd, lr) - usdAmt_(l.Credit, l.CreditUsd, lr);
    if (num_(l.Credit) > 0 && String(l.Date) > b.lastPay) b.lastPay = String(l.Date);
  });
  Object.keys(m).forEach(function (k) { m[k].bal = r2_(m[k].bal); m[k].usd = r2_(m[k].usd); m[k].debt = r2_(m[k].debt); m[k].paid = r2_(m[k].paid); });
  return m;
}
/** p.from + p.to (YYYY-MM-DD) → waxay soo celisaa daynta/lacag-bixinta muddadaas (PeriodDebt / PeriodPaid). */
function listCustomers_(p) {
  p = p || {};
  const bal = custBalances_();
  const from = p.from ? d10_(p.from) : '', to = p.to ? d10_(p.to) : '';
  const per = {};
  if (from && to) {
    const fx0 = rateOn_(today_());
    readAll_('CustomerLedger').forEach(function (l) {
      if (l.Status !== 'Active' || !inActive_(l)) return;
      const ld = d10_(l.Date);
      if (ld < from || ld > to) return;
      const lr = num_(l.Rate) > 0 ? num_(l.Rate) : fx0;
      const o = per[l.CustomerId] || (per[l.CustomerId] = { debt: 0, paid: 0, debtUsd: 0, paidUsd: 0 });
      o.debt += num_(l.Debit); o.paid += num_(l.Credit);
      o.debtUsd += usdAmt_(l.Debit, l.DebitUsd, lr); o.paidUsd += usdAmt_(l.Credit, l.CreditUsd, lr);
    });
  }
  return readAll_('Customers').filter(function (c) { return (p.all || c.Status !== 'Inactive') && inActive_(c); }).map(function (c) {
    const b = bal[c.ID] || { bal: 0, usd: 0, debt: 0, paid: 0, lastPay: '' };
    const o = { ID: c.ID, Name: c.Name, Phone: String(c.Phone || ''), Address: c.Address, CreditLimit: num_(c.CreditLimit), Notes: c.Notes,
      Status: c.Status, Balance: b.bal, UsdBalance: b.usd, TotalDebt: b.debt, TotalPaid: b.paid, LastPay: b.lastPay };
    if (from && to) {
      const q = per[c.ID] || { debt: 0, paid: 0, debtUsd: 0, paidUsd: 0 };
      o.PeriodDebt = r2_(q.debt); o.PeriodPaid = r2_(q.paid); o.PeriodDebtUsd = r2_(q.debtUsd); o.PeriodPaidUsd = r2_(q.paidUsd);
      o.PeriodFrom = from; o.PeriodTo = to;
    }
    return o;
  });
}
function saveCustomer_(p, u) {
  const name = String(p.Name || '').trim();
  if (!name) throw err_('Customer name is required.');
  const phone = String(p.Phone || '').trim();
  const br = activeBranch_();
  const all = readAll_('Customers');
  if (phone && all.some(function (c) { return String(c.Phone) === phone && c.ID !== p.ID && c.Status !== 'Inactive' && rowBranch_(c) === br; })) throw err_('This phone belongs to another customer.');
  if (p.ID) {
    const c = all.find(function (x) { return x.ID === p.ID; });
    if (!c) throw err_('Customer not found.');
    if (!inActive_(c)) throw err_('You do not have permission for this action.');
    const patch = { Name: name, Phone: phone, Address: p.Address || '', Notes: p.Notes || '' };
    if (isMgr_(u)) patch.CreditLimit = num_(p.CreditLimit);
    update_('Customers', c, patch);
    audit_(u, 'CUSTOMER_EDIT', name);
    return { id: c.ID };
  }
  const id = uid_('CU');
  append_('Customers', [{ ID: id, Name: name, Phone: phone, Address: p.Address || '', CreditLimit: isMgr_(u) && p.CreditLimit !== undefined && p.CreditLimit !== '' ? num_(p.CreditLimit) : num_(settingsMap_().defaultCreditLimit),
    BranchId: br, Notes: p.Notes || '', Status: 'Active', CreatedAt: now_() }]);
  audit_(u, 'CUSTOMER_ADD', name + ' [' + br + ']');
  return { id: id };
}
function deleteCustomer_(p, u) {
  const c = findById_('Customers', p.id);
  if (!c) throw err_('Customer not found.');
  if (!inActive_(c)) throw err_('You do not have permission for this action.');
  const b = (custBalances_()[c.ID] || { bal: 0 }).bal;
  if (Math.abs(b) > 0.009) throw err_('This customer has a balance ({0}) — cannot be deleted.', fmt_(b));
  update_('Customers', c, { Status: 'Inactive' });
  audit_(u, 'CUSTOMER_DISABLE', c.Name);
  return true;
}
function customerStatement_(p) {
  const c = findById_('Customers', p.id);
  if (!c) throw err_('Customer not found.');
  if (!inActive_(c)) throw err_('You do not have permission for this action.');
  let run = 0, runUsd = 0;
  const stRate = rateOn_(today_());
  const rows = readAll_('CustomerLedger').filter(function (l) { return l.CustomerId === c.ID && inActive_(l); }).map(function (l) {
    const lr = num_(l.Rate) > 0 ? num_(l.Rate) : stRate;
    if (l.Status === 'Active') { run += num_(l.Debit) - num_(l.Credit); runUsd += usdAmt_(l.Debit, l.DebitUsd, lr) - usdAmt_(l.Credit, l.CreditUsd, lr); }
    return { ID: l.ID, Date: l.Date, Type: l.Type, Debit: num_(l.Debit), Credit: num_(l.Credit), DebitUsd: usdAmt_(l.Debit, l.DebitUsd, lr), CreditUsd: usdAmt_(l.Credit, l.CreditUsd, lr), Usd: r2_(runUsd), Method: l.Method, RefType: l.RefType,
      RefId: l.RefId, Description: l.Description, User: l.User, Status: l.Status, Rate: lr, Balance: r2_(run) };
  });
  return { customer: { ID: c.ID, Name: c.Name, Phone: String(c.Phone || ''), Address: c.Address, CreditLimit: num_(c.CreditLimit), Notes: c.Notes, Balance: r2_(run), Usd: r2_(runUsd) }, rate: stRate, rows: rows.reverse() };
}
/** Invoice macmiil: waxa uu qaatay maalin kasta (from → to) + lacagaha uu bixiyay + haraaga. */
function customerItems_(p) {
  const c = findById_('Customers', p.id);
  if (!c) throw err_('Customer not found.');
  if (!inActive_(c)) throw err_('You do not have permission for this action.');
  const from = p.from || '0000', to = p.to || '9999';
  const inR = function (d) { const x = d10_(d); return x >= from && x <= to; };
  const sales = readAll_('Sales').filter(function (s) { return s.CustomerId === c.ID && s.Status !== 'Void' && inR(s.Date) && inActive_(s); });
  const ids = {}; sales.forEach(function (s) { ids[s.ID] = []; });
  readAll_('SaleItems').forEach(function (i) { if (ids[i.SaleId]) ids[i.SaleId].push({ name: i.ProductName, qty: num_(i.Qty), unit: i.Unit, price: num_(i.Price), total: num_(i.Total) }); });
  const led = readAll_('CustomerLedger').filter(function (l) { return l.CustomerId === c.ID && l.Status === 'Active' && inActive_(l); });
  const fx = rateOn_(today_());
  const u = function (v, etb) { return v === '' || v === undefined || v === null ? toUsd_(etb, fx) : num_(v); };
  let before = 0, balance = 0, beforeUsd = 0, balanceUsd = 0;
  led.forEach(function (l) {
    const v = num_(l.Debit) - num_(l.Credit); balance += v; if (d10_(l.Date) < from) before += v;
    const lr = num_(l.Rate) > 0 ? num_(l.Rate) : fx;
    const vu = usdAmt_(l.Debit, l.DebitUsd, lr) - usdAmt_(l.Credit, l.CreditUsd, lr);
    balanceUsd += vu; if (d10_(l.Date) < from) beforeUsd += vu;
  });
  const payments = led.filter(function (l) { return l.Type === 'PAYMENT' && inR(l.Date); })
    .map(function (l) { const lr = num_(l.Rate) > 0 ? num_(l.Rate) : fx;
      return { date: String(l.Date).slice(0, 16), no: l.RefId, amount: num_(l.Credit), amountUsd: usdAmt_(l.Credit, l.CreditUsd, lr), method: l.Method }; });
  const rows = sales.map(function (s) {
    return { date: String(s.Date).slice(0, 16), invoice: s.Invoice, items: ids[s.ID], total: num_(s.Total), paid: num_(s.Paid), debt: num_(s.Debt), method: s.Method,
      totalUsd: u(s.TotalUsd, s.Total), paidUsd: u(s.PaidUsd, s.Paid), debtUsd: u(s.DebtUsd, s.Debt) };
  });
  const sum = function (a, k) { return r2_(a.reduce(function (x, r) { return x + num_(r[k]); }, 0)); };
  return { customer: { ID: c.ID, Name: c.Name, Phone: String(c.Phone || ''), Address: c.Address || '', Usd: r2_(balanceUsd) }, from: from, to: to, rows: rows, payments: payments, usdRate: fx,
    totals: { taken: sum(rows, 'total'), paidAtSale: sum(rows, 'paid'), debt: sum(rows, 'debt'), paidLater: sum(payments, 'amount'),
      takenUsd: sum(rows, 'totalUsd'), paidAtSaleUsd: sum(rows, 'paidUsd'), debtUsd: sum(rows, 'debtUsd'), paidLaterUsd: sum(payments, 'amountUsd') },
    balanceBefore: r2_(before), balanceNow: r2_(balance), balanceBeforeUsd: r2_(beforeUsd), balanceNowUsd: r2_(balanceUsd) };
}

// ---- LACAGAHA DADKA (People + PeopleLedger): lacagta qof la siiyay iyo tan uu keenay. ----
function personBalances_() {
  const out = {};
  readAll_('PeopleLedger').forEach(function (l) {
    if (l.Status !== 'Active' || !inActive_(l)) return;
    const o = out[l.PersonId] || (out[l.PersonId] = { given: 0, brought: 0, last: '' });
    o.given += num_(l.Given); o.brought += num_(l.Brought);
    const d = String(l.Date || '');
    if (d > o.last) o.last = d;
  });
  return out;
}
function listPeople_(p) {
  p = p || {};
  const bal = personBalances_();
  const rows = readAll_('People').filter(function (x) { return (p.all || x.Status !== 'Inactive') && inActive_(x); }).map(function (x) {
    const b = bal[x.ID] || { given: 0, brought: 0, last: '' };
    return { ID: x.ID, Name: x.Name, Phone: String(x.Phone || ''), Notes: x.Notes || '', Status: x.Status,
      Given: r2_(b.given), Brought: r2_(b.brought), Balance: r2_(b.given - b.brought), LastDate: b.last };
  }).sort(function (a, b) { return String(a.Name).localeCompare(String(b.Name)); });
  const sum = function (k) { return r2_(rows.reduce(function (a, r) { return a + num_(r[k]); }, 0)); };
  return { rows: rows, summary: { count: rows.length, given: sum('Given'), brought: sum('Brought'), balance: sum('Balance') } };
}
function savePerson_(p, u) {
  const name = String(p.Name || '').trim();
  if (!name) throw err_('Enter the name of the person.');
  const phone = String(p.Phone || '').trim();
  const br = activeBranch_();
  if (p.ID) {
    const ex = findById_('People', p.ID);
    if (!ex) throw err_('Person not found.');
    if (!inActive_(ex)) throw err_('You do not have permission for this action.');
    update_('People', ex, { Name: name, Phone: phone, Notes: String(p.Notes || '') });
    audit_(u, 'PERSON_EDIT', name);
    return { id: ex.ID };
  }
  const id = uid_('PE');
  append_('People', [{ ID: id, Name: name, Phone: phone, Notes: String(p.Notes || ''), BranchId: br, Status: 'Active', CreatedAt: now_() }]);
  audit_(u, 'PERSON_ADD', name + ' [' + br + ']');
  return { id: id };
}
function deletePerson_(p, u) {
  const ex = findById_('People', p.id);
  if (!ex) throw err_('Person not found.');
  if (!inActive_(ex)) throw err_('You do not have permission for this action.');
  const b = personBalances_()[ex.ID] || { given: 0, brought: 0 };
  if (Math.abs(b.given - b.brought) > 0.009) throw err_('This person still has a balance ({0}) — settle it first.', fmt_(b.given - b.brought));
  update_('People', ex, { Status: 'Inactive' });
  audit_(u, 'PERSON_DISABLE', ex.Name);
  return true;
}
function personStatement_(p) {
  const ex = findById_('People', p.id);
  if (!ex) throw err_('Person not found.');
  if (!inActive_(ex)) throw err_('You do not have permission for this action.');
  let run = 0, given = 0, brought = 0;
  const all = readAll_('PeopleLedger').filter(function (l) { return l.PersonId === ex.ID && l.Status === 'Active' && inActive_(l); })
    .sort(function (a, b) { return String(a.Date).localeCompare(String(b.Date)); });
  const rows = all.map(function (l) {
    const g = num_(l.Given), b = num_(l.Brought);
    given += g; brought += b; run += g - b;
    return { ID: l.ID, Date: l.Date, Given: g, Brought: b, Note: l.Note || '', User: l.User, Balance: r2_(run) };
  });
  return { person: { ID: ex.ID, Name: ex.Name, Phone: String(ex.Phone || ''), Notes: ex.Notes || '' },
    rows: rows, given: r2_(given), brought: r2_(brought), balance: r2_(run) };
}
function addPersonEntry_(p, u) {
  const ex = findById_('People', p.personId);
  if (!ex) throw err_('Person not found.');
  if (!inActive_(ex)) throw err_('You do not have permission for this action.');
  const g = Math.max(0, r2_(p.given)), b = Math.max(0, r2_(p.brought));
  if (!(g > 0) && !(b > 0)) throw err_('Enter the amount given or the amount brought.');
  const date = dateOrNow_(p.date);
  const id = uid_('PL');
  append_('PeopleLedger', [{ ID: id, Date: date, PersonId: ex.ID, PersonName: ex.Name, Given: g, Brought: b,
    Note: String(p.note || '').trim(), User: u.username, BranchId: rowBranch_(ex), Status: 'Active', ReversalOf: '' }]);
  audit_(u, 'PERSON_ENTRY', ex.Name + ' · given ' + fmt_(g) + ' · brought ' + fmt_(b));
  return { id: id };
}
function voidPersonEntry_(p, u) {
  const l = findById_('PeopleLedger', p.id);
  if (!l) throw err_('Entry not found.');
  if (!inActive_(l)) throw err_('You do not have permission for this action.');
  if (l.Status !== 'Active') throw err_('Not found or already voided.');
  update_('PeopleLedger', l, { Status: 'Void' });
  audit_(u, 'PERSON_ENTRY_VOID', String(l.PersonName || '') + ' · ' + fmt_(num_(l.Given)) + ' / ' + fmt_(num_(l.Brought)));
  return true;
}

function recordPayment_(p, u) {
  const c = findById_('Customers', p.customerId);
  if (!c) throw err_('Customer not found.');
  if (!inActive_(c)) throw err_('You do not have permission for this action.');
  const amount = r2_(p.amount);
  if (amount <= 0) throw err_('Enter the amount.');
  const method = checkMethod_(p.method || 'Cash');
  const curRate = rateOn_(today_());
  const inUsd = String(p.currency || 'ETB').toUpperCase() === 'USD';
  const br = activeBranch_();
  const cb = rowBranch_(c);
  const balObj = custBalances_(cb)[c.ID] || { bal: 0, usd: 0 };
  const bal = r2_(balObj.bal);
  const balUsd = r2_(balObj.usd);
  if (inUsd && !(curRate > 0)) throw err_('Set today\'s dollar rate first.');
  const amountUsd = inUsd ? amount : toUsd_(amount, curRate);
  const amountEtb = inUsd ? toEtb_(amount, curRate) : amount;
  const capUsd = balUsd > 0 ? balUsd : toUsd_(bal, curRate);
  if (inUsd && amount > capUsd + 0.009) throw err_('Amount ({0}) is more than the debt ({1}).', usd_(amount), usd_(capUsd));
  if (!inUsd && amount > bal + 0.009) throw err_('Amount ({0}) is more than the debt ({1}).', fmt_(amount), fmt_(bal));
  const no = nextSeq_('RC'), date = now_(), note = String(p.note || '').trim();
  const desc = note_(no, note) + ' · ' + usd_(amountUsd) + ' @ ' + fmt_(curRate);
  append_('Treasury', [tr0_({ Date: date, Direction: 'IN', Type: 'DEBT_PAYMENT', Method: method, Amount: amountEtb, RefType: 'PAYMENT', RefId: no, Party: c.Name, Description: desc, BranchId: br }, u)]);
  append_('CustomerLedger', [led_({ Date: date, CustomerId: c.ID, CustomerName: c.Name, Type: 'PAYMENT', Credit: amountEtb, Rate: curRate, CreditUsd: amountUsd, Method: method, RefType: 'PAYMENT', RefId: no, Description: desc, BranchId: cb }, u)]);
  audit_(u, 'DEBT_PAYMENT', c.Name + ' · ' + fmt_(amountEtb) + ' (' + usd_(amountUsd) + ' @ ' + fmt_(curRate) + ') · ' + method + ' · ' + no);
  return { receiptNo: no, date: date, customerName: c.Name, customerPhone: String(c.Phone || ''), amount: amountEtb, amountUsd: amountUsd, currency: inUsd ? 'USD' : 'ETB', rate: curRate, method: method,
    branch: br, before: bal, beforeUsd: balUsd, after: r2_(bal - amountEtb), afterUsd: r2_(balUsd - amountUsd), user: u.fullName, note: note };
}

// ==========================================================================================
// 10. SUPPLIERS + PURCHASES
// ==========================================================================================

function supBalances_(branch) {
  const m = {};
  readAll_('SupplierLedger').forEach(function (l) {
    if (l.Status !== 'Active') return;
    if (branch) { if (rowBranch_(l) !== String(branch)) return; }
    else if (!inActive_(l)) return;
    m[l.SupplierId] = (m[l.SupplierId] || 0) + num_(l.Debit) - num_(l.Credit);
  });
  Object.keys(m).forEach(function (k) { m[k] = r2_(m[k]); });
  return m;
}
function listSuppliers_(p) {
  const bal = supBalances_();
  return readAll_('Suppliers').filter(function (s) { return (p && p.all) || s.Status !== 'Inactive'; })
    .map(function (s) { return { ID: s.ID, Name: s.Name, Phone: String(s.Phone || ''), Address: s.Address, Notes: s.Notes, Status: s.Status, Owed: bal[s.ID] || 0 }; });
}
function saveSupplier_(p, u) {
  const name = String(p.Name || '').trim();
  if (!name) throw err_('Supplier name is required.');
  if (p.ID) {
    const s = findById_('Suppliers', p.ID);
    if (!s) throw err_('Supplier not found.');
    update_('Suppliers', s, { Name: name, Phone: String(p.Phone || ''), Address: p.Address || '', Notes: p.Notes || '' });
  } else {
    append_('Suppliers', [{ ID: uid_('SP'), Name: name, Phone: String(p.Phone || ''), Address: p.Address || '', Notes: p.Notes || '', Status: 'Active', CreatedAt: now_() }]);
  }
  audit_(u, 'SUPPLIER_SAVE', name);
  return true;
}
function deleteSupplier_(p, u) {
  const s = findById_('Suppliers', p.id);
  if (!s) throw err_('Supplier not found.');
  if (Math.abs(supBalances_()[s.ID] || 0) > 0.009) throw err_('This supplier has a balance — cannot be deleted.');
  update_('Suppliers', s, { Status: 'Inactive' });
  audit_(u, 'SUPPLIER_DISABLE', s.Name);
  return true;
}
function supplierStatement_(p) {
  const s = findById_('Suppliers', p.id);
  if (!s) throw err_('Supplier not found.');
  let run = 0;
  const rows = readAll_('SupplierLedger').filter(function (l) { return l.SupplierId === s.ID && inActive_(l); }).map(function (l) {
    if (l.Status === 'Active') run += num_(l.Debit) - num_(l.Credit);
    return { ID: l.ID, Date: l.Date, Type: l.Type, Debit: num_(l.Debit), Credit: num_(l.Credit), Method: l.Method, RefType: l.RefType,
      RefId: l.RefId, Description: l.Description, User: l.User, Status: l.Status, Balance: r2_(run) };
  });
  return { supplier: { ID: s.ID, Name: s.Name, Phone: String(s.Phone || ''), Owed: r2_(run) }, rows: rows.reverse() };
}
function treasuryBalances_(branch) {
  const b = {};
  CONFIG.METHODS.forEach(function (m) { b[m] = 0; });
  readAll_('Treasury').forEach(function (r) {
    if (r.Status !== 'Active') return;
    if (branch) { if (rowBranch_(r) !== String(branch)) return; }
    else if (!inActive_(r)) return;
    const m = r.Method || 'Cash';
    if (b[m] === undefined) b[m] = 0;
    b[m] += (r.Direction === 'IN' ? 1 : -1) * num_(r.Amount);
  });
  let total = 0;
  Object.keys(b).forEach(function (k) { b[k] = r2_(b[k]); total += b[k]; });
  return { byMethod: b, total: r2_(total) };
}
/**
 * Qasnaddu waa HAL sanduuq: Cash + Ebirr + Ebirr Kaafi + Bank oo la isku daray (daynta kuma jirto).
 * Bixin kasta (iibsi, mushahar, xamaali) waxaa la hubiyaa wadarta qasnadda — ma aha habka keliya.
 * Habka (method) waa la diiwaangeliyaa si warbixinta loogu arko meesha lacagtu ka baxday.
 */
function ensureFunds_(method, amount, branch) {
  const total = treasuryBalances_(branch).total;
  if (amount > total + 0.009) throw err_('The treasury has {0} in total — not enough for {1}. Add money first (Treasury → Deposit).', fmt_(total), fmt_(amount));
}
function createPurchase_(p, u) {
  const items = p.items || [];
  if (!items.length) throw err_('Add at least one product.');
  const method = checkMethod_(p.method || 'Cash');
  const br = activeBranch_();
  const sup = p.supplierId ? findById_('Suppliers', p.supplierId) : null;
  if (p.supplierId && !sup) throw err_('Supplier not found.');
  const pm = byId_(readAll_('Products'));
  let total = 0;
  const lines = items.map(function (it) {
    const pr = pm[it.productId];
    if (!pr) throw err_('Product not found.');
    const qty = r2_(it.qty), unitCost = r2_(it.unitCost), factor = num_(it.factor) || num_(pr.Factor) || 1;
    if (qty <= 0) throw err_('Quantity of {0} must be greater than 0.', pr.Name);
    if (unitCost < 0) throw err_('Price of {0} cannot be negative.', pr.Name);
    const lineTotal = r2_(qty * unitCost);
    total += lineTotal;
    return { pr: pr, qty: qty, unitCost: unitCost, factor: factor, baseQty: r4_(qty * factor), total: lineTotal };
  });
  total = r2_(total);
  const paid = r2_(Math.min(Math.max(num_(p.paid), 0), total));
  const balance = r2_(total - paid);
  if (balance > 0.009 && !sup) throw err_('A credit purchase (unpaid amount) needs a supplier.');
  if (paid > 0) ensureFunds_(method, paid, br);
  const id = uid_('PU'), ref = nextSeq_('PO'), date = dateOrNow_(p.date);
  const supName = sup ? sup.Name : 'Cash';
  const moves = [], pitems = [];
  lines.forEach(function (l) {
    const before = stockAt_(l.pr.ID, br), base = Math.max(before, 0), cpb = l.unitCost / l.factor;
    const newCost = (base + l.baseQty) > 0 ? (base * num_(l.pr.CostPrice) + l.baseQty * cpb) / (base + l.baseQty) : cpb;
    const after = addStockAt_(l.pr.ID, br, l.baseQty);
    update_('Products', l.pr, { CostPrice: r4_(newCost), UpdatedAt: now_() });
    moves.push(move_(l.pr, 'PURCHASE', l.baseQty, before, after, id, u, ref, br));
    pitems.push({ ID: uid_('PI'), PurchaseId: id, ProductId: l.pr.ID, ProductName: l.pr.Name, Qty: l.qty, PurchaseUnit: l.pr.PurchaseUnit || l.pr.Unit,
      Factor: l.factor, BaseQty: l.baseQty, UnitCost: l.unitCost, Total: l.total });
  });
  append_('Purchases', [{ ID: id, Ref: ref, Date: date, SupplierId: sup ? sup.ID : '', SupplierName: supName, Total: total, Paid: paid, Balance: balance,
    Method: method, Notes: p.notes || '', User: u.username, BranchId: br, Status: 'Active' }]);
  append_('PurchaseItems', pitems);
  append_('StockMoves', moves);
  if (paid > 0) append_('Treasury', [tr0_({ Date: date, Direction: 'OUT', Type: 'PURCHASE', Method: method, Amount: paid, RefType: 'PURCHASE', RefId: id, Party: supName, Description: ref, BranchId: br }, u)]);
  if (sup) {
    const led = [led_({ Date: date, SupplierId: sup.ID, SupplierName: sup.Name, Type: 'PURCHASE', Debit: total, RefType: 'PURCHASE', RefId: id, Description: ref, BranchId: br }, u)];
    if (paid > 0) led.push(led_({ Date: date, SupplierId: sup.ID, SupplierName: sup.Name, Type: 'PAYMENT', Credit: paid, Method: method, RefType: 'PURCHASE', RefId: id, Description: ref, BranchId: br }, u));
    append_('SupplierLedger', led);
  }
  audit_(u, 'PURCHASE', ref + ' · ' + supName + ' · ' + fmt_(total) + ' · paid ' + fmt_(paid) + ' [' + br + ']');
  return { id: id, ref: ref, total: total, paid: paid, balance: balance };
}
function listPurchases_(p) {
  const from = p.from || '0000', to = p.to || '9999';
  return readAll_('Purchases').filter(function (x) { const d = d10_(x.Date); return d >= from && d <= to && inActive_(x); }).slice(-1000).reverse().map(function (x) {
    return { ID: x.ID, Ref: x.Ref, Date: x.Date, SupplierName: x.SupplierName, Total: num_(x.Total), Paid: num_(x.Paid), Balance: num_(x.Balance),
      Method: x.Method, User: x.User, BranchId: rowBranch_(x), Status: x.Status, Notes: x.Notes, VoidReason: x.VoidReason };
  });
}
function getPurchase_(p) {
  const x = findById_('Purchases', p.id);
  if (!x) throw err_('Purchase not found.');
  if (!inActive_(x)) throw err_('You do not have permission for this action.');
  const items = readAll_('PurchaseItems').filter(function (i) { return i.PurchaseId === x.ID; }).map(function (i) {
    return { name: i.ProductName, qty: num_(i.Qty), unit: i.PurchaseUnit, factor: num_(i.Factor), baseQty: num_(i.BaseQty), unitCost: num_(i.UnitCost), total: num_(i.Total) };
  });
  return { purchase: { ID: x.ID, Ref: x.Ref, Date: x.Date, SupplierName: x.SupplierName, Total: num_(x.Total), Paid: num_(x.Paid), Balance: num_(x.Balance),
    Method: x.Method, Notes: x.Notes, User: x.User, BranchId: rowBranch_(x), Status: x.Status, VoidReason: x.VoidReason, VoidBy: x.VoidBy, VoidAt: x.VoidAt }, items: items };
}
function voidPurchase_(p, u) {
  const x = findById_('Purchases', p.id);
  if (!x) throw err_('Purchase not found.');
  if (!inActive_(x)) throw err_('You do not have permission for this action.');
  if (x.Status === 'Void') throw err_('This purchase was already voided.');
  const reason = needReason_(p.reason);
  const allowNeg = settingsMap_().allowNegativeStock === 'yes';
  const pb = rowBranch_(x);
  const pm = byId_(readAll_('Products'));
  const short = [], moves = [];
  readAll_('PurchaseItems').filter(function (i) { return i.PurchaseId === x.ID; }).forEach(function (i) {
    const pr = pm[i.ProductId];
    if (!pr) return;
    const before = stockAt_(pr.ID, pb);
    let after = r4_(before - num_(i.BaseQty));
    if (after < 0 && !allowNeg) { short.push(pr.Name); after = 0; }
    setStockAt_(pr.ID, pb, after);
    moves.push(move_(pr, 'VOID_PURCHASE', after - before, before, after, x.ID, u, x.Ref + ' — ' + reason, pb));
  });
  append_('StockMoves', moves);
  reverseRows_('Treasury', 'PURCHASE', x.ID, u, reason);
  reverseRows_('SupplierLedger', 'PURCHASE', x.ID, u, reason);
  update_('Purchases', x, { Status: 'Void', VoidReason: reason, VoidBy: u.username, VoidAt: now_() });
  audit_(u, 'PURCHASE_VOID', x.Ref + ' · ' + reason);
  return { ref: x.Ref, short: short };
}
// ==========================================================================================
// 10b. RARID ALAAB (stock transfer) — Main House → dukaan kale
//   • Alaabta dukaanka laga rarayo waa laga jaraa (stockAt_ -), dukaanka loo rarayana waa lagu daraa (+).
//   • Qiimaha rasiidka waa qiimaha iibka (lacag ma dhaqaaqdo — kani waa xisaab stock oo keliya).
//   • Void: alaabta waa lagu celiyaa dukaankii laga raray, dukaankii loo rarayna waa laga jaraa.
// ==========================================================================================

/** Halbeegga la doortay (base / mid / pack) → { mult, name }. */
function unitInfo_(pr, unit) {
  const f = num_(pr.Factor) || 1, mf = num_(pr.MidFactor) || 0;
  if (unit === 'pack' && f > 1) return { mult: f, name: String(pr.PurchaseUnit || pr.Unit) };
  if (unit === 'mid' && mf > 0) return { mult: mf, name: String(pr.MidUnit || pr.Unit) };
  return { mult: 1, name: String(pr.Unit) };
}
/** Qiimaha iibka halbeegga la doortay (kiish / niic / kg) — haddii mid gaar ah la dhigin, waa la xisaabiyaa. */
function unitSellPrice_(pr, unit) {
  const sell = num_(pr.SellPrice), f = num_(pr.Factor) || 1, mf = num_(pr.MidFactor) || 0;
  if (unit === 'pack' && f > 1) return r4_(num_(pr.PackPrice) || sell * f);
  if (unit === 'mid' && mf > 0) return r4_(num_(pr.MidPrice) || sell * mf);
  return r4_(sell);
}
function createTransfer_(p, u) {
  const items = p.items || [];
  if (!items.length) throw err_('Add at least one product.');
  const from = activeBranch_();
  const to = String(p.toBranch || '');
  if (!validBranch_(to)) throw err_('Select the store the goods are transferred to.');
  if (to === from) throw err_('Choose a store different from the one the goods are leaving.');
  const pm = byId_(readAll_('Products'));
  const allowNeg = settingsMap_().allowNegativeStock === 'yes';
  let total = 0;
  const lines = items.map(function (it) {
    const pr = pricedProduct_(pm[it.productId], from);
    if (!pr) throw err_('Product not found.');
    const qty = r2_(it.qty);
    if (!(qty > 0)) throw err_('Quantity of {0} must be greater than 0.', pr.Name);
    const ui = unitInfo_(pr, it.unit);
    const baseQty = r4_(qty * ui.mult);
    const price = unitSellPrice_(pr, it.unit);
    const lineTotal = r2_(qty * price);
    const have = stockAt_(pr.ID, from);
    if (!allowNeg && baseQty > have + 1e-9) {
      throw err_('Not enough stock: {0} — available {1}, requested {2}.', pr.Name, fmt_(have) + ' ' + pr.Unit, fmt_(baseQty) + ' ' + pr.Unit);
    }
    total += lineTotal;
    return { pr: pr, qty: qty, unit: ui.name, mult: ui.mult, baseQty: baseQty, price: price, total: lineTotal };
  });
  total = r2_(total);
  const id = uid_('TF'), ref = nextSeq_('TRF'), date = dateOrNow_(p.date);
  const moves = [], titems = [];
  lines.forEach(function (l) {
    const beforeOut = stockAt_(l.pr.ID, from), afterOut = setStockAt_(l.pr.ID, from, beforeOut - l.baseQty);
    const beforeIn = stockAt_(l.pr.ID, to), afterIn = setStockAt_(l.pr.ID, to, beforeIn + l.baseQty);
    moves.push(move_(l.pr, 'TRANSFER_OUT', -l.baseQty, beforeOut, afterOut, id, u, ref + ' → ' + branchName_(to), from));
    moves.push(move_(l.pr, 'TRANSFER_IN', l.baseQty, beforeIn, afterIn, id, u, ref + ' ← ' + branchName_(from), to));
    titems.push({ ID: uid_('TI'), TransferId: id, ProductId: l.pr.ID, ProductName: l.pr.Name, Qty: l.qty, Unit: l.unit,
      Factor: l.mult, BaseQty: l.baseQty, Price: l.price, Total: l.total });
  });
  append_('Transfers', [{ ID: id, Ref: ref, Date: date, FromBranch: from, ToBranch: to, Total: total, Items: lines.length,
    User: u.username, Status: 'Active', Notes: String(p.notes || '') }]);
  append_('TransferItems', titems);
  append_('StockMoves', moves);
  audit_(u, 'TRANSFER', ref + ' · ' + branchName_(from) + ' → ' + branchName_(to) + ' · ' + lines.length + ' items · ' + fmt_(total));
  return { id: id, ref: ref, from: from, to: to, total: total, items: lines.length };
}
function transferVisible_(x) {
  return isConsolidated_() || String(x.FromBranch) === activeBranch_() || String(x.ToBranch) === activeBranch_();
}
function listTransfers_(p) {
  const from = p.from || '0000', to = p.to || '9999';
  return readAll_('Transfers').filter(function (x) {
    const d = d10_(x.Date);
    return d >= from && d <= to && transferVisible_(x);
  }).slice(-1000).reverse().map(function (x) {
    return { ID: x.ID, Ref: x.Ref, Date: x.Date, FromBranch: x.FromBranch, FromName: branchName_(x.FromBranch),
      ToBranch: x.ToBranch, ToName: branchName_(x.ToBranch), Total: num_(x.Total), Items: num_(x.Items),
      User: x.User, Status: x.Status, Notes: x.Notes, VoidReason: x.VoidReason };
  });
}
function getTransfer_(p) {
  const x = findById_('Transfers', p.id);
  if (!x) throw err_('Transfer not found.');
  if (!transferVisible_(x)) throw err_('You do not have permission for this action.');
  const items = readAll_('TransferItems').filter(function (i) { return i.TransferId === x.ID; }).map(function (i) {
    return { name: i.ProductName, qty: num_(i.Qty), unit: i.Unit, baseQty: num_(i.BaseQty), price: num_(i.Price), total: num_(i.Total) };
  });
  return { transfer: { ID: x.ID, Ref: x.Ref, Date: x.Date, FromBranch: x.FromBranch, FromName: branchName_(x.FromBranch),
    ToBranch: x.ToBranch, ToName: branchName_(x.ToBranch), Total: num_(x.Total), Items: num_(x.Items), User: x.User,
    Status: x.Status, Notes: x.Notes, VoidReason: x.VoidReason, VoidBy: x.VoidBy, VoidAt: x.VoidAt }, items: items };
}
function voidTransfer_(p, u) {
  const x = findById_('Transfers', p.id);
  if (!x) throw err_('Transfer not found.');
  if (!transferVisible_(x)) throw err_('You do not have permission for this action.');
  if (x.Status === 'Void') throw err_('This transfer was already voided.');
  const reason = needReason_(p.reason);
  const allowNeg = settingsMap_().allowNegativeStock === 'yes';
  const pm = byId_(readAll_('Products'));
  const short = [], moves = [];
  readAll_('TransferItems').filter(function (i) { return i.TransferId === x.ID; }).forEach(function (i) {
    const pr = pm[i.ProductId];
    if (!pr) return;
    const base = num_(i.BaseQty);
    let atTo = r4_(stockAt_(pr.ID, x.ToBranch) - base);
    if (atTo < 0 && !allowNeg) { short.push(pr.Name); atTo = 0; }
    const beforeTo = stockAt_(pr.ID, x.ToBranch), afterTo = setStockAt_(pr.ID, x.ToBranch, atTo);
    const beforeFrom = stockAt_(pr.ID, x.FromBranch), afterFrom = setStockAt_(pr.ID, x.FromBranch, beforeFrom + base);
    moves.push(move_(pr, 'VOID_TRANSFER', -base, beforeTo, afterTo, x.ID, u, x.Ref + ' — ' + reason, x.ToBranch));
    moves.push(move_(pr, 'VOID_TRANSFER', base, beforeFrom, afterFrom, x.ID, u, x.Ref + ' — ' + reason, x.FromBranch));
  });
  append_('StockMoves', moves);
  update_('Transfers', x, { Status: 'Void', VoidReason: reason, VoidBy: u.username, VoidAt: now_() });
  audit_(u, 'TRANSFER_VOID', x.Ref + ' · ' + reason);
  return { ref: x.Ref, short: short };
}

function paySupplier_(p, u) {
  const s = findById_('Suppliers', p.supplierId);
  if (!s) throw err_('Supplier not found.');
  const amount = r2_(p.amount);
  if (amount <= 0) throw err_('Enter the amount.');
  const method = checkMethod_(p.method || 'Cash');
  const br = activeBranch_();
  const owed = supBalances_(br)[s.ID] || 0;
  if (amount > owed + 0.009) throw err_('Amount is more than what is owed ({0}).', fmt_(owed));
  ensureFunds_(method, amount, br);
  const no = nextSeq_('SPY');
  append_('Treasury', [tr0_({ Direction: 'OUT', Type: 'PURCHASE', Method: method, Amount: amount, RefType: 'SUPPLIER_PAY', RefId: no, Party: s.Name, Description: note_(no, p.note), BranchId: br }, u)]);
  append_('SupplierLedger', [led_({ SupplierId: s.ID, SupplierName: s.Name, Type: 'PAYMENT', Credit: amount, Method: method, RefType: 'SUPPLIER_PAY', RefId: no, Description: note_(no, p.note), BranchId: br }, u)]);
  audit_(u, 'SUPPLIER_PAY', s.Name + ' · ' + fmt_(amount) + ' · ' + method + ' [' + br + ']');
  return { no: no, after: r2_(owed - amount) };
}

// ==========================================================================================
// 11. TREASURY (QASNADDA)
// ==========================================================================================

const MANUAL_TYPES = { DEPOSIT: 'IN', SALARY: 'OUT', PORTER: 'OUT' };

function treasury_(p) {
  const from = p.from || '0000', to = p.to || '9999';
  let rows = readAll_('Treasury').filter(function (r) { const d = d10_(r.Date); return d >= from && d <= to && inActive_(r); });
  if (p.method) rows = rows.filter(function (r) { return r.Method === p.method; });
  if (p.type) rows = rows.filter(function (r) { return r.Type === p.type; });
  const act = rows.filter(function (r) { return r.Status === 'Active'; });
  const sm = function (dir) { return r2_(act.filter(function (r) { return r.Direction === dir; }).reduce(function (a, r) { return a + num_(r.Amount); }, 0)); };
  const inn = sm('IN'), out = sm('OUT');
  return {
    balances: treasuryBalances_(), summary: { in: inn, out: out, net: r2_(inn - out) },
    parties: readAll_('Treasury').filter(function (r) { return (r.Type === 'SALARY' || r.Type === 'PORTER') && inActive_(r); }).map(function (r) { return r.Party; })
      .filter(function (v, i, a) { return v && a.indexOf(v) === i; }).slice(-60),
    rows: rows.slice(-2000).reverse().map(function (r) {
      return { ID: r.ID, Date: r.Date, Direction: r.Direction, Type: r.Type, Method: r.Method, Amount: num_(r.Amount), RefType: r.RefType, RefId: r.RefId,
        Party: r.Party, Description: r.Description, User: r.User, BranchId: rowBranch_(r), Status: r.Status };
    })
  };
}
function addTreasury_(p, u) {
  const type = String(p.type || '');
  const dir = MANUAL_TYPES[type];
  if (!dir) throw err_('Invalid money type.');
  const amount = r2_(p.amount);
  if (amount <= 0) throw err_('Enter the amount.');
  const method = checkMethod_(p.method || 'Cash');
  const party = String(p.party || '').trim();
  if ((type === 'SALARY' || type === 'PORTER') && !party) throw err_('Enter the name of the person paid.');
  const br = activeBranch_();
  if (dir === 'OUT') ensureFunds_(method, amount, br);
  const id = uid_('TR');
  append_('Treasury', [tr0_({ ID: id, Date: dateOrNow_(p.date), Direction: dir, Type: type, Method: method, Amount: amount, RefType: 'MANUAL', RefId: id,
    Party: party, Description: String(p.description || '').trim(), BranchId: br }, u)]);
  audit_(u, 'TREASURY_' + type, (party ? party + ' · ' : '') + fmt_(amount) + ' · ' + method + ' [' + br + ']');
  return { id: id, balances: treasuryBalances_() };
}
function voidEntry_(p, u) {
  const reason = needReason_(p.reason);
  const refType = p.refType, refId = p.refId;
  let done = [];
  if (refType === 'PAYMENT') done = reverseRows_('Treasury', 'PAYMENT', refId, u, reason).concat(reverseRows_('CustomerLedger', 'PAYMENT', refId, u, reason));
  else if (refType === 'SUPPLIER_PAY') done = reverseRows_('Treasury', 'SUPPLIER_PAY', refId, u, reason).concat(reverseRows_('SupplierLedger', 'SUPPLIER_PAY', refId, u, reason));
  else if (refType === 'MANUAL') done = reverseRows_('Treasury', 'MANUAL', refId, u, reason);
  else throw err_('Sales and purchases are voided from their own pages.');
  if (!done.length) throw err_('Not found or already voided.');
  audit_(u, 'VOID_' + refType, refId + ' · ' + reason);
  return true;
}

// ==========================================================================================
// 12. REPORTS
// ==========================================================================================

function reports_(p, u) {
  const from = p.from || today_(), to = p.to || today_();
  const inR = function (d) { const x = d10_(d); return x >= from && x <= to; };
  const isAdm = showProfit_();
  const isMgr = isMgr_(u);
  const rb = reportBranch_(p);
  const keep = function (r) { return rb ? rowBranch_(r) === rb : inActive_(r); };
  const sn = sellerNames_();
  const sum = function (a, k) { return r2_(a.reduce(function (x, r) { return x + num_(r[k]); }, 0)); };
  const allSales = readAll_('Sales').filter(function (s) { return inR(s.Date) && keep(s); });
  const sales = allSales.filter(function (s) { return s.Status !== 'Void'; });
  const voided = allSales.filter(function (s) { return s.Status === 'Void'; });
  const r = { from: from, to: to, branch: rb || (isConsolidated_() ? 'ALL' : activeBranch_()),
    branchName: rb ? branchName_(rb) : (isConsolidated_() ? '' : branchName_(activeBranch_())) };
  r.sales = { count: sales.length, total: sum(sales, 'Total'), discount: sum(sales, 'Discount'), received: sum(sales, 'Paid'), debt: sum(sales, 'Debt'),
    voidCount: voided.length, voidTotal: sum(voided, 'Total') };
  if (isAdm) { r.sales.cost = sum(sales, 'Cost'); r.sales.profit = sum(sales, 'Profit'); }
  const bySeller = {};
  sales.forEach(function (s) {
    const b = bySeller[s.Seller] || (bySeller[s.Seller] = { seller: s.Seller, name: sn[s.Seller] || s.Seller, count: 0, total: 0, debt: 0 });
    b.count++; b.total = r2_(b.total + num_(s.Total)); b.debt = r2_(b.debt + num_(s.Debt));
  });
  r.bySeller = Object.keys(bySeller).map(function (k) { return bySeller[k]; }).sort(function (a, b) { return b.total - a.total; });
  const ids = {}; sales.forEach(function (s) { ids[s.ID] = true; });
  const pm = byId_(readAll_('Products'));
  const prod = {};
  readAll_('SaleItems').forEach(function (i) {
    if (!ids[i.SaleId]) return;
    const b = prod[i.ProductId] || (prod[i.ProductId] = { name: i.ProductName, unit: pm[i.ProductId] ? pm[i.ProductId].Unit : i.Unit, qty: 0, total: 0, cost: 0, units: {}, lines: 0 });
    b.qty = r4_(b.qty + (num_(i.BaseQty) || num_(i.Qty))); b.total = r2_(b.total + num_(i.Total)); b.cost = r2_(b.cost + num_(i.Cost));
    const un = String(i.Unit || b.unit);
    b.units[un] = r4_((b.units[un] || 0) + num_(i.Qty)); b.lines++;
  });
  r.topProducts = Object.keys(prod).map(function (k) {
    const o = prod[k], out = { name: o.name, unit: o.unit, qty: o.qty, total: o.total };
    if (isAdm) out.profit = r2_(o.total - o.cost);
    return out;
  }).sort(function (a, b) { return b.total - a.total; }).slice(0, 25);
  // Dhammaan alaabta la iibiyay + halbeeg kasta inta laga iibiyay (Kiish / Niic / Kg ...)
  r.itemsSold = Object.keys(prod).map(function (k) {
    const o = prod[k], x = pm[k] || {};
    const out = { name: o.name, baseUnit: o.unit, baseQty: o.qty, total: o.total, lines: o.lines,
      units: Object.keys(o.units).map(function (n) { return { unit: n, qty: o.units[n] }; }),
      packUnit: x.PurchaseUnit || '', packFactor: num_(x.Factor) || 1, midUnit: String(x.MidUnit || ''), midFactor: num_(x.MidFactor) || 0 };
    if (isAdm) out.profit = r2_(o.total - o.cost);
    return out;
  }).sort(function (a, b) { return b.total - a.total; });
  const tr = readAll_('Treasury').filter(function (x) { return x.Status === 'Active' && inR(x.Date) && keep(x); });
  const byType = {};
  tr.forEach(function (x) { const k = x.Direction + '|' + x.Type; byType[k] = r2_((byType[k] || 0) + num_(x.Amount)); });
  r.treasury = Object.keys(byType).map(function (k) { const s = k.split('|'); return { dir: s[0], type: s[1], amount: byType[k] }; });
  r.treasuryIn = r2_(tr.filter(function (x) { return x.Direction === 'IN'; }).reduce(function (a, x) { return a + num_(x.Amount); }, 0));
  r.treasuryOut = r2_(tr.filter(function (x) { return x.Direction === 'OUT'; }).reduce(function (a, x) { return a + num_(x.Amount); }, 0));
  r.byMethod = {};
  CONFIG.METHODS.forEach(function (m) {
    r.byMethod[m] = r2_(tr.filter(function (x) { return x.Method === m; }).reduce(function (a, x) { return a + (x.Direction === 'IN' ? 1 : -1) * num_(x.Amount); }, 0));
  });
  const led = readAll_('CustomerLedger').filter(function (l) { return l.Status === 'Active' && inR(l.Date) && keep(l); });
  r.debtGiven = sum(led.filter(function (l) { return l.Type === 'DEBT'; }), 'Debit');
  r.debtCollected = sum(led.filter(function (l) { return l.Type === 'PAYMENT'; }), 'Credit');
  const pur = readAll_('Purchases').filter(function (x) { return x.Status !== 'Void' && inR(x.Date) && keep(x); });
  r.purchases = { count: pur.length, total: sum(pur, 'Total'), paid: sum(pur, 'Paid'), balance: sum(pur, 'Balance') };
  const salary = byType['OUT|SALARY'] || 0, porter = byType['OUT|PORTER'] || 0;
  r.expenses = { salary: salary, porter: porter, total: r2_(salary + porter) };
  if (isAdm) r.netProfit = r2_(r.sales.profit - salary - porter);

  // ---- Kala-qaybin: group 'sale' (maalinle → liiska iibka), 'day' (bille), 'month' (sanadle) ----
  const group = ['sale', 'day', 'month'].indexOf(p.group) > -1 ? p.group : 'day';
  r.group = group;
  if (group === 'sale') {
    const bySale = {};
    readAll_('SaleItems').forEach(function (i) {
      if (!ids[i.SaleId]) return;
      (bySale[i.SaleId] = bySale[i.SaleId] || []).push({ name: i.ProductName, qty: num_(i.Qty), unit: i.Unit, price: num_(i.Price), total: num_(i.Total) });
    });
    r.salesList = sales.slice(-3000).map(function (s) {
      const o = { items: bySale[s.ID] || [], invoice: s.Invoice, time: String(s.Date).slice(11, 16), customer: s.CustomerName, total: num_(s.Total), paid: num_(s.Paid),
        debt: num_(s.Debt), method: s.Method, seller: sn[s.Seller] || s.Seller, sellerUser: s.Seller };
      if (isAdm) o.profit = num_(s.Profit);
      return o;
    });
  } else {
    const keyOf = function (d) { return group === 'month' ? d10_(d).slice(0, 7) : d10_(d); };
    const bd = {};
    const B = function (k) { return bd[k] || (bd[k] = { period: k, count: 0, total: 0, received: 0, debt: 0, profit: 0, cashIn: 0, cashOut: 0 }); };
    sales.forEach(function (s) {
      const b = B(keyOf(s.Date));
      b.count++; b.total += num_(s.Total); b.received += num_(s.Paid); b.debt += num_(s.Debt); b.profit += num_(s.Profit);
    });
    tr.forEach(function (x) { const b = B(keyOf(x.Date)); if (x.Direction === 'IN') b.cashIn += num_(x.Amount); else b.cashOut += num_(x.Amount); });
    r.breakdown = Object.keys(bd).sort().map(function (k) {
      const b = bd[k];
      const o = { period: k, count: b.count, total: r2_(b.total), received: r2_(b.received), debt: r2_(b.debt), cashIn: r2_(b.cashIn), cashOut: r2_(b.cashOut) };
      if (isAdm) o.profit = r2_(b.profit);
      return o;
    });
  }
  r.outList = tr.filter(function (x) { return x.Direction === 'OUT'; }).slice(-2000).map(function (x) {
    return { date: String(x.Date).slice(0, 16), type: x.Type, party: x.Party, method: x.Method, amount: num_(x.Amount), details: x.Description };
  });
  // Shaqaalaha dukaanka: warbixinta iibka/invoice-ka waa la arkaa, laakiin lacagta qasnadda iyo mushaharka lama tuso.
  if (!isMgr) {
    r.treasury = []; r.treasuryIn = 0; r.treasuryOut = 0; r.outList = [];
    Object.keys(r.byMethod || {}).forEach(function (m) { r.byMethod[m] = 0; });
    r.expenses = { salary: 0, porter: 0, total: 0 };
  }
  return r;
}

// ==========================================================================================
// 12b. ALAABTA LA IIBIYAY (Items sold) — inta bariis, baasto, saliid iwm la iibiyay
//   from / to (YYYY-MM-DD) · categoryId (ikhtiyaari) · soldOnly (ikhtiyaari)
// ==========================================================================================
function itemsReport_(p, u) {
  p = p || {};
  const from = p.from ? d10_(p.from) : '0000-01-01';
  const to = p.to ? d10_(p.to) : '9999-12-31';
  const inR = function (d) { const x = d10_(d); return x >= from && x <= to; };
  const isAdm = showProfit_();
  const rb = reportBranch_(p);
  const keep = function (r) { return rb ? rowBranch_(r) === rb : inActive_(r); };
  const sn = sellerNames_();
  const sellers = {};
  const pm = byId_(readAll_('Products'));
  const cats = byId_(readAll_('Categories'));
  const saleIds = {};
  readAll_('Sales').filter(function (s) { return s.Status !== 'Void' && inR(s.Date) && keep(s); }).forEach(function (s) {
    saleIds[s.ID] = 1;
    const k = String(s.Seller || '');
    const b = sellers[k] || (sellers[k] = { seller: k, name: sn[k] || k || '—', count: 0, total: 0 });
    b.count++; b.total = r2_(b.total + num_(s.Total));
  });
  const agg = {};
  const A = function (id, name) {
    return agg[id] || (agg[id] = { ID: id, name: name, baseUnit: '', baseQty: 0, total: 0, cost: 0, lines: 0, units: {}, sales: {} });
  };
  readAll_('SaleItems').forEach(function (i) {
    if (!saleIds[i.SaleId]) return;
    const pr = pm[i.ProductId] || {};
    const b = A(i.ProductId, i.ProductName || pr.Name || '');
    if (!b.baseUnit) b.baseUnit = pr.Unit || i.Unit || '';
    b.baseQty = r4_(b.baseQty + (num_(i.BaseQty) || num_(i.Qty)));
    b.total = r2_(b.total + num_(i.Total));
    b.cost = r2_(b.cost + num_(i.Cost));
    b.lines++;
    b.sales[i.SaleId] = 1;
    const un = String(i.Unit || pr.Unit || '');
    b.units[un] = r4_((b.units[un] || 0) + num_(i.Qty));
  });
  const build = function (x, a) {
    const pr = x || {};
    const cat = cats[pr.CategoryId] || {};
    const o = {
      ID: (x && x.ID) || a.ID, Name: (x && x.Name) || a.name || '', CategoryId: pr.CategoryId || '', CategoryName: cat.Name || '', CategoryIcon: cat.Icon || '',
      Unit: pr.Unit || a.baseUnit || '', PurchaseUnit: pr.PurchaseUnit || '', Factor: num_(pr.Factor) || 1,
      MidUnit: String(pr.MidUnit || ''), MidFactor: num_(pr.MidFactor) || 0,
      SellPrice: num_(pr.SellPrice), PackPrice: num_(pr.PackPrice), MidPrice: num_(pr.MidPrice),
      AvgPrice: (a.baseQty || 0) ? r2_((a.total || 0) / a.baseQty) : 0,
      BaseQty: r4_(a.baseQty || 0), Revenue: r2_(a.total || 0), Lines: a.lines || 0,
      Units: Object.keys(a.units || {}).map(function (n) { return { unit: n, qty: a.units[n] }; }),
      SalesCount: Object.keys(a.sales || {}).length
    };
    if (isAdm) { o.Cost = r2_(a.cost || 0); o.Profit = r2_(o.Revenue - o.Cost); }
    return o;
  };
  // Dhammaan alaabta diiwaangelan (xitaa inta aan la iibin) + kuwii hore loo iibiyay oo hadda joojisan
  const rows = [];
  readAll_('Products').filter(function (x) { return x.Status !== 'Inactive'; }).forEach(function (x) { rows.push(build(x, agg[x.ID] || {})); });
  const seen = {};
  rows.forEach(function (r) { seen[r.ID] = 1; });
  Object.keys(agg).forEach(function (id) { if (!seen[id]) rows.push(build(pm[id] || null, agg[id])); });
  const catId = String(p.categoryId || '');
  let list = catId ? rows.filter(function (r) { return r.CategoryId === catId; }) : rows;
  if (p.soldOnly) list = list.filter(function (r) { return r.BaseQty > 0 || r.Revenue > 0; });
  list.sort(function (a, b) { return (b.BaseQty - a.BaseQty) || String(a.Name).localeCompare(String(b.Name)); });
  const sum = function (k) { return r2_(list.reduce(function (x, r) { return x + num_(r[k]); }, 0)); };
  const byCat = {};
  list.forEach(function (r) {
    const k = r.CategoryId || '';
    const c = byCat[k] || (byCat[k] = { CategoryId: k, CategoryName: r.CategoryName, CategoryIcon: r.CategoryIcon, BaseQty: 0, Revenue: 0, Cost: 0, Profit: 0, Count: 0 });
    c.BaseQty = r4_(c.BaseQty + num_(r.BaseQty)); c.Revenue = r2_(c.Revenue + num_(r.Revenue));
    c.Cost = r2_(c.Cost + num_(r.Cost)); c.Profit = r2_(c.Profit + num_(r.Profit)); if (r.BaseQty > 0) c.Count++;
  });
  const sellerRows = Object.keys(sellers).map(function (k) { return sellers[k]; }).sort(function (a, b) { return b.total - a.total; });
  return {
    from: from, to: to, isAdmin: isAdm,
    branch: rb || (isConsolidated_() ? 'ALL' : activeBranch_()),
    branchName: rb ? branchName_(rb) : (isConsolidated_() ? '' : branchName_(activeBranch_())),
    seller: sellerRows.length === 1 ? sellerRows[0].name : '',
    sellers: sellerRows,
    rows: list,
    totals: { Products: list.length, SoldProducts: list.filter(function (r) { return r.BaseQty > 0 || r.Revenue > 0; }).length,
      BaseQty: sum('BaseQty'), Revenue: sum('Revenue'), Cost: sum('Cost'), Profit: sum('Profit') },
    categories: Object.keys(byCat).map(function (k) { return byCat[k]; }).sort(function (a, b) { return b.Revenue - a.Revenue; })
  };
}

// ==========================================================================================
// 13. BIOMETRIC (WebAuthn / Passkey) — farta / Face ID
//   Vercel (api/bio.js) ayaa si cryptographic ah u xaqiijiya saxiixa telefoonka; halkan waxaa lagu
//   kaydiyaa furaha public-ka ah, waxaana lagu hubiyaa tikidhada HMAC ee Vercel soo saaro.
// ==========================================================================================
function b64u_(bytes) { return Utilities.base64EncodeWebSafe(bytes).replace(/=+$/, ''); }
function hmac_(s) { return b64u_(Utilities.computeHmacSha256Signature(s, CONFIG.BIO_SECRET)); }
function bioSign_(obj) { const p = b64u_(Utilities.newBlob(JSON.stringify(obj)).getBytes()); return p + '.' + hmac_(p); }
function bioOpen_(tok, type) {
  const parts = String(tok || '').split('.');
  if (parts.length !== 2 || hmac_(parts[0]) !== parts[1]) throw err_('Biometric verification failed.');
  const pad = parts[0] + '==='.slice((parts[0].length + 3) % 4);
  const o = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(pad)).getDataAsString());
  if (o.t !== type || !(o.exp > Date.now())) throw err_('Biometric verification failed.');
  return o;
}
/** Vercel ayaa weydiiya furaha public-ka ah ee credential (saxiix HMAC ayaa loo baahan yahay). */
function bioKey_(cid, sig) {
  let out = { ok: false };
  if (sig && sig === hmac_('key|' + cid)) {
    const d = readAll_('Devices').find(function (x) { return String(x.CredId) === cid; });
    if (d && String(d.Transports) !== 'android-app') {
      const u = findById_('Users', d.UserId);
      out = { ok: true, pk: String(d.PublicKey), ctr: num_(d.Counter), uid: String(d.UserId), active: d.Status === 'Active' && !!u && bool_(u.Active) };
    }
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}
/** Tikidh 5-daqiiqo ah oo Vercel u sheegaya in qofkan uu hadda galay (si telefoonkiisa loogu xiro). */
function bioTicket_(p, u) {
  return { ticket: bioSign_({ t: 'enroll', uid: u.id, un: u.username, fn: u.fullName, exp: Date.now() + 5 * 60000, n: Utilities.getUuid() }),
    exclude: readAll_('Devices').filter(function (d) { return d.UserId === u.id && d.Status === 'Active'; }).map(function (d) { return String(d.CredId); }) };
}
function bioSave_(p, u) {
  const r = bioOpen_(p.record, 'cred');
  if (r.uid !== u.id) throw err_('Biometric verification failed.');
  const all = readAll_('Devices');
  const ex = all.find(function (d) { return String(d.CredId) === r.cid; });
  const row = { CredId: r.cid, PublicKey: r.pk, Counter: num_(r.ctr), UserId: u.id, Username: u.username,
    DeviceName: String(p.device || r.dev || 'Phone').slice(0, 60), Transports: r.tr || '', Status: 'Active', LastUsed: '' };
  if (ex) update_('Devices', ex, row);
  else append_('Devices', [Object.assign({ ID: uid_('DV'), CreatedAt: now_() }, row)]);
  audit_(u, 'BIO_ENROLL', row.DeviceName);
  return { cid: r.cid };
}
function bioLogin_(p) {
  const tk = bioOpen_(p.ticket, 'login');
  const cache = CacheService.getScriptCache();
  if (cache.get('BIO_N_' + tk.n)) throw err_('Biometric verification failed.');
  cache.put('BIO_N_' + tk.n, '1', 600);
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const d = readAll_('Devices').find(function (x) { return String(x.CredId) === tk.cid; });
    if (!d || d.Status !== 'Active' || String(d.UserId) !== tk.uid) throw err_('This device is not registered.');
    const stored = num_(d.Counter), ctr = num_(tk.ctr);
    if ((stored > 0 || ctr > 0) && ctr <= stored) throw err_('Biometric verification failed.');
    const u = findById_('Users', d.UserId);
    if (!u || !bool_(u.Active)) throw err_('This device or account has been disabled.');
    update_('Devices', d, { Counter: ctr, LastUsed: now_() });
    const sess = { id: u.ID, username: u.Username, fullName: u.FullName, role: u.Role, branchId: u.BranchId || 'MAIN', iat: Date.now() };
    const token = Utilities.getUuid();
    cache.put('S_' + token, JSON.stringify(sess), 21600);
    audit_(sess, 'LOGIN_BIO', String(d.DeviceName || ''));
    return { token: token, user: sess };
  } finally { lock.releaseLock(); }
}
// ---- Android APK (Dukaan Pro app): qufulka telefoonka (BiometricPrompt) + furaha qalabka ----
//   Telefoonku wuxuu xaqiijiyaa farta / wejiga / PIN-ka; kadib app-ku wuxuu soo diraa furaha qalabka
//   (sir 256-bit ah oo kaliya app-ka ku jirta). Sheet-ka waxaa ku kaydsan hash-ka keliya, ee ma aha sirta.
function devHash_(sec) { return 'sha256:' + b64u_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(sec) + '|' + CONFIG.BIO_SECRET)); }
function devEnroll_(p, u) {
  const id = 'AD' + Utilities.getUuid().replace(/-/g, '').toUpperCase();
  const secret = b64u_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid() + Utilities.getUuid() + Date.now()))
    + b64u_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid() + Math.random()));
  const row = { ID: uid_('DV'), CredId: id, PublicKey: devHash_(secret), Counter: 0, UserId: u.id, Username: u.username,
    DeviceName: String(p.device || 'Android').slice(0, 60), Transports: 'android-app', Status: 'Active', CreatedAt: now_(), LastUsed: '' };
  append_('Devices', [row]);
  audit_(u, 'BIO_ENROLL', row.DeviceName);
  return { id: id, secret: secret, uid: u.id, name: u.fullName };
}
function devLogin_(p) {
  const id = String(p.id || ''), sec = String(p.secret || '');
  if (!/^AD[0-9A-F]{32}$/.test(id) || sec.length < 40) throw err_('Biometric verification failed.');
  const d = readAll_('Devices').find(function (x) { return String(x.CredId) === id; });
  if (!d || d.Status !== 'Active' || String(d.Transports) !== 'android-app') throw err_('This device is not registered.');
  if (String(d.PublicKey) !== devHash_(sec)) throw err_('Biometric verification failed.');
  const u = findById_('Users', d.UserId);
  if (!u || !bool_(u.Active)) throw err_('This device or account has been disabled.');
  update_('Devices', d, { LastUsed: now_() });
  const sess = { id: u.ID, username: u.Username, fullName: u.FullName, role: u.Role, branchId: u.BranchId || 'MAIN', iat: Date.now() };
  const token = Utilities.getUuid();
  CacheService.getScriptCache().put('S_' + token, JSON.stringify(sess), 21600);
  audit_(sess, 'LOGIN_BIO', String(d.DeviceName || ''));
  return { token: token, user: sess };
}
function bioList_(p, u) {
  const adm = u.role === 'Admin';
  return readAll_('Devices').filter(function (d) { return d.Status === 'Active' && (d.UserId === u.id || (adm && p.all)); })
    .map(function (d) { return { CredId: String(d.CredId), Username: d.Username, DeviceName: d.DeviceName, CreatedAt: d.CreatedAt, LastUsed: d.LastUsed, mine: d.UserId === u.id }; });
}
function bioRevoke_(p, u) {
  const rows = readAll_('Devices').filter(function (d) {
    return d.Status === 'Active' && (p.cid ? String(d.CredId) === String(p.cid) : String(d.UserId) === String(p.userId || u.id));
  });
  rows.forEach(function (d) {
    if (d.UserId !== u.id && u.role !== 'Admin') throw err_('You do not have permission for this action.');
    update_('Devices', d, { Status: 'Revoked' });
  });
  audit_(u, 'BIO_REVOKE', rows.map(function (d) { return d.Username + ' · ' + d.DeviceName; }).join(', '));
  return { removed: rows.length };
}
/* =========================================================================================
   21. BOT-KA WHATSAPP  (bot-ka Render  ->  Dukaan Pro)   +   PDF ENGINE
   -----------------------------------------------------------------------------------------
   Bot-ka Render wuxuu POST u diraa:   { wa: <sirta>, tool: 'overview', args: {...} }
   Halkan waxaa lagu jawaabaa:         { ok: true, now: '2026-12-07 09:00:00', data: {...} }
   PDF: tool 'pdf'  ->  data { b64, name }   (bot-ku WhatsApp document ahaan buu diraa)
   Sirta: botSecret_() — Settings -> Bot-ka WhatsApp -> "Sir cusub".
   Tools: overview, search_customers, customer_detail, tonight_status, day_report, payments,
          debts, treasury, open_tickets, query, reply_customer_app, receipt, pdf.
   ========================================================================================= */

const BOT = { PROP: 'WA_BOT_SECRET', PAGE_W: 595, PAGE_H: 842, MAX_LINES: 46 };

function botProps_() { return PropertiesService.getScriptProperties(); }
function botSecret_() {
  const p = botProps_();
  let s = String(p.getProperty(BOT.PROP) || '').trim();
  if (!s) { s = 'dk' + Utilities.getUuid().replace(/-/g, '').slice(0, 18); p.setProperty(BOT.PROP, s); }
  return s;
}
function botUser_() {
  const rows = readAll_('Users').filter(function (x) { return String(x.Role) === 'Admin' && bool_(x.Active); });
  if (rows.length) {
    const x = rows[0];
    return { id: x.ID, username: x.Username, fullName: x.FullName || x.Username, role: 'Admin', branchId: 'MAIN', iat: Date.now() };
  }
  return { id: 'BOT', username: 'bot', fullName: 'Bot', role: 'Admin', branchId: 'MAIN', iat: Date.now() };
}
/** Dhammaan tools-ka bot-ka waxay u shaqeeyaan sida Admin-ka Main House (dhammaan dukaamada). */
function botCtx_() {
  const u = botUser_();
  setCtx_(u, { branch: 'MAIN' });
  _STOCKMAP = null;
  return u;
}
function botStatus_(p, u) {
  const st = settingsMap_();
  return { url: appUrl_(), secret: botSecret_(), phone: waPhoneIntl_(st.waPhone || ''),
    ai: aiOn_(), aiKey: !!aiKey_(), model: aiModel_(), shop: st.shopName || 'Dukaan Pro',
    branches: branchList_().length, pdf: true };
}
function botSave_(p, u) {
  p = p || {};
  if (p.rotate) { try { botProps_().deleteProperty(BOT.PROP); } catch (e) {} botSecret_(); }
  if (p.secret !== undefined) {
    const v = String(p.secret || '').trim();
    if (v.length < 8) throw err_('Sirta bot-ka waa inay ka badan tahay 8 xaraf.');
    botProps_().setProperty(BOT.PROP, v);
  }
  let test = null;
  if (p.test) {
    const f = botPdfTool_({ kind: 'closings', from: daysAgo_(1), to: daysAgo_(1) });
    test = { name: f.name, kb: Math.round(String(f.b64 || '').length * 0.75 / 1024) };
  }
  audit_(u, 'BOT', p.rotate ? 'ROTATE' : 'STATUS');
  const out = botStatus_();
  out.test = test;
  return out;
}
/** Codsiga bot-ka oo dhan: { wa, tool, args } -> { ok, now, data } */
function botEntry_(body) {
  try {
    if (!body || String(body.wa || '') !== botSecret_()) return { ok: false, error: 'Sirta bot-ka waa khalad (Settings -> Bot-ka WhatsApp).' };
    const tool = String(body.tool || '').trim();
    const args = body.args || {};
    if (!tool) return { ok: false, error: 'Tool lama sheegin' };
    // Tools-ka bot-ka oo dhan waa akhris (wax ma qoraan) — qufulka looma baahna, sidaas ayaa jawaabtu u dhaqso badnaataa.
    const data = botTool_(tool, args);
    if (data && data.error) return { ok: false, error: data.error };
    return { ok: true, now: now_(), data: data || {} };
  } catch (e) {
    return { ok: false, error: (e && e.message) || String(e) };
  }
}
function botTool_(tool, a) {
  a = a || {};
  botCtx_();
  switch (tool) {
    case 'ask': return botAsk_(a);
    case 'stock': return botStock_(a);
    case 'branch_stock': return botStock_(a);
    case 'inventory': return botStock_(a);
    case 'overview': return botOverview_();
    case 'search_customers': return botSearchCustomers_(a.query);
    case 'customer_detail': return botCustomerDetail_(a.query, a.id);
    case 'tonight_status': return botToday_();
    case 'day_report': return botDayReport_(a.date);
    case 'payments': return botPayments_(a);
    case 'debts': return botDebts_(a.type);
    case 'treasury': return botTreasury_(a);
    case 'open_tickets': return { tickets: [], note: 'Nidaamkan cilado (tickets) ma leh.' };
    case 'query': return botQuery_(a);
    case 'reply_customer_app': return { error: 'App-ka SAMAWADE ma jiro — fariinta lama dirin. Isticmaal WhatsApp.' };
    case 'receipt': return botReceipt_(a);
    case 'pdf': return botPdfTool_(a);
    case 'ping': return { pong: true, shop: settingsMap_().shopName || 'Dukaan Pro' };
    default: return { error: 'Fal lama yaqaan: ' + tool };
  }
}

/* ---------------- taariikh ---------------- */
function daysAgo_(n) { return Utilities.formatDate(new Date(Date.now() - num_(n) * 86400000), CONFIG.TZ, 'yyyy-MM-dd'); }
function normDate_(d, fallback) {
  const s = String(d || '').trim().slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const m = s.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})$/);
  if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
  return fallback;
}
function botAsk_(a) {
  a = a || {};
  const role = String(a.role || 'admin');
  const text = String(a.text || '').trim();
  if (role !== 'customer') {
    // Bot-ku AI-da ayuu isticmaalaa (tools + xog dhab ah) marka kind = 'unknown'.
    return { kind: 'unknown', text: 'Ma fahmin. Tusaale: "xalay iibka", "deynta macaamiisha", "PDF soo dir".' };
  }
  const digits = String(a.phone || '').replace(/\D/g, '').slice(-9);
  let c = null;
  if (digits) {
    const rows = readAll_('Customers');
    for (let i = 0; i < rows.length; i++) {
      if (String(rows[i].Phone || '').replace(/\D/g, '').slice(-9) === digits) { c = rows[i]; break; }
    }
  }
  if (!c) return { notCustomer: true, kind: 'greet', text: '' };
  const d = botCustomerDetail_(null, c.ID);
  if (!d || d.error) return { notCustomer: true, kind: 'greet', text: '' };
  const cur = settingsMap_().currency || 'ETB';
  const t = text.toLowerCase();
  let kind = 'due';
  if (/taariikh|history|ledger|hore/.test(t)) kind = 'history';
  else if (/bixiy|bixin|lacag|last|pay|bixis/.test(t)) kind = 'lastpay';
  const last = (d.last10 || [])[0];
  const lines = [];
  lines.push('👤 ' + d.customer.name);
  lines.push('💰 Deynta hadda: ' + fmt_(num_(d.customer.debt)) + ' ' + cur);
  if (last) lines.push('🧾 Lacagtii ugu dambeysay: ' + fmt_(num_(last.credit)) + ' ' + cur + ' — ' + d10_(last.date));
  if ((d.openInvoices || []).length) {
    lines.push('');
    lines.push('📄 Qaansheegad furan:');
    d.openInvoices.slice(0, 5).forEach(function (s) { lines.push('• ' + s.invoice + ' — ' + fmt_(num_(s.debt)) + ' ' + cur); });
  }
  lines.push('');
  lines.push('_SAMAWADE GENERAL TRADING COMPANY_');
  return { kind: kind, notCustomer: false, customer: d.customer.name, context: d, text: lines.join(String.fromCharCode(10)) };
}
function botDateWord_(txt) {
  const t = ' ' + aiNorm_(txt) + ' ';
  if (/\b(xalay|shalay|shaley|yesterday)\b/.test(t)) return daysAgo_(1);
  if (/\b(maanta|today)\b/.test(t)) return today_();
  return '';
}

/* ---------------- tools: xogta ---------------- */
function aiSnapObj_() {
  const t = aiSnapshotCached_();
  if (t && typeof t === 'object') return t;
  try { return JSON.parse(t); } catch (e) { return aiSnapshot_(); }
}
function botOverview_() {
  const s = aiSnapObj_();
  const branches = branchList_().map(function (b) {
    const row = (s.branchesToday || []).find(function (x) { return x.branch === b.Name; }) || null;
    return { branch: b.Name, today: row ? { invoices: row.invoices, total: row.total, paid: row.paid, debt: row.debt } : { invoices: 0, total: 0, paid: 0, debt: 0 } };
  });
  return {
    shop: s.shop, currency: s.currency, date: s.date, scope: 'All branches',
    today: s.today, yesterday: s.yesterday, week: s.week, month: s.month,
    branches: branches, customerDebt: s.customerDebt, cash: s.cash,
    lowStock: (s.lowStock || []).slice(0, 10), products: (s.products || []).length,
    customers: (s.customers || []).length, ai: aiOn_(), model: aiModel_()
  };
}
function botSearchCustomers_(q) {
  const query = String(q || '').trim();
  const cb = custBalances_();
  const rows = readAll_('Customers').filter(function (c) {
    if (c.Status === 'Inactive' || !query) return false;
    const hay = (String(c.Name) + ' ' + String(c.Phone || '') + ' ' + String(c.ID)).toLowerCase();
    return hay.indexOf(query.toLowerCase()) > -1 || aiSync_(c.Name).indexOf(aiSync_(query)) > -1;
  }).slice(0, 25);
  const led = readAll_('CustomerLedger');
  return {
    query: query, count: rows.length,
    customers: rows.map(function (c) {
      const mine = led.filter(function (l) { return String(l.CustomerId) === String(c.ID) && l.Status !== 'Reversed'; });
      const pays = mine.filter(function (l) { return num_(l.Credit) > 0; });
      const last = pays.sort(function (x, y) { return String(y.Date).localeCompare(String(x.Date)); })[0] || null;
      return { id: c.ID, name: c.Name, phone: String(c.Phone || ''), debt: r2_((cb[c.ID] || { bal: 0 }).bal),
        branch: branchName_(c.BranchId || 'MAIN'),
        lastPayment: last ? { date: String(last.Date).slice(0, 16), amount: num_(last.Credit), method: last.Method || '' } : null,
        paidThisCycle: !!(last && d10_(last.Date) === today_()) };
    })
  };
}
function botCustomerDetail_(q, id) {
  let c = id ? findById_('Customers', id) : null;
  if (!c) {
    const hit = botSearchCustomers_(q).customers[0];
    if (!hit) return { error: 'Macmiil lama helin: ' + (q || id || '') };
    c = findById_('Customers', hit.id);
  }
  if (!c) return { error: 'Macmiil lama helin.' };
  const cb = custBalances_();
  const led = readAll_('CustomerLedger').filter(function (l) { return String(l.CustomerId) === String(c.ID) && l.Status !== 'Reversed'; })
    .sort(function (x, y) { return String(y.Date).localeCompare(String(x.Date)); });
  const sales = readAll_('Sales').filter(function (s) { return String(s.CustomerId) === String(c.ID) && s.Status !== 'Void'; })
    .sort(function (x, y) { return String(y.Date).localeCompare(String(x.Date)); });
  return {
    customer: { id: c.ID, name: c.Name, phone: String(c.Phone || ''), branch: branchName_(c.BranchId || 'MAIN'),
      debt: r2_((cb[c.ID] || { bal: 0 }).bal), creditLimit: num_(c.CreditLimit), notes: c.Notes || '' },
    last10: led.slice(0, 10).map(function (l) { return { date: String(l.Date).slice(0, 16), type: l.Type, debit: num_(l.Debit), credit: num_(l.Credit), method: l.Method || '', note: l.Description || '' }; }),
    invoices: sales.slice(0, 10).map(function (s) { return { invoice: s.Invoice, date: String(s.Date).slice(0, 16), total: num_(s.Total), paid: num_(s.Paid), debt: num_(s.Debt) }; }),
    openInvoices: sales.filter(function (s) { return num_(s.Debt) > 0.009; }).slice(0, 15)
      .map(function (s) { return { invoice: s.Invoice, date: d10_(s.Date), total: num_(s.Total), debt: num_(s.Debt) }; })
  };
}
function botToday_() { return botDayReport_(today_()); }
function botDayReport_(date) {
  const d = normDate_(date, daysAgo_(1));
  const sales = readAll_('Sales').filter(function (s) { return s.Status !== 'Void' && d10_(s.Date) === d; });
  const itemsBySale = {};
  readAll_('SaleItems').forEach(function (i) { (itemsBySale[i.SaleId] = itemsBySale[i.SaleId] || []).push(i); });
  const perBranch = {};
  branchList_().forEach(function (b) { perBranch[b.ID] = { branch: b.Name, invoices: 0, total: 0, paid: 0, debt: 0, items: {} }; });
  sales.forEach(function (s) {
    const br = rowBranch_(s);
    const b = perBranch[br] || (perBranch[br] = { branch: branchName_(br), invoices: 0, total: 0, paid: 0, debt: 0, items: {} });
    b.invoices++; b.total += num_(s.Total); b.paid += num_(s.Paid); b.debt += num_(s.Debt);
    (itemsBySale[s.ID] || []).forEach(function (i) {
      const k = String(i.ProductName) + '|' + String(i.Unit || '');
      const x = b.items[k] || (b.items[k] = { product: i.ProductName, unit: i.Unit || '', qty: 0, total: 0 });
      x.qty += num_(i.Qty); x.total += num_(i.Total);
    });
  });
  const branches = Object.keys(perBranch).map(function (k) {
    const b = perBranch[k];
    return { branch: b.branch, invoices: b.invoices, total: r2_(b.total), paid: r2_(b.paid), debt: r2_(b.debt),
      items: Object.keys(b.items).map(function (j) { const x = b.items[j]; return { product: x.product, qty: r2_(x.qty), unit: x.unit, total: r2_(x.total) }; })
        .sort(function (x, y) { return y.total - x.total; }).slice(0, 15) };
  }).filter(function (b) { return b.invoices > 0; });
  const tot = function (k) { return r2_(sales.reduce(function (a, s) { return a + num_(s[k]); }, 0)); };
  return {
    date: d, scope: 'All branches', currency: settingsMap_().currency || 'ETB',
    sales: { invoices: sales.length, total: tot('Total'), paid: tot('Paid'), debt: tot('Debt'), branches: branches },
    loads: botLoads_(d)
  };
}
/** Alaabta soo gashay (rar): iibsiga (Purchases) + raridda dukaamada (Transfers IN). */
function botLoads_(date) {
  const d = normDate_(date, daysAgo_(1));
  const pm = byId_(readAll_('Products'));
  const pl = readAll_('Purchases').filter(function (x) { return x.Status !== 'Void' && d10_(x.Date) === d; });
  const pItems = {};
  readAll_('PurchaseItems').forEach(function (i) { (pItems[i.PurchaseId] = pItems[i.PurchaseId] || []).push(i); });
  const tl = readAll_('Transfers').filter(function (x) { return x.Status !== 'Void' && d10_(x.Date) === d; });
  const tItems = {};
  readAll_('TransferItems').forEach(function (i) { (tItems[i.TransferId] = tItems[i.TransferId] || []).push(i); });
  const perBranch = {}, grand = {};
  const add = function (brId, product, qty, unit, from, source) {
    const b = perBranch[brId] || (perBranch[brId] = { branch: branchName_(brId), items: {} });
    const k = product + '|' + unit + '|' + from;
    const x = b.items[k] || (b.items[k] = { product: product, qty: 0, unit: unit, from: from, source: source });
    x.qty += num_(qty);
    const gk = product + '|' + unit;
    grand[gk] = r2_(num_(grand[gk]) + num_(qty));
  };
  pl.forEach(function (x) {
    (pItems[x.ID] || []).forEach(function (i) {
      const pr = pm[i.ProductId] || null;
      const unit = i.PurchaseUnit || (pr && (pr.PurchaseUnit || pr.Unit)) || '';
      add(rowBranch_(x), i.ProductName, i.Qty, unit, x.SupplierName || 'Iibsi', 'purchase');
    });
  });
  tl.forEach(function (x) {
    (tItems[x.ID] || []).forEach(function (i) { add(x.ToBranch, i.ProductName, i.Qty, i.Unit || '', branchName_(x.FromBranch), 'transfer'); });
  });
  const branches = Object.keys(perBranch).map(function (k) {
    const b = perBranch[k];
    return { branch: b.branch, items: Object.keys(b.items).map(function (j) { const x = b.items[j]; return { product: x.product, qty: r2_(x.qty), unit: x.unit, from: x.from, source: x.source }; })
      .sort(function (x, y) { return String(x.product).localeCompare(String(y.product)); }) };
  }).sort(function (x, y) { return String(x.branch).localeCompare(String(y.branch)); });
  return { date: d, count: pl.length + tl.length, branches: branches,
    totals: Object.keys(grand).map(function (k) { const p = k.split('|'); return { product: p[0], unit: p[1], qty: grand[k] }; })
      .sort(function (x, y) { return String(x.product).localeCompare(String(y.product)); }) };
}
function botPayments_(a) {
  const from = normDate_(a.from, today_()), to = normDate_(a.to, from);
  const rows = readAll_('Treasury').filter(function (x) {
    const d = d10_(x.Date);
    if (x.Status === 'Reversed' || d < from || d > to) return false;
    if (String(x.Direction) !== 'IN') return false;
    if (a.method && String(x.Method).toLowerCase() !== String(a.method).toLowerCase()) return false;
    if (a.staff && String(x.User).toLowerCase().indexOf(String(a.staff).toLowerCase()) < 0) return false;
    return true;
  }).sort(function (x, y) { return String(y.Date).localeCompare(String(x.Date)); });
  return { from: from, to: to, count: rows.length,
    total: r2_(rows.reduce(function (s, x) { return s + num_(x.Amount); }, 0)),
    payments: rows.slice(0, 200).map(function (x) { return { date: String(x.Date).slice(0, 16), type: x.Type, party: x.Party || '', amount: num_(x.Amount), method: x.Method, ref: x.Description || '' }; }) };
}
function botDebts_(type) {
  const s = aiSnapObj_();
  const rows = (s.customers || []).filter(function (c) { return num_(c.debt) > 0.009; })
    .sort(function (a, b) { return b.debt - a.debt; });
  return { type: type || 'daily', total: s.customerDebt.total, customers: rows.length,
    debtors: rows.slice(0, 40).map(function (c) { return { name: c.name, phone: c.phone, debt: c.debt }; }) };
}
function botTreasury_(a) {
  const from = normDate_(a.from, Utilities.formatDate(new Date(Date.now() - 29 * 86400000), CONFIG.TZ, 'yyyy-MM-dd'));
  const to = normDate_(a.to, today_());
  const rows = readAll_('Treasury').filter(function (x) { const d = d10_(x.Date); return x.Status !== 'Reversed' && d >= from && d <= to; });
  const byType = {}, byMethod = {};
  rows.forEach(function (x) {
    const dir = String(x.Direction) === 'IN' ? 1 : -1, amt = num_(x.Amount) * dir;
    byType[x.Type || 'OTHER'] = r2_(num_(byType[x.Type || 'OTHER']) + amt);
    const m = x.Method || 'Cash';
    byMethod[m] = r2_(num_(byMethod[m]) + amt);
  });
  const bal = treasuryBalances_();
  return { from: from, to: to, byType: byType, byMethod: byMethod, current: bal.byMethod, totalNow: bal.total };
}
/* ---------------- stock: alaabta ku hartay dukaan gaar ah (baqaar) ---------------- */
function botStock_(a) {
  a = a || {};
  const list = branchList_();
  const q = String(a.branch || a.query || '').trim();
  let br = null;
  if (q) {
    br = aiBranchFind_(q, list);
    if (!br) {
      const s = aiNorm_(q);
      br = list.find(function (b) {
        const n = aiNorm_(b.Name);
        return n && (n.indexOf(s) > -1 || s.indexOf(n) > -1 || aiSync_(b.Name).indexOf(aiSync_(q)) > -1);
      }) || null;
    }
    if (!br) return { error: 'Dukaan lama helin: ' + q + '. Dukaamada: ' + list.map(function (b) { return b.Name; }).join(', ') };
  }
  const bid = br ? String(br.ID) : activeBranch_();
  const bname = br ? br.Name : branchName_(bid);
  const date = normDate_(a.date, daysAgo_(1));
  const rep = botDayReport_(date);
  const sb = (rep.sales.branches || []).find(function (x) { return x.branch === bname; }) || { items: [], invoices: 0, total: 0, paid: 0, debt: 0 };
  const lb = (rep.loads.branches || []).find(function (x) { return x.branch === bname; }) || { items: [] };
  const all = readAll_('Products').filter(function (p) { return String(p.Status || 'Active') !== 'Inactive'; });
  const rows = all.map(function (p) {
    const pr = pricedProduct_(p, bid) || p;
    const st = r2_(stockAt_(p.ID, bid));
    const price = num_(pr.SellPrice);
    return { id: p.ID, name: p.Name, unit: p.Unit || '', stock: st, min: num_(p.MinStock),
      sellPrice: price, value: r2_(st * price),
      factor: num_(p.Factor) || 1, purchaseUnit: p.PurchaseUnit || '',
      midUnit: p.MidUnit || '', midFactor: num_(p.MidFactor) || 0,
      packPrice: num_(pr.PackPrice) || 0, midPrice: num_(pr.MidPrice) || 0 };
  }).sort(function (x, y) { return String(x.name).localeCompare(String(y.name)); });
  const have = rows.filter(function (p) { return p.stock > 0; });
  return {
    branch: bname, date: date, currency: settingsMap_().currency || 'ETB', asOf: now_(),
    products: rows.length, inStock: have.length,
    totalValue: r2_(have.reduce(function (s, p) { return s + p.value; }, 0)),
    remaining: have.map(function (p) { return { product: p.name, qty: p.stock, unit: p.unit, sellPrice: p.sellPrice, value: p.value,
      factor: p.factor, purchaseUnit: p.purchaseUnit, midUnit: p.midUnit, midFactor: p.midFactor,
      packPrice: p.packPrice, midPrice: p.midPrice }; }),
    zeroStock: rows.filter(function (p) { return p.stock <= 0; }).map(function (p) { return p.name; }),
    sold: sb.items, soldInvoices: sb.invoices, soldTotal: r2_(sb.total),
    received: lb.items
  };
}
function botQuery_(a) {
  const map = {
    customers: 'Customers', sales: 'Sales', saleitems: 'SaleItems', products: 'Products', purchases: 'Purchases',
    purchaseitems: 'PurchaseItems', transfers: 'Transfers', transferitems: 'TransferItems', treasury: 'Treasury',
    customerledger: 'CustomerLedger', supplierledger: 'SupplierLedger', suppliers: 'Suppliers', stockmoves: 'StockMoves',
    productstock: 'ProductStock', productprices: 'ProductPrices', users: 'Users',
    branches: 'Branches', categories: 'Categories', settings: 'Settings'
  };
  const name = map[String(a.sheet || '').toLowerCase()];
  if (!name) return { error: 'Sheet lama yaqaan: ' + (a.sheet || '') + '. Isticmaal: ' + Object.keys(map).join(', ') };
  let rows = readAll_(name);
  if (a.field && a.equals !== undefined && a.equals !== '') {
    rows = rows.filter(function (r) { return String(r[a.field]) === String(a.equals); });
  }
  if (a.from || a.to) {
    const from = normDate_(a.from, '0000'), to = normDate_(a.to, '9999');
    rows = rows.filter(function (r) { const d = d10_(r.Date || r.CreatedAt); return d >= from && d <= to; });
  }
  if (a.contains) {
    const q = String(a.contains).toLowerCase();
    rows = rows.filter(function (r) { return JSON.stringify(r).toLowerCase().indexOf(q) > -1; });
  }
  const limit = Math.min(Math.max(num_(a.limit) || 50, 1), 300);
  return { sheet: name, rows: Math.min(rows.length, limit), total: rows.length, data: rows.slice(-limit) };
}
function botReceipt_(a) {
  a = a || {};
  const found = botCustomerDetail_(a.query, a.id);
  if (found.error) return found;
  const c = found.customer;
  const sales = readAll_('Sales').filter(function (s) { return String(s.CustomerId) === String(c.id) && s.Status !== 'Void'; })
    .sort(function (x, y) { return String(y.Date).localeCompare(String(x.Date)); });
  let s = null;
  if (a.receipt) s = readAll_('Sales').find(function (x) { return String(x.Invoice) === String(a.receipt); }) || null;
  if (!s) s = sales[0] || null;
  if (!s) return { error: 'Macmiilkan invoice ma laha: ' + c.name };
  const cust = findById_('Customers', c.id) || null;
  return {
    customer: { Name: c.name, Phone: String((cust && cust.Phone) || c.phone || ''), Due: c.debt },
    payment: { Receipt: s.Invoice, Amount: num_(s.Paid) || num_(s.Total), Method: s.Method || 'Cash',
      Date: d10_(s.Date), Time: String(s.Date).slice(11, 16), Staff: sellerNames_()[String(s.Seller)] || s.Seller || '' }
  };
}
/* ================= PDF ENGINE (Helvetica / Courier, A4, bogag badan) ================= */
// ==PDF-ENGINE-START==
function pdfAscii_(s) {
  return String(s == null ? '' : s)
    .replace(/[\u2014\u2013\u2012]/g, '-')
    .replace(/[\u00b7\u2022\u25cf\u00a0]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\u2026/g, '...')
    .replace(/[^\x20-\x7E]/g, '?');
}
function pdfEscape_(s) { return pdfAscii_(s).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)'); }
function pdfPad_(s, n) { s = pdfAscii_(s); if (s.length >= n) return s.slice(0, n - 1) + ' '; return s + new Array(n - s.length + 1).join(' '); }
function pdfRight_(s, n) { s = pdfAscii_(s); if (s.length >= n) return s.slice(0, n); return new Array(n - s.length + 1).join(' ') + s; }
function pdfWrap_(t, max) {
  const words = String(t == null ? '' : t).split(/\s+/), out = [];
  let line = '';
  words.forEach(function (w) {
    if (!line) line = w;
    else if ((line + ' ' + w).length <= max) line += ' ' + w;
    else { out.push(line); line = w; }
  });
  if (line) out.push(line);
  return out.length ? out : [''];
}
function pdfBytes_(pages, name) {
  const W = BOT.PAGE_W, H = BOT.PAGE_H;
  const objs = [];
  objs[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  objs[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
  objs[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';
  objs[5] = '<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>';
  const kids = [];
  pages.forEach(function (pg) {
    let y = H - 48;
    const parts = [];
    (pg.lines || []).forEach(function (L) {
      const size = L.size || 9.5;
      const gap = L.gap || (size + 4);
      if (y < 40) return;
      parts.push('BT /' + (L.font || 'F1') + ' ' + size + ' Tf ' + (36 + (L.indent || 0)) + ' ' + r2_(y) + ' Td (' + pdfEscape_(L.t) + ') Tj ET');
      y -= gap;
    });
    const stream = parts.join('\n');
    objs.push('<< /Length ' + stream.length + ' >>\nstream\n' + stream + '\nendstream');
    const cNum = objs.length - 1;
    objs.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + W + ' ' + H + '] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >> >> /Contents ' + cNum + ' 0 R >>');
    kids.push(objs.length - 1);
  });
  objs[2] = '<< /Type /Pages /Kids [' + kids.map(function (n) { return n + ' 0 R'; }).join(' ') + '] /Count ' + kids.length + ' >>';
  let out = '%PDF-1.4\n';
  const off = [];
  for (let i = 1; i < objs.length; i++) { off[i] = out.length; out += i + ' 0 obj\n' + objs[i] + '\nendobj\n'; }
  const xref = out.length;
  let x = 'xref\n0 ' + objs.length + '\n0000000000 65535 f \n';
  for (let i = 1; i < objs.length; i++) x += ('0000000000' + off[i]).slice(-10) + ' 00000 n \n';
  out += x + 'trailer << /Size ' + objs.length + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF';
  const bytes = [];
  for (let i = 0; i < out.length; i++) bytes.push(out.charCodeAt(i) & 0xff);
  return Utilities.newBlob(bytes, 'application/pdf', name || 'dukaan.pdf');
}
/** spec = { title, subtitle, fileName, blocks: [{ h, note, head:[..], rows:[[..]], foot:[..] }] } */
function pdfDoc_(spec) {
  const st = settingsMap_();
  const shop = st.shopName || 'Dukaan Pro';
  const body = [];
  const line = function (t, o) { body.push(Object.assign({ t: t }, o || {})); };
  const rule = '--------------------------------------------------------------------------------------------------------------------';
  (spec.blocks || []).forEach(function (b, bi) {
    if (bi) line('', { gap: 6 });
    if (b.h) {
      line(b.h, { size: 11.5, font: 'F2', gap: 17 });
      line(rule, { size: 7.5, font: 'F3', gap: 13 });
    }
    if (b.note) pdfWrap_(b.note, 100).forEach(function (l) { line(l, { size: 8.5, font: 'F1' }); });
    if (b.head && b.rows && b.rows.length) {
      line(b.head.join(''), { size: 8.5, font: 'F2', gap: 13 });
      b.rows.forEach(function (r) { line(String(r.join('')), { size: 8.6, font: 'F3', gap: 12 }); });
    } else if (b.rows) {
      b.rows.forEach(function (r) {
        (Array.isArray(r) ? r : [r]).forEach(function (t) {
          pdfWrap_(t, 100).forEach(function (l) { line(l, { size: 9, font: 'F1' }); });
        });
      });
    }
    (b.foot || []).forEach(function (t) {
      pdfWrap_(t, 100).forEach(function (l) { line(l, { size: 9, font: 'F2' }); });
    });
  });
  if (!body.length) line('(xog ma jirto)', { size: 9 });
  const perPage = BOT.MAX_LINES - 7;
  const total = Math.max(1, Math.ceil(body.length / perPage));
  const pages = [];
  for (let i = 0; i < total; i++) {
    const lines = [];
    lines.push({ t: shop.toUpperCase(), size: 14, font: 'F2' });
    lines.push({ t: String(spec.title || ''), size: 11.5, font: 'F2' });
    if (spec.subtitle) lines.push({ t: spec.subtitle, size: 9, font: 'F1' });
    lines.push({ t: 'Taariikh: ' + now_() + '   ·   Bog ' + (i + 1) + '/' + total, size: 8, font: 'F1' });
    lines.push({ t: rule, size: 7.5, font: 'F3', gap: 14 });
    body.slice(i * perPage, (i + 1) * perPage).forEach(function (L) { lines.push(L); });
    pages.push({ lines: lines });
  }
  return pdfBytes_(pages, spec.fileName || 'dukaan.pdf');
}
// ==PDF-ENGINE-END==

/* ---------------- PDF: invoice / maalin / rar / deyn / bixin / qasnad ---------------- */
function pdfResult_(blob, text) {
  return { name: blob.getName(), b64: Utilities.base64Encode(blob.getBytes()), text: text || '' };
}
/** PDF blob → JPEG image (Google Drive thumbnail). null haddii uusan shaqayn. */
function pdfToJpeg_(pdfBlob) {
  try {
    const file = DriveApp.createFile(pdfBlob);
    Utilities.sleep(3000);
    const thumbnailUrl = file.getThumbnailUrl();
    if (!thumbnailUrl) { file.setTrashed(true); return null; }
    const largeUrl = thumbnailUrl.replace(/=s\d+/, '=s1600');
    const response = UrlFetchApp.fetch(largeUrl, { muteHttpExceptions: true });
    if (response.getResponseCode() !== 200) { file.setTrashed(true); return null; }
    const imageBlob = response.getBlob().setContentType('image/jpeg');
    file.setTrashed(true);
    return imageBlob;
  } catch (e) {
    console.error('pdfToJpeg_ error:', e.message);
    return null;
  }
}
function pdfInvoice_(invoice) {
  const st = settingsMap_();
  const want = String(invoice || '').trim().toLowerCase().replace(/^inv/, '');
  const s = readAll_('Sales').find(function (x) {
    const inv = String(x.Invoice || '').toLowerCase();
    return inv === String(invoice || '').trim().toLowerCase() || (want.length >= 4 && inv.replace(/^inv/, '') === want);
  });
  if (!s) return { error: 'Invoice lama helin: ' + (invoice || '') };
  const items = readAll_('SaleItems').filter(function (i) { return i.SaleId === s.ID; });
  const W = [40, 12, 14, 16];
  const r = pdfResult_(pdfDoc_({
    title: 'Rasiid / Invoice', subtitle: (st.shopName || '') + (st.shopPhone ? ' · Tel: ' + st.shopPhone : ''),
    fileName: 'Invoice-' + s.Invoice + '.pdf',
    blocks: [
      { h: 'INVOICE ' + s.Invoice, rows: [
        ['Macmiil : ' + (s.CustomerName || 'Walk-in')],
        ['Dukaan  : ' + branchName_(rowBranch_(s))],
        ['Taariikh: ' + String(s.Date).slice(0, 16) + '   ·   Hab: ' + (s.Method || 'Cash') + (s.Status === 'Void' ? '   ·   *** VOID ***' : '')]
      ] },
      { head: [pdfPad_('Alaab', W[0]), pdfPad_('Qty', W[1]), pdfPad_('Qiimo', W[2]), pdfRight_('Wadar', W[3])],
        rows: items.map(function (i) {
          return [pdfPad_(i.ProductName, W[0]), pdfPad_(num_(i.Qty) + ' ' + (i.Unit || ''), W[1]),
            pdfPad_(fmt_(i.Price), W[2]), pdfRight_(fmt_(i.Total), W[3])];
        }) },
      { rows: [
        ['Subtotal : ' + fmt_(s.Subtotal)],
        ['Discount : ' + fmt_(s.Discount)],
        ['WADARTA  : ' + fmt_(s.Total) + ' ' + (st.currency || 'ETB')],
        ['La bixiyay: ' + fmt_(s.Paid)],
        ['Deyn     : ' + fmt_(s.Debt)]
      ], foot: [st.receiptFooter || 'Mahadsanid!'] }
    ]
  }), 'Invoice ' + s.Invoice);
  const jpegBlob = pdfToJpeg_(Utilities.newBlob(Utilities.base64Decode(r.b64), 'application/pdf', r.name));
  if (jpegBlob) { r.jpeg = Utilities.base64Encode(jpegBlob.getBytes()); r.jpegName = 'Invoice-' + s.Invoice + '.jpg'; }
  return r;
}
function pdfQty_(n) { return fmt_(n).replace(/\.00$/, ''); }
function pdfDay_(date, what) {
  const st = settingsMap_(), cur = st.currency || 'ETB';
  const rep = botDayReport_(date);
  const blocks = [];
  if (what !== 'loads') {
    const s = rep.sales;
    const rows = s.branches.map(function (b) {
      return [pdfPad_(b.branch, 22), pdfPad_('Inv ' + b.invoices, 9), pdfRight_(fmt_(b.total), 13), pdfRight_(fmt_(b.paid), 13), pdfRight_(fmt_(b.debt), 12)];
    });
    blocks.push({
      h: 'IIBKA — ' + rep.date,
      head: [pdfPad_('Dukaan', 22), pdfPad_('Invoice', 9), pdfRight_('Wadarta', 13), pdfRight_('La bixiyay', 13), pdfRight_('Deyn', 12)],
      rows: rows.length ? rows : [['(iib ma dhicin)']],
      foot: ['WADARTA GUUD: ' + s.invoices + ' invoice · ' + fmt_(s.total) + ' ' + cur + ' · la bixiyay ' + fmt_(s.paid) + ' · deyn ' + fmt_(s.debt)]
    });
    s.branches.forEach(function (b) {
      if (!b.items.length) return;
      blocks.push({
        h: b.branch + ' — alaabta la iibiyay',
        rows: b.items.map(function (i) { return [pdfPad_(i.product, 34) + pdfRight_(pdfQty_(i.qty), 8) + ' ' + pdfPad_(i.unit || '', 8) + pdfRight_(fmt_(i.total), 14)]; })
      });
    });
  }
  if (what !== 'sales') {
    const L = rep.loads;
    const trows = L.totals.map(function (t) { return [pdfPad_(t.product, 40) + pdfRight_(pdfQty_(t.qty), 8) + ' ' + (t.unit || '')]; });
    blocks.push({
      h: 'RARADA / ALAABTA SOO GASHAY — ' + rep.date,
      note: 'Waa alaabta dukaamada soo gashay maalintaas: iibsiga alaab-keenayaasha iyo raridda ka timid Main House.',
      rows: trows.length ? trows : [['(alaab ma soo gelin)']],
      foot: ['WADARTA (dukaan kasta lagu daray): ' + L.totals.length + ' nooc']
    });
    L.branches.forEach(function (b) {
      blocks.push({
        h: b.branch,
        rows: b.items.map(function (i) { return [pdfPad_(i.product, 34) + pdfRight_(pdfQty_(i.qty), 8) + ' ' + pdfPad_(i.unit || '', 8) + '  (' + (i.from || '') + ')']; })
      });
    });
  }
  const nm = what === 'loads' ? 'Rarada' : what === 'sales' ? 'Iibka' : 'Warbixinta';
  const txt = (what === 'loads' ? 'Rarada' : 'Iibka') + ' ' + rep.date +
    (what !== 'loads' ? ' · ' + rep.sales.invoices + ' invoice · ' + fmt_(rep.sales.total) + ' ' + cur : '') +
    (what !== 'sales' ? ' · rar ' + rep.loads.count + (rep.loads.totals.length ? ' : ' + rep.loads.totals.slice(0, 6).map(function (t) { return t.product + ' ' + fmt_(t.qty) + ' ' + t.unit; }).join(' · ') : '') : '');
  return pdfResult_(pdfDoc_({
    title: what === 'loads' ? 'Rarada & alaabta soo gashay' : what === 'sales' ? 'Iibka maalinta' : 'Warbixinta maalinta',
    subtitle: (st.shopName || 'Dukaan Pro') + ' · dhammaan dukaamada', blocks: blocks,
    fileName: 'Dukaan-' + nm + '-' + rep.date + '.pdf'
  }), txt);
}
function pdfStock_(a) {
  const st = settingsMap_(), cur = st.currency || 'ETB';
  const s = botStock_(a);
  if (s.error) return s;
  const W = [32, 8, 8, 12, 14];
  let totalWadar = 0;
  const rows = s.remaining.map(function (p) {
    const f = num_(p.factor) || 1;
    const pu = String(p.purchaseUnit || '').trim();
    const mu = String(p.midUnit || '').trim();
    const mf = num_(p.midFactor) || 0;
    let qty = p.qty, unit = p.unit || '', price = p.sellPrice;
    // kg/base → Haaf (purchase unit) haddii Factor > 1
    if (f > 1 && pu) {
      qty = r4_(p.qty / f);
      unit = pu;
      price = num_(p.packPrice) > 0 ? num_(p.packPrice) : r2_(p.sellPrice * f);
    } else if (mf > 0 && mu) {
      // Niic (mid unit) haddii uu jiro
      qty = r4_(p.qty / mf);
      unit = mu;
      price = num_(p.midPrice) > 0 ? num_(p.midPrice) : r2_(p.sellPrice * mf);
    }
    // Hubi in Qiimo × Qty = Wadar (qiimaha wax walbo meeshooda ku aadaan)
    if (num_(qty) > 0 && num_(p.value) > 0) price = r2_(num_(p.value) / num_(qty));
    const wadar = r2_(num_(qty) * num_(price));
    totalWadar = r2_(totalWadar + wadar);
    return [pdfPad_(p.product, W[0]), pdfRight_(pdfQty_(qty), W[1]), pdfPad_(unit, W[2]),
      pdfRight_(fmt_(price), W[3]), pdfRight_(fmt_(wadar), W[4])];
  });
  const sold = (s.sold || []).map(function (i) {
    const price = num_(i.qty) > 0 ? r2_(num_(i.total) / num_(i.qty)) : 0;
    return [pdfPad_(i.product, 32) + pdfRight_(pdfQty_(i.qty), 8) + ' ' + pdfPad_(i.unit || '', 8) + pdfRight_(fmt_(price), 12) + pdfRight_(fmt_(i.total), 14)];
  });
  const recv = (s.received || []).map(function (i) { return [pdfPad_(i.product, 32) + pdfRight_(pdfQty_(i.qty), 8) + ' ' + pdfPad_(i.unit || '', 8) + '  (' + (i.from || '') + ')']; });
  return pdfResult_(pdfDoc_({
    title: 'Alaabta ku hartay baqaarka — ' + s.branch,
    subtitle: (st.shopName || '') + ' · xisaabta ' + s.asOf,
    fileName: 'Baqaar-' + String(s.branch).replace(/[^A-Za-z0-9]+/g, '-') + '-' + s.date + '.pdf',
    blocks: [
      { h: 'ALAABTA HARTAY (' + s.branch + ')',
        head: [pdfPad_('Alaab', W[0]), pdfRight_('Qty', W[1]), pdfPad_('Unit', W[2]), pdfRight_('Qiimo', W[3]), pdfRight_('Wadar', W[4])],
        rows: rows.length ? rows : [['(baqaarku waa madhan yahay)']],
        foot: ['WADARTA QIIMAHA: ' + fmt_(totalWadar) + ' ' + cur + ' · ' + s.inStock + ' nooc oo haray · ' + s.products + ' nooc oo diiwaangashan'] },
      { h: 'WAXA LAGA IIBIYAY ' + s.date,
        note: 'Alaabta dukaankan laga iibiyay maalintaas (invoice ' + s.soldInvoices + ' · ' + fmt_(s.soldTotal) + ' ' + cur + ').',
        rows: sold.length ? sold : [['(iib ma dhicin)']] },
      { h: 'WAXA SOO GALAY ' + s.date,
        note: 'Iibsiga alaab-keenayaasha iyo raridda ka timid Main House.',
        rows: recv.length ? recv : [['(alaab ma soo gelin)']] }
    ]
  }), 'Baqaarka ' + s.branch + ' · ' + s.inStock + ' nooc, ' + fmt_(s.totalValue) + ' ' + cur);
}
function pdfDebtors_() {
  const st = settingsMap_(), cur = st.currency || 'ETB';
  const s = aiSnapObj_();
  const rows = (s.customers || []).filter(function (c) { return num_(c.debt) > 0.009; }).sort(function (a, b) { return b.debt - a.debt; });
  return pdfResult_(pdfDoc_({
    title: 'Deynta macaamiisha', subtitle: (st.shopName || '') + ' · ' + today_(),
    fileName: 'Deynta-' + today_() + '.pdf',
    blocks: [{
      head: [pdfPad_('Macmiil', 40), pdfPad_('Telefoon', 16), pdfRight_('Deyn', 14)],
      rows: rows.length ? rows.map(function (c) { return [pdfPad_(c.name, 40), pdfPad_(c.phone || '-', 16), pdfRight_(fmt_(c.debt), 14)]; }) : [['(deyn ma jiro)']],
      foot: ['WADARTA DEYNTA: ' + fmt_(s.customerDebt.total) + ' ' + cur + ' · ' + rows.length + ' macmiil']
    }]
  }), 'Deynta guud ' + fmt_(s.customerDebt.total) + ' ' + cur);
}
function pdfPayments_(from, to) {
  const st = settingsMap_(), cur = st.currency || 'ETB';
  const p = botPayments_({ from: from, to: to });
  return pdfResult_(pdfDoc_({
    title: 'Lacag-bixinta la helay', subtitle: p.from + ' -> ' + p.to,
    fileName: 'Lacag-bixin-' + p.from + '_' + p.to + '.pdf',
    blocks: [{
      head: [pdfPad_('Taariikh', 17), pdfPad_('Nooc', 14), pdfPad_('Qof', 24), pdfPad_('Hab', 10), pdfRight_('Lacag', 12)],
      rows: p.payments.length ? p.payments.map(function (x) { return [pdfPad_(x.date, 17), pdfPad_(x.type, 14), pdfPad_(x.party, 24), pdfPad_(x.method, 10), pdfRight_(fmt_(x.amount), 12)]; }) : [['(lacag ma soo xirmo)']],
      foot: ['WADARTA: ' + fmt_(p.total) + ' ' + cur + ' · ' + p.count + ' xariiq']
    }]
  }), 'Lacag-bixinta ' + fmt_(p.total) + ' ' + cur);
}
function pdfTreasury_(from, to) {
  const st = settingsMap_(), cur = st.currency || 'ETB';
  const t = botTreasury_({ from: from, to: to });
  const rows = Object.keys(t.byType).map(function (k) { return [pdfPad_(k, 30) + pdfRight_(fmt_(t.byType[k]), 16)]; });
  const cash = Object.keys(t.current || {}).map(function (k) { return [pdfPad_(k, 30) + pdfRight_(fmt_(t.current[k]), 16)]; });
  const durTotal = Object.keys(t.byType).reduce(function (a, k) { return a + num_(t.byType[k]); }, 0);
  return pdfResult_(pdfDoc_({
    title: 'Qasnadda', subtitle: t.from + ' -> ' + t.to + ' · ' + cur,
    fileName: 'Qasnad-' + t.from + '_' + t.to + '.pdf',
    blocks: [
      { h: 'Dhaqdhaqaaqa muddada', rows: rows.length ? rows : [['(wax ma dhaqaaqin)']], foot: ['WADARTA: ' + fmt_(durTotal) + ' ' + cur] },
      { h: 'Hadda qasnadda ku jirta', rows: cash.length ? cash : [['0.00']], foot: ['WADARTA: ' + fmt_(t.totalNow) + ' ' + cur] }
    ]
  }), 'Qasnadda ' + fmt_(t.totalNow) + ' ' + cur);
}
function pdfMonthly_() {
  const st = settingsMap_(), cur = st.currency || 'ETB';
  const s = aiSnapObj_();
  const rows = (s.branchesToday || []).map(function (b) {
    return [pdfPad_(b.branch, 22), pdfPad_('Inv ' + b.invoices, 9), pdfRight_(fmt_(b.total), 13), pdfRight_(fmt_(b.paid), 13), pdfRight_(fmt_(b.debt), 12)];
  });
  return pdfResult_(pdfDoc_({
    title: 'Soo-koobka 30 maalmood', subtitle: (st.shopName || '') + ' · ' + today_(),
    fileName: 'Soo-koob-30-maalmood-' + today_() + '.pdf',
    blocks: [
      { h: 'Bishan (30 maalmood)', rows: [
        ['Invoice   : ' + s.month.invoices],
        ['Wadarta   : ' + fmt_(s.month.total) + ' ' + cur],
        ['La bixiyay: ' + fmt_(s.month.paid) + ' ' + cur],
        ['Deyn      : ' + fmt_(s.month.debt) + ' ' + cur]
      ].concat(s.month.profit !== undefined ? [["Faa'iido  : " + fmt_(s.month.profit) + ' ' + cur]] : []) },
      { h: 'Maanta dukaan kasta', head: [pdfPad_('Dukaan', 22), pdfPad_('Invoice', 9), pdfRight_('Wadarta', 13), pdfRight_('La bixiyay', 13), pdfRight_('Deyn', 12)],
        rows: rows.length ? rows : [['(maanta iib ma jiro)']] },
      { h: 'Deynta macaamiisha', rows: [['Wadarta deynta: ' + fmt_(s.customerDebt.total) + ' ' + cur + ' · ' + s.customerDebt.customers + ' macmiil']] }
    ]
  }), 'Bishan ' + fmt_(s.month.total) + ' ' + cur);
}
/** PDF qoraal ka (headline sax + jawaab nadiif ah) — text_to_pdf tool-ka. */
function pdfFromText_(title, text, subtitle) {
  const st = settingsMap_(), cur = st.currency || 'ETB';
  const body = [];
  const line = function (t, o) { body.push(Object.assign({ t: t }, o || {})); };
  const rule = '--------------------------------------------------------------------------------------------------------------------';
  if (title) line(String(title).toUpperCase(), { size: 14, font: 'F2', gap: 18 });
  if (subtitle) line(String(subtitle), { size: 9, font: 'F1', gap: 12 });
  line(rule, { size: 7.5, font: 'F3', gap: 14 });
  String(text || '').split(/\n/).forEach(function (ln) {
    const t = ln.trim();
    if (!t) { line('', { gap: 6 }); return; }
    // Headline detection: lines starting with # or ALL CAPS short lines
    if (/^#{1,3}\s+/.test(t)) {
      line(t.replace(/^#{1,3}\s+/, ''), { size: 12, font: 'F2', gap: 16 });
      return;
    }
    if (t.length <= 60 && t === t.toUpperCase() && /[A-Z]/.test(t)) {
      line(t, { size: 11.5, font: 'F2', gap: 16 });
      return;
    }
    // Bullets
    if (/^[-*•]\s+/.test(t)) {
      pdfWrap_(t.replace(/^[-*•]\s+/, ''), 96).forEach(function (l, i) { line((i === 0 ? '•  ' : '    ') + l, { size: 9, font: 'F1', gap: 12 }); });
      return;
    }
    pdfWrap_(t, 100).forEach(function (l) { line(l, { size: 9.5, font: 'F1', gap: 13 }); });
  });
  if (!body.length) line('(xog ma jirto)', { size: 9 });
  const perPage = BOT.MAX_LINES - 7;
  const total = Math.max(1, Math.ceil(body.length / perPage));
  const pages = [];
  for (let i = 0; i < total; i++) {
    const lines = [];
    lines.push({ t: (st.shopName || 'SAMAWADE').toUpperCase(), size: 14, font: 'F2' });
    lines.push({ t: String(title || 'Document'), size: 11.5, font: 'F2' });
    lines.push({ t: 'Taariikh: ' + now_() + '   ·   Bog ' + (i + 1) + '/' + total, size: 8, font: 'F1' });
    lines.push({ t: rule, size: 7.5, font: 'F3', gap: 14 });
    body.slice(i * perPage, (i + 1) * perPage).forEach(function (L) { lines.push(L); });
    pages.push({ lines: lines });
  }
  const blob = pdfBytes_(pages, (title || 'document').replace(/[^A-Za-z0-9]+/g, '-') + '.pdf');
  return pdfResult_(blob, (title || 'Document') + ' PDF');
}
/** PDF → Word (DOCX) via Google Drive conversion. */
function pdfToWord_(b64, name) {
  try {
    const blob = Utilities.newBlob(Utilities.base64Decode(b64), 'application/pdf', (name || 'document') + '.pdf');
    const file = DriveApp.createFile(blob);
    // Convert to Google Doc
    const converted = Drive.Files.copy({ title: (name || 'document'), mimeType: 'application/vnd.google-apps.document' }, file.getId(), { convert: true });
    // Export as DOCX
    const docx = DriveApp.getFileById(converted.id).getAs('application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    const b64x = Utilities.base64Encode(docx.getBytes());
    // cleanup
    try { DriveApp.getFileById(file.getId()).setTrashed(true); } catch (e) {}
    try { DriveApp.getFileById(converted.id).setTrashed(true); } catch (e) {}
    return { name: (name || 'document') + '.docx', b64: b64x, text: 'Word (DOCX) diyaar' };
  } catch (e) {
    console.error('pdfToWord_ error:', e.message);
    return { error: 'PDF→Word khaldan: ' + e.message };
  }
}
/** Word (DOCX) → PDF via Google Drive conversion. */
function wordToPdf_(b64, name) {
  try {
    const blob = Utilities.newBlob(Utilities.base64Decode(b64), 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', (name || 'document') + '.docx');
    const file = DriveApp.createFile(blob);
    const converted = Drive.Files.copy({ title: (name || 'document'), mimeType: 'application/pdf' }, file.getId(), { convert: true });
    const pdf = DriveApp.getFileById(converted.id).getAs('application/pdf');
    const b64p = Utilities.base64Encode(pdf.getBytes());
    try { DriveApp.getFileById(file.getId()).setTrashed(true); } catch (e) {}
    try { DriveApp.getFileById(converted.id).setTrashed(true); } catch (e) {}
    return { name: (name || 'document') + '.pdf', b64: b64p, text: 'PDF diyaar' };
  } catch (e) {
    console.error('wordToPdf_ error:', e.message);
    return { error: 'Word→PDF khaldan: ' + e.message };
  }
}
function botPdfTool_(a) {
  a = a || {};
  const kind = String(a.kind || 'closings').toLowerCase();
  const from = normDate_(a.from, daysAgo_(1));
  const to = normDate_(a.to, from);
  if (kind === 'text' || kind === 'text_to_pdf' || kind === 'prompt' || kind === 'prompt_to_pdf') return pdfFromText_(a.title || a.headline || 'Document', a.text || a.content || a.body || '', a.subtitle || '');
  if (kind === 'invoice' || kind === 'inv') return pdfInvoice_(a.invoice || a.ref || '');
  if (kind === 'debtors' || kind === 'deyn' || kind === 'debts') return pdfDebtors_();
  if (kind === 'payments' || kind === 'bixin') return pdfPayments_(from, to);
  if (kind === 'treasury' || kind === 'qasnad') return pdfTreasury_(from, to);
  if (kind === 'monthly' || kind === 'month') return pdfMonthly_();
  if (kind === 'loads' || kind === 'rar' || kind === 'stockin') return pdfDay_(from, 'loads');
  if (kind === 'stock' || kind === 'baqaar' || kind === 'inventory' || kind === 'haray') return pdfStock_({ branch: a.branch || a.query, date: from });
  if (kind === 'sales' || kind === 'iib' || kind === 'invoices') return pdfDay_(from, 'sales');
  return pdfDay_(from, 'day');
}
/** Tijaabo: editor-ka ka socodsii — PDF-ka Drive-ka ayuu gelinayaa oo link buu soo celinayaa. */
function testBotPdf() {
  const f = pdfDay_(daysAgo_(1), 'day');
  const file = DriveApp.createFile(Utilities.newBlob(Utilities.base64Decode(f.b64), 'application/pdf', f.name));
  Logger.log('PDF: ' + file.getUrl());
  Logger.log('Bot URL: ' + appUrl_());
  Logger.log('Bot secret: ' + botSecret_());
  return { url: file.getUrl(), name: f.name, secret: botSecret_(), bot: appUrl_() };
}

/* =========================================================================================
   DHAMAADKA QAYBTA BOT-KA
   ========================================================================================= */
/* ---------------- PDF intent (AI-ga gudaha app-ka + bot-ka) ---------------- */
function botPdfIntent_(q) {
  const raw = String(q || '');
  const t = ' ' + aiNorm_(raw) + ' ';
  if (!/(pdf|download|soo deji|dokument|document|warbixin|report|soo koob|summary)/.test(t)) return null;
  const date = botDateWord_(raw) || today_();
  if (/(invoice|rasiid|fatuira|fattura)/.test(t) && !/(xalay|shalay|rar|iibka|deyn|dukaan)/.test(t)) {
    const f = aiFindInvoice_(raw);
    if (f.length) return { kind: 'invoice', invoice: f[f.length - 1].invoice };
  }
  const load = /(rar|raray|rarka|rarid|soo gal|soogal|keenay|keentay|yimid|load|stock in|soo gashay)/.test(t);
  const sale = /(iib|sales|beec|dakhli|revenue)/.test(t);
  if (load && sale) return { kind: 'day', date: date };
  if (load) return { kind: 'loads', date: date };
  if (sale) return { kind: 'sales', date: date };
  return { kind: 'day', date: date };
}
/* ---------------- Actions-ka app-ka (PDF gudaha app-ka) ---------------- */
function pdfInvoiceAction_(p) {
  const f = pdfInvoice_((p && p.invoice) || '');
  if (f.error) throw err_('{0}', f.error);
  return { name: f.name, b64: f.b64 };
}
function pdfDayAction_(p) {
  p = p || {};
  const f = pdfDay_(normDate_(p.date, daysAgo_(1)), String(p.what || p.kind || 'day').toLowerCase());
  if (f.error) throw err_('{0}', f.error);
  return { name: f.name, b64: f.b64 };
}
