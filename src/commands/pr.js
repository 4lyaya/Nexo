const { getOctokit } = require('../core/api');
const { isAuthenticated } = require('../core/auth');
const { getCache, setCache } = require('../core/cache');
const logger = require('../core/logger');
const { withSpinner } = require('../core/spinner');

const getCurrentRepo = async () => {
    try {
        const { execSync } = require('child_process');
        const remote = execSync('git remote get-url origin', { encoding: 'utf-8' }).trim();
        const match = remote.match(/github\.com[:/](.+?)\/(.+?)(\.git)?$/);
        if (match) return { owner: match[1], repo: match[2] };
    } catch (error) { }
    return null;
};

const getRepoInfo = async (options) => {
    if (options.repo) {
        const parts = options.repo.split('/');
        if (parts.length === 2) return { owner: parts[0], repo: parts[1] };
    }
    return await getCurrentRepo();
};

// List issues
const list = async (options) => {
    if (!isAuthenticated()) {
        logger.error('Silakan login dulu: nexo auth login');
        return;
    }

    const repoInfo = await getRepoInfo(options);
    if (!repoInfo) {
        logger.error('Gunakan -r owner/repo');
        return;
    }

    const octokit = getOctokit();
    const { state, label, assignee, json } = options;

    const cacheKey = `issues:${repoInfo.owner}/${repoInfo.repo}:${state || 'open'}`;
    const cached = getCache(cacheKey);

    if (cached && !json) {
        logger.info('Menggunakan cache...');
        displayIssues(cached, false);
        return;
    }

    const issues = await withSpinner('Mengambil issues...', async () => {
        const params = {
            owner: repoInfo.owner,
            repo: repoInfo.repo,
            state: state || 'open',
            sort: 'updated',
            direction: 'desc',
            per_page: 30,
        };
        if (label) params.labels = label;
        if (assignee) params.assignee = assignee;

        const { data } = await octokit.issues.listForRepo(params);
        // Filter out pull requests
        return data.filter(issue => !issue.pull_request);
    });

    setCache(cacheKey, issues, 60);

    if (json) {
        console.log(JSON.stringify(issues, null, 2));
        return;
    }

    displayIssues(issues, false);
};

const displayIssues = (issues) => {
    if (issues.length === 0) {
        logger.dim('  Tidak ada issue');
        return;
    }

    const data = issues.map(issue => ({
        'No': `#${issue.number}`,
        'Judul': issue.title.length > 60 ? issue.title.substring(0, 57) + '...' : issue.title,
        'Status': issue.state === 'open' ? '🟢 Open' : '🔴 Closed',
        'Labels': issue.labels.map(l => l.name).join(', ') || '-',
        'Author': issue.user.login,
        '📅': new Date(issue.updated_at).toLocaleDateString('id-ID'),
    }));

    logger.table(data);
    logger.dim(`Total: ${issues.length} issue(s)`);
};

// Create issue
const create = async (options) => {
    if (!isAuthenticated()) {
        logger.error('Silakan login dulu: nexo auth login');
        return;
    }

    const repoInfo = await getRepoInfo(options);
    if (!repoInfo) {
        logger.error('Gunakan -r owner/repo');
        return;
    }

    let title = options.title;
    let body = options.body;

    if (!title) {
        const inquirer = require('inquirer');
        const answers = await inquirer.prompt([
            {
                type: 'input',
                name: 'title',
                message: 'Judul issue:',
                validate: (v) => v.length > 0 ? true : 'Judul wajib diisi!',
            },
            {
                type: 'editor',
                name: 'body',
                message: 'Deskripsi issue (opsional):',
            },
        ]);
        title = answers.title;
        body = answers.body;
    }

    const octokit = getOctokit();

    const issue = await withSpinner('Membuat issue...', async () => {
        const { data } = await octokit.issues.create({
            owner: repoInfo.owner,
            repo: repoInfo.repo,
            title,
            body: body || '',
            labels: options.label ? options.label.split(',').map(l => l.trim()) : [],
            assignees: options.assignee ? options.assignee.split(',').map(a => a.trim()) : [],
        });
        return data;
    });

    logger.success(`Issue #${issue.number} berhasil dibuat!`);
    logger.info(`URL: ${issue.html_url}`);
};

// Close issue
const close = async (number, options) => {
    if (!isAuthenticated()) {
        logger.error('Silakan login dulu: nexo auth login');
        return;
    }

    const repoInfo = await getRepoInfo(options);
    if (!repoInfo) {
        logger.error('Gunakan -r owner/repo');
        return;
    }

    const octokit = getOctokit();

    await withSpinner(`Menutup issue #${number}...`, async () => {
        const params = {
            owner: repoInfo.owner,
            repo: repoInfo.repo,
            issue_number: parseInt(number),
            state: 'closed',
        };
        if (options.comment) {
            params.state_reason = 'completed';
        }
        await octokit.issues.update(params);

        if (options.comment) {
            await octokit.issues.createComment({
                owner: repoInfo.owner,
                repo: repoInfo.repo,
                issue_number: parseInt(number),
                body: options.comment,
            });
        }
    });

    logger.success(`Issue #${number} ditutup.`);
};

module.exports = {
    list,
    create,
    close,
};