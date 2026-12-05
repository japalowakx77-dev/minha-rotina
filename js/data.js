// Dados iniciais do app Minha Rotina.
// Este arquivo é público: não colocar nomes, idade, peso ou dados de saúde aqui.
// Nomes pessoais ficam só no aparelho (aba Dados > Ajustes).
// {bebe} é substituído pelo nome escolhido nos ajustes (padrão: "o bebê").

export const DEFAULT_START = '2026-12-07';
export const DEFAULT_WALK_MIN = 20;

export const CATEGORIES = {
  food:   { label: 'Alimentação', icon: '🍓', cls: 'c-food' },
  walk:   { label: 'Caminhada',   icon: '🌿', cls: 'c-walk' },
  shop:   { label: 'Loja',        icon: '🧵', cls: 'c-shop' },
  family: { label: 'Família',     icon: '💗', cls: 'c-family' },
  prep:   { label: 'Preparo',     icon: '🍪', cls: 'c-prep' },
  cook:   { label: 'Organização', icon: '🧺', cls: 'c-cook' },
};

export const RECIPES = [
  { id: 'R01', title: 'Esfiha de carne', group: 'salgado', yieldText: '8 unidades',
    ingredients: ['300 g de farinha de trigo', '180 ml de água morna', '5 g de fermento biológico seco', '1 colher (sopa) de óleo', '1 colher (chá) de açúcar', '½ colher (chá) de sal', 'Recheio: 300 g de carne moída', '½ abobrinha ralada', 'Alho e cebola'],
    steps: ['Misture a massa e sove por 10 min. Deixe dobrar de volume.', 'Refogue o recheio até secar e deixe esfriar.', 'Divida a massa, recheie e feche.', 'Asse a 190 °C por 20–25 min.'],
    freezer: 'Congele assadas, em porções, por até 60 dias (melhor qualidade).',
    reheat: 'Air fryer a 165–170 °C por 10–15 min, até aquecer o centro.' },
  { id: 'R02', title: 'Wrap de frango', group: 'salgado', yieldText: '4 unidades',
    ingredients: ['4 tortilhas', '300 g de frango cozido e desfiado', '3 colheres (sopa) de requeijão', '80 g de queijo', '3 colheres (sopa) de milho e cenoura refogada'],
    steps: ['Misture o recheio frio.', 'Recheie e enrole as tortilhas.'],
    freezer: 'Congele embalado por até 30 dias. Não use folhas ou tomate crus no congelamento.',
    reheat: 'Micro-ondas e finalize na air fryer, ou 160 °C por 12–18 min, verificando o centro.' },
  { id: 'R03', title: 'Muffin salgado de frango', group: 'salgado', yieldText: '8 unidades',
    ingredients: ['2 ovos', '120 ml de leite', '2 colheres (sopa) de óleo', '100 g de farinha', '1 colher (chá) de fermento químico', '150 g de frango desfiado', '50 g de queijo', 'Milho e cenoura'],
    steps: ['Misture tudo e coloque o fermento por último.', 'Distribua em forminhas e asse a 180 °C por 20–25 min.'],
    freezer: 'Congele já frio por até 60 dias.',
    reheat: 'Descongele na geladeira ou aqueça na air fryer a 160–170 °C por 8–12 min.' },
  { id: 'R04', title: 'Pão de queijo', group: 'salgado', yieldText: '8–10 unidades',
    ingredients: ['100 g de polvilho doce', '100 g de muçarela ralada', 'Cerca de 80 g de creme de leite', 'Sal'],
    steps: ['Misture polvilho e queijo.', 'Adicione o creme aos poucos até a massa ficar modelável.', 'Faça bolinhas e asse a 190 °C por 20–25 min.'],
    freezer: 'Congele as bolinhas cruas em bandeja, depois embale. Até 60 dias.',
    reheat: 'Asse congeladas a 190 °C por cerca de 25–30 min, até dourar e assar por dentro.' },
  { id: 'R05', title: 'Minipizza e pizza caseira', group: 'salgado', yieldText: '6 minis ou 1 pizza',
    ingredients: ['Massa da esfiha (receita R01)', '100 g de molho de tomate', '150 g de queijo', '200 g de frango ou carne', 'Milho e orégano'],
    steps: ['Divida a massa em seis discos e pré-asse a 200 °C por 8 min.', 'Cubra com molho, queijo, frango ou carne, milho e orégano.', 'Asse até cozinhar e derreter.', 'Pizza grande: pré-asse a massa por 8–10 min e asse com cobertura por mais 10–15 min.'],
    freezer: 'Congele as minis separadas por até 60 dias.',
    reheat: 'Air fryer a 170 °C por 8–12 min, até aquecer.' },
  { id: 'R06', title: 'Coxinha de frango', group: 'salgado', yieldText: '8–10 unidades',
    ingredients: ['350 g de batata cozida amassada', '120 g de farinha', '125 ml de caldo de frango', '1 colher (sopa) de manteiga', 'Sal', 'Recheio: 250 g de frango desfiado', '2 colheres (sopa) de requeijão', 'Temperos', 'Ovo e farinha de rosca para empanar', 'Óleo para pincelar'],
    steps: ['Aqueça caldo e manteiga, junte batata e farinha e mexa até desgrudar.', 'Modele, recheie e feche.', 'Passe no ovo e na farinha de rosca e pincele óleo.', 'Asse a 180 °C por 15–20 min.'],
    freezer: 'Congele assadas por até 60 dias.',
    reheat: 'Air fryer a 160–170 °C por 12–18 min.' },
  { id: 'R07', title: 'Bolinho de banana e chocolate', group: 'doce', yieldText: '8 unidades',
    ingredients: ['2 bananas', '2 ovos', '100 g de aveia', '40 g de chocolate', '1 colher (chá) de fermento', 'Canela e açúcar a gosto'],
    steps: ['Amasse as bananas e misture tudo.', 'Distribua em forminhas e asse a 180 °C por 20–25 min.'],
    freezer: 'Congele em porções por até 60 dias.',
    reheat: 'Descongele na geladeira durante a noite ou aqueça em intervalos curtos.' },
  { id: 'R08', title: 'Barrinha de aveia e chocolate', group: 'doce', yieldText: '8 unidades',
    ingredients: ['2 bananas', '120 g de aveia', '1 colher (sopa) de mel', '40 g de chocolate', '2 colheres (sopa) de leite em pó'],
    steps: ['Misture tudo e espalhe na forma em camada de 1,5 cm.', 'Asse a 180 °C por 20–25 min.', 'Corte depois de fria.'],
    freezer: 'Congele por até 60 dias.',
    reheat: 'Descongele na geladeira.',
    notes: 'Mel somente para adultos, nunca para o bebê.' },
  { id: 'R09', title: 'Minipanqueca de banana com chocolate', group: 'doce', yieldText: '4–6 unidades',
    ingredients: ['2 bananas maduras', '2 ovos', '4 colheres (sopa) de aveia', '2 colheres (chá) de chocolate em pó', 'Canela (opcional)'],
    steps: ['Amasse e misture tudo.', 'Faça discos em frigideira untada, em fogo baixo, dos dois lados.'],
    freezer: 'Esfrie, separe com papel-manteiga e congele em saco por até 30 dias.',
    reheat: 'Frigideira ou micro-ondas até aquecer completamente.' },
  { id: 'R10', title: 'Sanduíche natural de frango ou ovos', group: 'fresco', yieldText: '4 sanduíches (frango) ou 2 (ovos)',
    ingredients: ['8 fatias de pão', '250 g de frango cozido desfiado', '3 colheres (sopa) de requeijão', '2 colheres (sopa) de iogurte', 'Cenoura e milho', 'Versão ovos: 2 ovos bem cozidos picados, requeijão e temperos'],
    steps: ['Misture o recheio.', 'Monte os sanduíches e embale.'],
    freezer: 'Não congele montado.',
    reheat: 'Geladeira por até 2 dias.' },
  { id: 'R11', title: 'Creme de morango de colher', group: 'fresco', yieldText: '1 porção',
    ingredients: ['170 g de iogurte natural', '2 colheres (sopa) de leite em pó', '1–2 colheres (sopa) de aveia', '4–6 morangos lavados e picados', 'Mel (opcional)'],
    steps: ['Misture tudo.', 'Leve à geladeira por 20–30 min.'],
    freezer: 'Não congele. Consuma em até 24 h, refrigerado.',
    reheat: '',
    notes: 'É creme de colher, não é vitamina nem leite puro. Se não gostar, troque por iogurte com frutas.' },
  { id: 'R12', title: 'Cookie caseiro de chocolate', group: 'doce', yieldText: '12–15 unidades',
    ingredients: ['100 g de manteiga', '80 g de açúcar mascavo', '50 g de açúcar comum', '1 ovo', '1 colher (chá) de baunilha (opcional)', '180 g de farinha', '½ colher (chá) de bicarbonato ou fermento', 'Pitada de sal', '100 g de chocolate'],
    steps: ['Misture manteiga e açúcares, depois ovo e baunilha.', 'Junte farinha, bicarbonato, sal e chocolate.', 'Faça bolinhas de 35–45 g.'],
    freezer: 'Congele as bolinhas CRUAS separadas em bandeja por 1–2 h, depois embale. Até 60 dias.',
    reheat: 'Asse congeladas a 180 °C por 14–18 min. Descanse 5 min.',
    notes: 'Não coma a massa crua.' },
  { id: 'R13', title: 'Bolo de chocolate', group: 'doce', yieldText: '1 forma',
    ingredients: ['2 ovos', '½ xícara de açúcar', '¼ xícara de óleo', '½ xícara de leite', '½ xícara de chocolate em pó', '1 xícara de farinha', '1 colher (chá) de fermento'],
    steps: ['Misture tudo, com o fermento por último.', 'Asse a 180 °C por 25–35 min.'],
    freezer: 'Esfrie, fatie e congele sem cobertura por até 60 dias.',
    reheat: 'Descongele na geladeira.' },
  { id: 'R14', title: 'Brownie com brigadeiro de Ninho', group: 'doce', yieldText: '1 forma pequena',
    ingredients: ['100 g de chocolate', '60 g de manteiga', '2 ovos', '80 g de açúcar', '60 g de farinha', 'Brigadeiro: ½ caixa de leite condensado', '2 colheres de leite em pó', '2 colheres de creme de leite'],
    steps: ['Derreta chocolate e manteiga.', 'Misture ovos e açúcar e junte ao chocolate. Acrescente a farinha.', 'Asse a 180 °C por 18–25 min.', 'Brigadeiro: mexa tudo em fogo baixo até ficar cremoso.'],
    freezer: 'Congele o brownie em fatias, sem cobertura, por até 60 dias.',
    reheat: 'Descongele na geladeira e coloque o brigadeiro fresco ou refrigerado.' },
  { id: 'R15', title: 'Café da manhã e lanches rápidos', group: 'rapido', yieldText: 'Porções individuais',
    ingredients: ['Tapioca: 3 colheres (sopa) de goma hidratada, queijo, ovos bem cozidos', 'Panqueca de banana: 1 banana, 1 ovo, 2 colheres (sopa) de aveia', 'Iogurte: 170 g, fruta picada, 1–2 colheres de cereal ou aveia, mel ou geleia', 'Pães: ovos, queijo, geleia ou requeijão', 'Bebidas: leite com Nescau, água ou chá sem cafeína'],
    steps: ['Tapioca: espalhe a goma na frigideira, recheie com queijo e sirva com ovos bem cozidos.', 'Panqueca de banana: amasse, misture e doure os dois lados.', 'Iogurte: monte com fruta, cereal ou aveia e mel ou geleia a gosto.', 'Pães: monte com o recheio do dia.'],
    freezer: 'Preparar na hora.', reheat: '' },
  { id: 'R16', title: 'Jantares: bases', group: 'refeicao', yieldText: 'Jantar + almoço do dia seguinte',
    ingredients: ['Arroz: ½ xícara de arroz cru, 1 xícara de água, alho e sal', 'Feijão: 1 xícara deixada de molho', 'Frango acebolado: 300 g de frango em tiras, 1 cebola, alho e sal', 'Bife: 2 bifes, alho e sal', 'Brócolis ou couve-flor no vapor', 'Abóbora: 300 g', 'Salada: alface com molho rosé (maionese, ketchup e limão) ou cenoura ralada com molho', 'Batata: 300–400 g, óleo e sal', 'Couve-flor gratinada: ½ couve-flor cozida, 2 colheres de requeijão, 50 g de muçarela'],
    steps: ['Arroz: refogue e cozinhe.', 'Feijão: escorra, cozinhe com água nova na pressão por 20–30 min após pegar pressão, tempere e congele porções extras.', 'Frango acebolado: cozinhe completamente com cebola, alho e sal.', 'Bife: grelhe com alho e sal.', 'Abóbora: refogue com pouca água.', 'Batata: air fryer a 190–200 °C por 15–25 min.', 'Couve-flor gratinada: cubra com requeijão e muçarela e gratine a 200 °C.', 'Faça quantidade para o jantar e o almoço seguinte.'],
    freezer: 'Feijão congela bem em porções. Arroz: consuma em até 24 h ou congele.',
    reheat: 'Reaqueça até ficar bem quente no centro (74 °C).' },
  { id: 'R17', title: 'Macarrão à bolonhesa ou cremoso de frango', group: 'refeicao', yieldText: 'Jantar + almoço',
    ingredients: ['200 g de massa seca', '300 g de carne moída', '½ abobrinha ralada', '1 sachê de molho de tomate', 'Alho e cebola', 'Versão frango: frango desfiado, milho e 2–3 colheres de requeijão'],
    steps: ['Refogue a carne com a abobrinha.', 'Junte o molho e sirva com a massa cozida.', 'Versão frango: troque a carne por frango desfiado e junte milho e requeijão.'],
    freezer: 'Congele o molho separado por até 60 dias.',
    reheat: 'Reaqueça o molho bem quente e cozinhe a massa na hora, se possível.' },
  { id: 'R18', title: 'Estrogonofe de frango', group: 'refeicao', yieldText: 'Jantar + almoço',
    ingredients: ['300 g de frango em cubos', '1 cebola pequena', '½ caixa de creme de leite', '1 colher (sopa) de ketchup', '1 colher (chá) de mostarda'],
    steps: ['Refogue o frango com a cebola e cozinhe completamente.', 'Junte ketchup e mostarda e finalize com o creme de leite.', 'Sirva com arroz e batata.'],
    freezer: 'Congele a base sem o creme.',
    reheat: 'Acrescente o creme de leite ao reaquecer.' },
  { id: 'R19', title: 'Escondidinho de carne', group: 'refeicao', yieldText: 'Porções para congelar',
    ingredients: ['500 g de batata', '300 g de carne moída', '2 colheres (sopa) de requeijão', '80 g de queijo'],
    steps: ['Cozinhe e amasse as batatas com o requeijão.', 'Refogue a carne.', 'Monte em camadas, cubra com queijo e gratine a 200 °C.'],
    freezer: 'Congele em porções por até 30 dias.',
    reheat: 'Descongele na geladeira e reaqueça completamente.' },
  { id: 'R20', title: 'Hambúrguer e batata rústica', group: 'refeicao', yieldText: '2 hambúrgueres',
    ingredients: ['300 g de carne moída', 'Sal e pimenta', 'Pão de hambúrguer, queijo e alface', '400 g de batata em gomos'],
    steps: ['Tempere a carne, molde dois discos e cozinhe completamente.', 'Monte no pão com queijo e alface.', 'Asse as batatas em gomos a 200 °C até dourar.'],
    freezer: 'Congele hambúrgueres cozidos, separados, por até 60 dias.',
    reheat: 'Reaqueça bem. Prepare batata e folhas na hora.' },
  { id: 'R21', title: 'Almôndegas ao molho', group: 'refeicao', yieldText: 'Jantar + almoço',
    ingredients: ['300 g de carne moída', '1 ovo pequeno', '2 colheres (sopa) de aveia', 'Alho e temperos', '1 sachê de molho de tomate'],
    steps: ['Misture e modele as almôndegas.', 'Doure e cozinhe completamente no molho.'],
    freezer: 'Congele em porções por até 60 dias.',
    reheat: 'Reaqueça completamente.' },
  { id: 'R22', title: 'Frango assado, ao molho ou cremoso', group: 'refeicao', yieldText: 'Jantar + almoço',
    ingredients: ['300–400 g de frango', 'Alho, limão, páprica e sal', 'Batatas (assado) ou 400 g de batata para purê, leite e manteiga (ao molho)', 'Molho de tomate (ao molho)', 'Requeijão e milho (cremoso)'],
    steps: ['Assado: tempere, junte batatas e asse a 200 °C até o centro atingir 74 °C.', 'Ao molho: refogue em cubos, junte o molho e cozinhe. Sirva com purê.', 'Cremoso: finalize com requeijão e milho.'],
    freezer: 'Congele o frango cozido em porções por até 60 dias.',
    reheat: 'Adicione os cremes ao reaquecer.' },
  { id: 'R23', title: 'Panqueca de carne moída', group: 'refeicao', yieldText: '4–6 unidades',
    ingredients: ['1 ovo', '1 xícara de leite', '¾ xícara de farinha', 'Sal e fio de óleo', '300 g de carne refogada', 'Molho de tomate e queijo'],
    steps: ['Bata a massa e faça discos finos.', 'Recheie com a carne, enrole, cubra com molho e queijo e gratine.'],
    freezer: 'Congele porções prontas por até 60 dias.',
    reheat: 'Reaqueça completamente.' },
];

export const RECIPE_GROUP_LABEL = {
  salgado: 'Salgado congelável', doce: 'Doce congelável', fresco: 'Lanche fresco',
  rapido: 'Café e lanches rápidos', refeicao: 'Refeição',
};

export const FOOD_SAFETY = 'Resfrie em porções rasas e leve à geladeira em até 2 horas (1 hora se estiver acima de 32 °C). Freezer a −18 °C e geladeira até 4 °C. Descongele na geladeira ou aqueça direto, nunca na pia. Reaqueça refeições e salgados recheados até ficarem bem quentes no centro (74 °C). Os prazos de freezer são de qualidade, não garantia se a refrigeração falhar. Não manuseie alimentos quentes com o bebê no colo.';

// Grupos do freezer: índice 0 = semana 1, índice 1 = semana 2.
export const FREEZER_GROUPS = [
  { savory: ['R01', 'R02', 'R03'], sweet: ['R07', 'R12', 'R13'] },
  { savory: ['R06', 'R05', 'R04'], sweet: ['R08', 'R14', 'R09'] },
];

// Cardápio de 14 dias: [café, lanche manhã, almoço, lanche tarde, jantar, loja]
// Cada refeição: [texto, [ids de receita]]
const MENU = [
  // Semana 1
  [['Pão francês com ovos e requeijão + leite com Nescau', ['R15']], ['Iogurte, banana, cereal e mel', ['R15']], ['Arroz, feijão e frango (reserva preparada no domingo)', ['R16']], ['Esfiha de carne + maçã', ['R01']], ['Macarrão à bolonhesa com abobrinha', ['R17']], 'Separar receitas e medidas do chapéu-base'],
  [['Tapioca com queijo e ovos + chá sem cafeína', ['R15']], ['Bolinho de banana com chocolate + chá sem cafeína', ['R07']], ['Macarrão à bolonhesa (sobra)', ['R17']], ['Wrap de frango + uvas', ['R02']], ['Arroz, feijão, frango acebolado e brócolis', ['R16']], 'Conferir tecidos e aviamentos disponíveis'],
  [['Pão com queijo e requeijão + chá sem cafeína', ['R15']], ['Sanduíche natural de frango', ['R10']], ['Arroz, feijão, frango e brócolis (sobra)', ['R16']], ['Creme de colher de morango', ['R11']], ['Estrogonofe de frango, arroz e batatas na air fryer', ['R18', 'R16']], 'Pesquisar preços de argolinhas para chainmail'],
  [['Panqueca de banana e aveia + chá sem cafeína', ['R15']], ['Iogurte com mamão e cereal', ['R15']], ['Estrogonofe, arroz e batatas (sobra)', ['R18']], ['Esfiha de carne + pera', ['R01']], ['Bife, arroz, feijão e alface com molho rosé', ['R16']], 'Registrar custos dos materiais de chapéu'],
  [['Pão com ovos e requeijão + chá sem cafeína', ['R15']], ['Muffin de frango + maçã', ['R03']], ['Bife, arroz, feijão e salada (sobra)', ['R16']], ['Cookie caseiro de chocolate + iogurte', ['R12']], ['Jantar livre: iFood ou delivery, sem cozinhar. Refrigerante zero opcional', []], 'Revisar desenho da capa e capuz'],
  [['Pão com queijo e geleia + leite com Nescau', ['R15']], ['Iogurte com banana em rodelas, aveia e cereal', ['R15']], ['Escondidinho de carne congelado ou marmita simples', ['R19']], ['Muffin de frango + laranja', ['R03']], ['Hambúrguer caseiro com queijo, alface e batatas rústicas. Refrigerante zero opcional', ['R20']], 'Organizar inspirações de chainmail (leve)'],
  [['Tapioca com queijo e ovos + chá sem cafeína', ['R15']], ['Iogurte com fruta, cereal e mel', ['R15']], ['Hambúrguer e batatas de sábado ou marmita de reserva', ['R20']], ['Bolo de chocolate + chá sem cafeína', ['R13']], ['Frango acebolado, arroz, feijão e couve-flor gratinada. Refrigerante zero opcional', ['R16']], null],
  // Semana 2
  [['Pão com ovos e requeijão + leite com Nescau', ['R15']], ['Iogurte com mamão e cereal', ['R15']], ['Frango, arroz, feijão e couve-flor (sobra)', ['R16']], ['Coxinha de frango + maçã', ['R06']], ['Macarrão cremoso de frango com milho', ['R17']], 'Traçar ou revisar a copa do chapéu'],
  [['Minipanqueca de banana com chocolate, queijo e chá sem cafeína', ['R09']], ['Sanduíche natural de frango', ['R10']], ['Macarrão cremoso de frango (sobra)', ['R17']], ['Pão de queijo + uvas', ['R04']], ['Almôndegas ao molho, arroz e feijão', ['R21', 'R16']], 'Traçar ou revisar a aba e os pontos das seis alcinhas'],
  [['Tapioca com queijo e ovos + chá sem cafeína', ['R15']], ['Barrinha de aveia e chocolate + iogurte', ['R08']], ['Almôndegas, arroz e feijão (sobra)', ['R21']], ['Creme de colher de morango', ['R11']], ['Frango assado com batatas, arroz e abóbora', ['R22', 'R16']], 'Conferir medidas e margens do molde'],
  [['Pão com queijo e requeijão + leite com Nescau', ['R15']], ['Iogurte com mamão e aveia', ['R15']], ['Frango assado, batatas, arroz e abóbora (sobra)', ['R22']], ['Minipizza de frango + pera', ['R05']], ['Bife, arroz, feijão e cenoura com molho', ['R16']], 'Pesquisar tecidos para capas'],
  [['Minipanqueca de banana com chocolate + chá sem cafeína', ['R09']], ['Pão de queijo + laranja', ['R04']], ['Bife, arroz, feijão e cenoura (sobra)', ['R16']], ['Barrinha de aveia e chocolate + iogurte', ['R08']], ['Jantar livre: iFood ou delivery, sem cozinhar. Refrigerante zero opcional', []], 'Revisar orçamento inicial de materiais'],
  [['Pão com ovos e requeijão + chá sem cafeína', ['R15']], ['Iogurte com geleia, aveia e cereal', ['R15']], ['Panqueca de carne moída congelada ou refeição simples', ['R23']], ['Minipizza + fruta', ['R05']], ['Pizza caseira de frango com queijo, milho e orégano. Refrigerante zero opcional', ['R05']], 'Organizar materiais e próximos testes (leve)'],
  [['Pão com geleia e queijo + leite com Nescau', ['R15']], ['Sanduíche cremoso de ovos', ['R10']], ['Pizza caseira de sábado ou marmita de reserva', ['R05']], ['Brownie com brigadeiro de Ninho + chá sem cafeína', ['R14']], ['Frango cremoso, arroz, feijão e abóbora. Refrigerante zero opcional', ['R22', 'R16']], null],
];

function t(id, time, title, description, category, extra = {}) {
  return {
    id, title, description, category,
    trigger: time ? { kind: 'time', time } : { kind: 'event', label: extra.label },
    optional: !!extra.optional, recipeIds: extra.recipeIds || [], info: !!extra.info,
    special: extra.special || null,
  };
}

// Gera as atividades de um dia do ciclo (0..13). Segunda = 0.
export function seedDay(cycleDay) {
  const [cafe, lm, alm, lt, jan, loja] = MENU[cycleDay];
  const weekday = cycleDay % 7; // 0 = segunda ... 6 = domingo
  const isFri = weekday === 4, isSun = weekday === 6;
  const tasks = [
    t('acordar', null, 'Bebê acorda: mamada, cuidados e troca', 'Costuma ser entre 5h30 e 6h, mas varia. Sem horário obrigatório.', 'family', { label: '5h30–6h (varia)', info: true }),
    t('cafe', '06:30', 'Café da manhã', cafe[0], 'food', { recipeIds: cafe[1] }),
    t('lanche-manha', '09:30', 'Lanche da manhã', lm[0], 'food', { recipeIds: lm[1] }),
    t('caminhada', null, 'Passeio/caminhada de {min} min', 'Na segunda soneca de {bebe}, se estiver confortável. Se precisar descansar ou fazer em outro momento, tudo bem.', 'walk', { label: 'Segunda soneca', special: 'walk' }),
    t('almoco', '12:00', 'Almoço', alm[0], 'food', { recipeIds: alm[1] }),
  ];
  if (loja) {
    tasks.push(t('loja', null, 'Fruto Profano (opcional, 10–30 min)', loja, 'shop', { label: 'Janela tranquila antes das 18h', optional: true }));
  } else {
    tasks.push(t('loja', null, 'Descanso da loja', 'Planejamento breve só se tiver vontade e tempo.', 'shop', { label: 'Domingo', optional: true, info: true }));
  }
  if (isSun) {
    const nextWeek = cycleDay === 6 ? 'semana 2' : 'próxima semana (grupo 1, ou revise o estoque e escolha)';
    tasks.push(t('preparo', '14:00', 'Preparo do freezer', `Preparar os lanches da ${nextWeek}. Horário flexível, em blocos curtos, de preferência com ajuda para cuidar do bebê.`, 'prep', { optional: true, special: 'prep' }));
  }
  tasks.push(
    t('lanche-tarde', '15:30', 'Lanche da tarde', lt[0], 'food', { recipeIds: lt[1] }),
    t('fim-loja', '18:00', 'Encerrar tarefas da loja', 'Noite livre de trabalho e de tarefas extras.', 'shop', { info: true }),
    t('sono-bebe', '19:00', 'Banho e rotina de sono de {bebe}', 'O jantar vem depois que {bebe} dormir.', 'family'),
    t('jantar', null, 'Jantar', jan[0], 'food', { label: 'Depois que {bebe} dormir', recipeIds: jan[1] }),
  );
  if (!isFri) {
    tasks.push(t('sobra', null, 'Guardar a sobra para o almoço', 'Só o essencial: separe a marmita e leve à geladeira rapidamente. Veja se o lanche de amanhã precisa descongelar.', 'cook', { label: 'Junto ao jantar' }));
  } else {
    tasks.push(t('sobra', null, 'Guardar sobras, se houver', 'Sem obrigação de preparar o almoço de amanhã.', 'cook', { label: 'Junto ao jantar', optional: true }));
  }
  tasks.push(t('descanso', null, 'Descanso e tempo em casal', 'Sem cobranças nem tarefas.', 'family', { label: 'Resto da noite', info: true }));
  return tasks;
}

export const SHOPPING = [
  { cat: 'Proteínas', items: ['3 kg de peito de frango', '1,6 kg de carne moída', '500 g de bife', '30 ovos'] },
  { cat: 'Arroz, massas e farinhas', items: ['1 kg de arroz', '1 kg de feijão', '1 kg de macarrão', '2 kg de batata inglesa', '500 g de mandioca (opcional)', '1 kg de farinha de trigo', '500 g de aveia', '500 g de tapioca', 'Polvilho doce (semana 2)', '12 pães franceses', '1 pacote de pão de forma', '1 pacote de pão de hambúrguer', '1 pacote de tortilhas', '1 pacote de farinha de rosca', '1 pacote de cereal'] },
  { cat: 'Laticínios', items: ['Leite para Nescau e receitas', '2 kg de iogurte natural', '600 g de muçarela', '2 potes de requeijão de 200 g', '2 caixas de creme de leite', '400 g de leite em pó', '200 g de manteiga'] },
  { cat: 'Frutas', items: ['14 bananas', '6 maçãs', '4 peras', '6 laranjas', '1 mamão grande', '1 melão', '500 g de uvas', '2 bandejas de morangos', '2 mangas ou 1 abacaxi', '1 abacate'] },
  { cat: 'Verduras, legumes e temperos', items: ['2 pés de alface', '4 cenouras', '2 abobrinhas', '2 chuchus', '1 brócolis', '1 couve-flor', '500 g de abóbora', '2 pepinos', '6 tomates', '1 kg de cebola', '2 cabeças de alho', '2 latas de milho', '1 lata de ervilha', '1 maço de cheiro-verde', '4 limões'] },
  { cat: 'Doces, bebidas e complementos', items: ['1 caixa de leite condensado', 'Nescau', 'Refrigerante zero (preferir sem cafeína)', 'Açúcar mascavo e bicarbonato/fermento', 'Chocolate para cookies (100 g por receita)', 'Baunilha (opcional)', 'Geleia', 'Mel', '2 barras de chocolate', 'Chocolate em pó', 'Chá sem cafeína', '4 sachês de molho de tomate', 'Fermento biológico', 'Fermento químico', 'Mostarda', 'Maionese', 'Ketchup', 'Óleo ou azeite', 'Sal, açúcar, orégano, páprica, canela, pimenta', 'Sacos de freezer, potes, etiquetas e papel-manteiga'] },
];

export const EXPENSE_CATEGORIES = [
  { id: 'mercado1', label: 'Mercado semana 1', budget: 'food' },
  { id: 'mercado2', label: 'Reposição semana 2', budget: 'food' },
  { id: 'delivery', label: 'Delivery de sexta', budget: 'food' },
  { id: 'outros', label: 'Outros alimentos e bebidas', budget: 'food' },
  { id: 'loja', label: 'Loja: tecidos, aviamentos e materiais', budget: 'store' },
];
export const STORE_BUDGET_CENTS = 50000;
