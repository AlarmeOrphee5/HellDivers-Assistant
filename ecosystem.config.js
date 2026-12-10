module.exports = {
    apps: [{
        name: 'helldivers-bot',
        script: 'index.js',
        
        // Node options pour RPi 3B+ (1GB RAM)
        node_args: '--max-old-space-size=512',
        
        // Redémarrage auto
        watch: false,
        max_memory_restart: '800M',
        restart_delay: 5000,
        
        // Logs
        log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
        out_file: './logs/pm2-out.log',
        error_file: './logs/pm2-error.log',
        merge_logs: true,
        
        // Environnement
        env: {
            NODE_ENV: 'production'
        },
        env_dev: {
            NODE_ENV: 'development'
        },
        
        // Instances (1 seul pour éviter conflits API)
        instances: 1,
        exec_mode: 'fork',
        
        // Graceful shutdown
        kill_timeout: 5000,
        listen_timeout: 10000,
        
        // Auto restart on crash
        autorestart: true,
        max_restarts: 10,
        min_uptime: '10s'
    }]
};