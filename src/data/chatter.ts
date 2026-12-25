import type { Line } from './campaigns/types';

/** Falas que valem para qualquer planeta: gente nova, famílias, doenças e a vida que volta. */
export const COMMON: { when: string; lines: Line[] }[] = [
  { when: 'arrive:lia', lines: [{ who: 'lia', text: 'Trouxe seringas, um microscópio e nenhuma bagagem. Alguém aqui já tomou vacina na vida?' }, { who: 'maya', text: 'Bem-vinda, Lia. Você vai gostar daqui. Tudo quer matar a gente, mas devagar.' }] },
  { when: 'arrive:teo', lines: [{ who: 'teo', text: 'Então é isso? Achei que tinha mais planeta no planeta.' }, { who: 'alex', text: 'Tem. Está embaixo da poeira. Pega uma pá, Téo.' }] },
  { when: 'birth', lines: [{ who: 'iris', text: 'Registro atualizado. Pela primeira vez desde o pouso, alguém neste planeta não veio de fora.' }, { who: 'maya', text: 'Cabe nos braços. E já tem um mundo inteiro.' }] },
  { when: 'teen', lines: [{ who: 'alex', text: 'Ontem engatinhava. Hoje quer saber como funciona a oficina.' }] },
  { when: 'grown', lines: [{ who: 'iris', text: 'Primeira pessoa adulta nascida aqui. Sugestão: atualizar o termo "missão" para "cidade".' }] },
  { when: 'sick', lines: [{ who: 'iris', text: 'Alerta de saúde. Alguém da equipe está doente. Descanso no abrigo acelera a recuperação e evita que a doença passe adiante.' }, { who: 'maya', text: 'Com um Laboratório médico dá para estudar isso e fazer uma vacina.' }] },
  { when: 'studied', lines: [{ who: 'maya', text: 'Entendi como ela funciona. Agora é produzir as doses e vacinar todo mundo.' }] },
  { when: 'vaccine', lines: [{ who: 'iris', text: 'Primeira dose aplicada. Imunidade permanente. Filhos de pessoas vacinadas têm chance de nascer imunes.' }] },
  { when: 'bornImmune', lines: [{ who: 'maya', text: 'O exame deu imune. Nasceu com a proteção de uma vacina que nem precisou tomar.' }] },
  { when: 'wild:insect', lines: [{ who: 'maya', text: 'Um besouro! Ninguém mexe. Ninguém respira perto dele.' }] },
  { when: 'wild:flower', lines: [{ who: 'alex', text: 'Tem flor no campo. Flor de verdade, um monte. Não plantei nada ali.' }] },
  { when: 'wild:bird', lines: [{ who: 'maya', text: 'Escuta. São asas.' }] },
  { when: 'wild:fish', lines: [{ who: 'alex', text: 'Alguma coisa pulou no rio. Alguma coisa viva.' }, { who: 'maya', text: 'Ovas aguentam décadas no lodo seco. Era só a água voltar.' }] },
  { when: 'decor', lines: [{ who: 'maya', text: 'Não produz nada. Não protege de nada. É a melhor coisa que a gente construiu esta semana.' }] },
  { when: 'robot', lines: [{ who: 'iris', text: 'Novo membro da equipe registrado. Não come, não dorme e já perguntou onde fica a tomada.' }, { who: 'alex', text: 'Gostei. Tem prioridades.' }] },
  { when: 'boat', lines: [{ who: 'alex', text: 'Um barco. A gente tem um barco. A gente tem ÁGUA para um barco.' }] },
  { when: 'isle', lines: [{ who: 'maya', text: 'Terra que ninguém pisa há uma vida inteira. Anota tudo.' }] },
  { when: 'post', lines: [{ who: 'iris', text: 'Primeira base fora do continente. O planeta ficou um pouco maior hoje.' }] },
  { when: 'volcano:signs', lines: [{ who: 'iris', text: 'Tremores de origem vulcânica. A montanha está limpando a garganta.' }, { who: 'maya', text: 'Tira todo mundo de perto dela. Agora.' }] },
  { when: 'volcano:light', lines: [{ who: 'alex', text: 'Uma erupção leve, segundo a ÍRIS. Não quero conhecer a pesada.' }] },
  { when: 'volcano:strong', lines: [{ who: 'maya', text: 'É dia e está escuro. O céu inteiro virou cinza.' }, { who: 'iris', text: 'Dado curioso: solo vulcânico é o mais fértil que existe. Falaremos disso quando parar de chover pedra.' }] },
  { when: 'wild:frog', lines: [{ who: 'iris', text: 'Ruído não identificado na margem do lago. Correção: são sapos. Muitos.' }] },
];
