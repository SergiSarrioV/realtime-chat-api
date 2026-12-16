jest.mock('express-validator', () => ({
    validationResult: jest.fn()
}));

const { validationResult } = require('express-validator');
const { field_validator } = require('../../src/middlewares/field_validator');

const mockRes = () => {
    const res = {};
    res.status = jest.fn().mockReturnValue(res);
    res.json = jest.fn().mockReturnValue(res);
    return res;
};

describe('field_validator', () => {

    test('llama next() cuando no hay errores de validación', () => {
        validationResult.mockReturnValue({ isEmpty: () => true });
        const res = mockRes();
        const next = jest.fn();

        field_validator({}, res, next);

        expect(next).toHaveBeenCalledTimes(1);
        expect(res.status).not.toHaveBeenCalled();
    });

    test('responde 400 con los errores y NO llama next()', () => {
        const errors = { isEmpty: () => false, array: () => [{ msg: 'x' }] };
        validationResult.mockReturnValue(errors);
        const res = mockRes();
        const next = jest.fn();

        field_validator({}, res, next);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(res.json).toHaveBeenCalledWith(errors);
        expect(next).not.toHaveBeenCalled();
    });
});
