import { hash, verify } from '@node-rs/argon2';
import { Injectable, type OnModuleInit } from '@nestjs/common';

// Parâmetros recomendados pela OWASP: 19 MiB de memória, 2 iterações, 1 thread.
// O algoritmo padrão da biblioteca já é o argon2id (um teste de integração confere o prefixo).
const OPTIONS = { memoryCost: 19_456, timeCost: 2, parallelism: 1 } as const;

@Injectable()
export class PasswordService implements OnModuleInit {
  private dummyHash = '';

  /** Hash de descarte para gastar o mesmo tempo quando a conta não existe. */
  async onModuleInit(): Promise<void> {
    this.dummyHash = await this.hash('senha-de-descarte-para-tempo-constante');
  }

  hash(password: string): Promise<string> {
    return hash(password, OPTIONS);
  }

  /**
   * Confere a senha. Com `passwordHash` ausente (conta inexistente ou sem senha) ainda roda
   * o argon2 contra um hash de descarte: o tempo de resposta não revela se o e-mail existe.
   */
  async verify(passwordHash: string | null | undefined, password: string): Promise<boolean> {
    try {
      const ok = await verify(passwordHash ?? this.dummyHash, password);
      return ok && typeof passwordHash === 'string';
    } catch {
      return false;
    }
  }
}
