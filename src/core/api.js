const { Octokit } = require('@octokit/rest');
const { retry } = require('@octokit/plugin-retry');
const { throttling } = require('@octokit/plugin-throttling');
const { getToken } = require('./auth');

const MyOctokit = Octokit.plugin(retry, throttling);

let octokitInstance = null;

const getOctokit = () => {
    if (octokitInstance) return octokitInstance;

    const token = getToken();

    if (!token) {
        console.error('❌ Tidak ada token! Jalankan "nexo auth login" terlebih dahulu.');
        process.exit(1);
    }

    octokitInstance = new MyOctokit({
        auth: token,
        throttle: {
            onRateLimit: (retryAfter, options) => {
                console.warn(`⚠️ Rate limit! Menunggu ${retryAfter} detik...`);
                return true;
            },
            onSecondaryRateLimit: (retryAfter, options) => {
                console.warn(`⚠️ Secondary rate limit! Menunggu ${retryAfter} detik...`);
                return true;
            },
        },
    });

    return octokitInstance;
};

module.exports = { getOctokit };