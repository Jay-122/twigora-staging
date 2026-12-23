// Public landing page for signed-out visitors. In 10 seconds it must say:
// what Twigora is, who it is for (students/learners), and that it is free.
// Honest copy only: no fake numbers, testimonials, pricing or
// "better than ChatGPT" claims. Promo visuals are illustrations of the
// features, not screenshots. System text stays English.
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
  return (
    <div className="tw-landing">
      <style>{LANDING_CSS}</style>
      <header className="tw-nav">
        <a className="tw-brand" href="/" aria-label="Twigora home">
          <span aria-hidden="true">🌿</span> twigora<span className="tw-dot">.</span>
        </a>
        <nav aria-label="Landing">
          <a href="#features">Features</a>
          <a href="#how">How it works</a>
          <a href="#faq">FAQ</a>
          <button type="button" className="tw-nav-signin" onClick={onSignIn}>
            Sign in
          </button>
        </nav>
      </header>

      <main>
        <section className="tw-hero">
          <div className="tw-hero-copy">
            <p className="tw-eyebrow">Free AI study app for students</p>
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
                Sign in
              </button>
            </div>
            {msg && (
              <p role="status" className="tw-msg">
                {msg}
              </p>
            )}
            <p className="tw-note">Free to start. No card needed.</p>
          </div>
          <figure className="tw-hero-img">
            <img
              src="/landing/sub-chat.webp"
              alt="Illustration of a Twigora answer branching into a sub-chat for one doubt"
              width={2048}
              height={1152}
              fetchPriority="high"
            />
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
                answering, so you never re-upload the same notes in every new chat.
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
              src="/landing/roadmap.webp"
              alt="Illustration of Twigora Roadmap mode turning a topic into chapters"
              width={2048}
              height={1152}
              loading="lazy"
            />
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
          </div>
        </section>

        <section id="faq" className="tw-section" aria-labelledby="faq-title">
          <h2 id="faq-title">Questions</h2>
          <div className="tw-faq">
            <details>
              <summary>Is Twigora free?</summary>
              <p>
                Yes, you can start free with Google login. There is a daily free question limit so the service stays up
                for everyone.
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
.tw-hero{display:grid;grid-template-columns:1.05fr 1fr;gap:clamp(24px,4vw,56px);align-items:center;max-width:1220px;margin:0 auto;padding:clamp(36px,6vw,76px) clamp(16px,4vw,44px) clamp(28px,4vw,52px)}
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
.tw-hero-img,.tw-wide-img{margin:0}
.tw-hero-img img,.tw-wide-img img{display:block;width:100%;height:auto;border-radius:24px;border:1px solid rgba(198,241,53,.28);box-shadow:0 24px 70px rgba(0,0,0,.55)}
.tw-section{max-width:1220px;margin:0 auto;padding:clamp(30px,4.5vw,58px) clamp(16px,4vw,44px)}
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
@media (max-width:900px){.tw-hero{grid-template-columns:1fr}.tw-grid,.tw-steps{grid-template-columns:1fr 1fr}}
@media (max-width:560px){.tw-grid,.tw-steps{grid-template-columns:1fr}.tw-nav nav a{display:none}.tw-cta button{flex:1;justify-content:center}}
`;
