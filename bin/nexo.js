#!/usr/bin/env node

const chalk = require('chalk');
const figlet = require('figlet');
const gradient = require('gradient-string');
const readline = require('readline');
const { version } = require('../package.json');

// Import semua command handlers
const authCommands = require('../src/commands/auth');
const repoCommands = require('../src/commands/repo');
const prCommands = require('../src/commands/pr');
const issueCommands = require('../src/commands/issue');
const batchCommands = require('../src/commands/batch');
const ciCommands = require('../src/commands/ci');
const configCommands = require('../src/commands/config');
const infoCommands = require('../src/commands/info');

// History untuk arrow up/down
const history = [];
let historyIndex = -1;

// Display banner
const displayBanner = () => {
    console.clear();

    try {
        const bannerText = figlet.textSync('NEXO', {
            font: 'ANSI Shadow',
            horizontalLayout: 'default',
            verticalLayout: 'default',
            width: 80,
            whitespaceBreak: true
        });
        console.log(gradient(['#06B6D4', '#8B5CF6'])(bannerText));
    } catch (e) {
        console.log(chalk.cyan.bold('⚡ NEXO - GitHub Automation CLI'));
    }

    console.log(chalk.dim('  "Connect, automate, deploy" - Hexaverse Technology'));
    console.log(chalk.dim(`  v${version} | github.com/hexaverse/nexo | Akmal Raditya Wijaya`));
    console.log();
    console.log(chalk.cyan('  Ketik "help" untuk daftar perintah, "exit" untuk keluar'));
    console.log(chalk.dim('  ─────────────────────────────────────────────────────────────'));
    console.log();
};

// Parser perintah sederhana
const parseCommand = (input) => {
    const parts = input.trim().split(/\s+/);
    if (parts.length === 0) return { command: '', subcommand: '', args: [] };

    const command = parts[0].toLowerCase();
    const subcommand = parts[1] ? parts[1].toLowerCase() : '';
    const args = parts.slice(2);

    return { command, subcommand, args };
};

// Eksekusi perintah
const executeCommand = async (input) => {
    const { command, subcommand, args } = parseCommand(input);

    if (!command) return;

    // Simpan ke history
    if (input.trim()) {
        history.push(input.trim());
        historyIndex = history.length;
    }

    try {
        switch (command) {
            // === EXIT ===
            case 'exit':
            case 'quit':
            case 'q':
                console.log(chalk.dim('\n  Sampai jumpa! 👋\n'));
                process.exit(0);
                break;

            // === HELP ===
            case 'help':
            case 'h':
            case '?':
                showHelp(subcommand);
                break;

            // === CLEAR ===
            case 'clear':
            case 'cls':
                displayBanner();
                break;

            // === AUTH ===
            case 'auth':
                await handleAuth(subcommand, args);
                break;
            case 'login':
                await authCommands.login({ interactive: true });
                break;
            case 'logout':
                await authCommands.logout();
                break;
            case 'whoami':
                await authCommands.whoami();
                break;

            // === REPO ===
            case 'repo':
                await handleRepo(subcommand, args);
                break;
            case 'clone-all':
                await repoCommands.cloneAll({ dir: args[0] });
                break;

            // === PR ===
            case 'pr':
                await handlePR(subcommand, args);
                break;

            // === ISSUE ===
            case 'issue':
                await handleIssue(subcommand, args);
                break;

            // === CI ===
            case 'ci':
                await handleCI(subcommand, args);
                break;

            // === BATCH ===
            case 'batch':
                await handleBatch(subcommand, args);
                break;

            // === CONFIG ===
            case 'config':
                await handleConfig(subcommand, args);
                break;

            // === INFO & DOCTOR ===
            case 'info':
                await infoCommands.info();
                break;
            case 'doctor':
                await infoCommands.doctor();
                break;

            // === DEFAULT ===
            default:
                console.log(chalk.red(`  ✖ Perintah tidak dikenal: "${command}"`));
                console.log(chalk.dim('  Ketik "help" untuk melihat daftar perintah'));
        }
    } catch (error) {
        console.log(chalk.red(`  ✖ Error: ${error.message}`));
        if (process.env.DEBUG) {
            console.error(error);
        }
    }
};

// === HANDLER UNTUK MASING-MASING GRUP COMMAND ===

const handleAuth = async (subcommand, args) => {
    switch (subcommand) {
        case 'login':
            await authCommands.login({ interactive: true });
            break;
        case 'logout':
            await authCommands.logout();
            break;
        case 'status':
            authCommands.status();
            break;
        case 'whoami':
            await authCommands.whoami();
            break;
        default:
            console.log(chalk.yellow('  Penggunaan: auth <login|logout|status|whoami>'));
    }
};

const handleRepo = async (subcommand, args) => {
    switch (subcommand) {
        case 'list':
        case 'ls':
            await repoCommands.list({ limit: 20 });
            break;
        case 'create':
        case 'new':
            if (args[0]) {
                await repoCommands.create(args[0], {
                    description: args[1],
                    private: args.includes('--private')
                });
            } else {
                console.log(chalk.yellow('  Penggunaan: repo create <nama> [deskripsi] [--private]'));
            }
            break;
        case 'info':
            await repoCommands.info(args[0]);
            break;
        case 'search':
        case 'cari':
            if (args[0]) {
                await repoCommands.search(args[0], { limit: 10 });
            } else {
                console.log(chalk.yellow('  Penggunaan: repo search <query>'));
            }
            break;
        case 'clone-all':
            await repoCommands.cloneAll({ dir: args[0] });
            break;
        case 'delete':
        case 'rm':
            if (args[0]) {
                await repoCommands.delete(args[0], { force: args.includes('--force') || args.includes('-f') });
            } else {
                console.log(chalk.yellow('  Penggunaan: repo delete <nama> [--force]'));
            }
            break;
        case 'fork':
            if (args[0]) {
                await repoCommands.fork(args[0]);
            } else {
                console.log(chalk.yellow('  Penggunaan: repo fork <owner/repo>'));
            }
            break;
        default:
            console.log(chalk.yellow('  Penggunaan: repo <list|create|info|search|clone-all|delete|fork>'));
            console.log(chalk.dim('  Contoh: repo list, repo create my-app, repo search laravel'));
    }
};

const handlePR = async (subcommand, args) => {
    switch (subcommand) {
        case 'list':
        case 'ls':
            await prCommands.list({ state: 'open' });
            break;
        case 'view':
        case 'lihat':
            if (args[0]) {
                await prCommands.view(args[0]);
            } else {
                console.log(chalk.yellow('  Penggunaan: pr view <nomor>'));
            }
            break;
        case 'create':
        case 'buat':
            await prCommands.create({ interactive: true });
            break;
        case 'merge':
            if (args[0]) {
                await prCommands.merge(args[0], { method: 'merge' });
            } else {
                console.log(chalk.yellow('  Penggunaan: pr merge <nomor>'));
            }
            break;
        case 'close':
            if (args[0]) {
                await prCommands.close(args[0]);
            } else {
                console.log(chalk.yellow('  Penggunaan: pr close <nomor>'));
            }
            break;
        default:
            console.log(chalk.yellow('  Penggunaan: pr <list|view|create|merge|close>'));
            console.log(chalk.dim('  Contoh: pr list, pr view 42, pr merge 42'));
    }
};

const handleIssue = async (subcommand, args) => {
    switch (subcommand) {
        case 'list':
        case 'ls':
            await issueCommands.list({ state: 'open' });
            break;
        case 'create':
        case 'buat':
            await issueCommands.create({ interactive: true });
            break;
        case 'close':
            if (args[0]) {
                await issueCommands.close(args[0]);
            } else {
                console.log(chalk.yellow('  Penggunaan: issue close <nomor>'));
            }
            break;
        default:
            console.log(chalk.yellow('  Penggunaan: issue <list|create|close>'));
            console.log(chalk.dim('  Contoh: issue list, issue create, issue close 15'));
    }
};

const handleCI = async (subcommand, args) => {
    switch (subcommand) {
        case 'status':
            await ciCommands.status({});
            break;
        case 'logs':
        case 'log':
            if (args[0]) {
                await ciCommands.logs({ id: args[0] });
            } else {
                console.log(chalk.yellow('  Penggunaan: ci logs <run-id>'));
            }
            break;
        case 'rerun':
            if (args[0]) {
                await ciCommands.rerun({ id: args[0] });
            } else {
                console.log(chalk.yellow('  Penggunaan: ci rerun <run-id>'));
            }
            break;
        case 'cancel':
            if (args[0]) {
                await ciCommands.cancel({ id: args[0] });
            } else {
                console.log(chalk.yellow('  Penggunaan: ci cancel <run-id>'));
            }
            break;
        default:
            console.log(chalk.yellow('  Penggunaan: ci <status|logs|rerun|cancel>'));
            console.log(chalk.dim('  Contoh: ci status, ci logs 123456'));
    }
};

const handleBatch = async (subcommand, args) => {
    switch (subcommand) {
        case 'run':
            if (args.length > 0) {
                const cmd = args.join(' ');
                await batchCommands.run(cmd, { dir: '.' });
            } else {
                console.log(chalk.yellow('  Penggunaan: batch run <perintah>'));
            }
            break;
        case 'update':
            await batchCommands.update({ dir: '.' });
            break;
        case 'prune':
            await batchCommands.prune({ dir: '.', dryRun: args.includes('--dry-run') });
            break;
        default:
            console.log(chalk.yellow('  Penggunaan: batch <run|update|prune>'));
            console.log(chalk.dim('  Contoh: batch run "git status", batch update, batch prune --dry-run'));
    }
};

const handleConfig = async (subcommand, args) => {
    switch (subcommand) {
        case 'get':
            if (args[0]) {
                configCommands.get(args[0]);
            } else {
                console.log(chalk.yellow('  Penggunaan: config get <key>'));
            }
            break;
        case 'set':
            if (args[0] && args[1]) {
                configCommands.set(args[0], args[1]);
            } else {
                console.log(chalk.yellow('  Penggunaan: config set <key> <value>'));
            }
            break;
        case 'list':
        case 'ls':
            configCommands.list();
            break;
        case 'reset':
            configCommands.reset();
            break;
        default:
            console.log(chalk.yellow('  Penggunaan: config <get|set|list|reset>'));
            console.log(chalk.dim('  Contoh: config list, config set parallelLimit 10'));
    }
};

// === TAMPILAN HELP ===
const showHelp = (topic) => {
    console.log();
    console.log(chalk.cyan.bold('  📚 NEXO - Daftar Perintah'));
    console.log(chalk.dim('  ─────────────────────────────────────────────────────────────'));
    console.log();
    console.log(chalk.yellow('  🔐 Autentikasi:'));
    console.log('    login              - Login ke GitHub (interaktif)');
    console.log('    logout             - Logout dari GitHub');
    console.log('    whoami             - Lihat user yang sedang login');
    console.log('    auth status        - Cek status autentikasi');
    console.log();
    console.log(chalk.yellow('  📦 Repository:'));
    console.log('    repo list          - List semua repository');
    console.log('    repo create <nama> - Buat repository baru');
    console.log('    repo info [nama]   - Lihat detail repository');
    console.log('    repo search <q>    - Cari repository');
    console.log('    repo clone-all     - Clone semua repository');
    console.log('    repo delete <nama> - Hapus repository');
    console.log('    repo fork <repo>   - Fork repository');
    console.log();
    console.log(chalk.yellow('  🔄 Pull Request:'));
    console.log('    pr list            - List semua PR');
    console.log('    pr view <nomor>    - Lihat detail PR');
    console.log('    pr create          - Buat PR baru');
    console.log('    pr merge <nomor>   - Merge PR');
    console.log('    pr close <nomor>   - Tutup PR');
    console.log();
    console.log(chalk.yellow('  🐛 Issue:'));
    console.log('    issue list         - List semua issue');
    console.log('    issue create       - Buat issue baru');
    console.log('    issue close <no>   - Tutup issue');
    console.log();
    console.log(chalk.yellow('  ⚙️ CI/CD:'));
    console.log('    ci status          - Lihat status workflow');
    console.log('    ci logs <id>       - Lihat log workflow');
    console.log('    ci rerun <id>      - Rerun workflow');
    console.log('    ci cancel <id>     - Cancel workflow');
    console.log();
    console.log(chalk.yellow('  🔄 Batch:'));
    console.log('    batch run <cmd>    - Jalankan perintah di semua repo');
    console.log('    batch update       - Pull update semua repo');
    console.log('    batch prune        - Hapus branch merged');
    console.log();
    console.log(chalk.yellow('  ⚙️ Konfigurasi:'));
    console.log('    config list        - Lihat semua konfigurasi');
    console.log('    config get <key>   - Lihat nilai konfigurasi');
    console.log('    config set <k> <v> - Atur nilai konfigurasi');
    console.log();
    console.log(chalk.yellow('  ℹ️ Lainnya:'));
    console.log('    info               - Info sistem & environment');
    console.log('    doctor             - Cek kesehatan sistem');
    console.log('    clear/cls          - Bersihkan layar');
    console.log('    help               - Tampilkan bantuan ini');
    console.log('    exit/quit/q        - Keluar dari NEXO');
    console.log();
    console.log(chalk.dim('  Tips: Gunakan Arrow Up/Down untuk navigasi history perintah'));
    console.log();
};

// === MAIN INTERACTIVE LOOP ===
const main = () => {
    displayBanner();

    const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout,
        prompt: chalk.cyan('  nexo › '),
        historySize: 100,
    });

    rl.prompt();

    rl.on('line', async (line) => {
        const input = line.trim();

        if (input) {
            await executeCommand(input);
        }

        console.log(); // Spacing
        rl.prompt();
    });

    rl.on('close', () => {
        console.log(chalk.dim('\n  Sampai jumpa! 👋\n'));
        process.exit(0);
    });

    // Handle Ctrl+C
    rl.on('SIGINT', () => {
        console.log(chalk.dim('\n\n  Ketik "exit" untuk keluar, atau tekan Ctrl+C lagi'));
        rl.prompt();
    });

    // Handle Ctrl+C kedua kali
    let sigintCount = 0;
    process.on('SIGINT', () => {
        sigintCount++;
        if (sigintCount >= 2) {
            console.log(chalk.dim('\n  Sampai jumpa! 👋\n'));
            process.exit(0);
        }
        setTimeout(() => { sigintCount = 0; }, 2000);
    });
};

// === ARROW KEY HANDLING ===
readline.emitKeypressEvents(process.stdin);
if (process.stdin.isTTY) {
    process.stdin.setRawMode(true);
}

process.stdin.on('keypress', (str, key) => {
    // Hanya handle arrow keys
    if (key.name === 'up') {
        if (history.length > 0) {
            if (historyIndex > 0) {
                historyIndex--;
            }
            // Clear current line dan tampilkan history
            process.stdout.write('\r\x1b[K');
            process.stdout.write(chalk.cyan('  nexo › ') + history[historyIndex]);
        }
    }

    if (key.name === 'down') {
        if (historyIndex < history.length - 1) {
            historyIndex++;
            process.stdout.write('\r\x1b[K');
            process.stdout.write(chalk.cyan('  nexo › ') + history[historyIndex]);
        } else {
            historyIndex = history.length;
            process.stdout.write('\r\x1b[K');
            process.stdout.write(chalk.cyan('  nexo › '));
        }
    }

    // ESC untuk clear line
    if (key.name === 'escape') {
        process.stdout.write('\r\x1b[K');
        process.stdout.write(chalk.cyan('  nexo › '));
    }
});

// Jalankan!
main();