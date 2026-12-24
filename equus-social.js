(() => {
  'use strict';

  const platforms = [
    {
      name: 'Instagram',
      url: 'https://www.instagram.com/ponyerlebnis.hooksiel/',
      icon: 'equus-assets/social/instagram.svg'
    },
    {
      name: 'TikTok',
      url: 'https://www.tiktok.com/@pefchen1984',
      icon: 'equus-assets/social/tiktok.svg'
    }
  ];

  const links = document.createDocumentFragment();
  for (const platform of platforms) {
    const link = document.createElement('a');
    link.className = 'social-link';
    link.href = platform.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.setAttribute('aria-label', `Theas Ponyerlebnis auf ${platform.name}`);

    const icon = document.createElement('img');
    icon.src = platform.icon;
    icon.alt = '';
    icon.width = 32;
    icon.height = 32;
    link.append(icon);
    links.append(link);
  }

  for (const container of document.querySelectorAll('[data-social-links]')) {
    container.replaceChildren(links.cloneNode(true));
  }
})();
