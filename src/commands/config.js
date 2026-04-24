const { getConfig, setConfig, getAllConfig, resetConfig } = require('../core/auth');
const logger = require('../core/logger');

const get = (key) => {
    const value = getConfig(key);
    if (value === undefined || value === null) {
        logger.warn(`Key "${key}" tidak ditemukan`);
        return;
    }
    console.log(`${key} = ${value}`);
};

const set = (key, value) => {
    setConfig(key, value);
    logger.success(`${key} = ${value}`);
};

const list = () => {
    const config = getAllConfig();

    logger.title('⚙️ NEXO Configuration');

    // Sembunyikan token (keamanan)
    const safeConfig = { ...config };
    if (safeConfig.token) {
        safeConfig.token = safeConfig.token.substring(0, 10) + '...' + safeConfig.token.slice(-5);
    }

    Object.entries(safeConfig).forEach(([key, value]) => {
        const displayValue = value === null ? '(kosong)' : String(value);
        console.log(`  ${key} = ${displayValue}`);
    });
};

const reset = () => {
    resetConfig();
    logger.success('Konfigurasi direset ke default');
};

module.exports = {
    get,
    set,
    list,
    reset,
};