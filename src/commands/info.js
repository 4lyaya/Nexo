const os = require('os');
const { execSync } = require('child_process');
const { isAuthenticated, getToken } = require('../core/auth');
const { clearCache, getCacheStats } = require('../core/cache');
const logger = require('../core/logger');
const { withSpinner } = require('../core/spinner');
const { version } = require('../../package.json');

const info = async () => {
    console.log();
    logger.title('🚀 NEXO - Information');
    console.log(`  Version    : ${version}`);
    console.log(`  Node.js    : ${process.version}`);
    console.log(`  OS         : ${os.platform()} ${os.arch()} (${os.release()})`);
    console.log(`  CPU Cores  : ${os.cpus().length}`);
    console.log(`  Memory     : ${Math.round(os.totalmem() / 1024 / 1024 / 1024)} GB`);
    console.log(`  Home Dir   : ${os.homedir()}`);
    console.log(`  Auth       : ${isAuthenticated() ? '✅ Authenticated' : '❌ Not authenticated'}`);

    // Cek tools terinstall
    const tools = ['git', 'node', 'npm', 'ssh'];
    console.log();
    logger.info('Tools detected:');
    tools.forEach(tool => {
        try {
            const ver = execSync(`${tool} --version`, { encoding: 'utf-8' }).trim().split('\n')[0];
            console.log(`  ✅ ${tool.padEnd(10)} : ${ver}`);
        } catch {
            console.log(`  ❌ ${tool.padEnd(10)} : not found`);
        }
    });

    // Cache stats
    const cacheStats = getCacheStats();
    console.log();
    logger.info(`Cache: ${cacheStats.keys} entries`);

    console.log();
};

const doctor = async () => {
    console.log();
    logger.title('🩺 NEXO - System Health Check\n');

    let issues = 0;
    let warnings = 0;

    // Check Node version
    const nodeVersion = process.version;
    const majorVersion = parseInt(nodeVersion.slice(1).split('.')[0]);
    if (majorVersion >= 18) {
        logger.success(`Node.js ${nodeVersion} - OK`);
    } else {
        issues++;
        logger.error(`Node.js ${nodeVersion} - Minimal Node 18+ diperlukan!`);
    }

    // Check Git
    try {
        const gitVersion = execSync('git --version', { encoding: 'utf-8' }).trim();
        logger.success(`Git - ${gitVersion}`);
    } catch {
        issues++;
        logger.error('Git tidak terinstall! Install dari https://git-scm.com');
    }

    // Check authentication
    if (isAuthenticated()) {
        try {
            const { getOctokit } = require('../core/api');
            const octokit = getOctokit();
            const { data: user } = await withSpinner('Cek koneksi GitHub...', async () => {
                return await octokit.users.getAuthenticated();
            });
            logger.success(`GitHub Auth - Login sebagai ${user.login}`);
        } catch (error) {
            issues++;
            logger.error('GitHub token tidak valid! Jalankan: nexo auth login');
        }
    } else {
        warnings++;
        logger.warn('Belum login ke GitHub. Jalankan: nexo auth login');
    }

    // Check npm
    try {
        const npmVersion = execSync('npm --version', { encoding: 'utf-8' }).trim();
        logger.success(`npm ${npmVersion} - OK`);
    } catch {
        warnings++;
        logger.warn('npm tidak terdeteksi');
    }

    // Check internet connection
    try {
        await withSpinner('Cek koneksi internet...', async () => {
            await fetch('https://api.github.com', { method: 'HEAD' });
        });
        logger.success('Koneksi internet - OK');
    } catch {
        warnings++;
        logger.warn('Koneksi internet bermasalah');
    }

    // Cache check
    const cacheStats = getCacheStats();
    if (cacheStats.keys > 100) {
        warnings++;
        logger.warn(`Cache besar (${cacheStats.keys} entries). Jalankan "nexo config set cacheEnabled false" atau hapus manual`);
    } else {
        logger.success(`Cache - ${cacheStats.keys} entries (OK)`);
    }

    // Summary
    console.log();
    logger.title('📊 Health Check Summary');
    console.log(`  ❌ Issues   : ${issues}`);
    console.log(`  ⚠️ Warnings : ${warnings}`);

    if (issues === 0 && warnings === 0) {
        logger.success('\n🎉 Sistem sehat! NEXO siap digunakan.');
    } else if (issues > 0) {
        logger.error(`\nAda ${issues} masalah yang harus diperbaiki.`);
    }

    console.log();
};

module.exports = {
    info,
    doctor,
};