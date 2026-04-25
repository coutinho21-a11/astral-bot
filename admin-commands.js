const fs = require('fs');
const path = require('path');

const serversPath = path.join(__dirname, 'servers.json');

function loadServers() {
    return JSON.parse(fs.readFileSync(serversPath, 'utf8'));
}

function saveServers(data) {
    fs.writeFileSync(serversPath, JSON.stringify(data, null, 2));
}

function checkServerAccess(guildId) {
    const servers = loadServers();
    if (servers.pro.includes(guildId)) return { access: true, plan: 'Pro' };
    if (servers.premium.includes(guildId)) return { access: true, plan: 'Premium' };
    if (servers.basic.includes(guildId)) return { access: true, plan: 'Basique' };
    if (servers.trial.includes(guildId)) return { access: true, plan: 'Essai' };
    return { access: false, plan: null };
}

function addServer(guildId, plan) {
    const servers = loadServers();
    Object.keys(servers).forEach(key => {
        servers[key] = servers[key].filter(id => id !== guildId);
    });
    if (servers[plan]) servers[plan].push(guildId);
    saveServers(servers);
    return servers;
}

function removeServer(guildId) {
    const servers = loadServers();
    Object.keys(servers).forEach(key => {
        servers[key] = servers[key].filter(id => id !== guildId);
    });
    saveServers(servers);
    return servers;
}

function listServers() {
    return loadServers();
}

module.exports = { checkServerAccess, addServer, removeServer, listServers };