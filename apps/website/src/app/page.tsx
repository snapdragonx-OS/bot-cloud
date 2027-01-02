const features = [
  {
    number: '01',
    title: 'One dedicated Master Bot',
    description:
      'A single WhatsApp entry point coordinates the bot experience and helps keep your setup organized.',
    icon: '↗',
  },
  {
    number: '02',
    title: 'Your own virtual bot setups',
    description:
      'Create and operate user-configured virtual bot setups through the Bot Cloud platform.',
    icon: '◇',
  },
  {
    number: '03',
    title: 'Built around workflows',
    description:
      'Bring your WhatsApp bot operations together in a platform designed for configured workflows.',
    icon: '⌘',
  },
];

const steps = [
  {
    number: '01',
    title: 'Connect through WhatsApp',
    description: 'Start with the dedicated Master Bot number as your platform entry point.',
  },
  {
    number: '02',
    title: 'Configure your setup',
    description: 'Set up the virtual bot experience around the workflows you want to operate.',
  },
  {
    number: '03',
    title: 'Operate from the cloud',
    description: 'Run your configured bot setup through the Bot Cloud platform.',
  },
];

export default function HomePage() {
  return (
    <main>
      <section className="hero" id="home" aria-labelledby="hero-title">
        <div className="hero-art" aria-hidden="true">
          <img
            className="hero-illustration"
            src="/images/botz-cloud-hero.png"
            alt=""
            fetchPriority="high"
          />
        </div>
        <div className="hero-shade" aria-hidden="true" />

        <header className="site-header">
          <a className="brand" href="#home" aria-label="Botz Cloud home">
            <span className="brand-cloud" aria-hidden="true">☁</span>
            <span>Botz Cloud</span>
            <span className="brand-bolt" aria-hidden="true">⚡</span>
          </a>

          <nav className="desktop-nav" aria-label="Main navigation">
            <a className="nav-link active" href="#home">Home</a>
            <a className="nav-link" href="#features">Features</a>
            <a className="nav-link" href="#how-it-works">How It Works</a>
            <a className="nav-link" href="#platform">Platform Overview</a>
            <a className="nav-link" href="#about">About</a>
            <a className="nav-link" href="#contact">Contact</a>
          </nav>

          <a className="header-link" href="#platform">
            <span aria-hidden="true">☁</span>
            Public Platform
          </a>

          <details className="mobile-menu">
            <summary aria-label="Open navigation menu"><span /><span /><span /></summary>
            <nav aria-label="Mobile navigation">
              <a href="#home">Home</a>
              <a href="#features">Features</a>
              <a href="#how-it-works">How It Works</a>
              <a href="#platform">Platform Overview</a>
              <a href="#about">About</a>
              <a href="#contact">Contact</a>
            </nav>
          </details>
        </header>

        <div className="hero-content">
          <p className="eyebrow"><span /> YOUR WHATSAPP WORKFLOWS, IN THE CLOUD</p>
          <h1 id="hero-title">
            Your bots.
            <span> Your workflows.</span>
            <strong>One cloud platform.</strong>
          </h1>
          <p className="hero-description">
            Build and operate your WhatsApp bot setups through one dedicated Master Bot
            — with Bot Cloud bringing your configured workflows together.
          </p>
          <div className="hero-actions">
            <a className="button button-primary" href="#features">
              Explore features <span aria-hidden="true">↗</span>
            </a>
            <a className="button button-glass" href="#how-it-works">
              <span className="play-icon" aria-hidden="true">▶</span> How it works
            </a>
          </div>
          <p className="hero-footnote"><span aria-hidden="true">✦</span> A platform for configured workflows, not a general-purpose chatbot.</p>
        </div>

        <div className="hero-bottom">
          <a href="#features" className="scroll-cue">
            <span>Discover Botz Cloud</span>
            <span className="scroll-arrow" aria-hidden="true">↓</span>
          </a>
          <span className="hero-index">01 <i /> 04</span>
        </div>
      </section>

      <section className="intro-section section-wrap" id="platform">
        <div className="section-kicker"><span /> THE PLATFORM</div>
        <div className="intro-grid">
          <h2>WhatsApp bot operations, <em>with room to grow.</em></h2>
          <div className="intro-copy">
            <p>
              Botz Cloud is a cloud platform for creating and operating user-configured
              virtual bot setups through one dedicated Master Bot number.
            </p>
            <p>
              It is built around practical bot workflows and platform tools — not a
              general-purpose AI chat experience.
            </p>
            <a className="text-link" href="#how-it-works">See how the platform works <span>↗</span></a>
          </div>
        </div>
      </section>

      <section className="features-section section-wrap" id="features">
        <div className="section-heading">
          <div>
            <div className="section-kicker"><span /> WHAT YOU CAN DO</div>
            <h2>Made for the way <em>you operate.</em></h2>
          </div>
          <p>Purpose-built foundations for managing WhatsApp bot workflows in one cloud platform.</p>
        </div>
        <div className="feature-grid">
          {features.map((feature) => (
            <article className="feature-card" key={feature.number}>
              <div className="feature-card-top">
                <span className="feature-number">{feature.number}</span>
                <span className="feature-icon" aria-hidden="true">{feature.icon}</span>
              </div>
              <h3>{feature.title}</h3>
              <p>{feature.description}</p>
              <span className="feature-line" aria-hidden="true" />
            </article>
          ))}
        </div>
      </section>

      <section className="workflow-section" id="how-it-works">
        <div className="section-wrap workflow-inner">
          <div className="workflow-heading">
            <div className="section-kicker"><span /> A CLEARER WORKFLOW</div>
            <h2>From setup to <em>operation.</em></h2>
            <p>A simple overview of how Botz Cloud brings your WhatsApp bot setup together.</p>
          </div>
          <div className="workflow-list">
            {steps.map((step) => (
              <article className="workflow-step" key={step.number}>
                <span className="workflow-number">{step.number}</span>
                <div>
                  <h3>{step.title}</h3>
                  <p>{step.description}</p>
                </div>
                <span className="workflow-arrow" aria-hidden="true">↗</span>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="about-section section-wrap" id="about">
        <div className="about-mark" aria-hidden="true">☁<span>⚡</span></div>
        <div>
          <div className="section-kicker"><span /> ABOUT BOTZ CLOUD</div>
          <h2>More than a bot.<br /><em>A place for your workflows.</em></h2>
          <p>
            Botz Cloud focuses on the tools and orchestration needed to create and
            operate configured WhatsApp bot experiences. The platform is designed
            to keep the workflow at the center.
          </p>
        </div>
      </section>

      <section className="contact-section" id="contact">
        <div className="contact-cloud cloud-one" aria-hidden="true" />
        <div className="contact-cloud cloud-two" aria-hidden="true" />
        <div className="contact-content">
          <div className="section-kicker"><span /> START WITH BOTZ CLOUD</div>
          <h2>Bring your WhatsApp<br /><em>workflows into the cloud.</em></h2>
          <p>Explore the platform and discover a more organized way to operate your bot setups.</p>
          <a className="button button-primary" href="#home">Back to top <span aria-hidden="true">↑</span></a>
        </div>
      </section>

      <footer className="site-footer">
        <a className="brand footer-brand" href="#home">
          <span className="brand-cloud" aria-hidden="true">☁</span>
          <span>Botz Cloud</span><span className="brand-bolt" aria-hidden="true">⚡</span>
        </a>
        <p>WhatsApp bot workflows, brought together in the cloud.</p>
        <span className="copyright">© {new Date().getFullYear()} Botz Cloud. All rights reserved.</span>
      </footer>
    </main>
  );
}
