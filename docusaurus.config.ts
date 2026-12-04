import type {Config} from '@docusaurus/types';
import type {Options, ThemeConfig} from '@docusaurus/preset-classic';

const config: Config = {
  title: 'Beacon Documentation',
  tagline: 'Server instrumentation, Rust tracing, and browser RUM',
  favicon: 'img/favicon.svg',
  url: 'https://beacon-observability.github.io',
  baseUrl: '/docs/',
  organizationName: 'beacon-observability',
  projectName: 'docs',
  onBrokenLinks: 'throw',
  markdown: {
    hooks: {onBrokenMarkdownLinks: 'throw'},
  },
  trailingSlash: false,
  i18n: {
    defaultLocale: 'en',
    locales: ['en', 'zh-Hans'],
    localeConfigs: {
      en: {label: 'English', htmlLang: 'en'},
      'zh-Hans': {label: '简体中文', htmlLang: 'zh-CN'},
    },
  },
  presets: [
    [
      'classic',
      {
        docs: {
          routeBasePath: '/',
          sidebarPath: './sidebars.ts',
          editUrl: 'https://github.com/beacon-observability/docs/edit/main/',
        },
        blog: false,
        theme: {customCss: './src/css/custom.css'},
      } satisfies Options,
    ],
  ],
  themeConfig: {
    image: 'img/beacon-logo.png',
    colorMode: {respectPrefersColorScheme: true},
    navbar: {
      title: 'Beacon',
      logo: {alt: 'Beacon logo', src: 'img/beacon-logo.svg'},
      items: [
        {to: '/zero-code/', label: 'Zero-code', position: 'left'},
        {to: '/sdk', label: 'SDK', position: 'left'},
        {to: '/profiling/', label: 'Profiling', position: 'left'},
        {to: '/security/', label: 'Security', position: 'left'},
        {to: '/configuration/', label: 'Configuration', position: 'left'},
        {type: 'localeDropdown', position: 'right'},
        {
          href: 'https://github.com/beacon-observability',
          label: 'GitHub',
          position: 'right',
        },
      ],
    },
    footer: {
      style: 'dark',
      links: [
        {
          title: 'Documentation',
          items: [
            {label: 'Zero-code setup', to: '/zero-code/'},
            {label: 'Rumable', to: '/rumable'},
            {label: 'Fastrace', to: '/fastrace'},
            {label: 'Ruby', to: '/ruby'},
            {label: 'Security setup', to: '/security/'},
            {label: 'Troubleshooting', to: '/troubleshooting/'},
          ],
        },
        {
          title: 'Project',
          items: [
            {label: 'Specifications', href: 'https://github.com/beacon-observability/beacon-spec'},
            {label: 'OpenTelemetry', href: 'https://opentelemetry.io/'},
          ],
        },
      ],
      copyright: `Copyright © ${new Date().getFullYear()} Beacon contributors.`,
    },
    prism: {
      additionalLanguages: ['bash', 'java', 'powershell', 'rust', 'toml'],
    },
  } satisfies ThemeConfig,
};

export default config;
