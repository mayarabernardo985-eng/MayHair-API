# MayHair API

API REST em Node.js e Express para cadastrar e gerenciar serviços de um salão de cabelo. Os dados são armazenados em memória e são perdidos quando o servidor é reiniciado.

## Requisitos

- Node.js 20.19+ (ou 22.12+)
- npm

## Instalação e execução

Instale as dependências:

```bash
npm install
```

Inicie o servidor na porta padrão `3000`:

```bash
npm start
```

Para usar outra porta, defina a variável de ambiente `PORT`.

## Documentação interativa

Com o servidor em execução, acesse [http://localhost:3000/api-docs](http://localhost:3000/api-docs). A especificação OpenAPI 3.0.3 está em [`swagger.yaml`](./swagger.yaml).

## Serviço

Os campos obrigatórios para criar ou atualizar um serviço são:

| Campo | Tipo | Regras |
| --- | --- | --- |
| `nome` | string | Não vazia; até 100 caracteres |
| `categoria` | string | Não vazia; até 100 caracteres |
| `duracaoMinutos` | inteiro | De 10 a 480 minutos |
| `preco` | número | Maior que 0 e até 10000 |
| `codigo` | string | Único; formato `SRV-0000` ou promocional `PRO0A00` |

O ID inteiro é gerado automaticamente.

Exemplo de corpo para `POST` e `PUT`:

```json
{
  "nome": "Corte Feminino",
  "categoria": "Corte",
  "duracaoMinutos": 60,
  "preco": 89.9,
  "codigo": "SRV-0000"
}
```

## Endpoints

| Método | Caminho | Descrição | Sucesso |
| --- | --- | --- | --- |
| `GET` | `/servicos` | Lista os serviços cadastrados | `200` — array (vazio quando não há serviços) |
| `GET` | `/servicos/:id` | Busca um serviço pelo ID | `200` — serviço |
| `POST` | `/servicos` | Cadastra um serviço | `201` — serviço criado |
| `PUT` | `/servicos/:id` | Substitui todos os dados de um serviço | `200` — serviço atualizado |
| `DELETE` | `/servicos/:id` | Remove um serviço | `204` — sem corpo |

### Respostas de erro

- `400 Bad Request`: dados inválidos ou ID inválido na URL; resposta no formato `{ "error": "<mensagem>" }`.
- `404 Not Found`: serviço não encontrado; resposta inclui `error` e `message`.
- `409 Conflict`: código já cadastrado; resposta inclui `error` e `message`.

## Testes

Execute os testes automatizados com:

```bash
npm test
```

A configuração do Mocha está em [`.mocharc.yml`](./.mocharc.yml), e os testes da API estão em [`tests/servicos.test.js`](./tests/servicos.test.js).
