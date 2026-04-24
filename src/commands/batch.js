const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const simpleGit = require('simple-git');
const logger = require('../core/logger');
const { withSpinner } = require('../core/spinner');

// Dapatkan semua folder git di direktori
const getGitRepos = (dir) => {
    const targetDir = path.resolve(dir || '.');
    const dirs = fs.readdirSync(targetDir, { withFileTypes: true });

    return dirs
        .filter(d => d.isDirectory() && fs.existsSync(path.join(targetDir, d.name, '.git')))
        .map(d => ({
            name: d.name,
            path: path.join(targetDir, d.name),
        }));
};

// Run command di semua repo
const run = async (command, options) => {
    const dir = options.dir || '.';
    const dryRun = options.dryRun || false;
    const parallel = parseInt(options.parallel || '3', 10);

    const repos = getGitRepos(dir);

    if (repos.length === 0) {
        logger.warn('Tidak ada repository git ditemukan di direktori ini');
        return;
    }

    logger.info(`Menjalankan "${command}" di ${repos.length} repo...`);

    if (dryRun) {
        repos.forEach(repo => {
            console.log(`  📁 ${repo.name}: ${command}`);
        });
        return;
    }

    let success = 0;
    let failed = 0;

    for (const repo of repos) {
        try {
            const result = execSync(command, {
                cwd: repo.path,
                encoding: 'utf-8',
                timeout: 30000,
            });
            success++;
            logger.success(`  ${repo.name}`);
            if (result.trim()) {
                console.log(result.split('\n').map(line => `    ${line}`).join('\n'));
            }
        } catch (error) {
            failed++;
            logger.error(`  ${repo.name} - ${error.message}`);
        }
    }

    logger.title('📊 Ringkasan:');
    console.log(`  ✅ Sukses: ${success}`);
    console.log(`  ❌ Gagal: ${failed}`);
};

// Update semua repo
const update = async (options) => {
    const dir = options.dir || '.';
    const rebase = options.rebase || false;
    const parallel = parseInt(options.parallel || '5', 10);

    const repos = getGitRepos(dir);

    if (repos.length === 0) {
        logger.warn('Tidak ada repository git ditemukan');
        return;
    }

    logger.info(`Update ${repos.length} repo...`);

    let updated = 0;
    let skipped = 0;
    let failed = 0;

    for (const repo of repos) {
        try {
            const git = simpleGit(repo.path);
            const status = await git.status();

            if (status.modified.length > 0 || status.not_added.length > 0) {
                skipped++;
                logger.warn(`  ⏭️ ${repo.name} (ada perubahan lokal)`);
                continue;
            }

            if (rebase) {
                await git.pull({ '--rebase': 'true' });
            } else {
                await git.pull();
            }

            updated++;
            logger.success(`  ✅ ${repo.name}`);
        } catch (error) {
            failed++;
            logger.error(`  ❌ ${repo.name} - ${error.message}`);
        }
    }

    logger.title('📊 Ringkasan:');
    console.log(`  ✅ Update: ${updated}`);
    console.log(`  ⏭️ Skip: ${skipped}`);
    console.log(`  ❌ Gagal: ${failed}`);
};

// Prune branch yang sudah di-merge
const prune = async (options) => {
    const dir = options.dir || '.';
    const dryRun = options.dryRun || false;

    const repos = getGitRepos(dir);

    if (repos.length === 0) {
        logger.warn('Tidak ada repository git ditemukan');
        return;
    }

    for (const repo of repos) {
        const git = simpleGit(repo.path);

        try {
            // Fetch dan prune remote
            await git.fetch(['--prune']);

            // Dapatkan list branch yang sudah di-merge
            const branches = await git.branch(['--merged', 'main']);
            const mergedBranches = branches.all.filter(b => b !== 'main' && b !== 'master');

            if (mergedBranches.length === 0) continue;

            logger.info(`  📁 ${repo.name} - ${mergedBranches.length} branch merged`);

            for (const branch of mergedBranches) {
                if (dryRun) {
                    console.log(`    🗑️ ${branch} (dry-run)`);
                } else {
                    try {
                        await git.deleteLocalBranch(branch);
                        logger.success(`    🗑️ ${branch}`);
                    } catch (error) {
                        logger.error(`    ❌ ${branch} - ${error.message}`);
                    }
                }
            }
        } catch (error) {
            logger.error(`  ❌ ${repo.name} - ${error.message}`);
        }
    }
};

module.exports = {
    run,
    update,
    prune,
};