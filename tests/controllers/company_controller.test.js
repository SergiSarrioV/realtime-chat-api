// Mock del modelo Company para poder ejercitar el controlador sin BD.
jest.mock('../../src/models/company', () => {
    const Company = jest.fn(function (doc) {
        Object.assign(this, doc);
        this._id = 'c-new';
        this.save = jest.fn().mockResolvedValue(this);
    });
    Company.findById = jest.fn();
    return Company;
});

const Company = require('../../src/models/company');
const { createCompany, getMyCompany } = require('../../src/controllers/company_controller');

const mockRes = () => {
    const res = {};
    res.status = jest.fn().mockReturnValue(res);
    res.json = jest.fn().mockReturnValue(res);
    return res;
};

describe('company_controller', () => {

    describe('createCompany', () => {

        test('crea la empresa, fija owner y vincula al creador como company_admin -> 201', async () => {
            const save = jest.fn().mockResolvedValue();
            const req = { user: { _id: 'u1', company_id: null, save }, body: { name: 'Acme' } };
            const res = mockRes();
            const next = jest.fn();

            await createCompany(req, res, next);

            expect(Company).toHaveBeenCalledWith({ name: 'Acme', owner_id: 'u1' });
            expect(req.user.company_id).toBe('c-new');
            expect(req.user.company_role).toBe('company_admin');
            expect(save).toHaveBeenCalled();
            expect(res.status).toHaveBeenCalledWith(201);
            expect(next).not.toHaveBeenCalled();
        });

        test('409 si el usuario ya pertenece a una empresa (no crea otra)', async () => {
            const req = { user: { _id: 'u1', company_id: 'c-existing', save: jest.fn() }, body: { name: 'Acme' } };
            const res = mockRes();

            await createCompany(req, res, jest.fn());

            expect(res.status).toHaveBeenCalledWith(409);
            expect(Company).not.toHaveBeenCalled();
        });
    });

    describe('getMyCompany', () => {

        test('404 si el usuario no tiene empresa', async () => {
            const req = { user: { company_id: null } };
            const res = mockRes();

            await getMyCompany(req, res, jest.fn());

            expect(res.status).toHaveBeenCalledWith(404);
        });

        test('devuelve la empresa del usuario autenticado', async () => {
            Company.findById.mockResolvedValue({ _id: 'c1', name: 'Acme' });
            const req = { user: { company_id: 'c1' } };
            const res = mockRes();

            await getMyCompany(req, res, jest.fn());

            expect(Company.findById).toHaveBeenCalledWith('c1');
            expect(res.json).toHaveBeenCalledWith({ company: { _id: 'c1', name: 'Acme' } });
        });
    });
});
