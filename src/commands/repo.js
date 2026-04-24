const { getOctokit } = require('../core/api');
const { isAuthenticated, getConfig } = require('../core/auth');
const { getCache, setCache } = require('../core/cache');
const { withSpinner } = require('../core/spinner');
const logger = require('../core/logger');
const { runParallel } = require('../core/parallel');
const simpleGit = require('simple-git');
const path = require('path');
const fs = require('fs');

// List repository
const list = async (options) => {
    if (!isAuthenticated()) {
        logger.error('Silakan login dulu: nexo auth login');
        return;
    }

    const octokit = getOctokit();
    const { user, org, type, sort, limit, json } = options;

    const cacheKey = `repos:${user || org || 'me'}:${type || 'all'}`;
    const cached = getCache(cacheKey);

    if (cached) {
        logger.info('Menggunakan cache...');
        displayRepos(cached, json);
        return;
    }

    const repos = await withSpinner('Mengambil data repository...', async () => {
        let result = [];

        if (org) {
            const { data } = await octokit.repos.listForOrg({
                org,
                type: type || 'all',
                sort: sort || 'updated',
                per_page: limit || 30,
            });
            result = data;
        } else if (user) {
            const { data } = await octokit.repos.listForUser({
                username: user,
                type: type || 'all',
                sort: sort || 'updated',
                per_page: limit || 30,
            });
            result = data;
        } else {
            const { data } = await octokit.repos.listForAuthenticatedUser({
                type: type || 'all',
                sort: sort || 'updated',
                per_page: limit || 30,
            });
            result = data;
        }

        return result;
    });

    setCache(cacheKey, repos, 300);
    displayRepos(repos, json);
};

const displayRepos = (repos, json) => {
    if (json) {
        console.log(JSON.stringify(repos, null, 2));
        return;
    }

    const data = repos.map(repo => ({
        'Nama': repo.full_name,
        '⭐ Stars': repo.stargazers_count,
        '🍴 Forks': repo.forks_count,
        '👀 Watchers': repo.watchers_count,
        '🔒': repo.private ? 'Private' : 'Public',
        '📅 Updated': new Date(repo.updated_at).toLocaleDateString('id-ID'),
        '🌐': repo.language || '-',
    }));

    logger.table(data);
    logger.dim(`Total: ${repos.length} repository`);
};

// Clone all repositories
const cloneAll = async (options) => {
    if (!isAuthenticated()) {
        logger.error('Silakan login dulu: nexo auth login');
        return;
    }

    const { user, org, dir, parallel, type, noUpdate } = options;
    const targetDir = path.resolve(dir || './repos');
    const parallelCount = parseInt(parallel || '5', 10);

    // Buat direktori jika belum ada
    if (!fs.existsSync(targetDir)) {
        fs.mkdirSync(targetDir, { recursive: true });
    }

    logger.info(`Clone ke: ${targetDir}`);
    logger.info(`Paralel: ${parallelCount} repository sekaligus`);
    logger.info('Mengambil daftar repository...');

    const octokit = getOctokit();
    let repos = [];

    if (org) {
        const { data } = await octokit.paginate(octokit.repos.listForOrg, {
            org,
            type: type || 'all',
            per_page: 100,
        });
        repos = data;
    } else if (user) {
        const { data } = await octokit.paginate(octokit.repos.listForUser, {
            username: user,
            type: type || 'all',
            per_page: 100,
        });
        repos = data;
    } else {
        const { data } = await octokit.paginate(octokit.repos.listForAuthenticatedUser, {
            type: type || 'all',
            per_page: 100,
        });
        repos = data;
    }

    logger.success(`Ditemukan ${repos.length} repository`);

    let cloned = 0;
    let updated = 0;
    let skipped = 0;
    let failed = 0;

    const tasks = repos.map(repo => async () => {
        const repoPath = path.join(targetDir, repo.name);
        const git = simpleGit();

        try {
            if (fs.existsSync(repoPath)) {
                if (noUpdate) {
                    skipped++;
                    logger.dim(`  ⏭️ ${repo.full_name} (skip update)`);
                    return;
                }

                await git.cwd(repoPath).pull();
                updated++;
                logger.success(`  🔄 ${repo.full_name} (updated)`);
            } else {
                await git.clone(repo.clone_url, repoPath, ['--depth', '1']);
                cloned++;
                logger.success(`  🆕 ${repo.full_name}`);
            }
        } catch (error) {
            failed++;
            logger.error(`  💥 ${repo.full_name} - ${error.message}`);
        }
    });

    const progressBar = new (require('cli-progress').SingleBar)({
        format: '  [{bar}] {percentage}% | {value}/{total} | {cloned} baru, {updated} update, {skipped} skip, {failed} gagal',
        barCompleteChar: '\u2588',
        barIncompleteChar: '\u2591',
        hideCursor: true,
    });

    progressBar.start(repos.length, 0);

    const batchSize = parallelCount;
    for (let i = 0; i < tasks.length; i += batchSize) {
        const batch = tasks.slice(i, i + batchSize);
        await Promise.all(batch.map(task => task()));
        progressBar.update(i + batch.length, { cloned, updated, skipped, failed });
    }

    progressBar.stop();

    logger.title('📊 Ringkasan Clone:');
    console.log(`  🆕 Baru: ${cloned}`);
    console.log(`  🔄 Update: ${updated}`);
    console.log(`  ⏭️ Skip: ${skipped}`);
    console.log(`  💥 Gagal: ${failed}`);
    console.log(`  📁 Lokasi: ${targetDir}`);
};

// Create repository
const create = async (name, options) => {
    if (!isAuthenticated()) {
        logger.error('Silakan login dulu: nexo auth login');
        return;
    }

    const octokit = getOctokit();
    const { description, private: isPrivate, template, org, noInit, clone: shouldClone } = options;

    await withSpinner(`Membuat repository ${name}...`, async () => {
        const repoConfig = {
            name,
            description: description || '',
            private: isPrivate || false,
            auto_init: noInit ? false : true,
        };

        let repo;
        if (template) {
            const [templateOwner, templateRepo] = template.split('/');
            if (org) {
                repo = await octokit.repos.createUsingTemplate({
                    template_owner: templateOwner,
                    template_repo: templateRepo,
                    owner: org,
                    name,
                    description: description || '',
                    private: isPrivate || false,
                });
            } else {
                repo = await octokit.repos.createUsingTemplate({
                    template_owner: templateOwner,
                    template_repo: templateRepo,
                    name,
                    description: description || '',
                    private: isPrivate || false,
                });
            }
        } else {
            if (org) {
                repo = await octokit.repos.createInOrg({
                    org,
                    ...repoConfig,
                });
            } else {
                repo = await octokit.repos.createForAuthenticatedUser(repoConfig);
            }
        }

        return repo;
    });

    logger.success(`Repository ${name} berhasil dibuat!`);
    logger.info(`URL: https://github.com/${org ? org + '/' : ''}${name}`);

    if (shouldClone) {
        logger.info('Cloning repository...');
        const git = simpleGit();
        await git.clone(`https://github.com/${org ? org + '/' : ''}${name}.git`);
        logger.success('Clone selesai!');
    }
};

// Search repositories
const search = async (query, options) => {
    if (!isAuthenticated()) {
        logger.error('Silakan login dulu: nexo auth login');
        return;
    }

    const octokit = getOctokit();
    const { limit, json } = options;

    const repos = await withSpinner(`Mencari "${query}"...`, async () => {
        const { data } = await octokit.search.repos({
            q: query,
            per_page: limit || 10,
            sort: 'stars',
            order: 'desc',
        });
        return data.items;
    });

    if (json) {
        console.log(JSON.stringify(repos, null, 2));
        return;
    }

    if (repos.length === 0) {
        logger.dim('  Tidak ditemukan');
        return;
    }

    const data = repos.map(repo => ({
        'Nama': repo.full_name,
        '⭐': repo.stargazers_count,
        '🍴': repo.forks,
        '📝': repo.description ? repo.description.substring(0, 50) + '...' : '-',
        '🌐': repo.language || '-',
    }));

    logger.table(data);
    logger.dim(`Total: ${repos.length} hasil`);
};

// Info repository
const info = async (name, options) => {
    if (!isAuthenticated()) {
        logger.error('Silakan login dulu: nexo auth login');
        return;
    }

    let owner, repo;
    if (name) {
        const parts = name.split('/');
        if (parts.length === 2) {
            owner = parts[0];
            repo = parts[1];
        }
    }

    if (!owner || !repo) {
        const current = await getCurrentRepo();
        if (!current) {
            logger.error('Gunakan "nexo repo info owner/repo"');
            return;
        }
        owner = current.owner;
        repo = current.repo;
    }

    const octokit = getOctokit();

    if (options.open) {
        open(`https://github.com/${owner}/${repo}`);
        logger.success(`Dibuka di browser`);
        return;
    }

    const repoData = await withSpinner('Mengambil info...', async () => {
        const { data } = await octokit.repos.get({ owner, repo });
        return data;
    });

    console.log();
    logger.title(`📦 ${repoData.full_name}`);
    console.log(`  Deskripsi : ${repoData.description || '-'}`);
    console.log(`  Private   : ${repoData.private ? '✅ Ya' : '❌ Tidak'}`);
    console.log(`  Language  : ${repoData.language || '-'}`);
    console.log(`  ⭐ Stars  : ${repoData.stargazers_count}`);
    console.log(`  🍴 Forks  : ${repoData.forks_count}`);
    console.log(`  👀 Watch  : ${repoData.watchers_count}`);
    console.log(`  🐛 Issues : ${repoData.open_issues_count}`);
    console.log(`  📅 Dibuat : ${new Date(repoData.created_at).toLocaleDateString('id-ID')}`);
    console.log(`  📅 Update : ${new Date(repoData.updated_at).toLocaleDateString('id-ID')}`);
    console.log(`  🔗 URL    : ${repoData.html_url}`);
    if (repoData.homepage) console.log(`  🏠 Home   : ${repoData.homepage}`);
    console.log();
};

// Delete repository
const deleteRepo = async (name, options) => {
    if (!isAuthenticated()) {
        logger.error('Silakan login dulu: nexo auth login');
        return;
    }

    if (!options.force) {
        const inquirer = require('inquirer');
        const { confirm } = await inquirer.prompt([{
            type: 'confirm',
            name: 'confirm',
            message: `⚠️ Yakin hapus repository "${name}"? Ini TIDAK BISA DIUNDO!`,
            default: false,
        }]);
        if (!confirm) {
            logger.info('Dibatalkan');
            return;
        }
    }

    let owner, repo;
    const parts = name.split('/');
    if (parts.length === 2) {
        owner = parts[0];
        repo = parts[1];
    } else {
        const { data: user } = await getOctokit().users.getAuthenticated();
        owner = user.login;
        repo = name;
    }

    const octokit = getOctokit();

    await withSpinner(`Menghapus ${owner}/${repo}...`, async () => {
        await octokit.repos.delete({ owner, repo });
    });

    logger.success(`Repository ${owner}/${repo} berhasil dihapus`);
};

// Fork repository
const fork = async (repoPath, options) => {
    if (!isAuthenticated()) {
        logger.error('Silakan login dulu: nexo auth login');
        return;
    }

    const [owner, repo] = repoPath.split('/');
    if (!owner || !repo) {
        logger.error('Format: owner/repo');
        return;
    }

    const octokit = getOctokit();
    const org = options.org || null;

    const result = await withSpinner(`Fork ${repoPath}...`, async () => {
        const params = { owner, repo };
        if (org) params.organization = org;
        const { data } = await octokit.repos.createFork(params);
        return data;
    });

    logger.success(`Fork berhasil! ${result.full_name}`);
    logger.info(`URL: ${result.html_url}`);
};

// Dapatkan current repo
const getCurrentRepo = async () => {
    try {
        const { execSync } = require('child_process');
        const remote = execSync('git remote get-url origin', { encoding: 'utf-8' }).trim();
        const match = remote.match(/github\.com[:/](.+?)\/(.+?)(\.git)?$/);
        if (match) return { owner: match[1], repo: match[2] };
    } catch (error) { }
    return null;
};

module.exports = {
    list,
    create,
    delete: deleteRepo,
    info,
    search,
    fork,
    cloneAll,
    // withSpinner,
};