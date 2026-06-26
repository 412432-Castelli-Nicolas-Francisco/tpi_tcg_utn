const fs = require('fs');
const translate = require('translate-google');

(async () => {
    try {
        const en = JSON.parse(fs.readFileSync('public/i18n/en.json', 'utf8'));
        const es = JSON.parse(fs.readFileSync('public/i18n/es.json', 'utf8'));

        es.CARD_TEXT = {};

        const cards = en.CARD_TEXT;
        const cardKeys = Object.keys(cards);
        
        let totalStrings = 0;
        let translatedCount = 0;

        // First copy the structure
        for (let key of cardKeys) {
            es.CARD_TEXT[key] = JSON.parse(JSON.stringify(cards[key]));
        }
        
        // Count total strings to translate
        for (let key of cardKeys) {
            const card = es.CARD_TEXT[key];
            if (card.ATTACKS) {
                card.ATTACKS.forEach(a => {
                    if (a.NAME) totalStrings++;
                    if (a.TEXT) totalStrings++;
                });
            }
            if (card.ABILITIES) {
                card.ABILITIES.forEach(a => {
                    if (a.NAME) totalStrings++;
                    if (a.TEXT) totalStrings++;
                });
            }
            if (card.RULES) {
                card.RULES.forEach(r => totalStrings++);
            }
        }
        
        console.log(`Need to translate ${totalStrings} strings individually...`);
        
        // Helper to translate safely
        async function safeTranslate(text) {
            if (!text || typeof text !== 'string') return text;
            let retries = 3;
            while(retries > 0) {
                try {
                    const res = await translate(text, {to: 'es'});
                    return res;
                } catch (e) {
                    retries--;
                    await new Promise(r => setTimeout(r, 2000));
                }
            }
            console.log(`Failed to translate: ${text}`);
            return text; // fallback to english
        }

        const queue = [];
        for (let key of cardKeys) {
            const card = es.CARD_TEXT[key];
            if (card.ATTACKS) {
                card.ATTACKS.forEach(a => {
                    if (a.NAME) queue.push(async () => { a.NAME = await safeTranslate(a.NAME); });
                    if (a.TEXT) queue.push(async () => { a.TEXT = await safeTranslate(a.TEXT); });
                });
            }
            if (card.ABILITIES) {
                card.ABILITIES.forEach(a => {
                    if (a.NAME) queue.push(async () => { a.NAME = await safeTranslate(a.NAME); });
                    if (a.TEXT) queue.push(async () => { a.TEXT = await safeTranslate(a.TEXT); });
                });
            }
            if (card.RULES) {
                card.RULES.forEach((r, i) => {
                    queue.push(async () => { card.RULES[i] = await safeTranslate(r); });
                });
            }
        }
        
        // Run with concurrency of 5
        let index = 0;
        async function worker() {
            while (index < queue.length) {
                const task = queue[index++];
                if (index % 50 === 0) console.log(`Progress: ${index}/${queue.length}`);
                await task();
                await new Promise(r => setTimeout(r, 200)); // sleep to avoid rate limits
            }
        }
        
        const workers = Array(5).fill(0).map(() => worker());
        await Promise.all(workers);

        fs.writeFileSync('public/i18n/es.json', JSON.stringify(es, null, 2));
        console.log('Done successfully!');
    } catch(e) {
        console.error(e);
    }
})();
