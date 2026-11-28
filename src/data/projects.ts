type Localized = { fa: string; en: string };

export interface CaseStudySection {
  title: Localized;
  body: Localized;
}

export interface ProjectScreenshot {
  src: string;
  caption: Localized;
}

export interface Project {
  index: number;
  title: Localized;
  title_badge?: string;
  description: Localized;
  technologies: string[];
  image: string;
  link: string;
  /** Shown in the case study's details column, e.g. "Manufacturing ERP". */
  type?: Localized;
  /** Long-form sections under the overview on the case study page. */
  caseStudy?: CaseStudySection[];
  /** Product screens shown as a gallery on the case study page. */
  screenshots?: ProjectScreenshot[];
}

export interface YearProject {
  index: number;
  title: string;
  projects: Project[];
}

export const projectsData: YearProject[] = [
  {
    index: 100,
    title: "ongoing",
    projects: [
      {
        index: 10,
        title: {
          fa: "مهتاب",
          en: "Mahtab",
        },
        type: {
          fa: "ERP تولیدی",
          en: "Manufacturing ERP",
        },
        description: {
          fa: "مهتاب سامانه‌ی مدیریت تولید، استهلاک و قیمت تمام‌شده‌ی کارخانه‌ای است که تجهیزات مصرفی پزشکی می‌سازد. برنامه‌ریزی تولید، آمار روزانه‌ی خط، تعمیرات، کیفیت، هزینه‌ها و گزارش‌های مدیریت حالا در یک پنل فارسی کنار هم جمع شده‌اند و جای فایل‌های پراکنده‌ی Access و اکسل را گرفته‌اند.",
          en: "Mahtab is the production, depreciation and costing system of a medical consumables manufacturer. Production planning, daily line statistics, maintenance, quality, expenses and management reporting now share one Persian, right-to-left panel that replaced scattered Access databases and Excel sheets.",
        },
        caseStudy: [
          {
            title: { fa: "چالش", en: "The challenge" },
            body: {
              fa: "داده‌های کارخانه سال‌ها در چند فایل Access و اکسل جدا از هم نگه‌داری می‌شد و هر فایل کدگذاری خودش را داشت. یک قالب یا قطعه در فایل تولید یک کد داشت و در فایل قیمت کدی دیگر. قیمت تمام‌شده را فرمول‌های داخل Access حساب می‌کردند و برای هر گزارش مدیریتی باید عددهای چند فایل را کنار هم می‌گذاشتند.",
              en: "For years the factory's data lived in separate Access files and Excel sheets, each with its own coding. A mold or part had one code in the production file and another in the price file. Unit costs came from formulas inside Access, and every management report meant putting numbers from several files side by side.",
            },
          },
          {
            title: { fa: "چه ساختیم", en: "What we built" },
            body: {
              fa: "مهتاب را ماژول‌به‌ماژول و هم‌پای کار روزانه‌ی کارخانه ساختیم:\n• داده‌ی پایه: مواد، قطعه‌ها، محصولات، قالب‌ها، ماشین‌ها و پرسنل\n• تولید: درخواست و کارت تولید، ثبت روزانه‌ی آمار خط و مونتاژ، داشبورد OEE\n• تعمیرات و نگهداری: درخواست تعمیر، کارنامه‌ی هر ماشین و تقویم نگهداری\n• کیفیت: طرح آزمون، پارامترهای کنترلی و بازرسی\n• قیمت‌گذاری: موتوری که قیمت تمام‌شده را از شش جزء هزینه حساب می‌کند و منبع هر قیمت را نگه می‌دارد\n• هزینه‌ی واقعی، فاکتورهای امانی، بارنامه و ارسال، سمپلر و مشتریان\n• گزارش‌های مدیریت، و دستیار هوشمندی که از همه‌ی بخش‌ها جواب می‌دهد، با همان دسترسی‌هایی که خود کاربر دارد",
              en: "We built Mahtab module by module, alongside the factory's daily work:\n• Master data: materials, parts, products, molds, machines and personnel\n• Production: requests and production cards, daily line and assembly logs, an OEE dashboard\n• Maintenance: repair requests, a record card per machine and a maintenance calendar\n• Quality: test plans, control parameters and inspections\n• Costing: a unit-cost engine with six cost components that keeps the source of every price\n• Actual expenses, consignment invoices, shipping, samplers and customers\n• Management reports, plus an AI assistant that answers across every module with the user's own permissions",
            },
          },
          {
            title: { fa: "انتقال داده", en: "Data migration" },
            body: {
              fa: "داده‌های قدیمی را اول دست‌نخورده به لایه‌ای جدا منتقل کردیم. بعد با قاعده‌هایی که هر بار می‌شود دوباره اجرایشان کرد، آن‌ها را به داده‌ی اصلی تبدیل کردیم. هر قاعده گزارش خودش را دارد: چند ردیف خواند، چند ردیف نوشت و کدام ردیف‌ها را به چه دلیل کنار گذاشت. پیش از جابه‌جایی نهایی، موتور قیمت‌گذاری تازه را موازی با Access اجرا کردیم و نتیجه‌ی هر محصول را با Access سنجیدیم تا هر اختلافی پیش از رفتن روی سیستم جدید روشن شود.",
              en: "Legacy data was first copied untouched into a separate layer, then turned into master data by rules that can be re-run at any time. Each rule reports what it read, wrote and skipped, and why. Before cutover we ran the new costing engine in parallel with Access and compared the results product by product, so every difference was explained before the factory switched over.",
            },
          },
          {
            title: { fa: "نتیجه", en: "Outcome" },
            body: {
              fa: "حالا برنامه‌ریزی، خط تولید، تعمیرات، کیفیت و حسابداری روی یک داده‌ی مشترک کار می‌کنند و هر کدام فقط بخش‌هایی را می‌بینند که نقششان اجازه می‌دهد. مدیران هم گزارش تولید، توقف‌ها، ضایعات و قیمت تمام‌شده را هر وقت بخواهند، کنار عددهای دوره‌ی قبل می‌بینند. کل پنل راست‌به‌چپ طراحی شده و تاریخ‌ها شمسی است.",
              en: "Planning, the production floor, maintenance, quality and accounting now work on one shared dataset, and each sees only the sections its role allows. Managers open production, downtime, scrap and unit-cost reports whenever they need them, next to the previous period's numbers. The whole panel is right-to-left, with Jalali dates.",
            },
          },
        ],
        screenshots: [
          {
            src: "/images/projects/mahtab/executive-overview.jpg",
            caption: {
              fa: "گزارش‌های مدیریت: مهم‌ترین عددهای تولید، کنار دوره‌ی قبل",
              en: "Management reports: the key production numbers, next to the previous period",
            },
          },
          {
            src: "/images/projects/mahtab/modules.jpg",
            caption: {
              fa: "صفحه‌ی بخش‌ها؛ هر کاربر فقط بخش‌هایی را می‌بیند که نقشش اجازه می‌دهد",
              en: "The module launcher; each user sees only the sections their role allows",
            },
          },
          {
            src: "/images/projects/mahtab/shopfloor-oee.jpg",
            caption: {
              fa: "داشبورد OEE: دسترس‌پذیری، کارایی و کیفیت هر ماشین",
              en: "OEE dashboard: availability, performance and quality per machine",
            },
          },
          {
            src: "/images/projects/mahtab/executive-stops.jpg",
            caption: {
              fa: "زمان توقف هر خط و سهم هر علت از آن",
              en: "Downtime per line, broken down by cause and share",
            },
          },
          {
            src: "/images/projects/mahtab/production-orders.jpg",
            caption: {
              fa: "درخواست‌های تولید، از ثبت تا صدور و بستن کارت",
              en: "Production requests, from entry to card issue and close-out",
            },
          },
          {
            src: "/images/projects/mahtab/sampler-distribution.jpg",
            caption: {
              fa: "پراکندگی سمپلرهای فروخته‌شده در استان‌ها",
              en: "Where sold samplers are, province by province",
            },
          },
        ],
        technologies: ["NextJS", "Laravel", "PostgreSQL", "Redis", "TanStack", "Shadcn/ui"],
        image: "/images/projects/mahtab-mockup.jpg",
        link: "#",
      },
      {
        index: 20,
        title: {
          fa: "پت‌وی",
          en: "Petway",
        },
        type: {
          fa: "دستیار هوشمند و اپلیکیشن",
          en: "AI assistant & app",
        },
        description: {
          fa: "پت‌وی دستیار هوشمند نگهداری از حیوانات خانگی است. صاحب پت در یک گفت‌وگو سؤالش را می‌پرسد و دستیار، با دانش دامپزشکان و پرونده‌ای که از هر پت نگه می‌دارد، جواب می‌دهد، یادآور واکسن و ضدانگل می‌گذارد و حال روزانه‌ی پت را دنبال می‌کند. پت‌وی در petway.ir به فارسی و در petway.ai به چهار زبان دیگر در دسترس است و اپ iOS و اندروید هم دارد.",
          en: "Petway is an AI assistant for looking after pets. Owners ask in a chat, and the assistant answers from veterinary knowledge and the record it keeps for each pet, sets vaccine and deworming reminders and follows the pet's day-to-day health. It runs in Persian at petway.ir and in four more languages at petway.ai, with iOS and Android apps.",
        },
        caseStudy: [
          {
            title: { fa: "گفت‌وگو به جای فرم", en: "A conversation instead of forms" },
            body: {
              fa: "ورود با نام، شماره‌ی موبایل و کد یک‌بارمصرف یا حساب گوگل است و رمز عبوری در کار نیست. بعد از آن، کاربر اطلاعات پتش را در همان گفت‌وگو می‌گوید و دستیار خودش آن را در پرونده ثبت می‌کند. هر کاربر چند پت می‌تواند داشته باشد و هر پت پرونده، حافظه و تاریخچه‌ی گفت‌وگوی جدا دارد.\n\nدستیار با Gemini کار می‌کند و پاسخ‌هایش را از دانش دامپزشکان ایرانی می‌گیرد که در یک پایگاه برداری جست‌وجو می‌شود. عکس هم می‌فهمد، پاسخ را کلمه‌به‌کلمه نشان می‌دهد و چیزهایی را که درباره‌ی هر پت می‌فهمد، مثل حساسیت غذایی، به خاطر می‌سپارد. کاربر می‌تواند این حافظه را ببیند و هر موردش را پاک کند.",
              en: "Sign-in uses a name, mobile number and one-time code, or a Google account, with no password. From there users describe their pet in the chat and the assistant writes it into the pet's record itself. Each user can have several pets, and each pet has its own record, memory and chat history.\n\nThe assistant runs on Gemini and grounds its answers in Iranian veterinarians' knowledge, retrieved from a vector database. It understands photos, streams its replies word by word and remembers what it learns about each pet, such as a food allergy. Users can see that memory and delete any item in it.",
            },
          },
          {
            title: { fa: "هر روز کنار پت", en: "Every day with the pet" },
            body: {
              fa: "دستیار برای واکسن، ضدانگل و کارهای دیگر یادآور می‌سازد و سر موعد خبر می‌دهد. صاحب پت هر روز در چند ثانیه حال پت را ثبت می‌کند: حال کلی، غذا، آب، مدفوع و فعالیت. از همین ثبت‌ها امتیاز سلامت هر پت ساخته می‌شود و «مراقب علائم» اگر چند روز پشت سر هم چیز نگران‌کننده‌ای ببیند، هشدار می‌دهد. روزهای پیاپی، سکه، مأموریت‌های هفتگی، آزمونک روزانه و دعوت دوستان کاربر را به برگشتن تشویق می‌کنند.\n\nاشتراک سه پلن دارد و هر پلن سقف گفت‌وگو و استفاده از تصویر خودش را دارد. پرداخت داخل ایران روی petway.ir انجام می‌شود.",
              en: "The assistant creates reminders for vaccines, deworming and other care and sends them when they are due. Owners log the pet's day in a few seconds: overall mood, food, water, stool and activity. Those logs build each pet's health score, and Symptom Watch raises an alert when several days in a row look worrying. Streaks, coins, weekly missions, a daily quiz and invites keep people coming back.\n\nThere are three subscription plans, each with its own limits on chats and image use. Payments inside Iran go through petway.ir.",
            },
          },
          {
            title: { fa: "سایت، اپ و معماری", en: "Site, app and architecture" },
            body: {
              fa: "سایت عمومی، جدا از خود دستیار، دانشنامه‌ی نژادهای سگ و گربه، راهنمای نگهداری و جدول واکسن دارد و برای جست‌وجو بهینه شده است. نسخه‌ی فارسی راست‌به‌چپ است و انگلیسی، فرانسوی، ترکی و اسپانیایی چپ‌به‌راست.\n\nبک‌اند با Laravel روی Octane کار می‌کند و تنها جایی است که کلید هوش مصنوعی و منطق سهمیه‌ها در آن است. سایت و اپ فقط از راه API با آن حرف می‌زنند. اپ را با Expo برای iOS، اندروید و وب ساختیم: اپ از روی شماره‌ی موبایل، بازار ایران یا بین‌الملل را انتخاب می‌کند و برای فروشگاه‌های جهانی و ایرانی مثل کافه‌بازار و مایکت جدا ساخته می‌شود. پنل مدیریت جدا هم کاربران، اشتراک‌ها و پرداخت‌ها، دانش دامپزشکی، دانشنامه‌ی نژادها و پرامپت‌ها را مدیریت می‌کند و مسیر هر پاسخ دستیار را برای بررسی نشان می‌دهد.",
              en: "Apart from the assistant, the public site has a dog and cat breed encyclopedia, care guides and vaccine schedules, built for search. The Persian version is right-to-left; English, French, Turkish and Spanish are left-to-right.\n\nThe Laravel backend runs on Octane and is the only place that holds the AI keys and quota logic; the site and app talk to it only through the API. We built the app with Expo for iOS, Android and the web: it picks the Iranian or international market from the phone number and is built separately for the global stores and Iranian ones such as Cafe Bazaar and Myket. A separate admin panel manages users, subscriptions and payments, the veterinary knowledge base, the breed encyclopedia and prompts, and traces how the assistant arrived at each answer.",
            },
          },
        ],
        screenshots: [
          {
            src: "/images/projects/petway/mobile.jpg",
            caption: {
              fa: "روی گوشی: گفت‌وگو با دستیار، داشبورد و پرونده‌ی پت",
              en: "On the phone: chatting with the assistant, the dashboard and a pet's record",
            },
          },
          {
            src: "/images/projects/petway/chat.jpg",
            caption: {
              fa: "دستیار درباره‌ی بی‌حالی بعد از واکسن جواب می‌دهد و یادآور پیگیری می‌گذارد",
              en: "The assistant answers about tiredness after a vaccine and sets a follow-up reminder",
            },
          },
          {
            src: "/images/projects/petway/pet.jpg",
            caption: {
              fa: "پرونده‌ی پت با روند وزن، واکسن‌ها و سوابق پزشکی",
              en: "A pet's record with weight trend, vaccines and medical history",
            },
          },
          {
            src: "/images/projects/petway/score.jpg",
            caption: {
              fa: "امتیاز سلامت پت و اینکه از چه چیزهایی ساخته شده",
              en: "A pet's health score and what goes into it",
            },
          },
          {
            src: "/images/projects/petway/watch.jpg",
            caption: {
              fa: "مراقب علائم: ثبت‌های چند روز اخیر کنار هم",
              en: "Symptom Watch: the last few days of logs side by side",
            },
          },
          {
            src: "/images/projects/petway/reminders.jpg",
            caption: {
              fa: "یادآورها با تقویم شمسی",
              en: "Reminders on a Jalali calendar",
            },
          },
          {
            src: "/images/projects/petway/streak.jpg",
            caption: {
              fa: "روزهای پیاپی، سکه و فروشگاه جایزه‌ها",
              en: "Streaks, coins and the rewards shop",
            },
          },
          {
            src: "/images/projects/petway/site-fa.jpg",
            caption: {
              fa: "صفحه‌ی اول petway.ir",
              en: "The petway.ir home page",
            },
          },
          {
            src: "/images/projects/petway/breeds.jpg",
            caption: {
              fa: "دانشنامه‌ی نژادها در petway.ai",
              en: "The breed directory on petway.ai",
            },
          },
        ],
        technologies: ["NextJS", "Laravel", "Gemini", "Qdrant", "Expo", "MySQL", "Redis"],
        image: "/images/projects/petway-mockup.jpg",
        link: "https://petway.ir/",
      },
    ],
  },
  {
    index: 120,
    title: "1405",
    projects: [
      {
        index: 1,
        title: {
          fa: "بول",
          en: "BOWL",
        },
        description: {
          fa: "بول با الهام از پوکه‌بول‌های هاوایی و پس از سال‌ها فعالیت آنلاین، حالا به یک کافه‌بیسترو تبدیل شده که غذا و قهوه در آن اهمیتی برابر دارند. زبان بصری مینیمال و صنعتی آن، بر پایه بتن، فلز و سطوح خام، فضایی آرام برای مکث میان رفت‌وآمد روزمره می‌سازد.",
          en: "Inspired by Hawaiian poke bowls and shaped through years of online-only operation, Bowl is now a cafe-bistro where food and coffee matter equally. Its minimal, industrial language of concrete, metal and raw surfaces makes an in-between space designed for everyday rituals and quiet return.",
        },
        type: {
          fa: "منوی آنلاین و پنل مدیریت",
          en: "Digital menu & admin panel",
        },
        caseStudy: [
          {
            title: { fa: "خواسته", en: "The brief" },
            body: {
              fa: "بول منویی می‌خواست که روی گوشی راحت خوانده شود، به فارسی و انگلیسی در دسترس باشد و تیم کافه بتواند قیمت‌ها، عکس‌ها و متن‌هایش را بدون برنامه‌نویس به‌روز کند. منوی بول هم کوچک نیست: ۱۹ دسته دارد، از بول و نودل تا اسپرسو، شیک و کیک.",
              en: "Bowl wanted a menu that reads well on a phone, works in Persian and English, and lets the café team update prices, photos and copy without a developer. The menu is not small either: 19 categories, from bowls and noodles to espresso, shakes and cakes.",
            },
          },
          {
            title: { fa: "چه ساختیم", en: "What we built" },
            body: {
              fa: "سایت دو نسخه دارد، فارسی و انگلیسی، و هر کدام نشانی خودش را دارد. فهرست دسته‌ها کنار صفحه می‌ماند و با پیمایش، دسته‌ای که در آن هستید روشن می‌شود. حرکت‌ها را با GSAP ساختیم و برای کسانی که در تنظیمات دستگاهشان «کاهش حرکت» را روشن کرده‌اند، کاملاً خاموش می‌شوند.\n\nچیدمان هر دسته از عکس‌هایش درمی‌آید. اگر فقط یک آیتم عکس داشته باشد، همان آیتم کارت پهنی می‌گیرد. اگر چند آیتم عکس داشته باشند، کارت‌ها در یک شبکه کنار هم می‌نشینند و دسته‌ای که هیچ عکسی ندارد، فهرست قیمت ساده نشان می‌دهد. با یک گزینه در تنظیمات هم می‌شود کل سایت را عکس‌محور، تایپوگرافیک یا بدون عکس کرد.",
              en: "The site comes in Persian and English, each at its own address. The category rail stays beside the page and lights up the section you are in as you scroll. Motion is built with GSAP and switches off entirely for visitors who ask their device for reduced motion.\n\nEach category lays itself out from its photos. A single photographed item gets one wide feature card, several become a card grid, and a category with no photos shows a plain price list. One setting switches the whole site between photo-led, typographic and no-photo layouts.",
            },
          },
          {
            title: { fa: "پنل مدیریت", en: "Admin panel" },
            body: {
              fa: "پشت سایت یک پنل مدیریت فارسی و راست‌به‌چپ است. تیم بول در این پنل دسته‌ها را می‌سازد، با کشیدن و رها کردن مرتبشان می‌کند و برای هر دسته نماد انتخاب می‌کند. آیتم‌ها را با عکس و قیمت اضافه می‌کند و متن‌های دوزبانه، ساعت کاری، راه‌های تماس، رنگ‌های برند و تنظیمات سئو را هم از همین‌جا تغییر می‌دهد. دسترسی‌ها دو سطح دارند: مدیر به همه‌ی بخش‌ها دسترسی دارد و ویراستار می‌تواند بسازد و ویرایش کند، اما چیزی را حذف نمی‌کند.",
              en: "Behind the site sits a Persian, right-to-left admin panel. The Bowl team creates categories there, reorders them by drag and drop and picks a glyph for each. They add items with photos and prices, and change the bilingual copy, opening hours, contact details, brand colours and SEO settings from the same place. There are two roles: admins can do everything, while editors can create and edit but not delete.",
            },
          },
        ],
        screenshots: [
          {
            src: "/images/projects/bowl/mobile.jpg",
            caption: {
              fa: "نسخه‌ی موبایل: صفحه‌ی اول، شبکه‌ی آیتم‌ها و جزئیات هر غذا",
              en: "On the phone: the opening screen, the item grid and a dish's detail sheet",
            },
          },
          {
            src: "/images/projects/bowl/bowls.jpg",
            caption: {
              fa: "دسته‌ای با چند آیتم عکس‌دار، به شکل شبکه‌ای از کارت‌ها",
              en: "A category with several photos becomes a card grid",
            },
          },
          {
            src: "/images/projects/bowl/pricelist.jpg",
            caption: {
              fa: "دسته‌ای که عکس ندارد، فهرست قیمت ساده نشان می‌دهد",
              en: "A category without photos shows a plain price list",
            },
          },
          {
            src: "/images/projects/bowl/pastry.jpg",
            caption: {
              fa: "فهرست کنار صفحه همراه پیمایش جلو می‌رود و دسته‌ی فعلی را نشان می‌دهد",
              en: "The side rail follows the scroll and marks the current category",
            },
          },
          {
            src: "/images/projects/bowl/en-hero.jpg",
            caption: {
              fa: "نسخه‌ی انگلیسی سایت",
              en: "The English version of the site",
            },
          },
        ],
        technologies: ["NextJS", "PostgreSQL", "Prisma", "Tailwind", "Shadcn/ui", "GSAP", "SEO"],
        image: "/images/projects/bowl-mockup.jpg",
        link: "https://bowl.ir/",
      },
      {
        index: 2,
        title: {
          fa: "لرن‌تیبل",
          en: "LearnTable",
        },
        type: {
          fa: "پلتفرم آموزش آنلاین",
          en: "Online learning platform",
        },
        description: {
          fa: "لرن‌تیبل پلتفرمی بین‌المللی برای یادگیری است که دوره‌هایش را خود کاربران از بهترین ویدیوهای رایگان وب می‌سازند. هر دوره‌ی منتشرشده در حالت خودآموز رایگان است و معلم‌ها می‌توانند روی همان دوره کلاس زنده‌ی یک‌به‌یک یا گروهی بگذارند و جلسه‌هایش را بفروشند.",
          en: "LearnTable is an international learning platform whose courses are built by its users from the best free videos on the web. Every published course is free in self-study mode, and teachers can sell live one-on-one or group classes on any published course.",
        },
        caseStudy: [
          {
            title: { fa: "دوره‌هایی که مثل ویکی ساخته می‌شوند", en: "Courses built like a wiki" },
            body: {
              fa: "سازنده‌ی دوره چند جمله درباره‌ی موضوع و هدفش می‌نویسد. سامانه اول دوره‌های مشابه را نشانش می‌دهد تا اگر بخواهد به تیم آن‌ها بپیوندد، و بعد هوش مصنوعی سرفصل دوره را با هدف و مفهوم‌های هر درس پیش‌نویس می‌کند. با تأیید سرفصل، دوره در ویرایشگر باز می‌شود.\n\nچند نفر هم‌زمان در این ویرایشگر کار می‌کنند و حضور و نظرهای هم را می‌بینند. برای هر درس ویدیوی یوتیوب با زمان شروع و پایان، توضیح کوتاه و آزمون می‌گذارند. وقتی دو سوم اعضای تیم رأی بدهند، دوره برای بازبینی مدیر می‌رود و با تأیید او نسخه‌ای ثابت از آن منتشر می‌شود. ویرایش‌های بعدی نسخه‌ی تازه می‌سازند و نسخه‌ی قبلی سر جایش می‌ماند.",
              en: "A course creator writes a few sentences about the subject and the goal. The platform first shows similar courses they could join instead, then AI drafts an outline with objectives and concepts for every lesson. Once the outline is approved, the course opens in the editor.\n\nSeveral people edit there at once and see each other's presence and comments. Each lesson gets a YouTube video trimmed to a start and end time, a short explanation and a quiz. When two thirds of the team vote to publish, an admin reviews the course and approval freezes a version. Later edits create a new version, and the previous one stays in place.",
            },
          },
          {
            title: { fa: "یادگیری و کلاس‌های زنده", en: "Learning and live classes" },
            body: {
              fa: "یادگیرنده در پخش‌کننده‌ی درس فقط همان بخش ویدیو را می‌بیند که سازنده‌ها انتخاب کرده‌اند و بعد از هر درس آزمون می‌دهد. اگر در مفهومی کمتر از نصف سؤال‌ها را درست جواب بدهد، یک درس جبرانی برایش باز می‌شود. پیشرفت، گواهی پایان دوره، روزهای پیاپی یادگیری و نظر دادن درباره‌ی دوره هم بخشی از همین تجربه است.\n\nمعلم‌ها بعد از تأیید مدیر، روی هر دوره‌ی منتشرشده کلاس یک‌به‌یک، گروهی یا بسته‌ای می‌گذارند و جلسه‌های ۳۰ یا ۶۰ دقیقه‌ای را با قیمت خودشان می‌فروشند. جلسه‌ها در Zoom یا Meet برگزار می‌شوند و دعوت‌نامه‌شان به تقویم یادگیرنده می‌رود. پرداخت و تسویه‌ی ماهانه‌ی معلم‌ها برای Stripe Connect ساخته شده است.",
              en: "In the lesson player, learners watch only the part of the video the editors picked and take a quiz after each lesson. Scoring below half on a concept opens one remedial detour. Progress, certificates, learning streaks and course reviews are part of the same experience.\n\nOnce approved by an admin, teachers can run one-on-one, group or package classes on any published course and sell 30- or 60-minute sessions at their own price. Sessions run on Zoom or Meet, and invites go to the learner's calendar. Payments and monthly teacher payouts are built on Stripe Connect.",
            },
          },
          {
            title: { fa: "معماری", en: "Architecture" },
            body: {
              fa: "لرن‌تیبل از چهار برنامه‌ی جدا ساخته شده است: سایت و اپ یادگیرنده و معلم با Next.js، پنل مدیریت با Next.js، API با Laravel و سرور هم‌زمان‌سازی ویرایشگر با Hocuspocus و Yjs. هر دو برنامه‌ی Next.js از یک کیت رابط کاربری مشترک استفاده می‌کنند. جست‌وجوی دوره‌های مشابه روی PostgreSQL و pgvector کار می‌کند و سرویس هوش مصنوعی اگر کلید OpenAI نباشد، با تولیدکننده‌ی آفلاین ادامه می‌دهد. همه‌ی سرویس‌ها با Docker روی Dokploy مستقر شده‌اند.",
              en: "LearnTable is four separate apps: the public site and learner/teacher app in Next.js, an admin panel in Next.js, a Laravel API, and a Hocuspocus + Yjs server that syncs the editor in real time. Both Next.js apps share one UI kit package. Similar-course search runs on PostgreSQL with pgvector, and the AI service falls back to an offline generator when no OpenAI key is set. Everything is deployed with Docker on Dokploy.",
            },
          },
        ],
        screenshots: [
          {
            src: "/images/projects/learntable/lesson.jpg",
            caption: {
              fa: "پخش‌کننده‌ی درس: فقط بخش لازم ویدیو پخش می‌شود و سرفصل دوره کنارش است",
              en: "The lesson player: only the needed part of the video plays, with the course outline beside it",
            },
          },
          {
            src: "/images/projects/learntable/editor.jpg",
            caption: {
              fa: "ویرایشگر هم‌زمان: ساختار دوره، متن درس، نظرها و تیم",
              en: "The real-time editor: course outline, lesson body, comments and team",
            },
          },
          {
            src: "/images/projects/learntable/ai-builder.jpg",
            caption: {
              fa: "ساخت دوره با هوش مصنوعی؛ پیش از پیش‌نویس، دوره‌های مشابه را نشان می‌دهد",
              en: "The AI course builder shows similar courses before drafting",
            },
          },
          {
            src: "/images/projects/learntable/course.jpg",
            caption: {
              fa: "صفحه‌ی دوره با نسخه، سرفصل، کلاس‌های زنده و نظرها",
              en: "A course page with its version, curriculum, live classes and reviews",
            },
          },
          {
            src: "/images/projects/learntable/courses.jpg",
            caption: {
              fa: "فهرست دوره‌ها با فیلتر موضوع و سطح",
              en: "The course catalog, filtered by subject and level",
            },
          },
        ],
        technologies: ["NextJS", "Laravel", "PostgreSQL", "Tiptap", "Yjs", "Stripe", "OpenAI"],
        image: "/images/projects/learntable-mockup.jpg",
        link: "https://learntable.org/",
      },
      {
        index: 3,
        title: {
          fa: "نرم‌افزار تولید هایک",
          en: "Hayk Production ERP",
        },
        type: {
          fa: "ERP انبار و تولید",
          en: "Inventory & production ERP",
        },
        description: {
          fa: "نرم‌افزار تولید هایک انبار و کارگاه برشته‌کاری این برند قهوه را مدیریت می‌کند: از رسیدن دانه‌ی سبز و رُست و بلند تا آسیاب، بسته‌بندی و فرستادن به شعبه‌ها. راندمان هر تولید، موجودی هر انبار و بهای تمام‌شده‌ی هر محصول در یک پنل فارسی و لمسی دیده می‌شود.",
          en: "Hayk's production software runs the coffee brand's warehouses and roasting workshop: from green beans arriving, through roasting and blending, to grinding, packaging and sending stock to the branches. The yield of every run, the stock in every warehouse and the cost of every product sit in one Persian, touch-friendly panel.",
        },
        caseStudy: [
          {
            title: { fa: "از دانه‌ی سبز تا شعبه", en: "From green bean to branch" },
            body: {
              fa: "هایک قهوه را خودش برشته می‌کند. دانه‌ی سبز را می‌خرد، در کارگاه مرکزی رُست، بلند، آسیاب و بسته‌بندی می‌کند و به شعبه‌ها می‌فرستد. وزن در هر مرحله عوض می‌شود: دانه در رُست آب از دست می‌دهد و بخشی از کار به ضایعات می‌رسد. هایک می‌خواست بداند از هر کیلو دانه‌ی سبز چقدر محصول درمی‌آید، هر بسته چقدر تمام می‌شود و هر انبار و شعبه چه موجودی دارد.",
              en: "Hayk roasts its own coffee. It buys green beans, roasts, blends, grinds and packs them in a central workshop, and ships the result to its branches. Weight changes at every step: beans lose water in the roaster and part of each run ends up as waste. Hayk wanted to know how much product a kilo of green beans really yields, what each bag costs and what stock every warehouse and branch holds.",
            },
          },
          {
            title: { fa: "چه ساختیم", en: "What we built" },
            body: {
              fa: "• سفارش تولید با چند ورودی و چند خروجی؛ راندمان و ضایعات هر اجرا ثبت می‌شود و ضایعات هم کالایی قابل‌ردیابی است\n• فرمول تولید (BOM) برای مرحله‌های پرتکرار، تا کارگر با یک لمس سفارش را با مقدارهای همیشگی شروع کند\n• انبارهای منطقی و انبار هر شعبه، رسید خرید از تأمین‌کننده، انتقال بین انبارها و شعبه‌ها، درخواست تأمین شعبه، انبارگردانی و اصلاح موجودی\n• کاردکس هر کالا و بهای تمام‌شده به روش میانگین موزون\n• گزارش موجودی، تولید، راندمان، مصرف مواد و بهای تمام‌شده\n• چاپ همه‌ی سندهای انبار در قطع A5 با سربرگ هایک",
              en: "• Production orders with several inputs and outputs; every run records its yield and waste, and waste is a trackable item too\n• Bills of materials for recurring steps, so a worker can start an order with the usual quantities in one tap\n• Logical warehouses and a warehouse per branch, supplier receipts, transfers between warehouses and branches, branch replenishment requests, stocktakes and adjustments\n• A stock ledger per item, with cost kept at weighted average\n• Reports on stock, production, yield, material usage and unit cost\n• Every stock document prints on A5 with Hayk's letterhead",
            },
          },
          {
            title: { fa: "ساخته‌شده برای کارگاه", en: "Built for the workshop floor" },
            body: {
              fa: "پنل را برای کارگر کارگاه طراحی کردیم، نه فقط برای کسی که پشت میز است. دکمه‌ها برای لمس بزرگ‌اند، همه‌ی کارها روی گوشی و تبلت هم انجام می‌شود و هر صفحه فقط کاری را نشان می‌دهد که همان لحظه لازم است. ورود با شماره‌ی موبایل و رمز است و رمز فراموش‌شده با کد پیامکی بازیابی می‌شود. دسترسی‌ها ریز تعریف شده‌اند و به شعبه محدود می‌شوند، پس هر کاربر فقط انبار و سندهای شعبه‌های خودش را می‌بیند.\n\nساختار داده را طوری چیدیم که صندوق فروش شعبه‌ها و اتصال به نرم‌افزار حسابداری در فازهای بعد، بدون بازنویسی به آن اضافه شود.",
              en: "We designed the panel for workshop staff, not only for whoever sits at a desk. Buttons are sized for touch, every task works on a phone or tablet, and each screen shows only what is needed at that moment. Sign-in uses a mobile number and password, with SMS codes for password resets. Permissions are fine-grained and scoped to branches, so each user sees only the warehouses and documents of their own branches.\n\nThe data model is laid out so that branch point-of-sale and the accounting integration planned for later phases can be added without a rewrite.",
            },
          },
        ],
        screenshots: [
          {
            src: "/images/projects/hayk-erp/mobile.jpg",
            caption: {
              fa: "روی گوشی: داشبورد، جزئیات سفارش تولید و موجودی انبار",
              en: "On the phone: dashboard, a production order and warehouse stock",
            },
          },
          {
            src: "/images/projects/hayk-erp/dashboard.jpg",
            caption: {
              fa: "داشبورد با ارزش موجودی، کالاهای کم‌موجود و شروع سریع تولید از روی فرمول‌ها",
              en: "The dashboard: stock value, low-stock items and quick-start production from saved recipes",
            },
          },
          {
            src: "/images/projects/hayk-erp/production-detail.jpg",
            caption: {
              fa: "سفارش تولید: مواد مصرفی، خروجی‌ها و ضایعات هر اجرا",
              en: "A production order: inputs, outputs and waste for one run",
            },
          },
          {
            src: "/images/projects/hayk-erp/production.jpg",
            caption: {
              fa: "فهرست سفارش‌های تولید با راندمان و وضعیت هر کدام",
              en: "Production orders with the yield and status of each",
            },
          },
          {
            src: "/images/projects/hayk-erp/inventory.jpg",
            caption: {
              fa: "موجودی هر کالا در هر انبار، با میانگین بها و ارزش",
              en: "Stock per item and warehouse, with average cost and value",
            },
          },
          {
            src: "/images/projects/hayk-erp/reports.jpg",
            caption: {
              fa: "گزارش ارزش موجودی و سهم هر انبار از آن",
              en: "Stock value and each warehouse's share of it",
            },
          },
        ],
        technologies: ["Laravel", "NextJS", "MySQL", "Shadcn/ui", "TanStack"],
        image: "/images/projects/hayk-erp-mockup.jpg",
        link: "#",
      },
      {
        index: 4,
        title: {
          fa: "فروشگاه اینترنتی هایک",
          en: "Hayk Coffee Online Store",
        },
        title_badge: "v2",
        type: {
          fa: "فروشگاه اینترنتی",
          en: "E-commerce store",
        },
        description: {
          fa: "نسخه‌ی دوم سایت هایک، فروشگاه اینترنتی این برند قهوه است و جای سایت قبلی روی ووکامرس را گرفته است. محصولات، سبد خرید و پرداخت، شعبه‌ها، نمایندگان استان‌ها، آکادمی و وبلاگ حالا روی یک بک‌اند اختصاصی کار می‌کنند و پنل مدیریتی جدا دارند.",
          en: "The second version of Hayk's website is the coffee brand's online store, replacing the earlier WooCommerce site. Products, cart and checkout, branches, provincial representatives, the academy and the blog now run on a dedicated backend with a separate admin panel.",
        },
        caseStudy: [
          {
            title: { fa: "چرا نسخه‌ی دوم", en: "Why a second version" },
            body: {
              fa: "فروشگاه قبلی هایک روی وردپرس و ووکامرس بود و نسخه‌ی اول همین سایت را هم ما ساخته بودیم. در نسخه‌ی دوم، فروشگاه را از پایه با بک‌اند اختصاصی و پنل مدیریت جدا ساختیم و داده‌های فروشگاه قبلی را از ووکامرس به آن منتقل کردیم.",
              en: "Hayk's previous store ran on WordPress and WooCommerce, and we had built that first version too. For version two we rebuilt the store from the ground up, with a dedicated backend and a separate admin panel, and migrated the old shop's data out of WooCommerce.",
            },
          },
          {
            title: { fa: "چه ساختیم", en: "What we built" },
            body: {
              fa: "• فهرست محصولات در چهار دسته: قهوه، تجهیزات دم‌آوری، تجهیزات مصرفی و محصولات پودری\n• صفحه‌ی محصول با انتخاب میزان آسیاب و وزن\n• ورود با کد یک‌بارمصرف، سبد خرید، کد تخفیف، ارسال و انتخاب نشانی روی نقشه\n• یادآوری سبد خریدی که نیمه‌کاره مانده\n• شعبه‌ها با دکمه‌ی «نزدیک‌ترین شعبه به من» و لینک سفارش از اسنپ‌فود\n• نمایندگان استان‌ها، آکادمی، وبلاگ و فرم درخواست همکاری\n• پنل مدیریت جدا با دسترسی‌های جزئی برای سفارش‌ها، محصولات و محتوای سایت",
              en: "• A catalog in four categories: coffee, brewing equipment, consumables and powders\n• Product pages with grind and weight options\n• One-time-code sign-in, cart, discount codes, shipping and picking the address on a map\n• Reminders for abandoned carts\n• Branches with a \"nearest branch to me\" button and Snappfood order links\n• Provincial representatives, the academy, the blog and a partnership form\n• A separate admin panel with fine-grained permissions for orders, products and site content",
            },
          },
          {
            title: { fa: "زیر کاپوت", en: "Under the hood" },
            body: {
              fa: "بک‌اند با Laravel تنها منبع داده است. فروشگاه با Next.js ساخته شده و مرورگر هیچ‌وقت مستقیم با بک‌اند حرف نمی‌زند: همه‌ی درخواست‌ها از سرور خود فروشگاه رد می‌شوند و نشانی بک‌اند پنهان می‌ماند. داده‌های عمومی دو لایه کش دارند و وقتی تیم هایک چیزی را در پنل عوض می‌کند، بک‌اند به فروشگاه خبر می‌دهد تا همان صفحه‌ها را تازه کند. هر سه بخش با Docker روی Dokploy مستقر شده‌اند و GitLab CI آزمون، ساخت و استقرارشان را انجام می‌دهد.",
              en: "A Laravel backend is the single source of truth. The storefront is built with Next.js, and the browser never talks to the backend directly: every request passes through the store's own server, which keeps the backend address private. Public data is cached in two layers, and when the Hayk team edits something in the panel, the backend tells the store to refresh exactly those pages. All three parts are deployed with Docker on Dokploy, with GitLab CI handling tests, builds and deploys.",
            },
          },
        ],
        screenshots: [
          {
            src: "/images/projects/hayk-v2/mobile.jpg",
            caption: {
              fa: "روی گوشی: صفحه‌ی اول، دسته‌ی قهوه و صفحه‌ی محصول",
              en: "On the phone: the home page, the coffee category and a product page",
            },
          },
          {
            src: "/images/projects/hayk-v2/home.jpg",
            caption: {
              fa: "صفحه‌ی اول فروشگاه با دسته‌بندی محصولات",
              en: "The store's home page with its product categories",
            },
          },
          {
            src: "/images/projects/hayk-v2/home-best.jpg",
            caption: {
              fa: "پرفروش‌ترین‌ها در صفحه‌ی اول",
              en: "Best sellers on the home page",
            },
          },
          {
            src: "/images/projects/hayk-v2/category.jpg",
            caption: {
              fa: "دسته‌ی قهوه با فیلتر زیردسته‌ها",
              en: "The coffee category with subcategory filters",
            },
          },
          {
            src: "/images/projects/hayk-v2/product.jpg",
            caption: {
              fa: "صفحه‌ی محصول با انتخاب میزان آسیاب و وزن",
              en: "A product page with grind and weight options",
            },
          },
        ],
        technologies: ["Laravel", "NextJS", "Tailwind", "MySQL", "Neshan Maps"],
        image: "/images/projects/hayk-v2-mockup.jpg",
        link: "https://hayk.coffee/",
      },
      {
        index: 5,
        title: {
          fa: "پنل کارکنان و مدیریت چاباتا",
          en: "Ciabatta Team Panel",
        },
        type: {
          fa: "پنل داخلی رستوران",
          en: "Restaurant operations panel",
        },
        description: {
          fa: "پنل کارکنان چاباتا کار روزانه‌ی شعبه‌های این مجموعه را یکجا می‌کند: لیست مورد نیاز آشپزخانه، تأمین اقلام، انبار و تولید، تحقیق و توسعه‌ی منو، و در کنارشان منابع انسانی با شیفت، مرخصی و ارزیابی کارکنان. هر کارمند با نام و رمز کوتاه خودش وارد می‌شود و فقط بخش‌های کار خودش را می‌بیند.",
          en: "Ciabatta's team panel brings the daily work of its branches into one place: the kitchen's needs list, supply, warehouse and production, menu R&D, and alongside them HR with shifts, leave and staff evaluations. Each employee signs in with their name and a short PIN and sees only the parts of the panel their job needs.",
        },
        caseStudy: [
          {
            title: { fa: "یک پنل برای همه‌ی کارکنان", en: "One panel for the whole team" },
            body: {
              fa: "صفحه‌ی ورود فهرست کارکنان را نشان می‌دهد. هر کس نام خودش را انتخاب می‌کند و رمز کوتاهش را می‌زند. بعد از ورود، هر نقش کار خودش را می‌بیند: آشپزخانه لیست مورد نیاز را پر می‌کند، مسئول تأمین اقلام را تحویل می‌دهد، انباردار سندها را ثبت می‌کند، سوپروایزر شیفت‌ها را می‌چیند و مدیریت گزارش‌ها و تایم‌لاین فعالیت را می‌بیند. برای هر نقش هم راهنمای کاربری جدا نوشتیم.",
              en: "The sign-in screen lists the staff. Everyone picks their own name and types a short PIN. After that, each role sees its own work: the kitchen fills in the needs list, supply hands items over, the warehouse keeper records documents, supervisors build the shift schedule and management follows the reports and the activity timeline. We also wrote a separate user guide for each role.",
            },
          },
          {
            title: { fa: "آشپزخانه، تأمین و انبار", en: "Kitchen, supply and warehouse" },
            body: {
              fa: "هر شعبه هر روز لیست مورد نیاز آشپزخانه را ثبت می‌کند. جمعه‌ها که دو وعده دارند، برای برانچ و وعده‌ی عادی جدا. صفحه‌ی تأمین درخواست شعبه‌ها را کنار هم می‌گذارد تا تأمین یک‌جا انجام شود.\n\nانبارها یک درخت تأمین‌اند: انبار مرکزی کالا را به انبار واسط می‌فرستد و شعبه‌ها از انبار واسط برمی‌دارند. انبار مرکزی موجودی دائمی دارد و هر خروجش سند می‌خورد. انبار واسط و آشپزخانه‌ها ادواری‌اند: انباردار هر صبح موجودی را می‌شمارد و مصرف از اختلاف موجودی سیستم و شمارش حساب می‌شود. رسید خرید، انتقال، درخواست کالا، انبارگردانی و کاردکس هم کنار سفارش تولید با فرمول و بهای تمام‌شده‌اش در همین بخش‌اند.\n\nبخش تحقیق و توسعه دستورهایی را که تیم آشپزخانه آزموده، با دسته، ویژگی‌ها و تاریخ آزمون نگه می‌دارد.",
              en: "Every branch records the kitchen's needs list each day, with brunch and regular service listed separately on Fridays, the one day with two services. The supply page puts the branches' requests side by side so supply happens in one pass.\n\nWarehouses form a supply tree: the central warehouse sends stock to an intermediate warehouse, and branches draw from that. The central warehouse keeps perpetual stock, with a document for every issue. The intermediate warehouse and the kitchens are periodic: the keeper counts stock each morning and usage is worked out from the gap between system stock and the count. Supplier receipts, transfers, stock requests, stocktakes and the stock ledger sit in the same section as production orders with their recipes and unit cost.\n\nThe R&D section keeps the recipes the kitchen team has tested, with category, attributes and test date.",
            },
          },
          {
            title: { fa: "منابع انسانی", en: "People" },
            body: {
              fa: "پرونده‌ی پرسنلی هر کارمند، عنوان شغلی و محل کارش در پنل است. سوپروایزر برنامه‌ی هفتگی شیفت هر شعبه را می‌چیند، جمع ساعت هر نفر را می‌بیند و برنامه را منتشر یا چاپ می‌کند. بعد از انتشار، هر کارمند شیفت‌هایش را در «شیفت‌های من» می‌بیند. مرخصی‌ها هم در همین بخش ثبت می‌شوند.\n\nارزیابی کارکنان دوره‌ای است: مدیر منابع انسانی دوره و معیارهای ارزیابی را تعریف می‌کند، سوپروایزرها امتیاز می‌دهند و گزارش هر دوره در پنل می‌ماند.",
              en: "Each employee's personnel file, job title and work locations live in the panel. Supervisors build each branch's weekly shift schedule, see everyone's total hours, and publish or print it. Once published, each employee finds their shifts under \"My shifts\". Leave is recorded in the same section.\n\nStaff evaluations run in periods: the HR manager sets up a period and its criteria, supervisors score their team, and each period's report stays in the panel.",
            },
          },
        ],
        screenshots: [
          {
            src: "/images/projects/ciabatta-panel/shifts.jpg",
            caption: {
              fa: "برنامه‌ی هفتگی شیفت هر شعبه، با جمع ساعت هر نفر",
              en: "A branch's weekly shift schedule, with each person's total hours",
            },
          },
          {
            src: "/images/projects/ciabatta-panel/dashboard.jpg",
            caption: {
              fa: "داشبورد: کارهای مانده‌ی امروز و شیفت‌های امروز",
              en: "The dashboard: today's open tasks and today's shifts",
            },
          },
          {
            src: "/images/projects/ciabatta-panel/kitchen-needs.jpg",
            caption: {
              fa: "لیست مورد نیاز آشپزخانه برای امروز",
              en: "Today's kitchen needs list",
            },
          },
          {
            src: "/images/projects/ciabatta-panel/inventory.jpg",
            caption: {
              fa: "موجودی انبار با نقطه‌ی سفارش، بهای واحد و ارزش هر کالا",
              en: "Warehouse stock with reorder point, unit cost and value per item",
            },
          },
          {
            src: "/images/projects/ciabatta-panel/rnd.jpg",
            caption: {
              fa: "تحقیق و توسعه: دستورهای آزموده‌شده با دسته و تاریخ آزمون",
              en: "R&D: tested recipes with category and test date",
            },
          },
          {
            src: "/images/projects/ciabatta-panel/production.jpg",
            caption: {
              fa: "سفارش‌های تولید با وضعیت و بهای تمام‌شده",
              en: "Production orders with status and unit cost",
            },
          },
        ],
        technologies: ["Laravel", "NextJS", "MySQL", "Shadcn/ui", "Tailwind"],
        image: "/images/projects/ciabatta-panel-mockup.jpg",
        link: "#",
      },
      {
        index: 10,
        title: {
          fa: "برگر هایم",
          en: "BurgerHeim",
        },
        description: {
          fa: "برگر هایم، برگرشاپی وامدار به رسپی‌های اصلی آمریکایی، با برندینگی متفاوت، تمیز و قابل اعتماد است که در حال حاضر با تمرکز بر منو‌ایی با محوریت برگر و ساید‌های آمریکایی به فعالیت می‌پردازد. برگرها تماما رسپی‌های اورجینال خودمان بوده که با ویژگی‌های مختلفی در حال ارائه هستند.",
          en: "Burgerheim, a burger shop with its own specialized recipes and indebted to authentic American recipes, strives to bring the dining experience closer to that of an American diner.",
        },
        technologies: ["NextJS", "DirectUs", "Tailwind", "FramerMotion"],
        image: "/images/projects/burgerheim-mockup.jpg",
        link: "https://www.burgerheim.ir/",
      },
      {
        index: 20,
        title: {
          fa: "استودیو برابر",
          en: "Barabar Studio",
        },
        description: {
          fa: "« شرکت عمران و معماری برابر » شرکت برابر حاصل بیش از ۱۵ سال تفکر در خلق آثار متمایز و منحصر به فرد است و تلاش کرده در زمینه نوآوری در طراحی و ساخت همواره سرآمد باشد.",
          en: "Barabar Development and Architecture Company is the result of more than 15 years of thinking in creating distinctive and unique works and has strived to always be a leader in the field of innovation in design and construction.",
        },
        technologies: ["NextJS", "DirectUs", "Tailwind", "FramerMotion"],
        image: "/images/projects/barabar-mockup.jpg",
        link: "https://barabargroups.com/",
      },
      {
        index: 30,
        title: {
          fa: "رستوران جو",
          en: "Jo Restaurant",
        },
        description: {
          fa: "رستوران جو با شعار «سبک زندگی با طعم خوش»، مجموعه‌ای از رستوران، کافه و پیتزا با شعبه‌های متعدد است. وب‌سایت جو منوی محصولات، معرفی شعب، باشگاه مشتریان، سفارش آنلاین، بلاگ و فرصت‌های شغلی مجموعه را در یک تجربه یکپارچه کنار هم آورده است.",
          en: "Jo is a group of restaurants, cafes and pizzerias with several branches, built around the motto 'a lifestyle with good taste'. The site brings the menu, branch guide, customer club, online ordering, magazine and career openings together into a single, coherent experience.",
        },
        technologies: ["React", "NextJS", "Shadcn/ui", "GSAP"],
        image: "/images/projects/jofood-mockup.jpg",
        link: "https://jofood.ir/",
      },
      {
        index: 40,
        title: {
          fa: "کیمن مه‌آبادی",
          en: "Keiman Mahabadi",
        },
        description: {
          fa: "کیمن مه‌آبادی، نقاش و طراح ساکن تهران، آثارش را از دل انبوه تصاویر رسانه‌ها و شبکه‌های اجتماعی می‌سازد و با جدا کردن تصویر از بستر اصلی‌اش، زمینه‌ای تازه برای دیدن آن می‌آفریند. وب‌سایت دوزبانه او آرشیو آثار، نمایشگاه‌ها، اخبار و فروشگاه را در قالبی مینیمال ارائه می‌کند.",
          en: "Keiman Mahabadi is a painter and draughtsman based in Tehran who builds his work from the flood of images circulating in media and social networks, separating them from their context to open a new way of looking. His bilingual site presents the artwork archive, exhibitions, news and shop in a deliberately minimal frame.",
        },
        technologies: ["React", "NextJS", "Shadcn/ui", "GSAP"],
        image: "/images/projects/keiman-mockup.jpg",
        link: "https://keiman.darkube.ir/en",
      },
      {
        index: 50,
        title: {
          fa: "آشپزخانه چاباتا",
          en: "Ciabatta Cucina",
        },
        description: {
          fa: "آشپزخانه چاباتا با آشپزی ایتالیایی و فضایی که موسیقی بخش جدانشدنی آن است، تجربه‌ای فراتر از یک منو ارائه می‌دهد. وب‌سایت چاباتا در کنار منوی کامل، پلی‌لیست‌های روزانه و «شنیدنی‌های چاباتا» را هم در دسترس مخاطب قرار می‌دهد.",
          en: "Ciabatta Cucina pairs Italian cooking with a room where music is part of the recipe. Alongside the full menu, its website carries the daily playlists and the 'Ciabatta listening' selection, extending the restaurant's atmosphere onto the web.",
        },
        technologies: ["React", "NextJS", "Shadcn/ui", "GSAP"],
        image: "/images/projects/ciabatta-mockup.jpg",
        link: "https://ciabattacucina.ir/",
      },
    ],
  },
  {
    index: 150,
    title: "1404",
    projects: [
      {
        index: 10,
        title: {
          fa: "برشته کاری قهوه ON&ON",
          en: "ON&ON Coffee Roastery",
        },
        description: {
          fa: "ارائه جریانی بی‌وقفه از کیفیت و طعم، در محیطی آموزشی که همه بتوانند سلیقه‌ی ویژه و سفر منحصر به فرد خود را در دنیای قهوه کشف کنند.",
          en: "Providing a continuous flow of quality and taste, in an educational environment where everyone can discover their unique taste and journey in the world of coffee.",
        },
        technologies: ["Wordpress", "SEO", "Elementor", "Server optimization"],
        image: "/images/projects/onandon-mockup.jpg",
        link: "https://onandonroastery.com/",
      },
      {
        index: 20,
        title: {
          fa: "نرم افزار ERP هلدینگ دیوینا",
          en: "Divina Holding ERP Software",
        },
        description: {
          fa: "هلدینگ دیوینا متشکل از مجموعه‌های زنجیره‌ای فعال در حوزه پوزشاک و رستوران لوکس به صورت تخصصی در محدوده فرشته تهران فعالیت دارد.",
          en: "Divina Holding consists of chain collections active in the field of clothing and luxury restaurants specializing in the Fereshte area of Tehran.",
        },
        technologies: ["Odoo", "Python", "JavaScript", "Owl", "VanillaJS"],
        image: "/images/projects/divina-mockup.jpg",
        link: "#",
      },
      {
        index: 30,
        title: {
          fa: "پتروکلین",
          en: "Petroclean",
        },
        title_badge: "v2",
        description: {
          fa: "این شرکت فعالیت خود را از همان سال شروع و با نام تجاری «پتروکلین» تولیدات متنوعی را در بازار عرضه کرد. شایان ذکر است پتروکلین اولین تولید کننده پلاستیک‌های تجزیه پذیر در کشور است.",
          en: "This company started its activity from the same year and offered various products to the market under the brand name 'Petroclean'. It is noteworthy that Petroclean is the first producer of biodegradable plastics in the country.",
        },
        technologies: ["NextJS", "DirectUs", "Tailwind", "FramerMotion"],
        image: "/images/projects/petroclean-mockup-v2.jpg",
        link: "#",
      },
      {
        index: 40,
        title: {
          fa: "شرکت کاهنربا",
          en: "Kahanroba Company",
        },
        description: {
          fa: "شرکت کاهنربا بعنوان شرکت پیشرو گامهای بلندی در راستای بومی سازی تکنولوژی های استخراج و فرآوری مواد معدنی برداشته است.",
          en: "Kahanroba Company, as a pioneer company, has taken long steps towards localizing extraction and processing technologies for mineral materials.",
        },
        technologies: ["Wordpress", "Elementor"],
        image: "/images/projects/kahanroba-mockup.jpg",
        link: "https://kahanroba.com/",
      },
      {
        index: 50,
        title: {
          fa: "گروه مبلمان زیکس",
          en: "Zix Furniture Group",
        },
        description: {
          fa: "شرکت زیکس با سابقه چندین ساله فعال در زمینه تولید انواع مبلمان و اکسسوری های خاص با هدف معرفی محصولات خود در سطح وب و ارائه خدمات به مشتریان خود، اقدام به طراحی و پیاده سازی وبسایت خود کرده است.",
          en: "Zix Company with several years of experience active in the production of various furniture and special accessories, with the aim of introducing its products on the web and providing services to its customers, has designed and implemented its website.",
        },
        technologies: ["Wordpress", "Elementor"],
        image: "/images/projects/zix-website-mockup.jpg",
        link: "https://alikheiri.com/",
      },
    ],
  },
  {
    index: 200,
    title: "1403",
    projects: [
      {
        index: 10,
        title: {
          fa: "پت‌شاپ زنجیره‌ای ژیوان",
          en: "Zivan Chain Pet Shop",
        },
        description: {
          fa: "پت‌شاپ ژیوان با شعار «ژیوان، دوست حیوان و انسان»، به‌عنوان بزرگ‌ترین فروشگاه ملزومات و غذای حیوانات‌خانگی در ایران با همفکری و کارشناسی تیمی باتجربه و دوستدار محیط‌زیست و حیوانات، اولین شعبه‌ی خود را در سال 1394 در خیابان ولی‌عصر تهران تأسیس کرد.",
          en: "Zivan Pet Shop with the slogan 'Zivan, friend of animals and humans', as the largest pet supplies and food store in Iran, established its first branch in 2015 on Valiasr Street, Tehran, with the collaboration and expertise of an experienced team who are environmentally and animal-friendly.",
        },
        technologies: ["Wordpress", "SEO", "PHP", "Server optimization"],
        image: "/images/projects/zivan-mockup.jpg",
        link: "https://zivanpetshop.com/",
      },
      {
        index: 20,
        title: {
          fa: "اپلیکیشن دنیلی",
          en: "Daniellee Application",
        },
        description: {
          fa: "«دنیلی» نماینده ی کوچک و موفقی از مهد دنیای مد و زیبایی، ایتالیا است. دنیلی برندی است که توانسته به خوبی ترندهای روز دنیا و هنر اصیل ایتالیایی را همراه کند و با شناخت نیاز مردم، محصولاتی جذاب و خاص طراحی کند.",
          en: "'Daniellee' is a small and successful representative of the cradle of the fashion and beauty world, Italy. Daniellee is a brand that has successfully combined world trends and authentic Italian art, and by understanding people's needs, has designed attractive and special products.",
        },
        technologies: [
          "Android",
          "iOS",
          "Cloud Solutions",
          "RESTapi",
          "Laravel",
        ],
        image: "/images/projects/daniellee-mockup-min.jpg",
        link: "#",
      },
      {
        index: 40,
        title: {
          fa: "Omnicart",
          en: "Omnicart",
        },
        title_badge: "v2",
        description: {
          fa: "Omnicart یک راه حل همه کاره است که به شما کمک می کند تجارت پذیرایی خود را توسعه دهید، عملیات را ساده کنید و سود خود را حفظ کنید.",
          en: "Omnicart is an all-in-one solution that helps you grow your hospitality business, streamline operations, and maintain your profits.",
        },
        technologies: ["NextJS", "Tailwind", "FramerMotion", "SEO"],
        image: "/images/projects/omnicart-v2.jpg",
        link: "https://web.archive.org/web/20240920054405/https://omnicart.tech/",
      },
      {
        index: 50,
        title: {
          fa: "اپلیکیشن اندروید وی وین",
          en: "VIWIN Android App",
        },
        title_badge: "v2",
        description: {
          fa: "وی وی شبکه گسترده فعالان حوزه ورزش و سلامت است و به شما این امکان رو میده که برای رسیدن به اهداف ورزشیتون نزدیکترین و بهترین انتخاب رو داشته باشید.",
          en: "VV is an extensive network of sports and health activists that gives you the opportunity to have the closest and best choice to achieve your sports goals.",
        },
        technologies: ["Android", "Laravel", "RESTapi"],
        image: "/images/projects/viwin-android-mockup.jpg",
        link: "https://viwin.link/",
      },
      {
        index: 60,
        title: {
          fa: "Fundracing",
          en: "Fundracing",
        },
        description: {
          fa: "فاندریسینگ یک تیم بین المللی تشکیل شده از افراد با تجربه در بازار مالی است که سرمایه مورد نیاز تریدر ها را تامین کرده و از تریدر های برتر و با استعداد حمایت میکنید.",
          en: "Fundracing is an international team of experienced individuals in the financial market that provides the capital needed by traders and supports top and talented traders.",
        },
        technologies: [
          "NextJS",
          "Shadcn/ui",
          "SEO",
          "RadixUi",
          "Server optimization",
        ],
        image: "/images/projects/fundracing-mockup.jpg",
        link: "https://web.archive.org/web/20240622024127/fundracing.co",
      },
      {
        index: 70,
        title: {
          fa: "قهوه فروشی هایک",
          en: "Hayk Coffee Roasters",
        },
        description: {
          fa: "گروه هایک با استفاده از بهترین دانه‌های‌ قهوه‌ و به‌روزترین تکنیک‌های برشته‌کاری، سعی دارد تا شما هارمونی منحصربه‌فرد  طعم‌ها را در فنجان قهوه‌ی خود تجربه کنید.",
          en: "Hayk Group, using the best coffee beans and the most up-to-date roasting techniques, tries to make you experience the unique harmony of flavors in your coffee cup.",
        },
        technologies: ["Wordpress", "SEO", "Elementor", "Server optimization"],
        image: "/images/projects/hayk-mockup.jpg",
        link: "https://hayk.coffee",
      },
      {
        index: 80,
        title: {
          fa: "نرم افزار ERP مبلمان زیکس",
          en: "Zix Furniture ERP Software",
        },
        description: {
          fa: "شرکت زیکس با سابقه چندین ساله فعال در زمینه تولید انواع مبلمان و اکسسوری های خاص واقع در منطقه صنعتی سیاهسنگ",
          en: "Zix Company with several years of experience active in the production of various furniture and special accessories located in the Siahsang industrial zone.",
        },
        technologies: ["Laravel", "NextJS", "GraphQL", "MySQL", "Tailwind CSS"],
        image: "/images/projects/zix-mockup.jpg",
        link: "#",
      },
      {
        index: 90,
        title: {
          fa: "CRM مجموعه الهیه ۳۳",
          en: "Elahiyeh 33 CRM System",
        },
        description: {
          fa: "نرم افزار مدیریت مشتریان طلا با اتصال مستقیم به اسنپ فود و همگام سازی با دستگاه‌های مجموعه شیرینی‌فروشی‌های زنجیره‌ای الهیه ۳۳، ارتباط با مجموعه با مشتری و فروش روزانه مجموعه فوق را بهبود بخشیده است.",
          en: "Premium customer management software with direct connection to SnappFood and synchronization with the devices of the Elahiyeh 33 confectionery chain, which has improved the relationship between the collection and customers and the daily sales of the above collection.",
        },
        technologies: [
          "NextJS",
          "Shadcn/ui",
          "ElasticSearch",
          "RadixUi",
          "PHP",
        ],
        image: "/images/projects/e33-mockup.jpg",
        link: "#",
      },
      {
        index: 100,
        title: {
          fa: "فلی",
          en: "Feli",
        },
        description: {
          fa: "ما در تلاش هستیم تا تجربه‌ای را ارائه دهیم که ماهیت لباس‌های ژاپنی ساده، راحت، جادار و کاربردی را در بر گیرد.",
          en: "We strive to provide an experience that encompasses the nature of Japanese clothing that is simple, comfortable, durable and practical.",
        },
        technologies: ["Wordpress", "SEO", "Elementor", "Server optimization"],
        image: "/images/projects/feli-mockup.jpg",
        link: "https://feli.club/",
      },
      {
        index: 110,
        title: {
          fa: "پتروکلین",
          en: "Petroclean",
        },
        description: {
          fa: "این شرکت فعالیت خود را از همان سال شروع و با نام تجاری «پتروکلین» تولیدات متنوعی را در بازار عرضه کرد. شایان ذکر است پتروکلین اولین تولید کننده پلاستیک‌های تجزیه پذیر در کشور است.",
          en: "This company started its activity from the same year and offered various products to the market under the brand name 'Petroclean'. It is noteworthy that Petroclean is the first producer of biodegradable plastics in the country.",
        },
        technologies: ["Wordpress", "Elementor", "SEO"],
        image: "/images/projects/petroclean-mockup.jpg",
        link: "https://petroclean.co/",
      },
      {
        index: 120,
        title: {
          fa: "تهران زین",
          en: "Tehran Zine",
        },
        description: {
          fa: "تهران زین در سال ۱۴۰۰ با هدف فراهم کردن امکان تولید و نشر «زین» به عنوان رسانه‌ای شناخته شده و پر اهمیت در جهان برای هنرمندان جوان ایرانی بنا نهاده شد.",
          en: "Tehran Zine was established in 2021 with the goal of providing the possibility of producing and publishing 'Zine' as a well-known and important media in the world for young Iranian artists.",
        },
        technologies: ["Wordpress", "Elementor"],
        image: "/images/projects/tehranzine-mockup.jpg",
        link: "https://beta.tehranzine.com/",
      },
      {
        index: 130,
        title: {
          fa: "گروه تشریفات شاهان",
          en: "Shahan Ceremony Group",
        },
        description: {
          fa: "شرکت فعال در حوزه تشریفات و مراسم عروسی با تجربه چند دهه در این  زمینه و فعال در کشور های ترکیه، امارات و ایران.",
          en: "A company active in the field of ceremonies and weddings with decades of experience in this field and active in Turkey, UAE and Iran.",
        },
        technologies: ["Wordpress", "Elementor"],
        image: "/images/projects/shahan-mockup.jpg",
        link: "https://shahanceremony.com/",
      },
      {
        index: 140,
        title: {
          fa: "کافه آرت استوریج",
          en: "Art Storage Cafe",
        },
        description: {
          fa: "کافه گالری فعال در شهر تهران محدوده فلسطین که از سال ۱۴۰۳ فعالیت خود را آغاز کرده است.",
          en: "An active gallery cafe in Tehran's Palestine area that started its activity in 2024.",
        },
        technologies: ["NextJS", "Tailwind", "PayloadCMS", "PWA"],
        image: "/images/projects/artstorage-mockup.jpg",
        link: "https://artstorage.social/",
      },
    ],
  },
  {
    index: 300,
    title: "1402",
    projects: [
      {
        index: 10,
        title: {
          fa: "اپلیکیشن iOS وی وین",
          en: "VIWIN iOS App",
        },
        title_badge: "v2",
        description: {
          fa: "وی وی شبکه گسترده فعالان حوزه ورزش و سلامت است و به شما این امکان رو میده که برای رسیدن به اهداف ورزشیتون نزدیکترین و بهترین انتخاب رو داشته باشید.",
          en: "VIWIN is an extensive network of sports and health activists that gives you the opportunity to have the closest and best choice to achieve your sports goals.",
        },
        technologies: [
          "NextJS",
          "iOS",
          "Laravel",
          "RESTapi",
          "Server Optimization",
        ],
        image: "/images/projects/viwin-ios.jpg",
        link: "https://viwin.link/",
      },
      {
        index: 20,
        title: {
          fa: "صرافی کیوسک",
          en: "Kiosk Exchange",
        },
        description: {
          fa: "صرافی کیوسک محصول شرکت کیمیاگران سرمایه همراه ایرانیان است. این صرافی در سال 1400 فعالیت خود را در شهر تهران آغاز کرد. بر اساس اطلاعات درج شده در سایت رسمی صرافی کیوسک، این صرافی بیش از 200 هزار کاربر فعال دارد.",
          en: "Kiosk Exchange is a product of Kimyagaran Sarmaye Hamrah Iranians Company. This exchange started its activity in Tehran in 2021. According to the information posted on the official website of Kiosk Exchange, this exchange has more than 200,000 active users.",
        },
        technologies: [
          "React",
          "Tailwind",
          "ReactRouter",
          "Server Optimization",
        ],
        image: "/images/projects/kiosk-mockup.jpg",
        link: "https://kioosk.net/",
      },
      {
        index: 30,
        title: {
          fa: "زینوم",
          en: "Zeenome",
        },
        description: {
          fa: "سرویس زینوم با هدف کاهش سرعت پیر شدن (aging) و افزایش عمر سالم شما طراحی شده است.",
          en: "Zeenome service is designed to reduce the speed of aging and increase your healthy lifespan.",
        },
        technologies: ["Wordpress", "Elementor"],
        image: "/images/projects/zeenome-mockup.jpg",
        link: "https://zeenome.ir/",
      },
      {
        index: 40,
        title: {
          fa: "رستوران آپادانا اتریش",
          en: "Apadana Restaurant Austria",
        },
        description: {
          fa: "رستوران آپادانا فضایی دنج، گرم و آرام دارد و در شهر وین اتریش واقع شده است. در این رستوران انواع غذاهای حلال خوشمزه از جمله گریل، کباب، برنج زعفرانی، کورما، مرغ کبابی و بسیاری از غذاهای خوشمزه دیگر ارائه می شود",
          en: "Apadana restaurant has a cozy, warm and peaceful atmosphere and is located in Vienna, Austria. This restaurant serves all kinds of delicious halal food including grills, kebabs, saffron rice, korma, grilled chicken and many other delicious dishes.",
        },
        technologies: ["Wordpress", "Elementor"],
        image: "/images/projects/apadana-mockup.jpg",
        link: "http://apadana.at/",
      },
    ],
  },
  {
    index: 400,
    title: "1401",
    projects: [
      {
        index: 10,
        title: {
          fa: "آکادمی مالی آهی",
          en: "Ahy Financial Academy",
        },
        description: {
          fa: "آکادمی آهی محیطی پویا و مناسب برای افراد مستعد و با انگیزه رشد در زمینه بازارهای مالی است. شما در آکادمی آهی همزمان با کار در حوزه تخصصی خود از مزایای آموزش های بازارهای مالی(بورس- بازارهای جهانی و ارزهای دیجیتال) بهره مند خواهید شد.",
          en: "Ahy Academy is a dynamic and suitable environment for talented and motivated individuals to grow in the field of financial markets. At Ahy Academy, while working in your specialized field, you will benefit from the advantages of financial market training (stock exchange - global markets and digital currencies).",
        },
        technologies: ["Vue", "Laravel", "Bootstrap"],
        image: "/images/projects/ahy-mockup.jpg",
        link: "https://web.archive.org/web/20220704114151/https://latifahy.com/",
      },
      {
        index: 20,
        title: {
          fa: "Omnicart",
          en: "Omnicart",
        },
        title_badge: "v1",
        description: {
          fa: "Omnicart یک راه حل همه کاره است که به شما کمک می کند تجارت پذیرایی خود را توسعه دهید، عملیات را ساده کنید و سود خود را حفظ کنید.",
          en: "Omnicart is an all-in-one solution that helps you grow your hospitality business, streamline operations, and maintain your profits.",
        },
        technologies: ["NextJS", "Tailwind", "FramerMotion", "SEO"],
        image: "/images/projects/omnicart-v1.jpg",
        link: "https://web.archive.org/web/20230402150800/https://omnicart.tech/",
      },
    ],
  },
  {
    index: 500,
    title: "1400",
    projects: [
      {
        index: 10,
        title: {
          fa: "یونیلیور ایران",
          en: "Unilever Iran",
        },
        description: {
          fa: "یونیلیور صاحب بسیاری از برندهای معروف دنیا در دسته بندی های غذایی، نوشیدنی، تمیزکننده های محیطی و نظافت شخصی صابون لوکس، چای لیپتون، شامپوهای کلییر، سان سیلک و داو ، شوینده های سیف، دامستوس، امو و ... می باشد.",
          en: "Unilever owns many famous brands in the world in the categories of food, beverages, environmental cleaners and personal hygiene such as Lux soap, Lipton tea, Clear, Sunsilk and Dove shampoos, Cif, Domestos, Omo detergents, etc.",
        },
        technologies: ["Wordpress", "Elementor"],
        image: "/images/projects/unilever-mockup.jpg",
        link: "https://unilever.ir/",
      },
      {
        index: 20,
        title: {
          fa: "فیناپ",
          en: "FinUp",
        },
        description: {
          fa: "نخستین رویداد تخصصی در حوزه فناوری‌ھای مالی (فین‌تک) که یک کامیونیتی بزرگ را گردهم آورده است. رویداد فیناپ در خردادماه سال ۱۳۹۶ با سه هدف آموزش، شبکه‌سازی و توسعه فین‌تک به سراسر کشور با برگزاری رویدادهای ماهانه آغاز به کار کرد.",
          en: "The first specialized event in the field of financial technologies (fintech) that brought together a large community. The FinUp event started in May 2017 with three goals of education, networking and development of fintech throughout the country by holding monthly events.",
        },
        technologies: ["Wordpress", "Elementor"],
        image: "/images/projects/finup-mockup.jpg",
        link: "https://finupevent.ir/",
      },
      {
        index: 30,
        title: {
          fa: "کیارش مسیبی",
          en: "Kiarash Mosayebi",
        },
        description: {
          fa: " مسیبی متولد ۱۳۶۹ عضو انجمن عکاسان ایران و انجمن عکاسان خانه تئاتر است. در اردیبهشت ۱۳۹۶ تندیس بهترین عکس بیستمین جشنواره تئاتر دانشگاهی را دریافت کرد. در سال ۱۳۹۴ مقام دوم، سی و چهارمین جشنواره بین المللی عکس تئاتر فجر را کسب کرد.",
          en: "Mosayebi, born in 1990, is a member of the Iranian Photographers Association and the Theater House Photographers Association. In April 2017, he received the award for best photo at the 20th University Theater Festival. In 2015, he won second place in the 34th Fajr International Theater Photo Festival.",
        },
        technologies: ["Wordpress", "Elementor"],
        image: "/images/projects/kiarash-mockup.jpg",
        link: "https://kiarashmosayebi.com/",
      },
      {
        index: 40,
        title: {
          fa: "وی‌وی",
          en: "VV",
        },
        description: {
          fa: "وی وی شبکه گسترده فعالان حوزه ورزش و سلامت است و به شما این امکان رو میده که برای رسیدن به اهداف ورزشیتون نزدیکترین و بهترین انتخاب رو داشته باشید.",
          en: "VV is an extensive network of sports and health activists that gives you the opportunity to have the closest and best choice to achieve your sports goals.",
        },
        technologies: [
          "Laravel",
          "Tailwind CSS",
          "HTML",
          "CSS",
          "Socket.io",
          "Docker",
        ],
        image: "/images/projects/vv-mockup.jpg",
        link: "https://web.archive.org/web/20231128154914/https://the-vv.com/",
      },
      {
        index: 50,
        title: {
          fa: "اطلس جامع آزمایشگاهی فارسی",
          en: "Persian Comprehensive Laboratory Atlas",
        },
        description: {
          fa: "جامع‌ترین مرجع مصور در زمینه تشخیص آزمایشگاهی برای پزشکان و دانشجویان پزشکی به سفارش شرکت پل ایده آل پارس",
          en: "The most comprehensive illustrated reference in the field of laboratory diagnosis for doctors and medical students commissioned by Pole Ideal Pars Company.",
        },
        technologies: ["Laravel", "Bootstrap", "RESTapi", "SEO", "Metronic"],
        image: "/images/projects/atlas-mockup.jpg",
        link: "https://medpip.com/atlas/",
      },
      {
        index: 60,
        title: {
          fa: "شرکت بهینه‌پردازان",
          en: "Behine Pardazan Company",
        },
        description: {
          fa: "بهینه‌پردازان راهکارهایی برای کاهش مراجعات حضوری و تسهیل امور مودیان طراحی شده است و نقش مهمی در کاهش خطاهای پرونده‌های مالیاتی دارد.",
          en: "Behine Pardazan has designed solutions to reduce in-person referrals and facilitate taxpayer affairs and plays an important role in reducing errors in tax files.",
        },
        technologies: ["Wordpress", "Elementor"],
        image: "/images/projects/behinepardazan-mockup.jpg",
        link: "https://web.archive.org/web/20221120051926/https://www.behinepardazan.ir/",
      },
    ],
  },
  {
    index: 600,
    title: "1399",
    projects: [
      {
        index: 10,
        title: {
          fa: "آوید فوم",
          en: "Avid Foam",
        },
        description: {
          fa: "آوید فوم یک تولید کننده داخلی بردهای فومی است که محصولاتش در طیف گسترده ای از زمینه ها از قبیل چاپ دیجیتال ، چاپ مسطح ، استندهای تبلیغاتی نمایشگاهی و فروشگاهی ، برش گرافیکی و علائم در محیط های داخلی استفاده می شود.",
          en: "Avid Foam is a domestic manufacturer of foam boards whose products are used in a wide range of fields such as digital printing, flat printing, exhibition and shop advertising stands, graphic cutting and signs in indoor environments.",
        },
        technologies: ["Wordpress", "Site Optimization"],
        image: "/images/projects/avid-mockup.jpg",
        link: "https://avidfoam.ir/",
      },
    ],
  },
  {
    index: 700,
    title: "1398",
    projects: [
      {
        index: 10,
        title: {
          fa: "پل ایده‌آل پارس",
          en: "Pole Ideal Pars",
        },
        description: {
          fa: "شرکت پل ایده آل پارس (P.I.P) دارنده گواهی نامه های مدیریت کیفیت ISO 13485:2016 و ISO 9001:2015 با بیش از سه دهه تجربه در امور تولید ، توزیع و فروش محصولات پزشکی و آزمایشگاهی در راستای پیشبرد سلامت جامعه فعالیت می نماید.",
          en: "Pole Ideal Pars Company (P.I.P) holding ISO 13485:2016 and ISO 9001:2015 quality management certificates with more than three decades of experience in the production, distribution and sale of medical and laboratory products operates in line with advancing community health.",
        },
        technologies: ["Wordpress", "Elementor", "RESTapi", "SEO"],
        image: "/images/projects/pip-mockup.jpg",
        link: "https://medpip.com/",
      },
      {
        index: 20,
        title: {
          fa: "پازل استودیو",
          en: "Puzzle Studio",
        },
        description: {
          fa: "گروه استودیوهای زنجیره‌ای پازل همزمان با کرونا تغییری در روی خدمات دهی به مشتریان خود با راه اندازی یک پلتفرم جامع برگزاری کلاس آنلاین با صدها قابلیت جذاب انجام داد.",
          en: "The Puzzle chain studios group, simultaneously with Corona, made a change in serving their customers by launching a comprehensive platform for holding online classes with hundreds of attractive features.",
        },
        technologies: ["Laravel", "Bootstrap", "HTML", "CSS", "Socket.io"],
        image: "/images/projects/puzzle-mockup.jpg",
        link: "https://web.archive.org/web/20220507210910/https://puzzle-stu.com/",
      },
    ],
  },
  {
    index: 800,
    title: "1395",
    projects: [
      {
        index: 10,
        title: {
          fa: "Nestous",
          en: "Nestous",
        },
        description: {
          fa: "تولید کننده آینه‌های هوشمند مناسب فضاهای آرایشگاهی و سالن‌های زیبایی، فعال در کشور کانادا، هلند و دانمارک",
          en: "Manufacturer of smart mirrors suitable for hairdressing spaces and beauty salons, active in Canada, Netherlands and Denmark.",
        },
        technologies: ["Wordpress", "Divi"],
        image: "/images/projects/nestous-mockup.jpg",
        link: "https://web.archive.org/web/20170709164039/http://nestous.com:80/",
      },
      {
        index: 20,
        title: {
          fa: "خبرگزاری موسیقی هنر",
          en: "Music Art News Agency",
        },
        description: {
          fa: "موسیقی هنر ، مرجع اطلاع رسانی اخبار اکران فیلم های سینمایی ، تئاتر ها و موارد دیگر مرتبط با هنر به زبان فارسی همراه با اطلاع رسانی تخفیف کنسرت ها.",
          en: "Music Art, the reference for news about movie screenings, theaters and other art-related matters in Persian, along with information about concert discounts.",
        },
        technologies: ["Wordpress", "SEO"],
        image: "/images/projects/musiceart-mockup.jpg",
        link: "https://web.archive.org/web/20181024072617/http://musiceart.com/",
      },
    ],
  },
  {
    index: 900,
    title: "1394",
    projects: [
      {
        index: 10,
        title: {
          fa: "برونتاب انرژی",
          en: "Bruntab Energy",
        },
        title_badge: "v1",
        description: {
          fa: "برونتاب انرژی، تولیدکننده تجهیزات هوشمند اندازه‌گیری، تفکیک هوشمند کنتورهای آب، برق، گاز (انرژی) و تجهیزات مانیتورینگ صنعتی مبتنی بر اینترنت اشیاء.",
          en: "Bruntab Energy is a manufacturer of smart metering equipment, intelligent separation of water, electricity, and gas (energy) meters, and industrial monitoring devices based on the Internet of Things (IoT).",
        },
        technologies: ["Wordpress", "Divi"],
        image: "/images/projects/bruntab-mockup.jpg",
        link: "https://web.archive.org/web/20181113142507/http://bruntab.com/",
      },
    ],
  },
];
