const fs = require("fs");
const path = require("path");

const ROOT = "./";

const STRUCTURE = {
    // Main Directories
    "Bin (CLI Entry)": { path: "bin" },
    "Source Code": { path: "src" },
    "Commands": { path: "src/commands" },
    "Core": { path: "src/core" },
    "Utils": { path: "src/utils" },

    // Config & Root Files
    "Package Config": { path: "package.json" },
    "Package Lock": { path: "package-lock.json" },
    "NEXO Config": { path: "nexo.config.js" },
    "Git Ignore": { path: ".gitignore" },
    "README": { path: "README.md" },
    "License": { path: "LICENSE" },
    "Env": { path: ".env" },
    "ESLint Config": { path: ".eslintrc.js" },
    "Jest Config": { path: "jest.config.js" },
    "NPM Ignore": { path: ".npmignore" },

    // Documentation
    "Documentation": { path: "docs" },
    "Changelog": { path: "CHANGELOG.md" },
    "Contributing Guide": { path: "CONTRIBUTING.md" },

    // Tests
    "Tests Directory": { path: "tests" },
    "Test Commands": { path: "tests/commands" },
    "Test Core": { path: "tests/core" },
    "Test Fixtures": { path: "tests/fixtures" },

    // Additional
    "Scripts": { path: "scripts" },
    "Templates": { path: "templates" },
    "Cache Directory": { path: ".nexo-cache" },
};

const IGNORE = /node_modules|\.git|vendor|\.idea|\.vscode|\.DS_Store|Thumbs\.db|dist|coverage|\.nyc_output/;

/**
 * Membaca konten file dengan aman. Melewati file binary dan yang terlalu besar.
 * @param {string} filePath - Jalur absolut ke file.
 * @returns {string}
 */
function readFileContent(filePath) {
    const BINARY_EXTENSIONS = /\.(jpg|jpeg|png|gif|ico|svg|woff|woff2|ttf|eot|otf|mp3|mp4|webm|pdf|zip|tar|gz|rar|exe|dll|so|dylib|lock|map)$/i;

    if (BINARY_EXTENSIONS.test(filePath)) {
        return "[Konten dilewati - file binary]";
    }

    try {
        const stats = fs.statSync(filePath);
        // Lewati jika file lebih besar dari 1MB
        if (stats.size > 1024 * 1024) {
            return "[Konten dilewati - file terlalu besar]";
        }
        return fs.readFileSync(filePath, "utf8");
    } catch (error) {
        return `[Gagal membaca file: ${error.message}]`;
    }
}

/**
 * Mendapatkan bahasa pemrograman berdasarkan ekstensi file
 * @param {string} filePath 
 * @returns {string}
 */
function getFileLanguage(filePath) {
    const ext = path.extname(filePath).toLowerCase();
    const languageMap = {
        '.js': 'javascript',
        '.mjs': 'javascript',
        '.cjs': 'javascript',
        '.json': 'json',
        '.md': 'markdown',
        '.txt': 'text',
        '.yml': 'yaml',
        '.yaml': 'yaml',
        '.env': 'env',
        '.sh': 'bash',
        '.bat': 'batch',
        '.ps1': 'powershell',
        '.css': 'css',
        '.scss': 'scss',
        '.html': 'html',
        '.xml': 'xml',
        '.gitignore': 'gitignore',
        '.editorconfig': 'editorconfig',
        '.eslintrc': 'json',
        '.prettierrc': 'json',
    };

    return languageMap[ext] || 'unknown';
}

/**
 * Fungsi rekursif untuk memindai direktori dan membangun struktur pohon.
 * @param {string} dirPath - Jalur absolut ke direktori yang akan dipindai.
 * @returns {Array} - Array berisi objek file dan direktori.
 */
function scanDirectoryRecursive(dirPath) {
    const results = [];

    try {
        const items = fs.readdirSync(dirPath);

        for (const item of items) {
            const fullPath = path.join(dirPath, item);
            const relativePath = path.relative(ROOT, fullPath).replace(/\\/g, "/");

            // Lewati item yang cocok dengan regex IGNORE
            if (IGNORE.test(relativePath)) {
                continue;
            }

            try {
                const stats = fs.lstatSync(fullPath);

                if (stats.isDirectory()) {
                    results.push({
                        name: item,
                        type: "directory",
                        path: relativePath,
                        size: null,
                        children: scanDirectoryRecursive(fullPath),
                        total_files: null,
                        total_size: null
                    });
                } else {
                    results.push({
                        name: item,
                        type: "file",
                        path: relativePath,
                        extension: path.extname(item),
                        size: stats.size,
                        size_formatted: formatFileSize(stats.size),
                        created_at: stats.birthtime,
                        modified_at: stats.mtime,
                        content: readFileContent(fullPath)
                    });
                }
            } catch (itemError) {
                console.error(`⚠️  Error memproses ${relativePath}:`, itemError.message);
                results.push({
                    name: item,
                    type: "error",
                    path: relativePath,
                    error: itemError.message
                });
            }
        }
    } catch (error) {
        console.error(`❌ Error saat memindai direktori ${dirPath}:`, error.message);
    }

    return results;
}

/**
 * Format ukuran file ke format yang mudah dibaca
 * @param {number} bytes 
 * @returns {string}
 */
function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

/**
 * Memproses path yang didefinisikan dalam STRUCTURE.
 * @param {string} dirPath - Jalur relatif dari ROOT.
 * @param {string} name - Nama kunci dari STRUCTURE.
 * @returns {object|null}
 */
function processDirectory(dirPath, name) {
    const fullPath = path.join(ROOT, dirPath);

    if (!fs.existsSync(fullPath)) {
        console.log(`⚠️  Dilewati (tidak ditemukan): ${name} di ${dirPath}`);
        return {
            name: name,
            type: "not_found",
            path: dirPath,
            message: `Direktori atau file tidak ditemukan: ${dirPath}`
        };
    }

    try {
        const stats = fs.lstatSync(fullPath);

        if (stats.isFile()) {
            return {
                name: name,
                type: "file",
                path: dirPath,
                size: stats.size,
                size_formatted: formatFileSize(stats.size),
                modified_at: stats.mtime,
                content: readFileContent(fullPath)
            };
        }

        if (stats.isDirectory()) {
            console.log(`🔍 Memindai direktori: ${dirPath}...`);
            const children = scanDirectoryRecursive(fullPath);

            // Hitung total files dan size
            let totalFiles = 0;
            let totalSize = 0;

            const countStats = (items) => {
                for (const item of items) {
                    if (item.type === 'file') {
                        totalFiles++;
                        totalSize += item.size || 0;
                    } else if (item.type === 'directory' && item.children) {
                        countStats(item.children);
                    }
                }
            };

            countStats(children);

            return {
                name: name,
                type: "directory",
                path: dirPath,
                children: children,
                total_files: totalFiles,
                total_size: formatFileSize(totalSize)
            };
        }
    } catch (error) {
        console.error(`❌ Error memproses ${name}:`, error.message);
        return {
            name: name,
            type: "error",
            path: dirPath,
            error: error.message
        };
    }

    return null;
}

/**
 * Generate ringkasan proyek
 * @param {object} structure 
 * @returns {object}
 */
function generateSummary(structure) {
    let totalFiles = 0;
    let totalDirectories = 0;
    let totalSize = 0;

    const countItems = (obj) => {
        if (!obj) return;

        for (const [key, value] of Object.entries(obj)) {
            if (value.type === 'file') {
                totalFiles++;
                totalSize += (value.size || 0);
            } else if (value.type === 'directory' && value.children) {
                totalDirectories++;
                const countRecursive = (items) => {
                    for (const item of items) {
                        if (item.type === 'file') {
                            totalFiles++;
                            totalSize += (item.size || 0);
                        } else if (item.type === 'directory' && item.children) {
                            totalDirectories++;
                            countRecursive(item.children);
                        }
                    }
                };
                countRecursive(value.children);
            }
        }
    };

    countItems(structure);

    return {
        total_files: totalFiles,
        total_directories: totalDirectories,
        total_size: formatFileSize(totalSize),
        total_size_bytes: totalSize,
        scan_time: new Date().toISOString()
    };
}

// --- Eksekusi Utama ---
console.log("🚀 NEXO CLI - Project Structure Scanner");
console.log("========================================");
console.log(`📂 Root: ${path.resolve(ROOT)}\n`);

const output = {
    project: {
        name: "NEXO CLI",
        version: "1.0.0",
        description: "GitHub Automation CLI - 'Connect, automate, deploy'",
        author: "Akmal Raditya Wijaya",
        company: "Hexaverse Technology",
        repository: "https://github.com/hexaverse/nexo",
        type: "command-line-tool",
        runtime: "Node.js 18+",
        language: "JavaScript"
    },
    generated_at: new Date().toISOString(),
    root_path: path.resolve(ROOT),
    scanner: {
        name: "nexo-structure-scanner",
        version: "1.0.0"
    },
    structure: {}
};

console.log("📊 Mulai memindai struktur proyek NEXO...\n");

let processedCount = 0;
let skippedCount = 0;
const totalItems = Object.keys(STRUCTURE).length;

for (const [key, config] of Object.entries(STRUCTURE)) {
    const result = processDirectory(config.path, key);
    if (result) {
        output.structure[key] = result;
        processedCount++;
        if (result.type === 'not_found') {
            skippedCount++;
        }
    } else {
        skippedCount++;
    }
    console.log(`✅ Selesai: ${key}`);
}

// Tambahkan ringkasan
output.summary = generateSummary(output.structure);

// Info tambahan
output.metadata = {
    scan_duration_ms: null, // Bisa ditambahkan timer
    ignored_patterns: [
        "node_modules",
        ".git",
        "vendor",
        ".idea",
        ".vscode",
        ".DS_Store",
        "Thumbs.db",
        "dist",
        "coverage",
        ".nyc_output"
    ],
    included_items: processedCount,
    skipped_items: skippedCount,
    total_defined_items: totalItems
};

// Simpan hasil ke file JSON
const outputFile = "nexo-structure.json";
fs.writeFileSync(outputFile, JSON.stringify(output, null, 2), "utf8");

console.log(`\n🎉 Selesai! Struktur lengkap proyek NEXO CLI telah disimpan ke: ${outputFile}`);
console.log("\n📁 Items yang ditemukan:");
Object.entries(output.structure).forEach(([key, value]) => {
    const icon = value.type === 'directory' ? '📁' :
        value.type === 'file' ? '📄' :
            value.type === 'not_found' ? '❓' : '⚠️';

    let info = '';
    if (value.type === 'directory' && value.total_files) {
        info = ` (${value.total_files} files, ${value.total_size})`;
    } else if (value.type === 'file' && value.size_formatted) {
        info = ` (${value.size_formatted})`;
    }

    console.log(`   ${icon} ${key}${info}`);
});

console.log("\n📊 Ringkasan Proyek:");
console.log(`   • Total Files: ${output.summary.total_files}`);
console.log(`   • Total Directories: ${output.summary.total_directories}`);
console.log(`   • Total Size: ${output.summary.total_size}`);
console.log(`   • Items Defined: ${totalItems}`);
console.log(`   • Items Found: ${processedCount - skippedCount}`);

console.log("\n✨ Terima kasih telah menggunakan NEXO Structure Scanner!");
console.log("   Hexaverse Technology - 'From Earth to Orbit, Code with Hexaverse.'\n");