const axios = require("axios");

const OPEN_CLOUD_KEY  = "HI2TRLsRjE2kgUVsuaH+MumgeRcYc7vD4bF/QIhG/bjHEMoVZXlKaGJHY2lPaUpTVXpJMU5pSXNJbXRwWkNJNkluTnBaeTB5TURJeExUQTNMVEV6VkRFNE9qVXhPalE1V2lJc0luUjVjQ0k2SWtwWFZDSjkuZXlKaGRXUWlPaUpTYjJKc2IzaEpiblJsY201aGJDSXNJbWx6Y3lJNklrTnNiM1ZrUVhWMGFHVnVkR2xqWVhScGIyNVRaWEoyYVdObElpd2lZbUZ6WlVGd2FVdGxlU0k2SWtoSk1sUlNUSE5TYWtVeWEyZFZWbk4xWVVnclRYVnRaMlZTWTFsak4zWkVOR0pHTDFGSmFFY3ZZbXBJUlUxdlZpSXNJbTkzYm1WeVNXUWlPaUl4TmpBMU16QTJPRGczSWl3aVpYaHdJam94TnpjME1qRTNNVEE1TENKcFlYUWlPakUzTnpReU1UTTFNRGtzSW01aVppSTZNVGMzTkRJeE16VXdPWDAuUDdKckk1dlNSNkJEUmUtZHI5V0FzWEVqSjY1ckxia3ZWRDg1VExsVXBfaFJhOW54WURHWDBQWkx4ZGZyQ1JxMXJmekFmWmswenYtOU1DMlRDYUNnUXlZRGRCM1JsVU94VTloSDJWcWxCdEhkSUYwUnNZVy1rblRFYmIyYWNEUmpjajJSa2w4WWFiZXZHYXJzNWFURXl2MXNSajI5SU54Tmhac1Y0WnYzSm9SbF9CLUVpeDZmeTRrTEcyaFdPQk51bi1tYTJkQ0kxcHBqUEpuaXlfRVItVjJ3QVYzUTRDR3NwYnVwb1hnYkpSOVQ4S1dlRmN3LXctYWxJT25NY0N5UkNvMFFuZlc5MVh1RjQwdTN1dV92TmEyb1l2SllXU1Y1X19HVnpnQ1U2clNhbndkT0Z2T1dmaV9LMUx5Z3E2SXZNQWttS2tzMVFGb251RWRJZ052MU5n";
const UNIVERSE_ID     = "9644634846";
const DISCORD_WEBHOOK = "https://discord.com/api/webhooks/1485368824210526399/zGWAB2qqCZt4fKLa7UGOiJlDTjLWvB67HK6QzR_PdYUX2sEGMQFakQD42Y5ehY-d2rw_";
const BLOXLINK_KEY    = "7ad22cd1-ba37-4e0c-826c-0ab67fb201af";
const DATASTORE_NAME  = "PendingNotifications";

const BASE = `https://apis.roblox.com/datastores/v1/universes/${UNIVERSE_ID}/standard-datastores`;

async function listKeys() {
    const res = await axios.get(`${BASE}/datastore/entries`, {
        headers: { "x-api-key": OPEN_CLOUD_KEY },
        params: { datastoreName: DATASTORE_NAME, limit: 100 }
    });
    return res.data.keys || [];
}

async function getEntry(key) {
    const res = await axios.get(`${BASE}/datastore/entries/entry`, {
        headers: { "x-api-key": OPEN_CLOUD_KEY },
        params: { datastoreName: DATASTORE_NAME, entryKey: key },
        transformResponse: (data) => data  // prevent axios auto-parsing
    });
    console.log(`[getEntry] Raw response for ${key}:`, res.data);
    try {
        const outer = JSON.parse(res.data);
        // Roblox wraps the value in another JSON string
        if (typeof outer === "string") return JSON.parse(outer);
        return outer;
    } catch (e) {
        console.error("Failed to parse entry:", e.message);
        return null;
    }
}

async function deleteEntry(key) {
    await axios.delete(`${BASE}/datastore/entries/entry`, {
        headers: { "x-api-key": OPEN_CLOUD_KEY },
        params: { datastoreName: DATASTORE_NAME, entryKey: key }
    });
}

async function getDiscordId(userId) {
    try {
        const res = await axios.get(
            `https://api.blox.link/v4/public/roblox-to-discord/${userId}`,
            { headers: { Authorization: BLOXLINK_KEY } }
        );
        return res.data?.discordIDs?.[0] || null;
    } catch { return null; }
}

async function sendPing(userId, ownerName, plantType) {
    const discordId = await getDiscordId(userId);
    const message = discordId
        ? `<@${discordId}> 🌱 Your **${plantType}** is ready to harvest!`
        : `🌱 **${ownerName}'s ${plantType}** is ready to harvest!`;
    await axios.post(DISCORD_WEBHOOK, { content: message });
    console.log(`Pinged for ${ownerName} (${plantType})`);
}

async function poll() {
    console.log("Polling...");
    try {
        const keys = await listKeys();
        const now = Math.floor(Date.now() / 1000);
        for (const { key } of keys) {
            try {
                const entry = await getEntry(key);
                if (!entry) continue;
                console.log(`[poll] Entry for ${key}:`, entry);
                if (entry.sent) continue;
                if (entry.readyAt > now) {
                    console.log(`[poll] Not ready yet, readyAt=${entry.readyAt} now=${now}`);
                    continue;
                }
                await sendPing(entry.userId, entry.ownerName, entry.plantType);
                await deleteEntry(key);
            } catch (e) {
                console.error(`Error processing ${key}:`, e.message);
            }
        }
    } catch (e) {
        console.log("Poll error (will retry):", e.response?.data?.message || e.message);
    }
}

poll();
setInterval(poll, 60_000);