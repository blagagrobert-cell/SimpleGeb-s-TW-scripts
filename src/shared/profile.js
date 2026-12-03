    function editionDelay(requestedDelay){
        if(EDITION.minimumDelay===null)return requestedDelay;
        if(!Number.isFinite(requestedDelay)||requestedDelay<0)throw new Error('Invalid request interval.');
        return Math.max(EDITION.minimumDelay,requestedDelay);
    }
