const ora = require('ora');

const spinner = (text) => {
    // Versi 8+ pakai ora.default atau dynamic import
    const oraFn = ora.default || ora;
    const instance = oraFn({
        text,
        color: 'cyan',
        spinner: 'dots12',
    });

    return instance;
};

const withSpinner = async (text, fn) => {
    const spin = spinner(text).start();
    try {
        const result = await fn();
        spin.succeed();
        return result;
    } catch (error) {
        spin.fail(error.message);
        throw error;
    }
};

module.exports = { spinner, withSpinner };