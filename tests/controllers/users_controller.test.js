// usersPost importa socketManager (que arrastra RabbitMQ); lo mockeamos.
jest.mock('../../src/sockets/socketManager', () => ({ io: { emit: jest.fn() } }));
jest.mock('../../src/models/user', () => {
    const User = jest.fn(function (doc) {
        Object.assign(this, doc);
        this._id = 'u-new';
        this.save = jest.fn().mockResolvedValue(this);
    });
    User.findOne = jest.fn();
    return User;
});

const User = require('../../src/models/user');
const { usersPost } = require('../../src/controllers/users_controller');

const mockRes = () => {
    const res = {};
    res.status = jest.fn().mockReturnValue(res);
    res.json = jest.fn().mockReturnValue(res);
    return res;
};

const body = { name: 'A', email: 'a@x.com', phone: '600', password: 'secret1' };

describe('users_controller — register (Sprint 2 S5: acotado al pool sin empresa)', () => {

    test('el chequeo de duplicados se acota a company_id: null', async () => {
        User.findOne.mockResolvedValue(null); // no existe -> crea
        const res = mockRes();

        await usersPost({ body }, res, jest.fn());

        expect(User.findOne).toHaveBeenCalledWith({
            company_id: null,
            $or: [{ email: 'a@x.com' }, { phone: '600' }]
        });
    });

    test('400 si ya existe una cuenta sin empresa con ese email/phone', async () => {
        User.findOne.mockResolvedValue({ _id: 'dup' });
        const res = mockRes();

        await usersPost({ body }, res, jest.fn());

        expect(res.status).toHaveBeenCalledWith(400);
    });
});
