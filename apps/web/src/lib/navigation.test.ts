import { describe, expect, it } from 'vite-plus/test';
import { safeInternalPath } from './navigation';

describe('safeInternalPath', () => {
  it('aceita caminhos internos', () => {
    expect(safeInternalPath('/conta/seguranca?aba=2fa')).toBe('/conta/seguranca?aba=2fa');
  });

  it.each(['//evil.com', 'https://evil.com', '/\\evil.com', 'conta', '', null, undefined, 42])(
    'recusa %j, que poderia levar a outro site',
    (value) => {
      expect(safeInternalPath(value)).toBeNull();
    },
  );
});
