import type { FlavorFamily, Grind, PlanId, TasteAnswers, TasteProfileKind } from '@caffio/shared';

/** Textos do questionário. A lógica (vetor, perfil, sugestões) fica em `@caffio/shared`. */

export interface QuizOption<V extends string> {
  value: V;
  title: string;
  text: string;
  /** Intensidade de 1 a 3, desenhada como pontos no card (perguntas de escala). */
  level?: 1 | 2 | 3;
}

export interface QuizQuestion<K extends keyof TasteAnswers = keyof TasteAnswers> {
  key: K;
  /** Rótulo curto em estilo de terminal, acima da pergunta. */
  command: string;
  title: string;
  /** Explicação do termo, sem jargão. */
  help?: string;
  /** Quantas opções podem ser marcadas. Ausente = uma só. */
  max?: number;
  options: readonly QuizOption<string>[];
}

export const FLAVOR_LABEL: Record<FlavorFamily, string> = {
  CHOCOLATE: 'Chocolate',
  CARAMELO: 'Caramelo',
  CASTANHAS: 'Castanhas',
  FRUTAS_VERMELHAS: 'Frutas vermelhas',
  CITRICOS: 'Cítricos',
  FLORAL: 'Floral',
};

export const QUESTIONS: readonly QuizQuestion[] = [
  {
    key: 'brewMethod',
    command: '--metodo',
    title: 'Como você prepara seu café?',
    help: 'Cada método pede uma moagem diferente. É por aqui que a gente acerta a sua.',
    options: [
      {
        value: 'COADO',
        title: 'Coado',
        text: 'Filtro de papel ou pano: V60, Melitta, cafeteira elétrica.',
      },
      {
        value: 'PRENSA',
        title: 'Prensa francesa',
        text: 'O café fica em infusão e você baixa o êmbolo.',
      },
      {
        value: 'ESPRESSO',
        title: 'Espresso',
        text: 'Máquina com pressão, em casa ou no escritório.',
      },
      { value: 'MOKA', title: 'Moka', text: 'A cafeteira italiana, que vai direto ao fogo.' },
      { value: 'AEROPRESS', title: 'Aeropress', text: 'O cilindro de pressão manual.' },
      {
        value: 'MOEDOR_PROPRIO',
        title: 'Tenho moedor',
        text: 'Prefiro receber em grãos e moer na hora.',
      },
    ],
  },
  {
    key: 'milk',
    command: '--leite',
    title: 'Puro ou com leite?',
    help: 'O leite suaviza o café. Para aparecer na xícara, o grão precisa ter mais presença.',
    options: [
      { value: 'PURO', title: 'Puro', text: 'Só café, no máximo um pouco de açúcar.' },
      { value: 'COM_LEITE', title: 'Com leite', text: 'Pingado, média, cappuccino, latte.' },
      { value: 'AMBOS', title: 'Os dois', text: 'Depende do dia e da hora.' },
    ],
  },
  {
    key: 'flavors',
    command: '--sabores',
    title: 'Que sabores você mais gosta de sentir?',
    help: 'Escolha até dois. São lembranças de sabor do próprio grão: nada é adicionado ao café.',
    max: 2,
    options: [
      { value: 'CHOCOLATE', title: 'Chocolate', text: 'Cacau, chocolate amargo ou ao leite.' },
      { value: 'CARAMELO', title: 'Caramelo', text: 'Doce de leite, açúcar mascavo, mel.' },
      { value: 'CASTANHAS', title: 'Castanhas', text: 'Amêndoa, avelã, amendoim torrado.' },
      {
        value: 'FRUTAS_VERMELHAS',
        title: 'Frutas vermelhas',
        text: 'Morango, cereja, frutas maduras.',
      },
      { value: 'CITRICOS', title: 'Cítricos', text: 'Laranja, limão, tangerina.' },
      { value: 'FLORAL', title: 'Floral', text: 'Jasmim, flor de laranjeira, chá.' },
    ],
  },
  {
    key: 'acidity',
    command: '--acidez',
    title: 'Quanto de acidez você curte?',
    help: 'Acidez não é azedo. É o frescor do café, a sensação viva de morder uma fruta madura.',
    options: [
      {
        value: 'BAIXA',
        title: 'Pouca',
        text: 'Café redondo e suave, sem aquela pontada.',
        level: 1,
      },
      { value: 'MEDIA', title: 'No ponto', text: 'Um frescor leve, que não domina.', level: 2 },
      { value: 'ALTA', title: 'Bastante', text: 'Vibrante e suculento, como um suco.', level: 3 },
    ],
  },
  {
    key: 'body',
    command: '--corpo',
    title: 'E o corpo do café?',
    help: 'Corpo é o peso do café na boca: do leve como um chá ao denso como um chocolate quente.',
    options: [
      { value: 'LEVE', title: 'Leve', text: 'Delicado, que desce fácil.', level: 1 },
      { value: 'MEDIO', title: 'Médio', text: 'Nem ralo, nem pesado.', level: 2 },
      { value: 'ENCORPADO', title: 'Encorpado', text: 'Denso, que enche a boca.', level: 3 },
    ],
  },
  {
    key: 'adventure',
    command: '--aventura',
    title: 'Quanto você quer variar?',
    help: 'Todo mês há um café para cada perfil. Aqui você decide o quanto quer sair do seu.',
    options: [
      {
        value: 'FIEL',
        title: 'Sei o que eu gosto',
        text: 'Mande sempre algo no meu estilo.',
        level: 1,
      },
      {
        value: 'VARIAR',
        title: 'Variar um pouco',
        text: 'No meu estilo, com uma novidade de vez em quando.',
        level: 2,
      },
      {
        value: 'SURPRESA',
        title: 'Me surpreenda',
        text: 'Quero provar o lote mais diferente do mês.',
        level: 3,
      },
    ],
  },
  {
    key: 'cupsPerDay',
    command: '--xicaras',
    title: 'Quantas xícaras por dia saem na sua casa?',
    help: 'Uma xícara leva cerca de 10 g de café: 250 g rendem perto de 25 xícaras.',
    options: [
      { value: 'ATE_1', title: 'Até uma', text: 'Um café por dia, ou nem isso.', level: 1 },
      { value: 'DUAS', title: 'Duas', text: 'Uma de manhã, outra à tarde.', level: 2 },
      { value: 'TRES_OU_MAIS', title: 'Três ou mais', text: 'A cafeteira não descansa.', level: 3 },
    ],
  },
];

export const PROFILE_CONTENT: Record<TasteProfileKind, { name: string; text: string }> = {
  CLASSICO: {
    name: 'Clássico',
    text: 'Você gosta de café com cara de café: encorpado, pouco ácido, com lembrança de chocolate e castanhas. Vamos mandar grãos nessa linha, sem sustos na xícara.',
  },
  EQUILIBRADO: {
    name: 'Equilibrado',
    text: 'Você gosta de café doce e redondo, com acidez e corpo na medida. Vamos mandar grãos que ficam no meio do caminho entre o achocolatado e o frutado.',
  },
  FRUTADO: {
    name: 'Frutado',
    text: 'Você gosta de café vivo: leve, com acidez presente e lembrança de frutas e flores. Vamos mandar grãos claros e aromáticos, longe do amargo.',
  },
  EXPLORADOR: {
    name: 'Explorador',
    text: 'Você quer novidade. Todo mês vai para você o lote mais diferente do ciclo, e o seu gosto serve de referência para o que acompanha.',
  },
};

export const GRIND_LABEL: Record<Grind, string> = {
  GRAOS: 'Em grãos',
  GROSSA: 'Grossa (prensa francesa)',
  MEDIA: 'Média (coado)',
  MEDIA_FINA: 'Média-fina (moka, Aeropress)',
  FINA: 'Fina (espresso)',
};

export const PLAN_LABEL: Record<PlanId, string> = {
  LITE: 'Lite · 250 g por mês',
  PRO: 'Pro · 500 g por mês',
  MAX: 'Max · 1 kg por mês',
};
