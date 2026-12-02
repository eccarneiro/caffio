import {
  Body,
  Button,
  Container,
  Head,
  Html,
  Preview,
  Section,
  Text,
} from '@react-email/components';
import type { CSSProperties, ReactNode } from 'react';

// Paleta e tipografia da marca (ver CLAUDE.md). Geist não carrega em clientes de e-mail,
// então a pilha cai para as fontes de sistema.
const color = { bg: '#07080A', ink: '#F3F4F2', mut: '#8D939C', acc: '#C4F82A', line: '#1C1F24' };
const sans =
  "Geist, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const mono = "'Geist Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";

const styles = {
  body: {
    backgroundColor: color.bg,
    color: color.ink,
    fontFamily: sans,
    margin: 0,
    padding: '32px 0',
  },
  container: { maxWidth: '480px', margin: '0 auto', padding: '0 24px' },
  logo: {
    fontSize: '22px',
    fontWeight: 600,
    letterSpacing: '-0.04em',
    color: color.ink,
    margin: '0 0 32px',
  },
  dot: { color: color.acc },
  title: {
    fontSize: '26px',
    lineHeight: '32px',
    fontWeight: 500,
    letterSpacing: '-0.04em',
    margin: '0 0 16px',
  },
  text: { fontSize: '16px', lineHeight: '26px', color: color.ink, margin: '0 0 16px' },
  muted: { fontSize: '13px', lineHeight: '20px', color: color.mut, margin: '0 0 8px' },
  button: {
    backgroundColor: color.acc,
    color: color.bg,
    fontSize: '16px',
    fontWeight: 600,
    padding: '14px 24px',
    borderRadius: '999px',
    textDecoration: 'none',
  },
  buttonRow: { margin: '24px 0' },
  footer: { borderTop: `1px solid ${color.line}`, marginTop: '32px', paddingTop: '16px' },
  code: { fontFamily: mono, fontSize: '12px', color: color.mut, wordBreak: 'break-all' },
} satisfies Record<string, CSSProperties>;

export function Layout(props: { preview: string; title: string; children: ReactNode }) {
  return (
    <Html lang="pt-BR">
      <Head />
      <Preview>{props.preview}</Preview>
      <Body style={styles.body}>
        <Container style={styles.container}>
          <Text style={styles.logo}>
            Caff<span style={styles.dot}>.</span>io
          </Text>
          <Text style={styles.title}>{props.title}</Text>
          {props.children}
          <Section style={styles.footer}>
            <Text style={styles.muted}>
              Você recebeu este e-mail porque alguém usou este endereço na Caff.io. Se não foi você,
              pode ignorar: nada muda na sua conta.
            </Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}

export function Paragraph(props: { children: ReactNode }) {
  return <Text style={styles.text}>{props.children}</Text>;
}

export function Note(props: { children: ReactNode }) {
  return <Text style={styles.muted}>{props.children}</Text>;
}

/** Botão principal, com o link em texto logo abaixo para quem não consegue clicar. */
export function Action(props: { href: string; label: string }) {
  return (
    <>
      <Section style={styles.buttonRow}>
        <Button href={props.href} style={styles.button}>
          {props.label}
        </Button>
      </Section>
      <Text style={styles.muted}>
        Se o botão não funcionar, copie e cole este endereço no navegador:
      </Text>
      <Text style={styles.code}>{props.href}</Text>
    </>
  );
}
