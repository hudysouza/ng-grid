# ng-grid

Data grid para **Angular 21+**: standalone, signals, zoneless e OnPush. A única dependência é o `@angular/cdk`
(drag & drop). Feito para escalar: de 100 linhas em memória a **milhões no servidor**.

**Demo:** https://hudysouza.github.io/ng-grid/

> Prova de conceito. A API ainda pode mudar.

## Recursos

**Dados**
- Ordenação, inclusive por várias colunas (Shift+clique).
- Filtro por coluna, num menu no cabeçalho: por condição (contém, começa com, entre, maior que…) ou por lista de
  valores distintos, com contagem. Também há linha de filtros e busca rápida (ignora acento e maiúsculas).
- Agrupamento em vários níveis, arrastando colunas, com totais (soma, média, contagem ou função própria).
- Modo servidor: os dados vêm do backend em blocos, sob demanda. A demo usa 1 milhão de linhas.
- Rolagem virtual "esticada", que passa do limite de altura do navegador. Testado com 1M+ linhas.

**Interação**
- Seleção de linha, célula ou intervalo, com checkboxes. Ctrl+C copia no formato do Excel.
- Navegação completa pelo teclado.
- Edição em três modos: **célula**, **linha inteira** ou **grid inteiro**. No modo grid, as alterações ficam
  pendentes até Salvar. Tem validação, colagem do Excel (Ctrl+V), desfazer (Ctrl+Z) e editores próprios.
- Detalhe da linha (master/detail): painel expansível com qualquer conteúdo, inclusive outro grid.

**Layout**
- Reordenar, redimensionar, ocultar e fixar colunas à esquerda ou à direita, além de menu por coluna.
- Bandas: cabeçalhos agrupados em vários níveis.
- Visões salvas: layouts com nome, guardados no localStorage ou onde você quiser.
- Estado serializável (`[(state)]`) e exportação CSV.

**Estilo**
- Tema por variáveis CSS, com modo escuro.
- Tema opcional que segue o **Tailwind CSS 4** e o preset do **PrimeNG** (`tailwindcss-primeui`).
- Classes por região (`[classes]`): utilitários do Tailwind vencem o CSS do grid sem `!important`.
- Todos os textos são traduzíveis. O padrão é pt-BR.

## Uso

```ts
import { ColumnDef, DataGrid } from 'grid';

@Component({
  imports: [DataGrid],
  template: `<dg-grid [columns]="columns" [data]="pedidos" />`,
})
export class Pedidos {
  pedidos = [...];
  columns: ColumnDef<Pedido>[] = [
    { field: 'cliente', header: 'Cliente' },
    { field: 'total', header: 'Total', type: 'number', aggregate: 'sum' },
    { field: 'data', header: 'Data', type: 'date' },
  ];
}
```

A documentação completa da biblioteca está em [projects/grid/README.md](projects/grid/README.md).

## Estrutura

| Pasta | O que é |
| --- | --- |
| `projects/grid` | A biblioteca (`ng-packagr`) |
| `projects/demo` | Aplicação de exemplos: uma página por recurso, cada uma com o código de configuração |

## Rodando

```bash
npm install
npm start                # demo em http://localhost:4200
npx ng build grid        # biblioteca em dist/grid
npx ng test grid         # testes unitários (Vitest)
```

Páginas da demo: visão geral, básico, filtros, agrupamento, servidor (1 milhão), seleção, edição, detalhe da
linha, colunas e bandas, visões salvas, personalização, Tailwind CSS e uma demo completa com tudo ligado.
