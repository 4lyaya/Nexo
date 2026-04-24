const chalk = require('chalk');

const logger = {
    success: (msg) => console.log(chalk.green('✅'), msg),
    error: (msg) => {
        console.error(chalk.red('❌'), msg);
        if (process.env.DEBUG) {
            console.error(chalk.dim(msg.stack || ''));
        }
    },
    warn: (msg) => console.warn(chalk.yellow('⚠️'), msg),
    info: (msg) => console.log(chalk.blue('ℹ️'), msg),
    dim: (msg) => console.log(chalk.dim(msg)),
    title: (msg) => console.log(chalk.cyan.bold('\n' + msg)),
    table: (data) => {
        if (!data || data.length === 0) {
            console.log(chalk.dim('  Tidak ada data'));
            return;
        }
        const Table = require('cli-table3');
        const table = new Table({
            head: Object.keys(data[0]).map(k => chalk.cyan.bold(k)),
            style: { head: [], border: [] },
        });
        data.forEach(row => table.push(Object.values(row)));
        console.log(table.toString());
    },
};

module.exports = logger;