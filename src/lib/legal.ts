/**
 * Privacy policy and terms of service. Linked from the footer and from the
 * Google OAuth consent screen, so keep the Google sign-in section accurate:
 * it must say which Google data the client portal reads and that it follows
 * Google's Limited Use requirements.
 */

type Loc = "fa" | "en";
export type LegalSection = { title: string; body: string[] };
export type LegalDoc = {
  title: string;
  description: string;
  updatedLabel: string;
  updated: string;
  intro: string;
  sections: LegalSection[];
};

export const CONTACT_EMAIL = "info@karensastudio.com";

const privacy: Record<Loc, LegalDoc> = {
  fa: {
    title: "سیاست حفظ حریم خصوصی",
    description: "استودیو کارنسا چه اطلاعاتی از بازدیدکنندگان سایت و کاربران پنل مشتریان جمع می‌کند و با آن چه می‌کند.",
    updatedLabel: "آخرین به‌روزرسانی",
    updated: "۱۴ آذر ۱۴۰۵",
    intro:
      "این سند توضیح می‌دهد استودیو کارنسا («ما») در وب‌سایت karensastudio.com و پنل مشتریان آن چه اطلاعاتی جمع می‌کند، چرا جمع می‌کند و شما چه اختیاری روی آن دارید.",
    sections: [
      {
        title: "چه اطلاعاتی جمع می‌کنیم",
        body: [
          "فرم تماس: نام، ایمیل، شماره‌ی تلفن، موضوع و متن پیامی که خودتان وارد می‌کنید.",
          "پنل مشتریان: نام، ایمیل و رمز عبور (به‌صورت رمزنگاری‌شده) و نقش شما در پروژه‌ها. اگر با حساب گوگل وارد شوید، نام، ایمیل و تصویر پروفایل حساب گوگل‌تان را دریافت می‌کنیم.",
          "محتوایی که در پنل ثبت می‌کنید: درخواست‌ها، پاسخ به پرسش‌ها، نظرها و فایل‌های پیوست.",
          "اطلاعات فنی: برای امن نگه داشتن حساب، همراه هر نشست ورود، نشانی IP و نوع مرورگر را ذخیره می‌کنیم.",
          "آمار بازدید: با Google Analytics و ابزار آمار خودمان، صفحه‌های بازدیدشده و اطلاعات کلی مرورگر و دستگاه را به‌صورت ناشناس می‌سنجیم.",
        ],
      },
      {
        title: "اطلاعات را برای چه استفاده می‌کنیم",
        body: [
          "برای پاسخ به پیام‌هایی که از فرم تماس یا گفت‌وگوی آنلاین می‌فرستید.",
          "برای ساختن حساب شما در پنل، ورودتان به آن و نشان دادن پروژه‌هایی که عضوشان هستید.",
          "برای فرستادن ایمیل‌های مربوط به پروژه، مثل دعوت‌نامه، تغییر وضعیت درخواست‌ها و تسک‌ها و پرسش‌هایی که تیم ما از شما دارد.",
          "برای امنیت پنل و بهتر کردن سایت.",
          "اطلاعات شما را نمی‌فروشیم و برای تبلیغات به کار نمی‌بریم.",
        ],
      },
      {
        title: "ورود با گوگل",
        body: [
          "ورود با گوگل فقط برای شناسایی شما در پنل مشتریان است. از گوگل فقط نام، نشانی ایمیل و تصویر پروفایل را دریافت می‌کنیم و به Gmail، Drive، تقویم یا هیچ داده‌ی دیگری از حساب گوگل شما دسترسی نداریم.",
          "این اطلاعات فقط برای ساختن و نگه داشتن حساب شما در پنل به کار می‌رود؛ به کسی فروخته یا برای تبلیغات استفاده نمی‌شود و جز در مواردی که در بخش «با چه کسانی به اشتراک می‌گذاریم» آمده، در اختیار دیگران قرار نمی‌گیرد.",
          "استفاده‌ی ما از اطلاعاتی که از APIهای گوگل دریافت می‌شود با «سیاست داده‌ی کاربر خدمات API گوگل» (Google API Services User Data Policy)، از جمله الزامات Limited Use، مطابقت دارد.",
          "هر زمان بخواهید می‌توانید دسترسی کارنسا را از صفحه‌ی myaccount.google.com/permissions در حساب گوگل‌تان قطع کنید.",
        ],
      },
      {
        title: "با چه کسانی به اشتراک می‌گذاریم",
        body: [
          "سایت و پنل روی سرورهایی اجرا می‌شوند که خودمان مدیریت می‌کنیم و فایل‌ها و اطلاعات پنل همان‌جا ذخیره می‌شود.",
          "برای بعضی کارها از این سرویس‌ها کمک می‌گیریم و فقط همان اطلاعاتی را که برای آن کار لازم است به آن‌ها می‌دهیم: گوگل (ورود با گوگل و آمار بازدید)، Resend (ارسال ایمیل‌های پنل)، گفتینو (گفت‌وگوی آنلاین در سایت فارسی) و تلگرام (رساندن پیام‌های فرم تماس به تیم ما).",
          "در پنل، اطلاعات هر پروژه را فقط اعضای همان پروژه و تیم کارنسا می‌بینند. یادداشت‌های داخلی تیم به کارفرما نشان داده نمی‌شود.",
          "اگر قانون یا حکم مرجع قضایی ما را ملزم کند، ممکن است اطلاعات لازم را در اختیار آن مرجع بگذاریم.",
        ],
      },
      {
        title: "کوکی‌ها",
        body: [
          "پنل برای نگه داشتن نشست ورود شما یک کوکی ضروری می‌گذارد و بدون آن ورود ممکن نیست.",
          "انتخاب حالت روشن یا تیره و وضعیت منوی پنل در مرورگر خودتان ذخیره می‌شود.",
          "Google Analytics برای آمار بازدید کوکی‌های خودش را می‌گذارد. می‌توانید این کوکی‌ها را در تنظیمات مرورگرتان مسدود کنید.",
        ],
      },
      {
        title: "نگهداری و امنیت",
        body: [
          "ارتباط با سایت و پنل رمزنگاری‌شده (HTTPS) است، رمزهای عبور به‌صورت هش‌شده ذخیره می‌شود و دسترسی به سرورها محدود به تیم فنی کارنسا است.",
          "اطلاعات حساب و پروژه را تا زمانی که همکاری‌مان ادامه دارد و پس از آن تا مدتی که برای پشتیبانی، تعهدهای قراردادی یا الزامات قانونی لازم باشد نگه می‌داریم.",
        ],
      },
      {
        title: "اختیار شما روی اطلاعاتتان",
        body: [
          `می‌توانید از ما بخواهید اطلاعاتی را که از شما داریم ببینید، اصلاح کنید یا حذف کنیم. برای این کار به ${CONTACT_EMAIL} ایمیل بزنید.`,
          "برای حذف حساب پنل هم کافی است همین درخواست را بفرستید. حساب و اطلاعات شخصی‌تان را حذف می‌کنیم؛ سوابقی که به قرارداد یا پروژه‌ی جاری مربوط است ممکن است تا پایان تعهدها نگه داشته شود.",
        ],
      },
      {
        title: "کودکان",
        body: ["خدمات کارنسا برای کسب‌وکارهاست و برای کودکان زیر ۱۶ سال طراحی نشده است. آگاهانه از آن‌ها اطلاعاتی جمع نمی‌کنیم."],
      },
      {
        title: "تغییر این سند",
        body: [
          "اگر این سیاست را تغییر دهیم، نسخه‌ی تازه را همین‌جا با تاریخ به‌روزرسانی منتشر می‌کنیم و اگر تغییر مهمی باشد، به کاربران پنل ایمیل می‌زنیم.",
        ],
      },
      {
        title: "تماس با ما",
        body: [`برای هر پرسشی درباره‌ی این سند یا اطلاعاتتان به ${CONTACT_EMAIL} ایمیل بزنید.`],
      },
    ],
  },
  en: {
    title: "Privacy Policy",
    description: "What Karensa Studio collects from website visitors and client portal users, and what it does with it.",
    updatedLabel: "Last updated",
    updated: "December 5, 2026",
    intro:
      "This policy explains what information Karensa Studio (“we”) collects on karensastudio.com and its client portal, why we collect it, and the choices you have.",
    sections: [
      {
        title: "Information we collect",
        body: [
          "Contact form: the name, email, phone number, subject and message you enter.",
          "Client portal: your name, email, password (stored hashed) and your role on projects. If you sign in with Google, we receive your Google account's name, email address and profile picture.",
          "Content you add to the portal: requests, answers to questions, comments and attached files.",
          "Technical data: to keep accounts secure, we store the IP address and browser type with each sign-in session.",
          "Usage statistics: Google Analytics and our own analytics tool measure pages visited and general browser and device information, without identifying you.",
        ],
      },
      {
        title: "How we use it",
        body: [
          "To reply to messages you send through the contact form or live chat.",
          "To create your portal account, sign you in and show you the projects you're a member of.",
          "To send project emails, such as invitations, status changes on requests and tasks, and questions from our team.",
          "To keep the portal secure and improve the website.",
          "We do not sell your information or use it for advertising.",
        ],
      },
      {
        title: "Google sign-in",
        body: [
          "Google sign-in is used only to identify you in the client portal. We receive only your name, email address and profile picture from Google. We do not access Gmail, Drive, Calendar or any other data in your Google account.",
          "This information is used only to create and maintain your portal account. It is not sold, not used for advertising, and not shared with anyone except as described under “Who we share it with”.",
          "Karensa Studio's use of information received from Google APIs adheres to the Google API Services User Data Policy, including the Limited Use requirements.",
          "You can remove Karensa's access at any time from myaccount.google.com/permissions in your Google account.",
        ],
      },
      {
        title: "Who we share it with",
        body: [
          "The website and portal run on servers we manage, and portal data and files are stored there.",
          "We use these services for specific tasks and give each only what that task needs: Google (sign-in and analytics), Resend (sending portal emails), Goftino (live chat on the Persian site) and Telegram (delivering contact form messages to our team).",
          "In the portal, a project's information is visible only to that project's members and the Karensa team. The team's internal notes are never shown to clients.",
          "We may disclose information when required by law or by an order from a competent authority.",
        ],
      },
      {
        title: "Cookies",
        body: [
          "The portal sets one necessary cookie to keep you signed in; sign-in does not work without it.",
          "Your light or dark theme choice and the portal menu state are stored in your own browser.",
          "Google Analytics sets its own cookies for usage statistics. You can block them in your browser settings.",
        ],
      },
      {
        title: "Storage and security",
        body: [
          "Connections to the website and portal are encrypted (HTTPS), passwords are stored hashed, and server access is limited to Karensa's technical team.",
          "We keep account and project data while we work together, and afterwards for as long as needed for support, contractual obligations or legal requirements.",
        ],
      },
      {
        title: "Your choices",
        body: [
          `You can ask us to show you, correct or delete the information we hold about you by emailing ${CONTACT_EMAIL}.`,
          "To delete your portal account, send the same request. We'll delete your account and personal information; records tied to a contract or an ongoing project may be kept until those obligations end.",
        ],
      },
      {
        title: "Children",
        body: ["Karensa's services are for businesses and are not designed for children under 16. We do not knowingly collect their information."],
      },
      {
        title: "Changes to this policy",
        body: [
          "If we change this policy, we'll publish the new version here with its update date, and email portal users about significant changes.",
        ],
      },
      {
        title: "Contact",
        body: [`For any question about this policy or your information, email ${CONTACT_EMAIL}.`],
      },
    ],
  },
};

const terms: Record<Loc, LegalDoc> = {
  fa: {
    title: "شرایط استفاده",
    description: "شرایط استفاده از وب‌سایت استودیو کارنسا و پنل مشتریان آن.",
    updatedLabel: "آخرین به‌روزرسانی",
    updated: "۱۴ آذر ۱۴۰۵",
    intro:
      "با استفاده از وب‌سایت karensastudio.com یا پنل مشتریان استودیو کارنسا («ما»)، این شرایط را می‌پذیرید. اگر با آن موافق نیستید، لطفاً از سایت و پنل استفاده نکنید.",
    sections: [
      {
        title: "خدمات",
        body: [
          "وب‌سایت کارنسا خدمات، محصولات و نمونه‌کارهای ما را معرفی می‌کند.",
          "پنل مشتریان ابزاری برای کارفرمایان کارنساست تا درخواست‌هایشان را ثبت کنند، به پرسش‌های تیم پاسخ دهند و روند پروژه را دنبال کنند. حساب پنل فقط با دعوت ما ساخته می‌شود.",
        ],
      },
      {
        title: "حساب کاربری",
        body: [
          "شما مسئول امن نگه داشتن رمز عبور یا حساب گوگلی هستید که با آن وارد پنل می‌شوید و هر کاری که با حساب شما انجام شود به عهده‌ی خودتان است.",
          `اگر فکر می‌کنید کس دیگری به حساب شما دسترسی پیدا کرده، فوراً به ${CONTACT_EMAIL} خبر دهید.`,
          "اطلاعاتی که در حساب خود وارد می‌کنید باید درست و به‌روز باشد.",
        ],
      },
      {
        title: "استفاده‌ی مجاز",
        body: [
          "از سایت و پنل برای کار غیرقانونی یا آزار دیگران استفاده نکنید.",
          "فایل آلوده یا کد مخرب بارگذاری نکنید و برای دسترسی به حساب‌ها، پروژه‌ها یا اطلاعاتی که به شما مربوط نیست تلاش نکنید.",
          "بار غیرعادی روی سرورها نگذارید و سازوکارهای امنیتی سایت و پنل را دور نزنید.",
        ],
      },
      {
        title: "محتوای شما",
        body: [
          "مالکیت محتوایی که در پنل ثبت می‌کنید (متن‌ها، پاسخ‌ها و فایل‌ها) با خودتان است.",
          "با ثبت این محتوا به ما اجازه می‌دهید برای انجام پروژه و ارائه‌ی خدمات به شما از آن استفاده کنیم.",
          "تأیید می‌کنید حق بارگذاری و به اشتراک گذاشتن محتوایی را که در پنل ثبت می‌کنید دارید.",
        ],
      },
      {
        title: "قرارداد پروژه",
        body: [
          "دامنه‌ی کار، هزینه، زمان‌بندی، تحویل و مالکیت فکری خروجی هر پروژه را قرارداد جداگانه‌ای که با هم امضا می‌کنیم تعیین می‌کند.",
          "اگر بین این شرایط و قرارداد پروژه تعارضی باشد، قرارداد پروژه ملاک است.",
        ],
      },
      {
        title: "مالکیت فکری کارنسا",
        body: [
          "نام و نشان کارنسا، محتوای وب‌سایت و نرم‌افزار پنل متعلق به استودیو کارنساست و بدون اجازه‌ی کتبی ما نمی‌توانید آن‌ها را کپی یا بازنشر کنید.",
        ],
      },
      {
        title: "دسترس‌پذیری و مسئولیت",
        body: [
          "تلاش می‌کنیم سایت و پنل همیشه در دسترس و بی‌اشکال باشند، اما ممکن است گاهی برای نگهداری، به‌روزرسانی یا دلایل خارج از اختیار ما قطع شوند.",
          "سایت و پنل «همان‌طور که هست» ارائه می‌شوند. تا جایی که قانون اجازه می‌دهد، کارنسا مسئول خسارت غیرمستقیم ناشی از استفاده یا عدم امکان استفاده از آن‌ها نیست. مسئولیت‌های ما در هر پروژه را قرارداد همان پروژه تعیین می‌کند.",
        ],
      },
      {
        title: "تعلیق و پایان دسترسی",
        body: [
          "اگر این شرایط رعایت نشود یا همکاری پروژه تمام شود، ممکن است دسترسی به پنل را محدود یا غیرفعال کنیم. پیش از غیرفعال کردن حساب، در صورت امکان خبر می‌دهیم.",
        ],
      },
      {
        title: "قانون حاکم",
        body: ["این شرایط تابع قوانین جمهوری اسلامی ایران است."],
      },
      {
        title: "تغییر این شرایط",
        body: [
          "ممکن است این شرایط را به‌روز کنیم. نسخه‌ی تازه با تاریخ به‌روزرسانی همین‌جا منتشر می‌شود و ادامه‌ی استفاده از سایت و پنل به معنای پذیرفتن آن است.",
        ],
      },
      {
        title: "تماس با ما",
        body: [`برای هر پرسشی درباره‌ی این شرایط به ${CONTACT_EMAIL} ایمیل بزنید.`],
      },
    ],
  },
  en: {
    title: "Terms of Service",
    description: "Terms for using the Karensa Studio website and client portal.",
    updatedLabel: "Last updated",
    updated: "December 5, 2026",
    intro:
      "By using karensastudio.com or the Karensa Studio (“we”) client portal, you agree to these terms. If you don't agree, please don't use the website or portal.",
    sections: [
      {
        title: "The services",
        body: [
          "The Karensa website presents our services, products and work.",
          "The client portal is a tool for Karensa's clients to submit requests, answer our team's questions and follow their projects. Portal accounts are created by invitation only.",
        ],
      },
      {
        title: "Your account",
        body: [
          "You're responsible for keeping your password, or the Google account you sign in with, secure, and for activity under your account.",
          `If you think someone else has accessed your account, tell us right away at ${CONTACT_EMAIL}.`,
          "The information in your account should be accurate and up to date.",
        ],
      },
      {
        title: "Acceptable use",
        body: [
          "Don't use the website or portal for anything unlawful or to harass others.",
          "Don't upload malware or malicious code, and don't try to access accounts, projects or information that aren't yours.",
          "Don't put unusual load on our servers or work around the security of the website or portal.",
        ],
      },
      {
        title: "Your content",
        body: [
          "You keep ownership of the content you add to the portal (text, answers and files).",
          "By adding it, you let us use it to carry out your projects and provide our services to you.",
          "You confirm you have the right to upload and share the content you add.",
        ],
      },
      {
        title: "Project agreements",
        body: [
          "Each project's scope, fees, schedule, deliverables and intellectual property are set by a separate agreement we sign together.",
          "If these terms conflict with a project agreement, the project agreement applies.",
        ],
      },
      {
        title: "Karensa's intellectual property",
        body: [
          "The Karensa name and logo, the website's content and the portal software belong to Karensa Studio and may not be copied or republished without our written permission.",
        ],
      },
      {
        title: "Availability and liability",
        body: [
          "We work to keep the website and portal available and working, but they may sometimes be unavailable for maintenance, updates or reasons beyond our control.",
          "The website and portal are provided “as is”. To the extent the law allows, Karensa is not liable for indirect damages arising from using or being unable to use them. Our obligations on each project are set by that project's agreement.",
        ],
      },
      {
        title: "Suspension and termination",
        body: [
          "If these terms aren't followed, or a project engagement ends, we may limit or deactivate portal access. Where possible, we'll let you know before deactivating an account.",
        ],
      },
      {
        title: "Governing law",
        body: ["These terms are governed by the laws of the Islamic Republic of Iran."],
      },
      {
        title: "Changes to these terms",
        body: [
          "We may update these terms. The new version will be published here with its update date, and continuing to use the website or portal means you accept it.",
        ],
      },
      {
        title: "Contact",
        body: [`For any question about these terms, email ${CONTACT_EMAIL}.`],
      },
    ],
  },
};

export function legalDoc(kind: "privacy" | "terms", locale: string): LegalDoc {
  const loc: Loc = locale === "fa" ? "fa" : "en";
  return (kind === "privacy" ? privacy : terms)[loc];
}
