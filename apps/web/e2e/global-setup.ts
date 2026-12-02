import { execFileSync } from 'node:child_process';

/**
 * A suíte faz vários cadastros a partir de um IP só e esbarraria nos limites reais da API
 * (10 cadastros por hora por IP) depois de poucas execuções. Zera só os contadores de limite
 * (`rl:*`) do Redis da stack local; sessões e filas ficam como estão.
 */
export default function globalSetup(): void {
  execFileSync(
    'docker',
    [
      'compose',
      'exec',
      '-T',
      'redis',
      'sh',
      '-c',
      "redis-cli --scan --pattern 'rl:*' | xargs -r redis-cli del",
    ],
    { stdio: 'pipe' },
  );
}
