/* ═══════════════════════════════════════════════════════════════════════════
   GLITCH Q — English for EVERY piece of Arabic text on the page.

   Why this file exists: the store's own texts are translated by script.js (the T dictionary + a few ternaries),
   but a lot of text sits straight in the HTML (terms, privacy, "about", footer, checkout, rewards, region
   names, "دج" next to every price …) and the language button never touched it.

   How it works (no page logic is changed):
     • In English mode every Arabic text node / placeholder / title / aria-label / alt that matches the table
       below is replaced by its English — on load, when the language is switched, AND whenever the page
       builds new HTML later (a MutationObserver translates it before the browser paints).
     • Switching back to Arabic restores the original text exactly.
     • The pairs already written in script.js (T.ar / T.en) are reused automatically, so a sentence is
       never translated twice in two different ways.
     • Text written by the store owner in the admin panel (product names, FAQ, …) has its own English fields
       there; this file never touches anything that is not an exact match of a text below.

   A new Arabic sentence added to index.html without a translation fails `node i18n.test.mjs`.
═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var AR = /[؀-ۿ]/;
  var norm = function (s) { return String(s).replace(/\s+/g, ' ').trim(); };

  /* ── 1) Arabic text exactly as written in the HTML  →  English ───────────────────────────────────── */
  var EN = {
    /* reset.html — password reset + account activation page */
    'إعادة تعيين كلمة المرور — Glitch Q': 'Reset your password — Glitch Q',
    'تفعيل الحساب — Glitch Q': 'Account activation — Glitch Q',
    'جارٍ التحقق من الرابط': 'Checking the link',
    'لحظة واحدة…': 'One moment…',
    'كلمة مرور جديدة': 'New password',
    'اختر كلمة مرور جديدة لحسابك، على ألا تقل عن 6 أحرف. هذا الرابط يعمل مرة واحدة فقط.': 'Choose a new password for your account (at least 6 characters). This link works only once.',
    'حفظ كلمة المرور': 'Save password',
    'تم تغيير كلمة المرور': 'Password changed',
    'حُفظت كلمة المرور الجديدة. يمكنك الآن تسجيل الدخول إلى حسابك بها.': 'Your new password is saved. You can now sign in to your account with it.',
    'الذهاب إلى المتجر': 'Go to the store',
    'تم تفعيل حسابك': 'Your account is activated',
    'تم تأكيد بريدك الإلكتروني. ارجع إلى المتجر وسجّل الدخول بالبريد وكلمة المرور.': 'Your e-mail is confirmed. Go back to the store and sign in with your e-mail and password.',
    'الذهاب إلى المتجر وتسجيل الدخول': 'Go to the store and sign in',
    'الرابط منتهي الصلاحية': 'The link has expired',
    'انتهت صلاحية رابط إعادة التعيين أو سبق استخدامه.': 'The reset link has expired or was already used.',
    'اطلب رابطاً جديداً من صفحة تسجيل الدخول في المتجر.': "Request a new link from the store's sign-in page.",
    'طلب رابط جديد': 'Request a new link',
    'العودة إلى المتجر': 'Back to the store',
    'كلمة المرور الجديدة': 'New password',
    'أعد كتابة كلمة المرور': 'Re-type the password',
    'تأكيد كلمة المرور': 'Confirm password',
    'تعذّر التحقق من الرابط': 'Could not verify the link',
    'حدث خطأ أثناء التحقق، وليس بالضرورة أن الرابط منتهي.': 'An error occurred during verification; the link has not necessarily expired.',
    'حاول مرة أخرى أو اطلب رابطاً جديداً.': 'Try again or request a new link.',
    'رابط التفعيل غير صالح': 'The activation link is not valid',
    'تعذّر تفعيل الحساب': 'Could not activate the account',
    'قد يكون الرابط استُخدم من قبل أو انتهت صلاحيته.': 'The link may have been used before, or it has expired.',
    'إن فعّلت حسابك سابقاً فسجّل الدخول مباشرة، وإن لم تفعّله فسجّل الدخول من المتجر وسنعرض لك زر إرسال رابط جديد.': 'If you already activated your account, just sign in. If not, sign in from the store and we will show you a button to send a new link.',
    'حدث خطأ أثناء التفعيل، وليس بالضرورة أن الرابط منتهي.': 'An error occurred during activation; the link has not necessarily expired.',
    'حاول مرة أخرى بعد قليل.': 'Please try again in a moment.',
    'تسجيل الدخول من المتجر': 'Sign in from the store',
    'كلمة المرور يجب أن تكون 6 أحرف على الأقل': 'The password must be at least 6 characters',
    'كلمتا المرور غير متطابقتين': 'The two passwords do not match',
    'جاري الحفظ...': 'Saving...',
    'انتهت صلاحية الرابط. اطلب رابطاً جديداً.': 'The link has expired. Request a new one.',
    'كلمة المرور ضعيفة جداً': 'The password is too weak',
    'حدث خطأ، حاول مرة أخرى': 'An error occurred, please try again',

    /* page title / meta */
    'Glitch Q | بطاقات PlayStation في الجزائر': 'Glitch Q | PlayStation Cards in Algeria',
    'Glitch Q — بطاقات PlayStation في الجزائر': 'Glitch Q — PlayStation Cards in Algeria',
    'بطاقات PlayStation في الجزائر': 'PlayStation Cards in Algeria',
    'Glitch Q · متجر PlayStation الرقمي في الجزائر': 'Glitch Q · Digital PlayStation Store in Algeria',

    /* consent banner */
    'قبل استخدام موقعنا، يرجى الموافقة على': 'Before using our site, please agree to the',

    /* sign-in / recovery */
    'استعادة الوصول لحسابك': 'Recover your account',
    'أدخل البريد المسجّل به وسنرسل لك رابطاً لاختيار كلمة مرور جديدة.': 'Enter your registered e-mail and we will send you a link to choose a new password.',
    'إرسال رابط الاستعادة': 'Send recovery link',
    '← العودة لتسجيل الدخول': '← Back to sign in',
    'تحقق من بريدك': 'Check your e-mail',
    'لم يصلك شيء؟ تفقّد مجلد الرسائل غير المرغوبة (Spam). الرابط صالح لمدة ساعة واحدة.': 'Nothing arrived? Check your Spam folder. The link is valid for one hour.',

    /* regions */
    'أوروبي': 'European', 'أمريكي': 'American', 'سعودي': 'Saudi', 'إماراتي': 'UAE',
    'SAR ر.س': 'SAR', 'AED د.إ': 'AED',

    /* account settings */
    'إعدادات الحساب': 'Account settings',
    'تخصيص': 'Customize',
    'الأمان': 'Security',
    'الاسم الظاهر': 'Display name',
    'يظهر في حسابك ولوحة المتصدرين (2–20 حرفاً).': 'Shown on your account and on the leaderboard (2–20 characters).',
    'الصورة الرمزية': 'Avatar',
    'اللون': 'Color',
    'القسم المفضل عند فتح المتجر': 'Favorite category when the store opens',
    'كل الأقسام': 'All categories',
    'إخفائي من لوحة المتصدرين': 'Hide me from the leaderboard',
    'لن يظهر اسمك للآخرين، وتبقى نقاطك محفوظة.': 'Your name will not be shown to others, and your points stay saved.',
    'حفظ التغييرات': 'Save changes',
    'تغيير كلمة المرور': 'Change password',
    'تنبيه الدخول من جهاز جديد': 'New-device sign-in alert',
    'نرسل لك بريداً عند تسجيل دخول إلى حسابك من جهاز جديد.': 'We e-mail you when your account is signed in from a new device.',
    'تسجيل الخروج من كل الأجهزة': 'Sign out of all devices',
    'ينهي جلسات حسابك على كل الأجهزة.': 'Ends your account sessions on every device.',

    /* order done + checkout */
    'تم استلام طلبك!': 'Order received!',
    'شكراً لثقتك بـ Glitch Q. طلبك الآن قيد المعالجة.': 'Thank you for trusting Glitch Q. Your order is now being processed.',
    'رقم الطلب': 'Order number',
    'تم استلام الطلب': 'Order received',
    'قيد التجهيز': 'Processing',
    'تسليم الكود': 'Code delivery',
    'تتبّع طلبك': 'Track your order',
    'متابعة التسوق': 'Continue shopping',
    'RIP للتحويل:': 'RIP for the transfer:',
    'التسليم يد بيد في': 'Hand delivery in',
    'ولاية تلمسان فقط': 'Tlemcen province only',
    'يد بيد في ولاية تلمسان فقط': 'Hand delivery in Tlemcen province only',
    'المجموع:': 'Total:',

    /* report a problem */
    'نوع المشكلة': 'Issue type',
    'مشكلة في الدفع': 'Payment issue',
    'لم أستلم الكود': 'I did not receive the code',
    'كود خاطئ': 'Wrong code',
    'مشكلة في الحساب': 'Account issue',
    'منتج غير صحيح': 'Wrong product',
    'أخرى': 'Other',
    'إرسال البلاغ': 'Submit report',

    /* terms + privacy (generated from the same source as the HTML; every line has its English) */
    'آخر تحديث: 28 نوفمبر 2026': 'Last updated: 28 November 2026',
    '1. القبول بالشروط والتعديلات': '1. Acceptance and changes',
    'باستخدامك لموقع Glitch Q أو إنشائك حساباً أو إتمامك طلباً، فإنك تقرّ بأنك قرأت هذه الشروط وسياسة الخصوصية ووافقت عليها. إن لم توافق فلا تستخدم الموقع.': 'By using the Glitch Q website, creating an account or placing an order, you confirm that you have read these terms and the Privacy Policy and agree to them. If you do not agree, please do not use the site.',
    'قد نعدّل هذه الشروط؛ ونذكر دائماً تاريخ آخر تحديث، وعند أي تغيير جوهري نطلب موافقتك من جديد قبل أن تتابع الاستخدام. التعديل لا يمسّ طلبات تمّت قبله.': 'We may change these terms. The date of the last update is always shown, and for any material change we ask for your agreement again before you continue. A change does not affect orders placed before it.',
    '2. الأهلية': '2. Eligibility',
    'الخدمة موجهة لمن بلغ 18 سنة. ومن لم يبلغها فلا يستخدمها إلا بعلم وليّ أمره وموافقته وتحت مسؤوليته، ويتحمّل الوليّ كل طلب يتم من حسابه.': 'The service is intended for people aged 18 or over. Anyone younger may use it only with the knowledge and consent of a parent or legal guardian, who is responsible for every order made from that account.',
    '3. الخدمات المقدمة': '3. Services provided',
    'يقدم متجر Glitch Q بطاقات PlayStation الرقمية واشتراكات PS Plus والألعاب الرقمية. جميع المنتجات أصلية ومرخصة.': 'Glitch Q sells digital PlayStation cards, PS Plus subscriptions and digital games. All products are genuine and licensed.',
    'متجر Glitch Q مستقل وغير تابع لشركة Sony Interactive Entertainment ولا مرتبط بها أو مفوَّض منها. PlayStation وPSN وPS Plus علامات تجارية تعود لأصحابها وتُستعمل هنا للتعريف بالمنتجات فقط.': 'Glitch Q is an independent store. It is not affiliated with, endorsed by or authorised by Sony Interactive Entertainment. PlayStation, PSN and PS Plus are trademarks of their owners and are used here only to identify the products.',
    '4. الأسعار والدفع': '4. Prices and payment',
    '• الأسعار بالدينار الجزائري وتشمل كل الرسوم المعروضة عند تأكيد الطلب. قد تتغير الأسعار بتغير الصرف أو سعر المورّد، والسعر المعتمد هو الظاهر لك لحظة تأكيد الطلب.': '• Prices are in Algerian dinars and include all fees shown when you confirm the order. Prices may change with exchange rates or supplier prices; the price that applies is the one shown at the moment you confirm.',
    '• BaridiMob عبر RIP: 00799999004390466974': '• BaridiMob via RIP: 00799999004390466974',
    '• يد بيد في ولاية تلمسان فقط.': '• Hand delivery in Tlemcen province only.',
    '• يجب رفع وصل الدفع عند الشراء عبر BaridiMob.': '• A payment receipt must be uploaded when paying via BaridiMob.',
    '• لا يُعدّ الطلب مؤكَّداً إلا بعد التحقق من الدفع. ويحق للمتجر رفض أي طلب أو وصل غير صحيح أو مشكوك فيه.': '• An order is not confirmed until the payment has been verified. The store may refuse any order or receipt that is incorrect or doubtful.',
    '5. سياسة التسليم': '5. Delivery policy',
    'يتم إرسال الكود خلال 5 إلى 60 دقيقة من التحقق من الدفع. قد يتأخر ذلك خارج ساعات العمل أو عند كثرة الطلبات أو تعطّل خدمات خارجية.': 'The code is sent within 5 to 60 minutes after the payment is verified. This may take longer outside working hours, when orders are heavy, or when an outside service is down.',
    'يصلك الكود في حسابك وعلى بريدك الإلكتروني؛ لذا تأكّد من صحة بريدك. وبعد إرسال الكود يُعدّ الطلب مُسلَّماً.': 'The code reaches you in your account and by e-mail, so please make sure your e-mail address is correct. Once the code has been sent, the order is considered delivered.',
    '6. سياسة الاسترجاع': '6. Refund policy',
    '•': '•',
    'لا يتم الاسترجاع بعد إرسال الكود': 'No refunds are given after the code is sent',
    'بأي حال، لأن الأكواد الرقمية لا يمكن إعادتها.': ', because digital codes cannot be returned.',
    '• في حالة الكود الخاطئ أو غير الصالح، يحق طلب الاستبدال خلال 24 ساعة بشرط عدم الاستخدام، وللمتجر التحقق من ذلك.': '• If the code is wrong or invalid, you may ask for a replacement within 24 hours, provided it has not been used, and the store may verify this.',
    '• إن تعذّر علينا تسليم طلب مدفوع لأي سبب من جانبنا، نردّ لك المبلغ كاملاً.': '• If we are unable to deliver a paid order for any reason on our side, we refund the full amount.',
    '7. نظام النقاط والمكافآت': '7. Points and rewards system',
    '• النقاط تُمنح للمشتريات الحقيقية المدفوعة والمُسلَّمة فقط، وتُحسب بنسبة يحدّدها المتجر وقد يعدّلها.': '• Points are awarded for real purchases that have been paid and delivered, at a rate set by the store, which may change it.',
    '• لا قيمة نقدية للنقاط؛ لا تُباع ولا تُحوَّل ولا تُستبدل بمال، وتُستعمل فقط في المكافآت المعروضة في الموقع.': '• Points have no cash value: they cannot be sold, transferred or exchanged for money, and can only be used for the rewards shown on the site.',
    '• قد تمنحك مستويات الحساب (مبتدئ، لاعب، محترف، أسطورة) نقاطاً إضافية على طلباتك القادمة؛ تُكتسب المستويات بعدد الطلبات المُسلَّمة أو قيمة المشتريات، وللمتجر تعديل شروطها مستقبلاً دون أثر على نقاط مكتسبة.': '• Account levels (Rookie, Player, Pro, Legend) may give you extra points on future orders. Levels are earned through delivered orders or purchase value, and the store may change their conditions in future without affecting points you have already earned.',
    '• قد لا تصبح النقاط المجانية (المهام اليومية والعجلة وغيرها) قابلة للاستبدال إلا بعد مشتريات مُسلَّمة، كما يوضّحه الموقع في صفحة النقاط.': '• Free points (daily missions, the wheel and similar) may become redeemable only after delivered purchases, as explained on the points page.',
    'تنتهي صلاحية النقاط': 'Points expire',
    'إذا لم يُسلَّم لك أي طلب خلال المدة المحدّدة (حالياً 12 شهراً)، ويجدّد كل طلب مُسلَّم هذه المدة. ويظهر لك تاريخ الانتهاء في صفحة النقاط.': 'if no order has been delivered to you within the stated period (currently 12 months); each delivered order renews it. The expiry date is shown on the points page.',
    '• المكافآت تخضع للتحقق قبل الإرسال، ويحق للمتجر إلغاء النقاط أو المكافآت الناتجة عن تحايل أو عن طلب أُلغي أو استُرجع.': '• Rewards are verified before they are delivered. The store may cancel points or rewards obtained through fraud or from an order that was cancelled or refunded.',
    '• يجوز للمتجر إيقاف منح النقاط مؤقتاً أو تعديل قواعدها، ويُعلَن ذلك في الموقع.': '• The store may pause awarding points or change the rules; this is announced on the site.',
    '8. الرسائل والإشعارات': '8. Messages and notifications',
    'رسائل الخدمة': 'Service messages',
    '(تأكيد الحساب، أكواد الطلبات وحالتها، تنبيهات الأمان) ضرورية لتقديم الخدمة وتصلك ما دام لك حساب.': '(account confirmation, order codes and status, security alerts) are necessary to provide the service and reach you as long as you have an account.',
    'الرسائل الترويجية': 'Promotional messages',
    '(عروض، تذكير بطلب لم يكتمل، تنبيه قرب انتهاء النقاط، رسالة عودة): لا نرسلها بالبريد إلا بموافقتك الصريحة المنفصلة (خانة غير مفعّلة مسبقاً). يمكنك سحب الموافقة في أي وقت من صفحة النقاط أو برابط «إيقاف» في كل رسالة، فيتوقف الإرسال فوراً.': '(offers, a reminder about an order you did not finish, a points-expiry alert, a welcome-back note): we e-mail these only with your separate, explicit consent (an unticked box). You can withdraw it at any time from the points page or with the “stop” link in every message, and sending stops immediately.',
    '• قد نعرض لك داخل حسابك تنبيهات عن رصيدك ومستواك وطلباتك. نلتزم بحدّ أقصى للرسائل وبعدم الإرسال ليلاً.': '• We may show alerts in your account about your balance, level and orders. We limit how often we write to you and do not send messages at night.',
    '9. حسابك وأمانه': '9. Your account and its security',
    '• أنت مسؤول عن سرية بيانات دخولك وعن كل نشاط يتم من حسابك. حساب واحد لكل بريد إلكتروني، ولا يجوز مشاركة الحساب.': '• You are responsible for keeping your login details secret and for all activity under your account. One account per e-mail address; accounts may not be shared.',
    '• نُنبّهك عند الدخول من جهاز جديد؛ وإن شككت في اختراق حسابك فاخرج من كل الأجهزة وبلّغنا فوراً.': '• We alert you when someone signs in from a new device. If you suspect your account has been compromised, sign out of all devices and tell us immediately.',
    '10. السلوك المحظور': '10. Prohibited conduct',
    'يُحظر: إساءة استخدام الكوبونات، إنشاء حسابات وهمية أو متعددة، تقديم معلومات دفع أو وصولات مزيفة، محاولة الاحتيال على نظام الإحالات أو النقاط، استعمال أسماء مسيئة أو سياسية أو منتحلة لشخص آخر، ومحاولة اختراق الموقع أو تجاوز حمايته.': 'Prohibited: abusing coupons, creating fake or multiple accounts, providing false payment information or forged receipts, attempting to defraud the referral or points systems, using offensive, political or impersonating names, and trying to break into the site or bypass its protections.',
    'عند المخالفة يحق للمتجر رفض الطلب أو إلغاءه، وإلغاء النقاط، وتعليق الحساب أو حظره مؤقتاً أو نهائياً، دون المساس بحقه في اللجوء إلى القضاء.': 'In case of a breach the store may refuse or cancel the order, cancel points, and suspend or ban the account temporarily or permanently, without prejudice to its right to go to court.',
    '11. الفاتورة': '11. Invoice',
    'بعد التسليم يمكنك تنزيل وصل (فاتورة) بطلبك أو إرساله إلى بريدك. هو وصل تأكيد لعملية شراء رقمية وليس فاتورة ضريبية رسمية ما لم يُذكر خلاف ذلك، ولا يتضمن أكواد البطاقات حفاظاً على أمانها.': 'After delivery you can download a receipt (invoice) for your order or send it to your e-mail. It is a confirmation of a digital purchase and not an official tax invoice unless stated otherwise, and it does not include card codes, to keep them safe.',
    '12. حدود المسؤولية': '12. Limitation of liability',
    'لا يتحمل المتجر المسؤولية عن خسارة ناجمة عن اختيار ريجن خاطئ.': 'The store is not responsible for any loss caused by choosing the wrong region.',
    'ولا يتحمل المتجر كذلك ما يقع خارج سيطرته: قرارات شركة Sony أو متجر PlayStation (مثل تقييد حساب PSN أو تغيير الأسعار والسياسات)، أو تعطّل خدمات الإنترنت والدفع والاستضافة، أو القوة القاهرة. وفي كل الأحوال لا تتجاوز مسؤوليته قيمة الطلب المعني، وذلك بالقدر الذي يسمح به القانون الجاري به العمل.': 'Nor is the store responsible for what is outside its control: decisions by Sony or the PlayStation store (such as restricting a PSN account or changing prices and policies), failures of internet, payment or hosting services, or force majeure. In every case its liability does not exceed the value of the order concerned, to the extent the applicable law allows.',
    '13. القانون المطبّق والنزاعات': '13. Governing law and disputes',
    'تخضع هذه الشروط للقانون الجزائري. نسعى أولاً إلى حلّ أي خلاف ودياً عبر التواصل معنا، وإن تعذّر ذلك فالاختصاص للمحاكم الجزائرية المختصة.': 'These terms are governed by Algerian law. We first try to settle any dispute amicably by contacting us; failing that, the competent Algerian courts have jurisdiction.',
    '14. التواصل': '14. Contact',
    'glitchq1q@gmail.com · واتساب: 213658996502': 'glitchq1q@gmail.com · WhatsApp: 213658996502',
    '1. من نحن': '1. Who we are',
    'متجر Glitch Q، تلمسان، الجزائر، يديره صاحبه، وهو المسؤول عن معالجة بياناتك الشخصية الموضّحة هنا.': 'Glitch Q, Tlemcen, Algeria, run by its owner, who is responsible for processing the personal data described here.',
    '2. المعلومات التي نجمعها': '2. Information we collect',
    '• بيانات الحساب: الاسم الأول واللقب والبريد الإلكتروني (وحساب Google إن دخلتَ به). كلمات المرور تحميها Firebase Auth ولا نراها.': '• Account data: first name, last name, nickname and e-mail address (and your Google account if you sign in with it). Passwords are protected by Firebase Auth and we cannot see them.',
    '• بيانات المعاملات: سجل الطلبات والمبالغ، ورقم الهاتف والمنطقة عند التسليم يداً بيد، وصورة وصل الدفع عند الدفع عبر BaridiMob.': '• Transaction data: order history and amounts, your phone number and area for hand delivery, and the payment-receipt image when you pay via BaridiMob.',
    '• النقاط والنشاط: رصيد النقاط والمستوى والإحالات والمهام والمفضلة والإشعارات وتفضيلات اللغة والعملة والمنطقة.': '• Points and activity: points balance and level, referrals, missions, favourites, notifications, and language, currency and region preferences.',
    '• منع الاحتيال: معرّف عشوائي لجهازك يُحفظ في متصفحك، ومُجزَّآت (غير مقروءة) لرقم هاتفك وبريدك واسم المرسل وعنوان IP ولصورة وصل الدفع (وليس الصورة نفسها)، نقارن بها لكشف الوصل المكرّر والحسابات المتعددة لشخص واحد وإساءة استخدام النقاط والكوبونات. قد نوقف طلباً تظهر عليه مؤشرات خطر لمراجعته يدوياً قبل تسليمه، ولا نرفض طلباً آلياً إلا في حالات واضحة (وصل استُخدم من قبل أو تجاوز الحدّ اليومي للطلبات). يمكنك الاعتراض على أي قرار بمراسلتنا.': '• Fraud prevention: a random device ID kept in your browser, and hashed (unreadable) values of your phone number, e-mail, sender name, IP address and payment-receipt image (not the image itself), which we compare to detect a receipt used twice, several accounts belonging to one person, and abuse of points and coupons. We may put an order that shows risk signals on hold for manual review before delivering it, and we only refuse an order automatically in clear cases (a receipt already used, or the daily order limit exceeded). You can contest any decision by contacting us.',
    '• سجلات منع الاحتيال: تُحذف تلقائياً (مؤشرات الشبكة بعد 3 أيام، والتنبيهات بعد 4 أشهر، وبصمات الوصل والجهاز والهاتف بعد نحو 13 شهراً)، وتُحذف أعلام حسابك منها عند حذفه.': '• Fraud-prevention records: deleted automatically (network indicators after 3 days, alerts after 4 months, receipt, device and phone fingerprints after about 13 months); the flags on your account are deleted when the account is deleted.',
    'آخر تحديث: 2 ديسمبر 2026': 'Last updated: 2 December 2026',
    '• الأمان: بصمة مُجزَّأة (غير مقروءة) لجهازك لتنبيهك عند دخول من جهاز جديد ولمنع الاحتيال، وعنوان IP لتحديد الطلبات المتكررة وكشف إساءة الاستخدام.': '• Security: a hashed (unreadable) fingerprint of your device to alert you about sign-ins from a new device and to prevent fraud, and your IP address to limit repeated requests and detect abuse.',
    '• السلة: حين تفتح صفحة الدفع وأنت مسجَّل نحفظ في حسابك اسم المنتج والمجموع فقط لنذكّرك مرة واحدة إن لم تُكمل الطلب، وتُمسح عند إتمام أي طلب.': '• Cart: when you open the checkout while signed in, we keep only the product name and total in your account, to remind you once if you do not finish the order; it is erased when any order is completed.',
    '• سجل الموافقات: وقت موافقتك على الشروط وعلى الرسائل الترويجية، ونسخة النص ومصدر الموافقة، وبصمة مُجزَّأة لعنوان IP (لا نحفظ العنوان الخام).': '• Consent record: when you agreed to the terms and to promotional messages, the text version and the source of the consent, and a hashed IP fingerprint (we do not store the raw address).',
    '• لا نجمع بيانات بطاقتك المصرفية: الدفع يتم عبر BaridiMob أو يداً بيد خارج الموقع.': '• We do not collect your bank-card details: payment is made via BaridiMob or by hand, outside the site.',
    '3. كيف نستخدم معلوماتك ولماذا': '3. How and why we use your information',
    '• معالجة الطلبات وإرسال الأكواد وإصدار الفواتير (لتنفيذ طلبك).': '• Processing orders, sending codes and issuing invoices (to carry out your order).',
    '• تشغيل حسابك ونظام النقاط والمستويات والمكافآت (لتقديم الخدمة التي طلبتها).': '• Running your account and the points, levels and rewards system (to provide the service you asked for).',
    '• منع الاحتيال والتلاعب بنظام النقاط وحماية الحسابات (مصلحة مشروعة لنا ولك).': '• Preventing fraud and manipulation of the points system and protecting accounts (a legitimate interest of ours and yours).',
    '• رسائل الخدمة، والرسائل الترويجية': '• Service messages, and promotional messages',
    'فقط بموافقتك': 'only with your consent',
    'التي يمكنك سحبها في أي وقت.': ', which you can withdraw at any time.',
    '• المحاسبة والالتزامات القانونية وتحسين الخدمات.': '• Accounting, legal obligations and improving our services.',
    '4. مشاركة البيانات ومزوّدو الخدمة': '4. Data sharing and service providers',
    'لا نبيع بياناتك لأي طرف ثالث.': 'We never sell your data to any third party.',
    'نستعين بمزوّدين لتشغيل الخدمة، وكل منهم يتلقى ما يلزمه فقط:': 'We use providers to run the service, and each receives only what it needs:',
    '• Google Firebase: تسجيل الدخول وقاعدة البيانات.': '• Google Firebase: sign-in and the database.',
    '• Cloudflare: الخادم الوسيط الذي يعالج الطلبات والنقاط والرسائل.': '• Cloudflare: the intermediary server that handles orders, points and messages.',
    '• Brevo: إرسال رسائل البريد (أكواد الطلبات، تأكيد الحساب، الفواتير، والرسائل الترويجية للموافقين).': '• Brevo: sending e-mail (order codes, account confirmation, invoices, and promotional messages to those who agreed).',
    '• Telegram: تنبيه صاحب المتجر بالطلبات الجديدة، وتتضمن تفاصيل الطلب لتنفيذه.': '• Telegram: alerting the store owner about new orders, including the order details needed to fulfil them.',
    '• GitHub Pages وCloudflare CDN: استضافة صفحات الموقع وخطوطه وأيقوناته، وقد يظهر لهم عنوان IP عند التحميل.': '• GitHub Pages and Cloudflare CDN: hosting the site’s pages, fonts and icons; they may see your IP address when you load them.',
    'ولا نكشف بياناتك لغير هؤلاء إلا بطلب قانوني من جهة مختصة.': 'We do not disclose your data to anyone else except on a lawful request from a competent authority.',
    '5. النقل خارج الجزائر': '5. Transfers outside Algeria',
    'هؤلاء المزوّدون يعملون على خوادم خارج الجزائر. بموافقتك على هذه السياسة وإنشاء حسابك فإنك توافق صراحةً على نقل بياناتك إليهم للأغراض المذكورة أعلاه فقط.': 'These providers operate servers outside Algeria. By agreeing to this policy and creating your account, you expressly consent to your data being transferred to them for the purposes above only.',
    '6. مدة الاحتفاظ': '6. How long we keep data',
    '• بيانات الحساب: ما دام حسابك قائماً.': '• Account data: as long as your account exists.',
    '• الطلبات ووصولات الدفع والفواتير: المدة اللازمة للمحاسبة وحلّ النزاعات والوفاء بالتزاماتنا القانونية، ثم تُحذف أو تُجهَّل.': '• Orders, payment receipts and invoices: for as long as needed for accounting, settling disputes and meeting our legal obligations, then deleted or anonymised.',
    '• سجل الموافقات: ما دام لازماً لإثباتها.': '• Consent record: as long as needed to prove it.',
    '• عند حذف حسابك نمسح بياناتك، ونحتفظ فقط بما يوجبه القانون.': '• When you delete your account we erase your data, keeping only what the law requires.',
    '7. حقوقك': '7. Your rights',
    '• الاطلاع على بياناتك وتصحيحها وحذفها، والاعتراض على معالجتها لأسباب مشروعة.': '• Access, correct and delete your data, and object to its processing on legitimate grounds.',
    '• الاعتراض على الرسائل الترويجية وسحب موافقتك في أي وقت (من صفحة النقاط أو برابط «إيقاف» في الرسالة) دون أن يمس ذلك ما سبق.': '• Object to promotional messages and withdraw your consent at any time (from the points page or with the “stop” link in the message), without affecting what happened before.',
    '• نستجيب لطلباتك مجاناً، وطلبات التصحيح في أجل لا يتجاوز 10 أيام.': '• We answer your requests free of charge, and correction requests within 10 days at most.',
    '• يحق لك تقديم شكوى إلى السلطة الوطنية لحماية المعطيات ذات الطابع الشخصي في الجزائر.': '• You may lodge a complaint with Algeria’s national authority for the protection of personal data.',
    '8. أمان البيانات': '8. Data security',
    '• تشفير SSL لجميع الاتصالات.': '• SSL encryption for all connections.',
    '• كلمات المرور محمية عبر Firebase Auth، ونقيّد الوصول إلى بياناتك بحيث لا يصل إليها إلا أنت وصاحب المتجر.': '• Passwords are protected by Firebase Auth, and access to your data is restricted so that only you and the store owner can reach it.',
    '• لا يوجد نظام آمن بالكامل؛ وإن وقع اختراق مؤثر على بياناتك نبلغك به.': '• No system is completely secure; if a breach affecting your data occurs, we will tell you.',
    '9. التخزين المحلي': '9. Local storage',
    'نستعمل التخزين المحلي في متصفحك لحفظ موافقتك ولغتك وعملتك ومنطقتك وجلسة دخولك، وهو ضروري لعمل الموقع. لا نستعمل كوكيز إعلانية ولا أدوات تتبّع من أطراف ثالثة.': 'We use your browser’s local storage to remember your consent, language, currency, region and sign-in session, which the site needs in order to work. We use no advertising cookies and no third-party tracking tools.',
    '10. القاصرون': '10. Minors',
    'الخدمة موجهة لمن بلغ 18 سنة؛ ولا يستخدمها من هو أصغر إلا بموافقة وليّ أمره، وللوليّ طلب الاطلاع على بياناته أو حذفها.': 'The service is for people aged 18 or over; younger users may use it only with a guardian’s consent, and the guardian may ask to see or delete their data.',
    '11. التعديل والتواصل': '11. Changes and contact',
    'نذكر تاريخ آخر تحديث، وعند تغيير جوهري نطلب موافقتك من جديد. للتواصل وممارسة حقوقك: glitchq1q@gmail.com': 'We show the date of the last update and, for a material change, ask for your agreement again. To contact us or exercise your rights: glitchq1q@gmail.com',

    /* about */
    'عن الفريق': 'About the team',
    'متجر بطاقات PlayStation الرقمية في الجزائر، من تلمسان': 'The digital PlayStation card store in Algeria, from Tlemcen',
    'متجر بطاقات PlayStation الرقمية في الجزائر، من تلمسان.': 'The digital PlayStation card store in Algeria, from Tlemcen.',
    'قصتنا': 'Our story',
    'بدأت فكرة Glitch Q من شغف حقيقي بعالم الألعاب. نحن مجموعة من الشباب الجزائري الذين قرروا إنشاء منصة موثوقة تخدم مجتمع الجيمرز الجزائري.': 'Glitch Q started from a real passion for gaming. We are a group of young Algerians who set out to build a trusted platform that serves the Algerian gaming community.',
    'مهمتنا': 'Our mission',
    'تقديم أفضل بطاقات PlayStation بأسعار تنافسية مع ضمان أعلى مستوى من الأمان والسرعة.': 'To offer the best PlayStation cards at competitive prices, with the highest level of security and speed.',
    'قيمنا': 'Our values',
    'السرعة': 'Speed',
    'التسليم خلال 5 إلى 60 دقيقة بعد التحقق من الدفع': 'Delivery within 5 to 60 minutes after payment verification',
    'الدفع عبر بريدي موب أو يدًا بيد': 'Pay via BaridiMob or by hand',
    'الجودة': 'Quality',
    'أكواد أصلية تصلك على حسابك وبريدك': 'Genuine codes delivered to your account and e-mail',
    'الثقة': 'Trust',
    'خدمة عملاء دائمة': 'Customer service that is always there',
    'تواصل معنا': 'Contact us',
    'واتساب: 213658996502': 'WhatsApp: 213658996502',
    'تلمسان، الجزائر': 'Tlemcen, Algeria',

    /* home / rewards / profile / support / footer */
    'خصم على جميع البطاقات': 'Discount on all cards',
    'استخدم الكود:': 'Use code:',
    '🥉 مبتدئ': '🥉 Beginner',
    'سبين يومي مجاني — اربح نقاطاً إضافية!': 'Free daily spin — win extra points!',
    'افتح العجلة': 'Open the wheel',
    'تسجيل يومي': 'Daily check-in',
    'استلام مكافأة اليوم': "Claim today's reward",
    'المهام اليومية': 'Daily missions',
    'دعوة الأصدقاء': 'Invite friends',
    '⚠️ لا يعمل مع حسابات من نفس الجهاز أو الشبكة': '⚠️ Does not work with accounts from the same device or network',
    'مكافآت النقاط': 'Points rewards',
    'شاراتي': 'My badges',
    'لوحة الصدارة': 'Leaderboard',
    'مرحباً': 'Hello',
    'الإعدادات': 'Settings',
    'تحدث مع بوت الدعم الذكي لحل مشكلتك': 'Chat with the smart support bot to solve your issue',
    'glitchq1q@gmail.com — يفتح تطبيق البريد فوراً': 'glitchq1q@gmail.com — opens your mail app instantly',
    'روابط سريعة': 'Quick links',
    'مساعدة': 'Help',
    'واتساب المباشر': 'Direct WhatsApp',
    'طرق الدفع': 'Payment methods',

    /* placeholders */
    'مثال: ProGamer': 'e.g. ProGamer',
    'كلمة المرور الحالية': 'Current password',
    'كلمة المرور الجديدة (8 أحرف على الأقل)': 'New password (at least 8 characters)',
    'تأكيد كلمة المرور الجديدة': 'Confirm new password',
    'رقم الهاتف': 'Phone number',
    'عنوان المشكلة': 'Issue title',
    'وصف المشكلة بالتفصيل...': 'Describe the issue in detail...',
    'رقم الطلب (إن وجد)': 'Order number (if any)',
    'ابحث عن بطاقات، ألعاب، اشتراكات...': 'Search cards, games, subscriptions...'
  };

  /* ── 2) patterns for text the page builds with numbers in it ───────────────────────────────────── */
  var RX = [
    [/(\d[\d.,٫٬]*)\s*دج/g, '$1 DZD'],                       // 1,500 دج  →  1,500 DZD
    [/(^|[^؀-ۿ\w])دج(?![؀-ۿ])/g, '$1DZD']          // the bare unit
  ];

  /* ── 3) reuse every Arabic/English pair already written in script.js (T.ar / T.en) ──────────────── */
  function fromT() {
    try {
      if (typeof T === 'undefined' || !T.ar || !T.en) return;
      for (var k in T.ar) {
        if (typeof T.ar[k] === 'string' && typeof T.en[k] === 'string') {
          var n = norm(T.ar[k]);
          if (n && !Object.prototype.hasOwnProperty.call(EN, n)) EN[n] = T.en[k];
        }
      }
    } catch (e) { /* the page still works without it */ }
  }

  /* English for one piece of text, or null when there is nothing to change. Whitespace around it is kept. */
  function tr(s) {
    if (!s || !AR.test(s)) return null;
    var n = norm(s);
    if (Object.prototype.hasOwnProperty.call(EN, n)) {
      var lead = /^\s*/.exec(s)[0], trail = /\s*$/.exec(s)[0];
      return lead + EN[n] + trail;
    }
    var out = s;
    for (var i = 0; i < RX.length; i++) out = out.replace(RX[i][0], RX[i][1]);
    return out === s ? null : out;
  }

  var core = { EN: EN, RX: RX, tr: tr, norm: norm, fromT: fromT, AR: AR };
  if (typeof globalThis !== 'undefined') globalThis.gqI18n = core;
  if (typeof document === 'undefined' || !document.documentElement) return;   // (the unit test loads the tables only)

  /* ═══ the engine ═══════════════════════════════════════════════════════════════════════════════ */
  var ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];
  var SKIP = /^(SCRIPT|STYLE|NOSCRIPT|TEXTAREA|CODE|PRE)$/;
  var lang = 'ar', busy = false;
  var textOrig = new WeakMap(), textList = [];      /* node → { o: Arabic original, t: the English we wrote } */
  var attrOrig = new WeakMap(), attrList = [];      /* element → { attr: { o, t } } */
  var metaOrig = [];

  function skipEl(el) { return !el || SKIP.test(el.tagName) || (el.closest && el.closest('[data-no-i18n]')); }

  function doText(node) {
    var v = node.nodeValue;
    if (!v || !AR.test(v)) return;
    var p = node.parentNode;
    if (p && p.nodeType === 1 && skipEl(p)) return;
    var out = tr(v);
    if (out == null || out === v) return;
    if (!textOrig.has(node)) textList.push(node);
    textOrig.set(node, { o: v, t: out });
    node.nodeValue = out;
  }
  function doAttrs(el) {
    if (!el.getAttribute || (el.closest && el.closest('[data-no-i18n]')) || /^(SCRIPT|STYLE)$/.test(el.tagName)) return;   // (a textarea's placeholder is ours; only what the visitor typed is not)
    for (var i = 0; i < ATTRS.length; i++) {
      var a = ATTRS[i], v = el.getAttribute(a);
      if (!v || !AR.test(v)) continue;
      var out = tr(v);
      if (out == null || out === v) continue;
      var rec = attrOrig.get(el);
      if (!rec) { rec = {}; attrOrig.set(el, rec); attrList.push(el); }
      rec[a] = { o: v, t: out };
      el.setAttribute(a, out);
    }
  }
  function walk(root) {
    if (root.nodeType === 3) { doText(root); return; }
    if (root.nodeType !== 1 || skipEl(root)) return;
    doAttrs(root);
    var els = root.querySelectorAll('*');
    for (var i = 0; i < els.length; i++) doAttrs(els[i]);
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null), n;
    while ((n = w.nextNode())) doText(n);
  }

  function doHead() {
    try {
      if (!metaOrig.length) {
        metaOrig.push({ el: null, v: document.title });
        var ms = document.querySelectorAll('meta[name="description"],meta[property="og:title"],meta[property="og:description"],meta[name="twitter:title"],meta[name="twitter:description"]');
        for (var i = 0; i < ms.length; i++) metaOrig.push({ el: ms[i], v: ms[i].getAttribute('content') });
      }
      metaOrig.forEach(function (m) {
        var out = tr(m.v);
        if (out == null) return;
        if (m.el) m.el.setAttribute('content', out); else document.title = out;
      });
    } catch (e) { /* cosmetic only */ }
  }
  function undoHead() {
    metaOrig.forEach(function (m) { if (m.v == null) return; if (m.el) m.el.setAttribute('content', m.v); else document.title = m.v; });
  }

  function toEnglish() {
    busy = true;
    try { fromT(); doHead(); walk(document.body); }
    finally { busy = false; if (mo) mo.takeRecords(); }
  }
  function toArabic() {
    busy = true;
    try {
      /* put the Arabic back only where the text is still exactly what we wrote (never over something the page has just rewritten) */
      textList.forEach(function (n) { var r = textOrig.get(n); if (r && n.isConnected && n.nodeValue === r.t) n.nodeValue = r.o; });
      attrList.forEach(function (el) { var rec = attrOrig.get(el); if (rec && el.isConnected) for (var a in rec) if (el.getAttribute(a) === rec[a].t) el.setAttribute(a, rec[a].o); });
      textList = []; attrList = []; textOrig = new WeakMap(); attrOrig = new WeakMap();
      undoHead();
    } finally { busy = false; if (mo) mo.takeRecords(); }
  }
  function sync(l) {
    l = l === 'en' ? 'en' : 'ar';
    if (l === lang && l !== 'en') return;
    lang = l;
    var root = document.documentElement;
    if (root.hasAttribute('data-i18n-dir')) {            /* stand-alone pages (reset.html) have no applyTranslations() to flip the direction */
      var d = l === 'en' ? 'ltr' : 'rtl';
      if (root.getAttribute('dir') !== d) root.setAttribute('dir', d);
      if (root.getAttribute('lang') !== l) root.setAttribute('lang', l);
    }
    if (l === 'en') toEnglish(); else toArabic();
  }

  /* new HTML built later (cards, toasts, modals, notifications …) is translated before the browser paints */
  var mo = new MutationObserver(function (list) {
    if (lang !== 'en' || busy) return;
    busy = true;
    try {
      for (var i = 0; i < list.length; i++) {
        var m = list[i];
        if (m.type === 'childList') { for (var j = 0; j < m.addedNodes.length; j++) walk(m.addedNodes[j]); }
        else if (m.type === 'characterData') doText(m.target);
        else if (m.type === 'attributes') doAttrs(m.target);
      }
      if (textList.length > 4000) textList = textList.filter(function (n) { return n.isConnected; });   // forget nodes the page threw away
    } finally { busy = false; mo.takeRecords(); }
  });

  function start() {
    var saved = null;
    try { saved = localStorage.getItem('gq_lang'); } catch (e) {}
    var q = /[?&]lang=(en|ar)\b/.exec(location.search);
    var htmlLang = document.documentElement.getAttribute('lang');
    sync(q ? q[1] : (saved === 'en' || saved === 'ar') ? saved : (htmlLang === 'en' ? 'en' : 'ar'));
    mo.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    /* the language button changes <html lang>: that is our signal to translate / restore */
    new MutationObserver(function () { sync(document.documentElement.getAttribute('lang')); })
      .observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    var te = document.querySelector('title');
    if (te) new MutationObserver(function () { if (lang !== 'en') return; var o = tr(document.title); if (o != null && o !== document.title) document.title = o; })
      .observe(te, { childList: true, characterData: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

  core.sync = sync;
})();
