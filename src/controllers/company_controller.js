const { response } = require('express');
const Company = require('../models/company');

// Crea una empresa. El usuario autenticado que la crea queda vinculado como
// `company_admin` (owner). Regla multi-tenant (ADR-006): un usuario pertenece a
// UNA sola empresa; `company_id` se deriva de req.user, nunca del body.
const createCompany = async (req, res = response, next) => {
    try {
        // Un usuario ya vinculado a una empresa no puede crear otra.
        if (req.user.company_id) {
            return res.status(409).json({ error: 'El usuario ya pertenece a una empresa' });
        }

        const { name } = req.body;

        const company = new Company({ name, owner_id: req.user._id });
        await company.save();

        // Vincula al creador como administrador de la nueva empresa.
        req.user.company_id = company._id;
        req.user.company_role = 'company_admin';
        await req.user.save();

        res.status(201).json({ company });
    } catch (error) {
        next(error);
    }
};

// Devuelve la empresa del usuario autenticado (404 si no pertenece a ninguna).
const getMyCompany = async (req, res = response, next) => {
    try {
        if (!req.user.company_id) {
            return res.status(404).json({ error: 'El usuario no pertenece a ninguna empresa' });
        }

        const company = await Company.findById(req.user.company_id);
        if (!company) {
            return res.status(404).json({ error: 'Empresa no encontrada' });
        }

        res.json({ company });
    } catch (error) {
        next(error);
    }
};

module.exports = { createCompany, getMyCompany };
