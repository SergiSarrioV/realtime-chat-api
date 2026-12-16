const mongoose = require('mongoose');
require("dotenv").config();
const logger = require('./logger');

const dbConnection = async () => {
    try {
        await mongoose.connect(process.env.MONGODB_CNN)
        logger.info('Database is running');
    } catch (error) {
        logger.error(`Error connecting to the database: ${error.message || error}`);
        throw new Error('❌Error to connect to the database');
        process.exit(1);
    }
};

module.exports = { dbConnection };
