type Localized = { fa: string; en: string };

export interface ProductLink {
  label: Localized;
  /** Absolute URL for external links, or "#contact" to open the demo form on the page. */
  href: string;
  external?: boolean;
}

export interface ProductModule {
  title: Localized;
  body: Localized;
  points: Localized[];
  screen: { src: string; caption: Localized };
}

export interface ProductStep {
  title: Localized;
  body: Localized;
}

export interface ProductPlans {
  names: Localized[];
  rows: { label: Localized; values: (Localized | boolean)[] }[];
  note: Localized;
  link?: ProductLink;
}

export interface Product {
  slug: string;
  name: Localized;
  /** What the product is, in a few words; shown above the headline. */
  kind: Localized;
  headline: Localized;
  intro: Localized;
  /** One or two sentences for the home page row. */
  summary: Localized;
  audience: Localized[];
  /** Brand colours taken from the product's own code. */
  accent: string;
  accentInk: string;
  logo: string;
  hero: { src: string; alt: Localized };
  primary: ProductLink;
  secondary?: ProductLink;
  /** Subject line the contact form is pre-filled with on this page. */
  demoSubject: Localized;
  modules: ProductModule[];
  flow: { title: Localized; intro: Localized; steps: ProductStep[] };
  plans?: ProductPlans & { title: Localized; intro: Localized };
  pricing?: { title: Localized; intro: Localized; items: Localized[] };
  roadmap: { title: Localized; intro: Localized; items: Localized[] };
  gallery: { src: string; caption: Localized }[];
  stack: string[];
}

const yes = true;
const no = false;

export const products: Product[] = [
  {
    slug: "panjeh",
    name: { fa: "پنجه", en: "Panjeh" },
    kind: {
      fa: "نرم‌افزار ابری کلینیک و بیمارستان دامپزشکی",
      en: "Cloud software for veterinary clinics and hospitals",
    },
    headline: {
      fa: "نوبت، پرونده، بستری و صورت‌حساب کلینیک، در یک پنل",
      en: "Appointments, records, inpatient care and billing in one panel",
    },
    intro: {
      fa: "پنجه را برای کلینیک‌ها، بیمارستان‌های شبانه‌روزی و زنجیره‌های دامپزشکی ساختیم. از پذیرش و نوبت تا ویزیت، آزمایش، جراحی، بستری و صندوق، همه در یک جاست و هر کلینیک پایگاه داده‌ی جدای خودش را دارد.",
      en: "We built Panjeh for veterinary clinics, 24-hour hospitals and multi-branch chains. Reception, appointments, visits, lab work, surgery, inpatient care and the till all live in one place, and every clinic gets its own separate database.",
    },
    summary: {
      fa: "نرم‌افزار ابری کلینیک دامپزشکی: نوبت‌دهی، پرونده‌ی بیمار، آزمایش و تصویربرداری، بستری و جراحی، صندوق و انبار، و کاتبی که یادداشت ویزیت را پیش‌نویس می‌کند.",
      en: "Cloud software for vet clinics: scheduling, patient records, lab and imaging, inpatient care and surgery, billing and stock, and a scribe that drafts the visit note.",
    },
    audience: [
      { fa: "کلینیک دامپزشکی", en: "Veterinary clinics" },
      { fa: "بیمارستان شبانه‌روزی", en: "24-hour hospitals" },
      { fa: "زنجیره‌ی چندشعبه", en: "Multi-branch chains" },
      { fa: "پانسیون و آرایش", en: "Boarding and grooming" },
    ],
    accent: "#0f766e",
    accentInk: "#ffffff",
    logo: "/images/products/panjeh/logo.svg",
    hero: {
      src: "/images/products/panjeh/today.jpg",
      alt: { fa: "صفحه‌ی امروز پنجه با نوبت‌ها و صندوق روز", en: "Panjeh's Today screen with appointments and the day's till" },
    },
    primary: {
      label: { fa: "درخواست دمو در سایت پنجه", en: "Request a demo on the Panjeh site" },
      href: "https://panjeh.karensa.ir/demo",
      external: true,
    },
    secondary: {
      label: { fa: "سایت پنجه", en: "Panjeh website" },
      href: "https://panjeh.karensa.ir/",
      external: true,
    },
    demoSubject: { fa: "درخواست دمو پنجه", en: "Panjeh demo request" },
    modules: [
      {
        title: { fa: "پذیرش و نوبت", en: "Front desk and scheduling" },
        body: {
          fa: "روز کلینیک از صفحه‌ی «امروز» شروع می‌شود: نوبت‌های روز، بیمارهای در انتظار و وضعیت صندوق. تقویم با کشیدن و رها کردن جابه‌جا می‌شود و یادآور واکسن و ویزیت بعدی با پیامک به صاحب پت می‌رسد.",
          en: "The clinic's day starts on the Today screen: the day's appointments, patients waiting and the state of the till. The calendar works with drag and drop, and vaccine and follow-up reminders go out to owners by SMS.",
        },
        points: [
          { fa: "تقویم پزشک‌ها با کشیدن و رها کردن", en: "A drag-and-drop calendar per vet" },
          { fa: "پرونده‌ی مالک و پت با هشدارها و نمودار وزن", en: "Owner and patient records with alerts and a weight chart" },
          { fa: "یادآور پیامکی با پنل کاوه‌نگار", en: "SMS reminders through Kavenegar" },
        ],
        screen: {
          src: "/images/products/panjeh/calendar.jpg",
          caption: { fa: "تقویم روزانه‌ی پزشک‌ها", en: "The vets' daily calendar" },
        },
      },
      {
        title: { fa: "کار بالینی", en: "Clinical work" },
        body: {
          fa: "پزشک ویزیت را با یادداشت SOAP، علائم حیاتی و قالب‌های آماده ثبت می‌کند و نسخه را از بانک دارو می‌نویسد. جواب آزمایش کنار بازه‌ی مرجعش می‌نشیند و تصویر DICOM همان‌جا در مرورگر باز می‌شود.",
          en: "Vets record visits as SOAP notes with vitals and ready-made templates, and write prescriptions from the drug bank. Lab results sit next to their reference ranges, and DICOM images open right in the browser.",
        },
        points: [
          { fa: "ویزیت با یادداشت SOAP و علائم حیاتی", en: "Visits with SOAP notes and vitals" },
          { fa: "بانک دارو و نسخه", en: "Drug bank and prescriptions" },
          { fa: "آزمایشگاه با بازه‌ی مرجع", en: "Lab tests with reference ranges" },
          { fa: "نمایشگر DICOM در مرورگر", en: "An in-browser DICOM viewer" },
          { fa: "چارت دندان با شماره‌گذاری تریادان", en: "Dental charts in Triadan numbering" },
        ],
        screen: {
          src: "/images/products/panjeh/visit.jpg",
          caption: { fa: "ویزیت با یادداشت SOAP و علائم حیاتی", en: "A visit with SOAP notes and vitals" },
        },
      },
      {
        title: { fa: "بستری و جراحی", en: "Inpatient care and surgery" },
        body: {
          fa: "بخش‌ها و قفس‌ها، برنامه‌ی دارویی بیمار بستری و پایش بیهوشی حین جراحی در پنجه است. فرم رضایت جراحی هم از همین‌جا چاپ می‌شود.",
          en: "Wards and cages, the medication schedule of each inpatient and anesthesia monitoring during surgery are all in Panjeh. The surgical consent form prints from the same place.",
        },
        points: [
          { fa: "بخش، قفس و برنامه‌ی دارویی بستری", en: "Wards, cages and inpatient medication schedules" },
          { fa: "پایش بیهوشی و چاپ فرم رضایت", en: "Anesthesia monitoring and printed consent forms" },
        ],
        screen: {
          src: "/images/products/panjeh/surgery.jpg",
          caption: { fa: "پایش بیهوشی حین جراحی", en: "Anesthesia monitoring during surgery" },
        },
      },
      {
        title: { fa: "صندوق، انبار و گزارش", en: "Billing, stock and reports" },
        body: {
          fa: "پنجه صورت‌حساب را از خدمات و داروهای ثبت‌شده می‌سازد و به صندوق می‌فرستد. موجودی دارو و کالا را با شماره‌ی بچ و تاریخ انقضا نگه می‌دارد و گزارش‌هایش درآمد و پرفروش‌ترین خدمات را نشان می‌دهند.",
          en: "Panjeh builds invoices from the services and drugs already recorded and sends them to the till. It tracks drug and supply stock by batch and expiry date, and its reports show revenue and the best-selling services.",
        },
        points: [
          { fa: "صورت‌حساب ریالی و صندوق", en: "Invoices in rials and a cash register" },
          { fa: "انبار با بچ و تاریخ انقضا", en: "Stock with batches and expiry dates" },
          { fa: "پانسیون و آرایش", en: "Boarding and grooming" },
          { fa: "چند شعبه، کاربر و نقش", en: "Multiple branches, users and roles" },
        ],
        screen: {
          src: "/images/products/panjeh/reports.jpg",
          caption: { fa: "گزارش درآمد و ویزیت‌ها", en: "Revenue and visit reports" },
        },
      },
    ],
    flow: {
      title: { fa: "کاتب پنجه", en: "The Panjeh scribe" },
      intro: {
        fa: "شش کار هوش مصنوعی در پنجه ساخته‌ایم. همه پیش‌نویس می‌دهند و تصمیم آخر با پزشک است.",
        en: "We built six AI features into Panjeh. Each one produces a draft, and the vet makes the final call.",
      },
      steps: [
        {
          title: { fa: "متن ویزیت", en: "Visit transcript" },
          body: { fa: "گفت‌وگوی ویزیت را به متن تبدیل می‌کند.", en: "Turns the visit conversation into text." },
        },
        {
          title: { fa: "یادداشت SOAP", en: "SOAP note" },
          body: { fa: "از همان متن، پیش‌نویس یادداشت SOAP می‌سازد.", en: "Drafts the SOAP note from that transcript." },
        },
        {
          title: { fa: "خلاصه‌ی پرونده", en: "Record summary" },
          body: { fa: "سابقه‌ی بیمار را پیش از ویزیت در چند خط خلاصه می‌کند.", en: "Sums up the patient's history in a few lines before the visit." },
        },
        {
          title: { fa: "خواندن مدارک", en: "Reading documents" },
          body: { fa: "متن برگه‌ها و مدارک اسکن‌شده را استخراج می‌کند.", en: "Pulls the text out of scanned sheets and documents." },
        },
        {
          title: { fa: "تفسیر آزمایش", en: "Lab interpretation" },
          body: { fa: "برای جواب آزمایش، تفسیر پیشنهادی می‌نویسد.", en: "Suggests an interpretation for lab results." },
        },
        {
          title: { fa: "برگه‌ی ترخیص", en: "Discharge note" },
          body: { fa: "پیش‌نویس توضیحات ترخیص را برای صاحب پت آماده می‌کند.", en: "Prepares a draft discharge note for the owner." },
        },
      ],
    },
    plans: {
      title: { fa: "پلن‌ها", en: "Plans" },
      intro: {
        fa: "نوبت‌دهی، پرونده، ویزیت و صورت‌حساب در همه‌ی پلن‌ها هست. پلن‌ها در تعداد پزشک و ماژول‌های اضافه فرق دارند.",
        en: "Scheduling, records, visits and billing come with every plan. Plans differ in the number of vets and the extra modules.",
      },
      names: [
        { fa: "پایه", en: "Base" },
        { fa: "حرفه‌ای", en: "Pro" },
        { fa: "بیمارستان", en: "Hospital" },
      ],
      rows: [
        { label: { fa: "پزشک‌های شامل پلن", en: "Vets included" }, values: [{ fa: "۳", en: "3" }, { fa: "۱۰", en: "10" }, { fa: "نامحدود", en: "Unlimited" }] },
        { label: { fa: "نوبت، پرونده، ویزیت، صورت‌حساب", en: "Scheduling, records, visits, billing" }, values: [yes, yes, yes] },
        { label: { fa: "یادآور و پیامک", en: "Reminders and SMS" }, values: [yes, yes, yes] },
        { label: { fa: "انبار و داروخانه", en: "Stock and pharmacy" }, values: [no, yes, yes] },
        { label: { fa: "آزمایشگاه", en: "Lab" }, values: [no, yes, yes] },
        { label: { fa: "کاتب و دستیار هوشمند", en: "Scribe and AI assist" }, values: [no, yes, yes] },
        { label: { fa: "تصویربرداری، بستری، جراحی، دندان", en: "Imaging, inpatient, surgery, dental" }, values: [no, no, yes] },
        { label: { fa: "پانسیون", en: "Boarding" }, values: [no, no, yes] },
        { label: { fa: "چند شعبه", en: "Multiple branches" }, values: [no, no, yes] },
      ],
      note: {
        fa: "قیمت هر پلن به تعداد پزشک‌های اضافه و دوره‌ی ماهانه یا سالانه بستگی دارد و آن را بعد از تماس اعلام می‌کنیم.",
        en: "Each plan's price depends on extra vets and monthly or yearly billing, and we quote it after we talk.",
      },
      link: {
        label: { fa: "صفحه‌ی پلن‌ها در سایت پنجه", en: "Plans page on the Panjeh site" },
        href: "https://panjeh.karensa.ir/pricing",
        external: true,
      },
    },
    roadmap: {
      title: { fa: "در راه", en: "On the roadmap" },
      intro: {
        fa: "این‌ها هنوز در پنجه نیستند و در برنامه‌ی ساخت‌اند:",
        en: "These are not in Panjeh yet and are on the build plan:",
      },
      items: [
        { fa: "اپ و پورتال صاحبان پت", en: "An app and portal for pet owners" },
        { fa: "اتصال به سامانه‌ی مؤدیان", en: "Integration with the Moadian tax system" },
        { fa: "درگاه پرداخت آنلاین", en: "An online payment gateway" },
        { fa: "اتصال دستگاه‌های آزمایشگاه و PACS", en: "Lab-device and PACS connections" },
        { fa: "کار کامل بدون اینترنت", en: "Full offline mode" },
      ],
    },
    gallery: [
      { src: "/images/products/panjeh/patient.jpg", caption: { fa: "پرونده‌ی بیمار", en: "Patient record" } },
      { src: "/images/products/panjeh/lab.jpg", caption: { fa: "آزمایشگاه", en: "Lab" } },
      { src: "/images/products/panjeh/imaging.jpg", caption: { fa: "تصویربرداری", en: "Imaging" } },
      { src: "/images/products/panjeh/inpatient.jpg", caption: { fa: "بستری", en: "Inpatient ward" } },
      { src: "/images/products/panjeh/dental.jpg", caption: { fa: "چارت دندان", en: "Dental chart" } },
      { src: "/images/products/panjeh/invoice.jpg", caption: { fa: "صورت‌حساب", en: "Invoice" } },
      { src: "/images/products/panjeh/inventory.jpg", caption: { fa: "انبار", en: "Stock" } },
      { src: "/images/products/panjeh/boarding.jpg", caption: { fa: "پانسیون", en: "Boarding" } },
    ],
    stack: ["Laravel", "PostgreSQL", "NextJS", "Redis", "PWA"],
  },
  {
    slug: "magnetfood",
    name: { fa: "مگنت‌فود", en: "MagnetFood" },
    kind: {
      fa: "سفارش آنلاین و مدیریت کافه و رستوران",
      en: "Online ordering and management for cafes and restaurants",
    },
    headline: {
      fa: "سفارش آنلاین، صندوق و آشپزخانه‌ی کافه، با برند خود کافه",
      en: "Online ordering, the till and the kitchen, under the cafe's own brand",
    },
    intro: {
      fa: "مگنت‌فود را برای کافه‌ها و رستوران‌هایی ساختیم که هنوز با دفتر و پیام‌رسان یا یک صندوق قدیمی کار می‌کنند. مشتری از سایت خود کافه سفارش می‌دهد و پول را آنلاین می‌پردازد، سفارش همان لحظه روی صفحه‌ی آشپزخانه می‌نشیند و قبض فارسی از چاپگر بیرون می‌آید.",
      en: "We built MagnetFood for cafes and restaurants still running on a notebook, a messaging app or an old till. Customers order and pay on the cafe's own site, the order lands on the kitchen screen right away, and a Persian receipt comes out of the printer.",
    },
    summary: {
      fa: "سفارش آنلاین زیر برند خود کافه، صندوق و شیفت، صفحه‌ی آشپزخانه، چاپ قبض فارسی، نقشه‌ی سالن و باشگاه مشتریان.",
      en: "Online ordering under the cafe's own brand, a till with shifts, a kitchen display, Persian receipt printing, a floor plan and a customer club.",
    },
    audience: [
      { fa: "کافه", en: "Cafes" },
      { fa: "رستوران", en: "Restaurants" },
      { fa: "فست‌فود و بیرون‌بر", en: "Fast food and takeaway" },
    ],
    accent: "#811A31",
    accentInk: "#ffffff",
    logo: "/images/products/magnetfood/logo.svg",
    hero: {
      src: "/images/products/magnetfood/hero.jpg",
      alt: { fa: "پنل سفارش‌های کافه و منوی سفارش آنلاین روی گوشی مشتری", en: "The cafe's orders panel and the online ordering menu on a customer's phone" },
    },
    primary: {
      label: { fa: "درخواست دمو", en: "Request a demo" },
      href: "#contact",
    },
    demoSubject: { fa: "درخواست دمو مگنت‌فود", en: "MagnetFood demo request" },
    modules: [
      {
        title: { fa: "سفارش آنلاین با برند کافه", en: "Online ordering under your brand" },
        body: {
          fa: "سایت سفارش روی دامنه و با رنگ و لوگوی خود کافه بالا می‌آید. مشتری با کد پیامکی وارد می‌شود، از منو انتخاب می‌کند، با زرین‌پال می‌پردازد و آماده شدن سفارشش را با شمارش معکوس دنبال می‌کند. اگر کافه فقط منوی دیجیتال بخواهد، حالت «فقط منو» هم هست.",
          en: "The ordering site runs on the cafe's own domain, colours and logo. Customers sign in with an SMS code, pick from the menu, pay through Zarinpal and follow their order with a countdown. For cafes that only want a digital menu, there is a menu-only mode.",
        },
        points: [
          { fa: "ورود با کد پیامکی و نشانی‌های ذخیره‌شده", en: "SMS-code sign-in and saved addresses" },
          { fa: "پرداخت با زرین‌پال", en: "Payment through Zarinpal" },
          { fa: "پیگیری سفارش با شمارش معکوس", en: "Order tracking with a countdown" },
          { fa: "حالت فقط منو", en: "A menu-only mode" },
        ],
        screen: {
          src: "/images/products/magnetfood/mobile.jpg",
          caption: { fa: "منو و سبد خرید روی گوشی مشتری", en: "The menu and cart on a customer's phone" },
        },
      },
      {
        title: { fa: "صندوق و شیفت", en: "Till and shifts" },
        body: {
          fa: "صندوق‌دار سفارش حضوری و بیرون‌بر را در صندوق فروش ثبت می‌کند و سفارش‌های باز و میزها را از همان صفحه می‌بیند. هر صندوق شیفت خودش را دارد.",
          en: "Cashiers enter dine-in and takeaway orders at the point of sale and see open orders and tables from the same screen. Each register runs its own shifts.",
        },
        points: [
          { fa: "صندوق فروش برای حضوری و بیرون‌بر", en: "Point of sale for dine-in and takeaway" },
          { fa: "چند صندوق و شیفت", en: "Several registers and shifts" },
          { fa: "تخفیف روی سفارش", en: "Discounts on an order" },
        ],
        screen: {
          src: "/images/products/magnetfood/pos.jpg",
          caption: { fa: "صندوق فروش", en: "The point of sale" },
        },
      },
      {
        title: { fa: "سالن", en: "The floor" },
        body: {
          fa: "کافه چیدمان میزهایش را روی نقشه می‌کشد و صف انتظار، مهمان‌هایی را که میز خالی نیافته‌اند نگه می‌دارد. محدوده‌های ارسال هم برای سفارش‌های بیرون‌بر تعریف می‌شوند.",
          en: "The cafe draws its table layout on a floor plan, and the waitlist keeps track of guests waiting for a free table. Delivery zones are set up for takeaway orders.",
        },
        points: [
          { fa: "نقشه‌ی میزها", en: "A table map" },
          { fa: "صف انتظار", en: "A waitlist" },
          { fa: "محدوده‌های ارسال", en: "Delivery zones" },
        ],
        screen: {
          src: "/images/products/magnetfood/seating.jpg",
          caption: { fa: "نقشه‌ی سالن", en: "The floor plan" },
        },
      },
      {
        title: { fa: "مشتری و گزارش", en: "Customers and reports" },
        body: {
          fa: "باشگاه مشتریان امتیاز و سطح دارد و کیف پول و کارت هدیه هم کنارش است. حساب سازمانی برای شرکت‌ها فاکتور جدا می‌گیرد. گزارش‌ها فروش روزانه، وضعیت مالی، فروش هر محصول و زمان آماده‌سازی تا تحویل را نشان می‌دهند.",
          en: "The customer club has points and tiers, alongside a wallet and gift cards. Corporate accounts get their own invoices. Reports cover daily sales, finances, sales per product and the time from preparation to delivery.",
        },
        points: [
          { fa: "باشگاه مشتریان، کیف پول و کارت هدیه", en: "Customer club, wallet and gift cards" },
          { fa: "حساب سازمانی با فاکتور", en: "Corporate accounts with invoices" },
          { fa: "نظرسنجی و کمپین", en: "Feedback surveys and campaigns" },
          { fa: "گزارش فروش، مالی و زمان آماده‌سازی", en: "Sales, finance and preparation-time reports" },
        ],
        screen: {
          src: "/images/products/magnetfood/reports-daily.jpg",
          caption: { fa: "گزارش فروش روزانه", en: "The daily sales report" },
        },
      },
    ],
    flow: {
      title: { fa: "از سفارش تا تحویل", en: "From order to pickup" },
      intro: {
        fa: "یک سفارش آنلاین در مگنت‌فود این مسیر را می‌رود:",
        en: "An online order in MagnetFood goes through these stations:",
      },
      steps: [
        {
          title: { fa: "منو", en: "Menu" },
          body: { fa: "مشتری در سایت کافه سفارش می‌دهد.", en: "The customer orders on the cafe's site." },
        },
        {
          title: { fa: "پرداخت", en: "Payment" },
          body: { fa: "پول با زرین‌پال پرداخت می‌شود.", en: "Payment goes through Zarinpal." },
        },
        {
          title: { fa: "داشبورد", en: "Dashboard" },
          body: { fa: "سفارش همان لحظه در پنل کافه دیده می‌شود.", en: "The order shows up in the cafe's panel right away." },
        },
        {
          title: { fa: "آشپزخانه", en: "Kitchen" },
          body: { fa: "روی صفحه‌ی آشپزخانه می‌نشیند و قبض فارسی چاپ می‌شود.", en: "It lands on the kitchen display and a Persian receipt prints." },
        },
        {
          title: { fa: "تحویل", en: "Pickup" },
          body: { fa: "مشتری آماده شدن سفارش را با شمارش معکوس می‌بیند.", en: "The customer watches a countdown until it is ready." },
        },
      ],
    },
    pricing: {
      title: { fa: "قیمت", en: "Pricing" },
      intro: {
        fa: "مگنت‌فود فهرست قیمت عمومی ندارد. پلن را بر اساس ماژول‌ها می‌چینیم، از منوی دیجیتال تا صندوق، آشپزخانه و مدیریت سالن، و قیمت را بعد از دمو اعلام می‌کنیم. این‌ها روی قیمت اثر دارند:",
        en: "MagnetFood has no public price list. We put each plan together from modules, from a digital menu up to the till, the kitchen and floor management, and quote the price after a demo. These affect it:",
      },
      items: [
        { fa: "ماژول‌هایی که روشن می‌شوند", en: "Which modules are switched on" },
        { fa: "تعداد صندوق‌ها", en: "The number of registers" },
        { fa: "حجم پیامک", en: "SMS volume" },
        { fa: "سرور اختصاصی یا اشتراکی", en: "Dedicated or shared hosting" },
      ],
    },
    roadmap: {
      title: { fa: "در راه", en: "On the roadmap" },
      intro: {
        fa: "این‌ها هنوز در مگنت‌فود نیستند و در برنامه‌ی ساخت‌اند:",
        en: "These are not in MagnetFood yet and are on the build plan:",
      },
      items: [
        { fa: "انبار مواد اولیه و هشدار کمبود", en: "Raw-material stock and low-stock alerts" },
        { fa: "بهای تمام‌شده بر اساس دستور پخت", en: "Cost of goods based on recipes" },
      ],
    },
    gallery: [
      { src: "/images/products/magnetfood/kds.jpg", caption: { fa: "صفحه‌ی آشپزخانه: سفارش‌های جدید، در حال آماده‌سازی و آماده", en: "The kitchen display: new, in-progress and ready orders" } },
      { src: "/images/products/magnetfood/dashboard.jpg", caption: { fa: "داشبورد زنده", en: "The live dashboard" } },
      { src: "/images/products/magnetfood/reports-timing.jpg", caption: { fa: "زمان آماده‌سازی تا تحویل", en: "Preparation-to-delivery time" } },
      { src: "/images/products/magnetfood/loyalty.jpg", caption: { fa: "باشگاه مشتریان", en: "Customer club" } },
      { src: "/images/products/magnetfood/web-menu.jpg", caption: { fa: "منوی سفارش روی دسکتاپ", en: "The ordering menu on desktop" } },
    ],
    stack: ["Laravel", "NextJS", "MySQL", "Reverb", ".NET"],
  },
];

export function getProduct(slug: string): Product | undefined {
  return products.find((p) => p.slug === slug);
}
