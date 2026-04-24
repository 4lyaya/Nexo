const chalk = require('chalk');
const { getOctokit } = require('../core/api');
const { setToken, removeToken, isAuthenticated } = require('../core/auth');
const { clearCache } = require('../core/cache');
const logger = require('../core/logger');

const login = async (options) => {
    let token = options.token;

    if (!token || options.interactive) {
        console.log(chalk.cyan.bold('\n🔐 NEXO - GitHub Authentication\n'));
        console.log(chalk.dim('Masukkan GitHub Personal Access Token (PAT)'));
        console.log(chalk.dim('Buat token di: https://github.com/settings/tokens\n'));

        const inquirer = require('inquirer');
        const answers = await inquirer.prompt([
            {
                type: 'password',
                name: 'token',
                message: 'Token:',
                validate: (value) => value.length > 0 ? true : 'Token tidak boleh kosong!',
                mask: '*',
            },
        ]);

        token = answers.token;
    }

    setToken(token);

    try {
        const octokit = getOctokit();
        const { data: user } = await octokit.users.getAuthenticated();

        console.log();
        logger.success(`Berhasil login sebagai: ${chalk.green(user.login)}`);
        logger.info(`Email: ${user.email || 'Tidak tersedia'}`);
        logger.info(`Nama: ${user.name || '-'}`);
        console.log();
    } catch (error) {
        removeToken();
        logger.error('Token tidak valid! Silakan coba lagi.');
        console.log();
    }

    // PENTING: Tidak ada process.exit() disini!
};

const logout = async () => {
    if (!isAuthenticated()) {
        logger.warn('Anda belum login.');
        console.log();
        return;
    }

    removeToken();
    clearCache();
    logger.success('Berhasil logout! Token telah dihapus.');
    console.log();
};

const status = () => {
    if (isAuthenticated()) {
        logger.success('Authenticated ✓');
    } else {
        logger.warn('Not authenticated ✗');
        logger.info('Login: ketik "login"');
    }
};

const whoami = async () => {
    if (!isAuthenticated()) {
        logger.error('Silakan login dulu: ketik "login"');
        console.log();
        return;
    }

    try {
        const octokit = getOctokit();
        const { data: user } = await octokit.users.getAuthenticated();

        console.log(chalk.cyan.bold('\n👤 GitHub User Info'));
        console.log(chalk.dim('  ─────────────────────────────────────────────'));
        console.log(`  Username  : ${chalk.green(user.login)}`);
        console.log(`  Nama      : ${user.name || '-'}`);
        console.log(`  Email     : ${user.email || '-'}`);
        console.log(`  Bio       : ${user.bio || '-'}`);
        console.log(`  Company   : ${user.company || '-'}`);
        console.log(`  Blog      : ${user.blog || '-'}`);
        console.log(`  Lokasi    : ${user.location || '-'}`);
        console.log(`  Followers : ${user.followers} | Following: ${user.following}`);
        console.log(`  Public Repos: ${user.public_repos}`);
        console.log();
    } catch (error) {
        logger.error('Gagal mengambil data user!');
        console.log();
    }
};

module.exports = {
    login,
    logout,
    status,
    whoami,
};