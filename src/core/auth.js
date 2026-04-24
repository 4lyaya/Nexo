// src/core/auth.js - Versi stabil tanpa dynamic import
const Conf = require('conf');

const config = new Conf({
    projectName: 'nexo',
    defaults: {
        token: null,
        user: null,
        defaultOrg: null,
        cacheEnabled: true,
        cacheTTL: 3600,
        parallelLimit: 5,
        color: true,
    }
});

const getToken = () => {
    return config.get('token');
};

const setToken = (token) => {
    config.set('token', token);
};

const removeToken = () => {
    config.set('token', null);
    config.set('user', null);
};

const isAuthenticated = () => {
    const token = config.get('token');
    return token && token.length > 0;
};

const getConfig = (key) => {
    return config.get(key);
};

const setConfig = (key, value) => {
    config.set(key, value);
};

const getAllConfig = () => {
    return config.store;
};

module.exports = {
    getToken,
    setToken,
    removeToken,
    isAuthenticated,
    getConfig,
    setConfig,
    getAllConfig,
};