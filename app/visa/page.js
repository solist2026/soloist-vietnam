import Link from 'next/link';
import VisaFaq from './VisaFaq';
import VisaStickyButton from './VisaStickyButton';

export const metadata = {
  title: "ויזה לווייטנאם | סוליסט",
  description: "שירות הגשת ויזה לווייטנאם לישראלים. מחיר הכל-כלול, מענה בעברית. החל מ-150 ₪.",
};

const WHATSAPP_HREF = "https://wa.me/972505573533";
const WHATSAPP_DISPLAY = "050-557-3533";
const EMAIL_HREF = "mailto:soloistour@gmail.com";
const EMAIL_DISPLAY = "soloistour@gmail.com";

export default function VisaPage() {
  return (
    <div className="inner-page min-h-screen">

      {/* ══ 1. HERO ══ */}
      <section className="bg-[#1A2535] pt-[88px] pb-12 px-4">
        <div className="max-w-2xl mx-auto text-center">
          <p className="text-orange-400 text-xs font-bold tracking-widest uppercase mb-4">ויזה לווייטנאם</p>
          <h1 className="text-4xl md:text-5xl font-black text-white leading-tight mb-4">
            הגשנו ויזה לאלפי ישראלים.<br className="hidden md:block" /> ניגש יחד עם זה
          </h1>
          <p className="text-white/70 text-base md:text-lg leading-relaxed mb-6 max-w-xl mx-auto">
            אתם ממלאים שאלון קצר, אנחנו מגישים, בודקים ומעדכנים. הוויזה מגיעה ל-PDF שלכם.
          </p>

          {/* Price chips */}
          <div className="flex justify-center gap-4 flex-wrap mb-8 text-sm">
            <div className="bg-white/10 rounded-2xl px-5 py-3 border border-white/20 text-center">
              <div className="text-white/60 text-xs mb-1">כניסה אחת</div>
              <div className="text-white font-black text-2xl">150 ₪</div>
              <div className="text-white/50 text-xs mt-0.5">הכל כלול</div>
            </div>
            <div className="bg-white/10 rounded-2xl px-5 py-3 border border-white/20 text-center">
              <div className="text-white/60 text-xs mb-1">כניסות מרובות</div>
              <div className="text-white font-black text-2xl">230 ₪</div>
              <div className="text-white/50 text-xs mt-0.5">הכל כלול</div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link
              id="visa-hero-cta"
              href="/visa/apply"
              className="inline-flex items-center justify-center gap-2 bg-orange-500 hover:bg-orange-600 active:bg-orange-700 text-white font-bold px-8 py-4 rounded-2xl text-base transition-colors"
              style={{ minHeight: '52px' }}
            >
              <span>להגשת הוויזה שלי</span>
              <span>←</span>
            </Link>
            <a
              href={WHATSAPP_HREF}
              className="inline-flex items-center justify-center gap-2 bg-white/10 hover:bg-white/20 text-white font-semibold px-6 py-4 rounded-2xl text-sm border border-white/20 transition-colors"
              style={{ minHeight: '52px' }}
            >
              <span>שאלה? כתבו לנו</span>
            </a>
          </div>
        </div>
      </section>

      {/* ══ 2. VISA TYPE CARDS ══ */}
      <section className="max-w-2xl mx-auto px-4 py-10">
        <h2 className="text-2xl font-black text-[#1A2535] mb-2 text-center">בחרו את סוג הוויזה</h2>
        <p className="text-slate-500 text-sm text-center mb-6">שני הסוגים תקפים ל-90 יום ממועד הכניסה הראשונה</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

          {/* Single entry */}
          <div className="bg-[#F2F1EB] border border-[#E5E4DC] rounded-3xl p-6 flex flex-col gap-4">
            <div>
              <div className="text-xs text-slate-500 uppercase tracking-wide font-bold mb-1">כניסה אחת</div>
              <div className="text-3xl font-black text-[#1A2535]">150 ₪</div>
              <div className="text-xs text-slate-500 mt-1">כולל אגרה ממשלתית + שירות</div>
            </div>
            <ul className="text-sm text-slate-600 space-y-1.5">
              <li className="flex items-start gap-2"><span className="text-green-500 mt-0.5 flex-shrink-0">✓</span> כניסה אחת לווייטנאם</li>
              <li className="flex items-start gap-2"><span className="text-green-500 mt-0.5 flex-shrink-0">✓</span> תוקף 90 יום ממועד הכניסה</li>
              <li className="flex items-start gap-2"><span className="text-green-500 mt-0.5 flex-shrink-0">✓</span> מתאים למי שנשאר בווייטנאם לאורך כל הטיול</li>
            </ul>
            <Link
              href="/visa/apply?type=single"
              className="mt-auto inline-flex items-center justify-center gap-2 bg-[#1A2535] hover:bg-[#243348] text-white font-bold px-5 py-3.5 rounded-2xl text-sm transition-colors"
              style={{ minHeight: '48px' }}
            >
              <span>בחרו כניסה אחת</span>
              <span>←</span>
            </Link>
          </div>

          {/* Multiple entry */}
          <div className="bg-[#1A2535] border border-[#1A2535] rounded-3xl p-6 flex flex-col gap-4 relative overflow-hidden">
            <div className="absolute top-4 left-4">
              <span className="bg-orange-500 text-white text-xs font-bold px-2.5 py-1 rounded-full">מומלץ</span>
            </div>
            <div>
              <div className="text-xs text-white/60 uppercase tracking-wide font-bold mb-1">כניסות מרובות</div>
              <div className="text-3xl font-black text-white">230 ₪</div>
              <div className="text-xs text-white/50 mt-1">כולל אגרה ממשלתית + שירות</div>
            </div>
            <ul className="text-sm text-white/80 space-y-1.5">
              <li className="flex items-start gap-2"><span className="text-green-400 mt-0.5 flex-shrink-0">✓</span> כניסות ללא הגבלה לווייטנאם</li>
              <li className="flex items-start gap-2"><span className="text-green-400 mt-0.5 flex-shrink-0">✓</span> תוקף 90 יום ממועד הכניסה</li>
              <li className="flex items-start gap-2"><span className="text-green-400 mt-0.5 flex-shrink-0">✓</span> גמישות מלאה — ניתן לצאת ולחזור</li>
              <li className="flex items-start gap-2"><span className="text-green-400 mt-0.5 flex-shrink-0">✓</span> אידיאלי למסלולים עם קמבודיה, לאוס וכו'</li>
            </ul>
            <Link
              href="/visa/apply?type=multiple"
              className="mt-auto inline-flex items-center justify-center gap-2 bg-orange-500 hover:bg-orange-600 text-white font-bold px-5 py-3.5 rounded-2xl text-sm transition-colors"
              style={{ minHeight: '48px' }}
            >
              <span>בחרו כניסות מרובות</span>
              <span>←</span>
            </Link>
          </div>

        </div>
      </section>

      {/* ══ 3. VALUE PROPS ══ */}
      <section className="bg-[#F2F1EB] border-y border-[#E5E4DC] py-10 px-4">
        <div className="max-w-2xl mx-auto">
          <h2 className="text-xl font-black text-[#1A2535] text-center mb-6">למה להגיש דרכנו?</h2>
          <div className="grid grid-cols-2 gap-3">
            {[
              { icon: "💬", title: "מענה בעברית", desc: "מלתחילה ועד קבלת הוויזה" },
              { icon: "✅", title: "בדיקה לפני ההגשה", desc: "אנחנו בודקים שהכל תקין לפני שמגישים" },
              { icon: "📋", title: "מעקב ועדכון", desc: "מעדכנים אתכם בכל שלב בתהליך" },
              { icon: "💰", title: "הכל כלול במחיר", desc: "אגרה ממשלתית + שירות, ללא הפתעות" },
            ].map((item) => (
              <div key={item.title} className="bg-white rounded-2xl p-4 border border-[#E5E4DC]">
                <div className="text-2xl mb-2">{item.icon}</div>
                <div className="font-bold text-[#1A2535] text-sm mb-0.5">{item.title}</div>
                <div className="text-slate-500 text-xs leading-snug">{item.desc}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ══ 4. PROCESS ══ */}
      <section className="max-w-2xl mx-auto px-4 py-10">
        <h2 className="text-2xl font-black text-[#1A2535] mb-2 text-center">איך זה עובד?</h2>
        <p className="text-slate-500 text-sm text-center mb-6">שלושה שלבים פשוטים</p>
        <div className="flex flex-col gap-4 mb-6">
          {[
            { n: "1", title: "ממלאים שאלון", desc: "פרטים אישיים, תאריכי נסיעה וצילום דרכון. לוקח כ-5 דקות." },
            { n: "2", title: "אנחנו מגישים", desc: "בודקים את הפרטים, מגישים לרשות ההגירה הווייטנאמית ומעדכנים אתכם." },
            { n: "3", title: "מקבלים PDF", desc: "הוויזה מגיעה לכתובת המייל שלכם. מדפיסים ונוסעים." },
          ].map((step) => (
            <div key={step.n} className="flex items-start gap-4">
              <div className="flex-shrink-0 w-9 h-9 rounded-full bg-orange-500 text-white font-black text-base flex items-center justify-center">
                {step.n}
              </div>
              <div>
                <div className="font-bold text-[#1A2535] text-base">{step.title}</div>
                <div className="text-slate-500 text-sm mt-0.5 leading-snug">{step.desc}</div>
              </div>
            </div>
          ))}
        </div>

        {/* Timing box */}
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-sm text-amber-800">
          <span className="font-bold">⏱️ זמן טיפול:</span> שני ימי עסקים מרגע קבלת התשלום וכל הפרטים התקינים. לאחר מכן, רשות ההגירה הווייטנאמית בוחנת את הבקשה — זמן זה נוסף. <strong>מומלץ להגיש לפחות שבועיים לפני הטיסה.</strong> הטיסה קרובה? <a href={WHATSAPP_HREF} className="underline font-bold">פנו אלינו לפני ביצוע התשלום.</a>
        </div>
      </section>

      {/* ══ 5. WHAT TO PREPARE ══ */}
      <section className="bg-[#F2F1EB] border-y border-[#E5E4DC] py-10 px-4">
        <div className="max-w-2xl mx-auto">
          <h2 className="text-xl font-black text-[#1A2535] mb-5 text-center">מה צריך להכין?</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
              { icon: "🛂", title: "צילום עמוד ראשי בדרכון", desc: "התמונה, שם מלא ומספר דרכון. קובץ JPG/PNG ברור." },
              { icon: "📅", title: "תאריכי כניסה ויציאה מווייטנאם", desc: "תאריכים מתוכננים — ניתן לשנות לפני ביצוע התשלום." },
              { icon: "🏨", title: "כתובת לינה ראשונה בווייטנאם", desc: "שם מלא של המלון ו/או הכתובת." },
              { icon: "🌍", title: "נקודת כניסה", desc: "שדה תעופה, מעבר יבשתי, או נמל ים." },
              { icon: "📧", title: "כתובת מייל", desc: "לשליחת הוויזה והעדכונים." },
              { icon: "💳", title: "אמצעי תשלום", desc: "כרטיס אשראי/דביט לתשלום המחיר הכולל." },
            ].map((item) => (
              <div key={item.title} className="flex items-start gap-3 bg-white rounded-2xl p-4 border border-[#E5E4DC]">
                <span className="text-2xl flex-shrink-0">{item.icon}</span>
                <div>
                  <div className="font-bold text-[#1A2535] text-sm">{item.title}</div>
                  <div className="text-slate-500 text-xs mt-0.5 leading-snug">{item.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ══ 6. REFUND ADD-ON ══ */}
      <section className="max-w-2xl mx-auto px-4 py-10">
        <div className="bg-[#1A2535] rounded-3xl p-6 md:p-8">
          <div className="flex items-start gap-4">
            <span className="text-3xl flex-shrink-0">🛡️</span>
            <div className="flex-1">
              <div className="flex items-center gap-3 mb-2 flex-wrap">
                <h2 className="text-lg font-black text-white">תוספת החזר כספי</h2>
                <span className="bg-orange-500 text-white text-xs font-bold px-2.5 py-1 rounded-full whitespace-nowrap">+50 ₪</span>
              </div>
              <p className="text-white/70 text-sm leading-relaxed mb-4">
                אם הבקשה תידחה על ידי רשות ההגירה הווייטנאמית — נחזיר לכם את עלות השירות שלנו. האגרה הממשלתית אינה ניתנת להחזר ואינה כלולה בהחזר זה.
              </p>
              <p className="text-white/50 text-xs">
                ניתן להוסיף בשלב ההזמנה.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ══ 7. FAQ ══ */}
      <section className="bg-[#F2F1EB] border-y border-[#E5E4DC] py-10 px-4">
        <div className="max-w-2xl mx-auto">
          <h2 className="text-xl font-black text-[#1A2535] mb-6 text-center">שאלות נפוצות</h2>
          <VisaFaq />
        </div>
      </section>

      {/* ══ 8. FOOTER CTA ══ */}
      <section id="visa-footer-cta" className="bg-[#1A2535] py-12 px-4">
        <div className="max-w-2xl mx-auto text-center">
          <h2 className="text-2xl md:text-3xl font-black text-white mb-3">מוכנים לצאת לדרך?</h2>
          <p className="text-white/60 text-sm mb-8 max-w-md mx-auto">
            מלאו את השאלון, אנחנו נטפל בשאר. כל שאלה בדרך — אנחנו פה.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center mb-8">
            <Link
              href="/visa/apply"
              className="inline-flex items-center justify-center gap-2 bg-orange-500 hover:bg-orange-600 text-white font-bold px-8 py-4 rounded-2xl text-base transition-colors"
              style={{ minHeight: '52px' }}
            >
              <span>להגשת הוויזה שלי</span>
              <span>←</span>
            </Link>
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 text-white/50 text-sm">
            <a href={WHATSAPP_HREF} className="hover:text-white/80 transition-colors flex items-center gap-2">
              <span>📱</span>
              <span>WhatsApp: {WHATSAPP_DISPLAY}</span>
            </a>
            <span className="hidden sm:block">·</span>
            <a href={EMAIL_HREF} className="hover:text-white/80 transition-colors flex items-center gap-2">
              <span>✉️</span>
              <span>{EMAIL_DISPLAY}</span>
            </a>
          </div>
        </div>
      </section>

      <VisaStickyButton />
    </div>
  );
}
