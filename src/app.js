import express from 'express';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import yaml from 'js-yaml';
import swaggerUi from 'swagger-ui-express';

const swaggerPath = fileURLToPath(new URL('../swagger.yaml', import.meta.url));
const openApiDocument = yaml.load(readFileSync(swaggerPath, 'utf8'));

const serviceFields = ['nome', 'categoria', 'duracaoMinutos', 'preco', 'codigo'];

function validateService(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return 'O corpo da requisição deve ser um objeto.';
  }

  for (const field of serviceFields) {
    if (!Object.hasOwn(body, field)) {
      return `O campo ${field} é obrigatório.`;
    }
  }

  if (typeof body.nome !== 'string' || body.nome.trim().length === 0 || body.nome.length > 100) {
    return 'nome deve ser uma string não vazia com no máximo 100 caracteres.';
  }

  if (typeof body.categoria !== 'string' || body.categoria.trim().length === 0 || body.categoria.length > 100) {
    return 'categoria deve ser uma string não vazia com no máximo 100 caracteres.';
  }

  if (!Number.isInteger(body.duracaoMinutos) || body.duracaoMinutos < 10 || body.duracaoMinutos > 480) {
    return 'duracaoMinutos deve ser um número inteiro entre 10 e 480.';
  }

  if (typeof body.preco !== 'number' || !Number.isFinite(body.preco) || body.preco <= 0 || body.preco > 10000) {
    return 'preco deve ser um número maior que 0 e no máximo 10000.';
  }

  if (typeof body.codigo !== 'string' || !/^(SRV-\d{4}|PRO\d[A-Z]\d{2})$/.test(body.codigo)) {
    return 'codigo deve estar no formato SRV-0000 ou PRO0A00.';
  }

  return null;
}

function parseId(id) {
  if (!/^[1-9]\d*$/.test(id)) {
    return null;
  }

  const parsed = Number(id);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

function notFound(res, id) {
  return res.status(404).json({
    error: 'Not Found',
    message: `Serviço com ID ${id} não encontrado.`
  });
}

export function createApp() {
  const app = express();
  const services = new Map();
  let nextId = 1;

  app.use(express.json());
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openApiDocument));

  app.get('/servicos', (_req, res) => {
    res.status(200).json(Array.from(services.values()));
  });

  app.get('/servicos/:id', (req, res) => {
    const id = parseId(req.params.id);
    if (id === null) {
      return res.status(400).json({ error: 'ID inválido.' });
    }

    const service = services.get(id);
    return service ? res.status(200).json(service) : notFound(res, req.params.id);
  });

  app.post('/servicos', (req, res) => {
    const validationError = validateService(req.body);
    if (validationError) {
      return res.status(400).json({ error: validationError });
    }

    if (Array.from(services.values()).some((service) => service.codigo === req.body.codigo)) {
      return res.status(409).json({
        error: 'Conflict',
        message: `Código ${req.body.codigo} já cadastrado no sistema.`
      });
    }

    const service = {
      id: nextId++,
      nome: req.body.nome,
      categoria: req.body.categoria,
      duracaoMinutos: req.body.duracaoMinutos,
      preco: req.body.preco,
      codigo: req.body.codigo
    };
    services.set(service.id, service);
    return res.status(201).json(service);
  });

  app.put('/servicos/:id', (req, res) => {
    const id = parseId(req.params.id);
    if (id === null) {
      return res.status(400).json({ error: 'ID inválido.' });
    }

    const existing = services.get(id);
    if (!existing) {
      return notFound(res, req.params.id);
    }

    const validationError = validateService(req.body);
    if (validationError) {
      return res.status(400).json({ error: validationError });
    }

    if (Array.from(services.values()).some((service) => service.id !== id && service.codigo === req.body.codigo)) {
      return res.status(409).json({
        error: 'Conflict',
        message: `Código ${req.body.codigo} já cadastrado no sistema.`
      });
    }

    const updated = {
      id,
      nome: req.body.nome,
      categoria: req.body.categoria,
      duracaoMinutos: req.body.duracaoMinutos,
      preco: req.body.preco,
      codigo: req.body.codigo
    };
    services.set(id, updated);
    return res.status(200).json(updated);
  });

  app.delete('/servicos/:id', (req, res) => {
    const id = parseId(req.params.id);
    if (id === null) {
      return res.status(400).json({ error: 'ID inválido.' });
    }

    if (!services.has(id)) {
      return notFound(res, req.params.id);
    }

    services.delete(id);
    return res.status(204).end();
  });

  return app;
}
