import type {SidebarsConfig} from '@docusaurus/plugin-content-docs';

const sidebars: SidebarsConfig = {
  docs: [
    'intro',
    {
      type: 'category',
      label: 'Zero-code instrumentation',
      link: {type: 'doc', id: 'zero-code/index'},
      items: [
        'zero-code/java',
        'zero-code/python',
        'zero-code/nodejs',
        'zero-code/dotnet',
        'zero-code/php',
        'zero-code/obi',
        'rumable',
      ],
    },
    {
      type: 'category',
      label: 'SDK',
      link: {type: 'generated-index', title: 'SDK', slug: '/sdk'},
      items: ['fastrace', 'ruby', 'cpp'],
    },
    {
      type: 'category',
      label: 'Profiling',
      link: {type: 'doc', id: 'profiling/index'},
      items: [
        'profiling/java',
        'profiling/python',
        'profiling/nodejs',
      ],
    },
    {
      type: 'category',
      label: 'Security',
      link: {type: 'doc', id: 'security/index'},
      items: [
        'security/java',
        'security/python',
        'security/nodejs',
        'security/dotnet',
        'security/php',
        'security/ruby',
        'security/cpp',
        'security/findings',
      ],
    },
    'configuration/index',
    'troubleshooting/index',
  ],
};

export default sidebars;
