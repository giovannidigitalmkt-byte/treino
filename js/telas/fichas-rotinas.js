// Rotinas prontas por objetivo: os dados e as contas puras (sem DOM, sem banco).
// A tela que usa isto é fichas.js (#/fichas/rotinas). Testes em testes/rotinas.test.js.
//
// Formato de um exercício da rotina: [idDoCatalogo, séries, repsMin, repsMax, descansoSeg].
// Em exercício medido em segundos (prancha), repsMin/repsMax são segundos.

import { proximaLetra, novoItem } from './fichas-logica.js';

export const OBJETIVOS = [
  { id: 'comecar', nome: 'Começar ou saúde', texto: 'Primeiros meses de academia, com máquinas e movimentos simples.' },
  { id: 'hipertrofia', nome: 'Ganhar massa', texto: 'Mais séries, repetições moderadas e descanso médio.' },
  { id: 'forca', nome: 'Ganhar força', texto: 'Poucas repetições com carga alta e descanso longo.' },
  { id: 'condicionamento', nome: 'Emagrecer e condicionar', texto: 'Mais repetições e descanso curto, para manter o ritmo.' },
];

export const NIVEIS = [
  { id: 'iniciante', nome: 'Iniciante', texto: 'Até uns 6 meses de treino.' },
  { id: 'intermediario', nome: 'Intermediário', texto: 'De 6 meses a 2 anos.' },
  { id: 'avancado', nome: 'Avançado', texto: 'Mais de 2 anos, com boa técnica.' },
];

// ---------------------------------------------------------------- sessões

const x = (id, series, min, max, descanso) => [id, series, min, max, descanso];

// --- começar / saúde (máquinas, 2 a 3 séries de 10 a 15)
const COMECAR_A = {
  titulo: 'Corpo inteiro', itens: [
    x('leg-press-45', 3, 10, 15, 60), x('supino-maquina', 3, 10, 15, 60), x('puxada-alta', 3, 10, 15, 60),
    x('desenvolvimento-maquina', 2, 10, 15, 60), x('mesa-flexora', 3, 10, 15, 60), x('triceps-corda', 2, 12, 15, 45),
    x('rosca-alternada', 2, 12, 15, 45), x('abdominal-supra', 3, 12, 15, 45)],
};
const COMECAR_B = {
  titulo: 'Corpo inteiro', itens: [
    x('cadeira-extensora', 3, 10, 15, 60), x('voador', 3, 10, 15, 60), x('remada-baixa', 3, 10, 15, 60),
    x('elevacao-lateral', 2, 12, 15, 45), x('stiff', 3, 10, 12, 60), x('rosca-polia', 2, 12, 15, 45),
    x('panturrilha-em-pe', 3, 12, 15, 45), x('prancha', 3, 20, 30, 45)],
};
const COMECAR_C = {
  titulo: 'Corpo inteiro', itens: [
    x('agachamento-smith', 3, 10, 12, 75), x('supino-inclinado-halteres', 3, 10, 12, 60), x('puxada-triangulo', 3, 10, 12, 60),
    x('desenvolvimento-halteres', 2, 10, 12, 60), x('cadeira-flexora', 3, 10, 15, 60), x('triceps-pulley', 2, 12, 15, 45),
    x('rosca-martelo', 2, 12, 15, 45), x('abdominal-infra', 3, 12, 15, 45)],
};

// --- hipertrofia (3 a 4 séries de 8 a 12, 60 a 90 s)
const HIP_INI_A = {
  titulo: 'Corpo inteiro', itens: [
    x('leg-press-45', 3, 10, 12, 75), x('supino-maquina', 3, 10, 12, 75), x('puxada-alta', 3, 10, 12, 75),
    x('desenvolvimento-halteres', 3, 10, 12, 60), x('mesa-flexora', 3, 10, 12, 60), x('triceps-corda', 3, 10, 12, 60),
    x('rosca-direta', 3, 10, 12, 60), x('abdominal-supra', 3, 12, 15, 45)],
};
const HIP_INI_B = {
  titulo: 'Corpo inteiro', itens: [
    x('agachamento-smith', 3, 10, 12, 75), x('supino-inclinado-halteres', 3, 10, 12, 75), x('remada-baixa', 3, 10, 12, 75),
    x('elevacao-lateral', 3, 12, 15, 45), x('stiff', 3, 10, 12, 75), x('triceps-testa', 3, 10, 12, 60),
    x('rosca-martelo', 3, 10, 12, 60), x('panturrilha-em-pe', 3, 12, 15, 45), x('prancha', 3, 30, 45, 45)],
};
const HIP_INI_C = {
  titulo: 'Corpo inteiro', itens: [
    x('cadeira-extensora', 3, 10, 12, 60), x('voador', 3, 10, 12, 60), x('puxada-triangulo', 3, 10, 12, 75),
    x('desenvolvimento-maquina', 3, 10, 12, 60), x('cadeira-flexora', 3, 10, 12, 60), x('triceps-pulley', 3, 10, 12, 60),
    x('rosca-alternada', 3, 10, 12, 60), x('elevacao-pelvica', 3, 10, 12, 75), x('abdominal-infra', 3, 12, 15, 45)],
};

const HIP_SUP_A = {
  titulo: 'Superior · Peito e costas', itens: [
    x('supino-reto-halteres', 4, 8, 12, 90), x('puxada-alta', 4, 8, 12, 75), x('desenvolvimento-maquina', 3, 8, 12, 75),
    x('remada-baixa', 3, 10, 12, 75), x('elevacao-lateral', 3, 12, 15, 45), x('triceps-corda', 3, 10, 12, 60),
    x('rosca-direta', 3, 10, 12, 60), x('abdominal-supra', 3, 12, 15, 45)],
};
const HIP_INF_A = {
  titulo: 'Inferior · Quadríceps', itens: [
    x('agachamento-livre', 4, 8, 10, 120), x('leg-press-45', 3, 10, 12, 90), x('mesa-flexora', 3, 10, 12, 60),
    x('stiff', 3, 8, 12, 90), x('cadeira-extensora', 3, 12, 15, 60), x('panturrilha-em-pe', 4, 12, 15, 45),
    x('abdominal-polia', 3, 12, 15, 45)],
};
const HIP_SUP_B = {
  titulo: 'Superior · Ombros e costas', itens: [
    x('supino-inclinado-halteres', 4, 8, 12, 90), x('remada-curvada', 4, 8, 12, 90), x('desenvolvimento-halteres', 3, 8, 12, 75),
    x('puxada-triangulo', 3, 10, 12, 75), x('voador', 3, 10, 15, 60), x('crucifixo-inverso', 3, 12, 15, 45),
    x('triceps-testa', 3, 10, 12, 60), x('rosca-martelo', 3, 10, 12, 60)],
};
const HIP_INF_B = {
  titulo: 'Inferior · Glúteos e posterior', itens: [
    x('agachamento-hack', 4, 8, 12, 90), x('afundo-halteres', 3, 10, 12, 75), x('cadeira-flexora', 3, 10, 12, 60),
    x('elevacao-pelvica', 4, 8, 12, 90), x('cadeira-extensora', 3, 12, 15, 60), x('panturrilha-sentado', 4, 12, 15, 45),
    x('abdominal-bicicleta', 3, 15, 20, 45)],
};

const PPL_EMPURRAR_A = {
  titulo: 'Empurrar · Peito, ombros e tríceps', itens: [
    x('supino-reto-barra', 4, 8, 10, 90), x('supino-inclinado-halteres', 4, 8, 12, 75), x('voador', 3, 10, 15, 60),
    x('desenvolvimento-halteres', 4, 8, 12, 75), x('elevacao-lateral', 4, 12, 15, 45), x('triceps-corda', 3, 10, 15, 60),
    x('triceps-testa', 3, 8, 12, 60)],
};
const PPL_PUXAR_A = {
  titulo: 'Puxar · Costas e bíceps', itens: [
    x('puxada-alta', 4, 8, 12, 75), x('remada-curvada', 4, 8, 10, 90), x('remada-baixa', 3, 10, 12, 75),
    x('pulldown-bracos-estendidos', 3, 10, 12, 60), x('face-pull', 3, 12, 15, 45), x('crucifixo-inverso', 3, 12, 15, 45),
    x('rosca-direta', 4, 8, 12, 60), x('rosca-martelo', 3, 10, 12, 60)],
};
const PPL_PERNAS_A = {
  titulo: 'Pernas · Quadríceps e posterior', itens: [
    x('agachamento-livre', 4, 6, 10, 120), x('leg-press-45', 4, 10, 12, 90), x('stiff', 4, 8, 12, 90),
    x('cadeira-extensora', 3, 12, 15, 60), x('mesa-flexora', 3, 10, 12, 60), x('panturrilha-em-pe', 4, 12, 15, 45),
    x('abdominal-polia', 3, 12, 15, 45)],
};
const PPL_EMPURRAR_B = {
  titulo: 'Empurrar · Ênfase em peito superior', itens: [
    x('supino-inclinado-barra', 4, 8, 10, 90), x('supino-reto-halteres', 3, 8, 12, 75), x('crossover', 3, 12, 15, 60),
    x('desenvolvimento-maquina', 3, 8, 12, 75), x('elevacao-lateral-polia', 4, 12, 15, 45), x('triceps-pulley', 3, 10, 12, 60),
    x('mergulho-banco', 3, 10, 15, 60)],
};
const PPL_PUXAR_B = {
  titulo: 'Puxar · Ênfase em dorsais', itens: [
    x('barra-fixa', 4, 6, 10, 90), x('remada-cavalinho', 4, 8, 12, 90), x('puxada-triangulo', 3, 10, 12, 75),
    x('remada-unilateral', 3, 10, 12, 60), x('encolhimento', 3, 10, 15, 60), x('rosca-scott', 3, 8, 12, 60),
    x('rosca-polia', 3, 10, 15, 45), x('hiperextensao', 3, 12, 15, 45)],
};
const PPL_PERNAS_B = {
  titulo: 'Pernas · Glúteos e posterior', itens: [
    x('agachamento-hack', 4, 8, 12, 90), x('elevacao-pelvica', 4, 8, 12, 90), x('afundo-halteres', 3, 10, 12, 75),
    x('cadeira-flexora', 4, 10, 12, 60), x('cadeira-abdutora', 3, 12, 15, 45), x('panturrilha-sentado', 4, 12, 15, 45),
    x('abdominal-bicicleta', 3, 15, 20, 45)],
};

const HIP_AVAN_PEITO = {
  titulo: 'Peito e tríceps', itens: [
    x('supino-reto-barra', 4, 6, 10, 120), x('supino-inclinado-halteres', 4, 8, 12, 90), x('crucifixo-inclinado', 3, 10, 12, 60),
    x('crossover', 3, 12, 15, 60), x('triceps-testa', 4, 8, 12, 60), x('triceps-corda', 3, 10, 15, 60),
    x('mergulho-banco', 3, 10, 15, 60)],
};
const HIP_AVAN_COSTAS = {
  titulo: 'Costas e bíceps', itens: [
    x('barra-fixa', 4, 6, 10, 90), x('remada-curvada', 4, 8, 10, 90), x('puxada-triangulo', 3, 10, 12, 75),
    x('remada-baixa', 3, 10, 12, 75), x('pulldown-bracos-estendidos', 3, 12, 15, 60), x('rosca-direta', 4, 8, 12, 60),
    x('rosca-scott', 3, 10, 12, 60), x('rosca-martelo', 3, 10, 12, 60)],
};
const HIP_AVAN_PERNAS = {
  titulo: 'Pernas', itens: [
    x('agachamento-livre', 5, 6, 10, 120), x('leg-press-45', 4, 10, 12, 90), x('agachamento-bulgaro', 3, 8, 12, 75),
    x('cadeira-extensora', 4, 12, 15, 60), x('mesa-flexora', 4, 10, 12, 60), x('stiff', 3, 8, 12, 90),
    x('panturrilha-em-pe', 5, 12, 15, 45)],
};
const HIP_AVAN_OMBROS = {
  titulo: 'Ombros e abdômen', itens: [
    x('desenvolvimento-barra', 4, 6, 10, 90), x('desenvolvimento-halteres', 3, 8, 12, 75), x('elevacao-lateral', 5, 12, 15, 45),
    x('elevacao-frontal', 3, 10, 12, 45), x('crucifixo-inverso', 4, 12, 15, 45), x('encolhimento', 4, 10, 12, 60),
    x('abdominal-polia', 4, 12, 15, 45), x('prancha', 3, 40, 60, 45)],
};
const HIP_AVAN_POSTERIOR = {
  titulo: 'Posterior, glúteos e panturrilha', itens: [
    x('levantamento-terra', 4, 5, 8, 150), x('elevacao-pelvica', 4, 8, 12, 90), x('stiff', 4, 8, 12, 90),
    x('cadeira-flexora', 4, 10, 12, 60), x('gluteo-polia', 3, 12, 15, 45), x('panturrilha-sentado', 4, 12, 15, 45),
    x('abdominal-infra', 3, 12, 15, 45)],
};

const HIP_INT5_PEITO = {
  titulo: 'Peito e tríceps', itens: [
    x('supino-reto-halteres', 4, 8, 12, 90), x('supino-inclinado-barra', 4, 8, 12, 90), x('voador', 3, 10, 15, 60),
    x('crossover', 3, 12, 15, 60), x('triceps-pulley', 3, 10, 12, 60), x('triceps-frances', 3, 10, 12, 60),
    x('triceps-corda', 3, 12, 15, 45)],
};
const HIP_INT5_COSTAS = {
  titulo: 'Costas e bíceps', itens: [
    x('puxada-alta', 4, 8, 12, 75), x('remada-curvada', 4, 8, 12, 90), x('remada-baixa', 3, 10, 12, 75),
    x('pulldown-bracos-estendidos', 3, 10, 12, 60), x('rosca-direta', 3, 8, 12, 60), x('rosca-alternada', 3, 10, 12, 60),
    x('rosca-martelo', 3, 10, 12, 60)],
};
const HIP_INT5_PERNAS = {
  titulo: 'Pernas', itens: [
    x('agachamento-livre', 4, 8, 10, 120), x('leg-press-45', 4, 10, 12, 90), x('cadeira-extensora', 3, 12, 15, 60),
    x('afundo-halteres', 3, 10, 12, 75), x('mesa-flexora', 3, 10, 12, 60), x('panturrilha-em-pe', 4, 12, 15, 45),
    x('abdominal-supra', 3, 12, 15, 45)],
};
const HIP_INT5_OMBROS = {
  titulo: 'Ombros e abdômen', itens: [
    x('desenvolvimento-halteres', 4, 8, 12, 75), x('elevacao-lateral', 4, 12, 15, 45), x('elevacao-frontal', 3, 10, 12, 45),
    x('crucifixo-inverso', 3, 12, 15, 45), x('encolhimento', 3, 10, 12, 60), x('abdominal-polia', 3, 12, 15, 45),
    x('prancha', 3, 30, 45, 45), x('abdominal-bicicleta', 3, 15, 20, 45)],
};
const HIP_INT5_POSTERIOR = {
  titulo: 'Posterior e glúteos', itens: [
    x('stiff', 4, 8, 12, 90), x('elevacao-pelvica', 4, 8, 12, 90), x('mesa-flexora', 3, 10, 12, 60),
    x('cadeira-flexora', 3, 10, 12, 60), x('agachamento-sumo', 3, 10, 12, 75), x('cadeira-abdutora', 3, 12, 15, 45),
    x('panturrilha-sentado', 4, 12, 15, 45)],
};

// --- força (4 a 5 séries de 4 a 6, 2 a 3 min nos movimentos principais)
const FOR_INI_A = {
  titulo: 'Corpo inteiro', itens: [
    x('agachamento-smith', 4, 5, 8, 120), x('supino-reto-halteres', 4, 5, 8, 120), x('remada-baixa', 3, 6, 10, 90),
    x('desenvolvimento-maquina', 3, 6, 10, 90), x('prancha', 3, 30, 45, 60)],
};
const FOR_INI_B = {
  titulo: 'Corpo inteiro', itens: [
    x('leg-press-45', 4, 6, 10, 120), x('supino-maquina', 4, 6, 8, 120), x('puxada-alta', 4, 6, 10, 90),
    x('stiff', 3, 6, 10, 120), x('rosca-direta', 3, 8, 10, 60), x('triceps-pulley', 3, 8, 10, 60)],
};
const FOR_INI_C = {
  titulo: 'Corpo inteiro', itens: [
    x('agachamento-hack', 4, 6, 8, 120), x('supino-inclinado-halteres', 4, 6, 8, 120), x('remada-curvada', 4, 6, 8, 120),
    x('desenvolvimento-halteres', 3, 6, 10, 90), x('elevacao-pelvica', 3, 6, 10, 90), x('abdominal-polia', 3, 10, 12, 45)],
};

const FOR_INT_A = {
  titulo: 'Corpo inteiro · Agachamento e supino', itens: [
    x('agachamento-livre', 5, 4, 6, 180), x('supino-reto-barra', 5, 4, 6, 180), x('remada-curvada', 4, 5, 8, 120),
    x('desenvolvimento-halteres', 3, 6, 8, 90), x('rosca-direta', 3, 8, 10, 60), x('abdominal-polia', 3, 10, 12, 45)],
};
const FOR_INT_B = {
  titulo: 'Corpo inteiro · Terra e desenvolvimento', itens: [
    x('levantamento-terra', 4, 3, 5, 180), x('desenvolvimento-barra', 4, 4, 6, 150), x('barra-fixa', 4, 5, 8, 120),
    x('leg-press-45', 3, 8, 10, 120), x('supino-fechado', 3, 6, 8, 90), x('prancha', 3, 40, 60, 60)],
};
const FOR_INT_C = {
  titulo: 'Corpo inteiro · Variações', itens: [
    x('agachamento-hack', 4, 5, 8, 150), x('supino-inclinado-barra', 4, 5, 8, 150), x('remada-cavalinho', 4, 6, 8, 120),
    x('stiff', 3, 6, 8, 120), x('elevacao-lateral', 3, 10, 12, 45), x('triceps-testa', 3, 8, 10, 60)],
};

const FOR_SUP_A = {
  titulo: 'Superior · Supino e remada', itens: [
    x('supino-reto-barra', 5, 4, 6, 180), x('remada-curvada', 5, 4, 6, 150), x('desenvolvimento-halteres', 3, 6, 8, 120),
    x('puxada-alta', 3, 6, 8, 90), x('triceps-testa', 3, 6, 8, 75), x('rosca-direta', 3, 6, 8, 75)],
};
const FOR_INF_A = {
  titulo: 'Inferior · Agachamento', itens: [
    x('agachamento-livre', 5, 4, 6, 180), x('stiff', 4, 5, 8, 150), x('leg-press-45', 3, 8, 10, 120),
    x('mesa-flexora', 3, 8, 10, 75), x('panturrilha-em-pe', 4, 8, 12, 60), x('abdominal-polia', 3, 10, 12, 45)],
};
const FOR_SUP_B = {
  titulo: 'Superior · Desenvolvimento e barra', itens: [
    x('desenvolvimento-barra', 5, 4, 6, 180), x('barra-fixa', 5, 4, 6, 150), x('supino-inclinado-halteres', 3, 6, 8, 120),
    x('remada-baixa', 3, 6, 8, 90), x('supino-fechado', 3, 6, 8, 90), x('rosca-martelo', 3, 6, 8, 75)],
};
const FOR_INF_B = {
  titulo: 'Inferior · Terra', itens: [
    x('levantamento-terra', 5, 3, 5, 180), x('agachamento-hack', 4, 6, 8, 150), x('afundo-halteres', 3, 6, 8, 90),
    x('elevacao-pelvica', 3, 6, 10, 90), x('panturrilha-sentado', 4, 8, 12, 60), x('prancha', 3, 40, 60, 60)],
};

// --- emagrecimento e condicionamento (2 a 3 séries de 12 a 15, 30 a 45 s)
const CON_INI_A = {
  titulo: 'Corpo inteiro', itens: [
    x('leg-press-45', 3, 12, 15, 45), x('supino-maquina', 3, 12, 15, 45), x('remada-baixa', 3, 12, 15, 45),
    x('agachamento-taca', 3, 12, 15, 45), x('desenvolvimento-maquina', 3, 12, 15, 45), x('mesa-flexora', 3, 12, 15, 45),
    x('elevacao-lateral', 3, 12, 15, 30), x('abdominal-supra', 3, 15, 20, 30), x('prancha', 3, 20, 30, 30),
    x('abdominal-bicicleta', 3, 15, 20, 30)],
};
const CON_INI_B = {
  titulo: 'Corpo inteiro', itens: [
    x('agachamento-smith', 3, 12, 15, 45), x('flexao', 3, 8, 15, 45), x('puxada-alta', 3, 12, 15, 45),
    x('afundo-halteres', 3, 12, 15, 45), x('rosca-alternada', 3, 12, 15, 30), x('triceps-corda', 3, 12, 15, 30),
    x('cadeira-extensora', 3, 12, 15, 45), x('ponte-gluteo', 3, 15, 20, 30), x('abdominal-infra', 3, 12, 15, 30),
    x('panturrilha-em-pe', 3, 15, 20, 30)],
};
const CON_INI_C = {
  titulo: 'Corpo inteiro', itens: [
    x('leg-press-45', 3, 12, 15, 45), x('voador', 3, 12, 15, 45), x('puxada-triangulo', 3, 12, 15, 45),
    x('passada', 3, 12, 15, 45), x('desenvolvimento-halteres', 3, 12, 15, 45), x('cadeira-flexora', 3, 12, 15, 45),
    x('crucifixo-inverso', 3, 12, 15, 30), x('abdominal-polia', 3, 12, 15, 30), x('prancha-lateral', 3, 20, 30, 30),
    x('subida-banco', 3, 12, 15, 30)],
};

const CON_INT_A = {
  titulo: 'Pernas e empurrar', itens: [
    x('agachamento-livre', 3, 12, 15, 45), x('supino-reto-halteres', 3, 12, 15, 45), x('afundo-halteres', 3, 12, 15, 45),
    x('desenvolvimento-halteres', 3, 12, 15, 45), x('leg-press-45', 3, 12, 15, 45), x('flexao', 3, 10, 15, 45),
    x('elevacao-lateral', 3, 12, 15, 30), x('triceps-corda', 3, 12, 15, 30), x('abdominal-bicicleta', 3, 15, 20, 30),
    x('prancha', 3, 30, 45, 30)],
};
const CON_INT_B = {
  titulo: 'Costas, posterior e core', itens: [
    x('puxada-alta', 3, 12, 15, 45), x('stiff', 3, 12, 15, 45), x('remada-baixa', 3, 12, 15, 45),
    x('elevacao-pelvica', 3, 12, 15, 45), x('remada-unilateral', 3, 12, 15, 45), x('mesa-flexora', 3, 12, 15, 45),
    x('face-pull', 3, 12, 15, 30), x('rosca-alternada', 3, 12, 15, 30), x('elevacao-pernas-barra', 3, 10, 15, 30),
    x('prancha-lateral', 3, 20, 30, 30)],
};
const CON_INT_C = {
  titulo: 'Corpo inteiro em ritmo', itens: [
    x('agachamento-taca', 3, 12, 15, 40), x('crossover', 3, 12, 15, 40), x('barra-fixa', 3, 6, 10, 45),
    x('passada', 3, 12, 15, 40), x('desenvolvimento-maquina', 3, 12, 15, 40), x('cadeira-extensora', 3, 12, 15, 40),
    x('cadeira-flexora', 3, 12, 15, 40), x('rosca-polia', 3, 12, 15, 30), x('abdominal-polia', 3, 12, 15, 30),
    x('panturrilha-leg-press', 3, 15, 20, 30)],
};

const CON_AVA_SUP_A = {
  titulo: 'Superior · Empurrar e puxar', itens: [
    x('supino-inclinado-halteres', 3, 12, 15, 40), x('remada-baixa', 3, 12, 15, 40), x('desenvolvimento-halteres', 3, 12, 15, 40),
    x('puxada-triangulo', 3, 12, 15, 40), x('flexao', 3, 12, 20, 40), x('elevacao-lateral', 3, 12, 15, 30),
    x('triceps-corda', 3, 12, 15, 30), x('rosca-alternada', 3, 12, 15, 30), x('abdominal-bicicleta', 3, 15, 20, 30),
    x('prancha', 3, 40, 60, 30)],
};
const CON_AVA_INF_A = {
  titulo: 'Inferior · Pernas e glúteos', itens: [
    x('agachamento-livre', 4, 12, 15, 60), x('afundo-halteres', 3, 12, 15, 45), x('leg-press-45', 3, 12, 15, 45),
    x('elevacao-pelvica', 3, 12, 15, 45), x('mesa-flexora', 3, 12, 15, 40), x('cadeira-extensora', 3, 12, 15, 40),
    x('passada', 3, 12, 15, 40), x('panturrilha-em-pe', 3, 15, 20, 30), x('abdominal-polia', 3, 12, 15, 30)],
};
const CON_AVA_SUP_B = {
  titulo: 'Superior · Costas e ombros', itens: [
    x('barra-fixa', 4, 6, 10, 60), x('supino-reto-halteres', 3, 12, 15, 40), x('remada-curvada', 3, 12, 15, 45),
    x('desenvolvimento-maquina', 3, 12, 15, 40), x('crossover', 3, 12, 15, 40), x('face-pull', 3, 12, 15, 30),
    x('triceps-pulley', 3, 12, 15, 30), x('rosca-martelo', 3, 12, 15, 30), x('elevacao-pernas-barra', 3, 10, 15, 30),
    x('prancha-lateral', 3, 30, 45, 30)],
};
const CON_AVA_INF_B = {
  titulo: 'Inferior · Posterior e core', itens: [
    x('stiff', 4, 12, 15, 60), x('agachamento-bulgaro', 3, 10, 12, 45), x('cadeira-flexora', 3, 12, 15, 40),
    x('agachamento-sumo', 3, 12, 15, 45), x('subida-banco', 3, 12, 15, 40), x('cadeira-abdutora', 3, 15, 20, 30),
    x('panturrilha-sentado', 3, 15, 20, 30), x('abdominal-infra', 3, 15, 20, 30), x('giro-russo', 3, 15, 20, 30)],
};

// ---------------------------------------------------------------- as rotinas

const r = (objetivo, nivel, dias, nome, descricao, fichas) => ({ id: `${objetivo}-${nivel}-${dias}d`, objetivo, nivel, dias, nome, descricao, fichas });

export const ROTINAS = [
  r('comecar', 'iniciante', 2, 'Corpo inteiro, 2 dias', 'Duas fichas que alternam, quase todas em máquinas. Bom para criar o hábito sem pressa.', [COMECAR_A, COMECAR_B]),
  r('comecar', 'iniciante', 3, 'Corpo inteiro, 3 dias', 'Três fichas que alternam. Máquinas e halteres leves, para aprender os movimentos.', [COMECAR_A, COMECAR_B, COMECAR_C]),

  r('hipertrofia', 'iniciante', 2, 'Corpo inteiro A/B', 'Duas fichas de corpo inteiro que alternam. Base para ganhar massa com poucos dias livres.', [HIP_INI_A, HIP_INI_B]),
  r('hipertrofia', 'iniciante', 3, 'Corpo inteiro ABC', 'Três fichas de corpo inteiro, cada músculo trabalhado umas 2 vezes por semana.', [HIP_INI_A, HIP_INI_B, HIP_INI_C]),
  r('hipertrofia', 'iniciante', 4, 'Superior e inferior', 'Superior, inferior, superior, inferior. Cada músculo entra 2 vezes por semana.', [HIP_SUP_A, HIP_INF_A, HIP_SUP_B, HIP_INF_B]),
  r('hipertrofia', 'intermediario', 3, 'Empurrar, puxar e pernas', 'Uma ficha para empurrar, uma para puxar e uma para pernas.', [PPL_EMPURRAR_A, PPL_PUXAR_A, PPL_PERNAS_A]),
  r('hipertrofia', 'intermediario', 4, 'Superior e inferior', 'Duas fichas de superior e duas de inferior, com mais volume por grupo muscular.', [HIP_SUP_A, HIP_INF_A, HIP_SUP_B, HIP_INF_B]),
  r('hipertrofia', 'intermediario', 5, 'ABCDE por grupo muscular', 'Cada dia foca um ou dois grupos musculares, com bastante volume.', [HIP_INT5_PEITO, HIP_INT5_COSTAS, HIP_INT5_PERNAS, HIP_INT5_OMBROS, HIP_INT5_POSTERIOR]),
  r('hipertrofia', 'intermediario', 6, 'Empurrar, puxar e pernas (2 voltas)', 'A sequência empurrar, puxar e pernas duas vezes por semana.', [PPL_EMPURRAR_A, PPL_PUXAR_A, PPL_PERNAS_A, PPL_EMPURRAR_B, PPL_PUXAR_B, PPL_PERNAS_B]),
  r('hipertrofia', 'avancado', 4, 'ABCD por grupo muscular', 'Peito, costas, pernas e ombros em dias separados, com mais séries por exercício.', [HIP_AVAN_PEITO, HIP_AVAN_COSTAS, HIP_AVAN_PERNAS, HIP_AVAN_OMBROS]),
  r('hipertrofia', 'avancado', 5, 'ABCDE por grupo muscular', 'Cinco dias, um foco por dia, com alto volume e movimentos livres.', [HIP_AVAN_PEITO, HIP_AVAN_COSTAS, HIP_AVAN_PERNAS, HIP_AVAN_OMBROS, HIP_AVAN_POSTERIOR]),
  r('hipertrofia', 'avancado', 6, 'Empurrar, puxar e pernas (2 voltas)', 'Seis dias: empurrar, puxar e pernas duas vezes, com variações na segunda volta.', [PPL_EMPURRAR_A, PPL_PUXAR_A, PPL_PERNAS_A, PPL_EMPURRAR_B, PPL_PUXAR_B, PPL_PERNAS_B]),

  r('forca', 'iniciante', 3, 'Corpo inteiro, base de força', 'Poucas repetições nos movimentos básicos, com cargas que você controla bem. Técnica primeiro.', [FOR_INI_A, FOR_INI_B, FOR_INI_C]),
  r('forca', 'intermediario', 3, 'Corpo inteiro pesado', 'Agachamento, supino, terra e desenvolvimento em fichas que alternam.', [FOR_INT_A, FOR_INT_B, FOR_INT_C]),
  r('forca', 'intermediario', 4, 'Superior e inferior pesado', 'Dois dias de superior e dois de inferior, com os movimentos principais no início.', [FOR_SUP_A, FOR_INF_A, FOR_SUP_B, FOR_INF_B]),
  r('forca', 'avancado', 4, 'Superior e inferior pesado', 'Séries pesadas e descanso longo nos movimentos principais. Pede boa técnica e alguém para ajudar.', [FOR_SUP_A, FOR_INF_A, FOR_SUP_B, FOR_INF_B]),

  r('condicionamento', 'iniciante', 2, 'Corpo inteiro em ritmo, 2 dias', 'Fichas longas com descanso curto, para manter o corpo em movimento.', [CON_INI_A, CON_INI_B]),
  r('condicionamento', 'iniciante', 3, 'Corpo inteiro em ritmo, 3 dias', 'Três fichas de corpo inteiro com descanso curto e muitos exercícios.', [CON_INI_A, CON_INI_B, CON_INI_C]),
  r('condicionamento', 'intermediario', 3, 'Treino em ritmo ABC', 'Três fichas com repetições altas e descanso curto, juntando musculação e core.', [CON_INT_A, CON_INT_B, CON_INT_C]),
  r('condicionamento', 'avancado', 4, 'Superior e inferior em ritmo', 'Quatro dias com volume alto e descanso curto. Pede bom preparo.', [CON_AVA_SUP_A, CON_AVA_INF_A, CON_AVA_SUP_B, CON_AVA_INF_B]),
];

// ---------------------------------------------------------------- consultas

export const rotinaPorId = (id) => ROTINAS.find((x1) => x1.id === id) ?? null;

export function niveisDoObjetivo(objetivo) {
  const tem = new Set(ROTINAS.filter((x1) => x1.objetivo === objetivo).map((x1) => x1.nivel));
  return NIVEIS.filter((n) => tem.has(n.id));
}

export function diasDoNivel(objetivo, nivel) {
  return [...new Set(ROTINAS.filter((x1) => x1.objetivo === objetivo && x1.nivel === nivel).map((x1) => x1.dias))].sort((a, b) => a - b);
}

export function buscarRotina(objetivo, nivel, dias) {
  return ROTINAS.find((x1) => x1.objetivo === objetivo && x1.nivel === nivel && x1.dias === dias) ?? null;
}

/** Ajusta a escolha para uma combinação que existe: troca nível ou dias pelo mais próximo. */
export function ajustarEscolha(objetivo, nivel, dias) {
  const niveis = niveisDoObjetivo(objetivo);
  if (!niveis.length) return null;
  const nivelOk = niveis.find((n) => n.id === nivel)?.id ?? niveis[0].id;
  const lista = diasDoNivel(objetivo, nivelOk);
  const alvo = Number.isFinite(dias) ? dias : lista[0];
  const diasOk = lista.reduce((melhor, d) => (Math.abs(d - alvo) < Math.abs(melhor - alvo) ? d : melhor), lista[0]);
  return { objetivo, nivel: nivelOk, dias: diasOk };
}

/** Lista de problemas de uma rotina contra o catálogo (vazia = tudo certo). */
export function problemasDaRotina(rotina, itensCatalogo) {
  const porId = new Map((itensCatalogo ?? []).map((c) => [c.id, c]));
  const problemas = [];
  if (!rotina?.fichas?.length) return ['sem fichas'];
  if (rotina.fichas.length !== rotina.dias) problemas.push(`${rotina.fichas.length} fichas para ${rotina.dias} dias`);
  rotina.fichas.forEach((ficha, i) => {
    const vistos = new Set();
    ficha.itens.forEach(([id, series, min, max, descanso]) => {
      const cat = porId.get(id);
      const onde = `${rotina.id} ficha ${i + 1} (${id})`;
      if (!cat) { problemas.push(`${onde}: não existe no catálogo`); return; }
      if (vistos.has(id)) problemas.push(`${onde}: repetido na ficha`);
      vistos.add(id);
      if (!(series >= 1) || !(min >= 1) || !(max >= min) || !(descanso >= 0)) problemas.push(`${onde}: números inválidos`);
      if (cat.medida === 'segundos' && min < 15) problemas.push(`${onde}: exercício em segundos com alvo de repetições`);
      if (cat.medida !== 'segundos' && max > 30) problemas.push(`${onde}: repetições demais para ${cat.nome}`);
    });
  });
  return problemas;
}

// ---------------------------------------------------------------- montar as fichas

/**
 * Cria, sem gravar nada, o que a rotina precisa: exercícios novos, fichas novas e fichas antigas alteradas.
 *   rotinaId, itensCatalogo (catalogo.itens), exercicios e fichas (o que já existe),
 *   modo: 'acrescentar' (mantém as atuais) | 'substituir' (tira as atuais do rodízio: ativa=false, nunca apaga),
 *   novoId() e agora (ISO), descansoPadrao (só para o formato; cada item da rotina traz o seu descanso).
 * Recusa (lança erro) rotina que não existe ou exercício fora do catálogo.
 */
export function montarFichas({ rotinaId, itensCatalogo, exercicios = [], fichas = [], modo = 'acrescentar', novoId, agora, descansoPadrao = 90 }) {
  const rotina = rotinaPorId(rotinaId);
  if (!rotina) throw new Error(`Rotina desconhecida: ${rotinaId}`);
  if (modo !== 'acrescentar' && modo !== 'substituir') throw new Error(`Modo desconhecido: ${modo}`);
  const problemas = problemasDaRotina(rotina, itensCatalogo);
  if (problemas.length) throw new Error(problemas[0]);

  const porId = new Map(itensCatalogo.map((c) => [c.id, c]));
  const exerciciosNovos = [];
  const doCatalogo = new Map(); // catalogoId → exercício do usuário
  for (const e of exercicios) if (e?.catalogoId && !doCatalogo.has(e.catalogoId)) doCatalogo.set(e.catalogoId, e);

  function exercicioDe(catalogoId) {
    if (doCatalogo.has(catalogoId)) return doCatalogo.get(catalogoId);
    const cat = porId.get(catalogoId);
    const novo = {
      id: novoId(), nome: cat.nome, grupo: cat.grupo, catalogoId: cat.id,
      aparelho: '', ajuste: '', observacoes: '', incrementoKg: null,
      criadoEm: agora, atualizadoEm: agora,
    };
    doCatalogo.set(catalogoId, novo);
    exerciciosNovos.push(novo);
    return novo;
  }

  const fichasAlteradas = modo === 'substituir'
    ? fichas.filter((f) => f.ativa !== false).map((f) => ({ ...f, ativa: false, atualizadoEm: agora }))
    : [];

  let proximaOrdem = fichas.reduce((m, f) => Math.max(m, f.ordem ?? 0), -1) + 1;
  const nomesUsados = fichas.map((f) => ({ nome: f.nome }));
  const fichasNovas = rotina.fichas.map((modelo) => {
    const nome = proximaLetra(nomesUsados);
    nomesUsados.push({ nome });
    const itens = modelo.itens.map(([id, series, min, max, descanso]) => {
      const cat = porId.get(id);
      return { ...novoItem(exercicioDe(id).id, cat, descansoPadrao), series, repsMin: min, repsMax: max, descansoSeg: descanso };
    });
    const ficha = {
      id: novoId(), nome, titulo: modelo.titulo, ordem: proximaOrdem, ativa: true, itens,
      criadoEm: agora, atualizadoEm: agora,
    };
    proximaOrdem += 1;
    return ficha;
  });

  return { exerciciosNovos, fichasNovas, fichasAlteradas };
}
