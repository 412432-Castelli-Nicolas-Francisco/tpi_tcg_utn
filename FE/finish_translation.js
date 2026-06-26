const fs = require('fs');
const translate = require('translate-google');

(async () => {
    try {
        const en = JSON.parse(fs.readFileSync('public/i18n/en.json', 'utf8'));
        const es = JSON.parse(fs.readFileSync('public/i18n/es.json', 'utf8'));

        if (!es.CARD_TEXT) es.CARD_TEXT = {};

        const cards = en.CARD_TEXT;
        const cardKeys = Object.keys(cards);

        // Batch in groups of 1 card to ensure the rest finish safely
        for (let i = 140; i < cardKeys.length; i++) {
            const key = cardKeys[i];
            const batchObj = { [key]: cards[key] };
            
            console.log(`Translating ${key} (${i+1} of ${cardKeys.length})`);
            
            let retries = 3;
            let success = false;
            while(retries > 0 && !success) {
                try {
                    const res = await translate(batchObj, {to: 'es'});
                    es.CARD_TEXT[key] = res[key];
                    success = true;
                } catch (e) {
                    console.error('Error, retrying...', e.message);
                    retries--;
                    await new Promise(r => setTimeout(r, 2000));
                }
            }
            
            if (!success) {
                // If it fails on a specific card, just copy the english one to bypass it
                console.log(`Failed permanently on ${key}, copying English text.`);
                es.CARD_TEXT[key] = cards[key];
            }
            
            await new Promise(r => setTimeout(r, 1000));
            fs.writeFileSync('public/i18n/es.json', JSON.stringify(es, null, 2));
        }

        console.log('Done successfully!');
    } catch(e) {
        console.error(e);
    }
})();
