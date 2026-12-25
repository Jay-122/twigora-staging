// Public landing page for signed-out visitors. In 10 seconds it must say:
// what Twigora is, who it is for (students/learners), and that it is free.
// Honest copy only: no fake numbers, testimonials, pricing or
// "better than ChatGPT" claims. Hero/roadmap visuals are real screenshots
// of the app UI with sample study content. System text stays English.
import { useEffect } from "react";

import { CONTACT_EMAIL } from "./contact";
import { FREE_BETA_LINE, FREE_QUESTIONS_PER_DAY } from "./beta";
import { WAITLIST_CSS, WaitlistForm } from "./WaitlistForm";

export { CONTACT_EMAIL };
export function Landing({
  onGoogle,
  onSignIn,
  busy,
  msg,
}: {
  onGoogle: () => void;
  onSignIn: () => void;
  busy: boolean;
  msg: string;
}) {
  useEffect(() => {
    document.title = "Twigora — Free AI study app for students";
  }, []);
  return (
    <div className="tw-landing">
      <style>{LANDING_CSS + WAITLIST_CSS}</style>
      <header className="tw-nav">
        <a className="tw-brand" href="/" aria-label="Twigora home">
          <span aria-hidden="true">🌿</span> twigora<span className="tw-dot">.</span>{" "}
          <span className="tw-beta">Beta</span>
        </a>
        <nav aria-label="Landing">
          <a href="#features">Features</a>
          <a href="#how">How it works</a>
          <a href="#faq">FAQ</a>
          <a href="#waitlist">Waitlist</a>
          <a href="#contact">Contact</a>
          <button type="button" className="tw-nav-signin" onClick={onSignIn}>
            Sign in
          </button>
        </nav>
      </header>

      <main>
        <section className="tw-hero">
          <div className="tw-hero-copy">
            <p className="tw-eyebrow">
              Free AI study app for students <span className="tw-beta">Beta</span>
            </p>
            <h1>Doubts branch. Your flow stays.</h1>
            <p className="tw-sub">
              Twigora is built for students and learners. Ask a question, branch a sub-chat for the one line you are
              stuck on, and come back — your main thread stays clean for revision. Ask in Hinglish, English or Hindi;
              Twigora replies in your language.
            </p>
            <div className="tw-cta">
              <button type="button" className="tw-primary" disabled={busy} onClick={onGoogle}>
                <span aria-hidden="true" className="tw-g">
                  G
                </span>
                {busy ? "Please wait…" : "Start free with Google"}
              </button>
              <button type="button" className="tw-secondary" onClick={onSignIn}>
                Continue with email
              </button>
            </div>
            {msg && (
              <p role="status" className="tw-msg">
                {msg}
              </p>
            )}
            <p className="tw-note">Continue with Google or email — email sign-up is available on the sign-in screen.</p>
            <p className="tw-beta-line">{FREE_BETA_LINE} · Paid plans not live yet</p>
          </div>
          <figure className="tw-hero-img">
            <img
              src="/landing/app-sub-chat.webp"
              alt="Screenshot of the Twigora app: a Biology chat on the left and a sub-chat branch open on the right for one doubt"
              width={1600}
              height={1000}
              fetchPriority="high"
              decoding="async"
            />
            <figcaption>The real Twigora app — main chat on the left, doubt branch on the right.</figcaption>
          </figure>
        </section>

        <section id="features" className="tw-section" aria-labelledby="features-title">
          <h2 id="features-title">Made for studying, not just chatting</h2>
          <div className="tw-grid">
            <article>
              <h3>Sub-chat branching</h3>
              <p>
                One small doubt can derail a whole AI conversation. In Twigora every answer can open a sub-chat attached
                to that exact message. Clear the doubt there, return, and the main chat stays in order for revision.
              </p>
            </article>
            <article>
              <h3>Roadmap chapters</h3>
              <p>
                “Teach me Python” becomes chapters and subtopics — 1, 1.1, 1.1.1, then 2, 2.1 — like folders you enter
                and exit. Each subtopic is a lesson with examples and exercises. Tick topics off and continue where you
                left.
              </p>
            </article>
            <article>
              <h3>Projects with your files</h3>
              <p>
                Keep a subject in one project: notes, files and chats together. The AI reads those files while
                answering, so you never re-upload the same notes in every new chat. Projects take TXT, Markdown, CSV or
                JSON files; in chat you can also attach a text-based PDF.
              </p>
            </article>
            <article>
              <h3>Quiz, checklist, dashboard</h3>
              <p>
                Test yourself with quizzes and instant feedback instead of only reading answers. A daily checklist and
                study dashboard show your streak and progress, so you come back tomorrow.
              </p>
            </article>
            <article>
              <h3>Hinglish-friendly</h3>
              <p>
                Ask in Hinglish, get Hinglish. Ask in English, get English. Ask in Hindi, get Hindi. There is no
                language setting to change — Twigora follows your message.
              </p>
            </article>
            <article>
              <h3>Honest about AI</h3>
              <p>
                Twigora is not claiming to beat every chatbot at everything. It is built specifically for learning:
                doubts, chapters, notes and revision in one place. AI can make mistakes — check important info.
              </p>
            </article>
          </div>
          <figure className="tw-wide-img">
            <img
              src="/landing/app-roadmap.webp"
              alt="Screenshot of Twigora Roadmap mode: Python Basics chapter 1 with subtopics 1.1 and 1.1.1"
              width={1600}
              height={620}
              loading="lazy"
              decoding="async"
            />
            <figcaption>Roadmap mode in the real app — chapters and subtopics like folders.</figcaption>
          </figure>
        </section>

        <section id="how" className="tw-section" aria-labelledby="how-title">
          <h2 id="how-title">How it works</h2>
          <ol className="tw-steps">
            <li>
              <strong>1. Ask anything</strong>
              <span>Start a chat in Hinglish, English or Hindi — exam topics, coding, concepts.</span>
            </li>
            <li>
              <strong>2. Branch your doubt</strong>
              <span>Stuck on one line? Open a sub-chat from that answer and clear it separately.</span>
            </li>
            <li>
              <strong>3. Learn chapter by chapter</strong>
              <span>Turn any topic into a roadmap, finish lessons, take a quiz, keep the streak.</span>
            </li>
          </ol>
          <div className="tw-cta tw-cta-center">
            <button type="button" className="tw-primary" disabled={busy} onClick={onGoogle}>
              <span aria-hidden="true" className="tw-g">
                G
              </span>
              {busy ? "Please wait…" : "Start free with Google"}
            </button>
            <button type="button" className="tw-secondary" onClick={onSignIn}>
              Continue with email
            </button>
          </div>
          <p className="tw-note tw-note-center">Continue with Google or email.</p>
        </section>

        <section id="faq" className="tw-section" aria-labelledby="faq-title">
          <h2 id="faq-title">Questions</h2>
          <div className="tw-faq">
            <details>
              <summary>Is Twigora free?</summary>
              <p>
                Yes. {FREE_BETA_LINE}, and paid plans are not live yet. Continue with Google or email to start. The free
                plan includes up to {FREE_QUESTIONS_PER_DAY} questions a day per account. Twigora also has a shared
                daily AI capacity; if it fills up, AI replies may pause until the next day — your chats, projects and
                roadmaps stay saved. Join the waitlist below for capacity updates — capacity resets at midnight IST and
                spots are first-come.
              </p>
            </details>
            <details>
              <summary>How do I sign in?</summary>
              <p>
                Continue with Google or email. The sign-in screen has both: Google sign-in, and email sign-up / sign-in
                with a password.
              </p>
            </details>
            <details>
              <summary>What files can I attach?</summary>
              <p>
                In chat, up to 3 files at a time, each under 10 MB: TXT, Markdown, CSV, JSON or a text-based PDF.
                Twigora reads up to 60,000 characters per file, 90,000 across attachments. Scanned or image-only PDFs
                cannot be read, because Twigora does not do OCR, and Word documents and images cannot be attached. In a
                project, upload one TXT, Markdown, CSV or JSON file at a time, up to 60,000 characters.
              </p>
            </details>
            <details>
              <summary>Who is it for?</summary>
              <p>
                Students and learners — school, college, exam preparation and coding. If you study with AI and your
                doubts keep breaking the main thread, Twigora is for you.
              </p>
            </details>
            <details>
              <summary>Does it understand Hinglish?</summary>
              <p>
                Yes. Write the way you normally write — Hinglish in English letters, English, or Hindi — and the reply
                follows your language automatically.
              </p>
            </details>
            <details>
              <summary>Do I need a card or paid plan?</summary>
              <p>
                No. Payment is not live yet, and no card is asked for. Start free; if paid plans launch later, the
                details will be shown clearly before anything is charged.
              </p>
            </details>
            <details>
              <summary>Can the AI be wrong?</summary>
              <p>Yes, AI can make mistakes. Use Twigora to learn and revise, and verify important facts.</p>
            </details>
          </div>
        </section>

        <section id="about" className="tw-section tw-about" aria-labelledby="about-title">
          <h2 id="about-title">About Twigora</h2>
          <p>
            Built by Jay, a developer in Bengaluru, after his own study chats kept getting derailed by small doubts.
          </p>
        </section>

        <section id="waitlist" className="tw-section" aria-labelledby="waitlist-title">
          <h2 id="waitlist-title">Capacity full? Join the waitlist</h2>
          <p className="tw-waitlist-intro">
            Today's free beta capacity is limited and resets at midnight IST. Leave your email for capacity updates —
            one tap, no account needed. Spots are first-come and joining does not reserve one.
          </p>
          <WaitlistForm source="landing" />
        </section>

        <section id="contact" className="tw-section tw-contact" aria-labelledby="contact-title">
          <h2 id="contact-title">Contact</h2>
          <p>Students, teachers or partners — questions, feedback or partnership ideas are welcome.</p>
          <p>
            <a className="tw-contact-mail" href={`mailto:${CONTACT_EMAIL}`}>
              {CONTACT_EMAIL}
            </a>
          </p>
        </section>
      </main>

      <footer className="tw-footer">
        <span>
          🌿 twigora<span className="tw-dot">.</span> — doubts branch, your flow stays.
        </span>
        <nav aria-label="Policy pages">
          <a href="/privacy">Privacy</a>
          <a href="/terms">Terms</a>
          <a href="/refund">Refunds</a>
          <a href="/help">Help</a>
          <a href="#contact">Contact</a>
        </nav>
      </footer>
    </div>
  );
}

const LANDING_CSS = `
.tw-landing{min-height:100dvh;background:radial-gradient(900px 500px at 15% -5%,rgba(198,241,53,.16),transparent 60%),radial-gradient(800px 480px at 95% 0%,rgba(245,197,66,.10),transparent 55%),#12110c;color:#fafafa;font-family:Sora,system-ui,sans-serif}
.tw-landing a{color:#d8f78a}
.tw-nav{position:sticky;top:0;z-index:20;display:flex;align-items:center;justify-content:space-between;gap:16px;padding:14px clamp(16px,4vw,44px);background:rgba(18,17,12,.86);backdrop-filter:blur(10px);border-bottom:1px solid rgba(255,244,214,.10)}
.tw-brand{font-size:24px;font-weight:800;color:#fafafa;text-decoration:none;letter-spacing:-.02em}
.tw-dot{color:#c6f135}
.tw-nav nav{display:flex;align-items:center;gap:clamp(10px,2.5vw,26px);font-size:14px}
.tw-nav nav a{color:#d6d3c4;text-decoration:none;font-weight:600}
.tw-nav nav a:hover{color:#fff}
.tw-nav-signin{background:#c6f135;color:#141a05;border:0;border-radius:999px;padding:9px 18px;font:inherit;font-weight:800;cursor:pointer}
.tw-hero{max-width:1220px;margin:0 auto;padding:clamp(36px,6vw,72px) clamp(16px,4vw,44px) clamp(28px,4vw,52px)}
.tw-hero-copy{max-width:820px;margin:0 auto;text-align:center}
.tw-hero .tw-sub{margin-left:auto;margin-right:auto}
.tw-hero .tw-cta{justify-content:center}
.tw-eyebrow{margin:0 0 14px;color:#d8f78a;font-weight:800;font-size:13px;letter-spacing:.14em;text-transform:uppercase}
.tw-hero h1{margin:0;font-size:clamp(38px,5.4vw,64px);line-height:1.04;letter-spacing:-.03em}
.tw-sub{margin:20px 0 0;color:#c9c6b8;font-size:clamp(16px,1.6vw,18.5px);line-height:1.65;max-width:34em}
.tw-cta{display:flex;flex-wrap:wrap;gap:12px;margin-top:28px}
.tw-cta-center{justify-content:center}
.tw-primary{display:inline-flex;align-items:center;gap:10px;background:#c6f135;color:#141a05;border:0;border-radius:999px;padding:15px 26px;font:inherit;font-size:16px;font-weight:800;cursor:pointer;box-shadow:0 10px 34px rgba(198,241,53,.28)}
.tw-primary:hover{filter:brightness(1.06)}
.tw-primary:disabled{opacity:.55;cursor:wait}
.tw-g{font-weight:900}
.tw-secondary{background:transparent;color:#fafafa;border:1px solid rgba(255,244,214,.28);border-radius:999px;padding:15px 26px;font:inherit;font-size:16px;font-weight:700;cursor:pointer}
.tw-secondary:hover{border-color:#c6f135;color:#d8f78a}
.tw-msg{color:#fca5a5;margin:14px 0 0}
.tw-note{color:#8a877d;font-size:13.5px;margin:14px 0 0}
.tw-note-center{text-align:center}
.tw-hero-img{margin:clamp(28px,4vw,44px) auto 0;max-width:1120px}
.tw-wide-img{margin:0}
.tw-hero-img figcaption,.tw-wide-img figcaption{color:#8a877d;font-size:13.5px;text-align:center;margin-top:12px}
.tw-hero-img img,.tw-wide-img img{display:block;width:100%;height:auto;border-radius:24px;border:1px solid rgba(198,241,53,.28);box-shadow:0 24px 70px rgba(0,0,0,.55);background:linear-gradient(120deg,#1d1c14,#26251a 45%,#171610)}
.tw-hero-img img{aspect-ratio:1600/1000}
.tw-wide-img img{aspect-ratio:1600/620}
.tw-section{max-width:1220px;margin:0 auto;padding:clamp(30px,4.5vw,58px) clamp(16px,4vw,44px);scroll-margin-top:84px}
.tw-waitlist-intro{color:#c9c6b8;line-height:1.65;font-size:16px;max-width:720px;margin:0 0 18px}
.tw-about p,.tw-contact p{color:#c9c6b8;line-height:1.65;font-size:16px;max-width:720px;margin:0 0 10px}
.tw-contact-mail{font-weight:800;font-size:17px}
.tw-beta{display:inline-block;vertical-align:middle;background:rgba(198,241,53,.14);border:1px solid rgba(198,241,53,.45);color:#d8f78a;border-radius:999px;padding:2px 9px;font-size:11px;font-weight:800;letter-spacing:.08em;text-transform:uppercase}
.tw-beta-line{color:#d8f78a;font-weight:700;font-size:14.5px;margin:10px 0 0}
.tw-section h2{margin:0 0 24px;font-size:clamp(27px,3.4vw,40px);letter-spacing:-.02em}
.tw-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}
.tw-grid article{background:rgba(255,251,235,.045);border:1px solid rgba(255,244,214,.11);border-radius:20px;padding:22px}
.tw-grid h3{margin:0 0 10px;font-size:18px;color:#eef7c8}
.tw-grid p{margin:0;color:#c9c6b8;line-height:1.65;font-size:15px}
.tw-wide-img{margin-top:26px}
.tw-steps{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;list-style:none;margin:0;padding:0}
.tw-steps li{background:rgba(198,241,53,.06);border:1px solid rgba(198,241,53,.20);border-radius:20px;padding:22px;display:grid;gap:8px}
.tw-steps strong{font-size:17px;color:#fff}
.tw-steps span{color:#c9c6b8;line-height:1.6;font-size:15px}
.tw-faq{display:grid;gap:12px;max-width:820px}
.tw-faq details{background:rgba(255,251,235,.045);border:1px solid rgba(255,244,214,.11);border-radius:16px;padding:16px 20px}
.tw-faq summary{cursor:pointer;font-weight:700;font-size:16px}
.tw-faq p{margin:12px 0 2px;color:#c9c6b8;line-height:1.65}
.tw-footer{display:flex;flex-wrap:wrap;gap:14px;align-items:center;justify-content:space-between;max-width:1220px;margin:0 auto;padding:26px clamp(16px,4vw,44px) 40px;border-top:1px solid rgba(255,244,214,.10);color:#aba698;font-size:14px}
.tw-footer nav{display:flex;gap:20px}
.tw-footer a{color:#aba698;text-decoration:none}
.tw-footer a:hover{color:#d8f78a}
@media (max-width:900px){.tw-grid,.tw-steps{grid-template-columns:1fr 1fr}}
@media (max-width:560px){.tw-grid,.tw-steps{grid-template-columns:1fr}.tw-nav nav a{display:none}.tw-cta button{flex:1;justify-content:center}}
`;
