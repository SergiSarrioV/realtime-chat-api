/** Configuración de Jest para realtime-chat-api. */
module.exports = {
    testEnvironment: 'node',
    testMatch: ['**/tests/**/*.test.js'],
    collectCoverageFrom: [
        'src/**/*.js',
        '!src/database/seed.js'
    ],
    coverageDirectory: 'coverage',
    clearMocks: true
};
