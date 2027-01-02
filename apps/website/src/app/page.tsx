"use client";

import { useEffect, useState } from 'react';

const features = [
  { number: '01', title: 'One dedicated Master Bot', description: 'A single WhatsApp entry point coordinates the bot experience and helps keep your setup organized.', icon: '↗', detail: 'Botz Cloud is organized around one dedicated Master Bot number. It acts as the entry point for the configured bot experience, keeping the platform approach clear and centralized.' },
  { number: '02', title: 'Your own virtual bot setups', description: 'Create and operate user-configured virtual bot setups through the Bot Cloud platform.', icon: '◇', detail: 'The platform is designed for user-configured virtual bot setups. Configure the experience around the workflows you intend to operate, rather than treating it as a generic chat interface.' },
  { number: '03', title: 'Built around workflows', description: 'Bring your WhatsApp bot operations together in a platform designed for configured workflows.', icon: '⌘', detail: 'Botz Cloud puts configured workflows and bot operations at the center of the product. The goal is a practical platform experience, not a general-purpose AI chatbot.' },
];

const steps = [
  { number: '01', title: 'Connect through WhatsApp', description: 'Start with the dedicated Master Bot number as your platform entry point.', detail: 'The dedicated Master Bot number is the WhatsApp entry point for the Botz Cloud experience.' },
  { number: '02', title: 'Configure your setup', description: 'Set up the virtual bot experience around the workflows you want to operate.', detail: 'Configure the virtual bot setup to suit the workflow you intend to run. Specific configuration options depend on the platform capabilities available.' },
  { number: '03', title: 'Operate from the cloud', description: 'Run your configured bot setup through the Bot Cloud platform.', detail: 'Operate the configured setup through Botz Cloud, with your bot workflow organized around the platform.' },
];

const faqs = [
  { q: 'What is Botz Cloud?', a: 'Botz Cloud is a cloud platform for creating and operating user-configured virtual bot setups through one dedicated Master Bot number.' },
  { q: 'Is Botz Cloud a general-purpose AI chatbot?', a: 'No. Botz Cloud is focused on bot setup and workflow operations, rather than being a general-purpose AI chat application.' },
  { q: 'How do I get started?', a: 'Start by exploring the platform overview and the workflow sections on this page. Public access and onboarding details will be provided when they are officially available.' },
  { q: 'Do I need to install a desktop application?', a: 'This landing page does not currently specify an installation requirement. Follow official Botz Cloud platform guidance for supported access methods.' },
];

const navItems = [
  ['Home', 'home'], ['Features', 'features'], ['How It Works', 'how-it-works'],
  ['Platform Overview', 'platform'], ['About', 'about'], ['FAQ', 'faq'], ['Contact', 'contact'],
] as const;

export default function HomePage() {
  const [active, setActive] = useState('home');
  const [selected, setSelected] = useState<{ title: string; detail: string } | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    const nodes = navItems.map(([, id]) => document.getElementById(id)).filter(Boolean) as HTMLElement[];
    const observer = new IntersectionObserver((entries) => {
      const visible = entries.filter((entry) => entry.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (visible) setActive(visible.target.id);
    }, { rootMargin: '-20% 0px -55% 0px', threshold: [0, .15, .35, .6] });
    nodes.forEach((node) => observer.observe(node));
    const revealObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          revealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: .12 });
    document.querySelectorAll('.reveal').forEach((node) => revealObserver.observe(node));
    return () => { observer.disconnect(); revealObserver.disconnect(); };
  }, []);

  return (
    <main>
      <section className="hero" id="home" aria-labelledby="hero-title">
        <div className="hero-art" aria-hidden="true"><img className="hero-illustration" src="/images/botz-cloud-hero.png" alt="" fetchPriority="high" /></div>
        <div className="hero-shade" aria-hidden="true" />
        <header className="site-header">
          <a className="brand" href="#home" aria-label="Botz Cloud home"><span className="brand-cloud">☁</span><span>Botz Cloud</span><span className="brand-bolt">⚡</span></a>
          <nav className="desktop-nav" aria-label="Main navigation">
            {navItems.map(([label, id]) => <a key={id} className={`nav-link ${active === id ? 'active' : ''}`} href={`#${id}`}>{label}</a>)}
          </nav>
          <a className="header-link" href="#platform"><span>☁</span> Public Platform</a>
          <details className="mobile-menu">
            <summary aria-label="Open navigation menu"><span /><span /><span /></summary>
            <nav aria-label="Mobile navigation">{navItems.map(([label, id]) => <a key={id} href={`#${id}`}>{label}</a>)}<a href="#platform">Public Platform</a></nav>
          </details>
        </header>

        <div className="hero-content">
          <p className="eyebrow"><span /> YOUR WHATSAPP WORKFLOWS, IN THE CLOUD</p>
          <h1 id="hero-title">Your bots.<span> Your workflows.</span><strong>One cloud platform.</strong></h1>
          <p className="hero-description">Build and operate your WhatsApp bot setups through one dedicated Master Bot — with Bot Cloud bringing your configured workflows together.</p>
          <div className="hero-actions">
            <a className="button button-primary" href="#features">Explore features <span>↗</span></a>
            <a className="button button-glass" href="#how-it-works"><span className="play-icon">▶</span> How it works</a>
          </div>
          <p className="hero-footnote"><span>✦</span> A platform for configured workflows, not a general-purpose chatbot.</p>
        </div>
        <div className="hero-bottom"><a href="#platform" className="scroll-cue"><span>Discover Botz Cloud</span><span className="scroll-arrow">↓</span></a><span className="hero-index">01 <i /> 04</span></div>
        <div className="hero-orb orb-one" /><div className="hero-orb orb-two" />
      </section>

      <section className="intro-section section-wrap reveal" id="platform">
        <div className="section-kicker"><span /> THE PLATFORM</div>
        <div className="intro-grid">
          <h2>WhatsApp bot operations, <em>with room to grow.</em></h2>
          <div className="intro-copy"><p>Botz Cloud is a cloud platform for creating and operating user-configured virtual bot setups through one dedicated Master Bot number.</p><p>It is built around practical bot workflows and platform tools — not a general-purpose AI chat experience.</p><a className="text-link" href="#how-it-works">See how the platform works <span>↗</span></a></div>
        </div>
        <div className="platform-strip"><div><span className="strip-icon">☁</span><strong>Cloud-based platform</strong><small>Designed around configured bot workflows</small></div><div><span className="strip-icon">↗</span><strong>Dedicated Master Bot</strong><small>One WhatsApp entry point</small></div><div><span className="strip-icon">⌘</span><strong>Workflow-focused</strong><small>Purpose-built bot operations</small></div></div>
      </section>

      <section className="features-section section-wrap" id="features">
        <div className="section-heading reveal"><div><div className="section-kicker"><span /> WHAT YOU CAN DO</div><h2>Made for the way <em>you operate.</em></h2></div><p>Purpose-built foundations for managing WhatsApp bot workflows in one cloud platform.</p></div>
        <div className="feature-grid">{features.map((feature) => <button type="button" className="feature-card reveal" key={feature.number} onClick={() => setSelected({ title: feature.title, detail: feature.detail })} aria-label={`Learn more about ${feature.title}`}>
          <span className="feature-card-top"><span className="feature-number">{feature.number}</span><span className="feature-icon">{feature.icon}</span></span><span className="feature-title">{feature.title}</span><span className="feature-description">{feature.description}</span><span className="feature-card-action">Explore detail <span>↗</span></span><span className="feature-line" />
        </button>)}</div>
      </section>

      <section className="workflow-section" id="how-it-works"><div className="section-wrap workflow-inner">
        <div className="workflow-heading reveal"><div className="section-kicker"><span /> A CLEARER WORKFLOW</div><h2>From setup to <em>operation.</em></h2><p>A simple overview of how Botz Cloud brings your WhatsApp bot setup together.</p></div>
        <div className="workflow-list">{steps.map((step) => <button type="button" className="workflow-step reveal" key={step.number} onClick={() => setSelected({ title: step.title, detail: step.detail })}><span className="workflow-number">{step.number}</span><span className="workflow-step-copy"><strong>{step.title}</strong><small>{step.description}</small></span><span className="workflow-arrow">↗</span></button>)}</div>
      </div></section>

      <section className="about-section section-wrap reveal" id="about"><div className="about-mark" aria-hidden="true">☁<span>⚡</span></div><div><div className="section-kicker"><span /> ABOUT BOTZ CLOUD</div><h2>More than a bot.<br /><em>A place for your workflows.</em></h2><p>Botz Cloud focuses on the tools and orchestration needed to create and operate configured WhatsApp bot experiences. The platform is designed to keep the workflow at the center.</p><a className="text-link" href="#features">Explore platform features <span>↗</span></a></div></section>

      <section className="faq-section section-wrap reveal" id="faq"><div className="faq-heading"><div className="section-kicker"><span /> GOOD TO KNOW</div><h2>Frequently asked <em>questions.</em></h2><p>Quick answers about the Botz Cloud platform.</p></div><div className="faq-list">{faqs.map((faq, i) => <div className={`faq-item ${openFaq === i ? 'faq-open' : ''}`} key={faq.q}><button type="button" aria-expanded={openFaq === i} onClick={() => setOpenFaq(openFaq === i ? null : i)}><span>{faq.q}</span><span className="faq-toggle">{openFaq === i ? '−' : '+'}</span></button><div className="faq-answer"><p>{faq.a}</p></div></div>)}</div></section>

      <section className="contact-section" id="contact"><div className="contact-cloud cloud-one" /><div className="contact-cloud cloud-two" /><div className="contact-content reveal"><div className="section-kicker"><span /> START WITH BOTZ CLOUD</div><h2>Bring your WhatsApp<br /><em>workflows into the cloud.</em></h2><p>Explore the platform and discover a more organized way to operate your bot setups.</p><a className="button button-primary" href="#platform">Explore platform <span>↗</span></a></div></section>
      <footer className="site-footer"><a className="brand footer-brand" href="#home"><span className="brand-cloud">☁</span><span>Botz Cloud</span><span className="brand-bolt">⚡</span></a><p>WhatsApp bot workflows, brought together in the cloud.</p><div className="footer-links"><a href="#features">Features</a><a href="#faq">FAQ</a><a href="#contact">Contact</a></div><a className="back-top" href="#home">Back to top ↑</a><span className="copyright">© {new Date().getFullYear()} Botz Cloud. All rights reserved.</span></footer>

      {selected && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null); }}><section className="detail-modal" role="dialog" aria-modal="true" aria-labelledby="detail-title"><button className="modal-close" type="button" onClick={() => setSelected(null)} aria-label="Close detail">×</button><span className="modal-kicker">BOTZ CLOUD / OVERVIEW</span><h2 id="detail-title">{selected.title}</h2><p>{selected.detail}</p><button className="button button-primary" type="button" onClick={() => setSelected(null)}>Got it <span>✓</span></button></section></div>}
    </main>
  );
}
