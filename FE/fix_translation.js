const fs = require('fs');
const translate = require('translate-google');

(async () => {
    try {
        const en = JSON.parse(fs.readFileSync('public/i18n/en.json', 'utf8'));
        const es = JSON.parse(fs.readFileSync('public/i18n/es.json', 'utf8'));

        if (!es.CARD_TEXT) es.CARD_TEXT = {};

        const cards = en.CARD_TEXT;
        const cardKeys = Object.keys(cards);

        // Batch in groups of 5 cards to avoid API length limits
        const BATCH_SIZE = 5;
        for (let i = 0; i < cardKeys.length; i += BATCH_SIZE) {
            const batchKeys = cardKeys.slice(i, i + BATCH_SIZE);
            const batchObj = {};
            
            for (const key of batchKeys) {
                batchObj[key] = cards[key];
            }
            
            console.log(`Translating batch ${i} to ${i + batchKeys.length} of ${cardKeys.length}`);
            
            // Retry loop
            let retries = 3;
            let success = false;
            while(retries > 0 && !success) {
                try {
                    const res = await translate(batchObj, {to: 'es'});
                    
                    for (const key of batchKeys) {
                        es.CARD_TEXT[key] = res[key];
                    }
                    success = true;
                } catch (e) {
                    console.error('Error translating batch, retrying...', e.message);
                    retries--;
                    await new Promise(r => setTimeout(r, 4000));
                }
            }
            
            if (!success) {
                console.error("Failed to translate batch even after retries, stopping...");
                process.exit(1);
            }
            
            await new Promise(r => setTimeout(r, 1000)); // wait 1 sec between requests
            fs.writeFileSync('public/i18n/es.json', JSON.stringify(es, null, 2));
        }

        console.log('Done successfully!');
    } catch(e) {
        console.error(e);
    }
})();
