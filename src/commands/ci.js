const { getOctokit } = require('../core/api');
const { isAuthenticated } = require('../core/auth');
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

// Get CI status
const status = async (options) => {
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
    const { branch, json } = options;

    const params = {
        owner: repoInfo.owner,
        repo: repoInfo.repo,
        per_page: 20,
    };
    if (branch) params.branch = branch;

    const runs = await withSpinner('Mengambil workflow runs...', async () => {
        const { data } = await octokit.actions.listWorkflowRunsForRepo(params);
        return data.workflow_runs;
    });

    if (json) {
        console.log(JSON.stringify(runs, null, 2));
        return;
    }

    if (runs.length === 0) {
        logger.dim('  Tidak ada workflow runs');
        return;
    }

    const data = runs.map(run => ({
        'ID': `#${run.id}`,
        'Workflow': run.name || run.workflow_id,
        'Branch': run.head_branch,
        'Status': run.status === 'completed'
            ? (run.conclusion === 'success' ? '✅ Success' : run.conclusion === 'failure' ? '❌ Failed' : '⚠️ ' + run.conclusion)
            : '🔄 Running',
        'Event': run.event,
        '📅': new Date(run.updated_at).toLocaleString('id-ID'),
    }));

    logger.table(data);
    logger.dim(`Total: ${runs.length} run(s)`);
};

// Get CI logs
const logs = async (options) => {
    if (!isAuthenticated()) {
        logger.error('Silakan login dulu: nexo auth login');
        return;
    }

    const repoInfo = await getRepoInfo(options);
    if (!repoInfo) {
        logger.error('Gunakan -r owner/repo');
        return;
    }

    const runId = options.id;
    if (!runId) {
        logger.error('Gunakan -i <runId> untuk menentukan workflow run');
        return;
    }

    const octokit = getOctokit();

    logger.info('Mengambil log... (mungkin butuh beberapa saat)');
    logger.dim('Tekan Ctrl+C untuk berhenti.\n');

    try {
        const response = await octokit.actions.downloadWorkflowRunLogs({
            owner: repoInfo.owner,
            repo: repoInfo.repo,
            run_id: parseInt(runId),
        });

        console.log(response.data);
    } catch (error) {
        if (error.status === 410) {
            logger.error('Log sudah expired atau tidak ditemukan');
        } else {
            logger.error(`Gagal mengambil log: ${error.message}`);
        }
    }
};

// Rerun workflow
const rerun = async (options) => {
    if (!isAuthenticated()) {
        logger.error('Silakan login dulu: nexo auth login');
        return;
    }

    const repoInfo = await getRepoInfo(options);
    if (!repoInfo) {
        logger.error('Gunakan -r owner/repo');
        return;
    }

    const runId = options.id;
    if (!runId) {
        logger.error('Gunakan -i <runId>');
        return;
    }

    const octokit = getOctokit();

    await withSpinner(`Rerun workflow #${runId}...`, async () => {
        await octokit.actions.reRunWorkflow({
            owner: repoInfo.owner,
            repo: repoInfo.repo,
            run_id: parseInt(runId),
        });
    });

    logger.success(`Workflow #${runId} di-rerun!`);
};

// Cancel workflow
const cancel = async (options) => {
    if (!isAuthenticated()) {
        logger.error('Silakan login dulu: nexo auth login');
        return;
    }

    const repoInfo = await getRepoInfo(options);
    if (!repoInfo) {
        logger.error('Gunakan -r owner/repo');
        return;
    }

    const runId = options.id;
    if (!runId) {
        logger.error('Gunakan -i <runId>');
        return;
    }

    const octokit = getOctokit();

    await withSpinner(`Cancel workflow #${runId}...`, async () => {
        await octokit.actions.cancelWorkflowRun({
            owner: repoInfo.owner,
            repo: repoInfo.repo,
            run_id: parseInt(runId),
        });
    });

    logger.success(`Workflow #${runId} dicancel.`);
};

module.exports = {
    status,
    logs,
    rerun,
    cancel,
};