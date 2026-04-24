const pLimit = require('p-limit');
const { getConfig } = require('./auth');

const runParallel = async (tasks, limitOverride = null) => {
    const configLimit = getConfig('parallelLimit') || 5;
    const limit = limitOverride || configLimit;
    const limiter = pLimit(parseInt(limit, 10));

    const promises = tasks.map(task => limiter(() => task()));

    return Promise.allSettled(promises);
};

module.exports = { runParallel };