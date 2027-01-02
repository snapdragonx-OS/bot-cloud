'use client';

import { useEffect, useState } from 'react';

type Language = 'en' | 'id';

const copy = {
  en: {
    nav: ['Home', 'Features', 'How It Works', 'Platform Overview', 'About', 'FAQ', 'Contact'],
    publicPlatform: 'Public Platform',
    eyebrow: 'YOUR WHATSAPP WORKFLOWS, IN THE CLOUD',
    heroA: 'Your bots.',
    heroB: ' Your workflows.',
    heroC: 'One cloud platform.',
    heroDescription:
      'Build and operate your WhatsApp bot setups through one dedicated Master Bot — with Botz Cloud bringing your configured workflows together.',
    explore: 'Explore features',
    how: 'How it works',
    footnote: 'A platform for configured workflows, not a general-purpose chatbot.',
    discover: 'Discover Botz Cloud',
    platform: 'THE PLATFORM',
    introTitle: 'WhatsApp bot operations,',
    introEm: ' with room to grow.',
    introP1:
      'Botz Cloud is a cloud platform for creating and operating user-configured virtual bot setups through one dedicated Master Bot number.',
    introP2:
      'It is built around practical bot workflows and platform tools — not a general-purpose AI chat experience.',
    seeHow: 'See how the platform works',
    strip: [
      ['Cloud-based platform', 'Designed around configured bot workflows'],
      ['Dedicated Master Bot', 'One WhatsApp entry point'],
      ['Workflow-focused', 'Purpose-built bot operations'],
    ],
    featureKicker: 'WHAT YOU CAN DO',
    featureHeading: 'Made for the way',
    featureEm: ' you operate.',
    featureIntro: 'Purpose-built foundations for managing WhatsApp bot workflows in one cloud platform.',
    detail: 'Explore detail',
    features: [
      [
        'One dedicated Master Bot',
        'A single WhatsApp entry point coordinates the bot experience and helps keep your setup organized.',
        'A single dedicated Master Bot number acts as the entry point for the configured bot experience, keeping the platform approach clear and centralized.',
      ],
      [
        'Your own virtual bot setups',
        'Create and operate user-configured virtual bot setups through the Bot Cloud platform.',
        'The platform is designed for user-configured virtual bot setups. Configure the experience around the workflows you intend to operate.',
      ],
      [
        'Built around workflows',
        'Bring your WhatsApp bot operations together in a platform designed for configured workflows.',
        'Botz Cloud puts configured workflows and bot operations at the center of the product — not a general-purpose AI chatbot.',
      ],
    ],
    workflowKicker: 'A CLEARER WORKFLOW',
    workflowTitle: 'From setup to',
    workflowEm: ' operation.',
    workflowIntro: 'A simple overview of how Botz Cloud brings your WhatsApp bot setup together.',
    steps: [
      [
        'Connect through WhatsApp',
        'Start with the dedicated Master Bot number as your platform entry point.',
        'The dedicated Master Bot number is the WhatsApp entry point for the Botz Cloud experience.',
      ],
      [
        'Configure your setup',
        'Set up the virtual bot experience around the workflows you want to operate.',
        'Configure the virtual bot setup to suit the workflow you intend to run. Available options depend on platform capabilities.',
      ],
      [
        'Operate from the cloud',
        'Run your configured bot setup through the Bot Cloud platform.',
        'Operate the configured setup through Botz Cloud, with your bot workflow organized around the platform.',
      ],
    ],
    aboutKicker: 'ABOUT BOTZ CLOUD',
    aboutA: 'More than a bot.',
    aboutB: 'A place for your workflows.',
    aboutP:
      'Botz Cloud focuses on the tools and orchestration needed to create and operate configured WhatsApp bot experiences. The platform is designed to keep the workflow at the center.',
    exploreFeatures: 'Explore platform features',
    faqKicker: 'GOOD TO KNOW',
    faqTitle: 'Frequently asked',
    faqEm: ' questions.',
    faqIntro: 'Quick answers about the Botz Cloud platform.',
    faqs: [
      [
        'What is Botz Cloud?',
        'Botz Cloud is a cloud platform for creating and operating user-configured virtual bot setups through one dedicated Master Bot number.',
      ],
      [
        'Is Botz Cloud a general-purpose AI chatbot?',
        'No. Botz Cloud is focused on bot setup and workflow operations, rather than being a general-purpose AI chat application.',
      ],
      [
        'How do I get started?',
        'Start by exploring the platform overview and workflow sections on this page. Public access and onboarding details will be provided when officially available.',
      ],
      [
        'Do I need to install a desktop application?',
        'This page does not currently specify an installation requirement. Follow official Botz Cloud guidance for supported access methods.',
      ],
    ],
    contactKicker: 'START WITH BOTZ CLOUD',
    contactA: 'Bring your WhatsApp',
    contactB: 'workflows into the cloud.',
    contactP: 'Explore the platform and discover a more organized way to operate your bot setups.',
    explorePlatform: 'Explore platform',
    footerLine: 'WhatsApp bot workflows, brought together in the cloud.',
    footerFeatures: 'Features',
    footerFaq: 'FAQ',
    footerContact: 'Contact',
    backTop: 'Back to top',
    modalKicker: 'BOTZ CLOUD / OVERVIEW',
    gotIt: 'Got it',
    close: 'Close detail',
    menu: 'Open navigation menu',
    copyright: 'All rights reserved.',
  },
  id: {
    nav: ['Beranda', 'Fitur', 'Cara Kerja', 'Ringkasan Platform', 'Tentang', 'FAQ', 'Kontak'],
    publicPlatform: 'Platform Publik',
    eyebrow: 'ALUR KERJA WHATSAPP ANDA, DI CLOUD',
    heroA: 'Bot Anda.',
    heroB: ' Alur kerja Anda.',
    heroC: 'Satu platform cloud.',
    heroDescription:
      'Buat dan operasikan konfigurasi bot WhatsApp melalui satu Master Bot khusus — Botz Cloud menyatukan alur kerja yang telah Anda atur.',
    explore: 'Jelajahi fitur',
    how: 'Cara kerja',
    footnote: 'Platform untuk alur kerja terkonfigurasi, bukan chatbot serbaguna.',
    discover: 'Kenali Botz Cloud',
    platform: 'PLATFORM',
    introTitle: 'Operasional bot WhatsApp,',
    introEm: ' siap berkembang.',
    introP1:
      'Botz Cloud adalah platform cloud untuk membuat dan mengoperasikan konfigurasi bot virtual sesuai kebutuhan pengguna melalui satu nomor Master Bot khusus.',
    introP2:
      'Platform ini berfokus pada alur kerja bot dan perangkat platform yang praktis — bukan pengalaman obrolan AI serbaguna.',
    seeHow: 'Lihat cara kerja platform',
    strip: [
      ['Platform berbasis cloud', 'Dirancang untuk alur kerja bot terkonfigurasi'],
      ['Master Bot khusus', 'Satu pintu masuk WhatsApp'],
      ['Berfokus pada alur kerja', 'Operasional bot yang terarah'],
    ],
    featureKicker: 'YANG BISA ANDA LAKUKAN',
    featureHeading: 'Dirancang untuk cara',
    featureEm: ' Anda bekerja.',
    featureIntro: 'Fondasi khusus untuk mengelola alur kerja bot WhatsApp dalam satu platform cloud.',
    detail: 'Lihat detail',
    features: [
      [
        'Satu Master Bot khusus',
        'Satu pintu masuk WhatsApp mengoordinasikan pengalaman bot dan membantu menjaga konfigurasi tetap teratur.',
        'Satu nomor Master Bot khusus menjadi pintu masuk untuk pengalaman bot yang telah dikonfigurasi, sehingga pendekatan platform tetap jelas dan terpusat.',
      ],
      [
        'Konfigurasi bot virtual Anda',
        'Buat dan operasikan konfigurasi bot virtual sesuai kebutuhan melalui platform Botz Cloud.',
        'Platform ini dirancang untuk konfigurasi bot virtual oleh pengguna. Atur pengalaman sesuai alur kerja yang ingin Anda operasikan.',
      ],
      [
        'Dibangun untuk alur kerja',
        'Satukan operasional bot WhatsApp Anda dalam platform yang dirancang untuk alur kerja terkonfigurasi.',
        'Botz Cloud menempatkan alur kerja terkonfigurasi dan operasional bot sebagai fokus utama — bukan chatbot AI serbaguna.',
      ],
    ],
    workflowKicker: 'ALUR KERJA YANG JELAS',
    workflowTitle: 'Dari konfigurasi ke',
    workflowEm: ' operasional.',
    workflowIntro: 'Gambaran sederhana bagaimana Botz Cloud menyatukan konfigurasi bot WhatsApp Anda.',
    steps: [
      [
        'Hubungkan melalui WhatsApp',
        'Mulai dengan nomor Master Bot khusus sebagai pintu masuk platform.',
        'Nomor Master Bot khusus menjadi pintu masuk WhatsApp untuk pengalaman Botz Cloud.',
      ],
      [
        'Atur konfigurasi Anda',
        'Siapkan pengalaman bot virtual berdasarkan alur kerja yang ingin Anda jalankan.',
        'Atur konfigurasi bot virtual sesuai alur kerja yang ingin dijalankan. Opsi yang tersedia bergantung pada kemampuan platform.',
      ],
      [
        'Operasikan dari cloud',
        'Jalankan konfigurasi bot Anda melalui platform Botz Cloud.',
        'Operasikan konfigurasi tersebut melalui Botz Cloud dengan alur kerja bot yang tertata dalam platform.',
      ],
    ],
    aboutKicker: 'TENTANG BOTZ CLOUD',
    aboutA: 'Lebih dari sekadar bot.',
    aboutB: 'Ruang untuk alur kerja Anda.',
    aboutP:
      'Botz Cloud berfokus pada perangkat dan orkestrasi yang dibutuhkan untuk membuat serta mengoperasikan pengalaman bot WhatsApp terkonfigurasi. Platform ini dirancang agar alur kerja tetap menjadi pusatnya.',
    exploreFeatures: 'Jelajahi fitur platform',
    faqKicker: 'PERLU DIKETAHUI',
    faqTitle: 'Pertanyaan yang',
    faqEm: ' sering diajukan.',
    faqIntro: 'Jawaban singkat seputar platform Botz Cloud.',
    faqs: [
      [
        'Apa itu Botz Cloud?',
        'Botz Cloud adalah platform cloud untuk membuat dan mengoperasikan konfigurasi bot virtual sesuai kebutuhan pengguna melalui satu nomor Master Bot khusus.',
      ],
      [
        'Apakah Botz Cloud chatbot AI serbaguna?',
        'Bukan. Botz Cloud berfokus pada konfigurasi bot dan operasional alur kerja, bukan aplikasi obrolan AI serbaguna.',
      ],
      [
        'Bagaimana cara memulai?',
        'Mulailah dengan menjelajahi ringkasan platform dan bagian alur kerja di halaman ini. Informasi akses publik dan panduan awal akan tersedia saat resmi diumumkan.',
      ],
      [
        'Apakah saya perlu memasang aplikasi desktop?',
        'Halaman ini belum menetapkan persyaratan instalasi. Ikuti panduan resmi Botz Cloud untuk metode akses yang didukung.',
      ],
    ],
    contactKicker: 'MULAI DENGAN BOTZ CLOUD',
    contactA: 'Satukan alur kerja',
    contactB: 'WhatsApp Anda di cloud.',
    contactP: 'Jelajahi platform dan temukan cara yang lebih tertata untuk mengoperasikan konfigurasi bot Anda.',
    explorePlatform: 'Jelajahi platform',
    footerLine: 'Alur kerja bot WhatsApp, disatukan dalam cloud.',
    footerFeatures: 'Fitur',
    footerFaq: 'FAQ',
    footerContact: 'Kontak',
    backTop: 'Kembali ke atas',
    modalKicker: 'BOTZ CLOUD / RINGKASAN',
    gotIt: 'Mengerti',
    close: 'Tutup detail',
    menu: 'Buka menu navigasi',
    copyright: 'Hak cipta dilindungi.',
  },
} as const;

const navIds = ['home', 'features', 'how-it-works', 'platform', 'about', 'faq', 'contact'] as const;
const featureIcons = ['↗', '◇', '⌘'];
const stepNumbers = ['01', '02', '03'];

export default function HomePage() {
  const [lang, setLang] = useState<Language>('en');
  const [active, setActive] = useState('home');
  const [selected, setSelected] = useState<{ title: string; detail: string } | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const t = copy[lang];

  useEffect(() => {
    const nodes = navIds.map((id) => document.getElementById(id)).filter(Boolean) as HTMLElement[];
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible) setActive(visible.target.id);
      },
      { rootMargin: '-20% 0px -55% 0px', threshold: [0, 0.15, 0.35, 0.6] },
    );
    nodes.forEach((node) => observer.observe(node));
    const revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            revealObserver.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 },
    );
    document.querySelectorAll('.reveal').forEach((node) => revealObserver.observe(node));
    return () => {
      observer.disconnect();
      revealObserver.disconnect();
    };
  }, []);

  const languageSwitch = (className: string) => (
    <div className={className} role="group" aria-label="Choose language">
      <button
        type="button"
        className={lang === 'en' ? 'selected' : ''}
        aria-pressed={lang === 'en'}
        onClick={() => setLang('en')}
      >
        EN
      </button>
      <button
        type="button"
        className={lang === 'id' ? 'selected' : ''}
        aria-pressed={lang === 'id'}
        onClick={() => setLang('id')}
      >
        ID
      </button>
    </div>
  );

  return (
    <main>
      <section className="hero" id="home" aria-labelledby="hero-title">
        <div className="hero-art" aria-hidden="true">
          <img className="hero-illustration" src="/images/botz-cloud-hero.png" alt="" fetchPriority="high" />
        </div>
        <div className="hero-shade" aria-hidden="true" />
        <header className="site-header">
          <a className="brand" href="#home" aria-label="Botz Cloud home">
            <span className="brand-cloud">☁</span>
            <span>Botz Cloud</span>
            <span className="brand-bolt">⚡</span>
          </a>
          <nav className="desktop-nav" aria-label="Main navigation">
            {t.nav.map((label, i) => (
              <a key={navIds[i]} className={`nav-link ${active === navIds[i] ? 'active' : ''}`} href={`#${navIds[i]}`}>
                {label}
              </a>
            ))}
          </nav>
          <div className="header-actions">
            {languageSwitch('language-switch')}
            <a className="header-link" href="#platform">
              <span>☁</span> {t.publicPlatform}
            </a>
          </div>
          <details className="mobile-menu">
            <summary aria-label={t.menu}>
              <span />
              <span />
              <span />
            </summary>
            <nav aria-label="Mobile navigation">
              {t.nav.map((label, i) => (
                <a key={navIds[i]} href={`#${navIds[i]}`}>
                  {label}
                </a>
              ))}
              <a href="#platform">{t.publicPlatform}</a>
              {languageSwitch('language-switch mobile-language-switch')}
            </nav>
          </details>
        </header>
        <div className="hero-content">
          <p className="eyebrow">
            <span /> {t.eyebrow}
          </p>
          <h1 id="hero-title">
            {t.heroA}
            <span>{t.heroB}</span>
            <strong>{t.heroC}</strong>
          </h1>
          <p className="hero-description">{t.heroDescription}</p>
          <div className="hero-actions">
            <a className="button button-primary" href="#features">
              {t.explore} <span>↗</span>
            </a>
            <a className="button button-glass" href="#how-it-works">
              <span className="play-icon">▶</span> {t.how}
            </a>
          </div>
          <p className="hero-footnote">
            <span>✦</span> {t.footnote}
          </p>
        </div>
        <div className="hero-bottom">
          <a href="#platform" className="scroll-cue">
            <span>{t.discover}</span>
            <span className="scroll-arrow">↓</span>
          </a>
          <span className="hero-index">
            01 <i /> 04
          </span>
        </div>
        <div className="hero-orb orb-one" />
        <div className="hero-orb orb-two" />
      </section>

      <section className="intro-section section-wrap reveal" id="platform">
        <div className="section-kicker">
          <span /> {t.platform}
        </div>
        <div className="intro-grid">
          <h2>
            {t.introTitle}
            <em>{t.introEm}</em>
          </h2>
          <div className="intro-copy">
            <p>{t.introP1}</p>
            <p>{t.introP2}</p>
            <a className="text-link" href="#how-it-works">
              {t.seeHow} <span>↗</span>
            </a>
          </div>
        </div>
        <div className="platform-strip">
          {t.strip.map((item, i) => (
            <div key={item[0]}>
              <span className="strip-icon">{['☁', '↗', '⌘'][i]}</span>
              <strong>{item[0]}</strong>
              <small>{item[1]}</small>
            </div>
          ))}
        </div>
      </section>

      <section className="features-section section-wrap" id="features">
        <div className="section-heading reveal">
          <div>
            <div className="section-kicker">
              <span /> {t.featureKicker}
            </div>
            <h2>
              {t.featureHeading}
              <em>{t.featureEm}</em>
            </h2>
          </div>
          <p>{t.featureIntro}</p>
        </div>
        <div className="feature-grid">
          {t.features.map((feature, i) => (
            <button
              type="button"
              className="feature-card reveal"
              key={feature[0]}
              onClick={() => setSelected({ title: feature[0], detail: feature[2] })}
              aria-label={`${t.detail}: ${feature[0]}`}
            >
              <span className="feature-card-top">
                <span className="feature-number">{String(i + 1).padStart(2, '0')}</span>
                <span className="feature-icon">{featureIcons[i]}</span>
              </span>
              <span className="feature-title">{feature[0]}</span>
              <span className="feature-description">{feature[1]}</span>
              <span className="feature-card-action">
                {t.detail} <span>↗</span>
              </span>
              <span className="feature-line" />
            </button>
          ))}
        </div>
      </section>

      <section className="workflow-section" id="how-it-works">
        <div className="section-wrap workflow-inner">
          <div className="workflow-heading reveal">
            <div className="section-kicker">
              <span /> {t.workflowKicker}
            </div>
            <h2>
              {t.workflowTitle}
              <em>{t.workflowEm}</em>
            </h2>
            <p>{t.workflowIntro}</p>
          </div>
          <div className="workflow-list">
            {t.steps.map((step, i) => (
              <button
                type="button"
                className="workflow-step reveal"
                key={step[0]}
                onClick={() => setSelected({ title: step[0], detail: step[2] })}
              >
                <span className="workflow-number">{stepNumbers[i]}</span>
                <span className="workflow-step-copy">
                  <strong>{step[0]}</strong>
                  <small>{step[1]}</small>
                </span>
                <span className="workflow-arrow">↗</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="about-section section-wrap reveal" id="about">
        <div className="about-mark" aria-hidden="true">
          ☁<span>⚡</span>
        </div>
        <div>
          <div className="section-kicker">
            <span /> {t.aboutKicker}
          </div>
          <h2>
            {t.aboutA}
            <br />
            <em>{t.aboutB}</em>
          </h2>
          <p>{t.aboutP}</p>
          <a className="text-link" href="#features">
            {t.exploreFeatures} <span>↗</span>
          </a>
        </div>
      </section>

      <section className="faq-section section-wrap reveal" id="faq">
        <div className="faq-heading">
          <div className="section-kicker">
            <span /> {t.faqKicker}
          </div>
          <h2>
            {t.faqTitle}
            <em>{t.faqEm}</em>
          </h2>
          <p>{t.faqIntro}</p>
        </div>
        <div className="faq-list">
          {t.faqs.map((faq, i) => (
            <div className={`faq-item ${openFaq === i ? 'faq-open' : ''}`} key={faq[0]}>
              <button type="button" aria-expanded={openFaq === i} onClick={() => setOpenFaq(openFaq === i ? null : i)}>
                <span>{faq[0]}</span>
                <span className="faq-toggle">{openFaq === i ? '−' : '+'}</span>
              </button>
              <div className="faq-answer">
                <p>{faq[1]}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="contact-section" id="contact">
        <div className="contact-cloud cloud-one" />
        <div className="contact-cloud cloud-two" />
        <div className="contact-content reveal">
          <div className="section-kicker">
            <span /> {t.contactKicker}
          </div>
          <h2>
            {t.contactA}
            <br />
            <em>{t.contactB}</em>
          </h2>
          <p>{t.contactP}</p>
          <a className="button button-primary" href="#platform">
            {t.explorePlatform} <span>↗</span>
          </a>
        </div>
      </section>
      <footer className="site-footer">
        <a className="brand footer-brand" href="#home">
          <span className="brand-cloud">☁</span>
          <span>Botz Cloud</span>
          <span className="brand-bolt">⚡</span>
        </a>
        <p>{t.footerLine}</p>
        <div className="footer-links">
          <a href="#features">{t.footerFeatures}</a>
          <a href="#faq">{t.footerFaq}</a>
          <a href="#contact">{t.footerContact}</a>
        </div>
        <a className="back-top" href="#home">
          {t.backTop} ↑
        </a>
        <span className="copyright">
          © {new Date().getFullYear()} Botz Cloud. {t.copyright}
        </span>
      </footer>

      {selected && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSelected(null);
          }}
        >
          <section className="detail-modal" role="dialog" aria-modal="true" aria-labelledby="detail-title">
            <button className="modal-close" type="button" onClick={() => setSelected(null)} aria-label={t.close}>
              ×
            </button>
            <span className="modal-kicker">{t.modalKicker}</span>
            <h2 id="detail-title">{selected.title}</h2>
            <p>{selected.detail}</p>
            <button className="button button-primary" type="button" onClick={() => setSelected(null)}>
              {t.gotIt} <span>✓</span>
            </button>
          </section>
        </div>
      )}
    </main>
  );
}
