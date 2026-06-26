const fs = require('fs');
const translate = require('translate-google');

(async () => {
    try {
        const en = JSON.parse(fs.readFileSync('public/i18n/en.json', 'utf8'));
        const es = JSON.parse(fs.readFileSync('public/i18n/es.json', 'utf8'));

        if (!es.CARD_TEXT) es.CARD_TEXT = {};

        const cards = en.CARD_TEXT;
        const cardKeys = Object.keys(cards);

        let stringsToTranslate = [];
        let stringRefs = [];

        // First pass: gather strings
        for (let key of cardKeys) {
            // we already did xy1-1, xy1-2, xy1-97, we can skip them to save API requests, or just let it override
            // let's just translate all of them to make sure formatting is consistent.
            es.CARD_TEXT[key] = JSON.parse(JSON.stringify(cards[key]));
            const targetCard = es.CARD_TEXT[key];

            if (targetCard.ATTACKS) {
                targetCard.ATTACKS.forEach((attack, i) => {
                    if (attack.NAME && typeof attack.NAME === 'string') {
                        stringsToTranslate.push(attack.NAME);
                        stringRefs.push({obj: attack, prop: 'NAME'});
                    }
                    if (attack.TEXT && typeof attack.TEXT === 'string') {
                        stringsToTranslate.push(attack.TEXT);
                        stringRefs.push({obj: attack, prop: 'TEXT'});
                    }
                });
            }
            if (targetCard.ABILITIES) {
                targetCard.ABILITIES.forEach((ability, i) => {
                    if (ability.NAME && typeof ability.NAME === 'string') {
                        stringsToTranslate.push(ability.NAME);
                        stringRefs.push({obj: ability, prop: 'NAME'});
                    }
                    if (ability.TEXT && typeof ability.TEXT === 'string') {
                        stringsToTranslate.push(ability.TEXT);
                        stringRefs.push({obj: ability, prop: 'TEXT'});
                    }
                });
            }
            if (targetCard.RULES && Array.isArray(targetCard.RULES)) {
                targetCard.RULES.forEach((rule, i) => {
                    if (typeof rule === 'string') {
                        stringsToTranslate.push(rule);
                        stringRefs.push({obj: targetCard.RULES, prop: i});
                    }
                });
            }
        }

        console.log(`Need to translate ${stringsToTranslate.length} strings`);

        // Batch in groups of 40 to avoid API limits (some texts are long)
        const BATCH_SIZE = 40;
        for (let i = 0; i < stringsToTranslate.length; i += BATCH_SIZE) {
            const batch = stringsToTranslate.slice(i, i + BATCH_SIZE);
            const batchRefs = stringRefs.slice(i, i + BATCH_SIZE);
            
            console.log(`Translating batch ${i} to ${i + batch.length} of ${stringsToTranslate.length}`);
            
            // Retry loop
            let retries = 3;
            let success = false;
            while(retries > 0 && !success) {
                try {
                    const res = await translate(batch, {to: 'es'});
                    for (let j = 0; j < res.length; j++) {
                        const ref = batchRefs[j];
                        ref.obj[ref.prop] = res[j];
                    }
                    success = true;
                } catch (e) {
                    console.error('Error translating batch, retrying...', e.message);
                    retries--;
                    await new Promise(r => setTimeout(r, 3000));
                }
            }
            if (!success) {
                console.error("Failed to translate batch even after retries, stopping...");
                process.exit(1);
            }
            
            await new Promise(r => setTimeout(r, 1000));
        }

        fs.writeFileSync('public/i18n/es.json', JSON.stringify(es, null, 2));
        console.log('Done successfully!');
    } catch(e) {
        console.error(e);
    }
})();
