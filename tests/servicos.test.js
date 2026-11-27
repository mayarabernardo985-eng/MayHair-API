import { beforeEach, describe, it } from 'mocha';
import { expect } from 'chai';
import request from 'supertest';
import { createApp } from '../src/app.js';

const validService = {
  nome: 'Corte Feminino',
  categoria: 'Corte',
  duracaoMinutos: 60,
  preco: 89.9,
  codigo: 'SRV-0000'
};

describe('API de serviços', () => {
  let app;

  beforeEach(() => {
    app = createApp();
  });

  const createService = (overrides = {}) =>
    request(app).post('/servicos').send({ ...validService, ...overrides });

  describe('GET /servicos', () => {
    it('retorna uma lista vazia quando não há serviços', async () => {
      const response = await request(app).get('/servicos').expect(200);
      expect(response.body).to.deep.equal([]);
    });

    it('retorna serviço cadastrado com todos os campos', async () => {
      const created = await createService().expect(201);
      const response = await request(app).get('/servicos').expect(200);
      expect(response.body).to.deep.equal([created.body]);
    });

    it('retorna múltiplos serviços', async () => {
      await createService();
      await createService({ codigo: 'SRV-0001' });
      const response = await request(app).get('/servicos').expect(200);
      expect(response.body).to.have.length(2);
    });
  });

  describe('GET /servicos/:id', () => {
    it('retorna um serviço existente', async () => {
      const created = await createService();
      const response = await request(app).get(`/servicos/${created.body.id}`).expect(200);
      expect(response.body).to.deep.equal(created.body);
    });

    it('retorna 404 para ID inexistente', async () => {
      const response = await request(app).get('/servicos/77').expect(404);
      expect(response.body).to.deep.equal({
        error: 'Not Found',
        message: 'Serviço com ID 77 não encontrado.'
      });
    });

    it('retorna 400 para ID inválido ou não numérico', async () => {
      await request(app).get('/servicos/abc').expect(400);
      await request(app).get('/servicos/1.5').expect(400);
    });
  });

  describe('POST /servicos', () => {
    it('cria códigos SRV e PRO com a resposta exata e IDs incrementais únicos', async () => {
      const first = await createService().expect(201);
      const second = await createService({ codigo: 'PRO0A00' }).expect(201);
      expect(first.body).to.deep.equal({ id: 1, ...validService });
      expect(second.body).to.deep.equal({ id: 2, ...validService, codigo: 'PRO0A00' });
      expect(second.body.id).to.not.equal(first.body.id);
    });

    it('aceita os limites mínimos e máximos numéricos', async () => {
      const minimum = await createService({ preco: 0.01, duracaoMinutos: 10 }).expect(201);
      const maximum = await createService({ codigo: 'SRV-0001', duracaoMinutos: 480 }).expect(201);
      expect(minimum.body.preco).to.equal(0.01);
      expect(minimum.body.duracaoMinutos).to.equal(10);
      expect(maximum.body.duracaoMinutos).to.equal(480);
    });

    for (const field of ['nome', 'categoria', 'duracaoMinutos', 'preco', 'codigo']) {
      it(`retorna 400 quando ${field} está ausente`, async () => {
        const body = { ...validService };
        delete body[field];
        await request(app).post('/servicos').send(body).expect(400);
      });
    }

    for (const [label, overrides] of [
      ['duração abaixo do mínimo', { duracaoMinutos: 9 }],
      ['duração acima do máximo', { duracaoMinutos: 481 }],
      ['preço zero', { preco: 0 }],
      ['preço negativo', { preco: -1 }],
      ['preço acima do máximo', { preco: 10000.01 }],
      ['formato de código inválido', { codigo: 'INVALID' }]
    ]) {
      it(`retorna 400 para ${label}`, async () => {
        await createService(overrides).expect(400);
      });
    }

    it('retorna 409 para código duplicado', async () => {
      await createService();
      const response = await createService().expect(409);
      expect(response.body).to.deep.equal({
        error: 'Conflict',
        message: 'Código SRV-0000 já cadastrado no sistema.'
      });
    });
  });

  describe('PUT /servicos/:id', () => {
    it('atualiza todos os dados mantendo o mesmo código', async () => {
      const created = await createService();
      const updated = { ...validService, nome: 'Escova Progressiva', preco: 199.99 };
      const response = await request(app).put(`/servicos/${created.body.id}`).send(updated).expect(200);
      expect(response.body).to.deep.equal({ id: created.body.id, ...updated });
    });

    it('atualiza usando um novo código válido', async () => {
      const created = await createService();
      const updated = { ...validService, codigo: 'PRO0A00' };
      const response = await request(app).put(`/servicos/${created.body.id}`).send(updated).expect(200);
      expect(response.body.codigo).to.equal('PRO0A00');
    });

    it('retorna 404 para serviço inexistente', async () => {
      const response = await request(app).put('/servicos/50').send(validService).expect(404);
      expect(response.body.message).to.equal('Serviço com ID 50 não encontrado.');
    });

    it('retorna 400 para ID inválido', async () => {
      await request(app).put('/servicos/xyz').send(validService).expect(400);
    });

    it('retorna 400 para campos ausentes ou inválidos', async () => {
      const created = await createService();
      const missing = { ...validService };
      delete missing.nome;
      await request(app).put(`/servicos/${created.body.id}`).send(missing).expect(400);
      await request(app).put(`/servicos/${created.body.id}`)
        .send({ ...validService, duracaoMinutos: 9 }).expect(400);
    });

    it('retorna 409 ao tentar usar o código de outro serviço', async () => {
      const first = await createService();
      await createService({ codigo: 'SRV-0001' });
      const response = await request(app).put(`/servicos/${first.body.id}`)
        .send({ ...validService, codigo: 'SRV-0001' }).expect(409);
      expect(response.body.message).to.equal('Código SRV-0001 já cadastrado no sistema.');
    });
  });

  describe('DELETE /servicos/:id', () => {
    it('remove um serviço e confirma que não existe mais', async () => {
      const created = await createService();
      await request(app).delete(`/servicos/${created.body.id}`).expect(204).expect('');
      await request(app).get(`/servicos/${created.body.id}`).expect(404);
    });

    it('retorna 404 para serviço inexistente', async () => {
      await request(app).delete('/servicos/50').expect(404);
    });

    it('retorna 400 para ID inválido', async () => {
      await request(app).delete('/servicos/nope').expect(400);
    });
  });

  describe('EDGE-CASES', () => {
    for (const [label, overrides] of [
      ['duração float', { duracaoMinutos: 10.5 }],
      ['duração string', { duracaoMinutos: '60' }],
      ['preço string', { preco: '10.5' }],
      ['nome vazio', { nome: '' }],
      ['categoria vazia', { categoria: '' }],
      ['código padrão em minúsculo', { codigo: 'srv-0000' }],
      ['código promocional em minúsculo', { codigo: 'pro0a00' }],
      ['preço NaN', { preco: NaN }],
      ['preço Infinity', { preco: Infinity }],
      ['nome numérico', { nome: 123 }],
      ['categoria numérica', { categoria: 123 }]
    ]) {
      it(`rejeita ${label}`, async () => {
        await createService(overrides).expect(400);
      });
    }

    it('rejeita corpo vazio', async () => {
      await request(app).post('/servicos').send({}).expect(400);
    });
  });

  describe('big-inputs', () => {
    it('rejeita nome e categoria com mais de 100 caracteres', async () => {
      await createService({ nome: 'n'.repeat(101) }).expect(400);
      await createService({ categoria: 'c'.repeat(101) }).expect(400);
    });

    it('aceita nome e categoria com exatamente 100 caracteres', async () => {
      const response = await createService({
        nome: 'n'.repeat(100),
        categoria: 'c'.repeat(100)
      }).expect(201);
      expect(response.body.nome).to.have.length(100);
      expect(response.body.categoria).to.have.length(100);
    });
  });
});
