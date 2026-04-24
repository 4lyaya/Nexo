const fs = require('fs');
const path = require('path');
const os = require('os');

const CACHE_DIR = path.join(os.homedir(), '.nexo', 'cache');

const ensureCacheDir = () => {
    if (!fs.existsSync(CACHE_DIR)) {
        fs.mkdirSync(CACHE_DIR, { recursive: true });
    }
};

const getCacheFilePath = (key) => {
    const safeKey = key.replace(/[^a-zA-Z0-9-_]/g, '_');
    return path.join(CACHE_DIR, `${safeKey}.json`);
};

const getCache = (key) => {
    ensureCacheDir();
    const filePath = getCacheFilePath(key);

    if (!fs.existsSync(filePath)) return null;

    try {
        const data = fs.readFileSync(filePath, 'utf-8');
        const cached = JSON.parse(data);
        const { timestamp, ttl, cacheData } = cached;
        const now = Date.now();

        if (now - timestamp > ttl * 1000) {
            fs.unlinkSync(filePath);
            return null;
        }

        return cacheData;
    } catch (error) {
        return null;
    }
};

const setCache = (key, data, ttl = 300) => {
    ensureCacheDir();
    const filePath = getCacheFilePath(key);

    const cacheObj = {
        cacheData: data,
        timestamp: Date.now(),
        ttl,
    };

    fs.writeFileSync(filePath, JSON.stringify(cacheObj), 'utf-8');
};

const clearCache = () => {
    if (fs.existsSync(CACHE_DIR)) {
        const files = fs.readdirSync(CACHE_DIR);
        files.forEach(file => {
            fs.unlinkSync(path.join(CACHE_DIR, file));
        });
    }
};

const getCacheStats = () => {
    ensureCacheDir();
    const files = fs.readdirSync(CACHE_DIR);

    return {
        keys: files.length,
        files: files.map(f => f.replace('.json', '')),
    };
};

module.exports = { getCache, setCache, clearCache, getCacheStats };