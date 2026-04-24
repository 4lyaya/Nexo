module.exports = {
    // GitHub API configuration
    github: {
        apiVersion: '2022-11-28',
        baseUrl: 'https://api.github.com',
    },

    // Cache configuration
    cache: {
        enabled: true,
        ttl: 300, // 5 menit
    },

    // Parallel execution
    parallel: {
        clone: 5,
        batch: 3,
    },

    // Display
    display: {
        limit: 30,
        color: true,
        compact: false,
    },

    // Default values
    defaults: {
        baseBranch: 'main',
        mergeMethod: 'merge',
    },
};