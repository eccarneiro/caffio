import swc from 'unplugin-swc';

/** O Nest depende de metadados de decorators, que o transformador padrão do Vitest não emite. */
export const nestSwc = swc.vite({
  jsc: {
    parser: { syntax: 'typescript', tsx: true, decorators: true },
    transform: {
      legacyDecorator: true,
      decoratorMetadata: true,
      react: { runtime: 'automatic' },
    },
    target: 'es2023',
    keepClassNames: true,
  },
});
