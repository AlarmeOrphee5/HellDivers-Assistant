const cron = require('node-cron');

function planifierMessage(heureCron, SP, actions, creerLogs) {
    const scheduleMap = {
        1: actions.assignments,
        2: actions.dispatches,
        3: actions.mapConflit,
    };
    if (scheduleMap[SP]) {
        // Pas de async dans le callback cron - on lance et on oublie avec catch explicite
        cron.schedule(heureCron, () => {
            // Exécution complètement isolée - aucune promesse ne s'échappe
            const p = scheduleMap[SP]();
            if (p && typeof p.catch === 'function') {
                p.catch(err => {
                    try { creerLogs(`Cron job error (SP${SP}): ${err.message}`); } catch (_) {}
                });
            }
        });
    } else { 
        creerLogs('Planification non résolue pour '+SP);
    }
}

module.exports = { planifierMessage };