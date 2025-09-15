# Desafio de Teste de Performance - Fluxo de Checkout

Este projeto contém um script de teste de performance desenvolvido com [k6](https://k6.io/) para simular o fluxo de finalização de compra (checkout) de um e-commerce. O ambiente de teste é totalmente containerizado com Docker, garantindo consistência e facilidade de execução.

## ✨ Funcionalidades

- **Ambiente Dockerizado**: O teste é executado dentro de um container Docker, eliminando a necessidade de instalar o k6 localmente e garantindo que o ambiente seja o mesmo para todos.
- **Geração de Relatório HTML**: Ao final da execução, um relatório visual em HTML é gerado automaticamente na pasta `results/`, facilitando a análise das métricas de performance.
- **Saída de Dados em CSV**: O teste gera um arquivo `orders.csv` contendo um log estruturado de cada pedido concluído com sucesso, útil para análises posteriores.
- **Scripts de Automação**: Utiliza `npm scripts` para simplificar a execução dos testes e o gerenciamento dos artefatos gerados.

---

## 📋 Pré-requisitos

Antes de começar, certifique-se de que você tem as seguintes ferramentas instaladas em sua máquina:

- **Docker** e **Docker Compose**
- **Node.js** (versão 16 ou superior) e **npm**

---

## 🚀 Instalação e Execução

Siga os passos abaixo para configurar e executar o projeto.

### 1. Clone o Repositório

```bash
git clone git@github.com:olucasrangel/accenture-performance-challenge.git
cd accenture-performance-challenge
```

> **Nota**: Não é necessário executar `npm install`, pois todas as dependências do teste estão contidas na imagem Docker.

### 2. Execute o Teste Completo

O comando a seguir irá executar o teste, gerar todos os artefatos e abrir o relatório HTML no seu navegador padrão ao final.

```bash
npm run test:all
```

Este comando executa a seguinte sequência:

1. **`npm run test`**: Inicia o container Docker, executa o script de teste `checkout.js`, exibe o progresso no terminal e gera os arquivos de resultado (`orders.csv` e `report.html`).
2. **`npm run test:open`**: Abre o arquivo `results/report.html` no navegador.

### Outros Comandos Úteis

- **Para executar apenas o teste (sem abrir o relatório):**

  ```bash
  npm run test
  ```

- **Para limpar os resultados gerados:**
  ```bash
  npm run clean
  ```

---

## 📁 Estrutura do Projeto

```
├── results/            # Diretório para os artefatos gerados (ignorado pelo Git)
│   ├── orders.csv      # Log de pedidos bem-sucedidos
│   └── report.html     # Relatório de performance em HTML
├── src/
│   └── checkout.js     # O script principal do teste k6
├── .gitignore          # Arquivos e pastas ignorados pelo Git
├── docker-compose.yml  # Define o serviço k6 e os volumes
├── Dockerfile          # Define a imagem base do k6
├── package.json        # Contém os scripts de automação
└── README.md
```

---

## ⚙️ Configuração do Teste

A configuração da volumetria do teste (número de usuários virtuais e duração) pode ser ajustada diretamente no arquivo `src/checkout.js`, dentro do objeto `options`.

```javascript
// src/checkout.js
export let options = {
  stages: [
    { duration: '1m', target: 5 }, // Cenário padrão: 5 VUs por 1 minuto
    // Outros cenários podem ser descomentados aqui
  ],
};
```
