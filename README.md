# Minha rotina 🌷

Um planner pessoal para o celular. Mostra a rotina do dia e da semana, as cinco refeições com receitas, o preparo do freezer, a água, a lista de compras e os gastos.

- Funciona como app no Android (PWA): abra no Chrome e toque em **⋮ > Adicionar à tela inicial**.
- Abre sem internet depois do primeiro acesso.
- Não precisa de conta nem de IA. **Os dados ficam só no aparelho** (localStorage). Use **Dados > Baixar cópia** para guardar um backup.
- Este repositório é público e não contém dados pessoais. Nomes e informações pessoais são preenchidos só no aparelho, na aba Dados.

## O que tem nesta versão

| Aba | O que faz |
|---|---|
| Hoje | Atividades do dia em ordem, quadradinhos para marcar, "Ver receita", "Editar dia" e água (5 garrafas de 600 ml) |
| Semana | Segunda a domingo lado a lado, rolagem lateral, atalhos Semana 1 e Semana 2 |
| Freezer | 3 salgados e 3 doces da semana, domingo de preparo, porções e como aquecer |
| Receitas | 23 receitas com busca sem acento |
| Compras | Lista da quinzena com itens editáveis e registro de gastos em R$ (alimentação separada do orçamento da loja) |
| Dados | Ajustes (início do ciclo, minutos de caminhada, nomes), backup, restaurar, instalação |

A edição da agenda permite escolher **somente nesta data** ou **repetir a cada 14 dias**, adicionar, editar, excluir (com confirmação) e reordenar atividades, e ligar receitas.

## Limitações conhecidas

- Ainda não envia notificações com o app fechado. Por enquanto, use alarmes do relógio do celular.
- Receitas e grupos do freezer ainda não são editáveis pelo app (previsto para a fase 2).
- A lista de compras é a estimativa geral da quinzena, sem cálculo automático por porção.

## Desenvolvimento

Site estático em HTML, CSS e JavaScript, sem build.

```bash
python3 -m http.server 8000   # abrir http://localhost:8000
npm test                      # testes das regras (Node 20+)
```

Ao publicar uma nova versão, aumente o nome do cache em `sw.js` (`minha-rotina-vN`). Isso não apaga os dados de quem usa.
